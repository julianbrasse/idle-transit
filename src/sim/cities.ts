import type { CityDef, CityId, Vec2 } from './types';

// Smooth closed polygons via Chaikin corner-cutting so coastlines feel organic and curved.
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
// VESPERA BAY — Sprawling Organic Crescent Harbor & River Estuary
// Outer terrain extends far past playBounds (-600..2200) so no square edge ever shows!
// =====================================================================
const VB_WEST_RAW: Vec2[] = [
  { x: -650, y: -550 },
  { x: 760, y: -550 },
  { x: 830, y: -120 },
  { x: 765, y: 120 },
  { x: 805, y: 270 },
  { x: 775, y: 410 },
  { x: 830, y: 540 },
  { x: 790, y: 660 },
  { x: 690, y: 735 },
  { x: 575, y: 765 },
  { x: 470, y: 855 },
  { x: 380, y: 960 },
  { x: 250, y: 1020 },
  { x: 105, y: 1085 },
  { x: -95, y: 1170 },
  { x: -340, y: 1320 },
  { x: -650, y: 1450 },
];

const VB_ISLAND_RAW: Vec2[] = [
  { x: 725, y: 795 },
  { x: 845, y: 760 },
  { x: 965, y: 810 },
  { x: 990, y: 910 },
  { x: 915, y: 995 },
  { x: 790, y: 1015 },
  { x: 685, y: 950 },
  { x: 675, y: 860 },
];

const VB_EAST_RAW: Vec2[] = [
  { x: 1005, y: -550 },
  { x: 2250, y: -550 },
  { x: 2250, y: 1550 },
  { x: 1480, y: 1550 },
  { x: 1340, y: 1240 },
  { x: 1210, y: 1050 },
  { x: 1110, y: 910 },
  { x: 1085, y: 750 },
  { x: 1025, y: 615 },
  { x: 970, y: 465 },
  { x: 1015, y: 315 },
  { x: 985, y: 135 },
  { x: 1030, y: -90 },
];

const VB_WEST = chaikinClosed(VB_WEST_RAW, 2);
const VB_ISLAND = chaikinClosed(VB_ISLAND_RAW, 2);
const VB_EAST = chaikinClosed(VB_EAST_RAW, 2);

