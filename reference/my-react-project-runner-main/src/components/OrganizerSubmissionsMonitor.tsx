import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useOrganizerPosters, type DbPoster } from '@/hooks/usePosterChallenge';
import type { DbTeam } from '@/hooks/useRoom';

interface AnswerDoc {
  teamId: string;
  posterId: string;
  keywords: string[];
  exactMatches: string[];
  fuzzyMatches: { keyword: string; matchedWith: string; similarity: number }[];
  bonusExact: string[];
  bonusFuzzy: { keyword: string; matchedWith: string; similarity: number }[];
  wrongKeywords: string[];
  score: number;
}

interface Props {
  roomId: string | undefined;
  teams: DbTeam[];
}

/**
 * Real-time monitor of every team's per-poster submission.
 * Subscribes to game_rooms/{roomId}/submissions/{teamId}/answers for each team.
 */
export default function OrganizerSubmissionsMonitor({ roomId, teams }: Props) {
  const { posters: managedPosters } = useOrganizerPosters(roomId);
  const [globalPosters, setGlobalPosters] = useState<DbPoster[]>([]);
  const [answers, setAnswers] = useState<Record<string, AnswerDoc[]>>({}); // teamId → answers

  // Fall back to global posters collection (same source the participant flow uses)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'posters'), (snap) => {
      const list: DbPoster[] = snap.docs.map(d => {
        const data = d.data() as any;
        return {
          id: d.id,
          room_id: data.room_id ?? roomId ?? '',
          name: data.name ?? `Poster ${data.order ?? ''}`.trim(),
          image_url: data.image_url ?? data.imageUrl ?? null,
          correct_keywords: data.correct_keywords ?? data.keywords ?? [],
          bonus_keywords: data.bonus_keywords ?? data.bonusKeywords ?? [],
          display_order: data.display_order ?? data.order ?? 0,
        };
      });
      list.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
      setGlobalPosters(list);
    });
    return unsub;
  }, [roomId]);

  const posters = managedPosters.length > 0 ? managedPosters : globalPosters;

  // One snapshot per team's answers subcollection
  useEffect(() => {
    if (!roomId || teams.length === 0) { setAnswers({}); return; }
    const unsubs = teams.map(t => {
      const q = collection(db, 'game_rooms', roomId, 'submissions', t.id, 'answers');
      return onSnapshot(q, (snap) => {
        const list: AnswerDoc[] = snap.docs.map(d => {
          const data = d.data() as Partial<AnswerDoc>;
          return {
            teamId: t.id,
            posterId: data.posterId ?? d.id,
            keywords: data.keywords ?? [],
            exactMatches: data.exactMatches ?? [],
            fuzzyMatches: data.fuzzyMatches ?? [],
            bonusExact: data.bonusExact ?? [],
            bonusFuzzy: data.bonusFuzzy ?? [],
            wrongKeywords: data.wrongKeywords ?? [],
            score: data.score ?? 0,
          };
        });
        setAnswers(prev => ({ ...prev, [t.id]: list }));
      });
    });
    return () => unsubs.forEach(u => u());
  }, [roomId, teams.map(t => t.id).join(',')]);

  const rows = useMemo(() => {
    return teams.map(t => {
      const list = answers[t.id] ?? [];
      const total = list.reduce((a, x) => a + (x.score ?? 0), 0);
      return { team: t, answers: list, total };
    }).sort((a, b) => b.total - a.total);
  }, [teams, answers]);

  if (!roomId) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>
        Create a room to monitor submissions.
      </div>
    );
  }

  if (teams.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 0', color: 'hsl(var(--fg3))', fontSize: 13 }}>
        No teams joined yet.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {rows.map(({ team, answers: ans, total }) => (
        <div
          key={team.id}
          style={{
            border: '1px solid hsl(var(--line))',
            borderRadius: 8,
            background: 'hsl(var(--surface))',
          }}
        >
          {/* Team header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 18px',
              borderBottom: ans.length > 0 ? '1px solid hsl(var(--line))' : 'none',
            }}
          >
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'hsl(var(--fg))' }}>
                {team.team_name}
              </div>
              <div style={{ fontSize: 11, color: 'hsl(var(--fg3))', letterSpacing: '0.06em', marginTop: 2 }}>
                {ans.length} / {posters.length || '?'} posters submitted
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'hsl(var(--fg))', fontFamily: 'var(--font-mono)' }}>
                {total}
              </div>
              <div style={{ fontSize: 10, color: 'hsl(var(--fg3))', letterSpacing: '0.1em' }}>TOTAL</div>
            </div>
          </div>

          {/* Per-poster cards */}
          {ans.length > 0 && (
            <div style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
              {ans
                .slice()
                .sort((a, b) => {
                  const oa = posters.find(p => p.id === a.posterId)?.display_order ?? 0;
                  const ob = posters.find(p => p.id === b.posterId)?.display_order ?? 0;
                  return oa - ob;
                })
                .map(a => {
                  const poster = posters.find(p => p.id === a.posterId);
                  return (
                    <div
                      key={a.posterId}
                      style={{
                        border: '1px solid hsl(var(--line2))',
                        padding: 10,
                        borderRadius: 6,
                        fontSize: 12,
                        lineHeight: 1.45,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                        <strong style={{ color: 'hsl(var(--fg))' }}>{poster?.name ?? a.posterId}</strong>
                        <span style={{ fontFamily: 'var(--font-mono)', color: 'hsl(var(--fg))', fontWeight: 700 }}>{a.score}</span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                        {a.keywords.map((k, i) => (
                          <span key={i} className="kw-pill-sm">{k}</span>
                        ))}
                      </div>
                      <Stat label="Exact" count={a.exactMatches.length} color="hsl(140 60% 45%)" />
                      <Stat label="Fuzzy" count={a.fuzzyMatches.length} color="hsl(20 90% 55%)" />
                      <Stat label="Bonus" count={a.bonusExact.length + a.bonusFuzzy.length} color="hsl(45 95% 55%)" />
                      <Stat label="Wrong" count={a.wrongKeywords.length} color="hsl(0 70% 55%)" />
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Stat({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'hsl(var(--fg2))' }}>
      <span style={{ color: 'hsl(var(--fg3))', letterSpacing: '0.06em' }}>{label}</span>
      <span style={{ color, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{count}</span>
    </div>
  );
}
