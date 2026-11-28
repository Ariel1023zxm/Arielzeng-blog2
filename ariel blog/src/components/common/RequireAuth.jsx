import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function RequireAuth({ children }) {
  const { ready, isAuthed } = useAuth();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="wrap" style={{ padding: '96px 0' }}>
        <p className="caption">正在确认登录状态…</p>
      </div>
    );
  }

  if (!isAuthed) {
    return <Navigate to="/access" replace state={{ from: location.pathname }} />;
  }

  return children;
}
