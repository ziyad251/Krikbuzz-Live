import { describe, expect, it, vi } from "vitest";
import { CommentaryStatus } from "@prisma/client";
import { CommentaryService } from "../services/commentary.service";
import { PersistedDelivery } from "../repositories/match.repository";

function delivery(): PersistedDelivery {
  return {
    id: "delivery-1",
    matchId: "demo",
    seq: 1,
    innings: 1,
    inningsId: "innings-1",
    overNumber: 1,
    ballNumber: 1,
    deliveryType: "NORMAL",
    runsOffBat: 4,
    wideRuns: 0,
    noBallRuns: 0,
    byeRuns: 0,
    legByeRuns: 0,
    extraRuns: 0,
    totalRuns: 4,
    isLegal: true,
    wicket: false,
    wicketKind: null,
    dismissedBatter: null,
    batter: "Batter 1",
    bowler: "Bowler 1",
    timestamp: new Date()
  };
}

describe("AI commentary service", () => {
  it("persists and broadcasts generated commentary", async () => {
    const provider = {
      generateText: vi.fn().mockResolvedValue("A crisp four through cover.")
    };
    const repository = {
      updateCommentary: vi.fn().mockResolvedValue(undefined)
    };
    const events = {
      publish: vi.fn().mockResolvedValue(undefined)
    };
    const logger = { error: vi.fn() };
    const service = new CommentaryService(provider, repository, events, logger);

    await service.generateForDelivery(delivery());

    expect(provider.generateText).toHaveBeenCalledWith(expect.stringContaining("Runs off bat: 4"));
    expect(repository.updateCommentary).toHaveBeenCalledWith(
      "delivery-1",
      "A crisp four through cover.",
      CommentaryStatus.READY,
      expect.any(Date)
    );
    expect(events.publish).toHaveBeenCalledWith({
      type: "commentary_ready",
      matchId: "demo",
      seq: 1,
      commentary: "A crisp four through cover."
    });
  });

  it("marks commentary failed when Gemini is unavailable", async () => {
    const provider = {
      generateText: vi.fn().mockRejectedValue(new Error("offline"))
    };
    const repository = {
      updateCommentary: vi.fn().mockResolvedValue(undefined)
    };
    const events = {
      publish: vi.fn()
    };
    const logger = { error: vi.fn() };
    const service = new CommentaryService(provider, repository, events, logger);

    await service.generateForDelivery(delivery());

    expect(repository.updateCommentary).toHaveBeenCalledWith(
      "delivery-1",
      "",
      CommentaryStatus.FAILED,
      expect.any(Date)
    );
    expect(events.publish).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalled();
  });
});
