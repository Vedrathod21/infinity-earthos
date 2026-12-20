import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeGeocodingResults,
  normalizeTimelineResponse,
  computeScenarioSensitivity,
} from "../server/explorer.js";

describe("explorer.js — normalizeGeocodingResults", () => {
  it("normalizes valid entries and drops invalid coordinates", () => {
    const out = normalizeGeocodingResults({
      results: [
        {
          id: 1273294,
          name: "New Delhi",
          admin1: "Delhi",
          country: "India",
          country_code: "IN",
          latitude: 28.6139,
          longitude: 77.209,
          population: 25703168,
          timezone: "Asia/Kolkata",
        },
        {
          id: 99,
          name: "Invalid Entry",
          latitude: NaN,
          longitude: 12,
        },
      ],
    });
    assert.equal(out.length, 1);
    assert.equal(out[0].name, "New Delhi");
    assert.equal(out[0].countryCode, "IN");
    assert.equal(out[0].lat, 28.614);
    assert.equal(out[0].population, 25703168);
  });

  it("handles empty payload safely", () => {
    assert.deepEqual(normalizeGeocodingResults({}), []);
  });
});

describe("explorer.js — normalizeTimelineResponse", () => {
  it("splits past vs forecast days and computes water balance deltas", () => {
    const res = normalizeTimelineResponse(
      {
        daily: {
          time: ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"],
          temperature_2m_max: [20, 22, 25, 27],
          temperature_2m_min: [10, 12, 13, 14],
          precipitation_sum: [0, 4, 2, 0],
          et0_fao_evapotranspiration: [3, 3, 4, 5],
          wind_speed_10m_max: [14, 18, 20, 16],
        },
      },
      28.61,
      77.21,
      "2026-12-20"
    );

    assert.equal(res.summary.pastDays, 2);
    assert.equal(res.summary.forecastDays, 2);
    assert.equal(res.summary.avgPastMaxC, 21);
    assert.equal(res.summary.avgForecastMaxC, 26);
    assert.equal(res.summary.tempShiftC, 5);
    assert.equal(res.summary.pastWaterBalanceMm, -2);
    assert.equal(res.summary.forecastWaterBalanceMm, -7);
    assert.equal(res.days[0].kind, "past");
    assert.equal(res.days[2].kind, "forecast");
  });
});

describe("explorer.js — computeScenarioSensitivity", () => {
  it("increases stress monotonically under warmer and drier assumptions", () => {
    const mild = computeScenarioSensitivity({
      warmingC: 0.5,
      precipShiftPct: 0,
      soilMoistureDeficitPct: 10,
      horizon: "90d",
    });
    const severe = computeScenarioSensitivity({
      warmingC: 3.5,
      precipShiftPct: -45,
      soilMoistureDeficitPct: 60,
      horizon: "90d",
    });

    assert.equal(mild.kind, "deterministic_estimate");
    assert.ok(severe.stressIndex > mild.stressIndex);
    assert.ok(severe.domains.heat > mild.domains.heat);
    assert.ok(severe.domains.fireAridity > mild.domains.fireAridity);
    assert.ok(severe.domains.waterDeficit > mild.domains.waterDeficit);
    assert.ok(severe.limitation.includes("NOT an AI prediction"));
  });

  it("rejects out-of-bounds parameters with statusCode 400", () => {
    assert.throws(
      () =>
        computeScenarioSensitivity({
          warmingC: 12,
          precipShiftPct: 0,
          soilMoistureDeficitPct: 20,
        }),
      (err) => err.statusCode === 400
    );
  });
});
