import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import { BusPhysics } from '../src/game/busPhysics';
import { busAudio } from '../src/audio/busAudio';
import { BUS_LIVERIES, ROUTES } from '../src/game/constants';
import { getCockpitVariantProfile } from '../src/game/textures';
import { CanvasEngine } from '../src/game/canvasEngine';

test('Every BUS_LIVERY resolves to an authentic bus-class cockpit variant', () => {
  const seenIds = new Set<string>();
  for (const liv of BUS_LIVERIES) {
    const profile = getCockpitVariantProfile(liv);
    seenIds.add(profile.id);
    assert.ok(profile.label.length > 0, `Cockpit profile label present for ${liv.id}`);
    assert.ok(profile.cowlColorHex >= 0);
  }
  assert.ok(seenIds.size >= 4, `Expected multiple distinct cockpit variants across liveries, got ${seenIds.size}`);
  assert.equal(getCockpitVariantProfile('private_luxury_volvo').id, 'luxury_volvo');
  assert.equal(getCockpitVariantProfile('setc_ultra_deluxe').id, 'setc_highway');
  assert.equal(getCockpitVariantProfile('private_ac_sleeper').id, 'sleeper_coach');
  assert.equal(getCockpitVariantProfile('tnstc_express').id, 'express_deluxe');
  assert.equal(getCockpitVariantProfile('tnstc_ordinary').id, 'tnstc_classic');
});

test('Cockpit instruments: odometer/trip meter, battery alternator voltage, oil pressure, ABS & check-engine alerts', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);

  const initOdo = physics.state.odometerKm;
  assert.equal(physics.state.tripKm, 0);
  assert.equal(physics.state.oilPressureBar, 0, 'Oil pressure must be 0 bar when engine is OFF');
  assert.ok(physics.state.batteryVolts >= 24.0 && physics.state.batteryVolts <= 24.8, '24V resting battery');

  // Start engine and accelerate
  physics.toggleIgnition();
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 60; i++) physics.update(0.05);

  assert.ok(physics.state.oilPressureBar >= 2.0, `Oil pressure rises on running engine: ${physics.state.oilPressureBar}`);
  assert.ok(physics.state.batteryVolts >= 26.5, `Alternator charges 24V system to ~27.8V: ${physics.state.batteryVolts}`);
  assert.ok(physics.state.tripKm > 0.01, `Trip meter increments while driving: ${physics.state.tripKm}`);
  assert.ok(physics.state.odometerKm > initOdo, 'Odometer increments while driving');

  physics.resetTripMeter();
  assert.equal(physics.state.tripKm, 0);

  // ABS engagement during hard braking on wet monsoon surface at highway speed
  physics.setWeatherBlend('rain', 1.0, 0.3, 1.0);
  physics.setInputs(0, 0, 1);
  physics.update(0.05);
  assert.equal(physics.state.absActive, true, 'ABS modulates hard wet braking at speed');

  // Check Engine illuminates on damaged engine/radiator
  physics.condition.engine = 42;
  physics.update(0.05);
  assert.equal(physics.state.checkEngine, true, 'Check Engine tell-tale must light when engine < 52%');
});

test('Multi-speed wiper stalk (OFF / INT / LO / HI) and driver seatbelt buckle state', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);

  assert.equal(physics.state.wiperSpeed, 0);
  assert.equal(physics.state.manualWipers, false);
  assert.equal(physics.cycleWiperSpeed(), 1);
  assert.equal(physics.state.manualWipers, true);
  assert.equal(physics.cycleWiperSpeed(), 2);
  assert.equal(physics.cycleWiperSpeed(), 3);
  physics.updateWipersAndVisibility(0.12, true);
  assert.ok(physics.state.wiperSweepPhase > 0, 'Fast wiper sweeps cleanly');
  assert.equal(physics.cycleWiperSpeed(), 0);
  assert.equal(physics.state.manualWipers, false);

  assert.equal(physics.state.seatbeltOn, false);
  assert.equal(physics.toggleSeatbelt(), true);
  assert.equal(physics.state.seatbeltOn, true);
  assert.equal(physics.toggleSeatbelt(), false);
});

test('BusAudioEngine cockpit switch clicks & chimes respect mute and standby state', () => {
  busAudio.setStandbyPaused(true);
  busAudio.setMuted(false);
  assert.doesNotThrow(() => busAudio.playSwitchClick(true));
  assert.doesNotThrow(() => busAudio.playDashChime(true));

  busAudio.setStandbyPaused(false);
  busAudio.setMuted(false);
  assert.doesNotThrow(() => busAudio.playSwitchClick(false));
  assert.doesNotThrow(() => busAudio.playDashChime(false));
});

test('CanvasEngine exposes cockpit actions and emits complete cockpit telemetry', () => {
  const container = document.createElement('div') as unknown as HTMLDivElement;
  const volvoLivery = BUS_LIVERIES.find((l) => l.id === 'private_luxury_volvo') ?? BUS_LIVERIES[0];
  let emitted: Record<string, unknown> | undefined;
  const engine = new CanvasEngine(
    container,
    ROUTES[0].id,
    volvoLivery.id,
    (t) => {
      emitted = t as unknown as Record<string, unknown>;
    },
    () => {}
  );

  try {
    engine.setPaused(false);
    engine.setRoute(ROUTES[0]);
    engine.toggleIgnition();
    engine.cycleWiperSpeed();
    engine.toggleSeatbelt();
    engine.toggleCabinLight();
    engine.cycleDashBrightness();
    engine.adjustMirrorAngle(0.08, -0.04);

    const internal = engine as unknown as { update: (dt: number) => void };
    for (let i = 0; i < 6; i++) internal.update(0.05);

    if (!emitted) {
      assert.fail('Telemetry snapshot must emit');
    }
    assert.equal(emitted.wiperSpeed, 1);
    assert.equal(emitted.seatbeltOn, true);
    assert.equal(emitted.cabinLightOn, true);
    assert.equal(typeof emitted.odometerKm, 'number');
    assert.equal(typeof emitted.batteryVolts, 'number');
    assert.equal(typeof emitted.oilPressureBar, 'number');
    assert.equal(emitted.cockpitVariantLabel, 'Volvo / BharatBenz TFT Glass Cockpit');
  } finally {
    engine.dispose();
  }
});
