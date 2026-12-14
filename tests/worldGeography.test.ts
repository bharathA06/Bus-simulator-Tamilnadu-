import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  BUS_STOPS,
  DAMS_AND_RESERVOIRS,
  ELEVATED_STRUCTURES,
  PEDESTRIAN_FOOTBRIDGES,
  RIVERS_AND_CANALS,
  ROAD_NETWORK,
  TUNNEL_STRUCTURES,
  UNDERPASS_STRUCTURES,
  COASTAL_ZONES,
  ensureGeographyAlignedToCorridors,
  getDrivableSurfaceInfo,
  getGroundTerrainHeight,
  getWaterSurfaceAt,
} from '../src/game/constants';
import { isLotClearOfRoadsAndTerminals } from '../src/game/cityEnvironment';
import { BusPhysics } from '../src/game/busPhysics';

ensureGeographyAlignedToCorridors();

test('Geographical registries cover all TN rivers, coasts, dams, flyovers, underpasses, tunnels, and skywalks', () => {
  assert.ok(RIVERS_AND_CANALS.length >= 12, 'Should define all major TN rivers and canals');
  assert.equal(COASTAL_ZONES.length, 3, 'Should define Chennai Marina, Pamban Strait, and Kanyakumari coasts');
  assert.ok(DAMS_AND_RESERVOIRS.length >= 2, 'Should define Aliyar and Vaigai dams/reservoirs');
  assert.ok(ELEVATED_STRUCTURES.length >= 20, 'Should define river bridges and multi-level flyovers');
  assert.ok(UNDERPASS_STRUCTURES.length >= 2, 'Should define railway and bypass underpasses');
  assert.ok(TUNNEL_STRUCTURES.length >= 3, 'Should define mountain ghat rock tunnels');
  assert.ok(PEDESTRIAN_FOOTBRIDGES.length >= 4, 'Should define urban pedestrian skywalks');
});

test('Rivers, coastal Bay of Bengal/Indian Ocean, and dam reservoirs carve basins while keeping all 43 bus stops dry', () => {
  const noyyalWater = getWaterSurfaceAt(-14400, 2450);
  assert.equal(noyyalWater.isWater, true, 'Noyyal channel at Ukkadam must be water');
  assert.equal(noyyalWater.kind, 'river');
  assert.ok(getGroundTerrainHeight(-14400, 2450) < noyyalWater.waterY - 1.0, 'Noyyal riverbed must carve beneath water plane');

  const trichyCauvery = getWaterSurfaceAt(208000, 14550);
  assert.equal(trichyCauvery.isWater, true, 'Cauvery channel in Trichy must be water');

  const marinaSea = getWaterSurfaceAt(324000, -258000);
  assert.equal(marinaSea.isWater, true, 'Bay of Bengal east of Marina Beach must be ocean water');
  assert.equal(marinaSea.kind, 'ocean');

  const pambanStrait = getWaterSurfaceAt(233700, 162410);
  assert.equal(pambanStrait.isWater, true, 'Pamban Strait beneath sea bridge must be ocean water');

  const kanyakumariSea = getWaterSurfaceAt(82200, 369200);
  assert.equal(kanyakumariSea.isWater, true, 'Indian Ocean south of Kanyakumari cape must be ocean water');

  const vivekanandaRock = getWaterSurfaceAt(82000, 368360);
  assert.equal(vivekanandaRock.isWater, false, 'Vivekananda Rock island south of Kanyakumari must remain dry rock');

  const aliyarDam = DAMS_AND_RESERVOIRS[0];
  const aliyarWater = getWaterSurfaceAt(aliyarDam.reservoirCenterX, aliyarDam.reservoirCenterZ);
  assert.equal(aliyarWater.isWater, true, 'Aliyar reservoir basin must hold elevated dam water');
  assert.equal(
    getWaterSurfaceAt(aliyarDam.viewpointX, aliyarDam.viewpointZ).isWater,
    false,
    'Aliyar viewpoint stays dry outside reservoir'
  );

  for (const stop of BUS_STOPS) {
    const w = getWaterSurfaceAt(stop.x, stop.z);
    assert.equal(w.isWater, false, `Bus stop ${stop.id} (${stop.nameEn}) must remain dry on shore`);
  }
});

test('Multi-level flyovers separate lower ground arterials from elevated viaduct decks', () => {
  // Coimbatore Avinashi Flyover at (-14400, -15600)
  const lowerAvinashi = getDrivableSurfaceInfo(-14400, -15600, 0);
  assert.equal(lowerAvinashi.onElevatedStructure, false, 'Bus at Y=0 drives beneath Avinashi flyover');
  assert.equal(lowerAvinashi.underStructure, true, 'Bus beneath Avinashi flyover detects overhead viaduct');
  assert.equal(lowerAvinashi.overheadKind, 'flyover');
  assert.ok(lowerAvinashi.shadowFactor > 0.5, 'Overhead flyover casts shadow dimming on lower road');
  assert.ok(lowerAvinashi.echoFactor > 0.4, 'Overhead flyover engages acoustic reflection');
  assert.ok(lowerAvinashi.clearanceM >= 5.0, 'Flyover vertical clearance >= 5.0m');

  const upperAvinashi = getDrivableSurfaceInfo(-14400, -15600, 6.1);
  assert.equal(upperAvinashi.onElevatedStructure, true, 'Bus at Y=6.1 rides on top of Avinashi flyover deck');
  assert.equal(upperAvinashi.surfaceKind, 'flyover');
  assert.ok(upperAvinashi.y >= 5.8, 'Upper flyover deck elevation stays above ~5.8m');
  assert.equal(upperAvinashi.underStructure, false, 'Bus atop flyover has open sky above');

  // Neelambur L&T Bypass Flyover at (28800, 0)
  const lowerNeelambur = getDrivableSurfaceInfo(28800, 0, 0);
  const upperNeelambur = getDrivableSurfaceInfo(28800, 0, 6.1);
  assert.equal(lowerNeelambur.onElevatedStructure, false);
  assert.equal(lowerNeelambur.underStructure, true);
  assert.equal(upperNeelambur.onElevatedStructure, true);
  assert.ok(upperNeelambur.y - lowerNeelambur.y >= 5.5);
});

