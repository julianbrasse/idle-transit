import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { WorldStage } from '../render/WorldStage';
import { getCityDef } from '../sim/cities';
import {
  boostStationPlatform,
  buyVehicle,
  collectDrone,
  emergencyRelief,
  formatMoney,
  placeStation,
  repairAllVehicles,
  repairVehicle,
  sendSeedGrant,
  setLineVariant,
  setSurgeHolding,
  switchCity,
  tickSimulation,
  triggerDispatcher,
  unlockSecondMode,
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
import { DispatchersModal } from './DispatchersModal';
import { GazetteModal } from './GazetteModal';
import { IconMinus, IconPlus, IconRecenter, IconWarning } from './Icons';
import { LinesModal } from './LinesModal';
import { OfflineModal } from './OfflineModal';
import { StationInspector } from './StationInspector';
import { TopBar } from './TopBar';

type ActiveModal = null | 'gazette' | 'lines' | 'dispatchers' | 'cities' | 'company';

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

  const [, setUiTick] = useState(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(initialOfflineReport);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [placementMode, setPlacementMode] = useState(false);
  const [placementLineId, setPlacementLineId] = useState<string | undefined>(undefined);
  const [placementEval, setPlacementEval] = useState<PlacementEvaluation | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const placementModeRef = useRef(false);
  const placementLineIdRef = useRef<string | undefined>(undefined);
  const placementCursorRef = useRef<Vec2>({ x: 300, y: 260 });

  placementModeRef.current = placementMode;
  placementLineIdRef.current = placementLineId;

  const forceUiSync = () => setUiTick((t) => t + 1);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  const handleSimEvents = (events: SimEvent[]) => {
    for (const ev of events) {
      if (ev.kind === 'station-placed') {
        sfx.playPlaceStation();
        if (ev.pos) stageRef.current?.spawnSurgeRipple(ev.pos.x, ev.pos.y, 0x22d3ee, 150);
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'upgrade' || ev.kind === 'repair' || ev.kind === 'mode-unlocked') {
        sfx.playUpgrade();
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
          stageRef.current?.spawnSurgeRipple(ev.pos.x, ev.pos.y, 0xfbbf24, 210);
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

  // Mount PixiJS living world + unified rAF simulation loop
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    sfx.setMuted(Boolean(stateRef.current.company?.muted));

    const stage = new WorldStage(host, {
      onStationTap: (stationId) => {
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
      onPlacementMove: (worldPos) => {
        placementCursorRef.current = worldPos;
        const st = stateRef.current;
        const ev = evaluateStationPlacement(
          getCityDef(st.activeCityId),
          st.cities[st.activeCityId],
          worldPos.x,
          worldPos.y,
          placementLineIdRef.current
        );
        setPlacementEval(ev);
        stage.setPlacementMode(true, ev);
      },
      onPlacementTap: (worldPos) => {
        placementCursorRef.current = worldPos;
        const st = stateRef.current;
        const ev = evaluateStationPlacement(
          getCityDef(st.activeCityId),
          st.cities[st.activeCityId],
          worldPos.x,
          worldPos.y,
          placementLineIdRef.current
        );
        setPlacementEval(ev);
        stage.setPlacementMode(true, ev);
      },
    });
    stageRef.current = stage;
    stage.init(stateRef.current.activeCityId).catch(() => {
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

  const enterPlacement = (lineId?: string) => {
    sfx.playClick();
    setSelectedStationId(null);
    setActiveModal(null);
    const chosenLineId = lineId ?? city.lines[0].id;
    setPlacementLineId(chosenLineId);
    setPlacementMode(true);
    // Provide an immediately helpful smart initial candidate near open district
    const cityDef = getCityDef(city.cityId);
    const fallbackSpot =
      city.cityId === 'vespera-bay'
        ? { x: 295, y: 260 }
        : { x: 350, y: 185 };
    const candidate = city.stations.length <= 3 ? fallbackSpot : { x: cityDef.worldWidth * 0.5, y: cityDef.worldHeight * 0.35 };
    placementCursorRef.current = candidate;
    const ev = evaluateStationPlacement(cityDef, city, candidate.x, candidate.y, chosenLineId);
    setPlacementEval(ev);
    stageRef.current?.setPlacementMode(true, ev);
  };

  const exitPlacement = () => {
    setPlacementMode(false);
    setPlacementEval(null);
    stageRef.current?.setPlacementMode(false, null);
  };

  const handleConfirmPlacement = () => {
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

  const handleUpgrade = (stageKey: BottleneckStage) => {
    const res = upgradeStage(stateRef.current, stageKey);
    handleSimEvents(res.events);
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

  const handleSwitchCity = (cityId: CityId) => {
    exitPlacement();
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
        onToggleMute={handleToggleMute}
        onOpenCompany={() => setActiveModal('company')}
      />

      <div className={`workspace-body ${placementMode ? 'placing' : ''}`}>
        <main className="map-pane" aria-label="Interactive city transit map">
          <div ref={hostRef} className="pixi-host" />

          <div className="map-badges-floating">
            {city.lines.map((line) => (
              <div key={line.id} className="route-chip">
                <span className="route-code" style={{ background: line.color }}>
                  {line.code}
                </span>
                <span className="mono">{Math.round(city.telemetry.avgLoadFactor * 100)}%</span>
              </div>
            ))}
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
              onClick={() => stageRef.current?.adjustZoom(1.22)}
              aria-label="Zoom in"
            >
              <IconPlus size={16} />
            </button>
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={() => stageRef.current?.adjustZoom(0.82)}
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

          {selectedStation && !placementMode && (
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
            />
          )}

          {toast && !selectedStation && <div className="toast-banner">{toast}</div>}
        </main>

        <CommandConsole
          city={city}
          placementMode={placementMode}
          placementEval={placementEval}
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
          onConfirmPlacement={handleConfirmPlacement}
          onOpenLines={() => setActiveModal('lines')}
          onOpenDispatchers={() => setActiveModal('dispatchers')}
          onOpenCities={() => setActiveModal('cities')}
          onOpenCompany={() => setActiveModal('company')}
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
          onUnlockSecondMode={() => {
            const res = unlockSecondMode(stateRef.current, Date.now());
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onPlaceOnLine={(lineId) => enterPlacement(lineId)}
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
