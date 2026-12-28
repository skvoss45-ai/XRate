import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, Send, ShieldAlert, ShieldCheck, Volume2, VolumeX, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COPY } from '../lib/i18n';
import {
  buildClientDiagnostics,
  formatHealthReportReply,
  isHealthCheckQuery,
  scanSiteHealth,
} from '../lib/siteHealth';
import { playBotGiggle, playBotHi, playBotPeek, playBotPop } from '../lib/sounds';
import { AiBotMascot, type BotMood } from './AiBotMascot';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  error?: boolean;
}

const BOT_POS_KEY = 'xrate_bot_pos';
const BOT_MARGIN = 12;

function getBotSize(): number {
  if (typeof window === 'undefined') return 60;
  return window.innerWidth >= 640 ? 64 : 56;
}

function clampBotPos(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 16, y: 16 };
  const size = getBotSize();
  const maxX = Math.max(BOT_MARGIN, window.innerWidth - size - BOT_MARGIN);
  const maxY = Math.max(BOT_MARGIN, window.innerHeight - size - BOT_MARGIN);
  return {
    x: Math.min(Math.max(x, BOT_MARGIN), maxX),
    y: Math.min(Math.max(y, BOT_MARGIN), maxY),
  };
}

function getDefaultBotPos(): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 16, y: 400 };
  const size = getBotSize();
  const bottomOffset = window.innerWidth >= 1024 ? 24 : 98;
  return clampBotPos(window.innerWidth - size - 16, window.innerHeight - size - bottomOffset);
}

function pickRoamTarget(current: { x: number; y: number }): { x: number; y: number } {
  if (typeof window === 'undefined') return current;
  const size = getBotSize();
  const minX = BOT_MARGIN;
  const maxX = Math.max(minX, window.innerWidth - size - BOT_MARGIN);
  const minY = Math.min(82, Math.max(BOT_MARGIN, window.innerHeight - size - 160));
  const bottomSafe = window.innerWidth >= 1024 ? 32 : 132;
  const maxY = Math.max(minY, window.innerHeight - size - bottomSafe);

  for (let attempt = 0; attempt < 6; attempt += 1) {
    // Bias toward playful horizontal roaming along left/right edges or lower-middle band
    const x = minX + Math.random() * (maxX - minX);
    const y = minY + Math.random() * (maxY - minY);
    if (Math.hypot(x - current.x, y - current.y) >= 110) {
      return clampBotPos(x, y);
    }
  }
  const oppositeX = current.x > window.innerWidth / 2 ? minX + 12 : maxX - 12;
  return clampBotPos(oppositeX, minY + Math.random() * (maxY - minY));
}

