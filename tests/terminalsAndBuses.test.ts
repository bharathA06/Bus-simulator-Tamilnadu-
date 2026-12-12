import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  BUS_LIVERIES,
  BUS_STOPS,
  BusCategory,
  ROUTES,
  getTerrainHeight,
} from '../src/game/constants';
import { BUS_SHOP_SPECS } from '../src/game/gameStore';
import {
  ALL_CITY_TERMINAL_SPECS,
  TerminalOperationsTracker,
  computeTerminalPlacement,
  createCityTerminalGroup,
  getCityTerminalSpec,
  getTerminalBaySlots,
} from '../src/game/terminalSystem';
import { BusPhysics } from '../src/game/busPhysics';
import { getCockpitVariantProfile } from '../src/game/textures';
import { busAudio } from '../src/audio/busAudio';

test('All 12 buses cover all 8 Tamil Nadu bus categories with matching shop specs', () => {
  assert.equal(BUS_LIVERIES.length, 12, 'Expected 12 Tamil Nadu bus liveries');
  assert.equal(BUS_SHOP_SPECS.length, 12, 'Expected 12 matching shop specs');

  const categories = new Set<BusCategory>();
  for (const liv of BUS_LIVERIES) {
    assert.ok(liv.busCategory, `Livery ${liv.id} missing busCategory`);
    assert.ok(liv.operatorName && liv.operatorName.length > 0, `Livery ${liv.id} missing operatorName`);
    assert.ok(liv.serviceCode && liv.serviceCode.length > 0, `Livery ${liv.id} missing serviceCode`);
    categories.add(liv.busCategory!);

    const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === liv.id);
    assert.ok(spec, `Missing shop spec for ${liv.id}`);

    const cockpit = getCockpitVariantProfile(liv.id);
    assert.ok(cockpit.label.length > 0, `Missing cockpit variant for ${liv.id}`);
  }

  const expectedCategories: BusCategory[] = [
    'mini_bus',
    'city_town',
    'low_floor_city',
    'gov_ordinary',
    'gov_express',
    'setc_long',
    'private_operator',
    'hill_bus',
  ];
  for (const cat of expectedCategories) {
    assert.ok(categories.has(cat), `Missing bus category ${cat}`);
  }

  // Distinct cockpit variants for mini shuttle, town metro, low-floor AC, nilgiri hill & luxury volvo
  assert.equal(getCockpitVariantProfile('tnstc_mini_bus').id, 'mini_shuttle');
  assert.equal(getCockpitVariantProfile('tnstc_town_metro').id, 'town_metro');
  assert.equal(getCockpitVariantProfile('mtc_low_floor').id, 'low_floor_urban');
  assert.equal(getCockpitVariantProfile('tnstc_nilgiri_hill').id, 'hill_ghat');
  assert.equal(getCockpitVariantProfile('private_luxury_volvo').id, 'luxury_volvo');
});

test('Every city stop has a distinct terminal spec, bay slots, departures, and non-blocking colliders', () => {
  assert.equal(ALL_CITY_TERMINAL_SPECS.length, BUS_STOPS.length);

  const majorHubs = [
    'stop_cbt_gandhipuram',
    'stop_cbt_ukkadam',
    'stop_cbt_singanallur',
    'stop_cbt_mtp_road',
    'stop_pollachi',
    'stop_cbt_mtp',
    'stop_ooty',
    'stop_tiruppur',
    'stop_erode',
    'stop_salem',
    'stop_chennai_cmbt',
    'stop_chennai_tambaram',
    'stop_trichy',
    'stop_madurai_mat',
    'stop_madurai_per',
    'stop_kanyakumari',
  ];

  for (const hubId of majorHubs) {
    const spec = getCityTerminalSpec(hubId);
    assert.equal(spec.stopId, hubId);
    assert.ok(spec.bayCount >= 4, `Expected >=4 bays at ${hubId}`);
    assert.ok(spec.departures.length >= 3, `Expected live departure rows at ${hubId}`);
    assert.ok(spec.facilities.length >= 4, `Expected facilities list at ${hubId}`);
  }

  // Verify every terminal placement keeps its concourse collider clear of the bus stop kerb pad
  for (const stop of BUS_STOPS) {
    const spec = getCityTerminalSpec(stop.id);
    const bays = getTerminalBaySlots(stop, spec);
    assert.equal(bays.length, spec.bayCount, `Bay slot count mismatch at ${stop.id}`);
    assert.equal(bays[0].isArrival, true, `Bay 1 should be arrival bay at ${stop.id}`);

    const placement = computeTerminalPlacement(stop, spec);
    const built = createCityTerminalGroup(
      spec,
      placement.worldX,
      getTerrainHeight(placement.worldX, placement.worldZ),
      placement.worldZ,
      placement.rotY,
      'high'
    );
    assert.ok(built.colliders.length >= 1, `Expected concourse collider for ${stop.id}`);
    const col = built.colliders[0];
    const stopInsideCollider =
      stop.x >= col.minX && stop.x <= col.maxX && stop.z >= col.minZ && stop.z <= col.maxZ;
    assert.equal(
      stopInsideCollider,
      false,
      `Terminal concourse collider overlaps bus stop pad at ${stop.id}`
    );
  }
});

