import { useRef, useState } from 'react';
import { ACHIEVEMENTS, MASTERPLAN_UPGRADES } from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import {
  canPrestigeCity,
  formatMoney,
  formatRate,
  getAchievementFareMultiplier,
  getPrestigeBlueprintReward,
} from '../sim/engine';
import { parseGameState, serializeGameState } from '../sim/storage';
import type { GameState } from '../sim/types';
import {
  IconAnalytics,
  IconClose,
  IconCompany,
  IconDownload,
  IconEmblem,
  IconMoon,
  IconMute,
  IconPrestige,
  IconResearch,
  IconSound,
  IconSun,
  IconTrophy,
  IconUpload,
} from './Icons';
import { ColorSwatchPicker } from './kit';

interface CompanyModalProps {
  state: GameState;
  onClose: () => void;
  onOpenResearch: () => void;
  onTriggerPrestige: () => void;
  onToggleTheme: () => void;
  onToggleMute: () => void;
  onChangeLiveryColor: (hex: string) => void;
  onImportSave: (imported: GameState) => void;
  onResetGame: () => void;
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const pts = values.length >= 2 ? values : [0, values[0] ?? 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(1, max - min);
  const w = 260;
  const h = 44;
  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * w;
    const y = h - 4 - ((v - min) / span) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="sparkline-svg" aria-label="Cash flow sparkline">
      <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={coords.join(' ')} />
    </svg>
  );
}

