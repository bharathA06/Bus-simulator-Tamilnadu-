import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

const { storage } = installDomShim();

import { CAMERA_MODES, BUS_LIVERIES } from '../src/game/constants';
import { BusPhysics } from '../src/game/busPhysics';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  loadPlayerProgress,
  savePlayerProgress,
} from '../src/game/gameStore';
import { DASH_DIAL_LAYOUT } from '../src/game/textures';
import { createCoimbatoreBus } from '../src/game/proceduralModels';

test('8 camera views and dual Cockpit HUD / Orientation preferences validate and persist safely', () => {
  assert.equal(CAMERA_MODES.length, 8, 'Expected all 8 camera views (0..7)');
  assert.equal(CAMERA_MODES[7].id, 7);
  assert.equal(DEFAULT_SETTINGS.orientationPreference, 'auto');

  storage.clear();
  const sample = {
    ...DEFAULT_PROGRESS,
    settings: {
      ...DEFAULT_SETTINGS,
      defaultCamera: 7 as const,
      cockpitHudMode: 'driving_assistance' as const,
      orientationPreference: 'portrait' as const,
    },
  };
  savePlayerProgress(sample);

  const loaded = loadPlayerProgress();
  assert.equal(loaded.settings.defaultCamera, 7);
  assert.equal(loaded.settings.cockpitHudMode, 'driving_assistance');
  assert.equal(loaded.settings.orientationPreference, 'portrait');

  // Invalid values sanitize gracefully
  storage.setItem(
    'tn_bus_sim_progress_v2',
    JSON.stringify({
      ...DEFAULT_PROGRESS,
      settings: {
        ...DEFAULT_SETTINGS,
        defaultCamera: 42,
        cockpitHudMode: 'bogus_hud',
        orientationPreference: 'upside_down',
      },
    })
  );
  const sanitized = loadPlayerProgress();
  assert.equal(sanitized.settings.defaultCamera, 7);
  assert.equal(sanitized.settings.cockpitHudMode, 'full_cockpit');
  assert.equal(sanitized.settings.orientationPreference, 'auto');
  storage.clear();
});

test('Dual air pressure reservoirs drain below 48 PSI, trigger spring park brake, and recharge when running', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);

  // Start with engine OFF and pump service brakes repeatedly -> air must drain below old 82 PSI floor toward <48 PSI
  physics.state.airPressurePrimary = 58;
  physics.state.airPressureSecondary = 58;
  physics.state.airPressure = 58;
  physics.state.speedKmh = 12;
  for (let i = 0; i < 60; i++) {
    physics.setInputs(0, 0, i % 2 === 0);
    physics.update(0.05);
  }
  assert.ok(
    physics.state.airPressure < 48,
    `Expected air pressure to drop below 48 PSI with engine OFF, got ${physics.state.airPressure}`
  );
  assert.equal(physics.state.lowAirPressure, true, 'Low air warning must activate below 68 PSI');
  assert.equal(physics.state.parkingBrake, true, 'Spring park brake must auto-engage below 48 PSI at low speed');

  // Start engine & release park brake -> compressor charges both reservoirs back up
  physics.toggleIgnition();
  physics.state.parkingBrake = false;
  physics.setInputs(0.4, 0, false);
  for (let i = 0; i < 200; i++) {
    physics.update(0.05);
  }
  assert.ok(
    physics.state.airPressurePrimary > 75 && physics.state.airPressureSecondary > 75,
    `Expected both air tanks to recharge above 75 PSI, got P=${physics.state.airPressurePrimary} S=${physics.state.airPressureSecondary}`
  );
});

test('24V electrical system drains under accessory load with engine OFF and charges to ~28V when running', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);

  const initialVolts = physics.state.batteryVolts;
  physics.setElectricalAccessories({
    parkingLightsOn: true,
    headlightsOn: true,
    highBeam: true,
    cabinLightOn: true,
  });
  physics.toggleWipers();
  physics.toggleHazardLights();
  for (let i = 0; i < 240; i++) {
    physics.update(0.25);
  }
  assert.ok(
    physics.state.batteryVolts < initialVolts - 0.5,
    `Expected accessory load with engine OFF to drain battery below ${initialVolts}V, got ${physics.state.batteryVolts}V`
  );

  // Start engine -> alternator charges battery upward toward 27.9-28.4V
  physics.toggleIgnition();
  for (let i = 0; i < 240; i++) {
    physics.update(0.25);
  }
  assert.ok(
    physics.state.batteryVolts > 27.5,
    `Expected running alternator to charge battery >27.5V, got ${physics.state.batteryVolts}V`
  );
});

