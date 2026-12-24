import { Prisma } from "@prisma/client";
import { MatchState } from "./match.engine";

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

export function parseMatchState(value: Prisma.JsonValue): MatchState {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Stored match state is invalid");
  }

  const state = value as Prisma.JsonObject;
  if (
    (state.innings !== 1 && state.innings !== 2) ||
    !isString(state.inningsId) ||
    !isString(state.teamA) ||
    !isString(state.teamB) ||
    !isString(state.battingTeam) ||
    !isString(state.bowlingTeam) ||
    !isNumber(state.currentOver) ||
    !isNumber(state.currentBall) ||
    !isNumber(state.inningsRuns) ||
    !isNumber(state.inningsWickets) ||
    !isNumber(state.inningsLegalBalls) ||
    !isString(state.striker) ||
    !isString(state.nonStriker) ||
    !isString(state.bowler) ||
    !isNumber(state.nextBatterNumber) ||
    !isNumber(state.nextBowlerNumber) ||
    !isNumber(state.maxOvers) ||
    !isNumber(state.maxWickets)
  ) {
    throw new Error("Stored match state is incomplete");
  }

  return {
    ...(state as unknown as MatchState),
    overStarted: state.overStarted === true
  };
}
