import { AiProvider, AiProviderUnavailableError, geminiClient } from "../ai/gemini.client";
import {
  MatchFacts,
  MatchFactsService,
  matchFactsService
} from "./match.facts.service";

export type AskCategory =
  | "top_scorer"
  | "total_runs"
  | "wickets"
  | "run_rate"
  | "current_batter"
  | "boundaries"
  | "previous_over"
  | "unsupported";

export interface VerifiedAnswer {
  answer: string;
  requiredTerms: string[];
}

export class AskService {
  constructor(
    private readonly provider: AiProvider,
    private readonly factsService: Pick<MatchFactsService, "getFacts">
  ) {}

  async ask(matchId: string, question: unknown): Promise<{ answer: string }> {
    if (typeof question !== "string" || question.trim().length < 3) {
      return { answer: "Please ask a cricket question about the match." };
    }

    const category = await this.classifyQuestion(question.trim());
    if (category === "unsupported") {
      return {
        answer: "I can only answer questions grounded in the stored match data."
      };
    }

    const facts = await this.factsService.getFacts(matchId);
    const verified = this.buildVerifiedAnswer(category, facts);
    const answer = await this.generateNaturalAnswer(question.trim(), verified);
    return { answer };
  }

  private async classifyQuestion(question: string): Promise<AskCategory> {
    const prompt = [
      "Classify this cricket question into exactly one JSON category.",
      "Return only JSON: {\"category\":\"...\"}.",
      "Categories: top_scorer, total_runs, wickets, run_rate, current_batter, boundaries, previous_over, unsupported.",
      `Question: ${JSON.stringify(question)}`
    ].join("\n");

    try {
      const response = await this.provider.generateText(prompt, "application/json");
      const parsed = JSON.parse(response) as { category?: unknown };
      if (
        parsed.category === "top_scorer"
        || parsed.category === "total_runs"
        || parsed.category === "wickets"
        || parsed.category === "run_rate"
        || parsed.category === "current_batter"
        || parsed.category === "boundaries"
        || parsed.category === "previous_over"
        || parsed.category === "unsupported"
      ) {
        return parsed.category;
      }
    } catch (error) {
      if (!(error instanceof AiProviderUnavailableError)) {
        // Invalid model output falls through to deterministic classification.
      }
    }

    const normalized = question.toLowerCase();
    if (normalized.includes("top scorer") || normalized.includes("highest score")) {
      return "top_scorer";
    }
    if (normalized.includes("run rate")) {
      return "run_rate";
    }
    if (normalized.includes("wicket")) {
      return "wickets";
    }
    if (normalized.includes("current batter") || normalized.includes("currently batting")) {
      return "current_batter";
    }
    if (normalized.includes("boundary") || normalized.includes("four")) {
      return "boundaries";
    }
    if (normalized.includes("previous over") || normalized.includes("last over")) {
      return "previous_over";
    }
    if (normalized.includes("how many runs") || normalized.includes("total runs")) {
      return "total_runs";
    }
    return "unsupported";
  }

  private buildVerifiedAnswer(category: AskCategory, facts: MatchFacts): VerifiedAnswer {
    if (category === "top_scorer") {
      if (!facts.topScorer) {
        return {
          answer: "The top scorer is unavailable because no batter has scored a run.",
          requiredTerms: ["unavailable"]
        };
      }
      return {
        answer: `${facts.topScorer.name} is the top scorer with ${facts.topScorer.runs} runs.`,
        requiredTerms: [facts.topScorer.name, String(facts.topScorer.runs)]
      };
    }
    if (category === "total_runs") {
      return {
        answer: `The current innings has scored ${facts.totalRuns} runs.`,
        requiredTerms: [String(facts.totalRuns)]
      };
    }
    if (category === "wickets") {
      return {
        answer: `${facts.wickets} wickets have fallen in the current innings.`,
        requiredTerms: [String(facts.wickets)]
      };
    }
    if (category === "run_rate") {
      return {
        answer: `The current run rate is ${facts.runRate}.`,
        requiredTerms: [String(facts.runRate)]
      };
    }
    if (category === "current_batter") {
      return {
        answer: `The current batter is ${facts.currentBatter}.`,
        requiredTerms: [facts.currentBatter]
      };
    }
    if (category === "boundaries") {
      return {
        answer: `${facts.boundaries} boundaries have been hit in the current innings.`,
        requiredTerms: [String(facts.boundaries)]
      };
    }
    if (category === "previous_over") {
      if (!facts.previousOver) {
        return {
          answer: "No previous over has been completed.",
          requiredTerms: ["No previous over"]
        };
      }
      return {
        answer: `Previous over ${facts.previousOver.overNumber} produced ${facts.previousOver.runs} runs and ${facts.previousOver.wickets} wickets.`,
        requiredTerms: [
          String(facts.previousOver.overNumber),
          String(facts.previousOver.runs),
          String(facts.previousOver.wickets)
        ]
      };
    }

    return {
      answer: "I can only answer questions grounded in the stored match data.",
      requiredTerms: ["stored match data"]
    };
  }

  private async generateNaturalAnswer(
    question: string,
    verified: VerifiedAnswer
  ): Promise<string> {
    const prompt = [
      "Rephrase the verified answer naturally.",
      "Do not change any number or player name.",
      "Do not add statistics or match events.",
      `Question: ${JSON.stringify(question)}`,
      `Verified answer: ${JSON.stringify(verified.answer)}`
    ].join("\n");

    try {
      const response = (await this.provider.generateText(prompt)).trim();
      const grounded = verified.requiredTerms.every((term) =>
        response.toLowerCase().includes(term.toLowerCase())
      );
      return grounded ? response : verified.answer;
    } catch {
      return verified.answer;
    }
  }
}

export const askService = new AskService(geminiClient, matchFactsService);
