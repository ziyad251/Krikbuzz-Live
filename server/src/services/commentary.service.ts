import { CommentaryStatus } from "@prisma/client";
import { AiProvider, AiProviderUnavailableError, geminiClient } from "../ai/gemini.client";
import { PersistedDelivery } from "../repositories/match.repository";
import { commentaryRepository } from "../repositories/commentary.repository";
import { commentaryEvents } from "../websocket/commentary.events";

export interface CommentaryRepository {
  updateCommentary(
    deliveryId: string,
    commentary: string,
    status: CommentaryStatus,
    generatedAt: Date
  ): Promise<unknown>;
}

export interface CommentaryEventPublisher {
  publish(event: {
    type: "commentary_ready";
    matchId: string;
    seq: number;
    commentary: string;
  }): Promise<void>;
}

export class CommentaryService {
  constructor(
    private readonly provider: AiProvider,
    private readonly repository: CommentaryRepository,
    private readonly events: CommentaryEventPublisher,
    private readonly logger: Pick<Console, "error"> = console
  ) {}

  async generateForDelivery(delivery: PersistedDelivery): Promise<void> {
    const prompt = [
      "Generate one short cricket commentary line.",
      "Use only the verified delivery facts below. Do not invent players, statistics, or events.",
      `Match: ${delivery.matchId}`,
      `Innings: ${delivery.innings}`,
      `Over: ${delivery.overNumber}`,
      `Ball: ${delivery.ballNumber}`,
      `Delivery type: ${delivery.deliveryType}`,
      `Runs off bat: ${delivery.runsOffBat}`,
      `Extra runs: ${delivery.extraRuns}`,
      `Total runs: ${delivery.totalRuns}`,
      `Legal delivery: ${delivery.isLegal}`,
      `Wicket: ${delivery.wicket}`,
      `Wicket kind: ${delivery.wicketKind ?? "none"}`,
      `Batter: ${delivery.batter}`,
      `Bowler: ${delivery.bowler}`
    ].join("\n");

    try {
      const commentary = (await this.provider.generateText(prompt)).trim();
      if (!commentary) {
        throw new AiProviderUnavailableError("Gemini returned empty commentary");
      }

      const generatedAt = new Date();
      await this.repository.updateCommentary(
        delivery.id,
        commentary,
        CommentaryStatus.READY,
        generatedAt
      );
      await this.events.publish({
        type: "commentary_ready",
        matchId: delivery.matchId,
        seq: delivery.seq,
        commentary
      });
    } catch (error) {
      this.logger.error("AI commentary generation failed", error);
      try {
        await this.repository.updateCommentary(
          delivery.id,
          "",
          CommentaryStatus.FAILED,
          new Date()
        );
      } catch (updateError) {
        this.logger.error("Failed to persist commentary failure", updateError);
      }
    }
  }
}

export const commentaryService = new CommentaryService(
  geminiClient,
  commentaryRepository,
  commentaryEvents
);
