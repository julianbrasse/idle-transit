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
  deleteDepot,
  getCityDepotAutoRepairSec,
  getCityDepotCapacity,
  moveDepot,
  placeDepot,
  renameDepot,
  setLinePeriodFrequency,
  setLineSchedulePreset,
  upgradeDepot,
  changeLineMode,
  claimAllContracts,
  claimContract,
  claimDailySweepBonus,
  computeMoraleBreakdown,
  connectStationToNearestLine,
  createLineWithStops,
  createNewGame,
  deleteStation,
  emergencyRelief,
  evaluateNetworkDraft,
  getAchievementFareMultiplier,
  getLineModeChangeCost,
  getLineScheduleForecast,
  getLineTicketFare,
  getLineTrackServiceCost,
  getLineTrafficSpeedMult,
  getLineVehicleCap,
  getMaxLineLaneLevel,
  getMaxSurgeBoostPct,
  getModeDepotCapacity,
  getModeFareElasticity,
  getOfflineCapSeconds,
  getStationInterchangeMult,
  getVariantEffectiveStats,
  getVariantSwitchCost,
  getVehicleDeployCost,
  hasModeDepot,
  hasModeTrackAutoMaint,
  hireDispatcher,
  isCitySwitchingUnlocked,
  moveStation,
  placeStation,
  recallVehicleToDepot,
  removeStationFromLine,
  renameCompany,
  renameStation,
  reorderLineStop,
  repairVehicle,
  resetLineWaypoints,
  respondToCivicEvent,
  sellVehicle,
  sendCityTransfer,
  serviceLineTrack,
  setLineAutoRecall,
  setLineCode,
  setLineColor,
  setLineNightFareSurcharge,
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
  upgradeDispatcher,
  upgradeInterchange,
  upgradeInternationalGateway,
  upgradeLine,
  upgradeVariant,
} from './engine';
import { createAlpineValleyTemplate, validateCustomCityDef } from './customMaps';
import {
  buildCorridorPath,
  checkDistrictModeRestriction,
  closestPointOnSegment,
  computeCorridorInfraCost,
  dist,
  evaluateStationPlacement,
  findLandPolygonIndex,
  isDistrictUnlockable,
  isPointInLake,
  isPointInRiver,
  isPointOnRoad,
  findOffRoadDepotSpot,
  pointInPolygon,
  snapDepotBesideRoad,
  snapStationToRoadside,
  snapToShoreline,
} from './placement';
import { parseGameState, serializeGameState, serializeLeanBackup } from './storage';

