import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  BUS_LIVERIES,
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_CORRIDORS,
  ROAD_NETWORK,
  ROUTES,
} from '../src/game/constants';
import { buildCoimbatoreCity } from '../src/game/cityEnvironment';
import {
  ALL_FLOWER_SPECIES,
  ALL_GRASS_KINDS,
  ALL_TREE_SPECIES,
  VegetationAnchor,
  VegetationCollider,
  createFallingLeafSystem,
  createVegetationResourcePool,
  getTreeSpeciesWeightsForRegion,
  getVegetationQualityConfig,
  getVegetationRegionAt,
  isVegetationClearOfRoadsAndStructures,
  populateChunkVegetation,
  updateVegetationChunkLOD,
} from '../src/game/vegetationSystem';

test('All 14 3D tree species, 11 grass/ground vegetation types, and 8 flower species build with valid attributes', () => {
  assert.equal(ALL_TREE_SPECIES.length, 14, 'Exactly 14 unique tree varieties required');
  assert.equal(ALL_GRASS_KINDS.length, 11, '10 grass/shrub/tea ground types + natural rocks');
  assert.equal(ALL_FLOWER_SPECIES.length, 8, 'Exactly 8 distinct flower species required');

  const geoms = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  const pool = createVegetationResourcePool(
    (g) => {
      geoms.add(g);
      return g;
    },
    (m) => {
      mats.add(m);
      return m;
    },
    (t) => {
      texs.add(t);
      return t;
    }
  );

  for (const sp of ALL_TREE_SPECIES) {
    const g = pool.treeGeoms[sp];
    assert.ok(g.trunkGeom && g.trunkGeom.attributes.position.count > 12, `${sp} must have 3D trunk geometry`);
    assert.ok(g.canopyGeom.attributes.position.count > 12, `${sp} must have 3D canopy geometry`);
    assert.ok(g.canopyGeom.attributes.color, `${sp} canopy must bake vertex colors/AO`);
    assert.ok(g.lodGeom.attributes.position.count > 6, `${sp} must have LOD geometry`);
    const matsForSp = pool.getTreeMaterials(sp);
    assert.ok(matsForSp.trunkMat && matsForSp.canopyMat && matsForSp.lodMat);
  }

  for (const k of ALL_GRASS_KINDS) {
    const g = pool.grassGeoms[k];
    assert.ok(g.attributes.position.count >= 9, `Grass/ground kind ${k} has valid 3D vertices`);
    assert.ok(g.attributes.color, `Grass/ground kind ${k} bakes vertex AO`);
    assert.ok(pool.getGrassMaterial(k));
  }

  for (const fl of ALL_FLOWER_SPECIES) {
    const g = pool.flowerGeoms[fl];
    assert.ok(g.attributes.position.count >= 18, `Flower ${fl} has valid 3D petals & foliage`);
    assert.ok(g.attributes.color, `Flower ${fl} bakes vibrant petal vertex colors`);
  }

  // Verify proper color spaces on shared textures
  let srgbCount = 0;
  let linearBumpCount = 0;
  texs.forEach((t) => {
    if (t.colorSpace === THREE.SRGBColorSpace) srgbCount++;
    if (t.colorSpace === THREE.NoColorSpace) linearBumpCount++;
  });
  assert.ok(srgbCount >= 9, 'Diffuse bark/foliage/grass/flower textures use SRGBColorSpace');
  assert.ok(linearBumpCount >= 1, 'Vegetation bump map uses NoColorSpace');

  geoms.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  texs.forEach((t) => t.dispose());
});

test('Location-based Tamil Nadu vegetation biome classification returns authentic regional flora', () => {
  assert.equal(getVegetationRegionAt(-14400, -9900), 'coimbatore_urban');
  assert.equal(getVegetationRegionAt(-17994.8, 39000), 'pollachi_agro');
  assert.equal(getVegetationRegionAt(-50995.8, -78003), 'ooty_nilgiris');
  assert.equal(getVegetationRegionAt(-20504.4, -41497.2), 'mettupalayam_foothills');
  assert.equal(getVegetationRegionAt(317995, -259998), 'chennai_coastal');
  assert.equal(getVegetationRegionAt(74000, -34005.2), 'tiruppur_erode');
  assert.equal(getVegetationRegionAt(194005, 42000), 'madurai_trichy_delta');

  const pollachiWeights = new Map(getTreeSpeciesWeightsForRegion('pollachi_agro'));
  assert.ok((pollachiWeights.get('coconut') ?? 0) >= 30 && (pollachiWeights.get('banana') ?? 0) >= 20);

  const ootyWeights = new Map(getTreeSpeciesWeightsForRegion('ooty_nilgiris'));
  assert.ok((ootyWeights.get('pine') ?? 0) >= 25 && (ootyWeights.get('eucalyptus') ?? 0) >= 25);

  const chennaiWeights = new Map(getTreeSpeciesWeightsForRegion('chennai_coastal'));
  assert.ok((chennaiWeights.get('coconut') ?? 0) >= 20 && (chennaiWeights.get('palm') ?? 0) >= 20);
});

