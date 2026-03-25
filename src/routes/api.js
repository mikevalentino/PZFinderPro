const express = require("express");
const { v4: uuidv4 } = require("uuid");
const db = require("../db/database");
const { runScan, getStatus } = require("../scraper/scanner");

const router = express.Router();

// --- Config (credentials) ---
router.get("/config", (req, res) => {
  const username = db.prepare("SELECT value FROM config WHERE key = 'united_username'").get();
  const frequency = db.prepare("SELECT value FROM config WHERE key = 'scan_frequency'").get();
  res.json({
    username: username?.value || "",
    hasPassword: !!db.prepare("SELECT value FROM config WHERE key = 'united_password'").get()?.value,
    scanFrequency: frequency?.value || "24",
  });
});

router.post("/config", (req, res) => {
  const { username, password, scanFrequency } = req.body;
  if (username !== undefined)
    db.prepare("INSERT OR REPLACE INTO config (key, value) VALUES ('united_username', ?)").run(username);
  if (password !== undefined && password !== "")
    db.prepare("INSERT OR REPLACE INTO config (key, value) VALUES ('united_password', ?)").run(password);
  if (scanFrequency !== undefined)
    db.prepare("INSERT OR REPLACE INTO config (key, value) VALUES ('scan_frequency', ?)").run(String(scanFrequency));
  res.json({ success: true });
});

// --- Routes ---
router.get("/routes", (req, res) => {
  const routes = db.prepare("SELECT * FROM routes ORDER BY created_at DESC").all();
  res.json(routes);
});

router.post("/routes", (req, res) => {
  const { origin, destinations, start_date, end_date } = req.body;
  if (!origin || !destinations || !start_date || !end_date) {
    return res.status(400).json({ error: "All fields are required" });
  }
  // destinations can be comma-separated string or array
  const destStr = Array.isArray(destinations)
    ? destinations.map(d => d.trim().toUpperCase()).filter(Boolean).join(",")
    : destinations.split(",").map(d => d.trim().toUpperCase()).filter(Boolean).join(",");
  if (!destStr) return res.status(400).json({ error: "At least one destination is required" });

  const id = uuidv4();
  db.prepare("INSERT INTO routes (id, origin, destinations, start_date, end_date) VALUES (?, ?, ?, ?, ?)")
    .run(id, origin.toUpperCase(), destStr, start_date, end_date);
  res.json({ id, origin: origin.toUpperCase(), destinations: destStr, start_date, end_date, enabled: 1 });
});

router.put("/routes/:id", (req, res) => {
  const { origin, destinations, start_date, end_date, enabled } = req.body;
  const fields = [];
  const values = [];
  if (origin !== undefined) { fields.push("origin = ?"); values.push(origin.toUpperCase()); }
  if (destinations !== undefined) {
    const destStr = Array.isArray(destinations)
      ? destinations.map(d => d.trim().toUpperCase()).filter(Boolean).join(",")
      : destinations.split(",").map(d => d.trim().toUpperCase()).filter(Boolean).join(",");
    fields.push("destinations = ?"); values.push(destStr);
  }
  if (start_date !== undefined) { fields.push("start_date = ?"); values.push(start_date); }
  if (end_date !== undefined) { fields.push("end_date = ?"); values.push(end_date); }
  if (enabled !== undefined) { fields.push("enabled = ?"); values.push(enabled ? 1 : 0); }
  if (fields.length === 0) return res.status(400).json({ error: "No fields to update" });
  values.push(req.params.id);
  db.prepare(`UPDATE routes SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  res.json({ success: true });
});

router.delete("/routes/:id", (req, res) => {
  db.prepare("DELETE FROM routes WHERE id = ?").run(req.params.id);
  res.json({ success: true });
});

// --- Results ---
router.get("/results", (req, res) => {
  const { route_id, destination, start_date, end_date, sort_by, sort_dir } = req.query;
  let sql = "SELECT * FROM results WHERE 1=1";
  const params = [];
  if (route_id) { sql += " AND route_id = ?"; params.push(route_id); }
  if (destination) { sql += " AND destination = ?"; params.push(destination); }
  if (start_date) { sql += " AND date >= ?"; params.push(start_date); }
  if (end_date) { sql += " AND date <= ?"; params.push(end_date); }

  const allowedSorts = ["date", "flight_number", "pz_seats", "scanned_at", "destination", "origin", "departure_time", "arrival_time"];
  const sortCol = allowedSorts.includes(sort_by) ? sort_by : "date";
  const sortDirection = sort_dir === "asc" ? "ASC" : "DESC";
  sql += ` ORDER BY ${sortCol} ${sortDirection}`;

  res.json(db.prepare(sql).all(...params));
});

// --- Unique origin→destination pairs from results ---
router.get("/pairs", (req, res) => {
  const pairs = db.prepare(
    "SELECT DISTINCT r.id as route_id, r.origin, res.destination FROM results res JOIN routes r ON res.route_id = r.id ORDER BY r.origin, res.destination"
  ).all();
  res.json(pairs);
});

// --- Scan ---
router.get("/scan/status", (req, res) => {
  res.json(getStatus());
});

router.post("/scan/start", (req, res) => {
  runScan().then((result) => {
    console.log("[API] Scan finished:", result.status);
  });
  res.json({ status: "started" });
});

router.get("/scan/log", (req, res) => {
  const logs = db.prepare("SELECT * FROM scan_log ORDER BY id DESC LIMIT 50").all();
  res.json(logs);
});

// --- Calendar data ---
router.get("/calendar/:routeId/:destination", (req, res) => {
  const { routeId, destination } = req.params;
  const route = db.prepare("SELECT * FROM routes WHERE id = ?").get(routeId);
  if (!route) return res.status(404).json({ error: "Route not found" });

  const pzDates = db.prepare(
    "SELECT DISTINCT date FROM results WHERE route_id = ? AND destination = ? AND pz_seats > 0"
  ).all(routeId, destination).map(r => r.date);

  const scannedDates = db.prepare(
    "SELECT DISTINCT date FROM results WHERE route_id = ? AND destination = ?"
  ).all(routeId, destination).map(r => r.date);

  const progress = db.prepare("SELECT * FROM scan_progress WHERE route_id = ? AND destination = ?").get(routeId, destination);

  res.json({ route, destination, pzDates, scannedDates, progress });
});

// --- Clear all results ---
router.delete("/results/clear", (req, res) => {
  db.prepare("DELETE FROM results").run();
  res.json({ success: true });
});

module.exports = router;
