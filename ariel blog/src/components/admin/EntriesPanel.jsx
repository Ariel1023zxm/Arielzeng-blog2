import { useEffect, useState } from 'react';
import { createEntry, deleteEntry, updateEntry } from '../../lib/data';
import { prepareImage } from '../../lib/image';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import MediaImage from '../common/MediaImage';

const emptyForm = {
  title: '',
  body: '',
  excerpt: '',
  tag: '',
  date_label: '',
  slug: '',
  visibility: 'public',
  cover_url: '',
  layout: 'standard',
  featured: false,
  media_url: ''
};

export default function EntriesPanel({ sections, userId, onChange, onError }) {
  const { user } = useAuth();
  const [sectionId, setSectionId] = useState(sections[0] ? sections[0].id : '');
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [coverError, setCoverError] = useState('');

  useEffect(() => {
    if (!sectionId && sections.length > 0) setSectionId(sections[0].id);
  }, [sections, sectionId]);

  const current = sections.find((section) => section.id === sectionId);
  const entries = current ? current.entries : [];

  // 双保险获取当前站长 userId，彻底避免 prop 为空
  const getActiveUserId = async () => {
    if (userId) return userId;
    if (user && user.id) return user.id;
    const { data } = await supabase.auth.getUser();
    return data && data.user ? data.user.id : null;
  };

  const reset = () => {
    setForm(emptyForm);
    setEditing(null);
    setNotice('');
    setCoverError('');
  };

  const save = async (event) => {
    event.preventDefault();
    if (!sectionId) {
      onError('先添加一个板块，再往里写内容。');
      return;
    }
    if (!form.title.trim() && !form.body.trim()) {
      onError('至少写个标题或正文。');
      return;
    }
    setBusy(true);
    setCoverError('');
    try {
      const uid = await getActiveUserId();
      if (!uid) {
        throw new Error('未检测到有效登录会话，请退出重新登录后再发布。');
      }
      if (editing) {
        await updateEntry(editing, form);
      } else {
        await createEntry(uid, sectionId, form);
      }
      reset();
      await onChange();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (entry) => {
    setEditing(entry);
    setNotice('');
    setCoverError('');
    setForm({
      title: entry.title || '',
      body: entry.body || '',
      excerpt: entry.excerpt || '',
      tag: entry.tag || '',
      date_label: entry.date_label || '',
      slug: entry.slug || '',
      visibility: entry.visibility === 'public' ? 'public' : 'hidden',
      cover_url: entry.cover_url || '',
      layout: entry.layout || 'standard',
      featured: Boolean(entry.featured),
      media_url: entry.media_url || ''
    });
  };

  const uploadCover = async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    setBusy(true);
    setNotice('');
    setCoverError('');
    try {
      const uid = await getActiveUserId();
      if (!uid) {
        throw new Error('未获取到有效登录会话（supabase.auth.getUser 也为空），请退出后重新登录。');
      }
      const { url, mode } = await prepareImage(file, uid, 'cover');
      setForm((prev) => ({ ...prev, cover_url: url }));
      setNotice(
        mode === 'library'
          ? `封面已保存到站内图库（${url}），记得点底部「发布这条 / 保存修改」。`
          : '封面已上传，记得点底部「发布这条 / 保存修改」。'
      );
    } catch (err) {
      const msg = err?.message || '封面上传失败';
      console.error('[uploadCover]', err);
      setCoverError(msg);
      onError(msg);
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const insertBodyImage = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setBusy(true);
    setNotice('');
    setCoverError('');
    const lines = [];
    let inline = 0;
    try {
      const uid = await getActiveUserId();
      if (!uid) {
        throw new Error('未获取到有效登录会话，请退出后重新登录。');
      }
      for (const file of files) {
        const { url, mode } = await prepareImage(file, uid, 'body');
        if (mode === 'library') inline += 1;
        lines.push(`![](${url})`);
      }
      setForm((prev) => ({
        ...prev,
        body: [prev.body, ...lines].filter(Boolean).join('\n\n') + '\n\n'
      }));
      setNotice(
        inline > 0
          ? `已插入 ${lines.length} 张图（${inline} 张存到站内图库）。`
          : `已插入 ${lines.length} 张图。`
      );
    } catch (err) {
      const msg = err?.message || '正文插图失败';
      console.error('[insertBodyImage]', err);
      setCoverError(msg);
      onError(msg);
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const remove = async (entry) => {
    if (!window.confirm('删除这条内容？')) return;
    setBusy(true);
    try {
      await deleteEntry(entry);
      if (editing && editing.id === entry.id) reset();
      await onChange();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-component="admin-entries">
      <div className="field" style={{ marginTop: 0, maxWidth: 360 }}>
        <label className="label" htmlFor="entry-section">
          写进哪个板块
        </label>
        <select
          id="entry-section"
          className="input"
          value={sectionId}
          onChange={(event) => {
            setSectionId(event.target.value);
            reset();
          }}
        >
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.title}
            </option>
          ))}
        </select>
      </div>

      <form className="admin-form" onSubmit={save} style={{ marginTop: 24 }}>
        <div className="admin-form-row">
          <div className="field" style={{ marginTop: 0, flex: 2 }}>
            <label className="label" htmlFor="entry-title">
              标题
            </label>
            <input
              id="entry-title"
              className="input"
              value={form.title}
              placeholder="例如：今年读得最慢的一本书"
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="entry-date">
              日期文字
            </label>
            <input
              id="entry-date"
              className="input"
              value={form.date_label}
              placeholder="2026.11.18"
              onChange={(event) => setForm({ ...form, date_label: event.target.value })}
            />
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="entry-tag">
              标签
            </label>
            <input
              id="entry-tag"
              className="input"
              value={form.tag}
              placeholder="阅读 / 工作"
              onChange={(event) => setForm({ ...form, tag: event.target.value })}
            />
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="entry-slug">
              链接别名
            </label>
            <input
              id="entry-slug"
              className="input"
              value={form.slug}
              placeholder="可留空，自动生成"
              onChange={(event) => setForm({ ...form, slug: event.target.value })}
            />
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="entry-visibility">
              可见性
            </label>
            <select
              id="entry-visibility"
              className="input"
              value={form.visibility}
              onChange={(event) => setForm({ ...form, visibility: event.target.value })}
            >
              <option value="public">公开（所有人可见）</option>
              <option value="hidden">隐藏（只有你可见）</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="entry-excerpt">
            摘要（列表里显示一句）
          </label>
          <input
            id="entry-excerpt"
            className="input"
            value={form.excerpt}
            onChange={(event) => setForm({ ...form, excerpt: event.target.value })}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="entry-cover">
            封面图（可留空）
          </label>
          <div className="cover-row">
            <input
              id="entry-cover"
              className="input"
              value={form.cover_url}
              placeholder="粘贴图片地址，或用右边按钮上传"
              onChange={(event) => {
                setCoverError('');
                setForm({ ...form, cover_url: event.target.value });
              }}
            />
            <label className="btn btn-secondary btn-sm upload-btn">
              {busy ? '上传中…' : '上传'}
              <input type="file" accept="image/*" onChange={uploadCover} hidden />
            </label>
          </div>
          {coverError && (
            <p className="field-error" role="alert" style={{ marginTop: 6 }}>
              {coverError}
            </p>
          )}
          {form.cover_url && (
            <MediaImage className="cover-preview" src={form.cover_url} alt="封面预览" />
          )}
        </div>

        <div className="field">
          <label className="label" htmlFor="entry-media">
            视频地址（只有「视频集」板块用得到）
          </label>
          <input
            id="entry-media"
            className="input"
            value={form.media_url}
            placeholder="粘贴 B站 / YouTube / 腾讯视频 的链接，或 .mp4 直链"
            onChange={(event) => setForm({ ...form, media_url: event.target.value })}
          />
          <p className="caption" style={{ marginTop: 6 }}>
            分享链接直接粘，不用转成 embed 地址。留空就是纯图片内容。
          </p>
        </div>

        <div className="admin-form-row">
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="entry-layout">
              文章版式
            </label>
            <select
              id="entry-layout"
              className="input"
              value={form.layout}
              onChange={(event) => setForm({ ...form, layout: event.target.value })}
            >
              <option value="standard">标准（窄栏阅读）</option>
              <option value="wide">大图首屏（封面通栏）</option>
            </select>
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label">精选</label>
            <label className="admin-toggle" style={{ minHeight: 48 }}>
              <input
                type="checkbox"
                checked={Boolean(form.featured)}
                onChange={(event) => setForm({ ...form, featured: event.target.checked })}
              />
              放进首页顶部精选轮播
            </label>
          </div>
        </div>

        <div className="field">
          <div className="label-row">
            <label className="label" htmlFor="entry-body" style={{ marginBottom: 0 }}>
              正文
            </label>
            <label className="btn btn-quiet" style={{ fontSize: 12 }}>
              ＋ 插入图片
              <input type="file" accept="image/*" multiple onChange={insertBodyImage} hidden />
            </label>
          </div>
          <textarea
            id="entry-body"
            className="textarea"
            style={{ minHeight: 180 }}
            value={form.body}
            placeholder="空一行就是新段落。"
            onChange={(event) => setForm({ ...form, body: event.target.value })}
          />
        </div>

        {notice && (
          <p className="caption" style={{ color: 'var(--accent)' }}>
            {notice}
          </p>
        )}

        <div className="admin-form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {editing ? '保存修改' : '发布这条'}
          </button>
          {editing && (
            <button type="button" className="btn btn-secondary" onClick={reset} disabled={busy}>
              取消编辑
            </button>
          )}
        </div>
      </form>

      <div className="admin-list">
        {entries.length === 0 && <p className="caption">这个板块还没有内容。</p>}
        {entries.map((entry) => (
          <div className="admin-row" key={entry.id}>
            <div className="admin-row-main">
              <strong>{entry.title || '未命名'}</strong>
              <span className="caption">
                {entry.date_label || '无日期'} · {entry.visibility === 'public' ? '公开' : '隐藏'}
              </span>
            </div>
            <div className="admin-row-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => startEdit(entry)}
                disabled={busy}
              >
                编辑
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => remove(entry)}
                disabled={busy}
              >
                删除
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
