import { UserRole } from "@prisma/client";
import { geminiClient } from "../ai/gemini.client";
import { chatRepository } from "../repositories/chat.repository";
import { matchRepository } from "../repositories/match.repository";
import { chatEvents } from "../websocket/chat.events";
import {
  ChatModerationService,
  ModerationUnavailableError
} from "./chat.moderation";
import { chatRateLimiter } from "./chat.rate-limiter";

export class ChatError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ChatError";
  }
}

export const chatModerationService = new ChatModerationService(geminiClient);

export const chatService = {
  async submit(
    userId: string,
    role: UserRole,
    matchId: string,
    text: unknown
  ) {
    if (role !== "fan") {
      throw new ChatError(403, "Only fans can send chat messages");
    }
    if (typeof text !== "string") {
      throw new ChatError(400, "text must be a string");
    }

    const normalized = text.trim();
    if (normalized.length < 1 || normalized.length > 500) {
      throw new ChatError(400, "text must contain between 1 and 500 characters");
    }

    const match = await matchRepository.findById(matchId);
    if (!match) {
      throw new ChatError(404, "Match was not found");
    }
    if (match.status !== "LIVE") {
      throw new ChatError(409, "Chat is closed for a completed match");
    }

    if (!chatRateLimiter.allow(userId)) {
      throw new ChatError(429, "Rate limit exceeded");
    }

    let moderation;
    try {
      moderation = await chatModerationService.moderate(normalized);
    } catch (error) {
      if (error instanceof ModerationUnavailableError) {
        throw new ChatError(503, "Chat moderation is temporarily unavailable");
      }
      throw error;
    }

    if (!moderation.allowed) {
      throw new ChatError(422, moderation.reason ?? "Message was blocked by moderation");
    }

    const message = await chatRepository.createMessage({
      matchId,
      userId,
      text: normalized
    });

    await chatEvents.publish({
      type: "chat_message",
      matchId,
      message: {
        id: message.id,
        matchId,
        userId,
        text: message.text,
        createdAt: message.createdAt.toISOString(),
        user: message.user
      }
    });
    return message;
  },

  async getHistory(matchId: string) {
    const match = await matchRepository.findById(matchId);
    if (!match) {
      throw new ChatError(404, "Match was not found");
    }
    const history = await chatRepository.getHistory(matchId);
    return history.reverse();
  }
};