export const VESPERA_BAY: CityDef = {
  id: 'vespera-bay',
  name: 'Vespera Bay',
  regionLabel: 'Coastal Estuary',
  subtitle: 'Curving harbor headlands & Harbor Island linked by suspension spans.',
  worldWidth: 1600,
  worldHeight: 1200,
  playBounds: { minX: 160, minY: 130, maxX: 1440, maxY: 1060 },
  hubPos: { x: 615, y: 550 },
  hubName: 'Vespera Central',
  hubDistrictId: 'vb-core',
  seed: 104729,
  waterShallowPolygons: [
    inflatePoly(VB_WEST, 0, 0, 1.032),
    inflatePoly(VB_ISLAND, 0, 0, 1.16),
    inflatePoly(VB_EAST, 0, 0, 1.035),
  ],
  landPolygons: [VB_WEST, VB_ISLAND, VB_EAST],
  elevationContours: [
    chaikinClosed(
      [
        { x: -120, y: 140 },
        { x: 350, y: 120 },
        { x: 460, y: 260 },
        { x: 340, y: 370 },
        { x: 120, y: 390 },
        { x: -120, y: 330 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 1260, y: 210 },
        { x: 1660, y: 180 },
        { x: 1750, y: 390 },
        { x: 1520, y: 490 },
        { x: 1290, y: 430 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 20, y: 560 },
        { x: 220, y: 590 },
        { x: 260, y: 740 },
        { x: 40, y: 810 },
        { x: -160, y: 720 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    [
      { x: 910, y: -320 },
      { x: 880, y: 160 },
      { x: 905, y: 440 },
      { x: 915, y: 650 },
      { x: 805, y: 735 },
      { x: 635, y: 840 },
      { x: 545, y: 1020 },
      { x: 460, y: 1380 },
    ],
    [
      { x: 915, y: 630 },
      { x: 1010, y: 740 },
      { x: 1055, y: 920 },
      { x: 1125, y: 1360 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: 902, y: -150 },
      { x: 885, y: 210 },
      { x: 908, y: 490 },
      { x: 865, y: 690 },
      { x: 660, y: 810 },
      { x: 580, y: 1080 },
    ],
    [
      { x: 945, y: 660 },
      { x: 1015, y: 775 },
      { x: 1045, y: 1040 },
    ],
  ],
  pierRects: [
    { x: 785, y: 465, w: 42, h: 12, angle: 0.08 },
    { x: 798, y: 515, w: 46, h: 12, angle: 0.08 },
    { x: 970, y: 482, w: 40, h: 12, angle: -0.06 },
    { x: 1042, y: 790, w: 44, h: 13, angle: -0.14 },
  ],
  parks: [
    {
      id: 'vb-botanic-park',
      name: 'Botanic Commons',
      polygon: chaikinClosed([
        { x: 265, y: 510 },
        { x: 430, y: 490 },
        { x: 455, y: 625 },
        { x: 280, y: 650 },
      ], 2),
    },
    {
      id: 'vb-headland-green',
      name: 'Harbor Esplanade',
      polygon: chaikinClosed([
        { x: 765, y: 810 },
        { x: 895, y: 798 },
        { x: 912, y: 858 },
        { x: 775, y: 870 },
      ], 2),
    },
    {
      id: 'vb-east-green',
      name: 'Eastgate Reserve',
      polygon: chaikinClosed([
        { x: 1185, y: 260 },
        { x: 1365, y: 240 },
        { x: 1385, y: 375 },
        { x: 1205, y: 390 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'vb-core',
      name: 'Financial Core',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 470, y: 390 },
        { x: 780, y: 380 },
        { x: 800, y: 650 },
        { x: 465, y: 665 },
      ], 1),
      demandDensity: 1.55,
      blockDensity: 0.94,
      baseHeight: 1.0,
      labelPos: { x: 695, y: 465 },
    },
    {
      id: 'vb-market',
      name: 'Waterfront Market',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 185, y: 685 },
        { x: 560, y: 690 },
        { x: 485, y: 875 },
        { x: 160, y: 940 },
      ], 1),
      demandDensity: 1.32,
      blockDensity: 0.85,
      baseHeight: 0.72,
      labelPos: { x: 315, y: 840 },
    },
    {
      id: 'vb-hillside',
      name: 'Hillside Terrace',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 180, y: 120 },
        { x: 740, y: 120 },
        { x: 760, y: 365 },
        { x: 190, y: 380 },
      ], 1),
      demandDensity: 1.08,
      blockDensity: 0.68,
      baseHeight: 0.56,
      labelPos: { x: 470, y: 230 },
    },
    {
      id: 'vb-botanic',
      name: 'Botanic Commons',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 145, y: 400 },
        { x: 455, y: 400 },
        { x: 455, y: 675 },
        { x: 145, y: 675 },
      ], 1),
      demandDensity: 0.94,
      blockDensity: 0.44,
      baseHeight: 0.44,
      labelPos: { x: 295, y: 470 },
    },
    {
      id: 'vb-island',
      name: 'Harbor Island',
      kind: 'historic',
      polygon: VB_ISLAND,
      demandDensity: 1.28,
      blockDensity: 0.78,
      baseHeight: 0.68,
      labelPos: { x: 830, y: 932 },
    },
    {
      id: 'vb-east-docks',
      name: 'East Docks',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 1020, y: 145 },
        { x: 1465, y: 145 },
        { x: 1465, y: 960 },
        { x: 1030, y: 940 },
      ], 1),
      demandDensity: 1.3,
      blockDensity: 0.8,
      baseHeight: 0.7,
      labelPos: { x: 1245, y: 635 },
    },
  ],
  bridges: [
    {
      id: 'vb-bridge-north',
      name: 'North Arch Bridge',
      from: { x: 785, y: 395 },
      to: { x: 1002, y: 395 },
      width: 26,
      style: 'arch',
    },
    {
      id: 'vb-bridge-harbor',
      name: 'Harbor Span',
      from: { x: 695, y: 695 },
      to: { x: 760, y: 805 },
      width: 24,
      style: 'suspension',
    },
    {
      id: 'vb-bridge-eastgate',
      name: 'Eastgate Causeway',
      from: { x: 955, y: 882 },
      to: { x: 1102, y: 855 },
      width: 22,
      style: 'viaduct',
    },
  ],
  roads: [
    // Regional outer links extending seamlessly off-screen
    {
      id: 'vb-r-west-ext',
      tier: 'arterial',
      points: [
        { x: -300, y: 530 },
        { x: 220, y: 550 },
        { x: 465, y: 550 },
        { x: 615, y: 550 },
        { x: 785, y: 550 },
      ],
    },
    {
      id: 'vb-r1',
      tier: 'arterial',
      points: [
        { x: -220, y: 380 },
        { x: 325, y: 395 },
        { x: 615, y: 395 },
        { x: 785, y: 395 },
      ],
    },
    {
      id: 'vb-r3',
      tier: 'arterial',
      points: [
        { x: 615, y: -120 },
        { x: 615, y: 265 },
        { x: 615, y: 395 },
        { x: 615, y: 550 },
        { x: 615, y: 685 },
        { x: 695, y: 695 },
      ],
    },
    {
      id: 'vb-r4',
      tier: 'avenue',
      points: [
        { x: 325, y: 185 },
        { x: 325, y: 395 },
        { x: 325, y: 550 },
        { x: 325, y: 745 },
        { x: 260, y: 920 },
        { x: 90, y: 1120 },
      ],
    },
    {
      id: 'vb-r5',
      tier: 'avenue',
      points: [
        { x: 180, y: 265 },
        { x: 470, y: 265 },
        { x: 615, y: 265 },
        { x: 740, y: 270 },
      ],
    },
    {
      id: 'vb-r6',
      tier: 'avenue',
      points: [
        { x: 225, y: 745 },
        { x: 430, y: 745 },
        { x: 545, y: 725 },
      ],
    },
    {
      id: 'vb-r7',
      tier: 'arterial',
      points: [
        { x: 470, y: 265 },
        { x: 470, y: 395 },
        { x: 470, y: 550 },
        { x: 470, y: 685 },
        { x: 430, y: 745 },
      ],
    },
    {
      id: 'vb-r8',
      tier: 'local',
      points: [
        { x: 725, y: 270 },
        { x: 735, y: 395 },
        { x: 735, y: 550 },
        { x: 695, y: 695 },
      ],
    },
    // Harbor Island roads
    {
      id: 'vb-r9',
      tier: 'arterial',
      points: [
        { x: 760, y: 805 },
        { x: 825, y: 895 },
        { x: 955, y: 882 },
      ],
    },
    {
      id: 'vb-r10',
      tier: 'local',
      points: [
        { x: 735, y: 905 },
        { x: 825, y: 955 },
        { x: 920, y: 920 },
      ],
    },
    // East Docks roads extending organically eastward
    {
      id: 'vb-r11',
      tier: 'arterial',
      points: [
        { x: 1002, y: 395 },
        { x: 1145, y: 395 },
        { x: 1350, y: 395 },
        { x: 1850, y: 365 },
      ],
    },
    {
      id: 'vb-r12',
      tier: 'arterial',
      points: [
        { x: 1145, y: -120 },
        { x: 1145, y: 395 },
        { x: 1145, y: 585 },
        { x: 1145, y: 765 },
        { x: 1102, y: 855 },
        { x: 1270, y: 970 },
        { x: 1420, y: 1260 },
      ],
    },
    {
      id: 'vb-r13',
      tier: 'avenue',
      points: [
        { x: 1030, y: 585 },
        { x: 1145, y: 585 },
        { x: 1380, y: 585 },
        { x: 1780, y: 615 },
      ],
    },
    {
      id: 'vb-r14',
      tier: 'avenue',
      points: [
        { x: 1320, y: 395 },
        { x: 1320, y: 585 },
        { x: 1320, y: 820 },
      ],
    },
  ],
  starterStops: [
    { name: 'Market Quay', districtId: 'vb-market', pos: { x: 430, y: 745 } },
    { name: 'Northridge Gate', districtId: 'vb-hillside', pos: { x: 615, y: 265 } },
  ],
  ferryStarterStops: [
    { name: 'West Pier Dock', districtId: 'vb-core', pos: { x: 785, y: 550 } },
    { name: 'East Pier Dock', districtId: 'vb-east-docks', pos: { x: 1020, y: 585 } },
  ],
  metroStarterStop: { name: 'Harbor Island Tube', districtId: 'vb-island', pos: { x: 825, y: 895 } },
};

