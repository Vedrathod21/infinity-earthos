# 🚀 INFINITY EARTHOS

> **The Planet's Digital Brain** · Cloud Dynasty — *Beyond Boundaries. Beyond Time.*  
> *Built on Vision, United by Purpose, Defined by Infinity.*

---

## 📌 What is this project?

**INFINITY EARTHOS** is an interactive planetary intelligence platform and 3D digital twin of Earth built by **Cloud Dynasty**. It helps developers, researchers, and users continuously monitor live environmental hazards, explore atmospheric/marine/agricultural conditions anywhere on the globe, inspect deterministic compound risk corridors, compare what-if climate scenarios, and export structured reports from a single unified command center.

---

## 🎯 Problem Statement

Many users and developers face challenges such as:

- Fragmented environmental data spread across separate satellite, seismic, weather, air-quality, ocean, and agriculture portals.
- Dashboards that mix illustrative mock numbers with live measurements without clear provenance, timestamps, or reliability labels.
- Difficulty turning raw coordinates and hazard feeds into actionable spatial context, timelines, and shareable briefings.
- Heavy geospatial stacks that are hard to run locally, inspect, or contribute to as open modular JavaScript.

---

## ✨ Features

- **Interactive 3D Earth Digital Twin** (`public/globe.js`) — High-DPI Canvas orthographic globe rendered from real `world-atlas` GeoJSON with drag rotation, zoom, solar terminator, hazard layer filtering, and click-to-probe coordinates.
- **Global Geographic Explorer** (`GET /api/search`) — Search any city, state, country, or basin worldwide via Open-Meteo Geocoding, fly the globe there, and inspect live local telemetry.
- **Live 21-Day Observed → Forecast Timeline** (`GET /api/timeline`) — Continuous 14-day past + 7-day forecast SVG chart plotting temperature range, precipitation, and ET₀ water balance deltas inside the Inspector.
- **5 Live Keyless Earth Observation Feeds** (`server/telemetry.js`):
  - **NASA EONET v3** (wildfires, storms, floods, volcanoes, sea/lake ice)
  - **USGS Earthquake Hazards** (global M4.5+ earthquakes, 24h)
  - **Open-Meteo Weather & Air Quality** (6 global anchor stations + on-demand probing)
  - **Open-Meteo Marine** (4 ocean buoys: SST, wave height/period, currents)
  - **Open-Meteo Water & Agro** (4 agricultural basins: FAO ET₀, precipitation, water balance, soil moisture)
- **Domain Intelligence & Live Risk Ranking** — Tabbed Atmosphere, Ocean & Marine, Water & Agro, side-by-side **Compare**, and **Risk Ranking** views displaying source, unit, freshness, and stress score.
- **Deterministic Compound Hazard Corridors** (`server/intelligence.js`) — Haversine proximity clustering (1,200 km) and domain threshold rules detecting urban-hazard, watershed/food-security, and marine-thermal overlaps.
- **Interactive Environmental Knowledge Graph** (`public/graph.js`) — 4-column interactive SVG graph coupling Live Sources → Earth Layers → 12 Specialist Agents → Risk Corridors.
- **Snapshot History Delta Tracker** — Rolling in-memory record of server syncs showing observed deltas across active events, severity, AQI, and risk pressure.
- **12 Specialist Planetary Intelligence Agents** (`server/agents.js`) — Modular agents grounded in live telemetry slices with explicit scientific limitations.
- **Dual Scenario Studio** — Instant **deterministic Scenario A vs B comparison** (works with no API key, explicitly labeled as a rule-based sensitivity estimate) plus optional **Gemini AI cascading-risk synthesis** when `GEMINI_API_KEY` is configured.
- **Downloadable Reports & Exports** — Formula-safe **CSV** (`/api/export.csv`), live **Markdown** (`/api/report.md`), structured **JSON** (`/api/report.json`), and browser **Print / Save PDF** (`@media print` layout). *(Binary `.docx` export is not enabled.)*
- **Cloud Dynasty Design System** — Eternal Luxury × Celestial Futurism palette (`#030509` Infinite Black, `#080F1D` Midnight Navy, `#C8A96B` Dynasty Gold, `#315D91` Cosmic Blue, `#6550A0` Nebula Violet), Cormorant Garamond + Instrument Serif + Manrope + Space Grotesk + IBM Plex Mono typography, custom emblem, celestial scroll progress indicator, Light Realm contrast section, and monumental Dynasty footer.
- **Security Hygiene** (`server/security.js`) — Security headers, per-IP rate limiting, strict input bounds, HTML escaping (`esc()`), `http`/`https`-only URL checks, and CSV formula neutralization.

