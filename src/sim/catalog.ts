import type {
  AchievementDef,
  ContractDef,
  DispatcherDef,
  EmblemId,
  FareClass,
  MasterplanUpgradeDef,
  MasterplanUpgradeId,
  TransitMode,
  VariantDef,
} from './types';

export const CRISIS_GRACE_SEC = 12;
export const OVERDRAFT_FLOOR = -5000;
export const MIN_STATION_SPACING = 76;
export const CATCHMENT_RADIUS = 152;
export const RELOCATION_COST = 60;
export const NEW_LINE_COST = 600;
export const CORPORATE_SEED_GRANT_AMOUNT = 1200;
export const CORPORATE_SEED_GRANT_MIN_BALANCE = 2200;

export const MODE_UNLOCK_COST: Record<TransitMode, number> = {
  bus: 0,
  tram: 750,
  cable: 1300,
  ferry: 1650,
  metro: 3000,
  rail: 4800,
  hsr: 9500,
  maglev: 14500,
};

export const MODE_ORDER: TransitMode[] = [
  'bus',
  'tram',
  'cable',
  'ferry',
  'metro',
  'rail',
  'hsr',
  'maglev',
];

export const LINE_COLOR_PALETTE: string[] = [
  '#22D3EE',
  '#F59E0B',
  '#A855F7',
  '#14B8A6',
  '#F43F5E',
  '#10B981',
  '#38BDF8',
  '#FB923C',
];

export const MODE_META: Record<
  TransitMode,
  {
    label: string;
    shortLabel: string;
    unitPlural: string;
    unitSingular: string;
    codePrefix: string;
    lineCode: string;
    lineName: string;
    color: string;
    altColors: string[];
    fareBonus: number;
    tagline: string;
  }
> = {
  bus: {
    label: 'City Bus',
    shortLabel: 'Bus',
    unitPlural: 'buses',
    unitSingular: 'bus',
    codePrefix: 'B',
    lineCode: 'B1',
    lineName: 'Crosstown Surface Bus',
    color: '#22D3EE',
    altColors: ['#22D3EE', '#38BDF8', '#06B6D4'],
    fareBonus: 1.0,
    tagline: 'Flexible arterial road network with bridge crossings.',
  },
  tram: {
    label: 'Tram / Light Rail',
    shortLabel: 'Tram',
    unitPlural: 'trams',
    unitSingular: 'tram',
    codePrefix: 'T',
    lineCode: 'T1',
    lineName: 'Civic Light Rail',
    color: '#F59E0B',
    altColors: ['#F59E0B', '#FB923C', '#EAB308'],
    fareBonus: 1.24,
    tagline: 'High-capacity street rail with cross-bridge priority.',
  },
  cable: {
    label: 'Alpine Cable Car',
    shortLabel: 'Cable',
    unitPlural: 'cabins',
    unitSingular: 'cabin',
    codePrefix: 'C',
    lineCode: 'C1',
    lineName: 'Ridge Aerial Gondola',
    color: '#A855F7',
    altColors: ['#A855F7', '#C084FC', '#9333EA'],
    fareBonus: 1.32,
    tagline: 'Direct aerial cables glide straight over hills and lakes.',
  },
  ferry: {
    label: 'Harbor Ferry',
    shortLabel: 'Ferry',
    unitPlural: 'ferries',
    unitSingular: 'ferry',
    codePrefix: 'F',
    lineCode: 'F1',
    lineName: 'Harbor Water Shuttle',
    color: '#14B8A6',
    altColors: ['#14B8A6', '#2DD4BF', '#0EA5E9'],
    fareBonus: 1.38,
    tagline: 'Waterfront dock snapping — slices straight across bays.',
  },
  metro: {
    label: 'Underground Metro',
    shortLabel: 'Metro',
    unitPlural: 'trains',
    unitSingular: 'train',
    codePrefix: 'M',
    lineCode: 'M1',
    lineName: 'Subterranean Rapid Line',
    color: '#F43F5E',
    altColors: ['#F43F5E', '#FB7185', '#EC4899'],
    fareBonus: 1.68,
    tagline: 'Deep tunnels bypassing surface streets & bridges entirely.',
  },
  rail: {
    label: 'Commuter Rail',
    shortLabel: 'Rail',
    unitPlural: 'trains',
    unitSingular: 'train',
    codePrefix: 'R',
    lineCode: 'R1',
    lineName: 'Regional Trunk Line',
    color: '#10B981',
    altColors: ['#10B981', '#34D399', '#059669'],
    fareBonus: 1.92,
    tagline: 'Long-haul heavy rail linking distant suburbs at high capacity.',
  },
  hsr: {
    label: 'High-Speed Rail',
    shortLabel: 'HSR',
    unitPlural: 'expresses',
    unitSingular: 'express',
    codePrefix: 'H',
    lineCode: 'H1',
    lineName: 'Intercity Express Spine',
    color: '#38BDF8',
    altColors: ['#38BDF8', '#60A5FA', '#0284C7'],
    fareBonus: 2.38,
    tagline: 'Dedicated sweeping express corridors at blazing speed.',
  },
  maglev: {
    label: 'Elevated Maglev',
    shortLabel: 'Maglev',
    unitPlural: 'skytrains',
    unitSingular: 'skytrain',
    codePrefix: 'X',
    lineCode: 'X1',
    lineName: 'Elevated Maglev Viaduct',
    color: '#E879F9',
    altColors: ['#E879F9', '#C084FC', '#818CF8'],
    fareBonus: 2.95,
    tagline: 'Aboveground magnetic viaduct soaring above traffic and bays.',
  },
};

