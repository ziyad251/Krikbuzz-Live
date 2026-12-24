import http from "node:http";
import { performance } from "node:perf_hooks";
import { afterEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { WebSocket } from "ws";
import { PersistedDelivery } from "../repositories/match.repository";
import {
  createWebSocketServer,
  WebSocketHub,
  WebSocketRepository
} from "../websocket/websocket.server";

interface TestServer {
  server: http.Server;
  hub: WebSocketHub;
  repository: WebSocketRepository & {
    findById: ReturnType<typeof vi.fn>;
    getBalls: ReturnType<typeof vi.fn>;
  };
  url: string;
  token: string;
}

interface TestMessage {
  type: string;
  seq?: number;
  ball?: PersistedDelivery;
  [key: string]: unknown;
}

const servers: TestServer[] = [];
const messageHistory = new WeakMap<WebSocket, TestMessage[]>();

function delivery(seq: number): PersistedDelivery {
  return {
    id: `delivery-${seq}`,
    matchId: "demo",
    seq,
    innings: 1,
    inningsId: "innings-1",
    overNumber: 1,
    ballNumber: seq,
    deliveryType: "NORMAL",
    runsOffBat: 1,
    wideRuns: 0,
    noBallRuns: 0,
    byeRuns: 0,
    legByeRuns: 0,
    extraRuns: 0,
    totalRuns: 1,
    isLegal: true,
    wicket: false,
    wicketKind: null,
    dismissedBatter: null,
    batter: "Batter 1",
    bowler: "Bowler 1",
    timestamp: new Date()
  };
}

async function createTestServer(
  getBalls: (matchId: string, since: number) => Promise<PersistedDelivery[]>
): Promise<TestServer> {
  const server = http.createServer();
  const repository = {
    findById: vi.fn().mockResolvedValue({ id: "demo" }),
    getBalls: vi.fn(getBalls)
  };
  const hub = createWebSocketServer(server, { repository });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not acquire a TCP address");
  }

  const testServer = {
    server,
    hub,
    repository,
    url: `ws://127.0.0.1:${address.port}/ws`,
    token: jwt.sign(
      { sub: "fan-1", role: "fan" },
      "test-only-secret-with-sufficient-length"
    )
  };
  servers.push(testServer);
  return testServer;
}

function connect(testServer: TestServer, options?: {
  token?: string;
  matchId?: string;
  since?: number;
  userId?: string;
}) {
  const token = options?.token ?? (
    options?.userId
      ? jwt.sign(
          { sub: options.userId, role: "fan" },
          "test-only-secret-with-sufficient-length"
        )
      : testServer.token
  );
  const matchId = options?.matchId ?? "demo";
  const since = options?.since ?? 0;
  const url = `${testServer.url}?matchId=${matchId}&since=${since}&token=${encodeURIComponent(token)}`;
  const socket = new WebSocket(url);
  messageHistory.set(socket, []);
  socket.on("message", (raw) => {
    messageHistory.get(socket)?.push(JSON.parse(raw.toString()));
  });

  return new Promise<WebSocket>((resolve, reject) => {
    socket.once("open", () => resolve(socket));
    socket.once("unexpected-response", (_request, response) => {
      response.resume();
      reject(new Error(`Unexpected HTTP status ${response.statusCode}`));
    });
    socket.once("error", reject);
  });
}

function closeSocket(socket: WebSocket): Promise<void> {
  if (socket.readyState === WebSocket.CLOSED) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    socket.once("close", () => resolve());
    socket.close();
  });
}

function waitForMessages(socket: WebSocket, count: number): Promise<Array<{ type: string; seq: number; ball: PersistedDelivery }>> {
  return new Promise((resolve, reject) => {
    const history = messageHistory.get(socket) ?? [];
    if (history.length >= count) {
      resolve(history.slice(0, count));
      return;
    }

    const timeout = setTimeout(() => reject(new Error(`Timed out after ${history.length}/${count} messages`)), 2_000);

    socket.on("message", (raw) => {
      const message = JSON.parse(raw.toString());
      if (history.length >= count) {
        clearTimeout(timeout);
        resolve(history.slice(0, count));
      }
    });
  });
}

function waitForAnyMessages(socket: WebSocket, count: number): Promise<TestMessage[]> {
  return new Promise((resolve, reject) => {
    const history = messageHistory.get(socket) ?? [];
    if (history.length >= count) {
      resolve(history.slice(0, count));
      return;
    }

    const timeout = setTimeout(() => reject(new Error(`Timed out after ${history.length}/${count} messages`)), 2_000);
    socket.on("message", () => {
      if (history.length >= count) {
        clearTimeout(timeout);
        resolve(history.slice(0, count));
      }
    });
  });
}

afterEach(async () => {
  for (const testServer of servers.splice(0)) {
    await testServer.hub.close();
    await new Promise<void>((resolve) => testServer.server.close(() => resolve()));
  }
});

