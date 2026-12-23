import {
  ACHIEVEMENTS,
  BASE_LINE_VEHICLE_CAP,
  CATCHMENT_RADIUS,
  CIVIC_EVENT_TEMPLATES,
  CONTRACT_TEMPLATES,
  CORPORATE_SEED_GRANT_AMOUNT,
  CORPORATE_SEED_GRANT_MIN_BALANCE,
  CRISIS_GRACE_SEC,
  DISPATCHERS,
  FARE_CLASSES,
  GATEWAY_MAX_LEVEL,
  GATEWAY_TRANSFER_LIMITS,
  GATEWAY_UPGRADE_COSTS,
  MASTERPLAN_UPGRADES,
  MAX_LINES_PER_MODE,
  MAX_LINE_DEPOT_LEVEL,
  MAX_VARIANT_RANK,
  MODE_META,
  MODE_UNLOCK_COST,
  NEW_LINE_COST,
  OVERDRAFT_FLOOR,
  UPGRADE_COSTS,
  VEHICLE_COST_SCALE,
  createEmptyMasterplanRanks,
  getMasterplanCost,
  getStarterUnlockedVariantIds,
  getVariantById,
  getVariantUpgradeCost,
  getVariantsForMode,
} from './catalog';
import { CITY_LIST, getCityDef } from './cities';
import {
  buildCharterPrestigeArticle,
  buildCivicEventArticle,
  buildCrisisArticle,
  buildDroneArticle,
  buildFlavorArticle,
  buildFoundingArticle,
  buildMilestoneArticle,
  buildModeUnlockedArticle,
  buildStationOpenedArticle,
} from './gazette';
import {
  buildCorridorPath,
  computeEffectiveDemand,
  computeParallelLineOffsets,
  dist,
  evaluateStationPlacement,
  findDistrictAt,
  generateStationName,
  getStationPlacementCost,
  samplePolyline,
} from './placement';
import type {
  BottleneckStage,
  CityAnalytics,
  CityDef,
  CityId,
  CityState,
  CompanyState,
  ContractState,
  DispatcherDef,
  DroneState,
  FareClass,
  FoundingConfig,
  GameState,
  LineUpgrades,
  MasterplanUpgradeId,
  OfflineReport,
  RushPhase,
  StationState,
  TransitLineState,
  TransitMode,
  VariantDef,
  Vec2,
} from './types';

export interface SimEvent {
  kind:
    | 'station-placed'
    | 'station-moved'
    | 'station-deleted'
    | 'vehicle-deployed'
    | 'vehicle-sold'
    | 'upgrade'
    | 'surge-start'
    | 'drone-collected'
    | 'golden-drone'
    | 'crisis-entered'
    | 'dispatcher'
    | 'mode-unlocked'
    | 'line-created'
    | 'contract-claimed'
    | 'civic-event'
    | 'prestige'
    | 'masterplan'
    | 'achievement'
    | 'city-switched'
    | 'repair'
    | 'fare-cleared'
    | 'variant-unlocked'
    | 'variant-upgraded'
    | 'gateway-upgraded'
    | 'transfer-sent'
    | 'error';
  message?: string;
  amount?: number;
  pos?: Vec2;
}

export function createEmptyAnalytics(): CityAnalytics {
  return {
    sampleTimerSec: 0,
    netCashHistory: [],
    ridersPerMinHistory: [],
    moraleHistory: [],
    lineEarnings: {},
  };
}

export function createEmptyLineUpgrades(): LineUpgrades {
  return { speed: 0, capacity: 0, dwell: 0, depot: 0 };
}

export function getLineUpgradeCost(
  line: TransitLineState,
  kind: 'speed' | 'capacity' | 'dwell' | 'depot'
): number {
  const lvl = line.upgrades?.[kind] ?? 0;
  const base = kind === 'depot' ? 340 : kind === 'capacity' ? 200 : kind === 'speed' ? 180 : 160;
  const scale = kind === 'depot' ? 1.62 : 1.48;
  const modeMult = Math.max(1, MODE_META[line.mode].fareBonus * 0.85);
  return Math.round(base * modeMult * Math.pow(scale, lvl));
}

export function getVariantEffectiveStats(
  variant: VariantDef,
  company: CompanyState | null
): { capacity: number; speedMult: number; reliability: number; rank: number } {
  const rank = company?.variantRanks?.[variant.id] ?? 0;
  return {
    capacity: Math.round(variant.capacity * (1 + rank * 0.14)),
    speedMult: Math.round(variant.speedMult * (1 + rank * 0.08) * 100) / 100,
    reliability: Math.min(99, Math.round((variant.reliability + rank * 1.2) * 10) / 10),
    rank,
  };
}

export function getLineEffectiveCapacity(
  line: TransitLineState,
  variantCap: number,
  company?: CompanyState | null
): number {
  const capLvl = line.upgrades?.capacity ?? 0;
  const vRank = company?.variantRanks?.[line.variantId] ?? 0;
  return Math.round(variantCap * (1 + vRank * 0.14) * (1 + capLvl * 0.15));
}

export function getLineVehicleCap(
  line: TransitLineState,
  company: CompanyState | null
): number {
  const depot = line.upgrades?.depot ?? 0;
  const researchBonus = company?.masterplanRanks?.['line-fleet-cap'] ?? 0;
  return BASE_LINE_VEHICLE_CAP + depot + researchBonus;
}

export function getVehicleDeployCost(
  city: CityState,
  line: TransitLineState,
  variant: VariantDef
): number {
  const existing = city.vehicles.filter((v) => v.lineId === line.id).length;
  return Math.round(variant.vehicleCost * Math.pow(VEHICLE_COST_SCALE, existing));
}

export function getCityTransferLimit(city: CityState, company: CompanyState | null): number {
  const lvl = Math.min(GATEWAY_MAX_LEVEL, Math.max(0, city.gatewayLevel ?? 0));
  const base = GATEWAY_TRANSFER_LIMITS[lvl] ?? 0;
  const mult = getMasterplanBonus(company, 'treasury-clearing', 0.5);
  return Math.round(base * mult);
}

export function getCityPopTourismMult(city: CityState): number {
  const pop = city.population ?? 120000;
  const tourism = city.tourismIndex ?? 25;
  const popFactor = Math.max(0.7, Math.min(2.4, pop / 120000));
  const tourismFactor = 1 + Math.max(0, tourism) / 120;
  return Math.round(popFactor * tourismFactor * 100) / 100;
}

export function isCitySwitchingUnlocked(state: GameState): boolean {
  return Object.values(state.cities).some((c) => (c.gatewayLevel ?? 0) >= 1);
}

export function getLineManagerPassive(
  city: CityState,
  lineId: string
): {
  speedMult: number;
  dwellMult: number;
  fareMult: number;
  transferBonusMult: number;
  wearMult: number;
  autoRepairRate: number;
} {
  let speedMult = 1;
  let dwellMult = 1;
  let fareMult = 1;
  let transferBonusMult = 1;
  let wearMult = 1;
  let autoRepairRate = 0;
  for (const dr of city.dispatchers) {
    if (dr.assignedTargetId !== lineId) continue;
    if (dr.id === 'marta-vance') {
      speedMult *= 1.2;
      dwellMult *= 0.85;
    } else if (dr.id === 'kenji-sato') {
      transferBonusMult *= 1.25;
    } else if (dr.id === 'elena-rostova') {
      wearMult *= 0.5;
      autoRepairRate += 1.6;
    } else if (dr.id === 'devon-brooks') {
      fareMult *= 1.25;
    }
  }
  return { speedMult, dwellMult, fareMult, transferBonusMult, wearMult, autoRepairRate };
}

export function getHubManagerPassive(city: CityState): {
  clearMult: number;
  capMult: number;
  cityTransferMult: number;
} {
  let clearMult = 1;
  let capMult = 1;
  let cityTransferMult = 1;
  for (const dr of city.dispatchers) {
    if (dr.assignedTargetId !== 'hub') continue;
    if (dr.id === 'kenji-sato') {
      clearMult *= 1.3;
      capMult *= 1.25;
    } else if (dr.id === 'devon-brooks') {
      cityTransferMult *= 1.2;
    }
  }
  return { clearMult, capMult, cityTransferMult };
}

export function isRapidMode(mode: TransitMode): boolean {
  return mode === 'metro' || mode === 'elevated';
}

export function getModeSpeedMult(mode: TransitMode): number {
  switch (mode) {
    case 'elevated':
      return 1.95;
    case 'metro':
      return 1.35;
    case 'ferry':
      return 1.1;
    case 'cable':
      return 1.05;
    case 'tram':
      return 1.08;
    default:
      return 1.0;
  }
}

export function getRushPhaseInfo(hour: number): {
  phase: RushPhase;
  label: string;
  demandMult: number;
} {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7 && h < 10) return { phase: 'morning-rush', label: 'AM RUSH', demandMult: 1.32 };
  if (h >= 16.5 && h < 19.5) return { phase: 'evening-rush', label: 'PM RUSH', demandMult: 1.38 };
  if (h >= 22 || h < 5) return { phase: 'night', label: 'NIGHT', demandMult: 0.78 };
  if (h >= 5 && h < 7) return { phase: 'dawn', label: 'DAWN', demandMult: 0.96 };
  return { phase: 'midday', label: 'MIDDAY', demandMult: 1.0 };
}

export function getStationInterchangeMult(city: CityState, stationId: string): number {
  const serving = city.lines.filter((l) => l.stopIds.includes(stationId));
  if (serving.length < 2) return 1.0;
  const extraLines = Math.min(3, serving.length - 1);
  let mult = 1 + extraLines * 0.22;
  const hasSurface = serving.some((l) => !isRapidMode(l.mode));
  const hasRapid = serving.some((l) => isRapidMode(l.mode));
  if (hasSurface && hasRapid) mult += 0.25;
  return Math.round(mult * 100) / 100;
}

export function getCityInterchangeBonusPct(city: CityState): number {
  const interchanges = city.stations.filter(
    (s) => city.lines.filter((l) => l.stopIds.includes(s.id)).length >= 2
  );
  if (interchanges.length === 0) return 0;
  const sumBonus = interchanges.reduce((acc, s) => acc + (getStationInterchangeMult(city, s.id) - 1), 0);
  return Math.round((sumBonus / interchanges.length) * 100);
}

export function getPrestigeBlueprintReward(
  city: CityState,
  company?: CompanyState | null
): number {
  const base = 4 + (city.charterTier ?? 0) * 2;
  const researchMult = getMasterplanBonus(company ?? null, 'charter-prestige', 0.25);
  return Math.round(base * researchMult);
}

export function canPrestigeCity(city: CityState): boolean {
  return city.lifetimeRiders >= 1500 || city.lifetimeCashEarned >= 12000;
}

function getMasterplanBonus(company: CompanyState | null, id: MasterplanUpgradeId, perRank: number): number {
  const rank = company?.masterplanRanks?.[id] ?? 0;
  return 1 + rank * perRank;
}

export function getUpgradeCost(stage: BottleneckStage, level: number): number {
  const n = Math.max(0, level - 1);
  if (stage === 'concourse') {
    return Math.round(UPGRADE_COSTS.concourseBase * Math.pow(UPGRADE_COSTS.concourseScale, n));
  }
  if (stage === 'fleet') {
    return Math.round(UPGRADE_COSTS.fleetBase * Math.pow(UPGRADE_COSTS.fleetScale, n));
  }
  return Math.round(UPGRADE_COSTS.hubBase * Math.pow(UPGRADE_COSTS.hubScale, n));
}

export function getMoraleMultiplier(morale: number): number {
  return Math.max(0.65, Math.min(1.28, 0.65 + (morale / 100) * 0.63));
}

export function getAchievementFareMultiplier(company: CompanyState | null): number {
  if (!company) return 1;
  const pct = ACHIEVEMENTS.filter((a) => company.unlockedAchievementIds.includes(a.id)).reduce(
    (sum, a) => sum + a.bonusFarePct,
    0
  );
  return 1 + pct / 100;
}

export function getRepairCost(city: CityState, variantId: string): number {
  if (city.cash <= 0) return 0;
  const v = getVariantById(variantId);
  return Math.round(Math.max(45, v.vehicleCost * 0.16));
}

export function getLinesServingStation(city: CityState, stationId: string): TransitLineState[] {
  return city.lines.filter((l) => l.stopIds.includes(stationId));
}

function makeStationId(city: CityState, suffix: string): string {
  city.nextEntitySeq += 1;
  return `${city.cityId}-st-${suffix}-${city.nextEntitySeq}`;
}

function makeVehicleId(city: CityState): string {
  city.nextEntitySeq += 1;
  return `${city.cityId}-veh-${city.nextEntitySeq}`;
}

function makeLineId(city: CityState, mode: TransitMode, index: number): string {
  city.nextEntitySeq += 1;
  return `${city.cityId}-line-${mode}-${index}-${city.nextEntitySeq}`;
}

function getContractMetric(city: CityState, kind: ContractState['kind']): number {
  switch (kind) {
    case 'riders':
      return city.lifetimeRiders;
    case 'stations':
      return city.stationsPlacedCount;
    case 'vehicles':
      return city.vehicles.length;
    case 'drones':
      return city.dronesCollected;
    case 'morale':
      return city.morale;
    case 'upgrades':
      return city.totalUpgradesPurchased;
  }
}

function spawnNextContract(city: CityState, avoidKinds: Set<ContractState['kind']>): ContractState {
  let chosenIdx = city.contractSeq % CONTRACT_TEMPLATES.length;
  for (let offset = 0; offset < CONTRACT_TEMPLATES.length; offset++) {
    const candidateIdx = (city.contractSeq + offset) % CONTRACT_TEMPLATES.length;
    if (!avoidKinds.has(CONTRACT_TEMPLATES[candidateIdx].kind)) {
      chosenIdx = candidateIdx;
      city.contractSeq += offset;
      break;
    }
  }
  const cycle = Math.floor(city.contractSeq / CONTRACT_TEMPLATES.length);
  const tpl = CONTRACT_TEMPLATES[chosenIdx];
  city.contractSeq += 1;
  const scale = Math.pow(1.45, cycle);
  const isMorale = tpl.kind === 'morale';
  const target = isMorale
    ? Math.min(96, tpl.target + cycle * 2)
    : Math.max(1, Math.round(tpl.target * (cycle === 0 ? 1 : scale)));
  const baseline = isMorale ? 0 : getContractMetric(city, tpl.kind);

  return {
    id: `${city.cityId}-ct-${city.contractSeq}`,
    kind: tpl.kind,
    title: tpl.title,
    description: tpl.description,
    baselineValue: baseline,
    target,
    progress: isMorale ? city.morale : 0,
    rewardCash: Math.round(tpl.rewardCash * scale),
    rewardBlueprints: tpl.rewardBlueprints + (cycle > 0 ? 1 : 0),
    completed: false,
    claimed: false,
  };
}

export function ensureContracts(city: CityState): void {
  const activeKinds = new Set<ContractState['kind']>(city.contracts.map((c) => c.kind));
  while (city.contracts.length < 3) {
    const ct = spawnNextContract(city, activeKinds);
    activeKinds.add(ct.kind);
    city.contracts.push(ct);
  }
}

function updateContractProgress(city: CityState): void {
  for (const ct of city.contracts) {
    if (ct.claimed) continue;
    const raw = getContractMetric(city, ct.kind);
    ct.progress = ct.kind === 'morale' ? Math.round(raw) : Math.max(0, Math.round(raw - ct.baselineValue));
    if (ct.progress >= ct.target) ct.completed = true;
  }
}

