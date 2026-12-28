export type AppLang = 'bn' | 'en';

export interface CopyBundle {
  // Nav & Header
  home: string;
  games: string;
  apps: string;
  categories: string;
  trending: string;
  leaderboard: string;
  chat: string;
  favorites: string;
  history: string;
  settings: string;
  help: string;
  about: string;
  founder: string;
  contact: string;
  privacy: string;
  terms: string;
  ownerPanel: string;
  signIn: string;
  signOut: string;
  installApp: string;
  installed: string;
  searchPlaceholder: string;
  go: string;
  notifications: string;
  noNotifications: string;
  myProfile: string;
  exploreSection: string;
  studioSection: string;
  menuBottomNote: string;
  // Hero & Home
  heroEyebrow: string;
  heroTitleBn: string;
  heroSubtitleBn: string;
  playNow: string;
  exploreGames: string;
  openDetails: string;
  newBadge: string;
  hotBadge: string;
  topBadge: string;
  // Quick Hub
  aiCardTitle: string;
  aiCardDesc: string;
  aiCardBtn: string;
  quickExploreTitle: string;
  // Live & Top Carousel
  liveTopTitle: string;
  livePlayingNow: string;
  topRankedLabel: string;
  noRatingsYet: string;
  beFirstToRate: string;
  activePlayersNow: string;
  totalPlays: string;
  publishedGames: string;
  publishedApps: string;
  spotlightReel: string;
  pauseHint: string;
  browseCategories: string;
  allCategories: string;
  seeAll: string;
  // Sections
  featuredGames: string;
  popularGames: string;
  trendingGames: string;
  featuredApps: string;
  newReleases: string;
  mostPlayed: string;
  topRated: string;
  recommendedGames: string;
  recentlyAdded: string;
  // App Promo Banner
  promoTitle: string;
  promoPoint1: string;
  promoPoint2: string;
  promoPoint3: string;
  // Details Page
  backTo: string;
  openApp: string;
  downloadApk: string;
  askAiAboutThis: string;
  bestScoreTitle: string;
  tabToday: string;
  tabWeek: string;
  tabAll: string;
  aboutTitle: string;
  screenshots: string;
  ratingsReviews: string;
  submitReview: string;
  saving: string;
  noReviewsYet: string;
  listingDetails: string;
  releaseDate: string;
  lastUpdated: string;
  supportedDevices: string;
  platform: string;
  packageSize: string;
  relatedItems: string;
  // AI Bot
  aiBotName: string;
  aiBotSubtitle: string;
  aiBotWelcome: string;
  aiBotPlaceholder: string;
  aiBotDisclaimer: string;
  aiBotThinking: string;
  aiBotClear: string;
  aiSuggestions: string[];
  // Footer
  exploreHeading: string;
  companyHeading: string;
}

