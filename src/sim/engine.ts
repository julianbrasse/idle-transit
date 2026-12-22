import {
  ACHIEVEMENTS,
  CATCHMENT_RADIUS,
  CORPORATE_SEED_GRANT_AMOUNT,
  CORPORATE_SEED_GRANT_MIN_BALANCE,
  CRISIS_GRACE_SEC,
  DISPATCHERS,
  MODE_META,
  OVERDRAFT_FLOOR,
  SECOND_MODE_UNLOCK_COST,
  UPGRADE_COSTS,
  getVariantById,
  getVariantsForMode,
} from './catalog';
import { CITY_LIST, getCityDef } from './cities';
import {
  buildCrisisArticle,
  buildDroneArticle,
  buildFoundingArticle,
  buildMilestoneArticle,
  buildModeUnlockedArticle,
  buildStationOpenedArticle,
} from './gazette';
import {
  buildCorridorPath,
  computeEffectiveDemand,
  dist,
  evaluateStationPlacement,
  findDistrictAt,
  generateStationName,
  getStationPlacementCost,
  orderStopsForRoute,
  samplePolyline,
} from './placement';
import type {
  BottleneckStage,
  CityDef,
  CityId,
  CityState,
  CompanyState,
  DroneState,
  FoundingConfig,
  GameState,
  OfflineReport,
  StationState,
  TransitLineState,
  TransitMode,
  Vec2,
} from './types';

export interface SimEvent {
  kind:
    | 'station-placed'
    | 'upgrade'
    | 'surge-start'
    | 'drone-collected'
    | 'golden-drone'
    | 'crisis-entered'
    | 'dispatcher'
    | 'mode-unlocked'
    | 'achievement'
    | 'city-switched'
    | 'repair'
    | 'error';
  message?: string;
  amount?: number;
  pos?: Vec2;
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
  // 0% -> 0.65x, 75% -> 1.0x, 100% -> 1.25x
  return Math.max(0.65, Math.min(1.25, 0.65 + (morale / 100) * 0.6));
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
  if (city.cash <= 0) return 0; // Anti-soft-lock: Emergency Tow is always $0 when broke
  const v = getVariantById(variantId);
  return Math.round(Math.max(45, v.vehicleCost * 0.16));
}

function makeStationId(city: CityState, suffix: string): string {
  city.nextEntitySeq += 1;
  return `${city.cityId}-st-${suffix}-${city.nextEntitySeq}`;
}

function makeVehicleId(city: CityState): string {
  city.nextEntitySeq += 1;
  return `${city.cityId}-veh-${city.nextEntitySeq}`;
}

function makeLineId(cityId: CityId, mode: TransitMode): string {
  return `${cityId}-line-${mode}`;
}

function rebuildLineGeometry(cityDef: CityDef, city: CityState, line: TransitLineState): void {
  const hub = city.stations.find((s) => s.isHub);
  if (!hub) return;
  const nonHubStops = line.stopIds
    .map((id) => city.stations.find((s) => s.id === id))
    .filter((s): s is StationState => Boolean(s && !s.isHub));

  const orderedIds = orderStopsForRoute(
    hub.pos,
    nonHubStops.map((s) => ({ id: s.id, pos: s.pos }))
  );
  line.stopIds = [hub.id, ...orderedIds];

  const stopPositions = line.stopIds
    .map((id) => city.stations.find((s) => s.id === id)?.pos)
    .filter((p): p is Vec2 => Boolean(p));

  const built = buildCorridorPath(cityDef, stopPositions);
  line.polyline = built.polyline;
  line.segmentLengths = built.segmentLengths;
  line.totalLength = built.totalLength;

  // Resample vehicles cleanly onto updated polyline
  for (const veh of city.vehicles) {
    if (veh.lineId !== line.id) continue;
    veh.segmentProgress = Math.max(0.02, Math.min(0.98, veh.segmentProgress));
    const sampled = samplePolyline(line.polyline, line.segmentLengths, line.totalLength, veh.segmentProgress);
    veh.pos = sampled.pos;
    veh.angle = sampled.angle;
    veh.segmentIndex = sampled.segmentIndex;
  }
}

function recomputeStationDemands(city: CityState): void {
  for (const st of city.stations) {
    if (st.isHub) {
      st.effectiveDemandPerMin = 0;
      continue;
    }
    const others = city.stations
      .filter((o) => o.id !== st.id)
      .map((o) => ({ pos: o.pos, isHub: o.isHub }));
    const { effectiveDemandPerMin } = computeEffectiveDemand(st.pos, st.baseDemandPerMin, others);
    st.effectiveDemandPerMin = effectiveDemandPerMin;
  }
}

function findStopProgresses(line: TransitLineState, stations: StationState[]): Array<{ stationId: string; progress: number }> {
  if (line.polyline.length < 2) return [];
  const out: Array<{ stationId: string; progress: number }> = [];
  let acc = 0;
  const vertexProgresses: number[] = [0];
  for (let i = 0; i < line.segmentLengths.length; i++) {
    acc += line.segmentLengths[i];
    vertexProgresses.push(acc / Math.max(1, line.totalLength));
  }

  for (const id of line.stopIds) {
    const st = stations.find((s) => s.id === id);
    if (!st) continue;
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < line.polyline.length; i++) {
      const d = dist(line.polyline[i], st.pos);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    out.push({ stationId: id, progress: vertexProgresses[bestIdx] ?? 0 });
  }
  return out;
}

