import React, { useEffect, useState } from 'react';
import { Smartphone, Trophy, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { playBotHi, playClick } from '../lib/sounds';
import { AiBotMascot } from './AiBotMascot';

const VISIT_COUNT_KEY = 'xrate_visit_count_v1';
const OFFER_DISMISSED_SESSION_KEY = 'xrate_login_offer_dismissed_v1';

/**
 * Friendly bottom-sheet login offer presented by the X Rate AI Bot mascot
 * for returning/guest visitors who haven't signed in yet.
 */
export const LoginOfferSheet: React.FC = () => {
  const { authReady, firebaseUser, route, openAuthPrompt, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [visitCount, setVisitCount] = useState(1);

  useEffect(() => {
    if (!authReady || firebaseUser) return;
    if (route.page === 'owner' || route.page === 'play') return;

    let count = 1;
    try {
      const prev = Number(localStorage.getItem(VISIT_COUNT_KEY) || '0');
      const alreadyCountedThisSession = sessionStorage.getItem('xrate_visit_counted_v1') === '1';
      if (alreadyCountedThisSession) {
        count = Math.max(1, prev);
      } else {
        count = Math.max(1, prev + 1);
        localStorage.setItem(VISIT_COUNT_KEY, String(count));
        sessionStorage.setItem('xrate_visit_counted_v1', '1');
      }
      setVisitCount(count);
      if (sessionStorage.getItem(OFFER_DISMISSED_SESSION_KEY) === '1') return;
    } catch {
      // ignore storage errors
    }

    const timer = window.setTimeout(() => {
      setOpen(true);
      playBotHi();
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [authReady, firebaseUser, route.page]);

  if (!open || firebaseUser) return null;

  const dismiss = () => {
    playClick();
    setOpen(false);
    try {
      sessionStorage.setItem(OFFER_DISMISSED_SESSION_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleLogin = () => {
    playClick();
    setOpen(false);
    try {
      sessionStorage.setItem(OFFER_DISMISSED_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    openAuthPrompt();
  };

  const heading =
    lang === 'bn'
      ? visitCount >= 2
        ? `আবার এসেছো! এ নিয়ে ${visitCount} বার!`
        : 'স্বাগতম X Rate-এ বন্ধু!'
      : visitCount >= 2
      ? `Welcome back! Visit #${visitCount}!`
      : 'Welcome to X Rate!';

  const speech =
    lang === 'bn'
      ? visitCount >= 2
        ? 'তুমি তো এখন রেগুলার! ফ্রি অ্যাকাউন্ট খুললে স্কোর ও ব্যাজগুলো তোমার নামে থাকবে, যেকোনো ডিভাইসে।'
        : 'ফ্রি লগইন করে নাও! তাহলে তোমার প্রিয় গেম, প্লে স্ট্রিক ও স্কোর সব সময় সেভ থাকবে।'
      : visitCount >= 2
      ? 'You are becoming a regular! Sign in free to keep your scores & badges synced across every device.'
      : 'Sign in free to save your favorite games, daily play streak, and ratings on every device.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B0E1E]/60 backdrop-blur-xs p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      onClick={dismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="xr-sheet-up relative w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#141428] border border-white/12 text-white shadow-2xl px-5 pt-3 pb-6 space-y-5"
      >
        {/* Drag handle */}
        <div className="mx-auto h-1 w-10 rounded-full bg-white/25" aria-hidden="true" />

        <button
          type="button"
          onClick={dismiss}
          aria-label={lang === 'bn' ? 'বন্ধ করো' : 'Close'}
          className="absolute right-4 top-4 h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-slate-300 transition"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-display text-lg sm:text-xl font-extrabold text-white pr-8">
          {heading}
        </h2>

        {/* Mascot + Speech Bubble */}
        <div className="flex items-center gap-3">
          <div className="shrink-0 -ml-1">
            <AiBotMascot size={78} mood="wave" />
          </div>
          <div className="relative flex-1 rounded-2xl rounded-tl-md bg-[#F3F4F6] text-[#111827] px-4 py-3 text-[13px] sm:text-sm font-medium leading-relaxed shadow-md">
            {speech}
          </div>
        </div>

        {/* Crisp Benefit List */}
        <ul className="space-y-2.5 text-sm text-slate-200 pl-1">
          <li className="flex items-center gap-3">
            <span className="h-7 w-7 rounded-xl bg-amber-500/15 text-amber-400 inline-flex items-center justify-center shrink-0">
              <Trophy className="h-4 w-4" />
            </span>
            <span>
              {lang === 'bn'
                ? 'তোমার স্কোর ও ব্যাজ তোমার নামে লিডারবোর্ডে'
                : 'Your scores & badges on the leaderboard'}
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="h-7 w-7 rounded-xl bg-amber-500/15 text-amber-400 inline-flex items-center justify-center shrink-0">
              <Smartphone className="h-4 w-4" />
            </span>
            <span>
              {lang === 'bn'
                ? 'ফোন বদলালেও প্রগ্রেস ও ফেভারিট থাকবে'
                : 'Favorites & streak stay synced across devices'}
            </span>
          </li>
        </ul>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => void handleLogin()}
            className="xr-btn-press w-full h-12 rounded-2xl bg-gradient-to-r from-[#FBBF24] to-[#F59E0B] hover:brightness-105 text-[#111827] font-display text-sm sm:text-base font-extrabold shadow-lg shadow-amber-500/20 transition"
          >
            {lang === 'bn' ? 'লগইন করো' : 'Sign In Free'}
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="w-full py-2 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white transition"
          >
            {lang === 'bn' ? 'পরে' : 'Maybe later'}
          </button>
        </div>
      </div>
    </div>
  );
};
