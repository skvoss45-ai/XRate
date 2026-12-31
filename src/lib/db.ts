import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SITE_SETTINGS,
  FULL_OWNER_PERMISSIONS,
  STARTER_CATALOG_ITEMS,
} from './catalogDefaults';
import {
  consumePendingDisplayName,
  consumePendingPhotoUrl,
  db,
  handleFirestoreError,
  isBootstrappedOwnerEmail,
  isFirestoreOfflineError,
  OperationType,
} from './firebase';
import { moderateComment } from './commentModeration';
import { computeLevelFromXp } from './progression';
import { isSafeImageUrl, makeSafeId, sanitizeHref, slugify, toMillis } from './utils';
import type {
  AdminPermissions,
  AdminRoleRecord,
  AuditLogRecord,
  CatalogItem,
  Category,
  ContactMessageRecord,
  DailyStatRecord,
  FavoriteRecord,
  GameScoreRecord,
  NotificationRecord,
  PlayHistoryRecord,
  ReportRecord,
  ReviewRecord,
  SeasonEffect,
  SiteSettings,
  SiteThemeStyle,
  UserPrivate,
  UserPublic,
} from '../types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

const VALID_THEME_STYLES: SiteThemeStyle[] = [
  'rainbow',
  'purple_blue',
  'ocean',
  'sunset',
  'emerald',
  'classic',
];

const VALID_SEASON_EFFECTS: SeasonEffect[] = [
  'none',
  'winter',
  'monsoon',
  'autumn',
  'spring',
  'summer',
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function recordDailyStat(
  field: 'views' | 'plays' | 'likes' | 'favorites',
): Promise<void> {
  const dateKey = getTodayDateKey();
  if (field === 'views') {
    const seenKey = `xrate_view_logged_${dateKey}`;
    try {
      if (sessionStorage.getItem(seenKey)) return;
      sessionStorage.setItem(seenKey, '1');
    } catch {
      // ignore storage issues
    }
  }
  try {
    await setDoc(
      doc(db, 'daily_stats', dateKey),
      {
        dateKey,
        views: field === 'views' ? increment(1) : increment(0),
        plays: field === 'plays' ? increment(1) : increment(0),
        likes: field === 'likes' ? increment(1) : increment(0),
        favorites: field === 'favorites' ? increment(1) : increment(0),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch {
    // Non-critical analytics write — never interrupt user flows
  }
}

export async function fetchDailyStats(days = 30): Promise<DailyStatRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'daily_stats'), limit(60)));
    const rows: DailyStatRecord[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          dateKey: String(data.dateKey || d.id),
          views: Number(data.views) || 0,
          plays: Number(data.plays) || 0,
          likes: Number(data.likes) || 0,
          favorites: Number(data.favorites) || 0,
          updatedAt: data.updatedAt,
        };
      })
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return rows.slice(-Math.max(1, days));
  } catch {
    return [];
  }
}

export const SESSION_TTL_MS = 90_000;

function sanitizeUrlField(url: string | undefined): string {
  const val = (url ?? '').trim();
  if (!val) return '';
  const safe = sanitizeHref(val);
  return safe === '#' ? '' : safe.slice(0, 1024);
}

function sanitizeImageUrlField(url: string | undefined): string {
  const val = (url ?? '').trim();
  if (!val) return '';
  if (!isSafeImageUrl(val)) return '';
  return val.slice(0, 180_000);
}

// ---- Site Settings ----
export async function fetchSiteSettings(): Promise<SiteSettings | null> {
  const path = 'site_settings/main';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const snap = await getDoc(doc(db, 'site_settings', 'main'));
      if (!snap.exists()) return null;
      const data = snap.data() as Partial<SiteSettings>;
      return {
        ...DEFAULT_SITE_SETTINGS,
        ...data,
        sections: { ...DEFAULT_SITE_SETTINGS.sections, ...(data.sections ?? {}) },
        socialLinks: { ...DEFAULT_SITE_SETTINGS.socialLinks, ...(data.socialLinks ?? {}) },
        founderProfile: {
          ...DEFAULT_SITE_SETTINGS.founderProfile!,
          ...(data.founderProfile ?? {}),
          interests:
            Array.isArray(data.founderProfile?.interests) && data.founderProfile.interests.length > 0
              ? data.founderProfile.interests
              : DEFAULT_SITE_SETTINGS.founderProfile!.interests,
        },
      };
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        if (attempt === 0) {
          await sleep(1000);
          continue;
        }
        return null;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  }
  return null;
}

