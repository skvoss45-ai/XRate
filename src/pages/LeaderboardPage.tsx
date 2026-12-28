import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Crown, Gamepad2, Loader2, Sparkles, Trophy } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { useApp } from '../context/AppContext';
import { fetchUsersDirectory } from '../lib/db';
import { computeLevelFromXp, formatTimeSpent, getLevelTierLabel } from '../lib/progression';
import type { UserPublic } from '../types';

const PAGE_SIZE = 20;

const PlayerAvatar: React.FC<{ user: Pick<UserPublic, 'displayName' | 'photoUrl'>; sizeClass?: string; ringClass?: string }> = ({
  user,
  sizeClass = 'h-10 w-10',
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
      className={`${sizeClass} rounded-full xr-gradient text-white font-display font-extrabold flex items-center justify-center shrink-0 text-sm ${ringClass}`}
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
  const [page, setPage] = useState(1);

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

  const totalPages = Math.max(1, Math.ceil(ranked.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const top3 = ranked.slice(0, 3);
  // Page 1 shows Top 3 in the podium and #4..#20 in the compact list below; Page 2+ shows 20 rows per page.
  const pageStartIdx = safePage === 1 ? 3 : (safePage - 1) * PAGE_SIZE;
  const pageEndIdx = safePage * PAGE_SIZE;
  const listPlayers = ranked.slice(pageStartIdx, pageEndIdx);

  // Visual podium order: #2 (left), #1 (center, elevated), #3 (right)
  const podiumOrder: { player: UserPublic; rank: number }[] = [];
  if (top3[1]) podiumOrder.push({ player: top3[1], rank: 2 });
  if (top3[0]) podiumOrder.push({ player: top3[0], rank: 1 });
  if (top3[2]) podiumOrder.push({ player: top3[2], rank: 3 });

  const myRankIdx = firebaseUser ? ranked.findIndex((p) => p.uid === firebaseUser.uid) : -1;
  const myProfile = myRankIdx >= 0 ? ranked[myRankIdx] : publicProfile;
  const myLevel = computeLevelFromXp(myProfile?.xp);

  const rangeStart = ranked.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(ranked.length, safePage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <BackButton />
        <div className="flex flex-wrap items-end justify-between gap-2.5">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
              <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white inline-flex items-center justify-center shadow-sm xr-trophy-pulse">
                <Trophy className="h-4.5 w-4.5" />
              </span>
              <span>{lang === 'bn' ? 'প্লেয়ার লিডারবোর্ড' : 'Player Leaderboard'}</span>
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#525B72] dark:text-slate-400">
              {lang === 'bn'
                ? 'শীর্ষ ৩ জন উপরে পডিয়ামে, আর বাকিরা নিচে প্রতি পেজে ২০ জন করে।'
                : 'Top 3 on the podium, with everyone else in compact 20-player pages below.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'games' })}
            className="xr-btn-press xr-btn-glow inline-flex items-center gap-1.5 rounded-full xr-gradient px-3.5 py-2 text-xs font-extrabold text-white shadow-sm"
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'গেম খেলে XP বাড়াও' : 'Play for XP'}</span>
          </button>
        </div>
      </div>

      {/* Compact signed-in player rank bar */}
      {firebaseUser && myProfile ? (
        <section className="rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#1D4ED8] text-white px-4 py-3.5 shadow-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar
              user={{
                displayName: myProfile.displayName || firebaseUser.displayName || 'Player',
                photoUrl: myProfile.photoUrl || firebaseUser.photoURL || '',
              }}
              sizeClass="h-11 w-11"
              ringClass="ring-2 ring-amber-300"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display text-sm font-extrabold truncate max-w-[140px] sm:max-w-[220px]">
                  {myProfile.displayName}
                </span>
                <span className="rounded-full bg-amber-400 text-[#101323] px-2 py-0.5 text-[10px] font-extrabold tabular-nums">
                  Lv.{myLevel.level}
                </span>
                {myRankIdx >= 0 && (
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold tabular-nums">
                    #{myRankIdx + 1}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2 max-w-[210px]">
                <div className="h-1.5 flex-1 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-300 via-pink-400 to-sky-300"
                    style={{ width: `${Math.max(4, myLevel.progressPct)}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-200 tabular-nums shrink-0">
                  {myLevel.xp.toLocaleString()} XP
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-center">
            <div className="rounded-xl bg-white/10 px-2.5 py-1.5">
              <p className="font-mono-num text-xs font-extrabold">{myProfile.gamesPlayedCount || 0}</p>
              <p className="text-[9px] text-slate-200">{lang === 'bn' ? 'গেম' : 'Games'}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-2.5 py-1.5 hidden sm:block">
              <p className="font-mono-num text-xs font-extrabold">{formatTimeSpent(myProfile.totalTimeSeconds, lang)}</p>
              <p className="text-[9px] text-slate-200">{lang === 'bn' ? 'সময়' : 'Time'}</p>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-[var(--xr-primary)] flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4" />
            </span>
            <p className="text-xs font-semibold text-[#101323] dark:text-white truncate">
              {lang === 'bn' ? 'লিডারবোর্ডে নাম তুলতে লগইন করো!' : 'Sign in to join the leaderboard!'}
            </p>
          </div>
          <button
            type="button"
            onClick={openAuthPrompt}
            className="xr-btn-press rounded-full xr-gradient px-3.5 py-1.5 text-xs font-extrabold text-white shrink-0"
          >
            {lang === 'bn' ? 'লগইন' : 'Sign In'}
          </button>
        </section>
      )}

      {/* Loading / Empty */}
      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] py-14 flex flex-col items-center justify-center gap-2.5">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--xr-primary)]" />
          <p className="text-xs text-[#64748B]">{lang === 'bn' ? 'র‍্যাংকিং লোড হচ্ছে…' : 'Loading rankings…'}</p>
        </div>
      ) : ranked.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] py-12 px-6 text-center">
          <Trophy className="mx-auto h-9 w-9 text-amber-400" />
          <h2 className="mt-2.5 font-display text-base font-extrabold text-[#101323] dark:text-white">
            {lang === 'bn' ? 'এখনো কোনো প্লেয়ার র‍্যাংক হয়নি' : 'No ranked players yet'}
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            {lang === 'bn' ? 'প্রথম লগইন করে গেম খেলে #১ চ্যাম্পিয়ন হও!' : 'Sign in and play to claim #1!'}
          </p>
        </div>
      ) : (
        <>
          {/* Compact Side-by-Side Top 3 Podium (shown on Page 1 only) */}
          {safePage === 1 && top3.length > 0 && (
            <section
              className={`grid gap-2 sm:gap-3 items-end pt-2 ${
                podiumOrder.length === 1
                  ? 'grid-cols-1 max-w-[200px] mx-auto'
                  : podiumOrder.length === 2
                  ? 'grid-cols-2 max-w-md mx-auto'
                  : 'grid-cols-3'
              }`}
            >
              {podiumOrder.map(({ player, rank }) => {
                const lv = computeLevelFromXp(player.xp);
                const tier = getLevelTierLabel(lv.level, lang);
                const isFirst = rank === 1;
                const isSecond = rank === 2;
                const isMe = firebaseUser?.uid === player.uid;
                const cardStyle = isFirst
                  ? 'border-amber-400/80 bg-gradient-to-b from-amber-50 via-amber-50/40 to-white dark:from-amber-950/40 dark:to-[#121726] pb-3.5 pt-3 shadow-md'
                  : isSecond
                  ? 'border-slate-300/80 bg-gradient-to-b from-slate-100/90 to-white dark:from-slate-800/50 dark:to-[#121726] py-2.5 shadow-sm'
                  : 'border-orange-300/80 bg-gradient-to-b from-orange-50/90 to-white dark:from-orange-950/30 dark:to-[#121726] py-2.5 shadow-sm';
                const badgeStyle = isFirst
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#101323]'
                  : isSecond
                  ? 'bg-gradient-to-r from-slate-300 to-slate-400 text-[#101323]'
                  : 'bg-gradient-to-r from-orange-300 to-amber-500 text-[#101323]';
                const ringStyle = isFirst
                  ? 'ring-3 ring-amber-400 shadow-md'
                  : isSecond
                  ? 'ring-2 ring-slate-300'
                  : 'ring-2 ring-orange-300';

                return (
                  <div
                    key={player.uid}
                    className={`relative rounded-2xl border px-2 sm:px-3 flex flex-col items-center text-center min-w-0 ${cardStyle} ${
                      isFirst ? 'sm:-translate-y-1' : ''
                    } ${isMe ? 'ring-2 ring-[var(--xr-primary)]/40' : ''}`}
                  >
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeStyle}`}
                    >
                      {isFirst && <Crown className="h-3 w-3" />}
                      #{rank}
                    </span>
                    <div className="mt-2">
                      <PlayerAvatar
                        user={player}
                        sizeClass={isFirst ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-11 w-11 sm:h-12 sm:w-12'}
                        ringClass={ringStyle}
                      />
                    </div>
                    <h3 className="mt-2 w-full font-display text-xs sm:text-sm font-extrabold text-[#101323] dark:text-white truncate px-0.5">
                      {player.displayName}
                    </h3>
                    <span
                      className={`mt-1 inline-flex items-center rounded-full bg-gradient-to-r ${tier.colorClass} px-2 py-0.5 text-[10px] font-extrabold tabular-nums`}
                    >
                      Lv.{lv.level}
                    </span>
                    <div className="mt-1.5 flex items-center justify-center gap-2 text-[10px] text-[#64748B] dark:text-slate-300 tabular-nums w-full">
                      <span className="inline-flex items-center gap-0.5 truncate">
                        <Gamepad2 className="h-2.5 w-2.5 text-[var(--xr-primary)] shrink-0" />
                        {player.gamesPlayedCount || 0}
                      </span>
                      <span className="inline-flex items-center gap-0.5 truncate">
                        <Clock className="h-2.5 w-2.5 text-sky-500 shrink-0" />
                        {formatTimeSpent(player.totalTimeSeconds, lang)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Compact Scrollable Player List (#4+ on Page 1, 20 per page on Page 2+) */}
          <section className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#EEF0F6] dark:border-[#1E263D] flex items-center justify-between gap-2 bg-[#FAFBFD] dark:bg-[#101524]">
              <h2 className="font-display text-xs sm:text-sm font-extrabold text-[#101323] dark:text-white">
                {safePage === 1
                  ? lang === 'bn'
                    ? `বাকি প্লেয়াররা (${ranked.length} জনের মধ্যে)`
                    : `More Players (${ranked.length} total)`
                  : lang === 'bn'
                  ? `প্লেয়ার #${rangeStart} – #${rangeEnd} (মোট ${ranked.length})`
                  : `Players #${rangeStart} – #${rangeEnd} of ${ranked.length}`}
              </h2>
              <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                {lang === 'bn' ? `পেজ ${safePage}/${totalPages}` : `Page ${safePage}/${totalPages}`}
              </span>
            </div>

            {listPlayers.length > 0 ? (
              <div className="divide-y divide-[#F0F2F7] dark:divide-[#1C2338] max-h-[58vh] overflow-y-auto">
                {listPlayers.map((player, idx) => {
                  const rank = pageStartIdx + idx + 1;
                  const lv = computeLevelFromXp(player.xp);
                  const tier = getLevelTierLabel(lv.level, lang);
                  const isMe = firebaseUser?.uid === player.uid;
                  return (
                    <div
                      key={`row-${player.uid}`}
                      className={`flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5 transition ${
                        isMe ? 'bg-purple-50/75 dark:bg-purple-950/25' : 'hover:bg-[#F8FAFF] dark:hover:bg-[#161D31]'
                      }`}
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#F1F5F9] dark:bg-[#1E263D] text-[#475569] dark:text-slate-300 font-mono-num text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 tabular-nums">
                        {rank}
                      </span>

                      <PlayerAvatar user={player} sizeClass="h-9 w-9" ringClass="ring-1 ring-[#E5E8F0] dark:ring-[#262E48]" />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="font-display text-xs sm:text-sm font-bold text-[#101323] dark:text-white truncate">
                            {player.displayName}
                          </p>
                          {isMe && (
                            <span className="rounded bg-[var(--xr-primary)] text-white px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                              {lang === 'bn' ? 'তুমি' : 'You'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[#64748B] tabular-nums">
                          <span className="inline-flex items-center gap-0.5">
                            <Gamepad2 className="h-2.5 w-2.5 text-[var(--xr-primary)]" />
                            {player.gamesPlayedCount || 0}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="h-2.5 w-2.5 text-sky-500" />
                            {formatTimeSpent(player.totalTimeSeconds, lang)}
                          </span>
                          <span className="hidden sm:inline">{lv.xp.toLocaleString()} XP</span>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center rounded-lg bg-gradient-to-r ${tier.colorClass} px-2.5 py-1 font-mono-num text-[11px] font-extrabold shrink-0`}
                      >
                        Lv.{lv.level}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-6 px-4 text-center text-xs text-[#64748B]">
                {lang === 'bn'
                  ? 'নতুন প্লেয়ার যোগ হলে তারা নিচে লাইন ধরে দেখাবে!'
                  : 'Additional players will appear right here in a compact list.'}
              </p>
            )}

            {/* Pagination (20 players per page) */}
            {totalPages > 1 && (
              <div className="px-3 sm:px-4 py-3 border-t border-[#EEF0F6] dark:border-[#1E263D] bg-[#FAFBFD] dark:bg-[#101524] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                  {lang === 'bn'
                    ? `${rangeStart}–${rangeEnd} / মোট ${ranked.length} জন`
                    : `${rangeStart}–${rangeEnd} of ${ranked.length}`}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="xr-btn-press inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#161D31] text-xs font-semibold disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{lang === 'bn' ? 'আগে' : 'Prev'}</span>
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((num) => num === 1 || num === totalPages || Math.abs(num - safePage) <= 1)
                    .map((num, idx, arr) => {
                      const prevNum = arr[idx - 1];
                      const showGap = prevNum && num - prevNum > 1;
                      return (
                        <React.Fragment key={num}>
                          {showGap && <span className="px-1 text-xs text-[#94A3B8]">…</span>}
                          <button
                            type="button"
                            onClick={() => setPage(num)}
                            className={`h-8 min-w-[32px] px-2 rounded-lg text-xs font-bold tabular-nums transition ${
                              num === safePage
                                ? 'xr-gradient text-white shadow-xs'
                                : 'border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#161D31] text-[#334155] dark:text-slate-200 hover:border-[var(--xr-primary)]'
                            }`}
                          >
                            {num}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="xr-btn-press inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#161D31] text-xs font-semibold disabled:opacity-40"
                    aria-label="Next page"
                  >
                    <span className="hidden sm:inline">{lang === 'bn' ? 'পরে' : 'Next'}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
