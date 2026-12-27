import { describe, expect, it, vi } from "vitest";
import { DeliveryType } from "@prisma/client";
import { DemoSimulator, SimulatorRepository } from "../simulator/demo.simulator";
import { createInitialMatchState } from "../services/match.engine";
import { PersistedDelivery } from "../repositories/match.repository";

function persistedDelivery(seq: number): PersistedDelivery {
  return {
    id: `delivery-${seq}`,
    matchId: "demo",
    seq,
    innings: 1,
    inningsId: "innings-1",
    overNumber: 1,
    ballNumber: 1,
    deliveryType: "NORMAL",
    runsOffBat: 1,
    wideRuns: 0,
    noBallRuns: 0,
    byeRuns: 0,
    legByeRuns: 0,
    extraRuns: 0,
    totalRuns: 1,
    isLegal: true,
    wicket: false,
    wicketKind: null,
    dismissedBatter: null,
    batter: "Batter 1",
    bowler: "Bowler 1",
    timestamp: new Date()
  };
}

function createRepository() {
  return {
    ensureDemoMatch: vi.fn().mockResolvedValue(undefined),
    findById: vi.fn().mockResolvedValue({
      lastSequence: 0,
      state: createInitialMatchState("India", "Australia", 2, "innings-1")
    }),
    acquireSimulatorLock: vi.fn().mockResolvedValue(true),
    renewSimulatorLock: vi.fn().mockResolvedValue(true),
    releaseSimulatorLock: vi.fn().mockResolvedValue(true),
    persistDelivery: vi.fn().mockResolvedValue(persistedDelivery(1))
  } satisfies SimulatorRepository;
}

describe("demo simulator", () => {
  it("prevents duplicate simulator instances in the same process", async () => {
    const repository = createRepository();
    const simulator = new DemoSimulator({
      repository,
      generator: () => ({
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: 1,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      }),
      intervalMs: 60_000,
      instanceId: "test-instance"
    });

    expect(simulator.start()).toBe(true);
    expect(simulator.start()).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(repository.acquireSimulatorLock).toHaveBeenCalledTimes(1);

    await simulator.stop();
    expect(repository.releaseSimulatorLock).toHaveBeenCalledTimes(1);
  });

  it("persists a generated delivery with an increasing sequence", async () => {
    const repository = createRepository();
    const simulator = new DemoSimulator({
      repository,
      generator: () => ({
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: 1,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      }),
      intervalMs: 60_000,
      instanceId: "test-instance"
    });

    simulator.start();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(repository.persistDelivery).toHaveBeenCalledTimes(1);
    const input = repository.persistDelivery.mock.calls[0][0];
    expect(input.delivery.seq).toBe(1);
    expect(input.delivery.totalRuns).toBe(1);

    await simulator.stop();
  });

  it("can simulate one delivery while the background interval is stopped", async () => {
    const repository = createRepository();
    const onDelivery = vi.fn();
    const simulator = new DemoSimulator({
      repository,
      generator: () => ({
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: 1,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      }),
      intervalMs: 60_000,
      instanceId: "test-instance",
      onDelivery
    });

    const delivery = await simulator.simulateOne();

    expect(delivery?.seq).toBe(1);
    expect(repository.persistDelivery).toHaveBeenCalledTimes(1);
    expect(onDelivery).toHaveBeenCalledTimes(1);
  });

  it("broadcasts only the delivery returned by a successful transaction", async () => {
    const repository = createRepository();
    const onDelivery = vi.fn();
    const simulator = new DemoSimulator({
      repository,
      generator: () => ({
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: 1,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      }),
      intervalMs: 60_000,
      instanceId: "test-instance",
      onDelivery
    });

    simulator.start();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(repository.persistDelivery).toHaveBeenCalledTimes(1);
    expect(onDelivery).toHaveBeenCalledWith(expect.objectContaining({
      id: "delivery-1",
      matchId: "demo",
      seq: 1,
      totalRuns: 1
    }));
    expect(repository.persistDelivery.mock.invocationCallOrder[0])
      .toBeLessThan(onDelivery.mock.invocationCallOrder[0]);

    await simulator.stop();
  });
});
