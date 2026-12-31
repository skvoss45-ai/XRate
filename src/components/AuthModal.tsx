import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getFriendlyAuthErrorMessage,
  isInAppBrowser,
  isMobileDevice,
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import { recordAppIssue } from '../lib/siteHealth';
import { playClick, playSuccess } from '../lib/sounds';
import { AiBotMascot } from './AiBotMascot';

type AuthMode = 'signin' | 'signup' | 'reset';

export const AuthModal: React.FC = () => {
  const { authPromptOpen, closeAuthPrompt, refreshProfile, showToast, lang } = useApp();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [showBrowserTip, setShowBrowserTip] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  if (!authPromptOpen || typeof document === 'undefined') return null;

  const inApp = isInAppBrowser();
  const onMobile = isMobileDevice();

  const switchMode = (next: AuthMode) => {
    playClick();
    setErrorMsg('');
    setInfoMsg('');
    setMode(next);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      showToast(
        lang === 'bn'
          ? 'লিংক কপি হয়েছে! এখন Chrome বা Safari ব্রাউজারে পেস্ট করে খুলুন।'
          : 'Link copied! Open it in Chrome or Safari to sign in easily.',
        'success',
      );
      window.setTimeout(() => setCopiedUrl(false), 2600);
    } catch {
      showToast(
        lang === 'bn'
          ? 'ব্রাউজারের অ্যাড্রেস বার থেকে লিংক কপি করুন।'
          : 'Please copy the URL from your address bar.',
        'info',
      );
    }
  };

  const handleCopyDomain = async () => {
    const host = window.location.hostname || '';
    if (!host) return;
    try {
      await navigator.clipboard.writeText(host);
      setCopiedDomain(true);
      showToast(
        lang === 'bn'
          ? `"${host}" কপি হয়েছে! Firebase Authorized domains-এ পেস্ট করো।`
          : `Copied "${host}"! Paste it into Firebase Authorized domains.`,
        'success',
      );
      window.setTimeout(() => setCopiedDomain(false), 2600);
    } catch {
      showToast(host, 'info');
    }
  };

  const handleGoogleSignIn = async () => {
    playClick();
    setErrorMsg('');
    setInfoMsg('');
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
      playSuccess();
      setShowBrowserTip(false);
      closeAuthPrompt();
      showToast(
        lang === 'bn' ? 'Google অ্যাকাউন্ট দিয়ে সফলভাবে লগইন হয়েছে!' : 'Signed in to X Rate.',
        'success',
      );
    } catch (err) {
      recordAppIssue('auth', err);
      const raw = err instanceof Error ? err.message : String(err || '');
      if (
        raw.includes('popup-blocked') ||
        raw.includes('operation-not-supported-in-this-environment') ||
        raw.includes('unauthorized-domain') ||
        raw.includes('popup-closed-by-user') ||
        inApp ||
        onMobile
      ) {
        setShowBrowserTip(true);
      }
      setErrorMsg(getFriendlyAuthErrorMessage(err, lang));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg(
        lang === 'bn' ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email address.',
      );
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await resetPasswordEmail(cleanEmail);
        playSuccess();
        setInfoMsg(
          lang === 'bn'
            ? 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে!'
            : 'Password reset link sent to your email!',
        );
      } catch (err) {
        recordAppIssue('auth', err);
        setErrorMsg(getFriendlyAuthErrorMessage(err, lang));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup' && displayName.trim().length < 2) {
      setErrorMsg(
        lang === 'bn'
          ? 'দয়া করে তোমার সঠিক নাম লেখো (কমপক্ষে ২ অক্ষর)।'
          : 'Please enter your display name (at least 2 characters).',
      );
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters long.',
      );
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(cleanEmail, password, displayName.trim());
        await refreshProfile().catch(() => {});
        playSuccess();
        closeAuthPrompt();
        showToast(
          lang === 'bn'
            ? `স্বাগতম ${displayName.trim()}! তোমার অ্যাকাউন্ট তৈরি হয়েছে।`
            : `Welcome ${displayName.trim()}! Your account is ready.`,
          'success',
        );
      } else {
        await signInWithEmail(cleanEmail, password);
        playSuccess();
        closeAuthPrompt();
        showToast(
          lang === 'bn' ? 'X Rate-এ সফলভাবে লগইন হয়েছে!' : 'Signed in to X Rate.',
          'success',
        );
      }
    } catch (err) {
      recordAppIssue('auth', err);
      setErrorMsg(getFriendlyAuthErrorMessage(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    playClick();
    setErrorMsg('');
    setInfoMsg('');
    setShowBrowserTip(false);
    closeAuthPrompt();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[92] flex items-center justify-center bg-[#070918]/82 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="xr-auth-title"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="xr-anim-pop relative w-full max-w-[420px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[30px] p-[1.5px] bg-gradient-to-br from-[#38BDF8] via-[#8B5CF6] to-[#EC4899] shadow-[0_0_55px_rgba(124,58,237,0.45)]"
      >
        <div className="relative rounded-[28.5px] bg-gradient-to-b from-[#0E1130] via-[#130D36] to-[#090B20] px-5 pt-4 pb-6 text-white space-y-4 overflow-hidden">
          <div className="pointer-events-none absolute -top-20 -right-14 h-44 w-44 rounded-full bg-fuchsia-600/25 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-20 -left-14 h-44 w-44 rounded-full bg-sky-500/22 blur-3xl" aria-hidden="true" />

          {/* Top Bar */}
          <div className="relative flex items-center justify-between">
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-slate-200 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'ফিরে যাও' : 'Back'}</span>
            </button>

            <span className="font-display text-sm font-black tracking-widest bg-gradient-to-r from-[#38BDF8] via-[#C084FC] to-[#F472B6] bg-clip-text text-transparent">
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

          {/* Heading + Mascot */}
          <div className="relative flex items-center justify-between gap-2 pt-1">
            <div className="space-y-1.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-300 uppercase">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                {lang === 'bn' ? 'X RATE অ্যাকাউন্ট' : 'X RATE ACCOUNT'}
              </span>
              <h2 id="xr-auth-title" className="font-display text-2xl sm:text-[26px] font-black leading-tight text-white">
                {mode === 'signup'
                  ? lang === 'bn' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'Create Account'
                  : mode === 'reset'
                  ? lang === 'bn' ? 'পাসওয়ার্ড রিসেট' : 'Reset Password'
                  : lang === 'bn' ? 'লগইন করুন' : 'Sign In'}
              </h2>
              <p className="text-xs font-medium text-purple-200/85">
                {mode === 'reset'
                  ? lang === 'bn' ? 'ইমেইলে রিসেট লিংক পাঠানো হবে' : 'We will email you a reset link'
                  : lang === 'bn' ? 'তোমার অ্যাকাউন্ট দিয়ে এগিয়ে যাও!' : 'Continue with your account!'}
              </p>
            </div>
            <div className="shrink-0 -mr-1">
              <AiBotMascot size={74} mood="wave" />
            </div>
          </div>

          {/* Mobile In-App Browser Helper Banner */}
          {(inApp || showBrowserTip) && (
            <div className="relative rounded-2xl border border-amber-400/40 bg-amber-500/14 p-3 space-y-2.5">
              <p className="flex items-start gap-2 text-[11px] font-semibold text-amber-100 leading-relaxed">
                <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  {lang === 'bn'
                    ? 'মোবাইলে Google লগইন পপআপ না আসলে সাইটের লিংক কপি করে Chrome / Safari ব্রাউজারে খুলুন, অথবা নিচে নাম ও ইমেইল দিয়ে অ্যাকাউন্ট খুলুন।'
                    : 'If Google popup does not open on mobile, copy the link into Chrome/Safari or use Name & Email below.'}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="xr-btn-press inline-flex items-center gap-1.5 rounded-xl bg-amber-400 text-[#111827] px-3 py-1.5 text-[11px] font-extrabold hover:brightness-105 transition"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedUrl ? (lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!') : lang === 'bn' ? 'লিংক কপি করো' : 'Copy Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="xr-btn-press inline-flex items-center gap-1 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-3 py-1.5 text-[11px] font-bold text-white transition"
                >
                  {lang === 'bn' ? 'নাম ও ইমেইলে সাইনআপ' : 'Name & Email Sign Up'}
                </button>
              </div>
            </div>
          )}

          {/* Primary Google Sign-In Button */}
          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={googleBusy || busy}
                onClick={() => void handleGoogleSignIn()}
                className="xr-btn-press relative w-full h-12 rounded-2xl bg-white hover:bg-slate-50 text-[#111827] font-display text-sm font-extrabold inline-flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-65 transition"
              >
                {googleBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#6D28D9]" />
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.82Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.3v3.11A12 12 0 0 0 12 24Z" />
                    <path fill="#FBBC05" d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58V6.6H1.3a12 12 0 0 0 0 10.8l3.99-3.11Z" />
                    <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.6l3.99 3.11C6.23 6.87 8.88 4.76 12 4.76Z" />
                  </svg>
                )}
                <span>
                  {googleBusy
                    ? lang === 'bn' ? 'খোলা হচ্ছে...' : 'Opening Google...'
                    : lang === 'bn' ? 'গুগল দিয়ে এগিয়ে যাও →' : 'Continue with Google →'}
                </span>
              </button>

              <div className="relative flex items-center gap-3 text-[11px] font-semibold text-purple-200/70">
                <span className="flex-1 h-px bg-white/15" />
                <span>{lang === 'bn' ? 'অথবা নাম ও ইমেইল দিয়ে' : 'or with Name & Email'}</span>
                <span className="flex-1 h-px bg-white/15" />
              </div>
            </>
          )}

          {/* Email / Password Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="relative space-y-3">
            {mode === 'signup' && (
              <div className="relative">
                <UserIcon className="h-4 w-4 text-sky-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={48}
                  autoComplete="name"
                  placeholder={lang === 'bn' ? 'তোমার নাম (যেমন: Sahed)' : 'Your name (e.g. Sahed)'}
                  className="w-full h-12 rounded-2xl bg-[#1A1444]/90 border border-[#7C3AED]/45 pl-10 pr-4 text-sm text-white placeholder:text-purple-200/45 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 transition"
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
                autoComplete="email"
                placeholder={lang === 'bn' ? 'name@gmail.com' : 'name@gmail.com'}
                className="w-full h-12 rounded-2xl bg-[#1A1444]/90 border border-[#7C3AED]/45 pl-10 pr-4 text-sm text-white placeholder:text-purple-200/45 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 transition"
              />
            </div>

            {mode !== 'reset' && (
              <div className="relative">
                <Lock className="h-4 w-4 text-pink-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder={lang === 'bn' ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Password (min 6 characters)'}
                  className="w-full h-12 rounded-2xl bg-[#1A1444]/90 border border-[#7C3AED]/45 pl-10 pr-11 text-sm text-white placeholder:text-purple-200/45 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-purple-200 hover:text-white"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-500/18 border border-red-400/45 px-3 py-2.5 text-xs font-medium text-red-100 leading-relaxed space-y-2">
                <p>{errorMsg}</p>
                {errorMsg.includes('Authorized domains') ? (
                  <button
                    type="button"
                    onClick={() => void handleCopyDomain()}
                    className="xr-btn-press inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 px-2.5 py-1 text-[11px] font-bold text-white transition"
                  >
                    {copiedDomain ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                    <span>
                      {copiedDomain
                        ? lang === 'bn' ? 'ডোমেইন কপি হয়েছে!' : 'Domain copied!'
                        : lang === 'bn' ? `ডোমেইন কপি করো (${window.location.hostname})` : `Copy ${window.location.hostname}`}
                    </span>
                  </button>
                ) : null}
              </div>
            )}
            {infoMsg && (
              <div className="rounded-xl bg-emerald-500/18 border border-emerald-400/40 px-3 py-2.5 text-xs font-medium text-emerald-100 leading-relaxed">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || googleBusy}
              className="xr-btn-press w-full h-12 rounded-2xl bg-gradient-to-r from-[#38BDF8] via-[#8B5CF6] to-[#EC4899] hover:brightness-110 text-white font-display text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(124,58,237,0.4)] disabled:opacity-60 transition"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              <span>
                {mode === 'signup'
                  ? lang === 'bn' ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Account'
                  : mode === 'reset'
                  ? lang === 'bn' ? 'রিসেট লিংক পাঠান' : 'Send Reset Link'
                  : lang === 'bn' ? 'লগইন করুন' : 'Sign In'}
              </span>
            </button>
          </form>

          {/* Footer Links */}
          <div className="relative flex items-center justify-between text-xs font-semibold px-1 pt-0.5">
            <button
              type="button"
              onClick={() => switchMode(mode === 'reset' ? 'signin' : 'reset')}
              className="text-purple-200/85 hover:text-white underline underline-offset-2"
            >
              {mode === 'reset'
                ? lang === 'bn' ? 'লগইনে ফিরুন' : 'Back to Sign In'
                : lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
            </button>
            <button
              type="button"
              onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')}
              className="text-amber-300 hover:text-amber-200 font-bold"
            >
              {mode === 'signup'
                ? lang === 'bn' ? 'আগের অ্যাকাউন্টে লগইন →' : 'Have an account? Sign In →'
                : lang === 'bn' ? 'নতুন সাইনআপ →' : 'New here? Sign Up →'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
