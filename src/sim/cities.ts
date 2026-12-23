import type { CityDef, CityId, RoadSegment, Vec2 } from './types';

function chaikinClosed(pts: Vec2[], iterations = 2): Vec2[] {
  let out = pts;
  for (let it = 0; it < iterations; it++) {
    const next: Vec2[] = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      const b = out[(i + 1) % out.length];
      next.push({ x: Math.round(a.x * 0.75 + b.x * 0.25), y: Math.round(a.y * 0.75 + b.y * 0.25) });
      next.push({ x: Math.round(a.x * 0.25 + b.x * 0.75), y: Math.round(a.y * 0.25 + b.y * 0.75) });
    }
    out = next;
  }
  return out;
}

function inflatePoly(pts: Vec2[], offsetX: number, offsetY: number, scale = 1.06): Vec2[] {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return pts.map((p) => ({
    x: Math.round(cx + (p.x - cx) * scale + offsetX),
    y: Math.round(cy + (p.y - cy) * scale + offsetY),
  }));
}

function polyInset(pts: Vec2[], inset: number): Vec2[] {
  const n = pts.length;
  const area = pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % n];
    return s + p.x * q.y - q.x * p.y;
  }, 0);
  const ccw = area > 0 ? 1 : -1;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const l1 = Math.max(1, Math.hypot(dx1, dy1));
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const l2 = Math.max(1, Math.hypot(dx2, dy2));
    // Inward normals
    const nx1 = (dy1 / l1) * -ccw;
    const ny1 = (dx1 / l1) * ccw;
    const nx2 = (dy2 / l2) * -ccw;
    const ny2 = (dx2 / l2) * ccw;
    let bx = nx1 + nx2;
    let by = ny1 + ny2;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-4) {
      bx = nx1;
      by = ny1;
    } else {
      bx /= bl;
      by /= bl;
    }
    const cosHalf = Math.max(0.55, bx * nx1 + by * ny1);
    const step = Math.min(inset * 1.45, inset / cosHalf);
    out.push({ x: Math.round(curr.x + bx * step), y: Math.round(curr.y + by * step) });
  }
  return out;
}

function closedRoad(id: string, pts: Vec2[], tier: RoadSegment['tier'], stride = 2): RoadSegment {
  const sampled: Vec2[] = [];
  for (let i = 0; i < pts.length; i += stride) {
    sampled.push(pts[i]);
  }
  if (sampled.length > 0) sampled.push({ ...sampled[0] });
  return { id, tier, points: sampled };
}

function sampleQuadCurve(a: Vec2, ctrl: Vec2, b: Vec2, steps = 8): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    out.push({
      x: Math.round(inv * inv * a.x + 2 * inv * t * ctrl.x + t * t * b.x),
      y: Math.round(inv * inv * a.y + 2 * inv * t * ctrl.y + t * t * b.y),
    });
  }
  return out;
}

