import React, { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { ErrorState } from "../../../../components/common/ErrorState";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { FormSkeleton, InlineSpinner, Skeleton } from "../../../../components/skeleton";
import { OPTIONS_FETCH_PAGE_SIZE } from "../../../../constants/pagination";
import { MAX_NUMERIC_VALUE } from "../../../../constants/validation";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { issuePenaltySchema } from "../../../../schemas/governanceSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { blockInvalidNumericKeys } from "../../../../utils/validation";
import { usersApi } from "../../../../services/apis/shared/UserAPIs";
import { governanceApi } from "../../../../services/apis/shared/GovernanceAPIs";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";
import { PenaltyTargetSection, type LockedAccusedParty } from "./PenaltyTargetSection";

interface Props {
  open: boolean;
  preselectedComplaint?: ComplaintItem | null;
  preselectedRecipientUserId?: number | null;
  onClose: () => void;
  onCreated: () => void;
}

interface PenaltyFormValues {
  amount: number;
  reason: string;
  dueDays: number;
}

function matchesMultiToken(query: string, fields: Array<string | null | undefined>): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = fields.filter(Boolean).join(" ").toLowerCase();
  return tokens.every((t) => haystack.includes(t));
}

function resolveAccusedParty(complaint: ComplaintItem): LockedAccusedParty {
  const complainantIsTenant = complaint.filedBy === "Tenant";
  return complainantIsTenant
    ? {
        userId: complaint.landlordId,
        fullName: complaint.landlordName,
        userName: complaint.landlordUserName,
        role: "Landlord",
      }
    : {
        userId: complaint.tenantId,
        fullName: complaint.tenantName,
        userName: complaint.tenantUserName,
        role: "Tenant",
      };
}

