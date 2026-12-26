import { Router } from "express";
import {
  getChatHistory,
  submitChat
} from "../controllers/chat.controller";
import { authenticate, requireRole } from "../middleware/auth.middleware";

export const chatRouter = Router();

chatRouter.post(
  "/:id/chat",
  authenticate,
  requireRole("fan"),
  submitChat
);

chatRouter.get("/:id/chat", getChatHistory);
