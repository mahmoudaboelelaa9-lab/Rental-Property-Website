import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Link } from "react-router-dom";
import { InlineSpinner } from "../../../components/skeleton";
import { ROUTES } from "../../../constants/routes";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { viewingScheduleSchema, type ViewingScheduleValues } from "../../../schemas/leasingSchemas";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import {
  getLocalTodayStr,
  getNextMinuteTimeStr,
  isViewingDateTimeInPastOrNow,
} from "../../../utils/validation";
import { viewingsApi } from "../../../services/apis/shared/ViewingAPIs";
import type { PropertyItem } from "../../../types/dtos/PropertyDtos";

interface PropertyViewingFormProps {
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

export const PropertyViewingForm: React.FC<PropertyViewingFormProps> = ({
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
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ViewingScheduleValues>({
    resolver: zodResolver(viewingScheduleSchema),
    defaultValues: {
      viewingDate: "",
      viewingTime: "14:00",
      notes: "",
    },
  });

  const watchedDate = useWatch({ control, name: "viewingDate" });
  const watchedTime = useWatch({ control, name: "viewingTime" });
  const minTimeForSelectedDate = watchedDate === todayStr ? getNextMinuteTimeStr() : undefined;

  const dateRegistration = register("viewingDate", {
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const nextDate = e.target.value;
      setServerError("");
      if (
        nextDate === todayStr &&
        watchedTime &&
        isViewingDateTimeInPastOrNow(nextDate, watchedTime)
      ) {
        setValue("viewingTime", getNextMinuteTimeStr(), { shouldValidate: true });
      }
    },
  });

  const onSubmit = async (values: ViewingScheduleValues) => {
    setServerError("");
    setSuccessMsg("");
    try {
      await viewingsApi.schedule({
        propertyId: property.propertyId,
        viewingDate: values.viewingDate,
        viewingTime: values.viewingTime,
        feedbackNotes: values.notes?.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.viewings.all });
      setSuccessMsg("Viewing scheduled successfully!");
      toast.success("Viewing appointment scheduled!");
      reset({ viewingDate: "", viewingTime: "14:00", notes: "" });
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to schedule viewing."));
    }
  };

  return (
    <div className="card">
      <h3>Schedule a Property Viewing</h3>
      <p className="subtitle">Book an appointment to inspect this unit in person</p>

      {!isAuthenticated ? (
        <div>
          <p className="subtitle" style={{ marginBottom: "1rem" }}>
            Please log in as a <strong>Tenant</strong> to schedule a viewing.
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
          Logged in as <strong>{userRole}</strong>. Only Tenants can schedule property viewings.
        </div>
      ) : property.status !== "Available" ? (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          This property is currently <strong>{property.status}</strong> and cannot be booked for
          viewing.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="form"
          data-testid="property-viewing-form"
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
              <Link to={ROUTES.TENANT.VIEWINGS} style={{ fontWeight: 600 }}>
                View My Appointments →
              </Link>
            </div>
          )}

          <label htmlFor="viewing-date">
            Viewing Date
            <input
              id="viewing-date"
              type="date"
              min={todayStr}
              aria-invalid={Boolean(errors.viewingDate)}
              {...dateRegistration}
            />
            {errors.viewingDate && (
              <span className="field-error" role="alert">
                {errors.viewingDate.message}
              </span>
            )}
          </label>

          <label htmlFor="viewing-time">
            Preferred Time
            <input
              id="viewing-time"
              type="time"
              min={minTimeForSelectedDate}
              aria-invalid={Boolean(errors.viewingTime)}
              {...register("viewingTime", {
                onChange: () => setServerError(""),
              })}
            />
            {watchedDate === todayStr && (
              <span className="field-hint">
                For today, select a time after {getNextMinuteTimeStr()}.
              </span>
            )}
            {errors.viewingTime && (
              <span className="field-error" role="alert">
                {errors.viewingTime.message}
              </span>
            )}
          </label>

          <label htmlFor="viewing-notes">
            Notes (Optional)
            <textarea
              id="viewing-notes"
              rows={3}
              maxLength={500}
              placeholder="Any questions or timing preferences..."
              aria-invalid={Boolean(errors.notes)}
              {...register("notes")}
            />
            {errors.notes && (
              <span className="field-error" role="alert">
                {errors.notes.message}
              </span>
            )}
          </label>

          <button type="submit" className="btn btn-outline full-width" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <InlineSpinner /> Scheduling...
              </>
            ) : (
              "Confirm Viewing Appointment"
            )}
          </button>
        </form>
      )}
    </div>
  );
};
