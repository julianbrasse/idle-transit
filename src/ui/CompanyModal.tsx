import { useRef, useState } from 'react';
import { ACHIEVEMENTS, MASTERPLAN_UPGRADES } from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import {
  formatMoney,
  formatRate,
  getAchievementFareMultiplier,
  getAchievementMetricValue,
} from '../sim/engine';
import {
  exportBackupToFile,
  loadAutoBackups,
  loadGistSyncConfig,
  pullSaveFromGist,
  pushSaveToGist,
  saveAutoBackupSnapshot,
  saveGistSyncConfig,
  type AutoBackupSnapshot,
} from '../sim/backups';
import { parseGameState, serializeLeanBackup } from '../sim/storage';
import type { AutoBackupCadence, GameState } from '../sim/types';
import {
  IconAnalytics,
  IconBook,
  IconClose,
  IconDownload,
  IconEmblem,
  IconMoon,
  IconMute,
  IconResearch,
  IconSettings,
  IconSound,
  IconSun,
  IconTrophy,
  IconUpload,
} from './Icons';
import { Button, ColorSwatchPicker, StatBar } from './kit';

interface CompanyModalProps {
  state: GameState;
  onClose: () => void;
  onOpenResearch: () => void;
  onOpenManual: () => void;
  onRenameCompany: (name: string) => void;
  onToggleTheme: () => void;
  onToggleMute: () => void;
  onToggleNotifications: () => void;
  onSetAutoBackupCadence?: (cadence: AutoBackupCadence) => void;
  onImportCustomMap?: (rawJson: string) => { ok: boolean; message: string };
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
  onOpenManual,
  onRenameCompany,
  onToggleTheme,
  onToggleMute,
  onToggleNotifications,
  onSetAutoBackupCadence,
  onImportCustomMap,
  onChangeLiveryColor,
  onImportSave,
  onResetGame,
}: CompanyModalProps) {
  const company = state.company!;
  const mapFileInputRef = useRef<HTMLInputElement | null>(null);
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(city.cityId);
  const fareMult = getAchievementFareMultiplier(company);
  const [nameDraft, setNameDraft] = useState(company.name);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [autoSnaps, setAutoSnaps] = useState<AutoBackupSnapshot[]>(() => loadAutoBackups());
  const [gistCfg, setGistCfg] = useState(() => loadGistSyncConfig());
  const [gistBusy, setGistBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const busiestStation = city.stations
    .filter((s) => !s.isHub)
    .sort((a, b) => b.queue / Math.max(1, b.capacity) - a.queue / Math.max(1, a.capacity))[0];
  const topLineEntry = Object.entries(city.analytics?.lineEarnings ?? {}).sort((a, b) => b[1] - a[1])[0];
  const topLine = topLineEntry ? city.lines.find((l) => l.id === topLineEntry[0]) : city.lines[0];
  const totalRanks = MASTERPLAN_UPGRADES.reduce(
    (s, d) => s + (company.masterplanRanks[d.id] ?? 0),
    0
  );
  const maxRanks = MASTERPLAN_UPGRADES.reduce((s, d) => s + d.maxRank, 0);
  const totalAchTiers = ACHIEVEMENTS.reduce((s, a) => s + a.tiers.length, 0);
  const unlockedAchTiers = ACHIEVEMENTS.reduce(
    (s, a) => s + Math.min(a.tiers.length, company.achievementTiers?.[a.id] ?? 0),
    0
  );

  const handleRenameSubmit = () => {
    const clean = nameDraft.trim().slice(0, 28);
    if (!clean) {
      setNameDraft(company.name);
      return;
    }
    if (clean !== company.name) {
      onRenameCompany(clean);
      setFeedback(`Company renamed to ${clean}.`);
    }
  };

  const handleExportFile = async () => {
    const res = await exportBackupToFile(state);
    setFeedback(res.message);
    if (res.method === 'fallback') setImportText(res.json);
  };

  const handleSnapshotNow = () => {
    const snap = saveAutoBackupSnapshot(state);
    if (snap) {
      setAutoSnaps(loadAutoBackups());
      setFeedback(`Saved snapshot (${Math.max(1, Math.round(snap.sizeBytes / 1024))} KB).`);
    }
  };

  const handleRestoreSnap = (snap: AutoBackupSnapshot) => {
    const parsed = parseGameState(snap.payload);
    if (!parsed || !parsed.company) {
      setFeedback('Could not parse selected snapshot.');
      return;
    }
    onImportSave(parsed);
    setFeedback(`Restored snapshot from ${new Date(snap.createdAtUtcMs).toLocaleString()}.`);
  };

  const handleGistPush = async () => {
    setGistBusy(true);
    saveGistSyncConfig(gistCfg);
    const res = await pushSaveToGist(state, gistCfg);
    setGistBusy(false);
    if (res.gistId) {
      setGistCfg((prev) => ({ ...prev, gistId: res.gistId!, lastSyncUtcMs: Date.now() }));
    }
    setFeedback(res.message);
  };

  const handleGistPull = async () => {
    setGistBusy(true);
    saveGistSyncConfig(gistCfg);
    const res = await pullSaveFromGist(gistCfg);
    setGistBusy(false);
    if (res.ok && res.state) {
      onImportSave(res.state);
      setGistCfg((prev) => ({ ...prev, lastSyncUtcMs: Date.now() }));
    }
    setFeedback(res.message);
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
    const json = serializeLeanBackup(state);
    try {
      await navigator.clipboard.writeText(json);
      setFeedback(`Lean backup JSON (${Math.max(1, Math.round(json.length / 1024))} KB) copied.`);
    } catch {
      setImportText(json);
      setFeedback('Lean backup JSON placed below for manual copy.');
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
        aria-label="Settings and HQ"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconSettings size={18} />
            Settings &amp; HQ
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Settings and HQ">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="panel-block">
            <div className="panel-row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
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
                    flexShrink: 0,
                  }}
                >
                  <IconEmblem id={company.emblem} size={22} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      id="company-rename-input"
                      type="text"
                      className="text-input"
                      style={{ height: 32, fontSize: 13, fontWeight: 800, padding: '0 8px' }}
                      value={nameDraft}
                      maxLength={28}
                      aria-label="Company Name"
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit()}
                    />
                    <Button
                      id="company-rename-save-btn"
                      variant={nameDraft.trim() && nameDraft.trim() !== company.name ? 'primary' : 'surface'}
                      size="sm"
                      disabled={!nameDraft.trim() || nameDraft.trim() === company.name}
                      onClick={handleRenameSubmit}
                    >
                      Save
                    </Button>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--signal-gold)', fontWeight: 700, marginTop: 4 }}>
                    {company.blueprints} BP · Prestige ×{company.prestigeCount ?? 0} (+{(company.prestigeCount ?? 0) * 35}% fares)
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="section-label">Ach. Bonus</div>
                <div className="mono" style={{ fontWeight: 800, color: 'var(--signal-emerald)', fontSize: 15 }}>
                  +{Math.round((fareMult - 1) * 100)}%
                </div>
              </div>
            </div>

            <div className="settings-card" id="company-settings-card">
              <div className="settings-row">
                <span className="section-label">Preferences</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    id="settings-theme-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={onToggleTheme}
                  >
                    {company.theme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
                    {company.theme === 'dark' ? 'Light' : 'Dark'}
                  </button>
                  <button
                    id="settings-mute-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={onToggleMute}
                  >
                    {company.muted ? <IconMute size={14} /> : <IconSound size={14} />}
                    {company.muted ? 'Muted' : 'Sound On'}
                  </button>
                  <button
                    id="settings-notif-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={onToggleNotifications}
                  >
                    {company.notificationsEnabled ? 'Alerts On' : 'Alerts Off'}
                  </button>
                  <button
                    id="settings-manual-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={onOpenManual}
                  >
                    <IconBook size={14} />
                    Field Manual
                  </button>
                </div>
              </div>
              <div className="settings-row">
                <span className="section-label">Custom Maps</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <a
                    id="settings-map-studio-link"
                    className="btn-primary btn-sm"
                    style={{ textDecoration: 'none' }}
                    href="./map-builder.html"
                  >
                    Open Map Studio
                  </a>
                  <input
                    ref={mapFileInputRef}
                    id="import-map-file-input"
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file || !onImportCustomMap) return;
                      try {
                        const text = await file.text();
                        const res = onImportCustomMap(text);
                        setFeedback(res.message);
                      } catch {
                        setFeedback(`Failed to read map file (${file.name}).`);
                      }
                    }}
                  />
                  <button
                    id="import-map-file-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => mapFileInputRef.current?.click()}
                  >
                    <IconUpload size={14} />
                    Import Map (.json)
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
              <div className="settings-row settings-row-stack" id="company-github-links">
                <span className="section-label">Community &amp; GitHub</span>
                <div className="github-links-grid">
                  <a
                    className="btn-secondary btn-sm github-link-btn"
                    href="https://github.com/julianbrasse/idle_transit_game/wiki"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Wiki &amp; Docs
                  </a>
                  <a
                    className="btn-secondary btn-sm github-link-btn"
                    href="https://github.com/julianbrasse/idle_transit_game/issues/new?template=bug_report.yml"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Report Bug
                  </a>
                  <a
                    className="btn-secondary btn-sm github-link-btn"
                    href="https://github.com/julianbrasse/idle_transit_game/issues/new?template=feature_request.yml"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Feature Request
                  </a>
                  <a
                    className="btn-secondary btn-sm github-link-btn"
                    href="https://github.com/julianbrasse/idle_transit_game/discussions"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Questions &amp; Chat
                  </a>
                </div>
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
                <span className="stat-name">Tourism</span>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--signal-gold)' }}>
                  {Math.round(city.tourismIndex ?? 25)}% · GW L{city.gatewayLevel ?? 0}
                </span>
              </div>
              <div className="analytics-cell">
                <span className="stat-name">Interchanges</span>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--signal-emerald)' }}>
                  +{city.telemetry.interchangeBonusPct ?? 0}%
                </span>
              </div>
              <div className="analytics-cell">
                <span className="stat-name">Company Prestige</span>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--signal-gold)' }}>
                  ×{company.prestigeCount ?? 0} (+{(company.prestigeCount ?? 0) * 35}%)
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

          {/* Research Tree & Prestige Shortcut */}
          <div className="panel-block" style={{ borderColor: 'rgba(34, 211, 238, 0.35)' }}>
            <div className="panel-row">
              <div style={{ minWidth: 0 }}>
                <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--signal-cyan)' }}>
                  <IconResearch size={14} />
                  Research Tree &amp; Prestige
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {totalRanks}/{maxRanks} Research ranks · {(company.unlockedVariantIds ?? []).length}/24 vehicle models
                </div>
              </div>
              <button
                id="company-open-research-btn"
                type="button"
                className="btn-primary btn-sm"
                onClick={onOpenResearch}
              >
                Open Tree
              </button>
            </div>
          </div>

          {/* 8 Hard 5-Tier Achievements (I–V) */}
          <div className="panel-block" id="hq-achievements-panel">
            <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconTrophy size={14} />
              Tiered Achievements ({unlockedAchTiers}/{totalAchTiers} tiers)
            </div>
            {ACHIEVEMENTS.map((ach) => {
              const tierDone = Math.min(ach.tiers.length, company.achievementTiers?.[ach.id] ?? 0);
              const maxed = tierDone >= ach.tiers.length;
              const nextTier = maxed ? ach.tiers[ach.tiers.length - 1] : ach.tiers[tierDone];
              const currentVal = getAchievementMetricValue(state, ach.conditionKind);
              const pct = maxed
                ? 100
                : Math.min(100, Math.round((currentVal / Math.max(1, nextTier.target)) * 100));
              const earnedPct = ach.tiers.slice(0, tierDone).reduce((s, t) => s + t.bonusFarePct, 0);

              return (
                <div key={ach.id} className="ach-tier-row">
                  <div className="panel-row" style={{ gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ color: tierDone > 0 ? 'var(--signal-gold)' : 'var(--text-primary)' }}>
                          {ach.name}
                        </span>
                        <span className="ach-pips">
                          {ach.tiers.map((t, idx) => (
                            <span
                              key={t.label}
                              className={`ach-pip mono ${idx < tierDone ? 'done' : ''}`}
                              title={`Tier ${t.label}: ${t.target.toLocaleString()} (+${t.bonusFarePct}% fare, +${t.blueprintReward} BP)`}
                            >
                              {t.label}
                            </span>
                          ))}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {ach.description}
                      </div>
                    </div>
                    <div className="mono" style={{ fontSize: 11, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ color: earnedPct > 0 ? 'var(--signal-emerald)' : 'var(--text-muted)', fontWeight: 800 }}>
                        {earnedPct > 0 ? `+${earnedPct}%` : `+${nextTier.bonusFarePct}%`}
                      </div>
                      <div style={{ color: 'var(--signal-gold)' }}>
                        {maxed ? 'MAX' : `${nextTier.blueprintReward} BP`}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <div style={{ flex: 1 }}>
                      <StatBar pct={pct} color={maxed ? 'var(--signal-emerald)' : 'var(--signal-gold)'} height={4} />
                    </div>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {maxed ? 'COMPLETE' : `${currentVal.toLocaleString()} / ${nextTier.target.toLocaleString()}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="panel-block" id="hq-backups-panel">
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

            {onSetAutoBackupCadence && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                <div className="panel-row">
                  <span style={{ fontSize: 12, fontWeight: 700 }}>Auto-Backup Schedule</span>
                  <button
                    id="backup-snapshot-now-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={handleSnapshotNow}
                  >
                    Save Snapshot
                  </button>
                </div>
                <div className="pill-choice-row" id="backup-cadence-row">
                  {(['off', 'daily', 'weekly', 'monthly'] as AutoBackupCadence[]).map((cad) => (
                    <button
                      key={cad}
                      id={`backup-cadence-${cad}`}
                      type="button"
                      className={`pill-choice-btn ${(company.autoBackupCadence ?? 'off') === cad ? 'active' : ''}`}
                      onClick={() => {
                        onSetAutoBackupCadence(cad);
                        setFeedback(`Auto-backup set to ${cad}.`);
                      }}
                    >
                      {cad[0].toUpperCase() + cad.slice(1)}
                    </button>
                  ))}
                </div>
                {autoSnaps.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }} id="backup-snapshots-list">
                    {autoSnaps.map((snap) => (
                      <div key={snap.id} className="backup-snap-row">
                        <div style={{ minWidth: 0 }}>
                          <div className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                            {new Date(snap.createdAtUtcMs).toLocaleString()}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {snap.companyName} · {Math.max(1, Math.round(snap.sizeBytes / 1024))} KB
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => handleRestoreSnap(snap)}
                        >
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <textarea
              className="text-input"
              style={{ height: 64, padding: 8, fontSize: 12, fontFamily: 'var(--font-mono)', resize: 'none' }}
              placeholder="Or paste exported JSON save here to restore..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            {feedback && <div style={{ fontSize: 12, color: 'var(--signal-cyan)' }}>{feedback}</div>}
          </div>

          <div className="panel-block" id="hq-gist-sync-panel">
            <div className="section-label">Cloud Sync (GitHub Gist · Optional)</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Zero-server cross-device sync using your own private GitHub Gist. Your token stays strictly on this device.
            </div>
            <input
              id="gist-token-input"
              type="password"
              className="text-input mono"
              placeholder="GitHub token (gist scope)"
              value={gistCfg.token}
              onChange={(e) => {
                const next = { ...gistCfg, token: e.target.value };
                setGistCfg(next);
                saveGistSyncConfig(next);
              }}
            />
            <input
              id="gist-id-input"
              type="text"
              className="text-input mono"
              placeholder="Gist ID (auto-created on first push)"
              value={gistCfg.gistId}
              onChange={(e) => {
                const next = { ...gistCfg, gistId: e.target.value.trim() };
                setGistCfg(next);
                saveGistSyncConfig(next);
              }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                id="gist-push-btn"
                type="button"
                className="btn-secondary btn-sm"
                style={{ flex: 1 }}
                disabled={gistBusy || !gistCfg.token.trim()}
                onClick={handleGistPush}
              >
                {gistBusy ? 'Syncing...' : 'Push to Gist'}
              </button>
              <button
                id="gist-pull-btn"
                type="button"
                className="btn-secondary btn-sm"
                style={{ flex: 1 }}
                disabled={gistBusy || !gistCfg.gistId.trim()}
                onClick={handleGistPull}
              >
                {gistBusy ? 'Syncing...' : 'Pull from Gist'}
              </button>
            </div>
            {gistCfg.lastSyncUtcMs && (
              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Last synced: {new Date(gistCfg.lastSyncUtcMs).toLocaleString()}
              </div>
            )}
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
