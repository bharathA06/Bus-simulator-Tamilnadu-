import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import * as THREE from 'three';
import { BUS_LIVERIES, CAMERA_MODES } from '../src/game/constants';
import { createCoimbatoreBus } from '../src/game/proceduralModels';
import {
  createBusFloorTexture,
  createEmergencyExitSignTexture,
  createInteriorPanelTexture,
  createSeatFabricTexture,
} from '../src/game/textures';

test('all procedural PBR interior texture generators return valid SRGB color/bump maps', () => {
  const floorTex = createBusFloorTexture(1);
  assert.equal(floorTex.map.colorSpace, THREE.SRGBColorSpace);
  assert.ok(floorTex.bumpMap, 'floor texture should provide anti-slip bumpMap');

  const seatTex = createSeatFabricTexture(1);
  assert.equal(seatTex.map.colorSpace, THREE.SRGBColorSpace);
  assert.ok(seatTex.bumpMap, 'seat texture should provide quilted fabric bumpMap');

  const panelTex = createInteriorPanelTexture(1);
  assert.equal(panelTex.map.colorSpace, THREE.SRGBColorSpace);
  assert.ok(panelTex.bumpMap, 'panel texture should provide seam bumpMap');

  const emerTex = createEmergencyExitSignTexture(1);
  assert.equal(emerTex.colorSpace, THREE.SRGBColorSpace);
});