test('Road & building clearance keeps asphalt lanes, curved ghats, sidewalks, and all 43 bus stops clear of trees/grass', () => {
  const colliders: VegetationCollider[] = [
    { minX: -14365, maxX: -14345, minZ: -9915, maxZ: -9885, kind: 'building' },
  ];

  // Grid road centerline & urban sidewalk blocked
  assert.equal(isVegetationClearOfRoadsAndStructures(-14400, -9850, 1.5, colliders, false, false), false);
  assert.equal(isVegetationClearOfRoadsAndStructures(-14388, -9900, 1.0, colliders, true, false), false);
  // Inside building footprint blocked
  assert.equal(isVegetationClearOfRoadsAndStructures(-14355, -9900, 0.8, colliders, true, false), false);
  // Every single bus stop center blocked
  for (const st of BUS_STOPS) {
    assert.equal(isVegetationClearOfRoadsAndStructures(st.x, st.z, 1.0, colliders, true, false), false);
  }
  // Curved road centerline blocked
  const midCurve = CURVED_ROADS[0].points[Math.floor(CURVED_ROADS[0].points.length / 2)];
  assert.equal(isVegetationClearOfRoadsAndStructures(midCurve.x, midCurve.z, 1.0, colliders, true, false), false);

  // Off-road countryside clear
  assert.equal(
    isVegetationClearOfRoadsAndStructures(ROAD_NETWORK.verticalX[1] + 55, -5000, 2.0, colliders, false, false),
    true
  );
});

test('Chunk vegetation populator populates trees, grass, flowers, gardens, roundabout landscaping & tree trunk colliders', () => {
  const geoms = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  const pool = createVegetationResourcePool(
    (g) => (geoms.add(g), g),
    (m) => (mats.add(m), m),
    (t) => (texs.add(t), t)
  );

  // Choose a chunk containing an intersection/roundabout or temple garden (e.g. Pollachi -17994.8, 39000)
  const cx = Math.floor(-17994.8 / 360);
  const cz = Math.floor(39000 / 360);
  const minX = cx * 360;
  const maxX = minX + 360;
  const minZ = cz * 360;
  const maxZ = minZ + 360;
  const centerX = minX + 180;
  const centerZ = minZ + 180;

  const group = new THREE.Group();
  const colliders: VegetationCollider[] = [];
  const anchors: VegetationAnchor[] = [
    { x: centerX + 60, z: centerZ + 60, kind: 'temple', radius: 11 },
    { x: centerX - 70, z: centerZ - 60, kind: 'park', radius: 22 },
  ];

  const qualityHigh = getVegetationQualityConfig('high', 'high', true, 'medium');
  const handle = populateChunkVegetation({
    group,
    minX,
    maxX,
    minZ,
    maxZ,
    centerX,
    centerZ,
    chunkColliders: colliders,
    anchors,
    pool,
    qualityCfg: qualityHigh,
  });

  assert.ok(handle.treeDetails.length >= 2, 'Pollachi chunk spawns multiple distinct 3D tree species');
  assert.ok(handle.grassBatches.length >= 2, 'Chunk populates instanced grass & shrubs');
  assert.ok(handle.flowerBatches.length >= 2, 'Chunk populates instanced 3D flowers around gardens');
  assert.ok(colliders.some((c) => c.kind === 'tree'), 'Off-road tree trunks generate colliders');

  // Verify roundabout landscaping builds inside roundabout chunk
  const rbPt = HIGHWAY_CORRIDORS.flatMap((c) => c.points).find((p) => p.isRoundabout)!;
  const rCx = Math.floor(rbPt.x / 360);
  const rCz = Math.floor(rbPt.z / 360);
  const rGroup = new THREE.Group();
  const rbHandle = populateChunkVegetation({
    group: rGroup,
    minX: rCx * 360,
    maxX: (rCx + 1) * 360,
    minZ: rCz * 360,
    maxZ: (rCz + 1) * 360,
    centerX: (rCx + 0.5) * 360,
    centerZ: (rCz + 0.5) * 360,
    chunkColliders: [],
    anchors: [],
    pool,
    qualityCfg: qualityHigh,
  });
  assert.ok(rbHandle.flowerBatches.length >= 1, 'Roundabout central island builds ornamental flowers');

  // Verify LOD switching + quality scaling updates counts cleanly
  updateVegetationChunkLOD(handle, centerX + 500, centerZ + 500, getVegetationQualityConfig('low', 'low', false, 'off'));
  const totalLodActive = handle.treeDetails.reduce((acc, td) => acc + (td.lodInst?.count ?? 0), 0);
  assert.ok(totalLodActive > 0, 'Distant trees switch cleanly to simplified LOD InstancedMesh');

  geoms.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  texs.forEach((t) => t.dispose());
});

