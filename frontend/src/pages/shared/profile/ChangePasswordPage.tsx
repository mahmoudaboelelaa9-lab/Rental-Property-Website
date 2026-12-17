import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { PageSeo } from "../../../components/common/PageSeo";
import { PasswordInput } from "../../../components/PasswordInput";
import { InlineSpinner } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useToast } from "../../../hooks/useToast";
import { changePasswordSchema, type ChangePasswordFormValues } from "../../../schemas/userSchemas";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { usersApi } from "../../../services/apis/shared/UserAPIs";
import styles from "./ChangePasswordPage.module.css";

export const ChangePasswordPage: React.FC = () => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setServerError("");
    try {
      const res = await usersApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success(res.message || "Password changed successfully.");
      reset();
    } catch (err) {
      setServerError(getErrorMessage(err, "Unable to change password."));
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Change Password" />
      <div className="page-header">
        <h1>Change Password</h1>
        <Link to={ROUTES.PROFILE} className="btn btn-outline btn-sm">
          ← Back to Profile
        </Link>
      </div>

      <div className="card">
        {serverError && (
          <div className="alert alert-error" role="alert">
            {serverError}
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="form"
          data-testid="change-password-form"
          noValidate
        >
          <div className="form-group">
            <label htmlFor="cp-current">Current Password</label>
            <PasswordInput
              id="cp-current"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.currentPassword)}
              {...register("currentPassword")}
            />
            {errors.currentPassword && (
              <p className="field-error" role="alert">
                {errors.currentPassword.message}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="cp-new">New Password</label>
            <PasswordInput
              id="cp-new"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.newPassword)}
              {...register("newPassword")}
            />
            {errors.newPassword && (
              <p className="field-error" role="alert">
                {errors.newPassword.message}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="cp-confirm">Confirm New Password</label>
            <PasswordInput
              id="cp-confirm"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p className="field-error" role="alert">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <InlineSpinner /> Updating...
              </>
            ) : (
              "Update Password"
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
