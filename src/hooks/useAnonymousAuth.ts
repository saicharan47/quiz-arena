import { onAuthStateChanged, signInAnonymously, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth, isFirebaseConfigured } from "@/lib/firebase";

function getFriendlyAuthError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Authentication failed.";
  }

  if (error.message.includes("auth/configuration-not-found")) {
    return "Firebase Auth is connected, but no sign-in provider is enabled yet. Enable Anonymous auth for now, or send the host auth flow you want next.";
  }

  if (error.message.includes("auth/operation-not-allowed")) {
    return "The current Firebase sign-in method is disabled. Enable it in Firebase Authentication before using rooms.";
  }

  return error.message;
}

export function useAnonymousAuth() {
  const [user, setUser] = useState<User | null>(
    isFirebaseConfigured && auth ? auth.currentUser : ({ uid: "demo-user" } as User),
  );
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const firebaseAuth = auth;

    if (!isFirebaseConfigured || !firebaseAuth) {
      setUser({ uid: "demo-user" } as User);
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (nextUser) => {
      if (nextUser) {
        setUser(nextUser);
        setLoading(false);
        return;
      }

      try {
        const result = await signInAnonymously(firebaseAuth);
        setUser(result.user);
      } catch (authError) {
        setError(getFriendlyAuthError(authError));
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  return { user, loading, error };
}
