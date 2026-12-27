import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Heart, MessageCircle, Play, Star, ThumbsUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCompact } from '../lib/utils';
import type { CatalogItem } from '../types';
import { SafeImage } from './SafeImage';

interface ItemCardProps {
  item: CatalogItem;
}

export const ItemCard: React.FC<ItemCardProps> = React.memo(({ item }) => {
  const {
    navigate,
    likedIds,
    favoritedIds,
    activeCounts,
    handleToggleLike,
    handleToggleFavorite,
    openGameComments,
    lang,
  } = useApp();

  const liked = likedIds.has(item.id);
  const favorited = favoritedIds.has(item.id);
  const livePlayers = activeCounts[item.id] ?? 0;

  const previewFrames = useMemo(() => {
    const raw = [item.thumbnailUrl, item.coverUrl, ...(item.screenshots || [])].filter(
      (u): u is string => Boolean(u && u.trim()),
    );
    return Array.from(new Set(raw));
  }, [item.thumbnailUrl, item.coverUrl, item.screenshots]);

  const [previewing, setPreviewing] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);

  useEffect(() => {
    if (!previewing || previewFrames.length <= 1) {
      setFrameIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % previewFrames.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [previewing, previewFrames.length]);

  const activeImgSrc = previewing && previewFrames[frameIdx] ? previewFrames[frameIdx] : item.thumbnailUrl;
  const isPlayableGame = Boolean(item.launchUrl);

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlayableGame) {
      navigate({ page: 'play', id: item.id });
    } else {
      navigate({ page: 'details', id: item.id });
    }
  };

  return (
    <article
      onClick={() => navigate({ page: 'details', id: item.id })}
      className="group flex flex-col h-full rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] overflow-hidden xr-card-hover hover:border-[var(--xr-primary)]/50 cursor-pointer"
    >
      {/* Thumbnail with smooth mini-trailer auto-slide preview */}
      <div
        onMouseEnter={() => {
          if (previewFrames.length > 1) setPreviewing(true);
        }}
        onMouseLeave={() => setPreviewing(false)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEFF5] dark:bg-[#1A2136]"
      >
        <SafeImage
          key={previewing ? `pv-${frameIdx}` : 'thumb'}
          src={activeImgSrc}
          alt={item.title}
          title={item.title}
          fallbackTheme={item.fallbackTheme}
          className={`h-full w-full transition-transform duration-500 ${
            previewing ? 'xr-preview-zoom' : 'group-hover:scale-[1.05]'
          }`}
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

        {/* Mini Trailer Preview toggle & live frame dots */}
        {previewFrames.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewing((p) => !p);
              }}
              className={`xr-btn-press absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm transition ${
                previewing
                  ? 'xr-gradient text-white'
                  : 'bg-black/55 text-white/95 hover:bg-black/75 backdrop-blur-xs'
              }`}
              aria-label={previewing ? 'Stop preview' : 'Preview screenshots'}
            >
              <Eye className="h-3 w-3" />
              <span>
                {previewing
                  ? `${frameIdx + 1}/${previewFrames.length}`
                  : lang === 'bn' ? 'প্রিভিউ' : 'Trailer'}
              </span>
            </button>

            {previewing && (
              <div className="absolute inset-x-0 bottom-2.5 flex items-center justify-center gap-1 pointer-events-none z-10">
                {previewFrames.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === frameIdx ? 'w-4 bg-white shadow-sm' : 'w-1.5 bg-white/50'
                    }`}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* Favorite button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleToggleFavorite(item);
          }}
          className={`xr-btn-press absolute right-2.5 top-2.5 h-8 w-8 rounded-full inline-flex items-center justify-center shadow-sm transition ${
            favorited
              ? 'bg-rose-500 text-white'
              : 'bg-white/95 dark:bg-[#0F1422]/90 text-[#334155] dark:text-slate-200 hover:bg-white'
          }`}
          aria-label={favorited ? 'Remove from favorites' : 'Add to favorites'}
        >
          <Heart className={`h-4 w-4 ${favorited ? 'fill-current' : ''}`} />
        </button>

        {/* Bottom overlay icon + real active player count if active */}
        <div className="absolute left-2.5 right-2.5 bottom-2.5 flex items-center justify-between gap-2">
          <div className="h-9 w-9 rounded-xl overflow-hidden border border-white/60 shadow-sm bg-white shrink-0 transition-transform duration-300 group-hover:scale-105">
            <SafeImage
              src={item.logoUrl || item.thumbnailUrl}
              alt={`${item.title} icon`}
              fallbackTheme={item.fallbackTheme}
              className="h-full w-full"
            />
          </div>
          {livePlayers > 0 && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/88 border border-emerald-400/55 pl-2 pr-2.5 py-0.5 text-[11px] font-bold text-emerald-100 tabular-nums backdrop-blur-xs shadow-md"
              aria-label={lang === 'bn' ? `এখন ${livePlayers} জন খেলছে` : `${livePlayers} playing now`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="xr-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span>{lang === 'bn' ? `${livePlayers} খেলছে` : `${livePlayers} live`}</span>
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-3.5">
        <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 truncate">
          {item.categoryName}
          <span aria-hidden="true"> · </span>
          {item.releaseStatus === 'live' ? 'Playable' : item.releaseStatus === 'beta' ? 'Beta' : 'Preview'}
        </p>

        <h3 className="mt-1 font-display text-[15px] font-bold text-[#101323] dark:text-white truncate">
          {item.title}
        </h3>

        <p className="mt-1 text-xs text-[#525B72] dark:text-slate-400 line-clamp-2 leading-relaxed flex-1">
          {item.shortDescription}
        </p>

        {/* Metrics row */}
        <div className="mt-3 pt-2.5 border-t border-[#F0F2F7] dark:border-[#1E253B] flex items-center justify-between gap-2 text-xs text-[#525B72] dark:text-slate-400 tabular-nums">
          <div className="flex items-center gap-1">
            <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
            <span className="font-semibold text-[#101323] dark:text-white">
              {item.ratingCount > 0 ? item.avgRating.toFixed(1) : 'New'}
            </span>
            {item.ratingCount > 0 && (
              <span className="text-[#94A3B8]">({formatCompact(item.ratingCount)})</span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <span>{formatCompact(item.totalPlays)} plays</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleToggleLike(item);
              }}
              className={`inline-flex items-center gap-1 transition ${
                liked ? 'text-[var(--xr-primary)] font-semibold' : 'hover:text-[#101323] dark:hover:text-white'
              }`}
              aria-label={liked ? 'Unlike' : 'Like'}
            >
              <ThumbsUp className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
              <span>{formatCompact(item.likesCount)}</span>
            </button>
          </div>
        </div>

        {/* Play + Comments Action Row */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className={`xr-btn-press flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 text-xs font-semibold transition whitespace-nowrap ${
              isPlayableGame
                ? 'xr-gradient text-white shadow-xs hover:opacity-95'
                : 'bg-[#F1F3F9] dark:bg-[#1C243B] text-[#1E293B] dark:text-slate-100 hover:bg-[#E2E8F0] dark:hover:bg-[#26314F]'
            }`}
          >
            {isPlayableGame ? (
              <>
                <Play className="h-3.5 w-3.5 fill-current" /> {lang === 'bn' ? 'এখনই খেলো' : 'Play Now'}
              </>
            ) : (
              lang === 'bn' ? 'বিস্তারিত দেখো' : 'View Details'
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openGameComments(item);
            }}
            className="xr-btn-press h-[34px] px-2.5 rounded-xl border border-[#E5E8F0] dark:border-[#262E48] bg-[#F8F9FD] dark:bg-[#182035] text-[#475569] dark:text-slate-200 hover:border-[var(--xr-primary)] hover:text-[var(--xr-primary)] inline-flex items-center justify-center gap-1 text-xs font-bold transition shrink-0"
            aria-label={lang === 'bn' ? `${item.title} কমেন্ট দেখো বা লিখো` : `Comments for ${item.title}`}
            title={lang === 'bn' ? 'কমেন্ট' : 'Comments'}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {item.ratingCount > 0 && (
              <span className="tabular-nums text-[11px]">{formatCompact(item.ratingCount)}</span>
            )}
          </button>
        </div>
      </div>
    </article>
  );
});

ItemCard.displayName = 'ItemCard';
