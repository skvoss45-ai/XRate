import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  Star,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getFriendlyErrorMessage,
  resetPasswordEmail,
  signInWithEmail,
  signUpWithEmail,
} from '../lib/firebase';
import { playClick, playSuccess } from '../lib/sounds';
import { AiBotMascot } from './AiBotMascot';

type AuthMode = 'signin' | 'signup' | 'reset';

export const AuthModal: React.FC = () => {
  const { authPromptOpen, closeAuthPrompt, signIn, showToast, lang } = useApp();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!authPromptOpen || typeof document === 'undefined') return null;

  const mapAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : '';
    if (raw.includes('operation-not-allowed')) {
      return lang === 'bn'
        ? 'ইমেইল লগইন চালু নেই — উপরের "গুগল দিয়ে এগিয়ে যাও" বাটন ব্যবহার করুন।'
        : 'Email sign-in is disabled in Firebase — please use Continue with Google above.';
    }
    if (raw.includes('invalid-credential') || raw.includes('wrong-password') || raw.includes('user-not-found')) {
      return lang === 'bn'
        ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।'
        : 'Incorrect email or password.';
    }
    if (raw.includes('email-already-in-use')) {
      return lang === 'bn'
        ? 'এই ইমেইলে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।'
        : 'An account already exists with this email. Please sign in.';
    }
    if (raw.includes('weak-password')) {
      return lang === 'bn'
        ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
        : 'Password must be at least 6 characters.';
    }
    return getFriendlyErrorMessage(err, lang === 'bn' ? 'লগইন করা যায়নি।' : 'Authentication failed.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg(lang === 'bn' ? 'সঠিক ইমেইল দিন।' : 'Please enter your email.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'reset') {
        await resetPasswordEmail(email);
        playSuccess();
        setInfoMsg(
          lang === 'bn'
            ? 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে!'
            : 'Password reset link sent to your email!',
        );
      } else if (mode === 'signup') {
        await signUpWithEmail(email, password, name);
        playSuccess();
        closeAuthPrompt();
        showToast(lang === 'bn' ? 'অ্যাকাউন্ট তৈরি হয়েছে! স্বাগতম।' : 'Account created! Welcome.', 'success');
      } else {
        await signInWithEmail(email, password);
        playSuccess();
        closeAuthPrompt();
        showToast(lang === 'bn' ? 'X Rate-এ সফলভাবে লগইন হয়েছে।' : 'Signed in to X Rate.', 'success');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    playClick();
    setErrorMsg('');
    setInfoMsg('');
    closeAuthPrompt();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[92] flex items-center justify-center bg-[#06061A]/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="xr-auth-title"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="xr-anim-pop relative w-full max-w-[420px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[28px] p-[1.5px] bg-gradient-to-b from-[#38BDF8] via-[#8B5CF6] to-[#EC4899] shadow-[0_0_55px_rgba(124,58,237,0.45)]"
      >
        <div className="relative rounded-[26.5px] bg-gradient-to-b from-[#0E1032] via-[#120B36] to-[#0A0B24] px-5 pt-4 pb-6 text-white space-y-4 overflow-hidden">
          {/* Ambient neon glow orbs */}
          <div className="pointer-events-none absolute -top-16 -right-12 h-40 w-40 rounded-full bg-fuchsia-600/25 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-sky-500/25 blur-3xl" aria-hidden="true" />

          {/* Top Bar: Back/Close + Brand */}
          <div className="relative flex items-center justify-between">
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-slate-200 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'ফিরে যাও' : 'Back'}</span>
            </button>

            <span className="font-display text-sm font-black tracking-wider bg-gradient-to-r from-[#38BDF8] via-[#C084FC] to-[#F472B6] bg-clip-text text-transparent">
              X RATE
            </span>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close sign-in dialog"
              className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-slate-200 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Header + Peeking Robot Mascot */}
          <div className="relative flex items-center justify-between gap-2 pt-1">
            <div className="space-y-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/40 bg-purple-500/20 px-3 py-0.5 text-[11px] font-bold text-amber-300">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                {lang === 'bn' ? 'X RATE অ্যাকাউন্ট' : 'X RATE ACCOUNT'}
              </span>
              <h2 id="xr-auth-title" className="font-display text-2xl sm:text-[26px] font-black leading-tight text-white">
                {mode === 'signup'
                  ? lang === 'bn' ? 'নতুন অ্যাকাউন্ট খোলো' : 'Create Account'
                  : mode === 'reset'
                  ? lang === 'bn' ? 'পাসওয়ার্ড রিসেট' : 'Reset Password'
                  : lang === 'bn' ? 'লগইন করুন' : 'Welcome Back'}
              </h2>
              <p className="text-xs font-medium text-purple-200/90">
                {lang === 'bn' ? 'তোমার অ্যাকাউন্ট দিয়ে এগিয়ে যাও!' : 'Play beyond limits across every device!'}
              </p>
            </div>
            <div className="shrink-0 -mr-1">
              <AiBotMascot size={74} mood="wave" />
            </div>
          </div>

          {/* Neon Feature List Card */}
          {mode !== 'reset' && (
            <div className="relative rounded-2xl border border-[#8B5CF6]/45 bg-[#1B1348]/70 p-3.5 space-y-2 shadow-inner">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>{lang === 'bn' ? 'এক অ্যাকাউন্টে অনেক সুবিধা' : 'One account, endless perks'}</span>
              </p>
              <ul className="space-y-1.5 text-xs text-slate-100">
                <li className="flex items-center gap-2">
                  <Gamepad2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>{lang === 'bn' ? 'যেকোনো গেম এক ক্লিকে খেলো ও রেট দাও' : 'Play & rate awesome games instantly'}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>{lang === 'bn' ? 'লিডারবোর্ড ও সাপ্তাহিক ব্যাজে নাম তোলো' : 'Climb the leaderboard & unlock badges'}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Flame className="h-3.5 w-3.5 text-orange-400 shrink-0" />
                  <span>{lang === 'bn' ? 'ফেভারিট ও প্লে স্ট্রিক সব ফোনে সেভ থাকে' : 'Sync favorites & daily streaks everywhere'}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-pink-400 shrink-0" />
                  <span>{lang === 'bn' ? 'সামনে আরও নতুন ফিচার আসছে' : 'More exciting features coming soon'}</span>
                </li>
              </ul>
            </div>
          )}

          {/* Primary Google Sign-In Pill */}
          <button
            type="button"
            onClick={() => {
              playClick();
              void signIn();
            }}
            className="xr-btn-press relative w-full h-12 rounded-full bg-white hover:bg-slate-50 text-[#111827] font-display text-sm sm:text-[15px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-[0_0_24px_rgba(255,255,255,0.28)] transition"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path fill="#4285F4" d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.82Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.3v3.11A12 12 0 0 0 12 24Z" />
              <path fill="#FBBC05" d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58V6.6H1.3a12 12 0 0 0 0 10.8l3.99-3.11Z" />
              <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.6l3.99 3.11C6.23 6.87 8.88 4.76 12 4.76Z" />
            </svg>
            <span>{lang === 'bn' ? 'গুগল দিয়ে এগিয়ে যাও' : 'Continue with Google'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {/* Divider */}
          <div className="relative flex items-center gap-3 text-[11px] font-semibold text-purple-200/75">
            <span className="flex-1 h-px bg-white/15" />
            <span>{lang === 'bn' ? 'অথবা ইমেইল দিয়ে' : 'or with email'}</span>
            <span className="flex-1 h-px bg-white/15" />
          </div>

          {/* Real Firebase Email/Password Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="relative space-y-2.5">
            {mode === 'signup' && (
              <div className="relative">
                <UserIcon className="h-4 w-4 text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={48}
                  placeholder={lang === 'bn' ? 'তোমার নাম' : 'Your name'}
                  className="w-full h-11 rounded-2xl bg-[#1A1444]/85 border border-[#7C3AED]/45 pl-10 pr-4 text-sm text-white placeholder:text-purple-200/60 outline-none focus:border-sky-400 transition"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="h-4 w-4 text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email address'}
                className="w-full h-11 rounded-2xl bg-[#1A1444]/85 border border-[#7C3AED]/45 pl-10 pr-4 text-sm text-white placeholder:text-purple-200/60 outline-none focus:border-sky-400 transition"
              />
            </div>

            {mode !== 'reset' && (
              <div className="relative">
                <Lock className="h-4 w-4 text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                  className="w-full h-11 rounded-2xl bg-[#1A1444]/85 border border-[#7C3AED]/45 pl-10 pr-10 text-sm text-white placeholder:text-purple-200/60 outline-none focus:border-sky-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-200 hover:text-white"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-500/18 border border-red-400/40 px-3 py-2 text-xs font-medium text-red-200">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="rounded-xl bg-emerald-500/18 border border-emerald-400/40 px-3 py-2 text-xs font-medium text-emerald-200">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="xr-btn-press w-full h-11 rounded-full bg-gradient-to-r from-[#0EA5E9] via-[#7C3AED] to-[#EC4899] hover:brightness-110 text-white font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-purple-700/35 disabled:opacity-60 transition"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              <span>
                {mode === 'signup'
                  ? lang === 'bn' ? 'সাইনআপ করুন' : 'Create Account'
                  : mode === 'reset'
                  ? lang === 'bn' ? 'রিসেট লিংক পাঠান' : 'Send Reset Link'
                  : lang === 'bn' ? 'লগইন করুন' : 'Sign In'}
              </span>
            </button>
          </form>

          {/* Footer Links */}
          <div className="relative flex items-center justify-between text-[11px] font-semibold text-purple-200/90 px-1">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setInfoMsg('');
                setMode(mode === 'reset' ? 'signin' : 'reset');
              }}
              className="hover:text-white underline underline-offset-2"
            >
              {mode === 'reset'
                ? lang === 'bn' ? 'লগইনে ফিরুন' : 'Back to Sign In'
                : lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setInfoMsg('');
                setMode(mode === 'signup' ? 'signin' : 'signup');
              }}
              className="text-amber-300 hover:text-amber-200 inline-flex items-center gap-1"
            >
              <span>
                {mode === 'signup'
                  ? lang === 'bn' ? 'লগইন করুন' : 'Sign In'
                  : lang === 'bn' ? 'সাইনআপ করুন' : 'Sign Up'}
              </span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
