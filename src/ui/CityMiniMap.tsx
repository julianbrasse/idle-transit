import type { CityId } from '../sim/types';
import { CityMapPreview } from './CityMapPreview';

interface CityMiniMapProps {
  cityId: CityId;
  className?: string;
}

export function CityMiniMap({
  cityId,
  className = 'city-mini-map',
}: CityMiniMapProps) {
  return <CityMapPreview cityId={cityId} compact className={className} />;
}
