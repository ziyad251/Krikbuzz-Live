import { describe, expect, it } from "vitest";
import { SlidingWindowRateLimiter } from "../services/chat.rate-limiter";

describe("chat rate limiter", () => {
  it("allows five messages and rejects the sixth within ten seconds", () => {
    let now = 1_000;
    const limiter = new SlidingWindowRateLimiter(5, 10_000, () => now);

    for (let index = 0; index < 5; index += 1) {
      expect(limiter.allow("fan-1")).toBe(true);
    }
    expect(limiter.allow("fan-1")).toBe(false);

    now = 11_001;
    expect(limiter.allow("fan-1")).toBe(true);
  });
});
