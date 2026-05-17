import { useEffect, useState } from "react";
import { getRoom, subscribeToRoom } from "@/lib/quizRoomService";
import { normalizeRoomCode } from "@/lib/roomCode";
import type { QuizRoom } from "@/types/quiz";

export function useRealtimeRoom(roomCode?: string | null) {
  const [room, setRoom] = useState<QuizRoom | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomCode) {
      setRoom(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const normalizedCode = normalizeRoomCode(roomCode);

    getRoom(normalizedCode)
      .then((nextRoom) => {
        setRoom(nextRoom);
        setLoading(false);
      })
      .catch((fetchError) => {
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Could not load the room.",
        );
        setLoading(false);
      });

    const unsubscribe = subscribeToRoom(normalizedCode, (nextRoom) => {
      setRoom(nextRoom);
      setLoading(false);
    });

    return unsubscribe;
  }, [roomCode]);

  return { room, loading, error };
}
