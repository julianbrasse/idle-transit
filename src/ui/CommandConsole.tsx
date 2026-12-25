import { useState } from 'react';
import {
  MAX_VARIANT_RANK,
  MODE_META,
  getStarterUnlockedVariantIds,
  getVariantUpgradeCost,
  getVariantsForMode,
} from '../sim/catalog';
import {
  formatMoney,
  getGlobalFareBreakdown,
  getMaxSurgeEnergy,
  getRepairCost,
  getStationLevelUpgradeCost,
  getUpgradeCost,
  getVariantEffectiveStats,
  isDepotsUnlocked,
} from '../sim/engine';
import type {
  BottleneckStage,
  CityState,
  CompanyState,
  NetworkDraft,
  NetworkDraftEvaluation,
  ServiceSchedule,
  TransitMode,
} from '../sim/types';
import {
  IconBolt,
  IconBus,
  IconCheck,
  IconCity,
  IconConcourse,
  IconContracts,
  IconTrash,
  IconEditRoute,
  IconLines,
  IconLock,
  IconPlus,
  IconRecenter,
  IconRename,
  IconResearch,
  IconUsers,
  IconWarning,
  IconWrench,
} from './Icons';
import { LineDetailsPanel } from './LineDetailsPanel';
import { NetworkEditorTray } from './NetworkEditorTray';
import { Badge, Button, SegmentedTabs, StatBar } from './kit';

