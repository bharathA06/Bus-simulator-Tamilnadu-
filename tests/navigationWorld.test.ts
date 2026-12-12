import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  BUS_LIVERIES,
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_CORRIDORS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  ROUTES,
  getCorridorSamples,
  getDistrictBiomeAt,
  getTerrainHeight,
} from '../src/game/constants';
import {
  checkWrongWay,
  getCurvedRoadAt,
  getRoadHighwayInfoAt,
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
  assert.equal(BUS_STOPS.length, 43, 'Expected 43 Tamil Nadu & regional bus terminals');
  assert.equal(ROUTES.length, 28, 'Expected 28 preset routes');
  assert.equal(HIGHWAY_CORRIDORS.length, 25, 'Expected 25 statewide highway corridor segments');
  assert.ok(BUS_STOPS.some((s) => s.id === 'stop_cbt_mtp_road'), 'Expected Coimbatore MTP Road Bus Stand');
  assert.ok(BUS_STOPS.some((s) => s.id === 'stop_mysore'), 'Expected Mysore KSRTC Bus Stand');
  assert.ok(BUS_STOPS.some((s) => s.id === 'stop_thanjavur'), 'Expected Thanjavur New Bus Stand');
  assert.ok(ROUTES.some((r) => r.id === 'route_kovai_mtp'), 'Expected Kovai-Mettupalayam route');
  assert.ok(ROUTES.some((r) => r.id === 'route_kovai_pollachi'), 'Expected Kovai-Pollachi route');
  assert.ok(ROUTES.some((r) => r.id === 'route_ooty_mysore'), 'Expected Ooty-Mysore ghat route');
});

