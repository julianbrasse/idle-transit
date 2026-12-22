import type { CityDef, CityId } from './types';

export const VESPERA_BAY: CityDef = {
  id: 'vespera-bay',
  name: 'Vespera Bay',
  regionLabel: 'Coastal Estuary',
  subtitle: 'Twin peninsulas & Harbor Island linked by two suspension spans.',
  worldWidth: 1200,
  worldHeight: 900,
  hubPos: { x: 420, y: 405 },
  hubName: 'Vespera Central',
  hubDistrictId: 'vb-core',
  seed: 104729,
  waterShallowPolygons: [
    // Western peninsula coastal shelf
    [
      { x: 0, y: 0 },
      { x: 645, y: 0 },
      { x: 650, y: 155 },
      { x: 618, y: 290 },
      { x: 660, y: 408 },
      { x: 640, y: 515 },
      { x: 545, y: 565 },
      { x: 445, y: 590 },
      { x: 350, y: 690 },
      { x: 255, y: 785 },
      { x: 0, y: 805 },
    ],
    // Harbor Island coastal shelf
    [
      { x: 485, y: 625 },
      { x: 640, y: 585 },
      { x: 765, y: 640 },
      { x: 780, y: 775 },
      { x: 685, y: 855 },
      { x: 520, y: 838 },
      { x: 462, y: 740 },
    ],
    // East Docks peninsula shelf
    [
      { x: 765, y: 0 },
      { x: 1200, y: 0 },
      { x: 1200, y: 860 },
      { x: 960, y: 860 },
      { x: 870, y: 740 },
      { x: 840, y: 585 },
      { x: 765, y: 445 },
      { x: 745, y: 280 },
      { x: 760, y: 145 },
    ],
  ],
  landPolygons: [
    // West Peninsula (Mainland)
    [
      { x: 0, y: 0 },
      { x: 605, y: 0 },
      { x: 610, y: 150 },
      { x: 580, y: 278 },
      { x: 620, y: 402 },
      { x: 598, y: 495 },
      { x: 505, y: 538 },
      { x: 410, y: 562 },
      { x: 325, y: 660 },
      { x: 235, y: 750 },
      { x: 0, y: 765 },
    ],
    // Harbor Island
    [
      { x: 515, y: 642 },
      { x: 635, y: 612 },
      { x: 735, y: 658 },
      { x: 745, y: 755 },
      { x: 670, y: 822 },
      { x: 540, y: 808 },
      { x: 492, y: 730 },
    ],
    // East Peninsula (East Docks)
    [
      { x: 805, y: 0 },
      { x: 1200, y: 0 },
      { x: 1200, y: 825 },
      { x: 985, y: 825 },
      { x: 902, y: 715 },
      { x: 874, y: 575 },
      { x: 806, y: 438 },
      { x: 786, y: 278 },
      { x: 800, y: 148 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: 705, y: 0 },
      { x: 690, y: 185 },
      { x: 708, y: 345 },
      { x: 712, y: 490 },
      { x: 620, y: 565 },
      { x: 455, y: 640 },
      { x: 375, y: 785 },
      { x: 340, y: 900 },
    ],
    [
      { x: 730, y: 470 },
      { x: 785, y: 555 },
      { x: 815, y: 690 },
      { x: 830, y: 860 },
    ],
    [
      { x: 80, y: 835 },
      { x: 260, y: 840 },
      { x: 430, y: 862 },
      { x: 610, y: 878 },
      { x: 880, y: 868 },
    ],
  ],
  pierRects: [
    { x: 608, y: 325, w: 34, h: 10, angle: 0.08 },
    { x: 616, y: 365, w: 38, h: 10, angle: 0.08 },
    { x: 778, y: 332, w: 34, h: 10, angle: -0.06 },
    { x: 786, y: 380, w: 36, h: 10, angle: -0.06 },
    { x: 856, y: 625, w: 38, h: 11, angle: -0.14 },
  ],
  parks: [
    {
      id: 'vb-botanic-park',
      name: 'Botanic Commons',
      polygon: [
        { x: 115, y: 360 },
        { x: 252, y: 350 },
        { x: 268, y: 472 },
        { x: 132, y: 492 },
      ],
    },
    {
      id: 'vb-headland-green',
      name: 'Harbor Esplanade',
      polygon: [
        { x: 565, y: 650 },
        { x: 675, y: 642 },
        { x: 690, y: 692 },
        { x: 575, y: 700 },
      ],
    },
    {
      id: 'vb-east-green',
      name: 'Eastgate Reserve',
      polygon: [
        { x: 965, y: 120 },
        { x: 1110, y: 105 },
        { x: 1125, y: 215 },
        { x: 980, y: 228 },
      ],
    },
  ],
  districts: [
    {
      id: 'vb-core',
      name: 'Financial Core',
      kind: 'core',
      polygon: [
        { x: 295, y: 260 },
        { x: 565, y: 245 },
        { x: 595, y: 485 },
        { x: 290, y: 500 },
      ],
      demandDensity: 1.55,
      blockDensity: 0.96,
      baseHeight: 1.0,
      labelPos: { x: 430, y: 295 },
    },
    {
      id: 'vb-market',
      name: 'Waterfront Market',
      kind: 'market',
      polygon: [
        { x: 65, y: 515 },
        { x: 405, y: 515 },
        { x: 315, y: 670 },
        { x: 55, y: 720 },
      ],
      demandDensity: 1.32,
      blockDensity: 0.85,
      baseHeight: 0.72,
      labelPos: { x: 162, y: 658 },
    },
    {
      id: 'vb-hillside',
      name: 'Hillside Terrace',
      kind: 'residential',
      polygon: [
        { x: 45, y: 35 },
        { x: 565, y: 25 },
        { x: 575, y: 235 },
        { x: 50, y: 245 },
      ],
      demandDensity: 1.05,
      blockDensity: 0.68,
      baseHeight: 0.55,
      labelPos: { x: 295, y: 120 },
    },
    {
      id: 'vb-botanic',
      name: 'Botanic Commons',
      kind: 'campus',
      polygon: [
        { x: 35, y: 260 },
        { x: 280, y: 260 },
        { x: 280, y: 505 },
        { x: 35, y: 505 },
      ],
      demandDensity: 0.92,
      blockDensity: 0.42,
      baseHeight: 0.42,
      labelPos: { x: 165, y: 325 },
    },
    {
      id: 'vb-island',
      name: 'Harbor Island',
      kind: 'historic',
      polygon: [
        { x: 505, y: 625 },
        { x: 730, y: 625 },
        { x: 735, y: 805 },
        { x: 505, y: 805 },
      ],
      demandDensity: 1.24,
      blockDensity: 0.78,
      baseHeight: 0.66,
      labelPos: { x: 618, y: 745 },
    },
    {
      id: 'vb-east-docks',
      name: 'East Docks',
      kind: 'industrial',
      polygon: [
        { x: 805, y: 25 },
        { x: 1175, y: 25 },
        { x: 1175, y: 790 },
        { x: 805, y: 790 },
      ],
      demandDensity: 1.28,
      blockDensity: 0.8,
      baseHeight: 0.68,
      labelPos: { x: 995, y: 465 },
    },
  ],
  bridges: [
    {
      id: 'vb-bridge-north',
      name: 'North Arch Bridge',
      from: { x: 586, y: 260 },
      to: { x: 792, y: 260 },
      width: 24,
      style: 'arch',
    },
    {
      id: 'vb-bridge-harbor',
      name: 'Harbor Span',
      from: { x: 525, y: 520 },
      to: { x: 575, y: 642 },
      width: 22,
      style: 'suspension',
    },
    {
      id: 'vb-bridge-eastgate',
      name: 'Eastgate Causeway',
      from: { x: 725, y: 702 },
      to: { x: 896, y: 676 },
      width: 20,
      style: 'viaduct',
    },
  ],
  roads: [
    {
      id: 'vb-r1',
      tier: 'arterial',
      points: [
        { x: 90, y: 260 },
        { x: 295, y: 260 },
        { x: 420, y: 260 },
        { x: 586, y: 260 },
      ],
    },
    {
      id: 'vb-r2',
      tier: 'arterial',
      points: [
        { x: 80, y: 405 },
        { x: 250, y: 405 },
        { x: 420, y: 405 },
        { x: 590, y: 405 },
      ],
    },
    {
      id: 'vb-r3',
      tier: 'arterial',
      points: [
        { x: 420, y: 65 },
        { x: 420, y: 175 },
        { x: 420, y: 260 },
        { x: 420, y: 405 },
        { x: 420, y: 520 },
        { x: 525, y: 520 },
      ],
    },
    {
      id: 'vb-r4',
      tier: 'avenue',
      points: [
        { x: 165, y: 90 },
        { x: 165, y: 260 },
        { x: 165, y: 405 },
        { x: 165, y: 585 },
        { x: 165, y: 705 },
      ],
    },
    {
      id: 'vb-r5',
      tier: 'avenue',
      points: [
        { x: 95, y: 135 },
        { x: 295, y: 135 },
        { x: 420, y: 135 },
        { x: 555, y: 145 },
      ],
    },
    {
      id: 'vb-r6',
      tier: 'avenue',
      points: [
        { x: 95, y: 575 },
        { x: 245, y: 575 },
        { x: 355, y: 560 },
      ],
    },
    {
      id: 'vb-r7',
      tier: 'arterial',
      points: [
        { x: 295, y: 135 },
        { x: 295, y: 260 },
        { x: 295, y: 405 },
        { x: 295, y: 530 },
        { x: 205, y: 660 },
      ],
    },
    {
      id: 'vb-r8',
      tier: 'local',
      points: [
        { x: 520, y: 145 },
        { x: 530, y: 260 },
        { x: 530, y: 405 },
        { x: 525, y: 520 },
      ],
    },
    // Harbor Island roads
    {
      id: 'vb-r9',
      tier: 'arterial',
      points: [
        { x: 575, y: 642 },
        { x: 605, y: 720 },
        { x: 725, y: 702 },
      ],
    },
    {
      id: 'vb-r10',
      tier: 'local',
      points: [
        { x: 540, y: 745 },
        { x: 615, y: 775 },
        { x: 695, y: 745 },
      ],
    },
    // East Docks roads
    {
      id: 'vb-r11',
      tier: 'arterial',
      points: [
        { x: 792, y: 260 },
        { x: 920, y: 260 },
        { x: 1120, y: 260 },
      ],
    },
    {
      id: 'vb-r12',
      tier: 'arterial',
      points: [
        { x: 920, y: 95 },
        { x: 920, y: 260 },
        { x: 920, y: 445 },
        { x: 920, y: 615 },
        { x: 896, y: 676 },
        { x: 1035, y: 745 },
      ],
    },
    {
      id: 'vb-r13',
      tier: 'avenue',
      points: [
        { x: 830, y: 445 },
        { x: 920, y: 445 },
        { x: 1110, y: 445 },
      ],
    },
    {
      id: 'vb-r14',
      tier: 'avenue',
      points: [
        { x: 1065, y: 260 },
        { x: 1065, y: 445 },
        { x: 1065, y: 645 },
      ],
    },
  ],
  starterStops: [
    {
      name: 'Market Quay',
      districtId: 'vb-market',
      pos: { x: 245, y: 575 },
    },
    {
      name: 'Northridge Gate',
      districtId: 'vb-hillside',
      pos: { x: 420, y: 175 },
    },
  ],
};

