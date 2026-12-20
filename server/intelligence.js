/**
 * INFINITY EARTHOS — Deterministic Geospatial & Knowledge Graph Intelligence
 * Pure mathematical correlation helpers (clearly distinguished from LLM inference).
 * - Great-circle proximity clustering (Haversine)
 * - Cross-hazard compound corridor detection from live feeds
 * - Structured project Knowledge Graph builder
 * - Live Master Planetary Intelligence Report generator (Markdown)
 */

const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return Infinity;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Finds real spatial overlaps between active events and monitoring stations.
 * Pure geometric distance clustering — never claims causal certainty.
 */
export function detectCompoundCorridors(telemetry, radiusKm = 1200) {
  const events = Array.isArray(telemetry?.events) ? telemetry.events : [];
  const stations = Array.isArray(telemetry?.stations) ? telemetry.stations : [];
  const agroBasins = Array.isArray(telemetry?.agroBasins) ? telemetry.agroBasins : [];
  const oceanStations = Array.isArray(telemetry?.oceanStations) ? telemetry.oceanStations : [];

  const corridors = [];

  // 1. High-AQI or active-weather anchor stations near active hazard events
  for (const st of stations) {
    const nearby = events
      .map((ev) => ({ ev, distKm: Math.round(haversineKm(st.lat, st.lon, ev.lat, ev.lon)) }))
      .filter((x) => x.distKm <= radiusKm)
      .sort((a, b) => a.distKm - b.distKm);

    if (nearby.length > 0 || (Number.isFinite(st.aqi) && st.aqi >= 120)) {
      const highNearby = nearby.filter((x) => x.ev.sev === "high").length;
      const fireNearby = nearby.filter((x) => x.ev.layer === "fire").length;
      corridors.push({
        id: `corridor-st-${st.id}`,
        title: `${st.name} (${st.region})`,
        kind: "Urban-Hazard Proximity",
        lat: st.lat,
        lon: st.lon,
        severity: highNearby >= 1 || (Number.isFinite(st.aqi) && st.aqi >= 150) ? "high" : "med",
        nearbyCount: nearby.length,
        metricsSummary: [
          Number.isFinite(st.aqi) ? `AQI ${st.aqi}` : null,
          Number.isFinite(st.tempC) ? `${st.tempC}°C` : null,
          fireNearby > 0 ? `${fireNearby} fire obs` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        evidence: nearby.slice(0, 3).map((x) => `${x.ev.title} (${x.distKm} km, ${x.ev.source})`),
        method: `Haversine proximity ≤ ${radiusKm} km`,
      });
    }
  }

  // 2. Agricultural / water basins under dry stress or evap deficit near hazards
  for (const b of agroBasins) {
    const nearby = events
      .map((ev) => ({ ev, distKm: Math.round(haversineKm(b.lat, b.lon, ev.lat, ev.lon)) }))
      .filter((x) => x.distKm <= radiusKm)
      .sort((a, b) => a.distKm - b.distKm);

    if (b.moistureStatus !== "Balanced" || nearby.length > 0) {
      corridors.push({
        id: `corridor-ag-${b.id}`,
        title: `${b.name} (${b.cropFocus})`,
        kind: "Watershed & Food Security",
        lat: b.lat,
        lon: b.lon,
        severity: b.moistureStatus === "Dry stress" ? "high" : "med",
        nearbyCount: nearby.length,
        metricsSummary: [
          b.moistureStatus,
          Number.isFinite(b.waterBalanceMm) ? `Balance ${b.waterBalanceMm > 0 ? "+" : ""}${b.waterBalanceMm} mm` : null,
          Number.isFinite(b.soilMoisture) ? `Soil ${b.soilMoisture}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        evidence: nearby.slice(0, 2).map((x) => `${x.ev.title} (${x.distKm} km, ${x.ev.source})`),
        method: `Basin water balance + proximity ≤ ${radiusKm} km`,
      });
    }
  }

  // 3. Ocean warm-watch zones with nearby marine storms or coastal hazards
  for (const o of oceanStations) {
    const nearby = events
      .map((ev) => ({ ev, distKm: Math.round(haversineKm(o.lat, o.lon, ev.lat, ev.lon)) }))
      .filter((x) => x.distKm <= radiusKm * 1.4)
      .sort((a, b) => a.distKm - b.distKm);

    if (o.thermalWatch === "Warm watch" || nearby.length > 0) {
      corridors.push({
        id: `corridor-oc-${o.id}`,
        title: `${o.name} (${o.basin})`,
        kind: "Marine Thermal & Hazard",
        lat: o.lat,
        lon: o.lon,
        severity: o.thermalWatch === "Warm watch" && nearby.length > 0 ? "high" : "med",
        nearbyCount: nearby.length,
        metricsSummary: [
          o.thermalWatch,
          Number.isFinite(o.sstC) ? `SST ${o.sstC}°C` : null,
          Number.isFinite(o.waveHeightM) ? `Waves ${o.waveHeightM} m` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        evidence: nearby.slice(0, 2).map((x) => `${x.ev.title} (${x.distKm} km, ${x.ev.source})`),
        method: `Marine SST threshold (≥28.5°C) + proximity`,
      });
    }
  }

  const order = { high: 0, med: 1, low: 2 };
  return corridors
    .sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3) || b.nearbyCount - a.nearbyCount)
    .slice(0, 10);
}

/**
 * Constructs a clean 4-column knowledge graph linking live sources -> Earth layers ->
 * specialist agents -> active proximity corridors.
 */
export function buildKnowledgeGraph(telemetry, agents = [], corridors = []) {
  const nodes = [];
  const edges = [];

  const sourceHealth = Array.isArray(telemetry?.sourceHealth) ? telemetry.sourceHealth : [];
  for (const s of sourceHealth) {
    nodes.push({
      id: `src:${s.id}`,
      col: 0,
      kind: "Source",
      label: s.name.replace("Open-Meteo ", "OM "),
      meta: `${s.status} · ${s.records} rec`,
    });
  }

  const layers = [
    { id: "atmosphere", label: "Atmosphere" },
    { id: "hydrosphere", label: "Hydrosphere" },
    { id: "biosphere", label: "Biosphere" },
    { id: "fire", label: "Fire & Thermal" },
    { id: "seismic", label: "Seismic" },
    { id: "anthroposphere", label: "Anthroposphere" },
  ];
  const byLayer = telemetry?.summary?.byLayer || {};
  for (const l of layers) {
    nodes.push({
      id: `layer:${l.id}`,
      col: 1,
      kind: "Layer",
      label: l.label,
      meta: `${byLayer[l.id] || 0} active`,
    });
  }

  const sourceToLayers = {
    eonet: ["fire", "atmosphere", "hydrosphere", "biosphere", "seismic"],
    usgs: ["seismic"],
    openMeteoAtmosphere: ["atmosphere", "anthroposphere"],
    openMeteoMarine: ["hydrosphere", "biosphere"],
    openMeteoAgro: ["hydrosphere", "biosphere"],
  };
  for (const [srcId, layerIds] of Object.entries(sourceToLayers)) {
    if (!nodes.some((n) => n.id === `src:${srcId}`)) continue;
    for (const lid of layerIds) {
      edges.push({ from: `src:${srcId}`, to: `layer:${lid}` });
    }
  }

  const agentLayerMap = {
    climate: "atmosphere",
    weather: "atmosphere",
    disaster: "seismic",
    flood: "hydrosphere",
    wildfire: "fire",
    water: "hydrosphere",
    agriculture: "biosphere",
    ocean: "hydrosphere",
    forest: "biosphere",
    "air-quality": "anthroposphere",
    biodiversity: "biosphere",
    urban: "anthroposphere",
  };
  for (const a of agents.slice(0, 12)) {
    nodes.push({
      id: `agent:${a.id}`,
      col: 2,
      kind: "Agent",
      label: a.name.replace(" Intelligence Agent", "").replace(" Environmental Agent", ""),
      meta: a.domain,
    });
    const lid = agentLayerMap[a.id];
    if (lid) edges.push({ from: `layer:${lid}`, to: `agent:${a.id}` });
  }

  for (const c of corridors.slice(0, 6)) {
    nodes.push({
      id: `cor:${c.id}`,
      col: 3,
      kind: "Corridor",
      label: c.title.split(" (")[0],
      meta: `${c.severity} · ${c.nearbyCount} nearby`,
    });
    if (c.kind.includes("Urban")) edges.push({ from: "agent:urban", to: `cor:${c.id}` });
    if (c.kind.includes("Urban")) edges.push({ from: "agent:air-quality", to: `cor:${c.id}` });
    if (c.kind.includes("Watershed")) edges.push({ from: "agent:water", to: `cor:${c.id}` });
    if (c.kind.includes("Watershed")) edges.push({ from: "agent:agriculture", to: `cor:${c.id}` });
    if (c.kind.includes("Marine")) edges.push({ from: "agent:ocean", to: `cor:${c.id}` });
    if (c.kind.includes("Marine")) edges.push({ from: "agent:biodiversity", to: `cor:${c.id}` });
  }

  // Keep only edges whose endpoints exist
  const nodeIds = new Set(nodes.map((n) => n.id));
  const validEdges = edges.filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to));

  return { nodes, edges: validEdges };
}

/**
 * Generates a downloadable, evidence-grounded Markdown Master Intelligence Report.
 */
export function generateMarkdownReport(telemetry, corridors = [], agents = [], aiConfigured = false) {
  const s = telemetry?.summary || {};
  const lines = [
    "# INFINITY EARTHOS — Planetary Intelligence Report",
    "",
    `**Brand**: Cloud Dynasty · **Generated**: ${new Date().toISOString()}`,
    `**Snapshot Timestamp**: ${telemetry?.updatedAt || "Unavailable"}`,
    `**AI Briefings Enabled**: ${aiConfigured ? "Yes (GEMINI_API_KEY configured)" : "No (server secret not yet configured)"}`,
    "",
    "---",
    "",
    "## 1. Executive Telemetry Summary",
    "",
    "| Indicator | Value | Notes |",
    "|---|---|---|",
    `| Environmental Health Index | ${Number.isFinite(s.environmentalHealthIndex) ? `${s.environmentalHealthIndex} / 100` : "—"} | Derived strictly from live hazard pressure |`,
    `| Planetary Risk Pressure | ${Number.isFinite(s.planetaryRiskPressure) ? `${s.planetaryRiskPressure} / 100` : "—"} | Weighted active alerts + station AQI + agro stress |`,
    `| Active Observations | ${s.totalEvents ?? 0} | ${s.highSeverity ?? 0} high · ${s.medSeverity ?? 0} moderate · ${s.lowSeverity ?? 0} low |`,
    `| Station Avg US AQI | ${Number.isFinite(s.avgStationAqi) ? s.avgStationAqi : "—"} | 6 global anchor stations (Open-Meteo) |`,
    `| Peak Ocean SST | ${Number.isFinite(s.maxSstC) ? `${s.maxSstC} °C` : "—"} | 4 ocean buoys (Open-Meteo Marine) |`,
    `| Agro Basins Under Stress | ${s.basinsUnderStress ?? 0} / ${(telemetry?.agroBasins || []).length} | Based on ET₀ balance and soil moisture |`,
    "",
    "## 2. Data Source Health & Provenance",
    "",
    "| Source | Status | Records | Latency (ms) | License |",
    "|---|---|---|---|---|",
    ...(telemetry?.sourceHealth || []).map(
      (src) =>
        `| ${src.name} | ${src.status} | ${src.records} | ${Number.isFinite(src.latencyMs) ? src.latencyMs : "—"} | ${src.license} |`
    ),
    "",
    "## 3. High-Severity Active Observations (Top 15)",
    "",
    ...(telemetry?.events || [])
      .filter((e) => e.sev === "high")
      .slice(0, 15)
      .map(
        (ev) =>
          `- **${ev.title}** (${ev.category}, ${ev.source}) — ${ev.lat}, ${ev.lon} · ${ev.detail}`
      ),
    "",
    "## 4. Compound Proximity Corridors (Deterministic Geospatial Check)",
    "",
    ...(corridors.length
      ? corridors.map(
          (c) =>
            `- **${c.title}** [${c.severity.toUpperCase()}] — ${c.metricsSummary || c.kind} (${c.nearbyCount} nearby events; method: ${c.method})`
        )
      : ["- No proximity clusters detected in current snapshot."]),
    "",
    "## 5. Specialist Intelligence Agent Catalog (12)",
    "",
    "| Agent | Domain | Data Ready | Primary Limitation |",
    "|---|---|---|---|",
    ...agents.map(
      (a) => `| ${a.name} | ${a.domain} | ${a.dataReady ? "Yes" : "No"} | ${a.limitations} |`
    ),
    "",
    "## 6. Known Limitations & Planned Integrations",
    "",
    "- Forecast horizon charts in the web UI represent illustrative planning baselines, not ensemble NWP runs.",
    "- NASA FIRMS active fire pixels, Copernicus Sentinel NDVI rasters, NOAA Coral Reef Watch DHW, and GRACE groundwater datasets require external credentials/pipelines not yet configured.",
    "- No automated authoritative public emergency warnings are issued; always verify with official civil-defense agencies.",
    "- This report is generated dynamically from live open feeds in Markdown format. Binary `.docx` export is not enabled; use the browser **Print / Save PDF** button for PDF output.",
    "",
    "---",
    "*Cloud Dynasty — Beyond Boundaries. Beyond Time.*",
  ];

  return lines.join("\n");
}
