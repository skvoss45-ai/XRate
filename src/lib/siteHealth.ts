import type { CatalogItem, Category, SeasonEffect, SiteSettings } from '../types';
import { isEmbeddedIframe, isInAppBrowser, isMobileDevice } from './firebase';

export interface SiteHealthIssue {
  severity: 'error' | 'warn' | 'info';
  titleBn: string;
  titleEn: string;
  fixBn: string;
  fixEn: string;
}

export type AppIssueArea = 'auth' | 'comment' | 'rating' | 'database' | 'network' | 'runtime';

export interface RecordedAppIssue {
  area: AppIssueArea;
  message: string;
  atMs: number;
}

const runtimeIssues: RecordedAppIssue[] = [];

function scrubSensitive(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted]')
    .replace(/sk-[0-9A-Za-z\-_]{20,}/g, '[redacted]')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email]')
    .slice(0, 140)
    .trim();
}

export function recordAppIssue(area: AppIssueArea, rawMessage: unknown): void {
  const msg = scrubSensitive(
    rawMessage instanceof Error ? rawMessage.message : String(rawMessage || 'Unknown issue'),
  );
  if (!msg || msg.includes('WebSocket') || msg.includes('HMR')) return;
  const now = Date.now();
  // Deduplicate identical recent entries
  const existing = runtimeIssues.find((r) => r.area === area && r.message === msg);
  if (existing) {
    existing.atMs = now;
    return;
  }
  runtimeIssues.unshift({ area, message: msg, atMs: now });
  if (runtimeIssues.length > 12) {
    runtimeIssues.length = 12;
  }
}

export function getRecentAppIssues(max = 5): RecordedAppIssue[] {
  return runtimeIssues.slice(0, max);
}

export function clearAppIssues(): void {
  runtimeIssues.length = 0;
}

export function initRuntimeErrorTracker(): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { __xrErrTrackerInit?: boolean };
  if (win.__xrErrTrackerInit) return;
  win.__xrErrTrackerInit = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || 'Unknown script error';
    recordAppIssue('runtime', msg);
  });

  window.addEventListener('unhandledrejection', (event) => {
    const raw =
      event.reason instanceof Error
        ? event.reason.message
        : typeof event.reason === 'string'
        ? event.reason
        : 'Unhandled promise rejection';
    recordAppIssue('runtime', raw);
  });

  window.addEventListener('offline', () => {
    recordAppIssue('network', 'Device went offline (no internet connection).');
  });
}

export interface ClientDiagnosticsPayload {
  isSignedIn: boolean;
  isOnline: boolean;
  isMobile: boolean;
  isInAppBrowser: boolean;
  isEmbeddedIframe: boolean;
  soundEnabled: boolean;
  activeSeason: SeasonEffect;
  recentIssues: { area: string; message: string }[];
}

export function buildClientDiagnostics(params: {
  isSignedIn: boolean;
  soundEnabled: boolean;
  activeSeason: SeasonEffect;
}): ClientDiagnosticsPayload {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  return {
    isSignedIn: params.isSignedIn,
    isOnline,
    isMobile: isMobileDevice(),
    isInAppBrowser: isInAppBrowser(),
    isEmbeddedIframe: isEmbeddedIframe(),
    soundEnabled: params.soundEnabled,
    activeSeason: params.activeSeason,
    recentIssues: getRecentAppIssues(5).map((r) => ({ area: r.area, message: r.message })),
  };
}

