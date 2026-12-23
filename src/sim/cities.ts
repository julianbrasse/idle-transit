import type { CityDef, CityId, Vec2 } from './types';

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

function inflatePoly(pts: Vec2[], offsetX: number, offsetY: number, scale = 1.04): Vec2[] {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return pts.map((p) => ({
    x: Math.round(cx + (p.x - cx) * scale + offsetX),
    y: Math.round(cy + (p.y - cy) * scale + offsetY),
  }));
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

// =====================================================================
// 1. VESPERA BAY — 3600x2600 Coastal Estuary Metropolis + Airport Isle
// Curved waterfront cornices, diagonal boulevard, 6 bridges, 12 districts,
// 6 landmarks & Vespera International Airport
// =====================================================================
const VB_WEST = chaikinClosed(
  [
    { x: -800, y: -600 },
    { x: 1620, y: -600 },
    { x: 1690, y: 180 },
    { x: 1580, y: 580 },
    { x: 1660, y: 960 },
    { x: 1560, y: 1360 },
    { x: 1380, y: 1620 },
    { x: 1120, y: 1820 },
    { x: 840, y: 2040 },
    { x: 540, y: 2260 },
    { x: 180, y: 2480 },
    { x: -800, y: 3200 },
  ],
  2
);

const VB_EAST = chaikinClosed(
  [
    { x: 2080, y: -600 },
    { x: 4400, y: -600 },
    { x: 4400, y: 1760 },
    { x: 3380, y: 1660 },
    { x: 2920, y: 1560 },
    { x: 2520, y: 1460 },
    { x: 2220, y: 1320 },
    { x: 2080, y: 1040 },
    { x: 1980, y: 720 },
    { x: 2040, y: 360 },
    { x: 2000, y: 20 },
  ],
  2
);

const VB_ISLAND = chaikinClosed(
  [
    { x: 1380, y: 1660 },
    { x: 1700, y: 1540 },
    { x: 2060, y: 1590 },
    { x: 2190, y: 1820 },
    { x: 2120, y: 2130 },
    { x: 1820, y: 2280 },
    { x: 1470, y: 2220 },
    { x: 1290, y: 1980 },
    { x: 1270, y: 1790 },
  ],
  2
);

const VB_AIRPORT = chaikinClosed(
  [
    { x: 2440, y: 1820 },
    { x: 3380, y: 1780 },
    { x: 3510, y: 2040 },
    { x: 3480, y: 2380 },
    { x: 3120, y: 2490 },
    { x: 2540, y: 2460 },
    { x: 2350, y: 2200 },
  ],
  2
);

export const VESPERA_BAY: CityDef = {
  id: 'vespera-bay',
  name: 'Vespera Bay',
  regionLabel: 'Coastal Estuary',
  subtitle: 'Curved waterfront cornices, Harbor Island, 6 bridges & International Airport.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 60, minY: 60, maxX: 3540, maxY: 2540 },
  hubPos: { x: 1220, y: 1040 },
  hubName: 'Vespera Central',
  hubDistrictId: 'vb-core',
  seed: 104729,
  waterShallowPolygons: [
    inflatePoly(VB_WEST, 20, 0, 1.018),
    inflatePoly(VB_EAST, -20, 0, 1.018),
    inflatePoly(VB_ISLAND, 0, 0, 1.12),
    inflatePoly(VB_AIRPORT, 0, 0, 1.09),
  ],
  landPolygons: [VB_WEST, VB_EAST, VB_ISLAND, VB_AIRPORT],
  elevationContours: [
    chaikinClosed(
      [
        { x: 120, y: 100 },
        { x: 960, y: 80 },
        { x: 1040, y: 420 },
        { x: 520, y: 520 },
        { x: 100, y: 380 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 2680, y: 120 },
        { x: 3480, y: 140 },
        { x: 3520, y: 660 },
        { x: 2920, y: 740 },
        { x: 2580, y: 480 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    sampleQuadCurve({ x: 1840, y: -200 }, { x: 1790, y: 920 }, { x: 1120, y: 2480 }, 14),
    sampleQuadCurve({ x: 1820, y: 1180 }, { x: 2460, y: 1620 }, { x: 3580, y: 1680 }, 10),
  ],
  waterDecorPaths: [
    sampleQuadCurve({ x: 1820, y: 80 }, { x: 1780, y: 1020 }, { x: 1640, y: 1480 }, 10),
    sampleQuadCurve({ x: 2240, y: 1580 }, { x: 2740, y: 1680 }, { x: 3460, y: 1690 }, 8),
  ],
  pierRects: [
    { x: 1540, y: 1220, w: 68, h: 20, angle: 0.1 },
    { x: 1320, y: 1860, w: 66, h: 20, angle: -0.15 },
    { x: 2040, y: 1080, w: 60, h: 20, angle: 0 },
  ],
  parks: [
    {
      id: 'vb-northwood-reserve',
      name: 'Northwood Pine Reserve',
      polygon: chaikinClosed([
        { x: 160, y: 180 },
        { x: 560, y: 160 },
        { x: 640, y: 480 },
        { x: 220, y: 540 },
      ], 2),
    },
    {
      id: 'vb-botanic-park',
      name: 'Botanic Waterfront Park',
      polygon: chaikinClosed([
        { x: 360, y: 1060 },
        { x: 740, y: 1040 },
        { x: 760, y: 1320 },
        { x: 340, y: 1340 },
      ], 2),
    },
    {
      id: 'vb-island-garden',
      name: 'Harbor Botanical Garden',
      polygon: chaikinClosed([
        { x: 1580, y: 1680 },
        { x: 1920, y: 1690 },
        { x: 1940, y: 1880 },
        { x: 1560, y: 1870 },
      ], 2),
    },
    {
      id: 'vb-east-cliff',
      name: 'East Cliff Nature Park',
      polygon: chaikinClosed([
        { x: 3020, y: 580 },
        { x: 3420, y: 540 },
        { x: 3440, y: 920 },
        { x: 3060, y: 960 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'vb-core',
      name: 'Financial Core',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 960, y: 740 },
        { x: 1580, y: 740 },
        { x: 1580, y: 1320 },
        { x: 960, y: 1320 },
      ], 1),
      demandDensity: 1.9,
      blockDensity: 0.96,
      baseHeight: 1.0,
      labelPos: { x: 1290, y: 840 },
    },
    {
      id: 'vb-northwood',
      name: 'Northwood Heights',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 80, y: 80 },
        { x: 880, y: 80 },
        { x: 880, y: 660 },
        { x: 80, y: 660 },
      ], 1),
      demandDensity: 0.72,
      blockDensity: 0.36,
      baseHeight: 0.35,
      labelPos: { x: 460, y: 260 },
    },
    {
      id: 'vb-northridge',
      name: 'Northridge Terrace',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 900, y: 80 },
        { x: 1620, y: 80 },
        { x: 1620, y: 720 },
        { x: 900, y: 720 },
      ], 1),
      demandDensity: 1.24,
      blockDensity: 0.66,
      baseHeight: 0.64,
      labelPos: { x: 1280, y: 340 },
    },
    {
      id: 'vb-botanic',
      name: 'Botanic Commons',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 80, y: 680 },
        { x: 940, y: 680 },
        { x: 940, y: 1360 },
        { x: 80, y: 1360 },
      ], 1),
      demandDensity: 0.98,
      blockDensity: 0.48,
      baseHeight: 0.48,
      labelPos: { x: 420, y: 860 },
    },
    {
      id: 'vb-market',
      name: 'Waterfront Market',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 80, y: 1380 },
        { x: 1260, y: 1380 },
        { x: 1120, y: 1840 },
        { x: 80, y: 1840 },
      ], 1),
      demandDensity: 1.46,
      blockDensity: 0.84,
      baseHeight: 0.72,
      labelPos: { x: 520, y: 1580 },
    },
    {
      id: 'vb-old-cape',
      name: 'Old Cape Suburbs',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 80, y: 1860 },
        { x: 820, y: 1860 },
        { x: 420, y: 2440 },
        { x: 80, y: 2440 },
      ], 1),
      demandDensity: 0.68,
      blockDensity: 0.34,
      baseHeight: 0.32,
      labelPos: { x: 280, y: 2140 },
    },
    {
      id: 'vb-tech',
      name: 'Bayview Tech Park',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 2040, y: 80 },
        { x: 3000, y: 80 },
        { x: 3000, y: 820 },
        { x: 2040, y: 820 },
      ], 1),
      demandDensity: 1.38,
      blockDensity: 0.78,
      baseHeight: 0.76,
      labelPos: { x: 2520, y: 360 },
    },
    {
      id: 'vb-highlands',
      name: 'East Highlands',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 3020, y: 80 },
        { x: 3520, y: 80 },
        { x: 3520, y: 980 },
        { x: 3020, y: 980 },
      ], 1),
      demandDensity: 0.78,
      blockDensity: 0.42,
      baseHeight: 0.42,
      labelPos: { x: 3280, y: 260 },
    },
    {
      id: 'vb-east-docks',
      name: 'East Docks',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 2060, y: 840 },
        { x: 3020, y: 840 },
        { x: 3020, y: 1560 },
        { x: 2160, y: 1420 },
      ], 1),
      demandDensity: 1.56,
      blockDensity: 0.88,
      baseHeight: 0.82,
      labelPos: { x: 2480, y: 1180 },
    },
    {
      id: 'vb-citadel',
      name: 'Citadel Point',
      kind: 'historic',
      polygon: chaikinClosed([
        { x: 3040, y: 1000 },
        { x: 3520, y: 1000 },
        { x: 3520, y: 1640 },
        { x: 3040, y: 1580 },
      ], 1),
      demandDensity: 1.18,
      blockDensity: 0.68,
      baseHeight: 0.64,
      labelPos: { x: 3280, y: 1160 },
    },
    {
      id: 'vb-harbor-island',
      name: 'Harbor Island',
      kind: 'historic',
      polygon: VB_ISLAND,
      demandDensity: 1.62,
      blockDensity: 0.86,
      baseHeight: 0.78,
      labelPos: { x: 1740, y: 1980 },
    },
    {
      id: 'vb-airport',
      name: 'Airport Peninsula',
      kind: 'industrial',
      polygon: VB_AIRPORT,
      demandDensity: 1.28,
      blockDensity: 0.36,
      baseHeight: 0.45,
      labelPos: { x: 2940, y: 1980 },
    },
  ],
  landmarks: [
    { id: 'vb-lm-cathedral', name: 'Vespera Cathedral', kind: 'cathedral', pos: { x: 880, y: 990 }, radius: 260, demandBonus: 0.35 },
    { id: 'vb-lm-stadium', name: 'Bayview Stadium', kind: 'stadium', pos: { x: 2760, y: 1000 }, radius: 280, demandBonus: 0.4 },
    { id: 'vb-lm-lighthouse', name: 'Old Point Lighthouse', kind: 'lighthouse', pos: { x: 1740, y: 2200 }, radius: 230, demandBonus: 0.28 },
    { id: 'vb-lm-campus', name: 'Estuary Tech Campus', kind: 'campus', pos: { x: 540, y: 420 }, radius: 240, demandBonus: 0.3 },
    { id: 'vb-lm-market', name: 'Harbor Market Hall', kind: 'market-hall', pos: { x: 680, y: 1820 }, radius: 240, demandBonus: 0.32 },
    { id: 'vb-lm-citadel', name: 'Maritime Citadel', kind: 'citadel', pos: { x: 3280, y: 1340 }, radius: 250, demandBonus: 0.32 },
  ],
  gateway: {
    kind: 'airport',
    name: 'Vespera Intl Airport',
    pos: { x: 2940, y: 2200 },
    districtId: 'vb-airport',
    unlockCost: 2500,
  },
  bridges: [
    { id: 'vb-br-north', name: 'North Suspension Span', from: { x: 1560, y: 560 }, to: { x: 2050, y: 560 }, width: 30, style: 'suspension' },
    { id: 'vb-br-mid', name: 'Estuary Twin Arch', from: { x: 1590, y: 990 }, to: { x: 2110, y: 990 }, width: 28, style: 'arch' },
    { id: 'vb-br-west-isl', name: 'West Harbor Viaduct', from: { x: 1280, y: 1660 }, to: { x: 1440, y: 1740 }, width: 24, style: 'viaduct' },
    { id: 'vb-br-east-isl', name: 'Airport Cable-Stayed Span', from: { x: 2130, y: 1880 }, to: { x: 2480, y: 1980 }, width: 26, style: 'cable-stayed' },
    { id: 'vb-br-north-isl', name: 'Harbor Island Arch', from: { x: 2210, y: 1260 }, to: { x: 2020, y: 1610 }, width: 26, style: 'arch' },
    { id: 'vb-br-air', name: 'Terminal Causeway', from: { x: 2880, y: 1520 }, to: { x: 2880, y: 1820 }, width: 30, style: 'cable-stayed' },
  ],
  roads: [
    // West Peninsula curved highways & arterials
    { id: 'vb-w-h0', tier: 'avenue', points: sampleQuadCurve({ x: 120, y: 220 }, { x: 880, y: 180 }, { x: 1580, y: 240 }) },
    { id: 'vb-w-h1', tier: 'highway', points: sampleQuadCurve({ x: 120, y: 560 }, { x: 860, y: 520 }, { x: 1560, y: 560 }) },
    { id: 'vb-w-h2', tier: 'arterial', points: sampleQuadCurve({ x: 120, y: 990 }, { x: 920, y: 1020 }, { x: 1590, y: 990 }) },
    { id: 'vb-w-h3', tier: 'arterial', points: sampleQuadCurve({ x: 120, y: 1460 }, { x: 820, y: 1480 }, { x: 1280, y: 1660 }) },
    { id: 'vb-w-h4', tier: 'avenue', points: sampleQuadCurve({ x: 100, y: 1920 }, { x: 540, y: 1860 }, { x: 1120, y: 1740 }) },
    { id: 'vb-w-conn0', tier: 'local', points: [{ x: 1280, y: 1660 }, { x: 1120, y: 1740 }] },
    // Diagonal Grand Boulevard & rotated harbor connectors
    { id: 'vb-w-diag0', tier: 'highway', points: [{ x: 220, y: 160 }, { x: 860, y: 620 }, { x: 1220, y: 1040 }, { x: 1590, y: 990 }] },
    { id: 'vb-w-diag1', tier: 'arterial', points: [{ x: 860, y: 620 }, { x: 1220, y: 1040 }, { x: 1280, y: 1660 }] },
    { id: 'vb-w-v0', tier: 'avenue', points: sampleQuadCurve({ x: 420, y: 120 }, { x: 360, y: 1050 }, { x: 320, y: 2200 }) },
    { id: 'vb-w-v1', tier: 'arterial', points: sampleQuadCurve({ x: 860, y: 120 }, { x: 880, y: 980 }, { x: 740, y: 1960 }) },
    { id: 'vb-w-v2', tier: 'avenue', points: sampleQuadCurve({ x: 1240, y: 120 }, { x: 1280, y: 560 }, { x: 1220, y: 1040 }) },
    { id: 'vb-w-v3', tier: 'arterial', points: sampleQuadCurve({ x: 1560, y: 180 }, { x: 1580, y: 560 }, { x: 1590, y: 990 }) },
    { id: 'vb-w-rot0', tier: 'local', points: [{ x: 320, y: 1200 }, { x: 880, y: 1460 }] },
    { id: 'vb-w-rot1', tier: 'local', points: [{ x: 520, y: 860 }, { x: 1220, y: 1040 }] },
    // East Highlands curved ring & expressway
    { id: 'vb-e-h0', tier: 'avenue', points: sampleQuadCurve({ x: 2050, y: 240 }, { x: 2780, y: 180 }, { x: 3480, y: 280 }) },
    { id: 'vb-e-h1', tier: 'highway', points: sampleQuadCurve({ x: 2050, y: 560 }, { x: 2780, y: 620 }, { x: 3480, y: 520 }) },
    { id: 'vb-e-h2', tier: 'arterial', points: sampleQuadCurve({ x: 2110, y: 990 }, { x: 2840, y: 1040 }, { x: 3480, y: 920 }) },
    { id: 'vb-e-h3', tier: 'arterial', points: sampleQuadCurve({ x: 2210, y: 1260 }, { x: 2880, y: 1380 }, { x: 3460, y: 1320 }) },
    { id: 'vb-e-airc', tier: 'highway', points: [{ x: 2880, y: 1380 }, { x: 2880, y: 1520 }] },
    { id: 'vb-e-v0', tier: 'avenue', points: sampleQuadCurve({ x: 2280, y: 140 }, { x: 2240, y: 740 }, { x: 2210, y: 1260 }) },
    { id: 'vb-e-v1', tier: 'arterial', points: sampleQuadCurve({ x: 2740, y: 120 }, { x: 2760, y: 620 }, { x: 2820, y: 1040 }) },
    { id: 'vb-e-v2', tier: 'highway', points: [{ x: 2820, y: 1040 }, { x: 2880, y: 1380 }, { x: 2880, y: 1520 }] },
    { id: 'vb-e-v3', tier: 'avenue', points: sampleQuadCurve({ x: 3280, y: 180 }, { x: 3360, y: 880 }, { x: 3300, y: 1540 }) },
    { id: 'vb-e-diag', tier: 'arterial', points: [{ x: 2110, y: 990 }, { x: 2760, y: 620 }, { x: 3360, y: 320 }] },
    // Harbor Island curved perimeter & cross axes
    { id: 'vb-i-0', tier: 'arterial', points: sampleQuadCurve({ x: 1440, y: 1740 }, { x: 1740, y: 1590 }, { x: 2020, y: 1610 }) },
    { id: 'vb-i-1', tier: 'arterial', points: sampleQuadCurve({ x: 2020, y: 1610 }, { x: 2140, y: 1860 }, { x: 2130, y: 1880 }) },
    { id: 'vb-i-2', tier: 'arterial', points: sampleQuadCurve({ x: 2130, y: 1880 }, { x: 1960, y: 2220 }, { x: 1560, y: 2180 }) },
    { id: 'vb-i-3', tier: 'arterial', points: sampleQuadCurve({ x: 1560, y: 2180 }, { x: 1320, y: 2000 }, { x: 1440, y: 1740 }) },
    { id: 'vb-i-x', tier: 'avenue', points: [{ x: 1440, y: 1740 }, { x: 1740, y: 1920 }, { x: 2130, y: 1880 }] },
    { id: 'vb-i-y', tier: 'avenue', points: [{ x: 2020, y: 1610 }, { x: 1740, y: 1920 }, { x: 1560, y: 2180 }] },
    // Airport Isle ring & runway service loop
    { id: 'vb-a-0', tier: 'highway', points: [{ x: 2480, y: 1980 }, { x: 2880, y: 1820 }, { x: 3320, y: 1960 }] },
    { id: 'vb-a-1', tier: 'arterial', points: [{ x: 2480, y: 1980 }, { x: 2620, y: 2280 }, { x: 3360, y: 2260 }, { x: 3320, y: 1960 }] },
    { id: 'vb-a-2', tier: 'highway', points: [{ x: 2880, y: 1820 }, { x: 2940, y: 2200 }, { x: 2940, y: 2270 }] },
  ],
  starterStops: [
    { name: 'Northridge Plaza', districtId: 'vb-northridge', pos: { x: 860, y: 620 } },
    { name: 'Market Quay', districtId: 'vb-market', pos: { x: 740, y: 1460 } },
  ],
  ferryStarterStops: [
    { name: 'West Pier Dock', districtId: 'vb-core', pos: { x: 1560, y: 1280 } },
    { name: 'Island Wharf', districtId: 'vb-harbor-island', pos: { x: 1360, y: 1880 } },
  ],
  metroStarterStop: { name: 'Bayview Deep Tube', districtId: 'vb-tech', pos: { x: 2760, y: 620 } },
  cableStarterStops: [
    { name: 'Northwood Gondola', districtId: 'vb-northwood', pos: { x: 360, y: 560 } },
    { name: 'Highlands Summit', districtId: 'vb-highlands', pos: { x: 3260, y: 520 } },
  ],
  elevatedStarterStop: { name: 'East Docks Viaduct', districtId: 'vb-east-docks', pos: { x: 2820, y: 1040 } },
};

