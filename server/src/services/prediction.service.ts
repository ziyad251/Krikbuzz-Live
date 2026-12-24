import { PredictionBucket, UserRole } from "@prisma/client";
import { matchRepository } from "../repositories/match.repository";
import { predictionRepository } from "../repositories/prediction.repository";
import { parseMatchState } from "./match.state";
import { predictionEvents } from "../websocket/prediction.events";
import { PersistedDelivery } from "../repositories/match.repository";

export class PredictionError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "PredictionError";
  }
}

export const SUPPORTED_BUCKETS = ["0-5", "6-10", "11+"] as const;
export type PredictionBucketApi = (typeof SUPPORTED_BUCKETS)[number];

function bucketToPrisma(bucket: PredictionBucketApi): PredictionBucket {
  if (bucket === "0-5") {
    return PredictionBucket.ZERO_TO_FIVE;
  }
  if (bucket === "6-10") {
    return PredictionBucket.SIX_TO_TEN;
  }
  return PredictionBucket.ELEVEN_PLUS;
}

function isBucket(value: unknown): value is PredictionBucketApi {
  return SUPPORTED_BUCKETS.includes(value as PredictionBucketApi);
}

function isDuplicate(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && (error as { code?: string }).code === "P2002";
}

export const predictionService = {
  async submit(
    userId: string,
    role: UserRole,
    matchId: string,
    innings: number,
    over: number,
    bucket: unknown
  ) {
    if (role !== "fan") {
      throw new PredictionError(403, "Only fans can submit predictions");
    }
    if (!isBucket(bucket)) {
      throw new PredictionError(400, "bucket must be one of 0-5, 6-10, or 11+");
    }
    if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
      throw new PredictionError(400, "innings must be 1 or 2");
    }
    if (!Number.isInteger(over) || over < 1) {
      throw new PredictionError(400, "over must be a positive integer");
    }

    const match = await matchRepository.findById(matchId);
    if (!match) {
      throw new PredictionError(404, "Match was not found");
    }
    if (match.status !== "LIVE") {
      throw new PredictionError(409, "Predictions are closed for a completed match");
    }

    const state = parseMatchState(match.state);
    if (state.innings !== innings) {
      throw new PredictionError(409, "Predictions are not open for this innings");
    }
    if (state.currentOver + 1 !== over) {
      throw new PredictionError(409, "Predictions are not open for this over");
    }
    if (state.overStarted || state.currentBall !== 0) {
      throw new PredictionError(409, "Predictions are locked because the over has started");
    }

    try {
      const prediction = await predictionRepository.createPrediction({
        userId,
        matchId,
        inningsId: state.inningsId,
        innings,
        over,
        predictedBucket: bucketToPrisma(bucket)
      });
      await predictionEvents.publish({
        type: "prediction_submitted",
        matchId,
        userId,
        prediction: {
          innings,
          over,
          bucket,
          status: prediction.status
        }
      });
      return prediction;
    } catch (error) {
      if (isDuplicate(error)) {
        throw new PredictionError(409, "A prediction already exists for this over");
      }
      throw error;
    }
  },

  async getUserPredictions(userId: string, matchId: string) {
    const match = await matchRepository.findById(matchId);
    if (!match) {
      throw new PredictionError(404, "Match was not found");
    }
    return predictionRepository.getUserPredictions(userId, matchId);
  },

  async getLeaderboard(matchId: string) {
    const match = await matchRepository.findById(matchId);
    if (!match) {
      throw new PredictionError(404, "Match was not found");
    }

    const entries = await predictionRepository.getLeaderboard(matchId);
    let currentRank = 0;
    let previousPoints: number | null = null;
    const leaderboard = entries.map((entry, index) => {
      if (previousPoints !== entry.points) {
        currentRank = index + 1;
        previousPoints = entry.points;
      }
      return { rank: currentRank, user: entry.user, points: entry.points };
    });

    return { leaderboard };
  },

  async onDeliveryPersisted(delivery: PersistedDelivery) {
    if (delivery.ballNumber !== 1) {
      return;
    }

    await predictionEvents.publish({
      type: "prediction_locked",
      matchId: delivery.matchId,
      innings: delivery.innings,
      over: delivery.overNumber
    });
  }
};
