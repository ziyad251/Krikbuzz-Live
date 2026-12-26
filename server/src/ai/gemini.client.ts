import { env } from "../config/env";

export interface AiProvider {
  generateText(prompt: string, responseMimeType?: string): Promise<string>;
}

export class AiProviderUnavailableError extends Error {
  constructor(message = "AI provider is unavailable") {
    super(message);
    this.name = "AiProviderUnavailableError";
  }
}

export class GeminiClient implements AiProvider {
  constructor(
    private readonly apiKey = env.geminiApiKey,
    private readonly model = env.geminiModel,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async generateText(prompt: string, responseMimeType?: string): Promise<string> {
    if (!this.apiKey) {
      throw new AiProviderUnavailableError("GEMINI_API_KEY is not configured");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: responseMimeType
            ? { responseMimeType }
            : undefined
        })
      });
    } catch {
      throw new AiProviderUnavailableError("Gemini request failed");
    }

    if (!response.ok) {
      throw new AiProviderUnavailableError(`Gemini returned HTTP ${response.status}`);
    }

    let body: {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };
    try {
      body = await response.json() as typeof body;
    } catch {
      throw new AiProviderUnavailableError("Gemini returned invalid JSON");
    }

    const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new AiProviderUnavailableError("Gemini returned no text");
    }
    return text;
  }
}

export const geminiClient = new GeminiClient();
