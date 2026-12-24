import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../repositories/match.repository", () => ({
  matchRepository: {
    ensureDemoMatch: vi.fn(),
    findMany: vi.fn(),
    findById: vi.fn(),
    getBalls: vi.fn(),
    getAllBalls: vi.fn(),
    acquireSimulatorLock: vi.fn(),
    renewSimulatorLock: vi.fn(),
    releaseSimulatorLock: vi.fn(),
    persistDelivery: vi.fn()
  }
}));

import { createApp } from "../app";
import { matchRepository } from "../repositories/match.repository";
import { createInitialMatchState } from "../services/match.engine";

const mockedRepository = vi.mocked(matchRepository);

function matchRecord() {
  return {
    id: "demo",
    name: "Krikbuzz Live Demo",
    status: "LIVE" as const,
    currentInnings: 1,
    battingTeam: "India",
    bowlingTeam: "Australia",
    maxOvers: 2,
    state: createInitialMatchState("India", "Australia", 2, "innings-1"),
    lastSequence: 4,
    simulatorInstanceId: null,
    simulatorLeaseExpiresAt: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

function delivery(seq: number) {
  return {
    id: `delivery-${seq}`,
    matchId: "demo",
    seq,
    innings: 1,
    inningsId: "innings-1",
    overNumber: 1,
    ballNumber: seq,
    deliveryType: "NORMAL" as const,
    runsOffBat: 1,
    wideRuns: 0,
    noBallRuns: 0,
    byeRuns: 0,
    legByeRuns: 0,
    extraRuns: 0,
    totalRuns: 1,
    isLegal: true,
    wicket: false,
    wicketKind: null,
    dismissedBatter: null,
    batter: "Batter 1",
    bowler: "Bowler 1",
    timestamp: new Date()
  };
}

describe("match API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns available matches", async () => {
    mockedRepository.ensureDemoMatch.mockResolvedValue(matchRecord());
    mockedRepository.findMany.mockResolvedValue([{
      id: "demo",
      name: "Krikbuzz Live Demo",
      status: "LIVE",
      currentInnings: 1,
      battingTeam: "India",
      bowlingTeam: "Australia",
      maxOvers: 2,
      createdAt: new Date()
    }]);

    const response = await request(createApp()).get("/api/matches");
    expect(response.status).toBe(200);
    expect(response.body.matches[0].id).toBe("demo");
  });

  it("returns ball history in increasing sequence order", async () => {
    mockedRepository.findById.mockResolvedValue(matchRecord());
    mockedRepository.getBalls.mockResolvedValue([delivery(4), delivery(3)]);

    const response = await request(createApp()).get("/api/matches/demo/balls?since=2");
    expect(response.status).toBe(200);
    expect(response.body.balls.map((ball: { seq: number }) => ball.seq)).toEqual([3, 4]);
  });

  it("rejects an invalid since sequence", async () => {
    const response = await request(createApp()).get("/api/matches/demo/balls?since=-1");
    expect(response.status).toBe(400);
  });

  it("returns a scoreboard calculated from persisted deliveries", async () => {
    mockedRepository.findById.mockResolvedValue(matchRecord());
    mockedRepository.getAllBalls.mockResolvedValue([
      delivery(1),
      { ...delivery(2), totalRuns: 4, runsOffBat: 4 },
      { ...delivery(3), wicket: true, wicketKind: "BOWLED" }
    ]);

    const response = await request(createApp()).get("/api/matches/demo");
    expect(response.status).toBe(200);
    expect(response.body.scoreboard.totalRuns).toBe(6);
    expect(response.body.scoreboard.wickets).toBe(1);
    expect(response.body.scoreboard.legalBalls).toBe(3);
    expect(response.body.match.upcomingOver).toBe(1);
    expect(response.body.match.predictionOpen).toBe(true);
  });
});
