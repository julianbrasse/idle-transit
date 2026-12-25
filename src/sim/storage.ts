import {
  DISPATCHERS,
  MAX_DEPOT_LEVEL,
  MAX_LINE_LANE_LEVEL,
  MAX_STATION_LEVEL,
  createDefaultModeFarePrices,
  createDefaultScheduleMatrix,
  createEmptyMasterplanRanks,
  getStarterUnlockedVariantIds,
  getVariantsForMode,
} from './catalog';
import { CITY_LIST, getAllCities, getCityDef } from './cities';
import {
  createEmptyAnalytics,
  createEmptyLineUpgrades,
  createInitialCityState,
  ensureDailyContracts,
  recomputeCityTelemetry,
} from './engine';
import {
  buildCorridorPath,
  clampToPlayBounds,
  computeParallelLineOffsets,
  findDistrictAt,
  findLandPolygonIndex,
  findOffRoadDepotSpot,
  isPointOnRoad,
  snapToRoadNetwork,
} from './placement';
import type { EmblemId, GameState, TransitMode, Vec2 } from './types';

export const SAVE_STORAGE_KEY = 'idle-transit.save.v14';
const LEGACY_STORAGE_KEYS = [
  'idle-transit.save.v13',
  'idle-transit.save.v12',
  'idle-transit.save.v11',
  'idle-transit.save.v10',
  'idle-transit.save.v9',
  'idle-transit.save.v8',
  'idle-transit.save.v7',
  'idle-transit.save.v6',
  'idle-transit.save.v5',
  'idle-transit.save.v4',
  'idle-transit.save.v3',
];

const VALID_EMBLEMS: EmblemId[] = ['compass', 'tram', 'anchor', 'crown', 'flame', 'navigation'];
const VALID_CITY_IDS: string[] = [
  'vespera-bay',
  'aurelia-crossing',
  'montclair-basin',
  'solara-peninsula',
  'valenbrook-valley',
];

function mapLegacyMode(mode: string): TransitMode {
  if (mode === 'rail' || mode === 'hsr' || mode === 'maglev') return 'elevated';
  if (
    mode === 'bus' ||
    mode === 'tram' ||
    mode === 'ferry' ||
    mode === 'cable' ||
    mode === 'metro' ||
    mode === 'elevated'
  ) {
    return mode;
  }
  return 'bus';
}

function mapLegacyVariant(variantId: string, mode: TransitMode): string {
  const validForMode = getVariantsForMode(mode);
  if (validForMode.some((v) => v.id === variantId)) {
    return variantId;
  }
  const legacyMap: Record<string, string> = {
    'cityhopper-micro': 'solaris-urbino-12',
    'metrolink-artic': 'mercedes-citaro-g',
    'express-ev': 'volvo-7900e',
    'heritage-tram': 'stadler-tina',
    'metro-tram': 'siemens-avenio',
    'glide-tram': 'alstom-citadis-x05',
    'harbor-shuttle': 'damen-waterbus',
    'bay-catamaran': 'incat-commuter',
    'alpine-gondola': 'doppelmayr-dline',
    'peak-express': 'garaventa-cabrio',
    'tube-4car': 'siemens-inspiro',
    'heavy-6car': 'alstom-metropolis',
    'rail-commuter': 'stadler-flirt',
    'hsr-bullet': 'shinkansen-n700s',
    'maglev-super': 'jr-l0-maglev',
  };
  if (legacyMap[variantId] && validForMode.some((v) => v.id === legacyMap[variantId])) {
    return legacyMap[variantId];
  }
  return validForMode[0]?.id ?? 'solaris-urbino-12';
}

