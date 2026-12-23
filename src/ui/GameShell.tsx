import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { WorldStage } from '../render/WorldStage';
import { DISPATCHERS, TRANSIT_COLORS, getVariantById } from '../sim/catalog';
import { getCityDef } from '../sim/cities';
import {
  addStationToLine,
  advanceOnboarding,
  assignDispatcher,
  boostStationPlatform,
  buyMasterplanUpgrade,
  buyVehicle,
  claimAllContracts,
  claimContract,
  collectDrone,
  connectStationToNearestLine,
  createLineWithStops,
  deleteStation,
  dismissOnboarding,
  emergencyRelief,
  formatMoney,
  getLineVehicleCap,
  getVehicleDeployCost,
  hireDispatcher,
  moveStation,
  placeStation,
  removeStationFromLine,
  renameStation,
  reorderLineStop,
  repairAllVehicles,
  repairVehicle,
  resetLineWaypoints,
  respondToCivicEvent,
  sellVehicle,
  sendCityTransfer,
  setLineCode,
  setLineColor,
  setLineSegmentWaypoint,
  setLineVariant,
  setModeFarePrice,
  setSurgeHolding,
  switchCity,
  tickSimulation,
  toggleLineLoop,
  triggerCharterPrestige,
  triggerDispatcher,
  unlockDistrict,
  unlockTechMode,
  unlockVariant,
  upgradeDispatcher,
  upgradeInterchange,
  upgradeInternationalGateway,
  upgradeLine,
  upgradeStage,
  upgradeVariant,
  type SimEvent,
} from '../sim/engine';
import { evaluateStationPlacement } from '../sim/placement';
import { saveGameToStorage } from '../sim/storage';
import type {
  BottleneckStage,
  CityId,
  DraftLineStop,
  GameState,
  OfflineReport,
  PlacementEvaluation,
  TransitMode,
  Vec2,
} from '../sim/types';
import { CitiesModal } from './CitiesModal';
import { CityStatsModal } from './CityStatsModal';
import { CommandConsole } from './CommandConsole';
import { CompanyModal } from './CompanyModal';
import { ContractsModal } from './ContractsModal';
import { DispatchersModal } from './DispatchersModal';
import { GazetteModal } from './GazetteModal';
import {
  IconChevronRight,
  IconClose,
  IconHeatmap,
  IconMiniMap,
  IconMinus,
  IconPlus,
  IconRecenter,
  IconWarning,
  ModeIcon,
} from './Icons';
import { LinesModal } from './LinesModal';
import { MiniMap } from './MiniMap';
import { OfflineModal } from './OfflineModal';
import { ResearchModal } from './ResearchModal';
import { StationInspector } from './StationInspector';
import { TopBar } from './TopBar';

