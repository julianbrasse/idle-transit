import { describe, expect, it } from 'vitest';
import {
  BASE_LINE_VEHICLE_CAP,
  CRISIS_GRACE_SEC,
  GATEWAY_UPGRADE_COSTS,
  MODE_ORDER,
  MODE_UNLOCK_COST,
  NEW_LINE_COST,
  OVERDRAFT_FLOOR,
  VEHICLE_COST_SCALE,
  VEHICLE_VARIANTS,
  getVariantById,
} from './catalog';
import { CITY_LIST, getCityDef } from './cities';
import {
  addStationToLine,
  assignDispatcher,
  buyMasterplanUpgrade,
  buyVehicle,
  claimAllContracts,
  claimContract,
  connectStationToNearestLine,
  createLine,
  createNewGame,
  deleteStation,
  emergencyRelief,
  getLineVehicleCap,
  getStationInterchangeMult,
  getVariantEffectiveStats,
  getVehicleDeployCost,
  isCitySwitchingUnlocked,
  moveStation,
  placeStation,
  removeStationFromLine,
  renameLine,
  renameStation,
  reorderLineStop,
  repairVehicle,
  resetLineWaypoints,
  respondToCivicEvent,
  sellVehicle,
  sendCityTransfer,
  setLineColor,
  setLineFareClass,
  setLineSegmentWaypoint,
  setLineVariant,
  setSurgeHolding,
  simulateOffline,
  switchCity,
  tickSimulation,
  toggleLineLoop,
  triggerCharterPrestige,
  triggerDispatcher,
  unlockMode,
  unlockVariant,
  upgradeInternationalGateway,
  upgradeLine,
  upgradeVariant,
} from './engine';
import { buildCorridorPath, dist, evaluateStationPlacement, findLandPolygonIndex } from './placement';
import { parseGameState, serializeGameState } from './storage';

