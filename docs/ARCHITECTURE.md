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
└── app.js              # Command console, watchlists (localStorage), domain tabs, 12-agent workbench, scenario studio

Express Backend (server.js + server/)
├── server.js           # Static hosting, /api/* routes, CSV export, /api/health
├── server/telemetry.js # Live ingestion + 3-min cache + bounded snapshot history (20 syncs)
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
- `GET /api/export.csv` — Formula-safe CSV export of currently observed active events.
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