type ActiveModal =
  | null
  | 'gazette'
  | 'lines'
  | 'research'
  | 'contracts'
  | 'dispatchers'
  | 'cities'
  | 'company'
  | 'stats';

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
  const [statsTab, setStatsTab] = useState<'morale' | 'finance'>('morale');
  const [expandedLineId, setExpandedLineId] = useState<string | null>(null);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(initialOfflineReport);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [placementMode, setPlacementMode] = useState(false);
  const [createTab, setCreateTab] = useState<'station' | 'line'>('station');
  const [relocateStationId, setRelocateStationId] = useState<string | undefined>(undefined);
  const [placementLineId, setPlacementLineId] = useState<string | undefined>(undefined);
  const [placementEval, setPlacementEval] = useState<PlacementEvaluation | null>(null);
  const [routeEditLineId, setRouteEditLineId] = useState<string | null>(null);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Draft line state for unified Create -> + New Line
  const [draftLineMode, setDraftLineMode] = useState<TransitMode>('bus');
  const [draftLineCode, setDraftLineCode] = useState('');
  const [draftLineColor, setDraftLineColor] = useState(TRANSIT_COLORS[0].hex);
  const [draftLineStops, setDraftLineStops] = useState<DraftLineStop[]>([]);

  const placementModeRef = useRef(false);
  const createTabRef = useRef<'station' | 'line'>('station');
  const placementLineIdRef = useRef<string | undefined>(undefined);
  const relocateStationIdRef = useRef<string | undefined>(undefined);
  const routeEditLineIdRef = useRef<string | null>(null);
  const draftLineModeRef = useRef<TransitMode>('bus');
  const draftLineColorRef = useRef<string>(TRANSIT_COLORS[0].hex);
  const draftLineStopsRef = useRef<DraftLineStop[]>([]);
  const initialHub = getCityDef(initialState.activeCityId).hubPos;
  const placementCursorRef = useRef<Vec2>({ x: initialHub.x + 120, y: initialHub.y - 120 });

  placementModeRef.current = placementMode;
  createTabRef.current = createTab;
  placementLineIdRef.current = placementLineId;
  relocateStationIdRef.current = relocateStationId;
  routeEditLineIdRef.current = routeEditLineId;
  draftLineModeRef.current = draftLineMode;
  draftLineColorRef.current = draftLineColor;
  draftLineStopsRef.current = draftLineStops;

  const forceUiSync = () => setUiTick((t) => t + 1);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  // Sync draft line preview onto WorldStage
  useEffect(() => {
    const active = placementMode && !relocateStationId && createTab === 'line';
    stageRef.current?.setDraftLine(active, draftLineMode, draftLineColor, draftLineStops);
  }, [placementMode, relocateStationId, createTab, draftLineMode, draftLineColor, draftLineStops]);

  // Keep DOM data-theme synchronized with company.theme
  useEffect(() => {
    const theme = stateRef.current.company?.theme ?? 'dark';
    document.documentElement.setAttribute('data-theme', theme);
  });

  // Desktop keyboard shortcuts (strictly ignores text inputs)
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.key === 'Escape') {
        if (activeModal) {
          setActiveModal(null);
        } else if (placementMode) {
          exitPlacement();
        } else if (routeEditLineId) {
          exitRouteEdit();
        } else if (selectedStationId) {
          setSelectedStationId(null);
        }
        return;
      }
      if (e.code === 'Space' && !activeModal) {
        e.preventDefault();
        if (!e.repeat) {
          const ev = setSurgeHolding(stateRef.current, true);
          handleSimEvents(ev);
          forceUiSync();
        }
        return;
      }
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'h') {
        sfx.playClick();
        setShowHeatmap((prev) => {
          const next = !prev;
          stageRef.current?.setHeatmapEnabled(next);
          return next;
        });
      } else if (k === 'm') {
        setActiveModal((prev) => (prev === 'dispatchers' ? null : 'dispatchers'));
      } else if (k === 'l') {
        setActiveModal((prev) => (prev === 'lines' ? null : 'lines'));
      } else if (k === 'r') {
        setActiveModal((prev) => (prev === 'research' ? null : 'research'));
      } else if (k === 'f') {
        setStatsTab('finance');
        setActiveModal((prev) => (prev === 'stats' ? null : 'stats'));
      } else if ((k === 'c' || k === 'p') && !activeModal) {
        if (placementMode) exitPlacement();
        else enterPlacement(undefined, undefined, 'station');
      } else if (k === 'arrowleft' || k === 'a') {
        const vp = stageRef.current?.getViewportWorldRect();
        if (vp) stageRef.current?.panTo({ x: vp.x + vp.w * 0.35, y: vp.y + vp.h * 0.5 });
      } else if (k === 'arrowright' || k === 'd') {
        const vp = stageRef.current?.getViewportWorldRect();
        if (vp) stageRef.current?.panTo({ x: vp.x + vp.w * 0.65, y: vp.y + vp.h * 0.5 });
      } else if (k === 'arrowup' || k === 'w') {
        const vp = stageRef.current?.getViewportWorldRect();
        if (vp) stageRef.current?.panTo({ x: vp.x + vp.w * 0.5, y: vp.y + vp.h * 0.35 });
      } else if (k === 'arrowdown' || k === 's') {
        const vp = stageRef.current?.getViewportWorldRect();
        if (vp) stageRef.current?.panTo({ x: vp.x + vp.w * 0.5, y: vp.y + vp.h * 0.65 });
      } else if (k === '+' || k === '=') {
        stageRef.current?.adjustZoom(1.24);
      } else if (k === '-') {
        stageRef.current?.adjustZoom(0.8);
      } else if (k === '0') {
        stageRef.current?.recenter();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSurgeHolding(stateRef.current, false);
        forceUiSync();
      }
    };
    const onBlur = () => {
      setSurgeHolding(stateRef.current, false);
      forceUiSync();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeModal, placementMode, routeEditLineId, selectedStationId]);

  const handleSimEvents = (events: SimEvent[]) => {
    const now = performance.now();
    for (const ev of events) {
      if (
        ev.kind === 'station-placed' ||
        ev.kind === 'station-moved' ||
        ev.kind === 'line-created' ||
        ev.kind === 'district-unlocked'
      ) {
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
        ev.kind === 'masterplan' ||
        ev.kind === 'variant-unlocked' ||
        ev.kind === 'variant-upgraded' ||
        ev.kind === 'gateway-upgraded' ||
        ev.kind === 'interchange-upgraded' ||
        ev.kind === 'transfer-sent'
      ) {
        if (ev.kind === 'upgrade' && ev.message?.includes('Lv')) {
          sfx.playLineUpgrade();
        } else if (ev.kind === 'gateway-upgraded' || ev.kind === 'interchange-upgraded') {
          sfx.playDrone(true);
        } else {
          sfx.playUpgrade();
        }
        if (ev.pos) stageRef.current?.spawnSurgeRipple(ev.pos.x, ev.pos.y, 0xf59e0b, 185);
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'error') {
        sfx.playCrisisAlert();
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'contract-claimed') {
        sfx.playContractClaim();
        if (ev.message) showToast(ev.message);
      } else if (ev.kind === 'civic-event' || ev.kind === 'prestige') {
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
        sfx.playCitySwitch();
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
    setDraftLineStops([]);
    stageRef.current?.setPlacementMode(false, null);
    stageRef.current?.setDraftLine(false, draftLineModeRef.current, draftLineColorRef.current, []);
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
        // Creating a new line: clicking stations toggles them into the draft stop sequence!
        if (placementModeRef.current && !relocateStationIdRef.current && createTabRef.current === 'line') {
          const curCity = stateRef.current.cities[stateRef.current.activeCityId];
          const st = curCity.stations.find((s) => s.id === stationId);
          if (!st) return;
          sfx.playClick();
          setDraftLineStops((prev) => {
            const existingIdx = prev.findIndex((d) => d.stationId === stationId);
            if (existingIdx !== -1) {
              return prev.filter((_, i) => i !== existingIdx);
            }
            const mode = draftLineModeRef.current;
            if (mode === 'ferry' && !st.isDock) {
              showToast('Ferry lines only connect waterfront docks');
              return prev;
            }
            if (mode !== 'ferry' && st.isDock) {
              showToast('Land lines cannot use ferry docks');
              return prev;
            }
            return [...prev, { stationId, pos: { x: st.pos.x, y: st.pos.y } }];
          });
          return;
        }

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
      onDistrictTap: (districtId) => {
        const res = unlockDistrict(stateRef.current, districtId);
        handleSimEvents(res.events);
        if (!res.ok && res.reason) {
          showToast(res.reason);
        } else {
          saveGameToStorage(stateRef.current);
          if (placementModeRef.current && createTabRef.current === 'station') {
            evaluateCursor(placementCursorRef.current, stage);
          }
        }
        forceUiSync();
      },
      onDraftLineTap: (worldPos) => {
        if (!placementModeRef.current || relocateStationIdRef.current || createTabRef.current !== 'line') {
          return;
        }
        sfx.playClick();
        setDraftLineStops((prev) => [...prev, { pos: { x: Math.round(worldPos.x), y: Math.round(worldPos.y) } }]);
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
      onDragConnectStations: (lineId, fromStationId, toStationId) => {
        const curCity = stateRef.current.cities[stateRef.current.activeCityId];
        const ln = curCity.lines.find((l) => l.id === lineId);
        if (!ln) return;
        const fromIdx = ln.stopIds.indexOf(fromStationId);
        const toIdx = ln.stopIds.indexOf(toStationId);
        if (fromIdx === -1) return;
        const isClosingLoop =
          !ln.isLoop &&
          ln.stopIds.length >= 3 &&
          toIdx !== -1 &&
          ((fromIdx === 0 && toIdx === ln.stopIds.length - 1) ||
            (fromIdx === ln.stopIds.length - 1 && toIdx === 0));
        if (isClosingLoop) {
          const res = toggleLineLoop(stateRef.current, lineId);
          handleSimEvents(res.events);
          if (!res.ok && res.reason) showToast(res.reason);
        } else if (toIdx === -1) {
          const res = addStationToLine(stateRef.current, lineId, toStationId);
          sfx.playPlaceStation();
          handleSimEvents(res.events);
          if (!res.ok && res.reason) showToast(res.reason);
        } else {
          sfx.playClick();
          showToast('Drag to an unserved station or opposite terminus to loop');
        }
        saveGameToStorage(stateRef.current);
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

  const enterPlacement = (
    lineId?: string,
    movingStationId?: string,
    tab: 'station' | 'line' = 'station'
  ) => {
    sfx.playClick();
    exitRouteEdit();
    setSelectedStationId(null);
    setActiveModal(null);
    setCreateTab(tab);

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

    if (tab === 'line') {
      const unlocked = company.unlockedTechModes ?? ['bus'];
      const nextMode = unlocked.includes(draftLineMode) ? draftLineMode : unlocked[0];
      setDraftLineMode(nextMode);
      setDraftLineStops([]);
      setDraftLineCode('');
      setDraftLineColor(TRANSIT_COLORS[city.lines.length % TRANSIT_COLORS.length].hex);
      stageRef.current?.setPlacementMode(false, null);
      return;
    }

    const cityDef = getCityDef(city.cityId);
    let candidate: Vec2;
    if (movingSt) {
      candidate = { x: movingSt.pos.x, y: movingSt.pos.y };
    } else if (chosenLine.mode === 'ferry') {
      candidate = { ...cityDef.ferryStarterStops[0].pos };
    } else {
      candidate = {
        x: Math.round(cityDef.hubPos.x + 180),
        y: Math.round(cityDef.hubPos.y - 160),
      };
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

  const handleChangeCreateTab = (tab: 'station' | 'line') => {
    sfx.playClick();
    setCreateTab(tab);
    if (tab === 'line') {
      const unlocked = company.unlockedTechModes ?? ['bus'];
      if (!unlocked.includes(draftLineMode)) setDraftLineMode(unlocked[0]);
      setDraftLineStops([]);
      setDraftLineCode('');
      setDraftLineColor(TRANSIT_COLORS[city.lines.length % TRANSIT_COLORS.length].hex);
      stageRef.current?.setPlacementMode(false, null);
    } else {
      evaluateCursor(placementCursorRef.current, stageRef.current);
    }
  };

  const handleSelectPlacementLine = (lineId: string) => {
    sfx.playClick();
    setPlacementLineId(lineId);
    placementLineIdRef.current = lineId;
    const st = stateRef.current;
    const curCity = st.cities[st.activeCityId];
    const cityDef = getCityDef(curCity.cityId);
    const chosenLine = curCity.lines.find((l) => l.id === lineId);
    if (chosenLine?.mode === 'ferry') {
      placementCursorRef.current = { ...cityDef.ferryStarterStops[0].pos };
    }
    evaluateCursor(placementCursorRef.current, stageRef.current);
  };

  const handleUnlockDistrict = (districtId: string) => {
    const res = unlockDistrict(stateRef.current, districtId);
    handleSimEvents(res.events);
    if (!res.ok && res.reason) {
      showToast(res.reason);
    } else {
      saveGameToStorage(stateRef.current);
      if (placementModeRef.current && createTabRef.current === 'station') {
        evaluateCursor(placementCursorRef.current, stageRef.current);
      }
    }
    forceUiSync();
  };

  const handleLaunchDraftLine = () => {
    const res = createLineWithStops(
      stateRef.current,
      {
        mode: draftLineMode,
        code: draftLineCode,
        color: draftLineColor,
        stops: draftLineStops,
      },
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
    const events = switchCity(stateRef.current, cityId, Date.now());
    const blocked = events.some((e) => e.kind === 'error');
    handleSimEvents(events);
    if (blocked) return;
    exitPlacement();
    exitRouteEdit();
    setSelectedStationId(null);
    setActiveModal(null);
    saveGameToStorage(stateRef.current);
    forceUiSync();
  };

  const handleOpenLineDetails = (lineId: string) => {
    sfx.playClick();
    exitRouteEdit();
    setSelectedStationId(null);
    setExpandedLineId(lineId);
    setActiveModal('lines');
  };

  const handleFocusGateway = () => {
    sfx.playClick();
    setActiveModal(null);
    exitPlacement();
    exitRouteEdit();
    const gw = city.stations.find((s) => s.isInternationalGateway);
    if (gw) {
      setSelectedStationId(gw.id);
      stageRef.current?.panTo(gw.pos, 0.72);
    }
  };

  const openStatsModal = (tab: 'morale' | 'finance') => {
    sfx.playClick();
    setStatsTab(tab);
    setActiveModal('stats');
  };

  return (
    <div className="game-shell">
      <TopBar
        company={company}
        city={city}
        onOpenStats={openStatsModal}
        onOpenResearch={() => setActiveModal('research')}
        onOpenGazette={() => setActiveModal('gazette')}
        onToggleTheme={handleToggleTheme}
        onToggleMute={handleToggleMute}
        onOpenCompany={() => setActiveModal('company')}
      />

      <div className={`workspace-body ${placementMode ? 'placing' : ''} ${routeEditLine ? 'editing' : ''}`}>
        <main className="map-pane" aria-label="Interactive city transit map">
          <div ref={hostRef} className="pixi-host" />

          {/* Floating Route HUD Strip */}
          <div className="map-badges-floating">
            {city.lines.map((line) => {
              const count = city.vehicles.filter((v) => v.lineId === line.id).length;
              const cap = getLineVehicleCap(line, company);
              const vDef = getVariantById(line.variantId);
              const deployCost = getVehicleDeployCost(city, line, vDef);
              const loadPct = Math.round(line.loadFactor * 100);
              const canDeploy = count < cap && city.cash >= deployCost;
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
                  <span className="route-unit-count" title={`${count}/${cap} active ${line.mode} units`}>
                    <ModeIcon mode={line.mode} size={13} />
                    {count}/{cap}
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
                    title={
                      count >= cap
                        ? `${line.code} fleet cap reached (${count}/${cap}). Upgrade Depot.`
                        : `Deploy +1 ${vDef.name} (${formatMoney(deployCost)})`
                    }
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
            {city.dispatchers
              .filter((d) => d.hired && (d.activeRemainingSec > 0 || d.assignedTargetId))
              .map((dr) => {
                const def = DISPATCHERS.find((x) => x.id === dr.id);
                if (!def) return null;
                const active = dr.activeRemainingSec > 0;
                const targetLabel =
                  dr.assignedTargetId === 'hub'
                    ? 'HUB'
                    : city.lines.find((l) => l.id === dr.assignedTargetId)?.code ?? '';
                return (
                  <button
                    key={dr.id}
                    type="button"
                    className={`crew-hud-chip mono ${active ? 'active' : ''}`}
                    onClick={() => setActiveModal('dispatchers')}
                    title={`${def.name} Lv ${dr.level} — tap to manage Crew`}
                  >
                    {def.name.split(' ')[0]}
                    {targetLabel ? ` @${targetLabel}` : ''}
                    {active ? ` ${Math.ceil(dr.activeRemainingSec)}s` : ''}
                  </button>
                );
              })}
            {city.telemetry.crisisStationCount > 0 && (
              <button
                type="button"
                className="crisis-banner-chip"
                onClick={() => {
                  const st = city.stations.find((s) => s.crisisActive);
                  if (st) {
                    setSelectedStationId(st.id);
                    stageRef.current?.panTo(st.pos, 0.85);
                  }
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
            <button
              id="heatmap-toggle-btn"
              type="button"
              className={`map-ctrl-btn ${showHeatmap ? 'active-heat' : ''}`}
              onClick={() => {
                sfx.playClick();
                setShowHeatmap((prev) => {
                  const next = !prev;
                  stageRef.current?.setHeatmapEnabled(next);
                  return next;
                });
              }}
              aria-label={showHeatmap ? 'Hide crowd heatmap' : 'Show crowd heatmap'}
              title="Toggle live crowd & demand heatmap"
            >
              <IconHeatmap size={16} />
            </button>
            <button
              id="minimap-toggle-btn"
              type="button"
              className={`map-ctrl-btn ${showMiniMap ? 'active' : ''}`}
              onClick={() => {
                sfx.playClick();
                setShowMiniMap((v) => !v);
              }}
              aria-label={showMiniMap ? 'Hide mini-map' : 'Show mini-map'}
              title="Toggle overview mini-map"
            >
              <IconMiniMap size={16} />
            </button>
          </div>

          {showMiniMap && !placementMode && !routeEditLine && (
            <MiniMap
              city={city}
              viewport={
                stageRef.current?.getViewportWorldRect() ?? {
                  x: 0,
                  y: 0,
                  w: getCityDef(city.cityId).worldWidth,
                  h: getCityDef(city.cityId).worldHeight,
                }
              }
              onPanTo={(pos) => {
                sfx.playClick();
                stageRef.current?.panTo(pos);
              }}
            />
          )}

          {(company.onboardingStep ?? 3) < 3 &&
            !selectedStation &&
            !placementMode &&
            !routeEditLine &&
            !activeModal && (
              <div className="onboarding-pill" id="onboarding-hint-pill" role="status">
                <span className="onboarding-step-badge mono">
                  {(company.onboardingStep ?? 0) + 1}/3
                </span>
                <span className="onboarding-text">
                  {(company.onboardingStep ?? 0) === 0
                    ? 'Tap Create to place stations or draw new lines'
                    : (company.onboardingStep ?? 0) === 1
                      ? 'Tap a line badge (B1) to bend routes or loop'
                      : 'Tap Treasury or Happiness above for fares & districts'}
                </span>
                <button
                  id="onboarding-next-btn"
                  type="button"
                  className="onboarding-icon-btn"
                  onClick={() => {
                    sfx.playClick();
                    advanceOnboarding(stateRef.current);
                    saveGameToStorage(stateRef.current);
                    forceUiSync();
                  }}
                  aria-label="Next hint"
                >
                  <IconChevronRight size={14} />
                </button>
                <button
                  id="onboarding-dismiss-btn"
                  type="button"
                  className="onboarding-icon-btn"
                  onClick={() => {
                    sfx.playClick();
                    dismissOnboarding(stateRef.current);
                    saveGameToStorage(stateRef.current);
                    forceUiSync();
                  }}
                  aria-label="Dismiss hints"
                >
                  <IconClose size={13} />
                </button>
              </div>
            )}

          {selectedStation && !placementMode && !routeEditLine && (
            <StationInspector
              key={selectedStation.id}
              company={company}
              city={city}
              station={selectedStation}
              onClose={() => setSelectedStationId(null)}
              onBoostPlatform={(id) => {
                const res = boostStationPlatform(stateRef.current, id);
                handleSimEvents(res.events);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onUpgradeInterchange={(id) => {
                const res = upgradeInterchange(stateRef.current, id);
                handleSimEvents(res.events);
                if (!res.ok && res.reason) showToast(res.reason);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onEmergencyRelief={(id) => {
                const ev = emergencyRelief(stateRef.current, id);
                handleSimEvents(ev);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onMoveStation={(id) => enterPlacement(undefined, id, 'station')}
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
              onRenameStation={(id, name) => {
                const res = renameStation(stateRef.current, id, name);
                handleSimEvents(res.events);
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
              onOpenLineDetails={handleOpenLineDetails}
              onDeployVehicleOnLine={(lineId, stId) => {
                const res = buyVehicle(stateRef.current, lineId, stId);
                handleSimEvents(res.events);
                if (!res.ok && res.reason) showToast(res.reason);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onConnectNearest={(stId) => {
                const res = connectStationToNearestLine(stateRef.current, stId);
                handleSimEvents(res.events);
                if (res.ok && res.lineCode) {
                  showToast(`Connected to ${res.lineCode}`);
                } else if (res.reason) {
                  showToast(res.reason);
                }
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
              onUpgradeGateway={() => {
                const res = upgradeInternationalGateway(stateRef.current, Date.now());
                handleSimEvents(res.events);
                if (!res.ok && res.reason) showToast(res.reason);
                saveGameToStorage(stateRef.current);
                forceUiSync();
              }}
            />
          )}

          {placementMode && createTab === 'station' && placementEval && (
            <div
              className={`placement-pin-pill mono ${placementEval.valid ? 'valid' : 'invalid'}`}
              id="placement-pin-pill"
              role="status"
            >
              {placementEval.valid
                ? `${placementEval.districtName} · ${placementEval.effectiveDemandPerMin}/m · $${placementEval.cost.toLocaleString()}`
                : placementEval.lockedDistrictId
                  ? `Locked: ${placementEval.districtName} (${formatMoney(placementEval.lockedDistrictCost ?? 0)})`
                  : placementEval.reason ?? 'Invalid site'}
            </div>
          )}

          {toast && !selectedStation && !placementMode && <div className="toast-banner">{toast}</div>}
        </main>

        <CommandConsole
          company={company}
          city={city}
          placementMode={placementMode}
          createTab={createTab}
          placementLineId={placementLineId}
          relocatingStationName={relocatingStation?.name ?? null}
          placementEval={placementEval}
          draftLineMode={draftLineMode}
          draftLineCode={draftLineCode}
          draftLineColor={draftLineColor}
          draftLineStops={draftLineStops}
          routeEditLine={routeEditLine}
          readyContractsCount={readyContractsCount}
          onUpgrade={handleUpgrade}
          onRepairAll={() => {
            const res = repairAllVehicles(stateRef.current);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onFocusBrokenVehicle={() => {
            const v = city.vehicles.find((veh) => veh.brokenDown);
            if (v) {
              sfx.playClick();
              stageRef.current?.panTo(v.pos, 0.85);
            }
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
          onEnterPlacement={(tab) => enterPlacement(undefined, undefined, tab ?? 'station')}
          onChangeCreateTab={handleChangeCreateTab}
          onSelectPlacementLine={handleSelectPlacementLine}
          onUnlockDistrict={handleUnlockDistrict}
          onCancelPlacement={exitPlacement}
          onConfirmPlacement={confirmPlacementAction}
          onChangeDraftLineMode={(m) => {
            sfx.playClick();
            setDraftLineMode(m);
            setDraftLineStops([]);
          }}
          onChangeDraftLineCode={setDraftLineCode}
          onChangeDraftLineColor={setDraftLineColor}
          onRemoveDraftStop={(idx) =>
            setDraftLineStops((prev) => prev.filter((_, i) => i !== idx))
          }
          onClearDraftStops={() => setDraftLineStops([])}
          onLaunchDraftLine={handleLaunchDraftLine}
          onExitRouteEdit={exitRouteEdit}
          onResetRouteWaypoints={() => {
            if (!routeEditLineIdRef.current) return;
            const ev = resetLineWaypoints(stateRef.current, routeEditLineIdRef.current);
            sfx.playClick();
            handleSimEvents(ev);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onToggleLoop={() => {
            if (!routeEditLineIdRef.current) return;
            const res = toggleLineLoop(stateRef.current, routeEditLineIdRef.current);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onAddStopOnEditedLine={() => {
            const target = routeEditLineIdRef.current ?? undefined;
            enterPlacement(target, undefined, 'station');
          }}
          onOpenLineDetails={handleOpenLineDetails}
          onOpenLines={() => {
            setExpandedLineId(null);
            setActiveModal('lines');
          }}
          onOpenResearch={() => setActiveModal('research')}
          onOpenContracts={() => setActiveModal('contracts')}
          onOpenDispatchers={() => setActiveModal('dispatchers')}
          onOpenCities={() => setActiveModal('cities')}
        />
      </div>

      {activeModal === 'stats' && (
        <CityStatsModal
          company={company}
          city={city}
          initialTab={statsTab}
          onClose={() => setActiveModal(null)}
          onSetModeFare={(mode, price) => {
            const res = setModeFarePrice(stateRef.current, mode, price);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onUnlockDistrict={handleUnlockDistrict}
        />
      )}
      {activeModal === 'gazette' && (
        <GazetteModal
          city={city}
          companyName={company.name}
          onClose={() => setActiveModal(null)}
          onRespondEvent={(accept) => {
            const res = respondToCivicEvent(stateRef.current, accept);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
        />
      )}
      {activeModal === 'lines' && (
        <LinesModal
          company={company}
          city={city}
          initialExpandedLineId={expandedLineId}
          onClose={() => {
            setActiveModal(null);
            setExpandedLineId(null);
          }}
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
          onUpgradeLine={(lineId, kind) => {
            const res = upgradeLine(stateRef.current, lineId, kind);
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
          onUnlockVariant={(variantId) => {
            const res = unlockVariant(stateRef.current, variantId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onUpgradeVariant={(variantId) => {
            const res = upgradeVariant(stateRef.current, variantId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onStartCreateLine={() => enterPlacement(undefined, undefined, 'line')}
          onPlaceOnLine={(lineId) => enterPlacement(lineId, undefined, 'station')}
          onEditRoute={(lineId) => enterRouteEdit(lineId)}
          onToggleLoop={(lineId) => {
            const res = toggleLineLoop(stateRef.current, lineId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onSetLineCode={(lineId, code) => {
            const res = setLineCode(stateRef.current, lineId, code);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onSetLineColor={(lineId, hex) => {
            const res = setLineColor(stateRef.current, lineId, hex);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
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
          onOpenResearch={() => setActiveModal('research')}
          onOpenFares={() => openStatsModal('finance')}
        />
      )}
      {activeModal === 'research' && (
        <ResearchModal
          state={state}
          onClose={() => setActiveModal(null)}
          onBuyMasterplan={(id) => {
            const res = buyMasterplanUpgrade(stateRef.current, id);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onUnlockTechMode={(mode) => {
            const res = unlockTechMode(stateRef.current, mode, Date.now());
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onUnlockVariant={(variantId) => {
            const res = unlockVariant(stateRef.current, variantId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onUpgradeVariant={(variantId) => {
            const res = upgradeVariant(stateRef.current, variantId);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onTriggerPrestige={() => {
            const res = triggerCharterPrestige(stateRef.current, Date.now());
            handleSimEvents(res.events);
            if (res.ok) {
              setSelectedStationId(null);
              exitRouteEdit();
              exitPlacement();
              stageRef.current?.recenter();
              setActiveModal(null);
            } else if (res.reason) {
              showToast(res.reason);
            }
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
          onClaimAll={() => {
            const res = claimAllContracts(stateRef.current);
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
          onHire={(id) => {
            const res = hireDispatcher(stateRef.current, id);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onUpgrade={(id) => {
            const res = upgradeDispatcher(stateRef.current, id);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onTrigger={(id) => {
            const res = triggerDispatcher(stateRef.current, id);
            handleSimEvents(res.events);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onAssign={(id, targetId) => {
            const res = assignDispatcher(stateRef.current, id, targetId);
            sfx.playClick();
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
          onSendTransfer={(fromId, toId, amount) => {
            const res = sendCityTransfer(stateRef.current, fromId, toId, amount);
            handleSimEvents(res.events);
            if (!res.ok && res.reason) showToast(res.reason);
            saveGameToStorage(stateRef.current);
            forceUiSync();
          }}
          onFocusGateway={handleFocusGateway}
        />
      )}
      {activeModal === 'company' && (
        <CompanyModal
          state={state}
          onClose={() => setActiveModal(null)}
          onOpenResearch={() => setActiveModal('research')}
          onTriggerPrestige={() => {
            const res = triggerCharterPrestige(stateRef.current, Date.now());
            handleSimEvents(res.events);
            if (res.ok) {
              setSelectedStationId(null);
              exitRouteEdit();
              exitPlacement();
              stageRef.current?.recenter();
              setActiveModal(null);
            } else if (res.reason) {
              showToast(res.reason);
            }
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
