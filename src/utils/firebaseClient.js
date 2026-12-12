// Firebase Authentication & Production Cloud Firestore Client
// Designed with persistent local auth cache (browserLocalPersistence) and
// a clean, Flutter-compatible Firestore document schema.

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    !firebaseConfig.apiKey.includes('your_firebase_api_key')
);

let app = null;
let auth = null;
let db = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    // Persist credentials in browser cache until explicit Sign Out (PC & Mobile)
    setPersistence(auth, browserLocalPersistence).catch(() => {});
    db = getFirestore(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  } catch (err) {
    console.error('Firebase initialization error:', err);
  }
}

export { auth, db };

/**
 * Checks whether a Firebase user is fully verified:
 * - Google OAuth accounts are verified automatically.
 * - Email/Password accounts MUST click the verification link sent to their email.
 */
export function isUserVerified(user) {
  if (!user) return false;
  const isGoogle = user.providerData?.some((p) => p.providerId === 'google.com');
  return Boolean(user.emailVerified || isGoogle);
}

export function subscribeToAuthChanges(callback) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  // Complete any pending Google Redirect sign-in seamlessly on page return
  getRedirectResult(auth)
    .then((result) => {
      if (result?.user) {
        ensureUserProfileDoc(result.user).catch(() => {});
      }
    })
    .catch(() => {});

  return onAuthStateChanged(auth, (user) => {
    callback(user);
  });
}

export async function signInWithGoogleAccount() {
  if (!auth || !googleProvider) {
    throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* keys in .env / Vercel.');
  }
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfileDoc(cred.user);
    return { user: cred.user, redirected: false };
  } catch (err) {
    // If browser blocks popups (Chrome/Brave/Safari/Mobile), automatically use full-page redirect
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return { user: null, redirected: true };
    }
    throw err;
  }
}

export async function registerWithEmail({ fullName, email, password }) {
  if (!auth) {
    throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* keys in .env / Vercel.');
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (fullName && fullName.trim()) {
    await updateProfile(cred.user, { displayName: fullName.trim() });
  }
  // Send verification link to user's Gmail/email inbox
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function loginWithEmail({ email, password }) {
  if (!auth) {
    throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* keys in .env / Vercel.');
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await cred.user.reload();
  if (isUserVerified(cred.user)) {
    await ensureUserProfileDoc(cred.user);
  }
  return cred.user;
}

export async function resendVerificationLink() {
  if (!auth?.currentUser) throw new Error('No user signed in.');
  await sendEmailVerification(auth.currentUser);
}

export async function refreshCurrentUserVerification() {
  if (!auth?.currentUser) return null;
  await auth.currentUser.reload();
  const refreshed = auth.currentUser;
  if (isUserVerified(refreshed)) {
    await ensureUserProfileDoc(refreshed);
  }
  return refreshed;
}

export async function resetPasswordForEmail(email) {
  if (!auth) throw new Error('Firebase is not configured yet.');
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser() {
  if (!auth) return;
  await signOut(auth);
}

// ============================================================================
// CLOUD FIRESTORE DATABASE OPERATIONS (FLUTTER-COMPATIBLE SCHEMA)
// Structure:
//   users/{uid} -> { profile, settings, wordStats, dailyActivity, mistakeHistory, updatedAt }
//   users/{uid}/customWords/{wordId} -> { id, word, categoryId, categoryName, variants, difficulty, tip, createdAt }
//   sharedVocabulary/{wordId} -> community/global staging pool of AI-verified high-quality IELTS words
// ============================================================================

async function ensureUserProfileDoc(user) {
  if (!db || !user) return;
  const userRef = doc(db, 'users', user.uid);
  await setDoc(
    userRef,
    {
      profile: {
        uid: user.uid,
        displayName: user.displayName || user.email?.split('@')[0] || 'IELTS Candidate',
        email: user.email || '',
        photoURL: user.photoURL || '',
        provider: user.providerData?.[0]?.providerId || 'password',
        lastLoginAt: Date.now(),
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function fetchCloudUserData(uid) {
  if (!db || !uid) return null;
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  const baseData = snap.exists() ? snap.data() : null;

  // Fetch personal custom words subcollection
  const customCol = collection(db, 'users', uid, 'customWords');
  const customSnap = await getDocs(customCol);
  const customWords = [];
  customSnap.forEach((docSnap) => {
    customWords.push(docSnap.data());
  });

  return {
    baseData,
    customWords,
  };
}

export function subscribeToCloudUserDoc(uid, onData) {
  if (!db || !uid) return () => {};
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data());
      }
    },
    (err) => {
      console.warn('Firestore live sync warning:', err.message);
    }
  );
}

export async function saveCloudUserState(uid, payload) {
  if (!db || !uid) return;
  const userRef = doc(db, 'users', uid);
  await setDoc(
    userRef,
    {
      ...payload,
      clientUpdatedAt: Date.now(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function savePersonalCustomWordsToCloud(uid, wordsArray, contributeQualityToShared = true) {
  if (!db || !uid || !Array.isArray(wordsArray)) return;

  const writes = wordsArray.map(async (w) => {
    const wordRef = doc(db, 'users', uid, 'customWords', w.id);
    await setDoc(wordRef, {
      ...w,
      addedByUid: uid,
      createdAt: w.createdAt || Date.now(),
    });

    // Optionally store Gemini-verified high-quality IELTS words into global sharedVocabulary pool
    if (contributeQualityToShared && w.isQualityIeltsWord) {
      const globalId = w.word.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const sharedRef = doc(db, 'sharedVocabulary', globalId);
      await setDoc(
        sharedRef,
        {
          word: w.word,
          categoryId: w.categoryId,
          categoryName: w.categoryName,
          variants: w.variants || [],
          difficulty: w.difficulty || 'medium',
          tip: w.tip || '',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {
        // Ignore if shared write fails
      });
    }
  });

  await Promise.all(writes);
}

export async function deletePersonalCustomWordFromCloud(uid, wordId) {
  if (!db || !uid || !wordId) return;
  const wordRef = doc(db, 'users', uid, 'customWords', wordId);
  await deleteDoc(wordRef);
}
