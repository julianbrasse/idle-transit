import type { CityId, GazetteArticle, MasterplanUpgradeId, TransitMode } from './types';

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
    `Morning service opened today with ${variantName} ${modeLabel.toLowerCase()} units departing on crisp headways. Commuters say the illuminated dispatch board already beats walking.`,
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

export function buildDistrictUnlockedArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  districtName: string,
  timestampMs: number
): GazetteArticle {
  return createGazetteArticle(
    cityId,
    edition,
    'expansion',
    `Transit Charter Signed for ${districtName}`,
    `${companyName} won service rights to expand across ${districtName}. Residents celebrated by immediately arguing over where the first stop should sit.`,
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
    `Frustrated commuters flooded ${stationName} as municipal refund fines kicked in across ${cityName}. City Hall urged ${companyName} to clear the bottleneck before local happiness slips further.`,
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
      `A gleaming priority courier drone diverted over central lines, landing ${companyName} an instant fare grant and a temporary 2x fare surge across active routes.`,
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
    `${modeLabel} Approved for ${cityName}`,
    `${companyName} cleared municipal safety trials for ${modeLabel} operations. Create a new line on the map to start carrying passengers along dedicated corridors.`,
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
    `Charter Offer: ${eventTitle} (${districtName})`,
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
      headline: 'Harbor Seals Spotted Queuing Near Pier Four',
      body: 'Ferry captains report a polite pod of bay seals waiting behind the yellow line. Nobody has had the heart to check their tickets yet.',
    },
    {
      headline: 'Bridge Operators Win Annual Lighting Citation',
      body: 'Local cartographers praised the bay crossings as visible from three coastal lighthouses and one mildly confused seagull.',
    },
    {
      headline: 'Coffee Kiosk Petitions for Express Turnstile',
      body: 'Baristas say commuters sprinting for morning buses are setting unofficial land-speed records between platforms A and C.',
    },
    {
      headline: 'Estuary Foghorn Retuned to Pleasant Major Third',
      body: 'Acoustic engineers softened midnight blasts after residents complained their teacups rattled in B-flat.',
    },
    {
      headline: 'Lost Cyan Umbrella Crosses Three Districts Twice',
      body: 'Dispatchers reunited the well-traveled umbrella with its owner after logging 14 km on the lost-and-found ledger.',
    },
  ],
  'aurelia-crossing': [
    {
      headline: 'Warm Brioche Arrives Six Minutes Ahead of Schedule',
      body: 'Island bakeries praised the cross-lagoon spans, promptly hanging celebratory bunting above every café door.',
    },
    {
      headline: 'Gondoliers Approve Quiet Electric Bridge Approaches',
      body: 'Canal guides say smoother viaduct joints leave fewer ripples under evening reflections of the terracotta arches.',
    },
    {
      headline: 'Piazza Clockmaker Syncs Chimes to Headways',
      body: 'The bell tower now tolls three seconds before outbound departures, turning the entire square into a giant pocket watch.',
    },
    {
      headline: 'Glassworks Apprentices Celebrate Zero Cracked Goblets',
      body: 'Not a single sample vase shattered on this week’s lagoon crossing, smashing the previous record of two days.',
    },
    {
      headline: 'Lantern String Lights Up Archipelago Evening Rush',
      body: 'Paper lanterns hung across the outer span gave commuters one of the calmest dusk rides on the coast.',
    },
  ],
  'montclair-basin': [
    {
      headline: 'Alpine Marmot Gives Cable Pylon Passing Grade',
      body: 'Maintenance crews gave the furry safety auditor full marks before escorting it back toward the pines with a carrot.',
    },
    {
      headline: 'Watchmaker Guild Boasts 0.2s Timetable Accuracy',
      body: 'Lakefront precision members noted arrivals match their prized chronographs—even during brisk mountain gusts.',
    },
    {
      headline: 'Glacier Lake Mirrors Transit Corridors at Dusk',
      body: 'Photographers lined Chapel Islet seawall to capture glowing spans reflected across glassy alpine water.',
    },
    {
      headline: 'Fondue Stand Opens Platform Takeaway Window',
      body: 'Located steps from the main square, the counter strictly promises zero melted drips on transit seats.',
    },
    {
      headline: 'Ridge Hikers Trade Muddy Boots for Scenic Ride',
      body: 'After twelve kilometers of switchbacks, hikers unanimously declared public transit humanity’s finest invention.',
    },
  ],
  'solara-peninsula': [
    {
      headline: 'Lighthouse Cay Remains Blissfully Quiet After Dusk',
      body: 'With zero cars and narrow local lanes, evening island strolls draw record visitors from Solara Promenade.',
    },
    {
      headline: 'Volcanic Observatory Spots Record Sunset Ferry Wake',
      body: 'Staff briefly paused star calibration to photograph glowing turquoise ripples sweeping across Marina Cove.',
    },
    {
      headline: 'Suncrest Mesa Residents Celebrate Clear Horizon Lines',
      body: 'Height limits keep elevated viaducts off the mesa ridge while underground metro and trams glide silently below.',
    },
    {
      headline: 'Basalt Docks Espresso Cart Sets Morning Commuter Record',
      body: 'Baristas poured 420 cortados before 9 AM as harbor shift workers lined up along the sea wall.',
    },
    {
      headline: 'Solara Airfield Posts Best Tourism Season on Record',
      body: 'Fresh coastal breezes and reliable airport connections turned the volcanic headland into a year-round favorite.',
    },
  ],
  'valenbrook-valley': [
    {
      headline: 'Euro-Rail Express Clears East Valley Viaduct Right on Time',
      body: 'Regional passengers arriving at Valenbrook Central Rail praised the panoramic lake crossing.',
    },
    {
      headline: 'Timber Village Bakers Toast Car-Free Morning Commutes',
      body: 'Zero street traffic and quiet local lanes turned the south-west village into a favorite coffee stop.',
    },
    {
      headline: 'Hochgrat Ridge Hikers Cheer New Cable Car Capacity',
      body: 'Steep mountain slopes stay tram-free while overhead gondolas glide smoothly to the 1,250m summit.',
    },
  ],
};

