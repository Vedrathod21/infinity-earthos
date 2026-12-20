import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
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
import {
  detectCompoundCorridors,
  buildKnowledgeGraph,
  generateMarkdownReport,
} from "./server/intelligence.js";
import {
  geocodePlace,
  getRegionalTimeline,
  computeScenarioSensitivity,
} from "./server/explorer.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const publicDir = path.join(__dirname, "public");
const imagesDir = path.join(__dirname, "public", "assets", "images");
const fallbackImagesDir = path.join(__dirname, "src", "assets", "images");
const worldAtlasPath = (() => {
  try {
    return require.resolve("world-atlas/countries-110m.json");
  } catch {
    return path.join(__dirname, "node_modules", "world-atlas", "countries-110m.json");
  }
})();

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
app.set("trust proxy", 1);
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const aiRateLimit = createRateLimiter({ windowMs: 60_000, max: 18 });
const probeRateLimit = createRateLimiter({ windowMs: 60_000, max: 60 });

app.use(applySecurityHeaders);
app.use(express.json({ limit: "64kb" }));
app.use("/assets/images", express.static(imagesDir, { maxAge: "7d" }));
app.use("/assets/images", express.static(fallbackImagesDir, { maxAge: "7d" }));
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

app.get("/api/intelligence", async (req, res) => {
  try {
    const telemetry = await getLiveTelemetry(false);
    const agents = getPublicAgentCatalog(telemetry);
    const corridors = detectCompoundCorridors(telemetry);
    const graph = buildKnowledgeGraph(telemetry, agents, corridors);
    return res.json({
      updatedAt: telemetry.updatedAt,
      corridors,
      graph,
      history: telemetry.history || [],
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    });
  } catch (err) {
    return res.status(502).json({ error: err?.message || "Failed to compute spatial intelligence." });
  }
});

app.get("/api/report.md", async (req, res) => {
  try {
    const telemetry = await getLiveTelemetry(false);
    const agents = getPublicAgentCatalog(telemetry);
    const corridors = detectCompoundCorridors(telemetry);
    const aiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
    const markdown = generateMarkdownReport(telemetry, corridors, agents, aiConfigured);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="infinity-earthos-report-${stamp}.md"`);
    return res.send(markdown);
  } catch (err) {
    return res.status(502).json({ error: err?.message || "Failed to generate Markdown report." });
  }
});

app.get("/api/report.json", async (req, res) => {
  try {
    const telemetry = await getLiveTelemetry(false);
    const agents = getPublicAgentCatalog(telemetry);
    const corridors = detectCompoundCorridors(telemetry);
    const graph = buildKnowledgeGraph(telemetry, agents, corridors);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="infinity-earthos-report-${stamp}.json"`);
    return res.send(
      JSON.stringify(
        {
          product: "Infinity EarthOS",
          brand: "Cloud Dynasty",
          generatedAt: new Date().toISOString(),
          aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
          snapshotTimestamp: telemetry.updatedAt,
          summary: telemetry.summary,
          sourceHealth: telemetry.sourceHealth,
          corridors,
          agents,
          graph,
          events: telemetry.events,
          stations: telemetry.stations,
          oceanStations: telemetry.oceanStations,
          agroBasins: telemetry.agroBasins,
        },
        null,
        2
      )
    );
  } catch (err) {
    return res.status(502).json({ error: err?.message || "Failed to generate JSON report." });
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

app.get("/api/search", probeRateLimit, async (req, res) => {
  try {
    const result = await geocodePlace(String(req.query.q || ""));
    return res.json(result);
  } catch (err) {
    return res.status(err?.statusCode || 502).json({ error: err?.message || "Place search failed." });
  }
});

app.get("/api/timeline", probeRateLimit, async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: "Valid latitude (-90..90) and longitude (-180..180) are required." });
  }
  try {
    const timeline = await getRegionalTimeline(lat, lon);
    return res.json(timeline);
  } catch (err) {
    return res.status(err?.statusCode || 502).json({ error: err?.message || "Timeline query failed." });
  }
});

app.post("/api/scenario/compare", probeRateLimit, (req, res) => {
  try {
    const body = req.body || {};
    const scenarioA = computeScenarioSensitivity({ ...body.scenarioA, label: "Scenario A" });
    const scenarioB = computeScenarioSensitivity({ ...body.scenarioB, label: "Scenario B" });
    return res.json({
      kind: "deterministic_comparison",
      generatedAt: new Date().toISOString(),
      scenarioA,
      scenarioB,
      deltaStressIndex: scenarioB.stressIndex - scenarioA.stressIndex,
      domainDeltas: {
        heat: scenarioB.domains.heat - scenarioA.domains.heat,
        waterDeficit: scenarioB.domains.waterDeficit - scenarioA.domains.waterDeficit,
        fireAridity: scenarioB.domains.fireAridity - scenarioA.domains.fireAridity,
        cropStress: scenarioB.domains.cropStress - scenarioA.domains.cropStress,
        floodSurge: scenarioB.domains.floodSurge - scenarioA.domains.floodSurge,
      },
      limitation: "Deterministic rule-based sensitivity comparison — NOT an AI synthesis or GCM simulation.",
    });
  } catch (err) {
    return res.status(err?.statusCode || 400).json({ error: err?.message || "Invalid comparison parameters." });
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

if (!process.env.VERCEL) {
  app.listen(PORT, HOST, () => {
    console.log(`[EARTHOS] Serving Infinity EarthOS at http://${HOST}:${PORT}`);
  });
}

export default app;
