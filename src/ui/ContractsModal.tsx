import { DAILY_SWEEP_BONUS } from '../sim/catalog';
import { formatMoney, getLocalDateKey } from '../sim/engine';
import type { CityState, CompanyState } from '../sim/types';
import { IconCheck, IconClose, IconContracts, IconPrestige } from './Icons';

interface ContractsModalProps {
  company: CompanyState;
  city: CityState;
  onClose: () => void;
  onClaim: (contractId: string) => void;
  onClaimAll: () => void;
  onClaimSweep: () => void;
}

const TIER_LABEL: Record<string, { label: string; color: string }> = {
  easy: { label: 'Easy', color: 'var(--signal-emerald)' },
  standard: { label: 'Standard', color: 'var(--signal-cyan)' },
  hard: { label: 'Hard', color: 'var(--signal-amber)' },
  major: { label: 'Major', color: 'var(--signal-gold)' },
};

export function ContractsModal({
  company,
  city,
  onClose,
  onClaim,
  onClaimAll,
  onClaimSweep,
}: ContractsModalProps) {
  const todayKey = getLocalDateKey();
  const readyCount = city.contracts.filter((c) => c.completed && !c.claimed).length;
  const claimedCount = city.contracts.filter((c) => c.claimed).length;
  const totalCount = Math.max(4, city.contracts.length);
  const sweepAlreadyClaimed = company.dailySweepClaimedDate === todayKey;
  const canClaimSweep =
    city.contracts.length >= 4 &&
    city.contracts.every((c) => c.claimed) &&
    !sweepAlreadyClaimed;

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
        aria-label="Daily Contracts"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconContracts size={18} />
            Daily Contracts
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Daily Contracts">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="panel-row" style={{ gap: 8, alignItems: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', flex: 1 }}>
              4 contracts refresh each calendar day — no infinite respawn. Complete all 4 for the Daily Sweep Bonus.
            </div>
            <span className="pill-badge mono" style={{ flexShrink: 0 }}>
              {claimedCount}/{totalCount} today
            </span>
          </div>

          <div
            id="daily-sweep-banner"
            className="panel-block"
            style={{
              borderColor: canClaimSweep
                ? 'var(--signal-gold)'
                : sweepAlreadyClaimed
                  ? 'var(--signal-emerald)'
                  : undefined,
            }}
          >
            <div className="panel-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconPrestige size={14} style={{ color: 'var(--signal-gold)' }} />
                  Daily Sweep Bonus
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {sweepAlreadyClaimed
                    ? 'Collected for today. New contracts arrive tomorrow.'
                    : `Claim all 4 Daily Contracts (${claimedCount}/4) to unlock bonus cash & Blueprints.`}
                </div>
              </div>
              <div className="mono" style={{ textAlign: 'right', fontSize: 12, whiteSpace: 'nowrap' }}>
                <div style={{ color: 'var(--signal-emerald)', fontWeight: 800 }}>
                  +{formatMoney(DAILY_SWEEP_BONUS.cash)}
                </div>
                <div style={{ color: 'var(--signal-gold)', fontWeight: 800 }}>
                  +{DAILY_SWEEP_BONUS.bp} BP
                </div>
              </div>
            </div>
            <button
              id="claim-daily-sweep-btn"
              type="button"
              className={canClaimSweep ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
              disabled={!canClaimSweep}
              onClick={onClaimSweep}
            >
              {sweepAlreadyClaimed ? (
                <>
                  <IconCheck size={14} /> Sweep Claimed
                </>
              ) : canClaimSweep ? (
                <>
                  <IconPrestige size={14} /> Claim Daily Sweep
                </>
              ) : (
                `${claimedCount}/4 Contracts Claimed`
              )}
            </button>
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
            const tierMeta = TIER_LABEL[ct.tier ?? 'standard'] ?? TIER_LABEL.standard;
            return (
              <div
                key={ct.id}
                className="panel-block"
                style={{
                  borderColor: ct.completed && !ct.claimed ? 'var(--signal-gold)' : undefined,
                  opacity: ct.claimed ? 0.65 : 1,
                }}
              >
                <div className="panel-row">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        className="mono"
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: tierMeta.color,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}
                      >
                        {tierMeta.label}
                      </span>
                      <span style={{ fontWeight: 800, fontSize: 13 }}>{ct.title}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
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
                  <div className="stage-meter" style={{ flex: 1, height: 6, margin: 0 }}>
                    <div
                      className="stage-meter-fill"
                      style={{
                        width: `${ct.claimed ? 100 : pct}%`,
                        background: ct.claimed
                          ? 'var(--signal-emerald)'
                          : ct.completed
                            ? 'var(--signal-gold)'
                            : 'var(--signal-cyan)',
                      }}
                    />
                  </div>
                  <span className="mono" style={{ fontWeight: 800 }}>
                    {ct.claimed ? 'DONE' : `${Math.min(ct.target, ct.progress)}/${ct.target}`}
                  </span>
                </div>

                <button
                  type="button"
                  className={ct.completed && !ct.claimed ? 'btn-amber btn-sm' : 'btn-secondary btn-sm'}
                  disabled={!ct.completed || ct.claimed}
                  onClick={() => onClaim(ct.id)}
                >
                  {(ct.completed || ct.claimed) && <IconCheck size={14} />}
                  {ct.claimed ? 'Claimed Today' : ct.completed ? 'Claim Reward' : `${pct}% Complete`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
