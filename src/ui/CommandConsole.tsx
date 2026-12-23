import { getRepairCost, getUpgradeCost, formatMoney } from '../sim/engine';
import type { BottleneckStage, CityState, PlacementEvaluation, TransitLineState } from '../sim/types';
import {
  IconBolt,
  IconBus,
  IconCheck,
  IconCity,
  IconClose,
  IconConcourse,
  IconContracts,
  IconLines,
  IconLoop,
  IconMove,
  IconPlus,
  IconRecenter,
  IconResearch,
  IconReset,
  IconSliders,
  IconStation,
  IconUsers,
  IconWarning,
  IconWrench,
} from './Icons';

interface CommandConsoleProps {
  city: CityState;
  blueprints: number;
  placementMode: boolean;
  placementLineId?: string;
  relocatingStationName: string | null;
  placementEval: PlacementEvaluation | null;
  routeEditLine: TransitLineState | null;
  readyContractsCount: number;
  onUpgrade: (stage: BottleneckStage) => void;
  onRepairAll: () => void;
  onFocusBrokenVehicle: () => void;
  onSurgeDown: () => void;
  onSurgeUp: () => void;
  onEnterPlacement: () => void;
  onSelectPlacementLine: (lineId: string) => void;
  onCancelPlacement: () => void;
  onConfirmPlacement: () => void;
  onExitRouteEdit: () => void;
  onResetRouteWaypoints: () => void;
  onToggleLoop: () => void;
  onAddStopOnEditedLine: () => void;
  onOpenLineDetails: (lineId: string) => void;
  onOpenLines: () => void;
  onOpenResearch: () => void;
  onOpenContracts: () => void;
  onOpenDispatchers: () => void;
  onOpenCities: () => void;
}

