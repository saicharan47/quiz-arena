import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface LeaderboardEntry {
  teamId: string;
  teamName: string;
  totalScore: number;
}

/**
 * Subscribe in real-time to game_rooms/{roomId}/leaderboard.
 * Returns entries sorted by totalScore DESC (also sorted client-side as a safety net).
 */
export function useLeaderboard(roomId: string | undefined): LeaderboardEntry[] {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    if (!roomId) { setEntries([]); return; }
    const q = query(
      collection(db, 'game_rooms', roomId, 'leaderboard'),
      orderBy('totalScore', 'desc'),
    );
    const unsub = onSnapshot(q, (snap) => {
      const list: LeaderboardEntry[] = snap.docs.map(d => {
        const data = d.data() as { teamName?: string; totalScore?: number };
        return {
          teamId: d.id,
          teamName: data.teamName ?? 'Team',
          totalScore: data.totalScore ?? 0,
        };
      });
      list.sort((a, b) => b.totalScore - a.totalScore);
      console.log('LEADERBOARD UPDATE', list);
      setEntries(list);
    }, (err) => {
      console.error('[useLeaderboard] snapshot error:', err);
    });
    return unsub;
  }, [roomId]);

  return entries;
}
