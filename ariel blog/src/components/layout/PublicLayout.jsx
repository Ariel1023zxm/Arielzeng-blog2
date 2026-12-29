import { Link, Outlet } from 'react-router-dom';
import Header from '../header/Header';
import Footer from '../footer/Footer';

/** 普通 Blog 是默认公开首页；情绪星云作为独立视图由 /galaxy 路由承载。 */
export default function PublicLayout() {
  return (
    <>
      <a className="skip" href="#main">
        跳到主要内容
      </a>
      <Header />
      <div className="view-switch wrap" aria-label="切换浏览视图">
        <Link to="/galaxy" className="view-switch-link">
          <span aria-hidden="true">✦</span> 探索情绪星云
        </Link>
      </div>
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
