import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Ban,
  Bell,
  CheckCircle2,
  CircleOff,
  Clock,
  CloudRain,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Flag,
  Flower2,
  Gamepad2,
  Grid2x2,
  Heart,
  ImagePlus,
  LayoutDashboard,
  LayoutGrid,
  Leaf,
  Lock,
  Palette,
  Play,
  Plus,
  Save,
  Shield,
  ShieldOff,
  ShieldPlus,
  Snowflake,
  Sparkles,
  Star,
  SunMedium,
  ThumbsUp,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BackButton } from '../components/BackButton';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_FOUNDER_PROFILE,
  FULL_OWNER_PERMISSIONS,
} from '../lib/catalogDefaults';
import { playSuccess } from '../lib/sounds';
import {
  assignStaffRole,
  deleteCatalogItem,
  deleteCategory,
  deleteExpiredNotifications,
  deleteNotification,
  fetchAdminRoles,
  fetchAllNotifications,
  fetchAllReviews,
  fetchAuditLogs,
  fetchContactMessages,
  fetchDailyStats,
  fetchOverviewCounts,
  fetchReports,
  fetchUsersDirectory,
  getTodayDateKey,
  moderateReview,
  publishNotification,
  resolveReport,
  saveCatalogItem,
  saveCategory,
  saveSiteSettings,
  seedStarterMarketplace,
  toggleItemField,
  toggleUserSuspension,
} from '../lib/db';
import { getFriendlyErrorMessage, uploadCompressedImage } from '../lib/firebase';
import { ImageCropModal } from '../components/ImageCropModal';
import { OwnerPasscodeGate } from '../components/OwnerPasscodeGate';
import type { PublishedBannerData } from '../components/PublishAnimationBanner';
import {
  formatCompact,
  formatDateTime,
  formatTimeRemaining,
  formatTimestamp,
} from '../lib/utils';
import type {
  AdminPermissions,
  AdminRoleRecord,
  AuditLogRecord,
  CatalogItem,
  Category,
  ContactMessageRecord,
  DailyStatRecord,
  ItemType,
  NotificationRecord,
  PublishMethod,
  ReleaseStatus,
  ReportRecord,
  ReviewRecord,
  SeasonEffect,
  SiteSettings,
  SiteThemeStyle,
  UserPublic,
} from '../types';

const SEASON_PRESETS: {
  id: SeasonEffect;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  swatch: string;
  icon: 'off' | 'winter' | 'monsoon' | 'autumn' | 'spring' | 'summer';
}[] = [
  {
    id: 'none',
    labelBn: 'বন্ধ',
    labelEn: 'Off',
    descBn: 'স্বাভাবিক স্ক্রিন',
    descEn: 'Default clean look',
    swatch: 'linear-gradient(135deg, #e2e8f0 0%, #f8fafc 100%)',
    icon: 'off',
  },
  {
    id: 'winter',
    labelBn: 'শীতকাল',
    labelEn: 'Winter Snow',
    descBn: 'উপর থেকে বরফ পড়া',
    descEn: 'Soft falling snowflakes',
    swatch: 'linear-gradient(135deg, #0f172a 0%, #3b82f6 55%, #e0f2fe 100%)',
    icon: 'winter',
  },
  {
    id: 'monsoon',
    labelBn: 'বর্ষাকাল',
    labelEn: 'Monsoon Rain',
    descBn: 'হালকা বৃষ্টির ধারা',
    descEn: 'Gentle diagonal rain',
    swatch: 'linear-gradient(135deg, #0f172a 0%, #334155 50%, #38bdf8 100%)',
    icon: 'monsoon',
  },
  {
    id: 'autumn',
    labelBn: 'শরৎ / হেমন্ত',
    labelEn: 'Autumn Leaves',
    descBn: 'সোনালি ঝরা পাতা',
    descEn: 'Drifting amber leaves',
    swatch: 'linear-gradient(135deg, #7c2d12 0%, #d97706 55%, #fde68a 100%)',
    icon: 'autumn',
  },
  {
    id: 'spring',
    labelBn: 'বসন্তকাল',
    labelEn: 'Spring Blossoms',
    descBn: 'ফুলের পাপড়ি উড়া',
    descEn: 'Floating blossom petals',
    swatch: 'linear-gradient(135deg, #9d174d 0%, #f472b6 55%, #fce7f3 100%)',
    icon: 'spring',
  },
  {
    id: 'summer',
    labelBn: 'গ্রীষ্মকাল',
    labelEn: 'Summer Fireflies',
    descBn: 'উষ্ণ জোনাকির আলো',
    descEn: 'Glowing golden fireflies',
    swatch: 'linear-gradient(135deg, #064e3b 0%, #10b981 55%, #fef08a 100%)',
    icon: 'summer',
  },
];

const THEME_PRESETS: {
  id: SiteThemeStyle;
  labelBn: string;
  labelEn: string;
  primary: string;
  secondary: string;
  swatch: string;
}[] = [
  {
    id: 'rainbow',
    labelBn: 'রেনবো আভা',
    labelEn: 'Rainbow Aura',
    primary: '#7C3AED',
    secondary: '#EC4899',
    swatch: 'linear-gradient(135deg, #f9a8d4 0%, #c4b5fd 28%, #7dd3fc 56%, #6ee7b7 82%, #fde68a 100%)',
  },
  {
    id: 'purple_blue',
    labelBn: 'পার্পল ও নীল',
    labelEn: 'Purple & Blue',
    primary: '#6D28D9',
    secondary: '#2563EB',
    swatch: 'linear-gradient(135deg, #ddd6fe 0%, #93c5fd 100%)',
  },
  {
    id: 'ocean',
    labelBn: 'ওশান স্কাই',
    labelEn: 'Ocean Sky',
    primary: '#0284C7',
    secondary: '#06B6D4',
    swatch: 'linear-gradient(135deg, #a5f3fc 0%, #93c5fd 100%)',
  },
  {
    id: 'sunset',
    labelBn: 'সানসেট গ্লো',
    labelEn: 'Sunset Glow',
    primary: '#EA580C',
    secondary: '#E11D48',
    swatch: 'linear-gradient(135deg, #fed7aa 0%, #fda4af 100%)',
  },
  {
    id: 'emerald',
    labelBn: 'এমেরাল্ড মিন্ট',
    labelEn: 'Emerald Mint',
    primary: '#059669',
    secondary: '#0D9488',
    swatch: 'linear-gradient(135deg, #a7f3d0 0%, #99f6e4 100%)',
  },
  {
    id: 'classic',
    labelBn: 'ক্লাসিক হালকা',
    labelEn: 'Classic Light',
    primary: '#6D28D9',
    secondary: '#2563EB',
    swatch: 'linear-gradient(135deg, #f6f7fb 0%, #e5e8f0 100%)',
  },
];

function buildLastNDates(n: number): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    out.push(`${y}-${m}-${day}`);
  }
  return out;
}

type OwnerTab =
  | 'overview'
  | 'games'
  | 'customize'
  | 'categories'
  | 'users'
  | 'reviews'
  | 'notifications'
  | 'audit';

interface ItemFormState {
  id?: string;
  title: string;
  itemType: ItemType;
  publishMethod: PublishMethod;
  shortDescription: string;
  fullDescription: string;
  developerName: string;
  aiToolOrigin: string;
  categoryId: string;
  tagsText: string;
  supportedDevices: string[];
  thumbnailUrl: string;
  logoUrl: string;
  coverUrl: string;
  screenshotsText: string;
  launchUrl: string;
  downloadUrl: string;
  fileSizeLabel: string;
  versionLabel: string;
  releaseStatus: ReleaseStatus;
  published: boolean;
  featured: boolean;
  isRecommended: boolean;
  fallbackTheme: string;
  releaseDate: string;
}

const emptyItemForm = (itemType: ItemType, defaultCatId: string): ItemFormState => ({
  title: '',
  itemType,
  publishMethod: itemType === 'game' ? 'html5' : 'web_app',
  shortDescription: '',
  fullDescription: '',
  developerName: 'X Rate Originals',
  aiToolOrigin: 'Google AI Studio',
  categoryId: defaultCatId,
  tagsText: '',
  supportedDevices: ['Android', 'iPhone', 'Desktop'],
  thumbnailUrl: '',
  logoUrl: '',
  coverUrl: '',
  screenshotsText: '',
  launchUrl: '',
  downloadUrl: '',
  fileSizeLabel: '',
  versionLabel: '1.0',
  releaseStatus: 'live',
  published: true,
  featured: false,
  isRecommended: false,
  fallbackTheme: itemType === 'game' ? 'nova' : 'utility',
  releaseDate: new Date().toISOString().slice(0, 10),
});

