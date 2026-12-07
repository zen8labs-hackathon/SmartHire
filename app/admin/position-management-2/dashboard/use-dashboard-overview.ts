import * as React from "react";
import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import type { DashboardFilters } from "./use-dashboard-filters";

export function useDashboardOverview(
  { start, end, jobType, chapterId, positionId, recruiterId, source }: DashboardFilters,
  canFetch: boolean,
) {
  const [data, setData] = React.useState<DashboardOverviewResult | null>(null);
  const [loadedRequestKey, setLoadedRequestKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<{
    requestKey: string;
    message: string;
    accessDenied?: boolean;
  } | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const requestKey = JSON.stringify([
    start, end, jobType, chapterId, positionId, recruiterId, source, reloadKey,
  ]);
  const needsData = loadedRequestKey !== requestKey;

  React.useEffect(() => {
    if (!canFetch || !needsData) return;
    const ac = new AbortController();
    setError(null);

    const params = new URLSearchParams();
    params.set("start", start);
    params.set("end", end);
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
              setLoadedRequestKey(null);
              setError({ requestKey, message, accessDenied: true });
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
      })
      .catch((err: Error) => {
        if (ac.signal.aborted || err.name === "AbortError") return;
        setError({ requestKey, message: err.message || "Could not load dashboard data." });
      });

    return () => ac.abort();
  }, [
    canFetch,
    needsData,
    start,
    end,
    jobType,
    chapterId,
    positionId,
    recruiterId,
    source,
    requestKey,
  ]);

  const currentError = canFetch && error?.requestKey === requestKey ? error : null;
  const isCurrentData = canFetch && data !== null && !currentError && !needsData;

  return { data, loadedRequestKey, error: currentError, isCurrentData, retry: () => setReloadKey((key) => key + 1) };
}