function rectPoly(x1: number, y1: number, x2: number, y2: number): Vec2[] {
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

// Helper to ensure every arterial road cleanly intersects a ring road (over-extended by a few px and trimmed via closest ring vertex)
function snapToNearest(p: Vec2, ring: Vec2[]): Vec2 {
  let best = ring[0];
  let bd = Infinity;
  for (const r of ring) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return { x: best.x, y: best.y };
}

// =====================================================================
// 1. VESPERA BAY — 3600x2600 True Island Archipelago
// 4 islands surrounded on ALL sides by ocean. Closed coastal ring roads
// + fully connected arterials/avenues/loops + 6 bridges + 12 districts.
// =====================================================================
const VB_WEST = chaikinClosed(
  [
    { x: 240, y: 200 },
    { x: 1460, y: 180 },
    { x: 1620, y: 420 },
    { x: 1580, y: 840 },
    { x: 1640, y: 1200 },
    { x: 1490, y: 1520 },
    { x: 1180, y: 1740 },
    { x: 960, y: 2080 },
    { x: 640, y: 2380 },
    { x: 260, y: 2360 },
    { x: 150, y: 1960 },
    { x: 170, y: 1280 },
    { x: 160, y: 580 },
  ],
  2
);
const VB_WEST_RING = closedRoad('vb-west-ring', polyInset(VB_WEST, 68), 'highway', 2);

const VB_EAST = chaikinClosed(
  [
    { x: 2060, y: 190 },
    { x: 3280, y: 210 },
    { x: 3440, y: 540 },
    { x: 3420, y: 1180 },
    { x: 3260, y: 1560 },
    { x: 2740, y: 1590 },
    { x: 2240, y: 1480 },
    { x: 2020, y: 1160 },
    { x: 1980, y: 740 },
    { x: 2020, y: 390 },
  ],
  2
);
const VB_EAST_RING = closedRoad('vb-east-ring', polyInset(VB_EAST, 68), 'highway', 2);

const VB_ISLAND = chaikinClosed(
  [
    { x: 1420, y: 1720 },
    { x: 1740, y: 1640 },
    { x: 2060, y: 1720 },
    { x: 2150, y: 1980 },
    { x: 2050, y: 2280 },
    { x: 1720, y: 2380 },
    { x: 1410, y: 2260 },
    { x: 1310, y: 1980 },
  ],
  2
);
const VB_ISLAND_RING = closedRoad('vb-island-ring', polyInset(VB_ISLAND, 64), 'arterial', 2);

const VB_AIRPORT = chaikinClosed(
  [
    { x: 2440, y: 1850 },
    { x: 3320, y: 1840 },
    { x: 3440, y: 2080 },
    { x: 3380, y: 2370 },
    { x: 3040, y: 2430 },
    { x: 2460, y: 2400 },
    { x: 2340, y: 2120 },
  ],
  2
);
const VB_AIRPORT_RING = closedRoad('vb-air-ring', polyInset(VB_AIRPORT, 60), 'arterial', 2);

const vbW = VB_WEST_RING.points;
const vbE = VB_EAST_RING.points;
const vbI = VB_ISLAND_RING.points;
const vbA = VB_AIRPORT_RING.points;

const VB_BR_NORTH_A = snapToNearest({ x: 1560, y: 580 }, vbW);
const VB_BR_NORTH_B = snapToNearest({ x: 2060, y: 580 }, vbE);
const VB_BR_MID_A = snapToNearest({ x: 1580, y: 1080 }, vbW);
const VB_BR_MID_B = snapToNearest({ x: 2080, y: 1080 }, vbE);
const VB_BR_ISL_W_A = snapToNearest({ x: 1180, y: 1680 }, vbW);
const VB_BR_ISL_W_B = snapToNearest({ x: 1440, y: 1880 }, vbI);
const VB_BR_ISL_E_A = snapToNearest({ x: 2040, y: 1820 }, vbI);
const VB_BR_ISL_E_B = snapToNearest({ x: 2280, y: 1460 }, vbE);
const VB_BR_AIR_N_A = snapToNearest({ x: 2940, y: 1520 }, vbE);
const VB_BR_AIR_N_B = snapToNearest({ x: 2940, y: 1900 }, vbA);
const VB_BR_AIR_W_A = snapToNearest({ x: 2080, y: 2080 }, vbI);
const VB_BR_AIR_W_B = snapToNearest({ x: 2400, y: 2120 }, vbA);

export const VESPERA_BAY: CityDef = {
  id: 'vespera-bay',
  name: 'Vespera Bay',
  regionLabel: 'Coastal Estuary',
  subtitle: 'Four connected bay islands, curved ring highways, 6 bridges & Intl Airport.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
  hubPos: { x: 980, y: 1080 },
  hubName: 'Vespera Central',
  hubDistrictId: 'vb-core',
  seed: 42077,
  waterShallowPolygons: [
    inflatePoly(VB_WEST, 0, 0, 1.07),
    inflatePoly(VB_EAST, 0, 0, 1.08),
    inflatePoly(VB_ISLAND, 0, 0, 1.15),
    inflatePoly(VB_AIRPORT, 0, 0, 1.12),
  ],
  waterDeepPaths: [
    sampleQuadCurve({ x: 1790, y: 0 }, { x: 1740, y: 800 }, { x: 1810, y: 1580 }, 10),
    sampleQuadCurve({ x: 1780, y: 1560 }, { x: 2290, y: 1680 }, { x: 3560, y: 1720 }, 10),
  ],
  landPolygons: [VB_WEST, VB_EAST, VB_ISLAND, VB_AIRPORT],
  elevationContours: [
    polyInset(VB_WEST, 200),
    polyInset(VB_EAST, 190),
    polyInset(VB_ISLAND, 150),
  ],
  parks: [
    { id: 'vb-park-botanic', name: 'Botanic Gardens', polygon: chaikinClosed(rectPoly(300, 900, 560, 1280), 2) },
    { id: 'vb-park-harbor', name: 'Harbor Green', polygon: chaikinClosed(rectPoly(1580, 1860, 1890, 2140), 2) },
    { id: 'vb-park-tech', name: 'Estuary Commons', polygon: chaikinClosed(rectPoly(2660, 320, 3000, 540), 2) },
    { id: 'vb-park-south', name: 'Seaside Dunes', polygon: chaikinClosed(rectPoly(300, 1980, 560, 2240), 2) },
  ],
  districts: [
    // 4 Starter Unlocked Core Districts (West Island center)
    { id: 'vb-core', name: 'Financial Core', kind: 'core', polygon: rectPoly(620, 820, 1660, 1340), demandDensity: 1.75, blockDensity: 0.92, baseHeight: 0.95, labelPos: { x: 1080, y: 980 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'vb-northridge', name: 'Northridge', kind: 'residential', polygon: rectPoly(620, 140, 1660, 820), demandDensity: 1.35, blockDensity: 0.72, baseHeight: 0.52, labelPos: { x: 1120, y: 460 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'vb-market', name: 'Market Quay', kind: 'market', polygon: rectPoly(620, 1340, 1520, 1820), demandDensity: 1.45, blockDensity: 0.78, baseHeight: 0.62, labelPos: { x: 980, y: 1560 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'vb-westbotanic', name: 'Botanic West', kind: 'campus', polygon: rectPoly(120, 680, 620, 1480), demandDensity: 1.2, blockDensity: 0.54, baseHeight: 0.42, labelPos: { x: 390, y: 800 }, starterUnlocked: true, unlockCost: 0 },
    // 8 Unlockable Outer & Island Districts
    { id: 'vb-pinewest', name: 'Westwood Heights', kind: 'residential', polygon: rectPoly(120, 140, 620, 680), demandDensity: 1.1, blockDensity: 0.46, baseHeight: 0.36, labelPos: { x: 400, y: 420 }, unlockCost: 500 },
    { id: 'vb-docks', name: 'East Docks', kind: 'market', polygon: rectPoly(1940, 820, 2720, 1620), demandDensity: 1.5, blockDensity: 0.8, baseHeight: 0.68, labelPos: { x: 2340, y: 1220 }, unlockCost: 1000 },
    { id: 'vb-oldtown', name: 'Old Harbor', kind: 'historic', polygon: rectPoly(120, 1480, 620, 2480), demandDensity: 1.25, blockDensity: 0.64, baseHeight: 0.48, labelPos: { x: 430, y: 1780 }, unlockCost: 1500 },
    { id: 'vb-southpoint', name: 'Southpoint', kind: 'residential', polygon: rectPoly(620, 1820, 1260, 2480), demandDensity: 1.05, blockDensity: 0.42, baseHeight: 0.34, labelPos: { x: 800, y: 2100 }, unlockCost: 2000 },
    { id: 'vb-harborisle', name: 'Harbor Island', kind: 'historic', polygon: rectPoly(1260, 1600, 2240, 2460), demandDensity: 1.4, blockDensity: 0.62, baseHeight: 0.56, labelPos: { x: 1740, y: 2220 }, unlockCost: 3500 },
    { id: 'vb-bayview', name: 'Bayview Tech', kind: 'campus', polygon: rectPoly(1940, 140, 3480, 820), demandDensity: 1.55, blockDensity: 0.72, baseHeight: 0.78, labelPos: { x: 2440, y: 480 }, unlockCost: 5000 },
    { id: 'vb-citadel', name: 'Citadel East', kind: 'industrial', polygon: rectPoly(2720, 820, 3480, 1640), demandDensity: 1.45, blockDensity: 0.68, baseHeight: 0.64, labelPos: { x: 3120, y: 1180 }, unlockCost: 7500 },
    { id: 'vb-airport', name: 'Airport Isle', kind: 'core', polygon: rectPoly(2280, 1780, 3480, 2480), demandDensity: 1.7, blockDensity: 0.36, baseHeight: 0.5, labelPos: { x: 2900, y: 2290 }, unlockCost: 10000 },
  ],
  landmarks: [
    { id: 'vb-lm-cathedral', name: 'St. Jude Basilica', kind: 'cathedral', pos: { x: 740, y: 940 }, radius: 190, demandBonus: 0.3 },
    { id: 'vb-lm-stadium', name: 'Estuary Arena', kind: 'stadium', pos: { x: 2880, y: 1120 }, radius: 210, demandBonus: 0.38 },
    { id: 'vb-lm-lighthouse', name: 'Beacon Point', kind: 'lighthouse', pos: { x: 1740, y: 1980 }, radius: 170, demandBonus: 0.28 },
    { id: 'vb-lm-market', name: 'Grand Quay Hall', kind: 'market-hall', pos: { x: 960, y: 1580 }, radius: 185, demandBonus: 0.3 },
    { id: 'vb-lm-campus', name: 'Vespera Tech Quad', kind: 'campus', pos: { x: 2420, y: 500 }, radius: 195, demandBonus: 0.34 },
    { id: 'vb-lm-obs', name: 'Northridge Observatory', kind: 'observatory', pos: { x: 460, y: 460 }, radius: 180, demandBonus: 0.26 },
  ],
  gateway: {
    kind: 'airport',
    name: 'Vespera Intl Airport',
    pos: { x: 2900, y: 2140 },
    districtId: 'vb-airport',
    unlockCost: 2500,
  },
  bridges: [
    { id: 'vb-br-north', name: 'North Estuary Span', from: VB_BR_NORTH_A, to: VB_BR_NORTH_B, width: 22, style: 'cable-stayed' },
    { id: 'vb-br-mid', name: 'Central Bay Suspension', from: VB_BR_MID_A, to: VB_BR_MID_B, width: 26, style: 'suspension' },
    { id: 'vb-br-isl-w', name: 'Harbor West Arch', from: VB_BR_ISL_W_A, to: VB_BR_ISL_W_B, width: 20, style: 'arch' },
    { id: 'vb-br-isl-e', name: 'Harbor East Arch', from: VB_BR_ISL_E_A, to: VB_BR_ISL_E_B, width: 20, style: 'arch' },
    { id: 'vb-br-air-n', name: 'Airport Viaduct', from: VB_BR_AIR_N_A, to: VB_BR_AIR_N_B, width: 22, style: 'viaduct' },
    { id: 'vb-br-air-w', name: 'Skyway Causeway', from: VB_BR_AIR_W_A, to: VB_BR_AIR_W_B, width: 18, style: 'cable-stayed' },
  ],
  roads: [
    VB_WEST_RING,
    VB_EAST_RING,
    VB_ISLAND_RING,
    VB_AIRPORT_RING,
    // West Island connected grid & arterials (all anchored on ring endpoints!)
    { id: 'vb-w-h1', tier: 'highway', points: [snapToNearest({ x: 220, y: 580 }, vbW), { x: 980, y: 580 }, VB_BR_NORTH_A] },
    { id: 'vb-w-h2', tier: 'highway', points: [snapToNearest({ x: 220, y: 1080 }, vbW), { x: 640, y: 1080 }, { x: 980, y: 1080 }, VB_BR_MID_A] },
    { id: 'vb-w-h3', tier: 'arterial', points: [snapToNearest({ x: 220, y: 1560 }, vbW), { x: 640, y: 1560 }, { x: 980, y: 1560 }, snapToNearest({ x: 1380, y: 1560 }, vbW)] },
    { id: 'vb-w-h4', tier: 'avenue', points: [snapToNearest({ x: 240, y: 1960 }, vbW), { x: 640, y: 1960 }, snapToNearest({ x: 920, y: 1960 }, vbW)] },
    { id: 'vb-w-v1', tier: 'arterial', points: [snapToNearest({ x: 640, y: 260 }, vbW), { x: 640, y: 580 }, { x: 640, y: 1080 }, { x: 640, y: 1560 }, { x: 640, y: 1960 }, snapToNearest({ x: 640, y: 2300 }, vbW)] },
    { id: 'vb-w-v2', tier: 'highway', points: [snapToNearest({ x: 980, y: 250 }, vbW), { x: 980, y: 580 }, { x: 980, y: 1080 }, { x: 980, y: 1560 }, snapToNearest({ x: 980, y: 1940 }, vbW)] },
    { id: 'vb-w-v3', tier: 'avenue', points: [snapToNearest({ x: 1320, y: 260 }, vbW), { x: 1320, y: 580 }, { x: 1320, y: 1080 }, snapToNearest({ x: 1320, y: 1560 }, vbW)] },
    { id: 'vb-w-d1', tier: 'local', points: [snapToNearest({ x: 640, y: 840 }, vbW), { x: 980, y: 840 }, { x: 1320, y: 840 }, snapToNearest({ x: 1520, y: 840 }, vbW)] },
    { id: 'vb-w-d2', tier: 'local', points: [snapToNearest({ x: 240, y: 1320 }, vbW), { x: 640, y: 1320 }, { x: 980, y: 1320 }, { x: 1320, y: 1320 }, snapToNearest({ x: 1540, y: 1320 }, vbW)] },
    { id: 'vb-w-diag', tier: 'avenue', points: [snapToNearest({ x: 300, y: 340 }, vbW), { x: 640, y: 580 }, { x: 980, y: 840 }, { x: 1320, y: 1080 }, snapToNearest({ x: 1490, y: 1200 }, vbW)] },
    { id: 'vb-w-br-sp', tier: 'arterial', points: [{ x: 980, y: 1560 }, VB_BR_ISL_W_A] },

    // East Island connected grid & arterials
    { id: 'vb-e-h1', tier: 'highway', points: [VB_BR_NORTH_B, { x: 2440, y: 580 }, { x: 2940, y: 580 }, snapToNearest({ x: 3360, y: 580 }, vbE)] },
    { id: 'vb-e-h2', tier: 'highway', points: [VB_BR_MID_B, { x: 2440, y: 1080 }, { x: 2940, y: 1080 }, snapToNearest({ x: 3360, y: 1080 }, vbE)] },
    { id: 'vb-e-h3', tier: 'avenue', points: [snapToNearest({ x: 2060, y: 830 }, vbE), { x: 2440, y: 830 }, { x: 2940, y: 830 }, snapToNearest({ x: 3360, y: 830 }, vbE)] },
    { id: 'vb-e-v1', tier: 'arterial', points: [snapToNearest({ x: 2440, y: 260 }, vbE), { x: 2440, y: 580 }, { x: 2440, y: 830 }, { x: 2440, y: 1080 }, snapToNearest({ x: 2440, y: 1480 }, vbE)] },
    { id: 'vb-e-v2', tier: 'highway', points: [snapToNearest({ x: 2940, y: 260 }, vbE), { x: 2940, y: 580 }, { x: 2940, y: 830 }, { x: 2940, y: 1080 }, VB_BR_AIR_N_A] },
    { id: 'vb-e-diag', tier: 'avenue', points: [VB_BR_ISL_E_B, { x: 2440, y: 1080 }, { x: 2940, y: 830 }, snapToNearest({ x: 3300, y: 400 }, vbE)] },

    // Harbor Island cross-avenues
    { id: 'vb-i-h', tier: 'avenue', points: [VB_BR_ISL_W_B, { x: 1740, y: 1980 }, VB_BR_AIR_W_A] },
    { id: 'vb-i-v', tier: 'avenue', points: [snapToNearest({ x: 1740, y: 1720 }, vbI), { x: 1740, y: 1980 }, snapToNearest({ x: 1740, y: 2300 }, vbI)] },
    { id: 'vb-i-d', tier: 'local', points: [VB_BR_ISL_E_A, { x: 1740, y: 1980 }] },

    // Airport Island terminal crossroad
    { id: 'vb-a-h', tier: 'arterial', points: [VB_BR_AIR_W_B, { x: 2900, y: 2140 }, snapToNearest({ x: 3360, y: 2140 }, vbA)] },
    { id: 'vb-a-v', tier: 'arterial', points: [VB_BR_AIR_N_B, { x: 2900, y: 2140 }, snapToNearest({ x: 2900, y: 2370 }, vbA)] },
  ],
  starterStops: [
    { name: 'Northridge Plaza', districtId: 'vb-northridge', pos: { x: 980, y: 580 } },
    { name: 'Market Quay', districtId: 'vb-market', pos: { x: 980, y: 1560 } },
  ],
  ferryStarterStops: [
    { name: 'West Bank Pier', districtId: 'vb-core', pos: { x: 1560, y: 1180 } },
    { name: 'East Docks Pier', districtId: 'vb-docks', pos: { x: 2080, y: 1160 } },
  ],
  metroStarterStop: { name: 'Bayview Metro', districtId: 'vb-bayview', pos: { x: 2440, y: 580 } },
  cableStarterStops: [
    { name: 'Botanic Terminal', districtId: 'vb-westbotanic', pos: { x: 390, y: 1080 } },
    { name: 'Harbor Overlook', districtId: 'vb-harborisle', pos: { x: 1740, y: 1980 } },
  ],
  elevatedStarterStop: { name: 'East Docks Rail', districtId: 'vb-docks', pos: { x: 2440, y: 1080 } },
  waterDecorPaths: [
    [{ x: 200, y: 2520 }, { x: 1400, y: 2540 }],
    [{ x: 2000, y: 1690 }, { x: 2500, y: 1720 }],
  ],
  pierRects: [
    { x: 1620, y: 1180, w: 48, h: 16, angle: 0 },
    { x: 2020, y: 1160, w: 48, h: 16, angle: Math.PI },
  ],
};

// =====================================================================
// 2. AURELIA CROSSING — 3600x2600 Venetian Lagoon 5-Island Archipelago
// =====================================================================
const AC_NORTH = chaikinClosed(
  [
    { x: 220, y: 210 },
    { x: 1800, y: 170 },
    { x: 3320, y: 220 },
    { x: 3440, y: 560 },
    { x: 3180, y: 800 },
    { x: 2200, y: 780 },
    { x: 1220, y: 820 },
    { x: 380, y: 800 },
    { x: 170, y: 520 },
  ],
  2
);
const AC_NORTH_RING = closedRoad('ac-north-ring', polyInset(AC_NORTH, 64), 'highway', 2);

const AC_SOUTH = chaikinClosed(
  [
    { x: 240, y: 1790 },
    { x: 1240, y: 1760 },
    { x: 2320, y: 1790 },
    { x: 3260, y: 1760 },
    { x: 3440, y: 2060 },
    { x: 3340, y: 2390 },
    { x: 2200, y: 2440 },
    { x: 1120, y: 2420 },
    { x: 240, y: 2360 },
    { x: 160, y: 2060 },
  ],
  2
);
const AC_SOUTH_RING = closedRoad('ac-south-ring', polyInset(AC_SOUTH, 64), 'highway', 2);

const AC_SANMARCO = chaikinClosed(
  [
    { x: 560, y: 1020 },
    { x: 1020, y: 940 },
    { x: 1440, y: 1060 },
    { x: 1500, y: 1320 },
    { x: 1360, y: 1560 },
    { x: 940, y: 1600 },
    { x: 540, y: 1480 },
    { x: 480, y: 1240 },
  ],
  2
);
const AC_SM_RING = closedRoad('ac-sm-ring', polyInset(AC_SANMARCO, 58), 'arterial', 2);

const AC_DELTA = chaikinClosed(
  [
    { x: 1780, y: 1020 },
    { x: 2200, y: 960 },
    { x: 2540, y: 1120 },
    { x: 2560, y: 1380 },
    { x: 2360, y: 1580 },
    { x: 1920, y: 1580 },
    { x: 1700, y: 1360 },
  ],
  2
);
const AC_DELTA_RING = closedRoad('ac-delta-ring', polyInset(AC_DELTA, 58), 'arterial', 2);

const AC_GLASS = chaikinClosed(
  [
    { x: 2820, y: 1040 },
    { x: 3220, y: 990 },
    { x: 3420, y: 1220 },
    { x: 3360, y: 1490 },
    { x: 3020, y: 1580 },
    { x: 2760, y: 1420 },
    { x: 2740, y: 1200 },
  ],
  2
);
const AC_GLASS_RING = closedRoad('ac-glass-ring', polyInset(AC_GLASS, 56), 'arterial', 2);

const acN = AC_NORTH_RING.points;
const acS = AC_SOUTH_RING.points;
const acM = AC_SM_RING.points;
const acD = AC_DELTA_RING.points;
const acG = AC_GLASS_RING.points;

const AC_BR_SM_N_A = snapToNearest({ x: 1000, y: 740 }, acN);
const AC_BR_SM_N_B = snapToNearest({ x: 1000, y: 1010 }, acM);
const AC_BR_SM_S_A = snapToNearest({ x: 1000, y: 1530 }, acM);
const AC_BR_SM_S_B = snapToNearest({ x: 1000, y: 1840 }, acS);
const AC_BR_MD_A = snapToNearest({ x: 1440, y: 1280 }, acM);
const AC_BR_MD_B = snapToNearest({ x: 1760, y: 1280 }, acD);
const AC_BR_DL_N_A = snapToNearest({ x: 2140, y: 720 }, acN);
const AC_BR_DL_N_B = snapToNearest({ x: 2140, y: 1020 }, acD);
const AC_BR_DL_S_A = snapToNearest({ x: 2140, y: 1520 }, acD);
const AC_BR_DL_S_B = snapToNearest({ x: 2140, y: 1850 }, acS);
const AC_BR_DG_A = snapToNearest({ x: 2500, y: 1280 }, acD);
const AC_BR_DG_B = snapToNearest({ x: 2800, y: 1280 }, acG);
const AC_BR_GL_N_A = snapToNearest({ x: 3080, y: 740 }, acN);
const AC_BR_GL_N_B = snapToNearest({ x: 3080, y: 1050 }, acG);
const AC_BR_GL_S_A = snapToNearest({ x: 3080, y: 1520 }, acG);
const AC_BR_GL_S_B = snapToNearest({ x: 3080, y: 1840 }, acS);

export const AURELIA_CROSSING: CityDef = {
  id: 'aurelia-crossing',
  name: 'Aurelia Crossing',
  regionLabel: 'Grand Canal Lagoon',
  subtitle: 'Five terracotta lagoon islands, 8 arched bridges & Grand Cruise Port.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
  hubPos: { x: 1000, y: 1280 },
  hubName: 'Grand Piazza Hub',
  hubDistrictId: 'ac-sanmarco',
  seed: 918273,
  waterShallowPolygons: [
    inflatePoly(AC_NORTH, 0, 0, 1.07),
    inflatePoly(AC_SOUTH, 0, 0, 1.07),
    inflatePoly(AC_SANMARCO, 0, 0, 1.14),
    inflatePoly(AC_DELTA, 0, 0, 1.14),
    inflatePoly(AC_GLASS, 0, 0, 1.14),
  ],
  waterDeepPaths: [
    sampleQuadCurve({ x: 120, y: 900 }, { x: 1800, y: 880 }, { x: 3480, y: 900 }, 10),
    sampleQuadCurve({ x: 120, y: 1680 }, { x: 1800, y: 1700 }, { x: 3480, y: 1680 }, 10),
  ],
  landPolygons: [AC_NORTH, AC_SOUTH, AC_SANMARCO, AC_DELTA, AC_GLASS],
  elevationContours: [
    polyInset(AC_NORTH, 140),
    polyInset(AC_SOUTH, 140),
    polyInset(AC_SANMARCO, 120),
  ],
  parks: [
    { id: 'ac-pk-bell', name: 'Loggia Gardens', polygon: chaikinClosed(rectPoly(1340, 320, 1680, 560), 2) },
    { id: 'ac-pk-marco', name: 'Piazza Green', polygon: chaikinClosed(rectPoly(720, 1140, 880, 1340), 2) },
    { id: 'ac-pk-cypress', name: 'Cypress Grove', polygon: chaikinClosed(rectPoly(380, 1980, 680, 2240), 2) },
  ],
  districts: [
    // 4 Starter Unlocked Core Districts
    { id: 'ac-sanmarco', name: 'San Marco Isle', kind: 'core', polygon: rectPoly(420, 900, 1580, 1640), demandDensity: 1.75, blockDensity: 0.9, baseHeight: 0.92, labelPos: { x: 1000, y: 1120 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'ac-belltower', name: 'Bell Tower', kind: 'historic', polygon: rectPoly(120, 140, 1420, 860), demandDensity: 1.4, blockDensity: 0.74, baseHeight: 0.62, labelPos: { x: 960, y: 460 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'ac-cypress', name: 'Cypress Estates', kind: 'residential', polygon: rectPoly(120, 1720, 1360, 2480), demandDensity: 1.3, blockDensity: 0.66, baseHeight: 0.48, labelPos: { x: 940, y: 2100 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'ac-delta', name: 'Delta Exchange', kind: 'market', polygon: rectPoly(1620, 900, 2640, 1640), demandDensity: 1.55, blockDensity: 0.84, baseHeight: 0.78, labelPos: { x: 2140, y: 1160 }, starterUnlocked: true, unlockCost: 0 },
    // 8 Unlockable Outer Districts
    { id: 'ac-loggia', name: 'Civic Loggia', kind: 'historic', polygon: rectPoly(1420, 140, 2140, 860), demandDensity: 1.35, blockDensity: 0.72, baseHeight: 0.64, labelPos: { x: 1840, y: 480 }, unlockCost: 500 },
    { id: 'ac-southfoundry', name: 'South Foundry', kind: 'industrial', polygon: rectPoly(1360, 1720, 2040, 2480), demandDensity: 1.25, blockDensity: 0.62, baseHeight: 0.5, labelPos: { x: 1680, y: 2100 }, unlockCost: 1000 },
    { id: 'ac-university', name: 'University Cloister', kind: 'campus', polygon: rectPoly(2140, 140, 2860, 860), demandDensity: 1.45, blockDensity: 0.68, baseHeight: 0.6, labelPos: { x: 2500, y: 480 }, unlockCost: 1500 },
    { id: 'ac-terrace', name: 'Lagoon Terrace', kind: 'residential', polygon: rectPoly(2040, 1720, 2680, 2480), demandDensity: 1.3, blockDensity: 0.6, baseHeight: 0.46, labelPos: { x: 2360, y: 2100 }, unlockCost: 2000 },
    { id: 'ac-glassislet', name: 'Glassworks Isle', kind: 'market', polygon: rectPoly(2660, 920, 3480, 1640), demandDensity: 1.5, blockDensity: 0.78, baseHeight: 0.72, labelPos: { x: 3080, y: 1200 }, unlockCost: 3500 },
    { id: 'ac-arsenal', name: 'Arsenal Point', kind: 'industrial', polygon: rectPoly(2860, 140, 3480, 860), demandDensity: 1.3, blockDensity: 0.58, baseHeight: 0.54, labelPos: { x: 3120, y: 480 }, unlockCost: 5000 },
    { id: 'ac-westcanal', name: 'Canal Gate', kind: 'residential', polygon: rectPoly(120, 1720, 460, 2480), demandDensity: 1.1, blockDensity: 0.46, baseHeight: 0.36, labelPos: { x: 360, y: 1920 }, unlockCost: 7500 },
    { id: 'ac-cruiseport', name: 'Grand Cruise Port', kind: 'core', polygon: rectPoly(2680, 1720, 3480, 2480), demandDensity: 1.7, blockDensity: 0.52, baseHeight: 0.66, labelPos: { x: 3080, y: 2300 }, unlockCost: 10000 },
  ],
  landmarks: [
    { id: 'ac-lm-cathedral', name: 'San Marco Dome', kind: 'cathedral', pos: { x: 1000, y: 1120 }, radius: 190, demandBonus: 0.34 },
    { id: 'ac-lm-market', name: 'Rialto Vault', kind: 'market-hall', pos: { x: 2140, y: 1160 }, radius: 185, demandBonus: 0.32 },
    { id: 'ac-lm-campus', name: 'Aurelia Cloister', kind: 'campus', pos: { x: 2520, y: 490 }, radius: 195, demandBonus: 0.3 },
    { id: 'ac-lm-citadel', name: 'Arsenal Keep', kind: 'citadel', pos: { x: 3120, y: 490 }, radius: 185, demandBonus: 0.28 },
    { id: 'ac-lm-stadium', name: 'Regatta Bowl', kind: 'stadium', pos: { x: 1680, y: 2100 }, radius: 205, demandBonus: 0.35 },
    { id: 'ac-lm-lighthouse', name: 'Glassworks Beacon', kind: 'lighthouse', pos: { x: 3200, y: 1280 }, radius: 170, demandBonus: 0.28 },
  ],
  gateway: {
    kind: 'cruise-port',
    name: 'Aurelia Cruise Port',
    pos: { x: 3080, y: 2060 },
    districtId: 'ac-cruiseport',
    unlockCost: 2500,
  },
  bridges: [
    { id: 'ac-br-sm-n', name: 'Rialto North Span', from: AC_BR_SM_N_A, to: AC_BR_SM_N_B, width: 22, style: 'arch' },
    { id: 'ac-br-sm-s', name: 'Rialto South Span', from: AC_BR_SM_S_A, to: AC_BR_SM_S_B, width: 22, style: 'arch' },
    { id: 'ac-br-md', name: 'Grand Canal Link', from: AC_BR_MD_A, to: AC_BR_MD_B, width: 20, style: 'arch' },
    { id: 'ac-br-dl-n', name: 'University Bridge', from: AC_BR_DL_N_A, to: AC_BR_DL_N_B, width: 22, style: 'suspension' },
    { id: 'ac-br-dl-s', name: 'Lagoon Viaduct', from: AC_BR_DL_S_A, to: AC_BR_DL_S_B, width: 22, style: 'viaduct' },
    { id: 'ac-br-dg', name: 'Artisan Arch', from: AC_BR_DG_A, to: AC_BR_DG_B, width: 18, style: 'arch' },
    { id: 'ac-br-gl-n', name: 'Arsenal Sea Span', from: AC_BR_GL_N_A, to: AC_BR_GL_N_B, width: 20, style: 'cable-stayed' },
    { id: 'ac-br-gl-s', name: 'Cruise Port Bridge', from: AC_BR_GL_S_A, to: AC_BR_GL_S_B, width: 24, style: 'cable-stayed' },
  ],
  roads: [
    AC_NORTH_RING,
    AC_SOUTH_RING,
    AC_SM_RING,
    AC_DELTA_RING,
    AC_GLASS_RING,
    // North Island grid
    { id: 'ac-n-mid', tier: 'highway', points: [snapToNearest({ x: 260, y: 490 }, acN), { x: 1000, y: 490 }, { x: 1700, y: 490 }, { x: 2140, y: 490 }, { x: 3080, y: 490 }, snapToNearest({ x: 3360, y: 490 }, acN)] },
    { id: 'ac-n-v1', tier: 'arterial', points: [snapToNearest({ x: 1000, y: 240 }, acN), { x: 1000, y: 490 }, AC_BR_SM_N_A] },
    { id: 'ac-n-v2', tier: 'arterial', points: [snapToNearest({ x: 2140, y: 240 }, acN), { x: 2140, y: 490 }, AC_BR_DL_N_A] },
    { id: 'ac-n-v3', tier: 'arterial', points: [snapToNearest({ x: 3080, y: 260 }, acN), { x: 3080, y: 490 }, AC_BR_GL_N_A] },
    // South Island grid
    { id: 'ac-s-mid', tier: 'highway', points: [snapToNearest({ x: 260, y: 2060 }, acS), { x: 1000, y: 2060 }, { x: 2140, y: 2060 }, { x: 3080, y: 2060 }, snapToNearest({ x: 3360, y: 2060 }, acS)] },
    { id: 'ac-s-v1', tier: 'arterial', points: [AC_BR_SM_S_B, { x: 1000, y: 2060 }, snapToNearest({ x: 1000, y: 2360 }, acS)] },
    { id: 'ac-s-v2', tier: 'arterial', points: [AC_BR_DL_S_B, { x: 2140, y: 2060 }, snapToNearest({ x: 2140, y: 2360 }, acS)] },
    { id: 'ac-s-v3', tier: 'arterial', points: [AC_BR_GL_S_B, { x: 3080, y: 2060 }, snapToNearest({ x: 3080, y: 2350 }, acS)] },
    // San Marco Isle cross
    { id: 'ac-sm-h', tier: 'arterial', points: [snapToNearest({ x: 560, y: 1280 }, acM), { x: 1000, y: 1280 }, AC_BR_MD_A] },
    { id: 'ac-sm-v', tier: 'arterial', points: [AC_BR_SM_N_B, { x: 1000, y: 1280 }, AC_BR_SM_S_A] },
    // Delta Isle cross
    { id: 'ac-dl-h', tier: 'arterial', points: [AC_BR_MD_B, { x: 2140, y: 1280 }, AC_BR_DG_A] },
    { id: 'ac-dl-v', tier: 'arterial', points: [AC_BR_DL_N_B, { x: 2140, y: 1280 }, AC_BR_DL_S_A] },
    // Glassworks Isle cross
    { id: 'ac-gl-h', tier: 'avenue', points: [AC_BR_DG_B, { x: 3080, y: 1280 }, snapToNearest({ x: 3360, y: 1280 }, acG)] },
    { id: 'ac-gl-v', tier: 'avenue', points: [AC_BR_GL_N_B, { x: 3080, y: 1280 }, AC_BR_GL_S_A] },
  ],
  starterStops: [
    { name: 'Bell Tower Plaza', districtId: 'ac-belltower', pos: { x: 1000, y: 490 } },
    { name: 'Cypress Square', districtId: 'ac-cypress', pos: { x: 1000, y: 2060 } },
  ],
  ferryStarterStops: [
    { name: 'San Marco Quay', districtId: 'ac-sanmarco', pos: { x: 1380, y: 1160 } },
    { name: 'Delta West Quay', districtId: 'ac-delta', pos: { x: 1820, y: 1160 } },
  ],
  metroStarterStop: { name: 'Delta Metro', districtId: 'ac-delta', pos: { x: 2140, y: 1280 } },
  cableStarterStops: [
    { name: 'Loggia Cable', districtId: 'ac-loggia', pos: { x: 1700, y: 490 } },
    { name: 'Delta Ridge', districtId: 'ac-delta', pos: { x: 2140, y: 1280 } },
  ],
  elevatedStarterStop: { name: 'Glassworks Rail', districtId: 'ac-glassislet', pos: { x: 3080, y: 1280 } },
  waterDecorPaths: [
    [{ x: 200, y: 900 }, { x: 1600, y: 900 }],
    [{ x: 1900, y: 1690 }, { x: 3300, y: 1690 }],
  ],
  pierRects: [
    { x: 1460, y: 1120, w: 46, h: 16, angle: 0 },
    { x: 1740, y: 1120, w: 46, h: 16, angle: Math.PI },
  ],
};

// =====================================================================
// 3. MONTCLAIR BASIN — 3600x2600 True Alpine Horseshoe Island + 2 Islets
// Completely surrounded by glacier lake water on ALL 4 sides. Zero empty slabs!
// =====================================================================
const MC_LAND = chaikinClosed(
  [
    { x: 220, y: 200 },
    { x: 1840, y: 160 },
    { x: 3340, y: 210 },
    { x: 3440, y: 500 },
    { x: 3360, y: 740 },
    { x: 2660, y: 730 },
    { x: 1780, y: 740 },
    { x: 1220, y: 860 },
    { x: 1060, y: 1120 },
    { x: 1060, y: 1480 },
    { x: 1240, y: 1740 },
    { x: 1820, y: 1840 },
    { x: 2660, y: 1840 },
    { x: 3360, y: 1860 },
    { x: 3440, y: 2140 },
    { x: 3320, y: 2410 },
    { x: 1800, y: 2450 },
    { x: 240, y: 2380 },
    { x: 150, y: 1800 },
    { x: 150, y: 760 },
  ],
  2
);
const MC_LAND_RING = closedRoad('mc-main-ring', polyInset(MC_LAND, 64), 'highway', 2);

const MC_CHAPEL = chaikinClosed(
  [
    { x: 1580, y: 1060 },
    { x: 1920, y: 980 },
    { x: 2240, y: 1100 },
    { x: 2280, y: 1360 },
    { x: 2080, y: 1540 },
    { x: 1680, y: 1540 },
    { x: 1500, y: 1300 },
  ],
  2
);
const MC_CHAPEL_RING = closedRoad('mc-chapel-ring', polyInset(MC_CHAPEL, 58), 'arterial', 2);

const MC_GLACIER = chaikinClosed(
  [
    { x: 2620, y: 1060 },
    { x: 2980, y: 1000 },
    { x: 3260, y: 1160 },
    { x: 3280, y: 1420 },
    { x: 3060, y: 1560 },
    { x: 2680, y: 1520 },
    { x: 2540, y: 1290 },
  ],
  2
);
const MC_GLACIER_RING = closedRoad('mc-glacier-ring', polyInset(MC_GLACIER, 56), 'arterial', 2);

const mcM = MC_LAND_RING.points;
const mcC = MC_CHAPEL_RING.points;
const mcG = MC_GLACIER_RING.points;

const MC_BR_CH_N_A = snapToNearest({ x: 1900, y: 690 }, mcM);
const MC_BR_CH_N_B = snapToNearest({ x: 1900, y: 1040 }, mcC);
const MC_BR_CH_S_A = snapToNearest({ x: 1900, y: 1480 }, mcC);
const MC_BR_CH_S_B = snapToNearest({ x: 1900, y: 1900 }, mcM);
const MC_BR_CH_W_A = snapToNearest({ x: 1120, y: 1280 }, mcM);
const MC_BR_CH_W_B = snapToNearest({ x: 1560, y: 1280 }, mcC);
const MC_BR_CG_A = snapToNearest({ x: 2220, y: 1280 }, mcC);
const MC_BR_CG_B = snapToNearest({ x: 2600, y: 1280 }, mcG);
const MC_BR_GL_N_A = snapToNearest({ x: 2940, y: 680 }, mcM);
const MC_BR_GL_N_B = snapToNearest({ x: 2940, y: 1060 }, mcG);
const MC_BR_GL_S_A = snapToNearest({ x: 2940, y: 1500 }, mcG);
const MC_BR_GL_S_B = snapToNearest({ x: 2940, y: 1910 }, mcM);

export const MONTCLAIR_BASIN: CityDef = {
  id: 'montclair-basin',
  name: 'Montclair Basin',
  regionLabel: 'Alpine Horseshoe Lake',
  subtitle: 'C-shaped glacial island, twin forested islets, 6 bridges & Euro-Rail Terminal.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
  hubPos: { x: 640, y: 1280 },
  hubName: 'West Quay Central',
  hubDistrictId: 'mc-westquay',
  seed: 314159,
  waterShallowPolygons: [
    inflatePoly(MC_LAND, 0, 0, 1.05),
    inflatePoly(MC_CHAPEL, 0, 0, 1.15),
    inflatePoly(MC_GLACIER, 0, 0, 1.15),
  ],
  waterDeepPaths: [
    sampleQuadCurve({ x: 1320, y: 1280 }, { x: 2300, y: 880 }, { x: 3500, y: 920 }, 10),
    sampleQuadCurve({ x: 1320, y: 1280 }, { x: 2300, y: 1680 }, { x: 3500, y: 1640 }, 10),
  ],
  landPolygons: [MC_LAND, MC_CHAPEL, MC_GLACIER],
  elevationContours: [
    polyInset(MC_CHAPEL, 110),
    polyInset(MC_GLACIER, 110),
  ],
  parks: [
    { id: 'mc-pk-pine', name: 'Sprucewood Reserve', polygon: chaikinClosed(rectPoly(260, 320, 560, 620), 2) },
    { id: 'mc-pk-chapel', name: 'Chapel Grove', polygon: chaikinClosed(rectPoly(1780, 1180, 2020, 1380), 2) },
    { id: 'mc-pk-meadow', name: 'Alpine Meadow', polygon: chaikinClosed(rectPoly(260, 1980, 580, 2240), 2) },
  ],
  districts: [
    // 4 Starter Unlocked Core Districts
    { id: 'mc-westquay', name: 'West Quay Core', kind: 'core', polygon: rectPoly(120, 860, 1140, 1680), demandDensity: 1.75, blockDensity: 0.9, baseHeight: 0.92, labelPos: { x: 640, y: 1080 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'mc-pinecrest', name: 'Pinecrest Pass', kind: 'residential', polygon: rectPoly(120, 140, 1280, 860), demandDensity: 1.3, blockDensity: 0.62, baseHeight: 0.46, labelPos: { x: 860, y: 460 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'mc-southwest', name: 'Southwest Quay', kind: 'market', polygon: rectPoly(120, 1680, 1280, 2480), demandDensity: 1.4, blockDensity: 0.72, baseHeight: 0.56, labelPos: { x: 860, y: 2100 }, starterUnlocked: true, unlockCost: 0 },
    { id: 'mc-summit', name: 'Summit Ridge', kind: 'campus', polygon: rectPoly(1280, 140, 2140, 860), demandDensity: 1.35, blockDensity: 0.64, baseHeight: 0.52, labelPos: { x: 1700, y: 460 }, starterUnlocked: true, unlockCost: 0 },
    // 8 Unlockable Outer Districts
    { id: 'mc-valley', name: 'Valley Station', kind: 'market', polygon: rectPoly(1280, 1700, 2140, 2480), demandDensity: 1.35, blockDensity: 0.66, baseHeight: 0.52, labelPos: { x: 1700, y: 2100 }, unlockCost: 500 },
    { id: 'mc-watch', name: 'Watchmaker Town', kind: 'historic', polygon: rectPoly(2140, 140, 2860, 860), demandDensity: 1.45, blockDensity: 0.76, baseHeight: 0.66, labelPos: { x: 2500, y: 460 }, unlockCost: 1000 },
    { id: 'mc-depot', name: 'Glacier Depot', kind: 'industrial', polygon: rectPoly(2140, 1700, 2860, 2480), demandDensity: 1.3, blockDensity: 0.62, baseHeight: 0.48, labelPos: { x: 2500, y: 2100 }, unlockCost: 1500 },
    { id: 'mc-chapelislet', name: 'Chapel Islet', kind: 'historic', polygon: rectPoly(1440, 920, 2360, 1620), demandDensity: 1.5, blockDensity: 0.74, baseHeight: 0.68, labelPos: { x: 1900, y: 1420 }, unlockCost: 2500 },
    { id: 'mc-glacier', name: 'Glacier Islet', kind: 'campus', polygon: rectPoly(2480, 940, 3360, 1620), demandDensity: 1.45, blockDensity: 0.66, baseHeight: 0.6, labelPos: { x: 2940, y: 1420 }, unlockCost: 4000 },
    { id: 'mc-eastmeadow', name: 'East Meadow', kind: 'residential', polygon: rectPoly(2860, 1700, 3480, 2480), demandDensity: 1.15, blockDensity: 0.48, baseHeight: 0.38, labelPos: { x: 3120, y: 2100 }, unlockCost: 6000 },
    { id: 'mc-eurorail', name: 'Euro-Rail Hub', kind: 'core', polygon: rectPoly(2860, 140, 3480, 860), demandDensity: 1.7, blockDensity: 0.54, baseHeight: 0.68, labelPos: { x: 3140, y: 580 }, unlockCost: 8500 },
    { id: 'mc-chalet', name: 'Alpine Slopes', kind: 'residential', polygon: rectPoly(120, 2000, 560, 2480), demandDensity: 1.05, blockDensity: 0.38, baseHeight: 0.34, labelPos: { x: 380, y: 2260 }, unlockCost: 10000 },
  ],
  landmarks: [
    { id: 'mc-lm-cathedral', name: 'Chapel Spire', kind: 'cathedral', pos: { x: 1900, y: 1280 }, radius: 185, demandBonus: 0.34 },
    { id: 'mc-lm-obs', name: 'Glacier Observatory', kind: 'observatory', pos: { x: 2940, y: 1280 }, radius: 190, demandBonus: 0.32 },
    { id: 'mc-lm-market', name: 'West Quay Hall', kind: 'market-hall', pos: { x: 640, y: 1520 }, radius: 180, demandBonus: 0.3 },
    { id: 'mc-lm-citadel', name: 'Watchmaker Guild', kind: 'citadel', pos: { x: 2500, y: 460 }, radius: 185, demandBonus: 0.3 },
    { id: 'mc-lm-stadium', name: 'Basin Velodrome', kind: 'stadium', pos: { x: 1700, y: 2100 }, radius: 200, demandBonus: 0.35 },
    { id: 'mc-lm-campus', name: 'Alpine Institute', kind: 'campus', pos: { x: 960, y: 460 }, radius: 190, demandBonus: 0.28 },
  ],
  gateway: {
    kind: 'euro-rail',
    name: 'Montclair Euro-Rail',
    pos: { x: 3140, y: 460 },
    districtId: 'mc-eurorail',
    unlockCost: 2500,
  },
  bridges: [
    { id: 'mc-br-ch-w', name: 'West Lake Causeway', from: MC_BR_CH_W_A, to: MC_BR_CH_W_B, width: 22, style: 'arch' },
    { id: 'mc-br-ch-n', name: 'Chapel North Span', from: MC_BR_CH_N_A, to: MC_BR_CH_N_B, width: 22, style: 'suspension' },
    { id: 'mc-br-ch-s', name: 'Chapel South Span', from: MC_BR_CH_S_A, to: MC_BR_CH_S_B, width: 22, style: 'viaduct' },
    { id: 'mc-br-cg', name: 'Islet Footbridge', from: MC_BR_CG_A, to: MC_BR_CG_B, width: 18, style: 'arch' },
    { id: 'mc-br-gl-n', name: 'Glacier North Span', from: MC_BR_GL_N_A, to: MC_BR_GL_N_B, width: 22, style: 'cable-stayed' },
    { id: 'mc-br-gl-s', name: 'Glacier South Span', from: MC_BR_GL_S_A, to: MC_BR_GL_S_B, width: 22, style: 'cable-stayed' },
  ],
  roads: [
    MC_LAND_RING,
    MC_CHAPEL_RING,
    MC_GLACIER_RING,
    // North Ridge highway
    { id: 'mc-n-hwy', tier: 'highway', points: [snapToNearest({ x: 240, y: 460 }, mcM), { x: 640, y: 460 }, { x: 1900, y: 460 }, { x: 2940, y: 460 }, { x: 3140, y: 460 }, snapToNearest({ x: 3360, y: 460 }, mcM)] },
    // South Ridge highway
    { id: 'mc-s-hwy', tier: 'highway', points: [snapToNearest({ x: 240, y: 2100 }, mcM), { x: 640, y: 2100 }, { x: 1900, y: 2100 }, { x: 2940, y: 2100 }, snapToNearest({ x: 3360, y: 2100 }, mcM)] },
    // West Core main spine
    { id: 'mc-w-v', tier: 'highway', points: [snapToNearest({ x: 640, y: 240 }, mcM), { x: 640, y: 460 }, { x: 640, y: 1280 }, { x: 640, y: 2100 }, snapToNearest({ x: 640, y: 2360 }, mcM)] },
    { id: 'mc-w-h', tier: 'arterial', points: [snapToNearest({ x: 220, y: 1280 }, mcM), { x: 640, y: 1280 }, MC_BR_CH_W_A] },
    { id: 'mc-w-h2', tier: 'avenue', points: [snapToNearest({ x: 220, y: 920 }, mcM), { x: 640, y: 920 }, snapToNearest({ x: 1080, y: 920 }, mcM)] },
    { id: 'mc-w-h3', tier: 'avenue', points: [snapToNearest({ x: 220, y: 1640 }, mcM), { x: 640, y: 1640 }, snapToNearest({ x: 1120, y: 1640 }, mcM)] },
    // Bridge connectors straight into highways
    { id: 'mc-c-n1', tier: 'arterial', points: [snapToNearest({ x: 1900, y: 240 }, mcM), { x: 1900, y: 460 }, MC_BR_CH_N_A] },
    { id: 'mc-c-s1', tier: 'arterial', points: [MC_BR_CH_S_B, { x: 1900, y: 2100 }, snapToNearest({ x: 1900, y: 2380 }, mcM)] },
    { id: 'mc-c-n2', tier: 'arterial', points: [snapToNearest({ x: 2940, y: 260 }, mcM), { x: 2940, y: 460 }, MC_BR_GL_N_A] },
    { id: 'mc-c-s2', tier: 'arterial', points: [MC_BR_GL_S_B, { x: 2940, y: 2100 }, snapToNearest({ x: 2940, y: 2360 }, mcM)] },
    // Chapel Islet cross
    { id: 'mc-ch-h', tier: 'avenue', points: [MC_BR_CH_W_B, { x: 1900, y: 1280 }, MC_BR_CG_A] },
    { id: 'mc-ch-v', tier: 'avenue', points: [MC_BR_CH_N_B, { x: 1900, y: 1280 }, MC_BR_CH_S_A] },
    // Glacier Islet cross
    { id: 'mc-gl-h', tier: 'avenue', points: [MC_BR_CG_B, { x: 2940, y: 1280 }, snapToNearest({ x: 3210, y: 1280 }, mcG)] },
    { id: 'mc-gl-v', tier: 'avenue', points: [MC_BR_GL_N_B, { x: 2940, y: 1280 }, MC_BR_GL_S_A] },
  ],
  starterStops: [
    { name: 'Pinecrest Plaza', districtId: 'mc-pinecrest', pos: { x: 640, y: 460 } },
    { name: 'Southwest Square', districtId: 'mc-southwest', pos: { x: 640, y: 2100 } },
  ],
  ferryStarterStops: [
    { name: 'West Shore Pier', districtId: 'mc-westquay', pos: { x: 1060, y: 1120 } },
    { name: 'Chapel Pier', districtId: 'mc-chapelislet', pos: { x: 1580, y: 1120 } },
  ],
  metroStarterStop: { name: 'Chapel Metro', districtId: 'mc-chapelislet', pos: { x: 1900, y: 1280 } },
  cableStarterStops: [
    { name: 'Summit Gondola', districtId: 'mc-summit', pos: { x: 1900, y: 460 } },
    { name: 'Glacier Point', districtId: 'mc-glacier', pos: { x: 2940, y: 1280 } },
  ],
  elevatedStarterStop: { name: 'Watchmaker Rail', districtId: 'mc-watch', pos: { x: 2500, y: 460 } },
  waterDecorPaths: [
    [{ x: 1380, y: 1280 }, { x: 1480, y: 1280 }],
    [{ x: 2340, y: 1280 }, { x: 2500, y: 1280 }],
  ],
  pierRects: [
    { x: 1060, y: 1120, w: 46, h: 16, angle: 0 },
    { x: 1580, y: 1120, w: 46, h: 16, angle: Math.PI },
  ],
};

export const CITIES: Record<CityId, CityDef> = {
  'vespera-bay': VESPERA_BAY,
  'aurelia-crossing': AURELIA_CROSSING,
  'montclair-basin': MONTCLAIR_BASIN,
};

export const CITY_LIST: CityDef[] = [VESPERA_BAY, AURELIA_CROSSING, MONTCLAIR_BASIN];

export function getCityDef(id: CityId): CityDef {
  return CITIES[id] ?? VESPERA_BAY;
}