// =====================================================================
// AURELIA CROSSING — Sprawling Meandering Twin-Channel River Valley
// =====================================================================
const AC_NORTH_RAW: Vec2[] = [
  { x: -650, y: -550 },
  { x: 2250, y: -550 },
  { x: 2250, y: 460 },
  { x: 1620, y: 515 },
  { x: 1295, y: 485 },
  { x: 1095, y: 410 },
  { x: 865, y: 355 },
  { x: 635, y: 382 },
  { x: 415, y: 455 },
  { x: 125, y: 490 },
  { x: -240, y: 430 },
  { x: -650, y: 410 },
];

const AC_ISLAND_RAW: Vec2[] = [
  { x: 505, y: 565 },
  { x: 695, y: 495 },
  { x: 895, y: 492 },
  { x: 1030, y: 572 },
  { x: 1005, y: 690 },
  { x: 845, y: 745 },
  { x: 625, y: 735 },
  { x: 492, y: 658 },
];

const AC_SOUTH_RAW: Vec2[] = [
  { x: -650, y: 720 },
  { x: -200, y: 735 },
  { x: 170, y: 765 },
  { x: 405, y: 815 },
  { x: 640, y: 875 },
  { x: 905, y: 885 },
  { x: 1140, y: 790 },
  { x: 1320, y: 730 },
  { x: 1680, y: 775 },
  { x: 2250, y: 740 },
  { x: 2250, y: 1650 },
  { x: -650, y: 1650 },
];

