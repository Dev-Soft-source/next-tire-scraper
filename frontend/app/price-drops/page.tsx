"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import DashboardLayout from "@/app/ui/dashboard/layout";
import PriceDropsView, {
  type PriceDropFilters,
} from "@/app/ui/dashboard/price-drops-view";
import { fetchPriceDrops, type TireResponse } from "@/app/lib/data";

const defaultFilters: PriceDropFilters = {
  threshold: 10,
  limit: 50,
};

export default function PriceDropsPage() {
  const [priceDrops, setPriceDrops] = useState<TireResponse[]>([]);
  const [filters, setFilters] = useState<PriceDropFilters>(defaultFilters);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    const f = filtersRef.current;
    try {
      const data = await fetchPriceDrops({
        threshold: f.threshold,
        limit: f.limit,
      });
      setPriceDrops(data);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not load price drops";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFiltersChange = (next: Partial<PriceDropFilters>) => {
    setFilters((prev) => ({ ...prev, ...next }));
  };

  const handleApplyFilters = () => {
    void load();
  };

  return (
    <DashboardLayout>
      <PriceDropsView
        priceDrops={priceDrops}
        filters={filters}
        loading={loading}
        error={error}
        onFiltersChange={handleFiltersChange}
        onApplyFilters={handleApplyFilters}
        onRefresh={load}
      />
    </DashboardLayout>
  );
}
