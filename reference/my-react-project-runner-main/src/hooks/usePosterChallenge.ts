import { useState, useEffect, useCallback, useRef } from 'react';
import { db, storage } from '@/lib/firebase';
import {
  collection, doc, addDoc, updateDoc, setDoc, getDocs, getDoc, onSnapshot,
  query, where, orderBy, limit, deleteDoc, serverTimestamp, increment,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { scoreKeywords } from '@/lib/scoring';

export interface DbPoster {
  id: string;
  room_id: string;
  name: string;
  image_url: string | null;
  correct_keywords: string[];
  bonus_keywords: string[];
  display_order: number;
}

export interface DbPosterSubmission {
  id: string;
  team_id: string;
  poster_id: string;
  keywords: string[];
  matched_count: number;
}

export interface DbPosterOrder {
  id: string;
  team_id: string;
  poster_id: string;
  order_index: number;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function matchKeywords(submitted: string[], correct: string[]): number {
  const matched = new Set<number>();
  for (const sub of submitted) {
    const s = sub.toLowerCase().trim();
    if (!s) continue;
    for (let i = 0; i < correct.length; i++) {
      if (matched.has(i)) continue;
      const c = correct[i].toLowerCase().trim();
      if (s === c || c.includes(s) || s.includes(c)) {
        matched.add(i);
        break;
      }
    }
  }
  return matched.size;
}

export function calculateScore(totalCorrectKeywords: number, totalMatched: number, allPostersFullMatch: boolean): number {
  if (totalCorrectKeywords === 0) return 0;
  let score = Math.round((totalMatched / totalCorrectKeywords) * 200);
  if (allPostersFullMatch) score += 10;
  return Math.min(score, 200);
}

// ─── Organizer: manage posters ───
export function useOrganizerPosters(roomId: string | undefined) {
  const [posters, setPosters] = useState<DbPoster[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPosters = useCallback(async () => {
    if (!roomId) { setPosters([]); return; }
    const q = query(collection(db, 'posters'), where('room_id', '==', roomId));
    const snap = await getDocs(q);
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as DbPoster));
    list.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
    setPosters(list);
  }, [roomId]);

  useEffect(() => { fetchPosters(); }, [fetchPosters]);

  useEffect(() => {
    if (!roomId) return;
    const q = query(collection(db, 'posters'), where('room_id', '==', roomId));
    const unsub = onSnapshot(q, () => { fetchPosters(); });
    return unsub;
  }, [roomId, fetchPosters]);

  const addPoster = useCallback(async (name: string, imageUrl: string | null, keywords: string[]) => {
    if (!roomId) return;
    setLoading(true);
    await addDoc(collection(db, 'posters'), {
      room_id: roomId, name, image_url: imageUrl, correct_keywords: keywords,
      display_order: posters.length, created_at: new Date().toISOString(),
    });
    setLoading(false);
    await fetchPosters();
  }, [roomId, posters.length, fetchPosters]);

  const updatePoster = useCallback(async (posterId: string, updates: Partial<Pick<DbPoster, 'name' | 'image_url' | 'correct_keywords'>>) => {
    await updateDoc(doc(db, 'posters', posterId), updates);
    await fetchPosters();
  }, [fetchPosters]);

  const deletePoster = useCallback(async (posterId: string) => {
    await deleteDoc(doc(db, 'posters', posterId));
    await fetchPosters();
  }, [fetchPosters]);

  const uploadImage = useCallback(async (file: File): Promise<string | null> => {
    const ext = file.name.split('.').pop();
    const path = `posters/${roomId}/${Date.now()}.${ext}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  }, [roomId]);

  return { posters, loading, addPoster, updatePoster, deletePoster, uploadImage, fetchPosters };
}

// ─── Participant: poster challenge flow ───
// Backend-driven, refresh-safe: each poster gets a 60s slot starting from
// the room's phase_start_time. The current poster index is computed from
// elapsed time rather than from a local setInterval countdown.
const POSTER_SLOT_SECS = 60;

export function useParticipantPosterChallenge(
  teamId: string,
  roomId: string,
  phaseStartTime: number,
  phaseDuration: number,
) {
  const [posters, setPosters] = useState<DbPoster[]>([]);
  const [submissions, setSubmissions] = useState<Map<string, string[]>>(new Map());
  const [now, setNow] = useState(() => Date.now());
  const [scoreSaved, setScoreSaved] = useState(false);

  // 1Hz tick for derived time
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    // Fetch ALL posters from the global "posters" collection.
    // IMPORTANT: do NOT use orderBy('order') here — Firestore orderBy filters
    // out docs that don't have that field, which previously caused only the
    // 2 docs with `order` set to load. We sort client-side instead so every
    // poster is included regardless of which order field it uses.
    getDocs(collection(db, 'posters')).then((snap) => {
      const list: DbPoster[] = snap.docs.map((d, idx) => {
        const data = d.data() as any;
        const order = data.display_order ?? data.order ?? idx;
        return {
          id: d.id,
          room_id: data.room_id ?? roomId,
          name: data.name ?? `Poster ${order}`,
          image_url: data.image_url ?? data.imageUrl ?? null,
          correct_keywords: data.correct_keywords ?? data.keywords ?? [],
          bonus_keywords: data.bonus_keywords ?? data.bonusKeywords ?? [],
          display_order: order,
        };
      });
      list.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
      console.log('[useParticipantPosterChallenge] posters loaded:', list.length, list);
      setPosters(list);
    }).catch(err => console.error('[useParticipantPosterChallenge] failed to load posters:', err));
  }, [roomId]);

  useEffect(() => {
    const q = query(collection(db, 'team_poster_submissions'), where('team_id', '==', teamId));
    getDocs(q).then((snap) => {
      const map = new Map<string, string[]>();
      snap.docs.forEach(d => {
        const data = d.data() as DbPosterSubmission;
        map.set(data.poster_id, data.keywords);
      });
      setSubmissions(map);
    });
  }, [teamId]);

  // Phase 1 uses the GLOBAL posters collection for every team — no team-specific
  // assignment or shuffling. All teams loop through the same posters in the same
  // display order.
  const orderedPosters = posters;

  const totalPosters = orderedPosters.length;
  const started = phaseStartTime > 0 && phaseDuration > 0 && totalPosters > 0;

  // Derive current poster index + per-poster time left from the phase clock
  let currentIndex = 0;
  let timeLeft = POSTER_SLOT_SECS;
  let finished = false;

  if (started) {
    const elapsedSecs = Math.max(0, Math.floor((now - phaseStartTime) / 1000));
    const idx = Math.floor(elapsedSecs / POSTER_SLOT_SECS);
    if (idx >= totalPosters) {
      finished = true;
      currentIndex = totalPosters - 1;
      timeLeft = 0;
    } else {
      currentIndex = idx;
      timeLeft = POSTER_SLOT_SECS - (elapsedSecs % POSTER_SLOT_SECS);
    }
  }

  const currentPoster = orderedPosters[currentIndex] || null;

  const submitKeywords = useCallback(async (posterId: string, keywords: string[]) => {
    const poster = posters.find(p => p.id === posterId);
    if (!poster) return null;

    const result = scoreKeywords(keywords, poster.correct_keywords, poster.bonus_keywords ?? []);

    // 1) Per-poster submission (legacy collection — kept for existing readers)
    const q = query(
      collection(db, 'team_poster_submissions'),
      where('team_id', '==', teamId), where('poster_id', '==', posterId), limit(1),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      await updateDoc(doc(db, 'team_poster_submissions', snap.docs[0].id), {
        keywords, matched_count: result.exactMatches.length + result.fuzzyMatches.length,
      });
    } else {
      await addDoc(collection(db, 'team_poster_submissions'), {
        team_id: teamId, poster_id: posterId, keywords,
        matched_count: result.exactMatches.length + result.fuzzyMatches.length,
        submitted_at: new Date().toISOString(),
      });
    }

    // 2) Structured per-poster answer at game_rooms/{roomId}/submissions/{teamId}/answers/{posterId}
    const answerRef = doc(
      db, 'game_rooms', roomId, 'submissions', teamId, 'answers', posterId,
    );
    const prevAnswerSnap = await getDoc(answerRef);
    const prevScore: number = prevAnswerSnap.exists() ? (prevAnswerSnap.data().score ?? 0) : 0;

    await setDoc(answerRef, {
      keywords,
      exactMatches: result.exactMatches,
      fuzzyMatches: result.fuzzyMatches,
      bonusExact: result.bonusExact,
      bonusFuzzy: result.bonusFuzzy,
      wrongKeywords: result.wrongKeywords,
      score: result.score,
      posterId,
      submittedAt: serverTimestamp(),
    }, { merge: true });

    // 3) Leaderboard accumulation — apply only the delta so re-submits don't double-count.
    //    previousScore defaults to 0 when the answer doc doesn't exist yet.
    const delta = result.score - prevScore;
    console.log('LEADERBOARD DELTA', { posterId, prevScore, newScore: result.score, delta });
    if (delta !== 0 || !prevAnswerSnap.exists()) {
      const teamSnap = await getDoc(doc(db, 'game_teams', teamId));
      const teamName: string = teamSnap.exists()
        ? (teamSnap.data().team_name ?? teamSnap.data().name ?? 'Team')
        : 'Team';
      const leaderboardRef = doc(db, 'game_rooms', roomId, 'leaderboard', teamId);
      await setDoc(leaderboardRef, {
        teamName,
        totalScore: increment(delta),
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }

    setSubmissions(prev => { const next = new Map(prev); next.set(posterId, keywords); return next; });
    return result;
  }, [teamId, roomId, posters]);

  const calculateAndSaveScore = useCallback(async () => {
    const q = query(collection(db, 'team_poster_submissions'), where('team_id', '==', teamId));
    const snap = await getDocs(q);
    if (snap.empty) return;

    let totalCorrect = 0, totalMatched = 0, allFull = true;
    for (const poster of posters) {
      totalCorrect += poster.correct_keywords.length;
      const sub = snap.docs.find(d => d.data().poster_id === poster.id);
      if (sub) {
        const m = matchKeywords(sub.data().keywords, poster.correct_keywords);
        totalMatched += m;
        if (m < 6) allFull = false;
      } else { allFull = false; }
    }

    const score = calculateScore(totalCorrect, totalMatched, allFull);
    await updateDoc(doc(db, 'game_teams', teamId), { kw_pts: score });
  }, [teamId, posters]);

  // Save score once when phase finishes
  useEffect(() => {
    if (finished && !scoreSaved && posters.length > 0) {
      setScoreSaved(true);
      calculateAndSaveScore();
    }
  }, [finished, scoreSaved, posters.length, calculateAndSaveScore]);

  return {
    currentPoster,
    currentIndex,
    totalPosters,
    timeLeft,
    started,
    finished,
    submissions,
    orderedPosters,
    // No-op kept for API compatibility with the old hook signature
    start: () => {},
    submitKeywords,
  };
}

// ─── Organizer: view submissions ───
export function useOrganizerSubmissions(roomId: string | undefined) {
  const [submissions, setSubmissions] = useState<DbPosterSubmission[]>([]);

  useEffect(() => {
    if (!roomId) return;

    async function fetchSubs() {
      const tq = query(collection(db, 'game_teams'), where('room_id', '==', roomId!));
      const tsnap = await getDocs(tq);
      if (tsnap.empty) { setSubmissions([]); return; }
      const teamIds = tsnap.docs.map(d => d.id);

      // Firestore 'in' supports max 30
      const allSubs: DbPosterSubmission[] = [];
      for (let i = 0; i < teamIds.length; i += 30) {
        const batch = teamIds.slice(i, i + 30);
        const sq = query(collection(db, 'team_poster_submissions'), where('team_id', 'in', batch));
        const ssnap = await getDocs(sq);
        ssnap.docs.forEach(d => allSubs.push({ id: d.id, ...d.data() } as DbPosterSubmission));
      }
      setSubmissions(allSubs);
    }

    fetchSubs();
    // No easy realtime for cross-team subs, poll on interval
    const interval = setInterval(fetchSubs, 10000);
    return () => clearInterval(interval);
  }, [roomId]);

  return submissions;
}
