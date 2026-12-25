import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { parseGameState, serializeLeanBackup } from './storage';
import type { AutoBackupCadence, GameState } from './types';

export const AUTO_BACKUPS_STORAGE_KEY = 'idle-transit.autobackups.v1';
export const GIST_SYNC_CONFIG_KEY = 'idle-transit.gist-sync.v1';
const MAX_AUTO_SNAPSHOTS = 5;

export interface AutoBackupSnapshot {
  id: string;
  createdAtUtcMs: number;
  companyName: string;
  activeCityId: string;
  sizeBytes: number;
  payload: string;
}

export interface GistSyncConfig {
  token: string;
  gistId: string;
  lastSyncUtcMs?: number;
}

export function getAutoBackupIntervalMs(cadence: AutoBackupCadence): number | null {
  if (cadence === 'daily') return 24 * 60 * 60 * 1000;
  if (cadence === 'weekly') return 7 * 24 * 60 * 60 * 1000;
  if (cadence === 'monthly') return 30 * 24 * 60 * 60 * 1000;
  return null;
}

export function buildBackupFilename(prefix = 'idletransit_backup'): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${prefix}_${yyyy}${mm}${dd}.json`;
}

/**
 * Exports a lean JSON backup reliably across Android Capacitor (native Filesystem + Share chooser),
 * desktop Chromium (File System Access API folder/file picker), and other browsers (<a download>).
 */
export async function exportBackupToFile(
  state: GameState,
  filename = buildBackupFilename()
): Promise<{ ok: boolean; method: 'capacitor' | 'picker' | 'download' | 'fallback'; message: string; json: string }> {
  const json = serializeLeanBackup(state);
  const sizeKb = Math.max(1, Math.round(json.length / 1024));

  // 1. Native Android / iOS Capacitor APK: write to Documents/IdleTransit and open system Share/Save sheet
  if (Capacitor.isNativePlatform()) {
    try {
      const writeRes = await Filesystem.writeFile({
        path: `IdleTransit/${filename}`,
        data: json,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      try {
        await Share.share({
          title: 'Idle Transit Backup',
          text: `Idle Transit backup (${sizeKb} KB)`,
          url: writeRes.uri,
          dialogTitle: 'Save or share backup file',
        });
      } catch {
        // User may dismiss share sheet — file is still saved to Documents/IdleTransit/
      }
      return {
        ok: true,
        method: 'capacitor',
        message: `Saved ${filename} (${sizeKb} KB) to Documents/IdleTransit.`,
        json,
      };
    } catch {
      return {
        ok: false,
        method: 'fallback',
        message: 'Could not write file on device storage — copy the JSON below instead.',
        json,
      };
    }
  }

  // 2. Desktop Web File System Access API: lets user pick exact save folder & filename
  const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : null;
  if (win && typeof win.showSaveFilePicker === 'function') {
    try {
      const picker = win.showSaveFilePicker as (opts: unknown) => Promise<{
        createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
      }>;
      const handle = await picker({
        suggestedName: filename,
        types: [{ description: 'Idle Transit Backup (.json)', accept: { 'application/json': ['.json'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      return {
        ok: true,
        method: 'picker',
        message: `Saved ${filename} (${sizeKb} KB) to chosen location.`,
        json,
      };
    } catch (err) {
      if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
        return { ok: false, method: 'picker', message: 'Save cancelled.', json };
      }
      // Fall through to standard download
    }
  }

  // 3. Standard browser download fallback
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return {
      ok: true,
      method: 'download',
      message: `Downloaded ${filename} (${sizeKb} KB).`,
      json,
    };
  } catch {
    return {
      ok: false,
      method: 'fallback',
      message: 'Could not start download — copy the JSON below instead.',
      json,
    };
  }
}

export function loadAutoBackups(): AutoBackupSnapshot[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(AUTO_BACKUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAutoBackupSnapshot(state: GameState, nowMs = Date.now()): AutoBackupSnapshot | null {
  try {
    if (!state.company) return null;
    const payload = serializeLeanBackup(state);
    const snap: AutoBackupSnapshot = {
      id: `ab-${nowMs}`,
      createdAtUtcMs: nowMs,
      companyName: state.company.name,
      activeCityId: state.activeCityId,
      sizeBytes: payload.length,
      payload,
    };
    const next = [snap, ...loadAutoBackups()].slice(0, MAX_AUTO_SNAPSHOTS);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AUTO_BACKUPS_STORAGE_KEY, JSON.stringify(next));
    }
    if (Capacitor.isNativePlatform()) {
      void Filesystem.writeFile({
        path: 'IdleTransit/autobackup-latest.json',
        data: payload,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      }).catch(() => {});
    }
    state.company.lastAutoBackupUtcMs = nowMs;
    return snap;
  } catch {
    return null;
  }
}

export function maybeRunScheduledAutoBackup(state: GameState, nowMs = Date.now()): AutoBackupSnapshot | null {
  const cadence = state.company?.autoBackupCadence ?? 'off';
  const intervalMs = getAutoBackupIntervalMs(cadence);
  if (!intervalMs || !state.company) return null;
  const last = state.company.lastAutoBackupUtcMs ?? 0;
  if (nowMs - last < intervalMs) return null;
  return saveAutoBackupSnapshot(state, nowMs);
}

export function loadGistSyncConfig(): GistSyncConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { token: '', gistId: '' };
    const raw = window.localStorage.getItem(GIST_SYNC_CONFIG_KEY);
    if (!raw) return { token: '', gistId: '' };
    const obj = JSON.parse(raw) as Partial<GistSyncConfig>;
    return {
      token: typeof obj.token === 'string' ? obj.token : '',
      gistId: typeof obj.gistId === 'string' ? obj.gistId : '',
      lastSyncUtcMs: typeof obj.lastSyncUtcMs === 'number' ? obj.lastSyncUtcMs : undefined,
    };
  } catch {
    return { token: '', gistId: '' };
  }
}

export function saveGistSyncConfig(cfg: GistSyncConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(GIST_SYNC_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export async function pushSaveToGist(
  state: GameState,
  cfg: GistSyncConfig
): Promise<{ ok: boolean; gistId?: string; message: string }> {
  const token = cfg.token.trim();
  if (!token) return { ok: false, message: 'Enter a GitHub personal access token with gist scope.' };
  const payload = serializeLeanBackup(state);
  const body = JSON.stringify({
    description: `Idle Transit backup (${state.company?.name ?? 'Save'})`,
    public: false,
    files: { 'idletransit_backup.json': { content: payload } },
  });
  try {
    const existingId = cfg.gistId.trim();
    const url = existingId
      ? `https://api.github.com/gists/${encodeURIComponent(existingId)}`
      : 'https://api.github.com/gists';
    const res = await fetch(url, {
      method: existingId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body,
    });
    if (!res.ok) {
      return { ok: false, message: `GitHub returned HTTP ${res.status}. Check token & Gist ID.` };
    }
    const data = (await res.json()) as { id?: string };
    const nextId = data.id ?? existingId;
    saveGistSyncConfig({ token, gistId: nextId, lastSyncUtcMs: Date.now() });
    return {
      ok: true,
      gistId: nextId,
      message: `Synced save (${Math.max(1, Math.round(payload.length / 1024))} KB) to private Gist.`,
    };
  } catch {
    return { ok: false, message: 'Network error reaching api.github.com.' };
  }
}

