import { hasDailyNoteLabel } from '../daily/dailyNotesEngine';
import type { NoteRef } from '../data/vaultModels';
import { isTemplateNote, matchesAllLabels } from '../markdown/noteLabelParser';
import { findWikiLinks, normalizeWikiTitle } from '../markdown/wikiLinkEngine';

export interface MindMapRawEdge {
  sourceId: string;
  targetId: string;
}

export interface MindMapNode {
  id: string;
  note: NoteRef;
  x: number;
  y: number;
  clusterId: number;
  incomingCount: number;
  outgoingCount: number;
  radius: number;
}

export interface MindMapEdge {
  fromId: string;
  toId: string;
  isBidirectional: boolean;
}

export interface MindMapCluster {
  id: number;
  title: string;
  noteIds: string[];
  centerX: number;
  centerY: number;
  radius: number;
  isLinkedCollection: boolean;
  colorSlot: number;
}

export interface MindMapGraph {
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  clusters: MindMapCluster[];
  rawEdges: MindMapRawEdge[];
  boundsMinX: number;
  boundsMinY: number;
  boundsMaxX: number;
  boundsMaxY: number;
}

export function createEmptyMindMapGraph(): MindMapGraph {
  return {
    nodes: [],
    edges: [],
    clusters: [],
    rawEdges: [],
    boundsMinX: -200,
    boundsMinY: -200,
    boundsMaxX: 200,
    boundsMaxY: 200,
  };
}

