import { useCallback, useEffect, useState } from "react";
import {
  getLeaderboard,
  getPredictions,
  submitPrediction
} from "../services/prediction";
import type { AuthUser } from "../types/auth";
import type {
  LeaderboardEntry,
  Prediction,
  PredictionBucket,
  PredictionEvent
} from "../types/prediction";

interface UsePredictionsOptions {
  matchId: string;
  user: AuthUser | null;
  predictionEvent: PredictionEvent | null;
  leaderboardEvent: LeaderboardEntry[] | null;
}

export function usePredictions({
  matchId,
  user,
  predictionEvent,
  leaderboardEvent
}: UsePredictionsOptions) {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [entries, userPredictions] = await Promise.all([
        getLeaderboard(matchId),
        user ? getPredictions(matchId) : Promise.resolve([])
      ]);
      setLeaderboard(entries);
      setPredictions(userPredictions);
      setError(null);
    } catch {
      setError("Unable to load predictions");
    } finally {
      setLoading(false);
    }
  }, [matchId, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (leaderboardEvent) {
      setLeaderboard(leaderboardEvent);
    }
  }, [leaderboardEvent]);

  useEffect(() => {
    if (
      predictionEvent?.type === "prediction_submitted"
      || predictionEvent?.type === "prediction_result"
    ) {
      void refresh();
    }
  }, [predictionEvent, refresh]);

  const submit = useCallback(async (
    innings: number,
    over: number,
    bucket: PredictionBucket
  ) => {
    if (!user) {
      setError("Sign in to submit a prediction");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const prediction = await submitPrediction(matchId, innings, over, bucket);
      setPredictions((current) => [
        ...current.filter((entry) => entry.id !== prediction.id),
        prediction
      ]);
      setConfirmation(`Prediction submitted for over ${over}: ${bucket}`);
    } catch {
      setError("Prediction submission failed");
    } finally {
      setSubmitting(false);
    }
  }, [matchId, user]);

  return {
    predictions,
    leaderboard,
    loading,
    error,
    submitting,
    confirmation,
    submit,
    refresh
  };
}