export async function saveSiteSettings(
  settings: SiteSettings,
  actor?: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  const path = 'site_settings/main';
  const payload = {
    brandName: settings.brandName.trim().slice(0, 60) || 'X Rate',
    logoText: settings.logoText.trim().slice(0, 24) || 'X RATE',
    logoSubtitle: settings.logoSubtitle.trim().slice(0, 80),
    logoUrl: sanitizeImageUrlField(settings.logoUrl),
    faviconUrl: sanitizeUrlField(settings.faviconUrl) || '/icon.svg',
    description: settings.description.trim().slice(0, 400),
    primaryColor: /^#[0-9a-fA-F]{6}$/.test(settings.primaryColor) ? settings.primaryColor : '#7C3AED',
    secondaryColor: /^#[0-9a-fA-F]{6}$/.test(settings.secondaryColor) ? settings.secondaryColor : '#2563EB',
    themeStyle: settings.themeStyle && VALID_THEME_STYLES.includes(settings.themeStyle) ? settings.themeStyle : 'rainbow',
    seasonEffect: settings.seasonEffect && VALID_SEASON_EFFECTS.includes(settings.seasonEffect) ? settings.seasonEffect : 'none',
    seasonSoundEnabled: settings.seasonSoundEnabled !== false,
    heroTitle: settings.heroTitle.trim().slice(0, 120),
    heroSubtitle: settings.heroSubtitle.trim().slice(0, 280),
    heroImageUrl: sanitizeImageUrlField(settings.heroImageUrl),
    heroGameId: settings.heroGameId.trim().slice(0, 128),
    heroCtaText: settings.heroCtaText.trim().slice(0, 40) || 'Play Now',
    maintenanceMode: Boolean(settings.maintenanceMode),
    contactEmail: settings.contactEmail.trim().slice(0, 160),
    footerNote: settings.footerNote.trim().slice(0, 240),
    sections: settings.sections,
    socialLinks: settings.socialLinks,
    founderProfile: {
      name: (settings.founderProfile?.name || 'SAHED').trim().slice(0, 60) || 'SAHED',
      role:
        (settings.founderProfile?.role || 'Founder & Creator of X RATE').trim().slice(0, 100) ||
        'Founder & Creator of X RATE',
      tagline: (settings.founderProfile?.tagline || 'PLAY BEYOND LIMITS').trim().slice(0, 60),
      avatarUrl: sanitizeImageUrlField(settings.founderProfile?.avatarUrl),
      bio: (settings.founderProfile?.bio || '').trim().slice(0, 1200),
      interests: Array.isArray(settings.founderProfile?.interests)
        ? settings.founderProfile.interests
            .map((x) => x.trim().slice(0, 80))
            .filter(Boolean)
            .slice(0, 12)
        : [],
      aboutPlatform: (settings.founderProfile?.aboutPlatform || '').trim().slice(0, 900),
      vision: (settings.founderProfile?.vision || '').trim().slice(0, 900),
      message: (settings.founderProfile?.message || '').trim().slice(0, 900),
      messageAttribution: (
        settings.founderProfile?.messageAttribution || '— SAHED, Founder & Creator, X RATE'
      )
        .trim()
        .slice(0, 120),
    },
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'site_settings', 'main'), payload);
    if (actor) {
      await logAuditAction(actor, 'update_site_settings', 'site_settings', 'main', `Updated branding and settings (${payload.brandName})`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Categories ----
export async function fetchCategories(): Promise<Category[]> {
  const path = 'categories';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const q = query(collection(db, path), orderBy('order', 'asc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        if (attempt === 0) {
          await sleep(1000);
          continue;
        }
        return [];
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
  return [];
}

export async function saveCategory(
  input: { id?: string; name: string; type: 'game' | 'app' | 'both'; description: string; iconName: string; order: number },
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<Category> {
  const isNew = !input.id;
  const id = input.id || makeSafeId(input.name);
  const path = `categories/${id}`;
  const slug = slugify(input.name);
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', id), {
        name: input.name.trim().slice(0, 48),
        slug,
        type: input.type,
        description: input.description.trim().slice(0, 240),
        iconName: input.iconName.trim().slice(0, 40) || 'Gamepad2',
        order: Number(input.order) || 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', id), {
        name: input.name.trim().slice(0, 48),
        slug,
        type: input.type,
        description: input.description.trim().slice(0, 240),
        iconName: input.iconName.trim().slice(0, 40) || 'Gamepad2',
        order: Number(input.order) || 1,
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditAction(actor, isNew ? 'create_category' : 'update_category', 'category', id, `${isNew ? 'Created' : 'Updated'} category ${input.name}`);
    return { id, name: input.name, slug, type: input.type, description: input.description, iconName: input.iconName, order: input.order };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCategory(
  categoryId: string,
  name: string,
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    await logAuditAction(actor, 'delete_category', 'category', categoryId, `Deleted category ${name}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Catalog Items (Games & Apps) ----
export async function fetchItems(includeUnpublished = false): Promise<CatalogItem[]> {
  const path = 'items';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const q = includeUnpublished
        ? query(collection(db, path), limit(200))
        : query(collection(db, path), where('published', '==', true), limit(150));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogItem, 'id'>) }));
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        if (attempt === 0) {
          await sleep(1000);
          continue;
        }
        return [];
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
  return [];
}

export async function fetchItemById(itemId: string): Promise<CatalogItem | null> {
  const path = `items/${itemId}`;
  try {
    const snap = await getDoc(doc(db, 'items', itemId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<CatalogItem, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCatalogItem(
  input: Omit<CatalogItem, 'id' | 'slug' | 'avgRating' | 'ratingCount' | 'likesCount' | 'favoritesCount' | 'totalPlays' | 'activePlayers' | 'createdAt' | 'updatedAt'> & { id?: string },
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<string> {
  const isNew = !input.id;
  const id = input.id || makeSafeId(input.title);
  const path = `items/${id}`;
  const commonData = {
    title: input.title.trim().slice(0, 80),
    slug: slugify(input.title),
    itemType: input.itemType,
    publishMethod: input.publishMethod,
    shortDescription: input.shortDescription.trim().slice(0, 220),
    fullDescription: input.fullDescription.trim().slice(0, 4000),
    developerName: input.developerName.trim().slice(0, 80) || 'X Rate Studio',
    developerId: (input.developerId || actor.uid).slice(0, 128),
    aiToolOrigin: (input.aiToolOrigin || 'Other').slice(0, 48),
    categoryId: input.categoryId.slice(0, 128),
    categoryName: input.categoryName.slice(0, 48),
    tags: input.tags.map((t) => t.trim().slice(0, 32)).filter(Boolean).slice(0, 8),
    supportedDevices: input.supportedDevices.slice(0, 6),
    thumbnailUrl: sanitizeImageUrlField(input.thumbnailUrl),
    logoUrl: sanitizeImageUrlField(input.logoUrl),
    coverUrl: sanitizeImageUrlField(input.coverUrl),
    screenshots: input.screenshots.map((u) => sanitizeImageUrlField(u)).filter(Boolean).slice(0, 12),
    launchUrl: sanitizeUrlField(input.launchUrl),
    downloadUrl: sanitizeUrlField(input.downloadUrl),
    fileSizeLabel: input.fileSizeLabel.trim().slice(0, 32),
    versionLabel: input.versionLabel.trim().slice(0, 32) || '1.0',
    releaseStatus: input.releaseStatus,
    published: Boolean(input.published),
    featured: Boolean(input.featured),
    isRecommended: Boolean(input.isRecommended),
    fallbackTheme: input.fallbackTheme || 'nova',
    releaseDate: input.releaseDate || new Date().toISOString().slice(0, 10),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'items', id), {
        ...commonData,
        avgRating: 0,
        ratingCount: 0,
        likesCount: 0,
        favoritesCount: 0,
        totalPlays: 0,
        activePlayers: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'items', id), {
        ...commonData,
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditAction(
      actor,
      isNew ? `create_${input.itemType}` : `update_${input.itemType}`,
      input.itemType,
      id,
      `${isNew ? 'Published' : 'Updated'} ${input.itemType}: ${commonData.title}`,
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleItemField(
  itemId: string,
  field: 'published' | 'featured' | 'isRecommended',
  value: boolean,
  title: string,
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      [field]: value,
      updatedAt: serverTimestamp(),
    });
    await logAuditAction(actor, `toggle_${field}`, 'item', itemId, `Set ${field}=${value} on ${title}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCatalogItem(
  itemId: string,
  title: string,
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'items', itemId));
    await logAuditAction(actor, 'delete_item', 'item', itemId, `Deleted listing: ${title}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Users & Auth Profile Sync ----
export async function syncUserProfile(user: User): Promise<{
  publicProfile: UserPublic;
  privateProfile: UserPrivate;
  adminRole: AdminRoleRecord | null;
}> {
  const uid = user.uid;
  const email = user.email ?? '';
  const isBootstrappedOwner = Boolean(user.emailVerified && isBootstrappedOwnerEmail(email));
  const pubRef = doc(db, 'users', uid);
  const privRef = doc(db, 'users_private', uid);
  const roleRef = doc(db, 'admin_roles', uid);

  const buildOfflineFallbackProfile = (fallbackName: string | null) => {
    const displayName = (fallbackName || user.displayName || email.split('@')[0] || 'Player').slice(0, 80);
    const username = (email.split('@')[0] || 'player').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48) || 'player';
    const initialRole = isBootstrappedOwner ? 'owner' : 'user';
    const photoUrl = sanitizeUrlField(user.photoURL ?? '');
    const publicProfile: UserPublic = {
      uid,
      username,
      displayName,
      photoUrl,
      role: initialRole,
      suspended: false,
      xp: 0,
      level: 1,
      totalTimeSeconds: 0,
      gamesPlayedCount: 0,
    };
    const privateProfile: UserPrivate = {
      uid,
      email,
      emailVerified: Boolean(user.emailVerified),
      notifNewGames: true,
      notifFeatured: true,
      notifAccount: true,
      themePref: 'light',
      recentSearches: [],
      lastReadNotifMs: 0,
    };
    const adminRole: AdminRoleRecord | null = isBootstrappedOwner
      ? {
          uid,
          email,
          role: 'owner',
          permissions: FULL_OWNER_PERMISSIONS,
          grantedBy: 'bootstrap',
        }
      : null;
    return { publicProfile, privateProfile, adminRole };
  };

  const pendingName = consumePendingDisplayName(uid);
  const pendingPhoto = consumePendingPhotoUrl(uid);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const [pubSnap, privSnap, roleSnap] = await Promise.all([
        getDoc(pubRef),
        getDoc(privRef),
        getDoc(roleRef).catch(() => null),
      ]);

      let publicProfile: UserPublic;
      if (!pubSnap.exists()) {
        const displayName = (pendingName || user.displayName || email.split('@')[0] || 'Player').slice(0, 80);
        const username = (email.split('@')[0] || 'player').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48) || 'player';
        const initialRole = isBootstrappedOwner ? 'owner' : 'user';
        const photoUrl = sanitizeImageUrlField(pendingPhoto || user.photoURL || '');
        await setDoc(pubRef, {
          uid,
          username,
          displayName,
          photoUrl,
          role: initialRole,
          suspended: false,
          xp: 0,
          level: 1,
          totalTimeSeconds: 0,
          gamesPlayedCount: 0,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        publicProfile = {
          uid,
          username,
          displayName,
          photoUrl,
          role: initialRole,
          suspended: false,
          xp: 0,
          level: 1,
          totalTimeSeconds: 0,
          gamesPlayedCount: 0,
        };
      } else {
        publicProfile = pubSnap.data() as UserPublic;
        const freshPhoto = sanitizeImageUrlField(pendingPhoto || user.photoURL || '');
        const patch: Record<string, unknown> = {};
        if (freshPhoto && !publicProfile.photoUrl) {
          patch.photoUrl = freshPhoto;
        }
        if (pendingName && publicProfile.displayName !== pendingName) {
          patch.displayName = pendingName.slice(0, 80);
        }
        if (Object.keys(patch).length > 0) {
          await updateDoc(pubRef, { ...patch, updatedAt: serverTimestamp() }).catch(() => {});
          publicProfile = {
            ...publicProfile,
            ...(typeof patch.photoUrl === 'string' ? { photoUrl: patch.photoUrl } : {}),
            ...(typeof patch.displayName === 'string' ? { displayName: patch.displayName } : {}),
          };
        }
      }

      let privateProfile: UserPrivate;
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid,
          email: email.slice(0, 180),
          emailVerified: Boolean(user.emailVerified),
          notifNewGames: true,
          notifFeatured: true,
          notifAccount: true,
          themePref: 'light',
          recentSearches: [],
          lastReadNotifMs: 0,
          updatedAt: serverTimestamp(),
        });
        privateProfile = {
          uid,
          email,
          emailVerified: Boolean(user.emailVerified),
          notifNewGames: true,
          notifFeatured: true,
          notifAccount: true,
          themePref: 'light',
          recentSearches: [],
          lastReadNotifMs: 0,
        };
      } else {
        privateProfile = privSnap.data() as UserPrivate;
      }

      let adminRole: AdminRoleRecord | null = roleSnap && roleSnap.exists() ? (roleSnap.data() as AdminRoleRecord) : null;

      if (isBootstrappedOwner && !adminRole) {
        const ownerDoc = {
          uid,
          email,
          role: 'owner' as const,
          permissions: FULL_OWNER_PERMISSIONS,
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(roleRef, ownerDoc);
        adminRole = { ...ownerDoc };
      }

      return { publicProfile, privateProfile, adminRole };
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        if (attempt === 0) {
          await sleep(1200);
          continue;
        }
        return buildOfflineFallbackProfile(pendingName);
      }
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }
  return buildOfflineFallbackProfile(pendingName);
}

export async function updateOwnPublicProfile(
  uid: string,
  updates: { username: string; displayName: string; photoUrl: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      username: updates.username.trim().slice(0, 48) || 'player',
      displayName: updates.displayName.trim().slice(0, 80) || 'Player',
      photoUrl: sanitizeImageUrlField(updates.photoUrl),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateOwnPrivatePrefs(
  uid: string,
  updates: Partial<Pick<UserPrivate, 'notifNewGames' | 'notifFeatured' | 'notifAccount' | 'themePref' | 'recentSearches' | 'lastReadNotifMs'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users_private', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users_private/${uid}`);
  }
}

// ---- User Interactions: Likes, Favorites, Ratings ----
export async function fetchUserInteractions(uid: string): Promise<{
  likedIds: string[];
  favorites: FavoriteRecord[];
  history: PlayHistoryRecord[];
}> {
  try {
    const [likesSnap, favsSnap, histSnap] = await Promise.all([
      getDocs(query(collection(db, 'likes'), where('userId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'favorites'), where('userId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'play_history'), where('userId', '==', uid), limit(100))),
    ]);
    return {
      likedIds: likesSnap.docs.map((d) => String(d.data().itemId)),
      favorites: favsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FavoriteRecord, 'id'>) })),
      history: histSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlayHistoryRecord, 'id'>) })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `likes/favorites/${uid}`);
  }
}