export function createInitialCityState(
  cityDef: CityDef,
  mode: TransitMode,
  variantId: string,
  companyName: string,
  founded: boolean,
  nowMs: number
): CityState {
  const meta = MODE_META[mode];
  const variant = getVariantById(variantId);

  const city: CityState = {
    cityId: cityDef.id,
    founded,
    cash: founded ? 680 : 620,
    overdraftFloor: OVERDRAFT_FLOOR,
    morale: 78,
    lifetimeRiders: 0,
    lifetimeCashEarned: 0,
    lifetimeFinesPaid: 0,
    stationsPlacedCount: 0,
    dronesCollected: 0,
    concourseLevel: 1,
    fleetLevel: 1,
    hubLevel: 1,
    hubQueue: 4,
    hubCapacity: 110,
    unlockedModes: [mode],
    stations: [],
    lines: [],
    vehicles: [],
    drones: [],
    dispatchers: DISPATCHERS.map((d) => ({
      id: d.id,
      activeRemainingSec: 0,
      cooldownRemainingSec: 0,
    })),
    droneSpawnTimer: 16,
    surgeHolding: false,
    surgeEnergy: 100,
    surgeMultiplier: 1.0,
    goldenBoostRemainingSec: 0,
    gazette: [],
    gazetteEdition: 1,
    lastCrisisHeadlineAtMs: 0,
    lastSafeBackgroundCashPerSec: 12,
    telemetry: {
      concourseRate: 30,
      fleetRate: 34,
      hubRate: 38,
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
    },
    nextEntitySeq: 1,
    seedGrantReceived: false,
  };

  // Hub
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
    capacity: 110,
    baseDemandPerMin: 0,
    effectiveDemandPerMin: 0,
    catchmentRadius: 115,
    alertLevel: 'nominal',
    crisisTimer: 0,
    crisisActive: false,
    finePerSec: 0,
    localBoostLevel: 0,
  };
  city.stations.push(hub);

  const lineId = makeLineId(cityDef.id, mode);
  const line: TransitLineState = {
    id: lineId,
    code: meta.lineCode,
    name: meta.lineName,
    mode,
    color: meta.color,
    variantId: variant.id,
    stopIds: [hub.id],
    polyline: [],
    segmentLengths: [],
    totalLength: 1,
    congested: false,
  };

  // Starter stops
  for (const s of cityDef.starterStops) {
    const distDef = cityDef.districts.find((d) => d.id === s.districtId);
    const st: StationState = {
      id: makeStationId(city, 'stop'),
      name: s.name,
      districtId: s.districtId,
      districtName: distDef?.name ?? 'Downtown',
      pos: { ...s.pos },
      isHub: false,
      lineId,
      queue: 6,
      capacity: 44,
      baseDemandPerMin: Math.round(((distDef?.demandDensity ?? 1.1) * 14) * 10) / 10,
      effectiveDemandPerMin: 14,
      catchmentRadius: CATCHMENT_RADIUS,
      alertLevel: 'nominal',
      crisisTimer: 0,
      crisisActive: false,
      finePerSec: 0,
      localBoostLevel: 0,
    };
    city.stations.push(st);
    line.stopIds.push(st.id);
  }

  city.lines.push(line);
  recomputeStationDemands(city);
  rebuildLineGeometry(cityDef, city, line);

  // Two starter vehicles spaced along route
  for (let i = 0; i < 2; i++) {
    const startProgress = i === 0 ? 0.14 : 0.72;
    const sampled = samplePolyline(line.polyline, line.segmentLengths, line.totalLength, startProgress);
    city.vehicles.push({
      id: makeVehicleId(city),
      lineId,
      mode,
      variantId: variant.id,
      segmentIndex: sampled.segmentIndex,
      segmentProgress: startProgress,
      direction: i === 0 ? 1 : -1,
      passengers: 6,
      dwellTimer: 0,
      reliability: variant.reliability,
      brokenDown: false,
      atStationId: null,
      pos: sampled.pos,
      angle: sampled.angle,
      lastBoardedCount: 0,
      lastBoardedTick: 0,
    });
  }

  city.gazette.push(
    buildFoundingArticle(cityDef.id, cityDef.name, companyName, meta.label, variant.name, nowMs)
  );
  recomputeCityTelemetry(city, null);
  return city;
}

export function createEmptyGameState(): GameState {
  const now = Date.now();
  return {
    schemaVersion: 1,
    company: null,
    activeCityId: 'vespera-bay',
    cities: {
      'vespera-bay': createInitialCityState(
        getCityDef('vespera-bay'),
        'bus',
        'metrolink-artic',
        'Transit Authority',
        false,
        now
      ),
      'aurelia-crossing': createInitialCityState(
        getCityDef('aurelia-crossing'),
        'bus',
        'cityhopper-micro',
        'Transit Authority',
        false,
        now
      ),
    },
    lastSavedAtMs: now,
    lastTickAtMs: now,
    simTimeSec: 0,
  };
}

