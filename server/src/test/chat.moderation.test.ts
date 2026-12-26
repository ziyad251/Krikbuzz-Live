import { describe, expect, it, vi } from "vitest";
import {
  AiProviderUnavailableError
} from "../ai/gemini.client";
import {
  ChatModerationService,
  ModerationUnavailableError
} from "../services/chat.moderation";

describe("chat moderation", () => {
  it("allows legitimate cricket discussion", async () => {
    const provider = {
      generateText: vi.fn().mockResolvedValue('{"allowed":true,"reason":""}')
    };
    const moderation = new ChatModerationService(provider);

    await expect(moderation.moderate("Great cover drive!"))
      .resolves.toEqual({ allowed: true, reason: "" });
  });

  it("blocks abusive messages", async () => {
    const provider = {
      generateText: vi.fn().mockResolvedValue('{"allowed":false,"reason":"Harassment"}')
    };
    const moderation = new ChatModerationService(provider);

    await expect(moderation.moderate("abusive text"))
      .resolves.toEqual({ allowed: false, reason: "Harassment" });
  });

  it("fails closed for invalid provider output", async () => {
    const provider = {
      generateText: vi.fn().mockResolvedValue("not-json")
    };
    const moderation = new ChatModerationService(provider);

    await expect(moderation.moderate("message"))
      .rejects.toBeInstanceOf(ModerationUnavailableError);
  });

  it("fails closed when the provider is unavailable", async () => {
    const provider = {
      generateText: vi.fn().mockRejectedValue(
        new AiProviderUnavailableError("offline")
      )
    };
    const moderation = new ChatModerationService(provider);

    await expect(moderation.moderate("message"))
      .rejects.toBeInstanceOf(ModerationUnavailableError);
  });
});
