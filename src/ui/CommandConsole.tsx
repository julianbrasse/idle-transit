import {
  MODE_META,
  MODE_ORDER,
  UPGRADE_COSTS,
  roundNiceCost,
} from '../sim/catalog';
import {
  formatMoney,
  getMaxSurgeEnergy,
  getNewLineCost,
  getRepairCost,
  getUpgradeCost,
} from '../sim/engine';
import type {
  BottleneckStage,
  CityState,
  CompanyState,
  DraftLineStop,
  PlacementEvaluation,
  TransitLineState,
  TransitMode,
} from '../sim/types';
import {
  IconBolt,
  IconBus,
  IconCheck,
  IconCity,
  IconClose,
  IconConcourse,
  IconContracts,
  IconLines,
  IconLock,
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
  ModeIcon,
} from './Icons';
import { Button, ColorSwatchPicker, SegmentedTabs, StatBar } from './kit';

interface CommandConsoleProps {
  company: CompanyState;
  city: CityState;
  placementMode: boolean;
  createTab: 'station' | 'line';
  placementLineId?: string;
  relocatingStationName: string | null;
  placementEval: PlacementEvaluation | null;
  draftLineMode: TransitMode;
  draftLineCode: string;
  draftLineColor: string;
  draftLineStops: DraftLineStop[];
  routeEditLine: TransitLineState | null;
  readyContractsCount: number;
  onUpgrade: (stage: BottleneckStage) => void;
  onRepairAll: () => void;
  onFocusBrokenVehicle: () => void;
  onSurgeDown: () => void;
  onSurgeUp: () => void;
  onEnterPlacement: (tab?: 'station' | 'line') => void;
  onChangeCreateTab: (tab: 'station' | 'line') => void;
  onSelectPlacementLine: (lineId: string) => void;
  onUnlockDistrict: (districtId: string) => void;
  onCancelPlacement: () => void;
  onConfirmPlacement: () => void;
  onChangeDraftLineMode: (mode: TransitMode) => void;
  onChangeDraftLineCode: (code: string) => void;
  onChangeDraftLineColor: (hex: string) => void;
  onRemoveDraftStop: (index: number) => void;
  onClearDraftStops: () => void;
  onLaunchDraftLine: () => void;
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
  company,
  city,
  placementMode,
  createTab,
  placementLineId,
  relocatingStationName,
  placementEval,
  draftLineMode,
  draftLineCode,
  draftLineColor,
  draftLineStops,
  routeEditLine,
  readyContractsCount,
  onUpgrade,
  onRepairAll,
  onFocusBrokenVehicle,
  onSurgeDown,
  onSurgeUp,
  onEnterPlacement,
  onChangeCreateTab,
  onSelectPlacementLine,
  onUnlockDistrict,
  onCancelPlacement,
  onConfirmPlacement,
  onChangeDraftLineMode,
  onChangeDraftLineCode,
  onChangeDraftLineColor,
  onRemoveDraftStop,
  onClearDraftStops,
  onLaunchDraftLine,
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
    (d) => d.hired && d.cooldownRemainingSec <= 0 && d.activeRemainingSec <= 0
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
                  Editing {routeEditLine.code}
                </div>
                <div className="placement-meta">
                  Tap stations to toggle · Drag stop to connect · Drag handles to bend
                </div>
              </div>
            </div>
            <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              {routeEditLine.stopIds.length} stops
              {routeEditLine.isLoop ? ' · LOOP' : ''}
            </div>
          </div>

