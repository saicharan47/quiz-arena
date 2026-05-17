import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyC8Hvf9tkZAvs_1CGhO_YJi9933jh4LrwA",
  authDomain: "parallax-traceit.firebaseapp.com",
  projectId: "parallax-traceit",
  storageBucket: "parallax-traceit.firebasestorage.app",
  messagingSenderId: "403285998212",
  appId: "1:403285998212:web:e10756ac57297f8466e0d1",
  measurementId: "G-T2GR6XNQ6M"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export default app;
