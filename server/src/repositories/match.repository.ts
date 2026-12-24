import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { createInitialMatchState, MatchState } from "../services/match.engine";

export interface DeliveryRecord {
  matchId: string;
  seq: number;
  innings: number;
  inningsId: string;
  overNumber: number;
  ballNumber: number;
  deliveryType: Prisma.DeliveryUncheckedCreateInput["deliveryType"];
  runsOffBat: number;
  wideRuns: number;
  noBallRuns: number;
  byeRuns: number;
  legByeRuns: number;
  extraRuns: number;
  totalRuns: number;
  isLegal: boolean;
  wicket: boolean;
  wicketKind: Prisma.DeliveryUncheckedCreateInput["wicketKind"];
  dismissedBatter: string | null;
  batter: string;
  bowler: string;
  timestamp: Date;
}

export interface PersistDeliveryInput {
  matchId: string;
  instanceId: string;
  leaseUntil: Date;
  state: MatchState;
  delivery: DeliveryRecord;
}

export type PersistedDelivery = DeliveryRecord & { id: string };

export class SimulatorLockLostError extends Error {
  constructor() {
    super("Simulator lock was lost");
    this.name = "SimulatorLockLostError";
  }
}

function toJsonValue(state: MatchState): Prisma.InputJsonValue {
  return {
    innings: state.innings,
    inningsId: state.inningsId,
    teamA: state.teamA,
    teamB: state.teamB,
    battingTeam: state.battingTeam,
    bowlingTeam: state.bowlingTeam,
    currentOver: state.currentOver,
    currentBall: state.currentBall,
    inningsRuns: state.inningsRuns,
    inningsWickets: state.inningsWickets,
    inningsLegalBalls: state.inningsLegalBalls,
    striker: state.striker,
    nonStriker: state.nonStriker,
    bowler: state.bowler,
    nextBatterNumber: state.nextBatterNumber,
    nextBowlerNumber: state.nextBowlerNumber,
    maxOvers: state.maxOvers,
    maxWickets: state.maxWickets,
    overStarted: state.overStarted
  };
}

export const matchRepository = {
  async ensureDemoMatch() {
    const state = createInitialMatchState("India", "Australia", 2);
    return prisma.match.upsert({
      where: { id: "demo" },
      update: {},
      create: {
        id: "demo",
        name: "Krikbuzz Live Demo",
        currentInnings: 1,
        battingTeam: state.battingTeam,
        bowlingTeam: state.bowlingTeam,
        maxOvers: state.maxOvers,
        state: toJsonValue(state)
      }
    });
  },

  findMany() {
    return prisma.match.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        status: true,
        currentInnings: true,
        battingTeam: true,
        bowlingTeam: true,
        maxOvers: true,
        createdAt: true
      }
    });
  },

  findById(id: string) {
    return prisma.match.findUnique({ where: { id } });
  },

  getBalls(matchId: string, since: number) {
    return prisma.delivery.findMany({
      where: {
        matchId,
        seq: { gt: since }
      },
      orderBy: { seq: "asc" }
    });
  },

  getAllBalls(matchId: string) {
    return prisma.delivery.findMany({
      where: { matchId },
      orderBy: { seq: "asc" }
    });
  },

  async acquireSimulatorLock(matchId: string, instanceId: string, leaseUntil: Date) {
    const now = new Date();
    const result = await prisma.match.updateMany({
      where: {
        id: matchId,
        OR: [
          { simulatorInstanceId: null },
          { simulatorLeaseExpiresAt: null },
          { simulatorLeaseExpiresAt: { lte: now } }
        ]
      },
      data: {
        simulatorInstanceId: instanceId,
        simulatorLeaseExpiresAt: leaseUntil
      }
    });
    return result.count === 1;
  },

  async renewSimulatorLock(matchId: string, instanceId: string, leaseUntil: Date) {
    const result = await prisma.match.updateMany({
      where: {
        id: matchId,
        simulatorInstanceId: instanceId,
        simulatorLeaseExpiresAt: { gt: new Date() }
      },
      data: { simulatorLeaseExpiresAt: leaseUntil }
    });
    return result.count === 1;
  },

  async releaseSimulatorLock(matchId: string, instanceId: string) {
    const result = await prisma.match.updateMany({
      where: {
        id: matchId,
        simulatorInstanceId: instanceId
      },
      data: {
        simulatorInstanceId: null,
        simulatorLeaseExpiresAt: null
      }
    });
    return result.count === 1;
  },

  async persistDelivery(input: PersistDeliveryInput) {
    const now = new Date();
    return prisma.$transaction(async (transaction) => {
      const lock = await transaction.match.updateMany({
        where: {
          id: input.matchId,
          simulatorInstanceId: input.instanceId,
          simulatorLeaseExpiresAt: { gt: now }
        },
        data: {
          currentInnings: input.state.innings,
          battingTeam: input.state.battingTeam,
          bowlingTeam: input.state.bowlingTeam,
          state: toJsonValue(input.state),
          lastSequence: input.delivery.seq,
          simulatorLeaseExpiresAt: input.leaseUntil,
          updatedAt: now
        }
      });

      if (lock.count !== 1) {
        throw new SimulatorLockLostError();
      }

      return transaction.delivery.create({ data: input.delivery });
    });
  }
};