export function createNewGame(config: FoundingConfig, nowMs: number = Date.now()): GameState {
  const cleanName = config.companyName.trim() || 'Northstar Transit Co.';
  const otherCityId: CityId =
    config.startingCityId === 'vespera-bay' ? 'aurelia-crossing' : 'vespera-bay';

  const startCityDef = getCityDef(config.startingCityId);
  const otherCityDef = getCityDef(otherCityId);

  const company: CompanyState = {
    name: cleanName,
    emblem: config.emblem,
    liveryColor: config.liveryColor,
    foundedAtMs: nowMs,
    unlockedAchievementIds: [],
    blueprints: 0,
    totalBlueprintsEarned: 0,
    muted: false,
    corporateGrantSentCount: 0,
  };

  const cities = {
    [config.startingCityId]: createInitialCityState(
      startCityDef,
      config.startingMode,
      config.startingVariantId,
      cleanName,
      true,
      nowMs
    ),
    [otherCityId]: createInitialCityState(
      otherCityDef,
      'bus',
      'cityhopper-micro',
      cleanName,
      false,
      nowMs
    ),
  } as Record<CityId, CityState>;

  const state: GameState = {
    schemaVersion: 1,
    company,
    activeCityId: config.startingCityId,
    cities,
    lastSavedAtMs: nowMs,
    lastTickAtMs: nowMs,
    simTimeSec: 0,
  };

  recomputeCityTelemetry(state.cities[config.startingCityId], company);
  recomputeCityTelemetry(state.cities[otherCityId], company);
  return state;
}

function getDispatcherActive(city: CityState, kind: 'fleet-surge' | 'hub-lockdown'): boolean {
  const def = DISPATCHERS.find((d) => d.effectKind === kind);
  if (!def) return false;
  const rt = city.dispatchers.find((d) => d.id === def.id);
  return Boolean(rt && rt.activeRemainingSec > 0);
}

function getAverageFarePerRider(city: CityState, company: CompanyState | null): number {
  const modeBonus = city.unlockedModes.includes('tram') ? 1.24 : 1.0;
  const levelBonus = 1 + (city.hubLevel - 1) * 0.1 + (city.concourseLevel - 1) * 0.05;
  const moraleMult = getMoraleMultiplier(city.morale);
  const achMult = getAchievementFareMultiplier(company);
  const goldenMult = city.goldenBoostRemainingSec > 0 ? 2.0 : 1.0;
  return 10 * modeBonus * levelBonus * moraleMult * achMult * goldenMult;
}

export function recomputeCityTelemetry(city: CityState, company: CompanyState | null): void {
  const martaActive = getDispatcherActive(city, 'fleet-surge');
  const kenjiActive = getDispatcherActive(city, 'hub-lockdown');
  const moraleMult = getMoraleMultiplier(city.morale);
  const concourseMult = 1 + (city.concourseLevel - 1) * 0.22;
  const fleetLevelMult = 1 + (city.fleetLevel - 1) * 0.24;
  const hubLevelMult = 1 + (city.hubLevel - 1) * 0.28;

  const nonHubStations = city.stations.filter((s) => !s.isHub);
  const baseDemandRate = nonHubStations.reduce((sum, s) => sum + s.effectiveDemandPerMin, 0);
  const demandRate = baseDemandRate * (1 + (city.concourseLevel - 1) * 0.12);
  const concourseRate = nonHubStations.reduce(
    (sum, s) => sum + s.effectiveDemandPerMin * (1 + s.localBoostLevel * 0.2),
    0
  ) * concourseMult;

  const surgeSpeedBoost = city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.65 : 1;
  let fleetRate = 0;
  let loadSum = 0;
  let capSum = 0;
  let brokenVehicleCount = 0;

  for (const v of city.vehicles) {
    if (v.brokenDown) {
      brokenVehicleCount += 1;
      continue;
    }
    const line = city.lines.find((l) => l.id === v.lineId);
    if (!line) continue;
    const variant = getVariantById(v.variantId);
    const congestionMult = line.congested ? 0.7 : 1.0;
    const speedPxPerSec =
      88 * variant.speedMult * fleetLevelMult * surgeSpeedBoost * (martaActive ? 1.8 : 1.0) * congestionMult;
    const tripSec = Math.max(
      14,
      (line.totalLength * 2) / Math.max(25, speedPxPerSec) + (martaActive ? 3.2 : 6.4) * line.stopIds.length
    );
    const tripsPerMin = 60 / tripSec;
    fleetRate += variant.capacity * tripsPerMin * 0.62;
    loadSum += v.passengers;
    capSum += variant.capacity;
  }

  const hubRate =
    46 *
    hubLevelMult *
    (kenjiActive ? 2.1 : 1.0) *
    (city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.55 : 1);

  let bottleneckStage: BottleneckStage = 'concourse';
  if (fleetRate <= concourseRate && fleetRate <= hubRate) {
    bottleneckStage = 'fleet';
  } else if (hubRate <= concourseRate && hubRate <= fleetRate) {
    bottleneckStage = 'hub';
  } else {
    bottleneckStage = 'concourse';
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
  };
}

