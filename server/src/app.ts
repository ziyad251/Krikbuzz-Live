import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { apiRouter } from "./routes";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: "32kb" }));
  app.use("/api", apiRouter);
  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  return app;
}