export const AURELIA_CROSSING: CityDef = {
  id: 'aurelia-crossing',
  name: 'Aurelia Crossing',
  regionLabel: 'Twin-Channel River',
  subtitle: 'Historic Canal Island anchored between two river channels and three crossings.',
  worldWidth: 1200,
  worldHeight: 900,
  hubPos: { x: 560, y: 445 },
  hubName: 'Canal Interchange',
  hubDistrictId: 'ac-canal',
  seed: 229113,
  waterShallowPolygons: [
    // North Bank shelf
    [
      { x: 0, y: 0 },
      { x: 1200, y: 0 },
      { x: 1200, y: 315 },
      { x: 990, y: 345 },
      { x: 835, y: 295 },
      { x: 640, y: 255 },
      { x: 430, y: 278 },
      { x: 255, y: 348 },
      { x: 0, y: 365 },
    ],
    // Canal Island shelf
    [
      { x: 300, y: 390 },
      { x: 485, y: 325 },
      { x: 685, y: 320 },
      { x: 808, y: 395 },
      { x: 790, y: 525 },
      { x: 650, y: 582 },
      { x: 425, y: 570 },
      { x: 288, y: 495 },
    ],
    // South Bank shelf
    [
      { x: 0, y: 545 },
      { x: 225, y: 575 },
      { x: 410, y: 632 },
      { x: 655, y: 638 },
      { x: 865, y: 560 },
      { x: 1020, y: 515 },
      { x: 1200, y: 525 },
      { x: 1200, y: 900 },
      { x: 0, y: 900 },
    ],
  ],
  landPolygons: [
    // North Bank
    [
      { x: 0, y: 0 },
      { x: 1200, y: 0 },
      { x: 1200, y: 280 },
      { x: 985, y: 308 },
      { x: 840, y: 262 },
      { x: 645, y: 220 },
      { x: 425, y: 245 },
      { x: 250, y: 312 },
      { x: 0, y: 330 },
    ],
    // Historic Canal Island
    [
      { x: 332, y: 408 },
      { x: 488, y: 355 },
      { x: 668, y: 352 },
      { x: 774, y: 412 },
      { x: 758, y: 506 },
      { x: 638, y: 548 },
      { x: 432, y: 538 },
      { x: 322, y: 482 },
    ],
    // South Bank
    [
      { x: 0, y: 585 },
      { x: 220, y: 615 },
      { x: 405, y: 668 },
      { x: 660, y: 675 },
      { x: 870, y: 598 },
      { x: 1025, y: 552 },
      { x: 1200, y: 562 },
      { x: 1200, y: 900 },
      { x: 0, y: 900 },
    ],
  ],
  waterDecorPaths: [
    [
      { x: 0, y: 455 },
      { x: 185, y: 415 },
      { x: 375, y: 315 },
      { x: 565, y: 285 },
      { x: 775, y: 318 },
      { x: 970, y: 425 },
      { x: 1200, y: 418 },
    ],
    [
      { x: 185, y: 475 },
      { x: 345, y: 585 },
      { x: 575, y: 612 },
      { x: 785, y: 575 },
      { x: 970, y: 438 },
    ],
  ],
  parks: [
    {
      id: 'ac-uni-green',
      name: 'University Greenbelt',
      polygon: [
        { x: 760, y: 78 },
        { x: 940, y: 70 },
        { x: 958, y: 185 },
        { x: 775, y: 196 },
      ],
    },
    {
      id: 'ac-canal-garden',
      name: 'Lantern Gardens',
      polygon: [
        { x: 356, y: 425 },
        { x: 446, y: 412 },
        { x: 454, y: 478 },
        { x: 365, y: 486 },
      ],
    },
  ],
  districts: [
    {
      id: 'ac-civic',
      name: 'Civic Plaza',
      kind: 'core',
      polygon: [
        { x: 335, y: 55 },
        { x: 725, y: 45 },
        { x: 735, y: 220 },
        { x: 325, y: 245 },
      ],
      demandDensity: 1.48,
      blockDensity: 0.9,
      baseHeight: 0.92,
      labelPos: { x: 525, y: 105 },
    },
    {
      id: 'ac-northridge',
      name: 'Northridge Heights',
      kind: 'residential',
      polygon: [
        { x: 35, y: 35 },
        { x: 315, y: 35 },
        { x: 315, y: 295 },
        { x: 35, y: 315 },
      ],
      demandDensity: 1.04,
      blockDensity: 0.68,
      baseHeight: 0.56,
      labelPos: { x: 175, y: 150 },
    },
    {
      id: 'ac-university',
      name: 'University Greenbelt',
      kind: 'campus',
      polygon: [
        { x: 745, y: 35 },
        { x: 1165, y: 35 },
        { x: 1165, y: 265 },
        { x: 745, y: 260 },
      ],
      demandDensity: 1.12,
      blockDensity: 0.52,
      baseHeight: 0.5,
      labelPos: { x: 1015, y: 145 },
    },
    {
      id: 'ac-canal',
      name: 'Canal Quarter',
      kind: 'historic',
      polygon: [
        { x: 325, y: 352 },
        { x: 774, y: 352 },
        { x: 760, y: 548 },
        { x: 325, y: 538 },
      ],
      demandDensity: 1.62,
      blockDensity: 0.95,
      baseHeight: 0.88,
      labelPos: { x: 575, y: 392 },
    },
    {
      id: 'ac-foundry',
      name: 'West Foundry',
      kind: 'industrial',
      polygon: [
        { x: 35, y: 605 },
        { x: 560, y: 660 },
        { x: 560, y: 870 },
        { x: 35, y: 870 },
      ],
      demandDensity: 1.25,
      blockDensity: 0.82,
      baseHeight: 0.68,
      labelPos: { x: 255, y: 760 },
    },
    {
      id: 'ac-rivergate',
      name: 'Rivergate Exchange',
      kind: 'market',
      polygon: [
        { x: 580, y: 660 },
        { x: 1165, y: 565 },
        { x: 1165, y: 870 },
        { x: 580, y: 870 },
      ],
      demandDensity: 1.4,
      blockDensity: 0.88,
      baseHeight: 0.78,
      labelPos: { x: 925, y: 725 },
    },
  ],
  bridges: [
    {
      id: 'ac-bridge-civic',
      name: 'Civic Viaduct',
      from: { x: 560, y: 226 },
      to: { x: 560, y: 352 },
      width: 24,
      style: 'viaduct',
    },
    {
      id: 'ac-bridge-foundry',
      name: 'Foundry Bridge',
      from: { x: 525, y: 540 },
      to: { x: 525, y: 672 },
      width: 22,
      style: 'arch',
    },
    {
      id: 'ac-bridge-eastgate',
      name: 'Eastgate Span',
      from: { x: 965, y: 304 },
      to: { x: 965, y: 565 },
      width: 22,
      style: 'suspension',
    },
  ],
  roads: [
    // North bank
    {
      id: 'ac-r1',
      tier: 'arterial',
      points: [
        { x: 85, y: 185 },
        { x: 350, y: 185 },
        { x: 560, y: 185 },
        { x: 740, y: 185 },
        { x: 965, y: 215 },
        { x: 1125, y: 215 },
      ],
    },
    {
      id: 'ac-r2',
      tier: 'avenue',
      points: [
        { x: 175, y: 65 },
        { x: 175, y: 185 },
        { x: 175, y: 280 },
      ],
    },
    {
      id: 'ac-r3',
      tier: 'arterial',
      points: [
        { x: 560, y: 60 },
        { x: 560, y: 185 },
        { x: 560, y: 226 },
      ],
    },
    {
      id: 'ac-r4',
      tier: 'avenue',
      points: [
        { x: 965, y: 90 },
        { x: 965, y: 215 },
        { x: 965, y: 304 },
      ],
    },
    // Canal Island
    {
      id: 'ac-r5',
      tier: 'arterial',
      points: [
        { x: 370, y: 445 },
        { x: 475, y: 445 },
        { x: 560, y: 445 },
        { x: 675, y: 445 },
        { x: 735, y: 445 },
      ],
    },
    {
      id: 'ac-r6',
      tier: 'arterial',
      points: [
        { x: 560, y: 352 },
        { x: 560, y: 445 },
        { x: 525, y: 540 },
      ],
    },
    // South Bank
    {
      id: 'ac-r7',
      tier: 'arterial',
      points: [
        { x: 80, y: 745 },
        { x: 265, y: 745 },
        { x: 525, y: 745 },
        { x: 745, y: 745 },
        { x: 965, y: 745 },
        { x: 1125, y: 745 },
      ],
    },
    {
      id: 'ac-r8',
      tier: 'arterial',
      points: [
        { x: 525, y: 672 },
        { x: 525, y: 745 },
        { x: 525, y: 845 },
      ],
    },
    {
      id: 'ac-r9',
      tier: 'arterial',
      points: [
        { x: 965, y: 565 },
        { x: 965, y: 745 },
        { x: 965, y: 845 },
      ],
    },
    {
      id: 'ac-r10',
      tier: 'avenue',
      points: [
        { x: 265, y: 645 },
        { x: 265, y: 745 },
        { x: 265, y: 845 },
      ],
    },
    {
      id: 'ac-r11',
      tier: 'avenue',
      points: [
        { x: 745, y: 660 },
        { x: 745, y: 745 },
        { x: 745, y: 845 },
      ],
    },
  ],
  starterStops: [
    {
      name: 'Civic Hall',
      districtId: 'ac-civic',
      pos: { x: 560, y: 185 },
    },
    {
      name: 'Foundry Square',
      districtId: 'ac-foundry',
      pos: { x: 525, y: 745 },
    },
  ],
};

export const CITIES: Record<CityId, CityDef> = {
  'vespera-bay': VESPERA_BAY,
  'aurelia-crossing': AURELIA_CROSSING,
};

export const CITY_LIST: CityDef[] = [VESPERA_BAY, AURELIA_CROSSING];

export function getCityDef(id: CityId): CityDef {
  return CITIES[id] ?? VESPERA_BAY;
}
