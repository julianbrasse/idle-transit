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
// AURELIA CROSSING — Sprawling 2400x1800 Twin-Channel River Metropolis
// 9 districts, 5 bridges, full arterial street grid
// =====================================================================
const AC_NORTH_RAW: Vec2[] = [
  { x: -900, y: -700 },
  { x: 3300, y: -700 },
  { x: 3300, y: 690 },
  { x: 2400, y: 740 },
  { x: 1860, y: 680 },
  { x: 1520, y: 585 },
  { x: 1220, y: 530 },
  { x: 920, y: 560 },
  { x: 590, y: 655 },
  { x: 220, y: 705 },
  { x: -320, y: 640 },
  { x: -900, y: 610 },
];

const AC_ISLAND_RAW: Vec2[] = [
  { x: 720, y: 830 },
  { x: 990, y: 730 },
  { x: 1320, y: 728 },
  { x: 1510, y: 840 },
  { x: 1480, y: 1015 },
  { x: 1245, y: 1095 },
  { x: 910, y: 1085 },
  { x: 710, y: 970 },
];

const AC_SOUTH_RAW: Vec2[] = [
  { x: -900, y: 1060 },
  { x: -250, y: 1085 },
  { x: 220, y: 1125 },
  { x: 580, y: 1190 },
  { x: 910, y: 1275 },
  { x: 1310, y: 1290 },
  { x: 1640, y: 1155 },
  { x: 1920, y: 1075 },
  { x: 2420, y: 1125 },
  { x: 3300, y: 1090 },
  { x: 3300, y: 2450 },
  { x: -900, y: 2450 },
];

const AC_NORTH = chaikinClosed(AC_NORTH_RAW, 2);
const AC_ISLAND = chaikinClosed(AC_ISLAND_RAW, 2);
const AC_SOUTH = chaikinClosed(AC_SOUTH_RAW, 2);

