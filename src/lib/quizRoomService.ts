import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { defaultQuestions, defaultQuizTitle } from "@/lib/quizDefaults";
import { generateRoomCode, normalizeRoomCode } from "@/lib/roomCode";
import type {
  LeaderboardEntry,
  QuizPlayer,
  QuizQuestion,
  QuizRoom,
  QuizTemplate,
} from "@/types/quiz";

const ROOM_COLLECTION = "quizRooms";
const TEMPLATE_COLLECTION = "quizTemplates";
const ROOM_TTL_MS = 1000 * 60 * 60 * 6;
const DEMO_TEMPLATE_KEY = "parallax-quiz-demo-templates";
const DEMO_ROOM_PREFIX = "parallax-quiz-demo-room-";

function now() {
  return Date.now();
}

function roomRef(roomCode: string) {
  return doc(db!, ROOM_COLLECTION, normalizeRoomCode(roomCode));
}

function templatesQuery() {
  return query(
    collection(db!, TEMPLATE_COLLECTION),
    orderBy("updatedAt", "desc"),
    limit(10),
  );
}

function createEmptyPlayer(uid: string, username: string): QuizPlayer {
  const timestamp = now();
  return {
    uid,
    username: username.trim(),
    score: 0,
    joinedAt: timestamp,
    lastActiveAt: timestamp,
    isConnected: true,
    answer: null,
    answeredAt: null,
    hasAnswered: false,
    lastAwardedPoints: 0,
    lastResult: "pending",
  };
}

function cloneQuestions(questions: QuizQuestion[]) {
  return questions.map((question, index) => ({
    ...question,
    id: question.id || `question-${index + 1}`,
    options: [...question.options],
  }));
}

function sortStandings(players: Record<string, QuizPlayer>): LeaderboardEntry[] {
  return Object.values(players)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      return left.joinedAt - right.joinedAt;
    })
    .map((player) => ({
      uid: player.uid,
      username: player.username,
      score: player.score,
      lastAwardedPoints: player.lastAwardedPoints,
      lastResult: player.lastResult,
    }));
}

function getExpiryTimestamp() {
  return now() + ROOM_TTL_MS;
}

function demoRoomKey(roomCode: string) {
  return `${DEMO_ROOM_PREFIX}${normalizeRoomCode(roomCode)}`;
}

function emitDemoRoomUpdate(roomCode: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("parallax-quiz-demo-room-update", {
        detail: normalizeRoomCode(roomCode),
      }),
    );
  }
}

function emitDemoTemplateUpdate() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("parallax-quiz-demo-template-update"));
  }
}

function readDemoRoom(roomCode: string) {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(demoRoomKey(roomCode));
  if (!raw) {
    return null;
  }

  const room = JSON.parse(raw) as QuizRoom;
  if (room.expiresAt < now()) {
    window.localStorage.removeItem(demoRoomKey(roomCode));
    return null;
  }

  return room;
}

function writeDemoRoom(room: QuizRoom) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(demoRoomKey(room.code), JSON.stringify(room));
  emitDemoRoomUpdate(room.code);
}

function updateDemoRoom(
  roomCode: string,
  updater: (room: QuizRoom) => QuizRoom,
) {
  const room = readDemoRoom(roomCode);
  if (!room) {
    throw new Error("Room no longer exists.");
  }

  const updatedRoom = updater(room);
  writeDemoRoom(updatedRoom);
  return updatedRoom;
}

function readDemoTemplates() {
  if (typeof window === "undefined") {
    return [] as QuizTemplate[];
  }

  const raw = window.localStorage.getItem(DEMO_TEMPLATE_KEY);
  return raw ? (JSON.parse(raw) as QuizTemplate[]) : [];
}

