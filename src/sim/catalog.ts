import type {
  AchievementDef,
  ColorOption,
  ContractDef,
  DispatcherDef,
  EmblemId,
  FareClass,
  MasterplanUpgradeDef,
  MasterplanUpgradeId,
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
export const MAX_LINE_LANE_LEVEL = 4;
export const MAX_LINE_CAPACITY_LEVEL = 8;
export const MAX_DISPATCHER_LEVEL = 5;
export const MAX_INTERCHANGE_LEVEL = 5;
export const VEHICLE_COST_SCALE = 1.4;
export const MAX_VARIANT_RANK = 5;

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

/** @deprecated Kept for legacy save migration only. */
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
    demandMult: 1.25,
    moraleDriftPerSec: 0.1,
    summary: 'Legacy',
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    shortLabel: 'Std',
    fareMult: 1.0,
    demandMult: 1.0,
    moraleDriftPerSec: 0,
    summary: 'Legacy',
  },
  executive: {
    id: 'executive',
    label: 'Executive',
    shortLabel: 'Exec',
    fareMult: 1.5,
    demandMult: 0.8,
    moraleDriftPerSec: -0.05,
    summary: 'Legacy',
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
  // Bus (4 real-world models: 2 starters, 2 BP+Cash unlocks)
  {
    id: 'solaris-urbino-12',
    mode: 'bus',
    manufacturer: 'Solaris',
    name: 'Solaris Urbino 12',
    tagline: 'Agile low-floor European city bus',
    capacity: 22,
    speedMult: 1.08,
    maxStops: 8,
    reliability: 96,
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
    capacity: 44,
    speedMult: 0.9,
    maxStops: 6,
    reliability: 92,
    vehicleCost: 720,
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
    capacity: 34,
    speedMult: 1.38,
    maxStops: 4,
    reliability: 94,
    vehicleCost: 980,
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
    capacity: 68,
    speedMult: 0.96,
    maxStops: 5,
    reliability: 91,
    vehicleCost: 1450,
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
    tagline: 'Whisper-quiet low-floor Swiss tram',
    capacity: 58,
    speedMult: 0.95,
    maxStops: 6,
    reliability: 97,
    vehicleCost: 950,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'siemens-avenio',
    mode: 'tram',
    manufacturer: 'Siemens',
    name: 'Siemens Avenio',
    tagline: 'Balanced multi-section urban light rail',
    capacity: 50,
    speedMult: 1.18,
    maxStops: 5,
    reliability: 93,
    vehicleCost: 1150,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'alstom-citadis-x05',
    mode: 'tram',
    manufacturer: 'Alstom',
    name: 'Alstom Citadis X05',
    tagline: 'High-volume boulevard tramway flagship',
    capacity: 84,
    speedMult: 1.12,
    maxStops: 5,
    reliability: 92,
    vehicleCost: 1650,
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
    capacity: 72,
    speedMult: 1.44,
    maxStops: 4,
    reliability: 89,
    vehicleCost: 2100,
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
    tagline: 'Nimble aluminum harbor commuter boat',
    capacity: 46,
    speedMult: 1.06,
    maxStops: 5,
    reliability: 95,
    vehicleCost: 1100,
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
    capacity: 86,
    speedMult: 0.86,
    maxStops: 4,
    reliability: 93,
    vehicleCost: 1450,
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
    capacity: 58,
    speedMult: 1.54,
    maxStops: 3,
    reliability: 90,
    vehicleCost: 2200,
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
    capacity: 124,
    speedMult: 1.32,
    maxStops: 4,
    reliability: 92,
    vehicleCost: 3100,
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
    tagline: 'Precision continuous urban gondola',
    capacity: 38,
    speedMult: 1.05,
    maxStops: 5,
    reliability: 98,
    vehicleCost: 1050,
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
    capacity: 68,
    speedMult: 0.94,
    maxStops: 3,
    reliability: 96,
    vehicleCost: 1400,
    starterUnlocked: true,
    unlockBlueprints: 0,
    unlockCash: 0,
  },
  {
    id: 'doppelmayr-3s',
    mode: 'cable',
    manufacturer: 'Doppelmayr',
    name: 'Doppelmayr 3S Tri-Cable',
    tagline: 'All-weather high-wind span shuttle',
    capacity: 54,
    speedMult: 1.48,
    maxStops: 3,
    reliability: 95,
    vehicleCost: 2050,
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
    capacity: 86,
    speedMult: 1.36,
    maxStops: 4,
    reliability: 94,
    vehicleCost: 2800,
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
    tagline: 'Lightweight rapid subway consist',
    capacity: 98,
    speedMult: 1.16,
    maxStops: 7,
    reliability: 96,
    vehicleCost: 1900,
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
    capacity: 165,
    speedMult: 0.96,
    maxStops: 5,
    reliability: 93,
    vehicleCost: 2450,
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
    capacity: 136,
    speedMult: 1.52,
    maxStops: 4,
    reliability: 95,
    vehicleCost: 3400,
    starterUnlocked: false,
    unlockBlueprints: 3,
    unlockCash: 4800,
  },
  {
    id: 'crrc-cetrovo',
    mode: 'metro',
    manufacturer: 'CRRC',
    name: 'CRRC Cetrovo Carbon',
    tagline: 'Carbon-body next-gen metro flagship',
    capacity: 192,
    speedMult: 1.45,
    maxStops: 5,
    reliability: 94,
    vehicleCost: 4600,
    starterUnlocked: false,
    unlockBlueprints: 4,
    unlockCash: 7500,
  },

  // Elevated / Express Rail (Merged Rail + HSR + Maglev)
  {
    id: 'stadler-flirt',
    mode: 'elevated',
    manufacturer: 'Stadler',
    name: 'Stadler FLIRT 200',
    tagline: 'Fast electric regional viaduct train',
    capacity: 160,
    speedMult: 1.32,
    maxStops: 6,
    reliability: 96,
    vehicleCost: 3200,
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
    capacity: 245,
    speedMult: 1.12,
    maxStops: 5,
    reliability: 94,
    vehicleCost: 4100,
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
    capacity: 290,
    speedMult: 1.78,
    maxStops: 4,
    reliability: 95,
    vehicleCost: 6400,
    starterUnlocked: false,
    unlockBlueprints: 4,
    unlockCash: 8500,
  },
  {
    id: 'jr-l0-maglev',
    mode: 'elevated',
    manufacturer: 'JR Central',
    name: 'JR Central L0 Maglev',
    tagline: 'Superconducting guideway flagship',
    capacity: 390,
    speedMult: 2.18,
    maxStops: 3,
    reliability: 94,
    vehicleCost: 9800,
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
    name: 'Dedicated Lanes',
    description: 'Cuts city road traffic worldwide and unlocks Lv 3–4 Priority Lanes on Bus & Tram lines.',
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
    id: 'line-fleet-cap',
    branch: 'operations',
    tier: 2,
    prereqIds: ['fleet-speed'],
    name: 'Fleet Dispatch Slots',
    description: 'Raises the maximum vehicle cap on every transit line worldwide.',
    maxRank: 4,
    baseCost: 2,
    costStep: 2,
    perRankLabel: '+1 Max Unit/Line',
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
    description: 'Boosts fare yield & speed on Metro & Rail corridors.',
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
    name: 'Night-Shift Crews',
    description: 'Boosts safe offline earnings across all cities.',
    maxRank: 6,
    baseCost: 2,
    costStep: 1,
    perRankLabel: '+20% Offline',
  },

  // Branch 2: Civic & Global Expansion
  {
    id: 'civic-charter',
    branch: 'civic',
    tier: 1,
    prereqIds: [],
    name: 'Civic Charter',
    description: 'Raises base fare yield worldwide and boosts baseline Happiness.',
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
    name: 'Charter Expansion Yield',
    description: 'Increases permanent Blueprints earned from Charter Prestige resets.',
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
    'line-fleet-cap': 0,
    'hub-clearing': 0,
    'interchange-flow': 0,
    'express-routing': 0,
    'dedicated-lanes': 0,
    'dispatch-overdrive': 0,
    'night-shift': 0,
    'civic-charter': 0,
    'drone-radar': 0,
    'tourism-promo': 0,
    'treasury-clearing': 0,
    'charter-prestige': 0,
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
    description: 'Deploy 1 additional vehicle onto any line.',
    target: 1,
    rewardCash: 500,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-station-1',
    kind: 'stations',
    title: 'New District Stop',
    description: 'Build 1 new station anywhere in unlocked districts.',
    target: 1,
    rewardCash: 550,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-upgrades-1',
    kind: 'upgrades',
    title: 'Balance the Pipeline',
    description: 'Purchase 3 city upgrades (Concourse, Fleet, or Hub).',
    target: 3,
    rewardCash: 600,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-riders-1',
    kind: 'riders',
    title: 'Morning Rush Charter',
    description: 'Carry 150 riders across your active city.',
    target: 150,
    rewardCash: 750,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-morale-1',
    kind: 'morale',
    title: 'Trusted Commute',
    description: 'Lift local Happiness to 80% or higher.',
    target: 80,
    rewardCash: 700,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-drone-1',
    kind: 'drones',
    title: 'Airspace Audit',
    description: 'Intercept 1 courier or golden drone flying overhead.',
    target: 1,
    rewardCash: 600,
    rewardBlueprints: 1,
  },
  {
    id: 'ct-riders-2',
    kind: 'riders',
    title: 'Regional Commuter Surge',
    description: 'Carry 500 riders across your network.',
    target: 500,
    rewardCash: 1500,
    rewardBlueprints: 2,
  },
  {
    id: 'ct-station-2',
    kind: 'stations',
    title: 'Cross-Town Expansion',
    description: 'Build 2 new stations to widen coverage.',
    target: 2,
    rewardCash: 1400,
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
    bonusFarePct: 10,
    blueprintReward: 3,
    condition: { kind: 'cities-active', target: 3 },
  },
  {
    id: 'civic-darling',
    name: 'Exemplary Service',
    description: 'Reach 90% local Happiness in any city.',
    bonusFarePct: 5,
    blueprintReward: 2,
    condition: { kind: 'morale-peak', target: 90 },
  },
];

export const UPGRADE_COSTS = {
  concourseBase: 150,
  concourseScale: 1.55,
  fleetBase: 200,
  fleetScale: 1.6,
  hubBase: 150,
  hubScale: 1.55,
  stationBase: 250,
  stationScale: 1.4,
};
