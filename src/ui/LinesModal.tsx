import { useState } from 'react';
import {
  DISPATCHERS,
  LANE_TIER_META,
  MAX_LINE_CAPACITY_LEVEL,
  MAX_LINE_DEPOT_LEVEL,
  MAX_VARIANT_RANK,
  MODE_META,
  MODE_ORDER,
  getStarterUnlockedVariantIds,
  getVariantById,
  getVariantUpgradeCost,
  getVariantsForMode,
} from '../sim/catalog';
import {
  formatMoney,
  getLineEffectiveCapacity,
  getLineTicketFare,
  getLineTrafficSpeedMult,
  getLineUpgradeCost,
  getLineVehicleCap,
  getMaxLineLaneLevel,
  getVariantEffectiveStats,
  getVehicleDeployCost,
} from '../sim/engine';
import type { CityState, CompanyState, TransitMode } from '../sim/types';
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClose,
  IconDown,
  IconEditRoute,
  IconLines,
  IconLock,
  IconLoop,
  IconMinus,
  IconPlus,
  IconRename,
  IconResearch,
  IconUp,
  ModeIcon,
} from './Icons';
import { Badge, Button, ColorSwatchPicker, IconButton, Modal, StatBar, UpgradeRow } from './kit';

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
  onPlaceOnLine: (lineId: string) => void;
  onEditRoute: (lineId: string) => void;
  onToggleLoop: (lineId: string) => void;
  onSetLineCode: (lineId: string, code: string) => void;
  onSetLineColor: (lineId: string, hex: string) => void;
  onReorderStop: (lineId: string, fromIdx: number, toIdx: number) => void;
  onRemoveStop: (lineId: string, stationId: string) => void;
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
  onPlaceOnLine,
  onEditRoute,
  onToggleLoop,
  onSetLineCode,
  onSetLineColor,
  onReorderStop,
  onRemoveStop,
  onOpenResearch,
  onOpenFares,
}: LinesModalProps) {
  const [filterMode, setFilterMode] = useState<'all' | TransitMode>('all');
  const [expandedId, setExpandedId] = useState<string | null>(
    initialExpandedLineId ?? (city.lines.length === 1 ? city.lines[0].id : null)
  );
  const [editingCodeId, setEditingCodeId] = useState<string | null>(null);
  const [draftCode, setDraftCode] = useState('');

  const unlockedVariantSet = new Set(company.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const unlockedModes = MODE_ORDER.filter((m) => (company.unlockedTechModes ?? ['bus']).includes(m));
  const lockedModes = MODE_ORDER.filter((m) => !(company.unlockedTechModes ?? ['bus']).includes(m));
  const visibleLines =
    filterMode === 'all' ? city.lines : city.lines.filter((l) => l.mode === filterMode);

  const saveCode = (lineId: string) => {
    const clean = draftCode.trim();
    if (clean) onSetLineCode(lineId, clean);
    setEditingCodeId(null);
  };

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
              style={active ? { borderColor: MODE_META[m].color, background: `${MODE_META[m].color}22` } : undefined}
              onClick={() => setFilterMode(m)}
            >
              <ModeIcon mode={m} size={13} />
              {MODE_META[m].shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {visibleLines.length === 0 && (
        <div className="panel-block" style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
          No {filterMode === 'all' ? '' : MODE_META[filterMode].shortLabel} lines open yet.
        </div>
      )}

      {visibleLines.map((line) => {
        const isExpanded = expandedId === line.id;
        const activeVar = getVariantById(line.variantId);
        const activeStats = getVariantEffectiveStats(activeVar, company);
        const vehicles = city.vehicles.filter((v) => v.lineId === line.id);
        const lineCap = getLineVehicleCap(line, company);
        const atCap = vehicles.length >= lineCap;
        const deployCost = getVehicleDeployCost(city, line, activeVar);
        const nonHubStops = line.stopIds.filter(
          (id) => !city.stations.find((s) => s.id === id)?.isHub
        ).length;
        const variants = getVariantsForMode(line.mode);
        const loadPct = Math.round(line.loadFactor * 100);
        const sellRefund = Math.round(activeVar.vehicleCost * 0.5);
        const canLoop = line.stopIds.length >= 3;
        const trafficMult = getLineTrafficSpeedMult(city, line);
        const trafficPenaltyPct = Math.round((1 - trafficMult) * 100);
        const isSurface = MODE_META[line.mode].isSurfaceRoad;
        const maxLaneLv = getMaxLineLaneLevel(company, line.mode);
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
                <span className="route-code" style={{ background: line.color, minWidth: 36, textAlign: 'center' }}>
                  {line.code}
                </span>
                <div style={{ minWidth: 0, textAlign: 'left', flex: 1 }}>
                  <div style={{ fontWeight: 900, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <ModeIcon mode={line.mode} size={14} />
                    <span>{MODE_META[line.mode].shortLabel}</span>
                    <Badge tone="cyan">${ticketFare.toFixed(2)}</Badge>
                    {isSurface && trafficPenaltyPct > 0 && (
                      <Badge tone="coral">-{trafficPenaltyPct}% traffic</Badge>
                    )}
                    {!isSurface && <Badge tone="emerald">Grade-sep</Badge>}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    <strong>{vehicles.length}/{lineCap}</strong> units · {nonHubStops}/{activeVar.maxStops} stops · {loadPct}% load · {activeVar.manufacturer}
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
              <div className="line-card-details">
                {/* Code Edit + Loop + Add Stop */}
                <div className="panel-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {editingCodeId === line.id ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <input
                        id={`line-code-input-${line.code}`}
                        type="text"
                        className="draft-code-input"
                        value={draftCode}
                        maxLength={10}
                        placeholder="EXPRESS1"
                        onChange={(e) => setDraftCode(e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 10))}
                        onKeyDown={(e) => e.key === 'Enter' && saveCode(line.id)}
                        autoFocus
                      />
                      <button type="button" className="seq-btn" onClick={() => saveCode(line.id)} aria-label="Save line code">
                        <IconCheck size={13} />
                      </button>
                    </div>
                  ) : (
                    <Button
                      id={`line-code-edit-${line.code}`}
                      variant="surface"
                      size="sm"
                      icon={<IconRename size={12} />}
                      onClick={() => {
                        setDraftCode(line.code);
                        setEditingCodeId(line.id);
                      }}
                    >
                      Code {line.code}
                    </Button>
                  )}
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <Button
                      variant={line.isLoop ? 'accent' : 'surface'}
                      size="sm"
                      icon={<IconLoop size={13} />}
                      disabled={!line.isLoop && !canLoop}
                      onClick={() => onToggleLoop(line.id)}
                    >
                      {line.isLoop ? 'Loop On' : 'Loop'}
                    </Button>
                    <Button
                      variant="surface"
                      size="sm"
                      icon={<IconPlus size={14} />}
                      onClick={() => onPlaceOnLine(line.id)}
                    >
                      Stop
                    </Button>
                  </div>
                </div>

                {/* Unified 12-Color Palette */}
                <ColorSwatchPicker
                  compact
                  value={line.color}
                  onChange={(hex) => onSetLineColor(line.id, hex)}
                  idPrefix={`line-color-${line.code}`}
                />

                {/* Vehicle Deploy / Retire */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    id={`line-deploy-${line.code}`}
                    variant="primary"
                    size="sm"
                    icon={<IconPlus size={14} />}
                    disabled={atCap || city.cash < deployCost}
                    onClick={() => onBuyVehicle(line.id)}
                    style={{ flex: 1 }}
                  >
                    {atCap
                      ? `Cap Full (${vehicles.length}/${lineCap}) — Upgrade Depot`
                      : `Deploy ${activeVar.name} (${formatMoney(deployCost)})`}
                  </Button>
                  <Button
                    variant="surface"
                    size="sm"
                    icon={<IconMinus size={14} />}
                    disabled={vehicles.length <= 1}
                    onClick={() => onSellVehicle(line.id)}
                    title={`Retire 1 unit (+${formatMoney(sellRefund)})`}
                  >
                    {formatMoney(sellRefund)}
                  </Button>
                </div>

                {/* 3 Consistent Line Upgrade Rows */}
                <div>
                  <div className="panel-row" style={{ marginBottom: 6 }}>
                    <span className="section-label">Line Upgrades</span>
                    {(() => {
                      const mgrRt = city.dispatchers.find((d) => d.hired && d.assignedTargetId === line.id);
                      const mgrDef = mgrRt ? DISPATCHERS.find((d) => d.id === mgrRt.id) : null;
                      return mgrDef ? (
                        <Badge tone="emerald">Staff: {mgrDef.name.split(' ')[0]} L{mgrRt!.level}</Badge>
                      ) : null;
                    })()}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(() => {
                      const capLvl = line.upgrades?.capacity ?? 0;
                      const curCap = getLineEffectiveCapacity(line, activeVar.capacity, company);
                      const nextCap = Math.round(activeVar.capacity * (1 + activeStats.rank * 0.15) * (1 + (capLvl + 1) * 0.2));
                      const capMaxed = capLvl >= MAX_LINE_CAPACITY_LEVEL;
                      const capCost = getLineUpgradeCost(line, 'capacity');

                      const laneLvl = line.upgrades?.lanes ?? 0;
                      const curLane = LANE_TIER_META[Math.min(laneLvl, LANE_TIER_META.length - 1)];
                      const nextLane = LANE_TIER_META[Math.min(laneLvl + 1, LANE_TIER_META.length - 1)];
                      const laneMaxed = !isSurface || laneLvl >= 3;
                      const laneLocked = isSurface && laneLvl >= 2 && maxLaneLv < 3;
                      const laneCost = getLineUpgradeCost(line, 'lanes');

                      const depotLvl = line.upgrades?.depot ?? 0;
                      const depotMaxed = depotLvl >= MAX_LINE_DEPOT_LEVEL;
                      const depotCost = getLineUpgradeCost(line, 'depot');

                      return (
                        <>
                          <UpgradeRow
                            id={`line-upg-${line.code}-capacity`}
                            title="Unit Capacity"
                            level={capLvl}
                            maxLevel={MAX_LINE_CAPACITY_LEVEL}
                            deltaText={capMaxed ? `${curCap} riders/unit` : `${curCap} → ${nextCap} riders/unit`}
                            costText={formatMoney(capCost)}
                            canAfford={city.cash >= capCost}
                            maxed={capMaxed}
                            accentColor={line.color}
                            onUpgrade={() => onUpgradeLine(line.id, 'capacity')}
                          />
                          {isSurface && (
                            <UpgradeRow
                              id={`line-upg-${line.code}-lanes`}
                              title="Priority Lanes"
                              level={laneLvl}
                              maxLevel={3}
                              levelLabel={curLane.shortName}
                              deltaText={
                                laneMaxed
                                  ? `${curLane.name} (-100% traffic)`
                                  : `${curLane.shortName} (-${Math.round(curLane.delayReduction * 100)}%) → ${nextLane.shortName} (-${Math.round(nextLane.delayReduction * 100)}%)`
                              }
                              subtitle={laneLocked ? 'Research Dedicated Transitways for Tier 3' : nextLane.description}
                              costText={formatMoney(laneCost)}
                              canAfford={city.cash >= laneCost}
                              maxed={laneMaxed}
                              lockedText={laneLocked ? 'R&D Gate' : undefined}
                              accentColor="var(--signal-amber)"
                              onUpgrade={() => onUpgradeLine(line.id, 'lanes')}
                            />
                          )}
                          <UpgradeRow
                            id={`line-upg-${line.code}-depot`}
                            title="Depot Fleet Cap"
                            level={depotLvl}
                            maxLevel={MAX_LINE_DEPOT_LEVEL}
                            deltaText={depotMaxed ? `${lineCap} max units` : `${lineCap} → ${lineCap + 1} max units`}
                            costText={formatMoney(depotCost)}
                            canAfford={city.cash >= depotCost}
                            maxed={depotMaxed}
                            accentColor="var(--signal-emerald)"
                            onUpgrade={() => onUpgradeLine(line.id, 'depot')}
                          />
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Stop Sequence */}
                <div>
                  <div className="section-label" style={{ marginBottom: 5 }}>
                    Stop Sequence ({line.stopIds.length})
                  </div>
                  <div className="stop-seq-list">
                    {line.stopIds.map((stId, idx) => {
                      const st = city.stations.find((s) => s.id === stId);
                      if (!st) return null;
                      return (
                        <div key={`${line.id}-${stId}`} className="stop-seq-row">
                          <span className="stop-seq-index" style={{ borderColor: line.color }}>
                            {idx + 1}
                          </span>
                          <span className="stop-seq-name">
                            {st.name}
                            {st.isHub ? ' (Hub)' : st.isInternationalGateway ? ' (Gateway)' : ''}
                          </span>
                          <div className="stop-seq-controls">
                            <button
                              type="button"
                              className="seq-btn"
                              disabled={idx === 0}
                              onClick={() => onReorderStop(line.id, idx, idx - 1)}
                              aria-label={`Move ${st.name} up`}
                            >
                              <IconUp size={13} />
                            </button>
                            <button
                              type="button"
                              className="seq-btn"
                              disabled={idx === line.stopIds.length - 1}
                              onClick={() => onReorderStop(line.id, idx, idx + 1)}
                              aria-label={`Move ${st.name} down`}
                            >
                              <IconDown size={13} />
                            </button>
                            <button
                              type="button"
                              className="seq-btn danger"
                              disabled={line.stopIds.length <= 2}
                              onClick={() => onRemoveStop(line.id, stId)}
                              aria-label={`Remove ${st.name} from ${line.code}`}
                            >
                              <IconClose size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Real-World Vehicle Models */}
                <div className="section-label" style={{ marginTop: 2 }}>
                  Fleet Model ({MODE_META[line.mode].shortLabel})
                </div>
                <div className="variant-list">
                  {variants.map((v) => {
                    const isUnlocked = v.starterUnlocked || unlockedVariantSet.has(v.id);
                    const selected = v.id === line.variantId;
                    const stopBlocked = nonHubStops > v.maxStops;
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
                        className={`variant-card ${selected ? 'selected' : ''} ${!isUnlocked ? 'locked' : ''}`}
                      >
                        <div className="panel-row">
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                              {!isUnlocked && <IconLock size={12} style={{ color: 'var(--signal-gold)' }} />}
                              <span>{v.name}</span>
                              {isUnlocked && (
                                <Badge tone="cyan">Mk {ROMAN[stats.rank] ?? stats.rank + 1}</Badge>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {v.manufacturer} · {v.tagline}
                            </div>
                          </div>
                        </div>

                        <div className="stat-bars">
                          <div className="stat-cell">
                            <span className="stat-name">Cap</span>
                            <span className="stat-val">{stats.capacity}</span>
                          </div>
                          <div className="stat-cell">
                            <span className="stat-name">Spd</span>
                            <span className="stat-val">{stats.speedMult.toFixed(2)}x</span>
                          </div>
                          <div className="stat-cell">
                            <span className="stat-name">Stops</span>
                            <span className="stat-val">{v.maxStops}</span>
                          </div>
                          <div className="stat-cell">
                            <span className="stat-name">Rel.</span>
                            <span className="stat-val">{stats.reliability}%</span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                          {isUnlocked ? (
                            <>
                              <Button
                                variant={selected ? 'surface' : 'primary'}
                                size="sm"
                                style={{ flex: 1 }}
                                disabled={selected || stopBlocked}
                                onClick={() => onSelectVariant(line.id, v.id)}
                              >
                                {selected
                                  ? 'Equipped'
                                  : stopBlocked
                                    ? `Max ${v.maxStops} stops`
                                    : 'Equip'}
                              </Button>
                              <Button
                                id={`variant-upg-${v.id}`}
                                variant={!upgMaxed && city.cash >= upgCost ? 'accent' : 'surface'}
                                size="sm"
                                disabled={upgMaxed || city.cash < upgCost}
                                onClick={() => onUpgradeVariant(v.id)}
                              >
                                {upgMaxed ? 'MAX' : `Mk ${ROMAN[stats.rank + 1]} (${formatMoney(upgCost)})`}
                              </Button>
                            </>
                          ) : (
                            <Button
                              id={`variant-unlock-${v.id}`}
                              variant={canUnlock ? 'accent' : 'surface'}
                              size="sm"
                              fullWidth
                              icon={<IconLock size={12} />}
                              disabled={!canUnlock}
                              onClick={() => onUnlockVariant(v.id)}
                            >
                              Unlock ({v.unlockBlueprints} BP + {formatMoney(v.unlockCash)})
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
          Pick stops, line code, and color directly on the map. Ticket fares are tuned per mode in Fares &amp; Finance.
        </div>
      </div>
    </Modal>
  );
}
