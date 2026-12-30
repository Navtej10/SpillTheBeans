import { useEffect } from 'react';

interface Props {
  onStart: () => void;
}

const ASCII_TITLE = `███████╗██████╗ ██╗██╗     ██╗        ████████╗██╗  ██╗███████╗
██╔════╝██╔══██╗██║██║     ██║        ╚══██╔══╝██║  ██║██╔════╝
███████╗██████╔╝██║██║     ██║           ██║   ███████║█████╗  
╚════██║██╔═══╝ ██║██║     ██║           ██║   ██╔══██║██╔══╝  
███████║██║     ██║███████╗███████╗      ██║   ██║  ██║███████╗
╚══════╝╚═╝     ╚═╝╚══════╝╚══════╝      ╚═╝   ╚═╝  ╚═╝╚══════╝

██████╗ ███████╗ █████╗ ███╗   ██╗███████╗
██╔══██╗██╔════╝██╔══██╗████╗  ██║██╔════╝
██████╔╝█████╗  ███████║██╔██╗ ██║███████╗
██╔══██╗██╔══╝  ██╔══██║██║╚██╗██║╚════██║
██████╔╝███████╗██║  ██║██║ ╚████║███████║
╚═════╝ ╚══════╝╚═╝  ╚═╝╚═╝  ╚═══╝╚══════╝`;

export function Welcome({ onStart }: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (e.target instanceof HTMLElement && e.target.closest('nav')) return;
      e.preventDefault();
      onStart();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart]);

  return (
    <section className="welcome" aria-label="Welcome to SpillTheBeans">
      <div className="welcome-chrome" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="welcome-body">
        <pre className="welcome-ascii" aria-label="SpillTheBeans">
          <span aria-hidden="true">{ASCII_TITLE}</span>
        </pre>
        <p className="welcome-note">Every secret here is fake. Press Enter to start level 1.</p>
        <button type="button" className="welcome-start" onClick={onStart}>
          Start
        </button>
      </div>
    </section>
  );
}