export const FARE_CLASSES: Record<
  FareClass,
  {
    id: FareClass;
    label: string;
    shortLabel: string;
    fareMult: number;
    demandMult: number;
    moraleDriftPerSec: number;
    summary: string;
  }
> = {
  economy: {
    id: 'economy',
    label: 'Economy',
    shortLabel: 'Eco',
    fareMult: 0.82,
    demandMult: 1.28,
    moraleDriftPerSec: 0.12,
    summary: '-18% fare · +28% riders · boosts Morale',
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    shortLabel: 'Std',
    fareMult: 1.0,
    demandMult: 1.0,
    moraleDriftPerSec: 0,
    summary: 'Balanced fare yield & ridership',
  },
  executive: {
    id: 'executive',
    label: 'Executive',
    shortLabel: 'Exec',
    fareMult: 1.55,
    demandMult: 0.78,
    moraleDriftPerSec: -0.04,
    summary: '+55% fare · -22% volume · stricter trust',
  },
};

export const LIVERY_COLORS = [
  { id: 'cyan', label: 'Signal Cyan', hex: '#22D3EE' },
  { id: 'amber', label: 'Tram Amber', hex: '#F59E0B' },
  { id: 'emerald', label: 'Transit Emerald', hex: '#10B981' },
  { id: 'sky', label: 'Harbor Sky', hex: '#38BDF8' },
  { id: 'coral', label: 'Metro Coral', hex: '#FB7185' },
];

export const EMBLEM_OPTIONS: Array<{ id: EmblemId; label: string }> = [
  { id: 'compass', label: 'Compass' },
  { id: 'tram', label: 'Express Rail' },
  { id: 'anchor', label: 'Harbor Line' },
  { id: 'crown', label: 'Metro Crown' },
  { id: 'flame', label: 'Rapid Pulse' },
  { id: 'navigation', label: 'Vector' },
];

export const COMPANY_NAME_PRESETS = [
  'Northstar Transit Co.',
  'Meridian Civic Lines',
  'Vespera Metro Works',
  'Helios Urban Rail',
  'Harborline Mobility',
  'Alpenway Transit',
];

