export type PredictionEvent =
  | {
      type: "prediction_submitted";
      matchId: string;
      userId: string;
      prediction: {
        innings: number;
        over: number;
        bucket: "0-5" | "6-10" | "11+";
        status: "PENDING" | "SCORED";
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
      actualBucket: "0-5" | "6-10" | "11+";
      points: number;
    }
  | {
      type: "leaderboard_updated";
      matchId: string;
      leaderboard: Array<{
        rank: number;
        user: { id: string; name: string };
        points: number;
      }>;
    };

type PredictionEventListener = (event: PredictionEvent) => void | Promise<void>;

const listeners = new Set<PredictionEventListener>();

export const predictionEvents = {
  subscribe(listener: PredictionEventListener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  async publish(event: PredictionEvent) {
    await Promise.all(Array.from(listeners, (listener) => listener(event)));
  }
};
