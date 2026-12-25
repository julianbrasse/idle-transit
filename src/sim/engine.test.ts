import { describe, expect, it } from 'vitest';
import {
  BASE_LINE_VEHICLE_CAP,
  CRISIS_GRACE_SEC,
  DAILY_SWEEP_BONUS,
  GATEWAY_UPGRADE_COSTS,
  MODE_FARE_PRESETS,
  MODE_META,
  MODE_ORDER,
  MODE_TECH_UNLOCK,
  OFFLINE_CAP_TIERS_SEC,
  OVERDRAFT_FLOOR,
  TRANSIT_COLORS,
  VEHICLE_COST_SCALE,
  VEHICLE_VARIANTS,
  generateRandomIdentity,
  getVariantById,
  roundNiceCost,
} from './catalog';
import { CITY_LIST, getCityDef } from './cities';
import {
  addStationToLine,
  applyNetworkDraft,
  assignDispatcher,
  boostStationPlatform,
  buyMasterplanUpgrade,
  buyVehicle,
  changeLineMode,
  claimAllContracts,
  claimContract,
  claimDailySweepBonus,
  computeCityMaintenancePerSec,
  computeMoraleBreakdown,
  connectStationToNearestLine,
  createLineWithStops,
  createNewGame,
  deleteStation,
  emergencyRelief,
  evaluateNetworkDraft,
  getAchievementFareMultiplier,
  getCityDepotVehicleBonus,
  getLineModeChangeCost,
  getLineTicketFare,
  getLineTrafficSpeedMult,
  getLineVehicleCap,
  getMaxLineLaneLevel,
  getMaxSurgeBoostPct,
  getModeFareElasticity,
  getOfflineCapSeconds,
  getStationInterchangeMult,
  getVariantEffectiveStats,
  getVariantSwitchCost,
  getVehicleDeployCost,
  hireDispatcher,
  isCitySwitchingUnlocked,
  isDepotsUnlocked,
  moveStation,
  placeStation,
  removeStationFromLine,
  renameCompany,
  renameStation,
  reorderLineStop,
  repairVehicle,
  resetLineWaypoints,
  respondToCivicEvent,
  sellVehicle,
  sendCityTransfer,
  setLineCode,
  setLineColor,
  setLineSchedule,
  setLineSegmentWaypoint,
  setLineVariant,
  setModeFarePrice,
  setSurgeHolding,
  simulateOffline,
  switchCity,
  tickSimulation,
  toggleLineLoop,
  triggerCharterPrestige,
  triggerCompanyPrestige,
  triggerDispatcher,
  unlockDistrict,
  unlockTechMode,
  unlockVariant,
  upgradeCityDepot,
  upgradeDispatcher,
  upgradeInterchange,
  upgradeInternationalGateway,
  upgradeLine,
  upgradeVariant,
} from './engine';
import { createSkiResortTemplate, validateCustomCityDef } from './customMaps';
import { computePathElevationMetrics } from './elevation';
import {
  buildCorridorPath,
  checkDistrictModeRestriction,
  closestPointOnSegment,
  computeCorridorInfraCost,
  dist,
  evaluateStationPlacement,
  findLandPolygonIndex,
  snapStationToRoadside,
} from './placement';
import { parseGameState, serializeGameState } from './storage';

