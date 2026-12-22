import type { CityId, GazetteArticle } from './types';

let articleCounter = 1;

function nextId(cityId: CityId): string {
  articleCounter += 1;
  return `gz-${cityId}-${articleCounter}`;
}

export function createGazetteArticle(
  cityId: CityId,
  editionNumber: number,
  category: GazetteArticle['category'],
  headline: string,
  body: string,
  timestampMs: number
): GazetteArticle {
  return {
    id: nextId(cityId),
    cityId,
    editionNumber,
    category,
    headline,
    body,
    timestampMs,
  };
}

export function buildFoundingArticle(
  cityId: CityId,
  cityName: string,
  companyName: string,
  modeLabel: string,
  variantName: string,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    1,
    'founding',
    `${companyName} Launches ${cityName} Service`,
    `Morning service opened today with ${variantName} ${modeLabel.toLowerCase()} units departing on tight headways. Commuters say the dark-glass dispatch board already beats walking.`,
    timestampMs
  );
}

export function buildStationOpenedArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  stationName: string,
  districtName: string,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    edition,
    'expansion',
    `New Platform Opens at ${stationName}`,
    `${companyName} cut the ribbon in ${districtName} without a single permit delay. Local shops report steadier foot traffic before the evening rush.`,
    timestampMs
  );
}

export function buildCrisisArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  stationName: string,
  cityName: string,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    edition,
    'crisis',
    `Gridlock Alert: ${stationName} Hits Capacity`,
    `Frustrated commuters flooded ${stationName} as municipal refund fines kicked in across ${cityName}. City Hall urged ${companyName} to clear the bottleneck before local trust drops further.`,
    timestampMs
  );
}

export function buildDroneArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  kind: 'standard' | 'golden',
  rewardCash: number,
  timestampMs: number
): GazetteArticle {
  if (kind === 'golden') {
    return createGazetteArticle(
      cityId,
      edition,
      'drone',
      `Golden Courier Intercepted for $${rewardCash.toLocaleString()}`,
      `A gleaming priority courier drone diverted over central lines, landing ${companyName} an instant fare grant and a temporary surge bonus across active routes.`,
      timestampMs
    );
  }
  return createGazetteArticle(
    cityId,
    edition,
    'drone',
    `Aerial Audit Drop Adds $${rewardCash.toLocaleString()}`,
    `Dispatchers logged an unscheduled express voucher drop above the main avenue, giving operating reserves a welcome bump.`,
    timestampMs
  );
}

export function buildModeUnlockedArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  cityName: string,
  modeLabel: string,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    edition,
    'expansion',
    `${modeLabel} Corridor Approved for ${cityName}`,
    `${companyName} energized its second transit mode today, spreading passenger volume off saturated streets and lifting civic optimism.`,
    timestampMs
  );
}

export function buildMilestoneArticle(
  cityId: CityId,
  edition: number,
  cityName: string,
  riders: number,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    edition,
    'milestone',
    `${cityName} Passes ${riders.toLocaleString()} Riders`,
    `Turnstile tallies cleared a major ridership mark today. Transport historians noted the city did it without a single billboard ad or toll trap.`,
    timestampMs
  );
}

export function buildCivicEventArticle(
  cityId: CityId,
  edition: number,
  eventTitle: string,
  districtName: string,
  description: string,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    edition,
    'event',
    `Special Charter: ${eventTitle} (${districtName})`,
    `${description} Open the Gazette to accept or decline this municipal charter contract.`,
    timestampMs
  );
}

export function buildCharterPrestigeArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  cityName: string,
  tier: number,
  blueprintsAwarded: number,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    edition,
    'milestone',
    `${cityName} Advances to Charter Tier ${tier}`,
    `${companyName} ratified a sweeping modernization charter, banking +${blueprintsAwarded} permanent Blueprints and raising fare prestige by +25% across ${cityName}.`,
    timestampMs
  );
}

