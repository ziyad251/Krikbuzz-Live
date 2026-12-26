import { useCallback, useEffect, useState } from "react";
import { getChatHistory, sendChatMessage } from "../services/chat";
import type { AuthUser } from "../types/auth";
import type { ChatEvent, ChatMessage } from "../types/chat";

interface UseChatOptions {
  matchId: string;
  user: AuthUser | null;
  chatEvent: ChatEvent | null;
}

export function useChat({ matchId, user, chatEvent }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const history = await getChatHistory(matchId);
      setMessages(history);
      setError(null);
    } catch {
      setError("Unable to load chat");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (chatEvent?.matchId === matchId) {
      setMessages((current) => {
        if (current.some((message) => message.id === chatEvent.message.id)) {
          return current;
        }
        return [...current, chatEvent.message];
      });
    }
  }, [chatEvent, matchId]);

  const send = useCallback(async (text: string) => {
    if (!user) {
      setError("Sign in to send a chat message");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const message = await sendChatMessage(matchId, text);
      setMessages((current) => [
        ...current.filter((entry) => entry.id !== message.id),
        message
      ]);
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (status === 422) {
        setError("Message blocked by moderation");
      } else if (status === 429) {
        setError("Rate limit reached. Please wait ten seconds.");
      } else {
        setError("Unable to send chat message");
      }
    } finally {
      setSubmitting(false);
    }
  }, [matchId, user]);

  return {
    messages,
    loading,
    error,
    submitting,
    send,
    refresh
  };
}
