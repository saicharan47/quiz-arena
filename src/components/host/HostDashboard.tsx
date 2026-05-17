import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  Crown,
  DoorOpen,
  Play,
  Rocket,
  Save,
  Sparkles,
  Users,
} from "lucide-react";
import QuestionEditor from "@/components/host/QuestionEditor";
import TemplateLibrary from "@/components/host/TemplateLibrary";
import { getSortedPlayers } from "@/lib/quizRoomService";
import type { QuizQuestion, QuizRoom, QuizTemplate } from "@/types/quiz";

interface HostDashboardProps {
  room: QuizRoom;
  currentUserId: string;
  templates: QuizTemplate[];
  onLeave: () => void;
  onSaveRoom: (title: string, questions: QuizQuestion[]) => Promise<void>;
  onSaveTemplate: (
    name: string,
    description: string,
    questions: QuizQuestion[],
  ) => Promise<void>;
  onApplyTemplate: (templateId: string) => Promise<void>;
  onStartQuiz: () => Promise<void>;
  onRevealLeaderboard: () => Promise<void>;
  onAdvanceQuiz: () => Promise<void>;
}

function getRemainingSeconds(room: QuizRoom) {
  if (room.status !== "question" || !room.questionStartedAt || !room.questionDurationSec) {
    return 0;
  }

  const endsAt = room.questionStartedAt + room.questionDurationSec * 1000;
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

export default function HostDashboard({
  room,
  currentUserId,
  templates,
  onLeave,
  onSaveRoom,
  onSaveTemplate,
  onApplyTemplate,
  onStartQuiz,
  onRevealLeaderboard,
  onAdvanceQuiz,
}: HostDashboardProps) {
  const [draftTitle, setDraftTitle] = useState(room.title);
  const [draftQuestions, setDraftQuestions] = useState(room.questions);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(getRemainingSeconds(room));
  const autoRevealKey = useRef<string | null>(null);

  const sortedPlayers = useMemo(() => getSortedPlayers(room), [room]);
  const answeredCount = useMemo(
    () => Object.values(room.players).filter((player) => player.hasAnswered).length,
    [room.players],
  );
  const currentQuestion = room.questions[room.currentQuestionIndex];

  useEffect(() => {
    setDraftTitle(room.title);
    setDraftQuestions(room.questions);
  }, [room.title, room.questions]);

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

  useEffect(() => {
    if (room.status !== "question") {
      autoRevealKey.current = null;
      return;
    }

    const key = `${room.code}-${room.currentQuestionIndex}`;
    if (remainingSeconds > 0 || autoRevealKey.current === key) {
      return;
    }

    autoRevealKey.current = key;
    void safeAction("Revealing leaderboard...", onRevealLeaderboard);
  }, [remainingSeconds, room, onRevealLeaderboard]);

  async function safeAction(
    busyLabel: string,
    action: () => Promise<void>,
    successLabel?: string,
  ) {
    setBusyAction(busyLabel);
    setErrorMessage(null);
    setFeedback(null);

    try {
      await action();
      if (successLabel) {
        setFeedback(successLabel);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setErrorMessage("Clipboard access was blocked. Copy the code manually.");
    }
  }

  async function handleSaveRoom() {
    await safeAction(
      "Saving room...",
      () => onSaveRoom(draftTitle, draftQuestions),
      "Room changes saved.",
    );
  }

  async function handleSaveTemplate() {
    await safeAction(
      "Saving template...",
      () => onSaveTemplate(templateName, templateDescription, draftQuestions),
      "Template saved to Firestore.",
    );
    setTemplateName("");
    setTemplateDescription("");
  }

  const stageLabel =
    room.status === "lobby"
      ? "Lobby"
      : room.status === "question"
        ? `Question ${room.currentQuestionIndex + 1}`
        : room.status === "leaderboard"
          ? "Leaderboard"
          : "Finished";

  return (
    <motion.div
      className="relative z-[2] min-h-screen px-5 py-6 md:px-8 md:py-8"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
    >
      <div className="mx-auto max-w-[1320px] space-y-6">
        <section className="glass-panel overflow-hidden p-6 md:p-8">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="status-pill">HOST DASHBOARD</div>
                <div className="status-pill muted">{stageLabel}</div>
              </div>
              <div>
                <p className="t-label mb-2">Current room</p>
                <h1 className="t-display text-4xl text-black/90 md:text-5xl">
                  {room.title}
                </h1>
                <p className="mt-3 max-w-2xl text-sm text-black/55 md:text-base">
                  Manage the quiz set, watch players join live, and orchestrate
                  each round from this single screen.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:min-w-[440px]">
              <div className="rounded-[28px] border border-black/10 bg-white/40 p-5">
                <p className="t-label mb-3">Room code</p>
                <div className="flex items-center justify-between gap-4">
                  <span className="t-heading text-3xl tracking-[0.25em] text-black/90">
                    {room.code}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={handleCopyCode}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div className="rounded-[28px] border border-black/10 bg-white/40 p-5">
                <p className="t-label mb-3">Live room pulse</p>
                <div className="grid grid-cols-2 gap-3 text-sm text-black/55">
                  <div>
                    <div className="text-2xl font-medium text-black/85">
                      {sortedPlayers.length}
                    </div>
                    <div>Players</div>
                  </div>
                  <div>
                    <div className="text-2xl font-medium text-black/85">
                      {room.questions.length}
                    </div>
                    <div>Questions</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className="btn-ghost" onClick={onLeave}>
              <DoorOpen size={14} />
              Leave host mode
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleSaveRoom}
              disabled={Boolean(busyAction)}
            >
              <Save size={14} />
              Save room setup
            </button>
            {room.status === "lobby" ? (
              <button
                type="button"
                className="btn-primary w-auto"
                disabled={Boolean(busyAction) || room.questions.length === 0}
                onClick={() =>
                  safeAction(
                    "Starting quiz...",
                    async () => {
                      await onSaveRoom(draftTitle, draftQuestions);
                      await onStartQuiz();
                    },
                    "Quiz started successfully.",
                  )
                }
              >
                <Play size={16} />
                Start quiz
              </button>
            ) : room.status === "question" ? (
              <button
                type="button"
                className="btn-primary w-auto"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  safeAction(
                    "Revealing leaderboard...",
                    onRevealLeaderboard,
                    "Round resolved.",
                  )
                }
              >
                <Sparkles size={16} />
                Reveal leaderboard
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary w-auto"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  safeAction(
                    room.status === "finished"
                      ? "Restarting quiz..."
                      : "Advancing quiz...",
                    onAdvanceQuiz,
                    room.status === "finished"
                      ? "Quiz restarted."
                      : "Moved to the next round.",
                  )
                }
              >
                {room.status === "finished" ? (
                  <>
                    <Rocket size={16} />
                    Restart from question one
                  </>
                ) : (
                  <>
                    <Crown size={16} />
                    Next question
                  </>
                )}
              </button>
            )}
          </div>

          {(feedback || errorMessage || busyAction) && (
            <div className="mt-5 rounded-[22px] border border-black/8 bg-white/35 px-5 py-4 text-sm">
              <span className="text-black/70">
                {busyAction || feedback || errorMessage}
              </span>
            </div>
          )}
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.45fr_0.9fr]">
          <div className="space-y-6">
            <div className="glass-panel p-5 md:p-6">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <p className="t-label mb-2">Quiz builder</p>
                  <h2 className="t-heading text-3xl text-black/90">
                    Room configuration
                  </h2>
                </div>
                <div className="status-pill">{room.questions.length} items</div>
              </div>

              <label className="form-field mb-6">
                <span className="form-label">Room title</span>
                <input
                  className="form-input"
                  value={draftTitle}
                  placeholder="Name your quiz room"
                  onChange={(event) => setDraftTitle(event.target.value)}
                />
              </label>

              <QuestionEditor
                questions={draftQuestions}
                onChange={setDraftQuestions}
              />
            </div>

            <TemplateLibrary
              templates={templates}
              templateName={templateName}
              templateDescription={templateDescription}
              onTemplateNameChange={setTemplateName}
              onTemplateDescriptionChange={setTemplateDescription}
              onSaveTemplate={handleSaveTemplate}
              onApplyTemplate={(templateId) =>
                safeAction(
                  "Loading template...",
                  () => onApplyTemplate(templateId),
                  "Template loaded into this room.",
                )
              }
              busy={Boolean(busyAction)}
            />
          </div>

          <div className="space-y-6">
            <div className="glass-panel p-5 md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="t-label mb-2">Realtime lobby</p>
                  <h2 className="t-heading text-3xl text-black/90">
                    Players in room
                  </h2>
                </div>
                <Users className="text-black/40" />
              </div>

              <div className="space-y-3">
                {sortedPlayers.length === 0 ? (
                  <div className="rounded-[24px] border border-dashed border-black/10 bg-white/30 px-5 py-6 text-sm text-black/50">
                    Share the room code to start filling the lobby.
                  </div>
                ) : (
                  sortedPlayers.map((player, index) => (
                    <div
                      key={player.uid}
                      className="flex items-center justify-between rounded-[22px] border border-black/8 bg-white/35 px-4 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs uppercase tracking-[0.28em] text-black/35">
                            {index + 1}
                          </span>
                          <span className="font-medium text-black/85">
                            {player.username}
                          </span>
                        </div>
                        <div className="mt-1 text-xs uppercase tracking-[0.2em] text-black/35">
                          {player.lastResult === "correct"
                            ? "correct"
                            : player.lastResult === "incorrect"
                              ? "answered"
                              : "waiting"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-medium text-black/85">
                          {player.score}
                        </div>
                        <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                          {player.lastAwardedPoints > 0
                            ? `+${player.lastAwardedPoints}`
                            : room.players[player.uid]?.isConnected
                              ? "online"
                              : "away"}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass-panel p-5 md:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="t-label mb-2">Round control</p>
                  <h2 className="t-heading text-3xl text-black/90">
                    Live state
                  </h2>
                </div>
                <div className="status-pill muted">{stageLabel}</div>
              </div>

              {room.status === "lobby" && (
                <div className="space-y-4 text-sm text-black/55">
                  <p>
                    Players can join now. Once you start the quiz, each round
                    will be synchronized live for every player.
                  </p>
                  <div className="rounded-[24px] border border-black/8 bg-white/35 px-5 py-4">
                    Waiting for launch. Save your room whenever you edit
                    questions or the title.
                  </div>
                </div>
              )}

              {room.status === "question" && currentQuestion && (
                <div className="space-y-4">
                  <div className="rounded-[24px] border border-black/8 bg-white/35 px-5 py-4">
                    <p className="t-label mb-2">
                      Question {room.currentQuestionIndex + 1}
                    </p>
                    <p className="text-lg text-black/85">{currentQuestion.prompt}</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-[20px] border border-black/8 bg-white/35 px-4 py-3">
                      <div className="text-2xl font-medium text-black/85">
                        {remainingSeconds}s
                      </div>
                      <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                        Time left
                      </div>
                    </div>
                    <div className="rounded-[20px] border border-black/8 bg-white/35 px-4 py-3">
                      <div className="text-2xl font-medium text-black/85">
                        {answeredCount}
                      </div>
                      <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                        Answered
                      </div>
                    </div>
                    <div className="rounded-[20px] border border-black/8 bg-white/35 px-4 py-3">
                      <div className="text-2xl font-medium text-black/85">
                        {room.questionDurationSec}s
                      </div>
                      <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                        Round timer
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {room.status === "leaderboard" && room.lastRound && (
                <div className="space-y-4 text-sm text-black/55">
                  <div className="rounded-[24px] border border-black/8 bg-white/35 px-5 py-4">
                    <p className="t-label mb-2">Round resolved</p>
                    <p className="text-black/80">
                      Correct answer:{" "}
                      <span className="font-medium text-black/90">
                        {room.lastRound.correctOptionText}
                      </span>
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-[20px] border border-black/8 bg-white/35 px-4 py-3">
                      <div className="text-2xl font-medium text-black/85">
                        {room.lastRound.correctCount}
                      </div>
                      <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                        Correct answers
                      </div>
                    </div>
                    <div className="rounded-[20px] border border-black/8 bg-white/35 px-4 py-3">
                      <div className="text-2xl font-medium text-black/85">
                        {room.lastRound.answeredCount}
                      </div>
                      <div className="text-xs uppercase tracking-[0.2em] text-black/35">
                        Total answers
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {room.status === "finished" && sortedPlayers[0] && (
                <div className="rounded-[24px] border border-black/8 bg-white/35 px-5 py-5 text-sm text-black/55">
                  <p className="t-label mb-2">Winner</p>
                  <div className="text-2xl font-medium text-black/90">
                    {sortedPlayers[0].username}
                  </div>
                  <div className="mt-2 text-black/65">
                    Final score: {sortedPlayers[0].score}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </motion.div>
  );
}
