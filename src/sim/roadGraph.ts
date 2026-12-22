import type { CityDef, CityId, Vec2 } from './types';

interface GraphNode {
  id: number;
  x: number;
  y: number;
}

interface GraphEdge {
  to: number;
  weight: number;
  edgeKey: string;
  isBridge: boolean;
}

export interface RoadGraph {
  nodes: GraphNode[];
  adj: GraphEdge[][];
  rawEdges: Array<{ a: number; b: number; edgeKey: string; isBridge: boolean }>;
}

const graphCache = new Map<CityId, RoadGraph>();

function ptDist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function segmentIntersection(
  a: Vec2,
  b: Vec2,
  c: Vec2,
  d: Vec2
): { t1: number; t2: number; pt: Vec2 } | null {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;

  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const t1 = (qpx * sY - qpy * sX) / denom;
  const t2 = (qpx * rY - qpy * rX) / denom;
  if (t1 >= -0.002 && t1 <= 1.002 && t2 >= -0.002 && t2 <= 1.002) {
    return {
      t1: Math.max(0, Math.min(1, t1)),
      t2: Math.max(0, Math.min(1, t2)),
      pt: { x: a.x + t1 * rX, y: a.y + t1 * rY },
    };
  }
  return null;
}

function edgeKeyFor(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function getCityRoadGraph(cityDef: CityDef): RoadGraph {
  const cached = graphCache.get(cityDef.id);
  if (cached) return cached;

  // Gather raw line segments from roads & bridges
  interface RawSeg {
    a: Vec2;
    b: Vec2;
    isBridge: boolean;
    splits: number[];
  }
  const segs: RawSeg[] = [];
  for (const r of cityDef.roads) {
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      if (ptDist(a, b) > 1) segs.push({ a, b, isBridge: false, splits: [0, 1] });
    }
  }
  for (const br of cityDef.bridges) {
    if (ptDist(br.from, br.to) > 1) {
      const mid = { x: (br.from.x + br.to.x) * 0.5, y: (br.from.y + br.to.y) * 0.5 };
      segs.push({ a: br.from, b: mid, isBridge: true, splits: [0, 1] });
      segs.push({ a: mid, b: br.to, isBridge: true, splits: [0, 1] });
    }
  }

  // Split segments at every crossing intersection
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const hit = segmentIntersection(segs[i].a, segs[i].b, segs[j].a, segs[j].b);
      if (hit) {
        if (hit.t1 > 0.005 && hit.t1 < 0.995) segs[i].splits.push(hit.t1);
        if (hit.t2 > 0.005 && hit.t2 < 0.995) segs[j].splits.push(hit.t2);
      }
    }
  }

  // Build deduplicated nodes (merging within 12px so bridge endpoints lock cleanly onto avenues)
  const nodes: GraphNode[] = [];
  const getOrAddNode = (p: Vec2): number => {
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - p.x, nodes[i].y - p.y) <= 12) return i;
    }
    const id = nodes.length;
    nodes.push({ id, x: Math.round(p.x), y: Math.round(p.y) });
    return id;
  };

  const seenKeys = new Set<string>();
  const rawEdges: RoadGraph['rawEdges'] = [];

  for (const s of segs) {
    s.splits.sort((u, v) => u - v);
    const uniqueTs: number[] = [s.splits[0]];
    for (let i = 1; i < s.splits.length; i++) {
      if (s.splits[i] - uniqueTs[uniqueTs.length - 1] > 0.006) {
        uniqueTs.push(s.splits[i]);
      }
    }
    for (let i = 0; i < uniqueTs.length - 1; i++) {
      const t0 = uniqueTs[i];
      const t1 = uniqueTs[i + 1];
      const p0 = { x: s.a.x + (s.b.x - s.a.x) * t0, y: s.a.y + (s.b.y - s.a.y) * t0 };
      const p1 = { x: s.a.x + (s.b.x - s.a.x) * t1, y: s.a.y + (s.b.y - s.a.y) * t1 };
      const nA = getOrAddNode(p0);
      const nB = getOrAddNode(p1);
      if (nA === nB) continue;
      const key = edgeKeyFor(nA, nB);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      rawEdges.push({ a: nA, b: nB, edgeKey: key, isBridge: s.isBridge });
    }
  }

  const adj: GraphEdge[][] = nodes.map(() => []);
  for (const e of rawEdges) {
    const w = Math.hypot(nodes[e.a].x - nodes[e.b].x, nodes[e.a].y - nodes[e.b].y);
    adj[e.a].push({ to: e.b, weight: w, edgeKey: e.edgeKey, isBridge: e.isBridge });
    adj[e.b].push({ to: e.a, weight: w, edgeKey: e.edgeKey, isBridge: e.isBridge });
  }

  const graph: RoadGraph = { nodes, adj, rawEdges };
  graphCache.set(cityDef.id, graph);
  return graph;
}

