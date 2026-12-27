import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gamepad2,
  LayoutGrid,
  Play,
  Sparkles,
  Star,
  Trophy,
  Users,
  Heart,
} from 'lucide-react';
import { AiBotMascot } from '../components/AiBotMascot';
import { ItemCard } from '../components/ItemCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { COPY } from '../lib/i18n';
import { getStreakState } from '../lib/streaks';
import { formatCompact, toMillis } from '../lib/utils';
import type { CatalogItem } from '../types';

export const HomePage: React.FC = () => {
  const {
    siteSettings,
    items,
    categories,
    dataLoading,
    activeCounts,
    navigate,
    lang,
    openAiBot,
  } = useApp();

  const streak = useMemo(() => getStreakState(), []);

  const t = COPY[lang];
  const games = useMemo(() => items.filter((i) => i.itemType === 'game'), [items]);

  const heroSlides = useMemo(() => {
    const featured = games.filter((i) => i.featured);
    const pool = featured.length > 0 ? featured : games;
    return pool.slice(0, 6);
  }, [games]);

  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPausedUntil, setHeroPausedUntil] = useState(0);
  const heroDragStartX = useRef<number | null>(null);
  const heroDragStartY = useRef<number | null>(null);
  const heroDidSwipe = useRef(false);
  const carouselRef = useRef<HTMLDivElement>(null);
  const reelARef = useRef<HTMLDivElement>(null);
  const reelBRef = useRef<HTMLDivElement>(null);
  const reelPausedRef = useRef(false);

  const stepHero = (dir: -1 | 1) => {
    if (heroSlides.length <= 1) return;
    setHeroIdx((prev) => (prev + dir + heroSlides.length) % heroSlides.length);
    setHeroPausedUntil(Date.now() + 7000);
  };

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      if (Date.now() < heroPausedUntil) return;
      setHeroIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroPausedUntil]);

  useEffect(() => {
    if (heroIdx >= heroSlides.length) setHeroIdx(0);
  }, [heroIdx, heroSlides.length]);

  // Smooth gentle auto-scroll for Spotlight Reels that still lets fingers freely scroll horizontally
  useEffect(() => {
    const a = reelARef.current;
    const b = reelBRef.current;
    if (!a && !b) return;
    let rafId = 0;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    if (b && b.scrollWidth > b.clientWidth) {
      b.scrollLeft = Math.floor(b.scrollWidth / 3);
    }

    const tick = () => {
      if (!reelPausedRef.current) {
        if (a && a.scrollWidth > a.clientWidth) {
          a.scrollLeft += 0.55;
          if (a.scrollLeft >= a.scrollWidth / 2) {
            a.scrollLeft = 0;
          }
        }
        if (b && b.scrollWidth > b.clientWidth) {
          b.scrollLeft -= 0.5;
          if (b.scrollLeft <= 2) {
            b.scrollLeft = b.scrollWidth / 2;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [games.length]);

  const pauseReelsBriefly = () => {
    reelPausedRef.current = true;
  };
  const resumeReels = () => {
    window.setTimeout(() => {
      reelPausedRef.current = false;
    }, 1800);
  };

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    heroDragStartX.current = e.touches[0].clientX;
    heroDragStartY.current = e.touches[0].clientY;
    heroDidSwipe.current = false;
    setHeroPausedUntil(Date.now() + 6000);
  };
  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (heroDragStartX.current === null || heroDragStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - heroDragStartX.current;
    const dy = e.changedTouches[0].clientY - heroDragStartY.current;
    heroDragStartX.current = null;
    heroDragStartY.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      heroDidSwipe.current = true;
      stepHero(dx < 0 ? 1 : -1);
    }
  };
  const handleHeroPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    heroDragStartX.current = e.clientX;
    heroDragStartY.current = e.clientY;
    heroDidSwipe.current = false;
  };
  const handleHeroPointerUp = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || heroDragStartX.current === null) return;
    const dx = e.clientX - heroDragStartX.current;
    heroDragStartX.current = null;
    heroDragStartY.current = null;
    if (Math.abs(dx) > 45) {
      heroDidSwipe.current = true;
      stepHero(dx < 0 ? 1 : -1);
    }
  };

  const activeHero = heroSlides[heroIdx] || games[0];

  const featuredGames = useMemo(() => games.filter((g) => g.featured), [games]);
  const popularGames = useMemo(
    () => [...games].sort((a, b) => b.likesCount + b.totalPlays - (a.likesCount + a.totalPlays)),
    [games],
  );
  const trendingGames = useMemo(
    () =>
      [...games].sort(
        (a, b) =>
          (activeCounts[b.id] || 0) * 10 + b.totalPlays + b.likesCount -
          ((activeCounts[a.id] || 0) * 10 + a.totalPlays + a.likesCount),
      ),
    [games, activeCounts],
  );
  const newReleases = useMemo(
    () => [...games].sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || '')),
    [games],
  );
  const mostPlayed = useMemo(
    () => [...games].sort((a, b) => b.totalPlays - a.totalPlays),
    [games],
  );
  const topRated = useMemo(
    () => [...games].sort((a, b) => b.avgRating - a.avgRating || b.ratingCount - a.ratingCount),
    [games],
  );
  const recentlyAdded = useMemo(
    () => [...games].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
    [games],
  );
  const recommended = useMemo(() => games.filter((i) => i.isRecommended), [games]);

  const weeklyRanked = useMemo(
    () =>
      [...games].sort(
        (a, b) =>
          b.totalPlays * 2 + b.likesCount * 3 + b.avgRating * 10 -
          (a.totalPlays * 2 + a.likesCount * 3 + a.avgRating * 10),
      ),
    [games],
  );
  const tournamentSpotlight = weeklyRanked[0] || games[0];

  const totalActiveNow = Object.values(activeCounts).reduce((sum, n) => sum + n, 0);
  const totalPlaysAll = games.reduce((sum, i) => sum + i.totalPlays, 0);

  const ribbonRowA = useMemo(() => {
    const base = games.slice(0, 8);
    if (base.length === 0) return [];
    const filled = base.length < 4 ? [...base, ...base, ...base] : base;
    return [...filled, ...filled];
  }, [games]);

  const ribbonRowB = useMemo(() => {
    const base = [...games].reverse().slice(0, 8);
    if (base.length === 0) return [];
    const filled = base.length < 4 ? [...base, ...base, ...base] : base;
    return [...filled, ...filled];
  }, [games]);

  const scrollLiveCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const renderSection = (
    key: string,
    title: string,
    list: CatalogItem[],
    enabled: boolean,
    seeAllSection: string,
    icon?: React.ReactNode,
  ) => {
    if (!enabled || list.length === 0) return null;
    const shown = list.slice(0, 4);
    return (
      <section key={key} className="xr-below-fold space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
            <span className="h-5 w-1 rounded-full xr-gradient shrink-0" aria-hidden="true" />
            {icon}
            <span>{title}</span>
          </h2>
          <button
            type="button"
            onClick={() => navigate({ page: 'section', section: seeAllSection })}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[var(--xr-primary)] hover:underline whitespace-nowrap shrink-0"
          >
            {t.seeAll}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {shown.map((item, idx) => (
            <div
              key={`${key}-${item.id}`}
              className="xr-anim-fade-up h-full"
              style={{ animationDelay: `${idx * 55}ms` }}
            >
              <ItemCard item={item} />
            </div>
          ))}
        </div>
      </section>
    );
  };

  if (dataLoading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-80 sm:h-96 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-36 rounded-3xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-36 rounded-3xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-9">
      {/* Compact Daily Play Streak Chip (clean spacing — never overlaps hero card) */}
      {streak.currentStreak >= 1 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => navigate({ page: 'profile' })}
            className="xr-btn-press inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#141A2E] border border-amber-300/90 dark:border-amber-500/50 px-4 py-1.5 text-xs font-extrabold text-[#101323] dark:text-white shadow-sm"
          >
            <Flame className="h-4 w-4 text-orange-500 shrink-0" />
            <span>
              {lang === 'bn'
                ? `${streak.currentStreak} দিনের প্লে স্ট্রিক • ব্যাজ দেখো`
                : `${streak.currentStreak}-Day Play Streak • View Badges`}
            </span>
          </button>
        </div>
      )}

      {/* Centered Hero Showcase + Auto-Sliding Featured Game Card */}
      <section className="relative overflow-hidden rounded-[28px] bg-white/92 dark:from-[#13182B] dark:via-[#111528] dark:to-[#0C101E] dark:bg-gradient-to-b border border-white/90 dark:border-[#232A40] px-4 pt-6 pb-6 sm:px-8 sm:pt-9 sm:pb-8 shadow-sm">
        {/* Soft ambient decorative glow (lighter blur for smoother mobile FPS) */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-[440px] rounded-full bg-gradient-to-r from-[#EC4899]/16 via-[#7C3AED]/16 to-[#0EA5E9]/16 blur-2xl"
          aria-hidden="true"
        />

        <div className="relative z-10 text-center max-w-2xl mx-auto">
          <button
            type="button"
            onClick={() => activeHero && navigate({ page: activeHero.itemType === 'game' && activeHero.launchUrl ? 'play' : 'details', id: activeHero.id })}
            className="xr-btn-press inline-flex items-center gap-2 rounded-full bg-white dark:bg-white/10 border border-[#DDD6FE] dark:border-white/20 px-3.5 py-1.5 text-xs font-bold text-[#4C1D95] dark:text-purple-100 shadow-xs"
          >
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span>{activeHero ? `${t.newBadge} · ${activeHero.title}` : t.heroEyebrow}</span>
          </button>

          <h1 className="mt-3.5 font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.14] text-[#0F172A] dark:text-white">
            <span className="xr-rainbow-text">{lang === 'bn' ? t.heroTitleBn : siteSettings.heroTitle}</span>
          </h1>
          <p className="mt-2.5 text-sm sm:text-base font-medium text-[#1E293B] dark:text-slate-200 leading-relaxed max-w-xl mx-auto">
            {lang === 'bn' ? t.heroSubtitleBn : siteSettings.heroSubtitle}
          </p>
        </div>

        {/* Large Swipeable Featured Carousel Card */}
        {activeHero && (
          <div className="relative z-10 mt-6 max-w-4xl mx-auto">
            <div
              onTouchStart={handleHeroTouchStart}
              onTouchEnd={handleHeroTouchEnd}
              onPointerDown={handleHeroPointerDown}
              onPointerUp={handleHeroPointerUp}
              onClick={() => {
                if (heroDidSwipe.current) {
                  heroDidSwipe.current = false;
                  return;
                }
                navigate({
                  page: activeHero.launchUrl ? 'play' : 'details',
                  id: activeHero.id,
                });
              }}
              className="relative h-60 sm:h-80 lg:h-[360px] w-full overflow-hidden rounded-3xl bg-[#0F1733] shadow-xl shadow-indigo-950/15 border border-white/60 dark:border-white/10 touch-pan-y select-none cursor-grab active:cursor-grabbing"
            >
              <SafeImage
                key={activeHero.id}
                src={activeHero.coverUrl || activeHero.thumbnailUrl || siteSettings.heroImageUrl}
                alt={activeHero.title}
                fallbackTheme={activeHero.fallbackTheme}
                lazy={false}
                className="xr-hero-slide-in h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03] pointer-events-none"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050814]/95 via-[#090C1C]/48 to-transparent pointer-events-none" />

              {/* Top Left Corner Tag */}
              <div className="absolute top-3.5 left-3.5 flex items-center gap-2 pointer-events-none">
                <span className="xr-badge-bounce inline-flex items-center rounded-full bg-amber-400 text-[#101323] px-3 py-1 text-xs font-extrabold shadow-sm">
                  {activeHero.featured ? t.newBadge : activeHero.categoryName}
                </span>
                {heroSlides.length > 1 && (
                  <span className="hidden sm:inline-flex items-center rounded-full bg-black/55 text-white/90 px-2.5 py-1 text-[10px] font-bold backdrop-blur-xs">
                    {lang === 'bn' ? '← সোয়াইপ করো →' : '← Swipe →'}
                  </span>
                )}
              </div>

              {/* Left / Right Swipe Arrows */}
              {heroSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepHero(-1);
                    }}
                    aria-label="Previous game banner"
                    className="xr-btn-press absolute left-2.5 top-1/2 -translate-y-1/2 z-10 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-black/45 hover:bg-black/70 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm transition"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepHero(1);
                    }}
                    aria-label="Next game banner"
                    className="xr-btn-press absolute right-2.5 top-1/2 -translate-y-1/2 z-10 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-black/45 hover:bg-black/70 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm transition"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              {/* Bottom Title + Action */}
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 flex items-end justify-between gap-3">
                <div className="min-w-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                  <p className="text-[11px] sm:text-xs font-bold text-sky-200 truncate">
                    {activeHero.categoryName} · {activeHero.developerName}
                  </p>
                  <h2 className="mt-0.5 font-display text-xl sm:text-3xl font-extrabold text-white truncate">
                    {activeHero.title}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-100/95 line-clamp-1 max-w-lg">
                    {activeHero.shortDescription}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate({
                      page: activeHero.launchUrl ? 'play' : 'details',
                      id: activeHero.id,
                    });
                  }}
                  className="xr-btn-press xr-btn-glow inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#2563EB] hover:from-[#5B21B6] hover:to-[#1D4ED8] px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-extrabold text-white whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {activeHero.launchUrl ? t.playNow : t.openDetails}
                </button>
              </div>
            </div>

            {/* Carousel Pagination Dots */}
            {heroSlides.length > 1 && (
              <div className="mt-3.5 flex items-center justify-center gap-2">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => {
                      setHeroIdx(idx);
                      setHeroPausedUntil(Date.now() + 7000);
                    }}
                    aria-label={`Show featured game ${idx + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === heroIdx
                        ? 'w-7 bg-[var(--xr-primary)]'
                        : 'w-2 bg-slate-300 dark:bg-slate-600 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Dual-Row Finger-Scrollable + Auto-Drifting Spotlight Thumbnail Reels */}
      {games.length >= 2 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--xr-primary)]" />
              <span>{t.spotlightReel}</span>
            </h2>
            <span className="rounded-full bg-white/85 dark:bg-[#161C30] border border-[#E2E8F0] dark:border-[#262E48] px-2.5 py-0.5 text-[11px] font-semibold text-[#334155] dark:text-slate-200">
              {lang === 'bn' ? 'হাত দিয়ে ডান-বাম টানো' : 'Swipe left or right'}
            </span>
          </div>
          <div className="space-y-3 py-1">
            {/* Row A */}
            <div
              ref={reelARef}
              onMouseEnter={pauseReelsBriefly}
              onMouseLeave={resumeReels}
              onTouchStart={pauseReelsBriefly}
              onTouchEnd={resumeReels}
              className="flex gap-3.5 overflow-x-auto no-scrollbar touch-pan-x pb-1"
            >
              {ribbonRowA.map((it, idx) => (
                <button
                  key={`ra-${it.id}-${idx}`}
                  type="button"
                  onClick={() => navigate({ page: it.launchUrl ? 'play' : 'details', id: it.id })}
                  className="xr-btn-press relative h-24 sm:h-28 w-40 sm:w-48 rounded-2xl overflow-hidden border border-[#E5E8F0] dark:border-[#252C44] bg-[#0F1733] shadow-sm shrink-0 group text-left"
                >
                  <SafeImage
                    src={it.thumbnailUrl}
                    alt={it.title}
                    fallbackTheme={it.fallbackTheme}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/18 to-transparent" />
                  <p className="absolute inset-x-2.5 bottom-2 font-display text-xs font-extrabold text-white truncate">
                    {it.title}
                  </p>
                </button>
              ))}
            </div>

            {/* Row B */}
            <div
              ref={reelBRef}
              onMouseEnter={pauseReelsBriefly}
              onMouseLeave={resumeReels}
              onTouchStart={pauseReelsBriefly}
              onTouchEnd={resumeReels}
              className="flex gap-3.5 overflow-x-auto no-scrollbar touch-pan-x pb-1"
            >
              {ribbonRowB.map((it, idx) => (
                <button
                  key={`rb-${it.id}-${idx}`}
                  type="button"
                  onClick={() => navigate({ page: it.launchUrl ? 'play' : 'details', id: it.id })}
                  className="xr-btn-press relative h-24 sm:h-28 w-40 sm:w-48 rounded-2xl overflow-hidden border border-[#E5E8F0] dark:border-[#252C44] bg-[#0F1733] shadow-sm shrink-0 group text-left"
                >
                  <SafeImage
                    src={it.thumbnailUrl}
                    alt={it.title}
                    fallbackTheme={it.fallbackTheme}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/18 to-transparent" />
                  <p className="absolute inset-x-2.5 bottom-2 font-display text-xs font-extrabold text-white truncate">
                    {it.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Dual Quick Action Hub Cards (inspired by clean mobile portal layout) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* AI Bot Assistant Card */}
        <div className="xr-anim-fade-up rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 flex items-start gap-4 shadow-xs hover:border-[#C4B5FD] dark:hover:border-[#6D28D9] transition">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#6D28D9]/12 to-[#2563EB]/12 border border-[#DDD6FE] dark:border-[#4C1D95] flex items-center justify-center shrink-0">
            <AiBotMascot size={42} className="xr-bot-float" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#101323] dark:text-white">
                {t.aiCardTitle}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#525B72] dark:text-slate-400 leading-relaxed">
                {t.aiCardDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAiBot()}
              className="xr-btn-press inline-flex items-center gap-2 rounded-full xr-gradient px-4 py-2 text-xs font-bold text-white shadow-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t.aiCardBtn}
            </button>
          </div>
        </div>

        {/* Quick Explore Card */}
        <div
          className="xr-anim-fade-up rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 flex items-start gap-4 shadow-xs"
          style={{ animationDelay: '60ms' }}
        >
          <div className="h-12 w-12 rounded-2xl bg-[#F4F6FA] dark:bg-[#1A2136] flex items-center justify-center shrink-0 text-[var(--xr-primary)]">
            <LayoutGrid className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#101323] dark:text-white">
              {t.quickExploreTitle}
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { label: t.games, onClick: () => navigate({ page: 'games' }) },
                { label: t.trending, onClick: () => navigate({ page: 'trending' }) },
                { label: t.leaderboard, onClick: () => navigate({ page: 'leaderboard' }) },
                { label: t.categories, onClick: () => navigate({ page: 'categories' }) },
              ].map((pill) => (
                <button
                  key={pill.label}
                  type="button"
                  onClick={pill.onClick}
                  className="xr-btn-press rounded-full border border-[#E5E8F0] dark:border-[#2A3350] bg-[#F8F9FD] dark:bg-[#182035] px-3.5 py-1.5 text-xs font-bold text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] hover:text-[var(--xr-primary)] transition"
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* All-Time Best & Live Now Horizontal Card Carousel (100% real stats) */}
      {items.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>{t.liveTopTitle}</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] flex items-center gap-3">
                {totalActiveNow > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="xr-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    {formatCompact(totalActiveNow)} {t.livePlayingNow}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Play className="h-3 w-3 text-[var(--xr-primary)]" />
                  {formatCompact(totalPlaysAll)} {t.totalPlays}
                </span>
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollLiveCarousel(-1)}
                className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#121726] text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] transition"
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollLiveCarousel(1)}
                className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#121726] text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] transition"
                aria-label="Scroll right"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
          >
            {trendingGames.slice(0, 8).map((item) => {
              const live = activeCounts[item.id] ?? 0;
              return (
                <article
                  key={`live-${item.id}`}
                  onClick={() => navigate({ page: 'details', id: item.id })}
                  className="snap-start w-[82vw] sm:w-80 rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] overflow-hidden shadow-xs hover:border-[var(--xr-primary)] hover:shadow-md transition cursor-pointer shrink-0 flex flex-col"
                >
                  <div className="relative h-44 w-full bg-[#0F1733]">
                    <SafeImage
                      src={item.thumbnailUrl}
                      alt={item.title}
                      fallbackTheme={item.fallbackTheme}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    {live > 0 && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-950/88 border border-emerald-400/60 px-2.5 py-1 text-[11px] font-bold text-emerald-100 tabular-nums backdrop-blur-xs shadow-md">
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="xr-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                        </span>
                        <span>{live} {t.livePlayingNow}</span>
                      </span>
                    )}
                    <span className="absolute top-3 right-3 rounded-full bg-white/90 text-[#101323] px-2.5 py-0.5 text-[11px] font-bold">
                      {item.categoryName}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#101323] dark:text-white truncate">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#64748B] truncate">{item.developerName}</p>
                    </div>

                    {/* Real Breakdown (no fake leaderboard players) */}
                    <div className="rounded-2xl bg-[#F6F7FB] dark:bg-[#171E33] p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#525B72] dark:text-slate-400 inline-flex items-center gap-1.5">
                          <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                          {t.topRankedLabel}
                        </span>
                        <span className="font-mono-num font-bold text-[#101323] dark:text-white">
                          {item.ratingCount > 0 ? `${item.avgRating.toFixed(1)} (${item.ratingCount})` : t.noRatingsYet}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#525B72] dark:text-slate-400 inline-flex items-center gap-1.5">
                          <Play className="h-3.5 w-3.5 text-[var(--xr-primary)]" />
                          {t.totalPlays}
                        </span>
                        <span className="font-mono-num font-bold text-[#101323] dark:text-white">
                          {formatCompact(item.totalPlays)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#525B72] dark:text-slate-400 inline-flex items-center gap-1.5">
                          <Heart className="h-3.5 w-3.5 text-rose-500" />
                          Likes
                        </span>
                        <span className="font-mono-num font-bold text-[#101323] dark:text-white">
                          {formatCompact(item.likesCount)}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Live Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: t.activePlayersNow, value: formatCompact(totalActiveNow), icon: Users, color: 'text-emerald-600 dark:text-emerald-400' },
          { label: t.totalPlays, value: formatCompact(totalPlaysAll), icon: Play, color: 'text-[var(--xr-primary)]' },
          { label: t.publishedGames, value: String(games.length), icon: Gamepad2, color: 'text-[#2563EB]' },
          { label: t.allCategories, value: String(categories.length), icon: LayoutGrid, color: 'text-amber-600 dark:text-amber-400' },
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="xr-anim-fade-up rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] px-4 py-3.5 flex items-center gap-3"
              style={{ animationDelay: `${idx * 50}ms` }}
            >
              <div className="h-10 w-10 rounded-xl bg-[#F4F6FA] dark:bg-[#1A2136] flex items-center justify-center shrink-0">
                <Icon className={`h-5 w-5 ${stat.color}`} />
              </div>
              <div className="min-w-0">
                <p className="font-mono-num text-lg sm:text-xl font-bold text-[#101323] dark:text-white leading-none">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 truncate">
                  {stat.label}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Weekly Tournament Event Banner & Top 3 Champions (100% real stats) */}
      {tournamentSpotlight && (
        <section className="xr-below-fold xr-tournament-banner relative overflow-hidden rounded-[28px] p-5 sm:p-7 text-white shadow-xl space-y-5 border border-white/15">
          <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-amber-400/20 blur-2xl" aria-hidden="true" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl overflow-hidden border-2 border-amber-300/80 shadow-lg shrink-0">
                <SafeImage
                  src={tournamentSpotlight.thumbnailUrl}
                  alt={tournamentSpotlight.title}
                  fallbackTheme={tournamentSpotlight.fallbackTheme}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 text-[#101323] px-3 py-0.5 text-[11px] font-extrabold shadow-sm">
                  <Trophy className="h-3.5 w-3.5 xr-trophy-pulse" />
                  {lang === 'bn' ? 'সাপ্তাহিক টুর্নামেন্ট ইভেন্ট' : 'WEEKLY TOURNAMENT EVENT'}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold truncate">
                  {tournamentSpotlight.title}
                </h2>
                <p className="text-xs sm:text-sm text-indigo-100/95 max-w-xl leading-relaxed">
                  {lang === 'bn'
                    ? 'এই সপ্তাহের সেরা গেম! খেলো, রেটিং দাও আর বন্ধুদের চ্যালেঞ্জ পাঠিয়ে লিডারবোর্ডে শীর্ষে থাকো।'
                    : 'This week’s spotlight showdown! Play now, rate, and challenge friends to climb the real leaderboard.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate({ page: tournamentSpotlight.launchUrl ? 'play' : 'details', id: tournamentSpotlight.id })}
                className="xr-btn-press xr-btn-glow inline-flex items-center gap-2 rounded-full bg-amber-400 hover:bg-amber-300 text-[#101323] px-5 py-2.5 text-xs sm:text-sm font-extrabold transition"
              >
                <Play className="h-4 w-4 fill-current" />
                {lang === 'bn' ? 'টুর্নামেন্টে খেলো' : 'Play Event'}
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'leaderboard' })}
                className="xr-btn-press inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white px-4 py-2.5 text-xs font-bold transition"
              >
                <span>{lang === 'bn' ? 'লিডারবোর্ড' : 'Leaderboard'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {weeklyRanked.length >= 2 && (
            <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3">
              {weeklyRanked.slice(0, 3).map((champ, idx) => {
                const medal =
                  idx === 0
                    ? { pill: 'bg-amber-400 text-[#101323]', label: lang === 'bn' ? 'চ্যাম্পিয়ন #১' : 'Champion #1' }
                    : idx === 1
                    ? { pill: 'bg-slate-200 text-[#101323]', label: lang === 'bn' ? 'রানার আপ #২' : 'Runner-Up #2' }
                    : { pill: 'bg-orange-300 text-[#101323]', label: lang === 'bn' ? 'টপ ৩ #৩' : 'Top #3' };
                return (
                  <button
                    key={`wk-${champ.id}`}
                    type="button"
                    onClick={() => navigate({ page: 'details', id: champ.id })}
                    className="xr-btn-press flex items-center gap-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 p-3 text-left backdrop-blur-xs transition"
                  >
                    <SafeImage
                      src={champ.thumbnailUrl}
                      alt={champ.title}
                      fallbackTheme={champ.fallbackTheme}
                      className="h-12 w-12 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${medal.pill}`}>
                        <Trophy className="h-2.5 w-2.5" />
                        {medal.label}
                      </span>
                      <p className="mt-1 font-display text-sm font-extrabold text-white truncate">
                        {champ.title}
                      </p>
                      <p className="text-[11px] text-indigo-100/85 truncate tabular-nums">
                        {formatCompact(champ.totalPlays)} plays · {formatCompact(champ.likesCount)} likes
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Quick Category Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[#101323] dark:text-white">
            {t.browseCategories}
          </h2>
          <button
            type="button"
            onClick={() => navigate({ page: 'categories' })}
            className="text-xs font-bold text-[var(--xr-primary)] hover:underline"
          >
            {t.allCategories}
          </button>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {categories.slice(0, 12).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate({ page: 'categories', category: cat.id })}
              className="xr-btn-press px-4 py-2 rounded-full bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] text-xs font-bold text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] hover:text-[var(--xr-primary)] transition whitespace-nowrap shrink-0"
            >
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      {/* Toggleable Marketplace Sections */}
      {renderSection(
        'featured',
        t.featuredGames,
        featuredGames.length ? featuredGames : games,
        siteSettings.sections.featured,
        'featured',
        <Star className="h-5 w-5 text-amber-500" />,
      )}

      {renderSection(
        'popular',
        t.popularGames,
        popularGames,
        siteSettings.sections.popular,
        'popular',
        <Flame className="h-5 w-5 text-rose-500" />,
      )}

      {renderSection(
        'trending',
        t.trendingGames,
        trendingGames,
        siteSettings.sections.trending,
        'trending',
        <Trophy className="h-5 w-5 text-[var(--xr-primary)]" />,
      )}

      {renderSection(
        'newReleases',
        t.newReleases,
        newReleases,
        siteSettings.sections.newReleases,
        'new-releases',
        <Sparkles className="h-5 w-5 text-[#0EA5E9]" />,
      )}

      {renderSection(
        'mostPlayed',
        t.mostPlayed,
        mostPlayed,
        siteSettings.sections.mostPlayed,
        'most-played',
      )}

      {renderSection(
        'topRated',
        t.topRated,
        topRated,
        siteSettings.sections.topRated,
        'top-rated',
      )}

      {renderSection(
        'recommended',
        t.recommendedGames,
        recommended,
        siteSettings.sections.recommended,
        'recommended',
      )}

      {renderSection(
        'recentlyAdded',
        t.recentlyAdded,
        recentlyAdded,
        siteSettings.sections.recentlyAdded,
        'recent',
      )}

      {/* App Install Promo Banner (inspired by Screenshot 6) */}
      <section className="xr-below-fold rounded-3xl bg-gradient-to-br from-[#101323] via-[#1B1645] to-[#0F2A56] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-lg">
        <div className="space-y-3 max-w-xl">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            <span className="text-sky-300">X RATE</span> · {t.promoTitle}
          </h2>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
            {[t.promoPoint1, t.promoPoint2, t.promoPoint3].map((pt) => (
              <li key={pt} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => openAiBot()}
            className="xr-btn-press inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 border border-white/20 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/25 transition whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4" />
            {t.aiBotName}
          </button>
        </div>
      </section>
    </div>
  );
};
