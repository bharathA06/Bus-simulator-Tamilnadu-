import * as THREE from 'three';
import {
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_CORRIDORS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  WeatherId,
  getDistrictBiomeAt,
  getGroundTerrainHeight,
  getNearestHighwayCorridor,
  getWaterSurfaceAt,
  isInWaterOrStructureZone,
} from './constants';
import { SeasonId } from './controlRoomSystem';
import { GraphicsQuality } from './gameStore';

// ============================================================================
// REGISTRY TYPES & EXPORTS
// ============================================================================

export type TreeSpeciesId =
  | 'coconut'
  | 'banana'
  | 'neem'
  | 'banyan'
  | 'peepal'
  | 'mango'
  | 'tamarind'
  | 'palm'
  | 'rain_tree'
  | 'eucalyptus'
  | 'teak'
  | 'pine'
  | 'flowering_tree'
  | 'roadside_small';

export const ALL_TREE_SPECIES: ReadonlyArray<TreeSpeciesId> = [
  'coconut',
  'banana',
  'neem',
  'banyan',
  'peepal',
  'mango',
  'tamarind',
  'palm',
  'rain_tree',
  'eucalyptus',
  'teak',
  'pine',
  'flowering_tree',
  'roadside_small',
];

export type GrassKindId =
  | 'short_roadside'
  | 'thick_field'
  | 'wild_grass'
  | 'agricultural'
  | 'hill_grass'
  | 'riverbank_reeds'
  | 'house_lawn'
  | 'highway_verge'
  | 'shrub_bush'
  | 'tea_bush'
  | 'natural_rock';

export const ALL_GRASS_KINDS: ReadonlyArray<GrassKindId> = [
  'short_roadside',
  'thick_field',
  'wild_grass',
  'agricultural',
  'hill_grass',
  'riverbank_reeds',
  'house_lawn',
  'highway_verge',
  'shrub_bush',
  'tea_bush',
  'natural_rock',
];

export type FlowerSpeciesId =
  | 'hibiscus'
  | 'jasmine'
  | 'marigold'
  | 'bougainvillea'
  | 'rose'
  | 'sunflower'
  | 'wildflower'
  | 'flowering_bush';

export const ALL_FLOWER_SPECIES: ReadonlyArray<FlowerSpeciesId> = [
  'hibiscus',
  'jasmine',
  'marigold',
  'bougainvillea',
  'rose',
  'sunflower',
  'wildflower',
  'flowering_bush',
];

export type GardenContextId =
  | 'roadside_flower_bed'
  | 'residential_garden'
  | 'public_park'
  | 'bus_terminal_garden'
  | 'temple_garden'
  | 'roundabout_landscaping'
  | 'building_planters';

export type VegetationRegionId =
  | 'coimbatore_urban'
  | 'pollachi_agro'
  | 'ooty_nilgiris'
  | 'mettupalayam_foothills'
  | 'chennai_coastal'
  | 'tiruppur_erode'
  | 'madurai_trichy_delta'
  | 'forest_mountain'
  | 'highway_rural';

export interface VegetationCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  kind?: 'building' | 'barrier' | 'tree' | 'terminal';
}

export interface VegetationAnchor {
  x: number;
  z: number;
  kind: 'temple' | 'shrine' | 'terminal' | 'building' | 'park';
  radius?: number;
}

export interface ChunkVegetationHandle {
  treeDetails: Array<{
    trunkInst: THREE.InstancedMesh | null;
    canopyInst: THREE.InstancedMesh;
    lodInst: THREE.InstancedMesh | null;
    positions: Array<{ x: number; z: number }>;
    fullMatricesTrunk: THREE.Matrix4[];
    fullMatricesCanopy: THREE.Matrix4[];
    fullColorsCanopy: THREE.Color[];
  }>;
  grassBatches: Array<{
    mesh: THREE.InstancedMesh;
    fullCount: number;
    maxDistSq: number;
    chunkCenterX: number;
    chunkCenterZ: number;
    isBushOrRock: boolean;
  }>;
  flowerBatches: Array<{
    mesh: THREE.InstancedMesh;
    fullCount: number;
    maxDistSq: number;
    chunkCenterX: number;
    chunkCenterZ: number;
  }>;
  forestDensityScore: number;
}

export interface VegetationAtmosphereState {
  timeSec: number;
  season: SeasonId;
  weather: WeatherId;
  rainIntensity: number;
  wetness: number;
  postRainBloom: number;
  fogIntensity: number;
  isNight: boolean;
}

export interface VegetationQualityConfig {
  quality: GraphicsQuality;
  buildingDetail: 'low' | 'medium' | 'high';
  particleEffects: boolean;
  castShadows: boolean;
  grassDrawDistM: number;
  flowerDrawDistM: number;
  treeLodDistM: number;
  densityFactor: number;
}

// ============================================================================
// DETERMINISTIC HASH & REGION CLASSIFIER
// ============================================================================

function hash2D(ix: number, iz: number, salt = 0): number {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(salt | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function getVegetationRegionAt(wx: number, wz: number): VegetationRegionId {
  const h = getGroundTerrainHeight(wx, wz);
  const water = getWaterSurfaceAt(wx, wz);
  const distBiome = getDistrictBiomeAt(wx, wz);

  // 1. Chennai Urban & Coastal Marina Strip
  if (wx >= 285000 && wz <= -220000) {
    return 'chennai_coastal';
  }
  if (water.isBeachZone || (water.kind === 'ocean' && Math.abs(water.shoreDistM) < 120)) {
    return 'chennai_coastal';
  }

  // 2. Ooty, Coonoor, Kotagiri, Valparai & Kodaikanal Hills
  if (
    distBiome === 'tea_estates' ||
    (wx <= -31000 && wz <= -52000) ||
    (wx >= 58000 && wx <= 92000 && wz >= 84000 && wz <= 118000)
  ) {
    return 'ooty_nilgiris';
  }

  // 3. Mettupalayam Foothills & Bhavani River Belt
  if (wx >= -29500 && wx <= -10000 && wz >= -51000 && wz <= -27000) {
    return 'mettupalayam_foothills';
  }

  // 4. Mountain Forests (Western Ghats, Valparai, Mudumalai, Elevated Hills > 18m)
  if (distBiome === 'forest_ghat' || h > 18.0) {
    return 'forest_mountain';
  }

  // 5. Pollachi & Anaimalai Coconut/Banana Belt
  if (distBiome === 'coconut_grove' || (wx >= -29000 && wx <= 5000 && wz >= 21000 && wz <= 58000)) {
    return 'pollachi_agro';
  }

  // 6. Tiruppur & Erode Kongu Corridor
  if (distBiome === 'textile_kongu' || (wx >= 16000 && wx <= 95000 && wz >= -48000 && wz <= 8000)) {
    return 'tiruppur_erode';
  }

  // 7. Madurai, Trichy & Thanjavur Cauvery/Vaigai Delta
  if (
    distBiome === 'farmland_delta' ||
    (wx >= 105000 && wx <= 268000 && wz >= 25000 && wz <= 165000)
  ) {
    return 'madurai_trichy_delta';
  }

  // 8. Coimbatore Urban & Suburban Hub
  if (
    wx >= ROAD_NETWORK.gridMinX - 1800 &&
    wx <= ROAD_NETWORK.gridMaxX + 1800 &&
    wz >= ROAD_NETWORK.gridMinZ - 1800 &&
    wz <= ROAD_NETWORK.gridMaxZ + 1800 &&
    Math.hypot(wx + 14400, wz + 9000) < 16000
  ) {
    return 'coimbatore_urban';
  }

  return 'highway_rural';
}

export function getTreeSpeciesWeightsForRegion(region: VegetationRegionId): ReadonlyArray<[TreeSpeciesId, number]> {
  switch (region) {
    case 'coimbatore_urban':
      return [
        ['rain_tree', 20],
        ['neem', 18],
        ['coconut', 16],
        ['flowering_tree', 16],
        ['roadside_small', 14],
        ['peepal', 8],
        ['banyan', 4],
        ['mango', 4],
      ];
    case 'pollachi_agro':
      return [
        ['coconut', 38],
        ['banana', 28],
        ['palm', 10],
        ['mango', 10],
        ['tamarind', 8],
        ['banyan', 3],
        ['neem', 3],
      ];
    case 'ooty_nilgiris':
      return [
        ['pine', 34],
        ['eucalyptus', 32],
        ['teak', 12],
        ['flowering_tree', 10],
        ['roadside_small', 8],
        ['banyan', 4],
      ];
    case 'mettupalayam_foothills':
      return [
        ['coconut', 20],
        ['banana', 16],
        ['tamarind', 15],
        ['teak', 15],
        ['mango', 12],
        ['neem', 10],
        ['banyan', 6],
        ['rain_tree', 6],
      ];
    case 'chennai_coastal':
      return [
        ['coconut', 28],
        ['palm', 24],
        ['rain_tree', 16],
        ['flowering_tree', 14],
        ['roadside_small', 12],
        ['neem', 6],
      ];
    case 'tiruppur_erode':
      return [
        ['neem', 24],
        ['tamarind', 20],
        ['coconut', 16],
        ['palm', 14],
        ['rain_tree', 10],
        ['flowering_tree', 8],
        ['roadside_small', 8],
      ];
    case 'madurai_trichy_delta':
      return [
        ['coconut', 24],
        ['banana', 18],
        ['palm', 14],
        ['peepal', 12],
        ['banyan', 10],
        ['neem', 10],
        ['mango', 6],
        ['tamarind', 6],
      ];
    case 'forest_mountain':
      return [
        ['teak', 28],
        ['eucalyptus', 20],
        ['pine', 18],
        ['banyan', 12],
        ['tamarind', 12],
        ['mango', 6],
        ['flowering_tree', 4],
      ];
    case 'highway_rural':
    default:
      return [
        ['neem', 22],
        ['tamarind', 18],
        ['palm', 16],
        ['coconut', 14],
        ['banyan', 8],
        ['rain_tree', 8],
        ['flowering_tree', 8],
        ['mango', 6],
      ];
  }
}

function pickWeightedTreeSpecies(region: VegetationRegionId, u01: number): TreeSpeciesId {
  const weights = getTreeSpeciesWeightsForRegion(region);
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i][1];
  let cursor = u01 * total;
  for (let i = 0; i < weights.length; i++) {
    cursor -= weights[i][1];
    if (cursor <= 0) return weights[i][0];
  }
  return weights[0][0];
}

// ============================================================================
// GEOMETRY MERGING & PROCEDURAL 3D VEGETATION BUILDERS
// ============================================================================

interface ColoredPart {
  geom: THREE.BufferGeometry;
  colorHex: number;
  topTintHex?: number;
}

function mergeColoredGeometries(parts: ColoredPart[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const expanded: Array<{
    pos: Float32Array;
    norm: Float32Array;
    uv: Float32Array;
    col: Float32Array;
  }> = [];

  const baseCol = new THREE.Color();
  const topCol = new THREE.Color();
  const mixCol = new THREE.Color();

  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const g = part.geom.index ? part.geom.toNonIndexed() : part.geom;
    if (!g.attributes.normal) g.computeVertexNormals();
    const posAttr = g.attributes.position as THREE.BufferAttribute;
    const normAttr = g.attributes.normal as THREE.BufferAttribute;
    const uvAttr = g.attributes.uv as THREE.BufferAttribute | undefined;
    const count = posAttr.count;
    totalVerts += count;

    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      const y = posAttr.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const spanY = Math.max(0.05, maxY - minY);

    baseCol.setHex(part.colorHex);
    topCol.setHex(part.topTintHex ?? part.colorHex);

    const pos = new Float32Array(count * 3);
    const norm = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const col = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      pos[i * 3] = vx;
      pos[i * 3 + 1] = vy;
      pos[i * 3 + 2] = vz;

      norm[i * 3] = normAttr.getX(i);
      norm[i * 3 + 1] = normAttr.getY(i);
      norm[i * 3 + 2] = normAttr.getZ(i);

      uv[i * 2] = uvAttr ? uvAttr.getX(i) : (vx + vz) * 0.25 + 0.5;
      uv[i * 2 + 1] = uvAttr ? uvAttr.getY(i) : (vy - minY) / spanY;

      const tY = Math.max(0, Math.min(1, (vy - minY) / spanY));
      mixCol.copy(baseCol).lerp(topCol, tY);
      // Subtle ambient occlusion near bottom of clusters/stems
      const ao = 0.72 + 0.28 * tY;
      col[i * 3] = mixCol.r * ao;
      col[i * 3 + 1] = mixCol.g * ao;
      col[i * 3 + 2] = mixCol.b * ao;
    }

    expanded.push({ pos, norm, uv, col });
    if (part.geom.index) g.dispose();
    part.geom.dispose();
  }

  const outPos = new Float32Array(totalVerts * 3);
  const outNorm = new Float32Array(totalVerts * 3);
  const outUv = new Float32Array(totalVerts * 2);
  const outCol = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (let i = 0; i < expanded.length; i++) {
    const e = expanded[i];
    const vertCount = e.pos.length / 3;
    outPos.set(e.pos, offset * 3);
    outNorm.set(e.norm, offset * 3);
    outUv.set(e.uv, offset * 2);
    outCol.set(e.col, offset * 3);
    offset += vertCount;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(outNorm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(outCol, 3));
  merged.computeBoundingSphere();
  return merged;
}

function makeCurvedSegmentTube(
  points: THREE.Vector3[],
  rBottom: number,
  rTop: number,
  radialSegments = 7
): THREE.BufferGeometry {
  const segCount = Math.max(1, points.length - 1);
  if (points.length < 2) {
    return new THREE.CylinderGeometry(rTop, rBottom, 0.2, radialSegments);
  }
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const binormal = new THREE.Vector3();

  for (let i = 0; i <= segCount; i++) {
    const p = points[i];
    if (i === 0) {
      tangent.subVectors(points[1], points[0]).normalize();
    } else if (i === segCount) {
      tangent.subVectors(points[segCount], points[segCount - 1]).normalize();
    } else {
      tangent.subVectors(points[i + 1], points[i - 1]).normalize();
    }

    if (Math.abs(tangent.dot(up)) > 0.96) {
      side.set(1, 0, 0);
    } else {
      side.crossVectors(tangent, up).normalize();
    }
    binormal.crossVectors(side, tangent).normalize();

    const t = i / segCount;
    const radius = rBottom + (rTop - rBottom) * t;
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = p.x + (side.x * ca + binormal.x * sa) * radius;
      const vy = p.y + (side.y * ca + binormal.y * sa) * radius;
      const vz = p.z + (side.z * ca + binormal.z * sa) * radius;
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegments, t * 2.5);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < segCount; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function makeArchedFrondGeom(
  length: number,
  width: number,
  droopY: number,
  segments = 6,
  vFold = 0.12
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = t * length;
    const y = Math.sin(t * Math.PI * 0.85) * (length * 0.24) - t * t * droopY;
    const halfW = width * Math.sin(Math.pow(t, 0.72) * Math.PI) * (0.45 + 0.55 * (1 - t * 0.45));
    // 3 vertices across width (left edge, center midrib, right edge) for realistic V-profile!
    positions.push(-halfW, y - halfW * vFold, z);
    positions.push(0, y + 0.04, z);
    positions.push(halfW, y - halfW * vFold, z);
    uvs.push(0, t, 0.5, t, 1, t);
  }

  for (let i = 0; i < segments; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row, next, row + 1, row + 1, next, next + 1);
    indices.push(row + 1, next + 1, row + 2, row + 2, next + 1, next + 2);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function makeOrganicFoliageClusterGeom(
  radius: number,
  squashY: number,
  seed: number
): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n =
      1.0 +
      0.16 * Math.sin(vx * 2.1 + seed) * Math.cos(vz * 2.3 - seed) +
      0.09 * Math.cos(vy * 3.4 + seed * 1.7);
    pos.setXYZ(i, vx * n, vy * squashY * n, vz * n);
  }
  geom.computeVertexNormals();
  return geom;
}

