import { DISPATCHERS } from '../sim/catalog';
import type { CityState, DispatcherDef } from '../sim/types';
import { IconBolt, IconClose, IconUsers } from './Icons';

interface DispatchersModalProps {
  city: CityState;
  onClose: () => void;
  onTrigger: (id: DispatcherDef['id']) => void;
}

export function DispatchersModal({ city, onClose, onTrigger }: DispatchersModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="dispatchers-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Active Dispatchers"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconUsers size={18} />
            Active Dispatchers
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Dispatchers">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Tactical operations chiefs on shift. Zero pay-to-skip timers — cooldowns recharge automatically in real time.
          </div>

          {DISPATCHERS.map((def) => {
            const rt = city.dispatchers.find((d) => d.id === def.id);
            const isActive = Boolean(rt && rt.activeRemainingSec > 0);
            const onCd = Boolean(rt && rt.cooldownRemainingSec > 0 && !isActive);

            return (
              <div
                key={def.id}
                className="panel-block"
                style={isActive ? { borderColor: 'var(--signal-cyan)' } : undefined}
              >
                <div className="panel-row">
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{def.name}</div>
                    <div className="section-label" style={{ color: 'var(--signal-cyan)' }}>
                      {def.title}
                    </div>
                  </div>
                  <span className="mono" style={{ fontSize: 12, color: isActive ? 'var(--signal-emerald)' : 'var(--text-muted)' }}>
                    {isActive
                      ? `ACTIVE ${Math.ceil(rt!.activeRemainingSec)}s`
                      : onCd
                        ? `READY IN ${Math.ceil(rt!.cooldownRemainingSec)}s`
                        : 'READY'}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {def.description}
                </div>
                <button
                  id={`dispatcher-btn-${def.id}`}
                  type="button"
                  className={isActive ? 'btn-secondary' : 'btn-primary'}
                  disabled={isActive || onCd}
                  onClick={() => onTrigger(def.id)}
                >
                  <IconBolt size={15} />
                  {isActive
                    ? `Running (${Math.ceil(rt!.activeRemainingSec)}s)`
                    : onCd
                      ? `Recharging (${Math.ceil(rt!.cooldownRemainingSec)}s)`
                      : `Deploy (${def.durationSec}s)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
