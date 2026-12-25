import type { CityDef, DistrictDef, RiverDef, Vec2 } from './types';

export const CUSTOM_MAPS_STORAGE_KEY = 'idle-transit.custom-maps.v1';

function rectPoly(x1: number, y1: number, x2: number, y2: number): Vec2[] {
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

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

function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

function isInRiver(p: Vec2, rivers?: RiverDef[]): boolean {
  if (!rivers) return false;
  for (const r of rivers) {
    const half = r.width * 0.5;
    for (let i = 0; i < r.points.length - 1; i++) {
      if (distToSegment(p, r.points[i], r.points[i + 1]) <= half) return true;
    }
  }
  return false;
}

function isOnLandForDef(def: CityDef, p: Vec2): boolean {
  if (isInRiver(p, def.rivers)) return false;
  if (def.terrainMode === 'landlocked') {
    if (p.x < 0 || p.x > def.worldWidth || p.y < 0 || p.y > def.worldHeight) return false;
    if (def.lakes) {
      for (const lake of def.lakes) {
        if (lake.length >= 3 && pointInPoly(p, lake)) return false;
      }
    }
    return true;
  }
  return def.landPolygons.some((poly) => poly.length >= 3 && pointInPoly(p, poly));
}

function polyBBox(poly: Vec2[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function minDistanceBetweenPolys(a: Vec2[], b: Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < a.length; i++) {
    const p1 = a[i];
    const p2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      const q1 = b[j];
      const q2 = b[(j + 1) % b.length];
      best = Math.min(
        best,
        distToSegment(p1, q1, q2),
        distToSegment(q1, p1, p2),
      );
    }
  }
  return best;
}

export function computeAdjacentDistrictIds(districts: DistrictDef[]): DistrictDef[] {
  const margin = 120;
  return districts.map((d) => {
    const adj: string[] = [];
    const bbA = polyBBox(d.polygon);
    for (const o of districts) {
      if (o.id === d.id) continue;
      const bbB = polyBBox(o.polygon);
      const bboxClose =
        bbA.maxX + margin >= bbB.minX &&
        bbB.maxX + margin >= bbA.minX &&
        bbA.maxY + margin >= bbB.minY &&
        bbB.maxY + margin >= bbA.minY;
      if (!bboxClose) continue;
      if (minDistanceBetweenPolys(d.polygon, o.polygon) <= margin) {
        adj.push(o.id);
      }
    }
    return { ...d, adjacentDistrictIds: adj };
  });
}

export function validateCustomCityDef(raw: unknown): {
  ok: boolean;
  cityDef?: CityDef;
  errors: string[];
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Map file must be a valid JSON object.'] };
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!id || !/^[a-z0-9-]+$/i.test(id)) {
    errors.push('Map id must contain only letters, numbers, and hyphens.');
  }
  if (!name) errors.push('Map name is required.');
  if (
    typeof obj.worldWidth !== 'number' ||
    typeof obj.worldHeight !== 'number' ||
    obj.worldWidth < 1200 ||
    obj.worldHeight < 900
  ) {
    errors.push('worldWidth/worldHeight must be valid dimensions (>= 1200x900).');
  }
  if (!obj.hubPos || typeof obj.hubPos !== 'object') {
    errors.push('hubPos is required.');
  }
  if (!obj.gateway || typeof obj.gateway !== 'object') {
    errors.push('gateway definition is required.');
  }
  if (!Array.isArray(obj.districts) || obj.districts.length < 1) {
    errors.push('At least 1 district is required.');
  }
  if (!Array.isArray(obj.roads) || obj.roads.length < 1) {
    errors.push('At least 1 road segment is required.');
  }
  if (
    obj.terrainMode !== 'landlocked' &&
    (!Array.isArray(obj.landPolygons) || obj.landPolygons.length < 1)
  ) {
    errors.push('Island maps require at least 1 land polygon.');
  }
  if (errors.length > 0) return { ok: false, errors };

  const def = obj as unknown as CityDef;
  if (!def.terrainMode) def.terrainMode = 'island';
  def.isCustom = true;
  if (!Array.isArray(def.landPolygons) || def.landPolygons.length === 0) {
    def.landPolygons = [rectPoly(0, 0, def.worldWidth, def.worldHeight)];
  }
  if (!Array.isArray(def.waterShallowPolygons)) def.waterShallowPolygons = [];
  if (!Array.isArray(def.waterDeepPaths)) def.waterDeepPaths = [];
  if (!Array.isArray(def.rivers)) def.rivers = [];
  if (!Array.isArray(def.parks)) def.parks = [];
  if (!Array.isArray(def.landmarks)) def.landmarks = [];
  if (!Array.isArray(def.bridges)) def.bridges = [];
  if (!Array.isArray(def.waterDecorPaths)) def.waterDecorPaths = [];
  // Strip legacy v12 elevation fields if present in imported JSON
  const legacyObj = def as unknown as Record<string, unknown>;
  delete legacyObj.elevationZones;
  delete legacyObj.elevationContours;

  if (!def.playBounds) {
    def.playBounds = {
      minX: 120,
      minY: 120,
      maxX: def.worldWidth - 120,
      maxY: def.worldHeight - 120,
    };
  }
  const hasAnyAdj = def.districts.some(
    (d) => Array.isArray(d.adjacentDistrictIds) && d.adjacentDistrictIds.length > 0,
  );
  if (!hasAnyAdj && def.districts.length > 1) {
    def.districts = computeAdjacentDistrictIds(def.districts);
  }
  if (!def.starterStops || def.starterStops.length < 2) {
    def.starterStops = [
      {
        name: 'West Square',
        districtId: def.districts[0].id,
        pos: { x: Math.max(200, def.hubPos.x - 320), y: def.hubPos.y },
      },
      {
        name: 'East Square',
        districtId: def.districts[0].id,
        pos: { x: Math.min(def.worldWidth - 200, def.hubPos.x + 320), y: def.hubPos.y },
      },
    ];
  }
  if (!def.ferryStarterStops || def.ferryStarterStops.length < 2) {
    def.ferryStarterStops = [
      {
        name: 'North Pier',
        districtId: def.districts[0].id,
        pos: { x: def.hubPos.x - 200, y: Math.min(def.worldHeight - 200, def.hubPos.y + 300) },
      },
      {
        name: 'South Pier',
        districtId: def.districts[0].id,
        pos: { x: def.hubPos.x + 200, y: Math.min(def.worldHeight - 200, def.hubPos.y + 300) },
      },
    ];
  }
  if (!def.metroStarterStop) {
    def.metroStarterStop = {
      name: 'Central Metro',
      districtId: def.districts[0].id,
      pos: { x: def.hubPos.x + 260, y: def.hubPos.y - 160 },
    };
  }
  if (!def.cableStarterStops || def.cableStarterStops.length < 2) {
    def.cableStarterStops = [
      {
        name: 'Base Lift',
        districtId: def.districts[0].id,
        pos: { x: def.hubPos.x - 160, y: def.hubPos.y - 240 },
      },
      {
        name: 'Summit Lift',
        districtId: def.districts[0].id,
        pos: { x: def.hubPos.x + 260, y: def.hubPos.y - 460 },
      },
    ];
  }
  if (!def.elevatedStarterStop) {
    def.elevatedStarterStop = {
      name: 'Parkway Rail',
      districtId: def.districts[0].id,
      pos: { x: def.hubPos.x + 420, y: def.hubPos.y + 200 },
    };
  }
  if (!isOnLandForDef(def, def.hubPos)) {
    errors.push('Central Hub position is in water or out of bounds.');
  }
  if (!isOnLandForDef(def, def.gateway.pos)) {
    errors.push('International Gateway position is in water or out of bounds.');
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, cityDef: def, errors: [] };
}