function writeDemoTemplates(templates: QuizTemplate[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(DEMO_TEMPLATE_KEY, JSON.stringify(templates));
  emitDemoTemplateUpdate();
}

export async function createQuizRoom(hostUid: string) {
  if (!isFirebaseConfigured) {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const code = generateRoomCode();
      if (readDemoRoom(code)) {
        continue;
      }

      const createdAt = now();
      const room: QuizRoom = {
        code,
        title: defaultQuizTitle,
        hostUid,
        status: "lobby",
        createdAt,
        updatedAt: createdAt,
        lastActivityAt: createdAt,
        expiresAt: getExpiryTimestamp(),
        currentQuestionIndex: 0,
        questionStartedAt: null,
        questionDurationSec: null,
        lastScoredQuestionIndex: -1,
        winnerUid: null,
        players: {},
        questions: cloneQuestions(defaultQuestions),
        lastRound: null,
      };

      writeDemoRoom(room);
      return room;
    }

    throw new Error("Could not generate a unique room code. Please try again.");
  }

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const code = generateRoomCode();
    const snapshot = await getDoc(roomRef(code));
    if (snapshot.exists()) {
      continue;
    }

    const createdAt = now();
    const room: QuizRoom = {
      code,
      title: defaultQuizTitle,
      hostUid,
      status: "lobby",
      createdAt,
      updatedAt: createdAt,
      lastActivityAt: createdAt,
      expiresAt: getExpiryTimestamp(),
      currentQuestionIndex: 0,
      questionStartedAt: null,
      questionDurationSec: null,
      lastScoredQuestionIndex: -1,
      winnerUid: null,
      players: {},
      questions: cloneQuestions(defaultQuestions),
      lastRound: null,
    };

    await setDoc(roomRef(code), room);
    return room;
  }

  throw new Error("Could not generate a unique room code. Please try again.");
}

export async function getRoom(roomCode: string) {
  if (!isFirebaseConfigured) {
    return readDemoRoom(roomCode);
  }

  const snapshot = await getDoc(roomRef(roomCode));
  return snapshot.exists() ? (snapshot.data() as QuizRoom) : null;
}

export function subscribeToRoom(
  roomCode: string,
  onRoom: (room: QuizRoom | null) => void,
) {
  if (!isFirebaseConfigured) {
    const normalizedCode = normalizeRoomCode(roomCode);
    onRoom(readDemoRoom(normalizedCode));

    if (typeof window === "undefined") {
      return () => undefined;
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key === demoRoomKey(normalizedCode)) {
        onRoom(readDemoRoom(normalizedCode));
      }
    };

    const onCustomUpdate = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === normalizedCode) {
        onRoom(readDemoRoom(normalizedCode));
      }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(
      "parallax-quiz-demo-room-update",
      onCustomUpdate as EventListener,
    );

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(
        "parallax-quiz-demo-room-update",
        onCustomUpdate as EventListener,
      );
    };
  }

  return onSnapshot(roomRef(roomCode), (snapshot) => {
    onRoom(snapshot.exists() ? (snapshot.data() as QuizRoom) : null);
  });
}

export async function joinQuizRoom(
  roomCode: string,
  uid: string,
  username: string,
) {
  if (!isFirebaseConfigured) {
    const normalizedCode = normalizeRoomCode(roomCode);
    const trimmedName = username.trim();

    if (!trimmedName) {
      throw new Error("Enter a username before joining the room.");
    }

    const room = readDemoRoom(normalizedCode);
    if (!room) {
      throw new Error("That room code does not exist.");
    }

    if (room.status !== "lobby") {
      throw new Error("This quiz has already started.");
    }

    const duplicateName = Object.values(room.players).find(
      (player) =>
        player.uid !== uid &&
        player.username.trim().toLowerCase() === trimmedName.toLowerCase(),
    );

    if (duplicateName) {
      throw new Error("That username is already in use for this room.");
    }

    const existingPlayer = room.players[uid];
    const nextPlayer: QuizPlayer = existingPlayer
      ? {
          ...existingPlayer,
          username: trimmedName,
          isConnected: true,
          lastActiveAt: now(),
        }
      : createEmptyPlayer(uid, trimmedName);

    updateDemoRoom(normalizedCode, (currentRoom) => ({
      ...currentRoom,
      players: {
        ...currentRoom.players,
        [uid]: nextPlayer,
      },
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    }));
    return;
  }

  const normalizedCode = normalizeRoomCode(roomCode);
  const trimmedName = username.trim();

  if (!trimmedName) {
    throw new Error("Enter a username before joining the room.");
  }

  const snapshot = await getDoc(roomRef(normalizedCode));
  if (!snapshot.exists()) {
    throw new Error("That room code does not exist.");
  }

  const room = snapshot.data() as QuizRoom;
  if (room.status !== "lobby") {
    throw new Error("This quiz has already started.");
  }

  const duplicateName = Object.values(room.players).find(
    (player) =>
      player.uid !== uid &&
      player.username.trim().toLowerCase() === trimmedName.toLowerCase(),
  );

  if (duplicateName) {
    throw new Error("That username is already in use for this room.");
  }

  const existingPlayer = room.players[uid];
  const nextPlayer: QuizPlayer = existingPlayer
    ? {
        ...existingPlayer,
        username: trimmedName,
        isConnected: true,
        lastActiveAt: now(),
      }
    : createEmptyPlayer(uid, trimmedName);

  await updateDoc(roomRef(normalizedCode), {
    [`players.${uid}`]: nextPlayer,
    updatedAt: now(),
    lastActivityAt: now(),
    expiresAt: getExpiryTimestamp(),
  });
}