export async function toggleLike(uid: string, itemId: string, currentlyLiked: boolean): Promise<boolean> {
  const likeId = `${uid}_${itemId}`;
  const batch = writeBatch(db);
  const likeRef = doc(db, 'likes', likeId);
  const itemRef = doc(db, 'items', itemId);

  try {
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(itemRef, { likesCount: increment(-1) });
    } else {
      batch.set(likeRef, {
        userId: uid,
        itemId,
        createdAt: serverTimestamp(),
      });
      batch.update(itemRef, { likesCount: increment(1) });
    }
    await batch.commit();
    if (!currentlyLiked) void recordDailyStat('likes');
    return !currentlyLiked;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `likes/${likeId}`);
  }
}

export async function toggleFavorite(
  uid: string,
  item: CatalogItem,
  currentlyFavorited: boolean,
): Promise<boolean> {
  const favId = `${uid}_${item.id}`;
  const batch = writeBatch(db);
  const favRef = doc(db, 'favorites', favId);
  const itemRef = doc(db, 'items', item.id);

  try {
    if (currentlyFavorited) {
      batch.delete(favRef);
      batch.update(itemRef, { favoritesCount: increment(-1) });
    } else {
      batch.set(favRef, {
        userId: uid,
        itemId: item.id,
        itemType: item.itemType,
        title: item.title.slice(0, 80),
        thumbnailUrl: sanitizeUrlField(item.thumbnailUrl),
        categoryName: item.categoryName.slice(0, 48),
        fallbackTheme: item.fallbackTheme || 'nova',
        createdAt: serverTimestamp(),
      });
      batch.update(itemRef, { favoritesCount: increment(1) });
    }
    await batch.commit();
    if (!currentlyFavorited) void recordDailyStat('favorites');
    return !currentlyFavorited;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `favorites/${favId}`);
  }
}

