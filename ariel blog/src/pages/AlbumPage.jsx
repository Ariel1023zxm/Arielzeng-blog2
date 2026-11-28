import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchEntryByKey } from '../lib/data';
import { parseImages, splitBlocks } from '../components/common/BodyBlocks';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSite } from '../context/SiteContext';
import NotFoundPage from './NotFoundPage';
import MediaImage from '../components/common/MediaImage';

export default function AlbumPage() {
  const { key } = useParams();
  const { data } = useSite();
  const siteName = (data && data.profile && data.profile.name) || '个人主页';

  const [entry, setEntry] = useState(null);
  const [state, setState] = useState('loading');
  const [zoomed, setZoomed] = useState('');

  useEffect(() => {
    let active = true;
    setState('loading');
    fetchEntryByKey(key)
      .then((item) => {
        if (!active) return;
        setEntry(item);
        setState(item ? 'done' : 'missing');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [key]);

  usePageMeta(entry ? `${entry.title || '相册'} · ${siteName}` : `相册 · ${siteName}`, {
    description: entry ? entry.excerpt || '' : ''
  });

  if (state === 'loading') {
    return (
      <div className="wrap" style={{ padding: '96px 0' }}>
        <p className="caption">正在打开相册…</p>
      </div>
    );
  }

  if (state !== 'done' || !entry) return <NotFoundPage />;

  const photos = parseImages(entry.body);
  const words = splitBlocks(entry.body).filter((block) => !block.startsWith('!['));

  return (
    <article className="wrap" data-component="album-page">
      <div className="album-head">
        <Link to="/" className="btn btn-quiet" style={{ paddingLeft: 0 }}>
          ← 回到首页
        </Link>
        <p className="eyebrow" style={{ marginTop: 20 }}>
          {entry.tag || '相册'}
        </p>
        <h1 className="h2" style={{ fontSize: 'clamp(26px, 4vw, 38px)', marginTop: 10 }}>
          {entry.title || '未命名相册'}
        </h1>
        <p className="caption" style={{ marginTop: 10 }}>
          {entry.date_label || ''}
          {photos.length > 0 ? `${entry.date_label ? ' · ' : ''}${photos.length} 张` : ''}
        </p>
        {entry.excerpt && (
          <p className="deck" style={{ marginTop: 18 }}>
            {entry.excerpt}
          </p>
        )}
      </div>

      {photos.length === 0 ? (
        <p className="caption" style={{ marginTop: 32 }}>
          这个相册还没有照片。
        </p>
      ) : (
        <div className="album-photos">
          {photos.map((photo, index) => (
            <button
              type="button"
              className="album-photo"
              key={`photo-${index}`}
              onClick={() => setZoomed(photo.src)}
              aria-label={photo.alt || `第 ${index + 1} 张`}
            >
              <MediaImage src={photo.src} alt={photo.alt || ''} />
            </button>
          ))}
        </div>
      )}

      {words.length > 0 && (
        <div className="album-words">
          {words.map((block, index) => (
            <p key={`w-${index}`}>{block}</p>
          ))}
        </div>
      )}

      {zoomed && (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setZoomed('')}>
          <MediaImage src={zoomed} alt="" loading="eager" />
          <span className="caption">点击任意处关闭</span>
        </div>
      )}
    </article>
  );
}