export async function leaveQuizRoom(roomCode: string, uid: string) {
  if (!isFirebaseConfigured) {
    updateDemoRoom(roomCode, (room) => ({
      ...room,
      players: {
        ...room.players,
        [uid]: {
          ...room.players[uid],
          isConnected: false,
          lastActiveAt: now(),
        },
      },
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    }));
    return;
  }

  await updateDoc(roomRef(roomCode), {
    [`players.${uid}.isConnected`]: false,
    [`players.${uid}.lastActiveAt`]: now(),
    updatedAt: now(),
    lastActivityAt: now(),
    expiresAt: getExpiryTimestamp(),
  });
}

export async function touchPresence(
  roomCode: string,
  uid: string,
  role: "host" | "player",
) {
  if (!isFirebaseConfigured) {
    if (role === "host") {
      updateDemoRoom(roomCode, (room) => ({
        ...room,
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      }));
      return;
    }

    updateDemoRoom(roomCode, (room) => ({
      ...room,
      players: {
        ...room.players,
        [uid]: {
          ...room.players[uid],
          isConnected: true,
          lastActiveAt: now(),
        },
      },
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    }));
    return;
  }

  if (role === "host") {
    await updateDoc(roomRef(roomCode), {
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    });
    return;
  }

  await updateDoc(roomRef(roomCode), {
    [`players.${uid}.isConnected`]: true,
    [`players.${uid}.lastActiveAt`]: now(),
    updatedAt: now(),
    lastActivityAt: now(),
    expiresAt: getExpiryTimestamp(),
  });
}

export async function updateRoomDetails(
  roomCode: string,
  hostUid: string,
  payload: { title: string; questions: QuizQuestion[] },
) {
  if (!isFirebaseConfigured) {
    if (payload.questions.length === 0) {
      throw new Error("Add at least one question before saving.");
    }

    updateDemoRoom(roomCode, (room) => {
      if (room.hostUid !== hostUid) {
        throw new Error("Only the host can edit this room.");
      }

      return {
        ...room,
        title: payload.title.trim() || defaultQuizTitle,
        questions: cloneQuestions(payload.questions),
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      };
    });
    return;
  }

  const snapshot = await getDoc(roomRef(roomCode));
  if (!snapshot.exists()) {
    throw new Error("Room no longer exists.");
  }

  const room = snapshot.data() as QuizRoom;
  if (room.hostUid !== hostUid) {
    throw new Error("Only the host can edit this room.");
  }

  if (payload.questions.length === 0) {
    throw new Error("Add at least one question before saving.");
  }

  await updateDoc(roomRef(roomCode), {
    title: payload.title.trim() || defaultQuizTitle,
    questions: cloneQuestions(payload.questions),
    updatedAt: now(),
    lastActivityAt: now(),
    expiresAt: getExpiryTimestamp(),
  });
}

