/**
 * INFINITY EARTHOS — Interactive Orthographic 3D Earth Digital Twin
 * Renders real world coastlines from TopoJSON/GeoJSON with live event markers,
 * solar terminator, graticule, drag rotation, zoom, and coordinate probing.
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export const LAYER_COLORS = {
  fire: "#e07a7a",
  atmosphere: "#78a9db",
  hydrosphere: "#6ab8c9",
  biosphere: "#6bc8a0",
  anthroposphere: "#c8a96b",
  seismic: "#d99a6c",
  station: "#d9e0e8",
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeLon(lon) {
  let x = lon;
  while (x > 180) x -= 360;
  while (x < -180) x += 360;
  return x;
}

function getSubsolarPoint(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const diff = date.getTime() - start;
  const dayOfYear = diff / 86400000;
  const dec = -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10));
  const hours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const lon = normalizeLon((12 - hours) * 15);
  return { lat: dec, lon };
}

export class EarthGlobe {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelectEvent = options.onSelectEvent || (() => {});
    this.onSelectStation = options.onSelectStation || (() => {});
    this.onProbeCoords = options.onProbeCoords || (() => {});
    this.onHoverCoords = options.onHoverCoords || (() => {});

    this.features = [];
    this.events = [];
    this.stations = [];
    this.activeLayer = "all";
    this.selectedId = null;

    this.rotLon = 20;
    this.rotLat = 16;
    this.targetRotLon = null;
    this.targetRotLat = null;
    this.zoom = 1.0;

    this.dragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.hoverItem = null;
    this.pointerX = 0;
    this.pointerY = 0;

    this.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.rafId = null;
    this.lastFrame = 0;
    this.projectedMarkers = [];

    this.width = 600;
    this.height = 460;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.bindEvents();
    this.handleResize();
    this.start();
  }

  setWorldData(geojson) {
    this.features = Array.isArray(geojson?.features) ? geojson.features : [];
  }

  setTelemetry(events = [], stations = []) {
    this.events = events;
    this.stations = stations;
  }

  setActiveLayer(layer) {
    this.activeLayer = layer || "all";
  }

  setSelectedId(id) {
    this.selectedId = id;
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
  }

  resetView() {
    this.zoom = 1.0;
    this.targetRotLon = 20;
    this.targetRotLat = 16;
  }

  focusOn(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    this.targetRotLon = normalizeLon(lon);
    this.targetRotLat = clamp(lat, -80, 80);
  }

  getCenterAndRadius() {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const baseR = Math.min(this.width, this.height) * 0.42;
    return { cx, cy, r: baseR * this.zoom };
  }

  project(lat, lon, cx, cy, r) {
    const phi = lat * DEG2RAD;
    const lam = lon * DEG2RAD;
    const phi0 = this.rotLat * DEG2RAD;
    const lam0 = this.rotLon * DEG2RAD;

    const dLam = lam - lam0;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const sinPhi0 = Math.sin(phi0);
    const cosPhi0 = Math.cos(phi0);
    const cosDLam = Math.cos(dLam);

    const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
    const x = cx + r * cosPhi * Math.sin(dLam);
    const y = cy - r * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);
    return { x, y, visible: cosC >= 0, depth: cosC };
  }

  unproject(px, py) {
    const { cx, cy, r } = this.getCenterAndRadius();
    const x = (px - cx) / r;
    const y = (cy - py) / r;
    const rho = Math.hypot(x, y);
    if (rho > 1) return null;

    const c = Math.asin(rho);
    const sinC = Math.sin(c);
    const cosC = Math.cos(c);
    const phi0 = this.rotLat * DEG2RAD;
    const lam0 = this.rotLon * DEG2RAD;

    const phi = rho === 0
      ? phi0
      : Math.asin(cosC * Math.sin(phi0) + (y * sinC * Math.cos(phi0)) / rho);
    const lam =
      lam0 +
      Math.atan2(
        x * sinC,
        rho * Math.cos(phi0) * cosC - y * Math.sin(phi0) * sinC
      );

    return {
      lat: clamp(phi * RAD2DEG, -90, 90),
      lon: normalizeLon(lam * RAD2DEG),
    };
  }

  handleResize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect) return;
    this.width = Math.max(280, Math.floor(rect.width));
    this.height = Math.max(320, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  findMarkerAt(x, y) {
    let best = null;
    let bestDist = 14;
    for (let i = this.projectedMarkers.length - 1; i >= 0; i -= 1) {
      const m = this.projectedMarkers[i];
      const d = Math.hypot(m.x - x, m.y - y);
      if (d <= Math.max(m.hitRadius, 10) && d < bestDist) {
        best = m;
        bestDist = d;
      }
    }
    return best;
  }

  bindEvents() {
    this._onResize = () => this.handleResize();
    window.addEventListener("resize", this._onResize);

    if (typeof ResizeObserver !== "undefined" && this.canvas.parentElement) {
      this._ro = new ResizeObserver(() => this.handleResize());
      this._ro.observe(this.canvas.parentElement);
    }

    this.canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragMoved = false;
      this.targetRotLon = null;
      this.targetRotLat = null;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerX = e.clientX - rect.left;
      this.pointerY = e.clientY - rect.top;

      if (this.dragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        if (Math.abs(dx) + Math.abs(dy) > 2) this.dragMoved = true;
        const sensitivity = 0.28 / this.zoom;
        this.rotLon = normalizeLon(this.rotLon - dx * sensitivity);
        this.rotLat = clamp(this.rotLat + dy * sensitivity, -80, 80);
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        return;
      }

      const marker = this.findMarkerAt(this.pointerX, this.pointerY);
      this.hoverItem = marker;
      this.canvas.style.cursor = marker ? "pointer" : "crosshair";

      const coords = this.unproject(this.pointerX, this.pointerY);
      this.onHoverCoords(coords, marker);
    });

    this.canvas.addEventListener("pointerup", (e) => {
      const wasClick = !this.dragMoved;
      this.dragging = false;
      this.canvas.releasePointerCapture?.(e.pointerId);

      if (!wasClick) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const marker = this.findMarkerAt(x, y);

      if (marker) {
        if (marker.kind === "event") {
          this.selectedId = marker.data.id;
          this.focusOn(marker.data.lat, marker.data.lon);
          this.onSelectEvent(marker.data);
        } else if (marker.kind === "station") {
          this.selectedId = `station-${marker.data.id}`;
          this.focusOn(marker.data.lat, marker.data.lon);
          this.onSelectStation(marker.data);
        }
        return;
      }

      const coords = this.unproject(x, y);
      if (coords) {
        this.selectedId = null;
        this.onProbeCoords(coords);
      }
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.dragging = false;
      this.hoverItem = null;
      this.onHoverCoords(null, null);
    });

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const delta = -Math.sign(e.deltaY) * 0.1;
        this.zoom = clamp(this.zoom + delta, 0.85, 2.5);
      },
      { passive: false }
    );
  }

  zoomBy(delta) {
    this.zoom = clamp(this.zoom + delta, 0.85, 2.5);
  }

  start() {
    this.lastFrame = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - this.lastFrame) / 1000, 0.1);
      this.lastFrame = now;
      this.update(dt);
      this.draw(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  update(dt) {
    if (this.targetRotLon !== null && this.targetRotLat !== null) {
      let dLon = this.targetRotLon - this.rotLon;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;
      const dLat = this.targetRotLat - this.rotLat;
      const lerp = 1 - Math.exp(-5.5 * dt);
      this.rotLon = normalizeLon(this.rotLon + dLon * lerp);
      this.rotLat += dLat * lerp;
      if (Math.abs(dLon) < 0.08 && Math.abs(dLat) < 0.08) {
        this.rotLon = this.targetRotLon;
        this.rotLat = this.targetRotLat;
        this.targetRotLon = null;
        this.targetRotLat = null;
      }
    } else if (this.autoRotate && !this.dragging && !this.hoverItem) {
      this.rotLon = normalizeLon(this.rotLon + dt * 3.2);
    }
  }

  drawRing(ring, cx, cy, r) {
    const ctx = this.ctx;
    let penDown = false;
    for (let i = 0; i < ring.length; i += 1) {
      const [lon, lat] = ring[i];
      const p = this.project(lat, lon, cx, cy, r);
      if (p.visible) {
        if (!penDown) {
          ctx.moveTo(p.x, p.y);
          penDown = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      } else {
        penDown = false;
      }
    }
  }

  drawGraticule(cx, cy, r) {
    const ctx = this.ctx;
    ctx.strokeStyle = "rgba(170, 183, 200, 0.09)";
    ctx.lineWidth = 0.75;
    ctx.beginPath();

    for (let lat = -60; lat <= 60; lat += 30) {
      let penDown = false;
      for (let lon = -180; lon <= 180; lon += 4) {
        const p = this.project(lat, lon, cx, cy, r);
        if (p.visible) {
          if (!penDown) {
            ctx.moveTo(p.x, p.y);
            penDown = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        } else {
          penDown = false;
        }
      }
    }

    for (let lon = -180; lon < 180; lon += 30) {
      let penDown = false;
      for (let lat = -85; lat <= 85; lat += 4) {
        const p = this.project(lat, lon, cx, cy, r);
        if (p.visible) {
          if (!penDown) {
            ctx.moveTo(p.x, p.y);
            penDown = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        } else {
          penDown = false;
        }
      }
    }
    ctx.stroke();
  }

  drawLand(cx, cy, r) {
    const ctx = this.ctx;
    if (!this.features.length) return;

    ctx.fillStyle = "rgba(22, 34, 54, 0.92)";
    ctx.strokeStyle = "rgba(170, 183, 200, 0.24)";
    ctx.lineWidth = 0.65;

    ctx.beginPath();
    for (let i = 0; i < this.features.length; i += 1) {
      const geom = this.features[i].geometry;
      if (!geom) continue;
      if (geom.type === "Polygon") {
        for (const ring of geom.coordinates) this.drawRing(ring, cx, cy, r);
      } else if (geom.type === "MultiPolygon") {
        for (const poly of geom.coordinates) {
          for (const ring of poly) this.drawRing(ring, cx, cy, r);
        }
      }
    }
    ctx.fill();
    ctx.stroke();
  }

  drawTerminator(cx, cy, r) {
    const ctx = this.ctx;
    const sun = getSubsolarPoint();
    const pSun = this.project(sun.lat, sun.lon, cx, cy, r);
    const dx = pSun.x - cx;
    const dy = pSun.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const grad = ctx.createRadialGradient(
      cx + (dx / len) * r * 0.48,
      cy + (dy / len) * r * 0.48,
      r * 0.15,
      cx,
      cy,
      r * 1.1
    );
    grad.addColorStop(0, "rgba(200, 169, 107, 0.10)");
    grad.addColorStop(0.55, "rgba(49, 93, 145, 0.04)");
    grad.addColorStop(1, "rgba(3, 5, 9, 0.48)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMarkers(cx, cy, r, now) {
    const ctx = this.ctx;
    this.projectedMarkers = [];

    const filteredEvents = this.activeLayer === "all"
      ? this.events
      : this.events.filter((ev) => ev.layer === this.activeLayer);

    // Draw monitoring stations first (subtle diamonds)
    if (this.activeLayer === "all" || this.activeLayer === "atmosphere" || this.activeLayer === "anthroposphere") {
      for (const s of this.stations) {
        const p = this.project(s.lat, s.lon, cx, cy, r);
        if (!p.visible) continue;
        const isSelected = this.selectedId === `station-${s.id}`;
        const isHover = this.hoverItem?.data?.id === s.id && this.hoverItem?.kind === "station";
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        const sz = isSelected || isHover ? 4.5 : 3;
        ctx.fillStyle = isSelected ? "#c8a96b" : "rgba(217, 224, 232, 0.75)";
        ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
        ctx.restore();
        this.projectedMarkers.push({
          kind: "station",
          data: s,
          x: p.x,
          y: p.y,
          hitRadius: 11,
        });
      }
    }

    // Draw live hazard events
    const pulse = (now % 2400) / 2400;
    for (const ev of filteredEvents) {
      const p = this.project(ev.lat, ev.lon, cx, cy, r);
      if (!p.visible) continue;
      const color = LAYER_COLORS[ev.layer] || "#c8a96b";
      const isSelected = this.selectedId === ev.id;
      const isHover = this.hoverItem?.data?.id === ev.id && this.hoverItem?.kind === "event";
      const baseRadius = ev.sev === "high" ? 4.8 : ev.sev === "med" ? 3.8 : 3.0;
      const radius = isSelected || isHover ? baseRadius + 1.8 : baseRadius;

      if (ev.sev === "high" || isSelected) {
        ctx.beginPath();
        const ringR = radius + 4 + (isSelected ? 6 : pulse * 9);
        ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? "#c8a96b" : color;
        ctx.globalAlpha = isSelected ? 0.85 : (1 - pulse) * 0.45;
        ctx.lineWidth = isSelected ? 1.4 : 1.0;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + 1, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(3, 5, 9, 0.8)";
      ctx.lineWidth = 1;
      ctx.stroke();

      this.projectedMarkers.push({
        kind: "event",
        data: ev,
        x: p.x,
        y: p.y,
        hitRadius: radius + 7,
      });
    }
  }

  draw(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const { cx, cy, r } = this.getCenterAndRadius();

    // Subtle atmospheric outer glow
    const halo = ctx.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.18);
    halo.addColorStop(0, "rgba(74, 139, 200, 0.24)");
    halo.addColorStop(0.55, "rgba(49, 93, 145, 0.08)");
    halo.addColorStop(1, "rgba(3, 5, 9, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Clip sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Deep ocean fill
    const ocean = ctx.createRadialGradient(
      cx - r * 0.35,
      cy - r * 0.35,
      r * 0.1,
      cx,
      cy,
      r * 1.05
    );
    ocean.addColorStop(0, "#122640");
    ocean.addColorStop(0.55, "#0a1628");
    ocean.addColorStop(1, "#040812");
    ctx.fillStyle = ocean;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    this.drawGraticule(cx, cy, r);
    this.drawLand(cx, cy, r);
    this.drawTerminator(cx, cy, r);
    this.drawMarkers(cx, cy, r, now);

    ctx.restore();

    // Crisp rim outline
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(170, 183, 200, 0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle orbital equator ring outside sphere
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-12 * DEG2RAD);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.09, r * 0.28, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(200, 169, 107, 0.14)";
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this._onResize);
    if (this._ro) this._ro.disconnect();
  }
}
