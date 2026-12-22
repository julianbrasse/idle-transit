import {
  CORPORATE_SEED_GRANT_AMOUNT,
  CORPORATE_SEED_GRANT_MIN_BALANCE,
} from '../sim/catalog';
import { CITY_LIST } from '../sim/cities';
import { formatMoney, formatRate } from '../sim/engine';
import type { CityId, GameState } from '../sim/types';
import { CityMiniMap } from './CityMiniMap';
import { IconCity, IconClose } from './Icons';

interface CitiesModalProps {
  state: GameState;
  onClose: () => void;
  onSwitchCity: (cityId: CityId) => void;
  onSendSeedGrant: (fromId: CityId, toId: CityId) => void;
}

export function CitiesModal({
  state,
  onClose,
  onSwitchCity,
  onSendSeedGrant,
}: CitiesModalProps) {
  const activeCity = state.cities[state.activeCityId];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="cities-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Multi-City Network"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconCity size={18} />
            Multi-City Network
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Cities">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Operating Cash, Fleet, Stations, and Local Civic Morale stay strictly per-city and never wipe on switch. Inactive cities run safely in the background with zero losses.
          </div>

          {CITY_LIST.map((def) => {
            const c = state.cities[def.id];
            const isActive = def.id === state.activeCityId;
            const activeCrew = c.dispatchers.filter((d) => Boolean(d.assignedTargetId)).length;
            const canGrantFromActive =
              !isActive &&
              !c.seedGrantReceived &&
              activeCity.cash >= CORPORATE_SEED_GRANT_MIN_BALANCE;

            return (
              <div
                key={def.id}
                className="panel-block"
                style={{
                  padding: 10,
                  borderColor: isActive ? 'var(--signal-cyan)' : undefined,
                }}
              >
                <div className="city-modal-preview">
                  <CityMiniMap
                    cityId={def.id}
                    className="city-modal-minimap"
                    preserveAspectRatio="xMidYMid meet"
                  />
                  <span className="city-modal-tier mono">T{c.charterTier ?? 0}</span>
                </div>

                <div className="panel-row" style={{ marginTop: 4 }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{def.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {def.regionLabel}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="mono" style={{ fontWeight: 800, color: c.cash < 0 ? 'var(--signal-crimson)' : 'var(--text-primary)' }}>
                      {formatMoney(c.cash)}
                    </div>
                    <div className="mono" style={{ fontSize: 12, color: 'var(--signal-emerald)' }}>
                      {c.founded ? formatRate(c.telemetry.netCashPerSec) : 'Not launched'}
                    </div>
                  </div>
                </div>

                <div className="panel-row" style={{ fontSize: 11, flexWrap: 'wrap', gap: 6 }}>
                  <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                    {c.stations.length} stops · {c.vehicles.length} units · {c.unlockedModes.length} {c.unlockedModes.length === 1 ? 'mode' : 'modes'}{activeCrew > 0 ? ` · ${activeCrew} crew` : ''}
                  </span>
                  <span className="mono" style={{ color: 'var(--text-muted)' }}>
                    Morale <strong style={{ color: c.morale < 50 ? 'var(--signal-crimson)' : 'var(--signal-emerald)' }}>{Math.round(c.morale)}%</strong> · {Math.round(c.lifetimeRiders).toLocaleString()} riders
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    id={`switch-city-${def.id}`}
                    type="button"
                    className={isActive ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                    style={{ flex: 1 }}
                    disabled={isActive}
                    onClick={() => onSwitchCity(def.id)}
                  >
                    {isActive ? 'Active City' : c.founded ? `Switch to ${def.name}` : `Launch ${def.name}`}
                  </button>

                  {!isActive && !c.seedGrantReceived && (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      disabled={!canGrantFromActive}
                      onClick={() => onSendSeedGrant(state.activeCityId, def.id)}
                      title={`Requires ${formatMoney(CORPORATE_SEED_GRANT_MIN_BALANCE)}+ in active city`}
                    >
                      Wire {formatMoney(CORPORATE_SEED_GRANT_AMOUNT)}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
