import { getCityDef } from '../sim/cities';
import { formatMoney, formatRate, getRushPhaseInfo } from '../sim/engine';
import type { CityState, CompanyState } from '../sim/types';
import {
  IconCity,
  IconClock,
  IconCompany,
  IconGazette,
  IconMoon,
  IconMute,
  IconResearch,
  IconSound,
  IconSun,
} from './Icons';

interface TopBarProps {
  company: CompanyState;
  city: CityState;
  onOpenCities: () => void;
  onOpenResearch: () => void;
  onOpenGazette: () => void;
  onToggleTheme: () => void;
  onToggleMute: () => void;
  onOpenCompany: () => void;
}

function formatClock(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((((hour % 1) + 1) % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m - (m % 5)).padStart(2, '0')}`;
}

export function TopBar({
  company,
  city,
  onOpenCities,
  onOpenResearch,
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
  const rush = getRushPhaseInfo(city.clockHour ?? 7.5);
  const ev = city.activeCivicEvent;
  const hasOfferedEvent = ev?.status === 'offered';
  const hasActiveEvent = ev?.status === 'active';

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
          <button
            id="top-bp-btn"
            type="button"
            className="bp-pill mono"
            onClick={onOpenResearch}
            title="Open Research Tree"
            aria-label={`Blueprints: ${company.blueprints}. Open Research Tree`}
          >
            <IconResearch size={12} strokeWidth={2.4} />
            <span>{company.blueprints}</span>
          </button>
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
            aria-label="Company HQ"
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
        <span
          className={`gazette-kicker ${
            crisisStationCount > 0 ? 'crisis' : hasOfferedEvent || hasActiveEvent ? 'event' : ''
          }`}
        >
          <IconGazette size={12} strokeWidth={2.4} />
          {crisisStationCount > 0
            ? 'Alert'
            : hasOfferedEvent
              ? 'Charter'
              : hasActiveEvent
                ? `${Math.ceil(ev.remainingSec)}s`
                : 'Gazette'}
        </span>
        <span className="gazette-headline">
          {hasOfferedEvent
            ? `${ev.title} (${ev.districtName}) — Tap to accept`
            : hasActiveEvent
              ? `${ev.title} active · +${Math.round((ev.fareMult - 1) * 100)}% fares`
              : latestArticle
                ? latestArticle.headline
                : `${cityDef.name} operations nominal`}
        </span>
        <span
          id="clock-rush-pill"
          className={`clock-rush-pill mono ${
            rush.phase === 'morning-rush' || rush.phase === 'evening-rush'
              ? 'rush'
              : rush.phase === 'night'
                ? 'night'
                : ''
          }`}
        >
          <IconClock size={11} strokeWidth={2.4} />
          {formatClock(city.clockHour ?? 7.5)} {rush.phase === 'morning-rush' || rush.phase === 'evening-rush' ? 'RUSH' : rush.phase === 'night' ? 'NIGHT' : ''}
        </span>
      </button>
    </header>
  );
}
