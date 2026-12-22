import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { env } from "../config/env";
import { userRepository } from "../repositories/user.repository";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

function publicUser(user: AuthUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}

function createToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn } as SignOptions
  );
}

export const authService = {
  async signup(emailInput: string, password: string, name: string) {
    const email = emailInput.trim().toLowerCase();
    if (!email || !password || !name.trim()) {
      throw Object.assign(new Error("Email, password, and name are required"), { status: 400 });
    }
    if (password.length < 8) {
      throw Object.assign(new Error("Password must be at least 8 characters"), { status: 400 });
    }

    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw Object.assign(new Error("An account with this email already exists"), { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await userRepository.create({
      email,
      name: name.trim(),
      passwordHash
    });

    const publicProfile = publicUser(user);
    return { token: createToken(publicProfile), user: publicProfile };
  },

  async login(emailInput: string, password: string) {
    const email = emailInput.trim().toLowerCase();
    if (!email || !password) {
      throw Object.assign(new Error("Email and password are required"), { status: 400 });
    }

    const user = await userRepository.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw Object.assign(new Error("Invalid email or password"), { status: 401 });
    }

    const publicProfile = publicUser(user);
    return { token: createToken(publicProfile), user: publicProfile };
  }
};
