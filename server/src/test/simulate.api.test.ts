import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

vi.mock("../simulator", () => ({
  demoSimulator: {
    simulateOne: vi.fn()
  }
}));

import { createApp } from "../app";
import { demoSimulator } from "../simulator";

const mockedSimulator = vi.mocked(demoSimulator);

function token(role: "fan" | "admin") {
  return jwt.sign(
    { sub: role === "fan" ? "fan-1" : "admin-1", role },
    "test-only-secret-with-sufficient-length"
  );
}

function delivery() {
  return {
    id: "delivery-1",
    matchId: "demo",
    seq: 1,
    innings: 1,
    inningsId: "innings-1",
    overNumber: 1,
    ballNumber: 1,
    deliveryType: "NORMAL",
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

describe("admin simulate API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated and fan requests", async () => {
    const unauthorized = await request(createApp())
      .post("/api/matches/demo/simulate");
    const fan = await request(createApp())
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${token("fan")}`);

    expect(unauthorized.status).toBe(401);
    expect(fan.status).toBe(403);
  });

  it("allows an admin to persist one simulated delivery", async () => {
    mockedSimulator.simulateOne.mockResolvedValue(delivery());

    const response = await request(createApp())
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${token("admin")}`);

    expect(response.status).toBe(201);
    expect(response.body.ball.seq).toBe(1);
  });

  it("rejects unknown match ids", async () => {
    const response = await request(createApp())
      .post("/api/matches/missing/simulate")
      .set("Authorization", `Bearer ${token("admin")}`);

    expect(response.status).toBe(404);
  });
});
