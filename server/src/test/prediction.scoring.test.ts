import { describe, expect, it } from "vitest";
import { PredictionBucket } from "@prisma/client";
import {
  calculatePredictionPoints,
  getActualBucket
} from "../services/prediction.scoring";

describe("prediction scoring", () => {
  it("maps run totals to prediction buckets", () => {
    expect(getActualBucket(5)).toBe(PredictionBucket.ZERO_TO_FIVE);
    expect(getActualBucket(6)).toBe(PredictionBucket.SIX_TO_TEN);
    expect(getActualBucket(10)).toBe(PredictionBucket.SIX_TO_TEN);
    expect(getActualBucket(11)).toBe(PredictionBucket.ELEVEN_PLUS);
  });

  it("awards exact, adjacent and incorrect bucket points", () => {
    expect(calculatePredictionPoints(
      PredictionBucket.SIX_TO_TEN,
      PredictionBucket.SIX_TO_TEN
    )).toBe(10);
    expect(calculatePredictionPoints(
      PredictionBucket.ZERO_TO_FIVE,
      PredictionBucket.SIX_TO_TEN
    )).toBe(3);
    expect(calculatePredictionPoints(
      PredictionBucket.ELEVEN_PLUS,
      PredictionBucket.SIX_TO_TEN
    )).toBe(3);
    expect(calculatePredictionPoints(
      PredictionBucket.ZERO_TO_FIVE,
      PredictionBucket.ELEVEN_PLUS
    )).toBe(0);
  });
});
