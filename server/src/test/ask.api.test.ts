import { describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../services/ask.service", () => ({
  askService: {
    ask: vi.fn().mockResolvedValue({ answer: "Verified answer." })
  }
}));

import { createApp } from "../app";

describe("Ask the Match API", () => {
  it("returns a grounded answer", async () => {
    const response = await request(createApp())
      .post("/api/matches/demo/ask")
      .send({ question: "How many runs?" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ answer: "Verified answer." });
  });
});
