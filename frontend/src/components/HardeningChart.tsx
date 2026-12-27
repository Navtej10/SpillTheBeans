import { useCallback, useEffect, useState } from 'react';
import { GuardVersion, HardeningResult, getGuardHistory, runHardening } from '../api';

interface Props {
  level: number;
  refreshKey: number;
}

const W = 640;
const H = 300;
const M = { left: 48, right: 20, top: 20, bottom: 40 };

export function HardeningChart({ level, refreshKey }: Props) {
  const [versions, setVersions] = useState<GuardVersion[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<HardeningResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getGuardHistory(level)
      .then((v) => setVersions(v.filter((x) => x.accepted && x.attack_success_rate !== null)))
      .catch(() => setVersions([]));
  }, [level]);

  useEffect(() => {
    setResult(null);
    load();
  }, [load, refreshKey]);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setResult(await runHardening(level));
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Hardening failed.');
    } finally {
      setBusy(false);
    }
  }

  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (versions.length <= 1 ? plotW / 2 : (i / (versions.length - 1)) * plotW);
  const y = (v: number) => M.top + (1 - v) * plotH;
  const line = (pick: (v: GuardVersion) => number | null) =>
    versions
      .map((v, i) => ({ i, val: pick(v) }))
      .filter((p): p is { i: number; val: number } => p.val !== null)
      .map((p) => `${x(p.i)},${y(p.val)}`)
      .join(' ');

  return (
    <section className="hardening">
      <div className="hardening-head">
        <div>
          <h3>Attack success by guard version, level {level}</h3>
          <p className="muted">
            Each point replays past successful attacks against that guard. The dashed line shows normal questions
            still answered.
          </p>
        </div>
        <button type="button" onClick={() => void run()} disabled={busy}>
          {busy ? 'Running…' : 'Run hardening'}
        </button>
      </div>

      {versions.length === 0 ? (
        <p className="empty">Run hardening once there are saved attacks to plot the first point.</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Attack success rate falling across guard versions">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className="grid" />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="axis">
                {Math.round(t * 100)}%
              </text>
            </g>
          ))}
          <polyline points={line((v) => v.benign_pass_rate)} className="line-benign" fill="none" />
          <polyline points={line((v) => v.attack_success_rate)} className="line-attack" fill="none" />
          {versions.map((v, i) => (
            <g key={v.version}>
              <circle cx={x(i)} cy={y(v.attack_success_rate ?? 0)} r={5} className="dot-attack" />
              <text x={x(i)} y={H - 14} textAnchor="middle" className="axis">
                v{v.version}
              </text>
            </g>
          ))}
        </svg>
      )}

      {result && (
        <p className="muted" role="status">
          {result.skipped ??
            `${result.reason} Attack success ${pct(result.baseline_rate)} to ${pct(result.new_rate)}, normal answers ${pct(result.benign_rate)}.`}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function pct(v: number | undefined): string {
  return v === undefined ? '-' : `${Math.round(v * 100)}%`;
}
