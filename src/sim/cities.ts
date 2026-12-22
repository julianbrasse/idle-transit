import type { CityDef, CityId, Vec2 } from './types';

function chaikinClosed(pts: Vec2[], iterations = 2): Vec2[] {
  let out = pts;
  for (let it = 0; it < iterations; it++) {
    const next: Vec2[] = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      const b = out[(i + 1) % out.length];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    out = next;
  }
  return out;
}

function inflatePoly(pts: Vec2[], offsetX: number, offsetY: number, scale = 1.04): Vec2[] {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return pts.map((p) => ({
    x: cx + (p.x - cx) * scale + offsetX,
    y: cy + (p.y - cy) * scale + offsetY,
  }));
}

// =====================================================================
// VESPERA BAY — Sprawling 2400x1800 Coastal Estuary Metropolis
// 9 districts, 4 bridges, dense arterial grid connected directly to bridges
// =====================================================================
const VB_WEST_RAW: Vec2[] = [
  { x: -900, y: -700 },
  { x: 1120, y: -700 },
  { x: 1185, y: -150 },
  { x: 1130, y: 200 },
  { x: 1165, y: 450 },
  { x: 1135, y: 680 },
  { x: 1185, y: 920 },
  { x: 1120, y: 1110 },
  { x: 960, y: 1210 },
  { x: 790, y: 1265 },
  { x: 645, y: 1390 },
  { x: 480, y: 1525 },
  { x: 250, y: 1620 },
  { x: -80, y: 1760 },
  { x: -900, y: 2200 },
];

const VB_ISLAND_RAW: Vec2[] = [
  { x: 1020, y: 1225 },
  { x: 1220, y: 1170 },
  { x: 1410, y: 1235 },
  { x: 1455, y: 1390 },
  { x: 1360, y: 1545 },
  { x: 1140, y: 1575 },
  { x: 970, y: 1465 },
  { x: 955, y: 1325 },
];

const VB_EAST_RAW: Vec2[] = [
  { x: 1445, y: -700 },
  { x: 3300, y: -700 },
  { x: 3300, y: 2400 },
  { x: 2050, y: 2400 },
  { x: 1850, y: 1920 },
  { x: 1670, y: 1620 },
  { x: 1570, y: 1360 },
  { x: 1530, y: 1120 },
  { x: 1460, y: 890 },
  { x: 1400, y: 660 },
  { x: 1445, y: 420 },
  { x: 1415, y: 175 },
  { x: 1465, y: -140 },
];

const VB_WEST = chaikinClosed(VB_WEST_RAW, 2);
const VB_ISLAND = chaikinClosed(VB_ISLAND_RAW, 2);
const VB_EAST = chaikinClosed(VB_EAST_RAW, 2);

