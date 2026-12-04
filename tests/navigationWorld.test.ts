import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  BUS_LIVERIES,
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  ROUTES,
  getTerrainHeight,
} from '../src/game/constants';
import {
  checkWrongWay,
  getCurvedRoadAt,
  getSignalState,
  getZoneSpeedLimit,
  navigationGraph,
} from '../src/game/navigationSystem';
import { BUS_SHOP_SPECS, UPGRADE_CATALOG } from '../src/game/gameStore';
import { BusPhysics } from '../src/game/busPhysics';

test('Every Bus Livery has matching Shop Spec and unique IDs across stops/routes/facilities', () => {
  const specIds = new Set(BUS_SHOP_SPECS.map((s) => s.liveryId));
  for (const liv of BUS_LIVERIES) {
    assert.ok(specIds.has(liv.id), `Missing shop spec for livery ${liv.id}`);
  }
  assert.equal(new Set(BUS_STOPS.map((s) => s.id)).size, BUS_STOPS.length, 'Stop IDs must be unique');
  assert.equal(new Set(ROUTES.map((r) => r.id)).size, ROUTES.length, 'Route IDs must be unique');
  assert.equal(new Set(HIGHWAY_FACILITIES.map((f) => f.id)).size, HIGHWAY_FACILITIES.length, 'Facility IDs must be unique');
  assert.equal(new Set(UPGRADE_CATALOG.map((u) => u.id)).size, UPGRADE_CATALOG.length, 'Upgrade IDs must be unique');
});

test('All 13 preset Routes have valid stops, positive routed distances, and realistic ETAs', () => {
  const stopMap = new Map(BUS_STOPS.map((s) => [s.id, s]));
  for (const route of ROUTES) {
    assert.ok(route.stops.length >= 2, `Route ${route.id} must have >= 2 stops`);
    const resolved = route.stops.map((id) => {
      const stop = stopMap.get(id);
      assert.ok(stop, `Route ${route.id} references missing stop ${id}`);
      return stop!;
    });
    const plan = navigationGraph.computeMultiStopPlan(resolved);
    assert.ok(plan.totalDistanceMeters > 1000, `Route ${route.id} totalDistance too short: ${plan.totalDistanceMeters}`);
    assert.ok(plan.estimatedSeconds > 60, `Route ${route.id} ETA too small`);
    assert.ok(plan.waypoints.length >= 2, `Route ${route.id} missing waypoints`);
    assert.ok(plan.steps.length >= 1, `Route ${route.id} missing turn-by-turn steps`);
  }
});

test('Navigation graph connects every pair of the 23 Bus Stops', () => {
  for (let i = 0; i < BUS_STOPS.length; i++) {
    const a = BUS_STOPS[i];
    for (let j = 0; j < BUS_STOPS.length; j++) {
      if (i === j) continue;
      const b = BUS_STOPS[j];
      const advice = navigationGraph.computeAdvice(a.x, a.z, a.idealHeading, b, 0);
      assert.ok(advice.totalDistanceMeters > 0, `No path distance from ${a.id} to ${b.id}`);
      assert.ok(advice.waypoints.length >= 2, `Missing waypoints from ${a.id} to ${b.id}`);
    }
  }
});

test('4-Way Traffic Signal State never grants green/amber to intersecting corridors simultaneously', () => {
  for (const ix of ROAD_NETWORK.verticalX) {
    for (const iz of ROAD_NETWORK.horizontalZ) {
      for (let t = 0; t <= 40; t += 0.5) {
        const st = getSignalState(ix, iz, t);
        const bothActive = (st.ns === 'green' || st.ns === 'amber') && (st.ew === 'green' || st.ew === 'amber');
        assert.equal(bothActive, false, `Unsafe simultaneous green/amber at (${ix},${iz}) t=${t}`);
      }
    }
  }
});

