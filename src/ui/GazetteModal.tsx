import { getCityDef } from '../sim/cities';
import { formatMoney } from '../sim/engine';
import type { CityState } from '../sim/types';
import { IconCheck, IconClose, IconGazette, IconPrestige } from './Icons';

interface GazetteModalProps {
  city: CityState;
  companyName: string;
  onClose: () => void;
  onRespondEvent: (accept: boolean) => void;
}

export function GazetteModal({ city, companyName, onClose, onRespondEvent }: GazetteModalProps) {
  const cityDef = getCityDef(city.cityId);
  const [lead, ...archive] = city.gazette;
  const ev = city.activeCivicEvent;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="gazette-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Transit Gazette"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconGazette size={18} />
            Transit Gazette
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Gazette">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="gazette-masthead">
            <h3>The {cityDef.name} Gazette</h3>
            <div className="gazette-subhead">
              EDITION #{city.gazetteEdition} · MORALE {Math.round(city.morale)}% · {companyName.toUpperCase()}
            </div>
          </div>

          {ev && (ev.status === 'offered' || ev.status === 'active') && (
            <div className={`panel-block civic-event-card ${ev.status}`} id="gazette-civic-event">
              <div className="panel-row">
                <span className="section-label" style={{ color: 'var(--signal-gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <IconPrestige size={13} />
                  {ev.status === 'offered' ? 'Special Municipal Charter' : 'Active Charter Event'}
                </span>
                <span className="mono" style={{ fontSize: 12, fontWeight: 800, color: 'var(--signal-cyan)' }}>
                  {ev.status === 'active' ? `${Math.ceil(ev.remainingSec)}s left` : `${ev.durationSec}s`}
                </span>
              </div>
              <div style={{ fontWeight: 900, fontSize: 15 }}>
                {ev.title} — {ev.districtName}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{ev.description}</div>
              <div className="mono" style={{ fontSize: 12, color: 'var(--signal-emerald)', fontWeight: 800 }}>
                Reward: {formatMoney(ev.rewardCash)} + {ev.rewardBlueprints} BP
              </div>
              {ev.status === 'active' ? (
                <div className="stage-meter" style={{ height: 8 }}>
                  <div
                    className="stage-meter-fill"
                    style={{
                      width: `${Math.max(4, Math.min(100, (ev.remainingSec / ev.durationSec) * 100))}%`,
                      background: 'var(--signal-gold)',
                    }}
                  />
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    id="event-accept-btn"
                    type="button"
                    className="btn-amber btn-sm"
                    onClick={() => onRespondEvent(true)}
                  >
                    <IconCheck size={14} />
                    Accept Charter
                  </button>
                  <button
                    id="event-decline-btn"
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => onRespondEvent(false)}
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          )}

          {lead && (
            <article className={`gazette-lead ${lead.category === 'crisis' ? 'crisis' : ''}`}>
              <div
                className="section-label"
                style={{
                  color: lead.category === 'crisis' ? 'var(--signal-crimson)' : 'var(--signal-amber)',
                  marginBottom: 4,
                }}
              >
                {lead.category === 'crisis' ? 'Breaking Gridlock' : 'Lead Dispatch'}
              </div>
              <h4>{lead.headline}</h4>
              <p>{lead.body}</p>
            </article>
          )}

          <div className="panel-block" style={{ gap: 4 }}>
            <div className="panel-row">
              <span className="section-label">City Pulse</span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--signal-cyan)' }}>
                {Math.round(city.lifetimeRiders).toLocaleString()} riders carried
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {city.telemetry.crisisStationCount > 0
                ? `${city.telemetry.crisisStationCount} station(s) currently incurring refund fines. Use Free Relief, Surge, or Fleet upgrades.`
                : 'No gridlock fines active. Local commuter trust is trending upward.'}
            </div>
          </div>

          {archive.length > 0 && (
            <div>
              <div className="section-label" style={{ marginBottom: 6 }}>Recent Editions</div>
              {archive.map((art) => (
                <div key={art.id} className="gazette-archive-item">
                  <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>
                    EDITION #{art.editionNumber} · {art.category.toUpperCase()}
                  </div>
                  <h5>{art.headline}</h5>
                  <p>{art.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