function buildTreeSpeciesGeometries(species: TreeSpeciesId): {
  trunkGeom: THREE.BufferGeometry | null;
  canopyGeom: THREE.BufferGeometry;
  lodGeom: THREE.BufferGeometry;
  trunkRadius: number;
  minSwayY: number;
} {
  const trunkParts: ColoredPart[] = [];
  const canopyParts: ColoredPart[] = [];
  const lodParts: ColoredPart[] = [];

  const addTransformed = (
    target: ColoredPart[],
    geom: THREE.BufferGeometry,
    tx: number,
    ty: number,
    tz: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number,
    colorHex: number,
    topTintHex?: number
  ) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(tx, ty, tz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(sx, sy, sz)
    );
    geom.applyMatrix4(m);
    target.push({ geom, colorHex, topTintHex });
  };

  let trunkRadius = 0.42;
  let minSwayY = 1.6;

  switch (species) {
    case 'coconut': {
      trunkRadius = 0.3;
      minSwayY = 2.8;
      const pts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.28, 2.4, 0.1),
        new THREE.Vector3(0.55, 5.1, 0.18),
        new THREE.Vector3(0.62, 7.8, 0.08),
        new THREE.Vector3(0.45, 10.2, -0.05),
      ];
      trunkParts.push({
        geom: makeCurvedSegmentTube(pts, 0.36, 0.16, 7),
        colorHex: 0x6b5344,
        topTintHex: 0x8b735e,
      });
      // Coconut cluster under crown
      for (let c = 0; c < 5; c++) {
        const a = (c / 5) * Math.PI * 2;
        addTransformed(
          canopyParts,
          new THREE.DodecahedronGeometry(0.22, 0),
          0.45 + Math.cos(a) * 0.28,
          9.85,
          -0.05 + Math.sin(a) * 0.28,
          0,
          a,
          0,
          1,
          1.15,
          1,
          0x4d7c0f,
          0x84cc16
        );
      }
      // 11 arching pinnate fronds in 2 natural tiers
      for (let f = 0; f < 11; f++) {
        const yaw = (f / 11) * Math.PI * 2 + (f % 2) * 0.22;
        const pitch = f < 5 ? -0.34 : f < 9 ? -0.08 : 0.22;
        const fLen = f < 5 ? 3.5 : 3.1;
        addTransformed(
          canopyParts,
          makeArchedFrondGeom(fLen, 1.05, 1.35, 6, 0.24),
          0.45,
          10.25 + (f >= 9 ? 0.18 : 0),
          -0.05,
          pitch,
          yaw,
          0,
          1,
          1,
          1,
          0x1f6b2e,
          0x4da844
        );
      }
      lodParts.push(
        { geom: makeCurvedSegmentTube([pts[0], pts[2], pts[4]], 0.34, 0.18, 5), colorHex: 0x6b5344 },
        {
          geom: (() => {
            const c = new THREE.ConeGeometry(3.2, 1.6, 6);
            c.translate(0.45, 10.2, -0.05);
            return c;
          })(),
          colorHex: 0x2c7d36,
        }
      );
      break;
    }

    case 'palm': {
      trunkRadius = 0.32;
      minSwayY = 3.2;
      const pts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.12, 4.0, 0.08),
        new THREE.Vector3(-0.18, 8.2, 0.12),
        new THREE.Vector3(-0.08, 12.2, 0.04),
      ];
      trunkParts.push({
        geom: makeCurvedSegmentTube(pts, 0.44, 0.2, 7),
        colorHex: 0x4b3b30,
        topTintHex: 0x6d5748,
      });
      // Spiky fan-shaped palmyra fronds
      for (let f = 0; f < 12; f++) {
        const yaw = (f / 12) * Math.PI * 2;
        const tier = f % 3;
        const pitch = tier === 0 ? -0.25 : tier === 1 ? 0.05 : 0.34;
        addTransformed(
          canopyParts,
          makeArchedFrondGeom(2.35, 1.35, 0.55, 4, 0.16),
          -0.08,
          12.15 + tier * 0.18,
          0.04,
          pitch,
          yaw,
          0,
          1,
          1,
          1,
          0x2d6a32,
          0x65a34a
        );
      }
      lodParts.push(
        { geom: makeCurvedSegmentTube([pts[0], pts[3]], 0.42, 0.22, 5), colorHex: 0x4b3b30 },
        {
          geom: (() => {
            const d = new THREE.DodecahedronGeometry(2.1, 0);
            d.scale(1.15, 0.72, 1.15);
            d.translate(-0.08, 12.2, 0.04);
            return d;
          })(),
          colorHex: 0x38783c,
        }
      );
      break;
    }

    case 'banana': {
      trunkRadius = 0.22;
      minSwayY = 0.9;
      const stem = new THREE.CylinderGeometry(0.14, 0.26, 2.45, 7);
      stem.translate(0, 1.22, 0);
      trunkParts.push({ geom: stem, colorHex: 0x4d7c3f, topTintHex: 0x73a950 });

      // Hanging maroon banana flower cone (Vazhaipoo)
      addTransformed(
        canopyParts,
        new THREE.ConeGeometry(0.16, 0.58, 6),
        0.55,
        2.05,
        0.18,
        Math.PI,
        0,
        0.15,
        1,
        1,
        1,
        0x7f1d1d,
        0xbe123c
      );

      for (let l = 0; l < 8; l++) {
        const yaw = (l / 8) * Math.PI * 2 + (l % 2) * 0.18;
        const pitch = -0.35 + (l % 3) * 0.26;
        addTransformed(
          canopyParts,
          makeArchedFrondGeom(2.1, 0.78, 0.95, 5, 0.18),
          0,
          2.35 + (l % 2) * 0.16,
          0,
          pitch,
          yaw,
          0,
          1,
          1,
          1,
          0x2f8533,
          0x6ec34b
        );
      }
      lodParts.push(
        { geom: stem.clone(), colorHex: 0x4d7c3f },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(1.55, 0);
            c.scale(1.1, 0.65, 1.1);
            c.translate(0, 2.7, 0);
            return c;
          })(),
          colorHex: 0x3fa043,
        }
      );
      break;
    }

    case 'neem': {
      trunkRadius = 0.44;
      minSwayY = 2.0;
      const basePts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.1, 1.8, 0),
        new THREE.Vector3(0.05, 3.6, -0.08),
      ];
      trunkParts.push({
        geom: makeCurvedSegmentTube(basePts, 0.44, 0.28, 7),
        colorHex: 0x4a3525,
        topTintHex: 0x5c4331,
      });
      const limbs = [
        [new THREE.Vector3(0.05, 3.3, -0.06), new THREE.Vector3(-1.35, 5.2, 0.95)],
        [new THREE.Vector3(0.05, 3.4, -0.06), new THREE.Vector3(1.45, 5.4, 0.55)],
        [new THREE.Vector3(0.05, 3.5, -0.06), new THREE.Vector3(0.1, 5.6, -1.4)],
      ];
      limbs.forEach((pts, idx) => {
        trunkParts.push({
          geom: makeCurvedSegmentTube(pts, 0.22, 0.09, 5),
          colorHex: 0x4a3525,
        });
        const tip = pts[1];
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(2.05, 0.68, idx * 2.1),
          tip.x,
          tip.y + 0.55,
          tip.z,
          0,
          idx * 1.1,
          0,
          1,
          1,
          1,
          0x1e6029,
          0x489c45
        );
      });
      addTransformed(
        canopyParts,
        makeOrganicFoliageClusterGeom(2.45, 0.72, 4.4),
        0,
        6.25,
        0,
        0,
        0.5,
        0,
        1,
        1,
        1,
        0x226c2d,
        0x52ab4d
      );
      lodParts.push(
        { geom: makeCurvedSegmentTube([basePts[0], basePts[2]], 0.42, 0.25, 5), colorHex: 0x4a3525 },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(3.15, 0);
            c.scale(1.05, 0.76, 1.05);
            c.translate(0, 5.7, 0);
            return c;
          })(),
          colorHex: 0x2e7d34,
        }
      );
      break;
    }

    case 'banyan': {
      trunkRadius = 0.95;
      minSwayY = 2.6;
      const trunk = makeCurvedSegmentTube(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.15, 2.2, 0.05), new THREE.Vector3(0.08, 4.5, 0)],
        0.92,
        0.58,
        8
      );
      trunkParts.push({ geom: trunk, colorHex: 0x5c4636, topTintHex: 0x735b49 });
      const boughs = [
        [0, 4.0, 0, -2.8, 5.6, 1.6],
        [0, 4.1, 0, 2.9, 5.5, 1.4],
        [0, 4.2, 0, -2.2, 5.8, -2.2],
        [0, 4.2, 0, 2.4, 5.7, -2.0],
      ];
      boughs.forEach(([x0, y0, z0, x1, y1, z1], idx) => {
        trunkParts.push({
          geom: makeCurvedSegmentTube(
            [new THREE.Vector3(x0, y0, z0), new THREE.Vector3((x0 + x1) * 0.5, y0 + 0.85, (z0 + z1) * 0.5), new THREE.Vector3(x1, y1, z1)],
            0.34,
            0.14,
            5
          ),
          colorHex: 0x5c4636,
        });
        // Iconic hanging aerial prop roots from wide horizontal boughs!
        const rootLen = y1 - 0.1;
        const propRoot = new THREE.CylinderGeometry(0.06, 0.09, rootLen, 5);
        propRoot.translate(x1 * 0.78, rootLen * 0.5, z1 * 0.78);
        trunkParts.push({ geom: propRoot, colorHex: 0x6b5344 });

        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(2.6, 0.62, idx * 1.9),
          x1,
          y1 + 0.75,
          z1,
          0,
          idx,
          0,
          1.12,
          1,
          1.12,
          0x185226,
          0x3c8c3e
        );
      });
      addTransformed(
        canopyParts,
        makeOrganicFoliageClusterGeom(3.3, 0.58, 9.1),
        0,
        7.4,
        0,
        0,
        0.4,
        0,
        1.1,
        1,
        1.1,
        0x1d622b,
        0x489c45
      );
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 4.5, 0)], 0.88, 0.55, 6), colorHex: 0x5c4636 },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(4.4, 0);
            c.scale(1.15, 0.62, 1.15);
            c.translate(0, 6.6, 0);
            return c;
          })(),
          colorHex: 0x267332,
        }
      );
      break;
    }

    case 'peepal': {
      trunkRadius = 0.55;
      minSwayY = 2.2;
      trunkParts.push({
        geom: makeCurvedSegmentTube(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.15, 2.5, 0.1), new THREE.Vector3(0.05, 5.0, 0)],
          0.56,
          0.3,
          7
        ),
        colorHex: 0x877b70,
        topTintHex: 0xa19589,
      });
      const dirs = [
        [-1.6, 6.2, 1.1],
        [1.7, 6.1, 0.9],
        [0.1, 6.5, -1.7],
        [0, 7.6, 0],
      ];
      dirs.forEach(([cx, cy, cz], idx) => {
        if (idx < 3) {
          trunkParts.push({
            geom: makeCurvedSegmentTube([new THREE.Vector3(0.05, 4.5, 0), new THREE.Vector3(cx * 0.8, cy - 0.5, cz * 0.8)], 0.2, 0.08, 5),
            colorHex: 0x8d8176,
          });
        }
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(idx === 3 ? 2.5 : 2.05, 0.78, idx * 3.1),
          cx,
          cy,
          cz,
          0,
          idx * 0.8,
          0,
          1,
          1,
          1,
          0x24732d,
          0x63b848
        );
      });
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 4.8, 0)], 0.54, 0.28, 5), colorHex: 0x877b70 },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(3.3, 0);
            c.scale(1.05, 0.84, 1.05);
            c.translate(0, 6.6, 0);
            return c;
          })(),
          colorHex: 0x358c3b,
        }
      );
      break;
    }

    case 'mango': {
      trunkRadius = 0.46;
      minSwayY = 2.0;
      trunkParts.push({
        geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 2.0, 0), new THREE.Vector3(0, 3.9, 0)], 0.48, 0.3, 7),
        colorHex: 0x453123,
      });
      const subClusters = [
        [0, 5.4, 0, 2.65],
        [-1.3, 4.7, 0.9, 1.85],
        [1.3, 4.8, -0.8, 1.85],
        [-0.9, 4.9, -1.2, 1.75],
        [1.0, 4.6, 1.2, 1.8],
      ];
      subClusters.forEach(([cx, cy, cz, r], i) => {
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(r, 0.82, i * 1.7),
          cx,
          cy,
          cz,
          0,
          i,
          0,
          1,
          1,
          1,
          0x164e24,
          0x3c8033
        );
      });
      // Golden hanging mangoes subtly peeking out
      for (let m = 0; m < 4; m++) {
        const a = (m / 4) * Math.PI * 2 + 0.4;
        addTransformed(
          canopyParts,
          new THREE.SphereGeometry(0.14, 5, 5),
          Math.cos(a) * 1.9,
          4.15,
          Math.sin(a) * 1.9,
          0,
          0,
          0,
          0.9,
          1.25,
          0.9,
          0xd97706,
          0xfacc15
        );
      }
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 3.8, 0)], 0.46, 0.28, 5), colorHex: 0x453123 },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(3.1, 0);
            c.scale(1.0, 0.88, 1.0);
            c.translate(0, 5.2, 0);
            return c;
          })(),
          colorHex: 0x20612a,
        }
      );
      break;
    }

    case 'tamarind': {
      trunkRadius = 0.52;
      minSwayY = 2.2;
      trunkParts.push({
        geom: makeCurvedSegmentTube(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.22, 2.2, 0.14), new THREE.Vector3(0.12, 4.4, -0.1)],
          0.54,
          0.32,
          7
        ),
        colorHex: 0x3b2a1e,
      });
      const limbs = [
        [-1.8, 5.9, 1.2],
        [1.9, 6.2, 0.7],
        [0.2, 6.3, -1.9],
        [-0.4, 7.2, 0.2],
      ];
      limbs.forEach(([lx, ly, lz], i) => {
        if (i < 3) {
          trunkParts.push({
            geom: makeCurvedSegmentTube([new THREE.Vector3(0.1, 4.1, -0.08), new THREE.Vector3(lx * 0.78, ly - 0.5, lz * 0.78)], 0.22, 0.09, 5),
            colorHex: 0x3b2a1e,
          });
        }
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(2.15, 0.68, i * 2.5),
          lx,
          ly,
          lz,
          0,
          i,
          0,
          1.08,
          1,
          1.08,
          0x2d5c24,
          0x63983b
        );
      });
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 4.3, -0.1)], 0.5, 0.28, 5), colorHex: 0x3b2a1e },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(3.4, 0);
            c.scale(1.08, 0.72, 1.08);
            c.translate(0, 6.3, 0);
            return c;
          })(),
          colorHex: 0x417430,
        }
      );
      break;
    }

    case 'rain_tree': {
      trunkRadius = 0.66;
      minSwayY = 2.4;
      trunkParts.push({
        geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.2, 0), new THREE.Vector3(0.1, 4.1, 0)], 0.68, 0.44, 7),
        colorHex: 0x463427,
      });
      // Iconic wide umbrella canopy of Tamil Nadu highways!
      const spreads = [
        [-2.8, 5.6, 1.8],
        [2.9, 5.8, 1.5],
        [-1.9, 5.9, -2.5],
        [2.2, 5.7, -2.3],
        [0, 6.6, 0],
      ];
      spreads.forEach(([sx, sy, sz], idx) => {
        if (idx < 4) {
          trunkParts.push({
            geom: makeCurvedSegmentTube([new THREE.Vector3(0.08, 3.8, 0), new THREE.Vector3(sx * 0.76, sy - 0.5, sz * 0.76)], 0.26, 0.1, 5),
            colorHex: 0x463427,
          });
        }
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(idx === 4 ? 3.5 : 2.65, 0.44, idx * 2.2),
          sx,
          sy,
          sz,
          0,
          idx,
          0,
          1.15,
          1,
          1.15,
          0x1e6029,
          0x52a644
        );
      });
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 4.1, 0)], 0.65, 0.42, 5), colorHex: 0x463427 },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(4.9, 0);
            c.scale(1.18, 0.42, 1.18);
            c.translate(0, 6.1, 0);
            return c;
          })(),
          colorHex: 0x2e7a34,
        }
      );
      break;
    }

    case 'eucalyptus': {
      trunkRadius = 0.34;
      minSwayY = 3.5;
      const pts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.15, 5.0, -0.1),
        new THREE.Vector3(-0.08, 10.2, 0.14),
        new THREE.Vector3(0.05, 14.5, 0),
      ];
      trunkParts.push({
        geom: makeCurvedSegmentTube(pts, 0.36, 0.14, 7),
        colorHex: 0xb6b0a2,
        topTintHex: 0xd6d1c4,
      });
      const tufts = [
        [0.05, 14.2, 0, 2.1],
        [-1.35, 12.1, 0.85, 1.6],
        [1.4, 11.4, -0.9, 1.6],
        [0.2, 10.1, 1.3, 1.45],
      ];
      tufts.forEach(([tx, ty, tz, r], i) => {
        if (i > 0) {
          trunkParts.push({
            geom: makeCurvedSegmentTube([new THREE.Vector3(0, ty - 1.6, 0), new THREE.Vector3(tx * 0.78, ty - 0.3, tz * 0.78)], 0.12, 0.05, 5),
            colorHex: 0xc2bcb0,
          });
        }
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(r, 1.15, i * 1.9),
          tx,
          ty,
          tz,
          0,
          i,
          0,
          1,
          1,
          1,
          0x3d6d53,
          0x6ca384
        );
      });
      lodParts.push(
        { geom: makeCurvedSegmentTube([pts[0], pts[3]], 0.34, 0.15, 5), colorHex: 0xbcb6a8 },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(2.6, 0);
            c.scale(0.9, 1.55, 0.9);
            c.translate(0, 12.2, 0);
            return c;
          })(),
          colorHex: 0x4c7e62,
        }
      );
      break;
    }

    case 'teak': {
      trunkRadius = 0.42;
      minSwayY = 2.8;
      trunkParts.push({
        geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, 5.2, 0), new THREE.Vector3(0, 9.6, 0.05)], 0.44, 0.18, 7),
        colorHex: 0x5c4a38,
        topTintHex: 0x76604c,
      });
      const tiers = [
        [0, 11.2, 0, 2.25],
        [-1.3, 9.1, 0.9, 1.7],
        [1.4, 8.7, -0.8, 1.75],
        [0.1, 7.8, 1.3, 1.6],
      ];
      tiers.forEach(([cx, cy, cz, r], i) => {
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(r, 0.88, i * 2.4),
          cx,
          cy,
          cz,
          0,
          i,
          0,
          1,
          1,
          1,
          0x1f5927,
          0x4d9240
        );
      });
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 9.5, 0)], 0.42, 0.18, 5), colorHex: 0x5c4a38 },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(2.8, 0);
            c.scale(0.95, 1.25, 0.95);
            c.translate(0, 9.6, 0);
            return c;
          })(),
          colorHex: 0x2f7032,
        }
      );
      break;
    }

    case 'pine': {
      trunkRadius = 0.36;
      minSwayY = 2.4;
      trunkParts.push({
        geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 6.0, 0), new THREE.Vector3(0.05, 12.4, 0)], 0.38, 0.1, 6),
        colorHex: 0x4b2f21,
      });
      // Irregular sculpted multi-bough needle tiers (no single artificial cone!)
      const boughHeights = [4.0, 6.1, 8.2, 10.1, 11.9];
      boughHeights.forEach((by, tierIdx) => {
        const branchCount = Math.max(3, 6 - tierIdx);
        const reach = 2.55 - tierIdx * 0.42;
        for (let b = 0; b < branchCount; b++) {
          const a = (b / branchCount) * Math.PI * 2 + tierIdx * 0.7;
          const bx = Math.cos(a) * reach * 0.58;
          const bz = Math.sin(a) * reach * 0.58;
          addTransformed(
            canopyParts,
            makeOrganicFoliageClusterGeom(reach * 0.56, 0.62, tierIdx * 5 + b),
            bx,
            by,
            bz,
            0.14 * Math.sin(a),
            a,
            -0.14 * Math.cos(a),
            1.15,
            0.9,
            0.95,
            0x144425,
            0x2d713d
          );
        }
      });
      addTransformed(
        canopyParts,
        new THREE.ConeGeometry(0.95, 2.2, 6),
        0.04,
        13.1,
        0,
        0,
        0,
        0,
        1,
        1,
        1,
        0x19532c,
        0x368046
      );
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 12.0, 0)], 0.36, 0.12, 5), colorHex: 0x4b2f21 },
        {
          geom: (() => {
            const c = new THREE.ConeGeometry(2.85, 9.6, 6);
            c.translate(0, 8.6, 0);
            return c;
          })(),
          colorHex: 0x1d5830,
        }
      );
      break;
    }

    case 'flowering_tree': {
      trunkRadius = 0.42;
      minSwayY = 2.0;
      trunkParts.push({
        geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 2.0, 0), new THREE.Vector3(0, 3.8, 0)], 0.42, 0.25, 7),
        colorHex: 0x4d3a2c,
      });
      const limbOffsets = [
        [-1.7, 5.2, 1.1],
        [1.8, 5.3, 0.9],
        [0.1, 5.5, -1.6],
        [0, 6.2, 0],
      ];
      limbOffsets.forEach(([lx, ly, lz], i) => {
        if (i < 3) {
          trunkParts.push({
            geom: makeCurvedSegmentTube([new THREE.Vector3(0, 3.5, 0), new THREE.Vector3(lx * 0.78, ly - 0.4, lz * 0.78)], 0.19, 0.08, 5),
            colorHex: 0x4d3a2c,
          });
        }
        // Green foliage cushion underneath
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(1.9, 0.56, i * 2.1),
          lx,
          ly - 0.15,
          lz,
          0,
          i,
          0,
          1.05,
          1,
          1.05,
          0x246b29,
          0x4c9e40
        );
        // Vibrant Gulmohar crimson-orange & golden blossom puffs atop!
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(1.65, 0.48, i * 3.7 + 1),
          lx * 1.05,
          ly + 0.45,
          lz * 1.05,
          0,
          i + 0.5,
          0,
          1,
          1,
          1,
          0xdc2626,
          0xf97316
        );
      });
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 3.8, 0)], 0.4, 0.24, 5), colorHex: 0x4d3a2c },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(3.2, 0);
            c.scale(1.12, 0.65, 1.12);
            c.translate(0, 5.5, 0);
            return c;
          })(),
          colorHex: 0xea580c,
        }
      );
      break;
    }

    case 'roadside_small':
    default: {
      trunkRadius = 0.26;
      minSwayY = 1.4;
      trunkParts.push({
        geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 1.5, 0), new THREE.Vector3(0, 2.7, 0)], 0.26, 0.14, 6),
        colorHex: 0x543e2d,
      });
      const puffs = [
        [0, 4.0, 0, 1.55],
        [-0.85, 3.55, 0.55, 1.1],
        [0.85, 3.6, -0.55, 1.1],
      ];
      puffs.forEach(([px, py, pz, r], i) => {
        addTransformed(
          canopyParts,
          makeOrganicFoliageClusterGeom(r, 0.85, i * 1.6),
          px,
          py,
          pz,
          0,
          i,
          0,
          1,
          1,
          1,
          0x1e6b2d,
          0x52ad47
        );
      });
      lodParts.push(
        { geom: makeCurvedSegmentTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.7, 0)], 0.24, 0.14, 5), colorHex: 0x543e2d },
        {
          geom: (() => {
            const c = new THREE.DodecahedronGeometry(1.9, 0);
            c.translate(0, 3.9, 0);
            return c;
          })(),
          colorHex: 0x2c7d36,
        }
      );
      break;
    }
  }

  return {
    trunkGeom: trunkParts.length > 0 ? mergeColoredGeometries(trunkParts) : null,
    canopyGeom: mergeColoredGeometries(canopyParts),
    lodGeom: mergeColoredGeometries(lodParts),
    trunkRadius,
    minSwayY,
  };
}

