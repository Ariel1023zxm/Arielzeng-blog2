import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SectionBlock from '../components/sections/SectionBlock';
import FeaturedCarousel from '../components/home/FeaturedCarousel';
import { useSite } from '../context/SiteContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function HomePage() {
  const { data, loading, error } = useSite();
  const siteProfile = (data && data.profile) || { name: '我的主页', tagline: '', deck: '' };

  usePageMeta(siteProfile.name, { description: siteProfile.deck });

  if (loading) {
    return (
      <div className="wrap" style={{ padding: '96px 0' }}>
        <p className="caption">正在读取内容…</p>
      </div>
    );
  }

  return (
    <div className="wrap" data-component="home-page">
      <section className="home-hero" data-component="hero-section">
        <p className="eyebrow">{siteProfile.location || 'Personal site'}</p>
        <h1 className="display hero-title">{siteProfile.tagline || '这里是我的主页'}</h1>
        {siteProfile.deck && <p className="deck hero-deck">{siteProfile.deck}</p>}
        <div className="hero-actions">
          <a href="#blocks" className="btn btn-primary">
            看我在做什么
            <ArrowUpRight size={16} strokeWidth={1.5} />
          </a>
          <Link to="/access" className="btn btn-quiet">
            站长登录
          </Link>
        </div>
        {data && data.isDemo && (
          <p className="demo-note">
            当前显示的是示例排版。站长登录后在后台点「生成默认板块」，这里就会换成你自己的内容。
          </p>
        )}
        {error && <p className="field-error">读取数据库失败：{error}（当前显示示例排版）</p>}
      </section>

      <FeaturedCarousel
        items={(data ? data.sections : []).flatMap((section) =>
          (section.entries || []).filter((entry) => entry.featured)
        )}
      />

      <div className="blocks" id="blocks">
        {(data ? data.sections : []).map((section) => (
          <SectionBlock key={section.id} section={section} />
        ))}
      </div>

      {data && data.socials && data.socials.length > 0 && (
        <section className="block" data-component="social-block">
          <div className="section-head">
            <div>
              <p className="eyebrow">Elsewhere</p>
              <h2 className="h3" style={{ marginTop: 8 }}>
                其他入口
              </h2>
            </div>
          </div>
          <div className="social-list">
            {data.socials.map((item) =>
              item.url ? (
                <a
                  key={item.id}
                  className="social-row"
                  href={item.url}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <span className="social-name">{item.platform}</span>
                  <span className="social-note">{item.note}</span>
                </a>
              ) : (
                <div key={item.id} className="social-row">
                  <span className="social-name">{item.platform}</span>
                  <span className="social-note">{item.note || '待填链接'}</span>
                </div>
              )
            )}
          </div>
        </section>
      )}
    </div>
  );
}


