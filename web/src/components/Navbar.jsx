import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { UserProfileMenu } from "./UserProfileMenu";
import learnOpsLogo from "../assets/learnops-logo.png";

export const Navbar = () => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef(null);

  const isActive = (path) => location.pathname === path;
  const isLoginPage = location.pathname === "/login";
  const isRegisterPage = location.pathname === "/register";

  // Close mobile menu on Escape or outside click
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const navLinks = isAuthenticated
    ? [
        { to: "/", label: "Home", active: isActive("/") },
        { to: "/dashboard", label: "Dashboard", active: isActive("/dashboard") },
        {
          to: "/friends",
          label: "Friends",
          active: location.pathname.startsWith("/friends"),
        },
        {
          to: "/arena",
          label: "Arena",
          active: location.pathname.startsWith("/arena"),
        },
        {
          to: "/practical-assignments",
          label: "Practical Assignments",
          active: location.pathname.startsWith("/practical-assignments"),
        },
      ]
    : [{ to: "/", label: "Home", active: isActive("/") }];

  return (
    <header className="navbar-wrapper" ref={headerRef}>
      <div className="navbar-container">
        {/* Brand Logo */}
        <Link
          to="/"
          className="navbar-brand"
          aria-label="LearnOps Home"
          onClick={closeMobileMenu}
        >
          <img
            src={learnOpsLogo}
            alt="LearnOps"
            className="navbar-brand-logo"
          />
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="navbar-nav" aria-label="Main Navigation">
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-item ${item.active ? "nav-item-active" : ""}`}
            >
              {item.label}
            </Link>
          ))}

          {isAuthenticated ? (
            <UserProfileMenu />
          ) : (
            <div className="nav-auth-actions">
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

              {!isRegisterPage && (
                <Link to="/register" className="nav-btn-primary">
                  Get Started Free
                </Link>
              )}
            </div>
          )}
        </nav>

        {/* Mobile / Tablet Compact Controls */}
        <div className="navbar-mobile-controls">
          {isAuthenticated && <UserProfileMenu />}
          <button
            type="button"
            className="navbar-hamburger-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          >
            {mobileMenuOpen ? (
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Collapsible Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-primary-nav"
          className="navbar-mobile-drawer"
          aria-label="Mobile Navigation"
        >
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={closeMobileMenu}
              className={`mobile-drawer-link ${
                item.active ? "mobile-drawer-link-active" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}

          {!isAuthenticated && (
            <div className="mobile-drawer-auth">
              {!isLoginPage && (
                <Link
                  to="/login"
                  onClick={closeMobileMenu}
                  className="mobile-drawer-link"
                >
                  Sign In
                </Link>
              )}
              {!isRegisterPage && (
                <Link
                  to="/register"
                  onClick={closeMobileMenu}
                  className="nav-btn-primary mobile-drawer-cta"
                >
                  Get Started Free
                </Link>
              )}
            </div>
          )}
        </nav>
      )}
    </header>
  );
};

export default Navbar;