const CITY_FLAVOR_DISPATCHES: Record<CityId, Array<{ headline: string; body: string }>> = {
  'vespera-bay': [
    {
      headline: 'Harbor Seals Spotted Commuting Near Pier Four',
      body: 'Ferry captains report a polite pod of bay seals queuing behind the yellow line at Northbank Quay. Nobody has charged them a fare yet.',
    },
    {
      headline: 'Bridge Operators Win Annual Paint-By-Numbers Award',
      body: 'Local cartographers applauded the Estuary Span lighting upgrade, calling it visible from three coastal lighthouses and one low-flying seagull.',
    },
    {
      headline: 'Coffee Kiosk Demands Express Turnstile Near Central',
      body: 'Baristas say commuters running for evening trains are setting informal land-speed records between platforms A and C.',
    },
    {
      headline: 'Survey Shows 92% Prefer Ferry Breeze Over Traffic',
      body: 'The remaining 8% claimed they simply enjoy staring at red brake lights in the rain.',
    },
    {
      headline: 'Estuary Foghorn Retuned to Pleasant Major Third',
      body: 'Harbor acoustics engineers softened midnight blasts after residents complained their teacups rattled in B-flat.',
    },
    {
      headline: 'Lost Umbrella Returned Using Lost-and-Found Ledger',
      body: 'A bright cyan umbrella crossed three interchanges twice before reuniting with its grateful owner at Botanic Gate.',
    },
  ],
  'aurelia-crossing': [
    {
      headline: 'Bakery Deliveries Arrive Early Via Twin-Islet Crossing',
      body: 'Warm brioche crates cleared Rialto North Span six minutes ahead of schedule. San Marco cafés promptly hung celebratory pennants.',
    },
    {
      headline: 'Gondoliers Approve Quiet Electric Bridge Approaches',
      body: 'Canal guides say smoother viaduct joints mean fewer ripples in evening reflections beneath the terracotta arches.',
    },
    {
      headline: 'Piazza Clockmaker Syncs Chimes to Line Headways',
      body: 'Bell Tower Quarter now rings three seconds before outbound departures, turning the entire square into a giant pocket watch.',
    },
    {
      headline: 'Glassworks Apprentices Praise Smooth Morning Commute',
      body: 'Not a single sample goblet cracked on the cross-lagoon ride this week, breaking the previous record of two days.',
    },
    {
      headline: 'Delta Exchange Hosts Impromptu Violin Recital',
      body: 'Commuters applauded a quartet between trains; City Hall reminded everyone not to block the turnstile with cello cases.',
    },
    {
      headline: 'Lantern Festival Boosts Lagoon Ridership Spirit',
      body: 'Paper lanterns strung across Arsenal Sea Span gave evening riders one of the brightest commutes on the coast.',
    },
  ],
  'montclair-basin': [
    {
      headline: 'Alpine Marmot Briefly Inspects Summit Gondola Cable',
      body: 'Maintenance crews gave the furry safety auditor full marks and escorted it back toward Sprucewood Reserve with a carrot.',
    },
    {
      headline: 'Watchmaker Cornice Commuters Boast 0.2s Punctuality',
      body: 'Precision guild members noted the lakefront timetable matches their prized chronographs—even in brisk alpine gusts.',
    },
    {
      headline: 'Glacier Lake Mirrors Neon Transit Spans at Dusk',
      body: 'Photographers lined Chapel Islet seawall to capture parallel transit corridors reflected across glassy sapphire water.',
    },
    {
      headline: 'Cheese Fondue Shop Opens Express Takeaway Window',
      body: 'Located steps from Valley Station, the counter promises zero melted drips on carpeted cabin seats.',
    },
    {
      headline: 'Pinecrest Pass Hikers Trade Boots for Skyway Ride',
      body: 'After twelve kilometers of switchbacks, hikers unanimously declared the Panorama Gondola humanity’s greatest invention.',
    },
    {
      headline: 'Clear Visibility Reported Across Horseshoe Basin',
      body: 'Operators on Glacier Lake Bridge confirmed unbroken sightlines from West Quay all the way to the eastern snowline.',
    },
  ],
};

export function buildFlavorArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  timestampMs: number
): GazetteArticle {
  const pool = CITY_FLAVOR_DISPATCHES[cityId] ?? CITY_FLAVOR_DISPATCHES['vespera-bay'];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return createGazetteArticle(
    cityId,
    edition,
    'milestone',
    pick.headline,
    `${pick.body} — ${companyName} Gazette Desk`,
    timestampMs
  );
}
