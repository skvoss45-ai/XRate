import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Clock,
  Cpu,
  Flag,
  Gamepad2,
  Gift,
  Heart,
  MessageCircle,
  MonitorSmartphone,
  Play,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsUp,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { ItemCard } from '../components/ItemCard';
import { SafeImage } from '../components/SafeImage';
import { ShareCardModal } from '../components/ShareCardModal';
import { useApp } from '../context/AppContext';
import {
  moderateComment,
  POSITIVE_QUICK_COMMENTS_BN,
  POSITIVE_QUICK_COMMENTS_EN,
} from '../lib/commentModeration';
import { playPlay, playSuccess } from '../lib/sounds';
import {
  fetchGameScores,
  fetchItemReviews,
  fetchUserRating,
  fetchUserReviewLikes,
  moderateReview,
  submitRating,
  submitReport,
  submitReview,
  toggleReviewLike,
} from '../lib/db';
import { getFriendlyErrorMessage } from '../lib/firebase';
import { COPY } from '../lib/i18n';
import {
  formatCompact,
  formatTimestamp,
  getPublishMethodLabel,
  toMillis,
} from '../lib/utils';
import type { GameScoreRecord, ReportRecord, ReviewRecord } from '../types';

const ScoreAvatar: React.FC<{ name: string; photoUrl?: string }> = ({ name, photoUrl }) => {
  const [failed, setFailed] = useState(false);
  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-9 w-9 rounded-full object-cover shrink-0 ring-1 ring-white/80 dark:ring-[#2A3350] bg-slate-200 dark:bg-slate-800"
      />
    );
  }
  return (
    <div className="h-9 w-9 rounded-full xr-gradient text-white font-display font-extrabold text-xs inline-flex items-center justify-center shrink-0">
      {(name || 'P').trim().charAt(0).toUpperCase() || 'P'}
    </div>
  );
};

