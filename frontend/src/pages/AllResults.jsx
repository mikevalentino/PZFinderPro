import React, { useState } from "react";
import { useApi, apiDelete } from "../hooks/useApi.js";
import { Trash2, AlertTriangle } from "lucide-react";

export default function AllResults() {
  const { data: results, loading, refetch } = useApi("/results?sort_by=date&sort_dir=asc");
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState("asc");
  const [showConfirm, setShowConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);

  const sorted = [...(results || [])].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    if (sortBy === "pz_seats") return (a.pz_seats - b.pz_seats) * dir;
    return (a[sortBy] || "").localeCompare(b[sortBy] || "") * dir;
  });

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir("asc"); }
  };

  const clearAll = async () => {
    setClearing(true);
    await apiDelete("/results/clear");
    setShowConfirm(false);
    setClearing(false);
    refetch();
  };

  const SortTh = ({ col, children }) => (
    <th
      className="px-3 py-2 text-left cursor-pointer hover:text-gray-200 select-none text-xs"
      onClick={() => toggleSort(col)}
    >
      <span className={sortBy === col ? "text-brand" : ""}>{children}</span>
      {sortBy === col && <span className="ml-0.5">{sortDir === "asc" ? "↑" : "↓"}</span>}
    </th>
  );

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-300">All PZ Results</h2>
          <p className="text-xs text-gray-500">{sorted.length} total hit{sorted.length !== 1 ? "s" : ""}</p>
        </div>
        <button
          onClick={() => setShowConfirm(true)}
          className="text-xs text-gray-500 hover:text-red-400 flex items-center gap-1 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear All
        </button>
      </div>

      {/* Confirmation dialog */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4">
          <div className="bg-surface-light rounded-xl p-5 max-w-sm w-full border border-white/10 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-warn shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-gray-200">Clear all results?</h3>
                <p className="text-xs text-gray-400 mt-1">This will permanently delete all {sorted.length} PZ results from the database. This cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 rounded-lg text-sm text-gray-400 hover:text-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={clearAll}
                disabled={clearing}
                className="px-4 py-2 rounded-lg text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 font-medium transition-colors"
              >
                {clearing ? "Clearing..." : "Delete All"}
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-center text-gray-500 py-8">Loading...</p>
      ) : sorted.length === 0 ? (
        <div className="text-center text-gray-500 py-12">
          <p className="text-sm">No results yet</p>
          <p className="text-xs mt-1">Run a scan to find PZ availability</p>
        </div>
      ) : (
        <div className="bg-surface rounded-xl overflow-hidden border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 border-b border-white/5">
                <SortTh col="date">Date</SortTh>
                <SortTh col="origin">Route</SortTh>
                <SortTh col="flight_number">Flight</SortTh>
                <SortTh col="departure_time">Dep</SortTh>
                <SortTh col="arrival_time">Arr</SortTh>
                <SortTh col="pz_seats">PZ</SortTh>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => (
                <tr key={i} className={`border-b border-white/5 ${r.pz_seats >= 2 ? "bg-success/10" : ""}`}>
                  <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{r.date}</td>
                  <td className="px-3 py-2.5 text-xs whitespace-nowrap">{r.origin}→{r.destination}</td>
                  <td className="px-3 py-2.5 text-xs">{r.flight_number}</td>
                  <td className="px-3 py-2.5 text-xs text-gray-400">{r.departure_time || "—"}</td>
                  <td className="px-3 py-2.5 text-xs text-gray-400">{r.arrival_time || "—"}</td>
                  <td className="px-3 py-2.5">
                    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                      r.pz_seats >= 2 ? "bg-success/20 text-green-400" : "bg-brand/20 text-brand-glow"
                    }`}>
                      {r.pz_seats}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
