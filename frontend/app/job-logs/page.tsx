"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import DashboardLayout from "@/app/ui/dashboard/layout";
import JobLogsView from "@/app/ui/dashboard/job-logs-view";
import { fetchJobLogs, type JobLogResponse } from "@/app/lib/data";

const DEFAULT_LIMIT = 50;

export default function JobLogsPage() {
  const [logs, setLogs] = useState<JobLogResponse[]>([]);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const limitRef = useRef(limit);
  limitRef.current = limit;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await fetchJobLogs(limitRef.current);
      setLogs(data);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Could not load job logs";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleApplyLimit = () => {
    void load();
  };

  return (
    <DashboardLayout>
      <JobLogsView
        logs={logs}
        limit={limit}
        loading={loading}
        error={error}
        onLimitChange={setLimit}
        onApplyLimit={handleApplyLimit}
        onRefresh={load}
      />
    </DashboardLayout>
  );
}