// Rebuilds ALL line polylines along real roads/bridges AND computes parallel side-by-side lane offsets!
export function rebuildAllLines(cityDef: CityDef, city: CityState): void {
  for (const line of city.lines) {
    // Preserve explicit stopIds ordering; drop any deleted station IDs
    line.stopIds = line.stopIds.filter((id) => city.stations.some((s) => s.id === id));
    const stopPositions = line.stopIds
      .map((id) => city.stations.find((s) => s.id === id)?.pos)
      .filter((p): p is Vec2 => Boolean(p));

    const built = buildCorridorPath(
      cityDef,
      stopPositions,
      line.mode,
      line.segmentWaypoints ?? {},
      Boolean(line.isLoop && stopPositions.length >= 3)
    );
    line.polyline = built.polyline;
    line.segmentLengths = built.segmentLengths;
    line.totalLength = built.totalLength;
    line.edgeKeys = built.edgeKeys;
  }

  computeParallelLineOffsets(city.lines);

  for (const line of city.lines) {
    const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
    const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
    const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
    for (const veh of city.vehicles) {
      if (veh.lineId !== line.id) continue;
      veh.segmentProgress = Math.max(0.02, Math.min(0.98, veh.segmentProgress));
      const sampled = samplePolyline(poly, lens, total, veh.segmentProgress);
      veh.pos = sampled.pos;
      veh.angle = sampled.angle + (veh.direction === -1 ? Math.PI : 0);
      veh.segmentIndex = sampled.segmentIndex;
    }
  }
}

function recomputeStationDemands(city: CityState, cityDef?: CityDef): void {
  const def = cityDef ?? getCityDef(city.cityId);
  const popTourismDemandScale = 0.8 + 0.2 * Math.min(2.2, getCityPopTourismMult(city));
  for (const st of city.stations) {
    if (st.isHub) {
      st.effectiveDemandPerMin = 0;
      continue;
    }
    const servingLines = getLinesServingStation(city, st.id);
    const fareMult =
      servingLines.length > 0
        ? servingLines.reduce((s, l) => s + FARE_CLASSES[l.fareClass].demandMult, 0) / servingLines.length
        : 1;
    const others = city.stations
      .filter((o) => o.id !== st.id)
      .map((o) => ({ pos: o.pos, isHub: o.isHub }));
    const { effectiveDemandPerMin } = computeEffectiveDemand(st.pos, st.baseDemandPerMin, others, def);
    const gwScale = st.isInternationalGateway ? 1 + (city.gatewayLevel ?? 0) * 0.22 : 1;
    st.effectiveDemandPerMin =
      Math.round(effectiveDemandPerMin * fareMult * popTourismDemandScale * gwScale * 10) / 10;
  }
}

