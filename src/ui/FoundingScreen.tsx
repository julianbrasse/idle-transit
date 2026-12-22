import { useState } from 'react';
import {
  COMPANY_NAME_PRESETS,
  EMBLEM_OPTIONS,
  LIVERY_COLORS,
  getVariantsForMode,
} from '../sim/catalog';
import { CITY_LIST } from '../sim/cities';
import type { CityId, EmblemId, FoundingConfig } from '../sim/types';
import { IconBus, IconEmblem, IconTram } from './Icons';

interface FoundingScreenProps {
  onLaunch: (config: FoundingConfig) => void;
}

function CityMiniMap({ cityId }: { cityId: CityId }) {
  if (cityId === 'vespera-bay') {
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" className="city-mini-map" aria-hidden="true">
        <rect width="240" height="120" fill="#060D17" />
        <path d="M0 0 H116 C126 24 114 48 122 68 C118 82 95 85 78 96 C55 108 26 112 0 120 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <path d="M104 86 C120 78 144 82 149 94 C149 108 130 115 110 110 C98 104 97 92 104 86 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <path d="M158 0 H240 V120 H188 C176 102 162 82 164 62 C156 42 162 20 158 0 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <line x1="118" y1="38" x2="160" y2="38" stroke="#577CA8" strokeWidth="3.5" />
        <line x1="106" y1="74" x2="115" y2="86" stroke="#577CA8" strokeWidth="3" />
        <line x1="147" y1="95" x2="173" y2="90" stroke="#577CA8" strokeWidth="3" />
        <path d="M49 78 L86 55 L86 24" fill="none" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="86" cy="55" r="5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2.5" />
        <circle cx="49" cy="78" r="3.5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2" />
        <circle cx="86" cy="24" r="3.5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2" />
      </svg>
    );
  }
  if (cityId === 'montclair-basin') {
    return (
      <svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" className="city-mini-map" aria-hidden="true">
        <rect width="240" height="120" fill="#060D17" />
        <path d="M0 0 H240 V40 C190 44 156 36 121 36 C88 36 48 44 0 48 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <path d="M96 60 C106 49 136 49 148 60 C148 73 136 78 121 78 C104 78 95 72 96 60 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <path d="M0 78 C46 76 82 86 121 84 C160 82 192 74 240 76 V120 H0 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
        <line x1="76" y1="38" x2="76" y2="80" stroke="#577CA8" strokeWidth="3" />
        <line x1="121" y1="36" x2="121" y2="50" stroke="#577CA8" strokeWidth="3" />
        <line x1="121" y1="78" x2="121" y2="84" stroke="#577CA8" strokeWidth="3" />
        <line x1="174" y1="39" x2="174" y2="79" stroke="#577CA8" strokeWidth="3" />
        <path d="M76 18 L174 18" fill="none" stroke="#A855F7" strokeWidth="2.5" strokeDasharray="4 3" />
        <path d="M121 26 L121 63 L121 98" fill="none" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" />
        <circle cx="121" cy="63" r="5" fill="#0B131F" stroke="#22D3EE" strokeWidth="2.5" />
        <circle cx="76" cy="18" r="3" fill="#0B131F" stroke="#A855F7" strokeWidth="2" />
        <circle cx="174" cy="18" r="3" fill="#0B131F" stroke="#A855F7" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" className="city-mini-map" aria-hidden="true">
      <rect width="240" height="120" fill="#060D17" />
      <path d="M0 0 H240 V42 C200 46 175 40 152 33 C122 25 94 31 64 40 C36 47 16 44 0 40 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
      <path d="M72 56 C96 44 134 44 156 56 C162 66 150 75 128 77 C98 78 72 72 72 56 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
      <path d="M0 78 C36 74 66 80 95 87 C124 91 154 84 182 76 C206 72 224 75 240 76 V120 H0 Z" fill="#132234" stroke="#2D4F78" strokeWidth="1.5" />
      <line x1="114" y1="30" x2="114" y2="48" stroke="#577CA8" strokeWidth="3.5" />
      <line x1="106" y1="75" x2="106" y2="90" stroke="#577CA8" strokeWidth="3.5" />
      <line x1="190" y1="42" x2="190" y2="76" stroke="#577CA8" strokeWidth="3.5" />
      <path d="M114 24 L114 60 L106 96" fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="114" cy="60" r="5" fill="#0B131F" stroke="#F59E0B" strokeWidth="2.5" />
      <circle cx="114" cy="24" r="3.5" fill="#0B131F" stroke="#F59E0B" strokeWidth="2" />
      <circle cx="106" cy="96" r="3.5" fill="#0B131F" stroke="#F59E0B" strokeWidth="2" />
    </svg>
  );
}

