export type ItemType = 'game' | 'app';

export type PublishMethod =
  | 'html5'
  | 'webgl'
  | 'hosted_url'
  | 'embed'
  | 'web_app'
  | 'pwa'
  | 'apk'
  | 'external';

export type ReleaseStatus = 'live' | 'beta' | 'coming_soon';

export type UserRole = 'user' | 'moderator' | 'admin' | 'owner';

export interface HomepageSectionsConfig {
  featured: boolean;
  popular: boolean;
  trending: boolean;
  newReleases: boolean;
  mostPlayed: boolean;
  topRated: boolean;
  featuredApps: boolean;
  recentlyAdded: boolean;
  recommended: boolean;
}

export interface SocialLinksConfig {
  youtube: string;
  discord: string;
  facebook: string;
  tiktok: string;
  twitter: string;
  website: string;
}

export type SiteThemeStyle = 'rainbow' | 'purple_blue' | 'ocean' | 'sunset' | 'emerald' | 'classic';

export type SeasonEffect = 'none' | 'winter' | 'monsoon' | 'autumn' | 'spring' | 'summer';

export interface FounderProfile {
  name: string;
  role: string;
  tagline: string;
  avatarUrl: string;
  bio: string;
  interests: string[];
  aboutPlatform: string;
  vision: string;
  message: string;
  messageAttribution: string;
}

export interface SiteSettings {
  brandName: string;
  logoText: string;
  logoSubtitle: string;
  logoUrl: string;
  faviconUrl: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  themeStyle?: SiteThemeStyle;
  seasonEffect?: SeasonEffect;
  seasonSoundEnabled?: boolean;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroGameId: string;
  heroCtaText: string;
  maintenanceMode: boolean;
  contactEmail: string;
  footerNote: string;
  sections: HomepageSectionsConfig;
  socialLinks: SocialLinksConfig;
  founderProfile?: FounderProfile;
  updatedAt?: unknown;
}

export interface DailyStatRecord {
  dateKey: string;
  views: number;
  plays: number;
  likes: number;
  favorites: number;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  type: 'game' | 'app' | 'both';
  description: string;
  iconName: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CatalogItem {
  id: string;
  title: string;
  slug: string;
  itemType: ItemType;
  publishMethod: PublishMethod;
  shortDescription: string;
  fullDescription: string;
  developerName: string;
  developerId: string;
  aiToolOrigin: string;
  categoryId: string;
  categoryName: string;
  tags: string[];
  supportedDevices: string[];
  thumbnailUrl: string;
  logoUrl: string;
  coverUrl: string;
  screenshots: string[];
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
  avgRating: number;
  ratingCount: number;
  likesCount: number;
  favoritesCount: number;
  totalPlays: number;
  activePlayers: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPublic {
  uid: string;
  username: string;
  displayName: string;
  photoUrl: string;
  role: UserRole;
  suspended: boolean;
  xp?: number;
  level?: number;
  totalTimeSeconds?: number;
  gamesPlayedCount?: number;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface GameScoreRecord {
  id: string;
  itemId: string;
  userId: string;
  displayName: string;
  photoUrl: string;
  level: number;
  bestScore: number;
  lastScore: number;
  playsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  emailVerified: boolean;
  notifNewGames: boolean;
  notifFeatured: boolean;
  notifAccount: boolean;
  themePref: 'light' | 'dark';
  recentSearches: string[];
  lastReadNotifMs: number;
  updatedAt?: unknown;
}

export interface AdminPermissions {
  manageGames: boolean;
  manageApps: boolean;
  manageCategories: boolean;
  manageUsers: boolean;
  manageReviews: boolean;
  customizeSite: boolean;
  viewAuditLogs: boolean;
}

export interface AdminRoleRecord {
  uid: string;
  email: string;
  role: 'owner' | 'admin' | 'moderator';
  permissions: AdminPermissions;
  grantedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FavoriteRecord {
  id: string;
  userId: string;
  itemId: string;
  itemType: ItemType;
  title: string;
  thumbnailUrl: string;
  categoryName: string;
  fallbackTheme: string;
  createdAt?: unknown;
}

export interface PlayHistoryRecord {
  id: string;
  userId: string;
  itemId: string;
  itemType: ItemType;
  title: string;
  thumbnailUrl: string;
  categoryName: string;
  fallbackTheme: string;
  playCount: number;
  lastPlayedAt?: unknown;
}

export interface ReviewRecord {
  id: string;
  userId: string;
  username: string;
  userPhotoUrl: string;
  itemId: string;
  itemTitle: string;
  stars: number;
  comment: string;
  likesCount: number;
  reportedCount: number;
  hidden: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationRecord {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  type: 'new_game' | 'featured' | 'account' | 'system';
  linkItemId: string;
  expiresAtMs?: number;
  createdBy: string;
  createdAt?: unknown;
}

export interface ReportRecord {
  id: string;
  reporterUid: string;
  targetType: 'review' | 'item' | 'user';
  targetId: string;
  reason: 'spam' | 'harassment' | 'broken_link' | 'inappropriate' | 'copyright' | 'other';
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolvedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'owner' | 'admin' | 'moderator';
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface ContactMessageRecord {
  id: string;
  userId: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt?: unknown;
}

export type ChatRoomId = 'general' | 'games' | 'help';

export interface ChatMessageRecord {
  id: string;
  roomId: ChatRoomId;
  senderUid: string;
  senderName: string;
  senderPhotoUrl?: string;
  senderRole: UserRole;
  senderLevel: number;
  text: string;
  replyToId?: string;
  replyToName?: string;
  replyToText?: string;
  edited: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PageRoute =
  | 'home'
  | 'games'
  | 'apps'
  | 'categories'
  | 'trending'
  | 'leaderboard'
  | 'chat'
  | 'favorites'
  | 'library'
  | 'search'
  | 'section'
  | 'details'
  | 'play'
  | 'profile'
  | 'settings'
  | 'owner'
  | 'founder'
  | 'about'
  | 'contact'
  | 'help'
  | 'privacy'
  | 'terms'
  | '404';

export interface RouteState {
  page: PageRoute;
  id?: string;
  category?: string;
  section?: string;
  query?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}
