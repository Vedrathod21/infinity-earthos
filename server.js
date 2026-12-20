import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { feature } from "topojson-client";
import {
  getLiveTelemetry,
  getRegionTelemetry,
  getSnapshotHistoryCount,
} from "./server/telemetry.js";
import {
  generateEventBriefing,
  generateScenarioSimulation,
  generateAgentAnalysis,
} from "./server/gemini.js";
import { getPublicAgentCatalog, getAgentById } from "./server/agents.js";
import {
  applySecurityHeaders,
  sanitizeText,
  neutralizeCsvCell,
  createRateLimiter,
} from "./server/security.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");
const imagesDir = path.join(__dirname, "src", "assets", "images");
const worldAtlasPath = path.join(__dirname, "node_modules", "world-atlas", "countries-110m.json");

let cachedWorldGeoJson = null;
function loadWorldGeoJson() {
  if (!cachedWorldGeoJson) {
    const raw = fs.readFileSync(worldAtlasPath, "utf-8");
    const topology = JSON.parse(raw);
    cachedWorldGeoJson = feature(topology, topology.objects.countries);
  }
  return cachedWorldGeoJson;
}

const app = express();
app.disable("x-powered-by");
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const aiRateLimit = createRateLimiter({ windowMs: 60_000, max: 18 });
const probeRateLimit = createRateLimiter({ windowMs: 60_000, max: 60 });

app.use(applySecurityHeaders);
app.use(express.json({ limit: "64kb" }));
app.use("/assets/images", express.static(imagesDir, { maxAge: "7d" }));
app.use(express.static(publicDir));

app.get("/api/health", async (req, res) => {
  return res.json({
    status: "ok",
    uptimeSec: Math.round(process.uptime()),
    snapshotsRecorded: getSnapshotHistoryCount(),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/world-map", (req, res) => {
  try {
    const geo = loadWorldGeoJson();
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.json(geo);
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Failed to load world map geometry." });
  }
});

app.get("/api/live", async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === "1";
    const data = await getLiveTelemetry(forceRefresh);
    return res.json(data);
  } catch (err) {
    return res.status(502).json({ error: err?.message || "Failed to fetch live telemetry." });
  }
});

