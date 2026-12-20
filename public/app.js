/**
 * INFINITY EARTHOS — Client Application
 * Cloud Dynasty Design System · Aero Nexus Intelligence
 * Prototype: Planetary Digital Twin Dashboard
 */

// ---------------------------------------------------------------------------
// Domain models (mock planetary intelligence)
// ---------------------------------------------------------------------------

const METRICS = [
  { id: "temp", label: "Global Temp Anomaly", value: "+1.42°C", delta: "+0.08 vs 2020s", dir: "up" },
  { id: "co2", label: "Atmospheric CO₂", value: "427.3 ppm", delta: "+2.1 ppm/yr", dir: "up" },
  { id: "ice", label: "Arctic Sea Ice", value: "4.8 M km²", delta: "−12% decade", dir: "up" },
  { id: "water", label: "Water Stress Index", value: "0.61", delta: "Elevated", dir: "neutral" },
  { id: "fire", label: "Active Fire Hotspots", value: "1,284", delta: "Seasonal high", dir: "up" },
  { id: "aqi", label: "Global AQI (pop-w)", value: "78", delta: "Moderate", dir: "neutral" },
];

const ALERTS = [
  { sev: "high", title: "Extreme heat risk — South Asia corridor", meta: "Pakistan · India · Bangladesh · 72h outlook", region: "SAS" },
  { sev: "high", title: "Wildfire expansion — Western North America", meta: "California · Oregon · B.C. · humidity collapse", region: "WNA" },
  { sev: "med", title: "Drought intensification — Horn of Africa", meta: "Rainfall deficit > 40% seasonal", region: "HOA" },
  { sev: "med", title: "Flood probability rise — Lower Mekong", meta: "Monsoon + reservoir stress", region: "SEA" },
  { sev: "low", title: "Coral bleaching watch — Great Barrier Reef", meta: "SST anomaly +1.1°C local", region: "AUS" },
];

const LAYERS = [
  { icon: "☁", title: "Atmosphere", desc: "Temperature, humidity, aerosols, greenhouse gases, jet streams and extreme weather precursors." },
  { icon: "🌊", title: "Hydrosphere", desc: "Ocean heat content, sea level, precipitation, groundwater, river discharge and drought indices." },
  { icon: "🌳", title: "Biosphere", desc: "Vegetation health, forest cover change, agricultural stress, biodiversity indicators." },
  { icon: "🔥", title: "Fire & Hazard", desc: "Active fires, fuel moisture, burn probability, landslide and flood susceptibility." },
  { icon: "🏙", title: "Anthroposphere", desc: "Urban heat islands, emissions inventories, infrastructure exposure and population vulnerability." },
  { icon: "🛰", title: "Observation Fabric", desc: "Satellite constellations, in-situ networks, IoT and crowdsourced ground truth fused in real time." },
];

const PREDICTIONS = {
  "7d": [
    { title: "Heatwave Probability", value: "68%", note: "South Asia & Middle East corridor" },
    { title: "Fire Weather Index", value: "Elevated", note: "W. North America & Mediterranean" },
    { title: "Heavy Rain Risk", value: "42%", note: "SE Asia monsoon belt" },
    { title: "Air Quality Spike", value: "Moderate", note: "Indo-Gangetic & N. China" },
  ],
  "30d": [
    { title: "Drought Expansion", value: "High", note: "Horn of Africa & SW USA" },
    { title: "Crop Stress Index", value: "0.58", note: "Key breadbasket regions" },
    { title: "Cyclone Genesis", value: "Above avg", note: "Atlantic & W. Pacific basins" },
    { title: "River Flood Outlook", value: "Watch", note: "Lower Mekong & Ganges" },
  ],
  "90d": [
    { title: "Seasonal Temp", value: "+0.9°C", note: "Relative to 1991–2020 baseline" },
    { title: "Water Storage", value: "−18%", note: "Major reservoir systems" },
    { title: "Fire Season Length", value: "+12 days", note: "Projected vs last decade" },
    { title: "Ag Yield Risk", value: "Elevated", note: "Maize & wheat belts" },
  ],
  "1y": [
    { title: "Annual Temp Trajectory", value: "+1.5°C", note: "Likely exceedance window" },
    { title: "Sea Level Contribution", value: "+4.2 mm", note: "Thermal + ice mass loss" },
    { title: "Forest Loss Risk", value: "High", note: "Amazon & Congo basins" },
    { title: "Climate Migration Pressure", value: "Rising", note: "Hotspot regions mapped" },
  ],
};

