import { Request, Response } from "express";
import { authService } from "../services/auth.service";

export async function signup(req: Request, res: Response) {
  try {
    const result = await authService.signup(req.body?.email, req.body?.password, req.body?.name);
    return res.status(201).json(result);
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500;
    const message = status === 500 ? "Failed to create account" : (error as Error).message;
    return res.status(status).json({ error: message });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const result = await authService.login(req.body?.email, req.body?.password);
    return res.status(200).json(result);
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500;
    const message = status === 500 ? "Failed to login" : (error as Error).message;
    return res.status(status).json({ error: message });
  }
}
