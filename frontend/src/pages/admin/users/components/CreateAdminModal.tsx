import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { PasswordInput } from "../../../../components/PasswordInput";
import { InlineSpinner } from "../../../../components/skeleton";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { createAdminSchema, type CreateAdminFormValues } from "../../../../schemas/userSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { getLocalTodayStr } from "../../../../utils/validation";
import { usersApi } from "../../../../services/apis/shared/UserAPIs";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

interface BodyProps {
  onClose: () => void;
  onCreated: () => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}

const CreateAdminModalBody: React.FC<BodyProps> = ({ onClose, onCreated, busy, setBusy }) => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateAdminFormValues>({
    resolver: zodResolver(createAdminSchema),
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
    setBusy(true);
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
      await queryClient.invalidateQueries({
        predicate: (q) => q.queryKey.includes("users"),
      });
      toast.success("Admin account created successfully.");
      onCreated();
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to create Admin account."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="form" noValidate>
        <div className="form-row">
          <label htmlFor="create-admin-fname">
            First Name *
            <input
              id="create-admin-fname"
              maxLength={50}
              aria-invalid={Boolean(errors.fName)}
              {...register("fName")}
            />
            {errors.fName && (
              <span className="field-error" role="alert">
                {errors.fName.message}
              </span>
            )}
          </label>
          <label htmlFor="create-admin-lname">
            Last Name *
            <input
              id="create-admin-lname"
              maxLength={50}
              aria-invalid={Boolean(errors.lName)}
              {...register("lName")}
            />
            {errors.lName && (
              <span className="field-error" role="alert">
                {errors.lName.message}
              </span>
            )}
          </label>
        </div>

        <div className="form-row">
          <label htmlFor="create-admin-username">
            Username *
            <input
              id="create-admin-username"
              maxLength={50}
              aria-invalid={Boolean(errors.userName)}
              {...register("userName")}
            />
            {errors.userName && (
              <span className="field-error" role="alert">
                {errors.userName.message}
              </span>
            )}
          </label>
          <label htmlFor="create-admin-email">
            Email *
            <input
              id="create-admin-email"
              type="email"
              maxLength={100}
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email && (
              <span className="field-error" role="alert">
                {errors.email.message}
              </span>
            )}
          </label>
        </div>

        <label htmlFor="create-admin-password">
          Password * (min 6 characters)
          <PasswordInput
            id="create-admin-password"
            maxLength={100}
            aria-invalid={Boolean(errors.password)}
            {...register("password")}
          />
          {errors.password && (
            <span className="field-error" role="alert">
              {errors.password.message}
            </span>
          )}
        </label>

        <div className="form-row">
          <label htmlFor="create-admin-phone">
            Phone (Optional)
            <input
              id="create-admin-phone"
              maxLength={20}
              aria-invalid={Boolean(errors.phone)}
              {...register("phone")}
            />
            {errors.phone && (
              <span className="field-error" role="alert">
                {errors.phone.message}
              </span>
            )}
          </label>
          <label htmlFor="create-admin-dob">
            Date of Birth (Optional)
            <input
              id="create-admin-dob"
              type="date"
              min="1900-01-01"
              max={getLocalTodayStr()}
              aria-invalid={Boolean(errors.dateOfBirth)}
              {...register("dateOfBirth")}
            />
            {errors.dateOfBirth && (
              <span className="field-error" role="alert">
                {errors.dateOfBirth.message}
              </span>
            )}
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <InlineSpinner />}
            {busy ? "Creating..." : "Create Admin"}
          </button>
        </div>
      </form>
    </>
  );
};

export const CreateAdminModal: React.FC<Props> = ({ open, onClose, onCreated }) => {
  const [busy, setBusy] = useState(false);

  return (
    <BaseModal
      open={open}
      title="Create Admin"
      subtitle="Provision a new platform administrator account with encrypted PBKDF2 password storage."
      titleId="create-admin-modal-title"
      size="lg"
      busy={busy}
      onClose={onClose}
    >
      {open && (
        <CreateAdminModalBody
          onClose={onClose}
          onCreated={onCreated}
          busy={busy}
          setBusy={setBusy}
        />
      )}
    </BaseModal>
  );
};
