import {
  CATCHMENT_RADIUS,
  MIN_STATION_SPACING,
  UPGRADE_COSTS,
  getVariantById,
} from './catalog';
import type {
  CityDef,
  CityState,
  DistrictDef,
  PlacementEvaluation,
  Vec2,
} from './types';

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pointInPolygon(p: Vec2, polygon: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findLandPolygonIndex(cityDef: CityDef, p: Vec2): number {
  for (let i = 0; i < cityDef.landPolygons.length; i++) {
    if (pointInPolygon(p, cityDef.landPolygons[i])) return i;
  }
  return -1;
}

export function findDistrictAt(cityDef: CityDef, p: Vec2): DistrictDef | null {
  for (const d of cityDef.districts) {
    if (pointInPolygon(p, d.polygon)) return d;
  }
  // Fallback to closest district center if near coast edge
  let best: DistrictDef | null = null;
  let bestDist = Infinity;
  for (const d of cityDef.districts) {
    const d2 = dist(p, d.labelPos);
    if (d2 < bestDist) {
      bestDist = d2;
      best = d;
    }
  }
  return bestDist < 190 ? best : null;
}

export function closestPointOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return { x: a.x, y: a.y };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return { x: a.x + t * vx, y: a.y + t * vy };
}

export function snapToRoadNetwork(cityDef: CityDef, worldPos: Vec2): { pos: Vec2; snapDist: number } {
  let bestPos: Vec2 = {
    x: Math.max(24, Math.min(cityDef.worldWidth - 24, worldPos.x)),
    y: Math.max(24, Math.min(cityDef.worldHeight - 24, worldPos.y)),
  };
  let bestDist = Infinity;

  for (const road of cityDef.roads) {
    // Magnetic bonus toward vertices (intersections)
    for (const pt of road.points) {
      const d = dist(worldPos, pt) - 10;
      if (d < bestDist && d < 54) {
        bestDist = d;
        bestPos = { x: pt.x, y: pt.y };
      }
    }
    for (let i = 0; i < road.points.length - 1; i++) {
      const proj = closestPointOnSegment(worldPos, road.points[i], road.points[i + 1]);
      const d = dist(worldPos, proj);
      if (d < bestDist && d < 58) {
        bestDist = d;
        bestPos = proj;
      }
    }
  }

  return {
    pos: { x: Math.round(bestPos.x), y: Math.round(bestPos.y) },
    snapDist: bestDist,
  };
}

export function getStationPlacementCost(cityState: CityState): number {
  const placed = cityState.stationsPlacedCount;
  return Math.round(UPGRADE_COSTS.stationBase * Math.pow(UPGRADE_COSTS.stationScale, placed));
}

export function orderStopsForRoute(hubPos: Vec2, stops: Array<{ id: string; pos: Vec2 }>): string[] {
  if (stops.length <= 1) return stops.map((s) => s.id);
  const remaining = [...stops];
  const ordered: typeof stops = [];
  let cursor = hubPos;
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = dist(cursor, remaining[i].pos);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    ordered.push(picked);
    cursor = picked.pos;
  }
  return ordered.map((s) => s.id);
}

interface BridgeEdge {
  toPoly: number;
  entry: Vec2;
  mid: Vec2;
  exit: Vec2;
}

function getBridgeWaypoints(cityDef: CityDef, a: Vec2, b: Vec2): Vec2[] {
  const polyA = findLandPolygonIndex(cityDef, a);
  const polyB = findLandPolygonIndex(cityDef, b);
  if (polyA === -1 || polyB === -1 || polyA === polyB) {
    return [];
  }

  // Build adjacency graph of land polygons via bridges
  const adj = new Map<number, BridgeEdge[]>();
  for (const br of cityDef.bridges) {
    const pFrom = findLandPolygonIndex(cityDef, br.from);
    const pTo = findLandPolygonIndex(cityDef, br.to);
    // Bridges end slightly off or on the shoreline edge; find closest land poly if on boundary
    const polyFrom = pFrom !== -1 ? pFrom : nearestLandPoly(cityDef, br.from);
    const polyTo = pTo !== -1 ? pTo : nearestLandPoly(cityDef, br.to);
    if (polyFrom === -1 || polyTo === -1 || polyFrom === polyTo) continue;

    const mid = { x: (br.from.x + br.to.x) * 0.5, y: (br.from.y + br.to.y) * 0.5 };
    if (!adj.has(polyFrom)) adj.set(polyFrom, []);
    if (!adj.has(polyTo)) adj.set(polyTo, []);
    adj.get(polyFrom)!.push({ toPoly: polyTo, entry: br.from, mid, exit: br.to });
    adj.get(polyTo)!.push({ toPoly: polyFrom, entry: br.to, mid, exit: br.from });
  }

  // Shortest-path search over polygon graph (tiny graph: 3 polygons)
  let bestPath: Vec2[] = [];
  let bestLen = Infinity;

  const dfs = (curPoly: number, curPos: Vec2, visited: Set<number>, waypoints: Vec2[], accLen: number) => {
    if (curPoly === polyB) {
      const total = accLen + dist(curPos, b);
      if (total < bestLen) {
        bestLen = total;
        bestPath = waypoints;
      }
      return;
    }
    const edges = adj.get(curPoly) ?? [];
    for (const e of edges) {
      if (visited.has(e.toPoly)) continue;
      visited.add(e.toPoly);
      dfs(
        e.toPoly,
        e.exit,
        visited,
        [...waypoints, e.entry, e.mid, e.exit],
        accLen + dist(curPos, e.entry) + dist(e.entry, e.exit)
      );
      visited.delete(e.toPoly);
    }
  };

  dfs(polyA, a, new Set([polyA]), [], 0);
  return bestPath;
}

