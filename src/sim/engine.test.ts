import { describe, expect, it } from 'vitest';
import {
  CRISIS_GRACE_SEC,
  OVERDRAFT_FLOOR,
  SECOND_MODE_UNLOCK_COST,
  getVariantById,
} from './catalog';
import { getCityDef } from './cities';
import {
  buyVehicle,
  createNewGame,
  emergencyRelief,
  placeStation,
  repairVehicle,
  sendSeedGrant,
  setLineVariant,
  setSurgeHolding,
  simulateOffline,
  switchCity,
  tickSimulation,
  triggerDispatcher,
  unlockSecondMode,
  upgradeStage,
} from './engine';
import { buildCorridorPath, evaluateStationPlacement } from './placement';
import { parseGameState, serializeGameState } from './storage';

describe('Idle Transit simulation core', () => {
  it('initializes chosen city, mode, variant, and live starter network', () => {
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
    expect(state.activeCityId).toBe('vespera-bay');
    const vb = state.cities['vespera-bay'];
    expect(vb.founded).toBe(true);
    expect(vb.unlockedModes).toEqual(['tram']);
    expect(vb.lines[0].variantId).toBe('vektor-lrt2');
    expect(vb.stations.length).toBe(3); // Hub + 2 starter stops
    expect(vb.vehicles.length).toBe(2);
    expect(vb.gazette.length).toBe(1);
    expect(state.cities['aurelia-crossing'].founded).toBe(false);
  });

  it('rejects water placement and clumped stations while snapping to roads and splitting overlap demand', () => {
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

    // Middle of the harbor water
    const waterEval = evaluateStationPlacement(def, city, 700, 380);
    expect(waterEval.valid).toBe(false);

    // Too close to Vespera Central Hub (420, 405)
    const clumpEval = evaluateStationPlacement(def, city, 430, 412);
    expect(clumpEval.valid).toBe(false);
    expect(clumpEval.reason).toContain('Too close');

    // Valid road point in Hillside Terrace (far from hub -> zero/minimal overlap)
    const farEval = evaluateStationPlacement(def, city, 165, 90);
    expect(farEval.valid).toBe(true);
    // Closer road point near existing stop -> lower effective demand due to catchment split
    const nearEval = evaluateStationPlacement(def, city, 295, 405);
    expect(nearEval.overlapCount).toBeGreaterThan(0);
    expect(nearEval.effectiveDemandPerMin).toBeLessThan(nearEval.baseDemandPerMin);
  });

  it('routes cross-water corridors through physical bridges', () => {
    const def = getCityDef('vespera-bay');
    const path = buildCorridorPath(def, [
      { x: 420, y: 405 }, // West peninsula
      { x: 920, y: 260 }, // East Docks
    ]);
    // Verify bridge waypoint (North Arch Bridge near x=586..792, y=260) is traversed
    const crossesNorthBridge = path.polyline.some(
      (p) => p.x > 640 && p.x < 740 && Math.abs(p.y - 260) < 20
    );
    expect(crossesNorthBridge).toBe(true);
  });

  it('enforces vehicle variant maxStops constraint when placing stations or swapping variants', () => {
    const state = createNewGame({
      companyName: 'Swift Corp',
      emblem: 'arch',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'swiftcoach-express', // maxStops = 3
    });
    const city = state.cities['vespera-bay'];
    city.cash = 10000;

    // Already has 2 non-hub stops -> 1 more valid stop brings it to 3 (limit)
    const okPlace = placeStation(state, 165, 90);
    expect(okPlace.ok).toBe(true);

    // 4th stop should be blocked by SwiftCoach Express maxStops = 3
    const blockedPlace = placeStation(state, 920, 260);
    expect(blockedPlace.ok).toBe(false);
    expect(blockedPlace.reason).toContain('capped at 3 stops');

    // Swapping to MetroLink Artic (maxStops = 6) unlocks more stops
    const swap = setLineVariant(state, city.lines[0].id, 'metrolink-artic');
    expect(swap.ok).toBe(true);
    const nowAllowed = placeStation(state, 920, 260);
    expect(nowAllowed.ok).toBe(true);

    // Cannot downgrade back to SwiftCoach Express while 4 stops exist
    const blockedDowngrade = setLineVariant(state, city.lines[0].id, 'swiftcoach-express');
    expect(blockedDowngrade.ok).toBe(false);
  });

  it('advances balanced 3-stage bottlenecks without triggering crisis in normal play', () => {
    const state = createNewGame({
      companyName: 'Steady Transit',
      emblem: 'hexagon',
      liveryColor: '#10B981',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'metrolink-artic',
    });
    const startCash = state.cities['vespera-bay'].cash;
    for (let i = 0; i < 60; i++) {
      tickSimulation(state, 0.25, 1000 + i * 250);
    }
    const city = state.cities['vespera-bay'];
    expect(city.cash).toBeGreaterThan(startCash);
    expect(city.telemetry.crisisStationCount).toBe(0);
    expect(city.lifetimeFinesPaid).toBe(0);

    // Upgrade bottleneck stage
    const stage = city.telemetry.bottleneckStage;
    const upg = upgradeStage(state, stage);
    expect(upg.ok).toBe(true);
  });

  it('triggers Ruthless Transit Crisis only after sustained 12s grace window and never soft-locks', () => {
    const state = createNewGame({
      companyName: 'Neglect Line',
      emblem: 'diamond',
      liveryColor: '#F59E0B',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'swiftcoach-express',
    });
    const city = state.cities['vespera-bay'];
    const st = city.stations.find((s) => !s.isHub)!;
    // Force full queue and remove vehicles so it cannot drain
    st.queue = st.capacity;
    city.vehicles[0].brokenDown = true;
    city.vehicles[1].brokenDown = true;
    city.cash = 10;
    const startingMorale = city.morale;

    // 8 seconds at 100% -> still inside grace window (no fines yet!)
    for (let i = 0; i < 32; i++) {
      tickSimulation(state, 0.25, 1000 + i * 250);
    }
    expect(st.alertLevel).toBe('critical');
    expect(st.crisisActive).toBe(false);
    expect(city.lifetimeFinesPaid).toBe(0);

    // Push past CRISIS_GRACE_SEC (12s)
    for (let i = 0; i < Math.ceil((CRISIS_GRACE_SEC + 8) / 0.25); i++) {
      tickSimulation(state, 0.25, 9000 + i * 250);
    }
    expect(st.crisisActive).toBe(true);
    expect(city.lifetimeFinesPaid).toBeGreaterThan(0);
    expect(city.cash).toBeLessThan(0); // Allowed into negative Municipal Overdraft Debt!
    expect(city.cash).toBeGreaterThanOrEqual(OVERDRAFT_FLOOR);
    expect(city.morale).toBeLessThan(startingMorale);

    // Strict isolation: Aurelia Crossing morale is untouched!
    expect(state.cities['aurelia-crossing'].morale).toBe(78);

    // Anti-soft-lock: Emergency Tow is $0 when cash <= 0 & Emergency Relief clears crisis
    const rep = repairVehicle(state, city.vehicles[0].id);
    expect(rep.ok).toBe(true);
    expect(rep.cost).toBe(0);
    expect(city.vehicles[0].brokenDown).toBe(false);

    emergencyRelief(state, st.id);
    expect(st.crisisActive).toBe(false);
    expect(st.finePerSec).toBe(0);
  });

  it('guarantees zero offline losses and preserves multi-city state on switching', () => {
    const state = createNewGame({
      companyName: 'Global Lines',
      emblem: 'compass',
      liveryColor: '#38BDF8',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'cityhopper-micro',
    });
    const vb = state.cities['vespera-bay'];
    // Put Vespera Bay in active crisis before going offline
    const st = vb.stations.find((s) => !s.isHub)!;
    st.queue = st.capacity;
    st.crisisActive = true;
    st.crisisTimer = CRISIS_GRACE_SEC;
    st.finePerSec = 9;
    const cashBeforeOffline = vb.cash;
    const moraleBeforeOffline = vb.morale;

    const report = simulateOffline(state, 3600);
    expect(report).not.toBeNull();
    expect(vb.cash).toBeGreaterThan(cashBeforeOffline);
    expect(vb.morale).toBe(moraleBeforeOffline);
    expect(st.crisisActive).toBe(false);
    expect(st.finePerSec).toBe(0);

    // Seed grant + switching cities preserves both cities
    vb.cash = 3500;
    const grant = sendSeedGrant(state, 'vespera-bay', 'aurelia-crossing');
    expect(grant.ok).toBe(true);
    expect(vb.cash).toBe(2300);

    switchCity(state, 'aurelia-crossing');
    expect(state.activeCityId).toBe('aurelia-crossing');
    expect(state.cities['aurelia-crossing'].founded).toBe(true);
    expect(state.cities['aurelia-crossing'].cash).toBeGreaterThan(1500);

    // Switch back and verify Vespera Bay progress is intact
    switchCity(state, 'vespera-bay');
    expect(state.cities['vespera-bay'].cash).toBeGreaterThanOrEqual(2300);
  });

  it('supports Dispatchers, Surge, Unlocking Tram mode, buying vehicles, and save/load round-trip', () => {
    const state = createNewGame({
      companyName: 'Metro Group',
      emblem: 'diamond',
      liveryColor: '#22D3EE',
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'cityhopper-micro',
    });
    const city = state.cities['vespera-bay'];
    city.cash = SECOND_MODE_UNLOCK_COST + 800;

    const tramUnlock = unlockSecondMode(state);
    expect(tramUnlock.ok).toBe(true);
    expect(city.unlockedModes).toEqual(['bus', 'tram']);

    const vehCost = getVariantById(city.lines[0].variantId).vehicleCost;
    const beforeCount = city.vehicles.length;
    const bought = buyVehicle(state, city.lines[0].id);
    expect(bought.ok).toBe(true);
    expect(city.vehicles.length).toBe(beforeCount + 1);
    expect(city.cash).toBe(800 - vehCost);

    const disp = triggerDispatcher(state, 'marta-vance');
    expect(disp.ok).toBe(true);
    const surgeEvents = setSurgeHolding(state, true);
    expect(surgeEvents[0]?.kind).toBe('surge-start');

    const json = serializeGameState(state);
    const restored = parseGameState(json);
    expect(restored).not.toBeNull();
    expect(restored?.company?.name).toBe('Metro Group');
    expect(restored?.cities['vespera-bay'].unlockedModes).toEqual(['bus', 'tram']);
  });
});
