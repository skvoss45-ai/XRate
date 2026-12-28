import React from 'react';
import {
  ChevronRight,
  Clock,
  Flame,
  Gamepad2,
  Grid2x2,
  Heart,
  HelpCircle,
  Home,
  Info,
  Mail,
  MessageCircle,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { COPY } from '../lib/i18n';
import type { PageRoute } from '../types';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const {
    route,
    navigate,
    siteSettings,
    goHome,
    lang,
    theme,
    toggleTheme,
    firebaseUser,
    openAuthPrompt,
    openAiBot,
  } = useApp();

  const t = COPY[lang];

  const mainNav: { page: PageRoute; section?: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { page: 'home', label: t.home, icon: Home },
    { page: 'games', label: t.games, icon: Gamepad2 },
    { page: 'leaderboard', label: t.leaderboard, icon: Trophy },
    { page: 'chat', label: t.chat, icon: MessageCircle },
    { page: 'trending', label: t.trending, icon: Flame },
    { page: 'categories', label: t.categories, icon: Grid2x2 },
    { page: 'favorites', label: t.favorites, icon: Heart },
    { page: 'library', label: t.history, icon: Clock },
  ];

  const utilityNav: { page: PageRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { page: 'founder', label: t.founder, icon: UserCheck },
    { page: 'about', label: t.about, icon: Info },
    { page: 'help', label: t.help, icon: HelpCircle },
    { page: 'contact', label: t.contact, icon: Mail },
    { page: 'settings', label: t.settings, icon: Settings },
  ];

  const handleNav = (page: PageRoute, section?: string) => {
    navigate(section ? { page, section } : { page });
    onCloseMobile();
  };

  const renderDesktopContent = () => (
    <div className="flex flex-col h-full p-4">
      <nav className="space-y-1 flex-1" aria-label="Main navigation">
        {mainNav.map((item) => {
          const Icon = item.icon;
          const active = item.section
            ? route.page === item.page && route.section === item.section
            : route.page === item.page;
          return (
            <button
              key={`${item.page}-${item.section || ''}`}
              type="button"
              onClick={() => handleNav(item.page, item.section)}
              className={`xr-btn-press w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition whitespace-nowrap ${
                active
                  ? 'xr-gradient text-white font-bold shadow-sm'
                  : 'text-[#4B5565] dark:text-slate-300 font-medium hover:bg-[#F1F5F9] dark:hover:bg-[#192036] hover:text-[#101323] dark:hover:text-white'
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <div className="pt-2">
          <button
            type="button"
            onClick={() => openAiBot()}
            className="xr-btn-press w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#5B21B6] dark:text-purple-200 bg-purple-50 dark:bg-purple-950/35 border border-purple-200/80 dark:border-purple-800/50 hover:bg-purple-100/80 dark:hover:bg-purple-900/40 transition whitespace-nowrap"
          >
            <Sparkles className="h-[18px] w-[18px] shrink-0" />
            <span className="truncate">{t.aiBotName}</span>
          </button>
        </div>

        <div className="pt-3 mt-3 border-t border-[#E5E8F0] dark:border-[#20273D] space-y-1">
          {utilityNav.map((item) => {
            const Icon = item.icon;
            const active = route.page === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm transition whitespace-nowrap ${
                  active
                    ? 'bg-[#EEF2FF] dark:bg-[#1E2640] text-[var(--xr-primary)] font-semibold'
                    : 'text-[#525B72] dark:text-slate-400 font-medium hover:bg-[#F1F5F9] dark:hover:bg-[#192036] hover:text-[#101323] dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="pt-4 mt-4 border-t border-[#E5E8F0] dark:border-[#20273D] space-y-3">
        <PWAInstallButton compact />
        <p className="text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400 px-1">
          {siteSettings.logoSubtitle}
        </p>
      </div>
    </div>
  );

  const renderMobileFullscreenMenu = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B0E18]">
      {/* Drawer Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#E5E8F0] dark:border-[#1E263D] shrink-0">
        <BrandLogo
          logoText={siteSettings.logoText}
          logoUrl={siteSettings.logoUrl}
          onClick={() => {
            goHome();
            onCloseMobile();
          }}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-[#E5E8F0] dark:border-[#262E48] text-[#4B5565] dark:text-slate-300"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-[#E5E8F0] dark:border-[#262E48] text-[#101323] dark:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Organized List Items (clean screenshot-3 style) */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
        <nav className="divide-y divide-[#EEF0F6] dark:divide-[#1A2135]" aria-label="Mobile menu">
          {mainNav.map((item) => {
            const active = item.section
              ? route.page === item.page && route.section === item.section
              : route.page === item.page;
            return (
              <button
                key={`m-${item.page}-${item.section || ''}`}
                type="button"
                onClick={() => handleNav(item.page, item.section)}
                className={`w-full flex items-center justify-between py-3.5 text-left text-base font-display font-bold transition ${
                  active ? 'text-[var(--xr-primary)]' : 'text-[#101323] dark:text-white'
                }`}
              >
                <span>{item.label}</span>
                <ChevronRight className="h-4 w-4 text-[#94A3B8]" />
              </button>
            );
          })}
        </nav>

        <div>
          <p className="text-xs font-semibold text-[#64748B] dark:text-slate-400 uppercase tracking-wider mb-1">
            {t.studioSection}
          </p>
          <nav className="divide-y divide-[#EEF0F6] dark:divide-[#1A2135]">
            {utilityNav.map((item) => (
              <button
                key={`mu-${item.page}`}
                type="button"
                onClick={() => handleNav(item.page)}
                className="w-full flex items-center justify-between py-3 text-left text-sm font-semibold text-[#334155] dark:text-slate-200"
              >
                <span>{item.label}</span>
                <ChevronRight className="h-4 w-4 text-[#94A3B8]" />
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Bottom Sticky Actions */}
      <div className="p-5 border-t border-[#E5E8F0] dark:border-[#1E263D] bg-[#F8F9FD] dark:bg-[#0E1220] space-y-2.5 shrink-0">
        <PWAInstallButton />
        {!firebaseUser && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              openAuthPrompt();
            }}
            className="xr-btn-press w-full h-11 rounded-full border border-[#CBD5E1] dark:border-[#2E3856] bg-white dark:bg-[#141A2B] text-sm font-bold text-[#101323] dark:text-white"
          >
            {t.signIn}
          </button>
        )}
        <p className="text-[11px] leading-relaxed text-center text-[#64748B] dark:text-slate-400">
          {t.menuBottomNote}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-white/70 dark:border-[#20273D] bg-white/75 dark:bg-[#0E1220]/90 backdrop-blur-sm sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
        {renderDesktopContent()}
      </aside>

      {/* Mobile Full-Screen Clean Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-white dark:bg-[#0B0E18] xr-anim-fade-up">
          {renderMobileFullscreenMenu()}
        </div>
      )}
    </>
  );
};
