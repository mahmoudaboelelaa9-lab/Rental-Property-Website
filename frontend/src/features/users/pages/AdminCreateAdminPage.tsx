import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { PasswordInput } from "../../../components/PasswordInput";
import { getLocalTodayStr } from "../../../utils/validation";
import { usersApi } from "../api";

export const AdminCreateAdminPage: React.FC = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    role: "Admin" as "Admin" | "Landlord",
    fName: "",
    lName: "",
    userName: "",
    email: "",
    password: "",
    phone: "",
    dateOfBirth: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await usersApi.createAdminOrLandlord({
        role: form.role,
        fName: form.fName.trim(),
        lName: form.lName.trim(),
        userName: form.userName.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
        dateOfBirth: form.dateOfBirth || undefined,
      });
      navigate("/admin/users");
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to create ${form.role} account.`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Provision Platform Account</h2>
          <p className="subtitle">Create a new Admin or Landlord account directly</p>
        </div>
        <Link to="/admin/users" className="btn btn-outline">
          ← Back to Users
        </Link>
      </div>

      <div className="card" style={{ maxWidth: 620 }}>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form">
          <div className="role-toggle">
            <button
              type="button"
              className={`role-option ${form.role === "Admin" ? "active" : ""}`}
              onClick={() => setForm((prev) => ({ ...prev, role: "Admin" }))}
            >
              Platform Admin
            </button>
            <button
              type="button"
              className={`role-option ${form.role === "Landlord" ? "active" : ""}`}
              onClick={() => setForm((prev) => ({ ...prev, role: "Landlord" }))}
            >
              Landlord
            </button>
          </div>

          <div className="form-row">
            <label>
              First Name *
              <input name="fName" required maxLength={50} value={form.fName} onChange={handleChange} />
            </label>
            <label>
              Last Name *
              <input name="lName" required maxLength={50} value={form.lName} onChange={handleChange} />
            </label>
          </div>

          <div className="form-row">
            <label>
              Username *
              <input
                name="userName"
                required
                minLength={3}
                maxLength={50}
                value={form.userName}
                onChange={handleChange}
              />
            </label>
            <label>
              Email *
              <input
                type="email"
                name="email"
                required
                maxLength={100}
                value={form.email}
                onChange={handleChange}
              />
            </label>
          </div>

          <label>
            Password * (min 6 chars)
            <PasswordInput
              name="password"
              required
              minLength={6}
              maxLength={100}
              value={form.password}
              onChange={handleChange}
            />
          </label>

          <div className="form-row">
            <label>
              Phone (Optional)
              <input name="phone" maxLength={20} value={form.phone} onChange={handleChange} />
            </label>
            <label>
              Date of Birth (Optional)
              <input
                type="date"
                name="dateOfBirth"
                min="1900-01-01"
                max={getLocalTodayStr()}
                value={form.dateOfBirth}
                onChange={handleChange}
              />
            </label>
          </div>

          <div className="action-row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Creating..." : `Create ${form.role}`}
            </button>
            <Link to="/admin/users" className="btn btn-outline">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};