function pushGazette(city: CityState, article: ReturnType<typeof buildMilestoneArticle>): void {
  city.gazetteEdition += 1;
  city.gazette.unshift({ ...article, editionNumber: city.gazetteEdition });
  if (city.gazette.length > 24) {
    city.gazette.length = 24;
  }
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
    }
    if (met) {
      company.unlockedAchievementIds.push(ach.id);
      company.blueprints += ach.blueprintReward;
      company.totalBlueprintsEarned += ach.blueprintReward;
      events.push({ kind: 'achievement', message: `${ach.name} (+${ach.bonusFarePct}% Fare)` });
      const activeCity = state.cities[state.activeCityId];
      if (activeCity && ach.condition.kind === 'total-riders') {
        pushGazette(
          activeCity,
          buildMilestoneArticle(
            activeCity.cityId,
            activeCity.gazetteEdition + 1,
            getCityDef(activeCity.cityId).name,
            ach.condition.target,
            nowMs
          )
        );
      }
    }
  }
}

function spawnDrone(cityDef: CityDef, city: CityState): void {
  const isGolden = Math.random() < 0.24;
  const fromLeft = Math.random() < 0.5;
  const startY = 140 + Math.random() * (cityDef.worldHeight - 280);
  const endY = 140 + Math.random() * (cityDef.worldHeight - 280);
  const start: Vec2 = fromLeft ? { x: -40, y: startY } : { x: cityDef.worldWidth + 40, y: startY };
  const end: Vec2 = fromLeft ? { x: cityDef.worldWidth + 40, y: endY } : { x: -40, y: endY };

  const baseSec = Math.max(8, city.telemetry.grossCashPerSec);
  const rewardCash = Math.round(baseSec * (isGolden ? 26 : 12));

  city.nextEntitySeq += 1;
  const drone: DroneState = {
    id: `${city.cityId}-drone-${city.nextEntitySeq}`,
    kind: isGolden ? 'golden' : 'standard',
    pos: { ...start },
    start,
    end,
    progress: 0,
    speed: isGolden ? 0.085 : 0.068,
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

  // Timers
  if (city.goldenBoostRemainingSec > 0) {
    city.goldenBoostRemainingSec = Math.max(0, city.goldenBoostRemainingSec - dt);
  }
  for (const dr of city.dispatchers) {
    if (dr.activeRemainingSec > 0) dr.activeRemainingSec = Math.max(0, dr.activeRemainingSec - dt);
    if (dr.cooldownRemainingSec > 0) dr.cooldownRemainingSec = Math.max(0, dr.cooldownRemainingSec - dt);
  }

  // Hold-to-Dispatch surge
  if (city.surgeHolding && city.surgeEnergy > 1) {
    city.surgeEnergy = Math.max(0, city.surgeEnergy - dt * 22);
    city.surgeMultiplier = Math.min(2.6, city.surgeMultiplier + dt * 2.4);
  } else {
    if (city.surgeHolding && city.surgeEnergy <= 1) {
      city.surgeHolding = false;
    }
    city.surgeEnergy = Math.min(100, city.surgeEnergy + dt * 15);
    city.surgeMultiplier = Math.max(1.0, city.surgeMultiplier - dt * 1.1);
  }

  const martaActive = getDispatcherActive(city, 'fleet-surge');
  const kenjiActive = getDispatcherActive(city, 'hub-lockdown');
  const concourseCapMult = 1 + (city.concourseLevel - 1) * 0.25;
  const fleetLevelMult = 1 + (city.fleetLevel - 1) * 0.24;
  const hubLevelMult = 1 + (city.hubLevel - 1) * 0.28;
  const surgeSpeedBoost = city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.65 : 1;

  // 1. Station arrivals & overcrowding state machine
  const nonHubCount = Math.max(1, city.stations.length - 1);
  let activeCrisisCount = 0;

  for (const st of city.stations) {
    if (st.isHub) continue;
    st.capacity = Math.round((44 + st.localBoostLevel * 12) * concourseCapMult);
    const demandScale = 1 + (city.concourseLevel - 1) * 0.12;
    const arrivals = (st.effectiveDemandPerMin / 60) * demandScale * dt * (kenjiActive ? 0.35 : 1.0);
    st.queue = Math.min(st.capacity, st.queue + arrivals);

    const fill = st.queue / Math.max(1, st.capacity);
    const wasCrisis = st.crisisActive;

    if (fill >= 0.95) {
      if (!kenjiActive) {
        st.crisisTimer = Math.min(CRISIS_GRACE_SEC, st.crisisTimer + dt);
      }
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

  // Flag congested/crisis lines
  for (const line of city.lines) {
    line.congested = line.stopIds.some((id) => {
      const s = city.stations.find((st) => st.id === id);
      return Boolean(s && !s.isHub && s.crisisActive);
    });
  }

  // Local Civic Morale drift (strictly per-city!)
  if (activeCrisisCount > 0) {
    city.morale = Math.max(15, city.morale - dt * 0.65 * activeCrisisCount);
  } else {
    const anyCongested = city.stations.some((s) => !s.isHub && s.alertLevel === 'congested');
    const recovery = anyCongested ? 0.04 : 0.24;
    city.morale = Math.min(100, city.morale + dt * recovery);
  }

  // 2. Move vehicles along lines & board/unload
  for (const line of city.lines) {
    if (line.polyline.length < 2) continue;
    const stopProgresses = findStopProgresses(line, city.stations);
    const lineVehicles = city.vehicles.filter((v) => v.lineId === line.id);

    for (const v of lineVehicles) {
      if (v.brokenDown) continue;
      const variant = getVariantById(v.variantId);
      const loadRatio = v.passengers / Math.max(1, variant.capacity);

      if (v.dwellTimer > 0) {
        v.dwellTimer = Math.max(0, v.dwellTimer - dt);
        continue;
      }

      const prevProg = v.segmentProgress;
      const congestionSpeedMult = line.congested ? 0.7 : 1.0;
      const pxPerSec =
        88 *
        variant.speedMult *
        fleetLevelMult *
        surgeSpeedBoost *
        (martaActive ? 1.8 : 1.0) *
        congestionSpeedMult;

      const deltaProg = (pxPerSec * dt) / Math.max(1, line.totalLength);
      let nextProg = prevProg + deltaProg * v.direction;

      // Check station arrival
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

      // Check polyline endpoints
      if (!hitStop && nextProg >= 1) {
        nextProg = 1;
        v.direction = -1;
        hitStop = stopProgresses[stopProgresses.length - 1] ?? null;
      } else if (!hitStop && nextProg <= 0) {
        nextProg = 0;
        v.direction = 1;
        hitStop = stopProgresses[0] ?? null;
      }

      v.segmentProgress = hitStop ? hitStop.progress : nextProg;
      const sampled = samplePolyline(line.polyline, line.segmentLengths, line.totalLength, v.segmentProgress);
      v.pos = sampled.pos;
      v.angle = sampled.angle + (v.direction === -1 ? Math.PI : 0);
      v.segmentIndex = sampled.segmentIndex;

      // Overloaded reliability wear during live crisis only
      if (line.congested && loadRatio >= 0.9) {
        const wearRate = (100 - variant.reliability) * 0.12 + 0.55;
        v.reliability = Math.max(0, v.reliability - wearRate * dt);
        if (v.reliability <= 0) {
          v.brokenDown = true;
          v.dwellTimer = 0;
          continue;
        }
      } else {
        // Passive maintenance keeps vehicles healthy in normal play
        v.reliability = Math.min(variant.reliability, v.reliability + dt * 0.65);
      }

      if (hitStop) {
        const st = city.stations.find((s) => s.id === hitStop.stationId);
        if (st) {
          v.atStationId = st.id;
          let dwellBase = 1.05;
          if (st.alertLevel === 'congested' || st.alertLevel === 'critical') dwellBase = 1.45;
          if (st.alertLevel === 'crisis') dwellBase = 2.15;
          if (martaActive) dwellBase *= 0.5;
          v.dwellTimer = dwellBase;

          if (st.isHub) {
            const unloaded = v.passengers;
            if (unloaded > 0) {
              v.passengers = 0;
              city.hubQueue += unloaded;
              v.lastBoardedCount = unloaded;
              v.lastBoardedTick = state.simTimeSec;
            }
          } else {
            const freeSeats = Math.max(0, variant.capacity - v.passengers);
            const boarded = Math.min(freeSeats, Math.floor(st.queue));
            if (boarded > 0) {
              st.queue -= boarded;
              v.passengers += boarded;
              v.lastBoardedCount = boarded;
              v.lastBoardedTick = state.simTimeSec;
            }
          }
        }
      }
    }
  }

  // 3. Hub Clearing converts queued riders into cash
  city.hubCapacity = Math.round(110 + (city.hubLevel - 1) * 35);
  const hubRatePerSec =
    (46 / 60) *
    hubLevelMult *
    (kenjiActive ? 2.1 : 1.0) *
    (city.surgeMultiplier > 1.01 ? 1 + (city.surgeMultiplier - 1) * 0.55 : 1);
  const cleared = Math.min(city.hubQueue, hubRatePerSec * dt);
  if (cleared > 0) {
    city.hubQueue -= cleared;
    const fare = getAverageFarePerRider(city, company);
    const earned = cleared * fare;
    city.cash += earned;
    city.lifetimeCashEarned += earned;
    city.lifetimeRiders += cleared;
  }

  // Continuous gentle baseline commuter fare flow from active stops (ensures smooth idle feel between bus arrivals)
  const ambientRate = Math.min(city.telemetry.fleetRate, city.telemetry.hubRate) * 0.14;
  if (ambientRate > 0) {
    const ambientRiders = (ambientRate / 60) * dt;
    const ambientEarned = ambientRiders * getAverageFarePerRider(city, company);
    city.cash += ambientEarned;
    city.lifetimeCashEarned += ambientEarned;
    city.lifetimeRiders += ambientRiders;
  }

  // 4. Aerial & Golden Drones
  city.droneSpawnTimer -= dt;
  if (city.droneSpawnTimer <= 0 && city.drones.length < 2) {
    spawnDrone(cityDef, city);
    city.droneSpawnTimer = 24 + Math.random() * 18;
  }
  for (let i = city.drones.length - 1; i >= 0; i--) {
    const dr = city.drones[i];
    dr.progress += dr.speed * dt;
    dr.pos = {
      x: dr.start.x + (dr.end.x - dr.start.x) * dr.progress,
      y: dr.start.y + (dr.end.y - dr.start.y) * dr.progress + Math.sin(dr.progress * Math.PI * 3) * 18,
    };
    if (dr.progress >= 1) {
      city.drones.splice(i, 1);
    }
  }

  recomputeCityTelemetry(city, company);
}

function tickCitySafeBackground(city: CityState, company: CompanyState | null, dt: number): void {
  if (!city.founded) return;
  // Zero offline/background losses invariant: balanced steady-state only.
  const safeRatePerSec = Math.max(2, city.lastSafeBackgroundCashPerSec * 0.85);
  const earned = safeRatePerSec * dt;
  city.cash += earned;
  city.lifetimeCashEarned += earned;
  city.lifetimeRiders += earned / Math.max(8, getAverageFarePerRider(city, company));
  // Safely clear crisis states in background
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
  const capped = Math.min(12 * 3600, elapsedSeconds); // Cap catch-up at 12 hours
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
    // Strict Zero Offline Losses: balanced safe rate, never negative, never crisis/fines
    const safeCashPerSec = Math.max(2, city.lastSafeBackgroundCashPerSec * 0.8);
    const cashEarned = Math.round(safeCashPerSec * capped);
    const ridersServed = Math.round(cashEarned / Math.max(8, getAverageFarePerRider(city, state.company)));

    city.cash += cashEarned;
    city.lifetimeCashEarned += cashEarned;
    city.lifetimeRiders += ridersServed;

    // Reset transient stress safely while away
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

  if (!evalRes.valid) {
    return { ok: false, reason: evalRes.reason ?? 'Invalid location', events };
  }

  const line = city.lines.find((l) => l.id === evalRes.targetLineId);
  if (!line) return { ok: false, reason: 'No active corridor', events };

  city.cash -= evalRes.cost;
  city.stationsPlacedCount += 1;

  const newName = generateStationName(evalRes.districtName, city.stations.length + city.stationsPlacedCount);
  const st: StationState = {
    id: makeStationId(city, 'stop'),
    name: newName,
    districtId: evalRes.districtId ?? cityDef.hubDistrictId,
    districtName: evalRes.districtName,
    pos: evalRes.snappedPos,
    isHub: false,
    lineId: line.id,
    queue: 2,
    capacity: Math.round(44 * (1 + (city.concourseLevel - 1) * 0.25)),
    baseDemandPerMin: evalRes.baseDemandPerMin,
    effectiveDemandPerMin: evalRes.effectiveDemandPerMin,
    catchmentRadius: CATCHMENT_RADIUS,
    alertLevel: 'nominal',
    crisisTimer: 0,
    crisisActive: false,
    finePerSec: 0,
    localBoostLevel: 0,
  };

  city.stations.push(st);
  line.stopIds.push(st.id);
  recomputeStationDemands(city);
  rebuildLineGeometry(cityDef, city, line);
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
  events.push({ kind: 'station-placed', message: `Opened ${st.name}`, pos: st.pos });
  checkAchievements(state, events, nowMs);
  return { ok: true, stationId: st.id, events };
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
  if (city.cash < cost) {
    return { ok: false, reason: `Need $${cost.toLocaleString()}`, events };
  }

  city.cash -= cost;
  if (stage === 'concourse') {
    city.concourseLevel += 1;
    const capMult = 1 + (city.concourseLevel - 1) * 0.25;
    for (const s of city.stations) {
      if (!s.isHub) s.capacity = Math.round((44 + s.localBoostLevel * 12) * capMult);
    }
  } else if (stage === 'fleet') {
    city.fleetLevel += 1;
  } else {
    city.hubLevel += 1;
    city.hubCapacity = Math.round(110 + (city.hubLevel - 1) * 35);
    // Immediate relief burst when expanding hub clearing
    city.hubQueue = Math.max(0, city.hubQueue - 18);
  }

  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'upgrade', message: `${stage.toUpperCase()} Lv ${level + 1}` });
  return { ok: true, events };
}

export function buyVehicle(
  state: GameState,
  lineId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events };
  const variant = getVariantById(line.variantId);
  if (city.cash < variant.vehicleCost) {
    return { ok: false, reason: `Need $${variant.vehicleCost.toLocaleString()}`, events };
  }

  city.cash -= variant.vehicleCost;
  const progress = Math.random() * 0.8 + 0.1;
  const sampled = samplePolyline(line.polyline, line.segmentLengths, line.totalLength, progress);
  city.vehicles.push({
    id: makeVehicleId(city),
    lineId: line.id,
    mode: line.mode,
    variantId: variant.id,
    segmentIndex: sampled.segmentIndex,
    segmentProgress: progress,
    direction: Math.random() < 0.5 ? 1 : -1,
    passengers: 0,
    dwellTimer: 0,
    reliability: variant.reliability,
    brokenDown: false,
    atStationId: null,
    pos: sampled.pos,
    angle: sampled.angle,
    lastBoardedCount: 0,
    lastBoardedTick: 0,
  });

  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'upgrade', message: `Deployed ${variant.name}` });
  return { ok: true, events };
}

