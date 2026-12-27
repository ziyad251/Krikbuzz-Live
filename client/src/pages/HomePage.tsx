import { useAuth } from "../context/AuthContext";
import { Link } from "react-router-dom";
import BallFeed from "../components/BallFeed";
import Scorecard from "../components/Scorecard";
import { useLiveMatch } from "../hooks/useLiveMatch";
import { usePredictions } from "../hooks/usePredictions";
import PredictionPanel from "../components/PredictionPanel";
import LeaderboardPanel from "../components/LeaderboardPanel";
import ChatPanel from "../components/ChatPanel";
import AskPanel from "../components/AskPanel";
import { useChat } from "../hooks/useChat";
import { useAsk } from "../hooks/useAsk";

export default function HomePage() {
  const { user, logout } = useAuth();
  const {
    matchResponse,
    balls,
    loading,
    error,
    status,
    predictionEvent,
    leaderboard: liveLeaderboard,
    chatEvent,
    refresh
  } = useLiveMatch();
  const predictionState = usePredictions({
    matchId: "demo",
    user,
    predictionEvent,
    leaderboardEvent: liveLeaderboard
  });
  const chatState = useChat({
    matchId: "demo",
    user,
    chatEvent
  });
  const askState = useAsk("demo");
  const statusLabel = status === "connected"
    ? "Live"
    : status === "auth-required"
      ? "Sign in required"
      : status === "recovering"
        ? "Recovering"
        : status === "reconnecting"
          ? "Reconnecting"
          : status === "error"
            ? "Connection error"
            : "Connecting";

  return (
    <>
      <a
        href="#match-main"
        className="sr-only z-50 rounded-lg bg-teal-400 px-4 py-3 font-bold text-slate-950 focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to match centre
      </a>
      <main id="match-main" className="mx-auto min-h-screen max-w-5xl px-5 py-8">
      <header className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-950/60 px-5 py-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Krikbuzz Live</p>
          <h1 className="mt-1 text-xl font-bold">Match Centre</h1>
        </div>
        <div className="flex items-center gap-3">
          <span aria-live="polite" className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">
            {statusLabel}
          </span>
          {user ? (
            <>
              <span className="hidden text-right text-xs text-slate-400 sm:block">
                <span className="block font-semibold text-slate-200">{user.name}</span>
                {user.role}
              </span>
              <button
                onClick={logout}
                className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/5"
              >
                Sign out
              </button>
            </>
          ) : (
            <nav aria-label="Account navigation" className="flex gap-2">
              <Link
                to="/login"
                className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/5"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-teal-400 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-teal-300"
              >
                Sign up
              </Link>
            </nav>
          )}
        </div>
      </header>
      {loading && !matchResponse && (
        <section aria-live="polite" className="mt-5 rounded-3xl border border-white/10 bg-slate-950/60 p-8 text-slate-400">
          Loading live match…
        </section>
      )}

      {error && (
        <section role="alert" className="mt-5 flex items-center justify-between rounded-2xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-200">
          <span>{error}</span>
          <button onClick={() => void refresh()} className="ml-4 rounded-lg border border-red-300/30 px-3 py-1.5 font-semibold">
            Retry
          </button>
        </section>
      )}

      {matchResponse && (
        <div className="mt-5 space-y-5">
          <Scorecard response={matchResponse} />
          <BallFeed balls={balls} />
          <div className="grid gap-5 lg:grid-cols-2">
            <PredictionPanel
              match={matchResponse.match}
              predictions={predictionState.predictions}
              loading={predictionState.loading}
              error={predictionState.error}
              submitting={predictionState.submitting}
              confirmation={predictionState.confirmation}
              authenticated={Boolean(user)}
              onSubmit={(bucket) => predictionState.submit(
                matchResponse.match.currentInnings,
                matchResponse.match.upcomingOver,
                bucket
              )}
            />
            <LeaderboardPanel
              entries={predictionState.leaderboard}
              currentUserId={user?.id}
              loading={predictionState.loading}
              disconnected={status !== "connected"}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <ChatPanel
              messages={chatState.messages}
              loading={chatState.loading}
              error={chatState.error}
              submitting={chatState.submitting}
              authenticated={Boolean(user)}
              onSend={chatState.send}
            />
            <AskPanel
              answer={askState.answer}
              loading={askState.loading}
              error={askState.error}
              onAsk={askState.ask}
            />
          </div>
        </div>
      )}
      </main>
    </>
  );
}