// =====================================================================
// 2. AURELIA CROSSING — 3600x2600 Grand Canal Archipelago + Cruise Port
// Diagonal S-curve Venetian lagoon, 3 islands, 9 bridges, 12 districts,
// 6 landmarks & Aurelia Grand Cruise Port
// =====================================================================
const AC_NE = chaikinClosed(
  [
    { x: 680, y: -600 },
    { x: 4400, y: -600 },
    { x: 4400, y: 2040 },
    { x: 3560, y: 1880 },
    { x: 3140, y: 1620 },
    { x: 2740, y: 1360 },
    { x: 2380, y: 1080 },
    { x: 2040, y: 860 },
    { x: 1620, y: 720 },
    { x: 1240, y: 620 },
    { x: 980, y: 440 },
    { x: 790, y: 120 },
  ],
  2
);

const AC_SW = chaikinClosed(
  [
    { x: -800, y: -600 },
    { x: 240, y: -600 },
    { x: 310, y: 220 },
    { x: 440, y: 680 },
    { x: 660, y: 1040 },
    { x: 890, y: 1360 },
    { x: 1140, y: 1640 },
    { x: 1480, y: 1860 },
    { x: 1940, y: 2020 },
    { x: 2480, y: 2140 },
    { x: 3120, y: 2240 },
    { x: 3580, y: 2480 },
    { x: 3680, y: 3200 },
    { x: -800, y: 3200 },
  ],
  2
);

