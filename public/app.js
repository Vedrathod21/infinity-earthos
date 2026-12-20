/**
 * INFINITY EARTHOS — Client Application
 * Live Earth Observation Twin · Domain Intelligence · 12 Specialist Agents · AI Scenario Engine
 */

import { EarthGlobe, LAYER_COLORS } from "./globe.js";
import {
  renderSystemRadarChart,
  renderRiskTrajectoryChart,
  renderRegionalTimelineChart,
} from "./charts.js";
import { renderKnowledgeGraph } from "./graph.js";

// ---------------------------------------------------------------------------
// Core testable pure functions (preserved for tests/earthos.test.js)
// ---------------------------------------------------------------------------

export function computeRiskScore(alerts) {
  const weights = { high: 3, med: 2, low: 1 };
  return alerts.reduce((sum, a) => sum + (weights[a.sev] || 0), 0);
}

export function selectHorizon(horizon) {
  const valid = ["7d", "30d", "90d", "1y"];
  return valid.includes(horizon) ? horizon : "7d";
}

export function filterHighAlerts(alerts) {
  return alerts.filter((a) => a.sev === "high");
}

export function getLayerCount(layers) {
  return layers.length;
}

// ---------------------------------------------------------------------------
// Domain metadata
// ---------------------------------------------------------------------------

const WATCHLIST_KEY = "earthos_watchlist_v1";

const LAYERS = [
  {
    id: "atmosphere",
    title: "Atmosphere",
    desc: "Severe storms, temperature extremes, aerosols, dust haze, and air quality monitored across global stations.",
  },
  {
    id: "hydrosphere",
    title: "Hydrosphere",
    desc: "Floods, drought basins, sea and lake ice changes, ocean heat, and watershed precipitation balance.",
  },
  {
    id: "biosphere",
    title: "Biosphere",
    desc: "Vegetation health, forest canopy shifts, biodiversity stress, and agricultural vulnerability.",
  },
  {
    id: "fire",
    title: "Fire & Thermal",
    desc: "Open active wildfire observations, thermal anomalies, fuel aridity, and smoke transport corridors.",
  },
  {
    id: "anthroposphere",
    title: "Anthroposphere",
    desc: "Urban air quality exposure, population heat stress, infrastructure corridors, and human-linked hazards.",
  },
  {
    id: "seismic",
    title: "Lithosphere & Seismic",
    desc: "Live M4.5+ earthquakes, volcanic activity, and landslide triggers from global seismic observatories.",
  },
];

const PREDICTIONS = {
  "7d": [
    { title: "Heatwave Probability", value: "68%", note: "South Asia & Middle East corridor" },
    { title: "Fire Weather Index", value: "Elevated", note: "Western North America & Mediterranean" },
    { title: "Heavy Rain Risk", value: "42%", note: "Southeast Asia monsoon belt" },
    { title: "Air Quality Spike", value: "Moderate", note: "Indo-Gangetic & East Asia" },
  ],
  "30d": [
    { title: "Drought Expansion", value: "High", note: "Horn of Africa & SW North America" },
    { title: "Crop Stress Index", value: "0.58", note: "Key grain & maize breadbaskets" },
    { title: "Cyclone Genesis", value: "Above avg", note: "Atlantic & W. Pacific basins" },
    { title: "River Flood Outlook", value: "Watch", note: "Lower Mekong & Ganges basins" },
  ],
  "90d": [
    { title: "Seasonal Temp", value: "+0.9°C", note: "Relative to 1991–2020 baseline" },
    { title: "Reservoir Storage", value: "−18%", note: "Major arid-basin systems" },
    { title: "Fire Season Length", value: "+12 days", note: "Projected vs prior decade" },
    { title: "Yield Volatility", value: "Elevated", note: "Rain-fed cereal corridors" },
  ],
  "1y": [
    { title: "Annual Temp Outlook", value: "+1.5°C", note: "Likely exceedance window" },
    { title: "Sea Level Trend", value: "+4.2 mm", note: "Thermal + land ice contribution" },
    { title: "Forest Loss Pressure", value: "High", note: "Amazon & Congo basins" },
    { title: "Water Stress Risk", value: "Rising", note: "Mapped urban & farm basins" },
  ],
};

const SCENARIO_PRESETS = [
  {
    id: "S-01",
    label: "South Asia Heat & Drought",
    region: "South Asia (Indo-Gangetic Plain)",
    horizon: "90d",
    hazard: "Compound heat & drought",
    warming: 2.4,
    precip: -30,
    soil: 45,
    notes: "Pre-monsoon thermal peak stressing municipal power and groundwater reserves.",
  },
  {
    id: "S-02",
    label: "Western Americas Megafire",
    region: "Western North America",
    horizon: "30d",
    hazard: "Wildfire & smoke cascade",
    warming: 1.9,
    precip: -45,
    soil: 60,
    notes: "Low winter snowpack followed by early dry wind events.",
  },
  {
    id: "S-03",
    label: "Horn of Africa Monsoon Gap",
    region: "Horn of Africa",
    horizon: "1y",
    hazard: "Monsoon failure & water shortage",
    warming: 1.6,
    precip: -50,
    soil: 65,
    notes: "Multi-season rainfall deficit compounding pastoral and food insecurity.",
  },
  {
    id: "S-04",
    label: "Mekong Extreme Flood",
    region: "Lower Mekong Delta",
    horizon: "30d",
    hazard: "Extreme rainfall & flooding",
    warming: 1.2,
    precip: 55,
    soil: 5,
    notes: "Intense monsoon surge coinciding with elevated coastal tides.",
  },
];

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const state = {
  events: [],
  stations: [],
  oceanStations: [],
  agroBasins: [],
  sourceHealth: [],
  agents: [],
  selectedAgentId: null,
  summary: {
    totalEvents: 0,
    highSeverity: 0,
    medSeverity: 0,
    lowSeverity: 0,
    maxQuakeMag: null,
    avgStationAqi: null,
    maxSstC: null,
    environmentalHealthIndex: null,
    planetaryRiskPressure: null,
    byLayer: {},
  },
  activeLayer: "all",
  activeDomain: "atmosphere",
  searchQuery: "",
  horizon: "7d",
  selectedItem: null,
  localConditions: null,
  watchlist: loadWatchlist(),
  globe: null,
};

// ---------------------------------------------------------------------------
// Safety & Formatting Helpers
// ---------------------------------------------------------------------------

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function sevGlyph(sev) {
  if (sev === "high") return "▲ High";
  if (sev === "med") return "● Moderate";
  return "○ Low";
}

