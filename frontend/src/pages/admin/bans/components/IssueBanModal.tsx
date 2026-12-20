import React, { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { ErrorState } from "../../../../components/common/ErrorState";
import { BaseModal } from "../../../../components/modal/BaseModal";
import { FormSkeleton, InlineSpinner } from "../../../../components/skeleton";
import {
  fetchComplaintParticipants,
  formatComplaintOptionLabel,
  useAdminUsersPicker,
  useUserInvolvedComplaints,
} from "../../../../hooks/useAdminUsersPicker";
import { useToast } from "../../../../hooks/useToast";
import { queryClient } from "../../../../hooks/queryClient";
import { queryKeys } from "../../../../hooks/queryKeys";
import { issueBanFormSchema } from "../../../../schemas/governanceSchemas";
import { getErrorMessage } from "../../../../utils/ErrorHandling";
import { isUserCurrentlyBanned } from "../../../../utils/userStatus";
import { governanceApi } from "../../../../services/apis/shared/GovernanceAPIs";
import type { ComplaintItem } from "../../../../types/dtos/GovernanceDtos";
import type { UserListItem } from "../../../../types/dtos/UserDtos";
import { BanTargetSelector, type LockedBanParty } from "./BanTargetSelector";
import styles from "./IssueBanModal.module.css";

interface Props {
  open: boolean;
  lockedUser?: UserListItem | null;
  preselectedComplaint?: ComplaintItem | null;
  onClose: () => void;
  onBanned: () => void;
}

interface IssueBanFormValues {
  userId: string;
  isPermanentBan: boolean;
  banEndAt?: string;
  complaintId?: string;
  reason: string;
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

function matchesMultiToken(query: string, fields: Array<string | null | undefined>): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = fields.filter(Boolean).join(" ").toLowerCase();
  return tokens.every((t) => haystack.includes(t));
}

const IssueBanContent: React.FC<{
  lockedUser?: UserListItem | null;
  preselectedComplaint?: ComplaintItem | null;
  onClose: () => void;
  onBanned: () => void;
}> = ({ lockedUser, preselectedComplaint, onClose, onBanned }) => {
  const toast = useToast();
  const isLockedToComplaint = Boolean(preselectedComplaint);
  const isLockedToUser = Boolean(lockedUser && !preselectedComplaint);

  const initialUserId = preselectedComplaint
    ? String(
        preselectedComplaint.filedBy === "Tenant"
          ? preselectedComplaint.landlordId
          : preselectedComplaint.tenantId
      )
    : lockedUser
      ? String(lockedUser.userId)
      : "";

  const initialComplaintId = preselectedComplaint ? String(preselectedComplaint.complaintId) : "";

  const [userFilter, setUserFilter] = useState("");
  const [pinnedUser, setPinnedUser] = useState<UserListItem | null>(null);
  const [serverError, setServerError] = useState("");

  const usersPicker = useAdminUsersPicker(userFilter, !isLockedToComplaint && !isLockedToUser);

  const lockedParticipantsQuery = useQuery({
    queryKey: ["governance", "ban-modal-locked", preselectedComplaint?.complaintId ?? "none"],
    queryFn: ({ signal }) => {
      const allowedIds = new Set([preselectedComplaint!.tenantId, preselectedComplaint!.landlordId]);
      return fetchComplaintParticipants(
        [preselectedComplaint!.againstName, preselectedComplaint!.filedByName],
        allowedIds,
        signal
      );
    },
    enabled: isLockedToComplaint,
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IssueBanFormValues>({
    resolver: zodResolver(issueBanFormSchema),
    defaultValues: {
      userId: initialUserId,
      isPermanentBan: false,
      banEndAt: "",
      complaintId: initialComplaintId,
      reason: "",
    },
  });

  useEffect(() => {
    reset({
      userId: initialUserId,
      isPermanentBan: false,
      banEndAt: "",
      complaintId: initialComplaintId,
      reason: "",
    });
  }, [initialUserId, initialComplaintId, reset]);

  const selectedUserId = useWatch({ control, name: "userId" }) ?? "";
  const isPermanentBan = useWatch({ control, name: "isPermanentBan" });

  const numericSelectedUserId =
    /^\d+$/.test(selectedUserId) && Number(selectedUserId) > 0 ? Number(selectedUserId) : null;

  const complaintsQuery = useUserInvolvedComplaints(numericSelectedUserId, !isLockedToComplaint);
  const { allComplaints, selectableComplaints, resolvedOnlyCount } = complaintsQuery;

  const users = useMemo(() => {
    if (isLockedToComplaint) {
      return lockedParticipantsQuery.data ?? [];
    }
    if (isLockedToUser && lockedUser) {
      return [lockedUser];
    }
    const items = usersPicker.users;
    if (pinnedUser && !items.some((u) => u.userId === pinnedUser.userId)) {
      return [pinnedUser, ...items];
    }
    return items;
  }, [isLockedToComplaint, lockedParticipantsQuery.data, isLockedToUser, lockedUser, usersPicker.users, pinnedUser]);

  const lockedParties = useMemo<LockedBanParty[]>(() => {
    if (!preselectedComplaint) return [];
    const complainantIsTenant = preselectedComplaint.filedBy === "Tenant";
    const accusedId = complainantIsTenant
      ? preselectedComplaint.landlordId
      : preselectedComplaint.tenantId;
    const complainantId = complainantIsTenant
      ? preselectedComplaint.tenantId
      : preselectedComplaint.landlordId;

    const findOrFallback = (
      id: number,
      fullName: string,
      role: "Tenant" | "Landlord",
      tag: "Against (Accused)" | "Complainant"
    ): LockedBanParty => {
      const match = users.find((u) => u.userId === id);
      return {
        userId: id,
        fullName: match?.fullName ?? fullName,
        role,
        tag,
        priorPenaltyCount: match?.priorPenaltyCount ?? 0,
        isBanned: match ? isUserCurrentlyBanned(match) : false,
      };
    };

    return [
      findOrFallback(
        accusedId,
        preselectedComplaint.againstName,
        preselectedComplaint.againstRole,
        "Against (Accused)"
      ),
      findOrFallback(
        complainantId,
        preselectedComplaint.filedByName,
        preselectedComplaint.filedBy,
        "Complainant"
      ),
    ];
  }, [preselectedComplaint, users]);

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => matchesMultiToken(userFilter, [u.fullName, u.userName, u.email, u.role])),
    [users, userFilter]
  );

  const selectedUser = useMemo(() => {
    if (isLockedToComplaint) {
      return lockedParties.find((p) => String(p.userId) === selectedUserId) ?? null;
    }
    if (isLockedToUser && lockedUser) {
      return {
        userId: lockedUser.userId,
        fullName: lockedUser.fullName,
        role: lockedUser.role,
        priorPenaltyCount: lockedUser.priorPenaltyCount,
        isBanned: isUserCurrentlyBanned(lockedUser),
      };
    }
    const found = users.find((u) => String(u.userId) === selectedUserId);
    return found
      ? {
          userId: found.userId,
          fullName: found.fullName,
          role: found.role,
          priorPenaltyCount: found.priorPenaltyCount,
          isBanned: isUserCurrentlyBanned(found),
        }
      : null;
  }, [isLockedToComplaint, lockedParties, isLockedToUser, lockedUser, users, selectedUserId]);

  const lacksPriorPenalty = Boolean(selectedUser && selectedUser.priorPenaltyCount < 1);
  const alreadyBanned = Boolean(selectedUser && selectedUser.isBanned);

  const onSubmit = async (values: IssueBanFormValues) => {
    setServerError("");
    const parsedUserId = Number(values.userId);
    if (!Number.isInteger(parsedUserId) || parsedUserId <= 0 || !selectedUser) {
      setServerError("Please select a Tenant or Landlord account to ban.");
      return;
    }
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

    try {
      await governanceApi.issueBan({
        userId: parsedUserId,
        isPermanentBan: values.isPermanentBan,
        banEndAt: values.isPermanentBan ? null : new Date(values.banEndAt!).toISOString(),
        reason: values.reason.trim(),
        complaintId: resolvedComplaintId,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.governance.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
      ]);
      toast.success(`Ban applied to ${selectedUser.fullName}.`);
      onBanned();
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, "Failed to issue ban."));
    }
  };

  const handleSelectUserId = (nextId: string) => {
    setValue("userId", nextId, { shouldValidate: true });
    setValue("complaintId", "");
    setServerError("");
    const match = users.find((u) => String(u.userId) === nextId) ?? null;
    if (match) {
      setPinnedUser(match);
    }
  };

  const initialPending = isLockedToComplaint
    ? lockedParticipantsQuery.isPending
    : !isLockedToUser && usersPicker.isPending && users.length === 0;

  const initialError = isLockedToComplaint
    ? lockedParticipantsQuery.isError
      ? lockedParticipantsQuery.error
      : null
    : !isLockedToUser && usersPicker.isError && users.length === 0
      ? usersPicker.error
      : null;

  if (initialPending) {
    return <FormSkeleton fields={4} twoColumn={false} label="Loading eligible accounts..." />;
  }

  if (initialError) {
    return (
      <ErrorState
        error={initialError}
        onRetry={() => {
          if (isLockedToComplaint) {
            void lockedParticipantsQuery.refetch();
          } else {
            usersPicker.refetch();
          }
        }}
      />
    );
  }

  const complaintsLoading =
    Boolean(numericSelectedUserId) &&
    (complaintsQuery.isPending || (complaintsQuery.isFetching && allComplaints.length === 0));

  return (
    <>
      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="form" noValidate>
        <BanTargetSelector
          preselectedComplaint={preselectedComplaint}
          lockedUser={isLockedToUser ? lockedUser : null}
          lockedParties={lockedParties}
          userFilter={userFilter}
          onUserFilterChange={setUserFilter}
          filteredUsers={filteredUsers}
          selectedUserId={selectedUserId}
          onSelectUserId={handleSelectUserId}
          hasMoreUsers={!isLockedToComplaint && !isLockedToUser && usersPicker.hasMore}
          isLoadingMoreUsers={usersPicker.isLoadingMore}
          isSearchingUsers={!isLockedToComplaint && !isLockedToUser && usersPicker.isFetching}
          onLoadMoreUsers={usersPicker.loadMore}
          userError={errors.userId?.message}
        />

        {lacksPriorPenalty && (
          <div className="alert alert-warning" style={{ marginBottom: 0 }}>
            <strong>Ban Prerequisite Not Met:</strong> <strong>{selectedUser?.fullName}</strong> has{" "}
            <strong>0</strong> prior non-ban penalties. Requires at least 1 prior non-ban penalty
            before banning — issue a financial penalty first.
          </div>
        )}

        {alreadyBanned && (
          <div className="alert alert-error" style={{ marginBottom: 0 }}>
            <strong>{selectedUser?.fullName}</strong> already has an active ban.
          </div>
        )}

        <div className="role-toggle">
          <button
            type="button"
            className={`role-option ${!isPermanentBan ? "active" : ""}`}
            onClick={() => setValue("isPermanentBan", false)}
          >
            Temporary Ban (Auto-Expires)
          </button>
          <button
            type="button"
            className={`role-option ${isPermanentBan ? "active" : ""}`}
            onClick={() => {
              setValue("isPermanentBan", true);
              setValue("banEndAt", "");
            }}
          >
            Permanent Ban
          </button>
        </div>

        {!isPermanentBan ? (
          <label htmlFor="ban-end-at">
            Ban Expires At (Local Date & Time) *
            <input
              id="ban-end-at"
              type="datetime-local"
              min={getMinLocalDateTimeStr()}
              aria-invalid={Boolean(errors.banEndAt)}
              {...register("banEndAt")}
            />
            <span className="field-hint">
              The account will be automatically restored once this time arrives.
            </span>
            {errors.banEndAt && (
              <span className="field-error" role="alert">
                {errors.banEndAt.message}
              </span>
            )}
          </label>
        ) : (
          <div className="alert alert-error" style={{ marginBottom: 0 }}>
            <strong>Permanent Ban Selected:</strong> This user will remain blocked indefinitely
            until an Administrator manually lifts the ban.
          </div>
        )}

        {!isLockedToComplaint && (
          <div className={styles.complaintFieldWrap}>
            <label htmlFor="ban-linked-complaint">
              Linked Complaint (Optional — Filtered to target user)
              {!numericSelectedUserId ? (
                <select
                  id="ban-linked-complaint"
                  className={styles.selectDisabled}
                  disabled
                  value=""
                  aria-disabled="true"
                >
                  <option value="">Select a user first</option>
                </select>
              ) : complaintsLoading ? (
                <select
                  id="ban-linked-complaint"
                  className={styles.selectDisabled}
                  disabled
                  value=""
                  aria-busy="true"
                >
                  <option value="">Loading complaints...</option>
                </select>
              ) : complaintsQuery.isError ? (
                <select
                  id="ban-linked-complaint"
                  className={styles.selectDisabled}
                  disabled
                  value=""
                >
                  <option value="">None (No linked complaint)</option>
                </select>
              ) : selectableComplaints.length === 0 ? (
                <select
                  id="ban-linked-complaint"
                  className={styles.selectDisabled}
                  disabled
                  value=""
                >
                  <option value="">None (No linked complaint)</option>
                </select>
              ) : (
                <select id="ban-linked-complaint" {...register("complaintId")}>
                  <option value="">None (No linked complaint — Direct Ban)</option>
                  {selectableComplaints.map((c) => (
                    <option key={c.complaintId} value={c.complaintId}>
                      {formatComplaintOptionLabel(c, numericSelectedUserId)}
                    </option>
                  ))}
                </select>
              )}
            </label>

            {!numericSelectedUserId && (
              <span className="field-hint">
                Choose a target user above to load complaints filed by or against them.
              </span>
            )}

            {complaintsLoading && (
              <span className={styles.complaintLoadingRow}>
                <InlineSpinner /> Loading complaints for this user...
              </span>
            )}

            {numericSelectedUserId && !complaintsLoading && complaintsQuery.isError && (
              <div className={styles.complaintErrorBox} role="alert">
                <span>
                  {getErrorMessage(
                    complaintsQuery.error,
                    "Failed to load complaints for this user."
                  )}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => void complaintsQuery.refetch()}
                >
                  Retry
                </button>
              </div>
            )}

            {numericSelectedUserId &&
              !complaintsLoading &&
              !complaintsQuery.isError &&
              selectableComplaints.length === 0 && (
                <div className={styles.complaintEmptyNote}>
                  {allComplaints.length === 0
                    ? "No complaints filed by or against this user. You can submit with no linked complaint."
                    : resolvedOnlyCount > 0
                      ? "No unresolved complaints filed by or against this user (resolved complaints are read-only and excluded). You can submit with no linked complaint."
                      : "No complaints available for this user."}
                </div>
              )}
          </div>
        )}

        <label htmlFor="ban-reason">
          Mandatory Ban Reason * (3–300 characters)
          <textarea
            id="ban-reason"
            rows={3}
            maxLength={300}
            placeholder="State the reason displayed to the banned user on login..."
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
            className="btn btn-danger"
            disabled={isSubmitting || lacksPriorPenalty || alreadyBanned || !selectedUser}
          >
            {isSubmitting && <InlineSpinner />}
            {isSubmitting
              ? "Banning..."
              : isPermanentBan
                ? "Confirm Permanent Ban"
                : "Confirm Temporary Ban"}
          </button>
        </div>
      </form>
    </>
  );
};

