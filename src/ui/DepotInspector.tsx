import { useState } from 'react';
import { DEPOT_AUTO_REPAIR_SEC, DEPOT_BAY_CAPACITY, MAX_DEPOT_LEVEL } from '../sim/catalog';
import { formatMoney, getCityDepotAutoRepairSec, getCityDepotCapacity, getDepotUpgradeCost } from '../sim/economy';
import type { CityState, CompanyState, DepotState } from '../sim/types';
import { Badge, Button, IconButton, UpgradeRow } from './kit';
import { IconClose, IconRename, IconTrash } from './Icons';

export interface DepotInspectorProps {
  depot: DepotState;
  city: CityState;
  company: CompanyState | null;
  onClose: () => void;
  onUpgrade: (depotId: string) => void;
  onRename: (depotId: string, name: string) => void;
  onDelete: (depotId: string) => void;
}

export function DepotInspector({
  depot,
  city,
  company,
  onClose,
  onUpgrade,
  onRename,
  onDelete,
}: DepotInspectorProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(depot.name);

  const curBays = DEPOT_BAY_CAPACITY[depot.level] ?? 6;
  const nextBays = depot.level < MAX_DEPOT_LEVEL ? DEPOT_BAY_CAPACITY[depot.level + 1] : curBays;
  const curRepair = DEPOT_AUTO_REPAIR_SEC[depot.level] ?? 0;
  const nextRepair = depot.level < MAX_DEPOT_LEVEL ? DEPOT_AUTO_REPAIR_SEC[depot.level + 1] : curRepair;
  const cityTotalBays = getCityDepotCapacity(city, company);
  const bestRepair = getCityDepotAutoRepairSec(city);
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
            <Badge tone="cyan">Lv {depot.level}/{MAX_DEPOT_LEVEL}</Badge>
            {depot.isStarter && <Badge tone="gold">Central HQ Depot</Badge>}
          </div>
        </div>
        <IconButton size="sm" aria-label="Close" onClick={onClose}>
          <IconClose size={16} />
        </IconButton>
      </div>

      <div className="depot-stats-grid">
        <div className="depot-stat-box">
          <span>City Bays Used</span>
          <strong className="mono">
            {city.vehicles.length} / {cityTotalBays}
          </strong>
        </div>
        <div className="depot-stat-box">
          <span>This Depot</span>
          <strong className="mono">{curBays} bays</strong>
        </div>
        <div className="depot-stat-box">
          <span>Auto-Repair</span>
          <strong className="mono">{bestRepair > 0 ? `${bestRepair}s/unit` : 'Unlocks Lv 2'}</strong>
        </div>
      </div>

      <UpgradeRow
        title="Expand Depot Bays & Repair Crew"
        deltaText={
          isMax
            ? `${curBays} bays · ${curRepair}s auto-repair`
            : `${curBays} → ${nextBays} bays · ${
                nextRepair > 0 ? `${curRepair > 0 ? `${curRepair}s → ` : ''}${nextRepair}s auto-repair` : 'Lv 2 unlocks auto-repair'
              }`
        }
        level={depot.level}
        maxLevel={MAX_DEPOT_LEVEL}
        costText={formatMoney(upgCost)}
        canAfford={city.cash >= upgCost}
        maxed={isMax}
        onUpgrade={() => onUpgrade(depot.id)}
      />

      {!depot.isStarter && (
        <div className="depot-footer">
          <Button size="sm" variant="danger" icon={<IconTrash size={14} />} onClick={() => onDelete(depot.id)}>
            Demolish Depot (50% refund)
          </Button>
        </div>
      )}
    </div>
  );
}