export async function fetchUserRating(uid: string, itemId: string): Promise<number> {
  const ratingId = `${uid}_${itemId}`;
  try {
    const snap = await getDoc(doc(db, 'ratings', ratingId));
    return snap.exists() ? Number(snap.data().stars) || 0 : 0;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `ratings/${ratingId}`);
  }
}

export async function submitRating(
  uid: string,
  itemId: string,
  stars: number,
): Promise<{ avgRating: number; ratingCount: number }> {
  const boundedStars = Math.max(1, Math.min(5, Math.round(stars)));
  const ratingId = `${uid}_${itemId}`;
  const ratingRef = doc(db, 'ratings', ratingId);
  const itemRef = doc(db, 'items', itemId);

  try {
    const updated = await runTransaction(db, async (tx) => {
      const [itemSnap, ratingSnap] = await Promise.all([tx.get(itemRef), tx.get(ratingRef)]);
      if (!itemSnap.exists()) throw new Error('Listing not found.');
      const itemData = itemSnap.data();
      const oldAvg = Number(itemData.avgRating) || 0;
      const oldCount = Number(itemData.ratingCount) || 0;

      let newCount = oldCount;
      let newAvg = oldAvg;

      if (ratingSnap.exists()) {
        const oldStars = Number(ratingSnap.data().stars) || 0;
        const total = oldAvg * oldCount - oldStars + boundedStars;
        newAvg = oldCount > 0 ? Math.max(0, Math.min(5, Number((total / oldCount).toFixed(2)))) : boundedStars;
        tx.update(ratingRef, { stars: boundedStars, updatedAt: serverTimestamp() });
      } else {
        newCount = oldCount + 1;
        const total = oldAvg * oldCount + boundedStars;
        newAvg = Math.max(0, Math.min(5, Number((total / newCount).toFixed(2))));
        tx.set(ratingRef, {
          userId: uid,
          itemId,
          stars: boundedStars,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(itemRef, { avgRating: newAvg, ratingCount: newCount });
      return { avgRating: newAvg, ratingCount: newCount };
    });
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ratings/${ratingId}`);
  }
}

// ---- Reviews & Reports ----
export async function fetchItemReviews(itemId: string, includeHidden = false): Promise<ReviewRecord[]> {
  try {
    const q = includeHidden
      ? query(collection(db, 'reviews'), where('itemId', '==', itemId), limit(200))
      : query(collection(db, 'reviews'), where('itemId', '==', itemId), where('hidden', '==', false), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `reviews?itemId=${itemId}`);
  }
}

export async function fetchAllReviews(): Promise<ReviewRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchUserReviews(uid: string): Promise<ReviewRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), where('userId', '==', uid), where('hidden', '==', false), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `reviews?userId=${uid}`);
  }
}

export async function submitReview(input: {
  userId: string;
  username: string;
  userPhotoUrl: string;
  itemId: string;
  itemTitle: string;
  stars: number;
  comment: string;
  editReviewId?: string;
}): Promise<{
  review: ReviewRecord;
  ratingStats: { avgRating: number; ratingCount: number } | null;
}> {
  const safety = moderateComment(input.comment);
  if (!safety.ok) {
    throw new Error(safety.messageBn);
  }
  const isEdit = Boolean(input.editReviewId && input.editReviewId.trim());
  const reviewId = isEdit ? input.editReviewId!.trim() : doc(collection(db, 'reviews')).id;
  const ref = doc(db, 'reviews', reviewId);
  const cleanStars = Math.max(1, Math.min(5, Math.round(input.stars)));
  const cleanComment = input.comment.trim().slice(0, 1200);
  const cleanUsername = input.username.trim().slice(0, 48) || 'Player';
  const cleanPhotoUrl = sanitizeUrlField(input.userPhotoUrl);
  const cleanItemTitle = input.itemTitle.slice(0, 80);

  let savedReview: ReviewRecord;
  try {
    if (isEdit) {
      await updateDoc(ref, {
        stars: cleanStars,
        comment: cleanComment,
        username: cleanUsername,
        userPhotoUrl: cleanPhotoUrl,
        updatedAt: serverTimestamp(),
      });
      savedReview = {
        id: reviewId,
        userId: input.userId,
        username: cleanUsername,
        userPhotoUrl: cleanPhotoUrl,
        itemId: input.itemId,
        itemTitle: cleanItemTitle,
        stars: cleanStars,
        comment: cleanComment,
        likesCount: 0,
        reportedCount: 0,
        hidden: false,
        updatedAt: new Date(),
      };
    } else {
      await setDoc(ref, {
        userId: input.userId,
        username: cleanUsername,
        userPhotoUrl: cleanPhotoUrl,
        itemId: input.itemId,
        itemTitle: cleanItemTitle,
        stars: cleanStars,
        comment: cleanComment,
        likesCount: 0,
        reportedCount: 0,
        hidden: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      savedReview = {
        id: reviewId,
        userId: input.userId,
        username: cleanUsername,
        userPhotoUrl: cleanPhotoUrl,
        itemId: input.itemId,
        itemTitle: cleanItemTitle,
        stars: cleanStars,
        comment: cleanComment,
        likesCount: 0,
        reportedCount: 0,
        hidden: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
  }

  // Update rating aggregate independently so transient rating contention never blocks a saved comment
  let ratingStats: { avgRating: number; ratingCount: number } | null = null;
  try {
    ratingStats = await submitRating(input.userId, input.itemId, cleanStars);
  } catch (ratingErr) {
    console.warn('Rating aggregate update skipped after comment save:', ratingErr);
  }

  return { review: savedReview, ratingStats };
}

export async function deleteOwnReview(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function toggleReviewLike(uid: string, reviewId: string, currentlyLiked: boolean): Promise<boolean> {
  const rlId = `${uid}_${reviewId}`;
  const batch = writeBatch(db);
  const rlRef = doc(db, 'review_likes', rlId);
  const revRef = doc(db, 'reviews', reviewId);
  try {
    if (currentlyLiked) {
      batch.delete(rlRef);
      batch.update(revRef, { likesCount: increment(-1) });
    } else {
      batch.set(rlRef, { userId: uid, reviewId, createdAt: serverTimestamp() });
      batch.update(revRef, { likesCount: increment(1) });
    }
    await batch.commit();
    return !currentlyLiked;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `review_likes/${rlId}`);
  }
}

export async function fetchUserReviewLikes(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'review_likes'), where('userId', '==', uid), limit(200)));
    return snap.docs.map((d) => String(d.data().reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'review_likes');
  }
}

export async function moderateReview(
  reviewId: string,
  action: 'hide' | 'restore' | 'delete',
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  try {
    if (action === 'delete') {
      await deleteDoc(doc(db, 'reviews', reviewId));
    } else {
      await updateDoc(doc(db, 'reviews', reviewId), {
        hidden: action === 'hide',
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditAction(actor, `review_${action}`, 'review', reviewId, `${action} review ${reviewId}`);
  } catch (error) {
    handleFirestoreError(error, action === 'delete' ? OperationType.DELETE : OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function submitReport(input: {
  reporterUid: string;
  targetType: 'review' | 'item' | 'user';
  targetId: string;
  reason: ReportRecord['reason'];
  details: string;
}): Promise<void> {
  const id = makeSafeId('rpt');
  try {
    await setDoc(doc(db, 'reports', id), {
      reporterUid: input.reporterUid,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details.trim().slice(0, 500),
      status: 'open',
      resolvedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (input.targetType === 'review') {
      await updateDoc(doc(db, 'reviews', input.targetId), { reportedCount: increment(1) }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

export async function fetchReports(): Promise<ReportRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reports'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function resolveReport(
  reportId: string,
  status: 'resolved' | 'dismissed',
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      resolvedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await logAuditAction(actor, `report_${status}`, 'report', reportId, `Marked report ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

// ---- Live Play Sessions & History (Real Heartbeats, Zero Fake Numbers) ----
export async function startPlaySession(uid: string, item: CatalogItem): Promise<void> {
  const sessionId = `${uid}_${item.id}`;
  const historyId = `${uid}_${item.id}`;
  const sessionRef = doc(db, 'play_sessions', sessionId);
  const historyRef = doc(db, 'play_history', historyId);
  const itemRef = doc(db, 'items', item.id);
  const expiresAtMs = Date.now() + SESSION_TTL_MS;

  try {
    const [histSnap, sessionSnap] = await Promise.all([getDoc(historyRef), getDoc(sessionRef)]);
    const batch = writeBatch(db);
    if (sessionSnap.exists()) {
      batch.update(sessionRef, {
        lastHeartbeatAt: serverTimestamp(),
        expiresAtMs,
      });
    } else {
      batch.set(sessionRef, {
        userId: uid,
        itemId: item.id,
        startedAt: serverTimestamp(),
        lastHeartbeatAt: serverTimestamp(),
        expiresAtMs,
      });
    }
    batch.update(itemRef, { totalPlays: increment(1) });
    if (histSnap.exists()) {
      batch.update(historyRef, {
        playCount: increment(1),
        title: item.title.slice(0, 80),
        thumbnailUrl: sanitizeUrlField(item.thumbnailUrl),
        categoryName: item.categoryName.slice(0, 48),
        fallbackTheme: item.fallbackTheme || 'nova',
        lastPlayedAt: serverTimestamp(),
      });
    } else {
      batch.set(historyRef, {
        userId: uid,
        itemId: item.id,
        itemType: item.itemType,
        title: item.title.slice(0, 80),
        thumbnailUrl: sanitizeUrlField(item.thumbnailUrl),
        categoryName: item.categoryName.slice(0, 48),
        fallbackTheme: item.fallbackTheme || 'nova',
        playCount: 1,
        lastPlayedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    void recordDailyStat('plays');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `play_sessions/${sessionId}`);
  }
}

export async function heartbeatPlaySession(uid: string, itemId: string): Promise<void> {
  const sessionId = `${uid}_${itemId}`;
  try {
    await updateDoc(doc(db, 'play_sessions', sessionId), {
      lastHeartbeatAt: serverTimestamp(),
      expiresAtMs: Date.now() + SESSION_TTL_MS,
    });
  } catch {
    // Session may have been cleaned up on exit
  }
}

export async function endPlaySession(uid: string, itemId: string): Promise<void> {
  const sessionId = `${uid}_${itemId}`;
  try {
    await deleteDoc(doc(db, 'play_sessions', sessionId));
  } catch {
    // Ignore if already removed
  }
}

export async function fetchActiveSessionCounts(): Promise<Record<string, number>> {
  try {
    const now = Date.now();
    const snap = await getDocs(
      query(collection(db, 'play_sessions'), where('expiresAtMs', '>', now), limit(300)),
    );
    const counts: Record<string, number> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const itemId = String(data.itemId || '');
      if (itemId && Number(data.expiresAtMs) > now) {
        counts[itemId] = (counts[itemId] || 0) + 1;
      }
    });
    return counts;
  } catch {
    return {};
  }
}

// ---- Notifications & Contact ----
export async function fetchNotifications(uid?: string): Promise<NotificationRecord[]> {
  try {
    const qAll = query(collection(db, 'notifications'), where('recipientUid', '==', 'all'), limit(50));
    const list: NotificationRecord[] = [];
    if (!uid) {
      const snapAll = await getDocs(qAll);
      snapAll.docs.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }));
    } else {
      const qMine = query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(25));
      const [snapAll, snapMine] = await Promise.all([getDocs(qAll), getDocs(qMine)]);
      snapAll.docs.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }));
      snapMine.docs.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }));
    }
    return list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchAllNotifications(): Promise<NotificationRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'notifications'), limit(120)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function publishNotification(
  input: {
    title: string;
    message: string;
    type: NotificationRecord['type'];
    linkItemId?: string;
    recipientUid?: string;
    expiresAtMs?: number;
  },
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<string> {
  const id = makeSafeId('notif');
  const payload: Record<string, unknown> = {
    recipientUid: input.recipientUid || 'all',
    title: input.title.trim().slice(0, 100),
    message: input.message.trim().slice(0, 400),
    type: input.type,
    linkItemId: (input.linkItemId || '').slice(0, 128),
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
  };
  if (typeof input.expiresAtMs === 'number' && Number.isFinite(input.expiresAtMs) && input.expiresAtMs > 0) {
    payload.expiresAtMs = Math.floor(input.expiresAtMs);
  }
  try {
    await setDoc(doc(db, 'notifications', id), payload);
    await logAuditAction(actor, 'publish_notification', 'notification', id, `Sent notice: ${input.title}`);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function deleteNotification(
  notifId: string,
  title: string,
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notifId));
    await logAuditAction(actor, 'delete_notification', 'notification', notifId, `Deleted notice: ${title}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notifId}`);
  }
}

