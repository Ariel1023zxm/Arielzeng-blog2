// src/components/AnalyticsPanel.jsx
import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';

/** 把英文路径映射成更直观的中文名 */
function formatPageLabel(path) {
  const clean = (path || '').trim() || '/';
  const exactMap = {
    '/': '首页 (/)',
    '/about': '关于我 (/about)',
    '/archive': '归档页 (/archive)',
    '/guestbook': '留言板 (/guestbook)',
  };
  if (exactMap[clean]) return exactMap[clean];
  if (clean.startsWith('/post/')) {
    return `文章：${decodeURIComponent(clean.replace('/post/', ''))}`;
  }
  if (clean.startsWith('/album/')) {
    return `相册：${decodeURIComponent(clean.replace('/album/', ''))}`;
  }
  return clean;
}

export default function AnalyticsPanel() {
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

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

  const stats = useMemo(() => {
    const pv = rows.length;
    const uniqueVisitors = new Set(
      rows.map((r) => (r.visitor_id || '').trim()).filter(Boolean)
    );
    const uv = uniqueVisitors.size;

    const countBy = (key) => {
      const map = {};
      rows.forEach((r) => {
        const val = (r[key] || '').trim() || 'Unknown';
        map[val] = (map[val] || 0) + 1;
      });
      return Object.entries(map).sort((a, b) => b[1] - a[1]);
    };

    return {
      pv,
      uv,
      devices: countBy('device_type'),
      apps: countBy('app_source').slice(0, 6),
      pages: countBy('path').slice(0, 6),
    };
  }, [rows]);

  const exportCSV = () => {
    const headers = ['时间', '页面路径', '页面名称', '设备类型', '来源App/浏览器', '来源网址', '匿名访客ID'];
    const csvRows = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : '',
          `"${String(r.path || '').replace(/"/g, '""')}"`,
          `"${formatPageLabel(r.path).replace(/"/g, '""')}"`,
          `"${String(r.device_type || '').replace(/"/g, '""')}"`,
          `"${String(r.app_source || '').replace(/"/g, '""')}"`,
          `"${String(r.referrer || '').replace(/"/g, '""')}"`,
          `"${String(r.visitor_id || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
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
        <h3 style={{ margin: 0, color: '#3E3328' }}>访问数据统计（仅站长可见）</h3>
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
          <div style={{ display: 'flex', gap: 24, marginTop: 16, marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 12, color: '#8A7E72' }}>总浏览量 (PV)</div>
              <div style={{ fontSize: 28, fontWeight: 600, color: '#3E3328' }}>{stats.pv}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#8A7E72' }}>独立访客 (UV)</div>
              <div style={{ fontSize: 28, fontWeight: 600, color: '#3E3328' }}>{stats.uv}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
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
            <div>
              <strong style={{ fontSize: 13, color: '#6B4F35' }}>热门页面</strong>
              <ul style={{ paddingLeft: 16, fontSize: 13, color: '#3E3328' }}>
                {stats.pages.map(([k, v]) => (
                  <li key={k}>{formatPageLabel(k)}: {v}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
