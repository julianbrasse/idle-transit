import { formatMoney } from '../sim/engine';
import type { CityState } from '../sim/types';
import { IconCheck, IconClose, IconContracts } from './Icons';

interface ContractsModalProps {
  city: CityState;
  onClose: () => void;
  onClaim: (contractId: string) => void;
  onClaimAll: () => void;
}

export function ContractsModal({ city, onClose, onClaim, onClaimAll }: ContractsModalProps) {
  const readyCount = city.contracts.filter((c) => c.completed && !c.claimed).length;
  const totalReadyCash = city.contracts
    .filter((c) => c.completed && !c.claimed)
    .reduce((sum, c) => sum + c.rewardCash, 0);
  const totalReadyBp = city.contracts
    .filter((c) => c.completed && !c.claimed)
    .reduce((sum, c) => sum + c.rewardBlueprints, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="contracts-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Charter Contracts"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconContracts size={18} />
            Charter Contracts
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Contracts">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="panel-row" style={{ gap: 8, alignItems: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', flex: 1 }}>
              Complete municipal charters to earn instant operating cash and permanent Masterplan Blueprints.
            </div>
            <span className="pill-badge mono" style={{ flexShrink: 0 }}>
              {city.contractsCompletedCount} done
            </span>
          </div>

          {readyCount >= 2 && (
            <button
              id="claim-all-contracts-btn"
              type="button"
              className="btn-amber btn-sm"
              onClick={onClaimAll}
            >
              <IconCheck size={14} />
              Claim All {readyCount} (+{formatMoney(totalReadyCash)} · +{totalReadyBp} BP)
            </button>
          )}

          {city.contracts.map((ct) => {
            const pct = Math.min(100, Math.round((ct.progress / Math.max(1, ct.target)) * 100));
            return (
              <div
                key={ct.id}
                className="panel-block"
                style={ct.completed ? { borderColor: 'var(--signal-gold)' } : undefined}
              >
                <div className="panel-row">
                  <div>
                    <div style={{ fontWeight: 900, fontSize: 14 }}>{ct.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {ct.description}
                    </div>
                  </div>
                  <div className="mono" style={{ textAlign: 'right', fontSize: 12, whiteSpace: 'nowrap' }}>
                    <div style={{ color: 'var(--signal-emerald)', fontWeight: 800 }}>
                      +{formatMoney(ct.rewardCash)}
                    </div>
                    <div style={{ color: 'var(--signal-gold)', fontWeight: 800 }}>
                      +{ct.rewardBlueprints} BP
                    </div>
                  </div>
                </div>

                <div className="panel-row" style={{ fontSize: 12 }}>
                  <div className="stage-meter" style={{ flex: 1, height: 8, margin: 0 }}>
                    <div
                      className="stage-meter-fill"
                      style={{
                        width: `${pct}%`,
                        background: ct.completed ? 'var(--signal-gold)' : 'var(--signal-cyan)',
                      }}
                    />
                  </div>
                  <span className="mono" style={{ fontWeight: 800 }}>
                    {Math.min(ct.target, ct.progress)}/{ct.target}
                  </span>
                </div>

                <button
                  type="button"
                  className={ct.completed ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                  disabled={!ct.completed}
                  onClick={() => onClaim(ct.id)}
                >
                  {ct.completed && <IconCheck size={14} />}
                  {ct.completed ? 'Claim Reward' : `${pct}% Complete`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