const IssuePenaltyContent: React.FC<{
  preselectedComplaint?: ComplaintItem | null;
  preselectedRecipientUserId?: number | null;
  onClose: () => void;
  onCreated: () => void;
}> = ({ preselectedComplaint, preselectedRecipientUserId, onClose, onCreated }) => {
  const toast = useToast();
  const isLockedToComplaint = Boolean(preselectedComplaint);

  const initialRecipient = preselectedComplaint
    ? String(resolveAccusedParty(preselectedComplaint).userId)
    : preselectedRecipientUserId
      ? String(preselectedRecipientUserId)
      : "";

  const [mode, setMode] = useState<"Direct" | "Complaint">(
    preselectedComplaint ? "Complaint" : "Direct"
  );
  const [selectedComplaintId, setSelectedComplaintId] = useState(
    preselectedComplaint ? String(preselectedComplaint.complaintId) : ""
  );
  const [recipientFilter, setRecipientFilter] = useState("");
  const [recipientUserId, setRecipientUserId] = useState(initialRecipient);
  const [penaltyType, setPenaltyType] = useState<"Addition" | "Deduction">("Addition");
  const [applyToInvoice, setApplyToInvoice] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [selectedLeaseId, setSelectedLeaseId] = useState("");
  const [serverError, setServerError] = useState("");

  const optionsQuery = useQuery({
    queryKey: ["governance", "penalty-modal-options"],
    queryFn: async ({ signal }) => {
      const [usersRes, complaintsRes] = await Promise.all([
        usersApi.getAllUsers({ page: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE }, signal),
        governanceApi.getAdminComplaints({ page: 1, pageSize: OPTIONS_FETCH_PAGE_SIZE }, signal),
      ]);
      return {
        users: usersRes.items.filter((u) => u.role === "Tenant" || u.role === "Landlord"),
        complaints: complaintsRes.items.filter((c) => c.status !== "Resolved"),
      };
    },
    enabled: !isLockedToComplaint,
  });

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PenaltyFormValues>({
    resolver: zodResolver(issuePenaltySchema),
    defaultValues: { amount: undefined as unknown as number, reason: "", dueDays: 7 },
  });

  const users = useMemo(() => optionsQuery.data?.users ?? [], [optionsQuery.data]);
  const complaints = useMemo(() => optionsQuery.data?.complaints ?? [], [optionsQuery.data]);

  const activeComplaint = useMemo<ComplaintItem | null>(() => {
    if (preselectedComplaint) return preselectedComplaint;
    if (mode === "Complaint" && selectedComplaintId) {
      return complaints.find((c) => String(c.complaintId) === selectedComplaintId) ?? null;
    }
    return null;
  }, [preselectedComplaint, mode, selectedComplaintId, complaints]);

  const lockedAccused = useMemo<LockedAccusedParty | null>(
    () => (activeComplaint ? resolveAccusedParty(activeComplaint) : null),
    [activeComplaint]
  );

  const selectedParty = useMemo<{
    userId: number;
    fullName: string;
    role: "Tenant" | "Landlord";
  } | null>(() => {
    if (isLockedToComplaint || mode === "Complaint") {
      return lockedAccused
        ? {
            userId: lockedAccused.userId,
            fullName: lockedAccused.fullName,
            role: lockedAccused.role,
          }
        : null;
    }
    const found = users.find((u) => String(u.userId) === recipientUserId);
    if (!found || (found.role !== "Tenant" && found.role !== "Landlord")) return null;
    return { userId: found.userId, fullName: found.fullName, role: found.role };
  }, [isLockedToComplaint, mode, lockedAccused, users, recipientUserId]);

  const filteredUsers = useMemo(
    () =>
      users.filter((u) =>
        matchesMultiToken(recipientFilter, [u.fullName, u.userName, u.email, u.role])
      ),
    [users, recipientFilter]
  );

  const tenantTargetsQuery = useQuery({
    queryKey: queryKeys.governance.tenantTargets(selectedParty?.userId ?? "none"),
    queryFn: ({ signal }) => governanceApi.getTenantPenaltyTargets(selectedParty!.userId, signal),
    enabled: Boolean(selectedParty && selectedParty.role === "Tenant" && applyToInvoice),
  });

  const tenantTargets = tenantTargetsQuery.data;

  const adjustableInvoices = useMemo(
    () => (tenantTargets?.invoices ?? []).filter((inv) => inv.status !== "Paid" && inv.balanceDue > 0),
    [tenantTargets]
  );

  const selectedInvoice = useMemo(
    () => adjustableInvoices.find((inv) => String(inv.invoiceId) === selectedInvoiceId) ?? null,
    [adjustableInvoices, selectedInvoiceId]
  );

  const rawAmount = Number(useWatch({ control, name: "amount" }));
  const deductionExceedsBalance = Boolean(
    selectedParty?.role === "Tenant" &&
      applyToInvoice &&
      penaltyType === "Deduction" &&
      selectedInvoice &&
      Number.isFinite(rawAmount) &&
      rawAmount > selectedInvoice.balanceDue
  );

  const resolvedLeaseId = useMemo(() => {
    if (selectedLeaseId) return selectedLeaseId;
    if (!tenantTargets) return "";
    if (
      activeComplaint &&
      tenantTargets.leases.some((l) => l.leaseId === activeComplaint.leaseId)
    ) {
      return String(activeComplaint.leaseId);
    }
    return tenantTargets.leases.length > 0 ? String(tenantTargets.leases[0].leaseId) : "";
  }, [selectedLeaseId, tenantTargets, activeComplaint]);

  const handleModeChange = (nextMode: "Direct" | "Complaint") => {
    setMode(nextMode);
    setServerError("");
    setApplyToInvoice(false);
    setSelectedInvoiceId("");
    setSelectedLeaseId("");
    if (nextMode === "Complaint") {
      setRecipientFilter("");
      setSelectedComplaintId("");
      setRecipientUserId("");
    } else {
      setSelectedComplaintId("");
      setRecipientUserId(preselectedRecipientUserId ? String(preselectedRecipientUserId) : "");
    }
  };

  const handleComplaintChange = (cid: string) => {
    setSelectedComplaintId(cid);
    setServerError("");
    setApplyToInvoice(false);
    setSelectedInvoiceId("");
    setSelectedLeaseId("");
    const found = complaints.find((c) => String(c.complaintId) === cid);
    setRecipientUserId(found ? String(resolveAccusedParty(found).userId) : "");
  };

  const handleRecipientChange = (nextId: string) => {
    setRecipientUserId(nextId);
    setApplyToInvoice(false);
    setSelectedInvoiceId("");
    setSelectedLeaseId("");
  };

  const onSubmit = async (values: PenaltyFormValues) => {
    setServerError("");
    if (mode === "Complaint" && !selectedComplaintId && !preselectedComplaint) {
      setServerError("Please select a linked complaint or switch to Direct Penalty.");
      return;
    }
    if (!selectedParty) {
      setServerError("Please select a Tenant or Landlord recipient.");
      return;
    }

    const isTenantWithInvoice = selectedParty.role === "Tenant" && applyToInvoice;
    if (isTenantWithInvoice && penaltyType === "Deduction" && !selectedInvoiceId) {
      setServerError("Please select an existing tenant invoice to apply this deduction.");
      return;
    }

    if (isTenantWithInvoice && selectedInvoiceId) {
      if (!selectedInvoice || selectedInvoice.status === "Paid" || selectedInvoice.balanceDue <= 0) {
        setServerError(
          "Cannot adjust a fully paid invoice. Apply discounts to an upcoming unpaid invoice or issue a separate Penalty Adjustment invoice instead."
        );
        return;
      }
      if (penaltyType === "Deduction" && values.amount > selectedInvoice.balanceDue) {
        setServerError(
          `Cannot deduct more than the remaining unpaid balance (${selectedInvoice.balanceDue.toLocaleString()} EGP). Apply any extra discount to an upcoming unpaid invoice instead.`
        );
        return;
      }
    }

    try {
      await governanceApi.createPenalty({
        complaintId:
          isLockedToComplaint && preselectedComplaint
            ? preselectedComplaint.complaintId
            : mode === "Complaint" && selectedComplaintId
              ? Number(selectedComplaintId)
              : null,
        recipientUserId: selectedParty.userId,
        type: penaltyType,
        amount: values.amount,
        reason: values.reason.trim(),
        applyToInvoice: isTenantWithInvoice,
        invoiceId: isTenantWithInvoice && selectedInvoiceId ? Number(selectedInvoiceId) : null,
        leaseId:
          isTenantWithInvoice && !selectedInvoiceId && penaltyType === "Addition" && resolvedLeaseId
            ? Number(resolvedLeaseId)
            : null,
        dueDays:
          isTenantWithInvoice && !selectedInvoiceId && penaltyType === "Addition"
            ? values.dueDays
            : 7,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.governance.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.billing.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all }),
      ]);
      toast.success(`${penaltyType} penalty issued to ${selectedParty.fullName}.`);
      onCreated();
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to issue penalty."));
    }
  };

  if (!isLockedToComplaint && optionsQuery.isPending) {
    return (
      <FormSkeleton fields={4} twoColumn={false} label="Loading recipients and complaints..." />
    );
  }

  if (!isLockedToComplaint && optionsQuery.isError) {
    return <ErrorState error={optionsQuery.error} onRetry={() => void optionsQuery.refetch()} />;
  }

  const maxAmount =
    selectedParty?.role === "Tenant" &&
    applyToInvoice &&
    penaltyType === "Deduction" &&
    selectedInvoice
      ? Math.min(selectedInvoice.balanceDue, MAX_NUMERIC_VALUE)
      : MAX_NUMERIC_VALUE;

  return (
    <>
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="form" noValidate>
        <PenaltyTargetSection
          preselectedComplaint={preselectedComplaint}
          lockedAccused={lockedAccused}
          mode={mode}
          onModeChange={handleModeChange}
          selectedComplaintId={selectedComplaintId}
          onComplaintChange={handleComplaintChange}
          complaints={complaints}
          recipientFilter={recipientFilter}
          onRecipientFilterChange={setRecipientFilter}
          filteredUsers={filteredUsers}
          recipientUserId={recipientUserId}
          onRecipientChange={handleRecipientChange}
        />

        <div className="role-toggle">
          <button
            type="button"
            className={`role-option ${penaltyType === "Addition" ? "active" : ""}`}
            onClick={() => setPenaltyType("Addition")}
          >
            Addition (Fine / Charge)
          </button>
          <button
            type="button"
            className={`role-option ${penaltyType === "Deduction" ? "active" : ""}`}
            onClick={() => setPenaltyType("Deduction")}
          >
            Deduction (Credit / Reduction)
          </button>
        </div>

        <label htmlFor="penalty-amount">
          Amount (EGP) *
          <input
            id="penalty-amount"
            type="number"
            min={0.01}
            max={maxAmount}
            step="0.01"
            placeholder="Enter amount (0.01 – 1,000,000)"
            onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
            aria-invalid={Boolean(errors.amount || deductionExceedsBalance)}
            {...register("amount")}
          />
          {selectedParty?.role === "Tenant" &&
            applyToInvoice &&
            penaltyType === "Deduction" &&
            selectedInvoice && (
              <span className="field-hint">
                Max deductible for selected invoice: {selectedInvoice.balanceDue.toLocaleString()}{" "}
                EGP
              </span>
            )}
          {errors.amount && (
            <span className="field-error" role="alert">
              {errors.amount.message}
            </span>
          )}
          {!errors.amount && deductionExceedsBalance && selectedInvoice && (
            <span className="field-error" role="alert">
              Cannot deduct more than the remaining unpaid balance (
              {selectedInvoice.balanceDue.toLocaleString()} EGP).
            </span>
          )}
        </label>

        {selectedParty?.role === "Landlord" && (
          <div className="alert alert-warning" style={{ marginBottom: 0 }}>
            <strong>Strict Accounting Separation:</strong> Landlord Addition penalties are
            automatically recorded as <strong>Landlord Expenses</strong> — never Invoices.
          </div>
        )}

        {selectedParty?.role === "Tenant" && (
          <div
            style={{
              padding: "0.85rem",
              borderRadius: "8px",
              border: "1px solid var(--border-default)",
              background: "var(--bg-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
            }}
          >
            <label className="checkbox-item" style={{ fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={applyToInvoice}
                onChange={(e) => {
                  setApplyToInvoice(e.target.checked);
                  if (!e.target.checked) {
                    setSelectedInvoiceId("");
                  }
                }}
              />
              <span>Apply / Convert Penalty to Tenant Invoice?</span>
            </label>

            {!applyToInvoice ? (
              <span className="field-hint">
                Off: Records this penalty in the Penalty ledger only without modifying or creating
                any Tenant Invoice.
              </span>
            ) : tenantTargetsQuery.isPending ? (
              <Skeleton width="70%" height={20} />
            ) : (
              <>
                <label htmlFor="penalty-tenant-invoice">
                  {penaltyType === "Deduction"
                    ? "Select Existing Unpaid / Partially Paid Invoice to Decrease *"
                    : "Apply to Existing Unpaid Invoice (or Create New Penalty Invoice)"}
                  <select
                    id="penalty-tenant-invoice"
                    required={penaltyType === "Deduction"}
                    value={selectedInvoiceId}
                    onChange={(e) => setSelectedInvoiceId(e.target.value)}
                  >
                    <option value="">
                      {penaltyType === "Addition"
                        ? "Create new Penalty Adjustment invoice"
                        : adjustableInvoices.length > 0
                          ? "Select an invoice to decrease..."
                          : "No unpaid invoices available"}
                    </option>
                    {adjustableInvoices.map((inv) => (
                      <option key={inv.invoiceId} value={inv.invoiceId}>
                        {inv.propertyAddress} — {inv.type} [{inv.status}] · Amount:{" "}
                        {inv.amountToPay.toLocaleString()} EGP (Balance:{" "}
                        {inv.balanceDue.toLocaleString()} EGP)
                      </option>
                    ))}
                  </select>
                  <span className="field-hint">
                    Fully paid invoices are excluded and cannot be adjusted.
                  </span>
                </label>

                {penaltyType === "Addition" && !selectedInvoiceId && (
                  <div className="form-row">
                    <label htmlFor="penalty-tenant-lease">
                      Lease for New Penalty Invoice
                      <select
                        id="penalty-tenant-lease"
                        value={resolvedLeaseId}
                        onChange={(e) => setSelectedLeaseId(e.target.value)}
                      >
                        {(tenantTargets?.leases ?? []).length === 0 ? (
                          <option value="">No leases found for this tenant</option>
                        ) : (
                          (tenantTargets?.leases ?? []).map((l) => (
                            <option key={l.leaseId} value={l.leaseId}>
                              {l.propertyAddress} ({l.district}) [{l.status}]
                            </option>
                          ))
                        )}
                      </select>
                    </label>
                    <label htmlFor="penalty-due-days">
                      Payment Due In (Days)
                      <input
                        id="penalty-due-days"
                        type="number"
                        min={0}
                        max={365}
                        step="1"
                        onKeyDown={(e) => blockInvalidNumericKeys(e, false)}
                        aria-invalid={Boolean(errors.dueDays)}
                        {...register("dueDays")}
                      />
                      {errors.dueDays && (
                        <span className="field-error" role="alert">
                          {errors.dueDays.message}
                        </span>
                      )}
                    </label>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <label htmlFor="penalty-reason">
          Reason * (3–300 characters)
          <textarea
            id="penalty-reason"
            rows={3}
            maxLength={300}
            placeholder="Explain the policy breach or reason for this penalty..."
            aria-invalid={Boolean(errors.reason)}
            {...register("reason")}
          />
          {errors.reason && (
            <span className="field-error" role="alert">
              {errors.reason.message}
            </span>
          )}
        </label>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-outline"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={penaltyType === "Addition" ? "btn btn-danger" : "btn btn-primary"}
            disabled={isSubmitting || deductionExceedsBalance}
          >
            {isSubmitting && <InlineSpinner />}
            {isSubmitting ? "Issuing..." : `Issue ${penaltyType} Penalty`}
          </button>
        </div>
      </form>
    </>
  );
};

export const IssuePenaltyModal: React.FC<Props> = ({
  open,
  preselectedComplaint,
  preselectedRecipientUserId,
  onClose,
  onCreated,
}) => {
  const isLockedToComplaint = Boolean(preselectedComplaint);

  return (
    <BaseModal
      open={open}
      title={isLockedToComplaint ? "Impose Complaint Penalty" : "Issue Financial Penalty"}
      subtitle={
        isLockedToComplaint
          ? "Locked strictly to the party this complaint was filed against."
          : "Impose a Direct or Complaint-linked financial penalty on a Tenant or Landlord."
      }
      titleId="issue-penalty-title"
      size="lg"
      showCloseButton
      onClose={onClose}
    >
      {open && (
        <IssuePenaltyContent
          key={`${preselectedComplaint?.complaintId ?? "none"}-${preselectedRecipientUserId ?? "none"}`}
          preselectedComplaint={preselectedComplaint}
          preselectedRecipientUserId={preselectedRecipientUserId}
          onClose={onClose}
          onCreated={onCreated}
        />
      )}
    </BaseModal>
  );
};
