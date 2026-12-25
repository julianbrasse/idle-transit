import type { CityDef, TransitLineState, TransitMode, Vec2 } from './types';

function pointInPoly(p: Vec2, polygon: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Returns the elevation in meters at a world position based on the city's elevationZones.
 * Returns the highest matching zone's elevationM, or 0 if outside all zones.
 */
export function getElevationAt(cityDef: CityDef, pos: Vec2): number {
  const zones = cityDef.elevationZones;
  if (!zones || zones.length === 0) return 0;
  let maxElev = 0;
  for (const z of zones) {
    if (z.polygon.length >= 3 && z.elevationM > maxElev && pointInPoly(pos, z.polygon)) {
      maxElev = z.elevationM;
    }
  }
  return maxElev;
}

/**
 * Computes horizontal length, total elevation climb (abs delta), effective travel distance,
 * and elevation surcharge percentage for a polyline.
 * Effective distance adds climbM * 1.4 px equivalent so steep routes take longer & cost more.
 */
export function computePathElevationMetrics(
  cityDef: CityDef,
  polyline: Vec2[]
): {
  horizontalPx: number;
  climbM: number;
  effectiveDistancePx: number;
  elevationSurchargePct: number;
} {
  if (polyline.length < 2) {
    return { horizontalPx: 0, climbM: 0, effectiveDistancePx: 0, elevationSurchargePct: 0 };
  }

  let horizontalPx = 0;
  let climbM = 0;

  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    horizontalPx += segLen;
    if (cityDef.elevationZones && cityDef.elevationZones.length > 0 && segLen > 0) {
      // Sample midpoints on longer segments so contours crossed in-between are counted
      const steps = Math.max(1, Math.min(8, Math.ceil(segLen / 90)));
      let prevElev = getElevationAt(cityDef, a);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const pt = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        const elev = getElevationAt(cityDef, pt);
        climbM += Math.abs(elev - prevElev);
        prevElev = elev;
      }
    }
  }

  const effectiveDistancePx = horizontalPx + climbM * 1.4;
  const elevationSurchargePct =
    horizontalPx > 1 ? Math.min(120, Math.round(((effectiveDistancePx - horizontalPx) / horizontalPx) * 100)) : 0;

  return {
    horizontalPx,
    climbM: Math.round(climbM),
    effectiveDistancePx,
    elevationSurchargePct,
  };
}

function pointToSegDist(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
}

/**
 * Returns fraction (0..1) of `polyline` samples that sit within 36px of an existing
 * same-mode transit line's corridor (used for the -45% shared infrastructure discount).
 */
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

  const sampleStep = 40;
  let totalWeight = 0;
  let sharedWeight = 0;

  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 1) continue;
    const samples = Math.max(1, Math.min(20, Math.ceil(segLen / sampleStep)));
    const w = segLen / samples;
    for (let s = 0; s < samples; s++) {
      const t = (s + 0.5) / samples;
      const pt = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      totalWeight += w;
      let hit = false;
      for (const peer of peers) {
        for (let j = 0; j < peer.polyline.length - 1; j++) {
          if (pointToSegDist(pt, peer.polyline[j], peer.polyline[j + 1]) <= 36) {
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