test('TerminalOperationsTracker monitors gate speed limit, bay selection, alignment %, and time-of-day crowd', () => {
  const tracker = new TerminalOperationsTracker();
  const gandhipuram = BUS_STOPS.find((s) => s.id === 'stop_cbt_gandhipuram')!;
  const ooty = BUS_STOPS.find((s) => s.id === 'stop_ooty')!;
  const route = ROUTES[0];
  const livery = BUS_LIVERIES.find((l) => l.id === 'tnstc_town_metro')!;

  // Select Bay 4 at Gandhipuram
  tracker.selectBay(gandhipuram.id, 4);
  assert.equal(tracker.getSelectedBay(gandhipuram.id), 4);

  // Entering at 34 km/h (> 20 km/h gate limit) triggers gate speed violation
  const speedingState = tracker.evaluate({
    busX: gandhipuram.x + 15,
    busZ: gandhipuram.z,
    busHeading: gandhipuram.idealHeading,
    speedKmh: 34,
    activeStop: gandhipuram,
    route,
    livery,
    registration: livery.defaultReg,
    timeOfDay: 'sunrise',
    doorsOpen: false,
    isBoardingActive: false,
  });
  assert.equal(speedingState.isInTerminalZone, true);
  assert.equal(speedingState.isGateSpeedViolation, true);
  assert.equal(speedingState.selectedBay, 4);
  assert.equal(speedingState.crowdLevelLabel, 'Peak Rush');
  assert.ok(speedingState.demandMultiplier > 1.2);

  // Aligned & stopped at Bay with doors open -> boarding phase + high alignment accuracy
  const parkedState = tracker.evaluate({
    busX: gandhipuram.x,
    busZ: gandhipuram.z,
    busHeading: gandhipuram.idealHeading,
    speedKmh: 0,
    activeStop: gandhipuram,
    route,
    livery,
    registration: livery.defaultReg,
    timeOfDay: 'midnight',
    doorsOpen: true,
    isBoardingActive: true,
  });
  assert.equal(parkedState.isGateSpeedViolation, false);
  assert.equal(parkedState.isProperlyParked, true);
  assert.equal(parkedState.gatePhase, 'boarding');
  assert.ok(parkedState.parkingAccuracyPct >= 95);
  assert.equal(parkedState.crowdLevelLabel, 'Quiet Night');
  assert.ok(parkedState.demandMultiplier < 0.8);

  // Hill terminal enforces tighter 18 km/h gate speed limit
  const hillState = tracker.evaluate({
    busX: ooty.x + 8,
    busZ: ooty.z,
    busHeading: ooty.idealHeading,
    speedKmh: 24,
    activeStop: ooty,
    route,
    livery: BUS_LIVERIES.find((l) => l.id === 'tnstc_nilgiri_hill')!,
    registration: 'TN 43 N 0412',
    timeOfDay: 'day',
    doorsOpen: false,
    isBoardingActive: false,
  });
  assert.equal(hillState.speedLimitKmh, 18);
  assert.equal(hillState.isGateSpeedViolation, true);
});

test('BusPhysics category specs and busAudio engine profiles differentiate Hill, Town, and Luxury coaches', () => {
  const hillPhysics = new BusPhysics();
  hillPhysics.reset(-14394.8, -9900, 0);
  const hillSpec = BUS_SHOP_SPECS.find((s) => s.liveryId === 'tnstc_nilgiri_hill')!;
  const luxurySpec = BUS_SHOP_SPECS.find((s) => s.liveryId === 'private_luxury_volvo')!;

  hillPhysics.setBusSpecs(hillSpec.weightKg, hillSpec.lengthMeters, {
    maxSteerAngleRad: hillSpec.maxSteerAngleRad,
    torqueScale: hillSpec.torqueScale,
    brakeScale: hillSpec.brakeScale,
    rideHeightOffset: hillSpec.rideHeightOffset,
  });

  const luxPhysics = new BusPhysics();
  luxPhysics.reset(-14394.8, -9900, 0);
  luxPhysics.setBusSpecs(luxurySpec.weightKg, luxurySpec.lengthMeters, {
    maxSteerAngleRad: luxurySpec.maxSteerAngleRad,
    torqueScale: luxurySpec.torqueScale,
    brakeScale: luxurySpec.brakeScale,
    rideHeightOffset: luxurySpec.rideHeightOffset,
  });

  hillPhysics.toggleIgnition();
  luxPhysics.toggleIgnition();
  hillPhysics.setInputs(1, 0, false);
  luxPhysics.setInputs(1, 0, false);
  for (let i = 0; i < 40; i++) {
    hillPhysics.update(0.05);
    luxPhysics.update(0.05);
  }
  assert.ok(hillPhysics.state.speedKmh > 15);
  assert.ok(luxPhysics.state.speedKmh > 15);
  assert.ok(
    hillPhysics.state.y > luxPhysics.state.y,
    'Hill bus rideHeightOffset should elevate chassis higher than low-floor luxury coach'
  );

  // Audio profile switcher accepts all 8 bus categories without error
  const allCats: BusCategory[] = [
    'mini_bus',
    'city_town',
    'low_floor_city',
    'gov_ordinary',
    'gov_express',
    'setc_long',
    'private_operator',
    'hill_bus',
  ];
  for (const cat of allCats) {
    busAudio.setEngineProfile(cat);
  }
});