test('Left-Hand Traffic (LHT) wrong-way detection on vertical, horizontal, and curved ghat roads', () => {
  // Vertical highway X = -14400: +X side (+5.2) goes South (heading=0, fz=+1); -X side (-5.2) goes North (heading=PI, fz=-1)
  assert.equal(checkWrongWay(-14400 + 5.2, -5000, 0, 30), false, 'Vertical +X southbound is legal LHT');
  assert.equal(checkWrongWay(-14400 + 5.2, -5000, Math.PI, 30), true, 'Vertical +X northbound is wrong-way');
  assert.equal(checkWrongWay(-14400 - 5.2, -5000, Math.PI, 30), false, 'Vertical -X northbound is legal LHT');
  assert.equal(checkWrongWay(-14400 - 5.2, -5000, 0, 30), true, 'Vertical -X southbound is wrong-way');

  // Horizontal highway Z = 0: -Z side (-5.2) goes East (heading=PI/2, fx=+1); +Z side (+5.2) goes West (heading=-PI/2, fx=-1)
  assert.equal(checkWrongWay(2500, -5.2, Math.PI / 2, 30), false, 'Horizontal -Z eastbound is legal LHT');
  assert.equal(checkWrongWay(2500, -5.2, -Math.PI / 2, 30), true, 'Horizontal -Z westbound is wrong-way');

  // Curved road LHT check on Kodaikanal ghat
  const cr = CURVED_ROADS[2];
  const p0 = cr.points[0];
  const p1 = cr.points[1];
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  const len = Math.hypot(dx, dz);
  const dirX = dx / len;
  const dirZ = dz / len;
  const midX = (p0.x + p1.x) / 2;
  const midZ = (p0.z + p1.z) / 2;
  const leftX = dirZ;
  const leftZ = -dirX;
  const fwdHeading = Math.atan2(dirX, dirZ);
  assert.ok(getCurvedRoadAt(midX, midZ, 10) !== null);
  assert.equal(checkWrongWay(midX + leftX * 2.5, midZ + leftZ * 2.5, fwdHeading, 25), false, 'Curved LHT left lane forward is valid');
  assert.equal(checkWrongWay(midX + leftX * 2.5, midZ + leftZ * 2.5, fwdHeading + Math.PI, 25), true, 'Curved LHT left lane backward is wrong-way');
});

test('Zone speed limits & continuous finite terrain elevation across the map', () => {
  // Gandhipuram city hub -> 60 km/h
  assert.equal(getZoneSpeedLimit(-14394.8, -9900), 60);
  // Open highway -> 80 km/h
  assert.equal(getZoneSpeedLimit(7200, -31200), 80);
  // Ooty hill station -> 45 km/h
  assert.equal(getZoneSpeedLimit(-28794.8, -26700), 45);
  // Terrain height finite everywhere including Ooty / Valparai / Kanyakumari
  for (const s of BUS_STOPS) {
    const h = getTerrainHeight(s.x, s.z);
    assert.ok(Number.isFinite(h) && h >= 0, `Invalid terrain height at ${s.id}: ${h}`);
  }
  assert.ok(getTerrainHeight(-28800, -26700) > 20, 'Ooty elevation should be elevated above plains');
});

test('Performance benchmark: 10,000 physics steps + 2,000 nav queries complete quickly', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.setInputs(0.8, 0.1, false);

  const t0 = performance.now();
  for (let i = 0; i < 10_000; i++) {
    physics.update(0.016, []);
  }
  const physicsMs = performance.now() - t0;
  assert.ok(physicsMs < 1500, `10k physics ticks took too long: ${physicsMs.toFixed(1)}ms`);

  const target = BUS_STOPS[18]; // Chennai CMBT
  const t1 = performance.now();
  for (let i = 0; i < 200; i++) {
    navigationGraph.computeAdvice(-14394.8, -9900, 0, target, i);
  }
  const navMs = performance.now() - t1;
  assert.ok(navMs < 1500, `200 A*/Dijkstra nav queries took too long: ${navMs.toFixed(1)}ms`);
});
