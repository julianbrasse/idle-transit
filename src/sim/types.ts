export type TransitMode = 'bus' | 'tram';

export type BottleneckStage = 'concourse' | 'fleet' | 'hub';

export type AlertLevel = 'nominal' | 'congested' | 'critical' | 'crisis';

export type CityId = 'vespera-bay' | 'aurelia-crossing';

export type EmblemId = 'diamond' | 'arch' | 'hexagon' | 'compass';

export interface Vec2 {
  x: number;
  y: number;
}

export interface VariantDef {
  id: string;
  mode: TransitMode;
  name: string;
  tagline: string;
  capacity: number;
  speedMult: number;
  maxStops: number;
  reliability: number; // 0..100
  vehicleCost: number;
}

export interface DispatcherDef {
  id: 'marta-vance' | 'kenji-sato';
  name: string;
  title: string;
  description: string;
  durationSec: number;
  cooldownSec: number;
  effectKind: 'fleet-surge' | 'hub-lockdown';
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  bonusFarePct: number;
  blueprintReward: number;
  condition:
    | { kind: 'total-riders'; target: number }
    | { kind: 'stations-placed'; target: number }
    | { kind: 'drones-collected'; target: number }
    | { kind: 'cities-active'; target: number }
    | { kind: 'unlock-both-modes'; target: number }
    | { kind: 'morale-peak'; target: number };
}

export interface DistrictDef {
  id: string;
  name: string;
  kind: 'core' | 'market' | 'industrial' | 'residential' | 'campus' | 'historic';
  polygon: Vec2[];
  demandDensity: number; // base riders/min multiplier (0.7..1.8)
  blockDensity: number; // 0.3..1.0
  baseHeight: number; // visual tower glow factor
  labelPos: Vec2;
}

export interface ParkDef {
  id: string;
  name: string;
  polygon: Vec2[];
}

export interface BridgeDef {
  id: string;
  name: string;
  from: Vec2;
  to: Vec2;
  width: number;
  style: 'suspension' | 'viaduct' | 'arch';
}

export interface RoadSegment {
  id: string;
  points: Vec2[];
  tier: 'arterial' | 'avenue' | 'local';
}

export interface CityDef {
  id: CityId;
  name: string;
  regionLabel: string;
  subtitle: string;
  worldWidth: number;
  worldHeight: number;
  hubPos: Vec2;
  hubName: string;
  hubDistrictId: string;
  waterShallowPolygons: Vec2[][];
  landPolygons: Vec2[][];
  parks: ParkDef[];
  districts: DistrictDef[];
  roads: RoadSegment[];
  bridges: BridgeDef[];
  starterStops: Array<{
    name: string;
    districtId: string;
    pos: Vec2;
  }>;
  waterDecorPaths: Vec2[][];
  pierRects?: Array<{ x: number; y: number; w: number; h: number; angle: number }>;
  seed: number;
}

export interface StationState {
  id: string;
  name: string;
  districtId: string;
  districtName: string;
  pos: Vec2;
  isHub: boolean;
  lineId: string | null; // null on central hub (shared)
  queue: number;
  capacity: number;
  baseDemandPerMin: number;
  effectiveDemandPerMin: number;
  catchmentRadius: number;
  alertLevel: AlertLevel;
  crisisTimer: number; // counts up to CRISIS_GRACE_SEC while fill >= 95%
  crisisActive: boolean;
  finePerSec: number;
  localBoostLevel: number;
}

export interface VehicleState {
  id: string;
  lineId: string;
  mode: TransitMode;
  variantId: string;
  segmentIndex: number;
  segmentProgress: number; // 0..1 along full polyline
  direction: 1 | -1;
  passengers: number;
  dwellTimer: number;
  reliability: number; // 0..100
  brokenDown: boolean;
  atStationId: string | null;
  pos: Vec2;
  angle: number;
  lastBoardedCount: number;
  lastBoardedTick: number;
}