function formatCoord(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return "—";
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lon).toFixed(2)}°${ew}`;
}

function formatRelativeTime(iso) {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "Just now";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function fmtVal(val, unit = "") {
  if (!Number.isFinite(val)) return "—";
  return unit ? `${val} ${unit}` : String(val);
}

// ---------------------------------------------------------------------------
// Watchlist persistence (localStorage)
// ---------------------------------------------------------------------------

function loadWatchlist() {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.slice(0, 25) : [];
  } catch {
    return [];
  }
}

function saveWatchlist() {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(state.watchlist.slice(0, 25)));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

function isPinned(id) {
  return state.watchlist.some((w) => w.id === id);
}

function togglePinItem(entry) {
  if (!entry?.id) return;
  if (isPinned(entry.id)) {
    state.watchlist = state.watchlist.filter((w) => w.id !== entry.id);
  } else {
    state.watchlist.unshift({
      id: entry.id,
      title: entry.title,
      kind: entry.kind,
      subtitle: entry.subtitle || "",
      lat: entry.lat,
      lon: entry.lon,
      pinnedAt: new Date().toISOString(),
    });
    state.watchlist = state.watchlist.slice(0, 25);
  }
  saveWatchlist();
  renderWatchlist();
}

function renderWatchlist() {
  const list = document.getElementById("watchlistList");
  const count = document.getElementById("watchlistCount");
  if (count) count.textContent = String(state.watchlist.length);
  if (!list) return;

  if (!state.watchlist.length) {
    list.innerHTML = `<li class="signal-empty">No pinned regions yet. Open any event, station, or click the globe to pin a location.</li>`;
    return;
  }

  list.innerHTML = state.watchlist
    .map(
      (w) => `
      <li class="watchlist-item-row">
        <button type="button" class="signal-item" data-watch-id="${esc(w.id)}">
          <div class="signal-meta-top">
            <span>${esc(w.kind)}</span>
            <span class="tabular">${esc(formatCoord(w.lat, w.lon))}</span>
          </div>
          <div class="signal-title">${esc(w.title)}</div>
          <div class="signal-sub">${esc(w.subtitle || "Pinned observation")}</div>
        </button>
        <button type="button" class="watchlist-remove" data-unpin-id="${esc(w.id)}" title="Remove from watchlist" aria-label="Remove ${esc(w.title)}">×</button>
      </li>
    `
    )
    .join("");

  list.querySelectorAll("[data-watch-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const w = state.watchlist.find((x) => x.id === btn.dataset.watchId);
      if (!w) return;
      state.globe?.focusOn(w.lat, w.lon);
      openCoordinateProbe({ lat: w.lat, lon: w.lon }, w.title);
    });
  });

  list.querySelectorAll("[data-unpin-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.watchlist = state.watchlist.filter((x) => x.id !== btn.dataset.unpinId);
      saveWatchlist();
      renderWatchlist();
      const pinBtn = document.getElementById("pinWatchlistBtn");
      if (pinBtn && state.selectedItem?.data?.id === btn.dataset.unpinId) {
        pinBtn.textContent = "Pin to Watchlist";
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Core Dashboard Rendering
// ---------------------------------------------------------------------------

function renderMetrics() {
  const grid = document.getElementById("metricsGrid");
  if (!grid) return;
  const s = state.summary;
  const highCount = filterHighAlerts(state.events).length;
  const riskScore = computeRiskScore(state.events);

  grid.innerHTML = `
    <div class="metric-card">
      <div class="metric-label">Environmental Health Index</div>
      <div class="metric-value tabular">${Number.isFinite(s.environmentalHealthIndex) ? esc(s.environmentalHealthIndex) : "—"}<span class="metric-unit">${Number.isFinite(s.environmentalHealthIndex) ? "/100" : ""}</span></div>
      <div class="metric-meta">Risk pressure ${esc(s.planetaryRiskPressure ?? "—")} · Hazard idx ${esc(riskScore)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Active Observations</div>
      <div class="metric-value tabular">${esc(s.totalEvents)}</div>
      <div class="metric-meta">${esc(highCount)} high · ${esc(s.medSeverity)} moderate · ${esc(s.lowSeverity)} low</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Station Avg US AQI</div>
      <div class="metric-value tabular">${Number.isFinite(s.avgStationAqi) ? esc(s.avgStationAqi) : "—"}<span class="metric-unit">${Number.isFinite(s.avgStationAqi) ? "AQI" : ""}</span></div>
      <div class="metric-meta">${esc(state.stations.length)} anchor stations · Peak M${Number.isFinite(s.maxQuakeMag) ? esc(s.maxQuakeMag.toFixed(1)) : "—"}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Peak Ocean SST</div>
      <div class="metric-value tabular">${Number.isFinite(s.maxSstC) ? esc(s.maxSstC.toFixed(1)) : "—"}<span class="metric-unit">${Number.isFinite(s.maxSstC) ? "°C" : ""}</span></div>
      <div class="metric-meta">${esc(state.oceanStations.length)} marine zones · ${esc(s.basinsUnderStress ?? 0)} agro stress</div>
    </div>
  `;
}

function renderSourceHealth() {
  const tbody = document.getElementById("sourceHealthBody");
  if (!tbody) return;
  if (!state.sourceHealth.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="table-empty">No source health telemetry available yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.sourceHealth
    .map(
      (src) => `
      <tr>
        <td><strong>${esc(src.name)}</strong></td>
        <td>${esc(src.coverage)}</td>
        <td><span class="sev-text ${src.status === "live" ? "low" : "high"}">${src.status === "live" ? "● Live" : "▲ Error"}</span></td>
        <td class="num">${esc(src.records)}</td>
        <td class="num">${Number.isFinite(src.latencyMs) ? `${esc(src.latencyMs)} ms` : "—"}</td>
        <td>${esc(src.license)}</td>
      </tr>
    `
    )
    .join("");
}

function getFilteredEvents() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.events.filter((ev) => {
    if (state.activeLayer !== "all" && ev.layer !== state.activeLayer) return false;
    if (!q) return true;
    return (
      ev.title.toLowerCase().includes(q) ||
      ev.category.toLowerCase().includes(q) ||
      ev.source.toLowerCase().includes(q) ||
      ev.layer.toLowerCase().includes(q)
    );
  });
}

function renderSignals() {
  const list = document.getElementById("signalList");
  const count = document.getElementById("signalCount");
  if (!list) return;

  const filtered = getFilteredEvents();
  if (count) count.textContent = String(filtered.length);

  if (filtered.length === 0) {
    list.innerHTML = `<li class="signal-empty">${
      state.events.length === 0
        ? "No live events currently available from upstream feeds."
        : "No events match the active layer and search filter."
    }</li>`;
    return;
  }

  list.innerHTML = filtered
    .map((ev) => {
      const isActive = state.selectedItem?.kind === "event" && state.selectedItem.data.id === ev.id;
      return `
        <li>
          <button type="button" class="signal-item ${isActive ? "active" : ""}" data-event-id="${esc(ev.id)}">
            <div class="signal-meta-top">
              <span class="sev-text ${esc(ev.sev)}">${esc(sevGlyph(ev.sev))}</span>
              <span>${esc(ev.source)} · ${esc(formatRelativeTime(ev.timestamp))}</span>
            </div>
            <div class="signal-title">${esc(ev.title)}</div>
            <div class="signal-sub">${esc(ev.category)} · ${esc(formatCoord(ev.lat, ev.lon))}</div>
          </button>
        </li>
      `;
    })
    .join("");

  list.querySelectorAll(".signal-item[data-event-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ev = state.events.find((e) => e.id === btn.dataset.eventId);
      if (!ev) return;
      state.globe?.setSelectedId(ev.id);
      state.globe?.focusOn(ev.lat, ev.lon);
      openEventInspector(ev);
    });
  });
}

function renderLayers() {
  const grid = document.getElementById("layersGrid");
  if (!grid) return;
  const counts = state.summary.byLayer || {};

  grid.innerHTML = LAYERS.map((l) => {
    const c = Number(counts[l.id] || 0);
    return `
      <button type="button" class="layer-card" data-jump-layer="${esc(l.id)}">
        <div class="layer-head">
          <h4>${esc(l.title)}</h4>
          <span class="layer-count tabular">${esc(c)} active</span>
        </div>
        <p>${esc(l.desc)}</p>
      </button>
    `;
  }).join("");

  grid.querySelectorAll("[data-jump-layer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const layer = btn.dataset.jumpLayer;
      setLayerFilter(layer === "anthroposphere" ? "all" : layer);
      document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth" });
    });
  });

  renderSystemRadarChart(document.getElementById("systemRadarChart"), counts);
}

// ---------------------------------------------------------------------------
// Domain Tables & Region Comparison
// ---------------------------------------------------------------------------

function renderStationsTable() {
  const tbody = document.getElementById("stationsTableBody");
  if (!tbody) return;
  if (!state.stations.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-empty">Atmospheric station feed unavailable.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.stations
    .map(
      (st) => `
      <tr class="station-row" data-station-id="${esc(st.id)}" tabindex="0">
        <td><strong>${esc(st.name)}</strong></td>
        <td>${esc(st.region)}</td>
        <td class="num">${Number.isFinite(st.tempC) ? esc(st.tempC.toFixed(1)) : "—"}</td>
        <td class="num">${Number.isFinite(st.humidity) ? esc(st.humidity) : "—"}</td>
        <td class="num">${Number.isFinite(st.windKmh) ? esc(st.windKmh.toFixed(1)) : "—"}</td>
        <td class="num">${Number.isFinite(st.pm25) ? esc(st.pm25.toFixed(1)) : "—"}</td>
        <td class="num">${Number.isFinite(st.aqi) ? esc(st.aqi) : "—"}</td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll(".station-row").forEach((row) => {
    const activate = () => {
      const st = state.stations.find((s) => s.id === row.dataset.stationId);
      if (!st) return;
      state.globe?.setSelectedId(`station-${st.id}`);
      state.globe?.focusOn(st.lat, st.lon);
      openStationInspector(st);
      document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth" });
    };
    row.addEventListener("click", activate);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });
  });
}