export function CompanyModal({
  state,
  onClose,
  onOpenResearch,
  onTriggerPrestige,
  onToggleTheme,
  onToggleMute,
  onChangeLiveryColor,
  onImportSave,
  onResetGame,
}: CompanyModalProps) {
  const company = state.company!;
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(city.cityId);
  const fareMult = getAchievementFareMultiplier(company);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmPrestige, setConfirmPrestige] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const busiestStation = city.stations
    .filter((s) => !s.isHub)
    .sort((a, b) => b.queue / Math.max(1, b.capacity) - a.queue / Math.max(1, a.capacity))[0];
  const topLineEntry = Object.entries(city.analytics?.lineEarnings ?? {}).sort((a, b) => b[1] - a[1])[0];
  const topLine = topLineEntry ? city.lines.find((l) => l.id === topLineEntry[0]) : city.lines[0];
  const prestigeReady = canPrestigeCity(city);
  const prestigeBp = getPrestigeBlueprintReward(city, company);
  const totalRanks = MASTERPLAN_UPGRADES.reduce(
    (s, d) => s + (company.masterplanRanks[d.id] ?? 0),
    0
  );
  const maxRanks = MASTERPLAN_UPGRADES.reduce((s, d) => s + d.maxRank, 0);

  const handleExportFile = () => {
    const json = serializeGameState(state);
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String(now.getFullYear()).slice(-2);
    const filename = `idletransit_backup_${dd}${mm}${yy}.json`;
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback(`Downloaded ${filename}.`);
    } catch {
      setImportText(json);
      setFeedback('Could not start download — JSON placed below to copy.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseGameState(text.trim());
      if (!parsed || !parsed.company) {
        setFeedback(`Invalid Idle Transit save file (${file.name}).`);
        return;
      }
      onImportSave(parsed);
      setFeedback(`Restored ${parsed.company.name} from ${file.name}.`);
    } catch {
      setFeedback(`Failed to read ${file.name}.`);
    }
  };

  const handleCopyExport = async () => {
    const json = serializeGameState(state);
    try {
      await navigator.clipboard.writeText(json);
      setFeedback('Save JSON copied to clipboard.');
    } catch {
      setImportText(json);
      setFeedback('Save JSON placed below for manual copy.');
    }
  };

  const handleImport = () => {
    const parsed = parseGameState(importText.trim());
    if (!parsed || !parsed.company) {
      setFeedback('Invalid Idle Transit save JSON.');
      return;
    }
    onImportSave(parsed);
    setFeedback('Save restored.');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="company-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Company HQ and Analytics"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconCompany size={18} />
            Company HQ &amp; Analytics
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close HQ">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="panel-block">
            <div className="panel-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    border: `2px solid ${company.liveryColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: company.liveryColor,
                    background: 'var(--surface-well)',
                  }}
                >
                  <IconEmblem id={company.emblem} size={22} />
                </div>
                <div>
                  <div style={{ fontWeight: 900, fontSize: 16 }}>{company.name}</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--signal-gold)', fontWeight: 800 }}>
                    {company.blueprints} Blueprints available
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="section-label">Ach. Bonus</div>
                <div className="mono" style={{ fontWeight: 900, color: 'var(--signal-emerald)' }}>
                  +{Math.round((fareMult - 1) * 100)}%
                </div>
              </div>
            </div>
            <div className="settings-card" id="company-settings-card">
              <div className="settings-row">
                <span className="section-label">Theme &amp; Audio</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    id="settings-theme-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={onToggleTheme}
                  >
                    {company.theme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
                    {company.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                  </button>
                  <button
                    id="settings-mute-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={onToggleMute}
                  >
                    {company.muted ? <IconMute size={14} /> : <IconSound size={14} />}
                    {company.muted ? 'Sound Off' : 'Sound On'}
                  </button>
                </div>
              </div>
              <div className="settings-row">
                <span className="section-label">Company Livery</span>
                <ColorSwatchPicker
                  value={company.liveryColor}
                  onChange={onChangeLiveryColor}
                />
              </div>
            </div>
          </div>

          {/* Network Analytics Sparkline */}
          <div className="panel-block" id="hq-analytics-panel">
            <div className="panel-row">
              <span className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconAnalytics size={14} />
                {cityDef.name} Analytics
              </span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--signal-cyan)', fontWeight: 800 }}>
                {formatRate(city.telemetry.netCashPerSec)}
              </span>
            </div>
            <Sparkline
              values={
                city.analytics?.netCashHistory?.length
                  ? city.analytics.netCashHistory
                  : [city.telemetry.netCashPerSec * 0.85, city.telemetry.netCashPerSec]
              }
              color="var(--signal-cyan)"
            />
            <div className="analytics-grid">
              <div className="analytics-cell">
                <span className="stat-name">Population</span>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                  {Math.round(city.population ?? 120000).toLocaleString()}
                </span>
              </div>
              <div className="analytics-cell">
                <span className="stat-name">Tourism Index</span>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--signal-gold)' }}>
                  {Math.round(city.tourismIndex ?? 25)}% · GW L{city.gatewayLevel ?? 0}
                </span>
              </div>
              <div className="analytics-cell">
                <span className="stat-name">Interchange Bonus</span>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--signal-emerald)' }}>
                  +{city.telemetry.interchangeBonusPct ?? 0}%
                </span>
              </div>
              <div className="analytics-cell">
                <span className="stat-name">Charter Tier</span>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--signal-gold)' }}>
                  T{city.charterTier ?? 0} (+{(city.charterTier ?? 0) * 25}%)
                </span>
              </div>
              <div className="analytics-cell">
                <span className="stat-name">Busiest Stop</span>
                <span style={{ fontWeight: 800, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {busiestStation?.name ?? 'Hub'}
                </span>
              </div>
              <div className="analytics-cell">
                <span className="stat-name">Top Line</span>
                <span style={{ fontWeight: 800, fontSize: 12, color: topLine?.color }}>
                  {topLine ? `${topLine.code} (${formatMoney(topLineEntry?.[1] ?? 0)})` : '-'}
                </span>
              </div>
            </div>
          </div>

          {/* Research Tree Shortcut Card */}
          <div className="panel-block" style={{ borderColor: 'rgba(34, 211, 238, 0.35)' }}>
            <div className="panel-row">
              <div style={{ minWidth: 0 }}>
                <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--signal-cyan)' }}>
                  <IconResearch size={14} />
                  R&amp;D Tree &amp; Real-World Fleet
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {totalRanks}/{maxRanks} Masterplan ranks · {(company.unlockedVariantIds ?? []).length}/24 vehicle models unlocked
                </div>
              </div>
              <button
                id="company-open-research-btn"
                type="button"
                className="btn-primary btn-sm"
                onClick={onOpenResearch}
              >
                Open R&amp;D
              </button>
            </div>
          </div>

          {/* Optional Civic Charter Expansion (Prestige) */}
          <div className="panel-block" id="hq-prestige-panel" style={{ borderColor: prestigeReady ? 'var(--signal-gold)' : 'var(--border-steel)' }}>
            <div className="panel-row">
              <span className="section-label" style={{ color: 'var(--signal-gold)', display: 'flex', alignItems: 'center', gap: 5 }}>
                <IconPrestige size={14} />
                Charter Expansion (Optional)
              </span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--signal-emerald)', fontWeight: 800 }}>
                +{prestigeBp} BP
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Reset only {cityDef.name} to advance to Tier {(city.charterTier ?? 0) + 1} (+25% permanent fares here). Keeps all other cities, unlocked models, Blueprints, Research, Gateway unlock, and Achievements.
            </div>
            {!confirmPrestige ? (
              <button
                id="company-prestige-start-btn"
                type="button"
                className={prestigeReady ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                disabled={!prestigeReady}
                onClick={() => setConfirmPrestige(true)}
              >
                {prestigeReady
                  ? `Ratify Charter Tier ${(city.charterTier ?? 0) + 1} (+${prestigeBp} BP)`
                  : `Need 1,500 riders or $12K earned (${Math.round(city.lifetimeRiders)} riders)`}
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  id="company-prestige-confirm-btn"
                  type="button"
                  className="btn-amber btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setConfirmPrestige(false);
                    onTriggerPrestige();
                  }}
                >
                  Confirm Tier {(city.charterTier ?? 0) + 1}
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => setConfirmPrestige(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="panel-block">
            <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconTrophy size={14} />
              Achievements ({company.unlockedAchievementIds.length}/{ACHIEVEMENTS.length})
            </div>
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = company.unlockedAchievementIds.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 0',
                    borderBottom: '1px solid var(--border-steel)',
                    opacity: unlocked ? 1 : 0.65,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 13,
                        color: unlocked ? 'var(--signal-gold)' : 'var(--text-primary)',
                      }}
                    >
                      {ach.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {ach.description}
                    </div>
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 12,
                      whiteSpace: 'nowrap',
                      color: unlocked ? 'var(--signal-emerald)' : 'var(--text-muted)',
                    }}
                  >
                    +{ach.bonusFarePct}% · {ach.blueprintReward} BP
                  </div>
                </div>
              );
            })}
          </div>

          <div className="panel-block">
            <div className="section-label">Offline Save Backup</div>
            <input
              ref={fileInputRef}
              id="import-save-file-input"
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                id="export-save-file-btn"
                type="button"
                className="btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={handleExportFile}
              >
                <IconDownload size={14} />
                Export File
              </button>
              <button
                id="import-save-file-btn"
                type="button"
                className="btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => fileInputRef.current?.click()}
              >
                <IconUpload size={14} />
                Import File
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleCopyExport}>
                Copy JSON
              </button>
              <button type="button" className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleImport}>
                Import Pasted JSON
              </button>
            </div>
            <textarea
              className="text-input"
              style={{ height: 64, padding: 8, fontSize: 12, fontFamily: 'var(--font-mono)', resize: 'none' }}
              placeholder="Or paste exported JSON save here to restore..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            {feedback && <div style={{ fontSize: 12, color: 'var(--signal-cyan)' }}>{feedback}</div>}
          </div>

          <div className="panel-block">
            <div className="panel-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: 13 }}>Reset Save Data</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Starts a fresh company from the Founding screen.
                </div>
              </div>
              {!confirmReset ? (
                <button type="button" className="btn-danger btn-sm" onClick={() => setConfirmReset(true)}>
                  Reset
                </button>
              ) : (
                <button type="button" className="btn-danger btn-sm" onClick={onResetGame}>
                  Confirm Wipe
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