const AC_OLD = chaikinClosed(
  [
    { x: 1000, y: 880 },
    { x: 1280, y: 780 },
    { x: 1600, y: 840 },
    { x: 1760, y: 1040 },
    { x: 1660, y: 1300 },
    { x: 1340, y: 1380 },
    { x: 1060, y: 1290 },
    { x: 930, y: 1090 },
  ],
  2
);

const AC_DELTA = chaikinClosed(
  [
    { x: 1960, y: 1180 },
    { x: 2280, y: 1080 },
    { x: 2560, y: 1240 },
    { x: 2620, y: 1510 },
    { x: 2360, y: 1660 },
    { x: 2020, y: 1570 },
    { x: 1880, y: 1370 },
  ],
  2
);

const AC_GLASS = chaikinClosed(
  [
    { x: 2780, y: 1540 },
    { x: 3080, y: 1480 },
    { x: 3290, y: 1660 },
    { x: 3280, y: 1920 },
    { x: 3000, y: 2020 },
    { x: 2740, y: 1900 },
    { x: 2680, y: 1710 },
  ],
  2
);

export const AURELIA_CROSSING: CityDef = {
  id: 'aurelia-crossing',
  name: 'Aurelia Crossing',
  regionLabel: 'Grand Canal Archipelago',
  subtitle: 'Three-island Venetian lagoon, radial piazzas, 9 bridges & Grand Cruise Port.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 60, minY: 60, maxX: 3540, maxY: 2540 },
  hubPos: { x: 1340, y: 1080 },
  hubName: 'Grand Piazza Hub',
  hubDistrictId: 'ac-sanmarco',
  seed: 229113,
  waterShallowPolygons: [
    inflatePoly(AC_NE, -18, 12, 1.02),
    inflatePoly(AC_SW, 18, -12, 1.02),
    inflatePoly(AC_OLD, 0, 0, 1.14),
    inflatePoly(AC_DELTA, 0, 0, 1.14),
    inflatePoly(AC_GLASS, 0, 0, 1.15),
  ],
  landPolygons: [AC_NE, AC_SW, AC_OLD, AC_DELTA, AC_GLASS],
  elevationContours: [
    chaikinClosed(
      [
        { x: 1600, y: 90 },
        { x: 2920, y: 80 },
        { x: 3020, y: 480 },
        { x: 2140, y: 560 },
        { x: 1520, y: 340 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 100, y: 1860 },
        { x: 920, y: 1940 },
        { x: 1040, y: 2440 },
        { x: 120, y: 2480 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    sampleQuadCurve({ x: 420, y: -120 }, { x: 1240, y: 740 }, { x: 3580, y: 2160 }, 16),
    sampleQuadCurve({ x: 760, y: 1260 }, { x: 1640, y: 1860 }, { x: 3540, y: 2260 }, 14),
  ],
  waterDecorPaths: [
    sampleQuadCurve({ x: 560, y: 120 }, { x: 1620, y: 860 }, { x: 3460, y: 2040 }, 12),
    sampleQuadCurve({ x: 860, y: 1380 }, { x: 1940, y: 1920 }, { x: 3320, y: 2160 }, 10),
  ],
  pierRects: [
    { x: 1610, y: 1240, w: 66, h: 20, angle: 0.25 },
    { x: 1940, y: 1480, w: 66, h: 20, angle: -0.2 },
    { x: 1700, y: 1980, w: 120, h: 24, angle: 0.32 },
  ],
  parks: [
    {
      id: 'ac-villa-gardens',
      name: 'Villa Aurelia Gardens',
      polygon: chaikinClosed([
        { x: 2080, y: 240 },
        { x: 2560, y: 220 },
        { x: 2580, y: 540 },
        { x: 2100, y: 560 },
      ], 2),
    },
    {
      id: 'ac-cloister-green',
      name: 'Cloister Square',
      polygon: chaikinClosed([
        { x: 1020, y: 920 },
        { x: 1240, y: 900 },
        { x: 1250, y: 1030 },
        { x: 1030, y: 1040 },
      ], 2),
    },
    {
      id: 'ac-cypress-hills',
      name: 'Cypress Hillside Reserve',
      polygon: chaikinClosed([
        { x: 160, y: 1420 },
        { x: 480, y: 1400 },
        { x: 520, y: 1740 },
        { x: 160, y: 1760 },
      ], 2),
    },
    {
      id: 'ac-olive-estate',
      name: 'Olive Grove Sanctuary',
      polygon: chaikinClosed([
        { x: 2980, y: 380 },
        { x: 3440, y: 360 },
        { x: 3460, y: 760 },
        { x: 3020, y: 780 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'ac-belltower',
      name: 'Bell Tower Quarter',
      kind: 'historic',
      polygon: chaikinClosed([
        { x: 820, y: 80 },
        { x: 1580, y: 80 },
        { x: 1580, y: 660 },
        { x: 960, y: 520 },
      ], 1),
      demandDensity: 1.4,
      blockDensity: 0.8,
      baseHeight: 0.72,
      labelPos: { x: 1220, y: 260 },
    },
    {
      id: 'ac-civic',
      name: 'Civic Loggia',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 1600, y: 80 },
        { x: 2340, y: 80 },
        { x: 2340, y: 860 },
        { x: 1600, y: 680 },
      ], 1),
      demandDensity: 1.72,
      blockDensity: 0.92,
      baseHeight: 0.94,
      labelPos: { x: 1920, y: 240 },
    },
    {
      id: 'ac-university',
      name: 'University Cloister',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 2360, y: 80 },
        { x: 2940, y: 80 },
        { x: 2940, y: 1240 },
        { x: 2360, y: 980 },
      ], 1),
      demandDensity: 1.24,
      blockDensity: 0.62,
      baseHeight: 0.6,
      labelPos: { x: 2660, y: 620 },
    },
    {
      id: 'ac-arsenal',
      name: 'East Arsenal',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 2960, y: 80 },
        { x: 3520, y: 80 },
        { x: 3520, y: 1520 },
        { x: 2960, y: 1280 },
      ], 1),
      demandDensity: 1.42,
      blockDensity: 0.78,
      baseHeight: 0.76,
      labelPos: { x: 3260, y: 840 },
    },
    {
      id: 'ac-sanmarco',
      name: 'San Marco Islet',
      kind: 'core',
      polygon: AC_OLD,
      demandDensity: 1.88,
      blockDensity: 0.96,
      baseHeight: 0.96,
      labelPos: { x: 1460, y: 940 },
    },
    {
      id: 'ac-delta',
      name: 'Delta Exchange',
      kind: 'market',
      polygon: AC_DELTA,
      demandDensity: 1.68,
      blockDensity: 0.9,
      baseHeight: 0.86,
      labelPos: { x: 2260, y: 1510 },
    },
    {
      id: 'ac-glassislet',
      name: 'Glassworks Islet',
      kind: 'historic',
      polygon: AC_GLASS,
      demandDensity: 1.48,
      blockDensity: 0.82,
      baseHeight: 0.74,
      labelPos: { x: 2980, y: 1620 },
    },
    {
      id: 'ac-bastion',
      name: 'West Bastion',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 80, y: 80 },
        { x: 320, y: 80 },
        { x: 640, y: 1080 },
        { x: 80, y: 1280 },
      ], 1),
      demandDensity: 0.74,
      blockDensity: 0.38,
      baseHeight: 0.36,
      labelPos: { x: 240, y: 620 },
    },
    {
      id: 'ac-cypress',
      name: 'Cypress Estates',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 80, y: 1300 },
        { x: 960, y: 1380 },
        { x: 960, y: 2040 },
        { x: 80, y: 2040 },
      ], 1),
      demandDensity: 0.96,
      blockDensity: 0.54,
      baseHeight: 0.48,
      labelPos: { x: 680, y: 1580 },
    },
    {
      id: 'ac-foundry',
      name: 'Old Foundry',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 80, y: 2060 },
        { x: 1460, y: 2060 },
        { x: 1460, y: 2520 },
        { x: 80, y: 2520 },
      ], 1),
      demandDensity: 1.28,
      blockDensity: 0.78,
      baseHeight: 0.66,
      labelPos: { x: 640, y: 2320 },
    },
    {
      id: 'ac-cruise-quarter',
      name: 'Grand Cruise Quarter',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 1480, y: 1960 },
        { x: 2480, y: 2140 },
        { x: 2480, y: 2520 },
        { x: 1480, y: 2520 },
      ], 1),
      demandDensity: 1.56,
      blockDensity: 0.72,
      baseHeight: 0.74,
      labelPos: { x: 2080, y: 2320 },
    },
    {
      id: 'ac-southgate',
      name: 'Southgate Hills',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 2500, y: 2180 },
        { x: 3520, y: 2340 },
        { x: 3520, y: 2520 },
        { x: 2500, y: 2520 },
      ], 1),
      demandDensity: 0.76,
      blockDensity: 0.42,
      baseHeight: 0.4,
      labelPos: { x: 3040, y: 2420 },
    },
  ],
  landmarks: [
    { id: 'ac-lm-basilica', name: 'Basilica San Marco', kind: 'cathedral', pos: { x: 1120, y: 960 }, radius: 260, demandBonus: 0.36 },
    { id: 'ac-lm-opera', name: 'Aurelia Opera House', kind: 'market-hall', pos: { x: 1960, y: 460 }, radius: 250, demandBonus: 0.34 },
    { id: 'ac-lm-uni', name: 'University Cloister', kind: 'campus', pos: { x: 2580, y: 400 }, radius: 260, demandBonus: 0.32 },
    { id: 'ac-lm-arsenal', name: 'Grand Arsenal Belltower', kind: 'citadel', pos: { x: 3240, y: 1040 }, radius: 250, demandBonus: 0.34 },
    { id: 'ac-lm-light', name: 'Lagoon Lighthouse', kind: 'lighthouse', pos: { x: 2760, y: 1820 }, radius: 220, demandBonus: 0.28 },
    { id: 'ac-lm-glass', name: 'Glassworks Pavilion', kind: 'observatory', pos: { x: 1180, y: 2120 }, radius: 240, demandBonus: 0.3 },
  ],
  gateway: {
    kind: 'cruise-port',
    name: 'Aurelia Cruise Terminal',
    pos: { x: 1760, y: 2240 },
    districtId: 'ac-cruise-quarter',
    unlockCost: 2500,
  },
  bridges: [
    { id: 'ac-br-nw', name: 'Rialto North Span', from: { x: 1040, y: 440 }, to: { x: 1240, y: 810 }, width: 26, style: 'arch' },
    { id: 'ac-br-west', name: 'Bastion Arch', from: { x: 660, y: 1080 }, to: { x: 960, y: 1090 }, width: 24, style: 'arch' },
    { id: 'ac-br-old-s', name: 'San Marco Viaduct', from: { x: 1340, y: 1350 }, to: { x: 1340, y: 1820 }, width: 26, style: 'viaduct' },
    { id: 'ac-br-twin', name: 'Twin-Islet Crossing', from: { x: 1700, y: 1180 }, to: { x: 1920, y: 1320 }, width: 26, style: 'arch' },
    { id: 'ac-br-cloister', name: 'Cloister Viaduct', from: { x: 2280, y: 960 }, to: { x: 2280, y: 1120 }, width: 26, style: 'viaduct' },
    { id: 'ac-br-delta-s', name: 'Cruise Port Cable Bridge', from: { x: 2280, y: 1620 }, to: { x: 2280, y: 2160 }, width: 28, style: 'cable-stayed' },
    { id: 'ac-br-del-gls', name: 'Glassworks Arch', from: { x: 2520, y: 1520 }, to: { x: 2740, y: 1690 }, width: 24, style: 'arch' },
    { id: 'ac-br-ars-gls', name: 'Arsenal Viaduct', from: { x: 3180, y: 1540 }, to: { x: 3040, y: 1740 }, width: 26, style: 'viaduct' },
    { id: 'ac-br-gls-sw', name: 'South Lagoon Suspension', from: { x: 3040, y: 1980 }, to: { x: 3040, y: 2240 }, width: 28, style: 'suspension' },
  ],
  roads: [
    // NE curved coastal cornice & diagonal boulevards
    { id: 'ac-ne-h0', tier: 'avenue', points: sampleQuadCurve({ x: 920, y: 220 }, { x: 2180, y: 160 }, { x: 3480, y: 260 }) },
    { id: 'ac-ne-h1', tier: 'highway', points: sampleQuadCurve({ x: 1040, y: 440 }, { x: 2280, y: 480 }, { x: 3480, y: 420 }) },
    { id: 'ac-ne-h2', tier: 'arterial', points: sampleQuadCurve({ x: 1420, y: 620 }, { x: 2360, y: 740 }, { x: 3480, y: 860 }) },
    { id: 'ac-ne-h3', tier: 'arterial', points: sampleQuadCurve({ x: 2280, y: 960 }, { x: 2840, y: 1180 }, { x: 3180, y: 1540 }) },
    { id: 'ac-ne-d0', tier: 'arterial', points: [{ x: 1040, y: 440 }, { x: 1560, y: 320 }, { x: 2280, y: 180 }] },
    { id: 'ac-ne-v0', tier: 'highway', points: [{ x: 2280, y: 180 }, { x: 2280, y: 960 }] },
    { id: 'ac-ne-v1', tier: 'avenue', points: [{ x: 1680, y: 160 }, { x: 1740, y: 640 }, { x: 2280, y: 960 }] },
    { id: 'ac-ne-v2', tier: 'arterial', points: [{ x: 2840, y: 180 }, { x: 2960, y: 840 }, { x: 3180, y: 1540 }] },
    { id: 'ac-ne-v3', tier: 'avenue', points: [{ x: 3440, y: 260 }, { x: 3480, y: 980 }, { x: 3440, y: 1720 }] },
    { id: 'ac-ne-c0', tier: 'local', points: [{ x: 3180, y: 1540 }, { x: 3440, y: 1720 }] },
    // San Marco Islet (OLD)
    { id: 'ac-old-h0', tier: 'highway', points: sampleQuadCurve({ x: 960, y: 1090 }, { x: 1340, y: 1080 }, { x: 1700, y: 1180 }) },
    { id: 'ac-old-v0', tier: 'arterial', points: [{ x: 1240, y: 810 }, { x: 1340, y: 1080 }, { x: 1340, y: 1350 }] },
    { id: 'ac-old-ring', tier: 'local', points: sampleQuadCurve({ x: 1080, y: 920 }, { x: 1340, y: 860 }, { x: 1600, y: 940 }) },
    // Delta Island
    { id: 'ac-del-h0', tier: 'arterial', points: sampleQuadCurve({ x: 1920, y: 1320 }, { x: 2280, y: 1360 }, { x: 2520, y: 1520 }) },
    { id: 'ac-del-v0', tier: 'highway', points: [{ x: 2280, y: 1120 }, { x: 2280, y: 1360 }, { x: 2280, y: 1620 }] },
    // Glassworks Outer Islet
    { id: 'ac-gls-h0', tier: 'arterial', points: [{ x: 2740, y: 1690 }, { x: 3040, y: 1740 }, { x: 3200, y: 1780 }] },
    { id: 'ac-gls-v0', tier: 'arterial', points: [{ x: 3040, y: 1740 }, { x: 3040, y: 1980 }] },
    // SW mainland sweeping curved roads + Cruise Port boulevard
    { id: 'ac-sw-c0', tier: 'avenue', points: sampleQuadCurve({ x: 120, y: 160 }, { x: 240, y: 740 }, { x: 660, y: 1080 }) },
    { id: 'ac-sw-c1', tier: 'highway', points: sampleQuadCurve({ x: 120, y: 860 }, { x: 420, y: 1360 }, { x: 1340, y: 1820 }) },
    { id: 'ac-sw-c2', tier: 'highway', points: sampleQuadCurve({ x: 1340, y: 1820 }, { x: 1820, y: 2040 }, { x: 2280, y: 2160 }) },
    { id: 'ac-sw-c3', tier: 'arterial', points: sampleQuadCurve({ x: 2280, y: 2160 }, { x: 2680, y: 2200 }, { x: 3040, y: 2240 }) },
    { id: 'ac-sw-c4', tier: 'avenue', points: [{ x: 3040, y: 2240 }, { x: 3440, y: 2420 }] },
    { id: 'ac-sw-h1', tier: 'arterial', points: sampleQuadCurve({ x: 120, y: 1680 }, { x: 880, y: 1920 }, { x: 1760, y: 2240 }) },
    { id: 'ac-sw-h2', tier: 'avenue', points: sampleQuadCurve({ x: 120, y: 2280 }, { x: 1200, y: 2440 }, { x: 2480, y: 2380 }) },
    { id: 'ac-sw-h3', tier: 'local', points: [{ x: 2480, y: 2380 }, { x: 3440, y: 2420 }] },
    { id: 'ac-sw-v0', tier: 'avenue', points: [{ x: 240, y: 740 }, { x: 180, y: 2280 }] },
    { id: 'ac-sw-v1', tier: 'arterial', points: [{ x: 660, y: 1080 }, { x: 620, y: 1840 }, { x: 760, y: 2400 }] },
    { id: 'ac-sw-v2', tier: 'arterial', points: [{ x: 1340, y: 1820 }, { x: 1280, y: 2420 }] },
    { id: 'ac-sw-v3', tier: 'highway', points: [{ x: 1760, y: 2240 }, { x: 2280, y: 2160 }, { x: 2280, y: 2400 }] },
  ],
  starterStops: [
    { name: 'Civic Loggia', districtId: 'ac-civic', pos: { x: 1680, y: 440 } },
    { name: 'Cypress Estates', districtId: 'ac-cypress', pos: { x: 620, y: 1840 } },
  ],
  ferryStarterStops: [
    { name: 'San Marco Dock', districtId: 'ac-sanmarco', pos: { x: 1580, y: 1200 } },
    { name: 'Delta Quay', districtId: 'ac-delta', pos: { x: 2020, y: 1460 } },
  ],
  metroStarterStop: { name: 'Delta Deep Tube', districtId: 'ac-delta', pos: { x: 2280, y: 1360 } },
  cableStarterStops: [
    { name: 'Bastion Gondola', districtId: 'ac-bastion', pos: { x: 360, y: 1200 } },
    { name: 'Arsenal Ridge', districtId: 'ac-arsenal', pos: { x: 2960, y: 840 } },
  ],
  elevatedStarterStop: { name: 'Glassworks Skyway', districtId: 'ac-glassislet', pos: { x: 3040, y: 1740 } },
};

