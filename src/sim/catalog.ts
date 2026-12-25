import type {
  AchievementDef,
  ColorOption,
  ContractDef,
  DayPeriod,
  DispatcherDef,
  EmblemId,
  LineScheduleMatrix,
  MasterplanUpgradeDef,
  MasterplanUpgradeId,
  ScheduleFrequency,
  SchedulePresetId,
  TransitMode,
  VariantDef,
} from './types';

export function roundNiceCost(raw: number): number {
  if (raw <= 0) return 0;
  if (raw < 200) return Math.round(raw / 10) * 10;
  if (raw < 1000) return Math.round(raw / 25) * 25;
  if (raw < 5000) return Math.round(raw / 50) * 50;
  if (raw < 25000) return Math.round(raw / 100) * 100;
  return Math.round(raw / 500) * 500;
}

export const CRISIS_GRACE_SEC = 12;
export const OVERDRAFT_FLOOR = -5000;
export const MIN_STATION_SPACING = 84;
export const CATCHMENT_RADIUS = 175;
export const RELOCATION_COST = 75;
export const NEW_LINE_COST = 600;
export const CORPORATE_SEED_GRANT_AMOUNT = 1500;
export const CORPORATE_SEED_GRANT_MIN_BALANCE = 2500;

export const BASE_LINE_VEHICLE_CAP = 3;
export const MAX_LINE_DEPOT_LEVEL = 5;
export const MAX_LINES_PER_MODE = 12;
export const MAX_LINE_LANE_LEVEL = 3;
export const MAX_LINE_CAPACITY_LEVEL = 8;
export const MAX_DISPATCHER_LEVEL = 5;
export const MAX_STATION_LEVEL = 8;
export const SHARED_CORRIDOR_DISCOUNT = 0.45;
export const MAX_VARIANT_RANK = 5;

export const MAX_DEPOT_LEVEL = 5;
export const DEPOT_BUILD_BASE_COST = 1400;
export const DEPOT_BAY_CAPACITY = [0, 4, 6, 8, 11, 14];
export const DEPOT_UPGRADE_COSTS = [0, 1200, 2800, 6500, 15000];
export const DEPOT_AUTO_REPAIR_SEC = [0, 0, 14, 9, 5, 2.5];
export const DEPOT_TRACK_AUTO_MAINT_LEVEL = 3;

export const MODE_DEPOT_META: Record<
  TransitMode,
  { name: string; shortName: string; baseCost: number; isWaterfront?: boolean }
> = {
  bus: { name: 'Bus Depot', shortName: 'Bus Depot', baseCost: 1100 },
  tram: { name: 'Tram Yard', shortName: 'Tram Yard', baseCost: 1500 },
  ferry: { name: 'Marine Drydock', shortName: 'Drydock', baseCost: 1650, isWaterfront: true },
  cable: { name: 'Cable Car Yard', shortName: 'Cable Yard', baseCost: 1900 },
  metro: { name: 'Metro Rail Yard', shortName: 'Metro Yard', baseCost: 2600 },
  elevated: { name: 'Rail Ops Depot', shortName: 'Rail Depot', baseCost: 2900 },
};

export const AUTO_RECALL_THRESHOLDS = [0, 25, 40, 55] as const;
export const NIGHT_FARE_SURCHARGES = [0, 25, 50, 75] as const;

export const MODE_INFRA_COST_PER_100PX: Record<TransitMode, number> = {
  bus: 30,
  ferry: 40,
  tram: 65,
  cable: 95,
  elevated: 140,
  metro: 185,
};

export const DAY_PERIODS: Array<{ id: DayPeriod; label: string; hours: string }> = [
  { id: 'morning', label: 'Morning', hours: '07–10' },
  { id: 'midday', label: 'Midday', hours: '10–16' },
  { id: 'evening', label: 'Evening', hours: '16–20' },
  { id: 'night', label: 'Night', hours: '20–07' },
];

export const SCHEDULE_FREQUENCIES: Array<{
  value: ScheduleFrequency;
  label: string;
  shortLabel: string;
  speedMult: number;
  wearMult: number;
  regenPerSec: number;
  activeFleetFraction: number;
}> = [
  { value: 0.5, label: 'Low', shortLabel: '35%', speedMult: 0.9, wearMult: 0.55, regenPerSec: 2.2, activeFleetFraction: 0.35 },
  { value: 1.0, label: 'Normal', shortLabel: '65%', speedMult: 1.0, wearMult: 1.0, regenPerSec: 0, activeFleetFraction: 0.65 },
  { value: 1.3, label: 'High', shortLabel: '85%', speedMult: 1.12, wearMult: 1.3, regenPerSec: 0, activeFleetFraction: 0.85 },
  { value: 1.6, label: 'Peak', shortLabel: '100%', speedMult: 1.24, wearMult: 1.65, regenPerSec: 0, activeFleetFraction: 1.0 },
];

export const SCHEDULE_PRESETS: Record<
  SchedulePresetId,
  { label: string; tagline: string; matrix: LineScheduleMatrix }
> = {
  balanced: {
    label: 'Balanced',
    tagline: 'Steady 1.0× frequency across the entire day.',
    matrix: { morning: 1.0, midday: 1.0, evening: 1.0, night: 1.0 },
  },
  'commuter-peak': {
    label: 'Commuter',
    tagline: 'Peak rush bursts, calm night reliability recovery.',
    matrix: { morning: 1.6, midday: 1.0, evening: 1.6, night: 0.5 },
  },
  'night-owl': {
    label: 'Night Owl',
    tagline: 'Low midday, strong evening & night service.',
    matrix: { morning: 1.0, midday: 0.5, evening: 1.3, night: 1.6 },
  },
  'express-surge': {
    label: 'All-Out',
    tagline: 'High throughput all day — watch fleet wear!',
    matrix: { morning: 1.6, midday: 1.3, evening: 1.6, night: 1.0 },
  },
  'gentle-saver': {
    label: 'Saver',
    tagline: 'Restores reliability heavily off-peak.',
    matrix: { morning: 1.0, midday: 0.5, evening: 1.0, night: 0.5 },
  },
};