const SCENARIOS = [
  { id: "S-01", title: "Compound heat + drought (South Asia)", risk: "high", note: "Simultaneous extremes stress water, power and agriculture." },
  { id: "S-02", title: "Megafire year (Western Americas)", risk: "high", note: "Low snowpack + early season aridity cascade." },
  { id: "S-03", title: "Monsoon failure variant", risk: "med", note: "Delayed onset + weak intensity over India." },
  { id: "S-04", title: "Atlantic hurricane clustering", risk: "med", note: "Warm pool + favourable shear patterns." },
];

// ---------------------------------------------------------------------------
// Render helpers
// ---------------------------------------------------------------------------

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function renderMetrics() {
  const grid = document.getElementById("metricsGrid");
  if (!grid) return;
  grid.innerHTML = "";
  METRICS.forEach((m) => {
    const card = el("div", "metric-card");
    card.innerHTML = `
      <div class="metric-label">${m.label}</div>
      <div class="metric-value">${m.value}</div>
      <div class="metric-delta ${m.dir}">${m.delta}</div>
    `;
    grid.appendChild(card);
  });
}

function renderAlerts() {
  const list = document.getElementById("alertList");
  const count = document.getElementById("alertCount");
  if (!list) return;
  list.innerHTML = "";
  if (count) count.textContent = String(ALERTS.filter((a) => a.sev === "high").length);
  ALERTS.forEach((a) => {
    const item = el("li", "alert-item");
    item.innerHTML = `
      <span class="alert-sev ${a.sev}">${a.sev.toUpperCase()}</span>
      <span class="alert-title">${a.title}</span>
      <span class="alert-meta">${a.meta}</span>
    `;
    list.appendChild(item);
  });
}

function renderLayers() {
  const grid = document.getElementById("layersGrid");
  if (!grid) return;
  grid.innerHTML = "";
  LAYERS.forEach((l) => {
    const card = el("div", "layer-card");
    card.innerHTML = `
      <div class="layer-icon">${l.icon}</div>
      <h4>${l.title}</h4>
      <p>${l.desc}</p>
    `;
    grid.appendChild(card);
  });
}

function renderPredictions(horizon = "7d") {
  const grid = document.getElementById("predGrid");
  if (!grid) return;
  const items = PREDICTIONS[horizon] || PREDICTIONS["7d"];
  grid.innerHTML = "";
  items.forEach((p) => {
    const card = el("div", "pred-card");
    card.innerHTML = `
      <h4>${p.title}</h4>
      <div class="pred-value">${p.value}</div>
      <p>${p.note}</p>
    `;
    grid.appendChild(card);
  });
}

function renderScenarios() {
  const list = document.getElementById("scenarioList");
  if (!list) return;
  list.innerHTML = "";
  SCENARIOS.forEach((s) => {
    const item = el("div", "scenario-item");
    item.innerHTML = `
      <span class="scenario-id">${s.id}</span>
      <div>
        <h4>${s.title}</h4>
        <p>${s.note}</p>
      </div>
      <span class="scenario-risk ${s.risk}">${s.risk.toUpperCase()}</span>
    `;
    list.appendChild(item);
  });
}

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------

function setupHorizonChips() {
  document.querySelectorAll(".chip[data-horizon]").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip[data-horizon]").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      renderPredictions(chip.dataset.horizon);
    });
  });
}

function setupNavHighlight() {
  const links = document.querySelectorAll(".nav-link");
  const sections = ["dashboard", "twin", "predictions", "alerts", "intelligence", "about"];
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
    { rootMargin: "-40% 0px -40% 0px" }
  );
  sections.forEach((id) => {
    const sec = document.getElementById(id);
    if (sec) observer.observe(sec);
  });
}

// ---------------------------------------------------------------------------
// Core logic (testable pure functions)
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
// Boot
// ---------------------------------------------------------------------------

function boot() {
  renderMetrics();
  renderAlerts();
  renderLayers();
  renderPredictions("7d");
  renderScenarios();
  setupHorizonChips();
  setupNavHighlight();

  const status = document.getElementById("statusBtn");
  if (status) {
    status.addEventListener("click", () => {
      status.textContent = status.textContent === "SYSTEM LIVE" ? "SYNCING…" : "SYSTEM LIVE";
    });
  }

  console.info("[EARTHOS] Infinity EarthOS prototype online · Cloud Dynasty");
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}
