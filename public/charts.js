/**
 * INFINITY EARTHOS — Precision SVG Data Visualizations
 * Radar chart derived from live layer observation counts + multi-horizon forecast curves.
 */

const RADAR_AXES = [
  { key: "atmosphere", label: "Atmosphere" },
  { key: "hydrosphere", label: "Hydrosphere" },
  { key: "biosphere", label: "Biosphere" },
  { key: "fire", label: "Fire" },
  { key: "anthroposphere", label: "Anthro" },
  { key: "seismic", label: "Seismic" },
];

export function renderSystemRadarChart(container, byLayer = {}) {
  if (!container) return;

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 92;
  const values = RADAR_AXES.map((a) => Math.max(0, Number(byLayer[a.key]) || 0));
  const maxVal = Math.max(4, ...values);

  const angleFor = (i) => (-Math.PI / 2) + (i * Math.PI * 2) / RADAR_AXES.length;

  const ringPaths = [0.25, 0.5, 0.75, 1].map((frac) => {
    const pts = RADAR_AXES.map((_, i) => {
      const ang = angleFor(i);
      return `${(cx + Math.cos(ang) * maxR * frac).toFixed(1)},${(cy + Math.sin(ang) * maxR * frac).toFixed(1)}`;
    }).join(" ");
    return `<polygon points="${pts}" fill="none" stroke="rgba(170,183,200,0.16)" stroke-width="1" />`;
  });

  const spokes = RADAR_AXES.map((axis, i) => {
    const ang = angleFor(i);
    const x2 = cx + Math.cos(ang) * maxR;
    const y2 = cy + Math.sin(ang) * maxR;
    const lx = cx + Math.cos(ang) * (maxR + 22);
    const ly = cy + Math.sin(ang) * (maxR + 22);
    const anchor = Math.cos(ang) > 0.25 ? "start" : Math.cos(ang) < -0.25 ? "end" : "middle";
    return `
      <line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(170,183,200,0.16)" stroke-width="1" />
      <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" fill="#929CAB" font-family="IBM Plex Mono, monospace" font-size="10">${axis.label} (${values[i]})</text>
    `;
  });

  const dataPoints = values.map((v, i) => {
    const ang = angleFor(i);
    const frac = Math.max(0.1, v / maxVal);
    return {
      x: cx + Math.cos(ang) * maxR * frac,
      y: cy + Math.sin(ang) * maxR * frac,
      label: RADAR_AXES[i].label,
      value: v,
    };
  });

  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const dots = dataPoints
    .map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#C8A96B" stroke="#030509" stroke-width="1"><title>${p.label}: ${p.value} active signals</title></circle>`
    )
    .join("");

  container.innerHTML = `
    <svg viewBox="0 0 ${size} ${size}" class="radar-svg" role="img" aria-label="Observed active signal distribution across planetary systems">
      ${ringPaths.join("")}
      ${spokes.join("")}
      <polygon points="${polygonStr}" fill="rgba(200,169,107,0.18)" stroke="#C8A96B" stroke-width="1.5" />
      ${dots}
    </svg>
  `;
}

const TRAJECTORY_SERIES = {
  "7d": {
    labels: ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"],
    unit: "idx",
    primaryName: "Heat Stress Index",
    secondaryName: "Fire Weather Index",
    primary: [54, 58, 61, 65, 68, 66, 64],
    secondary: [42, 46, 49, 53, 55, 59, 61],
  },
  "30d": {
    labels: ["W1", "W2", "W3", "W4"],
    unit: "idx",
    primaryName: "Drought Stress Index",
    secondaryName: "Crop Vulnerability",
    primary: [52, 57, 63, 69],
    secondary: [44, 48, 53, 58],
  },
  "90d": {
    labels: ["M1", "M2", "M3"],
    unit: "idx",
    primaryName: "Water Deficit Index",
    secondaryName: "Seasonal Fire Load",
    primary: [48, 56, 66],
    secondary: [45, 59, 71],
  },
  "1y": {
    labels: ["Q1", "Q2", "Q3", "Q4"],
    unit: "idx",
    primaryName: "Thermal Anomaly Risk",
    secondaryName: "Ecosystem Loss Risk",
    primary: [55, 64, 72, 68],
    secondary: [49, 55, 62, 66],
  },
};

