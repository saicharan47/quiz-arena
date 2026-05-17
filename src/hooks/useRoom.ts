import { useState, useEffect, useCallback } from 'react';
import { db } from '@/lib/firebase';
import {
  collection, doc, setDoc, updateDoc, getDocs, onSnapshot,
  query, where, limit, serverTimestamp
} from 'firebase/firestore';
import { createRoomCodeFromId, getFirebaseRoomError, withFirebaseTimeout } from '@/lib/roomUtils';

export interface DbRoom {
  id: string;
  room_code: string;
  status: string;
  game_phase: string;
  /** Legacy — no longer used for countdown. Kept for back-compat. */
  phase_time_left: number;
  /** Legacy — superseded by phase_duration. Kept for back-compat. */
  phase_total: number;
  /** Epoch ms when the current phase started. 0 / null if not started. */
  phase_start_time: number;
  /** Phase length in seconds. */
  phase_duration: number;
  blackout_poster_url?: string | null;
}

export interface DbTeam {
  id: string;
  room_id: string;
  team_name: string;
  poster_id: number;
  kw_pts: number;
  quiz_pts: number;
  keywords: string[];
  quiz_answers: Record<number, number>;
  joined_at: string;
}

function docToRoom(id: string, data: any): DbRoom {
  return {
    id,
    room_code: data.room_code,
    status: data.status,
    game_phase: data.game_phase,
    phase_time_left: data.phase_time_left ?? 0,
    phase_total: data.phase_total ?? 0,
    phase_start_time: data.phase_start_time ?? 0,
    phase_duration: data.phase_duration ?? 0,
    blackout_poster_url: data.blackout_poster_url ?? null,
  };
}

function docToTeam(id: string, data: any): DbTeam {
  return { id, room_id: data.room_id, team_name: data.team_name, poster_id: data.poster_id ?? 1, kw_pts: data.kw_pts ?? 0, quiz_pts: data.quiz_pts ?? 0, keywords: data.keywords ?? [], quiz_answers: data.quiz_answers ?? {}, joined_at: data.joined_at ?? '' };
}

