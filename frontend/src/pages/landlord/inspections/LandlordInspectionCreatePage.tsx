import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SubBanner } from "../../../components/banner/SubBanner";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageSeo } from "../../../components/common/PageSeo";
import { Layout } from "../../../components/layout/Layout";
import { LongSection } from "../../../components/section/LongSection";
import { QuickInfoSection } from "../../../components/section/QuickInfoSection";
import { FormSkeleton, InlineSpinner } from "../../../components/skeleton";
import { useAuthQuery } from "../../../hooks/useAuthQuery";
import { useToast } from "../../../hooks/useToast";
import { queryClient } from "../../../hooks/queryClient";
import { queryKeys } from "../../../hooks/queryKeys";
import { createInspectionSchema } from "../../../schemas/inspectionSchemas";
import { LandlordInspectionAPIs } from "../../../services/apis/landlord/LandlordInspectionAPIs";
import type { EligibleInspectionLease } from "../../../types/dtos/InspectionDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatCurrency, formatDate } from "../../../utils/Formatter";
import { getLocalDateOffsetStr, getLocalTodayStr } from "../../../utils/validation";
import styles from "./LandlordInspectionCreatePage.module.css";

interface InspectionCreateValues {
  leaseId: string;
  inspectionDate: string;
  description?: string;
}

const InspectionCreateForm: React.FC<{
  leases: readonly EligibleInspectionLease[];
  initialLeaseId: string;
}> = ({ leases, initialLeaseId }) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [submitError, setSubmitError] = useState("");

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<InspectionCreateValues>({
    resolver: zodResolver(createInspectionSchema),
    defaultValues: {
      leaseId: initialLeaseId,
      inspectionDate: getLocalTodayStr(),
      description: "",
    },
  });

  const watchedLeaseId = useWatch({ control, name: "leaseId" });
  const selectedLease = leases.find((l) => String(l.leaseId) === watchedLeaseId) ?? null;

  const onSubmit = async (values: InspectionCreateValues) => {
    setSubmitError("");
    try {
      const created = await LandlordInspectionAPIs.createReport({
        leaseId: Number(values.leaseId),
        inspectionDate: values.inspectionDate || null,
        description: values.description?.trim() || null,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.inspections.all });
      toast.success("Move-out inspection report created.");
      navigate(`/landlord/inspections/${created.reportId}`);
    } catch (err) {
      setSubmitError(getErrorMessage(err, "Failed to create inspection report."));
    }
  };

  return (
    <div className="contentGrid">
      <LongSection title="Inspection Details">
        {submitError && (
          <div className="alert alert-error" role="alert">
            {submitError}
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className={styles.formCard} noValidate>
          <label htmlFor="insp-lease-select">
            Select Lease Contract *
            <select
              id="insp-lease-select"
              aria-invalid={Boolean(errors.leaseId)}
              {...register("leaseId")}
            >
              {leases.map((l) => (
                <option key={l.leaseId} value={l.leaseId}>
                  {l.propertyAddress} ({l.district}) — Tenant: {l.tenantName} [{l.status}]
                </option>
              ))}
            </select>
            {errors.leaseId && (
              <span className="field-error" role="alert">
                {errors.leaseId.message}
              </span>
            )}
          </label>

          <label htmlFor="insp-date-input">
            Inspection Date *
            <input
              id="insp-date-input"
              type="date"
              min="2000-01-01"
              max={getLocalDateOffsetStr(7)}
              aria-invalid={Boolean(errors.inspectionDate)}
              {...register("inspectionDate")}
            />
            {errors.inspectionDate && (
              <span className="field-error" role="alert">
                {errors.inspectionDate.message}
              </span>
            )}
          </label>

          <label htmlFor="insp-notes-input">
            Inspection Summary / Notes (Optional)
            <textarea
              id="insp-notes-input"
              rows={4}
              maxLength={500}
              placeholder="General condition notes, keys returned, meter readings..."
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
            {errors.description && (
              <span className="field-error" role="alert">
                {errors.description.message}
              </span>
            )}
          </label>

          <div className={styles.actionsRow}>
            <Link to="/landlord/inspections" className="btn btn-outline">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting && <InlineSpinner />}
              {isSubmitting ? "Creating..." : "Create Report & Add Damages"}
            </button>
          </div>
        </form>
      </LongSection>

      <QuickInfoSection
        title="Selected Lease Summary"
        items={
          selectedLease
            ? [
                { label: "Property", value: selectedLease.propertyAddress },
                { label: "District", value: selectedLease.district },
                { label: "Tenant", value: selectedLease.tenantName },
                { label: "Status", value: selectedLease.status },
                {
                  label: "Period",
                  value: `${formatDate(selectedLease.startDate)} – ${formatDate(selectedLease.endDate)}`,
                },
                { label: "Security Deposit", value: formatCurrency(selectedLease.securityDeposit) },
              ]
            : [{ label: "Lease", value: "None selected" }]
        }
      />
    </div>
  );
};

export const LandlordInspectionCreatePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedLeaseId = searchParams.get("leaseId") ?? "";

  const {
    data: leases,
    isPending,
    isError,
    parsedError,
    refetch,
  } = useAuthQuery(
    (signal) => LandlordInspectionAPIs.getEligibleLeases(signal),
    queryKeys.inspections.eligibleLeases()
  );

  const resolvedInitialLeaseId =
    leases && leases.length > 0
      ? preselectedLeaseId && leases.some((l) => String(l.leaseId) === preselectedLeaseId)
        ? preselectedLeaseId
        : String(leases[0].leaseId)
      : "";

  return (
    <Layout
      banner={
        <SubBanner
          title="Create Move-Out Inspection Report"
          subtitle="Start a new move-out inspection for an ended or terminating lease contract"
          backTo="/landlord/inspections"
          backLabel="Back to Inspections"
        />
      }
    >
      <PageSeo
        title="New Inspection Report"
        description="Create a move-out inspection report for a rented property lease."
      />

      {isPending ? (
        <FormSkeleton fields={3} twoColumn={false} label="Loading eligible leases..." />
      ) : isError ? (
        <ErrorState error={parsedError} onRetry={() => void refetch()} />
      ) : !leases || leases.length === 0 ? (
        <EmptyState
          title="No Eligible Leases"
          description="Move-out inspections are only available for Expired or Terminated leases that do not already have a report."
          actionLabel="Return to Inspections"
          actionTo="/landlord/inspections"
        />
      ) : (
        <InspectionCreateForm
          key={resolvedInitialLeaseId}
          leases={leases}
          initialLeaseId={resolvedInitialLeaseId}
        />
      )}
    </Layout>
  );
};