export function loadCustomCityDefs(): CityDef[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MAPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CityDef[] = [];
    for (const item of parsed) {
      const res = validateCustomCityDef(item);
      if (res.ok && res.cityDef) out.push(res.cityDef);
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCustomCityDef(def: CityDef): { ok: boolean; errors: string[] } {
  const res = validateCustomCityDef(def);
  if (!res.ok || !res.cityDef) return { ok: false, errors: res.errors };
  try {
    const existing = loadCustomCityDefs().filter((c) => c.id !== res.cityDef!.id);
    existing.push(res.cityDef);
    localStorage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(existing));
    return { ok: true, errors: [] };
  } catch {
    return { ok: false, errors: ['Failed to persist custom map in localStorage.'] };
  }
}

export function deleteCustomCityDef(id: string): void {
  try {
    const remaining = loadCustomCityDefs().filter((c) => c.id !== id);
    localStorage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(remaining));
  } catch {
    // Ignore storage errors
  }
}

export function createAlpineValleyTemplate(): CityDef {
  return {
    id: 'custom-alpine-valley',
    name: 'Silverpine Valley',
    regionLabel: 'Alpine Valley & River (Custom)',
    subtitle:
      'A winding river valley framed by forested banks, a glacial basin lake, and an eastern Euro-Rail corridor.',
    worldWidth: 4000,
    worldHeight: 2800,
    playBounds: { minX: 120, minY: 120, maxX: 3880, maxY: 2680 },
    terrainMode: 'landlocked',
    isCustom: true,
    seed: 912345,
    landPolygons: [rectPoly(0, 0, 4000, 2800)],
    lakes: [
      [
        { x: 1640, y: 1220 },
        { x: 1960, y: 1120 },
        { x: 2280, y: 1240 },
        { x: 2340, y: 1520 },
        { x: 2060, y: 1680 },
        { x: 1690, y: 1620 },
        { x: 1540, y: 1410 },
      ],
    ],
    rivers: [
      {
        id: 'av-river-main',
        name: 'Silverpine River',
        width: 78,
        extendsPastEdges: true,
        points: [
          { x: 0, y: 1760 },
          { x: 460, y: 1660 },
          { x: 960, y: 1540 },
          { x: 1420, y: 1460 },
          { x: 1620, y: 1420 },
        ],
      },
      {
        id: 'av-river-east',
        name: 'Lower Silverpine',
        width: 74,
        extendsPastEdges: true,
        points: [
          { x: 2260, y: 1460 },
          { x: 2680, y: 1560 },
          { x: 3140, y: 1740 },
          { x: 3620, y: 1860 },
          { x: 4000, y: 1940 },
        ],
      },
    ],
    waterShallowPolygons: [],
    waterDeepPaths: [],
    parks: [
      { id: 'av-pk-1', name: 'Larch Forest', polygon: rectPoly(260, 420, 740, 820) },
      { id: 'av-pk-2', name: 'Pine Glade', polygon: rectPoly(2880, 2060, 3440, 2460) },
    ],
    districts: [
      {
        id: 'av-village',
        name: 'Silverpine Village',
        kind: 'core',
        polygon: rectPoly(960, 1080, 1620, 2060),
        demandDensity: 1.65,
        blockDensity: 0.72,
        baseHeight: 0.7,
        labelPos: { x: 1290, y: 1820 },
        starterUnlocked: true,
        unlockCost: 0,
        adjacentDistrictIds: ['av-west', 'av-north', 'av-south', 'av-east'],
      },
      {
        id: 'av-west',
        name: 'River Bend',
        kind: 'residential',
        polygon: rectPoly(120, 1080, 960, 2480),
        demandDensity: 1.25,
        blockDensity: 0.5,
        baseHeight: 0.45,
        labelPos: { x: 520, y: 1980 },
        starterUnlocked: true,
        unlockCost: 0,
        adjacentDistrictIds: ['av-village', 'av-north', 'av-south'],
      },
      {
        id: 'av-north',
        name: 'Chalet Terrace',
        kind: 'historic',
        polygon: rectPoly(120, 120, 2120, 1080),
        demandDensity: 1.45,
        blockDensity: 0.42,
        baseHeight: 0.52,
        labelPos: { x: 1120, y: 580 },
        unlockCost: 800,
        modeRestriction: 'car-free',
        adjacentDistrictIds: ['av-village', 'av-west', 'av-ridge'],
      },
      {
        id: 'av-south',
        name: 'Thermal Meadows',
        kind: 'market',
        polygon: rectPoly(960, 2060, 2560, 2680),
        demandDensity: 1.38,
        blockDensity: 0.46,
        baseHeight: 0.48,
        labelPos: { x: 1760, y: 2380 },
        unlockCost: 1600,
        adjacentDistrictIds: ['av-village', 'av-west', 'av-east'],
      },
      {
        id: 'av-ridge',
        name: 'East Ridge',
        kind: 'campus',
        polygon: rectPoly(2120, 120, 3880, 1080),
        demandDensity: 1.48,
        blockDensity: 0.34,
        baseHeight: 0.42,
        labelPos: { x: 2980, y: 580 },
        unlockCost: 3400,
        adjacentDistrictIds: ['av-north', 'av-east'],
      },
      {
        id: 'av-east',
        name: 'Valley Rail Hub',
        kind: 'core',
        polygon: rectPoly(2560, 1080, 3880, 2680),
        demandDensity: 1.62,
        blockDensity: 0.56,
        baseHeight: 0.62,
        labelPos: { x: 3180, y: 2120 },
        unlockCost: 6500,
        adjacentDistrictIds: ['av-village', 'av-south', 'av-ridge'],
      },
    ],
    landmarks: [
      { id: 'av-lm-1', name: 'Alpine Castle', kind: 'castle', pos: { x: 1460, y: 420 }, radius: 185, demandBonus: 0.36 },
      { id: 'av-lm-2', name: 'Thermal Baths', kind: 'thermal-spa', pos: { x: 1920, y: 2320 }, radius: 180, demandBonus: 0.32 },
      { id: 'av-lm-3', name: 'Botanical Conservatory', kind: 'botanical-dome', pos: { x: 2880, y: 560 }, radius: 175, demandBonus: 0.3 },
      { id: 'av-lm-4', name: 'Valley Arena', kind: 'stadium', pos: { x: 640, y: 2160 }, radius: 195, demandBonus: 0.34 },
    ],
    hubPos: { x: 1260, y: 1260 },
    hubName: 'Silverpine Village',
    hubDistrictId: 'av-village',
    gateway: {
      kind: 'euro-rail',
      name: 'Silverpine Rail Terminus',
      pos: { x: 3320, y: 1320 },
      districtId: 'av-east',
      unlockCost: 2800,
      edgeCorridor: [
        { x: 3320, y: 1320 },
        { x: 4000, y: 1320 },
      ],
    },
    bridges: [
      {
        id: 'av-br-1',
        name: 'West Mill Bridge',
        from: { x: 760, y: 1490 },
        to: { x: 760, y: 1710 },
        width: 34,
        style: 'arch',
      },
      {
        id: 'av-br-2',
        name: 'Lower Valley Bridge',
        from: { x: 2860, y: 1510 },
        to: { x: 2820, y: 1740 },
        width: 38,
        style: 'cable-stayed',
      },
    ],
    roads: [
      {
        id: 'av-h1',
        tier: 'highway',
        points: [
          { x: 0, y: 1240 },
          { x: 680, y: 1220 },
          { x: 1260, y: 1260 },
          { x: 1520, y: 980 },
          { x: 2240, y: 960 },
          { x: 2860, y: 1180 },
          { x: 3320, y: 1320 },
        ],
      },
      {
        id: 'av-h2',
        tier: 'arterial',
        points: [
          { x: 220, y: 1960 },
          { x: 760, y: 1710 },
          { x: 1360, y: 1860 },
          { x: 2140, y: 1920 },
          { x: 2820, y: 1740 },
          { x: 3560, y: 1620 },
          { x: 4000, y: 1640 },
        ],
      },
      {
        id: 'av-v1',
        tier: 'arterial',
        points: [
          { x: 760, y: 0 },
          { x: 760, y: 1220 },
          { x: 760, y: 1490 },
          { x: 760, y: 1710 },
          { x: 960, y: 2380 },
          { x: 960, y: 2800 },
        ],
      },
      {
        id: 'av-v2',
        tier: 'avenue',
        points: [
          { x: 2860, y: 0 },
          { x: 2680, y: 780 },
          { x: 2860, y: 1180 },
          { x: 2860, y: 1510 },
          { x: 2820, y: 1740 },
          { x: 2740, y: 2320 },
          { x: 2740, y: 2800 },
        ],
      },
      {
        id: 'av-chalet-lane',
        tier: 'local',
        points: [
          { x: 1120, y: 780 },
          { x: 1520, y: 980 },
          { x: 1940, y: 740 },
        ],
      },
    ],
    starterStops: [
      { name: 'Old Mill Crossing', districtId: 'av-west', pos: { x: 680, y: 1220 } },
      { name: 'River Terrace', districtId: 'av-village', pos: { x: 1360, y: 1860 } },
    ],
    ferryStarterStops: [
      { name: 'West Basin Pier', districtId: 'av-village', pos: { x: 1580, y: 1410 } },
      { name: 'East Basin Pier', districtId: 'av-east', pos: { x: 2300, y: 1460 } },
    ],
    metroStarterStop: { name: 'Village Metro', districtId: 'av-village', pos: { x: 1260, y: 1860 } },
    cableStarterStops: [
      { name: 'Village Gondola', districtId: 'av-village', pos: { x: 1260, y: 1260 } },
      { name: 'Chalet Overlook', districtId: 'av-north', pos: { x: 1520, y: 660 } },
    ],
    elevatedStarterStop: { name: 'East Ridge Rail', districtId: 'av-ridge', pos: { x: 2680, y: 780 } },
    waterDecorPaths: [],
  };
}

