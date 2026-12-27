import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Heart, Search, Star, Trophy } from 'lucide-react';
import { BackButton } from '../components/BackButton';
import { ItemCard } from '../components/ItemCard';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatCompact, formatTimestamp, toMillis } from '../lib/utils';

const PAGE_SIZE = 12;

export const CatalogPage: React.FC = () => {
  const {
    route,
    navigate,
    items,
    categories,
    favorites,
    playHistory,
    activeCounts,
    firebaseUser,
    openAuthPrompt,
    lang,
  } = useApp();

  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'newest' | 'title'>('popular');
  const [selectedCat, setSelectedCat] = useState<string>(route.category || 'all');
  const [pageIdx, setPageIdx] = useState(1);

  const activeCategory = route.page === 'categories' ? (route.category || selectedCat) : selectedCat;

  const pageTitle = useMemo(() => {
    switch (route.page) {
      case 'games':
      case 'apps':
        return 'All Games';
      case 'categories': {
        const match = categories.find((c) => c.id === activeCategory);
        return match ? match.name : 'Categories';
      }
      case 'trending':
        return 'Trending Now';
      case 'favorites':
        return 'Saved Favorites';
      case 'library':
        return 'Play History';
      case 'search':
        return `Search: "${route.query || ''}"`;
      case 'section': {
        const labels: Record<string, string> = {
          featured: 'Featured Games',
          popular: 'Popular Games',
          trending: 'Trending Games',
          'new-releases': 'New Releases',
          'most-played': 'Most Played',
          'top-rated': 'Top Rated',
          recommended: 'Recommended Games',
          recent: 'Recently Added',
        };
        return labels[route.section || ''] || 'Games';
      }
      default:
        return 'Games';
    }
  }, [route, categories, activeCategory]);

  const filtered = useMemo(() => {
    let list = items.filter((i) => i.itemType === 'game');

    if (route.page === 'section') {
      if (route.section === 'featured') list = list.filter((i) => i.featured);
      if (route.section === 'recommended') list = list.filter((i) => i.isRecommended);
    }

    if (route.page === 'search' && route.query) {
      const q = route.query.trim().toLowerCase();
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.shortDescription.toLowerCase().includes(q) ||
          i.categoryName.toLowerCase().includes(q) ||
          i.developerName.toLowerCase().includes(q) ||
          i.aiToolOrigin.toLowerCase().includes(q) ||
          i.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }

    if (activeCategory && activeCategory !== 'all' && route.page !== 'search') {
      list = list.filter((i) => i.categoryId === activeCategory);
    }

    const mode = route.page === 'trending' || route.section === 'trending'
      ? 'trending'
      : route.section === 'top-rated'
      ? 'rating'
      : route.section === 'new-releases' || route.section === 'recent'
      ? 'newest'
      : route.section === 'most-played'
      ? 'plays'
      : sortBy;

    list.sort((a, b) => {
      if (mode === 'trending') {
        return (
          (activeCounts[b.id] || 0) * 10 + b.totalPlays + b.likesCount -
          ((activeCounts[a.id] || 0) * 10 + a.totalPlays + a.likesCount)
        );
      }
      if (mode === 'plays') return b.totalPlays - a.totalPlays;
      if (mode === 'rating') return b.avgRating - a.avgRating || b.ratingCount - a.ratingCount;
      if (mode === 'newest') {
        return (b.releaseDate || '').localeCompare(a.releaseDate || '') || toMillis(b.createdAt) - toMillis(a.createdAt);
      }
      if (mode === 'title') return a.title.localeCompare(b.title);
      return b.likesCount + b.totalPlays - (a.likesCount + a.totalPlays);
    });

    return list;
  }, [items, route, activeCategory, sortBy, activeCounts]);

  const weeklyChampions = useMemo(() => {
    if (!(route.page === 'section' && route.section === 'top-rated')) return [];
    return [...filtered]
      .sort(
        (a, b) =>
          b.totalPlays * 2 + b.likesCount * 3 + b.avgRating * 10 -
          (a.totalPlays * 2 + a.likesCount * 3 + a.avgRating * 10),
      )
      .slice(0, 3);
  }, [route, filtered]);

  // Favorites & Play History Views
  if (route.page === 'favorites' || route.page === 'library') {
    if (!firebaseUser) {
      return (
        <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-10 text-center max-w-lg mx-auto my-8">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 flex items-center justify-center text-[var(--xr-primary)]">
            {route.page === 'favorites' ? <Heart className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-[#101323] dark:text-white">
            Sign in to view your {route.page === 'favorites' ? 'favorites' : 'play history'}
          </h1>
          <p className="mt-2 text-sm text-[#525B72] dark:text-slate-400">
            Your saved games and play history sync securely to your account.
          </p>
          <button
            type="button"
            onClick={openAuthPrompt}
            className="mt-5 rounded-xl xr-gradient px-5 py-2.5 text-sm font-semibold text-white"
          >
            Sign In
          </button>
        </div>
      );
    }

    if (route.page === 'favorites') {
      return (
        <div className="space-y-6">
          <div className="space-y-2">
            <BackButton />
            <h1 className="font-display text-2xl font-extrabold text-[#101323] dark:text-white">
              Saved Favorites
            </h1>
            <p className="mt-1 text-sm text-[#525B72] dark:text-slate-400">
              {favorites.length} saved item{favorites.length === 1 ? '' : 's'}
            </p>
          </div>
          {favorites.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-10 text-center">
              <p className="text-sm text-[#525B72] dark:text-slate-400">
                You haven&rsquo;t saved any games yet. Tap the heart icon on any card to keep it here.
              </p>
              <button
                type="button"
                onClick={() => navigate({ page: 'games' })}
                className="mt-4 rounded-xl xr-gradient px-4 py-2 text-sm font-semibold text-white"
              >
                Explore Games
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {favorites.map((fav) => {
                const live = items.find((i) => i.id === fav.itemId);
                if (live) return <ItemCard key={fav.id} item={live} />;
                return (
                  <button
                    key={fav.id}
                    type="button"
                    onClick={() => navigate({ page: 'details', id: fav.itemId })}
                    className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-3 text-left"
                  >
                    <SafeImage src={fav.thumbnailUrl} alt={fav.title} fallbackTheme={fav.fallbackTheme} className="aspect-[4/3] w-full rounded-xl" />
                    <p className="mt-2 font-display font-bold text-sm truncate">{fav.title}</p>
                    <p className="text-xs text-[#64748B]">{fav.categoryName}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <BackButton />
          <h1 className="font-display text-2xl font-extrabold text-[#101323] dark:text-white">
            Play History
          </h1>
          <p className="mt-1 text-sm text-[#525B72] dark:text-slate-400">
            Recently played games on your account
          </p>
        </div>
        {playHistory.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-10 text-center">
            <p className="text-sm text-[#525B72] dark:text-slate-400">
              No play history recorded yet. Launch a game to see it listed here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[...playHistory]
              .sort((a, b) => toMillis(b.lastPlayedAt) - toMillis(a.lastPlayedAt))
              .map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => navigate({ page: 'details', id: h.itemId })}
                  className="flex items-center gap-3.5 rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-3 hover:border-[var(--xr-primary)] text-left transition"
                >
                  <SafeImage src={h.thumbnailUrl} alt={h.title} fallbackTheme={h.fallbackTheme} className="h-16 w-20 rounded-xl shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold text-[#101323] dark:text-white truncate">{h.title}</p>
                    <p className="text-xs text-[#64748B] truncate">{h.categoryName} · {h.playCount} session{h.playCount === 1 ? '' : 's'}</p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">Last played {formatTimestamp(h.lastPlayedAt)}</p>
                  </div>
                </button>
              ))}
          </div>
        )}
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(pageIdx, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <BackButton />
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101323] dark:text-white">
            {pageTitle}
          </h1>
          <p className="mt-1 text-sm text-[#525B72] dark:text-slate-400 tabular-nums">
            {filtered.length} listing{filtered.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="xr-sort" className="text-xs font-semibold text-[#64748B]">
            Sort:
          </label>
          <select
            id="xr-sort"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as typeof sortBy);
              setPageIdx(1);
            }}
            className="h-9 rounded-xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] px-3 text-xs font-semibold text-[#101323] dark:text-white outline-none focus:border-[var(--xr-primary)]"
          >
            <option value="popular">Most Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Newest First</option>
            <option value="title">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Category Filter Strip */}
      {route.page !== 'search' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              setPageIdx(1);
              if (route.page === 'categories') navigate({ page: 'categories' });
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              activeCategory === 'all' || !activeCategory
                ? 'xr-gradient text-white shadow-xs'
                : 'bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] text-[#4B5565] dark:text-slate-300 hover:border-[var(--xr-primary)]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCat(cat.id);
                setPageIdx(1);
                if (route.page === 'categories') navigate({ page: 'categories', category: cat.id });
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                activeCategory === cat.id
                  ? 'xr-gradient text-white shadow-xs'
                  : 'bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] text-[#4B5565] dark:text-slate-300 hover:border-[var(--xr-primary)]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Weekly Champions & Tournament Badges Podium (Top Rated section) */}
      {weeklyChampions.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-[#101323] dark:text-white flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span>{lang === 'bn' ? 'সাপ্তাহিক চ্যাম্পিয়ন ও লিডারবোর্ড' : 'Weekly Champions & Leaderboard'}</span>
            </h2>
            <span className="text-xs font-semibold text-[#64748B]">
              {lang === 'bn' ? 'রিয়েল প্লে, লাইক ও রেটিং অনুযায়ী' : 'Ranked by real plays, likes & ratings'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {weeklyChampions.map((champ, idx) => {
              const badgeStyles =
                idx === 0
                  ? 'from-amber-400 to-yellow-500 text-[#101323]'
                  : idx === 1
                  ? 'from-slate-300 to-slate-400 text-[#101323]'
                  : 'from-orange-300 to-amber-500 text-[#101323]';
              const badgeLabel =
                idx === 0
                  ? lang === 'bn' ? 'গোল্ড #১' : 'GOLD #1'
                  : idx === 1
                  ? lang === 'bn' ? 'সিলভার #২' : 'SILVER #2'
                  : lang === 'bn' ? 'ব্রোঞ্জ #৩' : 'BRONZE #3';
              return (
                <button
                  key={`champ-${champ.id}`}
                  type="button"
                  onClick={() => navigate({ page: 'details', id: champ.id })}
                  className="xr-btn-press flex items-center gap-3 rounded-2xl border border-[#E5E8F0] dark:border-[#232A40] bg-[#F8FAFF] dark:bg-[#171E33] p-3 text-left hover:border-[var(--xr-primary)] transition"
                >
                  <div className="relative h-14 w-16 rounded-xl overflow-hidden shrink-0">
                    <SafeImage src={champ.thumbnailUrl} alt={champ.title} fallbackTheme={champ.fallbackTheme} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className={`inline-flex items-center rounded-md bg-gradient-to-r ${badgeStyles} px-1.5 py-0.5 text-[10px] font-extrabold`}>
                      {badgeLabel}
                    </span>
                    <p className="mt-1 font-display text-sm font-bold text-[#101323] dark:text-white truncate">
                      {champ.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-2 text-[11px] text-[#64748B] tabular-nums">
                      <span>{formatCompact(champ.totalPlays)} plays</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                        {champ.ratingCount > 0 ? champ.avgRating.toFixed(1) : 'New'}
                      </span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Results Grid */}
      {pageItems.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#121726] border border-[#E5E8F0] dark:border-[#232A40] p-12 text-center">
          <Search className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <h2 className="mt-3 font-display text-lg font-bold text-[#101323] dark:text-white">
            No matching games found
          </h2>
          <p className="mt-1 text-sm text-[#525B72] dark:text-slate-400">
            Try clearing your category filter or searching with another keyword.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCat('all');
              navigate({ page: 'home' });
            }}
            className="mt-4 rounded-xl xr-gradient px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Home
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {pageItems.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPageIdx((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#121726] px-3 py-2 text-xs font-semibold disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-xs font-medium text-[#525B72] dark:text-slate-400 tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPageIdx((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E5E8F0] dark:border-[#232A40] bg-white dark:bg-[#121726] px-3 py-2 text-xs font-semibold disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
