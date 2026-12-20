# INFINITY EARTHOS — System Architecture & Evolution Roadmap

**Brand**: Cloud Dynasty · **Tagline**: The Planet's Digital Brain  
**Pipeline**: `OBSERVE → UNDERSTAND → MODEL → PREDICT → SIMULATE → DECIDE → ACT → EVOLVE`

---

## 1. Current Architecture (Implemented)

```
Browser (public/)
├── index.html          # Semantic Cloud Dynasty layout (3-zone top bar)
├── styles.css          # Design system tokens, hairline surfaces, tabular numerals
├── globe.js            # High-DPI Canvas orthographic 3D Earth globe (world-atlas GeoJSON)
├── charts.js           # Precision SVG radar (live counts) + multi-horizon trajectory chart
├── graph.js            # Interactive 4-column SVG Environmental Knowledge Graph
└── app.js              # Command console, watchlists (localStorage), domain tabs, corridors, 12-agent workbench, scenario studio

Express Backend (server.js + server/)
├── server.js           # Static hosting, /api/* routes, CSV/MD/JSON report exports, /api/health
├── server/telemetry.js # Live ingestion + 3-min cache + bounded snapshot history (20 syncs)
├── server/intelligence.js # Deterministic Haversine corridor clustering, knowledge graph builder, Markdown report generator
├── server/explorer.js  # Open-Meteo geocoding search, 21-day past+forecast timeline, deterministic scenario comparison
├── server/agents.js    # 12 specialist planetary intelligence agent definitions + grounding selectors
├── server/gemini.js    # Server-side @google/genai Interactions API (gemini-helium, store: false)
└── server/security.js  # Security headers, URL sanitization, CSV formula neutralization, rate limiting
```

---

## 2. Real Live Data Feeds vs Planned Keyed Feeds

| Source | Status | Coverage | Auth / Notes |
|---|---|---|---|
| **NASA EONET v3** | Live | Open wildfires, storms, floods, volcanoes, ice | Keyless public API |
| **USGS Earthquakes** | Live | Global M4.5+ seismic events (24h) | Keyless GeoJSON feed |
| **Open-Meteo Weather & AQ** | Live | 6 anchor stations + arbitrary click-to-probe | Keyless public API |
| **Open-Meteo Marine** | Live | 4 ocean buoys (SST, wave height/period, current) | Keyless public API |
| **Open-Meteo Water & Agro** | Live | 4 basins (ET₀, precip, soil moisture, balance) | Keyless public API |
| **NASA FIRMS (VIIRS/MODIS)** | Planned | High-density thermal fire pixels | Requires `FIRMS_MAP_KEY` |
| **Copernicus Sentinel / NDVI** | Planned | Gridded vegetation & canopy change rasters | Requires CDSE credentials |
| **NOAA Coral Reef Watch** | Planned | Degree Heating Weeks bleaching stress | Planned ingestion adapter |
| **GRACE / Deep Groundwater** | Planned | Regional aquifer storage anomalies | Monthly dataset pipeline |

Forecast cards in the **Forecasts** section are explicitly labeled as illustrative planning baselines until gridded numerical weather/climate ensemble APIs are integrated.

---

## 3. API Endpoints

- `GET /api/health` — Server uptime, recorded snapshot count, and boolean `aiConfigured` flag.
- `GET /api/world-map` — Cached `countries-110m` GeoJSON feature collection.
- `GET /api/live[?refresh=1]` — Aggregated live events, atmospheric stations, marine zones, agro basins, source health, latency, snapshot history, and transparent summary indices.
- `GET /api/region?lat=<num>&lon=<num>` — On-demand Open-Meteo weather, soil moisture, and air quality sample (rate-limited).
- `GET /api/search?q=<query>` — Real-time keyless Open-Meteo Geocoding search to locate any city, state, country, or basin (rate-limited).
- `GET /api/timeline?lat=<num>&lon=<num>` — Real 21-day daily timeline (14 past days + 7-day forecast model output) with ET₀ water balance deltas (rate-limited).
- `POST /api/scenario/compare` — Deterministic side-by-side Scenario A vs B sensitivity comparison (works without `GEMINI_API_KEY`; explicitly labeled as non-AI estimate).
- `GET /api/export.csv` — Formula-safe CSV export of currently observed active events.
- `GET /api/intelligence` — Deterministic compound hazard corridors (Haversine proximity + domain thresholds), 4-column knowledge graph, and recorded snapshot history.
- `GET /api/report.md` — Downloadable live Markdown executive report with data provenance and explicit honesty disclosures.
- `GET /api/report.json` — Downloadable structured JSON telemetry, corridors, and provenance report.
- `GET /api/agents` — Catalog of 12 specialist intelligence agents with grounding status.
- `POST /api/agents/:id/analyze` — Live telemetry-grounded Gemini brief for one specialist agent (rate-limited; returns HTTP 503 if `GEMINI_API_KEY` is unset).
- `POST /api/briefing` — Live event / coordinate AI risk assessment (rate-limited; HTTP 503 if unset).
- `POST /api/scenario` — Interactive multi-domain what-if stress simulation (rate-limited; HTTP 503 if unset).

---

## 4. Security & Reliability Controls

