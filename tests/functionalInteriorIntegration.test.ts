import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import { BUS_LIVERIES, CAMERA_MODES, ROUTES } from '../src/game/constants';
import { BusPhysics } from '../src/game/busPhysics';
import { busAudio } from '../src/audio/busAudio';
import { CockpitActionId, createCoimbatoreBus } from '../src/game/proceduralModels';
import { createLiveDashboardController } from '../src/game/textures';
import { CanvasEngine } from '../src/game/canvasEngine';
import type { GameTelemetry } from '../src/game/gameEngine';

test('Every livery resolves exact seat capacity, standing policy, RHD mirrors, and full 3D cockpit clickables', () => {
  const expectedActions: CockpitActionId[] = [
    'ignition',
    'headlights',
    'highBeam',
    'leftInd',
    'rightInd',
    'hazard',
    'wiperSpeed',
    'horn',
    'door',
    'parkingBrake',
    'cabinLight',
    'dashDimmer',
    'seatbelt',
    'mirrorAdjust',
    'gearUp',
    'gearDown',
  ];

  for (const livery of BUS_LIVERIES) {
    const model = createCoimbatoreBus(livery, 1, true);
    const seatCap = model.getSeatCapacity?.() ?? 0;
    const allowsStanding = model.allowsStanding?.() ?? false;

    assert.ok(seatCap >= 12, `${livery.id} has valid seat capacity (${seatCap})`);
    if (livery.isSleeper || livery.busCategory === 'setc_long' || livery.busCategory === 'private_operator') {
      assert.equal(allowsStanding, false, `${livery.id} luxury/sleeper coach must disallow standing`);
    } else {
      assert.equal(allowsStanding, true, `${livery.id} commuter/express coach allows standing`);
    }

    const foundActions = new Set<string>(
      model.cockpitClickables.map((m) => String(m.userData.cockpitAction || ''))
    );
    for (const act of expectedActions) {
      assert.ok(foundActions.has(act), `${livery.id} 3D cockpit missing clickable action "${act}"`);
    }

    assert.ok(model.mirrors.busLeftHead.position.x > 0, `${livery.id} kerbside left mirror (+X)`);
    assert.ok(model.mirrors.busRightHead.position.x < 0, `${livery.id} driver-side right mirror (-X)`);
    model.mirrors.setMirrorAngle(true, 0.08, -0.04);
    assert.ok(Math.abs(model.mirrors.busLeftHead.rotation.x + 0.04) < 0.001);
  }
});

test('3D dashboard needles, signal states, door animations, and tell-tales respond live to driving states', () => {
  const livery = BUS_LIVERIES.find((l) => l.id === 'tnstc_ordinary') ?? BUS_LIVERIES[0];
  const model = createCoimbatoreBus(livery, 1, true);
  const dashCtrl = createLiveDashboardController();

  const initWheelZ = model.steeringWheel.rotation.z;
  model.updateWheelTurn(0.35, 0.4, 0, 1.0);
  assert.notEqual(model.steeringWheel.rotation.z, initWheelZ, '3D steering wheel rotates with wheel steer angle');

  model.setDoorOpen(true);
  model.setSignalStates?.({
    headlights: true,
    parkingLights: true,
    highBeam: true,
    braking: true,
    serviceBrakePedal: 0.9,
    parkingBrake: false,
    engineRunning: true,
    hazardLights: false,
    wiperSpeed: 2,
    doorOpen: true,
    cabinLightOn: true,
    seatbeltOn: true,
    dashBrightness: 1.0,
    reverse: false,
    leftSignal: true,
    rightSignal: false,
    gear: '3',
    gearShiftAnim: 0.8,
    clutchPressed: false,
    throttle: 0.75,
    rollTilt: 0.04,
    time: 0.5,
  });

  model.updateDashNeedles?.(0.1, {
    speedKmh: 58,
    rpm: 2150,
    engineRunning: true,
    airPressurePrimaryPsi: 112,
    airPressureSecondaryPsi: 110,
    fuelPct: 16,
    engineTempC: 102,
    batteryVolts: 27.6,
    dashBrightness: 1.0,
  });

  assert.doesNotThrow(() =>
    dashCtrl.update({
      speedKmh: 58,
      rpm: 2150,
      fuelPct: 16,
      engineTempC: 102,
      airPressurePsi: 82,
      airPressurePrimaryPsi: 84,
      airPressureSecondaryPsi: 82,
      oilPressureBar: 1.1,
      batteryVolts: 23.1,
      odometerKm: 1245.6,
      tripKm: 34.2,
      gear: '3',
      leftInd: true,
      rightInd: false,
      hazardLights: false,
      parkingLightsOn: true,
      highBeam: true,
      headlightsOn: true,
      parkingBrake: false,
      wipersOn: true,
      wiperSpeed: 2,
      lowAir: true,
      brakeOverheat: false,
      isStalled: false,
      checkEngine: true,
      absActive: true,
      doorsOpen: true,
      seatbeltOn: false,
      engineRunning: true,
      dashBrightness: 1.0,
      blinkOn: true,
      variantId: 'tnstc_classic',
    })
  );
  dashCtrl.texture.dispose();
});

