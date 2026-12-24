import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import {
  calculatePredictionPoints,
  getActualBucket
} from "../services/prediction.scoring";

export interface CreatePredictionInput {
  userId: string;
  matchId: string;
  inningsId: string;
  innings: number;
  over: number;
  predictedBucket: Prisma.PredictionUncheckedCreateInput["predictedBucket"];
}

export const predictionRepository = {
  createPrediction(input: CreatePredictionInput) {
    return prisma.$transaction((transaction) =>
      transaction.prediction.create({ data: input })
    );
  },

  getUserPredictions(userId: string, matchId: string) {
    return prisma.prediction.findMany({
      where: { userId, matchId },
      orderBy: [{ innings: "asc" }, { over: "asc" }]
    });
  },

  async scoreCompletedOvers(matchId: string) {
    return prisma.$transaction(async (transaction) => {
      const pending = await transaction.prediction.findMany({
        where: { matchId, status: "PENDING" }
      });
      const scored = [];

      for (const prediction of pending) {
        const aggregate = await transaction.delivery.aggregate({
          where: {
            matchId,
            inningsId: prediction.inningsId,
            overNumber: prediction.over,
            isLegal: true
          },
          _count: { _all: true },
          _sum: { totalRuns: true }
        });

        if (aggregate._count._all < 6) {
          continue;
        }

        const actualBucket = getActualBucket(aggregate._sum.totalRuns ?? 0);
        const points = calculatePredictionPoints(
          prediction.predictedBucket,
          actualBucket
        );
        const scoredAt = new Date();
        const result = await transaction.prediction.updateMany({
          where: {
            id: prediction.id,
            status: "PENDING"
          },
          data: {
            actualBucket,
            points,
            status: "SCORED",
            scoredAt
          }
        });

        if (result.count === 1) {
          scored.push({
            ...prediction,
            actualBucket,
            points,
            status: "SCORED" as const,
            scoredAt
          });
        }
      }

      return scored;
    });
  },

  async getLeaderboard(matchId: string) {
    const grouped = await prisma.prediction.groupBy({
      by: ["userId"],
      where: {
        matchId,
        status: "SCORED"
      },
      _sum: { points: true },
      orderBy: { _sum: { points: "desc" } }
    });

    const users = await prisma.user.findMany({
      where: {
        id: { in: grouped.map((entry) => entry.userId) }
      },
      select: { id: true, name: true }
    });
    const userById = new Map(users.map((user) => [user.id, user]));

    return grouped.map((entry) => ({
      user: userById.get(entry.userId) ?? { id: entry.userId, name: "Unknown fan" },
      points: entry._sum.points ?? 0
    }));
  }
};