export async function saveQuizTemplate(input: {
  createdBy: string;
  name: string;
  description: string;
  questions: QuizQuestion[];
}) {
  const name = input.name.trim();
  if (!name) {
    throw new Error("Give the template a name before saving it.");
  }

  if (input.questions.length === 0) {
    throw new Error("Templates need at least one question.");
  }

  if (!isFirebaseConfigured) {
    const timestamp = now();
    const templates = readDemoTemplates();
    templates.unshift({
      id: `template-${timestamp}`,
      name,
      description: input.description.trim(),
      createdBy: input.createdBy,
      createdAt: timestamp,
      updatedAt: timestamp,
      questions: cloneQuestions(input.questions),
    });
    writeDemoTemplates(templates);
    return;
  }

  const timestamp = now();
  await addDoc(collection(db!, TEMPLATE_COLLECTION), {
    name,
    description: input.description.trim(),
    createdBy: input.createdBy,
    createdAt: timestamp,
    updatedAt: timestamp,
    questions: cloneQuestions(input.questions),
  });
}

export function subscribeToTemplates(
  onTemplates: (templates: QuizTemplate[]) => void,
) {
  if (!isFirebaseConfigured) {
    onTemplates(readDemoTemplates());

    if (typeof window === "undefined") {
      return () => undefined;
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key === DEMO_TEMPLATE_KEY) {
        onTemplates(readDemoTemplates());
      }
    };

    const onCustomUpdate = () => {
      onTemplates(readDemoTemplates());
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(
      "parallax-quiz-demo-template-update",
      onCustomUpdate,
    );

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(
        "parallax-quiz-demo-template-update",
        onCustomUpdate,
      );
    };
  }

  return onSnapshot(templatesQuery(), (snapshot) => {
    const templates = snapshot.docs.map((item) => ({
      id: item.id,
      ...(item.data() as Omit<QuizTemplate, "id">),
    }));

    onTemplates(templates);
  });
}

export async function applyTemplateToRoom(
  roomCode: string,
  hostUid: string,
  templateId: string,
) {
  if (!isFirebaseConfigured) {
    const template = readDemoTemplates().find((item) => item.id === templateId);
    if (!template) {
      throw new Error("That template could not be found.");
    }

    await updateRoomDetails(roomCode, hostUid, {
      title: template.name,
      questions: template.questions,
    });
    return;
  }

  const templateSnapshot = await getDoc(doc(db!, TEMPLATE_COLLECTION, templateId));
  if (!templateSnapshot.exists()) {
    throw new Error("That template could not be found.");
  }

  const template = templateSnapshot.data() as QuizTemplate;
  await updateRoomDetails(roomCode, hostUid, {
    title: template.name,
    questions: template.questions,
  });
}

export async function startQuiz(roomCode: string, hostUid: string) {
  if (!isFirebaseConfigured) {
    updateDemoRoom(roomCode, (room) => {
      if (room.hostUid !== hostUid) {
        throw new Error("Only the host can start the quiz.");
      }

      if (room.questions.length === 0) {
        throw new Error("Add at least one question before starting.");
      }

      const firstQuestion = room.questions[0];
      const resetPlayers = Object.fromEntries(
        Object.entries(room.players).map(([uid, player]) => [
          uid,
          {
            ...player,
            score: 0,
            answer: null,
            answeredAt: null,
            hasAnswered: false,
            lastAwardedPoints: 0,
            lastResult: "pending" as const,
          },
        ]),
      );

      return {
        ...room,
        status: "question",
        currentQuestionIndex: 0,
        questionStartedAt: now(),
        questionDurationSec: firstQuestion.durationSec,
        lastScoredQuestionIndex: -1,
        winnerUid: null,
        lastRound: null,
        players: resetPlayers,
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      };
    });
    return;
  }

  await runTransaction(db!, async (transaction) => {
    const snapshot = await transaction.get(roomRef(roomCode));
    if (!snapshot.exists()) {
      throw new Error("Room no longer exists.");
    }

    const room = snapshot.data() as QuizRoom;
    if (room.hostUid !== hostUid) {
      throw new Error("Only the host can start the quiz.");
    }

    if (room.questions.length === 0) {
      throw new Error("Add at least one question before starting.");
    }

    const firstQuestion = room.questions[0];
    const resetPlayers = Object.fromEntries(
      Object.entries(room.players).map(([uid, player]) => [
        uid,
        {
          ...player,
          score: 0,
          answer: null,
          answeredAt: null,
          hasAnswered: false,
          lastAwardedPoints: 0,
          lastResult: "pending",
        },
      ]),
    );

    transaction.update(roomRef(roomCode), {
      status: "question",
      currentQuestionIndex: 0,
      questionStartedAt: now(),
      questionDurationSec: firstQuestion.durationSec,
      lastScoredQuestionIndex: -1,
      winnerUid: null,
      lastRound: null,
      players: resetPlayers,
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    });
  });
}

