import { DISPATCHERS, MAX_DISPATCHER_LEVEL } from '../sim/catalog';
import { formatMoney, getDispatcherUpgradeCost } from '../sim/engine';
import type { CityState, DispatcherDef } from '../sim/types';
import { IconBolt, IconLock, IconUsers } from './Icons';
import { Badge, Button, Card, Modal, UpgradeRow } from './kit';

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
      title="Staff"
      icon={<IconUsers size={18} />}
      headerRight={<Badge tone="cyan">{formatMoney(city.cash)}</Badge>}
      onClose={onClose}
      closeLabel="Close Staff"
    >
      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
        Hire specialists to assign to the <strong>Hub</strong> or any <strong>Line</strong>. Promoting staff boosts passive power (+15%/lv), duration (+10%/lv), and cuts cooldown (-10%/lv, min 55%).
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

        const curPassiveMult = (1 + (lvl - 1) * 0.15).toFixed(2);
        const nextPassiveMult = (1 + lvl * 0.15).toFixed(2);
        const curDur = Math.round(def.durationSec * (1 + (lvl - 1) * 0.1));
        const nextDur = Math.round(def.durationSec * (1 + lvl * 0.1));
        const curCd = Math.round(def.cooldownSec * Math.max(0.55, 1 - (lvl - 1) * 0.1));
        const nextCd = Math.round(def.cooldownSec * Math.max(0.55, 1 - lvl * 0.1));

        return (
          <Card
            key={def.id}
            tone={!hired ? 'default' : isActive ? 'highlight' : assigned ? 'emerald' : 'default'}
          >
            <div className="panel-row">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {!hired && <IconLock size={13} style={{ color: 'var(--signal-gold)' }} />}
                  <span>{def.name}</span>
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
              {hired && lvl > 1 ? ` (×${curPassiveMult})` : ''}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Active: {def.description}
            </div>

            {!hired ? (
              <UpgradeRow
                id={`hire-${def.id}-btn`}
                title={`Hire ${def.name}`}
                level={0}
                maxLevel={1}
                levelLabel="Locked"
                deltaText={`${def.durationSec}s boost · ${def.cooldownSec}s CD`}
                costText={formatMoney(def.hireCost)}
                canAfford={city.cash >= def.hireCost}
                accentColor="var(--signal-gold)"
                onUpgrade={() => onHire(def.id)}
              />
            ) : (
              <>
                <div className="crew-assign-row" aria-label={`Assign ${def.name}`}>
                  <span className="section-label" style={{ fontSize: 11, marginRight: 2 }}>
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
                  {(def.id === 'henrik-lind' ? city.depots ?? [] : []).map((dp) => {
                    const isHere = assigned === dp.id;
                    return (
                      <button
                        key={dp.id}
                        id={`assign-${def.id}-${dp.id}`}
                        type="button"
                        className={`line-toggle-chip ${isHere ? 'active' : ''}`}
                        style={
                          isHere
                            ? { borderColor: 'var(--signal-cyan)', background: 'rgba(34, 211, 238, 0.16)', color: 'var(--signal-cyan)' }
                            : undefined
                        }
                        onClick={() => onAssign(def.id, dp.id)}
                      >
                        {dp.name}
                      </button>
                    );
                  })}
                  {def.id !== 'henrik-lind' &&
                    city.lines.map((ln) => {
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
                      ? `Cooldown (${Math.ceil(rt!.cooldownRemainingSec)}s)`
                      : `Activate Boost (${curDur}s)`}
                </Button>

                <UpgradeRow
                  id={`upgrade-crew-${def.id}-btn`}
                  title="Promote Staff"
                  level={lvl}
                  maxLevel={MAX_DISPATCHER_LEVEL}
                  deltaText={
                    maxed
                      ? `×${curPassiveMult} passive · ${curDur}s boost · ${curCd}s CD`
                      : `Passive ×${curPassiveMult}→×${nextPassiveMult} · ${curDur}→${nextDur}s · ${curCd}→${nextCd}s CD`
                  }
                  costText={formatMoney(upgCost)}
                  canAfford={city.cash >= upgCost}
                  maxed={maxed}
                  accentColor="var(--signal-cyan)"
                  onUpgrade={() => onUpgrade(def.id)}
                />
              </>
            )}
          </Card>
        );
      })}
    </Modal>
  );
}