// =====================================================================
// 3. MONTCLAIR BASIN — 3600x2600 Swiss Alpine Horseshoe Lake + Euro-Rail
// Curved alpine cornice highways, 2 lake islets, 5 bridges, 12 districts,
// 6 landmarks & Montclair Euro-Rail Terminal
// =====================================================================
const MC_LAND = chaikinClosed(
  [
    { x: -800, y: -600 },
    { x: 4400, y: -600 },
    { x: 4400, y: 720 },
    { x: 3380, y: 680 },
    { x: 2820, y: 630 },
    { x: 2240, y: 620 },
    { x: 1720, y: 680 },
    { x: 1320, y: 820 },
    { x: 1080, y: 1040 },
    { x: 1060, y: 1360 },
    { x: 1260, y: 1620 },
    { x: 1680, y: 1780 },
    { x: 2240, y: 1840 },
    { x: 2840, y: 1860 },
    { x: 3420, y: 1880 },
    { x: 4400, y: 1920 },
    { x: 4400, y: 3200 },
    { x: -800, y: 3200 },
  ],
  2
);

const MC_CHAPEL = chaikinClosed(
  [
    { x: 1940, y: 1080 },
    { x: 2240, y: 980 },
    { x: 2510, y: 1090 },
    { x: 2560, y: 1300 },
    { x: 2380, y: 1470 },
    { x: 2040, y: 1480 },
    { x: 1880, y: 1290 },
  ],
  2
);

