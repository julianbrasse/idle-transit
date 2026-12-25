import { useState } from 'react';
import {
  DAY_PERIODS,
  DISPATCHERS,
  LANE_TIER_META,
  MAX_LINE_CAPACITY_LEVEL,
  MAX_LINE_DEPOT_LEVEL,
  MODE_META,
  MODE_ORDER,
  SCHEDULE_FREQUENCIES,
  SCHEDULE_PRESETS,
  SCHEDULE_PRESET_ORDER,
  createDefaultScheduleMatrix,
  getVariantById,
  getVariantsForMode,
} from '../sim/catalog';
import {
  formatMoney,
  getCityDepotCapacity,
  getDayPeriodForHour,
  getLineEffectiveCapacity,
  getLineModeChangeCost,
  getLineTicketFare,
  getLineTrafficSpeedMult,
  getLineUpgradeCost,
  getLineVehicleCap,
  getMaxLineLaneLevel,
  getVariantEffectiveStats,
  getVariantSwitchCost,
  getVehicleDeployCost,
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
import { VehicleModelCard } from './VehicleModelCard';
import { Badge, Button, ColorSwatchPicker, StatBar, UpgradeRow } from './kit';

export interface LineDetailsPanelProps {
  company: CompanyState;
  city: CityState;
  line: TransitLineState;
  /** When true (e.g. desktop sidebar below NetworkEditorTray), omits duplicate code/color/loop controls. */
  hideIdentityControls?: boolean;
  onBuyVehicle: (lineId: string) => void;
  onSellVehicle: (lineId: string) => void;
  onUpgradeLine: (lineId: string, kind: 'capacity' | 'lanes' | 'depot') => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
  onUnlockVariant: (variantId: string) => void;
  onUpgradeVariant: (variantId: string) => void;
  onPlaceOnLine?: (lineId: string) => void;
  onToggleLoop: (lineId: string) => void;
  onSetLineCode: (lineId: string, code: string) => void;
  onSetLineColor: (lineId: string, hex: string) => void;
  onReorderStop: (lineId: string, fromIdx: number, toIdx: number) => void;
  onRemoveStop: (lineId: string, stationId: string) => void;
  onChangeLineMode?: (lineId: string, mode: TransitMode) => void;
  onSetLineSchedulePreset?: (lineId: string, presetId: SchedulePresetId) => void;
  onSetLinePeriodFrequency?: (lineId: string, period: DayPeriod, freq: ScheduleFrequency) => void;
  onFocusStation?: (stationId: string) => void;
  onOpenFares?: () => void;
}

export function LineDetailsPanel({
  company,
  city,
  line,
  hideIdentityControls = false,
  onBuyVehicle,
  onSellVehicle,
  onUpgradeLine,
  onSelectVariant,
  onUnlockVariant,
  onUpgradeVariant,
  onPlaceOnLine,
  onToggleLoop,
  onSetLineCode,
  onSetLineColor,
  onReorderStop,
  onRemoveStop,
  onChangeLineMode,
  onSetLineSchedulePreset,
  onSetLinePeriodFrequency,
  onFocusStation,
  onOpenFares,
}: LineDetailsPanelProps) {
  const [editingCode, setEditingCode] = useState(false);
  const [draftCode, setDraftCode] = useState('');

  const activeVar = getVariantById(line.variantId);
  const activeStats = getVariantEffectiveStats(activeVar, company);
  const vehicles = city.vehicles.filter((v) => v.lineId === line.id);
  const lineCap = getLineVehicleCap(line, company, city);
  const cityBayCap = getCityDepotCapacity(city, company);
  const lineCapFull = vehicles.length >= lineCap;
  const cityBaysFull = city.vehicles.length >= cityBayCap;
  const atCap = lineCapFull || cityBaysFull;
  const deployCost = getVehicleDeployCost(city, line, activeVar);
  const nonHubStops = line.stopIds.filter(
    (id) => !city.stations.find((s) => s.id === id)?.isHub
  ).length;
  const variants = getVariantsForMode(line.mode);
  const loadPct = Math.round(line.loadFactor * 100);
  const sellRefund = Math.round(activeVar.vehicleCost * 0.5);
  const canLoop = line.stopIds.length >= 3;
  const trafficMult = getLineTrafficSpeedMult(city, line);
  const trafficPenaltyPct = Math.round((1 - trafficMult) * 100);
  const isSurface = MODE_META[line.mode].isSurfaceRoad;
  const maxLaneLv = getMaxLineLaneLevel(company, line.mode);
  const ticketFare = getLineTicketFare(city, company, line);
  const effectiveCap = getLineEffectiveCapacity(line, activeVar.capacity, company);
  const scheduleMatrix = line.scheduleMatrix ?? createDefaultScheduleMatrix();
  const activePreset = line.schedulePreset ?? 'balanced';
  const currentPeriod = getDayPeriodForHour(city.clockHour ?? 7.5);

  const saveCode = () => {
    const clean = draftCode.trim();
    if (clean) onSetLineCode(line.id, clean);
    setEditingCode(false);
  };

  return (
    <div className="line-card-details" data-line-details={line.code}>
      {hideIdentityControls && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="panel-row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <ModeIcon mode={line.mode} size={14} />
              <strong style={{ fontSize: 13 }}>{MODE_META[line.mode].shortLabel}</strong>
              <Badge tone="cyan">${ticketFare.toFixed(2)}</Badge>
              {isSurface && trafficPenaltyPct > 0 && (
                <Badge tone="coral">-{trafficPenaltyPct}%</Badge>
              )}
              {!isSurface && <Badge tone="emerald">Grade-sep</Badge>}
            </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                {vehicles.length}/{lineCap} · {effectiveCap}/unit · {loadPct}% load
              </span>
              {onOpenFares && (
                <Button variant="surface" size="sm" onClick={onOpenFares}>
                  Fares
                </Button>
              )}
            </div>
          </div>
          <StatBar
            pct={Math.max(4, loadPct)}
            height={5}
            color={
              loadPct >= 88
                ? 'var(--signal-crimson)'
                : loadPct >= 65
                  ? 'var(--signal-amber)'
                  : line.color
            }
          />
        </div>
      )}

      {!hideIdentityControls && (
        <>
          {/* Code Edit + Loop + Add Stop */}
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
                <button
                  type="button"
                  className="seq-btn"
                  onClick={saveCode}
                  aria-label="Save line code"
                >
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
                <Button
                  variant="surface"
                  size="sm"
                  icon={<IconPlus size={14} />}
                  onClick={() => onPlaceOnLine(line.id)}
                >
                  Stop
                </Button>
              )}
            </div>
          </div>

          {/* Unified 12-Color Palette */}
          <ColorSwatchPicker
            compact
            value={line.color}
            onChange={(hex) => onSetLineColor(line.id, hex)}
            idPrefix={`line-color-${line.code}`}
          />
        </>
      )}

      {/* Line Mode Switcher */}
      {onChangeLineMode && (company.unlockedTechModes ?? ['bus']).length > 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="section-label">Transit Mode</span>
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
                  style={
                    active
                      ? { borderColor: MODE_META[m].color, background: `${MODE_META[m].color}22` }
                      : undefined
                  }
                  disabled={active}
                  onClick={() => onChangeLineMode(line.id, m)}
                  title={
                    active
                      ? `Current mode: ${MODE_META[m].label}`
                      : `Convert ${line.code} to ${MODE_META[m].label} (${cost === 0 ? 'Free' : formatMoney(cost)})`
                  }
                >
                  <ModeIcon mode={m} size={13} />
                  <span>{MODE_META[m].shortLabel}</span>
                  {!active && (
                    <span className="mono" style={{ fontSize: 11, color: 'var(--signal-gold)' }}>
                      {cost === 0 ? 'Free' : formatMoney(cost)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Time-of-Day Service Schedule Matrix (5 presets + 4 periods) */}
      {(onSetLineSchedulePreset || onSetLinePeriodFrequency) && (
        <div className="sched-matrix">
          <div className="panel-row" style={{ marginBottom: 4 }}>
            <span className="section-label">Time-of-Day Schedule</span>
            <Badge tone="cyan">
              Now: {DAY_PERIODS.find((p) => p.id === currentPeriod)?.label ?? 'Midday'} ·{' '}
              {(scheduleMatrix[currentPeriod] ?? 1).toFixed(1)}×
            </Badge>
          </div>
          {onSetLineSchedulePreset && (
            <div className="lines-filter-row" aria-label={`Schedule presets for ${line.code}`}>
              {SCHEDULE_PRESET_ORDER.map((pid) => {
                const preset = SCHEDULE_PRESETS[pid];
                const active = activePreset === pid;
                return (
                  <button
                    key={pid}
                    id={`line-sched-preset-${line.code}-${pid}`}
                    type="button"
                    className={`line-toggle-chip ${active ? 'active' : ''}`}
                    style={
                      active
                        ? { borderColor: 'var(--signal-cyan)', background: 'rgba(34, 211, 238, 0.14)' }
                        : undefined
                    }
                    title={preset.tagline}
                    onClick={() => onSetLineSchedulePreset(line.id, pid)}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          )}
          {onSetLinePeriodFrequency && (
            <div className="sched-periods">
              {DAY_PERIODS.map((pd) => {
                const curFreq = scheduleMatrix[pd.id] ?? 1.0;
                const isNow = pd.id === currentPeriod;
                return (
                  <div key={pd.id} className={`sched-period-row ${isNow ? 'is-now' : ''}`}>
                    <span className="sched-period-lbl">
                      {pd.label} <em className="mono">{pd.hours}</em>
                    </span>
                    <div className="sched-freq-btns">
                      {SCHEDULE_FREQUENCIES.map((opt) => (
                        <button
                          key={opt.value}
                          id={`line-sched-${line.code}-${pd.id}-${opt.value}`}
                          type="button"
                          className={`sched-freq-btn mono ${curFreq === opt.value ? 'is-active' : ''}`}
                          onClick={() => onSetLinePeriodFrequency(line.id, pd.id, opt.value)}
                          title={`${opt.label}: ${Math.round(opt.speedMult * 100)}% speed`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Vehicle Deploy / Retire (Flat per-unit cost!) */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button
          id={`line-deploy-${line.code}`}
          variant="primary"
          size="sm"
          icon={<IconPlus size={14} />}
          disabled={atCap || city.cash < deployCost}
          onClick={() => onBuyVehicle(line.id)}
          style={{ flex: 1 }}
        >
          {cityBaysFull
            ? `Depot Bays Full (${city.vehicles.length}/${cityBayCap})`
            : lineCapFull
              ? `Line Cap Full (${vehicles.length}/${lineCap})`
              : `Deploy ${activeVar.name} (${effectiveCap} cap · ${formatMoney(deployCost)})`}
        </Button>
        <Button
          variant="surface"
          size="sm"
          icon={<IconMinus size={14} />}
          disabled={vehicles.length <= 1}
          onClick={() => onSellVehicle(line.id)}
          title={`Retire 1 unit (+${formatMoney(sellRefund)})`}
        >
          {formatMoney(sellRefund)}
        </Button>
      </div>

      {/* 3 Consistent Line Upgrade Rows */}
      <div>
        <div className="panel-row" style={{ marginBottom: 6 }}>
          <span className="section-label">Line Upgrades</span>
          {(() => {
            const mgrRt = city.dispatchers.find((d) => d.hired && d.assignedTargetId === line.id);
            const mgrDef = mgrRt ? DISPATCHERS.find((d) => d.id === mgrRt.id) : null;
            return mgrDef ? (
              <Badge tone="emerald">
                Staff: {mgrDef.name.split(' ')[0]} L{mgrRt!.level}
              </Badge>
            ) : null;
          })()}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(() => {
            const capLvl = line.upgrades?.capacity ?? 0;
            const curCap = getLineEffectiveCapacity(line, activeVar.capacity, company);
            const nextCap = Math.round(
              activeVar.capacity * (1 + activeStats.rank * 0.15) * (1 + (capLvl + 1) * 0.2)
            );
            const capMaxed = capLvl >= MAX_LINE_CAPACITY_LEVEL;
            const capCost = getLineUpgradeCost(line, 'capacity');

            const laneLvl = Math.max(line.upgrades?.lanes ?? 0, city.sharedLaneLevel ?? 0);
            const curLane = LANE_TIER_META[Math.min(laneLvl, LANE_TIER_META.length - 1)];
            const nextLane = LANE_TIER_META[Math.min(laneLvl + 1, LANE_TIER_META.length - 1)];
            const laneMaxed = !isSurface || laneLvl >= 3;
            const laneLocked = isSurface && laneLvl >= 2 && maxLaneLv < 3;
            const laneCost = getLineUpgradeCost(line, 'lanes');

            const depotLvl = line.upgrades?.depot ?? 0;
            const depotMaxed = depotLvl >= MAX_LINE_DEPOT_LEVEL;
            const depotCost = getLineUpgradeCost(line, 'depot');

            return (
              <>
                <UpgradeRow
                  id={`line-upg-${line.code}-capacity`}
                  title="Unit Capacity"
                  level={capLvl}
                  maxLevel={MAX_LINE_CAPACITY_LEVEL}
                  deltaText={capMaxed ? `${curCap} riders/unit` : `${curCap} → ${nextCap} riders/unit`}
                  costText={formatMoney(capCost)}
                  canAfford={city.cash >= capCost}
                  maxed={capMaxed}
                  accentColor={line.color}
                  onUpgrade={() => onUpgradeLine(line.id, 'capacity')}
                />
                {isSurface && (
                  <UpgradeRow
                    id={`line-upg-${line.code}-lanes`}
                    title="Shared Priority Lanes"
                    level={laneLvl}
                    maxLevel={3}
                    levelLabel={curLane.shortName}
                    deltaText={
                      laneMaxed
                        ? `${curLane.name} (-100% traffic)`
                        : `${curLane.shortName} (-${Math.round(curLane.delayReduction * 100)}%) → ${nextLane.shortName} (-${Math.round(nextLane.delayReduction * 100)}%)`
                    }
                    subtitle={
                      laneLocked
                        ? 'Research Dedicated Transitways for Tier 3'
                        : `Shared across all Bus & Tram lines · ${nextLane.description}`
                    }
                    costText={formatMoney(laneCost)}
                    canAfford={city.cash >= laneCost}
                    maxed={laneMaxed}
                    lockedText={laneLocked ? 'R&D Gate' : undefined}
                    accentColor="var(--signal-amber)"
                    onUpgrade={() => onUpgradeLine(line.id, 'lanes')}
                  />
                )}
                <UpgradeRow
                  id={`line-upg-${line.code}-depot`}
                  title="Depot Fleet Cap"
                  level={depotLvl}
                  maxLevel={MAX_LINE_DEPOT_LEVEL}
                  deltaText={
                    depotMaxed ? `${lineCap} max units` : `${lineCap} → ${lineCap + 1} max units`
                  }
                  costText={formatMoney(depotCost)}
                  canAfford={city.cash >= depotCost}
                  maxed={depotMaxed}
                  accentColor="var(--signal-emerald)"
                  onUpgrade={() => onUpgradeLine(line.id, 'depot')}
                />
              </>
            );
          })()}
        </div>
      </div>

      {/* Stop Sequence */}
      <div>
        <div className="section-label" style={{ marginBottom: 5 }}>
          Stop Sequence ({line.stopIds.length})
        </div>
        <div className="stop-seq-list">
          {line.stopIds.map((stId, idx) => {
            const st = city.stations.find((s) => s.id === stId);
            if (!st) return null;
            return (
              <div key={`${line.id}-${stId}`} className="stop-seq-row">
                <span className="stop-seq-index" style={{ borderColor: line.color }}>
                  {idx + 1}
                </span>
                {onFocusStation ? (
                  <button
                    type="button"
                    className="stop-seq-name stop-seq-name-btn"
                    onClick={() => onFocusStation(stId)}
                    title="Pan camera to station"
                  >
                    {st.name}
                    {st.isHub ? ' (Hub)' : st.isInternationalGateway ? ' (Gateway)' : ''}
                  </button>
                ) : (
                  <span className="stop-seq-name">
                    {st.name}
                    {st.isHub ? ' (Hub)' : st.isInternationalGateway ? ' (Gateway)' : ''}
                  </span>
                )}
                <div className="stop-seq-controls">
                  <button
                    type="button"
                    className="seq-btn"
                    disabled={idx === 0}
                    onClick={() => onReorderStop(line.id, idx, idx - 1)}
                    aria-label={`Move ${st.name} up`}
                  >
                    <IconUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="seq-btn"
                    disabled={idx === line.stopIds.length - 1}
                    onClick={() => onReorderStop(line.id, idx, idx + 1)}
                    aria-label={`Move ${st.name} down`}
                  >
                    <IconDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="seq-btn danger"
                    disabled={line.stopIds.length <= 2}
                    onClick={() => onRemoveStop(line.id, stId)}
                    aria-label={`Remove ${st.name} from ${line.code}`}
                  >
                    <IconClose size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Real-World Vehicle Models (Unified VehicleModelCard) */}
      <div className="section-label" style={{ marginTop: 2 }}>
        Fleet Model ({MODE_META[line.mode].shortLabel})
      </div>
      <div className="variant-list">
        {variants.map((v) => {
          const selected = v.id === line.variantId;
          const stopBlocked = nonHubStops > v.maxStops;
          const switchCost = !selected ? getVariantSwitchCost(city, line, v.id) : 0;
          return (
            <VehicleModelCard
              key={v.id}
              variant={v}
              company={company}
              cityCash={city.cash}
              isEquipped={selected}
              switchCost={switchCost}
              canEquipReason={stopBlocked ? `Max ${v.maxStops} stops` : null}
              onUnlock={onUnlockVariant}
              onEquip={(id) => onSelectVariant(line.id, id)}
              onUpgrade={onUpgradeVariant}
              compact={hideIdentityControls}
            />
          );
        })}
      </div>
    </div>
  );
}
