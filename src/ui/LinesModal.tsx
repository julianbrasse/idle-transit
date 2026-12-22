import {
  MODE_META,
  SECOND_MODE_UNLOCK_COST,
  getVariantById,
  getVariantsForMode,
} from '../sim/catalog';
import { formatMoney } from '../sim/engine';
import type { CityState } from '../sim/types';
import { IconBus, IconClose, IconFleet, IconPlus, IconTram } from './Icons';

interface LinesModalProps {
  city: CityState;
  onClose: () => void;
  onBuyVehicle: (lineId: string) => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
  onUnlockSecondMode: () => void;
  onPlaceOnLine: (lineId: string) => void;
}

export function LinesModal({
  city,
  onClose,
  onBuyVehicle,
  onSelectVariant,
  onUnlockSecondMode,
  onPlaceOnLine,
}: LinesModalProps) {
  const lockedMode = !city.unlockedModes.includes('tram')
    ? 'tram'
    : !city.unlockedModes.includes('bus')
      ? 'bus'
      : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="lines-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Lines and Vehicle Variants"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconFleet size={18} />
            Lines &amp; Fleet Variants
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

            return (
              <div key={line.id} className="panel-block">
                <div className="panel-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="route-code" style={{ background: line.color }}>
                      {line.code}
                    </span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>{line.name}</div>
                      <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {vehicles.length} units · {nonHubStops}/{activeVar.maxStops} stops
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => onPlaceOnLine(line.id)}
                  >
                    <IconPlus size={14} />
                    Stop
                  </button>
                </div>

                <button
                  type="button"
                  className="btn-primary btn-sm"
                  style={{ width: '100%' }}
                  disabled={city.cash < activeVar.vehicleCost}
                  onClick={() => onBuyVehicle(line.id)}
                >
                  Deploy {activeVar.name} ({formatMoney(activeVar.vehicleCost)})
                </button>

                <div className="section-label" style={{ marginTop: 4 }}>
                  Active Fleet Variant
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

          {lockedMode && (
            <div className="panel-block" style={{ borderColor: 'rgba(245, 158, 11, 0.5)' }}>
              <div className="panel-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {lockedMode === 'tram' ? <IconTram size={20} /> : <IconBus size={20} />}
                  <div>
                    <div style={{ fontWeight: 800 }}>Unlock {MODE_META[lockedMode].label}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Opens cross-bridge line {MODE_META[lockedMode].lineCode} and boosts city fare yield.
                    </div>
                  </div>
                </div>
              </div>
              <button
                id="unlock-second-mode-btn"
                type="button"
                className="btn-primary"
                style={{ width: '100%', background: 'var(--signal-amber)' }}
                disabled={city.cash < SECOND_MODE_UNLOCK_COST}
                onClick={onUnlockSecondMode}
              >
                Build {MODE_META[lockedMode].label} ({formatMoney(SECOND_MODE_UNLOCK_COST)})
              </button>
            </div>
          )}

          <div className="panel-block">
            <div className="section-label">Upcoming Modes (M2 &amp; M3 Roadmap)</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Harbor Ferry (waterfront docks) · Underground Metro · Urban Cable Car · Commuter Rail (S-Bahn) · Automated Skytrain · High-Speed Intercity Rail · Express Maglev · Low-Pressure Vacuum Rail.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
