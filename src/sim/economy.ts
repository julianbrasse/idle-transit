import {
  ACHIEVEMENTS,
  BASE_LINE_VEHICLE_CAP,
  COMPANY_PRESTIGE_REQ,
  DAY_PERIODS,
  DEPOT_AUTO_REPAIR_SEC,
  DEPOT_BAY_CAPACITY,
  DEPOT_BUILD_BASE_COST,
  DEPOT_TRACK_AUTO_MAINT_LEVEL,
  DEPOT_UPGRADE_COSTS,
  GATEWAY_MAX_LEVEL,
  GATEWAY_TRANSFER_LIMITS,
  LANE_TIER_META,
  MAX_DEPOT_LEVEL,
  MAX_LINE_LANE_LEVEL,
  MODE_BASE_LINE_COST,
  MODE_DEPOT_META,
  MODE_FARE_PRESETS,
  MODE_META,
  NEW_LINE_COST,
  OFFLINE_CAP_TIERS_SEC,
  SCHEDULE_FREQUENCIES,
  UPGRADE_COSTS,
  createDefaultModeFarePrices,
  createDefaultScheduleMatrix,
  getVariantById,
  getVariantsForMode,
  roundNiceCost,
} from './catalog';
import type {
  BottleneckStage,
  CityState,
  CompanyState,
  DayPeriod,
  DispatcherDef,
  GameState,
  MasterplanUpgradeId,
  MoraleFactor,
  RushPhase,
  ScheduleFrequency,
  StationState,
  TransitLineState,
  TransitMode,
  VariantDef,
} from './types';