export function useOrganizerRoom() {
  const [room, setRoom] = useState<DbRoom | null>(null);
  const [teams, setTeams] = useState<DbTeam[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Subscribe to teams
  useEffect(() => {
    if (!room) { setTeams([]); return; }
    const q = query(collection(db, 'game_teams'), where('room_id', '==', room.id));
    const unsub = onSnapshot(q, (snap) => {
      setTeams(snap.docs.map(d => docToTeam(d.id, d.data())));
    });
    return unsub;
  }, [room?.id]);

  // Check for existing active room (no orderBy to avoid composite index requirement)
  useEffect(() => {
    const q = query(collection(db, 'game_rooms'), where('status', '==', 'active'));
    withFirebaseTimeout(getDocs(q)).then((snap) => {
      if (!snap.empty) {
        // Pick the most recently created among actives
        const docs = snap.docs.slice().sort((a, b) => {
          const ta = a.data().created_at?.toMillis?.() ?? 0;
          const tb = b.data().created_at?.toMillis?.() ?? 0;
          return tb - ta;
        });
        const d = docs[0];
        setRoom(docToRoom(d.id, d.data()));
      }
    }).catch((err) => {
      console.error('[useOrganizerRoom] failed to load existing room:', err);
      setError(getFirebaseRoomError(err));
    });
  }, []);

  // Subscribe to room changes
  useEffect(() => {
    if (!room) return;
    const unsub = onSnapshot(doc(db, 'game_rooms', room.id), (snap) => {
      if (snap.exists()) setRoom(docToRoom(snap.id, snap.data()));
    });
    return unsub;
  }, [room?.id]);

  const generateRoom = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const roomRef = doc(collection(db, 'game_rooms'));
      const code = createRoomCodeFromId(roomRef.id);

      await withFirebaseTimeout(setDoc(roomRef, {
        room_code: code,
        status: 'active',
        game_phase: 'waiting',
        phase_time_left: 0,
        phase_total: 0,
        phase_start_time: 0,
        phase_duration: 0,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
        blackout_poster_url: null,
      }));

      if (room) {
        try {
          await withFirebaseTimeout(updateDoc(doc(db, 'game_rooms', room.id), { status: 'ended', updated_at: serverTimestamp() }));
        } catch (e) {
          console.warn('[useOrganizerRoom] could not end previous room:', e);
        }
      }

      const newRoom: DbRoom = { id: roomRef.id, room_code: code, status: 'active', game_phase: 'waiting', phase_time_left: 0, phase_total: 0, phase_start_time: 0, phase_duration: 0 };
      setRoom(newRoom);
      setTeams([]);
      return { data: newRoom, error: null };
    } catch (err: any) {
      console.error('[useOrganizerRoom] generateRoom failed:', err);
      const message = getFirebaseRoomError(err);
      setError(message);
      return { data: null, error: message };
    } finally {
      setLoading(false);
    }
  }, [room]);

  const endRoom = useCallback(async () => {
    if (!room) return;
    await withFirebaseTimeout(updateDoc(doc(db, 'game_rooms', room.id), { status: 'ended', updated_at: serverTimestamp() }));
    setRoom(null);
    setTeams([]);
  }, [room]);

  /**
   * Set the current phase. If `durationSecs > 0`, also stamps phase_start_time = Date.now()
   * so all clients can compute remaining time consistently. Pass 0 to clear the timer.
   */
  const updateRoomPhase = useCallback(async (phase: string, durationSecs: number) => {
    if (!room) return;
    const startTime = durationSecs > 0 ? Date.now() : 0;
    await withFirebaseTimeout(updateDoc(doc(db, 'game_rooms', room.id), {
      game_phase: phase,
      phase_start_time: startTime,
      phase_duration: durationSecs,
      // legacy fields kept in sync for any old readers
      phase_time_left: durationSecs,
      phase_total: durationSecs,
      updated_at: serverTimestamp(),
    }));
    setRoom(prev => prev ? { ...prev, game_phase: phase, phase_start_time: startTime, phase_duration: durationSecs, phase_time_left: durationSecs, phase_total: durationSecs } : null);
  }, [room]);

  /**
   * End the current phase immediately by back-dating phase_start_time so all
   * clients converge to remaining=0. Keeps game_phase + phase_duration intact.
   */
  const endCurrentPhase = useCallback(async () => {
    if (!room || !room.phase_duration) return;
    const backdated = Date.now() - room.phase_duration * 1000;
    await withFirebaseTimeout(updateDoc(doc(db, 'game_rooms', room.id), {
      phase_start_time: backdated,
      phase_time_left: 0,
      updated_at: serverTimestamp(),
    }));
    setRoom(prev => prev ? { ...prev, phase_start_time: backdated, phase_time_left: 0 } : null);
  }, [room]);

  /**
   * Skip one poster slot (default 60s) by shifting phase_start_time backwards.
   * All clients re-derive currentIndex from the phase clock.
   */
  const skipPosterSlot = useCallback(async (slotSecs: number = 60) => {
    if (!room || !room.phase_start_time) return;
    const newStart = room.phase_start_time - slotSecs * 1000;
    await withFirebaseTimeout(updateDoc(doc(db, 'game_rooms', room.id), {
      phase_start_time: newStart,
      updated_at: serverTimestamp(),
    }));
    setRoom(prev => prev ? { ...prev, phase_start_time: newStart } : null);
  }, [room]);

  return { room, teams, loading, error, generateRoom, endRoom, updateRoomPhase, endCurrentPhase, skipPosterSlot };
}

