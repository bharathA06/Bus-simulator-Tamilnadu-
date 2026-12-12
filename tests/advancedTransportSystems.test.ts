import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import * as THREE from 'three';
import { BUS_LIVERIES, HIGHWAY_FACILITIES } from '../src/game/constants';
import { BusPhysics } from '../src/game/busPhysics';
import { computeAmbientTempC, getDistanceFromRoutePolyline } from '../src/game/navigationSystem';
import { createCoimbatoreBus } from '../src/game/proceduralModels';
import {
  ControlRoomManager,
  FESTIVAL_PROFILES,
  SEASON_PROFILES,
  buildPreTripChecks,
  computeRouteConvoySchedule,
  createDefaultVehicleDocuments,
  evaluateDocumentCompliance,
  getLuggageCapacityByCategory,
  pickWildlifeSpecies,
} from '../src/game/controlRoomSystem';
import {
  DEFAULT_PROGRESS,
  createDefaultVehicleCondition,
  renewVehicleDocument,
  sanitizeLoadedProgress,
  upgradeToInterstatePermit,
} from '../src/game/gameStore';

test('ControlRoomManager triggers scenario calls, picks prioritized scenarios, and resolves driver choices', () => {
  const mgr = new ControlRoomManager();
  mgr.reset('COIMBATORE ➔ POLLACHI');
  assert.ok(mgr.logs.length >= 1);

  const picked = mgr.pickNextScenarioCategory({
    weather: 'rain',
    isFloodRisk: true,
    healthPct: 82,
    scheduleDeltaSec: 5,
    hasFestival: false,
    hasHospitalNearby: false,
    hasBreakPending: false,
  });
  assert.equal(picked, 'flood_alert');

  const call = mgr.triggerScenario('flood_alert', 65, { floodName: 'Avinashi Underpass' });
  assert.ok(call, 'Expected an incoming control room scenario call');
  assert.equal(call!.choices.length, 2);
  assert.equal(mgr.unreadCount, 1);

  const res = mgr.respondToCall('divert_flood', 70);
  assert.ok(res !== null);
  assert.equal(mgr.activeCall?.resolved, true);
  assert.equal(mgr.unreadCount, 0);
  assert.equal(res!.diversionMode, 'avoid_flood');
  assert.ok(res!.scheduleGraceSec >= 60);

  const medCall = mgr.triggerScenario('medical_emergency', 90, { hospitalName: 'GH Pollachi' });
  assert.ok(medCall);
  const medRes = mgr.respondToCall('divert_hospital', 94);
  assert.equal(medRes?.acceptMedicalEmergency, true);
  assert.equal(medRes?.diversionMode, 'hospital_priority');

  mgr.addLog('DRIVER', 'Requested mobile mechanic unit at Pollachi checkpost.', 110);
  assert.ok(mgr.logs.length >= 3);
});

test('buildPreTripChecks generates 7 inspection points and flags worn brakes, low fuel, and broken mirrors', () => {
  const cond = createDefaultVehicleCondition(55);
  cond.brakes = 38;
  cond.zones.leftMirrorDamaged = true;
  const items = buildPreTripChecks(cond, 14, 52);

  assert.equal(items.length, 7);
  const byId = new Map(items.map((item) => [item.id, item]));
  assert.equal(byId.get('brakes')?.status, 'critical');
  assert.equal(byId.get('mirrors')?.status, 'critical');
  assert.equal(byId.get('fuel')?.status, 'critical');
});

test('Vehicle documents compliance, renewal, interstate upgrade, and progress sanitization work cleanly', () => {
  const baseProgress = structuredClone(DEFAULT_PROGRESS);
  assert.ok((baseProgress.driverReputation ?? 0) >= 4.0);
  assert.ok(baseProgress.vehicleDocuments);

  const docs = createDefaultVehicleDocuments('TN 38 N 9999');
  docs.insuranceTripsLeft = 0;
  docs.pucTripsLeft = 1;
  const check = evaluateDocumentCompliance(docs, true);
  assert.equal(check.allValid, false);
  assert.ok(check.expiredDocs.includes('Insurance'));
  assert.ok(check.expiredDocs.includes('Interstate Endorsement'));
  assert.ok(check.warningDocs.includes('PUC Emission'));

  const expiredProg = {
    ...baseProgress,
    money: 1000,
    vehicleDocuments: docs,
  };
  const renewed = renewVehicleDocument(expiredProg, 'insurance');
  assert.equal(renewed.ok, true);
  assert.equal(renewed.next.vehicleDocuments?.insuranceTripsLeft, 15);
  assert.equal(renewed.next.money, 1000 - renewed.cost);

  const upgraded = upgradeToInterstatePermit(renewed.next);
  assert.equal(upgraded.ok, true);
  assert.equal(upgraded.next.vehicleDocuments?.permitType, 'Interstate Permit');

  const sanitized = sanitizeLoadedProgress({
    driverReputation: 99,
    preTripInspectionsPassed: 3,
    preTripInspectionsSkipped: 1,
    driverFeedbackLog: ['Smooth braking through ghats!'],
  });
  assert.equal(sanitized.driverReputation, 5);
  assert.equal(sanitized.preTripInspectionsPassed, 3);
  assert.equal(sanitized.preTripInspectionsSkipped, 1);
  assert.equal(sanitized.driverFeedbackLog?.[0], 'Smooth braking through ghats!');
});

