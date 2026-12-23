export type TransitMode = 'bus' | 'tram' | 'ferry' | 'cable' | 'metro' | 'elevated';

export type FareClass = 'economy' | 'standard' | 'executive';

export type ThemeMode = 'dark' | 'light';

export type BottleneckStage = 'concourse' | 'fleet' | 'hub';

export type AlertLevel = 'nominal' | 'congested' | 'critical' | 'crisis';

export type CityId = 'vespera-bay' | 'aurelia-crossing' | 'montclair-basin';

export type EmblemId = 'compass' | 'tram' | 'anchor' | 'crown' | 'flame' | 'navigation';

export type RushPhase = 'dawn' | 'morning-rush' | 'midday' | 'evening-rush' | 'night';

export type ResearchBranch = 'operations' | 'civic';

export type MasterplanUpgradeId =
  | 'platform-cap'
  | 'fleet-speed'
  | 'line-fleet-cap'
  | 'hub-clearing'
  | 'interchange-flow'
  | 'express-routing'
  | 'night-shift'
  | 'civic-charter'
  | 'drone-radar'
  | 'tourism-promo'
  | 'treasury-clearing'
  | 'charter-prestige';

export interface Vec2 {
  x: number;
  y: number;
}

export interface VariantDef {
  id: string;
  mode: TransitMode;
  manufacturer: string;
  name: string;
  tagline: string;
  capacity: number;
  speedMult: number;
  maxStops: number;
  reliability: number; // 0..100
  vehicleCost: number;
  starterUnlocked: boolean;
  unlockBlueprints: number;
  unlockCash: number;
}

export interface MasterplanUpgradeDef {
  id: MasterplanUpgradeId;
  branch: ResearchBranch;
  tier: 1 | 2 | 3;
  prereqIds: MasterplanUpgradeId[];
  name: string;
  description: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
  perRankLabel: string;
}

export interface ContractDef {
  id: string;
  kind:
    | 'riders'
    | 'stations'
    | 'vehicles'
    | 'drones'
    | 'morale'
    | 'upgrades';
  title: string;
  description: string;
  target: number;
  rewardCash: number;
  rewardBlueprints: number;
}

export interface ContractState {
  id: string;
  kind: ContractDef['kind'];
  title: string;
  description: string;
  baselineValue: number;
  target: number;
  progress: number;
  rewardCash: number;
  rewardBlueprints: number;
  completed: boolean;
  claimed: boolean;
}

export interface CivicEventTemplate {
  id: string;
  title: string;
  description: string;
  demandMult: number;
  fareMult: number;
  durationSec: number;
  rewardCashBase: number;
  rewardBlueprints: number;
}

export interface CivicEventState {
  id: string;
  title: string;
  description: string;
  districtId: string;
  districtName: string;
  demandMult: number;
  fareMult: number;
  durationSec: number;
  remainingSec: number;
  status: 'offered' | 'active' | 'completed' | 'declined';
  rewardCash: number;
  rewardBlueprints: number;
}

export interface CityAnalytics {
  sampleTimerSec: number;
  netCashHistory: number[];
  ridersPerMinHistory: number[];
  moraleHistory: number[];
  lineEarnings: Record<string, number>;
}

export interface DispatcherDef {
  id: 'marta-vance' | 'kenji-sato' | 'elena-rostova' | 'devon-brooks';
  name: string;
  title: string;
  description: string;
  passiveLabel: string;
  durationSec: number;
  cooldownSec: number;
  effectKind: 'fleet-surge' | 'hub-lockdown' | 'fleet-repair-shield' | 'fare-audit';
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
    | { kind: 'morale-peak'; target: number }
    | { kind: 'interchange-count'; target: number };
}

export interface DistrictDef {
  id: string;
  name: string;
  kind: 'core' | 'market' | 'industrial' | 'residential' | 'campus' | 'historic';
  polygon: Vec2[];
  demandDensity: number;
  blockDensity: number;
  baseHeight: number;
  labelPos: Vec2;
}

export interface ParkDef {
  id: string;
  name: string;
  polygon: Vec2[];
}

export interface LandmarkDef {
  id: string;
  name: string;
  kind: 'cathedral' | 'stadium' | 'campus' | 'lighthouse' | 'citadel' | 'observatory' | 'market-hall';
  pos: Vec2;
  radius: number;
  demandBonus: number;
}

export interface InternationalGatewayDef {
  kind: 'airport' | 'cruise-port' | 'euro-rail';
  name: string;
  pos: Vec2;
  districtId: string;
  unlockCost: number;
}

export interface BridgeDef {
  id: string;
  name: string;
  from: Vec2;
  to: Vec2;
  width: number;
  style: 'suspension' | 'cable-stayed' | 'viaduct' | 'arch';
}

export interface RoadSegment {
  id: string;
  points: Vec2[];
  tier: 'highway' | 'arterial' | 'avenue' | 'local';
}

