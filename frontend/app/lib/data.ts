import axios, { type AxiosRequestConfig } from "axios";

/**
 * Backend serves JSON under `/api` (see `APIRouter(prefix="/api")` in `main.py`).
 * If `NEXT_PUBLIC_*` already ends with `/api`, we do not append it again (avoids `/api/api/...` → 404).
 */
export function getApiBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_API_URL ?? process.env.NEXT_PUBLIC_BACKEND_URL ?? "";
  const trimmed = raw.replace(/\/+$/, "");
  if (!trimmed) return "/api";
  if (/\/api$/i.test(trimmed)) return trimmed;
  return `${trimmed}/api`;
}

export const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: { "Content-Type": "application/json" },
  timeout: 120_000,
});

// --- Types (aligned with FastAPI `main.py` response models) ---

export interface TireResponse {
  id: number;
  brand: string | null;
  tire_type: string | null;
  model: string;
  size: string;
  vehicle: string;
  price: number | null;
  previous_price: number | null;
  stock_available: number;
  fuel_rating: string | null;
  wet_performance: string | null;
  noise_rating: string | null;
  image_url: string | null;
  product_url: string | null;
  last_updated: string;
  price_drop_percentage: number | null;
}

export interface DashboardStats {
  total_tires: number;
  updated_today: number;
  updated_this_week: number;
  all_scrapeing: boolean;
  last_job_status: string | null;
  last_job_time: string | null;
}

export interface JobLogResponse {
  id: number;
  job_type: string;
  start_time: string;
  end_time: string | null;
  records_inserted: number;
  records_updated: number;
  errors: string | null;
  status: string;
}

export interface RefreshConfigResponse {
  id: number;
  tire_size: string;
  is_priority: boolean;
  refresh_interval_days: number;
  last_refresh: string | null;
  next_refresh: string | null;
}

export interface RefreshConfigCreate {
  tire_size: string;
  is_priority?: boolean;
  refresh_interval_days?: number;
}

export interface BrandOption {
  id: number;
  name: string;
}

export interface ScrapeStartResponse {
  message: string;
}

// --- Query param types ---

export interface GetTiresParams {
  width?: string;
  profile?: string;
  diameter?: string;
  load_index?: string;
  speed_index?: string;
  brand?: string;
  vehicle?: string;
  season?: string;
  price_drop_threshold?: number;
  skip?: number;
}

export interface GetPriceDropsParams {
  threshold?: number;
  limit?: number;
}

// --- GET ---

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>("/dashboard/stats");
  return data;
}

export async function fetchTires(
  params?: GetTiresParams
): Promise<TireResponse[]> {
  const { data } = await api.get<TireResponse[]>("/tires", { params });
  return data;
}

export async function fetchPriceDrops(
  params?: GetPriceDropsParams
): Promise<TireResponse[]> {
  const { data } = await api.get<TireResponse[]>("/tires/price-drops", {
    params,
  });
  return data;
}

export async function fetchJobLogs(limit = 20): Promise<JobLogResponse[]> {
  const { data } = await api.get<JobLogResponse[]>("/job-logs", {
    params: { limit },
  });
  return data;
}

export async function fetchRefreshConfigs(): Promise<RefreshConfigResponse[]> {
  const { data } = await api.get<RefreshConfigResponse[]>("/refresh-config");
  return data;
}

export async function fetchTireSizes(): Promise<string[]> {
  const { data } = await api.get<string[]>("/tire-sizes");
  return data;
}

export async function fetchVehicles(): Promise<string[]> {
  const { data } = await api.get<string[]>("/vehicles");
  return data;
}

export async function fetchBrands(): Promise<BrandOption[]> {
  const { data } = await api.get<BrandOption[]>("/brands");
  return data;
}

/** CSV download — use `downloadExportCsv()` or read blob yourself. */
export async function fetchExportCsvBlob(): Promise<Blob> {
  const { data } = await api.get<Blob>("/export/csv", {
    responseType: "blob",
  });
  return data;
}

// --- POST / DELETE ---

export async function createRefreshConfig(
  body: RefreshConfigCreate
): Promise<RefreshConfigResponse> {
  const { data } = await api.post<RefreshConfigResponse>(
    "/refresh-config",
    body
  );
  return data;
}

export async function deleteRefreshConfig(configId: number): Promise<void> {
  await api.delete(`/refresh-config/${configId}`);
}

export async function startFullScrape(): Promise<ScrapeStartResponse> {
  const { data } = await api.post<ScrapeStartResponse>("/scrape/scrape_start");
  return data;
}

export async function triggerManualScrape(): Promise<void> {
  await api.post("/scrape/manual");
}

// --- Helpers ---

/** Parallel dashboard panel data (stats + top price drops). */
export async function fetchDashboardData(options?: {
  priceDropLimit?: number;
  priceDropThreshold?: number;
}) {
  const [stats, priceDrops] = await Promise.all([
    fetchDashboardStats(),
    fetchPriceDrops({
      limit: options?.priceDropLimit ?? 10,
      threshold: options?.priceDropThreshold ?? 10,
    }),
  ]);
  return { stats, priceDrops };
}

/** Backwards-compatible alias used by older code. */
export async function fetchStats(): Promise<DashboardStats> {
  return fetchDashboardStats();
}

/** Trigger browser download of exported CSV. */
export async function downloadExportCsv(filename = "tire_data.csv") {
  const blob = await fetchExportCsvBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Raw GET for future use (custom headers, etc.). */
export async function apiGet<T>(
  path: string,
  config?: AxiosRequestConfig
): Promise<T> {
  const { data } = await api.get<T>(path, config);
  return data;
}
