import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { parseProblemDetails, type ParsedApiError } from "../utils/ErrorHandling";

export interface UseAuthQueryOptions {
  enabled?: boolean;
  requireAuth?: boolean;
}

export interface UseAuthQueryResult<T> {
  data: T | null;
  loading: boolean;
  error: string;
  parsedError: ParsedApiError | null;
  refetch: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

export function useAuthQuery<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[] = [],
  options: UseAuthQueryOptions = {}
): UseAuthQueryResult<T> {
  const { enabled = true, requireAuth = true } = options;
  const { isAuthenticated } = useAuth();

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(enabled && (!requireAuth || isAuthenticated)));
  const [error, setError] = useState<string>("");
  const [parsedError, setParsedError] = useState<ParsedApiError | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const abortRef = useRef<AbortController | null>(null);

  const execute = useCallback(async () => {
    if (!enabled || (requireAuth && !isAuthenticated)) {
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    setParsedError(null);

    try {
      const result = await fetcherRef.current(controller.signal);
      if (!controller.signal.aborted) {
        setData(result);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const parsed = parseProblemDetails(err, "Failed to load data.");
      setError(parsed.message);
      setParsedError(parsed);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [enabled, requireAuth, isAuthenticated, ...deps]);

  useEffect(() => {
    void execute();
    return () => {
      abortRef.current?.abort();
    };
  }, [execute]);

  return {
    data,
    loading,
    error,
    parsedError,
    refetch: execute,
    setData,
  };
}