export interface TransitLineState {
  id: string;
  code: string; // B1, T1, etc.
  name: string;
  mode: TransitMode;
  color: string;
  variantId: string;
  stopIds: string[]; // ordered route including hubId
  polyline: Vec2[];
  segmentLengths: number[];
  totalLength: number;
  congested: boolean;
}

export interface DroneState {
  id: string;
  kind: 'standard' | 'golden';
  pos: Vec2;
  start: Vec2;
  end: Vec2;
  progress: number; // 0..1
  speed: number;
  rewardCash: number;
  goldenBoostSec: number;
}

export interface DispatcherRuntime {
  id: DispatcherDef['id'];
  activeRemainingSec: number;
  cooldownRemainingSec: number;
}

export interface GazetteArticle {
  id: string;
  cityId: CityId;
  headline: string;
  body: string;
  category: 'milestone' | 'crisis' | 'expansion' | 'drone' | 'morale' | 'founding';
  timestampMs: number;
  editionNumber: number;
}

export interface CityTelemetry {
  concourseRate: number; // riders/min
  fleetRate: number; // riders/min
  hubRate: number; // riders/min
  demandRate: number; // riders/min
  bottleneckStage: BottleneckStage;
  grossCashPerSec: number;
  finesPerSec: number;
  netCashPerSec: number;
  avgLoadFactor: number; // 0..1
  crisisStationCount: number;
  congestedStationCount: number;
  brokenVehicleCount: number;
  totalQueue: number;
  totalCapacity: number;
  moraleMultiplier: number;
}

export interface CityState {
  cityId: CityId;
  founded: boolean;
  cash: number;
  overdraftFloor: number;
  morale: number; // 0..100 strictly per-city
  lifetimeRiders: number;
  lifetimeCashEarned: number;
  lifetimeFinesPaid: number;
  stationsPlacedCount: number;
  dronesCollected: number;
  concourseLevel: number;
  fleetLevel: number;
  hubLevel: number;
  hubQueue: number;
  hubCapacity: number;
  unlockedModes: TransitMode[];
  stations: StationState[];
  lines: TransitLineState[];
  vehicles: VehicleState[];
  drones: DroneState[];
  dispatchers: DispatcherRuntime[];
  droneSpawnTimer: number;
  surgeHolding: boolean;
  surgeEnergy: number; // 0..100
  surgeMultiplier: number; // 1.0..2.6
  goldenBoostRemainingSec: number;
  gazette: GazetteArticle[];
  gazetteEdition: number;
  lastCrisisHeadlineAtMs: number;
  lastSafeBackgroundCashPerSec: number;
  telemetry: CityTelemetry;
  nextEntitySeq: number;
  seedGrantReceived: boolean;
}

export interface CompanyState {
  name: string;
  emblem: EmblemId;
  liveryColor: string;
  foundedAtMs: number;
  unlockedAchievementIds: string[];
  blueprints: number;
  totalBlueprintsEarned: number;
  muted: boolean;
  corporateGrantSentCount: number;
}

export interface GameState {
  schemaVersion: 1;
  company: CompanyState | null;
  activeCityId: CityId;
  cities: Record<CityId, CityState>;
  lastSavedAtMs: number;
  lastTickAtMs: number;
  simTimeSec: number;
}

export interface OfflineReport {
  elapsedSec: number;
  cityEarnings: Array<{
    cityId: CityId;
    cityName: string;
    cashEarned: number;
    ridersServed: number;
  }>;
  totalCashEarned: number;
  totalRidersServed: number;
}

export interface PlacementEvaluation {
  valid: boolean;
  reason: string | null;
  snappedPos: Vec2;
  districtId: string | null;
  districtName: string;
  catchmentRadius: number;
  baseDemandPerMin: number;
  effectiveDemandPerMin: number;
  overlapCount: number;
  cost: number;
  targetLineId: string;
  targetLineCode: string;
  stopCountAfter: number;
  maxStops: number;
  previewPolyline: Vec2[];
}

export interface FoundingConfig {
  companyName: string;
  emblem: EmblemId;
  liveryColor: string;
  startingCityId: CityId;
  startingMode: TransitMode;
  startingVariantId: string;
}