export const AURELIA_CROSSING: CityDef = {
  id: 'aurelia-crossing',
  name: 'Aurelia Crossing',
  regionLabel: 'Twin-Channel River',
  subtitle: 'Historic Canal Island embraced by meandering channels & five crossings.',
  worldWidth: 2400,
  worldHeight: 1800,
  playBounds: { minX: 120, minY: 120, maxX: 2280, maxY: 1680 },
  hubPos: { x: 1120, y: 910 },
  hubName: 'Canal Interchange',
  hubDistrictId: 'ac-canal',
  seed: 229113,
  waterShallowPolygons: [
    inflatePoly(AC_NORTH, 0, 0, 1.024),
    inflatePoly(AC_ISLAND, 0, 0, 1.14),
    inflatePoly(AC_SOUTH, 0, 0, 1.024),
  ],
  landPolygons: [AC_NORTH, AC_ISLAND, AC_SOUTH],
  elevationContours: [
    chaikinClosed(
      [
        { x: 180, y: 120 },
        { x: 640, y: 100 },
        { x: 720, y: 310 },
        { x: 310, y: 370 },
        { x: 120, y: 250 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 1640, y: 1320 },
        { x: 2150, y: 1290 },
        { x: 2280, y: 1560 },
        { x: 1780, y: 1650 },
        { x: 1540, y: 1490 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    [
      { x: -450, y: 860 },
      { x: 220, y: 900 },
      { x: 580, y: 785 },
      { x: 920, y: 650 },
      { x: 1280, y: 635 },
      { x: 1640, y: 785 },
      { x: 2050, y: 900 },
      { x: 2800, y: 880 },
    ],
    [
      { x: 500, y: 915 },
      { x: 790, y: 1145 },
      { x: 1190, y: 1190 },
      { x: 1540, y: 1085 },
      { x: 1790, y: 890 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: -160, y: 865 },
      { x: 480, y: 855 },
      { x: 910, y: 650 },
      { x: 1320, y: 640 },
      { x: 1760, y: 850 },
      { x: 2500, y: 880 },
    ],
    [
      { x: 560, y: 935 },
      { x: 820, y: 1135 },
      { x: 1210, y: 1175 },
      { x: 1610, y: 1045 },
    ],
  ],
  parks: [
    {
      id: 'ac-uni-green',
      name: 'University Greenbelt',
      polygon: chaikinClosed([
        { x: 1420, y: 240 },
        { x: 1710, y: 220 },
        { x: 1735, y: 410 },
        { x: 1445, y: 430 },
      ], 2),
    },
    {
      id: 'ac-canal-garden',
      name: 'Lantern Gardens',
      polygon: chaikinClosed([
        { x: 760, y: 860 },
        { x: 925, y: 845 },
        { x: 940, y: 970 },
        { x: 775, y: 980 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'ac-northridge',
      name: 'Northridge Heights',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 140, y: 120 },
        { x: 720, y: 120 },
        { x: 720, y: 610 },
        { x: 140, y: 640 },
      ], 1),
      demandDensity: 1.08,
      blockDensity: 0.65,
      baseHeight: 0.54,
      labelPos: { x: 420, y: 310 },
    },
    {
      id: 'ac-civic',
      name: 'Civic Plaza',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 740, y: 120 },
        { x: 1360, y: 120 },
        { x: 1380, y: 520 },
        { x: 740, y: 540 },
      ], 1),
      demandDensity: 1.54,
      blockDensity: 0.92,
      baseHeight: 0.95,
      labelPos: { x: 1180, y: 240 },
    },
    {
      id: 'ac-university',
      name: 'University Greenbelt',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 1390, y: 120 },
        { x: 1920, y: 120 },
        { x: 1920, y: 590 },
        { x: 1390, y: 560 },
      ], 1),
      demandDensity: 1.18,
      blockDensity: 0.56,
      baseHeight: 0.52,
      labelPos: { x: 1650, y: 300 },
    },
    {
      id: 'ac-eastharbor',
      name: 'East Harbor',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 1940, y: 120 },
        { x: 2260, y: 120 },
        { x: 2260, y: 690 },
        { x: 1940, y: 660 },
      ], 1),
      demandDensity: 1.24,
      blockDensity: 0.72,
      baseHeight: 0.64,
      labelPos: { x: 2100, y: 340 },
    },
    {
      id: 'ac-canal',
      name: 'Canal Quarter',
      kind: 'historic',
      polygon: AC_ISLAND,
      demandDensity: 1.64,
      blockDensity: 0.94,
      baseHeight: 0.9,
      labelPos: { x: 1255, y: 810 },
    },
    {
      id: 'ac-oldmill',
      name: 'Old Mill',
      kind: 'historic',
      polygon: chaikinClosed([
        { x: 140, y: 1140 },
        { x: 640, y: 1200 },
        { x: 640, y: 1660 },
        { x: 140, y: 1660 },
      ], 1),
      demandDensity: 1.1,
      blockDensity: 0.68,
      baseHeight: 0.58,
      labelPos: { x: 360, y: 1450 },
    },
    {
      id: 'ac-foundry',
      name: 'West Foundry',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 660, y: 1240 },
        { x: 1240, y: 1290 },
        { x: 1240, y: 1660 },
        { x: 660, y: 1660 },
      ], 1),
      demandDensity: 1.32,
      blockDensity: 0.84,
      baseHeight: 0.72,
      labelPos: { x: 840, y: 1520 },
    },
    {
      id: 'ac-rivergate',
      name: 'Rivergate Exchange',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 1260, y: 1260 },
        { x: 1840, y: 1110 },
        { x: 1840, y: 1660 },
        { x: 1260, y: 1660 },
      ], 1),
      demandDensity: 1.44,
      blockDensity: 0.88,
      baseHeight: 0.8,
      labelPos: { x: 1550, y: 1450 },
    },
    {
      id: 'ac-southgate',
      name: 'Southgate Hills',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 1860, y: 1110 },
        { x: 2260, y: 1110 },
        { x: 2260, y: 1660 },
        { x: 1860, y: 1660 },
      ], 1),
      demandDensity: 1.12,
      blockDensity: 0.62,
      baseHeight: 0.56,
      labelPos: { x: 2070, y: 1440 },
    },
  ],
  bridges: [
    {
      id: 'ac-bridge-west',
      name: 'Westgate Crossing',
      from: { x: 460, y: 675 },
      to: { x: 460, y: 1175 },
      width: 24,
      style: 'arch',
    },
    {
      id: 'ac-bridge-civic',
      name: 'Civic Viaduct',
      from: { x: 1120, y: 540 },
      to: { x: 1120, y: 730 },
      width: 28,
      style: 'viaduct',
    },
    {
      id: 'ac-bridge-foundry',
      name: 'Foundry Bridge',
      from: { x: 1060, y: 1088 },
      to: { x: 1060, y: 1280 },
      width: 26,
      style: 'arch',
    },
    {
      id: 'ac-bridge-eastgate',
      name: 'Eastgate Span',
      from: { x: 1740, y: 660 },
      to: { x: 1740, y: 1120 },
      width: 26,
      style: 'suspension',
    },
    {
      id: 'ac-bridge-outer',
      name: 'Harbor Arch',
      from: { x: 2080, y: 705 },
      to: { x: 2080, y: 1095 },
      width: 24,
      style: 'viaduct',
    },
  ],
  roads: [
    // North bank horizontal & vertical grid
    { id: 'ac-nh0', tier: 'avenue', points: [{ x: 80, y: 240 }, { x: 2350, y: 240 }] },
    { id: 'ac-nh1', tier: 'arterial', points: [{ x: -200, y: 460 }, { x: 2400, y: 460 }] },
    { id: 'ac-nv0', tier: 'avenue', points: [{ x: 220, y: -120 }, { x: 220, y: 675 }] },
    { id: 'ac-nv1', tier: 'arterial', points: [{ x: 460, y: -120 }, { x: 460, y: 675 }] },
    { id: 'ac-nv2', tier: 'avenue', points: [{ x: 780, y: -120 }, { x: 780, y: 550 }] },
    { id: 'ac-nv3', tier: 'arterial', points: [{ x: 1120, y: -120 }, { x: 1120, y: 540 }] },
    { id: 'ac-nv4', tier: 'avenue', points: [{ x: 1420, y: -100 }, { x: 1420, y: 560 }] },
    { id: 'ac-nv5', tier: 'arterial', points: [{ x: 1740, y: -100 }, { x: 1740, y: 660 }] },
    { id: 'ac-nv6', tier: 'avenue', points: [{ x: 2080, y: -100 }, { x: 2080, y: 705 }] },
    // Canal Island connected grid
    { id: 'ac-ih0', tier: 'arterial', points: [{ x: 755, y: 910 }, { x: 1465, y: 910 }] },
    { id: 'ac-iv0', tier: 'arterial', points: [{ x: 1120, y: 730 }, { x: 1120, y: 910 }, { x: 1060, y: 1088 }] },
    { id: 'ac-iv1', tier: 'local', points: [{ x: 910, y: 780 }, { x: 910, y: 1040 }] },
    { id: 'ac-iv2', tier: 'local', points: [{ x: 1320, y: 775 }, { x: 1320, y: 1040 }] },
    // South bank horizontal & vertical grid
    { id: 'ac-sh0', tier: 'arterial', points: [{ x: -200, y: 1340 }, { x: 2450, y: 1340 }] },
    { id: 'ac-sh1', tier: 'avenue', points: [{ x: 80, y: 1580 }, { x: 2350, y: 1580 }] },
    { id: 'ac-sv0', tier: 'avenue', points: [{ x: 220, y: 1140 }, { x: 220, y: 1850 }] },
    { id: 'ac-sv1', tier: 'arterial', points: [{ x: 460, y: 1175 }, { x: 460, y: 1850 }] },
    { id: 'ac-sv2', tier: 'avenue', points: [{ x: 760, y: 1260 }, { x: 760, y: 1850 }] },
    { id: 'ac-sv3', tier: 'arterial', points: [{ x: 1060, y: 1280 }, { x: 1060, y: 1850 }] },
    { id: 'ac-sv4', tier: 'avenue', points: [{ x: 1420, y: 1245 }, { x: 1420, y: 1850 }] },
    { id: 'ac-sv5', tier: 'arterial', points: [{ x: 1740, y: 1120 }, { x: 1740, y: 1850 }] },
    { id: 'ac-sv6', tier: 'avenue', points: [{ x: 2080, y: 1095 }, { x: 2080, y: 1850 }] },
  ],
  starterStops: [
    { name: 'Civic Hall', districtId: 'ac-civic', pos: { x: 1120, y: 460 } },
    { name: 'Foundry Square', districtId: 'ac-foundry', pos: { x: 1060, y: 1340 } },
  ],
  ferryStarterStops: [
    { name: 'North Bank Wharf', districtId: 'ac-northridge', pos: { x: 590, y: 655 } },
    { name: 'South Wharf', districtId: 'ac-oldmill', pos: { x: 580, y: 1190 } },
  ],
  metroStarterStop: { name: 'Rivergate Tube', districtId: 'ac-rivergate', pos: { x: 1740, y: 1340 } },
  cableStarterStops: [
    { name: 'Northridge Gondola', districtId: 'ac-northridge', pos: { x: 460, y: 240 } },
    { name: 'Civic Overlook', districtId: 'ac-civic', pos: { x: 1120, y: 240 } },
  ],
  railStarterStop: { name: 'Harbor Arch Rail', districtId: 'ac-eastharbor', pos: { x: 2080, y: 460 } },
  hsrStarterStop: { name: 'West Mill Express', districtId: 'ac-oldmill', pos: { x: 220, y: 1340 } },
  maglevStarterStop: { name: 'Southgate Skyway', districtId: 'ac-southgate', pos: { x: 2080, y: 1340 } },
};