app.get("/api/export.csv", async (req, res) => {
  try {
    const data = await getLiveTelemetry(false);
    const header = [
      "id",
      "source",
      "layer",
      "category",
      "severity",
      "title",
      "latitude",
      "longitude",
      "magnitude",
      "unit",
      "timestamp",
      "detail",
    ].join(",");

    const rows = (data.events || []).map((ev) =>
      [
        neutralizeCsvCell(ev.id),
        neutralizeCsvCell(ev.source),
        neutralizeCsvCell(ev.layer),
        neutralizeCsvCell(ev.category),
        neutralizeCsvCell(ev.sev),
        neutralizeCsvCell(ev.title),
        neutralizeCsvCell(ev.lat),
        neutralizeCsvCell(ev.lon),
        neutralizeCsvCell(ev.magnitude ?? ""),
        neutralizeCsvCell(ev.unit ?? ""),
        neutralizeCsvCell(ev.timestamp),
        neutralizeCsvCell(ev.detail),
      ].join(",")
    );

    const csv = [header, ...rows].join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="infinity-earthos-events-${stamp}.csv"`);
    return res.send(csv);
  } catch (err) {
    return res.status(502).json({ error: err?.message || "Failed to export live telemetry CSV." });
  }
});

app.get("/api/agents", async (req, res) => {
  try {
    const telemetry = await getLiveTelemetry(false).catch(() => null);
    return res.json({
      agents: getPublicAgentCatalog(telemetry),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Failed to load agent registry." });
  }
});

app.post("/api/agents/:id/analyze", aiRateLimit, async (req, res) => {
  const agent = getAgentById(sanitizeText(req.params.id, 40));
  if (!agent) {
    return res.status(404).json({ error: "Unknown intelligence agent ID." });
  }
  const focus = sanitizeText(req.body?.focus, 260);
  try {
    const telemetry = await getLiveTelemetry(false);
    const contextData = agent.selectContext(telemetry);
    const analysis = await generateAgentAnalysis(agent, contextData, focus);
    return res.json(analysis);
  } catch (err) {
    return res.status(err?.statusCode || 502).json({ error: err?.message || "Agent analysis failed." });
  }
});

app.get("/api/region", probeRateLimit, async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: "Valid latitude (-90..90) and longitude (-180..180) are required." });
  }
  try {
    const data = await getRegionTelemetry(lat, lon);
    return res.json(data);
  } catch (err) {
    return res.status(err?.statusCode || 502).json({ error: err?.message || "Regional query failed." });
  }
});

app.post("/api/briefing", aiRateLimit, async (req, res) => {
  const body = req.body || {};
  const title = sanitizeText(body.title, 180);
  const lat = Number(body.lat);
  const lon = Number(body.lon);
  if (!title || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: "Event title and valid coordinates are required." });
  }

  const cleanPayload = {
    title,
    layer: sanitizeText(body.layer, 40) || "general",
    category: sanitizeText(body.category, 60) || "Environmental Event",
    severity: sanitizeText(body.sev, 20) || "unknown",
    coordinates: { lat: Number(lat.toFixed(3)), lon: Number(lon.toFixed(3)) },
    source: sanitizeText(body.source, 60) || "Observation Feed",
    timestamp: sanitizeText(body.timestamp, 40),
    detail: sanitizeText(body.detail, 240),
    localConditions: body.localConditions && typeof body.localConditions === "object"
      ? {
          tempC: Number.isFinite(body.localConditions.tempC) ? body.localConditions.tempC : null,
          humidity: Number.isFinite(body.localConditions.humidity) ? body.localConditions.humidity : null,
          windKmh: Number.isFinite(body.localConditions.windKmh) ? body.localConditions.windKmh : null,
          precipMm: Number.isFinite(body.localConditions.precipMm) ? body.localConditions.precipMm : null,
          aqi: Number.isFinite(body.localConditions.aqi) ? body.localConditions.aqi : null,
          pm25: Number.isFinite(body.localConditions.pm25) ? body.localConditions.pm25 : null,
          soilMoisture: Number.isFinite(body.localConditions.soilMoisture) ? body.localConditions.soilMoisture : null,
        }
      : null,
  };

  try {
    const briefing = await generateEventBriefing(cleanPayload);
    return res.json(briefing);
  } catch (err) {
    return res.status(err?.statusCode || 502).json({ error: err?.message || "Briefing generation failed." });
  }
});

app.post("/api/scenario", aiRateLimit, async (req, res) => {
  const body = req.body || {};
  const region = sanitizeText(body.region, 100);
  const horizon = ["7d", "30d", "90d", "1y"].includes(body.horizon) ? body.horizon : "90d";
  const focusHazard = sanitizeText(body.focusHazard, 80) || "Compound climate stress";
  const warmingC = Number(body.warmingC);
  const precipShiftPct = Number(body.precipShiftPct);
  const soilMoistureDeficitPct = Number(body.soilMoistureDeficitPct);

  if (
    !region ||
    !Number.isFinite(warmingC) || warmingC < -2 || warmingC > 6 ||
    !Number.isFinite(precipShiftPct) || precipShiftPct < -80 || precipShiftPct > 120 ||
    !Number.isFinite(soilMoistureDeficitPct) || soilMoistureDeficitPct < 0 || soilMoistureDeficitPct > 90
  ) {
    return res.status(400).json({ error: "Invalid scenario parameters." });
  }

  const cleanPayload = {
    region,
    warmingAnomalyCelsius: Number(warmingC.toFixed(1)),
    precipitationShiftPercent: Math.round(precipShiftPct),
    soilMoistureDeficitPercent: Math.round(soilMoistureDeficitPct),
    forecastHorizon: horizon,
    primaryHazardFocus: focusHazard,
    customContext: sanitizeText(body.notes, 320),
  };

  try {
    const result = await generateScenarioSimulation(cleanPayload);
    return res.json(result);
  } catch (err) {
    return res.status(err?.statusCode || 502).json({ error: err?.message || "Scenario simulation failed." });
  }
});

app.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    if (req.path.startsWith("/api/")) {
      return res.status(404).json({ error: "API route not found." });
    }
    return res.sendFile(path.join(publicDir, "index.html"));
  }
  return next();
});

app.listen(PORT, HOST, () => {
  console.log(`[EARTHOS] Serving Infinity EarthOS at http://${HOST}:${PORT}`);
});