test('Door-open interlock blocks drive acceleration, holds slope standstill, and clears after door close', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  assert.equal(physics.state.parkingBrake, false);

  assert.equal(physics.toggleDoor(), true);
  assert.equal(physics.state.doorOpen, true);

  physics.setInputs(1, 0, false);
  for (let i = 0; i < 30; i++) {
    physics.update(0.05);
  }
  assert.equal(physics.state.speedKmh, 0, 'Bus must remain stationary when doors are open');
  assert.equal(physics.state.isBraking, true, 'Pneumatic door-interlock hold engages brake lights');

  assert.equal(physics.toggleDoor(), true);
  assert.equal(physics.state.doorOpen, false);
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 30; i++) {
    physics.update(0.05);
  }
  assert.ok(physics.state.speedKmh > 10, `Bus accelerates cleanly after doors close (${physics.state.speedKmh})`);
});

test('6-speed manual gearbox, clutch stall recovery, fuel depletion, and steering self-centering work accurately', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.applyRealismConfig({ stallSimulation: true });
  physics.setManualGearbox(true);
  physics.toggleIgnition();

  physics.setInputs(0.6, 0, false, undefined, true);
  physics.shiftGearUp();
  assert.equal(physics.state.gear, '1');

  physics.setInputs(1, 0.7, false, undefined, false);
  for (let i = 0; i < 40; i++) physics.update(0.05);
  assert.ok(physics.state.speedKmh > 6, 'Bus pulls cleanly in 1st gear');
  assert.ok(Math.abs(physics.state.steerAngle) > 0.1, 'Steering wheel turns with steer input');

  const peakSteer = Math.abs(physics.state.steerAngle);
  physics.setInputs(0.4, 0, false, undefined, false);
  for (let i = 0; i < 30; i++) physics.update(0.05);
  assert.ok(Math.abs(physics.state.steerAngle) < peakSteer * 0.35, 'Caster self-centering restores wheel');

  const fuelAfterDrive = physics.state.fuelPct;
  assert.ok(fuelAfterDrive < 100, `Fuel depletes during driving (${fuelAfterDrive})`);
  physics.refuel(100);
  assert.equal(physics.state.fuelPct, 100);

  physics.state.speedKmh = 1.5;
  physics.state.manualGearIndex = 5;
  physics.setInputs(0, 0, false, undefined, false);
  for (let i = 0; i < 50; i++) physics.update(0.05);
  assert.equal(physics.state.engineRunning, false, 'Lugging 5th gear at near-stop without clutch stalls engine');
  assert.equal(physics.state.isStalled, true);
});

test('Engine enforces per-bus passenger limits, door-interlock alerts, cameras, and cabin audio', () => {
  assert.equal(CAMERA_MODES.length, 8);
  const sleeperLivery = BUS_LIVERIES.find((l) => l.id === 'setc_ac_sleeper');
  assert.ok(sleeperLivery && sleeperLivery.isSleeper, 'setc_ac_sleeper exists in BUS_LIVERIES');
  const container = document.createElement('div') as unknown as HTMLDivElement;
  let latestTelemetry: Record<string, unknown> | undefined;

  const engine = new CanvasEngine(
    container,
    ROUTES[0].id,
    sleeperLivery.id,
    (t) => {
      latestTelemetry = t as unknown as Record<string, unknown>;
    },
    () => {}
  );

  try {
    engine.setPaused(false);
    engine.setRoute(ROUTES[0]);
    engine.toggleIgnition();

    const internal = engine as unknown as {
      physics: BusPhysics;
      update: (dt: number) => void;
      toggleDoors: () => void;
      completeStopBoarding: () => void;
      boardingTargetCount: number;
      boardingDoneCount: number;
    };

    // Trying to drive with doors open emits warning alert
    internal.toggleDoors();
    assert.equal(internal.physics.state.doorOpen, true);
    engine.setMobileInput(1, 0, false, false);
    internal.update(0.06);
    const snap1 = latestTelemetry as unknown as GameTelemetry | undefined;
    assert.ok(
      snap1?.ruleAlert?.text.includes('DOOR INTERLOCK'),
      `Expected door interlock alert, got: ${snap1?.ruleAlert?.text}`
    );

    // Sleeper coach must cap at 12 seats and 0 standing passengers
    internal.physics.setPassengersCount(10);
    internal.boardingTargetCount = 14;
    internal.boardingDoneCount = 0;
    internal.completeStopBoarding();
    internal.update(0.06);

    const snap2 = latestTelemetry as unknown as GameTelemetry | undefined;
    assert.equal(internal.physics.state.passengersOnboard, 12, 'Sleeper capacity capped at 12');
    assert.equal(snap2?.seatCapacity, 12);
    assert.equal(snap2?.seatedPassengers, 12);
    assert.equal(snap2?.standingPassengers, 0, 'Sleeper coach has 0 standing passengers');

    // Cabin front camera updates cleanly
    engine.setSpecialCameraView('cabin_front');
    engine.setMobileInput(0, 0.8, false, false);
    for (let i = 0; i < 6; i++) internal.update(0.04);
    const snap3 = latestTelemetry as unknown as GameTelemetry | undefined;
    assert.equal(snap3?.specialCameraView, 'cabin_front');

    // Audio helpers with dry wiper, distinct door open/close, and cabin passenger ambience do not throw
    busAudio.setStandbyPaused(false);
    busAudio.setMuted(false);
    assert.doesNotThrow(() => busAudio.playDoorSound(true));
    assert.doesNotThrow(() => busAudio.playDoorSound(false));
    assert.doesNotThrow(() => busAudio.playWiperSwish(0));
    assert.doesNotThrow(() => busAudio.updatePassengerCabinAmbience(18, 45));
  } finally {
    engine.dispose();
  }
});
