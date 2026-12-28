import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SITE_SETTINGS,
  STARTER_CATALOG_ITEMS,
} from '../lib/catalogDefaults';
import {
  fetchActiveSessionCounts,
  fetchCategories,
  fetchItems,
  fetchNotifications,
  fetchSiteSettings,
  fetchUserInteractions,
  recordDailyStat,
  recordPlayerActivityProgress,
  syncUserProfile,
  toggleFavorite,
  toggleLike,
  updateOwnPrivatePrefs,
} from '../lib/db';
import {
  auth,
  getFriendlyAuthErrorMessage,
  getFriendlyErrorMessage,
  isBootstrappedOwnerEmail,
  logOut,
  signInWithGoogle,
} from '../lib/firebase';
import { recordAppIssue } from '../lib/siteHealth';
import {
  isSoundEnabled,
  playBack,
  playBotPop,
  playClick,
  playLike,
  playSuccess,
  setSoundEnabled,
  stopSeasonAmbience,
  unlockAudioOnFirstGesture,
} from '../lib/sounds';
import { isHexColor, toMillis } from '../lib/utils';
import type {
  AdminPermissions,
  AdminRoleRecord,
  CatalogItem,
  Category,
  FavoriteRecord,
  NotificationRecord,
  PageRoute,
  PlayHistoryRecord,
  RouteState,
  SeasonEffect,
  SiteSettings,
  ToastMessage,
  UserPrivate,
  UserPublic,
} from '../types';

interface AppContextValue {
  route: RouteState;
  navigate: (next: RouteState) => void;
  goBack: () => void;
  goHome: () => void;

  // Auth & Role
  authReady: boolean;
  firebaseUser: User | null;
  publicProfile: UserPublic | null;
  privateProfile: UserPrivate | null;
  adminRole: AdminRoleRecord | null;
  isOwner: boolean;
  isStaff: boolean;
  hasPerm: (perm: keyof AdminPermissions) => boolean;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  switchGoogleAccount: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  // Platform Data
  siteSettings: SiteSettings;
  categories: Category[];
  items: CatalogItem[];
  allItemsForAdmin: CatalogItem[];
  dataLoading: boolean;
  isUsingStarterPreview: boolean;
  activeCounts: Record<string, number>;
  notifications: NotificationRecord[];
  unreadNotifCount: number;
  markNotificationsRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshCatalog: (options?: { background?: boolean }) => Promise<void>;
  refreshActiveCounts: () => Promise<void>;
  patchItemStats: (
    itemId: string,
    patch: Partial<Pick<CatalogItem, 'avgRating' | 'ratingCount' | 'likesCount' | 'favoritesCount' | 'totalPlays'>>,
  ) => void;

  // User Interactions
  likedIds: Set<string>;
  favorites: FavoriteRecord[];
  favoritedIds: Set<string>;
  playHistory: PlayHistoryRecord[];
  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
  handleToggleLike: (item: CatalogItem) => Promise<void>;
  handleToggleFavorite: (item: CatalogItem) => Promise<void>;

  // Theme, Language, Sound, AI Bot & UI
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  lang: 'bn' | 'en';
  toggleLang: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  aiBotOpen: boolean;
  aiBotPrefill: string;
  openAiBot: (prefill?: string) => void;
  closeAiBot: () => void;
  clearAiBotPrefill: () => void;
  commentsModalItem: CatalogItem | null;
  openGameComments: (item: CatalogItem) => void;
  closeGameComments: () => void;
  previewSeason: SeasonEffect | null;
  setPreviewSeason: (season: SeasonEffect | null) => void;
  previewSeasonSound: boolean | null;
  setPreviewSeasonSound: (enabled: boolean | null) => void;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  authPromptOpen: boolean;
  openAuthPrompt: () => void;
  closeAuthPrompt: () => void;
  adminGateToken: string | null;
  setAdminGateToken: (token: string | null) => void;
  actorInfo: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' } | null;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function parseRouteFromUrl(): RouteState {
  const params = new URLSearchParams(window.location.search);
  const rawPage = params.get('page') || 'home';
  const validPages: PageRoute[] = [
    'home', 'games', 'apps', 'categories', 'trending', 'leaderboard', 'chat', 'favorites', 'library',
    'search', 'section', 'details', 'play', 'profile', 'settings', 'owner',
    'founder', 'about', 'contact', 'help', 'privacy', 'terms', '404',
  ];
  const resolved = validPages.includes(rawPage as PageRoute) ? (rawPage as PageRoute) : '404';
  const page: PageRoute = resolved === 'apps' ? 'games' : resolved;
  return {
    page,
    id: params.get('id') || undefined,
    category: params.get('category') || undefined,
    section: params.get('section') || undefined,
    query: params.get('q') || undefined,
  };
}