// =====================================================================
// MONTCLAIR BASIN — Sprawling 2400x1800 Alpine Lakeside Metropolis
// 9 districts, 4 lake crossings, terraced elevation contours, cable vistas
// =====================================================================
const MC_NORTH_RAW: Vec2[] = [
  { x: -900, y: -700 },
  { x: 3300, y: -700 },
  { x: 3300, y: 630 },
  { x: 2450, y: 660 },
  { x: 1940, y: 615 },
  { x: 1740, y: 590 },
  { x: 1460, y: 535 },
  { x: 1210, y: 540 },
  { x: 960, y: 550 },
  { x: 760, y: 585 },
  { x: 480, y: 665 },
  { x: 120, y: 740 },
  { x: -400, y: 680 },
  { x: -900, y: 640 },
];

const MC_ISLAND_RAW: Vec2[] = [
  { x: 950, y: 830 },
  { x: 1090, y: 740 },
  { x: 1320, y: 735 },
  { x: 1465, y: 825 },
  { x: 1475, y: 995 },
  { x: 1345, y: 1085 },
  { x: 1105, y: 1088 },
  { x: 955, y: 995 },
];

const MC_SOUTH_RAW: Vec2[] = [
  { x: -900, y: 1140 },
  { x: -240, y: 1150 },
  { x: 260, y: 1180 },
  { x: 760, y: 1200 },
  { x: 1030, y: 1255 },
  { x: 1210, y: 1245 },
  { x: 1460, y: 1265 },
  { x: 1740, y: 1185 },
  { x: 1980, y: 1125 },
  { x: 2450, y: 1165 },
  { x: 3300, y: 1140 },
  { x: 3300, y: 2450 },
  { x: -900, y: 2450 },
];

