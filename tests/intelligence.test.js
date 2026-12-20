import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  haversineKm,
  detectCompoundCorridors,
  buildKnowledgeGraph,
  generateMarkdownReport,
} from "../server/intelligence.js";

describe("intelligence.js — haversineKm", () => {
  it("returns 0 for identical coordinates", () => {
    assert.equal(haversineKm(37.7749, -122.4194, 37.7749, -122.4194), 0);
  });

  it("computes approximate great-circle distance between SF and NYC", () => {
    const km = haversineKm(37.7749, -122.4194, 40.7128, -74.006);
    assert.ok(km > 4050 && km < 4200, `Expected ~4130 km, got ${km}`);
  });

  it("returns Infinity for non-finite inputs", () => {
    assert.equal(haversineKm(NaN, 0, 10, 10), Infinity);
    assert.equal(haversineKm(0, Infinity, 10, 10), Infinity);
    assert.equal(haversineKm(null, 0, 10, 10), Infinity);
  });
});

describe("intelligence.js — detectCompoundCorridors", () => {
  const sampleTelemetry = {
    events: [
      {
        id: "ev-fire-1",
        title: "Northern Valley Wildfire",
        layer: "fire",
        sev: "high",
        lat: 28.9,
        lon: 77.3,
        source: "NASA EONET",
      },
      {
        id: "ev-storm-1",
        title: "Bay Cyclone Watch",
        layer: "atmosphere",
        sev: "med",
        lat: 18.2,
        lon: 87.5,
        source: "NASA EONET",
      },
    ],
    stations: [
      {
        id: "delhi",
        name: "Delhi",
        region: "South Asia",
        lat: 28.61,
        lon: 77.21,
        aqi: 185,
        tempC: 36,
      },
      {
        id: "reykjavik",
        name: "Reykjavik",
        region: "North Atlantic",
        lat: 64.14,
        lon: -21.94,
        aqi: 18,
        tempC: 4,
      },
    ],
    agroBasins: [
      {
        id: "sahel",
        name: "Sahel Belt",
        cropFocus: "Millet & Sorghum",
        lat: 14.5,
        lon: 2.1,
        moistureStatus: "Dry stress",
        waterBalanceMm: -5.2,
        soilMoisture: 0.11,
      },
      {
        id: "pampas",
        name: "Pampas",
        cropFocus: "Soy & Wheat",
        lat: -34.5,
        lon: -60.0,
        moistureStatus: "Balanced",
        waterBalanceMm: 1.4,
        soilMoisture: 0.34,
      },
    ],
    oceanStations: [
      {
        id: "bob",
        name: "Bay of Bengal",
        basin: "Indian Ocean",
        lat: 16.0,
        lon: 88.0,
        thermalWatch: "Warm watch",
        sstC: 29.4,
        waveHeightM: 1.8,
      },
    ],
  };

  it("detects high-AQI urban station proximity, dry-stress basin, and warm-watch marine zone", () => {
    const corridors = detectCompoundCorridors(sampleTelemetry, 1200);
    const ids = corridors.map((c) => c.id);

    assert.ok(ids.includes("corridor-st-delhi"), "should include Delhi urban-hazard corridor");
    assert.ok(ids.includes("corridor-ag-sahel"), "should include Sahel dry-stress basin corridor");
    assert.ok(ids.includes("corridor-oc-bob"), "should include Bay of Bengal warm-watch corridor");
    assert.ok(!ids.includes("corridor-st-reykjavik"), "should omit quiet station with no nearby hazards");
    assert.ok(!ids.includes("corridor-ag-pampas"), "should omit balanced basin with no nearby hazards");

    const delhi = corridors.find((c) => c.id === "corridor-st-delhi");
    assert.equal(delhi.severity, "high");
    assert.equal(delhi.nearbyCount, 1);
    assert.ok(Array.isArray(delhi.evidence) && delhi.evidence.length === 1);
  });

  it("returns empty array safely for empty telemetry", () => {
    assert.deepEqual(detectCompoundCorridors({}), []);
  });
});

describe("intelligence.js — buildKnowledgeGraph", () => {
  it("creates nodes across columns 0-3 and ensures every edge endpoint exists", () => {
    const telemetry = {
      sourceHealth: [
        { id: "eonet", name: "NASA EONET", status: "live", records: 12 },
        { id: "usgs", name: "USGS", status: "live", records: 5 },
      ],
      summary: { byLayer: { fire: 4, seismic: 5 } },
    };
    const agents = [
      { id: "wildfire", name: "Wildfire Intelligence Agent", domain: "Fire" },
      { id: "urban", name: "Urban Intelligence Agent", domain: "Urban" },
      { id: "air-quality", name: "Air Quality Intelligence Agent", domain: "Air" },
    ];
    const corridors = [
      {
        id: "corridor-st-delhi",
        title: "Delhi (South Asia)",
        kind: "Urban-Hazard Proximity",
        severity: "high",
        nearbyCount: 2,
      },
    ];

    const graph = buildKnowledgeGraph(telemetry, agents, corridors);
    const cols = new Set(graph.nodes.map((n) => n.col));
    assert.ok(cols.has(0) && cols.has(1) && cols.has(2) && cols.has(3));

    const nodeIds = new Set(graph.nodes.map((n) => n.id));
    for (const edge of graph.edges) {
      assert.ok(nodeIds.has(edge.from), `missing edge.from node: ${edge.from}`);
      assert.ok(nodeIds.has(edge.to), `missing edge.to node: ${edge.to}`);
    }
    assert.ok(graph.edges.length > 0);
  });
});

describe("intelligence.js — generateMarkdownReport", () => {
  it("includes required sections, live metrics, and honest disclosures", () => {
    const md = generateMarkdownReport(
      {
        updatedAt: "2026-12-20T12:00:00.000Z",
        summary: {
          environmentalHealthIndex: 42,
          planetaryRiskPressure: 58,
          totalEvents: 10,
          highSeverity: 2,
          medSeverity: 5,
          lowSeverity: 3,
          avgStationAqi: 74,
          maxSstC: 29.1,
          basinsUnderStress: 1,
        },
        agroBasins: [{ id: "sahel" }],
        sourceHealth: [
          { name: "NASA EONET", status: "live", records: 10, latencyMs: 210, license: "Public" },
        ],
        events: [
          { title: "Test Wildfire", category: "Wildfires", source: "NASA EONET", sev: "high", lat: 10, lon: 20, detail: "Active" },
        ],
      },
      [
        {
          title: "Test Corridor",
          kind: "Urban-Hazard Proximity",
          severity: "high",
          nearbyCount: 1,
          metricsSummary: "AQI 160",
          method: "Haversine proximity ≤ 1200 km",
        },
      ],
      [
        {
          name: "Wildfire Intelligence Agent",
          domain: "Fire",
          dataReady: true,
          limitations: "No VIIRS thermal pixels yet.",
        },
      ],
      false
    );

    assert.ok(md.includes("# INFINITY EARTHOS — Planetary Intelligence Report"));
    assert.ok(md.includes("## 1. Executive Telemetry Summary"));
    assert.ok(md.includes("42 / 100"));
    assert.ok(md.includes("No (server secret not yet configured)"));
    assert.ok(md.includes("illustrative planning baselines"));
    assert.ok(md.includes("Binary `.docx` export is not enabled"));
    assert.ok(md.includes("Test Wildfire"));
    assert.ok(md.includes("Test Corridor"));
  });
});