export async function deleteExpiredNotifications(
  ids: string[],
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<number> {
  if (ids.length === 0) return 0;
  try {
    const batch = writeBatch(db);
    const slice = ids.slice(0, 45);
    slice.forEach((id) => batch.delete(doc(db, 'notifications', id)));
    await batch.commit();
    await logAuditAction(actor, 'delete_expired_notifications', 'notification', 'batch', `Cleared ${slice.length} expired notice(s)`);
    return slice.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'notifications');
  }
}

export async function submitContactMessage(input: {
  userId: string;
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const id = makeSafeId('msg');
  try {
    await setDoc(doc(db, 'contact_messages', id), {
      userId: input.userId,
      name: input.name.trim().slice(0, 80),
      email: input.email.trim().slice(0, 160),
      subject: input.subject.trim().slice(0, 120),
      message: input.message.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contact_messages/${id}`);
  }
}

export async function fetchContactMessages(): Promise<ContactMessageRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'contact_messages'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessageRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contact_messages');
  }
}

// ---- Admin User, Role & Audit Management ----
export async function fetchUsersDirectory(): Promise<UserPublic[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(150)));
    return snap.docs.map((d) => d.data() as UserPublic);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function recordPlayerActivityProgress(
  uid: string,
  delta: { seconds?: number; gamesPlayed?: number; xp?: number; photoUrl?: string; displayName?: string },
): Promise<UserPublic | null> {
  const safeSeconds = Math.min(300, Math.max(0, Math.floor(delta.seconds || 0)));
  const safeGames = Math.min(5, Math.max(0, Math.floor(delta.gamesPlayed || 0)));
  const safeXp = Math.min(80, Math.max(0, Math.floor(delta.xp || 0)));
  if (safeSeconds === 0 && safeGames === 0 && safeXp === 0) return null;

  const userRef = doc(db, 'users', uid);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) return null;
      const cur = snap.data() as UserPublic;
      const nextXp = (Number(cur.xp) || 0) + safeXp;
      const curLevel = Math.max(1, Number(cur.level) || 1);
      const computedLevel = Math.min(curLevel + 2, computeLevelFromXp(nextXp).level);
      const nextSeconds = (Number(cur.totalTimeSeconds) || 0) + safeSeconds;
      const nextGames = (Number(cur.gamesPlayedCount) || 0) + safeGames;

      const patch: Record<string, unknown> = {
        xp: nextXp,
        level: Math.max(curLevel, computedLevel),
        totalTimeSeconds: nextSeconds,
        gamesPlayedCount: nextGames,
        updatedAt: serverTimestamp(),
      };
      if (delta.photoUrl && !cur.photoUrl) {
        patch.photoUrl = sanitizeUrlField(delta.photoUrl);
      }
      if (delta.displayName && !cur.displayName) {
        patch.displayName = delta.displayName.trim().slice(0, 80);
      }
      tx.update(userRef, patch);
      return {
        ...cur,
        xp: nextXp,
        level: Math.max(curLevel, computedLevel),
        totalTimeSeconds: nextSeconds,
        gamesPlayedCount: nextGames,
      };
    });
  } catch {
    return null;
  }
}

export async function fetchGameScores(itemId: string, maxRows = 50): Promise<GameScoreRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'game_scores'), where('itemId', '==', itemId), limit(maxRows)),
    );
    const list: GameScoreRecord[] = snap.docs.map((d) => {
      const data = d.data() as Omit<GameScoreRecord, 'id'>;
      return {
        id: d.id,
        ...data,
        bestScore: Number(data.bestScore) || 0,
        lastScore: Number(data.lastScore) || 0,
        level: Math.max(1, Number(data.level) || 1),
        playsCount: Math.max(1, Number(data.playsCount) || 1),
      };
    });
    return list.sort((a, b) => b.bestScore - a.bestScore || b.level - a.level);
  } catch {
    return [];
  }
}

export async function submitGameScore(input: {
  itemId: string;
  uid: string;
  displayName: string;
  photoUrl: string;
  level: number;
  score: number;
}): Promise<{ isNewBest: boolean; bestScore: number } | null> {
  const cleanScore = Math.max(0, Math.min(10_000_000, Math.floor(Number(input.score) || 0)));
  if (!input.itemId || !input.uid || !Number.isFinite(cleanScore)) return null;
  const scoreId = `${input.itemId}_${input.uid}`;
  const scoreRef = doc(db, 'game_scores', scoreId);
  const safeName = (input.displayName || 'Player').trim().slice(0, 80) || 'Player';
  const safePhoto = sanitizeUrlField(input.photoUrl);
  const safeLevel = Math.max(1, Math.min(999, Math.floor(input.level || 1)));

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(scoreRef);
      if (!snap.exists()) {
        tx.set(scoreRef, {
          itemId: input.itemId,
          userId: input.uid,
          displayName: safeName,
          photoUrl: safePhoto,
          level: safeLevel,
          bestScore: cleanScore,
          lastScore: cleanScore,
          playsCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { isNewBest: true, bestScore: cleanScore };
      }
      const prev = snap.data() as Omit<GameScoreRecord, 'id'>;
      const prevBest = Number(prev.bestScore) || 0;
      const nextBest = Math.max(prevBest, cleanScore);
      const nextPlays = Math.min((Number(prev.playsCount) || 0) + 1, (Number(prev.playsCount) || 0) + 5);
      tx.update(scoreRef, {
        displayName: safeName,
        photoUrl: safePhoto || prev.photoUrl || '',
        level: Math.max(safeLevel, Number(prev.level) || 1),
        bestScore: nextBest,
        lastScore: cleanScore,
        playsCount: nextPlays,
        updatedAt: serverTimestamp(),
      });
      return { isNewBest: cleanScore > prevBest, bestScore: nextBest };
    });
  } catch {
    return null;
  }
}

export async function fetchAdminRoles(): Promise<AdminRoleRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admin_roles'), limit(100)));
    return snap.docs.map((d) => d.data() as AdminRoleRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_roles');
  }
}

export async function toggleUserSuspension(
  targetUid: string,
  suspended: boolean,
  username: string,
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      suspended,
      updatedAt: serverTimestamp(),
    });
    await logAuditAction(actor, suspended ? 'suspend_user' : 'reactivate_user', 'user', targetUid, `${suspended ? 'Suspended' : 'Reactivated'} ${username}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function assignStaffRole(
  target: { uid: string; email: string; role: 'user' | 'moderator' | 'admin' | 'owner'; permissions: AdminPermissions },
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<void> {
  try {
    const roleRef = doc(db, 'admin_roles', target.uid);
    const existingRoleSnap = target.role === 'user' ? null : await getDoc(roleRef);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), { role: target.role, updatedAt: serverTimestamp() });
    if (target.role === 'user') {
      batch.delete(roleRef);
    } else if (existingRoleSnap && existingRoleSnap.exists()) {
      batch.update(roleRef, {
        email: target.email.slice(0, 180),
        role: target.role,
        permissions: target.permissions,
        grantedBy: actor.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(roleRef, {
        uid: target.uid,
        email: target.email.slice(0, 180),
        role: target.role,
        permissions: target.permissions,
        grantedBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await logAuditAction(actor, 'assign_role', 'user', target.uid, `Assigned role ${target.role} to ${target.email || target.uid}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admin_roles/${target.uid}`);
  }
}

export async function fetchOverviewCounts(): Promise<{ usersCount: number; favoritesCount: number; ratingsCount: number }> {
  try {
    const [usersAgg, favAgg, ratAgg] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'favorites')).catch(() => null),
      getCountFromServer(collection(db, 'ratings')).catch(() => null),
    ]);
    return {
      usersCount: usersAgg.data().count,
      favoritesCount: favAgg ? favAgg.data().count : 0,
      ratingsCount: ratAgg ? ratAgg.data().count : 0,
    };
  } catch {
    return { usersCount: 0, favoritesCount: 0, ratingsCount: 0 };
  }
}

export async function logAuditAction(
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
  action: string,
  targetType: string,
  targetId: string,
  summary: string,
): Promise<void> {
  const id = makeSafeId('log');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      actorUid: actor.uid,
      actorEmail: actor.email.slice(0, 180),
      actorRole: actor.role,
      action: action.slice(0, 64),
      targetType: targetType.slice(0, 48),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log write skipped:', error);
  }
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'audit_logs'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}

// ---- Explicit One-Click Starter Seed (Owner Panel Only) ----
export async function seedStarterMarketplace(
  actor: { uid: string; email: string; role: 'owner' | 'admin' | 'moderator' },
): Promise<{ categoriesSeeded: number; itemsSeeded: number }> {
  try {
    // Check which starter docs already exist so re-syncing preserves createdAt (required by firestore.rules)
    const [existingCatsSnap, existingItemsSnap] = await Promise.all([
      getDocs(query(collection(db, 'categories'), limit(200))),
      getDocs(query(collection(db, 'items'), limit(200))),
    ]);
    const existingCatIds = new Set(existingCatsSnap.docs.map((d) => d.id));
    const existingItemIds = new Set(existingItemsSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);
    const settingsPayload = {
      brandName: DEFAULT_SITE_SETTINGS.brandName,
      logoText: DEFAULT_SITE_SETTINGS.logoText,
      logoSubtitle: DEFAULT_SITE_SETTINGS.logoSubtitle,
      logoUrl: sanitizeUrlField(DEFAULT_SITE_SETTINGS.logoUrl),
      faviconUrl: sanitizeUrlField(DEFAULT_SITE_SETTINGS.faviconUrl) || '/icon.svg',
      description: DEFAULT_SITE_SETTINGS.description,
      primaryColor: DEFAULT_SITE_SETTINGS.primaryColor,
      secondaryColor: DEFAULT_SITE_SETTINGS.secondaryColor,
      themeStyle: DEFAULT_SITE_SETTINGS.themeStyle || 'rainbow',
      heroTitle: DEFAULT_SITE_SETTINGS.heroTitle,
      heroSubtitle: DEFAULT_SITE_SETTINGS.heroSubtitle,
      heroImageUrl: sanitizeUrlField(DEFAULT_SITE_SETTINGS.heroImageUrl),
      heroGameId: DEFAULT_SITE_SETTINGS.heroGameId,
      heroCtaText: DEFAULT_SITE_SETTINGS.heroCtaText,
      maintenanceMode: false,
      contactEmail: DEFAULT_SITE_SETTINGS.contactEmail,
      footerNote: DEFAULT_SITE_SETTINGS.footerNote,
      sections: DEFAULT_SITE_SETTINGS.sections,
      socialLinks: DEFAULT_SITE_SETTINGS.socialLinks,
      founderProfile: {
        ...DEFAULT_SITE_SETTINGS.founderProfile!,
        avatarUrl: sanitizeUrlField(DEFAULT_SITE_SETTINGS.founderProfile?.avatarUrl),
      },
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'site_settings', 'main'), settingsPayload);

    for (const cat of DEFAULT_CATEGORIES) {
      const { id: catId, ...catData } = cat;
      const cleanCat = {
        name: catData.name.trim().slice(0, 48),
        slug: catData.slug.trim().slice(0, 64),
        type: catData.type,
        description: catData.description.trim().slice(0, 240),
        iconName: catData.iconName.trim().slice(0, 40),
        order: catData.order,
        updatedAt: serverTimestamp(),
      };
      const catRef = doc(db, 'categories', catId);
      if (existingCatIds.has(catId)) {
        batch.update(catRef, cleanCat);
      } else {
        batch.set(catRef, { ...cleanCat, createdAt: serverTimestamp() });
      }
    }

    for (const item of STARTER_CATALOG_ITEMS) {
      const { id: itemId, ...itemData } = item;
      const cleanItem = {
        title: itemData.title.trim().slice(0, 80),
        slug: itemData.slug.trim().slice(0, 100),
        itemType: itemData.itemType,
        publishMethod: itemData.publishMethod,
        shortDescription: itemData.shortDescription.trim().slice(0, 220),
        fullDescription: (itemData.fullDescription || '').trim().slice(0, 4000),
        developerName: itemData.developerName.trim().slice(0, 80),
        developerId: actor.uid,
        aiToolOrigin: (itemData.aiToolOrigin || '').trim().slice(0, 48),
        categoryId: itemData.categoryId.trim().slice(0, 128),
        categoryName: itemData.categoryName.trim().slice(0, 48),
        tags: (itemData.tags || []).slice(0, 8),
        supportedDevices: (itemData.supportedDevices || []).slice(0, 6),
        thumbnailUrl: sanitizeImageUrlField(itemData.thumbnailUrl),
        logoUrl: sanitizeImageUrlField(itemData.logoUrl),
        coverUrl: sanitizeImageUrlField(itemData.coverUrl),
        screenshots: (itemData.screenshots || []).map((u) => sanitizeImageUrlField(u)).filter(Boolean).slice(0, 12),
        launchUrl: sanitizeUrlField(itemData.launchUrl),
        downloadUrl: sanitizeUrlField(itemData.downloadUrl),
        fileSizeLabel: (itemData.fileSizeLabel || '').slice(0, 32),
        versionLabel: (itemData.versionLabel || '').slice(0, 32),
        releaseStatus: itemData.releaseStatus,
        published: Boolean(itemData.published),
        featured: Boolean(itemData.featured),
        isRecommended: Boolean(itemData.isRecommended),
        fallbackTheme: (itemData.fallbackTheme || '').slice(0, 32),
        releaseDate: (itemData.releaseDate || '').slice(0, 32),
        avgRating: itemData.avgRating ?? 0,
        ratingCount: itemData.ratingCount ?? 0,
        likesCount: itemData.likesCount ?? 0,
        favoritesCount: itemData.favoritesCount ?? 0,
        totalPlays: itemData.totalPlays ?? 0,
        activePlayers: itemData.activePlayers ?? 0,
        updatedAt: serverTimestamp(),
      };
      const itemRef = doc(db, 'items', itemId);
      if (existingItemIds.has(itemId)) {
        // Omit immutable counter/createdAt updates safely? Keep valid full payload without overwriting createdAt
        batch.update(itemRef, {
          title: cleanItem.title,
          slug: cleanItem.slug,
          shortDescription: cleanItem.shortDescription,
          fullDescription: cleanItem.fullDescription,
          thumbnailUrl: cleanItem.thumbnailUrl,
          logoUrl: cleanItem.logoUrl,
          coverUrl: cleanItem.coverUrl,
          screenshots: cleanItem.screenshots,
          launchUrl: cleanItem.launchUrl,
          downloadUrl: cleanItem.downloadUrl,
          fileSizeLabel: cleanItem.fileSizeLabel,
          versionLabel: cleanItem.versionLabel,
          releaseStatus: cleanItem.releaseStatus,
          published: cleanItem.published,
          featured: cleanItem.featured,
          isRecommended: cleanItem.isRecommended,
          fallbackTheme: cleanItem.fallbackTheme,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(itemRef, { ...cleanItem, createdAt: serverTimestamp() });
      }
    }

    await batch.commit();
    await logAuditAction(
      actor,
      'seed_marketplace',
      'platform',
      'main',
      `Seeded ${DEFAULT_CATEGORIES.length} categories and ${STARTER_CATALOG_ITEMS.length} starter listings`,
    );
    return { categoriesSeeded: DEFAULT_CATEGORIES.length, itemsSeeded: STARTER_CATALOG_ITEMS.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}
