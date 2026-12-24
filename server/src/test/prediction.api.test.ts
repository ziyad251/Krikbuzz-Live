import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

vi.mock("../repositories/match.repository", () => ({
  matchRepository: {
    findById: vi.fn()
  }
}));

vi.mock("../repositories/prediction.repository", () => ({
  predictionRepository: {
    createPrediction: vi.fn(),
    getUserPredictions: vi.fn(),
    getLeaderboard: vi.fn()
  }
}));

import { createApp } from "../app";
import { matchRepository } from "../repositories/match.repository";
import { predictionRepository } from "../repositories/prediction.repository";
import { createInitialMatchState } from "../services/match.engine";

const mockedMatchRepository = vi.mocked(matchRepository);
const mockedPredictionRepository = vi.mocked(predictionRepository);

function matchRecord(status: "LIVE" | "COMPLETED" = "LIVE", overStarted = false) {
  const state = createInitialMatchState("India", "Australia", 2, "innings-1");
  state.overStarted = overStarted;
  return {
    id: "demo",
    name: "Krikbuzz Live Demo",
    status,
    currentInnings: 1,
    battingTeam: "India",
    bowlingTeam: "Australia",
    maxOvers: 2,
    state,
    lastSequence: 0,
    simulatorInstanceId: null,
    simulatorLeaseExpiresAt: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

function predictionRecord() {
  return {
    id: "prediction-1",
    userId: "fan-1",
    matchId: "demo",
    inningsId: "innings-1",
    innings: 1,
    over: 1,
    predictedBucket: "ZERO_TO_FIVE" as const,
    actualBucket: null,
    points: 0,
    status: "PENDING" as const,
    createdAt: new Date(),
    scoredAt: null
  };
}

function token(role: "fan" | "admin" = "fan") {
  return jwt.sign(
    { sub: role === "fan" ? "fan-1" : "admin-1", role },
    "test-only-secret-with-sufficient-length"
  );
}

describe("prediction API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("submits a valid fan prediction", async () => {
    mockedMatchRepository.findById.mockResolvedValue(matchRecord());
    mockedPredictionRepository.createPrediction.mockResolvedValue(predictionRecord());

    const response = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });

    expect(response.status).toBe(201);
    expect(response.body.prediction.predictedBucket).toBe("ZERO_TO_FIVE");
  });

  it("rejects invalid buckets", async () => {
    const response = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`)
      .send({ innings: 1, over: 1, bucket: "5-10" });

    expect(response.status).toBe(400);
  });

  it("rejects duplicate predictions", async () => {
    mockedMatchRepository.findById.mockResolvedValue(matchRecord());
    mockedPredictionRepository.createPrediction.mockRejectedValue({ code: "P2002" });

    const response = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });

    expect(response.status).toBe(409);
  });

  it("rejects unauthorized and admin submissions", async () => {
    const unauthorized = await request(createApp())
      .post("/api/matches/demo/predictions")
      .send({ innings: 1, over: 1, bucket: "0-5" });
    const admin = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token("admin")}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });

    expect(unauthorized.status).toBe(401);
    expect(admin.status).toBe(403);
  });

  it("rejects predictions after an illegal delivery starts the over", async () => {
    mockedMatchRepository.findById.mockResolvedValue(matchRecord("LIVE", true));

    const response = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });

    expect(response.status).toBe(409);
  });

  it("rejects incorrect innings and completed matches", async () => {
    mockedMatchRepository.findById.mockResolvedValueOnce(matchRecord()).mockResolvedValueOnce(matchRecord("COMPLETED"));

    const incorrectInnings = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`)
      .send({ innings: 2, over: 1, bucket: "0-5" });
    const completed = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });

    expect(incorrectInnings.status).toBe(409);
    expect(completed.status).toBe(409);
  });

  it("rejects an incorrect upcoming over", async () => {
    mockedMatchRepository.findById.mockResolvedValue(matchRecord());

    const response = await request(createApp())
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`)
      .send({ innings: 1, over: 2, bucket: "0-5" });

    expect(response.status).toBe(409);
  });

  it("handles concurrent submissions with one winner", async () => {
    mockedMatchRepository.findById.mockResolvedValue(matchRecord());
    mockedPredictionRepository.createPrediction
      .mockResolvedValueOnce(predictionRecord())
      .mockRejectedValueOnce({ code: "P2002" });

    const responses = await Promise.all([
      request(createApp())
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${token()}`)
        .send({ innings: 1, over: 1, bucket: "0-5" }),
      request(createApp())
        .post("/api/matches/demo/predictions")
        .set("Authorization", `Bearer ${token()}`)
        .send({ innings: 1, over: 1, bucket: "0-5" })
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
  });

  it("retrieves the authenticated user's predictions", async () => {
    mockedMatchRepository.findById.mockResolvedValue(matchRecord());
    mockedPredictionRepository.getUserPredictions.mockResolvedValue([predictionRecord()]);

    const response = await request(createApp())
      .get("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token()}`);

    expect(response.status).toBe(200);
    expect(response.body.predictions).toHaveLength(1);
  });

  it("returns ranked leaderboard entries", async () => {
    mockedMatchRepository.findById.mockResolvedValue(matchRecord());
    mockedPredictionRepository.getLeaderboard.mockResolvedValue([
      { user: { id: "fan-1", name: "Fan One" }, points: 20 },
      { user: { id: "fan-2", name: "Fan Two" }, points: 20 },
      { user: { id: "fan-3", name: "Fan Three" }, points: 10 }
    ]);

    const response = await request(createApp()).get("/api/matches/demo/leaderboard");

    expect(response.status).toBe(200);
    expect(response.body.leaderboard.map((entry: { rank: number }) => entry.rank))
      .toEqual([1, 1, 3]);
  });
});
