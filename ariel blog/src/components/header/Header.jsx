import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useAuth } from '../../context/AuthContext';

const links = [
  { to: '/', label: '首页' },
  { to: '/about', label: '关于' },
  { to: '/archive', label: '文章' },
  { to: '/galaxy', label: '情绪星云' },
  { to: '/guestbook', label: '留言' },
  { to: '/admin', label: '后台' }
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { data } = useSite();
  const { isAuthed } = useAuth();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const siteProfile = (data && data.profile) || { name: '我的主页', latin: 'PERSONAL SITE' };

  return (
    <header className="site-head" data-component="site-header">
      <div className="wrap">
        <Link to="/" className="brand" aria-label="返回首页">
          <span className="brand-name">{siteProfile.name}</span>
          <span className="brand-latin">{siteProfile.latin}</span>
        </Link>

        <nav className="nav" aria-label="站内导航">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className="nav-link">
              {link.label}
            </NavLink>
          ))}
          <Link to={isAuthed ? '/admin' : '/access'} className="btn btn-primary">
            {isAuthed ? '去编辑' : '站长登录'}
          </Link>
        </nav>

        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-label={open ? '关闭菜单' : '打开菜单'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
        </button>
      </div>

      {open && (
        <div className="mobile-menu" data-component="mobile-menu">
          <div className="mobile-menu-top">
            <span className="brand-name">{siteProfile.name}</span>
            <button type="button" className="menu-btn" aria-label="关闭菜单" onClick={() => setOpen(false)}>
              <X size={18} strokeWidth={1.5} />
            </button>
          </div>
          {links.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
          <Link to={isAuthed ? '/admin' : '/access'}>{isAuthed ? '去编辑' : '站长登录'}</Link>
        </div>
      )}
    </header>
  );
}