interface CommandConsoleProps {
  company: CompanyState;
  city: CityState;
  paused: boolean;
  networkDraft: NetworkDraft | null;
  networkDraftEval: NetworkDraftEvaluation | null;
  snapToRoad: boolean;
  selectedStationId: string | null;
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
  onBuyVehicle: (lineId: string) => void;
  onSellVehicle: (lineId: string) => void;
  onUpgradeLine: (lineId: string, kind: 'capacity' | 'lanes' | 'depot') => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
  onUnlockVariant: (variantId: string) => void;
  onUpgradeVariant: (variantId: string) => void;
  onToggleLoop: (lineId: string) => void;
  onSetLineCode: (lineId: string, code: string) => void;
  onSetLineColor: (lineId: string, hex: string) => void;
  onReorderStop: (lineId: string, fromIdx: number, toIdx: number) => void;
  onRemoveStop: (lineId: string, stationId: string) => void;
  onChangeLineMode: (lineId: string, mode: TransitMode) => void;
  onSetLineSchedule?: (lineId: string, schedule: ServiceSchedule) => void;
  onFocusStation: (stationId: string) => void;
  onRenameStation: (stationId: string, name: string) => void;
  onBoostStation: (stationId: string) => void;
  onDeleteStation: (stationId: string) => void;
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
  snapToRoad,
  selectedStationId,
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
  onBuyVehicle,
  onSellVehicle,
  onUpgradeLine,
  onSelectVariant,
  onUnlockVariant,
  onUpgradeVariant,
  onToggleLoop,
  onSetLineCode,
  onSetLineColor,
  onReorderStop,
  onRemoveStop,
  onChangeLineMode,
  onSetLineSchedule,
  onFocusStation,
  onRenameStation,
  onBoostStation,
  onDeleteStation,
  onOpenStats,
  onOpenLines,
  onOpenResearch,
  onOpenContracts,
  onOpenDispatchers,
  onOpenCities,
}: CommandConsoleProps) {
  const [editorTab, setEditorTab] = useState<'line' | 'stations'>('line');
  const [renamingStationId, setRenamingStationId] = useState<string | null>(null);
  const [stationNameDraft, setStationNameDraft] = useState('');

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
    const editingLine =
      networkDraft.targetLineId !== 'new'
        ? city.lines.find((l) => l.id === networkDraft.targetLineId) ?? null
        : null;
    const activeTab: 'line' | 'stations' = editingLine ? editorTab : 'stations';
    const routeStopSet = new Set(networkDraft.stopRefs);
    const sortedStations = [...city.stations].sort((a, b) => {
      const aSel = a.id === selectedStationId ? 1 : 0;
      const bSel = b.id === selectedStationId ? 1 : 0;
      if (aSel !== bSel) return bSel - aSel;
      const aOn = routeStopSet.has(a.id) ? 1 : 0;
      const bOn = routeStopSet.has(b.id) ? 1 : 0;
      if (aOn !== bOn) return bOn - aOn;
      if (a.isHub !== b.isHub) return a.isHub ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    const unlockedVariantSet = new Set(company.unlockedVariantIds ?? getStarterUnlockedVariantIds());
    const newLineVariants = getVariantsForMode(networkDraft.mode);
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

    const saveStationName = (stationId: string) => {
      const clean = stationNameDraft.trim();
      if (clean) onRenameStation(stationId, clean);
      setRenamingStationId(null);
    };

    return (
      <section className="console-pane editor-active" aria-label="Plan and Build Editor">
        <NetworkEditorTray
          company={company}
          city={city}
          draft={networkDraft}
          evaluation={networkDraftEval}
          snapToRoad={snapToRoad}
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

        <div className="desktop-editor-details" id="desktop-editor-details">
          {editingLine && (
            <SegmentedTabs
              idPrefix="desktop-editor-tab"
              value={activeTab}
              onChange={setEditorTab}
              options={[
                { id: 'line', label: `${editingLine.code} Details` },
                { id: 'stations', label: `Stations (${city.stations.length})` },
              ]}
            />
          )}

          {editingLine && activeTab === 'line' && (
            <LineDetailsPanel
              company={company}
              city={city}
              line={editingLine}
              hideIdentityControls
              onBuyVehicle={onBuyVehicle}
              onSellVehicle={onSellVehicle}
              onUpgradeLine={onUpgradeLine}
              onSelectVariant={onSelectVariant}
              onUnlockVariant={onUnlockVariant}
              onUpgradeVariant={onUpgradeVariant}
              onToggleLoop={onToggleLoop}
              onSetLineCode={onSetLineCode}
              onSetLineColor={onSetLineColor}
              onReorderStop={onReorderStop}
              onRemoveStop={onRemoveStop}
              onChangeLineMode={onChangeLineMode}
              onSetLineSchedule={onSetLineSchedule}
              onFocusStation={onFocusStation}
              onOpenFares={() => onOpenStats('finance')}
            />
          )}

          {!editingLine && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="section-label">
                {MODE_META[networkDraft.mode].shortLabel} Fleet Models
              </div>
              <div className="variant-list">
                {newLineVariants.map((v) => {
                  const isUnlocked = v.starterUnlocked || unlockedVariantSet.has(v.id);
                  const stats = getVariantEffectiveStats(v, company);
                  const upgMaxed = stats.rank >= MAX_VARIANT_RANK;
                  const upgCost = getVariantUpgradeCost(v, stats.rank);
                  const canUnlock =
                    !isUnlocked &&
                    company.blueprints >= v.unlockBlueprints &&
                    city.cash >= v.unlockCash;
                  return (
                    <div
                      key={v.id}
                      className={`variant-card ${!isUnlocked ? 'locked' : ''}`}
                    >
                      <div className="panel-row">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 5 }}>
                            {!isUnlocked && <IconLock size={12} style={{ color: 'var(--signal-gold)' }} />}
                            <span>{v.name}</span>
                            {isUnlocked && (
                              <Badge tone="cyan">Mk {ROMAN[stats.rank] ?? stats.rank + 1}</Badge>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {v.manufacturer} · {stats.capacity} cap · {stats.speedMult.toFixed(2)}× spd · {v.maxStops} stops
                          </div>
                        </div>
                        {isUnlocked ? (
                          <Button
                            variant={!upgMaxed && city.cash >= upgCost ? 'accent' : 'surface'}
                            size="sm"
                            disabled={upgMaxed || city.cash < upgCost}
                            onClick={() => onUpgradeVariant(v.id)}
                          >
                            {upgMaxed ? 'MAX' : formatMoney(upgCost)}
                          </Button>
                        ) : (
                          <Button
                            variant={canUnlock ? 'accent' : 'surface'}
                            size="sm"
                            disabled={!canUnlock}
                            onClick={() => onUnlockVariant(v.id)}
                          >
                            {v.unlockBlueprints}BP+{formatMoney(v.unlockCash)}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'stations' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="section-label">
                Stations ({city.stations.length})
              </div>
              <div className="editor-station-list">
                {sortedStations.map((st) => {
                  const isSel = st.id === selectedStationId;
                  const onLine = routeStopSet.has(st.id);
                  const stLvl = st.localBoostLevel ?? 0;
                  const expandCost = getStationLevelUpgradeCost(st);
                  const canDelete = !st.isHub && !st.isInternationalGateway;
                  const fillPct = Math.round((st.queue / Math.max(1, st.capacity)) * 100);
                  return (
                    <div
                      key={st.id}
                      className={`editor-station-row ${isSel ? 'is-selected' : ''}`}
                    >
                      <div className="editor-station-top">
                        {renamingStationId === st.id ? (
                          <>
                            <input
                              type="text"
                              className="editor-station-rename-input"
                              value={stationNameDraft}
                              maxLength={28}
                              onChange={(e) => setStationNameDraft(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && saveStationName(st.id)}
                              autoFocus
                            />
                            <button
                              type="button"
                              className="seq-btn"
                              onClick={() => saveStationName(st.id)}
                              aria-label="Save station name"
                            >
                              <IconCheck size={13} />
                            </button>
                          </>
                        ) : (
                          <>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontWeight: 800, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                <span>{st.name}</span>
                                {st.isHub && <Badge tone="cyan">Hub</Badge>}
                                {st.isInternationalGateway && <Badge tone="gold">Gateway</Badge>}
                                {onLine && !st.isHub && <Badge tone="emerald">On Line</Badge>}
                              </div>
                              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                {Math.round(st.queue)}/{st.capacity} ({fillPct}%) · Lv {stLvl}/8
                              </div>
                            </div>
                            <button
                              type="button"
                              className="seq-btn"
                              onClick={() => {
                                setStationNameDraft(st.name);
                                setRenamingStationId(st.id);
                              }}
                              title="Rename station"
                              aria-label={`Rename ${st.name}`}
                            >
                              <IconRename size={12} />
                            </button>
                          </>
                        )}
                      </div>
                      <div className="editor-station-actions">
                        <Button
                          variant="surface"
                          size="sm"
                          icon={<IconRecenter size={12} />}
                          onClick={() => onFocusStation(st.id)}
                        >
                          Pan
                        </Button>
                        {!st.isHub && (
                          <Button
                            variant={stLvl < 8 && city.cash >= expandCost ? 'primary' : 'surface'}
                            size="sm"
                            icon={<IconPlus size={12} />}
                            disabled={stLvl >= 8 || city.cash < expandCost}
                            onClick={() => onBoostStation(st.id)}
                          >
                            {stLvl >= 8 ? 'MAX' : `Lv ${stLvl + 1} (${formatMoney(expandCost)})`}
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="danger"
                            size="sm"
                            icon={<IconTrash size={12} />}
                            onClick={() => onDeleteStation(st.id)}
                            aria-label={`Delete ${st.name}`}
                          >
                            Del
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  const curCapPct = Math.round((city.concourseLevel - 1) * 25);
  const nextCapPct = Math.round(city.concourseLevel * 25);
  const curSpdMult = Math.pow(1.12, city.fleetLevel - 1).toFixed(2);
  const nextSpdMult = Math.pow(1.12, city.fleetLevel).toFixed(2);
  const curHubPct = Math.round((city.hubLevel - 1) * 30);
  const nextHubPct = Math.round(city.hubLevel * 30);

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
      fullTitle: 'Station Platforms (+25% Cap · +8% Fares/lv)',
      rate: concourseRate,
      level: city.concourseLevel,
      cost: getUpgradeCost('concourse', city.concourseLevel),
      delta: `+${curCapPct}→${nextCapPct}% · +8%$`,
      icon: <IconConcourse size={12} />,
    },
    {
      key: 'fleet',
      label: 'Speed',
      fullTitle: 'Fleet Speed (×1.12 Speed · -5% Dwell/lv)',
      rate: fleetRate,
      level: city.fleetLevel,
      cost: getUpgradeCost('fleet', city.fleetLevel),
      delta: `${curSpdMult}→${nextSpdMult}×`,
      icon: <IconBus size={12} />,
    },
    {
      key: 'hub',
      label: 'Hub',
      fullTitle: 'Hub Clearing (+30% Clear · +5% Transfer/lv)',
      rate: hubRate,
      level: city.hubLevel,
      cost: getUpgradeCost('hub', city.hubLevel),
      delta: `+${curHubPct}→${nextHubPct}%`,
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
  const depotsOpen = isDepotsUnlocked(company, city);
  const upkeepPerSec = city.telemetry.maintenancePerSec ?? 0;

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
        {depotsOpen && (
          <div className="pulse-cell" title="Revenue-capped active upkeep (always $0 offline)">
            <span className="pulse-label">Upkeep</span>
            <span className="pulse-val mono" style={{ color: 'var(--signal-amber)' }}>
              -${upkeepPerSec.toFixed(1)}/s
            </span>
          </div>
        )}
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
