import { createEmptyMasterplanRanks } from './catalog';
import { getCityDef } from './cities';
import { buildCorridorPath, computeParallelLineOffsets } from './placement';
import type { EmblemId, GameState, Vec2 } from './types';

export const SAVE_STORAGE_KEY = 'idle-transit.save.v3';

const VALID_EMBLEMS: EmblemId[] = ['compass', 'tram', 'anchor', 'crown', 'flame', 'navigation'];

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function parseGameState(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> & Partial<GameState>;
    const ver = Number(parsed?.schemaVersion);
    if (!parsed || (ver !== 3 && ver !== 2 && ver !== 1)) {
      return null;
    }
    if (!parsed.cities || !parsed.cities['vespera-bay'] || !parsed.cities['aurelia-crossing']) {
      return null;
    }
    if (parsed.activeCityId !== 'vespera-bay' && parsed.activeCityId !== 'aurelia-crossing') {
      return null;
    }

    if (parsed.company) {
      parsed.company.masterplanRanks = {
        ...createEmptyMasterplanRanks(),
        ...(parsed.company.masterplanRanks ?? {}),
      };
      if (!parsed.company.theme) parsed.company.theme = 'dark';
      if (!VALID_EMBLEMS.includes(parsed.company.emblem)) {
        parsed.company.emblem = 'compass';
      }
    }

    for (const c of Object.values(parsed.cities)) {
      if (typeof c.totalUpgradesPurchased !== 'number') c.totalUpgradesPurchased = 0;
      if (typeof c.contractsCompletedCount !== 'number') c.contractsCompletedCount = 0;
      if (!Array.isArray(c.contracts)) c.contracts = [];
      if (typeof c.contractSeq !== 'number') c.contractSeq = 0;
      for (const s of c.stations) {
        if (typeof s.buildCostPaid !== 'number') s.buildCostPaid = 220;
      }
      const def = getCityDef(c.cityId);
      for (const l of c.lines) {
        if (!l.fareClass) l.fareClass = 'standard';
        if (typeof l.loadFactor !== 'number') l.loadFactor = 0.4;
        if (!l.segmentWaypoints) l.segmentWaypoints = {};
        if (!Array.isArray(l.edgeKeys)) l.edgeKeys = [];
        const stops = l.stopIds
          .map((id) => c.stations.find((s) => s.id === id)?.pos)
          .filter((p): p is Vec2 => Boolean(p));
        const built = buildCorridorPath(def, stops, l.mode, l.segmentWaypoints);
        l.polyline = built.polyline;
        l.segmentLengths = built.segmentLengths;
        l.totalLength = built.totalLength;
        l.edgeKeys = built.edgeKeys;
      }
      computeParallelLineOffsets(c.lines);
      if (c.telemetry && typeof c.telemetry.totalVehicles !== 'number') {
        c.telemetry.totalVehicles = c.vehicles.length;
      }
    }

    parsed.schemaVersion = 3;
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
    if (!raw) return null;
    return parseGameState(raw);
  } catch {
    return null;
  }
}

export function clearGameStorage(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
