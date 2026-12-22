import { useState } from 'react';
import { CRISIS_GRACE_SEC, getVariantById } from '../sim/catalog';
import { formatMoney, formatRate } from '../sim/engine';
import type { CityState, StationState } from '../sim/types';
import { IconClose, IconMove, IconPlus, IconTrash, IconWarning } from './Icons';

interface StationInspectorProps {
  city: CityState;
  station: StationState;
  onClose: () => void;
  onBoostPlatform: (stationId: string) => void;
  onEmergencyRelief: (stationId: string) => void;
  onMoveStation: (stationId: string) => void;
  onDeleteStation: (stationId: string) => void;
  onReassignLine: (stationId: string, newLineId: string) => void;
  onDeployVehicleOnLine: (lineId: string, stationId: string) => void;
}

export function StationInspector({
  city,
  station,
  onClose,
  onBoostPlatform,
  onEmergencyRelief,
  onMoveStation,
  onDeleteStation,
  onReassignLine,
  onDeployVehicleOnLine,
}: StationInspectorProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fillPct = station.isHub
    ? Math.min(100, Math.round((city.hubQueue / Math.max(1, city.hubCapacity)) * 100))
    : Math.min(100, Math.round((station.queue / Math.max(1, station.capacity)) * 100));
  const boostCost = Math.round(145 * Math.pow(1.65, station.localBoostLevel));
  const line = city.lines.find((l) => l.id === station.lineId) ?? city.lines[0];
  const lineUnitCost = line ? getVariantById(line.variantId).vehicleCost : 250;
  const lineUnitsCount = line ? city.vehicles.filter((v) => v.lineId === line.id).length : 0;
  const compatibleLines = line
    ? city.lines.filter((l) => l.mode === line.mode && l.id !== line.id)
    : [];
  const refund = Math.round(Math.max(80, station.buildCostPaid * 0.5));

  return (
    <div className="inspector-card" id="station-inspector" role="dialog" aria-label={station.name}>
      <div className="inspector-head">
        <div>
          <div className="inspector-title">{station.name}</div>
          <div className="inspector-sub">
            {station.isHub
              ? 'Central Interchange Hub'
              : `${station.districtName} · Line ${line?.code ?? '-'}`}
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
        {line && (
          <span>
            Line {line.code}: <strong>{lineUnitsCount} units</strong>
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

      <div className="inspector-actions">
        {line && (
          <button
            id="inspector-deploy-unit-btn"
            type="button"
            className="btn-primary btn-sm"
            disabled={city.cash < lineUnitCost}
            onClick={() => onDeployVehicleOnLine(line.id, station.id)}
          >
            <IconPlus size={14} />
            Unit ({formatMoney(lineUnitCost)})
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

            {compatibleLines.map((cl) => (
              <button
                key={cl.id}
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => onReassignLine(station.id, cl.id)}
              >
                Move to {cl.code}
              </button>
            ))}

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
