import { useEffect, useRef, useState } from 'react';
import { TimerRing } from './SharedComponents';
import {
  useQuizQuestions, recordQuizAnswer, getTeamName,
  QUIZ_QUESTION_DURATION, QUIZ_BASE_POINTS,
  type QuizAnswerRecord,
} from '@/hooks/usePhase23';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { DbRoom, DbTeam } from '@/hooks/useRoom';

interface Props {
  team: DbTeam;
  room: DbRoom;
  showToast: (msg: string, type?: string) => void;
}

/**
 * Phase 3 — Rapid-fire quiz.
 * Same questions for everyone (loaded once when phase starts).
 * Per-question timer = QUIZ_QUESTION_DURATION. Score = base + remaining seconds.
 * Wrong answer = 0 points. Auto-advance after answer or timer ends.
 */
export default function Phase3QuizView({ team, room, showToast }: Props) {
  const { questions, loading } = useQuizQuestions(room.id);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const [done, setDone] = useState(false);
  const [questionStart, setQuestionStart] = useState<number>(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const teamNameRef = useRef<string>(team.team_name);
  const advancingRef = useRef(false);

  // Cache team name once
  useEffect(() => {
    getTeamName(team.id).then(n => { teamNameRef.current = n; });
  }, [team.id]);

  // 250ms tick for smoother countdown
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  // Reset per-question timer when question index changes
  useEffect(() => {
    setQuestionStart(Date.now());
    setSelected(null);
    setLocked(false);
    advancingRef.current = false;
  }, [current]);

  const elapsed = Math.floor((now - questionStart) / 1000);
  const timeLeft = Math.max(QUIZ_QUESTION_DURATION - elapsed, 0);
  const q = questions[current];

  function advance(addedScore: number) {
    if (advancingRef.current) return;
    advancingRef.current = true;
    setLocked(true);
    const nextTotal = totalScore + addedScore;
    setTotalScore(nextTotal);

    setTimeout(async () => {
      // mirror to game_teams.quiz_pts for legacy organizer view
      try {
        await updateDoc(doc(db, 'game_teams', team.id), { quiz_pts: nextTotal });
      } catch (err) {
        console.error('[Phase3] failed to mirror quiz_pts:', err);
      }
      if (current >= questions.length - 1) {
        setDone(true);
        showToast('Quiz complete!', 'success');
      } else {
        setCurrent(c => c + 1);
      }
    }, 700);
  }

  // Handle pick
  async function pick(option: string) {
    if (locked || !q) return;
    setSelected(option);
    const isCorrect = option === q.correctAnswer;
    const timeTaken = QUIZ_QUESTION_DURATION - timeLeft;
    const score = isCorrect ? QUIZ_BASE_POINTS + timeLeft : 0;
    const answer: QuizAnswerRecord = {
      questionId: q.id,
      selected: option,
      correct: isCorrect,
      timeTaken,
      score,
    };

    try {
      await recordQuizAnswer({
        roomId: room.id,
        teamId: team.id,
        teamName: teamNameRef.current,
        answer,
        newTotalScore: totalScore + score,
      });
    } catch (err) {
      console.error('[Phase3] failed to record answer:', err);
    }

    advance(score);
  }

  // Auto-submit on timer end (counts as 0)
  useEffect(() => {
    if (!q || locked || done) return;
    if (timeLeft <= 0 && !advancingRef.current) {
      const answer: QuizAnswerRecord = {
        questionId: q.id,
        selected: '',
        correct: false,
        timeTaken: QUIZ_QUESTION_DURATION,
        score: 0,
      };
      recordQuizAnswer({
        roomId: room.id,
        teamId: team.id,
        teamName: teamNameRef.current,
        answer,
        newTotalScore: totalScore,
      }).catch(err => console.error('[Phase3] timeout record failed:', err));
      advance(0);
    }
  }, [timeLeft, q, locked, done]);

  if (loading) {
    return (
      <div className="waiting-room fade-in">
        <div className="wr-eyebrow">
          <div className="pulse-ring"><div className="pulse-dot" /><span className="pulse-text">Loading quiz…</span></div>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="waiting-room fade-in">
        <div className="wr-eyebrow">
          <span className="pulse-text">No quiz questions configured. Ask organizer to add some.</span>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="submitted-state fade-in">
        <div className="submitted-check">✓</div>
        <div className="submitted-title">Quiz Complete</div>
        <p className="submitted-sub">
          You scored <strong>{totalScore}</strong> points.<br />
          Leaderboard updated. Waiting for organizer.
        </p>
      </div>
    );
  }

  if (!q) return null;
  const opts = ['A', 'B', 'C', 'D'];

  return (
    <div
      className="phase3 fade-in"
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto',
        gap: 32,
        alignItems: 'start',
        maxWidth: 960,
        margin: '0 auto',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div className="quiz-header" style={{ marginBottom: 32 }}>
          <span className="t-label">Phase 3 — Rapid Fire Quiz</span>
          <div className="quiz-dots" style={{ marginTop: 12 }}>
            {questions.map((_, i) => (
              <div key={i} className={`qdot${i < current ? ' done' : i === current ? ' active' : ''}`} />
            ))}
          </div>
          <div className="quiz-counter" style={{ marginTop: 8 }}>
            Question {current + 1} of {questions.length} · Score: <strong>{totalScore}</strong>
          </div>
        </div>
        <div className="quiz-question">{q.question}</div>
        <div className="quiz-opts">
          {q.options.map((option, i) => {
            let cls = 'quiz-opt';
            if (locked) {
              if (option === q.correctAnswer) cls += ' correct';
              else if (option === selected && option !== q.correctAnswer) cls += ' wrong';
            } else if (selected === option) cls += ' selected';
            return (
              <button key={i} className={cls} onClick={() => pick(option)} disabled={locked}>
                <span className="opt-letter">{opts[i]}</span>
                <span>{option}</span>
              </button>
            );
          })}
        </div>
      </div>

      <aside
        style={{
          position: 'sticky',
          top: 24,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          padding: '16px 12px',
        }}
      >
        <TimerRing total={QUIZ_QUESTION_DURATION} current={timeLeft} />
        <span className="t-label" style={{ fontSize: 10 }}>Time</span>
      </aside>
    </div>
  );
}
