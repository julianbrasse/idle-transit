import { MAX_VARIANT_RANK, getVariantUpgradeCost } from '../sim/catalog';
import { formatMoney, getVariantEffectiveStats } from '../sim/economy';
import type { CompanyState, VariantDef } from '../sim/types';
import { Badge, Button } from './kit';

export interface VehicleModelCardProps {
  variant: VariantDef;
  company: CompanyState | null;
  cityCash: number;
  isEquipped?: boolean;
  switchCost?: number;
  canEquipReason?: string | null;
  onUnlock?: (variantId: string) => void;
  onEquip?: (variantId: string) => void;
  onUpgrade?: (variantId: string) => void;
  compact?: boolean;
}

const ROMAN = ['Base', 'Mk I', 'Mk II', 'Mk III', 'Mk IV', 'Mk V', 'Mk VI'];

/**
 * Single unified Vehicle Model Card used across ResearchModal, LineDetailsPanel,
 * and CommandConsole. Shows flat unit cost, 4 stats with exact Cur → Next deltas,
 * Unlock / Equip controls, and Upgrade Mk I–VI.
 */
export function VehicleModelCard({
  variant,
  company,
  cityCash,
  isEquipped = false,
  switchCost = 0,
  canEquipReason = null,
  onUnlock,
  onEquip,
  onUpgrade,
  compact = false,
}: VehicleModelCardProps) {
  const unlockedIds = company?.unlockedVariantIds ?? [];
  const isUnlocked = variant.starterUnlocked || unlockedIds.includes(variant.id);
  const rank = company?.variantRanks?.[variant.id] ?? 0;
  const maxRank = MAX_VARIANT_RANK;
  const stats = getVariantEffectiveStats(variant, company);
  const nextStats =
    rank < maxRank
      ? getVariantEffectiveStats(variant, {
          ...(company ?? ({} as CompanyState)),
          variantRanks: { ...(company?.variantRanks ?? {}), [variant.id]: rank + 1 },
        })
      : null;

  const blueprints = company?.blueprints ?? 0;
  const upgCost = rank < maxRank ? getVariantUpgradeCost(variant, rank) : 0;
  const canAffordUnlock =
    blueprints >= variant.unlockBlueprints && cityCash >= variant.unlockCash;
  const canAffordUpgrade = rank < maxRank && cityCash >= upgCost;
  const canAffordEquip = isUnlocked && !isEquipped && !canEquipReason && cityCash >= switchCost;

  return (
    <div
      className={`vmc-card ${isEquipped ? 'vmc-card--equipped' : ''} ${!isUnlocked ? 'vmc-card--locked' : ''} ${compact ? 'vmc-card--compact' : ''}`}
    >
      <div className="vmc-head">
        <div className="vmc-title-col">
          <div className="vmc-mfr">{variant.manufacturer}</div>
          <div className="vmc-name">
            {variant.name}{' '}
            {isUnlocked && (
              <Badge tone={isEquipped ? 'cyan' : rank > 0 ? 'gold' : 'muted'}>
                {isEquipped ? 'ACTIVE · ' : ''}
                {ROMAN[Math.min(ROMAN.length - 1, rank)]}
              </Badge>
            )}
          </div>
          {!compact && <div className="vmc-tagline">{variant.tagline}</div>}
        </div>
        <div className="vmc-unit-cost">
          <span className="vmc-unit-lbl">Unit Cost</span>
          <strong className="mono">{formatMoney(variant.vehicleCost)}</strong>
        </div>
      </div>

      <div className="vmc-stats">
        <div className="vmc-stat">
          <span className="vmc-stat-lbl">Cap</span>
          <span className="vmc-stat-val mono">
            {stats.capacity}
            {isUnlocked && nextStats && nextStats.capacity !== stats.capacity && (
              <em className="vmc-delta"> → {nextStats.capacity}</em>
            )}
          </span>
        </div>
        <div className="vmc-stat">
          <span className="vmc-stat-lbl">Speed</span>
          <span className="vmc-stat-val mono">
            {stats.speedMult.toFixed(2)}×
            {isUnlocked && nextStats && nextStats.speedMult !== stats.speedMult && (
              <em className="vmc-delta"> → {nextStats.speedMult.toFixed(2)}×</em>
            )}
          </span>
        </div>
        <div className="vmc-stat">
          <span className="vmc-stat-lbl">Stops</span>
          <span className="vmc-stat-val mono">{variant.maxStops}</span>
        </div>
        <div className="vmc-stat">
          <span className="vmc-stat-lbl">Rel</span>
          <span className="vmc-stat-val mono">
            {stats.reliability}%
            {isUnlocked && nextStats && nextStats.reliability !== stats.reliability && (
              <em className="vmc-delta"> → {nextStats.reliability}%</em>
            )}
          </span>
        </div>
      </div>

      <div className="vmc-actions">
        {!isUnlocked ? (
          onUnlock ? (
            <Button
              size="sm"
              variant={canAffordUnlock ? 'primary' : 'surface'}
              disabled={!canAffordUnlock}
              onClick={() => onUnlock(variant.id)}
            >
              Unlock · {variant.unlockBlueprints > 0 ? `${variant.unlockBlueprints} BP` : ''}
              {variant.unlockBlueprints > 0 && variant.unlockCash > 0 ? ' + ' : ''}
              {variant.unlockCash > 0 ? formatMoney(variant.unlockCash) : ''}
            </Button>
          ) : (
            <Badge tone="muted">Locked (Research)</Badge>
          )
        ) : (
          <>
            {onEquip && (
              <Button
                size="sm"
                variant={isEquipped ? 'surface' : canAffordEquip ? 'primary' : 'surface'}
                disabled={isEquipped || !canAffordEquip}
                onClick={() => onEquip(variant.id)}
                title={canEquipReason ?? undefined}
              >
                {isEquipped
                  ? 'Equipped'
                  : canEquipReason
                    ? 'Stop Cap'
                    : switchCost > 0
                      ? `Equip · ${formatMoney(switchCost)}`
                      : 'Equip · Free'}
              </Button>
            )}
            {onUpgrade && (
              <Button
                size="sm"
                variant={rank >= maxRank ? 'surface' : canAffordUpgrade ? 'accent' : 'surface'}
                disabled={rank >= maxRank || !canAffordUpgrade}
                onClick={() => onUpgrade(variant.id)}
              >
                {rank >= maxRank
                  ? 'MAX (Mk VI)'
                  : `Upgrade ${ROMAN[Math.min(ROMAN.length - 1, rank + 1)]} · ${formatMoney(upgCost)}`}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
