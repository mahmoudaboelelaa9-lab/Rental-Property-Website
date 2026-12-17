import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { InlineSpinner } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { applicationSchema, type ApplicationFormValues } from "../../../schemas/leasingSchemas";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import {
  blockInvalidNumericKeys,
  getLocalTodayStr,
  MAX_NUMERIC_VALUE,
} from "../../../utils/validation";
import { applicationsApi } from "../../../services/apis/shared/ApplicationAPIs";
import type { PropertyItem } from "../../../types/dtos/PropertyDtos";

interface PropertyApplyFormProps {
  property: PropertyItem;
  isAuthenticated: boolean;
  userRole?: string;
}

const infoBoxStyle: React.CSSProperties = {
  background: "var(--accent-soft-bg)",
  color: "var(--accent-soft-text)",
  border: "1px solid var(--accent-soft-border)",
  marginBottom: 0,
};

export const PropertyApplyForm: React.FC<PropertyApplyFormProps> = ({
  property,
  isAuthenticated,
  userRole,
}) => {
  const toast = useToast();
  const [serverError, setServerError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const todayStr = getLocalTodayStr();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      moveInDate: "",
      monthlyRent: property.price,
      notes: "",
    },
  });

  const onSubmit = async (values: ApplicationFormValues) => {
    setServerError("");
    setSuccessMsg("");
    try {
      await applicationsApi.create({
        propertyId: property.propertyId,
        moveInDate: values.moveInDate || null,
        monthlyRent: values.monthlyRent,
        notes: values.notes?.trim() || null,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.applications.all });
      setSuccessMsg("Rental application submitted successfully!");
      toast.success("Rental application submitted successfully!");
      reset({ moveInDate: "", monthlyRent: property.price, notes: "" });
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to submit rental application."));
    }
  };

  return (
    <div className="card">
      <h3>Apply to Rent This Property</h3>
      <p className="subtitle">Submit a formal rental application to the landlord</p>

      {!isAuthenticated ? (
        <div>
          <p className="subtitle" style={{ marginBottom: "1rem" }}>
            Please log in as a <strong>Tenant</strong> to apply for this property.
          </p>
          <Link
            to={ROUTES.LOGIN}
            className="btn btn-primary full-width"
            style={{ display: "block", textAlign: "center" }}
          >
            Go to Login
          </Link>
        </div>
      ) : userRole !== "Tenant" ? (
        <div className="alert" style={infoBoxStyle}>
          Logged in as <strong>{userRole}</strong>. Only Tenants can submit rental applications.
          {userRole === "Landlord" && (
            <div style={{ marginTop: "0.5rem" }}>
              <Link to={ROUTES.LANDLORD.APPLICATIONS} style={{ fontWeight: 600 }}>
                View Incoming Applications →
              </Link>
            </div>
          )}
        </div>
      ) : property.status !== "Available" ? (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          This property is currently <strong>{property.status}</strong> and is not accepting rental
          applications.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="form"
          data-testid="property-apply-form"
          noValidate
        >
          {serverError && (
            <div className="alert alert-error" role="alert">
              {serverError}
            </div>
          )}
          {successMsg && (
            <div className="alert alert-success" role="status">
              {successMsg}{" "}
              <Link to={ROUTES.TENANT.APPLICATIONS} style={{ fontWeight: 600 }}>
                View My Applications →
              </Link>
            </div>
          )}

          <label htmlFor="apply-move-in">
            Preferred Move-In Date
            <input
              id="apply-move-in"
              type="date"
              min={todayStr}
              aria-invalid={Boolean(errors.moveInDate)}
              {...register("moveInDate")}
            />
            {errors.moveInDate && (
              <span className="field-error" role="alert">
                {errors.moveInDate.message}
              </span>
            )}
          </label>

          <label htmlFor="apply-rent">
            Proposed Monthly Rent (EGP)
            <input
              id="apply-rent"
              type="number"
              min={1}
              max={MAX_NUMERIC_VALUE}
              step="0.01"
              aria-invalid={Boolean(errors.monthlyRent)}
              onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
              {...register("monthlyRent")}
            />
            <span className="field-hint">
              Allowed range: 1 to {MAX_NUMERIC_VALUE.toLocaleString()} EGP.
            </span>
            {errors.monthlyRent && (
              <span className="field-error" role="alert">
                {errors.monthlyRent.message}
              </span>
            )}
          </label>

          <label htmlFor="apply-notes">
            Notes (Optional)
            <textarea
              id="apply-notes"
              rows={2}
              maxLength={500}
              placeholder="Introduce yourself or share move-in details..."
              aria-invalid={Boolean(errors.notes)}
              {...register("notes")}
            />
            {errors.notes && (
              <span className="field-error" role="alert">
                {errors.notes.message}
              </span>
            )}
          </label>

          <button type="submit" className="btn btn-primary full-width" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <InlineSpinner /> Submitting...
              </>
            ) : (
              "Submit Rental Application"
            )}
          </button>
        </form>
      )}
    </div>
  );
};
