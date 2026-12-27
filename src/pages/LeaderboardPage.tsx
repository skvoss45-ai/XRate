import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Crown, Gamepad2, Loader2, Sparkles, Trophy } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { useApp } from '../context/AppContext';
import { fetchUsersDirectory } from '../lib/db';
import { computeLevelFromXp, formatTimeSpent, getLevelTierLabel } from '../lib/progression';
import type { UserPublic } from '../types';

const PlayerAvatar: React.FC<{ user: Pick<UserPublic, 'displayName' | 'photoUrl'>; sizeClass?: string; ringClass?: string }> = ({
  user,
  sizeClass = 'h-11 w-11',
  ringClass = 'ring-2 ring-white/80 dark:ring-[#232A40]',
}) => {
  const [failed, setFailed] = useState(false);
  const initial = (user.displayName || 'P').trim().charAt(0).toUpperCase() || 'P';
  if (user.photoUrl && !failed) {
    return (
      <img
        src={user.photoUrl}
        alt={user.displayName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800 ${ringClass}`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-full xr-gradient text-white font-display font-extrabold flex items-center justify-center shrink-0 ${ringClass}`}
      aria-label={user.displayName}
    >
      {initial}
    </div>
  );
};

export const LeaderboardPage: React.FC = () => {
  const { firebaseUser, publicProfile, openAuthPrompt, navigate, lang } = useApp();
  const [players, setPlayers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchUsersDirectory()
      .then((list) => {
        if (active) setPlayers(list.filter((u) => !u.suspended));
      })
      .catch(() => {
        if (active) setPlayers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const ranked = useMemo(() => {
    return [...players].sort((a, b) => {
      const lvA = computeLevelFromXp(a.xp).level;
      const lvB = computeLevelFromXp(b.xp).level;
      if (lvB !== lvA) return lvB - lvA;
      const xpDiff = (Number(b.xp) || 0) - (Number(a.xp) || 0);
      if (xpDiff !== 0) return xpDiff;
      const timeDiff = (Number(b.totalTimeSeconds) || 0) - (Number(a.totalTimeSeconds) || 0);
      if (timeDiff !== 0) return timeDiff;
      return (Number(b.gamesPlayedCount) || 0) - (Number(a.gamesPlayedCount) || 0);
    });
  }, [players]);

  const top3 = ranked.slice(0, 3);
  const myRankIdx = firebaseUser ? ranked.findIndex((p) => p.uid === firebaseUser.uid) : -1;
  const myProfile = myRankIdx >= 0 ? ranked[myRankIdx] : publicProfile;
  const myLevel = computeLevelFromXp(myProfile?.xp);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackButton />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101323] dark:text-white flex items-center gap-2.5">
              <span className="h-10 w-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white inline-flex items-center justify-center shadow-md xr-trophy-pulse">
                <Trophy className="h-5 w-5" />
              </span>
              <span>{lang === 'bn' ? 'প্লেয়ার লিডারবোর্ড' : 'Player Leaderboard'}</span>
            </h1>
            <p className="mt-1.5 text-sm text-[#525B72] dark:text-slate-400 max-w-xl">
              {lang === 'bn'
                ? 'যত গেম খেলবে এবং X Rate-এ যত সময় কাটাবে, লেভেল ১ থেকে ধীরে ধীরে বাড়বে!'
                : 'Play games and spend time on X Rate to steadily level up from Level 1!'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'games' })}
            className="xr-btn-press xr-btn-glow inline-flex items-center gap-2 rounded-full xr-gradient px-4 py-2 text-xs font-extrabold text-white shadow-sm"
          >
            <Gamepad2 className="h-4 w-4" />
            <span>{lang === 'bn' ? 'গেম খেলে XP বাড়াও' : 'Play to Earn XP'}</span>
          </button>
        </div>
      </div>

      {/* Signed-in player personal rank card */}
      {firebaseUser && myProfile ? (
        <section className="rounded-3xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#1D4ED8] text-white p-5 sm:p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <PlayerAvatar
              user={{
                displayName: myProfile.displayName || firebaseUser.displayName || 'Player',
                photoUrl: myProfile.photoUrl || firebaseUser.photoURL || '',
              }}
              sizeClass="h-14 w-14"
              ringClass="ring-2 ring-amber-300"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
                {lang === 'bn' ? 'তোমার বর্তমান র‍্যাংক' : 'Your Current Rank'}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="font-display text-lg font-extrabold truncate">
                  {myProfile.displayName}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 text-[#101323] px-2.5 py-0.5 text-xs font-extrabold tabular-nums">
                  Lv. {myLevel.level}
                </span>
                {myRankIdx >= 0 && (
                  <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold tabular-nums">
                    #{myRankIdx + 1}
                  </span>
                )}
              </div>
              <div className="mt-2 w-full max-w-xs">
                <div className="flex justify-between text-[11px] text-slate-200 mb-1 tabular-nums">
                  <span>{myLevel.xp.toLocaleString()} XP</span>
                  <span>
                    {lang === 'bn'
                      ? `পরের লেভেল: ${myLevel.xpIntoLevel}/${myLevel.xpNeededForNext}`
                      : `Next Lv: ${myLevel.xpIntoLevel}/${myLevel.xpNeededForNext}`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-300 via-pink-400 to-sky-300 transition-all duration-500"
                    style={{ width: `${Math.max(4, myLevel.progressPct)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 shrink-0 text-center">
            <div className="rounded-2xl bg-white/10 px-4 py-2.5">
              <p className="font-mono-num text-lg font-extrabold">{myProfile.gamesPlayedCount || 0}</p>
              <p className="text-[11px] text-slate-200">{lang === 'bn' ? 'খেলা গেম' : 'Games'}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-2.5">
              <p className="font-mono-num text-sm font-extrabold">{formatTimeSpent(myProfile.totalTimeSeconds, lang)}</p>
              <p className="text-[11px] text-slate-200">{lang === 'bn' ? 'মোট সময়' : 'Time'}</p>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-[var(--xr-primary)] flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'লিডারবোর্ডে তোমার নাম তুলতে লগইন করো!' : 'Sign in to appear on the leaderboard!'}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {lang === 'bn'
                  ? 'তোমার আসল গুগল/ইমেইল ছবি ও লেভেল এখানে র‍্যাংক হবে।'
                  : 'Your real account photo and level will be tracked automatically.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openAuthPrompt}
            className="xr-btn-press rounded-full xr-gradient px-5 py-2.5 text-xs font-extrabold text-white shrink-0"
          >
            {lang === 'bn' ? 'লগইন করো' : 'Sign In'}
          </button>
        </section>
      )}

      {/* Loading / Empty */}
      {loading ? (
        <div className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] py-16 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--xr-primary)]" />
          <p className="text-sm text-[#64748B]">{lang === 'bn' ? 'প্লেয়ারদের র‍্যাংকিং লোড হচ্ছে…' : 'Loading player rankings…'}</p>
        </div>
      ) : ranked.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] py-14 px-6 text-center">
          <Trophy className="mx-auto h-10 w-10 text-amber-400" />
          <h2 className="mt-3 font-display text-lg font-extrabold text-[#101323] dark:text-white">
            {lang === 'bn' ? 'এখনো কোনো প্লেয়ার র‍্যাংক হয়নি' : 'No ranked players yet'}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {lang === 'bn' ? 'প্রথম লগইন করে গেম খেলে #১ চ্যাম্পিয়ন হও!' : 'Sign in and play to claim #1!'}
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {top3.map((player, idx) => {
              const lv = computeLevelFromXp(player.xp);
              const tier = getLevelTierLabel(lv.level, lang);
              const cardBg =
                idx === 0
                  ? 'border-amber-400/70 bg-gradient-to-b from-amber-50/90 to-white dark:from-amber-950/30 dark:to-[#121726]'
                  : idx === 1
                  ? 'border-slate-300/80 bg-gradient-to-b from-slate-100/80 to-white dark:from-slate-800/40 dark:to-[#121726]'
                  : 'border-orange-300/80 bg-gradient-to-b from-orange-50/80 to-white dark:from-orange-950/25 dark:to-[#121726]';
              const rankBadge =
                idx === 0
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#101323]'
                  : idx === 1
                  ? 'bg-gradient-to-r from-slate-300 to-slate-400 text-[#101323]'
                  : 'bg-gradient-to-r from-orange-300 to-amber-500 text-[#101323]';
              return (
                <div
                  key={player.uid}
                  className={`relative rounded-3xl border p-5 flex flex-col items-center text-center shadow-sm ${cardBg}`}
                >
                  <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${rankBadge}`}>
                    {idx === 0 && <Crown className="h-3.5 w-3.5" />}
                    #{idx + 1}
                  </span>
                  <div className="mt-3">
                    <PlayerAvatar
                      user={player}
                      sizeClass={idx === 0 ? 'h-20 w-20' : 'h-16 w-16'}
                      ringClass={
                        idx === 0
                          ? 'ring-4 ring-amber-400 shadow-lg'
                          : idx === 1
                          ? 'ring-4 ring-slate-300'
                          : 'ring-4 ring-orange-300'
                      }
                    />
                  </div>
                  <h3 className="mt-3 font-display text-base font-extrabold text-[#101323] dark:text-white truncate max-w-full">
                    {player.displayName}
                  </h3>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className={`inline-flex items-center rounded-full bg-gradient-to-r ${tier.colorClass} px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums`}>
                      Lv. {lv.level}
                    </span>
                    <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">{tier.label}</span>
                  </div>
                  <div className="mt-3 w-full grid grid-cols-2 gap-2 text-[11px] text-[#525B72] dark:text-slate-300">
                    <div className="rounded-xl bg-white/80 dark:bg-[#171E33] py-1.5 px-2 tabular-nums">
                      <Gamepad2 className="h-3 w-3 inline mr-1 text-[var(--xr-primary)]" />
                      {player.gamesPlayedCount || 0} {lang === 'bn' ? 'গেম' : 'games'}
                    </div>
                    <div className="rounded-xl bg-white/80 dark:bg-[#171E33] py-1.5 px-2 tabular-nums">
                      <Clock className="h-3 w-3 inline mr-1 text-sky-500" />
                      {formatTimeSpent(player.totalTimeSeconds, lang)}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Full Player Level Ranking Table */}
          <section className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEF0F6] dark:border-[#1E263D] flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#101323] dark:text-white">
                {lang === 'bn' ? `সকল প্লেয়ার (${ranked.length} জন)` : `All Players (${ranked.length})`}
              </h2>
              <span className="text-xs font-semibold text-[#64748B]">
                {lang === 'bn' ? 'লেভেল ও XP অনুযায়ী' : 'Ranked by Level & XP'}
              </span>
            </div>
            <div className="divide-y divide-[#F0F2F7] dark:divide-[#1C2338]">
              {ranked.map((player, idx) => {
                const lv = computeLevelFromXp(player.xp);
                const tier = getLevelTierLabel(lv.level, lang);
                const isMe = firebaseUser?.uid === player.uid;
                return (
                  <div
                    key={`row-${player.uid}`}
                    className={`flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 transition ${
                      isMe ? 'bg-purple-50/70 dark:bg-purple-950/25' : 'hover:bg-[#F8FAFF] dark:hover:bg-[#161D31]'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full font-mono-num text-xs font-extrabold inline-flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-[#101323]'
                          : idx === 1
                          ? 'bg-slate-300 text-[#101323]'
                          : idx === 2
                          ? 'bg-orange-300 text-[#101323]'
                          : 'bg-[#F1F5F9] dark:bg-[#1E263D] text-[#475569] dark:text-slate-300'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    <PlayerAvatar user={player} sizeClass="h-11 w-11" />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-display text-sm font-bold text-[#101323] dark:text-white truncate">
                          {player.displayName}
                        </p>
                        {isMe && (
                          <span className="rounded-md bg-[var(--xr-primary)] text-white px-1.5 py-0.5 text-[10px] font-bold shrink-0">
                            {lang === 'bn' ? 'তুমি' : 'You'}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 max-w-[140px] rounded-full bg-[#E2E8F0] dark:bg-[#232A40] overflow-hidden">
                          <div
                            className="h-full rounded-full xr-gradient"
                            style={{ width: `${Math.max(4, lv.progressPct)}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[#64748B] tabular-nums">
                          {lv.xp.toLocaleString()} XP
                        </span>
                      </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-4 text-xs text-[#64748B] dark:text-slate-400 tabular-nums shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <Gamepad2 className="h-3.5 w-3.5 text-[var(--xr-primary)]" />
                        {player.gamesPlayedCount || 0}
                      </span>
                      <span className="inline-flex items-center gap-1 w-20 justify-end">
                        <Clock className="h-3.5 w-3.5 text-sky-500" />
                        {formatTimeSpent(player.totalTimeSeconds, lang)}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center rounded-xl bg-gradient-to-r ${tier.colorClass} px-3 py-1.5 font-mono-num text-xs font-extrabold shadow-xs shrink-0`}
                    >
                      Lv. {lv.level}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