export const VESPERA_BAY: CityDef = {
  id: 'vespera-bay',
  name: 'Vespera Bay',
  regionLabel: 'Coastal Estuary',
  subtitle: 'Sprawling twin peninsulas, Harbor Island & four bay crossings.',
  worldWidth: 2400,
  worldHeight: 1800,
  playBounds: { minX: 120, minY: 120, maxX: 2280, maxY: 1680 },
  hubPos: { x: 860, y: 800 },
  hubName: 'Vespera Central',
  hubDistrictId: 'vb-core',
  seed: 104729,
  waterShallowPolygons: [
    inflatePoly(VB_WEST, 0, 0, 1.028),
    inflatePoly(VB_ISLAND, 0, 0, 1.14),
    inflatePoly(VB_EAST, 0, 0, 1.028),
  ],
  landPolygons: [VB_WEST, VB_ISLAND, VB_EAST],
  elevationContours: [
    chaikinClosed(
      [
        { x: 80, y: 180 },
        { x: 520, y: 150 },
        { x: 640, y: 340 },
        { x: 460, y: 490 },
        { x: 180, y: 500 },
        { x: 20, y: 370 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 1780, y: 210 },
        { x: 2300, y: 180 },
        { x: 2400, y: 490 },
        { x: 2120, y: 610 },
        { x: 1820, y: 520 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 60, y: 920 },
        { x: 350, y: 940 },
        { x: 420, y: 1180 },
        { x: 140, y: 1260 },
        { x: -120, y: 1110 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    [
      { x: 1300, y: -400 },
      { x: 1275, y: 260 },
      { x: 1300, y: 640 },
      { x: 1310, y: 960 },
      { x: 1160, y: 1115 },
      { x: 920, y: 1310 },
      { x: 810, y: 1560 },
      { x: 700, y: 2050 },
    ],
    [
      { x: 1315, y: 940 },
      { x: 1445, y: 1110 },
      { x: 1515, y: 1380 },
      { x: 1610, y: 1960 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: 1295, y: -150 },
      { x: 1275, y: 320 },
      { x: 1298, y: 740 },
      { x: 1245, y: 1020 },
      { x: 940, y: 1240 },
      { x: 815, y: 1650 },
    ],
    [
      { x: 1360, y: 980 },
      { x: 1465, y: 1160 },
      { x: 1515, y: 1540 },
    ],
  ],
  pierRects: [
    { x: 1122, y: 640, w: 48, h: 14, angle: 0.06 },
    { x: 1138, y: 700, w: 52, h: 14, angle: 0.06 },
    { x: 1392, y: 675, w: 46, h: 14, angle: -0.06 },
    { x: 1485, y: 1185, w: 52, h: 14, angle: -0.1 },
  ],
  parks: [
    {
      id: 'vb-botanic-park',
      name: 'Botanic Commons',
      polygon: chaikinClosed([
        { x: 350, y: 690 },
        { x: 560, y: 670 },
        { x: 590, y: 865 },
        { x: 375, y: 895 },
      ], 2),
    },
    {
      id: 'vb-headland-green',
      name: 'Harbor Esplanade',
      polygon: chaikinClosed([
        { x: 1090, y: 1245 },
        { x: 1280, y: 1225 },
        { x: 1305, y: 1315 },
        { x: 1105, y: 1335 },
      ], 2),
    },
    {
      id: 'vb-east-green',
      name: 'Eastgate Reserve',
      polygon: chaikinClosed([
        { x: 1750, y: 310 },
        { x: 2010, y: 280 },
        { x: 2040, y: 470 },
        { x: 1780, y: 495 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'vb-core',
      name: 'Financial Core',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 640, y: 540 },
        { x: 1120, y: 530 },
        { x: 1135, y: 980 },
        { x: 635, y: 995 },
      ], 1),
      demandDensity: 1.58,
      blockDensity: 0.94,
      baseHeight: 1.0,
      labelPos: { x: 960, y: 685 },
    },
    {
      id: 'vb-northwood',
      name: 'Northwood Heights',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 140, y: 120 },
        { x: 640, y: 120 },
        { x: 640, y: 520 },
        { x: 140, y: 520 },
      ], 1),
      demandDensity: 1.06,
      blockDensity: 0.62,
      baseHeight: 0.52,
      labelPos: { x: 380, y: 270 },
    },
    {
      id: 'vb-hillside',
      name: 'Hillside Terrace',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 650, y: 120 },
        { x: 1120, y: 120 },
        { x: 1120, y: 520 },
        { x: 650, y: 520 },
      ], 1),
      demandDensity: 1.15,
      blockDensity: 0.72,
      baseHeight: 0.6,
      labelPos: { x: 960, y: 310 },
    },
    {
      id: 'vb-botanic',
      name: 'Botanic Commons',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 140, y: 540 },
        { x: 625, y: 540 },
        { x: 625, y: 990 },
        { x: 140, y: 990 },
      ], 1),
      demandDensity: 0.96,
      blockDensity: 0.44,
      baseHeight: 0.44,
      labelPos: { x: 350, y: 640 },
    },
    {
      id: 'vb-market',
      name: 'Waterfront Market',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 140, y: 1010 },
        { x: 860, y: 1010 },
        { x: 660, y: 1380 },
        { x: 140, y: 1520 },
      ], 1),
      demandDensity: 1.34,
      blockDensity: 0.84,
      baseHeight: 0.72,
      labelPos: { x: 365, y: 1275 },
    },
    {
      id: 'vb-island',
      name: 'Harbor Island',
      kind: 'historic',
      polygon: VB_ISLAND,
      demandDensity: 1.32,
      blockDensity: 0.78,
      baseHeight: 0.68,
      labelPos: { x: 1210, y: 1440 },
    },
    {
      id: 'vb-tech',
      name: 'Bayview Tech Park',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 1460, y: 120 },
        { x: 2260, y: 120 },
        { x: 2260, y: 640 },
        { x: 1460, y: 640 },
      ], 1),
      demandDensity: 1.38,
      blockDensity: 0.74,
      baseHeight: 0.78,
      labelPos: { x: 1890, y: 380 },
    },
    {
      id: 'vb-east-docks',
      name: 'East Docks',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 1460, y: 660 },
        { x: 2260, y: 660 },
        { x: 2260, y: 1180 },
        { x: 1460, y: 1180 },
      ], 1),
      demandDensity: 1.28,
      blockDensity: 0.8,
      baseHeight: 0.68,
      labelPos: { x: 1890, y: 920 },
    },
    {
      id: 'vb-south-pier',
      name: 'South Pier',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 1580, y: 1200 },
        { x: 2260, y: 1200 },
        { x: 2260, y: 1660 },
        { x: 1640, y: 1660 },
      ], 1),
      demandDensity: 1.22,
      blockDensity: 0.68,
      baseHeight: 0.62,
      labelPos: { x: 1960, y: 1450 },
    },
  ],
  bridges: [
    {
      id: 'vb-bridge-upper',
      name: 'Skyline Bridge',
      from: { x: 1130, y: 260 },
      to: { x: 1425, y: 260 },
      width: 26,
      style: 'arch',
    },
    {
      id: 'vb-bridge-north',
      name: 'North Arch Bridge',
      from: { x: 1135, y: 540 },
      to: { x: 1425, y: 540 },
      width: 28,
      style: 'arch',
    },
    {
      id: 'vb-bridge-harbor',
      name: 'Harbor Span',
      from: { x: 960, y: 1100 },
      to: { x: 1090, y: 1225 },
      width: 26,
      style: 'suspension',
    },
    {
      id: 'vb-bridge-eastgate',
      name: 'Eastgate Causeway',
      from: { x: 1410, y: 1350 },
      to: { x: 1565, y: 1320 },
      width: 24,
      style: 'viaduct',
    },
  ],
  roads: [
    // Horizontal arterials & avenues on West Peninsula (intersecting cleanly!)
    { id: 'vb-h0', tier: 'avenue', points: [{ x: 100, y: 260 }, { x: 1130, y: 260 }] },
    { id: 'vb-h1', tier: 'arterial', points: [{ x: -200, y: 540 }, { x: 1135, y: 540 }] },
    { id: 'vb-h2', tier: 'arterial', points: [{ x: -250, y: 800 }, { x: 1125, y: 800 }] },
    { id: 'vb-h3', tier: 'arterial', points: [{ x: 100, y: 1100 }, { x: 960, y: 1100 }] },
    { id: 'vb-h4', tier: 'avenue', points: [{ x: 100, y: 1360 }, { x: 640, y: 1360 }] },
    // Vertical arterials & avenues on West Peninsula
    { id: 'vb-v0', tier: 'avenue', points: [{ x: 280, y: -120 }, { x: 280, y: 1500 }] },
    { id: 'vb-v1', tier: 'arterial', points: [{ x: 560, y: -150 }, { x: 560, y: 1420 }] },
    { id: 'vb-v2', tier: 'arterial', points: [{ x: 860, y: -150 }, { x: 860, y: 1200 }] },
    { id: 'vb-v3', tier: 'avenue', points: [{ x: 1060, y: 260 }, { x: 1060, y: 1080 }] },
    // Harbor Island connected roads
    { id: 'vb-i0', tier: 'arterial', points: [{ x: 1090, y: 1225 }, { x: 1210, y: 1370 }, { x: 1410, y: 1350 }] },
    { id: 'vb-i1', tier: 'avenue', points: [{ x: 1030, y: 1410 }, { x: 1210, y: 1510 }, { x: 1355, y: 1440 }] },
    { id: 'vb-i2', tier: 'local', points: [{ x: 1210, y: 1370 }, { x: 1210, y: 1510 }] },
    // East Peninsula horizontal & vertical grid
    { id: 'vb-eh0', tier: 'avenue', points: [{ x: 1425, y: 260 }, { x: 2450, y: 260 }] },
    { id: 'vb-eh1', tier: 'arterial', points: [{ x: 1425, y: 540 }, { x: 2550, y: 540 }] },
    { id: 'vb-eh2', tier: 'arterial', points: [{ x: 1465, y: 820 }, { x: 2500, y: 820 }] },
    { id: 'vb-eh3', tier: 'avenue', points: [{ x: 1530, y: 1080 }, { x: 2380, y: 1080 }] },
    { id: 'vb-eh4', tier: 'arterial', points: [{ x: 1565, y: 1320 }, { x: 2350, y: 1320 }] },
    { id: 'vb-eh5', tier: 'local', points: [{ x: 1680, y: 1560 }, { x: 2240, y: 1560 }] },
    { id: 'vb-ev0', tier: 'arterial', points: [{ x: 1640, y: -150 }, { x: 1640, y: 1620 }] },
    { id: 'vb-ev1', tier: 'arterial', points: [{ x: 1940, y: -120 }, { x: 1940, y: 1640 }] },
    { id: 'vb-ev2', tier: 'avenue', points: [{ x: 2200, y: 120 }, { x: 2200, y: 1560 }] },
  ],
  starterStops: [
    { name: 'Market Quay', districtId: 'vb-market', pos: { x: 560, y: 1100 } },
    { name: 'Northridge Gate', districtId: 'vb-hillside', pos: { x: 860, y: 260 } },
  ],
  ferryStarterStops: [
    { name: 'West Pier Dock', districtId: 'vb-core', pos: { x: 1125, y: 800 } },
    { name: 'East Pier Dock', districtId: 'vb-east-docks', pos: { x: 1465, y: 820 } },
  ],
  metroStarterStop: { name: 'Harbor Island Tube', districtId: 'vb-island', pos: { x: 1210, y: 1370 } },
  cableStarterStops: [
    { name: 'Northwood Ridge', districtId: 'vb-northwood', pos: { x: 380, y: 260 } },
    { name: 'Hillside Peak', districtId: 'vb-hillside', pos: { x: 960, y: 260 } },
  ],
  railStarterStop: { name: 'Eastgate Regional', districtId: 'vb-east-docks', pos: { x: 1960, y: 690 } },
  hsrStarterStop: { name: 'Botanic Express', districtId: 'vb-botanic', pos: { x: 290, y: 860 } },
  maglevStarterStop: { name: 'Harbor Skyway Terminal', districtId: 'vb-south-pier', pos: { x: 1940, y: 1320 } },
};

