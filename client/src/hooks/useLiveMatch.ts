import { useCallback, useEffect, useRef, useState } from "react";
import { getBalls, getMatch } from "../services/match";
import type { Delivery, MatchResponse } from "../types/match";
import type {
  LeaderboardEntry,
  PredictionEvent
} from "../types/prediction";
import type { ChatEvent } from "../types/chat";

const DEMO_MATCH_ID = "demo";
const MAX_RECONNECT_DELAY_MS = 15_000;

export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "recovering"
  | "auth-required"
  | "error";

interface BallMessage {
  type: "ball";
  seq: number;
  ball: Delivery;
}

interface CommentaryEvent {
  type: "commentary_ready";
  matchId: string;
  seq: number;
  commentary: string;
}

function isBallMessage(value: unknown): value is BallMessage {
  if (!value || typeof value !== "object") {
    return false;
  }
  const message = value as Partial<BallMessage>;
  return message.type === "ball"
    && Number.isInteger(message.seq)
    && message.seq! >= 0
    && Boolean(message.ball)
    && message.ball?.seq === message.seq;
}

function isPredictionEvent(value: unknown): value is PredictionEvent {
  if (!value || typeof value !== "object") {
    return false;
  }
  const event = value as { type?: string };
  return event.type === "prediction_submitted"
    || event.type === "prediction_locked"
    || event.type === "prediction_result"
    || event.type === "leaderboard_updated";
}

function isChatEvent(value: unknown): value is ChatEvent {
  if (!value || typeof value !== "object") {
    return false;
  }
  return (value as { type?: string }).type === "chat_message";
}

function isCommentaryEvent(value: unknown): value is CommentaryEvent {
  if (!value || typeof value !== "object") {
    return false;
  }
  const event = value as Partial<CommentaryEvent>;
  return event.type === "commentary_ready"
    && Number.isInteger(event.seq)
    && typeof event.commentary === "string";
}

function websocketBaseUrl() {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  const apiUrl = import.meta.env.VITE_API_URL as string | undefined ?? "http://localhost:4000";
  return apiUrl.replace(/^http/, "ws").replace(/\/$/, "");
}

