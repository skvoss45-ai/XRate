import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Flag,
  Heart,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  moderateComment,
  POSITIVE_QUICK_COMMENTS_BN,
  POSITIVE_QUICK_COMMENTS_EN,
} from '../lib/commentModeration';
import {
  fetchItemReviews,
  fetchUserRating,
  fetchUserReviewLikes,
  moderateReview,
  submitReport,
  submitReview,
  toggleReviewLike,
} from '../lib/db';
import { getFriendlyErrorMessage } from '../lib/firebase';
import { playClick, playSuccess } from '../lib/sounds';
import { formatTimestamp, toMillis } from '../lib/utils';
import type { CatalogItem, ReportRecord, ReviewRecord } from '../types';
import { SafeImage } from './SafeImage';

const CommentAvatar: React.FC<{ name: string; photoUrl?: string }> = ({ name, photoUrl }) => {
  const [failed, setFailed] = useState(false);
  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-9 w-9 rounded-full object-cover shrink-0 border border-white/80 dark:border-[#2B3552] bg-slate-200 dark:bg-slate-800"
      />
    );
  }
  return (
    <span className="h-9 w-9 rounded-full xr-gradient text-white text-xs font-extrabold inline-flex items-center justify-center shrink-0 shadow-xs">
      {(name || 'P').trim().charAt(0).toUpperCase() || 'P'}
    </span>
  );
};

interface GameCommentsModalProps {
  item: CatalogItem | null;
  onClose: () => void;
}

// Lightweight in-memory cache so reopening a game's comments feels instant
const commentsCache = new Map<string, ReviewRecord[]>();

