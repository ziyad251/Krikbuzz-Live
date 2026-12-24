import { PersistedDelivery } from "../repositories/match.repository";

type DeliveryListener = (delivery: PersistedDelivery) => void | Promise<void>;

const listeners = new Set<DeliveryListener>();

export const deliveryEvents = {
  subscribe(listener: DeliveryListener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  async publish(delivery: PersistedDelivery) {
    await Promise.all(Array.from(listeners, (listener) => listener(delivery)));
  }
};
