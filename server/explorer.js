/**
 * INFINITY EARTHOS — Geographic Explorer, Real Timeline & Deterministic Scenario Sensitivity
 * Uses keyless public Open-Meteo Geocoding & Daily Forecast APIs (past_days=14 + forecast_days=7).
 * Counterfactual scenario comparison uses transparent rule-based sensitivity indices —
 * explicitly distinguished from LLM analysis or general circulation models (GCMs).
 */

import { sanitizeText } from "./security.js";

const REQUEST_TIMEOUT_MS = 7500;

async function fetchJsonWithTimeout(url, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json", "User-Agent": "InfinityEarthOS/1.0" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function normalizeGeocodingResults(payload) {
  const raw = Array.isArray(payload?.results) ? payload.results : [];
  return raw
    .map((r) => {
      const lat = Number(r?.latitude);
      const lon = Number(r?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      return {
        id: `geo-${r.id ?? `${lat.toFixed(2)}-${lon.toFixed(2)}`}`,
        name: sanitizeText(r.name, 80),
        admin1: sanitizeText(r.admin1, 80),
        country: sanitizeText(r.country, 80),
        countryCode: sanitizeText(r.country_code, 8),
        lat: Number(lat.toFixed(3)),
        lon: Number(lon.toFixed(3)),
        population: Number.isFinite(Number(r.population)) && Number(r.population) > 0 ? Math.round(Number(r.population)) : null,
        timezone: sanitizeText(r.timezone, 50) || "UTC",
      };
    })
    .filter((r) => r && r.name)
    .slice(0, 6);
}

export async function geocodePlace(query) {
  const clean = sanitizeText(query, 80);
  if (clean.length < 2) {
    const err = new Error("Enter at least 2 characters to search a place.");
    err.statusCode = 400;
    throw err;
  }
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=6&language=en&format=json`;
  const payload = await fetchJsonWithTimeout(url);
  return {
    query: clean,
    source: "Open-Meteo Geocoding API",
    results: normalizeGeocodingResults(payload),
  };
}

function round1(val) {
  return Number.isFinite(val) ? Number(val.toFixed(1)) : null;
}

function avg(arr) {
  const valid = arr.filter(Number.isFinite);
  if (!valid.length) return null;
  return Number((valid.reduce((s, v) => s + v, 0) / valid.length).toFixed(1));
}

function sum(arr) {
  const valid = arr.filter(Number.isFinite);
  if (!valid.length) return null;
  return Number(valid.reduce((s, v) => s + v, 0).toFixed(1));
}

export function normalizeTimelineResponse(payload, lat, lon, todayIso = new Date().toISOString().slice(0, 10)) {
  const d = payload?.daily || {};
  const dates = Array.isArray(d.time) ? d.time : [];
  const tMaxArr = Array.isArray(d.temperature_2m_max) ? d.temperature_2m_max : [];
  const tMinArr = Array.isArray(d.temperature_2m_min) ? d.temperature_2m_min : [];
  const precipArr = Array.isArray(d.precipitation_sum) ? d.precipitation_sum : [];
  const et0Arr = Array.isArray(d.et0_fao_evapotranspiration) ? d.et0_fao_evapotranspiration : [];
  const windArr = Array.isArray(d.wind_speed_10m_max) ? d.wind_speed_10m_max : [];

  const days = dates.map((dateStr, i) => {
    const tempMaxC = round1(Number(tMaxArr[i]));
    const tempMinC = round1(Number(tMinArr[i]));
    const precipMm = round1(Number(precipArr[i]));
    const et0Mm = round1(Number(et0Arr[i]));
    const waterBalanceMm =
      Number.isFinite(precipMm) && Number.isFinite(et0Mm)
        ? Number((precipMm - et0Mm).toFixed(1))
        : null;
    const windMaxKmh = round1(Number(windArr[i]));
    return {
      date: String(dateStr),
      kind: String(dateStr) < todayIso ? "past" : "forecast",
      tempMaxC,
      tempMinC,
      precipMm,
      et0Mm,
      waterBalanceMm,
      windMaxKmh,
    };
  });

  const past = days.filter((x) => x.kind === "past");
  const forecast = days.filter((x) => x.kind === "forecast");
  const avgPastMaxC = avg(past.map((x) => x.tempMaxC));
  const avgForecastMaxC = avg(forecast.map((x) => x.tempMaxC));

  return {
    lat: Number(lat.toFixed(3)),
    lon: Number(lon.toFixed(3)),
    today: todayIso,
    source: "Open-Meteo Daily Archive/Forecast",
    reliability: "Short-range numerical model output (not a seasonal climate ensemble)",
    days,
    summary: {
      pastDays: past.length,
      forecastDays: forecast.length,
      totalPastPrecipMm: sum(past.map((x) => x.precipMm)),
      totalForecastPrecipMm: sum(forecast.map((x) => x.precipMm)),
      pastWaterBalanceMm: sum(past.map((x) => x.waterBalanceMm)),
      forecastWaterBalanceMm: sum(forecast.map((x) => x.waterBalanceMm)),
      avgPastMaxC,
      avgForecastMaxC,
      tempShiftC:
        Number.isFinite(avgPastMaxC) && Number.isFinite(avgForecastMaxC)
          ? Number((avgForecastMaxC - avgPastMaxC).toFixed(1))
          : null,
    },
  };
}

export async function getRegionalTimeline(lat, lon) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration,wind_speed_10m_max` +
    `&past_days=14&forecast_days=7&timezone=UTC`;
  const payload = await fetchJsonWithTimeout(url);
  return normalizeTimelineResponse(payload, lat, lon);
}

function clamp(v, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(v)));
}