test('Seasons, festivals, luggage weight balance, flood drag/hydro-lock, and breakdown recovery behave realistically', () => {
  assert.ok(SEASON_PROFILES.summer.tempOffsetC > SEASON_PROFILES.monsoon.tempOffsetC);
  assert.ok(FESTIVAL_PROFILES.deepavali.passengerSurgeMult > FESTIVAL_PROFILES.none.passengerSurgeMult);
  assert.ok(
    getLuggageCapacityByCategory('setc_long') > getLuggageCapacityByCategory('city_town')
  );

  const summerC = computeAmbientTempC('day', 'sunny', 0) + SEASON_PROFILES.summer.tempOffsetC;
  const winterC = computeAmbientTempC('day', 'sunny', 0) + SEASON_PROFILES.winter.tempOffsetC;
  assert.ok(summerC > winterC + 5);

  const poly = [
    { x: 0, z: 0 },
    { x: 0, z: 100 },
    { x: 100, z: 100 },
  ];
  assert.equal(Math.round(getDistanceFromRoutePolyline(0, 50, poly)), 0);
  assert.equal(Math.round(getDistanceFromRoutePolyline(30, 50, poly)), 30);

  const physics = new BusPhysics();
  physics.state.engineRunning = true;
  physics.setLuggageLoad(650, 'rear');
  assert.equal(physics.state.luggageKg, 650);
  assert.equal(physics.state.luggageBalance, 'rear');

  physics.setFloodWaterDepth(32);
  physics.state.speedKmh = 46;
  physics.setInputs(0.8, 0, false, false, false, false);
  for (let i = 0; i < 40; i++) {
    physics.update(0.05, []);
  }
  assert.equal(physics.state.isStalled, true);
  assert.equal(physics.state.engineRunning, false);

  physics.triggerMechanicalBreakdown();
  assert.equal(physics.state.isStalled, true);
  assert.equal(physics.state.hazardLights, true);
  physics.recoverFromBreakdown(95);
  assert.equal(physics.state.isStalled, false);
  assert.equal(physics.state.hazardLights, false);
  assert.ok(physics.state.engineTempC < 96);
});

test('World map includes school_zone, hospital, and flood_zone facilities', () => {
  const types = new Set(HIGHWAY_FACILITIES.map((f) => f.type));
  assert.equal(types.has('school_zone'), true);
  assert.equal(types.has('hospital'), true);
  assert.equal(types.has('flood_zone'), true);
});

test('Wildlife crossing selector picks rural cattle on village roads and hill wildlife in ghats', () => {
  const rural = pickWildlifeSpecies('village');
  assert.equal(rural.species, 'cattle');
  assert.ok(rural.labelTa.length > 0);

  const hill = pickWildlifeSpecies('hill');
  assert.ok(hill.species === 'elephant' || hill.species === 'spotted_deer');
});

test('Scheduled AI route bus convoy produces staggered lead and trail services along route polyline', () => {
  const stops = [
    { x: 0, z: 0 },
    { x: 0, z: 600 },
    { x: 0, z: 1400 },
  ];
  const convoy = computeRouteConvoySchedule('r_cbe_ooty', stops, 0, 700, 42);
  assert.equal(convoy.length, 2);
  const lead = convoy.find((c) => c.positionRelation === 'ahead');
  const trail = convoy.find((c) => c.positionRelation === 'behind');
  assert.ok(lead && trail);
  assert.equal(lead.offsetMin, -6);
  assert.equal(trail.offsetMin, 9);
  assert.ok(lead.z > 700, 'Leading convoy coach should be ahead on route');
  assert.ok(trail.z < 700, 'Trailing convoy coach should be behind on route');
  assert.ok(lead.distanceMeters > 50);
  assert.ok(trail.distanceMeters > 50);
});

test('Bus model supports reading lights and seat recliners while preserving exactly 2 InstancedMesh objects', () => {
  const setcLivery = BUS_LIVERIES.find((l) => l.busCategory === 'setc_long') || BUS_LIVERIES[0];
  const bus = createCoimbatoreBus(setcLivery);
  bus.setCabinComfortState?.({
    windowsOpen: true,
    curtainsClosed: true,
    acOn: false,
    readingLightsOn: true,
    seatsReclined: true,
  });
  let instancedCount = 0;
  bus.busGroup.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      instancedCount++;
    }
  });
  assert.equal(instancedCount, 2);
});

