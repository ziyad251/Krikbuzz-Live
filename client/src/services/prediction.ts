import { api } from "./api";
import type {
  LeaderboardEntry,
  Prediction,
  PredictionBucket
} from "../types/prediction";

export async function getPredictions(matchId: string): Promise<Prediction[]> {
  const response = await api.get<{ predictions: Prediction[] }>(
    `/api/matches/${matchId}/predictions`
  );
  return response.data.predictions;
}

export async function submitPrediction(
  matchId: string,
  innings: number,
  over: number,
  bucket: PredictionBucket
): Promise<Prediction> {
  const response = await api.post<{ prediction: Prediction }>(
    `/api/matches/${matchId}/predictions`,
    { innings, over, bucket }
  );
  return response.data.prediction;
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const response = await api.get<{ leaderboard: LeaderboardEntry[] }>(
    `/api/matches/${matchId}/leaderboard`
  );
  return response.data.leaderboard;
}
