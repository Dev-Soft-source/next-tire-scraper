"use client";

import { useState } from "react";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Toaster } from "sonner";
import type { RefreshConfigResponse } from "@/app/lib/data";

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export type SettingsFormState = {
  tire_size: string;
  is_priority: boolean;
  refresh_interval_days: number;
};

export type SettingsViewProps = {
  configs: RefreshConfigResponse[];
  loading: boolean;
  error: string | null;
  saving: boolean;
  deletingId: number | null;
  onLoad: () => void;
  onSave: (payload: SettingsFormState) => void | Promise<void>;
  onDelete: (id: number) => void;
};

const defaultForm: SettingsFormState = {
  tire_size: "",
  is_priority: false,
  refresh_interval_days: 7,
};

export default function SettingsView({
  configs,
  loading,
  error,
  saving,
  deletingId,
  onLoad,
  onSave,
  onDelete,
}: SettingsViewProps) {
  const [form, setForm] = useState<SettingsFormState>(defaultForm);
  const showInitialSpinner = loading && configs.length === 0 && !error;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const size = form.tire_size.trim();
    if (!size) return;
    try {
      await Promise.resolve(
        onSave({
          ...form,
          tire_size: size,
        })
      );
      setForm(defaultForm);
    } catch {
      /* parent toasts; keep form values */
    }
  };

  return (
    <>
      <Toaster richColors position="top-right" />
      <div className="animate-slide-in space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Settings</h1>
            <p className="mt-1 text-gray-600">
              Manage refresh schedules per tire size (backend{" "}
              <code className="rounded bg-gray-100 px-1 text-sm">/refresh-config</code>
              )
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onLoad()}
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

        {error && (
          <div
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800"
            role="alert"
          >
            <p className="font-medium">Error</p>
            <p className="text-sm">{error}</p>
            <button
              type="button"
              onClick={() => void onLoad()}
              className="mt-2 text-sm font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="filter-bar rounded-xl p-6">
          <h2 className="mb-4 text-lg font-bold text-gray-800">
            Add or update configuration
          </h2>
          <p className="mb-4 text-sm text-gray-600">
            If the tire size already exists, priority and interval are updated.
          </p>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-gray-700">Tire size</span>
              <input
                required
                type="text"
                placeholder="e.g. 205/55R16"
                value={form.tire_size}
                onChange={(e) =>
                  setForm((f) => ({ ...f, tire_size: e.target.value }))
                }
                className="rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-gray-700">
                Refresh interval (days)
              </span>
              <input
                type="number"
                min={1}
                max={365}
                value={form.refresh_interval_days}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    refresh_interval_days:
                      Number.parseInt(e.target.value, 10) || 1,
                  }))
                }
                className="rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-1">
              <input
                type="checkbox"
                checked={form.is_priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, is_priority: e.target.checked }))
                }
                className="h-4 w-4 rounded border-gray-300"
              />
              <span className="font-medium text-gray-700">Priority size</span>
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary inline-flex items-center gap-2"
              >
                {saving ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : null}
                Save
              </button>
            </div>
          </form>
        </div>

        {showInitialSpinner ? (
          <div className="flex min-h-[30vh] items-center justify-center gap-2 text-gray-600">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span>Loading settings…</span>
          </div>
        ) : (
          <div className="data-table overflow-hidden rounded-xl">
            <div className="border-b border-gray-200 p-4">
              <h2 className="text-xl font-bold text-gray-800">
                Scheduled refresh sizes
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                {configs.length} configuration
                {configs.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="p-3 text-left">ID</th>
                    <th className="p-3 text-left">Tire size</th>
                    <th className="p-3 text-center">Priority</th>
                    <th className="p-3 text-right">Interval (days)</th>
                    <th className="p-3 text-left">Last refresh</th>
                    <th className="p-3 text-left">Next refresh</th>
                    <th className="p-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {configs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-12 text-center text-gray-500"
                      >
                        No refresh configurations yet. Add one above.
                      </td>
                    </tr>
                  ) : (
                    configs.map((c) => (
                      <tr key={c.id} className="table-row">
                        <td className="p-3 font-mono text-gray-700">{c.id}</td>
                        <td className="p-3 font-semibold">{c.tire_size}</td>
                        <td className="p-3 text-center">
                          {c.is_priority ? (
                            <span className="status-badge status-running">
                              Yes
                            </span>
                          ) : (
                            <span className="text-gray-500">No</span>
                          )}
                        </td>
                        <td className="p-3 text-right tabular-nums">
                          {c.refresh_interval_days}
                        </td>
                        <td className="p-3 whitespace-nowrap text-gray-700">
                          {formatDateTime(c.last_refresh)}
                        </td>
                        <td className="p-3 whitespace-nowrap text-gray-700">
                          {formatDateTime(c.next_refresh)}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            disabled={deletingId === c.id}
                            onClick={() => onDelete(c.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            {deletingId === c.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                            Delete
                          </button>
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
