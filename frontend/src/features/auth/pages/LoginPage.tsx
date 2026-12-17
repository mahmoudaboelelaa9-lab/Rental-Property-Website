import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../auth/AuthContext";
import { useBanBanner } from "../../../auth/BanBannerContext";
import { PageSeo } from "../../../components/common/PageSeo";
import { PasswordInput } from "../../../components/PasswordInput";
import { InlineSpinner } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useToast } from "../../../hooks/useToast";
import { loginSchema, type LoginFormValues } from "../../../schemas/authSchemas";
import { extractBanError, extractErrorMessage } from "../../../services/apis/client";

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { setBanNotice, clearBanNotice } = useBanBanner();
  const navigate = useNavigate();
  const toast = useToast();

  const [banError, setBanError] = useState<{
    message: string;
    isPermanent: boolean;
    banEndAt?: string | null;
  } | null>(null);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError("");
    setBanError(null);
    clearBanNotice();

    try {
      const auth = await login({
        identifier: values.identifier.trim(),
        password: values.password,
      });
      toast.success(`Welcome back, ${auth.fullName}!`);
      if (auth.role === "Admin") navigate(ROUTES.ADMIN.PROPERTIES, { replace: true });
      else if (auth.role === "Landlord") navigate(ROUTES.LANDLORD.PROPERTIES, { replace: true });
      else navigate(ROUTES.PROPERTIES, { replace: true });
    } catch (err) {
      const ban = extractBanError(err);
      if (ban) {
        setBanError({
          message: ban.message,
          isPermanent: Boolean(ban.isPermanent),
          banEndAt: ban.banEndAt,
        });
        setBanNotice(ban);
      } else {
        setServerError(
          extractErrorMessage(err, "Login failed. Check your credentials and try again.")
        );
      }
    }
  };

  return (
    <div className="auth-container">
      <PageSeo title="Sign In" description="Sign in to your Sakan rental management account." />
      <div className="card auth-card">
        <div className="auth-header">
          <h1>Welcome Back</h1>
          <p className="subtitle">Sign in with your username or email address</p>
        </div>

        {banError && (
          <div className="alert alert-error" role="alert">
            <strong>
              {banError.isPermanent ? "Account Permanently Banned" : "Account Banned"}
            </strong>
            <p style={{ marginTop: "0.35rem" }}>{banError.message}</p>
            {!banError.isPermanent && banError.banEndAt && (
              <p className="muted" style={{ marginTop: "0.25rem", fontSize: "0.85rem" }}>
                Ban expires on: {new Date(banError.banEndAt).toLocaleString()}
              </p>
            )}
          </div>
        )}

        {serverError && (
          <div className="alert alert-error" role="alert">
            {serverError}
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="form"
          data-testid="login-form"
          noValidate
        >
          <div className="form-group">
            <label htmlFor="login-identifier">Username or Email</label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              placeholder="Enter your username or email"
              aria-invalid={Boolean(errors.identifier)}
              {...register("identifier")}
            />
            {errors.identifier && (
              <p className="field-error" role="alert">
                {errors.identifier.message}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password && (
              <p className="field-error" role="alert">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary full-width"
            disabled={isSubmitting}
            data-testid="login-submit"
          >
            {isSubmitting ? (
              <>
                <InlineSpinner /> Signing in...
              </>
            ) : (
              "Sign In"
            )}
          </button>
        </form>

        <div className="auth-footer">
          <span className="muted">New to Sakan? </span>
          <Link to={ROUTES.REGISTER}>Create an account</Link>
        </div>
      </div>
    </div>
  );
};
