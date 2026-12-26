export type MatchStatus = "LIVE" | "COMPLETED";

export interface MatchSummary {
  id: string;
  name: string;
  status: MatchStatus;
  currentInnings: number;
  battingTeam: string;
  bowlingTeam: string;
  maxOvers: number;
  upcomingOver: number;
  predictionOpen: boolean;
  createdAt: string;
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

export interface Delivery {
  id: string;
  matchId: string;
  seq: number;
  innings: number;
  inningsId: string;
  overNumber: number;
  ballNumber: number;
  deliveryType: "NORMAL" | "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE";
  runsOffBat: number;
  wideRuns: number;
  noBallRuns: number;
  byeRuns: number;
  legByeRuns: number;
  extraRuns: number;
  totalRuns: number;
  isLegal: boolean;
  wicket: boolean;
  wicketKind: string | null;
  dismissedBatter: string | null;
  batter: string;
  bowler: string;
  timestamp: string;
  commentary: string | null;
  commentaryStatus: "PENDING" | "READY" | "FAILED";
  commentaryGeneratedAt: string | null;
}

export interface MatchResponse {
  match: Omit<MatchSummary, "createdAt">;
  scoreboard: Scoreboard;
}
