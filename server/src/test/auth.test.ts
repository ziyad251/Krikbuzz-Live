import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import express from "express";

vi.mock("../repositories/user.repository", () => ({
  userRepository: {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn()
  }
}));

import { createApp } from "../app";
import { userRepository } from "../repositories/user.repository";
import { authenticate, requireRole } from "../middleware/auth.middleware";

const mockedUsers = vi.mocked(userRepository);

describe("Day 1 API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns backend health", async () => {
    const response = await request(createApp()).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", service: "krikbuzz-live" });
  });

  it("signs up a fan and never exposes a password hash", async () => {
    mockedUsers.findByEmail.mockResolvedValue(null);
    mockedUsers.create.mockImplementation(async (input) => ({
      id: "user-123",
      email: input.email,
      name: input.name,
      passwordHash: input.passwordHash,
      role: "fan",
      createdAt: new Date(),
      updatedAt: new Date()
    }));

    const response = await request(createApp()).post("/api/auth/signup").send({
      email: "fan@example.com",
      password: "password123",
      name: "Cricket Fan"
    });

    expect(response.status).toBe(201);
    expect(response.body.token).toBeTypeOf("string");
    expect(response.body.user).toEqual({
      id: "user-123",
      name: "Cricket Fan",
      email: "fan@example.com",
      role: "fan"
    });
    expect(JSON.stringify(response.body)).not.toContain("passwordHash");
  });

  it("rejects duplicate registrations", async () => {
    mockedUsers.findByEmail.mockResolvedValue({
      id: "existing",
      email: "fan@example.com",
      name: "Existing Fan",
      passwordHash: "hash",
      role: "fan",
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const response = await request(createApp()).post("/api/auth/signup").send({
      email: "fan@example.com",
      password: "password123",
      name: "Cricket Fan"
    });

    expect(response.status).toBe(409);
  });

  it("logs in with valid credentials", async () => {
    const passwordHash = await bcrypt.hash("password123", 4);
    mockedUsers.findByEmail.mockResolvedValue({
      id: "user-123",
      email: "fan@example.com",
      name: "Cricket Fan",
      passwordHash,
      role: "fan",
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const response = await request(createApp()).post("/api/auth/login").send({
      email: "fan@example.com",
      password: "password123"
    });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe("fan");
  });

  it("rejects invalid login credentials", async () => {
    mockedUsers.findByEmail.mockResolvedValue(null);
    const response = await request(createApp()).post("/api/auth/login").send({
      email: "fan@example.com",
      password: "wrong-password"
    });
    expect(response.status).toBe(401);
  });

  it("rejects fan users from admin-only routes", async () => {
    const app = express();
    app.get("/admin", authenticate, requireRole("admin"), (_req, res) => res.json({ ok: true }));
    const token = jwt.sign({ sub: "fan-1", role: "fan" }, "test-only-secret-with-sufficient-length");

    const response = await request(app).get("/admin").set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(403);
  });
});
