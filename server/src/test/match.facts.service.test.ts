import { describe, expect, it, vi } from "vitest";
import { MatchFactsService } from "../services/match.facts.service";
import { createInitialMatchState } from "../services/match.engine";

describe("match facts service", () => {
  it("calculates verified score, scorer, boundaries and previous over", async () => {
    const state = createInitialMatchState("India", "Australia", 2, "innings-1");
    state.currentOver = 1;
    state.currentBall = 0;
    const repository = {
      findById: vi.fn().mockResolvedValue({
        id: "demo",
        state
      }),
      getAllBalls: vi.fn().mockResolvedValue([
        {
          inningsId: "innings-1",
          overNumber: 1,
          runsOffBat: 4,
          totalRuns: 4,
          isLegal: true,
          wicket: false,
          batter: "Batter 1"
        },
        {
          inningsId: "innings-1",
          overNumber: 1,
          runsOffBat: 6,
          totalRuns: 6,
          isLegal: true,
          wicket: false,
          batter: "Batter 1"
        },
        {
          inningsId: "innings-1",
          overNumber: 1,
          runsOffBat: 0,
          totalRuns: 0,
          isLegal: true,
          wicket: true,
          batter: "Batter 2"
        }
      ])
    };
    const service = new MatchFactsService(repository);

    const facts = await service.getFacts("demo");

    expect(facts.totalRuns).toBe(10);
    expect(facts.wickets).toBe(1);
    expect(facts.legalBalls).toBe(3);
    expect(facts.runRate).toBe(20);
    expect(facts.topScorer).toEqual({ name: "Batter 1", runs: 10 });
    expect(facts.boundaries).toBe(2);
    expect(facts.previousOver).toEqual({
      overNumber: 1,
      runs: 10,
      wickets: 1
    });
  });
});
