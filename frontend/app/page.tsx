"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import DashboardLayout from "@/app/ui/dashboard/layout";
import DashboardHome from "@/app/ui/dashboard/dashboard-home";
import {
  fetchDashboardData,
  startFullScrape,
  type DashboardStats,
  type TireResponse,
} from "@/app/lib/data";

export default function Home() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [priceDrops, setPriceDrops] = useState<TireResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scrapeBusy, setScrapeBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await fetchDashboardData({
        priceDropLimit: 10,
        priceDropThreshold: 10,
      });
      setStats(data.stats);
      setPriceDrops(data.priceDrops);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not load dashboard data";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleScrape = async () => {
    if (stats?.all_scrapeing) return;
    try {
      setScrapeBusy(true);
      toast.info("Starting scrape…");
      await startFullScrape();
      toast.success("Scrape started");
      await load();
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not start scrape";
      toast.error(msg);
    } finally {
      setScrapeBusy(false);
    }
  };

  return (
    <DashboardLayout>
      <DashboardHome
        stats={stats}
        priceDrops={priceDrops}
        loading={loading}
        error={error}
        scrapeBusy={scrapeBusy}
        onLoad={load}
        onScrape={handleScrape}
      />
    </DashboardLayout>
  );
}
