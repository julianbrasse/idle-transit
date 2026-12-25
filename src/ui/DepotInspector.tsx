import { useState } from 'react';
import {
  DEPOT_AUTO_REPAIR_SEC,
  DEPOT_BAY_CAPACITY,
  DEPOT_TRACK_AUTO_MAINT_LEVEL,
  MAX_DEPOT_LEVEL,
  MODE_DEPOT_META,
} from '../sim/catalog';
import {
  formatMoney,
  getDepotUpgradeCost,
  getModeDepotAutoRepairSec,
  getModeDepotCapacity,
} from '../sim/economy';
import type { CityState, CompanyState, DepotState } from '../sim/types';
import { Badge, Button, IconButton, UpgradeRow } from './kit';
import { IconClose, IconRename, IconTrash, ModeIcon } from './Icons';

export interface DepotInspectorProps {
  depot: DepotState;
  city: CityState;
  company: CompanyState | null;
  onClose: () => void;
  onUpgrade: (depotId: string) => void;
  onRename: (depotId: string, name: string) => void;
  onMove?: (depotId: string) => void;
  onDelete: (depotId: string) => void;
}

export function DepotInspector({
  depot,
  city,
  company,
  onClose,
  onUpgrade,
  onRename,
  onMove,
  onDelete,
}: DepotInspectorProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(depot.name);

  const mode = depot.mode ?? 'bus';
  const modeMeta = MODE_DEPOT_META[mode];
  const curBays = DEPOT_BAY_CAPACITY[depot.level] ?? 4;
  const nextBays = depot.level < MAX_DEPOT_LEVEL ? DEPOT_BAY_CAPACITY[depot.level + 1] : curBays;
  const curRepair = DEPOT_AUTO_REPAIR_SEC[depot.level] ?? 0;
  const nextRepair = depot.level < MAX_DEPOT_LEVEL ? DEPOT_AUTO_REPAIR_SEC[depot.level + 1] : curRepair;
  const modeTotalBays = getModeDepotCapacity(city, company, mode);
  const modeVehicles = city.vehicles.filter((v) => v.mode === mode);
  const activeCount = modeVehicles.filter((v) => !v.brokenDown && v.serviceState !== 'parked' && v.serviceState !== 'servicing').length;
  const restingCount = modeVehicles.filter((v) => v.serviceState === 'parked' || v.serviceState === 'servicing').length;
  const bestRepair = getModeDepotAutoRepairSec(city, mode);
  const upgCost = getDepotUpgradeCost(depot.level);
  const isMax = depot.level >= MAX_DEPOT_LEVEL;

  const commitRename = () => {
    const clean = draftName.trim();
    if (clean && clean !== depot.name) {
      onRename(depot.id, clean);
    }
    setEditing(false);
  };

  return (
    <div className="inspector-card depot-inspector">
      <div className="inspector-head">
        <div className="inspector-title-wrap">
          {editing ? (
            <form
              className="inline-rename-form"
              onSubmit={(e) => {
                e.preventDefault();
                commitRename();
              }}
            >
              <input
                className="it-input"
                value={draftName}
                maxLength={28}
                autoFocus
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitRename}
              />
            </form>
          ) : (
            <div className="inspector-title-row">
              <ModeIcon mode={mode} size={15} />
              <strong>{depot.name}</strong>
              <IconButton
                size="sm"
                aria-label="Rename depot"
                onClick={() => {
                  setDraftName(depot.name);
                  setEditing(true);
                }}
              >
                <IconRename size={13} />
              </IconButton>
            </div>
          )}
          <div className="inspector-sub">
            <Badge tone="cyan">{modeMeta.shortName}</Badge>
            <Badge tone="muted">Lv {depot.level}/{MAX_DEPOT_LEVEL}</Badge>
            {depot.level >= DEPOT_TRACK_AUTO_MAINT_LEVEL && (
              <Badge tone="emerald">Track Auto-Maint</Badge>
            )}
          </div>
        </div>
        <IconButton size="sm" aria-label="Close" onClick={onClose}>
          <IconClose size={16} />
        </IconButton>
      </div>

      <div className="depot-stats-grid">
        <div className="depot-stat-box">
          <span>Mode Bays</span>
          <strong className="mono">
            {modeVehicles.length} / {modeTotalBays}
          </strong>
        </div>
        <div className="depot-stat-box">
          <span>Active / Bay</span>
          <strong className="mono">
            {activeCount} / {restingCount}
          </strong>
        </div>
        <div className="depot-stat-box">
          <span>Auto-Repair</span>
          <strong className="mono">{bestRepair > 0 ? `${bestRepair}s/unit` : 'Unlocks Lv 2'}</strong>
        </div>
      </div>

      <UpgradeRow
        title="Expand Bays & Repair Crew"
        deltaText={
          isMax
            ? `${curBays} bays · ${curRepair}s repair · Auto track`
            : `${curBays} → ${nextBays} bays · ${
                nextRepair > 0 ? `${curRepair > 0 ? `${curRepair}s → ` : ''}${nextRepair}s repair` : 'Lv 2 auto-repair'
              }${depot.level + 1 === DEPOT_TRACK_AUTO_MAINT_LEVEL ? ' · Auto track!' : ''}`
        }
        level={depot.level}
        maxLevel={MAX_DEPOT_LEVEL}
        costText={formatMoney(upgCost)}
        canAfford={city.cash >= upgCost}
        maxed={isMax}
        onUpgrade={() => onUpgrade(depot.id)}
      />

      <div className="depot-footer" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {onMove && (
          <Button id="depot-move-btn" size="sm" variant="surface" onClick={() => onMove(depot.id)}>
            Move ($75)
          </Button>
        )}
        {!depot.isStarter && (
          <Button size="sm" variant="danger" icon={<IconTrash size={14} />} onClick={() => onDelete(depot.id)}>
            Demolish (50%)
          </Button>
        )}
      </div>
    </div>
  );
}
