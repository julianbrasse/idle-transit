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

export function OfflineModal({ report, onClose }: OfflineModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Offline Summary">
        <div className="modal-header">
          <div className="modal-title">While You Were Away</div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Your networks ran safely for <strong className="mono">{formatDuration(report.elapsedSec)}</strong> with zero offline fines, zero debt, and zero breakdowns.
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
          </div>
          <button type="button" className="btn-primary" onClick={onClose}>
            Resume Dispatch (+{formatMoney(report.totalCashEarned)})
          </button>
        </div>
      </div>
    </div>
  );
}