function findStopProgresses(
  line: TransitLineState,
  stations: StationState[]
): Array<{ stationId: string; progress: number }> {
  const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
  const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
  const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
  if (poly.length < 2 || line.stopIds.length === 0) return [];

  const vertexProgresses: number[] = [0];
  let acc = 0;
  for (let i = 0; i < lens.length; i++) {
    acc += lens[i];
    vertexProgresses.push(Math.min(1, acc / Math.max(1, total)));
  }

  const out: Array<{ stationId: string; progress: number }> = [];
  let cursorIdx = 0;
  const nStops = line.stopIds.length;

  for (let sIdx = 0; sIdx < nStops; sIdx++) {
    const id = line.stopIds[sIdx];
    const st = stations.find((s) => s.id === id);
    if (!st) continue;

    // For first stop, anchor cleanly near 0 unless polyline wraps
    const isLastNonLoop = !line.isLoop && sIdx === nStops - 1;
    let bestIdx = Math.min(cursorIdx, poly.length - 1);
    let bestD = Infinity;

    if (isLastNonLoop) {
      for (let i = cursorIdx; i < poly.length; i++) {
        const d = dist(poly[i], st.pos);
        if (d <= bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
    } else {
      // Search forward monotonically; prefer the first local minimum within 48px
      let foundLocal = false;
      for (let i = cursorIdx; i < poly.length; i++) {
        const d = dist(poly[i], st.pos);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        } else if (bestD < 48 && d > bestD + 8) {
          foundLocal = true;
          break;
        }
      }
      if (!foundLocal && bestD > 160 && cursorIdx > 0) {
        // Safety fallback if waypoints bent sharply
        for (let i = 0; i < poly.length; i++) {
          const d = dist(poly[i], st.pos);
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
      }
    }

    let p = vertexProgresses[bestIdx] ?? 0;
    const prevP = out.length > 0 ? out[out.length - 1].progress : -1;
    if (p <= prevP) {
      p = Math.min(1, prevP + 0.004);
    }
    out.push({ stationId: id, progress: p });
    cursorIdx = Math.min(poly.length - 1, bestIdx + 1);
  }
  return out;
}

export function createInitialCityState(
  cityDef: CityDef,
  mode: 'bus' | 'tram',
  variantId: string,
  companyName: string,
  founded: boolean,
  nowMs: number,
  charterTier = 0
): CityState {
  const meta = MODE_META[mode];
  const variant = getVariantById(variantId);

  const city: CityState = {
    cityId: cityDef.id,
    founded,
    cash: (founded ? 950 : 800) + charterTier * 280,
    overdraftFloor: OVERDRAFT_FLOOR,
    morale: 78,
    lifetimeRiders: 0,
    lifetimeCashEarned: 0,
    lifetimeFinesPaid: 0,
    stationsPlacedCount: 0,
    dronesCollected: 0,
    totalUpgradesPurchased: 0,
    contractsCompletedCount: 0,
    concourseLevel: 1,
    fleetLevel: 1,
    hubLevel: 1,
    hubQueue: 4,
    hubCapacity: 115,
    unlockedModes: [mode],
    stations: [],
    lines: [],
    vehicles: [],
    drones: [],
    contracts: [],
    contractSeq: 0,
    dispatchers: DISPATCHERS.map((d) => ({
      id: d.id,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
      assignedTargetId: null,
    })),
    droneSpawnTimer: 14,
    surgeHolding: false,
    surgeEnergy: 100,
    surgeMultiplier: 1.0,
    goldenBoostRemainingSec: 0,
    clockHour: 7.5,
    charterTier,
    activeCivicEvent: null,
    nextCivicEventTimer: 28,
    analytics: createEmptyAnalytics(),
    gazette: [],
    gazetteEdition: 1,
    lastCrisisHeadlineAtMs: 0,
    lastSafeBackgroundCashPerSec: 12,
    telemetry: {
      concourseRate: 30,
      fleetRate: 34,
      hubRate: 44,
      demandRate: 28,
      bottleneckStage: 'concourse',
      grossCashPerSec: 12,
      finesPerSec: 0,
      netCashPerSec: 12,
      avgLoadFactor: 0.45,
      crisisStationCount: 0,
      congestedStationCount: 0,
      brokenVehicleCount: 0,
      totalQueue: 0,
      totalCapacity: 120,
      moraleMultiplier: getMoraleMultiplier(78),
      totalVehicles: 2,
      interchangeBonusPct: 0,
      rushPhase: 'morning-rush',
      rushDemandMult: 1.32,
    },
    nextEntitySeq: 1,
    seedGrantReceived: false,
    gatewayLevel: 0,
    population: 120000,
    tourismIndex: 25,
    transfersSentTotal: 0,
  };

  const hubDistrict = findDistrictAt(cityDef, cityDef.hubPos);
  const hub: StationState = {
    id: makeStationId(city, 'hub'),
    name: cityDef.hubName,
    districtId: cityDef.hubDistrictId,
    districtName: hubDistrict?.name ?? 'Central Core',
    pos: { ...cityDef.hubPos },
    isHub: true,
    lineId: null,
    queue: 0,
    capacity: 115,
    baseDemandPerMin: 0,
    effectiveDemandPerMin: 0,
    catchmentRadius: 115,
    alertLevel: 'nominal',
    crisisTimer: 0,
    crisisActive: false,
    finePerSec: 0,
    localBoostLevel: 0,
    buildCostPaid: 0,
  };
  city.stations.push(hub);

  // Spawn undeletable International Gateway station (Airport / Cruise Port / Euro-Rail)
  const gwDef = cityDef.gateway;
  const gwDistrict =
    cityDef.districts.find((d) => d.id === gwDef.districtId) ?? findDistrictAt(cityDef, gwDef.pos);
  const gwStation: StationState = {
    id: makeStationId(city, 'gw'),
    name: gwDef.name,
    districtId: gwDistrict?.id ?? cityDef.hubDistrictId,
    districtName: gwDistrict?.name ?? 'International Gateway',
    pos: { ...gwDef.pos },
    isHub: false,
    isInternationalGateway: true,
    lineId: null,
    queue: 6,
    capacity: 92,
    baseDemandPerMin: Math.round((gwDistrict?.demandDensity ?? 1.4) * 14 * 10) / 10,
    effectiveDemandPerMin: 16,
    catchmentRadius: CATCHMENT_RADIUS + 40,
    alertLevel: 'nominal',
    crisisTimer: 0,
    crisisActive: false,
    finePerSec: 0,
    localBoostLevel: 0,
    buildCostPaid: 0,
    customNamed: true,
  };
  city.stations.push(gwStation);

  const lineId = makeLineId(city, mode, 1);
  const line: TransitLineState = {
    id: lineId,
    code: meta.lineCode,
    name: meta.lineName,
    mode,
    color: meta.color,
    variantId: variant.id,
    fareClass: 'standard',
    isLoop: false,
    loadFactor: 0.35,
    stopIds: [hub.id],
    segmentWaypoints: {},
    edgeKeys: [],
    polyline: [],
    segmentLengths: [],
    totalLength: 1,
    offsetPolyline: [],
    offsetSegmentLengths: [],
    offsetTotalLength: 1,
    congested: false,
    upgrades: createEmptyLineUpgrades(),
  };

  // Starter line runs Stop 0 -> Hub -> Stop 1 (classic through-line!)
  const starterStations: StationState[] = cityDef.starterStops.map((s) => {
    const distDef = cityDef.districts.find((d) => d.id === s.districtId);
    return {
      id: makeStationId(city, 'stop'),
      name: s.name,
      districtId: s.districtId,
      districtName: distDef?.name ?? 'Downtown',
      pos: { ...s.pos },
      isHub: false,
      lineId,
      queue: 8,
      capacity: 46,
      baseDemandPerMin: Math.round((distDef?.demandDensity ?? 1.1) * 14 * 10) / 10,
      effectiveDemandPerMin: 14,
      catchmentRadius: CATCHMENT_RADIUS,
      alertLevel: 'nominal',
      crisisTimer: 0,
      crisisActive: false,
      finePerSec: 0,
      localBoostLevel: 0,
      buildCostPaid: 220,
    };
  });

  city.stations.push(...starterStations);
  line.stopIds = [starterStations[0].id, hub.id, starterStations[1].id];
  city.lines.push(line);
  recomputeStationDemands(city, cityDef);
  rebuildAllLines(cityDef, city);

  const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
  const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
  const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
  for (let i = 0; i < 2; i++) {
    const startProgress = i === 0 ? 0.16 : 0.72;
    const sampled = samplePolyline(poly, lens, total, startProgress);
    city.vehicles.push({
      id: makeVehicleId(city),
      lineId,
      mode,
      variantId: variant.id,
      segmentIndex: sampled.segmentIndex,
      segmentProgress: startProgress,
      direction: i === 0 ? 1 : -1,
      passengers: 8,
      dwellTimer: 0,
      pendingBoard: false,
      reliability: variant.reliability,
      brokenDown: false,
      atStationId: null,
      pos: sampled.pos,
      angle: sampled.angle,
      lastBoardedCount: 0,
      lastBoardedTick: 0,
    });
  }

  ensureContracts(city);
  city.gazette.push(
    buildFoundingArticle(cityDef.id, cityDef.name, companyName, meta.label, variant.name, nowMs)
  );
  recomputeCityTelemetry(city, null);
  return city;
}

export function createNewGame(config: FoundingConfig, nowMs: number = Date.now()): GameState {
  const cleanName = config.companyName.trim() || 'Northstar Transit Co.';

  const company: CompanyState = {
    name: cleanName,
    emblem: config.emblem,
    liveryColor: config.liveryColor,
    foundedAtMs: nowMs,
    unlockedAchievementIds: [],
    blueprints: 2,
    totalBlueprintsEarned: 2,
    masterplanRanks: createEmptyMasterplanRanks(),
    unlockedVariantIds: getStarterUnlockedVariantIds(),
    variantRanks: {},
    theme: 'dark',
    muted: false,
    corporateGrantSentCount: 0,
    onboardingStep: 0,
  };

  const cities = {} as Record<CityId, CityState>;
  for (const def of CITY_LIST) {
    const isStart = def.id === config.startingCityId;
    cities[def.id] = createInitialCityState(
      def,
      isStart ? config.startingMode : 'bus',
      isStart ? config.startingVariantId : 'solaris-urbino-12',
      cleanName,
      isStart,
      nowMs
    );
  }

  const state: GameState = {
    schemaVersion: 7,
    company,
    activeCityId: config.startingCityId,
    cities,
    lastSavedAtMs: nowMs,
    lastTickAtMs: nowMs,
    simTimeSec: 0,
  };

  for (const def of CITY_LIST) {
    recomputeCityTelemetry(state.cities[def.id], company);
  }
  return state;
}

function getDispatcherActive(city: CityState, kind: DispatcherDef['effectKind']): boolean {
  const def = DISPATCHERS.find((d) => d.effectKind === kind);
  if (!def) return false;
  const rt = city.dispatchers.find((d) => d.id === def.id);
  return Boolean(rt && rt.activeRemainingSec > 0);
}

function getAverageFarePerRider(city: CityState, company: CompanyState | null): number {
  const bestModeMult = Math.max(...city.unlockedModes.map((m) => MODE_META[m].fareBonus), 1);
  const avgClassMult =
    city.lines.length > 0
      ? city.lines.reduce((s, l) => s + FARE_CLASSES[l.fareClass].fareMult, 0) / city.lines.length
      : 1;
  const levelBonus = 1 + (city.hubLevel - 1) * 0.1 + (city.concourseLevel - 1) * 0.05;
  const moraleMult = getMoraleMultiplier(city.morale);
  const achMult = getAchievementFareMultiplier(company);
  const mpMult = getMasterplanBonus(company, 'civic-charter', 0.1);
  const goldenMult = city.goldenBoostRemainingSec > 0 ? 2.0 : 1.0;
  const prestigeMult = 1 + (city.charterTier ?? 0) * 0.25;
  const tourismFareMult = 1 + Math.max(0, (city.tourismIndex ?? 25) - 25) / 220;
  const fareAuditActive = getDispatcherActive(city, 'fare-audit');
  const auditMult = fareAuditActive ? 1.65 : 1.0;
  const eventMult =
    city.activeCivicEvent?.status === 'active' ? city.activeCivicEvent.fareMult : 1.0;
  const rawInterchangeBonus = getCityInterchangeBonusPct(city) / 100;
  const interchangeMult = 1 + rawInterchangeBonus * (fareAuditActive ? 2.0 : 1.0);
  return (
    10 *
    bestModeMult *
    avgClassMult *
    levelBonus *
    moraleMult *
    achMult *
    mpMult *
    goldenMult *
    prestigeMult *
    tourismFareMult *
    auditMult *
    eventMult *
    interchangeMult
  );
}

export function recomputeCityTelemetry(city: CityState, company: CompanyState | null): void {
  const martaActive = getDispatcherActive(city, 'fleet-surge');
  const kenjiActive = getDispatcherActive(city, 'hub-lockdown');
  const moraleMult = getMoraleMultiplier(city.morale);
  const concourseMult = 1 + (city.concourseLevel - 1) * 0.22;
  const fleetLevelMult = (1 + (city.fleetLevel - 1) * 0.24) * getMasterplanBonus(company, 'fleet-speed', 0.12);
  const hubLevelMult = (1 + (city.hubLevel - 1) * 0.28) * getMasterplanBonus(company, 'hub-clearing', 0.16);

  const nonHubStations = city.stations.filter((s) => !s.isHub);
  const baseDemandRate = nonHubStations.reduce((sum, s) => sum + s.effectiveDemandPerMin, 0);
  const demandRate = baseDemandRate * (1 + (city.concourseLevel - 1) * 0.12);
  const concourseRate =
    nonHubStations.reduce((sum, s) => sum + s.effectiveDemandPerMin * (1 + s.localBoostLevel * 0.22), 0) *
    concourseMult;

  const surgeSpeedBoost = city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.65 : 1;
  const expressMpMult = getMasterplanBonus(company, 'express-routing', 0.12);
  const hubMgr = getHubManagerPassive(city);

  let fleetRate = 0;
  let loadSum = 0;
  let capSum = 0;
  let brokenVehicleCount = 0;

  for (const line of city.lines) {
    let lLoad = 0;
    let lCap = 0;
    const lVehs = city.vehicles.filter((v) => v.lineId === line.id);
    const variant = getVariantById(line.variantId);
    const vStats = getVariantEffectiveStats(variant, company);
    const lineMgr = getLineManagerPassive(city, line.id);
    const effCap = getLineEffectiveCapacity(line, variant.capacity, company);
    const speedUpg = 1 + (line.upgrades?.speed ?? 0) * 0.12;
    const dwellUpg = Math.max(0.35, 1 - (line.upgrades?.dwell ?? 0) * 0.1);
    const rapidBonus = isRapidMode(line.mode) ? expressMpMult : 1;
    for (const v of lVehs) {
      if (v.brokenDown) {
        brokenVehicleCount += 1;
        continue;
      }
      const congestionMult = line.congested ? 0.7 : 1.0;
      const modeSpeed = getModeSpeedMult(line.mode);
      const speedPxPerSec =
        130 *
        modeSpeed *
        vStats.speedMult *
        speedUpg *
        rapidBonus *
        lineMgr.speedMult *
        fleetLevelMult *
        surgeSpeedBoost *
        (martaActive ? 1.8 : 1.0) *
        congestionMult;
      const loopFactor = line.isLoop && line.stopIds.length >= 3 ? 1.0 : 2.0;
      const tripSec = Math.max(
        10,
        (line.totalLength * loopFactor) / Math.max(32, speedPxPerSec) +
          (martaActive ? 3.2 : 6.0) * dwellUpg * lineMgr.dwellMult * Math.max(2, line.stopIds.length)
      );
      const tripsPerMin = 60 / tripSec;
      fleetRate += effCap * tripsPerMin * 0.66;
      lLoad += v.passengers;
      lCap += effCap;
    }
    line.loadFactor = lCap > 0 ? Math.max(0, Math.min(1, lLoad / lCap)) : 0;
    loadSum += lLoad;
    capSum += lCap;
  }

  const hubRate =
    48 *
    hubLevelMult *
    hubMgr.clearMult *
    (kenjiActive ? 2.1 : 1.0) *
    (city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.55 : 1);

  let bottleneckStage: BottleneckStage = 'concourse';
  if (fleetRate <= concourseRate && fleetRate <= hubRate) {
    bottleneckStage = 'fleet';
  } else if (hubRate <= concourseRate && hubRate <= fleetRate) {
    bottleneckStage = 'hub';
  }

  const effectiveThroughputPerMin = Math.min(Math.max(demandRate, concourseRate * 0.72), fleetRate, hubRate);
  const avgFare = getAverageFarePerRider(city, company);
  const grossCashPerSec = (effectiveThroughputPerMin / 60) * avgFare;

  let finesPerSec = 0;
  let crisisStationCount = 0;
  let congestedStationCount = 0;
  let totalQueue = 0;
  let totalCapacity = 0;

  for (const s of nonHubStations) {
    totalQueue += s.queue;
    totalCapacity += s.capacity;
    if (s.crisisActive) {
      crisisStationCount += 1;
      finesPerSec += s.finePerSec;
    } else if (s.alertLevel === 'congested' || s.alertLevel === 'critical') {
      congestedStationCount += 1;
    }
  }

  const rush = getRushPhaseInfo(city.clockHour ?? 7.5);
  city.lastSafeBackgroundCashPerSec = Math.max(4, grossCashPerSec);
  city.telemetry = {
    concourseRate: Math.round(concourseRate * 10) / 10,
    fleetRate: Math.round(fleetRate * 10) / 10,
    hubRate: Math.round(hubRate * 10) / 10,
    demandRate: Math.round(demandRate * 10) / 10,
    bottleneckStage,
    grossCashPerSec: Math.round(grossCashPerSec * 10) / 10,
    finesPerSec: Math.round(finesPerSec * 10) / 10,
    netCashPerSec: Math.round((grossCashPerSec - finesPerSec) * 10) / 10,
    avgLoadFactor: capSum > 0 ? Math.max(0, Math.min(1, loadSum / capSum)) : 0,
    crisisStationCount,
    congestedStationCount,
    brokenVehicleCount,
    totalQueue: Math.round(totalQueue),
    totalCapacity: Math.round(totalCapacity),
    moraleMultiplier: Math.round(moraleMult * 100) / 100,
    totalVehicles: city.vehicles.length,
    interchangeBonusPct: getCityInterchangeBonusPct(city),
    rushPhase: rush.phase,
    rushDemandMult: rush.demandMult,
  };
  updateContractProgress(city);
}

function pushGazette(city: CityState, article: ReturnType<typeof buildMilestoneArticle>): void {
  city.gazetteEdition += 1;
  city.gazette.unshift({ ...article, editionNumber: city.gazetteEdition });
  if (city.gazette.length > 24) city.gazette.length = 24;
}

function checkAchievements(state: GameState, events: SimEvent[], nowMs: number): void {
  const company = state.company;
  if (!company) return;
  const allCities = Object.values(state.cities);
  const totalRiders = allCities.reduce((sum, c) => sum + c.lifetimeRiders, 0);
  const totalStationsPlaced = allCities.reduce((sum, c) => sum + c.stationsPlacedCount, 0);
  const totalDrones = allCities.reduce((sum, c) => sum + c.dronesCollected, 0);
  const foundedCities = allCities.filter((c) => c.founded).length;
  const bothModes = allCities.some((c) => c.unlockedModes.length >= 2);
  const peakMorale = Math.max(...allCities.map((c) => c.morale));
  const maxInterchangeLines = Math.max(
    0,
    ...allCities.flatMap((c) =>
      c.stations.map((s) => c.lines.filter((l) => l.stopIds.includes(s.id)).length)
    )
  );

  for (const ach of ACHIEVEMENTS) {
    if (company.unlockedAchievementIds.includes(ach.id)) continue;
    let met = false;
    switch (ach.condition.kind) {
      case 'total-riders':
        met = totalRiders >= ach.condition.target;
        break;
      case 'stations-placed':
        met = totalStationsPlaced >= ach.condition.target;
        break;
      case 'drones-collected':
        met = totalDrones >= ach.condition.target;
        break;
      case 'cities-active':
        met = foundedCities >= ach.condition.target;
        break;
      case 'unlock-both-modes':
        met = bothModes;
        break;
      case 'morale-peak':
        met = peakMorale >= ach.condition.target;
        break;
      case 'interchange-count':
        met = maxInterchangeLines >= ach.condition.target;
        break;
    }
    if (met) {
      company.unlockedAchievementIds.push(ach.id);
      company.blueprints += ach.blueprintReward;
      company.totalBlueprintsEarned += ach.blueprintReward;
      events.push({ kind: 'achievement', message: `${ach.name} (+${ach.bonusFarePct}% Fare, +${ach.blueprintReward} BP)` });
      const activeCity = state.cities[state.activeCityId];
      if (activeCity && ach.condition.kind === 'total-riders') {
        pushGazette(
          activeCity,
          buildMilestoneArticle(activeCity.cityId, activeCity.gazetteEdition + 1, getCityDef(activeCity.cityId).name, ach.condition.target, nowMs)
        );
      }
    }
  }
}

function spawnDrone(cityDef: CityDef, city: CityState, company: CompanyState | null): void {
  const isGolden = Math.random() < 0.25;
  const fromLeft = Math.random() < 0.5;
  const b = cityDef.playBounds;
  const startY = b.minY + 180 + Math.random() * (b.maxY - b.minY - 360);
  const endY = b.minY + 180 + Math.random() * (b.maxY - b.minY - 360);
  const start: Vec2 = fromLeft ? { x: b.minX + 40, y: startY } : { x: b.maxX - 40, y: startY };
  const end: Vec2 = fromLeft ? { x: b.maxX - 40, y: endY } : { x: b.minX + 40, y: endY };

  const droneBonus = getMasterplanBonus(company, 'drone-radar', 0.2);
  const baseSec = Math.max(10, city.telemetry.grossCashPerSec);
  const rewardCash = Math.round(baseSec * (isGolden ? 26 : 12) * droneBonus);

  city.nextEntitySeq += 1;
  const drone: DroneState = {
    id: `${city.cityId}-drone-${city.nextEntitySeq}`,
    kind: isGolden ? 'golden' : 'standard',
    pos: { ...start },
    start,
    end,
    progress: 0,
    speed: isGolden ? 0.068 : 0.055,
    rewardCash,
    goldenBoostSec: isGolden ? 22 : 0,
  };
  city.drones.push(drone);
}

function tickCityActive(
  state: GameState,
  city: CityState,
  dt: number,
  nowMs: number,
  events: SimEvent[]
): void {
  const cityDef = getCityDef(city.cityId);
  const company = state.company;
  const companyName = company?.name ?? 'Transit Authority';
  const capMpMult = getMasterplanBonus(company, 'platform-cap', 0.18);
  const speedMpMult = getMasterplanBonus(company, 'fleet-speed', 0.12);
  const hubMpMult = getMasterplanBonus(company, 'hub-clearing', 0.16);

  if (city.goldenBoostRemainingSec > 0) city.goldenBoostRemainingSec = Math.max(0, city.goldenBoostRemainingSec - dt);
  for (const dr of city.dispatchers) {
    if (dr.activeRemainingSec > 0) dr.activeRemainingSec = Math.max(0, dr.activeRemainingSec - dt);
    if (dr.cooldownRemainingSec > 0) dr.cooldownRemainingSec = Math.max(0, dr.cooldownRemainingSec - dt);
  }

  if (city.surgeHolding) {
    if (city.surgeEnergy > 1) {
      city.surgeEnergy = Math.max(0, city.surgeEnergy - dt * 18);
      city.surgeMultiplier = Math.min(2.6, city.surgeMultiplier + dt * 2.4);
    } else {
      // Sustained trickle boost while user keeps holding instead of forcibly cancelling!
      city.surgeEnergy = Math.max(0, city.surgeEnergy - dt * 18);
      city.surgeMultiplier = Math.max(1.35, city.surgeMultiplier - dt * 1.4);
    }
  } else {
    city.surgeEnergy = Math.min(100, city.surgeEnergy + dt * 16);
    city.surgeMultiplier = Math.max(1.0, city.surgeMultiplier - dt * 1.1);
  }

  const martaActive = getDispatcherActive(city, 'fleet-surge');
  const kenjiActive = getDispatcherActive(city, 'hub-lockdown');
  const repairShieldActive = getDispatcherActive(city, 'fleet-repair-shield');
  const fareAuditActive = getDispatcherActive(city, 'fare-audit');
  const concourseCapMult = (1 + (city.concourseLevel - 1) * 0.25) * capMpMult;
  const fleetLevelMult = (1 + (city.fleetLevel - 1) * 0.24) * speedMpMult;
  const hubLevelMult = (1 + (city.hubLevel - 1) * 0.28) * hubMpMult;
  const surgeSpeedBoost = city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.65 : 1;

  // Advance 24h day/night clock (~3 min per full cycle)
  city.clockHour = ((city.clockHour ?? 7.5) + (dt / 180) * 24) % 24;
  const rush = getRushPhaseInfo(city.clockHour);

  // Civic event lifecycle
  if (city.activeCivicEvent?.status === 'active') {
    city.activeCivicEvent.remainingSec -= dt;
    if (city.activeCivicEvent.remainingSec <= 0) {
      const done = city.activeCivicEvent;
      done.status = 'completed';
      done.remainingSec = 0;
      city.cash += done.rewardCash;
      city.lifetimeCashEarned += done.rewardCash;
      if (company) {
        company.blueprints += done.rewardBlueprints;
        company.totalBlueprintsEarned += done.rewardBlueprints;
      }
      events.push({
        kind: 'civic-event',
        message: `${done.title} Complete! +$${done.rewardCash.toLocaleString()} · +${done.rewardBlueprints} BP`,
      });
      pushGazette(city, buildFlavorArticle(city.cityId, city.gazetteEdition + 1, companyName, nowMs));
      city.activeCivicEvent = null;
      city.nextCivicEventTimer = 95;
    }
  } else if (!city.activeCivicEvent) {
    city.nextCivicEventTimer = (city.nextCivicEventTimer ?? 28) - dt;
    if (city.nextCivicEventTimer <= 0 && cityDef.districts.length > 0) {
      const tpl = CIVIC_EVENT_TEMPLATES[Math.floor(Math.random() * CIVIC_EVENT_TEMPLATES.length)];
      const distDef = cityDef.districts[Math.floor(Math.random() * cityDef.districts.length)];
      const cashScale = Math.max(1, city.telemetry.grossCashPerSec / 14);
      const rewardCash = Math.round(tpl.rewardCashBase * Math.min(4.5, cashScale));
      city.activeCivicEvent = {
        id: `${tpl.id}-${Math.floor(nowMs / 1000)}`,
        title: tpl.title,
        description: tpl.description,
        districtId: distDef.id,
        districtName: distDef.name,
        demandMult: tpl.demandMult,
        fareMult: tpl.fareMult,
        durationSec: tpl.durationSec,
        remainingSec: tpl.durationSec,
        status: 'offered',
        rewardCash,
        rewardBlueprints: tpl.rewardBlueprints,
      };
      pushGazette(
        city,
        buildCivicEventArticle(
          city.cityId,
          city.gazetteEdition + 1,
          tpl.title,
          distDef.name,
          tpl.description,
          nowMs
        )
      );
      events.push({ kind: 'civic-event', message: `Gazette Charter: ${tpl.title} in ${distDef.name}` });
    }
  }

  const nonHubCount = Math.max(1, city.stations.length - 1);
  let activeCrisisCount = 0;

  for (const st of city.stations) {
    if (st.isHub) continue;
    st.capacity = Math.round((46 + st.localBoostLevel * 12) * concourseCapMult);
    const demandScale = 1 + (city.concourseLevel - 1) * 0.12;
    const distDef = cityDef.districts.find((d) => d.id === st.districtId);
    let phaseDistrictMult = rush.demandMult;
    if (rush.phase === 'morning-rush' && (distDef?.kind === 'residential' || distDef?.kind === 'campus')) {
      phaseDistrictMult = 1.42;
    } else if (rush.phase === 'evening-rush' && (distDef?.kind === 'core' || distDef?.kind === 'market')) {
      phaseDistrictMult = 1.45;
    }
    const eventDistrictMult =
      city.activeCivicEvent?.status === 'active' && city.activeCivicEvent.districtId === st.districtId
        ? city.activeCivicEvent.demandMult
        : 1.0;
    const isOrphan = !city.lines.some((l) => l.stopIds.includes(st.id));
    const arrivals =
      (st.effectiveDemandPerMin / 60) *
      demandScale *
      phaseDistrictMult *
      eventDistrictMult *
      dt *
      (isOrphan ? 0.25 : 1.0) *
      (kenjiActive ? 0.35 : 1.0);
    st.queue = Math.min(st.capacity, st.queue + arrivals);

    const fill = st.queue / Math.max(1, st.capacity);
    const wasCrisis = st.crisisActive;

    if (fill >= 0.95) {
      if (!kenjiActive) st.crisisTimer = Math.min(CRISIS_GRACE_SEC, st.crisisTimer + dt);
      if (st.crisisTimer >= CRISIS_GRACE_SEC) {
        st.crisisActive = true;
        st.alertLevel = 'crisis';
        st.finePerSec = Math.round((4.2 + Math.min(5, nonHubCount) * 1.4) * 10) / 10;
        const fine = st.finePerSec * dt;
        city.cash = Math.max(city.overdraftFloor, city.cash - fine);
        city.lifetimeFinesPaid += fine;
        activeCrisisCount += 1;
        if (!wasCrisis) {
          events.push({ kind: 'crisis-entered', message: `${st.name} entered Transit Crisis` });
          if (nowMs - city.lastCrisisHeadlineAtMs > 45000) {
            city.lastCrisisHeadlineAtMs = nowMs;
            pushGazette(
              city,
              buildCrisisArticle(city.cityId, city.gazetteEdition + 1, companyName, st.name, cityDef.name, nowMs)
            );
          }
        }
      } else {
        st.crisisActive = false;
        st.finePerSec = 0;
        st.alertLevel = 'critical';
      }
    } else if (fill >= 0.75) {
      st.crisisActive = false;
      st.finePerSec = 0;
      st.alertLevel = 'congested';
      st.crisisTimer = Math.max(0, st.crisisTimer - dt * (fill < 0.9 ? 2.0 : 0.6));
    } else {
      st.crisisActive = false;
      st.finePerSec = 0;
      st.alertLevel = 'nominal';
      st.crisisTimer = Math.max(0, st.crisisTimer - dt * 3.5);
    }
  }

  for (const line of city.lines) {
    line.congested = line.stopIds.some((id) => {
      const s = city.stations.find((st) => st.id === id);
      return Boolean(s && !s.isHub && s.crisisActive);
    });
  }

  const classMoraleDrift =
    city.lines.reduce((s, l) => s + FARE_CLASSES[l.fareClass].moraleDriftPerSec, 0) /
    Math.max(1, city.lines.length);
  if (activeCrisisCount > 0) {
    city.morale = Math.max(15, city.morale - dt * 0.65 * activeCrisisCount);
  } else {
    const anyCongested = city.stations.some((s) => !s.isHub && s.alertLevel === 'congested');
    const recovery = (anyCongested ? 0.04 : 0.24) + classMoraleDrift;
    city.morale = Math.max(15, Math.min(100, city.morale + dt * recovery));
  }

  // Dynamic Population & Tourism growth (high morale + Gateway + Tourism Promo boost; never declines offline)
  const gwLvl = city.gatewayLevel ?? 0;
  const tourismPromoMult = getMasterplanBonus(company, 'tourism-promo', 0.25);
  if (city.morale >= 55) {
    const popGrowthPerSec = (18 + gwLvl * 48) * tourismPromoMult * (city.morale / 80);
    city.population = Math.min(2_500_000, (city.population ?? 120000) + popGrowthPerSec * dt);
    const tourismTarget = Math.min(
      100,
      (24 + gwLvl * 14 + (city.morale - 50) * 0.58) * Math.min(1.28, tourismPromoMult)
    );
    const curTourism = city.tourismIndex ?? 25;
    if (curTourism < tourismTarget) {
      city.tourismIndex = Math.min(tourismTarget, curTourism + dt * 0.45 * tourismPromoMult);
    } else {
      city.tourismIndex = Math.max(tourismTarget, curTourism - dt * 0.2);
    }
  } else if (city.morale < 50) {
    city.population = Math.max(80_000, (city.population ?? 120000) - 12 * dt);
    const lowTarget = Math.max(0, 8 + gwLvl * 5);
    city.tourismIndex = Math.max(lowTarget, (city.tourismIndex ?? 25) - dt * 0.35);
  }

  if (!city.analytics) city.analytics = createEmptyAnalytics();

  // Vehicles run cleanly along each line's PARALLEL OFFSET polyline!
  for (const line of city.lines) {
    const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
    const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
    const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
    if (poly.length < 2) continue;

    const isLoopActive = Boolean(line.isLoop && line.stopIds.length >= 3);
    const stopProgresses = findStopProgresses(line, city.stations);
    const lineVehicles = city.vehicles.filter((v) => v.lineId === line.id);

    const expressMpMult = getMasterplanBonus(company, 'express-routing', 0.12);
    const transferMpMult = getMasterplanBonus(company, 'interchange-flow', 0.15);
    const hubMgr = getHubManagerPassive(city);
    const lineMgr = getLineManagerPassive(city, line.id);
    const speedUpg = 1 + (line.upgrades?.speed ?? 0) * 0.12;
    const dwellUpg = Math.max(0.35, 1 - (line.upgrades?.dwell ?? 0) * 0.1);
    const rapidBonus = isRapidMode(line.mode) ? expressMpMult : 1;

    for (const v of lineVehicles) {
      if (v.brokenDown) continue;
      const variant = getVariantById(v.variantId);
      const vStats = getVariantEffectiveStats(variant, company);
      const effCap = getLineEffectiveCapacity(line, variant.capacity, company);
      const loadRatio = v.passengers / Math.max(1, effCap);

      if (v.dwellTimer > 0) {
        v.dwellTimer = Math.max(0, v.dwellTimer - dt);
        if (v.dwellTimer <= 0 && v.pendingBoard && v.atStationId) {
          v.pendingBoard = false;
          const st = city.stations.find((s) => s.id === v.atStationId);
          if (st) {
            if (st.isHub) {
              // Outbound boarding from Central Hub queue (up to 35% of vehicle capacity)
              const maxOutbound = Math.max(1, Math.floor(effCap * 0.35));
              const freeSeats = Math.max(0, effCap - v.passengers);
              const boarded = Math.min(maxOutbound, freeSeats, Math.floor(city.hubQueue));
              if (boarded > 0) {
                city.hubQueue = Math.max(0, city.hubQueue - boarded);
                v.passengers += boarded;
                v.lastBoardedCount = boarded;
                v.lastBoardedTick = state.simTimeSec;
              }
            } else {
              const freeSeats = Math.max(0, effCap - v.passengers);
              const boarded = Math.min(freeSeats, Math.floor(st.queue));
              if (boarded > 0) {
                st.queue = Math.max(0, st.queue - boarded);
                v.passengers += boarded;
                v.lastBoardedCount = boarded;
                v.lastBoardedTick = state.simTimeSec;
              }
            }
          }
        }
        continue;
      }

      const prevProg = v.segmentProgress;
      const congestionSpeedMult = line.congested ? 0.7 : 1.0;
      const modeSpeed = getModeSpeedMult(line.mode);
      const pxPerSec =
        130 *
        modeSpeed *
        vStats.speedMult *
        speedUpg *
        rapidBonus *
        lineMgr.speedMult *
        fleetLevelMult *
        surgeSpeedBoost *
        (martaActive ? 1.8 : 1.0) *
        congestionSpeedMult;

      const deltaProg = (pxPerSec * dt) / Math.max(1, total);
      let nextProg = prevProg + deltaProg * v.direction;

      // Clear atStationId once vehicle has moved > 0.015 progress away from last station
      if (v.atStationId) {
        const lastSp = stopProgresses.find((sp) => sp.stationId === v.atStationId);
        if (!lastSp || Math.abs(prevProg - lastSp.progress) > 0.015) {
          v.atStationId = null;
        }
      }

      let hitStop: { stationId: string; progress: number } | null = null;
      for (const sp of stopProgresses) {
        if (sp.stationId === v.atStationId) continue;
        if (v.direction === 1 && prevProg < sp.progress && nextProg >= sp.progress) {
          hitStop = sp;
          break;
        }
        if (v.direction === -1 && prevProg > sp.progress && nextProg <= sp.progress) {
          hitStop = sp;
          break;
        }
      }

      if (isLoopActive) {
        if (nextProg >= 1) {
          nextProg = nextProg - 1;
          hitStop = hitStop ?? stopProgresses[0] ?? null;
        } else if (nextProg < 0) {
          nextProg = nextProg + 1;
          hitStop = hitStop ?? stopProgresses[0] ?? null;
        }
      } else {
        if (!hitStop && nextProg >= 1) {
          nextProg = 1;
          v.direction = -1;
          hitStop = stopProgresses[stopProgresses.length - 1] ?? null;
        } else if (!hitStop && nextProg <= 0) {
          nextProg = 0;
          v.direction = 1;
          hitStop = stopProgresses[0] ?? null;
        }
      }

      v.segmentProgress = hitStop ? hitStop.progress : Math.max(0, Math.min(1, nextProg));
      const sampled = samplePolyline(poly, lens, total, v.segmentProgress);
      v.pos = sampled.pos;
      v.angle = sampled.angle + (v.direction === -1 ? Math.PI : 0);
      v.segmentIndex = sampled.segmentIndex;

      if (!repairShieldActive && line.congested && loadRatio >= 0.9) {
        const wearRate = ((100 - vStats.reliability) * 0.12 + 0.55) * lineMgr.wearMult;
        v.reliability = Math.max(0, v.reliability - wearRate * dt);
        if (v.reliability <= 0) {
          v.brokenDown = true;
          v.dwellTimer = 0;
          v.pendingBoard = false;
          continue;
        }
      } else {
        v.reliability = Math.min(
          vStats.reliability,
          v.reliability + dt * (0.65 + lineMgr.autoRepairRate)
        );
      }

      if (hitStop) {
        const st = city.stations.find((s) => s.id === hitStop.stationId);
        if (st) {
          v.atStationId = st.id;
          v.pendingBoard = true;
          let dwellBase = 0.65;
          if (st.alertLevel === 'congested' || st.alertLevel === 'critical') dwellBase = 0.95;
          if (st.alertLevel === 'crisis') dwellBase = 1.4;
          if (martaActive) dwellBase *= 0.5;
          v.dwellTimer = dwellBase * dwellUpg * lineMgr.dwellMult;

          const icMult = getStationInterchangeMult(city, st.id);
          const icBoost =
            1 +
            (icMult - 1) *
              (fareAuditActive ? 2.0 : 1.0) *
              transferMpMult *
              lineMgr.transferBonusMult *
              hubMgr.cityTransferMult;
          const lineFareBoost = lineMgr.fareMult * rapidBonus;
          const avgFare = getAverageFarePerRider(city, company);
          const stopIdx = line.stopIds.indexOf(hitStop.stationId);
          const isTerminus =
            !isLoopActive && (stopIdx === 0 || stopIdx === line.stopIds.length - 1);

          // Real destination alighting on arrival so freeSeats open up along the line!
          if (st.isHub) {
            const unloaded = v.passengers;
            if (unloaded > 0) {
              v.passengers = 0;
              city.hubQueue = Math.min(city.hubCapacity * 2.5, city.hubQueue + unloaded);
              const instantBonus = Math.round(unloaded * avgFare * 0.28 * icBoost * lineFareBoost);
              if (instantBonus > 0) {
                city.cash += instantBonus;
                city.lifetimeCashEarned += instantBonus;
                city.analytics.lineEarnings[line.id] =
                  (city.analytics.lineEarnings[line.id] ?? 0) + instantBonus;
                events.push({ kind: 'fare-cleared', amount: instantBonus, pos: st.pos });
              }
            }
          } else if (v.passengers > 0) {
            let unloadFrac = 0.38;
            let earnFactor = 0.26;
            let ridersCredit = 0.4;
            let hubFeedFrac = 0.1;

            if (isTerminus) {
              unloadFrac = 1.0;
              earnFactor = 0.36;
              ridersCredit = 1.0;
              hubFeedFrac = 0.2;
            } else if (st.isInternationalGateway && gwLvl >= 1) {
              unloadFrac = 0.72;
              earnFactor = 0.46 * (1 + gwLvl * 0.12);
              ridersCredit = 0.75;
              hubFeedFrac = 0.18;
            } else if (icMult > 1.0) {
              unloadFrac = 0.55;
              earnFactor = 0.34;
              ridersCredit = 0.55;
              hubFeedFrac = 0.28;
            }

            const alighted =
              unloadFrac >= 0.99 ? v.passengers : Math.min(v.passengers, Math.ceil(v.passengers * unloadFrac));
            if (alighted > 0) {
              v.passengers = Math.max(0, v.passengers - alighted);
              const fareEarn = Math.round(alighted * avgFare * earnFactor * icBoost * lineFareBoost);
              if (fareEarn > 0) {
                city.cash += fareEarn;
                city.lifetimeCashEarned += fareEarn;
                city.lifetimeRiders += alighted * ridersCredit;
                city.analytics.lineEarnings[line.id] =
                  (city.analytics.lineEarnings[line.id] ?? 0) + fareEarn;
                if (isTerminus || st.isInternationalGateway) {
                  events.push({ kind: 'fare-cleared', amount: fareEarn, pos: st.pos });
                }
              }
              city.hubQueue = Math.min(city.hubCapacity * 2.5, city.hubQueue + alighted * hubFeedFrac);
            }
          }
        }
      }
    }
  }

  const hubMgrFinal = getHubManagerPassive(city);
  city.hubCapacity = Math.round((115 + (city.hubLevel - 1) * 35) * capMpMult * hubMgrFinal.capMult);
  city.hubQueue = Math.min(city.hubCapacity * 2.5, city.hubQueue);
  const hubRatePerSec =
    (48 / 60) *
    hubLevelMult *
    hubMgrFinal.clearMult *
    (kenjiActive ? 2.1 : 1.0) *
    (city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.55 : 1);
  const cleared = Math.min(city.hubQueue, hubRatePerSec * dt);
  if (cleared > 0) {
    city.hubQueue -= cleared;
    const earned = cleared * getAverageFarePerRider(city, company);
    city.cash += earned;
    city.lifetimeCashEarned += earned;
    city.lifetimeRiders += cleared;
  }

  const ambientRate = Math.min(city.telemetry.fleetRate, city.telemetry.hubRate) * 0.14;
  if (ambientRate > 0) {
    const ambientRiders = (ambientRate / 60) * dt;
    const ambientEarned = ambientRiders * getAverageFarePerRider(city, company);
    city.cash += ambientEarned;
    city.lifetimeCashEarned += ambientEarned;
    city.lifetimeRiders += ambientRiders;
  }

  const droneFreqMult = getMasterplanBonus(company, 'drone-radar', 0.2);
  city.droneSpawnTimer -= dt * droneFreqMult;
  if (city.droneSpawnTimer <= 0 && city.drones.length < 2) {
    spawnDrone(cityDef, city, company);
    city.droneSpawnTimer = 22 + Math.random() * 16;
  }
  for (let i = city.drones.length - 1; i >= 0; i--) {
    const dr = city.drones[i];
    dr.progress += dr.speed * dt;
    dr.pos = {
      x: dr.start.x + (dr.end.x - dr.start.x) * dr.progress,
      y: dr.start.y + (dr.end.y - dr.start.y) * dr.progress + Math.sin(dr.progress * Math.PI * 3) * 26,
    };
    if (dr.progress >= 1) city.drones.splice(i, 1);
  }

  recomputeCityTelemetry(city, company);

  // Sample rolling sparkline history every 3s
  city.analytics.sampleTimerSec += dt;
  if (city.analytics.sampleTimerSec >= 3) {
    city.analytics.sampleTimerSec = 0;
    const pushCap = (arr: number[], v: number) => {
      arr.push(Math.round(v * 10) / 10);
      if (arr.length > 40) arr.shift();
    };
    pushCap(city.analytics.netCashHistory, city.telemetry.netCashPerSec);
    pushCap(city.analytics.ridersPerMinHistory, Math.min(city.telemetry.fleetRate, city.telemetry.hubRate));
    pushCap(city.analytics.moraleHistory, city.morale);
  }
}

function tickCitySafeBackground(city: CityState, company: CompanyState | null, dt: number): void {
  if (!city.founded) return;
  const safeRatePerSec = Math.max(2, city.lastSafeBackgroundCashPerSec * 0.85);
  const earned = safeRatePerSec * dt;
  city.cash += earned;
  city.lifetimeCashEarned += earned;
  city.lifetimeRiders += earned / Math.max(8, getAverageFarePerRider(city, company));
  for (const st of city.stations) {
    if (st.isHub) continue;
    st.queue = Math.min(st.capacity * 0.55, st.queue);
    st.crisisTimer = 0;
    st.crisisActive = false;
    st.finePerSec = 0;
    st.alertLevel = 'nominal';
  }
}

export function tickSimulation(
  state: GameState,
  dtSeconds: number,
  nowMs: number = Date.now()
): SimEvent[] {
  const events: SimEvent[] = [];
  if (!state.company) return events;
  const dt = Math.max(0, Math.min(0.25, dtSeconds));
  if (dt <= 0) return events;

  state.simTimeSec += dt;
  state.lastTickAtMs = nowMs;

  for (const cityDef of CITY_LIST) {
    const city = state.cities[cityDef.id];
    if (cityDef.id === state.activeCityId) {
      tickCityActive(state, city, dt, nowMs, events);
    } else {
      tickCitySafeBackground(city, state.company, dt);
    }
  }

  checkAchievements(state, events, nowMs);
  return events;
}

export function simulateOffline(
  state: GameState,
  elapsedSeconds: number,
  nowMs: number = Date.now()
): OfflineReport | null {
  if (!state.company || elapsedSeconds < 45) return null;
  const capped = Math.min(12 * 3600, elapsedSeconds);
  const offlineMult = getMasterplanBonus(state.company, 'night-shift', 0.15);
  const report: OfflineReport = {
    elapsedSec: capped,
    cityEarnings: [],
    totalCashEarned: 0,
    totalRidersServed: 0,
  };

  for (const cityDef of CITY_LIST) {
    const city = state.cities[cityDef.id];
    if (!city.founded) continue;

    recomputeCityTelemetry(city, state.company);
    const safeCashPerSec = Math.max(2, city.lastSafeBackgroundCashPerSec * 0.8 * offlineMult);
    const cashEarned = Math.round(safeCashPerSec * capped);
    const ridersServed = Math.round(cashEarned / Math.max(8, getAverageFarePerRider(city, state.company)));

    city.cash += cashEarned;
    city.lifetimeCashEarned += cashEarned;
    city.lifetimeRiders += ridersServed;

    for (const st of city.stations) {
      st.crisisTimer = 0;
      st.crisisActive = false;
      st.finePerSec = 0;
      if (!st.isHub) {
        st.queue = Math.min(st.capacity * 0.5, st.queue);
        st.alertLevel = 'nominal';
      }
    }
    city.surgeHolding = false;
    city.surgeMultiplier = 1;
    city.surgeEnergy = 100;

    report.cityEarnings.push({
      cityId: cityDef.id,
      cityName: cityDef.name,
      cashEarned,
      ridersServed,
    });
    report.totalCashEarned += cashEarned;
    report.totalRidersServed += ridersServed;
  }

  state.lastTickAtMs = nowMs;
  state.lastSavedAtMs = nowMs;
  return report.totalCashEarned > 0 ? report : null;
}

export function placeStation(
  state: GameState,
  worldX: number,
  worldY: number,
  preferredLineId?: string,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; stationId?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const evalRes = evaluateStationPlacement(cityDef, city, worldX, worldY, preferredLineId);

  if (!evalRes.valid) return { ok: false, reason: evalRes.reason ?? 'Invalid location', events };
  const line = city.lines.find((l) => l.id === evalRes.targetLineId);
  if (!line) return { ok: false, reason: 'No active corridor', events };

  city.cash -= evalRes.cost;
  city.stationsPlacedCount += 1;

  const existingNames = new Set(city.stations.map((s) => s.name));
  const newName = generateStationName(evalRes.districtName, existingNames, line.mode);
  const capMpMult = getMasterplanBonus(state.company, 'platform-cap', 0.18);

  const st: StationState = {
    id: makeStationId(city, 'stop'),
    name: newName,
    districtId: evalRes.districtId ?? cityDef.hubDistrictId,
    districtName: evalRes.districtName,
    pos: evalRes.snappedPos,
    isHub: false,
    lineId: line.id,
    queue: 2,
    capacity: Math.round(46 * (1 + (city.concourseLevel - 1) * 0.25) * capMpMult),
    baseDemandPerMin: evalRes.baseDemandPerMin,
    effectiveDemandPerMin: evalRes.effectiveDemandPerMin,
    catchmentRadius: CATCHMENT_RADIUS,
    alertLevel: 'nominal',
    crisisTimer: 0,
    crisisActive: false,
    finePerSec: 0,
    localBoostLevel: 0,
    buildCostPaid: evalRes.cost,
    isDock: line.mode === 'ferry',
    isMetroPortal: line.mode === 'metro',
  };

  city.stations.push(st);
  line.stopIds.push(st.id); // Preserves user's existing stop order!
  recomputeStationDemands(city);
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);

  pushGazette(
    city,
    buildStationOpenedArticle(
      city.cityId,
      city.gazetteEdition + 1,
      state.company?.name ?? 'Transit Authority',
      st.name,
      st.districtName,
      nowMs
    )
  );
  events.push({ kind: 'station-placed', message: `Built ${st.name}`, pos: st.pos });
  checkAchievements(state, events, nowMs);
  return { ok: true, stationId: st.id, events };
}

export function addStationToLine(
  state: GameState,
  lineId: string,
  stationId: string,
  insertIndex?: number
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const line = city.lines.find((l) => l.id === lineId);
  const st = city.stations.find((s) => s.id === stationId);
  if (!line || !st) return { ok: false, reason: 'Line or station not found', events: [] };
  if (line.stopIds.includes(stationId)) return { ok: true, events: [] };
  if (line.mode === 'ferry' && !st.isDock) {
    return { ok: false, reason: 'Ferry lines can only serve water docks', events: [] };
  }
  if (line.mode !== 'ferry' && st.isDock) {
    return { ok: false, reason: 'Land lines cannot serve ferry docks', events: [] };
  }

  const variant = getVariantById(line.variantId);
  const nonHubStops = line.stopIds.filter((id) => !city.stations.find((s) => s.id === id)?.isHub).length;
  if (!st.isHub && nonHubStops + 1 > variant.maxStops) {
    return { ok: false, reason: `${line.code} capped at ${variant.maxStops} stops`, events: [] };
  }

  if (typeof insertIndex === 'number' && insertIndex >= 0 && insertIndex <= line.stopIds.length) {
    line.stopIds.splice(insertIndex, 0, stationId);
    line.segmentWaypoints = {};
  } else {
    // Append to the nearest end of the line so stop order stays natural
    const first = city.stations.find((s) => s.id === line.stopIds[0]);
    const last = city.stations.find((s) => s.id === line.stopIds[line.stopIds.length - 1]);
    if (first && last && dist(st.pos, first.pos) < dist(st.pos, last.pos)) {
      line.stopIds.unshift(stationId);
      const shifted: Record<number, Vec2> = {};
      for (const [k, v] of Object.entries(line.segmentWaypoints)) {
        shifted[Number(k) + 1] = v;
      }
      line.segmentWaypoints = shifted;
    } else {
      line.stopIds.push(stationId);
    }
  }

  recomputeStationDemands(city);
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: `Added ${st.name} to ${line.code}`, pos: st.pos }],
  };
}

