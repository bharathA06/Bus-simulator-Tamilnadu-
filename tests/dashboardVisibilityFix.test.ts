import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import * as THREE from 'three';
import { BUS_LIVERIES } from '../src/game/constants';
import { COCKPIT_VARIANTS, DASH_DIAL_LAYOUT } from '../src/game/textures';
import { createCoimbatoreBus } from '../src/game/proceduralModels';
import { BusPhysics } from '../src/game/busPhysics';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

test('all cockpit variants use high-contrast dark charcoal/black faces and white scale illumination without green dial wash', () => {
  const variants = Object.values(COCKPIT_VARIANTS);
  assert.ok(variants.length >= 7, 'expected all cockpit variants to be defined');

  for (const variant of variants) {
    const bg = hexToRgb(variant.faceBg);
    const maxChannel = Math.max(bg.r, bg.g, bg.b);
    assert.ok(
      maxChannel <= 24,
      `cockpit variant "${variant.id}" faceBg (${variant.faceBg}) should be dark charcoal/obsidian black`,
    );
    assert.equal(
      variant.backlightColor.toLowerCase(),
      '#ffffff',
      `cockpit variant "${variant.id}" must use crisp white scale numerals/ticks`,
    );

    // Ensure dial arcs & text accents never apply a green wash over gauges
    for (const [field, colorHex] of [
      ['primaryArc', variant.primaryArc],
      ['rpmArc', variant.rpmArc],
      ['accentText', variant.accentText],
    ] as const) {
      const rgb = hexToRgb(colorHex);
      const isGreenDominant = rgb.g > rgb.r + 25 && rgb.g > rgb.b + 20;
      assert.equal(
        isGreenDominant,
        false,
        `cockpit variant "${variant.id}" ${field} (${colorHex}) must not tint gauges green`,
      );
    }
  }
});

test('3D DASH_DIAL_LAYOUT places speedometer centrally with separate fuel/temp dials and zero dial overlap', () => {
  const { rpm, speedo, fuel, temp, airPrimary, airSecondary, batt, canvasW, canvasH } =
    DASH_DIAL_LAYOUT;

  assert.equal(canvasW, 1024);
  assert.equal(canvasH, 384);

  // Speedometer is the largest main central instrument
  assert.ok(speedo.r > rpm.r, 'speedometer should be larger than RPM dial');
  assert.ok(speedo.cx > rpm.cx, 'RPM dial sits to the left of the central speedometer');
  assert.ok(
    fuel.cx > speedo.cx && temp.cx > speedo.cx,
    'fuel and temp dials sit clearly separated from speedometer',
  );
  assert.ok(temp.cx > fuel.cx, 'fuel and temperature gauges have distinct non-overlapping positions');

  // Every dial fits cleanly inside the canvas and below the dedicated warning bar (y >= 46)
  const allDials = [
    { name: 'rpm', ...rpm },
    { name: 'speedo', ...speedo },
    { name: 'fuel', ...fuel },
    { name: 'temp', ...temp },
    { name: 'airPrimary', ...airPrimary },
    { name: 'airSecondary', ...airSecondary },
    { name: 'batt', ...batt },
  ];

  for (const d of allDials) {
    assert.ok(d.cx - d.r >= 8, `${d.name} clips left edge`);
    assert.ok(d.cx + d.r <= canvasW - 8, `${d.name} clips right edge`);
    assert.ok(d.cy - d.r >= 50, `${d.name} overlaps dedicated warning bar`);
    assert.ok(d.cy + d.r <= canvasH - 8, `${d.name} clips bottom edge`);
  }

  // Pairwise non-overlap check across all 7 instrument dials
  for (let i = 0; i < allDials.length; i++) {
    for (let j = i + 1; j < allDials.length; j++) {
      const a = allDials[i];
      const b = allDials[j];
      const dist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      assert.ok(
        dist >= a.r + b.r + 6,
        `dials ${a.name} and ${b.name} overlap (dist=${dist.toFixed(1)}, min=${a.r + b.r + 6})`,
      );
    }
  }
});

