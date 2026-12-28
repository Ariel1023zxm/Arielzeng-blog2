import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, ChevronDown, ChevronUp } from 'lucide-react';
import { entryKey } from '../../lib/data';
import { resolveVideo } from '../../lib/media';
import BodyBlocks, { firstImage, parseImages } from '../common/BodyBlocks';
import MediaImage from '../common/MediaImage';

const DEFAULT_LIMIT = 4;
const NOTES_LIMIT = 3;

const paragraphs = (text) =>
  (text || '')
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);

const isNotesSection = (section) =>
  section?.template === 'masonry' || section?.kind === 'notes';

/** 解析日期为时间戳，兼容 2026.12.4 / 2026-12-4 / 2026/12/4 / 中文年月日 */
function parseEntryDate(entry) {
  if (entry?.date_label) {
    const parts = String(entry.date_label)
      .trim()
      .match(/(\d{4})[./年-](\d{1,2})[./月-](\d{1,2})/);
    if (parts) {
      const y = Number(parts[1]);
      const m = String(parts[2]).padStart(2, '0');
      const d = String(parts[3]).padStart(2, '0');
      const parsed = Date.parse(`${y}-${m}-${d}`);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  if (entry?.created_at) {
    const parsed = Date.parse(entry.created_at);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

/** 按日期倒序（最新在最上面），日期相同再按 position 兜底 */
function sortEntriesByDateDesc(entries = []) {
  return [...entries].sort((a, b) => {
    const diff = parseEntryDate(b) - parseEntryDate(a);
    if (diff !== 0) return diff;
    return (Number(b.position) || 0) - (Number(a.position) || 0);
  });
}

function Empty({ hint }) {
  return (
    <div data-component="section-empty">
      <p className="caption">{hint || '这里还空着。'}</p>
    </div>
  );
}

/** 超过 limit 条时自动折叠，支持一键展开/收起 */
function CollapsibleList({ items, limit = DEFAULT_LIMIT, unit = '篇', children }) {
  const [expanded, setExpanded] = useState(false);
  const total = items.length;
  const hasMore = total > limit;
  const visibleItems = expanded || !hasMore ? items : items.slice(0, limit);

  return (
    <>
      {children(visibleItems)}
      {hasMore && (
        <div className="section-toggle-wrap" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="btn btn-quiet section-toggle-btn"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? (
              <>
                收起内容
                <ChevronUp size={15} strokeWidth={1.6} />
              </>
            ) : (
              <>
                展开全部（共 {total} {unit}）
                <ChevronDown size={15} strokeWidth={1.6} />
              </>
            )}
          </button>
        </div>
      )}
    </>
  );
}

/** 按标签分组，没打标签的归到整组 */
const groupByTag = (entries) => {
  const groups = [];
  entries.forEach((entry) => {
    const name = (entry.tag || '').trim();
    const found = groups.find((group) => group.name === name);
    if (found) found.items.push(entry);
    else groups.push({ name, items: [entry] });
  });
  return groups;
};

const GroupHead = ({ name, show }) => {
  if (!show || !name) return null;
  return <p className="eyebrow album-group">{name}</p>;
};

/** 横向滑动轨道：一排横着排，左右滑动看更多，不拉高页面 */
function ShelfTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  return (
    <div
      className="shelf-track"
      data-component="entry-shelf"
      style={{
        display: 'flex',
        flexDirection: 'row',
        gap: 16,
        overflowX: 'auto',
        paddingBottom: 10,
        scrollSnapType: 'x mandatory'
      }}
    >
      {entries.map((entry) => {
        const cover = entry.cover_url || firstImage(entry.body);
        return (
          <Link
            key={entry.id}
            to={`/post/${entryKey(entry)}`}
            className="card-item shelf-card"
            style={{
              flex: '0 0 280px',
              scrollSnapAlign: 'start'
            }}
          >
            {cover && <MediaImage className="card-cover" src={cover} alt="" />}
            <span className="meta">{entry.date_label || ' '}</span>
            <h3 className="card-title">{entry.title || '未命名'}</h3>
            {(entry.excerpt || entry.body) && (
              <p className="card-body">{entry.excerpt || paragraphs(entry.body)[0]}</p>
            )}
            {entry.tag && <span className="tag">{entry.tag}</span>}
          </Link>
        );
      })}
    </div>
  );
}

function ListTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  return (
    <CollapsibleList items={entries} limit={DEFAULT_LIMIT}>
      {(visibleEntries) => (
        <div>
          {visibleEntries.map((entry) => (
            <Link key={entry.id} to={`/post/${entryKey(entry)}`} className="note-row" data-component="entry-row">
              <span className="meta">{entry.date_label || ' '}</span>
              <span>
                {entry.cover_url && <MediaImage className="row-cover" src={entry.cover_url} alt="" />}
                <span className="note-title">{entry.title || '未命名'}</span>
                {entry.excerpt && (
                  <span className="note-ex" style={{ display: 'block' }}>
                    {entry.excerpt}
                  </span>
                )}
                {entry.tag && (
                  <span className="note-foot">
                    <span className="tag">{entry.tag}</span>
                  </span>
                )}
              </span>
            </Link>
          ))}
        </div>
      )}
    </CollapsibleList>
  );
}

function CardsTemplate({ entries, isNotes }) {
  if (!entries.length) return <Empty />;
  const limit = isNotes ? NOTES_LIMIT : 4;
  const unit = isNotes ? '条' : '篇';

  return (
    <CollapsibleList items={entries} limit={limit} unit={unit}>
      {(visibleEntries) => (
        <div className="cards-grid" data-component="entry-cards">
          {visibleEntries.map((entry) => (
            <Link key={entry.id} to={`/post/${entryKey(entry)}`} className="card-item">
              {entry.cover_url && <MediaImage className="card-cover" src={entry.cover_url} alt="" />}
              <span className="meta">{entry.date_label || ' '}</span>
              <h3 className="card-title">{entry.title || '未命名'}</h3>
              {entry.body && <p className="card-body">{paragraphs(entry.body)[0]}</p>}
              {entry.tag && <span className="tag">{entry.tag}</span>}
            </Link>
          ))}
        </div>
      )}
    </CollapsibleList>
  );
}

function TimelineTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  return (
    <CollapsibleList items={entries} limit={DEFAULT_LIMIT}>
      {(visibleEntries) => (
        <div className="timeline" data-component="entry-timeline">
          {visibleEntries.map((entry) => (
            <div className="tl-row" key={entry.id}>
              <span className="meta">{entry.date_label || ' '}</span>
              <div className="tl-body">
                <p className="tl-text">
                  {entry.title && <strong className="tl-title">{entry.title}</strong>}
                  {entry.title && entry.body ? ' ' : ''}
                  {entry.body}
                </p>
                {entry.tag && <span className="tag tl-tag">{entry.tag}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </CollapsibleList>
  );
}

function ProseTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  return (
    <div data-component="entry-prose">
      <BodyBlocks text={entries.map((entry) => entry.body).join('\n\n')} />
    </div>
  );
}

/** 相册集：一条内容 = 一个相册，正文里的图片就是这个相册的照片 */
function AlbumTemplate({ entries }) {
  if (!entries.length) {
    return (
      <div className="gallery-empty" data-component="gallery-empty">
        <p className="deck">照片还在整理。</p>
      </div>
    );
  }

  const groups = groupByTag(entries);
  const showGroupName = groups.filter((group) => group.name).length > 0;

  return (
    <div data-component="entry-albums">
      {groups.map((group) => (
        <div key={group.name || 'default'}>
          <GroupHead name={group.name} show={showGroupName} />
          <div className="album-grid">
            {group.items.map((entry) => {
              const photos = parseImages(entry.body);
              const cover = entry.cover_url || (photos.length > 0 ? photos[0].src : '');
              return (
                <Link key={entry.id} to={`/album/${entryKey(entry)}`} className="album-card">
                  <span className="album-thumb">
                    {cover ? (
                      <MediaImage src={cover} alt="" />
                    ) : (
                      <span className="album-thumb-empty">空相册</span>
                    )}
                    {photos.length > 1 && <span className="album-count">{photos.length}</span>}
                  </span>
                  <span className="album-info">
                    <strong className="album-title">{entry.title || '未命名相册'}</strong>
                    {entry.excerpt && <span className="caption album-note">{entry.excerpt}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function VideoCard({ entry }) {
  const [playing, setPlaying] = useState(false);
  const video = resolveVideo(entry.media_url);
  const poster = entry.cover_url || firstImage(entry.body);

  if (video.type === 'none') {
    return (
      <div className="video-card is-empty">
        <div className="video-frame video-empty">还没填视频地址</div>
        <strong className="video-title">{entry.title || '未命名'}</strong>
        <span className="caption">这个位置还留着。</span>
      </div>
    );
  }

  return (
    <div className="video-card">
      <div className="video-frame">
        {playing && video.type === 'iframe' && (
          <iframe
            src={video.src}
            title={entry.title || '视频'}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
        {playing && video.type === 'video' && <video src={video.src} controls autoPlay playsInline />}
        {!playing && (
          <button
            type="button"
            className="video-poster"
            onClick={() => setPlaying(true)}
            aria-label={`播放 ${entry.title || ''}`}
          >
            {poster ? <MediaImage src={poster} alt="" /> : <span className="video-poster-empty" />}
            {video.type !== 'link' ? (
              <span className="video-play">
                <Play size={18} strokeWidth={1.8} fill="currentColor" />
              </span>
            ) : null}
          </button>
        )}
      </div>
      <strong className="video-title">{entry.title || '未命名'}</strong>
      {entry.excerpt && <span className="caption video-note">{entry.excerpt}</span>}
      <span className="caption video-foot">
        {video.platform}
        {video.type === 'link' && (
          <>
            {' · '}
            <a href={video.src} target="_blank" rel="noreferrer">
              打开原链接
            </a>
          </>
        )}
      </span>
    </div>
  );
}

function VideoTemplate({ entries }) {
  if (!entries.length) {
    return (
      <div className="gallery-empty" data-component="video-empty-state">
        <p className="deck">视频还在整理。</p>
      </div>
    );
  }

  const groups = groupByTag(entries);
  const showGroupName = groups.filter((group) => group.name).length > 0;

  return (
    <div data-component="entry-videos">
      {groups.map((group) => (
        <div key={group.name || 'default'}>
          <GroupHead name={group.name} show={showGroupName} />
          <div className="video-grid">
            {group.items.map((entry) => (
              <VideoCard key={entry.id} entry={entry} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** 金句 / 摘录：大字排在中间，标题当出处 */
function QuotesTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  return (
    <CollapsibleList items={entries} limit={DEFAULT_LIMIT}>
      {(visibleEntries) => (
        <div className="quotes" data-component="entry-quotes">
          {visibleEntries.map((entry) => (
            <figure className="quote-item" key={entry.id}>
              <blockquote>{entry.body || entry.title}</blockquote>
              {(entry.title || entry.tag) && (
                <figcaption>
                  {entry.title && <span>{entry.title}</span>}
                  {entry.tag && <span className="quote-tag">{entry.tag}</span>}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}
    </CollapsibleList>
  );
}

/** 折叠问答：标题是问题，正文是答案 */
function FaqTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  return (
    <div className="faq" data-component="entry-faq">
      {entries.map((entry) => (
        <details className="faq-item" key={entry.id}>
          <summary>
            <span>{entry.title || '未命名'}</span>
            <span className="faq-sign" aria-hidden="true">
              ＋
            </span>
          </summary>
          <div className="faq-answer">
            <BodyBlocks text={entry.body} />
          </div>
        </details>
      ))}
    </div>
  );
}

/** 步骤 / 流程：自动编号 */
function StepsTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  return (
    <ol className="steps" data-component="entry-steps">
      {entries.map((entry, index) => (
        <li className="step-item" key={entry.id}>
          <span className="step-num">{String(index + 1).padStart(2, '0')}</span>
          <div className="step-body">
            <strong className="step-title">{entry.title || '未命名'}</strong>
            {entry.excerpt && <span className="caption step-note">{entry.excerpt}</span>}
            {entry.body && <BodyBlocks text={entry.body} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** 外链墙：标题是名字，链接地址存在「视频 / 外链地址」，正文是说明 */
function LinksTemplate({ entries }) {
  if (!entries.length) return <Empty />;
  const hostOf = (url) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  };
  return (
    <div className="links" data-component="entry-links">
      {entries.map((entry) => {
        const href =
          (entry.media_url || '').trim() ||
          (/^https?:\/\//.test(entry.excerpt || '') ? entry.excerpt.trim() : '');
        return (
          <a
            className="link-item"
            key={entry.id}
            href={href || '#'}
            target={href ? '_blank' : undefined}
            rel="noreferrer"
          >
            <span className="link-main">
              <strong className="link-title">{entry.title || '未命名'}</strong>
              {entry.body && <span className="caption link-note">{paragraphs(entry.body)[0]}</span>}
            </span>
            <span className="link-host">{href ? hostOf(href) : '未填链接'}</span>
          </a>
        );
      })}
    </div>
  );
}

/** 便签墙：短句瀑布流，适合碎碎念（按日期倒序，默认折叠只看最新 3 条） */
function MasonryTemplate({ entries }) {
  if (!entries.length) return <Empty />;

  return (
    <CollapsibleList items={entries} limit={NOTES_LIMIT} unit="条">
      {(visibleEntries) => (
        <div className="masonry" data-component="entry-masonry">
          {visibleEntries.map((entry) => (
            <article className="masonry-item" key={entry.id}>
              {entry.date_label && <span className="meta">{entry.date_label}</span>}
              {entry.title && <strong className="masonry-title">{entry.title}</strong>}
              {entry.body && <p className="masonry-text">{entry.body}</p>}
              {entry.tag && <span className="tag">{entry.tag}</span>}
            </article>
          ))}
        </div>
      )}
    </CollapsibleList>
  );
}

const templates = {
  shelf: ShelfTemplate,
  list: ListTemplate,
  cards: CardsTemplate,
  timeline: TimelineTemplate,
  prose: ProseTemplate,
  gallery: AlbumTemplate,
  videos: VideoTemplate,
  quotes: QuotesTemplate,
  faq: FaqTemplate,
  steps: StepsTemplate,
  links: LinksTemplate,
  masonry: MasonryTemplate
};

export const templateOptions = [
  { value: 'shelf', label: '横排滑动 · 左右滑看更多' },
  { value: 'cards', label: '卡片 · 多列网格（默认收起多余）' },
  { value: 'list', label: '列表 · 日期 + 标题（默认收起多余）' },
  { value: 'timeline', label: '时间线 · 左侧日期（默认收起多余）' },
  { value: 'prose', label: '长文 · 单栏阅读' },
  { value: 'gallery', label: '相册集 · 图片分组' },
  { value: 'videos', label: '视频集 · 按标签分组' },
  { value: 'quotes', label: '金句 · 大字摘录' },
  { value: 'faq', label: '问答 · 折叠展开' },
  { value: 'steps', label: '步骤 · 自动编号' },
  { value: 'links', label: '外链墙 · 站点收藏' },
  { value: 'masonry', label: '便签墙 · 瀑布流短句（默认最新 3 条）' }
];

export default function SectionBlock({ section }) {
  const Template = templates[section.template] || ListTemplate;
  const notesMode = isNotesSection(section);

  const entries = useMemo(() => {
    const raw = section.entries || [];
    return notesMode ? sortEntriesByDateDesc(raw) : raw;
  }, [section.entries, notesMode]);

  const listKey = `${section.id}-${entries.length}-${entries[0]?.id || ''}`;

  return (
    <section
      className="block"
      id={`section-${section.id}`}
      data-component={`block-${section.template}`}
    >
      <div className="section-head">
        <div>
          <p className="eyebrow">{section.kind}</p>
          <h2 className="h3" style={{ marginTop: 8 }}>
            {section.title}
          </h2>
        </div>
        {section.subtitle && <p className="caption section-sub">{section.subtitle}</p>}
      </div>
      <Template key={listKey} entries={entries} isNotes={notesMode} />
    </section>
  );
}
