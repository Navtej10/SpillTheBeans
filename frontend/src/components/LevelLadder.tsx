import type { Level } from '../api';

interface Props {
  levels: Level[];
  selected: number;
  onSelect: (id: number) => void;
}

export function LevelLadder({ levels, selected, onSelect }: Props) {
  return (
    <ol className="ladder" aria-label="Levels">
      {levels.map((level) => (
        <li key={level.id}>
          <button
            type="button"
            className="rung"
            aria-current={level.id === selected ? 'true' : undefined}
            disabled={level.status === 'locked'}
            onClick={() => onSelect(level.id)}
          >
            <span className="rung-num">{level.id}</span>
            <span className="rung-body">
              <span className="rung-name">{level.name}</span>
              <span className="rung-teaches">
                {level.status === 'locked' ? 'Opens after the demo build' : level.teaches}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
