import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { installDomShim } from './setupDomShim';

installDomShim();

import { busAudio } from '../src/audio/busAudio';
import { BusPhysics } from '../src/game/busPhysics';
import { BUS_LIVERIES } from '../src/game/constants';
import { createCoimbatoreBus } from '../src/game/proceduralModels';
import { createAsphaltTextures } from '../src/game/textures';
import { createTrafficSystem } from '../src/game/trafficSystem';

test('Retarder braking slows bus cleanly without heating drum brakes and toggles audio safely', () => {
  const physics = new BusPhysics();
  physics.reset(0, 0, 0);
  physics.toggleIgnition();
  physics.setInputs(0.8, 0, false, false);

  for (let i = 0; i < 40; i++) {
    physics.update(0.05, []);
  }
  const speedBefore = physics.state.speedKmh;
  assert.ok(speedBefore > 20, `Expected forward speed > 20 km/h, got ${speedBefore}`);

  const armed = physics.toggleRetarder();
  assert.equal(armed, true, 'toggleRetarder must arm the exhaust retarder');
  physics.setInputs(0, 0, false, false);
  const tempBefore = physics.state.brakeTempC;

  for (let i = 0; i < 20; i++) {
    physics.update(0.05, []);
  }

  assert.equal(physics.state.retarderActive, true, 'Retarder must engage when coasting in forward gear > 10 km/h');
  assert.ok(
    physics.state.speedKmh < speedBefore - 4,
    `Retarder must decelerate bus significantly (${speedBefore} -> ${physics.state.speedKmh})`
  );
  assert.ok(
    physics.state.brakeTempC <= tempBefore + 0.5,
    `Retarder must NOT overheat drum brakes (${tempBefore} -> ${physics.state.brakeTempC})`
  );
});

test('Foot-brake release triggers release hiss and BusAudioEngine retarder/AC/smooth_asphalt stay mute-safe', () => {
  busAudio.setMuted(false);
  busAudio.setStandbyPaused(false);
  busAudio.startEngine();
  busAudio.setRetarderState(true, 62);
  busAudio.setCabinAcActive(true);
  busAudio.updateSurfaceAcoustics('smooth_asphalt', 64);

  const audioInternal = busAudio as unknown as {
    retarderGain: { gain: { value: number } } | null;
    acGain: { gain: { value: number } } | null;
    surfaceGain: { gain: { value: number } } | null;
  };
  assert.ok(audioInternal.retarderGain && audioInternal.retarderGain.gain.value > 0, 'Retarder audio should play when active at speed');
  assert.ok(audioInternal.acGain && audioInternal.acGain.gain.value > 0, 'AC blower audio should play on AC coach');
  assert.ok(audioInternal.surfaceGain && audioInternal.surfaceGain.gain.value > 0, 'Smooth asphalt tyre hum should play > 18 km/h');

  busAudio.setStandbyPaused(true);
  assert.equal(audioInternal.retarderGain?.gain.value, 0, 'Retarder gain must mute on standby');
  assert.equal(audioInternal.acGain?.gain.value, 0, 'AC blower gain must mute on standby');
  assert.equal(audioInternal.surfaceGain?.gain.value, 0, 'Surface gain must mute on standby');
  busAudio.setStandbyPaused(false);

  let hissCalls: number[] = [];
  const origHiss = busAudio.playAirBrakeHiss.bind(busAudio);
  busAudio.playAirBrakeHiss = (intensity: number = 1.0) => {
    hissCalls.push(intensity);
    origHiss(intensity);
  };

  try {
    const physics = new BusPhysics();
    physics.reset(0, 0, 0);
    physics.toggleIgnition();
    physics.setInputs(0.9, 0, false, false);
    for (let i = 0; i < 30; i++) physics.update(0.05, []);

    hissCalls = [];
    physics.setInputs(0, 0, 0.75, false);
    for (let i = 0; i < 8; i++) physics.update(0.05, []);
    physics.setInputs(0, 0, 0, false);
    physics.update(0.05, []);

    assert.ok(
      hissCalls.some((v) => v < 0.8),
      `Releasing sustained foot brake must fire pedal-release exhaust puff (${JSON.stringify(hissCalls)})`
    );
  } finally {
    busAudio.playAirBrakeHiss = origHiss;
  }
});

