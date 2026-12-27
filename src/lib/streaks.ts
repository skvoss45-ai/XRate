export interface PlayerStreakState {
  currentStreak: number;
  longestStreak: number;
  totalSessions: number;
  lastPlayedDate: string;
  uniqueItemIds: string[];
}

export interface PlayerBadge {
  id: string;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  unlocked: boolean;
  accent: string;
}

const STREAK_KEY = 'xrate_player_streak_v1';

function getDateKey(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getStreakState(): PlayerStreakState {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (!raw) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        totalSessions: 0,
        lastPlayedDate: '',
        uniqueItemIds: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerStreakState>;
    const today = getDateKey(0);
    const yesterday = getDateKey(-1);
    const last = typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : '';
    const storedStreak = typeof parsed.currentStreak === 'number' ? Math.max(0, parsed.currentStreak) : 0;
    // Streak stays active if played today or yesterday; otherwise drops to 0 cleanly
    const activeStreak = last === today || last === yesterday ? storedStreak : 0;
    return {
      currentStreak: activeStreak,
      longestStreak: typeof parsed.longestStreak === 'number' ? Math.max(activeStreak, parsed.longestStreak) : activeStreak,
      totalSessions: typeof parsed.totalSessions === 'number' ? Math.max(0, parsed.totalSessions) : 0,
      lastPlayedDate: last,
      uniqueItemIds: Array.isArray(parsed.uniqueItemIds)
        ? parsed.uniqueItemIds.filter((id): id is string => typeof id === 'string').slice(0, 60)
        : [],
    };
  } catch {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalSessions: 0,
      lastPlayedDate: '',
      uniqueItemIds: [],
    };
  }
}

export function recordGamePlayedToday(itemId: string): PlayerStreakState {
  const prev = getStreakState();
  const today = getDateKey(0);
  const yesterday = getDateKey(-1);

  let nextStreak = prev.currentStreak;
  if (prev.lastPlayedDate === today) {
    nextStreak = Math.max(1, prev.currentStreak);
  } else if (prev.lastPlayedDate === yesterday) {
    nextStreak = prev.currentStreak + 1;
  } else {
    nextStreak = 1;
  }

  const uniqueSet = new Set(prev.uniqueItemIds);
  if (itemId) uniqueSet.add(itemId);

  const next: PlayerStreakState = {
    currentStreak: nextStreak,
    longestStreak: Math.max(prev.longestStreak, nextStreak),
    totalSessions: prev.totalSessions + 1,
    lastPlayedDate: today,
    uniqueItemIds: Array.from(uniqueSet).slice(0, 60),
  };

  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
  return next;
}

export function computePlayerBadges(
  streak: PlayerStreakState,
  reviewsCount: number,
  favoritesCount: number,
): PlayerBadge[] {
  return [
    {
      id: 'first-play',
      labelBn: 'প্রথম খেলা',
      labelEn: 'First Play',
      descBn: '১টি গেম চালু করো',
      descEn: 'Launch 1 game',
      unlocked: streak.totalSessions >= 1,
      accent: 'from-sky-500 to-blue-600',
    },
    {
      id: 'streak-3',
      labelBn: '৩ দিনের স্ট্রিক',
      labelEn: '3-Day Streak',
      descBn: 'টানা ৩ দিন খেলো',
      descEn: 'Play 3 days in a row',
      unlocked: streak.longestStreak >= 3,
      accent: 'from-amber-400 to-orange-500',
    },
    {
      id: 'streak-7',
      labelBn: '৭ দিনের চ্যাম্পিয়ন',
      labelEn: '7-Day Champion',
      descBn: 'টানা ৭ দিন খেলো',
      descEn: 'Play 7 days in a row',
      unlocked: streak.longestStreak >= 7,
      accent: 'from-purple-500 to-pink-500',
    },
    {
      id: 'explorer',
      labelBn: 'গেম এক্সপ্লোরার',
      labelEn: 'Game Explorer',
      descBn: '৩টি আলাদা গেম খেলো',
      descEn: 'Play 3 unique games',
      unlocked: streak.uniqueItemIds.length >= 3,
      accent: 'from-emerald-500 to-teal-600',
    },
    {
      id: 'reviewer',
      labelBn: 'রেটিং হিরো',
      labelEn: 'Rating Hero',
      descBn: '১টি রিভিউ লেখো',
      descEn: 'Post 1 review',
      unlocked: reviewsCount >= 1,
      accent: 'from-indigo-500 to-violet-600',
    },
    {
      id: 'collector',
      labelBn: 'সুপার ফ্যান',
      labelEn: 'Super Fan',
      descBn: '৩টি ফেভারিট সেভ করো',
      descEn: 'Save 3 favorites',
      unlocked: favoritesCount >= 3,
      accent: 'from-rose-500 to-pink-600',
    },
  ];
}
