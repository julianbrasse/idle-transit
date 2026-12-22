import { getCityDef } from '../sim/cities';
import { formatMoney, formatRate } from '../sim/engine';
import type { CityState, CompanyState } from '../sim/types';
import {
  IconCity,
  IconCompany,
  IconGazette,
  IconMoon,
  IconMute,
  IconSound,
  IconSun,
} from './Icons';

interface TopBarProps {
  company: CompanyState;
  city: CityState;
  onOpenCities: () => void;
  onOpenGazette: () => void;
  onToggleTheme: () => void;
  onToggleMute: () => void;
  onOpenCompany: () => void;
}

export function TopBar({
  company,
  city,
  onOpenCities,
  onOpenGazette,
  onToggleTheme,
  onToggleMute,
  onOpenCompany,
}: TopBarProps) {
  const cityDef = getCityDef(city.cityId);
  const { netCashPerSec, finesPerSec, crisisStationCount } = city.telemetry;
  const isDebt = city.cash < 0;
  const latestArticle = city.gazette[0];
  const morale = Math.round(city.morale);
  const moraleColor =
    morale < 45 ? 'var(--signal-crimson)' : morale < 65 ? 'var(--signal-amber)' : 'var(--signal-emerald)';
  const r = 16.5;
  const circ = 2 * Math.PI * r;
  const dash = circ * (Math.max(0, Math.min(100, morale)) / 100);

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
          <IconCity size={14} strokeWidth={2.2} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cityDef.name}</span>
        </button>

        <div className="treasury-pill">
          <div id="treasury-cash" className={`treasury-cash ${isDebt ? 'debt' : ''}`}>
            {formatMoney(city.cash)}
          </div>
          <div
            className="treasury-sub"
            style={netCashPerSec < 0 ? { color: 'var(--signal-crimson)' } : undefined}
          >
            <span>{formatRate(netCashPerSec)}</span>
            {finesPerSec > 0 && (
              <span className="fine-tag">-{formatRate(finesPerSec).replace('+', '')}</span>
            )}
          </div>
        </div>

        <div className="top-actions">
          <div
            className="morale-dial"
            title={`Local Civic Morale in ${cityDef.name}: ${morale}%`}
            aria-label={`Civic Morale ${morale} percent`}
          >
            <svg width="40" height="40" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r={r} fill="var(--surface-well)" stroke="var(--border-steel)" strokeWidth="3.5" />
              <circle
                cx="20"
                cy="20"
                r={r}
                fill="none"
                stroke={moraleColor}
                strokeWidth="3.5"
                strokeDasharray={`${dash} ${circ}`}
                strokeLinecap="round"
                transform="rotate(-90 20 20)"
              />
            </svg>
            <span>{morale}</span>
          </div>
          <button
            id="theme-toggle-btn"
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={company.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {company.theme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
          </button>
          <button
            id="mute-toggle-btn"
            type="button"
            className="icon-btn"
            onClick={onToggleMute}
            aria-label={company.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {company.muted ? <IconMute size={15} /> : <IconSound size={15} />}
          </button>
          <button
            id="top-company-btn"
            type="button"
            className="icon-btn"
            onClick={onOpenCompany}
            aria-label="Company HQ and Research"
          >
            <IconCompany size={15} />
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
          <IconGazette size={12} strokeWidth={2.4} />
          {crisisStationCount > 0 ? 'Alert' : 'Gazette'}
        </span>
        <span className="gazette-headline">
          {latestArticle ? latestArticle.headline : `${cityDef.name} operations nominal`}
        </span>
        <span className="gazette-strip-cta">Read</span>
      </button>
    </header>
  );
}
