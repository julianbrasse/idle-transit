import { DISPATCHERS, MAX_DISPATCHER_LEVEL } from '../sim/catalog';
import { formatMoney, getDispatcherUpgradeCost } from '../sim/engine';
import type { CityState, DispatcherDef } from '../sim/types';
import { IconBolt, IconLock, IconUsers } from './Icons';
import { Badge, Button, Card, Modal } from './kit';

interface DispatchersModalProps {
  city: CityState;
  onClose: () => void;
  onHire: (id: DispatcherDef['id']) => void;
  onUpgrade: (id: DispatcherDef['id']) => void;
  onTrigger: (id: DispatcherDef['id']) => void;
  onAssign: (id: DispatcherDef['id'], targetId: string | null) => void;
}

export function DispatchersModal({
  city,
  onClose,
  onHire,
  onUpgrade,
  onTrigger,
  onAssign,
}: DispatchersModalProps) {
  return (
    <Modal
      id="dispatchers-modal"
      title="Crew Managers"
      icon={<IconUsers size={18} />}
      headerRight={<Badge tone="cyan">{formatMoney(city.cash)}</Badge>}
      onClose={onClose}
      closeLabel="Close Crew Managers"
    >
      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
        Hire specialists to assign to the <strong>Hub</strong> or any <strong>Line</strong>. Promoting crew boosts passive power (+15%/lv) and cuts cooldowns (-10%/lv).
      </div>

      {DISPATCHERS.map((def) => {
        const rt = city.dispatchers.find((d) => d.id === def.id);
        const hired = Boolean(rt?.hired);
        const lvl = Math.max(1, rt?.level ?? 1);
        const maxed = lvl >= MAX_DISPATCHER_LEVEL;
        const upgCost = getDispatcherUpgradeCost(def, lvl);
        const isActive = Boolean(rt && rt.activeRemainingSec > 0);
        const onCd = Boolean(rt && rt.cooldownRemainingSec > 0 && !isActive);
        const assigned = rt?.assignedTargetId ?? null;

        return (
          <Card
            key={def.id}
            tone={!hired ? 'default' : isActive ? 'highlight' : assigned ? 'emerald' : 'default'}
          >
            <div className="panel-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {!hired && <IconLock size={13} style={{ color: 'var(--signal-gold)' }} />}
                  {def.name}
                  {hired && <Badge tone="cyan">Lv {lvl}/{MAX_DISPATCHER_LEVEL}</Badge>}
                </div>
                <div className="section-label" style={{ color: 'var(--signal-cyan)' }}>
                  {def.title}
                </div>
              </div>
              <Badge
                tone={
                  !hired
                    ? 'muted'
                    : isActive
                      ? 'emerald'
                      : onCd
                        ? 'gold'
                        : 'cyan'
                }
              >
                {!hired
                  ? 'UNHIRED'
                  : isActive
                    ? `ACTIVE ${Math.ceil(rt!.activeRemainingSec)}s`
                    : onCd
                      ? `CD ${Math.ceil(rt!.cooldownRemainingSec)}s`
                      : 'READY'}
              </Badge>
            </div>

            <div style={{ fontSize: 12, color: 'var(--signal-emerald)', fontWeight: 700 }}>
              Passive: {def.passiveLabel}
              {hired && lvl > 1 ? ` (×${(1 + (lvl - 1) * 0.15).toFixed(2)})` : ''}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Active: {def.description}
            </div>

            {!hired ? (
              <Button
                id={`hire-${def.id}-btn`}
                variant={city.cash >= def.hireCost ? 'accent' : 'surface'}
                size="sm"
                fullWidth
                disabled={city.cash < def.hireCost}
                onClick={() => onHire(def.id)}
              >
                Hire {def.name} ({formatMoney(def.hireCost)})
              </Button>
            ) : (
              <>
                <div className="crew-assign-row" aria-label={`Assign ${def.name}`}>
                  <span className="section-label" style={{ fontSize: 10, marginRight: 2 }}>
                    Assign:
                  </span>
                  <button
                    type="button"
                    className={`line-toggle-chip ${assigned === null ? 'active' : ''}`}
                    onClick={() => onAssign(def.id, null)}
                  >
                    Off
                  </button>
                  <button
                    id={`assign-${def.id}-hub`}
                    type="button"
                    className={`line-toggle-chip ${assigned === 'hub' ? 'active' : ''}`}
                    style={
                      assigned === 'hub'
                        ? { borderColor: 'var(--signal-emerald)', background: 'rgba(16, 185, 129, 0.16)', color: 'var(--signal-emerald)' }
                        : undefined
                    }
                    onClick={() => onAssign(def.id, 'hub')}
                  >
                    Hub
                  </button>
                  {city.lines.map((ln) => {
                    const isHere = assigned === ln.id;
                    return (
                      <button
                        key={ln.id}
                        id={`assign-${def.id}-${ln.code}`}
                        type="button"
                        className={`line-toggle-chip ${isHere ? 'active' : ''}`}
                        style={
                          isHere
                            ? { borderColor: ln.color, background: `${ln.color}28`, color: 'var(--text-primary)' }
                            : undefined
                        }
                        onClick={() => onAssign(def.id, ln.id)}
                      >
                        <span className="line-toggle-dot" style={{ background: ln.color }} />
                        {ln.code}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <Button
                    id={`dispatcher-btn-${def.id}`}
                    variant={isActive ? 'surface' : 'primary'}
                    size="sm"
                    fullWidth
                    disabled={isActive || onCd}
                    icon={<IconBolt size={13} />}
                    onClick={() => onTrigger(def.id)}
                  >
                    {isActive
                      ? `Running (${Math.ceil(rt!.activeRemainingSec)}s)`
                      : onCd
                        ? `CD (${Math.ceil(rt!.cooldownRemainingSec)}s)`
                        : `Boost (${Math.round(def.durationSec * (1 + (lvl - 1) * 0.1))}s)`}
                  </Button>
                  <Button
                    id={`upgrade-crew-${def.id}-btn`}
                    variant={!maxed && city.cash >= upgCost ? 'accent' : 'surface'}
                    size="sm"
                    disabled={maxed || city.cash < upgCost}
                    onClick={() => onUpgrade(def.id)}
                  >
                    {maxed ? 'MAX' : `Lv ${lvl + 1} (${formatMoney(upgCost)})`}
                  </Button>
                </div>
              </>
            )}
          </Card>
        );
      })}
    </Modal>
  );
}
