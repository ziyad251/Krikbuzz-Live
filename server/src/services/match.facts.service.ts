import { matchRepository } from "../repositories/match.repository";
import { parseMatchState } from "./match.state";

export interface MatchFacts {
  matchId: string;
  innings: number;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  runRate: number;
  currentBatter: string;
  currentBowler: string;
  topScorer: { name: string; runs: number } | null;
  boundaries: number;
  previousOver: {
    overNumber: number;
    runs: number;
    wickets: number;
  } | null;
}

export interface MatchFactsRepository {
  findById(id: string): Promise<{
    id: string;
    state: Parameters<typeof parseMatchState>[0];
  } | null>;
  getAllBalls(matchId: string): Promise<Array<{
    inningsId: string;
    overNumber: number;
    runsOffBat: number;
    totalRuns: number;
    isLegal: boolean;
    wicket: boolean;
    batter: string;
  }>>;
}

export class MatchFactsService {
  constructor(private readonly repository: MatchFactsRepository) {}

  async getFacts(matchId: string): Promise<MatchFacts> {
    const match = await this.repository.findById(matchId);
    if (!match) {
      throw new Error("Match was not found");
    }

    const state = parseMatchState(match.state);
    const deliveries = await this.repository.getAllBalls(matchId);
    const inningsDeliveries = deliveries.filter(
      (delivery) => delivery.inningsId === state.inningsId
    );
    const totalRuns = inningsDeliveries.reduce(
      (sum, delivery) => sum + delivery.totalRuns,
      0
    );
    const wickets = inningsDeliveries.filter((delivery) => delivery.wicket).length;
    const legalBalls = inningsDeliveries.filter((delivery) => delivery.isLegal).length;
    const runRate = legalBalls === 0
      ? 0
      : Number((totalRuns / (legalBalls / 6)).toFixed(2));

    const runsByBatter = new Map<string, number>();
    for (const delivery of inningsDeliveries) {
      runsByBatter.set(
        delivery.batter,
        (runsByBatter.get(delivery.batter) ?? 0) + delivery.runsOffBat
      );
    }
    const topScorer = Array.from(runsByBatter.entries())
      .sort((a, b) => b[1] - a[1])[0];

    const previousOverNumber = state.currentOver;
    const previousOverDeliveries = previousOverNumber > 0
      ? inningsDeliveries.filter(
          (delivery) => delivery.overNumber === previousOverNumber
        )
      : [];

    return {
      matchId,
      innings: state.innings,
      totalRuns,
      wickets,
      legalBalls,
      runRate,
      currentBatter: state.striker,
      currentBowler: state.bowler,
      topScorer: topScorer
        ? { name: topScorer[0], runs: topScorer[1] }
        : null,
      boundaries: inningsDeliveries.filter(
        (delivery) => delivery.runsOffBat === 4 || delivery.runsOffBat === 6
      ).length,
      previousOver: previousOverNumber > 0
        ? {
            overNumber: previousOverNumber,
            runs: previousOverDeliveries.reduce(
              (sum, delivery) => sum + delivery.totalRuns,
              0
            ),
            wickets: previousOverDeliveries.filter(
              (delivery) => delivery.wicket
            ).length
          }
        : null
    };
  }
}

export const matchFactsService = new MatchFactsService(matchRepository);
