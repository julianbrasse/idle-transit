import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { MIN_STATION_SPACING, getVariantById } from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import { getLineEffectiveCapacity, getModeDepotCapacity } from '../sim/engine';
import {
  buildCorridorPath,
  canPlaceDepotAt,
  closestPointOnSegment,
  dist,
  findDistrictAt,
  isDistrictUnlockable,
  isPointInRiver,
  pointInPolygon,
  snapDepotBesideRoad,
} from '../sim/placement';
import { AmbientAgentSystem, PERSON_DOT_RADIUS, type BuildingLot } from './ambientAgents';
import { drawDepotAsset, drawGatewayAsset, drawLandmarkAsset, drawVehicleAsset } from './mapAssets';
import type {
  CityDef,
  CityId,
  CityState,
  GameState,
  NetworkDraft,
  NetworkDraftEvaluation,
  StationState,
  ThemeMode,
  TransitLineState,
  TransitMode,
  Vec2,
  VehicleState,
} from '../sim/types';

function isPointInLake(def: CityDef, pt: Vec2): boolean {
  return Boolean(def.lakes?.some((lake) => lake.length >= 3 && pointInPolygon(pt, lake)));
}

function isSolidLandForScatter(def: CityDef, pt: Vec2): boolean {
  if (isPointInLake(def, pt)) return false;
  if (isPointInRiver(def, pt, 18)) return false;
  // Margin check so building roofs never overhang lake water
  if (def.lakes && def.lakes.length > 0) {
    const m = 18;
    if (
      isPointInLake(def, { x: pt.x + m, y: pt.y }) ||
      isPointInLake(def, { x: pt.x - m, y: pt.y }) ||
      isPointInLake(def, { x: pt.x, y: pt.y + m }) ||
      isPointInLake(def, { x: pt.x, y: pt.y - m })
    ) {
      return false;
    }
  }
  if (def.terrainMode === 'landlocked') {
    return pt.x >= 0 && pt.x <= def.worldWidth && pt.y >= 0 && pt.y <= def.worldHeight;
  }
  return def.landPolygons.some((poly) => pointInPolygon(pt, poly));
}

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

const SOLARA_DARK: Palette = {
  ...AURELIA_DARK,
  ocean: 0x05141d,
  oceanHex: '#05141D',
  oceanShallow: 0x092434,
  oceanRim: 0x164a63,
  land: 0x1c2128,
  shoreStroke: 0x3b6e84,
  parkFill: 0x133329,
  parkStroke: 0x245e4c,
  treeA: 0x1b4b3b,
  treeB: 0x2a6d56,
  coreGlow: 0x38bdf8,
  roofHigh: 0x333c48,
  roofMid: 0x28303b,
  roofLow: 0x212832,
  roofStroke: 0x455264,
  roadLocal: 0x2b333f,
  roadAve: 0x384353,
  roadArt: 0x465468,
  roadDash: 0x7a8ca3,
};

const SOLARA_LIGHT: Palette = {
  ...AURELIA_LIGHT,
  ocean: 0x99d0e2,
  oceanHex: '#99D0E2',
  oceanShallow: 0xbae2ef,
  oceanRim: 0x5ca4be,
  land: 0xf4efe6,
  shoreStroke: 0x77b0c4,
  parkFill: 0xcfe4c3,
  parkStroke: 0x8bb47c,
  roofHigh: 0xd9cbb8,
  roofMid: 0xe3d8c9,
  roofLow: 0xebe3d7,
  roofStroke: 0xbcae98,
  roadLocal: 0xdcd3c5,
  roadAve: 0xd1c7b8,
  roadArt: 0xc5b9a8,
  roadDash: 0x8b7e6d,
};

const VALENBROOK_DARK: Palette = {
  ...MONTCLAIR_DARK,
  ocean: 0x0b2a3c,
  oceanHex: '#0B2A3C',
  oceanShallow: 0x123e57,
  oceanRim: 0x1c5978,
  land: 0x1b2628,
  landShadow: 0x0c1415,
  shoreStroke: 0x3b6c7a,
  parkFill: 0x1a382c,
  parkStroke: 0x2c6349,
  roofHigh: 0x2d3f42,
  roofMid: 0x243336,
  roofLow: 0x1f2d30,
  roofStroke: 0x3a5256,
  roadLocal: 0x253236,
  roadAve: 0x2c3c40,
  roadArt: 0x34464b,
  roadDash: 0x628188,
};

const VALENBROOK_LIGHT: Palette = {
  ...MONTCLAIR_LIGHT,
  ocean: 0x8cc2d9,
  oceanHex: '#8CC2D9',
  oceanShallow: 0xb1d8e8,
  oceanRim: 0x5296b5,
  land: 0xeef3eb,
  shoreStroke: 0x6b9bae,
  parkFill: 0xc2dfbe,
  parkStroke: 0x76a874,
  roofHigh: 0xc9d4ce,
  roofMid: 0xd5dfda,
  roofLow: 0xe1e8e4,
  roofStroke: 0xa1b2a9,
  roadLocal: 0xd8dfd8,
  roadAve: 0xcdd5cd,
  roadArt: 0xc1cbc1,
  roadDash: 0x7b8d7e,
};

const DARK_PALETTES: Record<string, Palette> = {
  'vespera-bay': VESPERA_DARK,
  'aurelia-crossing': AURELIA_DARK,
  'montclair-basin': MONTCLAIR_DARK,
  'solara-peninsula': SOLARA_DARK,
  'valenbrook-valley': VALENBROOK_DARK,
};

