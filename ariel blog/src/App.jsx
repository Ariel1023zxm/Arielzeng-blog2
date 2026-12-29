import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import PublicLayout from './components/layout/PublicLayout';
import RequireAuth from './components/common/RequireAuth';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import AdminPage from './pages/AdminPage';
import PostPage from './pages/PostPage';
import AlbumPage from './pages/AlbumPage';
import GuestbookPage from './pages/GuestbookPage';
import AboutPage from './pages/AboutPage';
import ArchivePage from './pages/ArchivePage';
import MemoryGalaxyPage from './pages/MemoryGalaxyPage';
import NotFoundPage from './pages/NotFoundPage';
import { trackPageView } from './lib/tracker';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    if (pathname.startsWith('/admin') || pathname.startsWith('/access')) {
      return;
    }
    trackPageView(pathname);
  }, [pathname]);

  return null;
}

function HomeOrGalaxyEntry() {
  const [showGalaxy, setShowGalaxy] = useState(() => {
    try {
      return sessionStorage.getItem('memory_galaxy_dismissed') !== '1';
    } catch {
      return false;
    }
  });

  const enterListView = () => {
    try {
      sessionStorage.setItem('memory_galaxy_dismissed', '1');
    } catch {}
    setShowGalaxy(false);
  };

  if (showGalaxy) {
    return <MemoryGalaxyPage onExitToHome={enterListView} activeMode="galaxy" />;
  }
  return <HomePage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/galaxy" element={<MemoryGalaxyPage activeMode="galaxy" />} />
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomeOrGalaxyEntry />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/post/:key" element={<PostPage />} />
          <Route path="/album/:key" element={<AlbumPage />} />
          <Route path="/guestbook" element={<GuestbookPage />} />
          <Route path="/access" element={<LoginPage />} />
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <AdminPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
