import * as React from "react";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import type { DashboardFilters } from "./use-dashboard-filters";

export function useDashboardOverview({
  start, end, jobType, chapterId, positionId, recruiterId, source,
}: DashboardFilters) {
  const [data, setData] = React.useState<DashboardOverviewResult | null>(null);
  const [loadedRequestKey, setLoadedRequestKey] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<{
    message: string;
    accessDenied?: boolean;
  } | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const requestKey = JSON.stringify([
    start, end, jobType, chapterId, positionId, recruiterId, source, reloadKey,
  ]);

  React.useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (start) params.set("start", start);
    if (end) params.set("end", end);
    if (jobType !== "all") params.set("jobType", jobType);
    if (chapterId) params.set("chapterIds", chapterId);
    if (positionId) params.set("positionIds", positionId);
    if (recruiterId) params.set("recruiterIds", recruiterId);
    if (source) params.set("source", source);

    fetch(`/api/admin/position-management-2/dashboard?${params.toString()}`, {
      signal: ac.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const message =
            (body as { error?: string }).error || `HTTP ${res.status}`;
          if (res.status === 401 || res.status === 403) {
            if (!ac.signal.aborted) {
              setData(null);
              setError({ message, accessDenied: true });
              setLoading(false);
            }
            return null;
          }
          throw new Error(message);
        }
        return (await res.json()) as DashboardOverviewResult;
      })
      .then((json) => {
        if (ac.signal.aborted || json === null) return;
        setData(json);
        setLoadedRequestKey(requestKey);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (ac.signal.aborted || err.name === "AbortError") return;
        setError({ message: err.message || "Could not load dashboard data." });
        setLoading(false);
      });

    return () => ac.abort();
  }, [
    start,
    end,
    jobType,
    chapterId,
    positionId,
    recruiterId,
    source,
    requestKey,
  ]);

  const isCurrentData =
    data !== null && !loading && !error && !!start && !!end && loadedRequestKey === requestKey;

  return { data, loading, error, isCurrentData, retry: () => setReloadKey((key) => key + 1) };
}
