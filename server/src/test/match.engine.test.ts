import { describe, expect, it } from "vitest";
import { DeliveryType, WicketKind } from "@prisma/client";
import { applyDelivery, createInitialMatchState } from "../services/match.engine";
import { calculateScoreboard } from "../services/scoreboard.service";

describe("cricket match engine", () => {
  it("supports every allowed runs-off-bat value", () => {
    let state = createInitialMatchState("India", "Australia", 2, "innings-1");
    for (const runs of [0, 1, 2, 3, 4, 6]) {
      const result = applyDelivery(state, {
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: runs,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      });
      state = result.nextState;
    }

    expect(state.inningsRuns).toBe(16);
    expect(state.inningsLegalBalls).toBe(6);
    expect(state.currentOver).toBe(1);
  });

  it("scores a normal delivery and rotates for an odd run", () => {
    const state = createInitialMatchState("India", "Australia", 2, "innings-1");
    const result = applyDelivery(state, {
      deliveryType: DeliveryType.NORMAL,
      runsOffBat: 1,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0
    });

    expect(result.delivery.totalRuns).toBe(1);
    expect(result.delivery.isLegal).toBe(true);
    expect(result.nextState.inningsRuns).toBe(1);
    expect(result.nextState.inningsLegalBalls).toBe(1);
    expect(result.nextState.striker).toBe("Batter 2");
    expect(result.nextState.nonStriker).toBe("Batter 1");
  });

  it("scores boundaries without rotating strike", () => {
    const state = createInitialMatchState("India", "Australia", 2, "innings-1");
    const four = applyDelivery(state, {
      deliveryType: DeliveryType.NORMAL,
      runsOffBat: 4,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0
    });
    const six = applyDelivery(four.nextState, {
      deliveryType: DeliveryType.NORMAL,
      runsOffBat: 6,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0
    });

    expect(four.delivery.totalRuns).toBe(4);
    expect(six.delivery.totalRuns).toBe(6);
    expect(six.nextState.inningsRuns).toBe(10);
    expect(six.nextState.striker).toBe("Batter 1");
  });

  it("updates wickets and introduces a new batter", () => {
    const state = createInitialMatchState("India", "Australia", 2, "innings-1");
    const result = applyDelivery(state, {
      deliveryType: DeliveryType.NORMAL,
      runsOffBat: 0,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0,
      wicket: {
        kind: WicketKind.BOWLED,
        dismissedBatter: "striker"
      }
    });

    expect(result.delivery.wicket).toBe(true);
    expect(result.delivery.dismissedBatter).toBe("Batter 1");
    expect(result.nextState.inningsWickets).toBe(1);
    expect(result.nextState.striker).toBe("Batter 3");
  });

  it("does not count wides or no-balls as legal deliveries", () => {
    const state = createInitialMatchState("India", "Australia", 2, "innings-1");
    const wide = applyDelivery(state, {
      deliveryType: DeliveryType.WIDE,
      runsOffBat: 0,
      wideRuns: 1,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0
    });
    const noBall = applyDelivery(wide.nextState, {
      deliveryType: DeliveryType.NO_BALL,
      runsOffBat: 0,
      wideRuns: 0,
      noBallRuns: 1,
      byeRuns: 0,
      legByeRuns: 0
    });

    expect(wide.delivery.isLegal).toBe(false);
    expect(wide.nextState.currentBall).toBe(0);
    expect(wide.nextState.overStarted).toBe(true);
    expect(wide.nextState.striker).toBe("Batter 1");
    expect(noBall.delivery.isLegal).toBe(false);
    expect(noBall.nextState.inningsLegalBalls).toBe(0);
  });

  it("counts byes and leg-byes as legal and rotates for odd runs", () => {
    const state = createInitialMatchState("India", "Australia", 2, "innings-1");
    const bye = applyDelivery(state, {
      deliveryType: DeliveryType.BYE,
      runsOffBat: 0,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 1,
      legByeRuns: 0
    });
    const legBye = applyDelivery(bye.nextState, {
      deliveryType: DeliveryType.LEG_BYE,
      runsOffBat: 0,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 2
    });

    expect(bye.delivery.isLegal).toBe(true);
    expect(bye.nextState.striker).toBe("Batter 2");
    expect(legBye.delivery.isLegal).toBe(true);
    expect(legBye.nextState.inningsLegalBalls).toBe(2);
    expect(legBye.nextState.striker).toBe("Batter 2");
  });

  it("completes an over, changes strike and rotates the bowler", () => {
    let state = createInitialMatchState("India", "Australia", 2, "innings-1");
    for (let ball = 0; ball < 6; ball += 1) {
      const result = applyDelivery(state, {
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: 0,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      });
      state = result.nextState;
    }

    expect(state.currentOver).toBe(1);
    expect(state.currentBall).toBe(0);
    expect(state.overStarted).toBe(false);
    expect(state.striker).toBe("Batter 2");
    expect(state.nonStriker).toBe("Batter 1");
    expect(state.bowler).toBe("Bowler 2");
  });

  it("moves to the next innings and loops back after the second innings", () => {
    let state = createInitialMatchState("India", "Australia", 1, "innings-1");
    for (let ball = 0; ball < 6; ball += 1) {
      const result = applyDelivery(state, {
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: 0,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      }, `innings-${ball + 2}`);
      state = result.nextState;
      if (ball === 5) {
        expect(result.inningsEnded).toBe(true);
        expect(state.innings).toBe(2);
        expect(state.battingTeam).toBe("Australia");
      }
    }

    for (let ball = 0; ball < 6; ball += 1) {
      const result = applyDelivery(state, {
        deliveryType: DeliveryType.NORMAL,
        runsOffBat: 0,
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0
      }, "innings-loop");
      state = result.nextState;
      if (ball === 5) {
        expect(result.inningsEnded).toBe(true);
        expect(state.innings).toBe(1);
        expect(state.battingTeam).toBe("India");
      }
    }
  });
});

describe("scoreboard service", () => {
  it("calculates run rate from legal deliveries only", () => {
    const match = {
      currentInnings: 1,
      battingTeam: "India",
      bowlingTeam: "Australia",
      state: createInitialMatchState("India", "Australia", 2, "innings-1")
    };
    const deliveries = [
      { inningsId: "innings-1", totalRuns: 4, isLegal: true, wicket: false },
      { inningsId: "innings-1", totalRuns: 1, isLegal: false, wicket: false },
      { inningsId: "innings-1", totalRuns: 2, isLegal: true, wicket: false },
      { inningsId: "innings-1", totalRuns: 0, isLegal: true, wicket: true }
    ];

    const scoreboard = calculateScoreboard(match, deliveries);
    expect(scoreboard.totalRuns).toBe(7);
    expect(scoreboard.legalBalls).toBe(3);
    expect(scoreboard.wickets).toBe(1);
    expect(scoreboard.oversDisplay).toBe("0.3");
    expect(scoreboard.runRate).toBe(14);
  });
});
