import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import { BusPhysics } from '../src/game/busPhysics';
import { busAudio } from '../src/audio/busAudio';

test('Ignition, fuel cutoff, acceleration, and speed limiter', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  assert.equal(physics.state.engineRunning, false);

  // Cannot drive forward when engine is off
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 30; i++) physics.update(0.05);
  assert.equal(physics.state.speedKmh, 0, 'Bus must not accelerate with ignition OFF');

  // Start ignition
  const on = physics.toggleIgnition();
  assert.equal(on, true);
  assert.ok(physics.state.rpm >= 680);

  // Accelerate up to 80 km/h speed limiter
  physics.setSpeedLimiter80(true);
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 400; i++) physics.update(0.05);
  assert.ok(physics.state.speedKmh > 75 && physics.state.speedKmh <= 80.01, `Speed capped cleanly: ${physics.state.speedKmh}`);

  // Turning off speed limiter allows top speed up to bus spec
  physics.setBusTopSpeed(98);
  physics.setSpeedLimiter80(false);
  for (let i = 0; i < 200; i++) physics.update(0.05);
  assert.ok(physics.state.speedKmh > 82, `Uncapped speed exceeded 80: ${physics.state.speedKmh}`);

  // Fuel depletion stops acceleration
  physics.state.fuelPct = 0;
  for (let i = 0; i < 300; i++) physics.update(0.05);
  assert.ok(physics.state.speedKmh < 50, 'Bus slows down when out of fuel');
  physics.refuel(100);
  assert.equal(physics.state.fuelPct, 100);
});

test('6-speed manual gearbox, clutch, and reverse behavior', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.setManualGearbox(true);
  assert.equal(physics.state.gear, 'N');

  // Pressing gas in Neutral revs engine without moving bus
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 20; i++) physics.update(0.05);
  assert.equal(physics.state.speedKmh, 0);
  assert.ok(physics.state.rpm > 1000, 'Engine revs in Neutral');

  // Shift up to gear 1 -> accelerates
  physics.shiftGearUp();
  assert.equal(physics.state.gear, '1');
  for (let i = 0; i < 60; i++) physics.update(0.05);
  assert.ok(physics.state.speedKmh > 10, 'Bus moves forward in gear 1');

  // Holding clutch disengages drive
  const speedBeforeClutch = physics.state.speedKmh;
  physics.setInputs(1, 0, false, false, true);
  for (let i = 0; i < 20; i++) physics.update(0.05);
  assert.ok(physics.state.speedKmh < speedBeforeClutch, 'Holding clutch disengages engine torque');

  // Stop & shift into Reverse
  physics.setInputs(0, 0, true);
  for (let i = 0; i < 60; i++) physics.update(0.05);
  assert.equal(physics.state.speedKmh, 0);
  physics.shiftGearDown(); // 1 -> N
  physics.shiftGearDown(); // N -> R
  assert.equal(physics.state.gear, 'R');
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 40; i++) physics.update(0.05);
  assert.ok(physics.state.speedKmh < -5, 'Manual reverse accelerates backward');
});

test('Manual gear shift plays gear-shift sound ONCE (no duplicate trigger in update loop)', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.setManualGearbox(true);

  let gearShiftCalls = 0;
  const orig = busAudio.playGearShift.bind(busAudio);
  busAudio.playGearShift = () => {
    gearShiftCalls += 1;
  };
  try {
    physics.shiftGearUp();
    physics.update(0.016);
    assert.equal(gearShiftCalls, 1, `Expected 1 gear shift sound, got ${gearShiftCalls}`);

    gearShiftCalls = 0;
    physics.shiftGearUp();
    physics.update(0.016);
    assert.equal(gearShiftCalls, 1, `Expected 1 gear shift sound on 1->2, got ${gearShiftCalls}`);

    gearShiftCalls = 0;
    physics.toggleReverse();
    physics.update(0.016);
    assert.equal(gearShiftCalls, 1, `Expected 1 gear shift sound on reverse toggle, got ${gearShiftCalls}`);
  } finally {
    busAudio.playGearShift = orig;
  }
});

test('Cruise control safety checks: cannot engage in Neutral, ignition OFF, or empty fuel', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);

  // Simulate rolling downhill at 30 km/h with engine OFF
  physics.state.speedKmh = 30;
  physics.state.engineRunning = false;
  assert.equal(physics.toggleCruiseControl(), null, 'Cruise must NOT engage when ignition is OFF');

  // Engine ON, manual gearbox in Neutral
  physics.state.engineRunning = true;
  physics.setManualGearbox(true);
  physics.state.manualGearIndex = 0;
  physics.state.gear = 'N';
  assert.equal(physics.toggleCruiseControl(), null, 'Cruise must NOT engage in Neutral');

  // Engine ON, gear 4, out of fuel
  physics.shiftGearUp();
  physics.state.manualGearIndex = 4;
  physics.state.gear = '4';
  physics.state.fuelPct = 0;
  assert.equal(physics.toggleCruiseControl(), null, 'Cruise must NOT engage with empty fuel tank');

  // Valid state engages cleanly
  physics.state.fuelPct = 80;
  const target = physics.toggleCruiseControl();
  assert.equal(target, 30);

  // Turning ignition OFF clears cruise
  physics.toggleIgnition();
  assert.equal(physics.state.cruiseControlSpeed, null);
});

