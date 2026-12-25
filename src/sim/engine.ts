import {
  ACHIEVEMENTS,
  CATCHMENT_RADIUS,
  CIVIC_EVENT_TEMPLATES,
  CONTRACT_TEMPLATES,
  CRISIS_GRACE_SEC,
  DAILY_SWEEP_BONUS,
  DEPOT_BUILD_BASE_COST,
  DISPATCHERS,
  GATEWAY_MAX_LEVEL,
  GATEWAY_UPGRADE_COSTS,
  LANE_TIER_META,
  MASTERPLAN_UPGRADES,
  MAX_DEPOT_LEVEL,
  MAX_DISPATCHER_LEVEL,
  MAX_LINES_PER_MODE,
  MAX_LINE_CAPACITY_LEVEL,
  MAX_LINE_DEPOT_LEVEL,
  MAX_STATION_LEVEL,
  MAX_VARIANT_RANK,
  MIN_STATION_SPACING,
  MODE_DEPOT_META,
  MODE_FARE_PRESETS,
  MODE_META,
  MODE_TECH_UNLOCK,
  OVERDRAFT_FLOOR,
  RELOCATION_COST,
  SCHEDULE_PRESETS,
  SCHEDULE_PRESET_ORDER,
  UPGRADE_COSTS,
  createDefaultModeFarePrices,
  createDefaultScheduleMatrix,
  createEmptyMasterplanRanks,
  getMasterplanCost,
  getStarterUnlockedVariantIds,
  getVariantById,
  getVariantUpgradeCost,
  getVariantsForMode,
  roundNiceCost,
} from './catalog';
import { CITY_LIST, getAllCities, getCityDef } from './cities';
import {
  computeMoraleBreakdown,
  computeTrafficIndex,
  formatMoney,
  getAverageFarePerRider,
  getCityDepotAutoRepairSec,
  getCityInterchangeBonusPct,
  getCityPopTourismMult,
  getCityTransferLimit,
  getCompanyPrestigeStatus,
  getDepotChiefPassive,
  getDepotUpgradeCost,
  getDispatcherUpgradeCost,
  getGlobalFareBreakdown,
  getHubManagerPassive,
  getLineActiveScheduleEffect,
  getLineEffectiveCapacity,
  getLineManagerPassive,
  getLineModeChangeCost,
  getLineTicketFare,
  getLineTrackServiceCost,
  getLineTrafficSpeedMult,
  getLineUpgradeCost,
  getLineVehicleCap,
  getMasterplanBonus,
  getMaxLineLaneLevel,
  getMaxSurgeBoostPct,
  getMaxSurgeEnergy,
  getModeDepotAutoRepairSec,
  getModeDepotCapacity,
  getModeFareElasticity,
  getModeSpeedMult,
  getMoraleMultiplier,
  getNewLineCost,
  getNextDepotBuildCost,
  getOfflineCapSeconds,
  getRepairCost,
  getRushPhaseInfo,
  getStationInterchangeMult,
  getStationLevelUpgradeCost,
  getUpgradeCost,
  getVariantEffectiveStats,
  getVariantSwitchCost,
  getVehicleDeployCost,
  hasModeDepot,
  hasModeTrackAutoMaint,
  isCitySwitchingUnlocked,
  isRapidMode,
} from './economy';
import {
  buildAmbientGazetteArticle,
  buildCharterPrestigeArticle,
  buildCivicEventArticle,
  buildCrisisArticle,
  buildDistrictUnlockedArticle,
  buildDroneArticle,
  buildFlavorArticle,
  buildFoundingArticle,
  buildMilestoneArticle,
  buildModeUnlockedArticle,
  buildStationOpenedArticle,
} from './gazette';
import {
  buildCorridorPath,
  canPlaceDepotAt,
  checkDistrictModeRestriction,
  computeCorridorInfraCost,
  computeEffectiveDemand,
  computeParallelLineOffsets,
  dist,
  evaluateStationPlacement,
  findDistrictAt,
  findLandPolygonIndex,
  findOffRoadDepotSpot,
  generateStationName,
  isDistrictUnlockable,
  samplePolyline,
  snapDepotBesideRoad,
  snapStationToRoadside,
  snapToShoreline,
} from './placement';
import type {
  AutoBackupCadence,
  BottleneckStage,
  CityAnalytics,
  CityDef,
  CityId,
  CityState,
  CompanyState,
  ContractState,
  DayPeriod,
  DraftLineStop,
  DepotState,
  DispatcherDef,
  DroneState,
  FoundingConfig,
  GameState,
  LineUpgrades,
  MasterplanUpgradeId,
  NetworkDraft,
  NetworkDraftEvaluation,
  OfflineReport,
  ScheduleFrequency,
  SchedulePresetId,
  StationState,
  TransitLineState,
  TransitMode,
  Vec2,
} from './types';

export * from './economy';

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
    | 'district-unlocked'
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
    | 'interchange-upgraded'
    | 'transfer-sent'
    | 'depot-placed'
    | 'depot-upgraded'
    | 'depot-moved'
    | 'depot-deleted'
    | 'notice'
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
  return { capacity: 0, lanes: 0, depot: 0 };
}