interface ProjectedPoint {
  edgeIdx: number;
  a: number;
  b: number;
  t: number;
  proj: Vec2;
  dist: number;
  edgeKey: string;
}

function closestSegmentPoint(graph: RoadGraph, p: Vec2): ProjectedPoint {
  let best: ProjectedPoint = {
    edgeIdx: -1,
    a: 0,
    b: 0,
    t: 0,
    proj: { x: graph.nodes[0].x, y: graph.nodes[0].y },
    dist: Infinity,
    edgeKey: '',
  };

  for (let i = 0; i < graph.rawEdges.length; i++) {
    const e = graph.rawEdges[i];
    const na = graph.nodes[e.a];
    const nb = graph.nodes[e.b];
    const dx = nb.x - na.x;
    const dy = nb.y - na.y;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq < 1e-4 ? 0 : Math.max(0, Math.min(1, ((p.x - na.x) * dx + (p.y - na.y) * dy) / lenSq));
    const px = na.x + dx * t;
    const py = na.y + dy * t;
    const d = Math.hypot(p.x - px, p.y - py);
    if (d < best.dist) {
      best = {
        edgeIdx: i,
        a: e.a,
        b: e.b,
        t,
        proj: { x: Math.round(px), y: Math.round(py) },
        dist: d,
        edgeKey: e.edgeKey,
      };
    }
  }
  return best;
}

