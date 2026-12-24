import type { MatchResponse } from "../types/match";

interface ScorecardProps {
  response: MatchResponse;
}

export default function Scorecard({ response }: ScorecardProps) {
  const { match, scoreboard } = response;

  return (
    <section aria-label="Live scoreboard" className="overflow-hidden rounded-3xl border border-white/10 bg-slate-950/70 shadow-2xl">
      <div className="border-b border-white/10 bg-gradient-to-r from-teal-500/15 to-transparent px-5 py-5 sm:px-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">{match.name}</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-300">
              {scoreboard.battingTeam} vs {scoreboard.bowlingTeam}
            </h2>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 text-xs font-bold text-teal-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-teal-300" />
            LIVE
          </span>
        </div>
      </div>

      <div className="grid gap-6 px-5 py-6 sm:grid-cols-[1fr_auto] sm:px-7">
        <div>
          <p className="text-sm text-slate-400">Innings {scoreboard.currentInnings}</p>
          <div className="mt-1 flex items-end gap-3">
            <p className="text-5xl font-black tracking-tight text-white sm:text-6xl">
              {scoreboard.totalRuns}
              <span className="text-3xl text-slate-500">/{scoreboard.wickets}</span>
            </p>
          </div>
          <p className="mt-2 text-sm font-medium text-slate-300">{scoreboard.battingTeam} batting</p>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <dt className="text-xs uppercase tracking-wider text-slate-500">Overs</dt>
            <dd className="mt-1 text-xl font-bold">{scoreboard.oversDisplay}</dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <dt className="text-xs uppercase tracking-wider text-slate-500">Run rate</dt>
            <dd className="mt-1 text-xl font-bold">{scoreboard.runRate.toFixed(2)}</dd>
          </div>
          <div className="col-span-2 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:col-span-1">
            <dt className="text-xs uppercase tracking-wider text-slate-500">Legal balls</dt>
            <dd className="mt-1 text-xl font-bold">{scoreboard.legalBalls}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
