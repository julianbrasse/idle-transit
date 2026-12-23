import { useState } from 'react';
import {
  DISPATCHERS,
  FARE_CLASSES,
  LINE_COLOR_PALETTE,
  MAX_LINES_PER_MODE,
  MAX_LINE_DEPOT_LEVEL,
  MAX_VARIANT_RANK,
  MODE_META,
  MODE_ORDER,
  MODE_UNLOCK_COST,
  NEW_LINE_COST,
  getStarterUnlockedVariantIds,
  getVariantById,
  getVariantUpgradeCost,
  getVariantsForMode,
} from '../sim/catalog';
import {
  formatMoney,
  getLineUpgradeCost,
  getLineVehicleCap,
  getVariantEffectiveStats,
  getVehicleDeployCost,
} from '../sim/engine';
import type { CityState, CompanyState, FareClass, TransitMode } from '../sim/types';
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClose,
  IconDown,
  IconEditRoute,
  IconLines,
  IconLock,
  IconLoop,
  IconMinus,
  IconPlus,
  IconRename,
  IconResearch,
  IconUp,
  ModeIcon,
} from './Icons';

interface LinesModalProps {
  company: CompanyState;
  city: CityState;
  initialExpandedLineId?: string | null;
  onClose: () => void;
  onBuyVehicle: (lineId: string) => void;
  onSellVehicle: (lineId: string) => void;
  onUpgradeLine: (lineId: string, kind: 'speed' | 'capacity' | 'dwell' | 'depot') => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
  onUnlockVariant: (variantId: string) => void;
  onUpgradeVariant: (variantId: string) => void;
  onSetFareClass: (lineId: string, fc: FareClass) => void;
  onCreateLine: (mode: TransitMode) => void;
  onUnlockMode: (mode: TransitMode) => void;
  onPlaceOnLine: (lineId: string) => void;
  onEditRoute: (lineId: string) => void;
  onToggleLoop: (lineId: string) => void;
  onRenameLine: (lineId: string, name: string) => void;
  onSetLineColor: (lineId: string, hex: string) => void;
  onReorderStop: (lineId: string, fromIdx: number, toIdx: number) => void;
  onRemoveStop: (lineId: string, stationId: string) => void;
  onOpenResearch: () => void;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function LinesModal({
  company,
  city,
  initialExpandedLineId,
  onClose,
  onBuyVehicle,
  onSellVehicle,
  onUpgradeLine,
  onSelectVariant,
  onUnlockVariant,
  onUpgradeVariant,
  onSetFareClass,
  onCreateLine,
  onUnlockMode,
  onPlaceOnLine,
  onEditRoute,
  onToggleLoop,
  onRenameLine,
  onSetLineColor,
  onReorderStop,
  onRemoveStop,
  onOpenResearch,
}: LinesModalProps) {
  const lockedModes = MODE_ORDER.filter((m) => !city.unlockedModes.includes(m));
  const [filterMode, setFilterMode] = useState<'all' | TransitMode>('all');
  const [expandedId, setExpandedId] = useState<string | null>(
    initialExpandedLineId ?? (city.lines.length === 1 ? city.lines[0].id : null)
  );
  const [renamingLineId, setRenamingLineId] = useState<string | null>(null);
  const [draftLineName, setDraftLineName] = useState('');

  const unlockedVariantSet = new Set(company.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const visibleLines =
    filterMode === 'all' ? city.lines : city.lines.filter((l) => l.mode === filterMode);

  const saveRename = (lineId: string) => {
    const clean = draftLineName.trim();
    if (clean) onRenameLine(lineId, clean);
    setRenamingLineId(null);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="lines-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Lines, Vehicles and Modes"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconLines size={18} />
            Lines, Fleet &amp; Modes
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={onOpenResearch}
              title="Open Research Tree"
            >
              <IconResearch size={13} />
              R&amp;D ({company.blueprints} BP)
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Lines">
              <IconClose size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {/* Mode Filter Bar */}
          <div className="lines-filter-row" role="tablist" aria-label="Filter lines by mode">
            <button
              id="lines-filter-all"
              type="button"
              className={`line-toggle-chip ${filterMode === 'all' ? 'active' : ''}`}
              onClick={() => setFilterMode('all')}
            >
              All ({city.lines.length})
            </button>
            {city.unlockedModes.map((m) => {
              const count = city.lines.filter((l) => l.mode === m).length;
              const active = filterMode === m;
              return (
                <button
                  key={m}
                  id={`lines-filter-${m}`}
                  type="button"
                  className={`line-toggle-chip ${active ? 'active' : ''}`}
                  style={active ? { borderColor: MODE_META[m].color, background: `${MODE_META[m].color}22` } : undefined}
                  onClick={() => setFilterMode(m)}
                >
                  <ModeIcon mode={m} size={13} />
                  {MODE_META[m].shortLabel} ({count})
                </button>
              );
            })}
          </div>

          {visibleLines.length === 0 && (
            <div className="panel-block" style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
              No {filterMode === 'all' ? '' : MODE_META[filterMode].shortLabel} corridors open yet.
            </div>
          )}

          {visibleLines.map((line) => {
            const isExpanded = expandedId === line.id;
            const activeVar = getVariantById(line.variantId);
            const activeStats = getVariantEffectiveStats(activeVar, company);
            const vehicles = city.vehicles.filter((v) => v.lineId === line.id);
            const lineCap = getLineVehicleCap(line, company);
            const atCap = vehicles.length >= lineCap;
            const deployCost = getVehicleDeployCost(city, line, activeVar);
            const nonHubStops = line.stopIds.filter(
              (id) => !city.stations.find((s) => s.id === id)?.isHub
            ).length;
            const variants = getVariantsForMode(line.mode);
            const loadPct = Math.round(line.loadFactor * 100);
            const sellRefund = Math.round(activeVar.vehicleCost * 0.5);
            const canLoop = line.stopIds.length >= 3;

            return (
              <div
                key={line.id}
                id={`line-card-${line.code}`}
                className={`panel-block line-card ${isExpanded ? 'expanded' : 'collapsed'}`}
                style={{ borderLeftWidth: 4, borderLeftColor: line.color }}
              >
                {/* Compact Always-Visible Header */}
                <div className="line-card-header">
                  <button
                    id={`lines-toggle-${line.code}`}
                    type="button"
                    className="line-card-toggle"
                    onClick={() => setExpandedId(isExpanded ? null : line.id)}
                    aria-expanded={isExpanded}
                  >
                    <span className="route-code" style={{ background: line.color }}>
                      {line.code}
                    </span>
                    <div style={{ minWidth: 0, textAlign: 'left', flex: 1 }}>
                      <div style={{ fontWeight: 900, fontSize: 14, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <ModeIcon mode={line.mode} size={14} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {line.name}
                        </span>
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        <strong>{vehicles.length}/{lineCap}</strong> units · {nonHubStops}/{activeVar.maxStops} stops · {loadPct}% load · {activeVar.manufacturer}
                        {activeStats.rank > 0 ? ` Mk ${ROMAN[activeStats.rank]}` : ''}
                      </div>
                    </div>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                    <button
                      id={`lines-edit-route-${line.code}`}
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => onEditRoute(line.id)}
                      title="Edit this line directly on the map"
                    >
                      <IconEditRoute size={13} />
                      Map
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setExpandedId(isExpanded ? null : line.id)}
                      aria-label={isExpanded ? `Collapse ${line.code}` : `Expand ${line.code}`}
                    >
                      {isExpanded ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}
                    </button>
                  </div>
                </div>

                {/* Live Load Factor bar */}
                <div className="stage-meter" style={{ height: 6, margin: '2px 0' }}>
                  <div
                    className="stage-meter-fill"
                    style={{
                      width: `${Math.max(4, loadPct)}%`,
                      background:
                        loadPct >= 88
                          ? 'var(--signal-crimson)'
                          : loadPct >= 65
                            ? 'var(--signal-amber)'
                            : line.color,
                    }}
                  />
                </div>

                {/* Expanded Line Details */}
                {isExpanded && (
                  <div className="line-card-details">
                    {/* Quick Rename + Loop + Add Stop */}
                    <div className="panel-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                      {renamingLineId === line.id ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <input
                            type="text"
                            className="inline-rename-input"
                            value={draftLineName}
                            maxLength={30}
                            onChange={(e) => setDraftLineName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && saveRename(line.id)}
                            autoFocus
                          />
                          <button type="button" className="seq-btn" onClick={() => saveRename(line.id)} aria-label="Save line name">
                            <IconCheck size={13} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => {
                            setDraftLineName(line.name);
                            setRenamingLineId(line.id);
                          }}
                        >
                          <IconRename size={12} />
                          Rename
                        </button>
                      )}
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={line.isLoop ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                          disabled={!line.isLoop && !canLoop}
                          onClick={() => onToggleLoop(line.id)}
                        >
                          <IconLoop size={13} />
                          {line.isLoop ? 'Loop On' : 'Loop'}
                        </button>
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => onPlaceOnLine(line.id)}
                        >
                          <IconPlus size={14} />
                          Stop
                        </button>
                      </div>
                    </div>

                    {/* Line Color Picker */}
                    <div className="line-color-row" aria-label={`Line ${line.code} color`}>
                      {LINE_COLOR_PALETTE.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          className={`line-color-dot-btn ${line.color.toLowerCase() === hex.toLowerCase() ? 'selected' : ''}`}
                          onClick={() => onSetLineColor(line.id, hex)}
                          aria-label={`Set ${line.code} color ${hex}`}
                        >
                          <span style={{ background: hex }} />
                        </button>
                      ))}
                    </div>

                    {/* Direct Vehicle Deployment & Retirement */}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        id={`line-deploy-${line.code}`}
                        type="button"
                        className="btn-primary btn-sm"
                        style={{ flex: 1 }}
                        disabled={atCap || city.cash < deployCost}
                        onClick={() => onBuyVehicle(line.id)}
                      >
                        <IconPlus size={14} />
                        {atCap
                          ? `Cap Full (${vehicles.length}/${lineCap}) — Upgrade Depot`
                          : `Deploy ${activeVar.name} (${formatMoney(deployCost)})`}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        disabled={vehicles.length <= 1}
                        onClick={() => onSellVehicle(line.id)}
                        title={`Retire 1 unit (+${formatMoney(sellRefund)})`}
                      >
                        <IconMinus size={14} />
                        {formatMoney(sellRefund)}
                      </button>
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
                              <span className="stop-seq-name">
                                {st.name}
                                {st.isHub ? ' (Hub)' : st.isInternationalGateway ? ' (Gateway)' : ''}
                              </span>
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

                    {/* Per-Line Upgrades (now 4 including Depot!) */}
                    <div>
                      <div className="panel-row" style={{ marginBottom: 5 }}>
                        <span className="section-label">Line Upgrades</span>
                        {(() => {
                          const mgrRt = city.dispatchers.find((d) => d.assignedTargetId === line.id);
                          const mgrDef = mgrRt ? DISPATCHERS.find((d) => d.id === mgrRt.id) : null;
                          return mgrDef ? (
                            <span className="mono" style={{ fontSize: 11, color: 'var(--signal-emerald)', fontWeight: 800 }}>
                              Mgr: {mgrDef.name.split(' ')[0]}
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <div className="line-upgrade-grid quad">
                        {(
                          [
                            { key: 'speed', label: 'Signals', perk: '+12% Spd', max: 10 },
                            { key: 'capacity', label: 'Cabin', perk: '+15% Cap', max: 10 },
                            { key: 'dwell', label: 'Board', perk: '-10% Dwell', max: 10 },
                            { key: 'depot', label: 'Depot', perk: '+1 Cap', max: MAX_LINE_DEPOT_LEVEL },
                          ] as const
                        ).map((upg) => {
                          const lvl = line.upgrades?.[upg.key] ?? 0;
                          const maxed = lvl >= upg.max;
                          const cost = getLineUpgradeCost(line, upg.key);
                          const canAfford = !maxed && city.cash >= cost;
                          return (
                            <button
                              key={upg.key}
                              id={`line-upg-${line.code}-${upg.key}`}
                              type="button"
                              className={`line-upg-btn ${canAfford ? 'ready' : ''}`}
                              disabled={!canAfford}
                              onClick={() => onUpgradeLine(line.id, upg.key)}
                            >
                              <div className="line-upg-head">
                                <span>{upg.label}</span>
                                <span className="mono">L{lvl}</span>
                              </div>
                              <div className="line-upg-perk">{upg.perk}</div>
                              <div className="mono line-upg-cost">
                                {maxed ? 'MAX' : formatMoney(cost)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Fare Classes */}
                    <div>
                      <div className="section-label" style={{ marginBottom: 5 }}>
                        Fare Class · {FARE_CLASSES[line.fareClass].summary}
                      </div>
                      <div className="fare-class-row">
                        {(['economy', 'standard', 'executive'] as FareClass[]).map((fc) => (
                          <button
                            key={fc}
                            type="button"
                            className={`fare-btn ${line.fareClass === fc ? 'active' : ''}`}
                            onClick={() => onSetFareClass(line.id, fc)}
                          >
                            <div>{FARE_CLASSES[fc].label}</div>
                            <div style={{ fontSize: 10, opacity: 0.78, fontWeight: 700, marginTop: 1 }}>
                              {fc === 'economy'
                                ? '-18% · +28% vol'
                                : fc === 'executive'
                                  ? '+55% · -22% vol'
                                  : '1.0x balanced'}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Real-World Vehicle Models (Unlock + Mk I..VI Rank Upgrade!) */}
                    <div className="section-label" style={{ marginTop: 2 }}>
                      Fleet Model ({MODE_META[line.mode].shortLabel})
                    </div>
                    <div className="variant-list">
                      {variants.map((v) => {
                        const isUnlocked = v.starterUnlocked || unlockedVariantSet.has(v.id);
                        const selected = v.id === line.variantId;
                        const stopBlocked = nonHubStops > v.maxStops;
                        const stats = getVariantEffectiveStats(v, company);
                        const upgMaxed = stats.rank >= MAX_VARIANT_RANK;
                        const upgCost = getVariantUpgradeCost(v, stats.rank);
                        const canUnlock =
                          !isUnlocked &&
                          company.blueprints >= v.unlockBlueprints &&
                          city.cash >= v.unlockCash;

                        return (
                          <div
                            key={v.id}
                            className={`variant-card ${selected ? 'selected' : ''} ${!isUnlocked ? 'locked' : ''}`}
                          >
                            <div className="panel-row">
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                                  {!isUnlocked && <IconLock size={12} style={{ color: 'var(--signal-gold)' }} />}
                                  <span>{v.name}</span>
                                  {isUnlocked && (
                                    <span className="variant-rank-badge mono">
                                      Mk {ROMAN[stats.rank] ?? stats.rank + 1}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  {v.manufacturer} · {v.tagline}
                                </div>
                              </div>
                            </div>

                            <div className="stat-bars">
                              <div className="stat-cell">
                                <span className="stat-name">Cap</span>
                                <span className="stat-val">{stats.capacity}</span>
                              </div>
                              <div className="stat-cell">
                                <span className="stat-name">Spd</span>
                                <span className="stat-val">{stats.speedMult.toFixed(2)}x</span>
                              </div>
                              <div className="stat-cell">
                                <span className="stat-name">Stops</span>
                                <span className="stat-val">{v.maxStops}</span>
                              </div>
                              <div className="stat-cell">
                                <span className="stat-name">Rel.</span>
                                <span className="stat-val">{stats.reliability}%</span>
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                              {isUnlocked ? (
                                <>
                                  <button
                                    type="button"
                                    className={selected ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                                    style={{ flex: 1 }}
                                    disabled={selected || stopBlocked}
                                    onClick={() => onSelectVariant(line.id, v.id)}
                                  >
                                    {selected
                                      ? 'Equipped'
                                      : stopBlocked
                                        ? `Max ${v.maxStops} stops`
                                        : 'Equip'}
                                  </button>
                                  <button
                                    id={`variant-upg-${v.id}`}
                                    type="button"
                                    className={!upgMaxed && city.cash >= upgCost ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                                    disabled={upgMaxed || city.cash < upgCost}
                                    onClick={() => onUpgradeVariant(v.id)}
                                  >
                                    {upgMaxed ? 'MAX' : `Mk ${ROMAN[stats.rank + 1]} (${formatMoney(upgCost)})`}
                                  </button>
                                </>
                              ) : (
                                <button
                                  id={`variant-unlock-${v.id}`}
                                  type="button"
                                  className={canUnlock ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                                  style={{ width: '100%' }}
                                  disabled={!canUnlock}
                                  onClick={() => onUnlockVariant(v.id)}
                                >
                                  <IconLock size={12} />
                                  Unlock ({v.unlockBlueprints} BP + {formatMoney(v.unlockCash)})
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Expand with New Line for Unlocked Modes */}
          <div className="panel-block">
            <div className="section-label">Open Additional Corridor ({formatMoney(NEW_LINE_COST)})</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {city.unlockedModes.map((m) => {
                const count = city.lines.filter((l) => l.mode === m).length;
                return (
                  <button
                    key={m}
                    id={`create-line-${m}-btn`}
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled={count >= MAX_LINES_PER_MODE || city.cash < NEW_LINE_COST}
                    onClick={() => onCreateLine(m)}
                  >
                    <ModeIcon mode={m} size={14} />
                    + {MODE_META[m].shortLabel} Line ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unlock New Transit Modes (6 consolidated modes) */}
          {lockedModes.map((mode) => (
            <div key={mode} className="panel-block" style={{ borderColor: MODE_META[mode].color }}>
              <div className="panel-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ModeIcon mode={mode} size={22} />
                  <div>
                    <div style={{ fontWeight: 900 }}>Unlock {MODE_META[mode].label}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {MODE_META[mode].tagline}
                    </div>
                  </div>
                </div>
              </div>
              <button
                id={`unlock-mode-${mode}-btn`}
                type="button"
                className="btn-amber"
                style={{ width: '100%' }}
                disabled={city.cash < MODE_UNLOCK_COST[mode]}
                onClick={() => onUnlockMode(mode)}
              >
                Launch {MODE_META[mode].shortLabel} ({formatMoney(MODE_UNLOCK_COST[mode])})
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
