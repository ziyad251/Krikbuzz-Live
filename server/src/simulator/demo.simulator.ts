import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  applyDelivery,
  DeliveryInput,
  MatchState
} from "../services/match.engine";
import { parseMatchState } from "../services/match.state";
import {
  PersistDeliveryInput,
  PersistedDelivery,
  SimulatorLockLostError
} from "../repositories/match.repository";

interface SimulatorMatch {
  lastSequence: number;
  state: Prisma.JsonValue;
}

export interface SimulatorRepository {
  ensureDemoMatch(): Promise<unknown>;
  findById(id: string): Promise<SimulatorMatch | null>;
  acquireSimulatorLock(matchId: string, instanceId: string, leaseUntil: Date): Promise<boolean>;
  renewSimulatorLock(matchId: string, instanceId: string, leaseUntil: Date): Promise<boolean>;
  releaseSimulatorLock(matchId: string, instanceId: string): Promise<boolean>;
  persistDelivery(input: PersistDeliveryInput): Promise<PersistedDelivery>;
}

export interface DemoSimulatorOptions {
  repository: SimulatorRepository;
  generator: () => DeliveryInput;
  intervalMs?: number;
  instanceId?: string;
  now?: () => Date;
  logger?: Pick<Console, "error">;
  onDelivery?: (delivery: PersistedDelivery) => void | Promise<void>;
}

const DEMO_MATCH_ID = "demo";
const LOCK_DURATION_MS = 15_000;

export class DemoSimulator {
  private readonly repository: SimulatorRepository;
  private readonly generator: () => DeliveryInput;
  private readonly intervalMs: number;
  private readonly instanceId: string;
  private readonly now: () => Date;
  private readonly logger: Pick<Console, "error">;
  private readonly onDelivery?: (delivery: PersistedDelivery) => void | Promise<void>;
  private intervalId: NodeJS.Timeout | null = null;
  private running = false;
  private lockAcquired = false;
  private tickInProgress = false;

  constructor(options: DemoSimulatorOptions) {
    this.repository = options.repository;
    this.generator = options.generator;
    this.intervalMs = options.intervalMs ?? 2_500;
    this.instanceId = options.instanceId ?? randomUUID();
    this.now = options.now ?? (() => new Date());
    this.logger = options.logger ?? console;
    this.onDelivery = options.onDelivery;
  }

  start(): boolean {
    if (this.running) {
      return false;
    }

    this.running = true;
    this.intervalId = setInterval(() => {
      void this.runTick();
    }, this.intervalMs);
    this.intervalId.unref();
    void this.runTick();
    return true;
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.lockAcquired) {
      try {
        await this.repository.releaseSimulatorLock(DEMO_MATCH_ID, this.instanceId);
      } catch (error) {
        this.logger.error("Failed to release demo simulator lock", error);
      }
      this.lockAcquired = false;
    }
  }

  async runTick(): Promise<void> {
    if (!this.running || this.tickInProgress) {
      return;
    }

    this.tickInProgress = true;
    try {
      if (!this.lockAcquired) {
        await this.repository.ensureDemoMatch();
        this.lockAcquired = await this.repository.acquireSimulatorLock(
          DEMO_MATCH_ID,
          this.instanceId,
          this.nextLeaseUntil()
        );
        if (!this.lockAcquired) {
          return;
        }
      } else {
        const renewed = await this.repository.renewSimulatorLock(
          DEMO_MATCH_ID,
          this.instanceId,
          this.nextLeaseUntil()
        );
        if (!renewed) {
          this.lockAcquired = false;
          this.lockAcquired = await this.repository.acquireSimulatorLock(
            DEMO_MATCH_ID,
            this.instanceId,
            this.nextLeaseUntil()
          );
          if (!this.lockAcquired) {
            return;
          }
        }
      }

      const match = await this.repository.findById(DEMO_MATCH_ID);
      if (!match) {
        throw new Error("Demo match does not exist");
      }

      const state = parseMatchState(match.state);
      const result = applyDelivery(state, this.generator());
      const delivery = {
        matchId: DEMO_MATCH_ID,
        seq: match.lastSequence + 1,
        ...result.delivery
      };

      const persistedDelivery = await this.repository.persistDelivery({
        matchId: DEMO_MATCH_ID,
        instanceId: this.instanceId,
        leaseUntil: this.nextLeaseUntil(),
        state: result.nextState,
        delivery
      });
      await this.onDelivery?.(persistedDelivery);
    } catch (error) {
      if (error instanceof SimulatorLockLostError) {
        this.lockAcquired = false;
      }
      this.logger.error("Demo simulator tick failed", error);
    } finally {
      this.tickInProgress = false;
    }
  }

  private nextLeaseUntil() {
    return new Date(this.now().getTime() + LOCK_DURATION_MS);
  }
}
