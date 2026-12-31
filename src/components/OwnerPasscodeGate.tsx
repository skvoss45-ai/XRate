import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Eye,
  EyeOff,
  Hash,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface OwnerPasscodeGateProps {
  onUnlocked: (token: string) => void;
}

/**
 * Server-verified Username + Password vault protecting the X Rate Owner Panel.
 * Credentials are never hardcoded in client code; session token lives only in React memory.
 */
export const OwnerPasscodeGate: React.FC<OwnerPasscodeGateProps> = ({ onUnlocked }) => {
  const { lang, navigate } = useApp();
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [requiresUsername, setRequiresUsername] = useState(true);
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status', { method: 'POST' })
      .then(async (r) => {
        if (!r.ok) {
          throw new Error(r.status === 404 ? 'static_host' : 'server_error');
        }
        const ct = r.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          throw new Error('static_host');
        }
        return (await r.json()) as { configured?: boolean; requiresUsername?: boolean };
      })
      .then((data) => {
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setRequiresUsername(data.requiresUsername !== false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'static_host') {
          setErrorMsg(
            lang === 'bn'
              ? 'এই হোস্টিংয়ে ব্যাকএন্ড সার্ভার (/api) চালু নেই — তাই ওনার লক ও AI বট এখানে কাজ করবে না। পুরো সাইট চালাতে AI Studio লিংক অথবা Render ফ্রি ওয়েব সার্ভিস ব্যবহার করো।'
              : 'Backend API routes (/api) are unavailable on this static host, so the Owner vault and AI bot cannot run here. Use the AI Studio link or a Node host like Render.',
          );
          return;
        }
        setErrorMsg(
          lang === 'bn'
            ? 'সার্ভারের সাথে সংযোগ করা যাচ্ছে না। একটু পর আবার চেষ্টা করুন।'
            : 'Could not reach server. Please try again.',
        );
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = passcode.trim();

    if (requiresUsername && cleanUser.length < 3) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক ওনার ইউজারনেম লিখুন (কমপক্ষে ৩ অক্ষর)।'
          : 'Please enter a valid username (at least 3 characters).',
      );
      return;
    }

    if (!cleanPass) {
      setErrorMsg(lang === 'bn' ? 'পাসওয়ার্ড দিন।' : 'Please enter your password.');
      return;
    }

    if (!configured) {
      if (cleanPass.length < 4) {
        setErrorMsg(
          lang === 'bn'
            ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।'
            : 'Password must be at least 4 characters.',
        );
        return;
      }
      if (cleanPass !== confirmPasscode.trim()) {
        setErrorMsg(
          lang === 'bn' ? 'দুটি পাসওয়ার্ড মেলেনি।' : 'Passwords do not match.',
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = configured ? '/api/admin/verify' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUser,
          passcode: cleanPass,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
        needsSetup?: boolean;
      };

      if (data.needsSetup) {
        setConfigured(false);
        setRequiresUsername(true);
        setErrorMsg(
          lang === 'bn'
            ? 'প্রথমবার ব্যবহারের জন্য ওনার ইউজারনেম ও পাসওয়ার্ড সেট করুন।'
            : 'Please set up your Owner username and password first.',
        );
        return;
      }

      if (!res.ok || !data.token) {
        setErrorMsg(
          data.error ||
            (lang === 'bn' ? 'ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।' : 'Incorrect username or password.'),
        );
        return;
      }

      setUsername('');
      setPasscode('');
      setConfirmPasscode('');
      onUnlocked(data.token);
    } catch {
      setErrorMsg(
        lang === 'bn' ? 'নেটওয়ার্ক সমস্যা হয়েছে।' : 'Network error. Please retry.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingStatus) {
    return (
      <div className="max-w-md mx-auto my-14 rounded-[30px] p-[1.5px] bg-gradient-to-br from-[#38BDF8] via-[#8B5CF6] to-[#EC4899] shadow-xl">
        <div className="rounded-[28.5px] bg-gradient-to-b from-[#0D1030] to-[#080A1F] p-12 flex flex-col items-center gap-3 text-white">
          <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
          <p className="text-sm text-purple-200/85">
            {lang === 'bn' ? 'সিকিউরিটি ভল্ট চেক হচ্ছে…' : 'Checking Owner Vault…'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="xr-anim-pop max-w-[440px] mx-auto my-6 sm:my-12 rounded-[32px] p-[1.5px] bg-gradient-to-br from-[#38BDF8] via-[#8B5CF6] to-[#EC4899] shadow-[0_20px_70px_rgba(124,58,237,0.42)]">
      <div className="relative rounded-[30.5px] bg-gradient-to-b from-[#0D1030] via-[#130C38] to-[#080A1F] p-6 sm:p-8 text-white space-y-6 overflow-hidden">
        {/* Glow Orbs */}
        <div className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-fuchsia-600/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-sky-500/25 blur-3xl" aria-hidden="true" />

        {/* Top Bar */}
        <div className="relative flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-slate-200 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'হোমে ফিরুন' : 'Home'}</span>
          </button>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/35 px-2.5 py-1 text-[10px] font-extrabold text-amber-300 tracking-wider uppercase">
            <Crown className="h-3 w-3" />
            Owner Vault
          </span>
        </div>

        {/* Badge & Heading */}
        <div className="relative text-center space-y-2.5">
          <div className="mx-auto relative h-16 w-16 rounded-2xl bg-gradient-to-br from-[#0EA5E9] via-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center shadow-[0_0_32px_rgba(124,58,237,0.6)]">
            {configured ? <Lock className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
          </div>
          <h1 className="font-display text-2xl sm:text-[26px] font-black tracking-tight text-white">
            X Rate Owner Panel
          </h1>
          <p className="text-xs sm:text-sm text-purple-200/80 leading-relaxed max-w-xs mx-auto">
            {configured
              ? requiresUsername
                ? lang === 'bn'
                  ? 'অ্যাডমিন প্যানেল আনলক করতে তোমার ইউজারনেম ও পাসওয়ার্ড দাও।'
                  : 'Enter your Owner username and password to unlock controls.'
                : lang === 'bn'
                ? 'অ্যাডমিন প্যানেল আনলক করতে পাসওয়ার্ড দাও।'
                : 'Enter your Owner passcode to unlock controls.'
              : lang === 'bn'
              ? 'প্রথমবার সেটআপ: তোমার পছন্দের ওনার ইউজারনেম ও পাসওয়ার্ড সেট করো। পরে Settings → Secrets-এ ADMIN_USERNAME ও ADMIN_PASSCODE দিয়েও বদলাতে পারবে।'
              : 'First-time setup: set your Owner username and password. Override anytime via ADMIN_USERNAME and ADMIN_PASSCODE in Secrets.'}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="relative space-y-4">
          {requiresUsername && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-purple-100/90 pl-1">
                {lang === 'bn' ? 'ওনার ইউজারনেম' : 'Owner Username'}
              </label>
              <div className="relative">
                <UserCheck className="h-4 w-4 text-sky-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={lang === 'bn' ? 'ইউজারনেম লিখুন…' : 'Enter username…'}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full h-12 rounded-2xl bg-[#1A1444]/90 border border-[#7C3AED]/45 pl-10 pr-4 text-sm font-semibold text-white placeholder:text-purple-200/40 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 transition"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-purple-100/90 pl-1">
              {configured
                ? lang === 'bn'
                  ? 'পাসওয়ার্ড'
                  : 'Password'
                : lang === 'bn'
                ? 'নতুন পাসওয়ার্ড'
                : 'New Password'}
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-pink-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showCode ? 'text' : 'password'}
                autoFocus={!requiresUsername}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={lang === 'bn' ? 'পাসওয়ার্ড লিখুন…' : 'Enter password…'}
                autoComplete={configured ? 'current-password' : 'new-password'}
                className="w-full h-12 rounded-2xl bg-[#1A1444]/90 border border-[#7C3AED]/45 pl-10 pr-11 text-base font-mono-num tracking-widest text-white placeholder:text-purple-200/40 placeholder:tracking-normal outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 transition"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-purple-200 hover:text-white"
                aria-label={showCode ? 'Hide password' : 'Show password'}
              >
                {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {!configured && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-purple-100/90 pl-1">
                {lang === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'}
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-purple-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showCode ? 'text' : 'password'}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder={lang === 'bn' ? 'আবার লিখুন…' : 'Repeat password…'}
                  autoComplete="new-password"
                  className="w-full h-12 rounded-2xl bg-[#1A1444]/90 border border-[#7C3AED]/45 pl-10 pr-4 text-base font-mono-num tracking-widest text-white placeholder:text-purple-200/40 placeholder:tracking-normal outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 transition"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-500/18 border border-red-400/45 px-3.5 py-2.5 text-xs font-semibold text-red-100 leading-relaxed">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="xr-btn-press w-full h-12 rounded-2xl bg-gradient-to-r from-[#0EA5E9] via-[#7C3AED] to-[#EC4899] hover:brightness-110 text-sm font-extrabold text-white shadow-[0_8px_28px_rgba(124,58,237,0.45)] inline-flex items-center justify-center gap-2 disabled:opacity-60 transition"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            {configured
              ? lang === 'bn'
                ? 'ভল্ট আনলক করুন'
                : 'Unlock Owner Panel'
              : lang === 'bn'
              ? 'সেটআপ ও আনলক করুন'
              : 'Save & Unlock Panel'}
          </button>
        </form>

        <div className="relative pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-purple-200/70">
          <span className="inline-flex items-center gap-1.5 text-emerald-300/90 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'সার্ভার-ভেরিফায়েড নিরাপত্তা' : 'Server-verified vault'}
          </span>
          <span>
            {lang === 'bn' ? 'PLAY BEYOND LIMITS' : 'PLAY BEYOND LIMITS'}
          </span>
        </div>
      </div>
    </div>
  );
};
