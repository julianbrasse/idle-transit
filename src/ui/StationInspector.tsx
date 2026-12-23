import { useState } from 'react';
import {
  CRISIS_GRACE_SEC,
  GATEWAY_MAX_LEVEL,
  GATEWAY_UPGRADE_COSTS,
  MAX_INTERCHANGE_LEVEL,
  getVariantById,
  roundNiceCost,
} from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import {
  formatMoney,
  formatRate,
  getCityTransferLimit,
  getLineVehicleCap,
  getLinesServingStation,
  getStationInterchangeMult,
  getVehicleDeployCost,
} from '../sim/engine';
import type { CityState, CompanyState, StationState } from '../sim/types';
import {
  IconCheck,
  IconClose,
  IconEditRoute,
  IconGlobe,
  IconLock,
  IconMove,
  IconPlane,
  IconPlus,
  IconRename,
  IconSliders,
  IconTrash,
  IconWarning,
} from './Icons';
import { Badge, Button, IconButton } from './kit';

interface StationInspectorProps {
  company: CompanyState;
  city: CityState;
  station: StationState;
  onClose: () => void;
  onBoostPlatform: (stationId: string) => void;
  onUpgradeInterchange: (stationId: string) => void;
  onEmergencyRelief: (stationId: string) => void;
  onMoveStation: (stationId: string) => void;
  onDeleteStation: (stationId: string) => void;
  onRenameStation: (stationId: string, name: string) => void;
  onToggleLineMembership: (lineId: string, stationId: string, add: boolean) => void;
  onEditLine: (lineId: string) => void;
  onOpenLineDetails: (lineId: string) => void;
  onDeployVehicleOnLine: (lineId: string, stationId: string) => void;
  onConnectNearest: (stationId: string) => void;
  onUpgradeGateway: () => void;
}

