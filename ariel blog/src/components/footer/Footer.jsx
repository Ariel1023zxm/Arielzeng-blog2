import { Link } from 'react-router-dom';
import { useSite } from '../../context/SiteContext';

export default function Footer() {
  const { data } = useSite();
  const siteProfile = (data && data.profile) || { name: '我的主页', latin: '' };

  return (
    <footer className="site-foot" data-component="site-footer">
      <div className="wrap">
        <p className="caption" style={{ margin: 0 }}>
          {siteProfile.name}
          {siteProfile.latin ? ` · ${siteProfile.latin}` : ''}
        </p>
        <div className="foot-links">
          <Link to="/" className="caption">
            首页
          </Link>
          <Link to="/about" className="caption">
            关于
          </Link>
          <Link to="/archive" className="caption">
            文章
          </Link>
          <Link to="/guestbook" className="caption">
            留言
          </Link>
          <Link to="/admin" className="caption">
            后台
          </Link>
          <Link to="/access" className="caption">
            站长登录
          </Link>
        </div>
      </div>
    </footer>
  );
}


