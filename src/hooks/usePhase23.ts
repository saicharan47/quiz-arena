import { useEffect, useState, useCallback } from 'react';
import {
  collection, doc, getDoc, getDocs, onSnapshot, query, orderBy,
  setDoc, deleteDoc, serverTimestamp, increment, writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

/**
 * Random poster assignment from the global pool `phase2_posters_pool`
 * to each team in the room. Writes to `game_rooms/{roomId}/phase2_assignments/{teamId}`.
 * Idempotent: if assignments already exist for the room, this is a no-op.
 */
export async function assignPostersFromPool(roomId: string, teamIds: string[]): Promise<void> {
  if (!roomId || teamIds.length === 0) return;

  // Idempotency check — if any assignment already exists, skip.
  const existing = await getDocs(collection(db, 'game_rooms', roomId, 'phase2_assignments'));
  if (!existing.empty) {
    console.log('[assignPostersFromPool] assignments already exist, skipping');
    return;
  }

  const poolSnap = await getDocs(collection(db, 'phase2_posters_pool'));
  const pool = poolSnap.docs.map(d => ({
    posterId: d.id,
    posterUrl: (d.data() as { posterUrl?: string }).posterUrl ?? '',
  })).filter(p => !!p.posterUrl);

  if (pool.length === 0) {
    console.warn('[assignPostersFromPool] phase2_posters_pool is empty');
    return;
  }

  // Fisher-Yates shuffle
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const batch = writeBatch(db);
  teamIds.forEach((teamId, i) => {
    const poster = shuffled[i % shuffled.length]; // wrap if more teams than posters
    const ref = doc(db, 'game_rooms', roomId, 'phase2_assignments', teamId);
    batch.set(ref, {
      posterId: poster.posterId,
      posterUrl: poster.posterUrl,
      assignedAt: serverTimestamp(),
    });
  });
  await batch.commit();
  console.log(`[assignPostersFromPool] assigned ${teamIds.length} teams from pool of ${pool.length}`);
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswer: string;
}

export const QUIZ_QUESTION_DURATION = 15; // seconds per question
export const QUIZ_BASE_POINTS = 10;

/**
 * Phase 2: fetch this team's unique poster URL.
 * Prefers the new `phase2_assignments/{teamId}` (random pool assignment),
 * falls back to legacy `phase2_posters/{teamId}` for back-compat.
 */
export function useTeamPoster(roomId: string | undefined, teamId: string | undefined) {
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId || !teamId) { setPosterUrl(null); setLoading(false); return; }
    setLoading(true);

    const newRef = doc(db, 'game_rooms', roomId, 'phase2_assignments', teamId);
    const legacyRef = doc(db, 'game_rooms', roomId, 'phase2_posters', teamId);

    let legacyUnsub: (() => void) | null = null;

    const unsub = onSnapshot(newRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as { posterUrl?: string };
        setPosterUrl(data.posterUrl ?? null);
        setLoading(false);
        if (legacyUnsub) { legacyUnsub(); legacyUnsub = null; }
      } else {
        // Fall back to legacy collection
        if (!legacyUnsub) {
          legacyUnsub = onSnapshot(legacyRef, (lsnap) => {
            if (lsnap.exists()) {
              const data = lsnap.data() as { posterUrl?: string };
              setPosterUrl(data.posterUrl ?? null);
            } else {
              setPosterUrl(null);
            }
            setLoading(false);
          }, () => setLoading(false));
        }
      }
    }, (err) => {
      console.error('[useTeamPoster] error:', err);
      setLoading(false);
    });

    return () => {
      unsub();
      if (legacyUnsub) legacyUnsub();
    };
  }, [roomId, teamId]);

  return { posterUrl, loading };
}

/**
 * Subscribe to quiz questions (live updates as organizer edits).
 * Reads from top-level `phase2_questions` collection (global, shared across rooms).
 * The roomId arg is kept for API compatibility but ignored.
 */
export function useQuizQuestions(_roomId?: string | undefined) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, 'phase2_questions'), orderBy('id', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      const list: QuizQuestion[] = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          id: data.id ?? Number(d.id),
          question: data.question ?? '',
          options: data.options ?? [],
          correctAnswer: data.correctAnswer ?? '',
        };
      });
      list.sort((a, b) => a.id - b.id);
      setQuestions(list);
      setLoading(false);
    }, (err) => {
      console.error('[useQuizQuestions] error:', err);
      setLoading(false);
    });
    return unsub;
  }, []);

  return { questions, loading };
}

/**
 * Organizer CRUD for quiz questions — writes to top-level `phase2_questions`.
 * Questions are global (shared across all rooms).
 */