---

## 🛠️ Tech Stack

- **Runtime & Server:** Node.js (ES Modules), Express 5 (`server.js`)
- **Geospatial & Visualization:** `world-atlas`, `topojson-client`, HTML5 Canvas (3D orthographic globe), custom SVG charts & knowledge graph
- **AI Integration (Optional):** `@google/genai` (server-side Interactions API, `gemini-helium`, `store: false`)
- **Frontend:** Semantic HTML5, modular CSS3 (Cloud Dynasty design tokens), Vanilla ES Modules (`public/`)
- **Testing:** Built-in Node.js test runner (`node --test tests/*.test.js`)

---

## 📥 Installation

```bash
# 1. Clone the repository
git clone https://github.com/Vedrathod21/infinity-earthos.git
cd infinity-earthos

# 2. Install dependencies
npm install

# 3. (Optional) Configure environment variables in .env (see .env.example)
# GEMINI_API_KEY=your_server_side_key_here
# PORT=3000

# 4. Run syntax checks and tests
npm run build
npm test

# 5. Start the server
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## 🚀 How to Use

1. **Explore the Live Twin:** Drag to rotate the 3D globe, filter hazard layers (`All`, `Fire`, `Atmosphere`, `Hydrosphere`, `Biosphere`, `Seismic`), or click any event, station, or coordinate to probe live readings and its 21-day timeline.
2. **Locate Any Place:** Use the **Geographic Explorer** search bar above the globe to search cities, regions, countries, or basins worldwide.
3. **Pin Regions:** Save locations locally to your **Watchlist** (`localStorage`) inside the console panel.
4. **Analyze Domains & Rankings:** Switch between `Atmosphere`, `Ocean & Marine`, `Water & Agro`, `Risk Ranking`, and `Compare` tabs in the Domain Intelligence Center.
5. **Inspect Corridors & Knowledge Graph:** Review deterministic **Compound Hazard Corridors** (click any card to focus the globe) and hover/click nodes in the **Interactive Environmental Knowledge Graph** to trace data provenance.
6. **Compare Scenarios:** In **Scenario Studio**, adjust warming, precipitation, and soil moisture sliders, click **Save as Baseline A**, adjust again, and click **Compare A vs B** for an instant deterministic comparison — or click **Run AI Simulation** when `GEMINI_API_KEY` is set.
7. **Export Reports:** Use `CSV`, `Report .md`, `Data .json`, or `Print / PDF` in the dashboard bar to save live snapshots.

---

## 🏗️ Project Architecture

The project follows a modular architecture:

- **Input Layer:** Public keyless Earth observation feeds (`NASA EONET v3`, `USGS Earthquakes`, `Open-Meteo Forecast/AQ/Marine/Geocoding`), user search queries, globe coordinate probes, and scenario parameters (`server/telemetry.js`, `server/explorer.js`).
- **Processing Layer:** Input validation, security headers, per-IP rate limiting, 3-minute TTL caching, rolling snapshot history (max 20 syncs), and response normalization (`server/security.js`, `server/telemetry.js`, `server/explorer.js`).
- **Logic Layer:** Environmental health/risk indices, deterministic Haversine compound corridor clustering, 4-column knowledge graph builder, deterministic Scenario A vs B sensitivity engine, 12-agent grounding registry, and optional server-side Gemini synthesis (`server/intelligence.js`, `server/agents.js`, `server/gemini.js`).
- **Output Layer:** Express REST & export routes (`server.js`), Cloud Dynasty web UI (`public/index.html`, `public/styles.css`, `public/app.js`), Canvas 3D globe (`public/globe.js`), SVG charts & timeline (`public/charts.js`), interactive knowledge graph (`public/graph.js`), and downloadable CSV/Markdown/JSON/Print-PDF reports.

For complete endpoint details, production upgrade roadmap (PostgreSQL/PostGIS, Redis, Auth/RBAC), and the audit status table, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 💡 Why use this project?

- **Real Live Data, Zero Fake Metrics:** Every live panel clearly displays its upstream source, unit, timestamp, and freshness; illustrative planning baselines and deterministic estimates are explicitly labeled.
- **Runs Immediately Without Paid Keys:** All live feeds, the 3D globe, place search, 21-day timelines, corridors, knowledge graph, risk ranking, deterministic scenario compare, and exports work out of the box.
- **Clean, Lightweight & Test-Verified:** Minimal dependencies with 24 passing unit tests (`tests/earthos.test.js`, `tests/platform.test.js`, `tests/intelligence.test.js`, `tests/explorer.test.js`).
- **Safe by Design:** Server-side API keys only, strict HTML escaping, URL protocol filtering, CSV formula neutralization, and per-IP rate limiting.

---

## ❓ Frequently Asked Questions (FAQ)

**What is this project?**  
INFINITY EARTHOS is a Cloud Dynasty planetary digital twin combining live Earth observation feeds, a 3D globe, deterministic geospatial intelligence, and optional AI synthesis.

**Is this project free?**  
Yes to run and explore locally using free keyless public APIs (NASA EONET, USGS, Open-Meteo). Optional AI features use your own `GEMINI_API_KEY`.

**How can I install it?**  
Clone the repo, run `npm install`, then `npm run dev` and open `http://localhost:3000`.