export const VEHICLE_VARIANTS: VariantDef[] = [
  // Bus
  {
    id: 'cityhopper-micro',
    mode: 'bus',
    name: 'CityHopper Micro',
    tagline: 'Agile neighborhood chain runner',
    capacity: 18,
    speedMult: 1.12,
    maxStops: 8,
    reliability: 96,
    vehicleCost: 180,
  },
  {
    id: 'metrolink-artic',
    mode: 'bus',
    name: 'MetroLink Artic',
    tagline: 'High-capacity articulated workhorse',
    capacity: 42,
    speedMult: 0.88,
    maxStops: 6,
    reliability: 90,
    vehicleCost: 250,
  },
  {
    id: 'swiftcoach-express',
    mode: 'bus',
    name: 'SwiftCoach Express',
    tagline: 'Fast low-stop cross-bridge shuttle',
    capacity: 28,
    speedMult: 1.46,
    maxStops: 3,
    reliability: 82,
    vehicleCost: 280,
  },
  // Tram
  {
    id: 'heritage-streetcar',
    mode: 'tram',
    name: 'Heritage Streetcar',
    tagline: 'Reliable classic urban loop tram',
    capacity: 56,
    speedMult: 0.9,
    maxStops: 6,
    reliability: 97,
    vehicleCost: 340,
  },
  {
    id: 'vektor-lrt2',
    mode: 'tram',
    name: 'Vektor LRT-2',
    tagline: 'Balanced rapid light rail consist',
    capacity: 48,
    speedMult: 1.18,
    maxStops: 4,
    reliability: 90,
    vehicleCost: 380,
  },
  {
    id: 'rapid-glider',
    mode: 'tram',
    name: 'Rapid Glider',
    tagline: 'Peak-hour express spine runner',
    capacity: 62,
    speedMult: 1.42,
    maxStops: 3,
    reliability: 80,
    vehicleCost: 430,
  },
  // Ferry
  {
    id: 'water-taxi-cat',
    mode: 'ferry',
    name: 'Water Taxi Cat',
    tagline: 'Nimble shoreline catamaran',
    capacity: 44,
    speedMult: 1.05,
    maxStops: 5,
    reliability: 95,
    vehicleCost: 420,
  },
  {
    id: 'harbor-double-decker',
    mode: 'ferry',
    name: 'Harbor Double-Decker',
    tagline: 'High-volume bay commuter vessel',
    capacity: 82,
    speedMult: 0.82,
    maxStops: 4,
    reliability: 92,
    vehicleCost: 520,
  },
  {
    id: 'hydrofoil-express',
    mode: 'ferry',
    name: 'Hydrofoil Express',
    tagline: 'Rapid point-to-point bay skimmer',
    capacity: 54,
    speedMult: 1.48,
    maxStops: 3,
    reliability: 84,
    vehicleCost: 590,
  },
  // Metro
  {
    id: 'urban-3car',
    mode: 'metro',
    name: 'Urban 3-Car',
    tagline: 'Frequent local subway loop consist',
    capacity: 92,
    speedMult: 1.15,
    maxStops: 7,
    reliability: 96,
    vehicleCost: 680,
  },
  {
    id: 'heavy-6car',
    mode: 'metro',
    name: 'Heavy 6-Car',
    tagline: 'Massive trunk-line metro capacity',
    capacity: 155,
    speedMult: 0.94,
    maxStops: 5,
    reliability: 92,
    vehicleCost: 820,
  },
  {
    id: 'express-tube',
    mode: 'metro',
    name: 'Express Tube',
    tagline: 'Non-stop deep-bore district shuttle',
    capacity: 118,
    speedMult: 1.56,
    maxStops: 3,
    reliability: 86,
    vehicleCost: 920,
  },
  // Cable Car
  {
    id: 'gondola-8',
    mode: 'cable',
    name: 'Alpine Gondola 8',
    tagline: 'Steady continuous aerial ridge cabins',
    capacity: 34,
    speedMult: 1.05,
    maxStops: 5,
    reliability: 98,
    vehicleCost: 390,
  },
  {
    id: 'panoramic-tram',
    mode: 'cable',
    name: 'Panoramic Aerial',
    tagline: 'High-capacity scenic glass cableway',
    capacity: 62,
    speedMult: 0.92,
    maxStops: 3,
    reliability: 95,
    vehicleCost: 480,
  },
  {
    id: 'bicable-express',
    mode: 'cable',
    name: '3S Tri-Cable',
    tagline: 'All-weather high-speed ridge shuttle',
    capacity: 48,
    speedMult: 1.44,
    maxStops: 3,
    reliability: 91,
    vehicleCost: 540,
  },
  // Commuter Rail
  {
    id: 'regional-emu4',
    mode: 'rail',
    name: 'Regional EMU-4',
    tagline: 'Reliable suburban electric consist',
    capacity: 140,
    speedMult: 1.18,
    maxStops: 6,
    reliability: 95,
    vehicleCost: 980,
  },
  {
    id: 'bilevel-commuter',
    mode: 'rail',
    name: 'Bi-Level Trunk',
    tagline: 'Double-deck rush hour passenger hauler',
    capacity: 215,
    speedMult: 0.96,
    maxStops: 5,
    reliability: 92,
    vehicleCost: 1180,
  },
  {
    id: 'suburban-express',
    mode: 'rail',
    name: 'Suburban Sprinter',
    tagline: 'Fast cross-basin corridor railcar',
    capacity: 162,
    speedMult: 1.46,
    maxStops: 3,
    reliability: 88,
    vehicleCost: 1290,
  },
  // High-Speed Rail
  {
    id: 'aero-250',
    mode: 'hsr',
    name: 'Aero-250',
    tagline: 'Streamlined intercity express flagship',
    capacity: 240,
    speedMult: 1.42,
    maxStops: 4,
    reliability: 94,
    vehicleCost: 1750,
  },
  {
    id: 'alpine-tilter',
    mode: 'hsr',
    name: 'Alpine Tilter',
    tagline: 'Active-tilt curved-track express',
    capacity: 196,
    speedMult: 1.65,
    maxStops: 4,
    reliability: 91,
    vehicleCost: 1980,
  },
  {
    id: 'mag-glide',
    mode: 'hsr',
    name: 'Grand Trunk 320',
    tagline: 'Flagship nonstop high-capacity bullet',
    capacity: 320,
    speedMult: 1.72,
    maxStops: 3,
    reliability: 87,
    vehicleCost: 2350,
  },
  // Elevated Maglev (Aboveground Speed Train)
  {
    id: 'linimo-sky',
    mode: 'maglev',
    name: 'Urban Skytrain',
    tagline: 'Smooth elevated viaduct commuter levitator',
    capacity: 260,
    speedMult: 1.56,
    maxStops: 5,
    reliability: 95,
    vehicleCost: 2650,
  },
  {
    id: 'transrapid-exp',
    mode: 'maglev',
    name: 'Guideway Express',
    tagline: 'High-speed point-to-point elevated flyer',
    capacity: 310,
    speedMult: 1.88,
    maxStops: 4,
    reliability: 92,
    vehicleCost: 3100,
  },
  {
    id: 'sc-bullet',
    mode: 'maglev',
    name: 'SC-Series Maglev',
    tagline: 'Premier superconducting viaduct flagship',
    capacity: 420,
    speedMult: 2.15,
    maxStops: 3,
    reliability: 90,
    vehicleCost: 3650,
  },
];