export const IssueBanModal: React.FC<Props> = ({
  open,
  lockedUser,
  preselectedComplaint,
  onClose,
  onBanned,
}) => {
  const isLockedToComplaint = Boolean(preselectedComplaint);
  const isLockedToUser = Boolean(lockedUser && !preselectedComplaint);

  return (
    <BaseModal
      open={open}
      title={
        isLockedToComplaint
          ? "Ban Complaint Participant"
          : isLockedToUser
            ? `Ban User — ${lockedUser?.fullName ?? ""}`
            : "Issue User Ban"
      }
      subtitle={
        isLockedToComplaint
          ? "Locked strictly to this complaint's Complainant and Respondent. Requires at least 1 prior non-ban penalty."
          : isLockedToUser
            ? "Target user is locked to the selected account. Optional complaint links are filtered strictly to this user."
            : "Ban a Tenant or Landlord account temporarily or permanently. Every ban requires at least 1 prior non-ban penalty and is recorded in the Penalty ledger."
      }
      titleId="issue-ban-title"
      size="lg"
      showCloseButton
      onClose={onClose}
    >
      {open && (
        <IssueBanContent
          key={`${preselectedComplaint?.complaintId ?? "none"}-${lockedUser?.userId ?? "none"}`}
          lockedUser={lockedUser}
          preselectedComplaint={preselectedComplaint}
          onClose={onClose}
          onBanned={onBanned}
        />
      )}
    </BaseModal>
  );
};