export function removeStationFromLine(
  state: GameState,
  lineId: string,
  stationId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const line = city.lines.find((l) => l.id === lineId);
  const st = city.stations.find((s) => s.id === stationId);
  if (!line || !st) return { ok: false, reason: 'Line or station not found', events: [] };
  const idx = line.stopIds.indexOf(stationId);
  if (idx === -1) return { ok: true, events: [] };
  if (line.stopIds.length <= 2) {
    return { ok: false, reason: `Keep at least 2 stops on ${line.code}`, events: [] };
  }

  line.stopIds.splice(idx, 1);
  if (line.stopIds.length < 3) line.isLoop = false;
  line.segmentWaypoints = {};
  recomputeStationDemands(city);
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: `Removed ${st.name} from ${line.code}` }],
  };
}

export function reorderLineStop(
  state: GameState,
  lineId: string,
  fromIndex: number,
  toIndex: number
): { ok: boolean; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, events: [] };
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= line.stopIds.length ||
    toIndex >= line.stopIds.length ||
    fromIndex === toIndex
  ) {
    return { ok: false, events: [] };
  }
  const [moved] = line.stopIds.splice(fromIndex, 1);
  line.stopIds.splice(toIndex, 0, moved);
  line.segmentWaypoints = {};
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [{ kind: 'upgrade', message: `Reordered ${line.code} stops` }] };
}