export const OwnerPanelPage: React.FC<{ onPublished?: (data: PublishedBannerData) => void }> = ({ onPublished }) => {
  const {
    firebaseUser,
    isOwner,
    isStaff,
    hasPerm,
    actorInfo,
    openAuthPrompt,
    siteSettings,
    categories,
    allItemsForAdmin,
    items,
    activeCounts,
    refreshCatalog,
    showToast,
    isUsingStarterPreview,
    adminGateToken,
    setAdminGateToken,
    lang,
    route,
    navigate,
    openAiBot,
    refreshNotifications,
    setPreviewSeason,
    setPreviewSeasonSound,
  } = useApp();

  const [tab, setTab] = useState<OwnerTab>(() => {
    const validTabs: OwnerTab[] = ['overview', 'games', 'customize', 'categories', 'users', 'reviews', 'notifications', 'audit'];
    return route.section && validTabs.includes(route.section as OwnerTab) ? (route.section as OwnerTab) : 'overview';
  });
  useEffect(() => {
    const validTabs: OwnerTab[] = ['overview', 'games', 'customize', 'categories', 'users', 'reviews', 'notifications', 'audit'];
    if (route.section && validTabs.includes(route.section as OwnerTab)) {
      setTab(route.section as OwnerTab);
    }
  }, [route.section]);

  const [counts, setCounts] = useState({ usersCount: 0, favoritesCount: 0, ratingsCount: 0 });
  const [dailyStats, setDailyStats] = useState<DailyStatRecord[]>([]);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'today' | '7d' | '30d' | 'all'>('7d');
  const [usersList, setUsersList] = useState<UserPublic[]>([]);
  const [adminRolesList, setAdminRolesList] = useState<AdminRoleRecord[]>([]);
  const [confirmRevokeUid, setConfirmRevokeUid] = useState<string | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [reviewsList, setReviewsList] = useState<ReviewRecord[]>([]);
  const [reportsList, setReportsList] = useState<ReportRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [busy, setBusy] = useState(false);

  // Item Editor
  const [editingItem, setEditingItem] = useState<ItemFormState | null>(null);
  const [newScreenshotUrl, setNewScreenshotUrl] = useState('');

  // Customization draft
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(siteSettings);
  useEffect(() => {
    setSettingsDraft(siteSettings);
  }, [siteSettings]);

  const founderDraft = settingsDraft.founderProfile || DEFAULT_FOUNDER_PROFILE;
  const updateFounderDraft = (patch: Partial<typeof DEFAULT_FOUNDER_PROFILE>) => {
    setSettingsDraft((prev) => ({
      ...prev,
      founderProfile: {
        ...(prev.founderProfile || DEFAULT_FOUNDER_PROFILE),
        ...patch,
      },
    }));
  };

  // Restore saved theme & seasonal atmosphere if owner changed preview without saving
  useEffect(() => {
    if (tab !== 'customize') {
      document.documentElement.dataset.xrTheme = siteSettings.themeStyle || 'rainbow';
      document.documentElement.style.setProperty('--xr-primary', siteSettings.primaryColor);
      document.documentElement.style.setProperty('--xr-secondary', siteSettings.secondaryColor);
      setPreviewSeason(null);
      setPreviewSeasonSound(null);
    }
  }, [tab, siteSettings, setPreviewSeason, setPreviewSeasonSound]);

  useEffect(() => {
    return () => {
      setPreviewSeason(null);
      setPreviewSeasonSound(null);
    };
  }, [setPreviewSeason, setPreviewSeasonSound]);

  // Category Editor
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'game' | 'app' | 'both'>('game');
  const [catDesc, setCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  // Notices manager state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifType, setNotifType] = useState<NotificationRecord['type']>('system');
  const [notifExpiryPreset, setNotifExpiryPreset] = useState<'never' | '1h' | '6h' | '24h' | '3d' | '7d' | 'custom'>('24h');
  const [notifCustomExpiry, setNotifCustomExpiry] = useState('');
  const [allNotices, setAllNotices] = useState<NotificationRecord[]>([]);
  const [confirmDeleteNotifId, setConfirmDeleteNotifId] = useState<string | null>(null);
  const [notifClockMs, setNotifClockMs] = useState<number>(() => Date.now());

  // Role modal
  const [roleTarget, setRoleTarget] = useState<UserPublic | null>(null);
  const [roleValue, setRoleValue] = useState<'user' | 'moderator' | 'admin' | 'owner'>('admin');
  const [roleEmail, setRoleEmail] = useState('');
  const [rolePerms, setRolePerms] = useState<AdminPermissions>(DEFAULT_ADMIN_PERMISSIONS);

  // Interactive image cropper state
  const [cropRequest, setCropRequest] = useState<{
    file: File;
    aspect: number;
    outputWidth: number;
    outputHeight: number;
    maxBytes: number;
    title: string;
    folder: string;
    onApply: (url: string) => void;
  } | null>(null);

  const openImageCropper = (
    file: File | undefined,
    preset: 'logo' | 'thumbnail' | 'cover' | 'avatar' | 'screenshot',
    onApply: (url: string) => void,
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(lang === 'bn' ? 'দয়া করে একটি সঠিক ছবি (JPG, PNG, WebP) বেছে নাও।' : 'Please pick a valid image file.', 'error');
      return;
    }
    const configs = {
      logo: {
        aspect: 1,
        outputWidth: 256,
        outputHeight: 256,
        maxBytes: 42_000,
        title: lang === 'bn' ? 'গেমের লোগো ক্রপ করো (১:১)' : 'Crop Game Logo (1:1)',
        folder: 'games/logos',
      },
      thumbnail: {
        aspect: 4 / 3,
        outputWidth: 480,
        outputHeight: 360,
        maxBytes: 70_000,
        title: lang === 'bn' ? 'থাম্বনেইল ছবি ক্রপ করো (৪:৩)' : 'Crop Thumbnail (4:3)',
        folder: 'games/thumbnails',
      },
      cover: {
        aspect: 16 / 9,
        outputWidth: 800,
        outputHeight: 450,
        maxBytes: 95_000,
        title: lang === 'bn' ? 'কভার ব্যানার ক্রপ করো (১৬:৯)' : 'Crop Cover Banner (16:9)',
        folder: 'games/covers',
      },
      avatar: {
        aspect: 1,
        outputWidth: 256,
        outputHeight: 256,
        maxBytes: 42_000,
        title: lang === 'bn' ? 'প্রোফাইল ছবি ক্রপ করো (১:১)' : 'Crop Profile Photo (1:1)',
        folder: 'branding',
      },
      screenshot: {
        aspect: 16 / 9,
        outputWidth: 720,
        outputHeight: 405,
        maxBytes: 65_000,
        title: lang === 'bn' ? 'স্ক্রিনশট ক্রপ করো (১৬:৯)' : 'Crop Screenshot (16:9)',
        folder: 'games/screenshots',
      },
    } as const;
    const cfg = configs[preset];
    setCropRequest({ file, ...cfg, onApply });
  };

  const managedItems = allItemsForAdmin.length > 0 ? allItemsForAdmin : isUsingStarterPreview ? [] : items;
  const gamesList = useMemo(() => managedItems.filter((i) => i.itemType === 'game'), [managedItems]);

  useEffect(() => {
    if (!isStaff) return;
    void fetchOverviewCounts().then(setCounts);
    void fetchDailyStats(30).then(setDailyStats);
    if (tab === 'users' && (isOwner || hasPerm('manageUsers'))) {
      void fetchUsersDirectory().then(setUsersList).catch(() => {});
      void fetchAdminRoles().then(setAdminRolesList).catch(() => {});
      void fetchContactMessages().then(setMessages).catch(() => {});
    }
    if (tab === 'reviews' && hasPerm('manageReviews')) {
      void fetchAllReviews().then(setReviewsList).catch(() => {});
      void fetchReports().then(setReportsList).catch(() => {});
    }
    if (tab === 'notifications' && (isOwner || hasPerm('customizeSite') || hasPerm('manageGames'))) {
      setNotifClockMs(Date.now());
      void fetchAllNotifications().then(setAllNotices).catch(() => {});
    }
    if (tab === 'audit' && hasPerm('viewAuditLogs')) {
      void fetchAuditLogs().then(setAuditLogs).catch(() => {});
    }
  }, [tab, isStaff, isOwner, hasPerm]);

  useEffect(() => {
    if (tab !== 'notifications') return;
    const timer = window.setInterval(() => setNotifClockMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [tab]);

  // Server-verified passcode gate required before showing Owner Panel controls
  if (!adminGateToken) {
    return (
      <OwnerPasscodeGate
        onUnlocked={(token) => {
          setAdminGateToken(token);
          showToast(
            lang === 'bn' ? 'Owner Panel আনলক হয়েছে।' : 'Owner Panel unlocked.',
            'success',
          );
        }}
      />
    );
  }

  if (!firebaseUser) {
    return (
      <div className="max-w-md mx-auto my-12 rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-8 text-center shadow-lg space-y-4">
        <Shield className="mx-auto h-10 w-10 text-[var(--xr-primary)]" />
        <h1 className="font-display text-xl font-extrabold">X Rate Owner Panel</h1>
        <p className="text-sm text-[#525B72] dark:text-slate-400 leading-relaxed">
          {lang === 'bn'
            ? 'ডাটাবেস ও গেম ম্যানেজমেন্টের জন্য অনুমোদিত ওনার বা অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।'
            : 'Sign in with an authorized Owner, Administrator, or Moderator account to manage live data.'}
        </p>
        <button
          type="button"
          onClick={openAuthPrompt}
          className="xr-btn-press inline-flex items-center justify-center rounded-2xl xr-gradient px-6 py-2.5 text-sm font-bold text-white shadow-md"
        >
          {lang === 'bn' ? 'লগইন করুন' : 'Sign In'}
        </button>
      </div>
    );
  }

  if (!isStaff || !actorInfo) {
    return (
      <div className="max-w-md mx-auto my-12 rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-8 text-center">
        <Shield className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="mt-4 font-display text-xl font-bold">Access Restricted</h1>
        <p className="mt-2 text-sm text-[#525B72] dark:text-slate-400">
          Your account does not have administrative permissions for the X Rate Owner Panel.
        </p>
      </div>
    );
  }

  const totalPlays = managedItems.reduce((sum, i) => sum + i.totalPlays, 0);
  const totalLikesAll = managedItems.reduce((sum, i) => sum + i.likesCount, 0);
  const totalFavsAll = managedItems.reduce((sum, i) => sum + i.favoritesCount, 0);
  const totalActive = Object.values(activeCounts).reduce((sum, n) => sum + n, 0);

  const statsMap = new Map(dailyStats.map((d) => [d.dateKey, d]));
  const todayKey = getTodayDateKey();
  const last7Keys = buildLastNDates(7);
  const last30Keys = buildLastNDates(30);

  const sumKeys = (keys: string[]) =>
    keys.reduce(
      (acc, k) => {
        const row = statsMap.get(k);
        return {
          views: acc.views + (row?.views ?? 0),
          plays: acc.plays + (row?.plays ?? 0),
          likes: acc.likes + (row?.likes ?? 0),
          favorites: acc.favorites + (row?.favorites ?? 0),
        };
      },
      { views: 0, plays: 0, likes: 0, favorites: 0 },
    );

  const periodTotals =
    analyticsPeriod === 'today'
      ? sumKeys([todayKey])
      : analyticsPeriod === '7d'
      ? sumKeys(last7Keys)
      : analyticsPeriod === '30d'
      ? sumKeys(last30Keys)
      : {
          views: dailyStats.reduce((s, r) => s + r.views, 0),
          plays: totalPlays,
          likes: totalLikesAll,
          favorites: Math.max(totalFavsAll, counts.favoritesCount),
        };

  const dailyChartData = last7Keys.map((dk) => {
    const row = statsMap.get(dk);
    return {
      day: dk.slice(5),
      views: row?.views ?? 0,
      plays: row?.plays ?? 0,
      likes: row?.likes ?? 0,
      favorites: row?.favorites ?? 0,
    };
  });

  const topLikedItems = [...managedItems].sort((a, b) => b.likesCount - a.likesCount).slice(0, 5);
  const topFavoritedItems = [...managedItems].sort((a, b) => b.favoritesCount - a.favoritesCount).slice(0, 5);

  const chartData = [...managedItems]
    .sort((a, b) => b.totalPlays - a.totalPlays)
    .slice(0, 6)
    .map((i) => ({ name: i.title.slice(0, 14), plays: i.totalPlays, likes: i.likesCount }));

  const handleSeedMarketplace = async () => {
    setBusy(true);
    try {
      const res = await seedStarterMarketplace(actorInfo);
      await refreshCatalog();
      showToast(`Published ${res.categoriesSeeded} categories and ${res.itemsSeeded} starter listings.`, 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Seed failed.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMultiScreenshotUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !editingItem) return;
    setBusy(true);
    const added: string[] = [];
    try {
      const folder = 'games/screenshots';
      for (const file of Array.from(files).slice(0, 6)) {
        const url = await uploadCompressedImage(file, folder, { maxWidth: 720, maxBytes: 58_000 });
        added.push(url);
      }
      if (added.length > 0) {
        setEditingItem((prev) => {
          if (!prev) return prev;
          const existing = prev.screenshotsText.split('\n').map((s) => s.trim()).filter(Boolean);
          return { ...prev, screenshotsText: [...existing, ...added].slice(0, 12).join('\n') };
        });
        showToast(
          lang === 'bn'
            ? `${added.length}টি স্ক্রিনশট যোগ হয়েছে!`
            : `Uploaded ${added.length} screenshot${added.length === 1 ? '' : 's'}!`,
          'success',
        );
      }
    } catch (error) {
      showToast(
        getFriendlyErrorMessage(
          error,
          'Could not upload screenshot(s). You can also paste direct HTTPS image URLs below.',
        ),
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisableMaintenanceNow = async () => {
    setBusy(true);
    try {
      const next = { ...siteSettings, maintenanceMode: false };
      await saveSiteSettings(next, actorInfo);
      setSettingsDraft(next);
      await refreshCatalog();
      showToast(
        lang === 'bn' ? 'মেইনটেন্যান্স মোড বন্ধ করা হয়েছে — সাইট এখন সবার জন্য লাইভ!' : 'Maintenance Mode disabled — site is now live!',
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not update maintenance mode.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setBusy(true);
    try {
      const cat = categories.find((c) => c.id === editingItem.categoryId) || categories[0];
      const savedId = await saveCatalogItem(
        {
          id: editingItem.id,
          title: editingItem.title,
          itemType: editingItem.itemType,
          publishMethod: editingItem.publishMethod,
          shortDescription: editingItem.shortDescription,
          fullDescription: editingItem.fullDescription,
          developerName: editingItem.developerName,
          developerId: actorInfo.uid,
          aiToolOrigin: editingItem.aiToolOrigin,
          categoryId: cat.id,
          categoryName: cat.name,
          tags: editingItem.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
          supportedDevices: editingItem.supportedDevices,
          thumbnailUrl: editingItem.thumbnailUrl,
          logoUrl: editingItem.logoUrl || editingItem.thumbnailUrl,
          coverUrl: editingItem.coverUrl || editingItem.thumbnailUrl,
          screenshots: editingItem.screenshotsText.split('\n').map((u) => u.trim()).filter(Boolean),
          launchUrl: editingItem.launchUrl,
          downloadUrl: editingItem.downloadUrl,
          fileSizeLabel: editingItem.fileSizeLabel,
          versionLabel: editingItem.versionLabel,
          releaseStatus: editingItem.releaseStatus,
          published: editingItem.published,
          featured: editingItem.featured,
          isRecommended: editingItem.isRecommended,
          fallbackTheme: editingItem.fallbackTheme,
          releaseDate: editingItem.releaseDate,
        },
        actorInfo,
      );
      const savedTitle = editingItem.title;
      const savedType = editingItem.itemType;
      const savedThumb = editingItem.thumbnailUrl;
      const savedTheme = editingItem.fallbackTheme;
      setEditingItem(null);
      await refreshCatalog();
      if (onPublished) {
        onPublished({
          id: savedId,
          title: savedTitle,
          itemType: savedType,
          thumbnailUrl: savedThumb,
          categoryName: cat.name,
          fallbackTheme: savedTheme,
        });
      }
      playSuccess();
      showToast('Listing saved successfully.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not save listing.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setBusy(true);
    try {
      await saveCategory(
        {
          id: editingCatId || undefined,
          name: catName,
          type: catType,
          description: catDesc,
          iconName: 'Gamepad2',
          order: editingCatId ? (categories.find((c) => c.id === editingCatId)?.order ?? 1) : categories.length + 1,
        },
        actorInfo,
      );
      setCatName('');
      setCatDesc('');
      setEditingCatId(null);
      await refreshCatalog();
      showToast('Category saved.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not save category.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveCategory = async (cat: Category, dir: -1 | 1) => {
    const idx = categories.findIndex((c) => c.id === cat.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= categories.length) return;
    const other = categories[swapIdx];
    try {
      await Promise.all([
        saveCategory({ id: cat.id, name: cat.name, type: cat.type, description: cat.description, iconName: cat.iconName, order: other.order }, actorInfo),
        saveCategory({ id: other.id, name: other.name, type: other.type, description: other.description, iconName: other.iconName, order: cat.order }, actorInfo),
      ]);
      await refreshCatalog();
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not reorder category.'), 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveSiteSettings(settingsDraft, actorInfo);
      setPreviewSeason(null);
      setPreviewSeasonSound(null);
      await refreshCatalog({ background: true });
      showToast(
        lang === 'bn' ? 'কাস্টমাইজেশন ও ঋতু ইফেক্ট সেভ হয়েছে!' : 'Website customization saved.',
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not save settings.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const computeExpiryMs = (): number | undefined => {
    const now = Date.now();
    switch (notifExpiryPreset) {
      case '1h':
        return now + 60 * 60 * 1000;
      case '6h':
        return now + 6 * 60 * 60 * 1000;
      case '24h':
        return now + 24 * 60 * 60 * 1000;
      case '3d':
        return now + 3 * 24 * 60 * 60 * 1000;
      case '7d':
        return now + 7 * 24 * 60 * 60 * 1000;
      case 'custom': {
        if (!notifCustomExpiry) return undefined;
        const parsed = Date.parse(notifCustomExpiry);
        return Number.isFinite(parsed) && parsed > now ? parsed : -1;
      }
      case 'never':
      default:
        return undefined;
    }
  };

  const handleSendNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    const expiresAtMs = computeExpiryMs();
    if (expiresAtMs === -1) {
      showToast(
        lang === 'bn'
          ? 'কাস্টম সময় অবশ্যই বর্তমান সময়ের পরের হতে হবে।'
          : 'Custom expiry time must be in the future.',
        'error',
      );
      return;
    }
    setBusy(true);
    try {
      await publishNotification(
        {
          title: notifTitle,
          message: notifMsg,
          type: notifType,
          expiresAtMs,
        },
        actorInfo,
      );
      setNotifTitle('');
      setNotifMsg('');
      setNotifCustomExpiry('');
      setNotifClockMs(Date.now());
      const [freshAll] = await Promise.all([
        fetchAllNotifications().catch(() => allNotices),
        refreshNotifications(),
      ]);
      setAllNotices(freshAll);
      playSuccess();
      showToast(
        lang === 'bn'
          ? expiresAtMs
            ? 'নোটিশ পাঠানো হয়েছে! নির্ধারিত সময় শেষ হলে এটি অটোমেটিক সরে যাবে।'
            : 'নোটিশ সফলভাবে সবার কাছে পাঠানো হয়েছে!'
          : 'Notice published to all users!',
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not send notice.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNotif = async (n: NotificationRecord) => {
    setBusy(true);
    try {
      await deleteNotification(n.id, n.title, actorInfo);
      setConfirmDeleteNotifId(null);
      setAllNotices((prev) => prev.filter((item) => item.id !== n.id));
      await refreshNotifications();
      showToast(lang === 'bn' ? 'নোটিশ ডিলিট করা হয়েছে!' : 'Notice deleted.', 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not delete notice.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClearExpiredNotifs = async (expiredIds: string[]) => {
    if (expiredIds.length === 0) return;
    setBusy(true);
    try {
      const removed = await deleteExpiredNotifications(expiredIds, actorInfo);
      setAllNotices((prev) => prev.filter((item) => !expiredIds.includes(item.id)));
      await refreshNotifications();
      showToast(
        lang === 'bn'
          ? `${removed}টি মেয়াদ শেষ হওয়া নোটিশ মুছে ফেলা হয়েছে!`
          : `Removed ${removed} expired notice(s).`,
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not clear expired notices.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTarget) return;
    setBusy(true);
    try {
      await assignStaffRole(
        {
          uid: roleTarget.uid,
          email: roleEmail,
          role: roleValue,
          permissions: roleValue === 'owner' ? FULL_OWNER_PERMISSIONS : rolePerms,
        },
        actorInfo,
      );
      setRoleTarget(null);
      const [freshUsers, freshRoles] = await Promise.all([
        fetchUsersDirectory(),
        fetchAdminRoles().catch(() => adminRolesList),
      ]);
      setUsersList(freshUsers);
      setAdminRolesList(freshRoles);
      showToast(
        lang === 'bn'
          ? roleValue === 'user'
            ? 'এডমিন পাওয়ার কেড়ে নেওয়া হয়েছে — এখন সাধারণ ইউজার।'
            : `${roleTarget.displayName}-এর রোল আপডেট হয়েছে!`
          : 'Role permissions updated.',
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not update role.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAdmin = async (target: UserPublic, emailRef: string) => {
    setBusy(true);
    try {
      await assignStaffRole(
        {
          uid: target.uid,
          email: emailRef,
          role: 'user',
          permissions: DEFAULT_ADMIN_PERMISSIONS,
        },
        actorInfo,
      );
      setConfirmRevokeUid(null);
      const [freshUsers, freshRoles] = await Promise.all([
        fetchUsersDirectory(),
        fetchAdminRoles().catch(() => adminRolesList),
      ]);
      setUsersList(freshUsers);
      setAdminRolesList(freshRoles);
      showToast(
        lang === 'bn'
          ? `${target.displayName}-এর কাছ থেকে এডমিন ক্ষমতা কেড়ে নেওয়া হয়েছে!`
          : `Admin role removed from ${target.displayName}.`,
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not remove admin role.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBlockUser = async (u: UserPublic) => {
    setBusy(true);
    try {
      await toggleUserSuspension(u.uid, !u.suspended, u.username, actorInfo);
      const freshUsers = await fetchUsersDirectory();
      setUsersList(freshUsers);
      showToast(
        lang === 'bn'
          ? !u.suspended
            ? `${u.displayName}-কে ব্লক করা হয়েছে।`
            : `${u.displayName}-কে আনব্লক করা হয়েছে!`
          : !u.suspended
          ? `${u.displayName} blocked.`
          : `${u.displayName} unblocked.`,
        'success',
      );
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'Could not update user status.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }>; allowed: boolean }[] = [
    { id: 'overview', label: lang === 'bn' ? 'ওভারভিউ' : 'Overview', icon: LayoutDashboard, allowed: true },
    { id: 'games', label: lang === 'bn' ? 'গেমস' : 'Games', icon: Gamepad2, allowed: hasPerm('manageGames') },
    { id: 'customize', label: lang === 'bn' ? 'ডিজাইন' : 'Customize', icon: Palette, allowed: hasPerm('customizeSite') },
    { id: 'categories', label: lang === 'bn' ? 'ক্যাটাগরি' : 'Categories', icon: Grid2x2, allowed: hasPerm('manageCategories') },
    { id: 'users', label: lang === 'bn' ? 'এডমিন ও ইউজার' : 'Admins & Users', icon: Users, allowed: hasPerm('manageUsers') || isOwner },
    { id: 'reviews', label: lang === 'bn' ? 'রিভিউ ও রিপোর্ট' : 'Reviews & Reports', icon: Flag, allowed: hasPerm('manageReviews') },
    { id: 'notifications', label: lang === 'bn' ? 'নোটিশ' : 'Notices', icon: Bell, allowed: hasPerm('customizeSite') || hasPerm('manageGames') || isOwner },
    { id: 'audit', label: lang === 'bn' ? 'লগ' : 'Activity Logs', icon: Activity, allowed: hasPerm('viewAuditLogs') || isOwner },
  ];

  const renderItemTable = (list: CatalogItem[], type: ItemType) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">{type === 'game' ? 'Game Management' : 'Application Management'}</h2>
        <button
          type="button"
          onClick={() => setEditingItem(emptyItemForm(type, categories[0]?.id || 'action'))}
          className="inline-flex items-center gap-1.5 rounded-xl xr-gradient px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add {type === 'game' ? 'Game' : 'App'}
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="border-b border-[#E5E8F0] dark:border-[#232A40] text-xs text-[#64748B]">
            <tr>
              <th className="px-4 py-3 font-semibold">Title</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Method</th>
              <th className="px-4 py-3 font-semibold text-right">Plays</th>
              <th className="px-4 py-3 font-semibold text-right">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
            {list.map((it) => (
              <tr key={it.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#182035]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <SafeImage src={it.thumbnailUrl} alt={it.title} fallbackTheme={it.fallbackTheme} className="h-10 w-12 rounded-lg shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#101323] dark:text-white truncate">{it.title}</p>
                      <p className="text-xs text-[#64748B] truncate">{it.developerName}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-[#525B72] dark:text-slate-300">{it.categoryName}</td>
                <td className="px-4 py-3 text-xs text-[#525B72] dark:text-slate-300 uppercase">{it.publishMethod}</td>
                <td className="px-4 py-3 text-right font-mono-num text-xs">{formatCompact(it.totalPlays)}</td>
                <td className="px-4 py-3 text-right text-xs">
                  {it.published ? 'Published' : 'Draft'}{it.featured ? ' · Featured' : ''}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => void toggleItemField(it.id, 'featured', !it.featured, it.title, actorInfo).then(() => refreshCatalog({ background: true }))}
                      className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 ${it.featured ? 'text-amber-500' : 'text-slate-400'}`}
                      title="Toggle featured"
                    >
                      <Star className={`h-4 w-4 ${it.featured ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleItemField(it.id, 'published', !it.published, it.title, actorInfo).then(() => refreshCatalog({ background: true }))}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title={it.published ? 'Unpublish' : 'Publish'}
                    >
                      {it.published ? <Eye className="h-4 w-4 text-emerald-500" /> : <EyeOff className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingItem({
                          id: it.id,
                          title: it.title,
                          itemType: it.itemType,
                          publishMethod: it.publishMethod,
                          shortDescription: it.shortDescription,
                          fullDescription: it.fullDescription,
                          developerName: it.developerName,
                          aiToolOrigin: it.aiToolOrigin,
                          categoryId: it.categoryId,
                          tagsText: it.tags.join(', '),
                          supportedDevices: it.supportedDevices,
                          thumbnailUrl: it.thumbnailUrl,
                          logoUrl: it.logoUrl,
                          coverUrl: it.coverUrl,
                          screenshotsText: it.screenshots.join('\n'),
                          launchUrl: it.launchUrl,
                          downloadUrl: it.downloadUrl,
                          fileSizeLabel: it.fileSizeLabel,
                          versionLabel: it.versionLabel,
                          releaseStatus: it.releaseStatus,
                          published: it.published,
                          featured: it.featured,
                          isRecommended: it.isRecommended,
                          fallbackTheme: it.fallbackTheme,
                          releaseDate: it.releaseDate,
                        })
                      }
                      className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                      title="Edit"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteCatalogItem(it.id, it.title, actorInfo)
                          .then(() => {
                            showToast(`Deleted ${it.title}.`, 'info');
                            return refreshCatalog();
                          })
                          .catch((err) => showToast(getFriendlyErrorMessage(err), 'error'))
                      }
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#64748B]">
                  No {type === 'game' ? 'games' : 'applications'} published yet. Click &ldquo;Add {type === 'game' ? 'Game' : 'App'}&rdquo; or seed the starter catalog from Overview.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <BackButton label={lang === 'bn' ? 'ফিরে যাও' : 'Back'} />
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="text-xs font-semibold text-[#64748B] hover:text-[var(--xr-primary)] px-2 py-1"
            >
              {lang === 'bn' ? 'হোম পেজ' : 'Home'}
            </button>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101323] dark:text-white">
            X Rate Owner Panel
          </h1>
          <p className="text-sm text-[#525B72] dark:text-slate-400">
            Signed in as {actorInfo.email} · Role: <strong className="uppercase">{actorInfo.role}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSeedMarketplace()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D8DCE6] dark:border-[#2F3957] bg-white dark:bg-[#121726] px-3.5 py-2 text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#1A2136] disabled:opacity-50"
            >
              <Database className="h-4 w-4 text-[var(--xr-primary)]" />
              {isUsingStarterPreview ? 'Publish Starter Catalog to DB' : 'Sync Starter Catalog'}
            </button>
          )}
          {isOwner && (
            <button
              type="button"
              onClick={() =>
                openAiBot(
                  lang === 'bn'
                    ? 'ওয়েবসাইটে কোনো ভুল বা সমস্যা আছে কিনা চেক করো।'
                    : 'Check if there are any errors or issues on the website.',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/35 px-3.5 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/55"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'AI চেক' : 'AI Check'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAdminGateToken(null);
              showToast(lang === 'bn' ? 'প্যানেল লক করা হয়েছে।' : 'Owner Panel locked.', 'info');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2 text-xs font-bold text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/50"
          >
            <Lock className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'লক করুন' : 'Lock'}
          </button>
        </div>
      </div>

      {/* Scrollable Tabs for Mobile & Desktop */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-[#E5E8F0] dark:border-[#232A40]">
        {tabs.filter((t) => t.allowed).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[var(--xr-primary)] text-[var(--xr-primary)]'
                  : 'border-transparent text-[#525B72] dark:text-slate-400 hover:text-[#101323] dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* 1-Click Owner Quick Fixes for active issues */}
          {(siteSettings.maintenanceMode || isUsingStarterPreview) && (
            <div className="space-y-3">
              {siteSettings.maintenanceMode && (
                <div className="rounded-2xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-extrabold text-red-800 dark:text-red-200">
                      {lang === 'bn' ? '🔴 মেইনটেন্যান্স মোড চালু আছে!' : '🔴 Maintenance Mode is currently ON!'}
                    </p>
                    <p className="text-xs text-red-700/90 dark:text-red-300 mt-0.5">
                      {lang === 'bn'
                        ? 'সাধারণ ইউজাররা সাইট দেখতে পাচ্ছে না। নিচের বাটনে চাপলেই সাথে সাথে লাইভ হয়ে যাবে।'
                        : 'Regular visitors cannot view the site until you turn this off.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDisableMaintenanceNow()}
                    className="rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    {lang === 'bn' ? 'এখনই বন্ধ করুন' : 'Turn Off Now'}
                  </button>
                </div>
              )}

              {isUsingStarterPreview && isOwner && (
                <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-extrabold text-amber-900 dark:text-amber-200">
                      {lang === 'bn' ? '🟡 স্টার্টার গেমগুলো এখনো ডাটাবেসে পাবলিশ হয়নি' : '🟡 Starter games are not published to Firestore yet'}
                    </p>
                    <p className="text-xs text-amber-800/90 dark:text-amber-300 mt-0.5">
                      {lang === 'bn'
                        ? 'এখনই সব ফিক্সড গেম লিংক ও থাম্বনেইলসহ ডাটাবেসে সেভ করতে বাটনে চাপুন।'
                        : 'Click once to publish all fixed starter games, thumbnails, and links into Firestore.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSeedMarketplace()}
                    className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    {lang === 'bn' ? 'ডাটাবেসে পাবলিশ করুন' : 'Publish Starter Games to DB'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Organized Quick Control Center (mobile-friendly 2/4 col grid) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: lang === 'bn' ? 'নতুন গেম যোগ' : 'Add Game',
                icon: Gamepad2,
                color: 'from-[#6D28D9] to-[#2563EB]',
                onClick: () => {
                  setTab('games');
                  setEditingItem(emptyItemForm('game', categories[0]?.id || 'action'));
                },
                show: hasPerm('manageGames'),
              },
              {
                label: lang === 'bn' ? 'সাইট ডিজাইন ও রঙ' : 'Site Customize',
                icon: Palette,
                color: 'from-[#7C3AED] to-[#EC4899]',
                onClick: () => setTab('customize'),
                show: hasPerm('customizeSite'),
              },
              {
                label: lang === 'bn' ? 'ক্যাটাগরি' : 'Categories',
                icon: Grid2x2,
                color: 'from-[#059669] to-[#10B981]',
                onClick: () => setTab('categories'),
                show: hasPerm('manageCategories'),
              },
              {
                label: lang === 'bn' ? 'ইউজার ও রোল' : 'Users & Roles',
                icon: Users,
                color: 'from-[#0F172A] to-[#334155]',
                onClick: () => setTab('users'),
                show: hasPerm('manageUsers') || isOwner,
              },
              {
                label: lang === 'bn' ? 'রিভিউ ও রিপোর্ট' : 'Reviews & Reports',
                icon: Flag,
                color: 'from-[#D97706] to-[#F59E0B]',
                onClick: () => setTab('reviews'),
                show: hasPerm('manageReviews'),
              },
              {
                label: lang === 'bn' ? 'ঘোষণা পাঠান' : 'Announcements',
                icon: Bell,
                color: 'from-[#4F46E5] to-[#06B6D4]',
                onClick: () => setTab('notifications'),
                show: hasPerm('customizeSite') || hasPerm('manageGames'),
              },
              {
                label: lang === 'bn' ? 'অ্যাক্টিভিটি লগ' : 'Activity Logs',
                icon: Activity,
                color: 'from-[#475569] to-[#64748B]',
                onClick: () => setTab('audit'),
                show: hasPerm('viewAuditLogs') || isOwner,
              },
            ]
              .filter((card) => card.show)
              .map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.label}
                    type="button"
                    onClick={card.onClick}
                    className="xr-btn-press rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-4 text-left hover:border-[var(--xr-primary)] hover:shadow-sm transition flex flex-col gap-2.5"
                  >
                    <span
                      className={`h-10 w-10 rounded-xl bg-gradient-to-br ${card.color} text-white inline-flex items-center justify-center shadow-xs`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-xs sm:text-sm font-bold text-[#101323] dark:text-white leading-tight">
                      {card.label}
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Real Views / Plays / Likes / Favorites Analytics (Today / 7d / 30d / All-Time) */}
          <div className="rounded-2xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#101323] dark:text-white">
                  {lang === 'bn' ? 'রিয়েল ভিউ, প্লে, লাইক ও ফেভারিট হিসাব' : 'Real Views, Plays, Likes & Favorites'}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {lang === 'bn'
                    ? 'কোনো ফেক সংখ্যা নেই — সব তথ্য সরাসরি ডাটাবেস থেকে নেওয়া।'
                    : 'Zero fake numbers — calculated strictly from live database activity.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'today', label: lang === 'bn' ? 'আজ' : 'Today' },
                  { id: '7d', label: lang === 'bn' ? 'এই সপ্তাহ (৭ দিন)' : '7 Days' },
                  { id: '30d', label: lang === 'bn' ? 'এই মাস (৩০ দিন)' : '30 Days' },
                  { id: 'all', label: lang === 'bn' ? 'সব সময়' : 'All Time' },
                ] as const).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAnalyticsPeriod(p.id)}
                    className={`xr-btn-press rounded-full px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                      analyticsPeriod === p.id
                        ? 'xr-gradient text-white shadow-xs'
                        : 'bg-[#F1F5F9] dark:bg-[#1A2136] text-[#475569] dark:text-slate-300 hover:bg-[#E2E8F0]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: lang === 'bn' ? 'ভিজিটর ভিউ' : 'Views', value: formatCompact(periodTotals.views), icon: Eye, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/35' },
                { label: lang === 'bn' ? 'গেম খেলা (প্লে)' : 'Plays', value: formatCompact(periodTotals.plays), icon: Play, color: 'text-[#7C3AED] dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-950/35' },
                { label: lang === 'bn' ? 'নতুন লাইক' : 'Likes', value: formatCompact(periodTotals.likes), icon: ThumbsUp, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/35' },
                { label: lang === 'bn' ? 'ফেভারিট সেভ' : 'Favorites', value: formatCompact(periodTotals.favorites), icon: Heart, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/35' },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <div key={m.label} className={`rounded-2xl ${m.bg} p-4 flex items-center gap-3`}>
                    <Icon className={`h-5 w-5 shrink-0 ${m.color}`} />
                    <div className="min-w-0">
                      <p className="font-mono-num text-xl sm:text-2xl font-extrabold text-[#101323] dark:text-white leading-none">{m.value}</p>
                      <p className="mt-1 text-xs font-medium text-[#525B72] dark:text-slate-300 truncate">{m.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="views" name={lang === 'bn' ? 'ভিউ' : 'Views'} fill="#0EA5E9" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="plays" name={lang === 'bn' ? 'প্লে' : 'Plays'} fill="#7C3AED" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="likes" name={lang === 'bn' ? 'লাইক' : 'Likes'} fill="#2563EB" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="favorites" name={lang === 'bn' ? 'ফেভারিট' : 'Favorites'} fill="#F43F5E" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: lang === 'bn' ? 'মোট ইউজার' : 'Total Users', value: formatCompact(counts.usersCount) },
              { label: lang === 'bn' ? 'পাবলিশড গেম' : 'Published Games', value: String(gamesList.length) },
              { label: lang === 'bn' ? 'এখন খেলছে' : 'Active Players Now', value: String(totalActive) },
              { label: lang === 'bn' ? 'মোট প্লে' : 'Total Plays', value: formatCompact(totalPlays) },
              { label: lang === 'bn' ? 'মোট রেটিং' : 'Total Ratings', value: formatCompact(counts.ratingsCount) },
              { label: lang === 'bn' ? 'মোট ফেভারিট' : 'Total Favorites', value: formatCompact(counts.favoritesCount) },
              { label: lang === 'bn' ? 'ক্যাটাগরি' : 'Categories', value: String(categories.length) },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-4">
                <p className="text-xs text-[#64748B]">{kpi.label}</p>
                <p className="mt-1 font-mono-num text-2xl font-bold text-[#101323] dark:text-white">{kpi.value}</p>
              </div>
            ))}
          </div>

          {/* Top Liked & Top Favorited Listings */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold flex items-center gap-2 text-[#101323] dark:text-white">
                <ThumbsUp className="h-4 w-4 text-blue-600" />
                {lang === 'bn' ? 'সবচেয়ে বেশি লাইক পাওয়া' : 'Most Liked Listings'}
              </h3>
              <div className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
                {topLikedItems.map((it) => (
                  <div key={`lk-${it.id}`} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SafeImage src={it.thumbnailUrl} alt={it.title} fallbackTheme={it.fallbackTheme} className="h-9 w-11 rounded-lg shrink-0" />
                      <p className="text-xs font-semibold text-[#101323] dark:text-white truncate">{it.title}</p>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0">
                      {formatCompact(it.likesCount)} likes
                    </span>
                  </div>
                ))}
                {topLikedItems.length === 0 && (
                  <p className="text-xs text-[#64748B] py-4 text-center">{lang === 'bn' ? 'এখনো কোনো ডেটা নেই।' : 'No listings yet.'}</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold flex items-center gap-2 text-[#101323] dark:text-white">
                <Heart className="h-4 w-4 text-rose-500" />
                {lang === 'bn' ? 'সবচেয়ে বেশি ফেভারিট করা' : 'Most Favorited Listings'}
              </h3>
              <div className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
                {topFavoritedItems.map((it) => (
                  <div key={`fv-${it.id}`} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SafeImage src={it.thumbnailUrl} alt={it.title} fallbackTheme={it.fallbackTheme} className="h-9 w-11 rounded-lg shrink-0" />
                      <p className="text-xs font-semibold text-[#101323] dark:text-white truncate">{it.title}</p>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                      {formatCompact(it.favoritesCount)} saved
                    </span>
                  </div>
                ))}
                {topFavoritedItems.length === 0 && (
                  <p className="text-xs text-[#64748B] py-4 text-center">{lang === 'bn' ? 'এখনো কোনো ডেটা নেই।' : 'No listings yet.'}</p>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6">
            <h2 className="font-display text-base font-bold mb-4">Top Listings by Plays &amp; Likes</h2>
            {chartData.length === 0 ? (
              <p className="text-sm text-[#64748B] py-10 text-center">
                No live analytics yet. Publish starter listings or add your first game.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="plays" name="Plays" fill="#6D28D9" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="likes" name="Likes" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'games' && renderItemTable(gamesList, 'game')}

      {/* Website Customization Tab */}
      {tab === 'customize' && (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="rounded-2xl bg-white/95 dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-6">
          <h2 className="font-display text-xl font-bold">Website Customization</h2>

          {/* 1-Tap Live Website Color & Background Theme Presets */}
          <div className="space-y-3 pb-4 border-b border-[#E5E8F0] dark:border-[#232A40]">
            <div>
              <h3 className="font-display text-sm font-bold text-[#101323] dark:text-white">
                {lang === 'bn' ? 'ওয়েবসাইটের ব্যাকগ্রাউন্ড ও রঙ থিম' : 'Website Color & Background Theme'}
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {lang === 'bn'
                  ? 'যেকোনো থিমে ট্যাপ করলেই সাথে সাথে প্রিভিউ দেখাবে। স্থায়ী করতে নিচে Save বাটনে চাপো।'
                  : 'Tap any theme for an instant live preview, then click Save Customization to apply for all visitors.'}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {THEME_PRESETS.map((preset) => {
                const selected = (settingsDraft.themeStyle || 'rainbow') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSettingsDraft((prev) => ({
                        ...prev,
                        themeStyle: preset.id,
                        primaryColor: preset.primary,
                        secondaryColor: preset.secondary,
                      }));
                      document.documentElement.dataset.xrTheme = preset.id;
                      document.documentElement.style.setProperty('--xr-primary', preset.primary);
                      document.documentElement.style.setProperty('--xr-secondary', preset.secondary);
                    }}
                    className={`xr-btn-press rounded-2xl p-2.5 border-2 text-left transition ${
                      selected
                        ? 'border-[var(--xr-primary)] bg-purple-50/60 dark:bg-purple-950/30 shadow-sm'
                        : 'border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#171E33] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div
                      className="h-12 w-full rounded-xl border border-black/5 shadow-inner"
                      style={{ backgroundImage: preset.swatch }}
                    />
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-bold text-[#101323] dark:text-white truncate">
                        {lang === 'bn' ? preset.labelBn : preset.labelEn}
                      </span>
                      {selected && (
                        <span className="h-2 w-2 rounded-full bg-[var(--xr-primary)] shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Owner-Only Seasonal Atmosphere & Soundscape */}
          <div className="space-y-3 pt-4 border-t border-[#E5E8F0] dark:border-[#232A40]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
                  <Snowflake className="h-4 w-4 text-sky-500" />
                  {lang === 'bn' ? 'ঋতু ও আবহাওয়া ইফেক্ট (শুধু ওনার)' : 'Seasonal Atmosphere (Owner Only)'}
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {lang === 'bn'
                    ? 'একটি ঋতু নির্বাচন করে সেভ করলে সব ভিজিটরের স্ক্রিনে বরফ, বৃষ্টি, পাতা বা জোনাকি দেখা যাবে। গেম খেলার সময় এগুলো স্বয়ংক্রিয়ভাবে বন্ধ থাকবে।'
                    : 'Choose a season for all visitors. Visuals and ambient sound automatically pause during gameplay and resume when players exit a game.'}
                </p>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="xr-btn-press inline-flex items-center gap-1.5 rounded-xl xr-gradient px-3.5 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {lang === 'bn' ? 'আবহাওয়া সেভ করুন' : 'Save Atmosphere'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {SEASON_PRESETS.map((preset) => {
                const selected = (settingsDraft.seasonEffect || 'none') === preset.id;
                const IconComp =
                  preset.icon === 'winter'
                    ? Snowflake
                    : preset.icon === 'monsoon'
                      ? CloudRain
                      : preset.icon === 'autumn'
                        ? Leaf
                        : preset.icon === 'spring'
                          ? Flower2
                          : preset.icon === 'summer'
                            ? SunMedium
                            : CircleOff;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSettingsDraft((prev) => ({ ...prev, seasonEffect: preset.id }));
                      setPreviewSeason(preset.id);
                    }}
                    className={`xr-btn-press rounded-2xl p-2.5 border-2 text-left transition ${
                      selected
                        ? 'border-[var(--xr-primary)] bg-purple-50/60 dark:bg-purple-950/30 shadow-sm'
                        : 'border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#171E33] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div
                      className="h-12 w-full rounded-xl border border-black/5 shadow-inner flex items-center justify-center"
                      style={{ backgroundImage: preset.swatch }}
                    >
                      <IconComp
                        className={`h-5 w-5 ${
                          preset.id === 'none' ? 'text-slate-500' : 'text-white drop-shadow'
                        }`}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-bold text-[#101323] dark:text-white truncate">
                        {lang === 'bn' ? preset.labelBn : preset.labelEn}
                      </span>
                      {selected && (
                        <span className="h-2 w-2 rounded-full bg-[var(--xr-primary)] shrink-0" />
                      )}
                    </div>
                    <p className="text-[10px] text-[#64748B] truncate mt-0.5">
                      {lang === 'bn' ? preset.descBn : preset.descEn}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#101323] dark:text-white flex items-center gap-1.5">
                  {settingsDraft.seasonSoundEnabled !== false ? (
                    <Volume2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  )}
                  {lang === 'bn' ? 'ঋতুর আবহ সাউন্ড (Ambient Sound)' : 'Seasonal Ambient Sound'}
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  {lang === 'bn'
                    ? 'হালকা বাতাস, বৃষ্টি বা জোনাকির সাউন্ড। ইউজাররা নিজের সেটিংস থেকেও সাউন্ড বন্ধ করতে পারবেন।'
                    : 'Soft wind, rain, or breeze matched to the active season. Players can still mute anytime in Settings.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = settingsDraft.seasonSoundEnabled === false;
                  setSettingsDraft((prev) => ({ ...prev, seasonSoundEnabled: next }));
                  setPreviewSeasonSound(next);
                }}
                className={`xr-btn-press rounded-xl border px-3.5 py-2 text-xs font-bold shrink-0 transition ${
                  settingsDraft.seasonSoundEnabled !== false
                    ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300'
                    : 'border-[#E5E8F0] dark:border-[#2A3350] bg-white dark:bg-[#121726] text-slate-600 dark:text-slate-300'
                }`}
              >
                {settingsDraft.seasonSoundEnabled !== false
                  ? lang === 'bn' ? 'চালু আছে' : 'Enabled'
                  : lang === 'bn' ? 'বন্ধ আছে' : 'Muted'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Website Name</label>
              <input value={settingsDraft.brandName} onChange={(e) => setSettingsDraft({ ...settingsDraft, brandName: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Logo Wordmark Text</label>
              <input value={settingsDraft.logoText} onChange={(e) => setSettingsDraft({ ...settingsDraft, logoText: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Logo Image URL (optional)</label>
              <input value={settingsDraft.logoUrl} onChange={(e) => setSettingsDraft({ ...settingsDraft, logoUrl: e.target.value })} placeholder="https://... or /icon.svg" className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Favicon URL</label>
              <input value={settingsDraft.faviconUrl} onChange={(e) => setSettingsDraft({ ...settingsDraft, faviconUrl: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Primary Color (Purple)</label>
              <div className="mt-1 flex items-center gap-2">
                <input type="color" value={settingsDraft.primaryColor} onChange={(e) => setSettingsDraft({ ...settingsDraft, primaryColor: e.target.value })} className="h-10 w-12 rounded-lg border-0" />
                <input value={settingsDraft.primaryColor} onChange={(e) => setSettingsDraft({ ...settingsDraft, primaryColor: e.target.value })} className="flex-1 h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm font-mono-num" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Secondary Color (Electric Blue)</label>
              <div className="mt-1 flex items-center gap-2">
                <input type="color" value={settingsDraft.secondaryColor} onChange={(e) => setSettingsDraft({ ...settingsDraft, secondaryColor: e.target.value })} className="h-10 w-12 rounded-lg border-0" />
                <input value={settingsDraft.secondaryColor} onChange={(e) => setSettingsDraft({ ...settingsDraft, secondaryColor: e.target.value })} className="flex-1 h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm font-mono-num" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#525B72]">Website Description</label>
              <textarea rows={2} value={settingsDraft.description} onChange={(e) => setSettingsDraft({ ...settingsDraft, description: e.target.value })} className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#525B72]">Hero Headline</label>
              <input value={settingsDraft.heroTitle} onChange={(e) => setSettingsDraft({ ...settingsDraft, heroTitle: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#525B72]">Hero Subtitle</label>
              <textarea rows={2} value={settingsDraft.heroSubtitle} onChange={(e) => setSettingsDraft({ ...settingsDraft, heroSubtitle: e.target.value })} className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#525B72]">Hero Banner Image URL</label>
              <input value={settingsDraft.heroImageUrl} onChange={(e) => setSettingsDraft({ ...settingsDraft, heroImageUrl: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E8F0] dark:border-[#232A40]">
            <h3 className="font-display text-sm font-bold mb-3">Homepage Sections Visibility</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm">
              {Object.entries(settingsDraft.sections).map(([k, val]) => (
                <label key={k} className="flex items-center gap-2 cursor-pointer capitalize">
                  <input
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        sections: { ...settingsDraft.sections, [k]: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-[var(--xr-primary)]"
                  />
                  <span>{k.replace(/([A-Z])/g, ' $1')}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E8F0] dark:border-[#232A40] grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(['youtube', 'discord', 'facebook', 'tiktok', 'twitter', 'website'] as const).map((s) => (
              <div key={s}>
                <label className="text-xs font-semibold text-[#525B72] capitalize">{s} URL</label>
                <input
                  value={settingsDraft.socialLinks[s]}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      socialLinks: { ...settingsDraft.socialLinks, [s]: e.target.value },
                    })
                  }
                  placeholder="https://..."
                  className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                />
              </div>
            ))}
          </div>

          {/* Official Founder Profile (SAHED) Editor */}
          <div className="pt-5 border-t border-[#E5E8F0] dark:border-[#232A40] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[var(--xr-primary)]" />
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#101323] dark:text-white">
                    {lang === 'bn' ? 'ফাউন্ডার প্রোফাইল (SAHED)' : 'Founder Profile (SAHED)'}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {lang === 'bn'
                      ? 'এখানে পরিবর্তন করলে Founder পেজ ও AI Bot-এর পাবলিক তথ্য সাথে সাথে আপডেট হবে।'
                      : 'Updates appear live on the Founder Profile page and inside X Rate AI public answers.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'founder' })}
                className="text-xs font-bold text-[var(--xr-primary)] hover:underline"
              >
                {lang === 'bn' ? 'পেজটি দেখুন →' : 'View Public Page →'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#525B72]">Founder Name</label>
                <input
                  value={founderDraft.name}
                  onChange={(e) => updateFounderDraft({ name: e.target.value })}
                  className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#525B72]">Official Role</label>
                <input
                  value={founderDraft.role}
                  onChange={(e) => updateFounderDraft({ role: e.target.value })}
                  className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#525B72]">Platform Tagline</label>
                <input
                  value={founderDraft.tagline}
                  onChange={(e) => updateFounderDraft({ tagline: e.target.value })}
                  className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#525B72]">Founder Profile Picture</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    value={founderDraft.avatarUrl}
                    onChange={(e) => updateFounderDraft({ avatarUrl: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                  />
                  <label className="h-10 px-3 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#334155] text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0">
                    <Upload className="h-3.5 w-3.5" /> {lang === 'bn' ? 'ক্রপ ও আপলোড' : 'Crop & Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        openImageCropper(f, 'avatar', (url) => updateFounderDraft({ avatarUrl: url }));
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#525B72]">Biography (About the Founder)</label>
                <textarea
                  rows={3}
                  value={founderDraft.bio}
                  onChange={(e) => updateFounderDraft({ bio: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#525B72]">Areas of Interest (one per line)</label>
                <textarea
                  rows={3}
                  value={(founderDraft.interests || []).join('\n')}
                  onChange={(e) =>
                    updateFounderDraft({
                      interests: e.target.value
                        .split('\n')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                  className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#525B72]">About X RATE</label>
                <textarea
                  rows={2}
                  value={founderDraft.aboutPlatform}
                  onChange={(e) => updateFounderDraft({ aboutPlatform: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#525B72]">Vision</label>
                <textarea
                  rows={2}
                  value={founderDraft.vision}
                  onChange={(e) => updateFounderDraft({ vision: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#525B72]">A Message from SAHED (Quote)</label>
                <textarea
                  rows={3}
                  value={founderDraft.message}
                  onChange={(e) => updateFounderDraft({ message: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#525B72]">Quote Attribution</label>
                <input
                  value={founderDraft.messageAttribution}
                  onChange={(e) => updateFounderDraft({ messageAttribution: e.target.value })}
                  className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-sm font-semibold text-amber-700 dark:text-amber-400 cursor-pointer">
            <input
              type="checkbox"
              checked={settingsDraft.maintenanceMode}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, maintenanceMode: e.target.checked })}
              className="h-4 w-4 accent-amber-600"
            />
            Enable Website Maintenance Mode (Staff retain access)
          </label>

          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl xr-gradient px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            <Save className="h-4 w-4" /> Save Customization
          </button>
        </form>
      )}

      {/* Categories Tab */}
      {tab === 'categories' && (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleSaveCategory(e)} className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#525B72]">Category Name</label>
              <input value={catName} onChange={(e) => setCatName(e.target.value)} required placeholder="e.g. Action, Islamic Games" className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">Section</label>
              <select value={catType} onChange={(e) => setCatType(e.target.value as 'game' | 'app' | 'both')} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm">
                <option value="game">Games</option>
              </select>
            </div>
            <button type="submit" disabled={busy} className="h-10 rounded-xl xr-gradient text-xs font-semibold text-white">
              {editingCatId ? 'Update Category' : 'Add Category'}
            </button>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
            {categories.map((cat, idx) => (
              <div key={cat.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{cat.name}</p>
                  <p className="text-xs text-[#64748B] capitalize">{cat.type} · order {cat.order}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" disabled={idx === 0} onClick={() => void handleMoveCategory(cat, -1)} className="p-1.5 rounded-lg disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" disabled={idx === categories.length - 1} onClick={() => void handleMoveCategory(cat, 1)} className="p-1.5 rounded-lg disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800"><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" onClick={() => { setEditingCatId(cat.id); setCatName(cat.name); setCatType(cat.type); setCatDesc(cat.description); }} className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50"><Edit3 className="h-4 w-4" /></button>
                  <button type="button" onClick={() => void deleteCategory(cat.id, cat.name, actorInfo).then(() => refreshCatalog({ background: true }))} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admins & Users Management Tab */}
      {tab === 'users' && (() => {
        const roleByUid = new Map(adminRolesList.map((r) => [r.uid, r]));
        const staffUsers = usersList.filter(
          (u) => u.role === 'owner' || u.role === 'admin' || u.role === 'moderator' || roleByUid.has(u.uid),
        );
        const filteredUsers = usersList.filter((u) => {
          const q = userQuery.trim().toLowerCase();
          if (!q) return true;
          const roleRec = roleByUid.get(u.uid);
          return (
            u.displayName.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q) ||
            (roleRec?.email || '').toLowerCase().includes(q)
          );
        });
        const blockedCount = usersList.filter((u) => u.suspended).length;

        const roleBadge = (role: string) => {
          if (role === 'owner') {
            return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700/60';
          }
          if (role === 'admin') {
            return 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950/50 dark:text-purple-200 dark:border-purple-700/60';
          }
          if (role === 'moderator') {
            return 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-700/60';
          }
          return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
        };

        return (
          <div className="space-y-5">
            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-3.5 text-center">
                <p className="font-mono-num text-xl font-extrabold text-[#101323] dark:text-white">{usersList.length}</p>
                <p className="text-[11px] font-semibold text-[#64748B] mt-0.5">
                  {lang === 'bn' ? 'মোট ইউজার' : 'Total Users'}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-3.5 text-center">
                <p className="font-mono-num text-xl font-extrabold text-[#7C3AED] dark:text-purple-300">{staffUsers.length}</p>
                <p className="text-[11px] font-semibold text-[#64748B] mt-0.5">
                  {lang === 'bn' ? 'ওনার/এডমিন' : 'Admins & Staff'}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-3.5 text-center">
                <p className="font-mono-num text-xl font-extrabold text-red-600 dark:text-red-400">{blockedCount}</p>
                <p className="text-[11px] font-semibold text-[#64748B] mt-0.5">
                  {lang === 'bn' ? 'ব্লকড ইউজার' : 'Blocked'}
                </p>
              </div>
            </div>

            {/* Active Admins & Moderators Section */}
            <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
                    <Shield className="h-4.5 w-4.5 text-[#7C3AED]" />
                    {lang === 'bn' ? 'বর্তমান এডমিন ও মডারেটর তালিকা' : 'Active Admins & Moderators'}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {lang === 'bn'
                      ? 'এখান থেকে এক ট্যাপেই কারো এডমিন ক্ষমতা কেড়ে নিতে বা পারমিশন বদলাতে পারবে।'
                      : 'Update permissions or revoke admin access with one tap.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {staffUsers.map((u) => {
                  const rec = roleByUid.get(u.uid);
                  const isSelf = u.uid === actorInfo.uid;
                  const isProtectedOwner = u.role === 'owner' || rec?.role === 'owner';
                  return (
                    <div
                      key={`staff-${u.uid}`}
                      className="rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F8FAFC] dark:bg-[#161D31] p-3 flex flex-col gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-sm text-[#101323] dark:text-white truncate">
                              {u.displayName}
                              {isSelf ? (lang === 'bn' ? ' (তুমি)' : ' (You)') : ''}
                            </p>
                            <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${roleBadge(u.role)}`}>
                              {u.role}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                            @{u.username}{rec?.email ? ` · ${rec.email}` : ''}
                          </p>
                        </div>
                      </div>

                      {isOwner && !isSelf && !isProtectedOwner && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E5E8F0]/80 dark:border-[#232A40]">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setRoleTarget(u);
                              setRoleValue(u.role === 'user' ? 'admin' : u.role);
                              setRoleEmail(rec?.email || '');
                              setRolePerms(rec?.permissions ? { ...DEFAULT_ADMIN_PERMISSIONS, ...rec.permissions } : DEFAULT_ADMIN_PERMISSIONS);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#1E2740] border border-[#D8DCE6] dark:border-[#2F3957] px-2.5 py-1.5 text-[11px] font-bold text-[#101323] dark:text-white hover:border-[#7C3AED]"
                          >
                            <Edit3 className="h-3 w-3 text-[#7C3AED]" />
                            {lang === 'bn' ? 'রোল/পারমিশন' : 'Edit Role'}
                          </button>

                          {confirmRevokeUid === u.uid ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRevokeAdmin(u, rec?.email || '')}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-600 text-white px-2.5 py-1.5 text-[11px] font-bold"
                              >
                                {lang === 'bn' ? 'হ্যাঁ, কেড়ে নাও' : 'Confirm Remove'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeUid(null)}
                                className="rounded-lg border border-[#D8DCE6] dark:border-[#2F3957] px-2 py-1.5 text-[11px] font-semibold text-[#64748B]"
                              >
                                {lang === 'bn' ? 'না' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmRevokeUid(u.uid)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 px-2.5 py-1.5 text-[11px] font-bold text-red-600 dark:text-red-300"
                            >
                              <ShieldOff className="h-3 w-3" />
                              {lang === 'bn' ? 'এডমিন কেড়ে নিন' : 'Remove Admin'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {staffUsers.length === 0 && (
                  <p className="text-xs text-[#64748B] py-2">
                    {lang === 'bn' ? 'কোনো এডমিন পাওয়া যায়নি।' : 'No staff members found.'}
                  </p>
                )}
              </div>
            </div>

            {/* Searchable All Users Cards (Mobile-Friendly, No Wide Table) */}
            <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#101323] dark:text-white">
                    {lang === 'bn' ? 'সব ইউজার (এডমিন দিন ও ব্লক/আনব্লক)' : 'All Users (Grant Admin & Block/Unblock)'}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {lang === 'bn'
                      ? 'যেকোনো ইউজারকে খুঁজে এডমিন বানাও অথবা ব্লক/আনব্লক করো।'
                      : 'Search players to promote them to Admin/Moderator or block/unblock access.'}
                  </p>
                </div>
                <input
                  type="search"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder={lang === 'bn' ? 'নাম, @ইউজারনেম বা ইমেইল খুঁজো...' : 'Search name, @username, or email...'}
                  className="w-full sm:w-72 h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3.5 text-sm"
                />
              </div>

              <div className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
                {filteredUsers.map((u) => {
                  const rec = roleByUid.get(u.uid);
                  const isSelf = u.uid === actorInfo.uid;
                  const isProtectedOwner = u.role === 'owner' || rec?.role === 'owner';
                  const isAdminOrMod = u.role === 'admin' || u.role === 'moderator';
                  return (
                    <div
                      key={u.uid}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-sm text-[#101323] dark:text-white truncate">
                            {u.displayName}
                            {isSelf ? (lang === 'bn' ? ' (তুমি)' : ' (You)') : ''}
                          </p>
                          <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${roleBadge(u.role)}`}>
                            {u.role}
                          </span>
                          {u.suspended ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60">
                              <Ban className="h-2.5 w-2.5" />
                              {lang === 'bn' ? 'ব্লকড' : 'Blocked'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] truncate mt-0.5">
                          @{u.username}{rec?.email ? ` · ${rec.email}` : ''}
                        </p>
                      </div>

                      {!isSelf && !isProtectedOwner && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isOwner && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setRoleTarget(u);
                                setRoleValue(isAdminOrMod ? u.role : 'admin');
                                setRoleEmail(rec?.email || '');
                                setRolePerms(rec?.permissions ? { ...DEFAULT_ADMIN_PERMISSIONS, ...rec.permissions } : DEFAULT_ADMIN_PERMISSIONS);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                                isAdminOrMod
                                  ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-200'
                                  : 'bg-[#F4F6FA] dark:bg-[#1A2136] border-[#D8DCE6] dark:border-[#2F3957] text-[#101323] dark:text-white hover:border-[#7C3AED]'
                              }`}
                            >
                              {isAdminOrMod ? <Edit3 className="h-3.5 w-3.5" /> : <ShieldPlus className="h-3.5 w-3.5 text-[#7C3AED]" />}
                              {isAdminOrMod
                                ? lang === 'bn'
                                  ? 'রোল বদলাও / কেড়ে নাও'
                                  : 'Manage Role'
                                : lang === 'bn'
                                ? 'এডমিন দিন'
                                : 'Make Admin'}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleBlockUser(u)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                              u.suspended
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                : 'bg-red-50 dark:bg-red-950/35 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-300'
                            }`}
                          >
                            {u.suspended ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                            {u.suspended
                              ? lang === 'bn'
                                ? 'আনব্লক করুন'
                                : 'Unblock'
                              : lang === 'bn'
                              ? 'ব্লক করুন'
                              : 'Block'}
                          </button>
                        </div>
                      )}
                      {(isSelf || isProtectedOwner) && (
                        <span className="text-[11px] font-semibold text-[#94A3B8] shrink-0">
                          {lang === 'bn' ? 'সুরক্ষিত অ্যাকাউন্ট' : 'Protected'}
                        </span>
                      )}
                    </div>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <p className="py-8 text-center text-xs text-[#64748B]">
                    {lang === 'bn' ? 'এই নামে কোনো ইউজার পাওয়া যায়নি।' : 'No matching users found.'}
                  </p>
                )}
              </div>
            </div>

            {messages.length > 0 && (
              <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-3">
                <h3 className="font-display text-sm font-bold">Contact Inquiries ({messages.length})</h3>
                <div className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
                  {messages.map((m) => (
                    <div key={m.id} className="py-3 text-sm">
                      <p className="font-semibold">
                        {m.subject} <span className="text-xs font-normal text-[#64748B]">· {m.name} ({m.email})</span>
                      </p>
                      <p className="mt-1 text-xs text-[#4B5565] dark:text-slate-300">{m.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Reviews & Reports Tab */}
      {tab === 'reviews' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5">
            <h2 className="font-display text-base font-bold mb-3">Open Reports ({reportsList.length})</h2>
            <div className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
              {reportsList.map((r) => (
                <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold">{r.targetType} · {r.reason} <span className="text-xs font-normal text-[#64748B]">({r.status})</span></p>
                    <p className="text-xs text-[#525B72]">{r.details || r.targetId}</p>
                  </div>
                  {r.status === 'open' && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void resolveReport(r.id, 'resolved', actorInfo).then(() => fetchReports().then(setReportsList))} className="text-xs font-semibold text-emerald-600 hover:underline">Resolve</button>
                      <button type="button" onClick={() => void resolveReport(r.id, 'dismissed', actorInfo).then(() => fetchReports().then(setReportsList))} className="text-xs font-semibold text-slate-500 hover:underline">Dismiss</button>
                    </div>
                  )}
                </div>
              ))}
              {reportsList.length === 0 && <p className="text-xs text-[#64748B] py-4">No reports submitted.</p>}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5">
            <h2 className="font-display text-base font-bold mb-3">Community Reviews ({reviewsList.length})</h2>
            <div className="divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
              {reviewsList.map((rev) => (
                <div key={rev.id} className="py-3 flex flex-wrap items-start justify-between gap-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{rev.username} on {rev.itemTitle || rev.itemId} · {rev.stars}★ {rev.hidden ? '(Hidden)' : ''}</p>
                    <p className="text-xs text-[#525B72] dark:text-slate-300 mt-1">{rev.comment}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void moderateReview(rev.id, rev.hidden ? 'restore' : 'hide', actorInfo).then(() => fetchAllReviews().then(setReviewsList))}
                      className="text-xs font-semibold text-amber-600 hover:underline"
                    >
                      {rev.hidden ? 'Restore' : 'Hide'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void moderateReview(rev.id, 'delete', actorInfo).then(() => fetchAllReviews().then(setReviewsList))}
                      className="text-xs font-semibold text-red-500 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {reviewsList.length === 0 && <p className="text-xs text-[#64748B] py-4">No reviews found.</p>}
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Notices Manager Tab (Sent History, Exact Timestamp, Auto-Expiry Timer, Delete) */}
      {tab === 'notifications' && (() => {
        const expiryPresets: { id: typeof notifExpiryPreset; labelBn: string; labelEn: string }[] = [
          { id: '1h', labelBn: '১ ঘণ্টা', labelEn: '1 hour' },
          { id: '6h', labelBn: '৬ ঘণ্টা', labelEn: '6 hours' },
          { id: '24h', labelBn: '২৪ ঘণ্টা', labelEn: '24 hours' },
          { id: '3d', labelBn: '৩ দিন', labelEn: '3 days' },
          { id: '7d', labelBn: '৭ দিন', labelEn: '7 days' },
          { id: 'custom', labelBn: 'কাস্টম সময়', labelEn: 'Custom' },
          { id: 'never', labelBn: 'স্থায়ী', labelEn: 'Permanent' },
        ];

        const expiredNotices = allNotices.filter((n) => n.expiresAtMs && n.expiresAtMs > 0 && n.expiresAtMs <= notifClockMs);
        const activeNoticesCount = allNotices.length - expiredNotices.length;
        const previewExpiryMs = computeExpiryMs();
        const noticeTypeLabel = (type: NotificationRecord['type']) => {
          if (type === 'new_game') return lang === 'bn' ? 'নতুন গেম' : 'New Game';
          if (type === 'featured') return lang === 'bn' ? 'ফিচার্ড আপডেট' : 'Featured';
          if (type === 'account') return lang === 'bn' ? 'অ্যাকাউন্ট' : 'Account';
          return lang === 'bn' ? 'জরুরি নোটিশ' : 'Notice';
        };

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Compose New Notice Form */}
            <form
              onSubmit={(e) => void handleSendNotif(e)}
              className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
                  <Bell className="h-5 w-5 text-[var(--xr-primary)]" />
                  {lang === 'bn' ? 'নতুন নোটিশ পাঠাও' : 'Publish New Notice'}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {lang === 'bn'
                    ? 'টাইমার দিয়ে রাখলে নির্ধারিত সময় শেষ হলে নোটিশ অটোমেটিক প্লেয়ারদের স্ক্রিন থেকে চলে যাবে।'
                    : 'Set an auto-expiry timer so notices disappear automatically when time ends.'}
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#525B72] dark:text-slate-300">
                  {lang === 'bn' ? 'নোটিশের ধরন' : 'Notice Type'}
                </label>
                <select
                  value={notifType}
                  onChange={(e) => setNotifType(e.target.value as NotificationRecord['type'])}
                  className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                >
                  <option value="system">{lang === 'bn' ? 'জরুরি নোটিশ (Platform Notice)' : 'Platform Notice'}</option>
                  <option value="new_game">{lang === 'bn' ? 'নতুন গেম (New Game)' : 'New Game'}</option>
                  <option value="featured">{lang === 'bn' ? 'ফিচার্ড আপডেট (Featured Update)' : 'Featured Update'}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#525B72] dark:text-slate-300">
                  {lang === 'bn' ? 'শিরোনাম (Title)' : 'Title'}
                </label>
                <input
                  required
                  maxLength={100}
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: আজ নতুন ইভেন্ট শুরু!' : 'e.g. Weekend tournament starts today!'}
                  className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#525B72] dark:text-slate-300">
                  {lang === 'bn' ? 'নোটিশের বিবরণ (Message)' : 'Message'}
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={400}
                  value={notifMsg}
                  onChange={(e) => setNotifMsg(e.target.value)}
                  placeholder={lang === 'bn' ? 'সব প্লেয়ারদের যা জানাতে চাও লিখো...' : 'Write your announcement for players...'}
                  className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm"
                />
              </div>

              <div className="space-y-2.5 pt-1 border-t border-[#E5E8F0] dark:border-[#232A40]">
                <label className="text-xs font-extrabold text-[#101323] dark:text-white flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  {lang === 'bn' ? 'অটো-রিমুভ টাইমার (কতক্ষণ থাকবে)' : 'Auto-Expiry Timer'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {expiryPresets.map((preset) => {
                    const active = notifExpiryPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setNotifExpiryPreset(preset.id)}
                        className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold border transition ${
                          active
                            ? 'xr-gradient text-white border-transparent shadow-xs'
                            : 'bg-[#F4F6FA] dark:bg-[#182035] border-[#E5E8F0] dark:border-[#232A40] text-[#525B72] dark:text-slate-300 hover:border-[var(--xr-primary)]'
                        }`}
                      >
                        {lang === 'bn' ? preset.labelBn : preset.labelEn}
                      </button>
                    );
                  })}
                </div>

                {notifExpiryPreset === 'custom' && (
                  <input
                    type="datetime-local"
                    required
                    value={notifCustomExpiry}
                    onChange={(e) => setNotifCustomExpiry(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                  />
                )}

                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 rounded-xl px-3 py-2">
                  {previewExpiryMs && previewExpiryMs > 0
                    ? lang === 'bn'
                      ? `স্বয়ংক্রিয়ভাবে মুছে যাবে: ${formatDateTime(previewExpiryMs, lang)}`
                      : `Auto-expires: ${formatDateTime(previewExpiryMs, lang)}`
                    : previewExpiryMs === -1
                    ? lang === 'bn'
                      ? 'সঠিক ভবিষ্যতের তারিখ ও সময় বেছে নাও।'
                      : 'Choose a valid future date & time.'
                    : lang === 'bn'
                    ? 'স্থায়ী নোটিশ — তুমি নিজে ডিলিট না করা পর্যন্ত থাকবে।'
                    : 'Permanent notice — stays until you delete it.'}
                </p>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl xr-gradient text-sm font-extrabold text-white shadow-sm disabled:opacity-50"
              >
                {busy
                  ? lang === 'bn' ? 'পাঠানো হচ্ছে...' : 'Publishing...'
                  : lang === 'bn' ? 'নোটিশ পাঠাও' : 'Send Notice'}
              </button>
            </form>

            {/* All Sent Notices History + Exact Time + Delete */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white">
                    {lang === 'bn' ? `পাঠানো নোটিশ সমূহ (${allNotices.length})` : `Sent Notices (${allNotices.length})`}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {lang === 'bn'
                      ? `সক্রিয়: ${activeNoticesCount}টি · মেয়াদ শেষ: ${expiredNotices.length}টি`
                      : `Active: ${activeNoticesCount} · Expired: ${expiredNotices.length}`}
                  </p>
                </div>

                {expiredNotices.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClearExpiredNotifs(expiredNotices.map((n) => n.id))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-200 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {lang === 'bn'
                      ? `মেয়াদ শেষগুলো মুছো (${expiredNotices.length})`
                      : `Clear Expired (${expiredNotices.length})`}
                  </button>
                )}
              </div>

              <div className="space-y-2.5 max-h-[64vh] overflow-y-auto pr-0.5">
                {allNotices.map((n) => {
                  const isExpired = Boolean(n.expiresAtMs && n.expiresAtMs > 0 && n.expiresAtMs <= notifClockMs);
                  return (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-3.5 space-y-2 ${
                        isExpired
                          ? 'border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15 opacity-80'
                          : 'border-[#E5E8F0] dark:border-[#232A40] bg-[#F8FAFC] dark:bg-[#161D31]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-200">
                              {noticeTypeLabel(n.type)}
                            </span>
                            {isExpired ? (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300">
                                {lang === 'bn' ? 'মেয়াদ শেষ (লুকানো)' : 'Expired (Hidden)'}
                              </span>
                            ) : (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                {lang === 'bn' ? 'সক্রিয়' : 'Active'}
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-sm text-[#101323] dark:text-white break-words">{n.title}</p>
                          <p className="text-xs text-[#4B5565] dark:text-slate-300 mt-0.5 break-words">{n.message}</p>
                        </div>

                        <div className="shrink-0">
                          {confirmDeleteNotifId === n.id ? (
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteNotif(n)}
                                className="rounded-lg bg-red-600 text-white px-2.5 py-1 text-[11px] font-bold"
                              >
                                {lang === 'bn' ? 'নিশ্চিত মুছো' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteNotifId(null)}
                                className="rounded-lg border border-[#D8DCE6] dark:border-[#2F3957] px-2.5 py-1 text-[11px] font-semibold text-[#64748B]"
                              >
                                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeleteNotifId(n.id)}
                              className="inline-flex items-center gap-1 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 px-2.5 py-1.5 text-[11px] font-bold text-red-600 dark:text-red-300 hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {lang === 'bn' ? 'মুছো' : 'Delete'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-[#E5E8F0]/80 dark:border-[#232A40] text-[11px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Clock className="h-3 w-3 shrink-0" />
                          {lang === 'bn' ? 'পাঠানো:' : 'Sent:'} {formatDateTime(n.createdAt, lang)}
                        </span>
                        <span
                          className={`font-semibold ${
                            isExpired ? 'text-red-600 dark:text-red-400' : n.expiresAtMs ? 'text-amber-700 dark:text-amber-300' : 'text-[#64748B]'
                          }`}
                        >
                          {n.expiresAtMs && n.expiresAtMs > 0
                            ? isExpired
                              ? lang === 'bn'
                                ? `শেষ হয়েছে: ${formatDateTime(n.expiresAtMs, lang)}`
                                : `Expired: ${formatDateTime(n.expiresAtMs, lang)}`
                              : `${formatTimeRemaining(n.expiresAtMs, notifClockMs, lang)} (${formatDateTime(n.expiresAtMs, lang)})`
                            : formatTimeRemaining(undefined, notifClockMs, lang)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {allNotices.length === 0 && (
                  <p className="py-10 text-center text-sm text-[#64748B]">
                    {lang === 'bn' ? 'এখনো কোনো নোটিশ পাঠানো হয়নি।' : 'No notices sent yet.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Audit Logs Tab */}
      {tab === 'audit' && (
        <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] divide-y divide-[#F0F2F7] dark:divide-[#1E253B]">
          {auditLogs.map((log) => (
            <div key={log.id} className="px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-[#101323] dark:text-white">{log.summary}</p>
                <p className="text-[#64748B]">{log.actorEmail} ({log.actorRole}) · {log.action}</p>
              </div>
              <span className="text-[#94A3B8]">{formatTimestamp(log.createdAt)}</span>
            </div>
          ))}
          {auditLogs.length === 0 && <p className="py-10 text-center text-sm text-[#64748B]">No admin activity logged yet.</p>}
        </div>
      )}

      {/* Add / Edit Item Modal (portaled above header & bot so nothing clips on mobile) */}
      {editingItem && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-xs p-2.5 sm:p-5"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingItem(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSaveItem(e)}
            className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] shadow-2xl overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#121726]">
              <div className="flex items-center gap-2.5 min-w-0">
                <BackButton label={lang === 'bn' ? 'ফিরে যাও' : 'Back'} onClick={() => setEditingItem(null)} />
                <h2 className="font-display text-base sm:text-xl font-extrabold truncate">
                  {editingItem.id ? 'Edit' : 'Add'} {editingItem.itemType === 'game' ? 'Game' : 'App'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Close editor"
                className="h-9 w-9 shrink-0 rounded-full bg-[#F4F6FA] dark:bg-[#1A2136] inline-flex items-center justify-center text-[#525B72] dark:text-slate-300 hover:bg-[#E5E8F0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-[#525B72]">Title</label>
                  <input required maxLength={80} value={editingItem.title} onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#525B72]">Category</label>
                  <select value={editingItem.categoryId} onChange={(e) => setEditingItem({ ...editingItem, categoryId: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm">
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#525B72]">Publish Method</label>
                  <select value={editingItem.publishMethod} onChange={(e) => setEditingItem({ ...editingItem, publishMethod: e.target.value as PublishMethod })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm">
                    <option value="html5">HTML5 Browser Game</option>
                    <option value="webgl">WebGL Game</option>
                    <option value="hosted_url">Hosted Game URL</option>
                    <option value="embed">Embedded Game</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#525B72]">Release Status</label>
                  <select value={editingItem.releaseStatus} onChange={(e) => setEditingItem({ ...editingItem, releaseStatus: e.target.value as ReleaseStatus })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm">
                    <option value="live">Live</option>
                    <option value="beta">Beta</option>
                    <option value="coming_soon">Coming Soon</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#525B72]">Developer Name</label>
                  <input value={editingItem.developerName} onChange={(e) => setEditingItem({ ...editingItem, developerName: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#525B72]">AI Tool Origin</label>
                  <select value={editingItem.aiToolOrigin} onChange={(e) => setEditingItem({ ...editingItem, aiToolOrigin: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm">
                    <option>Google AI Studio</option>
                    <option>Claude</option>
                    <option>Gemini</option>
                    <option>ChatGPT</option>
                    <option>Replit</option>
                    <option>Other</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#525B72]">Short Description</label>
                  <input required maxLength={220} value={editingItem.shortDescription} onChange={(e) => setEditingItem({ ...editingItem, shortDescription: e.target.value })} className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#525B72]">Full Description</label>
                  <textarea rows={3} maxLength={4000} value={editingItem.fullDescription} onChange={(e) => setEditingItem({ ...editingItem, fullDescription: e.target.value })} className="mt-1 w-full rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#525B72]">
                    Game Launch URL (HTTPS or /play/...)
                  </label>
                  <input value={editingItem.launchUrl} onChange={(e) => setEditingItem({ ...editingItem, launchUrl: e.target.value })} placeholder="https://... or /play/nova-striker.html" className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
                </div>
                {/* Dedicated Croppable Game Logo, Thumbnail & Cover Photo Pickers */}
                <div className="sm:col-span-2 grid grid-cols-1 gap-3">
                  {/* 1. Game Logo (1:1 Square) */}
                  <div className="rounded-2xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F8F9FD] dark:bg-[#0E1323] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#101323] dark:text-white">
                        {lang === 'bn' ? '১. গেমের লোগো (Logo · ১:১ স্কয়ার ক্রপ)' : '1. Game Logo (1:1 Square Crop)'}
                      </p>
                      {editingItem.logoUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, logoUrl: '' })}
                          className="text-[11px] font-bold text-rose-500 hover:underline"
                        >
                          {lang === 'bn' ? 'মুছো' : 'Remove'}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                      {editingItem.logoUrl && (
                        <SafeImage
                          src={editingItem.logoUrl}
                          alt="Logo preview"
                          fallbackTheme={editingItem.fallbackTheme}
                          className="h-16 w-16 rounded-2xl object-cover border border-[#E5E8F0] dark:border-[#262E48] shrink-0"
                        />
                      )}
                      <input
                        value={editingItem.logoUrl.startsWith('data:') ? '' : editingItem.logoUrl}
                        onChange={(e) => setEditingItem({ ...editingItem, logoUrl: e.target.value })}
                        placeholder={
                          editingItem.logoUrl.startsWith('data:')
                            ? lang === 'bn'
                              ? 'ক্রপ করা লোগো সেট হয়েছে ✓ (বদলাতে আপলোড চাপো)'
                              : 'Cropped logo ready ✓ (upload again to replace)'
                            : 'https://... (লোগো লিংক অথবা পাশে আপলোড চাপো)'
                        }
                        className="flex-1 h-10 rounded-xl bg-white dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                      />
                      <label className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--xr-primary)] bg-purple-50/70 dark:bg-purple-950/30 text-xs font-bold text-[var(--xr-primary)] cursor-pointer hover:bg-purple-100/70 shrink-0">
                        <Upload className="h-3.5 w-3.5" />
                        {lang === 'bn' ? 'লোগো ক্রপ ও আপলোড' : 'Crop & Upload Logo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            openImageCropper(f, 'logo', (url) =>
                              setEditingItem((prev) =>
                                prev ? { ...prev, logoUrl: url, thumbnailUrl: prev.thumbnailUrl || url } : prev,
                              ),
                            );
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 2. Card Thumbnail (4:3) */}
                  <div className="rounded-2xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F8F9FD] dark:bg-[#0E1323] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#101323] dark:text-white">
                        {lang === 'bn' ? '২. গেম কার্ড থাম্বনেইল (Thumbnail · ৪:৩ ক্রপ)' : '2. Card Thumbnail (4:3 Crop)'}
                      </p>
                      {editingItem.thumbnailUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, thumbnailUrl: '' })}
                          className="text-[11px] font-bold text-rose-500 hover:underline"
                        >
                          {lang === 'bn' ? 'মুছো' : 'Remove'}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                      {editingItem.thumbnailUrl && (
                        <SafeImage
                          src={editingItem.thumbnailUrl}
                          alt="Thumbnail preview"
                          fallbackTheme={editingItem.fallbackTheme}
                          className="h-16 w-20 rounded-xl object-cover border border-[#E5E8F0] dark:border-[#262E48] shrink-0"
                        />
                      )}
                      <input
                        value={editingItem.thumbnailUrl.startsWith('data:') ? '' : editingItem.thumbnailUrl}
                        onChange={(e) => setEditingItem({ ...editingItem, thumbnailUrl: e.target.value })}
                        placeholder={
                          editingItem.thumbnailUrl.startsWith('data:')
                            ? lang === 'bn'
                              ? 'ক্রপ করা থাম্বনেইল সেট হয়েছে ✓'
                              : 'Cropped thumbnail ready ✓'
                            : 'https://... (থাম্বনেইল লিংক অথবা আপলোড চাপো)'
                        }
                        className="flex-1 h-10 rounded-xl bg-white dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                      />
                      <label className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--xr-primary)] bg-purple-50/70 dark:bg-purple-950/30 text-xs font-bold text-[var(--xr-primary)] cursor-pointer hover:bg-purple-100/70 shrink-0">
                        <Upload className="h-3.5 w-3.5" />
                        {lang === 'bn' ? 'থাম্বনেইল ক্রপ ও আপলোড' : 'Crop & Upload'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            openImageCropper(f, 'thumbnail', (url) =>
                              setEditingItem((prev) => (prev ? { ...prev, thumbnailUrl: url } : prev)),
                            );
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 3. Cover / Banner Photo (16:9) */}
                  <div className="rounded-2xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F8F9FD] dark:bg-[#0E1323] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#101323] dark:text-white">
                        {lang === 'bn' ? '৩. কভার / ব্যানার ফটো (Cover Photo · ১৬:৯ ক্রপ)' : '3. Cover / Banner Photo (16:9 Crop)'}
                      </p>
                      {editingItem.coverUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...editingItem, coverUrl: '' })}
                          className="text-[11px] font-bold text-rose-500 hover:underline"
                        >
                          {lang === 'bn' ? 'মুছো' : 'Remove'}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                      {editingItem.coverUrl && (
                        <SafeImage
                          src={editingItem.coverUrl}
                          alt="Cover preview"
                          fallbackTheme={editingItem.fallbackTheme}
                          className="h-14 w-24 rounded-xl object-cover border border-[#E5E8F0] dark:border-[#262E48] shrink-0"
                        />
                      )}
                      <input
                        value={editingItem.coverUrl.startsWith('data:') ? '' : editingItem.coverUrl}
                        onChange={(e) => setEditingItem({ ...editingItem, coverUrl: e.target.value })}
                        placeholder={
                          editingItem.coverUrl.startsWith('data:')
                            ? lang === 'bn'
                              ? 'ক্রপ করা কভার ফটো সেট হয়েছে ✓'
                              : 'Cropped cover photo ready ✓'
                            : 'https://... (কভার ফটো লিংক অথবা আপলোড চাপো)'
                        }
                        className="flex-1 h-10 rounded-xl bg-white dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                      />
                      <label className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--xr-primary)] bg-purple-50/70 dark:bg-purple-950/30 text-xs font-bold text-[var(--xr-primary)] cursor-pointer hover:bg-purple-100/70 shrink-0">
                        <Upload className="h-3.5 w-3.5" />
                        {lang === 'bn' ? 'কভার ক্রপ ও আপলোড' : 'Crop & Upload Cover'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            openImageCropper(f, 'cover', (url) =>
                              setEditingItem((prev) =>
                                prev ? { ...prev, coverUrl: url, thumbnailUrl: prev.thumbnailUrl || url } : prev,
                              ),
                            );
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Multi-Screenshot Gallery Uploader & Manager */}
                {(() => {
                  const shots = editingItem.screenshotsText
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const setShots = (next: string[]) =>
                    setEditingItem({ ...editingItem, screenshotsText: next.join('\n') });
                  return (
                    <div className="sm:col-span-2 rounded-2xl border-2 border-dashed border-[#C4B5FD] dark:border-[#5B21B6]/70 bg-purple-50/40 dark:bg-purple-950/20 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-[#3B0764] dark:text-purple-100 flex items-center gap-1.5">
                            <ImagePlus className="h-4 w-4 text-[#7C3AED]" />
                            {lang === 'bn'
                              ? `৪. গেমের স্ক্রিনশট যোগ করুন (${shots.length}টি)`
                              : `4. Game Screenshots Gallery (${shots.length} added)`}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            {lang === 'bn'
                              ? 'একসাথে একাধিক স্ক্রিনশট ফোন থেকে আপলোড করুন অথবা ছবির URL দিয়ে যোগ করুন।'
                              : 'Upload multiple screenshots from your device or paste image URLs below.'}
                          </p>
                        </div>
                        <label className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl xr-gradient text-white text-xs font-bold cursor-pointer shadow-sm shrink-0">
                          <Upload className="h-3.5 w-3.5" />
                          {lang === 'bn' ? 'স্ক্রিনশট আপলোড' : 'Upload Screenshots'}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              void handleMultiScreenshotUpload(e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>

                      <div className="flex gap-2">
                        <input
                          value={newScreenshotUrl}
                          onChange={(e) => setNewScreenshotUrl(e.target.value)}
                          placeholder="https://... (স্ক্রিনশট ছবির লিংক পেস্ট করুন)"
                          className="flex-1 h-10 rounded-xl bg-white dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const url = newScreenshotUrl.trim();
                            if (!url) return;
                            setShots([...shots, url].slice(0, 12));
                            setNewScreenshotUrl('');
                          }}
                          className="h-10 px-4 rounded-xl bg-[#101323] dark:bg-white text-white dark:text-[#101323] text-xs font-bold shrink-0"
                        >
                          + {lang === 'bn' ? 'যোগ' : 'Add'}
                        </button>
                      </div>

                      {shots.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {shots.map((url, idx) => (
                            <div
                              key={`${url.slice(0, 24)}-${idx}`}
                              className="relative group rounded-xl overflow-hidden border border-[#E5E8F0] dark:border-[#262E48] bg-white dark:bg-[#182035]"
                            >
                              <SafeImage
                                src={url}
                                alt={`Screenshot ${idx + 1}`}
                                fallbackTheme={editingItem.fallbackTheme}
                                className="h-24 w-full object-cover"
                              />
                              <div className="flex items-center justify-between px-2 py-1 bg-white/95 dark:bg-[#121726] border-t border-[#E5E8F0] dark:border-[#232A40] text-[10px] font-bold">
                                <span className="text-[#64748B]">#{idx + 1}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => {
                                      const copy = [...shots];
                                      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                      setShots(copy);
                                    }}
                                    className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-30"
                                    title="Move left"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === shots.length - 1}
                                    onClick={() => {
                                      const copy = [...shots];
                                      [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                      setShots(copy);
                                    }}
                                    className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-30"
                                    title="Move right"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setShots(shots.filter((_, i) => i !== idx))}
                                    className="p-0.5 rounded text-red-500 hover:bg-red-50"
                                    title="Remove screenshot"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-center py-2 text-[#64748B]">
                          {lang === 'bn'
                            ? 'এখনো কোনো স্ক্রিনশট যোগ করা হয়নি।'
                            : 'No screenshots added yet.'}
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#525B72]">Tags (comma-separated, max 8)</label>
                  <input value={editingItem.tagsText} onChange={(e) => setEditingItem({ ...editingItem, tagsText: e.target.value })} placeholder="action, mobile, ai-game" className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm" />
                </div>
                <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={editingItem.published} onChange={(e) => setEditingItem({ ...editingItem, published: e.target.checked })} className="accent-[var(--xr-primary)]" /> Published</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={editingItem.featured} onChange={(e) => setEditingItem({ ...editingItem, featured: e.target.checked })} className="accent-[var(--xr-primary)]" /> Featured</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={editingItem.isRecommended} onChange={(e) => setEditingItem({ ...editingItem, isRecommended: e.target.checked })} className="accent-[var(--xr-primary)]" /> Recommended</label>
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-6 py-3 border-t border-[#E5E8F0] dark:border-[#232A40] bg-[#F8FAFC] dark:bg-[#0F1322]">
              <button type="button" onClick={() => setEditingItem(null)} className="rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#182035] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="rounded-xl xr-gradient px-5 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-60">Save Listing</button>
            </div>
          </form>
        </div>,
        document.body,
      )}

      {/* Role Management Modal (portaled above header & bot) */}
      {roleTarget && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setRoleTarget(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSaveRole(e)}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold truncate">
                {lang === 'bn' ? `রোল সেট করুন: ${roleTarget.displayName}` : `Manage Role: ${roleTarget.displayName}`}
              </h3>
              <button type="button" onClick={() => setRoleTarget(null)} className="p-1 text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#525B72]">
                {lang === 'bn' ? 'রোল বেছে নাও' : 'Select Role'}
              </label>
              <select
                value={roleValue}
                onChange={(e) => setRoleValue(e.target.value as typeof roleValue)}
                className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
              >
                <option value="user">
                  {lang === 'bn' ? 'সাধারণ ইউজার (এডমিন ক্ষমতা কেড়ে নাও)' : 'Regular User (Remove Admin)'}
                </option>
                <option value="admin">
                  {lang === 'bn' ? 'এডমিন (Admin)' : 'Administrator'}
                </option>
                <option value="moderator">
                  {lang === 'bn' ? 'মডারেটর (Moderator)' : 'Moderator'}
                </option>
                <option value="owner">
                  {lang === 'bn' ? 'ওনার (Full Owner)' : 'Owner'}
                </option>
              </select>
            </div>
            {roleValue === 'user' && (
              <p className="text-xs text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 rounded-xl px-3 py-2 font-semibold">
                {lang === 'bn'
                  ? 'সেভ করলে এই ইউজারের কাছ থেকে সব এডমিন/মডারেটর ক্ষমতা সরিয়ে নেওয়া হবে।'
                  : 'Saving will revoke all admin/moderator permissions for this user.'}
              </p>
            )}
            {roleValue !== 'user' && (
              <>
                <div>
                  <label className="text-xs font-semibold text-[#525B72]">
                    {lang === 'bn' ? 'ইমেইল রেফারেন্স' : 'Email Reference'}
                  </label>
                  <input
                    type="email"
                    value={roleEmail}
                    onChange={(e) => setRoleEmail(e.target.value)}
                    placeholder="staff@example.com"
                    className="mt-1 w-full h-10 rounded-xl bg-[#F4F6FA] dark:bg-[#182035] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-sm"
                  />
                </div>
                {roleValue !== 'owner' && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-semibold text-[#525B72]">
                      {lang === 'bn' ? 'কাজের পারমিশনসমূহ:' : 'Permissions:'}
                    </p>
                    <div className="grid grid-cols-1 gap-1.5 text-xs">
                      {(Object.keys(DEFAULT_ADMIN_PERMISSIONS) as (keyof AdminPermissions)[]).map((p) => {
                        const permLabelsBn: Record<keyof AdminPermissions, string> = {
                          manageGames: 'গেম যোগ/এডিট/মুছা',
                          manageApps: 'অ্যাপ ম্যানেজ',
                          manageCategories: 'ক্যাটাগরি ম্যানেজ',
                          manageUsers: 'ইউজার ব্লক/আনব্লক',
                          manageReviews: 'কমেন্ট ও রিপোর্ট ম্যানেজ',
                          customizeSite: 'সাইট ডিজাইন ও নোটিশ',
                          viewAuditLogs: 'অ্যাক্টিভিটি লগ দেখা',
                        };
                        return (
                          <label key={p} className="flex items-center gap-2 cursor-pointer rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <input
                              type="checkbox"
                              checked={rolePerms[p]}
                              onChange={(e) => setRolePerms({ ...rolePerms, [p]: e.target.checked })}
                              className="accent-[var(--xr-primary)]"
                            />
                            <span>{lang === 'bn' ? permLabelsBn[p] : p}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setRoleTarget(null)} className="rounded-xl border border-[#E5E8F0] dark:border-[#232A40] px-4 py-2 text-xs font-semibold">
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" disabled={busy} className="rounded-xl xr-gradient px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {lang === 'bn' ? 'সেভ করুন' : 'Save Role'}
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}

      {cropRequest && (
        <ImageCropModal
          file={cropRequest.file}
          aspect={cropRequest.aspect}
          outputWidth={cropRequest.outputWidth}
          outputHeight={cropRequest.outputHeight}
          maxBytes={cropRequest.maxBytes}
          title={cropRequest.title}
          lang={lang}
          onCancel={() => setCropRequest(null)}
          onConfirm={async (_blob, dataUrl, croppedFile) => {
            const req = cropRequest;
            setCropRequest(null);
            setBusy(true);
            try {
              const finalUrl = await uploadCompressedImage(croppedFile, req.folder, {
                maxWidth: req.outputWidth,
                maxBytes: req.maxBytes,
                precomputedDataUrl: dataUrl,
              });
              req.onApply(finalUrl);
              showToast(
                lang === 'bn' ? 'ছবিটি ক্রপ করে সফলভাবে যোগ করা হয়েছে! ✓' : 'Image cropped and added! ✓',
                'success',
              );
            } catch {
              req.onApply(dataUrl);
              showToast(
                lang === 'bn' ? 'ক্রপ করা ছবিটি যোগ করা হয়েছে! এখন সেভ চাপো।' : 'Cropped image applied! Click Save.',
                'success',
              );
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </div>
  );
};
