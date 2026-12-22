import type { GameState } from './types';

export const SAVE_STORAGE_KEY = 'idle-transit.save.v1';

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function parseGameState(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || parsed.schemaVersion !== 1) return null;
    if (!parsed.cities || !parsed.cities['vespera-bay'] || !parsed.cities['aurelia-crossing']) {
      return null;
    }
    if (parsed.activeCityId !== 'vespera-bay' && parsed.activeCityId !== 'aurelia-crossing') {
      return null;
    }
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