export function buildMindMapFromBodies(
  notes: NoteRef[],
  noteBodiesById: Map<string, string>
): MindMapGraph {
  const eligible = notes.filter((n) => !isTemplateNote(n.labels));
  if (eligible.length === 0) return createEmptyMindMapGraph();

  const byNorm = new Map<string, NoteRef>();
  for (const n of eligible) {
    const norm = normalizeWikiTitle(n.title);
    if (norm && !byNorm.has(norm)) byNorm.set(norm, n);
  }

  const rawEdges: MindMapRawEdge[] = [];
  const seen = new Set<string>();
  for (const note of eligible) {
    const body = noteBodiesById.get(note.id) ?? '';
    if (!body.includes('[[')) continue;
    for (const span of findWikiLinks(body)) {
      const target = byNorm.get(normalizeWikiTitle(span.targetTitle));
      if (!target || target.id === note.id) continue;
      const key = `${note.id}\0${target.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rawEdges.push({ sourceId: note.id, targetId: target.id });
    }
  }

  return computeMindMapLayout(eligible, rawEdges, true);
}

function layoutConnectedComponent(
  ids: string[],
  adjacency: Map<string, Set<string>>,
  incomingCount: Map<string, number>,
  outgoingCount: Map<string, number>
): Map<string, [number, number]> {
  const n = ids.length;
  const out = new Map<string, [number, number]>();
  if (n === 1) {
    out.set(ids[0], [0, 0]);
    return out;
  }
  if (n === 2) {
    out.set(ids[0], [-82, 0]);
    out.set(ids[1], [82, 0]);
    return out;
  }

  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  const idToIdx = new Map<string, number>();
  ids.forEach((id, i) => idToIdx.set(id, i));

  xs[0] = 0;
  ys[0] = 0;
  const ringCount = n - 1;
  const initR = Math.max(130, (38 * ringCount) / Math.PI);
  for (let i = 1; i < n; i++) {
    const angle = (2 * Math.PI * (i - 1)) / ringCount - Math.PI / 2;
    const factor = i % 2 === 0 && n > 7 ? 1.32 : 1;
    xs[i] = Math.cos(angle) * initR * factor;
    ys[i] = Math.sin(angle) * initR * factor;
  }

  const localEdges: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const nbrs = adjacency.get(ids[i]);
    if (!nbrs) continue;
    for (const nbr of nbrs) {
      const j = idToIdx.get(nbr);
      if (j !== undefined && i < j) localEdges.push([i, j]);
    }
  }

  const idealLen = 150;
  const repulsion = 34000;
  const attraction = 0.045;
  const gravity = 0.015;
  const iterations = 95;
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);

  for (let step = 0; step < iterations; step++) {
    dx.fill(0);
    dy.fill(0);
    const temp = 1 - (step / iterations) * 0.72;

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let vx = xs[i] - xs[j];
        let vy = ys[i] - ys[j];
        let dSq = vx * vx + vy * vy;
        if (dSq < 1) {
          const ang = i * 1.7 + j * 0.9;
          vx = Math.cos(ang);
          vy = Math.sin(ang);
          dSq = 1;
        }
        const dist = Math.sqrt(dSq);
        const f = repulsion / dSq;
        const fx = (vx / dist) * f;
        const fy = (vy / dist) * f;
        dx[i] += fx;
        dy[i] += fy;
        dx[j] -= fx;
        dy[j] -= fy;
      }
    }

    for (const [i, j] of localEdges) {
      const vx = xs[j] - xs[i];
      const vy = ys[j] - ys[i];
      const dist = Math.max(1, Math.sqrt(vx * vx + vy * vy));
      const f = (dist - idealLen) * attraction;
      const fx = (vx / dist) * f;
      const fy = (vy / dist) * f;
      dx[i] += fx;
      dy[i] += fy;
      dx[j] -= fx;
      dy[j] -= fy;
    }

    for (let i = 0; i < n; i++) {
      const deg = (incomingCount.get(ids[i]) ?? 0) + (outgoingCount.get(ids[i]) ?? 0);
      const g = gravity * (1 + Math.min(deg, 6) * 0.18);
      dx[i] -= xs[i] * g;
      dy[i] -= ys[i] * g;
    }

    const maxStep = 28 * temp;
    for (let i = 0; i < n; i++) {
      const mag = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]);
      if (mag > 0.001) {
        const scale = Math.min(mag, maxStep) / mag;
        xs[i] += dx[i] * scale;
        ys[i] += dy[i] * scale;
      }
    }
  }

  const minSpacing = 112;
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const vx = xs[j] - xs[i];
        const vy = ys[j] - ys[i];
        const dist = Math.sqrt(vx * vx + vy * vy);
        if (dist < minSpacing) {
          const ang = dist < 0.01 ? (i + j) * 1.1 : Math.atan2(vy, vx);
          const push = (minSpacing - dist) * 0.5;
          xs[i] -= Math.cos(ang) * push;
          ys[i] -= Math.sin(ang) * push;
          xs[j] += Math.cos(ang) * push;
          ys[j] += Math.sin(ang) * push;
        }
      }
    }
  }

  let avgX = 0;
  let avgY = 0;
  for (let i = 0; i < n; i++) {
    avgX += xs[i];
    avgY += ys[i];
  }
  avgX /= n;
  avgY /= n;
  for (let i = 0; i < n; i++) {
    out.set(ids[i], [xs[i] - avgX, ys[i] - avgY]);
  }
  return out;
}

function layoutStandaloneGrid(ids: string[]): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>();
  const n = ids.length;
  if (n === 1) {
    out.set(ids[0], [0, 0]);
    return out;
  }
  const sqrtN = Math.floor(Math.sqrt(n));
  const cols = Math.max(2, sqrtN * sqrtN < n ? sqrtN + 1 : sqrtN);
  const sx = 140;
  const sy = 120;
  const rows = Math.ceil(n / cols);
  ids.forEach((id, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const itemsInRow = r === rows - 1 ? n - r * cols : cols;
    out.set(id, [-(itemsInRow - 1) * sx * 0.5 + c * sx, -(rows - 1) * sy * 0.5 + r * sy]);
  });
  return out;
}

function packClusters(radii: number[]): Array<[number, number]> {
  if (radii.length === 0) return [];
  if (radii.length === 1) return [[0, 0]];
  const centers: Array<[number, number]> = [[0, 0]];
  const margin = 90;
  const golden = 2.3999632;

  for (let i = 1; i < radii.length; i++) {
    const r = radii[i];
    let bestX = 0;
    let bestY = 0;
    let bestDistSq = Infinity;
    for (let step = 1; step <= 260; step++) {
      const ang = step * golden;
      const dist = (radii[0] + r + margin) * 0.52 + step * 16;
      const cx = Math.cos(ang) * dist;
      const cy = Math.sin(ang) * dist;
      let overlaps = false;
      for (let j = 0; j < centers.length; j++) {
        const [ox, oy] = centers[j];
        const minD = radii[j] + r + margin;
        const ddx = cx - ox;
        const ddy = cy - oy;
        if (ddx * ddx + ddy * ddy < minD * minD) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        const dSq = cx * cx + cy * cy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestX = cx;
          bestY = cy;
        }
        if (step > 48) break;
      }
    }
    centers.push([bestX, bestY]);
  }

  const avgX = centers.reduce((s, c) => s + c[0], 0) / centers.length;
  const avgY = centers.reduce((s, c) => s + c[1], 0) / centers.length;
  return centers.map(([x, y]) => [x - avgX, y - avgY]);
}

export function computeMindMapLayout(
  notes: NoteRef[],
  rawEdges: MindMapRawEdge[],
  excludeUnlinkedDailyNotes = true
): MindMapGraph {
  const eligible = notes.filter((n) => !isTemplateNote(n.labels));
  if (eligible.length === 0) return createEmptyMindMapGraph();

  const byId = new Map<string, NoteRef>();
  const adjacency = new Map<string, Set<string>>();
  for (const n of eligible) {
    byId.set(n.id, n);
    adjacency.set(n.id, new Set());
  }

  const directedSet = new Set<string>();
  const incomingCount = new Map<string, number>();
  const outgoingCount = new Map<string, number>();
  const cleanRaw: MindMapRawEdge[] = [];

  for (const edge of rawEdges) {
    if (edge.sourceId === edge.targetId) continue;
    if (!byId.has(edge.sourceId) || !byId.has(edge.targetId)) continue;
    const key = `${edge.sourceId}\0${edge.targetId}`;
    if (directedSet.has(key)) continue;
    directedSet.add(key);
    cleanRaw.push(edge);
    outgoingCount.set(edge.sourceId, (outgoingCount.get(edge.sourceId) ?? 0) + 1);
    incomingCount.set(edge.targetId, (incomingCount.get(edge.targetId) ?? 0) + 1);
    adjacency.get(edge.sourceId)!.add(edge.targetId);
    adjacency.get(edge.targetId)!.add(edge.sourceId);
  }

  const renderedEdges: MindMapEdge[] = [];
  const emitted = new Set<string>();
  for (const e of cleanRaw) {
    const key = e.sourceId < e.targetId ? `${e.sourceId}\0${e.targetId}` : `${e.targetId}\0${e.sourceId}`;
    if (emitted.has(key)) continue;
    emitted.add(key);
    renderedEdges.push({
      fromId: e.sourceId,
      toId: e.targetId,
      isBidirectional: directedSet.has(`${e.targetId}\0${e.sourceId}`),
    });
  }

  const visited = new Set<string>();
  const linkedComponents: string[][] = [];
  const standaloneIds: string[] = [];

  for (const note of eligible) {
    if (visited.has(note.id)) continue;
    visited.add(note.id);
    const nbrs = adjacency.get(note.id)!;
    if (nbrs.size === 0) {
      if (!excludeUnlinkedDailyNotes || !hasDailyNoteLabel(note.labels)) {
        standaloneIds.push(note.id);
      }
      continue;
    }
    const comp: string[] = [];
    const queue = [note.id];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const nxt of adjacency.get(cur)!) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    comp.sort((a, b) => {
      const degA = (incomingCount.get(a) ?? 0) + (outgoingCount.get(a) ?? 0);
      const degB = (incomingCount.get(b) ?? 0) + (outgoingCount.get(b) ?? 0);
      if (degB !== degA) return degB - degA;
      return (byId.get(a)?.title ?? '').toLowerCase().localeCompare((byId.get(b)?.title ?? '').toLowerCase());
    });
    linkedComponents.push(comp);
  }

  linkedComponents.sort((a, b) => {
    if (b.length !== a.length) return b.length - a.length;
    return (byId.get(a[0])?.title ?? '').toLowerCase().localeCompare((byId.get(b[0])?.title ?? '').toLowerCase());
  });

  interface LocalLayout {
    ids: string[];
    title: string;
    positions: Map<string, [number, number]>;
    radius: number;
    isLinkedCollection: boolean;
  }

  const localLayouts: LocalLayout[] = linkedComponents.map((comp) => {
    const pos = layoutConnectedComponent(comp, adjacency, incomingCount, outgoingCount);
    let maxDist = 0;
    for (const [x, y] of pos.values()) maxDist = Math.max(maxDist, Math.sqrt(x * x + y * y));
    return {
      ids: comp,
      title: byId.get(comp[0])?.title ?? 'Collection',
      positions: pos,
      radius: Math.max(135, maxDist + 95),
      isLinkedCollection: true,
    };
  });

  if (standaloneIds.length > 0) {
    standaloneIds.sort((a, b) =>
      (byId.get(a)?.title ?? '').toLowerCase().localeCompare((byId.get(b)?.title ?? '').toLowerCase())
    );
    const pos = layoutStandaloneGrid(standaloneIds);
    let maxDist = 0;
    for (const [x, y] of pos.values()) maxDist = Math.max(maxDist, Math.sqrt(x * x + y * y));
    localLayouts.push({
      ids: standaloneIds,
      title: 'Unlinked Notes',
      positions: pos,
      radius: Math.max(120, maxDist + 85),
      isLinkedCollection: false,
    });
  }

  const centers = packClusters(localLayouts.map((l) => l.radius));
  const nodes: MindMapNode[] = [];
  const clusters: MindMapCluster[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  localLayouts.forEach((layout, idx) => {
    const [cx, cy] = centers[idx];
    clusters.push({
      id: idx,
      title: layout.title,
      noteIds: layout.ids,
      centerX: cx,
      centerY: cy,
      radius: layout.radius,
      isLinkedCollection: layout.isLinkedCollection,
      colorSlot: layout.isLinkedCollection ? idx % 5 : -1,
    });
    minX = Math.min(minX, cx - layout.radius);
    minY = Math.min(minY, cy - layout.radius);
    maxX = Math.max(maxX, cx + layout.radius);
    maxY = Math.max(maxY, cy + layout.radius);

    for (const id of layout.ids) {
      const note = byId.get(id);
      if (!note) continue;
      const [lx, ly] = layout.positions.get(id) ?? [0, 0];
      const inc = incomingCount.get(id) ?? 0;
      const out = outgoingCount.get(id) ?? 0;
      nodes.push({
        id,
        note,
        x: cx + lx,
        y: cy + ly,
        clusterId: idx,
        incomingCount: inc,
        outgoingCount: out,
        radius: 24 + Math.min(inc + out, 8) * 2.6,
      });
    }
  });

  if (!Number.isFinite(minX)) {
    return createEmptyMindMapGraph();
  }

  return {
    nodes,
    edges: renderedEdges,
    clusters,
    rawEdges: cleanRaw,
    boundsMinX: minX,
    boundsMinY: minY,
    boundsMaxX: maxX,
    boundsMaxY: maxY,
  };
}

export function filterMindMapGraph(
  graph: MindMapGraph,
  requiredLabels: Set<string>,
  linkedOnly: boolean
): MindMapGraph {
  if (requiredLabels.size === 0 && !linkedOnly) return graph;
  if (graph.nodes.length === 0) return createEmptyMindMapGraph();

  const baseNotes =
    requiredLabels.size === 0
      ? graph.nodes.map((n) => n.note)
      : graph.nodes.map((n) => n.note).filter((n) => matchesAllLabels(n.labels, requiredLabels));
  if (baseNotes.length === 0) return createEmptyMindMapGraph();

  const allowedIds = new Set(baseNotes.map((n) => n.id));
  const filteredEdges = graph.rawEdges.filter((e) => allowedIds.has(e.sourceId) && allowedIds.has(e.targetId));

  let finalNotes = baseNotes;
  if (linkedOnly) {
    const connected = new Set<string>();
    for (const e of filteredEdges) {
      connected.add(e.sourceId);
      connected.add(e.targetId);
    }
    finalNotes = baseNotes.filter((n) => connected.has(n.id));
  }
  if (finalNotes.length === 0) return createEmptyMindMapGraph();

  return computeMindMapLayout(finalNotes, filteredEdges, false);
}
