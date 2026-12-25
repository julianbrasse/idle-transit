import { useState } from 'react';
import {
  MODE_META,
  MODE_ORDER,
  getVariantById,
} from '../sim/catalog';
import {
  formatMoney,
  getCityDepotCapacity,
  getLineTicketFare,
  getLineTrafficSpeedMult,
  getLineVehicleCap,
} from '../sim/engine';
import type {
  CityState,
  CompanyState,
  DayPeriod,
  ScheduleFrequency,
  SchedulePresetId,
  TransitMode,
} from '../sim/types';
import {
  IconDown,
  IconEditRoute,
  IconLines,
  IconPlus,
  IconUp,
  ModeIcon,
} from './Icons';
import { LineDetailsPanel } from './LineDetailsPanel';
import { Badge, Button, IconButton, Modal, StatBar } from './kit';

interface LinesModalProps {
  company: CompanyState;
  city: CityState;
  initialExpandedLineId?: string | null;
  onClose: () => void;
  onOpenFares?: () => void;
  onOpenResearch?: () => void;
  onBuyVehicle: (lineId: string) => void;
  onSellVehicle: (lineId: string) => void;
  onRecallVehicle?: (vehicleId: string) => void;
  onServiceTrack?: (lineId: string) => void;
  onSetAutoRecall?: (lineId: string, pct: number) => void;
  onSetNightFareSurcharge?: (lineId: string, pct: number) => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
  onUnlockVariant: (variantId: string) => void;
  onUpgradeVariant: (variantId: string) => void;
  onPlaceOnLine: (lineId: string) => void;
  onCreateNewLine: () => void;
  onEditLineRoute: (lineId: string) => void;
  onStartBuildDepot?: (mode?: TransitMode) => void;
  onToggleLoop: (lineId: string) => void;
  onSetLineCode: (lineId: string, code: string) => void;
  onSetLineColor: (lineId: string, hex: string) => void;
  onReorderStop: (lineId: string, fromIdx: number, toIdx: number) => void;
  onRemoveStop: (lineId: string, stationId: string) => void;
  onChangeLineMode: (lineId: string, mode: TransitMode) => void;
  onSetLineSchedulePreset?: (lineId: string, presetId: SchedulePresetId) => void;
  onSetLinePeriodFrequency?: (lineId: string, period: DayPeriod, freq: ScheduleFrequency) => void;
  onOpenResearchModes?: () => void;
  onFocusStation?: (stationId: string) => void;
}

