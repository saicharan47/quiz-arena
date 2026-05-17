import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, DoorOpen, Hourglass, Timer } from "lucide-react";
import { getSortedPlayers } from "@/lib/quizRoomService";
import type { QuizRoom } from "@/types/quiz";

interface PlayerRoomViewProps {
  room: QuizRoom;
  currentUserId: string;
  onLeave: () => void;
  onSubmitAnswer: (answer: number) => Promise<void>;
}

function getRemainingSeconds(room: QuizRoom) {
  if (room.status !== "question" || !room.questionStartedAt || !room.questionDurationSec) {
    return 0;
  }

  const endsAt = room.questionStartedAt + room.questionDurationSec * 1000;
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

export default function PlayerRoomView({
  room,
  currentUserId,
  onLeave,
  onSubmitAnswer,
}: PlayerRoomViewProps) {
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(getRemainingSeconds(room));
  const currentPlayer = room.players[currentUserId];
  const standings = useMemo(() => getSortedPlayers(room), [room]);
  const currentQuestion = room.questions[room.currentQuestionIndex];

  useEffect(() => {
    setRemainingSeconds(getRemainingSeconds(room));

    if (room.status !== "question") {
      return;
    }

    const interval = window.setInterval(() => {
      setRemainingSeconds(getRemainingSeconds(room));
    }, 250);

    return () => window.clearInterval(interval);
  }, [room]);

  async function handleSubmitAnswer(answer: number) {
    setBusy(true);
    setErrorMessage(null);
    try {
      await onSubmitAnswer(answer);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not submit your answer.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!currentPlayer) {
    return (
      <div className="relative z-[2] flex min-h-screen items-center justify-center px-6">
        <div className="glass-panel max-w-xl space-y-4 px-8 py-10 text-center">
          <p className="t-label">Room sync</p>
          <h1 className="t-display text-4xl text-black/90">Player not found</h1>
          <p className="text-sm text-black/55 md:text-base">
            Your player record was not found in this room. Rejoin with the room
            code to continue.
          </p>
          <button type="button" className="btn-ghost mx-auto" onClick={onLeave}>
            <DoorOpen size={14} />
            Return home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-[2] min-h-screen px-5 py-6 md:px-8 md:py-8">
      <div className="mx-auto max-w-[1120px] space-y-6">
        <section className="glass-panel p-6 md:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <div className="status-pill">PLAYER VIEW</div>
                <div className="status-pill muted">{room.status}</div>
              </div>
              <h1 className="t-display text-4xl text-black/90 md:text-5xl">
                {room.title}
              </h1>
              <p className="mt-3 text-sm text-black/55 md:text-base">
                Room code <span className="font-medium text-black/80">{room.code}</span>{" "}
                · playing as{" "}
                <span className="font-medium text-black/80">
                  {currentPlayer.username}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="rounded-[24px] border border-black/8 bg-white/35 px-5 py-4 text-center">
                <div className="text-2xl font-medium text-black/90">
                  {currentPlayer.score}
                </div>
                <div className="text-xs uppercase tracking-[0.25em] text-black/35">
                  Score
                </div>
              </div>
              <button type="button" className="btn-ghost" onClick={onLeave}>
                <DoorOpen size={14} />
                Leave room
              </button>
            </div>
          </div>
        </section>

        <AnimatePresence mode="wait">
          {room.status === "lobby" && (
            <motion.section
              key="lobby"
              className="glass-panel p-6 md:p-8"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-6">
                  <div className="pulse-ring">
                    <div className="pulse-dot" />
                    <div className="pulse-text">Waiting for host launch</div>
                  </div>
                  <div>
                    <p className="t-label mb-2">Lobby</p>
                    <h2 className="t-display text-4xl text-black/90 md:text-5xl">
                      Hold steady for the first round
                    </h2>
                    <p className="mt-4 max-w-2xl text-sm text-black/55 md:text-base">
                      Players are syncing into the room. When the host starts,
                      your question card and timer will update instantly.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {standings.map((player, index) => (
                    <div
                      key={player.uid}
                      className="flex items-center justify-between rounded-[22px] border border-black/8 bg-white/35 px-4 py-3"
                    >
                      <div>
                        <div className="text-xs uppercase tracking-[0.24em] text-black/35">
                          Player {index + 1}
                        </div>
                        <div className="font-medium text-black/85">
                          {player.username}
                        </div>
                      </div>
                      <div className="text-xs uppercase tracking-[0.24em] text-black/35">
                        {room.players[player.uid]?.isConnected ? "Ready" : "Away"}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.section>
          )}

          {room.status === "question" && currentQuestion && (
            <motion.section
              key={`question-${currentQuestion.id}`}
              className="glass-panel p-6 md:p-8"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-black/8 pb-5">
                <div>
                  <p className="t-label mb-2">
                    Question {room.currentQuestionIndex + 1} of {room.questions.length}
                  </p>
                  <h2 className="t-heading max-w-3xl text-2xl text-black/90 md:text-4xl">
                    {currentQuestion.prompt}
                  </h2>
                </div>

                <div className="rounded-[26px] border border-black/10 bg-white/40 px-5 py-4 text-center">
                  <div className="flex items-center justify-center gap-2 text-black/45">
                    <Timer size={16} />
                    <span className="t-label">Timer</span>
                  </div>
                  <div className="mt-2 text-3xl font-medium text-black/90">
                    {remainingSeconds}s
                  </div>
                </div>
              </div>

              <div className="grid gap-4">
                {currentQuestion.options.map((option, optionIndex) => {
                  const isLocked = currentPlayer.hasAnswered || remainingSeconds === 0;
                  const isSelected = currentPlayer.answer === optionIndex;

                  return (
                    <button
                      key={`${currentQuestion.id}-${optionIndex}`}
                      type="button"
                      className={`answer-card ${isSelected ? "selected" : ""}`}
                      disabled={busy || isLocked}
                      onClick={() => handleSubmitAnswer(optionIndex)}
                    >
                      <div className="answer-badge">0{optionIndex + 1}</div>
                      <div className="answer-copy">{option}</div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 rounded-[22px] border border-black/8 bg-white/35 px-5 py-4 text-sm text-black/55">
                {currentPlayer.hasAnswered ? (
                  <div className="flex items-center gap-2 text-black/75">
                    <Hourglass size={16} />
                    Your answer is locked. Waiting for the leaderboard reveal.
                  </div>
                ) : remainingSeconds === 0 ? (
                  <div className="flex items-center gap-2 text-black/75">
                    <Hourglass size={16} />
                    Time is up. Hold on while the host resolves the round.
                  </div>
                ) : (
                  "Tap one option to lock your answer. Faster correct answers earn bonus points."
                )}
                {errorMessage && <p className="form-error mt-3">{errorMessage}</p>}
              </div>
            </motion.section>
          )}

          {room.status === "leaderboard" && room.lastRound && (
            <motion.section
              key={`leaderboard-${room.lastRound.questionId}`}
              className="glass-panel p-6 md:p-8"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <div className="mb-8 flex flex-col gap-4 border-b border-black/8 pb-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="t-label mb-2">Round leaderboard</p>
                  <h2 className="t-display text-4xl text-black/90 md:text-5xl">
                    Correct answer:
                    <br />
                    {room.lastRound.correctOptionText}
                  </h2>
                </div>
                <div className="rounded-[26px] border border-black/10 bg-white/40 px-5 py-4 text-sm text-black/60">
                  {room.lastRound.correctCount} correct · {room.lastRound.answeredCount} answered
                </div>
              </div>

              <div className="space-y-3">
                {room.lastRound.standings.map((entry, index) => (
                  <div
                    key={entry.uid}
                    className={`leaderboard-row ${
                      entry.uid === currentUserId ? "current" : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="leaderboard-rank">#{index + 1}</div>
                      <div>
                        <div className="font-medium text-black/85">
                          {entry.username}
                        </div>
                        <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                          {entry.lastResult === "correct"
                            ? `Correct · +${entry.lastAwardedPoints}`
                            : "Missed this round"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-medium text-black/85">
                        {entry.score}
                      </div>
                      <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                        total score
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>
          )}

          {room.status === "finished" && (
            <motion.section
              key="finished"
              className="glass-panel p-6 md:p-8"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <div className="text-center">
                <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-black/10 bg-white/45">
                  <Crown size={34} className="text-black/75" />
                </div>
                <p className="t-label mb-3">Final winner</p>
                <h2 className="t-display text-4xl text-black/90 md:text-6xl">
                  {standings[0]?.username ?? "No winner"}
                </h2>
                <p className="mt-3 text-sm text-black/55 md:text-base">
                  The quiz is complete. Final score: {standings[0]?.score ?? 0}
                </p>
              </div>

              <div className="mt-8 space-y-3">
                {standings.map((entry, index) => (
                  <div
                    key={entry.uid}
                    className={`leaderboard-row ${
                      index === 0 ? "winner" : entry.uid === currentUserId ? "current" : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="leaderboard-rank">#{index + 1}</div>
                      <div className="font-medium text-black/85">{entry.username}</div>
                    </div>
                    <div className="text-xl font-medium text-black/85">
                      {entry.score}
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