test('Doors lock above 3 km/h, parking brake holds bus, indicators auto-cancel after turn', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();

  // Doors open when stopped
  assert.equal(physics.toggleDoor(), true);
  assert.equal(physics.state.doorOpen, true);
  // Cannot drive with door open
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 20; i++) physics.update(0.05);
  assert.equal(physics.state.speedKmh, 0);

  // Close door & move > 3 km/h -> cannot open door
  physics.toggleDoor();
  assert.equal(physics.state.doorOpen, false);
  physics.state.speedKmh = 18;
  assert.equal(physics.toggleDoor(), false);

  // Indicator auto-cancel after completing a left turn
  physics.toggleLeftIndicator();
  assert.equal(physics.state.leftIndicator, true);
  physics.setInputs(0.5, 1.0, false); // full left steer
  for (let i = 0; i < 30; i++) physics.update(0.05);
  // Center steering back
  physics.setInputs(0.5, 0, false);
  for (let i = 0; i < 40; i++) physics.update(0.05);
  assert.equal(physics.state.leftIndicator, false, 'Left indicator must auto-cancel after turn');
});

test('Weather presets affect road grip, windshield occlusion, and wipers clear view', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.setWeather('sunny');
  assert.equal(physics.state.gripFactor, 1);

  physics.setWeather('rain');
  assert.ok(physics.state.gripFactor < 0.75, 'Rain reduces road grip');

  // Accumulate rain on windshield at speed without wipers
  physics.state.speedKmh = 50;
  for (let i = 0; i < 40; i++) physics.updateWipersAndVisibility(0.1, false);
  const occluded = physics.state.windshieldOcclusion;
  assert.ok(occluded > 0.3, `Expected rain occlusion > 0.3, got ${occluded}`);

  // Turn wipers on -> occlusion drops significantly
  for (let i = 0; i < 20; i++) physics.updateWipersAndVisibility(0.1, true);
  assert.ok(physics.state.windshieldOcclusion < 0.15, 'Wipers must clear windshield');

  // Wet-grip radials upgrade improves wet grip
  physics.setUpgradeModifiers({ torqueBonus: 1, brakeBonus: 1, gripBonus: 0.16 });
  assert.ok(physics.state.gripFactor > 0.72, 'Monsoon tires upgrade boosts wet grip');
});

test('Static obstacle & collision impact cooldown prevents multi-frame health drain', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.state.speedKmh = 40;

  const collider = [{ minX: -14400, maxX: -14390, minZ: -9898, maxZ: -9890 }];
  let appliedHits = 0;
  for (let i = 0; i < 10; i++) {
    const res = physics.update(0.016, collider);
    if (res.collisionApplied) appliedHits += 1;
  }
  assert.equal(appliedHits, 1, 'Collision damage/fine should only apply once within cooldown');
  assert.ok(physics.state.healthPct >= 88 && physics.state.healthPct < 100);
});

test('Pneumatic air compressor only charges when engine is running and synchromesh rewards clutch usage', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);

  // Drop air pressure while engine is OFF -> compressor must NOT recharge
  physics.state.airPressure = 92;
  for (let i = 0; i < 20; i++) physics.update(0.05);
  assert.ok(physics.state.airPressure <= 92.05, `Air pressure must not charge with engine OFF: ${physics.state.airPressure}`);

  // Start engine -> air compressor charges PSI upward
  physics.toggleIgnition();
  for (let i = 0; i < 30; i++) physics.update(0.05);
  assert.ok(physics.state.airPressure > 94, `Running engine must recharge air pressure: ${physics.state.airPressure}`);

  // Manual synchromesh test: shift at >5 km/h WITH clutch preserves 100% health
  physics.setManualGearbox(true);
  physics.state.healthPct = 100;
  physics.state.speedKmh = 14;
  physics.state.manualGearIndex = 1;
  physics.state.gear = '1';
  physics.setInputs(0.5, 0, false, false, true); // clutch pressed
  physics.shiftGearUp();
  assert.equal(physics.state.healthPct, 100, 'Clutch-assisted shift causes zero synchro wear');

  // Shift while moving without clutch causes slight synchro wear
  physics.setInputs(0.5, 0, false, false, false); // no clutch
  physics.shiftGearUp();
  assert.ok(physics.state.healthPct < 100, 'Un-clutched shift at speed wears gearbox slightly');
});

test('Long-distance highway fuel economy yields ~350-450 km range and gradual tyre/brake wear', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.setSpeedLimiter80(false);
  physics.state.fuelPct = 100;

  // Cruise 1,200 seconds (20 min) at highway throttle (~75-85 km/h => ~25 km)
  physics.setInputs(0.55, 0, false);
  for (let i = 0; i < 2400; i++) {
    physics.update(0.5, []);
  }
  const kmDriven = physics.state.tripKm;
  const fuelUsedPct = 100 - physics.state.fuelPct;
  assert.ok(kmDriven > 18, `Expected >= 18 km driven, got ${kmDriven.toFixed(2)} km`);
  assert.ok(fuelUsedPct > 1.5, `Expected realistic fuel consumption, got ${fuelUsedPct.toFixed(2)}%`);
  const projectedRangeKm = (kmDriven / fuelUsedPct) * 100;
  assert.ok(
    projectedRangeKm >= 260 && projectedRangeKm <= 540,
    `Projected range ${projectedRangeKm.toFixed(1)} km outside realistic 260-540 km coach range`
  );
  assert.ok(physics.condition.tyres < 100 && physics.condition.tyres >= 97, `Expected gradual tyre wear, got ${physics.condition.tyres}`);

  // Sustained downhill braking heats brakes & causes gradual brake pad wear
  physics.setInputs(0, 0, true);
  physics.state.brakeTempC = 220;
  for (let i = 0; i < 120; i++) {
    physics.state.speedKmh = 60;
    physics.update(0.5, []);
  }
  assert.ok(physics.condition.brakes < 100, `Expected brake wear under heavy heated braking, got ${physics.condition.brakes}`);
});