          <div className="placement-actions">
            <Button
              id="route-edit-details-btn"
              variant="surface"
              size="sm"
              icon={<IconSliders size={14} />}
              onClick={() => onOpenLineDetails(routeEditLine.id)}
              title="Open line upgrades, fleet & fare details"
            >
              Details
            </Button>
            <Button
              id="route-edit-loop-btn"
              variant={routeEditLine.isLoop ? 'accent' : 'surface'}
              size="sm"
              icon={<IconLoop size={14} />}
              disabled={!routeEditLine.isLoop && !canLoop}
              onClick={onToggleLoop}
              title={canLoop ? 'Toggle closed circle loop' : 'Need 3+ stops to loop'}
            >
              {routeEditLine.isLoop ? 'Loop On' : 'Loop'}
            </Button>
            <Button
              id="route-edit-reset-btn"
              variant="surface"
              size="sm"
              icon={<IconReset size={14} />}
              disabled={customBendCount === 0}
              onClick={onResetRouteWaypoints}
            >
              Reset
            </Button>
            <Button
              id="route-edit-add-stop-btn"
              variant="surface"
              size="sm"
              icon={<IconPlus size={14} />}
              onClick={onAddStopOnEditedLine}
            >
              Stop
            </Button>
            <Button
              id="route-edit-done-btn"
              variant="primary"
              size="sm"
              icon={<IconCheck size={15} />}
              onClick={onExitRouteEdit}
            >
              Done
            </Button>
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
    const isMoving = Boolean(relocatingStationName);
    const ev = placementEval;
    const activeLineId = placementLineId ?? ev?.targetLineId ?? city.lines[0]?.id;
    const unlockedTech = MODE_ORDER.filter((m) =>
      (company.unlockedTechModes ?? ['bus']).includes(m)
    );
    const draftLineFee = getNewLineCost(city, draftLineMode);
    const draftNewStopsCount = draftLineStops.filter((s) => !s.stationId).length;
    let draftNewStopsCost = 0;
    for (let i = 0; i < draftNewStopsCount; i++) {
      draftNewStopsCost += roundNiceCost(
        UPGRADE_COSTS.stationBase *
          Math.pow(UPGRADE_COSTS.stationScale, city.stationsPlacedCount + i)
      );
    }
    const draftTotalCost = draftLineFee + draftNewStopsCost;
    const prefix = MODE_META[draftLineMode].codePrefix;
    const cleanNum = draftLineCode.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 4);
    const previewCode = cleanNum
      ? cleanNum.startsWith(prefix)
        ? cleanNum
        : `${prefix}${cleanNum}`
      : `${prefix}${city.lines.filter((l) => l.mode === draftLineMode).length + 1}`;
    const canLaunchDraft =
      draftLineStops.length >= 2 && city.cash >= draftTotalCost;

    return (
      <section className="console-pane" aria-label="Create Station or Line Controls">
        <div className="placement-tray">
          {!isMoving && (
            <SegmentedTabs
              idPrefix="create-tab"
              value={createTab}
              onChange={onChangeCreateTab}
              options={[
                { id: 'station', label: '+ Station', icon: <IconStation size={13} /> },
                { id: 'line', label: '+ New Line', icon: <IconLines size={13} /> },
              ]}
            />
          )}

          {isMoving || createTab === 'station' ? (
            <>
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
                        ? `+${ev.effectiveDemandPerMin}/min · Stops ${ev.stopCountAfter}/${ev.maxStops} · Drag pin to refine`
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
                      color: ev.valid
                        ? 'var(--signal-cyan)'
                        : ev.lockedDistrictId
                          ? 'var(--signal-gold)'
                          : 'var(--signal-crimson)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {ev.lockedDistrictId && ev.lockedDistrictCost
                      ? formatMoney(ev.lockedDistrictCost)
                      : ev.cost === 0
                        ? 'FREE'
                        : formatMoney(ev.cost)}
                  </div>
                )}
              </div>

              <div className="placement-actions">
                <Button
                  id="cancel-placement-btn"
                  variant="surface"
                  icon={<IconClose size={16} />}
                  onClick={onCancelPlacement}
                >
                  Cancel
                </Button>
                {ev?.lockedDistrictId && ev.lockedDistrictCost ? (
                  <Button
                    id="unlock-district-placement-btn"
                    variant="accent"
                    icon={<IconLock size={15} />}
                    disabled={city.cash < ev.lockedDistrictCost}
                    onClick={() => onUnlockDistrict(ev.lockedDistrictId!)}
                  >
                    Unlock {ev.districtName} ({formatMoney(ev.lockedDistrictCost)})
                  </Button>
                ) : (
                  <Button
                    id="confirm-placement-btn"
                    variant="primary"
                    icon={isMoving ? <IconMove size={16} /> : <IconStation size={16} />}
                    disabled={!ev || !ev.valid}
                    onClick={onConfirmPlacement}
                  >
                    {isMoving ? 'Move Here' : 'Build Station'}
                  </Button>
                )}
              </div>

              <div className="placement-desktop-guide">
                <span className="section-label">How Placement Works</span>
                <div>Warm glowing heat zones highlight uncovered high-demand districts.</div>
                <div>Locked outer districts can be chartered directly from the map or City Status.</div>
                <div>Bus/Tram snap near streets; Ferry snaps to harbor piers; Cable/Rail span freely.</div>
              </div>
            </>
          ) : (
            <div className="draft-line-form" id="create-line-tray">
              <div className="draft-mode-row" aria-label="Select mode for new line">
                {unlockedTech.map((m) => {
                  const selected = m === draftLineMode;
                  return (
                    <button
                      key={m}
                      id={`draft-mode-${m}`}
                      type="button"
                      className={`line-toggle-chip ${selected ? 'active' : ''}`}
                      style={
                        selected
                          ? { borderColor: MODE_META[m].color, background: `${MODE_META[m].color}28`, color: 'var(--text-primary)' }
                          : undefined
                      }
                      onClick={() => onChangeDraftLineMode(m)}
                    >
                      <ModeIcon mode={m} size={13} />
                      {MODE_META[m].shortLabel}
                    </button>
                  );
                })}
                <Button
                  variant="surface"
                  size="sm"
                  icon={<IconResearch size={12} />}
                  onClick={onOpenResearch}
                >
                  Unlock More
                </Button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  className="route-code"
                  style={{ background: draftLineColor, minWidth: 36, textAlign: 'center' }}
                >
                  {previewCode}
                </span>
                <input
                  id="draft-line-code-input"
                  type="text"
                  className="draft-code-input"
                  maxLength={4}
                  value={draftLineCode}
                  placeholder={previewCode}
                  onChange={(e) => onChangeDraftLineCode(e.target.value)}
                  aria-label="Line code number"
                />
                <span style={{ fontSize: 11, color: 'var(--text-secondary)', flex: 1, minWidth: 120 }}>
                  Tap stations or map to add 2+ stops ({draftLineStops.length} picked)
                </span>
              </div>

              <ColorSwatchPicker
                compact
                value={draftLineColor}
                onChange={onChangeDraftLineColor}
                idPrefix="draft-color"
              />

              <div className="draft-stops-chips">
                {draftLineStops.length === 0 ? (
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    No stops selected yet — click existing stations or open land on the map.
                  </span>
                ) : (
                  draftLineStops.map((ds, idx) => {
                    const label = ds.stationId
                      ? city.stations.find((s) => s.id === ds.stationId)?.name ?? `Stop ${idx + 1}`
                      : `New Stop ${idx + 1}`;
                    return (
                      <button
                        key={`${idx}-${ds.stationId ?? ds.pos.x}`}
                        type="button"
                        className="line-toggle-chip"
                        onClick={() => onRemoveDraftStop(idx)}
                        title="Remove stop from draft"
                      >
                        <span className="mono" style={{ fontWeight: 900 }}>{idx + 1}</span>
                        <span>{label.slice(0, 14)}</span>
                        <IconClose size={11} />
                      </button>
                    );
                  })
                )}
                {draftLineStops.length > 0 && (
                  <Button variant="surface" size="sm" onClick={onClearDraftStops}>
                    Clear
                  </Button>
                )}
              </div>

              <div className="placement-actions">
                <Button
                  id="cancel-draft-line-btn"
                  variant="surface"
                  icon={<IconClose size={15} />}
                  onClick={onCancelPlacement}
                >
                  Cancel
                </Button>
                <Button
                  id="launch-draft-line-btn"
                  variant="primary"
                  icon={<IconCheck size={15} />}
                  disabled={!canLaunchDraft}
                  onClick={onLaunchDraftLine}
                >
                  Launch {previewCode} ({formatMoney(draftTotalCost)})
                </Button>
              </div>
            </div>
          )}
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
    effect: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'concourse',
      label: 'Concourse',
      rate: concourseRate,
      level: city.concourseLevel,
      cost: getUpgradeCost('concourse', city.concourseLevel),
      effect: '+20% Cap',
      icon: <IconConcourse size={12} />,
    },
    {
      key: 'fleet',
      label: 'Fleet',
      rate: fleetRate,
      level: city.fleetLevel,
      cost: getUpgradeCost('fleet', city.fleetLevel),
      effect: '+15% Spd',
      icon: <IconBus size={12} />,
    },
    {
      key: 'hub',
      label: 'Hub',
      rate: hubRate,
      level: city.hubLevel,
      cost: getUpgradeCost('hub', city.hubLevel),
      effect: '+25% Hub',
      icon: <IconRecenter size={12} />,
    },
  ];

  const surgePct = Math.round(city.surgeBoostPct ?? 0);
  const maxEnergy = getMaxSurgeEnergy(company);
  const energyFillPct = Math.max(0, Math.min(100, (city.surgeEnergy / Math.max(1, maxEnergy)) * 100));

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

      {/* Slim 1-row City Upgrade Strip (3A) */}
      <div className="stage-strip" aria-label="City upgrades">
        {stages.map((st) => {
          const isBottleneck = bottleneckStage === st.key;
          const canAfford = city.cash >= st.cost;
          const barPct = Math.max(10, Math.min(100, Math.round((st.rate / maxRate) * 100)));
          return (
            <div
              key={st.key}
              className={`stage-mini ${isBottleneck ? 'is-bottleneck' : ''}`}
              title={`${st.label} Lv ${st.level} (${st.effect}) — ${Math.round(st.rate)} riders/m`}
            >
              <div className="stage-mini-top">
                <span className="stage-mini-label">
                  {st.icon}
                  {st.label}
                </span>
                <span className="mono">L{st.level}</span>
              </div>
              <div className="stage-mini-effect">
                {isBottleneck ? 'Bottleneck' : st.effect} · {Math.round(st.rate)}/m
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

      <button
        id="surge-dispatch-btn"
        type="button"
        className={`surge-bar ${city.surgeHolding ? 'holding' : ''}`}
        onPointerDown={(e) => {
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
        title="Hold button or Spacebar to boost speed, hub clearing, and fare income"
      >
        <div className="surge-fill" style={{ width: `${energyFillPct}%` }} />
        <div className="surge-content">
          <span className="surge-left">
            <IconBolt size={16} strokeWidth={2.5} />
            {city.surgeHolding
              ? surgePct > 0
                ? 'Boosting Fleet & Fares...'
                : 'Spinning up...'
              : 'Hold to Boost'}
            <span className="desktop-kbd-hint">Space</span>
          </span>
          <span className="surge-mult">+{surgePct}%</span>
        </div>
      </button>

      <nav className="action-dock" aria-label="Primary actions">
        <button
          id="dock-create-btn"
          type="button"
          className="dock-btn primary"
          onClick={() => onEnterPlacement('station')}
        >
          <IconPlus size={17} strokeWidth={2.4} />
          <span>Create</span>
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