/** Backwards-compatible alias for MapStudioApp imports */
export const createSkiResortTemplate = createAlpineValleyTemplate;

export function createBlankLandlockedTemplate(): CityDef {
  return {
    id: 'custom-valley',
    name: 'New Valley City',
    regionLabel: 'Landlocked Valley (Custom)',
    subtitle: 'Custom landlocked valley map created in Map Studio.',
    worldWidth: 3600,
    worldHeight: 2600,
    playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
    terrainMode: 'landlocked',
    isCustom: true,
    seed: 441122,
    landPolygons: [rectPoly(0, 0, 3600, 2600)],
    lakes: [
      [
        { x: 1600, y: 1100 },
        { x: 2050, y: 1060 },
        { x: 2220, y: 1380 },
        { x: 1980, y: 1580 },
        { x: 1560, y: 1480 },
      ],
    ],
    rivers: [],
    waterShallowPolygons: [],
    waterDeepPaths: [],
    parks: [],
    districts: [
      {
        id: 'cv-core',
        name: 'Central District',
        kind: 'core',
        polygon: rectPoly(480, 820, 1520, 1780),
        demandDensity: 1.6,
        blockDensity: 0.72,
        baseHeight: 0.75,
        labelPos: { x: 1040, y: 1320 },
        starterUnlocked: true,
        unlockCost: 0,
        adjacentDistrictIds: ['cv-north', 'cv-east'],
      },
      {
        id: 'cv-north',
        name: 'North Quarter',
        kind: 'residential',
        polygon: rectPoly(480, 180, 2400, 820),
        demandDensity: 1.35,
        blockDensity: 0.56,
        baseHeight: 0.5,
        labelPos: { x: 1480, y: 500 },
        unlockCost: 600,
        adjacentDistrictIds: ['cv-core', 'cv-east'],
      },
      {
        id: 'cv-east',
        name: 'East Station',
        kind: 'core',
        polygon: rectPoly(2400, 760, 3440, 1880),
        demandDensity: 1.6,
        blockDensity: 0.6,
        baseHeight: 0.65,
        labelPos: { x: 2920, y: 1320 },
        unlockCost: 2500,
        adjacentDistrictIds: ['cv-core', 'cv-north'],
      },
    ],
    landmarks: [
      { id: 'cv-lm-1', name: 'Grand Plaza Hall', kind: 'market-hall', pos: { x: 1220, y: 1040 }, radius: 180, demandBonus: 0.3 },
    ],
    hubPos: { x: 1040, y: 1320 },
    hubName: 'Central Plaza',
    hubDistrictId: 'cv-core',
    gateway: {
      kind: 'euro-rail',
      name: 'East Rail Terminus',
      pos: { x: 3060, y: 1320 },
      districtId: 'cv-east',
      unlockCost: 2500,
      edgeCorridor: [
        { x: 3060, y: 1320 },
        { x: 3600, y: 1320 },
      ],
    },
    bridges: [],
    roads: [
      {
        id: 'cv-h1',
        tier: 'highway',
        points: [
          { x: 0, y: 1320 },
          { x: 1040, y: 1320 },
          { x: 1520, y: 1320 },
          { x: 1520, y: 820 },
          { x: 2420, y: 820 },
          { x: 3060, y: 1320 },
        ],
      },
      {
        id: 'cv-v1',
        tier: 'arterial',
        points: [
          { x: 1040, y: 0 },
          { x: 1040, y: 1320 },
          { x: 1040, y: 2600 },
        ],
      },
    ],
    starterStops: [
      { name: 'West Avenue', districtId: 'cv-core', pos: { x: 640, y: 1320 } },
      { name: 'North Park', districtId: 'cv-core', pos: { x: 1040, y: 920 } },
    ],
    ferryStarterStops: [
      { name: 'West Lake Pier', districtId: 'cv-core', pos: { x: 1590, y: 1280 } },
      { name: 'East Lake Pier', districtId: 'cv-east', pos: { x: 2210, y: 1380 } },
    ],
    metroStarterStop: { name: 'South Metro', districtId: 'cv-core', pos: { x: 1040, y: 1680 } },
    cableStarterStops: [
      { name: 'Base Cable', districtId: 'cv-core', pos: { x: 1040, y: 920 } },
      { name: 'Hilltop Cable', districtId: 'cv-north', pos: { x: 1480, y: 500 } },
    ],
    elevatedStarterStop: { name: 'North Rail', districtId: 'cv-north', pos: { x: 1840, y: 820 } },
    waterDecorPaths: [],
  };
}

