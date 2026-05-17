import { useState, useEffect } from 'react';
import { INIT_TEAMS, QUIZ, POSTERS } from './gameData';

export interface Team {
  id: number;
  name: string;
  roomId: string;
  posterId: number;
  kwPts: number;
  quizPts: number;
  keywords: string[];
  quizAnswers: Record<number, number>;
  phase: string;
  joined: boolean;
}

export interface GameState {
  gamePhase: string;
  phaseTimeLeft: number;
  phaseTotal: number;
  teams: Team[];
  subs: Set<() => void>;
}

export const gs: GameState = {
  gamePhase: 'waiting',
  phaseTimeLeft: 0,
  phaseTotal: 0,
  teams: JSON.parse(JSON.stringify(INIT_TEAMS)),
  subs: new Set(),
};

export function setGs(fn: (s: GameState) => void) {
  fn(gs);
  gs.subs.forEach(f => f());
}

export function useGs(): GameState {
  const [, r] = useState(0);
  useEffect(() => {
    const f = () => r(n => n + 1);
    gs.subs.add(f);
    return () => { gs.subs.delete(f); };
  }, []);
  return gs;
}

export let timerRef: ReturnType<typeof setInterval> | null = null;

export function startTimer(secs: number, _onEnd?: () => void) {
  if (timerRef) clearInterval(timerRef);
  setGs(s => { s.phaseTimeLeft = secs; s.phaseTotal = secs; });
  timerRef = setInterval(() => {
    setGs(s => {
      if (s.phaseTimeLeft <= 1) {
        // Timer reached 0: stop the local countdown ONLY.
        // Do NOT auto-advance phases, do NOT reset phase/total values,
        // and do NOT write anything to Firestore. Phase changes happen
        // exclusively when the organizer clicks "Next Phase".
        if (timerRef) clearInterval(timerRef);
        timerRef = null;
        s.phaseTimeLeft = 0;
        // eslint-disable-next-line no-console
        console.log("TIMER ENDED — NO FIREBASE RESET");
      } else {
        s.phaseTimeLeft--;
      }
    });
  }, 1000);
}

export function advance(from: string) {
  if (from === 'waiting') {
    setGs(s => { s.gamePhase = 'phase1'; s.teams.forEach(t => t.phase = 'phase1'); });
    startTimer(480, () => advance('phase1'));
  } else if (from === 'phase1') {
    setGs(s => { s.gamePhase = 'phase2'; s.teams.forEach(t => t.phase = 'phase2'); });
    startTimer(60, () => advance('phase2'));
  } else if (from === 'phase2') {
    setGs(s => { s.gamePhase = 'phase3'; s.teams.forEach(t => t.phase = 'phase3'); });
    startTimer(180, () => advance('phase3'));
  } else if (from === 'phase3') {
    setGs(s => {
      s.gamePhase = 'results';
      s.teams.forEach(t => {
        let q = 0;
        QUIZ.forEach((qu, i) => { if (t.quizAnswers[i] === qu.correct) q += 10; });
        t.quizPts = q;
        t.phase = 'results';
      });
    });
  }
}

export function scoreKw(teamId: number, kws: string[]) {
  setGs(s => {
    const t = s.teams.find(t => t.id === teamId);
    if (!t) return;
    const poster = POSTERS.find((p) => p.id === t.posterId);
    if (!poster) return;
    t.keywords = kws;
    let pts = 0;
    kws.forEach(kw => {
      const k = kw.toLowerCase().trim();
      if (poster.keywords.some((pk: string) => pk.toLowerCase() === k || pk.toLowerCase().includes(k) || k.includes(pk.toLowerCase()))) pts += 10;
    });
    t.kwPts = pts;
  });
}
