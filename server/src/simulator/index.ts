import { matchRepository } from "../repositories/match.repository";
import { createDemoDeliveryInput } from "./delivery.generator";
import { DemoSimulator } from "./demo.simulator";
import { deliveryEvents } from "../websocket/delivery.events";

export const demoSimulator = new DemoSimulator({
  repository: matchRepository,
  generator: createDemoDeliveryInput,
  intervalMs: 2_500,
  onDelivery: (delivery) => deliveryEvents.publish(delivery)
});
