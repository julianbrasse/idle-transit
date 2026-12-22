import { getRepairCost, getUpgradeCost, formatMoney } from '../sim/engine';
import type { BottleneckStage, CityState, PlacementEvaluation } from '../sim/types';
import {
  IconBolt,
  IconCity,
  IconClose,
  IconCompany,
  IconConcourse,
  IconFleet,
  IconHub,
  IconStation,
  IconUsers,
  IconWarning,
  IconWrench,
} from './Icons';

interface CommandConsoleProps {
  city: CityState;
  placementMode: boolean;
  placementEval: PlacementEvaluation | null;
  onUpgrade: (stage: BottleneckStage) => void;
  onRepairAll: () => void;
  onSurgeDown: () => void;
  onSurgeUp: () => void;
  onEnterPlacement: () => void;
  onCancelPlacement: () => void;
  onConfirmPlacement: () => void;
  onOpenLines: () => void;
  onOpenDispatchers: () => void;
  onOpenCities: () => void;
  onOpenCompany: () => void;
}

export function CommandConsole({
  city,
  placementMode,
  placementEval,
  onUpgrade,
  onRepairAll,
  onSurgeDown,
  onSurgeUp,
  onEnterPlacement,
  onCancelPlacement,
  onConfirmPlacement,
  onOpenLines,
  onOpenDispatchers,
  onOpenCities,
  onOpenCompany,
}: CommandConsoleProps) {
  const { bottleneckStage, concourseRate, fleetRate, hubRate, brokenVehicleCount } = city.telemetry;

  const readyDispatcherCount = city.dispatchers.filter(
    (d) => d.cooldownRemainingSec <= 0 && d.activeRemainingSec <= 0
  ).length;

  const brokenCost = city.vehicles
    .filter((v) => v.brokenDown)
    .reduce((sum, v) => sum + getRepairCost(city, v.variantId), 0);

  if (placementMode) {
    const ev = placementEval;
    return (
      <section className="console-pane" aria-label="Station Placement Controls">
        <div className="placement-tray">
          <div className="placement-info-row">
            <div style={{ minWidth: 0 }}>
              <div className="placement-district">
                {ev ? `${ev.districtName} — Line ${ev.targetLineCode}` : 'Tap map to snap station'}
              </div>
              <div className={`placement-meta ${ev && !ev.valid ? 'invalid' : ''}`}>
                {ev
                  ? ev.valid
                    ? `+${ev.effectiveDemandPerMin}/min demand${ev.overlapCount > 0 ? ` (split across ${ev.overlapCount + 1})` : ''} · Stops ${ev.stopCountAfter}/${ev.maxStops}`
                    : ev.reason
                  : 'Snaps to arterial streets with live catchment preview.'}
              </div>
            </div>
            {ev && (
              <div className="mono" style={{ fontSize: 14, fontWeight: 800, color: ev.valid ? 'var(--signal-cyan)' : 'var(--signal-coral)' }}>
                {formatMoney(ev.cost)}
              </div>
            )}
          </div>
          <div className="placement-actions">
            <button
              id="cancel-placement-btn"
              type="button"
              className="btn-secondary"
              onClick={onCancelPlacement}
            >
              <IconClose size={16} />
              Cancel
            </button>
            <button
              id="confirm-placement-btn"
              type="button"
              className="btn-primary"
              disabled={!ev || !ev.valid}
              onClick={onConfirmPlacement}
            >
              <IconStation size={16} />
              Build Station
            </button>
          </div>
          <div className="placement-desktop-guide">
            <span className="section-label">Placement Telemetry</span>
            <div>Move or click anywhere on land to snap magnetically to arterial streets.</div>
            <div>Cyan ring previews catchment area; coral halos prevent station clumping.</div>
            <div>Overlapping catchments split demand fairly — spread across districts or bridges for maximum ridership.</div>
          </div>
        </div>
      </section>
    );
  }

  const stages: Array<{
    key: BottleneckStage;
    label: string;
    rate: number;
    level: number;
    cost: number;
    icon: React.ReactNode;
  }> = [
    {
      key: 'concourse',
      label: 'Concourse',
      rate: concourseRate,
      level: city.concourseLevel,
      cost: getUpgradeCost('concourse', city.concourseLevel),
      icon: <IconConcourse size={13} />,
    },
    {
      key: 'fleet',
      label: 'Fleet',
      rate: fleetRate,
      level: city.fleetLevel,
      cost: getUpgradeCost('fleet', city.fleetLevel),
      icon: <IconFleet size={13} />,
    },
    {
      key: 'hub',
      label: 'Hub',
      rate: hubRate,
      level: city.hubLevel,
      cost: getUpgradeCost('hub', city.hubLevel),
      icon: <IconHub size={13} />,
    },
  ];

  return (
    <section className="console-pane" aria-label="Transit Command Console">
      {brokenVehicleCount > 0 && (
        <div className="breakdown-bar">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <IconWarning size={14} />
            {brokenVehicleCount} stalled unit{brokenVehicleCount > 1 ? 's' : ''}
          </span>
          <button type="button" className="btn-danger btn-sm" onClick={onRepairAll}>
            <IconWrench size={13} />
            {brokenCost === 0 ? 'Free Tow' : `Repair ${formatMoney(brokenCost)}`}
          </button>
        </div>
      )}

      <div className="bottleneck-grid">
        {stages.map((st) => {
          const isBottleneck = bottleneckStage === st.key;
          const canAfford = city.cash >= st.cost;
          return (
            <div
              key={st.key}
              className={`stage-card ${isBottleneck ? 'is-bottleneck' : ''}`}
            >
              <div className="stage-head">
                <span className="stage-label">
                  {st.icon}
                  {st.label}
                </span>
                <span className="stage-lv">L{st.level}</span>
              </div>
              <div className="stage-rate-wrap">
                <div className="stage-rate">{Math.round(st.rate)}</div>
                <div className="stage-unit">riders/min</div>
              </div>
              <div className={`stage-flag ${isBottleneck ? '' : 'ok'}`}>
                {isBottleneck ? 'Bottleneck' : 'Nominal'}
              </div>
              <button
                id={`upgrade-${st.key}-btn`}
                type="button"
                className={`stage-upgrade-btn ${canAfford ? 'ready' : ''}`}
                disabled={!canAfford}
                onClick={() => onUpgrade(st.key)}
              >
                {formatMoney(st.cost)}
              </button>
            </div>
          );
        })}
      </div>

      <button
        id="surge-dispatch-btn"
        type="button"
        className={`surge-bar ${city.surgeHolding ? 'holding' : ''}`}
        onPointerDown={onSurgeDown}
        onPointerUp={onSurgeUp}
        onPointerCancel={onSurgeUp}
        onPointerLeave={onSurgeUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className="surge-fill"
          style={{ width: `${Math.max(0, Math.min(100, city.surgeEnergy))}%` }}
        />
        <div className="surge-content">
          <span className="surge-left">
            <IconBolt size={15} />
            Hold to Dispatch
          </span>
          <span className="surge-mult">
            {city.surgeMultiplier.toFixed(1)}x
          </span>
        </div>
      </button>

      <nav className="action-dock" aria-label="Primary actions">
        <button
          id="dock-place-btn"
          type="button"
          className="dock-btn primary"
          onClick={onEnterPlacement}
        >
          <IconStation size={17} />
          <span>Place</span>
        </button>
        <button
          id="dock-lines-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenLines}
        >
          <IconFleet size={17} />
          <span>Lines</span>
        </button>
        <button
          id="dock-dispatch-btn"
          type="button"
          className={`dock-btn ${readyDispatcherCount > 0 ? 'has-badge' : ''}`}
          onClick={onOpenDispatchers}
        >
          <IconUsers size={17} />
          <span>Dispatch</span>
        </button>
        <button
          id="dock-cities-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenCities}
        >
          <IconCity size={17} />
          <span>Cities</span>
        </button>
        <button
          id="dock-company-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenCompany}
        >
          <IconCompany size={17} />
          <span>HQ</span>
        </button>
      </nav>
    </section>
  );
}
