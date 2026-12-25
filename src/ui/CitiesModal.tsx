import { useRef, useState } from 'react';
import { getAllCities, getCityDef } from '../sim/cities';
import {
  formatMoney,
  formatRate,
  getCityTransferLimit,
  isCitySwitchingUnlocked,
} from '../sim/engine';
import type { CityId, GameState } from '../sim/types';
import { CityMapPreview } from './CityMapPreview';
import { IconCity, IconClose, IconGlobe, IconLock, IconPlane, IconTransfer, IconUpload } from './Icons';

interface CitiesModalProps {
  state: GameState;
  onClose: () => void;
  onSwitchCity: (cityId: CityId) => void;
  onSendTransfer: (fromId: CityId, toId: CityId, amount: number) => void;
  onFocusGateway: () => void;
  onImportCustomMap?: (rawJson: string) => { ok: boolean; message: string };
}

export function CitiesModal({
  state,
  onClose,
  onSwitchCity,
  onSendTransfer,
  onFocusGateway,
  onImportCustomMap,
}: CitiesModalProps) {
  const activeCity = state.cities[state.activeCityId];
  const activeDef = getCityDef(state.activeCityId);
  const switchingUnlocked = isCitySwitchingUnlocked(state);
  const company = state.company;
  const allCities = getAllCities();
  const mapInputRef = useRef<HTMLInputElement | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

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
                Commission <strong>{activeDef.gateway.name}</strong> (Lv 1) in {activeDef.name} to unlock switching across all {allCities.length} cities, boost tourism fares, and wire funds.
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

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <a
              id="cities-map-studio-link"
              className="btn-primary btn-sm"
              style={{ textDecoration: 'none' }}
              href="./map-builder.html"
            >
              Open Map Studio
            </a>
            <input
              ref={mapInputRef}
              id="cities-import-map-input"
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file || !onImportCustomMap) return;
                try {
                  const res = onImportCustomMap(await file.text());
                  setImportMsg(res.message);
                } catch {
                  setImportMsg(`Failed to read ${file.name}`);
                }
              }}
            />
            {onImportCustomMap && (
              <button
                id="cities-import-map-btn"
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => mapInputRef.current?.click()}
              >
                <IconUpload size={13} />
                Import Map (.json)
              </button>
            )}
            {importMsg && (
              <span style={{ fontSize: 11.5, color: 'var(--signal-cyan)' }}>{importMsg}</span>
            )}
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Operating Cash, Fleet, Stations, Population, and Tourism stay per-city and never wipe on switch. Inactive cities run safely in the background with zero losses.
          </div>

          {allCities.map((def) => {
            const c = state.cities[def.id];
            if (!c) return null;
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
