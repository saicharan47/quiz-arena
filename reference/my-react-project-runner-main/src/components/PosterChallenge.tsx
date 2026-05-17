import { useState, useRef, useEffect } from 'react';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useParticipantPosterChallenge, type DbPoster } from '@/hooks/usePosterChallenge';
import { TimerRing } from './SharedComponents';
import ScorePopup from './ScorePopup';
import type { ScoringResult } from '@/lib/scoring';
import type { DbRoom, DbTeam } from '@/hooks/useRoom';

interface Props {
  team: DbTeam;
  room: DbRoom;
  showToast: (msg: string, type?: string) => void;
}

export default function PosterChallenge({ team, room, showToast }: Props) {
  const {
    currentPoster,
    currentIndex,
    totalPosters,
    timeLeft,
    started,
    finished,
    submissions,
    orderedPosters,
    submitKeywords,
  } = useParticipantPosterChallenge(team.id, room.id, room.phase_start_time, room.phase_duration);

  const isTimeUp = started && timeLeft <= 0;

  const [kw, setKw] = useState('');
  const [localKeywords, setLocalKeywords] = useState<string[]>([]);
  const [posters, setPosters] = useState<DbPoster[]>([]);
  const [firstPoster, setFirstPoster] = useState<DbPoster | null>(null);
  const [postersLoading, setPostersLoading] = useState(true);
  const [postersError, setPostersError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const prevIndexRef = useRef(currentIndex);
  const autoSubmittedRef = useRef<Set<string>>(new Set());
  const [popupResult, setPopupResult] = useState<ScoringResult | null>(null);
  const [showResultPopup, setShowResultPopup] = useState(false);
  const [submittedPosters, setSubmittedPosters] = useState<Record<string, boolean>>({});
  const [bonusPopup, setBonusPopup] = useState<{ count: number } | null>(null);
  const [hasShownPopup, setHasShownPopup] = useState(false);
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bonusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function submitAndShow(posterId: string, kws: string[], isAutoSubmit = false) {
    // Manual already showed popup for this poster → don't show again on auto-submit
    if (isAutoSubmit && submittedPosters[posterId]) {
      return null;
    }
    // Always score, even with 0 keywords (records 0 for that poster)
    const result = await submitKeywords(posterId, kws);
    if (result) {
      setHasShownPopup(true);
      setPopupResult(result);
      setShowResultPopup(true);
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
      popupTimerRef.current = setTimeout(() => {
        setShowResultPopup(false);
        setPopupResult(null);
      }, 2500);

      const bonusCount = (result.bonusExact?.length ?? 0) + (result.bonusFuzzy?.length ?? 0);
      if (bonusCount > 0) {
        setBonusPopup({ count: bonusCount });
        if (bonusTimerRef.current) clearTimeout(bonusTimerRef.current);
        bonusTimerRef.current = setTimeout(() => setBonusPopup(null), 2500);
      }
    }
    setSubmittedPosters(prev => ({ ...prev, [posterId]: true }));
    return result;
  }

  // FIX 2: Reset input + popup when poster changes
  const currentPosterId = currentPoster?.id;
  useEffect(() => {
    setLocalKeywords([]);
    setKw('');
    setShowResultPopup(false);
    setPopupResult(null);
    setHasShownPopup(false);
    if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
  }, [currentPosterId]);

  // Derive display index from ordered posters by id (never trust Firestore name)
  const derivedIndex = currentPosterId
    ? orderedPosters.findIndex(p => p.id === currentPosterId)
    : -1;
  const safeIndex = derivedIndex >= 0 ? derivedIndex : currentIndex;
  const displayIndex = safeIndex + 1;

  // FIX 5: Safety logs
  useEffect(() => {
    console.log("CURRENT POSTER", currentPosterId);
    console.log("SUBMITTED POSTERS", submittedPosters);
    console.log("POSTER DEBUG", { currentPosterId, currentIndex: safeIndex, displayIndex });
  }, [currentPosterId, submittedPosters, safeIndex, displayIndex]);

  // Verify component execution
  useEffect(() => {
    console.log("HELLO CHECK");
  }, []);

  // Fetch Phase 1 posters from Firestore, ordered by "order" ascending
  useEffect(() => {
    let cancelled = false;
    async function fetchPosters() {
      setPostersLoading(true);
      setPostersError(null);
      try {
        const q = query(collection(db, 'posters'), orderBy('order', 'asc'));
        const snap = await getDocs(q);
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as DbPoster));
        if (cancelled) return;
        console.log('POSTERS FETCHED', list);
        setPosters(list);
        setFirstPoster(list[0] ?? null);
      } catch (err) {
        console.error('[PosterChallenge] Failed to fetch posters:', err);
        if (!cancelled) setPostersError(err instanceof Error ? err.message : 'Failed to load posters');
      } finally {
        if (!cancelled) setPostersLoading(false);
      }
    }
    fetchPosters();
    return () => { cancelled = true; };
  }, []);

  // Debug: log current poster
  useEffect(() => {
    console.log('CURRENT POSTER', currentPoster ?? firstPoster);
  }, [currentPoster, firstPoster]);

  // When poster changes, auto-submit previous (even if empty) and reset local
  useEffect(() => {
    if (prevIndexRef.current !== currentIndex && started) {
      const prevPoster = orderedPosters[prevIndexRef.current];
      if (prevPoster && !autoSubmittedRef.current.has(prevPoster.id) && !submittedPosters[prevPoster.id]) {
        autoSubmittedRef.current.add(prevPoster.id);
        submitAndShow(prevPoster.id, localKeywords, true);
      }
      setLocalKeywords([]);
      setKw('');
      prevIndexRef.current = currentIndex;
    }
  }, [currentIndex]);

  // Auto-submit exactly once when timer hits 0 for the current poster.
  // Runs even with empty keywords so the poster gets a 0-score record.
  useEffect(() => {
    if (!isTimeUp || !currentPoster) return;
    if (autoSubmittedRef.current.has(currentPoster.id)) return;
    if (submittedPosters[currentPoster.id]) {
      autoSubmittedRef.current.add(currentPoster.id);
      return;
    }
    autoSubmittedRef.current.add(currentPoster.id);
    console.log('AUTO SUBMIT TRIGGERED', { posterId: currentPoster.id, kws: localKeywords });
    submitAndShow(currentPoster.id, localKeywords, true);
  }, [isTimeUp, currentPoster?.id]);

  // Auto-submit on finish
  useEffect(() => {
    if (finished && currentPoster && localKeywords.length > 0) {
      if (autoSubmittedRef.current.has(currentPoster.id)) return;
      autoSubmittedRef.current.add(currentPoster.id);
      submitAndShow(currentPoster.id, localKeywords, true);
    }
  }, [finished]);

  function addKeyword() {
    if (isTimeUp) return;
    const val = kw.toLowerCase().trim().replace(/\s+/g, ' ');
    if (!val) return;
    if (localKeywords.length >= 6) {
      showToast('Maximum 6 keywords allowed', 'error');
      return;
    }
    if (localKeywords.includes(val)) {
      showToast('Already added', 'error');
      return;
    }
    setLocalKeywords(prev => {
      const next = [...prev, val];
      console.log('KEYWORD ADDED', val);
      console.log('CURRENT KEYWORDS', next);
      return next;
    });
    setKw('');
    inputRef.current?.focus();
  }

  function removeKeyword(i: number) {
    setLocalKeywords(prev => prev.filter((_, j) => j !== i));
  }

  // Finished state
  if (finished) {
    const totalSubmitted = Array.from(submissions.values()).reduce((a, kws) => a + kws.length, 0);
    return (
      <div className="submitted-state fade-in">
        <div className="submitted-check">✓</div>
        <div className="submitted-title">Phase 1 Complete</div>
        <p className="submitted-sub">
          You submitted keywords for {submissions.size} / {totalPosters} posters ({totalSubmitted} total keywords).
          <br />Scores will be calculated. Waiting for next phase.
        </p>
      </div>
    );
  }

  // Error state
  if (postersError) {
    return (
      <div className="waiting-room fade-in">
        <div className="wr-eyebrow">
          <span className="pulse-text" style={{ color: 'hsl(0 70% 55%)' }}>
            Failed to load posters: {postersError}
          </span>
        </div>
      </div>
    );
  }

  // Loading state
  if (postersLoading) {
    return (
      <div className="waiting-room fade-in">
        <div className="wr-eyebrow">
          <div className="pulse-ring">
            <div className="pulse-dot" />
            <span className="pulse-text">Loading posters...</span>
          </div>
        </div>
      </div>
    );
  }

  // Empty state
  if (posters.length === 0) {
    return (
      <div className="waiting-room fade-in">
        <div className="wr-eyebrow">
          <span className="pulse-text">No posters available</span>
        </div>
      </div>
    );
  }

  // Waiting for phase to start / sync
  if (!currentPoster || totalPosters === 0) {
    return (
      <div className="waiting-room fade-in">
        <div className="wr-eyebrow">
          <div className="pulse-ring">
            <div className="pulse-dot" />
            <span className="pulse-text">Waiting for phase to start…</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in" style={{ maxWidth: 1200, margin: '0 auto', padding: 24 }}>
      <ScorePopup
        result={showResultPopup ? popupResult : null}
        correctKeywords={currentPoster?.correct_keywords ?? []}
        bonusKeywords={currentPoster?.bonus_keywords ?? []}
        onClose={() => { setShowResultPopup(false); setPopupResult(null); }}
      />
      {bonusPopup && (
        <div
          style={{
            position: 'fixed',
            top: 24,
            right: 24,
            zIndex: 9999,
            padding: '14px 20px',
            background: 'hsl(45 95% 55%)',
            color: '#111',
            border: '1px solid hsl(45 95% 35%)',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.06em',
            boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
          }}
        >
          ★ BONUS! +{bonusPopup.count} bonus keyword{bonusPopup.count > 1 ? 's' : ''} matched
        </div>
      )}
      {/* Header */}
      <div style={{ marginBottom: 12 }}>
        <span className="t-label" style={{ display: 'block', marginBottom: 4 }}>
          Phase 1 — Poster Keyword Challenge
        </span>
        <div style={{ fontSize: 13, color: 'hsl(var(--fg2))', marginBottom: 4 }}>
          Poster <strong>{displayIndex}</strong> of <strong>{totalPosters}</strong>
        </div>
        <h2 className="phase2-title" style={{ margin: 0 }}>Poster {displayIndex}</h2>
      </div>

      {/* Two-column row: poster | timer+stats */}
      <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start', justifyContent: 'center', marginBottom: 16 }}>
        {/* Left — Poster (9:16 portrait frame) */}
        <div
          className="poster-container"
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 540,
            height: 'auto',
            aspectRatio: '3 / 4',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            borderRadius: 12,
          }}
        >
          {currentPoster.image_url ? (
            <>
              <div
                className="poster-bg"
                aria-hidden="true"
                style={{ backgroundImage: `url(${currentPoster.image_url})` }}
              />
              <img
                src={currentPoster.image_url}
                alt={`Poster ${displayIndex}`}
                className="poster-image"
              />
            </>
          ) : (
            <div style={{ padding: 40, color: 'hsl(var(--fg3))', fontSize: 14, textAlign: 'center' }}>
              No poster image available
            </div>
          )}
        </div>

        {/* Right — Timer + stats */}
        <div style={{ width: '30%', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start' }}>
          <TimerRing total={60} current={timeLeft} />
          {isTimeUp && (
            <div style={{ fontSize: 12, fontWeight: 600, color: 'hsl(0 70% 55%)', letterSpacing: '0.08em' }}>
              TIME'S UP
            </div>
          )}
          <div className="kw-stats" style={{ width: '100%' }}>
            {[
              ['Poster', `${displayIndex} / ${totalPosters}`],
              ['Keywords', `${localKeywords.length} / 6`],
              ['Time left', `${timeLeft}s`],
              ['Submitted', `${submissions.size}`],
            ].map(([l, v]) => (
              <div key={l as string} className="kw-stat-row">
                <span className="ksl">{l}</span>
                <span className="ksv">{String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Keyword input row */}
      {(() => {
        const posterSubmitted = !!currentPoster && submittedPosters[currentPoster.id] === true;
        const inputsLocked = isTimeUp || posterSubmitted;
        return (
      <div className="kw-grid">
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.06em',
              marginBottom: 8,
              color: localKeywords.length >= 5 ? 'hsl(0 70% 55%)' : 'hsl(var(--fg2))',
            }}
          >
            {localKeywords.length} / 6 keywords {posterSubmitted && <span style={{ color: 'hsl(120 50% 45%)', marginLeft: 8 }}>· Submitted</span>}
          </div>
          <div className="kw-field">
            <input
              ref={inputRef}
              placeholder={posterSubmitted ? 'Already submitted for this poster' : isTimeUp ? "Time's up — inputs disabled" : "Type a keyword and press Enter…"}
              value={kw}
              onChange={e => setKw(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addKeyword()}
              disabled={inputsLocked || localKeywords.length >= 6}
            />
            <button className="kw-add-btn" onClick={addKeyword} disabled={inputsLocked || localKeywords.length >= 6}>+</button>
          </div>
          <div className="kw-cloud">
            {localKeywords.length === 0 && (
              <p style={{ color: 'hsl(var(--fg3))', fontSize: 13 }}>Submit exactly 6 keywords for this poster</p>
            )}
            {localKeywords.map((k, i) => (
              <div key={i} className="kw-chip">
                {k}
                <button className="kw-remove" onClick={() => !inputsLocked && removeKeyword(i)} disabled={inputsLocked}>×</button>
              </div>
            ))}
          </div>
          {currentPoster && (() => {
            const alreadySubmitted = submittedPosters[currentPoster.id] === true;
            const canSubmit = !isTimeUp && !alreadySubmitted && localKeywords.length > 0;
            return (
              <button
                onClick={() => {
                  if (!canSubmit) return;
                  console.log('MANUAL SUBMIT', localKeywords);
                  autoSubmittedRef.current.add(currentPoster.id);
                  submitAndShow(currentPoster.id, localKeywords, false);
                  showToast('Keywords submitted', 'success');
                }}
                disabled={!canSubmit}
                style={{
                  marginTop: 16,
                  width: '100%',
                  padding: '12px 16px',
                  fontSize: 13,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  border: '1px solid hsl(var(--fg))',
                  background: canSubmit ? 'hsl(var(--fg))' : 'transparent',
                  color: canSubmit ? 'hsl(var(--surface))' : 'hsl(var(--fg3))',
                  cursor: canSubmit ? 'pointer' : 'not-allowed',
                  opacity: canSubmit ? 1 : 0.5,
                  transition: 'all 0.15s ease',
                }}
              >
                {alreadySubmitted ? 'Submitted ✓' : 'Submit Keywords'}
              </button>
            );
          })()}
        </div>
        <div>
          <div style={{ padding: 16, border: '1px solid hsl(var(--line))', fontSize: 12, color: 'hsl(var(--fg3))', lineHeight: 1.7 }}>
            Submit <strong style={{ color: 'hsl(var(--fg2))' }}>exactly 6 keywords</strong> per poster.<br />
            Timer auto-advances after <strong style={{ color: 'hsl(var(--fg2))' }}>60 seconds</strong>.<br />
            Keywords are auto-submitted when time runs out.
          </div>

          {/* Progress dots */}
          <div style={{ marginTop: 16, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {orderedPosters.map((p, i) => (
              <div
                key={p.id}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: `2px solid ${
                    i < safeIndex
                      ? 'hsl(120 50% 40%)'
                      : i === safeIndex
                        ? 'hsl(var(--fg))'
                        : 'hsl(var(--line2))'
                  }`,
                  background:
                    i < safeIndex
                      ? 'hsl(120 50% 40%)'
                      : i === safeIndex
                        ? 'hsl(var(--fg))'
                        : 'transparent',
                  color:
                    i <= safeIndex ? 'hsl(var(--surface))' : 'hsl(var(--fg3))',
                  opacity: i > safeIndex ? 0.5 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              >
                {i + 1}
              </div>
            ))}
          </div>
        </div>
      </div>
        );
      })()}
    </div>
  );
}
