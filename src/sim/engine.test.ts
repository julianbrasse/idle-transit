import { describe, expect, it } from 'vitest';
import {
  CRISIS_GRACE_SEC,
  MODE_UNLOCK_COST,
  NEW_LINE_COST,
  OVERDRAFT_FLOOR,
  getVariantById,
} from './catalog';
import { getCityDef } from './cities';
import {
  buyMasterplanUpgrade,
  buyVehicle,
  claimContract,
  createLine,
  createNewGame,
  deleteStation,
  emergencyRelief,
  moveStation,
  placeStation,
  reassignStationLine,
  repairVehicle,
  sellVehicle,
  sendSeedGrant,
  setLineFareClass,
  setLineVariant,
  setSurgeHolding,
  simulateOffline,
  switchCity,
  tickSimulation,
  triggerDispatcher,
  unlockMode,
  upgradeStage,
} from './engine';
import { buildCorridorPath, evaluateStationPlacement } from './placement';
import { parseGameState, serializeGameState } from './storage';

describe('Idle Transit v2 simulation core', () => {
  it('initializes chosen city, mode, variant, contracts, and starter Blueprint', () => {
    const state = createNewGame(
      {
        companyName: 'Alpine Express',
        emblem: 'compass',
        liveryColor: '#22D3EE',
        startingCityId: 'vespera-bay',
        startingMode: 'tram',
        startingVariantId: 'vektor-lrt2',
      },
      1000
    );

    expect(state.company?.name).toBe('Alpine Express');
    expect(state.company?.blueprints).toBe(1);
    const vb = state.cities['vespera-bay'];
    expect(vb.stations.length).toBe(3);
    expect(vb.vehicles.length).toBe(2);
    expect(vb.contracts.length).toBe(3);
  });

  it('rejects water placement and clumping, snaps to roads, and routes buses over bridges', () => {
    const state = createNewGame({
      companyName: 'Harbor Co',
      emblem: 'diamond',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const def = getCityDef('vespera-bay');
    const city = state.cities['vespera-bay'];

    // Middle of estuary water
    const waterEval = evaluateStationPlacement(def, city, 900, 500);
    expect(waterEval.valid).toBe(false);

    // Too close to Vespera Central Hub (615, 550)
    const clumpEval = evaluateStationPlacement(def, city, 622, 558);
    expect(clumpEval.valid).toBe(false);
    expect(clumpEval.reason).toContain('Too close');

    // Cross-bridge route from West Peninsula to East Docks
    const path = buildCorridorPath(
      def,
      [
        { x: 615, y: 550 },
        { x: 1145, y: 395 },
      ],
      'bus'
    );
    const crossesNorthBridge = path.polyline.some(
      (p) => p.x > 850 && p.x < 940 && Math.abs(p.y - 395) < 20
    );
    expect(crossesNorthBridge).toBe(true);
  });

  it('supports placing, moving, reassigning, and deleting stations cleanly', () => {
    const state = createNewGame({
      companyName: 'Builder Co',
      emblem: 'diamond',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 5000;

    // Place a new station in Hillside Terrace
    const placed = placeStation(state, 325, 185);
    expect(placed.ok).toBe(true);
    const sid = placed.stationId!;
    const st = city.stations.find((s) => s.id === sid)!;
    expect(st).toBeDefined();

    // Move it to East Docks
    const moved = moveStation(state, sid, 1145, 395);
    expect(moved.ok).toBe(true);
    expect(st.pos.x).toBe(1145);

    // Create a second Bus line and reassign the moved station onto B2
    const b2 = createLine(state, 'bus');
    expect(b2.ok).toBe(true);
    const reassigned = reassignStationLine(state, sid, b2.lineId!);
    expect(reassigned.ok).toBe(true);
    expect(st.lineId).toBe(b2.lineId);

    // Delete station refunds cash and removes it
    const cashBeforeDel = city.cash;
    const del = deleteStation(state, sid);
    expect(del.ok).toBe(true);
    expect(city.cash).toBeGreaterThan(cashBeforeDel);
    expect(city.stations.find((s) => s.id === sid)).toBeUndefined();

    // Hub cannot be deleted
    const hub = city.stations.find((s) => s.isHub)!;
    expect(deleteStation(state, hub.id).ok).toBe(false);
  });

  it('supports deploying & retiring vehicles and enforces variant maxStops', () => {
    const state = createNewGame({
      companyName: 'Swift Corp',
      emblem: 'arch',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'swiftcoach-express',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 6000;
    const lineId = city.lines[0].id;

    // Buy & sell vehicle
    const vStart = city.vehicles.length;
    expect(buyVehicle(state, lineId).ok).toBe(true);
    expect(city.vehicles.length).toBe(vStart + 1);
    expect(sellVehicle(state, lineId).ok).toBe(true);
    expect(city.vehicles.length).toBe(vStart);

    // Max 3 stops cap for SwiftCoach Express
    expect(placeStation(state, 325, 185).ok).toBe(true);
    expect(placeStation(state, 1145, 395).ok).toBe(false);
    expect(setLineVariant(state, lineId, 'metrolink-artic').ok).toBe(true);
    expect(placeStation(state, 1145, 395).ok).toBe(true);
    expect(setLineVariant(state, lineId, 'swiftcoach-express').ok).toBe(false);
  });

  it('unlocks Harbor Ferry and Underground Metro with distinct routing & fare classes', () => {
    const state = createNewGame({
      companyName: 'MultiModal',
      emblem: 'hexagon',
      liveryColor: '#10B981',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['vespera-bay'];
    city.cash = MODE_UNLOCK_COST.ferry + MODE_UNLOCK_COST.metro + NEW_LINE_COST + 2000;

    expect(unlockMode(state, 'ferry').ok).toBe(true);
    expect(unlockMode(state, 'metro').ok).toBe(true);
    expect(city.unlockedModes).toContain('ferry');
    expect(city.unlockedModes).toContain('metro');

    const ferryLine = city.lines.find((l) => l.mode === 'ferry')!;
    const busLine = city.lines.find((l) => l.mode === 'bus')!;
    const beforeExec = city.telemetry.grossCashPerSec;
    setLineFareClass(state, busLine.id, 'executive');
    expect(busLine.fareClass).toBe('executive');
    expect(city.telemetry.grossCashPerSec).not.toBe(beforeExec);

    // Ferry shoreline snapping evaluation works cleanly
    const dockEval = evaluateStationPlacement(getCityDef('vespera-bay'), city, 795, 620, ferryLine.id);
    expect(dockEval.targetMode).toBe('ferry');
  });

  it('completes Charter Contracts and spends Blueprints on Masterplan Research', () => {
    const state = createNewGame({
      companyName: 'Blueprint Co',
      emblem: 'compass',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 3000;

    // Spend starter Blueprint on Deep Platforms
    const mp = buyMasterplanUpgrade(state, 'platform-cap');
    expect(mp.ok).toBe(true);
    expect(state.company?.masterplanRanks['platform-cap']).toBe(1);

    // Buy 1 vehicle -> completes 'Expand the Fleet' contract
    expect(buyVehicle(state, city.lines[0].id).ok).toBe(true);
    const fleetContract = city.contracts.find((c) => c.kind === 'vehicles');
    expect(fleetContract?.completed).toBe(true);
    const bpBefore = state.company!.blueprints;
    const claimed = claimContract(state, fleetContract!.id);
    expect(claimed.ok).toBe(true);
    expect(state.company!.blueprints).toBeGreaterThan(bpBefore);
  });

  it('triggers Ruthless Transit Crisis only after 12s grace and stays zero-loss offline', () => {
    const state = createNewGame({
      companyName: 'Crisis Test',
      emblem: 'diamond',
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

    for (let i = 0; i < 32; i++) tickSimulation(state, 0.25, 1000 + i * 250);
    expect(st.crisisActive).toBe(false);

    for (let i = 0; i < Math.ceil((CRISIS_GRACE_SEC + 8) / 0.25); i++) {
      tickSimulation(state, 0.25, 9000 + i * 250);
    }
    expect(st.crisisActive).toBe(true);
    expect(city.cash).toBeLessThan(0);
    expect(city.cash).toBeGreaterThanOrEqual(OVERDRAFT_FLOOR);
    expect(state.cities['aurelia-crossing'].morale).toBe(78);

    // Anti-soft-lock
    expect(repairVehicle(state, city.vehicles[0].id).cost).toBe(0);
    const cashDuringCrisis = city.cash;
    const report = simulateOffline(state, 3600);
    expect(report).not.toBeNull();
    expect(city.cash).toBeGreaterThan(cashDuringCrisis);
    expect(st.crisisActive).toBe(false);
    emergencyRelief(state, st.id);
  });

  it('preserves multi-city switching, Dispatchers, upgrades, Seed Grant, and save round-trip', () => {
    const state = createNewGame({
      companyName: 'Global Metro',
      emblem: 'diamond',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'cityhopper-micro',
    });
    const vb = state.cities['vespera-bay'];
    vb.cash = 4000;
    expect(upgradeStage(state, 'hub').ok).toBe(true);
    expect(sendSeedGrant(state, 'vespera-bay', 'aurelia-crossing').ok).toBe(true);
    switchCity(state, 'aurelia-crossing');
    expect(state.cities['aurelia-crossing'].founded).toBe(true);
    switchCity(state, 'vespera-bay');
    expect(triggerDispatcher(state, 'marta-vance').ok).toBe(true);
    expect(setSurgeHolding(state, true)[0]?.kind).toBe('surge-start');

    const restored = parseGameState(serializeGameState(state));
    expect(restored?.schemaVersion).toBe(2);
    expect(restored?.company?.masterplanRanks).toBeDefined();
    expect(getVariantById(vb.lines[0].variantId).mode).toBe('bus');
  });
});
