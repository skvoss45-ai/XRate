import React, { useEffect, useState } from 'react';
import { AiBotWidget } from './components/AiBotWidget';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { GameCommentsModal } from './components/GameCommentsModal';
import { Header } from './components/Header';
import { LoginOfferSheet } from './components/LoginOfferSheet';
import { OfflineIndicator } from './components/PWAInstallButton';
import { OwnerSecretGesture } from './components/OwnerSecretGesture';
import { PublishAnimationBanner, type PublishedBannerData } from './components/PublishAnimationBanner';
import { SeasonalAtmosphere } from './components/SeasonalAtmosphere';
import { Sidebar } from './components/Sidebar';
import { SwipeBackGesture } from './components/SwipeBackGesture';
import { ToastContainer } from './components/ToastContainer';
import { XRateLoadingScreen } from './components/XRateLoadingScreen';
import { AppProvider, useApp } from './context/AppContext';
import { initRuntimeErrorTracker } from './lib/siteHealth';
import { CatalogPage } from './pages/CatalogPage';
import { ChatPage } from './pages/ChatPage';
import { FounderProfilePage } from './pages/FounderProfilePage';
import { HomePage } from './pages/HomePage';
import { ItemDetailsPage } from './pages/ItemDetailsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { OwnerPanelPage } from './pages/OwnerPanelPage';
import { PlayerPage } from './pages/PlayerPage';
import { ProfilePage } from './pages/ProfilePage';
import {
  AboutPage,
  ContactPage,
  HelpPage,
  MaintenanceScreen,
  NotFoundPage,
  PrivacyPage,
  TermsPage,
} from './pages/StaticPages';

const AppShell: React.FC = () => {
  const { route, authReady, dataLoading, siteSettings, isStaff, commentsModalItem, closeGameComments } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [publishedBanner, setPublishedBanner] = useState<PublishedBannerData | null>(null);

  // Snappy milestone-based loading screen — never blocks on fonts, hero image preloads, or slow auth hydration
  const [loaderMounted, setLoaderMounted] = useState(dataLoading);
  const [loaderVisible, setLoaderVisible] = useState(dataLoading);
  const [safetyDone, setSafetyDone] = useState(false);

  useEffect(() => {
    initRuntimeErrorTracker();
    // Hard safety cap so slow 4G networks never trap users on the splash screen
    const safety = window.setTimeout(() => setSafetyDone(true), 1400);
    return () => window.clearTimeout(safety);
  }, []);

  const loadProgress =
    35 +
    (authReady ? 25 : 0) +
    (!dataLoading || safetyDone ? 40 : 12);

  const essentialReady = !dataLoading || safetyDone;

  useEffect(() => {
    if (!essentialReady || !loaderMounted) return;
    setLoaderVisible(false);
    const unmountTimer = window.setTimeout(() => setLoaderMounted(false), 260);
    return () => window.clearTimeout(unmountTimer);
  }, [essentialReady, loaderMounted]);

  if (siteSettings.maintenanceMode && !isStaff && route.page !== 'owner') {
    return (
      <>
        <MaintenanceScreen />
        <AuthModal />
        <ToastContainer />
      </>
    );
  }

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'games':
      case 'apps':
      case 'categories':
      case 'trending':
      case 'favorites':
      case 'library':
      case 'search':
      case 'section':
        return <CatalogPage />;
      case 'leaderboard':
        return <LeaderboardPage />;
      case 'chat':
        return <ChatPage />;
      case 'details':
        return <ItemDetailsPage />;
      case 'play':
        return <PlayerPage />;
      case 'profile':
        return <ProfilePage mode="profile" />;
      case 'settings':
        return <ProfilePage mode="settings" />;
      case 'owner':
        return <OwnerPanelPage onPublished={(data) => setPublishedBanner(data)} />;
      case 'founder':
        return <FounderProfilePage />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'help':
        return <HelpPage />;
      case 'privacy':
        return <PrivacyPage />;
      case 'terms':
        return <TermsPage />;
      case '404':
      default:
        return <NotFoundPage />;
    }
  };

  const routeKey = `${route.page}-${route.id || ''}-${route.category || ''}-${route.section || ''}-${route.query || ''}`;

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#101323] dark:text-[#F1F5F9]">
      <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
      <div className="flex flex-1 min-w-0">
        <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
        <div className="flex-1 min-w-0 flex flex-col">
          <main key={routeKey} className="xr-anim-fade-up flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 py-6">
            {renderPage()}
          </main>
          <Footer />
        </div>
      </div>
      <OwnerSecretGesture />
      <SeasonalAtmosphere />
      <SwipeBackGesture />
      <AiBotWidget />
      <PublishAnimationBanner data={publishedBanner} onDone={() => setPublishedBanner(null)} />
      <GameCommentsModal item={commentsModalItem} onClose={closeGameComments} />
      <AuthModal />
      <LoginOfferSheet />
      <ToastContainer />
      <OfflineIndicator />
      {loaderMounted && <XRateLoadingScreen progress={loadProgress} visible={loaderVisible} />}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
