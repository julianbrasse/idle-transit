import { useState } from 'react';
import {
  AUTO_RECALL_THRESHOLDS,
  DAY_PERIODS,
  MODE_DEPOT_META,
  MODE_META,
  MODE_ORDER,
  NIGHT_FARE_SURCHARGES,
  SCHEDULE_FREQUENCIES,
  SCHEDULE_PRESETS,
  SCHEDULE_PRESET_ORDER,
  createDefaultScheduleMatrix,
  getVariantById,
  getVariantsForMode,
} from '../sim/catalog';
import {
  formatMoney,
  getDayPeriodForHour,
  getLineEffectiveCapacity,
  getLineModeChangeCost,
  getLineScheduleForecast,
  getLineTicketFare,
  getLineTrackServiceCost,
  getLineVehicleCap,
  getModeDepotCapacity,
  getVariantEffectiveStats,
  getVariantSwitchCost,
  getVehicleDeployCost,
  hasModeDepot,
  hasModeTrackAutoMaint,
} from '../sim/engine';
import type {
  CityState,
  CompanyState,
  DayPeriod,
  ScheduleFrequency,
  SchedulePresetId,
  TransitLineState,
  TransitMode,
} from '../sim/types';
import {
  IconCheck,
  IconClose,
  IconDown,
  IconLoop,
  IconMinus,
  IconPlus,
  IconRename,
  IconUp,
  ModeIcon,
} from './Icons';
import { Badge, Button, ColorSwatchPicker, SegmentedTabs, Stack, StatBar } from './kit';

export interface LineDetailsPanelProps {
  company: CompanyState;
  city: CityState;
  line: TransitLineState;
  fareDisplay?: number;
  hideIdentityControls?: boolean;
  onBuyVehicle: (lineId: string) => void;
  onSellVehicle: (lineId: string) => void;
  onRecallVehicle?: (vehicleId: string) => void;
  onServiceTrack?: (lineId: string) => void;
  onSetAutoRecall?: (lineId: string, pct: number) => void;
  onSetNightFareSurcharge?: (lineId: string, pct: number) => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
  onUnlockVariant?: (variantId: string) => void;
  onUpgradeVariant?: (variantId: string) => void;
  onPlaceOnLine?: (lineId: string) => void;
  onToggleLoop: (lineId: string) => void;
  onSetLineCode: (lineId: string, code: string) => void;
  onSetLineColor: (lineId: string, hex: string) => void;
  onReorderStop: (lineId: string, fromIdx: number, toIdx: number) => void;
  onRemoveStop: (lineId: string, stationId: string) => void;
  onChangeLineMode?: (lineId: string, mode: TransitMode) => void;
  onSetLineSchedulePreset?: (lineId: string, presetId: SchedulePresetId) => void;
  onSetLinePeriodFrequency?: (lineId: string, period: DayPeriod, freq: ScheduleFrequency) => void;
  onStartBuildDepot?: (mode?: TransitMode) => void;
  onOpenResearch?: () => void;
  onFocusStation?: (stationId: string) => void;
  onOpenFares?: () => void;
}

type LineDetailTab = 'fleet' | 'schedule' | 'route';

