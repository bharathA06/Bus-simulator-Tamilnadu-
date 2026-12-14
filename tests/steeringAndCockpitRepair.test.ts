import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

const { storage } = installDomShim();

import { BUS_LIVERIES, CAMERA_MODES, ROUTES } from '../src/game/constants';
import { BusPhysics } from '../src/game/busPhysics';
import { CanvasEngine } from '../src/game/canvasEngine';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  loadPlayerProgress,
  savePlayerProgress,
} from '../src/game/gameStore';
import { createCoimbatoreBus } from '../src/game/proceduralModels';

test('Realistic 3D Ashok Leyland steering wheel geometry & turn synchronization', () => {
  const built = createCoimbatoreBus(BUS_LIVERIES[0]);
  const rimMesh = built.busGroup.getObjectByName('steeringWheelRim') as
    | { parent?: { rotation: { x: number; z: number }; position: { x: number; y: number; z: number } } }
    | undefined;

  assert.ok(rimMesh, '3D cockpit must expose named steeringWheelRim mesh');
  const steeringGroup = rimMesh.parent!;
  assert.ok(steeringGroup, 'steeringWheelRim must belong to steeringGroup');

  // Verify realistic bus steering wheel scale (>= 54cm diameter -> bounding radius >= 0.28m)
  const rimGeom = (rimMesh as unknown as { geometry?: { parameters?: { radius?: number; tube?: number } } }).geometry;
  assert.ok(
    (rimGeom?.parameters?.radius ?? 0) >= 0.28,
    `Expected heavy bus steering wheel radius >= 0.28m, got ${rimGeom?.parameters?.radius}`
  );
  assert.ok(
    (rimGeom?.parameters?.tube ?? 0) >= 0.03,
    `Expected thick rubber rim tube >= 0.03m, got ${rimGeom?.parameters?.tube}`
  );

  // Verify steer synchronization across left (+), right (-), and center (0)
  built.updateWheelTurn(0.5, 0, 0, 0);
  const leftRotZ = steeringGroup.rotation.z;
  built.updateWheelTurn(-0.5, 0, 0, 0);
  const rightRotZ = steeringGroup.rotation.z;
  built.updateWheelTurn(0, 0, 0, 0);
  const centerRotZ = steeringGroup.rotation.z;

  assert.ok(leftRotZ < -1.2, `Left steer (+0.5 rad) rotates wheel counter-clockwise in cab view, got ${leftRotZ}`);
  assert.ok(rightRotZ > 1.2, `Right steer (-0.5 rad) rotates wheel clockwise in cab view, got ${rightRotZ}`);
  assert.equal(centerRotZ, 0, 'Centered steer angle returns wheel rotation Z to 0');
});

test('Cockpit binnacle clearance, camera near plane, and FOV/wheel settings persist & clamp safely', () => {
  storage.clear();

  savePlayerProgress({
    ...DEFAULT_PROGRESS,
    settings: {
      ...DEFAULT_SETTINGS,
      steeringWheelSize: 1.22,
      steeringWheelOffsetX: 18,
      steeringWheelOffsetY: 24,
      cockpitCamHeight: 0.08,
      cockpitCamDistance: -0.06,
      cockpitFov: 78,
    },
  });

  const loaded = loadPlayerProgress();
  assert.equal(loaded.settings.steeringWheelSize, 1.22);
  assert.equal(loaded.settings.steeringWheelOffsetX, 18);
  assert.equal(loaded.settings.steeringWheelOffsetY, 24);
  assert.equal(loaded.settings.cockpitCamHeight, 0.08);
  assert.equal(loaded.settings.cockpitCamDistance, -0.06);
  assert.equal(loaded.settings.cockpitFov, 78);

  // Out-of-bounds values must clamp safely instead of breaking HUD or camera
  storage.setItem(
    'tn_bus_sim_progress_v2',
    JSON.stringify({
      ...DEFAULT_PROGRESS,
      settings: {
        ...DEFAULT_SETTINGS,
        steeringWheelSize: 9.9,
        steeringWheelOffsetX: -200,
        steeringWheelOffsetY: 300,
        cockpitCamHeight: 1.5,
        cockpitCamDistance: -1.5,
        cockpitFov: 160,
      },
    })
  );
  const clamped = loadPlayerProgress();
  assert.equal(clamped.settings.steeringWheelSize, 1.35);
  assert.equal(clamped.settings.steeringWheelOffsetX, -24);
  assert.equal(clamped.settings.steeringWheelOffsetY, 64);
  assert.equal(clamped.settings.cockpitCamHeight, 0.16);
  assert.equal(clamped.settings.cockpitCamDistance, -0.14);
  assert.equal(clamped.settings.cockpitFov, 90);
  storage.clear();

  assert.equal(CAMERA_MODES.length, 8, 'All 8 camera views must remain intact');
});