export function useParticipantRoom() {
  const [room, setRoom] = useState<DbRoom | null>(null);
  const [myTeam, setMyTeam] = useState<DbTeam | null>(null);
  const [allTeams, setAllTeams] = useState<DbTeam[]>([]);

  useEffect(() => {
    if (!room) return;
    const unsub = onSnapshot(doc(db, 'game_rooms', room.id), (snap) => {
      if (snap.exists()) setRoom(docToRoom(snap.id, snap.data()));
    });
    return unsub;
  }, [room?.id]);

  useEffect(() => {
    if (!room) return;
    const q = query(collection(db, 'game_teams'), where('room_id', '==', room.id));
    const unsub = onSnapshot(q, (snap) => {
      const teams = snap.docs.map(d => docToTeam(d.id, d.data()));
      setAllTeams(teams);
      if (myTeam) {
        const updated = teams.find(t => t.id === myTeam.id);
        if (updated) setMyTeam(updated);
      }
    });
    return unsub;
  }, [room?.id, myTeam?.id]);

  const joinRoom = async (roomCode: string, teamName: string): Promise<{ error?: string }> => {
    const trimmedCode = roomCode.trim().toUpperCase();
    const trimmedName = teamName.trim();
    if (!trimmedCode || !trimmedName) return { error: 'Please enter room code and team name' };
    if (trimmedName.length > 50) return { error: 'Team name too long (max 50 chars)' };

    const q = query(collection(db, 'game_rooms'), where('room_code', '==', trimmedCode), where('status', '==', 'active'), limit(1));
    const snap = await withFirebaseTimeout(getDocs(q));
    if (snap.empty) return { error: 'Invalid room code or room has ended' };
    const foundRoom = docToRoom(snap.docs[0].id, snap.docs[0].data());

    // Check duplicate team name
    const tq = query(collection(db, 'game_teams'), where('room_id', '==', foundRoom.id));
    const tsnap = await withFirebaseTimeout(getDocs(tq));
    const existingTeams = tsnap.docs.map(d => d.data());
    if (existingTeams.some(t => t.team_name.toLowerCase() === trimmedName.toLowerCase())) return { error: 'Team name already taken in this room' };
    if (existingTeams.length >= 25) return { error: 'Room is full (max 25 teams)' };

    const posterId = Math.floor(Math.random() * 10) + 1;
    const teamRef = doc(collection(db, 'game_teams'));
    await withFirebaseTimeout(setDoc(teamRef, {
      room_id: foundRoom.id, team_name: trimmedName, poster_id: posterId,
      kw_pts: 0, quiz_pts: 0, keywords: [], quiz_answers: {}, joined_at: new Date().toISOString(),
    }));

    setRoom(foundRoom);
    setMyTeam(docToTeam(teamRef.id, { room_id: foundRoom.id, team_name: trimmedName, poster_id: posterId, kw_pts: 0, quiz_pts: 0, keywords: [], quiz_answers: {}, joined_at: new Date().toISOString() }));
    setAllTeams([...existingTeams.map((d, i) => docToTeam(tsnap.docs[i].id, d)), docToTeam(teamRef.id, { room_id: foundRoom.id, team_name: trimmedName, poster_id: posterId })]);
    return {};
  };

  const submitKeywords = async (keywords: string[]) => {
    if (!myTeam) return;
    await updateDoc(doc(db, 'game_teams', myTeam.id), { keywords });
  };

  const submitScore = async (kwPts: number) => {
    if (!myTeam) return;
    await updateDoc(doc(db, 'game_teams', myTeam.id), { kw_pts: kwPts });
  };

  const submitQuizAnswers = async (answers: Record<number, number>, quizPts: number) => {
    if (!myTeam) return;
    await updateDoc(doc(db, 'game_teams', myTeam.id), { quiz_answers: answers, quiz_pts: quizPts });
  };

  return { room, myTeam, allTeams, joinRoom, submitKeywords, submitScore, submitQuizAnswers };
}

export function useLeaderboardRoom() {
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState<DbRoom | null>(null);
  const [teams, setTeams] = useState<DbTeam[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!room) return;
    const unsub = onSnapshot(doc(db, 'game_rooms', room.id), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status === 'ended') { setRoom(null); setTeams([]); }
      else setRoom(docToRoom(snap.id, data));
    });
    return unsub;
  }, [room?.id]);

  useEffect(() => {
    if (!room) return;
    const q = query(collection(db, 'game_teams'), where('room_id', '==', room.id));
    const unsub = onSnapshot(q, (snap) => {
      setTeams(snap.docs.map(d => docToTeam(d.id, d.data())));
    });
    return unsub;
  }, [room?.id]);

  const joinAsViewer = async (code: string) => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) { setError('Enter a room code'); return; }
    const q = query(collection(db, 'game_rooms'), where('room_code', '==', trimmed), where('status', '==', 'active'), limit(1));
    try {
      const snap = await withFirebaseTimeout(getDocs(q));
      if (snap.empty) { setError('Invalid room code or room ended'); return; }
      setRoom(docToRoom(snap.docs[0].id, snap.docs[0].data()));
      setError('');
    } catch (err) {
      setError(getFirebaseRoomError(err));
    }
  };

  return { roomCode, setRoomCode, room, teams, error, joinAsViewer };
}
