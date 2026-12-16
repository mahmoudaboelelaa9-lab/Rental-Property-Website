import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { PasswordInput } from "../../../components/PasswordInput";

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;

export const RegisterPage: React.FC = () => {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<"form" | "otp">("form");
  const [form, setForm] = useState({
    fName: "",
    lName: "",
    userName: "",
    email: "",
    password: "",
    phone: "",
    dateOfBirth: "",
    role: "Tenant" as "Tenant" | "Landlord",
  });

  const [otpCode, setOtpCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");

    const trimmedEmail = form.email.trim().toLowerCase();
    if (!GMAIL_REGEX.test(trimmedEmail)) {
      setError("Please enter a valid Gmail address ending with @gmail.com.");
      return;
    }

    setLoading(true);
    try {
      const res = await register({
        ...form,
        email: trimmedEmail,
        phone: form.phone || undefined,
        dateOfBirth: form.dateOfBirth || undefined,
      });
      setForm((prev) => ({ ...prev, email: res.email }));
      setStep("otp");
      setCooldown(60);
      setInfo(`We sent a 6-digit verification code to ${res.email}.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Registration failed. Check server connection."));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError("Please enter the 6-digit numeric code sent to your Gmail.");
      return;
    }

    setLoading(true);
    try {
      const data = await verifyOtp({ email: form.email, otpCode: otpCode.trim() });
      navigate(data.role === "Landlord" ? "/landlord/properties" : "/properties");
    } catch (err) {
      setError(extractErrorMessage(err, "Invalid or expired verification code."));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await resendOtp(form.email);
      setCooldown(60);
      setInfo(res.message);
    } catch (err) {
      setError(extractErrorMessage(err, "Could not resend verification code."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="card auth-card">
        {step === "form" ? (
          <>
            <h2>Create Account</h2>
            <p className="subtitle">Join Sakan as a Tenant or Landlord (Gmail required)</p>

            {error && <div className="alert alert-error">{error}</div>}

            <form onSubmit={handleRegisterSubmit} className="form">
              <div className="role-toggle">
                <button
                  type="button"
                  className={`role-option ${form.role === "Tenant" ? "active" : ""}`}
                  onClick={() => setForm({ ...form, role: "Tenant" })}
                >
                  Tenant
                </button>
                <button
                  type="button"
                  className={`role-option ${form.role === "Landlord" ? "active" : ""}`}
                  onClick={() => setForm({ ...form, role: "Landlord" })}
                >
                  Landlord
                </button>
              </div>

              <div className="form-row">
                <label>
                  First Name *
                  <input name="fName" required value={form.fName} onChange={handleChange} />
                </label>
                <label>
                  Last Name *
                  <input name="lName" required value={form.lName} onChange={handleChange} />
                </label>
              </div>

              <label>
                Username *
                <input
                  name="userName"
                  required
                  minLength={3}
                  value={form.userName}
                  onChange={handleChange}
                />
              </label>

              <label>
                Gmail Address *
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="yourname@gmail.com"
                />
                <small className="field-hint">
                  Must end with @gmail.com — we will send a 6-digit OTP.
                </small>
              </label>

              <label>
                Password * (min 6 chars)
                <PasswordInput
                  name="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={handleChange}
                />
              </label>

              <div className="form-row">
                <label>
                  Phone (Optional)
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+20-10..."
                  />
                </label>
                <label>
                  Date of Birth (Optional)
                  <input
                    type="date"
                    name="dateOfBirth"
                    value={form.dateOfBirth}
                    onChange={handleChange}
                  />
                </label>
              </div>

              <button type="submit" className="btn btn-primary full-width" disabled={loading}>
                {loading ? "Sending OTP to Gmail..." : "Continue & Send OTP"}
              </button>
            </form>

            <p className="auth-footer">
              Already have an account? <Link to="/login">Login</Link>
            </p>
          </>
        ) : (
          <>
            <h2>Verify Your Gmail</h2>
            <p className="subtitle">
              Enter the 6-digit code sent to <strong>{form.email}</strong>
            </p>

            {error && <div className="alert alert-error">{error}</div>}
            {info && <div className="alert alert-success">{info}</div>}

            <form onSubmit={handleVerifySubmit} className="form">
              <label>
                6-Digit Verification Code
                <input
                  className="otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </label>

              <button type="submit" className="btn btn-primary full-width" disabled={loading}>
                {loading ? "Verifying..." : "Verify & Create Account"}
              </button>

              <div className="otp-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={cooldown > 0 || loading}
                  onClick={handleResend}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setStep("form");
                    setOtpCode("");
                    setError("");
                    setInfo("");
                  }}
                >
                  Change Email
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
