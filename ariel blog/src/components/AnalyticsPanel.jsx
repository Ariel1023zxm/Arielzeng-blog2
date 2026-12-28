// src/components/AnalyticsPanel.jsx
import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';

function safeDecode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function parseContentKey(path) {
  const clean = (path || '').trim() || '/';
  if (clean.startsWith('/post/')) {
    return { type: 'post', key: safeDecode(clean.replace('/post/', '').split('?')[0]) };
  }
  if (clean.startsWith('/album/')) {
    return { type: 'album', key: safeDecode(clean.replace('/album/', '').split('?')[0]) };
  }
  return { type: 'page', key: clean };
}

function formatPageLabel(path, entryMap) {
  const clean = (path || '').trim() || '/';
  const exactMap = {
    '/': '首页 (/)',
    '/about': '关于我 (/about)',
    '/archive': '归档页 (/archive)',
    '/guestbook': '留言板 (/guestbook)',
  };
  if (exactMap[clean]) return exactMap[clean];

  const parsed = parseContentKey(clean);
  if (parsed.type === 'post' || parsed.type === 'album') {
    const hit = entryMap.get(parsed.key);
    const prefix = parsed.type === 'album' ? '相册' : '文章';
    return hit ? `${prefix}：${hit.title}` : `${prefix}：${parsed.key}`;
  }
  return clean;
}

