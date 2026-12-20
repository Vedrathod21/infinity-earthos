const CACHE_TTL_MS = 3 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 7500;
const MAX_HISTORY_SNAPSHOTS = 20;

let liveCache = {
  expiresAt: 0,
  data: null,
};

const snapshotHistory = [];

export const MONITORING_STATIONS = [
  { id: "del", name: "New Delhi", region: "South Asia", lat: 28.6139, lon: 77.209 },
  { id: "sfo", name: "San Francisco", region: "Western North America", lat: 37.7749, lon: -122.4194 },
  { id: "nbo", name: "Nairobi", region: "East Africa", lat: -1.2921, lon: 36.8219 },
  { id: "mao", name: "Manaus", region: "Amazon Basin", lat: -3.119, lon: -60.0217 },
  { id: "syd", name: "Sydney", region: "Eastern Australia", lat: -33.8688, lon: 151.2093 },
  { id: "lyr", name: "Svalbard", region: "Arctic Circle", lat: 78.2232, lon: 15.6267 },
];

export const OCEAN_STATIONS = [
  { id: "gbr", name: "Great Barrier Reef", basin: "Coral Sea", lat: -18.28, lon: 147.69 },
  { id: "nat", name: "North Atlantic Drift", basin: "North Atlantic", lat: 38.5, lon: -55.0 },
  { id: "nin", name: "Equatorial Pacific", basin: "ENSO Niño 3.4 Zone", lat: 0.0, lon: -145.0 },
  { id: "arb", name: "Arabian Sea", basin: "Northern Indian Ocean", lat: 16.0, lon: 64.0 },
];

export const AGRO_BASINS = [
  { id: "pnb", name: "Punjab Plains", region: "Indo-Gangetic Plain", cropFocus: "Wheat & Rice", lat: 30.9, lon: 75.85 },
  { id: "iow", name: "Iowa Corn Belt", region: "Midwest North America", cropFocus: "Maize & Soy", lat: 41.6, lon: -93.6 },
  { id: "mek", name: "Lower Mekong", region: "Lower Mekong Delta", cropFocus: "Rice & Aquaculture", lat: 10.04, lon: 105.78 },
  { id: "hoa", name: "Rift Valley / Horn", region: "Horn of Africa", cropFocus: "Maize & Pastoral", lat: 2.04, lon: 41.5 },
];

async function fetchJsonWithTimeout(url, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json", "User-Agent": "InfinityEarthOS/1.0" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    const json = await res.json();
    return { json, latencyMs: Date.now() - startedAt };
  } finally {
    clearTimeout(timer);
  }
}

function mapEonetCategoryToLayer(categoryId) {
  switch (categoryId) {
    case "wildfires":
      return { layer: "fire", defaultSev: "med" };
    case "severeStorms":
    case "tempExtremes":
    case "dustHaze":
      return { layer: "atmosphere", defaultSev: "med" };
    case "floods":
    case "seaLakeIce":
    case "waterColor":
    case "drought":
      return { layer: "hydrosphere", defaultSev: "med" };
    case "volcanoes":
    case "earthquakes":
    case "landslides":
      return { layer: "seismic", defaultSev: "med" };
    case "manmade":
      return { layer: "anthroposphere", defaultSev: "med" };
    default:
      return { layer: "biosphere", defaultSev: "low" };
  }
}

function extractEonetCoords(geometry) {
  if (!Array.isArray(geometry) || geometry.length === 0) return null;
  const latest = geometry[geometry.length - 1];
  const coords = latest?.coordinates;
  if (!Array.isArray(coords)) return null;
  if (latest.type === "Point" && coords.length >= 2) {
    return { lon: Number(coords[0]), lat: Number(coords[1]), date: latest.date };
  }
  if (latest.type === "Polygon" && Array.isArray(coords[0]) && coords[0].length > 0) {
    let sumLon = 0;
    let sumLat = 0;
    let count = 0;
    for (const pt of coords[0]) {
      if (Array.isArray(pt) && pt.length >= 2) {
        sumLon += Number(pt[0]);
        sumLat += Number(pt[1]);
        count += 1;
      }
    }
    if (count > 0) {
      return { lon: sumLon / count, lat: sumLat / count, date: latest.date };
    }
  }
  return null;
}