function renderOceanTable() {
  const tbody = document.getElementById("oceanTableBody");
  if (!tbody) return;
  if (!state.oceanStations.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-empty">Marine ocean feed unavailable.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.oceanStations
    .map(
      (o) => `
      <tr class="station-row" data-ocean-id="${esc(o.id)}" tabindex="0">
        <td><strong>${esc(o.name)}</strong></td>
        <td>${esc(o.basin)}</td>
        <td class="num">${Number.isFinite(o.sstC) ? esc(o.sstC.toFixed(1)) : "—"}</td>
        <td class="num">${Number.isFinite(o.waveHeightM) ? esc(o.waveHeightM.toFixed(2)) : "—"}</td>
        <td class="num">${Number.isFinite(o.wavePeriodS) ? esc(o.wavePeriodS.toFixed(2)) : "—"}</td>
        <td class="num">${Number.isFinite(o.currentKmh) ? esc(o.currentKmh.toFixed(2)) : "—"}</td>
        <td><span class="sev-text ${o.thermalWatch === "Warm watch" ? "med" : "low"}">${esc(o.thermalWatch)}</span></td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll("[data-ocean-id]").forEach((row) => {
    const activate = () => {
      const o = state.oceanStations.find((x) => x.id === row.dataset.oceanId);
      if (!o) return;
      state.globe?.focusOn(o.lat, o.lon);
      openCoordinateProbe({ lat: o.lat, lon: o.lon }, `${o.name} (${o.basin})`);
      document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth" });
    };
    row.addEventListener("click", activate);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });
  });
}

function renderAgroTable() {
  const tbody = document.getElementById("agroTableBody");
  if (!tbody) return;
  if (!state.agroBasins.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="table-empty">Water &amp; agricultural basin feed unavailable.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.agroBasins
    .map((b) => {
      const sevClass = b.moistureStatus === "Dry stress" ? "high" : b.moistureStatus === "Evap deficit" ? "med" : "low";
      return `
        <tr class="station-row" data-agro-id="${esc(b.id)}" tabindex="0">
          <td><strong>${esc(b.name)}</strong></td>
          <td>${esc(b.cropFocus)}</td>
          <td class="num">${Number.isFinite(b.tempC) ? esc(b.tempC.toFixed(1)) : "—"}</td>
          <td class="num">${Number.isFinite(b.precipTodayMm) ? esc(b.precipTodayMm.toFixed(2)) : "—"}</td>
          <td class="num">${Number.isFinite(b.et0MmDay) ? esc(b.et0MmDay.toFixed(2)) : "—"}</td>
          <td class="num">${Number.isFinite(b.waterBalanceMm) ? esc((b.waterBalanceMm > 0 ? "+" : "") + b.waterBalanceMm.toFixed(2)) : "—"}</td>
          <td class="num">${Number.isFinite(b.soilMoisture) ? esc(b.soilMoisture.toFixed(3)) : "—"}</td>
          <td><span class="sev-text ${sevClass}">${esc(b.moistureStatus)}</span></td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-agro-id]").forEach((row) => {
    const activate = () => {
      const b = state.agroBasins.find((x) => x.id === row.dataset.agroId);
      if (!b) return;
      state.globe?.focusOn(b.lat, b.lon);
      openCoordinateProbe({ lat: b.lat, lon: b.lon }, `${b.name} (${b.cropFocus})`);
      document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth" });
    };
    row.addEventListener("click", activate);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });
  });
}

function getComparisonEntries() {
  const entries = [];
  state.stations.forEach((s) =>
    entries.push({
      key: `st:${s.id}`,
      label: `Station · ${s.name} (${s.region})`,
      title: s.name,
      sub: `${s.region} · ${formatCoord(s.lat, s.lon)}`,
      rows: [
        ["Temperature", fmtVal(s.tempC, "°C")],
        ["Humidity", fmtVal(s.humidity, "%")],
        ["Wind Speed", fmtVal(s.windKmh, "km/h")],
        ["PM2.5", fmtVal(s.pm25, "µg/m³")],
        ["US AQI", fmtVal(s.aqi, "")],
      ],
    })
  );
  state.agroBasins.forEach((b) =>
    entries.push({
      key: `ag:${b.id}`,
      label: `Agro Basin · ${b.name} (${b.cropFocus})`,
      title: b.name,
      sub: `${b.cropFocus} · ${formatCoord(b.lat, b.lon)}`,
      rows: [
        ["Temperature", fmtVal(b.tempC, "°C")],
        ["Daily Precip", fmtVal(b.precipTodayMm, "mm")],
        ["FAO ET₀", fmtVal(b.et0MmDay, "mm/day")],
        ["Water Balance", fmtVal(b.waterBalanceMm, "mm")],
        ["Soil Moisture", fmtVal(b.soilMoisture, "m³/m³")],
      ],
    })
  );
  state.oceanStations.forEach((o) =>
    entries.push({
      key: `oc:${o.id}`,
      label: `Ocean · ${o.name} (${o.basin})`,
      title: o.name,
      sub: `${o.basin} · ${formatCoord(o.lat, o.lon)}`,
      rows: [
        ["Sea Surface Temp", fmtVal(o.sstC, "°C")],
        ["Wave Height", fmtVal(o.waveHeightM, "m")],
        ["Wave Period", fmtVal(o.wavePeriodS, "s")],
        ["Current Velocity", fmtVal(o.currentKmh, "km/h")],
        ["Thermal Status", o.thermalWatch],
      ],
    })
  );
  return entries;
}

function renderComparison() {
  const leftSel = document.getElementById("compareLeft");
  const rightSel = document.getElementById("compareRight");
  const out = document.getElementById("compareOutput");
  if (!leftSel || !rightSel || !out) return;

  const entries = getComparisonEntries();
  if (!entries.length) {
    out.innerHTML = `<div class="output-empty">Live stations are still loading.</div>`;
    return;
  }

  const prevL = leftSel.value;
  const prevR = rightSel.value;
  const optsHtml = entries.map((e) => `<option value="${esc(e.key)}">${esc(e.label)}</option>`).join("");
  leftSel.innerHTML = optsHtml;
  rightSel.innerHTML = optsHtml;
  leftSel.value = entries.some((e) => e.key === prevL) ? prevL : entries[0].key;
  rightSel.value = entries.some((e) => e.key === prevR) ? prevR : (entries[1]?.key || entries[0].key);

  const draw = () => {
    const a = entries.find((e) => e.key === leftSel.value) || entries[0];
    const b = entries.find((e) => e.key === rightSel.value) || entries[0];
    out.innerHTML = [a, b]
      .map(
        (item) => `
        <div class="compare-card">
          <h4>${esc(item.title)}</h4>
          <p class="meta-text">${esc(item.sub)}</p>
          <div class="compare-rows">
            ${item.rows
              .map(
                ([k, v]) =>
                  `<div class="compare-row"><span>${esc(k)}</span><span class="tabular">${esc(v)}</span></div>`
              )
              .join("")}
          </div>
        </div>
      `
      )
      .join("");
  };

  leftSel.onchange = draw;
  rightSel.onchange = draw;
  draw();
}

function renderPredictions(horizonInput = "7d") {
  const horizon = selectHorizon(horizonInput);
  state.horizon = horizon;
  const grid = document.getElementById("predGrid");
  if (!grid) return;
  const items = PREDICTIONS[horizon] || PREDICTIONS["7d"];

  grid.innerHTML = items
    .map(
      (p) => `
      <div class="pred-card">
        <h4>${esc(p.title)}</h4>
        <div class="pred-value">${esc(p.value)}</div>
        <p>${esc(p.note)}</p>
      </div>
    `
    )
    .join("");

  renderRiskTrajectoryChart(document.getElementById("trajectoryChart"), horizon);
}

// ---------------------------------------------------------------------------
// 12 Specialist Intelligence Agents Workbench
// ---------------------------------------------------------------------------

function renderAgentsGrid() {
  const grid = document.getElementById("agentsGrid");
  if (!grid) return;
  if (!state.agents.length) {
    grid.innerHTML = `<div class="output-empty">Loading specialist intelligence agents…</div>`;
    return;
  }

  grid.innerHTML = state.agents
    .map(
      (a) => `
      <button type="button" class="agent-card ${state.selectedAgentId === a.id ? "active" : ""}" data-agent-id="${esc(a.id)}">
        <span class="agent-domain">${esc(a.domain)}</span>
        <span class="agent-name">${esc(a.name)}</span>
        <span class="agent-status">${a.dataReady ? "● Telemetry ready" : "○ Waiting on feed"}</span>
      </button>
    `
    )
    .join("");

  grid.querySelectorAll("[data-agent-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedAgentId = btn.dataset.agentId;
      renderAgentsGrid();
      renderAgentWorkbench();
    });
  });
}

