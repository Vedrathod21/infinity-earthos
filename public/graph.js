/**
 * INFINITY EARTHOS — Interactive SVG Environmental Knowledge Graph
 * Connects live Data Sources -> Earth Layers -> 12 Specialist Agents -> Active Proximity Corridors.
 */

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const COL_TITLES = ["Live Sources", "Earth Layers", "Specialist Agents", "Risk Corridors"];

export function renderKnowledgeGraph(container, captionEl, graph = { nodes: [], edges: [] }) {
  if (!container) return;
  const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph?.edges) ? graph.edges : [];

  if (!nodes.length) {
    container.innerHTML = `<div class="output-empty">Knowledge graph will populate once live feeds sync.</div>`;
    return;
  }

  const width = 1040;
  const colCount = 4;
  const colXs = [120, 380, 650, 910];
  const nodeW = 186;
  const nodeH = 42;
  const headerY = 26;
  const topPad = 56;
  const gapY = 12;

  const grouped = Array.from({ length: colCount }, () => []);
  for (const n of nodes) {
    const idx = Math.max(0, Math.min(colCount - 1, Number(n.col) || 0));
    grouped[idx].push(n);
  }

  const maxRows = Math.max(...grouped.map((g) => g.length), 1);
  const height = Math.max(360, topPad + maxRows * (nodeH + gapY) + 28);

  const pos = new Map();
  grouped.forEach((colNodes, cIdx) => {
    const totalColH = colNodes.length * nodeH + Math.max(0, colNodes.length - 1) * gapY;
    const availH = height - topPad - 24;
    const startY = topPad + Math.max(0, (availH - totalColH) / 2);
    colNodes.forEach((n, rIdx) => {
      pos.set(n.id, {
        x: colXs[cIdx],
        y: startY + rIdx * (nodeH + gapY),
        cx: colXs[cIdx],
        cy: startY + rIdx * (nodeH + gapY) + nodeH / 2,
      });
    });
  });

  const headersSvg = COL_TITLES.map(
    (title, i) =>
      `<text x="${colXs[i]}" y="${headerY}" text-anchor="middle" fill="#C8A96B" font-family="IBM Plex Mono, monospace" font-size="11">${esc(title)}</text>`
  ).join("");

  const edgesSvg = edges
    .map((e, i) => {
      const a = pos.get(e.from);
      const b = pos.get(e.to);
      if (!a || !b) return "";
      const x1 = a.x + nodeW / 2;
      const y1 = a.cy;
      const x2 = b.x - nodeW / 2;
      const y2 = b.cy;
      const mx = (x1 + x2) / 2;
      return `<path class="kg-edge" data-idx="${i}" data-from="${esc(e.from)}" data-to="${esc(e.to)}" d="M${x1.toFixed(1)},${y1.toFixed(1)} C${mx.toFixed(1)},${y1.toFixed(1)} ${mx.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="rgba(170,183,200,0.22)" stroke-width="1.15" />`;
    })
    .join("");

  const nodesSvg = nodes
    .map((n) => {
      const p = pos.get(n.id);
      if (!p) return "";
      const x = p.x - nodeW / 2;
      const y = p.y;
      return `
        <g class="kg-node" data-node-id="${esc(n.id)}" data-label="${esc(n.label)}" data-meta="${esc(n.meta)}" data-kind="${esc(n.kind)}" tabindex="0" role="button" aria-label="${esc(n.kind)}: ${esc(n.label)}">
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${nodeW}" height="${nodeH}" rx="6" fill="#0E1624" stroke="#253246" stroke-width="1" />
          <text x="${(x + 11).toFixed(1)}" y="${(y + 18).toFixed(1)}" fill="#F4F3EF" font-family="Manrope, sans-serif" font-size="11.5" font-weight="600">${esc(n.label.slice(0, 24))}</text>
          <text x="${(x + 11).toFixed(1)}" y="${(y + 33).toFixed(1)}" fill="#929CAB" font-family="IBM Plex Mono, monospace" font-size="9.5">${esc(n.meta.slice(0, 28))}</text>
        </g>
      `;
    })
    .join("");

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" class="kg-svg" role="img" aria-label="Interactive planetary intelligence knowledge graph">
      ${headersSvg}
      <g class="kg-edges">${edgesSvg}</g>
      <g class="kg-nodes">${nodesSvg}</g>
    </svg>
  `;

  const allNodes = container.querySelectorAll(".kg-node");
  const allEdges = container.querySelectorAll(".kg-edge");

  const highlightNode = (id) => {
    if (!id) {
      allNodes.forEach((n) => { n.classList.remove("dim", "active"); });
      allEdges.forEach((e) => { e.classList.remove("dim", "active"); });
      if (captionEl) captionEl.textContent = "Hover or select any node to trace data provenance and agent dependencies.";
      return;
    }

    const connected = new Set([id]);
    let degree = 0;
    allEdges.forEach((e) => {
      const match = e.dataset.from === id || e.dataset.to === id;
      e.classList.toggle("active", match);
      e.classList.toggle("dim", !match);
      if (match) {
        connected.add(e.dataset.from);
        connected.add(e.dataset.to);
        degree += 1;
      }
    });

    let activeMeta = null;
    allNodes.forEach((n) => {
      const nid = n.dataset.nodeId;
      const isSelf = nid === id;
      const isConn = connected.has(nid);
      n.classList.toggle("active", isSelf);
      n.classList.toggle("dim", !isConn);
      if (isSelf) activeMeta = `${n.dataset.kind}: ${n.dataset.label} (${n.dataset.meta}) · ${degree} direct links`;
    });

    if (captionEl && activeMeta) captionEl.textContent = activeMeta;
  };

  allNodes.forEach((node) => {
    const nid = node.dataset.nodeId;
    node.addEventListener("mouseenter", () => highlightNode(nid));
    node.addEventListener("focus", () => highlightNode(nid));
    node.addEventListener("click", () => highlightNode(nid));
    node.addEventListener("mouseleave", () => highlightNode(null));
    node.addEventListener("blur", () => highlightNode(null));
  });
}