export async function submitAnswer(
  roomCode: string,
  uid: string,
  answer: number,
) {
  if (!isFirebaseConfigured) {
    updateDemoRoom(roomCode, (room) => {
      if (room.status !== "question") {
        throw new Error("This question is no longer accepting answers.");
      }

      const player = room.players[uid];
      if (!player) {
        throw new Error("You are not a member of this room.");
      }

      if (player.hasAnswered) {
        throw new Error("You already locked in an answer for this round.");
      }

      return {
        ...room,
        players: {
          ...room.players,
          [uid]: {
            ...player,
            answer,
            answeredAt: now(),
            hasAnswered: true,
            lastResult: "pending",
            lastActiveAt: now(),
          },
        },
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      };
    });
    return;
  }

  await runTransaction(db!, async (transaction) => {
    const snapshot = await transaction.get(roomRef(roomCode));
    if (!snapshot.exists()) {
      throw new Error("Room no longer exists.");
    }

    const room = snapshot.data() as QuizRoom;
    if (room.status !== "question") {
      throw new Error("This question is no longer accepting answers.");
    }

    const player = room.players[uid];
    if (!player) {
      throw new Error("You are not a member of this room.");
    }

    if (player.hasAnswered) {
      throw new Error("You already locked in an answer for this round.");
    }

    transaction.update(roomRef(roomCode), {
      [`players.${uid}.answer`]: answer,
      [`players.${uid}.answeredAt`]: now(),
      [`players.${uid}.hasAnswered`]: true,
      [`players.${uid}.lastResult`]: "pending",
      [`players.${uid}.lastActiveAt`]: now(),
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    });
  });
}

