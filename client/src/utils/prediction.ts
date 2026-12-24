import type { Prediction } from "../types/prediction";

export function predictionBucketLabel(bucket: Prediction["predictedBucket"]) {
  if (bucket === "ZERO_TO_FIVE") {
    return "0-5";
  }
  if (bucket === "SIX_TO_TEN") {
    return "6-10";
  }
  return "11+";
}

export function actualBucketLabel(bucket: Prediction["actualBucket"]) {
  return bucket ? predictionBucketLabel(bucket) : null;
}
