import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

vi.mock("../repositories/match.repository", () => ({
  matchRepository: {
    findById: vi.fn()
  }
}));

vi.mock("../repositories/chat.repository", () => ({
  chatRepository: {
    createMessage: vi.fn(),
    getHistory: vi.fn()
  }
}));

vi.mock("../services/chat.moderation", () => {
  class ModerationUnavailableError extends Error {}
  class ChatModerationService {
    moderate = vi.fn();
  }
  return {
    ChatModerationService,
    ModerationUnavailableError
  };
});

import { createApp } from "../app";
import { matchRepository } from "../repositories/match.repository";
import { chatRepository } from "../repositories/chat.repository";
import {
  chatModerationService,
  ChatError
} from "../services/chat.service";
import { chatRateLimiter } from "../services/chat.rate-limiter";
import { ModerationUnavailableError } from "../services/chat.moderation";

const mockedMatchRepository = vi.mocked(matchRepository);
const mockedChatRepository = vi.mocked(chatRepository);
const mockedModeration = vi.mocked(chatModerationService.moderate);

function token(role: "fan" | "admin" = "fan") {
  return jwt.sign(
    { sub: role === "fan" ? "fan-1" : "admin-1", role },
    "test-only-secret-with-sufficient-length"
  );
}

function matchRecord() {
  return {
    id: "demo",
    name: "Krikbuzz Live Demo",
    status: "LIVE" as const,
    currentInnings: 1,
    battingTeam: "India",
    bowlingTeam: "Australia",
    maxOvers: 2,
    state: {},
    lastSequence: 0,
    simulatorInstanceId: null,
    simulatorLeaseExpiresAt: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

function chatRecord(text = "Great shot!") {
  return {
    id: "message-1",
    matchId: "demo",
    userId: "fan-1",
    text,
    createdAt: new Date(),
    user: { id: "fan-1", name: "Cricket Fan" }
  };
}

describe("chat API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chatRateLimiter.reset();
    mockedMatchRepository.findById.mockResolvedValue(matchRecord());
  });

  it("stores and returns an allowed fan message", async () => {
    mockedModeration.mockResolvedValue({ allowed: true });
    mockedChatRepository.createMessage.mockResolvedValue(chatRecord());

    const response = await request(createApp())
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token()}`)
      .send({ text: "Great shot!" });

    expect(response.status).toBe(201);
    expect(response.body.message.text).toBe("Great shot!");
  });

  it("rejects unauthorized and admin submissions", async () => {
    const unauthorized = await request(createApp())
      .post("/api/matches/demo/chat")
      .send({ text: "Great shot!" });
    const admin = await request(createApp())
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token("admin")}`)
      .send({ text: "Great shot!" });

    expect(unauthorized.status).toBe(401);
    expect(admin.status).toBe(403);
  });

  it("returns 422 for blocked messages without saving", async () => {
    mockedModeration.mockResolvedValue({ allowed: false, reason: "Harassment" });

    const response = await request(createApp())
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token()}`)
      .send({ text: "abusive text" });

    expect(response.status).toBe(422);
    expect(mockedChatRepository.createMessage).not.toHaveBeenCalled();
  });

  it("fails closed with 503 when moderation is unavailable", async () => {
    mockedModeration.mockRejectedValue(new ModerationUnavailableError());

    const response = await request(createApp())
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token()}`)
      .send({ text: "Great shot!" });

    expect(response.status).toBe(503);
    expect(mockedChatRepository.createMessage).not.toHaveBeenCalled();
  });

  it("allows five messages then returns 429", async () => {
    mockedModeration.mockResolvedValue({ allowed: true });
    mockedChatRepository.createMessage.mockResolvedValue(chatRecord());

    const responses = [];
    for (let index = 0; index < 6; index += 1) {
      responses.push(await request(createApp())
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${token()}`)
        .send({ text: `Message ${index}` }));
    }

    expect(responses.slice(0, 5).every((response) => response.status === 201)).toBe(true);
    expect(responses[5].status).toBe(429);
  });

  it("retrieves chat history", async () => {
    mockedChatRepository.getHistory.mockResolvedValue([chatRecord()]);

    const response = await request(createApp()).get("/api/matches/demo/chat");

    expect(response.status).toBe(200);
    expect(response.body.messages).toHaveLength(1);
  });
});