function rescueStationOntoLand(
  cityDef: ReturnType<typeof getCityDef>,
  pos: Vec2
): Vec2 {
  const clamped = clampToPlayBounds(cityDef, pos);
  if (findLandPolygonIndex(cityDef, clamped) !== -1) return clamped;

  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (const road of cityDef.roads) {
    for (const pt of road.points) {
      const c = clampToPlayBounds(cityDef, pt);
      if (findLandPolygonIndex(cityDef, c) === -1) continue;
      const d = Math.hypot(c.x - clamped.x, c.y - clamped.y);
      if (d < bestD) {
        bestD = d;
        best = { x: Math.round(c.x), y: Math.round(c.y) };
      }
    }
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      for (const frac of [0.25, 0.5, 0.75]) {
        const mid = clampToPlayBounds(cityDef, {
          x: a.x + (b.x - a.x) * frac,
          y: a.y + (b.y - a.y) * frac,
        });
        if (findLandPolygonIndex(cityDef, mid) === -1) continue;
        const d = Math.hypot(mid.x - clamped.x, mid.y - clamped.y);
        if (d < bestD) {
          bestD = d;
          best = { x: Math.round(mid.x), y: Math.round(mid.y) };
        }
      }
    }
  }
  if (best) return best;

  const snapped = snapToRoadNetwork(cityDef, clamped, 900);
  if (findLandPolygonIndex(cityDef, snapped.pos) !== -1) return snapped.pos;
  return { ...cityDef.hubPos };
}

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

/**
 * Produces a lean, portable backup envelope that omits deterministically recomputable
 * geometry (polylines, offsets, edgeKeys) and transient UI/tick data (~70-80% smaller).
 */
export function serializeLeanBackup(state: GameState): string {
  const clone = JSON.parse(JSON.stringify(state)) as GameState;
  for (const city of Object.values(clone.cities)) {
    city.drones = [];
    city.incomeLedger = (city.incomeLedger ?? []).slice(-12);
    if (city.analytics) {
      city.analytics.netCashHistory = (city.analytics.netCashHistory ?? []).slice(-16);
    }
    city.gazette = (city.gazette ?? []).slice(0, 12);
    for (const line of city.lines) {
      line.polyline = [];
      line.segmentLengths = [];
      line.totalLength = 0;
      line.offsetPolyline = [];
      line.offsetSegmentLengths = [];
      line.offsetTotalLength = 0;
      line.edgeKeys = [];
      line.recentEarnings = [];
    }
  }
  return JSON.stringify({
    format: 'idle-transit-backup',
    backupVersion: 2,
    appVersion: '0.8.0',
    exportedAtUtcMs: Date.now(),
    state: clone,
  });
}

