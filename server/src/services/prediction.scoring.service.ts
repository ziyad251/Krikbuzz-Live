import { predictionRepository } from "../repositories/prediction.repository";
import { predictionEvents } from "../websocket/prediction.events";

function bucketToApi(bucket: "ZERO_TO_FIVE" | "SIX_TO_TEN" | "ELEVEN_PLUS") {
  if (bucket === "ZERO_TO_FIVE") {
    return "0-5" as const;
  }
  if (bucket === "SIX_TO_TEN") {
    return "6-10" as const;
  }
  return "11+" as const;
}

function rankEntries(entries: Array<{ user: { id: string; name: string }; points: number }>) {
  let rank = 0;
  let previousPoints: number | null = null;
  return entries.map((entry, index) => {
    if (previousPoints !== entry.points) {
      rank = index + 1;
      previousPoints = entry.points;
    }
    return { rank, user: entry.user, points: entry.points };
  });
}

export const predictionScoringService = {
  async scoreCompletedOvers(matchId: string) {
    const scored = await predictionRepository.scoreCompletedOvers(matchId);
    if (scored.length === 0) {
      return scored;
    }

    for (const prediction of scored) {
      if (!prediction.actualBucket) {
        continue;
      }
      await predictionEvents.publish({
        type: "prediction_result",
        matchId,
        userId: prediction.userId,
        innings: prediction.innings,
        over: prediction.over,
        actualBucket: bucketToApi(prediction.actualBucket),
        points: prediction.points
      });
    }

    const entries = await predictionRepository.getLeaderboard(matchId);
    await predictionEvents.publish({
      type: "leaderboard_updated",
      matchId,
      leaderboard: rankEntries(entries)
    });
    return scored;
  }
};
