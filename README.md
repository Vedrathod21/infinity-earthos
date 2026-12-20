# INFINITY EARTHOS

**The Planet's Digital Brain**  
Cloud Dynasty · Beyond Boundaries. Beyond Time.

An AI-powered digital twin of Earth combining live satellite hazard feeds, global atmospheric, marine, and agricultural telemetry, an interactive 3D orthographic globe, 12 specialist planetary intelligence agents, and a multi-domain What-If scenario simulator.

## What's Live Right Now

- **Interactive 3D Earth Digital Twin** (`public/globe.js`) built on real `world-atlas` `countries-110m` GeoJSON with live event plotting, solar terminator, drag rotation, zoom, layer filters, and click-to-probe coordinates.
- **Live Keyless Earth Observation Feeds** (`server/telemetry.js`):
  - **NASA EONET v3** — open wildfires, severe storms, floods, volcanoes, sea/lake ice.
  - **USGS Earthquake Hazards** — global M4.5+ earthquakes (24h).
  - **Open-Meteo Weather & Air Quality** — 6 global anchor stations + arbitrary point probing.
  - **Open-Meteo Marine** — 4 ocean zones (SST, wave height, wave period, ocean current).
  - **Open-Meteo Water & Agro** — 4 watershed/breadbasket basins (FAO ET₀, precip, water balance, soil moisture).
- **Command Console**: Transparent Environmental Health / Risk Pressure indices, searchable Signals feed, Regional Inspector, browser-saved **Watchlist** (`localStorage`), **Data Source Health & Provenance** table, and safe **CSV export** (`/api/export.csv`).
- **Domain Intelligence Center**: Tabbed views for Atmosphere, Ocean & Marine, Water & Agro, and side-by-side **Region Comparison**.
- **12 Specialist Planetary Intelligence Agents** (`server/agents.js`): Grounded strictly in real live telemetry slices with explicit scientific limitations (`POST /api/agents/:id/analyze`).
- **What-If & Stress Scenario Studio** (`POST /api/scenario`): Interactive climate perturbation modeling powered by Gemini (`gemini-helium`) via the server-side `@google/genai` Interactions API.
- **Security Hygiene** (`server/security.js`): Security headers, per-IP rate limiting, strict input validation, safe URL filtering, and CSV formula neutralization.

## Quick Start

```bash
npm install
npm test       # Runs core + platform unit tests (node:test)
npm run build  # Syntax-checks server and client modules
npm run dev    # Starts Express server on http://0.0.0.0:3000
```

## Environment Variables

Configure in **Settings > Secrets** (see `.env.example`):

- `GEMINI_API_KEY` — Required for AI Event Briefings (`/api/briefing`), 12-Agent Analysis (`/api/agents/:id/analyze`), and Scenario Studio (`/api/scenario`). Without this key, all live data feeds, 3D globe, domain tables, comparison, watchlists, and CSV export still operate normally and AI routes return HTTP 503 honestly.
- `PORT` — Optional server port override (defaults to `3000`).

## Documentation & Tests

- Architecture, source status, API reference, production upgrade path (PostgreSQL/PostGIS, Redis, RBAC), and 12 innovation roadmap items: see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
- Tests: `tests/earthos.test.js` (original 5 tests preserved) + `tests/platform.test.js` (security, CSV safety, rate limiting, 12-agent registry, telemetry summary indices).

## License

Proprietary — Cloud Dynasty / Infinity Dynasty.
