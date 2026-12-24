import { randomUUID } from "node:crypto";
import { DeliveryType, WicketKind } from "@prisma/client";

export type DismissedBatter = "striker" | "nonStriker";

export interface MatchState {
  innings: 1 | 2;
  inningsId: string;
  teamA: string;
  teamB: string;
  battingTeam: string;
  bowlingTeam: string;
  currentOver: number;
  currentBall: number;
  inningsRuns: number;
  inningsWickets: number;
  inningsLegalBalls: number;
  striker: string;
  nonStriker: string;
  bowler: string;
  nextBatterNumber: number;
  nextBowlerNumber: number;
  maxOvers: number;
  maxWickets: number;
  overStarted: boolean;
}

export interface DeliveryInput {
  deliveryType: DeliveryType;
  runsOffBat: number;
  wideRuns: number;
  noBallRuns: number;
  byeRuns: number;
  legByeRuns: number;
  wicket?: {
    kind: WicketKind;
    dismissedBatter: DismissedBatter;
  };
}

export interface EngineDelivery {
  innings: number;
  inningsId: string;
  overNumber: number;
  ballNumber: number;
  deliveryType: DeliveryType;
  runsOffBat: number;
  wideRuns: number;
  noBallRuns: number;
  byeRuns: number;
  legByeRuns: number;
  extraRuns: number;
  totalRuns: number;
  isLegal: boolean;
  wicket: boolean;
  wicketKind: WicketKind | null;
  dismissedBatter: string | null;
  batter: string;
  bowler: string;
  timestamp: Date;
}

export interface EngineResult {
  delivery: EngineDelivery;
  nextState: MatchState;
  inningsEnded: boolean;
}

function assertInteger(name: string, value: number, minimum: number, maximum?: number) {
  if (!Number.isInteger(value) || value < minimum || (maximum !== undefined && value > maximum)) {
    throw new Error(`${name} is outside the allowed range`);
  }
}

function validateDelivery(input: DeliveryInput) {
  assertInteger("runsOffBat", input.runsOffBat, 0, 6);
  assertInteger("wideRuns", input.wideRuns, 0, 5);
  assertInteger("noBallRuns", input.noBallRuns, 0, 1);
  assertInteger("byeRuns", input.byeRuns, 0, 4);
  assertInteger("legByeRuns", input.legByeRuns, 0, 4);

  if (input.deliveryType === DeliveryType.NORMAL) {
    if (input.wideRuns || input.noBallRuns || input.byeRuns || input.legByeRuns) {
      throw new Error("A normal delivery cannot contain extras");
    }
  } else if (input.deliveryType === DeliveryType.WIDE) {
    if (input.wideRuns < 1 || input.runsOffBat || input.noBallRuns || input.byeRuns || input.legByeRuns) {
      throw new Error("A wide delivery must contain only wide runs");
    }
  } else if (input.deliveryType === DeliveryType.NO_BALL) {
    if (input.noBallRuns !== 1 || input.wideRuns || input.byeRuns || input.legByeRuns) {
      throw new Error("A no-ball delivery must contain one no-ball run and no other extras");
    }
  } else if (input.deliveryType === DeliveryType.BYE) {
    if (input.byeRuns < 1 || input.runsOffBat || input.wideRuns || input.noBallRuns || input.legByeRuns) {
      throw new Error("A bye delivery must contain only bye runs");
    }
  } else if (input.deliveryType === DeliveryType.LEG_BYE) {
    if (input.legByeRuns < 1 || input.runsOffBat || input.wideRuns || input.noBallRuns || input.byeRuns) {
      throw new Error("A leg-bye delivery must contain only leg-bye runs");
    }
  }
}

function createNextInningsState(state: MatchState, inningsId: string): MatchState {
  const innings = state.innings === 1 ? 2 : 1;
  const battingTeam = innings === 1 ? state.teamA : state.teamB;
  const bowlingTeam = innings === 1 ? state.teamB : state.teamA;

  return {
    ...state,
    innings,
    inningsId,
    battingTeam,
    bowlingTeam,
    currentOver: 0,
    currentBall: 0,
    inningsRuns: 0,
    inningsWickets: 0,
    inningsLegalBalls: 0,
    striker: "Batter 1",
    nonStriker: "Batter 2",
    bowler: "Bowler 1",
    nextBatterNumber: 3,
    nextBowlerNumber: 2
  };
}

