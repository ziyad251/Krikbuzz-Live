import { Request, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import {
  PredictionError,
  predictionService
} from "../services/prediction.service";

function errorStatus(error: unknown) {
  return error instanceof PredictionError ? error.status : 500;
}

export async function submitPrediction(req: AuthenticatedRequest, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string" || !req.auth) {
    return res.status(400).json({ error: "Invalid prediction request" });
  }

  try {
    const prediction = await predictionService.submit(
      req.auth.userId,
      req.auth.role,
      id,
      req.body?.innings,
      req.body?.over,
      req.body?.bucket
    );
    return res.status(201).json({ prediction });
  } catch (error) {
    return res.status(errorStatus(error)).json({
      error: error instanceof Error ? error.message : "Failed to submit prediction"
    });
  }
}

export async function getUserPredictions(req: AuthenticatedRequest, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string" || !req.auth) {
    return res.status(400).json({ error: "Invalid prediction request" });
  }

  try {
    const predictions = await predictionService.getUserPredictions(req.auth.userId, id);
    return res.json({ predictions });
  } catch (error) {
    return res.status(errorStatus(error)).json({
      error: error instanceof Error ? error.message : "Failed to load predictions"
    });
  }
}

export async function getLeaderboard(req: Request, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match id" });
  }

  try {
    const result = await predictionService.getLeaderboard(id);
    return res.json(result);
  } catch (error) {
    return res.status(errorStatus(error)).json({
      error: error instanceof Error ? error.message : "Failed to load leaderboard"
    });
  }
}