test('Wind, monsoon/summer/winter seasons, wetness, post-rain bloom, falling leaves, and cityEnvironment disposal work cleanly', () => {
  const scene = new THREE.Scene();
  const city = buildCoimbatoreCity(scene, 2);

  city.setGraphicsOptions({
    buildingDetail: 'high',
    reflectionQuality: 'high',
    graphicsQuality: 'ultra',
    particleEffects: true,
    shadowQuality: 'high',
  });
  city.setSeasonAndWeather?.({
    season: 'monsoon',
    weather: 'rain',
    wetness: 0.92,
    rainIntensity: 0.85,
    fogIntensity: 0.35,
    postRainBloom: 0.95,
    isNight: false,
  });
  city.updateEnvironment(2.5, -14394.8, -9900, 480, 0);
  assert.ok(city.getActiveChunkCount() >= 1);

  const colliders = city.getNearbyColliders(-14394.8, -9900);
  assert.ok(colliders.length > 0, 'Gandhipuram spawn chunk has colliders');

  // Direct falling leaves + seasonal atmosphere uniform assertions
  const geoms = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();
  const pool = createVegetationResourcePool(
    (g) => (geoms.add(g), g),
    (m) => (mats.add(m), m),
    (t) => (texs.add(t), t)
  );
  pool.updateAtmosphereState({
    timeSec: 12,
    season: 'summer',
    weather: 'sunny',
    rainIntensity: 0,
    wetness: 0,
    postRainBloom: 0.1,
    fogIntensity: 0,
    isNight: false,
  });
  assert.ok(pool.uniforms.uSummerDry.value > 0.5 && pool.uniforms.uMonsoonLush.value < 0.2);

  pool.updateAtmosphereState({
    timeSec: 14,
    season: 'monsoon',
    weather: 'thunderstorm',
    rainIntensity: 1.0,
    wetness: 0.95,
    postRainBloom: 0.9,
    fogIntensity: 0.5,
    isNight: true,
  });
  assert.equal(pool.uniforms.uMonsoonLush.value, 1.0);
  assert.ok(pool.uniforms.uWetness.value >= 0.9);
  assert.ok(pool.uniforms.uWindStrength.value > 1.5);
  assert.equal(pool.uniforms.uNightFactor.value, 1.0);

  const leafSys = createFallingLeafSystem(scene, pool, 60);
  leafSys.update(0.016, 14, -14394.8, 0, -9900, 0, 0, true, 0.8, 0.8, 0.5);
  assert.equal(leafSys.mesh.visible, true);
  assert.equal(leafSys.mesh.count, 48);
  leafSys.update(0.016, 14, -14394.8, 0, -9900, 0, 0, false, 0, 0.8, 0.5);
  assert.equal(leafSys.mesh.visible, false);

  leafSys.dispose();
  city.dispose();
  geoms.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  texs.forEach((t) => t.dispose());
});

test('Preservation & quality guards: 12 playable buses (no School Bus), 43 stops, 28 routes, and zero backdrop-blur', () => {
  assert.equal(BUS_LIVERIES.length, 12);
  assert.equal(BUS_LIVERIES.some((b) => /school/i.test(b.name + b.id)), false);
  assert.equal(BUS_STOPS.length, 43);
  assert.equal(ROUTES.length, 28);

  const srcDir = path.resolve(process.cwd(), 'src');
  const walkFiles = (dir: string): string[] => {
    let out: string[] = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out = out.concat(walkFiles(full));
      else if (/\.(ts|tsx|css)$/.test(ent.name)) out.push(full);
    }
    return out;
  };
  for (const file of walkFiles(srcDir)) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/backdrop-blur/.test(content), false, `backdrop-blur forbidden in ${file}`);
  }
});