const LIGHT_PALETTES: Record<string, Palette> = {
  'vespera-bay': VESPERA_LIGHT,
  'aurelia-crossing': AURELIA_LIGHT,
  'montclair-basin': MONTCLAIR_LIGHT,
  'solara-peninsula': SOLARA_LIGHT,
  'valenbrook-valley': VALENBROOK_LIGHT,
};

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
  onDistrictTap?: (districtId: string) => void;
  onDepotTap?: (depotId: string) => void;
  onDepotPlaceTap?: (worldPos: Vec2) => void;
  onDraftTapMap?: (worldPos: Vec2) => void;
  onDraftTapStation?: (stationId: string) => void;
  onDraftMoveStation?: (stationRef: string, worldPos: Vec2) => void;
  onDraftWaypointDrag?: (legIndex: number, worldPos: Vec2) => void;
  onDraftConnectStations?: (fromRef: string, toRef: string) => void;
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
  private placementLayer: Graphics;
  private effectsLayer: Graphics;
  private depotsLayer: Graphics;
  private stationsLayer: Container;
  private vehiclesLayer: Graphics;
  private dronesLayer: Graphics;
  private timeTintLayer: Graphics;
  private popupLayer: Container;
  private stationBadges = new Map<string, { count: Text; label: Text; orphanTag?: Text; gatewayTag?: Text }>();
  private districtLabels: Array<{ text: Text; pos: Vec2; id: string }> = [];
  private districtLockBadges = new Map<string, Text>();
  private lastVehicleBoardTick = new Map<string, number>();
  private frameStationById = new Map<string, StationState>();
  private frameLineById = new Map<string, TransitLineState>();
  private ambientSystem = new AmbientAgentSystem();

  private callbacks: WorldStageCallbacks;
  private mounted = false;
  private destroyed = false;
  private theme: ThemeMode = 'dark';
  private builtCityId: CityId | null = null;
  private builtTheme: ThemeMode | null = null;
  private gatewayTrafficLayer = new Graphics();
  private waterGlints: Array<{ x: number; y: number; len: number; phase: number; speed: number }> = [];
  private ripples: RippleEffect[] = [];
  private popups: FloatingPopup[] = [];
  private commuterParticles: CommuterParticle[] = [];
  private lastRippleTime = 0;

  private camX = 1600;
  private camY = 1200;
  private zoom = 0.34;
  private targetZoom = 0.34;
  private targetCamX = 1600;
  private targetCamY = 1200;
  private viewWidth = 390;
  private viewHeight = 480;

  private heatmapEnabled = false;
  private depotPlaceMode = false;
  private depotBuildMode: TransitMode = 'bus';
  private depotHoverPos: Vec2 | null = null;
  private selectedDepotId: string | null = null;
  private networkDraft: NetworkDraft | null = null;
  private networkDraftEval: NetworkDraftEvaluation | null = null;
  private draftBendHandles: Array<{ legIndex: number; pos: Vec2 }> = [];
  private draggingStationRef: string | null = null;
  private draggingDraftHandle: number | null = null;
  private draftConnectSourceRef: string | null = null;
  private draftConnectCursor: Vec2 | null = null;
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; camX: number; camY: number } | null = null;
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
    this.placementLayer = new Graphics();
    this.effectsLayer = new Graphics();
    this.depotsLayer = new Graphics();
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
      this.effectsLayer,
      this.placementLayer,
      this.depotsLayer,
      this.stationsLayer,
      this.vehiclesLayer,
      this.gatewayTrafficLayer,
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

  public setDepotPlaceMode(active: boolean, mode?: TransitMode): void {
    this.depotPlaceMode = active;
    if (mode) this.depotBuildMode = mode;
    if (!active) this.depotHoverPos = null;
  }

  public setSelectedDepotId(depotId: string | null): void {
    this.selectedDepotId = depotId;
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
    if (this.builtCityId) {
      const minZ = this.getMinZoom();
      if (this.targetZoom < minZ) this.targetZoom = minZ;
      if (this.zoom < minZ) this.zoom = minZ;
      const cl = this.clampCamera(this.targetCamX, this.targetCamY, this.targetZoom);
      this.targetCamX = cl.x;
      this.targetCamY = cl.y;
      const clNow = this.clampCamera(this.camX, this.camY, this.zoom);
      this.camX = clNow.x;
      this.camY = clNow.y;
      this.applyCameraTransform();
    }
  }

  public recenter(): void {
    if (this.builtCityId) this.fitCamera(this.builtCityId, false);
  }

  public adjustZoom(deltaFactor: number): void {
    const minZ = this.getMinZoom();
    this.targetZoom = Math.max(minZ, Math.min(1.9, this.targetZoom * deltaFactor));
    const cl = this.clampCamera(this.targetCamX, this.targetCamY, this.targetZoom);
    this.targetCamX = cl.x;
    this.targetCamY = cl.y;
  }

  public setNetworkDraft(
    draft: NetworkDraft | null,
    evalRes: NetworkDraftEvaluation | null
  ): void {
    const changed = Boolean(this.networkDraft) !== Boolean(draft);
    this.networkDraft = draft;
    this.networkDraftEval = evalRes;
    if (changed && this.builtCityId && draft) {
      this.targetZoom = Math.max(0.26, Math.min(this.targetZoom, 0.5));
    }
  }

  public setHeatmapEnabled(active: boolean): void {
    this.heatmapEnabled = active;
  }

  public spawnPopup(worldPos: Vec2, label: string, colorHex: string): void {
    if (!this.mounted || this.destroyed) return;
    const text = new Text({
      text: label,
      resolution: 3,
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

  private getMinZoom(): number {
    if (!this.builtCityId) return 0.18;
    const def = getCityDef(this.builtCityId);
    const fitWhole = Math.min(
      this.viewWidth / Math.max(1, def.worldWidth),
      this.viewHeight / Math.max(1, def.worldHeight)
    );
    return Math.max(0.16, Math.min(0.32, fitWhole * 0.85));
  }

  private clampCamera(x: number, y: number, z: number = this.zoom): Vec2 {
    if (!this.builtCityId) return { x, y };
    const def = getCityDef(this.builtCityId);
    const margin = 120;
    const halfViewW = this.viewWidth / Math.max(0.1, 2 * z);
    const halfViewH = this.viewHeight / Math.max(0.1, 2 * z);
    const worldSpanX = def.worldWidth + margin * 2;
    const worldSpanY = def.worldHeight + margin * 2;

    const cx =
      halfViewW * 2 >= worldSpanX
        ? def.worldWidth * 0.5
        : Math.max(-margin + halfViewW, Math.min(def.worldWidth + margin - halfViewW, x));
    const cy =
      halfViewH * 2 >= worldSpanY
        ? def.worldHeight * 0.5
        : Math.max(-margin + halfViewH, Math.min(def.worldHeight + margin - halfViewH, y));
    return { x: cx, y: cy };
  }

  private fitCamera(cityId: CityId, instant: boolean): void {
    const def = getCityDef(cityId);
    const isNarrow = this.viewWidth < 520;
    const scaleX = this.viewWidth / (def.worldWidth * (isNarrow ? 0.68 : 0.84));
    const scaleY = this.viewHeight / (def.worldHeight * (isNarrow ? 0.78 : 0.88));
    const minZ = this.getMinZoom();
    const fit = Math.max(minZ, Math.min(0.74, Math.min(scaleX, scaleY)));
    this.targetZoom = fit;
    const cl = this.clampCamera(def.worldWidth * 0.5, def.worldHeight * 0.5, fit);
    this.targetCamX = cl.x;
    this.targetCamY = cl.y;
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

        // Always allow tapping drones even while editing/placing
        if (this.latestState) {
          const droneCity = this.latestState.cities[this.latestState.activeCityId];
          const droneHitR = Math.max(52, 34 / this.zoom);
          for (const drone of droneCity.drones) {
            if (dist(worldPt, drone.pos) < droneHitR) {
              return;
            }
          }
        }

        // Unified Plan & Build Editor interactions:
        // - Drag bend handle to reshape leg
        // - Shift+drag OR drag from hub/gateway to connect stop→stop!
        // - Drag movable stop to relocate stop
        if (this.networkDraft && this.latestState) {
          const hitRadius = Math.max(44, 28 / this.zoom);
          for (const h of this.draftBendHandles) {
            if (dist(worldPt, h.pos) < hitRadius) {
              this.draggingDraftHandle = h.legIndex;
              return;
            }
          }
          const curCity = this.latestState.cities[this.latestState.activeCityId];
          const stHitR = Math.max(42, 26 / this.zoom);
          for (const ns of this.networkDraft.newStations) {
            if (dist(worldPt, ns.pos) < stHitR) {
              if (e.shiftKey) {
                this.draftConnectSourceRef = ns.tempId;
                this.draftConnectCursor = worldPt;
              } else {
                this.draggingStationRef = ns.tempId;
              }
              return;
            }
          }
          for (const st of curCity.stations) {
            const moved = this.networkDraft.movedStations.find((m) => m.stationId === st.id);
            const effPos = moved ? moved.pos : st.pos;
            if (dist(worldPt, effPos) < stHitR) {
              if (st.isHub || st.isInternationalGateway || e.shiftKey) {
                this.draftConnectSourceRef = st.id;
                this.draftConnectCursor = worldPt;
              } else {
                this.draggingStationRef = st.id;
              }
              return;
            }
          }
        }
      } else if (this.activePointers.size === 2) {
        this.draggingStationRef = null;
        this.draggingDraftHandle = null;
        this.draftConnectSourceRef = null;
        this.draftConnectCursor = null;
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
          this.targetZoom = Math.max(this.getMinZoom(), Math.min(1.9, this.targetZoom * (d / this.lastPinchDist)));
          const cl = this.clampCamera(this.targetCamX, this.targetCamY, this.targetZoom);
          this.targetCamX = cl.x;
          this.targetCamY = cl.y;
        }
        this.lastPinchDist = d;
        this.movedBeyondTap = true;
        return;
      }

      if (this.depotPlaceMode) {
        this.depotHoverPos = this.screenToWorld(pt.x, pt.y);
      }
      if (this.dragStart) {
        const dx = pt.x - this.dragStart.x;
        const dy = pt.y - this.dragStart.y;
        if (Math.hypot(dx, dy) > 7) this.movedBeyondTap = true;
        const wp = this.screenToWorld(pt.x, pt.y);

        if (this.draggingDraftHandle !== null && this.networkDraft) {
          this.callbacks.onDraftWaypointDrag?.(this.draggingDraftHandle, wp);
        } else if (this.draftConnectSourceRef && this.networkDraft) {
          this.draftConnectCursor = wp;
        } else if (this.draggingStationRef && this.networkDraft && this.movedBeyondTap) {
          this.callbacks.onDraftMoveStation?.(this.draggingStationRef, wp);
        } else if (this.movedBeyondTap) {
          const clamped = this.clampCamera(
            this.dragStart.camX - dx / this.zoom,
            this.dragStart.camY - dy / this.zoom,
            this.targetZoom
          );
          this.targetCamX = clamped.x;
          this.targetCamY = clamped.y;
        }
      }
    });

    const onPointerUp = (e: PointerEvent) => {
      const pt = getLocalPos(e);
      const worldPt = this.screenToWorld(pt.x, pt.y);
      if (this.draftConnectSourceRef && this.networkDraft && this.movedBeyondTap && this.latestState) {
        const curCity = this.latestState.cities[this.latestState.activeCityId];
        const snapR = Math.max(56, 36 / this.zoom);
        let targetRef: string | null = null;
        for (const ns of this.networkDraft.newStations) {
          if (ns.tempId !== this.draftConnectSourceRef && dist(worldPt, ns.pos) < snapR) {
            targetRef = ns.tempId;
            break;
          }
        }
        if (!targetRef) {
          for (const s of curCity.stations) {
            if (s.id === this.draftConnectSourceRef) continue;
            const mv = this.networkDraft.movedStations.find((m) => m.stationId === s.id);
            const effPos = mv ? mv.pos : s.pos;
            if (dist(worldPt, effPos) < snapR) {
              targetRef = s.id;
              break;
            }
          }
        }
        if (targetRef) {
          this.callbacks.onDraftConnectStations?.(this.draftConnectSourceRef, targetRef);
        }
      } else if (
        this.activePointers.size === 1 &&
        !this.movedBeyondTap &&
        this.draggingDraftHandle === null
      ) {
        this.handleWorldTap(worldPt);
      }
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 0) {
        this.dragStart = null;
        this.draggingStationRef = null;
        this.draggingDraftHandle = null;
        this.draftConnectSourceRef = null;
        this.draftConnectCursor = null;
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
          this.getMinZoom(),
          Math.min(1.9, this.targetZoom * (e.deltaY < 0 ? 1.12 : 0.89))
        );
        const cl = this.clampCamera(this.targetCamX, this.targetCamY, this.targetZoom);
        this.targetCamX = cl.x;
        this.targetCamY = cl.y;
      },
      { passive: false }
    );
  }

  private handleWorldTap(worldPos: Vec2): void {
    const state = this.latestState;
    if (!state) return;

    const city = state.cities[state.activeCityId];

    // Always allow collecting drones even while editing/placing
    for (const drone of city.drones) {
      if (dist(worldPos, drone.pos) < Math.max(52, 34 / this.zoom)) {
        this.callbacks.onDroneTap(drone.id);
        return;
      }
    }

    if (this.networkDraft) {
      for (const ns of this.networkDraft.newStations) {
        if (dist(worldPos, ns.pos) < 44) {
          this.callbacks.onDraftTapStation?.(ns.tempId);
          return;
        }
      }
      for (const st of city.stations) {
        const moved = this.networkDraft.movedStations.find((m) => m.stationId === st.id);
        const effPos = moved ? moved.pos : st.pos;
        const hitR = st.isHub || st.isInternationalGateway ? 54 : 44;
        if (dist(worldPos, effPos) < hitR) {
          this.callbacks.onDraftTapStation?.(st.id);
          return;
        }
      }
      this.callbacks.onDraftTapMap?.(worldPos);
      return;
    }

    if (this.depotPlaceMode) {
      this.callbacks.onDepotPlaceTap?.(worldPos);
      return;
    }

    for (const v of city.vehicles) {
      if (v.brokenDown && dist(worldPos, v.pos) < 40) {
        this.callbacks.onVehicleTap(v.id);
        return;
      }
    }

    for (const dp of city.depots ?? []) {
      if (dist(worldPos, dp.pos) < 42) {
        this.callbacks.onDepotTap?.(dp.id);
        return;
      }
    }

    for (const st of city.stations) {
      const hitR = st.isHub ? 52 : 42;
      if (dist(worldPos, st.pos) < hitR) {
        this.callbacks.onStationTap(st.id);
        return;
      }
    }

    if (this.callbacks.onDistrictTap) {
      const def = getCityDef(city.cityId);
      const unlocked = new Set(city.unlockedDistrictIds ?? []);
      for (const d of def.districts) {
        if (unlocked.has(d.id)) continue;
        if (dist(worldPos, d.labelPos) < Math.max(92, 62 / this.zoom)) {
          this.callbacks.onDistrictTap(d.id);
          return;
        }
        if (d.polygon.length >= 3 && pointInPolygon(worldPos, d.polygon)) {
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
    this.waterGlints = [];
    this.ripples = [];

    const def = getCityDef(cityId);
    const rand = seededRand(def.seed);
    this.boundsMask.clear();
    if (def.terrainMode === 'landlocked') {
      this.boundsMask.beginPath();
      this.boundsMask.rect(0, 0, def.worldWidth, def.worldHeight);
      this.boundsMask.fill(0xffffff);
    } else {
      for (const lp of def.landPolygons) {
        if (lp.length < 3) continue;
        this.boundsMask.beginPath();
        this.boundsMask.moveTo(lp[0].x, lp[0].y);
        for (let i = 1; i < lp.length; i++) this.boundsMask.lineTo(lp[i].x, lp[i].y);
        this.boundsMask.closePath();
        this.boundsMask.fill(0xffffff);
      }
    }
    let g = new Graphics();

    const isLandlocked = def.terrainMode === 'landlocked';
    if (isLandlocked) {
      // Infinite valley apron (±3200px beyond play canvas so zoomed-out edges never clip)
      g.beginPath();
      g.rect(-3200, -3200, def.worldWidth + 6400, def.worldHeight + 6400);
      g.fill(pal.land);
    } else {
      // 1. Endless ocean plate (±3200px beyond play canvas)
      g.beginPath();
      g.rect(-3200, -3200, def.worldWidth + 6400, def.worldHeight + 6400);
      g.fill(pal.ocean);

      // 2. Soft borderless concentric bathymetric shelf glows around land polygons
      for (const poly of def.landPolygons) {
        const flat = poly.flatMap((p) => [p.x, p.y]);
        g.beginPath();
        g.poly(flat, true);
        g.stroke({ width: 120, color: pal.oceanShallow, alpha: this.theme === 'dark' ? 0.34 : 0.42, join: 'round' });
        g.beginPath();
        g.poly(flat, true);
        g.stroke({ width: 58, color: pal.oceanRim, alpha: this.theme === 'dark' ? 0.24 : 0.28, join: 'round' });
      }
      for (const poly of def.waterShallowPolygons) {
        g.beginPath();
        g.poly(poly.flatMap((p) => [p.x, p.y]), true);
        g.fill({ color: pal.oceanShallow, alpha: this.theme === 'dark' ? 0.42 : 0.38 });
      }

      // 4. Piers / docks (true cos/sin rotation around pier origin)
      if (def.pierRects) {
        for (const pier of def.pierRects) {
          const c = Math.cos(pier.angle);
          const s = Math.sin(pier.angle);
          const hw = pier.w * 0.5;
          const hh = pier.h * 0.5;
          const cx = pier.x + hw;
          const cy = pier.y + hh;
          const rot = (lx: number, ly: number): [number, number] => [cx + lx * c - ly * s, cy + lx * s + ly * c];
          g.beginPath();
          g.poly([...rot(-hw, -hh), ...rot(hw, -hh), ...rot(hw, hh), ...rot(-hw, hh)], true);
          g.fill(pal.pierFill);
          g.stroke({ width: 1.6, color: pal.pierStroke, alpha: 0.8 });
        }
      }

      // 5. Organic landmasses
      for (const poly of def.landPolygons) {
        g.beginPath();
        g.poly(poly.flatMap((p) => [p.x + 10, p.y + 12]), true);
        g.fill({ color: pal.landShadow, alpha: this.theme === 'dark' ? 0.55 : 0.24 });
      }
      for (const poly of def.landPolygons) {
        g.beginPath();
        g.poly(poly.flatMap((p) => [p.x, p.y]), true);
        g.fill(pal.land);
        g.stroke({ width: 3.6, color: pal.shoreStroke, alpha: 0.92 });
      }
    }

    // 6. Unified Lakes + Winding Rivers (3-pass merge: zero seam at river mouths!)
    const lakesToDraw = isLandlocked ? (def.lakes ?? []).filter((l) => l.length >= 3) : [];
    const extendedRivers: Array<{ width: number; pts: Vec2[] }> = [];
    if (def.rivers && def.rivers.length > 0) {
      for (const rv of def.rivers) {
        if (rv.points.length < 2) continue;
        const pts = rv.points.map((p) => ({ ...p }));
        if (rv.extendsPastEdges) {
          const p0 = pts[0];
          const p1 = pts[1];
          const d0 = Math.max(1, Math.hypot(p0.x - p1.x, p0.y - p1.y));
          if (p0.x <= 80 || p0.x >= def.worldWidth - 80 || p0.y <= 80 || p0.y >= def.worldHeight - 80) {
            pts.unshift({
              x: p0.x + ((p0.x - p1.x) / d0) * 3000,
              y: p0.y + ((p0.y - p1.y) / d0) * 3000,
            });
          }
          const pn = pts[pts.length - 1];
          const pm = pts[pts.length - 2];
          const dn = Math.max(1, Math.hypot(pn.x - pm.x, pn.y - pm.y));
          if (pn.x <= 80 || pn.x >= def.worldWidth - 80 || pn.y <= 80 || pn.y >= def.worldHeight - 80) {
            pts.push({
              x: pn.x + ((pn.x - pm.x) / dn) * 3000,
              y: pn.y + ((pn.y - pm.y) / dn) * 3000,
            });
          }
        }
        extendedRivers.push({ width: rv.width, pts });
      }
    }

    if (lakesToDraw.length > 0 || extendedRivers.length > 0) {
      // Pass 1: Shallow shelf halos for all lakes and rivers
      for (const lake of lakesToDraw) {
        g.beginPath();
        g.poly(lake.flatMap((p) => [p.x, p.y]), true);
        g.stroke({ width: 52, color: pal.oceanShallow, alpha: this.theme === 'dark' ? 0.34 : 0.42, join: 'round' });
      }
      for (const rv of extendedRivers) {
        g.beginPath();
        g.moveTo(rv.pts[0].x, rv.pts[0].y);
        for (let i = 1; i < rv.pts.length; i++) g.lineTo(rv.pts[i].x, rv.pts[i].y);
        g.stroke({ width: rv.width + 26, color: pal.oceanShallow, alpha: this.theme === 'dark' ? 0.36 : 0.44, cap: 'round', join: 'round' });
      }

      // Pass 2: Shoreline rims (strictly underneath water fills so mouths fuse invisibly)
      for (const lake of lakesToDraw) {
        g.beginPath();
        g.poly(lake.flatMap((p) => [p.x, p.y]), true);
        g.stroke({ width: 6.8, color: pal.shoreStroke, alpha: 0.92, join: 'round' });
      }
      for (const rv of extendedRivers) {
        g.beginPath();
        g.moveTo(rv.pts[0].x, rv.pts[0].y);
        for (let i = 1; i < rv.pts.length; i++) g.lineTo(rv.pts[i].x, rv.pts[i].y);
        g.stroke({ width: rv.width + 6.4, color: pal.shoreStroke, alpha: 0.92, cap: 'round', join: 'round' });
      }

      // Pass 3: Seamless deep water fills (rivers + lakes share exact pal.ocean fill)
      for (const rv of extendedRivers) {
        g.beginPath();
        g.moveTo(rv.pts[0].x, rv.pts[0].y);
        for (let i = 1; i < rv.pts.length; i++) g.lineTo(rv.pts[i].x, rv.pts[i].y);
        g.stroke({ width: rv.width, color: pal.ocean, alpha: 1, cap: 'round', join: 'round' });
      }
      for (const rv of extendedRivers) {
        g.beginPath();
        g.moveTo(rv.pts[0].x, rv.pts[0].y);
        for (let i = 1; i < rv.pts.length; i++) g.lineTo(rv.pts[i].x, rv.pts[i].y);
        g.stroke({ width: Math.max(4, rv.width * 0.2), color: pal.oceanRim, alpha: this.theme === 'dark' ? 0.22 : 0.26, cap: 'round', join: 'round' });
      }
      for (const lake of lakesToDraw) {
        g.beginPath();
        g.poly(lake.flatMap((p) => [p.x, p.y]), true);
        g.fill(pal.ocean);
      }
    }

    // 6b. Lake piers on landlocked maps (drawn on top of merged water)
    if (isLandlocked && def.pierRects) {
      for (const pier of def.pierRects) {
        const c = Math.cos(pier.angle);
        const s = Math.sin(pier.angle);
        const hw = pier.w * 0.5;
        const hh = pier.h * 0.5;
        const cx = pier.x + hw;
        const cy = pier.y + hh;
        const rot = (lx: number, ly: number): [number, number] => [cx + lx * c - ly * s, cy + lx * s + ly * c];
        g.beginPath();
        g.poly([...rot(-hw, -hh), ...rot(hw, -hh), ...rot(hw, hh), ...rot(-hw, hh)], true);
        g.fill(pal.pierFill);
        g.stroke({ width: 1.6, color: pal.pierStroke, alpha: 0.8 });
      }
    }

    // 7. Permanent international edgeCorridor infrastructure (rail viaduct / highway bridge to edge)
    if (def.gateway.edgeCorridor && def.gateway.edgeCorridor.length >= 2) {
      const ec = def.gateway.edgeCorridor.map((p) => ({ ...p }));
      if (def.gateway.kind === 'euro-rail' || def.gateway.kind === 'highway-bridge') {
        const last = ec[ec.length - 1];
        const prev = ec[ec.length - 2];
        const dl = Math.max(1, Math.hypot(last.x - prev.x, last.y - prev.y));
        if (last.x <= 80 || last.x >= def.worldWidth - 80 || last.y <= 80 || last.y >= def.worldHeight - 80) {
          ec.push({
            x: last.x + ((last.x - prev.x) / dl) * 3000,
            y: last.y + ((last.y - prev.y) / dl) * 3000,
          });
        }
      }
      if (def.gateway.kind === 'euro-rail') {
        // Viaduct bed + dual steel rails extending cleanly off the map edge
        g.beginPath();
        g.moveTo(ec[0].x, ec[0].y);
        for (let i = 1; i < ec.length; i++) g.lineTo(ec[i].x, ec[i].y);
        g.stroke({ width: 22, color: pal.bridgeDeck, alpha: 0.96, cap: 'butt', join: 'round' });
        for (const offset of [-5, 5]) {
          g.beginPath();
          for (let i = 0; i < ec.length; i++) {
            const p = ec[i];
            if (i === 0) g.moveTo(p.x, p.y + offset);
            else g.lineTo(p.x, p.y + offset);
          }
          g.stroke({ width: 2.2, color: 0xfbbf24, alpha: 0.72 });
        }
        // Sleepers along track
        for (let i = 0; i < ec.length - 1; i++) {
          const a = ec[i];
          const b = ec[i + 1];
          const len = Math.max(1, dist(a, b));
          const steps = Math.max(2, Math.floor(len / 18));
          const nx = -(b.y - a.y) / len;
          const ny = (b.x - a.x) / len;
          g.beginPath();
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const px = a.x + (b.x - a.x) * t;
            const py = a.y + (b.y - a.y) * t;
            g.moveTo(px - nx * 7, py - ny * 7).lineTo(px + nx * 7, py + ny * 7);
          }
          g.stroke({ width: 1.5, color: pal.roadDash, alpha: 0.5 });
        }
      } else if (def.gateway.kind === 'highway-bridge') {
        g.beginPath();
        g.moveTo(ec[0].x, ec[0].y);
        for (let i = 1; i < ec.length; i++) g.lineTo(ec[i].x, ec[i].y);
        g.stroke({ width: 26, color: pal.bridgeDeck, alpha: 0.96, cap: 'butt', join: 'round' });
      }
    }

    this.cartoLayer.addChild(g);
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
    const builtBuildings = this.drawCityBlocks(g, def, rand, pal);

    // 9b. Custom International Gateway footprint (Airport / Cruise Port / Euro-Rail)
    this.drawGatewayFootprint(g, def, pal);

    // 9c. Custom vector Landmarks (Cathedral, Stadium, Campus, Lighthouse, Citadel, Observatory, Market Hall)
    this.drawLandmarks(g, def, pal);

    // 10. Fully connected island road hierarchy with curbs, sidewalks, junction caps & lane dividers
    const extendIfEdge = (pts: Vec2[]): Vec2[] => {
      if (pts.length < 2) return pts;
      const out = pts.map((p) => ({ ...p }));
      const nearEdge = (p: Vec2) =>
        p.x <= 140 || p.x >= def.worldWidth - 140 || p.y <= 140 || p.y >= def.worldHeight - 140;
      if (nearEdge(out[0])) {
        const a = out[0];
        const b = out[1];
        const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        out.unshift({ x: a.x + ((a.x - b.x) / d) * 3200, y: a.y + ((a.y - b.y) / d) * 3200 });
      }
      const last = out[out.length - 1];
      if (nearEdge(last)) {
        const prev = out[out.length - 2];
        const d = Math.max(1, Math.hypot(last.x - prev.x, last.y - prev.y));
        out.push({ x: last.x + ((last.x - prev.x) / d) * 3200, y: last.y + ((last.y - prev.y) / d) * 3200 });
      }
      return out;
    };
    const drawRoads = (
      tier: 'local' | 'avenue' | 'arterial' | 'highway',
      width: number,
      color: number,
      alpha: number
    ) => {
      g.beginPath();
      for (const road of def.roads) {
        if (road.tier !== tier || road.points.length < 2) continue;
        const pts = tier === 'highway' || tier === 'arterial' ? extendIfEdge(road.points) : road.points;
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
      }
      g.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    };
    const sidewalkCol = this.theme === 'dark' ? 0x0c1624 : 0xcbd5e1;
    // Outer sidewalk/curb shoulders so roads read cleanly against rotated buildings
    drawRoads('local', 12, sidewalkCol, 0.72);
    drawRoads('avenue', 18, sidewalkCol, 0.8);
    drawRoads('arterial', 24, sidewalkCol, 0.86);
    drawRoads('highway', 30, pal.landShadow, this.theme === 'dark' ? 0.66 : 0.28);

    // Asphalt surfaces (layered round caps/joins eliminate vertex overlap)
    drawRoads('local', 8.5, pal.roadLocal, 0.96);
    drawRoads('avenue', 13.5, pal.roadAve, 0.98);
    drawRoads('arterial', 18.5, pal.roadArt, 1);
    drawRoads('highway', 22.5, pal.bridgeDeck, 1);

    // Arterial & Highway dashed lane centerline (extended cleanly past map edges)
    g.beginPath();
    for (const road of def.roads) {
      if (road.tier !== 'arterial' && road.tier !== 'highway') continue;
      const pts = extendIfEdge(road.points);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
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

    // Highway outer edge markings (extended cleanly past map edges)
    g.beginPath();
    for (const road of def.roads) {
      if (road.tier !== 'highway') continue;
      const pts = extendIfEdge(road.points);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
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

    // District labels (sized for 3600x2600 maps, crisp resolution: 3, nudged clear of landmarks/Hub/Gateway)
    const avoidPts: Vec2[] = [
      def.hubPos,
      def.gateway.pos,
      ...def.landmarks.map((lm) => lm.pos),
    ];
    for (const d of def.districts) {
      let lx = d.labelPos.x;
      let ly = d.labelPos.y;
      for (const ap of avoidPts) {
        const dx = lx - ap.x;
        const dy = ly - ap.y;
        const dd = Math.hypot(dx, dy);
        if (dd < 150) {
          const push = 158 - dd;
          const nx = dd > 1 ? dx / dd : 0;
          const ny = dd > 1 ? dy / dd : 1;
          lx += nx * push;
          ly += ny * push;
        }
      }
      const pos = { x: Math.round(lx), y: Math.round(ly) };
      const label = new Text({
        text: d.name.toUpperCase(),
        resolution: 3,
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
      label.position.set(pos.x, pos.y);
      label.alpha = 0.68;
      this.cartoLayer.addChild(label);
      this.districtLabels.push({ text: label, pos, id: d.id });
    }

    // Living ambient agents (uniform 1.9px people with home/work/airport/car/indoors lifecycle + harbor boats)
    this.ambientSystem.reset(def, cityId.length * 1973 + 9001, builtBuildings);

    // Water glints across 3600x2600 (lakes only on landlocked maps)
    if (def.terrainMode === 'landlocked') {
      if (def.lakes && def.lakes.length > 0) {
        const lakeBoxes = def.lakes
          .filter((l) => l.length >= 3)
          .map((l) => ({
            minX: Math.min(...l.map((p) => p.x)),
            maxX: Math.max(...l.map((p) => p.x)),
            minY: Math.min(...l.map((p) => p.y)),
            maxY: Math.max(...l.map((p) => p.y)),
          }));
        for (let i = 0; i < 24 && lakeBoxes.length > 0; i++) {
          const box = lakeBoxes[i % lakeBoxes.length];
          let wx = box.minX + rand() * (box.maxX - box.minX);
          let wy = box.minY + rand() * (box.maxY - box.minY);
          let tries = 0;
          while (tries < 14 && !isPointInLake(def, { x: wx, y: wy })) {
            wx = box.minX + rand() * (box.maxX - box.minX);
            wy = box.minY + rand() * (box.maxY - box.minY);
            tries += 1;
          }
          if (tries < 14) {
            this.waterGlints.push({
              x: wx,
              y: wy,
              len: 18 + rand() * 28,
              phase: rand() * Math.PI * 2,
              speed: 0.6 + rand() * 0.6,
            });
          }
        }
      }
    } else {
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
  }

  private drawGatewayFootprint(g: Graphics, def: CityDef, pal: Palette): void {
    drawGatewayAsset(g, def.gateway.kind, def.gateway.pos, this.theme, pal.coreGlow);
  }

  private drawLandmarks(g: Graphics, def: CityDef, pal: Palette): void {
    for (const lm of def.landmarks) {
      drawLandmarkAsset(g, lm.kind, lm.pos, lm.radius, this.theme, pal);
    }
  }

  private drawCityBlocks(g: Graphics, def: CityDef, rand: () => number, pal: Palette): BuildingLot[] {
    const placed: Vec2[] = [];
    const buildings: BuildingLot[] = [];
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
      const shOff = 1.8 + heightBoost * 2.2;
      // Subtle grounded drop shadow quad
      g.beginPath();
      g.poly([
        cx - ux * hw - nx * hh + shOff, cy - uy * hw - ny * hh + shOff * 1.1,
        cx + ux * hw - nx * hh + shOff, cy + uy * hw - ny * hh + shOff * 1.1,
        cx + ux * hw + nx * hh + shOff, cy + uy * hw + ny * hh + shOff * 1.1,
        cx - ux * hw + nx * hh + shOff, cy - uy * hw + ny * hh + shOff * 1.1,
      ]);
      g.fill({ color: pal.landShadow, alpha: this.theme === 'dark' ? 0.3 : 0.14 });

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
            if (!isSolidLandForScatter(def, pt)) continue;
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
            buildings.push({
              pos: { x: cx, y: cy },
              curbPos: { x: bx + nx * side * 11, y: by + ny * side * 11 },
              districtKind: d?.kind ?? 'residential',
              isCarFree: d?.modeRestriction === 'car-free',
            });
          }
        }
      }
    }

    // 2. Interior block fill (slightly looser buildings/courtyards inside big dense blocks)
    const step = 62;
    for (let x = 140; x < def.worldWidth - 140; x += step) {
      for (let y = 140; y < def.worldHeight - 140; y += step) {
        const pt = { x: x + (rand() - 0.5) * 18, y: y + (rand() - 0.5) * 18 };
        if (!isSolidLandForScatter(def, pt)) continue;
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
        buildings.push({
          pos: { x: pt.x, y: pt.y },
          curbPos: { x: pt.x, y: pt.y },
          districtKind: d?.kind ?? 'residential',
          isCarFree: d?.modeRestriction === 'car-free',
        });
      }
    }
    return buildings;
  }

  public render(state: GameState, dtSec: number, frameDtSec?: number): void {
    if (!this.mounted || this.destroyed) return;
    this.latestState = state;
    this.animTime += dtSec;
    const camDt = frameDtSec ?? dtSec;

    if (state.company && state.company.theme !== this.builtTheme) {
      this.setTheme(state.company.theme);
    }

    if (this.builtCityId !== state.activeCityId) {
      const cityChanged = true;
      this.buildCity(state.activeCityId);
      if (cityChanged) {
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
    }

    const lerp = Math.min(1, camDt * 8.5);
    this.camX += (this.targetCamX - this.camX) * lerp;
    this.camY += (this.targetCamY - this.camY) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;
    this.applyCameraTransform();

    const city = state.cities[state.activeCityId];
    const cityDef = getCityDef(state.activeCityId);
    this.frameStationById.clear();
    for (const s of city.stations) this.frameStationById.set(s.id, s);
    this.frameLineById.clear();
    for (const l of city.lines) this.frameLineById.set(l.id, l);

    // Hide district labels cleanly when any station overlaps their label span (zero text collisions!)
    const baseLabelAlpha = this.networkDraft || this.depotPlaceMode ? 0.88 : Math.max(0.42, Math.min(0.76, this.zoom * 1.45));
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
        const st = this.frameStationById.get(v.atStationId);
        const ln = this.frameLineById.get(v.lineId);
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
    this.renderEffects(dtSec);
    this.renderPlacementOverlay(city);
    this.renderDepots(city, state.company);
    this.renderStations(city);
    this.renderVehicles(city);
    this.renderGatewayTraffic(cityDef);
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

      // Subtle shaded veil + crisp dashed perimeter border marking locked expansion territory
      const poly = d.polygon;
      if (poly.length >= 3) {
        const unlockable = isDistrictUnlockable(def, city, d.id).ok;
        g.beginPath();
        g.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
        g.closePath();
        g.fill({
          color: this.theme === 'dark' ? 0x050a12 : 0x334155,
          alpha: this.theme === 'dark' ? 0.28 : 0.11,
        });
        g.beginPath();
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i];
          const b = poly[(i + 1) % poly.length];
          const segLen = Math.hypot(b.x - a.x, b.y - a.y);
          const dashLen = 28;
          const gapLen = 18;
          const step = dashLen + gapLen;
          for (let s = 0; s < segLen; s += step) {
            const t0 = s / Math.max(1, segLen);
            const t1 = Math.min(1, (s + dashLen) / Math.max(1, segLen));
            g.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
            g.lineTo(a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
          }
        }
        g.stroke({
          width: unlockable ? 3.5 : 2.5,
          color: unlockable ? 0xfbbf24 : 0x64748b,
          alpha: unlockable ? 0.85 : 0.55,
        });
      }

      const costStr = d.unlockCost >= 1000 ? `$${(d.unlockCost / 1000).toFixed(d.unlockCost % 1000 === 0 ? 0 : 1)}K` : `$${d.unlockCost}`;
      const banTag =
        d.modeRestriction === 'car-free'
          ? ' · NO BUS'
          : d.modeRestriction === 'alpine-steep'
            ? ' · NO TRAM'
            : d.modeRestriction === 'no-metro'
              ? ' · NO METRO'
              : d.modeRestriction === 'no-elevated'
                ? ' · NO ELEV'
                : '';
      let badge = this.districtLockBadges.get(d.id);
      if (!badge) {
        badge = new Text({
          text: `UNLOCK ${costStr}${banTag}`,
          resolution: 3,
          style: new TextStyle({
            fontFamily: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
            fontSize: 22,
            fontWeight: '800',
            fill: '#FBBF24',
            stroke: { color: this.theme === 'dark' ? '#060D17' : '#FFFFFF', width: 5 },
          }),
        });
        badge.anchor.set(0.5);
        this.popupLayer.addChild(badge);
        this.districtLockBadges.set(d.id, badge);
      }
      badge.text = `UNLOCK ${costStr}${banTag}`;
      const nudged = this.districtLabels.find((l) => l.id === d.id)?.pos ?? d.labelPos;
      badge.position.set(nudged.x, nudged.y + 34);
      const canAfford = city.cash >= d.unlockCost;
      badge.style.fill = canAfford ? '#34D399' : '#FBBF24';
      badge.alpha = this.networkDraft ? 0.25 : canAfford ? 0.94 : 0.7;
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
    if (!this.heatmapEnabled && !this.networkDraft && !this.depotPlaceMode) return;

    const def = getCityDef(city.cityId);
    const pulse = 1 + Math.sin(this.animTime * 2.8) * 0.05;
    const vivid = this.heatmapEnabled ? 1.0 : 0.72;

    // 1. District base demand halos (stronger when uncovered!)
    for (const d of def.districts) {
      const covered = city.stations.some((s) => dist(s.pos, d.labelPos) < 245);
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
    const state = this.latestState;
    if (!state) return;
    const city = state.cities[state.activeCityId];
    this.ambientSystem.updateAndDraw(this.ambientLayer, city, dt, this.theme, this.palette);
  }

  private renderCorridors(city: CityState): void {
    const g = this.linesLayer;
    const pal = this.palette;
    g.clear();

    for (const line of city.lines) {
      const poly = line.offsetPolyline.length >= 2 ? line.offsetPolyline : line.polyline;
      if (poly.length < 2) continue;

      const isDraftTarget =
        Boolean(this.networkDraft && this.networkDraft.targetLineId === line.id);
      const activeFocusId =
        this.networkDraft && this.networkDraft.targetLineId !== 'new'
          ? this.networkDraft.targetLineId
          : null;
      const isFocused = !activeFocusId || activeFocusId === line.id;
      const alphaScale = isDraftTarget ? 0.14 : isFocused ? 1.0 : 0.28;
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

  private renderPlacementOverlay(city: CityState): void {
    const g = this.placementLayer;
    g.clear();
    this.draftBendHandles = [];

    if (this.networkDraft) {
      const draft = this.networkDraft;
      const def = getCityDef(city.cityId);
      const col = hexToNum(draft.color || '#22D3EE');
      const pulse = 1 + Math.sin(this.animTime * 5.5) * 0.08;
      const valid = this.networkDraftEval?.valid ?? true;
      const strokeAccent = valid ? col : 0xef4444;

      // Resolve effective positions for all refs
      const posByRef = new Map<string, Vec2>();
      for (const st of city.stations) {
        const moved = draft.movedStations.find((m) => m.stationId === st.id);
        posByRef.set(st.id, moved ? moved.pos : st.pos);
      }
      for (const ns of draft.newStations) {
        posByRef.set(ns.tempId, ns.pos);
      }

      // 1. Subtle spacing guide rings around existing stations
      for (const st of city.stations) {
        const p = posByRef.get(st.id) ?? st.pos;
        g.beginPath();
        g.circle(p.x, p.y, MIN_STATION_SPACING);
        g.stroke({ width: 1.4, color: 0xfb7185, alpha: 0.22 });
      }

      // 2. Ghost origins + subtle dashed move vectors (drawn UNDER the live draft route)
      const movedPreviewCircles: Vec2[] = [];
      for (const m of draft.movedStations) {
        const orig = this.frameStationById.get(m.stationId);
        if (!orig || dist(orig.pos, m.pos) <= 6) continue;
        g.beginPath();
        g.circle(orig.pos.x, orig.pos.y, 18);
        g.fill({ color: 0x94a3b8, alpha: 0.14 });
        g.stroke({ width: 1.8, color: 0xfbbf24, alpha: 0.55 });
        const d = dist(orig.pos, m.pos);
        const dashes = Math.max(2, Math.floor(d / 20));
        g.beginPath();
        for (let i = 0; i < dashes; i += 2) {
          const t0 = i / dashes;
          const t1 = Math.min(1, (i + 1) / dashes);
          g.moveTo(orig.pos.x + (m.pos.x - orig.pos.x) * t0, orig.pos.y + (m.pos.y - orig.pos.y) * t0);
          g.lineTo(orig.pos.x + (m.pos.x - orig.pos.x) * t1, orig.pos.y + (m.pos.y - orig.pos.y) * t1);
        }
        g.stroke({ width: 2.2, color: 0xfbbf24, alpha: 0.65, cap: 'round' });
        movedPreviewCircles.push(m.pos);
      }

      // 3. Live draft corridor polyline using road/ferry corridor router
      const stopPts = draft.stopRefs
        .map((ref) => posByRef.get(ref))
        .filter((p): p is Vec2 => Boolean(p));
      if (stopPts.length >= 2) {
        const built = buildCorridorPath(
          def,
          stopPts,
          draft.mode,
          draft.segmentWaypoints ?? {},
          Boolean(draft.isLoop && stopPts.length >= 3)
        );
        const poly = built.polyline;
        if (poly.length >= 2) {
          g.beginPath();
          g.moveTo(poly[0].x, poly[0].y);
          for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
          g.stroke({ width: 13, color: this.palette.lineCasing, alpha: 0.88, cap: 'round', join: 'round' });
          g.beginPath();
          g.moveTo(poly[0].x, poly[0].y);
          for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
          g.stroke({ width: 6.5, color: strokeAccent, alpha: 0.96, cap: 'round', join: 'round' });
        }

        // Draggable leg midpoint bend handles
        const legCount = draft.isLoop && stopPts.length >= 3 ? stopPts.length : stopPts.length - 1;
        for (let i = 0; i < legCount; i++) {
          const a = stopPts[i];
          const b = stopPts[(i + 1) % stopPts.length];
          const wp = draft.segmentWaypoints?.[i] ?? { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
          const isCustom = Boolean(draft.segmentWaypoints?.[i]);
          this.draftBendHandles.push({ legIndex: i, pos: wp });
          g.beginPath();
          g.circle(wp.x, wp.y, isCustom ? 12 : 9.5);
          g.fill({ color: isCustom ? 0xfbbf24 : this.palette.stationPlate, alpha: 0.95 });
          g.stroke({ width: 3, color: strokeAccent });
        }
      }

      // 4. Moved station destination plates drawn cleanly ON TOP of the live draft route
      for (const mp of movedPreviewCircles) {
        g.beginPath();
        g.circle(mp.x, mp.y, 26);
        g.fill({ color: this.palette.stationPlate, alpha: 0.94 });
        g.stroke({ width: 4, color: 0xfbbf24 });
      }

      // 5. Selected stop rings
      for (const ref of draft.stopRefs) {
        const p = posByRef.get(ref);
        if (!p) continue;
        g.beginPath();
        g.circle(p.x, p.y, 32 * pulse);
        g.stroke({ width: 3.5, color: strokeAccent, alpha: 0.85 });
      }

      // 6. New draft station preview pins
      for (const ns of draft.newStations) {
        g.beginPath();
        g.circle(ns.pos.x, ns.pos.y, 26 * pulse);
        g.fill({ color: this.palette.stationPlate, alpha: 0.94 });
        g.stroke({ width: 4.5, color: strokeAccent });
        g.beginPath();
        g.circle(ns.pos.x, ns.pos.y, 8);
        g.fill(strokeAccent);
      }
      if (this.draftConnectSourceRef && this.draftConnectCursor) {
        const srcNs = this.networkDraft.newStations.find((n) => n.tempId === this.draftConnectSourceRef);
        const srcMv = this.networkDraft.movedStations.find((m) => m.stationId === this.draftConnectSourceRef);
        const srcEx = city.stations.find((s) => s.id === this.draftConnectSourceRef);
        const srcPos = srcNs ? srcNs.pos : srcMv ? srcMv.pos : srcEx?.pos;
        if (srcPos) {
          g.beginPath();
          g.moveTo(srcPos.x, srcPos.y);
          g.lineTo(this.draftConnectCursor.x, this.draftConnectCursor.y);
          g.stroke({ width: 6, color: 0x22d3ee, alpha: 0.9, cap: 'round' });
          g.beginPath();
          g.circle(this.draftConnectCursor.x, this.draftConnectCursor.y, 12);
          g.stroke({ width: 2.5, color: 0x22d3ee, alpha: 0.95 });
        }
      }
      return;
    }

    if (this.depotPlaceMode && this.depotHoverPos) {
      const def = getCityDef(city.cityId);
      const mode = this.depotBuildMode;
      const snapped = snapDepotBesideRoad(def, this.depotHoverPos, mode, 120);
      const p = snapped.snapped ? snapped.pos : this.depotHoverPos;
      const distDef = findDistrictAt(def, p);
      const unlocked = Boolean(distDef && city.unlockedDistrictIds.includes(distDef.id));
      const valid =
        mode === 'ferry'
          ? unlocked &&
            snapped.snapped &&
            !city.stations.some((s) => dist(s.pos, p) < 88) &&
            !(city.depots ?? []).some((d) => dist(d.pos, p) < 95)
          : canPlaceDepotAt(def, city, p).ok;

      if (snapped.drivewayPos) {
        g.beginPath();
        g.moveTo(p.x, p.y).lineTo(snapped.drivewayPos.x, snapped.drivewayPos.y);
        g.stroke({ width: 10, color: this.theme === 'dark' ? 0x1e293b : 0x94a3b8, alpha: 0.72, cap: 'round' });
      }
      drawDepotAsset(g, p, 1, this.theme, 0.3, valid, mode);
      g.beginPath();
      g.circle(p.x, p.y, 44);
      g.stroke({ width: 2.5, color: valid ? 0x22d3ee : 0xef4444, alpha: 0.9 });
      g.beginPath();
      g.circle(p.x, p.y, 88);
      g.stroke({ width: 2, color: valid ? 0x38bdf8 : 0xef4444, alpha: valid ? 0.42 : 0.55 });
      if (!valid) {
        g.beginPath();
        g.moveTo(p.x - 16, p.y - 16).lineTo(p.x + 16, p.y + 16);
        g.moveTo(p.x + 16, p.y - 16).lineTo(p.x - 16, p.y + 16);
        g.stroke({ width: 3.5, color: 0xef4444, alpha: 0.92, cap: 'round' });
      }
      return;
    }
  }

  private renderDepots(city: CityState, company: GameState['company']): void {
    const g = this.depotsLayer;
    g.clear();
    const depots = city.depots ?? [];
    if (depots.length === 0) return;
    const drivewayCol = this.theme === 'dark' ? 0x1e2d3f : 0x94a3b8;
    for (const dp of depots) {
      const mode = dp.mode ?? 'bus';
      if (dp.drivewayPos && mode !== 'ferry') {
        g.beginPath();
        g.moveTo(dp.pos.x, dp.pos.y).lineTo(dp.drivewayPos.x, dp.drivewayPos.y);
        g.stroke({ width: 11, color: drivewayCol, alpha: 0.95, cap: 'round' });
      }
      const modeBays = Math.max(1, getModeDepotCapacity(city, company, mode));
      const modeVehs = city.vehicles.filter((v) => v.mode === mode).length;
      const ratio = modeVehs / modeBays;
      drawDepotAsset(g, dp.pos, dp.level, this.theme, ratio, this.selectedDepotId === dp.id, mode);
    }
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

    const movedDraft = this.networkDraft?.movedStations.find((m) => m.stationId === st.id);
    const isMovedOrigin = Boolean(movedDraft && dist(st.pos, movedDraft.pos) > 6);
    const stAlpha = isMovedOrigin ? 0.25 : 1;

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

    if (st.isMetroPortal) {
      g.beginPath();
      g.roundRect(st.pos.x - r, st.pos.y - r, r * 2, r * 2, 8);
      g.fill({ color: pal.stationPlate, alpha: stAlpha });
      g.stroke({ width: 4.5, color: ringColor, alpha: stAlpha });
    } else {
      g.beginPath();
      g.circle(st.pos.x, st.pos.y, r);
      g.fill({ color: pal.stationPlate, alpha: stAlpha });
      g.stroke({ width: 4.5, color: isGw ? gold : pal.stationRingBg, alpha: 0.95 * stAlpha });

      if (fillPct > 0.02) {
        const startAngle = -Math.PI * 0.5;
        drawArcPolyline(g, st.pos.x, st.pos.y, r, startAngle, startAngle + Math.PI * 2 * fillPct, 28);
        g.stroke({ width: st.isHub || isGw ? 6.5 : 5.5, color: ringColor, alpha: stAlpha, cap: 'round', join: 'round' });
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
        resolution: 3,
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
        resolution: 3,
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
    pair.count.alpha = stAlpha;

    pair.label.text = st.name;
    const isCruiseGw = isGw && getCityDef(city.cityId).gateway.kind === 'cruise-port';
    pair.label.position.set(st.pos.x, isCruiseGw ? st.pos.y + 110 : st.pos.y + r + 14);
    pair.label.alpha = stAlpha;

    if (isGw) {
      if (!pair.gatewayTag) {
        const tag = new Text({
          text: gwLvl === 0 ? 'INTL LOCKED' : `INTL L${gwLvl}`,
          resolution: 3,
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
            resolution: 3,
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
    for (const v of city.vehicles) {
      if (v.serviceState === 'parked' || v.serviceState === 'servicing') continue;
      this.drawVehicle(g, city, v);
    }
  }

  private drawVehicle(g: Graphics, city: CityState, v: VehicleState): void {
    const line = this.frameLineById.get(v.lineId);
    const col = line ? hexToNum(line.color) : 0x22d3ee;
    const variant = getVariantById(v.variantId);
    const effCap = line
      ? getLineEffectiveCapacity(line, variant.capacity, this.latestState?.company)
      : variant.capacity;
    const loadRatio = Math.min(1, v.passengers / Math.max(1, effCap));
    drawVehicleAsset(g, v.mode, v.pos, v.angle, col, {
      loadRatio,
      broken: v.brokenDown,
      surge: (city.surgeBoostPct ?? 0) > 0,
      variantId: v.variantId,
      animTime: this.animTime,
      bodyColor: this.palette.vehicleBody,
      plateColor: this.palette.stationPlate,
    });
    if (!v.brokenDown && (v.reliability ?? 100) < 35) {
      const pulse = 0.55 + Math.sin(this.animTime * 8) * 0.45;
      g.beginPath();
      g.circle(v.pos.x + 12, v.pos.y - 12, 4.2);
      g.fill({ color: 0xf59e0b, alpha: pulse });
      g.stroke({ width: 1.2, color: 0x0f172a, alpha: 0.9 });
    }
  }

  private renderGatewayTraffic(def: CityDef): void {
    const g = this.gatewayTrafficLayer;
    g.clear();
    const gw = def.gateway;
    const baseEc = gw.edgeCorridor;
    if (!baseEc || baseEc.length < 2) return;
    const vp = this.getViewportWorldRect();
    const vpMargin = 500;
    const needDist = Math.max(1600, Math.hypot(vp.w, vp.h) + vpMargin * 2);

    const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
    const easeIn = (t: number) => t * t;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

    const extendFar = (pts: Vec2[], bothSides: boolean): Vec2[] => {
      const out = pts.map((p) => ({ ...p }));
      const last = out[out.length - 1];
      const prev = out[out.length - 2];
      const d = Math.max(1, Math.hypot(last.x - prev.x, last.y - prev.y));
      out.push({
        x: last.x + ((last.x - prev.x) / d) * needDist,
        y: last.y + ((last.y - prev.y) / d) * needDist,
      });
      if (bothSides) {
        const p0 = out[0];
        const p1 = out[1];
        const d0 = Math.max(1, Math.hypot(p0.x - p1.x, p0.y - p1.y));
        out.unshift({
          x: p0.x + ((p0.x - p1.x) / d0) * needDist,
          y: p0.y + ((p0.y - p1.y) / d0) * needDist,
        });
      }
      return out;
    };

    const samplePoly = (pts: Vec2[], tRaw: number): { pos: Vec2; angle: number } => {
      const t = Math.max(0, Math.min(1, tRaw));
      let total = 0;
      const lens: number[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        lens.push(l);
        total += l;
      }
      let target = t * Math.max(1, total);
      for (let i = 0; i < lens.length; i++) {
        if (target <= lens[i] || i === lens.length - 1) {
          const frac = lens[i] > 0.001 ? target / lens[i] : 0;
          const a = pts[i];
          const b = pts[i + 1];
          return {
            pos: { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac },
            angle: Math.atan2(b.y - a.y, b.x - a.x),
          };
        }
        target -= lens[i];
      }
      return { pos: pts[0], angle: 0 };
    };

    if (gw.kind === 'airport') {
      // Multi-phase 24s cycle: Approach -> Touchdown/Brake -> Taxi/Gate Dwell -> Takeoff Roll -> Climb-Out
      const cycle = (this.animTime / 24) % 1;
      const gx = gw.pos.x;
      const gy = gw.pos.y;
      let px = gx;
      let py = gy - 48;
      let ang = 0;
      let altScale = 1;
      let showBeacon = false;

      const farLeft = gx - needDist;
      const farRight = gx + needDist;
      if (cycle < 0.24) {
        // Final approach from west descending toward north runway threshold
        const u = cycle / 0.24;
        px = lerp(farLeft, gx - 160, u);
        py = gy - 48;
        ang = 0;
        altScale = lerp(1.85, 1.0, u);
      } else if (cycle < 0.38) {
        // Touchdown & smooth ease-out deceleration along north runway
        const u = easeOut((cycle - 0.24) / 0.14);
        px = lerp(gx - 160, gx + 100, u);
        py = gy - 48;
        ang = 0;
        altScale = 1.0;
      } else if (cycle < 0.44) {
        // Taxi turn into terminal gate apron
        const u = (cycle - 0.38) / 0.06;
        px = lerp(gx + 100, gx + 20, u);
        py = lerp(gy - 48, gy - 30, u);
        ang = lerp(0, Math.PI * 0.5, u);
        altScale = 0.96;
        showBeacon = true;
      } else if (cycle < 0.58) {
        // Gate dwell at terminal
        px = gx + 20;
        py = gy - 30;
        ang = Math.PI * 0.5;
        altScale = 0.96;
        showBeacon = Math.sin(this.animTime * 6) > 0;
      } else if (cycle < 0.64) {
        // Taxi out to south departure runway threshold
        const u = (cycle - 0.58) / 0.06;
        px = lerp(gx + 20, gx - 140, u);
        py = lerp(gy - 30, gy + 52, u);
        ang = lerp(Math.PI * 0.5, 0, u);
        altScale = 0.98;
        showBeacon = true;
      } else if (cycle < 0.74) {
        // Ease-in acceleration takeoff roll along south runway
        const u = easeIn((cycle - 0.64) / 0.1);
        px = lerp(gx - 140, gx + 150, u);
        py = gy + 52;
        ang = 0;
        altScale = lerp(1.0, 1.06, Math.max(0, (u - 0.65) / 0.35));
      } else {
        // Lift-off & climb-out past east map edge
        const u = (cycle - 0.74) / 0.26;
        px = lerp(gx + 150, farRight, u);
        py = gy + 52;
        ang = 0;
        altScale = lerp(1.06, 1.9, u);
      }

      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const xf = (lx: number, ly: number, sc = altScale): [number, number] => [
        px + (lx * c - ly * s) * sc,
        py + (lx * s + ly * c) * sc,
      ];
      const shOff = 5 + (altScale - 0.96) * 38;
      // Converging ground shadow
      g.beginPath();
      g.poly([
        px + shOff + (-18 * c) * altScale, py + shOff + (-18 * s) * altScale,
        px + shOff + (22 * c) * altScale, py + shOff + (22 * s) * altScale,
        px + shOff + (-4 * c - 24 * s) * altScale, py + shOff + (-4 * s + 24 * c) * altScale,
        px + shOff + (-10 * c) * altScale, py + shOff + (-10 * s) * altScale,
        px + shOff + (-4 * c + 24 * s) * altScale, py + shOff + (-4 * s - 24 * c) * altScale,
      ], true);
      g.fill({ color: 0x020617, alpha: Math.max(0.14, 0.3 - (altScale - 1) * 0.14) });

      // Sleek twin-engine commercial jetliner (pure polygons, zero arc())
      // Swept main wings with winglets
      g.beginPath();
      g.poly([
        ...xf(5, 0),
        ...xf(-9, -24),
        ...xf(-13, -24),
        ...xf(-11, -20),
        ...xf(-4, -3),
        ...xf(-4, 3),
        ...xf(-11, 20),
        ...xf(-13, 24),
        ...xf(-9, 24),
      ], true);
      g.fill({ color: 0xe2e8f0, alpha: 0.98 });
      g.stroke({ width: 1.1, color: 0x475569, alpha: 0.6 });
      // Under-wing twin engine pods
      g.beginPath();
      g.poly([...xf(1, -10), ...xf(-5, -10), ...xf(-5, -7), ...xf(1, -7)], true);
      g.poly([...xf(1, 7), ...xf(-5, 7), ...xf(-5, 10), ...xf(1, 10)], true);
      g.fill(0x334155);
      // Horizontal tail stabilizers
      g.beginPath();
      g.poly([
        ...xf(-13, 0),
        ...xf(-20, -9.5),
        ...xf(-22.5, -9.5),
        ...xf(-18.5, 0),
        ...xf(-22.5, 9.5),
        ...xf(-20, 9.5),
      ], true);
      g.fill(0xe2e8f0);
      // Tapered fuselage body
      g.beginPath();
      g.poly([
        ...xf(22, 0),
        ...xf(17, -2.8),
        ...xf(8, -3.5),
        ...xf(-14, -3.0),
        ...xf(-22, 0),
        ...xf(-14, 3.0),
        ...xf(8, 3.5),
        ...xf(17, 2.8),
      ], true);
      g.fill(0xf8fafc);
      g.stroke({ width: 1.2, color: 0x64748b, alpha: 0.55 });
      // Cockpit windshield & vertical tailfin livery stripe
      g.beginPath();
      g.poly([...xf(18.5, 0), ...xf(15.2, -1.9), ...xf(14.5, 0), ...xf(15.2, 1.9)], true);
      g.fill(0x0f172a);
      g.beginPath();
      g.poly([...xf(-12, 0), ...xf(-22, -1.6), ...xf(-22, 1.6)], true);
      g.fill(0x38bdf8);
      if (showBeacon) {
        g.beginPath();
        g.circle(...xf(-11, -23), 2.2);
        g.circle(...xf(-11, 23), 2.2);
        g.fill(0xfbbf24);
      }
      return;
    }

    if (gw.kind === 'euro-rail') {
      // Multi-phase 16s cycle: Arrive -> Ease-out Brake -> Platform Dwell -> Ease-in Accelerate Out
      const ec = extendFar(baseEc, false);
      const cycle = (this.animTime / 16) % 1;
      let t = 0;
      let dirFlip = false;
      if (cycle < 0.34) {
        t = 1 - easeOut(cycle / 0.34);
        dirFlip = true;
      } else if (cycle < 0.62) {
        t = 0;
      } else {
        t = easeIn((cycle - 0.62) / 0.38);
      }
      const { pos, angle } = samplePoly(ec, t);
      const ang = dirFlip ? angle + Math.PI : angle;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const xf = (lx: number, ly: number): [number, number] => [pos.x + lx * c - ly * s, pos.y + lx * s + ly * c];
      // 4-car sleek articulated Euro-Rail express matching in-game rail aesthetic
      const cars = [-46, -15, 16, 47];
      for (let i = 0; i < cars.length; i++) {
        const off = cars[i];
        const isHead = i === cars.length - 1;
        const isTail = i === 0;
        const nosePts: [number, number] = isHead ? xf(off + 17, 0) : xf(off + 13, 0);
        g.beginPath();
        if (isHead) {
          g.poly([...xf(off - 13, -5.8), ...xf(off + 10, -5.8), ...nosePts, ...xf(off + 10, 5.8), ...xf(off - 13, 5.8)], true);
        } else if (isTail) {
          g.poly([...xf(off - 16, 0), ...xf(off - 10, -5.8), ...xf(off + 13, -5.8), ...xf(off + 13, 5.8), ...xf(off - 10, 5.8)], true);
        } else {
          g.poly([...xf(off - 13, -5.8), ...xf(off + 13, -5.8), ...xf(off + 13, 5.8), ...xf(off - 13, 5.8)], true);
        }
        g.fill({ color: 0xe2e8f0, alpha: 0.98 });
        g.stroke({ width: 1.5, color: 0xf59e0b, alpha: 0.95 });
        // Dark window ribbon
        g.beginPath();
        g.poly([...xf(off - 9, -2.5), ...xf(off + 9, -2.5), ...xf(off + 9, 2.5), ...xf(off - 9, 2.5)], true);
        g.fill({ color: 0x0f172a, alpha: 0.78 });
      }
      return;
    }

    if (gw.kind === 'cruise-port') {
      // Multi-phase 22s cycle: Sail In -> Ease-out Dock at berth (y+72) -> Dwell -> Depart Out
      const ec = extendFar(baseEc, false);
      const cycle = (this.animTime / 22) % 1;
      let t = 0;
      let moving = 0;
      let inbound = true;
      if (cycle < 0.36) {
        const u = cycle / 0.36;
        t = 1 - easeOut(u);
        moving = 1 - u;
        inbound = true;
      } else if (cycle < 0.64) {
        t = 0;
        moving = 0;
        inbound = true;
      } else {
        const u = (cycle - 0.64) / 0.36;
        t = easeIn(u);
        moving = u;
        inbound = false;
      }
      const { pos, angle } = samplePoly(ec, t);
      const dockedPos = t < 0.002 ? { x: gw.pos.x, y: gw.pos.y + 72 } : pos;
      const ang = t < 0.002 ? 0 : inbound ? angle + Math.PI : angle;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const xf = (lx: number, ly: number): [number, number] => [
        dockedPos.x + lx * c - ly * s,
        dockedPos.y + lx * s + ly * c,
      ];
      // Dynamic V-wake fading out when docked
      if (moving > 0.08) {
        g.beginPath();
        g.moveTo(...xf(-46, -8)).lineTo(...xf(-46 - 44 * moving, -22 * moving));
        g.moveTo(...xf(-46, 8)).lineTo(...xf(-46 - 44 * moving, 22 * moving));
        g.stroke({ width: 2.4, color: 0xe0f2fe, alpha: 0.45 * moving });
      }
      // Drop shadow
      const shx = 4;
      const shy = 6;
      const xfs = (lx: number, ly: number): [number, number] => [
        dockedPos.x + lx * c - ly * s + shx,
        dockedPos.y + lx * s + ly * c + shy,
      ];
      g.beginPath();
      g.poly([...xfs(-54, -14), ...xfs(38, -14), ...xfs(62, 0), ...xfs(38, 14), ...xfs(-54, 14)], true);
      g.fill({ color: 0x02060c, alpha: this.theme === 'dark' ? 0.36 : 0.16 });
      // Full luxury cruise liner hull matching in-game ferry aesthetic
      g.beginPath();
      g.poly([...xf(-54, -14), ...xf(38, -14), ...xf(62, 0), ...xf(38, 14), ...xf(-54, 14)], true);
      g.fill({ color: 0xf8fafc, alpha: 0.98 });
      g.stroke({ width: 2.0, color: 0xfbbf24, alpha: 0.9 });
      // Tiered upper deck
      g.beginPath();
      g.poly([...xf(-44, -9.5), ...xf(30, -9.5), ...xf(40, 0), ...xf(30, 9.5), ...xf(-44, 9.5)], true);
      g.fill({ color: 0xe2e8f0, alpha: 0.98 });
      // Pool decks (teal)
      g.beginPath();
      g.poly([...xf(-16, -5.5), ...xf(6, -5.5), ...xf(6, 5.5), ...xf(-16, 5.5)], true);
      g.fill(0x0d9488);
      // Twin funnels
      for (const fx of [-36, -24]) {
        g.beginPath();
        g.poly([...xf(fx, -4.5), ...xf(fx + 8, -4.5), ...xf(fx + 8, 4.5), ...xf(fx, 4.5)], true);
        g.fill(0x1e3a5f);
        g.stroke({ width: 1.2, color: 0xfbbf24 });
      }
      // Bridge glass
      g.beginPath();
      g.poly([...xf(26, -7), ...xf(33, -5), ...xf(33, 5), ...xf(26, 7)], true);
      g.fill(0x0f172a);
      return;
    }

    if (gw.kind === 'highway-bridge') {
      const ec = extendFar(baseEc, false);
      // Continuous staggered bidirectional traffic streams entering & exiting off-screen
      for (let i = 0; i < 6; i++) {
        const outgoing = i % 2 === 0;
        const speed = outgoing ? 0.13 : 0.115;
        const rawT = (this.animTime * speed + i * 0.17) % 1;
        const pT = outgoing ? rawT : 1 - rawT;
        const { pos, angle } = samplePoly(ec, pT);
        const dirAng = outgoing ? angle : angle + Math.PI;
        const c = Math.cos(dirAng);
        const s = Math.sin(dirAng);
        const laneOff = outgoing ? 8 : -8;
        const cx = pos.x - Math.sin(angle) * laneOff;
        const cy = pos.y + Math.cos(angle) * laneOff;
        g.beginPath();
        g.poly([
          cx + c * -7 - s * -3.1, cy + s * -7 + c * -3.1,
          cx + c * 7 - s * -3.1, cy + s * 7 + c * -3.1,
          cx + c * 7 - s * 3.1, cy + s * 7 + c * 3.1,
          cx + c * -7 - s * 3.1, cy + s * -7 + c * 3.1,
        ], true);
        g.fill({ color: outgoing ? 0x38bdf8 : 0xfbbf24, alpha: 0.94 });
      }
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
      g.circle(x, y, PERSON_DOT_RADIUS);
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
