import { getCityDef } from '../sim/cities';
import { formatMoney, formatRate } from '../sim/engine';
import type { CityState, CompanyState } from '../sim/types';
import { IconCity, IconGazette, IconMute, IconSound, IconCompany } from './Icons';

interface TopBarProps {
  company: CompanyState;
  city: CityState;
  onOpenCities: () => void;
  onOpenGazette: () => void;
  onToggleMute: () => void;
  onOpenCompany: () => void;
}

export function TopBar({
  company,
  city,
  onOpenCities,
  onOpenGazette,
  onToggleMute,
  onOpenCompany,
}: TopBarProps) {
  const cityDef = getCityDef(city.cityId);
  const { netCashPerSec, finesPerSec, crisisStationCount } = city.telemetry;
  const isDebt = city.cash < 0;
  const latestArticle = city.gazette[0];
  const moraleClass =
    city.morale < 45 ? 'crisis' : city.morale < 65 ? 'warn' : '';

  return (
    <header className="top-chrome">
      <div className="top-bar">
        <button
          id="top-city-btn"
          type="button"
          className="city-pill"
          onClick={onOpenCities}
          title="Switch city"
        >
          <IconCity size={14} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cityDef.name}</span>
        </button>

        <div className="treasury-cluster">
          <div id="treasury-cash" className={`treasury-cash ${isDebt ? 'debt' : ''}`}>
            {formatMoney(city.cash)}
          </div>
          <div className="treasury-sub" style={netCashPerSec < 0 ? { color: 'var(--signal-crimson)' } : undefined}>
            <span>{formatRate(netCashPerSec)}</span>
            {finesPerSec > 0 && (
              <span className="fine-tag">-{formatRate(finesPerSec).replace('+', '')}</span>
            )}
          </div>
        </div>

        <div className="top-actions">
          <div
            className={`morale-chip ${moraleClass}`}
            title={`Local Civic Morale in ${cityDef.name}`}
          >
            {Math.round(city.morale)}%
          </div>
          <button
            id="mute-toggle-btn"
            type="button"
            className="icon-btn"
            onClick={onToggleMute}
            aria-label={company.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {company.muted ? <IconMute size={16} /> : <IconSound size={16} />}
          </button>
          <button
            id="top-company-btn"
            type="button"
            className="icon-btn"
            onClick={onOpenCompany}
            aria-label="Company profile"
          >
            <IconCompany size={16} />
          </button>
        </div>
      </div>

      <button
        id="gazette-ticker-btn"
        type="button"
        className="gazette-strip"
        onClick={onOpenGazette}
      >
        <span className={`gazette-kicker ${crisisStationCount > 0 ? 'crisis' : ''}`}>
          <IconGazette size={13} />
          Gazette
        </span>
        <span className="gazette-headline">
          {latestArticle ? latestArticle.headline : `${cityDef.name} operations nominal`}
        </span>
        <span className="gazette-strip-cta">Read</span>
      </button>
    </header>
  );
}