function renderAgentWorkbench(analysisState = null) {
  const box = document.getElementById("agentWorkbench");
  if (!box) return;
  const agent = state.agents.find((a) => a.id === state.selectedAgentId);
  if (!agent) {
    box.innerHTML = `<div class="output-empty">Select a specialist agent above to inspect its mandate and run a live telemetry analysis.</div>`;
    return;
  }

  let outputHtml = "";
  if (analysisState?.loading) {
    outputHtml = `<div class="briefing-box"><p class="meta-text">Running ${esc(agent.name)} on live telemetry…</p></div>`;
  } else if (analysisState?.error) {
    outputHtml = `<div class="briefing-error">${esc(analysisState.error)}</div>`;
  } else if (analysisState?.data) {
    const r = analysisState.data;
    outputHtml = `
      <div class="briefing-box">
        <h4>${esc(r.headline)} (${esc(r.confidence)} confidence)</h4>
        <p>${esc(r.synthesis)}</p>
        <h4>Key Observations</h4>
        <ul class="briefing-list">${(r.keyFindings || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <h4>Watch Items</h4>
        <ul class="briefing-list">${(r.watchItems || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <h4>Recommended Actions</h4>
        <ul class="briefing-list">${(r.recommendedActions || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p class="sim-uncertainty">${esc(r.dataGapNote)}</p>
      </div>
    `;
  }

  box.innerHTML = `
    <div class="agent-wb-head">
      <div>
        <div class="eyebrow">${esc(agent.domain)}</div>
        <h3 class="agent-wb-title">${esc(agent.name)}</h3>
        <p class="section-desc">${esc(agent.responsibility)}</p>
      </div>
    </div>
    <div class="agent-wb-meta">
      <div>
        <div class="insp-kv-label">Grounded Live Inputs</div>
        <div class="meta-text">${esc((agent.inputs || []).join(" · "))}</div>
      </div>
      <div>
        <div class="insp-kv-label">Known Limitations</div>
        <div class="meta-text">${esc(agent.limitations)}</div>
      </div>
    </div>
    <form class="agent-form-row" id="agentRunForm">
      <input
        type="text"
        id="agentFocusInput"
        class="input-clean"
        placeholder="Optional focus question (e.g. Which region shows the highest immediate stress?)"
        aria-label="Optional focus question for specialist agent"
      />
      <button type="submit" class="btn-primary" id="runAgentBtn" ${analysisState?.loading ? "disabled" : ""}>
        ${analysisState?.loading ? "Analyzing…" : "Run Agent Analysis"}
      </button>
    </form>
    ${outputHtml}
  `;

  document.getElementById("agentRunForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const focus = document.getElementById("agentFocusInput")?.value || "";
    renderAgentWorkbench({ loading: true });
    try {
      const res = await fetch(`/api/agents/${encodeURIComponent(agent.id)}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ focus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Agent request failed (${res.status}).`);
      }
      renderAgentWorkbench({ data });
    } catch (err) {
      renderAgentWorkbench({ error: err?.message || "Agent analysis failed." });
    }
  });
}

async function loadAgentsRegistry() {
  try {
    const res = await fetch("/api/agents");
    if (!res.ok) return;
    const data = await res.json();
    state.agents = Array.isArray(data.agents) ? data.agents : [];
    if (!state.selectedAgentId && state.agents.length) {
      state.selectedAgentId = state.agents[0].id;
    }
    renderAgentsGrid();
    renderAgentWorkbench();
  } catch (err) {
    console.warn("[EARTHOS] Failed to load agents registry:", err);
  }
}

// ---------------------------------------------------------------------------
// Console Panel Tabs & Inspector
// ---------------------------------------------------------------------------

