// Phase 1 scoring system with fuzzy matching + bonus keywords.
// Pure functions — no Firebase / no React.

export interface ScoringResult {
  score: number;
  exactMatches: string[];
  fuzzyMatches: { keyword: string; matchedWith: string; similarity: number }[];
  bonusExact: string[];
  bonusFuzzy: { keyword: string; matchedWith: string; similarity: number }[];
  wrongKeywords: string[];
}

const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ');

// Levenshtein distance (iterative, O(n*m) memory-light)
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

export function similarity(a: string, b: string): number {
  const x = norm(a);
  const y = norm(b);
  if (!x.length && !y.length) return 1;
  const maxLen = Math.max(x.length, y.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(x, y) / maxLen;
}

// Phrase-level matching thresholds (full-phrase Levenshtein similarity)
const EXACT_FUZZY_THRESHOLD = 0.9;  // counted as exact match (handles 1-char typos in long phrases)
const FUZZY_THRESHOLD = 0.75;       // counted as close match
const SUGGESTION_THRESHOLD = 0.6;

/** Find the closest correct/bonus keyword for a wrong input. Suggest only — never auto-correct. */
export function suggestFor(
  wrong: string,
  correctKeywords: string[],
  bonusKeywords: string[] = [],
): { word: string; similarity: number } | null {
  const k = norm(wrong);
  if (!k) return null;
  let best: { word: string; similarity: number } | null = null;
  for (const w of [...correctKeywords, ...bonusKeywords]) {
    const sim = similarity(k, w);
    if (sim >= SUGGESTION_THRESHOLD && (!best || sim > best.similarity)) {
      best = { word: norm(w), similarity: sim };
    }
  }
  return best;
}

export function scoreKeywords(
  userKeywords: string[],
  correctKeywords: string[],
  bonusKeywords: string[] = [],
): ScoringResult {
  const result: ScoringResult = {
    score: 0,
    exactMatches: [],
    fuzzyMatches: [],
    bonusExact: [],
    bonusFuzzy: [],
    wrongKeywords: [],
  };

  const correct = correctKeywords.map(norm);
  const bonus = bonusKeywords.map(norm);
  const correctUsed = new Set<number>();
  const bonusUsed = new Set<number>();
  const seenUser = new Set<string>();

  for (const raw of userKeywords) {
    const k = norm(raw);
    if (!k || seenUser.has(k)) continue;
    seenUser.add(k);

    // A. Exact — correct
    const ec = correct.findIndex((c, i) => !correctUsed.has(i) && c === k);
    if (ec !== -1) {
      correctUsed.add(ec);
      result.exactMatches.push(k);
      result.score += 10;
      continue;
    }

    // A. Exact — bonus
    const eb = bonus.findIndex((c, i) => !bonusUsed.has(i) && c === k);
    if (eb !== -1) {
      bonusUsed.add(eb);
      result.bonusExact.push(k);
      result.score += 20;
      continue;
    }

    // B. Fuzzy — best match across both pools (highest similarity wins)
    let best: { type: 'correct' | 'bonus'; index: number; sim: number; word: string } | null = null;
    for (let i = 0; i < correct.length; i++) {
      if (correctUsed.has(i)) continue;
      const sim = similarity(k, correct[i]);
      if (sim >= FUZZY_THRESHOLD && (!best || sim > best.sim)) {
        best = { type: 'correct', index: i, sim, word: correct[i] };
      }
    }
    for (let i = 0; i < bonus.length; i++) {
      if (bonusUsed.has(i)) continue;
      const sim = similarity(k, bonus[i]);
      if (sim >= FUZZY_THRESHOLD && (!best || sim > best.sim)) {
        best = { type: 'bonus', index: i, sim, word: bonus[i] };
      }
    }

    if (best) {
      console.log('FUZZY MATCH', k, best.word, best.sim);
      const isNearExact = best.sim >= EXACT_FUZZY_THRESHOLD;
      if (best.type === 'correct') {
        correctUsed.add(best.index);
        if (isNearExact) {
          result.exactMatches.push(best.word);
          result.score += 10;
        } else {
          result.fuzzyMatches.push({ keyword: k, matchedWith: best.word, similarity: best.sim });
          result.score += 8;
        }
      } else {
        bonusUsed.add(best.index);
        if (isNearExact) {
          result.bonusExact.push(best.word);
          result.score += 20;
        } else {
          result.bonusFuzzy.push({ keyword: k, matchedWith: best.word, similarity: best.sim });
          result.score += 15;
        }
      }
      continue;
    }

    result.wrongKeywords.push(k);
  }

  console.log('SCORING RESULT', result);
  return result;
}
