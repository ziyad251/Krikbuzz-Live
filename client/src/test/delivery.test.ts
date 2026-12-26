import { describe, expect, it } from "vitest";
import { formatDelivery } from "../utils/delivery";
import type { Delivery } from "../types/match";

function delivery(overrides: Partial<Delivery>): Delivery {
  return {
    id: "delivery-1",
    matchId: "demo",
    seq: 1,
    innings: 1,
    inningsId: "innings-1",
    overNumber: 1,
    ballNumber: 1,
    deliveryType: "NORMAL",
    runsOffBat: 0,
    wideRuns: 0,
    noBallRuns: 0,
    byeRuns: 0,
    legByeRuns: 0,
    extraRuns: 0,
    totalRuns: 0,
    isLegal: true,
    wicket: false,
    wicketKind: null,
    dismissedBatter: null,
    batter: "Batter 1",
    bowler: "Bowler 1",
    timestamp: "2026-12-24T00:00:00.000Z",
    commentary: null,
    commentaryStatus: "PENDING",
    commentaryGeneratedAt: null,
    ...overrides
  };
}

describe("delivery formatting", () => {
  it("formats dots, boundaries and wickets", () => {
    expect(formatDelivery(delivery({})).label).toBe("DOT");
    expect(formatDelivery(delivery({ runsOffBat: 4, totalRuns: 4 })).label).toBe("4");
    expect(formatDelivery(delivery({ wicket: true, wicketKind: "BOWLED" })).label).toBe("W");
  });

  it("formats extras", () => {
    expect(formatDelivery(delivery({ deliveryType: "WIDE", wideRuns: 1, totalRuns: 1 })).label).toBe("WD");
    expect(formatDelivery(delivery({ deliveryType: "NO_BALL", noBallRuns: 1, totalRuns: 1 })).label).toBe("NB");
  });
});