function switchPanel(panelName) {
  document.querySelectorAll(".panel-tab").forEach((tab) => {
    const active = tab.dataset.panel === panelName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  const signals = document.getElementById("panelSignals");
  const inspector = document.getElementById("panelInspector");
  const watchlist = document.getElementById("panelWatchlist");
  if (signals) signals.hidden = panelName !== "signals";
  if (inspector) inspector.hidden = panelName !== "inspector";
  if (watchlist) watchlist.hidden = panelName !== "watchlist";
}

function renderInspectorHtml({ id, kindLabel, kicker, title, lat, lon, detail, sourceUrl, conditions, loadingCond, briefingState }) {
  const box = document.getElementById("inspectorContent");
  if (!box) return;

  const safeLink = safeHttpUrl(sourceUrl);
  const pinned = isPinned(id);

  const condBlock = loadingCond
    ? `<div class="insp-grid"><div><div class="insp-kv-label">Atmospheric Probe</div><div class="insp-kv-val">Sampling Open-Meteo…</div></div></div>`
    : conditions
      ? `
        <div class="insp-grid">
          <div><div class="insp-kv-label">Temperature</div><div class="insp-kv-val tabular">${esc(fmtVal(conditions.tempC, "°C"))}</div></div>
          <div><div class="insp-kv-label">Humidity</div><div class="insp-kv-val tabular">${esc(fmtVal(conditions.humidity, "%"))}</div></div>
          <div><div class="insp-kv-label">Wind Speed</div><div class="insp-kv-val tabular">${esc(fmtVal(conditions.windKmh, "km/h"))}</div></div>
          <div><div class="insp-kv-label">US AQI</div><div class="insp-kv-val tabular">${esc(fmtVal(conditions.aqi, ""))}</div></div>
          <div><div class="insp-kv-label">PM2.5</div><div class="insp-kv-val tabular">${esc(fmtVal(conditions.pm25, "µg/m³"))}</div></div>
          <div><div class="insp-kv-label">Soil Moisture</div><div class="insp-kv-val tabular">${esc(fmtVal(conditions.soilMoisture, "m³/m³"))}</div></div>
        </div>
      `
      : `<div class="insp-grid"><div><div class="insp-kv-label">Local Readings</div><div class="insp-kv-val">Unavailable for this coordinate</div></div></div>`;

  let briefingHtml = "";
  if (briefingState?.loading) {
    briefingHtml = `<div class="briefing-box"><p class="meta-text">Generating AI planetary risk assessment…</p></div>`;
  } else if (briefingState?.error) {
    briefingHtml = `<div class="briefing-error">${esc(briefingState.error)}</div>`;
  } else if (briefingState?.data) {
    const b = briefingState.data;
    briefingHtml = `
      <div class="briefing-box">
        <h4>Assessment (${esc(b.confidence)} confidence)</h4>
        <p>${esc(b.summary)}</p>
        <h4>Key Drivers</h4>
        <ul class="briefing-list">${(b.riskDrivers || []).map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
        <h4>72-Hour Outlook</h4>
        <p>${esc(b.trajectory72h)}</p>
        <h4>Affected Systems</h4>
        <p>${esc((b.affectedSystems || []).join(" · "))}</p>
        <h4>Recommended Actions</h4>
        <ul class="briefing-list">${(b.mitigationActions || []).map((a) => `<li>${esc(a)}</li>`).join("")}</ul>
      </div>
    `;
  }

  box.innerHTML = `
    <div class="insp-head">
      <div class="insp-kicker">${esc(kicker)}</div>
      <div class="insp-title">${esc(title)}</div>
      <div class="insp-coords tabular">${esc(formatCoord(lat, lon))}${detail ? ` · ${esc(detail)}` : ""}</div>
    </div>
    ${condBlock}
    <div class="timeline-box" id="inspectorTimeline">
      <p class="meta-text">Loading 21-day observed → forecast timeline…</p>
    </div>
    <div class="insp-actions">
      <button type="button" class="btn-primary" id="generateBriefingBtn" ${briefingState?.loading ? "disabled" : ""}>
        ${briefingState?.loading ? "Analyzing…" : "AI Briefing"}
      </button>
      <button type="button" class="btn-subtle" id="pinWatchlistBtn">
        ${pinned ? "Remove Pin" : "Pin to Watchlist"}
      </button>
      ${safeLink ? `<a href="${esc(safeLink)}" target="_blank" rel="noopener noreferrer" class="btn-subtle">Source</a>` : ""}
    </div>
    ${briefingHtml}
  `;

  document.getElementById("generateBriefingBtn")?.addEventListener("click", requestAiBriefing);
  document.getElementById("pinWatchlistBtn")?.addEventListener("click", () => {
    togglePinItem({
      id,
      title,
      kind: kindLabel,
      subtitle: detail || formatCoord(lat, lon),
      lat,
      lon,
    });
    const btn = document.getElementById("pinWatchlistBtn");
    if (btn) btn.textContent = isPinned(id) ? "Remove Pin" : "Pin to Watchlist";
  });

  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    loadInspectorTimeline(id, lat, lon);
  }
}

async function fetchLocalConditions(lat, lon) {
  const res = await fetch(`/api/region?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
  if (!res.ok) throw new Error("Regional atmospheric probe failed.");
  return await res.json();
}

const timelineCache = new Map();

async function loadInspectorTimeline(itemId, lat, lon) {
  const box = document.getElementById("inspectorTimeline");
  if (!box) return;
  const cacheKey = `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;
  if (timelineCache.has(cacheKey)) {
    renderRegionalTimelineChart(box, timelineCache.get(cacheKey));
    return;
  }
  try {
    const res = await fetch(`/api/timeline?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
    if (!res.ok) throw new Error("Timeline unavailable");
    const data = await res.json();
    timelineCache.set(cacheKey, data);
    const activeId =
      state.selectedItem?.kind === "station"
        ? `station-${state.selectedItem.data.id}`
        : state.selectedItem?.data?.id;
    if (activeId !== itemId) return;
    renderRegionalTimelineChart(document.getElementById("inspectorTimeline"), data);
  } catch {
    const cur = document.getElementById("inspectorTimeline");
    if (cur) cur.innerHTML = `<p class="meta-text">21-day timeline unavailable for this coordinate.</p>`;
  }
}

async function openEventInspector(ev) {
  state.selectedItem = { kind: "event", data: ev };
  state.localConditions = null;
  renderSignals();
  switchPanel("inspector");

  const baseProps = {
    id: ev.id,
    kindLabel: ev.category,
    kicker: `${sevGlyph(ev.sev)} · ${ev.category} · ${ev.source}`,
    title: ev.title,
    lat: ev.lat,
    lon: ev.lon,
    detail: ev.detail,
    sourceUrl: ev.url,
  };

  renderInspectorHtml({ ...baseProps, loadingCond: true });

  try {
    const cond = await fetchLocalConditions(ev.lat, ev.lon);
    if (state.selectedItem?.data?.id !== ev.id) return;
    state.localConditions = cond;
    renderInspectorHtml({ ...baseProps, conditions: cond, loadingCond: false });
  } catch {
    if (state.selectedItem?.data?.id !== ev.id) return;
    renderInspectorHtml({ ...baseProps, conditions: null, loadingCond: false });
  }
}

function openStationInspector(st) {
  state.selectedItem = { kind: "station", data: st };
  state.localConditions = {
    tempC: st.tempC,
    humidity: st.humidity,
    windKmh: st.windKmh,
    precipMm: st.precipMm,
    aqi: st.aqi,
    pm25: st.pm25,
    soilMoisture: null,
  };
  switchPanel("inspector");

  renderInspectorHtml({
    id: `station-${st.id}`,
    kindLabel: "Station",
    kicker: `Monitoring Station · ${st.region}`,
    title: st.name,
    lat: st.lat,
    lon: st.lon,
    detail: "Open-Meteo live station",
    conditions: state.localConditions,
    loadingCond: false,
  });
}

async function openCoordinateProbe(coords, customTitle = null) {
  const probeId = `probe-${coords.lat.toFixed(2)}-${coords.lon.toFixed(2)}`;
  const title = customTitle || "Planetary Surface Sample";
  state.selectedItem = {
    kind: "probe",
    data: {
      id: probeId,
      title,
      layer: "atmosphere",
      category: "Surface Observation",
      sev: "low",
      lat: coords.lat,
      lon: coords.lon,
      source: "Open-Meteo",
      detail: "Direct globe sample",
    },
  };
  state.localConditions = null;
  switchPanel("inspector");

  const baseProps = {
    id: probeId,
    kindLabel: customTitle ? "Pinned Region" : "Coordinate Probe",
    kicker: "Direct Coordinate Probe · Open-Meteo",
    title,
    lat: coords.lat,
    lon: coords.lon,
    detail: "On-demand reading",
  };
  renderInspectorHtml({ ...baseProps, loadingCond: true });

  try {
    const cond = await fetchLocalConditions(coords.lat, coords.lon);
    if (state.selectedItem?.data?.id !== probeId) return;
    state.localConditions = cond;
    renderInspectorHtml({ ...baseProps, conditions: cond, loadingCond: false });
  } catch {
    if (state.selectedItem?.data?.id !== probeId) return;
    renderInspectorHtml({ ...baseProps, conditions: null, loadingCond: false });
  }
}

async function requestAiBriefing() {
  const item = state.selectedItem;
  if (!item) return;
  const d = item.data;

  const baseProps = {
    id: item.kind === "station" ? `station-${d.id}` : d.id,
    kindLabel: item.kind === "event" ? d.category : item.kind === "station" ? "Station" : "Coordinate Probe",
    kicker:
      item.kind === "event"
        ? `${sevGlyph(d.sev)} · ${d.category} · ${d.source}`
        : item.kind === "station"
          ? `Monitoring Station · ${d.region}`
          : "Direct Coordinate Probe · Open-Meteo",
    title: item.kind === "station" ? d.name : d.title,
    lat: d.lat,
    lon: d.lon,
    detail: d.detail || "",
    sourceUrl: d.url || null,
    conditions: state.localConditions,
    loadingCond: false,
  };

  renderInspectorHtml({ ...baseProps, briefingState: { loading: true } });

  try {
    const res = await fetch("/api/briefing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: item.kind === "station" ? `${d.name} (${d.region}) Atmospheric Station` : d.title,
        layer: d.layer || "atmosphere",
        category: d.category || "Monitoring Station",
        sev: d.sev || "low",
        lat: d.lat,
        lon: d.lon,
        source: d.source || "Open-Meteo",
        timestamp: d.timestamp || new Date().toISOString(),
        detail: d.detail || "",
        localConditions: state.localConditions,
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body?.error || `Request failed (${res.status}).`);
    renderInspectorHtml({ ...baseProps, briefingState: { data: body } });
  } catch (err) {
    renderInspectorHtml({
      ...baseProps,
      briefingState: { error: err?.message || "Unable to generate AI briefing." },
    });
  }
}

// ---------------------------------------------------------------------------
// Filtering & Live Fetch
// ---------------------------------------------------------------------------

function setLayerFilter(layer) {
  state.activeLayer = layer || "all";
  document.querySelectorAll("#layerFilterBar .seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.layer === state.activeLayer);
  });
  state.globe?.setActiveLayer(state.activeLayer);
  renderSignals();
}

function setDomainView(domain) {
  state.activeDomain = domain;
  document.querySelectorAll("#domainTabs .seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.domain === domain);
  });
  document.getElementById("domainAtmosphere").hidden = domain !== "atmosphere";
  document.getElementById("domainOcean").hidden = domain !== "ocean";
  document.getElementById("domainWater").hidden = domain !== "water";
  const rankEl = document.getElementById("domainRanking");
  if (rankEl) rankEl.hidden = domain !== "ranking";
  document.getElementById("domainCompare").hidden = domain !== "compare";
  if (domain === "ranking") renderRiskRanking();
  if (domain === "compare") renderComparison();
}

async function loadWorldMap() {
  try {
    const res = await fetch("/api/world-map");
    if (!res.ok) return;
    const geo = await res.json();
    state.globe?.setWorldData(geo);
  } catch (err) {
    console.warn("[EARTHOS] World map geometry load failed:", err);
  }
}

async function loadLiveTelemetry(forceRefresh = false) {
  const syncEl = document.getElementById("syncTimestamp");
  const refreshBtn = document.getElementById("refreshBtn");
  const banner = document.getElementById("feedErrorBanner");

  if (refreshBtn) refreshBtn.disabled = true;
  if (syncEl) syncEl.textContent = "Syncing live feeds…";

  try {
    const res = await fetch(`/api/live${forceRefresh ? "?refresh=1" : ""}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);

    state.events = Array.isArray(data.events) ? data.events : [];
    state.stations = Array.isArray(data.stations) ? data.stations : [];
    state.oceanStations = Array.isArray(data.oceanStations) ? data.oceanStations : [];
    state.agroBasins = Array.isArray(data.agroBasins) ? data.agroBasins : [];
    state.sourceHealth = Array.isArray(data.sourceHealth) ? data.sourceHealth : [];
    state.summary = data.summary || state.summary;

    state.globe?.setTelemetry(state.events, state.stations);
    renderMetrics();
    renderSourceHealth();
    renderSignals();
    renderLayers();
    renderStationsTable();
    renderOceanTable();
    renderAgroTable();
    renderRiskRanking();
    if (state.activeDomain === "compare") renderComparison();

    if (syncEl && data.updatedAt) {
      const t = new Date(data.updatedAt);
      syncEl.textContent = `Updated ${t.toISOString().slice(11, 16)} UTC`;
    }

    const errors = data.sources?.errors || [];
    if (banner) {
      if (errors.length > 0) {
        banner.textContent = `Upstream notice: ${errors.join(" · ")}`;
        banner.hidden = false;
      } else {
        banner.hidden = true;
      }
    }
    loadAgentsRegistry();
    loadIntelligence();
  } catch (err) {
    if (syncEl) syncEl.textContent = "Sync failed";
    if (banner) {
      banner.textContent = `Unable to reach live planetary feeds: ${err?.message || "network error"}`;
      banner.hidden = false;
    }
    renderSignals();
    renderStationsTable();
    renderOceanTable();
    renderAgroTable();
    renderSourceHealth();
  } finally {
    if (refreshBtn) refreshBtn.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// Scenario Studio
// ---------------------------------------------------------------------------

function setupScenarioStudio() {
  const presetRow = document.getElementById("scenarioPresets");
  const form = document.getElementById("scenarioForm");
  const output = document.getElementById("scenarioOutput");
  const warming = document.getElementById("scWarming");
  const precip = document.getElementById("scPrecip");
  const soil = document.getElementById("scSoil");
  const warmingVal = document.getElementById("scWarmingVal");
  const precipVal = document.getElementById("scPrecipVal");
  const soilVal = document.getElementById("scSoilVal");
  const runBtn = document.getElementById("runScenarioBtn");
  const resetBtn = document.getElementById("resetScenarioBtn");

  const syncSliders = () => {
    const w = Number(warming.value);
    const p = Number(precip.value);
    const s = Number(soil.value);
    warmingVal.textContent = `${w >= 0 ? "+" : ""}${w.toFixed(1)} °C`;
    precipVal.textContent = `${p >= 0 ? "+" : ""}${p} %`;
    soilVal.textContent = `${s} %`;
  };

  warming?.addEventListener("input", syncSliders);
  precip?.addEventListener("input", syncSliders);
  soil?.addEventListener("input", syncSliders);
  syncSliders();

  if (presetRow) {
    presetRow.innerHTML = SCENARIO_PRESETS.map(
      (p) => `<button type="button" class="preset-btn" data-preset="${esc(p.id)}">${esc(p.label)}</button>`
    ).join("");

    presetRow.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = SCENARIO_PRESETS.find((x) => x.id === btn.dataset.preset);
        if (!p) return;
        document.getElementById("scRegion").value = p.region;
        document.getElementById("scHorizon").value = p.horizon;
        document.getElementById("scHazard").value = p.hazard;
        warming.value = String(p.warming);
        precip.value = String(p.precip);
        soil.value = String(p.soil);
        document.getElementById("scNotes").value = p.notes;
        syncSliders();
      });
    });
  }

  let baselineA = {
    region: SCENARIO_PRESETS[0].region,
    horizon: "90d",
    warmingC: 1.0,
    precipShiftPct: 0,
    soilMoistureDeficitPct: 15,
  };

  const pinBaselineBtn = document.getElementById("pinBaselineBtn");
  const compareBtn = document.getElementById("compareScenarioBtn");

  const readCurrentParams = () => ({
    region: document.getElementById("scRegion").value,
    horizon: document.getElementById("scHorizon").value,
    warmingC: Number(warming.value),
    precipShiftPct: Number(precip.value),
    soilMoistureDeficitPct: Number(soil.value),
  });

  pinBaselineBtn?.addEventListener("click", () => {
    baselineA = readCurrentParams();
    pinBaselineBtn.textContent = `Baseline A Saved (${baselineA.warmingC >= 0 ? "+" : ""}${baselineA.warmingC.toFixed(1)}°C)`;
  });

  compareBtn?.addEventListener("click", async () => {
    if (!output) return;
    compareBtn.disabled = true;
    output.innerHTML = `<div class="output-empty">Calculating deterministic Scenario A vs Scenario B sensitivity…</div>`;
    try {
      const scenarioB = readCurrentParams();
      const res = await fetch("/api/scenario/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioA: baselineA, scenarioB }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `Comparison failed (${res.status}).`);

      const a = data.scenarioA;
      const b = data.scenarioB;
      const fmtDelta = (v) => `${v > 0 ? "+" : ""}${v}`;
      const rows = [
        ["Heat Stress", "heat"],
        ["Water Deficit", "waterDeficit"],
        ["Fire Aridity", "fireAridity"],
        ["Crop Stress", "cropStress"],
        ["Flood Surge", "floodSurge"],
      ];

      output.innerHTML = `
        <div class="sim-header">
          <div class="sim-kicker">Deterministic Sensitivity Comparison · No AI Key Required</div>
          <h3 class="sim-title">Baseline A (${esc(a.stressIndex)}/100) vs Current B (${esc(b.stressIndex)}/100)</h3>
          <p class="sim-summary">
            Composite stress delta: <strong class="tabular">${esc(fmtDelta(data.deltaStressIndex))}</strong> (${esc(a.regime)} → ${esc(b.regime)}).
          </p>
        </div>
        <div class="sim-compare-grid">
          ${rows
            .map(([label, key]) => {
              const av = a.domains[key];
              const bv = b.domains[key];
              const dv = data.domainDeltas[key];
              return `
                <div class="sens-row">
                  <div class="sens-head">
                    <span>${esc(label)}</span>
                    <span class="tabular sens-delta">${esc(av)} → <strong>${esc(bv)}</strong> (${esc(fmtDelta(dv))})</span>
                  </div>
                  <div class="sens-track">
                    <div class="sens-fill sens-a" style="width:${Math.min(100, av)}%"></div>
                    <div class="sens-fill sens-b" style="width:${Math.min(100, bv)}%"></div>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
        <h4 class="sim-subhead">Explicit Assumptions</h4>
        <ul class="sim-list">
          ${(b.assumptions || []).map((step) => `<li>${esc(step)}</li>`).join("")}
        </ul>
        <p class="sim-uncertainty">${esc(data.limitation)}</p>
      `;
    } catch (err) {
      output.innerHTML = `<div class="briefing-error">${esc(err?.message || "Comparison failed.")}</div>`;
    } finally {
      compareBtn.disabled = false;
    }
  });

  resetBtn?.addEventListener("click", () => {
    document.getElementById("scRegion").value = SCENARIO_PRESETS[0].region;
    document.getElementById("scHorizon").value = "90d";
    document.getElementById("scHazard").value = "Compound heat & drought";
    warming.value = "2.0";
    precip.value = "-25";
    soil.value = "35";
    document.getElementById("scNotes").value = "";
    syncSliders();
    if (pinBaselineBtn) pinBaselineBtn.textContent = "Save as Baseline A";
    if (output) {
      output.innerHTML = `<div class="output-empty">Select a preset or adjust parameters, then click <strong>Compare A vs B</strong> for an instant deterministic sensitivity check or <strong>Run AI Simulation</strong> when Gemini is configured.</div>`;
    }
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!output || !runBtn) return;

    runBtn.disabled = true;
    runBtn.textContent = "Running Simulation…";
    output.innerHTML = `<div class="output-empty">Running multi-domain climate stress simulation…</div>`;

    try {
      const res = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          region: document.getElementById("scRegion").value,
          horizon: document.getElementById("scHorizon").value,
          focusHazard: document.getElementById("scHazard").value,
          warmingC: Number(warming.value),
          precipShiftPct: Number(precip.value),
          soilMoistureDeficitPct: Number(soil.value),
          notes: document.getElementById("scNotes").value,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `Simulation failed (${res.status}).`);

      const sevClass = (s) => {
        const lower = String(s || "").toLowerCase();
        if (lower.includes("high") || lower.includes("severe")) return "high";
        if (lower.includes("mod") || lower.includes("elev")) return "med";
        return "low";
      };

      output.innerHTML = `
        <div class="sim-header">
          <div class="sim-kicker">
            <span class="sev-text ${sevClass(data.compositeStressLevel)}">${esc(data.compositeStressLevel)} Stress Regime</span>
            · ${esc(document.getElementById("scRegion").value)} · ${esc(document.getElementById("scHorizon").value)}
          </div>
          <h3 class="sim-title">${esc(data.headline)}</h3>
          <p class="sim-summary">${esc(data.executiveSummary)}</p>
        </div>

        <h4 class="sim-subhead">Domain Impact Breakdown</h4>
        <div class="table-wrap sim-table-wrap">
          <table class="sim-domains">
            <thead>
              <tr>
                <th>Domain</th>
                <th>Severity</th>
                <th>Projection</th>
                <th>Key Mechanism</th>
              </tr>
            </thead>
            <tbody>
              ${(data.domainImpacts || [])
                .map(
                  (d) => `
                  <tr>
                    <td><strong>${esc(d.domain)}</strong></td>
                    <td><span class="sev-text ${sevClass(d.severity)}">${esc(d.severity)}</span></td>
                    <td>${esc(d.projection)}</td>
                    <td>${esc(d.note)}</td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </div>

        <h4 class="sim-subhead">Cascading Risk Chain</h4>
        <ol class="sim-list">
          ${(data.cascadeChain || []).map((step) => `<li>${esc(step)}</li>`).join("")}
        </ol>

        <h4 class="sim-subhead">Prioritized Interventions</h4>
        <ul class="sim-list">
          ${(data.recommendedInterventions || []).map((act) => `<li>${esc(act)}</li>`).join("")}
        </ul>

        <p class="sim-uncertainty">${esc(data.uncertaintyNote)}</p>
      `;
    } catch (err) {
      output.innerHTML = `<div class="briefing-error">${esc(err?.message || "Scenario simulation failed.")}</div>`;
    } finally {
      runBtn.disabled = false;
      runBtn.textContent = "Run Simulation";
    }
  });
}

// ---------------------------------------------------------------------------
// Navigation Highlight & Controls
// ---------------------------------------------------------------------------

function setupNavHighlight() {
  const links = document.querySelectorAll(".nav-link");
  const sections = ["dashboard", "twin", "domains", "agents", "scenarios"];
  const progressBar = document.getElementById("scrollProgressBar");
  if (progressBar) {
    const updateProgress = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
      progressBar.style.width = `${pct.toFixed(1)}%`;
    };
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          links.forEach((l) => l.classList.remove("active"));
          const active = document.querySelector(`.nav-link[href="#${entry.target.id}"]`);
          if (active) active.classList.add("active");
        }
      });
    },
    { rootMargin: "-38% 0px -45% 0px" }
  );
  sections.forEach((id) => {
    const sec = document.getElementById(id);
    if (sec) observer.observe(sec);
  });
}

