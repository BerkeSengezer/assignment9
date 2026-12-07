import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export default function ProtectedRoute() {
  const { token, checking, sessionError, retrySession, logout } = useAuth();
  const location = useLocation();

  if (!token) return <Navigate to="/login" replace state={{ from: location }} />;
  if (checking) return <p role="status">Checking session…</p>;
  if (sessionError) {
    return (
      <main>
        <p role="alert">{sessionError}</p>
        <button type="button" onClick={retrySession}>Try again</button>
        <button type="button" onClick={() => logout()}>Log out</button>
      </main>
    );
  }
  return <Outlet />;
}
