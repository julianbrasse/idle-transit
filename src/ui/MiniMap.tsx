import type { CityState, ThemeMode, Vec2 } from '../sim/types';
import { CityMapPreview } from './CityMapPreview';

interface MiniMapProps {
  city: CityState;
  viewport: { x: number; y: number; w: number; h: number };
  onPanTo: (worldPos: Vec2) => void;
  theme?: ThemeMode;
}

export function MiniMap({ city, viewport, onPanTo, theme = 'dark' }: MiniMapProps) {
  return (
    <div className="minimap-card" id="world-minimap" role="region" aria-label="City Overview Mini-Map">
      <CityMapPreview
        cityId={city.cityId}
        city={city}
        theme={theme}
        viewport={viewport}
        onPanTo={onPanTo}
        className="minimap-svg"
        compact
      />
    </div>
  );
}
