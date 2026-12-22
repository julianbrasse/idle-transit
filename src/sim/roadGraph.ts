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

function closestNode(graph: RoadGraph, p: Vec2): { id: number; dist: number } {
  let bestId = 0;
  let bestD = Infinity;
  for (let i = 0; i < graph.nodes.length; i++) {
    const d = Math.hypot(graph.nodes[i].x - p.x, graph.nodes[i].y - p.y);
    if (d < bestD) {
      bestD = d;
      bestId = i;
    }
  }
  return { id: bestId, dist: bestD };
}

function dijkstra(
  graph: RoadGraph,
  startId: number,
  endId: number
): { nodeIds: number[]; edgeKeys: string[] } | null {
  if (startId === endId) return { nodeIds: [startId], edgeKeys: [] };
  const n = graph.nodes.length;
  const dists = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const prevKey: string[] = new Array(n).fill('');
  const visited = new Uint8Array(n);
  dists[startId] = 0;

  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dists[i] < best) {
        best = dists[i];
        u = i;
      }
    }
    if (u === -1 || u === endId) break;
    visited[u] = 1;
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

  if (prev[endId] === -1) return null;
  const nodeIds: number[] = [];
  const edgeKeys: string[] = [];
  let cur = endId;
  while (cur !== -1) {
    nodeIds.push(cur);
    if (prev[cur] !== -1) edgeKeys.push(prevKey[cur]);
    cur = prev[cur];
  }
  nodeIds.reverse();
  edgeKeys.reverse();
  return { nodeIds, edgeKeys };
}

export function findRoadPath(
  cityDef: CityDef,
  startPos: Vec2,
  endPos: Vec2,
  viaWaypoint?: Vec2
): { points: Vec2[]; edgeKeys: string[] } {
  const graph = getCityRoadGraph(cityDef);
  if (graph.nodes.length === 0) {
    return { points: [{ ...startPos }, { ...endPos }], edgeKeys: [] };
  }

  const runLeg = (a: Vec2, b: Vec2): { points: Vec2[]; edgeKeys: string[] } => {
    const nA = closestNode(graph, a);
    const nB = closestNode(graph, b);
    const res = dijkstra(graph, nA.id, nB.id);
    if (!res) {
      return { points: [{ ...a }, { ...b }], edgeKeys: [] };
    }
    const pts: Vec2[] = [];
    if (ptDist(a, graph.nodes[res.nodeIds[0]]) > 4) pts.push({ ...a });
    for (const nid of res.nodeIds) {
      pts.push({ x: graph.nodes[nid].x, y: graph.nodes[nid].y });
    }
    if (ptDist(b, graph.nodes[res.nodeIds[res.nodeIds.length - 1]]) > 4) pts.push({ ...b });
    return { points: pts, edgeKeys: res.edgeKeys };
  };

  if (!viaWaypoint) {
    return runLeg(startPos, endPos);
  }

  const viaNode = closestNode(graph, viaWaypoint);
  // If user dragged handle near a road, snap route neatly along that alternate road!
  // If dragged far into open space/park, honor the exact custom bend point.
  const viaTarget = viaNode.dist < 110 ? { x: graph.nodes[viaNode.id].x, y: graph.nodes[viaNode.id].y } : viaWaypoint;
  const leg1 = runLeg(startPos, viaTarget);
  const leg2 = runLeg(viaTarget, endPos);
  const mergedPoints = [...leg1.points];
  for (let i = 1; i < leg2.points.length; i++) mergedPoints.push(leg2.points[i]);
  return {
    points: mergedPoints,
    edgeKeys: [...leg1.edgeKeys, ...leg2.edgeKeys],
  };
}
