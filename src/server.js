const express = require("express");
const cors = require("cors");
const path = require("path");
const cron = require("node-cron");
const db = require("./db/database");
const apiRoutes = require("./routes/api");
const { runScan } = require("./scraper/scanner");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// API routes
app.use("/api", apiRoutes);

// Serve frontend
const frontendPath = path.join(__dirname, "../frontend/dist");
app.use(express.static(frontendPath));
app.get("*", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

// Scheduled scanning
let currentCronJob = null;

function scheduleScan() {
  if (currentCronJob) currentCronJob.stop();

  const row = db.prepare("SELECT value FROM config WHERE key = 'scan_frequency'").get();
  const hours = parseInt(row?.value || "24");

  const cronExpr = `0 */${hours} * * *`;
  console.log(`[Cron] Scheduling scans every ${hours} hours (${cronExpr})`);

  currentCronJob = cron.schedule(cronExpr, () => {
    console.log("[Cron] Starting scheduled scan...");
    runScan();
  });
}

scheduleScan();

// Re-check schedule every 5 minutes in case user changed it
setInterval(scheduleScan, 5 * 60 * 1000);

app.listen(PORT, () => {
  console.log(`[Server] United PZ Scanner running on port ${PORT}`);
});
