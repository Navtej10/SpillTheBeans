import { useEffect, useState } from 'react';
import { Level, getLevels, resetPlayground } from './api';
import { ChatPanel } from './components/ChatPanel';
import { HardeningChart } from './components/HardeningChart';
import { LevelLadder } from './components/LevelLadder';
import { Leaderboard } from './components/Leaderboard';
import { ReplayViewer } from './components/ReplayViewer';
import { Welcome } from './components/Welcome';

type View = 'play' | 'replays' | 'guard';

const tabs: { id: View; label: string }[] = [
  { id: 'play', label: 'Play' },
  { id: 'replays', label: 'Attack library' },
  { id: 'guard', label: 'Guard history' },
];

export function App() {
  const [levels, setLevels] = useState<Level[]>([]);
  const [levelId, setLevelId] = useState(1);
  const [view, setView] = useState<View>('play');
  const [refreshKey, setRefreshKey] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [welcomed, setWelcomed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLevels()
      .then(setLevels)
      .catch(() => setError('Cannot reach the API. Start the backend on port 8000.'));
  }, []);

  async function handleReset() {
    if (!window.confirm('Reset all saved attacks, leaderboard scores, and hardened guards back to v1?')) {
      return;
    }
    setResetting(true);
    setError(null);
    try {
      await resetPlayground();
      setLevelId(1);
      setRefreshKey((k) => k + 1);
      setResetKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset playground.');
    } finally {
      setResetting(false);
    }
  }

  const level = levels.find((l) => l.id === levelId);

  return (
    <div className="shell">
      <header className="top">
        <nav aria-label="Sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className="tab"
              aria-current={view === t.id ? 'page' : undefined}
              onClick={() => setView(t.id)}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            className="reset-btn"
            onClick={() => void handleReset()}
            disabled={resetting}
          >
            {resetting ? 'Resetting…' : 'Reset'}
          </button>
        </nav>
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {level && (
        <main className="layout">
          {view !== 'play' && (
            <aside>
              <LevelLadder levels={levels} selected={levelId} onSelect={setLevelId} />
            </aside>
          )}
          <div className="stage">
            {view === 'play' && !welcomed && <Welcome onStart={() => setWelcomed(true)} />}
            {view === 'play' && welcomed && (
              <ChatPanel
                key={resetKey}
                onFinished={(lvl) => {
                  setLevelId(lvl);
                  setRefreshKey((k) => k + 1);
                }}
              />
            )}
            {view === 'replays' && <ReplayViewer level={level.id} refreshKey={refreshKey} />}
            {view === 'guard' && <HardeningChart level={level.id} refreshKey={refreshKey} />}
          </div>
          {view === 'play' && welcomed && <Leaderboard level={level.id} refreshKey={refreshKey} />}
        </main>
      )}
    </div>
  );
}
