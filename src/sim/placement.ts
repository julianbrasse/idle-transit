import {
  CATCHMENT_RADIUS,
  MIN_STATION_SPACING,
  MODE_INFRA_COST_PER_100PX,
  RELOCATION_COST,
  SHARED_CORRIDOR_DISCOUNT,
  UPGRADE_COSTS,
  getVariantById,
  roundNiceCost,
} from './catalog';
import { findRoadPath } from './roadGraph';
import type {
  CityDef,
  CityState,
  DistrictDef,
  PlacementEvaluation,
  RiverDef,
  TransitLineState,
  TransitMode,
  Vec2,
} from './types';

export const LANE_SPACING_PX = 11;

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

export function isPointInRiver(cityDef: CityDef, p: Vec2, pad = 0): boolean {
  if (!cityDef.rivers || cityDef.rivers.length === 0) return false;
  for (const r of cityDef.rivers) {
    const halfW = r.width * 0.5 + pad;
    for (let i = 0; i < r.points.length - 1; i++) {
      const proj = closestPointOnSegment(p, r.points[i], r.points[i + 1]);
      if (dist(p, proj) <= halfW) return true;
    }
  }
  return false;
}

export function isPointInLake(cityDef: CityDef, p: Vec2, pad = 0): boolean {
  if (!cityDef.lakes || cityDef.lakes.length === 0) return false;
  for (const lake of cityDef.lakes) {
    if (lake.length < 3) continue;
    if (pointInPolygon(p, lake)) return true;
    if (pad > 0) {
      if (
        pointInPolygon({ x: p.x + pad, y: p.y }, lake) ||
        pointInPolygon({ x: p.x - pad, y: p.y }, lake) ||
        pointInPolygon({ x: p.x, y: p.y + pad }, lake) ||
        pointInPolygon({ x: p.x, y: p.y - pad }, lake)
      ) {
        return true;
      }
    }
  }
  return false;
}

export function findLandPolygonIndex(cityDef: CityDef, p: Vec2): number {
  if (isPointInLake(cityDef, p) || isPointInRiver(cityDef, p)) return -1;
  if (cityDef.terrainMode === 'landlocked') {
    if (p.x < 0 || p.x > cityDef.worldWidth || p.y < 0 || p.y > cityDef.worldHeight) {
      return -1;
    }
    return 0;
  }
  for (let i = 0; i < cityDef.landPolygons.length; i++) {
    if (pointInPolygon(p, cityDef.landPolygons[i])) return i;
  }
  return -1;
}

const ROAD_HALF_WIDTH: Record<CityDef['roads'][number]['tier'], number> = {
  highway: 14,
  arterial: 10,
  avenue: 8,
  local: 6,
};

export function isPointOnRoad(cityDef: CityDef, p: Vec2, pad = 30): boolean {
  for (const road of cityDef.roads) {
    const clearance = (ROAD_HALF_WIDTH[road.tier] ?? 8) + pad;
    for (let i = 0; i < road.points.length - 1; i++) {
      const proj = closestPointOnSegment(p, road.points[i], road.points[i + 1]);
      if (dist(p, proj) < clearance) return true;
    }
  }
  for (const br of cityDef.bridges) {
    const proj = closestPointOnSegment(p, br.from, br.to);
    if (dist(p, proj) < 16 + pad) return true;
  }
  const gw = cityDef.gateway;
  if (
    gw.edgeCorridor &&
    gw.edgeCorridor.length >= 2 &&
    (gw.kind === 'euro-rail' || gw.kind === 'highway-bridge')
  ) {
    for (let i = 0; i < gw.edgeCorridor.length - 1; i++) {
      const proj = closestPointOnSegment(p, gw.edgeCorridor[i], gw.edgeCorridor[i + 1]);
      if (dist(p, proj) < 14 + pad) return true;
    }
  }
  return false;
}

export function canPlaceDepotAt(
  cityDef: CityDef,
  city: CityState,
  pos: Vec2,
  ignoreDepotId?: string
): { ok: boolean; reason?: string; districtId?: string } {
  if (findLandPolygonIndex(cityDef, pos) === -1) {
    return { ok: false, reason: 'Depots must be built on solid land' };
  }
  if (isPointOnRoad(cityDef, pos, 30)) {
    return { ok: false, reason: 'Depots cannot be built on roads — place on open land beside a street' };
  }
  const distDef = findDistrictAt(cityDef, pos);
  if (!distDef || !city.unlockedDistrictIds.includes(distDef.id)) {
    return {
      ok: false,
      reason: distDef ? `Unlock ${distDef.name} first` : 'Place depot inside an unlocked district',
    };
  }
  if (city.stations.some((s) => dist(s.pos, pos) < 88)) {
    return { ok: false, reason: 'Too close to an existing station or depot' };
  }
  if ((city.depots ?? []).some((d) => d.id !== ignoreDepotId && dist(d.pos, pos) < 95)) {
    return { ok: false, reason: 'Too close to an existing station or depot' };
  }
  return { ok: true, districtId: distDef.id };
}

