import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { moderateComment } from './commentModeration';
import {
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from './firebase';
import { isSafeUrl, makeSafeId } from './utils';
import type { ChatMessageRecord, ChatRoomId, UserRole } from '../types';

export const CHAT_PAGE_LIMIT = 50;
export const CHAT_MAX_TEXT_LENGTH = 500;
export const CHAT_MAX_NAME_LENGTH = 60;
export const CHAT_MAX_REPLY_TEXT_LENGTH = 120;

export interface ChatRoomMeta {
  id: ChatRoomId;
  nameBn: string;
  nameEn: string;
  descBn: string;
  descEn: string;
  emoji: string;
}

export const CHAT_ROOMS: ChatRoomMeta[] = [
  {
    id: 'general',
    nameBn: 'আড্ডা',
    nameEn: 'General',
    descBn: 'সবার সাথে লাইভ আড্ডা ও গল্প করো',
    descEn: 'Hang out and chat live with players',
    emoji: '💬',
  },
  {
    id: 'games',
    nameBn: 'গেমস ও স্কোর',
    nameEn: 'Games',
    descBn: 'হাই স্কোর, টিপস ও গেম সাজেশন শেয়ার করো',
    descEn: 'Share high scores, tips, and game picks',
    emoji: '🎮',
  },
  {
    id: 'help',
    nameBn: 'সাহায্য',
    nameEn: 'Help',
    descBn: 'কোনো সমস্যা বা প্রশ্ন থাকলে জিজ্ঞেস করো',
    descEn: 'Ask for help or report any issue',
    emoji: '🛟',
  },
];

function mapDocToChatMessage(snap: QueryDocumentSnapshot): ChatMessageRecord {
  const data = snap.data() as Partial<ChatMessageRecord>;
  return {
    id: snap.id,
    roomId: (data.roomId === 'games' || data.roomId === 'help' ? data.roomId : 'general') as ChatRoomId,
    senderUid: String(data.senderUid || ''),
    senderName: String(data.senderName || 'Player').slice(0, CHAT_MAX_NAME_LENGTH),
    senderPhotoUrl: typeof data.senderPhotoUrl === 'string' && isSafeUrl(data.senderPhotoUrl) ? data.senderPhotoUrl : '',
    senderRole: (data.senderRole === 'owner' || data.senderRole === 'admin' || data.senderRole === 'moderator'
      ? data.senderRole
      : 'user') as UserRole,
    senderLevel: Math.min(999, Math.max(1, Number(data.senderLevel) || 1)),
    text: String(data.text || '').slice(0, CHAT_MAX_TEXT_LENGTH),
    replyToId: typeof data.replyToId === 'string' ? data.replyToId.slice(0, 128) : undefined,
    replyToName: typeof data.replyToName === 'string' ? data.replyToName.slice(0, CHAT_MAX_NAME_LENGTH) : undefined,
    replyToText: typeof data.replyToText === 'string' ? data.replyToText.slice(0, CHAT_MAX_REPLY_TEXT_LENGTH) : undefined,
    edited: Boolean(data.edited),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export interface ChatSubscriptionCallbacks {
  onMessages: (
    messages: ChatMessageRecord[],
    meta: { oldestDoc: QueryDocumentSnapshot | null; hasMore: boolean; fromCache: boolean },
  ) => void;
  onError: (error: unknown, isOffline: boolean) => void;
}

export function subscribeChatRoom(
  roomId: ChatRoomId,
  callbacks: ChatSubscriptionCallbacks,
): Unsubscribe {
  const path = `chat_rooms/${roomId}/messages`;
  const q = query(
    collection(db, 'chat_rooms', roomId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(CHAT_PAGE_LIMIT),
  );

  return onSnapshot(
    q,
    { includeMetadataChanges: false },
    (snap) => {
      // Query is newest-first for quota-safe limit(50); reverse so UI displays oldest -> newest
      const newestFirst = snap.docs;
      const oldestDoc = newestFirst.length > 0 ? newestFirst[newestFirst.length - 1] : null;
      const messages = newestFirst.map(mapDocToChatMessage).reverse();
      callbacks.onMessages(messages, {
        oldestDoc,
        hasMore: newestFirst.length >= CHAT_PAGE_LIMIT,
        fromCache: snap.metadata.fromCache,
      });
    },
    (error) => {
      if (isFirestoreOfflineError(error)) {
        callbacks.onError(error, true);
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        callbacks.onError(wrapped, false);
      }
    },
  );
}

export async function fetchOlderChatMessages(
  roomId: ChatRoomId,
  cursorDoc: QueryDocumentSnapshot,
): Promise<{
  messages: ChatMessageRecord[];
  oldestDoc: QueryDocumentSnapshot | null;
  hasMore: boolean;
}> {
  const path = `chat_rooms/${roomId}/messages`;
  try {
    const q = query(
      collection(db, 'chat_rooms', roomId, 'messages'),
      orderBy('createdAt', 'desc'),
      startAfter(cursorDoc),
      limit(CHAT_PAGE_LIMIT),
    );
    const snap = await getDocs(q);
    const docs = snap.docs;
    const oldestDoc = docs.length > 0 ? docs[docs.length - 1] : null;
    return {
      messages: docs.map(mapDocToChatMessage).reverse(),
      oldestDoc,
      hasMore: docs.length >= CHAT_PAGE_LIMIT,
    };
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return { messages: [], oldestDoc: null, hasMore: false };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SendChatMessageInput {
  roomId: ChatRoomId;
  senderUid: string;
  senderName: string;
  senderPhotoUrl?: string;
  senderRole: UserRole;
  emailVerified: boolean;
  senderLevel: number;
  text: string;
  replyTo?: { id: string; senderName: string; text: string } | null;
}

export async function sendChatMessage(input: SendChatMessageInput): Promise<void> {
  const cleanText = input.text.trim().slice(0, CHAT_MAX_TEXT_LENGTH);
  if (!cleanText) {
    throw new Error('EMPTY_MESSAGE');
  }
  const mod = moderateComment(cleanText);
  if (!mod.ok && mod.reason !== 'too_short') {
    throw new Error(`MOD:${mod.messageBn}|||${mod.messageEn}`);
  }

  const msgId = makeSafeId(`m-${Date.now().toString(36)}`);
  const path = `chat_rooms/${input.roomId}/messages/${msgId}`;
  const cleanName = input.senderName.trim().slice(0, CHAT_MAX_NAME_LENGTH) || 'Player';
  const cleanPhoto =
    input.senderPhotoUrl && isSafeUrl(input.senderPhotoUrl)
      ? input.senderPhotoUrl.trim().slice(0, 1024)
      : '';
  // Match firestore.rules strictly: only verified accounts may claim staff badges
  const safeRole: UserRole =
    input.emailVerified &&
    (input.senderRole === 'owner' || input.senderRole === 'admin' || input.senderRole === 'moderator')
      ? input.senderRole
      : 'user';
  const safeLevel = Math.min(999, Math.max(1, Math.floor(Number(input.senderLevel) || 1)));

  const payload: Record<string, unknown> = {
    roomId: input.roomId,
    senderUid: input.senderUid.slice(0, 128),
    senderName: cleanName,
    senderPhotoUrl: cleanPhoto,
    senderRole: safeRole,
    senderLevel: safeLevel,
    text: cleanText,
    edited: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.replyTo?.id) {
    payload.replyToId = input.replyTo.id.slice(0, 128);
    payload.replyToName = input.replyTo.senderName.trim().slice(0, CHAT_MAX_NAME_LENGTH) || 'Player';
    payload.replyToText = input.replyTo.text.trim().slice(0, CHAT_MAX_REPLY_TEXT_LENGTH);
  }

  try {
    await setDoc(doc(db, 'chat_rooms', input.roomId, 'messages', msgId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editChatMessage(
  roomId: ChatRoomId,
  msgId: string,
  newText: string,
): Promise<void> {
  const cleanText = newText.trim().slice(0, CHAT_MAX_TEXT_LENGTH);
  if (!cleanText) {
    throw new Error('EMPTY_MESSAGE');
  }
  const mod = moderateComment(cleanText);
  if (!mod.ok && mod.reason !== 'too_short') {
    throw new Error(`MOD:${mod.messageBn}|||${mod.messageEn}`);
  }
  const path = `chat_rooms/${roomId}/messages/${msgId}`;
  try {
    await updateDoc(doc(db, 'chat_rooms', roomId, 'messages', msgId), {
      text: cleanText,
      edited: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChatMessage(roomId: ChatRoomId, msgId: string): Promise<void> {
  const path = `chat_rooms/${roomId}/messages/${msgId}`;
  try {
    await deleteDoc(doc(db, 'chat_rooms', roomId, 'messages', msgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
