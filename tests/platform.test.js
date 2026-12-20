/**
 * INFINITY EARTHOS — Platform Unit Tests
 * Covers security helpers, CSV safety, rate limiting, 12-agent registry, and telemetry summaries.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeHttpUrl,
  sanitizeText,
  neutralizeCsvCell,
  createRateLimiter,
} from "../server/security.js";
import { AGENT_REGISTRY, getAgentById, getPublicAgentCatalog } from "../server/agents.js";
import { buildSummary } from "../server/telemetry.js";

describe("Security & request hygiene", () => {
  it("allows only http and https URLs and blocks unsafe schemes", () => {
    assert.equal(sanitizeHttpUrl("https://eonet.gsfc.nasa.gov/api/v3"), "https://eonet.gsfc.nasa.gov/api/v3");
    assert.equal(sanitizeHttpUrl("http://example.org/data"), "http://example.org/data");
    assert.equal(sanitizeHttpUrl("javascript:alert(1)"), null);
    assert.equal(sanitizeHttpUrl("data:text/html,<script>alert(1)</script>"), null);
    assert.equal(sanitizeHttpUrl("not a url"), null);
    assert.equal(sanitizeHttpUrl(""), null);
  });

  it("trims and clamps untrusted strings", () => {
    assert.equal(sanitizeText("  hello  ", 10), "hello");
    assert.equal(sanitizeText("abcdefghij", 4), "abcd");
    assert.equal(sanitizeText(12345, 10), "");
  });

  it("neutralizes spreadsheet formula prefixes in CSV cells", () => {
    assert.equal(neutralizeCsvCell("=cmd|' /C calc'!A0"), `"'=cmd|' /C calc'!A0"`);
    assert.equal(neutralizeCsvCell("+SUM(A1:A2)"), `"'+SUM(A1:A2)"`);
    assert.equal(neutralizeCsvCell("@macro"), `"'@macro"`);
    assert.equal(neutralizeCsvCell(`Safe "quoted" value`), `"Safe ""quoted"" value"`);
    assert.equal(neutralizeCsvCell(-93.94), "-93.94");
    assert.equal(neutralizeCsvCell(28.613), "28.613");
  });

  it("enforces per-IP rate limits and sets Retry-After", () => {
    const limiter = createRateLimiter({ windowMs: 10_000, max: 2 });
    const makeRes = () => ({
      code: 200,
      headers: {},
      body: null,
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(b) { this.body = b; return this; },
    });
    const req = { path: "/api/briefing", headers: {}, socket: { remoteAddress: "10.0.0.1" } };

    let nextCalls = 0;
    limiter(req, makeRes(), () => { nextCalls += 1; });
    limiter(req, makeRes(), () => { nextCalls += 1; });
    const blockedRes = makeRes();
    limiter(req, blockedRes, () => { nextCalls += 1; });

    assert.equal(nextCalls, 2);
    assert.equal(blockedRes.code, 429);
    assert.ok(blockedRes.headers["Retry-After"]);
  });
});

describe("12-Agent Planetary Intelligence Registry", () => {
  it("contains all 12 unique specialist agents with grounding selectors", () => {
    assert.equal(AGENT_REGISTRY.length, 12);
    const ids = new Set(AGENT_REGISTRY.map((a) => a.id));
    assert.equal(ids.size, 12);

    for (const agent of AGENT_REGISTRY) {
      assert.ok(agent.name.length > 5);
      assert.ok(agent.responsibility.length > 10);
      assert.ok(Array.isArray(agent.inputs) && agent.inputs.length > 0);
      assert.ok(agent.limitations.length > 10);
      assert.equal(typeof agent.selectContext, "function");
    }
  });

  it("looks up agents by id and marks catalog readiness", () => {
    assert.ok(getAgentById("wildfire"));
    assert.equal(getAgentById("unknown-agent"), null);
    const catalog = getPublicAgentCatalog({ events: [{ id: "1" }], stations: [], oceanStations: [] });
    assert.equal(catalog.length, 12);
    assert.equal(catalog.every((a) => a.dataReady === true), true);
  });
});

describe("Telemetry summary indices", () => {
  it("computes bounded health/risk indices, ocean max SST, and agro stress count", () => {
    const events = [
      { layer: "fire", sev: "high", source: "NASA EONET" },
      { layer: "seismic", sev: "med", source: "USGS", magnitude: 5.4 },
      { layer: "atmosphere", sev: "low", source: "NASA EONET" },
    ];
    const stations = [{ aqi: 70, tempC: 24.5 }, { aqi: 90, tempC: 31.2 }];
    const oceanStations = [{ sstC: 26.4 }, { sstC: 29.1 }];
    const agroBasins = [{ moistureStatus: "Balanced" }, { moistureStatus: "Dry stress" }];

    const s = buildSummary(events, stations, oceanStations, agroBasins);
    assert.equal(s.totalEvents, 3);
    assert.equal(s.highSeverity, 1);
    assert.equal(s.avgStationAqi, 80);
    assert.equal(s.maxQuakeMag, 5.4);
    assert.equal(s.maxSstC, 29.1);
    assert.equal(s.basinsUnderStress, 1);
    assert.ok(s.environmentalHealthIndex >= 0 && s.environmentalHealthIndex <= 100);
    assert.equal(s.environmentalHealthIndex + s.planetaryRiskPressure, 100);
  });
});