export function setLineVariant(
  state: GameState,
  lineId: string,
  variantId: string
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const line = city.lines.find((l) => l.id === lineId);
  if (!line) return { ok: false, reason: 'Line not found', events };
  const variant = getVariantById(variantId);
  if (variant.mode !== line.mode) return { ok: false, reason: 'Incompatible mode', events };

  const nonHubStops = line.stopIds.filter((id) => !city.stations.find((s) => s.id === id)?.isHub).length;
  if (nonHubStops > variant.maxStops) {
    return {
      ok: false,
      reason: `${variant.name} supports max ${variant.maxStops} stops (line has ${nonHubStops})`,
      events,
    };
  }

  line.variantId = variant.id;
  for (const v of city.vehicles) {
    if (v.lineId === line.id) {
      v.variantId = variant.id;
      v.reliability = Math.min(v.reliability, variant.reliability);
      if (variant.reliability > v.reliability) v.reliability = variant.reliability;
    }
  }
  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'upgrade', message: `Fleet switched to ${variant.name}` });
  return { ok: true, events };
}

export function unlockSecondMode(
  state: GameState,
  nowMs: number = Date.now()
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const newMode: TransitMode | null = !city.unlockedModes.includes('tram')
    ? 'tram'
    : !city.unlockedModes.includes('bus')
      ? 'bus'
      : null;

  if (!newMode) return { ok: false, reason: 'Both v1 modes active', events };
  if (city.cash < SECOND_MODE_UNLOCK_COST) {
    return { ok: false, reason: `Need $${SECOND_MODE_UNLOCK_COST.toLocaleString()}`, events };
  }

  city.cash -= SECOND_MODE_UNLOCK_COST;
  city.unlockedModes.push(newMode);

  const meta = MODE_META[newMode];
  const defaultVariant = getVariantsForMode(newMode)[1] ?? getVariantsForMode(newMode)[0];
  const hub = city.stations.find((s) => s.isHub)!;
  const lineId = makeLineId(city.cityId, newMode);
  const line: TransitLineState = {
    id: lineId,
    code: meta.lineCode,
    name: meta.lineName,
    mode: newMode,
    color: meta.color,
    variantId: defaultVariant.id,
    stopIds: [hub.id],
    polyline: [],
    segmentLengths: [],
    totalLength: 1,
    congested: false,
  };

  // Pick a high-demand open district stop (ideally across a bridge!)
  const crossBridgeCandidate =
    city.cityId === 'vespera-bay'
      ? { x: 920, y: 260, name: 'Eastgate Quay' }
      : { x: 965, y: 745, name: 'Rivergate Plaza' };
  const district = findDistrictAt(cityDef, crossBridgeCandidate);
  const newStop: StationState = {
    id: makeStationId(city, 'mode'),
    name: crossBridgeCandidate.name,
    districtId: district?.id ?? cityDef.hubDistrictId,
    districtName: district?.name ?? 'Cross-River District',
    pos: { x: crossBridgeCandidate.x, y: crossBridgeCandidate.y },
    isHub: false,
    lineId,
    queue: 4,
    capacity: Math.round(48 * (1 + (city.concourseLevel - 1) * 0.25)),
    baseDemandPerMin: Math.round(((district?.demandDensity ?? 1.3) * 15) * 10) / 10,
    effectiveDemandPerMin: 15,
    catchmentRadius: CATCHMENT_RADIUS,
    alertLevel: 'nominal',
    crisisTimer: 0,
    crisisActive: false,
    finePerSec: 0,
    localBoostLevel: 0,
  };

  city.stations.push(newStop);
  line.stopIds.push(newStop.id);
  city.lines.push(line);
  recomputeStationDemands(city);
  rebuildLineGeometry(cityDef, city, line);

  const sampled = samplePolyline(line.polyline, line.segmentLengths, line.totalLength, 0.22);
  city.vehicles.push({
    id: makeVehicleId(city),
    lineId,
    mode: newMode,
    variantId: defaultVariant.id,
    segmentIndex: sampled.segmentIndex,
    segmentProgress: 0.22,
    direction: 1,
    passengers: 6,
    dwellTimer: 0,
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
    buildModeUnlockedArticle(
      city.cityId,
      city.gazetteEdition + 1,
      state.company?.name ?? 'Transit Authority',
      cityDef.name,
      meta.label,
      nowMs
    )
  );
  events.push({ kind: 'mode-unlocked', message: `${meta.label} Corridor Live` });
  checkAchievements(state, events, nowMs);
  return { ok: true, events };
}

export function triggerDispatcher(
  state: GameState,
  dispatcherId: 'marta-vance' | 'kenji-sato'
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const def = DISPATCHERS.find((d) => d.id === dispatcherId);
  const rt = city.dispatchers.find((d) => d.id === dispatcherId);
  if (!def || !rt) return { ok: false, reason: 'Dispatcher unavailable', events };
  if (rt.activeRemainingSec > 0) return { ok: false, reason: 'Already active', events };
  if (rt.cooldownRemainingSec > 0) {
    return { ok: false, reason: `Cooling down (${Math.ceil(rt.cooldownRemainingSec)}s)`, events };
  }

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
  }
  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'dispatcher', message: `${def.name} deployed` });
  return { ok: true, events };
}

