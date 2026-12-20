import React, { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { PageSeo } from "../../components/common/PageSeo";
import { PasswordInput } from "../../components/PasswordInput";
import { InlineSpinner } from "../../components/skeleton";
import { ROUTES } from "../../constants/routes";
import { useToast } from "../../hooks/useToast";
import {
  otpVerifySchema,
  registerSchema,
  type OtpVerifyFormValues,
  type RegisterFormValues,
} from "../../schemas/authSchemas";
import { extractErrorMessage } from "../../services/apis/client";
import { getLocalTodayStr } from "../../utils/validation";
import styles from "./RegisterPage.module.css";

export const RegisterPage: React.FC = () => {
  const { register: registerAccount, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState<"form" | "otp">("form");
  const [pendingEmail, setPendingEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [serverError, setServerError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [resending, setResending] = useState(false);

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "Tenant",
      fName: "",
      lName: "",
      userName: "",
      email: "",
      password: "",
      phone: "",
      dateOfBirth: "",
    },
  });

  const otpForm = useForm<OtpVerifyFormValues>({
    resolver: zodResolver(otpVerifySchema),
    defaultValues: {
      otpCode: "",
    },
  });

  const selectedRole = useWatch({ control: registerForm.control, name: "role" });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRegisterSubmit = async (values: RegisterFormValues) => {
    setServerError("");
    setInfoMessage("");

    const normalizedEmail = values.email.trim().toLowerCase();
    try {
      const res = await registerAccount({
        role: values.role,
        fName: values.fName.trim(),
        lName: values.lName.trim(),
        userName: values.userName.trim(),
        email: normalizedEmail,
        password: values.password,
        phone: values.phone?.trim() || undefined,
        dateOfBirth: values.dateOfBirth || undefined,
      });
      setPendingEmail(res.email || normalizedEmail);
      setInfoMessage(res.message);
      setCooldown(60);
      setStep("otp");
      toast.info("Verification code sent to your Gmail.");
    } catch (err) {
      setServerError(
        extractErrorMessage(err, "Registration failed. Please check your input and try again.")
      );
    }
  };

  const handleVerifyOtp = async (values: OtpVerifyFormValues) => {
    setServerError("");
    setInfoMessage("");

    try {
      const auth = await verifyOtp({
        email: pendingEmail,
        otpCode: values.otpCode.trim(),
      });
      toast.success("Account verified! Welcome to Sakan.");
      if (auth.role === "Landlord") navigate(ROUTES.LANDLORD.PROPERTIES, { replace: true });
      else navigate(ROUTES.PROPERTIES, { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, "Invalid or expired OTP code."));
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setServerError("");
    setInfoMessage("");
    setResending(true);

    try {
      const res = await resendOtp(pendingEmail);
      setInfoMessage(res.message);
      setCooldown(60);
      toast.info("A new verification code has been sent.");
    } catch (err) {
      setServerError(extractErrorMessage(err, "Unable to resend OTP right now."));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className={styles.authContainer}>
      <PageSeo
        title="Create Account"
        description="Register for a Sakan Tenant or Landlord account with Gmail OTP verification."
      />
      <div className={styles.authCard}>
        <div className={styles.header}>
          <h1 className={styles.title}>
            {step === "form" ? "Create Account" : "Verify Your Gmail"}
          </h1>
          <p className={styles.subtitle}>
            {step === "form"
              ? "Join Sakan as a Tenant or Landlord (Gmail address required)"
              : `Enter the 6-digit verification code sent to ${pendingEmail}`}
          </p>
        </div>

        {serverError && (
          <div className={styles.alertError} role="alert">
            {serverError}
          </div>
        )}
        {infoMessage && (
          <div className={styles.alertSuccess} role="status">
            {infoMessage}
          </div>
        )}

        {step === "form" ? (
          <form
            onSubmit={registerForm.handleSubmit(handleRegisterSubmit)}
            className={styles.form}
            data-testid="register-form"
            noValidate
          >
            <div className={styles.roleSection}>
              <span className={styles.fieldLabel}>Account Type</span>
              <div className={styles.roleToggle} role="group" aria-label="Account Type">
                <button
                  type="button"
                  aria-pressed={selectedRole === "Tenant"}
                  className={
                    selectedRole === "Tenant"
                      ? `${styles.roleOption} ${styles.roleOptionActive}`
                      : styles.roleOption
                  }
                  onClick={() => registerForm.setValue("role", "Tenant", { shouldValidate: true })}
                >
                  Tenant
                </button>
                <button
                  type="button"
                  aria-pressed={selectedRole === "Landlord"}
                  className={
                    selectedRole === "Landlord"
                      ? `${styles.roleOption} ${styles.roleOptionActive}`
                      : styles.roleOption
                  }
                  onClick={() =>
                    registerForm.setValue("role", "Landlord", { shouldValidate: true })
                  }
                >
                  Landlord
                </button>
              </div>
            </div>

            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label htmlFor="reg-fname">First Name</label>
                <input
                  id="reg-fname"
                  type="text"
                  autoComplete="given-name"
                  aria-invalid={Boolean(registerForm.formState.errors.fName)}
                  {...registerForm.register("fName")}
                />
                {registerForm.formState.errors.fName && (
                  <p className="field-error" role="alert">
                    {registerForm.formState.errors.fName.message}
                  </p>
                )}
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="reg-lname">Last Name</label>
                <input
                  id="reg-lname"
                  type="text"
                  autoComplete="family-name"
                  aria-invalid={Boolean(registerForm.formState.errors.lName)}
                  {...registerForm.register("lName")}
                />
                {registerForm.formState.errors.lName && (
                  <p className="field-error" role="alert">
                    {registerForm.formState.errors.lName.message}
                  </p>
                )}
              </div>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="reg-username">Username</label>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                aria-invalid={Boolean(registerForm.formState.errors.userName)}
                {...registerForm.register("userName")}
              />
              {registerForm.formState.errors.userName && (
                <p className="field-error" role="alert">
                  {registerForm.formState.errors.userName.message}
                </p>
              )}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="reg-email">Gmail Address</label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="yourname@gmail.com"
                aria-invalid={Boolean(registerForm.formState.errors.email)}
                {...registerForm.register("email")}
              />
              <small className={styles.hintText}>Only @gmail.com addresses are accepted</small>
              {registerForm.formState.errors.email && (
                <p className="field-error" role="alert">
                  {registerForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="reg-password">Password</label>
              <PasswordInput
                id="reg-password"
                autoComplete="new-password"
                aria-invalid={Boolean(registerForm.formState.errors.password)}
                {...registerForm.register("password")}
              />
              {registerForm.formState.errors.password && (
                <p className="field-error" role="alert">
                  {registerForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label htmlFor="reg-phone">Phone (optional)</label>
                <input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  aria-invalid={Boolean(registerForm.formState.errors.phone)}
                  {...registerForm.register("phone")}
                />
                {registerForm.formState.errors.phone && (
                  <p className="field-error" role="alert">
                    {registerForm.formState.errors.phone.message}
                  </p>
                )}
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="reg-dob">Date of Birth (optional)</label>
                <input
                  id="reg-dob"
                  type="date"
                  min="1900-01-01"
                  max={getLocalTodayStr()}
                  {...registerForm.register("dateOfBirth")}
                />
              </div>
            </div>

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={registerForm.formState.isSubmitting}
              data-testid="register-submit"
            >
              {registerForm.formState.isSubmitting ? (
                <>
                  <InlineSpinner /> Sending verification code...
                </>
              ) : (
                "Create Account"
              )}
            </button>
          </form>
        ) : (
          <form
            onSubmit={otpForm.handleSubmit(handleVerifyOtp)}
            className={styles.form}
            data-testid="otp-form"
            noValidate
          >
            <div className={styles.formGroup}>
              <label htmlFor="reg-otp">6-Digit OTP Code</label>
              <input
                id="reg-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                className={styles.otpInput}
                aria-invalid={Boolean(otpForm.formState.errors.otpCode)}
                {...otpForm.register("otpCode")}
              />
              {otpForm.formState.errors.otpCode && (
                <p className="field-error" role="alert">
                  {otpForm.formState.errors.otpCode.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={otpForm.formState.isSubmitting}
              data-testid="otp-submit"
            >
              {otpForm.formState.isSubmitting ? (
                <>
                  <InlineSpinner /> Verifying...
                </>
              ) : (
                "Verify & Sign In"
              )}
            </button>

            <div className={styles.otpActions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={cooldown > 0 || resending}
                onClick={handleResend}
              >
                {resending ? (
                  <>
                    <InlineSpinner /> Resending...
                  </>
                ) : cooldown > 0 ? (
                  `Resend in ${cooldown}s`
                ) : (
                  "Resend Code"
                )}
              </button>

              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  setStep("form");
                  otpForm.reset();
                  setServerError("");
                  setInfoMessage("");
                }}
              >
                Change Email
              </button>
            </div>
          </form>
        )}

        <div className={styles.footer}>
          <span>Already have an account? </span>
          <Link to={ROUTES.LOGIN}>Sign in</Link>
        </div>
      </div>
    </div>
  );
};
