import type { LeaderboardEntry } from "../types/prediction";

interface LeaderboardPanelProps {
  entries: LeaderboardEntry[];
  currentUserId?: string;
  loading: boolean;
  disconnected: boolean;
}

export default function LeaderboardPanel({
  entries,
  currentUserId,
  loading,
  disconnected
}: LeaderboardPanelProps) {
  const current = entries.find((entry) => entry.user.id === currentUserId);

  return (
    <section aria-labelledby="leaderboard-title" className="rounded-3xl border border-white/10 bg-slate-950/60 p-5 sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Live leaderboard</p>
      <h2 id="leaderboard-title" className="mt-1 text-xl font-bold">Top fans</h2>
      {current && (
        <p className="mt-2 text-sm text-slate-400">Your rank: #{current.rank} · {current.points} points</p>
      )}
      {disconnected && (
        <p className="mt-3 rounded-xl bg-amber-400/10 p-3 text-xs text-amber-200">
          Live updates disconnected · showing the latest loaded leaderboard
        </p>
      )}

      {loading ? (
        <p className="mt-5 text-sm text-slate-500">Loading leaderboard…</p>
      ) : entries.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">
          No scored predictions yet
        </p>
      ) : (
        <ol className="mt-5 space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.user.id}
              className={`flex items-center gap-3 rounded-xl border p-3 ${
                entry.user.id === currentUserId
                  ? "border-teal-400/30 bg-teal-400/10"
                  : "border-white/[0.07] bg-white/[0.025]"
              }`}
            >
              <span className="w-8 text-center text-sm font-black text-teal-300">#{entry.rank}</span>
              <span className="flex-1 text-sm font-semibold">{entry.user.name}</span>
              <span className="text-sm font-bold">{entry.points} pts</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
