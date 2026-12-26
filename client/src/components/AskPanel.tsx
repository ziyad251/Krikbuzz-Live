import { useState, type FormEvent } from "react";

interface AskPanelProps {
  answer: string | null;
  loading: boolean;
  error: string | null;
  onAsk(question: string): Promise<void>;
}

export default function AskPanel({
  answer,
  loading,
  error,
  onAsk
}: AskPanelProps) {
  const [question, setQuestion] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = question.trim();
    if (!normalized) {
      return;
    }
    await onAsk(normalized);
  }

  return (
    <section aria-labelledby="ask-title" className="rounded-3xl border border-white/10 bg-slate-950/60 p-5 sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Ask the Match</p>
      <h2 id="ask-title" className="mt-1 text-xl font-bold">Grounded match questions</h2>
      <form onSubmit={submit} className="mt-5">
        <label className="sr-only" htmlFor="ask-question">Question about the match</label>
        <textarea
          id="ask-question"
          value={question}
          maxLength={300}
          rows={3}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Who is the top scorer?"
          className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-teal-400"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="mt-3 w-full rounded-xl bg-teal-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-50"
        >
          {loading ? "Analyzing…" : "Ask"}
        </button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {answer && (
        <p role="status" className="mt-4 rounded-xl border border-teal-400/20 bg-teal-400/10 p-4 text-sm leading-6 text-teal-100">
          {answer}
        </p>
      )}
    </section>
  );
}
