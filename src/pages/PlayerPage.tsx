import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Share2,
  Trophy,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { GuestScorePrompt } from '../components/GuestScorePrompt';
import { ShareCardModal } from '../components/ShareCardModal';
import { useApp } from '../context/AppContext';
import {
  endPlaySession,
  heartbeatPlaySession,
  recordDailyStat,
  recordPlayerActivityProgress,
  startPlaySession,
  submitGameScore,
} from '../lib/db';
import { playPlay, playSuccess } from '../lib/sounds';
import { recordGamePlayedToday } from '../lib/streaks';
import { isSafeUrl, sanitizeHref } from '../lib/utils';

export const PlayerPage: React.FC = () => {
  const {
    route,
    navigate,
    items,
    firebaseUser,
    publicProfile,
    isUsingStarterPreview,
    activeCounts,
    refreshActiveCounts,
    refreshProfile,
    openAuthPrompt,
    openGameComments,
    showToast,
    lang,
  } = useApp();

  const item = useMemo(() => items.find((i) => i.id === route.id), [items, route.id]);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showExitPrompt, setShowExitPrompt] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [sessionBestScore, setSessionBestScore] = useState<number | null>(null);

  const launchUrl = item?.launchUrl?.trim() || '';
  const safeLaunchUrl = launchUrl && isSafeUrl(launchUrl) ? sanitizeHref(launchUrl) : '';

  useEffect(() => {
    setSessionBestScore(null);
    setIframeLoading(true);
  }, [item?.id]);

  // Real play session lifecycle + 45s activity heartbeat + local daily streak + launch chime
  useEffect(() => {
    if (!item || !safeLaunchUrl) return;
    recordGamePlayedToday(item.id);
    playPlay();
    if (isUsingStarterPreview) return;
    if (!firebaseUser) {
      void recordDailyStat('plays');
      return;
    }
    let active = true;
    void startPlaySession(firebaseUser.uid, item).then(() => {
      if (active) void refreshActiveCounts();
    }).catch(() => {});

    // Award real play XP (+15 XP & +1 game played) once per session launch
    if (firebaseUser.emailVerified) {
      void recordPlayerActivityProgress(firebaseUser.uid, {
        gamesPlayed: 1,
        xp: 15,
        photoUrl: firebaseUser.photoURL ?? '',
        displayName: publicProfile?.displayName || firebaseUser.displayName || '',
      }).then((updated) => {
        if (updated && active) void refreshProfile();
      });
    }

    const timer = window.setInterval(() => {
      void heartbeatPlaySession(firebaseUser.uid, item.id);
    }, 45_000);

    return () => {
      active = false;
      window.clearInterval(timer);
      void endPlaySession(firebaseUser.uid, item.id).then(() => {
        void refreshActiveCounts();
      });
    };
  }, [item, safeLaunchUrl, firebaseUser, isUsingStarterPreview, refreshActiveCounts, publicProfile?.displayName, refreshProfile]);

  // Listen for real score submissions from built-in / compatible HTML5 games via postMessage
  useEffect(() => {
    if (!item) return;
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin && !safeLaunchUrl.startsWith(event.origin)) {
        return;
      }
      const data = event.data as { type?: string; score?: unknown } | null;
      if (!data || data.type !== 'XRATE_SCORE') return;
      const numeric = Math.floor(Number(data.score));
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 10_000_000) return;

      setSessionBestScore((prev) => (prev === null || numeric > prev ? numeric : prev));

      if (!firebaseUser || !firebaseUser.emailVerified || isUsingStarterPreview) return;
      const displayName = publicProfile?.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Player';
      const photoUrl = publicProfile?.photoUrl || firebaseUser.photoURL || '';
      const level = Math.max(1, Number(publicProfile?.level) || 1);

      const saved = await submitGameScore({
        itemId: item.id,
        uid: firebaseUser.uid,
        displayName,
        photoUrl,
        level,
        score: numeric,
      });
      if (saved?.isNewBest) {
        playSuccess();
        showToast(
          lang === 'bn'
            ? `নতুন ব্যক্তিগত সেরা স্কোর: ${saved.bestScore.toLocaleString()}! (+10 XP)`
            : `New personal best: ${saved.bestScore.toLocaleString()}! (+10 XP)`,
          'success',
        );
        void recordPlayerActivityProgress(firebaseUser.uid, { xp: 10 }).then(() => {
          void refreshProfile();
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [item, safeLaunchUrl, firebaseUser, isUsingStarterPreview, publicProfile, showToast, lang, refreshProfile]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = playerContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // fullscreen may be restricted by browser
    }
  };

  if (!item) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-12 text-center">
        <h1 className="font-display text-xl font-bold">Game not found</h1>
        <button
          type="button"
          onClick={() => navigate({ page: 'games' })}
          className="mt-4 rounded-xl xr-gradient px-4 py-2 text-sm font-semibold text-white"
        >
          Browse Games
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton
          label={item.title}
          onClick={() => {
            if (!firebaseUser) {
              setShowExitPrompt(true);
              return;
            }
            navigate({ page: 'details', id: item.id });
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          {sessionBestScore !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/35 border border-amber-300/70 dark:border-amber-600/50 px-2.5 py-1 text-xs font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
              <Trophy className="h-3.5 w-3.5" />
              {sessionBestScore.toLocaleString()}
            </span>
          )}
          {(activeCounts[item.id] ?? 0) > 0 && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-300/75 dark:border-emerald-500/45 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-200 tabular-nums mr-1"
              aria-label={lang === 'bn' ? `এখন ${activeCounts[item.id]} জন খেলছে` : `${activeCounts[item.id]} playing now`}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="xr-live-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>
                {lang === 'bn' ? `${activeCounts[item.id]} জন খেলছে` : `${activeCounts[item.id]} live`}
              </span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="xr-btn-press inline-flex items-center gap-1.5 rounded-xl border border-purple-300/80 dark:border-purple-600/50 bg-purple-50 dark:bg-purple-950/35 px-3 py-2 text-xs font-bold text-[#6D28D9] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'চ্যালেঞ্জ পাঠাও' : 'Challenge'}</span>
          </button>
          {safeLaunchUrl && (
            <>
              <button
                type="button"
                onClick={() => {
                  setIframeLoading(true);
                  setReloadKey((k) => k + 1);
                }}
                className="xr-btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#121726] px-3 py-2 text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#1A2136]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="xr-btn-press inline-flex items-center gap-1.5 rounded-xl xr-gradient px-3.5 py-2 text-xs font-semibold text-white"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </button>
            </>
          )}
        </div>
      </div>

      <div
        ref={playerContainerRef}
        className="relative w-full h-[68vh] min-h-[420px] max-h-[780px] rounded-2xl overflow-hidden bg-[#070B1A] border border-[#232A40] shadow-xl"
      >
        {!safeLaunchUrl ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center text-white">
            <AlertCircle className="h-10 w-10 text-amber-400" />
            <h2 className="mt-4 font-display text-xl font-bold">
              Playable URL Unavailable
            </h2>
            <p className="mt-2 text-sm text-slate-300 max-w-md">
              This listing does not have an active browser-playable URL attached yet. Add a verified HTML5 or WebGL URL from the X Rate Owner Panel to make it playable.
            </p>
            <button
              type="button"
              onClick={() => navigate({ page: 'details', id: item.id })}
              className="mt-5 rounded-xl bg-white/15 border border-white/25 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/25"
            >
              Return to Details
            </button>
          </div>
        ) : (
          <>
            {iframeLoading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0B0E17] text-white">
                <Loader2 className="h-8 w-8 animate-spin text-[#38BDF8]" />
                <p className="mt-3 font-display text-sm font-semibold">Loading {item.title}…</p>
              </div>
            )}
            <iframe
              key={`${item.id}-${reloadKey}`}
              src={safeLaunchUrl}
              title={item.title}
              allow="fullscreen; autoplay; gamepad"
              sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
              onLoad={() => setIframeLoading(false)}
              className="h-full w-full border-0"
            />
          </>
        )}
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-[#101323] dark:text-white">{item.title}</h1>
          <p className="text-xs text-[#64748B]">{item.categoryName} · {item.developerName}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openGameComments(item)}
            className="xr-btn-press inline-flex items-center gap-1.5 rounded-full bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-700/50 px-4 py-2 text-xs font-extrabold text-[var(--xr-primary)] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{lang === 'bn' ? 'কমেন্ট ও রিভিউ' : 'Comments'}</span>
            {item.ratingCount > 0 && (
              <span className="rounded-full bg-[var(--xr-primary)] text-white px-1.5 py-0.5 text-[10px] tabular-nums leading-none">
                {item.ratingCount}
              </span>
            )}
          </button>
          {!firebaseUser && (
            <p className="text-xs text-[#64748B]">
              {lang === 'bn'
                ? 'গেস্ট হিসেবে খেলছ। স্কোর ও লেভেল সেভ করতে লগইন করো।'
                : 'Playing as guest. Sign in to save scores, level up, and track history.'}
            </p>
          )}
        </div>
      </div>

      <GuestScorePrompt
        open={showExitPrompt}
        onCreateAccount={() => {
          setShowExitPrompt(false);
          openAuthPrompt();
        }}
        onContinueGuest={() => {
          setShowExitPrompt(false);
          navigate({ page: 'details', id: item.id });
        }}
      />

      {shareOpen && (
        <ShareCardModal
          item={item}
          lang={lang}
          onClose={() => setShareOpen(false)}
          onCopied={(msg) => showToast(msg, 'success')}
        />
      )}
    </div>
  );
};
