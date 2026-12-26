import { Request, Response } from "express";
import { askService } from "../services/ask.service";

export async function askMatch(req: Request, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match id" });
  }

  try {
    const result = await askService.ask(id, req.body?.question);
    return res.json(result);
  } catch (error) {
    const status = error instanceof Error && error.message === "Match was not found"
      ? 404
      : 500;
    return res.status(status).json({
      error: status === 404 ? "Match was not found" : "Unable to answer the question"
    });
  }
}
