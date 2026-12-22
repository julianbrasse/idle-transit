import { describe, expect, it } from 'vitest';
import {
  CRISIS_GRACE_SEC,
  MODE_UNLOCK_COST,
  NEW_LINE_COST,
  OVERDRAFT_FLOOR,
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
  getStationInterchangeMult,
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
  sendSeedGrant,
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
  upgradeLine,
} from './engine';
import { buildCorridorPath, dist, evaluateStationPlacement, findLandPolygonIndex } from './placement';
import { parseGameState, serializeGameState } from './storage';

describe('Idle Transit v4 simulation core', () => {
  it('routes buses and trams strictly along roads & bridges instead of diagonals', () => {
    const def = getCityDef('vespera-bay');
    const path = buildCorridorPath(
      def,
      [
        { x: 860, y: 800 }, // Vespera Central (West Peninsula)
        { x: 1640, y: 540 }, // East Docks across river
      ],
      'bus'
    );
    // Must traverse North Arch Bridge at y=540 around x=1200..1380
    const crossesBridge = path.polyline.some(
      (p) => p.x > 1200 && p.x < 1380 && Math.abs(p.y - 540) < 25
    );
    expect(crossesBridge).toBe(true);
    // Should contain orthogonal intersection vertices, not just 2 straight-line endpoints
    expect(path.polyline.length).toBeGreaterThan(3);
  });

  it('offsets overlapping lines side-by-side instead of drawing on top of each other', () => {
    const state = createNewGame({
      companyName: 'Parallel Transit',
      emblem: 'compass',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 5000;

    // Unlock Tram — shares hub & a starter stop with B1 so both share road segments!
    expect(unlockMode(state, 'tram').ok).toBe(true);
    const b1 = city.lines.find((l) => l.code === 'B1')!;
    const t1 = city.lines.find((l) => l.code === 'T1')!;

    // Verify at least one shared point along their polylines is offset side-by-side (>= 6px separation)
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
  });

  it('supports adding, removing, reordering stops on any line, and dragging segment waypoints', () => {
    const state = createNewGame({
      companyName: 'Mini Metro Co',
      emblem: 'tram',
      liveryColor: '#22D3EE',
      startingCityId: 'aurelia-crossing',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['aurelia-crossing'];
    city.cash = 6000;

    expect(unlockMode(state, 'tram').ok).toBe(true);
    const b1 = city.lines.find((l) => l.code === 'B1')!;
    const t1 = city.lines.find((l) => l.code === 'T1')!;
    const extraStop = city.stations.find((s) => !s.isHub && !b1.stopIds.includes(s.id))!;
    expect(extraStop).toBeDefined();

    // Add stop to B1 -> now Interchange served by both B1 & T1
    expect(addStationToLine(state, b1.id, extraStop.id).ok).toBe(true);
    expect(b1.stopIds).toContain(extraStop.id);

    // Reorder stops
    const firstBefore = b1.stopIds[0];
    expect(reorderLineStop(state, b1.id, 0, 1).ok).toBe(true);
    expect(b1.stopIds[1]).toBe(firstBefore);

    // Drag a segment bend waypoint
    const lenBefore = b1.totalLength;
    expect(setLineSegmentWaypoint(state, b1.id, 0, { x: 220, y: 460 }).ok).toBe(true);
    expect(b1.segmentWaypoints[0]).toEqual({ x: 220, y: 460 });
    expect(b1.totalLength).not.toBe(lenBefore);

    // Reset waypoints
    resetLineWaypoints(state, b1.id);
    expect(Object.keys(b1.segmentWaypoints).length).toBe(0);

    // Remove stop from B1 (keeps it alive on T1!)
    expect(removeStationFromLine(state, b1.id, extraStop.id).ok).toBe(true);
    expect(b1.stopIds).not.toContain(extraStop.id);
    expect(t1.stopIds).toContain(extraStop.id);
  });

  it('allows building anywhere on solid land across the huge 2400x1800 map with unique names', () => {
    const state = createNewGame({
      companyName: 'Sprawl Transit',
      emblem: 'anchor',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'cityhopper-micro', // maxStops = 8
    });
    const def = getCityDef('vespera-bay');
    const city = state.cities['vespera-bay'];
    city.cash = 10000;

    // Far eastern district (Bayview Tech Park) — open land far from center
    const farEast = evaluateStationPlacement(def, city, 1980, 340);
    expect(farEast.valid).toBe(true);
    expect(placeStation(state, 1980, 340).ok).toBe(true);

    // Off-road solid land in Northwood Heights should also be ALLOWED (not rejected!)
    const offRoadLand = evaluateStationPlacement(def, city, 400, 360);
    expect(offRoadLand.valid).toBe(true);
    expect(placeStation(state, 400, 360).ok).toBe(true);

    // Far south waterfront market
    expect(placeStation(state, 280, 1280).ok).toBe(true);

    // Guarantee ALL station names are strictly unique
    const names = city.stations.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);

    // Open water should still be rejected
    expect(evaluateStationPlacement(def, city, 1295, 740).valid).toBe(false);
  });

  it('supports Move, Delete, Fare Classes, Multi-Line Create, Ferry/Metro, Contracts, Research', () => {
    const state = createNewGame({
      companyName: 'Full Stack Transit',
      emblem: 'crown',
      liveryColor: '#10B981',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['vespera-bay'];
    city.cash = MODE_UNLOCK_COST.ferry + MODE_UNLOCK_COST.metro + NEW_LINE_COST + 4000;

    const placed = placeStation(state, 1640, 260);
    expect(placed.ok).toBe(true);
    const sid = placed.stationId!;
    expect(moveStation(state, sid, 1940, 540).ok).toBe(true);
    expect(deleteStation(state, sid).ok).toBe(true);

    expect(createLine(state, 'bus').ok).toBe(true);
    expect(unlockMode(state, 'ferry').ok).toBe(true);
    expect(unlockMode(state, 'metro').ok).toBe(true);
    setLineFareClass(state, city.lines[0].id, 'executive');

    expect(buyVehicle(state, city.lines[0].id).ok).toBe(true);
    expect(sellVehicle(state, city.lines[0].id).ok).toBe(true);
    expect(buyMasterplanUpgrade(state, 'platform-cap').ok).toBe(true);

    const ct = city.contracts.find((c) => c.kind === 'vehicles');
    if (ct?.completed) {
      expect(claimContract(state, ct.id).ok).toBe(true);
    }

    const restored = parseGameState(serializeGameState(state));
    expect(restored?.schemaVersion).toBe(6);
    expect(restored?.cities['vespera-bay'].lines[0].offsetPolyline.length).toBeGreaterThan(1);
    expect(restored?.cities['montclair-basin']).toBeDefined();
  });

  it('keeps Ruthless Transit Crisis hard to trigger, zero-loss offline, and isolates multi-city morale', () => {
    const state = createNewGame({
      companyName: 'Crisis Guard',
      emblem: 'flame',
      liveryColor: '#F59E0B',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'swiftcoach-express',
    });
    const city = state.cities['vespera-bay'];
    const st = city.stations.find((s) => !s.isHub)!;
    st.queue = st.capacity;
    city.vehicles[0].brokenDown = true;
    city.vehicles[1].brokenDown = true;
    city.cash = 10;

    for (let i = 0; i < Math.ceil((CRISIS_GRACE_SEC + 8) / 0.25); i++) {
      tickSimulation(state, 0.25, 1000 + i * 250);
    }
    expect(st.crisisActive).toBe(true);
    expect(city.cash).toBeLessThan(0);
    expect(city.cash).toBeGreaterThanOrEqual(OVERDRAFT_FLOOR);
    expect(state.cities['aurelia-crossing'].morale).toBe(78);

    expect(repairVehicle(state, city.vehicles[0].id).cost).toBe(0);
    const cashBeforeOff = city.cash;
    const rep = simulateOffline(state, 3600);
    expect(rep).not.toBeNull();
    expect(city.cash).toBeGreaterThan(cashBeforeOff);
    expect(st.crisisActive).toBe(false);
    emergencyRelief(state, st.id);

    city.cash = 3500;
    expect(sendSeedGrant(state, 'vespera-bay', 'aurelia-crossing').ok).toBe(true);
    switchCity(state, 'aurelia-crossing');
    expect(state.cities['aurelia-crossing'].founded).toBe(true);
    switchCity(state, 'vespera-bay');
    expect(setLineVariant(state, city.lines[0].id, 'metrolink-artic').ok).toBe(true);
  });

  it('supports closed Loop lines wrapping vehicles continuously without reversing', () => {
    const state = createNewGame({
      companyName: 'Circle Loop Co',
      emblem: 'compass',
      liveryColor: '#22D3EE',
      startingCityId: 'montclair-basin',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['montclair-basin'];
    const b1 = city.lines[0];
    expect(b1.stopIds.length).toBeGreaterThanOrEqual(3);
    const openLen = b1.totalLength;
    expect(toggleLineLoop(state, b1.id).ok).toBe(true);
    expect(b1.isLoop).toBe(true);
    expect(b1.totalLength).toBeGreaterThan(openLen);

    const veh = city.vehicles[0];
    veh.direction = 1;
    veh.segmentProgress = 0.99;
    veh.dwellTimer = 0;
    for (let i = 0; i < 6; i++) tickSimulation(state, 0.25, 2000 + i * 250);
    expect(veh.direction).toBe(1);
    expect(veh.segmentProgress).toBeLessThan(0.5);
  });

  it('applies interchange transfer bonuses, unlocks cable/rail/hsr, and supports rename & color', () => {
    const state = createNewGame({
      companyName: 'Alpine Express',
      emblem: 'tram',
      liveryColor: '#A855F7',
      startingCityId: 'montclair-basin',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['montclair-basin'];
    city.cash = 30000;

    expect(unlockMode(state, 'cable').ok).toBe(true);
    expect(unlockMode(state, 'rail').ok).toBe(true);
    expect(unlockMode(state, 'hsr').ok).toBe(true);

    const hub = city.stations.find((s) => s.isHub)!;
    // Hub is served by Bus (surface) + Rail + HSR (rapid) -> multi-mode interchange bonus!
    const icMult = getStationInterchangeMult(city, hub.id);
    expect(icMult).toBeGreaterThan(1.4);

    // Rename station/line and set custom color
    expect(renameStation(state, hub.id, 'Montclair Grand').ok).toBe(true);
    expect(hub.name).toBe('Montclair Grand');
    expect(renameLine(state, city.lines[0].id, 'Lakefront Express').ok).toBe(true);
    expect(setLineColor(state, city.lines[0].id, '#10B981').ok).toBe(true);
    expect(city.lines[0].color).toBe('#10B981');

    // New dispatchers work cleanly
    city.vehicles[0].brokenDown = true;
    expect(triggerDispatcher(state, 'elena-rostova').ok).toBe(true);
    expect(city.vehicles[0].brokenDown).toBe(false);
    expect(triggerDispatcher(state, 'devon-brooks').ok).toBe(true);
  });

  it('handles Gazette civic events, Charter Prestige preserving other cities, and v3->v4 migration', () => {
    const state = createNewGame({
      companyName: 'Civic Charter Corp',
      emblem: 'crown',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const vb = state.cities['vespera-bay'];
    vb.nextCivicEventTimer = 0.1;
    tickSimulation(state, 0.25, 1000);
    expect(vb.activeCivicEvent?.status).toBe('offered');
    expect(respondToCivicEvent(state, true).ok).toBe(true);
    expect(vb.activeCivicEvent?.status).toBe('active');
    const bpBefore = state.company!.blueprints;
    // Fast-forward event completion (tickSimulation clamps dt <= 0.25s -> 220 * 0.25s = 55s)
    for (let i = 0; i < 220; i++) tickSimulation(state, 0.25, 2000 + i * 250);
    expect(state.company!.blueprints).toBeGreaterThan(bpBefore);

    // Prestige preserves Aurelia Crossing and bumps Vespera charterTier
    state.cities['aurelia-crossing'].founded = true;
    state.cities['aurelia-crossing'].cash = 4444;
    vb.lifetimeRiders = 2000;
    const bpPre = state.company!.blueprints;
    expect(triggerCharterPrestige(state).ok).toBe(true);
    expect(state.cities['vespera-bay'].charterTier).toBe(1);
    expect(state.cities['aurelia-crossing'].cash).toBe(4444);
    expect(state.company!.blueprints).toBeGreaterThan(bpPre);

    // Simulate a legacy v3 save missing montclair-basin and extreme unbounded hubQueue -> verify v5 migration
    const rawV3 = JSON.parse(serializeGameState(state));
    rawV3.schemaVersion = 3;
    rawV3.cities['vespera-bay'].hubQueue = 58000;
    delete rawV3.cities['montclair-basin'];
    delete rawV3.company.onboardingStep;
    const migrated = parseGameState(JSON.stringify(rawV3));
    expect(migrated?.schemaVersion).toBe(6);
    expect(migrated?.cities['montclair-basin']).toBeDefined();
    expect(migrated?.company?.onboardingStep).toBe(3);
    expect(migrated?.cities['vespera-bay'].hubQueue).toBeLessThanOrEqual(
      migrated!.cities['vespera-bay'].hubCapacity * 2.5
    );
    expect(migrated?.cities['vespera-bay'].lines[0].upgrades).toEqual({ speed: 0, capacity: 0, dwell: 0 });
  });

  it('supports per-line upgrades, Option B crew manager assignment, and Elevated Maglev unlock', () => {
    const state = createNewGame({
      companyName: 'Skyway Transit',
      emblem: 'navigation',
      liveryColor: '#E879F9',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 50000;
    const b1 = city.lines[0];
    const baseFleet = city.telemetry.fleetRate;

    expect(upgradeLine(state, b1.id, 'speed').ok).toBe(true);
    expect(upgradeLine(state, b1.id, 'capacity').ok).toBe(true);
    expect(upgradeLine(state, b1.id, 'dwell').ok).toBe(true);
    expect(city.telemetry.fleetRate).toBeGreaterThan(baseFleet);

    const baseHubRate = city.telemetry.hubRate;
    expect(assignDispatcher(state, 'kenji-sato', 'hub').ok).toBe(true);
    expect(city.telemetry.hubRate).toBeGreaterThan(baseHubRate);

    expect(assignDispatcher(state, 'marta-vance', b1.id).ok).toBe(true);
    expect(city.dispatchers.find((d) => d.id === 'marta-vance')?.assignedTargetId).toBe(b1.id);

    expect(unlockMode(state, 'maglev').ok).toBe(true);
    const magLine = city.lines.find((l) => l.mode === 'maglev');
    expect(magLine).toBeDefined();
    expect(magLine!.code).toBe('X1');
  });

  it('keeps Hold to Boost active at empty energy, auto-renames moved stops, and avoids mid-block hairpins', () => {
    const state = createNewGame({
      companyName: 'Boost & Route Co',
      emblem: 'flame',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['vespera-bay'];
    // Hold to Boost should remain active with sustained >= 1.35x multiplier even after energy drains!
    setSurgeHolding(state, true);
    for (let i = 0; i < 40; i++) tickSimulation(state, 0.25, 1000 + i * 250);
    expect(city.surgeHolding).toBe(true);
    expect(city.surgeMultiplier).toBeGreaterThanOrEqual(1.34);

    // Moving a non-custom-named station into another district auto-updates its name
    const stop = city.stations.find((s) => !s.isHub)!;
    const origName = stop.name;
    const moved = moveStation(state, stop.id, 1940, 540);
    expect(moved.ok).toBe(true);
    expect(stop.name).not.toBe(origName);

    // Custom-renamed station preserves its name when moved
    renameStation(state, stop.id, 'My Custom Stop');
    moveStation(state, stop.id, 560, 1100);
    expect(stop.name).toBe('My Custom Stop');

    // No 180-degree backtracking hairpins in surface road polylines
    const poly = city.lines[0].polyline;
    for (let i = 1; i < poly.length - 1; i++) {
      const ax = poly[i].x - poly[i - 1].x;
      const ay = poly[i].y - poly[i - 1].y;
      const bx = poly[i + 1].x - poly[i].x;
      const by = poly[i + 1].y - poly[i].y;
      const la = Math.hypot(ax, ay);
      const lb = Math.hypot(bx, by);
      if (la > 4 && lb > 4) {
        const dot = (ax * bx + ay * by) / (la * lb);
        expect(dot).toBeGreaterThan(-0.92);
      }
    }
  });

  it('keeps all 3 cities starter stops on solid land, rescues stranded v5 stations, and supports v6 helpers', () => {
    for (const def of CITY_LIST) {
      expect(findLandPolygonIndex(def, def.hubPos)).not.toBe(-1);
      for (const st of def.starterStops) {
        expect(findLandPolygonIndex(def, st.pos)).not.toBe(-1);
      }
      expect(findLandPolygonIndex(def, def.metroStarterStop.pos)).not.toBe(-1);
      if (def.railStarterStop) expect(findLandPolygonIndex(def, def.railStarterStop.pos)).not.toBe(-1);
      if (def.hsrStarterStop) expect(findLandPolygonIndex(def, def.hsrStarterStop.pos)).not.toBe(-1);
      if (def.maglevStarterStop) expect(findLandPolygonIndex(def, def.maglevStarterStop.pos)).not.toBe(-1);
      for (const dock of def.ferryStarterStops) {
        expect(findLandPolygonIndex(def, dock.pos)).not.toBe(-1);
      }
    }

    // Water-rescue migration moves stranded v5 stations in Montclair/Aurelia onto land while preserving Vespera Bay
    const state = createNewGame({
      companyName: 'Rescue Test Co',
      emblem: 'compass',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const legacy = JSON.parse(serializeGameState(state));
    legacy.schemaVersion = 5;
    // Drop a Montclair stop right in the middle of the new eastern glacial lake!
    const mcStop = legacy.cities['montclair-basin'].stations.find((s: { isHub: boolean }) => !s.isHub);
    mcStop.pos = { x: 1380, y: 920 }; // Deep water in horseshoe lake
    const vbStop = legacy.cities['vespera-bay'].stations.find((s: { isHub: boolean }) => !s.isHub);
    const vbOrig = { ...vbStop.pos };

    const migrated = parseGameState(JSON.stringify(legacy))!;
    expect(migrated.schemaVersion).toBe(6);
    const mcDef = getCityDef('montclair-basin');
    const rescued = migrated.cities['montclair-basin'].stations.find((s) => s.id === mcStop.id)!;
    expect(findLandPolygonIndex(mcDef, rescued.pos)).not.toBe(-1);
    const vbAfter = migrated.cities['vespera-bay'].stations.find((s) => s.id === vbStop.id)!;
    expect(vbAfter.pos).toEqual(vbOrig);

    // Connect Nearest rescues an orphan station onto the nearest eligible line
    const vbCity = migrated.cities['vespera-bay'];
    const orphan = vbCity.stations.find((s) => !s.isHub)!;
    const line = vbCity.lines[0];
    removeStationFromLine(migrated, line.id, orphan.id);
    expect(line.stopIds).not.toContain(orphan.id);
    const conn = connectStationToNearestLine(migrated, orphan.id);
    expect(conn.ok).toBe(true);
    expect(vbCity.lines.some((l) => l.stopIds.includes(orphan.id))).toBe(true);

    // Claim All claims multiple ready contracts in one call
    vbCity.contracts[0].completed = true;
    vbCity.contracts[0].progress = vbCity.contracts[0].target;
    vbCity.contracts[1].completed = true;
    vbCity.contracts[1].progress = vbCity.contracts[1].target;
    const claimedAll = claimAllContracts(migrated);
    expect(claimedAll.ok).toBe(true);
    expect(claimedAll.count).toBeGreaterThanOrEqual(2);
  });
});
