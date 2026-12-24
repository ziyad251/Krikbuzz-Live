import { Router } from "express";
import {
  getLeaderboard,
  getUserPredictions,
  submitPrediction
} from "../controllers/prediction.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";

export const predictionRouter = Router();

predictionRouter.post(
  "/:id/predictions",
  authenticate,
  requireRole("fan"),
  submitPrediction
);

predictionRouter.get(
  "/:id/predictions",
  authenticate,
  getUserPredictions
);

predictionRouter.get("/:id/leaderboard", getLeaderboard);
