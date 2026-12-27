import { useEffect } from 'react';
import type { NextLevelInfo } from '../api';

interface Props {
  level: NextLevelInfo | null;
  onDone: () => void;
}

export function LevelToast({ level, onDone }: Props) {
  useEffect(() => {
    if (!level) return;
    const id = window.setTimeout(onDone, 3000);
    return () => window.clearTimeout(id);
  }, [level, onDone]);

  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {level && (
        <div className="toast" role="status">
          <strong>
            Level {level.id}: {level.name}
          </strong>
          <span>{level.teaches}</span>
        </div>
      )}
    </div>
  );
}
