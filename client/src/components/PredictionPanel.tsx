import { useState } from "react";
import type { MatchSummary } from "../types/match";
import type {
  Prediction,
  PredictionBucket
} from "../types/prediction";
import {
  actualBucketLabel,
  predictionBucketLabel
} from "../utils/prediction";

interface PredictionPanelProps {
  match: Omit<MatchSummary, "createdAt">;
  predictions: Prediction[];
  loading: boolean;
  error: string | null;
  submitting: boolean;
  confirmation: string | null;
  authenticated: boolean;
  onSubmit(bucket: PredictionBucket): Promise<void>;
}

const buckets: PredictionBucket[] = ["0-5", "6-10", "11+"];

export default function PredictionPanel({
  match,
  predictions,
  loading,
  error,
  submitting,
  confirmation,
  authenticated,
  onSubmit
}: PredictionPanelProps) {
  const [selected, setSelected] = useState<PredictionBucket>("6-10");
  const current = predictions.find(
    (prediction) => prediction.innings === match.currentInnings
      && prediction.over === match.upcomingOver
  );
  const latestScored = [...predictions]
    .filter((prediction) => prediction.status === "SCORED")
    .sort((a, b) => b.over - a.over)[0];

  return (
    <section aria-labelledby="prediction-title" className="rounded-3xl border border-white/10 bg-slate-950/60 p-5 sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Fan predictions</p>
      <h2 id="prediction-title" className="mt-1 text-xl font-bold">Predict the next over</h2>
      <p className="mt-2 text-sm text-slate-400">
        Innings {match.currentInnings} · Over {match.upcomingOver}
      </p>

      {loading && <p className="mt-5 text-sm text-slate-500">Loading predictions…</p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

      {!loading && (
        <>
          {current && (
            <p className="mt-5 rounded-xl border border-teal-400/20 bg-teal-400/10 p-3 text-sm text-teal-200">
              Submitted: {predictionBucketLabel(current.predictedBucket)}
            </p>
          )}
          {confirmation && (
            <p role="status" className="mt-5 rounded-xl bg-teal-400/10 p-3 text-sm text-teal-200">
              {confirmation}
            </p>
          )}

          {!authenticated ? (
            <p className="mt-5 rounded-xl border border-teal-400/20 bg-teal-400/10 p-3 text-sm text-teal-200">
              Sign in to submit a prediction for this over.
            </p>
          ) : match.predictionOpen && !current ? (
            <div className="mt-5">
              <div className="grid grid-cols-3 gap-2">
                {buckets.map((bucket) => (
                  <button
                    key={bucket}
                    type="button"
                    aria-pressed={selected === bucket}
                    onClick={() => setSelected(bucket)}
                    className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${
                      selected === bucket
                        ? "border-teal-300 bg-teal-400 text-slate-950"
                        : "border-white/10 bg-white/[0.035] text-slate-300"
                    }`}
                  >
                    {bucket}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void onSubmit(selected)}
                className="mt-3 w-full rounded-xl bg-teal-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-60"
              >
                {submitting ? "Submitting…" : `Predict ${selected}`}
              </button>
            </div>
          ) : (
            <p className="mt-5 rounded-xl border border-amber-300/20 bg-amber-400/10 p-3 text-sm text-amber-200">
              {current ? "Prediction saved · over is locked" : "Prediction is locked for this over"}
            </p>
          )}

          {latestScored && (
            <div className="mt-5 rounded-xl border border-white/10 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-500">Latest result</p>
              <p className="mt-1 text-sm text-slate-300">
                Over {latestScored.over}: {actualBucketLabel(latestScored.actualBucket)} · {latestScored.points} points
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