// =====================================================================
// AURELIA CROSSING — Grand Canal Diagonal S-Curve Archipelago
// NE & SW mainlands + Historic Crescent Old Island + Diamond Delta Island
// 9 districts, 7 canal bridges, single connected arterial street network
// =====================================================================
const AC_NE_RAW: Vec2[] = [
  { x: 420, y: -700 },
  { x: 3300, y: -700 },
  { x: 3300, y: 1480 },
  { x: 2520, y: 1290 },
  { x: 2220, y: 1140 },
  { x: 1950, y: 990 },
  { x: 1760, y: 810 },
  { x: 1560, y: 665 },
  { x: 1280, y: 560 },
  { x: 990, y: 490 },
  { x: 740, y: 390 },
  { x: 570, y: 210 },
  { x: 490, y: -80 },
];

const AC_SW_RAW: Vec2[] = [
  { x: -900, y: -700 },
  { x: 120, y: -700 },
  { x: 160, y: 180 },
  { x: 260, y: 460 },
  { x: 410, y: 690 },
  { x: 540, y: 880 },
  { x: 710, y: 1080 },
  { x: 960, y: 1245 },
  { x: 1290, y: 1345 },
  { x: 1610, y: 1390 },
  { x: 1920, y: 1445 },
  { x: 2240, y: 1600 },
  { x: 2460, y: 1900 },
  { x: 2540, y: 2450 },
  { x: -900, y: 2450 },
];

const AC_OLD_RAW: Vec2[] = [
  { x: 720, y: 640 },
  { x: 920, y: 585 },
  { x: 1140, y: 635 },
  { x: 1245, y: 780 },
  { x: 1165, y: 955 },
  { x: 960, y: 1020 },
  { x: 765, y: 945 },
  { x: 675, y: 795 },
];

