import React from 'react';
import { getCityDef } from '../sim/cities';
import type { CityId, CityState, ThemeMode, Vec2 } from '../sim/types';

export interface CityMapPreviewProps {
  cityId: CityId;
  city?: CityState;
  theme?: ThemeMode;
  viewport?: { x: number; y: number; w: number; h: number } | null;
  onPanTo?: (worldPos: Vec2) => void;
  className?: string;
  compact?: boolean;
}

function ptsToStr(pts: Vec2[]): string {
  return pts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');
}

export const CityMapPreview: React.FC<CityMapPreviewProps> = ({
  cityId,
  city,
  theme = 'dark',
  viewport,
  onPanTo,
  className = '',
  compact = false,
}) => {
  const def = getCityDef(cityId);
  const isLight = theme === 'light';

  const waterFill = isLight ? '#c8e0ee' : '#0a1929';
  const landFill = isLight ? '#eef2e6' : '#1b2b3d';
  const landStroke = isLight ? '#7fa6ba' : '#35506b';
  const parkFill = isLight ? '#cde3c0' : '#1a3832';
  const bridgeStroke = isLight ? '#94a3b8' : '#5b728c';
  const roadStroke = isLight ? 'rgba(100,116,139,0.28)' : 'rgba(148,163,184,0.2)';
  const gatewayColor = isLight ? '#d97706' : '#fbbf24';
  const hubColor = isLight ? '#0284c7' : '#38bdf8';

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPanTo) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * def.worldWidth;
    const y = ((e.clientY - rect.top) / rect.height) * def.worldHeight;
    onPanTo({ x, y });
  };

  const unlockedSet = city ? new Set(city.unlockedDistrictIds ?? []) : null;

  const isLandlocked = def.terrainMode === 'landlocked';

  return (
    <svg
      className={`city-map-preview ${compact ? 'compact' : ''} ${onPanTo ? 'interactive' : ''} ${className}`}
      viewBox={`0 0 ${def.worldWidth} ${def.worldHeight}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ background: isLandlocked ? landFill : waterFill }}
      onClick={handleClick}
      role={onPanTo ? 'button' : 'img'}
      aria-label={`${def.name} map overview`}
    >
      {/* Organic shallow water halos (island mode only) */}
      {!isLandlocked &&
        def.landPolygons.map((poly, i) => (
          <polygon
            key={`sh-${i}`}
            points={ptsToStr(poly)}
            fill="none"
            stroke={isLight ? '#b4d5e8' : '#122940'}
            strokeWidth={110}
            strokeLinejoin="round"
          />
        ))}

      {/* True landmass polygons */}
      {!isLandlocked &&
        def.landPolygons.map((poly, i) => (
          <polygon
            key={`land-${i}`}
            points={ptsToStr(poly)}
            fill={landFill}
            stroke={landStroke}
            strokeWidth={24}
            strokeLinejoin="round"
          />
        ))}

      {/* Landlocked lakes */}
      {isLandlocked &&
        def.lakes?.map((lake, i) => (
          <g key={`lake-${i}`}>
            <polygon
              points={ptsToStr(lake)}
              fill="none"
              stroke={isLight ? '#b4d5e8' : '#122940'}
              strokeWidth={70}
              strokeLinejoin="round"
            />
            <polygon
              points={ptsToStr(lake)}
              fill={waterFill}
              stroke={landStroke}
              strokeWidth={20}
              strokeLinejoin="round"
            />
          </g>
        ))}

      {/* Subtle elevation contour outlines */}
      {def.elevationZones?.map((ez) => (
        <polygon
          key={`ez-${ez.id}`}
          points={ptsToStr(ez.polygon)}
          fill="none"
          stroke={isLight ? 'rgba(71,85,105,0.22)' : 'rgba(148,163,184,0.18)'}
          strokeWidth={14}
          strokeDasharray="48 32"
        />
      ))}

      {/* Locked districts soft veil (only when live city provided) */}
      {unlockedSet &&
        def.districts
          .filter((d) => !unlockedSet.has(d.id))
          .map((d) => (
            <polygon
              key={`lk-${d.id}`}
              points={ptsToStr(d.polygon)}
              fill={isLight ? 'rgba(51,65,85,0.14)' : 'rgba(5,10,18,0.42)'}
            />
          ))}

      {/* Parks */}
      {def.parks.map((pk) => (
        <polygon key={pk.id} points={ptsToStr(pk.polygon)} fill={parkFill} opacity={0.92} />
      ))}

      {/* Major roads for crisp urban structure */}
      {def.roads
        .filter((r) => r.tier !== 'local')
        .map((r) => (
          <polyline
            key={r.id}
            points={ptsToStr(r.points)}
            fill="none"
            stroke={roadStroke}
            strokeWidth={r.tier === 'highway' ? 28 : 16}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

      {/* Gateway edge corridor (rail / highway to edge) */}
      {def.gateway.edgeCorridor && def.gateway.edgeCorridor.length >= 2 && (
        <polyline
          points={ptsToStr(def.gateway.edgeCorridor)}
          fill="none"
          stroke={gatewayColor}
          strokeWidth={def.gateway.kind === 'euro-rail' ? 26 : 18}
          strokeDasharray={def.gateway.kind === 'euro-rail' ? undefined : '60 36'}
          opacity={0.78}
        />
      )}

      {/* Bridges */}
      {def.bridges.map((br) => (
        <line
          key={br.id}
          x1={br.from.x}
          y1={br.from.y}
          x2={br.to.x}
          y2={br.to.y}
          stroke={bridgeStroke}
          strokeWidth={34}
          strokeLinecap="round"
        />
      ))}

      {/* Live transit routes */}
      {city?.lines.map((line) => {
        const pts = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
        if (pts.length < 2) return null;
        return (
          <polyline
            key={line.id}
            points={ptsToStr(pts)}
            fill="none"
            stroke={line.color}
            strokeWidth={compact ? 40 : 46}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.95}
          />
        );
      })}

      {/* Landmarks */}
      {def.landmarks.map((lm) => (
        <circle
          key={lm.id}
          cx={lm.pos.x}
          cy={lm.pos.y}
          r={compact ? 42 : 48}
          fill={isLight ? '#64748b' : '#94a3b8'}
          opacity={0.45}
        />
      ))}

      {/* Live stations or starter hub/gateway markers */}
      {city ? (
        city.stations.map((st) => (
          <circle
            key={st.id}
            cx={st.pos.x}
            cy={st.pos.y}
            r={st.isHub ? 68 : st.isInternationalGateway ? 62 : 42}
            fill={st.isHub ? hubColor : st.isInternationalGateway ? gatewayColor : isLight ? '#fff' : '#0b1522'}
            stroke={st.alertLevel === 'crisis' ? '#ef4444' : st.isInternationalGateway ? gatewayColor : isLight ? '#0f172a' : '#e2e8f0'}
            strokeWidth={18}
          />
        ))
      ) : (
        <>
          <circle cx={def.hubPos.x} cy={def.hubPos.y} r={76} fill={hubColor} stroke={isLight ? '#fff' : '#06101c'} strokeWidth={22} />
          <circle cx={def.gateway.pos.x} cy={def.gateway.pos.y} r={68} fill={gatewayColor} stroke={isLight ? '#fff' : '#06101c'} strokeWidth={20} />
        </>
      )}

      {/* Interactive camera viewport box */}
      {viewport && (
        <rect
          x={viewport.x}
          y={viewport.y}
          width={Math.max(120, viewport.w)}
          height={Math.max(120, viewport.h)}
          fill="rgba(56, 189, 248, 0.1)"
          stroke={isLight ? '#0284c7' : '#38bdf8'}
          strokeWidth={28}
          rx={24}
        />
      )}
    </svg>
  );
};
