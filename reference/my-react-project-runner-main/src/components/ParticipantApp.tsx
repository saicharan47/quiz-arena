import { useState, useRef, useEffect } from 'react';
import { POSTERS, QUIZ } from '@/lib/gameData';
import { TimerRing, PhaseProgress, Toast } from './SharedComponents';
import { usePhaseTimer } from '@/hooks/usePhaseTimer';
import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, onSnapshot, collection, query, where, getDocs } from 'firebase/firestore';
import PosterChallenge from './PosterChallenge';
import Phase2PosterView from './Phase2PosterView';
import Phase3QuizView from './Phase3QuizView';
import type { DbRoom, DbTeam } from '@/hooks/useRoom';

function WaitingRoom() {
  return (
    <div className="waiting-room fade-in">
      <div className="wr-eyebrow">
        <div className="pulse-ring">
          <div className="pulse-dot" />
          <span className="pulse-text">Waiting for organizer to start</span>
        </div>
      </div>
      <h1 className="wr-title">Ready to<br /><em>trace it.</em></h1>
      <p className="wr-body">Stay focused. When the round begins, you'll see posters one at a time — 60 seconds each. Submit 6 keywords per poster from your observation. Every detail counts.</p>
      <div className="wr-phases">
        {[
          { num: 'Phase 01', name: 'Keywords', time: '60s/poster' },
          { num: 'Phase 02', name: 'Blackout', time: '2:00' },
          { num: 'Phase 03', name: 'Quiz', time: '3:00' },
        ].map((p, i) => (
          <div key={i} className="wr-phase">
            <div className="wp-num">{p.num}</div>
            <div className="wp-name">{p.name}</div>
            <div className="wp-time">{p.time}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Phase1View({ team, room, poster, showToast }: { team: DbTeam; room: DbRoom; poster: any; showToast: (msg: string, type?: string) => void }) {
  const [kw, setKw] = useState('');
  const [keywords, setKeywords] = useState<string[]>([...team.keywords]);
  const [kwPts, setKwPts] = useState(team.kw_pts);
  const inputRef = useRef<HTMLInputElement>(null);

  function scoreKws(kws: string[]) {
    const p = POSTERS.find(po => po.id === team.poster_id);
    if (!p) return 0;
    let pts = 0;
    kws.forEach(k => {
      const kl = k.toLowerCase().trim();
      if (p.keywords.some(pk => pk.toLowerCase() === kl || pk.toLowerCase().includes(kl) || kl.includes(pk.toLowerCase()))) pts += 10;
    });
    return pts;
  }

  function add() {
    const val = kw.trim().toLowerCase();
    if (!val) return;
    if (keywords.includes(val)) { showToast('Already submitted', 'error'); return; }
    if (keywords.length >= 20) { showToast('Maximum 20 keywords', 'error'); return; }
    const next = [...keywords, val];
    setKeywords(next);
    const pts = scoreKws(next);
    setKwPts(pts);
    updateDoc(doc(db, 'game_teams', team.id), { keywords: next, kw_pts: pts });
    setKw('');
    inputRef.current?.focus();
  }

  function remove(i: number) {
    const next = keywords.filter((_, j) => j !== i);
    setKeywords(next);
    const pts = scoreKws(next);
    setKwPts(pts);
    updateDoc(doc(db, 'game_teams', team.id), { keywords: next, kw_pts: pts });
  }

  const { remaining, total } = usePhaseTimer(room);

  return (
    <div className="phase2 fade-in">
      <div className="phase2-header">
        <div>
          <span className="t-label" style={{ display: 'block', marginBottom: 16 }}>Phase 1 — Keyword War</span>
          <h2 className="phase2-title">Submit your<br /><em>keywords.</em></h2>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 24 }}>
          <TimerRing total={total} current={remaining} />
          <div>
            <div className="score-number">{kwPts}</div>
            <div className="score-label">Points</div>
          </div>
        </div>
      </div>
      <div className="kw-grid">
        <div>
          <div className="kw-field">
            <input ref={inputRef} placeholder="Type a keyword and press Enter…" value={kw} onChange={e => setKw(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
            <button className="kw-add-btn" onClick={add}>+</button>
          </div>
          <div className="kw-cloud">
            {keywords.length === 0 && <p style={{ color: 'hsl(var(--fg3))', fontSize: 13 }}>No keywords yet — start typing above</p>}
            {keywords.map((k, i) => (
              <div key={i} className="kw-chip">
                {k}
                <button className="kw-remove" onClick={() => remove(i)}>×</button>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="kw-stats">
            {[
              ['Keywords submitted', keywords.length],
              ['Matched keywords', Math.floor(kwPts / 10)],
              ['Points earned', `${kwPts} pts`],
              ['Poster', poster.name],
            ].map(([l, v]) => (
              <div key={l as string} className="kw-stat-row">
                <span className="ksl">{l}</span>
                <span className="ksv">{String(v)}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 24, padding: 16, border: '1px solid hsl(var(--line))', fontSize: 12, color: 'hsl(var(--fg3))', lineHeight: 1.7 }}>
            Each matched keyword earns <strong style={{ color: 'hsl(var(--fg2))' }}>10 pts</strong>.<br />
            A keyword only your team submits earns <strong style={{ color: 'hsl(var(--fg2))' }}>20 pts</strong>.
          </div>
        </div>
      </div>
    </div>
  );
}

function Phase2View({ team, room }: { team: DbTeam; room: DbRoom }) {
  const [posterUrl, setPosterUrl] = useState<string | null>(null);

  useEffect(() => {
    getDoc(doc(db, 'game_rooms', room.id)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.blackout_poster_url) setPosterUrl(data.blackout_poster_url);
      }
    });
  }, [room.id]);

  const { remaining, total } = usePhaseTimer(room);
  const showing = remaining > 0;

  return (
    <div className="phase1 fade-in">
      <span className="t-label" style={{ display: 'block', marginBottom: 24 }}>Phase 2 — Blackout</span>
      <TimerRing total={total} current={remaining} />
      <div className="poster-stage">
        <div className="poster-stage-inner">
          {showing ? (
            posterUrl ? (
              <img src={posterUrl} alt="Blackout poster" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'hsl(var(--fg3))', fontSize: 13 }}>
                No poster uploaded
              </div>
            )
          ) : (
            <div className="poster-hidden">
              <div className="poster-hidden-label">Poster hidden</div>
              <div className="poster-hidden-sub">Quiz phase opens now</div>
            </div>
          )}
        </div>
      </div>
      <p className="phase1-hint">{showing ? 'Do not take notes · Do not screenshot · Just observe' : 'Phase 3 beginning shortly...'}</p>
    </div>
  );
}

function Phase3View({ team, room, showToast }: { team: DbTeam; room: DbRoom; showToast: (msg: string, type?: string) => void }) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const { remaining, total } = usePhaseTimer(room);

  function pick(idx: number) {
    if (answers[current] !== undefined) return;
    setSelected(idx);
    setTimeout(() => {
      const next = { ...answers, [current]: idx };
      setAnswers(next);
      let q = 0;
      QUIZ.forEach((qu, i) => { if (next[i] === qu.correct) q += 10; });
      updateDoc(doc(db, 'game_teams', team.id), { quiz_answers: next, quiz_pts: q });
      if (current < QUIZ.length - 1) {
        setTimeout(() => { setCurrent(c => c + 1); setSelected(null); }, 700);
      } else {
        setDone(true);
        showToast('Quiz submitted!');
      }
    }, 900);
  }

  if (done) return (
    <div className="submitted-state fade-in">
      <div className="submitted-check">✓</div>
      <div className="submitted-title">Quiz submitted.</div>
      <p className="submitted-sub">Waiting for all teams to finish. Results incoming.</p>
    </div>
  );

  const q = QUIZ[current];
  const opts = ['A', 'B', 'C', 'D'];

  return (
    <div className="phase3 fade-in">
      <div className="quiz-header">
        <div className="quiz-meta">
          <span className="t-label">Phase 3 — Rapid Fire Quiz</span>
          <TimerRing total={total} current={remaining} />
        </div>
        <div className="quiz-dots">
          {QUIZ.map((_, i) => <div key={i} className={`qdot${i < current ? ' done' : i === current ? ' active' : ''}`} />)}
        </div>
        <div className="quiz-counter">Question {current + 1} of {QUIZ.length}</div>
      </div>
      <div className="quiz-question">{q.q}</div>
      <div className="quiz-opts">
        {q.opts.map((o, i) => {
          const answered = answers[current] !== undefined;
          let cls = 'quiz-opt';
          if (answered) {
            if (i === q.correct) cls += ' correct';
            else if (i === answers[current] && i !== q.correct) cls += ' wrong';
          } else if (selected === i) cls += ' selected';
          return (
            <button key={i} className={cls} onClick={() => pick(i)}>
              <span className="opt-letter">{opts[i]}</span>
              <span>{o}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ResultsView({ team, allTeams }: { team: DbTeam; allTeams: DbTeam[] }) {
  const sorted = [...allTeams].sort((a, b) => (b.kw_pts + b.quiz_pts) - (a.kw_pts + a.quiz_pts));
  const rank = sorted.findIndex(s => s.id === team.id) + 1;
  const total = team.kw_pts + team.quiz_pts;
  const advancing = rank <= 12;

  return (
    <div className="results-page fade-in">
      <div className="results-left">
        <span className="t-label" style={{ marginBottom: 16, display: 'block' }}>Your final score</span>
        <div className="results-score-big">{total}</div>
        <div className="results-rank">Ranked #{rank} of {allTeams.length} teams</div>
        <div className={`results-status ${advancing ? 'rs-advancing' : 'rs-eliminated'}`}>
          <div className="rs-label">{advancing ? '✓ Advancing' : '✗ Eliminated'}</div>
          <div className="rs-text">{advancing ? 'You made the top 12. Get ready for Round 2 — Ground Zero.' : "You didn't make the cut. Top 12 advance to Round 2."}</div>
        </div>
      </div>
      <div className="results-right">
        <span className="t-label" style={{ marginBottom: 32, display: 'block' }}>Score breakdown</span>
        <div>
          {[['Keyword points', team.kw_pts], ['Quiz points', team.quiz_pts], ['Total', total], ['Final rank', `#${rank}`]].map(([l, v]) => (
            <div key={l as string} className="rbt-row">
              <span className="rbt-label">{l}</span>
              <span className="rbt-val">{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface ParticipantAppProps {
  roomId: string;
  teamId: string;
  onLogout: () => void;
}

export default function ParticipantApp({ roomId, teamId, onLogout }: ParticipantAppProps) {
  const [room, setRoom] = useState<DbRoom | null>(null);
  const [myTeam, setMyTeam] = useState<DbTeam | null>(null);
  const [allTeams, setAllTeams] = useState<DbTeam[]>([]);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
  const showToast = (msg: string, type = 'ok') => { setToast(null); setTimeout(() => setToast({ msg, type }), 10); };

  // Fetch initial data
  useEffect(() => {
    getDoc(doc(db, 'game_rooms', roomId)).then((snap) => {
      if (snap.exists()) setRoom({ id: snap.id, ...snap.data() } as unknown as DbRoom);
    });
    getDoc(doc(db, 'game_teams', teamId)).then((snap) => {
      if (snap.exists()) setMyTeam({ id: snap.id, ...snap.data() } as unknown as DbTeam);
    });
    const q = query(collection(db, 'game_teams'), where('room_id', '==', roomId));
    getDocs(q).then((snap) => {
      setAllTeams(snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as DbTeam)));
    });
  }, [roomId, teamId]);

  // Subscribe to room changes (real-time)
  useEffect(() => {
    if (!roomId) return;
    console.log('[ParticipantApp] subscribing to game_rooms/', roomId);
    const unsub = onSnapshot(
      doc(db, 'game_rooms', roomId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          console.log('LIVE ROOM UPDATE:', data);
          setRoom({ id: snap.id, ...data } as unknown as DbRoom);
        } else {
          console.warn('[ParticipantApp] room doc does not exist:', roomId);
        }
      },
      (err) => console.error('[ParticipantApp] room listener error:', err),
    );
    return unsub;
  }, [roomId]);

  // Subscribe to teams
  useEffect(() => {
    const q = query(collection(db, 'game_teams'), where('room_id', '==', roomId));
    const unsub = onSnapshot(q, (snap) => {
      const teams = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as DbTeam));
      setAllTeams(teams);
      const updated = teams.find(t => t.id === teamId);
      if (updated) setMyTeam(updated);
    });
    return unsub;
  }, [roomId, teamId]);

  const poster = myTeam ? (POSTERS.find(p => p.id === myTeam.poster_id) || POSTERS[0]) : POSTERS[0];
  const phase = room?.game_phase ?? 'waiting';
  console.log('CURRENT PHASE STATE:', phase, '| roomId:', roomId);
  const { remaining: progressRem, total: progressTotal } = usePhaseTimer(room);
  const pct = progressTotal > 0 ? ((progressTotal - progressRem) / progressTotal) * 100 : 0;

  if (!room || !myTeam) return null;

  return (
    <div className="p-shell fade-in">
      <div className="p-nav">
        <div className="p-nav-logo">Par<em>allax</em></div>
        <div className="p-nav-right">
          <span className="p-nav-team">{myTeam.team_name}</span>
          <span className="p-nav-poster">{poster.name}</span>
          <button className="btn-ghost" onClick={onLogout}>Exit</button>
        </div>
      </div>
      <div className="p-body">
        <PhaseProgress current={phase} />
        {phase === 'waiting' && <WaitingRoom />}
        {phase === 'phase1' && <PosterChallenge team={myTeam} room={room} showToast={showToast} />}
        {phase === 'phase2' && <Phase2PosterView team={myTeam} room={room} />}
        {phase === 'phase3' && <Phase3QuizView team={myTeam} room={room} showToast={showToast} />}
        {phase === 'results' && <ResultsView team={myTeam} allTeams={allTeams} />}
      </div>
      <div className="status-bar">
        <div className="status-fill" style={{ width: phase !== 'waiting' && phase !== 'results' ? pct + '%' : phase === 'results' ? '100%' : '0%' }} />
      </div>
      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </div>
  );
}
