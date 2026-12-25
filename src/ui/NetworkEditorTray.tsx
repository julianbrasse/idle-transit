import { MODE_DEPOT_META, MODE_META, MODE_ORDER } from '../sim/catalog';
import { formatMoney } from '../sim/engine';
import type {
  CityState,
  CompanyState,
  NetworkDraft,
  NetworkDraftEvaluation,
  TransitMode,
} from '../sim/types';
import {
  IconCheck,
  IconClose,
  IconLock,
  IconLoop,
  IconMagnet,
  IconPlus,
  IconReset,
  IconSliders,
  ModeIcon,
} from './Icons';
import { Button, ColorSwatchPicker, IconButton } from './kit';

interface NetworkEditorTrayProps {
  company: CompanyState;
  city: CityState;
  draft: NetworkDraft;
  evaluation: NetworkDraftEvaluation;
  snapToRoad: boolean;
  onToggleSnapToRoad: () => void;
  onSelectTargetLine: (targetId: string | 'new') => void;
  onChangeMode: (mode: TransitMode) => void;
  onChangeCode: (code: string) => void;
  onChangeColor: (hex: string) => void;
  onToggleLoop: () => void;
  onResetWaypoints: () => void;
  onRemoveStopRef: (ref: string) => void;
  onClearDraft: () => void;
  onUnlockDistrict: (districtId: string) => void;
  onOpenLineDetails: (lineId: string) => void;
  onApply: () => void;
  onClose: () => void;
  depotBuildActive?: boolean;
  depotBuildMode?: TransitMode;
  depotBuildCost?: number;
  onToggleDepotBuild?: () => void;
  onSelectDepotBuildMode?: (mode: TransitMode) => void;
}

