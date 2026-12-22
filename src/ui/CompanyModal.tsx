import { useState } from 'react';
import { ACHIEVEMENTS } from '../sim/catalog';
import { getAchievementFareMultiplier } from '../sim/engine';
import { parseGameState, serializeGameState } from '../sim/storage';
import type { GameState } from '../sim/types';
import { IconClose, IconCompany, IconEmblem, IconTrophy } from './Icons';

interface CompanyModalProps {
  state: GameState;
  onClose: () => void;
  onImportSave: (imported: GameState) => void;
  onResetGame: () => void;
}

export function CompanyModal({ state, onClose, onImportSave, onResetGame }: CompanyModalProps) {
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
        aria-label="Company Headquarters"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconCompany size={18} />
            Company HQ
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
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    border: `1.5px solid ${company.liveryColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: company.liveryColor,
                    background: '#0A121E',
                  }}
                >
                  <IconEmblem id={company.emblem} size={22} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{company.name}</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--signal-gold)' }}>
                    {company.blueprints} Masterplan Blueprints
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="section-label">Fare Bonus</div>
                <div className="mono" style={{ fontWeight: 800, color: 'var(--signal-emerald)' }}>
                  +{Math.round((fareMult - 1) * 100)}%
                </div>
              </div>
            </div>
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
                    borderBottom: '1px solid rgba(36, 54, 79, 0.5)',
                    opacity: unlocked ? 1 : 0.6,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: unlocked ? 'var(--signal-gold)' : 'var(--text-primary)' }}>
                      {ach.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{ach.description}</div>
                  </div>
                  <div className="mono" style={{ fontSize: 12, whiteSpace: 'nowrap', color: unlocked ? 'var(--signal-emerald)' : 'var(--text-muted)' }}>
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
            {feedback && (
              <div style={{ fontSize: 12, color: 'var(--signal-cyan)' }}>{feedback}</div>
            )}
          </div>

          <div className="panel-block">
            <div className="panel-row">
              <div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>Reset Save Data</div>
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