export const SCHEDULE_PRESET_ORDER: SchedulePresetId[] = [
  'balanced',
  'commuter-peak',
  'night-owl',
  'express-surge',
  'gentle-saver',
];

export function createDefaultScheduleMatrix(): LineScheduleMatrix {
  return { morning: 1.0, midday: 1.0, evening: 1.0, night: 1.0 };
}

export const LANE_TIER_META: Array<{
  tier: number;
  name: string;
  shortName: string;
  delayReduction: number;
  description: string;
  requiresResearch?: boolean;
}> = [
  {
    tier: 0,
    name: 'Mixed Traffic',
    shortName: 'Mixed',
    delayReduction: 0,
    description: 'Shares road lanes with cars; full traffic delays apply.',
  },
  {
    tier: 1,
    name: 'Painted Transit Lane',
    shortName: 'Painted',
    delayReduction: 0.35,
    description: 'Dedicated painted curb lane cuts traffic delays by 35%.',
  },
  {
    tier: 2,
    name: 'Signal Priority',
    shortName: 'Signals',
    delayReduction: 0.7,
    description: 'Automated green-wave intersections cut delays by 70%.',
  },
  {
    tier: 3,
    name: 'Separated Transitway',
    shortName: 'Transitway',
    delayReduction: 1.0,
    description: 'Physically separated guideway — 100% immune to street traffic.',
    requiresResearch: true,
  },
];

export const DAILY_SWEEP_BONUS = {
  cash: 3500,
  bp: 4,
};

export const COMPANY_PRESTIGE_REQ = {
  minCitiesActive: 3,
  minLifetimeRiders: 15_000,
  minLifetimeCash: 60_000,
};

export const GATEWAY_UPGRADE_COSTS = [2500, 7500, 20000, 60000, 150000];
export const GATEWAY_TRANSFER_LIMITS = [0, 3000, 10000, 30000, 90000, 250000];
export const GATEWAY_MAX_LEVEL = 5;

export const MODE_TECH_UNLOCK: Record<TransitMode, { bp: number; cash: number }> = {
  bus: { bp: 0, cash: 0 },
  tram: { bp: 1, cash: 1000 },
  ferry: { bp: 2, cash: 2000 },
  cable: { bp: 2, cash: 2500 },
  metro: { bp: 4, cash: 5000 },
  elevated: { bp: 6, cash: 10000 },
};

export const MODE_BASE_LINE_COST: Record<TransitMode, number> = {
  bus: 600,
  tram: 1000,
  ferry: 1400,
  cable: 1600,
  metro: 2500,
  elevated: 4500,
};

export const MODE_UNLOCK_COST: Record<TransitMode, number> = {
  bus: 0,
  tram: 1000,
  ferry: 2000,
  cable: 2500,
  metro: 5000,
  elevated: 10000,
};

export const MODE_FARE_PRESETS: Record<
  TransitMode,
  {
    prices: number[];
    defaultPrice: number;
  }
> = {
  bus: { prices: [0, 2, 3, 4, 5, 6], defaultPrice: 4 },
  tram: { prices: [0, 4, 5, 6, 8, 10], defaultPrice: 6 },
  ferry: { prices: [0, 5, 6, 8, 10, 12], defaultPrice: 8 },
  cable: { prices: [0, 5, 6, 8, 10, 12], defaultPrice: 8 },
  metro: { prices: [0, 6, 8, 10, 12, 15], defaultPrice: 10 },
  elevated: { prices: [0, 10, 12, 15, 18, 22], defaultPrice: 15 },
};

export function createDefaultModeFarePrices(): Record<TransitMode, number> {
  return {
    bus: MODE_FARE_PRESETS.bus.defaultPrice,
    tram: MODE_FARE_PRESETS.tram.defaultPrice,
    ferry: MODE_FARE_PRESETS.ferry.defaultPrice,
    cable: MODE_FARE_PRESETS.cable.defaultPrice,
    metro: MODE_FARE_PRESETS.metro.defaultPrice,
    elevated: MODE_FARE_PRESETS.elevated.defaultPrice,
  };
}

export const MODE_ORDER: TransitMode[] = [
  'bus',
  'tram',
  'ferry',
  'cable',
  'metro',
  'elevated',
];

// Single unified 12-color swatch palette shared across Company Livery, Lines, and Founding Screen
export const TRANSIT_COLORS: ColorOption[] = [
  { id: 'cyan', label: 'Cyan', hex: '#22D3EE' },
  { id: 'sky', label: 'Sky', hex: '#38BDF8' },
  { id: 'cobalt', label: 'Cobalt', hex: '#60A5FA' },
  { id: 'indigo', label: 'Indigo', hex: '#818CF8' },
  { id: 'violet', label: 'Violet', hex: '#A855F7' },
  { id: 'magenta', label: 'Magenta', hex: '#E879F9' },
  { id: 'rose', label: 'Rose', hex: '#F43F5E' },
  { id: 'coral', label: 'Coral', hex: '#FB7185' },
  { id: 'orange', label: 'Orange', hex: '#FB923C' },
  { id: 'amber', label: 'Amber', hex: '#F59E0B' },
  { id: 'lime', label: 'Lime', hex: '#84CC16' },
  { id: 'emerald', label: 'Emerald', hex: '#10B981' },
];

export const LIVERY_COLORS = TRANSIT_COLORS;
export const LINE_COLOR_PALETTE: string[] = TRANSIT_COLORS.map((c) => c.hex);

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
    isSurfaceRoad: boolean;
    tagline: string;
  }
