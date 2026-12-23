import {
  formatMoney,
  getGlobalFareBreakdown,
  getMaxSurgeEnergy,
  getRepairCost,
  getUpgradeCost,
} from '../sim/engine';
import type {
  BottleneckStage,
  CityState,
  CompanyState,
  NetworkDraft,
  NetworkDraftEvaluation,
  TransitMode,
} from '../sim/types';
import {
  IconBolt,
  IconBus,
  IconCity,
  IconConcourse,
  IconContracts,
  IconEditRoute,
  IconLines,
  IconRecenter,
  IconResearch,
  IconUsers,
  IconWarning,
  IconWrench,
} from './Icons';
import { NetworkEditorTray } from './NetworkEditorTray';
import { Button, StatBar } from './kit';

export type EditorToolMode = 'add' | 'move' | 'route' | 'bend';

interface CommandConsoleProps {
  company: CompanyState;
  city: CityState;
  paused: boolean;
  networkDraft: NetworkDraft | null;
  networkDraftEval: NetworkDraftEvaluation | null;
  editorTool: EditorToolMode;
  snapToRoad: boolean;
  onChangeEditorTool: (tool: EditorToolMode) => void;
  onToggleSnapToRoad: () => void;
  readyContractsCount: number;
  onUpgrade: (stage: BottleneckStage) => void;
  onRepairAll: () => void;
  onFocusBrokenVehicle: () => void;
  onSurgeDown: () => void;
  onSurgeUp: () => void;
  onOpenEditor: (targetLineId?: string | 'new') => void;
  onSelectDraftTarget: (targetId: string | 'new') => void;
  onChangeDraftMode: (mode: TransitMode) => void;
  onChangeDraftCode: (code: string) => void;
  onChangeDraftColor: (hex: string) => void;
  onToggleDraftLoop: () => void;
  onResetDraftWaypoints: () => void;
  onRemoveDraftStopRef: (ref: string) => void;
  onClearDraft: () => void;
  onUnlockDistrict: (districtId: string) => void;
  onApplyDraft: () => void;
  onCloseEditor: () => void;
  onOpenLineDetails: (lineId: string) => void;
  onOpenStats: (tab: 'morale' | 'finance') => void;
  onOpenLines: () => void;
  onOpenResearch: () => void;
  onOpenContracts: () => void;
  onOpenDispatchers: () => void;
  onOpenCities: () => void;
}

