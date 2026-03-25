# United PZ Scanner

Automated scanner for United Airlines PZ (upgrade) fare class availability. Uses Playwright to automate a real Chrome browser, bypassing Akamai bot protection.

## Features

- 🔍 Scans United.com for PZ upgrade availability across routes and date ranges
- 📊 Dashboard with summary cards, filterable results table
- 📅 Calendar view color-coded by PZ availability
- ⏰ Scheduled scans via cron (6h / 12h / 24h)
- 📱 Mobile-first dark UI

## Deploy to Railway

1. Fork/push this repo to GitHub
2. Create a new Railway project → "Deploy from GitHub repo"
3. Railway will auto-detect the `railway.json` and `Dockerfile`
4. Deploy! The app will be available on your Railway-provided URL
5. Open the app → Settings → enter your United MileagePlus credentials and add routes

## Run Locally

```bash
npm install
npm run dev
```

The Express API runs on port 3000, the Vite dev server on port 5173 (with API proxy).

For production:

```bash
npm install
npm start
```

## Architecture

```
├── src/
│   ├── server.js          # Express server + cron scheduler
│   ├── db/database.js     # SQLite schema + connection
│   ├── routes/api.js      # REST API endpoints
│   └── scraper/scanner.js # Playwright-based United.com scraper
├── frontend/              # React + Tailwind SPA
├── Dockerfile             # Production image with Chromium
└── railway.json           # Railway deployment config
```

## How It Works

1. Logs into United.com with your MileagePlus credentials
2. Enables Expert Mode (shows fare class codes)
3. Searches each route+date combination
4. Scrapes results for PZ fare class availability
5. Stores hits in SQLite
6. Caps at 20 date searches per run, resumes where it left off

## Security Note

Your United credentials are stored in the SQLite database on your server. They are never sent anywhere except to united.com for login. Deploy on infrastructure you control.
