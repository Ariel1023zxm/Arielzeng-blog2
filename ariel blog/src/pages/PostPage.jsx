
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Link2 } from 'lucide-react';
import { entryKey, fetchEntryByKey, fetchPublicEntries } from '../lib/data';
import BodyBlocks from '../components/common/BodyBlocks';
import MediaImage from '../components/common/MediaImage';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSite } from '../context/SiteContext';
import NotFoundPage from './NotFoundPage';

const paragraphs = (text) =>
  (text || '')
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);

const normalizeKey = (value) => {
  if (value === undefined || value === null) return '';
  return String(value).trim();
};

const decodeKey = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const findEntryInList = (list, key) => {
  const target = normalizeKey(key);
  const decodedTarget = normalizeKey(decodeKey(target));

  if (!target) return null;

  return list.find((item) => {
    const candidates = [
      item.id,
      item.slug,
      entryKey(item)
    ].map(normalizeKey);

    return candidates.some(
      (candidate) =>
        candidate === target || candidate === decodedTarget
    );
  }) || null;
};

export default function PostPage() {
  const { key } = useParams();
  const { data } = useSite();
  const siteName = (data && data.profile && data.profile.name) || '个人博客';

  const [entry, setEntry] = useState(null);
  const [all, setAll] = useState([]);
  const [state, setState] = useState('loading');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    setState('loading');
    setEntry(null);

    const load = async () => {
      const [detailResult, listResult] = await Promise.allSettled([
        fetchEntryByKey(key),
        fetchPublicEntries()
      ]);

      if (!active) return;

      const list =
        listResult.status === 'fulfilled' && Array.isArray(listResult.value)
          ? listResult.value
          : [];

      const detail =
        detailResult.status === 'fulfilled'
          ? detailResult.value
          : null;

      // 优先使用详情查询结果；失败时从公开文章列表中匹配。
      const matched = detail || findEntryInList(list, key);

      setAll(list);
      setEntry(matched);
      setState('done');
    };

    load().catch(() => {
      if (active) setState('error');
    });

    return () => {
      active = false;
    };
  }, [key]);

  usePageMeta(entry ? `${entry.title} · ${siteName}` : `文章 · ${siteName}`, {
    description: entry ? entry.excerpt || paragraphs(entry.body)[0] : ''
  });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (state === 'loading') {
    return (
      <div className="wrap" style={{ padding: '96px 0' }}>
        <p className="caption">正在打开这篇文章…</p>
      </div>
    );
  }

  if (state === 'error' || !entry) {
    return <NotFoundPage />;
  }

  const siblings = all.filter(
    (item) => item.section_id === entry.section_id
  );

  const index = siblings.findIndex((item) => item.id === entry.id);
  const newer = index > 0 ? siblings[index - 1] : null;
  const older =
    index >= 0 && index < siblings.length - 1
      ? siblings[index + 1]
      : null;

  return (
    <article className="wrap" data-component="post-page">
      <div className="article-layout">
        <aside className="meta-rail">
          {entry.tag && <span className="eyebrow">{entry.tag}</span>}
          {entry.date_label && <span className="meta">{entry.date_label}</span>}

          <Link to="/archive" className="btn btn-quiet">
            全部文章
          </Link>

          <button
            type="button"
            className="btn btn-quiet"
            onClick={copyLink}
            style={{ gap: 6 }}
          >
            {copied ? (
              <Check size={13} strokeWidth={1.6} />
            ) : (
              <Link2 size={13} strokeWidth={1.6} />
            )}
            {copied ? '链接已复制' : '复制链接'}
          </button>
        </aside>

        <div>
          {entry.layout === 'wide' && entry.cover_url && (
            <MediaImage
              className="post-cover is-wide"
              src={entry.cover_url}
              alt=""
            />
          )}

          <header style={{ marginBottom: 32 }}>
            <h1
              className="h2"
              style={{
                fontSize: 'clamp(28px, 4vw, 40px)',
                lineHeight: 1.24
              }}
            >
              {entry.title || '未命名'}
            </h1>

            {entry.excerpt && (
              <p className="deck" style={{ marginTop: 18 }}>
                {entry.excerpt}
              </p>
            )}
          </header>

          {entry.layout !== 'wide' && entry.cover_url && (
            <MediaImage className="post-cover" src={entry.cover_url} alt="" />
          )}

          <BodyBlocks text={entry.body} />

          {entry.tag && (
            <div className="tag-line">
              <span className="tag">{entry.tag}</span>
            </div>
          )}

          <div className="article-foot">
            {newer ? (
              <Link to={`/post/${entryKey(newer)}`}>
                <span className="caption">← 较新的一篇</span>
                <strong>{newer.title}</strong>
              </Link>
            ) : (
              <div />
            )}

            {older && (
              <Link to={`/post/${entryKey(older)}`}>
                <span className="caption">较早的一篇 →</span>
                <strong>{older.title}</strong>
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
