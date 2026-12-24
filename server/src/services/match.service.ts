import { matchRepository } from "../repositories/match.repository";
import { parseMatchState } from "./match.state";
import { calculateScoreboard } from "./scoreboard.service";

export class MatchNotFoundError extends Error {
  constructor(id: string) {
    super(`Match '${id}' was not found`);
    this.name = "MatchNotFoundError";
  }
}

export const matchService = {
  async getMatches() {
    await matchRepository.ensureDemoMatch();
    return matchRepository.findMany();
  },

  async getMatch(id: string) {
    const match = await matchRepository.findById(id);
    if (!match) {
      throw new MatchNotFoundError(id);
    }

    const state = parseMatchState(match.state);
    const deliveries = await matchRepository.getAllBalls(id);
    const scoreboard = calculateScoreboard(match, deliveries);
    return {
      match: {
        id: match.id,
        name: match.name,
        status: match.status,
        currentInnings: match.currentInnings,
        battingTeam: match.battingTeam,
        bowlingTeam: match.bowlingTeam,
        maxOvers: match.maxOvers,
        upcomingOver: state.currentOver + 1,
        predictionOpen: !state.overStarted && state.currentBall === 0
      },
      scoreboard
    };
  },

  async getBalls(id: string, since: number) {
    const match = await matchRepository.findById(id);
    if (!match) {
      throw new MatchNotFoundError(id);
    }

    const balls = await matchRepository.getBalls(id, since);
    return balls.sort((a, b) => a.seq - b.seq);
  },

  parseState(match: { state: Parameters<typeof parseMatchState>[0] }) {
    return parseMatchState(match.state);
  }
};
