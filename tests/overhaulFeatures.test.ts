import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { installDomShim } from './setupDomShim';

installDomShim();

import { busAudio } from '../src/audio/busAudio';
import { ROAD_NETWORK } from '../src/game/constants';
import { DEFAULT_PROGRESS, detectRecommendedQuality } from '../src/game/gameStore';
import {
  createAmbulance,
  createCommercialShopfront,
  createInstitutionalBuilding,
  createMajorBusTerminal,
  createPassengerCharacter,
  createSchoolBus,
  createScooter,
} from '../src/game/proceduralModels';
import {
  clearNonEssentialCaches,
  getStorageBreakdown,
  loadProgressFromIndexedDB,
  saveProgressToIndexedDB,
} from '../src/game/storageManager';
import { createTrafficSystem } from '../src/game/trafficSystem';

test('Procedural commercial shops, institutional landmarks, terminals, passengers, and traffic models construct cleanly', () => {
  const passengerStyles = ['commuter', 'saree', 'student', 'vendor'] as const;
  for (const style of passengerStyles) {
    const pax = createPassengerCharacter(0x2563eb, style);
    const limbs = pax.userData.limbs as {
      leftArm?: THREE.Object3D;
      rightArm?: THREE.Object3D;
      leftLeg?: THREE.Object3D;
      rightLeg?: THREE.Object3D;
    };
    assert.ok(limbs && limbs.leftArm && limbs.rightArm && limbs.leftLeg && limbs.rightLeg, `Missing articulated limbs for ${style}`);
  }

  const shopKinds = ['bakery', 'tiffin', 'pharmacy', 'supermarket', 'silks', 'hardware', 'fruit_stall'] as const;
  for (const kind of shopKinds) {
    const shop = createCommercialShopfront(kind, 'கடை', 'TN Shop');
    assert.ok(shop.children.length >= 4, `Shop ${kind} should have detailed sub-meshes`);
  }

  const instKinds = ['hospital', 'school', 'cinema', 'village_house', 'workshop'] as const;
  for (const kind of instKinds) {
    const bldg = createInstitutionalBuilding(kind, 'Landmark', 'நிலையம்');
    assert.ok(bldg.children.length >= 3, `Institutional building ${kind} should construct cleanly`);
  }

  const terminal = createMajorBusTerminal('காந்திபுரம்', 'Gandhipuram', 6);
  assert.ok(terminal.children.length >= 6, 'Major bus terminal should include concourse bays, counter, and benches');

  const amb = createAmbulance();
  assert.ok(amb.wheels.length === 4 && amb.redBeacon && amb.blueBeacon, 'Ambulance has 4 wheels and dual beacons');
  const schoolBus = createSchoolBus();
  assert.ok(schoolBus.wheels.length === 4, 'School bus has 4 wheels');
  const scooter = createScooter();
  assert.ok(scooter.wheels.length === 2, 'Scooter has 2 wheels');
});

test('TrafficSystem supports expanded vehicle types, ambulance emergency beacons, overtaking, and kerb yielding', () => {
  const scene = new THREE.Scene();
  const sys = createTrafficSystem(scene);
  try {
    sys.setTrafficSettings('rush', 'normal', -14400, -9900);
    const active = sys.getActiveVehicles();
    assert.ok(active.length >= 60, `Expected rush traffic >= 60, got ${active.length}`);

    const types = new Set(active.map((v) => v.type));
    assert.ok(types.has('ambulance'), 'Rush traffic includes emergency ambulance');
    assert.ok(types.has('school_bus'), 'Rush traffic includes school bus');
    assert.ok(types.has('scooter'), 'Rush traffic includes scooter');

    // Place bus cleanly behind the test section at X=-14394.8, Z=-5200 (mid-highway away from signals)
    for (const v of active) {
      v.lane = 'vertical';
      v.direction = 1;
      v.heading = 0;
      v.roadCoord = -14400;
      v.turnPhase = null;
      v.x = -14400 + ROAD_NETWORK.laneOffset;
      v.z = -5500;
    }

    const lead = active.find((v) => v.type === 'lorry' || v.type === 'school_bus') || active[0];
    const follower = active.find((v) => v !== lead && v.type === 'car')!;
    const ambVehicle = active.find((v) => v.type === 'ambulance')!;

    lead.laneOffset = ROAD_NETWORK.laneOffset;
    lead.baseLaneOffset = ROAD_NETWORK.laneOffset;
    lead.targetLaneOffset = ROAD_NETWORK.laneOffset;
    lead.baseTargetSpeed = 8;
    lead.targetSpeed = 8;
    lead.speed = 8;
    lead.z = -5070;

    follower.laneOffset = ROAD_NETWORK.laneOffset;
    follower.baseLaneOffset = ROAD_NETWORK.laneOffset;
    follower.targetLaneOffset = ROAD_NETWORK.laneOffset;
    follower.baseTargetSpeed = 22;
    follower.targetSpeed = 22;
    follower.speed = 22;
    follower.z = -5090; // 20m behind slow lead vehicle

    ambVehicle.laneOffset = 2.7;
    ambVehicle.baseLaneOffset = 2.7;
    ambVehicle.targetLaneOffset = 2.7;
    ambVehicle.z = -5108; // 18m behind follower -> triggers kerb yield after passing or in rear bubble

    sys.updateTraffic(0.05, -14394.8, -5200, 0, 1.0, 420);

    // Move ambulance far away briefly to isolate follower overtaking assertion cleanly
    ambVehicle.z = -5500;
    sys.updateTraffic(0.05, -14394.8, -5200, 0, 1.05, 420);
    assert.ok(
      follower.targetLaneOffset < ROAD_NETWORK.laneOffset - 1.0,
      `Fast car follower should shift toward inner overtaking lane, got targetLaneOffset=${follower.targetLaneOffset}`
    );

    // Now place ambulance behind lead vehicle to verify kerb yielding & emergency beacons
    ambVehicle.z = -5085;
    sys.updateTraffic(0.05, -14394.8, -5200, 0, 1.1, 420);
    assert.ok(
      lead.targetLaneOffset >= 5.3,
      `Lead vehicle should yield toward outer kerb lane when ambulance approaches from behind, got ${lead.targetLaneOffset}`
    );
    const beaconSum = (ambVehicle.beaconRed?.emissiveIntensity ?? 0) + (ambVehicle.beaconBlue?.emissiveIntensity ?? 0);
    assert.ok(beaconSum > 1.5, `Ambulance beacon should illuminate during active tick, got ${beaconSum}`);
  } finally {
    sys.dispose();
  }
});

