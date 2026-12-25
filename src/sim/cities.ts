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

function curvedSeg(a: Vec2, b: Vec2, bendPx: number, steps = 5): Vec2[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ctrl: Vec2 = {
    x: (a.x + b.x) * 0.5 + (-dy / len) * bendPx,
    y: (a.y + b.y) * 0.5 + (dx / len) * bendPx,
  };
  return sampleQuadCurve(a, ctrl, b, steps);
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
const VB_ISLAND_RING = closedRoad('vb-island-ring', polyInset(VB_ISLAND, 64), 'local', 2);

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
  parks: [
    { id: 'vb-park-botanic', name: 'Botanic Gardens', polygon: chaikinClosed(rectPoly(300, 900, 560, 1280), 2) },
    { id: 'vb-park-harbor', name: 'Harbor Green', polygon: chaikinClosed(rectPoly(1580, 1860, 1890, 2140), 2) },
    { id: 'vb-park-tech', name: 'Estuary Commons', polygon: chaikinClosed(rectPoly(2660, 320, 3000, 540), 2) },
    { id: 'vb-park-south', name: 'Seaside Dunes', polygon: chaikinClosed(rectPoly(300, 1980, 560, 2240), 2) },
  ],
  districts: [
    // 2 Starter Unlocked Core Districts (strictly non-overlapping!)
    { id: 'vb-core', name: 'Financial Core', kind: 'core', polygon: rectPoly(620, 140, 1660, 1340), demandDensity: 1.65, blockDensity: 0.88, baseHeight: 0.92, labelPos: { x: 1180, y: 740 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['vb-westbotanic', 'vb-market', 'vb-docks', 'vb-bayview'] },
    { id: 'vb-market', name: 'Market Quay', kind: 'market', polygon: rectPoly(120, 1340, 1260, 2480), demandDensity: 1.4, blockDensity: 0.72, baseHeight: 0.62, labelPos: { x: 760, y: 1860 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['vb-core', 'vb-westbotanic', 'vb-harborisle'] },
    // 5 Non-Overlapping Expansion Zones (adjacency unlocks!)
    { id: 'vb-westbotanic', name: 'Botanic West', kind: 'campus', polygon: rectPoly(120, 140, 620, 1340), demandDensity: 1.2, blockDensity: 0.52, baseHeight: 0.42, labelPos: { x: 380, y: 720 }, unlockCost: 600, adjacentDistrictIds: ['vb-core', 'vb-market'] },
    { id: 'vb-docks', name: 'East Docks', kind: 'market', polygon: rectPoly(1940, 820, 3480, 1640), demandDensity: 1.5, blockDensity: 0.76, baseHeight: 0.68, labelPos: { x: 2420, y: 1320 }, unlockCost: 1500, modeRestriction: 'no-metro', adjacentDistrictIds: ['vb-core', 'vb-bayview', 'vb-harborisle', 'vb-airport'] },
    { id: 'vb-harborisle', name: 'Harbor Island', kind: 'historic', polygon: rectPoly(1260, 1640, 2260, 2480), demandDensity: 1.4, blockDensity: 0.62, baseHeight: 0.56, labelPos: { x: 1740, y: 2240 }, unlockCost: 3000, modeRestriction: 'car-free', adjacentDistrictIds: ['vb-market', 'vb-docks', 'vb-airport'] },
    { id: 'vb-bayview', name: 'Bayview Tech', kind: 'campus', polygon: rectPoly(1940, 140, 3480, 820), demandDensity: 1.55, blockDensity: 0.72, baseHeight: 0.78, labelPos: { x: 2940, y: 460 }, unlockCost: 5500, adjacentDistrictIds: ['vb-core', 'vb-docks'] },
    { id: 'vb-airport', name: 'Airport Isle', kind: 'core', polygon: rectPoly(2260, 1640, 3480, 2480), demandDensity: 1.7, blockDensity: 0.36, baseHeight: 0.5, labelPos: { x: 2900, y: 2330 }, unlockCost: 9500, adjacentDistrictIds: ['vb-docks', 'vb-harborisle'] },
  ],
  landmarks: [
    { id: 'vb-lm-cathedral', name: 'St. Jude Opera', kind: 'opera-house', pos: { x: 740, y: 940 }, radius: 190, demandBonus: 0.3 },
    { id: 'vb-lm-stadium', name: 'Estuary Arena', kind: 'stadium', pos: { x: 2860, y: 1180 }, radius: 210, demandBonus: 0.38 },
    { id: 'vb-lm-lighthouse', name: 'Beacon Point', kind: 'lighthouse', pos: { x: 1860, y: 2140 }, radius: 170, demandBonus: 0.28 },
    { id: 'vb-lm-market', name: 'Grand Quay Hall', kind: 'market-hall', pos: { x: 860, y: 1660 }, radius: 185, demandBonus: 0.3 },
    { id: 'vb-lm-campus', name: 'Vespera Tech Spire', kind: 'tech-spire', pos: { x: 2360, y: 480 }, radius: 195, demandBonus: 0.34 },
    { id: 'vb-lm-obs', name: 'Botanic Conservatory', kind: 'botanical-dome', pos: { x: 400, y: 520 }, radius: 180, demandBonus: 0.28 },
  ],
  gateway: {
    kind: 'airport',
    name: 'Vespera Intl Airport',
    pos: { x: 2900, y: 2140 },
    districtId: 'vb-airport',
    unlockCost: 2500,
    edgeCorridor: [
      { x: 2620, y: 2140 },
      { x: 3600, y: 2140 },
    ],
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

    // Harbor Island car-free lanes
    { id: 'vb-i-h', tier: 'local', points: [VB_BR_ISL_W_B, { x: 1740, y: 1980 }, VB_BR_AIR_W_A] },
    { id: 'vb-i-v', tier: 'local', points: [snapToNearest({ x: 1740, y: 1720 }, vbI), { x: 1740, y: 1980 }, snapToNearest({ x: 1740, y: 2300 }, vbI)] },
    { id: 'vb-i-d', tier: 'local', points: [VB_BR_ISL_E_A, { x: 1740, y: 1980 }] },

    // Airport Island terminal crossroad
    { id: 'vb-a-h', tier: 'arterial', points: [VB_BR_AIR_W_B, { x: 2900, y: 2140 }, snapToNearest({ x: 3360, y: 2140 }, vbA)] },
    { id: 'vb-a-v', tier: 'arterial', points: [VB_BR_AIR_N_B, { x: 2900, y: 2140 }, snapToNearest({ x: 2900, y: 2370 }, vbA)] },
  ],
  starterStops: [
    { name: 'Northridge Plaza', districtId: 'vb-core', pos: { x: 980, y: 580 } },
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
  waterDecorPaths: [],
  pierRects: [
    { x: 1620, y: 1180, w: 48, h: 16, angle: 0 },
    { x: 2020, y: 1160, w: 48, h: 16, angle: Math.PI },
  ],
};

// =====================================================================
// 2. AURELIA CROSSING — 3600x2600 Organic Venetian Lagoon Archipelago
// Asymmetric northern crescent + diagonal S-curve southern peninsula +
// 3 varied-size lagoon islands + waterfront Grand Cruise Port facing open bay
// =====================================================================
const AC_NORTH = chaikinClosed(
  [
    { x: 180, y: 320 },
    { x: 460, y: 160 },
    { x: 1160, y: 140 },
    { x: 1860, y: 260 },
    { x: 2560, y: 340 },
    { x: 3260, y: 190 },
    { x: 3460, y: 420 },
    { x: 3340, y: 780 },
    { x: 2740, y: 900 },
    { x: 2140, y: 760 },
    { x: 1580, y: 800 },
    { x: 1140, y: 960 },
    { x: 660, y: 1000 },
    { x: 220, y: 820 },
  ],
  2
);
const AC_NORTH_RING = closedRoad('ac-north-ring', polyInset(AC_NORTH, 66), 'highway', 2);

const AC_SOUTH = chaikinClosed(
  [
    { x: 160, y: 1760 },
    { x: 620, y: 1640 },
    { x: 1180, y: 1820 },
    { x: 1780, y: 1740 },
    { x: 2360, y: 1840 },
    { x: 2940, y: 1620 },
    { x: 3380, y: 1740 },
    { x: 3320, y: 2140 },
    { x: 2860, y: 2280 },
    { x: 2260, y: 2440 },
    { x: 1460, y: 2380 },
    { x: 760, y: 2460 },
    { x: 220, y: 2320 },
    { x: 120, y: 2020 },
  ],
  2
);
const AC_SOUTH_RING = closedRoad('ac-south-ring', polyInset(AC_SOUTH, 66), 'highway', 2);

const AC_SANMARCO = chaikinClosed(
  [
    { x: 520, y: 1220 },
    { x: 960, y: 1080 },
    { x: 1380, y: 1180 },
    { x: 1460, y: 1440 },
    { x: 1260, y: 1640 },
    { x: 760, y: 1600 },
    { x: 460, y: 1420 },
  ],
  2
);
const AC_SM_RING = closedRoad('ac-sm-ring', polyInset(AC_SANMARCO, 56), 'arterial', 2);

const AC_DELTA = chaikinClosed(
  [
    { x: 1680, y: 1100 },
    { x: 2080, y: 940 },
    { x: 2480, y: 1100 },
    { x: 2520, y: 1400 },
    { x: 2260, y: 1620 },
    { x: 1820, y: 1560 },
    { x: 1640, y: 1320 },
  ],
  2
);
const AC_DELTA_RING = closedRoad('ac-delta-ring', polyInset(AC_DELTA, 56), 'local', 2);

const AC_GLASS = chaikinClosed(
  [
    { x: 2740, y: 1120 },
    { x: 3140, y: 1020 },
    { x: 3420, y: 1200 },
    { x: 3320, y: 1460 },
    { x: 2920, y: 1520 },
    { x: 2700, y: 1340 },
  ],
  2
);
const AC_GLASS_RING = closedRoad('ac-glass-ring', polyInset(AC_GLASS, 54), 'arterial', 2);

const acN = AC_NORTH_RING.points;
const acS = AC_SOUTH_RING.points;
const acM = AC_SM_RING.points;
const acD = AC_DELTA_RING.points;
const acG = AC_GLASS_RING.points;

const AC_BR_SM_N_A = snapToNearest({ x: 960, y: 920 }, acN);
const AC_BR_SM_N_B = snapToNearest({ x: 960, y: 1140 }, acM);
const AC_BR_SM_S_A = snapToNearest({ x: 960, y: 1560 }, acM);
const AC_BR_SM_S_B = snapToNearest({ x: 960, y: 1820 }, acS);
const AC_BR_MD_A = snapToNearest({ x: 1390, y: 1360 }, acM);
const AC_BR_MD_B = snapToNearest({ x: 1700, y: 1320 }, acD);
const AC_BR_DL_N_A = snapToNearest({ x: 2080, y: 740 }, acN);
const AC_BR_DL_N_B = snapToNearest({ x: 2080, y: 1000 }, acD);
const AC_BR_DL_S_A = snapToNearest({ x: 2080, y: 1540 }, acD);
const AC_BR_DL_S_B = snapToNearest({ x: 2080, y: 1820 }, acS);
const AC_BR_DG_A = snapToNearest({ x: 2440, y: 1300 }, acD);
const AC_BR_DG_B = snapToNearest({ x: 2760, y: 1280 }, acG);
const AC_BR_GL_N_A = snapToNearest({ x: 3060, y: 840 }, acN);
const AC_BR_GL_N_B = snapToNearest({ x: 3060, y: 1090 }, acG);
const AC_BR_GL_S_A = snapToNearest({ x: 3060, y: 1470 }, acG);
const AC_BR_GL_S_B = snapToNearest({ x: 3060, y: 1690 }, acS);

// Waterfront Cruise Port directly on the southern bay edge facing open water!
const AC_CRUISE_POS = snapToNearest({ x: 3060, y: 2150 }, acS);

export const AURELIA_CROSSING: CityDef = {
  id: 'aurelia-crossing',
  name: 'Aurelia Crossing',
  regionLabel: 'Grand Canal Lagoon',
  subtitle: 'Organic terracotta lagoon islands, 8 arched bridges & waterfront Cruise Port.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
  hubPos: { x: 960, y: 1360 },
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
    sampleQuadCurve({ x: 120, y: 1040 }, { x: 1800, y: 880 }, { x: 3480, y: 980 }, 10),
    sampleQuadCurve({ x: 120, y: 1680 }, { x: 1800, y: 1700 }, { x: 3480, y: 1600 }, 10),
  ],
  landPolygons: [AC_NORTH, AC_SOUTH, AC_SANMARCO, AC_DELTA, AC_GLASS],
  parks: [
    { id: 'ac-pk-bell', name: 'Loggia Gardens', polygon: chaikinClosed(rectPoly(1380, 380, 1740, 620), 2) },
    { id: 'ac-pk-marco', name: 'Piazza Green', polygon: chaikinClosed(rectPoly(640, 1260, 810, 1440), 2) },
    { id: 'ac-pk-cypress', name: 'Cypress Grove', polygon: chaikinClosed(rectPoly(360, 1980, 680, 2240), 2) },
  ],
  districts: [
    // 2 Starter Unlocked Core Districts (strictly non-overlapping!)
    { id: 'ac-sanmarco', name: 'San Marco Isle', kind: 'core', polygon: rectPoly(400, 1020, 1520, 1700), demandDensity: 1.75, blockDensity: 0.9, baseHeight: 0.92, labelPos: { x: 1180, y: 1500 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['ac-belltower', 'ac-cypress', 'ac-delta'] },
    { id: 'ac-belltower', name: 'Bell Tower', kind: 'historic', polygon: rectPoly(120, 120, 1560, 1020), demandDensity: 1.4, blockDensity: 0.74, baseHeight: 0.62, labelPos: { x: 960, y: 420 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['ac-sanmarco', 'ac-university', 'ac-delta'] },
    // 5 Non-Overlapping Expansion Zones (adjacency unlocks!)
    { id: 'ac-cypress', name: 'Cypress Shore', kind: 'residential', polygon: rectPoly(120, 1700, 1560, 2480), demandDensity: 1.32, blockDensity: 0.66, baseHeight: 0.5, labelPos: { x: 960, y: 2280 }, unlockCost: 600, adjacentDistrictIds: ['ac-sanmarco', 'ac-cruiseport'] },
    { id: 'ac-delta', name: 'Rialto Isle', kind: 'market', polygon: rectPoly(1560, 960, 2600, 1620), demandDensity: 1.55, blockDensity: 0.84, baseHeight: 0.78, labelPos: { x: 2080, y: 1460 }, unlockCost: 1500, modeRestriction: 'car-free', adjacentDistrictIds: ['ac-sanmarco', 'ac-belltower', 'ac-university', 'ac-glassislet', 'ac-cruiseport'] },
    { id: 'ac-university', name: 'University Ridge', kind: 'campus', polygon: rectPoly(1560, 120, 3480, 960), demandDensity: 1.45, blockDensity: 0.68, baseHeight: 0.6, labelPos: { x: 2680, y: 660 }, unlockCost: 3000, adjacentDistrictIds: ['ac-belltower', 'ac-delta', 'ac-glassislet'] },
    { id: 'ac-glassislet', name: 'Glassworks Isle', kind: 'market', polygon: rectPoly(2600, 960, 3480, 1620), demandDensity: 1.5, blockDensity: 0.76, baseHeight: 0.72, labelPos: { x: 2980, y: 1280 }, unlockCost: 5500, modeRestriction: 'no-metro', adjacentDistrictIds: ['ac-delta', 'ac-university', 'ac-cruiseport'] },
    { id: 'ac-cruiseport', name: 'Cruise Harbor', kind: 'core', polygon: rectPoly(1560, 1620, 3480, 2480), demandDensity: 1.7, blockDensity: 0.54, baseHeight: 0.66, labelPos: { x: 2440, y: 2140 }, unlockCost: 9500, adjacentDistrictIds: ['ac-cypress', 'ac-delta', 'ac-glassislet'] },
  ],
  landmarks: [
    { id: 'ac-lm-cathedral', name: 'San Marco Dome', kind: 'cathedral', pos: { x: 1120, y: 1280 }, radius: 190, demandBonus: 0.34 },
    { id: 'ac-lm-market', name: 'Rialto Vault', kind: 'market-hall', pos: { x: 2160, y: 1160 }, radius: 185, demandBonus: 0.32 },
    { id: 'ac-lm-campus', name: 'Aurelia Opera', kind: 'opera-house', pos: { x: 2420, y: 640 }, radius: 195, demandBonus: 0.32 },
    { id: 'ac-lm-citadel', name: 'Arsenal Castle', kind: 'castle', pos: { x: 3220, y: 420 }, radius: 185, demandBonus: 0.3 },
    { id: 'ac-lm-stadium', name: 'Regatta Bowl', kind: 'stadium', pos: { x: 1800, y: 2160 }, radius: 205, demandBonus: 0.35 },
    { id: 'ac-lm-lighthouse', name: 'Cypress Beacon', kind: 'lighthouse', pos: { x: 520, y: 2220 }, radius: 170, demandBonus: 0.28 },
  ],
  gateway: {
    kind: 'cruise-port',
    name: 'Aurelia Cruise Port',
    pos: AC_CRUISE_POS,
    districtId: 'ac-cruiseport',
    unlockCost: 2500,
    edgeCorridor: [
      { x: AC_CRUISE_POS.x + 120, y: 2600 },
      { x: AC_CRUISE_POS.x + 40, y: AC_CRUISE_POS.y + 85 },
    ],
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
    // Sweeping curved northern mainland spine
    { id: 'ac-n-mid1', tier: 'highway', points: curvedSeg(snapToNearest({ x: 260, y: 580 }, acN), { x: 960, y: 580 }, -40) },
    { id: 'ac-n-mid2', tier: 'highway', points: curvedSeg({ x: 960, y: 580 }, { x: 2080, y: 520 }, -35) },
    { id: 'ac-n-mid3', tier: 'highway', points: curvedSeg({ x: 2080, y: 520 }, { x: 3060, y: 520 }, 42) },
    { id: 'ac-n-mid4', tier: 'highway', points: curvedSeg({ x: 3060, y: 520 }, snapToNearest({ x: 3390, y: 520 }, acN), -10, 3) },
    { id: 'ac-n-v1', tier: 'arterial', points: [snapToNearest({ x: 960, y: 240 }, acN), { x: 960, y: 580 }, AC_BR_SM_N_A] },
    { id: 'ac-n-v2', tier: 'arterial', points: [snapToNearest({ x: 2080, y: 310 }, acN), { x: 2080, y: 520 }, AC_BR_DL_N_A] },
    { id: 'ac-n-v3', tier: 'arterial', points: [snapToNearest({ x: 3060, y: 280 }, acN), { x: 3060, y: 520 }, AC_BR_GL_N_A] },
    // Sweeping southern peninsula spine connecting to waterfront Cruise Port
    { id: 'ac-s-mid1', tier: 'highway', points: curvedSeg(snapToNearest({ x: 240, y: 2060 }, acS), { x: 960, y: 2060 }, 36) },
    { id: 'ac-s-mid2', tier: 'highway', points: curvedSeg({ x: 960, y: 2060 }, { x: 2080, y: 2080 }, -38) },
    { id: 'ac-s-mid3', tier: 'highway', points: curvedSeg({ x: 2080, y: 2080 }, { x: 3060, y: 1960 }, 28) },
    { id: 'ac-s-v1', tier: 'arterial', points: [AC_BR_SM_S_B, { x: 960, y: 2060 }, snapToNearest({ x: 960, y: 2380 }, acS)] },
    { id: 'ac-s-v2', tier: 'arterial', points: [AC_BR_DL_S_B, { x: 2080, y: 2080 }, snapToNearest({ x: 2080, y: 2380 }, acS)] },
    { id: 'ac-s-v3', tier: 'arterial', points: [AC_BR_GL_S_B, { x: 3060, y: 1960 }, AC_CRUISE_POS] },
    // San Marco Isle cross
    { id: 'ac-sm-h', tier: 'arterial', points: [snapToNearest({ x: 540, y: 1360 }, acM), { x: 960, y: 1360 }, AC_BR_MD_A] },
    { id: 'ac-sm-v', tier: 'arterial', points: [AC_BR_SM_N_B, { x: 960, y: 1360 }, AC_BR_SM_S_A] },
    // Rialto Isle cross
    // Rialto Isle car-free lanes
    { id: 'ac-dl-h', tier: 'local', points: [AC_BR_MD_B, { x: 2080, y: 1290 }, AC_BR_DG_A] },
    { id: 'ac-dl-v', tier: 'local', points: [AC_BR_DL_N_B, { x: 2080, y: 1290 }, AC_BR_DL_S_A] },
    // Glassworks Isle cross
    { id: 'ac-gl-h', tier: 'avenue', points: [AC_BR_DG_B, { x: 3060, y: 1280 }, snapToNearest({ x: 3340, y: 1280 }, acG)] },
    { id: 'ac-gl-v', tier: 'avenue', points: [AC_BR_GL_N_B, { x: 3060, y: 1280 }, AC_BR_GL_S_A] },
  ],
  starterStops: [
    { name: 'Bell Tower Plaza', districtId: 'ac-belltower', pos: { x: 960, y: 580 } },
    { name: 'Cypress Square', districtId: 'ac-cypress', pos: { x: 960, y: 2060 } },
  ],
  ferryStarterStops: [
    { name: 'San Marco Quay', districtId: 'ac-sanmarco', pos: { x: 1360, y: 1260 } },
    { name: 'Rialto West Quay', districtId: 'ac-delta', pos: { x: 1740, y: 1220 } },
  ],
  metroStarterStop: { name: 'Rialto Metro', districtId: 'ac-delta', pos: { x: 2080, y: 1290 } },
  cableStarterStops: [
    { name: 'Loggia Cable', districtId: 'ac-university', pos: { x: 2080, y: 520 } },
    { name: 'Rialto Ridge', districtId: 'ac-delta', pos: { x: 2080, y: 1290 } },
  ],
  elevatedStarterStop: { name: 'Glassworks Rail', districtId: 'ac-glassislet', pos: { x: 3060, y: 1280 } },
  waterDecorPaths: [],
  pierRects: [
    { x: 1410, y: 1240, w: 46, h: 16, angle: 0 },
    { x: 1680, y: 1200, w: 46, h: 16, angle: Math.PI },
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
const MC_CHAPEL_RING = closedRoad('mc-chapel-ring', polyInset(MC_CHAPEL, 58), 'local', 2);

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
  parks: [
    { id: 'mc-pk-pine', name: 'Sprucewood Reserve', polygon: chaikinClosed(rectPoly(260, 320, 560, 620), 2) },
    { id: 'mc-pk-chapel', name: 'Chapel Grove', polygon: chaikinClosed(rectPoly(1780, 1180, 2020, 1380), 2) },
    { id: 'mc-pk-meadow', name: 'Alpine Meadow', polygon: chaikinClosed(rectPoly(260, 1980, 580, 2240), 2) },
  ],
  districts: [
    // 2 Starter Unlocked Core Districts (strictly non-overlapping!)
    { id: 'mc-westquay', name: 'West Quay Core', kind: 'core', polygon: rectPoly(120, 740, 1280, 1760), demandDensity: 1.75, blockDensity: 0.9, baseHeight: 0.92, labelPos: { x: 640, y: 1080 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['mc-pinecrest', 'mc-southwest', 'mc-chapelislet'] },
    { id: 'mc-pinecrest', name: 'Pinecrest Pass', kind: 'residential', polygon: rectPoly(120, 140, 1920, 740), demandDensity: 1.32, blockDensity: 0.64, baseHeight: 0.48, labelPos: { x: 1280, y: 420 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['mc-westquay', 'mc-eurorail', 'mc-chapelislet'] },
    // 5 Non-Overlapping Expansion Zones (adjacency unlocks!)
    { id: 'mc-southwest', name: 'Southwest Valley', kind: 'market', polygon: rectPoly(120, 1760, 2140, 2480), demandDensity: 1.38, blockDensity: 0.7, baseHeight: 0.56, labelPos: { x: 1120, y: 2140 }, unlockCost: 600, adjacentDistrictIds: ['mc-westquay', 'mc-chapelislet', 'mc-eastmeadow'] },
    { id: 'mc-chapelislet', name: 'Chapel Islet', kind: 'historic', polygon: rectPoly(1440, 920, 2360, 1620), demandDensity: 1.5, blockDensity: 0.74, baseHeight: 0.68, labelPos: { x: 1900, y: 1500 }, unlockCost: 1500, modeRestriction: 'car-free', adjacentDistrictIds: ['mc-westquay', 'mc-pinecrest', 'mc-southwest', 'mc-glacier'] },
    { id: 'mc-glacier', name: 'Glacier Islet', kind: 'campus', polygon: rectPoly(2480, 940, 3360, 1620), demandDensity: 1.45, blockDensity: 0.66, baseHeight: 0.6, labelPos: { x: 2940, y: 1500 }, unlockCost: 3000, modeRestriction: 'alpine-steep', adjacentDistrictIds: ['mc-chapelislet', 'mc-eurorail', 'mc-eastmeadow'] },
    { id: 'mc-eastmeadow', name: 'East Meadow', kind: 'residential', polygon: rectPoly(2140, 1700, 3480, 2480), demandDensity: 1.24, blockDensity: 0.54, baseHeight: 0.42, labelPos: { x: 2880, y: 2120 }, unlockCost: 5500, adjacentDistrictIds: ['mc-southwest', 'mc-glacier'] },
    { id: 'mc-eurorail', name: 'Euro-Rail Hub', kind: 'core', polygon: rectPoly(1920, 140, 3480, 860), demandDensity: 1.7, blockDensity: 0.58, baseHeight: 0.68, labelPos: { x: 2780, y: 660 }, unlockCost: 9500, adjacentDistrictIds: ['mc-pinecrest', 'mc-glacier'] },
  ],
  landmarks: [
    { id: 'mc-lm-cathedral', name: 'Chapel Spire', kind: 'cathedral', pos: { x: 2000, y: 1180 }, radius: 185, demandBonus: 0.34 },
    { id: 'mc-lm-obs', name: 'Glacier Thermal Spa', kind: 'thermal-spa', pos: { x: 2840, y: 1180 }, radius: 190, demandBonus: 0.34 },
    { id: 'mc-lm-market', name: 'West Quay Hall', kind: 'market-hall', pos: { x: 540, y: 1520 }, radius: 180, demandBonus: 0.3 },
    { id: 'mc-lm-citadel', name: 'Montclair Castle', kind: 'castle', pos: { x: 2500, y: 360 }, radius: 185, demandBonus: 0.32 },
    { id: 'mc-lm-stadium', name: 'Basin Velodrome', kind: 'stadium', pos: { x: 1700, y: 2000 }, radius: 200, demandBonus: 0.35 },
    { id: 'mc-lm-campus', name: 'Alpine Conservatory', kind: 'botanical-dome', pos: { x: 960, y: 360 }, radius: 190, demandBonus: 0.3 },
  ],
  gateway: {
    kind: 'euro-rail',
    name: 'Montclair Euro-Rail',
    pos: { x: 3140, y: 460 },
    districtId: 'mc-eurorail',
    unlockCost: 2500,
    edgeCorridor: [
      { x: 3140, y: 460 },
      { x: 3600, y: 460 },
    ],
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
    // Chapel Islet car-free lanes
    { id: 'mc-ch-h', tier: 'local', points: [MC_BR_CH_W_B, { x: 1900, y: 1280 }, MC_BR_CG_A] },
    { id: 'mc-ch-v', tier: 'local', points: [MC_BR_CH_N_B, { x: 1900, y: 1280 }, MC_BR_CH_S_A] },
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
    { name: 'Summit Gondola', districtId: 'mc-pinecrest', pos: { x: 1900, y: 460 } },
    { name: 'Glacier Point', districtId: 'mc-glacier', pos: { x: 2940, y: 1280 } },
  ],
  elevatedStarterStop: { name: 'Watchmaker Rail', districtId: 'mc-eurorail', pos: { x: 2500, y: 460 } },
  waterDecorPaths: [],
  pierRects: [
    { x: 1060, y: 1120, w: 46, h: 16, angle: 0 },
    { x: 1580, y: 1120, w: 46, h: 16, angle: Math.PI },
  ],
};

// =========================================================
// 4. SOLARA PENINSULA — Volcanic Headland & Reef
// =========================================================
const SP_HEADLAND = chaikinClosed(
  [
    { x: 160, y: 180 },
    { x: 960, y: 130 },
    { x: 1780, y: 160 },
    { x: 2140, y: 340 },
    { x: 2040, y: 780 },
    { x: 1720, y: 1120 },
    { x: 1460, y: 1340 },
    { x: 1080, y: 1460 },
    { x: 640, y: 1420 },
    { x: 220, y: 1220 },
    { x: 120, y: 720 },
  ],
  2
);
const SP_HEADLAND_RING = closedRoad('sp-headland-ring', polyInset(SP_HEADLAND, 64), 'highway', 2);

const SP_OLDCAY = chaikinClosed(
  [
    { x: 240, y: 1680 },
    { x: 640, y: 1600 },
    { x: 1060, y: 1700 },
    { x: 1160, y: 2020 },
    { x: 1020, y: 2360 },
    { x: 620, y: 2440 },
    { x: 240, y: 2340 },
    { x: 150, y: 2020 },
  ],
  2
);
const SP_OLDCAY_RING = closedRoad('sp-oldcay-ring', polyInset(SP_OLDCAY, 58), 'local', 2);

const SP_MARINA = chaikinClosed(
  [
    { x: 1320, y: 1680 },
    { x: 1880, y: 1560 },
    { x: 2280, y: 1700 },
    { x: 2320, y: 2100 },
    { x: 2120, y: 2400 },
    { x: 1560, y: 2430 },
    { x: 1280, y: 2180 },
  ],
  2
);
const SP_MARINA_RING = closedRoad('sp-marina-ring', polyInset(SP_MARINA, 60), 'arterial', 2);

const SP_MESA = chaikinClosed(
  [
    { x: 2340, y: 200 },
    { x: 2940, y: 150 },
    { x: 3400, y: 260 },
    { x: 3470, y: 680 },
    { x: 3380, y: 1160 },
    { x: 2880, y: 1260 },
    { x: 2380, y: 1160 },
    { x: 2240, y: 740 },
  ],
  2
);
const SP_MESA_RING = closedRoad('sp-mesa-ring', polyInset(SP_MESA, 62), 'arterial', 2);

const SP_AIRPORT = chaikinClosed(
  [
    { x: 2500, y: 1520 },
    { x: 3360, y: 1500 },
    { x: 3460, y: 1860 },
    { x: 3400, y: 2340 },
    { x: 3000, y: 2440 },
    { x: 2520, y: 2360 },
    { x: 2440, y: 1920 },
  ],
  2
);
const SP_AIRPORT_RING = closedRoad('sp-air-ring', polyInset(SP_AIRPORT, 60), 'arterial', 2);

const spH = SP_HEADLAND_RING.points;
const spO = SP_OLDCAY_RING.points;
const spM = SP_MARINA_RING.points;
const spE = SP_MESA_RING.points;
const spA = SP_AIRPORT_RING.points;

const SP_BR_HM_A = snapToNearest({ x: 1880, y: 640 }, spH);
const SP_BR_HM_B = snapToNearest({ x: 2360, y: 640 }, spE);
const SP_BR_HO_A = snapToNearest({ x: 640, y: 1360 }, spH);
const SP_BR_HO_B = snapToNearest({ x: 640, y: 1680 }, spO);
const SP_BR_HS_A = snapToNearest({ x: 1440, y: 1280 }, spH);
const SP_BR_HS_B = snapToNearest({ x: 1640, y: 1640 }, spM);
const SP_BR_OM_A = snapToNearest({ x: 1080, y: 2020 }, spO);
const SP_BR_OM_B = snapToNearest({ x: 1360, y: 2020 }, spM);
const SP_BR_MA_A = snapToNearest({ x: 2240, y: 1960 }, spM);
const SP_BR_MA_B = snapToNearest({ x: 2520, y: 1960 }, spA);
const SP_BR_EA_A = snapToNearest({ x: 2940, y: 1180 }, spE);
const SP_BR_EA_B = snapToNearest({ x: 2940, y: 1580 }, spA);

export const SOLARA_PENINSULA: CityDef = {
  id: 'solara-peninsula',
  name: 'Solara Peninsula',
  regionLabel: 'Volcanic Headland & Reef',
  subtitle: 'Sun-warmed volcanic headland, car-free Lighthouse Cay, Suncrest Mesa & reef airport.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
  hubPos: { x: 1080, y: 680 },
  hubName: 'Solara Promenade',
  hubDistrictId: 'sp-promenade',
  seed: 517283,
  waterShallowPolygons: [
    inflatePoly(SP_HEADLAND, 0, 0, 1.06),
    inflatePoly(SP_OLDCAY, 0, 0, 1.12),
    inflatePoly(SP_MARINA, 0, 0, 1.09),
    inflatePoly(SP_MESA, 0, 0, 1.08),
    inflatePoly(SP_AIRPORT, 0, 0, 1.1),
  ],
  waterDeepPaths: [
    sampleQuadCurve({ x: 120, y: 1520 }, { x: 1220, y: 1460 }, { x: 2380, y: 1380 }, 10),
    sampleQuadCurve({ x: 2220, y: 140 }, { x: 2180, y: 1280 }, { x: 2360, y: 2480 }, 10),
  ],
  landPolygons: [SP_HEADLAND, SP_OLDCAY, SP_MARINA, SP_MESA, SP_AIRPORT],
  parks: [
    { id: 'sp-pk-bot', name: 'Caldera Gardens', polygon: chaikinClosed(rectPoly(320, 320, 620, 560), 2) },
    { id: 'sp-pk-cay', name: 'Cay Pine Grove', polygon: chaikinClosed(rectPoly(460, 1860, 740, 2100), 2) },
    { id: 'sp-pk-mesa', name: 'Suncrest Park', polygon: chaikinClosed(rectPoly(2660, 460, 2940, 680), 2) },
  ],
  districts: [
    // 2 Starter Unlocked Core Districts (strictly non-overlapping!)
    { id: 'sp-promenade', name: 'Solara Promenade', kind: 'core', polygon: rectPoly(680, 140, 2180, 1420), demandDensity: 1.72, blockDensity: 0.88, baseHeight: 0.9, labelPos: { x: 1180, y: 920 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['sp-terrace', 'sp-marina', 'sp-mesa'] },
    { id: 'sp-terrace', name: 'Terrace Quarter', kind: 'residential', polygon: rectPoly(120, 140, 680, 1460), demandDensity: 1.32, blockDensity: 0.64, baseHeight: 0.5, labelPos: { x: 400, y: 920 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['sp-promenade', 'sp-oldcay'] },
    // 5 Non-Overlapping Expansion Zones (adjacency unlocks!)
    { id: 'sp-marina', name: 'Marina Cove', kind: 'market', polygon: rectPoly(1240, 1520, 2360, 2480), demandDensity: 1.48, blockDensity: 0.74, baseHeight: 0.64, labelPos: { x: 1760, y: 2240 }, unlockCost: 600, adjacentDistrictIds: ['sp-promenade', 'sp-oldcay', 'sp-quarry', 'sp-airport'] },
    { id: 'sp-oldcay', name: 'Lighthouse Cay', kind: 'historic', polygon: rectPoly(120, 1560, 1200, 2480), demandDensity: 1.42, blockDensity: 0.62, baseHeight: 0.54, labelPos: { x: 640, y: 2280 }, unlockCost: 1500, modeRestriction: 'car-free', adjacentDistrictIds: ['sp-terrace', 'sp-marina'] },
    { id: 'sp-mesa', name: 'Suncrest Mesa', kind: 'campus', polygon: rectPoly(2200, 140, 3480, 1320), demandDensity: 1.52, blockDensity: 0.68, baseHeight: 0.7, labelPos: { x: 2920, y: 940 }, unlockCost: 3000, modeRestriction: 'no-elevated', adjacentDistrictIds: ['sp-promenade', 'sp-quarry'] },
    { id: 'sp-quarry', name: 'Basalt Docks', kind: 'industrial', polygon: rectPoly(2360, 1340, 3480, 1680), demandDensity: 1.36, blockDensity: 0.52, baseHeight: 0.52, labelPos: { x: 2880, y: 1610 }, unlockCost: 5500, adjacentDistrictIds: ['sp-mesa', 'sp-marina', 'sp-airport'] },
    { id: 'sp-airport', name: 'Solara Airfield', kind: 'core', polygon: rectPoly(2400, 1680, 3480, 2480), demandDensity: 1.72, blockDensity: 0.36, baseHeight: 0.5, labelPos: { x: 2960, y: 2300 }, unlockCost: 9500, adjacentDistrictIds: ['sp-marina', 'sp-quarry'] },
  ],
  landmarks: [
    { id: 'sp-lm-basilica', name: 'Solara Thermal Spa', kind: 'thermal-spa', pos: { x: 1480, y: 400 }, radius: 185, demandBonus: 0.34 },
    { id: 'sp-lm-obs', name: 'Volcanic Observatory', kind: 'observatory', pos: { x: 410, y: 830 }, radius: 185, demandBonus: 0.3 },
    { id: 'sp-lm-market', name: 'Cove Market', kind: 'market-hall', pos: { x: 2040, y: 1820 }, radius: 185, demandBonus: 0.32 },
    { id: 'sp-lm-beacon', name: 'Reef Lighthouse', kind: 'lighthouse', pos: { x: 840, y: 1840 }, radius: 175, demandBonus: 0.28 },
    { id: 'sp-lm-campus', name: 'Mesa Tech Spire', kind: 'tech-spire', pos: { x: 3180, y: 420 }, radius: 190, demandBonus: 0.34 },
    { id: 'sp-lm-stadium', name: 'Sunbowl Arena', kind: 'stadium', pos: { x: 3180, y: 920 }, radius: 205, demandBonus: 0.36 },
  ],
  gateway: {
    kind: 'airport',
    name: 'Solara Intl Airport',
    pos: { x: 2960, y: 1960 },
    districtId: 'sp-airport',
    unlockCost: 2500,
    edgeCorridor: [
      { x: 2660, y: 1960 },
      { x: 3600, y: 1960 },
    ],
  },
  bridges: [
    { id: 'sp-br-hm', name: 'Caldera Arch', from: SP_BR_HM_A, to: SP_BR_HM_B, width: 22, style: 'arch' },
    { id: 'sp-br-ho', name: 'Cay Footbridge', from: SP_BR_HO_A, to: SP_BR_HO_B, width: 16, style: 'arch' },
    { id: 'sp-br-hs', name: 'Marina Causeway', from: SP_BR_HS_A, to: SP_BR_HS_B, width: 22, style: 'suspension' },
    { id: 'sp-br-om', name: 'Reef Walk', from: SP_BR_OM_A, to: SP_BR_OM_B, width: 16, style: 'arch' },
    { id: 'sp-br-ma', name: 'Jetty Span', from: SP_BR_MA_A, to: SP_BR_MA_B, width: 22, style: 'cable-stayed' },
    { id: 'sp-br-ea', name: 'Mesa Viaduct', from: SP_BR_EA_A, to: SP_BR_EA_B, width: 22, style: 'viaduct' },
  ],
  roads: [
    SP_HEADLAND_RING,
    SP_OLDCAY_RING,
    SP_MARINA_RING,
    SP_MESA_RING,
    SP_AIRPORT_RING,
    // Headland spines
    { id: 'sp-h-h1', tier: 'highway', points: [snapToNearest({ x: 220, y: 680 }, spH), { x: 640, y: 680 }, { x: 1080, y: 680 }, { x: 1580, y: 680 }, SP_BR_HM_A] },
    { id: 'sp-h-h2', tier: 'arterial', points: [snapToNearest({ x: 260, y: 980 }, spH), { x: 640, y: 980 }, { x: 1080, y: 980 }, { x: 1440, y: 980 }, snapToNearest({ x: 1680, y: 980 }, spH)] },
    { id: 'sp-h-v1', tier: 'highway', points: [snapToNearest({ x: 1080, y: 220 }, spH), { x: 1080, y: 680 }, { x: 1080, y: 980 }, snapToNearest({ x: 1080, y: 1380 }, spH)] },
    { id: 'sp-h-v2', tier: 'arterial', points: [snapToNearest({ x: 640, y: 240 }, spH), { x: 640, y: 680 }, { x: 640, y: 980 }, SP_BR_HO_A] },
    { id: 'sp-h-v3', tier: 'avenue', points: [snapToNearest({ x: 1440, y: 680 }, spH), { x: 1440, y: 980 }, SP_BR_HS_A] },
    // Lighthouse Cay car-free lanes
    { id: 'sp-o-h', tier: 'local', points: [snapToNearest({ x: 260, y: 2020 }, spO), { x: 640, y: 2020 }, SP_BR_OM_A] },
    { id: 'sp-o-v', tier: 'local', points: [SP_BR_HO_B, { x: 640, y: 2020 }, snapToNearest({ x: 640, y: 2350 }, spO)] },
    // Marina Cove cross
    { id: 'sp-m-h', tier: 'arterial', points: [SP_BR_OM_B, { x: 1840, y: 2020 }, SP_BR_MA_A] },
    { id: 'sp-m-v', tier: 'arterial', points: [SP_BR_HS_B, { x: 1840, y: 2020 }, snapToNearest({ x: 1840, y: 2360 }, spM)] },
    // Suncrest Mesa cross
    { id: 'sp-e-h', tier: 'arterial', points: [SP_BR_HM_B, { x: 2940, y: 640 }, snapToNearest({ x: 3380, y: 640 }, spE)] },
    { id: 'sp-e-v', tier: 'arterial', points: [snapToNearest({ x: 2940, y: 240 }, spE), { x: 2940, y: 640 }, SP_BR_EA_A] },
    // Airport Island cross
    { id: 'sp-a-h', tier: 'arterial', points: [SP_BR_MA_B, { x: 2940, y: 1960 }, snapToNearest({ x: 3380, y: 1960 }, spA)] },
    { id: 'sp-a-v', tier: 'arterial', points: [SP_BR_EA_B, { x: 2940, y: 1960 }, snapToNearest({ x: 2940, y: 2360 }, spA)] },
  ],
  starterStops: [
    { name: 'Terrace Square', districtId: 'sp-terrace', pos: { x: 640, y: 680 } },
    { name: 'Promenade South', districtId: 'sp-promenade', pos: { x: 1080, y: 980 } },
  ],
  ferryStarterStops: [
    { name: 'Solara Pier', districtId: 'sp-promenade', pos: { x: 1420, y: 1260 } },
    { name: 'Marina Pier', districtId: 'sp-marina', pos: { x: 1680, y: 1680 } },
  ],
  metroStarterStop: { name: 'Caldera Metro', districtId: 'sp-promenade', pos: { x: 1580, y: 680 } },
  cableStarterStops: [
    { name: 'Promenade Cable', districtId: 'sp-promenade', pos: { x: 1880, y: 640 } },
    { name: 'Mesa Ridge', districtId: 'sp-mesa', pos: { x: 2360, y: 640 } },
  ],
  elevatedStarterStop: { name: 'Marina Rail', districtId: 'sp-marina', pos: { x: 1840, y: 2020 } },
  waterDecorPaths: [],
  pierRects: [
    { x: 1420, y: 1260, w: 46, h: 16, angle: Math.PI * 0.45 },
    { x: 1680, y: 1680, w: 46, h: 16, angle: -Math.PI * 0.55 },
  ],
};

// ──────────────────────────────────────────────────────────────
// 5. VALENBROOK VALLEY — 4400×3200 Organic Landlocked River Valley + Lake + Euro-Rail
// ──────────────────────────────────────────────────────────────
const VB_VALLEY_LAKE = chaikinClosed(
  [
    { x: 1840, y: 1280 },
    { x: 2220, y: 1140 },
    { x: 2660, y: 1260 },
    { x: 2840, y: 1580 },
    { x: 2690, y: 1940 },
    { x: 2260, y: 2040 },
    { x: 1880, y: 1860 },
    { x: 1740, y: 1560 },
  ],
  2
);

const VV_RIVER_MAIN = [
  { x: 0, y: 420 },
  { x: 360, y: 560 },
  { x: 740, y: 840 },
  { x: 1180, y: 980 },
  { x: 1620, y: 1180 },
  { x: 1960, y: 1380 }, // Enters NW side of glacial lake
  { x: 2620, y: 1840 }, // Exits SE side of glacial lake
  { x: 3020, y: 2140 },
  { x: 3480, y: 2380 },
  { x: 3940, y: 2640 },
  { x: 4400, y: 2860 },
];

const VV_BROOK_NE = [
  { x: 3120, y: 0 },
  { x: 2980, y: 340 },
  { x: 2780, y: 740 },
  { x: 2620, y: 1080 },
  { x: 2420, y: 1360 },
];

const VV_RING_WEST = sampleQuadCurve({ x: 540, y: 1620 }, { x: 380, y: 2020 }, { x: 780, y: 2380 }, 8);
const VV_RING_NW = sampleQuadCurve({ x: 540, y: 1620 }, { x: 520, y: 1200 }, { x: 1220, y: 1120 }, 8);
const VV_RING_SOUTH = sampleQuadCurve({ x: 780, y: 2380 }, { x: 1840, y: 2660 }, { x: 2860, y: 2260 }, 10);
const VV_EAST_OUTER = sampleQuadCurve({ x: 3820, y: 2340 }, { x: 3740, y: 1940 }, { x: 3560, y: 1720 }, 6);

export const VALENBROOK_VALLEY: CityDef = {
  id: 'valenbrook-valley',
  name: 'Valenbrook Valley',
  regionLabel: 'Landlocked River Valley & Rail',
  subtitle: 'Expansive continental valley carved by the Valenbrook River, glacial lake, curved foothills avenues & dedicated Euro-Rail corridor.',
  worldWidth: 4400,
  worldHeight: 3200,
  playBounds: { minX: 120, minY: 120, maxX: 4280, maxY: 3080 },
  terrainMode: 'landlocked',
  hubPos: { x: 1260, y: 1620 },
  hubName: 'Valenbrook Old Town',
  hubDistrictId: 'vv-oldtown',
  seed: 648192,
  landPolygons: [rectPoly(0, 0, 4400, 3200)],
  lakes: [VB_VALLEY_LAKE],
  rivers: [
    { id: 'vv-river-main', name: 'Valenbrook River', points: VV_RIVER_MAIN, width: 84, extendsPastEdges: true },
    { id: 'vv-brook-ne', name: 'Hochgrat Brook', points: VV_BROOK_NE, width: 46, extendsPastEdges: true },
  ],
  waterShallowPolygons: [],
  waterDeepPaths: [],
  parks: [
    { id: 'vv-pk-west', name: 'Larch Commons', polygon: chaikinClosed(rectPoly(320, 1220, 620, 1520), 2) },
    { id: 'vv-pk-north', name: 'Hochgrat Pine Reserve', polygon: chaikinClosed(rectPoly(1820, 260, 2320, 620), 2) },
    { id: 'vv-pk-south', name: 'Lakeview Meadow', polygon: chaikinClosed(rectPoly(1980, 2140, 2480, 2420), 2) },
    { id: 'vv-pk-east', name: 'Cedar Bend', polygon: chaikinClosed(rectPoly(3320, 1620, 3760, 1980), 2) },
  ],
  districts: [
    // 2 Starter Unlocked Core Districts (strictly non-overlapping!)
    { id: 'vv-oldtown', name: 'Valenbrook Old Town', kind: 'core', polygon: rectPoly(820, 1140, 1740, 2160), demandDensity: 1.74, blockDensity: 0.86, baseHeight: 0.88, labelPos: { x: 1260, y: 1860 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['vv-meadow', 'vv-lakesouth', 'vv-hochgrat'] },
    { id: 'vv-meadow', name: 'Meadow Flats', kind: 'residential', polygon: rectPoly(120, 1140, 820, 2390), demandDensity: 1.34, blockDensity: 0.62, baseHeight: 0.5, labelPos: { x: 460, y: 1820 }, starterUnlocked: true, unlockCost: 0, adjacentDistrictIds: ['vv-oldtown', 'vv-timber', 'vv-hochgrat'] },
    // 5 Non-Overlapping Expansion Zones (adjacency unlocks!)
    { id: 'vv-lakesouth', name: 'South Shore', kind: 'market', polygon: rectPoly(820, 2160, 2860, 3080), demandDensity: 1.5, blockDensity: 0.66, baseHeight: 0.62, labelPos: { x: 1820, y: 2740 }, unlockCost: 600, adjacentDistrictIds: ['vv-oldtown', 'vv-timber', 'vv-eastbank'] },
    { id: 'vv-timber', name: 'Timber Village', kind: 'historic', polygon: rectPoly(120, 2390, 820, 3080), demandDensity: 1.38, blockDensity: 0.58, baseHeight: 0.52, labelPos: { x: 460, y: 2740 }, unlockCost: 1500, modeRestriction: 'car-free', adjacentDistrictIds: ['vv-meadow', 'vv-lakesouth'] },
    { id: 'vv-hochgrat', name: 'Hochgrat Ridge', kind: 'campus', polygon: rectPoly(120, 120, 2860, 1140), demandDensity: 1.48, blockDensity: 0.44, baseHeight: 0.56, labelPos: { x: 1380, y: 540 }, unlockCost: 3000, modeRestriction: 'alpine-steep', adjacentDistrictIds: ['vv-oldtown', 'vv-meadow', 'vv-railhub'] },
    { id: 'vv-eastbank', name: 'Eastbank Quarter', kind: 'industrial', polygon: rectPoly(2860, 1140, 4280, 3080), demandDensity: 1.44, blockDensity: 0.6, baseHeight: 0.6, labelPos: { x: 3600, y: 2140 }, unlockCost: 5500, adjacentDistrictIds: ['vv-lakesouth', 'vv-railhub'] },
    { id: 'vv-railhub', name: 'Central Rail Hub', kind: 'core', polygon: rectPoly(2860, 120, 4280, 1140), demandDensity: 1.76, blockDensity: 0.5, baseHeight: 0.72, labelPos: { x: 3640, y: 940 }, unlockCost: 9500, adjacentDistrictIds: ['vv-hochgrat', 'vv-eastbank'] },
  ],
  landmarks: [
    { id: 'vv-lm-cathedral', name: 'Valenbrook Abbey', kind: 'cathedral', pos: { x: 1460, y: 1460 }, radius: 190, demandBonus: 0.34 },
    { id: 'vv-lm-castle', name: 'Hochgrat Castle', kind: 'castle', pos: { x: 1560, y: 340 }, radius: 195, demandBonus: 0.36 },
    { id: 'vv-lm-spa', name: 'Riverbank Thermal Spa', kind: 'thermal-spa', pos: { x: 360, y: 1960 }, radius: 185, demandBonus: 0.32 },
    { id: 'vv-lm-opera', name: 'Eastbank Opera', kind: 'opera-house', pos: { x: 3820, y: 1480 }, radius: 190, demandBonus: 0.32 },
    { id: 'vv-lm-stadium', name: 'Valley Arena', kind: 'stadium', pos: { x: 1480, y: 2820 }, radius: 210, demandBonus: 0.36 },
    { id: 'vv-lm-dome', name: 'Alpine Botanical Dome', kind: 'botanical-dome', pos: { x: 2440, y: 420 }, radius: 190, demandBonus: 0.32 },
  ],
  gateway: {
    kind: 'euro-rail',
    name: 'Valenbrook Central Rail',
    pos: { x: 3680, y: 620 },
    districtId: 'vv-railhub',
    unlockCost: 2500,
    edgeCorridor: [
      { x: 3680, y: 620 },
      { x: 4400, y: 620 },
    ],
  },
  bridges: [
    { id: 'vv-br-lake', name: 'Valenbrook Lake Span', from: { x: 1740, y: 1620 }, to: { x: 2840, y: 1620 }, width: 24, style: 'viaduct' },
    { id: 'vv-br-nw-river', name: 'Old Mill Arch', from: { x: 1020, y: 780 }, to: { x: 1220, y: 1120 }, width: 22, style: 'arch' },
    { id: 'vv-br-ne-brook', name: 'Hochgrat Brook Bridge', from: { x: 2660, y: 720 }, to: { x: 3000, y: 800 }, width: 20, style: 'arch' },
    { id: 'vv-br-se-river', name: 'South Bend Suspension', from: { x: 2860, y: 2260 }, to: { x: 3140, y: 1980 }, width: 24, style: 'suspension' },
    { id: 'vv-br-east-river', name: 'Eastbank Crossing', from: { x: 3640, y: 2680 }, to: { x: 3820, y: 2340 }, width: 22, style: 'cable-stayed' },
  ],
  roads: [
    // East-West valley highway reaching both outer map edges and lake viaduct abutments
    { id: 'vv-hwy-w', tier: 'highway', points: [{ x: 0, y: 1680 }, { x: 540, y: 1620 }, { x: 960, y: 1640 }, { x: 1260, y: 1620 }, { x: 1740, y: 1620 }] },
    { id: 'vv-hwy-e', tier: 'highway', points: [{ x: 2840, y: 1620 }, { x: 3160, y: 1580 }, { x: 3560, y: 1720 }, { x: 4020, y: 1960 }, { x: 4400, y: 2060 }] },
    // Curved west, northwest, and south valley ring roads (no unbridged river crossings)
    { id: 'vv-ring-w', tier: 'arterial', points: VV_RING_WEST },
    { id: 'vv-ring-nw', tier: 'arterial', points: VV_RING_NW },
    { id: 'vv-ring-s', tier: 'arterial', points: VV_RING_SOUTH },
    // Eastbank spine linking South Bend Suspension to Eastbank Highway & Rail Spur
    { id: 'vv-east-link', tier: 'arterial', points: [{ x: 3140, y: 1980 }, { x: 3160, y: 1580 }, { x: 3380, y: 1180 }, { x: 3320, y: 840 }] },
    { id: 'vv-east-outer', tier: 'avenue', points: VV_EAST_OUTER },
    { id: 'vv-se-exit', tier: 'highway', points: [{ x: 3820, y: 2340 }, { x: 4060, y: 2280 }, { x: 4400, y: 2260 }] },
    // Foothills northern highway staying north of VV_RIVER_MAIN and reaching top/west edges
    { id: 'vv-diag-nw', tier: 'highway', points: [{ x: 0, y: 220 }, { x: 480, y: 360 }, { x: 820, y: 560 }, { x: 1020, y: 780 }] },
    { id: 'vv-north-climb', tier: 'highway', points: [{ x: 1020, y: 780 }, { x: 1420, y: 640 }, { x: 2040, y: 680 }, { x: 2660, y: 720 }] },
    { id: 'vv-north-exit', tier: 'highway', points: [{ x: 2040, y: 680 }, { x: 2060, y: 340 }, { x: 2080, y: 0 }] },
    // Rail hub approach spur (separate from Euro-Rail east corridor y=620)
    { id: 'vv-rail-spur', tier: 'arterial', points: [{ x: 3000, y: 800 }, { x: 3320, y: 840 }, { x: 3680, y: 820 }, { x: 3680, y: 620 }] },
    // Central North-South highway connecting Old Mill Arch, Old Town, South Shore & Eastbank Crossing
    { id: 'vv-central-ns', tier: 'highway', points: [{ x: 1220, y: 1120 }, { x: 1260, y: 1620 }, { x: 1540, y: 2080 }, { x: 1980, y: 2480 }, { x: 2660, y: 2560 }, { x: 3120, y: 2620 }, { x: 3640, y: 2680 }] },
    { id: 'vv-south-bend-link', tier: 'avenue', points: [{ x: 2660, y: 2560 }, { x: 2860, y: 2260 }] },
    { id: 'vv-south-exit', tier: 'highway', points: [{ x: 1980, y: 2480 }, { x: 1980, y: 2840 }, { x: 1980, y: 3200 }] },
    // Car-free Timber Village local lanes connected into Meadow / South ring at (780, 2380)
    { id: 'vv-timber-1', tier: 'local', points: [{ x: 220, y: 2520 }, { x: 460, y: 2420 }, { x: 780, y: 2380 }] },
    { id: 'vv-timber-2', tier: 'local', points: [{ x: 460, y: 2420 }, { x: 520, y: 2700 }, { x: 420, y: 2960 }] },
  ],
  starterStops: [
    { name: 'Meadow Square', districtId: 'vv-meadow', pos: { x: 540, y: 1620 } },
    { name: 'Old Mill Crossing', districtId: 'vv-oldtown', pos: { x: 1220, y: 1120 } },
  ],
  ferryStarterStops: [
    { name: 'West Lake Pier', districtId: 'vv-oldtown', pos: { x: 1750, y: 1520 } },
    { name: 'East Lake Pier', districtId: 'vv-eastbank', pos: { x: 2820, y: 1520 } },
  ],
  metroStarterStop: { name: 'South Bend Metro', districtId: 'vv-oldtown', pos: { x: 1540, y: 2080 } },
  cableStarterStops: [
    { name: 'Valley Base Lift', districtId: 'vv-oldtown', pos: { x: 1020, y: 780 } },
    { name: 'Hochgrat Top Lift', districtId: 'vv-hochgrat', pos: { x: 2040, y: 680 } },
  ],
  elevatedStarterStop: { name: 'South Shore Rail', districtId: 'vv-lakesouth', pos: { x: 1980, y: 2480 } },
  waterDecorPaths: [],
  pierRects: [
    { x: 1730, y: 1512, w: 42, h: 16, angle: 0 },
    { x: 2800, y: 1512, w: 42, h: 16, angle: 0 },
  ],
};

export const CITIES: Record<string, CityDef> = {
  'vespera-bay': VESPERA_BAY,
  'aurelia-crossing': AURELIA_CROSSING,
  'montclair-basin': MONTCLAIR_BASIN,
  'solara-peninsula': SOLARA_PENINSULA,
  'valenbrook-valley': VALENBROOK_VALLEY,
};

export const CITY_LIST: CityDef[] = [
  VESPERA_BAY,
  AURELIA_CROSSING,
  MONTCLAIR_BASIN,
  SOLARA_PENINSULA,
  VALENBROOK_VALLEY,
];

const CUSTOM_CITY_REGISTRY: Record<string, CityDef> = {};

export function registerCustomCityDefs(defs: CityDef[]): void {
  for (const k of Object.keys(CUSTOM_CITY_REGISTRY)) delete CUSTOM_CITY_REGISTRY[k];
  for (const d of defs) {
    CUSTOM_CITY_REGISTRY[d.id] = d;
  }
}

export function getCustomCityList(): CityDef[] {
  return Object.values(CUSTOM_CITY_REGISTRY);
}

export function getAllCities(): CityDef[] {
  return [...CITY_LIST, ...Object.values(CUSTOM_CITY_REGISTRY)];
}

export function getCityDef(id: CityId): CityDef {
  return CITIES[id] ?? CUSTOM_CITY_REGISTRY[id] ?? VESPERA_BAY;
}