function makeDepotId(city: CityState): string {
  city.nextEntitySeq += 1;
  return `${city.cityId}-depot-${city.nextEntitySeq}`;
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

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildDailyContractsForCity(city: CityState, dateKey: string): ContractState[] {
  const tiers: Array<'easy' | 'standard' | 'hard' | 'major'> = ['easy', 'standard', 'hard', 'major'];
  const usedKinds = new Set<ContractState['kind']>();
  const out: ContractState[] = [];
  for (let ti = 0; ti < tiers.length; ti++) {
    const tier = tiers[ti];
    const pool = CONTRACT_TEMPLATES.filter((t) => t.tier === tier);
    if (pool.length === 0) continue;
    const h = hashSeed(`${dateKey}:${city.cityId}:${tier}`);
    let picked = pool[h % pool.length];
    if (usedKinds.has(picked.kind)) {
      const alt = pool.find((p) => !usedKinds.has(p.kind));
      if (alt) picked = alt;
    }
    usedKinds.add(picked.kind);
    const isMorale = picked.kind === 'morale';
    const baseline = isMorale ? 0 : getContractMetric(city, picked.kind);
    city.contractSeq += 1;
    out.push({
      id: `${city.cityId}-daily-${dateKey}-${tier}`,
      kind: picked.kind,
      tier,
      dateKey,
      title: picked.title,
      description: picked.description,
      baselineValue: baseline,
      target: picked.target,
      progress: isMorale ? Math.round(city.morale) : 0,
      rewardCash: picked.rewardCash,
      rewardBlueprints: picked.rewardBlueprints,
      completed: isMorale ? city.morale >= picked.target : false,
      claimed: false,
    });
  }
  return out;
}

export function ensureDailyContracts(state: GameState, nowMs: number = Date.now()): void {
  const company = state.company;
  const dateKey = getLocalDateKey(nowMs);
  for (const city of Object.values(state.cities)) {
    const hasToday =
      city.contracts.length === 4 && city.contracts.every((c) => c.dateKey === dateKey);
    if (!hasToday) {
      city.contracts = buildDailyContractsForCity(city, dateKey);
    }
  }
  if (company && company.dailyContractDate !== dateKey) {
    company.dailyContractDate = dateKey;
    company.dailySweepClaimedDate = undefined;
  }
}

export function ensureContracts(city: CityState, nowMs: number = Date.now()): void {
  const dateKey = getLocalDateKey(nowMs);
  const hasToday = city.contracts.length === 4 && city.contracts.every((c) => c.dateKey === dateKey);
  if (!hasToday) {
    city.contracts = buildDailyContractsForCity(city, dateKey);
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
    const isSurface = line.mode === 'bus' || line.mode === 'tram';
    const stopPositions = line.stopIds
      .map((id) => {
        const st = city.stations.find((s) => s.id === id);
        if (!st) return null;
        return isSurface ? st.roadSnapPos ?? st.pos : st.pos;
      })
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
  const fares = city.modeFarePrices ?? createDefaultModeFarePrices();
  for (const st of city.stations) {
    if (st.isHub) {
      st.effectiveDemandPerMin = 0;
      continue;
    }
    const servingLines = getLinesServingStation(city, st.id);
    const fareMult =
      servingLines.length > 0
        ? servingLines.reduce((s, l) => s + getModeFareElasticity(l.mode, fares[l.mode] ?? MODE_FARE_PRESETS[l.mode].defaultPrice), 0) /
          servingLines.length
        : 1;
    const others = city.stations
      .filter((o) => o.id !== st.id)
      .map((o) => ({ pos: o.pos, isHub: o.isHub }));
    const { effectiveDemandPerMin } = computeEffectiveDemand(st.pos, st.baseDemandPerMin, others, def);
    const gwScale = st.isInternationalGateway ? 1 + (city.gatewayLevel ?? 0) * 0.25 : 1;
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

  const isSurface = line.mode === 'bus' || line.mode === 'tram';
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
    const anchor = isSurface ? st.roadSnapPos ?? st.pos : st.pos;

    // For first stop, anchor cleanly near 0 unless polyline wraps
    const isLastNonLoop = !line.isLoop && sIdx === nStops - 1;
    let bestIdx = Math.min(cursorIdx, poly.length - 1);
    let bestD = Infinity;

    if (isLastNonLoop) {
      for (let i = cursorIdx; i < poly.length; i++) {
        const d = dist(poly[i], anchor);
        if (d <= bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
    } else {
      // Search forward monotonically; prefer the first local minimum within 48px
      let foundLocal = false;
      for (let i = cursorIdx; i < poly.length; i++) {
        const d = dist(poly[i], anchor);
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
          const d = dist(poly[i], anchor);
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

  const starterDistricts = cityDef.districts.filter((d) => d.starterUnlocked).map((d) => d.id);
  const city: CityState = {
    cityId: cityDef.id,
    founded,
    cash: (founded ? 1000 : 800) + charterTier * 300,
    overdraftFloor: OVERDRAFT_FLOOR,
    morale: 75,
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
    hubPendingCash: 16,
    hubCapacity: 120,
    unlockedModes: [mode],
    unlockedDistrictIds: starterDistricts,
    modeFarePrices: createDefaultModeFarePrices(),
    stations: [],
    depots: [],
    lines: [],
    vehicles: [],
    drones: [],
    contracts: [],
    contractSeq: 0,
    dispatchers: DISPATCHERS.map((d) => ({
      id: d.id,
      hired: false,
      level: 1,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
      assignedTargetId: null,
    })),
    droneSpawnTimer: 16,
    surgeHolding: false,
    surgeHoldElapsedSec: 0,
    surgeEnergy: 100,
    surgeBoostPct: 0,
    surgeMultiplier: 1.0,
    goldenBoostRemainingSec: 0,
    trafficIndex: 48,
    clockHour: 7.5,
    charterTier,
    activeCivicEvent: null,
    nextCivicEventTimer: 32,
    ambientGazetteTimer: 30,
    incomeLedger: [],
    analytics: createEmptyAnalytics(),
    gazette: [],
    gazetteEdition: 1,
    lastCrisisHeadlineAtMs: 0,
    lastSafeBackgroundCashPerSec: 8,
    telemetry: {
      concourseRate: 30,
      fleetRate: 34,
      hubRate: 48,
      demandRate: 28,
      bottleneckStage: 'fleet',
      grossCashPerSec: 8,
      projectedCashPerSec: 8,
      actualCashPerSec: 8,
      finesPerSec: 0,
      netCashPerSec: 8,
      avgLoadFactor: 0.4,
      crisisStationCount: 0,
      congestedStationCount: 0,
      brokenVehicleCount: 0,
      totalQueue: 0,
      totalCapacity: 120,
      moraleMultiplier: getMoraleMultiplier(75),
      moraleTarget: 75,
      moraleFactors: [{ label: 'Base service', delta: 70 }],
      trafficIndex: 48,
      globalFareMult: 1,
      fareBreakdown: [],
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
    scheduleMatrix: createDefaultScheduleMatrix(),
    schedulePreset: 'balanced',
    trackCondition: 100,
    autoRecallPct: 25,
    nightFareSurchargePct: 0,
    recentEarnings: [],
    cashPerMin: 0,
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

  // Starter physical Depot placed strictly off roads on solid land near the hub
  const chosenDepotPos = findOffRoadDepotSpot(
    cityDef,
    hub.pos,
    [hub, ...starterStations],
    [],
    cityDef.hubDistrictId
  );
  const starterSnap = snapDepotBesideRoad(cityDef, chosenDepotPos, mode, 100);
  const finalDepotPos =
    starterSnap.snapped && canPlaceDepotAt(cityDef, city, starterSnap.pos).ok
      ? starterSnap.pos
      : chosenDepotPos;
  city.depots.push({
    id: makeDepotId(city),
    name: MODE_DEPOT_META[mode].name,
    mode,
    pos: { x: Math.round(finalDepotPos.x), y: Math.round(finalDepotPos.y) },
    drivewayPos: finalDepotPos === starterSnap.pos ? starterSnap.drivewayPos : undefined,
    roadSnapPos: undefined,
    level: 1,
    isStarter: true,
    districtId: cityDef.hubDistrictId,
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
    unlockedTechModes: config.startingMode === 'tram' ? ['bus', 'tram'] : ['bus'],
    unlockedVariantIds: getStarterUnlockedVariantIds(),
    variantRanks: {},
    theme: 'dark',
    muted: false,
    notificationsEnabled: false,
    corporateGrantSentCount: 0,
    onboardingStep: 0,
    prestigeCount: 0,
    achievementTiers: {},
    dailyContractDate: getLocalDateKey(nowMs),
  };

  const allCityDefs = getAllCities();
  const cities = {} as Record<CityId, CityState>;
  for (const def of allCityDefs) {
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
    schemaVersion: 14,
    company,
    activeCityId: config.startingCityId,
    cities,
    lastSavedAtMs: nowMs,
    maxSeenUtcMs: nowMs,
    lastTickAtMs: nowMs,
    simTimeSec: 0,
  };

  ensureDailyContracts(state, nowMs);
  for (const def of allCityDefs) {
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

export function recomputeCityTelemetry(city: CityState, company: CompanyState | null): void {
  const martaActive = getDispatcherActive(city, 'fleet-surge');
  const kenjiActive = getDispatcherActive(city, 'hub-lockdown');
  city.trafficIndex = computeTrafficIndex(city, company);
  const moraleMult = getMoraleMultiplier(city.morale);
  const { totalMult: globalFareMult, factors: fareBreakdown } = getGlobalFareBreakdown(city, company);
  const { target: moraleTarget, factors: moraleFactors } = computeMoraleBreakdown(city, company);

  const capMpMult = getMasterplanBonus(company, 'platform-cap', 0.2);
  const concourseMult = (1 + (city.concourseLevel - 1) * 0.25) * capMpMult;
  const fleetLevelMult = Math.pow(1.12, Math.max(0, city.fleetLevel - 1)) * getMasterplanBonus(company, 'fleet-speed', 0.15);
  const hubLevelMult = (1 + (city.hubLevel - 1) * 0.3) * getMasterplanBonus(company, 'hub-clearing', 0.2);

  const nonHubStations = city.stations.filter((s) => !s.isHub);
  const baseDemandRate = nonHubStations.reduce((sum, s) => sum + s.effectiveDemandPerMin, 0);
  const demandRate = baseDemandRate * (1 + (city.concourseLevel - 1) * 0.1);
  const concourseRate =
    nonHubStations.reduce((sum, s) => sum + s.effectiveDemandPerMin * (1 + s.localBoostLevel * 0.22), 0) *
    concourseMult;

  const surgeSpeedBoost = 1 + ((city.surgeBoostPct ?? 0) / 100) * 0.75;
  const expressMpMult = getMasterplanBonus(company, 'express-routing', 0.15);
  const hubMgr = getHubManagerPassive(city);

  let fleetRate = 0;
  let projectedCashPerSec = 0;
  let loadSum = 0;
  let capSum = 0;
  let brokenVehicleCount = 0;

  for (const line of city.lines) {
    let lLoad = 0;
    let lCap = 0;
    let lineRidersPerMin = 0;
    const lVehs = city.vehicles.filter((v) => v.lineId === line.id);
    const variant = getVariantById(line.variantId);
    const vStats = getVariantEffectiveStats(variant, company);
    const lineMgr = getLineManagerPassive(city, line.id);
    const effCap = getLineEffectiveCapacity(line, variant.capacity, company);
    const laneSpeedBonus = !MODE_META[line.mode].isSurfaceRoad ? 1 + (line.upgrades?.lanes ?? 0) * 0.15 : 1;
    const trafficSpeedMult = getLineTrafficSpeedMult(city, line);
    const schedEff = getLineActiveScheduleEffect(line, city.clockHour ?? 7.5);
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
        laneSpeedBonus *
        trafficSpeedMult *
        schedEff.speedMult *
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
          (martaActive ? 3.2 : 5.5) * lineMgr.dwellMult * Math.max(2, line.stopIds.length)
      );
      const tripsPerMin = 60 / tripSec;
      const unitCapPerMin = effCap * tripsPerMin * 0.65;
      lineRidersPerMin += unitCapPerMin;
      fleetRate += unitCapPerMin;
      lLoad += v.passengers;
      lCap += effCap;
    }
    const lineFare = getLineTicketFare(city, company, line);
    projectedCashPerSec += (lineRidersPerMin / 60) * lineFare;
    line.loadFactor = lCap > 0 ? Math.max(0, Math.min(1, lLoad / lCap)) : 0;
    loadSum += lLoad;
    capSum += lCap;
  }

  const hubRate =
    48 *
    hubLevelMult *
    hubMgr.clearMult *
    (kenjiActive ? 2.0 : 1.0) *
    surgeSpeedBoost;

  let bottleneckStage: BottleneckStage = 'concourse';
  if (fleetRate <= concourseRate && fleetRate <= hubRate) {
    bottleneckStage = 'fleet';
  } else if (hubRate <= concourseRate && hubRate <= fleetRate) {
    bottleneckStage = 'hub';
  }

  // Rolling 15s actual earnings from real alighting + hub clearing
  const ledger = city.incomeLedger ?? [];
  const totalDt = ledger.reduce((s, e) => s + e.dt, 0);
  const totalCash = ledger.reduce((s, e) => s + e.cash, 0);
  const actualCashPerSec = totalDt > 0.5 ? totalCash / totalDt : projectedCashPerSec;
  const grossCashPerSec = totalDt >= 6 ? actualCashPerSec : (projectedCashPerSec * (1 - totalDt / 6) + actualCashPerSec * (totalDt / 6));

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
  city.lastSafeBackgroundCashPerSec = Math.max(3, Math.min(grossCashPerSec, Math.max(3, projectedCashPerSec)));
  city.telemetry = {
    concourseRate: Math.round(concourseRate * 10) / 10,
    fleetRate: Math.round(fleetRate * 10) / 10,
    hubRate: Math.round(hubRate * 10) / 10,
    demandRate: Math.round(demandRate * 10) / 10,
    bottleneckStage,
    grossCashPerSec: Math.round(grossCashPerSec * 10) / 10,
    projectedCashPerSec: Math.round(projectedCashPerSec * 10) / 10,
    actualCashPerSec: Math.round(actualCashPerSec * 10) / 10,
    finesPerSec: Math.round(finesPerSec * 10) / 10,
    netCashPerSec: Math.round((grossCashPerSec - finesPerSec) * 10) / 10,
    avgLoadFactor: capSum > 0 ? Math.max(0, Math.min(1, loadSum / capSum)) : 0,
    crisisStationCount,
    congestedStationCount,
    brokenVehicleCount,
    totalQueue: Math.round(totalQueue),
    totalCapacity: Math.round(totalCapacity),
    moraleMultiplier: Math.round(moraleMult * 100) / 100,
    moraleTarget,
    moraleFactors,
    trafficIndex: city.trafficIndex,
    globalFareMult,
    fareBreakdown,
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

export function getAchievementMetricValue(
  state: GameState,
  kind: (typeof ACHIEVEMENTS)[number]['conditionKind']
): number {
  const allCities = Object.values(state.cities);
  switch (kind) {
    case 'total-riders':
      return Math.round(allCities.reduce((sum, c) => sum + (c.lifetimeRiders ?? 0), 0));
    case 'stations-placed':
      return allCities.reduce((sum, c) => sum + (c.stationsPlacedCount ?? 0), 0);
    case 'drones-collected':
      return allCities.reduce((sum, c) => sum + (c.dronesCollected ?? 0), 0);
    case 'modes-in-city':
      return Math.max(0, ...allCities.map((c) => new Set(c.lines.map((l) => l.mode)).size));
    case 'interchange-count':
      return Math.max(
        0,
        ...allCities.flatMap((c) =>
          c.stations.map((s) => c.lines.filter((l) => l.stopIds.includes(s.id)).length)
        )
      );
    case 'cities-active':
      return allCities.filter((c) => c.founded).length;
    case 'gateway-levels':
      return allCities.reduce((sum, c) => sum + (c.gatewayLevel ?? 0), 0);
    case 'prestige-count':
      return state.company?.prestigeCount ?? 0;
    case 'daily-contracts':
      return allCities.reduce((sum, c) => sum + (c.contractsCompletedCount ?? 0), 0);
  }
}

function checkAchievements(state: GameState, events: SimEvent[], nowMs: number): void {
  const company = state.company;
  if (!company) return;
  if (!company.achievementTiers) company.achievementTiers = {};

  for (const ach of ACHIEVEMENTS) {
    const val = getAchievementMetricValue(state, ach.conditionKind);
    let currentTier = company.achievementTiers[ach.id] ?? 0;
    while (currentTier < ach.tiers.length && val >= ach.tiers[currentTier].target) {
      const tier = ach.tiers[currentTier];
      currentTier += 1;
      company.achievementTiers[ach.id] = currentTier;
      if (!company.unlockedAchievementIds.includes(ach.id)) {
        company.unlockedAchievementIds.push(ach.id);
      }
      company.blueprints += tier.blueprintReward;
      company.totalBlueprintsEarned += tier.blueprintReward;
      events.push({
        kind: 'achievement',
        message: `${ach.name} ${tier.label} (+${tier.bonusFarePct}% Fare, +${tier.blueprintReward} BP)`,
      });
      const activeCity = state.cities[state.activeCityId];
      if (activeCity && ach.conditionKind === 'total-riders') {
        pushGazette(
          activeCity,
          buildMilestoneArticle(activeCity.cityId, activeCity.gazetteEdition + 1, getCityDef(activeCity.cityId).name, tier.target, nowMs)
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
  const capMpMult = getMasterplanBonus(company, 'platform-cap', 0.2);
  const speedMpMult = getMasterplanBonus(company, 'fleet-speed', 0.15);
  const hubMpMult = getMasterplanBonus(company, 'hub-clearing', 0.2);
  let tickCashEarned = 0;
  let tickRidersCompleted = 0;

  if (city.goldenBoostRemainingSec > 0) city.goldenBoostRemainingSec = Math.max(0, city.goldenBoostRemainingSec - dt);
  for (const dr of city.dispatchers) {
    if (dr.activeRemainingSec > 0) dr.activeRemainingSec = Math.max(0, dr.activeRemainingSec - dt);
    if (dr.cooldownRemainingSec > 0) dr.cooldownRemainingSec = Math.max(0, dr.cooldownRemainingSec - dt);
  }

  // Periodic Cookie-Clicker / Egg-Inc style ambient Gazette news + R&D hints
  city.ambientGazetteTimer = (city.ambientGazetteTimer ?? 40) - dt;
  if (city.ambientGazetteTimer <= 0) {
    city.ambientGazetteTimer = 40 + Math.random() * 20;
    pushGazette(
      city,
      buildAmbientGazetteArticle(
        city.cityId,
        city.gazetteEdition + 1,
        companyName,
        company?.unlockedTechModes ?? ['bus'],
        company?.masterplanRanks ?? createEmptyMasterplanRanks(),
        nowMs
      )
    );
  }

  // Hold-ONLY Boost: brief taps (<180ms) yield 0% boost! Holding ramps smoothly to maxBoostPct (+100%..+300%)
  // and settles at 25% of maxBoostPct (never 0%) when battery drains while still held.
  const maxBoostPct = getMaxSurgeBoostPct(company);
  const maxEnergy = getMaxSurgeEnergy(company);
  const sustainFloor = Math.round(maxBoostPct * 0.25);
  if (city.surgeHolding) {
    city.surgeHoldElapsedSec = (city.surgeHoldElapsedSec ?? 0) + dt;
    if (city.surgeHoldElapsedSec >= 0.18) {
      if (city.surgeEnergy > 1) {
        city.surgeEnergy = Math.max(0, city.surgeEnergy - dt * 7.5);
        city.surgeBoostPct = Math.min(maxBoostPct, (city.surgeBoostPct ?? 0) + dt * (maxBoostPct * 0.85));
      } else {
        city.surgeEnergy = 0;
        if ((city.surgeBoostPct ?? 0) > sustainFloor) {
          city.surgeBoostPct = Math.max(sustainFloor, (city.surgeBoostPct ?? 0) - dt * (maxBoostPct * 0.18));
        } else {
          city.surgeBoostPct = Math.min(sustainFloor, (city.surgeBoostPct ?? 0) + dt * (maxBoostPct * 0.4));
        }
      }
    }
  } else {
    city.surgeHoldElapsedSec = 0;
    city.surgeEnergy = Math.min(maxEnergy, (city.surgeEnergy ?? 0) + dt * (15 + (maxEnergy - 100) * 0.12));
    city.surgeBoostPct = Math.max(0, (city.surgeBoostPct ?? 0) - dt * 65);
  }
  city.surgeMultiplier = Math.round((1 + (city.surgeBoostPct ?? 0) / 100) * 100) / 100;

  const martaActive = getDispatcherActive(city, 'fleet-surge');
  const kenjiActive = getDispatcherActive(city, 'hub-lockdown');
  const repairShieldActive = getDispatcherActive(city, 'fleet-repair-shield');
  const fareAuditActive = getDispatcherActive(city, 'fare-audit');
  const depotOverhaulActive = getDispatcherActive(city, 'depot-overhaul');
  const depotChiefPassive = getDepotChiefPassive(city);
  const depotAutoRepairSec = getCityDepotAutoRepairSec(city);
  const concourseCapMult = (1 + (city.concourseLevel - 1) * 0.25) * capMpMult;
  const fleetLevelMult = Math.pow(1.12, Math.max(0, city.fleetLevel - 1)) * speedMpMult;
  const hubLevelMult = (1 + (city.hubLevel - 1) * 0.3) * hubMpMult;
  const surgeSpeedBoost = 1 + ((city.surgeBoostPct ?? 0) / 100) * 0.75;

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
    const baseCap = st.isInternationalGateway
      ? 92 + (city.gatewayLevel ?? 0) * 28
      : 46;
    st.capacity = Math.round(
      (baseCap + st.localBoostLevel * 16 + (st.interchangeLevel ?? 0) * 20) * concourseCapMult
    );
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
    const isLockedGateway = Boolean(st.isInternationalGateway && (city.gatewayLevel ?? 0) === 0);
    const arrivals =
      (st.effectiveDemandPerMin / 60) *
      demandScale *
      phaseDistrictMult *
      eventDistrictMult *
      dt *
      (isLockedGateway ? 0.1 : isOrphan ? 0.25 : 1.0) *
      (kenjiActive ? 0.35 : 1.0);
    const queueCap = isLockedGateway ? Math.floor(st.capacity * 0.94) : st.capacity;
    st.queue = Math.min(queueCap, st.queue + arrivals);

    const fill = st.queue / Math.max(1, st.capacity);
    const wasCrisis = st.crisisActive;

    if (isLockedGateway) {
      st.crisisActive = false;
      st.finePerSec = 0;
      st.crisisTimer = 0;
      st.alertLevel = fill >= 0.75 ? 'congested' : 'nominal';
    } else if (fill >= 0.95) {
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

  city.trafficIndex = computeTrafficIndex(city, company);
  const { target: moraleTarget } = computeMoraleBreakdown(city, company);
  const diff = moraleTarget - city.morale;
  const maxStep = Math.max(0.4, Math.abs(diff) * 0.4) * dt * 1.4;
  if (Math.abs(diff) <= maxStep) {
    city.morale = moraleTarget;
  } else {
    city.morale = Math.max(15, Math.min(100, city.morale + Math.sign(diff) * maxStep));
  }
  void activeCrisisCount;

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

    const expressMpMult = getMasterplanBonus(company, 'express-routing', 0.15);
    const transferMpMult = getMasterplanBonus(company, 'interchange-flow', 0.2);
    const hubMgr = getHubManagerPassive(city);
    const lineMgr = getLineManagerPassive(city, line.id);
    const laneSpeedBonus = !MODE_META[line.mode].isSurfaceRoad ? 1 + (line.upgrades?.lanes ?? 0) * 0.15 : 1;
    const trafficSpeedMult = getLineTrafficSpeedMult(city, line, company);
    const schedEff = getLineActiveScheduleEffect(line, city.clockHour ?? 7.5, city);
    const modeHasDepot = hasModeDepot(city, line.mode);
    const modeBays = getModeDepotCapacity(city, company, line.mode);
    const modeAutoRepairSec = getModeDepotAutoRepairSec(city, line.mode);
    const modeTrackAutoMaint = hasModeTrackAutoMaint(city, line.mode);
    const autoRecallPct = line.autoRecallPct ?? 25;
    const trackCond = line.trackCondition ?? 100;
    const trackSpeedMult = trackCond >= 70 ? 1.0 : Math.max(0.82, 1 - ((70 - trackCond) / 70) * 0.18);

    // Count bays already occupied by parked/servicing vehicles of this mode on other lines
    let modeBaysUsed = city.vehicles.filter(
      (ov) =>
        ov.mode === line.mode &&
        ov.lineId !== line.id &&
        (ov.serviceState === 'parked' || ov.serviceState === 'servicing')
    ).length;
    const modeVehCount = city.vehicles.filter((ov) => ov.mode === line.mode).length;
    const modeOverBays = modeVehCount > modeBays;

    const targetActive =
      modeHasDepot && lineVehicles.length > 0
        ? Math.max(1, Math.round(lineVehicles.length * schedEff.activeFleetFraction))
        : lineVehicles.length;

    // Update vehicle service states (active vs parked vs servicing)
    let activeAssigned = 0;
    for (let vi = 0; vi < lineVehicles.length; vi++) {
      const v = lineVehicles[vi];
      if (v.brokenDown) {
        v.serviceState = 'broken';
        continue;
      }
      if (v.serviceState === 'servicing') {
        modeBaysUsed += 1;
        continue;
      }
      if (modeHasDepot && activeAssigned >= targetActive && modeBaysUsed < modeBays) {
        v.serviceState = 'parked';
        modeBaysUsed += 1;
        continue;
      }
      if (
        modeHasDepot &&
        autoRecallPct > 0 &&
        v.reliability <= autoRecallPct &&
        activeAssigned >= 1 &&
        modeBaysUsed < modeBays
      ) {
        v.serviceState = 'servicing';
        v.dwellTimer = 0;
        v.pendingBoard = false;
        modeBaysUsed += 1;
        continue;
      }
      v.serviceState = 'active';
      activeAssigned += 1;
    }

    // Line track condition wears slowly from active vehicles; Lv 3+ mode depot auto-maintains it
    if (modeTrackAutoMaint) {
      line.trackCondition = Math.min(100, trackCond + dt * 0.45);
    } else if (activeAssigned > 0) {
      line.trackCondition = Math.max(35, trackCond - dt * (0.0026 * activeAssigned));
    }

    const dwellUpg = Math.max(0.6, 1 - Math.max(0, city.fleetLevel - 1) * 0.05);
    const rapidBonus = isRapidMode(line.mode) ? expressMpMult : 1;
    const effTotalLength = Math.max(1, total);

    for (const v of lineVehicles) {
      const variant = getVariantById(v.variantId);
      const vStats = getVariantEffectiveStats(variant, company);

      if (v.brokenDown) {
        const repSec = modeAutoRepairSec > 0 ? modeAutoRepairSec : depotAutoRepairSec;
        if (repSec > 0 || depotOverhaulActive) {
          const baseDur = repSec > 0 ? repSec : 6;
          const speedBoost = depotChiefPassive.repairSpeedMult * (depotOverhaulActive ? 2.0 : 1.0);
          v.autoRepairProgress = (v.autoRepairProgress ?? 0) + (dt * speedBoost) / baseDur;
          v.reliability = Math.min(100, Math.round(v.autoRepairProgress * 100));
          if (v.autoRepairProgress >= 1) {
            v.brokenDown = false;
            v.serviceState = 'active';
            v.autoRepairProgress = 0;
            v.reliability = vStats.reliability;
          }
        }
        continue;
      }
      if (v.serviceState === 'parked') {
        v.reliability = Math.min(vStats.reliability, v.reliability + dt * 5.5);
        continue;
      }
      if (v.serviceState === 'servicing') {
        const baseDur = Math.max(4, modeAutoRepairSec > 0 ? modeAutoRepairSec : 12);
        const speedBoost = depotChiefPassive.repairSpeedMult * (depotOverhaulActive ? 2.0 : 1.0);
        v.reliability = Math.min(vStats.reliability, v.reliability + (dt * speedBoost * 100) / baseDur);
        if (v.reliability >= vStats.reliability - 0.5) {
          v.reliability = vStats.reliability;
          v.serviceState = 'active';
          v.servicingDepotId = undefined;
        }
        continue;
      }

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

      if ((v.headwayPaceSec ?? 0) > 0) {
        v.headwayPaceSec = Math.max(0, (v.headwayPaceSec ?? 0) - dt);
        if (v.headwayPaceSec <= 0) v.headwaySpeedMult = 1;
      }
      const paceMult = (v.headwayPaceSec ?? 0) > 0 ? (v.headwaySpeedMult ?? 1) : 1;

      const prevProg = v.segmentProgress;
      const congestionSpeedMult = line.congested ? 0.7 : 1.0;
      const condSpeedMult = v.reliability < 35 ? 0.82 : 1.0;
      const modeSpeed = getModeSpeedMult(line.mode);
      const pxPerSec =
        130 *
        modeSpeed *
        vStats.speedMult *
        laneSpeedBonus *
        trafficSpeedMult *
        schedEff.speedMult *
        trackSpeedMult *
        condSpeedMult *
        rapidBonus *
        lineMgr.speedMult *
        fleetLevelMult *
        surgeSpeedBoost *
        paceMult *
        (martaActive ? 1.8 : 1.0) *
        congestionSpeedMult;

      const deltaProg = (pxPerSec * dt) / effTotalLength;
      let nextProg = prevProg + deltaProg * v.direction;

      // Clear atStationId once vehicle has moved > 0.012 progress away from last station
      if (v.atStationId) {
        const lastSp = stopProgresses.find((sp) => sp.stationId === v.atStationId);
        if (!lastSp || Math.abs(prevProg - lastSp.progress) > 0.012) {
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
        // Flip direction immediately on reaching a terminus EVEN when hitStop was matched above
        const lastIdx = stopProgresses.length - 1;
        const lastSp = lastIdx >= 0 ? stopProgresses[lastIdx] : null;
        const firstSp = stopProgresses[0] ?? null;
        if (v.direction === 1 && (nextProg >= 1 || (hitStop && lastSp && hitStop.stationId === lastSp.stationId))) {
          nextProg = hitStop ? hitStop.progress : 1;
          v.direction = -1;
          hitStop = hitStop ?? lastSp;
        } else if (v.direction === -1 && (nextProg <= 0 || (hitStop && firstSp && hitStop.stationId === firstSp.stationId))) {
          nextProg = hitStop ? hitStop.progress : 0;
          v.direction = 1;
          hitStop = hitStop ?? firstSp;
        }
      }

      v.segmentProgress = hitStop ? hitStop.progress : Math.max(0, Math.min(1, nextProg));
      const sampled = samplePolyline(poly, lens, total, v.segmentProgress);
      v.pos = sampled.pos;
      v.angle = sampled.angle + (v.direction === -1 ? Math.PI : 0);
      v.segmentIndex = sampled.segmentIndex;

      if (!repairShieldActive && !depotOverhaulActive) {
        const heavyLoad = line.congested && loadRatio >= 0.9;
        const overBayMult = modeOverBays ? 1.5 : 1.0;
        const baseWear = heavyLoad
          ? ((100 - vStats.reliability) * 0.12 + 0.55)
          : ((100 - vStats.reliability) * 0.015 + 0.08);
        const wearRate =
          baseWear *
          overBayMult *
          lineMgr.wearMult *
          schedEff.wearMult *
          depotChiefPassive.wearMult;
        if (heavyLoad || modeOverBays || !modeHasDepot) {
          v.reliability = Math.max(0, v.reliability - wearRate * dt);
        } else {
          const gentleNet = dt * (0.28 + lineMgr.autoRepairRate + schedEff.reliabilityRegenBonus) - wearRate * dt * 0.65;
          v.reliability = Math.max(0, Math.min(vStats.reliability, v.reliability + gentleNet));
        }
        if (v.reliability <= 0) {
          v.brokenDown = true;
          v.serviceState = 'broken';
          v.autoRepairProgress = 0;
          v.dwellTimer = 0;
          v.pendingBoard = false;
          continue;
        }
      } else {
        v.reliability = Math.min(
          vStats.reliability,
          v.reliability + dt * (0.85 + lineMgr.autoRepairRate + schedEff.reliabilityRegenBonus)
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
          const lineFare = getLineTicketFare(city, company, line);
          const stopIdx = line.stopIds.indexOf(hitStop.stationId);
          const isTerminus =
            !isLoopActive && (stopIdx === 0 || stopIdx === line.stopIds.length - 1);

          // Exact per-rider fare accounting (no invisible ambient trickle, no cross-mode inflation!)
          if (st.isHub) {
            const unloaded = v.passengers;
            if (unloaded > 0) {
              v.passengers = 0;
              const maxHubQ = city.hubCapacity * 2.5;
              const nextQ = city.hubQueue + unloaded;
              const pendingAdd = unloaded * lineFare * icBoost;
              city.hubQueue = Math.min(maxHubQ, nextQ);
              city.hubPendingCash = (city.hubPendingCash ?? 0) + pendingAdd;
              if (nextQ > maxHubQ) {
                city.hubPendingCash *= maxHubQ / nextQ;
              }
              city.analytics.lineEarnings[line.id] =
                (city.analytics.lineEarnings[line.id] ?? 0) + pendingAdd;
              if (!Array.isArray(line.recentEarnings)) line.recentEarnings = [];
              line.recentEarnings.push({ tSec: state.simTimeSec, amount: pendingAdd });
              events.push({ kind: 'fare-cleared', amount: Math.round(pendingAdd), pos: st.pos });
            }
          } else if (v.passengers > 0) {
            let unloadFrac = 0.4;
            let stopMult = 1.0;

            if (isTerminus) {
              unloadFrac = 1.0;
              stopMult = icMult > 1.0 ? icBoost : 1.0;
            } else if (st.isInternationalGateway && gwLvl >= 1) {
              unloadFrac = 0.72;
              stopMult = (1 + gwLvl * 0.25) * (icMult > 1.0 ? icBoost : 1.0);
            } else if (icMult > 1.0) {
              unloadFrac = 0.55;
              stopMult = icBoost;
            }

            const alighted =
              unloadFrac >= 0.99 ? v.passengers : Math.min(v.passengers, Math.ceil(v.passengers * unloadFrac));
            if (alighted > 0) {
              v.passengers = Math.max(0, v.passengers - alighted);
              const fareEarn = alighted * lineFare * stopMult;
              if (fareEarn > 0) {
                city.cash += fareEarn;
                city.lifetimeCashEarned += fareEarn;
                city.lifetimeRiders += alighted;
                tickCashEarned += fareEarn;
                tickRidersCompleted += alighted;
                city.analytics.lineEarnings[line.id] =
                  (city.analytics.lineEarnings[line.id] ?? 0) + fareEarn;
                if (!Array.isArray(line.recentEarnings)) line.recentEarnings = [];
                line.recentEarnings.push({ tSec: state.simTimeSec, amount: fareEarn });
                if (isTerminus || st.isInternationalGateway) {
                  events.push({ kind: 'fare-cleared', amount: Math.round(fareEarn), pos: st.pos });
                }
              }
            }
          }
        }
      }
    }
  }

  const hubMgrFinal = getHubManagerPassive(city);
  city.hubCapacity = Math.round((120 + (city.hubLevel - 1) * 50) * capMpMult * hubMgrFinal.capMult);
  const maxHubQFinal = city.hubCapacity * 2.5;
  if (city.hubQueue > maxHubQFinal) {
    city.hubPendingCash = (city.hubPendingCash ?? 0) * (maxHubQFinal / city.hubQueue);
    city.hubQueue = maxHubQFinal;
  }
  const hubRatePerSec =
    (48 / 60) *
    hubLevelMult *
    hubMgrFinal.clearMult *
    (kenjiActive ? 2.0 : 1.0) *
    surgeSpeedBoost;
  const prevHubQ = city.hubQueue;
  const cleared = Math.min(prevHubQ, hubRatePerSec * dt);
  if (cleared > 0 && prevHubQ > 0) {
    const frac = Math.min(1, cleared / prevHubQ);
    const earned = (city.hubPendingCash ?? 0) * frac;
    city.hubQueue = Math.max(0, prevHubQ - cleared);
    city.hubPendingCash = Math.max(0, (city.hubPendingCash ?? 0) - earned);
    if (earned > 0) {
      city.cash += earned;
      city.lifetimeCashEarned += earned;
      tickCashEarned += earned;
    }
    city.lifetimeRiders += cleared;
    tickRidersCompleted += cleared;
  }

  // Update per-line rolling 15s $/min rate
  const cutoffSec = state.simTimeSec - 15;
  for (const line of city.lines) {
    if (!Array.isArray(line.recentEarnings)) {
      line.recentEarnings = [];
      line.cashPerMin = 0;
      continue;
    }
    const kept = line.recentEarnings.filter((e) => e.tSec >= cutoffSec);
    line.recentEarnings = kept;
    const sum15s = kept.reduce((s, e) => s + e.amount, 0);
    line.cashPerMin = Math.round((sum15s / 15) * 60);
  }

  // Push exact rolling 15s income ledger for honest HUD $/s
  if (!Array.isArray(city.incomeLedger)) city.incomeLedger = [];
  city.incomeLedger.push({ dt, cash: tickCashEarned, riders: tickRidersCompleted });
  let ledgerDt = city.incomeLedger.reduce((s, e) => s + e.dt, 0);
  while (ledgerDt > 15 && city.incomeLedger.length > 1) {
    const dropped = city.incomeLedger.shift()!;
    ledgerDt -= dropped.dt;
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
  state.maxSeenUtcMs = Math.max(state.maxSeenUtcMs ?? 0, nowMs);
  ensureDailyContracts(state, nowMs);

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

export function changeLineMode(
  state: GameState,
  lineId: string,
  targetMode: TransitMode
): { ok: boolean; reason?: string; cost: number; events: SimEvent[] } {
  const company = state.company;
  const city = state.cities[state.activeCityId];
  const def = getCityDef(state.activeCityId);
  const line = city.lines.find((l) => l.id === lineId);
  if (!company || !line) return { ok: false, reason: 'Line not found', cost: 0, events: [] };
  if (targetMode === line.mode) return { ok: false, reason: 'Already using this mode', cost: 0, events: [] };
  if (!(company.unlockedTechModes ?? ['bus']).includes(targetMode)) {
    return { ok: false, reason: `Unlock ${MODE_META[targetMode].label} in Research first`, cost: 0, events: [] };
  }

  const stops = line.stopIds
    .map((id) => city.stations.find((s) => s.id === id))
    .filter((s): s is StationState => Boolean(s));

  if (targetMode === 'ferry') {
    const nonDock = stops.find((s) => !s.isDock && !s.isHub);
    if (nonDock || stops.some((s) => s.isHub)) {
      return { ok: false, reason: 'Ferry lines require waterfront dock stops only (no Hub/land stops)', cost: 0, events: [] };
    }
  } else if (line.mode === 'ferry') {
    if (stops.some((s) => s.isDock)) {
      return { ok: false, reason: 'Cannot convert waterfront ferry docks to a land transit line', cost: 0, events: [] };
    }
  }

  for (const st of stops) {
    if (st.isHub || st.isInternationalGateway) continue;
    const d = findDistrictAt(def, st.pos);
    const banned = checkDistrictModeRestriction(d, targetMode);
    if (banned) return { ok: false, reason: banned, cost: 0, events: [] };
  }

  const nonHubStops = stops.filter((s) => !s.isHub).length;
  const unlockedSet = new Set(company.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const candidates = getVariantsForMode(targetMode).filter(
    (v) => (v.starterUnlocked || unlockedSet.has(v.id)) && v.maxStops >= nonHubStops
  );
  if (candidates.length === 0) {
    return {
      ok: false,
      reason: `No unlocked ${MODE_META[targetMode].shortLabel} model supports ${nonHubStops} stops`,
      cost: 0,
      events: [],
    };
  }
  const newVariant = candidates.sort((a, b) => b.capacity - a.capacity)[0];
  const cost = getLineModeChangeCost(line, targetMode, city, company);
  if (city.cash < cost) {
    return { ok: false, reason: `Need ${formatMoney(cost)} to convert ${line.code}`, cost, events: [] };
  }

  city.cash -= cost;
  line.mode = targetMode;
  line.variantId = newVariant.id;
  line.segmentWaypoints = {};
  if (!MODE_META[targetMode].isSurfaceRoad) {
    line.upgrades.lanes = 0;
  } else {
    for (const st of stops) {
      if (st.isHub || st.isInternationalGateway || st.isDock) continue;
      const snap = snapStationToRoadside(def, st.pos, 110);
      if (snap.snapped && snap.roadSnapPos) {
        st.pos = snap.pos;
        st.roadSnapPos = snap.roadSnapPos;
      }
    }
  }

  for (const v of city.vehicles) {
    if (v.lineId !== line.id) continue;
    v.mode = targetMode;
    v.variantId = newVariant.id;
    v.passengers = Math.min(v.passengers, newVariant.capacity);
    v.segmentProgress = Math.max(0, Math.min(0.95, v.segmentProgress));
    v.dwellTimer = 0;
  }

  rebuildAllLines(def, city);
  recomputeCityTelemetry(city, company);
  return {
    ok: true,
    cost,
    events: [
      {
        kind: 'upgrade',
        message: `${line.code} converted to ${MODE_META[targetMode].label} (${newVariant.name})`,
      },
    ],
  };
}

export function simulateOffline(
  state: GameState,
  elapsedSeconds: number,
  nowMs: number = Date.now()
): OfflineReport | null {
  if (!state.company || elapsedSeconds < 45) return null;
  const capSec = getOfflineCapSeconds(state.company);
  const capped = capSec === null ? elapsedSeconds : Math.min(capSec, elapsedSeconds);
  const wasCapped = capSec !== null && elapsedSeconds > capSec;
  const offlineMult = getMasterplanBonus(state.company, 'night-shift', 0.15);
  const report: OfflineReport = {
    elapsedSec: capped,
    capSec,
    wasCapped,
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
    city.surgeHoldElapsedSec = 0;
    city.surgeBoostPct = 0;
    city.surgeMultiplier = 1;
    city.surgeEnergy = getMaxSurgeEnergy(state.company);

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
  nowMs: number = Date.now(),
  snapToRoad = true
): { ok: boolean; reason?: string; stationId?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const evalRes = evaluateStationPlacement(cityDef, city, worldX, worldY, preferredLineId, undefined, snapToRoad);

  if (!evalRes.valid) return { ok: false, reason: evalRes.reason ?? 'Invalid location', events };
  const line = city.lines.find((l) => l.id === evalRes.targetLineId);
  if (!line) return { ok: false, reason: 'No active corridor', events };

  city.cash -= evalRes.cost;
  city.stationsPlacedCount += 1;

  const existingNames = new Set(city.stations.map((s) => s.name));
  const newName = generateStationName(evalRes.districtName, existingNames, line.mode);
  const capMpMult = getMasterplanBonus(state.company, 'platform-cap', 0.2);

  const st: StationState = {
    id: makeStationId(city, 'stop'),
    name: newName,
    districtId: evalRes.districtId ?? cityDef.hubDistrictId,
    districtName: evalRes.districtName,
    pos: evalRes.snappedPos,
    roadSnapPos: evalRes.roadSnapPos,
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
  const stDistrict = cityDef.districts.find((d) => d.id === st.districtId) ?? findDistrictAt(cityDef, st.pos);
  const modeBan = checkDistrictModeRestriction(stDistrict, line.mode);
  if (modeBan) {
    return { ok: false, reason: modeBan, events: [] };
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
  worldY: number,
  snapToRoad = true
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
    stationId,
    snapToRoad
  );
  if (!evalRes.valid) return { ok: false, reason: evalRes.reason ?? 'Invalid relocation spot', events };

  const prevDistrictId = st.districtId;
  const prevName = st.name;
  city.cash -= evalRes.cost;
  st.pos = evalRes.snappedPos;
  st.roadSnapPos = evalRes.roadSnapPos;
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

  const refund = roundNiceCost(Math.max(80, st.buildCostPaid * 0.5));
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
  const capMpMult = getMasterplanBonus(state.company, 'platform-cap', 0.2);

  if (stage === 'concourse') {
    city.concourseLevel += 1;
    const capMult = (1 + (city.concourseLevel - 1) * 0.25) * capMpMult;
    for (const s of city.stations) {
      if (!s.isHub) {
        const baseCap = s.isInternationalGateway
          ? 92 + (city.gatewayLevel ?? 0) * 28
          : 46;
        s.capacity = Math.round(
          (baseCap + s.localBoostLevel * 16 + (s.interchangeLevel ?? 0) * 20) * capMult
        );
      }
    }
  } else if (stage === 'fleet') {
    city.fleetLevel += 1;
  } else {
    city.hubLevel += 1;
    city.hubCapacity = Math.round((120 + (city.hubLevel - 1) * 50) * capMpMult);
    const prevQ = city.hubQueue;
    const flush = Math.min(prevQ, 20);
    if (flush > 0 && prevQ > 0) {
      const frac = Math.min(1, flush / prevQ);
      const payout = (city.hubPendingCash ?? 0) * frac;
      city.hubQueue = Math.max(0, prevQ - flush);
      city.hubPendingCash = Math.max(0, (city.hubPendingCash ?? 0) - payout);
      city.cash += payout;
      city.lifetimeCashEarned += payout;
      city.lifetimeRiders += flush;
    }
  }

  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'upgrade', message: `${stage.toUpperCase()} Lv ${level + 1}` });
  return { ok: true, events };
}

export function rebalanceLineVehicles(city: CityState, line: TransitLineState): void {
  const vehs = city.vehicles.filter((v) => v.lineId === line.id);
  const n = vehs.length;
  if (n <= 1) return;
  const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
  const lens = line.offsetPolyline.length >= 2 ? line.offsetSegmentLengths : line.segmentLengths;
  const total = line.offsetPolyline.length >= 2 ? line.offsetTotalLength : line.totalLength;
  if (poly.length < 2) return;
  const isLoop = Boolean(line.isLoop && line.stopIds.length >= 3);
  for (let i = 0; i < n; i++) {
    const v = vehs[i];
    const targetProg = isLoop ? i / n : (i + 0.5) / n;
    v.segmentProgress = Math.max(0.02, Math.min(0.98, targetProg));
    v.direction = isLoop ? 1 : i % 2 === 0 ? 1 : -1;
    v.dwellTimer = 0;
    v.pendingBoard = false;
    v.atStationId = null;
    v.headwayPaceSec = 0;
    v.headwaySpeedMult = 1;
    const sampled = samplePolyline(poly, lens, total, v.segmentProgress);
    v.pos = sampled.pos;
    v.angle = sampled.angle + (v.direction === -1 ? Math.PI : 0);
    v.segmentIndex = sampled.segmentIndex;
  }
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
  const cap = getLineVehicleCap(line, state.company, city);
  if (existingOnLine >= cap) {
    return {
      ok: false,
      reason: `${line.code} fleet cap reached (${existingOnLine}/${cap}). Upgrade Line Bays or R&D.`,
      events,
    };
  }
  const modeBays = getModeDepotCapacity(city, state.company, line.mode);
  const modeVehCount = city.vehicles.filter((v) => v.mode === line.mode).length;
  const overBaysAfter = modeVehCount >= modeBays;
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
  let startProgress = 0.08;
  if (spawnStationId) {
    const sp = findStopProgresses(line, city.stations).find((p) => p.stationId === spawnStationId);
    if (sp) startProgress = sp.progress;
  }
  const sampled = samplePolyline(poly, lens, total, startProgress);
  const id = makeVehicleId(city);
  const dir: 1 | -1 = line.isLoop ? 1 : startProgress > 0.7 ? -1 : 1;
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
    serviceState: 'active',
    atStationId: null,
    pos: sampled.pos,
    angle: sampled.angle + (dir === -1 ? Math.PI : 0),
    lastBoardedCount: 0,
    lastBoardedTick: 0,
  });
  if (overBaysAfter) {
    events.push({
      kind: 'notice',
      message:
        modeBays === 0
          ? `No ${MODE_DEPOT_META[line.mode].name} yet — unit wears faster & can't rest`
          : `Over ${MODE_DEPOT_META[line.mode].shortName} bays (${modeVehCount + 1}/${modeBays}) — excess units wear 1.5× faster`,
    });
  }

  // Equally distribute all vehicles on the line so multiple buys never stack together
  if (spawnStationId) {
    // Spawn at chosen station and smoothly pace existing/new vehicles for ~2.5s
    const lineVehs = city.vehicles.filter((v) => v.lineId === line.id);
    const n = lineVehs.length;
    if (n > 1) {
      for (let i = 0; i < n; i++) {
        lineVehs[i].headwayPaceSec = 2.5;
        lineVehs[i].headwaySpeedMult = 0.72 + (i / Math.max(1, n - 1)) * 0.56;
      }
      rebalanceLineVehicles(city, line);
    }
  } else {
    rebalanceLineVehicles(city, line);
  }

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
  rebalanceLineVehicles(city, line);
  city.cash += refund;
  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'vehicle-sold', message: `Retired 1 unit from ${line.code} (+$${refund})`, amount: refund, pos: victim.pos });
  return { ok: true, refund, events };
}

export function setLineVariant(
  state: GameState,
  lineId: string,
  variantId: string
): { ok: boolean; reason?: string; cost?: number; events: SimEvent[] } {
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
  const switchCost = getVariantSwitchCost(city, line, variant.id);
  if (city.cash < switchCost) {
    return { ok: false, reason: `Need ${formatMoney(switchCost)} to switch fleet to ${variant.name}`, cost: switchCost, events: [] };
  }
  city.cash -= switchCost;
  const vStats = getVariantEffectiveStats(variant, state.company);
  line.variantId = variant.id;
  for (const v of city.vehicles) {
    if (v.lineId === line.id) {
      v.variantId = variant.id;
      v.reliability = vStats.reliability;
      v.passengers = Math.min(v.passengers, getLineEffectiveCapacity(line, variant.capacity, state.company));
    }
  }
  recomputeCityTelemetry(city, state.company);
  const costNote = switchCost > 0 ? ` (-${formatMoney(switchCost)})` : ' (Free)';
  return { ok: true, cost: switchCost, events: [{ kind: 'upgrade', message: `${line.code} fleet → ${variant.name}${costNote}` }] };
}

export function setModeFarePrice(
  state: GameState,
  mode: TransitMode,
  price: number
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const preset = MODE_FARE_PRESETS[mode];
  if (!preset || !preset.prices.includes(price)) {
    return { ok: false, reason: 'Invalid fare tier', events: [] };
  }
  if (!city.modeFarePrices) city.modeFarePrices = createDefaultModeFarePrices();
  city.modeFarePrices[mode] = price;
  recomputeStationDemands(city, getCityDef(state.activeCityId));
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: `${MODE_META[mode].shortLabel} fare set to $${price}` }],
  };
}

export function unlockDistrict(
  state: GameState,
  districtId: string,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const district = cityDef.districts.find((d) => d.id === districtId);
  if (!district) return { ok: false, reason: 'District not found', events: [] };
  if (!Array.isArray(city.unlockedDistrictIds)) city.unlockedDistrictIds = [];
  if (city.unlockedDistrictIds.includes(districtId)) return { ok: true, events: [] };
  if (!isDistrictUnlockable(cityDef, city, districtId).ok) {
    const adjNames = (district.adjacentDistrictIds ?? [])
      .map((id) => cityDef.districts.find((d) => d.id === id)?.name)
      .filter(Boolean)
      .join(', ');
    return {
      ok: false,
      reason: adjNames
        ? `Unlock an adjacent district first (${adjNames})`
        : `Unlock an adjacent district first`,
      events: [],
    };
  }
  if (city.cash < district.unlockCost) {
    return { ok: false, reason: `Need $${district.unlockCost.toLocaleString()} to unlock ${district.name}`, events: [] };
  }
  city.cash -= district.unlockCost;
  city.unlockedDistrictIds.push(districtId);
  recomputeStationDemands(city, cityDef);
  recomputeCityTelemetry(city, state.company);
  pushGazette(
    city,
    buildDistrictUnlockedArticle(
      city.cityId,
      city.gazetteEdition + 1,
      state.company?.name ?? 'Transit Authority',
      district.name,
      nowMs
    )
  );
  return {
    ok: true,
    events: [{ kind: 'district-unlocked', message: `Unlocked ${district.name}!`, pos: district.labelPos }],
  };
}

export function unlockTechMode(
  state: GameState,
  mode: TransitMode,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const company = state.company;
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  if (!company) return { ok: false, reason: 'No company', events: [] };
  if (!Array.isArray(company.unlockedTechModes)) company.unlockedTechModes = ['bus'];
  if (company.unlockedTechModes.includes(mode)) return { ok: true, events: [] };
  const cost = MODE_TECH_UNLOCK[mode];
  if (company.blueprints < cost.bp) {
    return { ok: false, reason: `Need ${cost.bp} BP`, events: [] };
  }
  if (city.cash < cost.cash) {
    return { ok: false, reason: `Need $${cost.cash.toLocaleString()}`, events: [] };
  }
  company.blueprints -= cost.bp;
  city.cash -= cost.cash;
  company.unlockedTechModes.push(mode);
  if (!city.unlockedModes.includes(mode)) city.unlockedModes.push(mode);
  recomputeCityTelemetry(city, company);
  pushGazette(
    city,
    buildModeUnlockedArticle(
      city.cityId,
      city.gazetteEdition + 1,
      company.name,
      cityDef.name,
      MODE_META[mode].label,
      nowMs
    )
  );
  return {
    ok: true,
    events: [{ kind: 'mode-unlocked', message: `Researched ${MODE_META[mode].label}! Create a line on the map.` }],
  };
}

export function setLineCode(
  state: GameState,
  lineId: string,
  rawNumber: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  const code = rawNumber.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 10);
  if (!code) return { ok: false, reason: 'Enter letters or numbers', events: [] };
  if (city.lines.some((l) => l.id !== lineId && l.code.toUpperCase() === code)) {
    return { ok: false, reason: `Line ${code} already exists`, events: [] };
  }
  line.code = code;
  line.name = code;
  return { ok: true, events: [{ kind: 'upgrade', message: `Line renamed to ${code}` }] };
}

export function createLineWithStops(
  state: GameState,
  opts: {
    mode: TransitMode;
    code?: string;
    color?: string;
    stops: DraftLineStop[];
  },
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; lineId?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const company = state.company;
  const { mode, stops } = opts;
  if (!company?.unlockedTechModes?.includes(mode)) {
    return { ok: false, reason: `Research ${MODE_META[mode].label} in R&D first`, events: [] };
  }
  if (city.lines.filter((l) => l.mode === mode).length >= MAX_LINES_PER_MODE) {
    return { ok: false, reason: `Max ${MAX_LINES_PER_MODE} ${MODE_META[mode].label} lines reached`, events: [] };
  }
  if (stops.length < 2) {
    return { ok: false, reason: 'Select or place at least 2 stops', events: [] };
  }

  const meta = MODE_META[mode];
  const existingModeCount = city.lines.filter((l) => l.mode === mode).length;
  const fallbackCode = `${meta.codePrefix}${existingModeCount + 1}`;
  const rawCode = (opts.code ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 10);
  const code = rawCode || fallbackCode;
  if (city.lines.some((l) => l.code.toUpperCase() === code)) {
    return { ok: false, reason: `Line ${code} already exists`, events: [] };
  }

  const newStopEntries = stops.filter((s) => !s.stationId);
  const lineFee = getNewLineCost(city, mode);
  let newStopsCost = 0;
  for (let i = 0; i < newStopEntries.length; i++) {
    newStopsCost += roundNiceCost(UPGRADE_COSTS.stationBase * Math.pow(UPGRADE_COSTS.stationScale, city.stationsPlacedCount + i));
  }
  const totalCost = lineFee + newStopsCost;
  if (city.cash < totalCost) {
    return { ok: false, reason: `Need $${totalCost.toLocaleString()}`, events: [] };
  }

  // Validate stops (dock/land separation, unlocked districts, solid land, spacing, maxStops)
  const unlockedSet = new Set(city.unlockedDistrictIds ?? []);
  const modeVariants = getVariantsForMode(mode);
  const unlockedVars = new Set(company.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const defaultVariant = modeVariants.find((v) => unlockedVars.has(v.id)) ?? modeVariants[0];
  const resolvedPositions: Vec2[] = [];
  let nonHubCount = 0;

  for (const ds of stops) {
    if (ds.stationId) {
      const existingSt = city.stations.find((s) => s.id === ds.stationId);
      if (!existingSt) return { ok: false, reason: 'Selected station no longer exists', events: [] };
      if (mode === 'ferry' && !existingSt.isDock) {
        return { ok: false, reason: 'Ferry lines can only use waterfront docks', events: [] };
      }
      if (mode !== 'ferry' && existingSt.isDock) {
        return { ok: false, reason: 'Land lines cannot use ferry docks', events: [] };
      }
      const exDist = cityDef.districts.find((d) => d.id === existingSt.districtId) ?? findDistrictAt(cityDef, existingSt.pos);
      const exBan = checkDistrictModeRestriction(exDist, mode);
      if (exBan) return { ok: false, reason: exBan, events: [] };
      if (!existingSt.isHub) nonHubCount += 1;
      resolvedPositions.push(existingSt.pos);
    } else {
      let checkPos = ds.pos;
      if (mode === 'ferry') {
        const shore = snapToShoreline(cityDef, ds.pos);
        if (shore.snapDist > 180) return { ok: false, reason: 'Place ferry docks along a coast, lake, or river bank', events: [] };
        checkPos = shore.pos;
      } else if (findLandPolygonIndex(cityDef, ds.pos) === -1) {
        return { ok: false, reason: 'Stations must be placed on solid land', events: [] };
      }
      const distDef = findDistrictAt(cityDef, checkPos);
      if (distDef && !unlockedSet.has(distDef.id)) {
        return { ok: false, reason: `Unlock ${distDef.name} first`, events: [] };
      }
      const newBan = checkDistrictModeRestriction(distDef, mode);
      if (newBan) return { ok: false, reason: newBan, events: [] };
      const tooCloseExisting = city.stations.some((s) => dist(s.pos, checkPos) < MIN_STATION_SPACING);
      const tooCloseDraft = resolvedPositions.some((p) => dist(p, checkPos) < MIN_STATION_SPACING);
      if (tooCloseExisting || tooCloseDraft) {
        return { ok: false, reason: 'Stops are too close together', events: [] };
      }
      nonHubCount += 1;
      resolvedPositions.push(checkPos);
    }
  }

  if (nonHubCount > defaultVariant.maxStops) {
    return { ok: false, reason: `${defaultVariant.name} supports up to ${defaultVariant.maxStops} stops`, events: [] };
  }

  const color = opts.color && /^#[0-9a-fA-F]{6}$/.test(opts.color) ? opts.color : meta.color;
  const lineId = makeLineId(city, mode, existingModeCount + 1);
  const existingNames = new Set(city.stations.map((s) => s.name));
  const capMpMult = getMasterplanBonus(company, 'platform-cap', 0.2);

  const uniqueExistingCount = new Set(stops.filter((s) => s.stationId).map((s) => s.stationId)).size;
  if (uniqueExistingCount + newStopEntries.length < 2) {
    return { ok: false, reason: 'Pick at least 2 distinct stops', events: [] };
  }

  const stopIds: string[] = [];
  let newStopIdx = 0;
  for (let i = 0; i < stops.length; i++) {
    const ds = stops[i];
    if (ds.stationId) {
      if (!stopIds.includes(ds.stationId)) stopIds.push(ds.stationId);
      continue;
    }
    const pos = resolvedPositions[i];
    const paidCost = roundNiceCost(
      UPGRADE_COSTS.stationBase * Math.pow(UPGRADE_COSTS.stationScale, city.stationsPlacedCount + newStopIdx)
    );
    newStopIdx += 1;
    const distDef = findDistrictAt(cityDef, pos);
    const stName =
      ds.name && !existingNames.has(ds.name)
        ? ds.name
        : generateStationName(distDef?.name ?? code, existingNames, mode);
    existingNames.add(stName);
    const st: StationState = {
      id: makeStationId(city, mode === 'ferry' ? 'dock' : 'st'),
      name: stName,
      districtId: distDef?.id ?? cityDef.hubDistrictId,
      districtName: distDef?.name ?? 'District',
      pos: { x: Math.round(pos.x), y: Math.round(pos.y) },
      isHub: false,
      lineId,
      queue: 4,
      capacity: Math.round(46 * (1 + (city.concourseLevel - 1) * 0.2) * capMpMult),
      baseDemandPerMin: Math.round((distDef?.demandDensity ?? 1.15) * 14 * 10) / 10,
      effectiveDemandPerMin: 14,
      catchmentRadius: CATCHMENT_RADIUS,
      alertLevel: 'nominal',
      crisisTimer: 0,
      crisisActive: false,
      finePerSec: 0,
      localBoostLevel: 0,
      buildCostPaid: paidCost,
      isDock: mode === 'ferry',
      isMetroPortal: mode === 'metro',
    };
    city.stations.push(st);
    city.stationsPlacedCount += 1;
    stopIds.push(st.id);
  }

  city.cash -= totalCost;
  if (!city.unlockedModes.includes(mode)) city.unlockedModes.push(mode);

  const line: TransitLineState = {
    id: lineId,
    code,
    name: code,
    mode,
    color,
    variantId: defaultVariant.id,
    scheduleMatrix: createDefaultScheduleMatrix(),
    schedulePreset: 'balanced',
    recentEarnings: [],
    cashPerMin: 0,
    isLoop: false,
    loadFactor: 0.25,
    stopIds,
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
  const sampled = samplePolyline(poly, lens, total, 0.2);
  city.vehicles.push({
    id: makeVehicleId(city),
    lineId,
    mode,
    variantId: defaultVariant.id,
    segmentIndex: sampled.segmentIndex,
    segmentProgress: 0.2,
    direction: 1,
    passengers: 0,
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

  recomputeCityTelemetry(city, company);
  pushGazette(
    city,
    buildStationOpenedArticle(
      city.cityId,
      city.gazetteEdition + 1,
      company.name,
      `Line ${code}`,
      cityDef.name,
      nowMs
    )
  );
  return {
    ok: true,
    lineId,
    events: [{ kind: 'line-created', message: `Opened ${code} (${stopIds.length} stops)` }],
  };
}

export function claimContract(
  state: GameState,
  contractId: string,
  nowMs: number = Date.now()
): { ok: boolean; events: SimEvent[] } {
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
  ct.claimed = true;

  const events: SimEvent[] = [
    {
      kind: 'contract-claimed',
      message: `Daily Contract +$${ct.rewardCash.toLocaleString()} · +${ct.rewardBlueprints} BP`,
      amount: ct.rewardCash,
    },
  ];
  checkAchievements(state, events, nowMs);
  recomputeCityTelemetry(city, company);
  return { ok: true, events };
}

export function claimAllContracts(
  state: GameState,
  nowMs: number = Date.now()
): { ok: boolean; count: number; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const company = state.company;
  if (!company) return { ok: false, count: 0, events: [] };
  const readyIds = city.contracts.filter((c) => c.completed && !c.claimed).map((c) => c.id);
  let totalCash = 0;
  let totalBp = 0;
  let count = 0;
  for (const id of readyIds) {
    const res = claimContract(state, id, nowMs);
    if (res.ok) {
      count += 1;
      for (const ev of res.events) {
        if (ev.kind === 'contract-claimed' && ev.amount) totalCash += ev.amount;
        if (ev.kind === 'contract-claimed') {
          const m = ev.message?.match(/\+(\d+)\s*BP/);
          if (m) totalBp += Number(m[1]);
        }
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
        message: `Claimed ${count} daily contracts · +$${totalCash.toLocaleString()} · +${totalBp} BP`,
        amount: totalCash,
      },
    ],
  };
}

export function claimDailySweepBonus(
  state: GameState,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const company = state.company;
  const city = state.cities[state.activeCityId];
  if (!company || !city) return { ok: false, reason: 'No active city', events: [] };
  const today = getLocalDateKey(nowMs);
  if (company.dailySweepClaimedDate === today) {
    return { ok: false, reason: 'Already claimed today', events: [] };
  }
  const allClaimed =
    city.contracts.length >= 4 && city.contracts.every((c) => c.dateKey === today && c.claimed);
  if (!allClaimed) {
    return { ok: false, reason: 'Claim all 4 Daily Contracts first', events: [] };
  }
  company.dailySweepClaimedDate = today;
  city.cash += DAILY_SWEEP_BONUS.cash;
  city.lifetimeCashEarned += DAILY_SWEEP_BONUS.cash;
  company.blueprints += DAILY_SWEEP_BONUS.bp;
  company.totalBlueprintsEarned += DAILY_SWEEP_BONUS.bp;
  recomputeCityTelemetry(city, company);
  return {
    ok: true,
    events: [
      {
        kind: 'contract-claimed',
        message: `Daily Sweep Bonus! +$${DAILY_SWEEP_BONUS.cash.toLocaleString()} · +${DAILY_SWEEP_BONUS.bp} BP`,
        amount: DAILY_SWEEP_BONUS.cash,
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

export function hireDispatcher(
  state: GameState,
  dispatcherId: DispatcherDef['id']
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const def = DISPATCHERS.find((d) => d.id === dispatcherId);
  const rt = city.dispatchers.find((d) => d.id === dispatcherId);
  if (!def || !rt) return { ok: false, reason: 'Crew member unavailable', events: [] };
  if (rt.hired) return { ok: true, events: [] };
  if (city.cash < def.hireCost) {
    return { ok: false, reason: `Need $${def.hireCost.toLocaleString()} to hire ${def.name}`, events: [] };
  }
  city.cash -= def.hireCost;
  rt.hired = true;
  rt.level = 1;
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [{ kind: 'dispatcher', message: `Hired ${def.name}!` }] };
}

export function upgradeDispatcher(
  state: GameState,
  dispatcherId: DispatcherDef['id']
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const def = DISPATCHERS.find((d) => d.id === dispatcherId);
  const rt = city.dispatchers.find((d) => d.id === dispatcherId);
  if (!def || !rt) return { ok: false, reason: 'Crew member unavailable', events: [] };
  if (!rt.hired) return { ok: false, reason: `Hire ${def.name} first`, events: [] };
  const lvl = Math.max(1, rt.level ?? 1);
  if (lvl >= MAX_DISPATCHER_LEVEL) {
    return { ok: false, reason: `${def.name} is at max level`, events: [] };
  }
  const cost = getDispatcherUpgradeCost(def, lvl);
  if (city.cash < cost) {
    return { ok: false, reason: `Need $${cost.toLocaleString()}`, events: [] };
  }
  city.cash -= cost;
  rt.level = lvl + 1;
  city.totalUpgradesPurchased += 1;
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [{ kind: 'dispatcher', message: `${def.name} promoted to Lv ${rt.level}` }] };
}

export function upgradeInterchange(
  state: GameState,
  stationId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  if (getLinesServingStation(city, stationId).length < 2) {
    return { ok: false, reason: 'Connect at least 2 lines to unlock transfer bonuses', events: [] };
  }
  const res = boostStationPlatform(state, stationId);
  return { ok: res.ok, reason: res.reason, events: res.events };
}

export function triggerDispatcher(
  state: GameState,
  dispatcherId: DispatcherDef['id']
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const def = DISPATCHERS.find((d) => d.id === dispatcherId);
  const rt = city.dispatchers.find((d) => d.id === dispatcherId);
  if (!def || !rt) return { ok: false, reason: 'Dispatcher unavailable', events: [] };
  if (!rt.hired) return { ok: false, reason: `Hire ${def.name} first`, events: [] };
  if (rt.activeRemainingSec > 0) return { ok: false, reason: 'Already active', events: [] };
  if (rt.cooldownRemainingSec > 0) return { ok: false, reason: `Cooling down (${Math.ceil(rt.cooldownRemainingSec)}s)`, events: [] };

  const lvl = Math.max(1, rt.level ?? 1);
  rt.activeRemainingSec = Math.round(def.durationSec * (1 + (lvl - 1) * 0.1));
  rt.cooldownRemainingSec = Math.round(def.cooldownSec * Math.max(0.55, 1 - (lvl - 1) * 0.1));
  if (def.effectKind === 'hub-lockdown') {
    for (const s of city.stations) {
      if (!s.isHub) {
        s.crisisTimer = Math.max(0, s.crisisTimer - 6);
        s.crisisActive = false;
        s.finePerSec = 0;
        if (s.alertLevel === 'crisis') s.alertLevel = 'critical';
      }
    }
  } else if (def.effectKind === 'fleet-repair-shield' || def.effectKind === 'depot-overhaul') {
    for (const v of city.vehicles) {
      v.brokenDown = false;
      v.autoRepairProgress = 0;
      v.reliability = getVariantEffectiveStats(getVariantById(v.variantId), state.company).reliability;
    }
  }
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [{ kind: 'dispatcher', message: `${def.name} deployed` }] };
}

export function setSurgeHolding(state: GameState, holding: boolean): SimEvent[] {
  const city = state.cities[state.activeCityId];
  const wasHolding = city.surgeHolding;
  city.surgeHolding = holding;
  if (!holding) {
    city.surgeHoldElapsedSec = 0;
  }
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
  if (st.localBoostLevel >= MAX_STATION_LEVEL) {
    return { ok: false, reason: `${st.name} is already at max Station Level`, cost: 0, events: [] };
  }
  const cost = getStationLevelUpgradeCost(st);
  if (city.cash < cost) return { ok: false, reason: `Need ${formatMoney(cost)}`, cost, events: [] };
  city.cash -= cost;
  st.localBoostLevel += 1;
  city.totalUpgradesPurchased += 1;
  const baseCap = st.isInternationalGateway
    ? 92 + (city.gatewayLevel ?? 0) * 28
    : 46;
  st.capacity = Math.round(
    (baseCap + st.localBoostLevel * 16 + (st.interchangeLevel ?? 0) * 20) *
      (1 + (city.concourseLevel - 1) * 0.25) *
      getMasterplanBonus(state.company, 'platform-cap', 0.2)
  );
  st.queue = Math.max(0, st.queue - 6);
  recomputeCityTelemetry(city, state.company);
  const servingCount = getLinesServingStation(city, st.id).length;
  const msg =
    servingCount >= 2
      ? `${st.name} Station Lv ${st.localBoostLevel} (+16 Cap · +12% Transfer)`
      : `${st.name} Station Lv ${st.localBoostLevel} (+16 Cap)`;
  return { ok: true, cost, events: [{ kind: 'upgrade', message: msg, pos: st.pos }] };
}


export function ensureAllRegisteredCities(state: GameState, nowMs: number = Date.now()): void {
  const companyName = state.company?.name ?? 'Transit Authority';
  for (const def of getAllCities()) {
    if (!state.cities[def.id]) {
      state.cities[def.id] = createInitialCityState(
        def,
        'bus',
        'solaris-urbino-12',
        companyName,
        false,
        nowMs
      );
      recomputeCityTelemetry(state.cities[def.id], state.company);
    }
  }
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
  state.cities[state.activeCityId].surgeHoldElapsedSec = 0;
  state.cities[state.activeCityId].surgeBoostPct = 0;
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
  ensureDailyContracts(state, nowMs);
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
  if (!Array.isArray(city.unlockedDistrictIds)) city.unlockedDistrictIds = [];
  if (!city.unlockedDistrictIds.includes(cityDef.gateway.districtId)) {
    city.unlockedDistrictIds.push(cityDef.gateway.districtId);
  }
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
  kind: 'capacity' | 'lanes' | 'depot' | 'speed' | 'dwell'
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  if (!line.upgrades) line.upgrades = createEmptyLineUpgrades();
  if (typeof line.upgrades.depot !== 'number') line.upgrades.depot = 0;
  if (typeof line.upgrades.lanes !== 'number') line.upgrades.lanes = 0;
  const maxLvl =
    kind === 'depot'
      ? MAX_LINE_DEPOT_LEVEL
      : kind === 'lanes'
        ? getMaxLineLaneLevel(state.company, line.mode)
        : MAX_LINE_CAPACITY_LEVEL;
  const curLvl = line.upgrades[kind] ?? 0;
  if (curLvl >= maxLvl) {
    if (kind === 'lanes' && MODE_META[line.mode].isSurfaceRoad && curLvl >= 2 && (state.company?.masterplanRanks?.['dedicated-lanes'] ?? 0) < 1) {
      return { ok: false, reason: 'Research Dedicated Transitways in Research for Tier 3', events: [] };
    }
    if (kind === 'lanes' && !MODE_META[line.mode].isSurfaceRoad) {
      return { ok: false, reason: `${line.code} is already grade-separated`, events: [] };
    }
    return { ok: false, reason: `${line.code} ${kind} already maxed`, events: [] };
  }
  const cost = getLineUpgradeCost(line, kind);
  if (city.cash < cost) {
    return { ok: false, reason: `Need $${cost.toLocaleString()}`, events: [] };
  }
  city.cash -= cost;
  const nextLvl = curLvl + 1;
  line.upgrades[kind] = nextLvl;
  if (kind === 'lanes' && MODE_META[line.mode].isSurfaceRoad) {
    city.sharedLaneLevel = Math.max(city.sharedLaneLevel ?? 0, nextLvl);
    for (const l of city.lines) {
      if (MODE_META[l.mode].isSurfaceRoad) {
        if (!l.upgrades) l.upgrades = createEmptyLineUpgrades();
        l.upgrades.lanes = city.sharedLaneLevel;
      }
    }
  }
  city.totalUpgradesPurchased += 1;
  recomputeCityTelemetry(city, state.company);
  const label =
    kind === 'lanes'
      ? `${LANE_TIER_META[nextLvl]?.name ?? 'Priority Lane'} (Shared)`
      : kind === 'capacity'
        ? 'Capacity'
        : kind === 'depot'
          ? 'Depot Slot'
          : kind;
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: kind === 'lanes' ? `Surface Fleet → ${label}` : `${line.code} ${label} Lv ${line.upgrades[kind]}` }],
  };
}

export function assignDispatcher(
  state: GameState,
  dispatcherId: DispatcherDef['id'],
  targetId: string | null
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const rt = city.dispatchers.find((d) => d.id === dispatcherId);
  const def = DISPATCHERS.find((d) => d.id === dispatcherId);
  if (!rt || !def) return { ok: false, events: [] };
  if (!rt.hired) return { ok: false, reason: `Hire ${def.name} first`, events: [] };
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
        : city.depots?.find((d) => d.id === targetId)?.name ??
          city.lines.find((l) => l.id === targetId)?.code ??
          'Assignment';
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

export function renameCompany(
  state: GameState,
  newName: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const company = state.company;
  if (!company) return { ok: false, reason: 'No company', events: [] };
  const cleaned = newName.trim().replace(/\s+/g, ' ').slice(0, 28);
  if (!cleaned) return { ok: false, reason: 'Enter a company name (1–28 chars)', events: [] };
  company.name = cleaned;
  return { ok: true, events: [{ kind: 'upgrade', message: `Company renamed to ${cleaned}` }] };
}

export function triggerCompanyPrestige(
  state: GameState,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; blueprintsAwarded: number; events: SimEvent[] } {
  const company = state.company;
  if (!company) return { ok: false, reason: 'No company', blueprintsAwarded: 0, events: [] };
  const status = getCompanyPrestigeStatus(state);
  if (!status.eligible) {
    return {
      ok: false,
      reason: `Requires ${status.requiredCities} cities unlocked, ${status.requiredRiders.toLocaleString()} riders, and $${status.requiredCash.toLocaleString()} earned`,
      blueprintsAwarded: 0,
      events: [],
    };
  }
  const bp = status.rewardBp;
  const nextPrestige = (company.prestigeCount ?? 0) + 1;
  company.prestigeCount = nextPrestige;
  company.blueprints += bp;
  company.totalBlueprintsEarned += bp;

  for (const def of CITY_LIST) {
    const isActive = def.id === state.activeCityId;
    const fresh = createInitialCityState(
      def,
      'bus',
      'solaris-urbino-12',
      company.name,
      isActive,
      nowMs,
      nextPrestige
    );
    state.cities[def.id] = fresh;
  }

  ensureDailyContracts(state, nowMs);
  for (const def of CITY_LIST) {
    recomputeCityTelemetry(state.cities[def.id], company);
  }

  const activeCity = state.cities[state.activeCityId];
  const activeDef = getCityDef(state.activeCityId);
  const events: SimEvent[] = [
    {
      kind: 'prestige',
      message: `Company Prestige ×${nextPrestige}! +${bp} BP · +${nextPrestige * 35}% permanent global fares`,
    },
  ];
  pushGazette(
    activeCity,
    buildCharterPrestigeArticle(activeDef.id, activeCity.gazetteEdition + 1, company.name, 'All Cities', nextPrestige, bp, nowMs)
  );
  checkAchievements(state, events, nowMs);
  return { ok: true, blueprintsAwarded: bp, events };
}

export function triggerCharterPrestige(
  state: GameState,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; blueprintsAwarded: number; events: SimEvent[] } {
  return triggerCompanyPrestige(state, nowMs);
}

export function advanceOnboarding(state: GameState): void {
  if (!state.company) return;
  state.company.onboardingStep = Math.min(3, (state.company.onboardingStep ?? 0) + 1);
}

export function dismissOnboarding(state: GameState): void {
  if (!state.company) return;
  state.company.onboardingStep = 3;
}

export function evaluateNetworkDraft(
  state: GameState,
  draft: NetworkDraft
): NetworkDraftEvaluation {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const company = state.company;
  const isNew = draft.targetLineId === 'new';
  const existingLine = isNew ? null : city.lines.find((l) => l.id === draft.targetLineId) ?? null;
  const mode: TransitMode = existingLine ? existingLine.mode : draft.mode;
  const meta = MODE_META[mode];

  const existingModeCount = city.lines.filter((l) => l.mode === mode).length;
  const fallbackCode = existingLine ? existingLine.code : `${meta.codePrefix}${existingModeCount + 1}`;
  const cleanedCode = (draft.code ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 10);
  const resolvedCode = cleanedCode || fallbackCode;

  const lineFee = isNew ? getNewLineCost(city, mode) : 0;
  let newStationsCost = 0;
  for (let i = 0; i < draft.newStations.length; i++) {
    newStationsCost += roundNiceCost(
      UPGRADE_COSTS.stationBase * Math.pow(UPGRADE_COSTS.stationScale, city.stationsPlacedCount + i)
    );
  }

  const effectiveMoves = draft.movedStations.filter((m) => {
    const orig = city.stations.find((s) => s.id === m.stationId);
    if (!orig) return false;
    return dist(orig.pos, m.pos) > 6;
  });
  const moveCount = effectiveMoves.length;
  const moveCost = moveCount * RELOCATION_COST;

  // Compute dynamic distance + elevation + mode infrastructure cost (with -45% shared corridor discount!)
  const previewStops: Vec2[] = [];
  for (const ref of draft.stopRefs) {
    const mv = draft.movedStations.find((m) => m.stationId === ref);
    if (mv) {
      previewStops.push(mv.roadSnapPos ?? mv.pos);
      continue;
    }
    const ex = city.stations.find((s) => s.id === ref);
    if (ex) {
      previewStops.push(ex.roadSnapPos ?? ex.pos);
      continue;
    }
    const ns = draft.newStations.find((n) => n.tempId === ref);
    if (ns) previewStops.push(ns.roadSnapPos ?? ns.pos);
  }

  let trackInfraCost = 0;
  let sharedDiscount = 0;
  if (previewStops.length >= 2) {
    const draftPath = buildCorridorPath(
      cityDef,
      previewStops,
      mode,
      draft.segmentWaypoints,
      Boolean(draft.isLoop && previewStops.length >= 3)
    );
    const newInfra = computeCorridorInfraCost(
      cityDef,
      city,
      mode,
      draftPath.polyline,
      existingLine?.id
    );
    if (isNew || !existingLine) {
      trackInfraCost = newInfra.finalCost;
      sharedDiscount = newInfra.sharedDiscount;
    } else {
      const oldInfra = computeCorridorInfraCost(
        cityDef,
        city,
        existingLine.mode,
        existingLine.polyline,
        existingLine.id
      );
      trackInfraCost = Math.max(0, newInfra.finalCost - oldInfra.finalCost);
      sharedDiscount = Math.max(0, newInfra.sharedDiscount - oldInfra.sharedDiscount);
    }
  }

  const totalCost = lineFee + newStationsCost + moveCost + trackInfraCost;
  const canAfford = city.cash >= totalCost;

  const modeVariants = getVariantsForMode(mode);
  const unlockedVars = new Set(company?.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const variant = existingLine
    ? getVariantById(existingLine.variantId)
    : modeVariants.find((v) => unlockedVars.has(v.id)) ?? modeVariants[0];
  const maxStops = variant.maxStops;

  let liveNonHubStops = 0;
  const seenCountRefs = new Set<string>();
  for (const ref of draft.stopRefs) {
    if (seenCountRefs.has(ref)) continue;
    seenCountRefs.add(ref);
    const ex = city.stations.find((s) => s.id === ref);
    if (!ex || !ex.isHub) liveNonHubStops += 1;
  }

  const fail = (
    reason: string,
    extra?: { lockedDistrictId?: string; lockedDistrictName?: string; lockedDistrictCost?: number }
  ): NetworkDraftEvaluation => ({
    valid: false,
    reason,
    canAfford,
    totalCost,
    lineFee,
    newStationsCost,
    moveCost,
    moveCount,
    trackInfraCost,
    sharedDiscount,
    resolvedCode,
    nonHubStops: liveNonHubStops,
    maxStops,
    ...extra,
  });

  if (isNew) {
    if (!company?.unlockedTechModes?.includes(mode)) {
      return fail(`Research ${meta.label} in R&D first`);
    }
    if (existingModeCount >= MAX_LINES_PER_MODE) {
      return fail(`Max ${MAX_LINES_PER_MODE} ${meta.label} lines reached`);
    }
  } else if (!existingLine) {
    return fail('Target line no longer exists');
  }

  if (city.lines.some((l) => l.id !== draft.targetLineId && l.code.toUpperCase() === resolvedCode)) {
    return fail(`Line ${resolvedCode} already exists`);
  }

  const unlockedSet = new Set(city.unlockedDistrictIds ?? []);
  const movedMap = new Map<string, Vec2>();
  for (const m of effectiveMoves) movedMap.set(m.stationId, m.pos);

  // Build list of final positions for all existing stations (with moves applied)
  const finalExistingPos = new Map<string, Vec2>();
  for (const st of city.stations) {
    finalExistingPos.set(st.id, movedMap.get(st.id) ?? st.pos);
  }

  // Validate moves
  for (const m of effectiveMoves) {
    const st = city.stations.find((s) => s.id === m.stationId);
    if (!st) return fail('Moved station not found');
    if (st.isHub || st.isInternationalGateway) {
      return fail('Hub and Gateway cannot be moved');
    }
    let checkPos = m.pos;
    if (st.isDock) {
      const shore = snapToShoreline(cityDef, m.pos);
      if (shore.snapDist > 180) return fail('Keep ferry docks along a coast, lake, or river bank');
      checkPos = shore.pos;
    } else if (findLandPolygonIndex(cityDef, m.pos) === -1) {
      return fail(`${st.name} must stay on solid land`);
    }
    const distDef = findDistrictAt(cityDef, checkPos);
    if (distDef && !unlockedSet.has(distDef.id)) {
      return fail(`Unlock ${distDef.name} first`, {
        lockedDistrictId: distDef.id,
        lockedDistrictName: distDef.name,
        lockedDistrictCost: distDef.unlockCost,
      });
    }
    const servingModes = getLinesServingStation(city, st.id).map((l) => l.mode);
    for (const sm of servingModes) {
      const mBan = checkDistrictModeRestriction(distDef, sm);
      if (mBan) return fail(mBan);
    }
    const tooCloseOther = city.stations.some(
      (other) => other.id !== st.id && dist(finalExistingPos.get(other.id)!, checkPos) < MIN_STATION_SPACING
    );
    if (tooCloseOther) return fail(`${st.name} is too close to another stop`);
  }

  // Validate new draft stations
  const resolvedNewPos = new Map<string, Vec2>();
  for (const ns of draft.newStations) {
    const isDock = Boolean(ns.isDock ?? mode === 'ferry');
    let checkPos = ns.pos;
    if (isDock) {
      const shore = snapToShoreline(cityDef, ns.pos);
      if (shore.snapDist > 180) return fail('Place ferry docks along a coast, lake, or river bank');
      checkPos = shore.pos;
    } else if (findLandPolygonIndex(cityDef, ns.pos) === -1) {
      return fail('New stations must be placed on solid land');
    }
    const distDef = findDistrictAt(cityDef, checkPos);
    if (distDef && !unlockedSet.has(distDef.id)) {
      return fail(`Unlock ${distDef.name} first`, {
        lockedDistrictId: distDef.id,
        lockedDistrictName: distDef.name,
        lockedDistrictCost: distDef.unlockCost,
      });
    }
    const newBan = checkDistrictModeRestriction(distDef, mode);
    if (newBan) return fail(newBan);
    for (const [, ePos] of finalExistingPos) {
      if (dist(ePos, checkPos) < MIN_STATION_SPACING) {
        return fail('Stops are too close together');
      }
    }
    for (const [, prevNewPos] of resolvedNewPos) {
      if (dist(prevNewPos, checkPos) < MIN_STATION_SPACING) {
        return fail('New stops are too close together');
      }
    }
    resolvedNewPos.set(ns.tempId, checkPos);
  }

  // Validate stop sequence
  const uniqueRefs: string[] = [];
  for (const ref of draft.stopRefs) {
    if (!uniqueRefs.includes(ref)) uniqueRefs.push(ref);
  }
  const hasAnyChange =
    isNew ||
    draft.newStations.length > 0 ||
    moveCount > 0 ||
    (existingLine &&
      (resolvedCode !== existingLine.code ||
        draft.color.toLowerCase() !== existingLine.color.toLowerCase() ||
        draft.isLoop !== Boolean(existingLine.isLoop) ||
        uniqueRefs.join(',') !== existingLine.stopIds.join(',') ||
        JSON.stringify(draft.segmentWaypoints ?? {}) !== JSON.stringify(existingLine.segmentWaypoints ?? {})));

  let nonHubStops = 0;
  for (const ref of uniqueRefs) {
    const existingSt = city.stations.find((s) => s.id === ref);
    if (existingSt) {
      if (mode === 'ferry' && !existingSt.isDock) {
        return fail('Ferry lines can only use waterfront docks');
      }
      if (mode !== 'ferry' && existingSt.isDock) {
        return fail('Land lines cannot use ferry docks');
      }
      const exDist = findDistrictAt(cityDef, finalExistingPos.get(existingSt.id) ?? existingSt.pos);
      const exBan = checkDistrictModeRestriction(exDist, mode);
      if (exBan) return fail(exBan);
      if (!existingSt.isHub) nonHubStops += 1;
    } else {
      const ns = draft.newStations.find((n) => n.tempId === ref);
      if (!ns) return fail('Draft references a missing station');
      const isDock = Boolean(ns.isDock ?? mode === 'ferry');
      if (mode === 'ferry' && !isDock) return fail('Ferry lines require waterfront docks');
      if (mode !== 'ferry' && isDock) return fail('Land lines cannot use ferry docks');
      nonHubStops += 1;
    }
  }

  if (isNew && uniqueRefs.length < 2) {
    return {
      valid: false,
      reason: 'Pick or place at least 2 stops',
      canAfford,
      totalCost,
      lineFee,
      newStationsCost,
      moveCost,
      moveCount,
      trackInfraCost,
      sharedDiscount,
      resolvedCode,
      nonHubStops,
      maxStops,
    };
  }
  if (!isNew && uniqueRefs.length < 2 && existingLine && existingLine.stopIds.length >= 2) {
    return fail('A line needs at least 2 stops');
  }
  if (nonHubStops > maxStops) {
    return {
      valid: false,
      reason: `${variant.name} supports up to ${maxStops} stops`,
      canAfford,
      totalCost,
      lineFee,
      newStationsCost,
      moveCost,
      moveCount,
      trackInfraCost,
      sharedDiscount,
      resolvedCode,
      nonHubStops,
      maxStops,
    };
  }

  if (!hasAnyChange) {
    return {
      valid: false,
      reason: 'No draft changes yet',
      canAfford,
      totalCost,
      lineFee,
      newStationsCost,
      moveCost,
      moveCount,
      trackInfraCost,
      sharedDiscount,
      resolvedCode,
      nonHubStops,
      maxStops,
    };
  }

  return {
    valid: true,
    reason: canAfford ? null : `Need ${formatMoney(totalCost)}`,
    canAfford,
    totalCost,
    lineFee,
    newStationsCost,
    moveCost,
    moveCount,
    trackInfraCost,
    sharedDiscount,
    resolvedCode,
    nonHubStops,
    maxStops,
  };
}

export function applyNetworkDraft(
  state: GameState,
  draft: NetworkDraft,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; lineId?: string; events: SimEvent[] } {
  const ev = evaluateNetworkDraft(state, draft);
  if (!ev.valid) return { ok: false, reason: ev.reason ?? 'Invalid draft', events: [] };
  if (!ev.canAfford) return { ok: false, reason: `Need ${formatMoney(ev.totalCost)}`, events: [] };

  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const company = state.company;
  const isNew = draft.targetLineId === 'new';
  const existingLine = isNew ? null : city.lines.find((l) => l.id === draft.targetLineId) ?? null;
  const mode: TransitMode = existingLine ? existingLine.mode : draft.mode;
  const meta = MODE_META[mode];
  const events: SimEvent[] = [];

  city.cash -= ev.totalCost;

  // 1) Apply station moves
  for (const m of draft.movedStations) {
    const st = city.stations.find((s) => s.id === m.stationId);
    if (!st || st.isHub || st.isInternationalGateway || dist(st.pos, m.pos) <= 6) continue;
    let nextPos = m.pos;
    if (st.isDock) {
      nextPos = snapToShoreline(cityDef, m.pos).pos;
      st.roadSnapPos = undefined;
    } else {
      st.roadSnapPos = m.roadSnapPos;
    }
    const prevDistId = st.districtId;
    st.pos = { x: Math.round(nextPos.x), y: Math.round(nextPos.y) };
    const distDef = findDistrictAt(cityDef, st.pos);
    if (distDef) {
      st.districtId = distDef.id;
      st.districtName = distDef.name;
      if (distDef.id !== prevDistId) {
        const existingNames = new Set(city.stations.filter((o) => o.id !== st.id).map((o) => o.name));
        st.name = generateStationName(distDef.name, existingNames, st.isDock ? 'ferry' : mode);
      }
    }
    events.push({ kind: 'station-moved', message: `Moved ${st.name}` });
  }

  // 2) Create new stations and map tempId -> realId
  const existingModeCount = city.lines.filter((l) => l.mode === mode).length;
  const targetLineId = existingLine ? existingLine.id : makeLineId(city, mode, existingModeCount + 1);
  const tempToReal = new Map<string, string>();
  const existingNames = new Set(city.stations.map((s) => s.name));
  const capMpMult = getMasterplanBonus(company, 'platform-cap', 0.2);

  for (let i = 0; i < draft.newStations.length; i++) {
    const ns = draft.newStations[i];
    const isDock = Boolean(ns.isDock ?? mode === 'ferry');
    let pos = isDock ? snapToShoreline(cityDef, ns.pos).pos : ns.pos;
    let roadSnapPos = isDock ? undefined : ns.roadSnapPos;
    if (!isDock && !roadSnapPos && (mode === 'bus' || mode === 'tram')) {
      const snapped = snapStationToRoadside(cityDef, pos, 110);
      if (snapped.snapped) {
        roadSnapPos = snapped.roadSnapPos;
        pos = snapped.pos;
      }
    }
    const paidCost = roundNiceCost(
      UPGRADE_COSTS.stationBase * Math.pow(UPGRADE_COSTS.stationScale, city.stationsPlacedCount)
    );
    const distDef = findDistrictAt(cityDef, pos);
    const stName =
      ns.name && !existingNames.has(ns.name)
        ? ns.name
        : generateStationName(distDef?.name ?? ev.resolvedCode, existingNames, isDock ? 'ferry' : mode);
    existingNames.add(stName);
    const st: StationState = {
      id: makeStationId(city, isDock ? 'dock' : 'st'),
      name: stName,
      districtId: distDef?.id ?? cityDef.hubDistrictId,
      districtName: distDef?.name ?? 'District',
      pos: { x: Math.round(pos.x), y: Math.round(pos.y) },
      roadSnapPos,
      isHub: false,
      lineId: targetLineId,
      queue: 4,
      capacity: Math.round(46 * (1 + (city.concourseLevel - 1) * 0.2) * capMpMult),
      baseDemandPerMin: Math.round((distDef?.demandDensity ?? 1.15) * 14 * 10) / 10,
      effectiveDemandPerMin: 14,
      catchmentRadius: CATCHMENT_RADIUS,
      alertLevel: 'nominal',
      crisisTimer: 0,
      crisisActive: false,
      finePerSec: 0,
      localBoostLevel: 0,
      buildCostPaid: paidCost,
      isDock,
      isMetroPortal: mode === 'metro',
    };
    city.stations.push(st);
    city.stationsPlacedCount += 1;
    tempToReal.set(ns.tempId, st.id);
    events.push({ kind: 'station-placed', message: `Built ${st.name}` });
  }

  // 3) Resolve final stop IDs
  const stopIds: string[] = [];
  for (const ref of draft.stopRefs) {
    const resolved = tempToReal.get(ref) ?? ref;
    if (city.stations.some((s) => s.id === resolved) && !stopIds.includes(resolved)) {
      stopIds.push(resolved);
    }
  }

  const color = draft.color && /^#[0-9a-fA-F]{6}$/.test(draft.color) ? draft.color : meta.color;
  const waypoints: Record<number, Vec2> = {};
  for (const [k, v] of Object.entries(draft.segmentWaypoints ?? {})) {
    const idx = Number(k);
    if (Number.isFinite(idx) && v) waypoints[idx] = { x: Math.round(v.x), y: Math.round(v.y) };
  }

  if (isNew) {
    if (!city.unlockedModes.includes(mode)) city.unlockedModes.push(mode);
    const modeVariants = getVariantsForMode(mode);
    const unlockedVars = new Set(company?.unlockedVariantIds ?? getStarterUnlockedVariantIds());
    const defaultVariant = modeVariants.find((v) => unlockedVars.has(v.id)) ?? modeVariants[0];

    const line: TransitLineState = {
      id: targetLineId,
      code: ev.resolvedCode,
      name: ev.resolvedCode,
      mode,
      color,
      variantId: defaultVariant.id,
      scheduleMatrix: createDefaultScheduleMatrix(),
      schedulePreset: 'balanced',
      recentEarnings: [],
      cashPerMin: 0,
      isLoop: Boolean(draft.isLoop && stopIds.length >= 3),
      loadFactor: 0.25,
      stopIds,
      segmentWaypoints: waypoints,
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
    const sampled = samplePolyline(poly, lens, total, 0.2);
    city.vehicles.push({
      id: makeVehicleId(city),
      lineId: targetLineId,
      mode,
      variantId: defaultVariant.id,
      segmentIndex: sampled.segmentIndex,
      segmentProgress: 0.2,
      direction: 1,
      passengers: 0,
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

    recomputeCityTelemetry(city, company);
    if (company) {
      pushGazette(
        city,
        buildStationOpenedArticle(
          city.cityId,
          city.gazetteEdition + 1,
          company.name,
          `Line ${ev.resolvedCode}`,
          cityDef.name,
          nowMs
        )
      );
    }
    events.push({ kind: 'line-created', message: `Opened ${ev.resolvedCode} (${stopIds.length} stops)` });
    return { ok: true, lineId: targetLineId, events };
  } else if (existingLine) {
    existingLine.code = ev.resolvedCode;
    existingLine.name = ev.resolvedCode;
    existingLine.color = color;
    if (stopIds.length >= 2) {
      existingLine.stopIds = stopIds;
    }
    existingLine.isLoop = Boolean(draft.isLoop && existingLine.stopIds.length >= 3);
    existingLine.segmentWaypoints = waypoints;
    recomputeStationDemands(city, cityDef);
    rebuildAllLines(cityDef, city);
    recomputeCityTelemetry(city, company);
    events.push({ kind: 'upgrade', message: `Applied changes to ${existingLine.code}` });
    return { ok: true, lineId: existingLine.id, events };
  }

  return { ok: false, reason: 'Target line missing', events: [] };
}

// =========================================================================
// Physical Per-Mode Depots, Maintenance & Time-of-Day Schedules (v0.8.0)
// =========================================================================

export function placeDepot(
  state: GameState,
  pos: Vec2,
  mode: TransitMode = 'bus'
): { ok: boolean; reason?: string; depotId?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  if (!Array.isArray(city.depots)) city.depots = [];

  const snapped = snapDepotBesideRoad(cityDef, pos, mode, 120);
  const candidatePos = snapped.snapped ? snapped.pos : pos;
  const distDef = findDistrictAt(cityDef, candidatePos);
  if (!distDef || !city.unlockedDistrictIds.includes(distDef.id)) {
    return {
      ok: false,
      reason: distDef ? `Unlock ${distDef.name} first` : 'Place depot inside an unlocked district',
      events: [],
    };
  }
  if (mode === 'ferry') {
    if (!snapped.snapped) {
      return { ok: false, reason: 'Place Marine Drydock along a coast, lake, or river bank', events: [] };
    }
    if (city.stations.some((s) => dist(s.pos, candidatePos) < 88) || city.depots.some((d) => dist(d.pos, candidatePos) < 95)) {
      return { ok: false, reason: 'Too close to an existing station or depot', events: [] };
    }
  } else {
    const check = canPlaceDepotAt(cityDef, city, candidatePos);
    if (!check.ok || !check.districtId) {
      return { ok: false, reason: check.reason ?? 'Invalid depot site', events: [] };
    }
  }

  const cost = getNextDepotBuildCost(city, mode);
  if (city.cash < cost) {
    return { ok: false, reason: `Need ${formatMoney(cost)} to build ${MODE_DEPOT_META[mode].name}`, events: [] };
  }
  const meta = MODE_DEPOT_META[mode];
  const depot: DepotState = {
    id: makeDepotId(city),
    name: `${distDef.name.split(' ')[0]} ${meta.shortName}`,
    mode,
    pos: { x: Math.round(candidatePos.x), y: Math.round(candidatePos.y) },
    drivewayPos: snapped.drivewayPos,
    roadSnapPos: undefined,
    level: 1,
    isStarter: false,
    districtId: distDef.id,
  };
  city.cash -= cost;
  city.depots.push(depot);
  city.totalUpgradesPurchased += 1;
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    depotId: depot.id,
    events: [{ kind: 'depot-placed', message: `Built ${depot.name} (-${formatMoney(cost)})`, pos: depot.pos }],
  };
}

export function upgradeDepot(
  state: GameState,
  depotId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const depot = city.depots?.find((d) => d.id === depotId);
  if (!depot) return { ok: false, reason: 'Depot not found', events: [] };
  if (depot.level >= MAX_DEPOT_LEVEL) {
    return { ok: false, reason: `${depot.name} is at max level (Lv ${MAX_DEPOT_LEVEL})`, events: [] };
  }
  const cost = getDepotUpgradeCost(depot.level);
  if (city.cash < cost) {
    return { ok: false, reason: `Need ${formatMoney(cost)}`, events: [] };
  }
  city.cash -= cost;
  depot.level += 1;
  city.totalUpgradesPurchased += 1;
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    events: [{ kind: 'depot-upgraded', message: `${depot.name} upgraded to Lv ${depot.level}`, pos: depot.pos }],
  };
}

export function renameDepot(
  state: GameState,
  depotId: string,
  name: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const depot = city.depots?.find((d) => d.id === depotId);
  if (!depot) return { ok: false, reason: 'Depot not found', events: [] };
  const clean = name.trim().slice(0, 28);
  if (!clean) return { ok: false, reason: 'Name cannot be empty', events: [] };
  depot.name = clean;
  return { ok: true, events: [{ kind: 'upgrade', message: `Renamed depot to ${clean}` }] };
}

export function moveDepot(
  state: GameState,
  depotId: string,
  pos: Vec2
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const depot = city.depots?.find((d) => d.id === depotId);
  if (!depot) return { ok: false, reason: 'Depot not found', events: [] };
  const mode = depot.mode ?? 'bus';
  const snapped = snapDepotBesideRoad(cityDef, pos, mode, 120);
  const candidatePos = snapped.snapped ? snapped.pos : pos;
  const distDef = findDistrictAt(cityDef, candidatePos);
  if (!distDef || !city.unlockedDistrictIds.includes(distDef.id)) {
    return { ok: false, reason: distDef ? `Unlock ${distDef.name} first` : 'Out of bounds', events: [] };
  }
  if (mode === 'ferry') {
    if (!snapped.snapped) {
      return { ok: false, reason: 'Keep Marine Drydock along a coast, lake, or river bank', events: [] };
    }
    if (
      city.stations.some((s) => dist(s.pos, candidatePos) < 88) ||
      city.depots.some((d) => d.id !== depotId && dist(d.pos, candidatePos) < 95)
    ) {
      return { ok: false, reason: 'Too close to another building', events: [] };
    }
  } else {
    const check = canPlaceDepotAt(cityDef, city, candidatePos, depotId);
    if (!check.ok || !check.districtId) {
      return { ok: false, reason: check.reason ?? 'Invalid depot site', events: [] };
    }
  }
  if (city.cash < RELOCATION_COST) {
    return { ok: false, reason: `Need ${formatMoney(RELOCATION_COST)} to relocate`, events: [] };
  }
  city.cash -= RELOCATION_COST;
  depot.pos = { x: Math.round(candidatePos.x), y: Math.round(candidatePos.y) };
  depot.drivewayPos = snapped.drivewayPos;
  depot.roadSnapPos = undefined;
  depot.districtId = distDef.id;
  return {
    ok: true,
    events: [{ kind: 'depot-moved', message: `Relocated ${depot.name}`, pos: depot.pos }],
  };
}

export function deleteDepot(
  state: GameState,
  depotId: string
): { ok: boolean; reason?: string; refund: number; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const depot = city.depots?.find((d) => d.id === depotId);
  if (!depot) return { ok: false, reason: 'Depot not found', refund: 0, events: [] };
  if (depot.isStarter) {
    return { ok: false, reason: `Starter ${depot.name} cannot be demolished`, refund: 0, events: [] };
  }
  const base = MODE_DEPOT_META[depot.mode ?? 'bus']?.baseCost ?? DEPOT_BUILD_BASE_COST;
  const refund = Math.round(base * 0.5);
  city.depots = city.depots.filter((d) => d.id !== depotId);
  city.cash += refund;
  for (const dr of city.dispatchers) {
    if (dr.assignedTargetId === depotId) dr.assignedTargetId = null;
  }
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    refund,
    events: [{ kind: 'depot-deleted', message: `Demolished ${depot.name} (+${formatMoney(refund)})` }],
  };
}

export function setLineSchedulePreset(
  state: GameState,
  lineId: string,
  presetId: SchedulePresetId
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  if (!hasModeDepot(city, line.mode)) {
    return { ok: false, reason: `Build a ${MODE_DEPOT_META[line.mode].name} in Build mode to unlock scheduling`, events: [] };
  }
  const preset = SCHEDULE_PRESETS[presetId];
  if (!preset) return { ok: false, reason: 'Unknown schedule preset', events: [] };
  line.scheduleMatrix = { ...preset.matrix };
  line.schedulePreset = presetId;
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: `${line.code} schedule: ${preset.label}` }],
  };
}

export function setLinePeriodFrequency(
  state: GameState,
  lineId: string,
  period: DayPeriod,
  freq: ScheduleFrequency
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  if (!hasModeDepot(city, line.mode)) {
    return { ok: false, reason: `Build a ${MODE_DEPOT_META[line.mode].name} in Build mode to unlock scheduling`, events: [] };
  }
  const nextMatrix = { ...(line.scheduleMatrix ?? createDefaultScheduleMatrix()), [period]: freq };
  line.scheduleMatrix = nextMatrix;
  const matched = SCHEDULE_PRESET_ORDER.find((pid) => {
    const m = SCHEDULE_PRESETS[pid].matrix;
    return (
      m.morning === nextMatrix.morning &&
      m.midday === nextMatrix.midday &&
      m.evening === nextMatrix.evening &&
      m.night === nextMatrix.night
    );
  });
  line.schedulePreset = matched ?? 'custom';
  recomputeCityTelemetry(city, state.company);
  return {
    ok: true,
    events: [{ kind: 'upgrade', message: `${line.code} ${period} updated` }],
  };
}

export function recallVehicleToDepot(
  state: GameState,
  vehicleId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const veh = city.vehicles.find((v) => v.id === vehicleId);
  if (!veh) return { ok: false, reason: 'Vehicle not found', events: [] };
  if (veh.brokenDown) {
    return repairVehicle(state, vehicleId);
  }
  if (!hasModeDepot(city, veh.mode)) {
    return { ok: false, reason: `Build a ${MODE_DEPOT_META[veh.mode].name} first`, events: [] };
  }
  const depot = city.depots.find((d) => (d.mode ?? 'bus') === veh.mode);
  veh.serviceState = 'servicing';
  veh.servicingDepotId = depot?.id;
  veh.dwellTimer = 0;
  veh.pendingBoard = false;
  return {
    ok: true,
    events: [{ kind: 'repair', message: `Sent unit to ${depot?.name ?? 'depot'} for servicing` }],
  };
}

export function serviceLineTrack(
  state: GameState,
  lineId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  const cost = getLineTrackServiceCost(line);
  if (cost <= 0) return { ok: false, reason: 'Track is already in top condition', events: [] };
  if (city.cash < cost) return { ok: false, reason: `Need ${formatMoney(cost)}`, events: [] };
  city.cash -= cost;
  line.trackCondition = 100;
  return {
    ok: true,
    events: [{ kind: 'repair', message: `Serviced ${line.code} track to 100% (-${formatMoney(cost)})` }],
  };
}

export function setLineAutoRecall(
  state: GameState,
  lineId: string,
  pct: number
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  if (!hasModeDepot(city, line.mode)) {
    return { ok: false, reason: `Build a ${MODE_DEPOT_META[line.mode].name} first`, events: [] };
  }
  line.autoRecallPct = Math.max(0, Math.min(70, Math.round(pct)));
  return { ok: true, events: [] };
}

export function setLineNightFareSurcharge(
  state: GameState,
  lineId: string,
  pct: number
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events: [] };
  line.nightFareSurchargePct = Math.max(0, Math.min(75, Math.round(pct)));
  recomputeCityTelemetry(city, state.company);
  return { ok: true, events: [] };
}

export function setAutoBackupCadence(
  state: GameState,
  cadence: AutoBackupCadence
): void {
  if (!state.company) return;
  state.company.autoBackupCadence = cadence;
}