/**
 * Deterministic, transparent sensitivity calculator for What-If comparisons.
 * Never claims to be AI or a physics-based global climate simulation.
 */
export function computeScenarioSensitivity(raw = {}) {
  const warmingC = Number(raw.warmingC);
  const precipShiftPct = Number(raw.precipShiftPct);
  const soilDeficitPct = Number(raw.soilMoistureDeficitPct);
  const horizon = ["7d", "30d", "90d", "1y"].includes(raw.horizon) ? raw.horizon : "90d";

  if (
    !Number.isFinite(warmingC) || warmingC < -2 || warmingC > 6 ||
    !Number.isFinite(precipShiftPct) || precipShiftPct < -80 || precipShiftPct > 120 ||
    !Number.isFinite(soilDeficitPct) || soilDeficitPct < 0 || soilDeficitPct > 90
  ) {
    const err = new Error("Scenario parameters out of supported bounds.");
    err.statusCode = 400;
    throw err;
  }

  const horizonWeight = { "7d": 0.78, "30d": 0.9, "90d": 1.0, "1y": 1.14 }[horizon];
  const dryness = Math.max(0, -precipShiftPct);
  const wetness = Math.max(0, precipShiftPct);

  const heat = clamp((28 + Math.max(0, warmingC) * 14 - Math.min(0, warmingC) * -6) * horizonWeight);
  const waterDeficit = clamp((20 + dryness * 0.65 + soilDeficitPct * 0.42 + Math.max(0, warmingC) * 4.5 - wetness * 0.35) * horizonWeight);
  const fireAridity = clamp((16 + dryness * 0.55 + Math.max(0, warmingC) * 10 + soilDeficitPct * 0.48 - wetness * 0.5) * horizonWeight);
  const cropStress = clamp((18 + dryness * 0.5 + soilDeficitPct * 0.52 + Math.max(0, warmingC) * 7.5 + wetness * 0.16) * horizonWeight);
  const floodSurge = clamp((15 + wetness * 0.72 + Math.max(0, warmingC) * 3.2 - soilDeficitPct * 0.12) * horizonWeight);

  const stressIndex = clamp(
    heat * 0.24 + waterDeficit * 0.24 + fireAridity * 0.18 + cropStress * 0.22 + floodSurge * 0.12
  );

  const regime =
    stressIndex >= 72 ? "Severe" : stressIndex >= 52 ? "High" : stressIndex >= 34 ? "Moderate" : "Low";

  return {
    kind: "deterministic_estimate",
    label: sanitizeText(raw.label, 48) || "Scenario",
    region: sanitizeText(raw.region, 100) || "Selected Region",
    horizon,
    inputs: {
      warmingC: Number(warmingC.toFixed(1)),
      precipShiftPct: Math.round(precipShiftPct),
      soilMoistureDeficitPct: Math.round(soilDeficitPct),
    },
    stressIndex,
    regime,
    domains: {
      heat,
      waterDeficit,
      fireAridity,
      cropStress,
      floodSurge,
    },
    assumptions: [
      `Linear-bounded sensitivity weights scaled by horizon multiplier (${horizonWeight.toFixed(2)}× for ${horizon}).`,
      "Dry anomalies raise water deficit, fire aridity, and crop stress; positive rainfall shifts raise flood surge.",
      "Does not model local topography, reservoir storage, irrigation policy, or regional atmospheric circulation.",
    ],
    limitation: "Deterministic rule-based sensitivity estimate — NOT an AI prediction or numerical climate model (GCM).",
  };
}
