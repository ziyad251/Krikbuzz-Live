import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";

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
  }
};
