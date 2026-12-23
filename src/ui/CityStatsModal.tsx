import { useState } from 'react';
import {
  MODE_FARE_PRESETS,
  MODE_META,
  MODE_ORDER,
  createDefaultModeFarePrices,
} from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import {
  formatMoney,
  formatRate,
  getLineTicketFare,
  getLineTrafficSpeedMult,
  getModeFareElasticity,
} from '../sim/engine';
import type { CityState, CompanyState, TransitMode } from '../sim/types';
import { IconAnalytics, IconLock, IconMinus, IconPlus, ModeIcon } from './Icons';
import { Badge, Button, Card, IconButton, Modal, SegmentedTabs } from './kit';

interface CityStatsModalProps {
  company: CompanyState;
  city: CityState;
  initialTab?: 'morale' | 'finance';
  onClose: () => void;
  onSetModeFare: (mode: TransitMode, price: number) => void;
  onUnlockDistrict: (districtId: string) => void;
}

export function CityStatsModal({
  company,
  city,
  initialTab = 'morale',
  onClose,
  onSetModeFare,
  onUnlockDistrict,
}: CityStatsModalProps) {
  const [tab, setTab] = useState<'morale' | 'finance'>(initialTab);
  const cityDef = getCityDef(city.cityId);
  const t = city.telemetry;
  const fares = city.modeFarePrices ?? createDefaultModeFarePrices();
  const unlockedSet = new Set(city.unlockedDistrictIds ?? []);
  const lockedDistricts = cityDef.districts.filter((d) => !unlockedSet.has(d.id));
  const activeModes = MODE_ORDER.filter(
    (m) => city.unlockedModes.includes(m) || (company.unlockedTechModes ?? []).includes(m)
  );

  return (
    <Modal
      id="city-stats-modal"
      title={`${cityDef.name} Status`}
      icon={<IconAnalytics size={18} />}
      onClose={onClose}
      closeLabel="Close City Stats"
    >
      <SegmentedTabs
        idPrefix="stats-tab"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'morale', label: 'Commuter Happiness' },
          { id: 'finance', label: 'Fares & Finance' },
        ]}
      />

      {tab === 'morale' ? (
        <>
          <div className="stats-kpi-grid">
            <div className="stats-kpi">
              <span className="stats-kpi-label">Happiness</span>
              <span className="stats-kpi-val" style={{ color: city.morale < 45 ? 'var(--signal-crimson)' : city.morale < 65 ? 'var(--signal-amber)' : 'var(--signal-emerald)' }}>
                {Math.round(city.morale)}%
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Target {t.moraleTarget}%</span>
            </div>
            <div className="stats-kpi">
              <span className="stats-kpi-label">Population</span>
              <span className="stats-kpi-val">{Math.round((city.population ?? 120000) / 1000)}K</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{Math.round(city.population ?? 120000).toLocaleString()}</span>
            </div>
            <div className="stats-kpi">
              <span className="stats-kpi-label">Tourism</span>
              <span className="stats-kpi-val" style={{ color: 'var(--signal-gold)' }}>
                {Math.round(city.tourismIndex ?? 25)}%
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Fare boost</span>
            </div>
            <div className="stats-kpi">
              <span className="stats-kpi-label">Traffic</span>
              <span className="stats-kpi-val" style={{ color: t.trafficIndex >= 65 ? 'var(--signal-coral)' : t.trafficIndex >= 45 ? 'var(--signal-amber)' : 'var(--signal-emerald)' }}>
                {Math.round(t.trafficIndex)}%
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {t.trafficIndex >= 65 ? 'Heavy jam' : t.trafficIndex >= 45 ? 'Moderate' : 'Flowing'}
              </span>
            </div>
          </div>

          <Card>
            <div className="panel-row">
              <span className="section-label">Commuter Happiness Breakdown</span>
              <Badge tone="emerald">Target {t.moraleTarget}%</Badge>
            </div>
            <div className="factor-list">
              {(t.moraleFactors ?? []).map((f, idx) => (
                <div key={idx} className="factor-row">
                  <span style={{ color: 'var(--text-secondary)' }}>{f.label}</span>
                  <span
                    className="mono"
                    style={{
                      fontWeight: 800,
                      color: f.delta > 0 ? 'var(--signal-emerald)' : f.delta < 0 ? 'var(--signal-coral)' : 'var(--text-primary)',
                    }}
                  >
                    {f.delta > 0 ? `+${f.delta}` : f.delta}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="panel-row">
              <span className="section-label">Active Fare Multipliers</span>
              <Badge tone="cyan">{t.globalFareMult.toFixed(2)}× Total</Badge>
            </div>
            <div className="factor-list">
              {(t.fareBreakdown ?? []).map((f, idx) => (
                <div key={idx} className="factor-row">
                  <span style={{ color: 'var(--text-secondary)' }}>{f.label}</span>
                  <span className="mono" style={{ fontWeight: 800, color: 'var(--signal-cyan)' }}>
                    {f.mult.toFixed(2)}×
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="panel-row">
              <span className="section-label">District Charters</span>
              <Badge tone="gold">
                {cityDef.districts.length - lockedDistricts.length}/{cityDef.districts.length} Open
              </Badge>
            </div>
            {lockedDistricts.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--signal-emerald)' }}>
                All districts across {cityDef.name} are unlocked!
              </div>
            ) : (
              <div className="district-unlock-list">
                {lockedDistricts
                  .sort((a, b) => a.unlockCost - b.unlockCost)
                  .map((d) => (
                    <div key={d.id} className="district-unlock-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <IconLock size={12} style={{ color: 'var(--signal-gold)' }} />
                          <span>{d.name}</span>
                          {d.modeRestriction === 'car-free' && (
                            <Badge tone="coral">Car-Free · No Bus</Badge>
                          )}
                          {d.modeRestriction === 'alpine-steep' && (
                            <Badge tone="gold">Steep · No Tram</Badge>
                          )}
                          {d.modeRestriction === 'no-metro' && (
                            <Badge tone="cyan">Soft Silt · No Metro</Badge>
                          )}
                          {d.modeRestriction === 'no-elevated' && (
                            <Badge tone="gold">Height Limit · No Elev</Badge>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {d.kind} · Demand {d.demandDensity.toFixed(1)}×
                        </div>
                      </div>
                      <Button
                        id={`unlock-district-${d.id}`}
                        variant={city.cash >= d.unlockCost ? 'accent' : 'surface'}
                        size="sm"
                        disabled={city.cash < d.unlockCost}
                        onClick={() => onUnlockDistrict(d.id)}
                      >
                        {formatMoney(d.unlockCost)}
                      </Button>
                    </div>
                  ))}
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          <div className="stats-kpi-grid">
            <div className="stats-kpi">
              <span className="stats-kpi-label">Actual (15s)</span>
              <span className="stats-kpi-val" style={{ color: 'var(--signal-emerald)' }}>
                {formatRate(t.actualCashPerSec)}
              </span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Real fares paid</span>
            </div>
            <div className="stats-kpi">
              <span className="stats-kpi-label">Projected</span>
              <span className="stats-kpi-val" style={{ color: 'var(--signal-cyan)' }}>
                {formatRate(t.projectedCashPerSec)}
              </span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Fleet capacity</span>
            </div>
            <div className="stats-kpi">
              <span className="stats-kpi-label">Hub Escrow</span>
              <span className="stats-kpi-val" style={{ color: 'var(--signal-gold)' }}>
                {formatMoney(city.hubPendingCash ?? 0)}
              </span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{Math.round(city.hubQueue)} riders clearing</span>
            </div>
            <div className="stats-kpi">
              <span className="stats-kpi-label">Fines</span>
              <span className="stats-kpi-val" style={{ color: t.finesPerSec > 0 ? 'var(--signal-crimson)' : 'var(--text-secondary)' }}>
                {formatRate(-t.finesPerSec)}
              </span>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Total {formatMoney(city.lifetimeFinesPaid)}</span>
            </div>
          </div>

          <Card>
            <div className="panel-row">
              <span className="section-label">Ticket Pricing by Mode</span>
              <Badge tone="cyan">{t.globalFareMult.toFixed(2)}x Mult</Badge>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Lower fares raise demand &amp; Happiness; higher fares boost ticket yield but trim ridership.
            </div>
            <div className="factor-list">
              {activeModes.map((m) => {
                const preset = MODE_FARE_PRESETS[m];
                const cur = fares[m] ?? preset.defaultPrice;
                const idx = Math.max(0, preset.prices.indexOf(cur));
                const demandMult = getModeFareElasticity(m, cur);
                return (
                  <div key={m} className="fare-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <ModeIcon mode={m} size={16} />
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 13 }}>{MODE_META[m].label}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          Demand {Math.round(demandMult * 100)}% · Net ${(cur * t.globalFareMult).toFixed(1)}/rider
                        </div>
                      </div>
                    </div>
                    <div className="fare-stepper">
                      <IconButton
                        id={`fare-dec-${m}`}
                        size="sm"
                        disabled={idx <= 0}
                        onClick={() => onSetModeFare(m, preset.prices[idx - 1])}
                        aria-label={`Decrease ${MODE_META[m].label} fare`}
                      >
                        <IconMinus size={13} />
                      </IconButton>
                      <span className="fare-price" id={`fare-val-${m}`}>
                        ${cur}
                      </span>
                      <IconButton
                        id={`fare-inc-${m}`}
                        size="sm"
                        disabled={idx >= preset.prices.length - 1}
                        onClick={() => onSetModeFare(m, preset.prices[idx + 1])}
                        aria-label={`Increase ${MODE_META[m].label} fare`}
                      >
                        <IconPlus size={13} />
                      </IconButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <span className="section-label">Per-Line Performance</span>
            <div className="factor-list">
              {city.lines.map((ln) => {
                const ticket = getLineTicketFare(city, company, ln);
                const earned = city.analytics?.lineEarnings?.[ln.id] ?? 0;
                const trafMult = getLineTrafficSpeedMult(city, ln);
                return (
                  <div key={ln.id} className="factor-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="line-toggle-dot" style={{ background: ln.color }} />
                      <strong className="mono">{ln.code}</strong>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        ${ticket.toFixed(1)}/rider · {Math.round(ln.loadFactor * 100)}% load
                        {trafMult < 0.99 ? ` · -${Math.round((1 - trafMult) * 100)}% traffic` : ''}
                      </span>
                    </div>
                    <span className="mono" style={{ fontWeight: 900, color: 'var(--signal-emerald)' }}>
                      {formatMoney(earned)}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </Modal>
  );
}