export function LineDetailsPanel({
  company,
  city,
  line,
  fareDisplay,
  hideIdentityControls = false,
  onBuyVehicle,
  onSellVehicle,
  onRecallVehicle,
  onServiceTrack,
  onSetAutoRecall,
  onSetNightFareSurcharge,
  onSelectVariant,
  onPlaceOnLine,
  onToggleLoop,
  onSetLineCode,
  onSetLineColor,
  onReorderStop,
  onRemoveStop,
  onChangeLineMode,
  onSetLineSchedulePreset,
  onSetLinePeriodFrequency,
  onStartBuildDepot,
  onOpenResearch,
  onFocusStation,
  onOpenFares,
}: LineDetailsPanelProps) {
  const [tab, setTab] = useState<LineDetailTab>('fleet');
  const [editingCode, setEditingCode] = useState(false);
  const [draftCode, setDraftCode] = useState('');

  const activeVar = getVariantById(line.variantId);
  const vehicles = city.vehicles.filter((v) => v.lineId === line.id);
  const lineCap = getLineVehicleCap(line, company, city);
  const modeBays = getModeDepotCapacity(city, company, line.mode);
  const modeVehCount = city.vehicles.filter((v) => v.mode === line.mode).length;
  const modeHasDepot = hasModeDepot(city, line.mode);
  const trackAutoMaint = hasModeTrackAutoMaint(city, line.mode);
  const atLineCap = vehicles.length >= lineCap;
  const overModeBays = modeVehCount >= modeBays;
  const deployCost = getVehicleDeployCost(city, line, activeVar);
  const sellRefund = Math.round(activeVar.vehicleCost * 0.5);
  const variants = getVariantsForMode(line.mode);
  const unlockedVarSet = new Set(company.unlockedVariantIds ?? []);
  const canLoop = line.stopIds.length >= 3;
  const fare = fareDisplay ?? getLineTicketFare(city, company, line);
  const effectiveCap = getLineEffectiveCapacity(line, activeVar.capacity, company);
  const scheduleMatrix = line.scheduleMatrix ?? createDefaultScheduleMatrix();
  const activePreset = line.schedulePreset ?? 'balanced';
  const currentPeriod = getDayPeriodForHour(city.clockHour ?? 7.5);
  const trackPct = Math.round(line.trackCondition ?? 100);
  const trackServiceCost = getLineTrackServiceCost(line);
  const autoRecallPct = line.autoRecallPct ?? 25;
  const nightSurcharge = line.nightFareSurchargePct ?? 0;
  const forecast = getLineScheduleForecast(city, company, line);
  const nonHubStops = line.stopIds.filter(
    (id) => !city.stations.find((s) => s.id === id)?.isHub
  ).length;

  const saveCode = () => {
    const clean = draftCode.trim();
    if (clean) onSetLineCode(line.id, clean);
    setEditingCode(false);
  };

  return (
    <Stack gap={3} className="line-card-details" >
      <div data-line-details={line.code} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <SegmentedTabs<LineDetailTab>
          idPrefix={`line-tab-${line.code}`}
          value={tab}
          onChange={setTab}
          options={[
            { id: 'fleet', label: 'Fleet', badge: `${vehicles.length}/${lineCap}` },
            { id: 'schedule', label: 'Schedule' },
            { id: 'route', label: 'Route', badge: line.stopIds.length },
          ]}
        />

        {/* ── TAB 1: FLEET & CONDITION ── */}
        {tab === 'fleet' && (
          <Stack gap={3}>
            {/* Deploy / Sell bar */}
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Button
                id={`deploy-veh-${line.code}`}
                variant={atLineCap ? 'surface' : city.cash >= deployCost ? 'primary' : 'surface'}
                size="md"
                icon={<IconPlus size={14} />}
                disabled={atLineCap || city.cash < deployCost}
                onClick={() => onBuyVehicle(line.id)}
                fullWidth
              >
                {atLineCap
                  ? `Line Cap Full (${vehicles.length}/${lineCap})`
                  : `Deploy ${activeVar.manufacturer} (${effectiveCap} cap · ${formatMoney(deployCost)})`}
              </Button>
              <Button
                id={`sell-veh-${line.code}`}
                variant="surface"
                size="md"
                icon={<IconMinus size={14} />}
                disabled={vehicles.length === 0}
                onClick={() => onSellVehicle(line.id)}
                title={`Retire 1 unit (+${formatMoney(sellRefund)})`}
              >
                {formatMoney(sellRefund)}
              </Button>
            </div>

            {overModeBays && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 9px', borderRadius: 8, background: 'rgba(251, 191, 36, 0.1)', border: '1px solid rgba(251, 191, 36, 0.45)', fontSize: 11.5 }}>
                <span style={{ color: 'var(--signal-gold)' }}>
                  {modeBays === 0
                    ? `No ${MODE_DEPOT_META[line.mode].name} — units wear faster & can't park.`
                    : `Over bays (${modeVehCount}/${modeBays}) — extra units wear 1.5× faster.`}
                </span>
                {onStartBuildDepot && (
                  <Button size="sm" variant="accent" onClick={() => onStartBuildDepot(line.mode)}>
                    Build
                  </Button>
                )}
              </div>
            )}

            {/* Compact 1-Row Model Switcher (Permanent Mk upgrades live in Research!) */}
            <Stack gap={1}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-label">Vehicle Model · Fare ${fare.toFixed(2)}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {onOpenFares && (
                    <button type="button" className="link-inline-btn" onClick={onOpenFares}>
                      Fares
                    </button>
                  )}
                  {onOpenResearch && (
                    <button type="button" className="link-inline-btn" onClick={onOpenResearch}>
                      Upgrade in Research →
                    </button>
                  )}
                </div>
              </div>
              <div className="model-switch-strip">
                {variants.map((v) => {
                  const isActive = line.variantId === v.id;
                  const unlocked = v.starterUnlocked || unlockedVarSet.has(v.id);
                  const stats = getVariantEffectiveStats(v, company);
                  const swCost = getVariantSwitchCost(city, line, v.id);
                  const tooManyStops = nonHubStops > v.maxStops;
                  return (
                    <button
                      key={v.id}
                      id={`switch-var-${line.code}-${v.id}`}
                      type="button"
                      className={`model-switch-pill ${isActive ? 'is-active' : ''}`}
                      disabled={isActive || !unlocked || tooManyStops || city.cash < swCost}
                      onClick={() => onSelectVariant(line.id, v.id)}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 12.5 }}>
                          {v.name} {stats.rank > 0 && <span className="mono" style={{ color: 'var(--signal-cyan)' }}>Mk {stats.rank + 1}</span>}
                        </div>
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                          {stats.capacity} cap · {stats.speedMult}× · {v.maxStops} stops · {stats.reliability}% rel
                        </div>
                      </div>
                      <span className="mono" style={{ fontSize: 11.5, fontWeight: 800, flexShrink: 0, color: isActive ? 'var(--signal-cyan)' : !unlocked ? 'var(--text-muted)' : swCost === 0 ? 'var(--signal-emerald)' : 'var(--signal-gold)' }}>
                        {isActive ? 'Active' : !unlocked ? 'Research' : tooManyStops ? `Max ${v.maxStops}` : swCost === 0 ? 'Free' : formatMoney(swCost)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Stack>

            {/* Live Vehicle Condition Roster */}
            <Stack gap={1}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-label">Unit Condition ({vehicles.length})</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Auto-recall: {modeHasDepot ? (autoRecallPct > 0 ? `${autoRecallPct}%` : 'Off') : 'Depot req.'}
                </span>
              </div>
              {modeHasDepot && onSetAutoRecall && (
                <div className="pill-choice-row" aria-label="Auto-recall condition threshold">
                  {AUTO_RECALL_THRESHOLDS.map((thr) => (
                    <button
                      key={thr}
                      type="button"
                      className={`pill-choice-btn ${autoRecallPct === thr ? 'is-active' : ''}`}
                      onClick={() => onSetAutoRecall(line.id, thr)}
                    >
                      {thr === 0 ? 'Off' : `<${thr}%`}
                    </button>
                  ))}
                </div>
              )}
              {vehicles.map((v, idx) => {
                const cond = Math.round(v.reliability);
                const stateLabel = v.brokenDown
                  ? 'Broken'
                  : v.serviceState === 'servicing'
                    ? 'Servicing'
                    : v.serviceState === 'parked'
                      ? 'Parked'
                      : 'Active';
                const tone = v.brokenDown || cond < 25 ? 'coral' : v.serviceState === 'servicing' ? 'gold' : v.serviceState === 'parked' ? 'muted' : 'emerald';
                const barColor = v.brokenDown || cond < 35 ? 'var(--signal-crimson)' : cond < 65 ? 'var(--signal-amber)' : 'var(--signal-emerald)';
                return (
                  <div key={v.id} className="veh-roster-row">
                    <span className="mono" style={{ fontSize: 11, fontWeight: 800, minWidth: 26 }}>#{idx + 1}</span>
                    <div className="veh-roster-bar">
                      <StatBar pct={cond} height={5} color={barColor} />
                    </div>
                    <span className="mono" style={{ fontSize: 11, minWidth: 34, textAlign: 'right' }}>{cond}%</span>
                    <Badge tone={tone}>{stateLabel}</Badge>
                    {onRecallVehicle && v.serviceState !== 'servicing' && v.serviceState !== 'parked' && (v.brokenDown || cond < 85) && (
                      <Button size="sm" variant="surface" disabled={!v.brokenDown && !modeHasDepot} onClick={() => onRecallVehicle(v.id)}>
                        {v.brokenDown ? 'Fix' : 'Depot'}
                      </Button>
                    )}
                  </div>
                );
              })}
            </Stack>

            {/* Line Track / Infrastructure Condition */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, background: 'var(--surface-well)', border: '1px solid var(--border-steel)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 800, marginBottom: 4 }}>
                  <span>Track / Route Condition</span>
                  <span className="mono" style={{ color: trackPct < 70 ? 'var(--signal-amber)' : 'var(--signal-emerald)' }}>{trackPct}%</span>
                </div>
                <StatBar pct={trackPct} height={5} color={trackPct < 55 ? 'var(--signal-crimson)' : trackPct < 75 ? 'var(--signal-amber)' : 'var(--signal-emerald)'} />
              </div>
              {trackAutoMaint ? (
                <Badge tone="emerald">Auto Lv3+</Badge>
              ) : (
                onServiceTrack && (
                  <Button
                    size="sm"
                    variant={trackPct < 80 ? 'accent' : 'surface'}
                    disabled={trackServiceCost <= 0 || city.cash < trackServiceCost}
                    onClick={() => onServiceTrack(line.id)}
                  >
                    {trackServiceCost <= 0 ? 'OK' : `Service ${formatMoney(trackServiceCost)}`}
                  </Button>
                )
              )}
            </div>
          </Stack>
        )}

        {/* ── TAB 2: TIME-OF-DAY SCHEDULE & NIGHT FARES ── */}
        {tab === 'schedule' && (
          <Stack gap={3}>
            {!modeHasDepot ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, borderRadius: 10, background: 'var(--surface-well)', border: '1px dashed var(--border-steel-hi)', textAlign: 'center' }}>
                <strong style={{ fontSize: 13 }}>Build a {MODE_DEPOT_META[line.mode].name}</strong>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Mode depots unlock active fleet scheduling, night resting bays, auto-recall servicing, and Lv 3+ track maintenance.
                </span>
                {onStartBuildDepot && (
                  <Button variant="primary" size="md" onClick={() => onStartBuildDepot(line.mode)}>
                    Build {MODE_DEPOT_META[line.mode].shortName} on Map
                  </Button>
                )}
              </div>
            ) : (
              <>
                {/* Presets */}
                <div className="pill-choice-row" role="group" aria-label="Schedule presets">
                  {SCHEDULE_PRESET_ORDER.map((pid) => (
                    <button
                      key={pid}
                      id={`sched-preset-${line.code}-${pid}`}
                      type="button"
                      className={`pill-choice-btn ${activePreset === pid ? 'is-active' : ''}`}
                      onClick={() => onSetLineSchedulePreset?.(line.id, pid)}
                    >
                      {SCHEDULE_PRESETS[pid].label}
                    </button>
                  ))}
                </div>

                {/* 4-Period Active Fleet Matrix */}
                <div className="schedule-matrix">
                  {DAY_PERIODS.map((p) => {
                    const active = p.id === currentPeriod;
                    const curFreq = (scheduleMatrix[p.id] ?? 1.0) as ScheduleFrequency;
                    return (
                      <div key={p.id} className={`schedule-matrix-row ${active ? 'is-now' : ''}`}>
                        <div className="schedule-period-label">
                          <strong>{p.label}</strong>
                          <span className="mono">{p.hours}</span>
                        </div>
                        <div className="schedule-freq-pills">
                          {SCHEDULE_FREQUENCIES.map((f) => (
                            <button
                              key={f.value}
                              id={`sched-${line.code}-${p.id}-${f.value}`}
                              type="button"
                              className={`schedule-freq-pill ${curFreq === f.value ? 'is-active' : ''}`}
                              onClick={() => onSetLinePeriodFrequency?.(line.id, p.id, f.value)}
                            >
                              {f.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Night Fare Surcharge */}
                <Stack gap={1}>
                  <span className="section-label">Night Fare Surcharge (20:00–07:00)</span>
                  <div className="pill-choice-row">
                    {NIGHT_FARE_SURCHARGES.map((pct) => (
                      <button
                        key={pct}
                        id={`night-surcharge-${line.code}-${pct}`}
                        type="button"
                        className={`pill-choice-btn ${nightSurcharge === pct ? 'is-active' : ''}`}
                        onClick={() => onSetNightFareSurcharge?.(line.id, pct)}
                      >
                        {pct === 0 ? 'Off' : `+${pct}%`}
                      </button>
                    ))}
                  </div>
                </Stack>

                {/* Live Impact Forecast */}
                <div className="schedule-forecast-grid">
                  <div className="schedule-forecast-cell">
                    <span>Rush Fleet</span>
                    <strong className="mono" style={{ color: forecast.underScheduledRush ? 'var(--signal-amber)' : 'var(--signal-emerald)' }}>
                      {forecast.rushCoveragePct}%
                    </strong>
                  </div>
                  <div className="schedule-forecast-cell">
                    <span>Night Fare</span>
                    <strong className="mono" style={{ color: 'var(--signal-cyan)' }}>
                      {forecast.nightFareMult.toFixed(2)}×
                    </strong>
                  </div>
                  <div className="schedule-forecast-cell">
                    <span>Night Rest</span>
                    <strong className="mono">{forecast.restingBaysUsed} bays</strong>
                  </div>
                </div>
              </>
            )}
          </Stack>
        )}

        {/* ── TAB 3: ROUTE, IDENTITY & STOPS ── */}
        {tab === 'route' && (
          <Stack gap={3}>
            {!hideIdentityControls && (
              <>
                <div className="panel-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {editingCode ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <input
                        id={`line-code-input-${line.code}`}
                        type="text"
                        className="draft-code-input"
                        value={draftCode}
                        maxLength={10}
                        placeholder="EXPRESS1"
                        onChange={(e) =>
                          setDraftCode(e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 10))
                        }
                        onKeyDown={(e) => e.key === 'Enter' && saveCode()}
                        autoFocus
                      />
                      <button type="button" className="seq-btn" onClick={saveCode} aria-label="Save line code">
                        <IconCheck size={13} />
                      </button>
                    </div>
                  ) : (
                    <Button
                      id={`line-code-edit-${line.code}`}
                      variant="surface"
                      size="sm"
                      icon={<IconRename size={12} />}
                      onClick={() => {
                        setDraftCode(line.code);
                        setEditingCode(true);
                      }}
                    >
                      Code {line.code}
                    </Button>
                  )}
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <Button
                      variant={line.isLoop ? 'accent' : 'surface'}
                      size="sm"
                      icon={<IconLoop size={13} />}
                      disabled={!line.isLoop && !canLoop}
                      onClick={() => onToggleLoop(line.id)}
                    >
                      {line.isLoop ? 'Loop On' : 'Loop'}
                    </Button>
                    {onPlaceOnLine && (
                      <Button variant="surface" size="sm" icon={<IconPlus size={14} />} onClick={() => onPlaceOnLine(line.id)}>
                        Stop
                      </Button>
                    )}
                  </div>
                </div>
                <ColorSwatchPicker
                  compact
                  value={line.color}
                  onChange={(hex) => onSetLineColor(line.id, hex)}
                  idPrefix={`line-color-${line.code}`}
                />
              </>
            )}

            {/* Mode Converter */}
            {onChangeLineMode && (company.unlockedTechModes ?? ['bus']).length > 1 && (
              <Stack gap={1}>
                <span className="section-label">Convert Transit Mode</span>
                <div className="lines-filter-row" aria-label={`Convert ${line.code} mode`}>
                  {MODE_ORDER.filter((m) => (company.unlockedTechModes ?? ['bus']).includes(m)).map((m) => {
                    const active = line.mode === m;
                    const cost = getLineModeChangeCost(line, m, city, company);
                    return (
                      <button
                        key={m}
                        id={`line-mode-switch-${line.code}-${m}`}
                        type="button"
                        className={`line-toggle-chip ${active ? 'active' : ''}`}
                        style={active ? { borderColor: MODE_META[m].color, background: `${MODE_META[m].color}22` } : undefined}
                        disabled={active}
                        onClick={() => onChangeLineMode(line.id, m)}
                      >
                        <ModeIcon mode={m} size={13} />
                        <span>{MODE_META[m].shortLabel}</span>
                        {!active && (
                          <span className="mono" style={{ fontSize: 10.5, color: 'var(--signal-gold)' }}>
                            {cost === 0 ? 'Free' : formatMoney(cost)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </Stack>
            )}

            {/* Stop Sequence */}
            <Stack gap={1}>
              <span className="section-label">Stop Sequence ({line.stopIds.length})</span>
              <div className="stop-seq-list">
                {line.stopIds.map((sid, idx) => {
                  const st = city.stations.find((s) => s.id === sid);
                  if (!st) return null;
                  return (
                    <div key={`${sid}-${idx}`} className="stop-seq-row">
                      <span className="stop-seq-index mono" style={{ background: line.color }}>
                        {idx + 1}
                      </span>
                      <button
                        type="button"
                        className="stop-seq-name"
                        onClick={() => onFocusStation?.(sid)}
                        style={{ background: 'none', border: 'none', color: 'inherit', padding: 0, textAlign: 'left', flex: 1, cursor: onFocusStation ? 'pointer' : 'default' }}
                      >
                        {st.name}
                        {st.isHub ? ' (Hub)' : ''}
                      </button>
                      <button type="button" className="seq-btn" disabled={idx === 0} onClick={() => onReorderStop(line.id, idx, idx - 1)} aria-label="Move stop up">
                        <IconUp size={13} />
                      </button>
                      <button type="button" className="seq-btn" disabled={idx === line.stopIds.length - 1} onClick={() => onReorderStop(line.id, idx, idx + 1)} aria-label="Move stop down">
                        <IconDown size={13} />
                      </button>
                      {!st.isHub && (
                        <button type="button" className="seq-btn" disabled={line.stopIds.length <= 2} onClick={() => onRemoveStop(line.id, sid)} aria-label={`Remove ${st.name}`}>
                          <IconClose size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </Stack>
          </Stack>
        )}
      </div>
    </Stack>
  );
}
