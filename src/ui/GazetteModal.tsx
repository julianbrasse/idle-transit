import { getCityDef } from '../sim/cities';
import type { CityState } from '../sim/types';
import { IconClose, IconGazette } from './Icons';

interface GazetteModalProps {
  city: CityState;
  companyName: string;
  onClose: () => void;
}

export function GazetteModal({ city, companyName, onClose }: GazetteModalProps) {
  const cityDef = getCityDef(city.cityId);
  const [lead, ...archive] = city.gazette;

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
