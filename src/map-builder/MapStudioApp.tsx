import { useMemo, useRef, useState } from 'react';
import { CITY_LIST } from '../sim/cities';
import {
  createBlankIslandTemplate,
  createBlankLandlockedTemplate,
  computeAdjacentDistrictIds,
  createAlpineValleyTemplate,
  deleteCustomCityDef,
  loadCustomCityDefs,
  saveCustomCityDef,
  validateCustomCityDef,
} from '../sim/customMaps';
import type {
  CityDef,
  DistrictDef,
  GatewayKind,
  LandmarkDef,
  RoadSegment,
  TerrainMode,
  Vec2,
} from '../sim/types';

type DistrictKind = DistrictDef['kind'];
type LandmarkKind = LandmarkDef['kind'];
type ModeRestriction = NonNullable<DistrictDef['modeRestriction']>;
type RoadTier = RoadSegment['tier'];
import {
  IconCheck,
  IconDownload,
  IconLandmark,
  IconMove,
  IconPlus,
  IconRecenter,
  IconTrash,
  IconUpload,
} from '../ui/Icons';
import { Badge, Button, Card, SegmentedTabs } from '../ui/kit';

type StudioTool =
  | 'pan'
  | 'hub'
  | 'gateway'
  | 'road'
  | 'bridge'
  | 'lake'
  | 'land'
  | 'river'
  | 'district'
  | 'landmark';

const TOOL_HINTS: Record<StudioTool, string> = {
  pan: 'Drag to pan · Scroll to zoom · Inspect terrain, roads, and landmarks',
  hub: 'Click anywhere on solid land to relocate the Central Hub',
  gateway: 'Click on solid land to move the International Gateway & auto-link map edge',
  road: 'Click points to draw a road polyline · Click "Finish" when done',
  bridge: 'Click start point, then end point to span water with a bridge',
  lake: 'Click 3+ vertices around a lake basin · Click "Finish" to carve water',
  land: 'Click 3+ vertices to paint an island land polygon · Click "Finish"',
  river: 'Click 2+ points to carve a winding river, then click Finish',
  district: 'Click to stamp a city district rectangle (with optional mode restriction)',
  landmark: 'Click to place a tourist/commuter landmark generating extra demand',
};

function pointsToStr(pts: Vec2[]): string {
  return pts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(' ');
}

function makeEdgeCorridor(pos: Vec2, w: number, h: number): Vec2[] {
  const dLeft = pos.x;
  const dRight = w - pos.x;
  const dTop = pos.y;
  const dBottom = h - pos.y;
  const minD = Math.min(dLeft, dRight, dTop, dBottom);
  if (minD === dRight) return [pos, { x: w, y: pos.y }];
  if (minD === dLeft) return [pos, { x: 0, y: pos.y }];
  if (minD === dBottom) return [pos, { x: pos.x, y: h }];
  return [pos, { x: pos.x, y: 0 }];
}

function stampRect(cx: number, cy: number, halfW: number, halfH: number, maxW: number, maxH: number): Vec2[] {
  const x1 = Math.max(40, Math.round(cx - halfW));
  const y1 = Math.max(40, Math.round(cy - halfH));
  const x2 = Math.min(maxW - 40, Math.round(cx + halfW));
  const y2 = Math.min(maxH - 40, Math.round(cy + halfH));
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ];
}