export function setLineSegmentWaypoint(
  state: GameState,
  lineId: string,
  legIndex: number,
  waypoint: Vec2 | null
): { ok: boolean; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const line = city.lines.find((l) => l.id === lineId);
  if (!line || legIndex < 0 || legIndex >= line.stopIds.length - 1) return { ok: false, events: [] };
  if (!line.segmentWaypoints) line.segmentWaypoints = {};
  if (waypoint) {
    line.segmentWaypoints[legIndex] = { x: Math.round(waypoint.x), y: Math.round(waypoint.y) };
  } else {
    delete line.segmentWaypoints[legIndex];
  }
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [] };
}

export function resetLineWaypoints(state: GameState, lineId: string): SimEvent[] {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return [];
  line.segmentWaypoints = {};
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  return [{ kind: 'upgrade', message: `Reset ${line.code} to shortest roads` }];
}

export function moveStation(
  state: GameState,
  stationId: string,
  worldX: number,
  worldY: number
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const st = city.stations.find((s) => s.id === stationId);
  if (!st || st.isHub || st.isInternationalGateway) {
    return { ok: false, reason: 'Hubs and International Gateways cannot be moved', events };
  }

  const serving = getLinesServingStation(city, stationId)[0];
  const evalRes = evaluateStationPlacement(
    cityDef,
    city,
    worldX,
    worldY,
    serving?.id ?? st.lineId ?? undefined,
    stationId
  );
  if (!evalRes.valid) return { ok: false, reason: evalRes.reason ?? 'Invalid relocation spot', events };

  const prevDistrictId = st.districtId;
  const prevName = st.name;
  city.cash -= evalRes.cost;
  st.pos = evalRes.snappedPos;
  st.districtId = evalRes.districtId ?? st.districtId;
  st.districtName = evalRes.districtName;
  st.baseDemandPerMin = evalRes.baseDemandPerMin;
  if (!st.customNamed && evalRes.districtId && evalRes.districtId !== prevDistrictId) {
    const existing = new Set(city.stations.filter((s) => s.id !== st.id).map((s) => s.name));
    st.name = generateStationName(evalRes.districtName, existing, serving?.mode ?? 'bus');
  }

  recomputeStationDemands(city, cityDef);
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  const renamedNote = st.name !== prevName ? ` -> ${st.name}` : '';
  events.push({
    kind: 'station-moved',
    message: `Relocated ${prevName}${renamedNote}${evalRes.cost > 0 ? ` (-$${evalRes.cost})` : ''}`,
    pos: st.pos,
  });
  return { ok: true, events };
}

export function deleteStation(
  state: GameState,
  stationId: string
): { ok: boolean; reason?: string; refund: number; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const stIdx = city.stations.findIndex((s) => s.id === stationId);
  if (stIdx === -1) return { ok: false, reason: 'Station not found', refund: 0, events };
  const st = city.stations[stIdx];
  if (st.isHub || st.isInternationalGateway) {
    return {
      ok: false,
      reason: st.isInternationalGateway
        ? 'International Gateways cannot be demolished'
        : 'Central Hub cannot be demolished',
      refund: 0,
      events,
    };
  }

  for (const line of city.lines) {
    if (line.stopIds.includes(stationId) && line.stopIds.length <= 2) {
      return { ok: false, reason: `Keep at least 2 stops on ${line.code}`, refund: 0, events };
    }
  }

  for (const line of city.lines) {
    if (line.stopIds.includes(stationId)) {
      line.stopIds = line.stopIds.filter((id) => id !== stationId);
      if (line.stopIds.length < 3) line.isLoop = false;
      line.segmentWaypoints = {};
    }
  }

  const refund = Math.round(Math.max(80, st.buildCostPaid * 0.5));
  city.stations.splice(stIdx, 1);
  city.cash += refund;

  recomputeStationDemands(city, cityDef);
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  events.push({
    kind: 'station-deleted',
    message: `Demolished ${st.name} (+$${refund})`,
    amount: refund,
    pos: st.pos,
  });
  return { ok: true, refund, events };
}

export function reassignStationLine(
  state: GameState,
  stationId: string,
  newLineId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  return addStationToLine(state, newLineId, stationId);
}