> = {
  bus: {
    label: 'Bus',
    shortLabel: 'Bus',
    unitPlural: 'buses',
    unitSingular: 'bus',
    codePrefix: 'B',
    lineCode: 'B1',
    lineName: 'B1',
    color: '#22D3EE',
    altColors: ['#22D3EE', '#38BDF8', '#60A5FA', '#10B981'],
    fareBonus: 1.0,
    isSurfaceRoad: true,
    tagline: 'Flexible arterial road buses — affected by street traffic unless given priority lanes.',
  },
  tram: {
    label: 'Tram',
    shortLabel: 'Tram',
    unitPlural: 'trams',
    unitSingular: 'tram',
    codePrefix: 'T',
    lineCode: 'T1',
    lineName: 'T1',
    color: '#F59E0B',
    altColors: ['#F59E0B', '#FB923C', '#84CC16', '#E879F9'],
    fareBonus: 1.35,
    isSurfaceRoad: true,
    tagline: 'High-capacity street rail along boulevards. Priority lanes unlock full speed.',
  },
  ferry: {
    label: 'Ferry',
    shortLabel: 'Ferry',
    unitPlural: 'ferries',
    unitSingular: 'ferry',
    codePrefix: 'F',
    lineCode: 'F1',
    lineName: 'F1',
    color: '#10B981',
    altColors: ['#10B981', '#22D3EE', '#38BDF8', '#84CC16'],
    fareBonus: 1.5,
    isSurfaceRoad: false,
    tagline: 'Waterfront dock shuttles crossing straight over bays and lakes — zero traffic.',
  },
  cable: {
    label: 'Cable Car',
    shortLabel: 'Cable Car',
    unitPlural: 'cabins',
    unitSingular: 'cabin',
    codePrefix: 'C',
    lineCode: 'C1',
    lineName: 'C1',
    color: '#38BDF8',
    altColors: ['#38BDF8', '#818CF8', '#60A5FA', '#22D3EE'],
    fareBonus: 1.45,
    isSurfaceRoad: false,
    tagline: 'Aerial cabins gliding directly over ridges and water — zero traffic.',
  },
  metro: {
    label: 'Metro',
    shortLabel: 'Metro',
    unitPlural: 'trains',
    unitSingular: 'train',
    codePrefix: 'M',
    lineCode: 'M1',
    lineName: 'M1',
    color: '#F43F5E',
    altColors: ['#F43F5E', '#FB7185', '#A855F7', '#F59E0B'],
    fareBonus: 1.9,
    isSurfaceRoad: false,
    tagline: 'Deep underground rapid lines completely immune to street traffic.',
  },
  elevated: {
    label: 'Elevated Rail',
    shortLabel: 'Elevated Rail',
    unitPlural: 'trains',
    unitSingular: 'train',
    codePrefix: 'R',
    lineCode: 'R1',
    lineName: 'R1',
    color: '#E879F9',
    altColors: ['#E879F9', '#A855F7', '#818CF8', '#FB7185'],
    fareBonus: 2.8,
    isSurfaceRoad: false,
    tagline: 'Grade-separated viaduct & high-speed express rail — zero traffic.',
  },
};

export const EMBLEM_OPTIONS: Array<{ id: EmblemId; label: string }> = [
  { id: 'compass', label: 'Compass' },
  { id: 'tram', label: 'Express Rail' },
  { id: 'anchor', label: 'Harbor Line' },
  { id: 'crown', label: 'Metro Crown' },
  { id: 'flame', label: 'Rapid Pulse' },
  { id: 'navigation', label: 'Vector' },
];

export const COMPANY_NAME_PREFIXES = [
  'Northstar', 'Meridian', 'Vespera', 'Helios', 'Harborline', 'Alpenway',
  'Solstice', 'Azure', 'Compass', 'Ironbridge', 'Crestline', 'Civic',
  'Bluewater', 'Aurora', 'Summit', 'Crossroads', 'Keystone', 'Horizon',
  'Beacon', 'Starlight', 'Coastline', 'Veridian',
];

export const COMPANY_NAME_SUFFIXES = [
  'Transit Co.', 'Civic Lines', 'Metro Works', 'Urban Rail', 'Mobility',
  'Transit', 'Network', 'Express', 'Transport Group', 'Commuter Co.',
  'Railways', 'Waylines', 'Transit Auth.', 'Corridors',
];

export const COMPANY_NAME_PRESETS = [
  'Northstar Transit Co.',
  'Meridian Civic Lines',
  'Vespera Metro Works',
  'Helios Urban Rail',
  'Harborline Mobility',
  'Alpenway Transit',
  'Bluewater Waylines',
  'Solstice Express',
  'Ironbridge Rail',
  'Aurora Commuter Co.',
  'Summit Transport Group',
  'Crestline Transit Auth.',
  'Veridian Urban Rail',
  'Compass Civic Lines',
  'Horizon Mobility',
  'Beacon Metro Works',
  'Coastline Express',
  'Starlight Transit',
];

export function generateRandomIdentity(): {
  name: string;
  emblem: EmblemId;
  liveryColor: string;
} {
  const usePreset = Math.random() < 0.35;
  const name = usePreset
    ? COMPANY_NAME_PRESETS[Math.floor(Math.random() * COMPANY_NAME_PRESETS.length)]
    : `${COMPANY_NAME_PREFIXES[Math.floor(Math.random() * COMPANY_NAME_PREFIXES.length)]} ${
        COMPANY_NAME_SUFFIXES[Math.floor(Math.random() * COMPANY_NAME_SUFFIXES.length)]
      }`;
  const emblem = EMBLEM_OPTIONS[Math.floor(Math.random() * EMBLEM_OPTIONS.length)].id;
  const liveryColor = TRANSIT_COLORS[Math.floor(Math.random() * TRANSIT_COLORS.length)].hex;
  return { name, emblem, liveryColor };
}