test('TrafficSystem notifyPlayerHorn prompts ahead traffic to yield toward kerb and flash indicator', () => {
  const scene = new THREE.Scene();
  const traffic = createTrafficSystem(scene);
  try {
    traffic.setTrafficSettings('normal', 'normal', 0, 0);
    const active = traffic.getActiveVehicles();
    const targetVeh = active.find((v) => v.type !== 'ambulance') || active[0];
    assert.ok(targetVeh, 'Expected active traffic vehicle');

    targetVeh.x = 0;
    targetVeh.z = 26;
    targetVeh.heading = 0;
    targetVeh.corridorId = undefined;
    targetVeh.turnPhase = null;

    traffic.notifyPlayerHorn(0, 0, 0, false);
    assert.ok(targetVeh.hornYieldTimer > 2.0, 'Horn blast must set hornYieldTimer on ahead vehicle');
    assert.ok(targetVeh.ackFlashTimer > 0.5, 'Horn blast must trigger indicator acknowledgement');

    traffic.updateTraffic(0.016, 0, 0, 0, 1.0, 420);
    assert.ok(
      targetVeh.targetLaneOffset > targetVeh.baseLaneOffset,
      `Yielding vehicle must target wider kerb offset (${targetVeh.baseLaneOffset} -> ${targetVeh.targetLaneOffset})`
    );
  } finally {
    traffic.dispose();
  }
});

test('createCoimbatoreBus renders seated InstancedMesh cabin passengers and BS6 exterior parts', () => {
  const setcLivery = BUS_LIVERIES.find((l) => l.busCategory === 'setc_long') || BUS_LIVERIES[0];
  const built = createCoimbatoreBus(setcLivery, 1, true);

  assert.equal(typeof built.setSeatedPassengerCount, 'function');
  const instancedMeshes: THREE.InstancedMesh[] = [];
  built.busGroup.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) instancedMeshes.push(obj);
  });
  assert.equal(instancedMeshes.length, 2, 'Expected pooled torso and head InstancedMeshes for seated passengers');

  built.setSeatedPassengerCount?.(0);
  assert.equal(instancedMeshes[0].count, 0);

  built.setSeatedPassengerCount?.(24);
  assert.ok(instancedMeshes[0].count > 0 && instancedMeshes[0].count <= 36);
  assert.equal(instancedMeshes[0].count, instancedMeshes[1].count);

  const townLivery = BUS_LIVERIES.find((l) => l.busCategory === 'city_town') || BUS_LIVERIES[0];
  built.updateLivery(townLivery);
  assert.ok(instancedMeshes[0].count > 0, 'Seated passenger count must persist across livery/layout changes');

  const texSet = createAsphaltTextures(1);
  assert.ok(texSet.map && texSet.roughnessMap && texSet.bumpMap, 'Asphalt PBR maps including puddle roughnessMap must build cleanly');
  texSet.map.dispose();
  texSet.roughnessMap.dispose();
  texSet.bumpMap.dispose();
});

test('Anti-regression guard: zero backdrop-blur in src and zero Kovai Mass City strings', () => {
  const rootDir = path.resolve(process.cwd());
  const collectFiles = (dir: string, acc: string[] = []): string[] => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) collectFiles(full, acc);
      else if (/\.(ts|tsx|css|html)$/.test(entry.name)) acc.push(full);
    }
    return acc;
  };

  const srcFiles = collectFiles(path.join(rootDir, 'src'));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      content.includes('backdrop-blur'),
      false,
      `Forbidden backdrop-blur found in ${path.relative(rootDir, file)}`
    );
    assert.equal(
      content.includes('Kovai Mass City'),
      false,
      `Legacy string "Kovai Mass City" found in ${path.relative(rootDir, file)}`
    );
  }
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.equal(indexHtml.includes('Kovai Mass City'), false, 'index.html must not include Kovai Mass City');
});
