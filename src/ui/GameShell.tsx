import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { WorldStage } from '../render/WorldStage';
import { getVariantById } from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import {
  addStationToLine,
  boostStationPlatform,
  buyMasterplanUpgrade,
  buyVehicle,
  claimContract,
  collectDrone,
  createLine,
  deleteStation,
  emergencyRelief,
  formatMoney,
  moveStation,
  placeStation,
  removeStationFromLine,
  reorderLineStop,
  repairAllVehicles,
  repairVehicle,
  resetLineWaypoints,
  sellVehicle,
  sendSeedGrant,
  setLineFareClass,
  setLineSegmentWaypoint,
  setLineVariant,
  setSurgeHolding,
  switchCity,
  tickSimulation,
  triggerDispatcher,
  unlockMode,
  upgradeStage,
  type SimEvent,
} from '../sim/engine';
import { evaluateStationPlacement } from '../sim/placement';
import { saveGameToStorage } from '../sim/storage';
import type {
  BottleneckStage,
  CityId,
  GameState,
  OfflineReport,
  PlacementEvaluation,
  Vec2,
} from '../sim/types';
import { CitiesModal } from './CitiesModal';
import { CommandConsole } from './CommandConsole';
import { CompanyModal } from './CompanyModal';
import { ContractsModal } from './ContractsModal';
import { DispatchersModal } from './DispatchersModal';
import { GazetteModal } from './GazetteModal';
import { IconMinus, IconPlus, IconRecenter, IconWarning, ModeIcon } from './Icons';
import { LinesModal } from './LinesModal';
import { OfflineModal } from './OfflineModal';
import { StationInspector } from './StationInspector';
import { TopBar } from './TopBar';

type ActiveModal = null | 'gazette' | 'lines' | 'contracts' | 'dispatchers' | 'cities' | 'company';

interface GameShellProps {
  initialState: GameState;
  initialOfflineReport: OfflineReport | null;
  onResetGame: () => void;
  onImportSave: (imported: GameState) => void;
}