const AC_DELTA_RAW: Vec2[] = [
  { x: 1455, y: 920 },
  { x: 1675, y: 860 },
  { x: 1865, y: 985 },
  { x: 1895, y: 1165 },
  { x: 1690, y: 1255 },
  { x: 1465, y: 1175 },
  { x: 1395, y: 1040 },
];

const AC_NE = chaikinClosed(AC_NE_RAW, 2);
const AC_SW = chaikinClosed(AC_SW_RAW, 2);
const AC_OLD = chaikinClosed(AC_OLD_RAW, 2);
const AC_DELTA = chaikinClosed(AC_DELTA_RAW, 2);

export const AURELIA_CROSSING: CityDef = {
  id: 'aurelia-crossing',
  name: 'Aurelia Crossing',
  regionLabel: 'Grand Canal Archipelago',
  subtitle: 'Diagonal twin-island lagoon stitched by seven terracotta & stone bridges.',
  worldWidth: 2400,
  worldHeight: 1800,
  playBounds: { minX: 120, minY: 120, maxX: 2280, maxY: 1680 },
  hubPos: { x: 940, y: 790 },
  hubName: 'Grand Piazza Hub',
  hubDistrictId: 'ac-canal',
  seed: 229113,
  waterShallowPolygons: [
    inflatePoly(AC_NE, -16, 12, 1.028),
    inflatePoly(AC_SW, 16, -12, 1.028),
    inflatePoly(AC_OLD, 0, 0, 1.15),
    inflatePoly(AC_DELTA, 0, 0, 1.16),
  ],
  landPolygons: [AC_NE, AC_SW, AC_OLD, AC_DELTA],
  elevationContours: [
    chaikinClosed(
      [
        { x: 1120, y: 90 },
        { x: 1880, y: 90 },
        { x: 2040, y: 310 },
        { x: 1580, y: 400 },
        { x: 1080, y: 270 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 160, y: 1280 },
        { x: 640, y: 1320 },
        { x: 760, y: 1640 },
        { x: 220, y: 1690 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    [
      { x: 240, y: -220 },
      { x: 340, y: 280 },
      { x: 560, y: 580 },
      { x: 1310, y: 760 },
      { x: 1960, y: 1180 },
      { x: 2480, y: 1560 },
      { x: 2820, y: 1850 },
    ],
    [
      { x: 560, y: 760 },
      { x: 690, y: 1070 },
      { x: 1260, y: 1280 },
      { x: 1880, y: 1360 },
      { x: 2440, y: 1560 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: 290, y: 40 },
      { x: 470, y: 430 },
      { x: 710, y: 530 },
      { x: 1290, y: 710 },
      { x: 1960, y: 1080 },
      { x: 2420, y: 1470 },
    ],
    [
      { x: 600, y: 840 },
      { x: 740, y: 1130 },
      { x: 1280, y: 1310 },
      { x: 1940, y: 1350 },
    ],
  ],
  pierRects: [
    { x: 1110, y: 920, w: 62, h: 20, angle: 0.25 },
    { x: 1405, y: 1045, w: 62, h: 20, angle: -0.2 },
    { x: 550, y: 870, w: 56, h: 20, angle: 0.35 },
    { x: 1810, y: 855, w: 54, h: 20, angle: 0.4 },
  ],
  parks: [
    {
      id: 'ac-uni-green',
      name: 'Villa Aurelia Gardens',
      polygon: chaikinClosed([
        { x: 1410, y: 195 },
        { x: 1715, y: 185 },
        { x: 1735, y: 390 },
        { x: 1425, y: 400 },
      ], 2),
    },
    {
      id: 'ac-canal-garden',
      name: 'Cloister Square',
      polygon: chaikinClosed([
        { x: 735, y: 690 },
        { x: 870, y: 675 },
        { x: 880, y: 765 },
        { x: 745, y: 775 },
      ], 2),
    },
    {
      id: 'ac-mill-meadow',
      name: 'Cypress Promenade',
      polygon: chaikinClosed([
        { x: 175, y: 1090 },
        { x: 375, y: 1080 },
        { x: 395, y: 1225 },
        { x: 185, y: 1235 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'ac-northridge',
      name: 'Bell Tower Quarter',
      kind: 'historic',
      polygon: chaikinClosed([
        { x: 560, y: 120 },
        { x: 1060, y: 120 },
        { x: 1080, y: 495 },
        { x: 720, y: 390 },
        { x: 560, y: 215 },
      ], 1),
      demandDensity: 1.24,
      blockDensity: 0.78,
      baseHeight: 0.66,
      labelPos: { x: 830, y: 235 },
    },
    {
      id: 'ac-civic',
      name: 'Civic Loggia',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 1080, y: 120 },
        { x: 1520, y: 120 },
        { x: 1520, y: 585 },
        { x: 1080, y: 505 },
      ], 1),
      demandDensity: 1.56,
      blockDensity: 0.92,
      baseHeight: 0.95,
      labelPos: { x: 1290, y: 235 },
    },
    {
      id: 'ac-university',
      name: 'University Cloister',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 1540, y: 120 },
        { x: 1920, y: 120 },
        { x: 1920, y: 740 },
        { x: 1540, y: 650 },
      ], 1),
      demandDensity: 1.18,
      blockDensity: 0.58,
      baseHeight: 0.54,
      labelPos: { x: 1730, y: 270 },
    },
    {
      id: 'ac-eastharbor',
      name: 'East Arsenal',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 1940, y: 120 },
        { x: 2260, y: 120 },
        { x: 2260, y: 1120 },
        { x: 1940, y: 970 },
      ], 1),
      demandDensity: 1.32,
      blockDensity: 0.76,
      baseHeight: 0.68,
      labelPos: { x: 2110, y: 620 },
    },
    {
      id: 'ac-canal',
      name: 'San Marco Islet',
      kind: 'historic',
      polygon: AC_OLD,
      demandDensity: 1.68,
      blockDensity: 0.95,
      baseHeight: 0.92,
      labelPos: { x: 1065, y: 690 },
    },
    {
      id: 'ac-rivergate',
      name: 'Delta Exchange',
      kind: 'market',
      polygon: AC_DELTA,
      demandDensity: 1.52,
      blockDensity: 0.9,
      baseHeight: 0.84,
      labelPos: { x: 1655, y: 1150 },
    },
    {
      id: 'ac-oldmill',
      name: 'West Bastion',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 140, y: 120 },
        { x: 190, y: 120 },
        { x: 430, y: 740 },
        { x: 640, y: 1040 },
        { x: 640, y: 1280 },
        { x: 140, y: 1280 },
      ], 1),
      demandDensity: 1.12,
      blockDensity: 0.66,
      baseHeight: 0.56,
      labelPos: { x: 340, y: 930 },
    },
    {
      id: 'ac-foundry',
      name: 'Glassworks South',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 140, y: 1300 },
        { x: 1220, y: 1300 },
        { x: 1220, y: 1660 },
        { x: 140, y: 1660 },
      ], 1),
      demandDensity: 1.34,
      blockDensity: 0.82,
      baseHeight: 0.72,
      labelPos: { x: 760, y: 1585 },
    },
    {
      id: 'ac-southgate',
      name: 'Southgate Terrace',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 1240, y: 1360 },
        { x: 2260, y: 1560 },
        { x: 2260, y: 1660 },
        { x: 1240, y: 1660 },
      ], 1),
      demandDensity: 1.16,
      blockDensity: 0.64,
      baseHeight: 0.58,
      labelPos: { x: 1840, y: 1595 },
    },
  ],
  bridges: [
    {
      id: 'ac-bridge-nw',
      name: 'Rialto North Span',
      from: { x: 790, y: 395 },
      to: { x: 940, y: 610 },
      width: 24,
      style: 'arch',
    },
    {
      id: 'ac-bridge-west',
      name: 'Bastion Footbridge',
      from: { x: 460, y: 790 },
      to: { x: 705, y: 790 },
      width: 24,
      style: 'arch',
    },
    {
      id: 'ac-bridge-south',
      name: 'Glassworks Arch',
      from: { x: 940, y: 995 },
      to: { x: 940, y: 1255 },
      width: 26,
      style: 'viaduct',
    },
    {
      id: 'ac-bridge-chain',
      name: 'Twin-Islet Crossing',
      from: { x: 1185, y: 895 },
      to: { x: 1440, y: 1005 },
      width: 26,
      style: 'arch',
    },
    {
      id: 'ac-bridge-ne-delta',
      name: 'Cloister Viaduct',
      from: { x: 1660, y: 735 },
      to: { x: 1660, y: 905 },
      width: 26,
      style: 'viaduct',
    },
    {
      id: 'ac-bridge-delta-s',
      name: 'Delta South Bridge',
      from: { x: 1660, y: 1230 },
      to: { x: 1660, y: 1415 },
      width: 26,
      style: 'arch',
    },
    {
      id: 'ac-bridge-east',
      name: 'Arsenal Sea Span',
      from: { x: 2080, y: 1030 },
      to: { x: 2080, y: 1560 },
      width: 28,
      style: 'suspension',
    },
  ],
  roads: [
    // NE mainland grid
    { id: 'ac-ne-h0', tier: 'avenue', points: [{ x: 620, y: 180 }, { x: 2350, y: 180 }] },
    { id: 'ac-ne-h1', tier: 'arterial', points: [{ x: 700, y: 340 }, { x: 2350, y: 340 }] },
    { id: 'ac-ne-h2', tier: 'avenue', points: [{ x: 1080, y: 500 }, { x: 2350, y: 500 }] },
    { id: 'ac-ne-h3', tier: 'local', points: [{ x: 1700, y: 700 }, { x: 2350, y: 700 }] },
    { id: 'ac-ne-v0', tier: 'arterial', points: [{ x: 790, y: -100 }, { x: 790, y: 395 }] },
    { id: 'ac-ne-v1', tier: 'avenue', points: [{ x: 1220, y: -100 }, { x: 1220, y: 540 }] },
    { id: 'ac-ne-v2', tier: 'arterial', points: [{ x: 1660, y: -100 }, { x: 1660, y: 735 }] },
    { id: 'ac-ne-v3', tier: 'arterial', points: [{ x: 2080, y: -100 }, { x: 2080, y: 1030 }] },
    // San Marco Islet (OLD)
    { id: 'ac-old-h0', tier: 'arterial', points: [{ x: 705, y: 790 }, { x: 1185, y: 790 }] },
    { id: 'ac-old-v0', tier: 'arterial', points: [{ x: 940, y: 610 }, { x: 940, y: 995 }] },
    { id: 'ac-old-c0', tier: 'local', points: [{ x: 1185, y: 790 }, { x: 1185, y: 895 }] },
    // Delta Island
    { id: 'ac-del-h0', tier: 'arterial', points: [{ x: 1440, y: 1005 }, { x: 1660, y: 1060 }, { x: 1860, y: 1060 }] },
    { id: 'ac-del-v0', tier: 'arterial', points: [{ x: 1660, y: 905 }, { x: 1660, y: 1230 }] },
    // SW mainland grid
    { id: 'ac-sw-h0', tier: 'avenue', points: [{ x: -120, y: 1040 }, { x: 660, y: 1040 }] },
    { id: 'ac-sw-h1', tier: 'arterial', points: [{ x: -120, y: 1255 }, { x: 1020, y: 1255 }] },
    { id: 'ac-sw-h2', tier: 'arterial', points: [{ x: -120, y: 1480 }, { x: 2180, y: 1480 }] },
    { id: 'ac-sw-v0', tier: 'avenue', points: [{ x: 220, y: 520 }, { x: 220, y: 1800 }] },
    { id: 'ac-sw-v1', tier: 'arterial', points: [{ x: 460, y: 790 }, { x: 460, y: 1800 }] },
    { id: 'ac-sw-v2', tier: 'arterial', points: [{ x: 940, y: 1255 }, { x: 940, y: 1800 }] },
    { id: 'ac-sw-v3', tier: 'avenue', points: [{ x: 1320, y: 1360 }, { x: 1320, y: 1800 }] },
    { id: 'ac-sw-v4', tier: 'arterial', points: [{ x: 1660, y: 1415 }, { x: 1660, y: 1800 }] },
    { id: 'ac-sw-v5', tier: 'avenue', points: [{ x: 2080, y: 1480 }, { x: 2080, y: 1800 }] },
  ],
  starterStops: [
    { name: 'Civic Loggia', districtId: 'ac-civic', pos: { x: 1220, y: 340 } },
    { name: 'Bastion Market', districtId: 'ac-oldmill', pos: { x: 460, y: 1040 } },
  ],
  ferryStarterStops: [
    { name: 'San Marco Dock', districtId: 'ac-canal', pos: { x: 1120, y: 910 } },
    { name: 'Delta Quay', districtId: 'ac-rivergate', pos: { x: 1460, y: 1060 } },
  ],
  metroStarterStop: { name: 'Delta Deep Tube', districtId: 'ac-rivergate', pos: { x: 1660, y: 1060 } },
  cableStarterStops: [
    { name: 'Bastion Overlook', districtId: 'ac-oldmill', pos: { x: 360, y: 760 } },
    { name: 'Cloister Gondola', districtId: 'ac-university', pos: { x: 1580, y: 420 } },
  ],
  railStarterStop: { name: 'East Arsenal Rail', districtId: 'ac-eastharbor', pos: { x: 2020, y: 520 } },
  hsrStarterStop: { name: 'Glassworks Express', districtId: 'ac-foundry', pos: { x: 460, y: 1480 } },
  maglevStarterStop: { name: 'Arsenal Skyway', districtId: 'ac-eastharbor', pos: { x: 1980, y: 260 } },
};

