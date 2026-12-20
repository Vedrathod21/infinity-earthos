# ❓ Frequently Asked Questions (FAQ) — INFINITY EARTHOS

## General Questions

### What is INFINITY EARTHOS?
**INFINITY EARTHOS** (*The Planet's Digital Brain*, by **Cloud Dynasty**) is an interactive planetary intelligence platform and 3D digital twin of Earth. It combines real-time open Earth observation feeds (NASA EONET, USGS Earthquake Hazards, and Open-Meteo Weather/Air Quality/Marine/Agro/Geocoding) with deterministic geospatial analysis, an interactive environmental knowledge graph, and optional server-side Gemini AI synthesis.

### Why was this project created?
Environmental telemetry, hazard alerts, ocean conditions, water balance, and climate scenarios are usually scattered across disconnected agency dashboards. INFINITY EARTHOS was created to unify real-time observation, spatial correlation, transparent data provenance, and scenario exploration inside one cohesive command center.

### Who can use this project?
- Developers and students learning geospatial web apps, Express APIs, Canvas 3D globes, and safe AI integration.
- Environmental researchers and analysts exploring live open feeds and downloadable reports.
- Open-source contributors interested in planetary intelligence, climate informatics, and UI engineering.

> **Important Note:** INFINITY EARTHOS is an observation, research, and planning tool — not an official emergency warning authority. Always verify critical alerts with local civil-defense and meteorological agencies.

---

## Installation Questions

### How do I install this project?
1. Clone the repository:
   ```bash
   git clone https://github.com/Vedrathod21/infinity-earthos.git
   cd infinity-earthos
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. (Optional) Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to enable live Gemini AI briefings, agent analyses, and scenario synthesis.
4. Start the server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` in your browser.

### What are the requirements?
- **Node.js** 18+ (recommended: Node.js 22 LTS)
- **npm** (or **Bun**)
- Internet access to reach public keyless upstream feeds (NASA EONET, USGS, Open-Meteo)
- Optional: A `GEMINI_API_KEY` stored server-side for AI-powered briefings and scenario simulations

---

## Technical Questions

### Which technologies are used?
- **Backend:** Node.js (ESM), Express 5, `topojson-client`, `world-atlas`, `@google/genai` (Interactions API)
- **Frontend:** Vanilla ES Modules, HTML5, CSS3 (Cloud Dynasty Celestial Sovereignty design system), High-DPI Canvas orthographic 3D globe, custom SVG charts and interactive knowledge graph
- **Live Keyless APIs:** NASA EONET v3, USGS Earthquake GeoJSON, Open-Meteo (Forecast, Air Quality, Marine, Geocoding)
- **Testing:** Built-in Node.js test runner (`node --test tests/*.test.js`)

### Can I modify the source code?
Yes. The codebase is organized into small, readable ES modules under `server/`, `public/`, and `tests/`. Check `CONTRIBUTING.md` before opening a pull request.

### Does it support APIs?
Yes. The Express server exposes clean JSON and export endpoints including:
- `GET /api/health` — uptime, snapshot count, and AI key configuration status
- `GET /api/live` — aggregated live hazards, stations, ocean zones, agro basins, and source health
- `GET /api/intelligence` — deterministic compound corridors, knowledge graph, and snapshot history
- `GET /api/search?q=<place>` — global place search via Open-Meteo Geocoding
- `GET /api/region?lat=<lat>&lon=<lon>` — live surface weather, air quality, and soil moisture probe
- `GET /api/timeline?lat=<lat>&lon=<lon>` — 14-day past + 7-day forecast daily timeline
- `POST /api/scenario/compare` — deterministic Scenario A vs B sensitivity comparison (no AI key required)
- `GET /api/export.csv`, `GET /api/report.md`, `GET /api/report.json` — downloadable live reports
- `GET /api/agents` & `POST /api/agents/:id/analyze` — 12 specialist intelligence agents (AI analysis requires `GEMINI_API_KEY`)
- `POST /api/briefing` & `POST /api/scenario` — AI event briefings and scenario simulations (requires `GEMINI_API_KEY`)

---

## Contribution Questions

### How can I contribute?
1. Fork the repository and create a new feature branch.
2. Follow the coding and documentation guidelines in [CONTRIBUTING.md](./CONTRIBUTING.md).
3. Run `npm run build && npm test` to confirm all syntax checks and unit tests pass.
4. Open a clear Pull Request describing what changed and why.

### How can I report bugs?
Open an issue on GitHub using the [Bug Report template](./.github/ISSUE_TEMPLATE/bug_report.md) with reproduction steps, expected vs. actual behavior, and environment details.

---

## Support

- **GitHub Issues:** https://github.com/Vedrathod21/infinity-earthos/issues
- **Author Profile:** [AUTHOR/ABOUT.md](./AUTHOR/ABOUT.md)
- **Email:** vedrathod2003@gmail.com
- **Architecture & Audit Docs:** [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)

If this project helps you learn or build, consider starring the repository on GitHub!
