import { CRISIS_GRACE_SEC } from '../sim/catalog';
import { formatMoney, formatRate } from '../sim/engine';
import type { CityState, StationState } from '../sim/types';
import { IconClose, IconWarning } from './Icons';

interface StationInspectorProps {
  city: CityState;
  station: StationState;
  onClose: () => void;
  onBoostPlatform: (stationId: string) => void;
  onEmergencyRelief: (stationId: string) => void;
}

export function StationInspector({
  city,
  station,
  onClose,
  onBoostPlatform,
  onEmergencyRelief,
}: StationInspectorProps) {
  const fillPct = station.isHub
    ? Math.min(100, Math.round((city.hubQueue / Math.max(1, city.hubCapacity)) * 100))
    : Math.min(100, Math.round((station.queue / Math.max(1, station.capacity)) * 100));
  const boostCost = Math.round(145 * Math.pow(1.65, station.localBoostLevel));

  return (
    <div className="inspector-card" role="dialog" aria-label={station.name}>
      <div className="inspector-head">
        <div>
          <div className="inspector-title">{station.name}</div>
          <div className="inspector-sub">
            {station.isHub ? 'Central Interchange Hub' : station.districtName}
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close inspector">
          <IconClose size={15} />
        </button>
      </div>

      <div className="inspector-metrics">
        <span>
          Load:{' '}
          <strong style={{ color: fillPct >= 95 ? 'var(--signal-crimson)' : fillPct >= 75 ? 'var(--signal-amber)' : 'var(--signal-cyan)' }}>
            {station.isHub ? `${Math.round(city.hubQueue)}/${city.hubCapacity}` : `${Math.round(station.queue)}/${station.capacity}`} ({fillPct}%)
          </strong>
        </span>
        {!station.isHub && (
          <span>Demand: <strong>{station.effectiveDemandPerMin}/m</strong></span>
        )}
        {station.alertLevel === 'critical' && (
          <span style={{ color: 'var(--signal-coral)' }}>
            Crisis in {Math.max(0, Math.ceil(CRISIS_GRACE_SEC - station.crisisTimer))}s
          </span>
        )}
        {station.crisisActive && (
          <span style={{ color: 'var(--signal-crimson)', fontWeight: 700 }}>
            Fine {formatRate(-station.finePerSec)}
          </span>
        )}
      </div>

      {!station.isHub && (
        <div className="inspector-actions">
          <button
            type="button"
            className="btn-secondary btn-sm"
            style={{ flex: 1 }}
            disabled={city.cash < boostCost}
            onClick={() => onBoostPlatform(station.id)}
          >
            Expand Platform ({formatMoney(boostCost)})
          </button>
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
        </div>
      )}
    </div>
  );
}
