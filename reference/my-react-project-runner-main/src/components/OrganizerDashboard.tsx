import { useState, useEffect, useRef } from 'react';
import { useOrganizerRoom } from '@/hooks/useRoom';
import { usePhaseTimer } from '@/hooks/usePhaseTimer';
import { POSTERS, QUIZ } from '@/lib/gameData';
import OrganizerSubmissionsMonitor from './OrganizerSubmissionsMonitor';
import QuizManager from './QuizManager';
import { assignPostersFromPool } from '@/hooks/usePhase23';
import React from 'react';

interface OrganizerDashboardProps {
  onLogout: () => void;
}

const PHASE_DURATIONS: Record<string, number> = {
  phase1: 480,
  phase2: 60,
  phase3: 180,
};

export default function OrganizerDashboard({ onLogout }: OrganizerDashboardProps) {
  const [tab, setTab] = useState('control');
  const { room, teams, loading, error, generateRoom, endRoom, updateRoomPhase, endCurrentPhase, skipPosterSlot } = useOrganizerRoom();
  const { remaining, mmss, started, isTimeUp } = usePhaseTimer(room);

  const currentPhase = room?.game_phase ?? 'waiting';
  const sorted = [...teams].sort((a, b) => {
    const ak = (a.keywords?.length ?? 0) > 0 ? (a.kw_pts ?? 0) : 0;
    const bk = (b.keywords?.length ?? 0) > 0 ? (b.kw_pts ?? 0) : 0;
    const aq = (a.quiz_pts ?? 0) > 0 ? a.quiz_pts : 0;
    const bq = (b.quiz_pts ?? 0) > 0 ? b.quiz_pts : 0;
    return (bk + bq) - (ak + aq);
  });

  const nav = [['control', '◈ Control'], ['teams', '◎ Teams'], ['submissions', '◐ Submissions'], ['quiz-mgr', '◇ Quiz Manager']];
  const phases = ['waiting', 'phase1', 'phase2', 'phase3', 'results'];
  const ci = phases.indexOf(currentPhase);
  const phaseLabels = ['Waiting', 'Keywords', 'Blackout', 'Quiz', 'Results'];
  const phaseTimes = ['—', '8:00', '1:00', '3:00', '—'];

  // Timer reaching 0:
  // - Phase 2 (poster viewing) AUTO-ADVANCES to Phase 3 (quiz). No organizer click needed.
  // - All other phases require organizer to click "Next Phase" manually.
  const prevRemainingRef = useRef<number>(remaining);
  useEffect(() => {
    if (started && prevRemainingRef.current > 0 && remaining === 0) {
      if (currentPhase === 'phase2') {
        // eslint-disable-next-line no-console
        console.log('PHASE 2 TIMER ENDED — AUTO ADVANCING TO PHASE 3');
        updateRoomPhase('phase3', PHASE_DURATIONS.phase3);
      } else {
        // eslint-disable-next-line no-console
        console.log("TIMER ENDED — NO FIREBASE RESET");
      }
    }
    prevRemainingRef.current = remaining;
  }, [remaining, started, currentPhase, updateRoomPhase]);

  async function advance(from: string) {
    if (!room) return;
    if (from === 'waiting') updateRoomPhase('phase1', PHASE_DURATIONS.phase1);
    else if (from === 'phase1') {
      // Random poster assignment from pool BEFORE entering phase 2.
      // Idempotent — safe to call multiple times (skips if assignments already exist).
      try {
        await assignPostersFromPool(room.id, teams.map(t => t.id));
      } catch (err) {
        console.error('[OrganizerDashboard] assignPostersFromPool failed:', err);
      }
      updateRoomPhase('phase2', PHASE_DURATIONS.phase2);
    }
    else if (from === 'phase2') updateRoomPhase('phase3', PHASE_DURATIONS.phase3);
    else if (from === 'phase3') updateRoomPhase('results', 0);
  }

  function resetAll() {
    if (room) updateRoomPhase('waiting', 0);
  }

  return (
    <div className="org-shell fade-in">
      <div className="org-sidebar">
        <div className="org-sidebar-logo">Par<em>allax</em></div>
        <div className="org-nav">
          {nav.map(([id, label]) => (
            <button key={id} className={`org-nav-item${tab === id ? ' active' : ''}`} onClick={() => setTab(id)}>
              <span className="org-nav-icon">{label[0]}</span>{label.slice(2)}
            </button>
          ))}
        </div>
        <div style={{ padding: '0 24px 24px' }}>
          <button className="btn-ghost" style={{ width: '100%', justifyContent: 'center' }} onClick={onLogout}>Exit</button>
        </div>
      </div>
      <div className="org-main">
        {tab === 'control' && (
          <>
            <div className="org-page-header">
              <div className="org-page-title">Phase Control</div>
              <span className="t-label">{currentPhase.toUpperCase()}</span>
            </div>

            {/* Room Management */}
            <div className="phase-panel" style={{ marginBottom: 24 }}>
              <div className="phase-panel-header">
                <span className="phase-panel-title">Room Management</span>
                <span className="t-label">{room ? 'ACTIVE' : 'NO ROOM'}</span>
              </div>
              <div className="phase-panel-body">
                {error && <div className="form-error" style={{ marginBottom: 16 }}>{error}</div>}
                {room ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 11, letterSpacing: '0.1em', color: 'hsl(var(--fg3))', marginBottom: 8 }}>ROOM CODE</div>
                      <div style={{ fontSize: 32, fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.15em', color: 'hsl(var(--fg1))' }}>{room.room_code}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, letterSpacing: '0.1em', color: 'hsl(var(--fg3))', marginBottom: 8 }}>TEAMS JOINED</div>
                      <div style={{ fontSize: 24, fontWeight: 600, color: 'hsl(var(--fg2))' }}>{teams.length} / 25</div>
                    </div>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: 12 }}>
                      <button className="btn-primary" style={{ width: 'auto' }} onClick={generateRoom} disabled={loading}>
                        ↻ New Room
                      </button>
                      <button className="btn-ghost" onClick={endRoom} style={{ color: 'hsl(0 70% 55%)' }}>
                        ✕ End Room
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '32px 0' }}>
                    <p style={{ color: 'hsl(var(--fg3))', marginBottom: 16, fontSize: 13 }}>No active room. Generate a room code for teams to join.</p>
                    <button className="btn-primary" style={{ width: 'auto', margin: '0 auto' }} onClick={generateRoom} disabled={loading}>
                      {loading ? 'Generating...' : '▶ Generate Room ID'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="metrics-row">
              {[['Teams', teams.length], ['Submitted', teams.filter(t => t.keywords.length > 0).length], ['Time Left', remaining + "s"], ['Top Score', Math.max(...teams.map(t => t.kw_pts + t.quiz_pts), 0)]].map(([l, v]) => (
                <div key={l as string} className="metric-card"><div className="mc-val">{v}</div><div className="mc-label">{l}</div></div>
              ))}
            </div>
            <div className="phase-panel">
              <div className="phase-panel-header">
                <span className="phase-panel-title">Round Phases</span>
                <span className="t-label">{currentPhase}</span>
              </div>
              <div className="phase-panel-body">
                <div className="phases-track">
                  {phaseLabels.map((pl, i) => (
                    <div key={i} className={`phase-node${ci === i ? ' active' : ''}${ci > i ? ' done' : ''}`}>
                      <div className="pn-num">{i === 0 ? 'Start' : i === 4 ? 'End' : `Phase ${i}`}</div>
                      <div className="pn-name">{pl}</div>
                      <div className="pn-time">{phaseTimes[i]}</div>
                    </div>
                  ))}
                </div>
                <div className="phase-controls">
                  <div className="phase-timer-big">
                    {started ? mmss : currentPhase === 'waiting' ? 'Waiting...' : '—'}
                  </div>
                  {isTimeUp && (
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'hsl(0 70% 55%)', letterSpacing: '0.1em', marginLeft: 12 }}>
                      ⏱ TIME'S UP — ADVANCE WHEN READY
                    </div>
                  )}
                  <div className="phase-ctrl-btns" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {currentPhase === 'waiting' && room && (
                      <button className="btn-primary" style={{ width: 'auto' }} onClick={() => advance('waiting')}>
                        ▶ Start Phase
                      </button>
                    )}
                    {currentPhase !== 'waiting' && currentPhase !== 'results' && room && (
                      <>
                        <button className="btn-primary" style={{ width: 'auto' }} onClick={() => advance(currentPhase)}>
                          ⏭ Next Phase
                        </button>
                        <button
                          className="btn-ghost"
                          onClick={endCurrentPhase}
                          disabled={!started || isTimeUp}
                          style={{ color: 'hsl(35 90% 55%)' }}
                        >
                          ⏹ End Phase
                        </button>
                        {currentPhase === 'phase1' && (
                          <button
                            className="btn-ghost"
                            onClick={() => skipPosterSlot(60)}
                            disabled={!started}
                          >
                            ⏩ Skip Poster
                          </button>
                        )}
                      </>
                    )}
                    <button className="btn-ghost" onClick={resetAll}>↺ Reset All</button>
                  </div>
                </div>
              </div>
            </div>
            <p className="t-label" style={{ marginBottom: 16 }}>Live Rankings</p>
            <div className="org-table">
              <div className="org-table-head">
                {['#', 'Team', 'KW Pts', 'Quiz Pts', 'Total', 'Status'].map(h => <div key={h} className="oth-cell">{h}</div>)}
              </div>
              {teams.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>
                  {room ? 'No teams joined yet' : 'Create a room to get started'}
                </div>
              ) : currentPhase === 'waiting' ? (
                <>
                  <div style={{ textAlign: 'center', padding: '24px 0 8px', color: 'hsl(var(--fg3))', fontSize: 13, letterSpacing: '0.06em' }}>
                    Waiting for game to start…
                  </div>
                  {teams.map((t, i) => (
                    <div key={t.id} className="org-table-row">
                      <div className="otr-rank">{i + 1}</div>
                      <div className="otr-name">{t.team_name}</div>
                      <div className="otr-pts">0</div>
                      <div className="otr-pts">0</div>
                      <div className="otr-total">0</div>
                      <div><span className="badge badge-waiting">Waiting</span></div>
                    </div>
                  ))}
                </>
              ) : sorted.map((t, i) => {
                // Read scores ONLY from real submission state — never default values.
                // KW points require an actual keyword submission; quiz points require quiz_pts > 0.
                const hasKeywordSubs = (t.keywords?.length ?? 0) > 0;
                const kwDisplay = hasKeywordSubs ? (t.kw_pts ?? 0) : 0;
                const quizDisplay = (t.quiz_pts ?? 0) > 0 ? t.quiz_pts : 0;
                const totalDisplay = kwDisplay + quizDisplay;
                let statusLabel: string;
                let statusCls: string;
                if (currentPhase === 'results' || currentPhase === 'ended') {
                  statusLabel = i < 12 ? 'Advancing' : 'Eliminated';
                  statusCls = i < 12 ? 'badge-advance' : 'badge-elim';
                } else if (currentPhase === 'phase1') {
                  statusLabel = 'Playing';
                  statusCls = 'badge-waiting';
                } else if (currentPhase === 'phase2') {
                  statusLabel = 'Poster';
                  statusCls = 'badge-waiting';
                } else if (currentPhase === 'phase3') {
                  statusLabel = 'Quiz';
                  statusCls = 'badge-waiting';
                } else {
                  statusLabel = '—';
                  statusCls = 'badge-waiting';
                }
                return (
                  <React.Fragment key={t.id}>
                    {(currentPhase === 'results' || currentPhase === 'ended') && i === 12 && (
                      <div className="cut-divider">— Cut Line · Top 12 Advance —</div>
                    )}
                    <div className="org-table-row">
                      <div className="otr-rank">{i + 1}</div>
                      <div className="otr-name">{t.team_name}</div>
                      <div className="otr-pts">{kwDisplay}</div>
                      <div className="otr-pts">{quizDisplay}</div>
                      <div className="otr-total">{totalDisplay}</div>
                      <div><span className={`badge ${statusCls}`}>{statusLabel}</span></div>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </>
        )}
        {tab === 'teams' && (
          <>
            <div className="org-page-header">
              <div className="org-page-title">Teams</div>
              <span className="t-label">{teams.length} joined</span>
            </div>
            <div className="org-table">
              <div className="org-table-head" style={{ gridTemplateColumns: '40px 1fr 100px 1fr' }}>
                {['#', 'Name', 'Poster', 'Keywords'].map(h => <div key={h} className="oth-cell">{h}</div>)}
              </div>
              {teams.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>No teams joined yet</div>
              ) : teams.map((t, i) => (
                <div key={t.id} className="org-table-row" style={{ gridTemplateColumns: '40px 1fr 100px 1fr' }}>
                  <div className="otr-rank">{i + 1}</div>
                  <div className="otr-name">{t.team_name}</div>
                  <div style={{ fontSize: 12, color: 'hsl(var(--fg2))' }}>{POSTERS.find(p => p.id === t.poster_id)?.name || `Poster ${t.poster_id}`}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {t.keywords.slice(0, 4).map((k, j) => <span key={j} className="kw-pill-sm">{k}</span>)}
                    {t.keywords.length > 4 && <span style={{ fontSize: 11, color: 'hsl(var(--fg3))' }}>+{t.keywords.length - 4}</span>}
                    {!t.keywords.length && <span style={{ fontSize: 11, color: 'hsl(var(--fg3))' }}>—</span>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {tab === 'submissions' && (
          <>
            <div className="org-page-header">
              <div className="org-page-title">Submissions</div>
              <span className="t-label">{teams.length} teams · live</span>
            </div>
            <OrganizerSubmissionsMonitor roomId={room?.id} teams={teams} />
          </>
        )}
        {tab === 'posters' && (
          <>
            <div className="org-page-header"><div className="org-page-title">Posters</div><span className="t-label">10 assigned</span></div>
            <div className="poster-thumbs">
              {POSTERS.map(p => (
                <div key={p.id} className="poster-t">
                  <div className={p.cls} style={{ width: '100%', height: '100%' }} />
                  <div className="poster-t-label">{p.name}</div>
                </div>
              ))}
            </div>
            {POSTERS.map(p => (
              <div key={p.id} style={{ borderBottom: '1px solid hsl(var(--line))', padding: '20px 0', display: 'flex', gap: 24, alignItems: 'flex-start' }}>
                <div className={p.cls} style={{ width: 64, height: 40, flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 12, letterSpacing: '0.08em', color: 'hsl(var(--fg2))', marginBottom: 8 }}>{p.name}</div>
                  <div className="kw-list">{p.keywords.map((k, i) => <span key={i} className="kw-pill-sm">{k}</span>)}</div>
                </div>
              </div>
            ))}
          </>
        )}
        {tab === 'quiz-mgr' && (
          <QuizManager roomId={room?.id} />
        )}
      </div>
    </div>
  );
}
