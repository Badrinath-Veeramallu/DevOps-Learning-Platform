import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { BackgroundGrid } from "./BackgroundGrid";
import { Button } from "./Button";

/**
 * Admin-only route guard.
 * Backend endpoints still enforce `protect + requireAdmin` (HTTP 403) independently.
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

  if (user?.role !== "admin") {
    return (
      <BackgroundGrid className="auth-page-wrapper">
        <div className="auth-card" style={{ textAlign: "center" }} role="alert">
          <div className="auth-header">
            <h2>Administrator Access Required</h2>
            <p>
              HTTP 403 &mdash; Your account does not have permission to view the Admin
              Dashboard.
            </p>
          </div>
          <Link to="/dashboard">
            <Button variant="primary">Return to Dashboard</Button>
          </Link>
        </div>
      </BackgroundGrid>
    );
  }

  return children;
};

export default AdminRoute;
