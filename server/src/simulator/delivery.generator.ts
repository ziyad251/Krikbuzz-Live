import { DeliveryType, WicketKind } from "@prisma/client";
import { DeliveryInput } from "../services/match.engine";

function integer(random: () => number, minimum: number, maximum: number) {
  return minimum + Math.floor(random() * (maximum - minimum + 1));
}

export function createDemoDeliveryInput(random: () => number = Math.random): DeliveryInput {
  const roll = random();
  const runs = [0, 1, 2, 3, 4, 6];

  if (roll < 0.68) {
    return {
      deliveryType: DeliveryType.NORMAL,
      runsOffBat: runs[integer(random, 0, runs.length - 1)],
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0
    };
  }

  if (roll < 0.78) {
    return {
      deliveryType: DeliveryType.WIDE,
      runsOffBat: 0,
      wideRuns: integer(random, 1, 5),
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0
    };
  }

  if (roll < 0.86) {
    return {
      deliveryType: DeliveryType.NO_BALL,
      runsOffBat: runs[integer(random, 0, runs.length - 1)],
      wideRuns: 0,
      noBallRuns: 1,
      byeRuns: 0,
      legByeRuns: 0
    };
  }

  if (roll < 0.91) {
    return {
      deliveryType: DeliveryType.BYE,
      runsOffBat: 0,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: integer(random, 1, 4),
      legByeRuns: 0
    };
  }

  if (roll < 0.96) {
    return {
      deliveryType: DeliveryType.LEG_BYE,
      runsOffBat: 0,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: integer(random, 1, 4)
    };
  }

  const kinds = [
    WicketKind.BOWLED,
    WicketKind.CAUGHT,
    WicketKind.LBW,
    WicketKind.RUN_OUT,
    WicketKind.STUMPED,
    WicketKind.HIT_WICKET
  ];

  return {
    deliveryType: DeliveryType.NORMAL,
    runsOffBat: 0,
    wideRuns: 0,
    noBallRuns: 0,
    byeRuns: 0,
    legByeRuns: 0,
    wicket: {
      kind: kinds[integer(random, 0, kinds.length - 1)],
      dismissedBatter: random() < 0.85 ? "striker" : "nonStriker"
    }
  };
}
