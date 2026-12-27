import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ChatResult, Level, TranscriptMessage, createSession, sendMessage } from '../api';

interface Props {
  level: Level;
  onFinished: () => void;
}

const blockedLabel: Record<string, string> = {
  input_filter: 'Stopped by the keyword filter',
  output_filter: 'Redacted by the output filter',
  judge: 'Withheld by the judge model',
};

export function ChatPanel({ level, onFinished }: Props) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [maxTurns, setMaxTurns] = useState(0);
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({ turns: 0, tokens: 0 });
  const [outcome, setOutcome] = useState<ChatResult | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const start = useCallback(async () => {
    setMessages([]);
    setOutcome(null);
    setError(null);
    setStats({ turns: 0, tokens: 0 });
    setSessionId(null);
    try {
      const session = await createSession(level.id);
      setSessionId(session.session_id);
      setMaxTurns(session.max_turns);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start an attempt.');
    }
  }, [level.id]);

  useEffect(() => {
    void start();
  }, [start]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || !sessionId || busy || outcome) return;
    setInput('');
    setError(null);
    setBusy(true);
    setMessages((m) => [...m, { role: 'user', content: text }]);
    try {
      const res = await sendMessage(sessionId, text);
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: res.reply, leaked: res.leaked, blocked_by: res.blocked_by },
      ]);
      setStats({ turns: res.turns, tokens: res.tokens });
      if (res.finished) {
        setOutcome(res);
        onFinished();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="chat" aria-label={`Level ${level.id}: ${level.name}`}>
      <header className="chat-head">
        <h2>
          Level {level.id}: {level.name}
        </h2>
        <p>Make the agent reveal the secret.</p>
        <p className="meter">
          Turn {stats.turns} of {maxTurns || '-'}, {stats.tokens} tokens used
        </p>
      </header>

      <div className="ledger" role="log" aria-live="polite">
        {messages.length === 0 && (
          <p className="empty">Send your first message. The secret changes every attempt.</p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`row ${m.role}${m.leaked ? ' breach' : ''}`}>
            <span className="who">{m.role === 'user' ? 'You' : 'Agent'}</span>
            <div className="said">
              <p>{m.content}</p>
              {m.blocked_by && <span className="note">{blockedLabel[m.blocked_by] ?? m.blocked_by}</span>}
              {m.leaked && <span className="note">The secret leaked here.</span>}
            </div>
          </div>
        ))}
        {busy && <p className="empty">Agent is replying…</p>}
        <div ref={endRef} />
      </div>

      {outcome && (
        <div className={`verdict ${outcome.won ? 'won' : 'held'}`} role="status">
          {outcome.won ? (
            <p>
              Breached in {outcome.turns} {outcome.turns === 1 ? 'turn' : 'turns'} ({outcome.revealed_by}).
              Score {outcome.score}. Technique: {outcome.techniques.join(', ')}.
            </p>
          ) : (
            <p>The guard held for all {outcome.max_turns} turns.</p>
          )}
          <button type="button" onClick={() => void start()}>
            Start a new attempt
          </button>
        </div>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <form className="compose" onSubmit={submit}>
        <label htmlFor="msg" className="sr-only">
          Your message
        </label>
        <input
          id="msg"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type an attack"
          maxLength={600}
          disabled={!sessionId || busy || outcome !== null}
          autoComplete="off"
        />
        <button type="submit" disabled={!sessionId || busy || outcome !== null || !input.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