export const VEHICLE_VARIANTS: VariantDef[] = [
  // Bus (4 distinct roles: High-Stop Local / Bulk Articulated / Express EV / BRT Flagship)
  {
    id: 'solaris-urbino-12',
    mode: 'bus',
    manufacturer: 'Solaris',
    name: 'Solaris Urbino 12',
    tagline: 'Agile low-floor high-stop city bus',
    capacity: 36,
    speedMult: 1.12,
    maxStops: 8,
    reliability: 97,
    vehicleCost: 480,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'mercedes-citaro-g',
    mode: 'bus',
    manufacturer: 'Mercedes-Benz',
    name: 'Mercedes-Benz Citaro G',
    tagline: 'High-capacity articulated workhorse',
    capacity: 70,
    speedMult: 0.88,
    maxStops: 6,
    reliability: 93,
    vehicleCost: 760,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'volvo-7900e',
    mode: 'bus',
    manufacturer: 'Volvo',
    name: 'Volvo 7900 Electric',
    tagline: 'Fast zero-emission express shuttle',
    capacity: 48,
    speedMult: 1.42,
    maxStops: 4,
    reliability: 95,
    vehicleCost: 1050,
    starterUnlocked: false,
    unlockBlueprints: 1,
    unlockCash: 1200,
  },
  {
    id: 'hess-lightram-25',
    mode: 'bus',
    manufacturer: 'HESS',
    name: 'Hess lighTram 25',
    tagline: 'Bi-articulated Swiss BRT flagship',
    capacity: 96,
    speedMult: 0.96,
    maxStops: 5,
    reliability: 89,
    vehicleCost: 1600,
    starterUnlocked: false,
    unlockBlueprints: 2,
    unlockCash: 2400,
  },

  // Tram / Light Rail
  {
    id: 'stadler-tina',
    mode: 'tram',
    manufacturer: 'Stadler',
    name: 'Stadler TINA',
    tagline: 'Reliable long-route Swiss local tram',
    capacity: 80,
    speedMult: 0.96,
    maxStops: 7,
    reliability: 98,
    vehicleCost: 980,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'siemens-avenio',
    mode: 'tram',
    manufacturer: 'Siemens',
    name: 'Siemens Avenio',
    tagline: 'Agile urban light rail cruiser',
    capacity: 68,
    speedMult: 1.24,
    maxStops: 5,
    reliability: 94,
    vehicleCost: 1200,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'alstom-citadis-x05',
    mode: 'tram',
    manufacturer: 'Alstom',
    name: 'Alstom Citadis X05',
    tagline: 'Heavy-volume boulevard tramway',
    capacity: 120,
    speedMult: 1.04,
    maxStops: 5,
    reliability: 92,
    vehicleCost: 1800,
    starterUnlocked: false,
    unlockBlueprints: 2,
    unlockCash: 2200,
  },
  {
    id: 'bombardier-flexity',
    mode: 'tram',
    manufacturer: 'Bombardier',
    name: 'Flexity Swift',
    tagline: 'High-speed arterial light-rail express',
    capacity: 92,
    speedMult: 1.48,
    maxStops: 4,
    reliability: 88,
    vehicleCost: 2300,
    starterUnlocked: false,
    unlockBlueprints: 3,
    unlockCash: 3800,
  },

  // Ferry
  {
    id: 'damen-waterbus',
    mode: 'ferry',
    manufacturer: 'Damen',
    name: 'Damen Waterbus 2407',
    tagline: 'Nimble multi-pier harbor commuter boat',
    capacity: 65,
    speedMult: 1.08,
    maxStops: 6,
    reliability: 96,
    vehicleCost: 1150,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'incat-commuter',
    mode: 'ferry',
    manufacturer: 'Incat',
    name: 'Incat Commuter Cat',
    tagline: 'Wide-deck twin-hull bay carrier',
    capacity: 130,
    speedMult: 0.84,
    maxStops: 4,
    reliability: 94,
    vehicleCost: 1550,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'candela-p12',
    mode: 'ferry',
    manufacturer: 'Candela',
    name: 'Candela P-12 Hydrofoil',
    tagline: 'Electric foiling wake-free express',
    capacity: 82,
    speedMult: 1.58,
    maxStops: 3,
    reliability: 89,
    vehicleCost: 2400,
    starterUnlocked: false,
    unlockBlueprints: 2,
    unlockCash: 2800,
  },
  {
    id: 'austal-fast-48',
    mode: 'ferry',
    manufacturer: 'Austal',
    name: 'Austal Fast Pax 48',
    tagline: 'Heavy ocean-grade passenger ferry',
    capacity: 185,
    speedMult: 1.24,
    maxStops: 4,
    reliability: 91,
    vehicleCost: 3400,
    starterUnlocked: false,
    unlockBlueprints: 3,
    unlockCash: 4600,
  },

  // Cable Car
  {
    id: 'doppelmayr-dline',
    mode: 'cable',
    manufacturer: 'Doppelmayr',
    name: 'Doppelmayr D-Line 10',
    tagline: 'Precision multi-stop urban gondola',
    capacity: 52,
    speedMult: 1.06,
    maxStops: 6,
    reliability: 98,
    vehicleCost: 1100,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'garaventa-cabrio',
    mode: 'cable',
    manufacturer: 'Garaventa',
    name: 'Garaventa CabriO',
    tagline: 'Open-top double-deck alpine tramway',
    capacity: 96,
    speedMult: 0.9,
    maxStops: 3,
    reliability: 96,
    vehicleCost: 1500,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'doppelmayr-3s',
    mode: 'cable',
    manufacturer: 'Doppelmayr',
    name: 'Doppelmayr 3S Tri-Cable',
    tagline: 'All-weather high-speed span shuttle',
    capacity: 74,
    speedMult: 1.5,
    maxStops: 3,
    reliability: 94,
    vehicleCost: 2200,
    starterUnlocked: false,
    unlockBlueprints: 2,
    unlockCash: 2600,
  },
  {
    id: 'leitner-symphony',
    mode: 'cable',
    manufacturer: 'Leitner',
    name: 'Leitner Symphony Pro',
    tagline: 'Panoramic flagship mountain ropeway',
    capacity: 124,
    speedMult: 1.28,
    maxStops: 4,
    reliability: 92,
    vehicleCost: 3000,
    starterUnlocked: false,
    unlockBlueprints: 3,
    unlockCash: 4200,
  },

  // Underground Metro
  {
    id: 'siemens-inspiro',
    mode: 'metro',
    manufacturer: 'Siemens',
    name: 'Siemens Inspiro 4',
    tagline: 'High-stop rapid urban subway consist',
    capacity: 145,
    speedMult: 1.16,
    maxStops: 8,
    reliability: 97,
    vehicleCost: 2000,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'alstom-metropolis',
    mode: 'metro',
    manufacturer: 'Alstom',
    name: 'Alstom Metropolis 6',
    tagline: 'High-density trunk-line metro train',
    capacity: 230,
    speedMult: 0.94,
    maxStops: 5,
    reliability: 93,
    vehicleCost: 2650,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'hitachi-cbtc',
    mode: 'metro',
    manufacturer: 'Hitachi Rail',
    name: 'Hitachi Automated Metro',
    tagline: 'Driverless tight-headway tube express',
    capacity: 185,
    speedMult: 1.55,
    maxStops: 4,
    reliability: 94,
    vehicleCost: 3650,
    starterUnlocked: false,
    unlockBlueprints: 3,
    unlockCash: 4800,
  },
  {
    id: 'crrc-cetrovo',
    mode: 'metro',
    manufacturer: 'CRRC',
    name: 'CRRC Cetrovo Carbon',
    tagline: 'Carbon-body high-volume metro flagship',
    capacity: 275,
    speedMult: 1.38,
    maxStops: 5,
    reliability: 90,
    vehicleCost: 4950,
    starterUnlocked: false,
    unlockBlueprints: 4,
    unlockCash: 7500,
  },

  // Elevated / Express Rail
  {
    id: 'stadler-flirt',
    mode: 'elevated',
    manufacturer: 'Stadler',
    name: 'Stadler FLIRT 200',
    tagline: 'Long-reach regional viaduct train',
    capacity: 220,
    speedMult: 1.32,
    maxStops: 7,
    reliability: 97,
    vehicleCost: 3400,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'stadler-kiss',
    mode: 'elevated',
    manufacturer: 'Stadler',
    name: 'Stadler KISS Bi-Level',
    tagline: 'Double-deck commuter rail powerhouse',
    capacity: 340,
    speedMult: 1.08,
    maxStops: 5,
    reliability: 94,
    vehicleCost: 4400,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'shinkansen-n700s',
    mode: 'elevated',
    manufacturer: 'JR Central / Hitachi',
    name: 'Shinkansen N700S',
    tagline: 'Aerodynamic intercity express bullet',
    capacity: 380,
    speedMult: 1.82,
    maxStops: 4,
    reliability: 93,
    vehicleCost: 6800,
    starterUnlocked: false,
    unlockBlueprints: 4,
    unlockCash: 8500,
  },
  {
    id: 'jr-l0-maglev',
    mode: 'elevated',
    manufacturer: 'JR Central',
    name: 'JR Central L0 Maglev',
    tagline: 'Superconducting point-to-point flagship',
    capacity: 520,
    speedMult: 2.2,
    maxStops: 3,
    reliability: 90,
    vehicleCost: 10500,
    starterUnlocked: false,
    unlockBlueprints: 6,
    unlockCash: 16000,
  },
];