// =====================================================================
// MONTCLAIR BASIN — Swiss Alpine Horseshoe Glacial Lake
// C-shaped mountain shore wrapping an open eastern glacial lake + Chapel Islet
// 9 districts, 4 scenic lake spans, dense pine groves & crisp alpine contours
// =====================================================================
const MC_LAND_RAW: Vec2[] = [
  { x: -900, y: -700 },
  { x: 3300, y: -700 },
  { x: 3300, y: 560 },
  { x: 2560, y: 560 },
  { x: 2220, y: 520 },
  { x: 1880, y: 515 },
  { x: 1520, y: 550 },
  { x: 1210, y: 600 },
  { x: 950, y: 680 },
  { x: 790, y: 820 },
  { x: 780, y: 990 },
  { x: 940, y: 1140 },
  { x: 1240, y: 1220 },
  { x: 1560, y: 1250 },
  { x: 1920, y: 1270 },
  { x: 2280, y: 1280 },
  { x: 2620, y: 1300 },
  { x: 3300, y: 1300 },
  { x: 3300, y: 2450 },
  { x: -900, y: 2450 },
];

const MC_ISLET_RAW: Vec2[] = [
  { x: 1540, y: 845 },
  { x: 1700, y: 780 },
  { x: 1865, y: 835 },
  { x: 1910, y: 945 },
  { x: 1815, y: 1055 },
  { x: 1615, y: 1065 },
  { x: 1495, y: 965 },
];

