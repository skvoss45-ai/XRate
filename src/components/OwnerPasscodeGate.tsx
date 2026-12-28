import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BackButton } from './BackButton';

interface OwnerPasscodeGateProps {
  onUnlocked: (token: string) => void;
}

/**
 * Server-verified passcode gate protecting the X Rate Owner Panel.
 * Never hardcodes any secret and stores the session token strictly in React memory.
 */
export const OwnerPasscodeGate: React.FC<OwnerPasscodeGateProps> = ({ onUnlocked }) => {
  const { lang, navigate } = useApp();
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [configured, setConfigured] = useState(true);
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
        return (await r.json()) as { configured?: boolean };
      })
      .then((data) => {
        if (!active) return;
        setConfigured(Boolean(data.configured));
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'static_host') {
          setErrorMsg(
            lang === 'bn'
              ? 'এই হোস্টিংয়ে ব্যাকএন্ড সার্ভার (/api) চালু নেই — তাই ওনার পাসকোড লক ও AI বট এখানে কাজ করবে না। পুরো সাইট ওনার প্যানেলসহ চালাতে AI Studio Share লিংক অথবা Render ফ্রি ওয়েব সার্ভিস ব্যবহার করো।'
              : 'Backend API routes (/api) are unavailable on this static host, so the Owner passcode lock and AI bot cannot run here. Use the AI Studio link or a Node host like Render.',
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
    const clean = passcode.trim();
    if (!clean) {
      setErrorMsg(lang === 'bn' ? 'পাসওয়ার্ড দিন।' : 'Please enter the passcode.');
      return;
    }

    if (!configured) {
      if (clean.length < 4) {
        setErrorMsg(
          lang === 'bn'
            ? 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।'
            : 'Passcode must be at least 4 characters.',
        );
        return;
      }
      if (clean !== confirmPasscode.trim()) {
        setErrorMsg(
          lang === 'bn'
            ? 'দুটি পাসওয়ার্ড মেলেনি।'
            : 'Passcodes do not match.',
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
        body: JSON.stringify({ passcode: clean }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
        needsSetup?: boolean;
      };

      if (data.needsSetup) {
        setConfigured(false);
        setErrorMsg(
          lang === 'bn'
            ? 'প্রথমবার ব্যবহারের জন্য একটি ওনার পাসওয়ার্ড সেট করুন।'
            : 'Please set up your Owner passcode first.',
        );
        return;
      }

      if (!res.ok || !data.token) {
        setErrorMsg(
          data.error ||
            (lang === 'bn' ? 'পাসওয়ার্ড সঠিক নয়।' : 'Incorrect passcode.'),
        );
        return;
      }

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
      <div className="max-w-md mx-auto my-12 rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-10 flex flex-col items-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--xr-primary)]" />
        <p className="text-sm text-[#64748B]">
          {lang === 'bn' ? 'সিকিউরিটি চেক হচ্ছে…' : 'Checking security lock…'}
        </p>
      </div>
    );
  }

  return (
    <div className="xr-anim-pop max-w-md mx-auto my-8 sm:my-14 rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] shadow-xl p-6 sm:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <BackButton label={lang === 'bn' ? 'ফিরে যাও' : 'Back'} />
      </div>
      <div className="text-center space-y-2">
        <div className="mx-auto h-14 w-14 rounded-2xl xr-gradient text-white flex items-center justify-center shadow-lg shadow-purple-700/25">
          {configured ? <Lock className="h-7 w-7" /> : <KeyRound className="h-7 w-7" />}
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#101323] dark:text-white">
          {lang === 'bn' ? 'X Rate Owner Panel' : 'X Rate Owner Panel'}
        </h1>
        <p className="text-xs sm:text-sm text-[#525B72] dark:text-slate-400 leading-relaxed">
          {configured
            ? lang === 'bn'
              ? 'অ্যাডমিন প্যানেল খুলতে সঠিক সিক্রেট পাসওয়ার্ড দিন।'
              : 'Enter the secret Owner passcode to unlock site controls.'
            : lang === 'bn'
            ? 'প্রথমবার সেটআপ: আপনার অ্যাডমিন প্যানেলের জন্য একটি সিক্রেট পাসওয়ার্ড সেট করুন। পরে Settings > Secrets-এ ADMIN_PASSCODE সেট করেও বদলাতে পারবেন।'
            : 'First-time setup: choose your Owner passcode to lock this panel. You can override it anytime with ADMIN_PASSCODE in Settings > Secrets.'}
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#334155] dark:text-slate-200">
            {configured
              ? lang === 'bn'
                ? 'সিক্রেট পাসওয়ার্ড'
                : 'Owner Passcode'
              : lang === 'bn'
              ? 'নতুন পাসওয়ার্ড'
              : 'New Owner Passcode'}
          </label>
          <div className="relative">
            <input
              type={showCode ? 'text' : 'password'}
              autoFocus
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={lang === 'bn' ? 'পাসওয়ার্ড লিখুন…' : 'Enter passcode…'}
              autoComplete="off"
              className="w-full h-12 rounded-2xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#2A3350] pl-4 pr-11 text-base font-mono-num tracking-widest text-[#101323] dark:text-white outline-none focus:border-[var(--xr-primary)] transition"
            />
            <button
              type="button"
              onClick={() => setShowCode((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#101323] dark:hover:text-white"
              aria-label={showCode ? 'Hide passcode' : 'Show passcode'}
            >
              {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {!configured && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#334155] dark:text-slate-200">
              {lang === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Passcode'}
            </label>
            <input
              type={showCode ? 'text' : 'password'}
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder={lang === 'bn' ? 'আবার লিখুন…' : 'Repeat passcode…'}
              autoComplete="off"
              className="w-full h-12 rounded-2xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#2A3350] px-4 text-base font-mono-num tracking-widest text-[#101323] dark:text-white outline-none focus:border-[var(--xr-primary)] transition"
            />
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="xr-btn-press w-full h-12 rounded-2xl xr-gradient text-sm font-extrabold text-white shadow-lg shadow-purple-700/25 inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ShieldCheck className="h-4 w-4" />
          )}
          {configured
            ? lang === 'bn'
              ? 'আনলক করুন'
              : 'Unlock Panel'
            : lang === 'bn'
            ? 'পাসওয়ার্ড সেট ও আনলক করুন'
            : 'Save Passcode & Unlock'}
        </button>
      </form>

      <div className="pt-2 border-t border-[#F0F2F7] dark:border-[#1E253B] flex items-center justify-between text-xs text-[#64748B]">
        <span>
          {lang === 'bn' ? 'সার্ভার-ভেরিফায়েড সিকিউরিটি' : 'Server-verified lock'}
        </span>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="font-bold text-[var(--xr-primary)] hover:underline"
        >
          {lang === 'bn' ? 'হোমে ফিরুন' : 'Back Home'}
        </button>
      </div>
    </div>
  );
};
