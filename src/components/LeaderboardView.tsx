import { useState } from 'react';
import { useLeaderboardRoom } from '@/hooks/useRoom';
import { useLeaderboard } from '@/hooks/useLeaderboard';
import React from 'react';

interface LeaderboardProps {
  onBack: () => void;
}

export default function Leaderboard({ onBack }: LeaderboardProps) {
  const { roomCode, setRoomCode, room, teams, error, joinAsViewer } = useLeaderboardRoom();
  const liveBoard = useLeaderboard(room?.id);
  const liveById = new Map(liveBoard.map(e => [e.teamId, e]));

  // Only show keyword points if this team has actually submitted at least one keyword.
  // Same for quiz — only show points if quiz_pts > 0 (set after answering).
  // This prevents stale or default values from previous sessions leaking into the UI.
  const enriched = teams.map(t => {
    const live = liveById.get(t.id);
    const hasKeywordSubs = (t.keywords?.length ?? 0) > 0;
    const kwLive = hasKeywordSubs ? (live ? live.totalScore : t.kw_pts) : 0;
    const quizPts = t.quiz_pts > 0 ? t.quiz_pts : 0;
    const total = kwLive + quizPts;
    return { ...t, kw_pts_display: kwLive, quiz_pts_display: quizPts, total };
  });
  const sorted = [...enriched].sort((a, b) => b.total - a.total);
  const maxPts = Math.max(...sorted.map(t => t.total), 1);
  const rankCls = (i: number) => i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';

  if (!room) {
    return (
      <div className="lb-screen fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: 400, width: '100%', textAlign: 'center' }}>
          <div className="lb-title" style={{ marginBottom: 32 }}>Live<br /><em>Rankings.</em></div>
          <p className="t-label" style={{ marginBottom: 24 }}>Enter room code to view leaderboard</p>
          <input
            className="form-input"
            placeholder="e.g. ABC123"
            value={roomCode}
            onChange={e => setRoomCode(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === 'Enter' && joinAsViewer(roomCode)}
            style={{ fontFamily: 'var(--font-mono)', letterSpacing: '0.15em', fontSize: 18, textAlign: 'center', marginBottom: 16 }}
          />
          {error && <div className="form-error">{error}</div>}
          <button className="btn-primary" onClick={() => joinAsViewer(roomCode)} style={{ marginBottom: 16 }}>View Leaderboard →</button>
          <button className="btn-ghost" onClick={onBack}>← Back</button>
        </div>
      </div>
    );
  }

  const isWaiting = room.game_phase === 'waiting';
  const isResults = room.game_phase === 'results' || room.game_phase === 'ended';

  return (
    <div className="lb-screen fade-in">
      <div className="lb-topbar">
        <div>
          <p className="t-label" style={{ marginBottom: 12 }}>Room {room.room_code} · {room.game_phase.toUpperCase()}</p>
          <div className="lb-title">Live<br /><em>Rankings.</em></div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 16 }}>
          <div className="lb-live"><div className="lb-live-dot" />Live</div>
          <span className="t-label">{teams.length} teams</span>
          <button className="btn-ghost" onClick={onBack}>← Back</button>
        </div>
      </div>
      {isWaiting && (
        <div style={{ textAlign: 'center', padding: '120px 0', color: 'hsl(var(--fg3))', fontSize: 16, letterSpacing: '0.08em', fontFamily: 'var(--font-mono)' }}>
          Waiting for game to start…
        </div>
      )}
      {!isWaiting && (
        <div className="lb-list">
          {sorted.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '80px 0', color: 'hsl(var(--fg3))', fontSize: 14, letterSpacing: '0.06em', fontFamily: 'var(--font-mono)' }}>
              No teams joined yet
            </div>
          ) : (
            sorted.map((t, i) => {
              const total = t.total;
              const pct = (total / maxPts) * 100;
              const showCut = isResults && i === 12;
              return (
                <React.Fragment key={t.id}>
                  {showCut && (
                    <div className="lb-cut-row">
                      <div className="lb-cut-line" />
                      <div className="lb-cut-label">— Cut · Top 12 Advance —</div>
                      <div className="lb-cut-line" />
                    </div>
                  )}
                  <div className={`lb-item${isResults && i >= 12 ? ' eliminated' : ''}`}>
                    <div className={`lb-item-rank ${rankCls(i)}`}>{i === 0 ? '①' : i === 1 ? '②' : i === 2 ? '③' : `${i + 1}`}</div>
                    <div className="lb-item-name">{t.team_name}</div>
                    <div className="lb-bar-area">
                      {total > 0 && (
                        <div className="lb-bar-bg"><div className="lb-bar-fill" style={{ width: `${pct}%` }} /></div>
                      )}
                      <div
                        className="lb-breakdown"
                        style={{
                          marginTop: total > 0 ? 10 : 0,
                          display: 'flex',
                          gap: 18,
                          fontSize: 12,
                          letterSpacing: '0.1em',
                          color: 'hsl(var(--fg2))',
                          fontWeight: 600,
                        }}
                      >
                        <span>KW: <strong style={{ color: 'hsl(var(--fg1))', fontSize: 14 }}>{t.kw_pts_display}</strong></span>
                        <span>QUIZ: <strong style={{ color: 'hsl(var(--fg1))', fontSize: 14 }}>{t.quiz_pts_display}</strong></span>
                      </div>
                    </div>
                    <div className="lb-item-pts">{total}</div>
                  </div>
                </React.Fragment>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
