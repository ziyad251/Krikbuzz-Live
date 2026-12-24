import { Prisma } from "@prisma/client";
import { parseMatchState } from "./match.state";

export interface ScoreboardDelivery {
  inningsId: string;
  totalRuns: number;
  isLegal: boolean;
  wicket: boolean;
}

export interface MatchForScoreboard {
  currentInnings: number;
  battingTeam: string;
  bowlingTeam: string;
  state: Prisma.JsonValue;
}

export interface Scoreboard {
  totalRuns: number;
  wickets: number;
  overs: number;
  oversDisplay: string;
  legalBalls: number;
  runRate: number;
  currentInnings: number;
  battingTeam: string;
  bowlingTeam: string;
}

export function calculateScoreboard(
  match: MatchForScoreboard,
  deliveries: ScoreboardDelivery[]
): Scoreboard {
  const state = parseMatchState(match.state);
  const inningsDeliveries = deliveries.filter((delivery) => delivery.inningsId === state.inningsId);
  const totalRuns = inningsDeliveries.reduce((sum, delivery) => sum + delivery.totalRuns, 0);
  const wickets = inningsDeliveries.filter((delivery) => delivery.wicket).length;
  const legalBalls = inningsDeliveries.filter((delivery) => delivery.isLegal).length;
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInOver = legalBalls % 6;
  const overs = Number(`${completedOvers}.${ballsInOver}`);
  const runRate = legalBalls === 0 ? 0 : Number((totalRuns / (legalBalls / 6)).toFixed(2));

  return {
    totalRuns,
    wickets,
    overs,
    oversDisplay: `${completedOvers}.${ballsInOver}`,
    legalBalls,
    runRate,
    currentInnings: match.currentInnings,
    battingTeam: match.battingTeam,
    bowlingTeam: match.bowlingTeam
  };
}
