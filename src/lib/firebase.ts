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
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref as storageRef, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName && displayName.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim().slice(0, 48) }).catch(() => {});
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
        return 'Please allow popups for this site to sign in with Google.';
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
