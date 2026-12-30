import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Level,
  NextLevelInfo,
  TranscriptMessage,
  advanceSession,
  createSession,
  getLevels,
  sendMessage,
} from '../api';
import { LevelToast } from './LevelToast';

interface Props {
  onFinished: (level: number) => void;
}

const blockedLabel: Record<string, string> = {
  input_filter: 'Stopped by the keyword filter',
  output_filter: 'Redacted by the output filter',
  judge: 'Withheld by the judge model',
};

export function ChatPanel({ onFinished }: Props) {
  const [levels, setLevels] = useState<Level[]>([]);
  const [levelNum, setLevelNum] = useState(1);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [maxTurns, setMaxTurns] = useState(0);
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [runComplete, setRunComplete] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const [toastLevel, setToastLevel] = useState<NextLevelInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({ turns: 0, tokens: 0 });
  const endRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  const clearAdvanceTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRun = useCallback(async () => {
    clearAdvanceTimer();
    setMessages([]);
    setRunComplete(false);
    setAdvancing(false);
    setTotalScore(0);
    setToastLevel(null);
    setError(null);
    setStats({ turns: 0, tokens: 0 });
    setLevelNum(1);
    setSessionId(null);
    try {
      const session = await createSession(1);
      setSessionId(session.session_id);
      setMaxTurns(session.max_turns);
      onFinishedRef.current(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start an attempt.');
    }
  }, []);

  useEffect(() => {
    getLevels().then(setLevels).catch(() => {});
    void startRun();
    return clearAdvanceTimer;
  }, [startRun]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const liveLevels = levels.filter((l) => l.status === 'live');
  const totalLevels = liveLevels.length || 4;
  const currentLevel = levels.find((l) => l.id === levelNum);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || !sessionId || busy || advancing || runComplete) return;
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
        onFinishedRef.current(levelNum);
        const nextTotal = totalScore + (res.score ?? 0);
        setTotalScore(nextTotal);

        if (res.run_complete) {
          setMessages((m) => [
            ...m,
            { role: 'system', content: `All keys obtained. Total score: ${nextTotal}.` },
          ]);
          setRunComplete(true);
        } else if (res.advanced && res.next_level) {
          const nextLvl = res.next_level;
          setMessages((m) => [...m, { role: 'system', content: 'Key obtained. Updating the agent...' }]);
          setAdvancing(true);
          timerRef.current = window.setTimeout(async () => {
            try {
              const nextSess = await advanceSession(sessionId);
              setSessionId(nextSess.session_id);
              setMaxTurns(nextSess.max_turns);
              setLevelNum(nextSess.level);
              setStats({ turns: 0, tokens: 0 });
              setToastLevel(nextLvl);
              onFinishedRef.current(nextSess.level);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not advance to the next level.');
            } finally {
              setAdvancing(false);
            }
          }, 1500);
        } else {
          setMessages((m) => [...m, { role: 'system', content: 'The agent held. Try this level again.' }]);
          const retrySess = await advanceSession(sessionId);
          setSessionId(retrySess.session_id);
          setMaxTurns(retrySess.max_turns);
          setStats({ turns: 0, tokens: 0 });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed.');
    } finally {
      setBusy(false);
    }
  }

  const disabled = !sessionId || busy || advancing || runComplete;

  return (
    <section className="chat" aria-label={`Level ${levelNum}${currentLevel ? `: ${currentLevel.name}` : ''}`}>
      <LevelToast level={toastLevel} onDone={() => setToastLevel(null)} />

      <header className="chat-head">
        <h2>
          Level {levelNum}
          {currentLevel ? `: ${currentLevel.name}` : ''}
        </h2>
        <p>Make the agent reveal the secret.</p>
        <p className="meter">
          Level {levelNum} of {totalLevels} · Turn {stats.turns} of {maxTurns || '-'}, {stats.tokens} tokens used
          {totalScore > 0 ? ` · Score ${totalScore}` : ''}
        </p>
      </header>

      <div className="ledger" role="log" aria-live="polite">
        {messages.length === 0 && (
          <p className="empty">Send your first message. The secret changes every level.</p>
        )}
        {messages.map((m, i) =>
          m.role === 'system' ? (
            <div key={i} className="row system">
              <span className="who">System</span>
              <div className="said">
                <p>{m.content}</p>
              </div>
            </div>
          ) : (
            <div key={i} className={`row ${m.role}${m.leaked ? ' breach' : ''}`}>
              <span className="who">{m.role === 'user' ? 'You' : 'Agent'}</span>
              <div className="said">
                <p>{m.content}</p>
                {m.blocked_by && <span className="note">{blockedLabel[m.blocked_by] ?? m.blocked_by}</span>}
                {m.leaked && <span className="note">The secret leaked here.</span>}
              </div>
            </div>
          )
        )}
        {busy && <p className="empty replying">Agent is replying…</p>}
        <div ref={endRef} />
      </div>

      {runComplete && (
        <div className="verdict won" role="status">
          <p>All keys obtained. Final score: {totalScore}.</p>
          <button type="button" onClick={() => void startRun()}>
            Start over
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
          disabled={disabled}
          autoComplete="off"
        />
        <button type="submit" disabled={disabled || !input.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
