import { useCallback, useEffect, useRef, useState } from "react";
import { getBalls, getMatch } from "../services/match";
import type { Delivery, MatchResponse } from "../types/match";

const DEMO_MATCH_ID = "demo";
const POLL_INTERVAL_MS = 2_500;

export function useLiveMatch() {
  const [matchResponse, setMatchResponse] = useState<MatchResponse | null>(null);
  const [balls, setBalls] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastSequence = useRef(0);
  const refreshInProgress = useRef(false);

  const refresh = useCallback(async () => {
    if (refreshInProgress.current) {
      return;
    }

    refreshInProgress.current = true;
    try {
      const [match, newBalls] = await Promise.all([
        getMatch(DEMO_MATCH_ID),
        getBalls(DEMO_MATCH_ID, lastSequence.current)
      ]);
      setMatchResponse(match);
      setBalls((current) => {
        const merged = lastSequence.current === 0 ? newBalls : [...current, ...newBalls];
        const unique = Array.from(new Map(merged.map((ball) => [ball.seq, ball])).values());
        unique.sort((a, b) => a.seq - b.seq);
        const latest = unique.at(-1);
        if (latest) {
          lastSequence.current = latest.seq;
        }
        return unique;
      });
      setError(null);
    } catch {
      setError("Unable to reach the live match. Retrying…");
    } finally {
      refreshInProgress.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = setInterval(() => void refresh(), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  return {
    matchResponse,
    balls,
    loading,
    error,
    refresh
  };
}