export function getVariantById(id: string): VariantDef {
  return VEHICLE_VARIANTS.find((v) => v.id === id) ?? VEHICLE_VARIANTS[0];
}

export function getVariantsForMode(mode: TransitMode): VariantDef[] {
  return VEHICLE_VARIANTS.filter((v) => v.mode === mode);
}

export const DISPATCHERS: DispatcherDef[] = [
  {
    id: 'marta-vance',
    name: 'Marta Vance',
    title: 'Corridor Chief',
    description: '+80% fleet speed and -50% stop dwell time for 25s.',
    passiveLabel: 'Assigned Line: +20% speed · -15% dwell',
    durationSec: 25,
    cooldownSec: 70,
    effectKind: 'fleet-surge',
  },
  {
    id: 'kenji-sato',
    name: 'Kenji Sato',
    title: 'Hub Director',
    description: '+110% Hub clearing and freezes overcrowding buildup for 20s.',
    passiveLabel: 'Hub: +30% clear & +25% cap · Line: +25% transfer',
    durationSec: 20,
    cooldownSec: 75,
    effectKind: 'hub-lockdown',
  },
  {
    id: 'elena-rostova',
    name: 'Elena Rostova',
    title: 'Fleet Engineer',
    description: 'Instantly repairs all stalled units + zero breakdowns for 35s.',
    passiveLabel: 'Assigned Line: -50% wear & auto-repair',
    durationSec: 35,
    cooldownSec: 80,
    effectKind: 'fleet-repair-shield',
  },
  {
    id: 'devon-brooks',
    name: 'Devon Brooks',
    title: 'Revenue Director',
    description: '+65% fare yield and 2x Interchange transfer bonus for 25s.',
    passiveLabel: 'Line: +25% fares · Hub: +20% transfer bonus',
    durationSec: 25,
    cooldownSec: 85,
    effectKind: 'fare-audit',
  },
];

