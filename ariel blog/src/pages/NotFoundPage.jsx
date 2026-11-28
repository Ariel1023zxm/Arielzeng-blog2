import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';

export default function NotFoundPage() {
  usePageMeta('页面不存在 · 林知远', { noindex: true });

  return (
    <div className="wrap" data-component="not-found">
      <div className="notfound">
        <p className="eyebrow">404</p>
        <h1 className="display" style={{ fontSize: 'clamp(32px, 5vw, 44px)' }}>
          这一页没有被写出来。
        </h1>
        <p className="deck">
          可能是链接换过了，也可能是它还在草稿里。你可以回到首页，或者看看公开的文章。
        </p>
        <div className="hero-actions">
          <Link to="/" className="btn btn-primary">
            回到首页
          </Link>
          <Link to="/writing" className="btn btn-quiet">
            看看文章
          </Link>
        </div>
      </div>
    </div>
  );
}
