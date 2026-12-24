import { Router } from "express";
import { getBalls, getMatch, getMatches } from "../controllers/match.controller";

export const matchRouter = Router();

matchRouter.get("/", getMatches);
matchRouter.get("/:id", getMatch);
matchRouter.get("/:id/balls", getBalls);