export const CIVIC_EVENT_TEMPLATES: Array<{
  id: string;
  title: string;
  description: string;
  demandMult: number;
  fareMult: number;
  durationSec: number;
  rewardCashBase: number;
  rewardBlueprints: number;
}> = [
  {
    id: 'ev-waterfront-fest',
    title: 'Waterfront Night Market',
    description: 'Late-evening festival crowds surge across the district. +45% local demand, +35% city fares.',
    demandMult: 1.45,
    fareMult: 1.35,
    durationSec: 45,
    rewardCashBase: 480,
    rewardBlueprints: 1,
  },
  {
    id: 'ev-tech-summit',
    title: 'Civic Tech Summit',
    description: 'Visiting delegates pack transit corridors. +35% local demand, +55% executive fare yield.',
    demandMult: 1.35,
    fareMult: 1.55,
    durationSec: 40,
    rewardCashBase: 620,
    rewardBlueprints: 1,
  },
  {
    id: 'ev-city-marathon',
    title: 'Metro Half-Marathon',
    description: 'Road runners fill morning trains. +50% local demand, +40% city fares during the race.',
    demandMult: 1.5,
    fareMult: 1.4,
    durationSec: 50,
    rewardCashBase: 550,
    rewardBlueprints: 2,
  },
  {
    id: 'ev-heritage-parade',
    title: 'Heritage Transit Parade',
    description: 'Citizens celebrate public rail history. +25% local demand, +45% bonus fares city-wide.',
    demandMult: 1.25,
    fareMult: 1.45,
    durationSec: 45,
    rewardCashBase: 510,
    rewardBlueprints: 1,
  },
];

export const MASTERPLAN_UPGRADES: MasterplanUpgradeDef[] = [
  {
    id: 'platform-cap',
    name: 'Deep Platforms',
    description: 'Permanently expands station capacity across all cities.',
    maxRank: 8,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+18% Cap',
  },
  {
    id: 'fleet-speed',
    name: 'Signal Priority',
    description: 'Automated green-wave timing boosts all vehicle speeds.',
    maxRank: 8,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+12% Speed',
  },
  {
    id: 'hub-clearing',
    name: 'Contactless Gates',
    description: 'Accelerates Central Interchange clearing rates worldwide.',
    maxRank: 8,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+16% Hub',
  },
  {
    id: 'civic-charter',
    name: 'Civic Charter',
    description: 'Raises base fare yield and eases Morale pressure.',
    maxRank: 8,
    baseCost: 2,
    costStep: 1,
    perRankLabel: '+10% Fares',
  },
  {
    id: 'drone-radar',
    name: 'Airspace Radar',
    description: 'Increases aerial courier drone frequency & payout.',
    maxRank: 6,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+20% Drones',
  },
  {
    id: 'night-shift',
    name: 'Night-Shift Crews',
    description: 'Boosts safe offline earnings across all cities.',
    maxRank: 8,
    baseCost: 2,
    costStep: 1,
    perRankLabel: '+15% Offline',
  },
  {
    id: 'interchange-flow',
    name: 'Seamless Transfers',
    description: 'Amplifies rider unloading & fare bonus at shared Interchange stops.',
    maxRank: 6,
    baseCost: 2,
    costStep: 2,
    perRankLabel: '+15% Transfers',
  },
  {
    id: 'express-routing',
    name: 'Express Viaduct Charter',
    description: 'Boosts fare yield & speed on Metro, Rail, HSR, and Maglev corridors.',
    maxRank: 6,
    baseCost: 3,
    costStep: 2,
    perRankLabel: '+12% Express',
  },
];

export function createEmptyMasterplanRanks(): Record<MasterplanUpgradeId, number> {
  return {
    'platform-cap': 0,
    'fleet-speed': 0,
    'hub-clearing': 0,
    'civic-charter': 0,
    'drone-radar': 0,
    'night-shift': 0,
    'interchange-flow': 0,
    'express-routing': 0,
  };
}

