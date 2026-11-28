import { useEffect, useState } from 'react';
import { deleteSocial, saveProfile, saveSocial } from '../../lib/data';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

export default function ProfilePanel({ profile, socials, userId, onChange, onError }) {
  const [form, setForm] = useState({
    name: '',
    latin: '',
    tagline: '',
    deck: '',
    location: ''
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name || '',
        latin: profile.latin || '',
        tagline: profile.tagline || '',
        deck: profile.deck || '',
        location: profile.location || ''
      });
    }
  }, [profile]);

  const guard = async (action) => {
    setBusy(true);
    try {
      await action();
      await onChange();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitProfile = (event) => {
    event.preventDefault();
    guard(() => saveProfile(userId, form));
  };

  return (
    <div data-component="admin-profile">
      <form className="admin-form" onSubmit={submitProfile}>
        <div className="admin-form-row">
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="profile-name">
              站名 / 你的名字
            </label>
            <input
              id="profile-name"
              className="input"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="profile-latin">
              英文名（小字）
            </label>
            <input
              id="profile-latin"
              className="input"
              value={form.latin}
              onChange={(event) => setForm({ ...form, latin: event.target.value })}
            />
          </div>
          <div className="field" style={{ marginTop: 0, flex: 1 }}>
            <label className="label" htmlFor="profile-location">
              所在地
            </label>
            <input
              id="profile-location"
              className="input"
              value={form.location}
              onChange={(event) => setForm({ ...form, location: event.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="profile-tagline">
            一句话定位（首屏大标题）
          </label>
          <input
            id="profile-tagline"
            className="input"
            value={form.tagline}
            onChange={(event) => setForm({ ...form, tagline: event.target.value })}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="profile-deck">
            首屏说明（标题下面那一段）
          </label>
          <textarea
            id="profile-deck"
            className="textarea"
            value={form.deck}
            onChange={(event) => setForm({ ...form, deck: event.target.value })}
          />
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            保存资料
          </button>
        </div>
      </form>

      <div className="admin-list">
        <p className="eyebrow" style={{ marginBottom: 12 }}>
          我的主页（社交入口）
        </p>
        <p className="caption" style={{ marginTop: 0 }}>
          填平台名、说明和链接，前台会按这个顺序列出来。链接可以留空，先占位。
        </p>
        {socials.length === 0 && <p className="caption">还没有入口，点下面按钮加一个。</p>}
        {socials.map((social) => (
          <SocialRow key={social.id} social={social} userId={userId} onSaved={onChange} onError={onError} />
        ))}
        <div className="admin-form-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={() =>
              guard(() =>
                saveSocial(userId, {
                  platform: '新入口',
                  note: '',
                  url: '',
                  position: socials.length + 1
                })
              )
            }
          >
            ＋ 添加一个入口
          </button>
        </div>
      </div>

      <PasswordPanel onError={onError} />
    </div>
  );
}

function PasswordPanel({ onError }) {
  const { user } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    if (next.length < 8) {
      onError('新密码至少 8 位，建议数字加大小写字母。');
      return;
    }
    if (next !== confirm) {
      onError('两次输入的新密码不一致。');
      return;
    }
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: current
      });
      if (authError) throw new Error('当前密码不对。');
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw new Error(error.message);
      setCurrent('');
      setNext('');
      setConfirm('');
      setMessage('密码已更新，下次用新密码登录。');
    } catch (err) {
      onError(err.message || '修改密码失败。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-form" onSubmit={submit} style={{ marginTop: 32 }}>
      <p className="eyebrow" style={{ marginBottom: 12 }}>
        修改登录密码
      </p>
      <p className="caption" style={{ marginTop: 0 }}>
        当前账号：{user ? user.email : ''}
      </p>
      <div className="admin-form-row">
        <div className="field" style={{ marginTop: 0, flex: 1 }}>
          <label className="label" htmlFor="pwd-current">
            当前密码
          </label>
          <input
            id="pwd-current"
            className="input"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        </div>
        <div className="field" style={{ marginTop: 0, flex: 1 }}>
          <label className="label" htmlFor="pwd-next">
            新密码（至少 8 位）
          </label>
          <input
            id="pwd-next"
            className="input"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
        </div>
        <div className="field" style={{ marginTop: 0, flex: 1 }}>
          <label className="label" htmlFor="pwd-confirm">
            再输一次
          </label>
          <input
            id="pwd-confirm"
            className="input"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </div>
      </div>
      <div className="admin-form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? '提交中…' : '更新密码'}
        </button>
      </div>
      {message && <p className="notice">{message}</p>}
    </form>
  );
}

function SocialRow({ social, userId, onSaved, onError }) {
  const [draft, setDraft] = useState({
    platform: social.platform || '',
    note: social.note || '',
    url: social.url || '',
    position: social.position || 1
  });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await saveSocial(userId, { id: social.id, ...draft });
      await onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('删除这个入口？')) return;
    setBusy(true);
    try {
      await deleteSocial(social.id);
      await onSaved();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-row">
      <div className="admin-form-row" style={{ flex: 1, gap: 12 }}>
        <input
          className="input input-compact"
          aria-label="平台"
          value={draft.platform}
          onChange={(event) => setDraft({ ...draft, platform: event.target.value })}
          placeholder="平台"
        />
        <input
          className="input input-compact"
          aria-label="说明"
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
          placeholder="说明"
        />
        <input
          className="input input-compact"
          aria-label="链接"
          value={draft.url}
          onChange={(event) => setDraft({ ...draft, url: event.target.value })}
          placeholder="https://…"
        />
      </div>
      <div className="admin-row-actions">
        <button type="button" className="btn btn-secondary btn-sm" onClick={save} disabled={busy}>
          保存
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={remove} disabled={busy}>
          删除
        </button>
      </div>
    </div>
  );
}