export function createLine(
  state: GameState,
  mode: TransitMode
): { ok: boolean; reason?: string; lineId?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  if (!city.unlockedModes.includes(mode)) {
    return { ok: false, reason: `Unlock ${MODE_META[mode].label} first`, events };
  }
  if (city.cash < NEW_LINE_COST) return { ok: false, reason: `Need $${NEW_LINE_COST.toLocaleString()}`, events };

  const sameModeLines = city.lines.filter((l) => l.mode === mode);
  if (sameModeLines.length >= MAX_LINES_PER_MODE) {
    return {
      ok: false,
      reason: `Max ${MAX_LINES_PER_MODE} ${MODE_META[mode].shortLabel} corridors per city`,
      events,
    };
  }

  const meta = MODE_META[mode];
  const num = sameModeLines.length + 1;
  const code = `${meta.codePrefix}${num}`;
  const color = meta.altColors[(num - 1) % meta.altColors.length];
  const modeVariants = getVariantsForMode(mode);
  const unlockedSet = new Set(state.company?.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const defaultVariant = modeVariants.find((v) => unlockedSet.has(v.id)) ?? modeVariants[0];
  const hub = city.stations.find((s) => s.isHub)!;

  const lineId = makeLineId(city, mode, num);
  const candidatePool: Array<{ x: number; y: number; name: string }> =
    city.cityId === 'vespera-bay'
      ? [
          { x: 2480, y: 1180, name: 'East Docks Plaza' },
          { x: 1740, y: 1980, name: 'Harbor Island Quay' },
          { x: 2520, y: 360, name: 'Estuary Tech Square' },
          { x: 460, y: 860, name: 'Botanic Gate' },
          { x: 3280, y: 1160, name: 'Citadel Terrace' },
          { x: 520, y: 1580, name: 'West Market' },
        ]
      : city.cityId === 'montclair-basin'
        ? [
            { x: 2220, y: 480, name: 'Watchmaker Square' },
            { x: 2240, y: 1380, name: 'Chapel Crossing' },
            { x: 3140, y: 1390, name: 'Glacier Point' },
            { x: 760, y: 1960, name: 'Southwest Terrace' },
            { x: 2620, y: 2360, name: 'Glacier Depot' },
            { x: 3060, y: 480, name: 'North Gate Plaza' },
          ]
        : [
            { x: 2260, y: 1510, name: 'Delta Exchange' },
            { x: 2980, y: 1620, name: 'Glassworks Terrace' },
            { x: 2660, y: 620, name: 'University Cloister' },
            { x: 3260, y: 840, name: 'Arsenal Gate' },
            { x: 1220, y: 260, name: 'Belltower Plaza' },
            { x: 640, y: 2320, name: 'South Foundry' },
          ];
  const picked =
    candidatePool.find((c) => city.stations.every((s) => dist(s.pos, c) > 90)) ??
    { x: Math.min(cityDef.playBounds.maxX - 120, hub.pos.x + 360), y: Math.max(cityDef.playBounds.minY + 120, hub.pos.y - 220), name: `${code} Terminal` };

  const existingNames = new Set(city.stations.map((s) => s.name));
  const district = findDistrictAt(cityDef, picked);
  const uniqueName = existingNames.has(picked.name)
    ? generateStationName(district?.name ?? code, existingNames, mode)
    : picked.name;

  const st: StationState = {
    id: makeStationId(city, 'ln'),
    name: uniqueName,
    districtId: district?.id ?? cityDef.hubDistrictId,
    districtName: district?.name ?? 'District',
    pos: { x: picked.x, y: picked.y },
    isHub: false,
    lineId,
    queue: 4,
    capacity: Math.round(46 * (1 + (city.concourseLevel - 1) * 0.25) * getMasterplanBonus(state.company, 'platform-cap', 0.18)),
    baseDemandPerMin: Math.round((district?.demandDensity ?? 1.2) * 14 * 10) / 10,
    effectiveDemandPerMin: 14,
    catchmentRadius: CATCHMENT_RADIUS,
    alertLevel: 'nominal',
    crisisTimer: 0,
    crisisActive: false,
    finePerSec: 0,
    localBoostLevel: 0,
    buildCostPaid: 200,
    isDock: mode === 'ferry',
    isMetroPortal: mode === 'metro',
  };

  const lineStopIds: string[] = [];
  if (mode === 'ferry') {
    const existingDocks = city.stations.filter((s) => s.isDock);
    const starterDocks = cityDef.ferryStarterStops ?? [];
    if (existingDocks.length >= 2) {
      // Pick the first pair of docks (or use existing docks far apart)
      lineStopIds.push(existingDocks[0].id, existingDocks[existingDocks.length - 1].id);
    } else if (existingDocks.length === 1) {
      const altPos = starterDocks.find((d) => dist(d.pos, existingDocks[0].pos) > 90)?.pos ?? picked;
      const altDistrict = findDistrictAt(cityDef, altPos);
      st.pos = { x: altPos.x, y: altPos.y };
      st.districtId = altDistrict?.id ?? st.districtId;
      st.districtName = altDistrict?.name ?? st.districtName;
      city.stations.push(st);
      lineStopIds.push(existingDocks[0].id, st.id);
    } else if (starterDocks.length >= 2) {
      const d0 = starterDocks[0];
      const d1 = starterDocks[1];
      const dist0 = cityDef.districts.find((d) => d.id === d0.districtId);
      const dist1 = cityDef.districts.find((d) => d.id === d1.districtId);
      st.pos = { ...d0.pos };
      st.districtId = d0.districtId;
      st.districtName = dist0?.name ?? 'Waterfront';
      st.name = existingNames.has(d0.name)
        ? generateStationName(dist0?.name ?? 'Harbor', existingNames, 'ferry')
        : d0.name;
      existingNames.add(st.name);
      const st2: StationState = {
        ...st,
        id: makeStationId(city, 'dock'),
        name: existingNames.has(d1.name)
          ? generateStationName(dist1?.name ?? 'Harbor', existingNames, 'ferry')
          : d1.name,
        districtId: d1.districtId,
        districtName: dist1?.name ?? 'Waterfront',
        pos: { ...d1.pos },
      };
      city.stations.push(st, st2);
      lineStopIds.push(st.id, st2.id);
    } else {
      city.stations.push(st);
      lineStopIds.push(st.id);
    }
  } else {
    city.stations.push(st);
    lineStopIds.push(hub.id, st.id);
  }

  city.cash -= NEW_LINE_COST;
  const line: TransitLineState = {
    id: lineId,
    code,
    name: `${meta.shortLabel} Line ${code}`,
    mode,
    color,
    variantId: defaultVariant.id,
    fareClass: 'standard',
    isLoop: false,
    loadFactor: 0.25,
    stopIds: lineStopIds,
    segmentWaypoints: {},
    edgeKeys: [],
    polyline: [],
    segmentLengths: [],
    totalLength: 1,
    offsetPolyline: [],
    offsetSegmentLengths: [],
    offsetTotalLength: 1,
    congested: false,
    upgrades: createEmptyLineUpgrades(),
  };

  city.lines.push(line);
  recomputeStationDemands(city, cityDef);
  rebuildAllLines(cityDef, city);

  const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
  const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
  const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
  const sampled = samplePolyline(poly, lens, total, 0.25);
  city.vehicles.push({
    id: makeVehicleId(city),
    lineId,
    mode,
    variantId: defaultVariant.id,
    segmentIndex: sampled.segmentIndex,
    segmentProgress: 0.25,
    direction: 1,
    passengers: 4,
    dwellTimer: 0,
    pendingBoard: false,
    reliability: defaultVariant.reliability,
    brokenDown: false,
    atStationId: null,
    pos: sampled.pos,
    angle: sampled.angle,
    lastBoardedCount: 0,
    lastBoardedTick: 0,
  });

  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'line-created', message: `Opened corridor ${code}`, pos: st.pos });
  return { ok: true, lineId, events };
}

export function upgradeStage(
  state: GameState,
  stage: BottleneckStage
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const level =
    stage === 'concourse'
      ? city.concourseLevel
      : stage === 'fleet'
        ? city.fleetLevel
        : city.hubLevel;
  const cost = getUpgradeCost(stage, level);
  if (city.cash < cost) return { ok: false, reason: `Need $${cost.toLocaleString()}`, events };

  city.cash -= cost;
  city.totalUpgradesPurchased += 1;
  const capMpMult = getMasterplanBonus(state.company, 'platform-cap', 0.18);

  if (stage === 'concourse') {
    city.concourseLevel += 1;
    const capMult = (1 + (city.concourseLevel - 1) * 0.25) * capMpMult;
    for (const s of city.stations) {
      if (!s.isHub) s.capacity = Math.round((46 + s.localBoostLevel * 12) * capMult);
    }
  } else if (stage === 'fleet') {
    city.fleetLevel += 1;
  } else {
    city.hubLevel += 1;
    city.hubCapacity = Math.round((115 + (city.hubLevel - 1) * 35) * capMpMult);
    city.hubQueue = Math.max(0, city.hubQueue - 20);
  }

  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'upgrade', message: `${stage.toUpperCase()} Lv ${level + 1}` });
  return { ok: true, events };
}

export function buyVehicle(
  state: GameState,
  lineId: string,
  spawnStationId?: string
): { ok: boolean; reason?: string; vehicleId?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events };
  const existingOnLine = city.vehicles.filter((v) => v.lineId === line.id).length;
  const cap = getLineVehicleCap(line, state.company);
  if (existingOnLine >= cap) {
    return {
      ok: false,
      reason: `${line.code} fleet cap reached (${existingOnLine}/${cap}). Upgrade Depot or R&D.`,
      events,
    };
  }
  const variant = getVariantById(line.variantId);
  const vStats = getVariantEffectiveStats(variant, state.company);
  const deployCost = getVehicleDeployCost(city, line, variant);
  if (city.cash < deployCost) {
    return { ok: false, reason: `Need $${deployCost.toLocaleString()}`, events };
  }

  city.cash -= deployCost;
  const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
  const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
  const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
  let startProgress = 0.08 + Math.random() * 0.8;
  if (spawnStationId) {
    const sp = findStopProgresses(line, city.stations).find((p) => p.stationId === spawnStationId);
    if (sp) startProgress = sp.progress;
  }
  const sampled = samplePolyline(poly, lens, total, startProgress);
  const id = makeVehicleId(city);
  const dir: 1 | -1 = line.isLoop ? (existingOnLine % 2 === 0 ? 1 : -1) : startProgress > 0.7 ? -1 : 1;
  city.vehicles.push({
    id,
    lineId: line.id,
    mode: line.mode,
    variantId: variant.id,
    segmentIndex: sampled.segmentIndex,
    segmentProgress: startProgress,
    direction: dir,
    passengers: 0,
    dwellTimer: 0,
    pendingBoard: false,
    reliability: vStats.reliability,
    brokenDown: false,
    atStationId: null,
    pos: sampled.pos,
    angle: sampled.angle + (dir === -1 ? Math.PI : 0),
    lastBoardedCount: 0,
    lastBoardedTick: 0,
  });

  recomputeCityTelemetry(city, state.company);
  events.push({
    kind: 'vehicle-deployed',
    message: `+1 ${variant.name} on ${line.code} (-$${deployCost.toLocaleString()})`,
    pos: sampled.pos,
  });
  return { ok: true, vehicleId: id, events };
}

export function sellVehicle(
  state: GameState,
  lineId: string
): { ok: boolean; reason?: string; refund: number; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', refund: 0, events };
  const lineVehs = city.vehicles.filter((v) => v.lineId === lineId);
  if (lineVehs.length <= 1) return { ok: false, reason: `Keep at least 1 unit on ${line.code}`, refund: 0, events };
  const victim = lineVehs[lineVehs.length - 1];
  const variant = getVariantById(victim.variantId);
  const refund = Math.round(variant.vehicleCost * 0.5);
  city.vehicles = city.vehicles.filter((v) => v.id !== victim.id);
  city.cash += refund;
  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'vehicle-sold', message: `Retired 1 unit from ${line.code} (+$${refund})`, amount: refund, pos: victim.pos });
  return { ok: true, refund, events };
}

export function setLineVariant(
  state: GameState,
  lineId: string,
  variantId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  const variant = getVariantById(variantId);
  if (variant.mode !== line.mode) return { ok: false, reason: 'Incompatible mode', events: [] };
  const unlocked = state.company?.unlockedVariantIds ?? getStarterUnlockedVariantIds();
  if (!variant.starterUnlocked && !unlocked.includes(variant.id)) {
    return { ok: false, reason: `Research & unlock ${variant.name} first`, events: [] };
  }
  const nonHubStops = line.stopIds.filter((id) => !city.stations.find((s) => s.id === id)?.isHub).length;
  if (nonHubStops > variant.maxStops) {
    return { ok: false, reason: `${variant.name} supports max ${variant.maxStops} stops (line has ${nonHubStops})`, events: [] };
  }
  const vStats = getVariantEffectiveStats(variant, state.company);
  line.variantId = variant.id;
  for (const v of city.vehicles) {
    if (v.lineId === line.id) {
      v.variantId = variant.id;
      v.reliability = vStats.reliability;
    }
  }
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [{ kind: 'upgrade', message: `${line.code} upgraded to ${variant.name}` }] };
}

export function setLineFareClass(
  state: GameState,
  lineId: string,
  fareClass: FareClass
): { ok: boolean; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, events: [] };
  line.fareClass = fareClass;
  recomputeStationDemands(city);
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [{ kind: 'upgrade', message: `${line.code} set to ${FARE_CLASSES[fareClass].label} fares` }] };
}