async function fetchEonetEvents() {
  const url = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=35";
  const { json: data, latencyMs } = await fetchJsonWithTimeout(url);
  const events = Array.isArray(data?.events) ? data.events : [];
  const normalized = [];

  for (const ev of events) {
    const pt = extractEonetCoords(ev.geometry);
    if (!pt || !Number.isFinite(pt.lat) || !Number.isFinite(pt.lon)) continue;
    const cat = ev.categories?.[0] || { id: "other", title: "Environmental Event" };
    const { layer, defaultSev } = mapEonetCategoryToLayer(cat.id);
    const latestGeo = ev.geometry?.[ev.geometry.length - 1];
    const mag = Number(latestGeo?.magnitudeValue);
    let sev = defaultSev;
    if (cat.id === "severeStorms" && Number.isFinite(mag) && mag >= 64) sev = "high";
    if (cat.id === "wildfires" && Number.isFinite(mag) && mag >= 500) sev = "high";
    if (cat.id === "volcanoes") sev = "high";
    if (cat.id === "floods" || cat.id === "drought") sev = "high";

    normalized.push({
      id: `eonet-${ev.id}`,
      title: String(ev.title || cat.title),
      layer,
      category: String(cat.title || "Hazard"),
      sev,
      lat: Number(pt.lat.toFixed(3)),
      lon: Number(pt.lon.toFixed(3)),
      timestamp: pt.date || new Date().toISOString(),
      source: "NASA EONET",
      magnitude: Number.isFinite(mag) ? mag : null,
      unit: latestGeo?.magnitudeUnit || null,
      detail: Number.isFinite(mag) && latestGeo?.magnitudeUnit
        ? `${cat.title} · ${mag} ${latestGeo.magnitudeUnit}`
        : `${cat.title} · Open observation`,
      url: ev.sources?.[0]?.url || ev.link || null,
    });
  }
  return { events: normalized, latencyMs };
}

async function fetchUsgsQuakes() {
  const url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson";
  const { json: data, latencyMs } = await fetchJsonWithTimeout(url);
  const features = Array.isArray(data?.features) ? data.features : [];
  const events = features
    .map((f) => {
      const coords = f?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) return null;
      const mag = Number(f.properties?.mag);
      if (!Number.isFinite(mag)) return null;
      const depth = Number(coords[2]);
      const sev = mag >= 6.0 ? "high" : mag >= 5.2 ? "med" : "low";
      return {
        id: `usgs-${f.id}`,
        title: String(f.properties?.title || `M${mag.toFixed(1)} Earthquake`),
        layer: "seismic",
        category: "Earthquake",
        sev,
        lat: Number(coords[1].toFixed(3)),
        lon: Number(coords[0].toFixed(3)),
        timestamp: f.properties?.time ? new Date(f.properties.time).toISOString() : new Date().toISOString(),
        source: "USGS",
        magnitude: Number(mag.toFixed(1)),
        unit: "Mw",
        detail: Number.isFinite(depth)
          ? `Magnitude ${mag.toFixed(1)} · Depth ${depth.toFixed(0)} km`
          : `Magnitude ${mag.toFixed(1)}`,
        url: f.properties?.url || null,
      };
    })
    .filter(Boolean)
    .slice(0, 20);
  return { events, latencyMs };
}