export function createBlankIslandTemplate(): CityDef {
  return {
    id: 'custom-island',
    name: 'New Island Port',
    regionLabel: 'Coastal Island (Custom)',
    subtitle: 'Custom coastal island city created in Map Studio.',
    worldWidth: 3600,
    worldHeight: 2600,
    playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
    terrainMode: 'island',
    isCustom: true,
    seed: 773311,
    landPolygons: [
      [
        { x: 620, y: 600 },
        { x: 2480, y: 480 },
        { x: 3040, y: 1120 },
        { x: 2820, y: 2040 },
        { x: 1440, y: 2180 },
        { x: 580, y: 1760 },
      ],
    ],
    rivers: [],
    waterShallowPolygons: [],
    waterDeepPaths: [],
    parks: [],
    districts: [
      {
        id: 'ci-core',
        name: 'Harbor Core',
        kind: 'core',
        polygon: rectPoly(820, 760, 2100, 1780),
        demandDensity: 1.65,
        blockDensity: 0.72,
        baseHeight: 0.78,
        labelPos: { x: 1420, y: 1280 },
        starterUnlocked: true,
        unlockCost: 0,
        adjacentDistrictIds: ['ci-east'],
      },
      {
        id: 'ci-east',
        name: 'Airport Point',
        kind: 'core',
        polygon: rectPoly(2100, 820, 3040, 2000),
        demandDensity: 1.55,
        blockDensity: 0.48,
        baseHeight: 0.56,
        labelPos: { x: 2560, y: 1480 },
        unlockCost: 1500,
        adjacentDistrictIds: ['ci-core'],
      },
    ],
    landmarks: [
      { id: 'ci-lm-1', name: 'Harbor Lighthouse', kind: 'lighthouse', pos: { x: 960, y: 1540 }, radius: 180, demandBonus: 0.3 },
    ],
    hubPos: { x: 1460, y: 1280 },
    hubName: 'Harbor Central',
    hubDistrictId: 'ci-core',
    gateway: {
      kind: 'airport',
      name: 'Island Intl Airport',
      pos: { x: 2540, y: 1280 },
      districtId: 'ci-east',
      unlockCost: 2500,
      edgeCorridor: [
        { x: 2140, y: 1280 },
        { x: 3600, y: 1280 },
      ],
    },
    bridges: [],
    roads: [
      {
        id: 'ci-h1',
        tier: 'highway',
        points: [
          { x: 780, y: 1280 },
          { x: 1460, y: 1280 },
          { x: 2120, y: 1280 },
          { x: 2740, y: 1280 },
        ],
      },
      {
        id: 'ci-v1',
        tier: 'arterial',
        points: [
          { x: 1460, y: 740 },
          { x: 1460, y: 1280 },
          { x: 1460, y: 1920 },
        ],
      },
    ],
    starterStops: [
      { name: 'West Quay', districtId: 'ci-core', pos: { x: 1020, y: 1280 } },
      { name: 'North Pier', districtId: 'ci-core', pos: { x: 1460, y: 920 } },
    ],
    ferryStarterStops: [
      { name: 'South Dock', districtId: 'ci-core', pos: { x: 1460, y: 2040 } },
      { name: 'East Dock', districtId: 'ci-east', pos: { x: 2420, y: 1940 } },
    ],
    metroStarterStop: { name: 'Bay Metro', districtId: 'ci-core', pos: { x: 1860, y: 1280 } },
    cableStarterStops: [
      { name: 'Pier Cable', districtId: 'ci-core', pos: { x: 1460, y: 1280 } },
      { name: 'Point Cable', districtId: 'ci-east', pos: { x: 2540, y: 1280 } },
    ],
    elevatedStarterStop: { name: 'Harbor Rail', districtId: 'ci-east', pos: { x: 2120, y: 1280 } },
    waterDecorPaths: [],
  };
}
