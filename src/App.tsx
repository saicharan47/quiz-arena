import { useEffect, useState } from "react";
import AmbientBackground from "@/components/AmbientBackground";
import HostDashboard from "@/components/host/HostDashboard";
import LandingPage from "@/components/landing/LandingPage";
import PlayerRoomView from "@/components/player/PlayerRoomView";
import LoadingScreen from "@/components/shared/LoadingScreen";
import { useAnonymousAuth } from "@/hooks/useAnonymousAuth";
import { useHostAuth } from "@/hooks/useHostAuth";
import { useRealtimeRoom } from "@/hooks/useRealtimeRoom";
import {
  advanceQuiz,
  applyTemplateToRoom,
  createQuizRoom,
  joinQuizRoom,
  leaveQuizRoom,
  saveQuizTemplate,
  startQuiz,
  submitAnswer,
  subscribeToTemplates,
  touchPresence,
  updateRoomDetails,
  revealLeaderboard,
} from "@/lib/quizRoomService";
import { normalizeRoomCode } from "@/lib/roomCode";
import type { LocalSession, QuizTemplate } from "@/types/quiz";

const SESSION_KEY = "parallax-quiz-session";

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as LocalSession) : null;
  } catch {
    return null;
  }
}

function writeSession(session: LocalSession | null) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export default function App() {
  const { user, loading: authLoading, error: authError } = useAnonymousAuth();
  const { signUpWithEmail } = useHostAuth();
  const [session, setSession] = useState<LocalSession | null>(readSession);
  const [hostEmail, setHostEmail] = useState("");
  const [hostPassword, setHostPassword] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [templates, setTemplates] = useState<QuizTemplate[]>([]);
  const { room, loading: roomLoading } = useRealtimeRoom(session?.roomCode);

  useEffect(() => {
    writeSession(session);
  }, [session]);

  useEffect(() => {
    if (session?.role !== "host" || !user) {
      setTemplates([]);
      return;
    }

    return subscribeToTemplates(setTemplates);
  }, [session?.role, user]);

  useEffect(() => {
    if (!session || roomLoading || room) {
      return;
    }

    setSession(null);
    setErrorMessage("That room expired or is no longer available.");
  }, [room, roomLoading, session]);

  useEffect(() => {
    if (!session || !user || !room) {
      return;
    }

    const interval = window.setInterval(() => {
      void touchPresence(room.code, user.uid, session.role).catch(() => undefined);
    }, 30000);

    const beforeUnload = () => {
      if (session.role === "player") {
        void leaveQuizRoom(room.code, user.uid).catch(() => undefined);
      }
    };

    window.addEventListener("beforeunload", beforeUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [room, session, user]);

  async function withAction(action: () => Promise<void>) {
    setBusy(true);
    setErrorMessage(null);

    try {
      await action();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Something went wrong.",
      );
      throw error;
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateRoom() {
    if (!hostEmail.trim()) {
      setErrorMessage("Enter your email address.");
      return;
    }

    if (!hostPassword.trim()) {
      setErrorMessage("Enter a password.");
      return;
    }

    if (hostPassword.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    try {
      await withAction(async () => {
        const hostUser = await signUpWithEmail(hostEmail, hostPassword);
        const nextRoom = await createQuizRoom(hostUser.uid);
        setSession({
          role: "host",
          roomCode: nextRoom.code,
        });
        setHostEmail("");
        setHostPassword("");
        setJoinCode("");
        setJoinName("");
      });
    } catch {
      return;
    }
  }

  async function handleJoinRoom() {
    if (!user) {
      return;
    }

    try {
      await withAction(async () => {
        const normalizedCode = normalizeRoomCode(joinCode);
        await joinQuizRoom(normalizedCode, user.uid, joinName);
        setSession({
          role: "player",
          roomCode: normalizedCode,
          username: joinName.trim(),
        });
      });
    } catch {
      return;
    }
  }

  async function handleLeaveRoom() {
    if (session?.role === "player" && session.roomCode && user) {
      await leaveQuizRoom(session.roomCode, user.uid).catch(() => undefined);
    }

    setSession(null);
    setHostEmail("");
    setHostPassword("");
    setJoinCode("");
    setJoinName("");
    setErrorMessage(null);
  }

  if (authLoading) {
    return (
      <>
        <AmbientBackground />
        <LoadingScreen
          title="Booting the arena"
          subtitle="Creating your anonymous Firebase session and syncing the interactive shell."
        />
      </>
    );
  }

  if (authError) {
    return (
      <>
        <AmbientBackground />
        <LoadingScreen
          title="Authentication failed"
          subtitle={authError}
        />
      </>
    );
  }

  return (
    <>
      <AmbientBackground />

      {!session && (
        <LandingPage
          hostEmail={hostEmail}
          hostPassword={hostPassword}
          joinCode={joinCode}
          joinName={joinName}
          busy={busy}
          errorMessage={errorMessage}
          onHostEmailChange={setHostEmail}
          onHostPasswordChange={setHostPassword}
          onJoinCodeChange={(value) => setJoinCode(normalizeRoomCode(value))}
          onJoinNameChange={setJoinName}
          onCreateRoom={() => void handleCreateRoom()}
          onJoinRoom={() => void handleJoinRoom()}
        />
      )}

      {session && roomLoading && (
        <LoadingScreen
          title="Syncing room"
          subtitle="Pulling down the latest room, player, and question state from Firestore."
        />
      )}

      {session && room && user && session.role === "host" && (
        <HostDashboard
          room={room}
          currentUserId={user.uid}
          templates={templates}
          onLeave={() => void handleLeaveRoom()}
          onSaveRoom={(title, questions) =>
            withAction(() => updateRoomDetails(room.code, user.uid, { title, questions }))
          }
          onSaveTemplate={(name, description, questions) =>
            withAction(() =>
              saveQuizTemplate({
                createdBy: user.uid,
                name,
                description,
                questions,
              }),
            )
          }
          onApplyTemplate={(templateId) =>
            withAction(() => applyTemplateToRoom(room.code, user.uid, templateId))
          }
          onStartQuiz={() => withAction(() => startQuiz(room.code, user.uid))}
          onRevealLeaderboard={() =>
            withAction(() => revealLeaderboard(room.code, user.uid))
          }
          onAdvanceQuiz={() => withAction(() => advanceQuiz(room.code, user.uid))}
        />
      )}

      {session && room && user && session.role === "player" && (
        <PlayerRoomView
          room={room}
          currentUserId={user.uid}
          onLeave={() => void handleLeaveRoom()}
          onSubmitAnswer={(answer) =>
            withAction(() => submitAnswer(room.code, user.uid, answer))
          }
        />
      )}
    </>
  );
}
