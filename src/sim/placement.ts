import {
  CATCHMENT_RADIUS,
  MIN_STATION_SPACING,
  RELOCATION_COST,
  UPGRADE_COSTS,
  getVariantById,
} from './catalog';
import type {
  CityDef,
  CityState,
  DistrictDef,
  PlacementEvaluation,
  TransitMode,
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
  let best: DistrictDef | null = null;
  let bestDist = Infinity;
  for (const d of cityDef.districts) {
    const d2 = dist(p, d.labelPos);
    if (d2 < bestDist) {
      bestDist = d2;
      best = d;
    }
  }
  return bestDist < 240 ? best : null;
}

export function closestPointOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return { x: a.x, y: a.y };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return { x: a.x + t * vx, y: a.y + t * vy };
}

export function clampToPlayBounds(cityDef: CityDef, p: Vec2): Vec2 {
  const b = cityDef.playBounds;
  return {
    x: Math.max(b.minX, Math.min(b.maxX, p.x)),
    y: Math.max(b.minY, Math.min(b.maxY, p.y)),
  };
}

export function snapToRoadNetwork(cityDef: CityDef, worldPos: Vec2): { pos: Vec2; snapDist: number } {
  const clamped = clampToPlayBounds(cityDef, worldPos);
  let bestPos: Vec2 = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
  let bestDist = Infinity;

  for (const road of cityDef.roads) {
    for (const pt of road.points) {
      if (
        pt.x < cityDef.playBounds.minX ||
        pt.x > cityDef.playBounds.maxX ||
        pt.y < cityDef.playBounds.minY ||
        pt.y > cityDef.playBounds.maxY
      ) {
        continue;
      }
      const d = dist(clamped, pt) - 12;
      if (d < bestDist && d < 66) {
        bestDist = d;
        bestPos = { x: pt.x, y: pt.y };
      }
    }
    for (let i = 0; i < road.points.length - 1; i++) {
      const proj = clampToPlayBounds(
        cityDef,
        closestPointOnSegment(clamped, road.points[i], road.points[i + 1])
      );
      const d = dist(clamped, proj);
      if (d < bestDist && d < 68) {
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

export function snapToShoreline(cityDef: CityDef, worldPos: Vec2): { pos: Vec2; snapDist: number } {
  const clamped = clampToPlayBounds(cityDef, worldPos);
  let bestPos: Vec2 = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
  let bestDist = Infinity;

  for (const poly of cityDef.landPolygons) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const proj = closestPointOnSegment(clamped, a, b);
      // Only consider coastline edges inside playable area
      if (
        proj.x < cityDef.playBounds.minX + 10 ||
        proj.x > cityDef.playBounds.maxX - 10 ||
        proj.y < cityDef.playBounds.minY + 10 ||
        proj.y > cityDef.playBounds.maxY - 10
      ) {
        continue;
      }
      const d = dist(clamped, proj);
      if (d < bestDist) {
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

  const adj = new Map<number, BridgeEdge[]>();
  for (const br of cityDef.bridges) {
    const pFrom = findLandPolygonIndex(cityDef, br.from);
    const pTo = findLandPolygonIndex(cityDef, br.to);
    const polyFrom = pFrom !== -1 ? pFrom : nearestLandPoly(cityDef, br.from);
    const polyTo = pTo !== -1 ? pTo : nearestLandPoly(cityDef, br.to);
    if (polyFrom === -1 || polyTo === -1 || polyFrom === polyTo) continue;

    const mid = { x: (br.from.x + br.to.x) * 0.5, y: (br.from.y + br.to.y) * 0.5 };
    if (!adj.has(polyFrom)) adj.set(polyFrom, []);
    if (!adj.has(polyTo)) adj.set(polyTo, []);
    adj.get(polyFrom)!.push({ toPoly: polyTo, entry: br.from, mid, exit: br.to });
    adj.get(polyTo)!.push({ toPoly: polyFrom, entry: br.to, mid, exit: br.from });
  }

  let bestPath: Vec2[] = [];
  let bestLen = Infinity;

  const dfs = (
    curPoly: number,
    curPos: Vec2,
    visited: Set<number>,
    waypoints: Vec2[],
    accLen: number
  ) => {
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
      const proj = closestPointOnSegment(p, poly[j], poly[(j + 1) % poly.length]);
      const d = dist(p, proj);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

function smoothCorner(prev: Vec2, corner: Vec2, next: Vec2, radius = 18): Vec2[] {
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

function buildCurvedWaterArc(a: Vec2, b: Vec2): Vec2[] {
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const offset = Math.min(28, len * 0.12);
  const ctrl = { x: mx - (dy / len) * offset, y: my + (dx / len) * offset };
  const out: Vec2[] = [];
  const steps = 8;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    out.push({
      x: inv * inv * a.x + 2 * inv * t * ctrl.x + t * t * b.x,
      y: inv * inv * a.y + 2 * inv * t * ctrl.y + t * t * b.y,
    });
  }
  return out;
}

export function buildCorridorPath(
  cityDef: CityDef,
  stops: Vec2[],
  mode: TransitMode = 'bus'
): { polyline: Vec2[]; segmentLengths: number[]; totalLength: number } {
  if (stops.length === 0) return { polyline: [], segmentLengths: [], totalLength: 0 };
  if (stops.length === 1) return { polyline: [{ ...stops[0] }], segmentLengths: [0], totalLength: 0 };

  let polyline: Vec2[] = [];

  if (mode === 'ferry') {
    polyline.push({ ...stops[0] });
    for (let i = 0; i < stops.length - 1; i++) {
      polyline.push(...buildCurvedWaterArc(stops[i], stops[i + 1]));
      polyline.push({ ...stops[i + 1] });
    }
  } else if (mode === 'metro') {
    // Crisp subterranean straight tunnels (ignores surface streets and bridges)
    polyline = stops.map((s) => ({ ...s }));
  } else {
    // Bus & Tram route cleanly across physical bridges
    const raw: Vec2[] = [stops[0]];
    for (let i = 0; i < stops.length - 1; i++) {
      const bridgePts = getBridgeWaypoints(cityDef, stops[i], stops[i + 1]);
      for (const wp of bridgePts) raw.push(wp);
      raw.push(stops[i + 1]);
    }
    const cleaned: Vec2[] = [raw[0]];
    for (let i = 1; i < raw.length; i++) {
      if (dist(cleaned[cleaned.length - 1], raw[i]) > 2) cleaned.push(raw[i]);
    }
    polyline.push(cleaned[0]);
    for (let i = 1; i < cleaned.length - 1; i++) {
      polyline.push(...smoothCorner(cleaned[i - 1], cleaned[i], cleaned[i + 1], 18));
    }
    if (cleaned.length > 1) polyline.push(cleaned[cleaned.length - 1]);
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
  return {
    pos: { ...last },
    angle: Math.atan2(last.y - prev.y, last.x - prev.x),
    segmentIndex: polyline.length - 2,
  };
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
    if (d < CATCHMENT_RADIUS * 1.4) {
      overlapCount += 1;
      const factor = 1 - d / (CATCHMENT_RADIUS * 1.4);
      overlapWeight += (s.isHub ? 0.42 : 0.68) * factor;
    }
  }
  return {
    effectiveDemandPerMin: Math.max(5, Math.round((baseDemandPerMin / overlapWeight) * 10) / 10),
    overlapCount,
  };
}

export function evaluateStationPlacement(
  cityDef: CityDef,
  cityState: CityState,
  worldX: number,
  worldY: number,
  preferredLineId?: string,
  ignoreStationId?: string
): PlacementEvaluation {
  const targetLine =
    cityState.lines.find((l) => l.id === preferredLineId) ?? cityState.lines[0];
  const mode = targetLine.mode;
  const variant = getVariantById(targetLine.variantId);
  const currentNonHubStops = targetLine.stopIds.filter((id) => {
    if (id === ignoreStationId) return false;
    return !cityState.stations.find((s) => s.id === id)?.isHub;
  });
  const stopCountAfter = currentNonHubStops.length + 1;
  const isRelocating = Boolean(ignoreStationId);
  const cost = isRelocating
    ? cityState.cash >= RELOCATION_COST
      ? RELOCATION_COST
      : 0
    : getStationPlacementCost(cityState);

  let snappedPos: Vec2;
  let onValidSurface = true;
  if (mode === 'ferry') {
    const sh = snapToShoreline(cityDef, { x: worldX, y: worldY });
    snappedPos = sh.pos;
    onValidSurface = sh.snapDist < 120;
  } else if (mode === 'metro') {
    const clamped = clampToPlayBounds(cityDef, { x: worldX, y: worldY });
    snappedPos = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
    onValidSurface = findLandPolygonIndex(cityDef, snappedPos) !== -1;
  } else {
    const sn = snapToRoadNetwork(cityDef, { x: worldX, y: worldY });
    snappedPos = sn.pos;
    onValidSurface = findLandPolygonIndex(cityDef, snappedPos) !== -1;
  }

  const district = findDistrictAt(cityDef, snappedPos);
  const baseDemandPerMin = Math.round(((district?.demandDensity ?? 1.05) * 14) * 10) / 10;
  const otherStations = cityState.stations.filter((s) => s.id !== ignoreStationId);
  const { effectiveDemandPerMin, overlapCount } = computeEffectiveDemand(
    snappedPos,
    baseDemandPerMin,
    otherStations.map((s) => ({ pos: s.pos, isHub: s.isHub }))
  );

  // Build preview corridor path
  const hub = cityState.stations.find((s) => s.isHub);
  const lineStops = targetLine.stopIds
    .filter((id) => id !== ignoreStationId)
    .map((id) => cityState.stations.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s && (mode === 'ferry' || !s.isHub)))
    .map((s) => ({ id: s.id, pos: s.pos }));
  lineStops.push({ id: '__preview__', pos: snappedPos });

  const orderedIds = orderStopsForRoute(
    mode === 'ferry' ? lineStops[0].pos : hub?.pos ?? cityDef.hubPos,
    lineStops
  );
  const stopPosMap = new Map(lineStops.map((s) => [s.id, s.pos]));
  const previewStops: Vec2[] =
    mode === 'ferry'
      ? orderedIds.map((id) => stopPosMap.get(id)!)
      : [hub?.pos ?? cityDef.hubPos, ...orderedIds.map((id) => stopPosMap.get(id)!)];
  const { polyline } = buildCorridorPath(cityDef, previewStops, mode);

  let valid = true;
  let reason: string | null = null;

  if (!onValidSurface) {
    valid = false;
    reason =
      mode === 'ferry'
        ? 'Snap dock to a harbor shoreline edge'
        : mode === 'metro'
          ? 'Select solid ground for metro portal'
          : 'Select land near a street corridor';
  } else if (!isRelocating && stopCountAfter > variant.maxStops) {
    valid = false;
    reason = `${variant.name} capped at ${variant.maxStops} stops`;
  } else if (otherStations.some((s) => dist(s.pos, snappedPos) < MIN_STATION_SPACING)) {
    valid = false;
    reason = 'Too close to an existing station';
  } else if (!isRelocating && cityState.cash < cost) {
    valid = false;
    reason = `Need $${cost.toLocaleString()} to build`;
  }

  return {
    valid,
    reason,
    snappedPos,
    districtId: district?.id ?? null,
    districtName: district?.name ?? (mode === 'ferry' ? 'Harbor Edge' : 'Open Water'),
    catchmentRadius: CATCHMENT_RADIUS,
    baseDemandPerMin,
    effectiveDemandPerMin,
    overlapCount,
    cost,
    targetLineId: targetLine.id,
    targetLineCode: targetLine.code,
    targetMode: mode,
    stopCountAfter,
    maxStops: variant.maxStops,
    previewPolyline: polyline,
    relocateStationId: ignoreStationId,
  };
}

export function generateStationName(districtName: string, index: number, mode: TransitMode = 'bus'): string {
  const suffixes =
    mode === 'ferry'
      ? ['Pier', 'Wharf', 'Landing', 'Jetty', 'Quay', 'Slip']
      : mode === 'metro'
        ? ['Underground', 'Concourse', 'Tunnel Gate', 'Terminal', 'Plaza', 'Central']
        : ['Plaza', 'Corner', 'Square', 'Commons', 'Terrace', 'Gate', 'Arcade', 'Cross'];
  const base = districtName.split(' ')[0];
  return `${base} ${suffixes[index % suffixes.length]}`;
}
