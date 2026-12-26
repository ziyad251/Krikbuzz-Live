import http from "node:http";
import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { demoSimulator } from "./simulator";
import { matchRepository } from "./repositories/match.repository";
import { deliveryEvents } from "./websocket/delivery.events";
import { createWebSocketServer } from "./websocket/websocket.server";
import { predictionScoringService } from "./services/prediction.scoring.service";
import { predictionEvents } from "./websocket/prediction.events";
import { chatEvents } from "./websocket/chat.events";
import { commentaryEvents } from "./websocket/commentary.events";

const app = createApp();
const server = http.createServer(app);
const webSocketHub = createWebSocketServer(server, {
  repository: matchRepository
});

deliveryEvents.subscribe((delivery) => webSocketHub.publish(delivery));
predictionEvents.subscribe((event) => webSocketHub.publishEvent(event));
chatEvents.subscribe((event) => webSocketHub.publishEvent(event));
commentaryEvents.subscribe((event) => webSocketHub.publishEvent(event));

server.listen(env.port, () => {
  console.log(`Krikbuzz Live API listening on port ${env.port}`);
  demoSimulator.start();
  void predictionScoringService.scoreCompletedOvers("demo");
});

async function shutdown() {
  await demoSimulator.stop();
  await webSocketHub.close();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