export const AiBotWidget: React.FC = () => {
  const {
    lang,
    route,
    items,
    allItemsForAdmin,
    categories,
    isOwner,
    isUsingStarterPreview,
    firebaseUser,
    siteSettings,
    aiBotOpen,
    aiBotPrefill,
    openAiBot,
    closeAiBot,
    clearAiBotPrefill,
    soundEnabled,
    toggleSound,
  } = useApp();

  const t = COPY[lang];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Strictly Owner-only live website health scan (never computed or exposed for regular users)
  const ownerIssues = useMemo(
    () =>
      isOwner
        ? scanSiteHealth({
            items,
            allItemsForAdmin,
            categories,
            siteSettings,
            isUsingStarterPreview,
            isSignedIn: Boolean(firebaseUser),
            soundEnabled,
          })
        : [],
    [isOwner, items, allItemsForAdmin, categories, siteSettings, isUsingStarterPreview, firebaseUser, soundEnabled],
  );
  const ownerAlertedRef = useRef(false);

  // Draggable floating position (clamped to viewport & persisted in localStorage)
  const [botPos, setBotPos] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = localStorage.getItem(BOT_POS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return clampBotPos(parsed.x, parsed.y);
        }
      }
    } catch {
      // ignore invalid storage
    }
    return getDefaultBotPos();
  });
  const [isDragging, setIsDragging] = useState(false);
  const [mood, setMood] = useState<BotMood>('wave');
  const [bubbleText, setBubbleText] = useState<string>('');
  const [facingDir, setFacingDir] = useState<1 | -1>(1);
  const [moveDurationMs, setMoveDurationMs] = useState<number>(680);
  const botPosRef = useRef(botPos);
  useEffect(() => {
    botPosRef.current = botPos;
  }, [botPos]);

  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const isPlayingGame = route.page === 'play';

  // Close bot drawer automatically if user enters gameplay
  useEffect(() => {
    if (isPlayingGame && aiBotOpen) {
      closeAiBot();
    }
  }, [isPlayingGame, aiBotOpen, closeAiBot]);

  // Genuine autonomous screen roaming: runs between safe waypoints, flips direction, waves, peeks, & makes sounds
  useEffect(() => {
    if (isPlayingGame || aiBotOpen || isDragging) {
      setBubbleText('');
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const bnPhrases = {
      wave: ['হাই বন্ধু! 👋', 'কেমন আছো? 😄', 'চলো গেম খেলি!'],
      happy: ['হাহা মজা লাগছে! 😄', 'দারুণ একটা গেম আছে!', 'টিপ দাও, কথা বলি!'],
      peek: ['উঁকি! আমি আছি 👀', 'লুকিয়ে দেখছি তোমায়!', 'ভুলে গেলে নাকি?'],
      run: ['দৌড়াচ্ছি! 🏃‍♂️', 'ধরো আমাকে! 😆', 'নতুন গেম খুঁজছি!'],
    };
    const enPhrases = {
      wave: ['Hi friend! 👋', 'Want to play?', 'Tap to chat!'],
      happy: ['Hehe, this is fun! 😄', 'Found cool games!', 'Say hi anytime!'],
      peek: ['Peekaboo! 👀', 'Still here!', 'Miss me?'],
      run: ['Zooming! 🏃‍♂️', 'Catch me! 😆', 'Exploring games!'],
    };

    const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
    let resetTimer: number | undefined;

    const scheduleIdleReset = (ms: number) => {
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        setBubbleText('');
        setMood('idle');
      }, ms);
    };

    // Welcome wave shortly after mount — with one private Owner notice if issues are detected
    const initTimer = window.setTimeout(() => {
      if (isOwner && ownerIssues.length > 0 && !ownerAlertedRef.current) {
        ownerAlertedRef.current = true;
        setMood('wave');
        setBubbleText(
          lang === 'bn'
            ? `ওনার, ${ownerIssues.length}টি বিষয় চেক করা দরকার!`
            : `Owner: ${ownerIssues.length} site check${ownerIssues.length === 1 ? '' : 's'} ready!`,
        );
        playBotHi();
        scheduleIdleReset(4800);
        return;
      }
      setMood('wave');
      setBubbleText(lang === 'bn' ? 'হাই বন্ধু! 👋' : 'Hi friend! 👋');
      playBotHi();
      scheduleIdleReset(3400);
    }, 2800);

    const cycleTimer = window.setInterval(() => {
      const roll = Math.random();
      const chosen: 'run' | 'wave' | 'peek' | 'happy' =
        roll < 0.55 ? 'run' : roll < 0.72 ? 'wave' : roll < 0.87 ? 'peek' : 'happy';
      const phrases = lang === 'bn' ? bnPhrases : enPhrases;
      const current = botPosRef.current;

      setMood(chosen);
      setBubbleText(pick(phrases[chosen]));

      if (chosen === 'run') {
        const target = pickRoamTarget(current);
        setFacingDir(target.x < current.x ? -1 : 1);
        setMoveDurationMs(2200);
        setBotPos(target);
        playBotGiggle();
        scheduleIdleReset(2800);
      } else if (chosen === 'peek') {
        playBotPeek();
        const size = getBotSize();
        const goRight = current.x > window.innerWidth / 2;
        const edgeX = goRight ? window.innerWidth - size - 2 : 2;
        setFacingDir(goRight ? -1 : 1);
        setMoveDurationMs(950);
        setBotPos(clampBotPos(edgeX, current.y));
        scheduleIdleReset(3000);
      } else if (chosen === 'wave') {
        playBotHi();
        scheduleIdleReset(3200);
      } else {
        playBotGiggle();
        scheduleIdleReset(3000);
      }
    }, 8200);

    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(cycleTimer);
      if (resetTimer) window.clearTimeout(resetTimer);
    };
  }, [isPlayingGame, aiBotOpen, isDragging, lang, isOwner, ownerIssues.length]);

  useEffect(() => {
    const handleResize = () => {
      setBotPos((prev) => clampBotPos(prev.x, prev.y));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleBotPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: botPos.x,
      originY: botPos.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleBotPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) >= 8) {
      st.moved = true;
      setIsDragging(true);
    }
    if (st.moved) {
      setBotPos(clampBotPos(st.originX + dx, st.originY + dy));
    }
  };

  const handleBotPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    dragStateRef.current = null;
    if (st.moved) {
      setIsDragging(false);
      const finalPos = clampBotPos(
        st.originX + (e.clientX - st.startX),
        st.originY + (e.clientY - st.startY),
      );
      setBotPos(finalPos);
      try {
        localStorage.setItem(BOT_POS_KEY, JSON.stringify(finalPos));
      } catch {
        // ignore storage quota errors
      }
    } else {
      playBotPop();
      setMood('happy');
      openAiBot();
    }
  };

  const handleBotPointerCancel = () => {
    dragStateRef.current = null;
    setIsDragging(false);
  };

  const activeItem = useMemo(
    () => (route.id ? items.find((i) => i.id === route.id) : undefined),
    [route.id, items],
  );

  // Only send strictly public catalog facts to the server AI route
  const publicCatalogPayload = useMemo(
    () =>
      items.slice(0, 28).map((it) => ({
        title: it.title,
        itemType: it.itemType,
        categoryName: it.categoryName,
        shortDescription: it.shortDescription,
        developerName: it.developerName,
        supportedDevices: it.supportedDevices,
        releaseDate: it.releaseDate,
        avgRating: it.avgRating,
        ratingCount: it.ratingCount,
        totalPlays: it.totalPlays,
        publishMethod: it.publishMethod,
        tags: it.tags,
        aiToolOrigin: it.aiToolOrigin,
      })),
    [items],
  );

  useEffect(() => {
    if (aiBotOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 180);
    }
  }, [aiBotOpen]);

  useEffect(() => {
    if (aiBotOpen && aiBotPrefill) {
      const pre = aiBotPrefill;
      clearAiBotPrefill();
      void sendMessage(pre);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiBotOpen, aiBotPrefill]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };

    const nextHistory = [...messages, userMsg]
      .filter((m) => !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    // Strictly Owner-only live website diagnostics report for direct site scans or when active errors exist
    const isDirectSiteScan =
      /(সম্পূর্ণ\s*রিপোর্ট|ওয়েবসাইটে\s*কোনো|ওয়েবসাইটে\s*কোনো|সাইট\s*চেক|হেলথ\s*রিপোর্ট|স্ক্যান|অডিট|check\s*(if\s*there\s*are\s*any\s*)?(error|issue|site)|site\s*check|health\s*report|audit|full\s*scan)/i.test(
        clean,
      );
    if (isOwner && (isDirectSiteScan || (isHealthCheckQuery(clean) && ownerIssues.some((i) => i.severity === 'error')))) {
      const report = formatHealthReportReply(ownerIssues, lang);
      window.setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `o-${Date.now()}`,
            role: 'model',
            text: report,
          },
        ]);
      }, 260);
      return;
    }

    setLoading(true);

    try {
      const activeSeason = siteSettings.seasonEffect || 'none';
      const diagnostics = buildClientDiagnostics({
        isSignedIn: Boolean(firebaseUser),
        soundEnabled,
        activeSeason,
      });

      const res = await fetch('/api/ai-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          lang,
          siteName: siteSettings.brandName || 'X Rate',
          activePage: route.page,
          activeItemTitle: activeItem?.title || '',
          catalog: publicCatalogPayload,
          diagnostics,
          history: nextHistory.slice(0, -1),
          founder: siteSettings.founderProfile
            ? {
                name: siteSettings.founderProfile.name,
                role: siteSettings.founderProfile.role,
                tagline: siteSettings.founderProfile.tagline,
                bio: siteSettings.founderProfile.bio,
                interests: siteSettings.founderProfile.interests,
                vision: siteSettings.founderProfile.vision,
                message: siteSettings.founderProfile.message,
              }
            : undefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'model',
            text:
              data.error ||
              (lang === 'bn'
                ? 'দুঃখিত, এই মুহূর্তে উত্তর দেওয়া যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করো।'
                : 'Sorry, could not generate a reply right now. Please try again.'),
            error: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply || '',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'model',
          text:
            lang === 'bn'
              ? 'নেটওয়ার্ক সমস্যা হচ্ছে। আবার চেষ্টা করো।'
              : 'Connection issue. Please try again.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Never render the floating bot or drawer while actively playing a game
  if (isPlayingGame) return null;

  return (
    <>
      {/* Floating Draggable & Playful Roaming X Rate AI Mascot Button */}
      {!aiBotOpen && (
        <div
          style={{
            transform: `translate3d(${botPos.x}px, ${botPos.y}px, 0)`,
            transition: isDragging
              ? 'none'
              : `transform ${moveDurationMs}ms cubic-bezier(0.25, 0.9, 0.35, 1)`,
          }}
          className="fixed top-0 left-0 z-40"
        >
          {/* Cute Mini Speech Bubble */}
          {bubbleText && !isDragging && (
            <div
              className={`xr-anim-pop absolute -top-11 whitespace-nowrap rounded-2xl bg-white dark:bg-[#191F36] border border-[#DDD6FE] dark:border-[#5B21B6] px-3 py-1.5 text-[11px] font-bold text-[#3B0764] dark:text-purple-100 shadow-lg pointer-events-none ${
                botPos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 200)
                  ? 'right-0 rounded-br-sm'
                  : 'left-0 rounded-bl-sm'
              }`}
            >
              {bubbleText}
            </div>
          )}

          <button
            type="button"
            onPointerDown={handleBotPointerDown}
            onPointerMove={handleBotPointerMove}
            onPointerUp={handleBotPointerUp}
            onPointerCancel={handleBotPointerCancel}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                playBotPop();
                openAiBot();
              }
            }}
            aria-label={t.aiBotName}
            title={lang === 'bn' ? 'ট্যাপ করো অথবা টেনে যেকোনো জায়গায় রাখো' : 'Tap to chat or drag anywhere'}
            className={`xr-draggable-bot group flex items-center justify-center h-14 w-14 sm:h-16 sm:w-16 rounded-full focus:outline-none ${
              isDragging ? 'scale-110 cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <span
              className="xr-bot-glow absolute inset-0 rounded-full bg-gradient-to-tr from-[#EC4899] via-[#7C3AED] to-[#0EA5E9] blur-md"
              aria-hidden="true"
            />
            <span className="relative h-full w-full rounded-full bg-white dark:bg-[#161B2E] border-2 border-[#C4B5FD] dark:border-[#6D28D9]/80 shadow-xl flex items-center justify-center overflow-visible">
              <span
                style={{
                  transform: mood === 'run' && facingDir === -1 ? 'scaleX(-1)' : 'none',
                  transition: 'transform 220ms ease',
                }}
                className="inline-flex items-center justify-center"
              >
                <AiBotMascot
                  size={52}
                  mood={isDragging ? 'happy' : mood}
                  className={isDragging ? 'scale-105' : mood === 'run' ? 'scale-105' : 'xr-bot-float sm:scale-105'}
                />
              </span>
              {isOwner && ownerIssues.length > 0 ? (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold border-2 border-white dark:border-[#161B2E] flex items-center justify-center shadow-sm">
                  {ownerIssues.length}
                </span>
              ) : (
                <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-400 border-2 border-white dark:border-[#161B2E]" />
              )}
            </span>
          </button>
        </div>
      )}

      {/* Full-Height Mobile Sheet / Desktop Sleek Chat Drawer (portaled so nothing clips it) */}
      {aiBotOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[85] flex items-end sm:items-end sm:justify-end bg-[#0B0E17]/45 backdrop-blur-xs sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={t.aiBotName}
          onClick={closeAiBot}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="xr-sheet-up w-full sm:w-[400px] h-[86vh] sm:h-[600px] max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0F1322] border border-[#E5E8F0] dark:border-[#262E48] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#E5E8F0] dark:border-[#232A40] bg-gradient-to-r from-[#6D28D9]/10 via-[#2563EB]/8 to-transparent">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#6D28D9]/15 to-[#2563EB]/15 border border-[#DDD6FE] dark:border-[#4C1D95] flex items-center justify-center shrink-0">
                  <AiBotMascot size={40} mood={loading ? 'talking' : 'wave'} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-sm sm:text-base font-extrabold text-[#101323] dark:text-white truncate">
                      {t.aiBotName}
                    </h2>
                    <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                  </div>
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 truncate">
                    {t.aiBotSubtitle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={toggleSound}
                  title={soundEnabled ? (lang === 'bn' ? 'সাউন্ড বন্ধ করো' : 'Mute sounds') : lang === 'bn' ? 'সাউন্ড চালু করো' : 'Enable sounds'}
                  aria-label="Toggle sound effects"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[var(--xr-primary)] hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D] transition"
                >
                  {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title={t.aiBotClear}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#101323] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D] transition"
                    aria-label={t.aiBotClear}
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeAiBot}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#101323] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D] transition"
                  aria-label="Close AI assistant"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F8F9FD] dark:bg-[#0B0E18]">
              {/* Welcome Bubble */}
              <div className="flex items-start gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-white dark:bg-[#171E33] border border-[#E5E8F0] dark:border-[#262E48] flex items-center justify-center shrink-0 mt-0.5">
                  <AiBotMascot size={26} />
                </div>
                <div className="max-w-[82%] rounded-2xl rounded-tl-md bg-white dark:bg-[#161C30] border border-[#E5E8F0] dark:border-[#262E48] px-3.5 py-2.5 text-sm leading-relaxed text-[#1E293B] dark:text-slate-100 shadow-xs">
                  <p>{t.aiBotWelcome}</p>
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    {lang === 'bn'
                      ? 'গোপন বা প্রাইভেট তথ্য কখনো শেয়ার করা হয় না।'
                      : 'Private & secret details are never shared.'}
                  </p>
                </div>
              </div>

              {/* Strictly Owner-Only Private Health Check Card */}
              {isOwner && (
                <div className="rounded-2xl border border-amber-300/70 dark:border-amber-600/50 bg-amber-50/90 dark:bg-amber-950/30 p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                        {lang === 'bn' ? 'প্রাইভেট ওনার সাইট চেক' : 'Private Owner Site Check'}
                      </p>
                      <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                        {ownerIssues.length > 0
                          ? lang === 'bn'
                            ? `${ownerIssues.length}টি বিষয় পাওয়া গেছে যা চেক করা দরকার। সাধারণ ইউজাররা এটি দেখতে পারে না।`
                            : `${ownerIssues.length} item${ownerIssues.length === 1 ? '' : 's'} detected. Hidden from regular users.`
                          : lang === 'bn'
                          ? 'এখন কোনো এরর বা ভাঙা লিংক নেই।'
                          : 'No errors or broken links right now.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void sendMessage(
                        lang === 'bn'
                          ? 'ওয়েবসাইটে কোনো ভুল বা সমস্যা আছে কিনা চেক করো।'
                          : 'Check if there are any errors or issues on the website.',
                      )
                    }
                    className="w-full rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-2 px-3 transition"
                  >
                    {lang === 'bn' ? '🔍 এখনই সম্পূর্ণ রিপোর্ট দেখো' : '🔍 View Full Health Report'}
                  </button>
                </div>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'model' && (
                    <div className="h-8 w-8 rounded-xl bg-white dark:bg-[#171E33] border border-[#E5E8F0] dark:border-[#262E48] flex items-center justify-center shrink-0 mt-0.5">
                      <AiBotMascot size={24} />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'rounded-tr-md xr-gradient text-white shadow-sm'
                        : msg.error
                        ? 'rounded-tl-md bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300'
                        : 'rounded-tl-md bg-white dark:bg-[#161C30] border border-[#E5E8F0] dark:border-[#262E48] text-[#1E293B] dark:text-slate-100 shadow-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-start gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-white dark:bg-[#171E33] border border-[#E5E8F0] dark:border-[#262E48] flex items-center justify-center shrink-0">
                    <AiBotMascot size={24} />
                  </div>
                  <div className="rounded-2xl rounded-tl-md bg-white dark:bg-[#161C30] border border-[#E5E8F0] dark:border-[#262E48] px-4 py-3 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#6D28D9] animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-bounce" style={{ animationDelay: '120ms' }} />
                    <span className="h-2 w-2 rounded-full bg-[#0EA5E9] animate-bounce" style={{ animationDelay: '240ms' }} />
                    <span className="ml-1.5 text-xs font-medium text-[#64748B]">{t.aiBotThinking}</span>
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Suggestion Buttons & Input Bar */}
            <div className="border-t border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#0F1322] p-3 space-y-2.5">
              {messages.length === 0 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {t.aiSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="xr-btn-press rounded-full border border-[#DDD6FE] dark:border-[#4C1D95] bg-purple-50/70 dark:bg-purple-950/30 px-3 py-1.5 text-xs font-semibold text-[#5B21B6] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/40 whitespace-nowrap shrink-0 transition"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  maxLength={600}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.aiBotPlaceholder}
                  disabled={loading}
                  className="flex-1 h-11 rounded-2xl bg-[#F4F6FA] dark:bg-[#171E33] border border-[#E5E8F0] dark:border-[#262E48] px-4 text-sm text-[#101323] dark:text-white placeholder:text-[#64748B] outline-none focus:border-[var(--xr-primary)] transition"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label="Send message"
                  className="xr-btn-press h-11 w-11 rounded-2xl xr-gradient text-white inline-flex items-center justify-center shadow-md disabled:opacity-45 shrink-0 transition"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>

              <p className="text-[11px] text-center text-[#64748B] dark:text-slate-400 leading-snug px-1">
                {t.aiBotDisclaimer}
              </p>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};
