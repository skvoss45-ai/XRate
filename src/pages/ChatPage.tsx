import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowDown,
  Check,
  Crown,
  Edit3,
  Loader2,
  LogIn,
  MessageCircle,
  Reply,
  Send,
  Shield,
  Smile,
  Trash2,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { useApp } from '../context/AppContext';
import {
  CHAT_MAX_TEXT_LENGTH,
  CHAT_ROOMS,
  deleteChatMessage,
  editChatMessage,
  fetchOlderChatMessages,
  sendChatMessage,
  subscribeChatRoom,
} from '../lib/chatDb';
import { getFriendlyErrorMessage, isFirestoreOfflineError } from '../lib/firebase';
import { computeLevelFromXp } from '../lib/progression';
import { playClick, playSuccess } from '../lib/sounds';
import { formatDateTime, toMillis } from '../lib/utils';
import type { ChatMessageRecord, ChatRoomId, UserRole } from '../types';

const QUICK_EMOJIS = ['🎮', '🔥', '😍', '🏆', '👏', '😂', '👍', '❤️'];

const ChatAvatar: React.FC<{ name: string; photoUrl?: string; role: UserRole }> = ({
  name,
  photoUrl,
  role,
}) => {
  const [failed, setFailed] = useState(false);
  const initial = (name || 'P').trim().charAt(0).toUpperCase() || 'P';
  const ring =
    role === 'owner'
      ? 'ring-2 ring-amber-400'
      : role === 'admin'
        ? 'ring-2 ring-blue-500'
        : role === 'moderator'
          ? 'ring-2 ring-emerald-500'
          : 'ring-1 ring-[#E5E8F0] dark:ring-[#262E48]';

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-8 w-8 rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800 ${ring}`}
      />
    );
  }
  return (
    <div
      className={`h-8 w-8 rounded-full xr-gradient text-white text-xs font-bold flex items-center justify-center shrink-0 ${ring}`}
      aria-label={name}
    >
      {initial}
    </div>
  );
};

function formatMessageTime(value: unknown, lang: 'bn' | 'en'): string {
  const ms = toMillis(value);
  if (!ms) return lang === 'bn' ? 'এখনই' : 'Just now';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    try {
      return d.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return d.toLocaleTimeString();
    }
  }
  return formatDateTime(value, lang);
}

function formatModerationOrError(error: unknown, lang: 'bn' | 'en'): string {
  if (error instanceof Error) {
    if (error.message === 'EMPTY_MESSAGE') {
      return lang === 'bn' ? 'আগে মেসেজ লেখো!' : 'Please write a message first.';
    }
    if (error.message.startsWith('MOD:')) {
      const [bn, en] = error.message.slice(4).split('|||');
      return lang === 'bn' ? bn : en || bn;
    }
  }
  if (isFirestoreOfflineError(error)) {
    return lang === 'bn'
      ? 'ইন্টারনেট সংযোগে সমস্যা হচ্ছে। নেট চেক করে আবার চেষ্টা করো।'
      : 'You appear offline. Check your connection and try again.';
  }
  return getFriendlyErrorMessage(
    error,
    lang === 'bn' ? 'মেসেজ পাঠানো যায়নি। আবার চেষ্টা করো।' : 'Could not send message. Please try again.',
  );
}

function RoleTag({ role }: { role: UserRole }) {
  if (role === 'owner') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300 leading-none">
        <Crown className="h-2.5 w-2.5" /> OWNER
      </span>
    );
  }
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-700 dark:text-blue-300 leading-none">
        <Shield className="h-2.5 w-2.5" /> ADMIN
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 leading-none">
        <Shield className="h-2.5 w-2.5" /> MOD
      </span>
    );
  }
  return null;
}

export const ChatPage: React.FC = () => {
  const {
    firebaseUser,
    publicProfile,
    adminRole,
    isOwner,
    isStaff,
    hasPerm,
    openAuthPrompt,
    showToast,
    lang,
  } = useApp();

  const [activeRoom, setActiveRoom] = useState<ChatRoomId>('general');
  const [liveMessages, setLiveMessages] = useState<ChatMessageRecord[]>([]);
  const [olderMessages, setOlderMessages] = useState<ChatMessageRecord[]>([]);
  const [oldestDoc, setOldestDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessageRecord | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showJumpDown, setShowJumpDown] = useState(false);
  const lastSentAtRef = useRef(0);

  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nearBottomRef = useRef(true);
  const initialScrolledRoomRef = useRef<string>('');

  const canModerate = isOwner || isStaff || hasPerm('manageReviews');
  const isSuspended = Boolean(publicProfile?.suspended);
  const currentRoomMeta = CHAT_ROOMS.find((r) => r.id === activeRoom) ?? CHAT_ROOMS[0];

  const myRole: UserRole = useMemo(() => {
    if (isOwner) return 'owner';
    if (adminRole?.role === 'admin') return 'admin';
    if (adminRole?.role === 'moderator') return 'moderator';
    return 'user';
  }, [isOwner, adminRole?.role]);

  const myLevel = useMemo(() => computeLevelFromXp(publicProfile?.xp).level, [publicProfile?.xp]);

  // Merge older paginated messages + live snapshot messages without duplicates
  const allMessages = useMemo(() => {
    const map = new Map<string, ChatMessageRecord>();
    for (const m of olderMessages) map.set(m.id, m);
    for (const m of liveMessages) map.set(m.id, m);
    return Array.from(map.values()).sort((a, b) => {
      const diff = toMillis(a.createdAt) - toMillis(b.createdAt);
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });
  }, [olderMessages, liveMessages]);

  const activeParticipantCount = useMemo(() => {
    const uids = new Set<string>();
    for (const m of allMessages) {
      if (m.senderUid) uids.add(m.senderUid);
    }
    return uids.size;
  }, [allMessages]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollBoxRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setShowJumpDown(false);
    nearBottomRef.current = true;
  }, []);

  // Real-time Firestore listener scoped strictly to the active room
  useEffect(() => {
    setLoadingRoom(true);
    setRoomError(null);
    setIsOffline(false);
    setLiveMessages([]);
    setOlderMessages([]);
    setOldestDoc(null);
    setHasMoreOlder(false);
    setReplyTo(null);
    setEditingMsgId(null);
    setConfirmDeleteId(null);
    nearBottomRef.current = true;

    const unsubscribe = subscribeChatRoom(activeRoom, {
      onMessages: (msgs, meta) => {
        setLiveMessages(msgs);
        setOldestDoc((prev) => prev ?? meta.oldestDoc);
        setHasMoreOlder((prev) => (olderMessages.length > 0 ? prev : meta.hasMore));
        setIsOffline(meta.fromCache && typeof navigator !== 'undefined' && !navigator.onLine);
        setRoomError(null);
        setLoadingRoom(false);
      },
      onError: (err, offline) => {
        setLoadingRoom(false);
        if (offline) {
          setIsOffline(true);
          return;
        }
        setRoomError(getFriendlyErrorMessage(err, lang === 'bn' ? 'চ্যাট লোড করা যায়নি।' : 'Could not load chat.'));
      },
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoom]);

  // Auto-scroll on initial load of room or when near the bottom
  useEffect(() => {
    if (loadingRoom) return;
    if (initialScrolledRoomRef.current !== activeRoom) {
      initialScrolledRoomRef.current = activeRoom;
      window.setTimeout(() => scrollToBottom('auto'), 40);
      return;
    }
    if (nearBottomRef.current) {
      scrollToBottom('smooth');
    } else if (liveMessages.length > 0) {
      setShowJumpDown(true);
    }
  }, [liveMessages.length, loadingRoom, activeRoom, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollBoxRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 120;
    nearBottomRef.current = near;
    if (near) setShowJumpDown(false);
  };

  const handleLoadOlder = async () => {
    if (!oldestDoc || loadingOlder || !hasMoreOlder) return;
    const el = scrollBoxRef.current;
    const prevScrollHeight = el?.scrollHeight ?? 0;
    setLoadingOlder(true);
    try {
      const res = await fetchOlderChatMessages(activeRoom, oldestDoc);
      if (res.messages.length > 0) {
        setOlderMessages((prev) => [...res.messages, ...prev]);
        setOldestDoc(res.oldestDoc);
        setHasMoreOlder(res.hasMore);
        // Preserve scroll position after prepending older messages
        window.requestAnimationFrame(() => {
          if (el) {
            el.scrollTop = el.scrollHeight - prevScrollHeight;
          }
        });
      } else {
        setHasMoreOlder(false);
      }
    } catch (error) {
      showToast(formatModerationOrError(error, lang), 'error');
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    if (isSuspended) {
      showToast(
        lang === 'bn'
          ? 'তোমার অ্যাকাউন্ট ব্লক করা হয়েছে, তাই মেসেজ পাঠানো যাবে না।'
          : 'Your account is suspended from sending messages.',
        'error',
      );
      return;
    }
    const text = draft.trim();
    if (!text) return;
    const now = Date.now();
    if (now - lastSentAtRef.current < 1200) {
      showToast(
        lang === 'bn' ? 'একটু ধীরে! ১ সেকেন্ড পরে আবার পাঠাও।' : 'Slow down a moment before sending again.',
        'info',
      );
      return;
    }

    setSending(true);
    setShowEmojiBar(false);
    try {
      await sendChatMessage({
        roomId: activeRoom,
        senderUid: firebaseUser.uid,
        senderName: publicProfile?.displayName || firebaseUser.displayName || 'Player',
        senderPhotoUrl: publicProfile?.photoUrl || firebaseUser.photoURL || '',
        senderRole: myRole,
        emailVerified: Boolean(firebaseUser.emailVerified),
        senderLevel: myLevel,
        text,
        replyTo: replyTo
          ? { id: replyTo.id, senderName: replyTo.senderName, text: replyTo.text }
          : null,
      });
      lastSentAtRef.current = Date.now();
      setDraft('');
      setReplyTo(null);
      nearBottomRef.current = true;
      playSuccess();
      window.setTimeout(() => scrollToBottom('smooth'), 40);
    } catch (error) {
      showToast(formatModerationOrError(error, lang), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleStartEdit = (msg: ChatMessageRecord) => {
    setConfirmDeleteId(null);
    setEditingMsgId(msg.id);
    setEditingText(msg.text);
  };

  const handleSaveEdit = async (msgId: string) => {
    const text = editingText.trim();
    if (!text) return;
    setSavingEdit(true);
    try {
      await editChatMessage(activeRoom, msgId, text);
      setEditingMsgId(null);
      setEditingText('');
      playSuccess();
      showToast(lang === 'bn' ? 'মেসেজ আপডেট হয়েছে।' : 'Message updated.', 'success');
    } catch (error) {
      showToast(formatModerationOrError(error, lang), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (msgId: string) => {
    setDeletingId(msgId);
    try {
      await deleteChatMessage(activeRoom, msgId);
      setConfirmDeleteId(null);
      if (replyTo?.id === msgId) setReplyTo(null);
      playClick();
      showToast(lang === 'bn' ? 'মেসেজ ডিলিট হয়েছে।' : 'Message deleted.', 'success');
    } catch (error) {
      showToast(formatModerationOrError(error, lang), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-4 max-w-4xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <BackButton />
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
              <MessageCircle className="h-6 w-6 text-[var(--xr-primary)] shrink-0" />
              <span className="truncate">{lang === 'bn' ? 'লাইভ কমিউনিটি চ্যাট' : 'Live Community Chat'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 truncate">
              {lang === 'bn' ? currentRoomMeta.descBn : currentRoomMeta.descEn}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
              isOffline
                ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/50 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {isOffline ? (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                {lang === 'bn' ? 'অফলাইন' : 'Offline'}
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                {lang === 'bn' ? 'লাইভ' : 'Live'}
              </>
            )}
          </span>
          {activeParticipantCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] dark:bg-[#182035] px-2.5 py-1 text-xs font-semibold text-[#475569] dark:text-slate-300 tabular-nums">
              <Users className="h-3.5 w-3.5" />
              {activeParticipantCount}
            </span>
          )}
        </div>
      </div>

      {/* Room Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {CHAT_ROOMS.map((room) => {
          const active = activeRoom === room.id;
          return (
            <button
              key={room.id}
              type="button"
              onClick={() => {
                playClick();
                setActiveRoom(room.id);
              }}
              className={`xr-btn-press flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-bold border transition ${
                active
                  ? 'xr-gradient text-white border-transparent shadow-md'
                  : 'bg-white/90 dark:bg-[#121728]/90 text-[#475569] dark:text-slate-200 border-[#E5E8F0] dark:border-[#232A40] hover:border-[var(--xr-primary)]'
              }`}
            >
              <span aria-hidden="true">{room.emoji}</span>
              <span className="truncate">{lang === 'bn' ? room.nameBn : room.nameEn}</span>
            </button>
          );
        })}
      </div>

      {/* Suspended Warning */}
      {isSuspended && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs sm:text-sm text-red-700 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {lang === 'bn'
              ? 'তোমার অ্যাকাউন্টটি ব্লক করা হয়েছে। এই মুহূর্তে তুমি শুধু চ্যাট পড়তে পারবে, মেসেজ পাঠাতে পারবে না।'
              : 'Your account is currently suspended. You can read messages but cannot post right now.'}
          </span>
        </div>
      )}

      {/* Chat Shell */}
      <div className="relative flex flex-col h-[calc(100dvh-18.5rem)] min-h-[420px] max-h-[680px] rounded-3xl border border-[#E5E8F0] dark:border-[#232A40] bg-white/92 dark:bg-[#0F1424]/95 backdrop-blur-md shadow-lg overflow-hidden">
        {/* Scrollable Message Stream */}
        <div
          ref={scrollBoxRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-3"
        >
          {hasMoreOlder && (
            <div className="flex justify-center pb-1">
              <button
                type="button"
                disabled={loadingOlder}
                onClick={handleLoadOlder}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E8F0] dark:border-[#262E48] bg-[#F8FAFC] dark:bg-[#161D31] px-3.5 py-1.5 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:border-[var(--xr-primary)] disabled:opacity-60 transition"
              >
                {loadingOlder && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {lang === 'bn' ? 'আগের মেসেজ দেখো' : 'Load older messages'}
              </button>
            </div>
          )}

          {loadingRoom ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-sm text-[#64748B] dark:text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--xr-primary)]" />
              <span>{lang === 'bn' ? 'লাইভ চ্যাট চালু হচ্ছে...' : 'Connecting to live chat...'}</span>
            </div>
          ) : roomError ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-6">
              <AlertTriangle className="h-7 w-7 text-red-500" />
              <p className="text-sm font-semibold text-[#101323] dark:text-white">{roomError}</p>
            </div>
          ) : allMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-6">
              <div className="h-14 w-14 rounded-2xl bg-purple-100 dark:bg-purple-950/40 text-[var(--xr-primary)] flex items-center justify-center text-2xl">
                {currentRoomMeta.emoji}
              </div>
              <p className="font-display font-bold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'এখনো কোনো মেসেজ নেই!' : 'No messages here yet!'}
              </p>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 max-w-xs">
                {lang === 'bn'
                  ? 'প্রথম হাই বলে X Rate কমিউনিটিতে আড্ডা শুরু করো।'
                  : 'Say hi and kick off the conversation in this room.'}
              </p>
            </div>
          ) : (
            allMessages.map((msg) => {
              const isMine = Boolean(firebaseUser && msg.senderUid === firebaseUser.uid);
              const isEditing = editingMsgId === msg.id;
              const isConfirmingDelete = confirmDeleteId === msg.id;
              const canDelete = isMine || canModerate;

              return (
                <div
                  key={msg.id}
                  className={`group flex gap-2.5 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <ChatAvatar
                    name={msg.senderName}
                    photoUrl={msg.senderPhotoUrl}
                    role={msg.senderRole}
                  />

                  <div className={`flex flex-col max-w-[82%] sm:max-w-[74%] ${isMine ? 'items-end' : 'items-start'}`}>
                    {/* Meta Header */}
                    <div className={`flex flex-wrap items-center gap-1.5 mb-1 px-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <span className="text-xs font-bold text-[#1E293B] dark:text-slate-100">
                        {msg.senderName}
                      </span>
                      <RoleTag role={msg.senderRole} />
                      <span className="rounded-full bg-[#EEF2FF] dark:bg-[#1E2640] px-1.5 py-0.5 text-[10px] font-bold text-[var(--xr-primary)] leading-none tabular-nums">
                        Lv.{msg.senderLevel}
                      </span>
                      <span className="text-[10px] text-[#94A3B8] tabular-nums">
                        {formatMessageTime(msg.createdAt, lang)}
                        {msg.edited ? (lang === 'bn' ? ' · এডিটেড' : ' · edited') : ''}
                      </span>
                    </div>

                    {/* Message Bubble */}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words shadow-xs ${
                        isMine
                          ? 'xr-gradient text-white rounded-tr-sm'
                          : 'bg-[#F4F6FB] dark:bg-[#182036] text-[#101323] dark:text-slate-100 border border-[#E6EAF3] dark:border-[#242D47] rounded-tl-sm'
                      }`}
                    >
                      {msg.replyToText && (
                        <div
                          className={`mb-1.5 rounded-xl px-2.5 py-1.5 text-[11px] border-l-2 ${
                            isMine
                              ? 'bg-white/15 border-white/70 text-white/95'
                              : 'bg-white/75 dark:bg-[#0F1424]/70 border-[var(--xr-primary)] text-[#475569] dark:text-slate-300'
                          }`}
                        >
                          <p className="font-bold opacity-90 truncate">{msg.replyToName || 'Player'}</p>
                          <p className="line-clamp-1 opacity-85">{msg.replyToText}</p>
                        </div>
                      )}

                      {isEditing ? (
                        <div className="space-y-2 min-w-[200px]">
                          <input
                            type="text"
                            maxLength={CHAT_MAX_TEXT_LENGTH}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                void handleSaveEdit(msg.id);
                              } else if (e.key === 'Escape') {
                                setEditingMsgId(null);
                              }
                            }}
                            autoFocus
                            className="w-full rounded-xl bg-white text-[#101323] px-3 py-1.5 text-sm outline-none border border-white/60"
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded-lg bg-black/20 px-2.5 py-1 text-xs font-semibold text-white hover:bg-black/30"
                            >
                              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit || !editingText.trim()}
                              onClick={() => void handleSaveEdit(msg.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#5B21B6] disabled:opacity-60"
                            >
                              {savingEdit ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                              {lang === 'bn' ? 'সেভ' : 'Save'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      )}
                    </div>

                    {/* Message Actions */}
                    {!isEditing && firebaseUser && (
                      <div
                        className={`mt-1 flex items-center gap-1 px-1 transition-opacity ${
                          isConfirmingDelete ? 'opacity-100' : 'opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100'
                        }`}
                      >
                        {!isSuspended && (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTo(msg);
                              inputRef.current?.focus();
                            }}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#64748B] hover:text-[var(--xr-primary)] hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D]"
                            title={lang === 'bn' ? 'রিপ্লাই' : 'Reply'}
                          >
                            <Reply className="h-3 w-3" />
                            <span>{lang === 'bn' ? 'রিপ্লাই' : 'Reply'}</span>
                          </button>
                        )}
                        {isMine && !isSuspended && (
                          <button
                            type="button"
                            onClick={() => handleStartEdit(msg)}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#64748B] hover:text-blue-600 hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D]"
                            title={lang === 'bn' ? 'এডিট' : 'Edit'}
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        )}
                        {canDelete && (
                          isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1 rounded-md bg-red-50 dark:bg-red-950/40 px-1.5 py-0.5 border border-red-200 dark:border-red-800/60">
                              <button
                                type="button"
                                disabled={deletingId === msg.id}
                                onClick={() => void handleConfirmDelete(msg.id)}
                                className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline disabled:opacity-60"
                              >
                                {deletingId === msg.id
                                  ? '...'
                                  : lang === 'bn'
                                    ? 'মুছে ফেলো'
                                    : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] font-medium text-[#64748B] hover:text-[#101323] dark:hover:text-white"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(msg.id)}
                              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#64748B] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              title={lang === 'bn' ? 'ডিলিট' : 'Delete'}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Floating Jump-to-Latest Button */}
        {showJumpDown && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="absolute bottom-24 right-4 inline-flex items-center gap-1 rounded-full xr-gradient px-3 py-1.5 text-xs font-bold text-white shadow-lg"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'নতুন মেসেজ' : 'Latest'}
          </button>
        )}

        {/* Composer */}
        <div className="border-t border-[#E5E8F0] dark:border-[#232A40] bg-[#FAFBFD] dark:bg-[#12182A] px-3 sm:px-4 py-3 shrink-0">
          {!firebaseUser ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#182036] border border-[#E5E8F0] dark:border-[#262E48] px-4 py-3">
              <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 font-medium">
                {lang === 'bn'
                  ? 'চ্যাটে মেসেজ পাঠাতে আগে লগইন করো।'
                  : 'Sign in to join the live chat conversation.'}
              </p>
              <button
                type="button"
                onClick={openAuthPrompt}
                className="xr-btn-press inline-flex items-center gap-1.5 rounded-full xr-gradient px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm"
              >
                <LogIn className="h-4 w-4" />
                {lang === 'bn' ? 'লগইন করো' : 'Sign In'}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {replyTo && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-purple-50 dark:bg-purple-950/35 border border-purple-200/80 dark:border-purple-800/50 px-3 py-1.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-[var(--xr-primary)]">
                      {lang === 'bn' ? 'রিপ্লাই: ' : 'Replying to '}
                      {replyTo.senderName}
                    </span>
                    <p className="text-[#475569] dark:text-slate-300 truncate">{replyTo.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="p-1 rounded-md text-[#64748B] hover:text-[#101323] dark:hover:text-white shrink-0"
                    aria-label="Cancel reply"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {showEmojiBar && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setDraft((prev) => `${prev}${em}`.slice(0, CHAT_MAX_TEXT_LENGTH));
                        inputRef.current?.focus();
                      }}
                      className="h-8 w-8 rounded-full bg-white dark:bg-[#1A2238] border border-[#E5E8F0] dark:border-[#262E48] hover:scale-110 transition text-base shrink-0"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleSend} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSuspended}
                  onClick={() => setShowEmojiBar((v) => !v)}
                  className="h-10 w-10 rounded-full border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#182036] text-[#64748B] hover:text-[var(--xr-primary)] inline-flex items-center justify-center shrink-0 disabled:opacity-50"
                  aria-label="Toggle emoji bar"
                >
                  <Smile className="h-5 w-5" />
                </button>
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={CHAT_MAX_TEXT_LENGTH}
                  disabled={isSuspended || sending}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    isSuspended
                      ? lang === 'bn'
                        ? 'অ্যাকাউন্ট ব্লক করা হয়েছে'
                        : 'Account suspended'
                      : lang === 'bn'
                        ? `${currentRoomMeta.nameBn} রুমে মেসেজ লেখো...`
                        : `Message #${currentRoomMeta.nameEn}...`
                  }
                  className="flex-1 min-w-0 h-10 rounded-full bg-white dark:bg-[#182036] border border-[#E5E8F0] dark:border-[#262E48] focus:border-[var(--xr-primary)] px-4 text-sm text-[#101323] dark:text-white placeholder:text-[#94A3B8] outline-none transition disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isSuspended || sending || !draft.trim()}
                  className="xr-btn-press h-10 w-10 sm:w-auto sm:px-4 rounded-full xr-gradient text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 shrink-0"
                  aria-label={lang === 'bn' ? 'পাঠাও' : 'Send'}
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">{lang === 'bn' ? 'পাঠাও' : 'Send'}</span>
                </button>
              </form>
              <p className="text-[10px] text-[#94A3B8] px-2 flex items-center justify-between">
                <span>
                  {lang === 'bn'
                    ? 'ভদ্র ও বন্ধুত্বপূর্ণ ভাষা ব্যবহার করো। লিংক বা গালিগালাজ ব্লক করা হবে।'
                    : 'Keep chat friendly. Links and abusive words are automatically blocked.'}
                </span>
                <span className="tabular-nums shrink-0 ml-2">
                  {draft.length}/{CHAT_MAX_TEXT_LENGTH}
                </span>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