export function setSurgeHolding(state: GameState, holding: boolean): SimEvent[] {
  const city = state.cities[state.activeCityId];
  const wasHolding = city.surgeHolding;
  city.surgeHolding = holding;
  if (holding && !wasHolding && city.surgeEnergy > 10) {
    // Immediate burst relief at hub
    city.hubQueue = Math.max(0, city.hubQueue - 4);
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
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const veh = city.vehicles.find((v) => v.id === vehicleId);
  if (!veh) return { ok: false, reason: 'Vehicle not found', cost: 0, events };
  const cost = getRepairCost(city, veh.variantId);
  if (city.cash > 0 && city.cash < cost) {
    return { ok: false, reason: `Need $${cost}`, cost, events };
  }
  const variant = getVariantById(veh.variantId);
  city.cash -= cost;
  veh.brokenDown = false;
  veh.reliability = variant.reliability;
  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'repair', message: cost === 0 ? 'Emergency Tow Complete ($0)' : `Vehicle Repaired (-$${cost})` });
  return { ok: true, cost, events };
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
  const events: SimEvent[] = [];
  const city = state.cities[state.activeCityId];
  const st = city.stations.find((s) => s.id === stationId);
  if (!st || st.isHub) return { ok: false, reason: 'Invalid station', cost: 0, events };
  const cost = Math.round(145 * Math.pow(1.65, st.localBoostLevel));
  if (city.cash < cost) return { ok: false, reason: `Need $${cost}`, cost, events };
  city.cash -= cost;
  st.localBoostLevel += 1;
  st.capacity = Math.round((44 + st.localBoostLevel * 12) * (1 + (city.concourseLevel - 1) * 0.25));
  st.queue = Math.max(0, st.queue - 6);
  recomputeCityTelemetry(city, state.company);
  events.push({ kind: 'upgrade', message: `${st.name} platform expanded` });
  return { ok: true, cost, events };
}

