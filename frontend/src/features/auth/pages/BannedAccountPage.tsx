import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../auth/AuthContext";
import { useBanBanner } from "../../../auth/BanBannerContext";

function formatBanEnd(value?: string | null): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

export const BannedAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { banNotice, clearBanNotice } = useBanBanner();

  const formattedEnd = formatBanEnd(banNotice?.banEndAt);

  const handleSignOut = async () => {
    await logout();
    clearBanNotice();
    navigate("/login", { replace: true });
  };

  return (
    <div className="auth-container">
      <div className="card auth-card">
        <div style={{ marginBottom: "0.75rem" }}>
          <span className="status-badge status-banned">
            {banNotice?.code === "USER_BANNED_PERMANENT"
              ? "Permanent Ban"
              : banNotice?.code === "USER_BANNED_TEMPORARY"
              ? "Temporary Ban"
              : banNotice?.status || "Account Restricted"}
          </span>
        </div>

        <h2>
          {banNotice?.code === "USER_BANNED_PERMANENT"
            ? "Account Permanently Banned"
            : banNotice?.code === "USER_BANNED_TEMPORARY"
            ? "Account Temporarily Banned"
            : "Account Access Restricted"}
        </h2>

        <p className="subtitle">
          {banNotice?.message ||
            "Your account cannot access Sakan at this time. Please contact platform support if you believe this is an error."}
        </p>

        {banNotice?.code === "USER_BANNED_TEMPORARY" && formattedEnd && (
          <div className="alert alert-error">
            <strong>Ban Expires:</strong> {formattedEnd}
            <div style={{ marginTop: "0.25rem", fontSize: "0.86rem" }}>
              Access will automatically restore once this date and time pass.
            </div>
          </div>
        )}

        {banNotice?.code === "USER_BANNED_PERMANENT" && (
          <div className="alert alert-error">
            <strong>Duration:</strong> Permanent — only a platform administrator can lift this ban.
          </div>
        )}

        {banNotice?.reason && (
          <div className="alert alert-error">
            <strong>Reason:</strong> {banNotice.reason}
          </div>
        )}

        <div className="action-row" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            className="btn btn-primary full-width"
            onClick={handleSignOut}
          >
            Sign Out & Return to Login
          </button>
        </div>
      </div>
    </div>
  );
};