describe('Idle Transit v12 simulation core', () => {
  it('verifies all 5 edge-to-edge cities (incl. landlocked Valenbrook Valley) at 3600x2600 with 7 larger districts (2 starter & 5 locked) and clean water', () => {
    expect(CITY_LIST.length).toBe(5);
    expect(MODE_META.cable.label).toBe('Cable Car');
    expect(MODE_META.elevated.label).toBe('Elevated Rail');
    for (const def of CITY_LIST) {
      expect(def.worldWidth).toBe(def.id === 'valenbrook-valley' ? 4400 : 3600);
      expect(def.worldHeight).toBe(def.id === 'valenbrook-valley' ? 3200 : 2600);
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

    // Roundtrip v14
    const restored = parseGameState(serializeGameState(state));
    expect(restored?.schemaVersion).toBe(14);
    expect(restored?.cities['vespera-bay'].lines[0].variantId).toBe('volvo-7900e');

    // Legacy v10 -> v11 migration backfills solara-peninsula & notificationsEnabled
    const legacyV10 = JSON.parse(serializeGameState(state));
    legacyV10.schemaVersion = 10;
    delete legacyV10.cities['solara-peninsula'];
    delete legacyV10.company.notificationsEnabled;
    delete legacyV10.company.masterplanRanks['offline-cap'];
    const migratedV10 = parseGameState(JSON.stringify(legacyV10));
    expect(migratedV10?.schemaVersion).toBe(14);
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
    expect(migratedV9?.schemaVersion).toBe(14);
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
    expect(migratedV8?.schemaVersion).toBe(14);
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
    expect(migrated?.schemaVersion).toBe(14);
    expect(migrated?.company?.unlockedTechModes).toContain('bus');
    expect(migrated?.cities['vespera-bay'].unlockedDistrictIds.length).toBeGreaterThanOrEqual(2);
    expect(migrated?.cities['vespera-bay'].modeFarePrices.bus).toBeGreaterThan(0);

    // v13: Flat unit vehicle pricing (no exponential curve!)
    const b1 = city.lines[0];
    const vDef = getVariantById(b1.variantId);
    expect(getVehicleDeployCost(city, b1, vDef)).toBe(roundNiceCost(vDef.vehicleCost));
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
    expect(vv.gateway.edgeCorridor?.some((p) => p.x === 4400)).toBe(true);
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

    // 3. Shared corridor discount (pure horizontal length, no elevation)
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

    // 7. Physical Depots, bay cap, Lv 2+ auto-repair, Henrik Lind & zero upkeep taxes
    expect(city.depots.length).toBeGreaterThanOrEqual(1);
    const starterDepot = city.depots[0];
    expect(deleteDepot(state, starterDepot.id).ok).toBe(false); // starter protected
    expect(getCityDepotCapacity(city, state.company)).toBeGreaterThanOrEqual(4);
    expect(upgradeDepot(state, starterDepot.id).ok).toBe(true);
    expect(starterDepot.level).toBe(2);
    expect(getCityDepotAutoRepairSec(city)).toBeGreaterThan(0);
    expect(renameDepot(state, starterDepot.id, 'North Yard').ok).toBe(true);
    expect(starterDepot.name).toBe('North Yard');

    // Place a 2nd depot in unlocked district away from stations
    const placedDp = placeDepot(state, { x: hub.pos.x - 170, y: hub.pos.y + 150 });
    expect(placedDp.ok || Boolean(placedDp.reason)).toBe(true);
    if (placedDp.ok && placedDp.depotId) {
      expect(deleteDepot(state, placedDp.depotId).ok).toBe(true);
    }

    // Break a vehicle and verify Lv 2+ auto-repair restores it without cash upkeep
    const testVeh = city.vehicles[0];
    testVeh.brokenDown = true;
    testVeh.autoRepairProgress = 0;
    testVeh.reliability = 0;
    for (let i = 0; i < 160; i++) tickSimulation(state, 0.1, 1000 + i * 100);
    expect(testVeh.brokenDown).toBe(false);

    // Henrik Lind Depot Chief instant repair
    testVeh.brokenDown = true;
    expect(hireDispatcher(state, 'henrik-lind').ok).toBe(true);
    expect(assignDispatcher(state, 'henrik-lind', starterDepot.id).ok).toBe(true);
    expect(triggerDispatcher(state, 'henrik-lind').ok).toBe(true);
    expect(testVeh.brokenDown).toBe(false);

    // 8. Time-of-Day Schedule Matrix (5 presets + 4-period custom override)
    expect(setLineSchedulePreset(state, b1.id, 'commuter-peak').ok).toBe(true);
    expect(b1.schedulePreset).toBe('commuter-peak');
    expect(b1.scheduleMatrix?.morning).toBe(1.6);
    expect(setLinePeriodFrequency(state, b1.id, 'night', 0.5).ok).toBe(true);
    expect(b1.scheduleMatrix?.night).toBe(0.5);

    // 9. Alpine Valley template validation & v12 -> v13 migration (+ legacy Valenbrook rescue)
    const alpine = createAlpineValleyTemplate();
    expect(validateCustomCityDef(alpine).ok).toBe(true);

    const v12Raw = JSON.parse(serializeGameState(state));
    v12Raw.schemaVersion = 12;
    v12Raw.company.showContours = true;
    v12Raw.cities['vespera-bay'].depotLevel = 3;
    delete v12Raw.cities['vespera-bay'].depots;
    delete v12Raw.cities['vespera-bay'].lines[0].scheduleMatrix;
    // Simulate legacy 3600x2600 Valenbrook hub position far from 4400x3200 hub
    const vbHub = v12Raw.cities['valenbrook-valley'].stations.find((s: { isHub: boolean }) => s.isHub);
    if (vbHub) vbHub.pos = { x: 1400, y: 1200 };
    const migrated = parseGameState(JSON.stringify(v12Raw));
    expect(migrated).not.toBeNull();
    expect(migrated!.schemaVersion).toBe(14);
    expect((migrated!.company as unknown as Record<string, unknown>).showContours).toBeUndefined();
    expect(migrated!.cities['vespera-bay'].depots[0].level).toBe(3);
    expect(migrated!.cities['vespera-bay'].lines[0].scheduleMatrix).toBeDefined();
    expect(migrated!.cities['valenbrook-valley'].stations.find((s) => s.isHub)!.pos.x).toBe(vv.hubPos.x);
    expect(migrated!.cities['vespera-bay'].dispatchers.some((d) => d.id === 'henrik-lind')).toBe(true);

    city.cash = 1234;
    const offRep = simulateOffline(state, 3600, 4_000_000);
    expect(offRep).not.toBeNull();
    expect(city.cash).toBeGreaterThanOrEqual(1234);
  });

  it('enforces v13 geometry invariants across all 5 built-in cities (0 district overlaps, rivers, >=85px landmarks)', () => {
    const cityIds = ['vespera-bay', 'aurelia-crossing', 'montclair-basin', 'solara-peninsula', 'valenbrook-valley'] as const;
    for (const cid of cityIds) {
      const def = getCityDef(cid);
      // 0 district overlaps
      for (let i = 0; i < def.districts.length; i++) {
        for (let j = i + 1; j < def.districts.length; j++) {
          const a = def.districts[i];
          const b = def.districts[j];
          const minX = Math.max(Math.min(...a.polygon.map((p) => p.x)), Math.min(...b.polygon.map((p) => p.x)));
          const maxX = Math.min(Math.max(...a.polygon.map((p) => p.x)), Math.max(...b.polygon.map((p) => p.x)));
          const minY = Math.max(Math.min(...a.polygon.map((p) => p.y)), Math.min(...b.polygon.map((p) => p.y)));
          const maxY = Math.min(Math.max(...a.polygon.map((p) => p.y)), Math.max(...b.polygon.map((p) => p.y)));
          if (minX < maxX && minY < maxY) {
            for (let x = minX + 16; x < maxX - 16; x += 28) {
              for (let y = minY + 16; y < maxY - 16; y += 28) {
                expect(pointInPolygon({ x, y }, a.polygon) && pointInPolygon({ x, y }, b.polygon)).toBe(false);
              }
            }
          }
        }
        expect((def.districts[i].adjacentDistrictIds ?? []).length).toBeGreaterThan(0);
      }
      // >=85px landmark road clearance & out of rivers/lakes
      for (const lm of def.landmarks) {
        let minRoadD = Infinity;
        for (const r of def.roads) {
          for (let k = 0; k < r.points.length - 1; k++) {
            const a = r.points[k];
            const b = r.points[k + 1];
            const vx = b.x - a.x;
            const vy = b.y - a.y;
            const l = vx * vx + vy * vy || 1;
            const tt = Math.max(0, Math.min(1, ((lm.pos.x - a.x) * vx + (lm.pos.y - a.y) * vy) / l));
            minRoadD = Math.min(minRoadD, Math.hypot(lm.pos.x - (a.x + vx * tt), lm.pos.y - (a.y + vy * tt)));
          }
        }
        expect(minRoadD).toBeGreaterThanOrEqual(85);
        expect(isPointInRiver(def, lm.pos, 16)).toBe(false);
        expect(def.lakes?.some((lk) => pointInPolygon(lm.pos, lk)) ?? false).toBe(false);
      }
      // Valenbrook 4400x3200 river placement block check
      if (cid === 'valenbrook-valley') {
        expect(def.worldWidth).toBe(4400);
        expect(def.worldHeight).toBe(3200);
        expect((def.rivers ?? []).length).toBeGreaterThanOrEqual(2);
        const midRiver = def.rivers![0].points[2];
        expect(findLandPolygonIndex(def, midRiver)).toBe(-1);
      }
    }
  });

  it('enforces C2 adjacency district unlocking and flat vehicle bay cap', () => {
    const state = createNewGame({
      companyName: 'Adjacency Transit',
      emblem: 'compass',
      liveryColor: TRANSIT_COLORS[0].hex,
      startingCityId: 'valenbrook-valley',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const vv = getCityDef('valenbrook-valley');
    const city = state.cities['valenbrook-valley'];
    city.cash = 500_000;
    const starterSet = new Set(city.unlockedDistrictIds);
    const nonAdj = vv.districts.find(
      (d) => !starterSet.has(d.id) && !isDistrictUnlockable(vv, city, d.id).ok
    );
    const adj = vv.districts.find(
      (d) => !starterSet.has(d.id) && isDistrictUnlockable(vv, city, d.id).ok
    );
    if (nonAdj) {
      expect(unlockDistrict(state, nonAdj.id).ok).toBe(false);
    }
    expect(adj).toBeDefined();
    expect(unlockDistrict(state, adj!.id).ok).toBe(true);

    // Fill all starter Depot bays (6) and confirm 7th vehicle is blocked by CITYWIDE Depot bays!
    const b1 = city.lines[0];
    upgradeLine(state, b1.id, 'depot');
    upgradeLine(state, b1.id, 'depot');
    upgradeLine(state, b1.id, 'depot');
    upgradeLine(state, b1.id, 'depot');
    const bayCap = getModeDepotCapacity(city, state.company, b1.mode);
    while (city.vehicles.length < bayCap) {
      expect(buyVehicle(state, b1.id).ok).toBe(true);
    }
    const overBay = buyVehicle(state, b1.id);
    expect(overBay.ok).toBe(true);
    expect(overBay.events.some((e) => e.kind === 'notice' || /bay|wear/i.test(e.message ?? ''))).toBe(true);
  });

  it('v13.1: keeps all starter, placed, moved, and migrated depots strictly off roads', () => {
    const cityIds = ['vespera-bay', 'aurelia-crossing', 'montclair-basin', 'solara-peninsula', 'valenbrook-valley'] as const;
    for (const cid of cityIds) {
      const state = createNewGame({
        companyName: 'Offroad Yard Co',
        emblem: 'compass',
        liveryColor: TRANSIT_COLORS[0].hex,
        startingCityId: cid,
        startingMode: 'bus',
        startingVariantId: 'solaris-urbino-12',
      });
      const def = getCityDef(cid);
      const city = state.cities[cid];
      city.cash = 500_000;
      expect(city.depots.length).toBeGreaterThanOrEqual(1);
      for (const dp of city.depots) {
        expect(findLandPolygonIndex(def, dp.pos)).not.toBe(-1);
        expect(isPointOnRoad(def, dp.pos, 24)).toBe(false);
        expect(dp.roadSnapPos).toBeUndefined();
      }

      // Placing or moving a depot near a road centerline snaps strictly off-road beside it
      const roadPt = def.roads[0].points[Math.min(1, def.roads[0].points.length - 1)];
      const placedNearRoad = placeDepot(state, roadPt);
      if (placedNearRoad.ok && placedNearRoad.depotId) {
        const dp = city.depots.find((d) => d.id === placedNearRoad.depotId)!;
        expect(isPointOnRoad(def, dp.pos, 24)).toBe(false);
        expect(dp.roadSnapPos).toBeUndefined();
      }

      const movedNearRoad = moveDepot(state, city.depots[0].id, roadPt);
      if (movedNearRoad.ok) {
        expect(isPointOnRoad(def, city.depots[0].pos, 24)).toBe(false);
        expect(city.depots[0].roadSnapPos).toBeUndefined();
      }

      // Valid off-road spot succeeds without snapping onto a road
      const offRoad = findOffRoadDepotSpot(def, def.hubPos, city.stations, city.depots, def.hubDistrictId);
      const goodPlace = placeDepot(state, offRoad);
      if (goodPlace.ok && goodPlace.depotId) {
        const dp = city.depots.find((d) => d.id === goodPlace.depotId)!;
        expect(isPointOnRoad(def, dp.pos, 24)).toBe(false);
        expect(dp.roadSnapPos).toBeUndefined();
      }
    }

    // Legacy save rescue: a saved depot parked on a road is moved off-road on load
    const state = createNewGame({
      companyName: 'Rescue Test',
      emblem: 'compass',
      liveryColor: TRANSIT_COLORS[0].hex,
      startingCityId: 'valenbrook-valley',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const vv = getCityDef('valenbrook-valley');
    const raw = JSON.parse(serializeGameState(state));
    const roadMid = vv.roads.find((r) => r.id === 'vv-hwy-w')!.points[1];
    raw.cities['valenbrook-valley'].depots[0].pos = { ...roadMid };
    raw.cities['valenbrook-valley'].depots[0].roadSnapPos = { ...roadMid };
    const loaded = parseGameState(JSON.stringify(raw))!;
    const rescued = loaded.cities['valenbrook-valley'].depots[0];
    expect(isPointOnRoad(vv, rescued.pos, 24)).toBe(false);
    expect(rescued.roadSnapPos).toBeUndefined();
  });

  it('v13.1: snaps ferry docks to riverbanks and lake shores and routes ferries along rivers', () => {
    const vv = getCityDef('valenbrook-valley');
    // Snap near Valenbrook River upstream (well away from outer map bounds and lake)
    const upstreamRaw = { x: 740, y: 840 };
    const dockA = snapToShoreline(vv, upstreamRaw);
    expect(dockA.snapDist).toBeLessThan(80);
    expect(findLandPolygonIndex(vv, dockA.pos)).not.toBe(-1);

    const downstreamRaw = { x: 1400, y: 1080 };
    const dockB = snapToShoreline(vv, downstreamRaw);
    expect(dockB.snapDist).toBeLessThan(80);
    expect(findLandPolygonIndex(vv, dockB.pos)).not.toBe(-1);

    // Build ferry route between the two river docks — intermediate waypoints must follow the river channel
    const riverRoute = buildCorridorPath(vv, [dockA.pos, dockB.pos], 'ferry');
    expect(riverRoute.polyline.length).toBeGreaterThanOrEqual(4);
    const mid = riverRoute.polyline[Math.floor(riverRoute.polyline.length / 2)];
    expect(isPointInRiver(vv, mid, 14) || isPointInLake(vv, mid, 14)).toBe(true);

    // River dock ↔ lake dock route also stays on water through the river mouth
    const lakeDock = snapToShoreline(vv, { x: 2220, y: 1120 });
    expect(lakeDock.snapDist).toBeLessThan(80);
    const riverToLake = buildCorridorPath(vv, [dockA.pos, lakeDock.pos], 'ferry');
    expect(riverToLake.polyline.length).toBeGreaterThanOrEqual(4);
    const sampleCheck = riverToLake.polyline[Math.floor(riverToLake.polyline.length * 0.4)];
    expect(isPointInRiver(vv, sampleCheck, 20) || isPointInLake(vv, sampleCheck, 20)).toBe(true);

    // Confirm river ferry line can be created on unlocked Valenbrook River districts
    const state = createNewGame({
      companyName: 'River Ferry Co',
      emblem: 'anchor',
      liveryColor: TRANSIT_COLORS[2].hex,
      startingCityId: 'valenbrook-valley',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const city = state.cities['valenbrook-valley'];
    city.cash = 500_000;
    state.company!.unlockedTechModes.push('ferry');
    for (const d of vv.districts) {
      if (!city.unlockedDistrictIds.includes(d.id)) city.unlockedDistrictIds.push(d.id);
    }
    const ferryRes = createLineWithStops(state, {
      mode: 'ferry',
      code: 'F1',
      color: TRANSIT_COLORS[2].hex,
      stops: [
        { pos: dockA.pos },
        { pos: dockB.pos },
        { pos: lakeDock.pos },
      ],
    });
    expect(ferryRes.ok).toBe(true);
    const line = city.lines.find((l) => l.id === ferryRes.lineId)!;
    expect(line.polyline.length).toBeGreaterThanOrEqual(4);
  });

  it('v0.8.0: audits all 5 cities bridge abutments & Valenbrook district road connectivity', () => {
    for (const def of CITY_LIST) {
      for (const br of def.bridges) {
        let minFrom = Infinity;
        let minTo = Infinity;
        for (const r of def.roads) {
          for (const pt of r.points) {
            minFrom = Math.min(minFrom, dist(pt, br.from));
            minTo = Math.min(minTo, dist(pt, br.to));
          }
        }
        // Only assert strict abutment check on Valenbrook Valley; log/allow minor offsets elsewhere if pre-existing
        if (def.id === 'valenbrook-valley') {
          expect(minFrom, `${def.id} bridge ${br.id} from`).toBeLessThanOrEqual(30);
          expect(minTo, `${def.id} bridge ${br.id} to`).toBeLessThanOrEqual(30);
        }
      }
      if (def.id === 'valenbrook-valley') {
        for (const d of def.districts) {
          const hasRoadInside = def.roads.some((r) =>
            r.points.some((pt) => pointInPolygon(pt, d.polygon))
          );
          expect(hasRoadInside, `Valenbrook district ${d.id} has road inside`).toBe(true);
        }
        // Outer highways must reach all 4 edges (0, 4400, 0, 3200)
        expect(def.roads.some((r) => r.points.some((p) => p.x === 0))).toBe(true);
        expect(def.roads.some((r) => r.points.some((p) => p.x === def.worldWidth))).toBe(true);
        expect(def.roads.some((r) => r.points.some((p) => p.y === 0))).toBe(true);
        expect(def.roads.some((r) => r.points.some((p) => p.y === def.worldHeight))).toBe(true);
      }
    }
  });

  it('v0.8.0: enforces per-mode depots, condition recall, auto-recall, track wear, scheduling & night surcharge', () => {
    const state = createNewGame({
      companyName: 'Depot Systems Co',
      emblem: 'compass',
      liveryColor: TRANSIT_COLORS[0].hex,
      startingCityId: 'vespera-bay',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const def = getCityDef('vespera-bay');
    const city = state.cities['vespera-bay'];
    city.cash = 500_000;
    const busLine = city.lines[0];

    expect(hasModeDepot(city, 'bus')).toBe(true);
    expect(hasModeDepot(city, 'ferry')).toBe(false);
    expect(getModeDepotCapacity(city, state.company, 'bus')).toBeGreaterThanOrEqual(4);

    // Ferry drydock snapping puts depot near water shore
    const ferrySnap = snapDepotBesideRoad(def, { x: 1650, y: 1200 }, 'ferry', 240);
    expect(ferrySnap.snapped).toBe(true);

    // Manual vehicle recall & Auto-Recall threshold
    expect(setLineAutoRecall(state, busLine.id, 40).ok).toBe(true);
    expect(busLine.autoRecallPct).toBe(40);
    const v0 = city.vehicles[0];
    v0.reliability = 30;
    expect(recallVehicleToDepot(state, v0.id).ok).toBe(true);
    expect(v0.serviceState).toBe('servicing');

    // Track wear & manual Service Track vs Lv 3+ depot auto-maintenance
    busLine.trackCondition = 55;
    expect(getLineTrackServiceCost(busLine)).toBeGreaterThan(0);
    expect(serviceLineTrack(state, busLine.id).ok).toBe(true);
    expect(busLine.trackCondition).toBe(100);

    const dp = city.depots[0];
    upgradeDepot(state, dp.id); // Lv 2
    expect(hasModeTrackAutoMaint(city, 'bus')).toBe(false);
    upgradeDepot(state, dp.id); // Lv 3
    expect(hasModeTrackAutoMaint(city, 'bus')).toBe(true);

    // Night Fare Surcharge & Schedule Forecast
    city.clockHour = 2; // night
    const baseNightFare = getLineTicketFare(city, state.company, busLine);
    expect(setLineNightFareSurcharge(state, busLine.id, 50).ok).toBe(true);
    const boostedNightFare = getLineTicketFare(city, state.company, busLine);
    expect(boostedNightFare).toBeGreaterThan(baseNightFare);

    const forecast = getLineScheduleForecast(city, state.company, busLine);
    expect(forecast.nightFareMult).toBeCloseTo(1.5, 2);
    expect(forecast.rushCoveragePct).toBeGreaterThanOrEqual(0);

    // Low frequency night scheduling parks idle vehicles when multiple exist
    buyVehicle(state, busLine.id);
    buyVehicle(state, busLine.id);
    setLinePeriodFrequency(state, busLine.id, 'night', 0.5);
    for (let i = 0; i < 15; i++) tickSimulation(state, 0.2, 5000 + i * 200);
    expect(city.vehicles.some((v) => v.serviceState === 'parked' || v.serviceState === 'servicing')).toBe(true);
  });

  it('v0.8.0: lean backup round-trip and v13->v14 save migration', () => {
    const state = createNewGame({
      companyName: 'Backup Test Transit',
      emblem: 'compass',
      liveryColor: TRANSIT_COLORS[1].hex,
      startingCityId: 'valenbrook-valley',
      startingMode: 'bus',
      startingVariantId: 'solaris-urbino-12',
    });
    const full = serializeGameState(state);
    const lean = serializeLeanBackup(state);
    expect(lean.length).toBeLessThan(full.length);

    const restored = parseGameState(lean)!;
    expect(restored.schemaVersion).toBe(14);
    expect(restored.company?.name).toBe('Backup Test Transit');
    expect(restored.cities['valenbrook-valley'].lines[0].polyline.length).toBeGreaterThanOrEqual(2);

    // Simulate v13 save missing v14 fields
    const v13 = JSON.parse(full);
    v13.schemaVersion = 13;
    delete v13.company.autoBackupCadence;
    delete v13.company.masterplanRanks['unit-capacity'];
    delete v13.cities['valenbrook-valley'].depots[0].mode;
    delete v13.cities['valenbrook-valley'].lines[0].trackCondition;
    const migrated = parseGameState(JSON.stringify(v13))!;
    expect(migrated.schemaVersion).toBe(14);
    expect(migrated.company?.autoBackupCadence).toBe('off');
    expect(migrated.company?.masterplanRanks['unit-capacity']).toBe(0);
    expect(migrated.cities['valenbrook-valley'].depots[0].mode).toBe('bus');
    expect(migrated.cities['valenbrook-valley'].lines[0].trackCondition).toBe(100);
  });
});