export function MapStudioApp() {
  const [mapDef, setMapDef] = useState<CityDef>(() => createAlpineValleyTemplate());
  const [savedMaps, setSavedMaps] = useState<CityDef[]>(() => loadCustomCityDefs());
  const [tool, setTool] = useState<StudioTool>('pan');
  const [roadTier, setRoadTier] = useState<RoadTier>('arterial');
  const [riverWidth, setRiverWidth] = useState<number>(65);
  const [districtRestriction, setDistrictRestriction] = useState<ModeRestriction | 'none'>('none');
  const [districtKind, setDistrictKind] = useState<DistrictKind>('residential');
  const [landmarkKind, setLandmarkKind] = useState<LandmarkKind>('observatory');
  const [pendingPts, setPendingPts] = useState<Vec2[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [view, setView] = useState<{ cx: number; cy: number; zoom: number }>({
    cx: 1800,
    cy: 1300,
    zoom: 0.34,
  });

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; cx: number; cy: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    cx: 1800,
    cy: 1300,
    moved: false,
  });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const validation = useMemo(() => validateCustomCityDef(mapDef), [mapDef]);

  const toWorld = (clientX: number, clientY: number): Vec2 => {
    const svg = svgRef.current;
    if (!svg) return { x: mapDef.worldWidth / 2, y: mapDef.worldHeight / 2 };
    const rect = svg.getBoundingClientRect();
    const vbW = rect.width / view.zoom;
    const vbH = rect.height / view.zoom;
    const x = view.cx - vbW / 2 + ((clientX - rect.left) / rect.width) * vbW;
    const y = view.cy - vbH / 2 + ((clientY - rect.top) / rect.height) * vbH;
    return {
      x: Math.max(0, Math.min(mapDef.worldWidth, Math.round(x))),
      y: Math.max(0, Math.min(mapDef.worldHeight, Math.round(y))),
    };
  };

  const resetView = (def: CityDef = mapDef) => {
    setView({ cx: def.worldWidth / 2, cy: def.worldHeight / 2, zoom: 0.32 });
  };

  const applyPreset = (kind: 'ski' | 'valley' | 'island') => {
    const next =
      kind === 'ski'
        ? createAlpineValleyTemplate()
        : kind === 'valley'
          ? createBlankLandlockedTemplate()
          : createBlankIslandTemplate();
    setMapDef(next);
    setPendingPts([]);
    resetView(next);
    setStatusMsg(`Loaded ${next.name} preset.`);
  };

  const cloneBuiltInCity = (src: CityDef) => {
    const cloned: CityDef = JSON.parse(JSON.stringify(src)) as CityDef;
    cloned.id = `custom-${src.id}-remix`;
    cloned.name = `${src.name} (Remix)`;
    cloned.isCustom = true;
    setMapDef(cloned);
    setPendingPts([]);
    resetView(cloned);
    setStatusMsg(`Cloned ${src.name} as editable template.`);
  };

  const commitPending = () => {
    if (tool === 'road' && pendingPts.length >= 2) {
      setMapDef((prev) => ({
        ...prev,
        roads: [
          ...prev.roads,
          { id: `rd-${Date.now()}`, tier: roadTier, points: pendingPts },
        ],
      }));
      setStatusMsg(`Added ${roadTier} road (${pendingPts.length} pts).`);
    } else if (tool === 'lake' && pendingPts.length >= 3) {
      setMapDef((prev) => ({
        ...prev,
        lakes: [...(prev.lakes ?? []), pendingPts],
      }));
      setStatusMsg(`Carved lake (${pendingPts.length} vertices).`);
    } else if (tool === 'river' && pendingPts.length >= 2) {
      setMapDef((prev) => ({
        ...prev,
        rivers: [
          ...(prev.rivers ?? []),
          {
            id: `rv-${Date.now()}`,
            name: `River ${(prev.rivers?.length ?? 0) + 1}`,
            width: riverWidth,
            extendsPastEdges: true,
            points: pendingPts,
          },
        ],
      }));
      setStatusMsg(`Carved river (${pendingPts.length} pts, ${riverWidth}px wide).`);
    } else if (tool === 'land' && pendingPts.length >= 3) {
      setMapDef((prev) => ({
        ...prev,
        landPolygons: [...prev.landPolygons, pendingPts],
      }));
      setStatusMsg(`Added land polygon (${pendingPts.length} vertices).`);
    }
    setPendingPts([]);
  };

  const handleCanvasClick = (worldPt: Vec2) => {
    if (tool === 'hub') {
      setMapDef((prev) => ({ ...prev, hubPos: worldPt }));
      setStatusMsg(`Moved Central Hub to (${worldPt.x}, ${worldPt.y}).`);
      return;
    }
    if (tool === 'gateway') {
      setMapDef((prev) => ({
        ...prev,
        gateway: {
          ...prev.gateway,
          pos: worldPt,
          edgeCorridor: makeEdgeCorridor(worldPt, prev.worldWidth, prev.worldHeight),
        },
      }));
      setStatusMsg(`Moved ${mapDef.gateway.name} to (${worldPt.x}, ${worldPt.y}).`);
      return;
    }
    if (tool === 'bridge') {
      if (pendingPts.length === 0) {
        setPendingPts([worldPt]);
      } else {
        setMapDef((prev) => ({
          ...prev,
          bridges: [
            ...prev.bridges,
            {
              id: `br-${Date.now()}`,
              name: `Bridge ${prev.bridges.length + 1}`,
              style: 'cable-stayed',
              from: pendingPts[0],
              to: worldPt,
              width: 32,
            },
          ],
        }));
        setPendingPts([]);
        setStatusMsg('Added bridge span.');
      }
      return;
    }
    if (tool === 'road' || tool === 'lake' || tool === 'river' || tool === 'land') {
      setPendingPts((prev) => [...prev, worldPt]);
      return;
    }

    if (tool === 'district') {
      const idx = mapDef.districts.length + 1;
      setMapDef((prev) => ({
        ...prev,
        districts: [
          ...prev.districts,
          {
            id: `dist-${Date.now()}`,
            name: `District ${idx}`,
            kind: districtKind,
            polygon: stampRect(worldPt.x, worldPt.y, 380, 280, prev.worldWidth, prev.worldHeight),
            demandDensity: districtKind === 'core' ? 1.55 : 1.25,
            blockDensity: districtKind === 'campus' ? 0.3 : 0.55,
            baseHeight: 0.5,
            labelPos: worldPt,
            unlockCost: idx <= 2 ? 0 : idx * 1200,
            starterUnlocked: idx <= 2,
            modeRestriction: districtRestriction === 'none' ? undefined : districtRestriction,
          },
        ],
      }));
      setStatusMsg(`Added District ${idx}${districtRestriction !== 'none' ? ` (${districtRestriction})` : ''}.`);
      return;
    }
    if (tool === 'landmark') {
      setMapDef((prev) => ({
        ...prev,
        landmarks: [
          ...prev.landmarks,
          {
            id: `lm-${Date.now()}`,
            name: `${landmarkKind.charAt(0).toUpperCase() + landmarkKind.slice(1)} Point`,
            kind: landmarkKind,
            pos: worldPt,
            radius: 180,
            demandBonus: 0.32,
          },
        ],
      }));
      setStatusMsg(`Placed ${landmarkKind} landmark.`);
    }
  };

  const handleSaveToGame = () => {
    const finalized: CityDef = {
      ...mapDef,
      districts: computeAdjacentDistrictIds(mapDef.districts),
    };
    const res = saveCustomCityDef(finalized);
    if (!res.ok) {
      setStatusMsg(`Save failed: ${res.errors[0]}`);
      return;
    }
    setMapDef(finalized);
    setSavedMaps(loadCustomCityDefs());
    setStatusMsg(`Saved "${finalized.name}" to Idle Transit! Open the game to play it.`);
  };

  const handleExportJson = () => {
    const finalized: CityDef = {
      ...mapDef,
      isCustom: true,
      districts: computeAdjacentDistrictIds(mapDef.districts),
    };
    const json = JSON.stringify(finalized, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mapDef.id || 'custom-map'}.idletransit-map.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg(`Exported ${mapDef.id}.idletransit-map.json`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = validateCustomCityDef(parsed);
      if (!res.ok || !res.cityDef) {
        setStatusMsg(`Invalid map: ${res.errors[0]}`);
        return;
      }
      setMapDef(res.cityDef);
      resetView(res.cityDef);
      setStatusMsg(`Imported "${res.cityDef.name}" from ${file.name}.`);
    } catch {
      setStatusMsg(`Could not parse JSON in ${file.name}.`);
    }
  };

  const undoLastForTool = () => {
    if (pendingPts.length > 0) {
      setPendingPts((prev) => prev.slice(0, -1));
      return;
    }
    setMapDef((prev) => {
      if (tool === 'road' && prev.roads.length > 1) return { ...prev, roads: prev.roads.slice(0, -1) };
      if (tool === 'bridge' && prev.bridges.length > 0) return { ...prev, bridges: prev.bridges.slice(0, -1) };
      if (tool === 'lake' && (prev.lakes?.length ?? 0) > 0) return { ...prev, lakes: (prev.lakes ?? []).slice(0, -1) };
      if (tool === 'land' && prev.landPolygons.length > 1) return { ...prev, landPolygons: prev.landPolygons.slice(0, -1) };
      if (tool === 'river' && (prev.rivers?.length ?? 0) > 0) return { ...prev, rivers: (prev.rivers ?? []).slice(0, -1) };
      if (tool === 'district' && prev.districts.length > 1) return { ...prev, districts: prev.districts.slice(0, -1) };
      if (tool === 'landmark' && prev.landmarks.length > 0) return { ...prev, landmarks: prev.landmarks.slice(0, -1) };
      return prev;
    });
  };

  const svgW = 1100;
  const svgH = 740;
  const vbW = svgW / view.zoom;
  const vbH = svgH / view.zoom;
  const vbX = view.cx - vbW / 2;
  const vbY = view.cy - vbH / 2;

  const gwColor =
    mapDef.gateway.kind === 'airport'
      ? '#38BDF8'
      : mapDef.gateway.kind === 'cruise-port'
        ? '#2DD4BF'
        : mapDef.gateway.kind === 'highway-bridge'
          ? '#FBBF24'
          : '#A78BFA';

  return (
    <div className="studio-shell">
      <header className="studio-topbar">
        <div className="studio-brand">
          <img src="./icon-192.png" alt="Idle Transit" />
          <div>
            <div className="studio-brand-title">Idle Transit Map Studio</div>
            <div className="studio-brand-sub">Standalone Island, Landlocked &amp; Alpine Map Editor</div>
          </div>
        </div>
        <div className="studio-topbar-actions">
          <Button id="studio-preset-ski" variant="surface" size="sm" onClick={() => applyPreset('ski')}>
            Alpine Valley Preset
          </Button>
          <Button id="studio-preset-valley" variant="surface" size="sm" onClick={() => applyPreset('valley')}>
            Landlocked Valley
          </Button>
          <Button id="studio-preset-island" variant="surface" size="sm" onClick={() => applyPreset('island')}>
            Island Preset
          </Button>
          <a href="./index.html" className="btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
            Back to Game
          </a>
        </div>
      </header>

      <div className="studio-workspace">
        <main className="studio-canvas-pane" aria-label="Map Studio Canvas">
          <div className="studio-toolbar" role="toolbar" aria-label="Map drawing tools">
            {(
              [
                ['pan', 'Pan'],
                ['hub', 'Hub'],
                ['gateway', 'Gateway'],
                ['road', 'Road'],
                ['bridge', 'Bridge'],
                ['lake', 'Lake'],
                ['land', 'Land'],
                ['river', 'River'],
                ['district', 'District'],
                ['landmark', 'Landmark'],
              ] as Array<[StudioTool, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                id={`studio-tool-${id}`}
                type="button"
                className={`studio-tool-chip ${tool === id ? 'active' : ''}`}
                onClick={() => {
                  setTool(id);
                  setPendingPts([]);
                }}
              >
                {id === 'pan' && <IconMove size={13} />}
                {id === 'landmark' && <IconLandmark size={13} />}
                {label}
              </button>
            ))}

            {(tool === 'road' || tool === 'lake' || tool === 'land') && pendingPts.length >= (tool === 'road' ? 2 : 3) && (
              <Button id="studio-finish-shape" variant="accent" size="sm" icon={<IconCheck size={13} />} onClick={commitPending}>
                Finish ({pendingPts.length})
              </Button>
            )}
            <Button variant="surface" size="sm" onClick={undoLastForTool}>
              Undo
            </Button>
          </div>

          <svg
            ref={svgRef}
            className="studio-svg"
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            style={{ cursor: tool === 'pan' ? 'grab' : 'crosshair' }}
            onPointerDown={(e) => {
              if (tool === 'pan' || e.button === 1 || e.button === 2 || e.shiftKey) {
                dragRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  cx: view.cx,
                  cy: view.cy,
                  moved: false,
                };
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore synthetic
                }
              } else {
                handleCanvasClick(toWorld(e.clientX, e.clientY));
              }
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = (e.clientX - dragRef.current.startX) / view.zoom;
              const dy = (e.clientY - dragRef.current.startY) / view.zoom;
              if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
              setView((prev) => ({
                ...prev,
                cx: dragRef.current.cx - dx,
                cy: dragRef.current.cy - dy,
              }));
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onWheel={(e) => {
              e.preventDefault();
              const factor = e.deltaY < 0 ? 1.15 : 0.87;
              setView((prev) => ({
                ...prev,
                zoom: Math.max(0.18, Math.min(1.6, prev.zoom * factor)),
              }));
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {/* Base water / landlocked valley background */}
            <rect
              x={-1000}
              y={-1000}
              width={mapDef.worldWidth + 2000}
              height={mapDef.worldHeight + 2000}
              fill={mapDef.terrainMode === 'landlocked' ? '#07111A' : '#061524'}
            />

            {/* Terrain Fill */}
            {mapDef.terrainMode === 'landlocked' ? (
              <rect
                x={0}
                y={0}
                width={mapDef.worldWidth}
                height={mapDef.worldHeight}
                fill="#132230"
                stroke="#334B61"
                strokeWidth={10}
              />
            ) : (
              mapDef.landPolygons.map((poly, i) => (
                <polygon
                  key={`land-${i}`}
                  points={pointsToStr(poly)}
                  fill="#152638"
                  stroke="#38BDF8"
                  strokeOpacity={0.35}
                  strokeWidth={6}
                />
              ))
            )}

            {/* Carved Rivers & Lakes — 2-pass unified merge (no seam at river mouths) */}
            {(mapDef.rivers ?? []).map((rv) => (
              <polyline
                key={`rim-${rv.id}`}
                points={pointsToStr(rv.points)}
                fill="none"
                stroke="#38BDF8"
                strokeOpacity={0.55}
                strokeWidth={rv.width + 10}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {(mapDef.lakes ?? []).map((lake, i) => (
              <polygon
                key={`lake-rim-${i}`}
                points={pointsToStr(lake)}
                fill="none"
                stroke="#38BDF8"
                strokeOpacity={0.55}
                strokeWidth={10}
                strokeLinejoin="round"
              />
            ))}
            {(mapDef.rivers ?? []).map((rv) => (
              <polyline
                key={rv.id}
                points={pointsToStr(rv.points)}
                fill="none"
                stroke="#0A2942"
                strokeWidth={rv.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {(mapDef.lakes ?? []).map((lake, i) => (
              <polygon
                key={`lake-${i}`}
                points={pointsToStr(lake)}
                fill="#0A2942"
                stroke="none"
              />
            ))}

            {/* Districts */}
            {mapDef.districts.map((d) => (
              <g key={d.id}>
                <polygon
                  points={pointsToStr(d.polygon)}
                  fill={
                    d.modeRestriction === 'car-free'
                      ? 'rgba(52, 211, 153, 0.11)'
                      : d.modeRestriction === 'alpine-steep'
                        ? 'rgba(244, 114, 182, 0.11)'
                        : 'rgba(34, 211, 238, 0.06)'
                  }
                  stroke={
                    d.modeRestriction === 'car-free'
                      ? 'rgba(52, 211, 153, 0.55)'
                      : d.modeRestriction === 'alpine-steep'
                        ? 'rgba(244, 114, 182, 0.55)'
                        : 'rgba(148, 163, 184, 0.3)'
                  }
                  strokeWidth={4}
                  strokeDasharray={d.starterUnlocked ? undefined : '18 12'}
                />
                <text
                  x={d.labelPos.x}
                  y={d.labelPos.y}
                  fill="#94A3B8"
                  fontSize={40}
                  fontWeight={800}
                  textAnchor="middle"
                >
                  {d.name}
                  {d.modeRestriction ? ` [${d.modeRestriction}]` : ''}
                </text>
              </g>
            ))}

            {/* Parks */}
            {mapDef.parks.map((p) => (
              <polygon key={p.id} points={pointsToStr(p.polygon)} fill="rgba(22, 101, 52, 0.42)" />
            ))}

            {/* Roads */}
            {mapDef.roads.map((r) => (
              <polyline
                key={r.id}
                points={pointsToStr(r.points)}
                fill="none"
                stroke={
                  r.tier === 'highway'
                    ? '#FBBF24'
                    : r.tier === 'arterial'
                      ? '#CBD5E1'
                      : r.tier === 'avenue'
                        ? '#94A3B8'
                        : '#64748B'
                }
                strokeWidth={r.tier === 'highway' ? 20 : r.tier === 'arterial' ? 14 : 9}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Bridges */}
            {mapDef.bridges.map((b) => (
              <line
                key={b.id}
                x1={b.from.x}
                y1={b.from.y}
                x2={b.to.x}
                y2={b.to.y}
                stroke="#FDE68A"
                strokeWidth={b.width}
                strokeLinecap="round"
              />
            ))}

            {/* Gateway Edge Corridor */}
            {mapDef.gateway.edgeCorridor && mapDef.gateway.edgeCorridor.length >= 2 && (
              <polyline
                points={pointsToStr(mapDef.gateway.edgeCorridor)}
                fill="none"
                stroke={gwColor}
                strokeWidth={14}
                strokeDasharray="28 18"
                strokeLinecap="round"
              />
            )}

            {/* Landmarks */}
            {mapDef.landmarks.map((lm) => (
              <g key={lm.id}>
                <circle cx={lm.pos.x} cy={lm.pos.y} r={34} fill="rgba(251, 191, 36, 0.25)" stroke="#FBBF24" strokeWidth={5} />
                <text x={lm.pos.x} y={lm.pos.y - 46} fill="#FCD34D" fontSize={32} fontWeight={700} textAnchor="middle">
                  {lm.name}
                </text>
              </g>
            ))}

            {/* Hub */}
            <g>
              <circle cx={mapDef.hubPos.x} cy={mapDef.hubPos.y} r={52} fill="#22D3EE" stroke="#081320" strokeWidth={10} />
              <text x={mapDef.hubPos.x} y={mapDef.hubPos.y + 84} fill="#E2E8F0" fontSize={38} fontWeight={900} textAnchor="middle">
                HUB: {mapDef.hubName}
              </text>
            </g>

            {/* Gateway */}
            <g>
              <rect
                x={mapDef.gateway.pos.x - 44}
                y={mapDef.gateway.pos.y - 44}
                width={88}
                height={88}
                rx={18}
                fill={gwColor}
                stroke="#081320"
                strokeWidth={8}
              />
              <text x={mapDef.gateway.pos.x} y={mapDef.gateway.pos.y + 82} fill={gwColor} fontSize={36} fontWeight={900} textAnchor="middle">
                GW: {mapDef.gateway.name}
              </text>
            </g>

            {/* Pending Shape Preview */}
            {pendingPts.length > 0 && (
              <g>
                <polyline
                  points={pointsToStr(pendingPts)}
                  fill={tool === 'lake' || tool === 'land' ? 'rgba(34,211,238,0.18)' : 'none'}
                  stroke="#22D3EE"
                  strokeWidth={10}
                  strokeDasharray="18 10"
                />
                {pendingPts.map((pt, i) => (
                  <circle key={i} cx={pt.x} cy={pt.y} r={20} fill="#22D3EE" />
                ))}
              </g>
            )}
          </svg>

          <div className="studio-canvas-footer">
            <div className="studio-hint-pill">{TOOL_HINTS[tool]}</div>
            <div className="studio-zoom-box">
              <Button variant="surface" size="sm" onClick={() => setView((v) => ({ ...v, zoom: Math.max(0.18, v.zoom * 0.8) }))}>
                -
              </Button>
              <Button variant="surface" size="sm" icon={<IconRecenter size={13} />} onClick={() => resetView()}>
                Fit
              </Button>
              <Button variant="surface" size="sm" onClick={() => setView((v) => ({ ...v, zoom: Math.min(1.6, v.zoom * 1.25) }))}>
                +
              </Button>
            </div>
          </div>
        </main>

        <aside className="studio-sidebar" aria-label="Map properties and export">
          <div className={`studio-status-bar ${validation.ok ? 'ok' : 'err'}`} id="studio-validation-status">
            {validation.ok ? (
              <span>Valid map · Ready to play or export</span>
            ) : (
              <span>{validation.errors[0]}</span>
            )}
          </div>

          {statusMsg && (
            <div style={{ fontSize: 11.5, color: 'var(--signal-cyan)' }}>{statusMsg}</div>
          )}

          <Card className="panel-block" id="studio-builtin-templates">
            <div className="section-label">Built-in City Templates ({CITY_LIST.length})</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {CITY_LIST.map((cityTmpl) => (
                <Button
                  key={cityTmpl.id}
                  id={`studio-tmpl-${cityTmpl.id}`}
                  variant={mapDef.id === `custom-${cityTmpl.id}-remix` ? 'primary' : 'surface'}
                  size="sm"
                  onClick={() => cloneBuiltInCity(cityTmpl)}
                >
                  {cityTmpl.name}
                </Button>
              ))}
            </div>
          </Card>

          <Card className="panel-block">
            <div className="section-label">Map Identity &amp; Terrain</div>
            <div className="studio-field">
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Map Name</span>
              <input
                id="studio-map-name"
                type="text"
                className="text-input"
                style={{ height: 34 }}
                value={mapDef.name}
                onChange={(e) => setMapDef((prev) => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div className="studio-field">
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Map ID (letters/numbers/hyphens)</span>
              <input
                id="studio-map-id"
                type="text"
                className="text-input mono"
                style={{ height: 32, fontSize: 12 }}
                value={mapDef.id}
                onChange={(e) =>
                  setMapDef((prev) => ({
                    ...prev,
                    id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                  }))
                }
              />
            </div>
            <div className="studio-field">
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Terrain Mode</span>
              <SegmentedTabs<TerrainMode>
                idPrefix="studio-terrain"
                value={mapDef.terrainMode ?? 'island'}
                onChange={(mode) =>
                  setMapDef((prev) => ({
                    ...prev,
                    terrainMode: mode,
                  }))
                }
                options={[
                  { id: 'island', label: 'Island' },
                  { id: 'landlocked', label: 'Landlocked' },
                ]}
              />
            </div>
            <div className="studio-field-row">
              <div className="studio-field">
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Gateway Type</span>
                <select
                  className="studio-select"
                  value={mapDef.gateway.kind}
                  onChange={(e) =>
                    setMapDef((prev) => ({
                      ...prev,
                      gateway: { ...prev.gateway, kind: e.target.value as GatewayKind },
                    }))
                  }
                >
                  <option value="euro-rail">Euro-Rail</option>
                  <option value="airport">Airport</option>
                  <option value="cruise-port">Cruise Port</option>
                  <option value="highway-bridge">Highway Bridge</option>
                </select>
              </div>
              <div className="studio-field">
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Hub Name</span>
                <input
                  type="text"
                  className="text-input"
                  style={{ height: 34, fontSize: 12 }}
                  value={mapDef.hubName}
                  onChange={(e) => setMapDef((prev) => ({ ...prev, hubName: e.target.value }))}
                />
              </div>
            </div>
          </Card>

          <Card className="panel-block">
            <div className="section-label">Active Tool Options</div>
            {tool === 'road' && (
              <select
                className="studio-select"
                value={roadTier}
                onChange={(e) => setRoadTier(e.target.value as RoadTier)}
              >
                <option value="highway">Highway</option>
                <option value="arterial">Arterial</option>
                <option value="avenue">Avenue</option>
                <option value="local">Local Street</option>
              </select>
            )}
            {tool === 'river' && (
              <select
                className="studio-select"
                value={riverWidth}
                onChange={(e) => setRiverWidth(Number(e.target.value))}
              >
                <option value={45}>45px — Alpine Brook</option>
                <option value={65}>65px — City River</option>
                <option value={85}>85px — Wide Main River</option>
              </select>
            )}
            {tool === 'district' && (
              <div className="studio-field-row">
                <select
                  className="studio-select"
                  value={districtKind}
                  onChange={(e) => setDistrictKind(e.target.value as DistrictKind)}
                >
                  <option value="core">Core</option>
                  <option value="residential">Residential</option>
                  <option value="historic">Historic</option>
                  <option value="campus">Campus / Ski</option>
                  <option value="market">Market</option>
                </select>
                <select
                  className="studio-select"
                  value={districtRestriction}
                  onChange={(e) => setDistrictRestriction(e.target.value as ModeRestriction | 'none')}
                >
                  <option value="none">No Restriction</option>
                  <option value="car-free">Car-Free</option>
                  <option value="alpine-steep">Alpine Steep</option>
                </select>
              </div>
            )}
            {tool === 'landmark' && (
              <select
                className="studio-select"
                value={landmarkKind}
                onChange={(e) => setLandmarkKind(e.target.value as LandmarkKind)}
              >
                <option value="observatory">Observatory / Summit</option>
                <option value="cathedral">Cathedral / Chapel</option>
                <option value="stadium">Stadium / Arena</option>
                <option value="citadel">Citadel / Lodge</option>
                <option value="market-hall">Market Hall</option>
                <option value="lighthouse">Lighthouse</option>
                <option value="botanical-dome">Botanical Dome</option>
                <option value="opera-house">Opera House</option>
                <option value="thermal-spa">Thermal Spa</option>
                <option value="tech-spire">Tech Spire</option>
                <option value="castle">Castle</option>
              </select>
            )}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Badge tone="cyan">{mapDef.districts.length} districts</Badge>
              <Badge tone="emerald">{mapDef.roads.length} roads</Badge>
              <Badge tone="cyan">{mapDef.rivers?.length ?? 0} rivers</Badge>
              <Badge tone="cyan">{mapDef.lakes?.length ?? 0} lakes</Badge>
            </div>
          </Card>

          <Card className="panel-block">
            <div className="section-label">Save &amp; Share</div>
            <Button
              id="studio-save-btn"
              variant="primary"
              size="sm"
              fullWidth
              icon={<IconPlus size={14} />}
              disabled={!validation.ok}
              onClick={handleSaveToGame}
            >
              Save Map to Idle Transit
            </Button>
            <div style={{ display: 'flex', gap: 6 }}>
              <Button
                id="studio-export-btn"
                variant="accent"
                size="sm"
                style={{ flex: 1 }}
                icon={<IconDownload size={13} />}
                onClick={handleExportJson}
              >
                Export .json
              </Button>
              <input
                ref={importRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleImportJson}
              />
              <Button
                id="studio-import-btn"
                variant="surface"
                size="sm"
                style={{ flex: 1 }}
                icon={<IconUpload size={13} />}
                onClick={() => importRef.current?.click()}
              >
                Import .json
              </Button>
            </div>
          </Card>

          <Card className="panel-block">
            <div className="section-label">Saved Custom Maps ({savedMaps.length})</div>
            {savedMaps.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                No saved maps yet. Save your design to unlock it in Founding &amp; Cities!
              </div>
            ) : (
              savedMaps.map((m) => (
                <div key={m.id} className="studio-saved-item">
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontWeight: 800,
                      cursor: 'pointer',
                      textAlign: 'left',
                      flex: 1,
                      minWidth: 0,
                      padding: 0,
                    }}
                    onClick={() => {
                      setMapDef(m);
                      resetView(m);
                      setStatusMsg(`Loaded saved map "${m.name}".`);
                    }}
                  >
                    {m.name}
                  </button>
                  <button
                    type="button"
                    className="seq-btn danger"
                    aria-label={`Delete ${m.name}`}
                    onClick={() => {
                      deleteCustomCityDef(m.id);
                      setSavedMaps(loadCustomCityDefs());
                      setStatusMsg(`Deleted "${m.name}".`);
                    }}
                  >
                    <IconTrash size={12} />
                  </button>
                </div>
              ))
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
