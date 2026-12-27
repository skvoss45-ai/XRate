import React from 'react';
import { createPortal } from 'react-dom';
import { Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { playClick } from '../lib/sounds';

interface GuestScorePromptProps {
  open: boolean;
  onCreateAccount: () => void;
  onContinueGuest: () => void;
}

/**
 * Sleek dark warm-glow guest save prompt matching the user's attached reference.
 */
export const GuestScorePrompt: React.FC<GuestScorePromptProps> = ({
  open,
  onCreateAccount,
  onContinueGuest,
}) => {
  const { lang } = useApp();
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-sm p-5"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'স্কোরটা রেখে দেবে?' : 'Save your score?'}
    >
      <div className="xr-anim-pop relative w-full max-w-sm rounded-[28px] bg-[#160E0D] border border-amber-500/25 shadow-[0_0_60px_rgba(239,68,68,0.2)] p-6 sm:p-7 text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400 shadow-inner">
          <Trophy className="h-7 w-7" />
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
          {lang === 'bn' ? 'স্কোরটা রেখে দেবে?' : 'Save your score?'}
        </h2>

        <p className="text-sm text-slate-300 leading-relaxed">
          {lang === 'bn'
            ? 'গেস্ট হিসেবে খেললে স্কোর সেভ হয় না। অ্যাকাউন্ট খুললে স্কোর লিডারবোর্ডে উঠবে, ব্যাজ জমবে।'
            : 'Scores are not saved as a guest. Create a free account to appear on the leaderboard and earn badges.'}
        </p>

        <div className="pt-2 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              playClick();
              onCreateAccount();
            }}
            className="xr-btn-press w-full h-12 rounded-2xl bg-gradient-to-b from-[#EF4444] to-[#B91C1C] hover:brightness-110 text-white font-display text-base font-extrabold shadow-lg shadow-red-600/30 transition"
          >
            {lang === 'bn' ? 'অ্যাকাউন্ট খুলে খেলি' : 'Create Account & Save'}
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              onContinueGuest();
            }}
            className="w-full py-2 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white transition"
          >
            {lang === 'bn' ? 'গেস্টেই খেলো' : 'Continue as Guest'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
