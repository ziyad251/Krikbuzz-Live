import { api } from "./api";
import type { ChatMessage } from "../types/chat";

export async function getChatHistory(matchId: string): Promise<ChatMessage[]> {
  const response = await api.get<{ messages: ChatMessage[] }>(
    `/api/matches/${matchId}/chat`
  );
  return response.data.messages;
}

export async function sendChatMessage(
  matchId: string,
  text: string
): Promise<ChatMessage> {
  const response = await api.post<{ message: ChatMessage }>(
    `/api/matches/${matchId}/chat`,
    { text }
  );
  return response.data.message;
}
