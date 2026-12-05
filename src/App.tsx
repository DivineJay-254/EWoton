import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { PlayerProvider } from './context/PlayerContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { MusicPlayerBar } from './components/MusicPlayerBar';
import {
  SILK_EASE,
  SilkAmbientLayer,
  SilkScrollThread,
} from './components/EditorialMotion';
import { HomePage } from './pages/HomePage';
import { MusicPage } from './pages/MusicPage';
import { ReleaseDetailPage } from './pages/ReleaseDetailPage';
import { VideosPage } from './pages/VideosPage';
import { AboutPage } from './pages/AboutPage';
import { EventsPage } from './pages/EventsPage';
import { GalleryPage } from './pages/GalleryPage';
import { JournalPage } from './pages/JournalPage';
import { StorePage } from './pages/StorePage';
import { DownloadsPage } from './pages/DownloadsPage';
import { ContactPage } from './pages/ContactPage';
import { LegalPage } from './pages/LegalPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

const RouteAnalyticsAndScroll: React.FC = () => {
  const { pathname } = useLocation();
  const { siteSettings, trackEvent } = usePlatform();

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!pathname.startsWith('/admin')) {
      trackEvent('page_view', pathname);
    }

    const titles: Record<string, string> = {
      '/': siteSettings.seoTitle || 'EWOTON — Official Website, Discography & Digital Store',
      '/music': 'Music & Discography — EWOTON',
      '/videos': 'Videos & Visual Archive — EWOTON',
      '/about': 'Biography — EWOTON',
      '/events': 'Events & Tours — EWOTON',
      '/gallery': 'Editorial Gallery — EWOTON',
      '/journal': 'Journal & Dispatches — EWOTON',
      '/store': 'Digital Music Store — EWOTON',
      '/downloads': 'Retrieve Purchases — EWOTON',
      '/contact': 'Contact & Bookings — EWOTON',
      '/legal': 'Privacy & Consumer Terms — EWOTON',
      '/admin': 'Management Console — EWOTON',
    };

    if (titles[pathname]) {
      document.title = titles[pathname];
    }
  }, [pathname, siteSettings.seoTitle, trackEvent]);

  return null;
};

const AppShell: React.FC = () => {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="relative min-h-screen flex flex-col bg-[#090909] text-[#F1EEE8]">
      {!isAdminRoute && <SilkScrollThread />}
      {!isAdminRoute && <SilkAmbientLayer />}
      <RouteAnalyticsAndScroll />
      <Navbar />
      <main className="relative z-10 flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={isAdminRoute ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={isAdminRoute ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.36, ease: SILK_EASE }}
          >
            <Routes location={location}>
              <Route path="/" element={<HomePage />} />
              <Route path="/music" element={<MusicPage />} />
              <Route path="/music/:slug" element={<ReleaseDetailPage />} />
              <Route path="/videos" element={<VideosPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/journal" element={<JournalPage />} />
              <Route path="/store" element={<StorePage />} />
              <Route path="/downloads" element={<DownloadsPage />} />
              <Route path="/downloads/:orderCode" element={<DownloadsPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/legal" element={<LegalPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </main>
      {!isAdminRoute && <Footer />}
      <CartDrawer />
      <MusicPlayerBar />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PlatformProvider>
          <PlayerProvider>
            <BrowserRouter>
              <AppShell />
            </BrowserRouter>
          </PlayerProvider>
        </PlatformProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
