import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Flame,
  Gamepad2,
  Grid2x2,
  Heart,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COPY } from '../lib/i18n';
import { formatDateTime, formatTimeRemaining } from '../lib/utils';
import { BrandLogo } from './BrandLogo';
import { SafeImage } from './SafeImage';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    route,
    navigate,
    goHome,
    siteSettings,
    items,
    categories,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    notifications,
    unreadNotifCount,
    markNotificationsRead,
    firebaseUser,
    publicProfile,
    isOwner,
    signOutUser,
    openAuthPrompt,
    theme,
    toggleTheme,
    lang,
    toggleLang,
  } = useApp();

  const t = COPY[lang];
  const [searchTerm, setSearchTerm] = useState(route.query ?? '');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [publicProfile?.photoUrl]);

  useEffect(() => {
    setSearchTerm(route.query ?? '');
  }, [route.query]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return { items: [], categories: [] };
    const matchedItems = items
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.categoryName.toLowerCase().includes(q) ||
          it.developerName.toLowerCase().includes(q) ||
          it.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
      .slice(0, 5);
    const matchedCats = categories
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 3);
    return { items: matchedItems, categories: matchedCats };
  }, [searchTerm, items, categories]);

  const submitSearch = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    addRecentSearch(clean);
    setSearchOpen(false);
    setMobileSearchOpen(false);
    navigate({ page: 'search', query: clean });
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-16 bg-white/80 dark:bg-[#0E1220]/90 backdrop-blur-md border-b border-white/70 dark:border-[#20273D] shadow-xs">
        <div className="h-full px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <BrandLogo
              logoText={siteSettings.logoText}
              logoUrl={siteSettings.logoUrl}
              onClick={goHome}
            />
          </div>

          {/* Center: Global Search (Desktop) */}
          <div ref={searchRef} className="hidden md:block relative flex-1 max-w-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch(searchTerm);
              }}
              className="relative"
            >
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
              <input
                type="search"
                value={searchTerm}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder={t.searchPlaceholder}
                className="w-full h-10 rounded-full bg-[#F4F6FA] dark:bg-[#182035] border border-transparent focus:border-[var(--xr-primary)] focus:bg-white dark:focus:bg-[#13192B] pl-10 pr-20 text-sm text-[#101323] dark:text-white placeholder:text-[#64748B] outline-none transition"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    if (route.page === 'search') navigate({ page: 'home' });
                  }}
                  className="absolute right-14 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                className="xr-btn-press absolute right-1.5 top-1/2 -translate-y-1/2 h-7 px-3 rounded-full xr-gradient text-xs font-semibold text-white"
                aria-label="Search"
              >
                {t.go}
              </button>
            </form>

            {searchOpen && (searchTerm.trim() || recentSearches.length > 0) && (
              <div className="absolute left-0 right-0 top-12 rounded-2xl bg-white dark:bg-[#141A2B] border border-[#E5E8F0] dark:border-[#232A40] shadow-xl p-2 z-50">
                {searchTerm.trim() ? (
                  <>
                    {suggestions.items.length === 0 && suggestions.categories.length === 0 ? (
                      <div className="px-3 py-4 text-center text-sm text-[#64748B]">
                        {lang === 'bn' ? `“${searchTerm}” পাওয়া যায়নি` : `No matches for “${searchTerm}”`}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {suggestions.items.map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => {
                              addRecentSearch(searchTerm);
                              setSearchOpen(false);
                              navigate({ page: 'details', id: it.id });
                            }}
                            className="w-full flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-[#F4F6FA] dark:hover:bg-[#1E263D] text-left transition"
                          >
                            <SafeImage
                              src={it.thumbnailUrl}
                              alt={it.title}
                              fallbackTheme={it.fallbackTheme}
                              className="h-9 w-9 rounded-lg shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#101323] dark:text-white truncate">
                                {it.title}
                              </p>
                              <p className="text-xs text-[#64748B] truncate">
                                {it.categoryName} · {it.developerName}
                              </p>
                            </div>
                          </button>
                        ))}
                        {suggestions.categories.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate({ page: 'categories', category: cat.id });
                            }}
                            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 hover:bg-[#F4F6FA] dark:hover:bg-[#1E263D] text-sm text-[#4B5565] dark:text-slate-300"
                          >
                            <Grid2x2 className="h-4 w-4 text-[var(--xr-primary)]" />
                            <span>{cat.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div>
                    <div className="flex items-center justify-between px-3 py-1.5">
                      <span className="text-xs font-semibold text-[#64748B]">
                        {lang === 'bn' ? 'সাম্প্রতিক সার্চ' : 'Recent searches'}
                      </span>
                      <button
                        type="button"
                        onClick={clearRecentSearches}
                        className="text-xs font-medium text-[var(--xr-primary)] hover:underline"
                      >
                        {lang === 'bn' ? 'মুছো' : 'Clear'}
                      </button>
                    </div>
                    {recentSearches.map((rs) => (
                      <button
                        key={rs}
                        type="button"
                        onClick={() => submitSearch(rs)}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#334155] dark:text-slate-200 hover:bg-[#F4F6FA] dark:hover:bg-[#1E263D] text-left"
                      >
                        <Clock className="h-3.5 w-3.5 text-[#94A3B8]" />
                        <span className="truncate">{rs}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Language + Trophy + Search + Theme + Notif + Profile + Mobile Menu */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="xr-btn-press h-9 px-2.5 rounded-full border border-[#E5E8F0] dark:border-[#262E48] bg-[#F8F9FD] dark:bg-[#161C30] text-xs font-bold text-[#334155] dark:text-slate-100 hover:border-[var(--xr-primary)] transition whitespace-nowrap"
              aria-label="Toggle language"
            >
              {lang === 'bn' ? 'EN' : 'বাং'}
            </button>

            <button
              type="button"
              onClick={() => navigate({ page: 'leaderboard' })}
              className="xr-btn-press h-9 w-9 inline-flex items-center justify-center rounded-full border border-amber-300/70 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition"
              aria-label={t.leaderboard}
              title={t.leaderboard}
            >
              <Trophy className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ page: 'chat' })}
              className={`xr-btn-press h-9 w-9 inline-flex items-center justify-center rounded-full border transition ${
                route.page === 'chat'
                  ? 'xr-gradient border-transparent text-white shadow-sm'
                  : 'border-purple-200/80 dark:border-purple-700/50 bg-purple-50 dark:bg-purple-950/35 text-[var(--xr-primary)] dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/45'
              }`}
              aria-label={t.chat}
              title={t.chat}
            >
              <MessageCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full text-[#4B5565] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D]"
              aria-label="Search"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full text-[#4B5565] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D] transition"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  const opening = !notifOpen;
                  setNotifOpen(opening);
                  if (opening && unreadNotifCount > 0) void markNotificationsRead();
                }}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-[#4B5565] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D] transition"
                aria-label={t.notifications}
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadNotifCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#6D28D9]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-12 w-80 max-w-[90vw] rounded-2xl bg-white dark:bg-[#141A2B] border border-[#E5E8F0] dark:border-[#232A40] shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between px-1 pb-2 border-b border-[#E5E8F0] dark:border-[#232A40]">
                    <h3 className="text-sm font-display font-bold text-[#101323] dark:text-white">
                      {t.notifications}
                    </h3>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      {notifications.length}
                    </span>
                  </div>
                  <div className="mt-2 max-h-72 overflow-y-auto space-y-1.5">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#64748B]">
                        {t.noNotifications}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.linkItemId) navigate({ page: 'details', id: n.linkItemId });
                          }}
                          className="w-full text-left rounded-xl p-2.5 hover:bg-[#F4F6FA] dark:hover:bg-[#1E263D] transition"
                        >
                          <p className="text-xs font-semibold text-[#101323] dark:text-white">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#525B72] dark:text-slate-400 line-clamp-2">
                            {n.message}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94A3B8]">
                            <span>{formatDateTime(n.createdAt, lang)}</span>
                            {n.expiresAtMs && n.expiresAtMs > 0 ? (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">
                                · {formatTimeRemaining(n.expiresAtMs, Date.now(), lang)}
                              </span>
                            ) : null}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile / Sign In */}
            {firebaseUser ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-full pl-1 pr-1 sm:pr-2.5 py-1 hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D] transition"
                  aria-label="Account menu"
                >
                  {publicProfile?.photoUrl && !avatarFailed ? (
                    <img
                      src={publicProfile.photoUrl}
                      alt={publicProfile.displayName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="h-8 w-8 rounded-full object-cover border border-[#E5E8F0] dark:border-[#2F3957]"
                    />
                  ) : (
                    <span className="h-8 w-8 rounded-full xr-gradient text-white text-xs font-bold inline-flex items-center justify-center">
                      {(publicProfile?.displayName || 'U').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline text-sm font-semibold text-[#101323] dark:text-white max-w-[100px] truncate">
                    {publicProfile?.displayName || 'Player'}
                  </span>
                </button>
                {profileOpen && (
                  <div className="absolute right-0 top-12 w-56 rounded-2xl bg-white dark:bg-[#141A2B] border border-[#E5E8F0] dark:border-[#232A40] shadow-xl p-1.5 z-50">
                    <div className="px-3 py-2 border-b border-[#E5E8F0] dark:border-[#232A40]">
                      <p className="text-sm font-semibold text-[#101323] dark:text-white truncate">
                        {publicProfile?.displayName || 'Player'}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        @{publicProfile?.username || 'player'} · {publicProfile?.role || 'user'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate({ page: 'profile' });
                      }}
                      className="mt-1 w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#334155] dark:text-slate-200 hover:bg-[#F4F6FA] dark:hover:bg-[#1E263D]"
                    >
                      <UserIcon className="h-4 w-4" /> {t.myProfile}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate({ page: 'settings' });
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[#334155] dark:text-slate-200 hover:bg-[#F4F6FA] dark:hover:bg-[#1E263D]"
                    >
                      <Settings className="h-4 w-4" /> {t.settings}
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          navigate({ page: 'owner' });
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-[var(--xr-primary)] hover:bg-purple-50 dark:hover:bg-purple-950/30"
                      >
                        <Shield className="h-4 w-4" /> {t.ownerPanel}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void signOutUser();
                      }}
                      className="mt-1 w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <LogOut className="h-4 w-4" /> {t.signOut}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthPrompt}
                className="xr-btn-press inline-flex items-center justify-center rounded-full xr-gradient px-3.5 sm:px-4 h-9 text-xs sm:text-sm font-bold text-white shadow-xs hover:opacity-95 transition whitespace-nowrap shrink-0"
              >
                {t.signIn}
              </button>
            )}

            {/* Mobile Full Menu Trigger */}
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E8F0] dark:border-[#262E48] text-[#334155] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-[#1E263D]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile Expandable Search */}
        {mobileSearchOpen && (
          <div className="md:hidden bg-white dark:bg-[#0E1220] border-b border-[#E5E8F0] dark:border-[#20273D] px-4 py-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch(searchTerm);
              }}
              className="relative"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
              <input
                type="search"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full h-10 rounded-full bg-[#F4F6FA] dark:bg-[#182035] pl-9 pr-16 text-sm text-[#101323] dark:text-white outline-none"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 px-3 rounded-full xr-gradient text-xs font-semibold text-white"
              >
                {t.go}
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation with 5 Independent 3D Neon Circular Orbits */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-2 pb-1 pt-0 pointer-events-none"
        aria-label="Mobile navigation"
      >
        <div className="pointer-events-auto xr-bottom-nav-shell p-[1.5px] rounded-[28px]">
          <div className="grid grid-cols-5 h-[57px] rounded-[26.5px] bg-white/92 dark:bg-[#0B0F1E]/94 backdrop-blur-xl px-1 items-center">
            {[
              {
                page: 'home' as const,
                label: t.home,
                icon: Home,
                orbitClass: 'xr-orbit-home',
                activeText: 'text-[#7C3AED] dark:text-[#C084FC]',
                ringBorder: 'border-purple-400/45 dark:border-purple-400/50',
                ringActive: 'border-purple-500/85 bg-purple-500/12 shadow-[0_0_12px_rgba(168,85,247,0.45)]',
                dotBg: 'bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#d8b4fe_32%,#a855f7_68%,#6b21a8_100%)]',
                dotGlow: 'shadow-[0_0_8px_2px_rgba(168,85,247,0.92),0_0_14px_rgba(192,132,252,0.75)]',
                trailStroke: 'border-t-purple-400/80',
              },
              {
                page: 'games' as const,
                label: t.games,
                icon: Gamepad2,
                orbitClass: 'xr-orbit-games',
                activeText: 'text-[#2563EB] dark:text-[#60A5FA]',
                ringBorder: 'border-blue-400/45 dark:border-blue-400/50',
                ringActive: 'border-blue-500/85 bg-blue-500/12 shadow-[0_0_12px_rgba(59,130,246,0.45)]',
                dotBg: 'bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#bfdbfe_32%,#3b82f6_68%,#1d4ed8_100%)]',
                dotGlow: 'shadow-[0_0_8px_2px_rgba(59,130,246,0.92),0_0_14px_rgba(96,165,250,0.75)]',
                trailStroke: 'border-t-blue-400/80',
              },
              {
                page: 'trending' as const,
                label: t.trending,
                icon: Flame,
                orbitClass: 'xr-orbit-trending',
                activeText: 'text-[#EA580C] dark:text-[#FB923C]',
                ringBorder: 'border-orange-400/45 dark:border-orange-400/50',
                ringActive: 'border-orange-500/85 bg-orange-500/12 shadow-[0_0_12px_rgba(249,115,22,0.48)]',
                dotBg: 'bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#fed7aa_32%,#f97316_68%,#c2410c_100%)]',
                dotGlow: 'shadow-[0_0_8px_2px_rgba(249,115,22,0.94),0_0_14px_rgba(251,146,60,0.78)]',
                trailStroke: 'border-t-orange-400/80',
              },
              {
                page: 'favorites' as const,
                label: t.favorites,
                icon: Heart,
                orbitClass: 'xr-orbit-favorites',
                activeText: 'text-[#059669] dark:text-[#34D399]',
                ringBorder: 'border-emerald-400/45 dark:border-emerald-400/50',
                ringActive: 'border-emerald-500/85 bg-emerald-500/12 shadow-[0_0_12px_rgba(16,185,129,0.45)]',
                dotBg: 'bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#a7f3d0_32%,#10b981_68%,#047857_100%)]',
                dotGlow: 'shadow-[0_0_8px_2px_rgba(16,185,129,0.92),0_0_14px_rgba(52,211,153,0.75)]',
                trailStroke: 'border-t-emerald-400/80',
              },
              {
                page: 'settings' as const,
                label: t.settings,
                icon: Settings,
                orbitClass: 'xr-orbit-settings',
                activeText: 'text-[#0891B2] dark:text-[#22D3EE]',
                ringBorder: 'border-cyan-400/45 dark:border-cyan-400/50',
                ringActive: 'border-cyan-500/85 bg-cyan-500/12 shadow-[0_0_12px_rgba(6,182,212,0.45)]',
                dotBg: 'bg-[radial-gradient(circle_at_35%_30%,#ffffff_0%,#a5f3fc_32%,#06b6d4_68%,#0e7490_100%)]',
                dotGlow: 'shadow-[0_0_8px_2px_rgba(6,182,212,0.92),0_0_14px_rgba(34,211,238,0.75)]',
                trailStroke: 'border-t-cyan-400/80',
              },
            ].map((nav) => {
              const Icon = nav.icon;
              const active = route.page === nav.page;
              return (
                <button
                  key={nav.page}
                  type="button"
                  onClick={() => navigate({ page: nav.page })}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex flex-col items-center justify-center gap-0.5 h-full min-w-0 transition active:scale-95 ${
                    active ? `${nav.activeText} font-extrabold` : 'text-[#475569] dark:text-slate-300 font-semibold'
                  }`}
                >
                  {/* Independent Circular Orbit Centered Around Each Icon */}
                  <span className="relative flex h-[31px] w-[31px] items-center justify-center shrink-0">
                    {/* Static delicate glowing circular track */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-full border transition-all duration-300 ${
                        active ? nav.ringActive : nav.ringBorder
                      }`}
                    />
                    {/* Independent Rotating Orbit Layer with 3D Glowing Bead */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-[-1px] rounded-full ${nav.orbitClass}`}
                    >
                      <span
                        className={`absolute inset-0 rounded-full border border-transparent ${nav.trailStroke}`}
                      />
                      <span
                        className={`absolute top-[-2.5px] left-1/2 -translate-x-1/2 h-[6px] w-[6px] rounded-full ${nav.dotBg} ${nav.dotGlow}`}
                      />
                    </span>
                    <Icon className={`relative z-10 h-[16px] w-[16px] transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`} />
                  </span>
                  <span className="text-[10px] leading-tight truncate max-w-full px-0.5">
                    {nav.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
};
