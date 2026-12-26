import { Router } from "express";
import { askMatch } from "../controllers/ask.controller";

export const askRouter = Router();

askRouter.post("/:id/ask", askMatch);
