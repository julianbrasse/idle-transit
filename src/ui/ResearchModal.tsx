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
import {
  formatMoney,
  getCompanyPrestigeStatus,
  getVariantEffectiveStats,
} from '../sim/engine';
import type {
  GameState,
  MasterplanUpgradeDef,
  MasterplanUpgradeId,
  TransitMode,
} from '../sim/types';
import {
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconLock,
  IconPrestige,
  IconResearch,
  IconSliders,
  ModeIcon,
} from './Icons';
import { Badge, Button, Card, Modal, SegmentedTabs, StatBar, UpgradeRow } from './kit';

interface ResearchModalProps {
  state: GameState;
  onClose: () => void;
  onBuyMasterplan: (id: MasterplanUpgradeId) => void;
  onUnlockTechMode: (mode: TransitMode) => void;
  onUnlockVariant: (variantId: string) => void;
  onUpgradeVariant: (variantId: string) => void;
  onTriggerPrestige: () => void;
}

type RdTab = 'fleet' | 'tree' | 'prestige';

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
  const unlockedSet = new Set(company.unlockedVariantIds ?? getStarterUnlockedVariantIds());
  const unlockedModes = new Set(company.unlockedTechModes ?? ['bus']);
  const pStatus = getCompanyPrestigeStatus(state);

  // Locked modes collapsed by default; unlocked modes start expanded.
  const [expandedModes, setExpandedModes] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const m of MODE_ORDER) {
      init[m] = unlockedModes.has(m);
    }
    return init;
  });

  const toggleMode = (m: TransitMode) => {
    setExpandedModes((prev) => ({ ...prev, [m]: !prev[m] }));
  };

  const renderTreeBranch = (branch: 'operations' | 'civic', heading: string) => {
    const nodes = MASTERPLAN_UPGRADES.filter((u) => u.branch === branch);
    const tiers: Array<1 | 2 | 3> = [1, 2, 3];
    return (
      <div className="rd-branch">
        <div className="section-label" style={{ marginBottom: 4 }}>{heading}</div>
        <div className="rd-tree">
          {tiers.map((tier) => {
            const tierNodes = nodes.filter((n) => n.tier === tier);
            if (tierNodes.length === 0) return null;
            return (
              <div key={`${branch}-${tier}`} className="rd-tree-tier">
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
                    const deltaLabel =
                      def.id === 'offline-cap'
                        ? (() => {
                            const labels = ['2h', '6h', '12h', '24h', 'Unlimited'];
                            const cur = labels[Math.min(4, rank)];
                            return maxed ? `${cur} (MAX)` : `${cur} → ${labels[Math.min(4, rank + 1)]}`;
                          })()
                        : def.perRankLabel;

                    return (
                      <div key={def.id} id={`rd-node-${def.id}`}>
                        <UpgradeRow
                          id={`mp-buy-${def.id}`}
                          title={def.name}
                          level={rank}
                          maxLevel={def.maxRank}
                          levelLabel={`R${rank}`}
                          deltaText={deltaLabel}
                          subtitle={locked ? `Requires: ${prereqNames}` : def.description}
                          costText={`${cost} BP`}
                          canAfford={canBuy}
                          maxed={maxed}
                          lockedText={locked ? 'Locked' : undefined}
                          accentColor={maxed ? 'var(--signal-emerald)' : 'var(--signal-gold)'}
                          onUpgrade={() => onBuyMasterplan(def.id)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const citiesPct = Math.min(100, (pStatus.unlockedCities / pStatus.requiredCities) * 100);
  const ridersPct = Math.min(100, (pStatus.totalRiders / Math.max(1, pStatus.requiredRiders)) * 100);
  const cashPct = Math.min(100, (pStatus.totalCash / Math.max(1, pStatus.requiredCash)) * 100);

  return (
    <Modal
      id="research-modal"
      title="Research Tree"
      icon={<IconResearch size={18} />}
      headerRight={
        <>
          <Badge tone="gold">{company.blueprints} BP</Badge>
          <Badge tone="cyan">{formatMoney(city.cash)}</Badge>
        </>
      }
      onClose={onClose}
      closeLabel="Close Research Tree"
    >
      <SegmentedTabs
        idPrefix="rd-tab"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'fleet', label: 'Modes & Fleet' },
          { id: 'tree', label: 'Research', icon: <IconSliders size={13} /> },
          { id: 'prestige', label: 'Prestige', icon: <IconPrestige size={13} /> },
        ]}
      />

      {tab === 'fleet' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Unlock transit modes permanently with Blueprints + local cash, then purchase and rank up real-world vehicle models (Mk I–VI) across all cities. Locked modes stay collapsed until unlocked or expanded.
          </div>
          {MODE_ORDER.map((mode) => {
            const variants = getVariantsForMode(mode);
            const modeUnlocked = unlockedModes.has(mode);
            const techCost = MODE_TECH_UNLOCK[mode];
            const canUnlockMode =
              !modeUnlocked &&
              company.blueprints >= techCost.bp &&
              city.cash >= techCost.cash;
            const isExpanded = expandedModes[mode] ?? modeUnlocked;

            return (
              <Card
                key={mode}
                id={`rd-mode-card-${mode}`}
                tone={modeUnlocked ? 'default' : 'gold'}
                className="panel-block"
              >
                <div className="panel-row" style={{ gap: 8 }}>
                  <button
                    id={`rd-mode-toggle-${mode}`}
                    type="button"
                    className="line-card-toggle"
                    onClick={() => toggleMode(mode)}
                    aria-expanded={isExpanded}
                    style={{ display: 'flex', alignItems: 'center', gap: 7, flex: 1, minWidth: 0, textAlign: 'left' }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: MODE_META[mode].color,
                        display: 'inline-block',
                        flexShrink: 0,
                      }}
                    />
                    <ModeIcon mode={mode} size={15} />
                    <span style={{ fontWeight: 800, fontSize: 13 }}>{MODE_META[mode].shortLabel}</span>
                    {!modeUnlocked && <Badge tone="gold">Locked</Badge>}
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 'auto' }}>
                      {variants.filter((v) => v.starterUnlocked || unlockedSet.has(v.id)).length}/{variants.length}
                    </span>
                    {isExpanded ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}
                  </button>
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
                      border: `1px solid ${MODE_META[mode].color}66`,
                      marginTop: 6,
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
                      onClick={() => {
                        onUnlockTechMode(mode);
                        setExpandedModes((prev) => ({ ...prev, [mode]: true }));
                      }}
                    >
                      Research {MODE_META[mode].shortLabel} ({techCost.bp} BP + {formatMoney(techCost.cash)})
                    </Button>
                  </div>
                )}

                {isExpanded && (
                  <div className="variant-list" style={{ marginTop: 8 }}>
                    {variants.map((v) => {
                      const isUnlocked = v.starterUnlocked || unlockedSet.has(v.id);
                      const stats = getVariantEffectiveStats(v, company);
                      const maxed = stats.rank >= MAX_VARIANT_RANK;
                      const upgCost = getVariantUpgradeCost(v, stats.rank);
                      const canUnlock =
                        !isUnlocked &&
                        company.blueprints >= v.unlockBlueprints &&
                        city.cash >= v.unlockCash;
                      const nextCap = Math.round(v.capacity * (1 + (stats.rank + 1) * 0.15));
                      return (
                        <UpgradeRow
                          key={v.id}
                          id={isUnlocked ? `rd-upg-${v.id}` : `rd-unlock-${v.id}`}
                          title={v.name}
                          level={isUnlocked ? stats.rank + 1 : 0}
                          maxLevel={MAX_VARIANT_RANK + 1}
                          levelLabel={isUnlocked ? `Mk ${ROMAN[stats.rank] ?? stats.rank + 1}` : 'Locked'}
                          deltaText={
                            isUnlocked
                              ? maxed
                                ? `Cap ${stats.capacity} · ${stats.speedMult.toFixed(2)}× · ${stats.reliability}% Rel`
                                : `Cap ${stats.capacity} → ${nextCap} · +spd/rel`
                              : `Cap ${v.capacity} · ${v.speedMult.toFixed(2)}× · Max ${v.maxStops} stops`
                          }
                          subtitle={`${v.manufacturer} · ${v.tagline}`}
                          costText={
                            isUnlocked
                              ? formatMoney(upgCost)
                              : `${v.unlockBlueprints} BP + ${formatMoney(v.unlockCash)}`
                          }
                          canAfford={isUnlocked ? city.cash >= upgCost : canUnlock}
                          maxed={isUnlocked && maxed}
                          accentColor={MODE_META[mode].color}
                          onUpgrade={() =>
                            isUnlocked ? onUpgradeVariant(v.id) : onUnlockVariant(v.id)
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'tree' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            All permanent Blueprint upgrades live here and persist forever across cities and Whole-Company Prestige cycles.
          </div>
          {renderTreeBranch('operations', 'Operations & Engineering')}
          {renderTreeBranch('civic', 'Civic & Global Network')}
        </div>
      )}

      {tab === 'prestige' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Card id="rd-prestige-panel" tone={pStatus.eligible ? 'gold' : 'default'}>
            <div className="panel-row">
              <span className="section-label" style={{ color: 'var(--signal-gold)', display: 'flex', alignItems: 'center', gap: 5 }}>
                <IconPrestige size={14} />
                Whole-Company Prestige ×{(company.prestigeCount ?? 0) + 1}
              </span>
              <Badge tone="emerald">+{pStatus.rewardBp} BP</Badge>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Reset all cities together to earn Blueprints and raise your permanent global fare multiplier from{' '}
              <strong>+{(company.prestigeCount ?? 0) * 35}%</strong> to{' '}
              <strong>+{pStatus.nextFareMultPct}%</strong>.
            </div>

            <div className="prestige-checklist">
              <div className="prestige-check-item">
                <div className="panel-row" style={{ fontSize: 12 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {pStatus.unlockedCities >= pStatus.requiredCities && <IconCheck size={13} style={{ color: 'var(--signal-emerald)' }} />}
                    Unlock International Gateways (3+ cities)
                  </span>
                  <span className="mono">{pStatus.unlockedCities}/{pStatus.requiredCities}</span>
                </div>
                <StatBar pct={citiesPct} color={citiesPct >= 100 ? 'var(--signal-emerald)' : 'var(--signal-amber)'} height={5} />
              </div>

              <div className="prestige-check-item">
                <div className="panel-row" style={{ fontSize: 12 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {pStatus.totalRiders >= pStatus.requiredRiders && <IconCheck size={13} style={{ color: 'var(--signal-emerald)' }} />}
                    Cumulative riders across all cities
                  </span>
                  <span className="mono">{pStatus.totalRiders.toLocaleString()}/{pStatus.requiredRiders.toLocaleString()}</span>
                </div>
                <StatBar pct={ridersPct} color={ridersPct >= 100 ? 'var(--signal-emerald)' : 'var(--signal-cyan)'} height={5} />
              </div>

              <div className="prestige-check-item">
                <div className="panel-row" style={{ fontSize: 12 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {pStatus.totalCash >= pStatus.requiredCash && <IconCheck size={13} style={{ color: 'var(--signal-emerald)' }} />}
                    Cumulative cash earned across all cities
                  </span>
                  <span className="mono">{formatMoney(pStatus.totalCash)}/{formatMoney(pStatus.requiredCash)}</span>
                </div>
                <StatBar pct={cashPct} color={cashPct >= 100 ? 'var(--signal-emerald)' : 'var(--signal-cyan)'} height={5} />
              </div>
            </div>

            {!confirmPrestige ? (
              <Button
                id="prestige-start-btn"
                variant={pStatus.eligible ? 'accent' : 'surface'}
                size="sm"
                fullWidth
                disabled={!pStatus.eligible}
                onClick={() => setConfirmPrestige(true)}
              >
                {pStatus.eligible
                  ? `Execute Whole-Company Prestige (+${pStatus.rewardBp} BP)`
                  : 'Complete all 3 criteria to unlock Prestige'}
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
                  Confirm Reset (+{pStatus.rewardBp} BP)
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

          <div className="prestige-compare-grid">
            <Card tone="default">
              <div className="section-label" style={{ color: 'var(--signal-coral)', marginBottom: 4 }}>Resets on Prestige</div>
              <ul className="manual-list" style={{ margin: 0, paddingLeft: 16 }}>
                <li>Cash, lines, stations &amp; fleets in all cities</li>
                <li>City upgrade levels (Platforms, Speed, Hub)</li>
                <li>District unlocks &amp; Gateway levels</li>
                <li>Hired Staff levels &amp; assignments</li>
              </ul>
            </Card>
            <Card tone="emerald">
              <div className="section-label" style={{ color: 'var(--signal-emerald)', marginBottom: 4 }}>Kept Forever</div>
              <ul className="manual-list" style={{ margin: 0, paddingLeft: 16 }}>
                <li>Blueprints &amp; permanent Research Tree ranks</li>
                <li>Unlocked transit modes &amp; vehicle models/ranks</li>
                <li>Company Prestige bonus (+35% fares each)</li>
                <li>Tiered Achievements (I–V), identity &amp; settings</li>
              </ul>
            </Card>
          </div>
        </div>
      )}
    </Modal>
  );
}
