import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { usersApi } from "../services/apis/shared/UserAPIs";
import { governanceApi } from "../services/apis/shared/GovernanceAPIs";
import { queryKeys } from "./queryKeys";
import type { ComplaintInvolvementType, ComplaintItem } from "../types/dtos/GovernanceDtos";
import type { UserListItem } from "../types/dtos/UserDtos";

const PICKER_PAGE_SIZE = 50;
const COMPLAINTS_PAGE_SIZE = 100;
const MAX_COMPLAINT_PAGES = 10;

export async function fetchComplaintsInvolvingUser(
  involvedUserId: number,
  signal?: AbortSignal
): Promise<ComplaintItem[]> {
  const first = await governanceApi.getAdminComplaints(
    { involvedUserId, page: 1, pageSize: COMPLAINTS_PAGE_SIZE },
    signal
  );
  const all: ComplaintItem[] = [...first.items];
  const maxPages = Math.min(first.totalPages, MAX_COMPLAINT_PAGES);

  for (let page = 2; page <= maxPages; page += 1) {
    const next = await governanceApi.getAdminComplaints(
      { involvedUserId, page, pageSize: COMPLAINTS_PAGE_SIZE },
      signal
    );
    all.push(...next.items);
  }

  return all;
}

export function getComplaintInvolvementType(
  complaint: ComplaintItem,
  targetUserId: number
): ComplaintInvolvementType | null {
  if (complaint.involvementType === "Against" || complaint.involvementType === "FiledBy") {
    return complaint.involvementType;
  }

  const filedByUserId =
    complaint.filedByUserId ??
    (complaint.filedBy === "Tenant" ? complaint.tenantId : complaint.landlordId);
  const againstUserId =
    complaint.againstUserId ??
    (complaint.filedBy === "Tenant" ? complaint.landlordId : complaint.tenantId);

  if (againstUserId === targetUserId) return "Against";
  if (filedByUserId === targetUserId) return "FiledBy";
  return null;
}

export function formatComplaintOptionLabel(
  complaint: ComplaintItem,
  targetUserId: number
): string {
  const trimmedDescription = complaint.description.trim();
  const baseText = trimmedDescription.length > 0 ? trimmedDescription : complaint.propertyAddress;
  const summary = baseText.length > 55 ? `${baseText.slice(0, 55)}...` : baseText;
  const involvement = getComplaintInvolvementType(complaint, targetUserId);
  const roleTag =
    involvement === "Against"
      ? "Against user"
      : involvement === "FiledBy"
        ? "Filed by user"
        : "";
  return `#${complaint.complaintId} — ${summary} (${complaint.status})${roleTag ? ` — ${roleTag}` : ""}`;
}

export function useUserInvolvedComplaints(targetUserId: number | null, enabled: boolean) {
  const validUserId = targetUserId && targetUserId > 0 ? targetUserId : null;

  const query = useQuery({
    queryKey: queryKeys.governance.adminComplaintsByUser(validUserId ?? "none"),
    queryFn: ({ signal }) => fetchComplaintsInvolvingUser(validUserId!, signal),
    enabled: enabled && Boolean(validUserId),
  });

  const allComplaints = useMemo(() => query.data ?? [], [query.data]);
  const selectableComplaints = useMemo(
    () => allComplaints.filter((c) => c.status !== "Resolved"),
    [allComplaints]
  );
  const resolvedOnlyCount = allComplaints.length - selectableComplaints.length;

  return {
    allComplaints,
    selectableComplaints,
    resolvedOnlyCount,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

export async function fetchComplaintParticipants(
  names: readonly string[],
  allowedIds: ReadonlySet<number>,
  signal?: AbortSignal
): Promise<UserListItem[]> {
  const uniqueNames = Array.from(
    new Set(names.map((n) => n.trim()).filter((n) => n.length > 0))
  );
  const results = await Promise.all(
    uniqueNames.map((name) =>
      usersApi.getAllUsers({ search: name, page: 1, pageSize: 25 }, signal)
    )
  );

  const byId = new Map<number, UserListItem>();
  for (const res of results) {
    for (const item of res.items) {
      if (allowedIds.has(item.userId)) {
        byId.set(item.userId, item);
      }
    }
  }
  return Array.from(byId.values());
}

export function parseUserPickerSearch(rawInput: string): {
  role?: "Tenant" | "Landlord";
  search?: string;
} {
  const tokens = rawInput.trim().split(/\s+/).filter(Boolean);
  let role: "Tenant" | "Landlord" | undefined;
  const remaining: string[] = [];

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (!role && lower === "tenant") {
      role = "Tenant";
    } else if (!role && lower === "landlord") {
      role = "Landlord";
    } else {
      remaining.push(token);
    }
  }

  return {
    role,
    search: remaining.length > 0 ? remaining.join(" ") : undefined,
  };
}

export function useAdminUsersPicker(searchInput: string, enabled: boolean) {
  const [debouncedSearch, setDebouncedSearch] = useState(searchInput.trim());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const parsed = useMemo(() => parseUserPickerSearch(debouncedSearch), [debouncedSearch]);

  const query = useInfiniteQuery({
    queryKey: ["governance", "admin-users-picker", parsed.role ?? "all", parsed.search ?? ""],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      usersApi.getAllUsers(
        {
          role: parsed.role,
          search: parsed.search,
          page: pageParam,
          pageSize: PICKER_PAGE_SIZE,
        },
        signal
      ),
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled,
  });

  const users = useMemo<UserListItem[]>(() => {
    const pages = query.data?.pages ?? [];
    const seen = new Set<number>();
    const list: UserListItem[] = [];
    for (const page of pages) {
      for (const item of page.items) {
        if ((item.role === "Tenant" || item.role === "Landlord") && !seen.has(item.userId)) {
          seen.add(item.userId);
          list.push(item);
        }
      }
    }
    return list;
  }, [query.data]);

  const totalServerCount = query.data?.pages[0]?.totalCount ?? 0;

  return {
    users,
    totalServerCount,
    hasMore: Boolean(query.hasNextPage),
    isPending: query.isPending,
    isFetching: query.isFetching,
    isLoadingMore: query.isFetchingNextPage,
    isError: query.isError,
    error: query.error,
    loadMore: () => void query.fetchNextPage(),
    refetch: () => void query.refetch(),
  };
}