export const GameCommentsModal: React.FC<GameCommentsModalProps> = ({ item, onClose }) => {
  const {
    firebaseUser,
    publicProfile,
    openAuthPrompt,
    isUsingStarterPreview,
    isOwner,
    hasPerm,
    actorInfo,
    showToast,
    patchItemStats,
    lang,
  } = useApp();

  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState<'top' | 'new'>('new');
  const [draft, setDraft] = useState('');
  const [stars, setStars] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReportRecord['reason']>('inappropriate');
  const [reporting, setReporting] = useState(false);

  const canModerate = isOwner || hasPerm('manageReviews');
  const myExisting = useMemo(
    () => (firebaseUser ? reviews.find((r) => r.userId === firebaseUser.uid) : undefined),
    [reviews, firebaseUser],
  );

  useEffect(() => {
    if (!item) return;
    let active = true;
    const cached = commentsCache.get(item.id);
    if (cached) {
      setReviews(cached);
      setLoading(false);
    } else {
      setReviews([]);
      setLoading(true);
    }
    setReportTargetId(null);
    setDraft('');
    setStars(5);

    if (cached && firebaseUser) {
      const mineCached = cached.find((r) => r.userId === firebaseUser.uid);
      if (mineCached) {
        setDraft(mineCached.comment);
        setStars(Math.max(1, Math.min(5, Math.round(mineCached.stars || 5))));
      }
    }

    const load = async () => {
      if (isUsingStarterPreview) {
        if (active) {
          setReviews([]);
          setLoading(false);
        }
        return;
      }
      try {
        const [list, myRating, myLikes] = await Promise.all([
          fetchItemReviews(item.id),
          firebaseUser ? fetchUserRating(firebaseUser.uid, item.id).catch(() => 0) : Promise.resolve(0),
          firebaseUser ? fetchUserReviewLikes(firebaseUser.uid).catch(() => []) : Promise.resolve([]),
        ]);
        if (!active) return;
        commentsCache.set(item.id, list);
        setReviews(list);
        if (firebaseUser) {
          setLikedIds(new Set(myLikes));
          const mine = list.find((r) => r.userId === firebaseUser.uid);
          if (mine) {
            setDraft(mine.comment);
            setStars(Math.max(1, Math.min(5, Math.round(mine.stars || myRating || 5))));
          } else if (myRating >= 1) {
            setStars(myRating);
          }
        }
      } catch {
        if (active && !cached) setReviews([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [item, firebaseUser, isUsingStarterPreview]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [item, onClose]);

  const sortedReviews = useMemo(() => {
    const clean = [...reviews];
    if (sortBy === 'top') {
      return clean.sort(
        (a, b) =>
          (b.likesCount || 0) - (a.likesCount || 0) ||
          toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt),
      );
    }
    return clean.sort(
      (a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt),
    );
  }, [reviews, sortBy]);

  const liveSafety = useMemo(
    () => (draft.trim().length > 0 ? moderateComment(draft) : { ok: true, messageBn: '', messageEn: '' }),
    [draft],
  );

  if (!item || typeof document === 'undefined') return null;

  const quickChips = lang === 'bn' ? POSITIVE_QUICK_COMMENTS_BN : POSITIVE_QUICK_COMMENTS_EN;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    if (publicProfile?.suspended) {
      showToast(
        lang === 'bn' ? 'সাসপেন্ড অ্যাকাউন্ট থেকে কমেন্ট করা যাবে না।' : 'Suspended accounts cannot post comments.',
        'error',
      );
      return;
    }
    if (isUsingStarterPreview) {
      showToast(
        lang === 'bn'
          ? 'প্রথমে ওনার প্যানেল থেকে স্টার্টার গেমগুলো ডাটাবেসে পাবলিশ করুন।'
          : 'Publish starter games to the database from the Owner Panel first.',
        'info',
      );
      return;
    }
    const check = moderateComment(draft);
    if (!check.ok) {
      showToast(lang === 'bn' ? check.messageBn : check.messageEn, 'error');
      return;
    }
    setSubmitting(true);
    try {
      const { review: saved, ratingStats } = await submitReview({
        userId: firebaseUser.uid,
        username: publicProfile?.displayName || publicProfile?.username || firebaseUser.displayName || 'Player',
        userPhotoUrl: publicProfile?.photoUrl || firebaseUser.photoURL || '',
        itemId: item.id,
        itemTitle: item.title,
        stars,
        comment: draft.trim(),
        knownExists: Boolean(myExisting),
      });
      setReviews((prev) => {
        const existingIdx = prev.findIndex((r) => r.userId === firebaseUser.uid);
        const next =
          existingIdx >= 0
            ? prev.map((r, i) =>
                i === existingIdx
                  ? {
                      ...r,
                      stars: saved.stars,
                      comment: saved.comment,
                      username: saved.username,
                      userPhotoUrl: saved.userPhotoUrl,
                      updatedAt: saved.updatedAt,
                    }
                  : r,
              )
            : [saved, ...prev];
        commentsCache.set(item.id, next);
        return next;
      });
      if (ratingStats) {
        patchItemStats(item.id, ratingStats);
      }
      playSuccess();
      showToast(
        myExisting
          ? lang === 'bn'
            ? 'তোমার কমেন্ট আপডেট হয়েছে!'
            : 'Your comment was updated!'
          : lang === 'bn'
          ? 'তোমার সুন্দর কমেন্ট যোগ হয়েছে!'
          : 'Your comment has been posted!',
        'success',
      );
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(
          error,
          lang === 'bn' ? 'কমেন্ট পাঠানো যায়নি।' : 'Could not post comment.',
        ),
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (rev: ReviewRecord) => {
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    const already = likedIds.has(rev.id);
    playClick();
    try {
      await toggleReviewLike(firebaseUser.uid, rev.id, already);
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (already) next.delete(rev.id);
        else next.add(rev.id);
        return next;
      });
      setReviews((prev) => {
        const next = prev.map((r) =>
          r.id === rev.id
            ? { ...r, likesCount: Math.max(0, (r.likesCount || 0) + (already ? -1 : 1)) }
            : r,
        );
        commentsCache.set(item.id, next);
        return next;
      });
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, lang === 'bn' ? 'লাইক আপডেট করা যায়নি।' : 'Could not update like.'),
        'error',
      );
    }
  };

  const handleSubmitReport = async (revId: string) => {
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    setReporting(true);
    try {
      await submitReport({
        reporterUid: firebaseUser.uid,
        targetType: 'review',
        targetId: revId,
        reason: reportReason,
        details: 'Reported from game comments drawer',
      });
      setReportTargetId(null);
      showToast(
        lang === 'bn'
          ? 'খারাপ কমেন্টটি রিপোর্ট করা হয়েছে। টিম এটি যাচাই করে ব্যবস্থা নেবে।'
          : 'Comment reported for moderation review.',
        'success',
      );
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, lang === 'bn' ? 'রিপোর্ট পাঠানো যায়নি।' : 'Could not submit report.'),
        'error',
      );
    } finally {
      setReporting(false);
    }
  };

  const handleOwnerDelete = async (rev: ReviewRecord) => {
    if (!actorInfo) return;
    try {
      await moderateReview(rev.id, 'delete', actorInfo);
      setReviews((prev) => {
        const next = prev.filter((r) => r.id !== rev.id);
        commentsCache.set(item.id, next);
        return next;
      });
      showToast(
        lang === 'bn' ? 'কমেন্টটি ডিলিট করা হয়েছে।' : 'Comment deleted.',
        'success',
      );
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, lang === 'bn' ? 'কমেন্ট ডিলিট করা যায়নি।' : 'Could not delete comment.'),
        'error',
      );
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? `${item.title} কমেন্টস` : `${item.title} comments`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="xr-sheet-up w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#111627] border border-[#E5E8F0] dark:border-[#242C44] shadow-2xl overflow-hidden"
      >
        {/* Top drag handle for mobile feel */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Drawer Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#EEF0F6] dark:border-[#1E253B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl overflow-hidden border border-[#E5E8F0] dark:border-[#2A3350] bg-slate-900 shrink-0">
              <SafeImage
                src={item.logoUrl || item.thumbnailUrl}
                alt={item.title}
                fallbackTheme={item.fallbackTheme}
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#101323] dark:text-white truncate flex items-center gap-1.5">
                <MessageCircle className="h-4 w-4 text-[var(--xr-primary)] shrink-0" />
                <span className="truncate">{item.title}</span>
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 flex items-center gap-2">
                <span className="tabular-nums font-semibold">
                  {lang === 'bn' ? `${reviews.length}টি কমেন্ট` : `${reviews.length} comments`}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <ShieldCheck className="h-3 w-3" />
                  {lang === 'bn' ? 'সেফ ফিল্টার চালু' : 'Safe filter on'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-[#F1F5F9] dark:bg-[#1B2238] text-[#475569] dark:text-slate-200 inline-flex items-center justify-center hover:bg-[#E2E8F0] dark:hover:bg-[#26304E] transition shrink-0"
            aria-label="Close comments"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sort + Friendly Rule Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F8F9FD] dark:bg-[#0D1220] border-b border-[#EEF0F6] dark:border-[#1E253B] flex items-center justify-between gap-2">
          <p className="text-[11px] text-[#525B72] dark:text-slate-400 truncate">
            {lang === 'bn'
              ? '✨ শুধু ভালো ও ভদ্র কমেন্ট অনুমোদিত — খারাপ শব্দ অটো-ব্লক হয়।'
              : '✨ Friendly comments only — abusive words are auto-blocked.'}
          </p>
          <div className="flex items-center gap-1 bg-white dark:bg-[#171E33] rounded-full p-0.5 border border-[#E5E8F0] dark:border-[#242C44] shrink-0">
            <button
              type="button"
              onClick={() => setSortBy('new')}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition ${
                sortBy === 'new' ? 'xr-gradient text-white' : 'text-[#64748B]'
              }`}
            >
              {lang === 'bn' ? 'নতুন' : 'New'}
            </button>
            <button
              type="button"
              onClick={() => setSortBy('top')}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition ${
                sortBy === 'top' ? 'xr-gradient text-white' : 'text-[#64748B]'
              }`}
            >
              {lang === 'bn' ? 'টপ' : 'Top'}
            </button>
          </div>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-3 min-h-[200px]">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#64748B]">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--xr-primary)]" />
              <span className="text-xs">{lang === 'bn' ? 'কমেন্ট লোড হচ্ছে…' : 'Loading comments…'}</span>
            </div>
          ) : sortedReviews.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-[var(--xr-primary)] flex items-center justify-center">
                <MessageCircle className="h-6 w-6" />
              </div>
              <p className="font-display text-sm font-bold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'এখনো কোনো কমেন্ট নেই!' : 'No comments yet!'}
              </p>
              <p className="text-xs text-[#64748B]">
                {lang === 'bn'
                  ? 'তুমিই প্রথম এই গেম সম্পর্কে একটি সুন্দর কমেন্ট করো!'
                  : 'Be the first to drop a friendly comment!'}
              </p>
            </div>
          ) : (
            sortedReviews.map((rev) => {
              const liked = likedIds.has(rev.id);
              const isMine = firebaseUser?.uid === rev.userId;
              const isReporting = reportTargetId === rev.id;
              return (
                <div
                  key={rev.id}
                  className={`rounded-2xl border p-3.5 space-y-2 transition ${
                    isMine
                      ? 'bg-purple-50/70 dark:bg-purple-950/25 border-purple-200 dark:border-purple-700/40'
                      : 'bg-[#F8F9FD] dark:bg-[#171E33] border-[#ECEFF6] dark:border-[#232B42]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CommentAvatar name={rev.username} photoUrl={rev.userPhotoUrl} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs sm:text-sm font-bold text-[#101323] dark:text-white truncate">
                            {rev.username}
                          </p>
                          {isMine && (
                            <span className="rounded-md bg-[var(--xr-primary)] text-white px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                              {lang === 'bn' ? 'তুমি' : 'You'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                          <span className="text-amber-500 tracking-tighter">
                            {'★'.repeat(Math.max(1, Math.min(5, Math.round(rev.stars || 5))))}
                          </span>
                          <span>· {formatTimestamp(rev.updatedAt || rev.createdAt)}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleLike(rev)}
                        className={`xr-btn-press inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition ${
                          liked
                            ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-700/50'
                            : 'bg-white dark:bg-[#111627] text-[#64748B] border border-[#E5E8F0] dark:border-[#242C44] hover:text-rose-500'
                        }`}
                        aria-label={liked ? 'Unlike comment' : 'Like comment'}
                      >
                        <ThumbsUp className={`h-3 w-3 ${liked ? 'fill-current' : ''}`} />
                        <span className="tabular-nums">{rev.likesCount || 0}</span>
                      </button>
                      {!isMine && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!firebaseUser) {
                              openAuthPrompt();
                              return;
                            }
                            setReportTargetId(isReporting ? null : rev.id);
                          }}
                          className="p-1.5 rounded-full text-[#94A3B8] hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/35 transition"
                          aria-label="Report bad comment"
                          title={lang === 'bn' ? 'খারাপ কমেন্ট রিপোর্ট করো' : 'Report comment'}
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canModerate && (
                        <button
                          type="button"
                          onClick={() => void handleOwnerDelete(rev)}
                          className="p-1.5 rounded-full text-[#94A3B8] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/35 transition"
                          aria-label="Delete comment"
                          title={lang === 'bn' ? 'কমেন্ট ডিলিট করো' : 'Delete comment'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-[#334155] dark:text-slate-200 leading-relaxed pl-[46px] break-words">
                    {rev.comment}
                  </p>

                  {isReporting && (
                    <div className="ml-[46px] mt-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/40 p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value as ReportRecord['reason'])}
                        className="rounded-lg bg-white dark:bg-[#111627] border border-amber-200 dark:border-amber-700/50 px-2 py-1 text-xs"
                      >
                        <option value="inappropriate">{lang === 'bn' ? 'খারাপ ভাষা' : 'Inappropriate'}</option>
                        <option value="harassment">{lang === 'bn' ? 'হয়রানি / গালাগালি' : 'Harassment'}</option>
                        <option value="spam">{lang === 'bn' ? 'স্প্যাম' : 'Spam'}</option>
                      </select>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReportTargetId(null)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#64748B]"
                        >
                          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          disabled={reporting}
                          onClick={() => void handleSubmitReport(rev.id)}
                          className="px-3 py-1 rounded-lg bg-amber-500 text-white text-xs font-bold disabled:opacity-50"
                        >
                          {reporting ? '…' : lang === 'bn' ? 'রিপোর্ট' : 'Report'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Composer */}
        <div className="border-t border-[#EEF0F6] dark:border-[#1E253B] bg-white dark:bg-[#111627] px-4 sm:px-5 py-3 space-y-2.5">
          {!firebaseUser ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-purple-50 dark:bg-purple-950/35 border border-purple-200/80 dark:border-purple-700/40 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs text-[#4C1D95] dark:text-purple-200 font-semibold">
                <Heart className="h-4 w-4 text-rose-500 shrink-0" />
                <span>
                  {lang === 'bn' ? 'কমেন্ট ও লাইক দিতে লগইন করো!' : 'Sign in to comment & like!'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openAuthPrompt();
                }}
                className="xr-btn-press rounded-full xr-gradient px-3.5 py-1.5 text-xs font-extrabold text-white shrink-0"
              >
                {lang === 'bn' ? 'লগইন' : 'Sign In'}
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2">
              {/* Quick Stars + Positive Chips */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-0.5" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStars(s)}
                      className="p-0.5 hover:scale-110 transition"
                      aria-label={`${s} star`}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          s <= stars ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
                  {quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setDraft(chip)}
                      className="whitespace-nowrap rounded-full bg-[#F4F6FA] dark:bg-[#192138] border border-[#E5E8F0] dark:border-[#26304E] px-2.5 py-0.5 text-[11px] font-semibold text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] transition"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  maxLength={500}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'এই গেম সম্পর্কে একটি সুন্দর কমেন্ট লেখো...'
                      : 'Write a friendly comment about this game...'
                  }
                  className={`flex-1 rounded-2xl bg-[#F4F6FA] dark:bg-[#182035] border px-3.5 py-2 text-xs sm:text-sm text-[#101323] dark:text-white outline-none resize-none transition ${
                    !liveSafety.ok
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E5E8F0] dark:border-[#242C44] focus:border-[var(--xr-primary)]'
                  }`}
                />
                <button
                  type="submit"
                  disabled={submitting || !draft.trim() || !liveSafety.ok}
                  className="xr-btn-press h-11 px-4 rounded-2xl xr-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-45 shrink-0 shadow-sm"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>{myExisting ? (lang === 'bn' ? 'আপডেট' : 'Update') : lang === 'bn' ? 'পাঠাও' : 'Post'}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 min-h-[16px]">
                {!liveSafety.ok ? (
                  <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                    {lang === 'bn' ? liveSafety.messageBn : liveSafety.messageEn}
                  </p>
                ) : (
                  <p className="text-[10px] text-[#94A3B8]">
                    {lang === 'bn'
                      ? 'প্রতি গেমে ১টি কমেন্ট রাখা যায় (যেকোনো সময় আপডেট করতে পারবে)'
                      : '1 active comment per game (update anytime)'}
                  </p>
                )}
                <span className="text-[10px] text-[#94A3B8] tabular-nums shrink-0">{draft.length}/500</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
