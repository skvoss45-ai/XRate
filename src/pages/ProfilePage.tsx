import React, { useEffect, useMemo, useState } from 'react';
import { Award, Bell, Clock, Flame, Heart, Lock, LogOut, Moon, RefreshCw, Save, Shield, Star, Sun, Trophy, User as UserIcon, Volume2, VolumeX } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { fetchUserReviews, updateOwnPrivatePrefs, updateOwnPublicProfile } from '../lib/db';
import { getFriendlyErrorMessage, isBootstrappedOwnerEmail, signInWithGoogle } from '../lib/firebase';
import { computePlayerBadges, getStreakState } from '../lib/streaks';
import { formatTimestamp } from '../lib/utils';
import type { ReviewRecord } from '../types';

const GAME_ALERTS_KEY = 'xrate_game_alerts_enabled';

export const ProfilePage: React.FC<{ mode: 'profile' | 'settings' }> = ({ mode }) => {
  const {
    firebaseUser,
    publicProfile,
    privateProfile,
    refreshProfile,
    openAuthPrompt,
    favorites,
    playHistory,
    navigate,
    theme,
    toggleTheme,
    showToast,
    isOwner,
    lang,
    soundEnabled,
    toggleSound,
    signOutUser,
    switchGoogleAccount,
  } = useApp();

  const [username, setUsername] = useState(publicProfile?.username ?? '');
  const [displayName, setDisplayName] = useState(publicProfile?.displayName ?? '');
  const [photoUrl, setPhotoUrl] = useState(publicProfile?.photoUrl ?? '');
  const [notifNewGames, setNotifNewGames] = useState(privateProfile?.notifNewGames ?? true);
  const [notifFeatured, setNotifFeatured] = useState(privateProfile?.notifFeatured ?? true);
  const [notifAccount, setNotifAccount] = useState(privateProfile?.notifAccount ?? true);
  const [saving, setSaving] = useState(false);
  const [accountBusy, setAccountBusy] = useState<'logout' | 'switch' | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [myReviews, setMyReviews] = useState<ReviewRecord[]>([]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [photoUrl]);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GAME_ALERTS_KEY) === '1' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted';
    } catch {
      return false;
    }
  });

  const isUnverifiedOwnerEmail =
    Boolean(firebaseUser) &&
    isBootstrappedOwnerEmail(firebaseUser?.email) &&
    !firebaseUser?.emailVerified &&
    !isOwner;

  const handleToggleBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') {
      showToast(
        lang === 'bn'
          ? 'এই ব্রাউজারে নোটিফিকেশন অ্যালার্ট সাপোর্ট করে না।'
          : 'Browser notifications are not supported on this device.',
        'info',
      );
      return;
    }
    if (browserAlertsEnabled) {
      setBrowserAlertsEnabled(false);
      try { localStorage.setItem(GAME_ALERTS_KEY, '0'); } catch { /* ignore */ }
      showToast(lang === 'bn' ? 'নতুন গেম অ্যালার্ট বন্ধ হয়েছে।' : 'New game alerts turned off.', 'info');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        setBrowserAlertsEnabled(true);
        try { localStorage.setItem(GAME_ALERTS_KEY, '1'); } catch { /* ignore */ }
        new Notification('X Rate', {
          body: lang === 'bn'
            ? 'নতুন গেম ও টুর্নামেন্ট এলে সাথে সাথে তোমাকে জানানো হবে!'
            : 'You will be notified when new games & tournaments drop!',
        });
        showToast(lang === 'bn' ? 'নতুন গেম অ্যালার্ট চালু হয়েছে!' : 'New game alerts enabled!', 'success');
      } else {
        showToast(
          lang === 'bn'
            ? 'ব্রাউজার সেটিংস থেকে নোটিফিকেশন অনুমতি দিন।'
            : 'Please allow notifications in your browser settings.',
          'info',
        );
      }
    } catch {
      showToast(lang === 'bn' ? 'নোটিফিকেশন চালু করা যায়নি।' : 'Could not enable alerts.', 'error');
    }
  };

  const streak = useMemo(() => getStreakState(), []);
  const playerBadges = useMemo(
    () => computePlayerBadges(streak, myReviews.length, favorites.length),
    [streak, myReviews.length, favorites.length],
  );
  const unlockedCount = playerBadges.filter((b) => b.unlocked).length;

  useEffect(() => {
    setUsername(publicProfile?.username ?? '');
    setDisplayName(publicProfile?.displayName ?? '');
    setPhotoUrl(publicProfile?.photoUrl ?? '');
    setNotifNewGames(privateProfile?.notifNewGames ?? true);
    setNotifFeatured(privateProfile?.notifFeatured ?? true);
    setNotifAccount(privateProfile?.notifAccount ?? true);
  }, [publicProfile, privateProfile]);

  useEffect(() => {
    if (!firebaseUser) return;
    void fetchUserReviews(firebaseUser.uid).then(setMyReviews).catch(() => setMyReviews([]));
  }, [firebaseUser]);

  if (!firebaseUser) {
    return (
      <div className="max-w-md mx-auto my-8 space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 flex items-center justify-center text-[var(--xr-primary)]">
            <UserIcon className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-[#101323] dark:text-white">
            {lang === 'bn'
              ? mode === 'profile'
                ? 'প্রোফাইল দেখতে লগইন করুন'
                : 'অ্যাকাউন্ট সিঙ্ক করতে লগইন করুন'
              : `Sign in to manage your ${mode === 'profile' ? 'profile' : 'settings'}`}
          </h1>
          <p className="mt-2 text-sm text-[#525B72] dark:text-slate-400">
            {lang === 'bn'
              ? 'ফেভারিট গেম, প্লে হিস্ট্রি ও কমেন্ট সব ডিভাইসে সেভ রাখতে জিমেইল দিয়ে লগইন করুন।'
              : 'Keep your saved games, play history, reviews, and theme preferences synced across devices.'}
          </p>
          <button
            type="button"
            onClick={openAuthPrompt}
            className="mt-5 rounded-xl xr-gradient px-5 py-2.5 text-sm font-semibold text-white"
          >
            {lang === 'bn' ? 'জিমেইল দিয়ে লগইন করুন' : 'Sign In with Google'}
          </button>
        </div>

        {/* Quick preferences available even before signing in */}
        <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-[#101323] dark:text-white">
            {lang === 'bn' ? 'সাউন্ড ও থিম সেটিংস' : 'Sound & Theme'}
          </h2>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'সাউন্ড ইফেক্ট ও আবহাওয়ার সাউন্ড' : 'Sound Effects & Ambience'}
              </p>
              <p className="text-xs text-[#64748B]">
                {lang === 'bn'
                  ? 'বাটন ক্লিক এবং ঋতুভিত্তিক সাউন্ড চালু বা বন্ধ করুন।'
                  : 'Turn UI and seasonal background audio on or off.'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleSound}
              className={`xr-btn-press inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shrink-0 transition ${
                soundEnabled
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300'
                  : 'border-[#E5E8F0] dark:border-[#232A40] bg-[#F4F6FA] dark:bg-[#1A2136] text-slate-600 dark:text-slate-300'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundEnabled ? (lang === 'bn' ? 'চালু' : 'On') : lang === 'bn' ? 'বন্ধ' : 'Off'}
            </button>
          </div>
          <div className="pt-3 border-t border-[#F0F2F7] dark:border-[#1E253B] flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#101323] dark:text-white">
              {lang === 'bn' ? 'থিম মোড' : 'Appearance'}
            </p>
            <button
              type="button"
              onClick={toggleTheme}
              className="xr-btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8F0] dark:border-[#232A40] px-3.5 py-2 text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#1A2136]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-[var(--xr-primary)]" />}
              {theme === 'dark' ? (lang === 'bn' ? 'ডার্ক মোড' : 'Dark Mode') : lang === 'bn' ? 'লাইট মোড' : 'Light Mode'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnPublicProfile(firebaseUser.uid, { username, displayName, photoUrl });
      await refreshProfile();
      showToast('Profile saved.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not update profile.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrefs = async () => {
    setSaving(true);
    try {
      await updateOwnPrivatePrefs(firebaseUser.uid, {
        notifNewGames,
        notifFeatured,
        notifAccount,
        themePref: theme,
      });
      await refreshProfile();
      showToast('Preferences saved.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not update preferences.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogOut = async () => {
    setAccountBusy('logout');
    try {
      await signOutUser();
      showToast(
        lang === 'bn' ? 'সফলভাবে লগ আউট হয়েছে।' : 'Signed out successfully.',
        'success',
      );
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(error, lang === 'bn' ? 'লগ আউট করা যায়নি।' : 'Could not sign out.'),
        'error',
      );
    } finally {
      setAccountBusy(null);
    }
  };

  const handleSwitchGmail = async () => {
    setAccountBusy('switch');
    try {
      await switchGoogleAccount();
      showToast(
        lang === 'bn' ? 'নতুন জিমেইল অ্যাকাউন্টে লগইন সম্পন্ন হয়েছে!' : 'Switched Gmail account successfully!',
        'success',
      );
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(
          error,
          lang === 'bn' ? 'নতুন জিমেইল অ্যাকাউন্টে লগইন করা যায়নি।' : 'Could not switch Gmail account.',
        ),
        'error',
      );
    } finally {
      setAccountBusy(null);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <BackButton />
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101323] dark:text-white">
            {mode === 'profile' ? 'My Profile' : 'Account Settings'}
          </h1>
          <p className="mt-1 text-sm text-[#525B72] dark:text-slate-400">
            Joined {formatTimestamp(publicProfile?.joinedAt)} · Role: {publicProfile?.role || 'user'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate({ page: mode === 'profile' ? 'settings' : 'profile' })}
            className="rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#121726] px-3.5 py-2 text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#1B2238]"
          >
            {mode === 'profile' ? 'Open Settings' : 'View Profile'}
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => navigate({ page: 'owner' })}
              className="xr-btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#DDD6FE] dark:border-[#4C1D95] bg-purple-50 dark:bg-purple-950/35 px-3.5 py-2 text-xs font-bold text-[#5B21B6] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition"
            >
              <Shield className="h-3.5 w-3.5" /> Owner Panel
            </button>
          )}
        </div>
      </div>

      {/* Blocked account banner if suspended */}
      {publicProfile?.suspended && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-4 flex items-start gap-3">
          <Shield className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold text-rose-900 dark:text-rose-200">
              {lang === 'bn' ? 'আপনার অ্যাকাউন্টটি সাময়িকভাবে ব্লক করা হয়েছে' : 'Your account is currently suspended'}
            </p>
            <p className="text-xs text-rose-700/90 dark:text-rose-300 mt-0.5">
              {lang === 'bn'
                ? 'এই অবস্থায় কমেন্ট, রেটিং, লাইক বা ফেভারিট করা যাবে না। প্রয়োজনে যোগাযোগ পেজ থেকে ওনারকে জানান।'
                : 'Commenting, rating, liking, and favoriting are paused. Reach out via the Contact page if you need help.'}
            </p>
          </div>
        </div>
      )}

      {/* Prominent Owner-Only Panel Card at TOP of Settings (100% hidden from regular users & guests) */}
      {isOwner && mode === 'settings' && (
        <div className="xr-anim-fade-up rounded-2xl bg-gradient-to-r from-[#2E1065] via-[#3B0764] to-[#1E3A8A] border border-purple-400/40 p-5 text-white shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <span className="h-11 w-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Shield className="h-5 w-5 text-amber-300" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-extrabold">
                  X Rate Owner Panel
                </h2>
                <p className="text-xs text-purple-100/90 mt-0.5 leading-relaxed">
                  {lang === 'bn'
                    ? 'শুধু আপনার ভেরিফায়েড ওনার ইমেইলেই এই অপশনগুলো দেখা যায় — সাধারণ ইউজাররা এগুলো দেখতে পারে না।'
                    : 'Visible strictly to your verified Owner email — hidden from all regular users.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'owner' })}
              className="xr-btn-press rounded-xl bg-white text-[#2E1065] px-4 py-2.5 text-xs sm:text-sm font-extrabold shadow-md hover:bg-purple-50 transition shrink-0"
            >
              {lang === 'bn' ? 'Owner Panel খুলুন →' : 'Open Owner Panel →'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-white/15">
            <button
              type="button"
              onClick={() => navigate({ page: 'owner', section: 'users' })}
              className="xr-btn-press rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-3.5 py-2.5 text-left transition flex items-center gap-2.5"
            >
              <Shield className="h-4 w-4 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">
                  {lang === 'bn' ? 'এডমিন দিন / কেড়ে নিন ও ইউজার ব্লক' : 'Manage Admins & Block Users'}
                </p>
                <p className="text-[10px] text-purple-100/80 truncate">
                  {lang === 'bn' ? 'এডমিন রোল ও ব্লক/আনব্লক কন্ট্রোল' : 'Grant or revoke admin & suspend users'}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'owner', section: 'notifications' })}
              className="xr-btn-press rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-3.5 py-2.5 text-left transition flex items-center gap-2.5"
            >
              <Bell className="h-4 w-4 text-sky-300 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">
                  {lang === 'bn' ? 'নোটিশ ও অটো-টাইমার' : 'Notices & Auto-Expiry'}
                </p>
                <p className="text-[10px] text-purple-100/80 truncate">
                  {lang === 'bn' ? 'নোটিশ দিন, সময় সেট করুন বা ডিলিট করুন' : 'Send, schedule expiry, or delete notices'}
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Owner-only verification hint if signed in via unverified email/password */}
      {isUnverifiedOwnerEmail && mode === 'settings' && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold text-amber-900 dark:text-amber-200">
              {lang === 'bn' ? 'Owner Panel আনলক করতে Google দিয়ে ভেরিফাই করুন' : 'Verify with Google to unlock Owner Panel'}
            </p>
            <p className="text-xs text-amber-800/90 dark:text-amber-300 mt-0.5">
              {lang === 'bn'
                ? 'নিরাপত্তার জন্য শুধুমাত্র ভেরিফায়েড ওনার জিমেইল লগইনে Owner Panel চালু হয়।'
                : 'For security, Owner Panel activates only on a verified Google Owner sign-in.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle().then(() => refreshProfile()).catch(() => {})}
            className="xr-btn-press rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-bold shrink-0"
          >
            {lang === 'bn' ? 'Google দিয়ে লগইন' : 'Verify with Google'}
          </button>
        </div>
      )}

      {/* Edit Profile Card */}
      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4"
      >
        <div className="flex items-center gap-4">
          {photoUrl && !avatarFailed ? (
            <img
              src={photoUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-16 w-16 rounded-2xl object-cover border border-[#E5E8F0] dark:border-[#232A40]"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl xr-gradient text-white text-2xl font-display font-bold flex items-center justify-center">
              {(displayName || 'P').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold truncate">{publicProfile?.displayName || 'Player'}</h2>
            <p className="text-xs text-[#64748B] truncate">{privateProfile?.email || firebaseUser.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="text-xs font-semibold text-[#525B72] dark:text-slate-300">Username</label>
            <input
              type="text"
              value={username}
              maxLength={48}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm outline-none focus:border-[var(--xr-primary)]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#525B72] dark:text-slate-300">Display Name</label>
            <input
              type="text"
              value={displayName}
              maxLength={80}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm outline-none focus:border-[var(--xr-primary)]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#525B72] dark:text-slate-300">Profile Photo URL</label>
            <input
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm outline-none focus:border-[var(--xr-primary)]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl xr-gradient px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" /> Save Profile
        </button>
      </form>

      {/* Sound & Theme Preferences */}
      <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-5">
        {/* Highlighted Sound Control */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F0F2F7] dark:border-[#1E253B]">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                soundEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'সাউন্ড ইফেক্ট ও আবহাওয়ার সাউন্ড' : 'Sound Effects & Seasonal Ambience'}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {lang === 'bn'
                  ? 'সাইটের বাটন সাউন্ড ও ঋতুভিত্তিক ব্যাকগ্রাউন্ড সাউন্ড এখান থেকে চালু বা বন্ধ করুন।'
                  : 'Turn website button sounds and seasonal background audio on or off here.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            className={`xr-btn-press inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold shrink-0 transition ${
              soundEnabled
                ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300'
                : 'border-[#E5E8F0] dark:border-[#232A40] bg-[#F4F6FA] dark:bg-[#1A2136] text-slate-600 dark:text-slate-300'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {soundEnabled ? (lang === 'bn' ? 'সাউন্ড চালু' : 'Sound On') : lang === 'bn' ? 'সাউন্ড বন্ধ' : 'Sound Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F0F2F7] dark:border-[#1E253B]">
          <div>
            <h2 className="font-display text-base font-bold">
              {lang === 'bn' ? 'থিম মোড' : 'Appearance'}
            </h2>
            <p className="text-xs text-[#64748B]">
              {lang === 'bn'
                ? 'লাইট মোড এবং ডার্ক মোডের মধ্যে পরিবর্তন করুন।'
                : 'Switch between crisp white light mode and dark mode.'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="xr-btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8F0] dark:border-[#232A40] px-3.5 py-2 text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#1A2136]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-[var(--xr-primary)]" />}
            {theme === 'dark' ? (lang === 'bn' ? 'ডার্ক মোড' : 'Dark Mode') : lang === 'bn' ? 'লাইট মোড' : 'Light Mode'}
          </button>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--xr-primary)]" /> Notification Preferences
          </h2>
          {[
            { label: lang === 'bn' ? 'নতুন গেম রিলিজ অ্যালার্ট' : 'New game releases', checked: notifNewGames, set: setNotifNewGames },
            { label: lang === 'bn' ? 'সাপ্তাহিক টুর্নামেন্ট ও ফিচার্ড আপডেট' : 'Featured & tournament updates', checked: notifFeatured, set: setNotifFeatured },
            { label: lang === 'bn' ? 'গুরুত্বপূর্ণ অ্যাকাউন্ট আপডেট' : 'Important account alerts', checked: notifAccount, set: setNotifAccount },
          ].map((pref) => (
            <label key={pref.label} className="flex items-center justify-between gap-3 text-sm cursor-pointer">
              <span className="text-[#334155] dark:text-slate-200">{pref.label}</span>
              <input
                type="checkbox"
                checked={pref.checked}
                onChange={(e) => pref.set(e.target.checked)}
                className="h-4 w-4 accent-[var(--xr-primary)] rounded"
              />
            </label>
          ))}

          <div className="pt-2 border-t border-[#F0F2F7] dark:border-[#1E253B] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'ফোন / ব্রাউজার পুশ অ্যালার্ট' : 'Browser Push Alerts'}
              </p>
              <p className="text-xs text-[#64748B]">
                {lang === 'bn'
                  ? 'নতুন গেম আসলে ফোনে সাথে সাথে নোটিফিকেশন পাবেন।'
                  : 'Get instant alerts when new games launch on X Rate.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleBrowserAlerts()}
              className={`xr-btn-press rounded-full px-4 py-1.5 text-xs font-bold transition ${
                browserAlertsEnabled
                  ? 'bg-emerald-500 text-white'
                  : 'border border-[#E5E8F0] dark:border-[#2A3350] bg-[#F4F6FA] dark:bg-[#1A2136] text-[#334155] dark:text-slate-200'
              }`}
            >
              {browserAlertsEnabled
                ? lang === 'bn' ? 'চালু আছে ✓' : 'Enabled ✓'
                : lang === 'bn' ? 'চালু করো' : 'Enable Alerts'}
            </button>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSavePrefs()}
            className="rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F4F6FA] dark:bg-[#1A2136] px-4 py-2 text-xs font-semibold hover:bg-[#E2E8F0] dark:hover:bg-[#232C47]"
          >
            Save Preferences
          </button>
        </div>

        <div className="pt-4 border-t border-[#F0F2F7] dark:border-[#1E253B] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#64748B]">
            Password &amp; email verification are securely managed through your connected account.
          </p>
          <PWAInstallButton compact />
        </div>
      </div>

      {/* Gmail Account Switch & Log Out Card */}
      <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {photoUrl && !avatarFailed ? (
              <img
                src={photoUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-11 w-11 rounded-xl object-cover border border-[#E5E8F0] dark:border-[#232A40] shrink-0"
              />
            ) : (
              <div className="h-11 w-11 rounded-xl xr-gradient text-white text-base font-display font-bold flex items-center justify-center shrink-0">
                {(displayName || firebaseUser.email || 'P').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'জিমেইল অ্যাকাউন্ট' : 'Gmail Account'}
              </h2>
              <p className="text-xs text-[#64748B] truncate">
                {privateProfile?.email || firebaseUser.email}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={accountBusy !== null}
              onClick={() => void handleSwitchGmail()}
              className="xr-btn-press inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] dark:border-[#4C1D95] bg-purple-50 dark:bg-purple-950/35 px-4 py-2 text-xs font-bold text-[#5B21B6] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/40 disabled:opacity-50 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${accountBusy === 'switch' ? 'animate-spin' : ''}`} />
              {lang === 'bn' ? 'নতুন জিমেইল দিয়ে লগইন' : 'Switch Gmail Account'}
            </button>
            <button
              type="button"
              disabled={accountBusy !== null}
              onClick={() => void handleLogOut()}
              className="xr-btn-press inline-flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/35 px-4 py-2 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 disabled:opacity-50 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              {accountBusy === 'logout'
                ? lang === 'bn' ? 'লগ আউট হচ্ছে...' : 'Signing out...'
                : lang === 'bn' ? 'লগ আউট' : 'Log Out'}
            </button>
          </div>
        </div>
        <p className="text-xs text-[#64748B]">
          {lang === 'bn'
            ? 'বর্তমান জিমেইল আইডি থেকে লগ আউট করতে বা অন্য একটি জিমেইল আইডি দিয়ে লগইন করতে উপরের বাটন ব্যবহার করুন।'
            : 'Use these options anytime to sign out of your current Gmail account or sign in with a different one.'}
        </p>
      </div>

      {/* Owner panel card is now prominently displayed near the top of Settings */}

      {/* Activity Summary on Profile View */}
      {mode === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Daily Play Streak & Player Badges */}
          <div className="md:col-span-2 rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold flex items-center gap-2 text-[#101323] dark:text-white">
                  <Flame className="h-5 w-5 text-orange-500" />
                  {lang === 'bn' ? 'দৈনিক প্লে স্ট্রিক ও ব্যাজ' : 'Daily Play Streak & Badges'}
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {lang === 'bn'
                    ? `${unlockedCount}/${playerBadges.length}টি ব্যাজ আনলক হয়েছে`
                    : `${unlockedCount} of ${playerBadges.length} badges unlocked`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/35 border border-orange-200 dark:border-orange-800/50 px-3 py-1.5 text-orange-700 dark:text-orange-300 tabular-nums">
                  <Flame className="h-3.5 w-3.5" />
                  {streak.currentStreak}d {lang === 'bn' ? 'স্ট্রিক' : 'Streak'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/35 border border-purple-200 dark:border-purple-800/50 px-3 py-1.5 text-[#5B21B6] dark:text-purple-200 tabular-nums">
                  <Trophy className="h-3.5 w-3.5" />
                  {lang === 'bn' ? 'সর্বোচ্চ' : 'Best'} {streak.longestStreak}d
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/35 border border-sky-200 dark:border-sky-800/50 px-3 py-1.5 text-sky-700 dark:text-sky-300 tabular-nums">
                  {streak.totalSessions} {lang === 'bn' ? 'সেশন' : 'Plays'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {playerBadges.map((badge) => (
                <div
                  key={badge.id}
                  className={`rounded-2xl border p-3 text-center transition ${
                    badge.unlocked
                      ? 'bg-[#F8FAFF] dark:bg-[#171E33] border-[var(--xr-primary)]/35 shadow-xs'
                      : 'bg-[#F4F6FA]/70 dark:bg-[#14192A] border-[#E5E8F0] dark:border-[#222940] opacity-70'
                  }`}
                >
                  <div
                    className={`mx-auto h-10 w-10 rounded-xl flex items-center justify-center ${
                      badge.unlocked
                        ? `bg-gradient-to-br ${badge.accent} text-white shadow-sm`
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    {badge.unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                  </div>
                  <p className="mt-2 font-display text-xs font-bold text-[#101323] dark:text-white leading-tight">
                    {lang === 'bn' ? badge.labelBn : badge.labelEn}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#64748B] leading-snug">
                    {lang === 'bn' ? badge.descBn : badge.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Heart className="h-4 w-4 text-rose-500" /> Favorite Games ({favorites.length})
            </h3>
            <div className="mt-3 space-y-2">
              {favorites.slice(0, 5).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => navigate({ page: 'details', id: f.itemId })}
                  className="w-full flex items-center gap-2.5 rounded-xl p-2 hover:bg-[#F4F6FA] dark:hover:bg-[#1A2136] text-left"
                >
                  <SafeImage src={f.thumbnailUrl} alt={f.title} fallbackTheme={f.fallbackTheme} className="h-10 w-12 rounded-lg shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{f.title}</p>
                    <p className="text-xs text-[#64748B]">{f.categoryName}</p>
                  </div>
                </button>
              ))}
              {favorites.length === 0 && <p className="text-xs text-[#64748B] py-3">No saved favorites yet.</p>}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#2563EB]" /> Recently Played ({playHistory.length})
            </h3>
            <div className="mt-3 space-y-2">
              {playHistory.slice(0, 5).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => navigate({ page: 'details', id: h.itemId })}
                  className="w-full flex items-center gap-2.5 rounded-xl p-2 hover:bg-[#F4F6FA] dark:hover:bg-[#1A2136] text-left"
                >
                  <SafeImage src={h.thumbnailUrl} alt={h.title} fallbackTheme={h.fallbackTheme} className="h-10 w-12 rounded-lg shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{h.title}</p>
                    <p className="text-xs text-[#64748B]">{h.playCount} plays</p>
                  </div>
                </button>
              ))}
              {playHistory.length === 0 && <p className="text-xs text-[#64748B] py-3">No games launched yet.</p>}
            </div>
          </div>

          <div className="md:col-span-2 rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" /> Submitted Reviews ({myReviews.length})
            </h3>
            <div className="mt-3 divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
              {myReviews.map((r) => (
                <div key={r.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'details', id: r.itemId })}
                      className="text-sm font-semibold text-[var(--xr-primary)] hover:underline"
                    >
                      {r.itemTitle || r.itemId}
                    </button>
                    <span className="text-xs text-amber-500">{'★'.repeat(Math.round(r.stars))}</span>
                  </div>
                  <p className="mt-1 text-sm text-[#4B5565] dark:text-slate-300">{r.comment}</p>
                </div>
              ))}
              {myReviews.length === 0 && <p className="text-xs text-[#64748B] py-3">You haven&rsquo;t submitted any reviews yet.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
