import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Send } from 'lucide-react';
import { sendMessage } from '../lib/guestbook';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSite } from '../context/SiteContext';

const empty = { name: '', contact: '', message: '', trap: '' };

export default function GuestbookPage() {
  const { data } = useSite();
  const siteName = (data && data.profile && data.profile.name) || '我的主页';

  const [form, setForm] = useState(empty);
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  usePageMeta(`留言 · ${siteName}`, {
    description: `给 ${siteName} 留言。写下想说的话，我会回信。`
  });

  const submit = async (event) => {
    event.preventDefault();
    if (!form.message.trim()) {
      setError('先写点什么吧。');
      return;
    }
    if (form.trap) return;
    setState('sending');
    setError('');
    try {
      await sendMessage({ name: form.name, contact: form.contact, message: form.message });
      setState('done');
      setForm(empty);
    } catch (err) {
      setState('idle');
      setError(err.message || '发送失败，稍后再试。');
    }
  };

  return (
    <div className="wrap" data-component="guestbook-page" style={{ maxWidth: 720 }}>
      <header style={{ marginTop: 8 }}>
        <p className="eyebrow">留言</p>
        <h1 className="h2" style={{ fontSize: 'clamp(26px, 4vw, 36px)', marginTop: 10 }}>
          给我留句话
        </h1>
        <p className="deck" style={{ marginTop: 16 }}>
          想说什么都可以：读到这里的感想、想聊的话题、或者只是想打个招呼。
        </p>
        <p className="caption" style={{ marginTop: 10 }}>
          留言会直接进我的邮箱，我看到会回你。这里不是公开的讨论区，只有我看得到。
        </p>
      </header>

      {state === 'done' ? (
        <div className="guestbook-done" data-component="guestbook-success">
          <p className="deck" style={{ color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Check size={16} strokeWidth={2} />
            已经收到了，谢谢你。
          </p>
          <p className="caption">如果留了联系方式，我会找你的。</p>
          <button type="button" className="btn btn-secondary" onClick={() => setState('idle')}>
            再写一条
          </button>
        </div>
      ) : (
        <form className="admin-form" onSubmit={submit} style={{ marginTop: 32 }}>
          <div className="admin-form-row">
            <div className="field" style={{ marginTop: 0, flex: 1 }}>
              <label className="label" htmlFor="gb-name">
                怎么称呼你
              </label>
              <input
                id="gb-name"
                className="input"
                value={form.name}
                placeholder="可以留空"
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
            <div className="field" style={{ marginTop: 0, flex: 1 }}>
              <label className="label" htmlFor="gb-contact">
                怎么联系你
              </label>
              <input
                id="gb-contact"
                className="input"
                value={form.contact}
                placeholder="邮箱或微信，留了我才能回你"
                onChange={(event) => setForm({ ...form, contact: event.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="gb-message">
              想说的话
            </label>
            <textarea
              id="gb-message"
              className="textarea"
              style={{ minHeight: 160 }}
              value={form.message}
              placeholder="写在这里。"
              onChange={(event) => setForm({ ...form, message: event.target.value })}
            />
          </div>

          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={form.trap}
            onChange={(event) => setForm({ ...form, trap: event.target.value })}
            style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
          />

          {error && (
            <p className="caption" style={{ color: '#a33a2c' }}>
              {error}
            </p>
          )}

          <div className="admin-form-actions">
            <button type="submit" className="btn btn-primary" disabled={state === 'sending'} style={{ gap: 8 }}>
              <Send size={14} strokeWidth={1.8} />
              {state === 'sending' ? '正在送出…' : '送出留言'}
            </button>
            <Link to="/" className="btn btn-quiet">
              先不写了
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