export function LinesModal({
  company,
  city,
  initialExpandedLineId = null,
  onClose,
  onOpenFares,
  onOpenResearch,
  onBuyVehicle,
  onSellVehicle,
  onRecallVehicle,
  onServiceTrack,
  onSetAutoRecall,
  onSetNightFareSurcharge,
  onSelectVariant,
  onUnlockVariant,
  onUpgradeVariant,
  onPlaceOnLine,
  onCreateNewLine,
  onEditLineRoute,
  onStartBuildDepot,
  onToggleLoop,
  onSetLineCode,
  onSetLineColor,
  onReorderStop,
  onRemoveStop,
  onChangeLineMode,
  onSetLineSchedulePreset,
  onSetLinePeriodFrequency,
  onOpenResearchModes,
  onFocusStation,
}: LinesModalProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    initialExpandedLineId ?? null
  );
  const [filterMode, setFilterMode] = useState<'all' | TransitMode>('all');

  const unlockedModes = MODE_ORDER.filter((m) =>
    (company.unlockedTechModes ?? ['bus']).includes(m)
  );
  const visibleLines =
    filterMode === 'all' ? city.lines : city.lines.filter((l) => l.mode === filterMode);
  const totalDepotBays = getCityDepotCapacity(city, company);
  const depotCount = city.depots?.length ?? 0;

  return (
    <Modal
      id="lines-modal"
      title="Lines & Fleet"
      icon={<IconLines size={18} />}
      onClose={onClose}
      closeLabel="Close Lines"
      headerRight={
        <>
          <Badge tone={city.vehicles.length > totalDepotBays ? 'coral' : 'cyan'}>
            {depotCount} Depots · {city.vehicles.length}/{totalDepotBays} bays
          </Badge>
          {onOpenFares && (
            <Button variant="surface" size="sm" onClick={onOpenFares}>
              Fares
            </Button>
          )}
        </>
      }
    >
      {/* Mode Filter Bar */}
      <div className="lines-filter-row" role="tablist" aria-label="Filter lines by mode">
        <button
          id="lines-filter-all"
          type="button"
          className={`line-toggle-chip ${filterMode === 'all' ? 'active' : ''}`}
          onClick={() => setFilterMode('all')}
        >
          All ({city.lines.length})
        </button>
        {unlockedModes.map((m) => {
          const count = city.lines.filter((l) => l.mode === m).length;
          const active = filterMode === m;
          return (
            <button
              key={m}
              id={`lines-filter-${m}`}
              type="button"
              className={`line-toggle-chip ${active ? 'active' : ''}`}
              style={
                active
                  ? { borderColor: MODE_META[m].color, background: `${MODE_META[m].color}22` }
                  : undefined
              }
              onClick={() => setFilterMode(m)}
            >
              <ModeIcon mode={m} size={13} />
              {MODE_META[m].shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {visibleLines.length === 0 && (
        <div
          className="panel-block"
          style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}
        >
          No {filterMode === 'all' ? '' : MODE_META[filterMode].shortLabel} lines open yet.
        </div>
      )}

      {visibleLines.map((line) => {
        const isExpanded = expandedId === line.id;
        const activeVar = getVariantById(line.variantId);
        const vehicles = city.vehicles.filter((v) => v.lineId === line.id);
        const activeVehCount = vehicles.filter(
          (v) => !v.brokenDown && v.serviceState !== 'parked' && v.serviceState !== 'servicing'
        ).length;
        const brokenCount = vehicles.filter((v) => v.brokenDown).length;
        const lowCondCount = vehicles.filter((v) => !v.brokenDown && v.reliability < 35).length;
        const lineCap = getLineVehicleCap(line, company, city);
        const loadPct = Math.round(line.loadFactor * 100);
        const trackPct = Math.round(line.trackCondition ?? 100);
        const trafficMult = getLineTrafficSpeedMult(city, line, company);
        const trafficPenaltyPct = Math.round((1 - trafficMult) * 100);
        const isSurface = MODE_META[line.mode].isSurfaceRoad;
        const fare = getLineTicketFare(city, company, line);

        return (
          <div
            key={line.id}
            id={`line-card-${line.code}`}
            className={`panel-block line-card ${isExpanded ? 'expanded' : 'collapsed'}`}
          >
            {/* Clean 2-Row Collapsed Header */}
            <div className="lc-row-top">
              <button
                id={`lines-toggle-${line.code}`}
                type="button"
                className="line-card-toggle"
                onClick={() => setExpandedId(isExpanded ? null : line.id)}
                aria-expanded={isExpanded}
                style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <span
                  className="route-code"
                  style={{ background: line.color, minWidth: 38, textAlign: 'center', flexShrink: 0 }}
                >
                  {line.code}
                </span>
                <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                  <div className="lc-title">
                    <ModeIcon mode={line.mode} size={14} />
                    <span>{MODE_META[line.mode].shortLabel}</span>
                    <span className="lc-model-sub">· {activeVar.manufacturer}</span>
                  </div>
                  <div className="lc-row-meta mono">
                    <span>{activeVehCount}/{lineCap}</span>
                    <span>·</span>
                    <span>{loadPct}%</span>
                    <span>·</span>
                    <span>T{trackPct}%</span>
                    {brokenCount > 0 && <Badge tone="coral">{brokenCount}!</Badge>}
                    {brokenCount === 0 && lowCondCount > 0 && <Badge tone="gold">{lowCondCount}</Badge>}
                    {isSurface && trafficPenaltyPct >= 15 && <Badge tone="coral">-{trafficPenaltyPct}%</Badge>}
                  </div>
                </div>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <Badge tone="emerald">{formatMoney(line.cashPerMin ?? 0)}/m</Badge>
                <IconButton
                  size="sm"
                  aria-label={`Edit ${line.code} on map`}
                  title={`Edit ${line.code} route on map`}
                  onClick={() => onEditLineRoute(line.id)}
                >
                  <IconEditRoute size={14} />
                </IconButton>
                <IconButton
                  size="sm"
                  aria-label={isExpanded ? `Collapse ${line.code}` : `Expand ${line.code}`}
                  onClick={() => setExpandedId(isExpanded ? null : line.id)}
                >
                  {isExpanded ? <IconUp size={15} /> : <IconDown size={15} />}
                </IconButton>
              </div>
            </div>

            <StatBar
              pct={Math.max(4, loadPct)}
              height={4}
              color={
                loadPct >= 88
                  ? 'var(--signal-crimson)'
                  : loadPct >= 65
                    ? 'var(--signal-amber)'
                    : line.color
              }
            />

            {isExpanded && (
              <LineDetailsPanel
                company={company}
                city={city}
                line={line}
                fareDisplay={fare}
                onBuyVehicle={onBuyVehicle}
                onSellVehicle={onSellVehicle}
                onRecallVehicle={onRecallVehicle}
                onServiceTrack={onServiceTrack}
                onSetAutoRecall={onSetAutoRecall}
                onSetNightFareSurcharge={onSetNightFareSurcharge}
                onSelectVariant={onSelectVariant}
                onUnlockVariant={onUnlockVariant}
                onUpgradeVariant={onUpgradeVariant}
                onPlaceOnLine={onPlaceOnLine}
                onToggleLoop={onToggleLoop}
                onSetLineCode={onSetLineCode}
                onSetLineColor={onSetLineColor}
                onReorderStop={onReorderStop}
                onRemoveStop={onRemoveStop}
                onChangeLineMode={onChangeLineMode}
                onSetLineSchedulePreset={onSetLineSchedulePreset}
                onSetLinePeriodFrequency={onSetLinePeriodFrequency}
                onStartBuildDepot={onStartBuildDepot}
                onOpenResearch={onOpenResearch ?? onOpenResearchModes}
                onFocusStation={onFocusStation}
              />
            )}
          </div>
        );
      })}

      {/* Bottom CTAs */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            id="lines-create-on-map-btn"
            variant="primary"
            size="md"
            icon={<IconPlus size={15} />}
            onClick={onCreateNewLine}
            fullWidth
          >
            New Line on Map
          </Button>
          {onStartBuildDepot && (
            <Button
              id="lines-build-depot-btn"
              variant="surface"
              size="md"
              icon={<IconPlus size={15} />}
              onClick={() => onStartBuildDepot(filterMode === 'all' ? 'bus' : filterMode)}
              fullWidth
            >
              Build Depot
            </Button>
          )}
        </div>
        {onOpenResearchModes && (
          <Button
            id="lines-research-modes-btn"
            variant="surface"
            size="md"
            onClick={onOpenResearchModes}
            fullWidth
          >
            Upgrade Models &amp; Unlock Modes in Research →
          </Button>
        )}
      </div>
    </Modal>
  );
}
