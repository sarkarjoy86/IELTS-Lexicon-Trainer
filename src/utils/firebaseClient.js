// Firebase Authentication & Production Cloud Firestore Client
// Designed with persistent local auth cache (indexedDB + browserLocalPersistence),
// proactive popup iframe pre-warming (prevents Chrome gesture-timeout popup blocks),
// and a clean, Flutter-compatible Firestore document schema.

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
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

/**
 * Proactively initializes Firebase's hidden OAuth handler iframe BEFORE the user clicks
 * "Continue with Google". Without this, desktop Chrome waits 2-5s for the iframe network
 * fetch on the first click, causing Chrome's transient user activation to expire and
 * wrongly triggering `auth/popup-blocked`.
 */
export function prewarmGoogleAuth() {
  try {
    if (auth && auth._popupRedirectResolver && typeof auth._popupRedirectResolver._initialize === 'function') {
      auth._popupRedirectResolver._initialize(auth).catch(() => {});
    }
  } catch {
    // Non-fatal
  }
}

if (isFirebaseConfigured) {
  try {
    const existingApps = getApps();
    app = existingApps.length > 0 ? existingApps[0] : initializeApp(firebaseConfig);

    // Use initializeAuth with persistent local storage & explicit popup resolver
    try {
      auth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch {
      // Fallback if auth was already initialized during HMR
      auth = getAuth(app);
    }

    db = getFirestore(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    // Pre-warm the popup iframe immediately after page load
    if (typeof window !== 'undefined') {
      setTimeout(() => prewarmGoogleAuth(), 300);
    }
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
  return onAuthStateChanged(auth, (user) => {
    callback(user);
  });
}

export async function signInWithGoogleAccount() {
  if (!auth || !googleProvider) {
    throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* keys in .env / Vercel.');
  }
  // Popup works reliably across vercel.app <-> firebaseapp.com regardless of Chrome's
  // third-party storage partitioning (which breaks cross-domain signInWithRedirect).
  const cred = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
  // Don't block login UI if Firestore profile write takes a moment
  ensureUserProfileDoc(cred.user).catch((err) => {
    console.warn('Profile doc sync warning:', err);
  });
  return { user: cred.user, redirected: false };
}

export async function registerWithEmail({ fullName, email, password }) {
  if (!auth) {
    throw new Error('Firebase is not configured yet. Add VITE_FIREBASE_* keys in .env / Vercel.');
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (fullName && fullName.trim()) {
    await updateProfile(cred.user, { displayName: fullName.trim() });
  }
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
    ensureUserProfileDoc(cred.user).catch(() => {});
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
    ensureUserProfileDoc(refreshed).catch(() => {});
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
      ).catch(() => {});
    }
  });

  await Promise.all(writes);
}

export async function deletePersonalCustomWordFromCloud(uid, wordId) {
  if (!db || !uid || !wordId) return;
  const wordRef = doc(db, 'users', uid, 'customWords', wordId);
  await deleteDoc(wordRef);
}
