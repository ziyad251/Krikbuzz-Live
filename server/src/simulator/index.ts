import { matchRepository } from "../repositories/match.repository";
import { createDemoDeliveryInput } from "./delivery.generator";
import { DemoSimulator } from "./demo.simulator";

export const demoSimulator = new DemoSimulator({
  repository: matchRepository,
  generator: createDemoDeliveryInput,
  intervalMs: 2_500
});
