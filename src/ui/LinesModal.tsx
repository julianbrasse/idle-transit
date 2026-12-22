import { useState } from 'react';
import {
  DISPATCHERS,
  FARE_CLASSES,
  LINE_COLOR_PALETTE,
  MODE_META,
  MODE_ORDER,
  MODE_UNLOCK_COST,
  NEW_LINE_COST,
  getVariantById,
  getVariantsForMode,
} from '../sim/catalog';
import { formatMoney, getLineUpgradeCost } from '../sim/engine';
import type { CityState, FareClass, TransitMode } from '../sim/types';
import {
  IconCheck,
  IconClose,
  IconDown,
  IconEditRoute,
  IconLines,
  IconLoop,
  IconMinus,
  IconPlus,
  IconRename,
  IconUp,
  ModeIcon,
} from './Icons';

interface LinesModalProps {
  city: CityState;
  onClose: () => void;
  onBuyVehicle: (lineId: string) => void;
  onSellVehicle: (lineId: string) => void;
  onUpgradeLine: (lineId: string, kind: 'speed' | 'capacity' | 'dwell') => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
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
}

export function LinesModal({
  city,
  onClose,
  onBuyVehicle,
  onSellVehicle,
  onUpgradeLine,
  onSelectVariant,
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
}: LinesModalProps) {
  const lockedModes = MODE_ORDER.filter((m) => !city.unlockedModes.includes(m));
  const [renamingLineId, setRenamingLineId] = useState<string | null>(null);
  const [draftLineName, setDraftLineName] = useState('');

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
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Lines">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          {city.lines.map((line) => {
            const activeVar = getVariantById(line.variantId);
            const vehicles = city.vehicles.filter((v) => v.lineId === line.id);
            const nonHubStops = line.stopIds.filter(
              (id) => !city.stations.find((s) => s.id === id)?.isHub
            ).length;
            const variants = getVariantsForMode(line.mode);
            const loadPct = Math.round(line.loadFactor * 100);
            const sellRefund = Math.round(activeVar.vehicleCost * 0.5);
            const unitWord =
              vehicles.length === 1 ? MODE_META[line.mode].unitSingular : MODE_META[line.mode].unitPlural;
            const canLoop = line.stopIds.length >= 3;

            return (
              <div key={line.id} className="panel-block">
                <div className="panel-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                    <span className="route-code" style={{ background: line.color }}>
                      {line.code}
                    </span>
                    <div style={{ minWidth: 0 }}>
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
                        <div style={{ fontWeight: 900, fontSize: 14, display: 'flex', alignItems: 'center', gap: 5 }}>
                          <ModeIcon mode={line.mode} size={14} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {line.name}
                          </span>
                          <button
                            type="button"
                            className="inline-pencil-btn"
                            onClick={() => {
                              setDraftLineName(line.name);
                              setRenamingLineId(line.id);
                            }}
                            aria-label={`Rename ${line.code}`}
                          >
                            <IconRename size={11} />
                          </button>
                        </div>
                      )}
                      <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        <strong>{vehicles.length}</strong> {unitWord} · {nonHubStops}/{activeVar.maxStops} stops · {loadPct}% load
                        {line.isLoop ? ' · LOOP' : ''}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={line.isLoop ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                      disabled={!line.isLoop && !canLoop}
                      onClick={() => onToggleLoop(line.id)}
                      title={canLoop ? 'Toggle Circle Loop' : 'Need 3+ stops'}
                    >
                      <IconLoop size={13} />
                      {line.isLoop ? 'Loop On' : 'Loop'}
                    </button>
                    <button
                      id={`lines-edit-route-${line.code}`}
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => onEditRoute(line.id)}
                    >
                      <IconEditRoute size={13} />
                      Edit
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

                {/* Live Load Factor bar */}
                <div className="stage-meter" style={{ height: 8, margin: '2px 0' }}>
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

                {/* Direct Vehicle Deployment & Retirement */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    disabled={city.cash < activeVar.vehicleCost}
                    onClick={() => onBuyVehicle(line.id)}
                  >
                    <IconPlus size={14} />
                    Deploy {activeVar.name} ({formatMoney(activeVar.vehicleCost)})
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

                {/* Stop Sequence (Reorder & Remove) */}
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
                            {st.isHub ? ' (Hub)' : ''}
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

                {/* Per-Line Upgrades */}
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
                  <div className="line-upgrade-grid">
                    {(
                      [
                        { key: 'speed', label: 'Signals', perk: '+12% Spd' },
                        { key: 'capacity', label: 'Cabin', perk: '+15% Cap' },
                        { key: 'dwell', label: 'Boarding', perk: '-10% Dwell' },
                      ] as const
                    ).map((upg) => {
                      const lvl = line.upgrades?.[upg.key] ?? 0;
                      const maxed = lvl >= 10;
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

                {/* Vehicle Variants */}
                <div className="section-label" style={{ marginTop: 2 }}>
                  Vehicle Variant
                </div>
                <div className="variant-list">
                  {variants.map((v) => {
                    const selected = v.id === line.variantId;
                    const stopBlocked = nonHubStops > v.maxStops;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={!selected && stopBlocked}
                        className={`variant-card ${selected ? 'selected' : ''}`}
                        onClick={() => onSelectVariant(line.id, v.id)}
                      >
                        <div className="panel-row">
                          <span style={{ fontWeight: 800, fontSize: 13 }}>{v.name}</span>
                          <span
                            className="mono"
                            style={{
                              fontSize: 12,
                              color: selected
                                ? 'var(--signal-cyan)'
                                : stopBlocked
                                  ? 'var(--signal-coral)'
                                  : 'var(--text-muted)',
                            }}
                          >
                            {selected ? 'ACTIVE' : stopBlocked ? `MAX ${v.maxStops}` : 'EQUIP'}
                          </span>
                        </div>
                        <div className="stat-bars">
                          <div className="stat-cell">
                            <span className="stat-name">Cap</span>
                            <span className="stat-val">{v.capacity}</span>
                          </div>
                          <div className="stat-cell">
                            <span className="stat-name">Spd</span>
                            <span className="stat-val">{v.speedMult.toFixed(2)}x</span>
                          </div>
                          <div className="stat-cell">
                            <span className="stat-name">Stops</span>
                            <span className="stat-val">{v.maxStops}</span>
                          </div>
                          <div className="stat-cell">
                            <span className="stat-name">Rel.</span>
                            <span className="stat-val">{v.reliability}%</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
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
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled={count >= 3 || city.cash < NEW_LINE_COST}
                    onClick={() => onCreateLine(m)}
                  >
                    <ModeIcon mode={m} size={14} />
                    + {MODE_META[m].shortLabel} Line ({count}/3)
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unlock New Transit Modes */}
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
