import { Request, Response } from "express";
import { MatchNotFoundError, matchService } from "../services/match.service";

function errorStatus(error: unknown) {
  return error instanceof MatchNotFoundError ? 404 : 500;
}

export async function getMatches(_req: Request, res: Response) {
  try {
    const matches = await matchService.getMatches();
    return res.json({ matches });
  } catch {
    return res.status(500).json({ error: "Failed to load matches" });
  }
}

export async function getMatch(req: Request, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match id" });
  }

  try {
    const result = await matchService.getMatch(id);
    return res.json(result);
  } catch (error) {
    return res.status(errorStatus(error)).json({
      error: error instanceof Error ? error.message : "Failed to load match"
    });
  }
}

export async function getBalls(req: Request, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match id" });
  }

  const sinceValue = req.query.since;
  const since = sinceValue === undefined ? 0 : Number(sinceValue);

  if (!Number.isInteger(since) || since < 0) {
    return res.status(400).json({ error: "since must be a non-negative integer" });
  }

  try {
    const balls = await matchService.getBalls(id, since);
    return res.json({ balls });
  } catch (error) {
    return res.status(errorStatus(error)).json({
      error: error instanceof Error ? error.message : "Failed to load ball history"
    });
  }
}
