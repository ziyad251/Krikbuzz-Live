import { api } from "./api";
import type { Delivery, MatchResponse, MatchSummary } from "../types/match";

export async function getMatches(): Promise<MatchSummary[]> {
  const response = await api.get<{ matches: MatchSummary[] }>("/api/matches");
  return response.data.matches;
}

export async function getMatch(id: string): Promise<MatchResponse> {
  const response = await api.get<MatchResponse>(`/api/matches/${id}`);
  return response.data;
}

export async function getBalls(id: string, since: number): Promise<Delivery[]> {
  const response = await api.get<{ balls: Delivery[] }>(
    `/api/matches/${id}/balls`,
    { params: { since } }
  );
  return response.data.balls;
}