export function switchCity(
  state: GameState,
  targetCityId: CityId,
  nowMs: number = Date.now()
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.activeCityId === targetCityId) return events;

  // Release surge hold on old city
  state.cities[state.activeCityId].surgeHolding = false;
  state.cities[state.activeCityId].surgeMultiplier = 1;

  state.activeCityId = targetCityId;
  const target = state.cities[targetCityId];
  if (!target.founded) {
    target.founded = true;
    const def = getCityDef(targetCityId);
    pushGazette(
      target,
      buildFoundingArticle(
        targetCityId,
        def.name,
        state.company?.name ?? 'Transit Authority',
        MODE_META[target.unlockedModes[0]].label,
        getVariantById(target.lines[0].variantId).name,
        nowMs
      )
    );
  }
  recomputeCityTelemetry(target, state.company);
  events.push({ kind: 'city-switched', message: getCityDef(targetCityId).name });
  checkAchievements(state, events, nowMs);
  return events;
}

export function sendSeedGrant(
  state: GameState,
  fromCityId: CityId,
  toCityId: CityId
): { ok: boolean; reason?: string; events: SimEvent[] } {
  const events: SimEvent[] = [];
  if (fromCityId === toCityId) return { ok: false, reason: 'Select another city', events };
  const from = state.cities[fromCityId];
  const to = state.cities[toCityId];
  if (to.seedGrantReceived) {
    return { ok: false, reason: 'Seed grant already used for this city', events };
  }
  if (from.cash < CORPORATE_SEED_GRANT_MIN_BALANCE) {
    return {
      ok: false,
      reason: `Source city needs $${CORPORATE_SEED_GRANT_MIN_BALANCE.toLocaleString()}+ surplus`,
      events,
    };
  }
  from.cash -= CORPORATE_SEED_GRANT_AMOUNT;
  to.cash += CORPORATE_SEED_GRANT_AMOUNT;
  to.seedGrantReceived = true;
  if (state.company) state.company.corporateGrantSentCount += 1;
  events.push({ kind: 'upgrade', message: `Wired $${CORPORATE_SEED_GRANT_AMOUNT.toLocaleString()} Seed Grant` });
  return { ok: true, events };
}

export function getNextStationCost(city: CityState): number {
  return getStationPlacementCost(city);
}

export function spawnDebugDrone(state: GameState, kind: 'standard' | 'golden' = 'golden'): void {
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(state.activeCityId);
  const rewardCash = Math.round(Math.max(120, city.telemetry.grossCashPerSec * (kind === 'golden' ? 24 : 12)));
  city.nextEntitySeq += 1;
  city.drones.push({
    id: `${city.cityId}-drone-${city.nextEntitySeq}`,
    kind,
    pos: { x: 240, y: 260 },
    start: { x: -30, y: 240 },
    end: { x: cityDef.worldWidth + 30, y: 420 },
    progress: 0.25,
    speed: 0.05,
    rewardCash,
    goldenBoostSec: kind === 'golden' ? 20 : 0,
  });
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
