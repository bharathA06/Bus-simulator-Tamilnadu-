import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import * as THREE from 'three';
import {
  BUS_LIVERIES,
  BusCategory,
  ROUTES,
  getBusDesignSpec,
} from '../src/game/constants';
import { BUS_SHOP_SPECS } from '../src/game/gameStore';
import { createCoimbatoreBus } from '../src/game/proceduralModels';
import { BusPhysics } from '../src/game/busPhysics';
import { getCockpitVariantProfile } from '../src/game/textures';
import { busAudio } from '../src/audio/busAudio';

test('Playable fleet, routes, dealership, garage, and depot strictly exclude School Bus', () => {
  for (const liv of BUS_LIVERIES) {
    const joined = `${liv.id} ${liv.name} ${liv.busClass} ${liv.tagline}`.toLowerCase();
    assert.equal(joined.includes('school'), false, `Playable livery ${liv.id} must not be a school bus`);
    assert.notEqual(liv.busCategory as string, 'school_bus');
  }
  for (const spec of BUS_SHOP_SPECS) {
    assert.equal(
      `${spec.liveryId} ${spec.chassisModel}`.toLowerCase().includes('school'),
      false,
      `Playable shop spec ${spec.liveryId} must not be a school bus`
    );
  }
  for (const r of ROUTES) {
    assert.equal(
      `${r.id} ${r.titleEn}`.toLowerCase().includes('school bus'),
      false,
      `Route ${r.id} must not reference a playable school bus`
    );
  }
  for (const uiFile of [
    'src/components/ShopScreen.tsx',
    'src/components/GarageScreen.tsx',
    'src/components/BusDepotScreen.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(uiFile), 'utf8').toLowerCase();
    assert.equal(src.includes('school_bus'), false, `${uiFile} must not expose playable school_bus`);
    assert.equal(src.includes('school bus'), false, `${uiFile} must not expose School Bus UI`);
  }
});

test('Unique bus design system assigns distinct 3D geometry, silhouettes, doors, capacities, and cockpit themes', () => {
  const miniLiv = BUS_LIVERIES.find((l) => l.id === 'tnstc_mini_bus')!;
  const lowFloorLiv = BUS_LIVERIES.find((l) => l.id === 'mtc_low_floor')!;
  const townLiv = BUS_LIVERIES.find((l) => l.id === 'tnstc_town_metro')!;
  const expressLiv = BUS_LIVERIES.find((l) => l.id === 'tnstc_express')!;
  const sleeperLiv = BUS_LIVERIES.find((l) => l.id === 'setc_ac_sleeper')!;
  const luxuryLiv = BUS_LIVERIES.find((l) => l.id === 'private_luxury_volvo')!;

  assert.ok(miniLiv && lowFloorLiv && townLiv && expressLiv && sleeperLiv && luxuryLiv);

  // Design spec metadata differentiation
  const miniDesign = getBusDesignSpec(miniLiv);
  const lowFloorDesign = getBusDesignSpec(lowFloorLiv);
  const luxuryDesign = getBusDesignSpec(luxuryLiv);
  assert.equal(miniDesign.doorConfig, 'single_front');
  assert.equal(lowFloorDesign.doorConfig, 'wide_front_center');
  assert.equal(getBusDesignSpec(townLiv).doorConfig, 'twin_front_rear');
  assert.equal(luxuryDesign.axleConfig, '6x2 Multi-Axle');
  assert.notEqual(miniDesign.fasciaStyle, lowFloorDesign.fasciaStyle);
  assert.notEqual(lowFloorDesign.fasciaStyle, luxuryDesign.fasciaStyle);

  // Build 3D models and verify live geometry dimensions & class features
  const miniBus = createCoimbatoreBus(miniLiv, 1, true);
  const lowFloorBus = createCoimbatoreBus(lowFloorLiv, 1, true);
  const sleeperBus = createCoimbatoreBus(sleeperLiv, 1, true);
  const luxuryBus = createCoimbatoreBus(luxuryLiv, 1, true);

  miniBus.busGroup.updateMatrixWorld(true);
  lowFloorBus.busGroup.updateMatrixWorld(true);
  sleeperBus.busGroup.updateMatrixWorld(true);
  luxuryBus.busGroup.updateMatrixWorld(true);

  const measureBodyZSpan = (group: THREE.Group) => {
    let minZ = Infinity;
    let maxZ = -Infinity;
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.visible) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry?.type === 'ConeGeometry') return;
        let p: THREE.Object3D | null = obj;
        let allVis = true;
        while (p) {
          if (!p.visible) {
            allVis = false;
            break;
          }
          p = p.parent;
        }
        if (!allVis) return;
        const box = new THREE.Box3().setFromObject(obj);
        if (
          Number.isFinite(box.min.z) &&
          Number.isFinite(box.max.z) &&
          box.max.z < 8 &&
          box.min.z > -8 &&
          box.max.z - box.min.z > 0.5
        ) {
          minZ = Math.min(minZ, box.min.z);
          maxZ = Math.max(maxZ, box.max.z);
        }
      }
    });
    return maxZ - minZ;
  };

  const miniSpanZ = measureBodyZSpan(miniBus.busGroup);
  const luxurySpanZ = measureBodyZSpan(luxuryBus.busGroup);
  assert.ok(
    miniSpanZ + 1.5 < luxurySpanZ,
    `Mini shuttle 3D length (${miniSpanZ.toFixed(2)}m) must be noticeably shorter than 13.8m multi-axle luxury coach (${luxurySpanZ.toFixed(2)}m)`
  );

  // Low-floor city bus capacity & standing bay
  assert.equal(miniBus.getSeatCapacity?.(), 18);
  assert.equal(miniBus.allowsStanding?.(), true);
  assert.equal(lowFloorBus.getSeatCapacity?.(), 24);
  assert.equal(lowFloorBus.allowsStanding?.(), true);
  assert.equal(sleeperBus.getSeatCapacity?.(), 12);
  assert.equal(sleeperBus.allowsStanding?.(), false);

  // Sleeper coach double-tier upper + lower berth passengers populate distinct Y levels
  sleeperBus.setSeatedPassengerCount?.(12);
  const paxInst = sleeperBus.busGroup.children.find(
    (c) => c.children.length === 2 && (c.children[0] as THREE.InstancedMesh).isInstancedMesh
  );
  assert.ok(paxInst);
  const torsoInst = paxInst.children[0] as THREE.InstancedMesh;
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  let hasLower = false;
  let hasUpper = false;
  for (let i = 0; i < torsoInst.count; i++) {
    torsoInst.getMatrixAt(i, mat);
    pos.setFromMatrixPosition(mat);
    if (pos.y < 1.5) hasLower = true;
    if (pos.y > 1.75) hasUpper = true;
  }
  assert.ok(hasLower && hasUpper, 'Sleeper coach must seat passengers across both lower and upper berths');

  // Distinct cockpit profiles across classes
  const cockpitIds = new Set(BUS_LIVERIES.map((l) => getCockpitVariantProfile(l.id).id));
  assert.ok(cockpitIds.size >= 7, `Expected >= 7 distinct cockpit variant themes, found ${cockpitIds.size}`);
});