function setupControls() {
  document.querySelectorAll("#layerFilterBar .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => setLayerFilter(btn.dataset.layer));
  });

  document.querySelectorAll("#domainTabs .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => setDomainView(btn.dataset.domain));
  });

  document.querySelectorAll(".panel-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchPanel(tab.dataset.panel));
  });

  document.getElementById("signalSearch")?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value || "";
    renderSignals();
  });

  document.getElementById("clearWatchlistBtn")?.addEventListener("click", () => {
    state.watchlist = [];
    saveWatchlist();
    renderWatchlist();
  });

  document.getElementById("refreshBtn")?.addEventListener("click", () => {
    loadLiveTelemetry(true);
  });

  document.getElementById("printReportBtn")?.addEventListener("click", () => {
    window.print();
  });

  document.querySelectorAll("#horizonTabs .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#horizonTabs .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderPredictions(btn.dataset.horizon);
    });
  });

  const autoBtn = document.getElementById("globeAutoBtn");
  autoBtn?.addEventListener("click", () => {
    const next = !state.globe?.autoRotate;
    state.globe?.setAutoRotate(next);
    autoBtn.textContent = next ? "Pause Spin" : "Auto Spin";
    autoBtn.setAttribute("aria-pressed", String(next));
  });

  document.getElementById("globeResetBtn")?.addEventListener("click", () => {
    state.globe?.resetView();
  });
  document.getElementById("globeZoomIn")?.addEventListener("click", () => {
    state.globe?.zoomBy(0.25);
  });
  document.getElementById("globeZoomOut")?.addEventListener("click", () => {
    state.globe?.zoomBy(-0.25);
  });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

