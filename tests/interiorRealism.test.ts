import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import * as THREE from 'three';
import { BUS_LIVERIES } from '../src/game/constants';
import { createCoimbatoreBus } from '../src/game/proceduralModels';
import {
  createCurtainFabricTexture,
  createDashLeatherStitchTexture,
  createDigitalClockFaceTexture,
  createFastagStickerTexture,
  createHGateCapTexture,
  createRadioHeadUnitTexture,
  createWoodTrimTexture,
} from '../src/game/textures';
import {
  makeAntimacassarCoverGeom,
  makeContouredArmrestGeom,
  makeContouredSeatBackGeom,
  makeContouredSeatCushionGeom,
  makeContouredSeatRearShellGeom,
  makeCurvedBinnacleHoodGeometry,
  makeErgonomicShiftKnobGeometry,
  makeHandStrapLoopGeom,
  makeHelicalPaCordGeometry,
  makePleatedCurtainGeometry,
  makeSculptedDashCowlGeometry,
  makeSculptedDashPadGeometry,
  makeSculptedPassengerGeometries,
  makeSeatSuspensionBellowsGeometry,
  makeShifterBellowsGeometry,
  makeSteelFlaskGeometry,
  makeTubularSeatFrameGeom,
} from '../src/game/busInteriorGeometry';

test('new interior PBR texture generators return valid SRGB color maps and NoColorSpace bump maps', () => {
  const leather = createDashLeatherStitchTexture(1);
  assert.equal(leather.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(leather.bumpMap.colorSpace, THREE.NoColorSpace);

  const curtain = createCurtainFabricTexture(1);
  assert.equal(curtain.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(curtain.bumpMap.colorSpace, THREE.NoColorSpace);

  for (const tex of [
    createWoodTrimTexture(1),
    createHGateCapTexture(1),
    createRadioHeadUnitTexture(1),
    createFastagStickerTexture(1),
    createDigitalClockFaceTexture(1),
  ]) {
    assert.equal(tex.colorSpace, THREE.SRGBColorSpace);
  }
});

test('all sculpted bus interior geometry builders produce valid BufferGeometries with normals and UVs', () => {
  const pax = makeSculptedPassengerGeometries();
  const geometries = [
    makeSculptedDashCowlGeometry(),
    makeSculptedDashPadGeometry(),
    makeCurvedBinnacleHoodGeometry(),
    makeShifterBellowsGeometry(),
    makeErgonomicShiftKnobGeometry(),
    makeSeatSuspensionBellowsGeometry(),
    makeHelicalPaCordGeometry(),
    makeSteelFlaskGeometry(),
    makeContouredSeatCushionGeom(0.75, 0.44),
    makeContouredSeatBackGeom(0.75, 0.74, 0.12),
    makeContouredSeatRearShellGeom(0.75, 0.74),
    makeAntimacassarCoverGeom(0.30),
    makeTubularSeatFrameGeom(0.245),
    makeHandStrapLoopGeom(),
    makeContouredArmrestGeom(),
    makePleatedCurtainGeometry(0.86, 0.26),
    pax.torsoGeom,
    pax.headGeom,
  ];

  for (const geom of geometries) {
    const pos = geom.getAttribute('position');
    const norm = geom.getAttribute('normal');
    const uv = geom.getAttribute('uv');
    assert.ok(pos && pos.count > 12, 'sculpted interior geometry should have rich vertex detail');
    assert.ok(norm && norm.count === pos.count, 'normals must match vertex count');
    assert.ok(uv && uv.count === pos.count, 'UVs must match vertex count');
    geom.dispose();
  }
});

test('all 12 buses use sculpted cockpit/saloon geometry, clear windshield glass, and animated interior details', () => {
  for (const livery of BUS_LIVERIES) {
    const bus = createCoimbatoreBus(livery, 1, false);
    const { busGroup } = bus;

    let extrudeMeshCount = 0;
    let latheMeshCount = 0;
    let tubeMeshCount = 0;
    let hasClearWindshield = false;

    busGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const gType = mesh.geometry?.type;
        if (gType === 'ExtrudeGeometry') extrudeMeshCount += 1;
        if (gType === 'LatheGeometry') latheMeshCount += 1;
        if (gType === 'TubeGeometry') tubeMeshCount += 1;

        const mat = mesh.material as THREE.MeshPhysicalMaterial;
        if (
          mat &&
          mat.transparent &&
          mat.opacity <= 0.2 &&
          mesh.position.z > 4.6 &&
          mesh.position.y > 2.0
        ) {
          hasClearWindshield = true;
        }
      }
    });

    assert.ok(
      extrudeMeshCount >= 5,
      `${livery.id} should use ExtrudeGeometry for sculpted dash cowl, binnacle, and seats (got ${extrudeMeshCount})`
    );
    assert.ok(
      latheMeshCount >= 4,
      `${livery.id} should use LatheGeometry for shifter bellows, knob, air seat skirt, and flask (got ${latheMeshCount})`
    );
    assert.ok(
      tubeMeshCount >= 4,
      `${livery.id} should use TubeGeometry for A-pillar grabs, PA cord, and garland cord (got ${tubeMeshCount})`
    );
    assert.ok(hasClearWindshield, `${livery.id} must use crystal-clear laminated front windshield glass`);

    // Exercise gear shift arm, cab fan rotation, and custom dash accessories cleanly
    bus.updateLivery(livery, { dashAccessoryId: 'brass_idol' });
    bus.updateLivery(livery, { dashAccessoryId: 'digital_clock' });
    bus.setSignalStates?.({
      headlights: true,
      braking: false,
      reverse: false,
      leftSignal: false,
      rightSignal: false,
      gear: '3',
      gearShiftAnim: 0.8,
      engineRunning: true,
      cabinLightOn: true,
      time: 1.5,
    });
  }
});

test('gameEngine frames Garage Interior & Cockpit closeup inside cabin bounds with brighter dome lighting', () => {
  const engineSrc = fs.readFileSync(path.resolve('src/game/gameEngine.ts'), 'utf8');
  assert.ok(
    engineSrc.includes('this.showcaseCockpitCloseup ? 3.24 : -2.55'),
    'Garage interior camera should place cockpit closeup at driver eye z=3.24 and saloon view at rear aisle z=-2.55'
  );
  assert.ok(
    engineSrc.includes('this.cabinLightOn ? 2.45'),
    'Cabin dome lighting intensity should be boosted for natural Three.js r186 distance decay'
  );
});