const MC_LAND = chaikinClosed(MC_LAND_RAW, 2);
const MC_ISLET = chaikinClosed(MC_ISLET_RAW, 2);

export const MONTCLAIR_BASIN: CityDef = {
  id: 'montclair-basin',
  name: 'Montclair Basin',
  regionLabel: 'Alpine Horseshoe Lake',
  subtitle: 'Dramatic glacial amphitheatre, Chapel Islet & high-ridge cableways.',
  worldWidth: 2400,
  worldHeight: 1800,
  playBounds: { minX: 120, minY: 120, maxX: 2280, maxY: 1680 },
  hubPos: { x: 560, y: 900 },
  hubName: 'West Quay Central',
  hubDistrictId: 'mc-lakeside',
  seed: 314159,
  waterShallowPolygons: [
    inflatePoly(MC_ISLET, 0, 0, 1.18),
    chaikinClosed(
      [
        { x: 960, y: 810 },
        { x: 1260, y: 660 },
        { x: 1860, y: 610 },
        { x: 2560, y: 635 },
        { x: 2560, y: 1215 },
        { x: 1840, y: 1185 },
        { x: 1240, y: 1120 },
        { x: 940, y: 970 },
      ],
      2
    ),
  ],
  landPolygons: [MC_LAND, MC_ISLET],
  elevationContours: [
    chaikinClosed(
      [
        { x: 90, y: 70 },
        { x: 860, y: 60 },
        { x: 940, y: 260 },
        { x: 460, y: 310 },
        { x: 110, y: 420 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 1520, y: 50 },
        { x: 2340, y: 70 },
        { x: 2380, y: 290 },
        { x: 1900, y: 320 },
        { x: 1540, y: 210 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 80, y: 1240 },
        { x: 320, y: 1260 },
        { x: 380, y: 1700 },
        { x: 70, y: 1720 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 1240, y: 1540 },
        { x: 2320, y: 1540 },
        { x: 2360, y: 1740 },
        { x: 1180, y: 1740 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    [
      { x: 1040, y: 910 },
      { x: 1280, y: 730 },
      { x: 1720, y: 675 },
      { x: 2260, y: 750 },
      { x: 2680, y: 840 },
    ],
    [
      { x: 1060, y: 940 },
      { x: 1320, y: 1125 },
      { x: 1760, y: 1165 },
      { x: 2280, y: 1065 },
      { x: 2700, y: 980 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: 840, y: 900 },
      { x: 1180, y: 760 },
      { x: 1510, y: 890 },
      { x: 1920, y: 860 },
      { x: 2560, y: 890 },
    ],
    [
      { x: 1180, y: 1060 },
      { x: 1520, y: 1040 },
      { x: 1920, y: 1060 },
      { x: 2480, y: 980 },
    ],
  ],
  pierRects: [
    { x: 765, y: 885, w: 66, h: 20, angle: 0 },
    { x: 1470, y: 925, w: 64, h: 20, angle: 0 },
    { x: 1920, y: 1245, w: 22, h: 48, angle: 0 },
  ],
  parks: [
    {
      id: 'mc-alpine-park',
      name: 'Sprucewood Reserve',
      polygon: chaikinClosed([
        { x: 195, y: 400 },
        { x: 385, y: 390 },
        { x: 400, y: 660 },
        { x: 200, y: 675 },
      ], 2),
    },
    {
      id: 'mc-island-green',
      name: 'Chapel Meadow',
      polygon: chaikinClosed([
        { x: 1595, y: 835 },
        { x: 1815, y: 830 },
        { x: 1825, y: 905 },
        { x: 1585, y: 900 },
      ], 2),
    },
    {
      id: 'mc-south-park',
      name: 'Glacier Pine Forest',
      polygon: chaikinClosed([
        { x: 1220, y: 1510 },
        { x: 1580, y: 1500 },
        { x: 1610, y: 1645 },
        { x: 1210, y: 1650 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'mc-lakeside',
      name: 'West Quay Core',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 140, y: 680 },
        { x: 760, y: 680 },
        { x: 760, y: 1120 },
        { x: 140, y: 1120 },
      ], 1),
      demandDensity: 1.62,
      blockDensity: 0.92,
      baseHeight: 1.0,
      labelPos: { x: 350, y: 990 },
    },
    {
      id: 'mc-pinecrest',
      name: 'Pinecrest Pass',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 120, y: 120 },
        { x: 640, y: 120 },
        { x: 640, y: 660 },
        { x: 120, y: 660 },
      ], 1),
      demandDensity: 1.08,
      blockDensity: 0.56,
      baseHeight: 0.54,
      labelPos: { x: 380, y: 245 },
    },
    {
      id: 'mc-summit',
      name: 'Summit Ridge',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 660, y: 120 },
        { x: 1080, y: 120 },
        { x: 1080, y: 580 },
        { x: 660, y: 620 },
      ], 1),
      demandDensity: 1.2,
      blockDensity: 0.62,
      baseHeight: 0.68,
      labelPos: { x: 870, y: 245 },
    },
    {
      id: 'mc-watchmaker',
      name: 'Watchmaker Cornice',
      kind: 'historic',
      polygon: chaikinClosed([
        { x: 1100, y: 120 },
        { x: 1620, y: 120 },
        { x: 1620, y: 510 },
        { x: 1100, y: 560 },
      ], 1),
      demandDensity: 1.4,
      blockDensity: 0.85,
      baseHeight: 0.78,
      labelPos: { x: 1360, y: 260 },
    },
    {
      id: 'mc-panorama',
      name: 'Panorama Heights',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 1640, y: 120 },
        { x: 2280, y: 120 },
        { x: 2280, y: 500 },
        { x: 1640, y: 495 },
      ], 1),
      demandDensity: 1.26,
      blockDensity: 0.68,
      baseHeight: 0.62,
      labelPos: { x: 1960, y: 255 },
    },
    {
      id: 'mc-chapel',
      name: 'Chapel Islet',
      kind: 'historic',
      polygon: MC_ISLET,
      demandDensity: 1.56,
      blockDensity: 0.86,
      baseHeight: 0.82,
      labelPos: { x: 1705, y: 1005 },
    },
    {
      id: 'mc-oldtown',
      name: 'Southwest Quay',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 120, y: 1140 },
        { x: 880, y: 1140 },
        { x: 880, y: 1680 },
        { x: 120, y: 1680 },
      ], 1),
      demandDensity: 1.24,
      blockDensity: 0.74,
      baseHeight: 0.66,
      labelPos: { x: 460, y: 1555 },
    },
    {
      id: 'mc-valley',
      name: 'Valley Station',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 900, y: 1260 },
        { x: 1580, y: 1270 },
        { x: 1580, y: 1680 },
        { x: 900, y: 1680 },
      ], 1),
      demandDensity: 1.38,
      blockDensity: 0.84,
      baseHeight: 0.74,
      labelPos: { x: 1180, y: 1585 },
    },
    {
      id: 'mc-glacier',
      name: 'Glacier Depot',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 1600, y: 1280 },
        { x: 2280, y: 1290 },
        { x: 2280, y: 1680 },
        { x: 1600, y: 1680 },
      ], 1),
      demandDensity: 1.32,
      blockDensity: 0.78,
      baseHeight: 0.68,
      labelPos: { x: 1960, y: 1595 },
    },
  ],
  bridges: [
    {
      id: 'mc-bridge-west',
      name: 'West Bay Viaduct',
      from: { x: 1140, y: 595 },
      to: { x: 1140, y: 1215 },
      width: 26,
      style: 'arch',
    },
    {
      id: 'mc-bridge-north',
      name: 'Chapel North Span',
      from: { x: 1700, y: 505 },
      to: { x: 1700, y: 815 },
      width: 26,
      style: 'viaduct',
    },
    {
      id: 'mc-bridge-south',
      name: 'Chapel South Span',
      from: { x: 1700, y: 1040 },
      to: { x: 1700, y: 1280 },
      width: 26,
      style: 'viaduct',
    },
    {
      id: 'mc-bridge-east',
      name: 'Glacier Lake Bridge',
      from: { x: 2080, y: 495 },
      to: { x: 2080, y: 1300 },
      width: 28,
      style: 'suspension',
    },
  ],
  roads: [
    // North alpine terrace cornice
    { id: 'mc-nh0', tier: 'avenue', points: [{ x: 80, y: 220 }, { x: 2350, y: 220 }] },
    { id: 'mc-nh1', tier: 'arterial', points: [{ x: 80, y: 380 }, { x: 2350, y: 380 }] },
    { id: 'mc-nh2', tier: 'local', points: [{ x: 80, y: 540 }, { x: 1140, y: 540 }, { x: 1700, y: 505 }] },
    // West C-bend peninsula
    { id: 'mc-wv0', tier: 'avenue', points: [{ x: 220, y: 60 }, { x: 220, y: 1740 }] },
    { id: 'mc-wv1', tier: 'arterial', points: [{ x: 420, y: 60 }, { x: 420, y: 1740 }] },
    { id: 'mc-wv2', tier: 'arterial', points: [{ x: 560, y: 60 }, { x: 560, y: 1740 }] },
    { id: 'mc-wh0', tier: 'local', points: [{ x: 80, y: 740 }, { x: 760, y: 740 }] },
    { id: 'mc-wh1', tier: 'arterial', points: [{ x: 80, y: 900 }, { x: 780, y: 900 }] },
    { id: 'mc-wh2', tier: 'local', points: [{ x: 80, y: 1080 }, { x: 760, y: 1080 }] },
    // North vertical feeders
    { id: 'mc-nv1', tier: 'avenue', points: [{ x: 780, y: -100 }, { x: 780, y: 740 }] },
    { id: 'mc-nv2', tier: 'arterial', points: [{ x: 1140, y: -100 }, { x: 1140, y: 595 }] },
    { id: 'mc-nv3', tier: 'avenue', points: [{ x: 1440, y: -100 }, { x: 1440, y: 505 }] },
    { id: 'mc-nv4', tier: 'arterial', points: [{ x: 1700, y: -100 }, { x: 1700, y: 505 }] },
    { id: 'mc-nv5', tier: 'avenue', points: [{ x: 2080, y: -100 }, { x: 2080, y: 495 }] },
    // Chapel Islet
    { id: 'mc-ih0', tier: 'arterial', points: [{ x: 1535, y: 930 }, { x: 1875, y: 930 }] },
    { id: 'mc-iv0', tier: 'arterial', points: [{ x: 1700, y: 815 }, { x: 1700, y: 1040 }] },
    // South shoreline cornice
    { id: 'mc-sh0', tier: 'avenue', points: [{ x: 80, y: 1300 }, { x: 2350, y: 1300 }] },
    { id: 'mc-sh1', tier: 'arterial', points: [{ x: 80, y: 1460 }, { x: 2350, y: 1460 }] },
    { id: 'mc-sh2', tier: 'avenue', points: [{ x: 80, y: 1620 }, { x: 2350, y: 1620 }] },
    { id: 'mc-sv1', tier: 'avenue', points: [{ x: 780, y: 1080 }, { x: 780, y: 1800 }] },
    { id: 'mc-sv2', tier: 'arterial', points: [{ x: 1140, y: 1215 }, { x: 1140, y: 1800 }] },
    { id: 'mc-sv3', tier: 'avenue', points: [{ x: 1440, y: 1280 }, { x: 1440, y: 1800 }] },
    { id: 'mc-sv4', tier: 'arterial', points: [{ x: 1700, y: 1280 }, { x: 1700, y: 1800 }] },
    { id: 'mc-sv5', tier: 'avenue', points: [{ x: 2080, y: 1300 }, { x: 2080, y: 1800 }] },
  ],
  starterStops: [
    { name: 'Watchmaker Overlook', districtId: 'mc-watchmaker', pos: { x: 1140, y: 380 } },
    { name: 'Valley Market', districtId: 'mc-valley', pos: { x: 1140, y: 1460 } },
  ],
  ferryStarterStops: [
    { name: 'West Quay Pier', districtId: 'mc-lakeside', pos: { x: 780, y: 900 } },
    { name: 'Chapel Dock', districtId: 'mc-chapel', pos: { x: 1535, y: 930 } },
  ],
  metroStarterStop: { name: 'Chapel Islet Tube', districtId: 'mc-chapel', pos: { x: 1700, y: 930 } },
  cableStarterStops: [
    { name: 'Pinecrest Gondola', districtId: 'mc-pinecrest', pos: { x: 560, y: 220 } },
    { name: 'Panorama Summit', districtId: 'mc-panorama', pos: { x: 1700, y: 220 } },
  ],
  railStarterStop: { name: 'Glacier Rail Depot', districtId: 'mc-glacier', pos: { x: 2080, y: 1460 } },
  hsrStarterStop: { name: 'Panorama Express', districtId: 'mc-panorama', pos: { x: 2080, y: 380 } },
  maglevStarterStop: { name: 'West Alpine Skyway', districtId: 'mc-oldtown', pos: { x: 420, y: 1460 } },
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