export function NetworkEditorTray({
  company,
  city,
  draft,
  evaluation,
  snapToRoad,
  onToggleSnapToRoad,
  onSelectTargetLine,
  onChangeMode,
  onChangeCode,
  onChangeColor,
  onToggleLoop,
  onResetWaypoints,
  onRemoveStopRef,
  onClearDraft,
  onUnlockDistrict,
  onOpenLineDetails,
  onApply,
  onClose,
  depotBuildActive = false,
  depotBuildMode = 'bus',
  depotBuildCost = 1100,
  onToggleDepotBuild,
  onSelectDepotBuildMode,
}: NetworkEditorTrayProps) {
  const isNew = draft.targetLineId === 'new';
  const unlockedTech = MODE_ORDER.filter((m) =>
    (company.unlockedTechModes ?? ['bus']).includes(m)
  );
  const canLoop = draft.stopRefs.length >= 3;
  const bendCount = Object.keys(draft.segmentWaypoints ?? {}).length;

  const stopLabel = (ref: string): string => {
    const st = city.stations.find((s) => s.id === ref);
    if (st) return st.name.split(' ')[0];
    const idx = draft.newStations.findIndex((n) => n.tempId === ref);
    return idx >= 0 ? `New #${idx + 1}` : 'Stop';
  };

  return (
    <div className="editor-tray" id="network-editor-tray" aria-label="Plan and Build Editor">
      {/* Row 1: Target selector pills (+ New Line, Depot, or existing line) */}
      <div className="editor-head-row">
        <div className="editor-target-pills">
          <button
            id="editor-target-new"
            type="button"
            className={`editor-target-pill ${isNew && !depotBuildActive ? 'active' : ''}`}
            onClick={() => onSelectTargetLine('new')}
          >
            <IconPlus size={12} strokeWidth={2.8} />
            <span>New</span>
          </button>
          {onToggleDepotBuild && (
            <button
              id="editor-target-depot"
              type="button"
              className={`editor-target-pill ${depotBuildActive ? 'active' : ''}`}
              onClick={onToggleDepotBuild}
            >
              <IconPlus size={12} strokeWidth={2.6} />
              <span>Depot</span>
            </button>
          )}
          {city.lines.map((line) => (
            <button
              key={line.id}
              id={`editor-target-${line.id}`}
              type="button"
              className={`editor-target-pill ${!depotBuildActive && draft.targetLineId === line.id ? 'active' : ''}`}
              onClick={() => onSelectTargetLine(line.id)}
              style={
                !depotBuildActive && draft.targetLineId === line.id
                  ? { borderColor: line.color, boxShadow: `0 0 0 1px ${line.color}66` }
                  : undefined
              }
            >
              <span
                className="editor-pill-dot"
                style={{ background: line.color }}
              />
              <span className="mono">{line.code}</span>
            </button>
          ))}
        </div>

        <div className="editor-head-actions">
          {!isNew && !depotBuildActive && (
            <Button
              id="editor-details-btn"
              variant="surface"
              size="sm"
              icon={<IconSliders size={14} />}
              onClick={() => onOpenLineDetails(draft.targetLineId)}
              title="Open line fleet & schedule"
              aria-label="Open line details"
            >
              Details
            </Button>
          )}
          <IconButton
            id="editor-close-btn"
            size="md"
            onClick={onClose}
            title="Close Editor (Esc)"
            aria-label="Close Plan and Build Editor"
          >
            <IconClose size={16} />
          </IconButton>
        </div>
      </div>

      {depotBuildActive ? (
        <div className="editor-config-row" id="editor-depot-panel">
          <div className="editor-mode-chips">
            {unlockedTech.map((m) => (
              <button
                key={m}
                id={`editor-depot-mode-${m}`}
                type="button"
                className={`editor-mode-chip ${depotBuildMode === m ? 'active' : ''}`}
                onClick={() => onSelectDepotBuildMode?.(m)}
              >
                <ModeIcon mode={m} size={13} />
                <span>{MODE_DEPOT_META[m].shortName}</span>
              </button>
            ))}
          </div>
          <div className="editor-status-line" style={{ marginTop: 4 }}>
            {depotBuildMode === 'ferry'
              ? `Tap coast, lake, or river bank to place ${MODE_DEPOT_META[depotBuildMode].name} (${formatMoney(depotBuildCost)})`
              : `Tap land beside a road to place ${MODE_DEPOT_META[depotBuildMode].name} (${formatMoney(depotBuildCost)}) · Unlocks scheduling & bays`}
          </div>
        </div>
      ) : (
        <>
          {/* Row 1b: Direct-manipulation hint + Road Snap toggle */}
          <div className="editor-tool-row" role="toolbar" aria-label="Editor snapping">
            <span style={{ fontSize: 11, color: 'var(--text-secondary)', flex: 1, minWidth: 0 }}>
              Tap land: add · Drag stop: move · Tap stop: toggle · Drag dot: bend
            </span>

            <button
              id="editor-snap-toggle"
              type="button"
              className={`editor-snap-btn ${snapToRoad ? 'active' : ''}`}
              onClick={onToggleSnapToRoad}
              aria-pressed={snapToRoad}
              title={snapToRoad ? 'Road Snap ON: stations align to road centerline' : 'Free Placement: place anywhere on solid land'}
            >
              <IconMagnet size={13} />
              <span>Snap: {snapToRoad ? 'Road' : 'Free'}</span>
            </button>
          </div>

          {/* Row 2: Mode chips (for new lines) + Free 10-char code + 12-color swatch picker */}
          <div className="editor-config-row">
            {isNew && (
              <div className="editor-mode-chips">
                {unlockedTech.map((m) => (
              <button
                key={m}
                id={`editor-mode-${m}`}
                type="button"
                className={`editor-mode-chip ${draft.mode === m ? 'active' : ''}`}
                onClick={() => onChangeMode(m)}
                title={MODE_META[m].label}
              >
                <ModeIcon mode={m} size={13} />
                <span>{MODE_META[m].label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="editor-code-color-row">
          <div className="editor-code-wrap">
            <span className="editor-code-badge mono" style={{ background: draft.color }}>
              {evaluation.resolvedCode}
            </span>
            <input
              id="editor-code-input"
              type="text"
              className="inline-rename-input editor-code-input mono"
              value={draft.code}
              maxLength={10}
              placeholder="EXPRESS1"
              aria-label="Line code (letters or numbers, up to 10 characters)"
              onChange={(e) =>
                onChangeCode(e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 10))
              }
            />
          </div>
          <span className="mono editor-stop-counter">
            {evaluation.nonHubStops}/{evaluation.maxStops} stops
            {draft.stopRefs.length > evaluation.nonHubStops ? ' + Hub' : ''}
          </span>
        </div>

        <ColorSwatchPicker
          value={draft.color}
          onChange={onChangeColor}
        />
      </div>

      {/* Row 3: Draft stop chips strip */}
      {draft.stopRefs.length > 0 && (
        <div className="editor-stops-strip">
          {draft.stopRefs.map((ref, idx) => {
            const isNewStop = ref.startsWith('draft-');
            return (
              <button
                key={`${ref}-${idx}`}
                type="button"
                className={`editor-stop-chip ${isNewStop ? 'new' : ''}`}
                onClick={() => onRemoveStopRef(ref)}
                title="Tap to remove stop from draft"
              >
                <span className="mono">{idx + 1}</span>
                <span>{stopLabel(ref)}</span>
                <IconClose size={10} />
              </button>
            );
          })}
        </div>
      )}

      {/* Row 4: Concise 1-line guide + live status */}
      <div className={`editor-status-line ${!evaluation.valid && evaluation.reason ? 'warn' : ''}`}>
        {evaluation.reason ? evaluation.reason : 'Live preview updates automatically as you edit.'}
      </div>

      {/* Row 5: Action buttons + reactive Build/Apply CTA */}
      <div className="editor-actions-row">
        <div className="editor-util-btns">
          <Button
            id="editor-loop-btn"
            variant={draft.isLoop ? 'accent' : 'surface'}
            size="sm"
            icon={<IconLoop size={13} />}
            disabled={!draft.isLoop && !canLoop}
            onClick={onToggleLoop}
          >
            {draft.isLoop ? 'Loop On' : 'Loop'}
          </Button>
          <Button
            id="editor-reset-bends-btn"
            variant="surface"
            size="sm"
            icon={<IconReset size={13} />}
            disabled={bendCount === 0}
            onClick={onResetWaypoints}
          >
            Bends
          </Button>
          <Button
            id="editor-clear-btn"
            variant="surface"
            size="sm"
            onClick={onClearDraft}
          >
            Clear
          </Button>
        </div>

        <div className="editor-apply-group">
          {evaluation.lockedDistrictId && evaluation.lockedDistrictCost !== undefined && (
            <Button
              id="editor-unlock-district-btn"
              variant="accent"
              size="sm"
              icon={<IconLock size={13} />}
              disabled={city.cash < evaluation.lockedDistrictCost}
              onClick={() => onUnlockDistrict(evaluation.lockedDistrictId!)}
            >
              Unlock {evaluation.lockedDistrictName} ({formatMoney(evaluation.lockedDistrictCost)})
            </Button>
          )}
          <Button
            id="editor-apply-btn"
            variant="primary"
            size="sm"
            icon={<IconCheck size={14} />}
            disabled={!evaluation.valid || !evaluation.canAfford}
            onClick={onApply}
          >
            {isNew ? 'Build' : 'Apply'}{' '}
            {evaluation.totalCost > 0 ? `(${formatMoney(evaluation.totalCost)})` : '(Free)'}
          </Button>
        </div>
      </div>

      {/* Live cost breakdown when non-zero */}
      {evaluation.totalCost > 0 && (
        <div className="editor-cost-breakdown mono">
          {evaluation.lineFee > 0 && <span>Line {formatMoney(evaluation.lineFee)}</span>}
          {evaluation.newStationsCost > 0 && (
            <span>
              +{draft.newStations.length} stop{draft.newStations.length > 1 ? 's' : ''}{' '}
              {formatMoney(evaluation.newStationsCost)}
            </span>
          )}
          {evaluation.moveCost > 0 && (
            <span>
              {evaluation.moveCount} move{evaluation.moveCount > 1 ? 's' : ''}{' '}
              {formatMoney(evaluation.moveCost)}
            </span>
          )}
          {evaluation.trackInfraCost > 0 && (
            <span>Infra {formatMoney(evaluation.trackInfraCost)}</span>
          )}
          {evaluation.sharedDiscount > 0 && (
            <span style={{ color: 'var(--signal-emerald)' }}>
              Shared -{formatMoney(evaluation.sharedDiscount)}
            </span>
          )}
        </div>
      )}
      <div className="editor-hint" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4, textAlign: 'center' }}>
        Tap stop to add/remove · Drag hub or Shift+Drag stop→stop to connect · Drag handle to bend
      </div>
        </>
      )}
    </div>
  );
}
