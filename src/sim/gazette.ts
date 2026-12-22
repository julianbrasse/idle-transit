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