export function findOffRoadDepotSpot(
  cityDef: CityDef,
  nearPos: Vec2,
  stations: Array<{ pos: Vec2 }>,
  depots: Array<{ pos: Vec2 }>,
  preferredDistrictId?: string
): Vec2 {
  const radii = [95, 115, 140, 170, 205, 245, 290, 340, 400, 470];
  const angles = 24;

  const isClear = (p: Vec2, roadPad: number, avoidParks: boolean, requirePreferred: boolean): boolean => {
    if (
      p.x < cityDef.playBounds.minX ||
      p.x > cityDef.playBounds.maxX ||
      p.y < cityDef.playBounds.minY ||
      p.y > cityDef.playBounds.maxY
    ) {
      return false;
    }
    if (findLandPolygonIndex(cityDef, p) === -1) return false;
    if (isPointOnRoad(cityDef, p, roadPad)) return false;
    if (avoidParks && cityDef.parks.some((pk) => pointInPolygon(p, pk.polygon))) return false;
    if (requirePreferred && preferredDistrictId) {
      const d = findDistrictAt(cityDef, p);
      if (!d || d.id !== preferredDistrictId) return false;
    }
    if (dist(p, cityDef.gateway.pos) < 95) return false;
    if (stations.some((s) => dist(s.pos, p) < 90)) return false;
    if (depots.some((d) => dist(d.pos, p) < 95)) return false;
    return true;
  };

  const passes: Array<{ roadPad: number; avoidParks: boolean; requirePreferred: boolean }> = [
    { roadPad: 30, avoidParks: true, requirePreferred: true },
    { roadPad: 30, avoidParks: false, requirePreferred: true },
    { roadPad: 30, avoidParks: false, requirePreferred: false },
    { roadPad: 24, avoidParks: false, requirePreferred: false },
  ];

  for (const pass of passes) {
    for (const r of radii) {
      for (let i = 0; i < angles; i++) {
        const a = (i / angles) * Math.PI * 2 + Math.PI * 0.25;
        const cand: Vec2 = {
          x: Math.round(nearPos.x + Math.cos(a) * r),
          y: Math.round(nearPos.y + Math.sin(a) * r),
        };
        if (isClear(cand, pass.roadPad, pass.avoidParks, pass.requirePreferred)) {
          return cand;
        }
      }
    }
  }

  return { x: Math.round(nearPos.x + 110), y: Math.round(nearPos.y + 70) };
}

export function snapDepotBesideRoad(
  cityDef: CityDef,
  rawPos: Vec2,
  mode: TransitMode,
  maxRoadSnapDist = 120
): { pos: Vec2; drivewayPos?: Vec2; snapped: boolean } {
  if (mode === 'ferry') {
    const shore = snapToShoreline(cityDef, rawPos);
    return { pos: shore.pos, drivewayPos: undefined, snapped: shore.snapDist <= 180 };
  }
  const clamped = clampToPlayBounds(cityDef, rawPos);
  let bestRoadPt: Vec2 | null = null;
  let bestNormal: Vec2 | null = null;
  let bestHalfW = 10;
  let bestDist = Infinity;

  for (const road of cityDef.roads) {
    const hw = ROAD_HALF_WIDTH[road.tier] ?? 8;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const segLen = dist(a, b);
      if (segLen < 1) continue;
      const proj = closestPointOnSegment(clamped, a, b);
      const d = dist(clamped, proj);
      if (d < bestDist && d <= maxRoadSnapDist) {
        const dx = clamped.x - proj.x;
        const dy = clamped.y - proj.y;
        const mag = Math.hypot(dx, dy);
        let nx = -(b.y - a.y) / segLen;
        let ny = (b.x - a.x) / segLen;
        if (mag > 1) {
          if (dx * nx + dy * ny < 0) {
            nx = -nx;
            ny = -ny;
          }
        }
        bestDist = d;
        bestRoadPt = proj;
        bestNormal = { x: nx, y: ny };
        bestHalfW = hw;
      }
    }
  }

  if (!bestRoadPt || !bestNormal) {
    return { pos: { x: Math.round(clamped.x), y: Math.round(clamped.y) }, snapped: false };
  }

  const offset = bestHalfW + 38;
  const cand: Vec2 = {
    x: Math.round(bestRoadPt.x + bestNormal.x * offset),
    y: Math.round(bestRoadPt.y + bestNormal.y * offset),
  };
  if (findLandPolygonIndex(cityDef, cand) !== -1 && !isPointOnRoad(cityDef, cand, 28)) {
    return {
      pos: cand,
      drivewayPos: { x: Math.round(bestRoadPt.x), y: Math.round(bestRoadPt.y) },
      snapped: true,
    };
  }
  return { pos: { x: Math.round(clamped.x), y: Math.round(clamped.y) }, snapped: false };
}

export function computeSharedCorridorFraction(
  existingLines: TransitLineState[],
  mode: TransitMode,
  polyline: Vec2[],
  ignoreLineId?: string
): number {
  if (polyline.length < 2) return 0;
  const peers = existingLines.filter(
    (l) => l.mode === mode && l.id !== ignoreLineId && l.polyline.length >= 2
  );
  if (peers.length === 0) return 0;

  let totalWeight = 0;
  let sharedWeight = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 1) continue;
    const samples = Math.max(1, Math.min(20, Math.ceil(segLen / 40)));
    const w = segLen / samples;
    for (let s = 0; s < samples; s++) {
      const t = (s + 0.5) / samples;
      const pt = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      totalWeight += w;
      let hit = false;
      for (const peer of peers) {
        for (let j = 0; j < peer.polyline.length - 1; j++) {
          const proj = closestPointOnSegment(pt, peer.polyline[j], peer.polyline[j + 1]);
          if (dist(pt, proj) <= 36) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
      if (hit) sharedWeight += w;
    }
  }
  return totalWeight > 0 ? Math.min(1, sharedWeight / totalWeight) : 0;
}

export function computePolylineLength(polyline: Vec2[]): number {
  let len = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    len += Math.hypot(polyline[i + 1].x - polyline[i].x, polyline[i + 1].y - polyline[i].y);
  }
  return len;
}

