import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { FormSkeleton, InlineSpinner } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { updateProfileSchema, type UpdateProfileFormValues } from "../../../schemas/userSchemas";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDate, formatDateTime } from "../../../utils/Formatter";
import {
  getUserBanTooltip,
  getUserStatusLabel,
  isUserCurrentlyBanned,
} from "../../../utils/userStatus";
import { getLocalTodayStr } from "../../../utils/validation";
import { usersApi } from "../../../services/apis/shared/UserAPIs";
import type { UserProfile } from "../../../types/dtos/UserDtos";
import styles from "./ProfilePage.module.css";

interface ProfileEditFormProps {
  profile: UserProfile;
}

const ProfileEditForm: React.FC<ProfileEditFormProps> = ({ profile }) => {
  const { updateStoredUser } = useAuth();
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fName: profile.fName,
      lName: profile.lName,
      phone: profile.phone ?? "",
      dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.slice(0, 10) : "",
    },
  });

  const onSave = async (values: UpdateProfileFormValues) => {
    setServerError("");
    try {
      const updated = await usersApi.updateMe({
        fName: values.fName.trim(),
        lName: values.lName.trim(),
        phone: values.phone?.trim() || null,
        dateOfBirth: values.dateOfBirth || null,
      });
      updateStoredUser({ fullName: updated.fullName });
      queryClient.setQueryData(queryKeys.users.me(), updated);
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success("Profile updated successfully.");
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to update profile."));
    }
  };

  return (
    <div className="card" style={{ marginTop: "1rem" }}>
      <div className="card-header">
        <h2 className="card-title">Edit Personal Details</h2>
        <Link to={ROUTES.PROFILE_CHANGE_PASSWORD} className="btn btn-outline btn-sm">
          Change Password
        </Link>
      </div>

      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSave)} className="form" data-testid="profile-form" noValidate>
        <div className="form-group">
          <label htmlFor="profile-username">Username (read-only)</label>
          <input
            id="profile-username"
            type="text"
            className="input-readonly"
            value={profile.userName}
            readOnly
            disabled
            aria-readonly="true"
            title="Username cannot be changed after registration"
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="profile-fname">First Name</label>
            <input
              id="profile-fname"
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
            <label htmlFor="profile-lname">Last Name</label>
            <input
              id="profile-lname"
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

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="profile-phone">Phone</label>
            <input
              id="profile-phone"
              type="tel"
              aria-invalid={Boolean(errors.phone)}
              {...register("phone")}
            />
            {errors.phone && (
              <p className="field-error" role="alert">
                {errors.phone.message}
              </p>
            )}
          </div>
          <div className="form-group">
            <label htmlFor="profile-dob">Date of Birth</label>
            <input
              id="profile-dob"
              type="date"
              min="1900-01-01"
              max={getLocalTodayStr()}
              {...register("dateOfBirth")}
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSubmitting}
          data-testid="profile-save"
        >
          {isSubmitting ? (
            <>
              <InlineSpinner /> Saving...
            </>
          ) : (
            "Save Changes"
          )}
        </button>
      </form>
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const { user } = useAuth();

  const numericId = id ? Number(id) : null;
  const hasValidPublicId = numericId != null && Number.isInteger(numericId) && numericId > 0;
  const isViewingOwn = !id || (user != null && hasValidPublicId && numericId === user.userId);
  const queryKey = isViewingOwn ? queryKeys.users.me() : queryKeys.users.profile(id ?? "");

  const {
    data: profile,
    isPending,
    isError,
    error,
    refetch,
  } = useAuthQuery(
    (signal) => (isViewingOwn ? usersApi.getMe(signal) : usersApi.getById(numericId!, signal)),
    queryKey,
    { enabled: Boolean(isViewingOwn || hasValidPublicId), requireAuth: isViewingOwn }
  );

  if (!isViewingOwn && !hasValidPublicId) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Profile Not Found" />
        <ErrorState error="Invalid user profile ID." fallbackMessage="Invalid user profile ID." />
      </div>
    );
  }

  if (isPending && !profile) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Profile" />
        <FormSkeleton fields={6} label="Loading profile details..." />
      </div>
    );
  }

  if (isError && !profile) {
    return (
      <div className={styles.pageContainer}>
        <PageSeo title="Profile" />
        <ErrorState error={error} fallbackMessage="Failed to load profile." onRetry={refetch} />
      </div>
    );
  }

  if (!profile) return null;

  const currentlyBanned = isUserCurrentlyBanned(profile);
  const statusLabel = getUserStatusLabel(profile);
  const banTooltip = getUserBanTooltip(profile);

  return (
    <div className={styles.pageContainer}>
      <PageSeo title={isViewingOwn ? "My Profile" : `${profile.fullName} — Profile`} />
      <div className="page-header">
        <div>
          <h1>{isViewingOwn ? "My Profile" : profile.fullName}</h1>
          <p className="muted">
            @{profile.userName} · {profile.role} · Status:{" "}
            <span className={`status-badge status-${statusLabel.toLowerCase().replace(/\s+/g, "-")}`} title={banTooltip}>
              {statusLabel}
            </span>
          </p>
        </div>
        {profile.reviewCount > 0 && (
          <div className="rating-pill" aria-label={`Rating ${profile.avgRating.toFixed(1)} stars`}>
            ★ {profile.avgRating.toFixed(1)} ({profile.reviewCount}{" "}
            {profile.reviewCount === 1 ? "review" : "reviews"})
          </div>
        )}
      </div>

      {currentlyBanned && (
        <div className="alert alert-error" role="alert">
          <strong>Account Currently Banned</strong>
          {profile.isPermanentBan
            ? " — Permanent ban."
            : profile.banEndAt
              ? ` — Ends ${formatDateTime(profile.banEndAt)}.`
              : "."}
        </div>
      )}

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: "1rem" }}>
          Account Overview
        </h2>
        <div className="info-grid">
          <div>
            <span className="muted">Full Name</span>
            <strong>{profile.fullName}</strong>
          </div>
          <div>
            <span className="muted">Username</span>
            <strong>@{profile.userName}</strong>
          </div>
          <div>
            <span className="muted">Email</span>
            <strong>{profile.email || "—"}</strong>
          </div>
          <div>
            <span className="muted">Phone</span>
            <strong>{profile.phone || "—"}</strong>
          </div>
          <div>
            <span className="muted">Age</span>
            <strong>{profile.age != null ? `${profile.age} yrs` : "—"}</strong>
          </div>
          <div>
            <span className="muted">Role</span>
            <strong>{profile.role}</strong>
          </div>
        </div>
      </div>

      {isViewingOwn && <ProfileEditForm key={profile.userId} profile={profile} />}

      {profile.recentReviews && profile.recentReviews.length > 0 && (
        <div className="card" style={{ marginTop: "1rem" }}>
          <h2 className="card-title" style={{ marginBottom: "0.75rem" }}>
            Recent Reviews
          </h2>
          <div className="review-list">
            {profile.recentReviews.map((rev, idx) => (
              <div key={`${rev.reviewerId}-${idx}`} className="review-item">
                <div className="review-top">
                  <strong>{rev.reviewerName}</strong>
                  <span>
                    <span className="stars">{"★".repeat(rev.rate)}</span>{" "}
                    <span className="field-hint">· {formatDate(rev.createdAt)}</span>
                  </span>
                </div>
                {rev.comment && <p>{rev.comment}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
