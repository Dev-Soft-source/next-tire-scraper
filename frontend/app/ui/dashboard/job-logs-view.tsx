"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { Toaster } from "sonner";
import type { JobLogResponse } from "@/app/lib/data";

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function statusClass(status: string) {
  const s = status.toLowerCase();
  if (s === "success" || s === "completed") return "status-badge status-success";
  if (s === "running") return "status-badge status-running";
  if (s === "failed" || s === "error") return "status-badge status-failed";
  return "status-badge bg-gray-100 text-gray-800";
}

export type JobLogsViewProps = {
  logs: JobLogResponse[];
  limit: number;
  loading: boolean;
  error: string | null;
  onLimitChange: (limit: number) => void;
  onApplyLimit: () => void;
  onRefresh: () => void;
};

export default function JobLogsView({
  logs,
  limit,
  loading,
  error,
  onLimitChange,
  onApplyLimit,
  onRefresh,
}: JobLogsViewProps) {
  const showInitialSpinner = loading && logs.length === 0 && !error;

  return (
    <>
      <Toaster richColors position="top-right" />
      <div className="animate-slide-in space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Job logs</h1>
            <p className="mt-1 text-gray-600">
              Recent scraping and background job runs
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            className="btn-primary inline-flex items-center gap-2"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <RefreshCw className="h-5 w-5" />
            )}
            Refresh
          </button>
        </div>

        <div className="filter-bar rounded-xl p-4">
          <p className="mb-3 text-sm font-semibold text-gray-700">Parameters</p>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-gray-600">Rows to load</span>
              <input
                type="number"
                min={1}
                max={200}
                step={1}
                value={limit}
                onChange={(e) =>
                  onLimitChange(Number.parseInt(e.target.value, 10) || 20)
                }
                className="w-32 rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <button
              type="button"
              onClick={() => void onApplyLimit()}
              className="btn-primary"
            >
              Apply
            </button>
          </div>
        </div>

        {error && (
          <div
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800"
            role="alert"
          >
            <p className="font-medium">Error</p>
            <p className="text-sm">{error}</p>
            <button
              type="button"
              onClick={() => void onRefresh()}
              className="mt-2 text-sm font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {showInitialSpinner ? (
          <div className="flex min-h-[40vh] items-center justify-center gap-2 text-gray-600">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span>Loading job logs…</span>
          </div>
        ) : (
          <div className="data-table overflow-hidden rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 p-4">
              <h2 className="text-xl font-bold text-gray-800">Execution log</h2>
              <span className="text-sm text-gray-600">
                {logs.length} row{logs.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="p-3 text-left">ID</th>
                    <th className="p-3 text-left">Type</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-left">Started</th>
                    <th className="p-3 text-left">Ended</th>
                    <th className="p-3 text-right">Inserted</th>
                    <th className="p-3 text-right">Updated</th>
                    <th className="p-3 text-left">Errors</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-12 text-center text-gray-500"
                      >
                        No job logs yet.
                      </td>
                    </tr>
                  ) : (
                    logs.map((row) => (
                      <tr key={row.id} className="table-row align-top">
                        <td className="p-3 font-mono text-gray-700">{row.id}</td>
                        <td className="p-3 font-medium">{row.job_type}</td>
                        <td className="p-3">
                          <span className={statusClass(row.status)}>
                            {row.status}
                          </span>
                        </td>
                        <td className="p-3 whitespace-nowrap text-gray-700">
                          {formatDateTime(row.start_time)}
                        </td>
                        <td className="p-3 whitespace-nowrap text-gray-700">
                          {formatDateTime(row.end_time)}
                        </td>
                        <td className="p-3 text-right tabular-nums">
                          {row.records_inserted}
                        </td>
                        <td className="p-3 text-right tabular-nums">
                          {row.records_updated}
                        </td>
                        <td className="max-w-xs p-3 text-gray-700">
                          {row.errors ? (
                            <details className="cursor-pointer text-xs">
                              <summary className="text-blue-600 hover:underline">
                                Show error
                              </summary>
                              <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded bg-gray-50 p-2 text-gray-800">
                                {row.errors}
                              </pre>
                            </details>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