test('Gearbox speed interlock blocks unsafe forward/reverse shifts above 3.5 km/h', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.setManualGearbox(true);

  // Moving forward > 3.5 km/h must reject shift into Reverse
  physics.state.manualGearIndex = 2;
  physics.state.gear = '2';
  physics.state.speedKmh = 18;
  assert.equal(physics.toggleReverse(), false, 'Reverse must be blocked when moving forward > 3.5 km/h');
  assert.notEqual(physics.state.gear, 'R');

  // Reversing < -3.5 km/h must reject shift into forward gear 1
  physics.state.speedKmh = 0;
  assert.equal(physics.toggleReverse(), true);
  assert.equal(physics.state.gear, 'R');
  physics.state.speedKmh = -12;
  physics.shiftGearUp(); // -1 (R) -> 0 (N) is fine
  assert.equal(physics.state.gear, 'N');
  physics.shiftGearUp(); // 0 (N) -> 1 while moving -12 km/h backward should be blocked
  assert.equal(physics.state.gear, 'N', 'Forward gear 1 must be blocked while reversing faster than 3.5 km/h');
});

test('Localized side collisions map left and right wing mirror damage accurately', () => {
  const physics = new BusPhysics();
  physics.reset(0, 0, 0); // heading 0 -> forward +Z, right = -X, kerb/left = +X
  physics.state.speedKmh = 35;

  // Hit on bus kerb/left side (+X)
  physics.handleLocalizedCollision({
    targetType: 'traffic',
    targetMassKg: 4500,
    hitWorldX: 1.5,
    hitWorldZ: 0.2,
  });
  assert.equal(physics.condition.zones.leftMirrorDamaged, true, 'Left-side impact should damage left mirror');

  // Advance past collision cooldown & restore speed before testing driver/right side (-X)
  for (let i = 0; i < 12; i++) physics.update(0.05);
  physics.state.speedKmh = 35;

  physics.handleLocalizedCollision({
    targetType: 'traffic',
    targetMassKg: 4500,
    hitWorldX: physics.state.x - 1.5,
    hitWorldZ: physics.state.z + 0.2,
  });
  assert.equal(physics.condition.zones.rightMirrorDamaged, true, 'Right-side impact should damage right mirror');
});

test('Ashok Leyland 3D cockpit exposes 7 analog needles, dual air dial layout, and proper RHD mirror mapping', () => {
  assert.equal(DASH_DIAL_LAYOUT.canvasW, 1024);
  assert.equal(DASH_DIAL_LAYOUT.canvasH, 384);
  assert.ok(DASH_DIAL_LAYOUT.airPrimary && DASH_DIAL_LAYOUT.airSecondary);

  const built = createCoimbatoreBus(BUS_LIVERIES[0]);
  assert.equal(typeof built.updateDashNeedles, 'function', 'createCoimbatoreBus must export updateDashNeedles');
  assert.ok(built.mirrors.busRightHead.position.x < 0, 'RHD driver-side mirror must sit on -X side');
  assert.ok(built.mirrors.busLeftHead.position.x > 0, 'RHD kerb-side mirror must sit on +X side');

  // Call updateDashNeedles smoothly with realistic metrics
  built.updateDashNeedles?.(0.05, {
    speedKmh: 62,
    rpm: 1650,
    engineRunning: true,
    fuelPct: 74,
    airPressurePsi: 108,
    airPressurePrimaryPsi: 112,
    airPressureSecondaryPsi: 108,
    engineTempC: 86,
    batteryVolts: 28.2,
    dashBrightness: 0.9,
  });

  // Verify no stray Kovai Mass City strings anywhere in src/
  const rootDir = path.resolve(process.cwd());
  const scanDir = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scanDir(full);
      else if (/\.(ts|tsx|html|css)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        assert.equal(
          /kovai\s*mass\s*city/i.test(text),
          false,
          `${full} must not contain Kovai Mass City branding`
        );
      }
    }
  };
  scanDir(path.join(rootDir, 'src'));
});