export async function pullSaveFromGist(
  cfg: GistSyncConfig
): Promise<{ ok: boolean; state?: GameState; message: string }> {
  const token = cfg.token.trim();
  const gistId = cfg.gistId.trim();
  if (!token || !gistId) {
    return { ok: false, message: 'Enter both your GitHub token and Gist ID.' };
  }
  try {
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    if (!res.ok) {
      return { ok: false, message: `GitHub returned HTTP ${res.status}. Check token & Gist ID.` };
    }
    const data = (await res.json()) as {
      files?: Record<string, { content?: string }>;
    };
    const file = data.files?.['idletransit_backup.json'] ?? Object.values(data.files ?? {})[0];
    if (!file?.content) {
      return { ok: false, message: 'Gist contains no Idle Transit backup JSON file.' };
    }
    const parsed = parseGameState(file.content);
    if (!parsed || !parsed.company) {
      return { ok: false, message: 'Gist JSON is invalid or corrupted.' };
    }
    saveGistSyncConfig({ token, gistId, lastSyncUtcMs: Date.now() });
    return {
      ok: true,
      state: parsed,
      message: `Pulled ${parsed.company.name} from private Gist.`,
    };
  } catch {
    return { ok: false, message: 'Network error reaching api.github.com.' };
  }
}