export function CommandConsole({
  city,
  blueprints,
  placementMode,
  placementLineId,
  relocatingStationName,
  placementEval,
  routeEditLine,
  readyContractsCount,
  onUpgrade,
  onRepairAll,
  onFocusBrokenVehicle,
  onSurgeDown,
  onSurgeUp,
  onEnterPlacement,
  onSelectPlacementLine,
  onCancelPlacement,
  onConfirmPlacement,
  onExitRouteEdit,
  onResetRouteWaypoints,
  onToggleLoop,
  onAddStopOnEditedLine,
  onOpenLineDetails,
  onOpenLines,
  onOpenResearch,
  onOpenContracts,
  onOpenDispatchers,
  onOpenCities,
}: CommandConsoleProps) {
  const { bottleneckStage, concourseRate, fleetRate, hubRate, brokenVehicleCount, totalVehicles } =
    city.telemetry;
  const maxRate = Math.max(1, concourseRate, fleetRate, hubRate);

  const readyDispatcherCount = city.dispatchers.filter(
    (d) => d.cooldownRemainingSec <= 0 && d.activeRemainingSec <= 0
  ).length;

  const brokenCost = city.vehicles
    .filter((v) => v.brokenDown)
    .reduce((sum, v) => sum + getRepairCost(city, v.variantId), 0);

  if (routeEditLine && !placementMode) {
    const customBendCount = Object.keys(routeEditLine.segmentWaypoints ?? {}).length;
    const canLoop = routeEditLine.stopIds.length >= 3;
    return (
      <section className="console-pane" aria-label="Route Edit Controls">
        <div className="route-edit-tray" id="route-edit-tray">
          <div className="placement-info-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span className="route-code" style={{ background: routeEditLine.color }}>
                {routeEditLine.code}
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="placement-district">
                  Editing {routeEditLine.name}
                </div>
                <div className="placement-meta">
                  Tap stations to toggle · Drag from a stop to connect · Drag handles to bend
                </div>
              </div>
            </div>
            <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              {routeEditLine.stopIds.length} stops
              {routeEditLine.isLoop ? ' · LOOP' : ''}
            </div>
          </div>

          <div className="placement-actions">
            <button
              id="route-edit-details-btn"
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onOpenLineDetails(routeEditLine.id)}
              title="Open line upgrades, fleet & fare details"
            >
              <IconSliders size={14} />
              Details
            </button>
            <button
              id="route-edit-loop-btn"
              type="button"
              className={routeEditLine.isLoop ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
              disabled={!routeEditLine.isLoop && !canLoop}
              onClick={onToggleLoop}
              title={canLoop ? 'Toggle closed circle loop' : 'Need 3+ stops to loop'}
            >
              <IconLoop size={14} />
              {routeEditLine.isLoop ? 'Loop On' : 'Loop'}
            </button>
            <button
              id="route-edit-reset-btn"
              type="button"
              className="btn-secondary btn-sm"
              disabled={customBendCount === 0}
              onClick={onResetRouteWaypoints}
            >
              <IconReset size={14} />
              Reset
            </button>
            <button
              id="route-edit-add-stop-btn"
              type="button"
              className="btn-secondary btn-sm"
              onClick={onAddStopOnEditedLine}
            >
              <IconPlus size={14} />
              Stop
            </button>
            <button
              id="route-edit-done-btn"
              type="button"
              className="btn-primary btn-sm"
              onClick={onExitRouteEdit}
            >
              <IconCheck size={15} />
              Done
            </button>
          </div>

          <div className="placement-desktop-guide">
            <span className="section-label">Route Editing Guide</span>
            <div>Drag directly from any station on {routeEditLine.code} to another station to extend or close a loop.</div>
            <div>Tap any station on the map to add or remove it from {routeEditLine.code}.</div>
            <div>Drag the glowing circular handle between stops to pull the path onto a different street or curve.</div>
          </div>
        </div>
      </section>
    );
  }

  if (placementMode) {
    const ev = placementEval;
    const isMoving = Boolean(relocatingStationName);
    const activeLineId = placementLineId ?? ev?.targetLineId ?? city.lines[0]?.id;
    return (
      <section className="console-pane" aria-label="Station Placement Controls">
        <div className="placement-tray">
          {!isMoving && city.lines.length > 0 && (
            <div className="placement-line-picker" aria-label="Select line for new station">
              {city.lines.map((ln) => {
                const selected = ln.id === activeLineId;
                return (
                  <button
                    key={ln.id}
                    id={`place-line-chip-${ln.code}`}
                    type="button"
                    className={`line-toggle-chip ${selected ? 'active' : ''}`}
                    style={
                      selected
                        ? { borderColor: ln.color, background: `${ln.color}28`, color: 'var(--text-primary)' }
                        : undefined
                    }
                    onClick={() => onSelectPlacementLine(ln.id)}
                  >
                    <span className="line-toggle-dot" style={{ background: ln.color }} />
                    {ln.code}
                  </button>
                );
              })}
            </div>
          )}

          <div className="placement-info-row">
            <div style={{ minWidth: 0 }}>
              <div className="placement-district">
                {isMoving
                  ? `Move ${relocatingStationName}`
                  : ev
                    ? `${ev.districtName} — ${ev.targetLineCode}`
                    : 'Tap map to place pin'}
              </div>
              <div className={`placement-meta ${ev && !ev.valid ? 'invalid' : ''}`}>
                {ev
                  ? ev.valid
                    ? `+${ev.effectiveDemandPerMin}/min · Stops ${ev.stopCountAfter}/${ev.maxStops} · Tap spot or drag pin`
                    : ev.reason
                  : 'Tap any street or dock to lock pin.'}
              </div>
            </div>
            {ev && (
              <div
                className="mono"
                style={{
                  fontSize: 15,
                  fontWeight: 900,
                  color: ev.valid ? 'var(--signal-cyan)' : 'var(--signal-crimson)',
                  whiteSpace: 'nowrap',
                }}
              >
                {ev.cost === 0 ? 'FREE' : formatMoney(ev.cost)}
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
              {isMoving ? <IconMove size={16} /> : <IconStation size={16} />}
              {isMoving ? 'Move Here' : 'Build Station'}
            </button>
          </div>

          <div className="placement-desktop-guide">
            <span className="section-label">How Placement Works</span>
            <div>Warm glowing heat zones highlight uncovered high-demand districts.</div>
            <div>Pick a target line chip above, then click anywhere on solid land to lock the pin.</div>
            <div>Bus/Tram magnetically snap near roads; Ferry snaps to harbor shorelines; Cable/Elevated span directly.</div>
          </div>
        </div>
      </section>
    );
  }

  const nonHubStops = city.stations.filter((s) => !s.isHub).length;
  const stages: Array<{
    key: BottleneckStage;
    label: string;
    rate: number;
    level: number;
    cost: number;
    meta: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'concourse',
      label: 'Concourse',
      rate: concourseRate,
      level: city.concourseLevel,
      cost: getUpgradeCost('concourse', city.concourseLevel),
      meta: `${nonHubStops} stops`,
      icon: <IconConcourse size={13} />,
    },
    {
      key: 'fleet',
      label: 'Fleet',
      rate: fleetRate,
      level: city.fleetLevel,
      cost: getUpgradeCost('fleet', city.fleetLevel),
      meta: `${totalVehicles} units`,
      icon: <IconBus size={13} />,
    },
    {
      key: 'hub',
      label: 'Hub',
      rate: hubRate,
      level: city.hubLevel,
      cost: getUpgradeCost('hub', city.hubLevel),
      meta: `cap ${city.hubCapacity}`,
      icon: <IconRecenter size={13} />,
    },
  ];

  return (
    <section className="console-pane" aria-label="Transit Command Console">
      {brokenVehicleCount > 0 && (
        <div className="breakdown-bar">
          <button
            type="button"
            className="breakdown-jump-btn"
            onClick={onFocusBrokenVehicle}
            title="Pan camera to stalled unit"
          >
            <IconWarning size={14} />
            {brokenVehicleCount} stalled unit{brokenVehicleCount > 1 ? 's' : ''} (Jump)
          </button>
          <button type="button" className="btn-danger btn-sm" onClick={onRepairAll}>
            <IconWrench size={13} />
            {brokenCost === 0 ? 'Free Tow' : `Fix ${formatMoney(brokenCost)}`}
          </button>
        </div>
      )}

      <div className="bottleneck-grid">
        {stages.map((st) => {
          const isBottleneck = bottleneckStage === st.key;
          const canAfford = city.cash >= st.cost;
          const barPct = Math.max(12, Math.min(100, Math.round((st.rate / maxRate) * 100)));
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
                <div className="stage-meta">
                  {isBottleneck ? 'Bottleneck' : st.meta}
                </div>
              </div>

              <div className="stage-meter">
                <div
                  className="stage-meter-fill"
                  style={{
                    width: `${barPct}%`,
                    background: isBottleneck ? 'var(--signal-amber)' : 'var(--signal-cyan)',
                  }}
                />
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
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors on synthetic events
          }
          onSurgeDown();
        }}
        onPointerUp={(e) => {
          try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          } catch {
            // Ignore
          }
          onSurgeUp();
        }}
        onPointerCancel={onSurgeUp}
        onLostPointerCapture={onSurgeUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className="surge-fill"
          style={{ width: `${Math.max(0, Math.min(100, city.surgeEnergy))}%` }}
        />
        <div className="surge-content">
          <span className="surge-left">
            <IconBolt size={16} strokeWidth={2.5} />
            {city.surgeHolding ? 'Boosting Fleet...' : 'Hold to Boost'}
          </span>
          <span className="surge-mult">{city.surgeMultiplier.toFixed(1)}x</span>
        </div>
      </button>

      <nav className="action-dock" aria-label="Primary actions">
        <button
          id="dock-place-btn"
          type="button"
          className="dock-btn primary"
          onClick={onEnterPlacement}
        >
          <IconStation size={17} strokeWidth={2.2} />
          <span>Place</span>
        </button>
        <button
          id="dock-lines-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenLines}
        >
          <span className="dock-badge">{totalVehicles}</span>
          <IconLines size={17} strokeWidth={2.1} />
          <span>Lines</span>
        </button>
        <button
          id="dock-research-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenResearch}
        >
          {blueprints > 0 && (
            <span className="dock-badge" style={{ background: 'var(--signal-cyan)', color: '#031A26' }}>
              {blueprints}
            </span>
          )}
          <IconResearch size={17} strokeWidth={2.1} />
          <span>R&amp;D</span>
        </button>
        <button
          id="dock-contracts-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenContracts}
        >
          {readyContractsCount > 0 && (
            <span className="dock-badge gold">{readyContractsCount}</span>
          )}
          <IconContracts size={17} strokeWidth={2.1} />
          <span>Goals</span>
        </button>
        <button
          id="dock-dispatch-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenDispatchers}
        >
          {readyDispatcherCount > 0 && (
            <span className="dock-badge" style={{ background: 'var(--signal-emerald)', color: '#031A12' }}>
              {readyDispatcherCount}
            </span>
          )}
          <IconUsers size={17} strokeWidth={2.1} />
          <span>Crew</span>
        </button>
        <button
          id="dock-cities-btn"
          type="button"
          className="dock-btn"
          onClick={onOpenCities}
        >
          <IconCity size={17} strokeWidth={2.1} />
          <span>Cities</span>
        </button>
      </nav>
    </section>
  );
}
