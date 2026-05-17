import { useEffect, useState } from 'react';
import type { DbRoom } from './useRoom';

/**
 * Backend-driven, refresh-safe timer.
 *
 * Reads `phase_start_time` (ms epoch) and `phase_duration` (seconds) from the room.
 * Returns the remaining seconds, computed from Date.now() — no local decrement.
 *
 * If the room has no phase_start_time (e.g. waiting / results), `started` is false
 * and remaining is 0.
 */
export function usePhaseTimer(room: DbRoom | null) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const startTime = room?.phase_start_time ?? 0;
  const duration = room?.phase_duration ?? 0;
  const started = startTime > 0 && duration > 0;

  let remaining = 0;
  if (started) {
    const elapsed = Math.floor((now - startTime) / 1000);
    remaining = Math.max(duration - elapsed, 0);
  }

  const isTimeUp = started && remaining === 0;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const mmss = isTimeUp
    ? '00:00'
    : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // Derived phase status — does NOT rename or replace existing fields.
  // Built on top of game_phase + phase_start_time + phase_duration.
  // - 'waiting': no active phase running (waiting / results / no timer set)
  // - 'running': timer started and still counting down
  // - 'ended'  : timer started but elapsed (phase complete, awaiting organizer)
  const phase = room?.game_phase ?? 'waiting';
  let phaseStatus: 'waiting' | 'running' | 'ended' = 'waiting';
  if (phase === 'waiting' || phase === 'results') {
    phaseStatus = phase === 'results' ? 'ended' : 'waiting';
  } else if (started && remaining > 0) {
    phaseStatus = 'running';
  } else if (started && remaining === 0) {
    phaseStatus = 'ended';
  }

  return { remaining, mmss, started, total: duration, isTimeUp, phaseStatus, phase };
}
