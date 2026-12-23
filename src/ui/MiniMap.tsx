import { getCityDef } from '../sim/cities';
import type { CityState, Vec2 } from '../sim/types';

interface MiniMapProps {
  city: CityState;
  viewport: { x: number; y: number; w: number; h: number };
  onPanTo: (worldPos: Vec2) => void;
}

export function MiniMap({ city, viewport, onPanTo }: MiniMapProps) {
  const def = getCityDef(city.cityId);

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onPanTo({ x: nx * def.worldWidth, y: ny * def.worldHeight });
  };

  return (
    <div className="minimap-card" id="world-minimap" role="region" aria-label="City Overview Mini-Map">
      <svg
        viewBox={`0 0 ${def.worldWidth} ${def.worldHeight}`}
        preserveAspectRatio="xMidYMid slice"
        className="minimap-svg"
        onClick={handleClick}
      >
        <rect width={def.worldWidth} height={def.worldHeight} fill="var(--bg-ocean)" />
        {def.landPolygons.map((poly, idx) => (
          <polygon
            key={idx}
            points={poly.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="var(--surface-card-hi)"
            stroke="var(--border-steel-hi)"
            strokeWidth="18"
          />
        ))}
        {city.lines.map((line) => {
          const pts = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
          if (pts.length < 2) return null;
          return (
            <polyline
              key={line.id}
              points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={line.color}
              strokeWidth="36"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
        {def.landmarks.map((lm) => (
          <polygon
            key={lm.id}
            points={`${lm.pos.x},${lm.pos.y - 42} ${lm.pos.x + 42},${lm.pos.y} ${lm.pos.x},${lm.pos.y + 42} ${lm.pos.x - 42},${lm.pos.y}`}
            fill="rgba(56, 189, 248, 0.55)"
            stroke="var(--bg-ocean)"
            strokeWidth="10"
          />
        ))}
        {city.stations.map((st) =>
          st.isInternationalGateway ? (
            <g key={st.id}>
              <circle
                cx={st.pos.x}
                cy={st.pos.y}
                r={76}
                fill="rgba(251, 191, 36, 0.25)"
                stroke="#FBBF24"
                strokeWidth="22"
              />
              <circle
                cx={st.pos.x}
                cy={st.pos.y}
                r={36}
                fill="#FBBF24"
                stroke="var(--bg-ocean)"
                strokeWidth="12"
              />
            </g>
          ) : (
            <circle
              key={st.id}
              cx={st.pos.x}
              cy={st.pos.y}
              r={st.isHub ? 62 : st.crisisActive ? 54 : 38}
              fill={st.crisisActive ? '#EF4444' : st.isHub ? '#FFFFFF' : 'var(--text-primary)'}
              stroke="var(--bg-ocean)"
              strokeWidth="14"
            />
          )
        )}
        <rect
          x={Math.max(0, viewport.x)}
          y={Math.max(0, viewport.y)}
          width={Math.min(def.worldWidth, viewport.w)}
          height={Math.min(def.worldHeight, viewport.h)}
          fill="rgba(34, 211, 238, 0.14)"
          stroke="#22D3EE"
          strokeWidth="28"
          rx="18"
        />
      </svg>
    </div>
  );
}
