import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import Header from '../header/Header';
import Footer from '../footer/Footer';
import MemoryGalaxyPage from '../../pages/MemoryGalaxyPage';

const DISMISSED_KEY = 'memory_galaxy_dismissed';

export default function PublicLayout() {
  const { pathname } = useLocation();
  const [showGalaxyEntry, setShowGalaxyEntry] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISSED_KEY) !== '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (pathname === '/galaxy') {
      try {
        sessionStorage.removeItem(DISMISSED_KEY);
      } catch {}
      setShowGalaxyEntry(true);
    }
  }, [pathname]);

  const enterListHome = () => {
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch {}
    setShowGalaxyEntry(false);
  };

  // 首次进 `/` 或访问 `/galaxy` 时，全屏展示情绪星河，不叠 Header/Footer
  if ((pathname === '/' && showGalaxyEntry) || pathname === '/galaxy') {
    return <MemoryGalaxyPage onExitToHome={enterListHome} activeMode="galaxy" />;
  }

  return (
    <>
      <a className="skip" href="#main">
        跳到主要内容
      </a>
      <Header />

      {/* 列表主页顶部的双版本切换条 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          padding: '8px 20px 0',
        }}
      >
        <Link
          to="/galaxy"
          onClick={() => {
            try {
              sessionStorage.removeItem(DISMISSED_KEY);
            } catch {}
            setShowGalaxyEntry(true);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            padding: '5px 12px',
            borderRadius: 999,
            border: '1px solid #D8CFC2',
            background: '#FAF7F2',
            color: '#4A3728',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          ✦ 切换到情绪星河
        </Link>
      </div>

      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