function nearestLandPoly(cityDef: CityDef, p: Vec2): number {
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < cityDef.landPolygons.length; i++) {
    const poly = cityDef.landPolygons[i];
    for (let j = 0; j < poly.length; j++) {
      const a = poly[j];
      const b = poly[(j + 1) % poly.length];
      const proj = closestPointOnSegment(p, a, b);
      const d = dist(p, proj);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

function smoothCorner(prev: Vec2, corner: Vec2, next: Vec2, radius = 16): Vec2[] {
  const d1 = dist(prev, corner);
  const d2 = dist(corner, next);
  if (d1 < 6 || d2 < 6) return [corner];
  const r = Math.min(radius, d1 * 0.25, d2 * 0.25);
  const p1 = {
    x: corner.x + ((prev.x - corner.x) / d1) * r,
    y: corner.y + ((prev.y - corner.y) / d1) * r,
  };
  const p2 = {
    x: corner.x + ((next.x - corner.x) / d2) * r,
    y: corner.y + ((next.y - corner.y) / d2) * r,
  };
  const out: Vec2[] = [];
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    out.push({
      x: inv * inv * p1.x + 2 * inv * t * corner.x + t * t * p2.x,
      y: inv * inv * p1.y + 2 * inv * t * corner.y + t * t * p2.y,
    });
  }
  return out;
}

export function buildCorridorPath(
  cityDef: CityDef,
  stops: Vec2[]
): { polyline: Vec2[]; segmentLengths: number[]; totalLength: number } {
  if (stops.length === 0) return { polyline: [], segmentLengths: [], totalLength: 0 };
  if (stops.length === 1) return { polyline: [{ ...stops[0] }], segmentLengths: [0], totalLength: 0 };

  // Raw route with bridge waypoints inserted for water crossings
  const raw: Array<{ pos: Vec2; pinned: boolean }> = [{ pos: stops[0], pinned: true }];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const bridgePts = getBridgeWaypoints(cityDef, a, b);
    for (const wp of bridgePts) {
      raw.push({ pos: wp, pinned: true });
    }
    raw.push({ pos: b, pinned: true });
  }

  // Deduplicate ultra-close points
  const cleaned: Array<{ pos: Vec2; pinned: boolean }> = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    if (dist(cleaned[cleaned.length - 1].pos, raw[i].pos) > 2) {
      cleaned.push(raw[i]);
    }
  }

  // Subtle quadratic corner rounding
  const polyline: Vec2[] = [cleaned[0].pos];
  for (let i = 1; i < cleaned.length - 1; i++) {
    const rounded = smoothCorner(cleaned[i - 1].pos, cleaned[i].pos, cleaned[i + 1].pos, 18);
    polyline.push(...rounded);
  }
  if (cleaned.length > 1) {
    polyline.push(cleaned[cleaned.length - 1].pos);
  }

  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const len = dist(polyline[i], polyline[i + 1]);
    segmentLengths.push(len);
    totalLength += len;
  }

  return { polyline, segmentLengths, totalLength: Math.max(1, totalLength) };
}

export function samplePolyline(
  polyline: Vec2[],
  segmentLengths: number[],
  totalLength: number,
  progress: number
): { pos: Vec2; angle: number; segmentIndex: number } {
  if (polyline.length === 0) return { pos: { x: 0, y: 0 }, angle: 0, segmentIndex: 0 };
  if (polyline.length === 1 || totalLength <= 0.001) {
    return { pos: { ...polyline[0] }, angle: 0, segmentIndex: 0 };
  }
  const clamped = Math.max(0, Math.min(1, progress));
  let target = clamped * totalLength;
  for (let i = 0; i < segmentLengths.length; i++) {
    const len = segmentLengths[i];
    if (target <= len || i === segmentLengths.length - 1) {
      const t = len > 0.001 ? Math.max(0, Math.min(1, target / len)) : 0;
      const a = polyline[i];
      const b = polyline[i + 1];
      return {
        pos: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        segmentIndex: i,
      };
    }
    target -= len;
  }
  const last = polyline[polyline.length - 1];
  const prev = polyline[polyline.length - 2];
  return { pos: { ...last }, angle: Math.atan2(last.y - prev.y, last.x - prev.x), segmentIndex: polyline.length - 2 };
}

