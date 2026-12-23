import { formatMoney } from '../sim/engine';
import type { OfflineReport } from '../sim/types';
import { IconClose } from './Icons';

interface OfflineModalProps {
  report: OfflineReport;
  onClose: () => void;
}

function formatDuration(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

function formatCapLabel(capSec: number | null): string {
  if (capSec === null) return 'Cap: Unlimited';
  const hrs = Math.round(capSec / 3600);
  return `Cap: ${hrs}h`;
}

export function OfflineModal({ report, onClose }: OfflineModalProps) {
  const totalRiders = report.cityEarnings.reduce((sum, e) => sum + e.ridersServed, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div id="offline-modal" className="modal-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Offline Summary">
        <div className="modal-header">
          <div className="modal-title">While You Were Away</div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div className="panel-row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="pill-badge mono">{formatDuration(report.elapsedSec)} credited</span>
            <span className="pill-badge mono">{formatCapLabel(report.capSec)}</span>
            <span className="pill-badge mono" style={{ color: 'var(--signal-emerald)' }}>
              Zero Offline Losses
            </span>
          </div>
          {report.wasCapped && (
            <div style={{ fontSize: 12, color: 'var(--signal-amber)', fontWeight: 700 }}>
              Reached your offline cap — upgrade or remove it under Research (Offline Vault Cap).
            </div>
          )}
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Automated night-shift crews kept every corridor running smoothly — zero fines, zero debt, and zero breakdowns while offline.
          </div>
          <div className="panel-block">
            {report.cityEarnings.map((entry) => (
              <div key={entry.cityId} className="panel-row">
                <div>
                  <div style={{ fontWeight: 700 }}>{entry.cityName}</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {entry.ridersServed.toLocaleString()} riders served
                  </div>
                </div>
                <div className="mono" style={{ fontWeight: 800, color: 'var(--signal-emerald)' }}>
                  +{formatMoney(entry.cashEarned)}
                </div>
              </div>
            ))}
            <div className="panel-row" style={{ paddingTop: 6, borderTop: '1px solid var(--line-subtle)', fontSize: 12 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Total Ridership</span>
              <strong className="mono">{totalRiders.toLocaleString()} riders</strong>
            </div>
          </div>
          <button type="button" className="btn-primary" onClick={onClose}>
            Claim (+{formatMoney(report.totalCashEarned)})
          </button>
        </div>
      </div>
    </div>
  );
}
