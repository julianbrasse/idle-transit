import { Frown, Meh, Pause, Play, Smile } from 'lucide-react';
import { getCityDef } from '../sim/cities';
import { formatMoney, formatRate, getRushPhaseInfo } from '../sim/engine';
import type { CityState, CompanyState } from '../sim/types';
import {
  IconClock,
  IconCompany,
  IconGazette,
  IconResearch,
} from './Icons';
import { IconButton } from './kit';

interface TopBarProps {
  company: CompanyState;
  city: CityState;
  paused: boolean;
  onTogglePause: () => void;
  onOpenStats: (tab: 'morale' | 'finance') => void;
  onOpenResearch: () => void;
  onOpenGazette: () => void;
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
  paused,
  onTogglePause,
  onOpenStats,
  onOpenResearch,
  onOpenGazette,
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
            <span>{paused ? 'PAUSED' : formatRate(netCashPerSec)}</span>
            {!paused && finesPerSec > 0 && (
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
            <svg width="36" height="36" viewBox="0 0 40 40">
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
              <MoraleIcon size={11} strokeWidth={2.5} style={{ color: moraleColor }} />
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

          <button
            id="pause-toggle-btn"
            type="button"
            className={`it-icon-btn pause-btn ${paused ? 'paused' : ''}`}
            onClick={onTogglePause}
            title={paused ? 'Resume Simulation (P)' : 'Pause Simulation (P)'}
            aria-label={paused ? 'Resume simulation' : 'Pause simulation'}
            aria-pressed={paused}
          >
            {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} />}
          </button>

          <IconButton
            id="top-company-btn"
            onClick={onOpenCompany}
            aria-label="Company HQ and Settings"
            title="Company HQ & Settings"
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
