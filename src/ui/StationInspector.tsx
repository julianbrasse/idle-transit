import { useState } from 'react';
import { CRISIS_GRACE_SEC, getVariantById } from '../sim/catalog';
import {
  formatMoney,
  formatRate,
  getLinesServingStation,
  getStationInterchangeMult,
} from '../sim/engine';
import type { CityState, StationState } from '../sim/types';
import {
  IconCheck,
  IconClose,
  IconEditRoute,
  IconMove,
  IconPlus,
  IconRename,
  IconTrash,
  IconWarning,
} from './Icons';

interface StationInspectorProps {
  city: CityState;
  station: StationState;
  onClose: () => void;
  onBoostPlatform: (stationId: string) => void;
  onEmergencyRelief: (stationId: string) => void;
  onMoveStation: (stationId: string) => void;
  onDeleteStation: (stationId: string) => void;
  onRenameStation: (stationId: string, name: string) => void;
  onToggleLineMembership: (lineId: string, stationId: string, add: boolean) => void;
  onEditLine: (lineId: string) => void;
  onDeployVehicleOnLine: (lineId: string, stationId: string) => void;
  onConnectNearest: (stationId: string) => void;
}

export function StationInspector({
  city,
  station,
  onClose,
  onBoostPlatform,
  onEmergencyRelief,
  onMoveStation,
  onDeleteStation,
  onRenameStation,
  onToggleLineMembership,
  onEditLine,
  onDeployVehicleOnLine,
  onConnectNearest,
}: StationInspectorProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(station.name);

  const fillPct = station.isHub
    ? Math.min(100, Math.round((city.hubQueue / Math.max(1, city.hubCapacity)) * 100))
    : Math.min(100, Math.round((station.queue / Math.max(1, station.capacity)) * 100));
  const boostCost = Math.round(145 * Math.pow(1.65, station.localBoostLevel));
  const servingLines = getLinesServingStation(city, station.id);
  const icMult = getStationInterchangeMult(city, station.id);
  const primaryLine = servingLines[0] ?? city.lines.find((l) => l.id === station.lineId) ?? city.lines[0];
  const lineUnitCost = primaryLine ? getVariantById(primaryLine.variantId).vehicleCost : 250;
  const lineUnitsCount = primaryLine
    ? city.vehicles.filter((v) => v.lineId === primaryLine.id).length
    : 0;
  const lineUpg = primaryLine?.upgrades;
  const lineUpgTotal = lineUpg ? lineUpg.speed + lineUpg.capacity + lineUpg.dwell : 0;
  const refund = Math.round(Math.max(80, station.buildCostPaid * 0.5));
  const servingLabel =
    servingLines.length > 0 ? servingLines.map((l) => l.code).join(', ') : primaryLine?.code ?? '-';

  const handleSaveName = () => {
    const clean = draftName.trim();
    if (clean) onRenameStation(station.id, clean);
    setEditingName(false);
  };

  return (
    <div className="inspector-card" id="station-inspector" role="dialog" aria-label={station.name}>
      <div className="inspector-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          {editingName ? (
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <input
                id="station-rename-input"
                type="text"
                className="inline-rename-input"
                value={draftName}
                maxLength={28}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                autoFocus
              />
              <button id="station-rename-save" type="button" className="seq-btn" onClick={handleSaveName} aria-label="Save station name">
                <IconCheck size={14} />
              </button>
            </div>
          ) : (
            <div className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {station.name}
              </span>
              <button
                id="station-rename-btn"
                type="button"
                className="inline-pencil-btn"
                onClick={() => {
                  setDraftName(station.name);
                  setEditingName(true);
                }}
                aria-label="Rename station"
              >
                <IconRename size={12} />
              </button>
            </div>
          )}
          <div className="inspector-sub">
            {station.isHub
              ? `Central Interchange Hub · Lines ${servingLabel}`
              : `${station.districtName} · ${servingLines.length > 1 ? 'Interchange ' : 'Line '}${servingLabel}`}
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close inspector">
          <IconClose size={15} />
        </button>
      </div>

      <div className="inspector-metrics">
        <span>
          Load:{' '}
          <strong
            style={{
              color:
                fillPct >= 95
                  ? 'var(--signal-crimson)'
                  : fillPct >= 75
                    ? 'var(--signal-amber)'
                    : 'var(--signal-cyan)',
            }}
          >
            {station.isHub
              ? `${Math.round(city.hubQueue)}/${city.hubCapacity}`
              : `${Math.round(station.queue)}/${station.capacity}`}{' '}
            ({fillPct}%)
          </strong>
        </span>
        {!station.isHub && (
          <span>
            Demand: <strong>{station.effectiveDemandPerMin}/m</strong>
          </span>
        )}
        {icMult > 1.0 && (
          <span style={{ color: 'var(--signal-emerald)', fontWeight: 800 }}>
            Interchange +{Math.round((icMult - 1) * 100)}%
          </span>
        )}
        {primaryLine && (
          <span>
            {primaryLine.code}: <strong>{lineUnitsCount} units</strong>
            {lineUpgTotal > 0 ? ` · +${lineUpgTotal} upg` : ''}
          </span>
        )}
        {station.alertLevel === 'critical' && (
          <span style={{ color: 'var(--signal-coral)' }}>
            Crisis in {Math.max(0, Math.ceil(CRISIS_GRACE_SEC - station.crisisTimer))}s
          </span>
        )}
        {station.crisisActive && (
          <span style={{ color: 'var(--signal-crimson)', fontWeight: 800 }}>
            Fine {formatRate(-station.finePerSec)}
          </span>
        )}
      </div>

      {!station.isHub && servingLines.length === 0 && (
        <div className="orphan-warning-box" id="orphan-station-warning">
          <span>Unserved station — earning reduced demand until linked.</span>
          <button
            id="connect-nearest-line-btn"
            type="button"
            className="btn-amber btn-sm"
            style={{ padding: '4px 9px', fontSize: 11, flexShrink: 0 }}
            onClick={() => onConnectNearest(station.id)}
          >
            Connect Nearest
          </button>
        </div>
      )}

      {/* Multi-line membership toggles: add or remove this station from ANY line */}
      <div className="inspector-lines-row" aria-label="Lines serving this station">
        <span className="section-label" style={{ fontSize: 11, marginRight: 2 }}>
          Lines
        </span>
        {city.lines.map((ln) => {
          const isMember = ln.stopIds.includes(station.id);
          const canRemove = !isMember || ln.stopIds.length > 2;
          return (
            <button
              key={ln.id}
              id={`station-line-toggle-${ln.code}`}
              type="button"
              className={`line-toggle-chip ${isMember ? 'active' : ''}`}
              style={
                isMember
                  ? { borderColor: ln.color, background: `${ln.color}26`, color: 'var(--text-primary)' }
                  : undefined
              }
              disabled={isMember && !canRemove}
              onClick={() => onToggleLineMembership(ln.id, station.id, !isMember)}
              title={
                isMember
                  ? canRemove
                    ? `Remove ${station.name} from ${ln.code}`
                    : `${ln.code} needs at least 2 stops`
                  : `Add ${station.name} to ${ln.code}`
              }
            >
              <span className="line-toggle-dot" style={{ background: ln.color }} />
              {isMember ? <IconCheck size={12} strokeWidth={2.6} /> : <IconPlus size={12} strokeWidth={2.6} />}
              {ln.code}
            </button>
          );
        })}
      </div>

      <div className="inspector-actions">
        {primaryLine && (
          <button
            id="inspector-deploy-unit-btn"
            type="button"
            className="btn-primary btn-sm"
            disabled={city.cash < lineUnitCost}
            onClick={() => onDeployVehicleOnLine(primaryLine.id, station.id)}
          >
            <IconPlus size={14} />
            Unit ({formatMoney(lineUnitCost)})
          </button>
        )}

        {primaryLine && (
          <button
            id="inspector-edit-route-btn"
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => onEditLine(primaryLine.id)}
          >
            <IconEditRoute size={13} />
            Edit {primaryLine.code}
          </button>
        )}

        {!station.isHub && (
          <>
            <button
              id="inspector-expand-btn"
              type="button"
              className="btn-secondary btn-sm"
              disabled={city.cash < boostCost}
              onClick={() => onBoostPlatform(station.id)}
            >
              +{12} Cap ({formatMoney(boostCost)})
            </button>

            <button
              id="inspector-move-btn"
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onMoveStation(station.id)}
            >
              <IconMove size={13} />
              Move
            </button>

            {!confirmDelete ? (
              <button
                id="inspector-delete-btn"
                type="button"
                className="btn-secondary btn-sm"
                style={{ color: 'var(--signal-coral)' }}
                onClick={() => setConfirmDelete(true)}
              >
                <IconTrash size={13} />
                Delete
              </button>
            ) : (
              <button
                id="inspector-confirm-delete-btn"
                type="button"
                className="btn-danger btn-sm"
                onClick={() => onDeleteStation(station.id)}
              >
                Confirm (+{formatMoney(refund)})
              </button>
            )}

            {(station.crisisActive || station.alertLevel === 'critical' || fillPct >= 75) && (
              <button
                type="button"
                className="btn-danger btn-sm"
                onClick={() => onEmergencyRelief(station.id)}
              >
                <IconWarning size={13} />
                Free Relief
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
