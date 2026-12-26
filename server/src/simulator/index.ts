import { matchRepository } from "../repositories/match.repository";
import { createDemoDeliveryInput } from "./delivery.generator";
import { DemoSimulator } from "./demo.simulator";
import { deliveryEvents } from "../websocket/delivery.events";
import { predictionScoringService } from "../services/prediction.scoring.service";
import { predictionService } from "../services/prediction.service";
import { commentaryService } from "../services/commentary.service";

export const demoSimulator = new DemoSimulator({
  repository: matchRepository,
  generator: createDemoDeliveryInput,
  intervalMs: 2_500,
  onDelivery: async (delivery) => {
    await deliveryEvents.publish(delivery);
    void commentaryService.generateForDelivery(delivery);
    await predictionService.onDeliveryPersisted(delivery);
    await predictionScoringService.scoreCompletedOvers(delivery.matchId);
  }
});
