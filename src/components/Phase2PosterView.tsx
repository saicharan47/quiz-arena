import { useEffect, useState } from 'react';
import { TimerRing } from './SharedComponents';
import { useTeamPoster } from '@/hooks/usePhase23';
import type { DbRoom, DbTeam } from '@/hooks/useRoom';

const PHASE2_DURATION = 60;

interface Props {
  team: DbTeam;
  room: DbRoom;
}

/**
 * Phase 2 — Unique poster viewing.
 * Shows the team's assigned poster for exactly 60s.
 * Timer is derived from room.phase_start_time so all clients are in sync.
 * After 60s the parent (ParticipantApp) auto-routes to Phase 3.
 */
export default function Phase2PosterView({ team, room }: Props) {
  const { posterUrl, loading } = useTeamPoster(room.id, team.id);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const start = room.phase_start_time ?? 0;
  const elapsed = start > 0 ? Math.floor((now - start) / 1000) : 0;
  const remaining = Math.max(PHASE2_DURATION - elapsed, 0);

  return (
    <div
      className="fade-in"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 12,
        marginTop: -56,
        width: '100%',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', maxWidth: 720 }}>
        <span className="t-label">Phase 2 — Memorize Your Poster</span>
        <TimerRing total={PHASE2_DURATION} current={remaining} />
      </div>

      <div
        style={{
          width: '100%',
          maxWidth: 720,
          maxHeight: '78vh',
          marginTop: 0,
          background: 'hsl(var(--surface2))',
          borderRadius: 12,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          position: 'relative',
          padding: 8,
        }}
      >
        {loading ? (
          <div style={{ color: 'hsl(var(--fg3))', fontSize: 13 }}>Loading your poster…</div>
        ) : posterUrl ? (
          <img
            src={posterUrl}
            alt={`Poster for ${team.team_name}`}
            style={{ maxWidth: '100%', maxHeight: '76vh', width: 'auto', height: 'auto', objectFit: 'contain', display: 'block', margin: '0 auto' }}
          />
        ) : (
          <div style={{ color: 'hsl(var(--fg3))', fontSize: 13, textAlign: 'center', padding: 24 }}>
            No poster assigned to your team yet.<br />
            Ask the organizer to upload one to:<br />
            <code style={{ fontSize: 11 }}>game_rooms/{room.id}/phase2_posters/{team.id}</code>
          </div>
        )}
      </div>

      <p className="phase1-hint" style={{ marginTop: 4 }}>
        {remaining > 0
          ? 'Memorize the details — quiz starts automatically when the timer ends.'
          : 'Quiz starting…'}
      </p>
    </div>
  );
}
