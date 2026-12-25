import { useState } from 'react';
import {
  MODE_META,
  MODE_ORDER,
  getVariantById,
} from '../sim/catalog';
import {
  formatMoney,
  getCityDepotAutoRepairSec,
  getCityDepotCapacity,
  getLineTicketFare,
  getLineTrafficSpeedMult,
  getLineVehicleCap,
  getNextDepotBuildCost,
  getVariantEffectiveStats,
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
  IconChevronDown,
  IconChevronUp,
  IconEditRoute,
  IconLines,
  IconPlus,
  IconResearch,
  ModeIcon,
} from './Icons';
import { LineDetailsPanel } from './LineDetailsPanel';
import { Badge, Button, Card, IconButton, Modal, StatBar } from './kit';

interface LinesModalProps {
  company: CompanyState;
  city: CityState;
  initialExpandedLineId?: string | null;
  onClose: () => void;
  onBuyVehicle: (lineId: string) => void;
  onSellVehicle: (lineId: string) => void;
  onUpgradeLine: (lineId: string, kind: 'capacity' | 'lanes' | 'depot') => void;
  onSelectVariant: (lineId: string, variantId: string) => void;
  onUnlockVariant: (variantId: string) => void;
  onUpgradeVariant: (variantId: string) => void;
  onStartCreateLine: () => void;
  onStartPlaceDepot?: () => void;
  onPlaceOnLine: (lineId: string) => void;
  onEditRoute: (lineId: string) => void;
  onToggleLoop: (lineId: string) => void;
  onSetLineCode: (lineId: string, code: string) => void;
  onSetLineColor: (lineId: string, hex: string) => void;
  onReorderStop: (lineId: string, fromIdx: number, toIdx: number) => void;
  onRemoveStop: (lineId: string, stationId: string) => void;
  onChangeLineMode: (lineId: string, mode: TransitMode) => void;
  onSetLineSchedulePreset?: (lineId: string, presetId: SchedulePresetId) => void;
  onSetLinePeriodFrequency?: (lineId: string, period: DayPeriod, freq: ScheduleFrequency) => void;
  onOpenResearch: () => void;
  onOpenFares: () => void;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function LinesModal({
  company,
  city,
  initialExpandedLineId,
  onClose,
  onBuyVehicle,
  onSellVehicle,
  onUpgradeLine,
  onSelectVariant,
  onUnlockVariant,
  onUpgradeVariant,
  onStartCreateLine,
  onStartPlaceDepot,
  onPlaceOnLine,
  onEditRoute,
  onToggleLoop,
  onSetLineCode,
  onSetLineColor,
  onReorderStop,
  onRemoveStop,
  onChangeLineMode,
  onSetLineSchedulePreset,
  onSetLinePeriodFrequency,
  onOpenResearch,
  onOpenFares,
}: LinesModalProps) {
  const [filterMode, setFilterMode] = useState<'all' | TransitMode>('all');
  const [expandedId, setExpandedId] = useState<string | null>(
    initialExpandedLineId ?? (city.lines.length === 1 ? city.lines[0].id : null)
  );

  const unlockedModes = MODE_ORDER.filter((m) => (company.unlockedTechModes ?? ['bus']).includes(m));
  const lockedModes = MODE_ORDER.filter((m) => !(company.unlockedTechModes ?? ['bus']).includes(m));
  const visibleLines =
    filterMode === 'all' ? city.lines : city.lines.filter((l) => l.mode === filterMode);
  const depotCount = city.depots?.length ?? 0;
  const totalBays = getCityDepotCapacity(city, company);
  const autoRepairSec = getCityDepotAutoRepairSec(city);
  const nextDepotCost = getNextDepotBuildCost(city);
  const baysFull = city.vehicles.length >= totalBays;

  return (
    <Modal
      id="lines-modal"
      title="Lines & Fleet"
      icon={<IconLines size={18} />}
      headerRight={
        <>
          <Button variant="surface" size="sm" onClick={onOpenFares}>
            Fares
          </Button>
          <Button
            variant="surface"
            size="sm"
            icon={<IconResearch size={13} />}
            onClick={onOpenResearch}
          >
            {company.blueprints} BP
          </Button>
        </>
      }
      onClose={onClose}
      closeLabel="Close Lines"
    >
      {/* Physical Fleet Depots Summary Card */}
      <Card tone={baysFull ? 'gold' : 'default'}>
        <div className="panel-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span>Fleet Depots ({depotCount})</span>
              <Badge tone={baysFull ? 'coral' : 'cyan'}>
                Bays {city.vehicles.length}/{totalBays}
              </Badge>
              <Badge tone={autoRepairSec > 0 ? 'emerald' : 'muted'}>
                {autoRepairSec > 0 ? `Auto-Repair ${autoRepairSec}s` : 'Repair: Lv 2+'}
              </Badge>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              Physical map depots provide citywide vehicle bays and Lv 2+ auto-repair — zero upkeep taxes. Tap any depot on the map to upgrade it.
            </div>
          </div>
          {onStartPlaceDepot && (
            <Button
              id="lines-place-depot-btn"
              variant={city.cash >= nextDepotCost ? 'primary' : 'surface'}
              size="sm"
              icon={<IconPlus size={13} />}
              disabled={city.cash < nextDepotCost}
              onClick={onStartPlaceDepot}
            >
              Place Depot · {formatMoney(nextDepotCost)}
            </Button>
          )}
        </div>
      </Card>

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
        const activeStats = getVariantEffectiveStats(activeVar, company);
        const vehicles = city.vehicles.filter((v) => v.lineId === line.id);
        const lineCap = getLineVehicleCap(line, company, city);
        const nonHubStops = line.stopIds.filter(
          (id) => !city.stations.find((s) => s.id === id)?.isHub
        ).length;
        const loadPct = Math.round(line.loadFactor * 100);
        const trafficMult = getLineTrafficSpeedMult(city, line);
        const trafficPenaltyPct = Math.round((1 - trafficMult) * 100);
        const isSurface = MODE_META[line.mode].isSurfaceRoad;
        const ticketFare = getLineTicketFare(city, company, line);

        return (
          <div
            key={line.id}
            id={`line-card-${line.code}`}
            className={`panel-block line-card ${isExpanded ? 'expanded' : 'collapsed'}`}
          >
            {/* Compact Always-Visible Header */}
            <div className="line-card-header">
              <button
                id={`lines-toggle-${line.code}`}
                type="button"
                className="line-card-toggle"
                onClick={() => setExpandedId(isExpanded ? null : line.id)}
                aria-expanded={isExpanded}
              >
                <span
                  className="route-code"
                  style={{ background: line.color, minWidth: 36, textAlign: 'center' }}
                >
                  {line.code}
                </span>
                <div style={{ minWidth: 0, textAlign: 'left', flex: 1 }}>
                  <div
                    style={{
                      fontWeight: 900,
                      fontSize: 13.5,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      flexWrap: 'wrap',
                    }}
                  >
                    <ModeIcon mode={line.mode} size={14} />
                    <span>{MODE_META[line.mode].shortLabel}</span>
                    <Badge tone="cyan">${ticketFare.toFixed(2)}</Badge>
                    <Badge tone="emerald">{formatMoney(line.cashPerMin ?? 0)}/m</Badge>
                    {isSurface && trafficPenaltyPct > 0 && (
                      <Badge tone="coral">-{trafficPenaltyPct}% traffic</Badge>
                    )}
                    {!isSurface && <Badge tone="emerald">Grade-sep</Badge>}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    <strong>
                      {vehicles.length}/{lineCap}
                    </strong>{' '}
                    units · {nonHubStops}/{activeVar.maxStops} stops · {loadPct}% load ·{' '}
                    {activeVar.manufacturer}
                    {activeStats.rank > 0 ? ` Mk ${ROMAN[activeStats.rank]}` : ''}
                  </div>
                </div>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                <Button
                  id={`lines-edit-route-${line.code}`}
                  variant="surface"
                  size="sm"
                  icon={<IconEditRoute size={13} />}
                  onClick={() => onEditRoute(line.id)}
                  title="Edit this line directly on the map"
                >
                  Map
                </Button>
                <IconButton
                  size="sm"
                  onClick={() => setExpandedId(isExpanded ? null : line.id)}
                  aria-label={isExpanded ? `Collapse ${line.code}` : `Expand ${line.code}`}
                >
                  {isExpanded ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}
                </IconButton>
              </div>
            </div>

            <StatBar
              pct={Math.max(4, loadPct)}
              height={6}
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
                onBuyVehicle={onBuyVehicle}
                onSellVehicle={onSellVehicle}
                onUpgradeLine={onUpgradeLine}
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
                onOpenFares={onOpenFares}
              />
            )}
          </div>
        );
      })}

      {/* Create New Line on Map + Research Modes */}
      <div className="panel-block" style={{ gap: 8 }}>
        <div className="section-label">Expand Network</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            id="lines-create-on-map-btn"
            variant="primary"
            size="sm"
            icon={<IconPlus size={14} />}
            style={{ flex: 1 }}
            onClick={onStartCreateLine}
          >
            Create New Line on Map
          </Button>
          {lockedModes.length > 0 && (
            <Button
              id="lines-research-modes-btn"
              variant="accent"
              size="sm"
              icon={<IconResearch size={14} />}
              onClick={onOpenResearch}
            >
              Research New Modes ({lockedModes.length})
            </Button>
          )}
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
          Pick stops, line code, and color directly on the map. Ticket fares are tuned per mode in
          Fares &amp; Finance.
        </div>
      </div>
    </Modal>
  );
}
