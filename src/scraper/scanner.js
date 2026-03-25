const { chromium } = require("playwright");
const db = require("../db/database");

let isRunning = false;
let currentBrowser = null;

function sleep(min, max) {
  const ms = Math.floor(Math.random() * (max - min + 1) + min) * 1000;
  return new Promise((r) => setTimeout(r, ms));
}

function getConfig(key) {
  const row = db.prepare("SELECT value FROM config WHERE key = ?").get(key);
  return row ? row.value : null;
}

function getEnabledRoutes() {
  return db.prepare("SELECT * FROM routes WHERE enabled = 1").all();
}

function getDateRange(startDate, endDate) {
  const dates = [];
  const current = new Date(startDate);
  const end = new Date(endDate);
  while (current <= end) {
    dates.push(current.toISOString().split("T")[0]);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

function getProgress(routeId, destination) {
  return db.prepare("SELECT * FROM scan_progress WHERE route_id = ? AND destination = ?").get(routeId, destination);
}

function updateProgress(routeId, destination, lastDate, datesScanned, totalDates, cycleComplete) {
  db.prepare(`
    INSERT OR REPLACE INTO scan_progress (route_id, destination, last_date_scanned, dates_scanned, total_dates, cycle_complete, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
  `).run(routeId, destination, lastDate, datesScanned, totalDates, cycleComplete ? 1 : 0);
}

function storeResult(routeId, origin, dest, date, flight, dep, arr, seats) {
  db.prepare(`
    INSERT INTO results (route_id, origin, destination, date, flight_number, departure_time, arrival_time, pz_seats)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(routeId, origin, dest, date, flight, dep, arr, seats);
}

async function login(page) {
  const username = getConfig("united_username");
  const password = getConfig("united_password");
  if (!username || !password) throw new Error("United credentials not configured");

  console.log("[Scanner] Navigating to United sign-in...");
  await page.goto("https://www.united.com/en/us/account/signin", { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(2, 4);

  await page.fill('input[id="loginId"], input[name="loginId"], input[type="text"]', username);
  await sleep(1, 2);
  await page.fill('input[id="password"], input[name="password"], input[type="password"]', password);
  await sleep(1, 2);

  await page.click('button[type="submit"]');
  await page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
  await sleep(3, 5);
  console.log("[Scanner] Login complete.");
}

async function enableExpertMode(page) {
  console.log("[Scanner] Checking Expert Mode...");
  await page.goto("https://www.united.com/en/us/account/preferences/search", { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(2, 4);

  const checkbox = await page.$('input[type="checkbox"][id*="expert"], input[type="checkbox"][name*="expert"]');
  if (checkbox) {
    const checked = await checkbox.isChecked();
    if (!checked) {
      await checkbox.check();
      await sleep(1, 2);
      const saveBtn = await page.$('button[type="submit"], button:has-text("Save")');
      if (saveBtn) await saveBtn.click();
      await sleep(2, 3);
      console.log("[Scanner] Expert Mode enabled.");
    } else {
      console.log("[Scanner] Expert Mode already enabled.");
    }
  } else {
    console.log("[Scanner] Expert Mode checkbox not found, continuing...");
  }
}

async function scrapeFlights(page, origin, dest, date) {
  const url = `https://www.united.com/en/us/fsr/choose-flights?f=${origin}&t=${dest}&d=${date}&sc=7&st=bestmatches&cbm=-1&cbm2=-1&ft=0&cp=0&tt=1&ct=0&px=1%2C0%2C0%2C0%2C0%2C0%2C0%2C0&taxng=1&clm=7&tqp=R`;
  
  console.log(`[Scanner] Searching ${origin}->${dest} on ${date}...`);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  
  const waitTime = Math.floor(Math.random() * 3 + 6);
  await new Promise((r) => setTimeout(r, waitTime * 1000));

  const hits = [];

  try {
    const cards = await page.$$('[class*="flight-card"], [class*="FlightCard"], [data-test*="flight"], .app-components-Shopping-FlightCardContainer');
    for (const card of cards) {
      const text = await card.innerText();
      const pzMatch = text.match(/PZ\s*(\d)/);
      if (pzMatch) {
        const flightMatch = text.match(/UA\s*(\d{1,4})/);
        const timeMatches = text.match(/(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm))/g);
        hits.push({
          flight: flightMatch ? `UA${flightMatch[1]}` : "Unknown",
          departure: timeMatches?.[0] || "",
          arrival: timeMatches?.[1] || "",
          pzSeats: parseInt(pzMatch[1]),
        });
      }
    }
  } catch (e) {
    console.log("[Scanner] Card scraping failed, trying fallback...");
  }

  if (hits.length === 0) {
    try {
      const bodyText = await page.evaluate(() => document.body.innerText);
      const regex = /UA\s*(\d{1,4})[^]*?PZ\s*(\d)/g;
      let match;
      while ((match = regex.exec(bodyText)) !== null) {
        hits.push({
          flight: `UA${match[1]}`,
          departure: "",
          arrival: "",
          pzSeats: parseInt(match[2]),
        });
      }
    } catch (e) {
      console.log("[Scanner] Fallback scraping also failed:", e.message);
    }
  }

  return hits;
}

async function runScan() {
  if (isRunning) {
    console.log("[Scanner] Scan already in progress, skipping.");
    return { status: "already_running" };
  }

  isRunning = true;
  const logId = db.prepare("INSERT INTO scan_log (started_at, status) VALUES (datetime('now'), 'running')").run().lastInsertRowid;

  let totalDatesScanned = 0;
  let totalPzHits = 0;

  try {
    const browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });
    currentBrowser = browser;

    const context = await browser.newContext({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    await login(page);
    await enableExpertMode(page);

    const routes = getEnabledRoutes();
    let globalDateCount = 0;
    const MAX_DATES = 20;

    for (const route of routes) {
      if (globalDateCount >= MAX_DATES) break;

      const destinations = route.destinations.split(",").map(d => d.trim()).filter(Boolean);
      const allDates = getDateRange(route.start_date, route.end_date);

      for (const dest of destinations) {
        if (globalDateCount >= MAX_DATES) break;

        const progress = getProgress(route.id, dest);

        let startIdx = 0;
        if (progress && !progress.cycle_complete && progress.last_date_scanned) {
          const lastIdx = allDates.indexOf(progress.last_date_scanned);
          if (lastIdx >= 0) startIdx = lastIdx + 1;
        }
        if (progress && progress.cycle_complete) startIdx = 0;

        const datesToScan = allDates.slice(startIdx);
        let routeDatesScanned = progress ? progress.dates_scanned : 0;

        for (const date of datesToScan) {
          if (globalDateCount >= MAX_DATES) break;

          const hits = await scrapeFlights(page, route.origin, dest, date);
          // Upsert: clear all old results for this route+dest+date, then insert fresh
          db.prepare("DELETE FROM results WHERE route_id = ? AND destination = ? AND date = ?").run(route.id, dest, date);
          for (const hit of hits) {
            storeResult(route.id, route.origin, dest, date, hit.flight, hit.departure, hit.arrival, hit.pzSeats);
            totalPzHits++;
          }

          routeDatesScanned++;
          globalDateCount++;
          totalDatesScanned++;

          const cycleComplete = routeDatesScanned >= allDates.length;
          updateProgress(route.id, dest, date, cycleComplete ? 0 : routeDatesScanned, allDates.length, cycleComplete);

          await sleep(3, 7);
        }
      }
    }

    await browser.close();
    currentBrowser = null;

    db.prepare("UPDATE scan_log SET finished_at = datetime('now'), dates_scanned = ?, pz_hits = ?, status = 'completed' WHERE id = ?")
      .run(totalDatesScanned, totalPzHits, logId);

    console.log(`[Scanner] Scan complete. ${totalDatesScanned} dates scanned, ${totalPzHits} PZ hits.`);
    return { status: "completed", datesScanned: totalDatesScanned, pzHits: totalPzHits };

  } catch (error) {
    console.error("[Scanner] Error:", error.message);
    if (currentBrowser) {
      await currentBrowser.close().catch(() => {});
      currentBrowser = null;
    }
    db.prepare("UPDATE scan_log SET finished_at = datetime('now'), status = 'error', error = ? WHERE id = ?")
      .run(error.message, logId);
    return { status: "error", error: error.message };
  } finally {
    isRunning = false;
  }
}

function getStatus() {
  const lastRun = db.prepare("SELECT * FROM scan_log ORDER BY id DESC LIMIT 1").get();
  const progress = db.prepare("SELECT sp.*, r.origin FROM scan_progress sp JOIN routes r ON sp.route_id = r.id").all();
  return { isRunning, lastRun: lastRun || null, progress };
}

module.exports = { runScan, getStatus, isRunning: () => isRunning };
