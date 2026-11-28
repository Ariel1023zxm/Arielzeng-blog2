import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { entryKey, fetchPublicEntries } from '../lib/data';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSite } from '../context/SiteContext';

export default function ArchivePage() {
  const { data } = useSite();
  const siteName = (data && data.profile && data.profile.name) || '个人博客';
  const [items, setItems] = useState([]);
  const [state, setState] = useState('loading');

  usePageMeta(`全部文章 · ${siteName}`, { description: '按时间倒序排列的全部文章。' });

  useEffect(() => {
    let active = true;
    fetchPublicEntries()
      .then((rows) => {
        if (active) {
          setItems(rows);
          setState('done');
        }
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const groups = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const year = (item.date_label || '').slice(0, 4) || '未标年份';
      if (!map.has(year)) map.set(year, []);
      map.get(year).push(item);
    });
    return Array.from(map.entries());
  }, [items]);

  return (
    <div className="wrap" data-component="archive-page">
      <div className="page-head" style={{ maxWidth: '40em' }}>
        <p className="eyebrow">Archive</p>
        <h1 className="h2" style={{ marginTop: 14 }}>
          全部文章
        </h1>
        <p className="deck" style={{ marginTop: 16 }}>
          共 {items.length} 篇，按时间倒序。
        </p>
      </div>

      {state === 'loading' && <p className="caption" style={{ paddingTop: 24 }}>正在读取…</p>}
      {state === 'error' && <p className="field-error">读取失败，刷新试试。</p>}
      {state === 'done' && items.length === 0 && (
        <p className="caption" style={{ paddingTop: 24 }}>
          还没有公开的文章。在后台「内容」里发布一篇，它就会出现在这里。
        </p>
      )}

      {groups.map(([year, rows]) => (
        <section className="archive-year" key={year}>
          <p className="eyebrow" style={{ margin: '32px 0 4px' }}>
            {year}
          </p>
          <div>
            {rows.map((item) => (
              <Link key={item.id} to={`/post/${entryKey(item)}`} className="note-row">
                <span className="meta">{item.date_label || '　'}</span>
                <span>
                  <span className="note-title">{item.title || '未命名'}</span>
                  {item.excerpt && (
                    <span className="note-ex" style={{ display: 'block' }}>
                      {item.excerpt}
                    </span>
                  )}
                  {item.tag && (
                    <span className="note-foot">
                      <span className="tag">{item.tag}</span>
                    </span>
                  )}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
