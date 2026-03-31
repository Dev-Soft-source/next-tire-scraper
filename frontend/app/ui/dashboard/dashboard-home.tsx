"use client";

import {
  Package,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";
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
import type { DashboardStats, TireResponse } from "@/app/lib/data";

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

export type DashboardHomeProps = {
  stats: DashboardStats | null;
  priceDrops: TireResponse[];
  loading: boolean;
  error: string | null;
  scrapeBusy: boolean;
  onLoad: () => void | Promise<void>;
  onScrape: () => void | Promise<void>;
};

export default function DashboardHome({
  stats,
  priceDrops,
  loading,
  error,
  scrapeBusy,
  onLoad,
  onScrape,
}: DashboardHomeProps) {
  const chartData = {
    labels: ["Today", "This week", "Total"],
    datasets: [
      {
        label: "Tires",
        data: [
          stats?.updated_today ?? 0,
          stats?.updated_this_week ?? 0,
          stats?.total_tires ?? 0,
        ],
        backgroundColor: [
          "rgba(0, 123, 255, 0.75)",
          "rgba(40, 167, 69, 0.75)",
          "rgba(108, 117, 125, 0.75)",
        ],
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: "Update activity",
        font: { size: 14, weight: "bold" as const },
      },
    },
    scales: {
      y: { beginAtZero: true },
      x: { grid: { display: false } },
    },
  };

  if (loading && !stats) {
    return (
      <>
        <Toaster richColors position="top-right" />
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-gray-600">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <span>Loading dashboard…</span>
        </div>
      </>
    );
  }

  return (
    <>
      <Toaster richColors position="top-right" />
      <div className="animate-slide-in space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">
              Tire dashboard
            </h1>
            <p className="mt-1 text-gray-600">
              Live data from the backend
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onScrape()}
            disabled={!!stats?.all_scrapeing || scrapeBusy}
            className={`btn-primary inline-flex items-center gap-2 ${stats?.all_scrapeing || scrapeBusy ? "cursor-not-allowed opacity-60" : ""}`}
          >
            {scrapeBusy || stats?.all_scrapeing ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Scraping in progress…
              </>
            ) : (
              <>
                <TrendingUp className="h-5 w-5" />
                Start full scrape
              </>
            )}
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

        {stats && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="stat-card rounded-xl p-6">
              <p className="mb-2 text-xs font-semibold uppercase text-gray-600">
                Total tires
              </p>
              <p className="text-3xl font-bold text-gray-900">
                {stats.total_tires}
              </p>
              <Package className="mt-3 h-10 w-10 text-blue-500 opacity-80" />
            </div>
            <div className="stat-card rounded-xl p-6">
              <p className="mb-2 text-xs font-semibold uppercase text-gray-600">
                Updated today
              </p>
              <p className="text-3xl font-bold text-green-600">
                {stats.updated_today}
              </p>
              <TrendingUp className="mt-3 h-10 w-10 text-green-500 opacity-80" />
            </div>
            <div className="stat-card rounded-xl p-6">
              <p className="mb-2 text-xs font-semibold uppercase text-gray-600">
                This week
              </p>
              <p className="text-3xl font-bold text-orange-600">
                {stats.updated_this_week}
              </p>
              <Clock className="mt-3 h-10 w-10 text-orange-500 opacity-80" />
            </div>
            <div className="stat-card rounded-xl p-6">
              <p className="mb-2 text-xs font-semibold uppercase text-gray-600">
                Last job
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {stats.last_job_status === "success" ? (
                  <>
                    <CheckCircle className="h-6 w-6 text-green-500" />
                    <span className="text-lg font-bold text-green-700">
                      Success
                    </span>
                  </>
                ) : stats.last_job_status === "failed" ? (
                  <>
                    <AlertCircle className="h-6 w-6 text-red-500" />
                    <span className="text-lg font-bold text-red-700">
                      Failed
                    </span>
                  </>
                ) : (
                  <span className="text-lg font-semibold text-gray-600">
                    {stats.last_job_status ?? "N/A"}
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs text-gray-500">
                {formatDateTime(stats.last_job_time)}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="chart-container" style={{ minHeight: 280 }}>
            {stats && <Bar data={chartData} options={chartOptions} />}
          </div>

          <div className="chart-container">
            <h2 className="mb-4 text-lg font-bold text-gray-800">
              Largest price drops
            </h2>
            {priceDrops.length === 0 ? (
              <p className="py-8 text-center text-gray-500">
                No recent drops above the threshold.
              </p>
            ) : (
              <ul className="max-h-80 space-y-2 overflow-y-auto">
                {priceDrops.slice(0, 5).map((t) => (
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
          <div className="border-b border-gray-200 p-4">
            <h2 className="text-xl font-bold text-gray-800">
              Featured price drops (table)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header">
                  <th className="p-3 text-left">Brand</th>
                  <th className="p-3 text-left">Model</th>
                  <th className="p-3 text-left">Size</th>
                  <th className="p-3 text-right">Before</th>
                  <th className="p-3 text-right">Now</th>
                  <th className="p-3 text-right">Drop %</th>
                </tr>
              </thead>
              <tbody>
                {priceDrops.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="p-8 text-center text-gray-500"
                    >
                      No data
                    </td>
                  </tr>
                ) : (
                  priceDrops.map((t) => (
                    <tr key={t.id} className="table-row">
                      <td className="p-3 font-medium">{t.brand}</td>
                      <td className="p-3">{t.model}</td>
                      <td className="p-3">{t.size}</td>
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
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
