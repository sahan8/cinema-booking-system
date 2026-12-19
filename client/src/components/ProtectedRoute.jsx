import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

// Wrap routes that need a logged-in user (or an admin when adminOnly is set)
export default function ProtectedRoute({ adminOnly = false }) {
  const { user, checking, isAdmin } = useAuth();
  const location = useLocation();

  if (checking) return <p className="muted center">Loading...</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
