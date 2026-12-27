import React from 'react';
import {
  Compass,
  Cpu,
  Gamepad2,
  Lightbulb,
  Quote,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { DEFAULT_FOUNDER_PROFILE } from '../lib/catalogDefaults';

export const FounderProfilePage: React.FC = () => {
  const { siteSettings, navigate, openAiBot, lang } = useApp();
  const profile = siteSettings.founderProfile || DEFAULT_FOUNDER_PROFILE;
  const interests =
    Array.isArray(profile.interests) && profile.interests.length > 0
      ? profile.interests
      : DEFAULT_FOUNDER_PROFILE.interests;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      <div className="flex items-center justify-between gap-3">
        <BackButton label={lang === 'bn' ? 'ফিরে যাও' : 'Back'} />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] dark:border-[#4C1D95] bg-purple-50/90 dark:bg-purple-950/40 px-3 py-1 text-[11px] font-extrabold tracking-widest text-[#6D28D9] dark:text-purple-200 uppercase">
          <Sparkles className="h-3 w-3" />
          {profile.tagline || 'PLAY BEYOND LIMITS'}
        </span>
      </div>

      {/* Hero Identity Card */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#140B36] via-[#1C1457] to-[#0B173D] border border-purple-400/30 p-6 sm:p-9 text-white shadow-2xl">
        <div
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-purple-500/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          <div className="relative shrink-0">
            <div className="h-28 w-28 sm:h-32 sm:w-32 rounded-3xl p-1 bg-gradient-to-tr from-[#A855F7] via-[#38BDF8] to-[#EC4899] shadow-xl">
              {profile.avatarUrl ? (
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.name}
                  fallbackTheme="nova"
                  className="h-full w-full rounded-[20px] object-cover"
                />
              ) : (
                <div className="h-full w-full rounded-[20px] bg-[#0F172A] flex items-center justify-center font-display text-4xl font-black text-white">
                  {profile.name.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
            <span
              className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full bg-emerald-500 border-2 border-[#140B36] flex items-center justify-center shadow-lg"
              title="Official Verified Founder"
            >
              <UserCheck className="h-4 w-4 text-white" />
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-xs font-bold text-sky-200">
              {profile.role || 'Founder & Creator of X RATE'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight bg-gradient-to-r from-white via-purple-100 to-sky-200 bg-clip-text text-transparent">
              {profile.name || 'SAHED'}
            </h1>
            <p className="text-sm sm:text-base text-slate-200/95 leading-relaxed max-w-2xl">
              {lang === 'bn'
                ? 'X RATE-এর প্রতিষ্ঠাতা ও নির্মাতা — গেম, AI ও আধুনিক ডিজিটাল অভিজ্ঞতা নিয়ে সৃজনশীল গেমিং প্ল্যাটফর্ম তৈরি করছেন।'
                : 'Building X RATE — a creative gaming destination bringing browser games, AI tools, and interactive experiences together.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <button
                type="button"
                onClick={() => navigate({ page: 'games' })}
                className="xr-btn-press inline-flex items-center gap-1.5 rounded-full bg-white text-[#140B36] px-4 py-2 text-xs sm:text-sm font-extrabold shadow-md hover:bg-purple-50 transition"
              >
                <Gamepad2 className="h-4 w-4" />
                {lang === 'bn' ? 'গেমস দেখো' : 'Explore Games'}
              </button>
              <button
                type="button"
                onClick={() =>
                  openAiBot(
                    lang === 'bn' ? 'SAHED সম্পর্কে আমাকে বলো।' : 'Tell me about SAHED.',
                  )
                }
                className="xr-btn-press inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#2563EB] text-white px-4 py-2 text-xs sm:text-sm font-bold shadow-md transition"
              >
                <Sparkles className="h-4 w-4" />
                {lang === 'bn' ? 'AI-কে জিজ্ঞেস করো' : 'Ask X Rate AI'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* About the Founder */}
      <section className="rounded-3xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 sm:p-7 space-y-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-purple-100 dark:bg-purple-950/50 text-[#6D28D9] dark:text-purple-300 flex items-center justify-center">
            <Compass className="h-5 w-5" />
          </span>
          <h2 className="font-display text-xl font-extrabold text-[#101323] dark:text-white">
            {lang === 'bn' ? 'ফাউন্ডার সম্পর্কে (About the Founder)' : 'About the Founder'}
          </h2>
        </div>
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#334155] dark:text-slate-300 whitespace-pre-line">
          {profile.bio}
        </p>
      </section>

      {/* Areas of Interest */}
      <section className="rounded-3xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 sm:p-7 space-y-4 shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-sky-100 dark:bg-sky-950/50 text-[#0284C7] dark:text-sky-300 flex items-center justify-center">
            <Cpu className="h-5 w-5" />
          </span>
          <h2 className="font-display text-xl font-extrabold text-[#101323] dark:text-white">
            {lang === 'bn' ? 'আগ্রহের ক্ষেত্রসমূহ (Areas of Interest)' : 'Areas of Interest'}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {interests.map((interest) => (
            <div
              key={interest}
              className="flex items-center gap-2.5 rounded-2xl bg-[#F8F9FD] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#262E48] px-4 py-3 text-sm font-semibold text-[#1E293B] dark:text-slate-100"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#38BDF8] shrink-0" />
              <span>{interest}</span>
            </div>
          ))}
        </div>
      </section>

      {/* About X RATE & Vision Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="rounded-3xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/50 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center">
              <Gamepad2 className="h-5 w-5" />
            </span>
            <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white">
              About X RATE
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#334155] dark:text-slate-300 whitespace-pre-line">
            {profile.aboutPlatform}
          </p>
        </section>

        <section className="rounded-3xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-[#D97706] dark:text-amber-300 flex items-center justify-center">
              <Lightbulb className="h-5 w-5" />
            </span>
            <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white">
              Vision
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#334155] dark:text-slate-300 whitespace-pre-line">
            {profile.vision}
          </p>
        </section>
      </div>

      {/* A Message from SAHED */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-50 via-white to-sky-50 dark:from-[#1B123C] dark:via-[#121726] dark:to-[#0C1D38] border border-[#DDD6FE] dark:border-[#4C1D95]/70 p-6 sm:p-8 shadow-sm">
        <Quote className="h-9 w-9 text-[#7C3AED]/25 dark:text-purple-400/25 mb-2" />
        <h2 className="font-display text-lg font-extrabold text-[#4C1D95] dark:text-purple-200 mb-3">
          {lang === 'bn' ? 'SAHED-এর একটি বার্তা' : `A Message from ${profile.name || 'SAHED'}`}
        </h2>
        <blockquote className="text-base sm:text-lg font-semibold leading-relaxed text-[#1E293B] dark:text-slate-100">
          “{profile.message}”
        </blockquote>
        <p className="mt-4 font-display text-sm font-extrabold text-[#6D28D9] dark:text-sky-300">
          {profile.messageAttribution || `— ${profile.name || 'SAHED'}, Founder & Creator, X RATE`}
        </p>
      </section>
    </div>
  );
};