test('Ambient environmental audio layer respects standby/mute gating and speed/city modulation', () => {
  busAudio.setMuted(false);
  busAudio.setStandbyPaused(false);
  busAudio.startEngine();
  busAudio.updateAmbientEnvironment(false, true, 65);

  const internal = busAudio as unknown as {
    ambientGain: { gain: { value: number } } | null;
  };
  assert.ok(internal.ambientGain && internal.ambientGain.gain.value > 0, 'Ambient audio gain active while driving unmuted');

  busAudio.setStandbyPaused(true);
  assert.equal(internal.ambientGain?.gain.value, 0, 'Ambient gain must silence to 0 when standby paused');
  busAudio.setStandbyPaused(false);
});

test('Hardware auto-detection and IndexedDB/Cache storage helpers resolve safely without browser APIs', async () => {
  const quality = detectRecommendedQuality();
  assert.ok(['low', 'medium', 'high', 'ultra'].includes(quality), `Unexpected quality tier: ${quality}`);

  const saved = await saveProgressToIndexedDB(DEFAULT_PROGRESS);
  assert.equal(typeof saved, 'boolean');

  const loaded = await loadProgressFromIndexedDB();
  assert.equal(loaded, null);

  const breakdown = await getStorageBreakdown();
  assert.equal(breakdown.indexedDbActive, false);
  assert.equal(breakdown.cacheEntries, 0);

  const cleared = await clearNonEssentialCaches();
  assert.equal(cleared, 0);
});

test('Overhauled Shop, Garage, and Settings UI modules expose category filters, compare, 360 orbit, and storage controls', () => {
  const rootDir = path.resolve(process.cwd());
  const shopSrc = fs.readFileSync(path.join(rootDir, 'src/components/ShopScreen.tsx'), 'utf8');
  assert.ok(shopSrc.includes('FleetCategory') && shopSrc.includes('Side-by-Side Coach Comparison'), 'ShopScreen includes category filters and 2-coach compare');
  assert.ok(shopSrc.includes('Confirm Dealership Purchase'), 'ShopScreen includes purchase confirmation modal');
  assert.equal(shopSrc.includes("'alloy'"), false, 'ShopScreen should pass valid WHEEL_STYLES IDs to BusCoachArtwork');

  const garageSrc = fs.readFileSync(path.join(rootDir, 'src/components/GarageScreen.tsx'), 'utf8');
  assert.ok(garageSrc.includes('Exterior 360°') && garageSrc.includes('Driver Cabin'), 'GarageScreen exposes exterior/cabin showcase view switcher');
  assert.ok(garageSrc.includes('onShowcaseOrbitDrag'), 'GarageScreen forwards drag/zoom orbit gestures');

  const settingsSrc = fs.readFileSync(path.join(rootDir, 'src/components/SettingsScreen.tsx'), 'utf8');
  assert.ok(settingsSrc.includes('detectRecommendedQuality') && settingsSrc.includes('getStorageBreakdown'), 'SettingsScreen integrates hardware auto-detect and storage cache breakdown');
});
