import React from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";

export type NavIconName =
  | "home"
  | "building"
  | "sparkles"
  | "calendar"
  | "file-text"
  | "clipboard"
  | "credit-card"
  | "alert-circle"
  | "message-square"
  | "gavel"
  | "ban"
  | "users"
  | "package"
  | "shopping-bag"
  | "wallet"
  | "pie-chart"
  | "wrench"
  | "shield-check"
  | "star"
  | "flag"
  | "bar-chart";

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  icon?: NavIconName;
  section?: string;
}

interface Props {
  /** Only rendered inline in topbar for unauthenticated guest navigation (e.g. Explore Properties). */
  guestLinks?: NavItem[];
  /** When true, shows the mobile sidebar toggle button (< 960px) and uses full-width topbar padding. */
  hasSidebar?: boolean;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

function getInitials(name?: string) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const AppNavbar: React.FC<Props> = ({
  guestLinks = [],
  hasSidebar = false,
  sidebarOpen = false,
  onToggleSidebar,
}) => {
  const { user, isAuthenticated, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const brandTarget =
    isAuthenticated && user?.role === "Admin"
      ? "/admin/properties"
      : isAuthenticated && user?.role === "Landlord"
        ? "/landlord/properties"
        : "/properties";

  return (
    <header className={`navbar${hasSidebar ? " navbar-shell" : ""}`}>
      <div className="navbar-inner">
        <div className="nav-left">
          {hasSidebar && onToggleSidebar && (
            <button
              type="button"
              className="sidebar-toggle-btn"
              aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={sidebarOpen}
              onClick={onToggleSidebar}
            >
              {sidebarOpen ? (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              )}
            </button>
          )}

          <Link to={brandTarget} className="brand">
            <span className="brand-icon" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 10.5L12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
                <path d="M9 21v-6h6v6" />
              </svg>
            </span>
            <span>Sakan</span>
          </Link>

          {!hasSidebar && guestLinks.length > 0 && (
            <nav className="guest-nav-links" aria-label="Guest navigation">
              {guestLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>

        <div className="nav-right">
          <button
            type="button"
            className="btn-theme-toggle"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </button>

          {isAuthenticated && user ? (
            <>
              <NavLink
                to="/profile"
                className={({ isActive }) => `nav-user-chip${isActive ? " active" : ""}`}
                title="View My Profile"
              >
                <span className={`nav-avatar role-${user.role.toLowerCase()}`}>
                  {getInitials(user.fullName)}
                </span>
                <span className="nav-user-meta">
                  <span className="nav-username">{user.fullName}</span>
                  <span className={`nav-role-text role-text-${user.role.toLowerCase()}`}>
                    {user.role}
                  </span>
                </span>
              </NavLink>

              <button type="button" className="btn-logout" onClick={handleLogout} title="Logout">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="nav-auth-actions">
              <Link to="/login" className="btn btn-outline btn-sm nav-btn-link">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm nav-btn-link">
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