test('Per-class physics tuning differentiates Mini Shuttle, Low-Floor AC, and Heavy Luxury Coach', () => {
  const miniSpec = BUS_SHOP_SPECS.find((s) => s.liveryId === 'tnstc_mini_bus')!;
  const lowFloorSpec = BUS_SHOP_SPECS.find((s) => s.liveryId === 'mtc_low_floor')!;
  const luxSpec = BUS_SHOP_SPECS.find((s) => s.liveryId === 'private_luxury_volvo')!;

  const miniPhys = new BusPhysics();
  miniPhys.reset(-14394.8, -9900, 0);
  miniPhys.setBusSpecs(miniSpec.weightKg, miniSpec.lengthMeters, miniSpec);

  const lowPhys = new BusPhysics();
  lowPhys.reset(-14394.8, -9900, 0);
  lowPhys.setBusSpecs(lowFloorSpec.weightKg, lowFloorSpec.lengthMeters, lowFloorSpec);

  const luxPhys = new BusPhysics();
  luxPhys.reset(-14394.8, -9900, 0);
  luxPhys.setBusSpecs(luxSpec.weightKg, luxSpec.lengthMeters, luxSpec);

  // Low-floor AC coach sits physically lower than luxury / hill coach once suspension settles
  lowPhys.update(0.05);
  luxPhys.update(0.05);
  assert.ok(lowPhys.state.y < luxPhys.state.y, 'Low-floor AC bus chassis height sits lower than luxury coach');

  // Mini Shuttle accelerates briskly off the line & turns tighter than heavy 14.5T Volvo
  miniPhys.toggleIgnition();
  luxPhys.toggleIgnition();
  miniPhys.setInputs(1, 1.0, false);
  luxPhys.setInputs(1, 1.0, false);
  for (let i = 0; i < 36; i++) {
    miniPhys.update(0.05);
    luxPhys.update(0.05);
  }
  assert.ok(
    miniPhys.state.speedKmh > luxPhys.state.speedKmh,
    `6.8T Mini Shuttle (${miniPhys.state.speedKmh.toFixed(1)} km/h) should accelerate quicker off the line than 14.5T Luxury coach (${luxPhys.state.speedKmh.toFixed(1)} km/h)`
  );
  assert.ok(
    Math.abs(miniPhys.state.heading) > Math.abs(luxPhys.state.heading) * 1.15,
    'Short-wheelbase Mini Shuttle turns tighter corner arc than 13.8m Multi-Axle Luxury coach'
  );

  // Audio profiles for all 8 categories initialize cleanly
  const allCats: BusCategory[] = [
    'mini_bus',
    'city_town',
    'low_floor_city',
    'gov_ordinary',
    'gov_express',
    'setc_long',
    'private_operator',
    'hill_bus',
  ];
  for (const cat of allCats) {
    assert.doesNotThrow(() => busAudio.setEngineProfile(cat));
  }
});
