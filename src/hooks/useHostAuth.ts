import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  type User,
  type AuthError,
} from "firebase/auth";
import { useState } from "react";
import { auth, isFirebaseConfigured } from "@/lib/firebase";

export function useHostAuth() {
  const [loading, setLoading] = useState(false);

  async function signUpWithEmail(email: string, password: string): Promise<User> {
    if (!isFirebaseConfigured || !auth) {
      throw new Error("Firebase is not configured");
    }

    setLoading(true);
    try {
      // First try to sign in
      try {
        const result = await signInWithEmailAndPassword(auth, email, password);
        return result.user;
      } catch (signInError) {
        const error = signInError as AuthError;
        // If sign in fails with user-not-found, try to create new account
        if (error?.code === "auth/user-not-found") {
          const result = await createUserWithEmailAndPassword(auth, email, password);
          return result.user;
        }
        // For other errors, throw them
        throw error;
      }
    } finally {
      setLoading(false);
    }
  }

  async function logout(): Promise<void> {
    if (!isFirebaseConfigured || !auth) {
      return;
    }

    setLoading(true);
    try {
      await signOut(auth);
    } finally {
      setLoading(false);
    }
  }

  return { signUpWithEmail, logout, loading };
}
