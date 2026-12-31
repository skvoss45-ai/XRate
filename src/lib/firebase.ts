import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref as storageRef, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createResilientFirestore() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        { experimentalAutoDetectLongPolling: true },
        firebaseConfig.firestoreDatabaseId,
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db = createResilientFirestore();
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const PRESET_GAMING_AVATARS = [
  { id: 'cyber-hero', url: '/avatars/cyber-hero.jpg', labelBn: 'সাইবার হিরো', labelEn: 'Cyber Hero' },
  { id: 'neon-cat', url: '/avatars/neon-cat.jpg', labelBn: 'নিয়ন ক্যাট', labelEn: 'Neon Cat' },
  { id: 'star-pilot', url: '/avatars/star-pilot.jpg', labelBn: 'স্টার পাইলট', labelEn: 'Star Pilot' },
  { id: 'emerald-ninja', url: '/avatars/emerald-ninja.jpg', labelBn: 'এমেরাল্ড নিনজা', labelEn: 'Emerald Ninja' },
] as const;

export async function uploadCompressedImage(
  file: File,
  folder = 'catalog',
  options?: { maxWidth?: number; maxBytes?: number; precomputedDataUrl?: string },
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image must be smaller than 15 MB.');
  }

  const maxWidth = options?.maxWidth ?? 760;
  const maxBytes = options?.maxBytes ?? 85_000;

  const { blob, dataUrl } = await new Promise<{ blob: Blob; dataUrl: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image data.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.8;
        let outUrl = options?.precomputedDataUrl || canvas.toDataURL('image/jpeg', quality);
        while (outUrl.length * 0.75 > maxBytes && quality > 0.34) {
          quality -= 0.1;
          outUrl = canvas.toDataURL('image/jpeg', quality);
        }
        canvas.toBlob(
          (out) => (out ? resolve({ blob: out, dataUrl: outUrl }) : reject(new Error('Image compression failed.'))),
          'image/jpeg',
          quality,
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  // Try Firebase Storage first with a short timeout; fall back cleanly to compact JPEG data URL
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 48);
  const path = `${folder}/${Date.now()}_${safeName}.jpg`;
  const target = storageRef(storage, path);

  try {
    const uploadedUrl = await Promise.race<string>([
      uploadBytes(target, blob, { contentType: 'image/jpeg' }).then(() => getDownloadURL(target)),
      new Promise<string>((_, reject) =>
        window.setTimeout(() => reject(new Error('storage_timeout')), 3500),
      ),
    ]);
    return uploadedUrl;
  } catch {
    if (dataUrl.length <= 178_000) {
      return dataUrl;
    }
    throw new Error('Image is too large after compression. Please crop tighter or choose a smaller photo.');
  }
}

export const BOOTSTRAPPED_OWNER_EMAILS = [
  'tlsahed25@gmail.com',
  'skvoss45@gmail.com',
] as const;

export function isBootstrappedOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (BOOTSTRAPPED_OWNER_EMAILS as readonly string[]).includes(normalized);
}

const pendingDisplayNames = new Map<string, string>();
const pendingPhotoUrls = new Map<string, string>();

export function consumePendingDisplayName(uid: string): string | null {
  const val = pendingDisplayNames.get(uid) ?? null;
  if (val !== null) pendingDisplayNames.delete(uid);
  return val;
}

