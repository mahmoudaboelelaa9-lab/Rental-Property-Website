import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { PageSeo } from "../../../components/common/PageSeo";
import { PasswordInput } from "../../../components/PasswordInput";
import { InlineSpinner } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { createUserSchema } from "../../../schemas/userSchemas";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { getLocalTodayStr } from "../../../utils/validation";
import { usersApi } from "../../../services/apis/shared/UserAPIs";
import styles from "./AdminCreateAdminPage.module.css";

const adminOnlySchema = createUserSchema.omit({ role: true });
type CreateAdminFormValues = z.infer<typeof adminOnlySchema>;

export const AdminCreateAdminPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateAdminFormValues>({
    resolver: zodResolver(adminOnlySchema),
    defaultValues: {
      fName: "",
      lName: "",
      userName: "",
      email: "",
      password: "",
      phone: "",
      dateOfBirth: "",
    },
  });

  const onSubmit = async (values: CreateAdminFormValues) => {
    setServerError("");
    try {
      await usersApi.createAdmin({
        fName: values.fName.trim(),
        lName: values.lName.trim(),
        userName: values.userName.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone?.trim() || undefined,
        dateOfBirth: values.dateOfBirth || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success("Admin account created successfully.");
      navigate(ROUTES.ADMIN.USERS);
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to create admin user."));
    }
  };

  return (
    <div className={styles.pageContainer}>
      <PageSeo title="Create Admin Account" />
      <div className="page-header">
        <div>
          <h1>Create Admin Account</h1>
          <p className="subtitle">Provision a verified administrator account directly</p>
        </div>
        <Link to={ROUTES.ADMIN.USERS} className="btn btn-outline btn-sm">
          ← Back to Users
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
          data-testid="create-admin-form"
          noValidate
        >
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="admin-fname">First Name</label>
              <input
                id="admin-fname"
                type="text"
                aria-invalid={Boolean(errors.fName)}
                {...register("fName")}
              />
              {errors.fName && (
                <p className="field-error" role="alert">
                  {errors.fName.message}
                </p>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="admin-lname">Last Name</label>
              <input
                id="admin-lname"
                type="text"
                aria-invalid={Boolean(errors.lName)}
                {...register("lName")}
              />
              {errors.lName && (
                <p className="field-error" role="alert">
                  {errors.lName.message}
                </p>
              )}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="admin-username">Username</label>
            <input
              id="admin-username"
              type="text"
              aria-invalid={Boolean(errors.userName)}
              {...register("userName")}
            />
            {errors.userName && (
              <p className="field-error" role="alert">
                {errors.userName.message}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              type="email"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email && (
              <p className="field-error" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="admin-password">Password</label>
            <PasswordInput
              id="admin-password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password && (
              <p className="field-error" role="alert">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="admin-phone">Phone (optional)</label>
              <input id="admin-phone" type="tel" {...register("phone")} />
            </div>
            <div className="form-group">
              <label htmlFor="admin-dob">Date of Birth (optional)</label>
              <input
                id="admin-dob"
                type="date"
                max={getLocalTodayStr()}
                {...register("dateOfBirth")}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <InlineSpinner /> Creating...
              </>
            ) : (
              "Create Admin"
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