export default function AnalyticsPanel({ sections: propSections = null }) {
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;

    async function loadCatalog() {
      if (Array.isArray(propSections) && propSections.length > 0) {
        const flat = [];
        propSections.forEach((sec) => {
          (sec.entries || []).forEach((entry) => {
            flat.push({
              id: entry.id,
              slug: entry.slug || '',
              title: entry.title || '未命名',
              sectionId: sec.id,
              sectionTitle: sec.title || sec.kind || '未命名板块',
            });
          });
        });
        if (active) setCatalog(flat);
        return;
      }

      const [{ data: secData }, { data: entryData }] = await Promise.all([
        supabase.from('page_sections').select('id, title, kind'),
        supabase.from('page_entries').select('id, section_id, slug, title'),
      ]);

      if (!active) return;
      const secMap = new Map((secData || []).map((s) => [s.id, s.title || s.kind || '未命名板块']));
      const flat = (entryData || []).map((e) => ({
        id: e.id,
        slug: e.slug || '',
        title: e.title || '未命名',
        sectionId: e.section_id,
        sectionTitle: secMap.get(e.section_id) || '未命名板块',
      }));
      setCatalog(flat);
    }

    loadCatalog();
    return () => {
      active = false;
    };
  }, [propSections]);

  useEffect(() => {
    let active = true;

    async function loadVisits() {
      setLoading(true);
      setErrorMsg('');
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('page_visits')
        .select('id, path, referrer, device_type, app_source, visitor_id, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(5000);

      if (!active) return;
      if (error) {
        console.warn('[AnalyticsPanel] loadVisits failed:', error.message);
        setErrorMsg(`读取访问记录失败：${error.message}`);
        setRows([]);
      } else {
        setRows(data || []);
      }
      setLoading(false);
    }

    loadVisits();
    return () => {
      active = false;
    };
  }, [days]);

  const entryMap = useMemo(() => {
    const map = new Map();
    catalog.forEach((item) => {
      if (item.slug) map.set(String(item.slug), item);
      if (item.id) map.set(String(item.id), item);
    });
    return map;
  }, [catalog]);

  const stats = useMemo(() => {
    const pv = rows.length;
    const visitorBuckets = new Map();

    // rows 已按 created_at 倒序，同一 visitor_id 首次遇到的即为其“最后动作”
    rows.forEach((r) => {
      const vid = (r.visitor_id || '').trim() || `row-${r.id}`;
      if (!visitorBuckets.has(vid)) {
        visitorBuckets.set(vid, r);
      }
    });

    const uv = new Set(
      rows.map((r) => (r.visitor_id || '').trim()).filter(Boolean)
    ).size;

    const countBy = (list, getter) => {
      const map = {};
      list.forEach((item) => {
        const key = getter(item) || 'Unknown';
        map[key] = (map[key] || 0) + 1;
      });
      return Object.entries(map).sort((a, b) => b[1] - a[1]);
    };

    const resolveMeta = (path) => {
      const clean = (path || '').trim() || '/';
      const parsed = parseContentKey(clean);
      if (parsed.type === 'post' || parsed.type === 'album') {
        const hit = entryMap.get(parsed.key);
        return {
          isContent: true,
          contentLabel: hit ? hit.title : parsed.key,
          sectionLabel: hit ? hit.sectionTitle : '未匹配板块',
        };
      }
      const staticSection = {
        '/': '首页',
        '/about': '关于我',
        '/archive': '归档页',
        '/guestbook': '留言板',
      }[clean];
      return {
        isContent: false,
        contentLabel: formatPageLabel(clean, entryMap),
        sectionLabel: staticSection || '其他页面',
      };
    };

    const contentRows = rows
      .map((r) => ({ row: r, meta: resolveMeta(r.path) }))
      .filter((x) => x.meta.isContent);

    const lastActions = Array.from(visitorBuckets.values()).map((r) => ({
      row: r,
      meta: resolveMeta(r.path),
    }));

    return {
      pv,
      uv,
      devices: countBy(rows, (r) => (r.device_type || '').trim() || 'Unknown'),
      apps: countBy(rows, (r) => (r.app_source || '').trim() || 'Unknown').slice(0, 6),
      pages: countBy(rows, (r) => formatPageLabel(r.path, entryMap)).slice(0, 6),
      topArticles: countBy(
        contentRows,
        (x) => `${x.meta.contentLabel}（${x.meta.sectionLabel}）`
      ).slice(0, 6),
      topSections: countBy(contentRows, (x) => x.meta.sectionLabel).slice(0, 6),
      lastActionSections: countBy(lastActions, (x) => x.meta.sectionLabel).slice(0, 6),
      recentTrails: lastActions.slice(0, 15),
      resolveMeta,
    };
  }, [rows, entryMap]);

  const exportCSV = () => {
    const headers = [
      '时间',
      '页面路径',
      '页面名称',
      '所属板块',
      '设备类型',
      '来源App/浏览器',
      '来源网址',
      '匿名访客ID',
    ];
    const csvRows = [
      headers.join(','),
      ...rows.map((r) => {
        const meta = stats.resolveMeta(r.path);
        return [
          r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : '',
          `"${String(r.path || '').replace(/"/g, '""')}"`,
          `"${formatPageLabel(r.path, entryMap).replace(/"/g, '""')}"`,
          `"${String(meta.sectionLabel || '').replace(/"/g, '""')}"`,
          `"${String(r.device_type || '').replace(/"/g, '""')}"`,
          `"${String(r.app_source || '').replace(/"/g, '""')}"`,
          `"${String(r.referrer || '').replace(/"/g, '""')}"`,
          `"${String(r.visitor_id || '').replace(/"/g, '""')}"`,
        ].join(',');
      }),
    ];
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blog-analytics-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ background: '#FAF7F2', border: '1px solid #E5DDD0', borderRadius: 12, padding: 20, marginTop: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, color: '#3E3328' }}>访问数据统计（仅站长可见）</h3>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: '#8A7E72' }}>
            已按访客最新记录核实「最后动作」，并反查文章所属板块。
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => setDays(7)}
            style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #D8CFC2', background: days === 7 ? '#6B4F35' : '#fff', color: days === 7 ? '#fff' : '#3E3328', cursor: 'pointer' }}
          >
            最近 7 天
          </button>
          <button
            type="button"
            onClick={() => setDays(30)}
            style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #D8CFC2', background: days === 30 ? '#6B4F35' : '#fff', color: days === 30 ? '#fff' : '#3E3328', cursor: 'pointer' }}
          >
            最近 30 天
          </button>
          <button
            type="button"
            onClick={exportCSV}
            disabled={rows.length === 0}
            style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: '#4A3728', color: '#fff', cursor: rows.length ? 'pointer' : 'not-allowed' }}
          >
            导出 CSV
          </button>
        </div>
      </div>

      {loading ? (
        <p style={{ color: '#8A7E72', marginTop: 16 }}>加载中...</p>
      ) : errorMsg ? (
        <p style={{ color: '#A63A2B', marginTop: 16 }}>{errorMsg}</p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 24, marginTop: 16, marginBottom: 20, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 12, color: '#8A7E72' }}>总浏览量 (PV)</div>
              <div style={{ fontSize: 28, fontWeight: 600, color: '#3E3328' }}>{stats.pv}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#8A7E72' }}>独立访客 (UV)</div>
              <div style={{ fontSize: 28, fontWeight: 600, color: '#3E3328' }}>{stats.uv}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <div>
              <strong style={{ fontSize: 13, color: '#6B4F35' }}>热门板块（内容归因）</strong>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: '#3E3328' }}>
                {stats.topSections.length ? (
                  stats.topSections.map(([k, v]) => <li key={k}>{k}: {v}</li>)
                ) : (
                  <li>暂无文章/相册点击</li>
                )}
              </ul>
            </div>
            <div>
              <strong style={{ fontSize: 13, color: '#6B4F35' }}>热门文章 / 相册</strong>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: '#3E3328' }}>
                {stats.topArticles.length ? (
                  stats.topArticles.map(([k, v]) => <li key={k}>{k}: {v}</li>)
                ) : (
                  <li>暂无文章/相册点击</li>
                )}
              </ul>
            </div>
            <div>
              <strong style={{ fontSize: 13, color: '#6B4F35' }}>最后动作归因板块</strong>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: '#3E3328' }}>
                {stats.lastActionSections.map(([k, v]) => <li key={k}>{k}: {v}</li>)}
              </ul>
            </div>
            <div>
              <strong style={{ fontSize: 13, color: '#6B4F35' }}>热门页面</strong>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: '#3E3328' }}>
                {stats.pages.map(([k, v]) => <li key={k}>{k}: {v}</li>)}
              </ul>
            </div>
            <div>
              <strong style={{ fontSize: 13, color: '#6B4F35' }}>设备类型</strong>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: '#3E3328' }}>
                {stats.devices.map(([k, v]) => <li key={k}>{k}: {v}</li>)}
              </ul>
            </div>
            <div>
              <strong style={{ fontSize: 13, color: '#6B4F35' }}>来源 App / 浏览器</strong>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: '#3E3328' }}>
                {stats.apps.map(([k, v]) => <li key={k}>{k}: {v}</li>)}
              </ul>
            </div>
          </div>

          <div style={{ marginTop: 20, borderTop: '1px solid #E5DDD0', paddingTop: 14 }}>
            <strong style={{ fontSize: 13, color: '#6B4F35' }}>访客最后动作链路（最近 15 位）</strong>
            <div style={{ marginTop: 8, display: 'grid', gap: 6, fontSize: 12, color: '#3E3328' }}>
              {stats.recentTrails.map(({ row, meta }) => (
                <div
                  key={row.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #EAE2D6',
                    borderRadius: 8,
                    padding: '8px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span>
                    <strong>{meta.contentLabel}</strong> → 板块：<em>{meta.sectionLabel}</em>
                  </span>
                  <span style={{ color: '#8A7E72' }}>
                    {row.device_type || 'Unknown'} · {row.app_source || 'Unknown'} ·{' '}
                    {row.created_at ? new Date(row.created_at).toLocaleString('zh-CN') : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
