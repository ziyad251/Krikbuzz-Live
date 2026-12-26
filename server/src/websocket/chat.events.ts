export interface ChatEvent {
  type: "chat_message";
  matchId: string;
  message: {
    id: string;
    matchId: string;
    userId: string;
    text: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
    };
  };
}

type ChatEventListener = (event: ChatEvent) => void | Promise<void>;

const listeners = new Set<ChatEventListener>();

export const chatEvents = {
  subscribe(listener: ChatEventListener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  async publish(event: ChatEvent) {
    await Promise.all(Array.from(listeners, (listener) => listener(event)));
  }
};
