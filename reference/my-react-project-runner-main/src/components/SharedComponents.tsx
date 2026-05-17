import { useEffect } from 'react';

interface TimerRingProps {
  total: number;
  current: number;
}

export function TimerRing({ total, current }: TimerRingProps) {
  const r = 55;
  const circ = 2 * Math.PI * r;
  const pct = total > 0 ? current / total : 0;
  const offset = circ * (1 - pct);
  const isLow = current <= 30 && current > 0;
  const mins = Math.floor(current / 60);
  const secs = current % 60;

  return (
    <div className="timer-ring">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle className="timer-ring-track" cx="70" cy="70" r={r} />
        <circle className="timer-ring-fill" cx="70" cy="70" r={r}
          stroke={isLow ? 'hsl(0 70% 50%)' : 'hsl(var(--fg))'}
          strokeDasharray={circ} strokeDashoffset={offset} />
      </svg>
      <div className="timer-center">
        <div className="timer-num-big" style={{ color: isLow ? 'hsl(0 70% 50%)' : undefined }}>
          {mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : current}
        </div>
        <div className="timer-unit">{mins > 0 ? 'remaining' : 'sec'}</div>
      </div>
    </div>
  );
}

interface PhaseProgressProps {
  current: string;
}

export function PhaseProgress({ current }: PhaseProgressProps) {
  const phases = ['waiting', 'phase1', 'phase2', 'phase3', 'results'];
  const ci = phases.indexOf(current);
  const labels = ['', 'KEYWORDS', 'BLACKOUT', 'QUIZ', ''];

  return (
    <div className="phase-progress">
      {[1, 2, 3].map((p, i) => {
        const done = ci > i + 1;
        const active = ci === i + 1;
        return (
          <div key={p} className={`pp-item${active ? ' active' : ''}${done ? ' done' : ''}`}>
            <div className="pp-num">Phase {p}</div>
            <div className="pp-name">{labels[i + 1]}</div>
          </div>
        );
      })}
    </div>
  );
}

interface ToastProps {
  msg: string;
  type: string;
  onDone: () => void;
}

export function Toast({ msg, type, onDone }: ToastProps) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);

  return <div className={`toast${type === 'error' ? ' error' : ''}`}>{msg}</div>;
}
