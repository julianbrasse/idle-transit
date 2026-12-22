import type {
  AchievementDef,
  DispatcherDef,
  EmblemId,
  TransitMode,
  VariantDef,
} from './types';

export const CRISIS_GRACE_SEC = 12;
export const OVERDRAFT_FLOOR = -5000;
export const MIN_STATION_SPACING = 78;
export const CATCHMENT_RADIUS = 132;
export const CORPORATE_SEED_GRANT_AMOUNT = 1200;
export const CORPORATE_SEED_GRANT_MIN_BALANCE = 2200;
export const SECOND_MODE_UNLOCK_COST = 950;

export const MODE_META: Record<
  TransitMode,
  { label: string; shortLabel: string; lineCode: string; lineName: string; color: string }
> = {
  bus: {
    label: 'City Bus',
    shortLabel: 'Bus',
    lineCode: 'B1',
    lineName: 'Harbor Surface Bus',
    color: '#22D3EE',
  },
  tram: {
    label: 'Tram / Light Rail',
    shortLabel: 'Tram',
    lineCode: 'T1',
    lineName: 'Civic Light Rail',
    color: '#F59E0B',
  },
};

export const LIVERY_COLORS = [
  { id: 'cyan', label: 'Signal Cyan', hex: '#22D3EE' },
  { id: 'amber', label: 'Tram Amber', hex: '#F59E0B' },
  { id: 'emerald', label: 'Transit Emerald', hex: '#10B981' },
  { id: 'sky', label: 'Harbor Sky', hex: '#38BDF8' },
  { id: 'coral', label: 'Express Coral', hex: '#FB7185' },
];

export const EMBLEM_OPTIONS: Array<{ id: EmblemId; label: string }> = [
  { id: 'diamond', label: 'Interchange' },
  { id: 'arch', label: 'Bridge Arch' },
  { id: 'hexagon', label: 'Metro Node' },
  { id: 'compass', label: 'Grid Compass' },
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
  {
    id: 'cityhopper-micro',
    mode: 'bus',
    name: 'CityHopper Micro',
    tagline: 'Agile neighborhood chain runner',
    capacity: 18,
    speedMult: 1.1,
    maxStops: 8,
    reliability: 96,
    vehicleCost: 190,
  },
  {
    id: 'metrolink-artic',
    mode: 'bus',
    name: 'MetroLink Artic',
    tagline: 'High-capacity articulated workhorse',
    capacity: 42,
    speedMult: 0.85,
    maxStops: 6,
    reliability: 90,
    vehicleCost: 260,
  },
  {
    id: 'swiftcoach-express',
    mode: 'bus',
    name: 'SwiftCoach Express',
    tagline: 'Fast low-stop cross-bridge shuttle',
    capacity: 28,
    speedMult: 1.45,
    maxStops: 3,
    reliability: 82,
    vehicleCost: 290,
  },
  {
    id: 'heritage-streetcar',
    mode: 'tram',
    name: 'Heritage Streetcar',
    tagline: 'Reliable classic urban loop tram',
    capacity: 56,
    speedMult: 0.88,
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
];

export function getVariantById(id: string): VariantDef {
  const found = VEHICLE_VARIANTS.find((v) => v.id === id);
  return found ?? VEHICLE_VARIANTS[0];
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
    durationSec: 25,
    cooldownSec: 70,
    effectKind: 'fleet-surge',
  },
  {
    id: 'kenji-sato',
    name: 'Kenji Sato',
    title: 'Hub Director',
    description: '+110% Hub clearing and freezes overcrowding buildup for 20s.',
    durationSec: 20,
    cooldownSec: 75,
    effectKind: 'hub-lockdown',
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
    description: 'Operate both Bus and Tram corridors in a single city.',
    bonusFarePct: 5,
    blueprintReward: 2,
    condition: { kind: 'unlock-both-modes', target: 1 },
  },
  {
    id: 'multi-city',
    name: 'Regional Charter',
    description: 'Operate active networks in both Vespera Bay and Aurelia Crossing.',
    bonusFarePct: 5,
    blueprintReward: 2,
    condition: { kind: 'cities-active', target: 2 },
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
  concourseScale: 1.56,
  fleetBase: 135,
  fleetScale: 1.58,
  hubBase: 120,
  hubScale: 1.55,
  stationBase: 240,
  stationScale: 1.48,
};
