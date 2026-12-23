import { Frown, Meh, Pause, Play, Smile } from 'lucide-react';
import { getCityDef } from '../sim/cities';
import { formatMoney, formatRate, getRushPhaseInfo } from '../sim/engine';
import type { CityState, CompanyState } from '../sim/types';
import {
  IconClock,
  IconGazette,
  IconHelp,
  IconResearch,
  IconSettings,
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
  onOpenManual: () => void;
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
  onOpenManual,
}: TopBarProps) {
  const cityDef = getCityDef(city.cityId);
  const { netCashPerSec, finesPerSec, crisisStationCount } = city.telemetry;
  const isDebt = city.cash < 0;
  const latestArticle = city.gazette[0];
  const morale = Math.round(city.morale);
  const moraleColor =
    morale < 45 ? 'var(--signal-crimson)' : morale < 65 ? 'var(--signal-amber)' : 'var(--signal-emerald)';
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
            className="topbar-happiness-pill mono clickable"
            onClick={() => onOpenStats('morale')}
            title={`Commuter Happiness: ${morale}% — Tap for breakdown, Pop & Tourism`}
            aria-label={`Commuter Happiness ${morale} percent. Tap for breakdown`}
          >
            <MoraleIcon size={13} strokeWidth={2.4} style={{ color: moraleColor }} />
            <span>{morale}%</span>
            <span className="happiness-bar-track" aria-hidden="true">
              <span
                className="happiness-bar-fill"
                style={{ width: `${Math.max(0, Math.min(100, morale))}%`, background: moraleColor }}
              />
            </span>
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
            id="top-manual-btn"
            onClick={onOpenManual}
            aria-label="Transit Field Manual"
            title="Field Manual (?)"
          >
            <IconHelp size={15} />
          </IconButton>

          <IconButton
            id="top-company-btn"
            onClick={onOpenCompany}
            aria-label="Settings and HQ"
            title="Settings & HQ"
          >
            <IconSettings size={15} />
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