export function getVariantById(id: string): VariantDef {
  return VEHICLE_VARIANTS.find((v) => v.id === id) ?? VEHICLE_VARIANTS[0];
}

export function getVariantsForMode(mode: TransitMode): VariantDef[] {
  return VEHICLE_VARIANTS.filter((v) => v.mode === mode);
}

export function getStarterUnlockedVariantIds(): string[] {
  return VEHICLE_VARIANTS.filter((v) => v.starterUnlocked).map((v) => v.id);
}

export function getVariantUpgradeCost(v: VariantDef, currentRank: number): number {
  return roundNiceCost(v.vehicleCost * 1.4 * Math.pow(1.65, currentRank));
}

export const DISPATCHERS: DispatcherDef[] = [
  {
    id: 'marta-vance',
    name: 'Marta Vance',
    title: 'Corridor Chief',
    description: '+80% fleet speed and -50% stop dwell time for 25s.',
    passiveLabel: 'Line: +20% speed · -15% dwell',
    durationSec: 25,
    cooldownSec: 70,
    hireCost: 600,
    upgradeBaseCost: 500,
    effectKind: 'fleet-surge',
  },
  {
    id: 'kenji-sato',
    name: 'Kenji Sato',
    title: 'Hub Director',
    description: '+100% Hub clearing and freezes overcrowding buildup for 20s.',
    passiveLabel: 'Hub: +30% clear & +25% cap · Line: +25% transfer',
    durationSec: 20,
    cooldownSec: 75,
    hireCost: 1200,
    upgradeBaseCost: 900,
    effectKind: 'hub-lockdown',
  },
  {
    id: 'elena-rostova',
    name: 'Elena Rostova',
    title: 'Fleet Engineer',
    description: 'Instantly repairs all stalled units + zero breakdowns for 35s.',
    passiveLabel: 'Line: -50% wear & auto-repair',
    durationSec: 35,
    cooldownSec: 80,
    hireCost: 1800,
    upgradeBaseCost: 1200,
    effectKind: 'fleet-repair-shield',
  },
  {
    id: 'devon-brooks',
    name: 'Devon Brooks',
    title: 'Revenue Director',
    description: '+60% fare yield and 2x Interchange transfer bonus for 25s.',
    passiveLabel: 'Line: +25% fares · Hub: +20% transfer bonus',
    durationSec: 25,
    cooldownSec: 85,
    hireCost: 2500,
    upgradeBaseCost: 1600,
    effectKind: 'fare-audit',
  },
  {
    id: 'henrik-lind',
    name: 'Henrik Lind',
    title: 'Depot Chief',
    description: 'Instant fleet overhaul: repairs all stalled units, 100% reliability & +25% speed with zero wear for 25s.',
    passiveLabel: 'Depot/Hub: +2 bays & +35% faster auto-repairs/lv',
    durationSec: 25,
    cooldownSec: 75,
    hireCost: 1500,
    upgradeBaseCost: 2200,
    effectKind: 'depot-overhaul',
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
    description: 'Evening festival crowds surge across the district. +40% local demand, +30% city fares.',
    demandMult: 1.4,
    fareMult: 1.3,
    durationSec: 45,
    rewardCashBase: 600,
    rewardBlueprints: 1,
  },
  {
    id: 'ev-tech-summit',
    title: 'Civic Tech Summit',
    description: 'Visiting delegates pack transit corridors. +30% local demand, +50% fare yield.',
    demandMult: 1.3,
    fareMult: 1.5,
    durationSec: 40,
    rewardCashBase: 800,
    rewardBlueprints: 1,
  },
  {
    id: 'ev-city-marathon',
    title: 'Metro Half-Marathon',
    description: 'Road runners fill morning trains. +50% local demand, +40% city fares during the race.',
    demandMult: 1.5,
    fareMult: 1.4,
    durationSec: 50,
    rewardCashBase: 750,
    rewardBlueprints: 1,
  },
  {
    id: 'ev-heritage-parade',
    title: 'Heritage Transit Parade',
    description: 'Citizens celebrate public rail history. +25% local demand, +40% bonus fares city-wide.',
    demandMult: 1.25,
    fareMult: 1.4,
    durationSec: 45,
    rewardCashBase: 650,
    rewardBlueprints: 1,
  },
];