export function scanSiteHealth(params: {
  items: CatalogItem[];
  allItemsForAdmin: CatalogItem[];
  categories: Category[];
  siteSettings: SiteSettings;
  isUsingStarterPreview: boolean;
  isSignedIn?: boolean;
  soundEnabled?: boolean;
}): SiteHealthIssue[] {
  const { items, allItemsForAdmin, categories, siteSettings, isUsingStarterPreview } = params;
  const pool = allItemsForAdmin.length > 0 ? allItemsForAdmin : items;
  const issues: SiteHealthIssue[] = [];

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    issues.push({
      severity: 'error',
      titleBn: 'ডিভাইসে ইন্টারনেট সংযোগ বন্ধ (Offline) আছে।',
      titleEn: 'Device appears to be offline.',
      fixBn: 'মোবাইল ডাটা বা Wi-Fi চালু করে পেজটি রিফ্রেশ করুন।',
      fixEn: 'Reconnect Wi-Fi or mobile data and reload the page.',
    });
  }

  if (isInAppBrowser()) {
    issues.push({
      severity: 'warn',
      titleBn: 'ইন-অ্যাপ ব্রাউজার থেকে খোলা হয়েছে — মোবাইলে Google লগইন পপআপ ব্লক হতে পারে।',
      titleEn: 'Running inside an in-app browser — Google Sign-In popups may be blocked.',
      fixBn: 'লিংক কপি করে Chrome বা Safari ব্রাউজারে খুলুন।',
      fixEn: 'Copy the site link and open it in Chrome or Safari.',
    });
  }

  if (isUsingStarterPreview) {
    issues.push({
      severity: 'warn',
      titleBn: 'স্টার্টার ক্যাটালগ এখনো ডাটাবেসে পাবলিশ হয়নি।',
      titleEn: 'Starter catalog is not published to Firestore yet.',
      fixBn: 'Owner Panel > Overview থেকে "Publish Starter Catalog to DB" চাপুন।',
      fixEn: 'Go to Owner Panel > Overview and click "Publish Starter Catalog to DB".',
    });
  }

  if (siteSettings.maintenanceMode) {
    issues.push({
      severity: 'error',
      titleBn: 'মেইনটেন্যান্স মোড চালু আছে — সাধারণ ইউজাররা সাইট দেখতে পাচ্ছে না!',
      titleEn: 'Maintenance mode is ON — regular users cannot browse the site!',
      fixBn: 'Owner Panel > Customize থেকে Maintenance Mode বন্ধ করুন।',
      fixEn: 'Turn off Maintenance Mode under Owner Panel > Customize.',
    });
  }

  const brokenGames = pool.filter(
    (it) =>
      it.itemType === 'game' &&
      it.releaseStatus !== 'coming_soon' &&
      (!it.launchUrl || !it.launchUrl.trim()),
  );
  if (brokenGames.length > 0) {
    const names = brokenGames.slice(0, 3).map((g) => g.title).join(', ');
    issues.push({
      severity: 'error',
      titleBn: `${brokenGames.length}টি গেমে খেলার লিংক (Launch URL) নেই: ${names}`,
      titleEn: `${brokenGames.length} game(s) missing a Launch URL: ${names}`,
      fixBn: 'Owner Panel > Games থেকে গেমটি Edit করে Launch URL যোগ করুন।',
      fixEn: 'Edit these games in Owner Panel > Games and add a valid Launch URL.',
    });
  }

  const missingThumbs = pool.filter((it) => it.itemType === 'game' && (!it.thumbnailUrl || !it.thumbnailUrl.trim()));
  if (missingThumbs.length > 0) {
    const names = missingThumbs.slice(0, 3).map((m) => m.title).join(', ');
    issues.push({
      severity: 'warn',
      titleBn: `${missingThumbs.length}টি গেমে থাম্বনেইল ছবি নেই: ${names}`,
      titleEn: `${missingThumbs.length} game(s) missing thumbnail image: ${names}`,
      fixBn: 'ছবি আপলোড বা Thumbnail URL যোগ করলে কার্ডগুলো আরও সুন্দর দেখাবে।',
      fixEn: 'Upload a compressed image or add a Thumbnail URL in Owner Panel.',
    });
  }

  const drafts = pool.filter((it) => it.itemType === 'game' && !it.published);
  if (drafts.length > 0) {
    issues.push({
      severity: 'info',
      titleBn: `${drafts.length}টি ড্রাফট গেম এখনো অপ্রকাশিত আছে।`,
      titleEn: `${drafts.length} draft game(s) are currently unpublished.`,
      fixBn: 'চাইলে Owner Panel থেকে চোখের আইকনে ক্লিক করে পাবলিশ করতে পারেন।',
      fixEn: 'Publish them via the eye icon in Owner Panel when ready.',
    });
  }

  if (!siteSettings.contactEmail || !siteSettings.contactEmail.includes('@')) {
    issues.push({
      severity: 'warn',
      titleBn: 'কন্টাক্ট ইমেইল সঠিকভাবে সেট করা নেই।',
      titleEn: 'Contact email is missing or invalid.',
      fixBn: 'Owner Panel > Customize থেকে বৈধ Contact Email দিন।',
      fixEn: 'Set a valid Contact Email under Owner Panel > Customize.',
    });
  }

  if (categories.length === 0) {
    issues.push({
      severity: 'warn',
      titleBn: 'কোনো ক্যাটাগরি তৈরি করা নেই।',
      titleEn: 'No categories exist yet.',
      fixBn: 'Owner Panel > Categories থেকে অন্তত ১টি ক্যাটাগরি যোগ করুন।',
      fixEn: 'Add at least one category in Owner Panel > Categories.',
    });
  }

  // Surface any captured auth / comment / permission / quota / runtime errors with targeted fixes
  const recent = getRecentAppIssues(4);
  for (const err of recent) {
    const lower = err.message.toLowerCase();
    if (lower.includes('operation-not-allowed')) {
      issues.push({
        severity: 'error',
        titleBn: 'সঠিক Firebase প্রজেক্টে (ai-studio-applet-webapp-61232) Email/Password চালু নেই।',
        titleEn: 'Email/Password sign-in is disabled in Firebase project ai-studio-applet-webapp-61232.',
        fixBn: 'ai-studio-applet-webapp-61232 → Authentication → Sign-in method → Email/Password → Enable করে Save করুন।',
        fixEn: 'Enable Email/Password under project ai-studio-applet-webapp-61232 → Authentication → Sign-in method.',
      });
    } else if (lower.includes('unauthorized-domain')) {
      issues.push({
        severity: 'error',
        titleBn: 'এই সাইটের ডোমেইন ai-studio-applet-webapp-61232 এর Authorized domains-এ যোগ করা হয়নি।',
        titleEn: 'Current domain is missing from Authorized domains in ai-studio-applet-webapp-61232.',
        fixBn: 'Authentication → Settings → Authorized domains-এ ডোমেইনটি যোগ করুন।',
        fixEn: 'Add this hostname under Authentication → Settings → Authorized domains.',
      });
    } else if (lower.includes('popup-blocked') || lower.includes('operation-not-supported-in-this-environment')) {
      issues.push({
        severity: 'warn',
        titleBn: 'মোবাইল/ব্রাউজার Google পপআপ ব্লক করেছে।',
        titleEn: 'Browser blocked the Google sign-in popup.',
        fixBn: 'Chrome বা Safari ব্রাউজারে সাইটটি খুলুন অথবা Email/Password সাইনআপ ব্যবহার করুন।',
        fixEn: 'Open in Chrome/Safari or use Email/Password sign-up.',
      });
    } else if (lower.includes('quota exceeded')) {
      issues.push({
        severity: 'error',
        titleBn: 'দৈনিক ডাটাবেস কোটা (Free daily limit) শেষ হয়েছে।',
        titleEn: 'Daily Firestore quota has been reached.',
        fixBn: 'পরের দিন রিসেট হবে (midnight Pacific), অথবা Firebase Console থেকে প্ল্যান আপগ্রেড করা যাবে।',
        fixEn: 'Quota resets at midnight Pacific time, or upgrade in Firebase Console.',
      });
    } else if (lower.includes('missing or insufficient permissions')) {
      issues.push({
        severity: 'error',
        titleBn: `ডাটাবেস পারমিশন এরর (${err.area}): ${err.message}`,
        titleEn: `Database permission error (${err.area}): ${err.message}`,
        fixBn: 'ইউজারের লগইন অবস্থা ও Firestore security rules চেক করুন।',
        fixEn: 'Check sign-in status and Firestore security rules.',
      });
    } else {
      issues.push({
        severity: 'error',
        titleBn: `${err.area.toUpperCase()} এরর: ${err.message}`,
        titleEn: `${err.area.toUpperCase()} error: ${err.message}`,
        fixBn: 'লিংক/ফর্ম বা ইন্টারনেট যাচাই করে পেজটি রিলোড করুন।',
        fixEn: 'Verify connection/form inputs and reload the page.',
      });
    }
  }

  return issues;
}