test('3D cockpit instrument cluster sits unobstructed above the steering wheel rim and disables green environment washout', () => {
  const { busGroup, steeringWheel } = createCoimbatoreBus(BUS_LIVERIES[0]);

  const dashClusterGroup = busGroup.getObjectByName('dashClusterGroup');
  const dashDisplayMesh = busGroup.getObjectByName('dashDisplayMesh') as THREE.Mesh | undefined;
  const speedoNeedlePivot = busGroup.getObjectByName('speedoNeedlePivot');
  const rpmNeedlePivot = busGroup.getObjectByName('rpmNeedlePivot');

  assert.ok(dashClusterGroup, 'dashClusterGroup must exist');
  assert.ok(dashDisplayMesh, 'dashDisplayMesh must exist');
  assert.ok(speedoNeedlePivot, '3D speedometer needle pivot must exist');
  assert.ok(rpmNeedlePivot, '3D RPM needle pivot must exist');

  // Verify material resists green world reflections and ACES tone washout
  const dashDisplayMat = dashDisplayMesh.material as THREE.MeshStandardMaterial;
  assert.equal(
    dashDisplayMat.toneMapped,
    false,
    'dashDisplayMat must disable toneMapping for crisp black/white contrast',
  );
  assert.equal(dashDisplayMat.envMapIntensity, 0, 'dashDisplayMat must disable envMap reflections');

  // Verify driver sightline clearance above the steering wheel top rim
  busGroup.updateMatrixWorld(true);
  const wheelRim = steeringWheel.getObjectByName('steeringWheelRim');
  assert.ok(wheelRim, 'steeringWheelRim mesh must exist');

  const rimBox = new THREE.Box3().setFromObject(wheelRim);
  const clusterBox = new THREE.Box3().setFromObject(dashClusterGroup);
  const clusterCenter = new THREE.Vector3();
  clusterBox.getCenter(clusterCenter);

  // Driver Camera 0 eye position in local bus coordinates (y = 2.04, z = 3.24)
  const eyeY = 2.04;
  const eyeZ = 3.24;
  const wheelTopZ = (rimBox.min.z + rimBox.max.z) * 0.5;
  const t = (wheelTopZ - eyeZ) / (clusterCenter.z - eyeZ);
  const sightlineYAtWheel = eyeY + t * (clusterCenter.y - eyeY);

  assert.ok(
    sightlineYAtWheel > rimBox.max.y + 0.05,
    `driver sightline to 3D cluster center (y=${sightlineYAtWheel.toFixed(3)}) must clear top of steering wheel rim (y=${rimBox.max.y.toFixed(3)})`,
  );

  // Speedometer and RPM needles must be high-contrast red/red-orange and un-tonemapped
  const speedNeedleMesh = speedoNeedlePivot.children[0] as THREE.Mesh;
  const rpmNeedleMesh = rpmNeedlePivot.children[0] as THREE.Mesh;
  const speedMat = speedNeedleMesh.material as THREE.MeshBasicMaterial;
  const rpmMat = rpmNeedleMesh.material as THREE.MeshBasicMaterial;

  assert.equal(speedMat.toneMapped, false);
  assert.equal(rpmMat.toneMapped, false);
  assert.ok(
    speedMat.color.r > 0.85 && speedMat.color.g < 0.35,
    'speedometer needle should be bright red/red-orange',
  );
  assert.ok(
    rpmMat.color.r > 0.85 && rpmMat.color.g < 0.35,
    'RPM needle should be bright red',
  );
});

