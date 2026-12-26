import { useCallback, useState } from "react";
import { askMatch } from "../services/ask";

export function useAsk(matchId: string) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = useCallback(async (question: string) => {
    setLoading(true);
    setError(null);
    try {
      setAnswer(await askMatch(matchId, question));
    } catch {
      setError("Unable to answer that question");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  return { answer, loading, error, ask };
}
