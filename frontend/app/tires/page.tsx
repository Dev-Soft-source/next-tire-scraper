"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import DashboardLayout from "@/app/ui/dashboard/layout";
import TiresView, {
  type TireFilters,
} from "@/app/ui/dashboard/tires-view";
import {
  fetchTires,
  fetchBrands,
  downloadExportCsv,
  type TireResponse,
  type BrandOption,
} from "@/app/lib/data";

const defaultFilters: TireFilters = {
  brand: "",
  width: "",
  profile: "",
  diameter: "",
};

export default function TiresPage() {
  const [tires, setTires] = useState<TireResponse[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [filters, setFilters] = useState<TireFilters>(defaultFilters);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    const f = filtersRef.current;
    try {
      const data = await fetchTires({
        brand: f.brand || undefined,
        width: f.width || undefined,
        profile: f.profile || undefined,
        diameter: f.diameter || undefined,
        skip: 0,
      });
      setTires(data);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not load tires";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void fetchBrands()
      .then(setBrands)
      .catch(() => {
        /* optional: toast */
      });
  }, []);

  const handleFiltersChange = (next: Partial<TireFilters>) => {
    setFilters((prev) => ({ ...prev, ...next }));
  };

  const handleApplyFilters = () => {
    void load();
  };

  const handleExportCsv = async () => {
    try {
      toast.info("Downloading CSV…");
      await downloadExportCsv();
      toast.success("Download started");
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not export CSV";
      toast.error(msg);
    }
  };

  return (
    <DashboardLayout>
      <TiresView
        tires={tires}
        brands={brands}
        filters={filters}
        loading={loading}
        error={error}
        onFiltersChange={handleFiltersChange}
        onApplyFilters={handleApplyFilters}
        onRefresh={load}
        onExportCsv={handleExportCsv}
      />
    </DashboardLayout>
  );
}