function boot() {
  const canvas = document.getElementById("earthGlobeCanvas");
  const coordReadout = document.getElementById("coordReadout");
  const hoverLabel = document.getElementById("globeHoverLabel");

  if (canvas) {
    state.globe = new EarthGlobe(canvas, {
      onSelectEvent: (ev) => openEventInspector(ev),
      onSelectStation: (st) => openStationInspector(st),
      onProbeCoords: (coords) => openCoordinateProbe(coords),
      onHoverCoords: (coords, marker) => {
        if (coordReadout) {
          coordReadout.textContent = coords
            ? formatCoord(coords.lat, coords.lon)
            : "Drag to rotate · Click any point to probe";
        }
        if (hoverLabel) {
          if (marker?.kind === "event") {
            hoverLabel.textContent = marker.data.title;
            hoverLabel.style.color = LAYER_COLORS[marker.data.layer] || "#f4f3ef";
          } else if (marker?.kind === "station") {
            hoverLabel.textContent = `${marker.data.name} Station`;
            hoverLabel.style.color = "#d9e0e8";
          } else {
            hoverLabel.textContent = "";
          }
        }
      },
    });
  }

  renderLayers();
  renderWatchlist();
  renderPredictions("7d");
  setupControls();
  setupGeographicExplorer();
  setupScenarioStudio();
  setupNavHighlight();

  loadWorldMap();
  loadAgentsRegistry();
  loadLiveTelemetry(false);
  loadIntelligence();
}

// ---------------------------------------------------------------------------
// Geographic Explorer Search (Open-Meteo Geocoding)
// ---------------------------------------------------------------------------

function setupGeographicExplorer() {
  const form = document.getElementById("explorerSearchForm");
  const input = document.getElementById("explorerSearchInput");
  const resultsEl = document.getElementById("explorerResults");
  const btn = document.getElementById("explorerSearchBtn");
  if (!form || !input || !resultsEl) return;

  const hideResults = () => {
    resultsEl.hidden = true;
    resultsEl.innerHTML = "";
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q.length < 2) {
      resultsEl.innerHTML = `<div class="explorer-empty">Type at least 2 characters (e.g. Tokyo, Cairo, Amazon).</div>`;
      resultsEl.hidden = false;
      return;
    }
    if (btn) btn.disabled = true;
    resultsEl.innerHTML = `<div class="explorer-empty">Searching global places…</div>`;
    resultsEl.hidden = false;
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Search failed");
      const list = Array.isArray(data.results) ? data.results : [];
      if (!list.length) {
        resultsEl.innerHTML = `<div class="explorer-empty">No matching locations found for "${esc(q)}".</div>`;
        return;
      }
      resultsEl.innerHTML = list
        .map(
          (item) => `
          <button type="button" class="explorer-item" data-geo-lat="${esc(item.lat)}" data-geo-lon="${esc(item.lon)}" data-geo-title="${esc(item.name)}${item.country ? `, ${esc(item.country)}` : ""}">
            <span class="explorer-item-name">${esc(item.name)}${item.admin1 ? `, ${esc(item.admin1)}` : ""}</span>
            <span class="explorer-item-meta tabular">${esc(item.country || "")} · ${esc(formatCoord(item.lat, item.lon))}</span>
          </button>
        `
        )
        .join("");

      resultsEl.querySelectorAll(".explorer-item").forEach((el) => {
        el.addEventListener("click", () => {
          const lat = Number(el.dataset.geoLat);
          const lon = Number(el.dataset.geoLon);
          const title = el.dataset.geoTitle || "Selected Region";
          hideResults();
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
          state.globe?.focusOn(lat, lon);
          openCoordinateProbe({ lat, lon }, title);
        });
      });
    } catch (err) {
      resultsEl.innerHTML = `<div class="explorer-empty">${esc(err?.message || "Unable to search locations.")}</div>`;
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideResults();
  });

  document.addEventListener("click", (e) => {
    if (!form.contains(e.target)) hideResults();
  });
}

// ---------------------------------------------------------------------------
// Live Risk Ranking across Stations, Marine Zones & Agro Basins
// ---------------------------------------------------------------------------