function formatCompactPop(pop: number): string {
  if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(2)}M`;
  return `${Math.round(pop / 1000)}K`;
}

export function CommandConsole({
  company,
  city,
  paused,
  networkDraft,
  networkDraftEval,
  editorTool,
  snapToRoad,
  onChangeEditorTool,
  onToggleSnapToRoad,
  readyContractsCount,
  onUpgrade,
  onRepairAll,
  onFocusBrokenVehicle,
  onSurgeDown,
  onSurgeUp,
  onOpenEditor,
  onSelectDraftTarget,
  onChangeDraftMode,
  onChangeDraftCode,
  onChangeDraftColor,
  onToggleDraftLoop,
  onResetDraftWaypoints,
  onRemoveDraftStopRef,
  onClearDraft,
  onUnlockDistrict,
  onApplyDraft,
  onCloseEditor,
  onOpenLineDetails,
  onOpenStats,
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
    (d) => d.hired && d.cooldownRemainingSec <= 0 && d.activeRemainingSec <= 0
  ).length;

  const brokenCost = city.vehicles
    .filter((v) => v.brokenDown)
    .reduce((sum, v) => sum + getRepairCost(city, v.variantId), 0);

  if (networkDraft && networkDraftEval) {
    return (
      <section className="console-pane editor-active" aria-label="Plan and Build Editor">
        <NetworkEditorTray
          company={company}
          city={city}
          draft={networkDraft}
          evaluation={networkDraftEval}
          editorTool={editorTool}
          snapToRoad={snapToRoad}
          onChangeEditorTool={onChangeEditorTool}
          onToggleSnapToRoad={onToggleSnapToRoad}
          onSelectTargetLine={onSelectDraftTarget}
          onChangeMode={onChangeDraftMode}
          onChangeCode={onChangeDraftCode}
          onChangeColor={onChangeDraftColor}
          onToggleLoop={onToggleDraftLoop}
          onResetWaypoints={onResetDraftWaypoints}
          onRemoveStopRef={onRemoveDraftStopRef}
          onClearDraft={onClearDraft}
          onUnlockDistrict={onUnlockDistrict}
          onOpenLineDetails={onOpenLineDetails}
          onApply={onApplyDraft}
          onClose={onCloseEditor}
        />
      </section>
    );
  }

  const curCap = Math.round(46 * (1 + (city.concourseLevel - 1) * 0.2));
  const nextCap = Math.round(46 * (1 + city.concourseLevel * 0.2));
  const curSpd = (1 + (city.fleetLevel - 1) * 0.15).toFixed(2);
  const nextSpd = (1 + city.fleetLevel * 0.15).toFixed(2);
  const curHub = Math.round(48 * (1 + (city.hubLevel - 1) * 0.25));
  const nextHub = Math.round(48 * (1 + city.hubLevel * 0.25));

  const stages: Array<{
    key: BottleneckStage;
    label: string;
    fullTitle: string;
    rate: number;
    level: number;
    cost: number;
    delta: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'concourse',
      label: 'Platforms',
      fullTitle: 'Station Capacity',
      rate: concourseRate,
      level: city.concourseLevel,
      cost: getUpgradeCost('concourse', city.concourseLevel),
      delta: `${curCap}→${nextCap}`,
      icon: <IconConcourse size={12} />,
    },
    {
      key: 'fleet',
      label: 'Speed',
      fullTitle: 'Fleet Speed',
      rate: fleetRate,
      level: city.fleetLevel,
      cost: getUpgradeCost('fleet', city.fleetLevel),
      delta: `${curSpd}→${nextSpd}×`,
      icon: <IconBus size={12} />,
    },
    {
      key: 'hub',
      label: 'Hub',
      fullTitle: 'Hub Clearing',
      rate: hubRate,
      level: city.hubLevel,
      cost: getUpgradeCost('hub', city.hubLevel),
      delta: `${curHub}→${nextHub}/m`,
      icon: <IconRecenter size={12} />,
    },
  ];

  const surgePct = Math.round(city.surgeBoostPct ?? 0);
  const maxEnergy = getMaxSurgeEnergy(company);
  const energyFillPct = Math.max(0, Math.min(100, (city.surgeEnergy / Math.max(1, maxEnergy)) * 100));
  const fareBreakdown = getGlobalFareBreakdown(city, company);
  const fareMult = fareBreakdown.totalMult;
  const popStr = formatCompactPop(city.population ?? 120000);
  const tourismPct = Math.round(city.tourismIndex ?? 25);
  const trafficPct = Math.round(city.trafficIndex ?? 45);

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
          <Button
            variant="danger"
            size="sm"
            icon={<IconWrench size={13} />}
            onClick={onRepairAll}
          >
            {brokenCost === 0 ? 'Free Tow' : `Fix ${formatMoney(brokenCost)}`}
          </Button>
        </div>
      )}

      {/* Slim 1-row City Upgrade Strip */}
      <div className="stage-strip" aria-label="City upgrades">
        {stages.map((st) => {
          const isBottleneck = bottleneckStage === st.key;
          const canAfford = city.cash >= st.cost;
          const barPct = Math.max(10, Math.min(100, Math.round((st.rate / maxRate) * 100)));
          return (
            <div
              key={st.key}
              className={`stage-mini ${isBottleneck ? 'is-bottleneck' : ''}`}
              title={`${st.fullTitle} Lv ${st.level} (${st.delta}) — ${Math.round(st.rate)} riders/m`}
            >
              <div className="stage-mini-top">
                <span className="stage-mini-label">
                  {st.icon}
                  {st.label}
                </span>
                <span className="mono">L{st.level}</span>
              </div>
              <div className="stage-mini-effect mono">
                {st.delta}{isBottleneck ? ' · Slow' : ''}
              </div>
              <StatBar
                pct={barPct}
                height={4}
                color={isBottleneck ? 'var(--signal-amber)' : 'var(--signal-cyan)'}
              />
              <button
                id={`upgrade-${st.key}-btn`}
                type="button"
                className={`stage-mini-btn ${canAfford ? 'ready' : ''}`}
                disabled={!canAfford}
                onClick={() => onUpgrade(st.key)}
              >
                {formatMoney(st.cost)}
              </button>
            </div>
          );
        })}
      </div>

      {/* Compact clickable City Pulse bar (Pop, Tourism, Traffic, Fare Mult) */}
      <button
        id="city-pulse-bar"
        type="button"
        className="city-pulse-bar"
        onClick={() => onOpenStats('morale')}
        title="Open City Stats, Happiness breakdown & Fare tuning"
        aria-label="City Pulse stats"
      >
        <div className="pulse-cell">
          <span className="pulse-label">Pop</span>
          <span className="pulse-val mono">{popStr}</span>
        </div>
        <div className="pulse-cell">
          <span className="pulse-label">Tourism</span>
          <span className="pulse-val mono" style={{ color: 'var(--signal-gold)' }}>{tourismPct}%</span>
        </div>
        <div className="pulse-cell">
          <span className="pulse-label">Traffic</span>
          <span
            className="pulse-val mono"
            style={{ color: trafficPct >= 65 ? 'var(--signal-crimson)' : trafficPct >= 48 ? 'var(--signal-amber)' : 'var(--signal-emerald)' }}
          >
            {trafficPct}%
          </span>
        </div>
        <div className="pulse-cell">
          <span className="pulse-label">Fares</span>
          <span className="pulse-val mono" style={{ color: 'var(--signal-cyan)' }}>{fareMult.toFixed(2)}x</span>
        </div>
      </button>

      <button
        id="surge-dispatch-btn"
        type="button"
        className={`surge-bar ${city.surgeHolding ? 'holding' : ''} ${paused ? 'is-paused' : ''}`}
        disabled={paused}
        onPointerDown={(e) => {
          if (paused) return;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic events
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
        title={paused ? 'Resume simulation to boost' : 'Hold button or Spacebar to boost speed, hub clearing, and fare income'}
      >
        <div className="surge-fill" style={{ width: `${energyFillPct}%` }} />
        <div className="surge-content">
          <span className="surge-left">
            <IconBolt size={16} strokeWidth={2.5} />
            {paused
              ? 'Simulation Paused'
              : city.surgeHolding
                ? surgePct > 0
                  ? 'Boosting Fleet & Fares...'
                  : 'Spinning up...'
                : 'Hold to Boost'}
            {!paused && <span className="desktop-kbd-hint">Space</span>}
          </span>
          <span className="surge-mult">+{surgePct}%</span>
        </div>
      </button>

      <nav className="action-dock" aria-label="Primary actions">
        <button
          id="dock-build-btn"
          type="button"
          className="dock-btn primary"
          onClick={() => onOpenEditor(city.lines[0]?.id ?? 'new')}
          title="Open Plan & Build Editor (B)"
        >
          <IconEditRoute size={17} strokeWidth={2.3} />
          <span>Build</span>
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
          {company.blueprints > 0 && (
            <span className="dock-badge" style={{ background: 'var(--signal-cyan)', color: '#031A26' }}>
              {company.blueprints}
            </span>
          )}
          <IconResearch size={17} strokeWidth={2.1} />
          <span>Research</span>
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
          <span>Contracts</span>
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
          <span>Staff</span>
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
