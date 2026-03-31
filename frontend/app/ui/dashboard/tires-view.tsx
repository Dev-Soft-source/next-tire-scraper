"use client";

import { Loader2, RefreshCw, ExternalLink, Download } from "lucide-react";
import { Toaster } from "sonner";
import type { TireResponse, BrandOption } from "@/app/lib/data";

function formatEur(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

function formatDate(iso: string | null | undefined) {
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

export type TireFilters = {
  brand: string;
  width: string;
  profile: string;
  diameter: string;
};

export type TiresViewProps = {
  tires: TireResponse[];
  brands: BrandOption[];
  filters: TireFilters;
  loading: boolean;
  error: string | null;
  onFiltersChange: (next: Partial<TireFilters>) => void;
  onApplyFilters: () => void;
  onRefresh: () => void;
  onExportCsv: () => void;
};

export default function TiresView({
  tires,
  brands,
  filters,
  loading,
  error,
  onFiltersChange,
  onApplyFilters,
  onRefresh,
  onExportCsv,
}: TiresViewProps) {
  return (
    <>
      <Toaster richColors position="top-right" />
      <div className="animate-slide-in space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">All tires</h1>
            <p className="mt-1 text-gray-600">
              Browse and filter tires from the database
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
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
            <button
              type="button"
              onClick={() => void onExportCsv()}
              className="btn-secondary inline-flex items-center gap-2"
            >
              <Download className="h-5 w-5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="filter-bar rounded-xl p-4">
          <p className="mb-3 text-sm font-semibold text-gray-700">Filters</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-gray-600">Brand</span>
              <select
                value={filters.brand}
                onChange={(e) =>
                  onFiltersChange({ brand: e.target.value })
                }
                className="rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900"
              >
                <option value="">All brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-gray-600">Width</span>
              <input
                type="text"
                placeholder="e.g. 205"
                value={filters.width}
                onChange={(e) =>
                  onFiltersChange({ width: e.target.value })
                }
                className="rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-gray-600">Profile</span>
              <input
                type="text"
                placeholder="e.g. 55"
                value={filters.profile}
                onChange={(e) =>
                  onFiltersChange({ profile: e.target.value })
                }
                className="rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-gray-600">Diameter</span>
              <input
                type="text"
                placeholder="e.g. 16"
                value={filters.diameter}
                onChange={(e) =>
                  onFiltersChange({ diameter: e.target.value })
                }
                className="rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => void onApplyFilters()}
                className="btn-primary w-full sm:w-auto"
              >
                Apply filters
              </button>
            </div>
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

        {loading && !tires.length && !error ? (
          <div className="flex min-h-[40vh] items-center justify-center gap-2 text-gray-600">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span>Loading tires…</span>
          </div>
        ) : (
          <div className="data-table overflow-hidden rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 p-4">
              <h2 className="text-xl font-bold text-gray-800">Inventory</h2>
              <span className="text-sm text-gray-600">
                {tires.length} tire{tires.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="p-3 text-left">Image</th>
                    <th className="p-3 text-left">Brand</th>
                    <th className="p-3 text-left">Model</th>
                    <th className="p-3 text-left">Size</th>
                    <th className="p-3 text-left">Vehicle</th>
                    <th className="p-3 text-left">Type</th>
                    <th className="p-3 text-right">Price</th>
                    <th className="p-3 text-right">Prev.</th>
                    <th className="p-3 text-right">Drop %</th>
                    <th className="p-3 text-right">Stock</th>
                    <th className="p-3 text-center">Wet / Fuel</th>
                    <th className="p-3 text-left">Updated</th>
                    <th className="p-3 text-center">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {tires.length === 0 ? (
                    <tr>
                      <td
                        colSpan={13}
                        className="p-12 text-center text-gray-500"
                      >
                        No tires match the current filters.
                      </td>
                    </tr>
                  ) : (
                    tires.map((t) => {
                      const imageSrc = t.image_url
                        ? `https://www.muchoneumatico.com${t.image_url.split(",")[0].split(" ")[0]}`
                        : null;
                      return (
                        <tr key={t.id} className="table-row">
                          <td className="p-2">
                            {imageSrc ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={imageSrc}
                                alt=""
                                className="h-12 w-12 rounded object-cover"
                              />
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="p-3 font-medium">{t.brand}</td>
                          <td className="p-3">{t.model}</td>
                          <td className="p-3 whitespace-nowrap">{t.size}</td>
                          <td className="p-3">{t.vehicle}</td>
                          <td className="p-3">{t.tire_type ?? "—"}</td>
                          <td className="p-3 text-right font-semibold text-green-700">
                            {formatEur(t.price)}
                          </td>
                          <td className="p-3 text-right text-gray-500 line-through">
                            {formatEur(t.previous_price)}
                          </td>
                          <td className="p-3 text-right">
                            {t.price_drop_percentage != null ? (
                              <span className="price-drop-badge">
                                -{t.price_drop_percentage.toFixed(1)}%
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="p-3 text-right">{t.stock_available}</td>
                          <td className="p-3 text-center text-xs">
                            <span className="block">
                              Wet: {t.wet_performance ?? "—"}
                            </span>
                            <span className="block">
                              Fuel: {t.fuel_rating ?? "—"}
                            </span>
                          </td>
                          <td className="p-3 whitespace-nowrap text-gray-600">
                            {formatDate(t.last_updated)}
                          </td>
                          <td className="p-3 text-center">
                            {t.product_url ? (
                              <a
                                href={t.product_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex text-blue-600 hover:underline"
                                aria-label="Open product page"
                              >
                                <ExternalLink className="h-5 w-5" />
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      );
                    })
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
