import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchAdminSite, seedDefaults } from '../lib/data';
import SectionsPanel from '../components/admin/SectionsPanel';
import EntriesPanel from '../components/admin/EntriesPanel';
import ProfilePanel from '../components/admin/ProfilePanel';
import AnalyticsPanel from '../components/AnalyticsPanel';
import { useAuth } from '../context/AuthContext';
import { useSite } from '../context/SiteContext';
import { usePageMeta } from '../hooks/usePageMeta';

const tabs = [
  { id: 'sections', label: '板块' },
  { id: 'entries', label: '内容' },
  { id: 'profile', label: '资料' },
  { id: 'analytics', label: '统计' }
];

export default function AdminPage() {
  const { user, signOut } = useAuth();
  const { reload: reloadPublic } = useSite();
  const navigate = useNavigate();

  const [tab, setTab] = useState('sections');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  usePageMeta('后台', { noindex: true });

  const load = useCallback(async () => {
    try {
      const result = await fetchAdminSite();
      const ownerId = result.profile ? result.profile.owner_id : null;
      // 站长身份守卫：站点已有主人时，其他账号登录一律退出
      if (ownerId && user && ownerId !== user.id) {
        setDenied(true);
        await signOut();
        return;
      }
      setData(result);
      setError('');
    } catch (err) {
      setError(err.message || '读取后台数据失败');
    }
  }, [user, signOut]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    await load();
    await reloadPublic();
  }, [load, reloadPublic]);

  const handleSeed = async () => {
    if (!user) return;
    if (!window.confirm('生成六个默认板块和几条示例内容？之后可以随意删改。')) return;
    setBusy(true);
    try {
      const fallback = data && data.profile ? data.profile : {};
      await seedDefaults(user.id, {
        name: fallback.name || '你的名字',
        latin: fallback.latin || 'YOUR NAME',
        tagline: fallback.tagline || '一句话说明你在做什么',
        deck: fallback.deck || '',
        location: fallback.location || ''
      });
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  if (denied) {
    return (
      <div className="access-wrap" data-component="admin-denied">
        <div className="panel">
          <p className="eyebrow">Not the owner</p>
          <h1 className="h3" style={{ marginTop: 14 }}>
            这个账号不是站长。
          </h1>
          <p className="deck">站点已经有主人了，这个账号没有编辑权限，已自动退出。</p>
          <div className="panel-actions">
            <Link to="/" className="btn btn-secondary">
              回到首页
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="wrap" style={{ padding: '96px 0' }}>
        <p className="caption">{error ? `读取失败：${error}` : '正在读取后台数据…'}</p>
      </div>
    );
  }

  return (
    <div className="wrap admin-page" data-component="admin-page">
      <div className="admin-head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="h2" style={{ marginTop: 10 }}>
            后台
          </h1>
          <p className="caption" style={{ marginTop: 8 }}>
            {user ? user.email : ''} · 只有这个账号能改内容
          </p>
        </div>
        <div className="admin-head-actions">
          <Link to="/" className="btn btn-secondary btn-sm">
            查看前台
          </Link>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>
            退出
          </button>
        </div>
      </div>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {data.sections.length === 0 && (
        <div className="notice" style={{ marginBottom: 24 }}>
          这个站还没有内容。点下面这个按钮，我会生成「关于我 / 履历 / 成长经历 / 日记 / 日常 / 作品」六个板块和几条示例，你随后可以随便删改。
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" onClick={handleSeed} disabled={busy}>
              {busy ? '生成中…' : '生成默认板块'}
            </button>
          </div>
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="后台分区">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`tab ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 24 }}>
        {tab === 'sections' && (
          <SectionsPanel sections={data.sections} onSaved={refresh} />
        )}
        {tab === 'entries' && (
          <EntriesPanel sections={data.sections} entries={data.entries} onSaved={refresh} />
        )}
        {tab === 'profile' && (
          <ProfilePanel profile={data.profile} userId={user?.id} onSaved={refresh} />
        )}
        {tab === 'analytics' && (
          <AnalyticsPanel />
        )}
      </div>
    </div>
  );
}