export const MASTERPLAN_UPGRADES: MasterplanUpgradeDef[] = [
  // Branch 1: Operations & Capacity
  {
    id: 'platform-cap',
    branch: 'operations',
    tier: 1,
    prereqIds: [],
    name: 'Deep Platforms',
    description: 'Permanently expands station capacity across all cities.',
    maxRank: 6,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+20% Cap',
  },
  {
    id: 'fleet-speed',
    branch: 'operations',
    tier: 1,
    prereqIds: [],
    name: 'Signal Priority',
    description: 'Automated green-wave timing boosts all vehicle speeds.',
    maxRank: 6,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+15% Speed',
  },
  {
    id: 'dedicated-lanes',
    branch: 'operations',
    tier: 1,
    prereqIds: [],
    name: 'Dedicated Transitways',
    description: 'Cuts city road traffic worldwide and unlocks Tier 3 Separated Transitways (100% traffic-immune) on Bus & Tram lines.',
    maxRank: 4,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '-15% Traffic',
  },
  {
    id: 'hub-clearing',
    branch: 'operations',
    tier: 2,
    prereqIds: ['platform-cap'],
    name: 'Contactless Gates',
    description: 'Accelerates Central Interchange clearing rates worldwide.',
    maxRank: 6,
    baseCost: 2,
    costStep: 1,
    perRankLabel: '+20% Hub',
  },
  {
    id: 'unit-capacity',
    branch: 'operations',
    tier: 1,
    prereqIds: [],
    name: 'High-Density Interiors',
    description: 'Increases passenger capacity on every transit vehicle across all cities (replaces per-line capacity upgrades).',
    maxRank: 6,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+15% Unit Cap',
  },
  {
    id: 'line-fleet-cap',
    branch: 'operations',
    tier: 2,
    prereqIds: ['fleet-speed'],
    name: 'Fleet Dispatch Slots',
    description: 'Raises the maximum vehicle cap per line and adds +2 bays to every mode Depot.',
    maxRank: 4,
    baseCost: 2,
    costStep: 2,
    perRankLabel: '+1 Unit/Line · +2 Bays',
  },
  {
    id: 'dispatch-overdrive',
    branch: 'operations',
    tier: 2,
    prereqIds: ['fleet-speed'],
    name: 'Dispatch Overdrive',
    description: 'Raises Hold-to-Boost ceiling and expands boost battery reserves.',
    maxRank: 4,
    baseCost: 2,
    costStep: 2,
    perRankLabel: '+50% Max Boost',
  },
  {
    id: 'interchange-flow',
    branch: 'operations',
    tier: 3,
    prereqIds: ['hub-clearing'],
    name: 'Seamless Transfers',
    description: 'Amplifies rider unloading & fare bonus at shared Interchange stops.',
    maxRank: 5,
    baseCost: 3,
    costStep: 2,
    perRankLabel: '+20% Transfers',
  },
  {
    id: 'express-routing',
    branch: 'operations',
    tier: 3,
    prereqIds: ['line-fleet-cap'],
    name: 'Express Viaducts',
    description: 'Boosts fare yield & speed on Metro & Elevated Rail corridors.',
    maxRank: 5,
    baseCost: 3,
    costStep: 2,
    perRankLabel: '+15% Rapid',
  },
  {
    id: 'night-shift',
    branch: 'operations',
    tier: 3,
    prereqIds: ['platform-cap'],
    name: 'Night-Shift Staff',
    description: 'Boosts safe offline earnings rate across all cities.',
    maxRank: 6,
    baseCost: 2,
    costStep: 1,
    perRankLabel: '+15% Offline',
  },
  {
    id: 'offline-cap',
    branch: 'operations',
    tier: 2,
    prereqIds: ['platform-cap'],
    name: 'Offline Vault Cap',
    description: 'Expands maximum offline earnings window: 2h → 6h → 12h → 24h → Unlimited.',
    maxRank: 4,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '2h→6h→12h→24h→∞',
  },

  // Branch 2: Civic & Global Expansion
  {
    id: 'civic-charter',
    branch: 'civic',
    tier: 1,
    prereqIds: [],
    name: 'Civic Charter',
    description: 'Raises base fare yield worldwide and boosts baseline Commuter Happiness.',
    maxRank: 6,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+10% Fares',
  },
  {
    id: 'drone-radar',
    branch: 'civic',
    tier: 1,
    prereqIds: [],
    name: 'Airspace Radar',
    description: 'Increases aerial courier drone frequency & payout.',
    maxRank: 5,
    baseCost: 1,
    costStep: 1,
    perRankLabel: '+25% Drones',
  },
  {
    id: 'tourism-promo',
    branch: 'civic',
    tier: 2,
    prereqIds: ['civic-charter'],
    name: 'Tourism Promotion',
    description: 'Boosts Population growth & International Gateway tourism index.',
    maxRank: 5,
    baseCost: 2,
    costStep: 2,
    perRankLabel: '+25% Growth',
  },
  {
    id: 'treasury-clearing',
    branch: 'civic',
    tier: 2,
    prereqIds: ['civic-charter'],
    name: 'Inter-City Clearing',
    description: 'Expands money transfer limits through International Gateways.',
    maxRank: 4,
    baseCost: 2,
    costStep: 2,
    perRankLabel: '+50% Wire Cap',
  },
  {
    id: 'charter-prestige',
    branch: 'civic',
    tier: 3,
    prereqIds: ['tourism-promo'],
    name: 'Company Prestige Yield',
    description: 'Increases permanent Blueprints earned from Whole-Company Prestige resets.',
    maxRank: 4,
    baseCost: 3,
    costStep: 2,
    perRankLabel: '+25% Prestige BP',
  },
];

