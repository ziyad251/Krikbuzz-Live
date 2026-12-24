import http from "node:http";
import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { demoSimulator } from "./simulator";

const app = createApp();
const server = http.createServer(app);

server.listen(env.port, () => {
  console.log(`Krikbuzz Live API listening on port ${env.port}`);
  demoSimulator.start();
});

async function shutdown() {
  await demoSimulator.stop();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