export function formatHealthReportReply(
  issues: SiteHealthIssue[],
  lang: 'bn' | 'en',
): string {
  if (issues.length === 0) {
    return lang === 'bn'
      ? '✅ দারুণ খবর ওনার! আমি পুরো X Rate ওয়েবসাইট A-to-Z স্ক্যান করেছি — কোনো ভাঙা গেম লিংক নেই, কোনো লগইন বা কমেন্ট এরর ধরা পড়েনি, এবং কোনো রানটাইম এরর নেই। সবকিছু একদম ঠিকঠাক চলছে!'
      : '✅ Great news, Owner! I ran an A-to-Z check across X Rate — zero broken links, zero login/comment errors, and zero runtime issues detected. Everything looks healthy!';
  }

  const header =
    lang === 'bn'
      ? `🔍 প্রাইভেট ওনার A-to-Z হেলথ রিপোর্ট (${issues.length}টি বিষয় পাওয়া গেছে):\n`
      : `🔍 Private Owner A-to-Z Health Report (${issues.length} item${issues.length === 1 ? '' : 's'} found):\n`;

  const lines = issues.map((issue, i) => {
    const icon = issue.severity === 'error' ? '🔴' : issue.severity === 'warn' ? '🟡' : 'ℹ️';
    return lang === 'bn'
      ? `${i + 1}. ${icon} ${issue.titleBn}\n   সমাধান: ${issue.fixBn}`
      : `${i + 1}. ${icon} ${issue.titleEn}\n   Fix: ${issue.fixEn}`;
  });

  const footer =
    lang === 'bn'
      ? '\n\n(এই রিপোর্ট শুধু আপনার ভেরিফায়েড ওনার জিমেইলের জন্য — সাধারণ ইউজাররা এটি দেখতে পারে না।)'
      : '\n\n(This diagnostic is visible strictly to verified Owner accounts.)';

  return `${header}${lines.join('\n')}${footer}`;
}

export function isHealthCheckQuery(text: string): boolean {
  const q = text.toLowerCase();
  return /(ভুল|সমস্যা|এরর|বাগ|চেক|স্ক্যান|ঠিক আছে|ঠিক কর|লগইন|লগিং|জিমেইল|জিমেল|একাউন্ট|অ্যাকাউন্ট|সাইনআপ|কমেন্ট|সাউন্ড|স্লো|লোডিং|ক্র্যাশ|হচ্ছে না|আসে না|আসেনা|পারছি না|খুলছে না|চলছে না|error|bug|issue|problem|broken|check site|health|audit|scan|diagnostic|fix|login|gmail|sign.?in|sign.?up|popup|not working|crash|slow|loading|stuck|blank|permission|quota|rate exceeded)/.test(
    q,
  );
}
