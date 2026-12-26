import { describe, expect, it, vi } from "vitest";
import { AskService } from "../services/ask.service";
import { AiProviderUnavailableError } from "../ai/gemini.client";

function facts() {
  return {
    matchId: "demo",
    innings: 1,
    totalRuns: 10,
    wickets: 1,
    legalBalls: 3,
    runRate: 20,
    currentBatter: "Batter 1",
    currentBowler: "Bowler 1",
    topScorer: { name: "Batter 1", runs: 10 },
    boundaries: 2,
    previousOver: { overNumber: 1, runs: 10, wickets: 1 }
  };
}

describe("Ask the Match service", () => {
  it("uses verified facts and rejects hallucinated rephrasing", async () => {
    const provider = {
      generateText: vi.fn()
        .mockResolvedValueOnce('{"category":"top_scorer"}')
        .mockResolvedValueOnce("Batter 1 has 999 runs.")
    };
    const factsService = {
      getFacts: vi.fn().mockResolvedValue(facts())
    };
    const service = new AskService(provider, factsService);

    const result = await service.ask("demo", "Who is the top scorer?");

    expect(result.answer).toBe("Batter 1 is the top scorer with 10 runs.");
  });

  it("returns a verified deterministic answer when Gemini is unavailable", async () => {
    const provider = {
      generateText: vi.fn().mockRejectedValue(
        new AiProviderUnavailableError("offline")
      )
    };
    const factsService = {
      getFacts: vi.fn().mockResolvedValue(facts())
    };
    const service = new AskService(provider, factsService);

    const result = await service.ask("demo", "Who is the top scorer?");

    expect(result.answer).toBe("Batter 1 is the top scorer with 10 runs.");
  });

  it("refuses unsupported questions", async () => {
    const provider = {
      generateText: vi.fn().mockResolvedValue('{"category":"unsupported"}')
    };
    const factsService = {
      getFacts: vi.fn()
    };
    const service = new AskService(provider, factsService);

    const result = await service.ask("demo", "What is the weather?");

    expect(result.answer).toContain("stored match data");
    expect(factsService.getFacts).not.toHaveBeenCalled();
  });
});
