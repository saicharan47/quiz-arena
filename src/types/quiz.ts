export type RoomStatus = "lobby" | "question" | "leaderboard" | "finished";

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctAnswer: number;
  durationSec: number;
}

export interface QuizPlayer {
  uid: string;
  username: string;
  score: number;
  joinedAt: number;
  lastActiveAt: number;
  isConnected: boolean;
  answer: number | null;
  answeredAt: number | null;
  hasAnswered: boolean;
  lastAwardedPoints: number;
  lastResult: "pending" | "correct" | "incorrect";
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  score: number;
  lastAwardedPoints: number;
  lastResult: QuizPlayer["lastResult"];
}

export interface QuizRoundSummary {
  questionId: string;
  questionText: string;
  correctAnswer: number;
  correctOptionText: string;
  answeredCount: number;
  correctCount: number;
  resolvedAt: number;
  standings: LeaderboardEntry[];
}

export interface QuizRoom {
  code: string;
  title: string;
  hostUid: string;
  status: RoomStatus;
  createdAt: number;
  updatedAt: number;
  lastActivityAt: number;
  expiresAt: number;
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  questionDurationSec: number | null;
  lastScoredQuestionIndex: number;
  winnerUid: string | null;
  players: Record<string, QuizPlayer>;
  questions: QuizQuestion[];
  lastRound: QuizRoundSummary | null;
}

export interface QuizTemplate {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  questions: QuizQuestion[];
}

export interface LocalSession {
  role: "host" | "player";
  roomCode: string;
  username?: string;
}
