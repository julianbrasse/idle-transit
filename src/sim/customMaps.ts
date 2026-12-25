import type { CityDef, Vec2 } from './types';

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

function isOnLandForDef(def: CityDef, p: Vec2): boolean {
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
  if (typeof obj.worldWidth !== 'number' || typeof obj.worldHeight !== 'number' || obj.worldWidth < 1200 || obj.worldHeight < 900) {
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
  if (obj.terrainMode !== 'landlocked' && (!Array.isArray(obj.landPolygons) || obj.landPolygons.length < 1)) {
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
  if (!Array.isArray(def.elevationContours)) def.elevationContours = [];
  if (!Array.isArray(def.parks)) def.parks = [];
  if (!Array.isArray(def.landmarks)) def.landmarks = [];
  if (!Array.isArray(def.bridges)) def.bridges = [];
  if (!Array.isArray(def.waterDecorPaths)) def.waterDecorPaths = [];
  if (!def.playBounds) {
    def.playBounds = { minX: 120, minY: 120, maxX: def.worldWidth - 120, maxY: def.worldHeight - 120 };
  }
  if (!def.starterStops || def.starterStops.length < 2) {
    def.starterStops = [
      { name: 'West Square', districtId: def.districts[0].id, pos: { x: Math.max(200, def.hubPos.x - 320), y: def.hubPos.y } },
      { name: 'East Square', districtId: def.districts[0].id, pos: { x: Math.min(def.worldWidth - 200, def.hubPos.x + 320), y: def.hubPos.y } },
    ];
  }
  if (!def.ferryStarterStops || def.ferryStarterStops.length < 2) {
    def.ferryStarterStops = [
      { name: 'North Pier', districtId: def.districts[0].id, pos: { x: def.hubPos.x - 200, y: Math.min(def.worldHeight - 200, def.hubPos.y + 300) } },
      { name: 'South Pier', districtId: def.districts[0].id, pos: { x: def.hubPos.x + 200, y: Math.min(def.worldHeight - 200, def.hubPos.y + 300) } },
    ];
  }
  if (!def.metroStarterStop) {
    def.metroStarterStop = { name: 'Central Metro', districtId: def.districts[0].id, pos: { x: def.hubPos.x + 260, y: def.hubPos.y - 160 } };
  }
  if (!def.cableStarterStops || def.cableStarterStops.length < 2) {
    def.cableStarterStops = [
      { name: 'Base Lift', districtId: def.districts[0].id, pos: { x: def.hubPos.x - 160, y: def.hubPos.y - 240 } },
      { name: 'Summit Lift', districtId: def.districts[0].id, pos: { x: def.hubPos.x + 260, y: def.hubPos.y - 460 } },
    ];
  }
  if (!def.elevatedStarterStop) {
    def.elevatedStarterStop = { name: 'Parkway Rail', districtId: def.districts[0].id, pos: { x: def.hubPos.x + 420, y: def.hubPos.y + 200 } };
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

export function createSkiResortTemplate(): CityDef {
  return {
    id: 'custom-alpine-ski',
    name: 'Silverpine Ski Resort',
    regionLabel: 'Alpine Ski Resort (Custom)',
    subtitle: 'High-altitude village connected to snowy glacier bowls by cable cars & mountain rail.',
    worldWidth: 3600,
    worldHeight: 2600,
    playBounds: { minX: 120, minY: 120, maxX: 3480, maxY: 2480 },
    terrainMode: 'landlocked',
    isCustom: true,
    seed: 912345,
    landPolygons: [rectPoly(0, 0, 3600, 2600)],
    lakes: [
      [
        { x: 520, y: 1850 },
        { x: 960, y: 1740 },
        { x: 1180, y: 1960 },
        { x: 980, y: 2180 },
        { x: 540, y: 2120 },
      ],
    ],
    elevationZones: [
      { id: 'ski-elev-1', name: 'Village Terrace', polygon: rectPoly(320, 980, 3300, 2320), elevationM: 450 },
      { id: 'ski-elev-2', name: 'Mid-Mountain', polygon: rectPoly(620, 560, 3120, 1460), elevationM: 1150 },
      { id: 'ski-elev-3', name: 'Glacier Bowl', polygon: rectPoly(1100, 240, 2860, 880), elevationM: 1850 },
      { id: 'ski-elev-4', name: 'Summit Peak', polygon: rectPoly(1680, 160, 2460, 560), elevationM: 2400 },
    ],
    waterShallowPolygons: [],
    waterDeepPaths: [],
    elevationContours: [],
    parks: [
      { id: 'sk-pk-1', name: 'Larch Forest', polygon: rectPoly(220, 1180, 620, 1520) },
      { id: 'sk-pk-2', name: 'Pine Glade', polygon: rectPoly(2660, 1320, 3160, 1680) },
    ],
    districts: [
      { id: 'sk-village', name: 'Silverpine Village', kind: 'core', polygon: rectPoly(960, 1460, 2120, 2320), demandDensity: 1.65, blockDensity: 0.72, baseHeight: 0.7, labelPos: { x: 1560, y: 2040 }, starterUnlocked: true, unlockCost: 0 },
      { id: 'sk-meadow', name: 'Valley Station', kind: 'residential', polygon: rectPoly(120, 1160, 960, 2480), demandDensity: 1.25, blockDensity: 0.5, baseHeight: 0.45, labelPos: { x: 520, y: 1580 }, starterUnlocked: true, unlockCost: 0 },
      { id: 'sk-mid', name: 'Mid-Station Chalets', kind: 'historic', polygon: rectPoly(960, 840, 2240, 1460), demandDensity: 1.45, blockDensity: 0.42, baseHeight: 0.52, labelPos: { x: 1580, y: 1180 }, unlockCost: 600, modeRestriction: 'car-free' },
      { id: 'sk-westbowl', name: 'West Powder Bowl', kind: 'campus', polygon: rectPoly(120, 140, 1280, 1140), demandDensity: 1.38, blockDensity: 0.25, baseHeight: 0.36, labelPos: { x: 700, y: 740 }, unlockCost: 1500, modeRestriction: 'alpine-steep' },
      { id: 'sk-summit', name: 'Summit Glacier', kind: 'campus', polygon: rectPoly(1280, 140, 2660, 840), demandDensity: 1.5, blockDensity: 0.22, baseHeight: 0.32, labelPos: { x: 1960, y: 500 }, unlockCost: 3000, modeRestriction: 'alpine-steep' },
      { id: 'sk-east', name: 'East Timberline', kind: 'market', polygon: rectPoly(2240, 840, 3480, 1680), demandDensity: 1.34, blockDensity: 0.4, baseHeight: 0.48, labelPos: { x: 2860, y: 1200 }, unlockCost: 5500 },
      { id: 'sk-rail', name: 'Tunnel Portal', kind: 'core', polygon: rectPoly(2120, 1680, 3480, 2480), demandDensity: 1.62, blockDensity: 0.46, baseHeight: 0.58, labelPos: { x: 2820, y: 2220 }, unlockCost: 9500 },
    ],
    landmarks: [
      { id: 'sk-lm-1', name: 'Summit Refuge', kind: 'observatory', pos: { x: 2040, y: 340 }, radius: 185, demandBonus: 0.36 },
      { id: 'sk-lm-2', name: 'Alpine Chapel', kind: 'cathedral', pos: { x: 1320, y: 1120 }, radius: 175, demandBonus: 0.3 },
      { id: 'sk-lm-3', name: 'Ice Arena', kind: 'stadium', pos: { x: 1880, y: 1960 }, radius: 195, demandBonus: 0.34 },
      { id: 'sk-lm-4', name: 'Old Timber Lodge', kind: 'citadel', pos: { x: 2540, y: 1120 }, radius: 180, demandBonus: 0.28 },
    ],
    hubPos: { x: 1520, y: 1760 },
    hubName: 'Silverpine Village',
    hubDistrictId: 'sk-village',
    gateway: {
      kind: 'euro-rail',
      name: 'Silverpine Base Rail',
      pos: { x: 3020, y: 1840 },
      districtId: 'sk-rail',
      unlockCost: 2500,
      edgeCorridor: [
        { x: 3020, y: 1840 },
        { x: 3320, y: 1840 },
        { x: 3600, y: 1840 },
      ],
    },
    bridges: [],
    roads: [
      { id: 'sk-h1', tier: 'highway', points: [{ x: 160, y: 1620 }, { x: 960, y: 1620 }, { x: 1520, y: 1760 }, { x: 2240, y: 1840 }, { x: 3020, y: 1840 }, { x: 3480, y: 1840 }] },
      { id: 'sk-h2', tier: 'arterial', points: [{ x: 260, y: 1260 }, { x: 960, y: 1260 }, { x: 1520, y: 1320 }, { x: 2240, y: 1320 }, { x: 3260, y: 1320 }] },
      { id: 'sk-v1', tier: 'arterial', points: [{ x: 1520, y: 1760 }, { x: 1520, y: 1320 }, { x: 1520, y: 740 }] },
      { id: 'sk-v2', tier: 'avenue', points: [{ x: 2240, y: 1840 }, { x: 2240, y: 1320 }, { x: 2420, y: 740 }] },
      { id: 'sk-mid-l', tier: 'local', points: [{ x: 1120, y: 1280 }, { x: 1520, y: 1320 }, { x: 1960, y: 1280 }] },
    ],
    starterStops: [
      { name: 'Valley Lodge', districtId: 'sk-meadow', pos: { x: 960, y: 1620 } },
      { name: 'Ice Rink South', districtId: 'sk-village', pos: { x: 1520, y: 1320 } },
    ],
    ferryStarterStops: [
      { name: 'West Cove Pier', districtId: 'sk-meadow', pos: { x: 520, y: 1840 } },
      { name: 'East Cove Pier', districtId: 'sk-meadow', pos: { x: 1180, y: 1960 } },
    ],
    metroStarterStop: { name: 'Tunnel Metro', districtId: 'sk-village', pos: { x: 2240, y: 1840 } },
    cableStarterStops: [
      { name: 'Base Gondola', districtId: 'sk-village', pos: { x: 1520, y: 1760 } },
      { name: 'Summit Gondola', districtId: 'sk-summit', pos: { x: 1960, y: 500 } },
    ],
    elevatedStarterStop: { name: 'East Ridge Rail', districtId: 'sk-east', pos: { x: 2240, y: 1320 } },
    waterDecorPaths: [],
  };
}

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
    elevationZones: [
      { id: 'vl-elev-1', name: 'North Hills', polygon: rectPoly(360, 180, 3220, 740), elevationM: 600 },
    ],
    waterShallowPolygons: [],
    waterDeepPaths: [],
    elevationContours: [],
    parks: [],
    districts: [
      { id: 'cv-core', name: 'Central District', kind: 'core', polygon: rectPoly(600, 820, 1520, 1780), demandDensity: 1.6, blockDensity: 0.72, baseHeight: 0.75, labelPos: { x: 1040, y: 1320 }, starterUnlocked: true, unlockCost: 0 },
      { id: 'cv-north', name: 'North Quarter', kind: 'residential', polygon: rectPoly(600, 180, 2400, 820), demandDensity: 1.35, blockDensity: 0.56, baseHeight: 0.5, labelPos: { x: 1480, y: 500 }, unlockCost: 600 },
      { id: 'cv-east', name: 'East Station', kind: 'core', polygon: rectPoly(2320, 760, 3440, 1880), demandDensity: 1.6, blockDensity: 0.6, baseHeight: 0.65, labelPos: { x: 2920, y: 1320 }, unlockCost: 2500 },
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
      { id: 'cv-h1', tier: 'highway', points: [{ x: 180, y: 1320 }, { x: 1040, y: 1320 }, { x: 1520, y: 1320 }, { x: 1520, y: 820 }, { x: 2420, y: 820 }, { x: 3060, y: 1320 }, { x: 3480, y: 1320 }] },
      { id: 'cv-v1', tier: 'arterial', points: [{ x: 1040, y: 240 }, { x: 1040, y: 1320 }, { x: 1040, y: 2240 }] },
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
    waterShallowPolygons: [],
    waterDeepPaths: [],
    elevationContours: [],
    parks: [],
    districts: [
      { id: 'ci-core', name: 'Harbor Core', kind: 'core', polygon: rectPoly(820, 760, 2100, 1780), demandDensity: 1.65, blockDensity: 0.72, baseHeight: 0.78, labelPos: { x: 1420, y: 1280 }, starterUnlocked: true, unlockCost: 0 },
      { id: 'ci-east', name: 'Airport Point', kind: 'core', polygon: rectPoly(2100, 820, 3040, 2000), demandDensity: 1.55, blockDensity: 0.48, baseHeight: 0.56, labelPos: { x: 2560, y: 1480 }, unlockCost: 1500 },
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
      { id: 'ci-h1', tier: 'highway', points: [{ x: 780, y: 1280 }, { x: 1460, y: 1280 }, { x: 2120, y: 1280 }, { x: 2740, y: 1280 }] },
      { id: 'ci-v1', tier: 'arterial', points: [{ x: 1460, y: 740 }, { x: 1460, y: 1280 }, { x: 1460, y: 1920 }] },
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
