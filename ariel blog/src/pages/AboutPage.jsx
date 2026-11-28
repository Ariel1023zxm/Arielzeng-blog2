import { useEffect, useState } from 'react';
import BodyBlocks from '../components/common/BodyBlocks';
import { fetchPublicSite } from '../lib/data';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSite } from '../context/SiteContext';

export default function AboutPage() {
  const { data } = useSite();
  const siteProfile = (data && data.profile) || { name: '关于我' };
  const [section, setSection] = useState(null);
  const [state, setState] = useState('loading');

  usePageMeta(`关于 · ${siteProfile.name}`, { description: '关于我，以及我在做的事。' });

  useEffect(() => {
    let active = true;
    fetchPublicSite()
      .then((site) => {
        if (!active) return;
        const about =
          site.sections.find((item) => item.kind === 'about') ||
          site.sections.find((item) => /关于/.test(item.title)) ||
          null;
        setSection(about);
        setState('done');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="wrap" data-component="about-page">
      <div className="about-layout">
        <aside className="meta-rail">
          <p className="eyebrow">About</p>
          <span className="meta">{siteProfile.latin || ''}</span>
          {siteProfile.location && <span className="meta">{siteProfile.location}</span>}
        </aside>

        <div>
          <h1 className="h2" style={{ fontSize: 'clamp(28px, 4vw, 40px)', lineHeight: 1.24 }}>
            {section ? section.title : '关于我'}
          </h1>

          {state === 'loading' && <p className="caption" style={{ marginTop: 24 }}>正在读取…</p>}
          {state === 'error' && <p className="field-error">读取失败，刷新试试。</p>}
          {state === 'done' && !section && (
            <p className="caption" style={{ marginTop: 24 }}>
              还没有「关于我」这个板块。在后台新建一个板块，类型标签写 `about`，内容就会出现在这一页。
            </p>
          )}

          {section &&
            section.entries.map((entry, index) => (
              <div key={entry.id} style={{ marginTop: index === 0 ? 28 : 40 }}>
                {index > 0 && entry.title && (
                  <h2 className="h3" style={{ marginBottom: 12 }}>
                    {entry.title}
                  </h2>
                )}
                <BodyBlocks text={entry.body} />
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
