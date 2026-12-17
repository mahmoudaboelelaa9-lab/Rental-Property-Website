import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  extractBanError,
  extractErrorMessage,
  type BanErrorPayload,
} from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { useBanBanner } from "../../../auth/BanBannerContext";
import { PasswordInput } from "../../../components/PasswordInput";

function formatBanEndDate(value?: string | null): string {
  if (!value) return "an unspecified date";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { setBanNotice, clearBanNotice } = useBanBanner();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [banError, setBanError] = useState<BanErrorPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBanError(null);
    clearBanNotice();
    setLoading(true);
    try {
      const data = await login({ identifier: identifier.trim(), password });
      if (data.role === "Admin") {
        navigate("/admin/properties");
      } else if (data.role === "Landlord") {
        navigate("/landlord/properties");
      } else {
        navigate("/properties");
      }
    } catch (err) {
      const ban = extractBanError(err);
      if (ban) {
        setBanNotice(ban);
        setBanError(ban);
      } else {
        setError(extractErrorMessage(err, "Login failed. Please verify your credentials."));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="card auth-card">
        <h2>Welcome Back</h2>
        <p className="subtitle">Sign in to your Sakan account</p>

        {banError && (
          <div className="alert alert-error" role="alert">
            <strong>
              {banError.code === "USER_BANNED_PERMANENT"
                ? "Account Permanently Banned"
                : banError.code === "USER_BANNED_TEMPORARY"
                ? "Account Temporarily Banned"
                : "Account Inactive"}
            </strong>
            <div style={{ marginTop: "0.35rem" }}>
              {banError.code === "USER_BANNED_TEMPORARY" && banError.banEndAt
                ? `Your account is temporarily banned until ${formatBanEndDate(banError.banEndAt)}.`
                : banError.message}
            </div>
            {banError.reason && (
              <div style={{ marginTop: "0.25rem", fontSize: "0.9rem" }}>
                Reason: {banError.reason}
              </div>
            )}
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form">
          <label>
            Email or Username
            <input
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter your email or username"
            />
          </label>

          <label>
            Password
            <PasswordInput
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
          </label>

          <button type="submit" className="btn btn-primary full-width" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <p className="auth-footer">
          Don't have an account? <Link to="/register">Sign Up</Link>
        </p>
      </div>
    </div>
  );
};