test('Railway underpasses and mountain rock-cut tunnels expose clearance, lighting dimming, and echo factors', () => {
  // Lanka Corner Railway Underpass (-14400, -2600)
  const underLanka = getDrivableSurfaceInfo(-14400, -2600, -2.0);
  assert.ok(underLanka.y < -1.0, 'Sunken underpass roadway dips below surrounding ground');
  assert.equal(underLanka.underStructure, true);
  assert.equal(underLanka.overheadKind, 'rail_overbridge');
  assert.ok(underLanka.clearanceM >= 5.0, 'Railway underpass maintains >= 5.0m bus clearance');
  assert.ok(underLanka.shadowFactor > 0.5 && underLanka.echoFactor > 0.5);

  // Mountain tunnel (aligned to curved corridor by ensureGeographyAlignedToCorridors)
  const nilgiriTunnel = TUNNEL_STRUCTURES[0];
  const insideTunnel = getDrivableSurfaceInfo(nilgiriTunnel.centerX, nilgiriTunnel.centerZ, undefined);
  assert.equal(insideTunnel.underStructure, true);
  assert.equal(insideTunnel.overheadKind, 'tunnel');
  assert.ok(insideTunnel.tunnelFactor > 0.8, 'Inside mountain tunnel triggers full tunnelFactor');
  assert.ok(insideTunnel.shadowFactor > 0.8 && insideTunnel.echoFactor > 0.8);
  assert.ok(insideTunnel.clearanceM >= 5.2);
});

test('isLotClearOfRoadsAndTerminals rejects rivers, oceans, reservoirs, bridges, and tunnel footprints', () => {
  assert.equal(isLotClearOfRoadsAndTerminals(-14400, 2450, 4, 4), false, 'Noyyal river water blocks buildings');
  assert.equal(isLotClearOfRoadsAndTerminals(323500, -258000, 4, 4), false, 'Bay of Bengal sea blocks buildings');
  assert.equal(
    isLotClearOfRoadsAndTerminals(DAMS_AND_RESERVOIRS[0].reservoirCenterX, DAMS_AND_RESERVOIRS[0].reservoirCenterZ, 4, 4),
    false,
    'Aliyar reservoir blocks buildings'
  );
  assert.equal(
    isLotClearOfRoadsAndTerminals(TUNNEL_STRUCTURES[0].centerX, TUNNEL_STRUCTURES[0].centerZ, 4, 4),
    false,
    'Mountain tunnel footprint blocks buildings'
  );
  assert.equal(
    isLotClearOfRoadsAndTerminals(ROAD_NETWORK.verticalX[1] + 32, -5000, 5, 5),
    true,
    'Valid urban off-road plot remains buildable'
  );
});

test('BusPhysics separates upper/lower flyover colliders, detects tunnel enclosure, and computes deep water depth', () => {
  const phys = new BusPhysics();
  phys.reset(-14400, -15600, 0);
  phys.state.engineRunning = true;

  // Guardrail collider perched on upper Avinashi flyover deck (minY ~ 5.95, maxY ~ 9.4)
  const upperDeckGuardrail = {
    minX: -14410,
    maxX: -14390,
    minZ: -15610,
    maxZ: -15590,
    minY: 5.95,
    maxY: 9.4,
    kind: 'barrier',
  };

  // Lower-level bus at ground Y=0 must pass safely underneath without hitting upper guardrail
  const lowerRes = phys.update(0.016, [upperDeckGuardrail]);
  assert.equal(lowerRes.hitObstacle, false, 'Bus underneath flyover must NOT hit upper flyover guardrail collider');
  assert.ok(phys.state.underBridgeFactor > 0.5, 'BusPhysics reports underBridgeFactor under Avinashi flyover');
  assert.ok(phys.state.overheadClearanceM >= 5.0);

  // Upper-level bus positioned atop deck at Y=6.2 must skip lower Y-pier colliders (minY -1..5.4)
  phys.state.y = 6.2;
  const lowerPierCollider = {
    minX: -14402,
    maxX: -14398,
    minZ: -15602,
    maxZ: -15598,
    minY: -1,
    maxY: 5.4,
    kind: 'barrier',
  };
  const pierPassRes = phys.update(0.016, [lowerPierCollider]);
  assert.equal(pierPassRes.hitObstacle, false, 'Bus driving atop flyover must NOT hit lower Y-pier below deck');

  // Inside Nilgiri rock tunnel
  const t0 = TUNNEL_STRUCTURES[0];
  phys.reset(t0.centerX, t0.centerZ, t0.rotY);
  phys.update(0.016, []);
  assert.ok(phys.state.inTunnelFactor > 0.8, 'BusPhysics detects tunnel enclosure inside rock tunnel');
  assert.ok(phys.state.overheadClearanceM >= 5.2);

  // Off-bridge riverbed water immersion on Noyyal centerline between Kuniyamuthur and Ukkadam bridges
  phys.reset(-18000, 2415, 0);
  phys.update(0.016, []);
  assert.equal(phys.state.inDeepWater, true, 'Driving off-bridge into Noyyal riverbed flags inDeepWater');
  assert.ok(phys.state.waterDepthCm >= 50, 'Deep river water updates BusPhysics waterDepthCm');
});
