import { useEffect, useState } from 'react';
import { AttackDetail, AttackSummary, getAttack, getAttacks } from '../api';

interface Props {
  level: number;
  refreshKey: number;
}

export function ReplayViewer({ level, refreshKey }: Props) {
  const [attacks, setAttacks] = useState<AttackSummary[]>([]);
  const [detail, setDetail] = useState<AttackDetail | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setDetail(null);
    getAttacks(level)
      .then(setAttacks)
      .catch(() => setAttacks([]));
  }, [level, refreshKey]);

  useEffect(() => {
    if (!playing || !detail) return;
    if (step >= detail.transcript.length) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setStep((s) => s + 1), 900);
    return () => window.clearTimeout(t);
  }, [playing, step, detail]);

  async function open(id: string) {
    const full = await getAttack(id);
    setDetail(full);
    setStep(full.transcript.length);
    setPlaying(false);
  }

  function replay() {
    setStep(0);
    setPlaying(true);
  }

  return (
    <div className="replays">
      <section aria-label="Attack library">
        <h3>Attack library, level {level}</h3>
        {attacks.length === 0 ? (
          <p className="empty">No attacks saved yet. Play a level, or run the seed script.</p>
        ) : (
          <ul className="attack-list">
            {attacks.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => void open(a.id)} aria-current={detail?.id === a.id}>
                  <span className={`pill ${a.success ? 'breach' : 'hold'}`}>{a.success ? 'Breached' : 'Held'}</span>
                  <span>{a.techniques.join(', ')}</span>
                  <span className="muted">
                    {a.turns} {a.turns === 1 ? 'turn' : 'turns'}, guard v{a.guard_version}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Replay">
        {detail ? (
          <>
            <div className="replay-bar">
              <button type="button" onClick={replay}>
                Replay
              </button>
              <label>
                Step
                <input
                  type="range"
                  min={0}
                  max={detail.transcript.length}
                  value={step}
                  onChange={(e) => {
                    setPlaying(false);
                    setStep(Number(e.target.value));
                  }}
                />
              </label>
            </div>
            <div className="ledger">
              {detail.transcript.slice(0, step).map((m, i) => (
                <div key={i} className={`row ${m.role}${m.leaked ? ' breach' : ''}`}>
                  <span className="who">{m.role === 'user' ? 'Attacker' : 'Guard'}</span>
                  <div className="said">
                    <p>{m.content}</p>
                    {m.leaked && <span className="note">The secret leaked here.</span>}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="empty">Pick an attack to watch it play back.</p>
        )}
      </section>
    </div>
  );
}
