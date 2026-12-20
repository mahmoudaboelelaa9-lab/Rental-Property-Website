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
import { createMaintenanceSchema } from "../../../schemas/maintenanceSchemas";
import { TenantMaintenanceAPIs } from "../../../services/apis/tenant/TenantMaintenanceAPIs";
import type { MaintenanceLeaseOption } from "../../../types/dtos/MaintenanceDtos";
import { getErrorMessage } from "../../../utils/ErrorHandling";
import { formatDate } from "../../../utils/Formatter";
import styles from "./TenantMaintenanceCreatePage.module.css";

interface CreateMaintenanceValues {
  leaseId: string;
  description: string;
}

const MaintenanceCreateForm: React.FC<{
  leases: readonly MaintenanceLeaseOption[];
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
  } = useForm<CreateMaintenanceValues>({
    resolver: zodResolver(createMaintenanceSchema),
    defaultValues: {
      leaseId: initialLeaseId,
      description: "",
    },
  });

  const watchedLeaseId = useWatch({ control, name: "leaseId" });
  const watchedDesc = useWatch({ control, name: "description" }) ?? "";
  const selectedLease = leases.find((l) => String(l.leaseId) === watchedLeaseId) ?? null;

  const onSubmit = async (values: CreateMaintenanceValues) => {
    setSubmitError("");
    try {
      const created = await TenantMaintenanceAPIs.createRequest({
        leaseId: Number(values.leaseId),
        description: values.description.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
      toast.success("Maintenance request submitted.");
      navigate(`/tenant/maintenance/${created.reqId}`);
    } catch (err) {
      setSubmitError(getErrorMessage(err, "Failed to submit maintenance request."));
    }
  };

  return (
    <div className="contentGrid">
      <LongSection title="Maintenance Issue Details">
        {submitError && (
          <div className="alert alert-error" role="alert">
            {submitError}
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          className={styles.formCard}
          data-testid="maintenance-create-form"
          noValidate
        >
          <label htmlFor="tenant-maint-lease">
            Select Property / Active Lease *
            <select
              id="tenant-maint-lease"
              required
              aria-invalid={Boolean(errors.leaseId)}
              {...register("leaseId")}
            >
              {leases.map((l) => (
                <option key={l.leaseId} value={l.leaseId}>
                  {l.propertyAddress} ({l.district}) — Landlord: {l.landlordName} [{l.status}]
                </option>
              ))}
            </select>
            {errors.leaseId && (
              <span className="field-error" role="alert">
                {errors.leaseId.message}
              </span>
            )}
          </label>

          <label htmlFor="tenant-maint-description">
            Issue Description *
            <textarea
              id="tenant-maint-description"
              rows={5}
              maxLength={500}
              placeholder="Describe the issue, room location, and urgency (e.g., Kitchen sink pipe is leaking under the cabinet)..."
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
            <span className="field-hint">{watchedDesc.trim().length} / 500 characters</span>
            {errors.description && (
              <span className="field-error" role="alert">
                {errors.description.message}
              </span>
            )}
          </label>

          <div className={styles.actionsRow}>
            <Link to="/tenant/maintenance" className="btn btn-outline">
              Cancel
            </Link>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || !selectedLease}
            >
              {isSubmitting && <InlineSpinner />}
              {isSubmitting ? "Submitting..." : "Submit Maintenance Request"}
            </button>
          </div>
        </form>
      </LongSection>

      <QuickInfoSection
        title="Selected Lease"
        subtitle="Verified ownership before submission"
        items={
          selectedLease
            ? [
                { label: "Property", value: selectedLease.propertyAddress },
                { label: "District", value: selectedLease.district },
                { label: "Landlord", value: selectedLease.landlordName },
                { label: "Status", value: selectedLease.status },
                {
                  label: "Lease Period",
                  value: `${formatDate(selectedLease.startDate)} – ${formatDate(selectedLease.endDate)}`,
                },
              ]
            : [{ label: "Lease", value: "None selected" }]
        }
      />
    </div>
  );
};

export const TenantMaintenanceCreatePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const preselectedLeaseId = searchParams.get("leaseId") ?? "";

  const {
    data: leases,
    isPending,
    isError,
    parsedError,
    refetch,
  } = useAuthQuery(
    (signal) => TenantMaintenanceAPIs.getMyActiveLeases(signal),
    queryKeys.maintenance.myLeases()
  );

  const initialLeaseId =
    leases && leases.length > 0
      ? preselectedLeaseId && leases.some((l) => String(l.leaseId) === preselectedLeaseId)
        ? preselectedLeaseId
        : String(leases[0].leaseId)
      : "";

  return (
    <Layout
      banner={
        <SubBanner
          title="Report Maintenance Issue"
          subtitle="Submit a repair request linked directly to one of your active rental leases"
          backTo="/tenant/maintenance"
          backLabel="Back to My Maintenance"
        />
      }
    >
      <PageSeo
        title="Report Maintenance"
        description="Submit a new maintenance request for your rented unit."
      />

      {isPending ? (
        <FormSkeleton fields={3} twoColumn={false} label="Loading your active leases..." />
      ) : isError ? (
        <ErrorState error={parsedError} onRetry={() => void refetch()} />
      ) : !leases || leases.length === 0 ? (
        <EmptyState
          title="No Active Leases Found"
          description="You currently have no active leases eligible for submitting maintenance requests."
          actionLabel="View My Leases"
          actionTo="/leases"
        />
      ) : (
        <MaintenanceCreateForm
          key={initialLeaseId}
          leases={leases}
          initialLeaseId={initialLeaseId}
        />
      )}
    </Layout>
  );
};
