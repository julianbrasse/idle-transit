import { useState } from 'react';
import {
  EMBLEM_OPTIONS,
  TRANSIT_COLORS,
  generateRandomIdentity,
  getVariantsForMode,
} from '../sim/catalog';
import { getAllCities } from '../sim/cities';
import type { CityId, EmblemId, FoundingConfig } from '../sim/types';
import { CityMapPreview } from './CityMapPreview';
import { IconBus, IconEmblem, IconTram } from './Icons';
import { Button, ColorSwatchPicker } from './kit';

interface FoundingScreenProps {
  onLaunch: (config: FoundingConfig) => void;
}

export function FoundingScreen({ onLaunch }: FoundingScreenProps) {
  const [companyName, setCompanyName] = useState('Northstar Transit Co.');
  const [emblem, setEmblem] = useState<EmblemId>('compass');
  const [liveryColor, setLiveryColor] = useState(TRANSIT_COLORS[0].hex);
  const [cityId, setCityId] = useState<CityId>('vespera-bay');
  const [mode, setMode] = useState<'bus' | 'tram'>('bus');
  const [variantId, setVariantId] = useState('solaris-urbino-12');

  const allCities = getAllCities();
  const variants = getVariantsForMode(mode).filter((v) => v.starterUnlocked);

  const handleModeChange = (nextMode: 'bus' | 'tram') => {
    setMode(nextMode);
    const list = getVariantsForMode(nextMode).filter((v) => v.starterUnlocked);
    setVariantId(list[0]?.id ?? 'solaris-urbino-12');
  };

  const handleRandomIdentity = () => {
    const id = generateRandomIdentity();
    setCompanyName(id.name);
    setEmblem(id.emblem);
    setLiveryColor(id.liveryColor);
  };

  return (
    <main className="founding-shell">
      <div className="founding-container">
        <header className="founding-header">
          <img src="./icon-192.png" alt="Idle Transit" className="founding-brand-icon" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1>Idle Transit</h1>
            <p>Found your civic transit authority — offline, ad-free, built for real networks.</p>
          </div>
          <a
            id="founding-map-studio-link"
            href="./map-builder.html"
            className="btn-secondary btn-sm"
            style={{ textDecoration: 'none', alignSelf: 'center', flexShrink: 0 }}
          >
            Map Studio
          </a>
        </header>

        <section className="panel-block">
          <div className="panel-row">
            <span className="section-label">Authority Identity</span>
            <Button id="randomize-identity-btn" variant="surface" size="sm" onClick={handleRandomIdentity}>
              Randomize
            </Button>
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
          <div className="panel-row" style={{ flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>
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
            <div style={{ flex: '1 1 200px' }}>
              <div className="section-label" style={{ marginBottom: 6 }}>Livery (12 colors)</div>
              <ColorSwatchPicker
                idPrefix="founding-color"
                value={liveryColor}
                onChange={setLiveryColor}
              />
            </div>
          </div>
        </section>

        <section className="panel-block">
          <span className="section-label">Starting City ({allCities.length})</span>
          <div className="city-select-grid">
            {allCities.map((city) => (
              <button
                key={city.id}
                type="button"
                id={`select-city-${city.id}`}
                className={`city-card ${cityId === city.id ? 'selected' : ''}`}
                onClick={() => setCityId(city.id)}
              >
                <CityMapPreview cityId={city.id} theme="dark" compact />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-primary)' }}>
                    {city.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--signal-cyan)', marginTop: 1 }}>
                    {city.regionLabel}{city.isCustom ? ' · Custom' : ''}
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
              Bus (B1)
            </button>
            <button
              type="button"
              id="select-mode-tram"
              className={`mode-btn tram ${mode === 'tram' ? 'selected' : ''}`}
              onClick={() => handleModeChange('tram')}
            >
              <IconTram size={18} />
              Tram (T1)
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
                      <div className="bar-fill" style={{ width: `${Math.min(100, (v.capacity / 120) * 100)}%` }} />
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
                      <div className="bar-fill" style={{ width: `${Math.min(100, (v.maxStops / 12) * 100)}%`, background: 'var(--signal-amber)' }} />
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
          Launch {allCities.find((c) => c.id === cityId)?.name} Operations
        </button>
        <div className="zero-dark-note">
          100% offline. Zero ads. Zero purchases. Zero artificial wait timers.
        </div>
      </div>
    </main>
  );
}