export function consumePendingPhotoUrl(uid: string): string | null {
  const val = pendingPhotoUrls.get(uid) ?? null;
  if (val !== null) pendingPhotoUrls.delete(uid);
  return val;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /(FBAN|FBAV|FB_IAB|Instagram|Messenger|WhatsApp|Line\/|TikTok|BytedanceWebview|Telegram|; wv\)|WebView)/i.test(ua);
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getFriendlyAuthErrorMessage(error: unknown, lang: 'bn' | 'en' = 'bn'): string {
  const raw = error instanceof Error ? error.message : String(error || '');
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const hay = `${code} ${raw}`.toLowerCase();

  if (hay.includes('operation-not-allowed')) {
    return lang === 'bn'
      ? 'সঠিক Firebase প্রজেক্টে (ai-studio-applet-webapp-61232) Email/Password চালু নেই। Firebase Console → Authentication → Sign-in method → Email/Password চালু করে Save করুন, অথবা উপরের Google বাটন ব্যবহার করুন।'
      : 'Email/Password sign-in is disabled in Firebase project ai-studio-applet-webapp-61232. Enable it under Authentication → Sign-in method, or use Continue with Google.';
  }
  if (hay.includes('popup-blocked')) {
    return lang === 'bn'
      ? 'মোবাইল বা ব্রাউজার Google লগইন পপআপ ব্লক করেছে! লিংক কপি করে Chrome / Safari ব্রাউজারে খুলুন, অথবা নিচে নাম ও ইমেইল দিয়ে অ্যাকাউন্ট খুলুন।'
      : 'Your browser blocked the Google sign-in popup. Copy the link and open it in Chrome/Safari, or sign up with Name & Email below.';
  }
  if (hay.includes('operation-not-supported-in-this-environment')) {
    return lang === 'bn'
      ? 'এই ইন-অ্যাপ ব্রাউজারে Google পপআপ সাপোর্ট করে না। Chrome বা Safari ব্রাউজারে ওয়েবসাইটটি খুলুন, অথবা নিচে ইমেইল দিয়ে লগইন করুন।'
      : 'Google popup sign-in is not supported in this in-app browser. Open this site in Chrome/Safari, or use Email Sign-Up below.';
  }
  if (hay.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : '';
    return lang === 'bn'
      ? `এই ডোমেইনটি${host ? ` (${host})` : ''} Firebase প্রজেক্ট ai-studio-applet-webapp-61232 এর Authorized domains-এ যোগ করা হয়নি। Authentication → Settings → Authorized domains-এ "${host || 'এই ডোমেইনটি'}" যোগ করুন!`
      : `This domain${host ? ` (${host})` : ''} is not authorized in project ai-studio-applet-webapp-61232 yet. Add "${host || 'this domain'}" under Authentication → Settings → Authorized domains.`;
  }
  if (hay.includes('popup-closed-by-user')) {
    return lang === 'bn'
      ? 'Google লগইন সম্পন্ন হওয়ার আগেই উইন্ডোটি বন্ধ হয়েছে। আবার চেষ্টা করুন।'
      : 'Sign-in window was closed before finishing. Please try again.';
  }
  if (hay.includes('cancelled-popup-request')) {
    return lang === 'bn'
      ? 'আরেকটি লগইন উইন্ডো চালু ছিল। একটু অপেক্ষা করে আবার চাপুন।'
      : 'Another sign-in prompt interrupted this one. Please tap again.';
  }
  if (hay.includes('network-request-failed')) {
    return lang === 'bn'
      ? 'ইন্টারনেট সংযোগে সমস্যা হচ্ছে। নেট চেক করে আবার চেষ্টা করুন।'
      : 'Network connection error. Check your internet and try again.';
  }
  if (hay.includes('invalid-credential') || hay.includes('wrong-password') || hay.includes('user-not-found')) {
    return lang === 'bn'
      ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। নতুন হলে নিচের "নতুন সাইনআপ" ট্যাবে গিয়ে অ্যাকাউন্ট খুলুন।'
      : 'Incorrect email or password. If you are new, switch to Sign Up below.';
  }
  if (hay.includes('invalid-email')) {
    return lang === 'bn'
      ? 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@gmail.com)।'
      : 'Please enter a valid email address.';
  }
  if (hay.includes('email-already-in-use')) {
    return lang === 'bn'
      ? 'এই ইমেইলে আগেই অ্যাকাউন্ট খোলা আছে — লগইন অপশন ব্যবহার করুন।'
      : 'An account with this email already exists. Please sign in instead.';
  }
  if (hay.includes('weak-password')) {
    return lang === 'bn'
      ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
      : 'Password must be at least 6 characters long.';
  }
  if (hay.includes('too-many-requests')) {
    return lang === 'bn'
      ? 'অনেকবার চেষ্টা হয়েছে — কয়েক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।'
      : 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (hay.includes('account-exists-with-different-credential')) {
    return lang === 'bn'
      ? 'এই ইমেইলে অন্য পদ্ধতিতে অ্যাকাউন্ট আছে। আগে যেভাবে খুলেছিলেন সেভাবে লগইন করুন।'
      : 'This email is already linked with a different sign-in method.';
  }
  return getFriendlyErrorMessage(
    error,
    lang === 'bn' ? 'লগইন করা যায়নি। আবার চেষ্টা করুন।' : 'Sign-in failed. Please try again.',
  );
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
  photoUrl?: string,
): Promise<User> {
  const cleanName = (displayName || '').trim().slice(0, 48);
  const cleanPhoto = (photoUrl || '').trim();
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (cleanName) {
    pendingDisplayNames.set(result.user.uid, cleanName);
  }
  if (cleanPhoto) {
    pendingPhotoUrls.set(result.user.uid, cleanPhoto);
  }
  const authProfilePatch: { displayName?: string; photoURL?: string } = {};
  if (cleanName) authProfilePatch.displayName = cleanName;
  if (cleanPhoto.startsWith('https://') || cleanPhoto.startsWith('http://')) {
    authProfilePatch.photoURL = cleanPhoto;
  }
  if (Object.keys(authProfilePatch).length > 0) {
    await updateProfile(result.user, authProfilePatch).catch(() => {});
  }
  return result.user;
}

export async function resetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logOut(): Promise<void> {
  await signOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirestoreOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  if (code === 'unavailable') return true;
  return (
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('network-request-failed') ||
    msg.includes('unavailable')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getFriendlyErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as Partial<FirestoreErrorInfo>;
      if (parsed.error) {
        if (parsed.error.includes('Quota exceeded')) {
          return 'Daily database quota reached. Quota resets at midnight Pacific time.';
        }
        if (parsed.error.includes('Missing or insufficient permissions')) {
          return 'You do not have permission to perform this action.';
        }
        return parsed.error;
      }
    } catch {
      if (error.message.includes('popup-closed-by-user')) {
        return 'Sign-in window was closed before completing.';
      }
      if (error.message.includes('popup-blocked')) {
        return 'Browser blocked the Google sign-in popup. Try Chrome/Safari or Email sign-up.';
      }
      if (error.message.includes('operation-not-supported-in-this-environment')) {
        return 'Google popup sign-in is blocked in this in-app browser. Open in Chrome/Safari or use Email sign-up.';
      }
      if (error.message.includes('unauthorized-domain')) {
        return 'This domain is not authorized in Firebase Console yet.';
      }
      if (error.message.includes('Quota exceeded')) {
        return 'Daily database quota reached. Quota resets at midnight Pacific time.';
      }
      return error.message;
    }
  }
  return fallback;
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'site_settings', 'main'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
