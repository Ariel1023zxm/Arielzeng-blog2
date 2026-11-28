import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';

export default function LoginPage() {
  const { signIn, isAuthed } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state && location.state.from ? location.state.from : '/admin';

  usePageMeta('站长登录', { noindex: true });

  // 站长已绑定：注册入口已从界面移除，只保留登录
  const [mode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('邮箱和密码都要填。');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || '操作失败，请重试。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="access-wrap" data-component="login-page">
      <div className="panel">
        <p className="eyebrow">Owner access</p>
        <h1 className="h3" style={{ marginTop: 14 }}>
          {mode === 'signin' ? '站长登录' : '首次设置站长账号'}
        </h1>
        <p className="deck">
          {mode === 'signin'
            ? '只有登录后才能在后台修改板块和内容；访客看到的永远只是前台。'
            : '这个站还没有主人。用你的邮箱注册，注册完这个账号就是唯一的编辑者。'}
        </p>

        <form onSubmit={submit} noValidate>
          <div className="field">
            <label className="label" htmlFor="owner-email">
              邮箱
            </label>
            <input
              id="owner-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="owner-password">
              密码
            </label>
            <input
              id="owner-password"
              className="input"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder={mode === 'signin' ? '你的密码' : '至少 8 位'}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (error) setError('');
              }}
            />
            {mode === 'signup' && <p className="caption" style={{ marginTop: 8 }}>至少 8 位。这个密码只有你知道，我这边看不到。</p>}
          </div>

          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}

          <div className="panel-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '处理中…' : mode === 'signin' ? '登录' : '创建并登录'}
            </button>
          </div>
        </form>

        <p className="caption" style={{ marginTop: 20, marginBottom: 0 }}>
          这个站不开放注册。只有站长本人的账号能登录并编辑内容。
        </p>

        {isAuthed && (
          <p className="notice">你已经登录了，可以直接进后台。</p>
        )}
      </div>
    </div>
  );
}