async function fetchStationsTelemetry() {
  const lats = MONITORING_STATIONS.map((s) => s.lat).join(",");
  const lons = MONITORING_STATIONS.map((s) => s.lon).join(",");
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation`;
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=us_aqi,pm2_5,ozone`;

  const [weatherRes, aqRes] = await Promise.allSettled([
    fetchJsonWithTimeout(weatherUrl),
    fetchJsonWithTimeout(aqUrl),
  ]);

  if (weatherRes.status === "rejected" && aqRes.status === "rejected") {
    throw new Error("Open-Meteo weather and air-quality feeds unreachable.");
  }

  const weatherArr = weatherRes.status === "fulfilled"
    ? (Array.isArray(weatherRes.value.json) ? weatherRes.value.json : [weatherRes.value.json])
    : [];
  const aqArr = aqRes.status === "fulfilled"
    ? (Array.isArray(aqRes.value.json) ? aqRes.value.json : [aqRes.value.json])
    : [];
  const latencyMs = Math.max(
    weatherRes.status === "fulfilled" ? weatherRes.value.latencyMs : 0,
    aqRes.status === "fulfilled" ? aqRes.value.latencyMs : 0
  );

  const stations = MONITORING_STATIONS.map((station, idx) => {
    const w = weatherArr[idx]?.current || {};
    const a = aqArr[idx]?.current || {};
    return {
      ...station,
      tempC: Number.isFinite(w.temperature_2m) ? Number(w.temperature_2m.toFixed(1)) : null,
      humidity: Number.isFinite(w.relative_humidity_2m) ? Math.round(w.relative_humidity_2m) : null,
      windKmh: Number.isFinite(w.wind_speed_10m) ? Number(w.wind_speed_10m.toFixed(1)) : null,
      precipMm: Number.isFinite(w.precipitation) ? Number(w.precipitation.toFixed(1)) : null,
      aqi: Number.isFinite(a.us_aqi) ? Math.round(a.us_aqi) : null,
      pm25: Number.isFinite(a.pm2_5) ? Number(a.pm2_5.toFixed(1)) : null,
      ozone: Number.isFinite(a.ozone) ? Number(a.ozone.toFixed(1)) : null,
      timestamp: w.time || a.time || new Date().toISOString(),
    };
  });

  return { stations, latencyMs };
}

async function fetchOceanTelemetry() {
  const lats = OCEAN_STATIONS.map((s) => s.lat).join(",");
  const lons = OCEAN_STATIONS.map((s) => s.lon).join(",");
  const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${lats}&longitude=${lons}&current=wave_height,wave_period,sea_surface_temperature,ocean_current_velocity`;
  const { json, latencyMs } = await fetchJsonWithTimeout(url);
  const arr = Array.isArray(json) ? json : [json];

  const oceanStations = OCEAN_STATIONS.map((st, idx) => {
    const c = arr[idx]?.current || {};
    const sstC = Number.isFinite(c.sea_surface_temperature) ? Number(c.sea_surface_temperature.toFixed(1)) : null;
    return {
      ...st,
      sstC,
      waveHeightM: Number.isFinite(c.wave_height) ? Number(c.wave_height.toFixed(2)) : null,
      wavePeriodS: Number.isFinite(c.wave_period) ? Number(c.wave_period.toFixed(2)) : null,
      currentKmh: Number.isFinite(c.ocean_current_velocity) ? Number(c.ocean_current_velocity.toFixed(2)) : null,
      thermalWatch: Number.isFinite(sstC) && sstC >= 28.5 ? "Warm watch" : "Nominal",
      timestamp: c.time || new Date().toISOString(),
    };
  });

  return { oceanStations, latencyMs };
}

async function fetchAgroBasinsTelemetry() {
  const lats = AGRO_BASINS.map((b) => b.lat).join(",");
  const lons = AGRO_BASINS.map((b) => b.lon).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,precipitation&daily=et0_fao_evapotranspiration,precipitation_sum&hourly=soil_moisture_0_to_1cm&forecast_days=1`;
  const { json, latencyMs } = await fetchJsonWithTimeout(url);
  const arr = Array.isArray(json) ? json : [json];

  const agroBasins = AGRO_BASINS.map((b, idx) => {
    const rec = arr[idx] || {};
    const c = rec.current || {};
    const d = rec.daily || {};
    const soilArr = rec.hourly?.soil_moisture_0_to_1cm;
    const latestSoil = Array.isArray(soilArr) ? soilArr.find((v) => Number.isFinite(v)) : null;
    const et0 = Number.isFinite(d.et0_fao_evapotranspiration?.[0]) ? Number(d.et0_fao_evapotranspiration[0].toFixed(2)) : null;
    const precipToday = Number.isFinite(d.precipitation_sum?.[0]) ? Number(d.precipitation_sum[0].toFixed(2)) : null;
    const waterBalance = Number.isFinite(precipToday) && Number.isFinite(et0) ? Number((precipToday - et0).toFixed(2)) : null;

    return {
      ...b,
      tempC: Number.isFinite(c.temperature_2m) ? Number(c.temperature_2m.toFixed(1)) : null,
      humidity: Number.isFinite(c.relative_humidity_2m) ? Math.round(c.relative_humidity_2m) : null,
      et0MmDay: et0,
      precipTodayMm: precipToday,
      waterBalanceMm: waterBalance,
      soilMoisture: Number.isFinite(latestSoil) ? Number(latestSoil.toFixed(3)) : null,
      moistureStatus:
        Number.isFinite(latestSoil) && latestSoil < 0.14
          ? "Dry stress"
          : Number.isFinite(waterBalance) && waterBalance < -3.5
            ? "Evap deficit"
            : "Balanced",
      timestamp: c.time || new Date().toISOString(),
    };
  });

  return { agroBasins, latencyMs };
}

