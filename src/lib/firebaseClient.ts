import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseClientConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

function getFirebaseClientAuth(): Auth {
  if (!isFirebaseClientConfigured) {
    throw new Error(
      'Firebase client config is missing. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, and VITE_FIREBASE_PROJECT_ID in root .env.'
    );
  }
  if (!cachedApp) {
    cachedApp = getApps()[0] ?? initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  return cachedAuth;
}

export async function signInWithFirebaseGoogle(): Promise<{ idToken: string; email: string | null }> {
  const auth = getFirebaseClientAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(auth, provider);
    const idToken = await cred.user.getIdToken();
    return { idToken, email: cred.user.email };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/unauthorized-domain' && typeof window !== 'undefined') {
      throw new Error(
        `Domain "${window.location.hostname}" is not authorized for Firebase Google Sign-In. Add "${window.location.hostname}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`
      );
    }
    throw err;
  }
}

export async function createFirebaseEmailAccount(
  email: string,
  password: string,
  displayName?: string
): Promise<{ idToken: string; uid: string }> {
  const auth = getFirebaseClientAuth();
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) {
      await updateProfile(cred.user, { displayName }).catch(() => undefined);
    }
    const idToken = await cred.user.getIdToken();
    return { idToken, uid: cred.user.uid };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      // Existing Firebase user (e.g., prior Google OAuth); let backend Admin SDK attach email/password credentials
      throw new Error('FIREBASE_EMAIL_EXISTS');
    }
    throw err;
  }
}

export async function signInWithFirebaseEmail(
  email: string,
  password: string
): Promise<{ idToken: string }> {
  const auth = getFirebaseClientAuth();
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await cred.user.getIdToken();
  return { idToken };
}

export async function signOutFirebaseClient(): Promise<void> {
  if (!cachedAuth) return;
  await signOut(cachedAuth).catch(() => undefined);
}
