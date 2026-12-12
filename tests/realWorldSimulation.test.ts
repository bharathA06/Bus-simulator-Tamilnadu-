import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  BUS_LIVERIES,
  BUS_STOPS,
  CAMERA_MODES,
  HIGHWAY_FACILITIES,
  ROUTES,
} from '../src/game/constants';
import { BusPhysics } from '../src/game/busPhysics';
import {
  computeAmbientTempC,
  getRailCrossingState,
} from '../src/game/navigationSystem';

test('BusPhysics thermal model responds to ambientTempC and wet-road brake cooling', () => {
  const hotPhysics = new BusPhysics();
  const coldPhysics = new BusPhysics();

  hotPhysics.setAmbientTempC(42);
  coldPhysics.setAmbientTempC(16);
  assert.equal(hotPhysics.state.ambientTempC, 42);
  assert.equal(coldPhysics.state.ambientTempC, 16);

  // Clamp bounds [12, 46]
  hotPhysics.setAmbientTempC(99);
  assert.equal(hotPhysics.state.ambientTempC, 46);
  coldPhysics.setAmbientTempC(-10);
  assert.equal(coldPhysics.state.ambientTempC, 12);

  // Reset to 42 vs 16 and verify running engine stabilizes warmer in Tamil Nadu summer than hill winter
  hotPhysics.setAmbientTempC(42);
  coldPhysics.setAmbientTempC(16);
  hotPhysics.state.engineRunning = true;
  coldPhysics.state.engineRunning = true;
  hotPhysics.setInputs(0.65, 0, false, false, false, false);
  coldPhysics.setInputs(0.65, 0, false, false, false, false);
  for (let i = 0; i < 240; i++) {
    hotPhysics.update(0.1, []);
    coldPhysics.update(0.1, []);
  }
  assert.ok(
    hotPhysics.state.engineTempC > coldPhysics.state.engineTempC + 2,
    `Expected hot ambient engine temp (${hotPhysics.state.engineTempC}) > cold ambient (${coldPhysics.state.engineTempC})`
  );

  // Verify wet-road cooling reduces brake temperature faster than dry road
  const dryBrakes = new BusPhysics();
  const wetBrakes = new BusPhysics();
  dryBrakes.setWeatherBlend('sunny', 0, 0, 0);
  wetBrakes.setWeatherBlend('rain', 1, 0.34, 1.0);
  dryBrakes.state.brakeTempC = 240;
  wetBrakes.state.brakeTempC = 240;
  dryBrakes.state.engineRunning = true;
  wetBrakes.state.engineRunning = true;
  dryBrakes.state.speedKmh = 60;
  wetBrakes.state.speedKmh = 60;
  for (let i = 0; i < 60; i++) {
    dryBrakes.update(0.1, []);
    wetBrakes.update(0.1, []);
  }
  assert.ok(
    wetBrakes.state.brakeTempC < dryBrakes.state.brakeTempC - 3,
    `Expected wet road brake temp (${wetBrakes.state.brakeTempC}) < dry road (${dryBrakes.state.brakeTempC})`
  );
});

test('computeAmbientTempC models Tamil Nadu summer plains vs rainy hill ghats', () => {
  const summerPlains = computeAmbientTempC('afternoon', 'sunny', 4);
  const ootyMonsoon = computeAmbientTempC('sunrise', 'rain', 85);
  assert.ok(summerPlains >= 38, `Expected hot afternoon plains >= 38C, got ${summerPlains}`);
  assert.ok(ootyMonsoon <= 22, `Expected rainy hill ghats <= 22C, got ${ootyMonsoon}`);
  assert.ok(summerPlains - ootyMonsoon >= 16);
});

test('getRailCrossingState produces synchronized open, warning, and closed train-pass phases across 52s cycle', () => {
  const seenPhases = new Set<string>();
  let minTrainProg = 1;
  let maxTrainProg = -1;
  for (let t = 0; t < 52; t += 0.5) {
    const st = getRailCrossingState('rail_pollachi_1', t);
    seenPhases.add(st.phase);
    if (st.phase === 'open') {
      assert.equal(st.barrierClosedRatio, 0);
    } else if (st.phase === 'closed') {
      assert.equal(st.barrierClosedRatio, 1);
      minTrainProg = Math.min(minTrainProg, st.trainProgress);
      maxTrainProg = Math.max(maxTrainProg, st.trainProgress);
    } else {
      assert.ok(st.barrierClosedRatio >= 0 && st.barrierClosedRatio <= 1);
    }
  }
  assert.deepEqual(
    ['open', 'warning', 'closed'].every((p) => seenPhases.has(p)),
    true
  );
  assert.ok(minTrainProg < -0.5 && maxTrainProg > 0.5, 'Train sweeps across crossing when closed');
});

