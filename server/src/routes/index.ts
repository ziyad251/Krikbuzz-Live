import { Router } from "express";
import { authRouter } from "./auth.routes";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "krikbuzz-live" });
});

apiRouter.use("/auth", authRouter);