const UNIVERSAL_QUIRKY_NEWS: Array<{ headline: string; body: string }> = [
  {
    headline: 'News: Local Pigeon Elected Honorary Conductor',
    body: 'After riding the same loop 47 times straight, "Barnaby" received a tiny brass whistle and no further questions.',
  },
  {
    headline: 'Study: 94% of Commuters Prefer Sitting Next to Window',
    body: 'The remaining 6% insisted on standing directly by the door even when riding twelve stops.',
  },
  {
    headline: 'Transit Map Designer Debates Whether 45° Angles Are Art',
    body: 'The city council unanimously agreed that neat parallel lines make everyone feel 22% smarter.',
  },
  {
    headline: 'Drivers Caught Honking at Stopped Traffic Light',
    body: 'Urban planners kindly suggested switching to transit instead of composing percussive horn symphonies.',
  },
  {
    headline: 'Commuter Sets World Record for Folding Newspaper in Bus',
    body: 'Judges awarded extra points for not brushing a single neighbor’s shoulder during a sharp roundabout turn.',
  },
  {
    headline: 'Anonymous Donor Leaves 300 Spare Transit Tokens',
    body: 'Inside the tin was a note reading: "Keep the fares fair and the turnstiles oiled."',
  },
  {
    headline: 'City Hall Bans "Temporarily Out of Service" Sticky Notes',
    body: 'New municipal rules require every stalled vehicle to get immediate mechanic attention before lunch.',
  },
  {
    headline: 'Weather Desk Forecasts Light Drizzle, Heavy Commuting',
    body: 'Experts advise carrying a raincoat and expecting platform queues to swell during rush hour.',
  },
  {
    headline: 'Philosophers Debate If a Loop Line Ever Truly Ends',
    body: 'Two professors missed their dinner stops while discussing circular topology on the back bench.',
  },
  {
    headline: 'Bakery Launches "All-Day Transfer" Croissant Deal',
    body: 'Order one pastry at any interchange plaza, finish it before changing lines, zero extra crumbs.',
  },
  {
    headline: 'Tiny Brass Ticket Punch Found Inside Lost Briefcase',
    body: 'Museums verified it dates back to the era when maps were drawn on literal napkins.',
  },
  {
    headline: 'Surprising Poll: Riders Actually Like Roundabout Bridges',
    body: 'Only one grumpy motorist preferred sitting in a straight-line traffic jam across the river.',
  },
  {
    headline: 'Night-Shift Cleaners Discover Lucky Coin Under Seat 4B',
    body: 'In keeping with transit tradition, the coin was immediately dropped back into the maintenance jar.',
  },
  {
    headline: 'Acoustic Test: Electric Engines Hum in Relaxing F-Major',
    body: 'Evening commuters report falling asleep two stops earlier than last quarter, mostly by choice.',
  },
  {
    headline: 'Cartographers Celebrate Zero Floating Roads This Week',
    body: 'Chief Surveyor credited careful ring-road planning for keeping drivers firmly out of the bay.',
  },
  {
    headline: 'Local Podcast Ranks Best Window Seats Across All Modes',
    body: 'Top pick remains the front seat during sunrise, just before the morning rush hits peak congestion.',
  },
  {
    headline: 'Municipal Choir Rehearses Acapella Chime for Arrivals',
    body: 'Listeners praised the three-part harmony, though conductors politely requested something shorter than four minutes.',
  },
  {
    headline: 'Rumor: Secret Cat Café Opening Near Central Interchange',
    body: 'Zoning clerks neither confirmed nor denied seeing six tiny wooden turnstiles ordered this morning.',
  },
  {
    headline: 'Headline Contest Winner: "Next Stop, Somewhere Nice"',
    body: 'The Gazette desk thanks all 1,402 readers who submitted puns about buses never arriving alone.',
  },
  {
    headline: 'Ticket App Update Replaces 14 Popups With Literally Nothing',
    body: 'Citizens wept tears of joy upon discovering an offline transit network with zero banner ads.',
  },
  {
    headline: 'Botanists Note Trees Along Outer Beltway Grew Twice as Lush',
    body: 'Fewer idling cars means clearer air—plus slightly smugger squirrels perched above the bike paths.',
  },
  {
    headline: 'Crossword Enthusiasts Petition for Smoother Suspension',
    body: 'Seven down ("eight letters, moves people efficiently") remains unsolved on bumpy rush-hour avenues.',
  },
];

