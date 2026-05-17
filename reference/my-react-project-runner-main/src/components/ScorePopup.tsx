import { useEffect, useMemo, useState } from 'react';
import { suggestFor, type ScoringResult } from '@/lib/scoring';

interface Props {
  result: ScoringResult | null;
  correctKeywords?: string[];
  bonusKeywords?: string[];
  onClose: () => void;
  durationMs?: number;
}

export default function ScorePopup({ result, correctKeywords = [], bonusKeywords = [], onClose, durationMs = 2500 }: Props) {
  const [visible, setVisible] = useState(false);

  const suggestions = useMemo(() => {
    if (!result) return [];
    return result.wrongKeywords
      .map(w => ({ wrong: w, suggestion: suggestFor(w, correctKeywords, bonusKeywords) }))
      .filter(s => s.suggestion !== null) as { wrong: string; suggestion: { word: string; similarity: number } }[];
  }, [result, correctKeywords, bonusKeywords]);

  useEffect(() => {
    if (!result) return;
    setVisible(true);
    const totalMs = suggestions.length > 0 ? Math.max(durationMs, 4000) : durationMs;
    const closeTimer = setTimeout(() => setVisible(false), totalMs - 250);
    const unmountTimer = setTimeout(onClose, totalMs);
    return () => { clearTimeout(closeTimer); clearTimeout(unmountTimer); };
  }, [result, durationMs, onClose, suggestions.length]);

  if (!result) return null;

  const exact = result.exactMatches.length;
  const fuzzy = result.fuzzyMatches.length;
  const bonusCount = result.bonusExact.length + result.bonusFuzzy.length;
  const correctTotal = exact + fuzzy;

  let title = '';
  let emoji = '';
  let tone: 'bonus' | 'mix' | 'ok' | 'none' = 'none';

  if (bonusCount > 0) {
    emoji = '🎉';
    title = `HOORAY! ${bonusCount} BONUS KEYWORD${bonusCount > 1 ? 'S' : ''}!`;
    tone = 'bonus';
  } else if (exact > 0 && fuzzy > 0) {
    emoji = '🔥';
    title = `${exact} Exact + ${fuzzy} Close Match${fuzzy > 1 ? 'es' : ''}!`;
    tone = 'mix';
  } else if (correctTotal > 0) {
    emoji = '✅';
    title = `${correctTotal} correct keyword${correctTotal > 1 ? 's' : ''}!`;
    tone = 'ok';
  } else {
    emoji = '❌';
    title = 'No correct keywords';
    tone = 'none';
  }

  const accent =
    tone === 'bonus' ? 'hsl(45 95% 55%)' :
    tone === 'mix'   ? 'hsl(20 90% 55%)' :
    tone === 'ok'    ? 'hsl(140 60% 45%)' :
                       'hsl(0 70% 55%)';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 1000,
      }}
      aria-live="polite"
    >
      <div
        className={visible ? 'animate-scale-in' : 'animate-scale-out'}
        style={{
          padding: '24px 36px',
          background: 'hsl(var(--surface) / 0.96)',
          border: `2px solid ${accent}`,
          boxShadow: `0 20px 60px -10px ${accent}`,
          borderRadius: 12,
          textAlign: 'center',
          minWidth: 320,
          maxWidth: '80vw',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div style={{ fontSize: 48, lineHeight: 1, marginBottom: 8 }}>{emoji}</div>
        <div
          style={{
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: '0.04em',
            color: 'hsl(var(--fg))',
            textTransform: 'uppercase',
          }}
        >
          {title}
        </div>
        {fuzzy > 0 && (
          <div
            style={{
              marginTop: 10,
              fontSize: 12,
              fontWeight: 500,
              letterSpacing: '0.06em',
              color: 'hsl(var(--fg2))',
              fontStyle: 'italic',
            }}
          >
            Typos were accepted
          </div>
        )}
        {suggestions.length > 0 && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid hsl(var(--line))',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              textAlign: 'left',
            }}
          >
            {suggestions.map(({ wrong, suggestion }) => (
              <div
                key={wrong}
                style={{ fontSize: 12, color: 'hsl(var(--fg2))', lineHeight: 1.5 }}
              >
                <span style={{ opacity: 0.7 }}>"{wrong}" → </span>
                <span style={{ fontWeight: 600, color: 'hsl(var(--fg))' }}>
                  Did you mean: '{suggestion.word}'?
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
