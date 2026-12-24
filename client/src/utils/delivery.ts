import type { Delivery } from "../types/match";

export function formatDelivery(delivery: Delivery) {
  if (delivery.wicket) {
    return {
      label: "W",
      detail: `${delivery.dismissedBatter ?? delivery.batter} dismissed`
    };
  }

  if (delivery.deliveryType === "WIDE") {
    return { label: `WD${delivery.totalRuns > 1 ? ` +${delivery.totalRuns}` : ""}`, detail: "Wide" };
  }

  if (delivery.deliveryType === "NO_BALL") {
    return { label: `NB${delivery.totalRuns > 1 ? ` +${delivery.totalRuns}` : ""}`, detail: "No-ball" };
  }

  if (delivery.deliveryType === "BYE") {
    return { label: `B ${delivery.totalRuns}`, detail: "Bye" };
  }

  if (delivery.deliveryType === "LEG_BYE") {
    return { label: `LB ${delivery.totalRuns}`, detail: "Leg-bye" };
  }

  return {
    label: delivery.totalRuns === 0 ? "DOT" : String(delivery.totalRuns),
    detail: `${delivery.batter} vs ${delivery.bowler}`
  };
}