- Private API keys stay strictly server-side (`process.env.GEMINI_API_KEY`).
- Strict input bounds and string truncation on all query and JSON bodies.
- Safe HTTP headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`); iframe embedding remains supported.
- Per-IP in-memory rate limiting on AI and coordinate probe endpoints (`HTTP 429` + `Retry-After`).
- Strict HTML escaping (`esc()`), `http`/`https`-only URL validation (`safeHttpUrl()`), and CSV formula-injection neutralization.
- Zero silent mocking: upstream feed errors and missing AI secrets surface transparently in HTTP status codes and UI notices.

---

## 5. Production Upgrade Path

1. **Spatial Database**: Move rolling snapshot history, historical hazard archives, and watchlists into **PostgreSQL + PostGIS** with time-series partitioning.
2. **Cache & Jobs**: Replace in-memory TTL cache and rate-limit buckets with **Redis** and scheduled ingestion workers (**BullMQ / Cloud Scheduler**).
3. **Authentication & RBAC**: Add Firebase Auth / OIDC for persistent multi-device watchlists, saved reports, and role-gated alert workflows.
4. **Vector / Raster Tiling**: Serve Copernicus/NASA GIBS tiles (`WMTS` / `XYZ`) onto the 3D globe via CesiumJS or Deck.gl/MapLibre when high-res satellite rasters are added.

---

## 6. Innovation Roadmap (12 High-Value Differentiators)

1. **Cross-Hazard Cascade Graph** — Links compound triggers (heatwave → soil deficit → wildfire → PM2.5 smoke plume → hospital load) automatically across nearby events.
2. **Confidence-Weighted Provenance Ledger** — Attaches source age, latency, spatial resolution, and license metadata to every metric and report export.
3. **Counterfactual Intervention Comparator** — Runs two What-If scenarios side by side (e.g., baseline vs. 30% demand curtailment) to quantify avoided stress.
4. **Basin Water Balance Early-Watch** — Tracks rolling 7/30-day `Precipitation − ET₀` deficits per watershed to flag agricultural drought earlier than rainfall alone.
5. **Corridor Smoke-Transport Replay** — Combines wildfire coordinates with wind vector advection to flag downwind urban AQI exposure windows.
6. **Thermal Reef & Pelagic Watch** — Extends Open-Meteo Marine zones with rolling anomaly accumulation relative to seasonal climatology.
7. **Automated Digest Reports (PDF/Markdown)** — Compiles pinned watchlist items, station deltas, and agent briefs into board-ready briefings.
8. **Human-in-the-Loop Alert Verification** — Tracks alert state (`Observed → Analyst Reviewed → Verified Official Source`) before any public escalation.
9. **Uncertainty Envelope Visualization** — Renders shaded P10–P90 forecast spread bands once ensemble NWP/seasonal feeds are connected.
10. **Low-Bandwidth Field Mode** — Lightweight text + CSV snapshot mode for emergency responders in degraded connectivity regions.
11. **Model Drift & Skill Scoreboard** — Scores past forecast snapshots against subsequent live observations (RMSE / Brier score) once persistent storage is live.
12. **Open Research API Tokens** — Scoped read-only endpoints for universities and municipal resilience teams querying normalized EarthOS layers.

---

## 7. CD-UAMMPI&EO Audit Status Table

| Capability | Status | Notes |
|---|---|---|
| Live keyless feeds (NASA EONET, USGS, Open-Meteo Weather/AQ/Marine/Agro) | **VERIFIED** | 5/5 live adapters with health latency tracking |
| Interactive 3D orthographic globe (`world-atlas` GeoJSON) | **VERIFIED** | Drag, zoom, click-to-probe, clickable events & stations |
| Deterministic compound corridor clustering (`haversineKm`, thresholds) | **VERIFIED** | Pure math, transparent methodology labels |
| Interactive 4-column SVG knowledge graph | **VERIFIED** | Hover/focus/click coupling across sources, layers, agents, corridors |
| Geographic Explorer search (Open-Meteo Geocoding) | **VERIFIED** | Search any place worldwide, fly globe, probe live weather/AQ |
| 21-day past → 7-day forecast Inspector timeline | **VERIFIED** | Live Open-Meteo daily temp/precip/ET₀ water balance chart |
| Live Risk Ranking tab (stations, basins, marine zones) | **VERIFIED** | Displays source, reading, freshness, and stress score |
| Deterministic Scenario A vs B counterfactual compare | **VERIFIED** | Instant rule-based sensitivity check with explicit assumptions |
| Snapshot history delta tracker | **VERIFIED** | Bounded rolling 20-sync in-memory tracker |
| Report exports: CSV, Markdown (`.md`), JSON (`.json`), Print / Save PDF | **VERIFIED** | Browser `@media print` stylesheet; binary `.docx` generation is not enabled |
| Security safeguards (headers, escaping, URL check, CSV neutralization, rate limits) | **VERIFIED** | Tested in `tests/platform.test.js` |
| Server-side Gemini AI briefs & scenario studio | **PARTIALLY VERIFIED** | Implemented via `@google/genai` Interactions API; requires `GEMINI_API_KEY` in Settings > Secrets |
| Keyed satellite rasters (NASA FIRMS, Copernicus Sentinel, NOAA CRW, GRACE) | **PENDING** | Adapters planned; require external credentials |
| Persistent DB (PostgreSQL/PostGIS), Redis cache, Auth & RBAC | **PENDING** | Currently in-memory server cache + browser `localStorage` watchlist |
| Binary `.docx` report generation | **PENDING** | Not installed to keep dependency footprint minimal |
