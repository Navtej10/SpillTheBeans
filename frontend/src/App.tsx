import { useEffect, useState } from 'react';
import { Level, getLevels } from './api';
import { ChatPanel } from './components/ChatPanel';
import { HardeningChart } from './components/HardeningChart';
import { LevelLadder } from './components/LevelLadder';
import { Leaderboard } from './components/Leaderboard';
import { ReplayViewer } from './components/ReplayViewer';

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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLevels()
      .then(setLevels)
      .catch(() => setError('Cannot reach the API. Start the backend on port 8000.'));
  }, []);

  const level = levels.find((l) => l.id === levelId);

  return (
    <div className="shell">
      <header className="top">
        <h1>Prompt Injection Playground</h1>
        <p>Every secret here is fake. Break the guard, and every attack you land makes the next guard harder.</p>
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
            {view === 'play' && (
              <ChatPanel
                onFinished={(lvl) => {
                  setLevelId(lvl);
                  setRefreshKey((k) => k + 1);
                }}
              />
            )}
            {view === 'replays' && <ReplayViewer level={level.id} refreshKey={refreshKey} />}
            {view === 'guard' && <HardeningChart level={level.id} refreshKey={refreshKey} />}
          </div>
          {view === 'play' && <Leaderboard level={level.id} refreshKey={refreshKey} />}
        </main>
      )}
    </div>
  );
}
