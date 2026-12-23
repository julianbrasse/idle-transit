import { Smile, Meh, Frown } from 'lucide-react';
import { getCityDef } from '../sim/cities';
import { formatMoney, formatRate, getRushPhaseInfo } from '../sim/engine';
import type { CityState, CompanyState } from '../sim/types';
import {
  IconClock,
  IconCompany,
  IconGazette,
  IconMoon,
  IconMute,
  IconResearch,
  IconSound,
  IconSun,
} from './Icons';
import { IconButton } from './kit';

interface TopBarProps {
  company: CompanyState;
  city: CityState;
  onOpenStats: (tab: 'morale' | 'finance') => void;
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
  onOpenStats,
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
  const MoraleIcon = morale < 45 ? Frown : morale < 65 ? Meh : Smile;

  return (
    <header className="top-chrome">
      <div className="top-bar">
        <button
          id="top-stats-btn"
          type="button"
          className="treasury-pill clickable"
          style={{ margin: 0, maxWidth: 240 }}
          onClick={() => onOpenStats('finance')}
          title="Open Fares & Finance Stats"
          aria-label="Open Fares and Finance Stats"
        >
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
        </button>

        <div className="top-actions">
          <button
            id="top-morale-btn"
            type="button"
            className="morale-dial clickable"
            onClick={() => onOpenStats('morale')}
            title={`Happiness: ${morale}% — Tap for breakdown, Pop & Tourism`}
            aria-label={`Happiness ${morale} percent. Tap for breakdown`}
          >
            <svg width="38" height="38" viewBox="0 0 40 40">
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
            <div className="morale-dial-inner">
              <MoraleIcon size={12} strokeWidth={2.5} style={{ color: moraleColor }} />
              <span>{morale}</span>
            </div>
          </button>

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

          <IconButton
            id="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={company.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {company.theme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
          </IconButton>

          <IconButton
            id="mute-toggle-btn"
            onClick={onToggleMute}
            aria-label={company.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {company.muted ? <IconMute size={15} /> : <IconSound size={15} />}
          </IconButton>

          <IconButton
            id="top-company-btn"
            onClick={onOpenCompany}
            aria-label="Company HQ"
          >
            <IconCompany size={15} />
          </IconButton>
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
