import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { env } from "../config/env";

export interface JwtIdentity {
  userId: string;
  role: UserRole;
}

export function verifyJwt(token: string): JwtIdentity {
  const payload = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
  if (!payload.sub || !payload.role) {
    throw new Error("Invalid token");
  }

  return {
    userId: payload.sub,
    role: payload.role as UserRole
  };
}