export function useQuizManager(_roomId?: string | undefined) {
  const { questions, loading } = useQuizQuestions();

  const saveQuestion = useCallback(async (q: QuizQuestion) => {
    await setDoc(doc(db, 'phase2_questions', String(q.id)), {
      id: q.id,
      question: q.question,
      options: q.options,
      correctAnswer: q.correctAnswer,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }, []);

  const deleteQuestion = useCallback(async (id: number) => {
    await deleteDoc(doc(db, 'phase2_questions', String(id)));
  }, []);

  return { questions, loading, saveQuestion, deleteQuestion };
}

/**
 * Read-only Phase2 poster assignment map.
 * Reads new `phase2_assignments` collection, falls back to legacy `phase2_posters`.
 */
export function usePhase2PosterMap(roomId: string | undefined) {
  const [map, setMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!roomId) { setMap({}); return; }
    const newRef = collection(db, 'game_rooms', roomId, 'phase2_assignments');
    const legacyRef = collection(db, 'game_rooms', roomId, 'phase2_posters');

    let newMap: Record<string, string> = {};
    let legacyMap: Record<string, string> = {};
    const emit = () => setMap({ ...legacyMap, ...newMap });

    const unsubNew = onSnapshot(newRef, (snap) => {
      const m: Record<string, string> = {};
      snap.docs.forEach(d => {
        const data = d.data() as { posterUrl?: string };
        if (data.posterUrl) m[d.id] = data.posterUrl;
      });
      newMap = m;
      emit();
    });
    const unsubLegacy = onSnapshot(legacyRef, (snap) => {
      const m: Record<string, string> = {};
      snap.docs.forEach(d => {
        const data = d.data() as { posterUrl?: string };
        if (data.posterUrl) m[d.id] = data.posterUrl;
      });
      legacyMap = m;
      emit();
    });
    return () => { unsubNew(); unsubLegacy(); };
  }, [roomId]);

  return map;
}

export interface QuizAnswerRecord {
  questionId: number;
  selected: string;
  correct: boolean;
  timeTaken: number;
  score: number;
}

/** Save a single quiz answer + bump leaderboard quizScore by delta. */
export async function recordQuizAnswer(opts: {
  roomId: string;
  teamId: string;
  teamName: string;
  answer: QuizAnswerRecord;
  newTotalScore: number;
}) {
  const { roomId, teamId, teamName, answer, newTotalScore } = opts;
  const subRef = doc(db, 'game_rooms', roomId, 'quiz_submissions', teamId);
  const prev = await getDoc(subRef);
  const prevAnswers: QuizAnswerRecord[] = prev.exists() ? (prev.data().answers ?? []) : [];
  const filtered = prevAnswers.filter(a => a.questionId !== answer.questionId);
  const nextAnswers = [...filtered, answer];
  const prevForQ = prevAnswers.find(a => a.questionId === answer.questionId);
  const delta = answer.score - (prevForQ?.score ?? 0);

  await setDoc(subRef, {
    teamId,
    teamName,
    totalScore: newTotalScore,
    answers: nextAnswers,
    updatedAt: serverTimestamp(),
  }, { merge: true });

  // Update leaderboard entry: incremental quizScore + recompute totalScore.
  const lbRef = doc(db, 'game_rooms', roomId, 'leaderboard', teamId);
  const lbSnap = await getDoc(lbRef);
  const prevKw = lbSnap.exists() ? (lbSnap.data().keywordScore ?? lbSnap.data().totalScore ?? 0) : 0;
  const prevQuiz = lbSnap.exists() ? (lbSnap.data().quizScore ?? 0) : 0;
  const newQuiz = prevQuiz + delta;
  await setDoc(lbRef, {
    teamName,
    keywordScore: prevKw,
    quizScore: increment(delta),
    totalScore: prevKw + newQuiz,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

/** One-time fetch of team name (used when recording answers). */
export async function getTeamName(teamId: string): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'game_teams', teamId));
    if (snap.exists()) {
      const d = snap.data();
      return d.team_name ?? d.name ?? 'Team';
    }
  } catch (err) {
    console.error('[getTeamName] error:', err);
  }
  return 'Team';
}

/** Helper: list teams for organizer mapping view (read-only). */
export function useTeamsForRoom(roomId: string | undefined) {
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  useEffect(() => {
    if (!roomId) { setTeams([]); return; }
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'game_teams'));
        const list = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as any) }))
          .filter(t => t.room_id === roomId)
          .map(t => ({ id: t.id, name: t.team_name ?? t.name ?? 'Team' }));
        setTeams(list);
      } catch (err) {
        console.error('[useTeamsForRoom] error:', err);
      }
    })();
  }, [roomId]);
  return teams;
}