const MC_GLACIER = chaikinClosed(
  [
    { x: 2880, y: 1080 },
    { x: 3160, y: 1010 },
    { x: 3390, y: 1150 },
    { x: 3410, y: 1390 },
    { x: 3180, y: 1510 },
    { x: 2910, y: 1440 },
    { x: 2820, y: 1260 },
  ],
  2
);

export const MONTCLAIR_BASIN: CityDef = {
  id: 'montclair-basin',
  name: 'Montclair Basin',
  regionLabel: 'Alpine Horseshoe Lake',
  subtitle: 'Sweeping glacial lake, twin islets, alpine switchbacks & Euro-Rail Terminal.',
  worldWidth: 3600,
  worldHeight: 2600,
  playBounds: { minX: 60, minY: 60, maxX: 3540, maxY: 2540 },
  hubPos: { x: 860, y: 1280 },
  hubName: 'West Quay Central',
  hubDistrictId: 'mc-westquay',
  seed: 314159,
  waterShallowPolygons: [
    inflatePoly(MC_CHAPEL, 0, 0, 1.15),
    inflatePoly(MC_GLACIER, 0, 0, 1.15),
    chaikinClosed(
      [
        { x: 1440, y: 1020 },
        { x: 1880, y: 790 },
        { x: 2740, y: 760 },
        { x: 3580, y: 820 },
        { x: 3580, y: 1700 },
        { x: 2720, y: 1740 },
        { x: 1820, y: 1680 },
        { x: 1420, y: 1420 },
      ],
      2
    ),
  ],
  landPolygons: [MC_LAND, MC_CHAPEL, MC_GLACIER],
  elevationContours: [
    chaikinClosed(
      [
        { x: 120, y: 80 },
        { x: 1320, y: 70 },
        { x: 1420, y: 380 },
        { x: 640, y: 460 },
        { x: 100, y: 580 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 2240, y: 70 },
        { x: 3520, y: 80 },
        { x: 3540, y: 420 },
        { x: 2820, y: 440 },
        { x: 2200, y: 310 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 160, y: 2040 },
        { x: 1280, y: 2080 },
        { x: 1420, y: 2520 },
        { x: 100, y: 2520 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 2120, y: 2160 },
        { x: 3520, y: 2140 },
        { x: 3540, y: 2520 },
        { x: 2040, y: 2520 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    sampleQuadCurve({ x: 1440, y: 1240 }, { x: 2040, y: 880 }, { x: 3580, y: 920 }, 12),
    sampleQuadCurve({ x: 1440, y: 1320 }, { x: 2180, y: 1660 }, { x: 3580, y: 1640 }, 12),
  ],
  waterDecorPaths: [
    sampleQuadCurve({ x: 1180, y: 1260 }, { x: 1960, y: 920 }, { x: 3480, y: 1180 }, 10),
    sampleQuadCurve({ x: 1480, y: 1520 }, { x: 2420, y: 1580 }, { x: 3420, y: 1460 }, 10),
  ],
  pierRects: [
    { x: 1020, y: 1220, w: 68, h: 20, angle: 0 },
    { x: 1860, y: 1240, w: 66, h: 20, angle: 0 },
    { x: 2800, y: 1250, w: 62, h: 20, angle: 0 },
  ],
  parks: [
    {
      id: 'mc-sprucewood',
      name: 'Sprucewood Alpine Reserve',
      polygon: chaikinClosed([
        { x: 180, y: 540 },
        { x: 520, y: 520 },
        { x: 540, y: 960 },
        { x: 200, y: 980 },
      ], 2),
    },
    {
      id: 'mc-chapel-meadow',
      name: 'Chapel Meadow',
      polygon: chaikinClosed([
        { x: 2020, y: 1060 },
        { x: 2420, y: 1060 },
        { x: 2440, y: 1170 },
        { x: 2000, y: 1170 },
      ], 2),
    },
    {
      id: 'mc-glacier-forest',
      name: 'Glacier Pine Forest',
      polygon: chaikinClosed([
        { x: 1580, y: 2180 },
        { x: 2040, y: 2160 },
        { x: 2060, y: 2440 },
        { x: 1540, y: 2440 },
      ], 2),
    },
    {
      id: 'mc-north-pine',
      name: 'High Ridge Conifers',
      polygon: chaikinClosed([
        { x: 1820, y: 120 },
        { x: 2380, y: 110 },
        { x: 2400, y: 310 },
        { x: 1840, y: 320 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'mc-westquay',
      name: 'West Quay Core',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 280, y: 940 },
        { x: 1060, y: 940 },
        { x: 1060, y: 1620 },
        { x: 280, y: 1620 },
      ], 1),
      demandDensity: 1.85,
      blockDensity: 0.94,
      baseHeight: 0.98,
      labelPos: { x: 560, y: 1380 },
    },
    {
      id: 'mc-pinecrest',
      name: 'Pinecrest Pass',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 80, y: 80 },
        { x: 960, y: 80 },
        { x: 960, y: 920 },
        { x: 80, y: 920 },
      ], 1),
      demandDensity: 0.72,
      blockDensity: 0.36,
      baseHeight: 0.36,
      labelPos: { x: 520, y: 420 },
    },
    {
      id: 'mc-summit',
      name: 'Summit Ridge',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 980, y: 80 },
        { x: 1740, y: 80 },
        { x: 1740, y: 660 },
        { x: 980, y: 780 },
      ], 1),
      demandDensity: 1.24,
      blockDensity: 0.62,
      baseHeight: 0.66,
      labelPos: { x: 1380, y: 260 },
    },
    {
      id: 'mc-watchmaker',
      name: 'Watchmaker Old Town',
      kind: 'historic',
      polygon: chaikinClosed([
        { x: 1760, y: 80 },
        { x: 2680, y: 80 },
        { x: 2680, y: 620 },
        { x: 1760, y: 640 },
      ], 1),
      demandDensity: 1.56,
      blockDensity: 0.88,
      baseHeight: 0.8,
      labelPos: { x: 2220, y: 480 },
    },
    {
      id: 'mc-eurorail',
      name: 'Euro-Rail Pass',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 2700, y: 80 },
        { x: 3520, y: 80 },
        { x: 3520, y: 660 },
        { x: 2700, y: 620 },
      ], 1),
      demandDensity: 1.48,
      blockDensity: 0.68,
      baseHeight: 0.72,
      labelPos: { x: 3060, y: 480 },
    },
    {
      id: 'mc-chapel',
      name: 'Chapel Islet',
      kind: 'historic',
      polygon: MC_CHAPEL,
      demandDensity: 1.66,
      blockDensity: 0.88,
      baseHeight: 0.84,
      labelPos: { x: 2240, y: 1380 },
    },
    {
      id: 'mc-glacier-islet',
      name: 'Glacier Point Islet',
      kind: 'market',
      polygon: MC_GLACIER,
      demandDensity: 1.5,
      blockDensity: 0.8,
      baseHeight: 0.76,
      labelPos: { x: 3140, y: 1390 },
    },
    {
      id: 'mc-southwest',
      name: 'Southwest Quay',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 80, y: 1640 },
        { x: 1180, y: 1640 },
        { x: 1180, y: 2140 },
        { x: 80, y: 2140 },
      ], 1),
      demandDensity: 1.32,
      blockDensity: 0.76,
      baseHeight: 0.66,
      labelPos: { x: 760, y: 1960 },
    },
    {
      id: 'mc-chalets',
      name: 'Alpine Chalet Slopes',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 80, y: 2160 },
        { x: 1180, y: 2160 },
        { x: 1180, y: 2520 },
        { x: 80, y: 2520 },
      ], 1),
      demandDensity: 0.66,
      blockDensity: 0.34,
      baseHeight: 0.34,
      labelPos: { x: 540, y: 2380 },
    },
    {
      id: 'mc-valley',
      name: 'Valley Station',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 1200, y: 1760 },
        { x: 2180, y: 1840 },
        { x: 2180, y: 2520 },
        { x: 1200, y: 2520 },
      ], 1),
      demandDensity: 1.44,
      blockDensity: 0.84,
      baseHeight: 0.74,
      labelPos: { x: 1680, y: 2040 },
    },
    {
      id: 'mc-glacier-depot',
      name: 'Glacier Depot',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 2200, y: 1860 },
        { x: 3020, y: 1880 },
        { x: 3020, y: 2520 },
        { x: 2200, y: 2520 },
      ], 1),
      demandDensity: 1.38,
      blockDensity: 0.8,
      baseHeight: 0.7,
      labelPos: { x: 2620, y: 2360 },
    },
    {
      id: 'mc-east-meadow',
      name: 'East Alpine Meadow',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 3040, y: 1900 },
        { x: 3520, y: 1920 },
        { x: 3520, y: 2520 },
        { x: 3040, y: 2520 },
      ], 1),
      demandDensity: 0.74,
      blockDensity: 0.38,
      baseHeight: 0.38,
      labelPos: { x: 3280, y: 2380 },
    },
  ],
  landmarks: [
    { id: 'mc-lm-obs', name: 'Montclair Observatory', kind: 'observatory', pos: { x: 360, y: 300 }, radius: 240, demandBonus: 0.3 },
    { id: 'mc-lm-chapel', name: 'Chapel of the Lake', kind: 'cathedral', pos: { x: 2240, y: 1140 }, radius: 240, demandBonus: 0.36 },
    { id: 'mc-lm-guild', name: 'Watchmaker Guild Hall', kind: 'market-hall', pos: { x: 1180, y: 480 }, radius: 250, demandBonus: 0.34 },
    { id: 'mc-lm-uni', name: 'Alpine University', kind: 'campus', pos: { x: 2240, y: 2120 }, radius: 260, demandBonus: 0.32 },
    { id: 'mc-lm-arena', name: 'Glacier Arena', kind: 'stadium', pos: { x: 3080, y: 2120 }, radius: 270, demandBonus: 0.38 },
    { id: 'mc-lm-bell', name: 'Summit Belltower', kind: 'citadel', pos: { x: 520, y: 2160 }, radius: 240, demandBonus: 0.28 },
  ],
  gateway: {
    kind: 'euro-rail',
    name: 'Montclair Euro-Rail',
    pos: { x: 3320, y: 240 },
    districtId: 'mc-eurorail',
    unlockCost: 2500,
  },
  bridges: [
    { id: 'mc-br-west', name: 'West Bay Cable Span', from: { x: 1680, y: 680 }, to: { x: 1680, y: 1780 }, width: 30, style: 'cable-stayed' },
    { id: 'mc-br-chapel-n', name: 'Chapel North Viaduct', from: { x: 2240, y: 600 }, to: { x: 2240, y: 1020 }, width: 26, style: 'viaduct' },
    { id: 'mc-br-chapel-s', name: 'Chapel South Arch', from: { x: 2240, y: 1460 }, to: { x: 2240, y: 1860 }, width: 26, style: 'arch' },
    { id: 'mc-br-glac-n', name: 'Glacier North Suspension', from: { x: 3140, y: 620 }, to: { x: 3140, y: 1040 }, width: 28, style: 'suspension' },
    { id: 'mc-br-glac-s', name: 'Glacier South Viaduct', from: { x: 3140, y: 1450 }, to: { x: 3140, y: 1890 }, width: 28, style: 'viaduct' },
  ],
  roads: [
    // Curved Alpine Cornice Highways wrapping the entire horseshoe shoreline
    { id: 'mc-n-h0', tier: 'highway', points: sampleQuadCurve({ x: 140, y: 420 }, { x: 1800, y: 320 }, { x: 3460, y: 360 }) },
    { id: 'mc-n-h1', tier: 'arterial', points: sampleQuadCurve({ x: 140, y: 660 }, { x: 1120, y: 620 }, { x: 1680, y: 680 }) },
    { id: 'mc-n-h2', tier: 'arterial', points: [{ x: 1680, y: 680 }, { x: 2240, y: 600 }, { x: 3140, y: 620 }, { x: 3480, y: 600 }] },
    { id: 'mc-s-h0', tier: 'highway', points: sampleQuadCurve({ x: 140, y: 2100 }, { x: 1820, y: 2240 }, { x: 3480, y: 2180 }) },
    { id: 'mc-s-h1', tier: 'arterial', points: sampleQuadCurve({ x: 140, y: 1880 }, { x: 1120, y: 1860 }, { x: 1680, y: 1780 }) },
    { id: 'mc-s-h2', tier: 'arterial', points: [{ x: 1680, y: 1780 }, { x: 2240, y: 1860 }, { x: 3140, y: 1890 }, { x: 3480, y: 1940 }] },
    // West Peninsula curved avenues
    { id: 'mc-w-v0', tier: 'avenue', points: sampleQuadCurve({ x: 240, y: 160 }, { x: 180, y: 1280 }, { x: 260, y: 2420 }) },
    { id: 'mc-w-v1', tier: 'arterial', points: sampleQuadCurve({ x: 580, y: 160 }, { x: 480, y: 1280 }, { x: 620, y: 2420 }) },
    { id: 'mc-w-v2', tier: 'highway', points: sampleQuadCurve({ x: 880, y: 160 }, { x: 860, y: 1280 }, { x: 920, y: 2420 }) },
    { id: 'mc-w-h0', tier: 'arterial', points: sampleQuadCurve({ x: 180, y: 1280 }, { x: 660, y: 1240 }, { x: 1040, y: 1220 }) },
    { id: 'mc-w-h1', tier: 'avenue', points: sampleQuadCurve({ x: 180, y: 960 }, { x: 620, y: 880 }, { x: 1160, y: 860 }) },
    { id: 'mc-w-h2', tier: 'avenue', points: sampleQuadCurve({ x: 180, y: 1620 }, { x: 620, y: 1640 }, { x: 1220, y: 1660 }) },
    // Diagonal alpine switchbacks North & South
    { id: 'mc-nd0', tier: 'arterial', points: [{ x: 580, y: 620 }, { x: 1180, y: 360 }, { x: 1840, y: 180 }, { x: 2640, y: 340 }, { x: 3320, y: 240 }, { x: 3460, y: 360 }] },
    { id: 'mc-nd1', tier: 'avenue', points: [{ x: 1180, y: 360 }, { x: 1680, y: 680 }] },
    { id: 'mc-nd2', tier: 'avenue', points: [{ x: 2640, y: 340 }, { x: 3140, y: 620 }] },
    { id: 'mc-sd0', tier: 'arterial', points: [{ x: 580, y: 1860 }, { x: 1180, y: 2180 }, { x: 1920, y: 2420 }, { x: 2760, y: 2220 }, { x: 3480, y: 2180 }] },
    { id: 'mc-sd1', tier: 'avenue', points: [{ x: 1180, y: 2180 }, { x: 1680, y: 1780 }] },
    { id: 'mc-sd2', tier: 'avenue', points: [{ x: 2760, y: 2220 }, { x: 3140, y: 1890 }] },
    { id: 'mc-nv0', tier: 'local', points: [{ x: 2240, y: 200 }, { x: 2240, y: 600 }] },
    { id: 'mc-sv0', tier: 'local', points: [{ x: 2240, y: 1860 }, { x: 2240, y: 2420 }] },
    // Chapel Islet
    { id: 'mc-c-h', tier: 'arterial', points: [{ x: 1930, y: 1240 }, { x: 2240, y: 1240 }, { x: 2510, y: 1260 }] },
    { id: 'mc-c-v', tier: 'arterial', points: [{ x: 2240, y: 1020 }, { x: 2240, y: 1240 }, { x: 2240, y: 1460 }] },
    // Glacier Point Islet
    { id: 'mc-g-h', tier: 'arterial', points: [{ x: 2860, y: 1260 }, { x: 3140, y: 1260 }, { x: 3360, y: 1260 }] },
    { id: 'mc-g-v', tier: 'arterial', points: [{ x: 3140, y: 1040 }, { x: 3140, y: 1260 }, { x: 3140, y: 1450 }] },
  ],
  starterStops: [
    { name: 'Summit Overlook', districtId: 'mc-summit', pos: { x: 1680, y: 380 } },
    { name: 'Valley Station', districtId: 'mc-valley', pos: { x: 1680, y: 2180 } },
  ],
  ferryStarterStops: [
    { name: 'West Quay Pier', districtId: 'mc-westquay', pos: { x: 1020, y: 1240 } },
    { name: 'Chapel Dock', districtId: 'mc-chapel', pos: { x: 1930, y: 1240 } },
  ],
  metroStarterStop: { name: 'Chapel Islet Tube', districtId: 'mc-chapel', pos: { x: 2240, y: 1240 } },
  cableStarterStops: [
    { name: 'Pinecrest Gondola', districtId: 'mc-pinecrest', pos: { x: 480, y: 260 } },
    { name: 'Watchmaker Summit', districtId: 'mc-watchmaker', pos: { x: 2640, y: 260 } },
  ],
  elevatedStarterStop: { name: 'Glacier Point Express', districtId: 'mc-glacier-islet', pos: { x: 3140, y: 1260 } },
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