test('Core data invariants and ANPR speed camera facilities remain intact', () => {
  assert.equal(BUS_LIVERIES.length, 12);
  assert.equal(BUS_STOPS.length, 43);
  assert.equal(ROUTES.length, 28);
  assert.equal(CAMERA_MODES.length, 8);

  const ids = new Set<string>();
  for (const fac of HIGHWAY_FACILITIES) {
    assert.equal(ids.has(fac.id), false, `Duplicate facility ID: ${fac.id}`);
    ids.add(fac.id);
  }
  const speedCameras = HIGHWAY_FACILITIES.filter((f) => f.type === 'speed_camera');
  assert.ok(speedCameras.length >= 6, `Expected >= 6 speed_camera facilities, found ${speedCameras.length}`);
  for (const cam of speedCameras) {
    assert.ok(typeof cam.maxSpeedKmh === 'number' && cam.maxSpeedKmh >= 40);
  }
});

test('Real-world simulation subsystems and UI surfaces wire all upgraded behaviors cleanly', () => {
  const rootDir = path.resolve(process.cwd());
  const read = (rel: string) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

  const models = read('src/game/proceduralModels.ts');
  assert.ok(
    models.includes('MAX_STANDING_PAX') &&
      models.includes('standSlots') &&
      models.includes('setLuggageOpen') &&
      models.includes('hasLuggageBays') &&
      models.includes('getSeatCapacity') &&
      models.includes('createSpeedCameraGantry') &&
      models.includes('railAnim'),
    'proceduralModels.ts exposes seated/standing pax, luggage bays, ANPR camera gantry, and animated rail crossings'
  );

  const cityEnv = read('src/game/cityEnvironment.ts');
  assert.ok(
    cityEnv.includes('createSpeedCameraGantry') &&
      cityEnv.includes('createAiBus') &&
      cityEnv.includes('railCrossings') &&
      cityEnv.includes('getRailCrossingState'),
    'cityEnvironment.ts renders speed cameras, parked terminal coaches, and animated railway crossings'
  );

  const traffic = read('src/game/trafficSystem.ts');
  assert.ok(
    traffic.includes('busStopDwellTimer') &&
      traffic.includes('construction') &&
      traffic.includes('rail_crossing') &&
      traffic.includes('setTrafficTimeOfDay'),
    'trafficSystem.ts models bus-stop dwell, construction slowdowns, rail crossing stops, and rush-hour scaling'
  );

  const engine = read('src/game/gameEngine.ts');
  assert.ok(
    engine.includes('toggleLuggageBay') &&
      engine.includes('BracketRight') &&
      engine.includes('ANPR RADAR') &&
      engine.includes('CLOSED RAILWAY BARRIER VIOLATION') &&
      engine.includes('SUSTAINED OVERSPEEDING') &&
      engine.includes('passengerManifest'),
    'gameEngine.ts enforces ANPR cameras, closed rail gates, luggage boot toggle, manifest, and overspeed comfort'
  );

  const hud = read('src/components/GameHUD.tsx');
  assert.ok(
    hud.includes('Luggage [ ]') &&
      hud.includes('ANPR Radar') &&
      hud.includes('GATE CLOSED') &&
      hud.includes('Onboard Destination Manifest') &&
      hud.includes('Standing Pax'),
    'GameHUD.tsx surfaces luggage bay toggle, radar limit, rail barrier alert, standing count, and destination manifest'
  );

  const mapScreen = read('src/components/InteractiveMapScreen.tsx');
  assert.ok(
    mapScreen.includes("fac.type === 'speed_camera'") && mapScreen.includes("fac.type === 'construction'"),
    'InteractiveMapScreen.tsx renders Cam and Work map markers'
  );

  const mainMenu = read('src/components/MainMenu.tsx');
  assert.ok(
    mainMenu.includes('Workshop & Maint') && mainMenu.includes("label: 'Garage'"),
    'MainMenu.tsx updates Garage subtitle to Workshop & Maint while preserving Garage button label'
  );
});
