import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { extractErrorMessage } from "../../../api/axiosClient";
import { PasswordInput } from "../../../components/PasswordInput";
import { usersApi } from "../api";

export const AdminCreateAdminPage: React.FC = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState({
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
      await usersApi.createAdmin({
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
      setError(extractErrorMessage(err, "Failed to create admin account."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Create Admin Account</h2>
          <p className="subtitle">Provision a new platform administrator</p>
        </div>
        <Link to="/admin/users" className="btn btn-outline">
          ← Back to Users
        </Link>
      </div>

      <div className="card" style={{ maxWidth: 620 }}>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form">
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

          <div className="form-row">
            <label>
              Username *
              <input name="userName" required minLength={3} value={form.userName} onChange={handleChange} />
            </label>
            <label>
              Email *
              <input type="email" name="email" required value={form.email} onChange={handleChange} />
            </label>
          </div>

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
              <input name="phone" value={form.phone} onChange={handleChange} />
            </label>
            <label>
              Date of Birth (Optional)
              <input type="date" name="dateOfBirth" value={form.dateOfBirth} onChange={handleChange} />
            </label>
          </div>

          <div className="action-row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Creating..." : "Create Admin"}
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
