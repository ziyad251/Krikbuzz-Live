export type PredictionBucket = "0-5" | "6-10" | "11+";
export type PredictionStatus = "PENDING" | "SCORED";

export interface Prediction {
  id: string;
  innings: number;
  over: number;
  predictedBucket: "ZERO_TO_FIVE" | "SIX_TO_TEN" | "ELEVEN_PLUS";
  actualBucket: "ZERO_TO_FIVE" | "SIX_TO_TEN" | "ELEVEN_PLUS" | null;
  points: number;
  status: PredictionStatus;
  createdAt: string;
  scoredAt: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  user: {
    id: string;
    name: string;
  };
  points: number;
}

export type PredictionEvent =
  | {
      type: "prediction_submitted";
      matchId: string;
      userId: string;
      prediction: {
        innings: number;
        over: number;
        bucket: PredictionBucket;
        status: PredictionStatus;
      };
    }
  | {
      type: "prediction_locked";
      matchId: string;
      innings: number;
      over: number;
    }
  | {
      type: "prediction_result";
      matchId: string;
      userId: string;
      innings: number;
      over: number;
      actualBucket: PredictionBucket;
      points: number;
    }
  | {
      type: "leaderboard_updated";
      matchId: string;
      leaderboard: LeaderboardEntry[];
    };
