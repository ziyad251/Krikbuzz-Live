import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const transaction = {
    prediction: {
      findMany: vi.fn(),
      updateMany: vi.fn()
    },
    delivery: {
      aggregate: vi.fn()
    }
  };
  const prisma = {
    $transaction: vi.fn((callback: (tx: typeof transaction) => unknown) => callback(transaction)),
    prediction: {
      groupBy: vi.fn()
    },
    user: {
      findMany: vi.fn()
    }
  };
  return { transaction, prisma };
});

vi.mock("../config/prisma", () => ({ prisma: mocks.prisma }));

import { predictionRepository } from "../repositories/prediction.repository";

function pendingPrediction() {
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

describe("prediction repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not score an incomplete over", async () => {
    mocks.transaction.prediction.findMany.mockResolvedValue([pendingPrediction()]);
    mocks.transaction.delivery.aggregate.mockResolvedValue({
      _count: { _all: 5 },
      _sum: { totalRuns: 10 }
    });

    const scored = await predictionRepository.scoreCompletedOvers("demo");

    expect(scored).toEqual([]);
    expect(mocks.transaction.prediction.updateMany).not.toHaveBeenCalled();
  });

  it("scores only once when a retry repeats the transaction", async () => {
    mocks.transaction.prediction.findMany.mockResolvedValue([pendingPrediction()]);
    mocks.transaction.delivery.aggregate.mockResolvedValue({
      _count: { _all: 6 },
      _sum: { totalRuns: 8 }
    });
    mocks.transaction.prediction.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const first = await predictionRepository.scoreCompletedOvers("demo");
    const retry = await predictionRepository.scoreCompletedOvers("demo");

    expect(first).toHaveLength(1);
    expect(first[0].status).toBe("SCORED");
    expect(retry).toEqual([]);
  });

  it("aggregates and ranks leaderboard points", async () => {
    mocks.prisma.prediction.groupBy.mockResolvedValue([
      { userId: "fan-1", _sum: { points: 20 } },
      { userId: "fan-2", _sum: { points: 10 } }
    ]);
    mocks.prisma.user.findMany.mockResolvedValue([
      { id: "fan-1", name: "Fan One" },
      { id: "fan-2", name: "Fan Two" }
    ]);

    const leaderboard = await predictionRepository.getLeaderboard("demo");

    expect(leaderboard).toEqual([
      { user: { id: "fan-1", name: "Fan One" }, points: 20 },
      { user: { id: "fan-2", name: "Fan Two" }, points: 10 }
    ]);
  });
});
