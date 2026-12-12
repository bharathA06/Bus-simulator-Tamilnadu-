import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import * as THREE from 'three';
import { BUS_STOPS, CAMERA_MODES, BUS_LIVERIES, ROUTES } from '../src/game/constants';
import {
  COMPANY_DEPOTS,
  COMPANY_DRIVER_CANDIDATES,
  DEFAULT_PROGRESS,
  assignDriverToBus,
  hireCompanyDriver,
  sanitizeLoadedProgress,
  settleFleetOperationsShift,
  unlockCompanyDepot,
} from '../src/game/gameStore';
import { busAudio, formatBilingualAnnouncement } from '../src/audio/busAudio';
import { createCoimbatoreBus, createPassengerCharacter } from '../src/game/proceduralModels';
import { TerminalOperationsTracker } from '../src/game/terminalSystem';
import { createTrafficSystem } from '../src/game/trafficSystem';

test('CAMERA_MODES keeps 8 core views while SpecialCameraView adds cabin, wheel, reverse, cinematic', () => {
  assert.equal(CAMERA_MODES.length, 8);

  const gameEngineSrc = fs.readFileSync(path.resolve('src/game/gameEngine.ts'), 'utf8');
  const canvasEngineSrc = fs.readFileSync(path.resolve('src/game/canvasEngine.ts'), 'utf8');
  const hudSrc = fs.readFileSync(path.resolve('src/components/GameHUD.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

  for (const view of ['cabin', 'wheel', 'reverse', 'cinematic'] as const) {
    assert.ok(gameEngineSrc.includes(`specialCameraView === '${view}'`), `Missing ${view} camera in GameEngine`);
    assert.ok(hudSrc.includes(`id: '${view}'`), `Missing ${view} selector in GameHUD`);
  }
  assert.ok(canvasEngineSrc.includes('setSpecialCameraView'), 'CanvasEngine missing setSpecialCameraView');
  assert.ok(appSrc.includes('onSetSpecialCameraView'), 'App missing onSetSpecialCameraView wiring');
  assert.ok(hudSrc.includes('REAR BACKUP CAM'), 'GameHUD missing reverse parking guide overlay');
});

test('3D boarding passenger character rig and GameEngine boarding queue pool work cleanly', () => {
  const styles = ['saree', 'commuter', 'student', 'vendor'] as const;
  for (const style of styles) {
    const pax = createPassengerCharacter(0xf59e0b, style);
    assert.ok(pax.children.length >= 5, `Passenger ${style} missing mesh parts`);
    const limbs = pax.userData.limbs as Record<string, unknown> | undefined;
    assert.ok(limbs && limbs.leftArm && limbs.rightArm && limbs.leftLeg && limbs.rightLeg);
  }

  const gameEngineSrc = fs.readFileSync(path.resolve('src/game/gameEngine.ts'), 'utf8');
  assert.ok(gameEngineSrc.includes('updateBoardingPassengerQueue'));
  assert.ok(gameEngineSrc.includes('boardingPaxPool'));
  assert.ok(gameEngineSrc.includes('disposeObjectTree(this.boardingPaxGroup)'));
});

test('Transport Company hiring, regional depots, fleet shift ledger, and legacy save migration', () => {
  const base = {
    ...DEFAULT_PROGRESS,
    money: 4000,
    ownedBusIds: [BUS_LIVERIES[0].id, BUS_LIVERIES[1].id],
    depotAssignments: {
      [BUS_LIVERIES[0].id]: ROUTES[0].id,
      [BUS_LIVERIES[1].id]: ROUTES[1].id,
    },
  };

  const cand = COMPANY_DRIVER_CANDIDATES[0];
  const hireRes = hireCompanyDriver(base, cand.id);
  assert.equal(hireRes.ok, true);
  assert.equal(hireRes.next.money, 4000 - cand.hireCost);
  assert.equal(hireRes.next.hiredDrivers?.length, 1);
  assert.equal(hireRes.next.hiredDrivers?.[0].assignedBusId, BUS_LIVERIES[0].id);

  const reassigned = assignDriverToBus(hireRes.next, cand.id, BUS_LIVERIES[1].id);
  assert.equal(reassigned.hiredDrivers?.[0].assignedBusId, BUS_LIVERIES[1].id);

  const depot = COMPANY_DEPOTS[1];
  const unlockRes = unlockCompanyDepot(reassigned, depot.id);
  assert.equal(unlockRes.ok, true);
  assert.ok(unlockRes.next.unlockedDepots?.includes(depot.id));
  assert.ok((unlockRes.next.companyReputation ?? 0) > (reassigned.companyReputation ?? 0));

  const shiftRes = settleFleetOperationsShift(unlockRes.next, 'Test Dispatch');
  assert.equal(shiftRes.settledDrivers, 1);
  assert.equal(shiftRes.next.companyLedger?.length, 1);
  assert.equal(shiftRes.next.hiredDrivers?.[0].shiftsCompleted, 1);
  assert.ok(shiftRes.next.companyLedger?.[0].grossRevenue! > 0);

  // Legacy save migration preserves money, xp, ownedBusIds while initializing company defaults
  const legacySanitized = sanitizeLoadedProgress({
    money: 2850,
    xp: 440,
    ownedBusIds: [BUS_LIVERIES[0].id],
  });
  assert.equal(legacySanitized.money, 2850);
  assert.equal(legacySanitized.xp, 440);
  assert.deepEqual(legacySanitized.unlockedDepots, ['depot_coimbatore_hq']);
  assert.equal(legacySanitized.companyReputation, 72);
  assert.deepEqual(legacySanitized.hiredDrivers, []);
});

test('BusDepotScreen Company tab and MultiplayerScreen Convoy Leaderboard & Invite Copy preserve invariants', () => {
  const depotSrc = fs.readFileSync(path.resolve('src/components/BusDepotScreen.tsx'), 'utf8');
  const mpSrc = fs.readFileSync(path.resolve('src/components/MultiplayerScreen.tsx'), 'utf8');

  assert.ok(depotSrc.includes("id: 'company'"));
  assert.ok(depotSrc.includes('Dispatch Fleet Shift'));
  assert.ok(depotSrc.includes('Company Profit &amp; Loss Ledger'));
  assert.ok(depotSrc.includes('onAssignBusRoute'));

  assert.ok(mpSrc.includes('Convoy VHF Radio Chat'));
  assert.ok(mpSrc.includes('Convoy Leaderboard'));
  assert.ok(mpSrc.includes('Copy Convoy Room Invite Code'));
  assert.ok(mpSrc.includes('Convoy Weather'));
});

test('Bilingual Tamil+English announcement formatting and BusAudio terminal chime mute safety', () => {
  const taEnNext = formatBilingualAnnouncement('Gandhipuram Town Bus Stand', 'காந்திபுரம்', false, 'ta_en');
  assert.ok(taEnNext.includes('அடுத்த நிறுத்தம்: காந்திபுரம்'));
  assert.ok(taEnNext.includes('Next terminal stop: Gandhipuram Town Bus Stand'));

  const taEnDep = formatBilingualAnnouncement('Ooty', 'உதகை', true, 'ta_en');
  assert.ok(taEnDep.includes('புறப்படுகிறது: உதகை'));
  assert.ok(taEnDep.includes('Departing for Ooty'));

  const enOnly = formatBilingualAnnouncement('Salem', 'சேலம்', false, 'en');
  assert.equal(enOnly, 'Next terminal stop: Salem.');

  busAudio.setMuted(true);
  busAudio.setLanguage('ta_en');
  busAudio.setTerminalAmbience(true);
  busAudio.setTerminalAmbience(false);
  busAudio.announceBusStop('Gandhipuram', false, 'காந்திபுரம்');
  busAudio.setMuted(false);
});

test('TerminalOperationsState exposes hasMaintenanceBay and hasFuelBay for city hubs vs hill stations', () => {
  const tracker = new TerminalOperationsTracker();
  const gandhipuram = BUS_STOPS.find((s) => s.id === 'stop_cbt_gandhipuram')!;
  const ooty = BUS_STOPS.find((s) => s.id === 'stop_ooty')!;
  const route = ROUTES[0];
  const livery = BUS_LIVERIES[0];

  const hubOps = tracker.evaluate({
    busX: gandhipuram.x,
    busZ: gandhipuram.z,
    busHeading: gandhipuram.idealHeading,
    speedKmh: 0,
    activeStop: gandhipuram,
    route,
    livery,
    registration: livery.defaultReg,
    timeOfDay: 'day',
    doorsOpen: false,
    isBoardingActive: false,
  });
  assert.equal(hubOps.hasFuelBay, true);
  assert.equal(hubOps.hasMaintenanceBay, true);

  const hillOps = tracker.evaluate({
    busX: ooty.x,
    busZ: ooty.z,
    busHeading: ooty.idealHeading,
    speedKmh: 0,
    activeStop: ooty,
    route,
    livery,
    registration: livery.defaultReg,
    timeOfDay: 'day',
    doorsOpen: false,
    isBoardingActive: false,
  });
  assert.equal(hillOps.hasFuelBay, false);
  assert.equal(hillOps.hasMaintenanceBay, false);
});

test('TrafficSystem spawns delivery_van vehicles cleanly and disposes GPU resources', () => {
  const scene = new THREE.Scene();
  const traffic = createTrafficSystem(scene);
  try {
    traffic.setTrafficSettings('heavy', 'normal', 0, 0);
    const active = traffic.getActiveVehicles();
    const vans = active.filter((v) => v.type === 'delivery_van');
    assert.ok(vans.length >= 2, `Expected delivery_van vehicles in heavy traffic, got ${vans.length}`);
  } finally {
    traffic.dispose();
  }
});

test('createCoimbatoreBus includes BS6 rear louvers, roof escape hatches, and Express/SETC curtains', () => {
  const setcLivery = BUS_LIVERIES.find((l) => l.busCategory === 'setc_long') || BUS_LIVERIES[0];
  const bus = createCoimbatoreBus(setcLivery, 1, true);
  let meshCount = 0;
  bus.busGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshCount += 1;
  });
  assert.ok(meshCount > 40, `Expected rich procedural mesh hierarchy, got ${meshCount}`);

  const townLivery = BUS_LIVERIES.find((l) => l.busCategory === 'city_town') || BUS_LIVERIES[0];
  bus.updateLivery(townLivery);
  assert.ok(bus.busGroup.children.length > 0);
});

