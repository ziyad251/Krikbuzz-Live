import { AiProvider, AiProviderUnavailableError } from "../ai/gemini.client";

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

export class ModerationUnavailableError extends Error {
  constructor() {
    super("Chat moderation is temporarily unavailable");
    this.name = "ModerationUnavailableError";
  }
}

export class ChatModerationService {
  constructor(private readonly provider: AiProvider) {}

  async moderate(text: string): Promise<ModerationResult> {
    const prompt = [
      "Classify the following fan chat message for abuse.",
      "Allow legitimate cricket discussion, team support, praise, criticism, and harmless emojis.",
      "Block hate, harassment, threats, sexual abuse, self-harm encouragement, or spam.",
      "Return only JSON with exactly this shape:",
      '{"allowed":true,"reason":""}',
      "If blocked, set allowed to false and provide a short reason.",
      `Message: ${JSON.stringify(text)}`
    ].join("\n");

    let response: string;
    try {
      response = await this.provider.generateText(prompt, "application/json");
    } catch (error) {
      if (error instanceof AiProviderUnavailableError) {
        throw new ModerationUnavailableError();
      }
      throw error;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(response);
    } catch {
      throw new ModerationUnavailableError();
    }

    if (
      !parsed
      || typeof parsed !== "object"
      || typeof (parsed as { allowed?: unknown }).allowed !== "boolean"
    ) {
      throw new ModerationUnavailableError();
    }

    const result = parsed as { allowed: boolean; reason?: unknown };
    return {
      allowed: result.allowed,
      reason: typeof result.reason === "string" ? result.reason : undefined
    };
  }
}
