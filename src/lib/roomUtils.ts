const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FIREBASE_TIMEOUT_MS = 5000;

export const FIREBASE_ROOM_ERROR = 'Firebase room service is unavailable right now.';

export function createRoomCodeFromId(sourceId: string, length = 8): string {
  const cleaned = sourceId.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return generateFallbackRoomCode(length);

  const chars = Array.from({ length }, (_, index) => {
    const sourceChar = cleaned[(index * 3) % cleaned.length];
    const offset = cleaned.charCodeAt((index * 5 + 1) % cleaned.length);
    const alphabetIndex = (sourceChar.charCodeAt(0) + offset + index) % ROOM_CODE_ALPHABET.length;
    return ROOM_CODE_ALPHABET[alphabetIndex];
  });

  return chars.join('');
}

export async function withFirebaseTimeout<T>(promise: Promise<T>, message = FIREBASE_ROOM_ERROR): Promise<T> {
  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeoutHandle = setTimeout(() => reject(new Error(message)), FIREBASE_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

export function getFirebaseRoomError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? FIREBASE_ROOM_ERROR);

  if (message.toLowerCase().includes('database (default) does not exist')) {
    return 'Enable Cloud Firestore for this Firebase project first.';
  }

  if (message.toLowerCase().includes('permission') || message.toLowerCase().includes('missing or insufficient permissions')) {
    return 'Firebase blocked room creation. Check your Firestore rules.';
  }

  return message || FIREBASE_ROOM_ERROR;
}

function generateFallbackRoomCode(length: number): string {
  return Array.from({ length }, () => ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)]).join('');
}