import { Router } from "express";
import { authRouter } from "./auth.routes";
import { matchRouter } from "./match.routes";
import { predictionRouter } from "./prediction.routes";
import { chatRouter } from "./chat.routes";
import { askRouter } from "./ask.routes";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/matches", matchRouter);
apiRouter.use("/matches", predictionRouter);
apiRouter.use("/matches", chatRouter);
apiRouter.use("/matches", askRouter);