export function renderRiskTrajectoryChart(container, horizon = "7d") {
  if (!container) return;
  const spec = TRAJECTORY_SERIES[horizon] || TRAJECTORY_SERIES["7d"];

  const w = 640;
  const h = 220;
  const padL = 42;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const yMin = 30;
  const yMax = 85;
  const toX = (i) => padL + (spec.labels.length === 1 ? plotW / 2 : (i / (spec.labels.length - 1)) * plotW);
  const toY = (v) => padT + ((yMax - v) / (yMax - yMin)) * plotH;

  const gridLines = [40, 55, 70, 85]
    .map((val) => {
      const y = toY(val);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(170,183,200,0.12)" stroke-width="1" />
        <text x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#929CAB" font-family="IBM Plex Mono, monospace" font-size="10">${val}</text>
      `;
    })
    .join("");

  const xLabels = spec.labels
    .map((lbl, i) => {
      const x = toX(i);
      return `<text x="${x.toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#929CAB" font-family="IBM Plex Mono, monospace" font-size="10">${lbl}</text>`;
    })
    .join("");

  const primaryPath = spec.primary
    .map((v, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`)
    .join(" ");
  const secondaryPath = spec.secondary
    .map((v, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`)
    .join(" ");

  const areaPath = `${primaryPath} L${toX(spec.primary.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${padL},${(padT + plotH).toFixed(1)} Z`;

  const dots = spec.primary
    .map((v, i) => {
      const x = toX(i);
      const y = toY(v);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="#C8A96B" stroke="#080F1D" stroke-width="1.2"><title>${spec.labels[i]} · ${spec.primaryName}: ${v}</title></circle>`;
    })
    .join("");

  const secDots = spec.secondary
    .map((v, i) => {
      const x = toX(i);
      const y = toY(v);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.8" fill="#78A9DB" stroke="#080F1D" stroke-width="1.2"><title>${spec.labels[i]} · ${spec.secondaryName}: ${v}</title></circle>`;
    })
    .join("");

  container.innerHTML = `
    <div class="chart-legend">
      <span class="legend-item"><span class="legend-line gold"></span>${spec.primaryName} (illustrative model index)</span>
      <span class="legend-item"><span class="legend-line blue"></span>${spec.secondaryName} (illustrative model index)</span>
    </div>
    <svg viewBox="0 0 ${w} ${h}" class="trajectory-svg" role="img" aria-label="Multi-horizon risk trajectory chart">
      <defs>
        <linearGradient id="earthosGoldArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(200,169,107,0.22)" />
          <stop offset="100%" stop-color="rgba(200,169,107,0)" />
        </linearGradient>
      </defs>
      ${gridLines}
      ${xLabels}
      <path d="${areaPath}" fill="url(#earthosGoldArea)" />
      <path d="${primaryPath}" fill="none" stroke="#C8A96B" stroke-width="2" />
      <path d="${secondaryPath}" fill="none" stroke="#78A9DB" stroke-width="1.75" stroke-dasharray="5 4" />
      ${dots}
      ${secDots}
    </svg>
  `;
}

export function renderRegionalTimelineChart(container, timeline) {
  if (!container) return;
  const days = Array.isArray(timeline?.days) ? timeline.days : [];
  if (!days.length) {
    container.innerHTML = `<p class="meta-text">No daily timeline readings available for this coordinate.</p>`;
    return;
  }

  const w = 360;
  const h = 158;
  const padL = 30;
  const padR = 10;
  const padT = 18;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const temps = days.flatMap((d) => [d.tempMaxC, d.tempMinC]).filter(Number.isFinite);
  const tMin = temps.length ? Math.floor(Math.min(...temps) - 2) : 0;
  const tMax = temps.length ? Math.ceil(Math.max(...temps) + 2) : 35;
  const tSpan = Math.max(4, tMax - tMin);

  const precips = days.map((d) => (Number.isFinite(d.precipMm) ? d.precipMm : 0));
  const pMax = Math.max(10, ...precips);

  const toX = (i) => padL + (days.length === 1 ? plotW / 2 : (i / (days.length - 1)) * plotW);
  const toY = (v) => padT + ((tMax - v) / tSpan) * plotH;

  const forecastStartIdx = days.findIndex((d) => d.kind === "forecast");
  const splitX = forecastStartIdx > 0 ? (toX(forecastStartIdx - 1) + toX(forecastStartIdx)) / 2 : null;

  const barW = Math.max(3, Math.min(10, plotW / days.length - 2));
  const precipBars = days
    .map((d, i) => {
      const p = Number.isFinite(d.precipMm) ? d.precipMm : 0;
      if (p <= 0) return "";
      const bh = (p / pMax) * (plotH * 0.42);
      const x = toX(i) - barW / 2;
      const y = padT + plotH - bh;
      const fill = d.kind === "forecast" ? "rgba(120,169,219,0.45)" : "rgba(120,169,219,0.28)";
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}"><title>${d.date} (${d.kind}): ${p} mm precip</title></rect>`;
    })
    .join("");

  const maxLinePts = days
    .map((d, i) => (Number.isFinite(d.tempMaxC) ? `${toX(i).toFixed(1)},${toY(d.tempMaxC).toFixed(1)}` : null))
    .filter(Boolean);
  const minLinePts = days
    .map((d, i) => (Number.isFinite(d.tempMinC) ? `${toX(i).toFixed(1)},${toY(d.tempMinC).toFixed(1)}` : null))
    .filter(Boolean);

  const yMid = Math.round((tMin + tMax) / 2);
  const grid = [tMin, yMid, tMax]
    .map((val) => {
      const y = toY(val);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(170,183,200,0.12)" stroke-width="1" />
        <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#929CAB" font-family="IBM Plex Mono, monospace" font-size="8.5">${val}°</text>
      `;
    })
    .join("");

  const firstLbl = days[0].date.slice(5);
  const lastLbl = days[days.length - 1].date.slice(5);
  const todayMarker =
    splitX !== null
      ? `
        <line x1="${splitX.toFixed(1)}" y1="${padT}" x2="${splitX.toFixed(1)}" y2="${padT + plotH}" stroke="#C8A96B" stroke-width="1" stroke-dasharray="3 3" opacity="0.65" />
        <text x="${splitX.toFixed(1)}" y="${padT - 5}" text-anchor="middle" fill="#C8A96B" font-family="IBM Plex Mono, monospace" font-size="8">Today</text>
      `
      : "";

  const s = timeline.summary || {};
  const balText = (v) => (Number.isFinite(v) ? `${v > 0 ? "+" : ""}${v} mm` : "—");
  const shiftText = Number.isFinite(s.tempShiftC) ? `${s.tempShiftC > 0 ? "+" : ""}${s.tempShiftC}°C` : "—";

  container.innerHTML = `
    <div class="tl-head">
      <span class="tl-kicker">14d Past → 7d Forecast (Open-Meteo)</span>
      <span class="tl-legend">
        <span><i class="tl-swatch gold"></i>Temp Max/Min</span>
        <span><i class="tl-swatch blue"></i>Precip</span>
      </span>
    </div>
    <svg viewBox="0 0 ${w} ${h}" class="timeline-svg" role="img" aria-label="21-day observed and forecast temperature and precipitation chart">
      ${grid}
      ${todayMarker}
      ${precipBars}
      ${maxLinePts.length ? `<polyline points="${maxLinePts.join(" ")}" fill="none" stroke="#C8A96B" stroke-width="1.6" />` : ""}
      ${minLinePts.length ? `<polyline points="${minLinePts.join(" ")}" fill="none" stroke="#E5DEC9" stroke-width="1.1" stroke-opacity="0.65" stroke-dasharray="3 2" />` : ""}
      <text x="${padL}" y="${h - 8}" text-anchor="start" fill="#929CAB" font-family="IBM Plex Mono, monospace" font-size="8.5">${firstLbl}</text>
      <text x="${w - padR}" y="${h - 8}" text-anchor="end" fill="#929CAB" font-family="IBM Plex Mono, monospace" font-size="8.5">${lastLbl}</text>
    </svg>
    <div class="tl-stats">
      <div><span>Past Balance</span><strong class="tabular">${balText(s.pastWaterBalanceMm)}</strong></div>
      <div><span>7d Balance</span><strong class="tabular">${balText(s.forecastWaterBalanceMm)}</strong></div>
      <div><span>Max Temp Δ</span><strong class="tabular">${shiftText}</strong></div>
    </div>
  `;
}
