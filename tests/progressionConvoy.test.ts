import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

const { storage } = installDomShim();

import {
  DEFAULT_PROGRESS,
  getCareerLevel,
  getEffectiveBusCustomization,
  loadPlayerProgress,
  savePlayerProgress,
} from '../src/game/gameStore';
import { BUS_LIVERIES, ROUTES } from '../src/game/constants';
import {
  applyLiveDrivingToMissions,
  applyTripCompletionToMissions,
  generateDailyMissionsForDate,
  syncDailyMissionsState,
} from '../src/game/dailyMissions';
import { ConvoySyncService } from '../src/game/convoySync';

test('PlayerProgress load/save clones defaults safely and sanitizes corrupted storage', () => {
  storage.clear();
  const first = loadPlayerProgress();
  first.money = 99999;
  first.settings.masterVolume = 10;

  // Mutating returned object must NOT mutate DEFAULT_PROGRESS
  const fresh = loadPlayerProgress();
  assert.equal(fresh.money, DEFAULT_PROGRESS.money, 'loadPlayerProgress leaked shared DEFAULT_PROGRESS reference');
  assert.equal(fresh.settings.masterVolume, DEFAULT_PROGRESS.settings.masterVolume);

  // Corrupted JSON fallback
  storage.setItem('tn_bus_sim_progress_v2', '{broken-json');
  const recovered = loadPlayerProgress();
  assert.equal(recovered.selectedBusId, BUS_LIVERIES[0].id);

  // Invalid selectedBusId not in ownedBusIds falls back safely + negative money / out-of-range settings sanitized
  storage.setItem(
    'tn_bus_sim_progress_v2',
    JSON.stringify({
      money: -250,
      xp: -10,
      ownedBusIds: ['tnstc_ordinary'],
      selectedBusId: 'nonexistent_bus',
      settings: {
        masterVolume: 400,
        steeringSensitivity: 99,
        defaultCamera: 99,
      },
    })
  );
  const sanitized = loadPlayerProgress();
  assert.equal(sanitized.selectedBusId, 'tnstc_ordinary');
  assert.ok(sanitized.money >= 0);
  assert.ok(sanitized.xp >= 0);
  assert.ok(sanitized.settings.masterVolume <= 100);
  assert.ok(sanitized.settings.steeringSensitivity <= 2.0);
  assert.ok(sanitized.settings.defaultCamera >= 0 && sanitized.settings.defaultCamera <= 7);

  // Save and reload roundtrip
  sanitized.money = 3450;
  savePlayerProgress(sanitized);
  const reloaded = loadPlayerProgress();
  assert.equal(reloaded.money, 3450);

  const custom = getEffectiveBusCustomization(reloaded, BUS_LIVERIES[0].id);
  assert.equal(custom.registrationNumber, BUS_LIVERIES[0].defaultReg);
  assert.equal(getCareerLevel(0).level, 1);
  assert.equal(getCareerLevel(600).level, 3);
});

test('Daily missions track live km, passengers, trip conditions, and date rollover', () => {
  const dateKey = '2026-12-03'; // day 3 -> dayNum % 3 === 0 includes no_damage_trips & coimbatore_50km
  let state = generateDailyMissionsForDate(dateKey);
  assert.equal(state.missions.length, 3);

  const liveRes = applyLiveDrivingToMissions(state, 18.5, 12, dateKey);
  state = liveRes.nextState;
  const cbtEntry = state.missions.find((m) => m.id === 'coimbatore_50km');
  assert.equal(cbtEntry?.progress, 18.5);

  const cbtRoute = ROUTES[0];
  const tripRes = applyTripCompletionToMissions(state, {
    success: true,
    collisionsCount: 0,
    satisfaction: 95,
    route: cbtRoute,
    weather: 'rain',
    timeOfDay: 'night',
    dateKey,
  });
  state = tripRes.nextState;
  const noDmgEntry = state.missions.find((m) => m.id === 'no_damage_trips');
  assert.equal(noDmgEntry?.progress, 1);

  // Date rollover resets missions cleanly
  const nextDay = syncDailyMissionsState(state, '2026-12-04');
  assert.equal(nextDay.dateKey, '2026-12-04');
  assert.ok(nextDay.missions.every((m) => m.progress === 0 && !m.claimed));
});

test('ConvoySyncService exchanges telemetry and chat across two peers in the same room', () => {
  storage.clear();
  const host = new ConvoySyncService();
  const guest = new ConvoySyncService();
  try {
    const code = host.hostRoom('TN-QA01');
    assert.equal(code, 'TN-QA01');
    guest.joinRoom('tn-qa01');

    host.publishTelemetry({
      driverName: 'Arjun',
      liveryId: 'tnstc_ordinary',
      routeId: 'route_3d_kovai',
      x: -14394.8,
      z: -9900,
      heading: 0,
      speedKmh: 54,
      activeStopName: 'Gandhipuram',
    });

    const peers = guest.getPeers();
    assert.equal(peers.length, 1);
    assert.equal(peers[0].driverName, 'Arjun');
    assert.equal(peers[0].speedKmh, 54);

    host.sendChat('Arjun', 'Convoy rolling out!');
    const msgs = guest.getMessages();
    assert.equal(msgs.length, 1);
    assert.equal(msgs[0].text, 'Convoy rolling out!');

    host.leaveRoom();
    assert.equal(guest.getPeers().length, 0);
  } finally {
    host.dispose();
    guest.dispose();
  }
});
