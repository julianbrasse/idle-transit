import { useState } from 'react';
import {
  MASTERPLAN_UPGRADES,
  MAX_VARIANT_RANK,
  MODE_META,
  MODE_ORDER,
  MODE_TECH_UNLOCK,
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
import type {
  GameState,
  MasterplanUpgradeDef,
  MasterplanUpgradeId,
  TransitMode,
} from '../sim/types';
import {
  IconGlobe,
  IconLock,
  IconPrestige,
  IconResearch,
  IconSliders,
  ModeIcon,
} from './Icons';
import { Badge, Button, Card, Modal, SegmentedTabs } from './kit';

interface ResearchModalProps {
  state: GameState;
  onClose: () => void;
  onBuyMasterplan: (id: MasterplanUpgradeId) => void;
  onUnlockTechMode: (mode: TransitMode) => void;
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
  onUnlockTechMode,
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
  const unlockedModes = new Set(company.unlockedTechModes ?? ['bus']);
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
                    <Card
                      key={def.id}
                      id={`rd-node-${def.id}`}
                      tone={maxed ? 'emerald' : canBuy ? 'gold' : 'default'}
                      className={`rd-node ${maxed ? 'maxed' : locked ? 'locked' : canBuy ? 'ready' : ''}`}
                    >
                      <div className="panel-row">
                        <div style={{ fontWeight: 900, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                          {locked && <IconLock size={12} style={{ color: 'var(--signal-gold)' }} />}
                          {def.name}
                        </div>
                        <Badge tone={maxed ? 'emerald' : 'cyan'}>
                          R{rank}/{def.maxRank}
                        </Badge>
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
                      <Button
                        id={`mp-buy-${def.id}`}
                        variant={canBuy ? 'accent' : 'surface'}
                        size="sm"
                        fullWidth
                        disabled={!canBuy}
                        onClick={() => onBuyMasterplan(def.id)}
                      >
                        {maxed ? 'MAXED' : locked ? 'Locked' : `Research (${cost} BP)`}
                      </Button>
                    </Card>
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
    <Modal
      id="research-modal"
      title="R&D Tree"
      icon={<IconResearch size={18} />}
      headerRight={
        <>
          <Badge tone="gold">{company.blueprints} BP</Badge>
          <Badge tone="cyan">{formatMoney(city.cash)}</Badge>
        </>
      }
      onClose={onClose}
      closeLabel="Close Research"
    >
      <SegmentedTabs
        idPrefix="rd-tab"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'fleet', label: 'Modes & Fleet' },
          { id: 'ops', label: 'Operations', icon: <IconSliders size={13} /> },
          { id: 'global', label: 'Global & Prestige', icon: <IconGlobe size={13} /> },
        ]}
      />

      {tab === 'fleet' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Unlock new transit modes globally with Blueprints + local cash, then purchase and rank up real-world vehicle models (Mk I–VI) across every city.
          </div>
          {MODE_ORDER.map((mode) => {
            const variants = getVariantsForMode(mode);
            const modeUnlocked = unlockedModes.has(mode);
            const techCost = MODE_TECH_UNLOCK[mode];
            const canUnlockMode =
              !modeUnlocked &&
              company.blueprints >= techCost.bp &&
              city.cash >= techCost.cash;

            return (
              <Card
                key={mode}
                tone={modeUnlocked ? 'default' : 'gold'}
                className="panel-block"
              >
                <div
                  className="panel-row"
                  style={{
                    borderLeft: `3px solid ${MODE_META[mode].color}`,
                    paddingLeft: 8,
                    marginBottom: 4,
                  }}
                >
                  <span style={{ fontWeight: 900, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ModeIcon mode={mode} size={15} />
                    {MODE_META[mode].shortLabel}
                    {!modeUnlocked && <Badge tone="gold">Locked</Badge>}
                  </span>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {variants.filter((v) => v.starterUnlocked || unlockedSet.has(v.id)).length}/{variants.length} models
                  </span>
                </div>

                {!modeUnlocked && (
                  <div
                    id={`rd-mode-unlock-${mode}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--surface-well)',
                      border: `1.5px solid ${MODE_META[mode].color}66`,
                    }}
                  >
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {MODE_META[mode].tagline}
                    </div>
                    <Button
                      id={`rd-unlock-mode-${mode}`}
                      variant={canUnlockMode ? 'accent' : 'surface'}
                      size="sm"
                      fullWidth
                      icon={<IconLock size={13} />}
                      disabled={!canUnlockMode}
                      onClick={() => onUnlockTechMode(mode)}
                    >
                      Research {MODE_META[mode].shortLabel} ({techCost.bp} BP + {formatMoney(techCost.cash)})
                    </Button>
                  </div>
                )}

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
                                <Badge tone="cyan">
                                  Mk {ROMAN[stats.rank] ?? stats.rank + 1}
                                </Badge>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {v.manufacturer} · Cap {stats.capacity} · {stats.speedMult.toFixed(2)}x · {stats.reliability}% Rel · Max {v.maxStops} stops
                            </div>
                          </div>
                        </div>
                        <div style={{ marginTop: 4 }}>
                          {isUnlocked ? (
                            <Button
                              id={`rd-upg-${v.id}`}
                              variant={!maxed && city.cash >= upgCost ? 'accent' : 'surface'}
                              size="sm"
                              fullWidth
                              disabled={maxed || city.cash < upgCost}
                              onClick={() => onUpgradeVariant(v.id)}
                            >
                              {maxed
                                ? 'MAX RANK (Mk VI)'
                                : `Upgrade to Mk ${ROMAN[stats.rank + 1]} (${formatMoney(upgCost)})`}
                            </Button>
                          ) : (
                            <Button
                              id={`rd-unlock-${v.id}`}
                              variant={canUnlock ? 'accent' : 'surface'}
                              size="sm"
                              fullWidth
                              icon={<IconLock size={12} />}
                              disabled={!canUnlock}
                              onClick={() => onUnlockVariant(v.id)}
                            >
                              Unlock Model ({v.unlockBlueprints} BP + {formatMoney(v.unlockCash)})
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'ops' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Permanent network engineering upgrades active across all 3 cities. Unlock Tier 1 nodes first to branch into Fleet Dispatch Slots, Dedicated Lanes, and Dispatch Overdrive.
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

          <Card id="rd-prestige-panel" tone={prestigeReady ? 'gold' : 'default'}>
            <div className="panel-row">
              <span className="section-label" style={{ color: 'var(--signal-gold)', display: 'flex', alignItems: 'center', gap: 5 }}>
                <IconPrestige size={14} />
                Charter Expansion (Optional Prestige)
              </span>
              <Badge tone="emerald">+{prestigeBp} BP</Badge>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Re-charter <strong>{cityDef.name}</strong> to Tier {(city.charterTier ?? 0) + 1} (+25% permanent fares here). Keeps all other cities, unlocked modes, models, Blueprints, Research, Gateway unlock, and Achievements.
            </div>
            {!confirmPrestige ? (
              <Button
                id="prestige-start-btn"
                variant={prestigeReady ? 'accent' : 'surface'}
                size="sm"
                fullWidth
                disabled={!prestigeReady}
                onClick={() => setConfirmPrestige(true)}
              >
                {prestigeReady
                  ? `Ratify Charter Tier ${(city.charterTier ?? 0) + 1} (+${prestigeBp} BP)`
                  : `Need 1,500 riders or $12K earned (${Math.round(city.lifetimeRiders)} riders)`}
              </Button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <Button
                  id="prestige-confirm-btn"
                  variant="accent"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    setConfirmPrestige(false);
                    onTriggerPrestige();
                  }}
                >
                  Confirm Tier {(city.charterTier ?? 0) + 1}
                </Button>
                <Button
                  variant="surface"
                  size="sm"
                  onClick={() => setConfirmPrestige(false)}
                >
                  Cancel
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}
    </Modal>
  );
}
