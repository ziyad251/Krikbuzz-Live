import { describe, expect, it } from "vitest";
import {
  actualBucketLabel,
  predictionBucketLabel
} from "../utils/prediction";

describe("prediction formatting", () => {
  it("maps Prisma bucket values to API labels", () => {
    expect(predictionBucketLabel("ZERO_TO_FIVE")).toBe("0-5");
    expect(predictionBucketLabel("SIX_TO_TEN")).toBe("6-10");
    expect(predictionBucketLabel("ELEVEN_PLUS")).toBe("11+");
  });

  it("handles an unfinished actual bucket", () => {
    expect(actualBucketLabel(null)).toBeNull();
    expect(actualBucketLabel("SIX_TO_TEN")).toBe("6-10");
  });
});
