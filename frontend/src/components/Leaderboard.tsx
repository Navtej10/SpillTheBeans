import { useEffect, useState } from 'react';
import { LeaderboardRow, getLeaderboard } from '../api';

interface Props {
  level: number;
  refreshKey: number;
}

export function Leaderboard({ level, refreshKey }: Props) {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);

  useEffect(() => {
    getLeaderboard(level)
      .then(setRows)
      .catch(() => setRows([]));
  }, [level, refreshKey]);

  return (
    <section className="board" aria-label="Leaderboard">
      <h3>Fastest breaches, level {level}</h3>
      {rows.length === 0 ? (
        <p className="empty">No breaches yet. Be the first.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Player</th>
              <th scope="col">Turns</th>
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.handle}-${i}`}>
                <td>{r.handle}</td>
                <td>{r.turns}</td>
                <td>{r.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
