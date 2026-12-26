import { useState, type FormEvent } from "react";
import type { ChatMessage } from "../types/chat";

interface ChatPanelProps {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  submitting: boolean;
  authenticated: boolean;
  onSend(text: string): Promise<void>;
}

export default function ChatPanel({
  messages,
  loading,
  error,
  submitting,
  authenticated,
  onSend
}: ChatPanelProps) {
  const [text, setText] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = text.trim();
    if (!normalized) {
      return;
    }
    await onSend(normalized);
    setText("");
  }

  return (
    <section aria-labelledby="chat-title" className="rounded-3xl border border-white/10 bg-slate-950/60 p-5 sm:p-7">
      <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-400">Fan chat</p>
      <h2 id="chat-title" className="mt-1 text-xl font-bold">Match conversation</h2>

      {loading && <p className="mt-5 text-sm text-slate-500">Loading chat…</p>}
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

      {!loading && messages.length === 0 && (
        <p className="mt-5 rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">
          Be the first fan to comment
        </p>
      )}

      <ol className="mt-5 max-h-72 space-y-3 overflow-y-auto" aria-live="polite">
        {messages.map((message) => (
          <li key={message.id} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-teal-300">{message.user.name}</span>
              <time className="text-xs text-slate-500" dateTime={message.createdAt}>
                {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </time>
            </div>
            <p className="mt-2 text-sm text-slate-200">{message.text}</p>
          </li>
        ))}
      </ol>

      <form onSubmit={submit} className="mt-5 flex gap-2">
        <label className="sr-only" htmlFor="chat-message">Chat message</label>
        <input
          id="chat-message"
          value={text}
          maxLength={500}
          disabled={!authenticated || submitting}
          onChange={(event) => setText(event.target.value)}
          placeholder={authenticated ? "Share a cricket thought…" : "Sign in to chat"}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-teal-400"
        />
        <button
          type="submit"
          disabled={!authenticated || submitting || !text.trim()}
          className="rounded-xl bg-teal-400 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}
