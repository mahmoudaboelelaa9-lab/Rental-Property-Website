import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { BAN_STORAGE_KEY, type BanErrorPayload } from "../../../api/axiosClient";

export const BannedAccountPage: React.FC = () => {
  const notice = useMemo<BanErrorPayload | null>(() => {
    try {
      const raw = sessionStorage.getItem(BAN_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as BanErrorPayload;
    } catch {
      return null;
    }
  }, []);

  const formattedEnd = notice?.banEndAt
    ? new Date(notice.banEndAt).toLocaleString()
    : null;

  return (
    <div className="auth-container">
      <div className="card auth-card">
        <h2>
          {notice?.code === "USER_BANNED_PERMANENT"
            ? "Account Permanently Banned"
            : notice?.code === "USER_BANNED_TEMPORARY"
            ? "Account Temporarily Banned"
            : "Account Access Restricted"}
        </h2>
        <p className="subtitle">
          {notice?.message ||
            "Your account cannot access Sakan at this time. Please contact platform support if you believe this is an error."}
        </p>

        {notice?.code === "USER_BANNED_TEMPORARY" && formattedEnd && (
          <div className="alert alert-error">
            <strong>Ban Expires:</strong> {formattedEnd}
          </div>
        )}

        {notice?.reason && (
          <div className="alert alert-error">
            <strong>Reason:</strong> {notice.reason}
          </div>
        )}

        <div className="action-row" style={{ marginTop: "1rem" }}>
          <Link to="/login" className="btn btn-primary full-width" style={{ textAlign: "center" }}>
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};
