import { DISPATCHERS, createEmptyMasterplanRanks } from './catalog';
import { CITY_LIST, getCityDef } from './cities';
import { createEmptyAnalytics, createInitialCityState, recomputeCityTelemetry } from './engine';
import { buildCorridorPath, computeParallelLineOffsets } from './placement';
import type { CityId, EmblemId, GameState, Vec2 } from './types';

export const SAVE_STORAGE_KEY = 'idle-transit.save.v5';
const LEGACY_STORAGE_KEYS = ['idle-transit.save.v4', 'idle-transit.save.v3'];

const VALID_EMBLEMS: EmblemId[] = ['compass', 'tram', 'anchor', 'crown', 'flame', 'navigation'];
const VALID_CITY_IDS: CityId[] = ['vespera-bay', 'aurelia-crossing', 'montclair-basin'];

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function parseGameState(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> & Partial<GameState>;
    const ver = Number(parsed?.schemaVersion);
    if (!parsed || (ver !== 5 && ver !== 4 && ver !== 3 && ver !== 2 && ver !== 1)) {
      return null;
    }
    if (!parsed.cities || !parsed.cities['vespera-bay'] || !parsed.cities['aurelia-crossing']) {
      return null;
    }
    if (!parsed.activeCityId || !VALID_CITY_IDS.includes(parsed.activeCityId)) {
      return null;
    }

    const nowMs = Date.now();
    if (parsed.company) {
      parsed.company.masterplanRanks = {
        ...createEmptyMasterplanRanks(),
        ...(parsed.company.masterplanRanks ?? {}),
      };
      if (!parsed.company.theme) parsed.company.theme = 'dark';
      if (!VALID_EMBLEMS.includes(parsed.company.emblem)) {
        parsed.company.emblem = 'compass';
      }
      if (typeof parsed.company.onboardingStep !== 'number') {
        parsed.company.onboardingStep = 3;
      }
    }

    // Backfill newly introduced 3rd city (Montclair Basin) seamlessly for migrating saves
    if (!parsed.cities['montclair-basin']) {
      const def = getCityDef('montclair-basin');
      parsed.cities['montclair-basin'] = createInitialCityState(
        def,
        'bus',
        'cityhopper-micro',
        parsed.company?.name ?? 'Transit Authority',
        false,
        nowMs
      );
    }

    for (const def of CITY_LIST) {
      const c = parsed.cities[def.id];
      if (!c) continue;
      if (typeof c.totalUpgradesPurchased !== 'number') c.totalUpgradesPurchased = 0;
      if (typeof c.contractsCompletedCount !== 'number') c.contractsCompletedCount = 0;
      if (!Array.isArray(c.contracts)) c.contracts = [];
      if (typeof c.contractSeq !== 'number') c.contractSeq = 0;
      if (typeof c.clockHour !== 'number') c.clockHour = 7.5;
      if (typeof c.charterTier !== 'number') c.charterTier = 0;
      if (c.activeCivicEvent === undefined) c.activeCivicEvent = null;
      if (typeof c.nextCivicEventTimer !== 'number') c.nextCivicEventTimer = 28;
      if (!c.analytics) c.analytics = createEmptyAnalytics();
      if (!Array.isArray(c.dispatchers)) c.dispatchers = [];
      for (const dd of DISPATCHERS) {
        const existing = c.dispatchers.find((rt) => rt.id === dd.id);
        if (!existing) {
          c.dispatchers.push({
            id: dd.id,
            activeRemainingSec: 0,
            cooldownRemainingSec: 0,
            assignedTargetId: null,
          });
        } else if (existing.assignedTargetId === undefined) {
          existing.assignedTargetId = null;
        }
      }
      // Gently clamp runaway legacy unbounded hubQueue back to soft cap (2.5x hubCapacity)
      if (typeof c.hubCapacity === 'number' && c.hubCapacity > 0 && typeof c.hubQueue === 'number') {
        c.hubQueue = Math.min(c.hubCapacity * 2.5, Math.max(0, c.hubQueue));
      }
      for (const s of c.stations) {
        if (typeof s.buildCostPaid !== 'number') s.buildCostPaid = 220;
      }
      for (const l of c.lines) {
        if (!l.fareClass) l.fareClass = 'standard';
        if (typeof l.isLoop !== 'boolean') l.isLoop = false;
        if (typeof l.loadFactor !== 'number') l.loadFactor = 0.4;
        if (!l.segmentWaypoints) l.segmentWaypoints = {};
        if (!Array.isArray(l.edgeKeys)) l.edgeKeys = [];
        if (!l.upgrades) l.upgrades = { speed: 0, capacity: 0, dwell: 0 };
        const stops = l.stopIds
          .map((id) => c.stations.find((s) => s.id === id)?.pos)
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
      computeParallelLineOffsets(c.lines);
      recomputeCityTelemetry(c, parsed.company ?? null);
    }

    parsed.schemaVersion = 5;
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
