import { api } from "./api";

export async function askMatch(matchId: string, question: string): Promise<string> {
  const response = await api.post<{ answer: string }>(
    `/api/matches/${matchId}/ask`,
    { question }
  );
  return response.data.answer;
}
