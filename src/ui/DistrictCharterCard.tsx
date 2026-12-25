import { formatMoney } from '../sim/economy';
import { isDistrictUnlockable, pointInPolygon } from '../sim/placement';
import type { CityDef, CityState, DistrictDef } from '../sim/types';
import { Badge, Button, IconButton } from './kit';
import { IconClose } from './Icons';

export interface DistrictCharterCardProps {
  district: DistrictDef;
  cityDef: CityDef;
  city: CityState;
  onClose: () => void;
  onUnlock: (districtId: string) => void;
}

const RESTRICTION_LABELS: Record<string, string> = {
  'car-free': 'Car-Free Zone (No Bus)',
  'alpine-steep': 'Steep Alpine (Cable/Bus only)',
  'no-metro': 'Soft Ground (No Metro)',
  'no-elevated': 'Historic Skyline (No Elev Rail)',
};

export function DistrictCharterCard({
  district,
  cityDef,
  city,
  onClose,
  onUnlock,
}: DistrictCharterCardProps) {
  const unlockedIds = city.unlockedDistrictIds ?? [];
  const isUnlocked = unlockedIds.includes(district.id);
  const canReach = isDistrictUnlockable(cityDef, city, district.id).ok;
  const canAfford = city.cash >= district.unlockCost;
  const landmarksInside = cityDef.landmarks.filter((lm) =>
    pointInPolygon(lm.pos, district.polygon),
  );
  const adjNames = (district.adjacentDistrictIds ?? [])
    .map((id) => cityDef.districts.find((d) => d.id === id))
    .filter((d): d is DistrictDef => Boolean(d));

  return (
    <div className="inspector-card district-charter-card">
      <div className="inspector-head">
        <div className="inspector-title-wrap">
          <div className="inspector-title-row">
            <strong>{district.name}</strong>
          </div>
          <div className="inspector-sub">
            <Badge tone="muted">{district.kind}</Badge>
            <Badge tone="cyan">Demand {district.demandDensity.toFixed(2)}×</Badge>
            {district.modeRestriction && (
              <Badge tone="gold">
                {RESTRICTION_LABELS[district.modeRestriction] ?? district.modeRestriction}
              </Badge>
            )}
          </div>
        </div>
        <IconButton size="sm" aria-label="Close" onClick={onClose}>
          <IconClose size={16} />
        </IconButton>
      </div>

      {landmarksInside.length > 0 && (
        <div className="charter-section">
          <span className="charter-lbl">Landmarks inside</span>
          <div className="charter-chips">
            {landmarksInside.map((lm) => (
              <Badge key={lm.id} tone="emerald">
                {lm.name} (+{Math.round(lm.demandBonus * 100)}%)
              </Badge>
            ))}
          </div>
        </div>
      )}

      {!isUnlocked && adjNames.length > 0 && (
        <div className="charter-section">
          <span className="charter-lbl">Adjacent districts</span>
          <div className="charter-chips">
            {adjNames.map((a) => (
              <Badge key={a.id} tone={unlockedIds.includes(a.id) ? 'emerald' : 'muted'}>
                {a.name}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {!isUnlocked && (
        <div className="charter-actions">
          <Button
            size="md"
            fullWidth
            variant={canReach && canAfford ? 'primary' : 'surface'}
            disabled={!canReach || !canAfford}
            onClick={() => onUnlock(district.id)}
          >
            {!canReach
              ? 'Unlock an adjacent district first'
              : `Charter District · ${formatMoney(district.unlockCost)}`}
          </Button>
        </div>
      )}
    </div>
  );
}