const AC_NORTH = chaikinClosed(AC_NORTH_RAW, 2);
const AC_ISLAND = chaikinClosed(AC_ISLAND_RAW, 2);
const AC_SOUTH = chaikinClosed(AC_SOUTH_RAW, 2);

export const AURELIA_CROSSING: CityDef = {
  id: 'aurelia-crossing',
  name: 'Aurelia Crossing',
  regionLabel: 'Twin-Channel River',
  subtitle: 'Historic Canal Island embraced by meandering channels and three crossings.',
  worldWidth: 1600,
  worldHeight: 1200,
  playBounds: { minX: 160, minY: 130, maxX: 1440, maxY: 1060 },
  hubPos: { x: 765, y: 618 },
  hubName: 'Canal Interchange',
  hubDistrictId: 'ac-canal',
  seed: 229113,
  waterShallowPolygons: [
    inflatePoly(AC_NORTH, 0, 0, 1.028),
    inflatePoly(AC_ISLAND, 0, 0, 1.15),
    inflatePoly(AC_SOUTH, 0, 0, 1.028),
  ],
  landPolygons: [AC_NORTH, AC_ISLAND, AC_SOUTH],
  elevationContours: [
    chaikinClosed(
      [
        { x: 140, y: 40 },
        { x: 460, y: 30 },
        { x: 520, y: 210 },
        { x: 220, y: 260 },
        { x: 70, y: 170 },
      ],
      2
    ),
    chaikinClosed(
      [
        { x: 1120, y: 920 },
        { x: 1480, y: 880 },
        { x: 1600, y: 1070 },
        { x: 1240, y: 1150 },
        { x: 1060, y: 1040 },
      ],
      2
    ),
  ],
  waterDeepPaths: [
    [
      { x: -380, y: 580 },
      { x: 160, y: 610 },
      { x: 410, y: 545 },
      { x: 645, y: 445 },
      { x: 895, y: 430 },
      { x: 1150, y: 540 },
      { x: 1420, y: 615 },
      { x: 1980, y: 600 },
    ],
    [
      { x: 350, y: 625 },
      { x: 545, y: 785 },
      { x: 815, y: 815 },
      { x: 1065, y: 745 },
      { x: 1240, y: 610 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: -160, y: 590 },
      { x: 340, y: 585 },
      { x: 635, y: 445 },
      { x: 920, y: 440 },
      { x: 1215, y: 590 },
      { x: 1760, y: 610 },
    ],
    [
      { x: 390, y: 640 },
      { x: 560, y: 780 },
      { x: 830, y: 805 },
      { x: 1110, y: 715 },
    ],
  ],
  parks: [
    {
      id: 'ac-uni-green',
      name: 'University Greenbelt',
      polygon: chaikinClosed([
        { x: 1000, y: 195 },
        { x: 1215, y: 185 },
        { x: 1235, y: 315 },
        { x: 1015, y: 330 },
      ], 2),
    },
    {
      id: 'ac-canal-garden',
      name: 'Lantern Gardens',
      polygon: chaikinClosed([
        { x: 530, y: 585 },
        { x: 635, y: 575 },
        { x: 645, y: 660 },
        { x: 540, y: 668 },
      ], 2),
    },
  ],
  districts: [
    {
      id: 'ac-civic',
      name: 'Civic Plaza',
      kind: 'core',
      polygon: chaikinClosed([
        { x: 520, y: 185 },
        { x: 955, y: 170 },
        { x: 970, y: 365 },
        { x: 515, y: 380 },
      ], 1),
      demandDensity: 1.5,
      blockDensity: 0.9,
      baseHeight: 0.94,
      labelPos: { x: 745, y: 245 },
    },
    {
      id: 'ac-northridge',
      name: 'Northridge Heights',
      kind: 'residential',
      polygon: chaikinClosed([
        { x: 175, y: 145 },
        { x: 495, y: 145 },
        { x: 495, y: 425 },
        { x: 175, y: 445 },
      ], 1),
      demandDensity: 1.06,
      blockDensity: 0.68,
      baseHeight: 0.56,
      labelPos: { x: 335, y: 265 },
    },
    {
      id: 'ac-university',
      name: 'University Greenbelt',
      kind: 'campus',
      polygon: chaikinClosed([
        { x: 980, y: 145 },
        { x: 1445, y: 145 },
        { x: 1445, y: 410 },
        { x: 980, y: 400 },
      ], 1),
      demandDensity: 1.15,
      blockDensity: 0.52,
      baseHeight: 0.52,
      labelPos: { x: 1275, y: 270 },
    },
    {
      id: 'ac-canal',
      name: 'Canal Quarter',
      kind: 'historic',
      polygon: AC_ISLAND,
      demandDensity: 1.62,
      blockDensity: 0.94,
      baseHeight: 0.88,
      labelPos: { x: 790, y: 558 },
    },
    {
      id: 'ac-foundry',
      name: 'West Foundry',
      kind: 'industrial',
      polygon: chaikinClosed([
        { x: 175, y: 785 },
        { x: 760, y: 860 },
        { x: 760, y: 1090 },
        { x: 175, y: 1090 },
      ], 1),
      demandDensity: 1.28,
      blockDensity: 0.82,
      baseHeight: 0.68,
      labelPos: { x: 450, y: 970 },
    },
    {
      id: 'ac-rivergate',
      name: 'Rivergate Exchange',
      kind: 'market',
      polygon: chaikinClosed([
        { x: 790, y: 860 },
        { x: 1445, y: 765 },
        { x: 1445, y: 1090 },
        { x: 790, y: 1090 },
      ], 1),
      demandDensity: 1.42,
      blockDensity: 0.88,
      baseHeight: 0.78,
      labelPos: { x: 1180, y: 935 },
    },
  ],
  bridges: [
    {
      id: 'ac-bridge-civic',
      name: 'Civic Viaduct',
      from: { x: 765, y: 368 },
      to: { x: 765, y: 500 },
      width: 26,
      style: 'viaduct',
    },
    {
      id: 'ac-bridge-foundry',
      name: 'Foundry Bridge',
      from: { x: 725, y: 735 },
      to: { x: 725, y: 878 },
      width: 24,
      style: 'arch',
    },
    {
      id: 'ac-bridge-eastgate',
      name: 'Eastgate Span',
      from: { x: 1205, y: 465 },
      to: { x: 1205, y: 775 },
      width: 24,
      style: 'suspension',
    },
  ],
  roads: [
    {
      id: 'ac-r1',
      tier: 'arterial',
      points: [
        { x: -240, y: 335 },
        { x: 355, y: 325 },
        { x: 550, y: 325 },
        { x: 765, y: 325 },
        { x: 960, y: 325 },
        { x: 1205, y: 350 },
        { x: 1780, y: 335 },
      ],
    },
    {
      id: 'ac-r2',
      tier: 'avenue',
      points: [
        { x: 355, y: -120 },
        { x: 355, y: 325 },
        { x: 355, y: 440 },
      ],
    },
    {
      id: 'ac-r3',
      tier: 'arterial',
      points: [
        { x: 765, y: -120 },
        { x: 765, y: 325 },
        { x: 765, y: 368 },
      ],
    },
    {
      id: 'ac-r4',
      tier: 'avenue',
      points: [
        { x: 1205, y: -80 },
        { x: 1205, y: 350 },
        { x: 1205, y: 465 },
      ],
    },
    {
      id: 'ac-r5',
      tier: 'arterial',
      points: [
        { x: 545, y: 618 },
        { x: 665, y: 618 },
        { x: 765, y: 618 },
        { x: 895, y: 618 },
        { x: 990, y: 618 },
      ],
    },
    {
      id: 'ac-r6',
      tier: 'arterial',
      points: [
        { x: 765, y: 500 },
        { x: 765, y: 618 },
        { x: 725, y: 735 },
      ],
    },
    {
      id: 'ac-r7',
      tier: 'arterial',
      points: [
        { x: -240, y: 925 },
        { x: 455, y: 945 },
        { x: 725, y: 945 },
        { x: 970, y: 945 },
        { x: 1205, y: 945 },
        { x: 1780, y: 920 },
      ],
    },
    {
      id: 'ac-r8',
      tier: 'arterial',
      points: [
        { x: 725, y: 878 },
        { x: 725, y: 945 },
        { x: 725, y: 1240 },
      ],
    },
    {
      id: 'ac-r9',
      tier: 'arterial',
      points: [
        { x: 1205, y: 775 },
        { x: 1205, y: 945 },
        { x: 1205, y: 1240 },
      ],
    },
    {
      id: 'ac-r10',
      tier: 'avenue',
      points: [
        { x: 455, y: 825 },
        { x: 455, y: 945 },
        { x: 455, y: 1200 },
      ],
    },
    {
      id: 'ac-r11',
      tier: 'avenue',
      points: [
        { x: 970, y: 855 },
        { x: 970, y: 945 },
        { x: 970, y: 1200 },
      ],
    },
  ],
  starterStops: [
    { name: 'Civic Hall', districtId: 'ac-civic', pos: { x: 765, y: 325 } },
    { name: 'Foundry Square', districtId: 'ac-foundry', pos: { x: 725, y: 945 } },
  ],
  ferryStarterStops: [
    { name: 'North Bank Wharf', districtId: 'ac-northridge', pos: { x: 355, y: 455 } },
    { name: 'South Wharf', districtId: 'ac-foundry', pos: { x: 455, y: 825 } },
  ],
  metroStarterStop: { name: 'Rivergate Tube', districtId: 'ac-rivergate', pos: { x: 1205, y: 945 } },
};

export const CITIES: Record<CityId, CityDef> = {
  'vespera-bay': VESPERA_BAY,
  'aurelia-crossing': AURELIA_CROSSING,
};

export const CITY_LIST: CityDef[] = [VESPERA_BAY, AURELIA_CROSSING];

export function getCityDef(id: CityId): CityDef {
  return CITIES[id] ?? VESPERA_BAY;
}
