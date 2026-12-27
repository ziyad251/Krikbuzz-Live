import { Router } from "express";
import {
  getBalls,
  getMatch,
  getMatches,
  simulateMatch
} from "../controllers/match.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";

export const matchRouter = Router();

matchRouter.get("/", getMatches);
matchRouter.get("/:id", getMatch);
matchRouter.get("/:id/balls", getBalls);
matchRouter.post(
  "/:id/simulate",
  authenticate,
  requireRole("admin"),
  simulateMatch
);
