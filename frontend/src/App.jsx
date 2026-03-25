import React, { useState } from "react";
import Dashboard from "./pages/Dashboard.jsx";
import Settings from "./pages/Settings.jsx";
import CalendarView from "./pages/CalendarView.jsx";
import ScanLog from "./pages/ScanLog.jsx";
import AllResults from "./pages/AllResults.jsx";
import { Plane, Settings as SettingsIcon, BarChart3, Calendar, ScrollText, List } from "lucide-react";

const tabs = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "all", label: "All Results", icon: List },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "log", label: "Log", icon: ScrollText },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

export default function App() {
  const [tab, setTab] = useState("dashboard");

  return (
    <div className="min-h-screen bg-[#0f0f23] flex flex-col">
      <header className="bg-surface border-b border-white/10 px-4 py-3 flex items-center gap-3">
        <Plane className="w-6 h-6 text-brand" />
        <h1 className="text-lg font-bold tracking-tight">PZ Scanner</h1>
      </header>

      <main className="flex-1 overflow-auto p-4 pb-20">
        {tab === "dashboard" && <Dashboard />}
        {tab === "all" && <AllResults />}
        {tab === "calendar" && <CalendarView />}
        {tab === "log" && <ScanLog />}
        {tab === "settings" && <Settings />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-surface border-t border-white/10 flex justify-around py-2 z-50">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] transition-colors ${
              tab === t.id ? "text-brand" : "text-gray-500 hover:text-gray-300"
            }`}
          >
            <t.icon className="w-5 h-5" />
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
