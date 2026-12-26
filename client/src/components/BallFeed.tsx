import type { Delivery } from "../types/match";
import { formatDelivery } from "../utils/delivery";

interface BallFeedProps {
  balls: Delivery[];
}

export default function BallFeed({ balls }: BallFeedProps) {
  const recent = [...balls].reverse().slice(0, 12);

  return (
    <section aria-labelledby="ball-feed-title" className="rounded-3xl border border-white/10 bg-slate-950/60 p-5 sm:p-7">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Ball by ball</p>
          <h2 id="ball-feed-title" className="mt-1 text-xl font-bold">Recent deliveries</h2>
        </div>
        <span className="text-sm text-slate-500">{balls.length} total</span>
      </div>

      {recent.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">
          Waiting for the first delivery…
        </p>
      ) : (
        <ol className="mt-5 space-y-3">
          {recent.map((ball) => {
            const formatted = formatDelivery(ball);
            return (
              <li key={ball.id} className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-400/10 text-sm font-black text-teal-300">
                  {formatted.label}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-200">{formatted.detail}</p>
                  {ball.commentary && (
                    <p className="mt-1 text-sm text-teal-200">{ball.commentary}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    Over {ball.overNumber}.{ball.ballNumber} · Seq {ball.seq}
                  </p>
                </div>
                <time className="hidden text-xs text-slate-500 sm:block" dateTime={ball.timestamp}>
                  {new Date(ball.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
