import { useCallback, useMemo } from "react";
import { useQuery, type QueryKey } from "@tanstack/react-query";
import { useAuth } from "../auth/AuthContext";
import { queryClient } from "../lib/queryClient";
import { parseProblemDetails, type ParsedApiError } from "../utils/ErrorHandling";

export interface UseAuthQueryOptions {
  enabled?: boolean;
  requireAuth?: boolean;
  staleTime?: number;
}

export interface UseAuthQueryResult<T> {
  data: T | null;
  loading: boolean;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  error: string;
  parsedError: ParsedApiError | null;
  refetch: () => Promise<void>;
  setData: (updater: T | null | ((prev: T | null) => T | null)) => void;
}

/**
 * Auth-aware TanStack Query wrapper.
 * Callers should pass an explicit unique namespaced queryKey from queryKeys.* (or unique array).
 */
export function useAuthQuery<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  depsOrKey: QueryKey | readonly unknown[],
  options: UseAuthQueryOptions = {}
): UseAuthQueryResult<T> {
  const { enabled = true, requireAuth = true, staleTime } = options;
  const { isAuthenticated, user } = useAuth();

  const resolvedEnabled = Boolean(enabled && (!requireAuth || isAuthenticated));
  const userScope = requireAuth ? (user?.userId ?? "anon") : "public";
  const queryKey = useMemo<QueryKey>(
    () => ["auth-query", userScope, ...depsOrKey],
    [userScope, depsOrKey]
  );

  const query = useQuery<T, unknown>({
    queryKey,
    queryFn: ({ signal }) => fetcher(signal),
    enabled: resolvedEnabled,
    ...(staleTime !== undefined ? { staleTime } : {}),
  });

  const parsedError = useMemo(
    () => (query.isError ? parseProblemDetails(query.error, "Failed to load data.") : null),
    [query.isError, query.error]
  );

  const refetch = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const setData = useCallback(
    (updater: T | null | ((prev: T | null) => T | null)) => {
      queryClient.setQueryData<T | null>(queryKey, (prev) => {
        const current = prev ?? null;
        return typeof updater === "function"
          ? (updater as (p: T | null) => T | null)(current)
          : updater;
      });
    },
    [queryKey]
  );

  return {
    data: query.data ?? null,
    loading: resolvedEnabled ? query.isPending : false,
    isPending: resolvedEnabled ? query.isPending : false,
    isFetching: query.isFetching,
    isError: query.isError,
    error: parsedError?.message ?? "",
    parsedError,
    refetch,
    setData,
  };
}