export function useLiveMatch() {
  const [matchResponse, setMatchResponse] = useState<MatchResponse | null>(null);
  const [balls, setBalls] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [predictionEvent, setPredictionEvent] = useState<PredictionEvent | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [chatEvent, setChatEvent] = useState<ChatEvent | null>(null);
  const lastSequence = useRef(0);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const reconnectAttempt = useRef(0);
  const stopped = useRef(false);
  const recoveryInProgress = useRef(false);
  const pending = useRef(new Map<number, Delivery>());

  const mergeBalls = useCallback((incoming: Delivery[]) => {
    const latestIncoming = incoming.reduce((latest, ball) => Math.max(latest, ball.seq), 0);
    if (latestIncoming > lastSequence.current) {
      lastSequence.current = latestIncoming;
    }

    setBalls((current) => {
      const unique = new Map(current.map((ball) => [ball.seq, ball]));
      for (const ball of incoming) {
        if (ball.seq > lastSequence.current || !unique.has(ball.seq)) {
          unique.set(ball.seq, ball);
        }
      }

      const ordered = Array.from(unique.values()).sort((a, b) => a.seq - b.seq);
      return ordered;
    });
  }, []);

  const recover = useCallback(async () => {
    if (recoveryInProgress.current) {
      return;
    }

    recoveryInProgress.current = true;
    setStatus("recovering");
    try {
      const [match, recoveredBalls] = await Promise.all([
        getMatch(DEMO_MATCH_ID),
        getBalls(DEMO_MATCH_ID, lastSequence.current)
      ]);
      setMatchResponse(match);
      mergeBalls(recoveredBalls);
      setError(null);
    } catch {
      setError("Unable to recover the live feed. Retrying…");
    } finally {
      recoveryInProgress.current = false;
      setStatus(socketRef.current?.readyState === WebSocket.OPEN ? "connected" : "reconnecting");
    }
  }, [mergeBalls]);

  const processPending = useCallback(() => {
    let next = pending.current.get(lastSequence.current + 1);
    while (next) {
      pending.current.delete(next.seq);
      mergeBalls([next]);
      next = pending.current.get(lastSequence.current + 1);
    }
  }, [mergeBalls]);

  const handleBall = useCallback((message: BallMessage) => {
    if (message.seq <= lastSequence.current) {
      return;
    }

    if (message.seq > lastSequence.current + 1) {
      pending.current.set(message.seq, message.ball);
      void recover();
      return;
    }

    mergeBalls([message.ball]);
    processPending();
    void getMatch(DEMO_MATCH_ID)
      .then(setMatchResponse)
      .catch(() => setError("Live score refresh failed"));
  }, [mergeBalls, processPending, recover]);

  const connect = useCallback(() => {
    if (stopped.current) {
      return;
    }

    const token = localStorage.getItem("krikbuzz_token");
    if (!token) {
      setStatus("auth-required");
      setError("Sign in to open the authenticated live connection.");
      return;
    }

    setStatus(reconnectAttempt.current === 0 ? "connecting" : "reconnecting");
    const url = `${websocketBaseUrl()}/ws?matchId=${DEMO_MATCH_ID}&since=${lastSequence.current}&token=${encodeURIComponent(token)}`;
    const socket = new WebSocket(url);
    socketRef.current = socket;

    socket.addEventListener("open", () => {
      reconnectAttempt.current = 0;
      setStatus("connected");
      setError(null);
    });

    socket.addEventListener("message", (event) => {
      try {
        const message = JSON.parse(event.data) as unknown;
        if (isBallMessage(message)) {
          handleBall(message);
          return;
        }
        if (isPredictionEvent(message)) {
          setPredictionEvent(message);
          if (message.type === "prediction_locked") {
            setMatchResponse((current) => current
              ? {
                  ...current,
                  match: {
                    ...current.match,
                    predictionOpen: false
                  }
                }
              : current
            );
          }
          if (message.type === "leaderboard_updated") {
            setLeaderboard(message.leaderboard);
          }
          return;
        }
        if (isChatEvent(message)) {
          setChatEvent(message);
          return;
        }
        if (isCommentaryEvent(message)) {
          setBalls((current) => current.map((ball) =>
            ball.seq === message.seq
              ? {
                  ...ball,
                  commentary: message.commentary,
                  commentaryStatus: "READY",
                  commentaryGeneratedAt: new Date().toISOString()
                }
              : ball
          ));
          return;
        }
        if (!isBallMessage(message)) {
          setError("Received an invalid live update");
        }
      } catch {
        setError("Received an invalid live update");
      }
    });

    socket.addEventListener("close", (event) => {
      socketRef.current = null;
      if (stopped.current || event.code === 1008) {
        setStatus(event.code === 1008 ? "auth-required" : "error");
        return;
      }

      setStatus("reconnecting");
      const delay = Math.min(1_000 * (2 ** reconnectAttempt.current), MAX_RECONNECT_DELAY_MS);
      reconnectAttempt.current += 1;
      reconnectTimer.current = window.setTimeout(connect, delay);
    });

    socket.addEventListener("error", () => {
      setError("Live connection interrupted");
      socket.close();
    });
  }, [handleBall]);

  const refresh = useCallback(async () => {
    try {
      const [match, recoveredBalls] = await Promise.all([
        getMatch(DEMO_MATCH_ID),
        getBalls(DEMO_MATCH_ID, lastSequence.current)
      ]);
      setMatchResponse(match);
      mergeBalls(recoveredBalls);
      setError(null);
    } catch {
      setError("Unable to refresh the match");
    } finally {
      setLoading(false);
    }
  }, [mergeBalls]);

  useEffect(() => {
    stopped.current = false;
    let cancelled = false;

    void (async () => {
      try {
        const [match, initialBalls] = await Promise.all([
          getMatch(DEMO_MATCH_ID),
          getBalls(DEMO_MATCH_ID, 0)
        ]);
        if (cancelled) {
          return;
        }
        setMatchResponse(match);
        mergeBalls(initialBalls);
        setError(null);
      } catch {
        if (!cancelled) {
          setError("Unable to load the match");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          connect();
        }
      }
    })();

    return () => {
      cancelled = true;
      stopped.current = true;
      if (reconnectTimer.current !== null) {
        window.clearTimeout(reconnectTimer.current);
      }
      socketRef.current?.close(1000, "Client stopped");
      socketRef.current = null;
    };
  }, [connect, mergeBalls]);

  return {
    matchResponse,
    balls,
    loading,
    error,
    status,
    predictionEvent,
    leaderboard,
    chatEvent,
    refresh
  };
}