export function createInitialMatchState(
  teamA = "India",
  teamB = "Australia",
  maxOvers = 2,
  inningsId = randomUUID()
): MatchState {
  return {
    innings: 1,
    inningsId,
    teamA,
    teamB,
    battingTeam: teamA,
    bowlingTeam: teamB,
    currentOver: 0,
    currentBall: 0,
    inningsRuns: 0,
    inningsWickets: 0,
    inningsLegalBalls: 0,
    striker: "Batter 1",
    nonStriker: "Batter 2",
    bowler: "Bowler 1",
    nextBatterNumber: 3,
    nextBowlerNumber: 2,
    maxOvers,
    maxWickets: 10,
    overStarted: false
  };
}

export function applyDelivery(
  state: MatchState,
  input: DeliveryInput,
  nextInningsId = randomUUID()
): EngineResult {
  validateDelivery(input);

  const isLegal = input.deliveryType !== DeliveryType.WIDE && input.deliveryType !== DeliveryType.NO_BALL;
  const extraRuns = input.wideRuns + input.noBallRuns + input.byeRuns + input.legByeRuns;
  const totalRuns = input.runsOffBat + extraRuns;
  const oldStriker = state.striker;
  const oldNonStriker = state.nonStriker;
  const runsForStrikeRotation = input.runsOffBat + input.byeRuns + input.legByeRuns;
  const rotateForRuns = runsForStrikeRotation % 2 === 1;
  const newBatter = `Batter ${state.nextBatterNumber}`;

  let striker = oldStriker;
  let nonStriker = oldNonStriker;
  let nextBatterNumber = state.nextBatterNumber;
  let inningsWickets = state.inningsWickets;

  if (input.wicket) {
    inningsWickets += 1;
    nextBatterNumber += 1;

    if (input.wicket.dismissedBatter === "striker") {
      if (rotateForRuns) {
        striker = oldNonStriker;
        nonStriker = newBatter;
      } else {
        striker = newBatter;
        nonStriker = oldNonStriker;
      }
    } else if (rotateForRuns) {
      striker = newBatter;
      nonStriker = oldStriker;
    } else {
      striker = oldStriker;
      nonStriker = newBatter;
    }
  } else if (rotateForRuns) {
    striker = oldNonStriker;
    nonStriker = oldStriker;
  }

  let currentBall = state.currentBall;
  let currentOver = state.currentOver;
  let bowler = state.bowler;
  let nextBowlerNumber = state.nextBowlerNumber;
  let overStarted = true;

  if (isLegal) {
    currentBall += 1;
  }

  if (isLegal && currentBall === 6) {
    currentOver += 1;
    currentBall = 0;
    [striker, nonStriker] = [nonStriker, striker];
    bowler = `Bowler ${nextBowlerNumber}`;
    nextBowlerNumber = nextBowlerNumber === 1 ? 2 : 1;
    overStarted = false;
  }

  const inningsEnded =
    inningsWickets >= state.maxWickets ||
    (isLegal && currentOver >= state.maxOvers);

  const nextState: MatchState = inningsEnded
    ? createNextInningsState(state, nextInningsId)
    : {
        ...state,
        currentOver,
        currentBall,
        inningsRuns: state.inningsRuns + totalRuns,
        inningsWickets,
        inningsLegalBalls: state.inningsLegalBalls + (isLegal ? 1 : 0),
        striker,
        nonStriker,
        bowler,
        nextBatterNumber,
        nextBowlerNumber,
        overStarted
      };

  const dismissedBatter = input.wicket
    ? input.wicket.dismissedBatter === "striker"
      ? oldStriker
      : oldNonStriker
    : null;

  return {
    inningsEnded,
    nextState,
    delivery: {
      innings: state.innings,
      inningsId: state.inningsId,
      overNumber: state.currentOver + 1,
      ballNumber: state.currentBall + 1,
      deliveryType: input.deliveryType,
      runsOffBat: input.runsOffBat,
      wideRuns: input.wideRuns,
      noBallRuns: input.noBallRuns,
      byeRuns: input.byeRuns,
      legByeRuns: input.legByeRuns,
      extraRuns,
      totalRuns,
      isLegal,
      wicket: Boolean(input.wicket),
      wicketKind: input.wicket?.kind ?? null,
      dismissedBatter,
      batter: state.striker,
      bowler: state.bowler,
      timestamp: new Date()
    }
  };
}