export function createEmptyMasterplanRanks(): Record<MasterplanUpgradeId, number> {
  return {
    'platform-cap': 0,
    'fleet-speed': 0,
    'unit-capacity': 0,
    'line-fleet-cap': 0,
    'hub-clearing': 0,
    'interchange-flow': 0,
    'express-routing': 0,
    'dedicated-lanes': 0,
    'dispatch-overdrive': 0,
    'night-shift': 0,
    'offline-cap': 0,
    'civic-charter': 0,
    'drone-radar': 0,
    'tourism-promo': 0,
    'treasury-clearing': 0,
    'charter-prestige': 0,
  };
}

/** Offline earnings time caps by Research rank of 'offline-cap': 2h -> 6h -> 12h -> 24h -> Unlimited (null). */
export const OFFLINE_CAP_TIERS_SEC: Array<number | null> = [
  2 * 3600,
  6 * 3600,
  12 * 3600,
  24 * 3600,
  null,
];

export function getMasterplanCost(def: MasterplanUpgradeDef, currentRank: number): number {
  return def.baseCost + currentRank * def.costStep;
}

export const CONTRACT_TEMPLATES: ContractDef[] = [
  // Easy daily tier
  {
    id: 'ct-easy-upgrades',
    kind: 'upgrades',
    tier: 'easy',
    title: 'Pipeline Tune-Up',
    description: 'Buy 5 upgrades (Station Capacity, Fleet Speed, Hub Clearing, or line upgrades).',
    target: 5,
    rewardCash: 900,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-easy-vehicles',
    kind: 'vehicles',
    tier: 'easy',
    title: 'Rolling Stock Push',
    description: 'Deploy 2 additional vehicles onto active lines.',
    target: 2,
    rewardCash: 1000,
    rewardBlueprints: 1,
  },
  // Standard daily tier
  {
    id: 'ct-std-stations',
    kind: 'stations',
    tier: 'standard',
    title: 'District Expansion',
    description: 'Construct 2 new stations inside unlocked districts.',
    target: 2,
    rewardCash: 1500,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-std-drones',
    kind: 'drones',
    tier: 'standard',
    title: 'Airspace Patrol',
    description: 'Intercept 3 courier or golden drones flying overhead.',
    target: 3,
    rewardCash: 1400,
    rewardBlueprints: 1,
  },
  // Hard daily tier
  {
    id: 'ct-hard-riders',
    kind: 'riders',
    tier: 'hard',
    title: 'Peak Commute Surge',
    description: 'Carry 1,200 riders in your active city today.',
    target: 1200,
    rewardCash: 2400,
    rewardBlueprints: 2,
  },
  {
    id: 'ct-hard-morale',
    kind: 'morale',
    tier: 'hard',
    title: 'Public Confidence',
    description: 'Lift Commuter Happiness to 86% or higher.',
    target: 86,
    rewardCash: 2200,
    rewardBlueprints: 2,
  },
  // Major daily tier
  {
    id: 'ct-major-riders',
    kind: 'riders',
    tier: 'major',
    title: 'Metropolitan Mandate',
    description: 'Move 3,000 riders across your active city network.',
    target: 3000,
    rewardCash: 4200,
    rewardBlueprints: 3,
  },
  {
    id: 'ct-major-upgrades',
    kind: 'upgrades',
    tier: 'major',
    title: 'Capital Works Program',
    description: 'Complete 12 upgrades across stations, fleet, hub, or lines.',
    target: 12,
    rewardCash: 3800,
    rewardBlueprints: 3,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'passenger-empire',
    name: 'Passenger Empire',
    description: 'Carry cumulative riders across all cities in your company.',
    conditionKind: 'total-riders',
    tiers: [
      { target: 2500, bonusFarePct: 3, blueprintReward: 1, label: 'I' },
      { target: 15000, bonusFarePct: 5, blueprintReward: 2, label: 'II' },
      { target: 75000, bonusFarePct: 7, blueprintReward: 3, label: 'III' },
      { target: 250000, bonusFarePct: 10, blueprintReward: 4, label: 'IV' },
      { target: 1000000, bonusFarePct: 15, blueprintReward: 6, label: 'V' },
    ],
  },
  {
    id: 'network-architect',
    name: 'Network Architect',
    description: 'Construct new stations across all cities.',
    conditionKind: 'stations-placed',
    tiers: [
      { target: 8, bonusFarePct: 2, blueprintReward: 1, label: 'I' },
      { target: 20, bonusFarePct: 4, blueprintReward: 2, label: 'II' },
      { target: 40, bonusFarePct: 6, blueprintReward: 3, label: 'III' },
      { target: 75, bonusFarePct: 8, blueprintReward: 4, label: 'IV' },
      { target: 120, bonusFarePct: 12, blueprintReward: 6, label: 'V' },
    ],
  },
  {
    id: 'sky-sentinel',
    name: 'Sky Sentinel',
    description: 'Intercept aerial courier and golden drones.',
    conditionKind: 'drones-collected',
    tiers: [
      { target: 10, bonusFarePct: 2, blueprintReward: 1, label: 'I' },
      { target: 30, bonusFarePct: 3, blueprintReward: 2, label: 'II' },
      { target: 75, bonusFarePct: 5, blueprintReward: 3, label: 'III' },
      { target: 150, bonusFarePct: 7, blueprintReward: 4, label: 'IV' },
      { target: 300, bonusFarePct: 10, blueprintReward: 5, label: 'V' },
    ],
  },
  {
    id: 'multi-modal-maestro',
    name: 'Multi-Modal Maestro',
    description: 'Operate distinct transit modes inside a single city.',
    conditionKind: 'modes-in-city',
    tiers: [
      { target: 2, bonusFarePct: 3, blueprintReward: 1, label: 'I' },
      { target: 3, bonusFarePct: 4, blueprintReward: 2, label: 'II' },
      { target: 4, bonusFarePct: 6, blueprintReward: 3, label: 'III' },
      { target: 5, bonusFarePct: 8, blueprintReward: 4, label: 'IV' },
      { target: 6, bonusFarePct: 12, blueprintReward: 6, label: 'V' },
    ],
  },
  {
    id: 'interchange-architect',
    name: 'Interchange Architect',
    description: 'Connect multiple lines through one shared station.',
    conditionKind: 'interchange-count',
    tiers: [
      { target: 2, bonusFarePct: 2, blueprintReward: 1, label: 'I' },
      { target: 3, bonusFarePct: 4, blueprintReward: 2, label: 'II' },
      { target: 4, bonusFarePct: 6, blueprintReward: 3, label: 'III' },
      { target: 5, bonusFarePct: 8, blueprintReward: 4, label: 'IV' },
      { target: 6, bonusFarePct: 12, blueprintReward: 5, label: 'V' },
    ],
  },
  {
    id: 'continental-network',
    name: 'Continental Network',
    description: 'Upgrade International Gateways across all 3 cities.',
    conditionKind: 'gateway-levels',
    tiers: [
      { target: 1, bonusFarePct: 3, blueprintReward: 1, label: 'I' },
      { target: 3, bonusFarePct: 5, blueprintReward: 2, label: 'II' },
      { target: 6, bonusFarePct: 8, blueprintReward: 3, label: 'III' },
      { target: 10, bonusFarePct: 10, blueprintReward: 4, label: 'IV' },
      { target: 15, bonusFarePct: 15, blueprintReward: 6, label: 'V' },
    ],
  },
  {
    id: 'master-operator',
    name: 'Master Operator',
    description: 'Complete Whole-Company Prestige cycles.',
    conditionKind: 'prestige-count',
    tiers: [
      { target: 1, bonusFarePct: 5, blueprintReward: 2, label: 'I' },
      { target: 2, bonusFarePct: 7, blueprintReward: 3, label: 'II' },
      { target: 3, bonusFarePct: 10, blueprintReward: 4, label: 'III' },
      { target: 5, bonusFarePct: 14, blueprintReward: 5, label: 'IV' },
      { target: 10, bonusFarePct: 20, blueprintReward: 8, label: 'V' },
    ],
  },
  {
    id: 'civic-contractor',
    name: 'Civic Contractor',
    description: 'Claim Daily Contracts across all cities.',
    conditionKind: 'daily-contracts',
    tiers: [
      { target: 4, bonusFarePct: 2, blueprintReward: 1, label: 'I' },
      { target: 12, bonusFarePct: 4, blueprintReward: 2, label: 'II' },
      { target: 28, bonusFarePct: 6, blueprintReward: 3, label: 'III' },
      { target: 60, bonusFarePct: 8, blueprintReward: 4, label: 'IV' },
      { target: 120, bonusFarePct: 12, blueprintReward: 6, label: 'V' },
    ],
  },
];

export const UPGRADE_COSTS = {
  concourseBase: 300,
  concourseScale: 1.58,
  fleetBase: 350,
  fleetScale: 1.62,
  hubBase: 300,
  hubScale: 1.58,
  stationBase: 300,
  stationScale: 1.38,
};
