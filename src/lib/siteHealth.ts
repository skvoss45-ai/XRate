import type { CatalogItem, Category, SiteSettings } from '../types';

export interface SiteHealthIssue {
  severity: 'error' | 'warn' | 'info';
  titleBn: string;
  titleEn: string;
  fixBn: string;
  fixEn: string;
}

const runtimeErrors: string[] = [];

export function initRuntimeErrorTracker(): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { __xrErrTrackerInit?: boolean };
  if (win.__xrErrTrackerInit) return;
  win.__xrErrTrackerInit = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || 'Unknown script error';
    if (msg.includes('WebSocket') || msg.includes('HMR')) return;
    if (runtimeErrors.length < 10 && !runtimeErrors.includes(msg)) {
      runtimeErrors.push(msg.slice(0, 120));
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    const raw =
      event.reason instanceof Error
        ? event.reason.message
        : typeof event.reason === 'string'
        ? event.reason
        : 'Unhandled promise rejection';
    if (raw.includes('WebSocket') || raw.includes('HMR')) return;
    if (runtimeErrors.length < 10 && !runtimeErrors.includes(raw)) {
      runtimeErrors.push(raw.slice(0, 120));
    }
  });
}

export function scanSiteHealth(params: {
  items: CatalogItem[];
  allItemsForAdmin: CatalogItem[];
  categories: Category[];
  siteSettings: SiteSettings;
  isUsingStarterPreview: boolean;
}): SiteHealthIssue[] {
  const { items, allItemsForAdmin, categories, siteSettings, isUsingStarterPreview } = params;
  const pool = allItemsForAdmin.length > 0 ? allItemsForAdmin : items;
  const issues: SiteHealthIssue[] = [];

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

  if (runtimeErrors.length > 0) {
    issues.push({
      severity: 'error',
      titleBn: `${runtimeErrors.length}টি রানটাইম এরর ধরা পড়েছে: ${runtimeErrors[0]}`,
      titleEn: `${runtimeErrors.length} runtime error(s) detected: ${runtimeErrors[0]}`,
      fixBn: 'সাম্প্রতিক লিংক/ফর্ম চেক করুন বা পেজটি রিলোড দিয়ে যাচাই করুন।',
      fixEn: 'Check recent links/forms or reload the page to verify.',
    });
  }

  return issues;
}

export function formatHealthReportReply(
  issues: SiteHealthIssue[],
  lang: 'bn' | 'en',
): string {
  if (issues.length === 0) {
    return lang === 'bn'
      ? '✅ দারুণ খবর ওনার! আমি পুরো ওয়েবসাইট স্ক্যান করেছি — কোনো গেম লিংক ভাঙা নেই, কোনো ছবি মিসিং নেই এবং কোনো রানটাইম এরর পাওয়া যায়নি। সবকিছু ঠিকঠাক চলছে!'
      : '✅ Great news, Owner! I scanned the entire X Rate site — zero broken links, zero missing thumbnails, and zero runtime errors detected. Everything looks healthy!';
  }

  const header =
    lang === 'bn'
      ? `🔍 প্রাইভেট ওনার হেলথ রিপোর্ট (${issues.length}টি বিষয় পাওয়া গেছে):\n`
      : `🔍 Private Owner Health Report (${issues.length} item${issues.length === 1 ? '' : 's'} found):\n`;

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
  return /(ভুল|সমস্যা|এরর|বাগ|চেক|স্ক্যান|ঠিক আছে|ঠিক কর|error|bug|issue|problem|broken|check site|health|audit|scan|diagnostic|fix)/.test(
    q,
  );
}