export async function revealLeaderboard(roomCode: string, hostUid: string) {
  if (!isFirebaseConfigured) {
    updateDemoRoom(roomCode, (room) => {
      if (room.hostUid !== hostUid) {
        throw new Error("Only the host can reveal the leaderboard.");
      }

      if (room.status !== "question") {
        return room;
      }

      if (room.lastScoredQuestionIndex >= room.currentQuestionIndex) {
        return room;
      }

      const question = room.questions[room.currentQuestionIndex];
      if (!question) {
        throw new Error("The current question could not be found.");
      }

      const startedAt = room.questionStartedAt ?? now();
      const limitMs = question.durationSec * 1000;
      const updatedPlayers: Record<string, QuizPlayer> = {};
      let answeredCount = 0;
      let correctCount = 0;

      Object.entries(room.players).forEach(([uid, player]) => {
        const isCorrect = player.answer === question.correctAnswer;
        const answeredAt = player.answeredAt ?? startedAt + limitMs;
        const elapsed = Math.max(0, Math.min(limitMs, answeredAt - startedAt));
        const speedBonus = Math.round((1 - elapsed / limitMs) * 50);
        const awardedPoints = isCorrect ? 100 + speedBonus : 0;

        if (player.hasAnswered) {
          answeredCount += 1;
        }

        if (isCorrect) {
          correctCount += 1;
        }

        updatedPlayers[uid] = {
          ...player,
          score: player.score + awardedPoints,
          lastAwardedPoints: awardedPoints,
          lastResult: player.hasAnswered
            ? isCorrect
              ? "correct"
              : "incorrect"
            : "incorrect",
        };
      });

      const standings = sortStandings(updatedPlayers);

      return {
        ...room,
        status: "leaderboard",
        players: updatedPlayers,
        lastRound: {
          questionId: question.id,
          questionText: question.prompt,
          correctAnswer: question.correctAnswer,
          correctOptionText: question.options[question.correctAnswer] ?? "",
          answeredCount,
          correctCount,
          resolvedAt: now(),
          standings,
        },
        lastScoredQuestionIndex: room.currentQuestionIndex,
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      };
    });
    return;
  }

  await runTransaction(db!, async (transaction) => {
    const snapshot = await transaction.get(roomRef(roomCode));
    if (!snapshot.exists()) {
      throw new Error("Room no longer exists.");
    }

    const room = snapshot.data() as QuizRoom;
    if (room.hostUid !== hostUid) {
      throw new Error("Only the host can reveal the leaderboard.");
    }

    if (room.status !== "question") {
      return;
    }

    if (room.lastScoredQuestionIndex >= room.currentQuestionIndex) {
      return;
    }

    const question = room.questions[room.currentQuestionIndex];
    if (!question) {
      throw new Error("The current question could not be found.");
    }

    const startedAt = room.questionStartedAt ?? now();
    const limitMs = question.durationSec * 1000;
    const updatedPlayers: Record<string, QuizPlayer> = {};
    let answeredCount = 0;
    let correctCount = 0;

    Object.entries(room.players).forEach(([uid, player]) => {
      const isCorrect = player.answer === question.correctAnswer;
      const answeredAt = player.answeredAt ?? startedAt + limitMs;
      const elapsed = Math.max(0, Math.min(limitMs, answeredAt - startedAt));
      const speedBonus = Math.round((1 - elapsed / limitMs) * 50);
      const awardedPoints = isCorrect ? 100 + speedBonus : 0;

      if (player.hasAnswered) {
        answeredCount += 1;
      }

      if (isCorrect) {
        correctCount += 1;
      }

      updatedPlayers[uid] = {
        ...player,
        score: player.score + awardedPoints,
        lastAwardedPoints: awardedPoints,
        lastResult: player.hasAnswered
          ? isCorrect
            ? "correct"
            : "incorrect"
          : "incorrect",
      };
    });

    const standings = sortStandings(updatedPlayers);
    const nextRound = {
      questionId: question.id,
      questionText: question.prompt,
      correctAnswer: question.correctAnswer,
      correctOptionText: question.options[question.correctAnswer] ?? "",
      answeredCount,
      correctCount,
      resolvedAt: now(),
      standings,
    };

    transaction.update(roomRef(roomCode), {
      status: "leaderboard",
      players: updatedPlayers,
      lastRound: nextRound,
      lastScoredQuestionIndex: room.currentQuestionIndex,
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    });
  });
}