function makeBladeClusterGeom(
  bladeCount: number,
  height: number,
  width: number,
  spread: number,
  baseHex: number,
  tipHex: number,
  archCurve = 0.28
): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  for (let i = 0; i < bladeCount; i++) {
    const a = (i / bladeCount) * Math.PI * 2 + (i % 2) * 0.45;
    const rad = (i % 3) * spread * 0.38;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    const bh = height * (0.76 + (i % 3) * 0.16);
    const lean = archCurve * bh * (0.7 + (i % 2) * 0.5);

    const pos = new Float32Array([
      -width * 0.5, 0, 0,
      width * 0.5, 0, 0,
      -width * 0.34, bh * 0.52, lean * 0.32,
      width * 0.34, bh * 0.52, lean * 0.32,
      0, bh, lean,
    ]);
    const uvs = new Float32Array([
      0, 0,
      1, 0,
      0.15, 0.55,
      0.85, 0.55,
      0.5, 1,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    g.rotateY(a);
    g.translate(bx, 0, bz);
    g.computeVertexNormals();
    parts.push({ geom: g, colorHex: baseHex, topTintHex: tipHex });
  }
  return mergeColoredGeometries(parts);
}

function buildGrassKindGeometry(kind: GrassKindId): THREE.BufferGeometry {
  switch (kind) {
    case 'short_roadside':
      return makeBladeClusterGeom(7, 0.28, 0.08, 0.34, 0x2c5e24, 0x5ca842, 0.18);
    case 'thick_field':
      return makeBladeClusterGeom(10, 0.56, 0.11, 0.46, 0x265c21, 0x62b046, 0.3);
    case 'wild_grass':
      return makeBladeClusterGeom(9, 0.85, 0.11, 0.52, 0x4b5c23, 0xa89b44, 0.42);
    case 'agricultural':
      return makeBladeClusterGeom(10, 0.68, 0.095, 0.36, 0x2a7026, 0x76c743, 0.34);
    case 'hill_grass':
      return makeBladeClusterGeom(9, 0.48, 0.11, 0.44, 0x1e5c2c, 0x4eab53, 0.26);
    case 'riverbank_reeds': {
      const parts: ColoredPart[] = [
        { geom: makeBladeClusterGeom(8, 1.25, 0.11, 0.4, 0x225429, 0x63a64b, 0.38), colorHex: 0x2d6d31, topTintHex: 0x68ab4d },
      ];
      for (let r = 0; r < 2; r++) {
        const tip = new THREE.CylinderGeometry(0.032, 0.038, 0.22, 5);
        tip.translate(r === 0 ? -0.09 : 0.1, 1.15 + r * 0.1, r === 0 ? 0.08 : -0.08);
        parts.push({ geom: tip, colorHex: 0x5b341b, topTintHex: 0x7a4827 });
      }
      return mergeColoredGeometries(parts);
    }
    case 'house_lawn':
      return makeBladeClusterGeom(8, 0.24, 0.085, 0.36, 0x276a29, 0x5bc24d, 0.14);
    case 'highway_verge':
      return makeBladeClusterGeom(8, 0.42, 0.1, 0.44, 0x3b5f24, 0x82a342, 0.25);
    case 'shrub_bush': {
      const parts: ColoredPart[] = [];
      const offsets = [
        [0, 0.48, 0, 0.58],
        [-0.35, 0.34, 0.24, 0.42],
        [0.36, 0.35, -0.22, 0.44],
        [0.12, 0.38, 0.32, 0.38],
      ];
      offsets.forEach(([ox, oy, oz, r], i) => {
        const g = makeOrganicFoliageClusterGeom(r, 0.8, i * 1.4);
        g.translate(ox, oy, oz);
        parts.push({ geom: g, colorHex: 0x1a5422, topTintHex: 0x4a9e42 });
      });
      return mergeColoredGeometries(parts);
    }
    case 'tea_bush': {
      const parts: ColoredPart[] = [];
      const g1 = makeOrganicFoliageClusterGeom(0.92, 0.56, 2.2);
      g1.scale(1.22, 0.85, 1.0);
      g1.translate(0, 0.46, 0);
      const g2 = makeOrganicFoliageClusterGeom(0.68, 0.5, 4.1);
      g2.translate(0.45, 0.44, 0.12);
      parts.push(
        { geom: g1, colorHex: 0x185226, topTintHex: 0x4ca845 },
        { geom: g2, colorHex: 0x1e602b, topTintHex: 0x5ec24e }
      );
      return mergeColoredGeometries(parts);
    }
    case 'natural_rock':
    default: {
      const parts: ColoredPart[] = [];
      const r1 = makeOrganicFoliageClusterGeom(0.85, 0.62, 1.1);
      r1.scale(1.2, 0.78, 0.95);
      r1.translate(0, 0.34, 0);
      const r2 = makeOrganicFoliageClusterGeom(0.52, 0.58, 3.7);
      r2.translate(0.55, 0.22, 0.35);
      parts.push(
        { geom: r1, colorHex: 0x57534e, topTintHex: 0x78716c },
        { geom: r2, colorHex: 0x44403c, topTintHex: 0x67625c }
      );
      return mergeColoredGeometries(parts);
    }
  }
}

function buildFlowerSpeciesGeometry(species: FlowerSpeciesId): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];

  const addBloom = (
    bx: number,
    by: number,
    bz: number,
    petalRadius: number,
    petalHex: number,
    petalTopHex: number,
    centerHex: number,
    petals = 5
  ) => {
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2;
      const g = new THREE.SphereGeometry(petalRadius, 5, 4);
      g.scale(1.0, 0.38, 1.32);
      g.rotateY(a);
      g.translate(bx + Math.sin(a) * petalRadius * 0.75, by, bz + Math.cos(a) * petalRadius * 0.75);
      parts.push({ geom: g, colorHex: petalHex, topTintHex: petalTopHex });
    }
    const c = new THREE.SphereGeometry(petalRadius * 0.45, 5, 4);
    c.translate(bx, by + 0.02, bz);
    parts.push({ geom: c, colorHex: centerHex });
  };

  // Base foliage bush / stems
  if (species === 'sunflower') {
    for (let s = 0; s < 3; s++) {
      const sx = (s - 1) * 0.24;
      const sz = s === 1 ? 0.16 : -0.12;
      const h = 1.15 + (s % 2) * 0.22;
      const stem = new THREE.CylinderGeometry(0.032, 0.045, h, 5);
      stem.translate(sx, h * 0.5, sz);
      parts.push({ geom: stem, colorHex: 0x2c6e29, topTintHex: 0x4ea340 });

      const face = new THREE.CylinderGeometry(0.19, 0.16, 0.06, 9);
      face.rotateX(Math.PI / 2.4);
      face.translate(sx, h + 0.04, sz + 0.05);
      parts.push({ geom: face, colorHex: 0x451a03 });

      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        const pet = new THREE.BoxGeometry(0.08, 0.18, 0.03);
        pet.rotateZ(a);
        pet.rotateX(-0.22);
        pet.translate(sx + Math.sin(a) * 0.2, h + 0.04 + Math.cos(a) * 0.2, sz + 0.04);
        parts.push({ geom: pet, colorHex: 0xeab308, topTintHex: 0xfef08a });
      }
    }
    return mergeColoredGeometries(parts);
  }

  if (species === 'wildflower') {
    parts.push({
      geom: makeBladeClusterGeom(6, 0.32, 0.08, 0.28, 0x265c23, 0x52a341, 0.22),
      colorHex: 0x265c23,
      topTintHex: 0x52a341,
    });
    const hues = [0xfacc15, 0xa855f7, 0xf8fafc, 0xfb7185];
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + 0.3;
      addBloom(Math.cos(a) * 0.18, 0.34 + (f % 2) * 0.08, Math.sin(a) * 0.18, 0.06, hues[f], hues[f], 0xf59e0b, 4);
    }
    return mergeColoredGeometries(parts);
  }

  // Shrub-based 3D flower bushes (hibiscus, jasmine, marigold, bougainvillea, rose, flowering_bush)
  const bushScale = species === 'bougainvillea' ? 1.15 : species === 'hibiscus' || species === 'flowering_bush' ? 0.92 : 0.72;
  const leafBase = makeOrganicFoliageClusterGeom(0.45 * bushScale, 0.78, 1.5);
  leafBase.translate(0, 0.34 * bushScale, 0);
  parts.push({ geom: leafBase, colorHex: 0x1a5422, topTintHex: 0x3b8a39 });

  const specs: Record<
    Exclude<FlowerSpeciesId, 'sunflower' | 'wildflower'>,
    { hex: number; top: number; center: number; count: number; rad: number; pomPom?: boolean }
  > = {
    hibiscus: { hex: 0xdc2626, top: 0xfb7185, center: 0xfef08a, count: 5, rad: 0.11 },
    jasmine: { hex: 0xf1f5f9, top: 0xffffff, center: 0xfef9c3, count: 9, rad: 0.065 },
    marigold: { hex: 0xea580c, top: 0xfacc15, center: 0xd97706, count: 6, rad: 0.11, pomPom: true },
    bougainvillea: { hex: 0xc026d3, top: 0xf472b6, center: 0xfef08a, count: 10, rad: 0.11 },
    rose: { hex: 0xbe123c, top: 0xfb7185, center: 0x9f1239, count: 5, rad: 0.095, pomPom: true },
    flowering_bush: { hex: 0xf97316, top: 0xfef08a, center: 0xdc2626, count: 7, rad: 0.09 },
  };

  const cfg = specs[species];
  for (let i = 0; i < cfg.count; i++) {
    const a = (i / cfg.count) * Math.PI * 2 + i * 0.4;
    const dist = (0.22 + (i % 2) * 0.16) * bushScale;
    const bx = Math.cos(a) * dist;
    const bz = Math.sin(a) * dist;
    const by = (0.42 + (i % 3) * 0.13) * bushScale;
    if (cfg.pomPom) {
      const pom = new THREE.DodecahedronGeometry(cfg.rad, 0);
      pom.translate(bx, by, bz);
      parts.push({ geom: pom, colorHex: cfg.hex, topTintHex: cfg.top });
    } else {
      addBloom(bx, by, bz, cfg.rad, cfg.hex, cfg.top, cfg.center, 5);
    }
  }

  return mergeColoredGeometries(parts);
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (100% COMPATIBLE WITH setupDomShim.ts)
// ============================================================================

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createBarkCanvasTexture(style: 'palm' | 'furrowed' | 'pale' | 'pine' | 'banana'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  if (style === 'palm') {
    ctx.fillStyle = '#8b735b';
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 256; y += 14) {
      ctx.fillStyle = y % 28 === 0 ? 'rgba(42,28,18,0.42)' : 'rgba(214,198,175,0.22)';
      ctx.fillRect(0, y, 128, 4);
    }
  } else if (style === 'pale') {
    ctx.fillStyle = '#cfcac0';
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130,122,110,0.34)' : 'rgba(244,240,232,0.35)';
      ctx.fillRect((i * 23) % 116, (i * 37) % 210, 10, 48);
    }
  } else if (style === 'banana') {
    ctx.fillStyle = '#73a34e';
    ctx.fillRect(0, 0, 128, 256);
    for (let x = 0; x < 128; x += 14) {
      ctx.fillStyle = x % 28 === 0 ? 'rgba(34,76,28,0.28)' : 'rgba(190,230,130,0.22)';
      ctx.fillRect(x, 0, 4, 256);
    }
  } else {
    ctx.fillStyle = style === 'pine' ? '#6c4936' : '#654b38';
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(26,16,10,0.45)' : 'rgba(148,120,94,0.24)';
      ctx.fillRect((i * 19) % 122, (i * 29) % 230, 5, 34);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFoliageCanvasTexture(kind: 'broadleaf' | 'frond' | 'needle' | 'grass' | 'flower'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  if (kind === 'frond') {
    ctx.fillStyle = '#a8d580';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#d9f2b4';
    ctx.fillRect(61, 0, 6, 128);
    ctx.strokeStyle = 'rgba(25,70,22,0.5)';
    ctx.lineWidth = 3;
    for (let y = 8; y < 126; y += 9) {
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(6, y - 6);
      ctx.moveTo(64, y);
      ctx.lineTo(122, y - 6);
      ctx.stroke();
    }
  } else if (kind === 'grass') {
    const grad = ctx.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, '#5a8244');
    grad.addColorStop(0.55, '#a2cc6e');
    grad.addColorStop(1, '#dcf4a4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let x = 8; x < 128; x += 22) {
      ctx.fillRect(x, 0, 3, 128);
    }
  } else if (kind === 'flower') {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.6, '#e2e8f0');
    grad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  } else {
    ctx.fillStyle = kind === 'needle' ? '#92bfa0' : '#b7db94';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 48; i++) {
      const lx = (i * 43 + 11) % 116 + 6;
      const ly = (i * 67 + 17) % 116 + 6;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : i % 2 === 0 ? 'rgba(20,55,20,0.28)' : 'rgba(130,190,80,0.2)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, kind === 'needle' ? 12 : 9, kind === 'needle' ? 3 : 6, (i * 0.8) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createVegetationBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(235,235,235,0.35)' : 'rgba(35,35,35,0.35)';
    ctx.fillRect((i * 29) % 120, (i * 47) % 120, 6, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ============================================================================
// GPU WIND + SEASONAL + WETNESS SHADER PATCHING
// ============================================================================

export interface VegetationResourcePool {
  treeGeoms: Record<TreeSpeciesId, {
    trunkGeom: THREE.BufferGeometry | null;
    canopyGeom: THREE.BufferGeometry;
    lodGeom: THREE.BufferGeometry;
    trunkRadius: number;
    minSwayY: number;
  }>;
  grassGeoms: Record<GrassKindId, THREE.BufferGeometry>;
  flowerGeoms: Record<FlowerSpeciesId, THREE.BufferGeometry>;
  getTreeMaterials: (species: TreeSpeciesId) => {
    trunkMat: THREE.MeshStandardMaterial | null;
    canopyMat: THREE.MeshStandardMaterial;
    lodMat: THREE.MeshStandardMaterial;
  };
  getGrassMaterial: (kind: GrassKindId) => THREE.MeshStandardMaterial;
  flowerMat: THREE.MeshStandardMaterial;
  leafParticleMat: THREE.MeshStandardMaterial;
  leafParticleGeom: THREE.BufferGeometry;
  uniforms: {
    uTime: { value: number };
    uWindStrength: { value: number };
    uWindDir: { value: THREE.Vector2 };
    uWetness: { value: number };
    uRainIntensity: { value: number };
    uMonsoonLush: { value: number };
    uSummerDry: { value: number };
    uWinterCrisp: { value: number };
    uPostRainBloom: { value: number };
    uNightFactor: { value: number };
  };
  updateAtmosphereState: (state: VegetationAtmosphereState) => void;
  dispose: () => void;
}

export function createVegetationResourcePool(
  trackGeom: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  trackTex: <T extends THREE.Texture>(t: T) => T
): VegetationResourcePool {
  const uniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.45 },
    uWindDir: { value: new THREE.Vector2(0.84, 0.54) },
    uWetness: { value: 0 },
    uRainIntensity: { value: 0 },
    uMonsoonLush: { value: 0 },
    uSummerDry: { value: 0.4 },
    uWinterCrisp: { value: 0 },
    uPostRainBloom: { value: 0 },
    uNightFactor: { value: 0 },
  };

  const patchMaterialShader = (
    mat: THREE.MeshStandardMaterial,
    opts: { swayAmp: number; minSwayY: number; isFlower?: boolean; isTrunkOrRock?: boolean }
  ) => {
    mat.customProgramCacheKey = () =>
      `tn_veg_${opts.isTrunkOrRock ? 'solid' : opts.isFlower ? 'flower' : 'foliage'}_${opts.swayAmp.toFixed(2)}_${opts.minSwayY.toFixed(1)}`;

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uWindStrength = uniforms.uWindStrength;
      shader.uniforms.uWindDir = uniforms.uWindDir;
      shader.uniforms.uWetness = uniforms.uWetness;
      shader.uniforms.uRainIntensity = uniforms.uRainIntensity;
      shader.uniforms.uMonsoonLush = uniforms.uMonsoonLush;
      shader.uniforms.uSummerDry = uniforms.uSummerDry;
      shader.uniforms.uWinterCrisp = uniforms.uWinterCrisp;
      shader.uniforms.uPostRainBloom = uniforms.uPostRainBloom;
      shader.uniforms.uNightFactor = uniforms.uNightFactor;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform vec2 uWindDir;
        `
      );

      if (!opts.isTrunkOrRock && opts.swayAmp > 0.001) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          float instSeed = 0.0;
          #ifdef USE_INSTANCING
            instSeed = instanceMatrix[3][0] * 0.13 + instanceMatrix[3][2] * 0.19;
          #endif
          float swayMask = clamp((transformed.y - ${opts.minSwayY.toFixed(2)}) * 0.45, 0.0, 2.8);
          float gust = sin(uTime * 1.45 + instSeed + transformed.x * 0.35 + transformed.z * 0.35);
          float flutter = cos(uTime * 3.1 + instSeed * 1.7 + transformed.y * 1.4) * 0.32;
          float disp = (gust + flutter) * uWindStrength * ${opts.swayAmp.toFixed(3)} * swayMask;
          transformed.x += uWindDir.x * disp;
          transformed.z += uWindDir.y * disp;
          `
        );
      }

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uWetness;
        uniform float uMonsoonLush;
        uniform float uSummerDry;
        uniform float uWinterCrisp;
        uniform float uPostRainBloom;
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        ${
          opts.isTrunkOrRock
            ? `
        diffuseColor.rgb *= mix(1.0, 0.72, uWetness * 0.8);
        `
            : opts.isFlower
              ? `
        vec3 flowerBoost = diffuseColor.rgb * (1.0 + uPostRainBloom * 0.24 + uMonsoonLush * 0.12);
        diffuseColor.rgb = mix(flowerBoost, diffuseColor.rgb * 0.88, uWetness * 0.45);
        `
              : `
        // Monsoon lush emerald boost, Summer warm olive dryness, Winter cool mist tone
        vec3 lushCol = vec3(diffuseColor.r * 0.88, min(1.0, diffuseColor.g * 1.14), diffuseColor.b * 0.90);
        vec3 dryCol = vec3(min(1.0, diffuseColor.r * 1.12), diffuseColor.g * 0.98, diffuseColor.b * 0.78);
        vec3 winterCol = vec3(diffuseColor.r * 0.92, diffuseColor.g * 1.02, min(1.0, diffuseColor.b * 1.08));
        diffuseColor.rgb = mix(diffuseColor.rgb, lushCol, uMonsoonLush * 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, dryCol, uSummerDry * 0.52);
        diffuseColor.rgb = mix(diffuseColor.rgb, winterCol, uWinterCrisp * 0.42);
        diffuseColor.rgb *= mix(1.0, 0.80, uWetness * 0.7);
        `
        }
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, ${opts.isTrunkOrRock ? '0.32' : '0.18'}, uWetness * 0.85);
        `
      );
    };
  };

  // Shared Textures
  const barkPalmTex = trackTex(createBarkCanvasTexture('palm'));
  const barkFurrowTex = trackTex(createBarkCanvasTexture('furrowed'));
  const barkPaleTex = trackTex(createBarkCanvasTexture('pale'));
  const barkPineTex = trackTex(createBarkCanvasTexture('pine'));
  const barkBananaTex = trackTex(createBarkCanvasTexture('banana'));

  const leafBroadTex = trackTex(createFoliageCanvasTexture('broadleaf'));
  const leafFrondTex = trackTex(createFoliageCanvasTexture('frond'));
  const leafNeedleTex = trackTex(createFoliageCanvasTexture('needle'));
  const grassTex = trackTex(createFoliageCanvasTexture('grass'));
  const flowerTex = trackTex(createFoliageCanvasTexture('flower'));
  const bumpTex = trackTex(createVegetationBumpTexture());

  const makeTrunkMat = (map: THREE.CanvasTexture) => {
    const m = trackMat(
      new THREE.MeshStandardMaterial({
        map,
        bumpMap: bumpTex,
        bumpScale: 0.08,
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    patchMaterialShader(m, { swayAmp: 0, minSwayY: 0, isTrunkOrRock: true });
    return m;
  };

  const makeCanopyMat = (
    map: THREE.CanvasTexture,
    swayAmp: number,
    minSwayY: number,
    doubleSide = false
  ) => {
    const m = trackMat(
      new THREE.MeshStandardMaterial({
        map,
        bumpMap: bumpTex,
        bumpScale: 0.04,
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.02,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      })
    );
    patchMaterialShader(m, { swayAmp, minSwayY });
    return m;
  };

  const trunkMats = {
    palm: makeTrunkMat(barkPalmTex),
    furrowed: makeTrunkMat(barkFurrowTex),
    pale: makeTrunkMat(barkPaleTex),
    pine: makeTrunkMat(barkPineTex),
    banana: makeTrunkMat(barkBananaTex),
  };

  const canopyBroadMat = makeCanopyMat(leafBroadTex, 0.19, 1.8, false);
  const canopyFrondMat = makeCanopyMat(leafFrondTex, 0.34, 2.5, true);
  const canopyBananaMat = makeCanopyMat(leafFrondTex, 0.25, 1.1, true);
  const canopyNeedleMat = makeCanopyMat(leafNeedleTex, 0.15, 2.5, false);
  const lodCanopyMat = makeCanopyMat(leafBroadTex, 0.08, 3.0, false);

  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  patchMaterialShader(grassMat, { swayAmp: 0.16, minSwayY: 0.05 });

  const bushMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: leafBroadTex,
      bumpMap: bumpTex,
      bumpScale: 0.04,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  patchMaterialShader(bushMat, { swayAmp: 0.09, minSwayY: 0.12 });

  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      bumpMap: bumpTex,
      bumpScale: 0.12,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.04,
    })
  );
  patchMaterialShader(rockMat, { swayAmp: 0, minSwayY: 0, isTrunkOrRock: true });

  const flowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: flowerTex,
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  patchMaterialShader(flowerMat, { swayAmp: 0.14, minSwayY: 0.06, isFlower: true });

  const leafParticleGeom = trackGeom(new THREE.PlaneGeometry(0.18, 0.11));
  const leafParticleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.78,
      side: THREE.DoubleSide,
    })
  );

  // Build & track all 14 tree geometries, 11 grass/ground geometries, 8 flower geometries
  const treeGeoms = {} as VegetationResourcePool['treeGeoms'];
  for (let i = 0; i < ALL_TREE_SPECIES.length; i++) {
    const sp = ALL_TREE_SPECIES[i];
    const built = buildTreeSpeciesGeometries(sp);
    if (built.trunkGeom) trackGeom(built.trunkGeom);
    trackGeom(built.canopyGeom);
    trackGeom(built.lodGeom);
    treeGeoms[sp] = built;
  }

  const grassGeoms = {} as VegetationResourcePool['grassGeoms'];
  for (let i = 0; i < ALL_GRASS_KINDS.length; i++) {
    const k = ALL_GRASS_KINDS[i];
    grassGeoms[k] = trackGeom(buildGrassKindGeometry(k));
  }

  const flowerGeoms = {} as VegetationResourcePool['flowerGeoms'];
  for (let i = 0; i < ALL_FLOWER_SPECIES.length; i++) {
    const f = ALL_FLOWER_SPECIES[i];
    flowerGeoms[f] = trackGeom(buildFlowerSpeciesGeometry(f));
  }

  const getTreeMaterials = (species: TreeSpeciesId) => {
    const trunkMat =
      species === 'coconut' || species === 'palm'
        ? trunkMats.palm
        : species === 'eucalyptus' || species === 'peepal'
          ? trunkMats.pale
          : species === 'pine'
            ? trunkMats.pine
            : species === 'banana'
              ? trunkMats.banana
              : trunkMats.furrowed;

    const canopyMat =
      species === 'coconut' || species === 'palm'
        ? canopyFrondMat
        : species === 'banana'
          ? canopyBananaMat
          : species === 'pine' || species === 'eucalyptus'
            ? canopyNeedleMat
            : canopyBroadMat;

    return {
      trunkMat,
      canopyMat,
      lodMat: lodCanopyMat,
    };
  };

  const getGrassMaterial = (kind: GrassKindId) => {
    if (kind === 'natural_rock') return rockMat;
    if (kind === 'shrub_bush' || kind === 'tea_bush') return bushMat;
    return grassMat;
  };

  const updateAtmosphereState = (state: VegetationAtmosphereState) => {
    uniforms.uTime.value = state.timeSec;
    const baseWind =
      state.weather === 'thunderstorm'
        ? 1.65
        : state.weather === 'rain'
          ? 1.15
          : state.weather === 'fog'
            ? 0.35
            : state.weather === 'cloudy'
              ? 0.65
              : 0.45;
    const seasonWind = state.season === 'monsoon' ? 1.25 : state.season === 'winter' ? 0.82 : 1.0;
    uniforms.uWindStrength.value = baseWind * seasonWind;

    const angle = 0.55 + Math.sin(state.timeSec * 0.08) * 0.38;
    uniforms.uWindDir.value.set(Math.cos(angle), Math.sin(angle));

    uniforms.uWetness.value = Math.max(0, Math.min(1, state.wetness));
    uniforms.uRainIntensity.value = Math.max(0, Math.min(1, state.rainIntensity));
    uniforms.uMonsoonLush.value = state.season === 'monsoon' ? 1.0 : Math.min(0.85, state.postRainBloom * 0.8 + state.wetness * 0.5);
    uniforms.uSummerDry.value = state.season === 'summer' ? Math.max(0.15, 0.78 - state.postRainBloom * 0.55 - state.wetness * 0.5) : 0.0;
    uniforms.uWinterCrisp.value = state.season === 'winter' ? 1.0 : 0.0;
    uniforms.uPostRainBloom.value = Math.max(0, Math.min(1, state.postRainBloom));
    uniforms.uNightFactor.value = state.isNight ? 1.0 : 0.0;
  };

  return {
    treeGeoms,
    grassGeoms,
    flowerGeoms,
    getTreeMaterials,
    getGrassMaterial,
    flowerMat,
    leafParticleMat,
    leafParticleGeom,
    uniforms,
    updateAtmosphereState,
    dispose: () => {
      // Shared resources are tracked & disposed via trackGeom/trackMat/trackTex in cityEnvironment
    },
  };
}

// ============================================================================
// CLEARANCE & PLACEMENT HELPERS
// ============================================================================

export function isVegetationClearOfRoadsAndStructures(
  wx: number,
  wz: number,
  padR: number,
  chunkColliders: ReadonlyArray<VegetationCollider>,
  allowRoadsideVerge = false,
  allowRoundaboutCenter = false
): boolean {
  const roadHalf = ROAD_NETWORK.roadWidth * 0.5;
  const vergeMargin = allowRoadsideVerge ? 1.2 : 4.2;

  // 1. Check Urban/Kongu Trunk Grid Roads + Urban Sidewalks
  if (wz + padR >= ROAD_NETWORK.gridMinZ - 8 && wz - padR <= ROAD_NETWORK.gridMaxZ + 8) {
    for (let i = 0; i < ROAD_NETWORK.verticalX.length; i++) {
      const vx = ROAD_NETWORK.verticalX[i];
      const dx = Math.abs(wx - vx);
      if (dx < roadHalf + vergeMargin + padR) return false;
      // Keep urban paved sidewalks (10.3m..14.3m) clear inside city stops
      if (dx < roadHalf + 4.35 + padR) {
        const isUrbanSidewalk = BUS_STOPS.some(
          (st) => st.environment === 'city' && Math.abs(wx - st.x) < 165 && Math.abs(wz - st.z) < 165
        );
        if (isUrbanSidewalk) return false;
      }
    }
  }
  if (wx + padR >= ROAD_NETWORK.gridMinX - 8 && wx - padR <= ROAD_NETWORK.gridMaxX + 8) {
    for (let i = 0; i < ROAD_NETWORK.horizontalZ.length; i++) {
      const hz = ROAD_NETWORK.horizontalZ[i];
      const dz = Math.abs(wz - hz);
      if (dz < roadHalf + vergeMargin + padR) return false;
      if (dz < roadHalf + 4.35 + padR) {
        const isUrbanSidewalk = BUS_STOPS.some(
          (st) => st.environment === 'city' && Math.abs(wx - st.x) < 165 && Math.abs(wz - st.z) < 165
        );
        if (isUrbanSidewalk) return false;
      }
    }
  }

  // 2. Statewide Intercity Highway Corridors & Roundabouts
  const nearCorr = getNearestHighwayCorridor(wx, wz, 36 + padR);
  if (nearCorr) {
    // Check if inside a roundabout landscaped central island
    let inRoundaboutIsland = false;
    for (let i = 0; i < nearCorr.corridor.points.length; i++) {
      const pt = nearCorr.corridor.points[i];
      if (!pt.isRoundabout) continue;
      const rIn = (pt.roundaboutRadius ?? 32) * 0.42;
      const d = Math.hypot(wx - pt.x, wz - pt.z);
      if (allowRoundaboutCenter && d < rIn * 0.65) {
        inRoundaboutIsland = true;
        break;
      }
      if (d < (pt.roundaboutRadius ?? 32) + vergeMargin + padR) {
        return false;
      }
    }
    if (!inRoundaboutIsland && nearCorr.dist <= nearCorr.corridor.width * 0.5 + vergeMargin + padR) {
      return false;
    }
  }

  // 3. Curved Mountain Hairpin Roads
  for (let i = 0; i < CURVED_ROADS.length; i++) {
    const cr = CURVED_ROADS[i];
    const clearSq = (cr.width * 0.5 + vergeMargin + padR) ** 2;
    for (let j = 0; j < cr.points.length - 1; j++) {
      const a = cr.points[j];
      const b = cr.points[j + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const t = lenSq < 1e-5 ? 0 : Math.max(0, Math.min(1, ((wx - a.x) * abx + (wz - a.z) * abz) / lenSq));
      const dx = wx - (a.x + abx * t);
      const dz = wz - (a.z + abz * t);
      if (dx * dx + dz * dz < clearSq) return false;
    }
  }

  // 4. Highway Facilities
  for (let i = 0; i < HIGHWAY_FACILITIES.length; i++) {
    const fac = HIGHWAY_FACILITIES[i];
    if (Math.hypot(wx - fac.x, wz - fac.z) < Math.max(18, fac.radius + 3.0) + padR) {
      return false;
    }
  }

  // 5. All 43 Bus Stops (keep passenger bay & stop circle open!)
  for (let i = 0; i < BUS_STOPS.length; i++) {
    const st = BUS_STOPS[i];
    if (Math.hypot(wx - st.x, wz - st.z) < 20 + padR) return false;
  }

  // 6. Water, Bridges, Tunnels, Dam Reservoirs
  if (isInWaterOrStructureZone(wx, wz, padR + 1.4)) {
    return false;
  }

  // 7. Chunk Building / Terminal / Barrier Colliders
  for (let i = 0; i < chunkColliders.length; i++) {
    const c = chunkColliders[i];
    if (c.kind === 'tree') continue;
    // Allow roundabout plants on barrier collider only when explicitly inside roundabout island
    if (allowRoundaboutCenter && c.kind === 'barrier') continue;
    if (
      wx >= c.minX - padR &&
      wx <= c.maxX + padR &&
      wz >= c.minZ - padR &&
      wz <= c.maxZ + padR
    ) {
      return false;
    }
  }

  return true;
}

// ============================================================================
// CHUNK VEGETATION POPULATOR (TREES, GRASS, FLOWERS, GARDENS, FORESTS)
// ============================================================================

export function populateChunkVegetation(params: {
  group: THREE.Group;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  chunkColliders: VegetationCollider[];
  anchors: VegetationAnchor[];
  pool: VegetationResourcePool;
  qualityCfg: VegetationQualityConfig;
}): ChunkVegetationHandle {
  const {
    group,
    minX,
    maxX,
    minZ,
    maxZ,
    centerX,
    centerZ,
    chunkColliders,
    anchors,
    pool,
    qualityCfg,
  } = params;

  const treeTransforms = new Map<TreeSpeciesId, Array<{ wx: number; wz: number; mTrunk: THREE.Matrix4; mCanopy: THREE.Matrix4; cCanopy: THREE.Color }>>();
  const grassTransforms = new Map<GrassKindId, Array<{ m: THREE.Matrix4; c: THREE.Color }>>();
  const flowerTransforms = new Map<FlowerSpeciesId, Array<{ m: THREE.Matrix4; c: THREE.Color }>>();

  const dummy = new THREE.Object3D();
  const colorScratch = new THREE.Color();

  const pushTree = (
    species: TreeSpeciesId,
    wx: number,
    gy: number,
    wz: number,
    scaleXZ: number,
    scaleY: number,
    rotY: number,
    tintHex: number,
    addCollider: boolean
  ) => {
    let arr = treeTransforms.get(species);
    if (!arr) {
      arr = [];
      treeTransforms.set(species, arr);
    }
    const lx = wx - centerX;
    const lz = wz - centerZ;
    // Slightly embed root collar (-0.14m) so sloped hill terrain never exposes floating bases
    dummy.position.set(lx, gy - 0.14, lz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    const mat = dummy.matrix.clone();
    colorScratch.setHex(tintHex);
    arr.push({
      wx,
      wz,
      mTrunk: mat,
      mCanopy: mat,
      cCanopy: colorScratch.clone(),
    });

    if (addCollider) {
      const r = pool.treeGeoms[species].trunkRadius * scaleXZ;
      if (r >= 0.24) {
        chunkColliders.push({
          minX: wx - r,
          maxX: wx + r,
          minZ: wz - r,
          maxZ: wz + r,
          kind: 'tree',
        });
      }
    }
  };

  const pushGrass = (
    kind: GrassKindId,
    wx: number,
    gy: number,
    wz: number,
    sx: number,
    sy: number,
    rotY: number,
    tintHex: number
  ) => {
    let arr = grassTransforms.get(kind);
    if (!arr) {
      arr = [];
      grassTransforms.set(kind, arr);
    }
    dummy.position.set(wx - centerX, gy - 0.04, wz - centerZ);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    colorScratch.setHex(tintHex);
    arr.push({ m: dummy.matrix.clone(), c: colorScratch.clone() });
  };

  const pushFlower = (
    species: FlowerSpeciesId,
    wx: number,
    gy: number,
    wz: number,
    scale: number,
    rotY: number,
    tintHex: number
  ) => {
    let arr = flowerTransforms.get(species);
    if (!arr) {
      arr = [];
      flowerTransforms.set(species, arr);
    }
    dummy.position.set(wx - centerX, gy - 0.03, wz - centerZ);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    colorScratch.setHex(tintHex);
    arr.push({ m: dummy.matrix.clone(), c: colorScratch.clone() });
  };

  const leafTints = [0xffffff, 0xe8f5e0, 0xdcf4d0, 0xf2f7db, 0xd4edd6];
  const flowerTints = [0xffffff, 0xfff1f2, 0xfef9c3, 0xfdf4ff];
  const pickTint = (u: number, palette: number[]) => palette[Math.floor(u * palette.length) % palette.length];

  const chunkRegion = getVegetationRegionAt(centerX, centerZ);
  let forestScore = chunkRegion === 'forest_mountain' || chunkRegion === 'ooty_nilgiris' ? 1.0 : 0.0;

  // --------------------------------------------------------------------------
  // 1. ROUNDABOUT LANDSCAPING & URBAN PARKS / TEMPLE / TERMINAL GARDENS
  // --------------------------------------------------------------------------
  for (let ci = 0; ci < HIGHWAY_CORRIDORS.length; ci++) {
    const corr = HIGHWAY_CORRIDORS[ci];
    for (let pi = 0; pi < corr.points.length; pi++) {
      const pt = corr.points[pi];
      if (!pt.isRoundabout) continue;
      if (pt.x < minX - 40 || pt.x > maxX + 40 || pt.z < minZ - 40 || pt.z > maxZ + 40) continue;

      const rIn = (pt.roundaboutRadius ?? 32) * 0.42;
      if (pt.x >= minX && pt.x < maxX && pt.z >= minZ && pt.z < maxZ) {
        const cy = getGroundTerrainHeight(pt.x, pt.z) + 0.34;
        pushTree('palm', pt.x, cy, pt.z, 0.72, 0.74, hash2D(pt.x, pt.z) * Math.PI * 2, 0xffffff, false);
      }

      const ringCount = 12;
      for (let ri = 0; ri < ringCount; ri++) {
        const ang = (ri / ringCount) * Math.PI * 2;
        const rad = rIn * 0.45;
        const fx = pt.x + Math.cos(ang) * rad;
        const fz = pt.z + Math.sin(ang) * rad;
        if (fx < minX || fx >= maxX || fz < minZ || fz >= maxZ) continue;
        const fy = getGroundTerrainHeight(fx, fz) + 0.32;
        const sp: FlowerSpeciesId = ri % 3 === 0 ? 'marigold' : ri % 3 === 1 ? 'bougainvillea' : 'flowering_bush';
        pushFlower(sp, fx, fy, fz, 1.15, ang, 0xffffff);
        if (ri % 2 === 0) {
          pushGrass('house_lawn', fx * 0.9999 + pt.x * 0.0001, fy, fz, 1.35, 1.0, ang, 0xffffff);
        }
      }
    }
  }

  // Gardens around temples, shrines, bus terminals, buildings & parks
  for (let ai = 0; ai < anchors.length; ai++) {
    const a = anchors[ai];
    if (a.x < minX - 30 || a.x > maxX + 30 || a.z < minZ - 30 || a.z > maxZ + 30) continue;

    if (a.kind === 'temple' || a.kind === 'shrine') {
      // Temple Nandavanam (sacred hibiscus, jasmine, marigold & Peepal/Neem shade)
      const count = a.kind === 'temple' ? 12 : 5;
      const ringR = (a.radius ?? (a.kind === 'temple' ? 13 : 4.2)) + 2.4;
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + 0.25;
        const wx = a.x + Math.cos(ang) * ringR;
        const wz = a.z + Math.sin(ang) * ringR;
        if (wx < minX || wx >= maxX || wz < minZ || wz >= maxZ) continue;
        if (!isVegetationClearOfRoadsAndStructures(wx, wz, 0.9, chunkColliders, true, false)) continue;
        const gy = getGroundTerrainHeight(wx, wz);
        const fsp: FlowerSpeciesId = k % 3 === 0 ? 'marigold' : k % 3 === 1 ? 'jasmine' : 'hibiscus';
        pushFlower(fsp, wx, gy, wz, 1.1, ang, 0xffffff);
        if (k === 0 && a.kind === 'temple') {
          const tx = a.x + Math.cos(ang + 0.3) * (ringR + 3.2);
          const tz = a.z + Math.sin(ang + 0.3) * (ringR + 3.2);
          if (tx >= minX && tx < maxX && tz >= minZ && tz < maxZ && isVegetationClearOfRoadsAndStructures(tx, tz, 2.2, chunkColliders, false, false)) {
            pushTree('peepal', tx, getGroundTerrainHeight(tx, tz), tz, 0.96, 1.0, ang, 0xffffff, true);
          }
        }
      }
    } else if (a.kind === 'terminal') {
      // Bus terminal landscaped planters & entrance palms
      const baseR = (a.radius ?? 18) + 2.5;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + 0.4;
        const wx = a.x + Math.cos(ang) * baseR;
        const wz = a.z + Math.sin(ang) * baseR;
        if (wx < minX || wx >= maxX || wz < minZ || wz >= maxZ) continue;
        if (!isVegetationClearOfRoadsAndStructures(wx, wz, 1.1, chunkColliders, true, false)) continue;
        const gy = getGroundTerrainHeight(wx, wz);
        pushFlower(k % 2 === 0 ? 'bougainvillea' : 'marigold', wx, gy, wz, 1.1, ang, 0xffffff);
        pushGrass('house_lawn', wx + 0.6, gy, wz - 0.6, 1.25, 1.0, ang, 0xffffff);
        if (k % 4 === 0 && isVegetationClearOfRoadsAndStructures(wx, wz, 2.2, chunkColliders, false, false)) {
          pushTree(chunkRegion === 'ooty_nilgiris' ? 'pine' : 'coconut', wx, gy, wz, 0.9, 0.94, ang, 0xffffff, true);
        }
      }
    } else if (a.kind === 'building') {
      // Residential gardens & building planters around houses/shops
      const u = hash2D(Math.round(a.x), Math.round(a.z), 77);
      const r = (a.radius ?? 6.2) + 1.8;
      for (let k = 0; k < 4; k++) {
        const ang = u * Math.PI * 2 + (k * Math.PI) / 2;
        const wx = a.x + Math.cos(ang) * r;
        const wz = a.z + Math.sin(ang) * r;
        if (wx < minX || wx >= maxX || wz < minZ || wz >= maxZ) continue;
        if (!isVegetationClearOfRoadsAndStructures(wx, wz, 0.85, chunkColliders, true, false)) continue;
        const gy = getGroundTerrainHeight(wx, wz);
        if (k === 0) {
          pushGrass('shrub_bush', wx, gy, wz, 0.92, 0.88, ang, 0xffffff);
        } else if (k === 1) {
          const fl: FlowerSpeciesId = u < 0.35 ? 'hibiscus' : u < 0.7 ? 'jasmine' : 'rose';
          pushFlower(fl, wx, gy, wz, 0.95, ang, 0xffffff);
        } else {
          pushGrass('house_lawn', wx, gy, wz, 1.35, 1.05, ang, 0xffffff);
        }
      }
    } else if (a.kind === 'park') {
      // Public park with lush lawns, multi-species ornamental flowers, and shade trees
      const parkR = a.radius ?? 24;
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 8 : 14;
        const rad = ring === 0 ? parkR * 0.42 : parkR * 0.82;
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + ring * 0.35;
          const wx = a.x + Math.cos(ang) * rad;
          const wz = a.z + Math.sin(ang) * rad;
          if (wx < minX || wx >= maxX || wz < minZ || wz >= maxZ) continue;
          if (!isVegetationClearOfRoadsAndStructures(wx, wz, 1.2, chunkColliders, false, false)) continue;
          const gy = getGroundTerrainHeight(wx, wz);
          pushGrass(k % 3 === 0 ? 'shrub_bush' : 'house_lawn', wx, gy, wz, 1.35, 1.05, ang, 0xffffff);
          const fList: FlowerSpeciesId[] = ['rose', 'hibiscus', 'marigold', 'jasmine', 'bougainvillea'];
          pushFlower(fList[(k + ring) % fList.length], wx + 0.7, gy, wz - 0.5, 1.1, ang, 0xffffff);
          if (ring === 1 && k % 4 === 0 && isVegetationClearOfRoadsAndStructures(wx, wz, 2.2, chunkColliders, false, false)) {
            const pTree: TreeSpeciesId = chunkRegion === 'ooty_nilgiris' ? 'pine' : k % 8 === 0 ? 'rain_tree' : 'flowering_tree';
            pushTree(pTree, wx, gy, wz, 0.92, 0.95, ang, 0xffffff, true);
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. ROADSIDE AVENUE TREES, FLOWER BEDS & VERGE GRASS (IRREGULAR SPACING)
  // --------------------------------------------------------------------------
  const roadHalf = ROAD_NETWORK.roadWidth * 0.5;
  const vergeTreeStep = qualityCfg.quality === 'low' ? 42 : 28;

  if (maxZ >= ROAD_NETWORK.gridMinZ && minZ <= ROAD_NETWORK.gridMaxZ) {
    for (let vi = 0; vi < ROAD_NETWORK.verticalX.length; vi++) {
      const vx = ROAD_NETWORK.verticalX[vi];
      if (vx + 36 < minX || vx - 36 > maxX) continue;
      const startZ = Math.max(ROAD_NETWORK.gridMinZ, minZ);
      const endZ = Math.min(ROAD_NETWORK.gridMaxZ, maxZ);
      for (let pz = Math.ceil(startZ / vergeTreeStep) * vergeTreeStep; pz < endZ; pz += vergeTreeStep) {
        if (ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(pz - hz) < 22)) continue;
        for (const side of [-1, 1]) {
          const u1 = hash2D(Math.round(vx), Math.round(pz), side + 11);
          const u2 = hash2D(Math.round(vx), Math.round(pz), side + 31);
          const zJit = pz + (u1 - 0.5) * 14;
          const xLat = vx + side * (roadHalf + 4.8 + u2 * 3.8);
          if (xLat < minX || xLat >= maxX || zJit < minZ || zJit >= maxZ) continue;
          if (!isVegetationClearOfRoadsAndStructures(xLat, zJit, 1.8, chunkColliders, false, false)) continue;
          const gy = getGroundTerrainHeight(xLat, zJit);
          const reg = getVegetationRegionAt(xLat, zJit);
          const sp = pickWeightedTreeSpecies(reg, u1);
          const sXZ = 0.82 + u2 * 0.36;
          const sY = 0.8 + ((u1 + u2) * 0.5) * 0.38;
          pushTree(sp, xLat, gy, zJit, sXZ, sY, u1 * Math.PI * 2, pickTint(u2, leafTints), true);

          // Roadside flower bed & grass tufts at verge
          if (qualityCfg.quality !== 'low') {
            const gx = vx + side * (roadHalf + 2.2 + u1 * 1.4);
            if (isVegetationClearOfRoadsAndStructures(gx, zJit + 2.2, 0.7, chunkColliders, true, false)) {
              const ggy = getGroundTerrainHeight(gx, zJit + 2.2);
              pushGrass('short_roadside', gx, ggy, zJit + 2.2, 1.25, 1.0, u2 * 6.2, 0xffffff);
              if (u2 > 0.55) {
                const fsp: FlowerSpeciesId = u1 > 0.5 ? 'bougainvillea' : 'wildflower';
                pushFlower(fsp, gx, ggy, zJit - 1.8, 0.95, u1 * 6.2, pickTint(u1, flowerTints));
              }
            }
          }
        }
      }
    }
  }

  // Highway Corridor Roadside Vegetation & Bougainvillea Flower Beds
  const corrStep = qualityCfg.quality === 'low' ? 46 : 30;
  for (let ci = 0; ci < HIGHWAY_CORRIDORS.length; ci++) {
    const corr = HIGHWAY_CORRIDORS[ci];
    const halfW = corr.width * 0.5;
    const pts = corr.points;
    for (let pi = 0; pi < pts.length - 1; pi++) {
      const p0 = pts[pi];
      const p1 = pts[pi + 1];
      const segMinX = Math.min(p0.x, p1.x) - halfW - 35;
      const segMaxX = Math.max(p0.x, p1.x) + halfW + 35;
      const segMinZ = Math.min(p0.z, p1.z) - halfW - 35;
      const segMaxZ = Math.max(p0.z, p1.z) + halfW + 35;
      if (segMaxX < minX || segMinX > maxX || segMaxZ < minZ || segMinZ > maxZ) continue;

      const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      if (segLen < 4) continue;
      const steps = Math.max(1, Math.floor(segLen / corrStep));
      const tx = (p1.x - p0.x) / segLen;
      const tz = (p1.z - p0.z) / segLen;
      const rxDir = tz;
      const rzDir = -tx;

      for (let st = 0; st <= steps; st++) {
        const t = st / steps;
        const mx = p0.x + (p1.x - p0.x) * t;
        const mz = p0.z + (p1.z - p0.z) * t;
        if (mx < minX - 30 || mx > maxX + 30 || mz < minZ - 30 || mz > maxZ + 30) continue;

        for (const side of [-1, 1]) {
          const u1 = hash2D(Math.round(mx), Math.round(mz), side + 101);
          const u2 = hash2D(Math.round(mx), Math.round(mz), side + 202);
          if (u1 < 0.2) continue; // Natural irregular gaps

          const latOff = halfW + 5.2 + u2 * 5.5;
          const wx = mx + rxDir * side * latOff + tx * (u1 - 0.5) * 8;
          const wz = mz + rzDir * side * latOff + tz * (u1 - 0.5) * 8;
          if (wx < minX || wx >= maxX || wz < minZ || wz >= maxZ) continue;
          if (!isVegetationClearOfRoadsAndStructures(wx, wz, 1.8, chunkColliders, false, false)) continue;

          const gy = getGroundTerrainHeight(wx, wz);
          const reg = getVegetationRegionAt(wx, wz);
          const sp = pickWeightedTreeSpecies(reg, u2);
          pushTree(sp, wx, gy, wz, 0.84 + u1 * 0.42, 0.82 + u2 * 0.42, u1 * Math.PI * 2, pickTint(u1, leafTints), true);

          if (qualityCfg.quality !== 'low') {
            const gx = mx + rxDir * side * (halfW + 2.3 + u1 * 1.1);
            const gz = mz + rzDir * side * (halfW + 2.3 + u1 * 1.1);
            if (gx >= minX && gx < maxX && gz >= minZ && gz < maxZ && isVegetationClearOfRoadsAndStructures(gx, gz, 0.65, chunkColliders, true, false)) {
              const ggy = getGroundTerrainHeight(gx, gz);
              pushGrass('highway_verge', gx, ggy, gz, 1.35, 1.05, u2 * 6.2, 0xffffff);
              if (u2 > 0.66) {
                pushFlower(u1 > 0.5 ? 'bougainvillea' : 'wildflower', gx, ggy, gz, 0.95, u1 * 6.2, pickTint(u2, flowerTints));
              }
            }
          }
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. CHUNK-WIDE NATURAL BIOME FORESTS, PLANTATIONS, HILLS, RIVERS & GRASS
  // --------------------------------------------------------------------------
  // Tree jitter grid (natural forest density vs urban/agricultural spacing)
  const treeCellSize =
    chunkRegion === 'forest_mountain' || chunkRegion === 'ooty_nilgiris'
      ? Math.round(22 / qualityCfg.densityFactor)
      : chunkRegion === 'pollachi_agro' || chunkRegion === 'mettupalayam_foothills'
        ? Math.round(26 / qualityCfg.densityFactor)
        : Math.round(34 / qualityCfg.densityFactor);

  const safeTreeCell = Math.max(18, Math.min(54, treeCellSize));

  for (let gx = minX + safeTreeCell * 0.5; gx < maxX; gx += safeTreeCell) {
    for (let gz = minZ + safeTreeCell * 0.5; gz < maxZ; gz += safeTreeCell) {
      const ix = Math.floor(gx / safeTreeCell);
      const iz = Math.floor(gz / safeTreeCell);
      const u1 = hash2D(ix, iz, 1);
      const u2 = hash2D(ix, iz, 2);
      const u3 = hash2D(ix, iz, 3);

      const wx = gx + (u1 - 0.5) * safeTreeCell * 0.86;
      const wz = gz + (u2 - 0.5) * safeTreeCell * 0.86;
      if (wx < minX || wx >= maxX || wz < minZ || wz >= maxZ) continue;

      const reg = getVegetationRegionAt(wx, wz);
      const water = getWaterSurfaceAt(wx, wz);

      // Scenic forest clearings (natural noise pockets with wildflowers & rocks instead of solid walls of trees)
      const clearingWave = Math.sin(wx * 0.011) * Math.cos(wz * 0.013);
      const isClearing = clearingWave > 0.68;

      if (water.isWater) continue;
      if (water.isBeachZone && Math.abs(water.shoreDistM) < 16) continue;

      // Density gate by region
      const spawnChance =
        reg === 'forest_mountain' || reg === 'ooty_nilgiris'
          ? isClearing ? 0.14 : 0.78
          : reg === 'pollachi_agro' || reg === 'mettupalayam_foothills'
            ? 0.64
            : reg === 'chennai_coastal'
              ? water.isBeachZone ? 0.52 : 0.35
              : reg === 'coimbatore_urban'
                ? 0.28
                : 0.44;

      if (u3 > spawnChance) {
        // Place occasional natural boulder + wildflowers in clearings & mountain edges
        if ((isClearing || reg === 'forest_mountain' || reg === 'ooty_nilgiris') && u3 < spawnChance + 0.14) {
          if (isVegetationClearOfRoadsAndStructures(wx, wz, 1.5, chunkColliders, false, false)) {
            const gy = getGroundTerrainHeight(wx, wz);
            pushGrass('natural_rock', wx, gy, wz, 0.9 + u1 * 0.75, 0.8 + u2 * 0.5, u1 * 6.2, 0xffffff);
            pushFlower('wildflower', wx + 1.2, gy, wz - 0.8, 1.0, u2 * 6.2, 0xffffff);
          }
        }
        continue;
      }

      if (!isVegetationClearOfRoadsAndStructures(wx, wz, 2.1, chunkColliders, false, false)) continue;

      const gy = getGroundTerrainHeight(wx, wz);
      // Avoid ultra-steep sheer cliff overhangs
      const slopeCheck = Math.max(
        Math.abs(getGroundTerrainHeight(wx + 2.5, wz) - gy),
        Math.abs(getGroundTerrainHeight(wx, wz + 2.5) - gy)
      );
      if (slopeCheck > 4.2) continue;

      let sp = pickWeightedTreeSpecies(reg, u1);
      // Near rivers/canals prefer coconut, banana, banyan, tamarind
      if ((water.kind === 'river' || water.kind === 'canal') && Math.abs(water.shoreDistM) < 28) {
        sp = u2 < 0.4 ? 'coconut' : u2 < 0.7 ? 'banana' : 'tamarind';
      }
      // Near ocean beach keep authentic Coconut & Palmyra coastal palms
      if (water.kind === 'ocean' || water.isBeachZone) {
        sp = u2 < 0.58 ? 'coconut' : 'palm';
      }

      const sXZ = 0.78 + u2 * 0.52;
      const sY = 0.76 + ((u1 + u3) * 0.5) * 0.54;
      pushTree(sp, wx, gy, wz, sXZ, sY, u3 * Math.PI * 2, pickTint(u1, leafTints), true);

      if (reg === 'forest_mountain' || reg === 'ooty_nilgiris') {
        forestScore = Math.min(1, forestScore + 0.08);
      }
    }
  }

  // Dense Ground Vegetation Grid (Grass, Tea Estates, Reeds, Crops, Shrubs, Sunflowers & Wildflowers)
  const grassCell =
    qualityCfg.quality === 'ultra'
      ? 14
      : qualityCfg.quality === 'high'
        ? 17
        : qualityCfg.quality === 'medium'
          ? 22
          : 34;

  for (let gx = minX + grassCell * 0.5; gx < maxX; gx += grassCell) {
    for (let gz = minZ + grassCell * 0.5; gz < maxZ; gz += grassCell) {
      const ix = Math.floor(gx / grassCell);
      const iz = Math.floor(gz / grassCell);
      const u1 = hash2D(ix, iz, 41);
      const u2 = hash2D(ix, iz, 53);
      const u3 = hash2D(ix, iz, 67);

      const wx = gx + (u1 - 0.5) * grassCell * 0.85;
      const wz = gz + (u2 - 0.5) * grassCell * 0.85;
      if (wx < minX || wx >= maxX || wz < minZ || wz >= maxZ) continue;

      const water = getWaterSurfaceAt(wx, wz);
      if (water.isWater) continue;
      if (water.isBeachZone && Math.abs(water.shoreDistM) < 9) continue;

      const reg = getVegetationRegionAt(wx, wz);
      if (!isVegetationClearOfRoadsAndStructures(wx, wz, 0.8, chunkColliders, true, false)) continue;

      const gy = getGroundTerrainHeight(wx, wz);
      const rot = u3 * Math.PI * 2;
      const scaleXZ = 1.05 + u1 * 0.75;
      const scaleY = 0.9 + u2 * 0.55;

      // 1. Riverbank & canal reeds along water edges
      if ((water.kind === 'river' || water.kind === 'canal' || water.kind === 'reservoir') && Math.abs(water.shoreDistM) < 16) {
        pushGrass('riverbank_reeds', wx, gy, wz, scaleXZ, scaleY, rot, pickTint(u1, leafTints));
        continue;
      }

      // 2. Hill terraced tea estates + hill grass + roses/wildflowers in Ooty/Nilgiris
      if (reg === 'ooty_nilgiris') {
        if (u3 < 0.38) {
          pushGrass('tea_bush', wx, gy, wz, 1.0 + u1 * 0.45, 0.9 + u2 * 0.3, Math.round(rot * 2) * 0.5, 0xffffff);
        } else if (u3 < 0.78) {
          pushGrass('hill_grass', wx, gy, wz, scaleXZ * 1.25, scaleY, rot, pickTint(u2, leafTints));
        } else {
          pushGrass('shrub_bush', wx, gy, wz, 0.95 + u1 * 0.4, 0.9 + u2 * 0.35, rot, 0xffffff);
        }
        if (u2 > 0.74) {
          pushFlower(u1 > 0.5 ? 'rose' : 'wildflower', wx + 0.9, gy, wz + 0.5, 1.0, rot, pickTint(u1, flowerTints));
        }
        continue;
      }

      // 3. Pollachi & Delta agricultural crops + thick field grass + sunflowers
      if (reg === 'pollachi_agro' || reg === 'madurai_trichy_delta') {
        if (u3 < 0.44) {
          pushGrass('agricultural', wx, gy, wz, scaleXZ * 1.2, scaleY, rot, pickTint(u1, leafTints));
        } else if (u3 < 0.82) {
          pushGrass('thick_field', wx, gy, wz, scaleXZ * 1.25, scaleY, rot, pickTint(u2, leafTints));
        } else {
          pushGrass('shrub_bush', wx, gy, wz, 0.9 + u1 * 0.45, 0.85 + u2 * 0.35, rot, 0xffffff);
        }
        if (u2 > 0.84) {
          pushFlower('sunflower', wx + 0.8, gy, wz - 0.8, 1.05, rot, 0xffffff);
        }
        continue;
      }

      // 4. Forest mountain understory
      if (reg === 'forest_mountain') {
        if (u3 < 0.52) {
          pushGrass('hill_grass', wx, gy, wz, scaleXZ * 1.3, scaleY, rot, pickTint(u1, leafTints));
        } else if (u3 < 0.86) {
          pushGrass('shrub_bush', wx, gy, wz, 1.0 + u1 * 0.55, 0.95 + u2 * 0.45, rot, 0xffffff);
        } else {
          pushGrass('natural_rock', wx, gy, wz, 0.9 + u1 * 0.65, 0.8 + u2 * 0.4, rot, 0xffffff);
        }
        if (u1 > 0.78) {
          pushFlower('wildflower', wx + 0.7, gy, wz + 0.7, 1.0, rot, pickTint(u2, flowerTints));
        }
        continue;
      }

      // 5. Urban parks, coastal dunes, and rural/highway wild grass
      if (reg === 'coimbatore_urban' || reg === 'chennai_coastal') {
        pushGrass(u3 < 0.6 ? 'house_lawn' : 'shrub_bush', wx, gy, wz, scaleXZ, scaleY, rot, pickTint(u1, leafTints));
        if (u2 > 0.78) {
          pushFlower(u1 > 0.5 ? 'hibiscus' : 'bougainvillea', wx + 0.6, gy, wz - 0.6, 0.95, rot, pickTint(u2, flowerTints));
        }
      } else {
        pushGrass(u3 < 0.55 ? 'wild_grass' : 'thick_field', wx, gy, wz, scaleXZ * 1.25, scaleY, rot, pickTint(u1, leafTints));
        if (u2 > 0.82) {
          pushFlower(u1 > 0.5 ? 'wildflower' : 'flowering_bush', wx + 0.7, gy, wz - 0.5, 0.95, rot, pickTint(u1, flowerTints));
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4. COMMIT INSTANCED MESHES WITH LOD & QUALITY SCALING
  // --------------------------------------------------------------------------
  const treeDetails: ChunkVegetationHandle['treeDetails'] = [];
  const grassBatches: ChunkVegetationHandle['grassBatches'] = [];
  const flowerBatches: ChunkVegetationHandle['flowerBatches'] = [];

  treeTransforms.forEach((items, species) => {
    if (items.length === 0) return;
    const geoms = pool.treeGeoms[species];
    const mats = pool.getTreeMaterials(species);
    const count = items.length;

    let trunkInst: THREE.InstancedMesh | null = null;
    if (geoms.trunkGeom && mats.trunkMat) {
      trunkInst = new THREE.InstancedMesh(geoms.trunkGeom, mats.trunkMat, count);
      for (let i = 0; i < count; i++) {
        trunkInst.setMatrixAt(i, items[i].mTrunk);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.castShadow = qualityCfg.castShadows;
      trunkInst.receiveShadow = true;
      group.add(trunkInst);
    }

    const canopyInst = new THREE.InstancedMesh(geoms.canopyGeom, mats.canopyMat, count);
    const fullMatricesTrunk: THREE.Matrix4[] = [];
    const fullMatricesCanopy: THREE.Matrix4[] = [];
    const fullColorsCanopy: THREE.Color[] = [];
    const positions: Array<{ x: number; z: number }> = [];

    for (let i = 0; i < count; i++) {
      canopyInst.setMatrixAt(i, items[i].mCanopy);
      canopyInst.setColorAt(i, items[i].cCanopy);
      fullMatricesTrunk.push(items[i].mTrunk);
      fullMatricesCanopy.push(items[i].mCanopy);
      fullColorsCanopy.push(items[i].cCanopy);
      positions.push({ x: items[i].wx, z: items[i].wz });
    }
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    canopyInst.castShadow = qualityCfg.castShadows;
    canopyInst.receiveShadow = true;
    group.add(canopyInst);

    const lodInst = new THREE.InstancedMesh(geoms.lodGeom, mats.lodMat, count);
    for (let i = 0; i < count; i++) {
      lodInst.setMatrixAt(i, items[i].mCanopy);
      lodInst.setColorAt(i, items[i].cCanopy);
    }
    lodInst.instanceMatrix.needsUpdate = true;
    if (lodInst.instanceColor) lodInst.instanceColor.needsUpdate = true;
    lodInst.castShadow = false;
    lodInst.receiveShadow = true;
    lodInst.count = 0;
    lodInst.visible = false;
    group.add(lodInst);

    treeDetails.push({
      trunkInst,
      canopyInst,
      lodInst,
      positions,
      fullMatricesTrunk,
      fullMatricesCanopy,
      fullColorsCanopy,
    });
  });

  const grassMaxSq = qualityCfg.grassDrawDistM * qualityCfg.grassDrawDistM;
  grassTransforms.forEach((items, kind) => {
    if (items.length === 0) return;
    const im = new THREE.InstancedMesh(pool.grassGeoms[kind], pool.getGrassMaterial(kind), items.length);
    for (let i = 0; i < items.length; i++) {
      im.setMatrixAt(i, items[i].m);
      im.setColorAt(i, items[i].c);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    const isBushOrRock = kind === 'shrub_bush' || kind === 'tea_bush' || kind === 'natural_rock';
    im.castShadow = isBushOrRock && qualityCfg.castShadows;
    im.receiveShadow = true;
    group.add(im);
    grassBatches.push({
      mesh: im,
      fullCount: items.length,
      maxDistSq: isBushOrRock ? Math.max(grassMaxSq, 360 * 360) : grassMaxSq,
      chunkCenterX: centerX,
      chunkCenterZ: centerZ,
      isBushOrRock,
    });
  });

  const flowerMaxSq = qualityCfg.flowerDrawDistM * qualityCfg.flowerDrawDistM;
  flowerTransforms.forEach((items, sp) => {
    if (items.length === 0) return;
    const im = new THREE.InstancedMesh(pool.flowerGeoms[sp], pool.flowerMat, items.length);
    for (let i = 0; i < items.length; i++) {
      im.setMatrixAt(i, items[i].m);
      im.setColorAt(i, items[i].c);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    group.add(im);
    flowerBatches.push({
      mesh: im,
      fullCount: items.length,
      maxDistSq: flowerMaxSq,
      chunkCenterX: centerX,
      chunkCenterZ: centerZ,
    });
  });

  return {
    treeDetails,
    grassBatches,
    flowerBatches,
    forestDensityScore: forestScore,
  };
}

// ============================================================================
// PER-FRAME LOD, DISTANCE CULLING & FALLING LEAVES SYSTEM
// ============================================================================

export function updateVegetationChunkLOD(
  handle: ChunkVegetationHandle,
  busX: number,
  busZ: number,
  qualityCfg: VegetationQualityConfig
): void {
  const treeLodSq = qualityCfg.treeLodDistM * qualityCfg.treeLodDistM;
  const grassMaxSq = qualityCfg.grassDrawDistM * qualityCfg.grassDrawDistM;
  const flowerMaxSq = qualityCfg.flowerDrawDistM * qualityCfg.flowerDrawDistM;

  // 1. Grass & Flowers distance culling + quality scaling
  for (let i = 0; i < handle.grassBatches.length; i++) {
    const b = handle.grassBatches[i];
    const dx = b.chunkCenterX - busX;
    const dz = b.chunkCenterZ - busZ;
    // Chunk radius margin (~255m half-diagonal)
    const effectiveMaxSq = b.isBushOrRock ? Math.max(grassMaxSq, 340 * 340) : grassMaxSq;
    const cutoff = (Math.sqrt(effectiveMaxSq) + 255) ** 2;
    const vis = dx * dx + dz * dz <= cutoff;
    b.mesh.visible = vis;
    if (vis) {
      b.mesh.count = Math.max(1, Math.round(b.fullCount * qualityCfg.densityFactor));
      b.mesh.castShadow = b.isBushOrRock && qualityCfg.castShadows;
    }
  }

  for (let i = 0; i < handle.flowerBatches.length; i++) {
    const b = handle.flowerBatches[i];
    const dx = b.chunkCenterX - busX;
    const dz = b.chunkCenterZ - busZ;
    const cutoff = (Math.sqrt(flowerMaxSq) + 255) ** 2;
    const vis = dx * dx + dz * dz <= cutoff;
    b.mesh.visible = vis;
    if (vis) {
      b.mesh.count = Math.max(1, Math.round(b.fullCount * qualityCfg.densityFactor));
    }
  }

  // 2. Tree LOD split (high-detail trunk+canopy near bus vs lightweight lodInst far away)
  for (let i = 0; i < handle.treeDetails.length; i++) {
    const td = handle.treeDetails[i];
    let nearCount = 0;
    let farCount = 0;

    if (!td.lodInst || qualityCfg.quality === 'ultra') {
      // Ultra keeps full sculpted canopies even further
      for (let j = 0; j < td.positions.length; j++) {
        const p = td.positions[j];
        const dx = p.x - busX;
        const dz = p.z - busZ;
        if (dx * dx + dz * dz <= treeLodSq * 1.45 || !td.lodInst) {
          if (td.trunkInst) td.trunkInst.setMatrixAt(nearCount, td.fullMatricesTrunk[j]);
          td.canopyInst.setMatrixAt(nearCount, td.fullMatricesCanopy[j]);
          td.canopyInst.setColorAt(nearCount, td.fullColorsCanopy[j]);
          nearCount++;
        } else {
          td.lodInst.setMatrixAt(farCount, td.fullMatricesCanopy[j]);
          td.lodInst.setColorAt(farCount, td.fullColorsCanopy[j]);
          farCount++;
        }
      }
    } else {
      for (let j = 0; j < td.positions.length; j++) {
        const p = td.positions[j];
        const dx = p.x - busX;
        const dz = p.z - busZ;
        if (dx * dx + dz * dz <= treeLodSq) {
          if (td.trunkInst) td.trunkInst.setMatrixAt(nearCount, td.fullMatricesTrunk[j]);
          td.canopyInst.setMatrixAt(nearCount, td.fullMatricesCanopy[j]);
          td.canopyInst.setColorAt(nearCount, td.fullColorsCanopy[j]);
          nearCount++;
        } else {
          td.lodInst.setMatrixAt(farCount, td.fullMatricesCanopy[j]);
          td.lodInst.setColorAt(farCount, td.fullColorsCanopy[j]);
          farCount++;
        }
      }
    }

    if (td.trunkInst) {
      td.trunkInst.count = nearCount;
      td.trunkInst.visible = nearCount > 0;
      td.trunkInst.castShadow = qualityCfg.castShadows;
      td.trunkInst.instanceMatrix.needsUpdate = nearCount > 0;
    }
    td.canopyInst.count = nearCount;
    td.canopyInst.visible = nearCount > 0;
    td.canopyInst.castShadow = qualityCfg.castShadows;
    td.canopyInst.instanceMatrix.needsUpdate = nearCount > 0;
    if (td.canopyInst.instanceColor && nearCount > 0) td.canopyInst.instanceColor.needsUpdate = true;

    if (td.lodInst) {
      td.lodInst.count = farCount;
      td.lodInst.visible = farCount > 0;
      if (farCount > 0) {
        td.lodInst.instanceMatrix.needsUpdate = true;
        if (td.lodInst.instanceColor) td.lodInst.instanceColor.needsUpdate = true;
      }
    }
  }
}

export interface FallingLeafSystem {
  mesh: THREE.InstancedMesh;
  update: (
    dt: number,
    timeSec: number,
    busX: number,
    busY: number,
    busZ: number,
    renderOriginX: number,
    renderOriginZ: number,
    enabled: boolean,
    densityScale: number,
    windDirX: number,
    windDirZ: number
  ) => void;
  dispose: () => void;
}

export function createFallingLeafSystem(
  scene: THREE.Scene,
  pool: VegetationResourcePool,
  maxLeaves = 220
): FallingLeafSystem {
  const mesh = new THREE.InstancedMesh(pool.leafParticleGeom, pool.leafParticleMat, maxLeaves);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  scene.add(mesh);

  const posX = new Float32Array(maxLeaves);
  const posY = new Float32Array(maxLeaves);
  const posZ = new Float32Array(maxLeaves);
  const phase = new Float32Array(maxLeaves);
  const fallRate = new Float32Array(maxLeaves);
  const col = new THREE.Color();
  const leafPalette = [0x4d7c0f, 0x65a30d, 0xd97706, 0xb45309, 0x854d0e];

  for (let i = 0; i < maxLeaves; i++) {
    posX[i] = (hash2D(i, 11, 5) - 0.5) * 90;
    posY[i] = 2 + hash2D(i, 19, 7) * 14;
    posZ[i] = (hash2D(i, 23, 9) - 0.5) * 90;
    phase[i] = hash2D(i, 31, 13) * Math.PI * 2;
    fallRate[i] = 0.85 + hash2D(i, 41, 17) * 0.9;
    col.setHex(leafPalette[i % leafPalette.length]);
    mesh.setColorAt(i, col);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();

  return {
    mesh,
    update: (
      dt,
      timeSec,
      busX,
      busY,
      busZ,
      renderOriginX,
      renderOriginZ,
      enabled,
      densityScale,
      windDirX,
      windDirZ
    ) => {
      const targetCount = enabled ? Math.max(0, Math.min(maxLeaves, Math.round(maxLeaves * densityScale))) : 0;
      mesh.visible = targetCount > 0;
      mesh.count = targetCount;
      if (targetCount === 0) return;

      const rx = busX - renderOriginX;
      const rz = busZ - renderOriginZ;
      const safeDt = Math.min(0.08, Math.max(0.001, dt));

      for (let i = 0; i < targetCount; i++) {
        posY[i] -= fallRate[i] * safeDt;
        posX[i] += windDirX * safeDt * 1.45 + Math.sin(timeSec * 2.1 + phase[i]) * safeDt * 0.65;
        posZ[i] += windDirZ * safeDt * 1.45 + Math.cos(timeSec * 1.7 + phase[i]) * safeDt * 0.65;

        if (posY[i] < 0.15) {
          posY[i] = 11 + (i % 7);
          posX[i] = (hash2D(i, Math.round(timeSec), 3) - 0.5) * 85;
          posZ[i] = (hash2D(i, Math.round(timeSec), 8) - 0.5) * 85;
        }

        dummy.position.set(rx + posX[i], busY + posY[i], rz + posZ[i]);
        dummy.rotation.set(timeSec * 1.8 + phase[i], timeSec * 1.3 + phase[i], Math.sin(timeSec + phase[i]) * 0.9);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(mesh);
    },
  };
}

export function getVegetationQualityConfig(
  quality: GraphicsQuality = 'high',
  buildingDetail: 'low' | 'medium' | 'high' = 'high',
  particleEffects = true,
  shadowQuality: 'off' | 'low' | 'medium' | 'high' = 'medium'
): VegetationQualityConfig {
  const effectiveQuality: GraphicsQuality =
    buildingDetail === 'low' && quality !== 'low' ? 'low' : quality;

  switch (effectiveQuality) {
    case 'low':
      return {
        quality: 'low',
        buildingDetail,
        particleEffects: false,
        castShadows: false,
        grassDrawDistM: 85,
        flowerDrawDistM: 75,
        treeLodDistM: 120,
        densityFactor: 0.55,
      };
    case 'medium':
      return {
        quality: 'medium',
        buildingDetail,
        particleEffects,
        castShadows: shadowQuality !== 'off',
        grassDrawDistM: 145,
        flowerDrawDistM: 120,
        treeLodDistM: 185,
        densityFactor: 0.78,
      };
    case 'ultra':
      return {
        quality: 'ultra',
        buildingDetail,
        particleEffects,
        castShadows: shadowQuality !== 'off',
        grassDrawDistM: 250,
        flowerDrawDistM: 210,
        treeLodDistM: 310,
        densityFactor: 1.0,
      };
    case 'high':
    default:
      return {
        quality: 'high',
        buildingDetail,
        particleEffects,
        castShadows: shadowQuality !== 'off',
        grassDrawDistM: 195,
        flowerDrawDistM: 165,
        treeLodDistM: 240,
        densityFactor: 0.92,
      };
  }
}
