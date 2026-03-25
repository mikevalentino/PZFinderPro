import React, { useState, useEffect } from "react";
import { useApi } from "../hooks/useApi.js";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function CalendarView() {
  const { data: routes } = useApi("/routes");
  const { data: pairs } = useApi("/pairs");
  const [selectedPair, setSelectedPair] = useState(null); // { route_id, origin, destination }
  const [calData, setCalData] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [dayResults, setDayResults] = useState([]);
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  // Build list of all origin→dest pairs from enabled routes
  const allPairs = (routes || []).filter(r => r.enabled).flatMap(r =>
    r.destinations.split(",").map(d => ({ route_id: r.id, origin: r.origin, destination: d.trim() }))
  );

  useEffect(() => {
    if (allPairs.length > 0 && !selectedPair) setSelectedPair(allPairs[0]);
  }, [allPairs.length]);

  useEffect(() => {
    if (!selectedPair) return;
    fetch(`/api/calendar/${selectedPair.route_id}/${selectedPair.destination}`).then(r => r.json()).then(setCalData);
  }, [selectedPair?.route_id, selectedPair?.destination]);

  const loadDay = async (date) => {
    setSelectedDate(date);
    const res = await fetch(`/api/results?route_id=${selectedPair.route_id}&destination=${selectedPair.destination}&start_date=${date}&end_date=${date}`);
    setDayResults(await res.json());
  };

  const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
  const firstDow = new Date(viewMonth.year, viewMonth.month, 1).getDay();
  const monthName = new Date(viewMonth.year, viewMonth.month).toLocaleString("default", { month: "long", year: "numeric" });

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const getDateStr = (day) => {
    if (!day) return "";
    return `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };

  const getCellColor = (day) => {
    if (!day || !calData) return "";
    const ds = getDateStr(day);
    if (calData.pzDates?.includes(ds)) return "bg-success/20 text-green-400 border-success/30";
    if (calData.scannedDates?.includes(ds)) return "bg-white/5 text-gray-500";
    return "text-gray-600";
  };

  const prevMonth = () => setViewMonth(v => v.month === 0 ? { year: v.year - 1, month: 11 } : { ...v, month: v.month - 1 });
  const nextMonth = () => setViewMonth(v => v.month === 11 ? { year: v.year + 1, month: 0 } : { ...v, month: v.month + 1 });

  const isPairSelected = (p) => selectedPair?.route_id === p.route_id && selectedPair?.destination === p.destination;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {allPairs.length === 0 ? (
        <p className="text-center text-gray-500 py-12 text-sm">No active routes. Add routes in Settings.</p>
      ) : (
        <>
          {/* Pair selector */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {allPairs.map((p, i) => (
              <button
                key={`${p.route_id}-${p.destination}`}
                onClick={() => { setSelectedPair(p); setSelectedDate(null); setCalData(null); }}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isPairSelected(p) ? "bg-brand text-white" : "bg-surface text-gray-400"
                }`}
              >
                {p.origin}→{p.destination}
              </button>
            ))}
          </div>

          {/* Month nav */}
          <div className="flex items-center justify-between">
            <button onClick={prevMonth} className="p-1 text-gray-400 hover:text-gray-200"><ChevronLeft className="w-5 h-5" /></button>
            <h3 className="text-sm font-semibold text-gray-200">{monthName}</h3>
            <button onClick={nextMonth} className="p-1 text-gray-400 hover:text-gray-200"><ChevronRight className="w-5 h-5" /></button>
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <div key={d} className="text-xs text-gray-600 py-1">{d}</div>
            ))}
            {cells.map((day, i) => (
              <button
                key={i}
                disabled={!day}
                onClick={() => day && loadDay(getDateStr(day))}
                className={`aspect-square rounded-lg text-xs font-medium flex items-center justify-center transition-colors border border-transparent ${
                  getCellColor(day)
                } ${day ? "hover:border-brand/50 cursor-pointer" : ""} ${
                  selectedDate === getDateStr(day) ? "!border-brand ring-1 ring-brand" : ""
                }`}
              >
                {day || ""}
              </button>
            ))}
          </div>

          {/* Legend */}
          <div className="flex gap-4 justify-center text-xs text-gray-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-success/20 border border-success/30" /> PZ Found</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-white/5" /> No PZ</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded border border-white/10" /> Not Scanned</span>
          </div>

          {/* Day details */}
          {selectedDate && (
            <div className="bg-surface rounded-xl p-4 border border-white/5">
              <h4 className="text-sm font-semibold text-gray-300 mb-2">
                {selectedPair?.origin}→{selectedPair?.destination} · {selectedDate}
              </h4>
              {dayResults.length === 0 ? (
                <p className="text-xs text-gray-500">No PZ availability on this date.</p>
              ) : (
                <div className="space-y-2">
                  {dayResults.map((r, i) => (
                    <div key={i} className="flex items-center justify-between bg-surface-light rounded-lg px-3 py-2">
                      <div>
                        <span className="text-sm font-medium">{r.flight_number}</span>
                        {r.departure_time && <span className="text-xs text-gray-500 ml-2">{r.departure_time} → {r.arrival_time}</span>}
                      </div>
                      <span className={`text-sm font-bold ${r.pz_seats >= 2 ? "text-green-400" : "text-brand-glow"}`}>
                        {r.pz_seats} PZ
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