export function FoundingScreen({ onLaunch }: FoundingScreenProps) {
  const [companyName, setCompanyName] = useState(COMPANY_NAME_PRESETS[0]);
  const [emblem, setEmblem] = useState<EmblemId>('compass');
  const [liveryColor, setLiveryColor] = useState(LIVERY_COLORS[0].hex);
  const [cityId, setCityId] = useState<CityId>('vespera-bay');
  const [mode, setMode] = useState<'bus' | 'tram'>('bus');
  const [variantId, setVariantId] = useState('metrolink-artic');

  const variants = getVariantsForMode(mode);

  const handleModeChange = (nextMode: 'bus' | 'tram') => {
    setMode(nextMode);
    const list = getVariantsForMode(nextMode);
    setVariantId(list[1]?.id ?? list[0].id);
  };

  const handleRandomName = () => {
    const idx = Math.floor(Math.random() * COMPANY_NAME_PRESETS.length);
    setCompanyName(COMPANY_NAME_PRESETS[idx]);
  };

  return (
    <main className="founding-shell">
      <div className="founding-container">
        <header className="founding-header">
          <img src="./icon-192.png" alt="Idle Transit" className="founding-brand-icon" />
          <div>
            <h1>Idle Transit</h1>
            <p>Found your civic transit authority — offline, ad-free, built for real networks.</p>
          </div>
        </header>

        <section className="panel-block">
          <div className="panel-row">
            <span className="section-label">Authority Identity</span>
            <button type="button" className="btn-secondary btn-sm" onClick={handleRandomName}>
              Randomize
            </button>
          </div>
          <input
            id="company-name-input"
            className="text-input"
            type="text"
            maxLength={32}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Transit Authority Name"
            aria-label="Company Name"
          />
          <div className="panel-row" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="section-label" style={{ marginBottom: 6 }}>Emblem</div>
              <div className="emblem-row">
                {EMBLEM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`emblem-btn ${emblem === opt.id ? 'selected' : ''}`}
                    onClick={() => setEmblem(opt.id)}
                    aria-label={opt.label}
                    style={emblem === opt.id ? { color: liveryColor } : undefined}
                  >
                    <IconEmblem id={opt.id} size={20} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="section-label" style={{ marginBottom: 6 }}>Livery</div>
              <div className="swatch-row">
                {LIVERY_COLORS.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    className={`swatch-btn ${liveryColor === sw.hex ? 'selected' : ''}`}
                    onClick={() => setLiveryColor(sw.hex)}
                    aria-label={sw.label}
                  >
                    <span style={{ background: sw.hex }} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="panel-block">
          <span className="section-label">Starting City</span>
          <div className="city-select-grid">
            {CITY_LIST.map((city) => (
              <button
                key={city.id}
                type="button"
                id={`select-city-${city.id}`}
                className={`city-card ${cityId === city.id ? 'selected' : ''}`}
                onClick={() => setCityId(city.id)}
              >
                <CityMiniMap cityId={city.id} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-primary)' }}>
                    {city.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--signal-cyan)', marginTop: 1 }}>
                    {city.regionLabel}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {city.subtitle}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="panel-block">
          <span className="section-label">Starting Transit Mode</span>
          <div className="mode-toggle-grid">
            <button
              type="button"
              id="select-mode-bus"
              className={`mode-btn ${mode === 'bus' ? 'selected' : ''}`}
              onClick={() => handleModeChange('bus')}
            >
              <IconBus size={18} />
              City Bus (B1)
            </button>
            <button
              type="button"
              id="select-mode-tram"
              className={`mode-btn tram ${mode === 'tram' ? 'selected' : ''}`}
              onClick={() => handleModeChange('tram')}
            >
              <IconTram size={18} />
              Tram / LRT (T1)
            </button>
          </div>

          <span className="section-label" style={{ marginTop: 6 }}>
            Starting Vehicle Variant
          </span>
          <div className="variant-list">
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                id={`select-variant-${v.id}`}
                className={`variant-card ${variantId === v.id ? 'selected' : ''}`}
                onClick={() => setVariantId(v.id)}
              >
                <div className="panel-row">
                  <span style={{ fontWeight: 800, fontSize: 14, color: 'var(--text-primary)' }}>
                    {v.name}
                  </span>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--signal-amber)' }}>
                    MAX {v.maxStops} STOPS
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{v.tagline}</div>
                <div className="stat-bars">
                  <div className="stat-cell">
                    <span className="stat-name">Cap</span>
                    <span className="stat-val">{v.capacity}</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, (v.capacity / 65) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-name">Speed</span>
                    <span className="stat-val">{v.speedMult.toFixed(2)}x</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, (v.speedMult / 1.5) * 100)}%`, background: 'var(--signal-emerald)' }} />
                    </div>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-name">Stops</span>
                    <span className="stat-val">{v.maxStops}</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, (v.maxStops / 8) * 100)}%`, background: 'var(--signal-amber)' }} />
                    </div>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-name">Reliab.</span>
                    <span className="stat-val">{v.reliability}%</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${v.reliability}%`, background: 'var(--signal-sky)' }} />
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        <button
          id="launch-company-btn"
          type="button"
          className="btn-primary launch-btn"
          onClick={() =>
            onLaunch({
              companyName,
              emblem,
              liveryColor,
              startingCityId: cityId,
              startingMode: mode,
              startingVariantId: variantId,
            })
          }
        >
          Launch {CITY_LIST.find((c) => c.id === cityId)?.name} Operations
        </button>
        <div className="zero-dark-note">
          100% offline. Zero ads. Zero purchases. Zero artificial wait timers.
        </div>
      </div>
    </main>
  );
}
