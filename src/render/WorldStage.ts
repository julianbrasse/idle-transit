import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { MIN_STATION_SPACING, getVariantById } from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import { findRoadPath } from '../sim/roadGraph';
import { closestPointOnSegment, dist, pointInPolygon } from '../sim/placement';
import type {
  CityDef,
  CityId,
  CityState,
  DraftLineStop,
  GameState,
  PlacementEvaluation,
  StationState,
  ThemeMode,
  TransitLineState,
  TransitMode,
  Vec2,
  VehicleState,
} from '../sim/types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

// Pure moveTo/lineTo arc renderer — completely avoids PixiJS v8 Graphics.arc()
// stray diagonal-line artifacts seen on mobile WebGL drivers!
function drawArcPolyline(
  g: Graphics,
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
  steps = 24
): void {
  const span = endAngle - startAngle;
  const count = Math.max(4, Math.ceil((Math.abs(span) / (Math.PI * 2)) * steps));
  g.beginPath();
  for (let i = 0; i <= count; i++) {
    const a = startAngle + (span * i) / count;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
}

interface Palette {
  ocean: number;
  oceanHex: string;
  oceanGrid: number;
  oceanShallow: number;
  oceanRim: number;
  channelDash: number;
  landShadow: number;
  land: number;
  shoreStroke: number;
  contourFill: number;
  contourStroke: number;
  parkFill: number;
  parkStroke: number;
  treeA: number;
  treeB: number;
  districtTints: Record<string, { fill: number; alpha: number }>;
  coreGlow: number;
  roofHigh: number;
  roofMid: number;
  roofLow: number;
  roofStroke: number;
  windowWarm: number;
  windowCool: number;
  roadLocal: number;
  roadAve: number;
  roadArt: number;
  roadDash: number;
  bridgeShadow: number;
  bridgeDeck: number;
  bridgeRail: number;
  bridgeLight: number;
  districtLabel: string;
  districtStroke: string;
  stationPlate: number;
  stationRingBg: number;
  stationLabel: string;
  stationLabelHub: string;
  stationLabelStroke: string;
  stationCountFill: string;
  lineCasing: number;
  pierFill: number;
  pierStroke: number;
  vehicleBody: number;
  carWarm: number;
  carCool: number;
  waterGlint: number;
}

const VESPERA_DARK: Palette = {
  ocean: 0x060d17,
  oceanHex: '#060D17',
  oceanGrid: 0x0f2035,
  oceanShallow: 0x0b1a2d,
  oceanRim: 0x18385c,
  channelDash: 0x1f456d,
  landShadow: 0x02060c,
  land: 0x111d2e,
  shoreStroke: 0x2a4a72,
  contourFill: 0x17263c,
  contourStroke: 0x223856,
  parkFill: 0x112d26,
  parkStroke: 0x205245,
  treeA: 0x184237,
  treeB: 0x23594a,
  districtTints: {
    core: { fill: 0x1b2c44, alpha: 0.72 },
    market: { fill: 0x17263c, alpha: 0.55 },
    historic: { fill: 0x1a2840, alpha: 0.68 },
    industrial: { fill: 0x142031, alpha: 0.58 },
    residential: { fill: 0x132030, alpha: 0.42 },
    campus: { fill: 0x12262d, alpha: 0.48 },
  },
  coreGlow: 0x22d3ee,
  roofHigh: 0x223652,
  roofMid: 0x1b2c44,
  roofLow: 0x162538,
  roofStroke: 0x2f496c,
  windowWarm: 0xf7cf86,
  windowCool: 0x7dd3fc,
  roadLocal: 0x1b2c43,
  roadAve: 0x253b59,
  roadArt: 0x2f4b72,
  roadDash: 0x4c71a1,
  bridgeShadow: 0x02050a,
  bridgeDeck: 0x263a54,
  bridgeRail: 0x577ca8,
  bridgeLight: 0xfbbf24,
  districtLabel: '#8CA8C8',
  districtStroke: '#070F1A',
  stationPlate: 0x08111c,
  stationRingBg: 0x1f334d,
  stationLabel: '#D2E1F3',
  stationLabelHub: '#22D3EE',
  stationLabelStroke: '#060D17',
  stationCountFill: '#F0F6FC',
  lineCasing: 0x060d17,
  pierFill: 0x19293e,
  pierStroke: 0x35547c,
  vehicleBody: 0x0f1a29,
  carWarm: 0xfcd38d,
  carCool: 0x7dd3fc,
  waterGlint: 0x3c79b3,
};

// Aurelia Crossing — Warm Mediterranean Dusk / Venetian Lagoon
const AURELIA_DARK: Palette = {
  ocean: 0x071a21,
  oceanHex: '#071A21',
  oceanGrid: 0x0e2f38,
  oceanShallow: 0x0e333a,
  oceanRim: 0x20606b,
  channelDash: 0x2e7b86,
  landShadow: 0x070a0d,
  land: 0x241d1a,
  shoreStroke: 0x6f5847,
  contourFill: 0x2e241f,
  contourStroke: 0x4e3c31,
  parkFill: 0x1e2e1d,
  parkStroke: 0x3a5a32,
  treeA: 0x2c4727,
  treeB: 0x3e6234,
  districtTints: {
    core: { fill: 0x3a2a23, alpha: 0.72 },
    market: { fill: 0x322620, alpha: 0.56 },
    historic: { fill: 0x3e2a20, alpha: 0.68 },
    industrial: { fill: 0x26201e, alpha: 0.58 },
    residential: { fill: 0x29211c, alpha: 0.44 },
    campus: { fill: 0x212c22, alpha: 0.48 },
  },
  coreGlow: 0xf59e0b,
  roofHigh: 0x4d3429,
  roofMid: 0x3d2a22,
  roofLow: 0x30231e,
  roofStroke: 0x6e4a38,
  windowWarm: 0xfcd38d,
  windowCool: 0x5eead4,
  roadLocal: 0x332924,
  roadAve: 0x473830,
  roadArt: 0x5c473b,
  roadDash: 0x9c7f67,
  bridgeShadow: 0x040b0e,
  bridgeDeck: 0x4e3e34,
  bridgeRail: 0x967c65,
  bridgeLight: 0xfbbf24,
  districtLabel: '#D8B899',
  districtStroke: '#120C0A',
  stationPlate: 0x140f0d,
  stationRingBg: 0x403129,
  stationLabel: '#F3DFC8',
  stationLabelHub: '#FBBF24',
  stationLabelStroke: '#120C0A',
  stationCountFill: '#FFF4E6',
  lineCasing: 0x110c0a,
  pierFill: 0x3a2e26,
  pierStroke: 0x735b49,
  vehicleBody: 0x1c1411,
  carWarm: 0xfde68a,
  carCool: 0x5eead4,
  waterGlint: 0x3eb0b8,
};

// Montclair Basin — Swiss Glacial Sapphire & Alpine Granite
const MONTCLAIR_DARK: Palette = {
  ocean: 0x08192a,
  oceanHex: '#08192A',
  oceanGrid: 0x10304d,
  oceanShallow: 0x103554,
  oceanRim: 0x2f74a3,
  channelDash: 0x4893c4,
  landShadow: 0x040910,
  land: 0x16202a,
  shoreStroke: 0x54738c,
  contourFill: 0x223242,
  contourStroke: 0x4c6e8a,
  parkFill: 0x102821,
  parkStroke: 0x24594a,
  treeA: 0x163d32,
  treeB: 0x1f5645,
  districtTints: {
    core: { fill: 0x223244, alpha: 0.72 },
    market: { fill: 0x1c2b3c, alpha: 0.56 },
    historic: { fill: 0x213042, alpha: 0.66 },
    industrial: { fill: 0x192533, alpha: 0.58 },
    residential: { fill: 0x192634, alpha: 0.42 },
    campus: { fill: 0x172b30, alpha: 0.48 },
  },
  coreGlow: 0x38bdf8,
  roofHigh: 0x32475e,
  roofMid: 0x26384a,
  roofLow: 0x1d2d3d,
  roofStroke: 0x4c6782,
  windowWarm: 0xfde68a,
  windowCool: 0xbae6fd,
  roadLocal: 0x233344,
  roadAve: 0x30455c,
  roadArt: 0x3f5976,
  roadDash: 0x7aa0c4,
  bridgeShadow: 0x030812,
  bridgeDeck: 0x354b62,
  bridgeRail: 0x86aecf,
  bridgeLight: 0xe0f2fe,
  districtLabel: '#B7D5EB',
  districtStroke: '#0A131C',
  stationPlate: 0x0a141f,
  stationRingBg: 0x2a4259,
  stationLabel: '#E4F1FC',
  stationLabelHub: '#38BDF8',
  stationLabelStroke: '#0A131C',
  stationCountFill: '#F0F9FF',
  lineCasing: 0x08111b,
  pierFill: 0x24364a,
  pierStroke: 0x5c7f9e,
  vehicleBody: 0x13202e,
  carWarm: 0xfef08a,
  carCool: 0x7dd3fc,
  waterGlint: 0x67c1f5,
};

const VESPERA_LIGHT: Palette = {
  ocean: 0xbdd4e7,
  oceanHex: '#BDD4E7',
  oceanGrid: 0xacc5da,
  oceanShallow: 0xd0e2f0,
  oceanRim: 0x8fb0cc,
  channelDash: 0x7c9fbc,
  landShadow: 0x7f9bb3,
  land: 0xedf1f5,
  shoreStroke: 0x8fa7be,
  contourFill: 0xe3e9ef,
  contourStroke: 0xcbd6e2,
  parkFill: 0xc7e0d0,
  parkStroke: 0x90ba9f,
  treeA: 0xa4cfb4,
  treeB: 0x82b895,
  districtTints: {
    core: { fill: 0xdde5ee, alpha: 0.72 },
    market: { fill: 0xe4ebf2, alpha: 0.6 },
    historic: { fill: 0xe6e4dc, alpha: 0.65 },
    industrial: { fill: 0xdbe2e9, alpha: 0.58 },
    residential: { fill: 0xe7ecf1, alpha: 0.45 },
    campus: { fill: 0xd8e8e2, alpha: 0.5 },
  },
  coreGlow: 0x0284c7,
  roofHigh: 0xc9d5e3,
  roofMid: 0xd4dee9,
  roofLow: 0xdce4ed,
  roofStroke: 0xafbfd0,
  windowWarm: 0xd97706,
  windowCool: 0x0284c7,
  roadLocal: 0xc8d5e2,
  roadAve: 0xb0c2d4,
  roadArt: 0x8fa6be,
  roadDash: 0xf6f8fb,
  bridgeShadow: 0x7c98b0,
  bridgeDeck: 0x6b8299,
  bridgeRail: 0x3b5066,
  bridgeLight: 0xd97706,
  districtLabel: '#3E5670',
  districtStroke: '#EEF2F6',
  stationPlate: 0xffffff,
  stationRingBg: 0xc2d0de,
  stationLabel: '#132234',
  stationLabelHub: '#0284C7',
  stationLabelStroke: '#F6F8FB',
  stationCountFill: '#0F1D2E',
  lineCasing: 0xffffff,
  pierFill: 0xc8d5e2,
  pierStroke: 0x849db5,
  vehicleBody: 0x1e293b,
  carWarm: 0xd97706,
  carCool: 0x0284c7,
  waterGlint: 0xe6f2fc,
};

// Aurelia Crossing Light — Sunlit Italian Parchment Atlas
const AURELIA_LIGHT: Palette = {
  ocean: 0xaad5d6,
  oceanHex: '#AAD5D6',
  oceanGrid: 0x95c3c5,
  oceanShallow: 0xc4e4e3,
  oceanRim: 0x6aa7ab,
  channelDash: 0x579296,
  landShadow: 0x8d8274,
  land: 0xf4ede1,
  shoreStroke: 0xb29a7c,
  contourFill: 0xebe0ce,
  contourStroke: 0xd4c1a5,
  parkFill: 0xcfdcc0,
  parkStroke: 0x91ad79,
  treeA: 0xa5c188,
  treeB: 0x7fa361,
  districtTints: {
    core: { fill: 0xe8d4c1, alpha: 0.68 },
    market: { fill: 0xece0cf, alpha: 0.58 },
    historic: { fill: 0xe7cfc0, alpha: 0.68 },
    industrial: { fill: 0xe0d8cf, alpha: 0.56 },
    residential: { fill: 0xefe6d8, alpha: 0.44 },
    campus: { fill: 0xdde4d3, alpha: 0.48 },
  },
  coreGlow: 0xd97706,
  roofHigh: 0xd5a489,
  roofMid: 0xdeb79f,
  roofLow: 0xe5c8b5,
  roofStroke: 0xb7876f,
  windowWarm: 0xb45309,
  windowCool: 0x0f766e,
  roadLocal: 0xd7cbb9,
  roadAve: 0xc4b199,
  roadArt: 0xa89278,
  roadDash: 0xfaf5ee,
  bridgeShadow: 0x7c7b72,
  bridgeDeck: 0x8f7761,
  bridgeRail: 0x544335,
  bridgeLight: 0xd97706,
  districtLabel: '#5B4333',
  districtStroke: '#F7F1E8',
  stationPlate: 0xfffaf2,
  stationRingBg: 0xd7c7b2,
  stationLabel: '#2C1D15',
  stationLabelHub: '#B45309',
  stationLabelStroke: '#FAF5EE',
  stationCountFill: '#241710',
  lineCasing: 0xfffaf2,
  pierFill: 0xd3c4ae,
  pierStroke: 0x9c8669,
  vehicleBody: 0x3b2a21,
  carWarm: 0xb45309,
  carCool: 0x0f766e,
  waterGlint: 0xeaf8f7,
};

// Montclair Basin Light — Classic Swiss Federal Topo Map
const MONTCLAIR_LIGHT: Palette = {
  ocean: 0x9fc9ea,
  oceanHex: '#9FC9EA',
  oceanGrid: 0x8cb8db,
  oceanShallow: 0xbde0f6,
  oceanRim: 0x679dc7,
  channelDash: 0x558ab5,
  landShadow: 0x7c8e9e,
  land: 0xf5f8fa,
  shoreStroke: 0x7d99b0,
  contourFill: 0xe5edf2,
  contourStroke: 0xabc2d4,
  parkFill: 0xbcdbc6,
  parkStroke: 0x76ad8b,
  treeA: 0x86bf9b,
  treeB: 0x5ea379,
  districtTints: {
    core: { fill: 0xdbe6ef, alpha: 0.7 },
    market: { fill: 0xe3ecf3, alpha: 0.56 },
    historic: { fill: 0xe3e8ed, alpha: 0.62 },
    industrial: { fill: 0xd9e1e8, alpha: 0.58 },
    residential: { fill: 0xebf0f4, alpha: 0.42 },
    campus: { fill: 0xd4e8e3, alpha: 0.48 },
  },
  coreGlow: 0x0284c7,
  roofHigh: 0xc2d2e0,
  roofMid: 0xcfdce8,
  roofLow: 0xdce5ee,
  roofStroke: 0x9ab0c4,
  windowWarm: 0xd97706,
  windowCool: 0x0369a1,
  roadLocal: 0xcad6e0,
  roadAve: 0xafc2d1,
  roadArt: 0x8ba3b8,
  roadDash: 0xffffff,
  bridgeShadow: 0x708ca3,
  bridgeDeck: 0x5d768c,
  bridgeRail: 0x334759,
  bridgeLight: 0x0284c7,
  districtLabel: '#2D4963',
  districtStroke: '#F8FBFC',
  stationPlate: 0xffffff,
  stationRingBg: 0xbecfd9,
  stationLabel: '#102438',
  stationLabelHub: '#0284C7',
  stationLabelStroke: '#FFFFFF',
  stationCountFill: '#0C1E30',
  lineCasing: 0xffffff,
  pierFill: 0xc4d3df,
  pierStroke: 0x7893aa,
  vehicleBody: 0x162b3d,
  carWarm: 0xd97706,
  carCool: 0x0369a1,
  waterGlint: 0xeef7fe,
};

const DARK_PALETTES: Record<CityId, Palette> = {
  'vespera-bay': VESPERA_DARK,
  'aurelia-crossing': AURELIA_DARK,
  'montclair-basin': MONTCLAIR_DARK,
};

const LIGHT_PALETTES: Record<CityId, Palette> = {
  'vespera-bay': VESPERA_LIGHT,
  'aurelia-crossing': AURELIA_LIGHT,
  'montclair-basin': MONTCLAIR_LIGHT,
};

interface AmbientCar {
  roadPoints: Vec2[];
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  warm: boolean;
}

interface AmbientWalker {
  homeX: number;
  homeY: number;
  phase: number;
  speed: number;
  radius: number;
  color: number;
}

interface AmbientBoat {
  path: Vec2[];
  segIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
}

interface RippleEffect {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: number;
}

interface FloatingPopup {
  text: Text;
  vy: number;
  life: number;
  maxLife: number;
}

interface BendHandle {
  lineId: string;
  legIndex: number;
  pos: Vec2;
  color: number;
  isCustom: boolean;
}

interface CommuterParticle {
  start: Vec2;
  end: Vec2;
  life: number;
  maxLife: number;
  color: number;
}

export interface WorldStageCallbacks {
  onStationTap: (stationId: string) => void;
  onDroneTap: (droneId: string) => void;
  onVehicleTap: (vehicleId: string) => void;
  onPlacementDrag: (worldPos: Vec2) => void;
  onPlacementTap: (worldPos: Vec2) => void;
  onPlacementConfirmDirect: () => void;
  onWaypointDrag: (lineId: string, legIndex: number, worldPos: Vec2) => void;
  onDragConnectStations: (lineId: string, fromStationId: string, toStationId: string) => void;
  onDistrictTap?: (districtId: string) => void;
  onDraftLineTap?: (worldPos: Vec2) => void;
}

export class WorldStage {
  private container: HTMLElement;
  private app: Application;
  private worldRoot: Container;
  private cartoLayer: Container;
  private waterShimmerLayer: Graphics;
  private ambientLayer: Graphics;
  private boundsLayer: Graphics;
  private boundsMask: Graphics;
  private heatmapLayer: Graphics;
  private linesLayer: Graphics;
  private routeEditLayer: Graphics;
  private placementLayer: Graphics;
  private effectsLayer: Graphics;
  private stationsLayer: Container;
  private vehiclesLayer: Graphics;
  private dronesLayer: Graphics;
  private timeTintLayer: Graphics;
  private popupLayer: Container;
  private stationBadges = new Map<string, { count: Text; label: Text; orphanTag?: Text; gatewayTag?: Text }>();
  private districtLabels: Array<{ text: Text; pos: Vec2; id: string }> = [];
  private districtLockBadges = new Map<string, Text>();
  private lastVehicleBoardTick = new Map<string, number>();

  private callbacks: WorldStageCallbacks;
  private mounted = false;
  private destroyed = false;
  private theme: ThemeMode = 'dark';
  private builtCityId: CityId | null = null;
  private builtTheme: ThemeMode | null = null;
  private ambientCars: AmbientCar[] = [];
  private ambientWalkers: AmbientWalker[] = [];
  private ambientBoats: AmbientBoat[] = [];
  private waterGlints: Array<{ x: number; y: number; len: number; phase: number; speed: number }> = [];
  private ripples: RippleEffect[] = [];
  private popups: FloatingPopup[] = [];
  private commuterParticles: CommuterParticle[] = [];
  private bendHandles: BendHandle[] = [];
  private lastRippleTime = 0;

  private camX = 1600;
  private camY = 1200;
  private zoom = 0.34;
  private targetZoom = 0.34;
  private targetCamX = 1600;
  private targetCamY = 1200;
  private viewWidth = 390;
  private viewHeight = 480;

  private placementMode = false;
  private heatmapEnabled = false;
  private placementEval: PlacementEvaluation | null = null;
  private draftLine: { active: boolean; mode: TransitMode; color: string; stops: DraftLineStop[] } = {
    active: false,
    mode: 'bus',
    color: '#22D3EE',
    stops: [],
  };
  private routeEditLineId: string | null = null;
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; camX: number; camY: number } | null = null;
  private draggingPin = false;
  private draggingHandle: { lineId: string; legIndex: number } | null = null;
  private dragConnectSourceId: string | null = null;
  private dragConnectCursor: Vec2 | null = null;
  private movedBeyondTap = false;
  private lastPinchDist = 0;
  private latestState: GameState | null = null;
  private animTime = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: WorldStageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.app = new Application();
    this.worldRoot = new Container();
    this.cartoLayer = new Container();
    this.waterShimmerLayer = new Graphics();
    this.ambientLayer = new Graphics();
    this.boundsLayer = new Graphics();
    this.boundsMask = new Graphics();
    this.boundsLayer.mask = this.boundsMask;
    this.heatmapLayer = new Graphics();
    this.linesLayer = new Graphics();
    this.routeEditLayer = new Graphics();
    this.placementLayer = new Graphics();
    this.effectsLayer = new Graphics();
    this.stationsLayer = new Container();
    this.vehiclesLayer = new Graphics();
    this.dronesLayer = new Graphics();
    this.timeTintLayer = new Graphics();
    this.popupLayer = new Container();
  }

  private get palette(): Palette {
    const table = this.theme === 'light' ? LIGHT_PALETTES : DARK_PALETTES;
    return (this.builtCityId && table[this.builtCityId]) || table['vespera-bay'];
  }

  async init(initialCityId: CityId, theme: ThemeMode = 'dark'): Promise<void> {
    this.theme = theme;
    this.builtCityId = initialCityId;
    const rect = this.container.getBoundingClientRect();
    this.viewWidth = Math.max(200, Math.round(rect.width || 390));
    this.viewHeight = Math.max(160, Math.round(rect.height || 480));

    await this.app.init({
      width: this.viewWidth,
      height: this.viewHeight,
      background: this.palette.oceanHex,
      antialias: true,
      preference: 'webgl',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      powerPreference: 'high-performance',
    });

    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }

    this.app.canvas.style.width = '100%';
    this.app.canvas.style.height = '100%';
    this.app.canvas.style.display = 'block';
    this.app.canvas.style.touchAction = 'none';
    this.container.appendChild(this.app.canvas);

    this.worldRoot.addChild(
      this.cartoLayer,
      this.waterShimmerLayer,
      this.ambientLayer,
      this.boundsMask,
      this.boundsLayer,
      this.heatmapLayer,
      this.linesLayer,
      this.routeEditLayer,
      this.effectsLayer,
      this.placementLayer,
      this.stationsLayer,
      this.vehiclesLayer,
      this.dronesLayer,
      this.popupLayer
    );
    this.app.stage.addChild(this.worldRoot);
    this.app.stage.addChild(this.timeTintLayer);

    this.buildCity(initialCityId);
    this.fitCamera(initialCityId, true);
    this.bindEvents();
    this.mounted = true;

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  public setTheme(theme: ThemeMode): void {
    if (this.theme === theme) return;
    this.theme = theme;
    if (this.mounted && !this.destroyed) {
      this.app.renderer.background.color = this.palette.oceanHex;
      if (this.builtCityId) {
        this.buildCity(this.builtCityId);
        for (const pair of this.stationBadges.values()) {
          pair.count.destroy();
          pair.label.destroy();
          pair.orphanTag?.destroy();
          pair.gatewayTag?.destroy();
        }
        this.stationBadges.clear();
      }
    }
  }

  public setRouteEditLine(lineId: string | null): void {
    this.routeEditLineId = lineId;
    if (!lineId) {
      this.dragConnectSourceId = null;
      this.dragConnectCursor = null;
    }
  }

  public panTo(worldPos: Vec2, zoom?: number): void {
    const clamped = this.clampCamera(worldPos.x, worldPos.y);
    this.targetCamX = clamped.x;
    this.targetCamY = clamped.y;
    if (typeof zoom === 'number') {
      this.targetZoom = Math.max(0.22, Math.min(1.9, zoom));
    }
  }

  public getViewportWorldRect(): { x: number; y: number; w: number; h: number } {
    const w = this.viewWidth / Math.max(0.1, this.zoom);
    const h = this.viewHeight / Math.max(0.1, this.zoom);
    return {
      x: this.camX - w * 0.5,
      y: this.camY - h * 0.5,
      w,
      h,
    };
  }

  private handleResize(): void {
    if (!this.mounted || this.destroyed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(160, Math.round(rect.width));
    const h = Math.max(120, Math.round(rect.height));
    if (Math.abs(w - this.viewWidth) < 2 && Math.abs(h - this.viewHeight) < 2) return;
    this.viewWidth = w;
    this.viewHeight = h;
    this.app.renderer.resize(w, h);
    if (this.builtCityId) this.applyCameraTransform();
  }

  public recenter(): void {
    if (this.builtCityId) this.fitCamera(this.builtCityId, false);
  }

  public adjustZoom(deltaFactor: number): void {
    this.targetZoom = Math.max(0.22, Math.min(1.9, this.targetZoom * deltaFactor));
  }

  public setPlacementMode(active: boolean, evaluation: PlacementEvaluation | null): void {
    const changed = this.placementMode !== active;
    this.placementMode = active;
    this.placementEval = evaluation;
    if (changed && this.builtCityId && active) {
      // Gently pull back slightly so user can explore more districts while placing
      this.targetZoom = Math.max(0.26, Math.min(this.targetZoom, 0.48));
    }
  }

  public setDraftLine(active: boolean, mode: TransitMode, color: string, stops: DraftLineStop[]): void {
    const changed = this.draftLine.active !== active;
    this.draftLine = { active, mode, color, stops };
    if (changed && this.builtCityId && active) {
      this.targetZoom = Math.max(0.26, Math.min(this.targetZoom, 0.46));
    }
  }

  public setHeatmapEnabled(active: boolean): void {
    this.heatmapEnabled = active;
  }

  public spawnPopup(worldPos: Vec2, label: string, colorHex: string): void {
    if (!this.mounted || this.destroyed) return;
    const text = new Text({
      text: label,
      style: new TextStyle({
        fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
        fontSize: 22,
        fontWeight: '800',
        fill: colorHex,
        stroke: { color: this.palette.oceanHex, width: 5 },
      }),
    });
    text.anchor.set(0.5);
    // Offset cleanly above the station circle so it NEVER covers rider count
    text.position.set(worldPos.x, worldPos.y - 52);
    this.popupLayer.addChild(text);
    this.popups.push({ text, vy: -42, life: 0, maxLife: 1.4 });
  }

  public spawnSurgeRipple(x: number, y: number, color = 0x22d3ee, maxR = 290): void {
    this.ripples.push({ x, y, r: 22, maxR, alpha: 0.72, color });
  }

  private clampCamera(x: number, y: number): Vec2 {
    if (!this.builtCityId) return { x, y };
    const b = getCityDef(this.builtCityId).playBounds;
    return {
      x: Math.max(b.minX + 40, Math.min(b.maxX - 40, x)),
      y: Math.max(b.minY + 40, Math.min(b.maxY - 40, y)),
    };
  }

  private fitCamera(cityId: CityId, instant: boolean): void {
    const def = getCityDef(cityId);
    const isNarrow = this.viewWidth < 520;
    const scaleX = this.viewWidth / (def.worldWidth * (isNarrow ? 0.56 : 0.72));
    const scaleY = this.viewHeight / (def.worldHeight * (isNarrow ? 0.68 : 0.78));
    const fit = Math.max(0.24, Math.min(0.74, Math.min(scaleX, scaleY)));
    this.targetZoom = fit;
    this.targetCamX = def.worldWidth * 0.48 + (isNarrow ? -120 : 0);
    this.targetCamY = def.worldHeight * 0.48;
    if (instant) {
      this.zoom = fit;
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      this.applyCameraTransform();
    }
  }

  private applyCameraTransform(): void {
    this.worldRoot.scale.set(this.zoom);
    this.worldRoot.position.set(
      this.viewWidth * 0.5 - this.camX * this.zoom,
      this.viewHeight * 0.5 - this.camY * this.zoom
    );
  }

  private screenToWorld(sx: number, sy: number): Vec2 {
    return {
      x: (sx - this.viewWidth * 0.5) / this.zoom + this.camX,
      y: (sy - this.viewHeight * 0.5) / this.zoom + this.camY,
    };
  }

  private bindEvents(): void {
    const canvas = this.app.canvas;

    const getLocalPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      const pt = getLocalPos(e);
      this.activePointers.set(e.pointerId, pt);
      if (this.activePointers.size === 1) {
        const worldPt = this.screenToWorld(pt.x, pt.y);
        this.dragStart = { x: pt.x, y: pt.y, camX: this.targetCamX, camY: this.targetCamY };
        this.movedBeyondTap = false;
        this.draggingPin = false;
        this.draggingHandle = null;

        // Check draggable route bend handles FIRST when in Route Edit Mode
        if (this.routeEditLineId) {
          const hitRadius = Math.max(44, 28 / this.zoom);
          for (const h of this.bendHandles) {
            if (dist(worldPt, h.pos) < hitRadius) {
              this.draggingHandle = { lineId: h.lineId, legIndex: h.legIndex };
              return;
            }
          }
          // Drag off a terminus/member station to connect & extend the route directly!
          if (this.latestState) {
            const curCity = this.latestState.cities[this.latestState.activeCityId];
            const editLine = curCity.lines.find((l) => l.id === this.routeEditLineId);
            if (editLine) {
              const stHitR = Math.max(38, 24 / this.zoom);
              for (const stId of editLine.stopIds) {
                const st = curCity.stations.find((s) => s.id === stId);
                if (st && dist(worldPt, st.pos) < stHitR) {
                  this.dragConnectSourceId = st.id;
                  this.dragConnectCursor = worldPt;
                  return;
                }
              }
            }
          }
        }

        if (
          this.placementMode &&
          this.placementEval &&
          dist(worldPt, this.placementEval.snappedPos) < Math.max(58, 34 / this.zoom)
        ) {
          this.draggingPin = true;
        }
      } else if (this.activePointers.size === 2) {
        this.draggingPin = false;
        this.draggingHandle = null;
        this.dragConnectSourceId = null;
        this.dragConnectCursor = null;
        const pts = [...this.activePointers.values()];
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      const pt = getLocalPos(e);
      this.activePointers.set(e.pointerId, pt);

      if (this.activePointers.size === 2) {
        const pts = [...this.activePointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 8) {
          this.targetZoom = Math.max(0.22, Math.min(1.9, this.targetZoom * (d / this.lastPinchDist)));
        }
        this.lastPinchDist = d;
        this.movedBeyondTap = true;
        return;
      }

      if (this.dragStart) {
        const dx = pt.x - this.dragStart.x;
        const dy = pt.y - this.dragStart.y;
        if (Math.hypot(dx, dy) > 7) this.movedBeyondTap = true;

        if (this.draggingHandle) {
          const wp = this.screenToWorld(pt.x, pt.y);
          this.callbacks.onWaypointDrag(this.draggingHandle.lineId, this.draggingHandle.legIndex, wp);
        } else if (this.dragConnectSourceId && this.routeEditLineId) {
          this.dragConnectCursor = this.screenToWorld(pt.x, pt.y);
        } else if (this.draggingPin && this.placementMode) {
          this.callbacks.onPlacementDrag(this.screenToWorld(pt.x, pt.y));
        } else if (this.movedBeyondTap) {
          const clamped = this.clampCamera(
            this.dragStart.camX - dx / this.zoom,
            this.dragStart.camY - dy / this.zoom
          );
          this.targetCamX = clamped.x;
          this.targetCamY = clamped.y;
        }
      }
    });

    const onPointerUp = (e: PointerEvent) => {
      const pt = getLocalPos(e);
      const worldPt = this.screenToWorld(pt.x, pt.y);
      if (this.dragConnectSourceId && this.routeEditLineId && this.movedBeyondTap && this.latestState) {
        const curCity = this.latestState.cities[this.latestState.activeCityId];
        const snapR = Math.max(54, 34 / this.zoom);
        const target = curCity.stations.find(
          (s) => s.id !== this.dragConnectSourceId && dist(worldPt, s.pos) < snapR
        );
        if (target) {
          this.callbacks.onDragConnectStations(this.routeEditLineId, this.dragConnectSourceId, target.id);
        }
      } else if (this.activePointers.size === 1 && !this.movedBeyondTap && !this.draggingHandle) {
        this.handleWorldTap(worldPt);
      }
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 0) {
        this.dragStart = null;
        this.draggingPin = false;
        this.draggingHandle = null;
        this.dragConnectSourceId = null;
        this.dragConnectCursor = null;
        this.lastPinchDist = 0;
      }
    };

    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.targetZoom = Math.max(
          0.22,
          Math.min(1.9, this.targetZoom * (e.deltaY < 0 ? 1.12 : 0.89))
        );
      },
      { passive: false }
    );
  }

  private handleWorldTap(worldPos: Vec2): void {
    const state = this.latestState;
    if (!state) return;

    if (this.draftLine.active) {
      const city = state.cities[state.activeCityId];
      for (const st of city.stations) {
        const hitR = st.isHub ? 52 : 42;
        if (dist(worldPos, st.pos) < hitR) {
          this.callbacks.onStationTap(st.id);
          return;
        }
      }
      this.callbacks.onDraftLineTap?.(worldPos);
      return;
    }

    if (this.placementMode) {
      if (
        this.placementEval &&
        this.placementEval.valid &&
        dist(worldPos, this.placementEval.snappedPos) < Math.max(38, 26 / this.zoom)
      ) {
        this.callbacks.onPlacementConfirmDirect();
        return;
      }
      this.callbacks.onPlacementTap(worldPos);
      return;
    }

    const city = state.cities[state.activeCityId];

    // Drones first when not editing routes
    if (!this.routeEditLineId) {
      for (const drone of city.drones) {
        if (dist(worldPos, drone.pos) < Math.max(52, 34 / this.zoom)) {
          this.callbacks.onDroneTap(drone.id);
          return;
        }
      }
      for (const v of city.vehicles) {
        if (v.brokenDown && dist(worldPos, v.pos) < 40) {
          this.callbacks.onVehicleTap(v.id);
          return;
        }
      }
    }

    // Stations & Hub (toggles line membership when in Route Edit Mode!)
    for (const st of city.stations) {
      const hitR = st.isHub ? 52 : 42;
      if (dist(worldPos, st.pos) < hitR) {
        this.callbacks.onStationTap(st.id);
        return;
      }
    }

    // Check locked district unlock badge tap (avoid accidental purchases on empty map taps)
    if (!this.routeEditLineId && this.callbacks.onDistrictTap) {
      const def = getCityDef(city.cityId);
      const unlocked = new Set(city.unlockedDistrictIds ?? []);
      for (const d of def.districts) {
        if (unlocked.has(d.id)) continue;
        if (dist(worldPos, d.labelPos) < Math.max(92, 62 / this.zoom)) {
          this.callbacks.onDistrictTap(d.id);
          return;
        }
      }
    }
  }

  private buildCity(cityId: CityId): void {
    this.builtCityId = cityId;
    this.builtTheme = this.theme;
    const pal = this.palette;
    if (this.mounted && this.app.renderer) {
      this.app.renderer.background.color = pal.oceanHex;
    }

    this.cartoLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.districtLabels = [];
    for (const b of this.districtLockBadges.values()) b.destroy();
    this.districtLockBadges.clear();
    this.ambientCars = [];
    this.ambientWalkers = [];
    this.ambientBoats = [];
    this.waterGlints = [];
    this.ripples = [];

    const def = getCityDef(cityId);
    const rand = seededRand(def.seed);
    this.boundsMask.clear();
    for (const lp of def.landPolygons) {
      if (lp.length < 3) continue;
      this.boundsMask.beginPath();
      this.boundsMask.moveTo(lp[0].x, lp[0].y);
      for (let i = 1; i < lp.length; i++) this.boundsMask.lineTo(lp[i].x, lp[i].y);
      this.boundsMask.closePath();
      this.boundsMask.fill(0xffffff);
    }
    let g = new Graphics();

    // 1. Endless ocean plate
    g.beginPath();
    g.rect(-2000, -1800, def.worldWidth + 4000, def.worldHeight + 3600);
    g.fill(pal.ocean);

    // Subtle hydrographic grid
    g.beginPath();
    for (let x = -1800; x <= def.worldWidth + 1800; x += 220) {
      g.moveTo(x, -1800).lineTo(x, def.worldHeight + 1800);
    }
    for (let y = -1800; y <= def.worldHeight + 1800; y += 220) {
      g.moveTo(-1800, y).lineTo(def.worldWidth + 1800, y);
    }
    g.stroke({ width: 1.2, color: pal.oceanGrid, alpha: 0.4 });

    // 2. Bathymetric coastal shelf contours
    for (const poly of def.waterShallowPolygons) {
      g.beginPath();
      g.poly(poly.flatMap((p) => [p.x, p.y]), true);
      g.fill({ color: pal.oceanShallow, alpha: 0.94 });
      g.stroke({ width: 3.0, color: pal.oceanRim, alpha: 0.56 });
    }

    // 3. Shipping channel dashed guides
    for (const path of def.waterDecorPaths) {
      if (path.length < 2) continue;
      g.beginPath();
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        const segLen = dist(a, b);
        const dashes = Math.max(2, Math.floor(segLen / 50));
        for (let d = 0; d < dashes; d += 2) {
          const t0 = d / dashes;
          const t1 = Math.min(1, (d + 0.9) / dashes);
          g.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
          g.lineTo(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
        }
      }
      g.stroke({ width: 2.0, color: pal.channelDash, alpha: 0.45 });
    }

    // 4. Piers / docks
    if (def.pierRects) {
      for (const pier of def.pierRects) {
        g.beginPath();
        g.poly(
          [
            pier.x,
            pier.y,
            pier.x + pier.w,
            pier.y + pier.h * 0.1 * pier.angle * 10,
            pier.x + pier.w,
            pier.y + pier.h,
            pier.x,
            pier.y + pier.h,
          ],
          true
        );
        g.fill(pal.pierFill);
        g.stroke({ width: 1.8, color: pal.pierStroke, alpha: 0.86 });
      }
    }

    // 5. Organic landmasses
    for (const poly of def.landPolygons) {
      g.beginPath();
      g.poly(poly.flatMap((p) => [p.x + 10, p.y + 12]), true);
      g.fill({ color: pal.landShadow, alpha: this.theme === 'dark' ? 0.65 : 0.3 });
    }
    for (const poly of def.landPolygons) {
      g.beginPath();
      g.poly(poly.flatMap((p) => [p.x, p.y]), true);
      g.fill(pal.land);
      g.stroke({ width: 4.0, color: pal.shoreStroke, alpha: 0.95 });
    }

    // 6. Topographic contours
    for (const contour of def.elevationContours) {
      g.beginPath();
      g.poly(contour.flatMap((p) => [p.x, p.y]), true);
      g.fill({ color: pal.contourFill, alpha: 0.48 });
      g.stroke({ width: 2.0, color: pal.contourStroke, alpha: 0.58 });
    }

    this.cartoLayer.addChild(g);

    // 7. District terrain shading & core illumination (clipped strictly to island shorelines)
    const tintG = new Graphics();
    const tintMask = new Graphics();
    for (const lp of def.landPolygons) {
      if (lp.length < 3) continue;
      tintMask.beginPath();
      tintMask.moveTo(lp[0].x, lp[0].y);
      for (let i = 1; i < lp.length; i++) tintMask.lineTo(lp[i].x, lp[i].y);
      tintMask.closePath();
      tintMask.fill(0xffffff);
    }
    for (const d of def.districts) {
      const tint = pal.districtTints[d.kind] ?? pal.districtTints.residential;
      tintG.beginPath();
      tintG.poly(d.polygon.flatMap((p) => [p.x, p.y]), true);
      tintG.fill({ color: tint.fill, alpha: tint.alpha });
      if (d.kind === 'core' || d.kind === 'historic') {
        tintG.beginPath();
        tintG.circle(d.labelPos.x, d.labelPos.y + 40, 290);
        tintG.fill({ color: pal.coreGlow, alpha: this.theme === 'dark' ? 0.045 : 0.03 });
      }
    }
    tintG.mask = tintMask;
    this.cartoLayer.addChild(tintMask, tintG);
    g = new Graphics();

    // 8. Organic parks, forests & canopies
    for (const park of def.parks) {
      g.beginPath();
      g.poly(park.polygon.flatMap((p) => [p.x, p.y]), true);
      g.fill({ color: pal.parkFill, alpha: 0.96 });
      g.stroke({ width: 2.4, color: pal.parkStroke, alpha: 0.84 });

      const xs = park.polygon.map((p) => p.x);
      const ys = park.polygon.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const treeCount = cityId === 'montclair-basin' ? 68 : 54;
      for (let i = 0; i < treeCount; i++) {
        const tx = minX + rand() * (maxX - minX);
        const ty = minY + rand() * (maxY - minY);
        if (pointInPolygon({ x: tx, y: ty }, park.polygon)) {
          if (cityId === 'montclair-basin') {
            const s = 8 + rand() * 10;
            g.beginPath();
            g.poly([tx, ty - s * 1.25, tx - s * 0.85, ty + s * 0.7, tx + s * 0.85, ty + s * 0.7], true);
            g.fill({ color: i % 2 === 0 ? pal.treeA : pal.treeB, alpha: 0.92 });
            g.beginPath();
            g.poly([tx, ty - s * 1.5, tx - s * 0.55, ty + s * 0.05, tx + s * 0.55, ty + s * 0.05], true);
            g.fill({ color: this.theme === 'dark' ? 0x2d745f : 0x4e8f68, alpha: 0.86 });
          } else {
            g.beginPath();
            g.circle(tx, ty, 7 + rand() * 12);
            g.fill({ color: i % 2 === 0 ? pal.treeA : pal.treeB, alpha: 0.82 });
          }
        }
      }
    }

    // 9. Lit architectural city blocks (taller stepped skyscrapers in core, sparse suburbs outside)
    this.drawCityBlocks(g, def, rand, pal);

    // 9b. Custom International Gateway footprint (Airport / Cruise Port / Euro-Rail)
    this.drawGatewayFootprint(g, def, pal);

    // 9c. Custom vector Landmarks (Cathedral, Stadium, Campus, Lighthouse, Citadel, Observatory, Market Hall)
    this.drawLandmarks(g, def, pal);

    // 10. Fully connected island road hierarchy with curbs, sidewalks, junction caps & lane dividers
    const drawRoads = (
      tier: 'local' | 'avenue' | 'arterial' | 'highway',
      width: number,
      color: number,
      alpha: number
    ) => {
      g.beginPath();
      for (const road of def.roads) {
        if (road.tier !== tier || road.points.length < 2) continue;
        g.moveTo(road.points[0].x, road.points[0].y);
        for (let i = 1; i < road.points.length; i++) g.lineTo(road.points[i].x, road.points[i].y);
      }
      g.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    };
    const sidewalkCol = this.theme === 'dark' ? 0x0c1624 : 0xcbd5e1;
    // Outer sidewalk/curb shoulders so roads read cleanly against rotated buildings
    drawRoads('local', 12, sidewalkCol, 0.72);
    drawRoads('avenue', 18, sidewalkCol, 0.8);
    drawRoads('arterial', 24, sidewalkCol, 0.86);
    drawRoads('highway', 30, pal.landShadow, this.theme === 'dark' ? 0.66 : 0.28);

    // Asphalt surfaces
    drawRoads('local', 8.5, pal.roadLocal, 0.96);
    drawRoads('avenue', 13.5, pal.roadAve, 0.98);
    drawRoads('arterial', 18.5, pal.roadArt, 1);
    drawRoads('highway', 22.5, pal.bridgeDeck, 1);

    // Clean circular junction caps at road intersections
    for (const road of def.roads) {
      if (road.tier === 'local') continue;
      const jr = road.tier === 'highway' ? 12 : road.tier === 'arterial' ? 9.5 : 7;
      const jcol = road.tier === 'highway' ? pal.bridgeDeck : road.tier === 'arterial' ? pal.roadArt : pal.roadAve;
      for (const pt of road.points) {
        g.beginPath();
        g.circle(pt.x, pt.y, jr);
        g.fill(jcol);
      }
    }

    // Arterial dashed lane centerline
    g.beginPath();
    for (const road of def.roads) {
      if (road.tier !== 'arterial' && road.tier !== 'highway') continue;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const len = dist(a, b);
        const steps = Math.max(2, Math.floor(len / (road.tier === 'highway' ? 32 : 28)));
        for (let s = 0; s < steps; s += 2) {
          const t0 = s / steps;
          const t1 = Math.min(1, (s + 0.85) / steps);
          g.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
          g.lineTo(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
        }
      }
    }
    g.stroke({ width: 1.8, color: pal.roadDash, alpha: 0.56 });

    // Highway outer edge markings
    g.beginPath();
    for (const road of def.roads) {
      if (road.tier !== 'highway') continue;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const len = Math.max(1, dist(a, b));
        const nx = (-(b.y - a.y) / len) * 9.5;
        const ny = ((b.x - a.x) / len) * 9.5;
        g.moveTo(a.x + nx, a.y + ny).lineTo(b.x + nx, b.y + ny);
        g.moveTo(a.x - nx, a.y - ny).lineTo(b.x - nx, b.y - ny);
      }
    }
    g.stroke({ width: 1.4, color: pal.bridgeLight, alpha: 0.45 });

    // 11. Physical bridges (4 distinct architectural styles + stone shoreline abutments!)
    for (const br of def.bridges) {
      const dx = br.to.x - br.from.x;
      const dy = br.to.y - br.from.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy * (br.width * 0.56);
      const ny = ux * (br.width * 0.56);

      // Cast water shadow
      g.beginPath();
      g.moveTo(br.from.x + 7, br.from.y + 11);
      g.lineTo(br.to.x + 7, br.to.y + 11);
      g.stroke({ width: br.width + 10, color: pal.bridgeShadow, alpha: 0.58, cap: 'butt' });

      // Stone shoreline abutments on both bridge ends
      for (const end of [br.from, br.to]) {
        const abW = br.width * 0.72;
        const abL = 14;
        g.beginPath();
        g.poly([
          end.x - ux * abL - uy * abW, end.y - uy * abL + ux * abW,
          end.x + ux * abL - uy * abW, end.y + uy * abL + ux * abW,
          end.x + ux * abL + uy * abW, end.y + uy * abL - ux * abW,
          end.x - ux * abL + uy * abW, end.y - uy * abL - ux * abW,
        ]);
        g.fill(this.theme === 'dark' ? 0x334155 : 0x94a3b8);
        g.stroke({ width: 2, color: pal.bridgeRail, alpha: 0.9 });
      }

      // Solid deck
      g.beginPath();
      g.moveTo(br.from.x, br.from.y);
      g.lineTo(br.to.x, br.to.y);
      g.stroke({ width: br.width + 5, color: pal.bridgeDeck, alpha: 1, cap: 'butt' });

      // Centerline dashes
      g.beginPath();
      const dSteps = Math.max(2, Math.floor(len / 28));
      for (let s = 0; s < dSteps; s += 2) {
        const t0 = s / dSteps;
        const t1 = Math.min(1, (s + 0.9) / dSteps);
        g.moveTo(br.from.x + dx * t0, br.from.y + dy * t0);
        g.lineTo(br.from.x + dx * t1, br.from.y + dy * t1);
      }
      g.stroke({ width: 1.8, color: pal.roadDash, alpha: 0.52 });

      // Parapet rails
      g.beginPath();
      g.moveTo(br.from.x + nx, br.from.y + ny).lineTo(br.to.x + nx, br.to.y + ny);
      g.moveTo(br.from.x - nx, br.from.y - ny).lineTo(br.to.x - nx, br.to.y - ny);
      g.stroke({ width: 3.4, color: pal.bridgeRail, alpha: 0.96 });

      if (br.style === 'suspension') {
        // Twin towers + catenary cables on both edges
        for (const t of [0.24, 0.76]) {
          const px = br.from.x + dx * t;
          const py = br.from.y + dy * t;
          g.beginPath();
          g.moveTo(px + nx * 1.1, py + ny * 1.1);
          g.lineTo(px - nx * 1.1, py - ny * 1.1);
          g.stroke({ width: 5.5, color: pal.bridgeRail, alpha: 0.95 });
          g.beginPath();
          g.circle(px + nx * 1.05, py + ny * 1.05, 5.2);
          g.circle(px - nx * 1.05, py - ny * 1.05, 5.2);
          g.fill(pal.bridgeLight);
        }
        // Subtle diagonal suspension hangers
        for (const t of [0.1, 0.17, 0.34, 0.44, 0.56, 0.66, 0.83, 0.9]) {
          const px = br.from.x + dx * t;
          const py = br.from.y + dy * t;
          g.beginPath();
          g.moveTo(px + nx * 1.25, py + ny * 1.25).lineTo(px + nx * 0.9, py + ny * 0.9);
          g.moveTo(px - nx * 1.25, py - ny * 1.25).lineTo(px - nx * 0.9, py - ny * 0.9);
          g.stroke({ width: 1.5, color: pal.bridgeRail, alpha: 0.65 });
        }
      } else if (br.style === 'cable-stayed') {
        // Central pylon mast + fanned stay cables
        const cx = br.from.x + dx * 0.5;
        const cy = br.from.y + dy * 0.5;
        for (const t of [0.12, 0.24, 0.36, 0.64, 0.76, 0.88]) {
          const ex = br.from.x + dx * t;
          const ey = br.from.y + dy * t;
          g.beginPath();
          g.moveTo(cx + nx * 1.05, cy + ny * 1.05).lineTo(ex + nx * 0.92, ey + ny * 0.92);
          g.moveTo(cx - nx * 1.05, cy - ny * 1.05).lineTo(ex - nx * 0.92, ey - ny * 0.92);
          g.stroke({ width: 1.4, color: pal.bridgeLight, alpha: 0.42 });
        }
        g.beginPath();
        g.circle(cx + nx * 1.05, cy + ny * 1.05, 6);
        g.circle(cx - nx * 1.05, cy - ny * 1.05, 6);
        g.fill(pal.bridgeLight);
      } else if (br.style === 'arch') {
        // Curved outer bowstring arch silhouette
        for (const side of [-1, 1]) {
          g.beginPath();
          for (let i = 0; i <= 14; i++) {
            const t = i / 14;
            const bow = Math.sin(t * Math.PI) * 18 * side;
            const ax = br.from.x + dx * t + nx * side + (-dy / len) * bow * 0.35;
            const ay = br.from.y + dy * t + ny * side + (dx / len) * bow * 0.35;
            if (i === 0) g.moveTo(ax, ay);
            else g.lineTo(ax, ay);
          }
          g.stroke({ width: 3.4, color: pal.bridgeRail, alpha: 0.92 });
        }
      } else {
        // Viaduct piers
        for (const t of [0.2, 0.4, 0.6, 0.8]) {
          const px = br.from.x + dx * t;
          const py = br.from.y + dy * t;
          g.beginPath();
          g.circle(px + nx * 0.95, py + ny * 0.95, 4.2);
          g.circle(px - nx * 0.95, py - ny * 0.95, 4.2);
          g.fill(pal.bridgeLight);
        }
      }
    }

    this.cartoLayer.addChild(g);

    // District labels (sized for 3600x2600 maps)
    for (const d of def.districts) {
      const label = new Text({
        text: d.name.toUpperCase(),
        style: new TextStyle({
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
          fontSize: 24,
          fontWeight: '800',
          letterSpacing: 3.0,
          fill: pal.districtLabel,
          stroke: { color: pal.districtStroke, width: 6 },
        }),
      });
      label.anchor.set(0.5);
      label.position.set(d.labelPos.x, d.labelPos.y);
      label.alpha = 0.68;
      this.cartoLayer.addChild(label);
      this.districtLabels.push({ text: label, pos: d.labelPos, id: d.id });
    }

    // Ambient traffic cars (~115 weighted toward highways & dense arterials!)
    const majorRoads = def.roads.filter((r) => r.tier === 'highway' || r.tier === 'arterial');
    const allCarRoads = def.roads.filter((r) => r.tier !== 'local');
    const carPool = [...majorRoads, ...majorRoads, ...allCarRoads];
    for (let i = 0; i < 115; i++) {
      const r = carPool[Math.floor(rand() * carPool.length)];
      if (!r || r.points.length < 2) continue;
      this.ambientCars.push({
        roadPoints: r.points,
        segIdx: Math.floor(rand() * Math.max(1, r.points.length - 1)),
        t: rand(),
        dir: rand() < 0.5 ? 1 : -1,
        speed: (r.tier === 'highway' ? 0.52 : 0.3) + rand() * 0.24,
        warm: rand() < 0.65,
      });
    }

    // Subtle ambient pedestrians (~170 living dots weighted by district density & landmarks!)
    const walkerColors =
      this.theme === 'dark'
        ? [0xfcd38d, 0x7dd3fc, 0xe2e8f0, 0x99f6e4]
        : [0x1e293b, 0x0f766e, 0xb45309, 0x475569];
    for (const d of def.districts) {
      const count = Math.max(3, Math.round(d.demandDensity * 10));
      for (let i = 0; i < count; i++) {
        const angle = rand() * Math.PI * 2;
        const rad = 20 + rand() * 210;
        const wx = d.labelPos.x + Math.cos(angle) * rad;
        const wy = d.labelPos.y + Math.sin(angle) * rad;
        if (!def.landPolygons.some((poly) => pointInPolygon({ x: wx, y: wy }, poly))) continue;
        this.ambientWalkers.push({
          homeX: wx,
          homeY: wy,
          phase: rand() * Math.PI * 2,
          speed: 0.4 + rand() * 0.55,
          radius: 8 + rand() * 14,
          color: walkerColors[Math.floor(rand() * walkerColors.length)],
        });
      }
    }
    for (const lm of def.landmarks) {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + rand() * 0.5;
        this.ambientWalkers.push({
          homeX: lm.pos.x + Math.cos(ang) * (lm.radius + 14),
          homeY: lm.pos.y + Math.sin(ang) * (lm.radius + 14),
          phase: rand() * Math.PI * 2,
          speed: 0.45 + rand() * 0.4,
          radius: 6 + rand() * 10,
          color: walkerColors[i % walkerColors.length],
        });
      }
    }

    // Ambient harbor boats
    for (const path of def.waterDeepPaths) {
      if (path.length < 2) continue;
      for (let i = 0; i < 4; i++) {
        this.ambientBoats.push({
          path,
          segIdx: Math.floor(rand() * (path.length - 1)),
          t: rand(),
          dir: i % 2 === 0 ? 1 : -1,
          speed: 0.16 + rand() * 0.1,
        });
      }
    }

    // Water glints across 3600x2600
    for (let i = 0; i < 75; i++) {
      let wx = rand() * (def.worldWidth + 600) - 300;
      let wy = rand() * (def.worldHeight + 600) - 300;
      let tries = 0;
      while (tries < 14 && def.landPolygons.some((poly) => pointInPolygon({ x: wx, y: wy }, poly))) {
        wx = rand() * (def.worldWidth + 600) - 300;
        wy = rand() * (def.worldHeight + 600) - 300;
        tries += 1;
      }
      if (tries < 14) {
        this.waterGlints.push({
          x: wx,
          y: wy,
          len: 22 + rand() * 38,
          phase: rand() * Math.PI * 2,
          speed: 0.6 + rand() * 0.6,
        });
      }
    }
  }

  private drawGatewayFootprint(g: Graphics, def: CityDef, pal: Palette): void {
    const gw = def.gateway;
    const { x, y } = gw.pos;
    const gold = this.theme === 'dark' ? 0xfbbf24 : 0xd97706;

    if (gw.kind === 'airport') {
      // Concrete apron pad
      g.beginPath();
      g.roundRect(x - 140, y - 92, 280, 184, 16);
      g.fill({ color: this.theme === 'dark' ? 0x1a2636 : 0xdbe4ee, alpha: 0.92 });
      g.stroke({ width: 2.5, color: gold, alpha: 0.55 });
      // Twin parallel runways
      for (const ry of [-44, 48]) {
        g.beginPath();
        g.rect(x - 128, y + ry - 14, 256, 28);
        g.fill(this.theme === 'dark' ? 0x0f172a : 0x64748b);
        g.beginPath();
        for (let rx = -108; rx <= 108; rx += 32) {
          g.moveTo(x + rx, y + ry).lineTo(x + rx + 16, y + ry);
        }
        g.stroke({ width: 2.2, color: 0xf8fafc, alpha: 0.72 });
      }
      // Concourse terminal building
      g.beginPath();
      g.roundRect(x - 58, y - 16, 116, 32, 8);
      g.fill(this.theme === 'dark' ? 0x253b59 : 0xf8fafc);
      g.stroke({ width: 2.4, color: gold, alpha: 0.92 });
    } else if (gw.kind === 'cruise-port') {
      // Concrete terminal plaza & angled deepwater piers
      g.beginPath();
      g.roundRect(x - 110, y - 62, 220, 124, 12);
      g.fill({ color: this.theme === 'dark' ? 0x2d241f : 0xe5d8c8, alpha: 0.92 });
      g.stroke({ width: 2.5, color: gold, alpha: 0.62 });
      // Docked white cruise ship hull silhouette
      g.beginPath();
      g.poly([x - 86, y + 68, x + 78, y + 68, x + 108, y + 84, x + 78, y + 100, x - 86, y + 100], true);
      g.fill(0xf8fafc);
      g.stroke({ width: 2, color: gold, alpha: 0.85 });
      g.beginPath();
      g.roundRect(x - 62, y + 74, 110, 20, 4);
      g.fill(this.theme === 'dark' ? 0x0f766e : 0x14b8a6);
      // Terminal hall
      g.beginPath();
      g.roundRect(x - 54, y - 28, 108, 42, 8);
      g.fill(this.theme === 'dark' ? 0x47352b : 0xfffaf2);
      g.stroke({ width: 2.2, color: gold, alpha: 0.9 });
    } else {
      // Euro-Rail grand glass train shed
      g.beginPath();
      g.roundRect(x - 118, y - 68, 236, 136, 14);
      g.fill({ color: this.theme === 'dark' ? 0x1e2c3c : 0xdce6f0, alpha: 0.94 });
      g.stroke({ width: 2.5, color: gold, alpha: 0.68 });
      // Parallel approach tracks
      g.beginPath();
      for (const ty of [-38, -16, 16, 38]) {
        g.moveTo(x - 114, y + ty).lineTo(x + 114, y + ty);
      }
      g.stroke({ width: 2.4, color: this.theme === 'dark' ? 0x64748b : 0x475569, alpha: 0.85 });
      // Vaulted arched glass hall roof ribs
      g.beginPath();
      g.roundRect(x - 64, y - 48, 128, 96, 10);
      g.fill({ color: this.theme === 'dark' ? 0x263f57 : 0xf1f5f9, alpha: 0.85 });
      g.stroke({ width: 2.6, color: gold, alpha: 0.9 });
      g.beginPath();
      for (let rx = -48; rx <= 48; rx += 24) {
        g.moveTo(x + rx, y - 46).lineTo(x + rx, y + 46);
      }
      g.stroke({ width: 1.8, color: pal.coreGlow, alpha: 0.5 });
    }
  }

  private drawLandmarks(g: Graphics, def: CityDef, pal: Palette): void {
    const accent = pal.coreGlow;
    for (const lm of def.landmarks) {
      const { x, y } = lm.pos;
      const r = Math.min(54, Math.max(32, lm.radius * 0.48));
      // Ground plaza halo
      g.beginPath();
      g.circle(x, y, r + 14);
      g.fill({ color: accent, alpha: this.theme === 'dark' ? 0.08 : 0.06 });
      g.stroke({ width: 1.6, color: accent, alpha: 0.35 });

      if (lm.kind === 'stadium') {
        g.beginPath();
        g.ellipse(x, y, r * 1.15, r * 0.82);
        g.fill(this.theme === 'dark' ? 0x28384e : 0xdbe5f0);
        g.stroke({ width: 3.2, color: this.theme === 'dark' ? 0x60a5fa : 0x3b82f6, alpha: 0.88 });
        g.beginPath();
        g.ellipse(x, y, r * 0.72, r * 0.48);
        g.fill(0x15803d);
        g.stroke({ width: 1.6, color: 0xf8fafc, alpha: 0.65 });
      } else if (lm.kind === 'cathedral') {
        // Cruciform nave + copper dome
        g.beginPath();
        g.rect(x - r * 0.9, y - r * 0.28, r * 1.8, r * 0.56);
        g.rect(x - r * 0.28, y - r * 0.9, r * 0.56, r * 1.8);
        g.fill(this.theme === 'dark' ? 0x3d332d : 0xe7dfd5);
        g.stroke({ width: 2.0, color: 0xd97706, alpha: 0.85 });
        g.beginPath();
        g.circle(x, y, r * 0.36);
        g.fill(this.theme === 'dark' ? 0x0f766e : 0x2dd4bf);
        g.stroke({ width: 2, color: 0xfbbf24, alpha: 0.9 });
      } else if (lm.kind === 'campus') {
        // Quad courtyard buildings
        g.beginPath();
        g.roundRect(x - r * 0.86, y - r * 0.68, r * 1.72, r * 1.36, 6);
        g.fill(pal.parkFill);
        g.stroke({ width: 2.0, color: pal.parkStroke });
        g.beginPath();
        g.rect(x - r * 0.76, y - r * 0.58, r * 1.52, r * 0.24);
        g.rect(x - r * 0.76, y + r * 0.34, r * 1.52, r * 0.24);
        g.rect(x - r * 0.76, y - r * 0.58, r * 0.24, r * 1.16);
        g.fill(pal.roofHigh);
        g.stroke({ width: 1.5, color: pal.roofStroke });
      } else if (lm.kind === 'lighthouse') {
        g.beginPath();
        g.circle(x, y, r * 0.52);
        g.fill(this.theme === 'dark' ? 0x334155 : 0xcbd5e1);
        g.beginPath();
        g.circle(x, y, r * 0.34);
        g.fill(0xfef2f2);
        g.stroke({ width: 3.5, color: 0xef4444 });
        g.beginPath();
        g.circle(x, y, r * 0.14);
        g.fill(0xfbbf24);
      } else if (lm.kind === 'citadel') {
        // Star-fort bastion octagon
        const pts: number[] = [];
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          const rad = i % 2 === 0 ? r * 0.92 : r * 0.62;
          pts.push(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
        }
        g.beginPath();
        g.poly(pts, true);
        g.fill(this.theme === 'dark' ? 0x334155 : 0xd6d3d1);
        g.stroke({ width: 2.5, color: pal.bridgeLight, alpha: 0.85 });
        g.beginPath();
        g.rect(x - r * 0.28, y - r * 0.28, r * 0.56, r * 0.56);
        g.fill(pal.roofHigh);
      } else if (lm.kind === 'observatory') {
        g.beginPath();
        g.circle(x, y, r * 0.72);
        g.fill(this.theme === 'dark' ? 0xcbd5e1 : 0x94a3b8);
        g.stroke({ width: 2.5, color: 0x38bdf8 });
        g.beginPath();
        g.rect(x - 4, y - r * 0.72, 8, r * 0.76);
        g.fill(this.theme === 'dark' ? 0x0f172a : 0x334155);
      } else {
        // Market Hall vaulted colonnade
        g.beginPath();
        g.roundRect(x - r * 0.95, y - r * 0.56, r * 1.9, r * 1.12, 8);
        g.fill(this.theme === 'dark' ? 0x3f2d22 : 0xeaddcf);
        g.stroke({ width: 2.4, color: 0xf59e0b, alpha: 0.88 });
        g.beginPath();
        g.moveTo(x - r * 0.9, y).lineTo(x + r * 0.9, y);
        g.stroke({ width: 2.2, color: 0xfde68a, alpha: 0.72 });
      }
    }
  }

  private drawCityBlocks(g: Graphics, def: CityDef, rand: () => number, pal: Palette): void {
    const placed: Vec2[] = [];
    const drawLot = (
      cx: number,
      cy: number,
      ux: number,
      uy: number,
      w: number,
      h: number,
      heightBoost: number
    ) => {
      const nx = -uy;
      const ny = ux;
      const hw = w * 0.5;
      const hh = h * 0.5;
      const shOff = 3 + heightBoost * 7;
      // Drop shadow quad
      g.beginPath();
      g.poly([
        cx - ux * hw - nx * hh + shOff, cy - uy * hw - ny * hh + shOff * 1.1,
        cx + ux * hw - nx * hh + shOff, cy + uy * hw - ny * hh + shOff * 1.1,
        cx + ux * hw + nx * hh + shOff, cy + uy * hw + ny * hh + shOff * 1.1,
        cx - ux * hw + nx * hh + shOff, cy - uy * hw + ny * hh + shOff * 1.1,
      ]);
      g.fill({ color: pal.landShadow, alpha: this.theme === 'dark' ? 0.52 : 0.24 });

      const roofTone = heightBoost > 0.8 ? pal.roofHigh : heightBoost > 0.56 ? pal.roofMid : pal.roofLow;
      g.beginPath();
      g.poly([
        cx - ux * hw - nx * hh, cy - uy * hw - ny * hh,
        cx + ux * hw - nx * hh, cy + uy * hw - ny * hh,
        cx + ux * hw + nx * hh, cy + uy * hw + ny * hh,
        cx - ux * hw + nx * hh, cy - uy * hw + ny * hh,
      ]);
      g.fill({ color: roofTone, alpha: 0.94 });
      g.stroke({ width: 1.15, color: pal.roofStroke, alpha: 0.72 });

      if (heightBoost > 0.72) {
        const iw = hw * 0.58;
        const ih = hh * 0.58;
        g.beginPath();
        g.poly([
          cx - ux * iw - nx * ih, cy - uy * iw - ny * ih,
          cx + ux * iw - nx * ih, cy + uy * iw - ny * ih,
          cx + ux * iw + nx * ih, cy + uy * iw + ny * ih,
          cx - ux * iw + nx * ih, cy - uy * iw + ny * ih,
        ]);
        g.fill({ color: pal.roofStroke, alpha: 0.56 });
      }

      if (this.theme === 'dark' && rand() < heightBoost * 0.72) {
        const litColor = rand() < 0.62 ? pal.windowWarm : pal.windowCool;
        const wx = cx - ux * (hw * 0.42) - nx * (hh * 0.35);
        const wy = cy - uy * (hw * 0.42) - ny * (hh * 0.35);
        g.beginPath();
        g.circle(wx, wy, 2.3);
        g.fill({ color: litColor, alpha: 0.72 + rand() * 0.25 });
        if (heightBoost > 0.68 && rand() < 0.62) {
          const wx2 = cx + ux * (hw * 0.42) + nx * (hh * 0.32);
          const wy2 = cy + uy * (hw * 0.42) + ny * (hh * 0.32);
          g.beginPath();
          g.circle(wx2, wy2, 2.1);
          g.fill({ color: litColor, alpha: 0.58 });
        }
      }
    };

    // 1. Primary road-aligned parcels facing both sides of every road segment
    for (const r of def.roads) {
      const roadPad = r.tier === 'highway' ? 33 : r.tier === 'arterial' ? 28 : 22;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const b = r.points[i + 1];
        const len = dist(a, b);
        if (len < 36) continue;
        const ux = (b.x - a.x) / len;
        const uy = (b.y - a.y) / len;
        const nx = -uy;
        const ny = ux;
        const count = Math.floor(len / 44);
        for (let k = 0; k < count; k++) {
          const t = (k + 0.5) / Math.max(1, count);
          const bx = a.x + (b.x - a.x) * t;
          const by = a.y + (b.y - a.y) * t;
          for (const side of [-1, 1]) {
            const w = 18 + rand() * 14;
            const h = 15 + rand() * 14;
            const offset = roadPad + h * 0.5 + rand() * 5;
            const cx = bx + nx * side * offset;
            const cy = by + ny * side * offset;
            const pt = { x: cx, y: cy };
            if (!def.landPolygons.some((poly) => pointInPolygon(pt, poly))) continue;
            if (def.parks.some((pk) => pointInPolygon(pt, pk.polygon))) continue;
            if (dist(pt, def.gateway.pos) < 165) continue;
            if (def.landmarks.some((lm) => dist(pt, lm.pos) < lm.radius * 0.62 + 24)) continue;
            const d = def.districts.find((distDef) => pointInPolygon(pt, distDef.polygon));
            const density = d ? d.blockDensity : 0.25;
            if (rand() > density) continue;
            if (placed.some((p) => dist(p, pt) < 28)) continue;
            // Ensure lot doesn't sit on another road
            let hitRoad = false;
            for (const other of def.roads) {
              for (let j = 0; j < other.points.length - 1; j++) {
                const proj = closestPointOnSegment(pt, other.points[j], other.points[j + 1]);
                const pad2 = other.tier === 'highway' ? 23 : other.tier === 'arterial' ? 19 : 14;
                if (dist(pt, proj) < pad2) { hitRoad = true; break; }
              }
              if (hitRoad) break;
            }
            if (hitRoad) continue;
            placed.push(pt);
            drawLot(cx, cy, ux, uy, w, h, d?.baseHeight ?? 0.36);
          }
        }
      }
    }

    // 2. Interior block fill (slightly looser buildings/courtyards inside big dense blocks)
    const step = 62;
    for (let x = 140; x < def.worldWidth - 140; x += step) {
      for (let y = 140; y < def.worldHeight - 140; y += step) {
        const pt = { x: x + (rand() - 0.5) * 18, y: y + (rand() - 0.5) * 18 };
        if (!def.landPolygons.some((poly) => pointInPolygon(pt, poly))) continue;
        if (def.parks.some((pk) => pointInPolygon(pt, pk.polygon))) continue;
        if (dist(pt, def.gateway.pos) < 165) continue;
        if (def.landmarks.some((lm) => dist(pt, lm.pos) < lm.radius * 0.65 + 24)) continue;
        if (placed.some((p) => dist(p, pt) < 34)) continue;
        const d = def.districts.find((distDef) => pointInPolygon(pt, distDef.polygon));
        if (rand() > (d?.blockDensity ?? 0.2) * 0.62) continue;
        let hitRoad = false;
        for (const other of def.roads) {
          for (let j = 0; j < other.points.length - 1; j++) {
            const proj = closestPointOnSegment(pt, other.points[j], other.points[j + 1]);
            if (dist(pt, proj) < 28) { hitRoad = true; break; }
          }
          if (hitRoad) break;
        }
        if (hitRoad) continue;
        placed.push(pt);
        drawLot(pt.x, pt.y, 1, 0, 18 + rand() * 16, 16 + rand() * 14, d?.baseHeight ?? 0.32);
      }
    }
  }

  public render(state: GameState, dtSec: number): void {
    if (!this.mounted || this.destroyed) return;
    this.latestState = state;
    this.animTime += dtSec;

    if (state.company && state.company.theme !== this.builtTheme) {
      this.setTheme(state.company.theme);
    }

    if (this.builtCityId !== state.activeCityId) {
      this.buildCity(state.activeCityId);
      for (const pair of this.stationBadges.values()) {
        pair.count.destroy();
        pair.label.destroy();
        pair.orphanTag?.destroy();
        pair.gatewayTag?.destroy();
      }
      this.stationBadges.clear();
      for (const p of this.popups) {
        p.text.destroy();
      }
      this.popups = [];
      this.commuterParticles = [];
      this.ripples = [];
      this.lastVehicleBoardTick.clear();
      this.fitCamera(state.activeCityId, true);
    }

    const lerp = Math.min(1, dtSec * 8.5);
    this.camX += (this.targetCamX - this.camX) * lerp;
    this.camY += (this.targetCamY - this.camY) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;
    this.applyCameraTransform();

    const city = state.cities[state.activeCityId];

    // Hide district labels cleanly when any station overlaps their label span (zero text collisions!)
    const baseLabelAlpha = this.placementMode ? 0.88 : Math.max(0.42, Math.min(0.76, this.zoom * 1.45));
    for (const lbl of this.districtLabels) {
      const halfW = Math.max(85, (lbl.text.width || 180) * 0.5 + 48);
      const blocked = city.stations.some(
        (s) => Math.abs(s.pos.x - lbl.pos.x) < halfW && Math.abs(s.pos.y - lbl.pos.y) < 104
      );
      lbl.text.alpha = blocked ? 0 : baseLabelAlpha;
    }

    if (city.surgeHolding && city.surgeEnergy > 2 && this.animTime - this.lastRippleTime > 0.34) {
      this.lastRippleTime = this.animTime;
      const hub = city.stations.find((s) => s.isHub);
      if (hub) this.spawnSurgeRipple(hub.pos.x, hub.pos.y, 0x22d3ee, 320);
    }

    // Spawn micro boarding commuter particles when vehicles pick up riders
    for (const v of city.vehicles) {
      const prevTick = this.lastVehicleBoardTick.get(v.id) ?? 0;
      if (v.lastBoardedTick > prevTick && v.atStationId) {
        this.lastVehicleBoardTick.set(v.id, v.lastBoardedTick);
        const st = city.stations.find((s) => s.id === v.atStationId);
        const ln = city.lines.find((l) => l.id === v.lineId);
        if (st && this.commuterParticles.length < 48) {
          const col = ln ? hexToNum(ln.color) : 0x22d3ee;
          const cnt = Math.min(4, Math.max(2, Math.floor(v.lastBoardedCount / 3)));
          for (let i = 0; i < cnt; i++) {
            const ang = (i / cnt) * Math.PI * 2 + this.animTime;
            this.commuterParticles.push({
              start: { x: st.pos.x + Math.cos(ang) * 32, y: st.pos.y + Math.sin(ang) * 32 },
              end: { x: v.pos.x, y: v.pos.y },
              life: 0,
              maxLife: 0.42 + i * 0.06,
              color: col,
            });
          }
        }
      }
    }

    this.renderWaterShimmer();
    this.renderAmbientWorld(dtSec);
    this.renderPlayBoundsFrame(city);
    this.renderHeatmap(city);
    this.renderCorridors(city);
    this.renderRouteEditHandles(city);
    this.renderEffects(dtSec);
    this.renderPlacementOverlay(city);
    this.renderStations(city);
    this.renderVehicles(city);
    this.renderDrones(city);
    this.renderPopups(dtSec);
    this.renderTimeTint(city);
  }

  private renderPlayBoundsFrame(city: CityState): void {
    const g = this.boundsLayer;
    g.clear();
    const def = getCityDef(city.cityId);
    const unlockedSet = new Set(city.unlockedDistrictIds ?? []);
    const activeBadgeIds = new Set<string>();

    for (const d of def.districts) {
      if (unlockedSet.has(d.id)) {
        const old = this.districtLockBadges.get(d.id);
        if (old) {
          old.destroy();
          this.districtLockBadges.delete(d.id);
        }
        continue;
      }
      activeBadgeIds.add(d.id);

      // Subtle shaded veil + amber outline marking locked charter territory
      const poly = d.polygon;
      if (poly.length >= 3) {
        g.beginPath();
        g.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
        g.closePath();
        g.fill({
          color: this.theme === 'dark' ? 0x050a12 : 0x334155,
          alpha: this.theme === 'dark' ? 0.36 : 0.14,
        });
        g.stroke({
          width: 2.2,
          color: 0xfbbf24,
          alpha: this.theme === 'dark' ? 0.24 : 0.32,
        });
      }

      const costStr = d.unlockCost >= 1000 ? `$${(d.unlockCost / 1000).toFixed(d.unlockCost % 1000 === 0 ? 0 : 1)}K` : `$${d.unlockCost}`;
      let badge = this.districtLockBadges.get(d.id);
      if (!badge) {
        badge = new Text({
          text: `UNLOCK ${costStr}`,
          style: new TextStyle({
            fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
            fontSize: 24,
            fontWeight: '900',
            fill: '#FBBF24',
            stroke: { color: this.theme === 'dark' ? '#060D17' : '#FFFFFF', width: 6 },
          }),
        });
        badge.anchor.set(0.5);
        this.popupLayer.addChild(badge);
        this.districtLockBadges.set(d.id, badge);
      }
      badge.text = `UNLOCK ${costStr}`;
      badge.position.set(d.labelPos.x, d.labelPos.y + 34);
      const canAfford = city.cash >= d.unlockCost;
      badge.style.fill = canAfford ? '#34D399' : '#FBBF24';
      badge.alpha = this.routeEditLineId ? 0.2 : canAfford ? 0.96 : 0.72;
    }

    for (const [id, badge] of this.districtLockBadges.entries()) {
      if (!activeBadgeIds.has(id)) {
        badge.destroy();
        this.districtLockBadges.delete(id);
      }
    }
  }

  private renderHeatmap(city: CityState): void {
    const g = this.heatmapLayer;
    g.clear();
    if (!this.heatmapEnabled && !this.placementMode) return;

    const def = getCityDef(city.cityId);
    const pulse = 1 + Math.sin(this.animTime * 2.8) * 0.05;
    const vivid = this.heatmapEnabled ? 1.0 : 0.72;
    const ignoringId = this.placementEval?.relocateStationId;

    // 1. District base demand halos (stronger when uncovered!)
    for (const d of def.districts) {
      const covered = city.stations.some((s) => s.id !== ignoringId && dist(s.pos, d.labelPos) < 245);
      const intensity = Math.max(0.35, Math.min(1, (d.demandDensity - 0.75) / 0.95));
      const color = covered ? 0x0ea5e9 : intensity > 0.65 ? 0xf59e0b : 0x22d3ee;
      const baseR = (covered ? 150 : 215) * pulse;
      g.beginPath();
      g.circle(d.labelPos.x, d.labelPos.y, baseR);
      g.fill({ color, alpha: (covered ? 0.08 : 0.16) * intensity * vivid });
      g.beginPath();
      g.circle(d.labelPos.x, d.labelPos.y, baseR * 0.56);
      g.fill({ color, alpha: (covered ? 0.11 : 0.22) * intensity * vivid });
    }

    // 2. Live crowd hotspots directly around waiting stations (where the people actually are!)
    for (const st of city.stations) {
      if (st.isHub) continue;
      const fill = Math.min(1, st.queue / Math.max(1, st.capacity));
      const isOrphan = !city.lines.some((l) => l.stopIds.includes(st.id));
      const heat = isOrphan ? Math.max(0.55, fill) : fill;
      if (heat < 0.08 && !this.heatmapEnabled) continue;

      const hotColor = heat >= 0.7 ? 0xef4444 : heat >= 0.38 ? 0xf59e0b : 0x10b981;
      const rad = (85 + heat * 135) * pulse;
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, rad);
      g.fill({ color: hotColor, alpha: (0.1 + heat * 0.18) * vivid });
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, rad * 0.55);
      g.fill({ color: hotColor, alpha: (0.14 + heat * 0.24) * vivid });
    }
  }

  private renderTimeTint(city: CityState): void {
    const g = this.timeTintLayer;
    g.clear();
    const phase = city.telemetry.rushPhase;
    let color = 0x000000;
    let alpha = 0;
    if (phase === 'night') {
      color = 0x030816;
      alpha = this.theme === 'dark' ? 0.08 : 0.04;
    } else if (phase === 'evening-rush') {
      color = 0xf59e0b;
      alpha = this.theme === 'dark' ? 0.035 : 0.03;
    } else if (phase === 'morning-rush') {
      color = 0x38bdf8;
      alpha = this.theme === 'dark' ? 0.025 : 0.02;
    }
    if (alpha > 0) {
      g.beginPath();
      g.rect(0, 0, this.viewWidth, this.viewHeight);
      g.fill({ color, alpha });
    }
  }

  private renderWaterShimmer(): void {
    const g = this.waterShimmerLayer;
    const pal = this.palette;
    g.clear();
    for (const gl of this.waterGlints) {
      const wave = Math.sin(this.animTime * gl.speed + gl.phase);
      const alpha = (this.theme === 'dark' ? 0.08 : 0.25) + (wave * 0.5 + 0.5) * 0.14;
      const dx = Math.cos(this.animTime * 0.3 + gl.phase) * 11;
      g.beginPath();
      g.moveTo(gl.x + dx, gl.y);
      g.lineTo(gl.x + dx + gl.len, gl.y + 1.5);
      g.stroke({ width: 2, color: pal.waterGlint, alpha, cap: 'round' });
    }
  }

  private renderAmbientWorld(dt: number): void {
    const g = this.ambientLayer;
    const pal = this.palette;
    g.clear();

    const curTraffic =
      (this.latestState && this.latestState.cities[this.latestState.activeCityId]?.trafficIndex) ?? 35;
    const heavyTraffic = curTraffic >= 62;
    const medTraffic = curTraffic >= 48;

    for (const car of this.ambientCars) {
      const pts = car.roadPoints;
      if (pts.length < 2) continue;
      const a = pts[car.segIdx];
      const b = pts[car.segIdx + 1];
      const segLen = Math.max(10, dist(a, b));
      const speedMult = heavyTraffic ? 0.58 : medTraffic ? 0.8 : 1.0;
      car.t += ((car.speed * 135 * speedMult) / segLen) * dt * car.dir;
      if (car.t >= 1) {
        if (car.segIdx < pts.length - 2) { car.segIdx += 1; car.t = 0; } else { car.t = 1; car.dir = -1; }
      } else if (car.t <= 0) {
        if (car.segIdx > 0) { car.segIdx -= 1; car.t = 1; } else { car.t = 0; car.dir = 1; }
      }
      const x = a.x + (b.x - a.x) * car.t;
      const y = a.y + (b.y - a.y) * car.t;
      const angle = Math.atan2(b.y - a.y, b.x - a.x) + (car.dir === -1 ? Math.PI : 0);
      const tx = Math.cos(angle) * 6.5;
      const ty = Math.sin(angle) * 6.5;
      const carColor = heavyTraffic && car.warm ? 0xf87171 : medTraffic && car.warm ? 0xfbbf24 : car.warm ? pal.carWarm : pal.carCool;
      g.beginPath();
      g.moveTo(x - tx, y - ty);
      g.lineTo(x + tx, y + ty);
      g.stroke({ width: 2.6, color: carColor, alpha: heavyTraffic ? 0.66 : 0.48, cap: 'round' });
    }

    // Subtle density-weighted pedestrians (ambient living heatmap!)
    if (this.zoom >= 0.3) {
      const wAlpha = Math.max(0.28, Math.min(0.72, (this.zoom - 0.25) * 1.4));
      for (const wk of this.ambientWalkers) {
        const ang = this.animTime * wk.speed + wk.phase;
        const px = wk.homeX + Math.cos(ang) * wk.radius;
        const py = wk.homeY + Math.sin(ang * 0.9) * wk.radius * 0.72;
        g.beginPath();
        g.circle(px, py, 2.3);
        g.fill({ color: wk.color, alpha: wAlpha });
      }
    }

    for (const boat of this.ambientBoats) {
      const pts = boat.path;
      const a = pts[boat.segIdx];
      const b = pts[boat.segIdx + 1];
      const segLen = Math.max(12, dist(a, b));
      boat.t += ((boat.speed * 115) / segLen) * dt * boat.dir;
      if (boat.t >= 1) {
        if (boat.segIdx < pts.length - 2) { boat.segIdx += 1; boat.t = 0; } else { boat.t = 1; boat.dir = -1; }
      } else if (boat.t <= 0) {
        if (boat.segIdx > 0) { boat.segIdx -= 1; boat.t = 1; } else { boat.t = 0; boat.dir = 1; }
      }
      const x = a.x + (b.x - a.x) * boat.t;
      const y = a.y + (b.y - a.y) * boat.t;
      const ang = Math.atan2(b.y - a.y, b.x - a.x) + (boat.dir === -1 ? Math.PI : 0);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      g.beginPath();
      g.moveTo(x - cos * 8, y - sin * 8);
      g.lineTo(x - cos * 28 + sin * 10, y - sin * 28 - cos * 10);
      g.moveTo(x - cos * 8, y - sin * 8);
      g.lineTo(x - cos * 28 - sin * 10, y - sin * 28 + cos * 10);
      g.stroke({ width: 1.8, color: pal.waterGlint, alpha: 0.36, cap: 'round' });
      g.beginPath();
      g.circle(x, y, 3.2);
      g.fill(pal.carWarm);
    }
  }

  private renderCorridors(city: CityState): void {
    const g = this.linesLayer;
    const pal = this.palette;
    g.clear();

    for (const line of city.lines) {
      const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
      if (poly.length < 2) continue;

      const isFocused = !this.routeEditLineId || this.routeEditLineId === line.id;
      const alphaScale = isFocused ? 1.0 : 0.28;
      const col = hexToNum(line.color);
      const congestedPulse = line.congested ? 0.55 + Math.sin(this.animTime * 8) * 0.25 : 0;
      const crewRt = city.dispatchers.find((d) => d.assignedTargetId === line.id);
      const crewBoosted = Boolean(crewRt && crewRt.activeRemainingSec > 0);
      const crewPulse = crewRt ? 0.5 + Math.sin(this.animTime * 4.5) * 0.5 : 0;

      // Subtle shimmering corridor aura for assigned Crew Managers
      if (crewRt) {
        g.beginPath();
        g.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
        g.stroke({
          width: crewBoosted ? 30 : 24,
          color: 0x10b981,
          alpha: (crewBoosted ? 0.2 + crewPulse * 0.14 : 0.1 + crewPulse * 0.06) * alphaScale,
          cap: 'round',
          join: 'round',
        });
      }

      // Ambient glow
      g.beginPath();
      g.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
      g.stroke({
        width: line.congested ? 22 : 17,
        color: line.congested ? 0xef4444 : col,
        alpha: (line.congested ? 0.28 + congestedPulse * 0.14 : this.theme === 'dark' ? 0.2 : 0.14) * alphaScale,
        cap: 'round',
        join: 'round',
      });

      if (line.mode === 'ferry') {
        g.beginPath();
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const len = dist(a, b);
          const steps = Math.max(2, Math.floor(len / 22));
          for (let s = 0; s < steps; s += 2) {
            const t0 = s / steps;
            const t1 = Math.min(1, (s + 0.9) / steps);
            g.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
            g.lineTo(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
          }
        }
        g.stroke({ width: 6, color: col, alpha: 0.96 * alphaScale, cap: 'round' });
        continue;
      }

      if (line.mode === 'cable') {
        // Twin suspended aerial cables with pylon towers
        for (const side of [-3.5, 3.5]) {
          g.beginPath();
          for (let i = 0; i < poly.length - 1; i++) {
            const a = poly[i];
            const b = poly[i + 1];
            const len = Math.max(1, dist(a, b));
            const nx = (-(b.y - a.y) / len) * side;
            const ny = ((b.x - a.x) / len) * side;
            g.moveTo(a.x + nx, a.y + ny);
            g.lineTo(b.x + nx, b.y + ny);
          }
          g.stroke({ width: 2.6, color: col, alpha: 0.96 * alphaScale, cap: 'round' });
        }
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const len = dist(a, b);
          const pylons = Math.max(1, Math.floor(len / 140));
          for (let k = 1; k < pylons; k++) {
            const t = k / pylons;
            g.beginPath();
            g.circle(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 4.5);
            g.fill({ color: pal.stationPlate, alpha: 0.9 * alphaScale });
            g.stroke({ width: 2, color: col, alpha: 0.9 * alphaScale });
          }
        }
        continue;
      }

      if (line.mode === 'elevated') {
        // Grade-separated Elevated / Express viaduct: cast shadow + concrete deck + twin accent rails + white express center strip + piers
        g.beginPath();
        g.moveTo(poly[0].x + 5, poly[0].y + 8);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x + 5, poly[i].y + 8);
        g.stroke({ width: 15, color: 0x02060c, alpha: (this.theme === 'dark' ? 0.55 : 0.24) * alphaScale, cap: 'round', join: 'round' });

        g.beginPath();
        g.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
        g.stroke({ width: 13.5, color: this.theme === 'dark' ? 0x1e293b : 0xcbd5e1, alpha: 0.96 * alphaScale, cap: 'round', join: 'round' });

        for (const side of [-4.2, 4.2]) {
          g.beginPath();
          for (let i = 0; i < poly.length - 1; i++) {
            const a = poly[i];
            const b = poly[i + 1];
            const len = Math.max(1, dist(a, b));
            const nx = (-(b.y - a.y) / len) * side;
            const ny = ((b.x - a.x) / len) * side;
            g.moveTo(a.x + nx, a.y + ny);
            g.lineTo(b.x + nx, b.y + ny);
          }
          g.stroke({ width: 2.5, color: col, alpha: 0.98 * alphaScale, cap: 'round' });
        }

        g.beginPath();
        g.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
        g.stroke({ width: 1.8, color: 0xffffff, alpha: 0.85 * alphaScale, cap: 'round', join: 'round' });

        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const len = dist(a, b);
          const piers = Math.floor(len / 95);
          for (let k = 1; k < piers; k++) {
            const t = k / piers;
            const px = a.x + (b.x - a.x) * t;
            const py = a.y + (b.y - a.y) * t;
            g.beginPath();
            g.circle(px, py, 3.8);
            g.fill({ color: pal.stationPlate, alpha: 0.92 * alphaScale });
            g.stroke({ width: 1.6, color: col, alpha: 0.88 * alphaScale });
          }
        }
        continue;
      }

      // Crisp dark/white outer casing for side-by-side readability!
      g.beginPath();
      g.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
      g.stroke({ width: 10.5, color: pal.lineCasing, alpha: 0.9 * alphaScale, cap: 'round', join: 'round' });

      // Dedicated priority transit lane shoulder stripes (bus/tram Lv 1..4)
      const laneLvl = line.upgrades?.lanes ?? 0;
      if ((line.mode === 'bus' || line.mode === 'tram') && laneLvl >= 1) {
        g.beginPath();
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const len = dist(a, b);
          if (len < 14) continue;
          const nx = (-(b.y - a.y) / len) * 6.8;
          const ny = ((b.x - a.x) / len) * 6.8;
          const steps = Math.max(2, Math.floor(len / 20));
          for (let s = 0; s < steps; s += 2) {
            const t0 = s / steps;
            const t1 = Math.min(1, (s + 1.0) / steps);
            g.moveTo(a.x + (b.x - a.x) * t0 + nx, a.y + (b.y - a.y) * t0 + ny);
            g.lineTo(a.x + (b.x - a.x) * t1 + nx, a.y + (b.y - a.y) * t1 + ny);
            g.moveTo(a.x + (b.x - a.x) * t0 - nx, a.y + (b.y - a.y) * t0 - ny);
            g.lineTo(a.x + (b.x - a.x) * t1 - nx, a.y + (b.y - a.y) * t1 - ny);
          }
        }
        g.stroke({
          width: laneLvl >= 3 ? 2.6 : 1.9,
          color: laneLvl >= 3 ? 0xfbbf24 : col,
          alpha: (laneLvl >= 3 ? 0.92 : 0.72) * alphaScale,
          cap: 'round',
        });
      }

      // Solid vibrant corridor core
      g.beginPath();
      g.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
      g.stroke({
        width: line.mode === 'tram' || line.mode === 'metro' ? 6.8 : 5.8,
        color: col,
        alpha: 0.98 * alphaScale,
        cap: 'round',
        join: 'round',
      });

      if (line.mode === 'metro') {
        g.beginPath();
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const len = dist(a, b);
          const steps = Math.max(2, Math.floor(len / 24));
          for (let s = 0; s < steps; s += 2) {
            const t0 = s / steps;
            const t1 = Math.min(1, (s + 0.85) / steps);
            g.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
            g.lineTo(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
          }
        }
        g.stroke({ width: 2.2, color: 0xffffff, alpha: 0.72 * alphaScale, cap: 'round' });
      } else if (line.mode === 'tram') {
        g.beginPath();
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const len = dist(a, b);
          if (len < 16) continue;
          const nx = (-(b.y - a.y) / len) * 5;
          const ny = ((b.x - a.x) / len) * 5;
          const steps = Math.floor(len / 24);
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            const px = a.x + (b.x - a.x) * t;
            const py = a.y + (b.y - a.y) * t;
            g.moveTo(px - nx, py - ny).lineTo(px + nx, py + ny);
          }
        }
        g.stroke({ width: 1.5, color: 0xfff0cc, alpha: 0.6 * alphaScale });
      }
    }
  }

  private renderRouteEditHandles(city: CityState): void {
    const g = this.routeEditLayer;
    g.clear();
    this.bendHandles = [];
    if (!this.routeEditLineId) return;

    const line = city.lines.find((l) => l.id === this.routeEditLineId);
    if (!line) return;
    const def = getCityDef(city.cityId);
    const col = hexToNum(line.color);
    const pulse = 1 + Math.sin(this.animTime * 6) * 0.1;
    const loopActive = Boolean(line.isLoop && line.stopIds.length >= 3);
    const legCount = loopActive ? line.stopIds.length : line.stopIds.length - 1;

    for (let i = 0; i < legCount; i++) {
      const a = city.stations.find((s) => s.id === line.stopIds[i]);
      const b = city.stations.find((s) => s.id === line.stopIds[(i + 1) % line.stopIds.length]);
      if (!a || !b) continue;

      const custom = line.segmentWaypoints?.[i];
      let handlePos: Vec2;
      if (custom) {
        handlePos = custom;
      } else if (line.mode === 'bus' || line.mode === 'tram') {
        const leg = findRoadPath(def, a.pos, b.pos);
        const midIdx = Math.floor(leg.points.length / 2);
        handlePos = leg.points[midIdx] ?? { x: (a.pos.x + b.pos.x) * 0.5, y: (a.pos.y + b.pos.y) * 0.5 };
      } else {
        handlePos = { x: (a.pos.x + b.pos.x) * 0.5, y: (a.pos.y + b.pos.y) * 0.5 };
      }

      this.bendHandles.push({
        lineId: line.id,
        legIndex: i,
        pos: handlePos,
        color: col,
        isCustom: Boolean(custom),
      });

      g.beginPath();
      g.circle(handlePos.x, handlePos.y, 18 * pulse);
      g.fill({ color: this.palette.stationPlate, alpha: 0.94 });
      g.stroke({ width: 3.5, color: custom ? 0xfbbf24 : col, alpha: 1 });
      g.beginPath();
      g.circle(handlePos.x, handlePos.y, 6);
      g.fill(custom ? 0xfbbf24 : col);
    }

    // Rubber-band line preview when dragging directly off a station to connect/extend
    if (this.dragConnectSourceId && this.dragConnectCursor) {
      const src = city.stations.find((s) => s.id === this.dragConnectSourceId);
      if (src) {
        const snapR = Math.max(54, 34 / this.zoom);
        const snapTarget = city.stations.find(
          (s) => s.id !== src.id && dist(this.dragConnectCursor!, s.pos) < snapR
        );
        const endPt = snapTarget ? snapTarget.pos : this.dragConnectCursor;
        g.beginPath();
        g.moveTo(src.pos.x, src.pos.y);
        g.lineTo(endPt.x, endPt.y);
        g.stroke({ width: 7, color: col, alpha: 0.85, cap: 'round' });
        if (snapTarget) {
          g.beginPath();
          g.circle(snapTarget.pos.x, snapTarget.pos.y, 40 * pulse);
          g.stroke({ width: 4, color: 0xfbbf24, alpha: 0.95 });
        }
      }
    }
  }

  private renderPlacementOverlay(city: CityState): void {
    const g = this.placementLayer;
    g.clear();

    if (this.draftLine.active) {
      const col = hexToNum(this.draftLine.color);
      const stops = this.draftLine.stops;
      if (stops.length >= 2) {
        g.beginPath();
        g.moveTo(stops[0].pos.x, stops[0].pos.y);
        for (let i = 1; i < stops.length; i++) g.lineTo(stops[i].pos.x, stops[i].pos.y);
        g.stroke({ width: 12, color: this.palette.lineCasing, alpha: 0.85, cap: 'round', join: 'round' });
        g.beginPath();
        g.moveTo(stops[0].pos.x, stops[0].pos.y);
        for (let i = 1; i < stops.length; i++) g.lineTo(stops[i].pos.x, stops[i].pos.y);
        g.stroke({ width: 6, color: col, alpha: 0.96, cap: 'round', join: 'round' });
      }
      const pulse = 1 + Math.sin(this.animTime * 5.5) * 0.1;
      for (let i = 0; i < stops.length; i++) {
        const p = stops[i].pos;
        g.beginPath();
        g.circle(p.x, p.y, 26 * pulse);
        g.fill({ color: this.palette.stationPlate, alpha: 0.92 });
        g.stroke({ width: 4.5, color: col, alpha: 1 });
        g.beginPath();
        g.circle(p.x, p.y, 8);
        g.fill(col);
      }
      return;
    }

    if (!this.placementMode) return;

    const ev = this.placementEval;
    const ignoringId = ev?.relocateStationId;

    for (const st of city.stations) {
      if (st.id === ignoringId) continue;
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, MIN_STATION_SPACING);
      g.fill({ color: 0xef4444, alpha: 0.05 });
      g.stroke({ width: 1.8, color: 0xfb7185, alpha: 0.42 });
    }

    if (!ev) return;
    const accent = ev.valid ? 0x22d3ee : 0xef4444;

    if (ev.previewPolyline.length >= 2) {
      g.beginPath();
      g.moveTo(ev.previewPolyline[0].x, ev.previewPolyline[0].y);
      for (let i = 1; i < ev.previewPolyline.length; i++) {
        g.lineTo(ev.previewPolyline[i].x, ev.previewPolyline[i].y);
      }
      g.stroke({ width: 5, color: accent, alpha: 0.65, cap: 'round', join: 'round' });
    }

    g.beginPath();
    g.circle(ev.snappedPos.x, ev.snappedPos.y, ev.catchmentRadius);
    g.fill({ color: accent, alpha: 0.11 });
    g.stroke({ width: 2.5, color: accent, alpha: 0.78 });

    const pulse = 1 + Math.sin(this.animTime * 6.5) * 0.12;
    g.beginPath();
    g.circle(ev.snappedPos.x, ev.snappedPos.y, 30 * pulse);
    g.fill({ color: this.palette.stationPlate, alpha: 0.92 });
    g.stroke({ width: 4.5, color: accent, alpha: 1 });

    g.beginPath();
    g.moveTo(ev.snappedPos.x - 12, ev.snappedPos.y).lineTo(ev.snappedPos.x + 12, ev.snappedPos.y);
    g.moveTo(ev.snappedPos.x, ev.snappedPos.y - 12).lineTo(ev.snappedPos.x, ev.snappedPos.y + 12);
    g.stroke({ width: 2.5, color: accent });
    g.beginPath();
    g.circle(ev.snappedPos.x, ev.snappedPos.y, 6);
    g.fill(accent);
  }

  private renderStations(city: CityState): void {
    const oldG = this.stationsLayer.getChildByName('stations-gfx') as Graphics | null;
    const g = oldG ?? new Graphics();
    if (!oldG) {
      g.name = 'stations-gfx';
      this.stationsLayer.addChildAt(g, 0);
    }
    g.clear();

    const activeIds = new Set<string>();
    const pulse = 0.5 + Math.sin(this.animTime * 7) * 0.5;

    for (const st of city.stations) {
      activeIds.add(st.id);
      const servingLines = city.lines.filter((l) => l.stopIds.includes(st.id));
      this.drawStation(g, city, st, servingLines, pulse);
    }

    for (const [id, pair] of this.stationBadges.entries()) {
      if (!activeIds.has(id)) {
        pair.count.destroy();
        pair.label.destroy();
        pair.orphanTag?.destroy();
        pair.gatewayTag?.destroy();
        this.stationBadges.delete(id);
      }
    }
  }

  private drawStation(
    g: Graphics,
    city: CityState,
    st: StationState,
    servingLines: TransitLineState[],
    pulse: number
  ): void {
    const pal = this.palette;
    const isGw = Boolean(st.isInternationalGateway);
    const gwLvl = city.gatewayLevel ?? 0;
    const r = st.isHub ? 34 : isGw ? 32 : 26;
    const fillPct = st.isHub
      ? Math.min(1, city.hubQueue / Math.max(1, city.hubCapacity))
      : Math.min(1, st.queue / Math.max(1, st.capacity));

    const gold = this.theme === 'dark' ? 0xfbbf24 : 0xd97706;
    let ringColor = isGw
      ? gold
      : servingLines[0]
        ? hexToNum(servingLines[0].color)
        : 0x22d3ee;
    if (st.alertLevel === 'congested') ringColor = 0xf59e0b;
    if (st.alertLevel === 'critical') ringColor = 0xfb7185;
    if (st.alertLevel === 'crisis') ringColor = 0xef4444;

    if (st.isHub) {
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r + 22 + pulse * 5);
      g.fill({ color: pal.coreGlow, alpha: 0.11 });
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r + 10);
      g.stroke({ width: 2.6, color: pal.coreGlow, alpha: 0.72 });
      // Compass crown cardinal ticks
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        g.moveTo(st.pos.x + Math.cos(ang) * (r + 10), st.pos.y + Math.sin(ang) * (r + 10));
        g.lineTo(st.pos.x + Math.cos(ang) * (r + 20), st.pos.y + Math.sin(ang) * (r + 20));
      }
      g.stroke({ width: 2.8, color: pal.coreGlow, alpha: 0.85, cap: 'round' });
    } else if (isGw) {
      // Golden double-ring International Gateway aura & cardinal diamonds
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r + 24 + pulse * 7);
      g.fill({ color: gold, alpha: gwLvl >= 1 ? 0.16 : 0.08 + pulse * 0.06 });
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r + 11);
      g.stroke({ width: 3.0, color: gold, alpha: gwLvl >= 1 ? 0.95 : 0.65 });
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const dx = st.pos.x + Math.cos(ang) * (r + 15);
        const dy = st.pos.y + Math.sin(ang) * (r + 15);
        g.beginPath();
        g.poly([dx, dy - 4.5, dx + 4.5, dy, dx, dy + 4.5, dx - 4.5, dy], true);
        g.fill(gold);
      }
    } else if (st.crisisActive) {
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r + 40 + pulse * 14);
      g.fill({ color: 0xef4444, alpha: 0.18 + pulse * 0.16 });
    } else if (st.alertLevel === 'critical') {
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r + 26 + pulse * 8);
      g.fill({ color: 0xfb7185, alpha: 0.14 });
    }

    // Highlight active edit-line membership clearly in Route Edit Mode
    if (this.routeEditLineId) {
      const onLine = servingLines.some((l) => l.id === this.routeEditLineId);
      const editLine = city.lines.find((l) => l.id === this.routeEditLineId);
      if (onLine && editLine) {
        g.beginPath();
        g.circle(st.pos.x, st.pos.y, r + 9);
        g.stroke({ width: 3, color: hexToNum(editLine.color), alpha: 0.95 });
      }
    }

    if (st.isMetroPortal) {
      g.beginPath();
      g.roundRect(st.pos.x - r, st.pos.y - r, r * 2, r * 2, 8);
      g.fill(pal.stationPlate);
      g.stroke({ width: 4.5, color: ringColor, alpha: 1 });
    } else {
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r);
      g.fill(pal.stationPlate);
      g.stroke({ width: 4.5, color: isGw ? gold : pal.stationRingBg, alpha: 0.95 });

      if (fillPct > 0.02) {
        const startAngle = -Math.PI * 0.5;
        drawArcPolyline(g, st.pos.x, st.pos.y, r, startAngle, startAngle + Math.PI * 2 * fillPct, 28);
        g.stroke({ width: st.isHub || isGw ? 6.5 : 5.5, color: ringColor, alpha: 1, cap: 'round', join: 'round' });
      }
    }

    if (st.alertLevel === 'critical' && st.crisisTimer > 0) {
      const startAngle = -Math.PI * 0.5;
      drawArcPolyline(
        g,
        st.pos.x,
        st.pos.y,
        r - 7,
        startAngle,
        startAngle + Math.PI * 2 * Math.min(1, st.crisisTimer / 12),
        24
      );
      g.stroke({ width: 3.5, color: 0xef4444, alpha: 0.95, cap: 'round' });
    }

    // Interchange multi-line colored dots neatly clustered at top-left shoulder
    if (servingLines.length >= 2) {
      servingLines.slice(0, 4).forEach((ln, idx) => {
        const dx = -r + idx * 11;
        const dy = -r - 8;
        g.beginPath();
        g.circle(st.pos.x + dx, st.pos.y + dy, 5.2);
        g.fill(hexToNum(ln.color));
        g.stroke({ width: 2, color: pal.stationPlate });
      });
    }

    // Outer waiting commuter pips
    const pipCount = st.isHub
      ? Math.min(12, Math.floor(city.hubQueue / 4))
      : Math.min(10, Math.floor(st.queue / 3.5));
    for (let i = 0; i < pipCount; i++) {
      const a = -Math.PI * 0.5 + (i / 10) * Math.PI * 2;
      g.beginPath();
      g.circle(st.pos.x + Math.cos(a) * (r + 11), st.pos.y + Math.sin(a) * (r + 11), 3.4);
      g.fill(st.crisisActive ? 0xfb7185 : isGw ? gold : pal.windowCool);
    }

    let pair = this.stationBadges.get(st.id);
    if (!pair) {
      const count = new Text({
        text: '0',
        style: new TextStyle({
          fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
          fontSize: st.isHub || isGw ? 24 : 21,
          fontWeight: '800',
          fill: pal.stationCountFill,
        }),
      });
      count.anchor.set(0.5);

      const label = new Text({
        text: st.name,
        style: new TextStyle({
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
          fontSize: 19,
          fontWeight: st.isHub || isGw ? '800' : '700',
          fill: st.isHub ? pal.stationLabelHub : isGw ? '#FBBF24' : pal.stationLabel,
          stroke: { color: pal.stationLabelStroke, width: 5 },
        }),
      });
      label.anchor.set(0.5, 0);

      this.stationsLayer.addChild(count, label);
      pair = { count, label };
      this.stationBadges.set(st.id, pair);
    }

    const qVal = st.isHub ? Math.round(city.hubQueue) : Math.round(st.queue);
    pair.count.text = `${qVal}`;
    pair.count.style.fontSize = qVal >= 1000 ? (st.isHub ? 17 : 15) : qVal >= 100 ? (st.isHub ? 20 : 17) : st.isHub || isGw ? 23 : 21;
    pair.count.style.fill = st.crisisActive ? '#EF4444' : pal.stationCountFill;
    pair.count.position.set(st.pos.x, st.pos.y);

    pair.label.text = st.name;
    pair.label.position.set(st.pos.x, st.pos.y + r + 14);

    if (isGw) {
      if (!pair.gatewayTag) {
        const tag = new Text({
          text: gwLvl === 0 ? 'INTL LOCKED' : `INTL L${gwLvl}`,
          style: new TextStyle({
            fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
            fontSize: 14,
            fontWeight: '900',
            fill: gwLvl === 0 ? '#FBBF24' : '#34D399',
            stroke: { color: pal.oceanHex, width: 4.5 },
          }),
        });
        tag.anchor.set(0.5, 1);
        this.stationsLayer.addChild(tag);
        pair.gatewayTag = tag;
      }
      pair.gatewayTag.text =
        gwLvl === 0
          ? 'INTL LOCKED'
          : servingLines.length === 0
            ? `INTL L${gwLvl} · LINK`
            : `INTL L${gwLvl}`;
      pair.gatewayTag.style.fill = gwLvl === 0 ? '#FBBF24' : '#34D399';
      pair.gatewayTag.visible = true;
      pair.gatewayTag.alpha = 0.8 + pulse * 0.2;
      pair.gatewayTag.position.set(st.pos.x, st.pos.y - r - 12);
      if (pair.orphanTag) pair.orphanTag.visible = false;
    } else {
      if (pair.gatewayTag) pair.gatewayTag.visible = false;
      const isOrphan = !st.isHub && servingLines.length === 0;
      if (isOrphan) {
        if (!pair.orphanTag) {
          const tag = new Text({
            text: 'NO LINE',
            style: new TextStyle({
              fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
              fontSize: 13,
              fontWeight: '900',
              fill: '#F59E0B',
              stroke: { color: pal.oceanHex, width: 4 },
            }),
          });
          tag.anchor.set(0.5, 1);
          this.stationsLayer.addChild(tag);
          pair.orphanTag = tag;
        }
        pair.orphanTag.visible = true;
        pair.orphanTag.alpha = 0.62 + pulse * 0.38;
        pair.orphanTag.position.set(st.pos.x, st.pos.y - r - 9);
      } else if (pair.orphanTag) {
        pair.orphanTag.visible = false;
      }
    }
  }

  private renderVehicles(city: CityState): void {
    const g = this.vehiclesLayer;
    g.clear();
    for (const v of city.vehicles) this.drawVehicle(g, city, v);
  }

  private drawVehicle(g: Graphics, city: CityState, v: VehicleState): void {
    const line = city.lines.find((l) => l.id === v.lineId);
    const col = line ? hexToNum(line.color) : 0x22d3ee;
    const variant = getVariantById(v.variantId);
    const loadPct = Math.min(1, v.passengers / Math.max(1, variant.capacity));

    const cos = Math.cos(v.angle);
    const sin = Math.sin(v.angle);
    const xf = (lx: number, ly: number): [number, number] => [
      v.pos.x + lx * cos - ly * sin,
      v.pos.y + lx * sin + ly * cos,
    ];

    if (v.mode === 'ferry') {
      if (!v.brokenDown) {
        g.beginPath();
        g.moveTo(...xf(-14, 0));
        g.lineTo(...xf(-36, -13));
        g.moveTo(...xf(-14, 0));
        g.lineTo(...xf(-36, 13));
        g.stroke({ width: 2.5, color: 0x99f6e4, alpha: 0.48, cap: 'round' });
      }
      g.beginPath();
      g.poly([...xf(-16, -8.5), ...xf(8, -8.5), ...xf(20, 0), ...xf(8, 8.5), ...xf(-16, 8.5)], true);
      g.fill(v.brokenDown ? 0x3b151a : this.palette.vehicleBody);
      g.stroke({ width: 2.8, color: v.brokenDown ? 0xef4444 : col });
      g.beginPath();
      g.circle(...xf(1, 0), 4.5);
      g.fill(col);
    } else if (v.mode === 'cable') {
      g.beginPath();
      g.poly([...xf(-11, -8), ...xf(11, -8), ...xf(11, 8), ...xf(-11, 8)], true);
      g.fill(v.brokenDown ? 0x3b151a : this.palette.stationPlate);
      g.stroke({ width: 3, color: v.brokenDown ? 0xef4444 : col });
      g.beginPath();
      g.circle(v.pos.x, v.pos.y, 4.2);
      g.fill(col);
    } else if (v.mode === 'elevated') {
      if (v.variantId === 'jr-l0-maglev') {
        // Superconducting Maglev bullet with levitation glow
        if (!v.brokenDown) {
          g.beginPath();
          g.poly([...xf(-30, -10), ...xf(32, -10), ...xf(38, 0), ...xf(32, 10), ...xf(-30, 10)], true);
          g.fill({ color: col, alpha: 0.24 });
          g.beginPath();
          g.poly([...xf(28, 0), ...xf(64, -14), ...xf(64, 14)], true);
          g.fill({ color: 0xf5d0fe, alpha: 0.22 });
        }
        g.beginPath();
        g.poly([...xf(-26, -7.5), ...xf(18, -7.5), ...xf(33, 0), ...xf(18, 7.5), ...xf(-26, 7.5)], true);
        g.fill(v.brokenDown ? 0x3b151a : 0xfaf5ff);
        g.stroke({ width: 3, color: v.brokenDown ? 0xef4444 : col });
        g.beginPath();
        g.moveTo(...xf(-22, 0)).lineTo(...xf(23, 0));
        g.stroke({ width: 3.6, color: col });
        g.beginPath();
        g.poly([...xf(12, -4.5), ...xf(24, -2.5), ...xf(24, 2.5), ...xf(12, 4.5)], true);
        g.fill(0x0f172a);
      } else if (v.variantId === 'shinkansen-n700s') {
        // Aerodynamic white Shinkansen bullet
        if (!v.brokenDown) {
          g.beginPath();
          g.poly([...xf(26, 0), ...xf(56, -13), ...xf(56, 13)], true);
          g.fill({ color: 0xe0f2fe, alpha: 0.24 });
        }
        g.beginPath();
        g.poly([...xf(-24, -7.5), ...xf(14, -7.5), ...xf(28, 0), ...xf(14, 7.5), ...xf(-24, 7.5)], true);
        g.fill(v.brokenDown ? 0x3b151a : 0xf8fafc);
        g.stroke({ width: 2.8, color: v.brokenDown ? 0xef4444 : col });
        g.beginPath();
        g.moveTo(...xf(-20, 0)).lineTo(...xf(18, 0));
        g.stroke({ width: 3.2, color: col });
      } else {
        // Stadler FLIRT / KISS 3-car elevated regional EMU consist
        for (const off of [-20, 0, 20]) {
          g.beginPath();
          g.poly([...xf(off - 9, -7.8), ...xf(off + 9, -7.8), ...xf(off + 9, 7.8), ...xf(off - 9, 7.8)], true);
          g.fill(v.brokenDown ? 0x3b151a : this.palette.vehicleBody);
          g.stroke({ width: 2.6, color: v.brokenDown ? 0xef4444 : col });
        }
        g.beginPath();
        g.poly([...xf(12, -3.5), ...xf(26, -3.5), ...xf(26, 3.5), ...xf(12, 3.5)], true);
        g.fill(col);
      }
    } else if (v.mode === 'metro') {
      for (const off of [-15, 0, 15]) {
        g.beginPath();
        g.poly([...xf(off - 6.5, -7), ...xf(off + 6.5, -7), ...xf(off + 6.5, 7), ...xf(off - 6.5, 7)], true);
        g.fill(v.brokenDown ? 0x3b151a : this.palette.vehicleBody);
        g.stroke({ width: 2.4, color: v.brokenDown ? 0xef4444 : col });
      }
    } else if (v.mode === 'tram') {
      if (!v.brokenDown) {
        g.beginPath();
        g.poly([...xf(20, 0), ...xf(44, -11), ...xf(44, 11)], true);
        g.fill({ color: 0xfff4d6, alpha: 0.2 });
      }
      for (const off of [-11, 11]) {
        g.beginPath();
        g.poly([...xf(off - 9, -7), ...xf(off + 9, -7), ...xf(off + 9, 7), ...xf(off - 9, 7)], true);
        g.fill(v.brokenDown ? 0x3b151a : this.palette.vehicleBody);
        g.stroke({ width: 2.6, color: v.brokenDown ? 0xef4444 : col });
      }
      g.beginPath();
      g.poly([...xf(-3, -4), ...xf(3, -4), ...xf(3, 4), ...xf(-3, 4)], true);
      g.fill(0x3a5478);
    } else {
      if (!v.brokenDown) {
        g.beginPath();
        g.poly([...xf(15, 0), ...xf(38, -10), ...xf(38, 10)], true);
        g.fill({ color: 0xfff4d6, alpha: 0.18 });
      }
      const isBiArtic = v.variantId === 'hess-lightram-25';
      const isArtic = v.variantId === 'mercedes-citaro-g' || isBiArtic;
      const halfL = isBiArtic ? 19 : isArtic ? 16 : 12.5;
      g.beginPath();
      g.poly([...xf(-halfL, -7.5), ...xf(halfL, -7.5), ...xf(halfL, 7.5), ...xf(-halfL, 7.5)], true);
      g.fill(v.brokenDown ? 0x3b151a : this.palette.vehicleBody);
      g.stroke({ width: 2.8, color: v.brokenDown ? 0xef4444 : col });
      if (isArtic) {
        g.beginPath();
        g.moveTo(...xf(0, -6.5)).lineTo(...xf(0, 6.5));
        g.stroke({ width: 2.2, color: 0x334155 });
      }

      const fillLen = Math.max(4, (halfL * 2 - 6) * loadPct);
      g.beginPath();
      g.poly([...xf(-halfL + 3, -3.4), ...xf(-halfL + 3 + fillLen, -3.4), ...xf(-halfL + 3 + fillLen, 3.4), ...xf(-halfL + 3, 3.4)], true);
      g.fill(v.brokenDown ? 0xef4444 : col);
    }

    if (v.brokenDown) {
      const flash = Math.sin(this.animTime * 11) > 0;
      g.beginPath();
      g.circle(v.pos.x, v.pos.y, flash ? 22 : 14);
      g.fill({ color: 0xef4444, alpha: flash ? 0.36 : 0.15 });
      g.stroke({ width: 2.8, color: 0xfb7185, alpha: 0.95 });
    }
  }

  private renderDrones(city: CityState): void {
    const g = this.dronesLayer;
    g.clear();
    const pulse = 0.5 + Math.sin(this.animTime * 9) * 0.5;

    for (const d of city.drones) {
      const isGold = d.kind === 'golden';
      const color = isGold ? 0xfbbf24 : 0x38bdf8;

      g.beginPath();
      g.ellipse(d.pos.x + 18, d.pos.y + 26, 18, 9);
      g.fill({ color: 0x02060c, alpha: this.theme === 'dark' ? 0.52 : 0.28 });

      g.beginPath();
      g.circle(d.pos.x, d.pos.y, 28 + pulse * 11);
      g.fill({ color, alpha: isGold ? 0.24 : 0.16 });
      g.stroke({ width: 2.5, color, alpha: 0.9 });

      g.beginPath();
      g.moveTo(d.pos.x - 16, d.pos.y - 16).lineTo(d.pos.x + 16, d.pos.y + 16);
      g.moveTo(d.pos.x - 16, d.pos.y + 16).lineTo(d.pos.x + 16, d.pos.y - 16);
      g.stroke({ width: 3.5, color: this.theme === 'dark' ? 0xe6eef7 : 0x1e293b });
      for (const [ox, oy] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) {
        g.beginPath();
        g.circle(d.pos.x + ox, d.pos.y + oy, 5.5);
        g.fill(color);
      }
      g.beginPath();
      g.circle(d.pos.x, d.pos.y, 7);
      g.fill(this.palette.stationPlate);
      g.stroke({ width: 2.8, color });
    }
  }

  private renderEffects(dt: number): void {
    const g = this.effectsLayer;
    g.clear();
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 240;
      rp.alpha = Math.max(0, 0.7 * (1 - rp.r / rp.maxR));
      if (rp.r >= rp.maxR) {
        this.ripples.splice(i, 1);
        continue;
      }
      g.beginPath();
      g.circle(rp.x, rp.y, rp.r);
      g.stroke({ width: 4, color: rp.color, alpha: rp.alpha });
    }

    for (let i = this.commuterParticles.length - 1; i >= 0; i--) {
      const cp = this.commuterParticles[i];
      cp.life += dt;
      if (cp.life >= cp.maxLife) {
        this.commuterParticles.splice(i, 1);
        continue;
      }
      const t = cp.life / cp.maxLife;
      const x = cp.start.x + (cp.end.x - cp.start.x) * t;
      const y = cp.start.y + (cp.end.y - cp.start.y) * t;
      g.beginPath();
      g.circle(x, y, 4.2 * (1 - t * 0.4));
      g.fill({ color: cp.color, alpha: 0.9 * (1 - t) });
    }
  }

  private renderPopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life += dt;
      p.text.y += p.vy * dt;
      p.text.alpha = Math.max(0, 1 - p.life / p.maxLife);
      if (p.life >= p.maxLife) {
        p.text.destroy();
        this.popups.splice(i, 1);
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    if (this.mounted) {
      this.app.destroy(true, { children: true });
    }
  }
}