const RD_HINT_DISPATCHES: Array<{
  check: (modes: TransitMode[], mp: Record<MasterplanUpgradeId, number>) => boolean;
  headline: string;
  body: string;
}> = [
  {
    check: (modes) => !modes.includes('tram'),
    headline: 'Lab Note: Steel Street Rails Could Double Street Capacity',
    body: 'Engineers say researching Tram technology in the R&D Tree unlocks sleek low-floor streetcars built for busy avenues.',
  },
  {
    check: (modes) => !modes.includes('ferry'),
    headline: 'Dockside Rumor: Fast Catamarans Skip Every Bridge Queue',
    body: 'Coastal planners whispered that unlocking Ferry tech in R&D lets ships slice straight across open harbors.',
  },
  {
    check: (modes) => !modes.includes('cable'),
    headline: 'Sketchbook Leak: Aerial Cabins Float Above Traffic',
    body: 'R&D teams believe Cable technology can glide directly over water and ridges without burning a drop of asphalt.',
  },
  {
    check: (modes) => !modes.includes('metro'),
    headline: 'Surveyors Spot Deep Bedrock Tunnels Below Downtown',
    body: 'Unlocking Metro in R&D opens underground rapid lines that stay 100% immune to street traffic and rush-hour gridlock.',
  },
  {
    check: (modes) => !modes.includes('elevated'),
    headline: 'Engineers Deny Rumors of Levitating Express Rail Prototype',
    body: 'A tarped viaduct frame spotted near the freight yard hints at Rail tech waiting in the top tier of the R&D Tree.',
  },
  {
    check: (_modes, mp) => (mp['dedicated-lanes'] ?? 0) < 1,
    headline: 'Op-Ed: Paint Buses Their Own Lane Already',
    body: 'Urbanists argue researching Dedicated Lanes in R&D will shrink traffic delays and unlock Lv 3–4 priority lanes on lines.',
  },
  {
    check: (_modes, mp) => (mp['dispatch-overdrive'] ?? 0) < 1,
    headline: 'Dispatchers Wonder How High the Boost Dial Can Go',
    body: 'Rumors around headquarters suggest Dispatch Overdrive in R&D pushes hold-to-boost well past +100%.',
  },
  {
    check: (_modes, mp) => (mp['tourism-promo'] ?? 0) < 1,
    headline: 'Travel Magazine Lists Our Islands as "Hidden Gem"',
    body: 'Investing in Tourism Promotion in the R&D Tree could turn steady trickle visits into booming international crowds.',
  },
];

export function buildFlavorArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  timestampMs: number
): GazetteArticle {
  const pool = [...(CITY_FLAVOR_DISPATCHES[cityId] ?? []), ...UNIVERSAL_QUIRKY_NEWS];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return createGazetteArticle(
    cityId,
    edition,
    'ambient',
    pick.headline,
    `${pick.body} — ${companyName} Gazette Desk`,
    timestampMs
  );
}

export function buildAmbientGazetteArticle(
  cityId: CityId,
  edition: number,
  companyName: string,
  unlockedTechModes: TransitMode[],
  masterplanRanks: Record<MasterplanUpgradeId, number>,
  timestampMs: number
): GazetteArticle {
  const hints = RD_HINT_DISPATCHES.filter((h) => h.check(unlockedTechModes, masterplanRanks));
  // 35% chance to surface a witty contextual R&D hint when any hints remain
  if (hints.length > 0 && Math.random() < 0.35) {
    const pick = hints[Math.floor(Math.random() * hints.length)];
    return createGazetteArticle(
      cityId,
      edition,
      'ambient',
      pick.headline,
      `${pick.body} — ${companyName} Dispatch Wire`,
      timestampMs
    );
  }
  return buildFlavorArticle(cityId, edition, companyName, timestampMs);
}