test('all 12 TN bus models have hollow doorways, light ceiling panels, dual lighting, articulated doors, and zero stairwell clipping', () => {
  assert.equal(BUS_LIVERIES.length, 12);

  for (const livery of BUS_LIVERIES) {
    const bus = createCoimbatoreBus(livery, 1, false);
    const { busGroup, cabinLight, rearCabinLight, doorsMesh, cockpitClickables } = bus;

    busGroup.updateMatrixWorld(true);

    // 1. Mobile performance invariant: keep InstancedMesh count === 2
    let instancedMeshCount = 0;
    let hasLightCeiling = false;
    let hasDriverPartition = false;
    const solidSideSkirtsBlockingFrontDoor: string[] = [];

    busGroup.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        instancedMeshCount += 1;
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.color && mesh.position.y > 2.88 && mesh.position.y < 2.95 && mesh.geometry) {
          const lum = 0.299 * mat.color.r + 0.587 * mat.color.g + 0.114 * mat.color.b;
          if (lum > 0.65) hasLightCeiling = true;
        }
        // Verify driver privacy partition behind driver seat
        const box = new THREE.Box3().setFromObject(mesh);
        if (box.min.z <= 2.77 && box.max.z >= 2.71 && box.min.x <= -0.25 && box.max.y >= 1.8) {
          hasDriverPartition = true;
        }
        // Check no lower wall skirt spans straight across the front doorway cutout (x > 1.15, z: 2.24..3.16, y: 0.95..1.65)
        const isDoorLeaf = doorsMesh.children.some((c) => c === mesh || c.children.includes(mesh));
        const isWheelArch = mesh.geometry?.type === 'TorusGeometry';
        if (
          mesh !== doorsMesh &&
          !isDoorLeaf &&
          !isWheelArch &&
          box.max.x > 1.15 &&
          box.min.x < 1.27 &&
          box.min.z < 2.35 &&
          box.max.z > 3.05 &&
          box.min.y < 1.3 &&
          box.max.y > 1.3
        ) {
          solidSideSkirtsBlockingFrontDoor.push(
            `z=[${box.min.z.toFixed(2)}..${box.max.z.toFixed(2)}] y=[${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)}]`
          );
        }
      }
    });

    assert.equal(instancedMeshCount, 2, `${livery.id} must preserve 2 InstancedMesh objects`);
    assert.ok(hasLightCeiling, `${livery.id} must have a light pearl-ivory interior ceiling liner`);
    assert.ok(hasDriverPartition, `${livery.id} must include driver privacy modesty partition`);
    assert.equal(
      solidSideSkirtsBlockingFrontDoor.length,
      0,
      `${livery.id} has lower wall panel obstructing front doorway: ${solidSideSkirtsBlockingFrontDoor.join(', ')}`
    );

    // 2. Dual interior dome lights
    assert.ok(cabinLight, `${livery.id} missing front cabinLight`);
    assert.ok(rearCabinLight, `${livery.id} missing rearCabinLight`);

    // 3. Articulated 2-leaf bi-fold door opens by pivoting leaves, never squashing scale.z
    bus.setDoorOpen(true);
    assert.equal(doorsMesh.scale.z, 1, `${livery.id} articulated door must not squash scale.z`);
    assert.ok(doorsMesh.children.length >= 2, `${livery.id} must have 2 door leaf pivots`);
    const leaf0 = doorsMesh.children[0];
    const leaf1 = doorsMesh.children[1];
    assert.ok(Math.abs(leaf0.rotation.y) > 1.0 && Math.abs(leaf1.rotation.y) > 1.0);
    bus.setDoorOpen(false);
    assert.equal(leaf0.rotation.y, 0);
    assert.equal(leaf1.rotation.y, 0);

    // 4. Sliding window sashes move cleanly without error
    assert.ok(bus.setCabinComfortState, `${livery.id} missing setCabinComfortState`);
    bus.setCabinComfortState({ windowsOpen: true, curtainsClosed: true, acOn: true, readingLightsOn: true, seatsReclined: true });
    bus.setCabinComfortState({ windowsOpen: false, curtainsClosed: false, acOn: false, readingLightsOn: false, seatsReclined: false });

    // 5. Capacity + Grounded Seated & Standing Passenger matrices
    assert.ok(bus.getSeatCapacity && bus.setSeatedPassengerCount, `${livery.id} missing seat methods`);
    const cap = bus.getSeatCapacity();
    assert.ok(cap >= 12, `${livery.id} seat capacity (${cap}) unexpectedly low`);
    bus.setSeatedPassengerCount(cap + 8);
    const paxInst = busGroup.children.find(
      (c) => c.children.length === 2 && (c.children[0] as THREE.InstancedMesh).isInstancedMesh
    );
    assert.ok(paxInst, `${livery.id} passenger group missing`);
    const torsoInst = paxInst.children[0] as THREE.InstancedMesh;
    const headInst = paxInst.children[1] as THREE.InstancedMesh;
    assert.ok(torsoInst.count >= Math.min(cap, 36));
    const mat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    for (let i = 0; i < torsoInst.count; i++) {
      torsoInst.getMatrixAt(i, mat);
      pos.setFromMatrixPosition(mat);
      assert.ok(pos.y >= 1.15 && pos.y <= 2.35, `${livery.id} torso ${i} y=${pos.y.toFixed(2)} out of cabin bounds`);
      headInst.getMatrixAt(i, mat);
      pos.setFromMatrixPosition(mat);
      assert.ok(pos.y >= 1.50 && pos.y <= 2.55, `${livery.id} head ${i} y=${pos.y.toFixed(2)} out of cabin bounds`);
    }

    // 6. Functional cockpit controls
    const actionSet = new Set(cockpitClickables.map((o) => o.userData.cockpitAction));
    for (const req of [
      'ignition',
      'headlights',
      'highBeam',
      'hazard',
      'door',
      'wiperSpeed',
      'cabinLight',
      'dashDimmer',
      'horn',
      'parkingBrake',
      'seatbelt',
      'mirrorAdjust',
      'leftInd',
    ]) {
      assert.ok(actionSet.has(req), `${livery.id} missing clickable cockpit action "${req}"`);
    }
  }
});

test('gameEngine removes green hemisphere ground cast and provides anti-clipped front/mid/rear cabin cameras', () => {
  assert.equal(CAMERA_MODES.length, 8);

  const engineSrc = fs.readFileSync(path.resolve('src/game/gameEngine.ts'), 'utf8');
  assert.equal(engineSrc.includes('0x166534'), false, 'green hemisphere ground tint 0x166534 must be removed');
  assert.ok(engineSrc.includes("'cabin_front'"), 'cabin_front special view should be supported');
  assert.ok(engineSrc.includes("'cabin_rear'"), 'cabin_rear special view should be supported');
  assert.ok(engineSrc.includes('rearCabinLight'), 'updateCabinLightIntensity should update rearCabinLight');

  const hudSrc = fs.readFileSync(path.resolve('src/components/GameHUD.tsx'), 'utf8');
  assert.ok(hudSrc.includes("id: 'cabin_front'"), 'HUD should expose Front Cab view');
  assert.ok(hudSrc.includes("id: 'cabin_rear'"), 'HUD should expose Rear Cab view');
});