export function getMasterplanCost(def: MasterplanUpgradeDef, currentRank: number): number {
  return def.baseCost + currentRank * def.costStep;
}

export const CONTRACT_TEMPLATES: ContractDef[] = [
  {
    id: 'ct-deploy-1',
    kind: 'vehicles',
    title: 'Expand the Fleet',
    description: 'Deploy 1 additional vehicle onto any corridor.',
    target: 1,
    rewardCash: 320,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-station-1',
    kind: 'stations',
    title: 'New District Stop',
    description: 'Build 1 new station anywhere on the map.',
    target: 1,
    rewardCash: 420,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-upgrades-1',
    kind: 'upgrades',
    title: 'Balance the Pipeline',
    description: 'Purchase 3 stage upgrades (Concourse, Fleet, or Hub).',
    target: 3,
    rewardCash: 380,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-riders-1',
    kind: 'riders',
    title: 'Morning Rush Charter',
    description: 'Carry 120 riders across your active city.',
    target: 120,
    rewardCash: 550,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-morale-1',
    kind: 'morale',
    title: 'Trusted Commute',
    description: 'Lift local Civic Morale to 86% or higher.',
    target: 86,
    rewardCash: 500,
    rewardBlueprints: 2,
  },
  {
    id: 'ct-drone-1',
    kind: 'drones',
    title: 'Airspace Audit',
    description: 'Intercept 1 courier or golden drone flying overhead.',
    target: 1,
    rewardCash: 460,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-riders-2',
    kind: 'riders',
    title: 'Regional Commuter Surge',
    description: 'Carry 400 riders across your network.',
    target: 400,
    rewardCash: 1100,
    rewardBlueprints: 2,
  },
  {
    id: 'ct-station-2',
    kind: 'stations',
    title: 'Cross-Town Expansion',
    description: 'Build 2 new stations to widen coverage.',
    target: 2,
    rewardCash: 950,
    rewardBlueprints: 2,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-500',
    name: 'Commuter Trust',
    description: 'Carry 500 cumulative riders across your network.',
    bonusFarePct: 5,
    blueprintReward: 1,
    condition: { kind: 'total-riders', target: 500 },
  },
  {
    id: 'station-builder',
    name: 'Urban Footprint',
    description: 'Place 2 new stations anywhere in your cities.',
    bonusFarePct: 5,
    blueprintReward: 1,
    condition: { kind: 'stations-placed', target: 2 },
  },
  {
    id: 'drone-spotter',
    name: 'Clear Airspace',
    description: 'Intercept 3 aerial courier or golden drones.',
    bonusFarePct: 5,
    blueprintReward: 1,
    condition: { kind: 'drones-collected', target: 3 },
  },
  {
    id: 'dual-mode',
    name: 'Integrated Authority',
    description: 'Operate at least 2 transit modes in a single city.',
    bonusFarePct: 5,
    blueprintReward: 2,
    condition: { kind: 'unlock-both-modes', target: 1 },
  },
  {
    id: 'interchange-hub',
    name: 'Transfer Architect',
    description: 'Connect 2 different lines at any shared interchange station.',
    bonusFarePct: 5,
    blueprintReward: 2,
    condition: { kind: 'interchange-count', target: 2 },
  },
  {
    id: 'multi-city',
    name: 'Regional Charter',
    description: 'Operate active networks in at least 2 cities.',
    bonusFarePct: 5,
    blueprintReward: 2,
    condition: { kind: 'cities-active', target: 2 },
  },
  {
    id: 'continental-authority',
    name: 'Continental Authority',
    description: 'Operate active networks in all 3 cities.',
    bonusFarePct: 8,
    blueprintReward: 3,
    condition: { kind: 'cities-active', target: 3 },
  },
  {
    id: 'civic-darling',
    name: 'Exemplary Service',
    description: 'Reach 92% local Civic Morale in any city.',
    bonusFarePct: 5,
    blueprintReward: 2,
    condition: { kind: 'morale-peak', target: 92 },
  },
];

export const UPGRADE_COSTS = {
  concourseBase: 110,
  concourseScale: 1.52,
  fleetBase: 135,
  fleetScale: 1.54,
  hubBase: 120,
  hubScale: 1.5,
  stationBase: 220,
  stationScale: 1.38,
};
