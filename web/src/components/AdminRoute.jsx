import { Navigate, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { UsernameOnboardingGate } from "./UsernameOnboardingGate";

/**
 * Determines whether a user object is permitted to view admin-only pages.
 */
export function isAdminUser(user) {
  return Boolean(user && user.role === "admin");
}

/**
 * Route guard for authenticated administrators only.
 * Unauthenticated users are redirected to /login.
 * Authenticated non-admin users are redirected to /dashboard.
 */
export const AdminRoute = ({ children }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="auth-loading-screen">
        <div className="spinner"></div>
        <p>Verifying administrator access...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user && user.isEmailVerified === false) {
    return (
      <Navigate
        to={`/verify-email?email=${encodeURIComponent(user.email)}`}
        replace
      />
    );
  }

  if (user && !user.username) {
    return <UsernameOnboardingGate />;
  }

  if (!isAdminUser(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children ? children : <Outlet />;
};

export default AdminRoute;