export function computeCorridorInfraCost(
  _cityDef: CityDef,
  city: CityState,
  mode: TransitMode,
  polyline: Vec2[],
  ignoreLineId?: string
): {
  rawCost: number;
  sharedFraction: number;
  sharedDiscount: number;
  finalCost: number;
} {
  if (polyline.length < 2) {
    return { rawCost: 0, sharedFraction: 0, sharedDiscount: 0, finalCost: 0 };
  }
  const lengthPx = computePolylineLength(polyline);
  const ratePer100 = MODE_INFRA_COST_PER_100PX[mode] ?? 40;
  const rawCost = roundNiceCost((lengthPx / 100) * ratePer100);
  const sharedFraction = computeSharedCorridorFraction(city.lines, mode, polyline, ignoreLineId);
  const sharedDiscount = roundNiceCost(rawCost * sharedFraction * SHARED_CORRIDOR_DISCOUNT);
  const finalCost = Math.max(0, rawCost - sharedDiscount);
  return { rawCost, sharedFraction, sharedDiscount, finalCost };
}

export function isDistrictUnlockable(
  cityDef: CityDef,
  city: CityState,
  districtId: string
): { ok: boolean; missingNeighborNames: string[] } {
  const distDef = cityDef.districts.find((d) => d.id === districtId);
  if (!distDef) return { ok: false, missingNeighborNames: [] };
  if (distDef.starterUnlocked || city.unlockedDistrictIds.includes(districtId)) {
    return { ok: true, missingNeighborNames: [] };
  }
  const neighbors = distDef.adjacentDistrictIds;
  if (!neighbors || neighbors.length === 0) return { ok: true, missingNeighborNames: [] };
  const unlockedSet = new Set(city.unlockedDistrictIds);
  if (neighbors.some((id) => unlockedSet.has(id))) {
    return { ok: true, missingNeighborNames: [] };
  }
  const names = neighbors
    .map((id) => cityDef.districts.find((d) => d.id === id)?.name)
    .filter((n): n is string => Boolean(n));
  return { ok: false, missingNeighborNames: names };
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
  return bestDist < 420 ? best : null;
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

export function snapToRoadNetwork(
  cityDef: CityDef,
  worldPos: Vec2,
  snapRadius = 56
): { pos: Vec2; snapDist: number; snappedToRoad: boolean } {
  const clamped = clampToPlayBounds(cityDef, worldPos);
  let bestPos: Vec2 = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
  let bestDist = Infinity;
  let snappedToRoad = false;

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
      const d = dist(clamped, pt) - 10;
      if (d < bestDist && d < snapRadius) {
        bestDist = d;
        bestPos = { x: pt.x, y: pt.y };
        snappedToRoad = true;
      }
    }
    for (let i = 0; i < road.points.length - 1; i++) {
      const proj = clampToPlayBounds(
        cityDef,
        closestPointOnSegment(clamped, road.points[i], road.points[i + 1])
      );
      const d = dist(clamped, proj);
      if (d < bestDist && d < snapRadius) {
        bestDist = d;
        bestPos = proj;
        snappedToRoad = true;
      }
    }
  }

  return {
    pos: { x: Math.round(bestPos.x), y: Math.round(bestPos.y) },
    snapDist: bestDist,
    snappedToRoad,
  };
}

export function checkDistrictModeRestriction(
  district: DistrictDef | null | undefined,
  mode: TransitMode
): string | null {
  if (!district?.modeRestriction) return null;
  if (district.modeRestriction === 'car-free' && mode === 'bus') {
    return `${district.name} is car-free — Buses are not allowed`;
  }
  if (district.modeRestriction === 'alpine-steep' && mode === 'tram') {
    return `${district.name} is too steep for Trams — use Bus, Cable Car, Metro, or Elevated Rail`;
  }
  if (district.modeRestriction === 'no-metro' && mode === 'metro') {
    return `${district.name} has unstable silt — Underground Metro is blocked`;
  }
  if (district.modeRestriction === 'no-elevated' && mode === 'elevated') {
    return `${district.name} has height limits — Elevated Rail is blocked`;
  }
  return null;
}

export function snapStationToRoadside(
  cityDef: CityDef,
  rawPos: Vec2,
  maxSnapDist = 110
): { pos: Vec2; roadSnapPos?: Vec2; snapped: boolean } {
  const clamped = clampToPlayBounds(cityDef, rawPos);
  let bestRoad: Vec2 | null = null;
  let bestSegA: Vec2 | null = null;
  let bestSegB: Vec2 | null = null;
  let bestDist = Infinity;

  for (const road of cityDef.roads) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const proj = clampToPlayBounds(cityDef, closestPointOnSegment(clamped, a, b));
      const d = dist(clamped, proj);
      if (d < bestDist && d <= maxSnapDist) {
        bestDist = d;
        bestRoad = proj;
        bestSegA = a;
        bestSegB = b;
      }
    }
  }

  if (!bestRoad || !bestSegA || !bestSegB) {
    return { pos: { x: Math.round(clamped.x), y: Math.round(clamped.y) }, snapped: false };
  }

  const centerPt: Vec2 = { x: Math.round(bestRoad.x), y: Math.round(bestRoad.y) };
  if (findLandPolygonIndex(cityDef, centerPt) !== -1) {
    return { pos: centerPt, roadSnapPos: centerPt, snapped: true };
  }
  return { pos: { x: Math.round(clamped.x), y: Math.round(clamped.y) }, snapped: false };
}