const MC_NORTH = chaikinClosed(MC_NORTH_RAW, 2);
const MC_ISLAND = chaikinClosed(MC_ISLAND_RAW, 2);
const MC_SOUTH = chaikinClosed(MC_SOUTH_RAW, 2);

export const MONTCLAIR_BASIN: CityDef = {
  id: 'montclair-basin',
  name: 'Montclair Basin',
  regionLabel: 'Alpine Lakeside',
  subtitle: 'Glacial lakefront, terraced alpine ridges & scenic cable crossings.',
  worldWidth: 2400,
  worldHeight: 1800,
  playBounds: { minX: 120, minY: 120, maxX: 2280, maxY: 1680 },
  hubPos: { x: 1210, y: 920 },
  hubName: 'Lakeside Central',
  hubDistrictId: 'mc-lakeside',
  seed: 314159,
  waterShallowPolygons: [
    inflatePoly(MC_NORTH, 0, 0, 1.022),
    inflatePoly(MC_ISLAND, 0, 0, 1.15),
    inflatePoly(MC_SOUTH, 0, 0, 1.022),
  ],
  landPolygons: [MC_NORTH, MC_ISLAND, MC_SOUTH],
  elevationContours: [
    chaikinClosed(
      [
        { x: 120, y: 90 },
        { x: 780, y: 70 },
        { x: 860, y: 280 },
        { x: 540, y: 360 },
        { x: 180, y: 310 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 1560, y: 80 },
        { x: 2280, y: 100 },
        { x: 2340, y: 340 },
        { x: 1940, y: 380 },
        { x: 1580, y: 270 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 300, y: 1470 },
        { x: 960, y: 1440 },
        { x: 1040, y: 1690 },
        { x: 240, y: 1710 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    [
      { x: -120, y: 880 },
      { x: 420, y: 870 },
      { x: 840, y: 760 },
      { x: 950, y: 650 },
      { x: 1510, y: 645 },
      { x: 1840, y: 820 },
      { x: 2560, y: 860 },
    ],
    [
      { x: 640, y: 1040 },
      { x: 960, y: 1150 },
      { x: 1480, y: 1165 },
      { x: 1820, y: 990 },
      { x: 2420, y: 980 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: 240, y: 890 },
      { x: 660, y: 895 },
      { x: 880, y: 720 },
    ],
    [
      { x: 1560, y: 740 },
      { x: 1880, y: 890 },
      { x: 2280, y: 900 },
    ],
  ],
  parks: [
    {
      id: 'mc-alpine-park',
      name: 'Pinecrest Gardens',
      polygon: chaikinClosed([
        { x: 240, y: 420 },
        { x: 440, y: 400 },
        { x: 470, y: 540 },
        { x: 255, y: 570 },
      ], 2),
    },
    {
      id: 'mc-island-green',
      name: 'Lakefront Promenade',
      polygon: chaikinClosed([
        { x: 1045, y: 785 },
        { x: 1160, y: 775 },
        { x: 1175, y: 840 },
        { x: 1055, y: 850 },
      ], 2),
    },
    {
      id: 'mc-south-park',
      name: 'Glacier Commons',
      polygon: chaikinClosed([
        { x: 1420, y: 1470 },
        { x: 1650, y: 1455 },
        { x: 1675, y: 1615 },
        { x: 1440, y: 1630 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'mc-lakeside',
      name: 'Lakeside Core',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 960, y: 740 },
        { x: 1470, y: 740 },
        { x: 1475, y: 1085 },
        { x: 955, y: 1085 },
      ], 1),
      demandDensity: 1.62,
      blockDensity: 0.92,
      baseHeight: 1.0,
      labelPos: { x: 1210, y: 1015 },
    },
    {
      id: 'mc-pinecrest',
      name: 'Pinecrest Heights',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 120, y: 120 },
        { x: 640, y: 120 },
        { x: 640, y: 590 },
        { x: 120, y: 650 },
      ], 1),
      demandDensity: 1.05,
      blockDensity: 0.56,
      baseHeight: 0.54,
      labelPos: { x: 380, y: 270 },
    },
    {
      id: 'mc-summit',
      name: 'Summit Ridge',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 650, y: 120 },
        { x: 1050, y: 120 },
        { x: 1050, y: 530 },
        { x: 650, y: 550 },
      ], 1),
      demandDensity: 1.18,
      blockDensity: 0.62,
      baseHeight: 0.68,
      labelPos: { x: 840, y: 270 },
    },
    {
      id: 'mc-watchmaker',
      name: 'Watchmaker Quarter',
      kind: 'historic',
      polygon: chaikinClosed([
        { x: 1060, y: 120 },
        { x: 1580, y: 120 },
        { x: 1580, y: 530 },
        { x: 1060, y: 530 },
      ], 1),
      demandDensity: 1.38,
      blockDensity: 0.85,
      baseHeight: 0.78,
      labelPos: { x: 1380, y: 290 },
    },
    {
      id: 'mc-panorama',
      name: 'Panorama Point',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 1600, y: 120 },
        { x: 2280, y: 120 },
        { x: 2280, y: 600 },
        { x: 1600, y: 580 },
      ], 1),
      demandDensity: 1.24,
      blockDensity: 0.68,
      baseHeight: 0.62,
      labelPos: { x: 1960, y: 270 },
    },
    {
      id: 'mc-oldtown',
      name: 'Old Town Quay',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 120, y: 1185 },
        { x: 880, y: 1200 },
        { x: 880, y: 1680 },
        { x: 120, y: 1680 },
      ], 1),
      demandDensity: 1.2,
      blockDensity: 0.72,
      baseHeight: 0.64,
      labelPos: { x: 480, y: 1495 },
    },
    {
      id: 'mc-valley',
      name: 'Valley Station',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 900, y: 1250 },
        { x: 1440, y: 1250 },
        { x: 1440, y: 1680 },
        { x: 900, y: 1680 },
      ], 1),
      demandDensity: 1.34,
      blockDensity: 0.82,
      baseHeight: 0.72,
      labelPos: { x: 1160, y: 1575 },
    },
    {
      id: 'mc-glacier',
      name: 'Glacier Terrace',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 1460, y: 1190 },
        { x: 1920, y: 1150 },
        { x: 1920, y: 1680 },
        { x: 1460, y: 1680 },
      ], 1),
      demandDensity: 1.28,
      blockDensity: 0.76,
      baseHeight: 0.66,
      labelPos: { x: 1710, y: 1575 },
    },
    {
      id: 'mc-eastshore',
      name: 'East Shore',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 1940, y: 1145 },
        { x: 2280, y: 1155 },
        { x: 2280, y: 1680 },
        { x: 1940, y: 1680 },
      ], 1),
      demandDensity: 1.12,
      blockDensity: 0.6,
      baseHeight: 0.56,
      labelPos: { x: 2110, y: 1560 },
    },
  ],
  bridges: [
    {
      id: 'mc-bridge-west',
      name: 'West Narrows Bridge',
      from: { x: 760, y: 585 },
      to: { x: 760, y: 1200 },
      width: 26,
      style: 'arch',
    },
    {
      id: 'mc-bridge-north',
      name: 'Promenade North Span',
      from: { x: 1210, y: 540 },
      to: { x: 1210, y: 740 },
      width: 26,
      style: 'viaduct',
    },
    {
      id: 'mc-bridge-south',
      name: 'Lakeside South Span',
      from: { x: 1210, y: 1088 },
      to: { x: 1210, y: 1245 },
      width: 26,
      style: 'viaduct',
    },
    {
      id: 'mc-bridge-east',
      name: 'East Lake Causeway',
      from: { x: 1740, y: 590 },
      to: { x: 1740, y: 1185 },
      width: 26,
      style: 'suspension',
    },
  ],
  roads: [
    // North alpine terrace grid
    { id: 'mc-nh0', tier: 'avenue', points: [{ x: 80, y: 240 }, { x: 2350, y: 240 }] },
    { id: 'mc-nh1', tier: 'arterial', points: [{ x: -160, y: 380 }, { x: 2400, y: 380 }] },
    { id: 'mc-nh2', tier: 'local', points: [{ x: 520, y: 540 }, { x: 1860, y: 540 }] },
    { id: 'mc-nv0', tier: 'avenue', points: [{ x: 420, y: -100 }, { x: 420, y: 665 }] },
    { id: 'mc-nv1', tier: 'arterial', points: [{ x: 760, y: -100 }, { x: 760, y: 585 }] },
    { id: 'mc-nv2', tier: 'arterial', points: [{ x: 1210, y: -100 }, { x: 1210, y: 540 }] },
    { id: 'mc-nv3', tier: 'avenue', points: [{ x: 1480, y: -80 }, { x: 1480, y: 540 }] },
    { id: 'mc-nv4', tier: 'arterial', points: [{ x: 1740, y: -80 }, { x: 1740, y: 590 }] },
    { id: 'mc-nv5', tier: 'avenue', points: [{ x: 2040, y: -80 }, { x: 2040, y: 620 }] },
    // Central Lakeside Island grid
    { id: 'mc-ih0', tier: 'arterial', points: [{ x: 965, y: 920 }, { x: 1465, y: 920 }] },
    { id: 'mc-iv0', tier: 'arterial', points: [{ x: 1210, y: 740 }, { x: 1210, y: 920 }, { x: 1210, y: 1088 }] },
    { id: 'mc-iv1', tier: 'local', points: [{ x: 1060, y: 785 }, { x: 1060, y: 1045 }] },
    { id: 'mc-iv2', tier: 'local', points: [{ x: 1365, y: 785 }, { x: 1365, y: 1045 }] },
    // South shore grid
    { id: 'mc-sh0', tier: 'arterial', points: [{ x: -160, y: 1410 }, { x: 2420, y: 1410 }] },
    { id: 'mc-sh1', tier: 'avenue', points: [{ x: 80, y: 1580 }, { x: 2350, y: 1580 }] },
    { id: 'mc-sv0', tier: 'avenue', points: [{ x: 420, y: 1185 }, { x: 420, y: 1850 }] },
    { id: 'mc-sv1', tier: 'arterial', points: [{ x: 760, y: 1200 }, { x: 760, y: 1850 }] },
    { id: 'mc-sv2', tier: 'arterial', points: [{ x: 1210, y: 1245 }, { x: 1210, y: 1850 }] },
    { id: 'mc-sv3', tier: 'avenue', points: [{ x: 1480, y: 1255 }, { x: 1480, y: 1850 }] },
    { id: 'mc-sv4', tier: 'arterial', points: [{ x: 1740, y: 1185 }, { x: 1740, y: 1850 }] },
    { id: 'mc-sv5', tier: 'avenue', points: [{ x: 2040, y: 1135 }, { x: 2040, y: 1850 }] },
  ],
  starterStops: [
    { name: 'Watchmaker Plaza', districtId: 'mc-watchmaker', pos: { x: 1210, y: 380 } },
    { name: 'Valley Market', districtId: 'mc-valley', pos: { x: 1210, y: 1410 } },
  ],
  ferryStarterStops: [
    { name: 'Old Town Pier', districtId: 'mc-lakeside', pos: { x: 960, y: 920 } },
    { name: 'West Quay Dock', districtId: 'mc-oldtown', pos: { x: 560, y: 1190 } },
  ],
  metroStarterStop: { name: 'Glacier Tube', districtId: 'mc-glacier', pos: { x: 1740, y: 1410 } },
  cableStarterStops: [
    { name: 'Summit Gondola', districtId: 'mc-summit', pos: { x: 760, y: 240 } },
    { name: 'Panorama Gondola', districtId: 'mc-panorama', pos: { x: 1740, y: 240 } },
  ],
  railStarterStop: { name: 'Pinecrest Rail', districtId: 'mc-pinecrest', pos: { x: 420, y: 380 } },
  hsrStarterStop: { name: 'East Shore Express', districtId: 'mc-eastshore', pos: { x: 2040, y: 1410 } },
  maglevStarterStop: { name: 'Glacier Skyway Terminal', districtId: 'mc-glacier', pos: { x: 1740, y: 1410 } },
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