export function buildSummary(events, stations, oceanStations = [], agroBasins = []) {
  const byLayer = {
    atmosphere: 0,
    hydrosphere: 0,
    biosphere: 0,
    fire: 0,
    anthroposphere: 0,
    seismic: 0,
  };
  let high = 0;
  let med = 0;
  let low = 0;
  let maxQuakeMag = 0;

  for (const ev of events) {
    if (ev.layer in byLayer) byLayer[ev.layer] += 1;
    if (ev.sev === "high") high += 1;
    else if (ev.sev === "med") med += 1;
    else low += 1;
    if (ev.source === "USGS" && Number.isFinite(ev.magnitude) && ev.magnitude > maxQuakeMag) {
      maxQuakeMag = ev.magnitude;
    }
  }

  const validAqis = stations.map((s) => s.aqi).filter((v) => Number.isFinite(v));
  const avgAqi = validAqis.length
    ? Math.round(validAqis.reduce((a, b) => a + b, 0) / validAqis.length)
    : null;
  const maxTemp = stations.reduce(
    (max, s) => (Number.isFinite(s.tempC) && s.tempC > max ? s.tempC : max),
    -Infinity
  );
  const validSst = oceanStations.map((o) => o.sstC).filter((v) => Number.isFinite(v));
  const maxSstC = validSst.length ? Number(Math.max(...validSst).toFixed(1)) : null;
  const basinsUnderStress = agroBasins.filter((b) => b.moistureStatus !== "Balanced").length;

  // Transparent composite observation indicator (0..100, derived strictly from active observations)
  const riskPressure = Math.min(
    100,
    Math.round(
      high * 1.4 +
        med * 0.6 +
        low * 0.25 +
        (Number.isFinite(avgAqi) ? Math.max(0, (avgAqi - 50) * 0.18) : 0) +
        basinsUnderStress * 3
    )
  );
  const environmentalHealthIndex = Math.max(0, 100 - riskPressure);

  return {
    totalEvents: events.length,
    highSeverity: high,
    medSeverity: med,
    lowSeverity: low,
    activeFires: byLayer.fire,
    activeSeismic: events.filter((e) => e.source === "USGS").length,
    maxQuakeMag: maxQuakeMag > 0 ? Number(maxQuakeMag.toFixed(1)) : null,
    avgStationAqi: avgAqi,
    peakStationTempC: Number.isFinite(maxTemp) ? Number(maxTemp.toFixed(1)) : null,
    maxSstC,
    basinsUnderStress,
    environmentalHealthIndex,
    planetaryRiskPressure: riskPressure,
    byLayer,
  };
}