export function snapToShoreline(cityDef: CityDef, worldPos: Vec2): { pos: Vec2; snapDist: number } {
  const clamped = clampToPlayBounds(cityDef, worldPos);
  let bestPos: Vec2 = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
  let bestDist = Infinity;

  const withinBounds = (p: Vec2): boolean =>
    p.x >= cityDef.playBounds.minX + 10 &&
    p.x <= cityDef.playBounds.maxX - 10 &&
    p.y >= cityDef.playBounds.minY + 10 &&
    p.y <= cityDef.playBounds.maxY - 10;

  // Island ocean coastlines (skip outer bounding rectangle on landlocked maps)
  if (cityDef.terrainMode !== 'landlocked') {
    for (const poly of cityDef.landPolygons) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const proj = closestPointOnSegment(clamped, a, b);
        if (!withinBounds(proj)) continue;
        const d = dist(clamped, proj);
        if (d < bestDist) {
          bestDist = d;
          bestPos = proj;
        }
      }
    }
  }

  // Lake shorelines
  if (cityDef.lakes && cityDef.lakes.length > 0) {
    for (const lake of cityDef.lakes) {
      if (lake.length < 3) continue;
      for (let i = 0; i < lake.length; i++) {
        const a = lake[i];
        const b = lake[(i + 1) % lake.length];
        const proj = closestPointOnSegment(clamped, a, b);
        if (!withinBounds(proj)) continue;
        // Skip shoreline edges submerged inside a connecting river mouth
        if (isPointInRiver(cityDef, proj, -2)) continue;
        const d = dist(clamped, proj);
        if (d < bestDist) {
          bestDist = d;
          bestPos = proj;
        }
      }
    }
  }

  // Riverbanks (place dock just on dry land outside river channel half-width)
  if (cityDef.rivers && cityDef.rivers.length > 0) {
    for (const rv of cityDef.rivers) {
      if (rv.points.length < 2) continue;
      const bankOffset = rv.width * 0.5 + 4;
      for (let i = 0; i < rv.points.length - 1; i++) {
        const a = rv.points[i];
        const b = rv.points[i + 1];
        const segLen = dist(a, b);
        if (segLen < 1) continue;
        const proj = closestPointOnSegment(clamped, a, b);
        const nx = -(b.y - a.y) / segLen;
        const ny = (b.x - a.x) / segLen;
        for (const sign of [1, -1]) {
          const cand: Vec2 = {
            x: proj.x + nx * bankOffset * sign,
            y: proj.y + ny * bankOffset * sign,
          };
          if (!withinBounds(cand)) continue;
          if (isPointInLake(cityDef, cand) || isPointInRiver(cityDef, cand, -1)) continue;
          const d = dist(clamped, cand);
          if (d < bestDist) {
            bestDist = d;
            bestPos = cand;
          }
        }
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
  return roundNiceCost(UPGRADE_COSTS.stationBase * Math.pow(UPGRADE_COSTS.stationScale, placed));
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

function buildCurvedWaterArc(a: Vec2, b: Vec2, via?: Vec2, bendRatio = 0.12, maxOffset = 34): Vec2[] {
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const offset = Math.min(maxOffset, len * bendRatio);
  const ctrl = via ?? { x: mx - (dy / len) * offset, y: my + (dx / len) * offset };
  const out: Vec2[] = [];
  const steps = 10;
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

export function roundPolylineCorners(pts: Vec2[], radius = 16): Vec2[] {
  if (pts.length < 3 || radius <= 1) return pts;
  const out: Vec2[] = [{ ...pts[0] }];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 8 || l2 < 8) {
      out.push({ ...curr });
      continue;
    }
    const u1x = v1x / l1;
    const u1y = v1y / l1;
    const u2x = v2x / l2;
    const u2y = v2y / l2;
    const dot = u1x * u2x + u1y * u2y;
    // Skip nearly straight segments or sharp 180-degree reversals
    if (dot < -0.96 || dot > 0.92) {
      out.push({ ...curr });
      continue;
    }
    const r = Math.min(radius, l1 * 0.36, l2 * 0.36);
    const pStart = { x: curr.x + u1x * r, y: curr.y + u1y * r };
    const pEnd = { x: curr.x + u2x * r, y: curr.y + u2y * r };
    const pMid = {
      x: 0.25 * pStart.x + 0.5 * curr.x + 0.25 * pEnd.x,
      y: 0.25 * pStart.y + 0.5 * curr.y + 0.25 * pEnd.y,
    };
    out.push(pStart, pMid, pEnd);
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
}

function dedupeClose(pts: Vec2[], minDist = 3): Vec2[] {
  if (pts.length <= 1) return pts;
  const out: Vec2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (dist(out[out.length - 1], pts[i]) >= minDist) out.push(pts[i]);
  }
  if (pts.length > 1 && dist(out[out.length - 1], pts[pts.length - 1]) > 0.5) {
    out.push(pts[pts.length - 1]);
  }
  return out;
}

export function measurePolyline(polyline: Vec2[]): {
  segmentLengths: number[];
  totalLength: number;
} {
  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const len = dist(polyline[i], polyline[i + 1]);
    segmentLengths.push(len);
    totalLength += len;
  }
  return { segmentLengths, totalLength: Math.max(1, totalLength) };
}

function stripBacktrackingReversals(pts: Vec2[]): Vec2[] {
  if (pts.length < 3) return pts;
  const out = pts.map((p) => ({ ...p }));
  let changed = true;
  let guard = 0;
  while (changed && guard < 12) {
    changed = false;
    guard += 1;
    for (let i = 1; i < out.length - 1; i++) {
      const a = out[i - 1];
      const b = out[i];
      const c = out[i + 1];
      const ax = b.x - a.x;
      const ay = b.y - a.y;
      const bx = c.x - b.x;
      const by = c.y - b.y;
      const la = Math.hypot(ax, ay);
      const lb = Math.hypot(bx, by);
      if (la < 2 || lb < 2) continue;
      const dot = (ax * bx + ay * by) / (la * lb);
      // Only remove tiny/medium spur reversals generated by snapping artifacts
      if (dot < -0.92 && Math.min(la, lb) < 160) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

interface RiverProjection {
  river: RiverDef;
  segIdx: number;
  t: number;
  proj: Vec2;
  centerDist: number;
  alongDist: number;
}

function projectOntoRiver(rv: RiverDef, p: Vec2): RiverProjection | null {
  if (rv.points.length < 2) return null;
  let best: RiverProjection | null = null;
  let accum = 0;
  for (let i = 0; i < rv.points.length - 1; i++) {
    const a = rv.points[i];
    const b = rv.points[i + 1];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const lenSq = vx * vx + vy * vy;
    const segLen = Math.sqrt(lenSq);
    const t = lenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
    const proj: Vec2 = { x: a.x + t * vx, y: a.y + t * vy };
    const centerDist = dist(p, proj);
    if (!best || centerDist < best.centerDist) {
      best = { river: rv, segIdx: i, t, proj, centerDist, alongDist: accum + t * segLen };
    }
    accum += segLen;
  }
  return best;
}

function extractRiverSlice(rv: RiverDef, pStart: RiverProjection, pEnd: RiverProjection): Vec2[] {
  const forward = pStart.alongDist <= pEnd.alongDist;
  const pts: Vec2[] = [{ ...pStart.proj }];
  if (forward) {
    if (pStart.segIdx === pEnd.segIdx) {
      pts.push({ ...pEnd.proj });
    } else {
      for (let i = pStart.segIdx + 1; i <= pEnd.segIdx; i++) {
        pts.push({ ...rv.points[i] });
      }
      pts.push({ ...pEnd.proj });
    }
  } else {
    if (pStart.segIdx === pEnd.segIdx) {
      pts.push({ ...pEnd.proj });
    } else {
      for (let i = pStart.segIdx; i >= pEnd.segIdx + 1; i--) {
        pts.push({ ...rv.points[i] });
      }
      pts.push({ ...pEnd.proj });
    }
  }
  return dedupeClose(pts, 4);
}

function minDistToLakeEdge(lake: Vec2[], p: Vec2): number {
  let best = Infinity;
  for (let i = 0; i < lake.length; i++) {
    const proj = closestPointOnSegment(p, lake[i], lake[(i + 1) % lake.length]);
    const d = dist(p, proj);
    if (d < best) best = d;
  }
  return best;
}

function findRiverLakeConnection(rv: RiverDef, lake: Vec2[]): RiverProjection | null {
  if (rv.points.length < 2 || lake.length < 3) return null;
  let best: { proj: RiverProjection; inside: boolean; d: number } | null = null;
  let accum = 0;
  for (let i = 0; i < rv.points.length - 1; i++) {
    const a = rv.points[i];
    const b = rv.points[i + 1];
    const segLen = dist(a, b);
    const steps = Math.max(1, Math.ceil(segLen / 40));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const pt: Vec2 = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const inside = pointInPolygon(pt, lake);
      const d = inside ? 0 : minDistToLakeEdge(lake, pt);
      if (inside) {
        return { river: rv, segIdx: i, t, proj: pt, centerDist: 0, alongDist: accum + t * segLen };
      }
      if (!best || d < best.d) {
        best = {
          proj: { river: rv, segIdx: i, t, proj: pt, centerDist: 0, alongDist: accum + t * segLen },
          inside,
          d,
        };
      }
    }
    accum += segLen;
  }
  if (best && best.d <= rv.width * 0.6 + 36) return best.proj;
  return null;
}

function nearestRiverDock(cityDef: CityDef, p: Vec2): RiverProjection | null {
  if (!cityDef.rivers || cityDef.rivers.length === 0) return null;
  let best: RiverProjection | null = null;
  for (const rv of cityDef.rivers) {
    const proj = projectOntoRiver(rv, p);
    if (!proj) continue;
    const maxDist = rv.width * 0.5 + 72;
    if (proj.centerDist <= maxDist && (!best || proj.centerDist < best.centerDist)) {
      best = proj;
    }
  }
  return best;
}

function nearestLakeIndexForDock(cityDef: CityDef, p: Vec2): number {
  if (!cityDef.lakes || cityDef.lakes.length === 0) return -1;
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < cityDef.lakes.length; i++) {
    const lake = cityDef.lakes[i];
    if (lake.length < 3) continue;
    const d = minDistToLakeEdge(lake, p);
    if (d <= 72 && d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function buildFerryLeg(cityDef: CityDef, a: Vec2, b: Vec2, via?: Vec2): Vec2[] {
  if (via) return buildCurvedWaterArc(a, b, via, 0.12, 34);

  const rivers = cityDef.rivers ?? [];
  const lakes = cityDef.lakes ?? [];

  if (rivers.length > 0) {
    const rA = nearestRiverDock(cityDef, a);
    const rB = nearestRiverDock(cityDef, b);
    const lA = nearestLakeIndexForDock(cityDef, a);
    const lB = nearestLakeIndexForDock(cityDef, b);

    // Case A: Both docks sit on the same river — sail smoothly along the winding channel
    if (rA && rB && rA.river.id === rB.river.id) {
      // If both docks are actually right on the same lake shoreline, prefer an open-lake arc
      if (lA !== -1 && lA === lB && dist(a, b) > 120) {
        const midLakeCheck = pointInPolygon({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 }, lakes[lA]);
        if (midLakeCheck) {
          return buildCurvedWaterArc(a, b, undefined, 0.1, 28);
        }
      }
      const slice = extractRiverSlice(rA.river, rA, rB);
      const rounded = roundPolylineCorners([a, ...slice, b], 16);
      return rounded.slice(1, -1);
    }

    // Case B: Both docks on same lake — gentle curved water arc across the lake
    if (lA !== -1 && lA === lB) {
      return buildCurvedWaterArc(a, b, undefined, 0.1, 28);
    }

    // Case C: River A ↔ Lake B (connected)
    if (rA && lB !== -1) {
      const mouth = findRiverLakeConnection(rA.river, lakes[lB]);
      if (mouth) {
        const riverPts = extractRiverSlice(rA.river, rA, mouth);
        const arc = buildCurvedWaterArc(mouth.proj, b, undefined, 0.08, 22);
        const rounded = roundPolylineCorners([a, ...riverPts, ...arc, b], 16);
        return rounded.slice(1, -1);
      }
    }

    // Case D: Lake A ↔ River B (connected)
    if (lA !== -1 && rB) {
      const mouth = findRiverLakeConnection(rB.river, lakes[lA]);
      if (mouth) {
        const arc = buildCurvedWaterArc(a, mouth.proj, undefined, 0.08, 22);
        const riverPts = extractRiverSlice(rB.river, mouth, rB);
        const rounded = roundPolylineCorners([a, ...arc, ...riverPts, b], 16);
        return rounded.slice(1, -1);
      }
    }

    // Case E: River A ↔ River B via a shared connecting lake
    if (rA && rB && rA.river.id !== rB.river.id && lakes.length > 0) {
      for (const lake of lakes) {
        const mouthA = findRiverLakeConnection(rA.river, lake);
        const mouthB = findRiverLakeConnection(rB.river, lake);
        if (mouthA && mouthB) {
          const ptsA = extractRiverSlice(rA.river, rA, mouthA);
          const lakeArc = buildCurvedWaterArc(mouthA.proj, mouthB.proj, undefined, 0.08, 24);
          const ptsB = extractRiverSlice(rB.river, mouthB, rB);
          const rounded = roundPolylineCorners([a, ...ptsA, ...lakeArc, ...ptsB, b], 16);
          return rounded.slice(1, -1);
        }
      }
    }
  }

  return buildCurvedWaterArc(a, b, via, 0.12, 34);
}

export function buildCorridorPath(
  cityDef: CityDef,
  stops: Vec2[],
  mode: TransitMode = 'bus',
  segmentWaypoints: Record<number, Vec2> = {},
  isLoop = false
): { polyline: Vec2[]; segmentLengths: number[]; totalLength: number; edgeKeys: string[] } {
  if (stops.length === 0) return { polyline: [], segmentLengths: [], totalLength: 0, edgeKeys: [] };
  if (stops.length === 1) {
    return { polyline: [{ ...stops[0] }], segmentLengths: [0], totalLength: 0, edgeKeys: [] };
  }

  const loopActive = isLoop && stops.length >= 3;
  const legCount = loopActive ? stops.length : stops.length - 1;
  let rawPoints: Vec2[] = [];
  const edgeKeys: string[] = [];

  if (mode === 'ferry') {
    rawPoints.push({ ...stops[0] });
    for (let i = 0; i < legCount; i++) {
      const b = stops[(i + 1) % stops.length];
      rawPoints.push(...buildFerryLeg(cityDef, stops[i], b, segmentWaypoints[i]));
      rawPoints.push({ ...b });
    }
  } else if (mode === 'cable') {
    // Direct aerial cable span across ridges and lakes
    rawPoints.push({ ...stops[0] });
    for (let i = 0; i < legCount; i++) {
      const b = stops[(i + 1) % stops.length];
      const wp = segmentWaypoints[i];
      if (wp) rawPoints.push({ ...wp });
      rawPoints.push({ ...b });
    }
  } else if (mode === 'elevated') {
    rawPoints.push({ ...stops[0] });
    for (let i = 0; i < legCount; i++) {
      const b = stops[(i + 1) % stops.length];
      rawPoints.push(...buildCurvedWaterArc(stops[i], b, segmentWaypoints[i], 0.06, 40));
      rawPoints.push({ ...b });
    }
  } else if (mode === 'metro') {
    rawPoints.push({ ...stops[0] });
    for (let i = 0; i < legCount; i++) {
      const b = stops[(i + 1) % stops.length];
      const wp = segmentWaypoints[i];
      if (wp) rawPoints.push({ ...wp });
      rawPoints.push({ ...b });
    }
  } else {
    // Exact segment-projected road-and-bridge Dijkstra shortest path for Bus & Tram!
    for (let i = 0; i < legCount; i++) {
      const b = stops[(i + 1) % stops.length];
      const leg = findRoadPath(cityDef, stops[i], b, segmentWaypoints[i]);
      if (i === 0) {
        rawPoints.push(...leg.points);
      } else {
        for (let k = 1; k < leg.points.length; k++) rawPoints.push(leg.points[k]);
      }
      edgeKeys.push(...leg.edgeKeys);
    }
  }

  let polyline = dedupeClose(rawPoints, 3);
  if (mode === 'bus' || mode === 'tram') {
    polyline = stripBacktrackingReversals(polyline);
  }
  const { segmentLengths, totalLength } = measurePolyline(polyline);
  return { polyline, segmentLengths, totalLength, edgeKeys };
}

function quantize(v: number): number {
  return Math.round(v / 14) * 14;
}

function undirectedSegKey(a: Vec2, b: Vec2): string {
  const ax = quantize(a.x);
  const ay = quantize(a.y);
  const bx = quantize(b.x);
  const by = quantize(b.y);
  if (ax < bx || (ax === bx && ay <= by)) return `${ax},${ay}:${bx},${by}`;
  return `${bx},${by}:${ax},${ay}`;
}

// Compute side-by-side lane offsets so lines sharing roads/bridges sit visibly NEXT to each other!
export function computeParallelLineOffsets(lines: TransitLineState[]): void {
  // Sample each polyline into uniform ~28px micro-segments so collinear overlaps match cleanly
  const segOwners = new Map<string, string[]>();

  const getSampled = (poly: Vec2[]): Vec2[] => {
    const out: Vec2[] = [];
    if (poly.length < 2) return poly.map((p) => ({ ...p }));
    out.push({ ...poly[0] });
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      const len = dist(a, b);
      const steps = Math.max(1, Math.round(len / 34));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return out;
  };

  // Canonical line order for deterministic lane assignment
  const sortedLineIds = [...lines].sort((a, b) => a.code.localeCompare(b.code)).map((l) => l.id);
  const sampledMap = new Map<string, Vec2[]>();

  for (const line of lines) {
    const sampled = getSampled(line.polyline);
    sampledMap.set(line.id, sampled);
    for (let i = 0; i < sampled.length - 1; i++) {
      const key = undirectedSegKey(sampled[i], sampled[i + 1]);
      if (!segOwners.has(key)) segOwners.set(key, []);
      const owners = segOwners.get(key)!;
      if (!owners.includes(line.id)) owners.push(line.id);
    }
  }

  for (const owners of segOwners.values()) {
    owners.sort((a, b) => sortedLineIds.indexOf(a) - sortedLineIds.indexOf(b));
  }

  // Build offset polyline per line using smooth vertex normals
  for (const line of lines) {
    const pts = sampledMap.get(line.id) ?? [];
    if (pts.length < 2) {
      line.offsetPolyline = pts;
      const m = measurePolyline(pts);
      line.offsetSegmentLengths = m.segmentLengths;
      line.offsetTotalLength = m.totalLength;
      continue;
    }

    const rawOffset: Vec2[] = [];
    for (let i = 0; i < pts.length; i++) {
      // Determine dominant lane offset touching vertex i
      let offsetAmt = 0;
      const touchingKeys: string[] = [];
      if (i > 0) touchingKeys.push(undirectedSegKey(pts[i - 1], pts[i]));
      if (i < pts.length - 1) touchingKeys.push(undirectedSegKey(pts[i], pts[i + 1]));

      let maxOwners = 1;
      let slotSum = 0;
      let slotCount = 0;
      for (const k of touchingKeys) {
        const owners = segOwners.get(k);
        if (owners && owners.length > 1) {
          maxOwners = Math.max(maxOwners, owners.length);
          const idx = owners.indexOf(line.id);
          if (idx !== -1) {
            slotSum += idx - (owners.length - 1) * 0.5;
            slotCount += 1;
          }
        }
      }
      if (maxOwners > 1 && slotCount > 0) {
        offsetAmt = (slotSum / slotCount) * LANE_SPACING_PX;
      }

      // Compute smooth perpendicular normal
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.max(1e-4, Math.hypot(dx, dy));
      // Keep canonical orientation so opposing travel directions agree on side!
      const sign = dx > 0.01 || (Math.abs(dx) <= 0.01 && dy >= 0) ? 1 : -1;
      const nx = (-dy / len) * sign;
      const ny = (dx / len) * sign;

      rawOffset.push({
        x: pts[i].x + nx * offsetAmt,
        y: pts[i].y + ny * offsetAmt,
      });
    }

    // Smooth rounded corner fillets so parallel lines turn cleanly like a transit diagram!
    const rounded = roundPolylineCorners(rawOffset, 18);
    const smoothed: Vec2[] = [rounded[0]];
    for (let i = 1; i < rounded.length - 1; i++) {
      smoothed.push({
        x: rounded[i - 1].x * 0.14 + rounded[i].x * 0.72 + rounded[i + 1].x * 0.14,
        y: rounded[i - 1].y * 0.14 + rounded[i].y * 0.72 + rounded[i + 1].y * 0.14,
      });
    }
    smoothed.push(rounded[rounded.length - 1]);

    line.offsetPolyline = smoothed;
    const m = measurePolyline(smoothed);
    line.offsetSegmentLengths = m.segmentLengths;
    line.offsetTotalLength = m.totalLength;
  }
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
  otherStations: Array<{ pos: Vec2; isHub: boolean }>,
  cityDef?: CityDef
): { effectiveDemandPerMin: number; overlapCount: number; landmarkBonusPct: number } {
  let overlapWeight = 1;
  let overlapCount = 0;
  for (const s of otherStations) {
    const d = dist(pos, s.pos);
    if (d < CATCHMENT_RADIUS * 1.4) {
      overlapCount += 1;
      const factor = 1 - d / (CATCHMENT_RADIUS * 1.4);
      overlapWeight += (s.isHub ? 0.4 : 0.65) * factor;
    }
  }
  let lmMult = 1;
  if (cityDef?.landmarks) {
    for (const lm of cityDef.landmarks) {
      if (dist(pos, lm.pos) <= lm.radius) {
        lmMult += lm.demandBonus;
      }
    }
  }
  return {
    effectiveDemandPerMin: Math.max(
      4,
      Math.round(((baseDemandPerMin * lmMult) / overlapWeight) * 10) / 10
    ),
    overlapCount,
    landmarkBonusPct: Math.round((lmMult - 1) * 100),
  };
}

export function evaluateStationPlacement(
  cityDef: CityDef,
  cityState: CityState,
  worldX: number,
  worldY: number,
  preferredLineId?: string,
  ignoreStationId?: string,
  snapToRoad = true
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
  let roadSnapPos: Vec2 | undefined;
  let onValidSurface = true;
  if (mode === 'ferry') {
    const sh = snapToShoreline(cityDef, { x: worldX, y: worldY });
    snappedPos = sh.pos;
    onValidSurface = sh.snapDist < 190;
  } else if (mode === 'metro' || mode === 'elevated') {
    const clamped = clampToPlayBounds(cityDef, { x: worldX, y: worldY });
    snappedPos = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
    onValidSurface = findLandPolygonIndex(cityDef, snappedPos) !== -1;
  } else if (mode === 'cable') {
    if (snapToRoad) {
      const sn = snapStationToRoadside(cityDef, { x: worldX, y: worldY }, 48);
      snappedPos = sn.pos;
      roadSnapPos = sn.roadSnapPos;
    } else {
      const clamped = clampToPlayBounds(cityDef, { x: worldX, y: worldY });
      snappedPos = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
    }
    onValidSurface = findLandPolygonIndex(cityDef, snappedPos) !== -1;
  } else {
    // Allow building ANYWHERE on solid land; when Snap is on, align station to roadside curb with roadSnapPos!
    if (snapToRoad) {
      const sn = snapStationToRoadside(cityDef, { x: worldX, y: worldY }, 110);
      snappedPos = sn.pos;
      roadSnapPos = sn.roadSnapPos;
    } else {
      const clamped = clampToPlayBounds(cityDef, { x: worldX, y: worldY });
      snappedPos = { x: Math.round(clamped.x), y: Math.round(clamped.y) };
    }
    onValidSurface = findLandPolygonIndex(cityDef, snappedPos) !== -1;
  }

  const district = findDistrictAt(cityDef, snappedPos);
  const baseDemandPerMin = Math.round((district?.demandDensity ?? 1.0) * 14 * 10) / 10;
  const otherStations = cityState.stations.filter((s) => s.id !== ignoreStationId);
  const { effectiveDemandPerMin, overlapCount } = computeEffectiveDemand(
    snappedPos,
    baseDemandPerMin,
    otherStations.map((s) => ({ pos: s.pos, isHub: s.isHub })),
    cityDef
  );

  // Preview appending new stop at end of targetLine while preserving order!
  const previewStops: Vec2[] = targetLine.stopIds
    .filter((id) => id !== ignoreStationId)
    .map((id) => {
      const st = cityState.stations.find((s) => s.id === id);
      if (!st) return null;
      return mode === 'bus' || mode === 'tram' ? st.roadSnapPos ?? st.pos : st.pos;
    })
    .filter((p): p is Vec2 => Boolean(p));
  previewStops.push(mode === 'bus' || mode === 'tram' ? roadSnapPos ?? snappedPos : snappedPos);
  const { polyline } = buildCorridorPath(
    cityDef,
    previewStops,
    mode,
    targetLine.segmentWaypoints,
    targetLine.isLoop
  );

  let valid = true;
  let reason: string | null = null;
  let lockedDistrictId: string | undefined;
  let lockedDistrictCost: number | undefined;
  const isDistrictLocked = Boolean(
    district &&
      Array.isArray(cityState.unlockedDistrictIds) &&
      cityState.unlockedDistrictIds.length > 0 &&
      !cityState.unlockedDistrictIds.includes(district.id)
  );
  const modeBan = checkDistrictModeRestriction(district, mode);

  if (!onValidSurface) {
    valid = false;
    reason =
      mode === 'ferry'
        ? 'Snap dock to a harbor shoreline edge'
        : mode === 'metro'
          ? 'Select solid land for metro station'
          : 'Select solid land (avoid open water)';
  } else if (isDistrictLocked && district) {
    valid = false;
    lockedDistrictId = district.id;
    lockedDistrictCost = district.unlockCost;
    reason = `Unlock ${district.name} ($${district.unlockCost.toLocaleString()}) first`;
  } else if (modeBan) {
    valid = false;
    reason = modeBan;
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
    roadSnapPos,
    districtId: district?.id ?? null,
    districtName: district?.name ?? (mode === 'ferry' ? 'Harbor Edge' : 'Open Water'),
    lockedDistrictId,
    lockedDistrictCost,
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

export function generateStationName(
  districtName: string,
  existingNames: Set<string>,
  mode: TransitMode = 'bus'
): string {
  const suffixes =
    mode === 'ferry'
      ? ['Pier', 'Wharf', 'Landing', 'Jetty', 'Quay', 'Slip', 'Marina', 'Ferry Dock']
      : mode === 'cable'
        ? ['Gondola', 'Peak', 'Ridge', 'Vista', 'Lift', 'Overlook', 'Station']
        : mode === 'metro'
          ? ['Underground', 'Tube', 'Subway', 'Concourse', 'Tunnel Gate', 'Terminal', 'Deep']
          : mode === 'elevated'
            ? ['Express', 'Viaduct', 'Skyway', 'Grand Terminal', 'Concourse', 'Junction', 'Central']
            : [
                'Square',
                'Plaza',
                'Crossing',
                'Commons',
                'Terrace',
                'Gate',
                'Arcade',
                'Corner',
                'Point',
                'Park',
                'Loop',
                'Station',
                'Yard',
                'Row',
              ];
  const base = districtName.split(' ')[0];
  for (const s of suffixes) {
    const candidate = `${base} ${s}`;
    if (!existingNames.has(candidate)) return candidate;
  }
  let n = 2;
  while (existingNames.has(`${base} Stop ${n}`)) n += 1;
  return `${base} Stop ${n}`;
}
