import React, { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { ErrorState } from "../../../../components/common/ErrorState";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { FormSkeleton, InlineSpinner, Skeleton } from "../../../../components/skeleton";
import { StatusBadge } from "../../../../components/StatusBadge";
import { MAX_NUMERIC_VALUE } from "../../../../constants/validation";
import {
  fetchComplaintParticipants,
  useAdminUsersPicker,
  useUserInvolvedComplaints,
} from "../../../../hooks/useAdminUsersPicker";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import {
  issuePenaltyFormSchema,
  validatePenaltySubmission,
} from "../../../../schemas/governanceSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { isUserCurrentlyBanned } from "../../../../utils/userStatus";
import { blockInvalidNumericKeys } from "../../../../utils/validation";
import { governanceApi } from "../../../../services/apis/shared/GovernanceAPIs";
import type {
  ComplaintItem,
  PenaltyInvoiceAction,
} from "../../../../types/dtos/GovernanceDtos";
import type { UserListItem } from "../../../../types/dtos/UserDtos";
import { PenaltyTargetSection, type LockedAccusedParty } from "./PenaltyTargetSection";

interface Props {
  open: boolean;
  preselectedComplaint?: ComplaintItem | null;
  lockedUser?: UserListItem | null;
  onClose: () => void;
  onCreated: () => void;
}

interface PenaltyFormValues {
  recipientUserId: string;
  complaintId?: string;
  reason: string;
}

function toLocalIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getMinLocalDateTimeStr(): string {
  const future = new Date(Date.now() + 2 * 60_000);
  const y = future.getFullYear();
  const m = String(future.getMonth() + 1).padStart(2, "0");
  const d = String(future.getDate()).padStart(2, "0");
  const hh = String(future.getHours()).padStart(2, "0");
  const mm = String(future.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function isFutureLocalDateTime(value: string): boolean {
  const parsedEnd = value.trim() ? new Date(value) : null;
  return Boolean(
    parsedEnd && !Number.isNaN(parsedEnd.getTime()) && parsedEnd.getTime() > Date.now()
  );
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
  lockedUser?: UserListItem | null;
  onClose: () => void;
  onCreated: () => void;
}> = ({ preselectedComplaint, lockedUser, onClose, onCreated }) => {
  const toast = useToast();
  const isLockedToComplaint = Boolean(preselectedComplaint);
  const isLockedToUser = Boolean(lockedUser && !preselectedComplaint);
  const todayIso = useMemo(() => toLocalIsoDate(0), []);
  const defaultDueDateIso = useMemo(() => toLocalIsoDate(7), []);

  const initialRecipient = preselectedComplaint
    ? String(resolveAccusedParty(preselectedComplaint).userId)
    : lockedUser
      ? String(lockedUser.userId)
      : "";

  const initialComplaintId = preselectedComplaint ? String(preselectedComplaint.complaintId) : "";

  const [recipientFilter, setRecipientFilter] = useState("");
  const [pinnedRecipient, setPinnedRecipient] = useState<UserListItem | null>(null);

  // Penalty scope (Complaint-linked only: With Financial Action vs Ban)
  const [penaltyScope, setPenaltyScope] = useState<"financial" | "ban">("financial");
  const [isPermanentBan, setIsPermanentBan] = useState(false);
  const [banEndAt, setBanEndAt] = useState("");

  // Complaint-linked Case 1 (target = Landlord): mutually exclusive financial action
  const [landlordFinancialChoice, setLandlordFinancialChoice] = useState<
    "DecreaseTenantInvoice" | "LandlordExpense"
  >("DecreaseTenantInvoice");

  // Shared single Amount + target invoice + due date
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [newInvoiceDueDate, setNewInvoiceDueDate] = useState(defaultDueDateIso);
  const [serverError, setServerError] = useState("");

  const usersPicker = useAdminUsersPicker(recipientFilter, !isLockedToComplaint && !isLockedToUser);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PenaltyFormValues>({
    resolver: zodResolver(issuePenaltyFormSchema),
    defaultValues: {
      recipientUserId: initialRecipient,
      complaintId: initialComplaintId,
      reason: "",
    },
  });

  useEffect(() => {
    reset({
      recipientUserId: initialRecipient,
      complaintId: initialComplaintId,
      reason: "",
    });
  }, [initialRecipient, initialComplaintId, reset]);

  const recipientUserId = useWatch({ control, name: "recipientUserId" }) ?? "";
  const selectedComplaintId = useWatch({ control, name: "complaintId" }) ?? "";

  const numericRecipientId =
    /^\d+$/.test(recipientUserId) && Number(recipientUserId) > 0 ? Number(recipientUserId) : null;

  const complaintsQuery = useUserInvolvedComplaints(numericRecipientId, !isLockedToComplaint);
  const { allComplaints, selectableComplaints, resolvedOnlyCount } = complaintsQuery;

  const users = useMemo(() => {
    if (isLockedToUser && lockedUser) {
      return [lockedUser];
    }
    const items = usersPicker.users;
    if (pinnedRecipient && !items.some((u) => u.userId === pinnedRecipient.userId)) {
      return [pinnedRecipient, ...items];
    }
    return items;
  }, [isLockedToUser, lockedUser, usersPicker.users, pinnedRecipient]);

  const activeComplaint = useMemo<ComplaintItem | null>(() => {
    if (preselectedComplaint) return preselectedComplaint;
    if (selectedComplaintId) {
      return selectableComplaints.find((c) => String(c.complaintId) === selectedComplaintId) ?? null;
    }
    return null;
  }, [preselectedComplaint, selectedComplaintId, selectableComplaints]);

  const lockedAccused = useMemo<LockedAccusedParty | null>(
    () => (preselectedComplaint ? resolveAccusedParty(preselectedComplaint) : null),
    [preselectedComplaint]
  );

  const selectedParty = useMemo<{
    userId: number;
    fullName: string;
    role: "Tenant" | "Landlord";
  } | null>(() => {
    if (isLockedToComplaint && lockedAccused) {
      return {
        userId: lockedAccused.userId,
        fullName: lockedAccused.fullName,
        role: lockedAccused.role,
      };
    }
    if (isLockedToUser && lockedUser) {
      if (lockedUser.role !== "Tenant" && lockedUser.role !== "Landlord") return null;
      return { userId: lockedUser.userId, fullName: lockedUser.fullName, role: lockedUser.role };
    }
    const found = users.find((u) => String(u.userId) === recipientUserId);
    if (!found || (found.role !== "Tenant" && found.role !== "Landlord")) return null;
    return { userId: found.userId, fullName: found.fullName, role: found.role };
  }, [isLockedToComplaint, lockedAccused, isLockedToUser, lockedUser, users, recipientUserId]);

  const filteredUsers = useMemo(
    () =>
      users.filter((u) =>
        matchesMultiToken(recipientFilter, [u.fullName, u.userName, u.email, u.role])
      ),
    [users, recipientFilter]
  );

  const isLandlordTarget = selectedParty?.role === "Landlord";
  const isTenantTarget = selectedParty?.role === "Tenant";

  // Resolve effective API action strictly by target user role
  const isBanScope = Boolean(activeComplaint && penaltyScope === "ban");

  const effectiveInvoiceAction: PenaltyInvoiceAction = useMemo(() => {
    if (penaltyScope !== "financial" || !activeComplaint || !selectedParty) return "None";
    if (selectedParty.role === "Landlord") return landlordFinancialChoice;
    return "AddTenantInvoice";
  }, [penaltyScope, activeComplaint, selectedParty, landlordFinancialChoice]);

  const complaintTenantId = activeComplaint && isLandlordTarget ? activeComplaint.tenantId : null;

  const tenantTargetsQuery = useQuery({
    queryKey: queryKeys.governance.tenantTargets(complaintTenantId ?? "none"),
    queryFn: ({ signal }) => governanceApi.getTenantPenaltyTargets(complaintTenantId!, signal),
    enabled: Boolean(
      complaintTenantId &&
        penaltyScope === "financial" &&
        effectiveInvoiceAction === "DecreaseTenantInvoice"
    ),
  });

  const accusedEligibilityQuery = useQuery({
    queryKey: [
      "governance",
      "penalty-modal-ban-eligibility",
      preselectedComplaint?.complaintId ?? "none",
      lockedAccused?.userId ?? "none",
    ],
    queryFn: ({ signal }) =>
      fetchComplaintParticipants(
        [lockedAccused!.userName || lockedAccused!.fullName],
        new Set([lockedAccused!.userId]),
        signal
      ),
    enabled: Boolean(isLockedToComplaint && lockedAccused && penaltyScope === "ban"),
  });

  const banTargetUser = useMemo<UserListItem | null>(() => {
    if (isLockedToComplaint) {
      return (
        (accusedEligibilityQuery.data ?? []).find((u) => u.userId === lockedAccused?.userId) ?? null
      );
    }
    if (isLockedToUser && lockedUser) {
      return lockedUser;
    }
    return users.find((u) => String(u.userId) === recipientUserId) ?? null;
  }, [
    isLockedToComplaint,
    accusedEligibilityQuery.data,
    lockedAccused,
    isLockedToUser,
    lockedUser,
    users,
    recipientUserId,
  ]);

  const banEligibilityLoading = Boolean(
    isBanScope && isLockedToComplaint && accusedEligibilityQuery.isPending
  );
  const banEligibilityError = Boolean(
    isBanScope && isLockedToComplaint && accusedEligibilityQuery.isError
  );
  const lacksPriorPenalty = Boolean(
    isBanScope && banTargetUser && banTargetUser.priorPenaltyCount < 1
  );
  const alreadyBanned = Boolean(
    isBanScope && banTargetUser && isUserCurrentlyBanned(banTargetUser)
  );

  const unpaidInvoices = useMemo(
    () =>
      (tenantTargetsQuery.data?.invoices ?? []).filter(
        (inv) => inv.status !== "Paid" && inv.status !== "Cancelled" && inv.balanceDue > 0
      ),
    [tenantTargetsQuery.data]
  );

  const selectedInvoice = useMemo(
    () => unpaidInvoices.find((inv) => String(inv.invoiceId) === selectedInvoiceId) ?? null,
    [unpaidInvoices, selectedInvoiceId]
  );

  const parsedAmount = amountInput.trim() === "" ? null : Number(amountInput);

  const amountExceedsBalance = Boolean(
    penaltyScope === "financial" &&
      effectiveInvoiceAction === "DecreaseTenantInvoice" &&
      selectedInvoice &&
      parsedAmount != null &&
      Number.isFinite(parsedAmount) &&
      parsedAmount > selectedInvoice.balanceDue
  );

  const dueDateInPast = Boolean(
    penaltyScope === "financial" &&
      effectiveInvoiceAction === "AddTenantInvoice" &&
      newInvoiceDueDate &&
      newInvoiceDueDate < todayIso
  );

  const resetFinancialState = () => {
    setPenaltyScope("financial");
    setIsPermanentBan(false);
    setBanEndAt("");
    setLandlordFinancialChoice("DecreaseTenantInvoice");
    setSelectedInvoiceId("");
    setAmountInput("");
    setNewInvoiceDueDate(defaultDueDateIso);
    setServerError("");
  };

  const handleComplaintChange = (cid: string) => {
    setValue("complaintId", cid);
    resetFinancialState();
  };

  const handleRecipientChange = (nextId: string) => {
    setValue("recipientUserId", nextId, { shouldValidate: true });
    setValue("complaintId", "");
    resetFinancialState();
    const match = users.find((u) => String(u.userId) === nextId) ?? null;
    if (match) {
      setPinnedRecipient(match);
    }
  };

  const onSubmit = async (values: PenaltyFormValues) => {
    setServerError("");
    const parsedRecipientId = Number(values.recipientUserId);
    if (!Number.isInteger(parsedRecipientId) || parsedRecipientId <= 0 || !selectedParty) {
      setServerError("Please select a Tenant or Landlord recipient.");
      return;
    }

    let resolvedComplaintId: number | null = null;
    if (isLockedToComplaint && preselectedComplaint) {
      resolvedComplaintId = preselectedComplaint.complaintId;
    } else if (values.complaintId) {
      const parsedComplaintId = Number(values.complaintId);
      const validForUser = selectableComplaints.some((c) => c.complaintId === parsedComplaintId);
      if (!validForUser) {
        setServerError("The selected complaint is not associated with the target user.");
        return;
      }
      resolvedComplaintId = parsedComplaintId;
    }

    if (isBanScope) {
      if (lacksPriorPenalty) {
        setServerError(
          "Requires at least 1 prior non-ban penalty before banning — issue a financial penalty first."
        );
        return;
      }
      if (alreadyBanned) {
        setServerError("This user already has an active ban.");
        return;
      }
      if (!isPermanentBan && !isFutureLocalDateTime(banEndAt)) {
        setServerError("Temporary ban expiration must be a valid future date and time.");
        return;
      }

      try {
        await governanceApi.issueBan({
          userId: parsedRecipientId,
          isPermanentBan,
          banEndAt: isPermanentBan ? null : new Date(banEndAt).toISOString(),
          reason: values.reason.trim(),
          complaintId: resolvedComplaintId,
        });
        await queryClient.invalidateQueries({
          predicate: (q) => q.queryKey.includes("governance") || q.queryKey.includes("users"),
        });
        toast.success(`Ban applied to ${selectedParty.fullName}.`);
        onCreated();
        onClose();
      } catch (err) {
        setServerError(getErrorMessage(err, "Failed to issue ban."));
      }
      return;
    }

    const submittedAmount = parsedAmount;
    const isComplaintLinked = Boolean(activeComplaint);

    const validationError = validatePenaltySubmission({
      isComplaintLinked,
      complaintFiledBy: activeComplaint?.filedBy ?? null,
      targetRole: selectedParty.role,
      hasFinancialAction: true,
      invoiceAction: effectiveInvoiceAction,
      amount: submittedAmount,
      targetInvoiceId: selectedInvoiceId ? Number(selectedInvoiceId) : null,
      selectedInvoiceBalanceDue: selectedInvoice?.balanceDue ?? null,
      newInvoiceDueDate:
        effectiveInvoiceAction === "AddTenantInvoice" ? newInvoiceDueDate : null,
      todayIso,
    });

    if (validationError) {
      setServerError(validationError);
      return;
    }

    const resolvedType: "Addition" | "Deduction" = !isComplaintLinked
      ? "Addition"
      : effectiveInvoiceAction === "DecreaseTenantInvoice"
        ? "Deduction"
        : "Addition";

    try {
      await governanceApi.createPenalty({
        complaintId: resolvedComplaintId,
        recipientUserId: parsedRecipientId,
        type: resolvedType,
        amount: submittedAmount!,
        reason: values.reason.trim(),
        invoiceAction: effectiveInvoiceAction,
        targetInvoiceId:
          effectiveInvoiceAction === "DecreaseTenantInvoice" && selectedInvoiceId
            ? Number(selectedInvoiceId)
            : null,
        newInvoiceDueDate:
          effectiveInvoiceAction === "AddTenantInvoice" && newInvoiceDueDate
            ? newInvoiceDueDate
            : null,
      });

      await queryClient.invalidateQueries({
        predicate: (q) =>
          q.queryKey.includes("governance") ||
          q.queryKey.includes("users") ||
          q.queryKey.includes("billing") ||
          q.queryKey.includes("expenses"),
      });

      const formattedAmount = (submittedAmount ?? 0).toLocaleString();
      const successMessage = !isComplaintLinked
        ? `Penalty (${formattedAmount} EGP) issued to ${selectedParty.fullName}.`
        : effectiveInvoiceAction === "DecreaseTenantInvoice"
          ? `Penalty issued to ${selectedParty.fullName} and tenant invoice decreased by ${formattedAmount} EGP.`
          : effectiveInvoiceAction === "LandlordExpense"
            ? `Penalty issued to ${selectedParty.fullName} and ${formattedAmount} EGP logged under Landlord Expenses (Other).`
            : `Penalty issued to ${selectedParty.fullName} and new ${formattedAmount} EGP invoice added.`;

      toast.success(successMessage);
      onCreated();
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to issue penalty."));
    }
  };

  const initialPending =
    !isLockedToComplaint && !isLockedToUser && usersPicker.isPending && users.length === 0;

  const initialError =
    !isLockedToComplaint && !isLockedToUser && usersPicker.isError && users.length === 0
      ? usersPicker.error
      : null;

  if (initialPending) {
    return <FormSkeleton fields={4} twoColumn={false} label="Loading eligible recipients..." />;
  }

  if (initialError) {
    return <ErrorState error={initialError} onRetry={() => usersPicker.refetch()} />;
  }

  const complaintsLoading =
    !isLockedToComplaint &&
    Boolean(numericRecipientId) &&
    (complaintsQuery.isPending || (complaintsQuery.isFetching && allComplaints.length === 0));

  const maxAmount =
    penaltyScope === "financial" &&
    effectiveInvoiceAction === "DecreaseTenantInvoice" &&
    selectedInvoice
      ? Math.min(selectedInvoice.balanceDue, MAX_NUMERIC_VALUE)
      : MAX_NUMERIC_VALUE;

  const submitLabel = !activeComplaint
    ? "Issue Penalty"
    : isBanScope
      ? isPermanentBan
        ? "Confirm Permanent Ban"
        : "Confirm Temporary Ban"
      : effectiveInvoiceAction === "DecreaseTenantInvoice"
        ? "Issue Penalty & Decrease Invoice"
        : effectiveInvoiceAction === "LandlordExpense"
          ? "Issue Penalty & Charge Landlord"
          : "Issue Penalty & Add Invoice";

  const disableSubmit = isBanScope
    ? isSubmitting ||
      !selectedParty ||
      banEligibilityLoading ||
      banEligibilityError ||
      lacksPriorPenalty ||
      alreadyBanned
    : isSubmitting ||
      !selectedParty ||
      amountExceedsBalance ||
      dueDateInPast ||
      (Boolean(activeComplaint) &&
        effectiveInvoiceAction === "DecreaseTenantInvoice" &&
        !tenantTargetsQuery.isPending &&
        unpaidInvoices.length === 0);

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
          lockedUser={isLockedToUser ? lockedUser : null}
          lockedAccused={lockedAccused}
          selectedComplaintId={selectedComplaintId}
          onComplaintChange={handleComplaintChange}
          activeComplaint={activeComplaint}
          allComplaints={allComplaints}
          selectableComplaints={selectableComplaints}
          resolvedOnlyCount={resolvedOnlyCount}
          complaintsLoading={complaintsLoading}
          complaintsError={complaintsQuery.error}
          isComplaintsError={complaintsQuery.isError}
          onRetryComplaints={() => void complaintsQuery.refetch()}
          recipientFilter={recipientFilter}
          onRecipientFilterChange={setRecipientFilter}
          filteredUsers={filteredUsers}
          recipientUserId={recipientUserId}
          onRecipientChange={handleRecipientChange}
          recipientError={errors.recipientUserId?.message}
          hasMoreUsers={!isLockedToComplaint && !isLockedToUser && usersPicker.hasMore}
          isLoadingMoreUsers={usersPicker.isLoadingMore}
          isSearchingUsers={!isLockedToComplaint && !isLockedToUser && usersPicker.isFetching}
          onLoadMoreUsers={usersPicker.loadMore}
        />

        {/* Complaint-linked Penalty Scope: With Financial Action vs. Ban */}
        {activeComplaint && selectedParty && (
          <div>
            <span style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>
              Penalty Scope *
            </span>
            <div className="role-toggle" data-testid="penalty-scope-toggle">
              <button
                type="button"
                className={`role-option ${penaltyScope === "financial" ? "active" : ""}`}
                onClick={() => {
                  setPenaltyScope("financial");
                  setServerError("");
                }}
              >
                Penalty with Financial Action
              </button>
              <button
                type="button"
                className={`role-option ${penaltyScope === "ban" ? "active" : ""}`}
                onClick={() => {
                  setPenaltyScope("ban");
                  setSelectedInvoiceId("");
                  setServerError("");
                }}
              >
                Ban
              </button>
            </div>
          </div>
        )}

        {/* Complaint-linked Ban Action */}
        {isBanScope && selectedParty && (
          <div
            data-testid="complaint-ban-panel"
            style={{
              padding: "0.9rem",
              borderRadius: "8px",
              border: "1px solid var(--border-default)",
              background: "var(--bg-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
            }}
          >
            {banEligibilityLoading ? (
              <Skeleton width="100%" height={68} />
            ) : banEligibilityError ? (
              <ErrorState
                error={accusedEligibilityQuery.error}
                fallbackMessage="Failed to verify ban eligibility."
                onRetry={() => void accusedEligibilityQuery.refetch()}
              />
            ) : (
              <>
                {lacksPriorPenalty && (
                  <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                    <strong>Ban Prerequisite Not Met:</strong>{" "}
                    <strong>{selectedParty.fullName}</strong> has <strong>0</strong> prior non-ban
                    penalties. Requires at least 1 prior non-ban penalty before banning — issue a
                    financial penalty first.
                  </div>
                )}

                {alreadyBanned && (
                  <div className="alert alert-error" style={{ marginBottom: 0 }}>
                    <strong>{selectedParty.fullName}</strong> already has an active ban.
                  </div>
                )}

                <div className="role-toggle">
                  <button
                    type="button"
                    className={`role-option ${!isPermanentBan ? "active" : ""}`}
                    onClick={() => {
                      setIsPermanentBan(false);
                      setServerError("");
                    }}
                  >
                    Temporary Ban (Auto-Expires)
                  </button>
                  <button
                    type="button"
                    className={`role-option ${isPermanentBan ? "active" : ""}`}
                    onClick={() => {
                      setIsPermanentBan(true);
                      setBanEndAt("");
                      setServerError("");
                    }}
                  >
                    Permanent Ban
                  </button>
                </div>

                {!isPermanentBan ? (
                  <label htmlFor="penalty-ban-end-at">
                    Ban Expires At (Local Date & Time) *
                    <input
                      id="penalty-ban-end-at"
                      type="datetime-local"
                      min={getMinLocalDateTimeStr()}
                      value={banEndAt}
                      onChange={(e) => {
                        setBanEndAt(e.target.value);
                        setServerError("");
                      }}
                    />
                    <span className="field-hint">
                      The account will be automatically restored once this time arrives.
                    </span>
                  </label>
                ) : (
                  <div className="alert alert-error" style={{ marginBottom: 0 }}>
                    <strong>Permanent Ban Selected:</strong> This user will remain blocked
                    indefinitely until an Administrator manually lifts the ban.
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Option B: Complaint-Linked Financial Action — Target = Landlord */}
        {penaltyScope === "financial" && activeComplaint && isLandlordTarget && (
          <div
            data-testid="complaint-landlord-financial-panel"
            style={{
              padding: "0.9rem",
              borderRadius: "8px",
              border: "1px solid var(--border-default)",
              background: "var(--bg-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
            }}
          >
            <div>
              <span style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>
                Financial Action * (Penalizing Landlord)
              </span>
              <div className="role-toggle">
                <button
                  type="button"
                  className={`role-option ${
                    landlordFinancialChoice === "DecreaseTenantInvoice" ? "active" : ""
                  }`}
                  onClick={() => {
                    setLandlordFinancialChoice("DecreaseTenantInvoice");
                    setAmountInput("");
                    setServerError("");
                  }}
                >
                  Decrease Tenant Invoice
                </button>
                <button
                  type="button"
                  className={`role-option ${
                    landlordFinancialChoice === "LandlordExpense" ? "active" : ""
                  }`}
                  onClick={() => {
                    setLandlordFinancialChoice("LandlordExpense");
                    setSelectedInvoiceId("");
                    setAmountInput("");
                    setServerError("");
                  }}
                >
                  Add Charge on Landlord (Expenses — Other)
                </button>
              </div>
            </div>

            {landlordFinancialChoice === "DecreaseTenantInvoice" ? (
              <>
                <div>
                  <span style={{ display: "block", marginBottom: "0.35rem", fontWeight: 600 }}>
                    Select Unpaid Invoice for {activeComplaint.tenantName} *
                  </span>
                  {tenantTargetsQuery.isPending ? (
                    <Skeleton width="100%" height={72} />
                  ) : tenantTargetsQuery.isError ? (
                    <ErrorState
                      error={tenantTargetsQuery.error}
                      fallbackMessage="Failed to load tenant's unpaid invoices."
                      onRetry={() => void tenantTargetsQuery.refetch()}
                    />
                  ) : unpaidInvoices.length === 0 ? (
                    <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                      <strong>{activeComplaint.tenantName}</strong> has no unpaid or partially paid
                      invoices available to decrease. Switch to{" "}
                      <strong>Add Charge on Landlord</strong> or <strong>Ban</strong>.
                    </div>
                  ) : (
                    <div
                      data-testid="tenant-unpaid-invoice-list"
                      role="radiogroup"
                      aria-label="Tenant unpaid invoices"
                      style={{
                        maxHeight: "220px",
                        overflowY: "auto",
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.5rem",
                        paddingRight: "0.2rem",
                      }}
                    >
                      {unpaidInvoices.map((inv) => {
                        const isSelected = String(inv.invoiceId) === selectedInvoiceId;
                        return (
                          <button
                            key={inv.invoiceId}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => {
                              setSelectedInvoiceId(String(inv.invoiceId));
                              setServerError("");
                            }}
                            style={{
                              textAlign: "left",
                              width: "100%",
                              padding: "0.7rem 0.85rem",
                              borderRadius: "8px",
                              border: isSelected
                                ? "2px solid var(--primary, #2563eb)"
                                : "1px solid var(--border-default)",
                              background: isSelected
                                ? "var(--bg-surface, var(--card-bg))"
                                : "var(--card-bg, transparent)",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              gap: "0.25rem",
                              color: "inherit",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: "0.5rem",
                                flexWrap: "wrap",
                              }}
                            >
                              <strong>
                                {isSelected ? "✓ " : ""}Invoice #{inv.invoiceId} · {inv.type}
                              </strong>
                              <StatusBadge status={inv.status} />
                            </div>
                            <div className="field-hint">
                              {inv.propertyAddress} ({inv.district}) · Issued {inv.issueDate} · Due{" "}
                              {inv.dueDate}
                            </div>
                            <div style={{ fontSize: "0.88rem" }}>
                              Total: <strong>{inv.amountToPay.toLocaleString()} EGP</strong> ·
                              Remaining Balance:{" "}
                              <strong>{inv.balanceDue.toLocaleString()} EGP</strong>
                              {inv.paidAmount > 0
                                ? ` (Paid: ${inv.paidAmount.toLocaleString()} EGP)`
                                : ""}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {unpaidInvoices.length > 0 && (
                  <label htmlFor="penalty-unified-amount">
                    Decrease Amount (EGP) *
                    <input
                      id="penalty-unified-amount"
                      type="number"
                      min={0.01}
                      max={maxAmount}
                      step="0.01"
                      placeholder={
                        selectedInvoice
                          ? `Enter amount (0.01 – ${selectedInvoice.balanceDue.toLocaleString()} EGP)`
                          : "Select an invoice above, then enter amount..."
                      }
                      value={amountInput}
                      onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        setServerError("");
                      }}
                      aria-invalid={amountExceedsBalance}
                    />
                    {selectedInvoice && (
                      <span className="field-hint">
                        Max deductible for Invoice #{selectedInvoice.invoiceId}:{" "}
                        <strong>{selectedInvoice.balanceDue.toLocaleString()} EGP</strong> · Does
                        not create a Landlord Expense.
                      </span>
                    )}
                    {amountExceedsBalance && selectedInvoice && (
                      <span className="field-error" role="alert">
                        Cannot decrease more than the remaining unpaid balance (
                        {selectedInvoice.balanceDue.toLocaleString()} EGP).
                      </span>
                    )}
                  </label>
                )}
              </>
            ) : (
              <>
                <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                  <strong>Not an Invoice:</strong> This charge is recorded as an amount owed by{" "}
                  <strong>{activeComplaint.landlordName}</strong> under{" "}
                  <strong>Landlord Expenses (Other)</strong> as a read-only system record.
                </div>

                <label htmlFor="penalty-unified-amount">
                  Amount (EGP) *
                  <input
                    id="penalty-unified-amount"
                    type="number"
                    min={0.01}
                    max={MAX_NUMERIC_VALUE}
                    step="0.01"
                    placeholder="Enter charge amount (0.01 – 1,000,000)"
                    value={amountInput}
                    onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setServerError("");
                    }}
                  />
                </label>
              </>
            )}
          </div>
        )}

        {/* Option B: Complaint-Linked Financial Action — Target = Tenant */}
        {penaltyScope === "financial" && activeComplaint && isTenantTarget && (
          <div
            data-testid="complaint-tenant-financial-panel"
            style={{
              padding: "0.9rem",
              borderRadius: "8px",
              border: "1px solid var(--border-default)",
              background: "var(--bg-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
            }}
          >
            <div
              data-testid="locked-tenant-financial-action"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.5rem",
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong>Addition — Add New Invoice to Tenant</strong>
                <div className="field-hint" style={{ marginTop: "0.15rem" }}>
                  Auto-locked: creates a new Unpaid <strong>Penalty Adjustment</strong> invoice for{" "}
                  <strong>{activeComplaint.tenantName}</strong> on{" "}
                  <strong>{activeComplaint.propertyAddress}</strong>.
                </div>
              </div>
              <StatusBadge status="Addition" />
            </div>

            <div className="form-row">
              <label htmlFor="penalty-unified-amount">
                Amount (EGP) *
                <input
                  id="penalty-unified-amount"
                  type="number"
                  min={0.01}
                  max={MAX_NUMERIC_VALUE}
                  step="0.01"
                  placeholder="Enter amount (0.01 – 1,000,000)"
                  value={amountInput}
                  onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setServerError("");
                  }}
                />
                <span className="field-hint">
                  Used for both the Penalty record and the newly created Invoice.
                </span>
              </label>

              <label htmlFor="penalty-new-invoice-due-date">
                Due Date *
                <input
                  id="penalty-new-invoice-due-date"
                  type="date"
                  min={todayIso}
                  value={newInvoiceDueDate}
                  onChange={(e) => {
                    setNewInvoiceDueDate(e.target.value);
                    setServerError("");
                  }}
                  aria-invalid={dueDateInPast}
                />
                {dueDateInPast && (
                  <span className="field-error" role="alert">
                    Due date cannot be earlier than today.
                  </span>
                )}
              </label>
            </div>
          </div>
        )}

        {/* Direct Penalty Controls (No linked complaint — always requires positive amount) */}
        {!activeComplaint && selectedParty && (
          <div
            data-testid="direct-financial-panel"
            style={{
              padding: "0.9rem",
              borderRadius: "8px",
              border: "1px solid var(--border-default)",
              background: "var(--bg-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
            }}
          >
            <label htmlFor="penalty-unified-amount">
              Amount (EGP) *
              <input
                id="penalty-unified-amount"
                type="number"
                min={0.01}
                max={MAX_NUMERIC_VALUE}
                step="0.01"
                required
                placeholder="Enter amount (0.01 – 1,000,000)"
                value={amountInput}
                onKeyDown={(e) => blockInvalidNumericKeys(e, true)}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setServerError("");
                }}
              />
              <span className="field-hint">
                Allowed amount range: 0.01 – {MAX_NUMERIC_VALUE.toLocaleString()} EGP.
              </span>
            </label>
          </div>
        )}

        {/* Shared Description / Reason */}
        <label htmlFor="penalty-reason">
          Description / Reason * (3–300 characters)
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
            className={
              isBanScope || !activeComplaint || effectiveInvoiceAction !== "DecreaseTenantInvoice"
                ? "btn btn-danger"
                : "btn btn-primary"
            }
            disabled={disableSubmit}
          >
            {isSubmitting && <InlineSpinner />}
            {isSubmitting ? (isBanScope ? "Banning..." : "Issuing...") : submitLabel}
          </button>
        </div>
      </form>
    </>
  );
};

export const IssuePenaltyModal: React.FC<Props> = ({
  open,
  preselectedComplaint,
  lockedUser,
  onClose,
  onCreated,
}) => {
  const isLockedToComplaint = Boolean(preselectedComplaint);
  const isLockedToUser = Boolean(lockedUser && !preselectedComplaint);

  return (
    <BaseModal
      open={open}
      title={
        isLockedToComplaint
          ? "Impose Complaint Penalty"
          : isLockedToUser
            ? `Issue Penalty — ${lockedUser?.fullName ?? ""}`
            : "Issue Penalty"
      }
      subtitle={
        isLockedToComplaint
          ? "Locked strictly to the party this complaint was filed against."
          : isLockedToUser
            ? "Target user is locked to the selected account. Optional complaint links are filtered strictly to this user."
            : "Issue a Direct or Complaint-linked financial penalty."
      }
      titleId="issue-penalty-title"
      size="lg"
      showCloseButton
      onClose={onClose}
    >
      {open && (
        <IssuePenaltyContent
          key={`${preselectedComplaint?.complaintId ?? "none"}-${lockedUser?.userId ?? "none"}`}
          preselectedComplaint={preselectedComplaint}
          lockedUser={lockedUser}
          onClose={onClose}
          onCreated={onCreated}
        />
      )}
    </BaseModal>
  );
};
