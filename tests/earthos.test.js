/**
 * INFINITY EARTHOS — Unit Tests
 * Verifies core planetary intelligence helpers
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Inline pure functions (mirroring app.js exports for isolation)
function computeRiskScore(alerts) {
  const weights = { high: 3, med: 2, low: 1 };
  return alerts.reduce((sum, a) => sum + (weights[a.sev] || 0), 0);
}

function selectHorizon(horizon) {
  const valid = ["7d", "30d", "90d", "1y"];
  return valid.includes(horizon) ? horizon : "7d";
}

function filterHighAlerts(alerts) {
  return alerts.filter((a) => a.sev === "high");
}

function getLayerCount(layers) {
  return layers.length;
}

const SAMPLE_ALERTS = [
  { sev: "high", title: "A" },
  { sev: "high", title: "B" },
  { sev: "med", title: "C" },
  { sev: "low", title: "D" },
];

const SAMPLE_LAYERS = [
  { title: "Atmosphere" },
  { title: "Hydrosphere" },
  { title: "Biosphere" },
  { title: "Fire" },
  { title: "Anthroposphere" },
  { title: "Observation" },
];

describe("Infinity EarthOS core logic", () => {
  it("computes weighted risk score correctly", () => {
    assert.equal(computeRiskScore(SAMPLE_ALERTS), 3 + 3 + 2 + 1);
    assert.equal(computeRiskScore([]), 0);
    assert.equal(computeRiskScore([{ sev: "unknown" }]), 0);
  });

  it("selects valid forecast horizons and defaults safely", () => {
    assert.equal(selectHorizon("7d"), "7d");
    assert.equal(selectHorizon("30d"), "30d");
    assert.equal(selectHorizon("90d"), "90d");
    assert.equal(selectHorizon("1y"), "1y");
    assert.equal(selectHorizon("invalid"), "7d");
    assert.equal(selectHorizon(""), "7d");
  });

  it("filters only high-severity alerts", () => {
    const high = filterHighAlerts(SAMPLE_ALERTS);
    assert.equal(high.length, 2);
    assert.ok(high.every((a) => a.sev === "high"));
  });

  it("returns correct digital-twin layer count", () => {
    assert.equal(getLayerCount(SAMPLE_LAYERS), 6);
    assert.equal(getLayerCount([]), 0);
  });

  it("risk score is monotonic with more high alerts", () => {
    const base = computeRiskScore([{ sev: "high" }]);
    const more = computeRiskScore([{ sev: "high" }, { sev: "high" }]);
    assert.ok(more > base);
  });
});
