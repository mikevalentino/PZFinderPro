import React, { useState } from "react";
import { useApi, apiPost } from "../hooks/useApi.js";
import { Plane, Clock, Search, Zap, RefreshCw } from "lucide-react";

export default function Dashboard() {
  const { data: results, loading: loadingResults, refetch: refetchResults } = useApi("/results");
  const { data: status, refetch: refetchStatus } = useApi("/scan/status");
  const { data: routes } = useApi("/routes");
  const { data: pairs } = useApi("/pairs");
  const [scanning, setScanning] = useState(false);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState("desc");
  const [filterPair, setFilterPair] = useState(""); // "routeId|destination"

  const startScan = async () => {
    setScanning(true);
    await apiPost("/scan/start");
    const poll = setInterval(async () => {
      const s = await fetch("/api/scan/status").then(r => r.json());
      refetchStatus();
      if (!s.isRunning) {
        clearInterval(poll);
        setScanning(false);
        refetchResults();
      }
    }, 5000);
  };

  const totalHits = results?.length || 0;
  // Count unique origin→dest pairs being monitored
  const pairCount = routes?.reduce((acc, r) => {
    if (!r.enabled) return acc;
    return acc + r.destinations.split(",").length;
  }, 0) || 0;
  const lastScan = status?.lastRun?.finished_at;
  const nextScanHours = 24;

  const filtered = (results || []).filter(r => {
    if (!filterPair) return true;
    const [rid, dest] = filterPair.split("|");
    return r.route_id === rid && r.destination === dest;
  });

  const sorted = [...filtered].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    if (sortBy === "pz_seats") return (a.pz_seats - b.pz_seats) * dir;
    return (a[sortBy] || "").localeCompare(b[sortBy] || "") * dir;
  });

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir("asc"); }
  };

  // Group results by origin→destination for grouped display
  const grouped = {};
  for (const r of sorted) {
    const key = `${r.origin}→${r.destination}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(r);
  }

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* Scan Now */}
      <button
        onClick={startScan}
        disabled={scanning || status?.isRunning}
        className="w-full bg-brand hover:bg-brand-dim disabled:opacity-50 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
      >
        {scanning || status?.isRunning ? (
          <><RefreshCw className="w-4 h-4 animate-spin" /> Scanning...</>
        ) : (
          <><Zap className="w-4 h-4" /> Scan Now</>
        )}
      </button>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card icon={<Plane className="w-4 h-4" />} label="PZ Hits" value={totalHits} />
        <Card icon={<Search className="w-4 h-4" />} label="Pairs" value={pairCount} />
        <Card icon={<Clock className="w-4 h-4" />} label="Last Scan" value={lastScan ? new Date(lastScan).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Never"} small />
        <Card icon={<Clock className="w-4 h-4" />} label="Next Scan" value={`~${nextScanHours}h`} small />
      </div>

      {/* Progress bars */}
      {status?.progress?.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-400">Scan Progress</h3>
          {status.progress.map((p) => (
            <div key={`${p.route_id}-${p.destination}`} className="bg-surface rounded-lg p-3">
              <div className="flex justify-between text-xs text-gray-400 mb-1">
                <span>{p.origin}→{p.destination}</span>
                <span>{p.dates_scanned}/{p.total_dates}</span>
              </div>
              <div className="h-1.5 bg-surface-lighter rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand rounded-full transition-all"
                  style={{ width: `${p.total_dates ? (p.dates_scanned / p.total_dates) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filter by pair */}
      {pairs?.length > 0 && (
        <select
          value={filterPair}
          onChange={(e) => setFilterPair(e.target.value)}
          className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-200"
        >
          <option value="">All Routes</option>
          {pairs.map((p) => (
            <option key={`${p.route_id}|${p.destination}`} value={`${p.route_id}|${p.destination}`}>
              {p.origin}→{p.destination}
            </option>
          ))}
        </select>
      )}

      {/* Results grouped by route pair */}
      {loadingResults ? (
        <p className="text-center text-gray-500 py-8">Loading...</p>
      ) : sorted.length === 0 ? (
        <div className="text-center text-gray-500 py-12">
          <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No PZ availability found yet</p>
          <p className="text-xs mt-1">Add routes in Settings and run a scan</p>
        </div>
      ) : (
        Object.entries(grouped).map(([pairLabel, rows]) => (
          <div key={pairLabel} className="bg-surface rounded-xl overflow-hidden border border-white/5">
            <div className="px-3 py-2 bg-surface-light border-b border-white/5">
              <span className="text-xs font-semibold text-brand">{pairLabel}</span>
              <span className="text-xs text-gray-500 ml-2">{rows.length} hit{rows.length !== 1 ? "s" : ""}</span>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-400 text-xs border-b border-white/5">
                  <Th onClick={() => toggleSort("date")} active={sortBy === "date"}>Date</Th>
                  <Th onClick={() => toggleSort("flight_number")}>Flight</Th>
                  <Th>Times</Th>
                  <Th onClick={() => toggleSort("pz_seats")} active={sortBy === "pz_seats"}>PZ</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={`border-b border-white/5 ${r.pz_seats >= 2 ? "bg-success/10" : ""}`}>
                    <td className="px-3 py-2.5 font-mono text-xs">{r.date}</td>
                    <td className="px-3 py-2.5 text-xs">{r.flight_number}</td>
                    <td className="px-3 py-2.5 text-xs text-gray-500">
                      {r.departure_time ? `${r.departure_time}–${r.arrival_time}` : "—"}
                    </td>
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
        ))
      )}
    </div>
  );
}

function Card({ icon, label, value, small }) {
  return (
    <div className="bg-surface rounded-xl p-3 border border-white/5">
      <div className="flex items-center gap-1.5 text-gray-400 text-xs mb-1">{icon}{label}</div>
      <div className={`font-bold ${small ? "text-sm" : "text-2xl"} text-gray-100`}>{value}</div>
    </div>
  );
}

function Th({ children, onClick, active }) {
  return (
    <th className="px-3 py-2 text-left cursor-pointer hover:text-gray-200 select-none" onClick={onClick}>
      <span className={active ? "text-brand" : ""}>{children}</span>
    </th>
  );
}
