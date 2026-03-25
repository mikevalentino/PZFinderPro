import React from "react";
import { useApi } from "../hooks/useApi.js";
import { Clock, CheckCircle, XCircle, Loader } from "lucide-react";

export default function ScanLog() {
  const { data: logs, loading } = useApi("/scan/log");

  if (loading) return <p className="text-center text-gray-500 py-8">Loading...</p>;

  return (
    <div className="space-y-2 max-w-2xl mx-auto">
      <h2 className="text-sm font-semibold text-gray-400 mb-3">Scan History</h2>
      {(!logs || logs.length === 0) ? (
        <p className="text-center text-gray-600 py-12 text-sm">No scans recorded yet.</p>
      ) : (
        logs.map((log) => (
          <div key={log.id} className="bg-surface rounded-xl p-3 border border-white/5 flex items-start gap-3">
            {log.status === "completed" ? (
              <CheckCircle className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
            ) : log.status === "running" ? (
              <Loader className="w-5 h-5 text-brand animate-spin shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-200 capitalize">{log.status}</span>
                <span className="text-xs text-gray-500">{new Date(log.started_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                {log.dates_scanned} dates scanned · {log.pz_hits} PZ hits
              </div>
              {log.error && <div className="text-xs text-red-400 mt-1 truncate">{log.error}</div>}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