export interface CityDef {
  id: CityId;
  name: string;
  regionLabel: string;
  subtitle: string;
  worldWidth: number;
  worldHeight: number;
  playBounds: { minX: number; minY: number; maxX: number; maxY: number };
  hubPos: Vec2;
  hubName: string;
  hubDistrictId: string;
  waterShallowPolygons: Vec2[][];
  waterDeepPaths: Vec2[][];
  landPolygons: Vec2[][];
  elevationContours: Vec2[][];
  parks: ParkDef[];
  districts: DistrictDef[];
  landmarks: LandmarkDef[];
  gateway: InternationalGatewayDef;
  roads: RoadSegment[];
  bridges: BridgeDef[];
  starterStops: Array<{
    name: string;
    districtId: string;
    pos: Vec2;
  }>;
  ferryStarterStops: [
    { name: string; districtId: string; pos: Vec2 },
    { name: string; districtId: string; pos: Vec2 },
  ];
  metroStarterStop: { name: string; districtId: string; pos: Vec2 };
  cableStarterStops: [
    { name: string; districtId: string; pos: Vec2 },
    { name: string; districtId: string; pos: Vec2 },
  ];
  elevatedStarterStop: { name: string; districtId: string; pos: Vec2 };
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
  isInternationalGateway?: boolean;
  lineId: string | null;
  queue: number;
  capacity: number;
  baseDemandPerMin: number;
  effectiveDemandPerMin: number;
  catchmentRadius: number;
  alertLevel: AlertLevel;
  crisisTimer: number;
  crisisActive: boolean;
  finePerSec: number;
  localBoostLevel: number;
  buildCostPaid: number;
  isDock?: boolean;
  isMetroPortal?: boolean;
  customNamed?: boolean;
}

export interface VehicleState {
  id: string;
  lineId: string;
  mode: TransitMode;
  variantId: string;
  segmentIndex: number;
  segmentProgress: number;
  direction: 1 | -1;
  passengers: number;
  dwellTimer: number;
  pendingBoard?: boolean;
  reliability: number;
  brokenDown: boolean;
  atStationId: string | null;
  pos: Vec2;
  angle: number;
  lastBoardedCount: number;
  lastBoardedTick: number;
}

export interface LineUpgrades {
  speed: number;
  capacity: number;
  dwell: number;
  depot: number;
}

export interface TransitLineState {
  id: string;
  code: string;
  name: string;
  mode: TransitMode;
  color: string;
  variantId: string;
  fareClass: FareClass;
  isLoop: boolean;
  loadFactor: number;
  stopIds: string[];
  segmentWaypoints: Record<number, Vec2>;
  edgeKeys: string[];
  polyline: Vec2[];
  segmentLengths: number[];
  totalLength: number;
  offsetPolyline: Vec2[];
  offsetSegmentLengths: number[];
  offsetTotalLength: number;
  congested: boolean;
  upgrades: LineUpgrades;
}

export interface DroneState {
  id: string;
  kind: 'standard' | 'golden';
  pos: Vec2;
  start: Vec2;
  end: Vec2;
  progress: number;
  speed: number;
  rewardCash: number;
  goldenBoostSec: number;
}

export interface DispatcherRuntime {
  id: DispatcherDef['id'];
  activeRemainingSec: number;
  cooldownRemainingSec: number;
  assignedTargetId?: string | null; // 'hub' or a lineId
}

export interface GazetteArticle {
  id: string;
  cityId: CityId;
  headline: string;
  body: string;
  category: 'milestone' | 'crisis' | 'expansion' | 'drone' | 'morale' | 'founding' | 'event';
  timestampMs: number;
  editionNumber: number;
}

export interface CityTelemetry {
  concourseRate: number;
  fleetRate: number;
  hubRate: number;
  demandRate: number;
  bottleneckStage: BottleneckStage;
  grossCashPerSec: number;
  finesPerSec: number;
  netCashPerSec: number;
  avgLoadFactor: number;
  crisisStationCount: number;
  congestedStationCount: number;
  brokenVehicleCount: number;
  totalQueue: number;
  totalCapacity: number;
  moraleMultiplier: number;
  totalVehicles: number;
  interchangeBonusPct: number;
  rushPhase: RushPhase;
  rushDemandMult: number;
}

export interface CityState {
  cityId: CityId;
  founded: boolean;
  cash: number;
  overdraftFloor: number;
  morale: number;
  lifetimeRiders: number;
  lifetimeCashEarned: number;
  lifetimeFinesPaid: number;
  stationsPlacedCount: number;
  dronesCollected: number;
  totalUpgradesPurchased: number;
  contractsCompletedCount: number;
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
  contracts: ContractState[];
  contractSeq: number;
  dispatchers: DispatcherRuntime[];
  droneSpawnTimer: number;
  surgeHolding: boolean;
  surgeEnergy: number;
  surgeMultiplier: number;
  goldenBoostRemainingSec: number;
  clockHour: number;
  charterTier: number;
  activeCivicEvent: CivicEventState | null;
  nextCivicEventTimer: number;
  analytics: CityAnalytics;
  gazette: GazetteArticle[];
  gazetteEdition: number;
  lastCrisisHeadlineAtMs: number;
  lastDroneGazetteAtSec?: number;
  lastSafeBackgroundCashPerSec: number;
  telemetry: CityTelemetry;
  nextEntitySeq: number;
  seedGrantReceived: boolean;
  gatewayLevel: number; // 0 = locked, 1..5 = active & upgraded
  population: number;
  tourismIndex: number;
  transfersSentTotal: number;
}

export interface CompanyState {
  name: string;
  emblem: EmblemId;
  liveryColor: string;
  foundedAtMs: number;
  unlockedAchievementIds: string[];
  blueprints: number;
  totalBlueprintsEarned: number;
  masterplanRanks: Record<MasterplanUpgradeId, number>;
  unlockedVariantIds: string[];
  variantRanks: Record<string, number>;
  theme: ThemeMode;
  muted: boolean;
  corporateGrantSentCount: number;
  onboardingStep: number;
}

export interface GameState {
  schemaVersion: 7;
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
  targetMode: TransitMode;
  stopCountAfter: number;
  maxStops: number;
  previewPolyline: Vec2[];
  relocateStationId?: string;
}

export interface FoundingConfig {
  companyName: string;
  emblem: EmblemId;
  liveryColor: string;
  startingCityId: CityId;
  startingMode: 'bus' | 'tram';
  startingVariantId: string;
}
