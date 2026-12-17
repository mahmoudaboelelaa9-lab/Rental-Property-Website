import React, { useEffect, useState } from "react";
import { extractErrorMessage } from "../../../api/axiosClient";
import { PasswordInput } from "../../../components/PasswordInput";
import { getLocalTodayStr } from "../../../utils/validation";
import { usersApi } from "../api";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export const CreateUserModal: React.FC<Props> = ({ open, onClose, onCreated }) => {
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

  useEffect(() => {
    if (open) {
      setForm({
        role: "Admin",
        fName: "",
        lName: "",
        userName: "",
        email: "",
        password: "",
        phone: "",
        dateOfBirth: "",
      });
      setError("");
    }
  }, [open]);

  if (!open) return null;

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
      onCreated();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to create ${form.role} account.`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-user-modal-title"
      onClick={() => !saving && onClose()}
    >
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <h3 id="create-user-modal-title">Provision Admin or Landlord Account</h3>
        <p className="subtitle" style={{ marginBottom: "1rem" }}>
          Create a new platform account with encrypted PBKDF2 password storage.
        </p>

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
            Password * (min 6 characters)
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

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" disabled={saving} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Creating..." : `Create ${form.role}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