test('All cockpit instruments & warning indicators synchronize accurately with vehicle physics', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);

  // Engine OFF baseline: RPM=0, Oil=0, Ignition OFF, 24V Battery resting
  assert.equal(physics.state.engineRunning, false);
  assert.equal(physics.state.rpm, 0);
  assert.equal(physics.state.oilPressureBar, 0);
  assert.ok(physics.state.batteryVolts >= 24.0 && physics.state.batteryVolts <= 24.8);

  // Turn ignition ON, verify parking brake starts disengaged, accelerate and steer
  physics.toggleIgnition();
  assert.equal(physics.state.parkingBrake, false, 'Parking brake starts disengaged after reset');
  physics.toggleLeftIndicator();
  physics.setElectricalAccessories({ highBeam: true, headlightsOn: true });
  physics.setInputs(1.0, 0.8, false);
  for (let i = 0; i < 60; i++) {
    physics.update(0.05);
  }

  assert.ok(physics.state.speedKmh > 10, `Speedometer input increases on throttle: ${physics.state.speedKmh}`);
  assert.ok(physics.state.rpm > 900, `RPM tachometer climbs under throttle: ${physics.state.rpm}`);
  assert.ok(physics.state.oilPressureBar >= 2.0, `Oil pressure rises on running engine: ${physics.state.oilPressureBar}`);
  assert.ok(physics.state.airPressurePrimary >= 68 && physics.state.airPressureSecondary >= 68);
  assert.ok(physics.state.steerAngle > 0.18, `Front steerAngle updates live for steering wheel sync: ${physics.state.steerAngle}`);
  assert.equal(physics.state.leftIndicator, true);
  assert.equal(physics.state.parkingBrake, false);
});

test('CanvasEngine merges keyboard + mobile steer/throttle and emits synced cockpit telemetry', () => {
  const container = document.createElement('div') as unknown as HTMLDivElement;
  let emitted: Record<string, unknown> | undefined;
  const engine = new CanvasEngine(
    container,
    ROUTES[0].id,
    BUS_LIVERIES[0].id,
    (t) => {
      emitted = t as unknown as Record<string, unknown>;
    },
    () => {}
  );

  try {
    engine.setPaused(false);
    engine.setRoute(ROUTES[0]);
    engine.applySettings({
      ...DEFAULT_SETTINGS,
      cockpitFov: 74,
      cockpitCamHeight: 0.05,
      cockpitCamDistance: -0.05,
    });
    engine.toggleIgnition();

    // Hold touch steering while simultaneously pressing keyboard gas (neither input cancels the other)
    engine.setMobileInput(0, 0.75, false, false, false, false);
    const engineAny = engine as unknown as {
      keysHeld: Record<string, boolean>;
      update: (dt: number) => void;
    };
    engineAny.keysHeld.ArrowUp = true;

    for (let i = 0; i < 20; i++) {
      engineAny.update(0.05);
    }

    assert.ok(emitted, 'Engine must emit live telemetry snapshots');
    assert.ok((emitted!.speedKmh as number) > 1, 'Keyboard throttle works even while touch steering is held');
    assert.ok((emitted!.steerAngle as number) > 0.2, 'Touch steering remains active alongside keyboard gas');
    assert.equal(typeof emitted!.steerAngle, 'number');
    assert.equal(typeof emitted!.batteryVolts, 'number');
    assert.equal(typeof emitted!.oilPressureBar, 'number');
    assert.equal(typeof emitted!.airPressurePrimary, 'number');
    assert.equal(typeof emitted!.airPressureSecondary, 'number');
  } finally {
    engine.dispose();
  }
});

test('GameHUD implements large responsive touchscreen wheel with progressive return-to-center', () => {
  const hudSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/GameHUD.tsx'), 'utf8');
  assert.ok(hudSrc.includes('startWheelReturnToCenter'), 'Touchscreen wheel must smoothly return to center on release');
  assert.ok(hudSrc.includes('updateArrowSteer'), 'Arrow steering must track multi-touch left/right hold state cleanly');
  assert.ok(hudSrc.includes('steeringWheelSize'), 'GameHUD must accept adjustable steeringWheelSize prop');
  assert.ok(hudSrc.includes('visualWheelPx') && hudSrc.includes('vp.maxWheelPx'), 'Touchscreen wheel scales smoothly with viewport bounds');
  assert.ok(hudSrc.includes('hitTargetPx') && hudSrc.includes('vp.maxWheelHitPx'), 'Touchscreen wheel touch target scales responsively without clipping');
});
