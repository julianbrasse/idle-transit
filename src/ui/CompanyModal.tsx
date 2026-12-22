import { useState } from 'react';
import { ACHIEVEMENTS, MASTERPLAN_UPGRADES, getMasterplanCost } from '../sim/catalog';
import { getAchievementFareMultiplier } from '../sim/engine';
import { parseGameState, serializeGameState } from '../sim/storage';
import type { GameState, MasterplanUpgradeId } from '../sim/types';
import {
  IconClose,
  IconCompany,
  IconEmblem,
  IconMoon,
  IconResearch,
  IconSun,
  IconTrophy,
} from './Icons';

interface CompanyModalProps {
  state: GameState;
  onClose: () => void;
  onBuyMasterplan: (id: MasterplanUpgradeId) => void;
  onToggleTheme: () => void;
  onImportSave: (imported: GameState) => void;
  onResetGame: () => void;
}

export function CompanyModal({
  state,
  onClose,
  onBuyMasterplan,
  onToggleTheme,
  onImportSave,
  onResetGame,
}: CompanyModalProps) {
  const company = state.company!;
  const fareMult = getAchievementFareMultiplier(company);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleCopyExport = async () => {
    const json = serializeGameState(state);
    try {
      await navigator.clipboard.writeText(json);
      setFeedback('Save JSON copied to clipboard.');
    } catch {
      setImportText(json);
      setFeedback('Save JSON placed below for manual copy.');
    }
  };

  const handleImport = () => {
    const parsed = parseGameState(importText.trim());
    if (!parsed || !parsed.company) {
      setFeedback('Invalid Idle Transit save JSON.');
      return;
    }
    onImportSave(parsed);
    setFeedback('Save restored.');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="company-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Company HQ and Masterplan Research"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconCompany size={18} />
            Company HQ &amp; Research
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close HQ">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="panel-block">
            <div className="panel-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    border: `2px solid ${company.liveryColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: company.liveryColor,
                    background: 'var(--surface-well)',
                  }}
                >
                  <IconEmblem id={company.emblem} size={22} />
                </div>
                <div>
                  <div style={{ fontWeight: 900, fontSize: 16 }}>{company.name}</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--signal-gold)', fontWeight: 800 }}>
                    {company.blueprints} Blueprints available
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="section-label">Ach. Bonus</div>
                <div className="mono" style={{ fontWeight: 900, color: 'var(--signal-emerald)' }}>
                  +{Math.round((fareMult - 1) * 100)}%
                </div>
              </div>
            </div>
            <div className="panel-row" style={{ marginTop: 2 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 700 }}>
                Map &amp; Console Theme
              </span>
              <button
                id="modal-theme-btn"
                type="button"
                className="btn-secondary btn-sm"
                onClick={onToggleTheme}
              >
                {company.theme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
                {company.theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
              </button>
            </div>
          </div>

          {/* Spendable Masterplan Research Tree */}
          <div className="panel-block">
            <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconResearch size={14} />
              Masterplan Research (Permanent Across All Cities)
            </div>
            {MASTERPLAN_UPGRADES.map((def) => {
              const rank = company.masterplanRanks[def.id] ?? 0;
              const maxed = rank >= def.maxRank;
              const cost = getMasterplanCost(def, rank);
              const canBuy = !maxed && company.blueprints >= cost;
              return (
                <div
                  key={def.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '7px 0',
                    borderBottom: '1px solid var(--border-steel)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>
                      {def.name}{' '}
                      <span className="mono" style={{ fontSize: 12, color: 'var(--signal-cyan)' }}>
                        R{rank}/{def.maxRank}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {def.perRankLabel} · {def.description}
                    </div>
                  </div>
                  <button
                    id={`mp-buy-${def.id}`}
                    type="button"
                    className={canBuy ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                    style={{ flex: '0 0 auto' }}
                    disabled={!canBuy}
                    onClick={() => onBuyMasterplan(def.id)}
                  >
                    {maxed ? 'MAX' : `${cost} BP`}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="panel-block">
            <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconTrophy size={14} />
              Achievements ({company.unlockedAchievementIds.length}/{ACHIEVEMENTS.length})
            </div>
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = company.unlockedAchievementIds.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 0',
                    borderBottom: '1px solid var(--border-steel)',
                    opacity: unlocked ? 1 : 0.65,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 13,
                        color: unlocked ? 'var(--signal-gold)' : 'var(--text-primary)',
                      }}
                    >
                      {ach.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {ach.description}
                    </div>
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 12,
                      whiteSpace: 'nowrap',
                      color: unlocked ? 'var(--signal-emerald)' : 'var(--text-muted)',
                    }}
                  >
                    +{ach.bonusFarePct}% · {ach.blueprintReward} BP
                  </div>
                </div>
              );
            })}
          </div>

          <div className="panel-block">
            <div className="section-label">Offline Save Backup</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleCopyExport}>
                Export Save JSON
              </button>
              <button type="button" className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleImport}>
                Import Save
              </button>
            </div>
            <textarea
              className="text-input"
              style={{ height: 64, padding: 8, fontSize: 12, fontFamily: 'var(--font-mono)', resize: 'none' }}
              placeholder="Paste exported JSON save here to restore..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            {feedback && <div style={{ fontSize: 12, color: 'var(--signal-cyan)' }}>{feedback}</div>}
          </div>

          <div className="panel-block">
            <div className="panel-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: 13 }}>Reset Save Data</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Starts a fresh company from the Founding screen.
                </div>
              </div>
              {!confirmReset ? (
                <button type="button" className="btn-danger btn-sm" onClick={() => setConfirmReset(true)}>
                  Reset
                </button>
              ) : (
                <button type="button" className="btn-danger btn-sm" onClick={onResetGame}>
                  Confirm Wipe
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
