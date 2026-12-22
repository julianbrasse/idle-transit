import { DISPATCHERS } from '../sim/catalog';
import type { CityState, DispatcherDef } from '../sim/types';
import { IconBolt, IconClose, IconUsers } from './Icons';

interface DispatchersModalProps {
  city: CityState;
  onClose: () => void;
  onTrigger: (id: DispatcherDef['id']) => void;
  onAssign: (id: DispatcherDef['id'], targetId: string | null) => void;
}

export function DispatchersModal({ city, onClose, onTrigger, onAssign }: DispatchersModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="dispatchers-modal"
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Crew Managers"
      >
        <div className="modal-header">
          <div className="modal-title">
            <IconUsers size={18} />
            Crew Managers
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Dispatchers">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Assign each manager to the <strong>Central Hub</strong> or a <strong>Line</strong> for a permanent passive bonus — plus trigger their active boost anytime.
          </div>

          {DISPATCHERS.map((def) => {
            const rt = city.dispatchers.find((d) => d.id === def.id);
            const isActive = Boolean(rt && rt.activeRemainingSec > 0);
            const onCd = Boolean(rt && rt.cooldownRemainingSec > 0 && !isActive);
            const assigned = rt?.assignedTargetId ?? null;

            return (
              <div
                key={def.id}
                className="panel-block"
                style={
                  isActive
                    ? { borderColor: 'var(--signal-cyan)' }
                    : assigned
                      ? { borderColor: 'var(--signal-emerald)' }
                      : undefined
                }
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
                        ? `CD ${Math.ceil(rt!.cooldownRemainingSec)}s`
                        : 'READY'}
                  </span>
                </div>

                <div style={{ fontSize: 12, color: 'var(--signal-emerald)', fontWeight: 700 }}>
                  Passive: {def.passiveLabel}
                </div>

                <div className="crew-assign-row" aria-label={`Assign ${def.name}`}>
                  <span className="section-label" style={{ fontSize: 10, marginRight: 2 }}>
                    Assign:
                  </span>
                  <button
                    type="button"
                    className={`line-toggle-chip ${assigned === null ? 'active' : ''}`}
                    style={
                      assigned === null
                        ? { borderColor: 'var(--border-steel-hi)', color: 'var(--text-primary)' }
                        : undefined
                    }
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
                        ? {
                            borderColor: 'var(--signal-emerald)',
                            background: 'rgba(16, 185, 129, 0.16)',
                            color: 'var(--signal-emerald)',
                          }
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
                            ? {
                                borderColor: ln.color,
                                background: `${ln.color}28`,
                                color: 'var(--text-primary)',
                              }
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

                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Active: {def.description}
                </div>
                <button
                  id={`dispatcher-btn-${def.id}`}
                  type="button"
                  className={isActive ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                  disabled={isActive || onCd}
                  onClick={() => onTrigger(def.id)}
                >
                  <IconBolt size={14} />
                  {isActive
                    ? `Running (${Math.ceil(rt!.activeRemainingSec)}s)`
                    : onCd
                      ? `Recharging (${Math.ceil(rt!.cooldownRemainingSec)}s)`
                      : `Trigger Boost (${def.durationSec}s)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