export function unlockMode(
  state: GameState,
  mode: TransitMode,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  if (city.unlockedModes.includes(mode)) return { ok: false, reason: `${MODE_META[mode].label} already active`, events };
  const cost = MODE_UNLOCK_COST[mode];
  if (city.cash < cost) return { ok: false, reason: `Need $${cost.toLocaleString()}`, events };

  city.cash -= cost;
  city.unlockedModes.push(mode);

  const meta = MODE_META[mode];
  const modeVariants = getVariantsForMode(mode);
  const unlockedSet = new Set(state.company?.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const defaultVariant = modeVariants.find((v) => unlockedSet.has(v.id)) ?? modeVariants[0];
  const hub = city.stations.find((s) => s.isHub)!;
  const lineId = makeLineId(city, mode, 1);
  const line: TransitLineState = {
    id: lineId,
    code: meta.lineCode,
    name: meta.lineName,
    mode,
    color: meta.color,
    variantId: defaultVariant.id,
    fareClass: 'standard',
    isLoop: false,
    loadFactor: 0.3,
    stopIds: [],
    segmentWaypoints: {},
    edgeKeys: [],
    polyline: [],
    segmentLengths: [],
    totalLength: 1,
    offsetPolyline: [],
    offsetSegmentLengths: [],
    offsetTotalLength: 1,
    congested: false,
    upgrades: createEmptyLineUpgrades(),
  };

  const capMpMult = getMasterplanBonus(state.company, 'platform-cap', 0.18);
  const existingNames = new Set(city.stations.map((s) => s.name));

  if (mode === 'ferry') {
    for (const dock of cityDef.ferryStarterStops) {
      const district = cityDef.districts.find((d) => d.id === dock.districtId);
      const uniqueName = existingNames.has(dock.name)
        ? generateStationName(district?.name ?? 'Harbor', existingNames, 'ferry')
        : dock.name;
      existingNames.add(uniqueName);
      const st: StationState = {
        id: makeStationId(city, 'dock'),
        name: uniqueName,
        districtId: dock.districtId,
        districtName: district?.name ?? 'Waterfront',
        pos: { ...dock.pos },
        isHub: false,
        lineId,
        queue: 5,
        capacity: Math.round(54 * (1 + (city.concourseLevel - 1) * 0.25) * capMpMult),
        baseDemandPerMin: Math.round((district?.demandDensity ?? 1.25) * 15 * 10) / 10,
        effectiveDemandPerMin: 15,
        catchmentRadius: CATCHMENT_RADIUS,
        alertLevel: 'nominal',
        crisisTimer: 0,
        crisisActive: false,
        finePerSec: 0,
        localBoostLevel: 0,
        buildCostPaid: 280,
        isDock: true,
      };
      city.stations.push(st);
      line.stopIds.push(st.id);
    }
  } else if (mode === 'cable' && cityDef.cableStarterStops) {
    for (const stop of cityDef.cableStarterStops) {
      const district = cityDef.districts.find((d) => d.id === stop.districtId);
      const uniqueName = existingNames.has(stop.name)
        ? generateStationName(district?.name ?? 'Ridge', existingNames, 'cable')
        : stop.name;
      existingNames.add(uniqueName);
      const st: StationState = {
        id: makeStationId(city, 'cable'),
        name: uniqueName,
        districtId: stop.districtId,
        districtName: district?.name ?? 'Alpine Ridge',
        pos: { ...stop.pos },
        isHub: false,
        lineId,
        queue: 5,
        capacity: Math.round(56 * (1 + (city.concourseLevel - 1) * 0.25) * capMpMult),
        baseDemandPerMin: Math.round((district?.demandDensity ?? 1.22) * 15 * 10) / 10,
        effectiveDemandPerMin: 15,
        catchmentRadius: CATCHMENT_RADIUS,
        alertLevel: 'nominal',
        crisisTimer: 0,
        crisisActive: false,
        finePerSec: 0,
        localBoostLevel: 0,
        buildCostPaid: 320,
      };
      city.stations.push(st);
      line.stopIds.push(st.id);
    }
  } else if (mode === 'metro' || mode === 'elevated') {
    const ms = mode === 'elevated' ? cityDef.elevatedStarterStop : cityDef.metroStarterStop;
    const district = cityDef.districts.find((d) => d.id === ms.districtId);
    const uniqueName = existingNames.has(ms.name)
      ? generateStationName(district?.name ?? 'Central', existingNames, mode)
      : ms.name;
    const st: StationState = {
      id: makeStationId(city, mode),
      name: uniqueName,
      districtId: ms.districtId,
      districtName: district?.name ?? 'Central',
      pos: { ...ms.pos },
      isHub: false,
      lineId,
      queue: 6,
      capacity: Math.round(
        (mode === 'elevated' ? 112 : 76) * (1 + (city.concourseLevel - 1) * 0.25) * capMpMult
      ),
      baseDemandPerMin: Math.round(
        (district?.demandDensity ?? 1.45) * (mode === 'elevated' ? 23 : 18) * 10
      ) / 10,
      effectiveDemandPerMin: mode === 'elevated' ? 23 : 18,
      catchmentRadius: CATCHMENT_RADIUS,
      alertLevel: 'nominal',
      crisisTimer: 0,
      crisisActive: false,
      finePerSec: 0,
      localBoostLevel: 0,
      buildCostPaid: mode === 'elevated' ? 620 : 420,
      isMetroPortal: mode === 'metro',
    };
    city.stations.push(st);
    line.stopIds = [hub.id, st.id];
  } else {
    // Tram shares Hub & starter corridor across a bridge so parallel side-by-side lanes shine immediately!
    const crossBridgeCandidate =
      city.cityId === 'vespera-bay'
        ? { x: 2480, y: 1180, name: 'East Docks Quay' }
        : city.cityId === 'montclair-basin'
          ? { x: 2220, y: 480, name: 'Watchmaker Promenade' }
          : { x: 2260, y: 1510, name: 'Delta Exchange' };
    const district = findDistrictAt(cityDef, crossBridgeCandidate);
    const uniqueName = existingNames.has(crossBridgeCandidate.name)
      ? generateStationName(district?.name ?? 'Exchange', existingNames, mode)
      : crossBridgeCandidate.name;
    const newStop: StationState = {
      id: makeStationId(city, 'mode'),
      name: uniqueName,
      districtId: district?.id ?? cityDef.hubDistrictId,
      districtName: district?.name ?? 'Cross-River District',
      pos: { x: crossBridgeCandidate.x, y: crossBridgeCandidate.y },
      isHub: false,
      lineId,
      queue: 4,
      capacity: Math.round(52 * (1 + (city.concourseLevel - 1) * 0.25) * capMpMult),
      baseDemandPerMin: Math.round((district?.demandDensity ?? 1.3) * 15 * 10) / 10,
      effectiveDemandPerMin: 15,
      catchmentRadius: CATCHMENT_RADIUS,
      alertLevel: 'nominal',
      crisisTimer: 0,
      crisisActive: false,
      finePerSec: 0,
      localBoostLevel: 0,
      buildCostPaid: 260,
    };
    city.stations.push(newStop);
    const sharedStop = city.stations.find(
      (s) => !s.isHub && !s.isInternationalGateway && !s.isDock && s.id !== newStop.id
    );
    line.stopIds = sharedStop ? [sharedStop.id, hub.id, newStop.id] : [hub.id, newStop.id];
  }

  city.lines.push(line);
  recomputeStationDemands(city, cityDef);
  rebuildAllLines(cityDef, city);

  const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
  const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
  const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
  const sampled = samplePolyline(poly, lens, total, 0.22);
  city.vehicles.push({
    id: makeVehicleId(city),
    lineId,
    mode,
    variantId: defaultVariant.id,
    segmentIndex: sampled.segmentIndex,
    segmentProgress: 0.22,
    direction: 1,
    passengers: 6,
    dwellTimer: 0,
    pendingBoard: false,
    reliability: defaultVariant.reliability,
    brokenDown: false,
    atStationId: null,
    pos: sampled.pos,
    angle: sampled.angle,
    lastBoardedCount: 0,
    lastBoardedTick: 0,
  });

  recomputeCityTelemetry(city, state.company);
  pushGazette(
    city,
    buildModeUnlockedArticle(city.cityId, city.gazetteEdition + 1, state.company?.name ?? 'Transit Authority', cityDef.name, meta.label, nowMs)
  );
  events.push({ kind: 'mode-unlocked', message: `${meta.label} Corridor Live`, pos: sampled.pos });
  checkAchievements(state, events, nowMs);
  return { ok: true, events };
}

export function unlockSecondMode(state: GameState, nowMs: number = Date.now()) {
  const city = state.cities[state.activeCityId];
  const next = !city.unlockedModes.includes('tram') ? 'tram' : !city.unlockedModes.includes('bus') ? 'bus' : 'ferry';
  return unlockMode(state, next, nowMs);
}

export function claimContract(state: GameState, contractId: string): { ok: boolean; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const company = state.company;
  const idx = city.contracts.findIndex((c) => c.id === contractId);
  if (idx === -1 || !company) return { ok: false, events: [] };
  const ct = city.contracts[idx];
  if (!ct.completed || ct.claimed) return { ok: false, events: [] };

  city.cash += ct.rewardCash;
  city.lifetimeCashEarned += ct.rewardCash;
  city.contractsCompletedCount += 1;
  company.blueprints += ct.rewardBlueprints;
  company.totalBlueprintsEarned += ct.rewardBlueprints;

  const otherKinds = new Set<ContractState['kind']>(
    city.contracts.filter((_, i) => i !== idx).map((c) => c.kind)
  );
  city.contracts.splice(idx, 1, spawnNextContract(city, otherKinds));
  recomputeCityTelemetry(city, company);
  return {
    ok: true,
    events: [{ kind: 'contract-claimed', message: `Contract +$${ct.rewardCash.toLocaleString()} · +${ct.rewardBlueprints} BP`, amount: ct.rewardCash }],
  };
}

export function claimAllContracts(state: GameState): { ok: boolean; count: number; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const company = state.company;
  if (!company) return { ok: false, count: 0, events: [] };
  const readyIds = city.contracts.filter((c) => c.completed && !c.claimed).map((c) => c.id);
  let totalCash = 0;
  let totalBp = 0;
  let count = 0;
  for (const id of readyIds) {
    const res = claimContract(state, id);
    if (res.ok) {
      count += 1;
      for (const ev of res.events) {
        if (ev.amount) totalCash += ev.amount;
        const m = ev.message?.match(/\+(\d+)\s*BP/);
        if (m) totalBp += Number(m[1]);
      }
    }
  }
  if (count === 0) return { ok: false, count: 0, events: [] };
  return {
    ok: true,
    count,
    events: [
      {
        kind: 'contract-claimed',
        message: `Claimed ${count} charters · +$${totalCash.toLocaleString()} · +${totalBp} BP`,
        amount: totalCash,
      },
    ],
  };
}

export function connectStationToNearestLine(
  state: GameState,
  stationId: string
): { ok: boolean; reason?: string; lineCode?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const st = city.stations.find((s) => s.id === stationId);
  if (!st) return { ok: false, reason: 'Station not found', events: [] };
  const eligible = city.lines.filter((l) => {
    if (l.stopIds.includes(stationId)) return false;
    if (st.isDock && l.mode !== 'ferry') return false;
    if (!st.isDock && l.mode === 'ferry') return false;
    const variant = getVariantById(l.variantId);
    const nonHubCount = l.stopIds.filter((id) => !city.stations.find((s) => s.id === id)?.isHub).length;
    return nonHubCount < variant.maxStops;
  });
  if (eligible.length === 0) {
    return { ok: false, reason: 'No eligible line with open stop capacity', events: [] };
  }
  let bestLine = eligible[0];
  let bestDist = Infinity;
  for (const ln of eligible) {
    for (const id of ln.stopIds) {
      const other = city.stations.find((s) => s.id === id);
      if (!other) continue;
      const d = dist(st.pos, other.pos);
      if (d < bestDist) {
        bestDist = d;
        bestLine = ln;
      }
    }
  }
  const res = addStationToLine(state, bestLine.id, stationId);
  return { ...res, lineCode: bestLine.code };
}

export function buyMasterplanUpgrade(
  state: GameState,
  upgradeId: MasterplanUpgradeId
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const company = state.company;
  if (!company) return { ok: false, reason: 'No company', events: [] };
  const def = MASTERPLAN_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, reason: 'Upgrade not found', events: [] };
  const rank = company.masterplanRanks[upgradeId] ?? 0;
  if (rank >= def.maxRank) return { ok: false, reason: 'Max rank reached', events: [] };
  const missingPrereq = def.prereqIds.find((pid) => (company.masterplanRanks[pid] ?? 0) < 1);
  if (missingPrereq) {
    const preName = MASTERPLAN_UPGRADES.find((u) => u.id === missingPrereq)?.name ?? missingPrereq;
    return { ok: false, reason: `Research ${preName} first`, events: [] };
  }
  const cost = getMasterplanCost(def, rank);
  if (company.blueprints < cost) return { ok: false, reason: `Need ${cost} Blueprints`, events: [] };

  company.blueprints -= cost;
  company.masterplanRanks[upgradeId] = rank + 1;
  for (const c of Object.values(state.cities)) {
    recomputeStationDemands(c);
    recomputeCityTelemetry(c, company);
  }
  return { ok: true, events: [{ kind: 'masterplan', message: `${def.name} Rank ${rank + 1}` }] };
}

export function triggerDispatcher(
  state: GameState,
  dispatcherId: DispatcherDef['id']
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const def = DISPATCHERS.find((d) => d.id === dispatcherId);
  const rt = city.dispatchers.find((d) => d.id === dispatcherId);
  if (!def || !rt) return { ok: false, reason: 'Dispatcher unavailable', events: [] };
  if (rt.activeRemainingSec > 0) return { ok: false, reason: 'Already active', events: [] };
  if (rt.cooldownRemainingSec > 0) return { ok: false, reason: `Cooling down (${Math.ceil(rt.cooldownRemainingSec)}s)`, events: [] };

  rt.activeRemainingSec = def.durationSec;
  rt.cooldownRemainingSec = def.cooldownSec;
  if (def.effectKind === 'hub-lockdown') {
    for (const s of city.stations) {
      if (!s.isHub) {
        s.crisisTimer = Math.max(0, s.crisisTimer - 6);
        s.crisisActive = false;
        s.finePerSec = 0;
        if (s.alertLevel === 'crisis') s.alertLevel = 'critical';
      }
    }
  } else if (def.effectKind === 'fleet-repair-shield') {
    for (const v of city.vehicles) {
      v.brokenDown = false;
      v.reliability = getVariantById(v.variantId).reliability;
    }
  }
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [{ kind: 'dispatcher', message: `${def.name} deployed` }] };
}

export function setSurgeHolding(state: GameState, holding: boolean): SimEvent[] {
  const city = state.cities[state.activeCityId];
  const wasHolding = city.surgeHolding;
  city.surgeHolding = holding;
  if (holding && !wasHolding) {
    return [{ kind: 'surge-start' }];
  }
  return [];
}

export function collectDrone(
  state: GameState,
  droneId: string,
  nowMs: number = Date.now()
): { ok: boolean; rewardCash: number; kind?: 'standard' | 'golden'; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const idx = city.drones.findIndex((d) => d.id === droneId);
  if (idx === -1) return { ok: false, rewardCash: 0, events };
  const [drone] = city.drones.splice(idx, 1);

  city.cash += drone.rewardCash;
  city.lifetimeCashEarned += drone.rewardCash;
  city.dronesCollected += 1;
  if (drone.kind === 'golden') {
    city.goldenBoostRemainingSec = Math.max(city.goldenBoostRemainingSec, drone.goldenBoostSec);
  }
  // Always publish Golden Drones; rate-limit routine courier drops to prevent Gazette spam!
  const lastDroneSec = city.lastDroneGazetteAtSec ?? -999;
  if (drone.kind === 'golden' || state.simTimeSec - lastDroneSec >= 60) {
    city.lastDroneGazetteAtSec = state.simTimeSec;
    pushGazette(
      city,
      buildDroneArticle(
        city.cityId,
        city.gazetteEdition + 1,
        state.company?.name ?? 'Transit Authority',
        drone.kind,
        drone.rewardCash,
        nowMs
      )
    );
  }
  recomputeCityTelemetry(city, state.company);
  events.push({
    kind: drone.kind === 'golden' ? 'golden-drone' : 'drone-collected',
    amount: drone.rewardCash,
    pos: drone.pos,
    message: `+$${drone.rewardCash.toLocaleString()}`,
  });
  checkAchievements(state, events, nowMs);
  return { ok: true, rewardCash: drone.rewardCash, kind: drone.kind, events };
}

export function repairVehicle(
  state: GameState,
  vehicleId: string
): { ok: boolean; reason?: string; cost: number; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const veh = city.vehicles.find((v) => v.id === vehicleId);
  if (!veh) return { ok: false, reason: 'Vehicle not found', cost: 0, events: [] };
  const cost = getRepairCost(city, veh.variantId);
  if (city.cash > 0 && city.cash < cost) return { ok: false, reason: `Need $${cost}`, cost, events: [] };
  const variant = getVariantById(veh.variantId);
  city.cash -= cost;
  veh.brokenDown = false;
  veh.reliability = variant.reliability;
  recomputeCityTelemetry(city, state.company);
  return { ok: true, cost, events: [{ kind: 'repair', message: cost === 0 ? 'Emergency Tow Complete ($0)' : `Vehicle Repaired (-$${cost})` }] };
}

export function repairAllVehicles(state: GameState): { repaired: number; cost: number; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const broken = city.vehicles.filter((v) => v.brokenDown);
  let repaired = 0;
  let totalCost = 0;
  const events: SimEvent[] = [];
  for (const v of broken) {
    const res = repairVehicle(state, v.id);
    if (res.ok) {
      repaired += 1;
      totalCost += res.cost;
      events.push(...res.events);
    }
  }
  return { repaired, cost: totalCost, events };
}

export function emergencyRelief(state: GameState, stationId: string): SimEvent[] {
  const city = state.cities[state.activeCityId];
  const st = city.stations.find((s) => s.id === stationId);
  if (!st || st.isHub) return [];
  st.queue = Math.max(0, st.queue - Math.round(st.capacity * 0.45));
  st.crisisTimer = 0;
  st.crisisActive = false;
  st.finePerSec = 0;
  st.alertLevel = st.queue / st.capacity >= 0.75 ? 'congested' : 'nominal';
  recomputeCityTelemetry(city, state.company);
  return [{ kind: 'dispatcher', message: `Emergency shuttle cleared ${st.name}` }];
}

export function boostStationPlatform(
  state: GameState,
  stationId: string
): { ok: boolean; reason?: string; cost: number; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const st = city.stations.find((s) => s.id === stationId);
  if (!st || st.isHub) return { ok: false, reason: 'Invalid station', cost: 0, events: [] };
  const cost = Math.round(145 * Math.pow(1.65, st.localBoostLevel));
  if (city.cash < cost) return { ok: false, reason: `Need $${cost}`, cost, events: [] };
  city.cash -= cost;
  st.localBoostLevel += 1;
  st.capacity = Math.round((46 + st.localBoostLevel * 12) * (1 + (city.concourseLevel - 1) * 0.25) * getMasterplanBonus(state.company, 'platform-cap', 0.18));
  st.queue = Math.max(0, st.queue - 6);
  recomputeCityTelemetry(city, state.company);
  return { ok: true, cost, events: [{ kind: 'upgrade', message: `${st.name} platform expanded` }] };
}