function dijkstraMulti(
  graph: RoadGraph,
  startEdge: ProjectedPoint,
  endEdge: ProjectedPoint
): { points: Vec2[]; edgeKeys: string[] } | null {
  // Fast path: both points sit on the exact same road segment — go straight with zero U-turn!
  if (startEdge.edgeIdx !== -1 && startEdge.edgeIdx === endEdge.edgeIdx) {
    return {
      points: [startEdge.proj, endEdge.proj],
      edgeKeys: [startEdge.edgeKey],
    };
  }

  const n = graph.nodes.length;
  const dists = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const prevKey: string[] = new Array(n).fill('');
  const visited = new Uint8Array(n);

  const seedStart = (nodeId: number) => {
    const node = graph.nodes[nodeId];
    const d = Math.hypot(node.x - startEdge.proj.x, node.y - startEdge.proj.y);
    if (d < dists[nodeId]) {
      dists[nodeId] = d;
      prev[nodeId] = -1;
      prevKey[nodeId] = startEdge.edgeKey;
    }
  };
  seedStart(startEdge.a);
  if (startEdge.b !== startEdge.a) seedStart(startEdge.b);

  const targets = new Set<number>([endEdge.a, endEdge.b]);
  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dists[i] < best) {
        best = dists[i];
        u = i;
      }
    }
    if (u === -1) break;
    visited[u] = 1;
    // Early exit once all endpoints of endEdge are settled
    if (targets.has(u)) {
      targets.delete(u);
      if (targets.size === 0) break;
    }
    for (const e of graph.adj[u]) {
      if (visited[e.to]) continue;
      const alt = dists[u] + e.weight;
      if (alt < dists[e.to]) {
        dists[e.to] = alt;
        prev[e.to] = u;
        prevKey[e.to] = e.edgeKey;
      }
    }
  }

  const dToA =
    dists[endEdge.a] +
    Math.hypot(graph.nodes[endEdge.a].x - endEdge.proj.x, graph.nodes[endEdge.a].y - endEdge.proj.y);
  const dToB =
    dists[endEdge.b] +
    Math.hypot(graph.nodes[endEdge.b].x - endEdge.proj.x, graph.nodes[endEdge.b].y - endEdge.proj.y);
  const chosenEnd = dToA <= dToB ? endEdge.a : endEdge.b;
  if (!Number.isFinite(dists[chosenEnd])) return null;

  const nodeIds: number[] = [];
  const edgeKeys: string[] = [startEdge.edgeKey];
  let cur = chosenEnd;
  while (cur !== -1) {
    nodeIds.push(cur);
    if (prev[cur] !== -1) edgeKeys.push(prevKey[cur]);
    cur = prev[cur];
  }
  nodeIds.reverse();
  edgeKeys.reverse();
  if (endEdge.edgeKey) edgeKeys.push(endEdge.edgeKey);

  const points: Vec2[] = [startEdge.proj];
  for (const nid of nodeIds) {
    const pt = { x: graph.nodes[nid].x, y: graph.nodes[nid].y };
    if (ptDist(points[points.length - 1], pt) > 3) points.push(pt);
  }
  if (ptDist(points[points.length - 1], endEdge.proj) > 3) points.push(endEdge.proj);
  return { points, edgeKeys };
}

export function findRoadPath(
  cityDef: CityDef,
  startPos: Vec2,
  endPos: Vec2,
  viaWaypoint?: Vec2
): { points: Vec2[]; edgeKeys: string[] } {
  const graph = getCityRoadGraph(cityDef);
  if (graph.nodes.length === 0 || graph.rawEdges.length === 0) {
    return { points: [{ ...startPos }, { ...endPos }], edgeKeys: [] };
  }

  const runLeg = (a: Vec2, b: Vec2): { points: Vec2[]; edgeKeys: string[] } => {
    const projA = closestSegmentPoint(graph, a);
    const projB = closestSegmentPoint(graph, b);
    const res = dijkstraMulti(graph, projA, projB);
    if (!res) {
      return { points: [{ ...a }, { ...b }], edgeKeys: [] };
    }
    const pts: Vec2[] = [];
    if (ptDist(a, res.points[0]) > 3) pts.push({ ...a });
    for (const p of res.points) {
      if (pts.length === 0 || ptDist(pts[pts.length - 1], p) > 2) pts.push({ ...p });
    }
    if (ptDist(pts[pts.length - 1], b) > 3) pts.push({ ...b });
    return { points: pts, edgeKeys: Array.from(new Set(res.edgeKeys.filter(Boolean))) };
  };

  if (!viaWaypoint) {
    return runLeg(startPos, endPos);
  }

  const viaProj = closestSegmentPoint(graph, viaWaypoint);
  // If user dragged handle near a road segment, snap cleanly onto that exact point on the road!
  // If dragged far into open space/park, honor the exact custom bend point.
  const viaTarget = viaProj.dist < 110 ? viaProj.proj : viaWaypoint;
  const leg1 = runLeg(startPos, viaTarget);
  const leg2 = runLeg(viaTarget, endPos);
  const mergedPoints = [...leg1.points];
  for (let i = 1; i < leg2.points.length; i++) mergedPoints.push(leg2.points[i]);
  return {
    points: mergedPoints,
    edgeKeys: [...leg1.edgeKeys, ...leg2.edgeKeys],
  };
}