test('All 28 preset Routes have valid stops, positive routed distances, and realistic ETAs', () => {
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

test('Major Tamil Nadu & regional intercity routes have authentic real-world km distances', () => {
  const stopMap = new Map(BUS_STOPS.map((s) => [s.id, s]));
  const expectedRangesKm: Array<[string, number, number]> = [
    ['route_kovai_salem', 140, 200],
    ['route_nilgiri_ghat', 65, 118],
    ['route_pollachi_palani', 95, 160],
    ['route_tiruppur_erode', 100, 160],
    ['route_salem_trichy', 120, 185],
    ['route_kovai_madurai', 180, 260],
    ['route_kovai_palakkad', 40, 80],
    ['route_chennai_madurai', 410, 520],
    ['route_madurai_kanyakumari', 210, 290],
    ['route_kovai_erode', 85, 130],
    ['route_kovai_dindigul', 135, 195],
    ['route_kovai_thanjavur', 235, 320],
    ['route_madurai_rameswaram', 150, 215],
    ['route_salem_chennai', 240, 380],
    ['route_erode_tiruppur', 45, 85],
    ['route_trichy_chennai', 280, 385],
    ['route_ooty_mysore', 105, 165],
  ];
  for (const [routeId, minKm, maxKm] of expectedRangesKm) {
    const route = ROUTES.find((r) => r.id === routeId);
    assert.ok(route, `Missing route ${routeId}`);
    const resolved = route!.stops.map((sid) => stopMap.get(sid)!);
    const plan = navigationGraph.computeMultiStopPlan(resolved);
    const km = plan.totalDistanceMeters / 1000;
    assert.ok(
      km >= minKm && km <= maxKm,
      `Route ${routeId} distance ${km.toFixed(1)} km outside expected [${minKm}, ${maxKm}] km`
    );
  }
});

test('Navigation graph connects every pair of the 43 Bus Stops', () => {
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

test('Left-Hand Traffic (LHT) wrong-way detection on grid, ghats, and statewide highway corridors', () => {
  // Vertical highway X = -14400: +X side (+5.2) goes South (heading=0, fz=+1); -X side (-5.2) goes North (heading=PI, fz=-1)
  assert.equal(checkWrongWay(-14400 + 5.2, -5000, 0, 30), false, 'Vertical +X southbound is legal LHT');
  assert.equal(checkWrongWay(-14400 + 5.2, -5000, Math.PI, 30), true, 'Vertical +X northbound is wrong-way');
  assert.equal(checkWrongWay(-14400 - 5.2, -5000, Math.PI, 30), false, 'Vertical -X northbound is legal LHT');
  assert.equal(checkWrongWay(-14400 - 5.2, -5000, 0, 30), true, 'Vertical -X southbound is wrong-way');

  // Horizontal highway Z = 0: -Z side (-5.2) goes East (heading=PI/2, fx=+1); +Z side (+5.2) goes West (heading=-PI/2, fx=-1)
  assert.equal(checkWrongWay(2500, -5.2, Math.PI / 2, 30), false, 'Horizontal -Z eastbound is legal LHT');
  assert.equal(checkWrongWay(2500, -5.2, -Math.PI / 2, 30), true, 'Horizontal -Z westbound is wrong-way');

  // Curved road LHT check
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

  // Statewide NH-544 highway corridor LHT check
  const nhSamples = getCorridorSamples('nh544_cbt_salem');
  const sMid = nhSamples[Math.floor(nhSamples.length * 0.45)];
  const cLeftX = sMid.tz;
  const cLeftZ = -sMid.tx;
  const cFwdHeading = Math.atan2(sMid.tx, sMid.tz);
  assert.equal(
    checkWrongWay(sMid.x + cLeftX * 5.2, sMid.z + cLeftZ * 5.2, cFwdHeading, 60),
    false,
    'NH-544 LHT left carriageway forward must be legal'
  );
  assert.equal(
    checkWrongWay(sMid.x + cLeftX * 5.2, sMid.z + cLeftZ * 5.2, cFwdHeading + Math.PI, 60),
    true,
    'NH-544 LHT left carriageway reverse must trigger wrong-way'
  );
});

test('Zone speed limits, road categories, regional Tamil Nadu biomes, and continuous terrain elevation', () => {
  // Gandhipuram city hub -> 60 km/h
  assert.equal(getZoneSpeedLimit(-14394.8, -9900), 60);
  // Open 6-lane NH-544 highway near Perundurai -> 100 km/h
  const nhPerundurai = getCorridorSamples('nh544_cbt_salem')[Math.floor(getCorridorSamples('nh544_cbt_salem').length * 0.35)];
  assert.equal(getZoneSpeedLimit(nhPerundurai.x, nhPerundurai.z), 100);
  // Ooty hill station -> 45 km/h & ghat elevation descent to Gudalur -> Mysore
  const ootyStop = BUS_STOPS.find((s) => s.id === 'stop_ooty')!;
  const gudalurStop = BUS_STOPS.find((s) => s.id === 'stop_gudalur')!;
  const mysoreStop = BUS_STOPS.find((s) => s.id === 'stop_mysore')!;
  assert.equal(getZoneSpeedLimit(ootyStop.x, ootyStop.z), 45);
  // Biomes cover diverse Tamil Nadu districts
  assert.equal(getDistrictBiomeAt(ootyStop.x, ootyStop.z), 'tea_estates');
  const kkStop = BUS_STOPS.find((s) => s.id === 'stop_kanyakumari')!;
  assert.equal(getDistrictBiomeAt(kkStop.x, kkStop.z), 'coastal_windmills');
  // Terrain height finite everywhere across all 43 bus stops
  for (const s of BUS_STOPS) {
    const h = getTerrainHeight(s.x, s.z);
    assert.ok(Number.isFinite(h) && h >= 0, `Invalid terrain height at ${s.id}: ${h}`);
  }
  const hOoty = getTerrainHeight(ootyStop.x, ootyStop.z);
  const hGudalur = getTerrainHeight(gudalurStop.x, gudalurStop.z);
  const hMysore = getTerrainHeight(mysoreStop.x, mysoreStop.z);
  assert.ok(hOoty > 120, 'Ooty elevation should be well above plains');
  assert.ok(hOoty > hGudalur && hGudalur > hMysore, `Expected Ooty (${hOoty.toFixed(1)}) > Gudalur (${hGudalur.toFixed(1)}) > Mysore (${hMysore.toFixed(1)})`);

  // Road categories & ghat no-overtaking metadata
  const ootyMysoreMid = getCorridorSamples('nh181_ooty_mysore')[Math.floor(getCorridorSamples('nh181_ooty_mysore').length * 0.4)];
  const ghatInfo = getRoadHighwayInfoAt(ootyMysoreMid.x, ootyMysoreMid.z);
  assert.ok(ghatInfo, 'Expected highway info on NH-181 Ooty-Mysore ghat');
  assert.equal(ghatInfo!.roadCategory, 'ghat_mountain');
  assert.equal(ghatInfo!.noOvertaking, true);

  const bypassMid = getCorridorSamples('cbt_lnt_bypass')[Math.floor(getCorridorSamples('cbt_lnt_bypass').length * 0.5)];
  const bypassInfo = getRoadHighwayInfoAt(bypassMid.x, bypassMid.z);
  assert.equal(bypassInfo?.roadCategory, 'bypass');

  const villageMid = getCorridorSamples('kongu_village_pollachi_dharapuram')[Math.floor(getCorridorSamples('kongu_village_pollachi_dharapuram').length * 0.5)];
  const villageInfo = getRoadHighwayInfoAt(villageMid.x, villageMid.z);
  assert.equal(villageInfo?.roadCategory, 'village');
});

test('Highway corridor navigation metadata populates highwayCode, roadCategory, and upcoming town', () => {
  const nhSamples = getCorridorSamples('nh544_cbt_salem');
  const p = nhSamples[Math.floor(nhSamples.length * 0.25)];
  const salemStop = BUS_STOPS.find((s) => s.id === 'stop_salem')!;
  const heading = Math.atan2(p.tx, p.tz);
  const advice = navigationGraph.computeAdvice(p.x + p.tz * 5.2, p.z - p.tx * 5.2, heading, salemStop, 0);
  assert.equal(advice.highwayCode, 'NH-544');
  assert.equal(advice.roadCategory, 'nh_expressway');
  assert.ok(advice.nextTownName && advice.nextTownName.length > 0, 'Expected upcoming town name on NH-544');
  assert.ok((advice.nextTownDistanceMeters ?? 0) > 0, 'Expected positive next town distance on NH-544');
});

test('Performance benchmark: 10,000 physics steps + 200 long-distance statewide nav queries complete quickly', () => {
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

  const target = BUS_STOPS[18]; // Chennai CMBT (~500 km away)
  const t1 = performance.now();
  for (let i = 0; i < 200; i++) {
    navigationGraph.computeAdvice(-14394.8, -9900, 0, target, i);
  }
  const navMs = performance.now() - t1;
  assert.ok(navMs < 1500, `200 A* statewide nav queries took too long: ${navMs.toFixed(1)}ms`);
});