function buildUrlFromRoute(route: RouteState): string {
  const params = new URLSearchParams();
  if (route.page !== 'home') params.set('page', route.page);
  if (route.id) params.set('id', route.id);
  if (route.category) params.set('category', route.category);
  if (route.section) params.set('section', route.section);
  if (route.query) params.set('q', route.query);
  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

const LOCAL_THEME_KEY = 'xrate_theme';
const LOCAL_LANG_KEY = 'xrate_lang';
const LOCAL_SEARCHES_KEY = 'xrate_recent_searches';
const LOCAL_CATALOG_CACHE_KEY = 'xrate_catalog_cache_v1';

interface CatalogCachePayload {
  savedAt: number;
  siteSettings?: SiteSettings;
  categories?: Category[];
  items?: CatalogItem[];
}

function readCatalogCache(): CatalogCachePayload | null {
  try {
    const raw = localStorage.getItem(LOCAL_CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CatalogCachePayload;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCatalogCache(payload: {
  siteSettings: SiteSettings;
  categories: Category[];
  items: CatalogItem[];
}): void {
  try {
    // Strip oversized inline data URLs before caching so localStorage stays tiny & fast
    const trimUrl = (u?: string) => (u && u.startsWith('data:') && u.length > 60_000 ? '' : u || '');
    const slimItems = payload.items.slice(0, 60).map((it) => ({
      ...it,
      logoUrl: trimUrl(it.logoUrl),
      coverUrl: trimUrl(it.coverUrl),
      thumbnailUrl: trimUrl(it.thumbnailUrl),
      screenshots: [],
    }));
    const slimSettings: SiteSettings = {
      ...payload.siteSettings,
      logoUrl: trimUrl(payload.siteSettings.logoUrl),
      heroImageUrl: trimUrl(payload.siteSettings.heroImageUrl),
      founderProfile: payload.siteSettings.founderProfile
        ? {
            ...payload.siteSettings.founderProfile,
            avatarUrl: trimUrl(payload.siteSettings.founderProfile.avatarUrl),
          }
        : undefined,
    };
    const record: CatalogCachePayload = {
      savedAt: Date.now(),
      siteSettings: slimSettings,
      categories: payload.categories.slice(0, 50),
      items: slimItems,
    };
    localStorage.setItem(LOCAL_CATALOG_CACHE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const cachedCatalogRef = React.useRef<CatalogCachePayload | null | undefined>(undefined);
  if (cachedCatalogRef.current === undefined) {
    cachedCatalogRef.current = readCatalogCache();
  }
  const initialCache = cachedCatalogRef.current;
  const hasCachedItems = Boolean(initialCache?.items && initialCache.items.length > 0);

  const [route, setRoute] = useState<RouteState>(() => parseRouteFromUrl());
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [publicProfile, setPublicProfile] = useState<UserPublic | null>(null);
  const [privateProfile, setPrivateProfile] = useState<UserPrivate | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRoleRecord | null>(null);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    initialCache?.siteSettings ?? DEFAULT_SITE_SETTINGS,
  );
  const [categories, setCategories] = useState<Category[]>(
    initialCache?.categories && initialCache.categories.length > 0
      ? initialCache.categories
      : DEFAULT_CATEGORIES,
  );
  const [items, setItems] = useState<CatalogItem[]>(
    hasCachedItems ? initialCache!.items! : [],
  );
  const [allItemsForAdmin, setAllItemsForAdmin] = useState<CatalogItem[]>([]);
  const [dataLoading, setDataLoading] = useState(!hasCachedItems);
  const [isUsingStarterPreview, setIsUsingStarterPreview] = useState(false);
  const [activeCounts, setActiveCounts] = useState<Record<string, number>>({});
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [notifClockMs, setNotifClockMs] = useState<number>(() => Date.now());

  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [playHistory, setPlayHistory] = useState<PlayHistoryRecord[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_SEARCHES_KEY);
      return saved ? (JSON.parse(saved) as string[]).slice(0, 8) : [];
    } catch {
      return [];
    }
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(LOCAL_THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [lang, setLang] = useState<'bn' | 'en'>(() => {
    try {
      return localStorage.getItem(LOCAL_LANG_KEY) === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });
  const [aiBotOpen, setAiBotOpen] = useState(false);
  const [aiBotPrefill, setAiBotPrefill] = useState('');
  const [commentsModalItem, setCommentsModalItem] = useState<CatalogItem | null>(null);
  const [previewSeason, setPreviewSeason] = useState<SeasonEffect | null>(null);
  const [previewSeasonSound, setPreviewSeasonSound] = useState<boolean | null>(null);
  const [soundEnabled, setSoundState] = useState<boolean>(() => isSoundEnabled());
  const routeStackRef = React.useRef<RouteState[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  // Held strictly in React memory — never persisted to localStorage or sessionStorage
  const [adminGateToken, setAdminGateToken] = useState<string | null>(null);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((next: RouteState) => {
    const normalized: RouteState = next.page === 'apps' ? { ...next, page: 'games' } : next;
    setRoute((prev) => {
      routeStackRef.current = [...routeStackRef.current.slice(-24), prev];
      return normalized;
    });
    const url = buildUrlFromRoute(normalized);
    window.history.pushState(normalized, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    playClick();
  }, []);

  const goBack = useCallback(() => {
    playBack();
    const prev = routeStackRef.current.pop();
    if (prev) {
      setRoute(prev);
      const url = buildUrlFromRoute(prev);
      window.history.replaceState(prev, '', url);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const homeRoute: RouteState = { page: 'home' };
    setRoute(homeRoute);
    window.history.replaceState(homeRoute, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goHome = useCallback(() => navigate({ page: 'home' }), [navigate]);

  useEffect(() => {
    unlockAudioOnFirstGesture();
  }, []);

  useEffect(() => {
    const handlePop = () => {
      routeStackRef.current.pop();
      setRoute(parseRouteFromUrl());
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  // Apply theme & language to document element
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(LOCAL_THEME_KEY, theme);
    } catch {
      // ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LOCAL_LANG_KEY, lang);
    } catch {
      // ignore storage error
    }
  }, [lang]);

  // Apply live branding colors, theme preset, title, and favicon
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.xrTheme = siteSettings.themeStyle || 'rainbow';
    if (isHexColor(siteSettings.primaryColor)) {
      root.style.setProperty('--xr-primary', siteSettings.primaryColor);
    }
    if (isHexColor(siteSettings.secondaryColor)) {
      root.style.setProperty('--xr-secondary', siteSettings.secondaryColor);
    }
    const pageTitle =
      route.page === 'owner'
        ? `${siteSettings.brandName} Owner Panel`
        : `${siteSettings.brandName} – Online Games`;
    document.title = pageTitle;

    if (siteSettings.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = siteSettings.faviconUrl;
    }
  }, [siteSettings, route.page]);

  // Log one real daily view per browser session (no redundant testConnection read)
  useEffect(() => {
    void recordDailyStat('views');
  }, []);

  const isOwner = useMemo(() => {
    if (!firebaseUser) return false;
    if (firebaseUser.emailVerified && isBootstrappedOwnerEmail(firebaseUser.email)) return true;
    return adminRole?.role === 'owner';
  }, [firebaseUser, adminRole]);

  const isStaff = useMemo(() => {
    if (isOwner) return true;
    return Boolean(adminRole);
  }, [isOwner, adminRole]);

  const hasPerm = useCallback(
    (perm: keyof AdminPermissions) => {
      if (isOwner) return true;
      return Boolean(adminRole?.permissions?.[perm]);
    },
    [isOwner, adminRole],
  );

  const actorInfo = useMemo(() => {
    if (!firebaseUser || !isStaff) return null;
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email ?? '',
      role: (isOwner ? 'owner' : adminRole?.role || 'moderator') as 'owner' | 'admin' | 'moderator',
    };
  }, [firebaseUser, isStaff, isOwner, adminRole]);

  const refreshProfile = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const synced = await syncUserProfile(user);
      setPublicProfile(synced.publicProfile);
      setPrivateProfile(synced.privateProfile);
      setAdminRole(synced.adminRole);
      if (synced.privateProfile.themePref) {
        setTheme(synced.privateProfile.themePref);
      }
      if (synced.privateProfile.recentSearches?.length) {
        setRecentSearches(synced.privateProfile.recentSearches);
      }
    } catch (error) {
      console.warn('Profile sync failed:', error);
    }
  }, []);

  const patchItemStats = useCallback(
    (
      itemId: string,
      patch: Partial<Pick<CatalogItem, 'avgRating' | 'ratingCount' | 'likesCount' | 'favoritesCount' | 'totalPlays'>>,
    ) => {
      setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
      setAllItemsForAdmin((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
    },
    [],
  );

  const hasLiveItemsRef = React.useRef(hasCachedItems);
  useEffect(() => {
    hasLiveItemsRef.current = !isUsingStarterPreview && items.length > 0;
  }, [isUsingStarterPreview, items.length]);

  const refreshCatalog = useCallback(
    async (options?: { background?: boolean }) => {
      const silent = Boolean(options?.background);
      if (!silent) {
        setDataLoading(true);
      }
      try {
        const [remoteSettings, remoteCats, remoteItems] = await Promise.all([
          fetchSiteSettings().catch(() => null),
          fetchCategories().catch(() => []),
          fetchItems(false).catch(() => []),
        ]);

        const nextSettings = remoteSettings ?? DEFAULT_SITE_SETTINGS;
        const nextCats =
          remoteCats.length > 0
            ? remoteCats.filter((c) => c.type !== 'app')
            : DEFAULT_CATEGORIES;

        if (remoteSettings) setSiteSettings(remoteSettings);
        if (remoteCats.length > 0 || !hasLiveItemsRef.current) {
          setCategories(nextCats);
        }

        const gameOnlyRemote = remoteItems.filter((it) => it.itemType === 'game');
        if (gameOnlyRemote.length > 0) {
          setItems(gameOnlyRemote);
          setIsUsingStarterPreview(false);
          writeCatalogCache({
            siteSettings: nextSettings,
            categories: nextCats,
            items: gameOnlyRemote,
          });
        } else {
          const firestoreResponded = Boolean(remoteSettings) || remoteCats.length > 0;
          if (!hasLiveItemsRef.current || firestoreResponded) {
            setItems(
              STARTER_CATALOG_ITEMS.filter((item) => item.itemType === 'game').map((item) => ({
                ...item,
              })),
            );
            setIsUsingStarterPreview(true);
          }
        }
      } finally {
        setDataLoading(false);
      }

      // Non-blocking background fetches (never delay entering the site!)
      void fetchActiveSessionCounts().then((counts) => setActiveCounts(counts));
      if (auth.currentUser && isStaff) {
        void fetchItems(true)
          .then((adminList) => setAllItemsForAdmin(adminList))
          .catch(() => {});
      }
    },
    [isStaff],
  );

  const refreshActiveCounts = useCallback(async () => {
    const counts = await fetchActiveSessionCounts();
    setActiveCounts(counts);
  }, []);

  useEffect(() => {
    if (isUsingStarterPreview) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshActiveCounts();
      }
    }, 60_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshActiveCounts();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [isUsingStarterPreview, refreshActiveCounts]);

  // Auth listener — marks authReady immediately and hydrates profile/interactions in parallel
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (user) {
        void Promise.all([
          syncUserProfile(user).catch((error) => {
            console.warn('Initial user profile sync error:', error);
            return null;
          }),
          fetchUserInteractions(user.uid).catch(() => ({
            likedIds: [] as string[],
            favorites: [] as FavoriteRecord[],
            history: [] as PlayHistoryRecord[],
          })),
          fetchNotifications(user.uid).catch(() => [] as NotificationRecord[]),
        ]).then(([synced, interactions, notifs]) => {
          if (synced) {
            setPublicProfile(synced.publicProfile);
            setPrivateProfile(synced.privateProfile);
            setAdminRole(synced.adminRole);
            if (synced.privateProfile.themePref) {
              setTheme(synced.privateProfile.themePref);
            }
            if (synced.privateProfile.recentSearches?.length) {
              setRecentSearches(synced.privateProfile.recentSearches);
            }
          }
          setLikedIds(new Set(interactions.likedIds));
          setFavorites(interactions.favorites);
          setPlayHistory(interactions.history);
          setNotifications(notifs);
        });
      } else {
        setPublicProfile(null);
        setPrivateProfile(null);
        setAdminRole(null);
        setAllItemsForAdmin([]);
        setLikedIds(new Set());
        setFavorites([]);
        setPlayHistory([]);
        void fetchNotifications()
          .then((notifs) => setNotifications(notifs))
          .catch(() => {});
      }
    });
    return unsub;
  }, []);

  // Load public catalog immediately on boot (in parallel with Auth — zero waterfall!)
  const bootFetchedRef = React.useRef(false);
  useEffect(() => {
    if (bootFetchedRef.current) return;
    bootFetchedRef.current = true;
    void refreshCatalog({ background: hasCachedItems });
  }, [hasCachedItems, refreshCatalog]);

  // Automatically re-sync catalog and signed-in profile when internet connectivity returns
  useEffect(() => {
    const handleOnline = () => {
      void refreshCatalog({ background: true });
      if (auth.currentUser) {
        void refreshProfile();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [refreshCatalog, refreshProfile]);

  // Fetch admin catalog in background only once staff role becomes known
  useEffect(() => {
    if (auth.currentUser && isStaff) {
      void fetchItems(true)
        .then((adminList) => setAllItemsForAdmin(adminList))
        .catch(() => {});
    }
  }, [isStaff, firebaseUser?.uid]);

  const favoritedIds = useMemo(() => new Set(favorites.map((f) => f.itemId)), [favorites]);

  // Tick once a minute so auto-expiring notices disappear without a manual reload
  useEffect(() => {
    const timer = window.setInterval(() => setNotifClockMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleNotifications = useMemo(
    () =>
      notifications
        .filter((n) => !n.expiresAtMs || n.expiresAtMs <= 0 || n.expiresAtMs > notifClockMs)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
    [notifications, notifClockMs],
  );

  const unreadNotifCount = useMemo(() => {
    const lastRead = privateProfile?.lastReadNotifMs ?? 0;
    return visibleNotifications.filter((n) => toMillis(n.createdAt) > lastRead).length;
  }, [visibleNotifications, privateProfile?.lastReadNotifMs]);

  const refreshNotifications = useCallback(async () => {
    try {
      const list = await fetchNotifications(firebaseUser?.uid);
      setNotifications(list);
      setNotifClockMs(Date.now());
    } catch {
      // ignore transient error
    }
  }, [firebaseUser?.uid]);

  const markNotificationsRead = useCallback(async () => {
    if (!firebaseUser) return;
    const now = Date.now();
    setPrivateProfile((prev) => (prev ? { ...prev, lastReadNotifMs: now } : prev));
    try {
      await updateOwnPrivatePrefs(firebaseUser.uid, { lastReadNotifMs: now });
    } catch {
      // ignore non-critical error
    }
  }, [firebaseUser]);

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      setAuthPromptOpen(false);
      showToast(lang === 'bn' ? 'X Rate-এ সফলভাবে লগইন হয়েছে!' : 'Signed in to X Rate.', 'success');
    } catch (error) {
      recordAppIssue('auth', error);
      showToast(getFriendlyAuthErrorMessage(error, lang), 'error');
    }
  }, [lang, showToast]);

  const signOutUser = useCallback(async () => {
    try {
      await logOut();
      showToast(lang === 'bn' ? 'সফলভাবে লগ আউট হয়েছে।' : 'Signed out.', 'info');
      if (route.page === 'owner' || route.page === 'profile' || route.page === 'settings') {
        navigate({ page: 'home' });
      }
    } catch (error) {
      recordAppIssue('auth', error);
      showToast(getFriendlyErrorMessage(error, 'Could not sign out.'), 'error');
    }
  }, [lang, navigate, route.page, showToast]);

  const switchGoogleAccount = useCallback(async () => {
    try {
      await logOut();
      await signInWithGoogle();
      showToast(
        lang === 'bn' ? 'নতুন জিমেইল অ্যাকাউন্ট দিয়ে লগইন হয়েছে!' : 'Switched Google account successfully!',
        'success',
      );
    } catch (error) {
      recordAppIssue('auth', error);
      showToast(getFriendlyAuthErrorMessage(error, lang), 'error');
    }
  }, [lang, showToast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (firebaseUser) {
        void updateOwnPrivatePrefs(firebaseUser.uid, { themePref: next }).catch(() => {});
      }
      return next;
    });
  }, [firebaseUser]);

  const toggleLang = useCallback(() => {
    playClick();
    setLang((prev) => (prev === 'bn' ? 'en' : 'bn'));
  }, []);

  const toggleSound = useCallback(() => {
    setSoundState((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      if (next) {
        window.setTimeout(() => playSuccess(), 30);
      } else {
        stopSeasonAmbience();
      }
      return next;
    });
  }, []);

  const openAiBot = useCallback((prefill?: string) => {
    playBotPop();
    if (prefill && prefill.trim()) {
      setAiBotPrefill(prefill.trim());
    }
    setAiBotOpen(true);
  }, []);

  const closeAiBot = useCallback(() => setAiBotOpen(false), []);
  const clearAiBotPrefill = useCallback(() => setAiBotPrefill(''), []);
  const openGameComments = useCallback((item: CatalogItem) => {
    playClick();
    setCommentsModalItem(item);
  }, []);
  const closeGameComments = useCallback(() => setCommentsModalItem(null), []);

  const addRecentSearch = useCallback(
    (q: string) => {
      const clean = q.trim().slice(0, 60);
      if (!clean) return;
      setRecentSearches((prev) => {
        const next = [clean, ...prev.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
        try {
          localStorage.setItem(LOCAL_SEARCHES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        if (firebaseUser) {
          void updateOwnPrivatePrefs(firebaseUser.uid, { recentSearches: next }).catch(() => {});
        }
        return next;
      });
    },
    [firebaseUser],
  );

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(LOCAL_SEARCHES_KEY);
    } catch {
      // ignore
    }
    if (firebaseUser) {
      void updateOwnPrivatePrefs(firebaseUser.uid, { recentSearches: [] }).catch(() => {});
    }
  }, [firebaseUser]);

  const handleToggleLike = useCallback(
    async (item: CatalogItem) => {
      if (!firebaseUser) {
        setAuthPromptOpen(true);
        return;
      }
      if (publicProfile?.suspended) {
        showToast('Your account is suspended from interactions.', 'error');
        return;
      }
      if (isUsingStarterPreview) {
        showToast('Publish starter listings from the X Rate Owner Panel to save likes.', 'info');
        return;
      }
      const currentlyLiked = likedIds.has(item.id);
      try {
        await toggleLike(firebaseUser.uid, item.id, currentlyLiked);
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (currentlyLiked) next.delete(item.id);
          else next.add(item.id);
          return next;
        });
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? { ...it, likesCount: Math.max(0, it.likesCount + (currentlyLiked ? -1 : 1)) }
              : it,
          ),
        );
        if (!currentlyLiked) playLike();
      } catch (error) {
        recordAppIssue('database', error);
        showToast(getFriendlyErrorMessage(error, 'Could not update like.'), 'error');
      }
    },
    [firebaseUser, isUsingStarterPreview, likedIds, publicProfile?.suspended, showToast],
  );

  const handleToggleFavorite = useCallback(
    async (item: CatalogItem) => {
      if (!firebaseUser) {
        setAuthPromptOpen(true);
        return;
      }
      if (publicProfile?.suspended) {
        showToast('Your account is suspended from interactions.', 'error');
        return;
      }
      if (isUsingStarterPreview) {
        showToast('Publish starter listings from the X Rate Owner Panel to save favorites.', 'info');
        return;
      }
      const currentlyFav = favoritedIds.has(item.id);
      try {
        await toggleFavorite(firebaseUser.uid, item, currentlyFav);
        if (currentlyFav) {
          setFavorites((prev) => prev.filter((f) => f.itemId !== item.id));
          showToast(`Removed ${item.title} from favorites.`, 'info');
        } else {
          setFavorites((prev) => [
            {
              id: `${firebaseUser.uid}_${item.id}`,
              userId: firebaseUser.uid,
              itemId: item.id,
              itemType: item.itemType,
              title: item.title,
              thumbnailUrl: item.thumbnailUrl,
              categoryName: item.categoryName,
              fallbackTheme: item.fallbackTheme,
            },
            ...prev,
          ]);
          showToast(`Saved ${item.title} to favorites.`, 'success');
          playLike();
        }
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? { ...it, favoritesCount: Math.max(0, it.favoritesCount + (currentlyFav ? -1 : 1)) }
              : it,
          ),
        );
      } catch (error) {
        recordAppIssue('database', error);
        showToast(getFriendlyErrorMessage(error, 'Could not update favorites.'), 'error');
      }
    },
    [favoritedIds, firebaseUser, isUsingStarterPreview, publicProfile?.suspended, showToast],
  );

  // Real, quota-efficient active time tracker for Player Level & XP (flushes every 2m or when tab hides >= 30s)
  useEffect(() => {
    if (!firebaseUser) return;
    let accruedSeconds = 0;
    let lastTick = Date.now();
    let flushing = false;

    const flushProgress = async (minSeconds = 30) => {
      if (flushing || accruedSeconds < minSeconds) return;
      const secsToFlush = Math.min(300, Math.floor(accruedSeconds));
      const xpEarned = Math.max(1, Math.floor(secsToFlush / 15)); // 4 XP per active minute
      accruedSeconds -= secsToFlush;
      flushing = true;
      try {
        const updated = await recordPlayerActivityProgress(firebaseUser.uid, {
          seconds: secsToFlush,
          xp: xpEarned,
          photoUrl: firebaseUser.photoURL ?? '',
          displayName: firebaseUser.displayName ?? '',
        });
        if (updated) {
          setPublicProfile(updated);
        }
      } finally {
        flushing = false;
      }
    };

    const tick = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.min(30, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;
      if (document.visibilityState === 'visible') {
        accruedSeconds += elapsed;
        if (accruedSeconds >= 120) {
          void flushProgress(60);
        }
      }
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushProgress(30);
      } else {
        lastTick = Date.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
      void flushProgress(30);
    };
  }, [firebaseUser]);

  const value: AppContextValue = {
    route,
    navigate,
    goBack,
    goHome,
    authReady,
    firebaseUser,
    publicProfile,
    privateProfile,
    adminRole,
    isOwner,
    isStaff,
    hasPerm,
    signIn,
    signOutUser,
    switchGoogleAccount,
    refreshProfile,
    siteSettings,
    categories,
    items,
    allItemsForAdmin,
    dataLoading,
    isUsingStarterPreview,
    activeCounts,
    notifications: visibleNotifications,
    unreadNotifCount,
    markNotificationsRead,
    refreshNotifications,
    refreshCatalog,
    refreshActiveCounts,
    patchItemStats,
    likedIds,
    favorites,
    favoritedIds,
    playHistory,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    handleToggleLike,
    handleToggleFavorite,
    theme,
    toggleTheme,
    lang,
    toggleLang,
    soundEnabled,
    toggleSound,
    aiBotOpen,
    aiBotPrefill,
    openAiBot,
    closeAiBot,
    clearAiBotPrefill,
    commentsModalItem,
    openGameComments,
    closeGameComments,
    previewSeason,
    setPreviewSeason,
    previewSeasonSound,
    setPreviewSeasonSound,
    toasts,
    showToast,
    dismissToast,
    authPromptOpen,
    openAuthPrompt: () => setAuthPromptOpen(true),
    closeAuthPrompt: () => setAuthPromptOpen(false),
    adminGateToken,
    setAdminGateToken,
    actorInfo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
