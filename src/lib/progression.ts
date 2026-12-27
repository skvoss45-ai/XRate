export interface LevelInfo {
  level: number;
  xp: number;
  currentLevelStartXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPct: number;
}

/**
 * Progressive RPG level curve starting from Level 1:
 * Lv 1: 0 XP
 * Lv 2: 100 XP
 * Lv 3: 300 XP
 * Lv 4: 600 XP
 * Lv 5: 1,000 XP
 * formula: xpForLevel(L) = 50 * (L - 1) * L
 */
export function xpThresholdForLevel(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return 50 * (safe - 1) * safe;
}

export function computeLevelFromXp(rawXp: number | undefined): LevelInfo {
  const xp = Math.max(0, Math.floor(Number(rawXp) || 0));
  let level = 1;
  while (level < 999 && xp >= xpThresholdForLevel(level + 1)) {
    level += 1;
  }
  const currentLevelStartXp = xpThresholdForLevel(level);
  const nextLevelXp = xpThresholdForLevel(level + 1);
  const xpIntoLevel = xp - currentLevelStartXp;
  const xpNeededForNext = Math.max(1, nextLevelXp - currentLevelStartXp);
  const progressPct = Math.min(100, Math.max(0, Math.round((xpIntoLevel / xpNeededForNext) * 100)));
  return {
    level,
    xp,
    currentLevelStartXp,
    nextLevelXp,
    xpIntoLevel,
    xpNeededForNext,
    progressPct,
  };
}

export function formatTimeSpent(totalSeconds: number | undefined, lang: 'bn' | 'en'): string {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  if (lang === 'bn') {
    if (hours > 0) return `${hours} ঘণ্টা ${mins} মি.`;
    if (mins > 0) return `${mins} মিনিট`;
    return `${secs} সেকেন্ড`;
  }
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${secs}s`;
}

export function getLevelTierLabel(level: number, lang: 'bn' | 'en'): { label: string; colorClass: string } {
  if (level >= 25) {
    return {
      label: lang === 'bn' ? 'লেজেন্ড' : 'Legend',
      colorClass: 'from-amber-400 via-pink-500 to-purple-600 text-white',
    };
  }
  if (level >= 15) {
    return {
      label: lang === 'bn' ? 'মাস্টার' : 'Master',
      colorClass: 'from-fuchsia-500 to-indigo-600 text-white',
    };
  }
  if (level >= 8) {
    return {
      label: lang === 'bn' ? 'প্রো' : 'Pro',
      colorClass: 'from-sky-500 to-blue-600 text-white',
    };
  }
  if (level >= 4) {
    return {
      label: lang === 'bn' ? 'রাইজিং' : 'Rising',
      colorClass: 'from-emerald-500 to-teal-600 text-white',
    };
  }
  return {
    label: lang === 'bn' ? 'রুকি' : 'Rookie',
    colorClass: 'from-slate-500 to-slate-600 text-white',
  };
}
