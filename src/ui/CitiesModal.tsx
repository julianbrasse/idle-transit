import { CITY_LIST, getCityDef } from '../sim/cities';
import {
  formatMoney,
  formatRate,
  getCityTransferLimit,
  isCitySwitchingUnlocked,
} from '../sim/engine';
import type { CityId, GameState } from '../sim/types';
import { CityMapPreview } from './CityMapPreview';
import { IconCity, IconClose, IconGlobe, IconLock, IconPlane, IconTransfer } from './Icons';

interface CitiesModalProps {
  state: GameState;
  onClose: () => void;
  onSwitchCity: (cityId: CityId) => void;
  onSendTransfer: (fromId: CityId, toId: CityId, amount: number) => void;
  onFocusGateway: () => void;
}

export function CitiesModal({
  state,
  onClose,
  onSwitchCity,
  onSendTransfer,
  onFocusGateway,
}: CitiesModalProps) {
  const activeCity = state.cities[state.activeCityId];
  const activeDef = getCityDef(state.activeCityId);
  const switchingUnlocked = isCitySwitchingUnlocked(state);
  const company = state.company;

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
          {!switchingUnlocked && (
            <div className="gateway-banner" id="cities-gateway-lock-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, fontSize: 13, color: 'var(--signal-gold)' }}>
                <IconLock size={15} />
                International Travel Locked
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Commission <strong>{activeDef.gateway.name}</strong> (Lv 1) in {activeDef.name} to unlock switching across all 3 cities, boost tourism fares, and wire funds.
              </div>
              <button
                id="focus-gateway-btn"
                type="button"
                className="btn-amber btn-sm"
                onClick={onFocusGateway}
              >
                <IconPlane size={14} />
                Go to {activeDef.gateway.name}
              </button>
            </div>
          )}

          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Operating Cash, Fleet, Stations, Population, and Tourism stay per-city and never wipe on switch. Inactive cities run safely in the background with zero losses.
          </div>

          {CITY_LIST.map((def) => {
            const c = state.cities[def.id];
            const isActive = def.id === state.activeCityId;
            const activeCrew = c.dispatchers.filter((d) => Boolean(d.assignedTargetId)).length;
            const gwLvl = c.gatewayLevel ?? 0;
            const transferCap = Math.max(
              getCityTransferLimit(activeCity, company),
              getCityTransferLimit(c, company)
            );
            const remainingWire = Math.max(0, transferCap - (activeCity.transfersSentTotal ?? 0));
            const wireChunk = Math.min(1500, remainingWire);
            const canWire = !isActive && switchingUnlocked && wireChunk > 0 && activeCity.cash >= wireChunk;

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
                  <CityMapPreview
                    cityId={def.id}
                    city={c}
                    theme={company?.theme ?? 'dark'}
                    className="city-modal-minimap"
                    compact
                  />
                  <span className="city-modal-tier mono">
                    {(company?.prestigeCount ?? 0) > 0 ? `P${company?.prestigeCount}` : 'P0'}
                  </span>
                  <span
                    className="city-modal-gw mono"
                    style={{
                      color: gwLvl >= 1 ? '#34D399' : '#FBBF24',
                      borderColor: gwLvl >= 1 ? 'rgba(52,211,153,0.45)' : 'rgba(251,191,36,0.45)',
                    }}
                  >
                    {gwLvl >= 1 ? <IconGlobe size={10} /> : <IconLock size={10} />}
                    {gwLvl >= 1 ? `GW L${gwLvl}` : 'GW LOCKED'}
                  </span>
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
                    Pop <strong>{Math.round(c.population ?? 120000).toLocaleString()}</strong> · Tourism <strong>{Math.round(c.tourismIndex ?? 25)}%</strong>
                  </span>
                  <span className="mono" style={{ color: 'var(--text-muted)' }}>
                    {c.stations.length} stops · {c.vehicles.length} units{activeCrew > 0 ? ` · ${activeCrew} staff` : ''} · Happiness <strong style={{ color: c.morale < 50 ? 'var(--signal-crimson)' : 'var(--signal-emerald)' }}>{Math.round(c.morale)}%</strong>
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    id={`switch-city-${def.id}`}
                    type="button"
                    className={isActive || !switchingUnlocked ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                    style={{ flex: 1 }}
                    disabled={isActive || !switchingUnlocked}
                    onClick={() => onSwitchCity(def.id)}
                  >
                    {isActive
                      ? 'Active City'
                      : !switchingUnlocked
                        ? 'Gateway Locked'
                        : c.founded
                          ? `Switch to ${def.name}`
                          : `Launch ${def.name}`}
                  </button>

                  {!isActive && switchingUnlocked && (
                    <button
                      id={`wire-city-${def.id}`}
                      type="button"
                      className="btn-secondary btn-sm"
                      disabled={!canWire}
                      onClick={() => onSendTransfer(state.activeCityId, def.id, wireChunk)}
                      title={`Remaining wire cap from ${activeDef.name}: ${formatMoney(remainingWire)}`}
                    >
                      <IconTransfer size={13} />
                      {remainingWire > 0
                        ? `Wire ${formatMoney(wireChunk)} (${formatMoney(remainingWire)} left)`
                        : 'Wire Cap Reached'}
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
