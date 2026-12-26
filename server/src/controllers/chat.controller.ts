import { Request, Response } from "express";
import { AuthenticatedRequest } from "../middleware/auth.middleware";
import { ChatError, chatService } from "../services/chat.service";

function errorStatus(error: unknown) {
  return error instanceof ChatError ? error.status : 500;
}

export async function submitChat(req: AuthenticatedRequest, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string" || !req.auth) {
    return res.status(400).json({ error: "Invalid chat request" });
  }

  try {
    const message = await chatService.submit(
      req.auth.userId,
      req.auth.role,
      id,
      req.body?.text
    );
    return res.status(201).json({ message });
  } catch (error) {
    return res.status(errorStatus(error)).json({
      error: error instanceof Error ? error.message : "Failed to send chat message"
    });
  }
}

export async function getChatHistory(req: Request, res: Response) {
  const id = req.params.id;
  if (typeof id !== "string") {
    return res.status(400).json({ error: "Invalid match id" });
  }

  try {
    const messages = await chatService.getHistory(id);
    return res.json({ messages });
  } catch (error) {
    return res.status(errorStatus(error)).json({
      error: error instanceof Error ? error.message : "Failed to load chat history"
    });
  }
}
