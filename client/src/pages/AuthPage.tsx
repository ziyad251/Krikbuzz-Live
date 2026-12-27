import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface AuthPageProps {
  mode?: "login" | "signup";
}

export default function AuthPage({ mode = "login" }: AuthPageProps) {
  const isSignup = mode === "signup";
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isSignup) {
        await signup(name, email, password);
      } else {
        await login(email, password);
      }
      navigate("/");
    } catch (error) {
      const statusError = error as { response?: { data?: { error?: string } } };
      setError(statusError.response?.data?.error ?? "Unable to complete the request");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-5">
      <section className="w-full rounded-3xl border border-white/10 bg-slate-950/70 p-6 shadow-2xl backdrop-blur">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Krikbuzz Live</p>
        <h1 className="mb-6 text-3xl font-bold">{isSignup ? "Create account" : "Welcome back"}</h1>
        {error && <p role="alert" className="mb-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        <form onSubmit={submit} className="space-y-4">
          {isSignup && (
            <label className="block text-sm font-medium">
              Name
              <input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-teal-400" />
            </label>
          )}
          <label className="block text-sm font-medium">
            Email
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-teal-400" />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input required type="password" minLength={8} autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-teal-400" />
          </label>
          <button disabled={loading} className="w-full rounded-xl bg-teal-400 px-4 py-3 font-bold text-slate-950 transition hover:bg-teal-300 disabled:opacity-60">
            {loading ? "Please wait…" : isSignup ? "Create account" : "Sign in"}
          </button>
        </form>
        <button onClick={() => navigate(isSignup ? "/login" : "/signup")} className="mt-5 w-full text-sm text-slate-300 underline decoration-slate-600 underline-offset-4">
          {isSignup ? "Already have an account? Sign in" : "New fan? Create account"}
        </button>
      </section>
    </main>
  );
}