export const ItemDetailsPage: React.FC = () => {
  const {
    route,
    navigate,
    items,
    activeCounts,
    likedIds,
    favoritedIds,
    handleToggleLike,
    handleToggleFavorite,
    firebaseUser,
    publicProfile,
    openAuthPrompt,
    isOwner,
    hasPerm,
    actorInfo,
    isUsingStarterPreview,
    showToast,
    patchItemStats,
    lang,
    openAiBot,
    openGameComments,
  } = useApp();
  const t = COPY[lang];
  const canModerate = isOwner || hasPerm('manageReviews');

  const item = useMemo(() => items.find((i) => i.id === route.id), [items, route.id]);
  const related = useMemo(
    () =>
      items
        .filter((i) => i.id !== item?.id && (i.categoryId === item?.categoryId || i.itemType === item?.itemType))
        .slice(0, 4),
    [items, item],
  );

  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [likedReviews, setLikedReviews] = useState<Set<string>>(new Set());
  const [myStars, setMyStars] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReportRecord['reason']>('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [rankTab, setRankTab] = useState<'today' | 'week' | 'all'>('all');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shotIdx, setShotIdx] = useState(0);
  const leaderboardRef = useRef<HTMLElement>(null);
  const shotsTrackRef = useRef<HTMLDivElement>(null);

  const previewSlides = useMemo(() => {
    if (!item) return [];
    const list = [...(item.screenshots || []), item.coverUrl, item.thumbnailUrl].filter(
      (u): u is string => Boolean(u && u.trim()),
    );
    return Array.from(new Set(list));
  }, [item]);

  const [gameScores, setGameScores] = useState<GameScoreRecord[]>([]);
  const [scoresLoading, setScoresLoading] = useState(false);

  const rankedGameScores = useMemo(() => {
    const now = Date.now();
    const filtered = gameScores.filter((s) => {
      if (rankTab === 'all') return true;
      const ms = toMillis(s.updatedAt || s.createdAt);
      if (!ms) return false;
      return rankTab === 'today' ? now - ms <= 86_400_000 : now - ms <= 7 * 86_400_000;
    });
    return [...filtered]
      .sort((a, b) => b.bestScore - a.bestScore || b.level - a.level)
      .slice(0, 10);
  }, [gameScores, rankTab]);

  useEffect(() => {
    if (!item || isUsingStarterPreview) {
      setReviews([]);
      setGameScores([]);
      return;
    }
    setScoresLoading(true);
    void fetchGameScores(item.id, 50)
      .then(setGameScores)
      .catch(() => setGameScores([]))
      .finally(() => setScoresLoading(false));
    void fetchItemReviews(item.id).then(setReviews).catch(() => setReviews([]));
    if (firebaseUser) {
      void fetchUserRating(firebaseUser.uid, item.id).then(setMyStars).catch(() => {});
      void fetchUserReviewLikes(firebaseUser.uid)
        .then((ids) => setLikedReviews(new Set(ids)))
        .catch(() => {});
    }
  }, [item, firebaseUser, isUsingStarterPreview]);

  if (!item) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-12 text-center">
        <h1 className="font-display text-xl font-bold">Listing not found</h1>
        <p className="mt-1 text-sm text-[#64748B]">This game may have been unpublished.</p>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="mt-4 rounded-xl xr-gradient px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const liked = likedIds.has(item.id);
  const favorited = favoritedIds.has(item.id);
  const livePlayers = activeCounts[item.id] ?? 0;
  const isPlayable = item.itemType === 'game' && Boolean(item.launchUrl);

  const handleShare = () => {
    setShareModalOpen(true);
  };

  const handleRate = async (stars: number) => {
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    if (isUsingStarterPreview) {
      showToast('Publish starter listings from the Owner Panel to save ratings.', 'info');
      return;
    }
    try {
      const updatedStats = await submitRating(firebaseUser.uid, item.id, stars);
      setMyStars(stars);
      patchItemStats(item.id, updatedStats);
      playSuccess();
      showToast(
        lang === 'bn'
          ? `${item.title}-কে ${stars}/5 স্টার দিয়েছো!`
          : `Rated ${item.title} ${stars}/5 stars.`,
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, lang === 'bn' ? 'রেটিং সেভ করা যায়নি।' : 'Could not save rating.'), 'error');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    if (publicProfile?.suspended) {
      showToast('Suspended accounts cannot submit reviews.', 'error');
      return;
    }
    if (isUsingStarterPreview) {
      showToast(
        lang === 'bn'
          ? 'রিভিউ সেভ করতে ওনার প্যানেল থেকে গেমগুলো পাবলিশ করুন।'
          : 'Publish starter listings from the Owner Panel to post comments.',
        'info',
      );
      return;
    }
    const safety = moderateComment(comment);
    if (!safety.ok) {
      showToast(lang === 'bn' ? safety.messageBn : safety.messageEn, 'error');
      return;
    }
    const chosenStars = myStars >= 1 ? myStars : 5;
    const knownExists = reviews.some((r) => r.userId === firebaseUser.uid);
    setSubmittingReview(true);
    try {
      const { review: saved, ratingStats } = await submitReview({
        userId: firebaseUser.uid,
        username: publicProfile?.displayName || publicProfile?.username || firebaseUser.displayName || 'Player',
        userPhotoUrl: publicProfile?.photoUrl || firebaseUser.photoURL || '',
        itemId: item.id,
        itemTitle: item.title,
        stars: chosenStars,
        comment: comment.trim(),
        knownExists,
      });
      setMyStars(chosenStars);
      setComment('');
      setReviews((prev) => {
        const idx = prev.findIndex((r) => r.userId === firebaseUser.uid);
        if (idx >= 0) {
          return prev.map((r, i) =>
            i === idx
              ? {
                  ...r,
                  stars: saved.stars,
                  comment: saved.comment,
                  username: saved.username,
                  userPhotoUrl: saved.userPhotoUrl,
                  updatedAt: saved.updatedAt,
                }
              : r,
          );
        }
        return [saved, ...prev];
      });
      if (ratingStats) {
        patchItemStats(item.id, ratingStats);
      }
      playSuccess();
      showToast(
        knownExists
          ? lang === 'bn' ? 'তোমার কমেন্ট আপডেট হয়েছে!' : 'Comment updated!'
          : lang === 'bn' ? 'তোমার সুন্দর কমেন্ট যোগ হয়েছে!' : 'Comment submitted!',
        'success',
      );
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, lang === 'bn' ? 'কমেন্ট পাঠানো যায়নি।' : 'Could not submit comment.'),
        'error',
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (rev: ReviewRecord) => {
    if (!actorInfo) return;
    try {
      await moderateReview(rev.id, 'delete', actorInfo);
      setReviews((prev) => prev.filter((r) => r.id !== rev.id));
      showToast(lang === 'bn' ? 'কমেন্টটি ডিলিট করা হয়েছে।' : 'Comment deleted.', 'success');
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, lang === 'bn' ? 'কমেন্ট ডিলিট করা যায়নি।' : 'Could not delete comment.'),
        'error',
      );
    }
  };

  const handleLikeReview = async (rev: ReviewRecord) => {
    if (!firebaseUser) {
      openAuthPrompt();
      return;
    }
    const already = likedReviews.has(rev.id);
    try {
      await toggleReviewLike(firebaseUser.uid, rev.id, already);
      setLikedReviews((prev) => {
        const next = new Set(prev);
        if (already) next.delete(rev.id);
        else next.add(rev.id);
        return next;
      });
      setReviews((prev) =>
        prev.map((r) =>
          r.id === rev.id ? { ...r, likesCount: Math.max(0, r.likesCount + (already ? -1 : 1)) } : r,
        ),
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not update vote.'), 'error');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !reportTargetId) return;
    try {
      await submitReport({
        reporterUid: firebaseUser.uid,
        targetType: 'review',
        targetId: reportTargetId,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTargetId(null);
      setReportDetails('');
      showToast('Report submitted for moderation review.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not submit report.'), 'error');
    }
  };

  const handleShotsScroll = () => {
    const el = shotsTrackRef.current;
    if (!el || previewSlides.length === 0) return;
    const cardW = el.clientWidth * 0.84;
    if (cardW <= 0) return;
    const idx = Math.round(el.scrollLeft / cardW);
    setShotIdx(Math.max(0, Math.min(previewSlides.length - 1, idx)));
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-6 max-w-4xl mx-auto">
      {/* Redesigned Hero Showcase (Screenshot 2 inspired, crisp X Rate theme) */}
      <section className="rounded-[28px] bg-white dark:bg-[#121629] border border-[#E5E8F0] dark:border-[#232A45] overflow-hidden shadow-md">
        <div className="relative h-60 sm:h-72 lg:h-80 w-full bg-[#0F1733]">
          <SafeImage
            src={item.coverUrl || item.thumbnailUrl}
            alt={item.title}
            title={item.title}
            fallbackTheme={item.fallbackTheme}
            lazy={false}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1022]/85 via-[#0D1022]/25 to-[#0D1022]/20" />

          {/* Floating Back Button */}
          <div className="absolute top-3.5 left-3.5 z-10">
            <BackButton floating label={lang === 'bn' ? 'ফিরে যাও' : 'Back'} />
          </div>

          {/* Floating Top Score / Rating Pill */}
          <div className="absolute bottom-3.5 left-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/65 backdrop-blur-md border border-amber-400/40 px-3 py-1.5 text-xs font-extrabold text-amber-300 shadow">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>
              {item.ratingCount > 0
                ? `${lang === 'bn' ? 'সেরা রেটিং' : 'Top Rating'} ${item.avgRating.toFixed(1)}`
                : `${formatCompact(item.totalPlays)} ${lang === 'bn' ? 'প্লে' : 'Plays'}`}
            </span>
          </div>

          {/* Top-right Favorite & Like quick icons */}
          <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleLike(item)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold backdrop-blur-md border transition ${
                liked
                  ? 'bg-[var(--xr-primary)] border-white/30 text-white'
                  : 'bg-black/50 border-white/20 text-white hover:bg-black/70'
              }`}
              aria-label={liked ? 'Unlike' : 'Like'}
            >
              <ThumbsUp className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
              <span className="tabular-nums">{formatCompact(item.likesCount)}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleToggleFavorite(item)}
              className={`h-8 w-8 inline-flex items-center justify-center rounded-full backdrop-blur-md border transition ${
                favorited
                  ? 'bg-rose-500 border-white/30 text-white'
                  : 'bg-black/50 border-white/20 text-white hover:bg-black/70'
              }`}
              aria-label={favorited ? 'Remove from favorites' : 'Save to favorites'}
            >
              <Heart className={`h-4 w-4 ${favorited ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-4">
          {/* Title & Tagline */}
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101323] dark:text-white leading-tight">
              {item.title}
            </h1>
            <p className="mt-1.5 text-sm sm:text-[15px] text-[#525B72] dark:text-slate-300 leading-relaxed">
              {item.shortDescription}
            </p>
          </div>

          {/* Unboxed Metadata Row with Icons */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm font-semibold text-[#525B72] dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-300">
              <Gamepad2 className="h-4 w-4" />
              {item.categoryName}
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-600">•</span>
            <span className="inline-flex items-center gap-1">
              <MonitorSmartphone className="h-3.5 w-3.5 text-sky-500" />
              {getPublishMethodLabel(item.publishMethod)}
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-600">•</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-purple-500" />
              {item.itemType === 'game' ? (lang === 'bn' ? 'ইনস্ট্যান্ট' : 'Instant') : `v${item.versionLabel || '1.0'}`}
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-600">•</span>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Gift className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'ফ্রি' : 'Free'}
            </span>
          </div>

          {/* Star Rating + Plays + Live Chip */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <div className="flex items-center gap-0.5 text-amber-500">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-4 w-4 ${
                      s <= Math.round(item.avgRating || 0)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono-num font-bold text-[#101323] dark:text-white">
                {item.ratingCount > 0 ? item.avgRating.toFixed(1) : 'New'}
              </span>
              <span className="text-xs text-[#64748B]">
                ({item.ratingCount} {lang === 'bn' ? 'টা রেটিং' : 'ratings'})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#101323] dark:text-white tabular-nums">
                <Users className="h-4 w-4 text-[var(--xr-primary)]" />
                {formatCompact(item.totalPlays)}+ {lang === 'bn' ? 'জন খেলেছে' : 'plays'}
              </span>
              {livePlayers > 0 && (
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-300/80 dark:border-emerald-500/45 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-200 tabular-nums shadow-xs">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="xr-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                  <span>
                    {lang === 'bn' ? `এখন ${livePlayers} জন খেলছে` : `${livePlayers} playing now`}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Maker Row Card */}
          <button
            type="button"
            onClick={() =>
              openAiBot(
                lang === 'bn'
                  ? `"${item.title}" গেম সম্পর্কে সংক্ষেপে বলো ও কীভাবে খেলব জানাও।`
                  : `Tell me about "${item.title}" and how to play it.`,
              )
            }
            className="xr-btn-press w-full flex items-center justify-between gap-3 rounded-2xl bg-[#F4F6FA] dark:bg-white/6 border border-[#E5E8F0] dark:border-white/10 px-3.5 py-2.5 hover:border-[var(--xr-primary)] transition text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-full overflow-hidden border border-white/60 bg-white shrink-0">
                <SafeImage
                  src={item.logoUrl || item.thumbnailUrl}
                  alt={item.developerName}
                  fallbackTheme={item.fallbackTheme}
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#101323] dark:text-white truncate">
                  {item.developerName}
                </p>
                {item.aiToolOrigin && (
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                    {lang === 'bn' ? 'নির্মাতা •' : 'Built with'} {item.aiToolOrigin}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="h-8 w-8 rounded-full xr-gradient text-white inline-flex items-center justify-center shadow-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              <ChevronRight className="h-4 w-4 text-[#94A3B8]" />
            </div>
          </button>

          {/* Bold Primary CTA Button (Screenshot 2 warm amber style) */}
          <div className="space-y-3 pt-1">
            {isPlayable ? (
              <button
                type="button"
                onClick={() => {
                  playPlay();
                  navigate({ page: 'play', id: item.id });
                }}
                className="xr-btn-press w-full flex items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#FCD34D] via-[#FBBF24] to-[#F59E0B] hover:brightness-105 px-6 py-4 text-[#111827] shadow-lg shadow-amber-500/25 transition"
              >
                <Play className="h-5 w-5 fill-current shrink-0" />
                <div className="text-left leading-tight">
                  <p className="font-display text-base sm:text-lg font-extrabold">
                    {lang === 'bn' ? 'এখনই খেলো' : 'Play Now'}
                  </p>
                  <p className="text-[11px] sm:text-xs font-semibold text-[#111827]/80">
                    {lang === 'bn' ? 'ব্রাউজারেই, ইনস্টল লাগবে না' : 'Instant play in browser, no install'}
                  </p>
                </div>
              </button>
            ) : (
              <div className="w-full text-center rounded-2xl bg-slate-100 dark:bg-slate-800 px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {item.releaseStatus === 'beta' ? 'Beta Build Coming Soon' : 'Launch URL Pending'}
              </div>
            )}

            {/* Friend Challenge Share & Leaderboard Pills */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleShare}
                className="xr-btn-press inline-flex items-center gap-2 rounded-full xr-gradient px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:opacity-95 transition"
              >
                <Share2 className="h-4 w-4" />
                <span>{lang === 'bn' ? 'চ্যালেঞ্জ শেয়ার' : 'Challenge Friends'}</span>
              </button>
              <button
                type="button"
                onClick={() => leaderboardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="xr-btn-press inline-flex items-center gap-2 rounded-full border border-[#D8DCE8] dark:border-white/18 bg-[#F8FAFF] dark:bg-white/6 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#1E293B] dark:text-white hover:border-amber-400 transition"
              >
                <Trophy className="h-4 w-4 text-amber-500" />
                <span>{lang === 'bn' ? 'লিডারবোর্ড' : 'Leaderboard'}</span>
              </button>
              <span className="ml-auto text-[11px] font-medium text-[#64748B] hidden sm:inline">
                {lang === 'bn' ? 'আমার স্কোর হারাতে পারবে? লিংক পাঠাও!' : 'Share link & dare friends to beat you!'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Horizontal Swipeable Screenshots Carousel (Screenshot 2 style) */}
      {previewSlides.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
              <span className="h-5 w-1 rounded-full bg-amber-400 shrink-0" />
              <span>{lang === 'bn' ? 'স্ক্রিনশট' : 'Screenshots'}</span>
            </h2>
            <span className="font-mono-num text-xs font-bold text-[#64748B]">
              {shotIdx + 1} / {previewSlides.length}
            </span>
          </div>

          <div
            ref={shotsTrackRef}
            onScroll={handleShotsScroll}
            className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
          >
            {previewSlides.map((shot, i) => (
              <button
                key={`slide-${i}`}
                type="button"
                onClick={() => setLightboxImg(shot)}
                className="snap-start shrink-0 w-[86%] sm:w-[62%] aspect-[16/9] rounded-2xl overflow-hidden border border-[#E5E8F0] dark:border-[#232A45] bg-[#0F1733] shadow-sm hover:opacity-95 transition"
              >
                <SafeImage
                  src={shot}
                  alt={`${item.title} screenshot ${i + 1}`}
                  fallbackTheme={item.fallbackTheme}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>

          {previewSlides.length > 1 && (
            <div className="flex items-center justify-center gap-1.5">
              {previewSlides.map((_, i) => (
                <button
                  key={`dot-${i}`}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => {
                    const el = shotsTrackRef.current;
                    if (!el) return;
                    el.scrollTo({ left: i * el.clientWidth * 0.84, behavior: 'smooth' });
                    setShotIdx(i);
                  }}
                  className={`h-1.5 rounded-full transition-all ${
                    i === shotIdx ? 'w-6 bg-amber-400' : 'w-1.5 bg-slate-300 dark:bg-slate-600'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main Content + Metadata Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Dedicated Per-Game Score Leaderboard */}
          <section ref={leaderboardRef} className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 sm:p-6 space-y-4 scroll-mt-20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
                  <span className="h-5 w-1 rounded-full bg-amber-400 shrink-0" />
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <span>{lang === 'bn' ? `${item.title} লিডারবোর্ড` : `${item.title} Leaderboard`}</span>
                </h2>
                <p className="text-[11px] text-[#64748B] mt-0.5 pl-3">
                  {lang === 'bn' ? 'এই গেমের সর্বোচ্চ স্কোর পয়েন্ট অনুযায়ী' : 'Ranked by highest score points in this game'}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-full bg-[#F4F6FA] dark:bg-[#182035] p-1">
                {(
                  [
                    { id: 'today', label: t.tabToday },
                    { id: 'week', label: t.tabWeek },
                    { id: 'all', label: t.tabAll },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRankTab(tab.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                      rankTab === tab.id
                        ? 'bg-white dark:bg-[#121726] text-[#101323] dark:text-white shadow-xs'
                        : 'text-[#64748B] hover:text-[#101323] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {scoresLoading ? (
              <div className="rounded-2xl bg-[#F8F9FD] dark:bg-[#171E33] px-4 py-6 text-center text-xs text-[#64748B]">
                {lang === 'bn' ? 'স্কোর লোড হচ্ছে…' : 'Loading scores…'}
              </div>
            ) : rankedGameScores.length === 0 ? (
              <div className="rounded-2xl bg-[#F8F9FD] dark:bg-[#171E33] px-4 py-6 text-center space-y-2.5">
                <p className="text-xs sm:text-sm text-[#64748B]">
                  {lang === 'bn'
                    ? 'এই গেমে এখনো কোনো স্কোর রেকর্ড হয়নি। এখনই খেলে প্রথম #১ হও!'
                    : 'No scores recorded for this game yet. Play now to claim #1!'}
                </p>
                {isPlayable && (
                  <button
                    type="button"
                    onClick={() => {
                      playPlay();
                      navigate({ page: 'play', id: item.id });
                    }}
                    className="xr-btn-press inline-flex items-center gap-1.5 rounded-full xr-gradient px-4 py-2 text-xs font-extrabold text-white shadow-sm"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{lang === 'bn' ? 'এখনই খেলো' : 'Play Now'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {rankedGameScores.map((entry, idx) => {
                  const isMe = firebaseUser?.uid === entry.userId;
                  return (
                    <div
                      key={`score-${entry.id}`}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                        isMe
                          ? 'bg-purple-50/75 dark:bg-purple-950/30 border-purple-300/70 dark:border-purple-600/50'
                          : 'bg-[#F8F9FD] dark:bg-[#171E33] border-[#EEF0F6] dark:border-[#232B42]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`h-7 w-7 rounded-full font-mono-num text-xs font-extrabold inline-flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-amber-400 text-[#101323]'
                              : idx === 1
                              ? 'bg-slate-300 text-[#101323]'
                              : idx === 2
                              ? 'bg-orange-300 text-[#101323]'
                              : 'bg-slate-200 dark:bg-[#232B42] text-[#475569] dark:text-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <ScoreAvatar name={entry.displayName} photoUrl={entry.photoUrl} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-[#101323] dark:text-white truncate">
                              {entry.displayName}
                            </p>
                            <span className="rounded-md bg-purple-100 dark:bg-purple-900/50 text-[var(--xr-primary)] dark:text-purple-200 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums shrink-0">
                              Lv.{entry.level}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {lang === 'bn' ? `${entry.playsCount} বার খেলেছে` : `${entry.playsCount} plays`}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono-num text-sm font-extrabold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                        <Trophy className="h-3.5 w-3.5 text-amber-500" />
                        {entry.bestScore.toLocaleString()} {lang === 'bn' ? 'পয়েন্ট' : 'pts'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* About */}
          <section className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6">
            <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
              <span className="h-5 w-1 rounded-full xr-gradient shrink-0" />
              <span>{lang === 'bn' ? `${item.title} ${t.aboutTitle}` : `${t.aboutTitle} ${item.title}`}</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4B5565] dark:text-slate-300 whitespace-pre-line">
              {item.fullDescription || item.shortDescription}
            </p>
            {item.tags.length > 0 && (
              <p className="mt-4 pt-3 border-t border-[#F0F2F7] dark:border-[#1E253B] text-xs text-[#64748B]">
                Tags: {item.tags.join(' · ')}
              </p>
            )}
          </section>

          {/* Ratings & Comments */}
          <section className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-[var(--xr-primary)]" />
                  <span>{lang === 'bn' ? `কমেন্ট ও রিভিউ (${reviews.length})` : `Comments & Reviews (${reviews.length})`}</span>
                </h2>
                <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'bn'
                      ? 'খারাপ/নেগেটিভ শব্দ অটো-ব্লক করা হয় — ভদ্র ও সুন্দর কমেন্ট করুন।'
                      : 'Safe filter enabled — rude or negative comments are auto-blocked.'}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1" aria-label="Rate this game">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => void handleRate(star)}
                    className="p-1 hover:scale-110 transition"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= myStars
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const liveCheck = comment.trim().length > 0 ? moderateComment(comment) : { ok: true, messageBn: '', messageEn: '' };
              const chips = lang === 'bn' ? POSITIVE_QUICK_COMMENTS_BN : POSITIVE_QUICK_COMMENTS_EN;
              return (
                <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-2.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {chips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setComment(chip)}
                        className="whitespace-nowrap rounded-full bg-[#F4F6FA] dark:bg-[#192138] border border-[#E5E8F0] dark:border-[#26304E] px-3 py-1 text-[11px] font-semibold text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] transition"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={comment}
                    maxLength={500}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={
                      firebaseUser
                        ? lang === 'bn'
                          ? 'এই গেম সম্পর্কে একটি সুন্দর কমেন্ট লেখো...'
                          : 'Share a friendly comment about this game...'
                        : lang === 'bn'
                        ? 'কমেন্ট ও লাইক দিতে প্রথমে লগইন করো...'
                        : 'Sign in to leave a rating and comment...'
                    }
                    className={`w-full rounded-2xl bg-[#F4F6FA] dark:bg-[#182035] border p-3 text-sm text-[#101323] dark:text-white outline-none resize-none transition ${
                      !liveCheck.ok
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-[#E5E8F0] dark:border-[#232A40] focus:border-[var(--xr-primary)]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {!liveCheck.ok ? (
                      <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                        {lang === 'bn' ? liveCheck.messageBn : liveCheck.messageEn}
                      </span>
                    ) : (
                      <span className="text-xs text-[#64748B]">
                        {lang === 'bn'
                          ? 'প্রতি গেমে ১টি কমেন্ট রাখা যায় (যেকোনো সময় আপডেট করতে পারবে)।'
                          : 'One active comment per game (update anytime).'}
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={submittingReview || !liveCheck.ok}
                      className="xr-btn-press rounded-xl xr-gradient px-4 py-2 text-xs font-extrabold text-white disabled:opacity-45 whitespace-nowrap"
                    >
                      {submittingReview
                        ? lang === 'bn' ? 'পাঠানো হচ্ছে...' : 'Saving...'
                        : lang === 'bn' ? 'কমেন্ট পাঠাও' : 'Post Comment'}
                    </button>
                  </div>
                </form>
              );
            })()}

            <div className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
              {reviews.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#64748B]">
                  {lang === 'bn'
                    ? `এখনো কোনো কমেন্ট নেই। ${item.title}-এ প্রথম সুন্দর কমেন্টটি তুমি দাও!`
                    : `No comments yet. Be the first to comment on ${item.title}!`}
                </p>
              ) : (
                reviews.map((rev) => {
                  const revLiked = likedReviews.has(rev.id);
                  return (
                    <div key={rev.id} className="py-4 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ScoreAvatar name={rev.username} photoUrl={rev.userPhotoUrl} />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#101323] dark:text-white truncate">
                              {rev.username}
                            </p>
                            <p className="text-xs text-[#64748B] flex items-center gap-1">
                              <span className="text-amber-500">{'★'.repeat(Math.max(1, Math.min(5, Math.round(rev.stars))))}</span>
                              <span>· {formatTimestamp(rev.updatedAt || rev.createdAt)}</span>
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleLikeReview(rev)}
                            className={`xr-btn-press inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                              revLiked
                                ? 'bg-rose-50 dark:bg-rose-950/45 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-700/50'
                                : 'text-[#64748B] hover:text-rose-500 border border-[#E5E8F0] dark:border-[#242C44]'
                            }`}
                          >
                            <ThumbsUp className={`h-3.5 w-3.5 ${revLiked ? 'fill-current' : ''}`} />
                            <span className="tabular-nums">{rev.likesCount}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!firebaseUser) openAuthPrompt();
                              else setReportTargetId(rev.id);
                            }}
                            className="p-1.5 rounded-full text-[#94A3B8] hover:text-amber-500"
                            aria-label="Report comment"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                          {canModerate && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteReview(rev)}
                              className="p-1.5 rounded-full text-[#94A3B8] hover:text-red-600"
                              aria-label="Delete comment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-[#4B5565] dark:text-slate-300 leading-relaxed pl-11 break-words">
                        {rev.comment}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Metadata Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#101323] dark:text-white">
              Listing Details
            </h3>
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-[#64748B] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#64748B]">Release Date</dt>
                  <dd className="font-medium text-[#101323] dark:text-white">{item.releaseDate || '—'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-[#64748B] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#64748B]">Last Updated</dt>
                  <dd className="font-medium text-[#101323] dark:text-white">{formatTimestamp(item.updatedAt)}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MonitorSmartphone className="h-4 w-4 text-[#64748B] mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-[#64748B]">Supported Devices</dt>
                  <dd className="font-medium text-[#101323] dark:text-white">
                    {item.supportedDevices.join(', ') || 'Web Browser'}
                  </dd>
                </div>
              </div>
              {item.aiToolOrigin && (
                <div className="flex items-start gap-2.5">
                  <Cpu className="h-4 w-4 text-[#64748B] mt-0.5 shrink-0" />
                  <div>
                    <dt className="text-xs text-[#64748B]">Development Platform</dt>
                    <dd className="font-medium text-[#101323] dark:text-white">{item.aiToolOrigin}</dd>
                  </div>
                </div>
              )}
              {item.fileSizeLabel && (
                <div>
                  <dt className="text-xs text-[#64748B]">Package Size</dt>
                  <dd className="font-medium text-[#101323] dark:text-white">{item.fileSizeLabel}</dd>
                </div>
              )}
            </dl>
          </div>
        </aside>
      </div>

      {/* Related Games */}
      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[#101323] dark:text-white">
            {lang === 'bn' ? 'আরও দারুণ গেম' : 'Related Games'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((r) => (
              <ItemCard key={r.id} item={r} />
            ))}
          </div>
        </section>
      )}

      {/* Lightbox */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxImg(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImg(null)}
            className="absolute right-4 top-4 p-2 rounded-full bg-white/20 text-white hover:bg-white/30"
            aria-label="Close gallery"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImg}
            alt="Screenshot preview"
            referrerPolicy="no-referrer"
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Report Modal */}
      {reportTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={(e) => void handleReportSubmit(e)}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Report Review</h3>
              <button type="button" onClick={() => setReportTargetId(null)} className="p-1 text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Reason</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ReportRecord['reason'])}
                className="mt-1 w-full h-10 rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F6F7FB] dark:bg-[#182035] px-3 text-sm"
              >
                <option value="spam">Spam or promotion</option>
                <option value="inappropriate">Inappropriate language</option>
                <option value="harassment">Harassment</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Details</label>
              <textarea
                rows={3}
                maxLength={500}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Tell our moderators what happened..."
                className="mt-1 w-full rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F6F7FB] dark:bg-[#182035] p-3 text-sm resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTargetId(null)}
                className="rounded-xl border border-[#E5E8F0] dark:border-[#232A40] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white">
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Sticky Mobile Action Bar (screenshot-5 style) */}
      <div className="lg:hidden fixed bottom-16 inset-x-0 z-30 bg-white/95 dark:bg-[#0E1220]/95 backdrop-blur-md border-t border-[#E5E8F0] dark:border-[#232A40] px-3 py-2.5 flex items-center gap-2">
        {isPlayable ? (
          <button
            type="button"
            onClick={() => navigate({ page: 'play', id: item.id })}
            className="xr-btn-press flex-1 inline-flex items-center justify-center gap-2 rounded-full xr-gradient h-11 text-sm font-extrabold text-white shadow-md"
          >
            <Play className="h-4 w-4 fill-current" />
            {t.playNow}
          </button>
        ) : (
          <span className="flex-1 inline-flex items-center justify-center rounded-full bg-slate-200 dark:bg-[#1E263B] h-11 text-sm font-bold text-[#64748B]">
            {lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming Soon'}
          </span>
        )}
        <button
          type="button"
          onClick={() => openGameComments(item)}
          className="xr-btn-press inline-flex items-center justify-center rounded-full border border-[#E5E8F0] dark:border-[#2A3350] bg-white dark:bg-[#182035] h-11 w-11 text-[var(--xr-primary)] dark:text-purple-300 shrink-0"
          aria-label={lang === 'bn' ? 'কমেন্ট দেখো' : 'Comments'}
        >
          <MessageCircle className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="xr-btn-press inline-flex items-center justify-center rounded-full border border-[#E5E8F0] dark:border-[#2A3350] bg-white dark:bg-[#182035] h-11 w-11 text-[#334155] dark:text-slate-200 shrink-0"
          aria-label="Share challenge"
        >
          <Share2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() =>
            openAiBot(
              lang === 'bn'
                ? `"${item.title}" সম্পর্কে সংক্ষেপে বলো।`
                : `Tell me about "${item.title}".`,
            )
          }
          className="xr-btn-press inline-flex items-center justify-center gap-1.5 rounded-full border border-[#DDD6FE] dark:border-[#4C1D95] bg-purple-50 dark:bg-purple-950/40 px-3.5 h-11 text-xs font-bold text-[#5B21B6] dark:text-purple-200 shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.askAiAboutThis}</span>
          <span className="sm:hidden">AI</span>
        </button>
      </div>

      {shareModalOpen && (
        <ShareCardModal
          item={item}
          lang={lang}
          onClose={() => setShareModalOpen(false)}
          onCopied={(msg) => showToast(msg, 'success')}
        />
      )}
    </div>
  );
};
