import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { useAuth } from "../../../auth/AuthContext";
import { usersApi } from "../api";
import type { UserProfile } from "../types";

export const ProfilePage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const { user, updateStoredUser } = useAuth();

  const isViewingOwn = !id || (user != null && Number(id) === user.userId);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fName: "",
    lName: "",
    phone: "",
    dateOfBirth: "",
  });

  useEffect(() => {
    setLoading(true);
    setError("");
    setSuccess("");

    const request = isViewingOwn ? usersApi.getMe() : usersApi.getById(Number(id));
    request
      .then((data) => {
        setProfile(data);
        setForm({
          fName: data.fName,
          lName: data.lName,
          phone: data.phone || "",
          dateOfBirth: data.dateOfBirth || "",
        });
      })
      .catch((err) => setError(extractErrorMessage(err, "Failed to load user profile.")))
      .finally(() => setLoading(false));
  }, [id, isViewingOwn]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const updated = await usersApi.updateMe({
        fName: form.fName.trim(),
        lName: form.lName.trim(),
        phone: form.phone.trim() || null,
        dateOfBirth: form.dateOfBirth || null,
      });
      setProfile(updated);
      updateStoredUser({
        fName: updated.fName,
        lName: updated.lName,
        fullName: updated.fullName,
        userName: updated.userName,
        phone: updated.phone,
        dateOfBirth: updated.dateOfBirth,
      });
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update profile."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <p>Loading profile...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page-container">
        <div className="alert alert-error">{error || "User not found."}</div>
        <Link to="/properties" className="btn btn-outline">
          ← Back to Properties
        </Link>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>{isViewingOwn ? "My Profile" : `${profile.fullName}'s Profile`}</h2>
          <p className="subtitle">
            @{profile.userName} · {profile.email}
          </p>
        </div>
        {isViewingOwn && (
          <Link to="/profile/change-password" className="btn btn-outline">
            Change Password
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-two">
        <div className="card">
          <div className="profile-header">
            <div>
              <h3>{profile.fullName}</h3>
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.4rem", flexWrap: "wrap" }}>
                <span className={`role-badge role-${profile.role.toLowerCase()}`}>
                  {profile.role}
                </span>
                <span
                  className={`status-badge status-${profile.accountStatus
                    .toLowerCase()
                    .replace(/\s+/g, "-")}`}
                >
                  {profile.accountStatus}
                </span>
              </div>
            </div>
            {(profile.role === "Landlord" || profile.role === "Tenant") && (
              <div className="rating-box">
                <div className="rating-score">★ {profile.avgRating.toFixed(2)}</div>
                <div className="rating-count">{profile.reviewCount} reviews</div>
              </div>
            )}
          </div>

          {isViewingOwn ? (
            <form onSubmit={handleSave} className="form">
              <div className="form-row">
                <label>
                  First Name *
                  <input
                    required
                    value={form.fName}
                    onChange={(e) => setForm({ ...form, fName: e.target.value })}
                  />
                </label>
                <label>
                  Last Name *
                  <input
                    required
                    value={form.lName}
                    onChange={(e) => setForm({ ...form, lName: e.target.value })}
                  />
                </label>
              </div>

              <label>
                Username
                <input
                  type="text"
                  value={profile.userName}
                  readOnly
                  disabled
                  aria-readonly="true"
                  className="input-readonly"
                />
                <span className="field-hint">Username cannot be changed after registration.</span>
              </label>

              <div className="form-row">
                <label>
                  Phone
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+20-10..."
                  />
                </label>
                <label>
                  Date of Birth
                  <input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  />
                </label>
              </div>

              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Save Profile Changes"}
              </button>
            </form>
          ) : (
            <div className="form">
              <p>
                <strong>Phone:</strong> {profile.phone || "Not provided"}
              </p>
              {profile.age != null && (
                <p>
                  <strong>Age:</strong> {profile.age}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="card">
          <h3>Recent Reviews ({profile.recentReviews.length})</h3>
          {profile.recentReviews.length === 0 ? (
            <p className="subtitle" style={{ marginTop: "0.5rem" }}>
              No reviews recorded yet.
            </p>
          ) : (
            <div className="review-list" style={{ marginTop: "0.75rem" }}>
              {profile.recentReviews.map((r, idx) => (
                <div key={`${r.reviewerId}-${r.createdAt}-${idx}`} className="review-item">
                  <div className="review-header">
                    <strong>{r.reviewerName}</strong>
                    <span>★ {r.rate}/5</span>
                  </div>
                  {r.comment && <p className="subtitle" style={{ margin: "0.35rem 0 0" }}>{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