export function computeEffectiveDemand(
  pos: Vec2,
  baseDemandPerMin: number,
  otherStations: Array<{ pos: Vec2; isHub: boolean }>
): { effectiveDemandPerMin: number; overlapCount: number } {
  let overlapWeight = 1;
  let overlapCount = 0;
  for (const s of otherStations) {
    const d = dist(pos, s.pos);
    if (d < CATCHMENT_RADIUS * 1.45) {
      overlapCount += 1;
      const factor = 1 - d / (CATCHMENT_RADIUS * 1.45);
      overlapWeight += (s.isHub ? 0.45 : 0.72) * factor;
    }
  }
  return {
    effectiveDemandPerMin: Math.max(4, Math.round((baseDemandPerMin / overlapWeight) * 10) / 10),
    overlapCount,
  };
}

export function evaluateStationPlacement(
  cityDef: CityDef,
  cityState: CityState,
  worldX: number,
  worldY: number,
  preferredLineId?: string
): PlacementEvaluation {
  const targetLine =
    cityState.lines.find((l) => l.id === preferredLineId) ?? cityState.lines[0];
  const variant = getVariantById(targetLine.variantId);
  const currentNonHubStops = targetLine.stopIds.filter(
    (id) => !cityState.stations.find((s) => s.id === id)?.isHub
  );
  const stopCountAfter = currentNonHubStops.length + 1;
  const cost = getStationPlacementCost(cityState);

  const snapped = snapToRoadNetwork(cityDef, { x: worldX, y: worldY });
  const polyIdx = findLandPolygonIndex(cityDef, snapped.pos);
  const district = findDistrictAt(cityDef, snapped.pos);

  const baseDemandPerMin = Math.round(((district?.demandDensity ?? 1.0) * 14) * 10) / 10;
  const { effectiveDemandPerMin, overlapCount } = computeEffectiveDemand(
    snapped.pos,
    baseDemandPerMin,
    cityState.stations.map((s) => ({ pos: s.pos, isHub: s.isHub }))
  );

  // Build preview corridor path
  const hub = cityState.stations.find((s) => s.isHub);
  const lineStops = targetLine.stopIds
    .map((id) => cityState.stations.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s && !s.isHub))
    .map((s) => ({ id: s.id, pos: s.pos }));
  lineStops.push({ id: '__preview__', pos: snapped.pos });
  const orderedIds = orderStopsForRoute(hub?.pos ?? cityDef.hubPos, lineStops);
  const stopPosMap = new Map(lineStops.map((s) => [s.id, s.pos]));
  const previewStops: Vec2[] = [
    hub?.pos ?? cityDef.hubPos,
    ...orderedIds.map((id) => stopPosMap.get(id)!),
  ];
  const { polyline } = buildCorridorPath(cityDef, previewStops);

  let valid = true;
  let reason: string | null = null;

  if (polyIdx === -1) {
    valid = false;
    reason = 'Select land near a street corridor';
  } else if (stopCountAfter > variant.maxStops) {
    valid = false;
    reason = `${variant.name} capped at ${variant.maxStops} stops`;
  } else if (cityState.stations.some((s) => dist(s.pos, snapped.pos) < MIN_STATION_SPACING)) {
    valid = false;
    reason = 'Too close to an existing station';
  } else if (cityState.cash < cost) {
    valid = false;
    reason = `Need $${cost.toLocaleString()} to build`;
  }

  return {
    valid,
    reason,
    snappedPos: snapped.pos,
    districtId: district?.id ?? null,
    districtName: district?.name ?? 'Open Water',
    catchmentRadius: CATCHMENT_RADIUS,
    baseDemandPerMin,
    effectiveDemandPerMin,
    overlapCount,
    cost,
    targetLineId: targetLine.id,
    targetLineCode: targetLine.code,
    stopCountAfter,
    maxStops: variant.maxStops,
    previewPolyline: polyline,
  };
}

export function generateStationName(districtName: string, index: number): string {
  const suffixes = ['Plaza', 'Corner', 'Square', 'Commons', 'Terrace', 'Gate', 'Arcade', 'Cross'];
  const base = districtName.split(' ')[0];
  return `${base} ${suffixes[index % suffixes.length]}`;
}
