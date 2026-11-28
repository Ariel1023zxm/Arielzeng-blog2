import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { entryKey } from '../../lib/data';
import MediaImage from '../common/MediaImage';

export default function FeaturedCarousel({ items }) {
  const trackRef = useRef(null);
  const [scrollable, setScrollable] = useState(false);

  const list = items || [];

  useEffect(() => {
    const track = trackRef.current;
    if (!track) {
      setScrollable(false);
      return undefined;
    }
    const measure = () => {
      // 只有真的溢出时才提示「左右滑动」
      setScrollable(track.scrollWidth - track.clientWidth > 4);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [list.length]);

  if (list.length === 0) return null;

  return (
    <section className="featured" data-component="featured-carousel">
      <div className="section-head">
        <div>
          <p className="eyebrow">Selected</p>
          <h2 className="h3" style={{ marginTop: 8 }}>
            精选
          </h2>
        </div>
        <p className="caption section-sub">{scrollable ? '左右滑动' : ''}</p>
      </div>

      <div className="featured-track" ref={trackRef}>
        {list.map((item) => (
          <Link
            key={item.id}
            to={`/post/${entryKey(item)}`}
            className={`featured-card${item.cover_url ? ' has-cover' : ''}`}
          >
            {item.cover_url && <MediaImage src={item.cover_url} alt="" />}
            <div className="featured-text">
              <span className="meta">{item.date_label || '　'}</span>
              <h3 className="featured-title">{item.title || '未命名'}</h3>
              {item.excerpt && <p className="featured-ex">{item.excerpt}</p>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
