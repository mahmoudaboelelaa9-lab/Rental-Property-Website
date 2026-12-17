import React from "react";
import { useNavigate } from "react-router-dom";
import { PageSeo } from "../../components/common/PageSeo";
import { ROUTES } from "../../constants/routes";
import { useAuth } from "../../contexts/AuthContext";
import { useBanBanner } from "../../contexts/BanBannerContext";
import styles from "./BannedAccountPage.module.css";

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
    navigate(ROUTES.LOGIN, { replace: true });
  };

  return (
    <div className={styles.authContainer}>
      <PageSeo title="Account Restricted" />
      <div className={styles.authCard}>
        <div className={styles.badgeWrap}>
          <span className="status-badge status-banned">
            {banNotice?.code === "USER_BANNED_PERMANENT"
              ? "Permanent Ban"
              : banNotice?.code === "USER_BANNED_TEMPORARY"
                ? "Temporary Ban"
                : banNotice?.status || "Account Restricted"}
          </span>
        </div>

        <h1 className={styles.title}>
          {banNotice?.code === "USER_BANNED_PERMANENT"
            ? "Account Permanently Banned"
            : banNotice?.code === "USER_BANNED_TEMPORARY"
              ? "Account Temporarily Banned"
              : "Account Access Restricted"}
        </h1>

        <p className={styles.subtitle}>
          {banNotice?.message ||
            "Your account cannot access Sakan at this time. Please contact platform support if you believe this is an error."}
        </p>

        {banNotice?.code === "USER_BANNED_TEMPORARY" && formattedEnd && (
          <div className={styles.alertBox}>
            <strong>Ban Expires:</strong> {formattedEnd}
            <div className={styles.expireHint}>
              Access will automatically restore once this date and time pass.
            </div>
          </div>
        )}

        {banNotice?.code === "USER_BANNED_PERMANENT" && (
          <div className={styles.alertBox}>
            <strong>Duration:</strong> Permanent — only a platform administrator can lift this ban.
          </div>
        )}

        {banNotice?.reason && (
          <div className={styles.alertBox}>
            <strong>Reason:</strong> {banNotice.reason}
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.submitBtn} onClick={handleSignOut}>
            Sign Out & Return to Login
          </button>
        </div>
      </div>
    </div>
  );
};