export function switchCity(
  state: GameState,
  targetCityId: CityId,
  nowMs: number = Date.now()
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.activeCityId === targetCityId) return events;
  if (!isCitySwitchingUnlocked(state)) {
    events.push({
      kind: 'error',
      message: 'Commission an International Gateway (Lv 1) to unlock inter-city travel.',
    });
    return events;
  }

  state.cities[state.activeCityId].surgeHolding = false;
  state.cities[state.activeCityId].surgeMultiplier = 1;

  state.activeCityId = targetCityId;
  const target = state.cities[targetCityId];
  if (!target.founded) {
    target.founded = true;
    const def = getCityDef(targetCityId);
    pushGazette(
      target,
      buildFoundingArticle(targetCityId, def.name, state.company?.name ?? 'Transit Authority', MODE_META[target.unlockedModes[0]].label, getVariantById(target.lines[0].variantId).name, nowMs)
    );
  }
  ensureContracts(target);
  rebuildAllLines(getCityDef(targetCityId), target);
  recomputeCityTelemetry(target, state.company);
  events.push({ kind: 'city-switched', message: getCityDef(targetCityId).name });
  checkAchievements(state, events, nowMs);
  return events;
}

export function sendCityTransfer(
  state: GameState,
  fromCityId: CityId,
  toCityId: CityId,
  amount: number
): { ok: boolean; reason?: string; sent: number; events: SimEvent[] } {
  if (fromCityId === toCityId) {
    return { ok: false, reason: 'Select another city', sent: 0, events: [] };
  }
  const from = state.cities[fromCityId];
  const to = state.cities[toCityId];
  const limit = Math.max(
    getCityTransferLimit(from, state.company),
    getCityTransferLimit(to, state.company)
  );
  if (limit <= 0) {
    return {
      ok: false,
      reason: 'Upgrade an International Gateway to Lv 1 to wire funds between cities.',
      sent: 0,
      events: [],
    };
  }
  const remaining = Math.max(0, limit - (from.transfersSentTotal ?? 0));
  if (remaining <= 0) {
    return {
      ok: false,
      reason: `Transfer limit reached ($${limit.toLocaleString()}). Upgrade Gateway or Inter-City Clearing.`,
      sent: 0,
      events: [],
    };
  }
  const cleanAmt = Math.round(Math.min(amount, remaining));
  if (cleanAmt <= 0) return { ok: false, reason: 'Enter a positive amount', sent: 0, events: [] };
  if (from.cash < cleanAmt) {
    return {
      ok: false,
      reason: `Source city needs $${cleanAmt.toLocaleString()} available`,
      sent: 0,
      events: [],
    };
  }
  from.cash -= cleanAmt;
  from.transfersSentTotal = (from.transfersSentTotal ?? 0) + cleanAmt;
  to.cash += cleanAmt;
  if (state.company) state.company.corporateGrantSentCount += 1;
  recomputeCityTelemetry(from, state.company);
  recomputeCityTelemetry(to, state.company);
  return {
    ok: true,
    sent: cleanAmt,
    events: [
      {
        kind: 'transfer-sent',
        amount: cleanAmt,
        message: `Wired $${cleanAmt.toLocaleString()} to ${getCityDef(toCityId).name}`,
      },
    ],
  };
}

export function sendSeedGrant(
  state: GameState,
  fromCityId: CityId,
  toCityId: CityId
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const from = state.cities[fromCityId];
  const to = state.cities[toCityId];
  const limit = Math.max(
    getCityTransferLimit(from, state.company),
    getCityTransferLimit(to, state.company)
  );
  if (limit > 0) {
    const res = sendCityTransfer(state, fromCityId, toCityId, CORPORATE_SEED_GRANT_AMOUNT);
    return { ok: res.ok, reason: res.reason, events: res.events };
  }
  if (fromCityId === toCityId) return { ok: false, reason: 'Select another city', events: [] };
  if (to.seedGrantReceived) return { ok: false, reason: 'Seed grant already used for this city', events: [] };
  if (from.cash < CORPORATE_SEED_GRANT_MIN_BALANCE) {
    return { ok: false, reason: `Source city needs $${CORPORATE_SEED_GRANT_MIN_BALANCE.toLocaleString()}+ surplus`, events: [] };
  }
  from.cash -= CORPORATE_SEED_GRANT_AMOUNT;
  to.cash += CORPORATE_SEED_GRANT_AMOUNT;
  to.seedGrantReceived = true;
  if (state.company) state.company.corporateGrantSentCount += 1;
  return { ok: true, events: [{ kind: 'upgrade', message: `Wired $${CORPORATE_SEED_GRANT_AMOUNT.toLocaleString()} Seed Grant` }] };
}

export function unlockVariant(
  state: GameState,
  variantId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const company = state.company;
  const city = state.cities[state.activeCityId];
  if (!company) return { ok: false, reason: 'No company', events: [] };
  const variant = getVariantById(variantId);
  if (variant.id !== variantId) return { ok: false, reason: 'Model not found', events: [] };
  if (!Array.isArray(company.unlockedVariantIds)) {
    company.unlockedVariantIds = getStarterUnlockedVariantIds();
  }
  if (variant.starterUnlocked || company.unlockedVariantIds.includes(variant.id)) {
    return { ok: false, reason: `${variant.name} already unlocked`, events: [] };
  }
  if (company.blueprints < variant.unlockBlueprints) {
    return { ok: false, reason: `Need ${variant.unlockBlueprints} Blueprints`, events: [] };
  }
  if (city.cash < variant.unlockCash) {
    return { ok: false, reason: `Need $${variant.unlockCash.toLocaleString()} cash`, events: [] };
  }
  company.blueprints -= variant.unlockBlueprints;
  city.cash -= variant.unlockCash;
  company.unlockedVariantIds.push(variant.id);
  recomputeCityTelemetry(city, company);
  return {
    ok: true,
    events: [{ kind: 'variant-unlocked', message: `Unlocked ${variant.name}` }],
  };
}

export function upgradeVariant(
  state: GameState,
  variantId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const company = state.company;
  const city = state.cities[state.activeCityId];
  if (!company) return { ok: false, reason: 'No company', events: [] };
  const variant = getVariantById(variantId);
  if (variant.id !== variantId) return { ok: false, reason: 'Model not found', events: [] };
  const unlocked = company.unlockedVariantIds ?? getStarterUnlockedVariantIds();
  if (!variant.starterUnlocked && !unlocked.includes(variant.id)) {
    return { ok: false, reason: `Unlock ${variant.name} first`, events: [] };
  }
  if (!company.variantRanks) company.variantRanks = {};
  const rank = company.variantRanks[variant.id] ?? 0;
  if (rank >= MAX_VARIANT_RANK) {
    return { ok: false, reason: `${variant.name} at max rank`, events: [] };
  }
  const cost = getVariantUpgradeCost(variant, rank);
  if (city.cash < cost) {
    return { ok: false, reason: `Need $${cost.toLocaleString()}`, events: [] };
  }
  city.cash -= cost;
  company.variantRanks[variant.id] = rank + 1;
  city.totalUpgradesPurchased += 1;
  for (const c of Object.values(state.cities)) {
    recomputeCityTelemetry(c, company);
  }
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI'][rank + 1] ?? `${rank + 1}`;
  return {
    ok: true,
    events: [{ kind: 'variant-upgraded', message: `${variant.name} upgraded to Mk ${roman}` }],
  };
}

export function upgradeInternationalGateway(
  state: GameState,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const currentLvl = city.gatewayLevel ?? 0;
  if (currentLvl >= GATEWAY_MAX_LEVEL) {
    return { ok: false, reason: `${cityDef.gateway.name} is at max level`, events: [] };
  }
  const cost = GATEWAY_UPGRADE_COSTS[currentLvl] ?? 150000;
  if (city.cash < cost) {
    return { ok: false, reason: `Need $${cost.toLocaleString()}`, events: [] };
  }
  city.cash -= cost;
  city.gatewayLevel = currentLvl + 1;
  city.tourismIndex = Math.min(100, (city.tourismIndex ?? 25) + 8);
  city.population = (city.population ?? 120000) + 15000;
  city.totalUpgradesPurchased += 1;
  const gwStation = city.stations.find((s) => s.isInternationalGateway);
  if (gwStation) {
    gwStation.capacity = Math.round(92 + city.gatewayLevel * 28);
  }
  recomputeStationDemands(city, cityDef);
  recomputeCityTelemetry(city, state.company);
  pushGazette(
    city,
    buildModeUnlockedArticle(
      city.cityId,
      city.gazetteEdition + 1,
      state.company?.name ?? 'Transit Authority',
      cityDef.name,
      `${cityDef.gateway.name} Lv ${city.gatewayLevel}`,
      nowMs
    )
  );
  const msg =
    city.gatewayLevel === 1
      ? `${cityDef.gateway.name} Commissioned! Inter-city travel unlocked.`
      : `${cityDef.gateway.name} upgraded to Lv ${city.gatewayLevel}`;
  return {
    ok: true,
    events: [{ kind: 'gateway-upgraded', message: msg, pos: gwStation?.pos }],
  };
}

export function getNextStationCost(city: CityState): number {
  return getStationPlacementCost(city);
}

export function formatMoney(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 100_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

export function formatRate(value: number): string {
  const sign = value < 0 ? '-' : value > 0 ? '+' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}K/s`;
  return `${sign}$${abs.toFixed(abs < 10 ? 1 : 0)}/s`;
}

export function toggleLineLoop(
  state: GameState,
  lineId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  if (!line.isLoop && line.stopIds.length < 3) {
    return { ok: false, reason: 'Add at least 3 stops to form a Loop', events: [] };
  }
  line.isLoop = !line.isLoop;
  if (!line.isLoop) delete line.segmentWaypoints[line.stopIds.length - 1];
  rebuildAllLines(cityDef, city);
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: `${line.code} set to ${line.isLoop ? 'Circle Loop' : 'Out-and-Back'}` }],
  };
}

export function renameStation(
  state: GameState,
  stationId: string,
  newName: string
): { ok: boolean; events: SimEvent[] } {
  const clean = newName.trim().slice(0, 28);
  if (!clean) return { ok: false, events: [] };
  const city = state.cities[state.activeCityId];
  const st = city.stations.find((s) => s.id === stationId);
  if (!st) return { ok: false, events: [] };
  st.name = clean;
  st.customNamed = true;
  return { ok: true, events: [{ kind: 'upgrade', message: `Renamed to ${clean}` }] };
}

export function upgradeLine(
  state: GameState,
  lineId: string,
  kind: 'speed' | 'capacity' | 'dwell' | 'depot'
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  if (!line.upgrades) line.upgrades = createEmptyLineUpgrades();
  if (typeof line.upgrades.depot !== 'number') line.upgrades.depot = 0;
  const maxLvl = kind === 'depot' ? MAX_LINE_DEPOT_LEVEL : 10;
  if (line.upgrades[kind] >= maxLvl) {
    return { ok: false, reason: `${line.code} ${kind} already maxed`, events: [] };
  }
  const cost = getLineUpgradeCost(line, kind);
  if (city.cash < cost) {
    return { ok: false, reason: `Need $${cost.toLocaleString()}`, events: [] };
  }
  city.cash -= cost;
  line.upgrades[kind] += 1;
  city.totalUpgradesPurchased += 1;
  recomputeCityTelemetry(city, state.company);
  const label =
    kind === 'speed'
      ? 'Signal Priority'
      : kind === 'capacity'
        ? 'Cabin Retrofit'
        : kind === 'depot'
          ? 'Line Depot Slot'
          : 'Express Boarding';
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: `${line.code} ${label} L${line.upgrades[kind]}` }],
  };
}

export function assignDispatcher(
  state: GameState,
  dispatcherId: DispatcherDef['id'],
  targetId: string | null
): { ok: boolean; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const rt = city.dispatchers.find((d) => d.id === dispatcherId);
  const def = DISPATCHERS.find((d) => d.id === dispatcherId);
  if (!rt || !def) return { ok: false, events: [] };
  if (targetId) {
    for (const other of city.dispatchers) {
      if (other.id !== dispatcherId && other.assignedTargetId === targetId) {
        other.assignedTargetId = null;
      }
    }
  }
  rt.assignedTargetId = targetId;
  recomputeCityTelemetry(city, state.company);
  const targetLabel =
    targetId === null
      ? 'Unassigned'
      : targetId === 'hub'
        ? 'Central Hub'
        : city.lines.find((l) => l.id === targetId)?.code ?? 'Line';
  return {
    ok: true,
    events: [
      {
        kind: 'dispatcher',
        message:
          targetId === null
            ? `${def.name} recalled from duty`
            : `${def.name} assigned to ${targetLabel}`,
      },
    ],
  };
}

export function renameLine(
  state: GameState,
  lineId: string,
  newName: string
): { ok: boolean; events: SimEvent[] } {
  const clean = newName.trim().slice(0, 30);
  if (!clean) return { ok: false, events: [] };
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, events: [] };
  line.name = clean;
  return { ok: true, events: [{ kind: 'upgrade', message: `${line.code} renamed to ${clean}` }] };
}

export function setLineColor(
  state: GameState,
  lineId: string,
  colorHex: string
): { ok: boolean; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line || !/^#[0-9a-fA-F]{6}$/.test(colorHex)) return { ok: false, events: [] };
  line.color = colorHex;
  return { ok: true, events: [{ kind: 'upgrade', message: `${line.code} color updated` }] };
}

export function respondToCivicEvent(
  state: GameState,
  accept: boolean
): { ok: boolean; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const ev = city.activeCivicEvent;
  if (!ev || ev.status !== 'offered') return { ok: false, events: [] };
  if (accept) {
    ev.status = 'active';
    ev.remainingSec = ev.durationSec;
    recomputeCityTelemetry(city, state.company);
    return {
      ok: true,
      events: [{ kind: 'civic-event', message: `Charter Accepted: ${ev.title} (${ev.durationSec}s)` }],
    };
  }
  city.activeCivicEvent = null;
  city.nextCivicEventTimer = 75;
  return { ok: true, events: [{ kind: 'upgrade', message: 'Civic charter declined' }] };
}

export function triggerCharterPrestige(
  state: GameState,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; blueprintsAwarded: number; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const company = state.company;
  if (!company) return { ok: false, reason: 'No company', blueprintsAwarded: 0, events: [] };
  if (!canPrestigeCity(city)) {
    return { ok: false, reason: 'Reach 1,500 riders or $12,000 earned first', blueprintsAwarded: 0, events: [] };
  }
  const cityDef = getCityDef(city.cityId);
  const bp = getPrestigeBlueprintReward(city, company);
  const nextTier = (city.charterTier ?? 0) + 1;
  company.blueprints += bp;
  company.totalBlueprintsEarned += bp;

  const refreshed = createInitialCityState(
    cityDef,
    'bus',
    'solaris-urbino-12',
    company.name,
    true,
    nowMs,
    nextTier
  );
  refreshed.seedGrantReceived = city.seedGrantReceived;
  if ((city.gatewayLevel ?? 0) >= 1) {
    refreshed.gatewayLevel = 1;
    const gwStation = refreshed.stations.find((s) => s.isInternationalGateway);
    if (gwStation) {
      gwStation.capacity = Math.round(92 + refreshed.gatewayLevel * 28);
    }
    recomputeStationDemands(refreshed, cityDef);
  }
  state.cities[city.cityId] = refreshed;
  recomputeCityTelemetry(refreshed, company);
  pushGazette(
    refreshed,
    buildCharterPrestigeArticle(city.cityId, refreshed.gazetteEdition + 1, company.name, cityDef.name, nextTier, bp, nowMs)
  );
  return {
    ok: true,
    blueprintsAwarded: bp,
    events: [{ kind: 'prestige', message: `Charter Tier ${nextTier}! +${bp} Blueprints, +25% permanent city fares` }],
  };
}

export function advanceOnboarding(state: GameState): void {
  if (!state.company) return;
  state.company.onboardingStep = Math.min(3, (state.company.onboardingStep ?? 0) + 1);
}

export function dismissOnboarding(state: GameState): void {
  if (!state.company) return;
  state.company.onboardingStep = 3;
}
