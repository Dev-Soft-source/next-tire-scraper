"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Toaster } from "sonner";
import type { TireResponse } from "@/app/lib/data";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

function formatEur(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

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

export type PriceDropFilters = {
  threshold: number;
  limit: number;
};

export type PriceDropsViewProps = {
  priceDrops: TireResponse[];
  filters: PriceDropFilters;
  loading: boolean;
  error: string | null;
  onFiltersChange: (next: Partial<PriceDropFilters>) => void;
  onApplyFilters: () => void;
  onRefresh: () => void;
};

export default function PriceDropsView({
  priceDrops,
  filters,
  loading,
  error,
  onFiltersChange,
  onApplyFilters,
  onRefresh,
}: PriceDropsViewProps) {
  const topFive = [...priceDrops]
    .sort(
      (a, b) =>
        (b.price_drop_percentage ?? 0) - (a.price_drop_percentage ?? 0)
    )
    .slice(0, 5);

  const chartData = {
    labels: topFive.map(
      (t) => `${t.brand ?? ""} ${t.model}`.trim().slice(0, 24) || `ID ${t.id}`
    ),
    datasets: [
      {
        label: "Drop %",
        data: topFive.map((t) => t.price_drop_percentage ?? 0),
        backgroundColor: "rgba(40, 167, 69, 0.75)",
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    indexAxis: "y" as const,
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: "Top price drops (%)",
        font: { size: 14, weight: "bold" as const },
      },
    },
    scales: {
      x: { beginAtZero: true },
    },
  };

  const showInitialSpinner = loading && priceDrops.length === 0 && !error;

  return (
    <>
      <Toaster richColors position="top-right" />
      <div className="animate-slide-in space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">Price drops</h1>
            <p className="mt-1 text-gray-600">
              Tires with the largest price decreases vs previous price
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
              <span className="text-gray-600">Min. drop (%)</span>
              <input
                type="number"
                min={0}
                step={0.5}
                value={filters.threshold}
                onChange={(e) =>
                  onFiltersChange({
                    threshold: Number.parseFloat(e.target.value) || 0,
                  })
                }
                className="w-32 rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-gray-600">Max results</span>
              <input
                type="number"
                min={1}
                max={500}
                step={1}
                value={filters.limit}
                onChange={(e) =>
                  onFiltersChange({
                    limit: Number.parseInt(e.target.value, 10) || 1,
                  })
                }
                className="w-32 rounded-md border border-gray-300 px-3 py-2"
              />
            </label>
            <button
              type="button"
              onClick={() => void onApplyFilters()}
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
            <span>Loading price drops…</span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="chart-container" style={{ minHeight: 280 }}>
                {topFive.length > 0 ? (
                  <Bar data={chartData} options={chartOptions} />
                ) : (
                  <p className="flex h-full items-center justify-center text-gray-500">
                    No data for chart
                  </p>
                )}
              </div>

              <div className="chart-container">
                <h2 className="mb-4 text-lg font-bold text-gray-800">
                  Quick list (top 5)
                </h2>
                {priceDrops.length === 0 ? (
                  <p className="py-8 text-center text-gray-500">
                    No tires above the threshold.
                  </p>
                ) : (
                  <ul className="max-h-80 space-y-2 overflow-y-auto">
                    {topFive.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-start justify-between gap-2 rounded-lg bg-gray-50 p-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-gray-900">
                            {t.brand} {t.model}
                          </p>
                          <p className="text-gray-600">{t.size}</p>
                        </div>
                        <div className="text-right">
                          <span className="price-drop-badge inline-block">
                            -{t.price_drop_percentage?.toFixed(1)}%
                          </span>
                          <p className="mt-1 text-xs text-gray-600">
                            {formatEur(t.previous_price)} → {formatEur(t.price)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="data-table overflow-hidden rounded-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 p-4">
                <h2 className="text-xl font-bold text-gray-800">
                  All price drops
                </h2>
                <span className="text-sm text-gray-600">
                  {priceDrops.length} result
                  {priceDrops.length === 1 ? "" : "s"}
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
                      <th className="p-3 text-right">Before</th>
                      <th className="p-3 text-right">Now</th>
                      <th className="p-3 text-right">Drop %</th>
                      <th className="p-3 text-center">Wet / Fuel</th>
                      <th className="p-3 text-left">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {priceDrops.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="p-12 text-center text-gray-500"
                        >
                          No rows
                        </td>
                      </tr>
                    ) : (
                      priceDrops.map((t) => {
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
                            <td className="p-3 text-right text-gray-500 line-through">
                              {formatEur(t.previous_price)}
                            </td>
                            <td className="p-3 text-right font-semibold text-green-700">
                              {formatEur(t.price)}
                            </td>
                            <td className="p-3 text-right">
                              <span className="price-drop-badge">
                                -{t.price_drop_percentage?.toFixed(1)}%
                              </span>
                            </td>
                            <td className="p-3 text-center text-xs">
                              <span className="block">
                                Wet: {t.wet_performance ?? "—"}
                              </span>
                              <span className="block">
                                Fuel: {t.fuel_rating ?? "—"}
                              </span>
                            </td>
                            <td className="p-3 whitespace-nowrap text-gray-600">
                              {formatDateTime(t.last_updated)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
