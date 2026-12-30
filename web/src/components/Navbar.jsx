import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { UserProfileMenu } from "./UserProfileMenu";
import learnOpsLogo from "../assets/learnops-logo.png";

export const Navbar = () => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  const isActive = (path) => location.pathname === path;
  const isLoginPage = location.pathname === "/login";
  const isRegisterPage = location.pathname === "/register";

  return (
    <header className="navbar-wrapper">
      <div className="navbar-container">
        {/* Brand Logo */}
        <Link to="/" className="navbar-brand" aria-label="LearnOps Home">
          <img
            src={learnOpsLogo}
            alt="LearnOps"
            className="navbar-brand-logo"
          />
        </Link>

        {/* Navigation Links */}
        <nav className="navbar-nav" aria-label="Main Navigation">
          <Link
            to="/"
            className={`nav-item ${isActive("/") ? "nav-item-active" : ""}`}
          >
            Home
          </Link>

          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className={`nav-item ${
                  isActive("/dashboard") ? "nav-item-active" : ""
                }`}
              >
                Dashboard
              </Link>

              <Link
                to="/friends"
                className={`nav-item ${
                  location.pathname.startsWith("/friends") ? "nav-item-active" : ""
                }`}
              >
                Friends
              </Link>

              <Link
                to="/arena"
                className={`nav-item ${
                  location.pathname.startsWith("/arena") ? "nav-item-active" : ""
                }`}
              >
                Arena
              </Link>

              <Link
                to="/practical-assignments"
                className={`nav-item ${
                  location.pathname.startsWith("/practical-assignments")
                    ? "nav-item-active"
                    : ""
                }`}
              >
                Practical Assignments
              </Link>

              {/* User Profile Control with Dropdown (My Profile & Sign Out) */}
              <UserProfileMenu />
            </>
          ) : (
            <div className="nav-auth-actions">
              {/* Only show Sign In if not already on /login */}
              {!isLoginPage && (
                <Link
                  to="/login"
                  className={`nav-item ${
                    isActive("/login") ? "nav-item-active" : ""
                  }`}
                >
                  Sign In
                </Link>
              )}

              {/* Only show Get Started Free if not already on /register */}
              {!isRegisterPage && (
                <Link to="/register" className="nav-btn-primary">
                  Get Started Free
                </Link>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