function renderRiskRanking() {
  const tbody = document.getElementById("rankingTableBody");
  if (!tbody) return;
  const rows = [];

  for (const s of state.stations) {
    const aqiScore = Number.isFinite(s.aqi) ? Math.min(100, Math.round(s.aqi * 0.55)) : 0;
    const tempScore = Number.isFinite(s.tempC) ? Math.max(0, Math.round((s.tempC - 26) * 2.5)) : 0;
    rows.push({
      name: s.name,
      domain: "Atmosphere",
      reading: Number.isFinite(s.aqi) ? `${s.aqi} US AQI` : fmtVal(s.tempC, "°C"),
      source: "Open-Meteo AQ",
      freshness: formatRelativeTime(s.timestamp),
      score: Math.min(100, aqiScore + tempScore),
      lat: s.lat,
      lon: s.lon,
    });
  }

  for (const b of state.agroBasins) {
    const balPenalty = Number.isFinite(b.waterBalanceMm) && b.waterBalanceMm < 0 ? Math.min(55, Math.round(Math.abs(b.waterBalanceMm) * 8)) : 10;
    const soilPenalty = Number.isFinite(b.soilMoisture) && b.soilMoisture < 0.2 ? Math.round((0.2 - b.soilMoisture) * 220) : 0;
    rows.push({
      name: b.name,
      domain: "Water & Agro",
      reading: Number.isFinite(b.waterBalanceMm) ? `${b.waterBalanceMm > 0 ? "+" : ""}${b.waterBalanceMm} mm/d` : b.moistureStatus,
      source: "Open-Meteo Forecast",
      freshness: formatRelativeTime(b.timestamp),
      score: Math.min(100, balPenalty + soilPenalty),
      lat: b.lat,
      lon: b.lon,
    });
  }

  for (const o of state.oceanStations) {
    const sstScore = Number.isFinite(o.sstC) ? Math.max(10, Math.min(100, Math.round((o.sstC - 16) * 5.8))) : 15;
    rows.push({
      name: o.name,
      domain: "Ocean & Marine",
      reading: fmtVal(o.sstC, "°C SST"),
      source: "Open-Meteo Marine",
      freshness: formatRelativeTime(o.timestamp),
      score: sstScore,
      lat: o.lat,
      lon: o.lon,
    });
  }

  rows.sort((a, b) => b.score - a.score);

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-empty">No live readings available to rank yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map(
      (r, idx) => `
      <tr class="clickable-row" data-rank-lat="${esc(r.lat)}" data-rank-lon="${esc(r.lon)}" data-rank-name="${esc(r.name)}">
        <td class="num">${idx + 1}</td>
        <td><strong>${esc(r.name)}</strong></td>
        <td>${esc(r.domain)}</td>
        <td class="num">${esc(r.reading)}</td>
        <td>${esc(r.source)}</td>
        <td>${esc(r.freshness)}</td>
        <td class="num"><span class="sev-text ${r.score >= 65 ? "high" : r.score >= 40 ? "med" : "low"}">${esc(r.score)}</span></td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll("[data-rank-lat]").forEach((tr) => {
    tr.addEventListener("click", () => {
      const lat = Number(tr.dataset.rankLat);
      const lon = Number(tr.dataset.rankLon);
      const name = tr.dataset.rankName || "Ranked Location";
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      state.globe?.focusOn(lat, lon);
      openCoordinateProbe({ lat, lon }, name);
      document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth" });
    });
  });
}

// ---------------------------------------------------------------------------
// Compound Corridors, Snapshot History & Knowledge Graph
// ---------------------------------------------------------------------------

function formatDelta(current, baseline, unit = "", digits = 0) {
  if (!Number.isFinite(current) || !Number.isFinite(baseline)) return "Baseline only";
  const diff = current - baseline;
  if (Math.abs(diff) < Math.pow(10, -digits) / 2) return `No change (${baseline.toFixed(digits)}${unit})`;
  const sign = diff > 0 ? "+" : "";
  return `${sign}${diff.toFixed(digits)}${unit} vs first sync`;
}

function renderSnapshotHistory(history) {
  const strip = document.getElementById("snapshotHistoryStrip");
  const meta = document.getElementById("snapshotHistoryMeta");
  if (!strip) return;

  if (!Array.isArray(history) || history.length === 0) {
    if (meta) meta.textContent = "No snapshots recorded yet";
    strip.innerHTML = `<p class="signal-empty">Waiting for the first server telemetry sync.</p>`;
    return;
  }

  const first = history[0];
  const latest = history[history.length - 1];
  const hasDelta = history.length >= 2;

  if (meta) {
    meta.textContent = hasDelta
      ? `${history.length} server syncs recorded since ${new Date(first.timestamp).toISOString().slice(11, 16)} UTC`
      : `1 snapshot recorded (${new Date(latest.timestamp).toISOString().slice(11, 16)} UTC) · deltas appear on next sync`;
  }

  strip.innerHTML = `
    <div class="history-stat">
      <span class="history-label">Active Events</span>
      <span class="history-val tabular">${esc(latest.totalEvents ?? "—")}</span>
      <span class="history-delta tabular">${hasDelta ? esc(formatDelta(latest.totalEvents, first.totalEvents)) : "First observation"}</span>
    </div>
    <div class="history-stat">
      <span class="history-label">High Severity</span>
      <span class="history-val tabular">${esc(latest.highSeverity ?? "—")}</span>
      <span class="history-delta tabular">${hasDelta ? esc(formatDelta(latest.highSeverity, first.highSeverity)) : "First observation"}</span>
    </div>
    <div class="history-stat">
      <span class="history-label">Station Avg AQI</span>
      <span class="history-val tabular">${Number.isFinite(latest.avgStationAqi) ? esc(latest.avgStationAqi) : "—"}</span>
      <span class="history-delta tabular">${hasDelta ? esc(formatDelta(latest.avgStationAqi, first.avgStationAqi, " AQI")) : "First observation"}</span>
    </div>
    <div class="history-stat">
      <span class="history-label">Risk Pressure</span>
      <span class="history-val tabular">${Number.isFinite(latest.riskPressure) ? esc(latest.riskPressure) : "—"}</span>
      <span class="history-delta tabular">${hasDelta ? esc(formatDelta(latest.riskPressure, first.riskPressure)) : "First observation"}</span>
    </div>
  `;
}

function renderCorridors(corridors) {
  const wrap = document.getElementById("corridorsList");
  const countEl = document.getElementById("corridorsCount");
  if (!wrap) return;

  if (!Array.isArray(corridors) || corridors.length === 0) {
    if (countEl) countEl.textContent = "0 overlapping corridors detected";
    wrap.innerHTML = `<p class="signal-empty">No compound hazard corridors currently exceed proximity or stress thresholds.</p>`;
    return;
  }

  if (countEl) {
    countEl.textContent = `${corridors.length} deterministic corridor${corridors.length === 1 ? "" : "s"} · click to focus globe`;
  }

  wrap.innerHTML = corridors
    .map((c) => {
      const evidenceText = Array.isArray(c.evidence)
        ? c.evidence.slice(0, 2).join(" · ")
        : String(c.evidence || "");
      return `
      <button type="button" class="corridor-card" data-corridor-lat="${esc(c.lat)}" data-corridor-lon="${esc(c.lon)}" data-corridor-title="${esc(c.title)}">
        <div class="corridor-top">
          <span class="sev-text ${c.severity === "high" ? "high" : c.severity === "med" ? "med" : "low"}">${esc(sevGlyph(c.severity))}</span>
          <span class="tabular">${esc(formatCoord(c.lat, c.lon))}</span>
        </div>
        <div class="corridor-title">${esc(c.title)}</div>
        <div class="corridor-summary">${esc(c.metricsSummary || evidenceText || "")}</div>
        ${c.metricsSummary && evidenceText ? `<div class="corridor-summary">${esc(evidenceText)}</div>` : ""}
        <div class="corridor-method">${esc(c.kind || "spatial")} · ${esc(c.method || "deterministic")}</div>
      </button>
    `;
    })
    .join("");

  wrap.querySelectorAll(".corridor-card").forEach((card) => {
    card.addEventListener("click", () => {
      const lat = Number(card.dataset.corridorLat);
      const lon = Number(card.dataset.corridorLon);
      const title = card.dataset.corridorTitle || "Compound Corridor";
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      state.globe?.focusOn(lat, lon);
      openCoordinateProbe({ lat, lon }, title);
      document.getElementById("dashboard")?.scrollIntoView({ behavior: "smooth" });
    });
  });
}

async function loadIntelligence() {
  try {
    const res = await fetch("/api/intelligence");
    if (!res.ok) return;
    const data = await res.json();
    renderSnapshotHistory(data.history || []);
    renderCorridors(data.corridors || []);
    renderKnowledgeGraph(
      document.getElementById("knowledgeGraphWrap"),
      document.getElementById("knowledgeGraphCaption"),
      data.graph
    );
  } catch (err) {
    console.warn("[EARTHOS] Intelligence feed load failed:", err);
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}
