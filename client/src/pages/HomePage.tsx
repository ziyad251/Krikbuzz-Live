import { useAuth } from "../context/AuthContext";

export default function HomePage() {
  const { user, logout } = useAuth();

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-8">
      <header className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-950/60 px-5 py-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Krikbuzz Live</p>
          <h1 className="mt-1 text-xl font-bold">Match Centre</h1>
        </div>
        {user && (
          <button onClick={logout} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/5">
            Sign out
          </button>
        )}
      </header>
      <section className="mt-5 rounded-3xl border border-white/10 bg-slate-950/50 p-8">
        <p className="text-sm text-teal-400">Day 1 foundation</p>
        <h2 className="mt-2 text-2xl font-bold">Live match engine coming next</h2>
        <p className="mt-3 max-w-xl text-slate-400">
          Authentication is working. The continuously-live demo match, scoreboard, and real-time delivery feed will be implemented in the next milestone.
        </p>
      </section>
    </main>
  );
}
