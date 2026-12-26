import http from "node:http";
import { URL } from "node:url";
import { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { PersistedDelivery } from "../repositories/match.repository";
import { JwtIdentity, verifyJwt } from "../utils/auth";
import { PredictionEvent } from "./prediction.events";
import { ChatEvent } from "./chat.events";
import { CommentaryEvent } from "./commentary.events";

export interface WebSocketMatch {
  id: string;
}

export interface WebSocketRepository {
  findById(id: string): Promise<WebSocketMatch | null>;
  getBalls(matchId: string, since: number): Promise<PersistedDelivery[]>;
}

interface ClientState {
  matchId: string;
  lastSentSeq: number;
  userId: string;
}

export interface WebSocketHubOptions {
  repository: WebSocketRepository;
  verifyToken?: (token: string) => JwtIdentity;
}

function rejectUpgrade(socket: Duplex | null, status: number, message: string) {
  if (!socket) {
    return;
  }
  socket.write(
    `HTTP/1.1 ${status} ${message}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`
  );
  socket.destroy();
}

function ballMessage(delivery: PersistedDelivery) {
  return JSON.stringify({
    type: "ball",
    seq: delivery.seq,
    ball: delivery
  });
}

export class WebSocketHub {
  private readonly server: http.Server;
  private readonly repository: WebSocketRepository;
  private readonly verifyToken: (token: string) => JwtIdentity;
  private readonly webSocketServer: WebSocketServer;
  private readonly clients = new Map<WebSocket, ClientState>();
  private readonly matchQueues = new Map<string, Promise<void>>();
  private readonly lastBroadcastSeq = new Map<string, number>();
  private readonly pendingDeliveries = new Map<string, Map<number, PersistedDelivery>>();
  private readonly upgradeHandler: (request: http.IncomingMessage, socket: Duplex, head: Buffer) => void;
  private closed = false;

  constructor(server: http.Server, options: WebSocketHubOptions) {
    this.server = server;
    this.repository = options.repository;
    this.verifyToken = options.verifyToken ?? verifyJwt;
    this.webSocketServer = new WebSocketServer({ noServer: true });
    this.upgradeHandler = (request, socket, head) => {
      void this.handleUpgrade(request, socket, head);
    };
    this.server.on("upgrade", this.upgradeHandler);
  }

  async publish(delivery: PersistedDelivery): Promise<void> {
    await this.enqueue(delivery.matchId, async () => {
      const currentSeq = this.lastBroadcastSeq.get(delivery.matchId);
      if (currentSeq !== undefined && delivery.seq <= currentSeq) {
        return;
      }

      if (currentSeq === undefined) {
        this.lastBroadcastSeq.set(delivery.matchId, delivery.seq - 1);
      }

      const expectedSeq = (this.lastBroadcastSeq.get(delivery.matchId) ?? delivery.seq - 1) + 1;
      if (delivery.seq > expectedSeq) {
        const pending = this.pendingDeliveries.get(delivery.matchId) ?? new Map<number, PersistedDelivery>();
        pending.set(delivery.seq, delivery);
        this.pendingDeliveries.set(delivery.matchId, pending);
        return;
      }

      this.sendToSubscribers(delivery.matchId, delivery);
      this.lastBroadcastSeq.set(delivery.matchId, delivery.seq);

      const pending = this.pendingDeliveries.get(delivery.matchId);
      if (pending) {
        let nextSeq = delivery.seq + 1;
        while (pending.has(nextSeq)) {
          const nextDelivery = pending.get(nextSeq)!;
          pending.delete(nextSeq);
          this.sendToSubscribers(delivery.matchId, nextDelivery);
          this.lastBroadcastSeq.set(delivery.matchId, nextSeq);
          nextSeq += 1;
        }
      }
    });
  }

  async publishEvent(
    event: PredictionEvent | ChatEvent | CommentaryEvent
  ): Promise<void> {
    await this.enqueue(event.matchId, async () => {
      for (const [socket, state] of this.clients.entries()) {
        if (
          state.matchId !== event.matchId
          || ("userId" in event && event.userId !== state.userId)
          || socket.readyState !== WebSocket.OPEN
        ) {
          continue;
        }

        try {
          socket.send(JSON.stringify(event));
        } catch {
          this.clients.delete(socket);
          socket.close();
        }
      }
    });
  }

  async close(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.server.off("upgrade", this.upgradeHandler);

    for (const socket of this.clients.keys()) {
      socket.close(1001, "Server shutting down");
    }

    await new Promise<void>((resolve) => {
      this.webSocketServer.close(() => resolve());
    });
  }

  getClientCount(matchId?: string): number {
    if (!matchId) {
      return this.clients.size;
    }
    return Array.from(this.clients.values()).filter((state) => state.matchId === matchId).length;
  }

  private async handleUpgrade(
    request: http.IncomingMessage,
    socket: Duplex,
    head: Buffer
  ) {
    if (this.closed || !request.url) {
      rejectUpgrade(socket, 400, "Bad Request");
      return;
    }

    const url = new URL(request.url, "http://localhost");
    if (url.pathname !== "/ws") {
      return;
    }

    const matchId = url.searchParams.get("matchId");
    const token = url.searchParams.get("token");
    const sinceValue = url.searchParams.get("since") ?? "0";
    const since = Number(sinceValue);

    if (!matchId || !token) {
      rejectUpgrade(socket, 401, "Unauthorized");
      return;
    }
    if (!Number.isInteger(since) || since < 0) {
      rejectUpgrade(socket, 400, "Bad Request");
      return;
    }

    let identity: JwtIdentity;
    try {
      identity = this.verifyToken(token);
    } catch {
      rejectUpgrade(socket, 401, "Unauthorized");
      return;
    }

    try {
      const match = await this.repository.findById(matchId);
      if (!match) {
        rejectUpgrade(socket, 404, "Not Found");
        return;
      }
    } catch {
      rejectUpgrade(socket, 503, "Service Unavailable");
      return;
    }

    this.webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
      this.webSocketServer.emit("connection", webSocket, request);
      void this.synchronizeClient(webSocket, matchId, since, identity.userId);
    });
  }

  private async synchronizeClient(
    socket: WebSocket,
    matchId: string,
    since: number,
    userId: string
  ) {
    socket.on("close", () => this.clients.delete(socket));
    socket.on("error", () => {
      this.clients.delete(socket);
      socket.close();
    });

    try {
      await this.enqueue(matchId, async () => {
        const replay = await this.repository.getBalls(matchId, since);
        const ordered = [...replay].sort((a, b) => a.seq - b.seq);
        let lastSentSeq = since;

        for (const delivery of ordered) {
          if (delivery.seq <= lastSentSeq) {
            continue;
          }
          this.sendBall(socket, delivery);
          lastSentSeq = delivery.seq;
        }

        this.clients.set(socket, { matchId, lastSentSeq, userId });
        if (ordered.length > 0) {
          this.lastBroadcastSeq.set(matchId, Math.max(
            this.lastBroadcastSeq.get(matchId) ?? 0,
            ordered[ordered.length - 1].seq
          ));
        }
      });
    } catch {
      socket.close(1011, "Replay failed");
    }
  }

  private enqueue(matchId: string, task: () => Promise<void>): Promise<void> {
    const previous = this.matchQueues.get(matchId) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(task);
    this.matchQueues.set(matchId, current);

    return current.finally(() => {
      if (this.matchQueues.get(matchId) === current) {
        this.matchQueues.delete(matchId);
      }
    });
  }

  private sendToSubscribers(matchId: string, delivery: PersistedDelivery) {
    for (const [socket, state] of this.clients.entries()) {
      if (state.matchId !== matchId || delivery.seq <= state.lastSentSeq || socket.readyState !== WebSocket.OPEN) {
        continue;
      }

      try {
        this.sendBall(socket, delivery);
        state.lastSentSeq = delivery.seq;
      } catch {
        this.clients.delete(socket);
        socket.close();
      }
    }
  }

  private sendBall(socket: WebSocket, delivery: PersistedDelivery) {
    if (socket.readyState !== WebSocket.OPEN) {
      throw new Error("WebSocket is not open");
    }
    socket.send(ballMessage(delivery));
  }
}

export function createWebSocketServer(
  server: http.Server,
  options: WebSocketHubOptions
): WebSocketHub {
  return new WebSocketHub(server, options);
}