**Can developers contribute?**  
Yes — see [`CONTRIBUTING.md`](CONTRIBUTING.md) for branch, coding, and testing guidelines.

**Is it suitable for beginners?**  
Yes. It uses clean modular JavaScript (ES Modules) without complex bundler configuration, making it easy to read, run, and extend.

Read the full FAQ in [`FAQ.md`](FAQ.md).

---

## 🤝 Contributing

Contributions, ideas, and bug fixes are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a Pull Request.

---

## 🐛 Issues and Feedback

Found a bug or have a feature request? Open an issue using the [Bug Report template](.github/ISSUE_TEMPLATE/bug_report.md) on [GitHub Issues](https://github.com/Vedrathod21/infinity-earthos/issues).

---

## 📄 License

Proprietary — **Cloud Dynasty / Infinity Dynasty**. *(No separate `LICENSE` file is currently present in this repository.)*

---

## ⭐ Support

If you find **INFINITY EARTHOS** inspiring or useful, please consider starring the repository on GitHub and sharing it with developers and researchers.

- **Author:** [Rathod Ved Manishkumar (`AUTHOR/ABOUT.md`)](AUTHOR/ABOUT.md)
- **GitHub:** https://github.com/Vedrathod21
- **Email:** vedrathod2003@gmail.com

### 🏷️ GitHub Topics / Relevant Keywords

`planetary-intelligence` `digital-twin` `earth-observation` `climate-tech` `geospatial` `nasa-eonet` `usgs-earthquakes` `open-meteo` `knowledge-graph` `ai-agents` `gemini-api` `nodejs` `express` `javascript` `data-visualization` `scenario-simulation` `cloud-dynasty` `infinity-earthos`
