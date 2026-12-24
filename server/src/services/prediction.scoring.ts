import { PredictionBucket } from "@prisma/client";

export function getActualBucket(runs: number): PredictionBucket {
  if (runs <= 5) {
    return PredictionBucket.ZERO_TO_FIVE;
  }
  if (runs <= 10) {
    return PredictionBucket.SIX_TO_TEN;
  }
  return PredictionBucket.ELEVEN_PLUS;
}

export function calculatePredictionPoints(
  predictedBucket: PredictionBucket,
  actualBucket: PredictionBucket
): number {
  if (predictedBucket === actualBucket) {
    return 10;
  }

  const adjacentBuckets: Record<PredictionBucket, PredictionBucket[]> = {
    ZERO_TO_FIVE: [PredictionBucket.SIX_TO_TEN],
    SIX_TO_TEN: [PredictionBucket.ZERO_TO_FIVE, PredictionBucket.ELEVEN_PLUS],
    ELEVEN_PLUS: [PredictionBucket.SIX_TO_TEN]
  };

  return adjacentBuckets[predictedBucket].includes(actualBucket) ? 3 : 0;
}
