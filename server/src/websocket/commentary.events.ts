export interface CommentaryEvent {
  type: "commentary_ready";
  matchId: string;
  seq: number;
  commentary: string;
}

type CommentaryEventListener = (event: CommentaryEvent) => void | Promise<void>;

const listeners = new Set<CommentaryEventListener>();

export const commentaryEvents = {
  subscribe(listener: CommentaryEventListener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  async publish(event: CommentaryEvent) {
    await Promise.all(Array.from(listeners, (listener) => listener(event)));
  }
};