describe("native WebSocket server", () => {
  it("authenticates connections and rejects invalid match IDs", async () => {
    const testServer = await createTestServer(async () => []);

    await expect(connect(testServer, { token: "invalid" })).rejects.toThrow("Unexpected HTTP status 401");
    testServer.repository.findById.mockResolvedValueOnce(null);
    await expect(connect(testServer, { matchId: "missing" })).rejects.toThrow("Unexpected HTTP status 404");
  });

  it("replays ordered deliveries before live broadcasts", async () => {
    const testServer = await createTestServer(async () => [delivery(2), delivery(1)]);
    const socket = await connect(testServer, { since: 0 });
    const messagesPromise = waitForMessages(socket, 3);

    await testServer.hub.publish(delivery(3));
    const messages = await messagesPromise;

    expect(messages.map((message) => message.seq)).toEqual([1, 2, 3]);
    expect(messages[0]).toMatchObject({ type: "ball", seq: 1, ball: { seq: 1 } });
    await closeSocket(socket);
  });

  it("handles replay-to-live races without missing or duplicating deliveries", async () => {
    let releaseReplay!: () => void;
    const replayGate = new Promise<void>((resolve) => {
      releaseReplay = resolve;
    });
    const testServer = await createTestServer(async () => {
      await replayGate;
      return [delivery(1)];
    });

    const socket = await connect(testServer, { since: 0 });
    const publishPromise = testServer.hub.publish(delivery(2));
    releaseReplay();
    await publishPromise;

    const messages = await waitForMessages(socket, 2);
    expect(messages.map((message) => message.seq)).toEqual([1, 2]);
    await closeSocket(socket);
  });

  it("does not duplicate a delivery that was already replayed", async () => {
    const testServer = await createTestServer(async () => [delivery(1)]);
    const socket = await connect(testServer, { since: 0 });
    await waitForMessages(socket, 1);

    await testServer.hub.publish(delivery(1));
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(messageHistory.get(socket)).toHaveLength(1);
    await closeSocket(socket);
  });

  it("reconnects with since and receives missed deliveries", async () => {
    const balls = [delivery(1), delivery(2), delivery(3)];
    const testServer = await createTestServer(async (_matchId, since) => {
      if (since === 0) {
        return balls.slice(0, 2);
      }
      return balls.filter((ball) => ball.seq > since);
    });

    const first = await connect(testServer, { since: 0 });
    const firstMessages = await waitForMessages(first, 2);
    expect(firstMessages.map((message) => message.seq)).toEqual([1, 2]);
    await closeSocket(first);

    const second = await connect(testServer, { since: 2 });
    const secondMessages = await waitForMessages(second, 1);
    expect(secondMessages.map((message) => message.seq)).toEqual([3]);
    await closeSocket(second);
  });

  it("broadcasts prediction events to the correct users", async () => {
    const testServer = await createTestServer(async () => []);
    const fanOne = await connect(testServer, { userId: "fan-1" });
    const fanTwo = await connect(testServer, { userId: "fan-2" });
    const fanOneMessagesPromise = waitForAnyMessages(fanOne, 4);
    const fanTwoMessagesPromise = waitForAnyMessages(fanTwo, 2);

    await testServer.hub.publishEvent({
      type: "prediction_submitted",
      matchId: "demo",
      userId: "fan-1",
      prediction: {
        innings: 1,
        over: 1,
        bucket: "0-5",
        status: "PENDING"
      }
    });
    await testServer.hub.publishEvent({
      type: "prediction_locked",
      matchId: "demo",
      innings: 1,
      over: 1
    });
    await testServer.hub.publishEvent({
      type: "prediction_result",
      matchId: "demo",
      userId: "fan-1",
      innings: 1,
      over: 1,
      actualBucket: "6-10",
      points: 3
    });
    await testServer.hub.publishEvent({
      type: "leaderboard_updated",
      matchId: "demo",
      leaderboard: [
        { rank: 1, user: { id: "fan-1", name: "Fan One" }, points: 3 }
      ]
    });

    const fanOneMessages = await fanOneMessagesPromise;
    const fanTwoMessages = await fanTwoMessagesPromise;
    expect(fanOneMessages.map((message) => message.type)).toEqual([
      "prediction_submitted",
      "prediction_locked",
      "prediction_result",
      "leaderboard_updated"
    ]);
    expect(fanTwoMessages.map((message) => message.type)).toEqual([
      "prediction_locked",
      "leaderboard_updated"
    ]);

    await closeSocket(fanOne);
    await closeSocket(fanTwo);
  });

  it("broadcasts ordered deliveries to 50 simultaneous clients below one second", async () => {
    const testServer = await createTestServer(async () => []);
    const sockets = await Promise.all(
      Array.from({ length: 50 }, () => connect(testServer))
    );
    const received = sockets.map(() => [] as number[]);
    const latencies: number[] = [];
    const startTimes = new Map<number, number>();

    sockets.forEach((socket, clientIndex) => {
      socket.on("message", (raw) => {
        const message = JSON.parse(raw.toString());
        received[clientIndex].push(message.seq);
        const start = startTimes.get(message.seq);
        if (start !== undefined) {
          latencies.push(performance.now() - start);
        }
      });
    });

    for (let seq = 1; seq <= 20; seq += 1) {
      startTimes.set(seq, performance.now());
      await testServer.hub.publish(delivery(seq));
    }

    await new Promise((resolve) => setTimeout(resolve, 150));

    for (const sequences of received) {
      expect(sequences).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
    }
    expect(latencies).toHaveLength(1_000);
    const maxLatencyMs = Math.max(...latencies);
    process.stdout.write(`50-client max delivery latency: ${maxLatencyMs.toFixed(2)}ms\n`);
    expect(maxLatencyMs).toBeLessThan(1_000);

    await Promise.all(sockets.map(closeSocket));
  });
});