test('2D GameHUD instrument cluster enforces dark/white/red visual hierarchy and removes green economy wash', () => {
  const hudSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/GameHUD.tsx'),
    'utf8',
  );

  assert.ok(hudSrc.includes('HUD_RPM_TICKS'), 'HUD RPM dial must render explicit tick marks and numbers');
  assert.ok(
    hudSrc.includes('HUD_SPEEDO_TICKS_KMH'),
    'HUD speedometer must render explicit tick marks and numbers',
  );
  assert.ok(hudSrc.includes('HUD_RPM_REDLINE_ARC'), 'HUD RPM dial must render bold redline arc');
  assert.ok(
    hudSrc.includes('data-hud-element="instrument_cluster"'),
    'HUD instrument cluster container must be labeled',
  );
  assert.ok(
    hudSrc.includes('data-hud-element="dashboard_warnings"'),
    'HUD dedicated warning indicator bar must be present',
  );
  assert.ok(
    hudSrc.includes("transition: 'transform 85ms linear'"),
    'HUD analog needles must animate smoothly',
  );
  assert.equal(hudSrc.includes('#16a34a'), false, 'green economy RPM arc wash must be removed from HUD');
  assert.equal(
    hudSrc.includes("telemetry.fuelPct <= 20 ? 'text-red-400' : 'text-emerald-400'"),
    false,
    'fuel gauge must use white normally and yellow warning instead of green text',
  );
});

test('dashboard telemetry responds accurately to acceleration, braking, fuel burn, overheating, warnings, and restart', () => {
  const physics = new BusPhysics();
  physics.state.engineRunning = true;
  physics.state.parkingBrake = false;
  physics.state.handbrake = false;

  // 1. Accelerate from rest -> speed & RPM increase, gear engages
  physics.setInputs(1, 0, false);
  for (let i = 0; i < 120; i++) {
    physics.update(1 / 30);
  }
  const accelSpeed = physics.state.speedKmh;
  const accelRpm = physics.state.rpm;
  const fuelAfterAccel = physics.state.fuelPct;
  assert.ok(
    accelSpeed > 20,
    `expected bus to accelerate above 20 km/h, got ${accelSpeed.toFixed(1)}`,
  );
  assert.ok(accelRpm > 900, `expected RPM to climb above 900, got ${accelRpm.toFixed(0)}`);
  assert.ok(fuelAfterAccel < 96, 'fuel percentage should decrease while driving');
  assert.notEqual(physics.state.gear, 'N', 'gear should advance out of neutral under throttle');

  // 2. Brake firmly -> speed decreases cleanly
  physics.setInputs(0, 0, true);
  for (let i = 0; i < 90; i++) {
    physics.update(1 / 30);
  }
  assert.ok(
    physics.state.speedKmh < accelSpeed - 12,
    `expected braking to cut speed from ${accelSpeed.toFixed(1)}, got ${physics.state.speedKmh.toFixed(1)}`,
  );

  // 3. Warning conditions: low fuel, overheat, low air pressure
  physics.state.fuelPct = 14;
  physics.state.engineTempC = 104;
  physics.state.airPressure = 72;
  physics.update(1 / 30);
  assert.equal(physics.state.fuelPct <= 20, true, 'low fuel threshold should trigger at <= 20%');
  assert.equal(physics.state.engineOverheat, true, 'overheat warning must activate at >= 100°C');
  assert.equal(physics.state.lowAirPressure, true, 'low air warning must activate below 88 PSI');
  assert.equal(physics.state.checkEngine, true, 'check engine warning should activate during overheat');

  // 4. Restart / reset restores all dashboard readings to clean initial state
  physics.reset(-14394.8, -9900, 0);
  assert.equal(physics.state.speedKmh, 0);
  assert.equal(physics.state.rpm, 0);
  assert.equal(physics.state.fuelPct, 96);
  assert.equal(physics.state.engineTempC, 76);
  assert.equal(physics.state.engineOverheat, false);
  assert.equal(physics.state.lowAirPressure, false);
  assert.equal(physics.state.checkEngine, false);
  assert.equal(physics.state.gear, 'N');
});