export function parseGameState(raw: string): GameState | null {
  try {
    const outer = JSON.parse(raw) as Record<string, unknown>;
    const parsed = (
      outer &&
      outer.format === 'idle-transit-backup' &&
      outer.state &&
      typeof outer.state === 'object'
        ? outer.state
        : outer
    ) as Record<string, unknown> & Partial<GameState>;
    const ver = Number(parsed?.schemaVersion);
    if (!parsed || ver < 1 || ver > 14 || !Number.isFinite(ver)) {
      return null;
    }
    if (!parsed.cities || !parsed.cities['vespera-bay'] || !parsed.cities['aurelia-crossing']) {
      return null;
    }
    const knownCityIds = new Set<string>([
      ...VALID_CITY_IDS,
      ...getAllCities().map((d) => d.id),
    ]);
    if (!parsed.activeCityId || !knownCityIds.has(parsed.activeCityId)) {
      return null;
    }

    parsed.maxSeenUtcMs = Math.max(
      Number(parsed.maxSeenUtcMs ?? 0) || 0,
      Number(parsed.lastSavedAtMs ?? 0) || 0
    );

    const nowMs = Date.now();
    if (parsed.company) {
      parsed.company.masterplanRanks = {
        ...createEmptyMasterplanRanks(),
        ...(parsed.company.masterplanRanks ?? {}),
      };
      if (!Array.isArray(parsed.company.unlockedTechModes) || parsed.company.unlockedTechModes.length === 0) {
        const inferred = new Set<TransitMode>(['bus']);
        for (const def of CITY_LIST) {
          const c = parsed.cities[def.id];
          if (c && Array.isArray(c.unlockedModes)) {
            for (const m of c.unlockedModes) inferred.add(mapLegacyMode(m));
          }
        }
        parsed.company.unlockedTechModes = Array.from(inferred);
      }
      const starters = getStarterUnlockedVariantIds();
      if (!Array.isArray(parsed.company.unlockedVariantIds)) {
        parsed.company.unlockedVariantIds = [...starters];
      } else {
        for (const sid of starters) {
          if (!parsed.company.unlockedVariantIds.includes(sid)) {
            parsed.company.unlockedVariantIds.push(sid);
          }
        }
      }
      if (!parsed.company.variantRanks || typeof parsed.company.variantRanks !== 'object') {
        parsed.company.variantRanks = {};
      }
      if (typeof parsed.company.prestigeCount !== 'number' || !Number.isFinite(parsed.company.prestigeCount)) {
        const legacyMax = Math.max(
          0,
          ...CITY_LIST.map((def) => Number(parsed.cities?.[def.id]?.charterTier ?? 0) || 0)
        );
        parsed.company.prestigeCount = legacyMax;
      }
      if (!parsed.company.achievementTiers || typeof parsed.company.achievementTiers !== 'object') {
        parsed.company.achievementTiers = {};
      }
      if (!parsed.company.theme) parsed.company.theme = 'dark';
      if (!VALID_EMBLEMS.includes(parsed.company.emblem)) {
        parsed.company.emblem = 'compass';
      }
      if (typeof parsed.company.onboardingStep !== 'number') {
        parsed.company.onboardingStep = 3;
      }
      if (typeof parsed.company.notificationsEnabled !== 'boolean') {
        parsed.company.notificationsEnabled = false;
      }
      delete (parsed.company as unknown as Record<string, unknown>).showContours;
    }

    // Backfill 3rd, 4th, 5th & custom cities if missing
    for (const def of getAllCities()) {
      if (!parsed.cities[def.id]) {
        parsed.cities[def.id] = createInitialCityState(
          def,
          'bus',
          'solaris-urbino-12',
          parsed.company?.name ?? 'Transit Authority',
          false,
          nowMs
        );
      }
    }

    // For pre-v7 saves, cleanly rebuild city maps onto the true-island layouts
    // while carrying forward company identity, blueprints, achievements, research, cash, and prestige count.
    if (ver < 7) {
      for (const def of getAllCities()) {
        const old = parsed.cities[def.id];
        const fresh = createInitialCityState(
          def,
          'bus',
          'solaris-urbino-12',
          parsed.company?.name ?? 'Transit Authority',
          Boolean(old?.founded),
          nowMs,
          old?.charterTier ?? 0
        );
        if (old) {
          fresh.cash = Math.max(fresh.cash, Math.round(old.cash ?? fresh.cash));
          fresh.lifetimeCashEarned = old.lifetimeCashEarned ?? 0;
          fresh.lifetimeRiders = old.lifetimeRiders ?? 0;
          fresh.dronesCollected = old.dronesCollected ?? 0;
          fresh.contractsCompletedCount = old.contractsCompletedCount ?? 0;
          fresh.seedGrantReceived = Boolean(old.seedGrantReceived);
          fresh.morale = Math.max(60, Math.min(100, old.morale ?? 75));
          fresh.population = 120000 + Math.round((old.lifetimeRiders ?? 0) * 12);
          fresh.tourismIndex = 25;
          fresh.gatewayLevel = old.gatewayLevel ?? 0;
          fresh.transfersSentTotal = old.transfersSentTotal ?? 0;
        }
        parsed.cities[def.id] = fresh;
        recomputeCityTelemetry(fresh, parsed.company ?? null);
      }
      parsed.schemaVersion = 14;
      ensureDailyContracts(parsed as GameState, nowMs);
      return parsed as GameState;
    }

    for (const def of getAllCities()) {
      let c = parsed.cities[def.id];
      if (!c) continue;
      // Safe v13 migration for rebuilt Valenbrook Valley (3600x2600 -> 4400x3200)
      if (def.id === 'valenbrook-valley') {
        const oldHub = c.stations?.find((s) => s.isHub);
        const hubDist = oldHub
          ? Math.hypot(oldHub.pos.x - def.hubPos.x, oldHub.pos.y - def.hubPos.y)
          : Infinity;
        if (hubDist > 200) {
          const old = c;
          const fresh = createInitialCityState(
            def,
            'bus',
            'solaris-urbino-12',
            parsed.company?.name ?? 'Transit Authority',
            Boolean(old.founded),
            nowMs,
            old.charterTier ?? 0
          );
          fresh.cash = Math.max(fresh.cash, Math.round(old.cash ?? fresh.cash));
          fresh.lifetimeCashEarned = old.lifetimeCashEarned ?? 0;
          fresh.lifetimeRiders = old.lifetimeRiders ?? 0;
          fresh.dronesCollected = old.dronesCollected ?? 0;
          fresh.contractsCompletedCount = old.contractsCompletedCount ?? 0;
          fresh.gatewayLevel = old.gatewayLevel ?? 0;
          fresh.population = old.population ?? fresh.population;
          fresh.tourismIndex = old.tourismIndex ?? fresh.tourismIndex;
          fresh.transfersSentTotal = old.transfersSentTotal ?? 0;
          const validDistIds = new Set(def.districts.map((d) => d.id));
          const mergedUnlocked = new Set(fresh.unlockedDistrictIds);
          for (const did of old.unlockedDistrictIds ?? []) {
            if (validDistIds.has(did)) mergedUnlocked.add(did);
          }
          fresh.unlockedDistrictIds = Array.from(mergedUnlocked);
          parsed.cities[def.id] = fresh;
          c = fresh;
        }
      }
      const legacyCity = c as unknown as Record<string, unknown>;
      const legacyDepotLevel = typeof legacyCity.depotLevel === 'number' ? legacyCity.depotLevel : 0;
      delete legacyCity.depotLevel;
      delete legacyCity.depotsUnlocked;
      if (c.telemetry) {
        delete (c.telemetry as unknown as Record<string, unknown>).maintenancePerSec;
      }
      if (typeof c.totalUpgradesPurchased !== 'number') c.totalUpgradesPurchased = 0;
      if (typeof c.sharedLaneLevel !== 'number') c.sharedLaneLevel = 0;
      if (typeof c.contractsCompletedCount !== 'number') c.contractsCompletedCount = 0;
      if (!Array.isArray(c.contracts)) c.contracts = [];
      if (typeof c.contractSeq !== 'number') c.contractSeq = 0;
      if (typeof c.clockHour !== 'number') c.clockHour = 7.5;
      if (typeof c.charterTier !== 'number') c.charterTier = 0;
      if (typeof c.gatewayLevel !== 'number') c.gatewayLevel = 0;
      if (typeof c.population !== 'number') c.population = 120000;
      if (typeof c.tourismIndex !== 'number') c.tourismIndex = 25;
      if (typeof c.transfersSentTotal !== 'number') c.transfersSentTotal = 0;
      if (typeof c.hubPendingCash !== 'number') c.hubPendingCash = (c.hubQueue ?? 0) * 4;
      if (typeof c.trafficIndex !== 'number') c.trafficIndex = 45;
      if (typeof c.surgeHoldElapsedSec !== 'number') c.surgeHoldElapsedSec = 0;
      if (typeof c.surgeBoostPct !== 'number') c.surgeBoostPct = 0;
      if (typeof c.ambientGazetteTimer !== 'number') c.ambientGazetteTimer = 35;
      if (!Array.isArray(c.incomeLedger)) c.incomeLedger = [];
      if (!c.modeFarePrices || typeof c.modeFarePrices !== 'object') {
        c.modeFarePrices = createDefaultModeFarePrices();
      } else {
        c.modeFarePrices = { ...createDefaultModeFarePrices(), ...c.modeFarePrices };
      }
      if (!Array.isArray(c.unlockedDistrictIds) || c.unlockedDistrictIds.length === 0) {
        const dSet = new Set(def.districts.filter((d) => d.starterUnlocked).map((d) => d.id));
        for (const s of c.stations) {
          if (s.isInternationalGateway && (c.gatewayLevel ?? 0) < 1) continue;
          if (s.districtId) dSet.add(s.districtId);
        }
        c.unlockedDistrictIds = Array.from(dSet);
      }
      if (c.activeCivicEvent === undefined) c.activeCivicEvent = null;
      if (typeof c.nextCivicEventTimer !== 'number') c.nextCivicEventTimer = 28;
      if (!c.analytics) c.analytics = createEmptyAnalytics();
      if (!Array.isArray(c.dispatchers)) c.dispatchers = [];
      if (Array.isArray(c.unlockedModes)) {
        c.unlockedModes = Array.from(new Set(c.unlockedModes.map((m) => mapLegacyMode(m))));
      }
      for (const dd of DISPATCHERS) {
        const existing = c.dispatchers.find((rt) => rt.id === dd.id);
        if (!existing) {
          c.dispatchers.push({
            id: dd.id,
            hired: false,
            level: 1,
            activeRemainingSec: 0,
            cooldownRemainingSec: 0,
            assignedTargetId: null,
          });
        } else {
          if (typeof existing.hired !== 'boolean') {
            existing.hired = Boolean(
              existing.assignedTargetId ||
                existing.activeRemainingSec > 0 ||
                existing.cooldownRemainingSec > 0
            );
          }
          if (typeof existing.level !== 'number' || existing.level < 1) {
            existing.level = 1;
          }
          if (existing.assignedTargetId === undefined) {
            existing.assignedTargetId = null;
          }
        }
      }
      if (typeof c.hubCapacity === 'number' && c.hubCapacity > 0 && typeof c.hubQueue === 'number') {
        const maxQ = c.hubCapacity * 2.5;
        if (c.hubQueue > maxQ) {
          c.hubPendingCash = (c.hubPendingCash ?? 0) * (maxQ / c.hubQueue);
          c.hubQueue = maxQ;
        } else if (c.hubQueue < 0) {
          c.hubQueue = 0;
          c.hubPendingCash = 0;
        }
      }
      for (const s of c.stations) {
        if (typeof s.buildCostPaid !== 'number') s.buildCostPaid = 250;
        if (typeof s.interchangeLevel !== 'number') s.interchangeLevel = 0;
        if (ver < 12 && s.interchangeLevel > 0) {
          s.localBoostLevel = Math.min(MAX_STATION_LEVEL, (s.localBoostLevel ?? 0) + s.interchangeLevel);
          s.interchangeLevel = 0;
        }
        if (s.isHub) {
          s.pos = { ...def.hubPos };
        } else if (s.isInternationalGateway) {
          s.pos = { ...def.gateway.pos };
        } else if (findLandPolygonIndex(def, s.pos) === -1) {
          s.pos = rescueStationOntoLand(def, s.pos);
        }
        const distDef = findDistrictAt(def, s.pos);
        if (distDef && (ver < 9 || !def.districts.some((d) => d.id === s.districtId))) {
          s.districtId = distDef.id;
          s.districtName = distDef.name;
        }
      }
      if (ver < 9) {
        const validIds = new Set(def.districts.map((d) => d.id));
        const dSet = new Set(def.districts.filter((d) => d.starterUnlocked).map((d) => d.id));
        for (const id of c.unlockedDistrictIds ?? []) {
          if (validIds.has(id)) dSet.add(id);
        }
        for (const s of c.stations) {
          if (s.isInternationalGateway && (c.gatewayLevel ?? 0) < 1) continue;
          if (s.districtId && validIds.has(s.districtId)) dSet.add(s.districtId);
        }
        if ((c.gatewayLevel ?? 0) >= 1 && validIds.has(def.gateway.districtId)) {
          dSet.add(def.gateway.districtId);
        } else if ((c.gatewayLevel ?? 0) === 0 && !c.stations.some((s) => !s.isInternationalGateway && s.districtId === def.gateway.districtId)) {
          dSet.delete(def.gateway.districtId);
        }
        c.unlockedDistrictIds = Array.from(dSet);
      }
      if (!Array.isArray(c.depots) || c.depots.length === 0) {
        const pos = findOffRoadDepotSpot(def, def.hubPos, c.stations, [], def.hubDistrictId);
        c.depots = [
          {
            id: `${def.id}-depot-starter`,
            name: 'Bus Depot',
            mode: 'bus',
            pos: { x: Math.round(pos.x), y: Math.round(pos.y) },
            roadSnapPos: undefined,
            level: Math.max(1, Math.min(MAX_DEPOT_LEVEL, Math.round(legacyDepotLevel || 1))),
            isStarter: true,
            districtId: def.hubDistrictId,
          },
        ];
      } else {
        for (const dp of c.depots) {
          if (!dp.mode) dp.mode = 'bus';
          if (findLandPolygonIndex(def, dp.pos) === -1 || isPointOnRoad(def, dp.pos, 24)) {
            const others = c.depots.filter((o) => o.id !== dp.id);
            const rescued = findOffRoadDepotSpot(def, dp.pos, c.stations, others, dp.districtId);
            dp.pos = { x: Math.round(rescued.x), y: Math.round(rescued.y) };
            dp.roadSnapPos = undefined;
            dp.drivewayPos = undefined;
          }
        }
      }
      for (const l of c.lines) {
        l.mode = mapLegacyMode(l.mode);
        l.variantId = mapLegacyVariant(l.variantId, l.mode);
        const legacyLine = l as unknown as Record<string, unknown>;
        delete legacyLine.fareClass;
        delete legacyLine.schedule;
        if (!l.scheduleMatrix || typeof l.scheduleMatrix !== 'object') {
          l.scheduleMatrix = createDefaultScheduleMatrix();
        }
        if (!l.schedulePreset) l.schedulePreset = 'balanced';
        if (typeof l.trackCondition !== 'number') l.trackCondition = 100;
        if (typeof l.autoRecallPct !== 'number') l.autoRecallPct = 25;
        if (typeof l.nightFareSurchargePct !== 'number') l.nightFareSurchargePct = 0;
        if (!Array.isArray(l.recentEarnings)) l.recentEarnings = [];
        if (typeof l.cashPerMin !== 'number') l.cashPerMin = 0;
        if (typeof l.isLoop !== 'boolean') l.isLoop = false;
        if (typeof l.loadFactor !== 'number') l.loadFactor = 0.4;
        if (!l.segmentWaypoints) l.segmentWaypoints = {};
        if (!Array.isArray(l.edgeKeys)) l.edgeKeys = [];
        if (!l.upgrades) l.upgrades = createEmptyLineUpgrades();
        if (typeof l.upgrades.depot !== 'number') l.upgrades.depot = 0;
        if (typeof l.upgrades.lanes !== 'number') l.upgrades.lanes = 0;
        l.upgrades.lanes = Math.max(0, Math.min(MAX_LINE_LANE_LEVEL, l.upgrades.lanes));
        if (typeof l.upgrades.capacity !== 'number') l.upgrades.capacity = 0;
        const isSurface = l.mode === 'bus' || l.mode === 'tram';
        const stops = l.stopIds
          .map((id) => {
            const st = c.stations.find((s) => s.id === id);
            if (!st) return null;
            return isSurface ? st.roadSnapPos ?? st.pos : st.pos;
          })
          .filter((p): p is Vec2 => Boolean(p));
        const built = buildCorridorPath(
          def,
          stops,
          l.mode,
          l.segmentWaypoints,
          Boolean(l.isLoop && stops.length >= 3)
        );
        l.polyline = built.polyline;
        l.segmentLengths = built.segmentLengths;
        l.totalLength = built.totalLength;
        l.edgeKeys = built.edgeKeys;
      }
      let maxSharedLane = c.sharedLaneLevel ?? 0;
      for (const l of c.lines) {
        if ((l.mode === 'bus' || l.mode === 'tram') && (l.upgrades?.lanes ?? 0) > maxSharedLane) {
          maxSharedLane = l.upgrades.lanes;
        }
      }
      c.sharedLaneLevel = maxSharedLane;
      for (const l of c.lines) {
        if (l.mode === 'bus' || l.mode === 'tram') {
          l.upgrades.lanes = maxSharedLane;
        }
      }
      for (const v of c.vehicles) {
        v.mode = mapLegacyMode(v.mode);
        v.variantId = mapLegacyVariant(v.variantId, v.mode);
        if (!v.serviceState) {
          v.serviceState = v.brokenDown ? 'broken' : 'active';
        }
      }
      computeParallelLineOffsets(c.lines);
      recomputeCityTelemetry(c, parsed.company ?? null);
    }

    if (parsed.company) {
      if (!parsed.company.autoBackupCadence) parsed.company.autoBackupCadence = 'off';
      if (parsed.company.masterplanRanks && typeof parsed.company.masterplanRanks['unit-capacity'] !== 'number') {
        parsed.company.masterplanRanks['unit-capacity'] = 0;
      }
    }

    parsed.schemaVersion = 14;
    ensureDailyContracts(parsed as GameState, nowMs);
    return parsed as GameState;
  } catch {
    return null;
  }
}

export function saveGameToStorage(state: GameState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVE_STORAGE_KEY, serializeGameState(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadGameFromStorage(): GameState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (raw) return parseGameState(raw);
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacy = window.localStorage.getItem(legacyKey);
      if (legacy) {
        const migrated = parseGameState(legacy);
        if (migrated) {
          saveGameToStorage(migrated);
          return migrated;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function clearGameStorage(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(legacyKey);
    }
  } catch {
    // Ignore
  }
}