export function GameShell({
  initialState,
  initialOfflineReport,
  onResetGame,
  onImportSave,
}: GameShellProps) {
  const stateRef = useRef<GameState>(initialState);
  const stageRef = useRef<WorldStage | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastFarePopupAtRef = useRef<number>(0);

  const [, setUiTick] = useState(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(initialOfflineReport);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [placementMode, setPlacementMode] = useState(false);
  const [relocateStationId, setRelocateStationId] = useState<string | undefined>(undefined);
  const [placementLineId, setPlacementLineId] = useState<string | undefined>(undefined);
  const [placementEval, setPlacementEval] = useState<PlacementEvaluation | null>(null);
  const [routeEditLineId, setRouteEditLineId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const placementLineIdRef = useRef<string | undefined>(undefined);
  const relocateStationIdRef = useRef<string | undefined>(undefined);
  const routeEditLineIdRef = useRef<string | null>(null);
  const placementCursorRef = useRef<Vec2>({ x: 1020, y: 690 });

  placementLineIdRef.current = placementLineId;
  relocateStationIdRef.current = relocateStationId;
  routeEditLineIdRef.current = routeEditLineId;

  const forceUiSync = () => setUiTick((t) => t + 1);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  // Keep DOM data-theme synchronized with company.theme
  useEffect(() => {
    const theme = stateRef.current.company?.theme ?? 'dark';
    document.documentElement.setAttribute('data-theme', theme);
  });

  const handleSimEvents = (events: SimEvent[]) => {
    const now = performance.now();
    for (const ev of events) {
      if (ev.kind === 'station-placed' || ev.kind === 'station-moved' || ev.kind === 'line-created') {
        sfx.playPlaceStation();
        if (ev.pos) stageRef.current?.spawnSurgeRipple(ev.pos.x, ev.pos.y, 0x22d3ee, 180);
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'station-deleted' || ev.kind === 'vehicle-sold') {
        sfx.playClick();
        if (ev.pos && ev.amount) {
          stageRef.current?.spawnPopup(ev.pos, `+${formatMoney(ev.amount)}`, '#10B981');
        }
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'vehicle-deployed') {
        sfx.playUpgrade();
        if (ev.pos) {
          stageRef.current?.spawnSurgeRipple(ev.pos.x, ev.pos.y, 0x10b981, 130);
          stageRef.current?.spawnPopup(ev.pos, '+1 UNIT', '#10B981');
        }
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'fare-cleared') {
        if (ev.pos && ev.amount && now - lastFarePopupAtRef.current > 2400) {
          lastFarePopupAtRef.current = now;
          stageRef.current?.spawnPopup(ev.pos, `+${formatMoney(ev.amount)}`, '#22D3EE');
        }
      } else if (
        ev.kind === 'upgrade' ||
        ev.kind === 'repair' ||
        ev.kind === 'mode-unlocked' ||
        ev.kind === 'masterplan'
      ) {
        sfx.playUpgrade();
        if (ev.pos) stageRef.current?.spawnSurgeRipple(ev.pos.x, ev.pos.y, 0xf59e0b, 175);
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'contract-claimed') {
        sfx.playDrone(true);
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'surge-start') {
        sfx.playSurgeStart();
      } else if (ev.kind === 'drone-collected') {
        sfx.playDrone(false);
        if (ev.pos && ev.amount) {
          stageRef.current?.spawnPopup(ev.pos, `+${formatMoney(ev.amount)}`, '#38BDF8');
        }
        if (ev.message) showToast(`Courier Drone ${ev.message}`);
      } else if (ev.kind === 'golden-drone') {
        sfx.playDrone(true);
        if (ev.pos && ev.amount) {
          stageRef.current?.spawnPopup(ev.pos, `GOLDEN +${formatMoney(ev.amount)}`, '#FBBF24');
          stageRef.current?.spawnSurgeRipple(ev.pos.x, ev.pos.y, 0xfbbf24, 240);
        }
        showToast(`Golden Drone ${ev.message ?? ''} · 2x Fares!`);
      } else if (ev.kind === 'crisis-entered') {
        sfx.playCrisisAlert();
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'achievement') {
        sfx.playDrone(true);
        if (ev.message) showToast(`Achievement: ${ev.message}`);
      } else if (ev.kind === 'dispatcher') {
        sfx.playUpgrade();
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'city-switched') {
        sfx.playClick();
        if (ev.message) showToast(`Switched to ${ev.message}`);
      }
    }
  };

  const evaluateCursor = (worldPos: Vec2, stage: WorldStage | null) => {
    placementCursorRef.current = worldPos;
    const st = stateRef.current;
    const ev = evaluateStationPlacement(
      getCityDef(st.activeCityId),
      st.cities[st.activeCityId],
      worldPos.x,
      worldPos.y,
      placementLineIdRef.current,
      relocateStationIdRef.current
    );
    setPlacementEval(ev);
    stage?.setPlacementMode(true, ev);
  };

  const exitPlacement = () => {
    setPlacementMode(false);
    setRelocateStationId(undefined);
    setPlacementEval(null);
    stageRef.current?.setPlacementMode(false, null);
  };

  const confirmPlacementAction = () => {
    const relId = relocateStationIdRef.current;
    if (relId) {
      const res = moveStation(
        stateRef.current,
        relId,
        placementCursorRef.current.x,
        placementCursorRef.current.y
      );
      handleSimEvents(res.events);
      if (res.ok) {
        exitPlacement();
        saveGameToStorage(stateRef.current);
        forceUiSync();
      } else if (res.reason) {
        showToast(res.reason);
      }
      return;
    }

    const res = placeStation(
      stateRef.current,
      placementCursorRef.current.x,
      placementCursorRef.current.y,
      placementLineIdRef.current,
      Date.now()
    );
    handleSimEvents(res.events);
    if (res.ok) {
      exitPlacement();
      saveGameToStorage(stateRef.current);
      forceUiSync();
    } else if (res.reason) {
      showToast(res.reason);
    }
  };

  const confirmPlacementRef = useRef(confirmPlacementAction);
  confirmPlacementRef.current = confirmPlacementAction;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    sfx.setMuted(Boolean(stateRef.current.company?.muted));

    const stage = new WorldStage(host, {
      onStationTap: (stationId) => {
        const editId = routeEditLineIdRef.current;
        if (editId) {
          const curCity = stateRef.current.cities[stateRef.current.activeCityId];
          const editLine = curCity.lines.find((l) => l.id === editId);
          if (editLine) {
            const isMember = editLine.stopIds.includes(stationId);
            const res = isMember
              ? removeStationFromLine(stateRef.current, editId, stationId)
              : addStationToLine(stateRef.current, editId, stationId);
            sfx.playClick();
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
            return;
          }
        }
        sfx.playClick();
        setSelectedStationId((prev) => (prev === stationId ? null : stationId));
      },
      onDroneTap: (droneId) => {
        const res = collectDrone(stateRef.current, droneId, Date.now());
        handleSimEvents(res.events);
        saveGameToStorage(stateRef.current);
        forceUiSync();
      },
      onVehicleTap: (vehicleId) => {
        const res = repairVehicle(stateRef.current, vehicleId);
        handleSimEvents(res.events);
        forceUiSync();
      },
      onPlacementDrag: (worldPos) => evaluateCursor(worldPos, stage),
      onPlacementTap: (worldPos) => evaluateCursor(worldPos, stage),
      onPlacementConfirmDirect: () => confirmPlacementRef.current(),
      onWaypointDrag: (lineId, legIndex, worldPos) => {
        setLineSegmentWaypoint(stateRef.current, lineId, legIndex, worldPos);
        forceUiSync();
      },
    });
    stageRef.current = stage;
    stage.init(stateRef.current.activeCityId, stateRef.current.company?.theme ?? 'dark').catch(() => {
      showToast('WebGL map unavailable in this browser');
    });

    let rafId = 0;
    let lastFrame = performance.now();
    let uiAcc = 0;
    let saveAcc = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      const events = tickSimulation(stateRef.current, dt, Date.now());
      if (events.length > 0) handleSimEvents(events);
      stage.render(stateRef.current, dt);

      uiAcc += dt;
      if (uiAcc >= 0.14) {
        uiAcc = 0;
        forceUiSync();
      }
      saveAcc += dt;
      if (saveAcc >= 8) {
        saveAcc = 0;
        stateRef.current.lastSavedAtMs = Date.now();
        saveGameToStorage(stateRef.current);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    const persistOnHide = () => {
      stateRef.current.lastSavedAtMs = Date.now();
      saveGameToStorage(stateRef.current);
    };
    window.addEventListener('pagehide', persistOnHide);
    document.addEventListener('visibilitychange', persistOnHide);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pagehide', persistOnHide);
      document.removeEventListener('visibilitychange', persistOnHide);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      stage.destroy();
      stageRef.current = null;
    };
  }, []);

  const state = stateRef.current;
  const company = state.company!;
  const city = state.cities[state.activeCityId];
  const selectedStation = selectedStationId
    ? city.stations.find((s) => s.id === selectedStationId) ?? null
    : null;
  const relocatingStation = relocateStationId
    ? city.stations.find((s) => s.id === relocateStationId) ?? null
    : null;
  const routeEditLine = routeEditLineId
    ? city.lines.find((l) => l.id === routeEditLineId) ?? null
    : null;
  const readyContractsCount = city.contracts.filter((c) => c.completed && !c.claimed).length;

  const exitRouteEdit = () => {
    setRouteEditLineId(null);
    routeEditLineIdRef.current = null;
    stageRef.current?.setRouteEditLine(null);
    saveGameToStorage(stateRef.current);
  };

  const enterRouteEdit = (lineId: string) => {
    sfx.playClick();
    if (routeEditLineIdRef.current === lineId) {
      exitRouteEdit();
      return;
    }
    exitPlacement();
    setSelectedStationId(null);
    setActiveModal(null);
    setRouteEditLineId(lineId);
    routeEditLineIdRef.current = lineId;
    stageRef.current?.setRouteEditLine(lineId);
  };

  const enterPlacement = (lineId?: string, movingStationId?: string) => {
    sfx.playClick();
    exitRouteEdit();
    setSelectedStationId(null);
    setActiveModal(null);

    const movingSt = movingStationId
      ? city.stations.find((s) => s.id === movingStationId)
      : undefined;
    const chosenLineId = movingSt?.lineId ?? lineId ?? city.lines[0].id;
    const chosenLine = city.lines.find((l) => l.id === chosenLineId) ?? city.lines[0];

    setRelocateStationId(movingStationId);
    setPlacementLineId(chosenLineId);
    setPlacementMode(true);
    relocateStationIdRef.current = movingStationId;
    placementLineIdRef.current = chosenLineId;

    const cityDef = getCityDef(city.cityId);
    let candidate: Vec2;
    if (movingSt) {
      candidate = { x: movingSt.pos.x, y: movingSt.pos.y };
    } else if (chosenLine.mode === 'ferry') {
      candidate =
        city.cityId === 'vespera-bay' ? { x: 1145, y: 740 } : { x: 1210, y: 1055 };
    } else {
      candidate =
        city.cityId === 'vespera-bay'
          ? { x: 1020, y: 690 }
          : { x: 1380, y: 890 };
    }

    placementCursorRef.current = candidate;
    const ev = evaluateStationPlacement(
      cityDef,
      city,
      candidate.x,
      candidate.y,
      chosenLineId,
      movingStationId
    );
    setPlacementEval(ev);
    stageRef.current?.setPlacementMode(true, ev);
  };

  const handleToggleTheme = () => {
    company.theme = company.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', company.theme);
    stageRef.current?.setTheme(company.theme);
    sfx.playClick();
    saveGameToStorage(stateRef.current);
    forceUiSync();
  };

  const handleToggleMute = () => {
    company.muted = !company.muted;
    sfx.setMuted(company.muted);
    if (!company.muted) sfx.playClick();
    saveGameToStorage(stateRef.current);
    forceUiSync();
  };

  const handleUpgrade = (stageKey: BottleneckStage) => {
    const res = upgradeStage(stateRef.current, stageKey);
    handleSimEvents(res.events);
    saveGameToStorage(stateRef.current);
    forceUiSync();
  };

  const handleSwitchCity = (cityId: CityId) => {
    exitPlacement();
    exitRouteEdit();
    setSelectedStationId(null);
    setActiveModal(null);
    const events = switchCity(stateRef.current, cityId, Date.now());
    handleSimEvents(events);
    saveGameToStorage(stateRef.current);
    forceUiSync();
  };

  return (
    <div className="game-shell">
      <TopBar
        company={company}
        city={city}
        onOpenCities={() => setActiveModal('cities')}
        onOpenGazette={() => setActiveModal('gazette')}
        onToggleTheme={handleToggleTheme}
        onToggleMute={handleToggleMute}
        onOpenCompany={() => setActiveModal('company')}
      />

      <div className={`workspace-body ${placementMode ? 'placing' : ''} ${routeEditLine ? 'editing' : ''}`}>
        <main className="map-pane" aria-label="Interactive city transit map">
          <div ref={hostRef} className="pixi-host" />

          {/* Floating Route HUD Strip showing exact vehicle counts, load bars, click badge to Edit Route & +1 Deploy */}
          <div className="map-badges-floating">
            {city.lines.map((line) => {
              const count = city.vehicles.filter((v) => v.lineId === line.id).length;
              const vDef = getVariantById(line.variantId);
              const loadPct = Math.round(line.loadFactor * 100);
              const canDeploy = city.cash >= vDef.vehicleCost;
              const isEditing = routeEditLineId === line.id;
              return (
                <div key={line.id} className={`route-hud-pill ${isEditing ? 'editing' : ''}`}>
                  <button
                    id={`route-badge-edit-${line.code}`}
                    type="button"
                    className="route-hud-badge-btn"
                    onClick={() => enterRouteEdit(line.id)}
                    title={isEditing ? `Finish editing ${line.code}` : `Edit route ${line.code}`}
                    aria-label={`Edit route ${line.code}`}
                  >
                    <span className="route-code" style={{ background: line.color }}>
                      {line.code}
                    </span>
                  </button>
                  <span className="route-unit-count" title={`${count} active ${line.mode} units`}>
                    <ModeIcon mode={line.mode} size={13} />
                    {count}
                  </span>
                  <div className="route-mini-load" title={`Load factor ${loadPct}%`}>
                    <div
                      className="route-mini-load-fill"
                      style={{
                        width: `${Math.max(6, loadPct)}%`,
                        background:
                          loadPct >= 88
                            ? 'var(--signal-crimson)'
                            : loadPct >= 65
                              ? 'var(--signal-amber)'
                              : line.color,
                      }}
                    />
                  </div>
                  <button
                    id={`quick-deploy-${line.code}`}
                    type="button"
                    className="route-quick-add"
                    disabled={!canDeploy}
                    onClick={() => {
                      const res = buyVehicle(stateRef.current, line.id);
                      handleSimEvents(res.events);
                      if (!res.ok && res.reason) showToast(res.reason);
                      saveGameToStorage(stateRef.current);
                      forceUiSync();
                    }}
                    title={`Deploy +1 ${vDef.name} (${formatMoney(vDef.vehicleCost)})`}
                    aria-label={`Deploy vehicle on ${line.code}`}
                  >
                    <IconPlus size={13} strokeWidth={3} />
                  </button>
                </div>
              );
            })}
            {city.goldenBoostRemainingSec > 0 && (
              <div className="boost-chip mono">
                2x Fares {Math.ceil(city.goldenBoostRemainingSec)}s
              </div>
            )}
            {city.telemetry.crisisStationCount > 0 && (
              <button
                type="button"
                className="crisis-banner-chip"
                onClick={() => {
                  const st = city.stations.find((s) => s.crisisActive);
                  if (st) setSelectedStationId(st.id);
                }}
              >
                <IconWarning size={14} />
                {city.telemetry.crisisStationCount} Crisis
              </button>
            )}
          </div>

          <div className="map-controls-floating">
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={() => stageRef.current?.adjustZoom(1.24)}
              aria-label="Zoom in"
            >
              <IconPlus size={16} />
            </button>
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={() => stageRef.current?.adjustZoom(0.8)}
              aria-label="Zoom out"
            >
              <IconMinus size={16} />
            </button>
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={() => stageRef.current?.recenter()}
              aria-label="Recenter map"
            >
              <IconRecenter size={16} />
            </button>
          </div>

          {selectedStation && !placementMode && !routeEditLine && (
            <StationInspector
              city={city}
              station={selectedStation}
              onClose={() => setSelectedStationId(null)}
              onBoostPlatform={(id) => {
                const res = boostStationPlatform(stateRef.current, id);
                handleSimEvents(res.events);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onEmergencyRelief={(id) => {
                const ev = emergencyRelief(stateRef.current, id);
                handleSimEvents(ev);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onMoveStation={(id) => enterPlacement(undefined, id)}
              onDeleteStation={(id) => {
                const res = deleteStation(stateRef.current, id);
                handleSimEvents(res.events);
                if (res.ok) {
                  setSelectedStationId(null);
                } else if (res.reason) {
                  showToast(res.reason);
                }
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onToggleLineMembership={(lineId, stationId, add) => {
                const res = add
                  ? addStationToLine(stateRef.current, lineId, stationId)
                  : removeStationFromLine(stateRef.current, lineId, stationId);
                sfx.playClick();
                handleSimEvents(res.events);
                if (!res.ok && res.reason) showToast(res.reason);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onEditLine={(lineId) => enterRouteEdit(lineId)}
              onDeployVehicleOnLine={(lineId, stId) => {
                const res = buyVehicle(stateRef.current, lineId, stId);
                handleSimEvents(res.events);
                if (!res.ok && res.reason) showToast(res.reason);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
            />
          )}

          {toast && !selectedStation && <div className="toast-banner">{toast}</div>}
        </main>

        <CommandConsole
          city={city}
          placementMode={placementMode}
          relocatingStationName={relocatingStation?.name ?? null}
          placementEval={placementEval}
          routeEditLine={routeEditLine}
          readyContractsCount={readyContractsCount}
          onUpgrade={handleUpgrade}
          onRepairAll={() => {
            const res = repairAllVehicles(stateRef.current);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onSurgeDown={() => {
            const ev = setSurgeHolding(stateRef.current, true);
            handleSimEvents(ev);
            forceUiSync();
          }}
          onSurgeUp={() => {
            setSurgeHolding(stateRef.current, false);
            forceUiSync();
          }}
          onEnterPlacement={() => enterPlacement()}
          onCancelPlacement={exitPlacement}
          onConfirmPlacement={confirmPlacementAction}
          onExitRouteEdit={exitRouteEdit}
          onResetRouteWaypoints={() => {
            if (!routeEditLineIdRef.current) return;
            const ev = resetLineWaypoints(stateRef.current, routeEditLineIdRef.current);
            sfx.playClick();
            handleSimEvents(ev);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onAddStopOnEditedLine={() => {
            const target = routeEditLineIdRef.current ?? undefined;
            enterPlacement(target);
          }}
          onOpenLines={() => setActiveModal('lines')}
          onOpenContracts={() => setActiveModal('contracts')}
          onOpenDispatchers={() => setActiveModal('dispatchers')}
          onOpenCities={() => setActiveModal('cities')}
        />
      </div>

      {activeModal === 'gazette' && (
        <GazetteModal
          city={city}
          companyName={company.name}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'lines' && (
        <LinesModal
          city={city}
          onClose={() => setActiveModal(null)}
          onBuyVehicle={(lineId) => {
            const res = buyVehicle(stateRef.current, lineId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onSellVehicle={(lineId) => {
            const res = sellVehicle(stateRef.current, lineId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onSelectVariant={(lineId, variantId) => {
            const res = setLineVariant(stateRef.current, lineId, variantId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onSetFareClass={(lineId, fc) => {
            const res = setLineFareClass(stateRef.current, lineId, fc);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onCreateLine={(mode) => {
            const res = createLine(stateRef.current, mode);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onUnlockMode={(mode) => {
            const res = unlockMode(stateRef.current, mode, Date.now());
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onPlaceOnLine={(lineId) => enterPlacement(lineId)}
          onEditRoute={(lineId) => enterRouteEdit(lineId)}
          onReorderStop={(lineId, fromIdx, toIdx) => {
            const res = reorderLineStop(stateRef.current, lineId, fromIdx, toIdx);
            sfx.playClick();
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onRemoveStop={(lineId, stationId) => {
            const res = removeStationFromLine(stateRef.current, lineId, stationId);
            sfx.playClick();
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
        />
      )}
      {activeModal === 'contracts' && (
        <ContractsModal
          city={city}
          onClose={() => setActiveModal(null)}
          onClaim={(ctId) => {
            const res = claimContract(stateRef.current, ctId);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
        />
      )}
      {activeModal === 'dispatchers' && (
        <DispatchersModal
          city={city}
          onClose={() => setActiveModal(null)}
          onTrigger={(id) => {
            const res = triggerDispatcher(stateRef.current, id);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
        />
      )}
      {activeModal === 'cities' && (
        <CitiesModal
          state={state}
          onClose={() => setActiveModal(null)}
          onSwitchCity={handleSwitchCity}
          onSendSeedGrant={(fromId, toId) => {
            const res = sendSeedGrant(stateRef.current, fromId, toId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
        />
      )}
      {activeModal === 'company' && (
        <CompanyModal
          state={state}
          onClose={() => setActiveModal(null)}
          onBuyMasterplan={(id) => {
            const res = buyMasterplanUpgrade(stateRef.current, id);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onToggleTheme={handleToggleTheme}
          onImportSave={onImportSave}
          onResetGame={onResetGame}
        />
      )}
      {offlineReport && (
        <OfflineModal report={offlineReport} onClose={() => setOfflineReport(null)} />
      )}
    </div>
  );
}
