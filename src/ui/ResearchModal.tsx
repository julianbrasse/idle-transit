import { useState } from 'react';
import {
  MASTERPLAN_UPGRADES,
  MAX_VARIANT_RANK,
  MODE_META,
  MODE_ORDER,
  getMasterplanCost,
  getStarterUnlockedVariantIds,
  getVariantUpgradeCost,
  getVariantsForMode,
} from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import {
  canPrestigeCity,
  formatMoney,
  getPrestigeBlueprintReward,
  getVariantEffectiveStats,
} from '../sim/engine';
import type { GameState, MasterplanUpgradeDef, MasterplanUpgradeId } from '../sim/types';
import {
  IconClose,
  IconGlobe,
  IconLock,
  IconPrestige,
  IconResearch,
  IconSliders,
  ModeIcon,
} from './Icons';

interface ResearchModalProps {
  state: GameState;
  onClose: () => void;
  onBuyMasterplan: (id: MasterplanUpgradeId) => void;
  onUnlockVariant: (variantId: string) => void;
  onUpgradeVariant: (variantId: string) => void;
  onTriggerPrestige: () => void;
}

type RdTab = 'fleet' | 'ops' | 'global';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function ResearchModal({
  state,
  onClose,
  onBuyMasterplan,
  onUnlockVariant,
  onUpgradeVariant,
  onTriggerPrestige,
}: ResearchModalProps) {
  const [tab, setTab] = useState<RdTab>('fleet');
  const [confirmPrestige, setConfirmPrestige] = useState(false);

  const company = state.company!;
  const city = state.cities[state.activeCityId];
  const cityDef = getCityDef(city.cityId);
  const unlockedSet = new Set(company.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const prestigeReady = canPrestigeCity(city);
  const prestigeBp = getPrestigeBlueprintReward(city, company);

  const renderTreeBranch = (branch: 'operations' | 'civic') => {
    const nodes = MASTERPLAN_UPGRADES.filter((u) => u.branch === branch);
    const tiers: Array<1 | 2 | 3> = [1, 2, 3];
    return (
      <div className="rd-tree">
        {tiers.map((tier) => {
          const tierNodes = nodes.filter((n) => n.tier === tier);
          if (tierNodes.length === 0) return null;
          return (
            <div key={tier} className="rd-tree-tier">
              <div className="rd-tier-label mono">TIER {tier}</div>
              <div className="rd-tier-grid">
                {tierNodes.map((def: MasterplanUpgradeDef) => {
                  const rank = company.masterplanRanks[def.id] ?? 0;
                  const maxed = rank >= def.maxRank;
                  const missingPrereqs = def.prereqIds.filter(
                    (pid) => (company.masterplanRanks[pid] ?? 0) < 1
                  );
                  const locked = missingPrereqs.length > 0;
                  const cost = getMasterplanCost(def, rank);
                  const canBuy = !maxed && !locked && company.blueprints >= cost;
                  const prereqNames = missingPrereqs
                    .map((pid) => MASTERPLAN_UPGRADES.find((u) => u.id === pid)?.name ?? pid)
                    .join(', ');

                  return (
                    <div
                      key={def.id}
                      id={`rd-node-${def.id}`}
                      className={`rd-node ${maxed ? 'maxed' : locked ? 'locked' : canBuy ? 'ready' : ''}`}
                    >
                      <div className="panel-row">
                        <div style={{ fontWeight: 900, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                          {locked && <IconLock size={12} style={{ color: 'var(--signal-gold)' }} />}
                          {def.name}
                        </div>
                        <span className="mono" style={{ fontSize: 11, fontWeight: 800, color: maxed ? 'var(--signal-emerald)' : 'var(--signal-cyan)' }}>
                          R{rank}/{def.maxRank}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--signal-gold)', fontWeight: 800 }}>
                        {def.perRankLabel}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                        {def.description}
                      </div>
                      {locked && (
                        <div style={{ fontSize: 11, color: 'var(--signal-coral)', fontWeight: 700 }}>
                          Requires: {prereqNames}
                        </div>
                      )}
                      <button
                        id={`mp-buy-${def.id}`}
                        type="button"
                        className={canBuy ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                        disabled={!canBuy}
                        onClick={() => onBuyMasterplan(def.id)}
                        style={{ marginTop: 4, width: '100%' }}
                      >
                        {maxed ? 'MAXED' : locked ? 'Locked' : `Research (${cost} BP)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="research-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Research and Development Tree"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconResearch size={18} />
            R&amp;D Tree
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="bp-pill mono" title="Permanent Blueprints">
              <IconResearch size={11} />
              {company.blueprints} BP
            </span>
            <span className="mono" style={{ fontSize: 12, fontWeight: 800, color: 'var(--signal-cyan)' }}>
              {formatMoney(city.cash)}
            </span>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Research">
              <IconClose size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          <div className="rd-tabs" role="tablist" aria-label="Research branches">
            <button
              id="rd-tab-fleet"
              type="button"
              role="tab"
              aria-selected={tab === 'fleet'}
              className={`rd-tab-btn ${tab === 'fleet' ? 'active' : ''}`}
              onClick={() => setTab('fleet')}
            >
              Fleet R&amp;D
            </button>
            <button
              id="rd-tab-ops"
              type="button"
              role="tab"
              aria-selected={tab === 'ops'}
              className={`rd-tab-btn ${tab === 'ops' ? 'active' : ''}`}
              onClick={() => setTab('ops')}
            >
              <IconSliders size={13} />
              Operations
            </button>
            <button
              id="rd-tab-global"
              type="button"
              role="tab"
              aria-selected={tab === 'global'}
              className={`rd-tab-btn ${tab === 'global' ? 'active' : ''}`}
              onClick={() => setTab('global')}
            >
              <IconGlobe size={13} />
              Global &amp; Prestige
            </button>
          </div>

          {tab === 'fleet' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Real-world transit models carry permanent rank upgrades (Mk I to VI) across every city. Unlock Tier 3 &amp; 4 models with Blueprints + local operating cash.
              </div>
              {MODE_ORDER.map((mode) => {
                const variants = getVariantsForMode(mode);
                return (
                  <div key={mode} className="panel-block" style={{ borderLeftWidth: 3, borderLeftColor: MODE_META[mode].color }}>
                    <div className="panel-row" style={{ marginBottom: 4 }}>
                      <span style={{ fontWeight: 900, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ModeIcon mode={mode} size={15} />
                        {MODE_META[mode].label}
                      </span>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {variants.filter((v) => v.starterUnlocked || unlockedSet.has(v.id)).length}/{variants.length} unlocked
                      </span>
                    </div>
                    <div className="variant-list">
                      {variants.map((v) => {
                        const isUnlocked = v.starterUnlocked || unlockedSet.has(v.id);
                        const stats = getVariantEffectiveStats(v, company);
                        const maxed = stats.rank >= MAX_VARIANT_RANK;
                        const upgCost = getVariantUpgradeCost(v, stats.rank);
                        const canUnlock =
                          !isUnlocked &&
                          company.blueprints >= v.unlockBlueprints &&
                          city.cash >= v.unlockCash;
                        return (
                          <div key={v.id} className={`variant-card ${!isUnlocked ? 'locked' : ''}`}>
                            <div className="panel-row">
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                                  {!isUnlocked && <IconLock size={12} style={{ color: 'var(--signal-gold)' }} />}
                                  <span>{v.name}</span>
                                  {isUnlocked && (
                                    <span className="variant-rank-badge mono">
                                      Mk {ROMAN[stats.rank] ?? stats.rank + 1}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  {v.manufacturer} · Cap {stats.capacity} · {stats.speedMult.toFixed(2)}x · {stats.reliability}% Rel · Max {v.maxStops} stops
                                </div>
                              </div>
                            </div>
                            <div style={{ marginTop: 4 }}>
                              {isUnlocked ? (
                                <button
                                  id={`rd-upg-${v.id}`}
                                  type="button"
                                  className={!maxed && city.cash >= upgCost ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                                  disabled={maxed || city.cash < upgCost}
                                  onClick={() => onUpgradeVariant(v.id)}
                                  style={{ width: '100%' }}
                                >
                                  {maxed ? 'MAX RANK (Mk VI)' : `Upgrade to Mk ${ROMAN[stats.rank + 1]} (${formatMoney(upgCost)})`}
                                </button>
                              ) : (
                                <button
                                  id={`rd-unlock-${v.id}`}
                                  type="button"
                                  className={canUnlock ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                                  disabled={!canUnlock}
                                  onClick={() => onUnlockVariant(v.id)}
                                  style={{ width: '100%' }}
                                >
                                  <IconLock size={12} />
                                  Unlock Model ({v.unlockBlueprints} BP + {formatMoney(v.unlockCash)})
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'ops' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Permanent network engineering upgrades active across all 3 cities. Unlock Tier 1 nodes first to branch into Fleet Dispatch Slots and Express Viaducts.
              </div>
              {renderTreeBranch('operations')}
            </div>
          )}

          {tab === 'global' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Expand civic fares, drone logistics, tourism growth, inter-city clearing limits, and Charter Prestige Blueprint yield.
              </div>
              {renderTreeBranch('civic')}

              {/* Optional Civic Charter Expansion (Prestige) */}
              <div className="panel-block" id="rd-prestige-panel" style={{ borderColor: prestigeReady ? 'var(--signal-gold)' : 'var(--border-steel)' }}>
                <div className="panel-row">
                  <span className="section-label" style={{ color: 'var(--signal-gold)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <IconPrestige size={14} />
                    Charter Expansion (Optional Prestige)
                  </span>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--signal-emerald)', fontWeight: 800 }}>
                    +{prestigeBp} BP
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Re-charter <strong>{cityDef.name}</strong> to Tier {(city.charterTier ?? 0) + 1} (+25% permanent fares here). Keeps all other cities, unlocked models, Blueprints, Research, Gateway unlock, and Achievements.
                </div>
                {!confirmPrestige ? (
                  <button
                    id="prestige-start-btn"
                    type="button"
                    className={prestigeReady ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                    disabled={!prestigeReady}
                    onClick={() => setConfirmPrestige(true)}
                  >
                    {prestigeReady
                      ? `Ratify Charter Tier ${(city.charterTier ?? 0) + 1} (+${prestigeBp} BP)`
                      : `Need 1,500 riders or $12K earned (${Math.round(city.lifetimeRiders)} riders)`}
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      id="prestige-confirm-btn"
                      type="button"
                      className="btn-amber btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => {
                        setConfirmPrestige(false);
                        onTriggerPrestige();
                      }}
                    >
                      Confirm Tier {(city.charterTier ?? 0) + 1}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => setConfirmPrestige(false)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