export async function advanceQuiz(roomCode: string, hostUid: string) {
  if (!isFirebaseConfigured) {
    updateDemoRoom(roomCode, (room) => {
      if (room.hostUid !== hostUid) {
        throw new Error("Only the host can advance the quiz.");
      }

      if (room.status === "finished") {
        const firstQuestion = room.questions[0];
        if (!firstQuestion) {
          throw new Error("There are no questions to restart.");
        }

        const resetPlayers = Object.fromEntries(
          Object.entries(room.players).map(([uid, player]) => [
            uid,
            {
              ...player,
              score: 0,
              answer: null,
              answeredAt: null,
              hasAnswered: false,
              lastAwardedPoints: 0,
              lastResult: "pending" as const,
            },
          ]),
        );

        return {
          ...room,
          status: "question",
          currentQuestionIndex: 0,
          questionStartedAt: now(),
          questionDurationSec: firstQuestion.durationSec,
          lastScoredQuestionIndex: -1,
          winnerUid: null,
          lastRound: null,
          players: resetPlayers,
          updatedAt: now(),
          lastActivityAt: now(),
          expiresAt: getExpiryTimestamp(),
        };
      }

      const standings = sortStandings(room.players);
      const winnerUid = standings[0]?.uid ?? null;
      const nextQuestionIndex = room.currentQuestionIndex + 1;

      if (nextQuestionIndex >= room.questions.length) {
        return {
          ...room,
          status: "finished",
          winnerUid,
          updatedAt: now(),
          lastActivityAt: now(),
          expiresAt: getExpiryTimestamp(),
        };
      }

      const nextQuestion = room.questions[nextQuestionIndex];
      const resetPlayers = Object.fromEntries(
        Object.entries(room.players).map(([uid, player]) => [
          uid,
          {
            ...player,
            answer: null,
            answeredAt: null,
            hasAnswered: false,
            lastAwardedPoints: 0,
            lastResult: "pending" as const,
          },
        ]),
      );

      return {
        ...room,
        status: "question",
        currentQuestionIndex: nextQuestionIndex,
        questionStartedAt: now(),
        questionDurationSec: nextQuestion.durationSec,
        players: resetPlayers,
        winnerUid: null,
        lastRound: null,
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      };
    });
    return;
  }

  await runTransaction(db!, async (transaction) => {
    const snapshot = await transaction.get(roomRef(roomCode));
    if (!snapshot.exists()) {
      throw new Error("Room no longer exists.");
    }

    const room = snapshot.data() as QuizRoom;
    if (room.hostUid !== hostUid) {
      throw new Error("Only the host can advance the quiz.");
    }

    if (room.status === "finished") {
      const firstQuestion = room.questions[0];
      if (!firstQuestion) {
        throw new Error("There are no questions to restart.");
      }

      const resetPlayers = Object.fromEntries(
        Object.entries(room.players).map(([uid, player]) => [
          uid,
          {
            ...player,
            score: 0,
            answer: null,
            answeredAt: null,
            hasAnswered: false,
            lastAwardedPoints: 0,
            lastResult: "pending",
          },
        ]),
      );

      transaction.update(roomRef(roomCode), {
        status: "question",
        currentQuestionIndex: 0,
        questionStartedAt: now(),
        questionDurationSec: firstQuestion.durationSec,
        lastScoredQuestionIndex: -1,
        winnerUid: null,
        lastRound: null,
        players: resetPlayers,
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      });
      return;
    }

    const standings = sortStandings(room.players);
    const winnerUid = standings[0]?.uid ?? null;
    const nextQuestionIndex = room.currentQuestionIndex + 1;

    if (nextQuestionIndex >= room.questions.length) {
      transaction.update(roomRef(roomCode), {
        status: "finished",
        winnerUid,
        updatedAt: now(),
        lastActivityAt: now(),
        expiresAt: getExpiryTimestamp(),
      });
      return;
    }

    const nextQuestion = room.questions[nextQuestionIndex];
    const resetPlayers = Object.fromEntries(
      Object.entries(room.players).map(([uid, player]) => [
        uid,
        {
          ...player,
          answer: null,
          answeredAt: null,
          hasAnswered: false,
          lastAwardedPoints: 0,
          lastResult: "pending",
        },
      ]),
    );

    transaction.update(roomRef(roomCode), {
      status: "question",
      currentQuestionIndex: nextQuestionIndex,
      questionStartedAt: now(),
      questionDurationSec: nextQuestion.durationSec,
      players: resetPlayers,
      winnerUid: null,
      lastRound: null,
      updatedAt: now(),
      lastActivityAt: now(),
      expiresAt: getExpiryTimestamp(),
    });
  });
}

export async function fetchTemplates() {
  if (!isFirebaseConfigured) {
    return readDemoTemplates();
  }

  const snapshot = await getDocs(templatesQuery());
  return snapshot.docs.map((item) => ({
    id: item.id,
    ...(item.data() as Omit<QuizTemplate, "id">),
  }));
}

export function getSortedPlayers(room: QuizRoom | null) {
  if (!room) {
    return [];
  }

  return sortStandings(room.players);
}
