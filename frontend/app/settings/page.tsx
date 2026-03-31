"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import DashboardLayout from "@/app/ui/dashboard/layout";
import SettingsView, {
  type SettingsFormState,
} from "@/app/ui/dashboard/settings-view";
import {
  fetchRefreshConfigs,
  createRefreshConfig,
  deleteRefreshConfig,
  type RefreshConfigResponse,
} from "@/app/lib/data";

export default function SettingsPage() {
  const [configs, setConfigs] = useState<RefreshConfigResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await fetchRefreshConfigs();
      setConfigs(data);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not load refresh settings";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (payload: SettingsFormState) => {
    setSaving(true);
    try {
      const created = await createRefreshConfig({
        tire_size: payload.tire_size,
        is_priority: payload.is_priority,
        refresh_interval_days: payload.refresh_interval_days,
      });
      toast.success(`Saved configuration for ${created.tire_size}`);
      await load();
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not save configuration";
      toast.error(msg);
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this refresh configuration?")) return;
    setDeletingId(id);
    try {
      await deleteRefreshConfig(id);
      toast.success("Configuration deleted");
      await load();
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not delete configuration";
      toast.error(msg);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardLayout>
      <SettingsView
        configs={configs}
        loading={loading}
        error={error}
        saving={saving}
        deletingId={deletingId}
        onLoad={load}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </DashboardLayout>
  );
}