export const COPY: Record<AppLang, CopyBundle> = {
  bn: {
    home: 'হোম',
    games: 'গেমস',
    apps: 'অ্যাপস',
    categories: 'ক্যাটাগরি',
    trending: 'ট্রেন্ডিং',
    leaderboard: 'লিডারবোর্ড',
    chat: 'লাইভ চ্যাট',
    favorites: 'ফেভারিট',
    history: 'প্লে হিস্টোরি',
    settings: 'সেটিংস',
    help: 'সাহায্য ও সাপোর্ট',
    about: 'আমাদের কথা',
    founder: 'ফাউন্ডার (SAHED)',
    contact: 'যোগাযোগ',
    privacy: 'প্রাইভেসি পলিসি',
    terms: 'শর্তাবলি',
    ownerPanel: 'Owner Panel',
    signIn: 'লগইন',
    signOut: 'সাইন আউট',
    installApp: 'ডাউনলোড',
    installed: 'ইনস্টলড',
    searchPlaceholder: 'গেম, ক্যাটাগরি বা ডেভেলপার খুঁজো...',
    go: 'খুঁজো',
    notifications: 'নোটিফিকেশন',
    noNotifications: 'এখনো কোনো আপডেট নেই।',
    myProfile: 'আমার প্রোফাইল',
    exploreSection: 'ঘুরে দেখো',
    studioSection: 'তথ্য ও নীতিমালা',
    menuBottomNote: 'এক অ্যাকাউন্টেই ফেভারিট, রেটিং, রিভিউ আর প্লে হিস্টোরি সব সেভ থাকে।',
    heroEyebrow: 'নতুন গেম · এক্স রেট',
    heroTitleBn: 'খেলো, রেট দাও, আবিষ্কার করো',
    heroSubtitleBn: 'AI দিয়ে তৈরি সেরা ব্রাউজার গেম ও WebGL টাইটেল — ইনস্টল ছাড়াই এক জায়গায় খেলো।',
    playNow: 'এখনই খেলো',
    exploreGames: 'সব গেম দেখো',
    openDetails: 'বিস্তারিত দেখো',
    newBadge: 'নতুন',
    hotBadge: 'জনপ্রিয়',
    topBadge: 'টপ রেটেড',
    aiCardTitle: 'কিছু জানতে চাও?',
    aiCardDesc: 'কোন গেম খেলবে, কীভাবে রেট দেবে, বা X Rate-এর যেকোনো প্রশ্ন করো — সাথে সাথে উত্তর পাবে।',
    aiCardBtn: 'এআই বট সাহায্য করবে',
    quickExploreTitle: 'অন্য কিছু দেখি',
    liveTopTitle: 'সবসময়ের সেরা, আর এখন কে খেলছে',
    livePlayingNow: 'জন খেলছে',
    topRankedLabel: 'সেরা রেটিং ও প্লে',
    noRatingsYet: 'রেটিং বাকি',
    beFirstToRate: 'প্রথম রেটিং ও রিভিউ দাও!',
    activePlayersNow: 'এখন খেলছে',
    totalPlays: 'মোট খেলা',
    publishedGames: 'মোট গেম',
    publishedApps: 'মোট ক্যাটাগরি',
    spotlightReel: 'চলমান স্পটলাইট',
    pauseHint: 'ছুঁলে থামবে',
    browseCategories: 'ক্যাটাগরি অনুযায়ী দেখো',
    allCategories: 'সব ক্যাটাগরি',
    seeAll: 'সব দেখো',
    featuredGames: 'বাছাইকৃত গেমস',
    popularGames: 'জনপ্রিয় গেমস',
    trendingGames: 'ট্রেন্ডিং গেমস',
    featuredApps: 'বাছাইকৃত অ্যাপস',
    newReleases: 'নতুন রিলিজ',
    mostPlayed: 'সবচেয়ে বেশি খেলা',
    topRated: 'টপ রেটেড',
    recommendedGames: 'রেকমেন্ডেড গেমস',
    recentlyAdded: 'সম্প্রতি যোগ হয়েছে',
    promoTitle: 'অ্যাপে আরও ভালো অভিজ্ঞতা',
    promoPoint1: 'হোম স্ক্রিন থেকে এক ট্যাপেই সরাসরি গেম চালু',
    promoPoint2: 'দ্রুত লোডিং ও মোবাইল-ফ্রেন্ডলি ফুলস্ক্রিন প্লেয়ার',
    promoPoint3: 'ফেভারিট, রেটিং ও প্লে হিস্টোরি সবসময় সংরক্ষিত',
    backTo: 'ফিরে যাও',
    openApp: 'অ্যাপ চালু করো',
    downloadApk: 'APK ডাউনলোড',
    askAiAboutThis: 'AI-কে জিজ্ঞেস করো',
    bestScoreTitle: 'সেরা রেটিং ও রিভিউ',
    tabToday: 'আজ',
    tabWeek: 'এই সপ্তাহ',
    tabAll: 'সব সময়',
    aboutTitle: 'সম্পর্কে',
    screenshots: 'স্ক্রিনশট গ্যালারি',
    ratingsReviews: 'রেটিং ও রিভিউ',
    submitReview: 'রিভিউ পাঠাও',
    saving: 'সেভ হচ্ছে...',
    noReviewsYet: 'এখনো কোনো রিভিউ নেই। প্রথম রিভিউটি তুমি দাও!',
    listingDetails: 'বিস্তারিত তথ্য',
    releaseDate: 'রিলিজ তারিখ',
    lastUpdated: 'সর্বশেষ আপডেট',
    supportedDevices: 'সাপোর্টেড ডিভাইস',
    platform: 'তৈরি হয়েছে',
    packageSize: 'ফাইল সাইজ',
    relatedItems: 'আরও দারুণ গেম',
    aiBotName: 'X Rate AI',
    aiBotSubtitle: 'এক্স রেট গেম গাইড',
    aiBotWelcome: 'হাই! আমি X Rate AI। গেম, রেটিং, লিডারবোর্ড বা লগইন/কমেন্ট/লোডিং-এর যেকোনো সমস্যা — A-to-Z যা খুশি জিজ্ঞেস করো!',
    aiBotPlaceholder: 'তোমার প্রশ্ন বা সমস্যা লেখো...',
    aiBotDisclaimer: 'AI-এর উত্তর মাঝে মাঝে ভুল হতে পারে। পাসওয়ার্ড বা OTP কখনো শেয়ার কোরো না।',
    aiBotThinking: 'উত্তর তৈরি হচ্ছে...',
    aiBotClear: 'নতুন চ্যাট',
    aiSuggestions: [
      'লগইন বা কমেন্টে সমস্যা হচ্ছে',
      'X RATE-এর ফাউন্ডার কে?',
      'কোন গেমটা সবচেয়ে ভালো?',
      'X Rate হোম স্ক্রিনে কীভাবে সেভ করব?',
    ],
    exploreHeading: 'ঘুরে দেখো',
    companyHeading: 'তথ্য ও নীতিমালা',
  },
  en: {
    home: 'Home',
    games: 'Games',
    apps: 'Apps',
    categories: 'Categories',
    trending: 'Trending',
    leaderboard: 'Leaderboard',
    chat: 'Live Chat',
    favorites: 'Favorites',
    history: 'Play History',
    settings: 'Settings',
    help: 'Help & Support',
    about: 'About Us',
    founder: 'Founder (SAHED)',
    contact: 'Contact',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    ownerPanel: 'Owner Panel',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    installApp: 'Install App',
    installed: 'Installed',
    searchPlaceholder: 'Search games, categories, or developers...',
    go: 'Go',
    notifications: 'Notifications',
    noNotifications: 'No announcements yet.',
    myProfile: 'My Profile',
    exploreSection: 'Explore',
    studioSection: 'Company & Legal',
    menuBottomNote: 'One account keeps your favorites, ratings, reviews, and play history synced.',
    heroEyebrow: 'New Release · X Rate',
    heroTitleBn: 'Play, Rate & Discover',
    heroSubtitleBn: 'Curated browser games and WebGL worlds in one fast, instant-play gaming hub.',
    playNow: 'Play Now',
    exploreGames: 'Explore Games',
    openDetails: 'Open Details',
    newBadge: 'New',
    hotBadge: 'Popular',
    topBadge: 'Top Rated',
    aiCardTitle: 'Need a quick answer?',
    aiCardDesc: 'Ask about any game, ratings, or how to use X Rate — instant answers without sharing private data.',
    aiCardBtn: 'Ask X Rate AI',
    quickExploreTitle: 'Quick Explore',
    liveTopTitle: 'All-Time Best & Playing Now',
    livePlayingNow: 'playing now',
    topRankedLabel: 'Top Stats',
    noRatingsYet: 'Unrated',
    beFirstToRate: 'Be the first to rate & review!',
    activePlayersNow: 'Active Players Now',
    totalPlays: 'Total Plays',
    publishedGames: 'Published Games',
    publishedApps: 'Categories',
    spotlightReel: 'Spotlight Reel',
    pauseHint: 'Hover or tap to pause',
    browseCategories: 'Browse Categories',
    allCategories: 'All Categories',
    seeAll: 'See All',
    featuredGames: 'Featured Games',
    popularGames: 'Popular Games',
    trendingGames: 'Trending Games',
    featuredApps: 'Featured Apps',
    newReleases: 'New Releases',
    mostPlayed: 'Most Played',
    topRated: 'Top Rated',
    recommendedGames: 'Recommended Games',
    recentlyAdded: 'Recently Added',
    promoTitle: 'Even better as an app',
    promoPoint1: 'Launch games in one tap right from your home screen',
    promoPoint2: 'Fast loading with a clean fullscreen player',
    promoPoint3: 'Favorites, ratings, and history saved seamlessly',
    backTo: 'Back to',
    openApp: 'Open App',
    downloadApk: 'Download APK',
    askAiAboutThis: 'Ask AI about this',
    bestScoreTitle: 'Top Ratings & Reviews',
    tabToday: 'Today',
    tabWeek: 'This Week',
    tabAll: 'All Time',
    aboutTitle: 'About',
    screenshots: 'Screenshots',
    ratingsReviews: 'Ratings & Reviews',
    submitReview: 'Submit Review',
    saving: 'Saving...',
    noReviewsYet: 'No written reviews yet. Be the first to review!',
    listingDetails: 'Listing Details',
    releaseDate: 'Release Date',
    lastUpdated: 'Last Updated',
    supportedDevices: 'Supported Devices',
    platform: 'Built With',
    packageSize: 'Package Size',
    relatedItems: 'More Awesome Games',
    aiBotName: 'X Rate AI',
    aiBotSubtitle: 'X Rate Games Guide',
    aiBotWelcome: 'Hi! I am X Rate AI. Ask me about games, ratings, leaderboard, or any login, comment, or loading issue — A-to-Z help!',
    aiBotPlaceholder: 'Type your question or issue...',
    aiBotDisclaimer: 'AI answers may occasionally be inaccurate. Never share passwords or OTPs.',
    aiBotThinking: 'Thinking...',
    aiBotClear: 'New chat',
    aiSuggestions: [
      'Fix login or comment issue',
      'Who is the founder of X RATE?',
      'Which game is the best?',
      'How do I add X Rate to home screen?',
    ],
    exploreHeading: 'Explore',
    companyHeading: 'Company & Legal',
  },
};
