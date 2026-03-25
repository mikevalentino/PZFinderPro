import React, { useState, useEffect } from "react";
import { useApi, apiPost, apiPut, apiDelete } from "../hooks/useApi.js";
import { Plus, Trash2, Save, Eye, EyeOff, ToggleLeft, ToggleRight, X } from "lucide-react";

export default function Settings() {
  const { data: config, refetch: refetchConfig } = useApi("/config");
  const { data: routes, refetch: refetchRoutes } = useApi("/routes");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [freq, setFreq] = useState("24");
  const [saving, setSaving] = useState(false);

  const [newOrigin, setNewOrigin] = useState("");
  const [newDestInput, setNewDestInput] = useState("");
  const [newDests, setNewDests] = useState([]);
  const [newStart, setNewStart] = useState("");
  const [newEnd, setNewEnd] = useState("");

  useEffect(() => {
    if (config) {
      setUsername(config.username || "");
      setFreq(config.scanFrequency || "24");
    }
  }, [config]);

  const saveConfig = async () => {
    setSaving(true);
    await apiPost("/config", { username, password, scanFrequency: freq });
    setPassword("");
    refetchConfig();
    setSaving(false);
  };

  const addDestTag = () => {
    const code = newDestInput.trim().toUpperCase();
    if (code.length === 3 && !newDests.includes(code)) {
      setNewDests([...newDests, code]);
    }
    setNewDestInput("");
  };

  const handleDestKeyDown = (e) => {
    if (e.key === "Enter" || e.key === "," || e.key === " ") {
      e.preventDefault();
      addDestTag();
    }
    if (e.key === "Backspace" && newDestInput === "" && newDests.length > 0) {
      setNewDests(newDests.slice(0, -1));
    }
  };

  const removeDest = (code) => setNewDests(newDests.filter(d => d !== code));

  const addRoute = async () => {
    if (!newOrigin || newDests.length === 0 || !newStart || !newEnd) return;
    await apiPost("/routes", { origin: newOrigin, destinations: newDests, start_date: newStart, end_date: newEnd });
    setNewOrigin(""); setNewDests([]); setNewDestInput(""); setNewStart(""); setNewEnd("");
    refetchRoutes();
  };

  const toggleRoute = async (route) => {
    await apiPut(`/routes/${route.id}`, { enabled: !route.enabled });
    refetchRoutes();
  };

  const deleteRoute = async (id) => {
    await apiDelete(`/routes/${id}`);
    refetchRoutes();
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Credentials */}
      <section className="bg-surface rounded-xl p-4 border border-white/5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-300">United Credentials</h2>
        <input
          type="text"
          placeholder="MileagePlus number or email"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full bg-surface-light border border-white/10 rounded-lg px-3 py-2.5 text-sm placeholder-gray-500"
        />
        <div className="relative">
          <input
            type={showPass ? "text" : "password"}
            placeholder={config?.hasPassword ? "••••••••  (saved)" : "Password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-surface-light border border-white/10 rounded-lg px-3 py-2.5 text-sm placeholder-gray-500 pr-10"
          />
          <button onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">
            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <p className="text-xs text-gray-600">Stored locally on this server. Never sent externally.</p>
      </section>

      {/* Scan Frequency */}
      <section className="bg-surface rounded-xl p-4 border border-white/5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-300">Scan Frequency</h2>
        <div className="flex gap-2">
          {["6", "12", "24"].map((h) => (
            <button
              key={h}
              onClick={() => setFreq(h)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                freq === h ? "bg-brand text-white" : "bg-surface-light text-gray-400 hover:text-gray-200"
              }`}
            >
              {h}h
            </button>
          ))}
        </div>
      </section>

      <button
        onClick={saveConfig}
        disabled={saving}
        className="w-full bg-brand hover:bg-brand-dim text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
      >
        <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Settings"}
      </button>

      {/* Routes */}
      <section className="bg-surface rounded-xl p-4 border border-white/5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-300">Routes</h2>

        {/* Add route form */}
        <div className="space-y-2">
          <input placeholder="Origin (e.g. FRA)" value={newOrigin} onChange={e => setNewOrigin(e.target.value)}
            className="w-full bg-surface-light border border-white/10 rounded-lg px-3 py-2 text-sm placeholder-gray-500 uppercase" maxLength={3} />
          
          {/* Multi-destination input */}
          <div className="bg-surface-light border border-white/10 rounded-lg px-2 py-1.5 flex flex-wrap gap-1.5 items-center min-h-[38px]">
            {newDests.map((d) => (
              <span key={d} className="inline-flex items-center gap-1 bg-brand/20 text-brand-glow text-xs font-medium px-2 py-1 rounded-md">
                {d}
                <button onClick={() => removeDest(d)} className="hover:text-white"><X className="w-3 h-3" /></button>
              </span>
            ))}
            <input
              placeholder={newDests.length === 0 ? "Destinations (e.g. EWR, JFK, IAD)" : "Add more..."}
              value={newDestInput}
              onChange={e => setNewDestInput(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 3))}
              onKeyDown={handleDestKeyDown}
              onBlur={addDestTag}
              className="bg-transparent text-sm placeholder-gray-500 outline-none flex-1 min-w-[80px] py-1 uppercase"
            />
          </div>
          <p className="text-xs text-gray-600">Type a 3-letter airport code and press Enter or comma to add</p>

          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={newStart} onChange={e => setNewStart(e.target.value)}
              className="bg-surface-light border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-300" />
            <input type="date" value={newEnd} onChange={e => setNewEnd(e.target.value)}
              className="bg-surface-light border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-300" />
          </div>
        </div>
        <button onClick={addRoute}
          className="w-full bg-surface-lighter hover:bg-surface-light text-gray-300 py-2 rounded-lg text-sm flex items-center justify-center gap-1.5 transition-colors">
          <Plus className="w-4 h-4" /> Add Route
        </button>

        {/* Route list */}
        <div className="space-y-2 mt-2">
          {(routes || []).map((r) => {
            const dests = r.destinations.split(",");
            return (
              <div key={r.id} className="flex items-center gap-2 bg-surface-light rounded-lg px-3 py-2.5">
                <button onClick={() => toggleRoute(r)} className="shrink-0">
                  {r.enabled ? <ToggleRight className="w-6 h-6 text-brand" /> : <ToggleLeft className="w-6 h-6 text-gray-600" />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${r.enabled ? "text-gray-200" : "text-gray-500"}`}>
                    {r.origin} → {dests.join(", ")}
                  </div>
                  <div className="text-xs text-gray-500">{r.start_date} – {r.end_date} · {dests.length} dest{dests.length > 1 ? "s" : ""}</div>
                </div>
                <button onClick={() => deleteRoute(r.id)} className="text-gray-600 hover:text-red-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
          {(!routes || routes.length === 0) && (
            <p className="text-xs text-gray-600 text-center py-4">No routes configured yet</p>
          )}
        </div>
      </section>
    </div>
  );
}
