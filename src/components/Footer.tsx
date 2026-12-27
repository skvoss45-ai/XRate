import React from 'react';
import { useApp } from '../context/AppContext';
import { COPY } from '../lib/i18n';
import { sanitizeHref } from '../lib/utils';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC = () => {
  const { siteSettings, navigate, goHome, lang } = useApp();
  const t = COPY[lang];

  const socials = [
    { key: 'youtube', label: 'YouTube', href: siteSettings.socialLinks.youtube },
    { key: 'discord', label: 'Discord', href: siteSettings.socialLinks.discord },
    { key: 'facebook', label: 'Facebook', href: siteSettings.socialLinks.facebook },
    { key: 'tiktok', label: 'TikTok', href: siteSettings.socialLinks.tiktok },
    { key: 'twitter', label: 'X / Twitter', href: siteSettings.socialLinks.twitter },
    { key: 'website', label: 'Website', href: siteSettings.socialLinks.website },
  ].filter((s) => Boolean(s.href && s.href.trim()));

  return (
    <footer className="mt-12 border-t border-white/70 dark:border-[#20273D] bg-white/75 dark:bg-[#0E1220]/90 backdrop-blur-sm pb-24 lg:pb-10">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <BrandLogo logoText={siteSettings.logoText} logoUrl={siteSettings.logoUrl} onClick={goHome} />
          <p className="mt-3 text-sm text-[#525B72] dark:text-slate-400 max-w-md leading-relaxed">
            {lang === 'bn'
              ? 'AI দিয়ে তৈরি আধুনিক ব্রাউজার গেম ও WebGL টাইটেল খেলা, রেটিং ও বন্ধুদের চ্যালেঞ্জ করার জন্য X Rate।'
              : siteSettings.description}
          </p>
          {socials.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {socials.map((s) => (
                <a
                  key={s.key}
                  href={sanitizeHref(s.href)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-[#E5E8F0] dark:border-[#262E48] px-3 py-1.5 text-xs font-semibold text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)] hover:text-[var(--xr-primary)] transition"
                >
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>

        <div>
          <h4 className="font-display text-sm font-bold text-[#101323] dark:text-white">
            {t.exploreHeading}
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-[#525B72] dark:text-slate-400">
            <li><button type="button" onClick={() => navigate({ page: 'games' })} className="hover:text-[var(--xr-primary)]">{t.games}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'categories' })} className="hover:text-[var(--xr-primary)]">{t.categories}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'trending' })} className="hover:text-[var(--xr-primary)]">{t.trending}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'leaderboard' })} className="hover:text-[var(--xr-primary)]">{t.leaderboard}</button></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display text-sm font-bold text-[#101323] dark:text-white">
            {t.companyHeading}
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-[#525B72] dark:text-slate-400">
            <li><button type="button" onClick={() => navigate({ page: 'founder' })} className="hover:text-[var(--xr-primary)]">{t.founder}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'about' })} className="hover:text-[var(--xr-primary)]">{t.about}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'contact' })} className="hover:text-[var(--xr-primary)]">{t.contact}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'help' })} className="hover:text-[var(--xr-primary)]">{t.help}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'privacy' })} className="hover:text-[var(--xr-primary)]">{t.privacy}</button></li>
            <li><button type="button" onClick={() => navigate({ page: 'terms' })} className="hover:text-[var(--xr-primary)]">{t.terms}</button></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#E5E8F0] dark:border-[#20273D] px-4 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B] dark:text-slate-400">
          <span>{siteSettings.footerNote}</span>
          <span>X Rate · Founded by {siteSettings.founderProfile?.name || 'SAHED'}</span>
        </div>
      </div>
    </footer>
  );
};