describe('Idle Transit v12 simulation core', () => {
  it('verifies all 5 edge-to-edge cities (incl. landlocked Valenbrook Valley) at 3600x2600 with 7 larger districts (2 starter & 5 locked) and clean water', () => {
    expect(CITY_LIST.length).toBe(5);
    expect(MODE_META.cable.label).toBe('Cable Car');
    expect(MODE_META.elevated.label).toBe('Elevated Rail');
    for (const def of CITY_LIST) {
      expect(def.worldWidth).toBe(3600);
      expect(def.worldHeight).toBe(2600);
      expect(def.districts.length).toBe(7);
      expect(def.districts.filter((d) => d.starterUnlocked).length).toBe(2);
      expect(def.districts.filter((d) => !d.starterUnlocked).map((d) => d.unlockCost)).toEqual([
        600, 1500, 3000, 5500, 9500,
      ]);
      expect(def.waterDecorPaths).toEqual([]);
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
    const ac = getCityDef('aurelia-crossing');
    expect(ac.gateway.kind).toBe('cruise-port');

    const vb = getCityDef('vespera-bay');
    const path = buildCorridorPath(vb, [vb.hubPos, vb.elevatedStarterStop.pos], 'bus');
    expect(path.polyline.length).toBeGreaterThan(3);
  });

  it('audits exact 60s income accounting with zero ambient trickle and zero cross-mode bus fare buff', () => {
    const state = createNewGame({
      companyName: 'Exact Ledger Co',
      emblem: 'compass',
      liveryColor: TRANSIT_COLORS[0].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 10000;
    city.lifetimeCashEarned = 0;
    city.droneSpawnTimer = 9999;
    city.nextCivicEventTimer = 9999;
    city.ambientGazetteTimer = 9999;

    const b1 = city.lines[0];

    // Run 60 seconds of active simulation in 0.25s steps
    const startCash = city.cash;
    for (let i = 0; i < 240; i++) {
      tickSimulation(state, 0.25, 1000 + i * 250);
    }
    const cashDelta = city.cash - startCash;
    expect(cashDelta).toBeCloseTo(city.lifetimeCashEarned, 3);
    expect(cashDelta).toBeGreaterThan(0);

    // Unlocking elevated (Rail) globally must NOT buff Bus (B1) ticket fare
    const busFareBefore = getLineTicketFare(city, state.company, b1);
    state.company!.blueprints = 20;
    city.cash = 50000;
    expect(unlockTechMode(state, 'elevated').ok).toBe(true);
    const busFareAfter = getLineTicketFare(city, state.company, b1);
    expect(busFareAfter).toBeCloseTo(busFareBefore, 2);

    // Rolling income ledger tracks actual cash/s honestly
    expect(city.telemetry.actualCashPerSec).toBeGreaterThanOrEqual(0);
    expect(city.telemetry.projectedCashPerSec).toBeGreaterThan(0);
  });

  it('implements Hold-Only Boost (1A): brief taps give 0%, holding boosts income and sustains 25% floor', () => {
    const state = createNewGame({
      companyName: 'Hold Surge Co',
      emblem: 'flame',
      liveryColor: TRANSIT_COLORS[2].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    const b1 = city.lines[0];
    const baseFare = getLineTicketFare(city, state.company, b1);

    // Short tap (< 0.18s) must yield strictly 0% boost
    setSurgeHolding(state, true);
    tickSimulation(state, 0.1, 1000);
    expect(city.surgeBoostPct).toBe(0);
    setSurgeHolding(state, false);
    tickSimulation(state, 0.1, 1100);
    expect(city.surgeBoostPct).toBe(0);

    // Sustained hold ramps smoothly toward +100% and boosts fare income
    setSurgeHolding(state, true);
    for (let i = 0; i < 12; i++) tickSimulation(state, 0.25, 2000 + i * 250);
    expect(city.surgeBoostPct).toBeGreaterThan(80);
    expect(getLineTicketFare(city, state.company, b1)).toBeGreaterThan(baseFare * 1.5);

    // Holding long enough to drain energy sustains 25% floor (never 0%!)
    city.surgeEnergy = 0;
    for (let i = 0; i < 16; i++) tickSimulation(state, 0.25, 6000 + i * 250);
    expect(city.surgeBoostPct).toBeGreaterThanOrEqual(25);
    setSurgeHolding(state, false);

    // Dispatch Overdrive R&D expands max boost pct
    state.company!.blueprints = 20;
    expect(buyMasterplanUpgrade(state, 'fleet-speed').ok).toBe(true);
    expect(buyMasterplanUpgrade(state, 'dispatch-overdrive').ok).toBe(true);
    expect(getMaxSurgeBoostPct(state.company)).toBeGreaterThan(100);
  });

  it('applies Traffic slowdown to surface modes (4A) and gates Priority Lanes Lv 3-4 behind R&D', () => {
    const state = createNewGame({
      companyName: 'Traffic Lane Co',
      emblem: 'compass',
      liveryColor: TRANSIT_COLORS[0].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 80000;
    state.company!.blueprints = 20;
    city.clockHour = 8.0; // morning rush
    city.trafficIndex = 80;

    const b1 = city.lines[0];
    const baseBusSpeedMult = getLineTrafficSpeedMult(city, b1);
    expect(baseBusSpeedMult).toBeLessThan(0.8);

    // Lv 1 & 2 work immediately; Lv 3 blocked until dedicated-lanes R&D
    expect(getMaxLineLaneLevel(state.company, 'bus')).toBe(2);
    expect(upgradeLine(state, b1.id, 'lanes').ok).toBe(true);
    expect(upgradeLine(state, b1.id, 'lanes').ok).toBe(true);
    expect(upgradeLine(state, b1.id, 'lanes').ok).toBe(false);
    expect(getLineTrafficSpeedMult(city, b1)).toBeGreaterThan(baseBusSpeedMult);

    // Research dedicated-lanes unlocks Tier 3 Separated Transitway (100% traffic-immune)
    expect(buyMasterplanUpgrade(state, 'fleet-speed').ok).toBe(true);
    expect(buyMasterplanUpgrade(state, 'dedicated-lanes').ok).toBe(true);
    expect(getMaxLineLaneLevel(state.company, 'bus')).toBe(3);
    expect(upgradeLine(state, b1.id, 'lanes').ok).toBe(true);
    expect(upgradeLine(state, b1.id, 'lanes').ok).toBe(false);
    expect(getLineTrafficSpeedMult(city, b1)).toBe(1.0);

    // Metro is immune to traffic regardless of lane level
    expect(unlockTechMode(state, 'metro').ok).toBe(true);
    const fakeMetro = { ...b1, id: 'ln-metro-test', mode: 'metro' as const, upgrades: { capacity: 0, lanes: 0, depot: 0 } };
    expect(getLineTrafficSpeedMult(city, fakeMetro)).toBe(1.0);
  });

  it('enforces unlockable city districts (5A) during station placement and creation', () => {
    const state = createNewGame({
      companyName: 'Charter Expand Co',
      emblem: 'crown',
      liveryColor: TRANSIT_COLORS[3].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const def = getCityDef('vespera-bay');
    const city = state.cities['vespera-bay'];
    const lockedDist = def.districts.find((d) => !d.starterUnlocked)!;
    expect(lockedDist).toBeDefined();

    // Locked district blocks placement with lockedDistrictId & unlock cost
    const evLocked = evaluateStationPlacement(def, city, lockedDist.labelPos.x, lockedDist.labelPos.y);
    expect(evLocked.valid).toBe(false);
    expect(evLocked.lockedDistrictId).toBe(lockedDist.id);
    expect(evLocked.lockedDistrictCost).toBeGreaterThan(0);

    // Unlock district deducts cash and makes placement valid
    city.cash = 50000;
    const cashBefore = city.cash;
    const unlockRes = unlockDistrict(state, lockedDist.id);
    expect(unlockRes.ok).toBe(true);
    expect(city.cash).toBe(cashBefore - lockedDist.unlockCost);
    expect(city.unlockedDistrictIds).toContain(lockedDist.id);

    const evAfter = evaluateStationPlacement(def, city, lockedDist.labelPos.x, lockedDist.labelPos.y);
    expect(evAfter.lockedDistrictId).toBeUndefined();
  });

  it('gates modes via R&D tech unlocks and supports code-first createLineWithStops & setLineCode', () => {
    const state = createNewGame({
      companyName: 'R&D Lines Co',
      emblem: 'navigation',
      liveryColor: TRANSIT_COLORS[1].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    const hub = city.stations.find((s) => s.isHub)!;
    const st1 = city.stations.find((s) => !s.isHub && !s.isInternationalGateway)!;

    // Tram not unlocked yet -> createLineWithStops rejects
    expect(
      createLineWithStops(state, {
        mode: 'tram',
        code: 'T9',
        color: TRANSIT_COLORS[4].hex,
        stops: [
          { stationId: hub.id, pos: hub.pos },
          { stationId: st1.id, pos: st1.pos },
        ],
      }).ok
    ).toBe(false);

    // Research Tram with BP + Cash
    state.company!.blueprints = MODE_TECH_UNLOCK.tram.bp + 2;
    city.cash = MODE_TECH_UNLOCK.tram.cash + 15000;
    expect(unlockTechMode(state, 'tram').ok).toBe(true);
    expect(state.company!.unlockedTechModes).toContain('tram');

    // Create custom code-first Tram line from existing stops
    const created = createLineWithStops(state, {
      mode: 'tram',
      code: 'T9',
      color: TRANSIT_COLORS[8].hex,
      stops: [
        { stationId: hub.id, pos: hub.pos },
        { stationId: st1.id, pos: st1.pos },
      ],
    });
    expect(created.ok).toBe(true);
    const t9 = city.lines.find((l) => l.id === created.lineId)!;
    expect(t9.code).toBe('T9');
    expect(t9.name).toBe('T9');
    expect(t9.color).toBe(TRANSIT_COLORS[8].hex);

    // Free alphanumeric line code up to 10 chars (no forced prefix!)
    expect(setLineCode(state, t9.id, '42').ok).toBe(true);
    expect(t9.code).toBe('42');
    expect(t9.name).toBe('42');
    expect(setLineCode(state, t9.id, 'EXPRESS1').ok).toBe(true);
    expect(t9.code).toBe('EXPRESS1');
    expect(t9.name).toBe('EXPRESS1');
    expect(setLineCode(state, t9.id, 'METRO2026XEXTRA').ok).toBe(true);
    expect(t9.code).toBe('METRO2026X');
    expect(setLineColor(state, t9.id, TRANSIT_COLORS[5].hex).ok).toBe(true);
    expect(t9.color).toBe(TRANSIT_COLORS[5].hex);

    // Vehicle cap, depot, & fleet-cap R&D
    expect(getLineVehicleCap(t9, state.company)).toBe(BASE_LINE_VEHICLE_CAP);
    expect(upgradeLine(state, t9.id, 'depot').ok).toBe(true);
    expect(getLineVehicleCap(t9, state.company)).toBe(BASE_LINE_VEHICLE_CAP + 1);
  });

  it('requires hiring & promoting Crew, upgrading Interchanges, tuning Per-Mode Fares, Morale factors & Ambient Gazette', () => {
    const state = createNewGame({
      companyName: 'Crew & Stats Co',
      emblem: 'anchor',
      liveryColor: TRANSIT_COLORS[6].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 50000;
    state.company!.blueprints = 20;

    // Crew start unhired and cannot be triggered or assigned before hireDispatcher
    expect(city.dispatchers.every((d) => !d.hired)).toBe(true);
    expect(triggerDispatcher(state, 'elena-rostova').ok).toBe(false);
    expect(assignDispatcher(state, 'kenji-sato', 'hub').ok).toBe(false);
    expect(hireDispatcher(state, 'elena-rostova').ok).toBe(true);
    expect(hireDispatcher(state, 'kenji-sato').ok).toBe(true);
    expect(upgradeDispatcher(state, 'kenji-sato').ok).toBe(true);
    expect(city.dispatchers.find((d) => d.id === 'kenji-sato')!.level).toBe(2);
    expect(assignDispatcher(state, 'kenji-sato', 'hub').ok).toBe(true);
    city.vehicles[0].brokenDown = true;
    expect(triggerDispatcher(state, 'elena-rostova').ok).toBe(true);
    expect(city.vehicles[0].brokenDown).toBe(false);

    // Interchange upgrades require 2+ lines
    const b1 = city.lines[0];
    const singleLineSt = city.stations.find((s) => !s.isHub && !s.isInternationalGateway)!;
    expect(upgradeInterchange(state, singleLineSt.id).ok).toBe(false);
    expect(unlockTechMode(state, 'tram').ok).toBe(true);
    const created = createLineWithStops(state, {
      mode: 'tram',
      code: 'T1',
      stops: [
        { stationId: singleLineSt.id, pos: singleLineSt.pos },
        { stationId: city.stations.find((s) => s.isHub)!.id, pos: city.stations.find((s) => s.isHub)!.pos },
      ],
    });
    expect(created.ok).toBe(true);
    const capBefore = singleLineSt.capacity;
    expect(upgradeInterchange(state, singleLineSt.id).ok).toBe(true);
    expect(singleLineSt.localBoostLevel).toBe(1);
    expect(singleLineSt.capacity).toBe(capBefore + 16);
    tickSimulation(state, 0.25, 1500);
    expect(singleLineSt.capacity).toBeGreaterThanOrEqual(capBefore + 16);
    expect(getStationInterchangeMult(city, singleLineSt.id)).toBeGreaterThan(1.2);

    // Per-mode fare pricing + elasticity
    const defaultBusPrice = MODE_FARE_PRESETS.bus.defaultPrice;
    const fareAtDefault = getLineTicketFare(city, state.company, b1);
    expect(setModeFarePrice(state, 'bus', 6).ok).toBe(true);
    expect(getLineTicketFare(city, state.company, b1)).toBeGreaterThan(fareAtDefault);
    expect(getModeFareElasticity('bus', 6)).toBeLessThan(1.0);
    expect(getModeFareElasticity('bus', defaultBusPrice - 2)).toBeGreaterThan(1.0);

    // Morale breakdown factors
    const moraleBreak = computeMoraleBreakdown(city, state.company);
    expect(moraleBreak.factors.length).toBeGreaterThan(0);
    expect(moraleBreak.target).toBeGreaterThanOrEqual(0);
    expect(moraleBreak.target).toBeLessThanOrEqual(100);

    // Ambient Gazette publishes when timer expires
    const editionsBefore = city.gazetteEdition;
    city.ambientGazetteTimer = 0.1;
    tickSimulation(state, 0.25, 9999);
    expect(city.gazetteEdition).toBeGreaterThan(editionsBefore);
  });

  it('supports unified 12-color palette, full randomizer, nice rounding, 24 real-world models & v7->v8 migration', () => {
    expect(TRANSIT_COLORS.length).toBe(12);
    expect(roundNiceCost(1234)).toBe(1250);
    expect(roundNiceCost(187)).toBe(190);
    expect(MODE_ORDER.length).toBe(6);
    expect(VEHICLE_VARIANTS.length).toBe(24);

    // Randomizer produces valid palette colors & emblems
    const r = generateRandomIdentity();
    expect(r.name.length).toBeGreaterThan(3);
    expect(TRANSIT_COLORS.some((c) => c.hex === r.liveryColor)).toBe(true);

    const state = createNewGame({
      companyName: 'Migration Test Co',
      emblem: 'compass',
      liveryColor: TRANSIT_COLORS[0].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    city.cash = 50000;
    state.company!.blueprints = 20;

    // Unlock & rank up model
    expect(unlockVariant(state, 'volvo-7900e').ok).toBe(true);
    expect(setLineVariant(state, city.lines[0].id, 'volvo-7900e').ok).toBe(true);
    const volvo = getVariantById('volvo-7900e');
    const preStats = getVariantEffectiveStats(volvo, state.company);
    expect(upgradeVariant(state, 'volvo-7900e').ok).toBe(true);
    expect(getVariantEffectiveStats(volvo, state.company).capacity).toBeGreaterThan(preStats.capacity);

    // Roundtrip v12
    const restored = parseGameState(serializeGameState(state));
    expect(restored?.schemaVersion).toBe(12);
    expect(restored?.cities['vespera-bay'].lines[0].variantId).toBe('volvo-7900e');

    // Legacy v10 -> v11 migration backfills solara-peninsula & notificationsEnabled
    const legacyV10 = JSON.parse(serializeGameState(state));
    legacyV10.schemaVersion = 10;
    delete legacyV10.cities['solara-peninsula'];
    delete legacyV10.company.notificationsEnabled;
    delete legacyV10.company.masterplanRanks['offline-cap'];
    const migratedV10 = parseGameState(JSON.stringify(legacyV10));
    expect(migratedV10?.schemaVersion).toBe(12);
    expect(migratedV10?.cities['solara-peninsula']).toBeDefined();
    expect(migratedV10?.company?.masterplanRanks['offline-cap']).toBe(0);
    expect(migratedV10?.company?.notificationsEnabled).toBe(false);

    // Legacy v9 -> v11 migration clamps lanes <= 3, backfills prestigeCount & achievementTiers & Daily Contracts
    const legacyV9 = JSON.parse(serializeGameState(state));
    legacyV9.schemaVersion = 9;
    delete legacyV9.company.prestigeCount;
    delete legacyV9.company.achievementTiers;
    legacyV9.cities['vespera-bay'].charterTier = 2;
    legacyV9.cities['vespera-bay'].lines[0].upgrades.lanes = 4;
    legacyV9.cities['vespera-bay'].contracts = [];
    const migratedV9 = parseGameState(JSON.stringify(legacyV9));
    expect(migratedV9?.schemaVersion).toBe(12);
    expect(migratedV9?.company?.prestigeCount).toBe(2);
    expect(migratedV9?.company?.achievementTiers).toEqual({});
    expect(migratedV9?.cities['vespera-bay'].lines[0].upgrades.lanes).toBe(3);
    expect(migratedV9?.cities['vespera-bay'].contracts.length).toBe(4);

    // Legacy v8 -> v11 migration keeps locked gateway locked and remaps valid 7-district IDs
    const legacyV8 = JSON.parse(serializeGameState(state));
    legacyV8.schemaVersion = 8;
    legacyV8.cities['vespera-bay'].gatewayLevel = 0;
    legacyV8.cities['vespera-bay'].unlockedDistrictIds = ['vb-core', 'obsolete-old-id'];
    const migratedV8 = parseGameState(JSON.stringify(legacyV8));
    expect(migratedV8?.schemaVersion).toBe(12);
    expect(migratedV8?.cities['vespera-bay'].unlockedDistrictIds).toContain('vb-core');
    expect(migratedV8?.cities['vespera-bay'].unlockedDistrictIds).not.toContain('obsolete-old-id');
    expect(migratedV8?.cities['vespera-bay'].unlockedDistrictIds).not.toContain('vb-airport');

    // Legacy v7 -> v11 migration
    const legacyV7 = JSON.parse(serializeGameState(state));
    legacyV7.schemaVersion = 7;
    delete legacyV7.company.unlockedTechModes;
    delete legacyV7.cities['vespera-bay'].unlockedDistrictIds;
    delete legacyV7.cities['vespera-bay'].modeFarePrices;
    const migrated = parseGameState(JSON.stringify(legacyV7));
    expect(migrated?.schemaVersion).toBe(12);
    expect(migrated?.company?.unlockedTechModes).toContain('bus');
    expect(migrated?.cities['vespera-bay'].unlockedDistrictIds.length).toBeGreaterThanOrEqual(2);
    expect(migrated?.cities['vespera-bay'].modeFarePrices.bus).toBeGreaterThan(0);

    // Deploy cost uses roundNiceCost scaling
    const b1 = city.lines[0];
    const vDef = getVariantById(b1.variantId);
    expect(getVehicleDeployCost(city, b1, vDef)).toBe(
      roundNiceCost(vDef.vehicleCost * Math.pow(VEHICLE_COST_SCALE, 2))
    );
  });

  it('keeps multi-city gateway lock, offline zero-loss, route editing, crisis recovery & charter prestige working', () => {
    const state = createNewGame({
      companyName: 'Core Systems Co',
      emblem: 'crown',
      liveryColor: TRANSIT_COLORS[7].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['vespera-bay'];
    const gw = city.stations.find((s) => s.isInternationalGateway)!;

    // Gateway locked until Lv 1 & undeletable
    expect(moveStation(state, gw.id, 1000, 1000).ok).toBe(false);
    expect(deleteStation(state, gw.id).ok).toBe(false);
    expect(isCitySwitchingUnlocked(state)).toBe(false);
    expect(switchCity(state, 'aurelia-crossing').some((e) => e.kind === 'error')).toBe(true);

    city.cash = GATEWAY_UPGRADE_COSTS[0] + 15000;
    expect(upgradeInternationalGateway(state).ok).toBe(true);
    expect(isCitySwitchingUnlocked(state)).toBe(true);
    expect(sendCityTransfer(state, 'vespera-bay', 'aurelia-crossing', 1500).ok).toBe(true);
    switchCity(state, 'aurelia-crossing');
    expect(state.activeCityId).toBe('aurelia-crossing');
    switchCity(state, 'vespera-bay');

    // Offline zero losses
    const popPre = city.population;
    const tourPre = city.tourismIndex;
    simulateOffline(state, 3600);
    expect(city.population).toBeGreaterThanOrEqual(popPre);
    expect(city.tourismIndex).toBeGreaterThanOrEqual(tourPre);

    // Place / Move / Rename / Delete / Waypoints / Loop (in unlocked starter districts)
    const placed = placeStation(state, 1120, 460);
    expect(placed.ok).toBe(true);
    const sid = placed.stationId!;
    renameStation(state, sid, 'Bay Custom');
    expect(moveStation(state, sid, 780, 1820).ok).toBe(true);
    expect(city.stations.find((s) => s.id === sid)!.name).toBe('Bay Custom');
    expect(deleteStation(state, sid).ok).toBe(true);

    const b1 = city.lines[0];
    expect(toggleLineLoop(state, b1.id).ok).toBe(true);
    expect(b1.isLoop).toBe(true);
    const lenBefore = b1.totalLength;
    expect(setLineSegmentWaypoint(state, b1.id, 0, { x: 1400, y: 1000 }).ok).toBe(true);
    expect(b1.totalLength).not.toBe(lenBefore);
    resetLineWaypoints(state, b1.id);
    expect(Object.keys(b1.segmentWaypoints).length).toBe(0);

    const firstStop = b1.stopIds[0];
    expect(reorderLineStop(state, b1.id, 0, 1).ok).toBe(true);
    expect(b1.stopIds[1]).toBe(firstStop);

    // Orphan connect & crisis overdraft recovery
    const orphan = city.stations.find((s) => !s.isHub && !s.isInternationalGateway)!;
    removeStationFromLine(state, b1.id, orphan.id);
    expect(connectStationToNearestLine(state, orphan.id).ok).toBe(true);
    expect(addStationToLine(state, b1.id, orphan.id).ok).toBe(true); // idempotent
    expect(b1.stopIds.filter((id) => id === orphan.id).length).toBe(1);

    orphan.queue = orphan.capacity;
    city.vehicles.forEach((v) => (v.brokenDown = true));
    city.cash = 10;
    for (let i = 0; i < Math.ceil((CRISIS_GRACE_SEC + 8) / 0.25); i++) {
      tickSimulation(state, 0.25, 1000 + i * 250);
    }
    expect(orphan.crisisActive).toBe(true);
    expect(city.cash).toBeGreaterThanOrEqual(OVERDRAFT_FLOOR);
    city.cash = -25;
    expect(repairVehicle(state, city.vehicles[0].id).cost).toBe(0);
    emergencyRelief(state, orphan.id);

    // Civic event & contracts & prestige & vehicle sell floor
    city.nextCivicEventTimer = 0.1;
    tickSimulation(state, 0.25, 20000);
    expect(respondToCivicEvent(state, true).ok).toBe(true);
    city.contracts[0].completed = true;
    city.contracts[0].progress = city.contracts[0].target;
    expect(claimAllContracts(state).ok).toBe(true);

    state.cities['aurelia-crossing'].founded = true;
    state.cities['aurelia-crossing'].gatewayLevel = 1;
    state.cities['montclair-basin'].gatewayLevel = 1;
    city.lifetimeRiders = 16000;
    city.lifetimeCashEarned = 70000;
    const bpBeforePrestige = state.company!.blueprints;
    expect(triggerCharterPrestige(state).ok).toBe(true);
    expect(state.company!.prestigeCount).toBe(1);
    expect(state.company!.blueprints).toBeGreaterThan(bpBeforePrestige);
    expect(state.company!.achievementTiers['master-operator']).toBe(1);
    expect(state.cities['vespera-bay'].lifetimeRiders).toBe(0);
    expect(state.cities['aurelia-crossing'].gatewayLevel).toBe(0);

    expect(sellVehicle(state, state.cities['vespera-bay'].lines[0].id).ok).toBe(true);
    expect(sellVehicle(state, state.cities['vespera-bay'].lines[0].id).ok).toBe(false);
  });

  it('enforces v9 locked gateway cap/warning, maxSeenUtcMs guard, and atomic NetworkDraft editor', () => {
    const state = createNewGame(
      {
        companyName: 'V9 Systems Co',
        emblem: 'compass',
        liveryColor: TRANSIT_COLORS[0].hex,
        startingCityId: 'vespera-bay',
        startingMode: 'bus',
        startingVariantId: 'solaris-urbino-12',
      },
      1_000_000
    );
    const city = state.cities['vespera-bay'];
    const gw = city.stations.find((s) => s.isInternationalGateway)!;
    const hub = city.stations.find((s) => s.isHub)!;

    // Locked Lv 0 gateway caps at 94%, never enters crisis or charges fines, drags Happiness -4 at >= 75%
    gw.queue = gw.capacity;
    city.cash = 1000;
    for (let i = 0; i < 60; i++) {
      tickSimulation(state, 0.25, 1_001_000 + i * 250);
    }
    expect(gw.queue).toBeLessThanOrEqual(Math.floor(gw.capacity * 0.94));
    expect(gw.crisisActive).toBe(false);
    expect(gw.finePerSec).toBe(0);
    expect(gw.alertLevel).toBe('congested');
    const morale = computeMoraleBreakdown(city, state.company);
    expect(morale.factors.some((f) => f.label === 'Unserved Intl Gateway' && f.delta === -4)).toBe(true);

    // maxSeenUtcMs monotonically tracks highest seen UTC time
    expect(state.maxSeenUtcMs).toBeGreaterThanOrEqual(1_001_000 + 59 * 250);
    const peakUtc = state.maxSeenUtcMs!;
    tickSimulation(state, 0.25, 500_000);
    expect(state.maxSeenUtcMs).toBe(peakUtc);

    // Unified NetworkDraft: Hub/Gateway protected from moving
    const badMoveDraft = {
      targetLineId: city.lines[0].id,
      mode: 'bus' as const,
      code: 'B1',
      color: city.lines[0].color,
      isLoop: false,
      stopRefs: [...city.lines[0].stopIds],
      newStations: [],
      movedStations: [{ stationId: hub.id, pos: { x: hub.pos.x + 80, y: hub.pos.y } }],
      segmentWaypoints: {},
    };
    expect(evaluateNetworkDraft(state, badMoveDraft).valid).toBe(false);

    // Unified NetworkDraft: live affordability reacts to cash & atomically builds line + new stop
    const draft = {
      targetLineId: 'new' as const,
      mode: 'bus' as const,
      code: 'EXPRESS1',
      color: TRANSIT_COLORS[4].hex,
      isLoop: false,
      stopRefs: [hub.id, 'draft-1'],
      newStations: [{ tempId: 'draft-1', pos: { x: 1120, y: 460 } }],
      movedStations: [],
      segmentWaypoints: {},
    };
    city.cash = 100;
    const evPoor = evaluateNetworkDraft(state, draft);
    expect(evPoor.valid).toBe(true);
    expect(evPoor.canAfford).toBe(false);
    expect(evPoor.resolvedCode).toBe('EXPRESS1');
    expect(applyNetworkDraft(state, draft).ok).toBe(false);

    city.cash = evPoor.totalCost + 500;
    const evRich = evaluateNetworkDraft(state, draft);
    expect(evRich.canAfford).toBe(true);
    const built = applyNetworkDraft(state, draft, 1_020_000);
    expect(built.ok).toBe(true);
    const createdLine = city.lines.find((l) => l.id === built.lineId)!;
    expect(createdLine.code).toBe('EXPRESS1');
    expect(createdLine.stopIds.length).toBe(2);
    expect(city.cash).toBe(500);
  });

  it('enforces v11 landmark clearances (>=85px), 4 terrain bans, car-free local roads, roadside snapping, Daily Contracts, 5-tier Achievements, renameCompany, offline cap & mode conversion', () => {
    // 1. Every landmark in all 4 cities sits on solid land and >= 85px from every road segment
    for (const def of CITY_LIST) {
      for (const lm of def.landmarks) {
        expect(findLandPolygonIndex(def, lm.pos)).not.toBe(-1);
        let minRoadDist = Infinity;
        for (const r of def.roads) {
          for (let i = 0; i < r.points.length - 1; i++) {
            const c = closestPointOnSegment(lm.pos, r.points[i], r.points[i + 1]);
            minRoadDist = Math.min(minRoadDist, dist(lm.pos, c));
          }
        }
        expect(minRoadDist).toBeGreaterThanOrEqual(85);
      }

      // Zero big roads (avenue/arterial/highway) inside any car-free district
      for (const d of def.districts.filter((x) => x.modeRestriction === 'car-free')) {
        const xs = d.polygon.map((p) => p.x);
        const ys = d.polygon.map((p) => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        const inPoly = (px: number, py: number) => px >= minX && px <= maxX && py >= minY && py <= maxY;
        for (const r of def.roads) {
          if (r.tier === 'local') continue;
          const hasBigPt = r.points.some((p) => inPoly(p.x, p.y));
          expect(hasBigPt).toBe(false);
        }
      }
    }

    // 2. All 4 terrain mode restrictions
    const vb = getCityDef('vespera-bay');
    const mc = getCityDef('montclair-basin');
    const sp = getCityDef('solara-peninsula');
    const carFree = vb.districts.find((d) => d.id === 'vb-harborisle')!;
    const noMetro = vb.districts.find((d) => d.id === 'vb-docks')!;
    const steep = mc.districts.find((d) => d.id === 'mc-glacier')!;
    const noElevated = sp.districts.find((d) => d.id === 'sp-mesa')!;
    expect(checkDistrictModeRestriction(carFree, 'bus')).toBeTruthy();
    expect(checkDistrictModeRestriction(carFree, 'tram')).toBeNull();
    expect(checkDistrictModeRestriction(noMetro, 'metro')).toBeTruthy();
    expect(checkDistrictModeRestriction(noMetro, 'bus')).toBeNull();
    expect(checkDistrictModeRestriction(steep, 'tram')).toBeTruthy();
    expect(checkDistrictModeRestriction(steep, 'cable')).toBeNull();
    expect(checkDistrictModeRestriction(noElevated, 'elevated')).toBeTruthy();
    expect(checkDistrictModeRestriction(noElevated, 'metro')).toBeNull();

    // 3. Road centerline snap (0px offset) & persistence
    const snap = snapStationToRoadside(vb, { x: 1120, y: 460 }, 110);
    expect(snap.snapped).toBe(true);
    expect(snap.roadSnapPos).toBeDefined();
    expect(Math.round(dist(snap.pos, snap.roadSnapPos!))).toBe(0);

    const state = createNewGame(
      {
        companyName: 'V11 Transit',
        emblem: 'compass',
        liveryColor: TRANSIT_COLORS[0].hex,
        startingCityId: 'vespera-bay',
        startingMode: 'bus',
        startingVariantId: 'solaris-urbino-12',
      },
      2_000_000
    );
    const city = state.cities['vespera-bay'];
    city.cash = 10000;
    const placed = placeStation(state, 1120, 460, undefined, 2_001_000, true);
    expect(placed.ok).toBe(true);
    expect(city.stations.find((s) => s.id === placed.stationId!)!.roadSnapPos).toBeDefined();

    // 4. Offline Vault Cap upgrades (2h -> 6h -> 12h -> 24h -> Unlimited)
    expect(getOfflineCapSeconds(state.company)).toBe(OFFLINE_CAP_TIERS_SEC[0]);
    const cappedRep = simulateOffline(state, 5 * 3600, 2_001_000);
    expect(cappedRep?.wasCapped).toBe(true);
    expect(cappedRep?.capSec).toBe(2 * 3600);
    state.company!.blueprints = 20;
    expect(buyMasterplanUpgrade(state, 'platform-cap').ok).toBe(true);
    expect(buyMasterplanUpgrade(state, 'offline-cap').ok).toBe(true);
    expect(getOfflineCapSeconds(state.company)).toBe(6 * 3600);
    expect(buyMasterplanUpgrade(state, 'offline-cap').ok).toBe(true);
    expect(buyMasterplanUpgrade(state, 'offline-cap').ok).toBe(true);
    expect(buyMasterplanUpgrade(state, 'offline-cap').ok).toBe(true);
    expect(getOfflineCapSeconds(state.company)).toBeNull();
    const unlimitedRep = simulateOffline(state, 30 * 3600, 2_001_000);
    expect(unlimitedRep?.wasCapped).toBe(false);
    expect(unlimitedRep?.capSec).toBeNull();

    // 5. Line mode conversion (changeLineMode)
    const b1 = city.lines[0];
    city.cash = 50000;
    expect(changeLineMode(state, b1.id, 'tram').ok).toBe(false); // locked in Research
    expect(unlockTechMode(state, 'tram').ok).toBe(true);
    expect(unlockTechMode(state, 'metro').ok).toBe(true);
    expect(getLineModeChangeCost(b1, 'tram')).toBeGreaterThan(0);
    expect(changeLineMode(state, b1.id, 'tram').ok).toBe(true);
    expect(b1.mode).toBe('tram');
    b1.upgrades.lanes = 2;
    b1.segmentWaypoints = { '0': { x: 1200, y: 800 } };
    expect(changeLineMode(state, b1.id, 'metro').ok).toBe(true);
    expect(b1.mode).toBe('metro');
    expect(b1.upgrades.lanes).toBe(0);
    expect(Object.keys(b1.segmentWaypoints).length).toBe(0);
    expect(changeLineMode(state, b1.id, 'ferry').ok).toBe(false); // non-dock stops

    // 6. Daily Contracts: 4/day (easy/standard/hard/major), no infinite respawn, Daily Sweep Bonus
    expect(city.contracts.length).toBe(4);
    expect(city.contracts.map((c) => c.tier)).toEqual(['easy', 'standard', 'hard', 'major']);
    expect(claimDailySweepBonus(state, 2_001_000).ok).toBe(false);
    for (const ct of city.contracts) {
      ct.completed = true;
      ct.progress = ct.target;
      expect(claimContract(state, ct.id, 2_001_000).ok).toBe(true);
      expect(ct.claimed).toBe(true);
    }
    expect(city.contracts.length).toBe(4); // No respawn!
    const preCash = city.cash;
    const preBp = state.company!.blueprints;
    expect(claimDailySweepBonus(state, 2_001_000).ok).toBe(true);
    expect(city.cash).toBe(preCash + DAILY_SWEEP_BONUS.cash);
    expect(state.company!.blueprints).toBe(preBp + DAILY_SWEEP_BONUS.bp);
    expect(claimDailySweepBonus(state, 2_001_000).ok).toBe(false); // One sweep per day

    // 7. 5-tier Achievements (I–V) scale fare multiplier
    state.company!.achievementTiers = {};
    city.lifetimeRiders = 0;
    const baseAchMult = getAchievementFareMultiplier(state.company);
    city.lifetimeRiders = 20000; // Crosses passenger-empire Tier I (2500) & II (15000)
    tickSimulation(state, 0.25, 2_002_000);
    expect(state.company!.achievementTiers['passenger-empire']).toBe(2);
    expect(getAchievementFareMultiplier(state.company)).toBeGreaterThan(baseAchMult);

    // 8. renameCompany trims, caps at 28 chars, rejects blank
    expect(renameCompany(state, '   ').ok).toBe(false);
    expect(renameCompany(state, '  Horizon Metro Express Auth Extra Long Name ').ok).toBe(true);
    expect(state.company!.name).toBe('Horizon Metro Express Auth E');

    // 9. triggerCompanyPrestige requires 3+ gateways + cumulative riders/cash
    expect(triggerCompanyPrestige(state, 2_003_000).ok).toBe(false);
  });

  it('verifies v12: Valenbrook Valley, terminus turnaround & headway spacing, elevation & -45% shared infra, shared Priority Lanes, dynamic variant costs, unified Station Level, Depots/Schedules/Upkeep, Ski Resort template, and v11->v12 migration', () => {
    // 1. Valenbrook Valley landlocked map checks
    const vv = getCityDef('valenbrook-valley');
    expect(vv.terrainMode).toBe('landlocked');
    expect(vv.lakes && vv.lakes.length > 0).toBe(true);
    expect(vv.gateway.kind).toBe('euro-rail');
    expect(vv.gateway.edgeCorridor?.some((p) => p.x === 3600)).toBe(true);
    // Center of central lake must NOT be valid land
    const lake0 = vv.lakes![0];
    const lakeCx = lake0.reduce((s, p) => s + p.x, 0) / lake0.length;
    const lakeCy = lake0.reduce((s, p) => s + p.y, 0) / lake0.length;
    expect(findLandPolygonIndex(vv, { x: lakeCx, y: lakeCy })).toBe(-1);

    // 2. Terminus turnaround & equal headway distribution
    const state = createNewGame(
      {
        companyName: 'V12 Alpine Transit',
        emblem: 'compass',
        liveryColor: TRANSIT_COLORS[0].hex,
        startingCityId: 'valenbrook-valley',
        startingMode: 'bus',
        startingVariantId: 'solaris-urbino-12',
      },
      3_000_000
    );
    const city = state.cities['valenbrook-valley'];
    city.cash = 120000;
    const b1 = city.lines[0];
    b1.upgrades.depot = 3;
    expect(buyVehicle(state, b1.id).ok).toBe(true);
    expect(buyVehicle(state, b1.id).ok).toBe(true);
    expect(buyVehicle(state, b1.id).ok).toBe(true);
    const b1Units = city.vehicles.filter((v) => v.lineId === b1.id);
    expect(b1Units.length).toBeGreaterThanOrEqual(4);
    // Verify vehicles are spaced apart (not stacked at exact same segmentProgress)
    const progresses = b1Units.map((v) => v.segmentProgress).sort((a, b) => a - b);
    let maxGap = 0;
    for (let i = 0; i < progresses.length - 1; i++) {
      maxGap = Math.max(maxGap, progresses[i + 1] - progresses[i]);
    }
    expect(maxGap).toBeGreaterThan(0.15);

    // Advance 180s and confirm vehicles keep moving (not permanently stuck at 0/1)
    const snapBefore = b1Units.map((v) => ({ id: v.id, p: v.segmentProgress, dir: v.direction }));
    for (let i = 0; i < 360; i++) tickSimulation(state, 0.5, 3_000_500 + i * 500);
    const movedOrTurned = b1Units.some((v, idx) => {
      const b = snapBefore[idx];
      return Math.abs(v.segmentProgress - b.p) > 0.01 || v.direction !== b.dir;
    });
    expect(movedOrTurned).toBe(true);

    // 3. Elevation effective distance & -45% shared corridor discount
    const elevMetrics = computePathElevationMetrics(vv, [
      { x: 1400, y: 1400 },
      { x: 1800, y: 380 },
    ]);
    expect(elevMetrics.climbM).toBeGreaterThan(0);
    expect(elevMetrics.effectiveDistancePx).toBeGreaterThan(elevMetrics.horizontalPx);

    const soloInfra = computeCorridorInfraCost(vv, city, 'bus', b1.polyline, b1.id);
    expect(soloInfra.sharedDiscount).toBe(0);
    const sharedInfra = computeCorridorInfraCost(vv, city, 'bus', b1.polyline);
    expect(sharedInfra.sharedDiscount).toBeGreaterThan(0);
    expect(sharedInfra.finalCost).toBeLessThan(soloInfra.finalCost);

    const hub = city.stations.find((s) => s.isHub)!;
    const altStop = city.stations.find((s) => !s.isHub && !s.isInternationalGateway)!;
    const draftEval = evaluateNetworkDraft(state, {
      targetLineId: 'new',
      mode: 'bus',
      code: 'B2',
      color: TRANSIT_COLORS[2].hex,
      isLoop: false,
      stopRefs: [hub.id, altStop.id],
      newStations: [],
      movedStations: [],
      segmentWaypoints: {},
    });
    expect(draftEval.trackInfraCost).toBeDefined();
    expect(draftEval.sharedDiscount).toBeDefined();
    expect(draftEval.elevationSurchargePct).toBeDefined();

    // 4. Shared Priority Lanes sync across surface lines
    expect(upgradeLine(state, b1.id, 'lanes').ok).toBe(true);
    expect(city.sharedLaneLevel).toBe(1);
    const b2Res = createLineWithStops(state, {
      mode: 'bus',
      code: 'B9',
      color: TRANSIT_COLORS[3].hex,
      stops: [
        { stationId: hub.id, pos: hub.pos },
        { stationId: altStop.id, pos: altStop.pos },
      ],
    });
    expect(b2Res.ok).toBe(true);
    const b2 = city.lines.find((l) => l.id === b2Res.lineId)!;
    expect(getLineTrafficSpeedMult(city, b2)).toBeGreaterThan(
      getLineTrafficSpeedMult({ ...city, sharedLaneLevel: 0 }, { ...b2, upgrades: { ...b2.upgrades, lanes: 0 } })
    );

    // 5. Dynamic variant switch cost
    const cheapId = 'solaris-urbino-12';
    const priceyVar = VEHICLE_VARIANTS.find(
      (v) => v.mode === 'bus' && v.vehicleCost > getVariantById(cheapId).vehicleCost
    )!;
    state.company!.unlockedVariantIds = Array.from(
      new Set([...(state.company!.unlockedVariantIds ?? []), priceyVar.id])
    );
    const switchCost = getVariantSwitchCost(city, b1, priceyVar.id);
    expect(switchCost).toBeGreaterThan(0);
    const cashPreSwitch = city.cash;
    expect(setLineVariant(state, b1.id, priceyVar.id).ok).toBe(true);
    expect(city.cash).toBe(cashPreSwitch - switchCost);
    expect(getVariantSwitchCost(city, b1, cheapId)).toBe(0);

    // 6. Unified Station Level (Lv 0..8, +16 cap, auto transfer bonus on 2+ lines)
    altStop.localBoostLevel = 0;
    const capBefore = altStop.capacity;
    const intBefore = getStationInterchangeMult(city, altStop.id);
    expect(boostStationPlatform(state, altStop.id).ok).toBe(true);
    expect(altStop.localBoostLevel).toBe(1);
    expect(altStop.capacity).toBe(capBefore + 16);
    expect(getStationInterchangeMult(city, altStop.id)).toBeGreaterThan(intBefore);

    // 7. Depots, Service Schedules & Fair Revenue-Capped Upkeep ($0 offline)
    expect(isDepotsUnlocked(state.company, city)).toBe(false);
    state.company!.blueprints = 20;
    expect(unlockTechMode(state, 'tram').ok).toBe(true);
    expect(isDepotsUnlocked(state.company, city)).toBe(true);
    const bonusBefore = getCityDepotVehicleBonus(city);
    expect(upgradeCityDepot(state).ok).toBe(true);
    expect(upgradeCityDepot(state).ok).toBe(true);
    expect(getCityDepotVehicleBonus(city)).toBeGreaterThan(bonusBefore);
    expect(setLineSchedule(state, b1.id, 'night-eco').ok).toBe(true);
    expect(b1.schedule).toBe('night-eco');
    expect(setLineSchedule(state, b1.id, 'rush-surge').ok).toBe(true);
    expect(b1.schedule).toBe('rush-surge');

    const upkeepAtZero = computeCityMaintenancePerSec(state.company, city, 0);
    expect(upkeepAtZero).toBe(0);
    const upkeepAt100 = computeCityMaintenancePerSec(state.company, city, 100);
    expect(upkeepAt100).toBeLessThanOrEqual(35);

    city.cash = 1234;
    const offRep = simulateOffline(state, 3600, 4_000_000);
    expect(offRep).not.toBeNull();
    expect(city.cash).toBeGreaterThanOrEqual(1234);

    // 8. Custom Ski Resort template validation & v11 -> v12 migration
    const ski = createSkiResortTemplate();
    expect(validateCustomCityDef(ski).ok).toBe(true);

    const v11Raw = JSON.parse(serializeGameState(state));
    v11Raw.schemaVersion = 11;
    delete v11Raw.cities['valenbrook-valley'];
    delete v11Raw.company.showContours;
    const migratedStop = v11Raw.cities['vespera-bay'].stations.find((s: { isHub: boolean }) => !s.isHub);
    if (migratedStop) {
      migratedStop.localBoostLevel = 2;
      migratedStop.interchangeLevel = 3;
    }
    const migrated = parseGameState(JSON.stringify(v11Raw));
    expect(migrated).not.toBeNull();
    expect(migrated!.schemaVersion).toBe(12);
    expect(migrated!.cities['valenbrook-valley']).toBeDefined();
    expect(migrated!.company!.showContours).toBe(true);
    if (migratedStop) {
      const stAfter = migrated!.cities['vespera-bay'].stations.find((s) => s.id === migratedStop.id)!;
      expect(stAfter.localBoostLevel).toBe(5);
    }
  });
});
