export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  text: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
  };
}

export interface ChatEvent {
  type: "chat_message";
  matchId: string;
  message: ChatMessage;
}