export async function getLiveTelemetry(forceRefresh = false) {
  if (!forceRefresh && liveCache.data && Date.now() < liveCache.expiresAt) {
    return liveCache.data;
  }

  const nowIso = new Date().toISOString();
  const errors = [];
  const [eonetRes, usgsRes, stationsRes, oceanRes, agroRes] = await Promise.allSettled([
    fetchEonetEvents(),
    fetchUsgsQuakes(),
    fetchStationsTelemetry(),
    fetchOceanTelemetry(),
    fetchAgroBasinsTelemetry(),
  ]);

  const eonetEvents = eonetRes.status === "fulfilled" ? eonetRes.value.events : [];
  if (eonetRes.status === "rejected") {
    errors.push(`NASA EONET unavailable: ${eonetRes.reason?.message || "request failed"}`);
  }

  const usgsEvents = usgsRes.status === "fulfilled" ? usgsRes.value.events : [];
  if (usgsRes.status === "rejected") {
    errors.push(`USGS Earthquakes unavailable: ${usgsRes.reason?.message || "request failed"}`);
  }

  const stations = stationsRes.status === "fulfilled" ? stationsRes.value.stations : [];
  if (stationsRes.status === "rejected") {
    errors.push(`Open-Meteo Atmosphere unavailable: ${stationsRes.reason?.message || "request failed"}`);
  }

  const oceanStations = oceanRes.status === "fulfilled" ? oceanRes.value.oceanStations : [];
  if (oceanRes.status === "rejected") {
    errors.push(`Open-Meteo Marine unavailable: ${oceanRes.reason?.message || "request failed"}`);
  }

  const agroBasins = agroRes.status === "fulfilled" ? agroRes.value.agroBasins : [];
  if (agroRes.status === "rejected") {
    errors.push(`Open-Meteo Agro/Water unavailable: ${agroRes.reason?.message || "request failed"}`);
  }

  const severityOrder = { high: 0, med: 1, low: 2 };
  const events = [...eonetEvents, ...usgsEvents].sort((a, b) => {
    const sevDiff = (severityOrder[a.sev] ?? 3) - (severityOrder[b.sev] ?? 3);
    if (sevDiff !== 0) return sevDiff;
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  const summary = buildSummary(events, stations, oceanStations, agroBasins);

  const sourceHealth = [
    {
      id: "eonet",
      name: "NASA EONET v3",
      coverage: "Wildfires, storms, floods, volcanoes",
      status: eonetRes.status === "fulfilled" ? "live" : "error",
      records: eonetEvents.length,
      latencyMs: eonetRes.status === "fulfilled" ? eonetRes.value.latencyMs : null,
      lastCheckedAt: nowIso,
      license: "Open NASA Earthdata",
    },
    {
      id: "usgs",
      name: "USGS Earthquake Hazards",
      coverage: "Global M4.5+ seismic events (24h)",
      status: usgsRes.status === "fulfilled" ? "live" : "error",
      records: usgsEvents.length,
      latencyMs: usgsRes.status === "fulfilled" ? usgsRes.value.latencyMs : null,
      lastCheckedAt: nowIso,
      license: "Public Domain (USGS)",
    },
    {
      id: "openMeteoAtmosphere",
      name: "Open-Meteo Weather & AQ",
      coverage: "6 urban/biome stations + point probe",
      status: stationsRes.status === "fulfilled" ? "live" : "error",
      records: stations.length,
      latencyMs: stationsRes.status === "fulfilled" ? stationsRes.value.latencyMs : null,
      lastCheckedAt: nowIso,
      license: "Open-Meteo API",
    },
    {
      id: "openMeteoMarine",
      name: "Open-Meteo Marine",
      coverage: "4 ocean buoys (SST, waves, currents)",
      status: oceanRes.status === "fulfilled" ? "live" : "error",
      records: oceanStations.length,
      latencyMs: oceanRes.status === "fulfilled" ? oceanRes.value.latencyMs : null,
      lastCheckedAt: nowIso,
      license: "Open-Meteo Marine API",
    },
    {
      id: "openMeteoAgro",
      name: "Open-Meteo Water & Agro",
      coverage: "4 basins (ET₀, precip, soil moisture)",
      status: agroRes.status === "fulfilled" ? "live" : "error",
      records: agroBasins.length,
      latencyMs: agroRes.status === "fulfilled" ? agroRes.value.latencyMs : null,
      lastCheckedAt: nowIso,
      license: "Open-Meteo Forecast API",
    },
  ];

  // Record bounded in-memory snapshot for trend verification
  snapshotHistory.push({
    timestamp: nowIso,
    totalEvents: summary.totalEvents,
    highSeverity: summary.highSeverity,
    avgStationAqi: summary.avgStationAqi,
    maxSstC: summary.maxSstC,
    riskPressure: summary.planetaryRiskPressure,
  });
  if (snapshotHistory.length > MAX_HISTORY_SNAPSHOTS) {
    snapshotHistory.shift();
  }

  const payload = {
    updatedAt: nowIso,
    sources: {
      eonet: eonetRes.status === "fulfilled" ? "live" : "error",
      usgs: usgsRes.status === "fulfilled" ? "live" : "error",
      openMeteo: stationsRes.status === "fulfilled" ? "live" : "error",
      marine: oceanRes.status === "fulfilled" ? "live" : "error",
      agro: agroRes.status === "fulfilled" ? "live" : "error",
      errors,
    },
    sourceHealth,
    history: snapshotHistory.slice(-10),
    events,
    stations,
    oceanStations,
    agroBasins,
    summary,
  };

  if (events.length > 0 || stations.length > 0 || oceanStations.length > 0) {
    liveCache = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: payload,
    };
  }

  return payload;
}

export function getSnapshotHistoryCount() {
  return snapshotHistory.length;
}

export async function getRegionTelemetry(lat, lon) {
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m,cloud_cover&hourly=soil_moisture_0_to_1cm&forecast_days=1`;
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,ozone`;

  const [weatherRes, aqRes] = await Promise.allSettled([
    fetchJsonWithTimeout(weatherUrl),
    fetchJsonWithTimeout(aqUrl),
  ]);

  if (weatherRes.status === "rejected" && aqRes.status === "rejected") {
    const err = new Error("Unable to fetch regional atmospheric readings from Open-Meteo.");
    err.statusCode = 502;
    throw err;
  }

  const w = weatherRes.status === "fulfilled" ? weatherRes.value.json?.current || {} : {};
  const soilArr = weatherRes.status === "fulfilled" ? weatherRes.value.json?.hourly?.soil_moisture_0_to_1cm : null;
  const latestSoil = Array.isArray(soilArr) ? soilArr.find((v) => Number.isFinite(v)) : null;
  const a = aqRes.status === "fulfilled" ? aqRes.value.json?.current || {} : {};

  return {
    lat: Number(lat.toFixed(3)),
    lon: Number(lon.toFixed(3)),
    tempC: Number.isFinite(w.temperature_2m) ? Number(w.temperature_2m.toFixed(1)) : null,
    apparentTempC: Number.isFinite(w.apparent_temperature) ? Number(w.apparent_temperature.toFixed(1)) : null,
    humidity: Number.isFinite(w.relative_humidity_2m) ? Math.round(w.relative_humidity_2m) : null,
    precipMm: Number.isFinite(w.precipitation) ? Number(w.precipitation.toFixed(1)) : null,
    windKmh: Number.isFinite(w.wind_speed_10m) ? Number(w.wind_speed_10m.toFixed(1)) : null,
    cloudCover: Number.isFinite(w.cloud_cover) ? Math.round(w.cloud_cover) : null,
    soilMoisture: Number.isFinite(latestSoil) ? Number(latestSoil.toFixed(3)) : null,
    aqi: Number.isFinite(a.us_aqi) ? Math.round(a.us_aqi) : null,
    pm25: Number.isFinite(a.pm2_5) ? Number(a.pm2_5.toFixed(1)) : null,
    pm10: Number.isFinite(a.pm10) ? Number(a.pm10.toFixed(1)) : null,
    ozone: Number.isFinite(a.ozone) ? Number(a.ozone.toFixed(1)) : null,
    observedAt: w.time || a.time || new Date().toISOString(),
  };
}