export function formatMoney(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

export function formatRate(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}K/s`;
  return `${sign}$${abs.toFixed(abs >= 10 ? 0 : 1)}/s`;
}

export function getMasterplanBonus(
  company: CompanyState | null,
  id: MasterplanUpgradeId,
  perRank: number,
): number {
  const rank = company?.masterplanRanks?.[id] ?? 0;
  return 1 + rank * perRank;
}

export function getOfflineCapSeconds(company: CompanyState | null): number | null {
  const rank = Math.max(0, Math.min(OFFLINE_CAP_TIERS_SEC.length - 1, company?.masterplanRanks?.['offline-cap'] ?? 0));
  const val = OFFLINE_CAP_TIERS_SEC[rank];
  return val === undefined ? 12 * 3600 : val;
}

export function getNewLineCost(city: CityState, mode: TransitMode): number {
  const existing = city.lines.filter((l) => l.mode === mode).length;
  const base = MODE_BASE_LINE_COST[mode] ?? NEW_LINE_COST;
  return roundNiceCost(base * Math.pow(1.45, existing));
}

export function getLineUpgradeCost(
  line: TransitLineState,
  kind: 'capacity' | 'lanes' | 'depot' | 'speed' | 'dwell',
): number {
  const lvl = line.upgrades?.[kind] ?? 0;
  const base = kind === 'depot' ? 500 : kind === 'lanes' ? 450 : kind === 'capacity' ? 350 : 300;
  const scale = kind === 'depot' ? 1.68 : kind === 'lanes' ? 1.8 : 1.58;
  const modeMult = Math.max(1, MODE_META[line.mode].fareBonus * 0.85);
  return roundNiceCost(base * modeMult * Math.pow(scale, lvl));
}

export function getStationLevelUpgradeCost(station: StationState): number {
  const unifiedLvl = (station.localBoostLevel ?? 0) + (station.interchangeLevel ?? 0);
  return roundNiceCost(220 * Math.pow(1.65, unifiedLvl));
}

export function getUpgradeCost(stage: BottleneckStage, level: number): number {
  const n = Math.max(0, level - 1);
  if (stage === 'concourse') {
    return roundNiceCost(UPGRADE_COSTS.concourseBase * Math.pow(UPGRADE_COSTS.concourseScale, n));
  }
  if (stage === 'fleet') {
    return roundNiceCost(UPGRADE_COSTS.fleetBase * Math.pow(UPGRADE_COSTS.fleetScale, n));
  }
  return roundNiceCost(UPGRADE_COSTS.hubBase * Math.pow(UPGRADE_COSTS.hubScale, n));
}

export function getDispatcherUpgradeCost(def: DispatcherDef, level: number): number {
  return roundNiceCost(def.upgradeBaseCost * Math.pow(1.75, Math.max(0, level - 1)));
}

/** Flat unit pricing per vehicle (no exponential curve!) */
export function getVehicleDeployCost(
  _city: CityState,
  _line: TransitLineState,
  variant: VariantDef,
): number {
  return roundNiceCost(variant.vehicleCost);
}

export function getVariantSwitchCost(
  city: CityState,
  line: TransitLineState,
  newVariantId: string,
): number {
  if (newVariantId === line.variantId) return 0;
  const oldVar = getVariantById(line.variantId);
  const newVar = getVariantById(newVariantId);
  if (newVar.vehicleCost <= oldVar.vehicleCost) return 0;
  const vehCount = Math.max(1, city.vehicles.filter((v) => v.lineId === line.id).length);
  return roundNiceCost((newVar.vehicleCost - oldVar.vehicleCost) * vehCount * 0.75);
}

export function getLineModeChangeCost(
  line: TransitLineState,
  targetMode: TransitMode,
  city?: CityState | null,
  company?: CompanyState | null,
): number {
  if (targetMode === line.mode) return 0;
  const vehCount = city ? Math.max(1, city.vehicles.filter((v) => v.lineId === line.id).length) : 1;
  const oldVar = getVariantById(line.variantId);
  const unlocked = new Set(company?.unlockedVariantIds ?? []);
  const targetPool = getVariantsForMode(targetMode);
  const targetVar =
    targetPool.find((v) => v.starterUnlocked || unlocked.has(v.id)) ?? targetPool[0];
  const baseLineDiff = Math.max(
    0,
    (MODE_BASE_LINE_COST[targetMode] ?? NEW_LINE_COST) - (MODE_BASE_LINE_COST[line.mode] ?? NEW_LINE_COST),
  );
  const vehDiff = targetVar
    ? Math.max(0, targetVar.vehicleCost - oldVar.vehicleCost) * vehCount * 0.75
    : 0;
  return roundNiceCost(Math.max(180, baseLineDiff * 0.7 + vehDiff));
}

// Physical Per-Mode Depots (bay capacity, scheduling unlock, auto-recall & Lv 3+ track auto-maintenance)
export function getNextDepotBuildCost(city: CityState, mode: TransitMode = 'bus'): number {
  const modeCount = (city.depots ?? []).filter((d) => (d.mode ?? 'bus') === mode).length;
  const base = MODE_DEPOT_META[mode]?.baseCost ?? DEPOT_BUILD_BASE_COST;
  return roundNiceCost(base * Math.pow(1.8, modeCount));
}

export function getDepotUpgradeCost(level: number): number {
  const idx = Math.max(0, Math.min(DEPOT_UPGRADE_COSTS.length - 1, level));
  return DEPOT_UPGRADE_COSTS[idx] ?? 15000;
}

export function hasModeDepot(city: CityState, mode: TransitMode): boolean {
  return (city.depots ?? []).some((d) => (d.mode ?? 'bus') === mode);
}

export function getModeDepotCapacity(
  city: CityState,
  company: CompanyState | null | undefined,
  mode: TransitMode
): number {
  const depots = (city.depots ?? []).filter((d) => (d.mode ?? 'bus') === mode);
  if (depots.length === 0) return 0;
  let bays = 0;
  for (const d of depots) {
    const lvl = Math.max(1, Math.min(MAX_DEPOT_LEVEL, Math.round(d.level ?? 1)));
    bays += DEPOT_BAY_CAPACITY[lvl] ?? 4;
  }
  const researchBonus = (company?.masterplanRanks?.['line-fleet-cap'] ?? 0) * 2;
  return bays + researchBonus;
}

export function getModeDepotAutoRepairSec(city: CityState, mode: TransitMode): number {
  const depots = (city.depots ?? []).filter((d) => (d.mode ?? 'bus') === mode);
  let best = 0;
  for (const d of depots) {
    const lvl = Math.max(1, Math.min(MAX_DEPOT_LEVEL, Math.round(d.level ?? 1)));
    const sec = DEPOT_AUTO_REPAIR_SEC[lvl] ?? 0;
    if (sec > 0 && (best === 0 || sec < best)) best = sec;
  }
  return best;
}

export function hasModeTrackAutoMaint(city: CityState, mode: TransitMode): boolean {
  return (city.depots ?? []).some(
    (d) => (d.mode ?? 'bus') === mode && (d.level ?? 1) >= DEPOT_TRACK_AUTO_MAINT_LEVEL
  );
}

export function getCityDepotCapacity(city: CityState, company?: CompanyState | null): number {
  const depots = city.depots ?? [];
  let bays = 0;
  for (const d of depots) {
    const lvl = Math.max(1, Math.min(MAX_DEPOT_LEVEL, Math.round(d.level ?? 1)));
    bays += DEPOT_BAY_CAPACITY[lvl] ?? 4;
  }
  const researchBonus = (company?.masterplanRanks?.['line-fleet-cap'] ?? 0) * 2;
  return Math.max(4, bays + researchBonus);
}

export function getCityDepotAutoRepairSec(city: CityState): number {
  const depots = city.depots ?? [];
  let best = 0;
  for (const d of depots) {
    const lvl = Math.max(1, Math.min(MAX_DEPOT_LEVEL, Math.round(d.level ?? 1)));
    const sec = DEPOT_AUTO_REPAIR_SEC[lvl] ?? 0;
    if (sec > 0 && (best === 0 || sec < best)) best = sec;
  }
  return best;
}

export function getLineTrackServiceCost(line: TransitLineState): number {
  const missing = Math.max(0, 100 - (line.trackCondition ?? 100));
  if (missing < 1) return 0;
  const modeMult = Math.max(1, MODE_META[line.mode].fareBonus * 0.65);
  return roundNiceCost(Math.max(40, missing * 4.5 * modeMult));
}

export function getMaxLineLaneLevel(company: CompanyState | null, mode: TransitMode): number {
  if (!MODE_META[mode].isSurfaceRoad) return 0;
  const techRank = company?.masterplanRanks?.['dedicated-lanes'] ?? 0;
  return techRank >= 1 ? MAX_LINE_LANE_LEVEL : 2;
}

export function getVariantEffectiveStats(
  variant: VariantDef,
  company: CompanyState | null,
): { capacity: number; speedMult: number; reliability: number; rank: number } {
  const rank = company?.variantRanks?.[variant.id] ?? 0;
  return {
    capacity: Math.round(variant.capacity * (1 + rank * 0.15)),
    speedMult: Math.round(variant.speedMult * (1 + rank * 0.1) * 100) / 100,
    reliability: Math.min(99, Math.round((variant.reliability + rank * 1.5) * 10) / 10),
    rank,
  };
}

export function getLineEffectiveCapacity(
  line: TransitLineState,
  variantCap: number,
  company?: CompanyState | null,
): number {
  const legacyCapLvl = line.upgrades?.capacity ?? 0;
  const researchCapRank = company?.masterplanRanks?.['unit-capacity'] ?? 0;
  const vRank = company?.variantRanks?.[line.variantId] ?? 0;
  return Math.round(
    variantCap * (1 + vRank * 0.15) * (1 + legacyCapLvl * 0.2) * (1 + researchCapRank * 0.15)
  );
}

export function getLineVehicleCap(
  line: TransitLineState,
  company: CompanyState | null,
  _city?: CityState | null,
): number {
  const depot = line.upgrades?.depot ?? 0;
  const researchBonus = company?.masterplanRanks?.['line-fleet-cap'] ?? 0;
  return BASE_LINE_VEHICLE_CAP + depot + researchBonus;
}

// Time-of-Day Schedule Matrix
export function getDayPeriodForHour(hour: number): DayPeriod {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6 && h < 10) return 'morning';
  if (h >= 10 && h < 16) return 'midday';
  if (h >= 16 && h < 21) return 'evening';
  return 'night';
}

export function getLineActiveScheduleEffect(
  line: TransitLineState,
  hour: number,
  city?: CityState | null,
): {
  period: DayPeriod;
  periodLabel: string;
  frequency: ScheduleFrequency;
  freqLabel: string;
  speedMult: number;
  wearMult: number;
  reliabilityRegenBonus: number;
  activeFleetFraction: number;
  isNight: boolean;
} {
  const period = getDayPeriodForHour(hour);
  const periodMeta = DAY_PERIODS.find((p) => p.id === period) ?? DAY_PERIODS[1];
  const unlocked = city ? hasModeDepot(city, line.mode) : true;
  const matrix = line.scheduleMatrix ?? createDefaultScheduleMatrix();
  const freq = unlocked ? ((matrix[period] ?? 1.0) as ScheduleFrequency) : 1.0;
  const meta = SCHEDULE_FREQUENCIES.find((f) => f.value === freq) ?? SCHEDULE_FREQUENCIES[1];
  return {
    period,
    periodLabel: periodMeta.label,
    frequency: meta.value,
    freqLabel: meta.label,
    speedMult: meta.speedMult,
    wearMult: meta.wearMult,
    reliabilityRegenBonus: meta.regenPerSec,
    activeFleetFraction: meta.activeFleetFraction,
    isNight: period === 'night',
  };
}

export function getLineScheduleForecast(
  city: CityState,
  _company: CompanyState | null,
  line: TransitLineState
): {
  rushCoveragePct: number;
  nightActiveUnits: number;
  restingBaysUsed: number;
  nightFareMult: number;
  underScheduledRush: boolean;
} {
  const vehicles = city.vehicles.filter((v) => v.lineId === line.id).length;
  const matrix = line.scheduleMatrix ?? createDefaultScheduleMatrix();
  const mMeta = SCHEDULE_FREQUENCIES.find((f) => f.value === matrix.morning) ?? SCHEDULE_FREQUENCIES[1];
  const eMeta = SCHEDULE_FREQUENCIES.find((f) => f.value === matrix.evening) ?? SCHEDULE_FREQUENCIES[1];
  const nMeta = SCHEDULE_FREQUENCIES.find((f) => f.value === matrix.night) ?? SCHEDULE_FREQUENCIES[1];
  const avgRushFrac = (mMeta.activeFleetFraction + eMeta.activeFleetFraction) * 0.5;
  const rushCoveragePct = Math.round(avgRushFrac * 100);
  const nightActiveUnits = vehicles > 0 ? Math.max(1, Math.round(vehicles * nMeta.activeFleetFraction)) : 0;
  const restingBaysUsed = Math.max(0, vehicles - nightActiveUnits);
  const nightFareMult = 1 + (line.nightFareSurchargePct ?? 0) / 100;
  const underScheduledRush = hasModeDepot(city, line.mode) && avgRushFrac < 0.72 && line.loadFactor > 0.55;
  return { rushCoveragePct, nightActiveUnits, restingBaysUsed, nightFareMult, underScheduledRush };
}

export function getCityTransferLimit(city: CityState, company: CompanyState | null): number {
  const lvl = Math.min(GATEWAY_MAX_LEVEL, Math.max(0, city.gatewayLevel ?? 0));
  const base = GATEWAY_TRANSFER_LIMITS[lvl] ?? 0;
  const mult = getMasterplanBonus(company, 'treasury-clearing', 0.5);
  return roundNiceCost(base * mult);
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

export function getMaxSurgeBoostPct(company: CompanyState | null): number {
  return 100 + (company?.masterplanRanks?.['dispatch-overdrive'] ?? 0) * 50;
}

export function getMaxSurgeEnergy(company: CompanyState | null): number {
  return 100 + (company?.masterplanRanks?.['dispatch-overdrive'] ?? 0) * 25;
}

export function getModeFareElasticity(mode: TransitMode, price: number): number {
  const defPrice = MODE_FARE_PRESETS[mode].defaultPrice;
  if (price <= 0) return 1.45;
  const r = price / Math.max(1, defPrice);
  if (r < 1) return Math.round((1 + (1 - r) * 0.45) * 100) / 100;
  return Math.round(Math.max(0.55, 1 - (r - 1) * 0.42) * 100) / 100;
}

export function getLineTrafficSpeedMult(
  city: CityState,
  line: TransitLineState,
  company?: CompanyState | null
): number {
  if (!MODE_META[line.mode].isSurfaceRoad) return 1.0;
  const traffic = Math.max(0, Math.min(100, city.trafficIndex ?? 35));
  const sharedLvl = city.sharedLaneLevel ?? 0;
  const researchLvl = company?.masterplanRanks?.['dedicated-lanes'] ?? 0;
  const laneLvl = Math.max(
    0,
    Math.min(MAX_LINE_LANE_LEVEL, Math.max(line.upgrades?.lanes ?? 0, sharedLvl, researchLvl))
  );
  const protection = LANE_TIER_META[laneLvl]?.delayReduction ?? 0;
  return Math.max(0.55, 1 - (traffic / 100) * 0.4 * (1 - protection));
}

export function getLineManagerPassive(
  city: CityState,
  lineId: string,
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
    if (!dr.hired || dr.assignedTargetId !== lineId) continue;
    const scale = 1 + (Math.max(1, dr.level ?? 1) - 1) * 0.15;
    if (dr.id === 'marta-vance') {
      speedMult *= 1 + 0.2 * scale;
      dwellMult *= Math.max(0.5, 1 - 0.15 * scale);
    } else if (dr.id === 'kenji-sato') {
      transferBonusMult *= 1 + 0.25 * scale;
    } else if (dr.id === 'elena-rostova') {
      wearMult *= Math.max(0.15, 1 - 0.5 * Math.min(1.4, scale));
      autoRepairRate += 1.6 * scale;
    } else if (dr.id === 'devon-brooks') {
      fareMult *= 1 + 0.25 * scale;
    } else if (dr.id === 'henrik-lind') {
      wearMult *= Math.max(0.4, 1 - 0.25 * Math.min(1.4, scale));
      autoRepairRate += 1.2 * scale;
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
    if (!dr.hired || dr.assignedTargetId !== 'hub') continue;
    const scale = 1 + (Math.max(1, dr.level ?? 1) - 1) * 0.15;
    if (dr.id === 'kenji-sato') {
      clearMult *= 1 + 0.3 * scale;
      capMult *= 1 + 0.25 * scale;
    } else if (dr.id === 'devon-brooks') {
      cityTransferMult *= 1 + 0.2 * scale;
    }
  }
  return { clearMult, capMult, cityTransferMult };
}

export function getDepotChiefPassive(city: CityState): {
  repairSpeedMult: number;
  wearMult: number;
} {
  let repairSpeedMult = 1;
  let wearMult = 1;
  for (const dr of city.dispatchers) {
    if (!dr.hired || dr.id !== 'henrik-lind') continue;
    const assigned =
      dr.assignedTargetId === 'hub' ||
      (dr.assignedTargetId && city.depots?.some((d) => d.id === dr.assignedTargetId));
    if (!assigned) continue;
    const scale = 1 + (Math.max(1, dr.level ?? 1) - 1) * 0.15;
    repairSpeedMult *= 1 + 0.35 * scale;
    wearMult *= Math.max(0.45, 1 - 0.2 * Math.min(1.5, scale));
  }
  return { repairSpeedMult, wearMult };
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
  const st = city.stations.find((s) => s.id === stationId);
  const unifiedLvl = (st?.localBoostLevel ?? 0) + (st?.interchangeLevel ?? 0);
  const extraLines = Math.min(3, serving.length - 1);
  const hubBonus = Math.max(0, (city.hubLevel ?? 1) - 1) * 0.05;
  let mult = 1 + extraLines * 0.2 + unifiedLvl * 0.12 + hubBonus;
  const hasSurface = serving.some((l) => MODE_META[l.mode].isSurfaceRoad);
  const hasRapid = serving.some((l) => !MODE_META[l.mode].isSurfaceRoad);
  if (hasSurface && hasRapid) mult += 0.25;
  return Math.round(mult * 100) / 100;
}

export function getCityInterchangeBonusPct(city: CityState): number {
  const interchanges = city.stations.filter(
    (s) => city.lines.filter((l) => l.stopIds.includes(s.id)).length >= 2,
  );
  if (interchanges.length === 0) return 0;
  const sumBonus = interchanges.reduce((acc, s) => acc + (getStationInterchangeMult(city, s.id) - 1), 0);
  return Math.round((sumBonus / interchanges.length) * 100);
}

export function getMoraleMultiplier(morale: number): number {
  return Math.round(Math.max(0.75, Math.min(1.25, 0.75 + (morale / 100) * 0.5)) * 100) / 100;
}

export function getAchievementFareMultiplier(company: CompanyState | null): number {
  if (!company) return 1;
  const tiersMap = company.achievementTiers ?? {};
  let pct = 0;
  for (const ach of ACHIEVEMENTS) {
    const unlockedCount = Math.min(ach.tiers.length, tiersMap[ach.id] ?? 0);
    for (let i = 0; i < unlockedCount; i++) {
      pct += ach.tiers[i].bonusFarePct;
    }
  }
  return 1 + pct / 100;
}

export function getRepairCost(city: CityState, variantId: string): number {
  if (city.cash <= 0) return 0;
  const v = getVariantById(variantId);
  return Math.round(Math.max(45, v.vehicleCost * 0.16));
}

export function getCompanyPrestigeStatus(state: GameState): {
  unlockedCities: number;
  requiredCities: number;
  totalRiders: number;
  requiredRiders: number;
  totalCash: number;
  requiredCash: number;
  eligible: boolean;
  rewardBp: number;
  nextFareMultPct: number;
} {
  const company = state.company;
  const pCount = company?.prestigeCount ?? 0;
  const allCities = Object.values(state.cities);
  const unlockedCities = allCities.filter((c) => (c.gatewayLevel ?? 0) >= 1).length;
  const totalRiders = allCities.reduce((s, c) => s + (c.lifetimeRiders ?? 0), 0);
  const totalCash = allCities.reduce((s, c) => s + (c.lifetimeCashEarned ?? 0), 0);
  const scale = Math.pow(1.6, pCount);
  const requiredRiders = Math.round(COMPANY_PRESTIGE_REQ.minLifetimeRiders * scale);
  const requiredCash = roundNiceCost(COMPANY_PRESTIGE_REQ.minLifetimeCash * scale);
  const eligible =
    unlockedCities >= COMPANY_PRESTIGE_REQ.minCitiesActive &&
    totalRiders >= requiredRiders &&
    totalCash >= requiredCash;
  const baseBp = 10 + pCount * 5 + Math.floor(totalRiders / 10000) * 2;
  const researchMult = getMasterplanBonus(company ?? null, 'charter-prestige', 0.25);
  return {
    unlockedCities,
    requiredCities: COMPANY_PRESTIGE_REQ.minCitiesActive,
    totalRiders: Math.round(totalRiders),
    requiredRiders,
    totalCash: Math.round(totalCash),
    requiredCash,
    eligible,
    rewardBp: Math.round(baseBp * researchMult),
    nextFareMultPct: (pCount + 1) * 35,
  };
}

export function getGlobalFareBreakdown(
  city: CityState,
  company: CompanyState | null,
): { totalMult: number; factors: Array<{ label: string; mult: number }> } {
  const factors: Array<{ label: string; mult: number }> = [];
  const moraleMult = getMoraleMultiplier(city.morale);
  factors.push({ label: 'Commuter Happiness', mult: moraleMult });

  const concourseFareMult = Math.round((1 + Math.max(0, (city.concourseLevel ?? 1) - 1) * 0.08) * 100) / 100;
  if (concourseFareMult > 1.001) {
    factors.push({ label: `Platforms Lv ${city.concourseLevel}`, mult: concourseFareMult });
  }

  const achMult = getAchievementFareMultiplier(company);
  if (achMult > 1.001) factors.push({ label: 'Achievements', mult: Math.round(achMult * 100) / 100 });

  const mpMult = getMasterplanBonus(company, 'civic-charter', 0.1);
  if (mpMult > 1.001) factors.push({ label: 'Civic Charter R&D', mult: Math.round(mpMult * 100) / 100 });

  const pCount = company?.prestigeCount ?? 0;
  if (pCount > 0) {
    const prestigeMult = 1 + pCount * 0.35;
    factors.push({ label: `Company Prestige ×${pCount}`, mult: Math.round(prestigeMult * 100) / 100 });
  } else if ((city.charterTier ?? 0) > 0) {
    const legacyMult = 1 + (city.charterTier ?? 0) * 0.25;
    factors.push({ label: `Legacy Charter T${city.charterTier}`, mult: Math.round(legacyMult * 100) / 100 });
  }

  const tourismFareMult = Math.round((1 + Math.max(0, (city.tourismIndex ?? 25) - 25) / 187.5) * 100) / 100;
  if (tourismFareMult > 1.001) factors.push({ label: 'Tourism', mult: tourismFareMult });

  const surgeMult = Math.round((1 + (city.surgeBoostPct ?? 0) / 100) * 100) / 100;
  if (surgeMult > 1.001) {
    factors.push({ label: `Dispatch Boost (+${Math.round(city.surgeBoostPct)}%)`, mult: surgeMult });
  }

  const goldenMult = city.goldenBoostRemainingSec > 0 ? 2.0 : 1.0;
  if (goldenMult > 1.001) factors.push({ label: 'Golden Drone', mult: goldenMult });

  const auditActive = city.dispatchers.some(
    (d) => d.hired && d.id === 'devon-brooks' && d.activeRemainingSec > 0,
  );
  if (auditActive) factors.push({ label: 'Fare Audit', mult: 1.6 });

  const eventMult =
    city.activeCivicEvent?.status === 'active' ? city.activeCivicEvent.fareMult : 1.0;
  if (eventMult > 1.001 && city.activeCivicEvent) {
    factors.push({ label: city.activeCivicEvent.title, mult: eventMult });
  }

  const totalMult = factors.reduce((acc, f) => acc * f.mult, 1);
  return { totalMult: Math.round(totalMult * 100) / 100, factors };
}

export function getLineTicketFare(
  city: CityState,
  company: CompanyState | null,
  line: TransitLineState,
): number {
  const fares = city.modeFarePrices ?? createDefaultModeFarePrices();
  const basePrice = fares[line.mode] ?? MODE_FARE_PRESETS[line.mode].defaultPrice;
  const { totalMult } = getGlobalFareBreakdown(city, company);
  const lineMgr = getLineManagerPassive(city, line.id);
  const expressMpMult = getMasterplanBonus(company, 'express-routing', 0.15);
  const rapidMult = isRapidMode(line.mode) ? expressMpMult : 1;
  const isNight = getDayPeriodForHour(city.clockHour ?? 7.5) === 'night';
  const nightMult = isNight ? 1 + (line.nightFareSurchargePct ?? 0) / 100 : 1;
  return basePrice * totalMult * lineMgr.fareMult * rapidMult * nightMult;
}

export function getAverageFarePerRider(city: CityState, company: CompanyState | null): number {
  if (city.lines.length === 0) {
    return MODE_FARE_PRESETS.bus.defaultPrice * getGlobalFareBreakdown(city, company).totalMult;
  }
  const sum = city.lines.reduce((s, l) => s + getLineTicketFare(city, company, l), 0);
  return sum / city.lines.length;
}

export function computeTrafficIndex(city: CityState, company: CompanyState | null): number {
  const rush = getRushPhaseInfo(city.clockHour ?? 7.5);
  const rushBase =
    rush.phase === 'morning-rush'
      ? 78
      : rush.phase === 'evening-rush'
        ? 82
        : rush.phase === 'midday'
          ? 48
          : rush.phase === 'dawn'
            ? 35
            : 18;
  const popAdd = Math.min(15, Math.max(0, ((city.population ?? 120000) - 120000) / 80000));
  const relief = Math.min(35, city.stations.length * 1.8 + city.vehicles.length * 1.4);
  const laneRank = company?.masterplanRanks?.['dedicated-lanes'] ?? 0;
  const laneMult = Math.max(0.4, 1 - laneRank * 0.15);
  return Math.max(15, Math.min(95, Math.round((rushBase + popAdd - relief) * laneMult)));
}

export function computeMoraleBreakdown(
  city: CityState,
  company: CompanyState | null,
): { target: number; factors: MoraleFactor[] } {
  const factors: MoraleFactor[] = [{ label: 'Base service', delta: 70 }];
  const nonHub = city.stations.filter((s) => !s.isHub);
  const crisisCount = nonHub.filter((s) => s.crisisActive).length;
  const congestedCount = nonHub.filter(
    (s) => !s.crisisActive && (s.alertLevel === 'congested' || s.alertLevel === 'critical'),
  ).length;
  const avgFill =
    nonHub.length > 0
      ? nonHub.reduce((s, st) => s + st.queue / Math.max(1, st.capacity), 0) / nonHub.length
      : 0;

  if (crisisCount > 0) {
    factors.push({ label: `Crisis stops (${crisisCount})`, delta: -15 * crisisCount });
  } else if (congestedCount > 0) {
    factors.push({ label: `Busy platforms (${congestedCount})`, delta: -Math.min(16, congestedCount * 4) });
  } else if (avgFill < 0.5) {
    factors.push({ label: 'Short wait times', delta: 10 });
  } else {
    factors.push({ label: 'Steady queues', delta: 4 });
  }

  const interchanges = nonHub.filter(
    (s) => city.lines.filter((l) => l.stopIds.includes(s.id)).length >= 2,
  ).length;
  if (interchanges > 0) {
    factors.push({ label: `Interchanges (${interchanges})`, delta: Math.min(12, interchanges * 4) });
  }

  const fares = city.modeFarePrices ?? createDefaultModeFarePrices();
  const activeModes = city.unlockedModes.length > 0 ? city.unlockedModes : (['bus'] as TransitMode[]);
  const avgPriceRatio =
    activeModes.reduce(
      (s, m) => s + (fares[m] ?? MODE_FARE_PRESETS[m].defaultPrice) / Math.max(1, MODE_FARE_PRESETS[m].defaultPrice),
      0,
    ) / activeModes.length;
  if (avgPriceRatio <= 0.05) factors.push({ label: 'Free fares', delta: 10 });
  else if (avgPriceRatio < 0.9) factors.push({ label: 'Affordable fares', delta: 5 });
  else if (avgPriceRatio > 1.3) factors.push({ label: 'Premium fares', delta: -12 });
  else if (avgPriceRatio > 1.05) factors.push({ label: 'Higher fares', delta: -6 });

  const traffic = city.trafficIndex ?? 40;
  if (traffic >= 55) {
    const tPenalty = -Math.min(10, Math.round((traffic - 50) / 4.5));
    factors.push({ label: `Street traffic (${traffic}%)`, delta: tPenalty });
  }

  const broken = city.vehicles.filter((v) => v.brokenDown).length;
  if (broken > 0) {
    factors.push({ label: `Stalled units (${broken})`, delta: -5 * broken });
  }

  const rush = getRushPhaseInfo(city.clockHour ?? 7.5);
  if (rush.phase === 'morning-rush' || rush.phase === 'evening-rush') {
    const underSched = city.lines.filter(
      (l) => getLineScheduleForecast(city, company, l).underScheduledRush
    ).length;
    if (underSched > 0) {
      factors.push({ label: `Under-scheduled rush (${underSched})`, delta: -Math.min(12, underSched * 4) });
    }
  }

  const wornTracks = city.lines.filter((l) => (l.trackCondition ?? 100) < 55).length;
  if (wornTracks > 0) {
    factors.push({ label: `Worn tracks (${wornTracks})`, delta: -Math.min(10, wornTracks * 3) });
  }

  if ((city.gatewayLevel ?? 0) === 0) {
    const lockedGw = nonHub.find(
      (s) => s.isInternationalGateway && s.queue / Math.max(1, s.capacity) >= 0.75,
    );
    if (lockedGw) {
      factors.push({ label: 'Unserved Intl Gateway', delta: -4 });
    }
  }

  const charterRank = company?.masterplanRanks?.['civic-charter'] ?? 0;
  if (charterRank > 0) {
    factors.push({ label: 'Civic Charter R&D', delta: charterRank * 2 });
  }

  const rawTarget = factors.reduce((s, f) => s + f.delta, 0);
  const target = Math.max(15, Math.min(100, Math.round(rawTarget)));
  return { target, factors };
}