export function StationInspector({
  company,
  city,
  station,
  onClose,
  onBoostPlatform,
  onUpgradeInterchange,
  onEmergencyRelief,
  onMoveStation,
  onDeleteStation,
  onRenameStation,
  onToggleLineMembership,
  onEditLine,
  onOpenLineDetails,
  onDeployVehicleOnLine,
  onConnectNearest,
  onUpgradeGateway,
}: StationInspectorProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(station.name);

  const cityDef = getCityDef(city.cityId);
  const isGw = Boolean(station.isInternationalGateway);
  const gwLvl = city.gatewayLevel ?? 0;
  const gwMaxed = gwLvl >= GATEWAY_MAX_LEVEL;
  const gwCost = GATEWAY_UPGRADE_COSTS[gwLvl] ?? 150000;
  const transferLimit = getCityTransferLimit(city, company);
  const gwKindLabel =
    cityDef.gateway.kind === 'airport'
      ? 'International Airport'
      : cityDef.gateway.kind === 'cruise-port'
        ? 'Cruise Port Terminal'
        : 'Euro-Rail Terminus';

  const fillPct = station.isHub
    ? Math.min(100, Math.round((city.hubQueue / Math.max(1, city.hubCapacity)) * 100))
    : Math.min(100, Math.round((station.queue / Math.max(1, station.capacity)) * 100));
  const boostCost = roundNiceCost(150 * Math.pow(1.65, station.localBoostLevel));
  const servingLines = getLinesServingStation(city, station.id);
  const isInterchange = servingLines.length >= 2;
  const icLvl = station.interchangeLevel ?? 0;
  const icMaxed = icLvl >= MAX_INTERCHANGE_LEVEL;
  const icCost = roundNiceCost(400 * Math.pow(1.75, icLvl));
  const icMult = getStationInterchangeMult(city, station.id);
  const primaryLine = servingLines[0] ?? city.lines.find((l) => l.id === station.lineId) ?? city.lines[0];
  const primaryVar = primaryLine ? getVariantById(primaryLine.variantId) : null;
  const lineUnitCost = primaryLine && primaryVar ? getVehicleDeployCost(city, primaryLine, primaryVar) : 480;
  const lineUnitsCount = primaryLine
    ? city.vehicles.filter((v) => v.lineId === primaryLine.id).length
    : 0;
  const lineCap = primaryLine ? getLineVehicleCap(primaryLine, company) : 3;
  const lineAtCap = lineUnitsCount >= lineCap;
  const lineUpg = primaryLine?.upgrades;
  const lineUpgTotal = lineUpg ? lineUpg.capacity + (lineUpg.lanes ?? 0) + (lineUpg.depot ?? 0) : 0;
  const refund = roundNiceCost(Math.max(80, station.buildCostPaid * 0.5));
  const servingLabel =
    servingLines.length > 0 ? servingLines.map((l) => l.code).join(', ') : primaryLine?.code ?? '-';

  const handleSaveName = () => {
    const clean = draftName.trim();
    if (clean) onRenameStation(station.id, clean);
    setEditingName(false);
  };

  return (
    <div className="inspector-card" id="station-inspector" role="dialog" aria-label={station.name}>
      <div className="inspector-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          {editingName && !isGw ? (
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <input
                id="station-rename-input"
                type="text"
                className="inline-rename-input"
                value={draftName}
                maxLength={28}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                autoFocus
              />
              <button id="station-rename-save" type="button" className="seq-btn" onClick={handleSaveName} aria-label="Save station name">
                <IconCheck size={14} />
              </button>
            </div>
          ) : (
            <div className="inspector-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {isGw && <IconPlane size={15} style={{ color: 'var(--signal-gold)', flexShrink: 0 }} />}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {station.name}
              </span>
              {!isGw && (
                <button
                  id="station-rename-btn"
                  type="button"
                  className="inline-pencil-btn"
                  onClick={() => {
                    setDraftName(station.name);
                    setEditingName(true);
                  }}
                  aria-label="Rename station"
                >
                  <IconRename size={12} />
                </button>
              )}
            </div>
          )}
          <div className="inspector-sub">
            {isGw
              ? `${gwKindLabel} · ${gwLvl === 0 ? 'Locked' : `Active Lv ${gwLvl}/${GATEWAY_MAX_LEVEL}`}`
              : station.isHub
                ? `Central Interchange Hub · Lines ${servingLabel}`
                : `${station.districtName} · ${isInterchange ? 'Interchange ' : 'Line '}${servingLabel}`}
          </div>
        </div>
        <IconButton size="sm" onClick={onClose} aria-label="Close inspector">
          <IconClose size={15} />
        </IconButton>
      </div>

      {isGw && (
        <div className="gateway-panel" id="gateway-inspector-panel">
          <div className="gateway-panel-row">
            <Badge tone="gold">
              {gwLvl === 0 ? <IconLock size={12} /> : <IconGlobe size={12} />}{' '}
              {gwLvl === 0 ? 'MULTI-CITY LOCKED' : `GATEWAY LV ${gwLvl}/${GATEWAY_MAX_LEVEL}`}
            </Badge>
            <span className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              Pop <strong>{Math.round(city.population ?? 120000).toLocaleString()}</strong> · Tourism <strong>{Math.round(city.tourismIndex ?? 25)}%</strong>
            </span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {gwLvl === 0
              ? 'Commission this gateway to unlock switching across all 3 cities, boost tourism fares, and enable inter-city cash wires.'
              : `Wire limit: ${formatMoney(transferLimit)} · Sent: ${formatMoney(city.transfersSentTotal ?? 0)}. Each level adds +15K Pop, +8% Tourism & higher wire caps.`}
          </div>
          <Button
            id="gateway-upgrade-btn"
            variant={gwMaxed ? 'surface' : 'accent'}
            size="sm"
            fullWidth
            disabled={gwMaxed || city.cash < gwCost}
            onClick={onUpgradeGateway}
          >
            {gwMaxed
              ? 'Gateway Max Level'
              : gwLvl === 0
                ? `Commission Gateway (${formatMoney(gwCost)})`
                : `Upgrade to Lv ${gwLvl + 1} (${formatMoney(gwCost)})`}
          </Button>
        </div>
      )}

      <div className="inspector-metrics">
        <span>
          Load:{' '}
          <strong
            style={{
              color:
                fillPct >= 95
                  ? 'var(--signal-crimson)'
                  : fillPct >= 75
                    ? 'var(--signal-amber)'
                    : 'var(--signal-cyan)',
            }}
          >
            {station.isHub
              ? `${Math.round(city.hubQueue)}/${city.hubCapacity}`
              : `${Math.round(station.queue)}/${station.capacity}`}{' '}
            ({fillPct}%)
          </strong>
        </span>
        {!station.isHub && (
          <span>
            Demand: <strong>{station.effectiveDemandPerMin}/m</strong>
          </span>
        )}
        {icMult > 1.0 && (
          <Badge tone="emerald">
            Transfer +{Math.round((icMult - 1) * 100)}%
          </Badge>
        )}
        {primaryLine && (
          <span>
            {primaryLine.code}: <strong>{lineUnitsCount}/{lineCap} units</strong>
            {lineUpgTotal > 0 ? ` · +${lineUpgTotal} upg` : ''}
          </span>
        )}
        {station.alertLevel === 'critical' && (
          <span style={{ color: 'var(--signal-coral)' }}>
            Crisis in {Math.max(0, Math.ceil(CRISIS_GRACE_SEC - station.crisisTimer))}s
          </span>
        )}
        {station.crisisActive && (
          <span style={{ color: 'var(--signal-crimson)', fontWeight: 800 }}>
            Fine {formatRate(-station.finePerSec)}
          </span>
        )}
      </div>

      {!station.isHub && !isGw && servingLines.length === 0 && (
        <div className="orphan-warning-box" id="orphan-station-warning">
          <span>Unserved station — earning reduced demand until linked.</span>
          <Button
            id="connect-nearest-line-btn"
            variant="accent"
            size="sm"
            onClick={() => onConnectNearest(station.id)}
          >
            Connect Nearest
          </Button>
        </div>
      )}

      {/* Multi-line membership toggles */}
      <div className="inspector-lines-row" aria-label="Lines serving this station">
        <span className="section-label" style={{ fontSize: 11, marginRight: 2 }}>
          Lines
        </span>
        {city.lines
          .filter((ln) => (station.isDock ? ln.mode === 'ferry' : ln.mode !== 'ferry'))
          .map((ln) => {
            const isMember = ln.stopIds.includes(station.id);
            const canRemove = !isMember || ln.stopIds.length > 2;
            return (
              <button
                key={ln.id}
                id={`station-line-toggle-${ln.code}`}
                type="button"
                className={`line-toggle-chip ${isMember ? 'active' : ''}`}
                style={
                  isMember
                    ? { borderColor: ln.color, background: `${ln.color}26`, color: 'var(--text-primary)' }
                    : undefined
                }
                disabled={isMember && !canRemove}
                onClick={() => onToggleLineMembership(ln.id, station.id, !isMember)}
                title={
                  isMember
                    ? canRemove
                      ? `Remove ${station.name} from ${ln.code}`
                      : `${ln.code} needs at least 2 stops`
                    : `Add ${station.name} to ${ln.code}`
                }
              >
                <span className="line-toggle-dot" style={{ background: ln.color }} />
                {isMember ? <IconCheck size={12} strokeWidth={2.6} /> : <IconPlus size={12} strokeWidth={2.6} />}
                {ln.code}
              </button>
            );
          })}
      </div>

      <div className="inspector-actions">
        {primaryLine && (
          <Button
            id="inspector-deploy-unit-btn"
            variant="primary"
            size="sm"
            icon={<IconPlus size={14} />}
            disabled={lineAtCap || city.cash < lineUnitCost}
            onClick={() => onDeployVehicleOnLine(primaryLine.id, station.id)}
            title={lineAtCap ? `${primaryLine.code} at cap (${lineUnitsCount}/${lineCap}). Upgrade Depot.` : undefined}
          >
            {lineAtCap ? `Full (${lineUnitsCount}/${lineCap})` : `Unit (${formatMoney(lineUnitCost)})`}
          </Button>
        )}

        {primaryLine && (
          <Button
            id="inspector-edit-route-btn"
            variant="surface"
            size="sm"
            icon={<IconEditRoute size={13} />}
            onClick={() => onEditLine(primaryLine.id)}
          >
            Map {primaryLine.code}
          </Button>
        )}

        {primaryLine && (
          <Button
            id="inspector-line-details-btn"
            variant="surface"
            size="sm"
            icon={<IconSliders size={13} />}
            onClick={() => onOpenLineDetails(primaryLine.id)}
          >
            Details
          </Button>
        )}

        {isInterchange && (
          <Button
            id="inspector-interchange-btn"
            variant={!icMaxed && city.cash >= icCost ? 'accent' : 'surface'}
            size="sm"
            disabled={icMaxed || city.cash < icCost}
            onClick={() => onUpgradeInterchange(station.id)}
            title="Interchange upgrade adds +15% transfer fare bonus and +20 platform capacity"
          >
            {icMaxed
              ? `Interchange MAX (Lv ${MAX_INTERCHANGE_LEVEL})`
              : `Interchange Lv ${icLvl + 1}/${MAX_INTERCHANGE_LEVEL} (+15% · ${formatMoney(icCost)})`}
          </Button>
        )}

        {!station.isHub && !isGw && (
          <>
            <Button
              id="inspector-expand-btn"
              variant="surface"
              size="sm"
              disabled={city.cash < boostCost}
              onClick={() => onBoostPlatform(station.id)}
            >
              +12 Cap ({formatMoney(boostCost)})
            </Button>

            <Button
              id="inspector-move-btn"
              variant="surface"
              size="sm"
              icon={<IconMove size={13} />}
              onClick={() => onMoveStation(station.id)}
            >
              Move
            </Button>

            {!confirmDelete ? (
              <Button
                id="inspector-delete-btn"
                variant="surface"
                size="sm"
                icon={<IconTrash size={13} />}
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            ) : (
              <Button
                id="inspector-confirm-delete-btn"
                variant="danger"
                size="sm"
                onClick={() => onDeleteStation(station.id)}
              >
                Confirm (+{formatMoney(refund)})
              </Button>
            )}

            {(station.crisisActive || station.alertLevel === 'critical' || fillPct >= 75) && (
              <Button
                variant="danger"
                size="sm"
                icon={<IconWarning size={13} />}
                onClick={() => onEmergencyRelief(station.id)}
              >
                Free Relief
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