describe('Idle Transit v7 simulation core', () => {
  it('routes buses along curved roads & angled bridges and verifies all 3 cities at 3600x2600', () => {
    for (const def of CITY_LIST) {
      expect(def.worldWidth).toBe(3600);
      expect(def.worldHeight).toBe(2600);
      expect(findLandPolygonIndex(def, def.hubPos)).not.toBe(-1);
      expect(findLandPolygonIndex(def, def.gateway.pos)).not.toBe(-1);
      for (const st of def.starterStops) {
        expect(findLandPolygonIndex(def, st.pos)).not.toBe(-1);
      }
      expect(findLandPolygonIndex(def, def.metroStarterStop.pos)).not.toBe(-1);
      expect(findLandPolygonIndex(def, def.elevatedStarterStop.pos)).not.toBe(-1);
      for (const dock of def.ferryStarterStops) {
        expect(findLandPolygonIndex(def, dock.pos)).not.toBe(-1);
      }
      for (const lm of def.landmarks) {
        expect(findLandPolygonIndex(def, lm.pos)).not.toBe(-1);
      }
      for (const br of def.bridges) {
        expect(findLandPolygonIndex(def, br.from)).not.toBe(-1);
        expect(findLandPolygonIndex(def, br.to)).not.toBe(-1);
      }
    }

    const vb = getCityDef('vespera-bay');
    const path = buildCorridorPath(vb, [vb.hubPos, vb.elevatedStarterStop.pos], 'bus');
    expect(path.polyline.length).toBeGreaterThan(3);
  });

  it('FIX: vehicles alight riders at stops/termini and decrease station queues on departure', () => {
    const state = createNewGame({
      companyName: 'Boarding Fix Co',
      emblem: 'compass',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    const b1 = city.lines[0];
    const stop0 = city.stations.find((s) => s.id === b1.stopIds[0])!;
    const stop2 = city.stations.find((s) => s.id === b1.stopIds[2])!;

    // Pack waiting queues at both termini and set vehicle to full right before arriving
    stop0.queue = 20;
    stop2.queue = 20;
    const veh = city.vehicles[0];
    veh.passengers = 22; // 100% full solaris-urbino-12
    veh.direction = 1;
    veh.segmentProgress = 0.88;
    veh.dwellTimer = 0;
    veh.atStationId = null;
    veh.pendingBoard = false;

    const queueBefore = stop2.queue;
    let sawDrop = false;
    let prevQ = stop2.queue;
    for (let i = 0; i < 60; i++) {
      tickSimulation(state, 0.25, 1000 + i * 250);
      if (stop2.queue < prevQ - 1) {
        sawDrop = true;
        break;
      }
      prevQ = stop2.queue;
    }
    expect(sawDrop).toBe(true);
    expect(stop2.queue).toBeLessThan(queueBefore);
    expect(city.lifetimeRiders).toBeGreaterThan(0);
  });

  it('offsets overlapping lines side-by-side and supports add/remove/reorder/waypoint edit', () => {
    const state = createNewGame({
      companyName: 'Parallel Transit',
      emblem: 'compass',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'mercedes-citaro-g',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 8000;

    expect(unlockMode(state, 'tram').ok).toBe(true);
    const b1 = city.lines.find((l) => l.code === 'B1')!;
    const t1 = city.lines.find((l) => l.code === 'T1')!;

    let separatedCount = 0;
    for (const p of b1.offsetPolyline) {
      let minD = Infinity;
      for (const q of t1.offsetPolyline) {
        const d = dist(p, q);
        if (d < minD) minD = d;
      }
      if (minD >= 6 && minD <= 24) separatedCount += 1;
    }
    expect(separatedCount).toBeGreaterThan(2);

    const extraStop = city.stations.find(
      (s) => !s.isHub && !s.isInternationalGateway && !b1.stopIds.includes(s.id)
    )!;
    expect(addStationToLine(state, b1.id, extraStop.id).ok).toBe(true);
    const firstBefore = b1.stopIds[0];
    expect(reorderLineStop(state, b1.id, 0, 1).ok).toBe(true);
    expect(b1.stopIds[1]).toBe(firstBefore);

    const lenBefore = b1.totalLength;
    expect(setLineSegmentWaypoint(state, b1.id, 0, { x: 1000, y: 800 }).ok).toBe(true);
    expect(b1.totalLength).not.toBe(lenBefore);
    resetLineWaypoints(state, b1.id);
    expect(Object.keys(b1.segmentWaypoints).length).toBe(0);

    expect(removeStationFromLine(state, b1.id, extraStop.id).ok).toBe(true);
    expect(b1.stopIds).not.toContain(extraStop.id);
    expect(t1.stopIds).toContain(extraStop.id);
  });

  it('allows 4+ lines per mode, enforces vehicle cap per line, scales deploy cost, and raises cap via Depot/R&D', () => {
    const state = createNewGame({
      companyName: 'Fleet Cap Co',
      emblem: 'tram',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 50000;
    state.company!.blueprints = 10;

    // Open 3 more Bus lines (total 4 > old cap of 3!)
    expect(createLine(state, 'bus').ok).toBe(true);
    expect(createLine(state, 'bus').ok).toBe(true);
    expect(createLine(state, 'bus').ok).toBe(true);
    expect(city.lines.filter((l) => l.mode === 'bus').length).toBe(4);

    // Default cap = BASE_LINE_VEHICLE_CAP (3). B1 starts with 2 units.
    const b1 = city.lines[0];
    expect(getLineVehicleCap(b1, state.company)).toBe(BASE_LINE_VEHICLE_CAP);

    const vDef = getVariantById(b1.variantId);
    const expectedCost2 = Math.round(vDef.vehicleCost * Math.pow(VEHICLE_COST_SCALE, 2));
    expect(getVehicleDeployCost(city, b1, vDef)).toBe(expectedCost2);

    // Deploy 3rd unit -> succeeds; 4th unit -> blocked by line cap
    expect(buyVehicle(state, b1.id).ok).toBe(true);
    expect(buyVehicle(state, b1.id).ok).toBe(false);

    // Upgrade Line Depot -> raises cap to 4
    expect(upgradeLine(state, b1.id, 'depot').ok).toBe(true);
    expect(getLineVehicleCap(b1, state.company)).toBe(BASE_LINE_VEHICLE_CAP + 1);
    expect(buyVehicle(state, b1.id).ok).toBe(true);

    // Research line-fleet-cap (requires fleet-speed first!)
    expect(buyMasterplanUpgrade(state, 'line-fleet-cap').ok).toBe(false);
    expect(buyMasterplanUpgrade(state, 'fleet-speed').ok).toBe(true);
    expect(buyMasterplanUpgrade(state, 'line-fleet-cap').ok).toBe(true);
    expect(getLineVehicleCap(b1, state.company)).toBe(BASE_LINE_VEHICLE_CAP + 2);
  });

  it('provides 6 modes, 24 real-world models, hybrid BP+Cash unlock, and Mk I->II upgrades', () => {
    expect(MODE_ORDER.length).toBe(6);
    expect(VEHICLE_VARIANTS.length).toBe(24);
    for (const m of MODE_ORDER) {
      const list = VEHICLE_VARIANTS.filter((v) => v.mode === m);
      expect(list.length).toBe(4);
      expect(list.filter((v) => v.starterUnlocked).length).toBe(2);
    }

    const state = createNewGame({
      companyName: 'Fleet Research Co',
      emblem: 'navigation',
      liveryColor: '#E879F9',
      startingCityId: 'montclair-basin',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['montclair-basin'];
    city.cash = 40000;
    state.company!.blueprints = 12;

    // Cannot equip locked model before unlocking
    expect(setLineVariant(state, city.lines[0].id, 'volvo-7900e').ok).toBe(false);
    expect(unlockVariant(state, 'volvo-7900e').ok).toBe(true);
    expect(setLineVariant(state, city.lines[0].id, 'volvo-7900e').ok).toBe(true);

    // Upgrade model rank Mk I -> Mk II boosts capacity & speed
    const volvo = getVariantById('volvo-7900e');
    const before = getVariantEffectiveStats(volvo, state.company);
    expect(upgradeVariant(state, 'volvo-7900e').ok).toBe(true);
    const after = getVariantEffectiveStats(volvo, state.company);
    expect(after.capacity).toBeGreaterThan(before.capacity);
    expect(after.speedMult).toBeGreaterThan(before.speedMult);

    // Unlock consolidated Elevated / Express Rail mode
    expect(unlockMode(state, 'elevated').ok).toBe(true);
    const elev = city.lines.find((l) => l.mode === 'elevated');
    expect(elev).toBeDefined();
    expect(elev!.code).toBe('E1');
    const hub = city.stations.find((s) => s.isHub)!;
    expect(getStationInterchangeMult(city, hub.id)).toBeGreaterThan(1.4);
  });

  it('locks multi-city switching behind undeletable International Gateways and drives dynamic Pop/Tourism', () => {
    const state = createNewGame({
      companyName: 'Gateway Authority',
      emblem: 'crown',
      liveryColor: '#F59E0B',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const vb = state.cities['vespera-bay'];
    const gw = vb.stations.find((s) => s.isInternationalGateway)!;
    expect(gw).toBeDefined();

    // Gateway cannot be moved or demolished
    expect(moveStation(state, gw.id, 1000, 1000).ok).toBe(false);
    expect(deleteStation(state, gw.id).ok).toBe(false);

    // Multi-city switching blocked until Gateway Lv 1
    expect(isCitySwitchingUnlocked(state)).toBe(false);
    const blockedSwitch = switchCity(state, 'aurelia-crossing');
    expect(blockedSwitch.some((e) => e.kind === 'error')).toBe(true);
    expect(state.activeCityId).toBe('vespera-bay');

    // Commission Gateway Lv 1
    vb.cash = GATEWAY_UPGRADE_COSTS[0] + 6000;
    const popPre = vb.population;
    const tourPre = vb.tourismIndex;
    expect(upgradeInternationalGateway(state).ok).toBe(true);
    expect(vb.gatewayLevel).toBe(1);
    expect(vb.population).toBeGreaterThan(popPre);
    expect(vb.tourismIndex).toBeGreaterThan(tourPre);
    expect(isCitySwitchingUnlocked(state)).toBe(true);

    // Wire repeatable funds and switch cities
    expect(sendCityTransfer(state, 'vespera-bay', 'aurelia-crossing', 1500).ok).toBe(true);
    expect(sendCityTransfer(state, 'vespera-bay', 'aurelia-crossing', 1500).ok).toBe(true);
    expect(sendCityTransfer(state, 'vespera-bay', 'aurelia-crossing', 1000).ok).toBe(false); // 3000 cap at Lv 1

    switchCity(state, 'aurelia-crossing');
    expect(state.activeCityId).toBe('aurelia-crossing');
    expect(state.cities['aurelia-crossing'].founded).toBe(true);
    switchCity(state, 'vespera-bay');

    // Low morale gently drops tourism while active, NEVER offline
    vb.morale = 30;
    const tourHigh = vb.tourismIndex;
    for (let i = 0; i < 40; i++) tickSimulation(state, 0.25, 1000 + i * 250);
    expect(vb.tourismIndex).toBeLessThan(tourHigh);

    const popBeforeOff = vb.population;
    const tourBeforeOff = vb.tourismIndex;
    simulateOffline(state, 3600);
    expect(vb.population).toBeGreaterThanOrEqual(popBeforeOff);
    expect(vb.tourismIndex).toBeGreaterThanOrEqual(tourBeforeOff);
  });

  it('supports edge-to-edge placement, Move, Delete, Fare Classes, Loops, Crisis Recovery, Prestige, and v6->v7 migration', () => {
    const state = createNewGame({
      companyName: 'Full Stack Transit',
      emblem: 'anchor',
      liveryColor: '#10B981',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const def = getCityDef('vespera-bay');
    const city = state.cities['vespera-bay'];
    city.cash = MODE_UNLOCK_COST.ferry + MODE_UNLOCK_COST.metro + NEW_LINE_COST + 12000;

    // Far eastern district near edge of 3600x2600 map
    const farEast = evaluateStationPlacement(def, city, 3260, 1160);
    expect(farEast.valid).toBe(true);
    const placed = placeStation(state, 3260, 1160);
    expect(placed.ok).toBe(true);
    const sid = placed.stationId!;
    const origName = city.stations.find((s) => s.id === sid)!.name;
    expect(moveStation(state, sid, 480, 1580).ok).toBe(true);
    expect(city.stations.find((s) => s.id === sid)!.name).not.toBe(origName);
    renameStation(state, sid, 'Harbor Custom');
    expect(moveStation(state, sid, 520, 1520).ok).toBe(true);
    expect(city.stations.find((s) => s.id === sid)!.name).toBe('Harbor Custom');
    expect(deleteStation(state, sid).ok).toBe(true);

    // Loop wrapping
    expect(toggleLineLoop(state, city.lines[0].id).ok).toBe(true);
    expect(city.lines[0].isLoop).toBe(true);

    // Dispatchers, rename, color, fare class
    city.vehicles[0].brokenDown = true;
    expect(triggerDispatcher(state, 'elena-rostova').ok).toBe(true);
    expect(city.vehicles[0].brokenDown).toBe(false);
    expect(assignDispatcher(state, 'kenji-sato', 'hub').ok).toBe(true);
    expect(renameLine(state, city.lines[0].id, 'Bay Express').ok).toBe(true);
    expect(setLineColor(state, city.lines[0].id, '#10B981').ok).toBe(true);
    setLineFareClass(state, city.lines[0].id, 'executive');

    // Crisis overdraft & free tow
    const st = city.stations.find((s) => !s.isHub && !s.isInternationalGateway)!;
    st.queue = st.capacity;
    city.vehicles.forEach((v) => (v.brokenDown = true));
    city.cash = 10;
    for (let i = 0; i < Math.ceil((CRISIS_GRACE_SEC + 8) / 0.25); i++) {
      tickSimulation(state, 0.25, 1000 + i * 250);
    }
    expect(st.crisisActive).toBe(true);
    expect(city.cash).toBeGreaterThanOrEqual(OVERDRAFT_FLOOR);
    // In overdraft (cash <= 0), emergency tow is strictly free ($0)
    city.cash = -25;
    expect(repairVehicle(state, city.vehicles[0].id).cost).toBe(0);
    emergencyRelief(state, st.id);

    // Hold to Boost stays active at 0 energy
    setSurgeHolding(state, true);
    for (let i = 0; i < 40; i++) tickSimulation(state, 0.25, 5000 + i * 250);
    expect(city.surgeMultiplier).toBeGreaterThanOrEqual(1.34);

    // Civic event + contracts
    city.nextCivicEventTimer = 0.1;
    tickSimulation(state, 0.25, 20000);
    expect(respondToCivicEvent(state, true).ok).toBe(true);
    city.contracts[0].completed = true;
    city.contracts[0].progress = city.contracts[0].target;
    expect(claimAllContracts(state).ok).toBe(true);
    const ct = city.contracts.find((c) => c.completed);
    if (ct) expect(claimContract(state, ct.id).ok).toBe(true);

    // Orphan connect nearest
    const orphan = city.stations.find((s) => !s.isHub && !s.isInternationalGateway)!;
    removeStationFromLine(state, city.lines[0].id, orphan.id);
    expect(connectStationToNearestLine(state, orphan.id).ok).toBe(true);

    // Charter Prestige preserves other cities
    state.cities['aurelia-crossing'].founded = true;
    state.cities['aurelia-crossing'].cash = 4444;
    city.lifetimeRiders = 2000;
    expect(triggerCharterPrestige(state).ok).toBe(true);
    expect(state.cities['vespera-bay'].charterTier).toBe(1);
    expect(state.cities['aurelia-crossing'].cash).toBe(4444);

    // Roundtrip v7 preserves equipped non-base variant IDs & migrates legacy v6
    state.cities['vespera-bay'].lines[0].variantId = 'mercedes-citaro-g';
    state.cities['vespera-bay'].vehicles[0].variantId = 'mercedes-citaro-g';
    const restored = parseGameState(serializeGameState(state));
    expect(restored?.schemaVersion).toBe(7);
    expect(restored?.cities['vespera-bay'].lines[0].variantId).toBe('mercedes-citaro-g');
    expect(restored?.cities['vespera-bay'].vehicles[0].variantId).toBe('mercedes-citaro-g');

    // Ferry/land separation on addStationToLine
    const hubSt = state.cities['vespera-bay'].stations.find((s) => s.isHub)!;
    const busLine = state.cities['vespera-bay'].lines[0];
    const fakeDock = { ...hubSt, id: 'st-test-dock', isHub: false, isDock: true };
    state.cities['vespera-bay'].stations.push(fakeDock);
    expect(addStationToLine(state, busLine.id, fakeDock.id).ok).toBe(false);
    state.cities['vespera-bay'].stations.pop();

    const legacyV6 = JSON.parse(serializeGameState(state));
    legacyV6.schemaVersion = 6;
    delete legacyV6.company.unlockedVariantIds;
    const migrated = parseGameState(JSON.stringify(legacyV6));
    expect(migrated?.schemaVersion).toBe(7);
    expect(migrated?.company?.unlockedVariantIds.length).toBeGreaterThanOrEqual(12);
    expect(migrated?.cities['vespera-bay'].lines[0].upgrades.depot).toBe(0);

    // Retiring leaves minimum 1 vehicle on the line
    const activeLineId = state.cities['vespera-bay'].lines[0].id;
    expect(sellVehicle(state, activeLineId).ok).toBe(true);
    expect(sellVehicle(state, activeLineId).ok).toBe(false);
  });
});
