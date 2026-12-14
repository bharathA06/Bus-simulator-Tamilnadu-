import * as THREE from 'three';
import {
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_CORRIDORS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  TimeOfDayId,
  WeatherId,
  getCorridorSamples,
  getDistrictBiomeAt,
  getGroundTerrainHeight,
  getNearestHighwayCorridor,
  getTerrainHeight,
  getWaterSurfaceAt,
  isInWaterOrStructureZone,
} from './constants';
import {
  createGeographyShaderMaterials,
  populateChunkGeographyAndInfrastructure,
} from './infrastructureBuilder';
import {
  ChunkVegetationHandle,
  VegetationAnchor,
  createFallingLeafSystem,
  createVegetationResourcePool,
  getVegetationQualityConfig,
  populateChunkVegetation,
  updateVegetationChunkLOD,
} from './vegetationSystem';
import { SeasonId } from './controlRoomSystem';
import { GraphicsQuality } from './gameStore';
import {
  CommercialShopKind,
  InstitutionalBuildingKind,
  TamilHouseVariant,
  createAiBus,
  createBusShelter,
  createClockTower,
  createCoconutStall,
  createCommercialShopfront,
  createConstructionZone,
  createDravidianTemple,
  createEVChargingStation,
  createInstitutionalBuilding,
  createParkedVehicleProp,
  createPassengerCharacter,
  createPetrolBunk,
  createPoliceCheckpost,
  createRailwayCrossing,
  createRoadsideShrine,
  createSpeedCameraGantry,
  createTamilHouse,
  createTeaStall,
  createTollPlaza,
  createWelcomeArch,
} from './proceduralModels';
import {
  computeTerminalPlacement,
  createCityTerminalGroup,
  getCityTerminalSpec,
  getTerminalBaySlots,
} from './terminalSystem';
import {
  BuildingFacadeStyle,
  createAsphaltTextures,
  createBillboardTexture,
  createBuildingFacadeTextures,
  createCurbTexture,
  createKonguTerrainTextures,
  createSidewalkTexture,
  createSkyDomeTexture,
  createSpeedBreakerTexture,
} from './textures';
import { getRailCrossingState, getSignalState, isMedianGap } from './navigationSystem';

export interface StopMeshTracker {
  stopId: string;
  group: THREE.Group;
  passengers: THREE.Group[];
  baseY: number[];
  markerRing: THREE.Mesh;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  kind?: 'building' | 'barrier' | 'tree' | 'terminal';
}

interface TrafficSignalUnit {
  ix: number;
  iz: number;
  nsRed: THREE.MeshStandardMaterial;
  nsAmber: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewAmber: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
}

interface CurvedSplineSample {
  roadId: string;
  lx: number;
  ly: number;
  lz: number;
  rx: number;
  ry: number;
  rz: number;
  midX: number;
  midY: number;
  midZ: number;
  yaw: number;
  accumLen: number;
}

interface StaticBuildingSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  colorStr: string;
  nameIdx?: number;
  style?: BuildingFacadeStyle;
}

interface PedWalker {
  group: THREE.Group;
  axis: 'x' | 'z';
  origin: number;
  span: number;
  speed: number;
  phase: number;
  hitCooldown: number;
}

interface RailCrossingUnit {
  facId: string;
  arms: THREE.Object3D[];
  redMats: THREE.MeshStandardMaterial[];
  trainGroup: THREE.Group;
}

interface WorldChunk {
  key: string;
  cx: number;
  cz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  group: THREE.Group;
  colliders: AABBCollider[];
  signals: TrafficSignalUnit[];
  railCrossings: RailCrossingUnit[];
  stopTrackers: StopMeshTracker[];
  walkers: PedWalker[];
  lighthouses: THREE.Object3D[];
  bobbingBoats: Array<{ obj: THREE.Object3D; baseY: number; phase: number }>;
  underpassTrains: Array<{ group: THREE.Group; spanM: number; phase: number }>;
  ownedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
  ownedTextures: THREE.Texture[];
  vegetation?: ChunkVegetationHandle;
}

function createRoadArrowTexture(type: 'straight' | 'left' | 'right' | 'uturn'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'straight') {
    ctx.beginPath();
    ctx.moveTo(64, 224);
    ctx.lineTo(64, 36);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(64, 20);
    ctx.lineTo(34, 72);
    ctx.lineTo(94, 72);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'left') {
    ctx.beginPath();
    ctx.moveTo(46, 224);
    ctx.lineTo(46, 98);
    ctx.quadraticCurveTo(46, 62, 92, 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(114, 62);
    ctx.lineTo(74, 36);
    ctx.lineTo(74, 88);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'right') {
    ctx.beginPath();
    ctx.moveTo(82, 224);
    ctx.lineTo(82, 98);
    ctx.quadraticCurveTo(82, 62, 36, 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, 62);
    ctx.lineTo(54, 36);
    ctx.lineTo(54, 88);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(84, 215);
    ctx.lineTo(84, 92);
    ctx.arc(60, 92, 24, 0, Math.PI, true);
    ctx.lineTo(36, 152);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(36, 174);
    ctx.lineTo(14, 134);
    ctx.lineTo(58, 134);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpeedLimitSignTexture(limit: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 54px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(limit, 64, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createUTurnSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);

  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(82, 98);
  ctx.lineTo(82, 48);
  ctx.arc(60, 48, 22, 0, Math.PI, true);
  ctx.lineTo(38, 72);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(38, 92);
  ctx.lineTo(22, 66);
  ctx.lineTo(54, 66);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeThreeObjectResources(
  root: THREE.Object3D,
  sharedGeoms: Set<THREE.BufferGeometry>,
  sharedMats: Set<THREE.Material>,
  sharedTexs: Set<THREE.Texture>
) {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && !sharedGeoms.has(mesh.geometry)) {
      mesh.geometry.dispose();
    }
    const mats = mesh.material
      ? Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]
      : [];
    for (const m of mats) {
      if (!sharedMats.has(m)) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map && !sharedTexs.has(std.map)) std.map.dispose();
        if (std.emissiveMap && !sharedTexs.has(std.emissiveMap)) std.emissiveMap.dispose();
        if (std.bumpMap && !sharedTexs.has(std.bumpMap)) std.bumpMap.dispose();
        if (std.roughnessMap && !sharedTexs.has(std.roughnessMap)) std.roughnessMap.dispose();
        if (std.metalnessMap && !sharedTexs.has(std.metalnessMap)) std.metalnessMap.dispose();
        if (std.normalMap && !sharedTexs.has(std.normalMap)) std.normalMap.dispose();
        if (std.alphaMap && !sharedTexs.has(std.alphaMap)) std.alphaMap.dispose();
        m.dispose();
      }
    }
  });
}

const TERMINAL_CLEARANCE_ZONES = BUS_STOPS.map((stop) => {
  const spec = getCityTerminalSpec(stop.id);
  const placement = computeTerminalPlacement(stop, spec);
  return {
    stopX: stop.x,
    stopZ: stop.z,
    termX: placement.worldX,
    termZ: placement.worldZ,
    termRadius: Math.hypot(spec.widthM * 0.5, spec.depthM * 0.5) + 4,
  };
});

function distToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

/**
 * Pure clearance check ensuring buildings, shrines, homes, EV hubs, and parked props
 * never overlap any road deck, sidewalk apron, curved ghat hairpin, highway facility, or bus terminal bay.
 */
export function isLotClearOfRoadsAndTerminals(
  wx: number,
  wz: number,
  halfW: number,
  halfD: number
): boolean {
  const padR = Math.max(halfW, halfD);
  const roadHalf = ROAD_NETWORK.roadWidth * 0.5;

  // 1. Inner city & Kongu trunk grid roads
  if (wz + halfD >= ROAD_NETWORK.gridMinZ - 8 && wz - halfD <= ROAD_NETWORK.gridMaxZ + 8) {
    for (let i = 0; i < ROAD_NETWORK.verticalX.length; i++) {
      if (Math.abs(wx - ROAD_NETWORK.verticalX[i]) < roadHalf + 4.8 + halfW) {
        return false;
      }
    }
  }
  if (wx + halfW >= ROAD_NETWORK.gridMinX - 8 && wx - halfW <= ROAD_NETWORK.gridMaxX + 8) {
    for (let i = 0; i < ROAD_NETWORK.horizontalZ.length; i++) {
      if (Math.abs(wz - ROAD_NETWORK.horizontalZ[i]) < roadHalf + 4.8 + halfD) {
        return false;
      }
    }
  }

  // 2. Statewide intercity highway corridors & roundabouts
  const nearCorr = getNearestHighwayCorridor(wx, wz, 42 + padR);
  if (nearCorr) {
    if (nearCorr.dist <= nearCorr.corridor.width * 0.5 + 5.0 + padR) {
      return false;
    }
    for (let i = 0; i < nearCorr.corridor.points.length; i++) {
      const pt = nearCorr.corridor.points[i];
      if (
        pt.isRoundabout &&
        Math.hypot(wx - pt.x, wz - pt.z) < (pt.roundaboutRadius ?? 32) + 6.0 + padR
      ) {
        return false;
      }
    }
  }

  // 3. Curved ghat hairpin bypass roads
  for (let i = 0; i < CURVED_ROADS.length; i++) {
    const cr = CURVED_ROADS[i];
    const clearSq = (cr.width * 0.5 + 4.8 + padR) ** 2;
    for (let j = 0; j < cr.points.length - 1; j++) {
      const a = cr.points[j];
      const b = cr.points[j + 1];
      if (distToSegmentSq(wx, wz, a.x, a.z, b.x, b.z) < clearSq) {
        return false;
      }
    }
  }

  // 4. Highway toll plazas, petrol bunks, bridges, crossings & rest stops
  for (let i = 0; i < HIGHWAY_FACILITIES.length; i++) {
    const fac = HIGHWAY_FACILITIES[i];
    if (Math.hypot(wx - fac.x, wz - fac.z) < Math.max(20, fac.radius + 4) + padR) {
      return false;
    }
  }

  // 5. All 43 bus stops, passenger bays, and terminal concourse footprints
  for (let i = 0; i < TERMINAL_CLEARANCE_ZONES.length; i++) {
    const tz = TERMINAL_CLEARANCE_ZONES[i];
    if (Math.hypot(wx - tz.stopX, wz - tz.stopZ) < 22 + padR) {
      return false;
    }
    if (Math.hypot(wx - tz.termX, wz - tz.termZ) < tz.termRadius + padR) {
      return false;
    }
  }

  // 6. Rivers, canals, coastal ocean surf, dam reservoirs, bridge ramps & tunnel portals
  if (isInWaterOrStructureZone(wx, wz, padR + 2)) {
    return false;
  }

  return true;
}

export function buildCoimbatoreCity(
  scene: THREE.Scene,
  anisotropy: number = 4
): {
  colliders: AABBCollider[];
  stopTrackers: StopMeshTracker[];
  getNearbyColliders: (x: number, z: number) => AABBCollider[];
  checkPedestrianHazard: (
    busX: number,
    busZ: number,
    busHeading: number,
    speedKmh: number,
    delta: number
  ) => { hit: boolean; nearMiss: boolean; x: number; z: number } | null;
  setGraphicsOptions: (opts: {
    buildingDetail?: 'low' | 'medium' | 'high';
    reflectionQuality?: 'off' | 'low' | 'high';
    graphicsQuality?: GraphicsQuality;
    particleEffects?: boolean;
    shadowQuality?: 'off' | 'low' | 'medium' | 'high';
  }) => void;
  setSeasonAndWeather?: (opts: {
    season: SeasonId;
    weather: WeatherId;
    wetness: number;
    rainIntensity: number;
    fogIntensity: number;
    postRainBloom?: number;
    isNight: boolean;
  }) => void;
  getActiveChunkCount: () => number;
  preloadInitialChunksAsync: (
    busX: number,
    busZ: number,
    viewRadius: number,
    onProgress?: (pct: number) => void
  ) => Promise<void>;
  setFloodLevel: (level01: number) => void;
  setPatchedRoadZone: (x: number, z: number) => void;
  setWildlifeCrossing: (
    state: {
      active: boolean;
      species: 'cattle' | 'spotted_deer' | 'elephant';
      x: number;
      z: number;
      heading: number;
      phase: number;
    } | null
  ) => void;
  updatePassengers: (activeStopId: string, isBusStopped: boolean) => void;
  updateEnvironment: (
    timeSec: number,
    busX?: number,
    busZ?: number,
    viewRadius?: number,
    busY?: number
  ) => void;
  setRenderOrigin: (ox: number, oz: number) => void;
  setAtmosphere: (timeOfDay: TimeOfDayId, weather: WeatherId, isNight: boolean) => void;
  updateWetnessAndMist: (
    roadWetness: number,
    mistIntensity: number,
    rainIntensity: number,
    timeOfDay: TimeOfDayId,
    isNight: boolean
  ) => void;
  ensureCenterChunkLoaded?: (busX: number, busZ: number) => void;
  dispose: () => void;
} {
  const CHUNK_SIZE = 360;
  let renderOriginX = 0;
  let renderOriginZ = 0;
  const loadedChunks = new Map<string, WorldChunk>();
  const activeStopTrackers = new Map<string, StopMeshTracker>();
  const nearbyColliderScratch: AABBCollider[] = [];

  // Shared GPU resources (allocated once, preserved across chunk streaming, disposed cleanly on unmount)
  const sharedGeoms = new Set<THREE.BufferGeometry>();
  const sharedMats = new Set<THREE.Material>();
  const sharedTexs = new Set<THREE.Texture>();

  const trackSharedGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    sharedGeoms.add(g);
    return g;
  };
  const trackSharedMat = <T extends THREE.Material>(m: T): T => {
    sharedMats.add(m);
    return m;
  };
  const trackSharedTex = <T extends THREE.Texture>(t: T): T => {
    sharedTexs.add(t);
    return t;
  };

  // 0. Dynamic Atmospheric Sky Dome (tracks player position so 74 km world never clips)
  const skyDomeGeom = trackSharedGeom(new THREE.SphereGeometry(1420, 28, 18));
  const initialSkyTex = createSkyDomeTexture('day', 'sunny');
  const skyDomeMat = trackSharedMat(
    new THREE.MeshBasicMaterial({
      map: initialSkyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  const skyDome = new THREE.Mesh(skyDomeGeom, skyDomeMat);
  scene.add(skyDome);

  // 0b. Procedural 3D Volumetric Cloud Layer (1 draw call InstancedMesh drifting across sky)
  const cloudPuffGeom = trackSharedGeom(new THREE.SphereGeometry(1, 9, 7));
  const cloudMat = trackSharedMat(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    })
  );
  const cloudPuffCount = 60;
  const cloudInst = new THREE.InstancedMesh(cloudPuffGeom, cloudMat, cloudPuffCount);
  cloudInst.frustumCulled = false;
  const cloudSpecs: Array<{ ox: number; oy: number; oz: number; sx: number; sy: number; sz: number; speed: number }> = [];
  const cloudDummy = new THREE.Object3D();
  for (let c = 0; c < 20; c++) {
    const angle = (c / 20) * Math.PI * 2 + (c % 3) * 0.25;
    const dist = 260 + (c % 5) * 145;
    const cx = Math.cos(angle) * dist;
    const cz = Math.sin(angle) * dist;
    const cy = 190 + (c % 4) * 28;
    const spd = 2.4 + (c % 4) * 0.7;
    for (let p = 0; p < 3; p++) {
      cloudSpecs.push({
        ox: cx + (p - 1) * 32,
        oy: cy + (p === 1 ? 8 : 0),
        oz: cz + ((p % 2) * 14 - 7),
        sx: p === 1 ? 46 : 32,
        sy: p === 1 ? 15 : 11,
        sz: p === 1 ? 30 : 22,
        speed: spd,
      });
    }
  }
  scene.add(cloudInst);
  const cloudSunnyCol = new THREE.Color(0xffffff);
  const cloudSunsetCol = new THREE.Color(0xfdba74);
  const cloudRainCol = new THREE.Color(0x475569);
  const cloudNightCol = new THREE.Color(0x1e293b);
  const cloudTintScratch = new THREE.Color(0xffffff);

  // 1. Shared Terrain, Water & Road PBR Materials
  const terrainTex = createKonguTerrainTextures(anisotropy);
  terrainTex.map.repeat.set(12, 12);
  terrainTex.bumpMap.repeat.set(12, 12);
  trackSharedTex(terrainTex.map);
  trackSharedTex(terrainTex.bumpMap);

  const terrainMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: terrainTex.map,
      bumpMap: terrainTex.bumpMap,
      bumpScale: 0.08,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  const waterMat = trackSharedMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0369a1,
      roughness: 0.08,
      metalness: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );

  const geoShaders = createGeographyShaderMaterials(false);
  let currentWaterRainLevel = 0;
  let currentWaterIsNight = false;
  let currentWaterIsTwilight = false;
  let currentWaterSunHex = 0xfffbeb;
  let currentWaterFogHex = 0xcbd5e1;

  const geoSteelMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.36 }));
  const geoStoneMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92 }));
  const geoSandMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xe7d8b1, roughness: 0.94 }));
  const geoCableMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.3 }));
  const geoRockMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.95 }));
  const geoHazardMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }));
  const geoRailWoodMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }));
  const geoRailSteelMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.3 }));

  const asphaltTex = createAsphaltTextures(anisotropy);
  trackSharedTex(asphaltTex.map);
  trackSharedTex(asphaltTex.bumpMap);
  trackSharedTex(asphaltTex.roughnessMap);

  const makeRoadTex = (rx: number, ry: number) => {
    const clone = asphaltTex.map.clone();
    clone.repeat.set(rx, ry);
    clone.needsUpdate = true;
    return trackSharedTex(clone);
  };
  const makeRoadDataTex = (base: THREE.CanvasTexture, rx: number, ry: number) => {
    const clone = base.clone();
    clone.repeat.set(rx, ry);
    clone.needsUpdate = true;
    return trackSharedTex(clone);
  };

  let buildingDetailLevel: 'low' | 'medium' | 'high' = 'medium';
  let roadEnvQualityScale = 1.0;
  let currentGraphicsQuality: GraphicsQuality = 'high';
  let currentParticleEffects = true;
  let currentShadowQuality: 'off' | 'low' | 'medium' | 'high' = 'medium';
  let vegQualityCfg = getVegetationQualityConfig(
    currentGraphicsQuality,
    buildingDetailLevel,
    currentParticleEffects,
    currentShadowQuality
  );
  let currentSeason: SeasonId = 'summer';
  let currentVegWeather: WeatherId = 'sunny';
  let currentVegWetness = 0;
  let currentVegPostRainBloom = 0;
  let currentVegFog = 0;
  let lastVegTimeSec = 0;
  const vegetationPool = createVegetationResourcePool(trackSharedGeom, trackSharedMat, trackSharedTex);
  const fallingLeaves = createFallingLeafSystem(scene, vegetationPool, 220);

  const roadMatV = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: makeRoadTex(1.25, 20),
      bumpMap: makeRoadDataTex(asphaltTex.bumpMap, 1.25, 20),
      bumpScale: 0.042,
      roughnessMap: makeRoadDataTex(asphaltTex.roughnessMap, 1.25, 20),
      roughness: 0.84,
      metalness: 0.08,
      envMapIntensity: 0.72,
    })
  );
  const roadMatH = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: makeRoadTex(20, 1.25),
      bumpMap: makeRoadDataTex(asphaltTex.bumpMap, 20, 1.25),
      bumpScale: 0.042,
      roughnessMap: makeRoadDataTex(asphaltTex.roughnessMap, 20, 1.25),
      roughness: 0.84,
      metalness: 0.08,
      envMapIntensity: 0.72,
    })
  );
  const ghatRoadMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: makeRoadTex(0.9, 1),
      bumpMap: makeRoadDataTex(asphaltTex.bumpMap, 0.9, 1),
      bumpScale: 0.042,
      roughnessMap: makeRoadDataTex(asphaltTex.roughnessMap, 0.9, 1),
      roughness: 0.84,
      metalness: 0.08,
      envMapIntensity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  const roadMaterials: THREE.MeshStandardMaterial[] = [roadMatV, roadMatH, ghatRoadMat];

  const curbTex = trackSharedTex(createCurbTexture(anisotropy));
  curbTex.repeat.set(2, 1);
  const sharedCurbMat = trackSharedMat(new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.72 }));

  const sidewalkTex = trackSharedTex(createSidewalkTexture(anisotropy));
  sidewalkTex.repeat.set(2, 4);
  const sharedSidewalkMat = trackSharedMat(new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.82 }));

  const speedBreakerTex = trackSharedTex(createSpeedBreakerTexture(anisotropy));
  const sharedSpeedBreakerMat = trackSharedMat(new THREE.MeshStandardMaterial({ map: speedBreakerTex, roughness: 0.65 }));

  const lineMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const ghatEdgeLineMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const medianBodyMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }));
  const bollardMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    })
  );
  const medianBushMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }));

  const guardrailMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.4 }));
  const guardrailPostMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.45 }));

  // Pothole patch & storm drainage grate shared materials (instanced at low draw cost)
  const potholeCanvas = document.createElement('canvas');
  potholeCanvas.width = 128;
  potholeCanvas.height = 128;
  const phCtx = potholeCanvas.getContext('2d')!;
  phCtx.clearRect(0, 0, 128, 128);
  const phGrad = phCtx.createRadialGradient(64, 64, 8, 64, 64, 58);
  phGrad.addColorStop(0, 'rgba(15, 23, 42, 0.88)');
  phGrad.addColorStop(0.55, 'rgba(30, 41, 59, 0.62)');
  phGrad.addColorStop(0.85, 'rgba(71, 85, 105, 0.25)');
  phGrad.addColorStop(1, 'rgba(71, 85, 105, 0)');
  phCtx.fillStyle = phGrad;
  phCtx.beginPath();
  phCtx.arc(64, 64, 58, 0, Math.PI * 2);
  phCtx.fill();
  phCtx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
  phCtx.lineWidth = 2;
  for (let r = 0; r < 7; r++) {
    const a = (r / 7) * Math.PI * 2 + 0.3;
    phCtx.beginPath();
    phCtx.moveTo(64, 64);
    phCtx.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
    phCtx.stroke();
  }
  const potholeTex = trackSharedTex(new THREE.CanvasTexture(potholeCanvas));
  const potholeMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: potholeTex,
      transparent: true,
      roughness: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );

  const grateCanvas = document.createElement('canvas');
  grateCanvas.width = 64;
  grateCanvas.height = 64;
  const grCtx = grateCanvas.getContext('2d')!;
  grCtx.fillStyle = '#334155';
  grCtx.fillRect(0, 0, 64, 64);
  grCtx.fillStyle = '#090d16';
  for (let gx = 8; gx < 56; gx += 10) {
    grCtx.fillRect(gx, 8, 5, 48);
  }
  const grateTex = trackSharedTex(new THREE.CanvasTexture(grateCanvas));
  const drainGrateMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: grateTex,
      roughness: 0.7,
      metalness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );

  // Shared unit & roadside prop geometries
  const unitPlaneGeom = trackSharedGeom(new THREE.PlaneGeometry(1, 1));
  const unitBoxGeom = trackSharedGeom(new THREE.BoxGeometry(1, 1, 1));
  const bollardGeom = trackSharedGeom(new THREE.CylinderGeometry(0.1, 0.12, 0.75, 8));
  const shrubGeom = trackSharedGeom(new THREE.DodecahedronGeometry(0.45, 0));
  const arrowPlaneGeom = trackSharedGeom(new THREE.PlaneGeometry(1.9, 3.8));
  const signPostGeom = trackSharedGeom(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8));
  const uturnSignBoxGeomV = trackSharedGeom(new THREE.BoxGeometry(0.85, 0.85, 0.08));
  const uturnSignBoxGeomH = trackSharedGeom(new THREE.BoxGeometry(0.08, 0.85, 0.85));
  const speedSignPostGeom = trackSharedGeom(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8));
  const speedSignBoardGeom = trackSharedGeom(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 18));
  const signalPostGeom = trackSharedGeom(new THREE.CylinderGeometry(0.11, 0.13, 5.2, 8));
  const signalArmGeom = trackSharedGeom(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8));
  const signalBoxGeom = trackSharedGeom(new THREE.BoxGeometry(0.55, 1.45, 0.45));
  const lensGeom = trackSharedGeom(new THREE.SphereGeometry(0.16, 10, 10));
  const ghatDashGeom = trackSharedGeom(new THREE.PlaneGeometry(0.24, 3.0));
  const ghatPostGeom = trackSharedGeom(new THREE.BoxGeometry(0.18, 0.72, 0.18));
  const ghatRailGeom = trackSharedGeom(new THREE.BoxGeometry(0.12, 0.24, 5.4));
  const ghatChevronPostGeom = trackSharedGeom(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6));
  const ghatChevronBoardGeom = trackSharedGeom(new THREE.BoxGeometry(0.92, 0.66, 0.08));
  const ghatCatEyeGeom = trackSharedGeom(new THREE.BoxGeometry(0.16, 0.045, 0.18));
  const ghatCatEyeMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    })
  );
  const ghatChevronCanvas = document.createElement('canvas');
  ghatChevronCanvas.width = 128;
  ghatChevronCanvas.height = 96;
  const chCtx = ghatChevronCanvas.getContext('2d')!;
  chCtx.fillStyle = '#0f172a';
  chCtx.fillRect(0, 0, 128, 96);
  chCtx.strokeStyle = '#facc15';
  chCtx.lineWidth = 14;
  chCtx.lineCap = 'square';
  chCtx.beginPath();
  chCtx.moveTo(46, 16);
  chCtx.lineTo(84, 48);
  chCtx.lineTo(46, 80);
  chCtx.stroke();
  const ghatChevronTex = trackSharedTex(new THREE.CanvasTexture(ghatChevronCanvas));
  ghatChevronTex.colorSpace = THREE.SRGBColorSpace;
  const ghatChevronMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: ghatChevronTex,
      emissive: 0xffffff,
      emissiveMap: ghatChevronTex,
      emissiveIntensity: 0.45,
    })
  );
  const ebPoleGeom = trackSharedGeom(new THREE.BoxGeometry(0.24, 7.6, 0.24));
  const ebCrossArmGeom = trackSharedGeom(new THREE.BoxGeometry(1.8, 0.14, 0.14));
  const ebPoleMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 }));

  // Vegetation is now built per-chunk with 14 realistic 3D tree species, 11 ground grass/shrub types, and 8 flower species via vegetationPool.

  // Pooled Street Lamp geometries & shared atmospheric bulb/pool materials
  const lampPoleGeom = trackSharedGeom(new THREE.CylinderGeometry(0.08, 0.11, 6.4, 7));
  const lampArmGeom = trackSharedGeom(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6));
  const lampHeadGeom = trackSharedGeom(new THREE.BoxGeometry(0.75, 0.16, 0.38));
  const lampPoolGeom = trackSharedGeom(new THREE.PlaneGeometry(12, 12));
  const lampMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 }));
  const sharedLampBulbMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 0.2,
    })
  );

  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = 128;
  poolCanvas.height = 128;
  const pctx = poolCanvas.getContext('2d')!;
  const pgrad = pctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  pgrad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
  pgrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
  pctx.fillStyle = pgrad;
  pctx.fillRect(0, 0, 128, 128);
  const poolTex = trackSharedTex(new THREE.CanvasTexture(poolCanvas));
  const poolMat = trackSharedMat(
    new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  // Shared pavement arrow & signage materials
  const makeArrowMat = (type: 'straight' | 'left' | 'right' | 'uturn') => {
    const tex = trackSharedTex(createRoadArrowTexture(type));
    return trackSharedMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
  };
  const straightArrowMat = makeArrowMat('straight');
  const leftArrowMat = makeArrowMat('left');
  const rightArrowMat = makeArrowMat('right');
  const uturnArrowMat = makeArrowMat('uturn');

  const uturnSignTex = trackSharedTex(createUTurnSignTexture());
  const uturnSignMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      map: uturnSignTex,
      emissive: 0xffffff,
      emissiveMap: uturnSignTex,
      emissiveIntensity: 0.35,
    })
  );
  const makeSpeedMat = (limit: string) => {
    const tex = trackSharedTex(createSpeedLimitSignTexture(limit));
    return trackSharedMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.25,
      })
    );
  };
  const speed60Mat = makeSpeedMat('60');
  const speed80Mat = makeSpeedMat('80');
  const speed100Mat = makeSpeedMat('100');
  const speed45Mat = makeSpeedMat('45');

  // Shared KM milestone & NH shield signage helper cache
  const nhShieldMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getNhShieldMaterial = (code: string): THREE.MeshStandardMaterial => {
    let mat = nhShieldMatCache.get(code);
    if (!mat) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#065f46';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(10, 10, 236, 76);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 240, 240);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INDIA NH', 128, 62);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 58px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(code, 128, 178);
      const tex = trackSharedTex(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      mat = trackSharedMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.28,
          roughness: 0.45,
        })
      );
      nhShieldMatCache.set(code, mat);
    }
    return mat;
  };
  const nhShieldBoardGeom = trackSharedGeom(new THREE.BoxGeometry(2.2, 2.2, 0.1));
  const kmPostGeom = trackSharedGeom(new THREE.BoxGeometry(0.65, 1.35, 0.26));
  const kmHeadGeom = trackSharedGeom(new THREE.CylinderGeometry(0.325, 0.325, 0.26, 12, 1, false, 0, Math.PI));
  const kmStoneMatYellow = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72 }));
  const kmStoneMatWhite = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }));

  const floodWaterMat = trackSharedMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b4d5e,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const schoolSignMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    })
  );
  const hospitalRedMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    })
  );
  const hospitalWhiteMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
    })
  );
  const floodMeshes: THREE.Mesh[] = [];
  const patchedZones: Array<{ x: number; z: number; r: number }> = [];
  const roadPatchMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));

  // Pooled 3D composite rural wildlife crossing actors (cattle / spotted deer / elephant)
  const wildlifeRoot = new THREE.Group();
  wildlifeRoot.visible = false;
  scene.add(wildlifeRoot);

  const buildCompositeAnimal = (species: 'cattle' | 'spotted_deer' | 'elephant'): THREE.Group => {
    const g = new THREE.Group();
    const isElephant = species === 'elephant';
    const isDeer = species === 'spotted_deer';
    const bodyColor = isElephant ? 0x64748b : isDeer ? 0xb45309 : 0xe7e5e4;
    const accentColor = isElephant ? 0xfef3c7 : isDeer ? 0xfef3c7 : 0x57534e;
    const bodyMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.88 }));
    const accentMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.72 }));

    const bw = isElephant ? 1.55 : isDeer ? 0.52 : 0.76;
    const bh = isElephant ? 1.45 : isDeer ? 0.56 : 0.76;
    const bl = isElephant ? 2.55 : isDeer ? 1.15 : 1.65;
    const legH = isElephant ? 1.35 : isDeer ? 0.76 : 0.82;
    const legR = isElephant ? 0.24 : isDeer ? 0.06 : 0.095;

    const torso = new THREE.Mesh(trackSharedGeom(new THREE.BoxGeometry(bw, bh, bl)), bodyMat);
    torso.position.set(0, legH + bh * 0.45, 0);
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(
      trackSharedGeom(new THREE.BoxGeometry(bw * 0.68, bh * 0.62, bl * 0.34)),
      bodyMat
    );
    head.position.set(0, legH + bh * 0.68, bl * 0.58);
    g.add(head);

    if (isElephant) {
      const trunk = new THREE.Mesh(trackSharedGeom(new THREE.CylinderGeometry(0.18, 0.11, 1.45, 8)), bodyMat);
      trunk.position.set(0, legH + 0.25, bl * 0.78);
      trunk.rotation.x = 0.25;
      const earL = new THREE.Mesh(trackSharedGeom(new THREE.BoxGeometry(0.12, 0.85, 0.72)), bodyMat);
      earL.position.set(-bw * 0.52, legH + bh * 0.65, bl * 0.5);
      const earR = earL.clone();
      earR.position.x = bw * 0.52;
      const tuskGeom = trackSharedGeom(new THREE.ConeGeometry(0.07, 0.78, 8));
      tuskGeom.rotateX(Math.PI * 0.42);
      const tuskL = new THREE.Mesh(tuskGeom, accentMat);
      tuskL.position.set(-0.28, legH + 0.52, bl * 0.84);
      const tuskR = new THREE.Mesh(tuskGeom, accentMat);
      tuskR.position.set(0.28, legH + 0.52, bl * 0.84);
      g.add(trunk, earL, earR, tuskL, tuskR);
    } else {
      const hornGeom = trackSharedGeom(new THREE.ConeGeometry(0.045, isDeer ? 0.46 : 0.36, 6));
      const hornL = new THREE.Mesh(hornGeom, accentMat);
      hornL.position.set(-bw * 0.24, legH + bh * 1.12, bl * 0.54);
      hornL.rotation.z = 0.32;
      const hornR = new THREE.Mesh(hornGeom, accentMat);
      hornR.position.set(bw * 0.24, legH + bh * 1.12, bl * 0.54);
      hornR.rotation.z = -0.32;
      g.add(hornL, hornR);
    }

    const tail = new THREE.Mesh(trackSharedGeom(new THREE.CylinderGeometry(0.03, 0.02, 0.65, 6)), accentMat);
    tail.position.set(0, legH + bh * 0.3, -bl * 0.55);
    tail.rotation.x = -0.35;
    g.add(tail);

    const legGeom = trackSharedGeom(new THREE.CylinderGeometry(legR, legR * 0.82, legH, 8));
    const legs: THREE.Mesh[] = [];
    const legOffsets: Array<[number, number]> = [
      [-bw * 0.34, bl * 0.35],
      [bw * 0.34, bl * 0.35],
      [-bw * 0.34, -bl * 0.35],
      [bw * 0.34, -bl * 0.35],
    ];
    for (const [lxOff, lzOff] of legOffsets) {
      const leg = new THREE.Mesh(legGeom, bodyMat);
      leg.position.set(lxOff, legH * 0.5, lzOff);
      g.add(leg);
      legs.push(leg);
    }
    g.userData.legs = legs;
    g.visible = false;
    return g;
  };

  const wildlifeActors: Record<'cattle' | 'spotted_deer' | 'elephant', THREE.Group> = {
    cattle: buildCompositeAnimal('cattle'),
    spotted_deer: buildCompositeAnimal('spotted_deer'),
    elephant: buildCompositeAnimal('elephant'),
  };
  wildlifeRoot.add(wildlifeActors.cattle, wildlifeActors.spotted_deer, wildlifeActors.elephant);

  // Shared Coastal Wind Turbine Geometries & Materials (for Tirunelveli-Kanyakumari corridor)
  const windmillTowerGeom = trackSharedGeom(new THREE.CylinderGeometry(0.55, 1.45, 36, 10));
  const windmillHubGeom = trackSharedGeom(new THREE.BoxGeometry(1.6, 1.6, 3.6));
  const windmillBladeGeom = trackSharedGeom(new THREE.BoxGeometry(0.55, 15.5, 0.16));
  const windmillWhiteMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
  const rotatingWindTurbines: THREE.Group[] = [];

  // Shared Textile / Industrial Shed Geometry & Material
  const textileShedGeom = trackSharedGeom(new THREE.BoxGeometry(26, 7.5, 16));
  const textileRoofGeom = trackSharedGeom(new THREE.CylinderGeometry(8.6, 8.6, 26.2, 10, 1, false, 0, Math.PI));
  textileRoofGeom.rotateZ(Math.PI / 2);
  const textileWallMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 }));
  const textileRoofMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65, metalness: 0.25 }));

  // Precompute bounding boxes for statewide highway corridors so chunk lookups are O(1)
  const corridorBBoxes = HIGHWAY_CORRIDORS.map((c) => {
    const samples = getCorridorSamples(c.id);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.z < minZ) minZ = s.z;
      if (s.z > maxZ) maxZ = s.z;
    }
    return { corridor: c, samples, minX, maxX, minZ, maxZ };
  });

  const poleMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 }));
  const housingMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));
  const bridgeConcreteMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }));
  const roofDetailMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }));
  const tankMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));
  const plinthMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 }));
  const chajjaMat = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 }));
  const goldKalasamMat = trackSharedMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.22,
    })
  );
  const mountainMatFar = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.95 }));
  const mountainMatNear = trackSharedMat(new THREE.MeshStandardMaterial({ color: 0x1e4635, roughness: 0.92 }));

  // Building facade material cache (shared across all chunks, glows dynamically at night)
  const buildingMaterials: THREE.MeshStandardMaterial[] = [];
  const facadeMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
  let currentWindowGlow = 0.08;

  const getSharedBuildingMaterial = (
    colorStr: string,
    style: BuildingFacadeStyle = 'stucco_commercial'
  ): THREE.MeshStandardMaterial => {
    const cacheKey = `${colorStr}_${style}`;
    let mat = facadeMaterialCache.get(cacheKey);
    if (!mat) {
      const facade = createBuildingFacadeTextures(colorStr, anisotropy, style);
      trackSharedTex(facade.map);
      trackSharedTex(facade.emissiveMap);
      mat = trackSharedMat(
        new THREE.MeshStandardMaterial({
          map: facade.map,
          emissive: 0xffffff,
          emissiveMap: facade.emissiveMap,
          emissiveIntensity: currentWindowGlow,
          roughness: style === 'glass_it_park' ? 0.25 : 0.72,
          metalness: style === 'glass_it_park' ? 0.45 : 0.08,
        })
      );
      facadeMaterialCache.set(cacheKey, mat);
      buildingMaterials.push(mat);
    }
    return mat;
  };

  // Precompute Curved Mountain Hairpin splines once (< 1ms) for chunk slicing
  const curvedRoadSamples = new Map<string, CurvedSplineSample[]>();
  const curvedRoadHalfWidth = new Map<string, number>();
  CURVED_ROADS.forEach((cr) => {
    curvedRoadHalfWidth.set(cr.id, cr.width / 2);
    const curvePts = cr.points.map((p) => new THREE.Vector3(p.x, 0, p.z));
    const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.42);
    const approxLen = curve.getLength();
    const totalSamples = Math.max(96, Math.min(720, Math.round(approxLen / 45)));
    const halfW = cr.width / 2;
    const samples: CurvedSplineSample[] = [];
    let accumLen = 0;
    let prevCenter: THREE.Vector3 | null = null;

    for (let i = 0; i <= totalSamples; i++) {
      const t = i / totalSamples;
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      if (prevCenter) accumLen += pt.distanceTo(prevCenter);
      prevCenter = pt.clone();

      const perpX = -tan.z;
      const perpZ = tan.x;
      const lx = pt.x - perpX * halfW;
      const lz = pt.z - perpZ * halfW;
      const rx = pt.x + perpX * halfW;
      const rz = pt.z + perpZ * halfW;
      const ly = getTerrainHeight(lx, lz) + 0.038;
      const ry = getTerrainHeight(rx, rz) + 0.038;
      const yaw = Math.atan2(tan.x, tan.z);

      samples.push({
        roadId: cr.id,
        lx,
        ly,
        lz,
        rx,
        ry,
        rz,
        midX: pt.x,
        midY: getTerrainHeight(pt.x, pt.z) + 0.055,
        midZ: pt.z,
        yaw,
        accumLen,
      });
    }
    curvedRoadSamples.set(cr.id, samples);
  });

  // Static World Blueprint Tables (1:1m Tamil Nadu Statewide Landmarks & Mountains)
  const mountainSpecs = [
    { x: -35800, z: -34800, r: 950, h: 680, far: true },
    { x: -34200, z: -37200, r: 850, h: 590, far: true },
    { x: -36200, z: -22800, r: 920, h: 610, far: true },
    { x: -36000, z: -5400, r: 820, h: 520, far: true },
    { x: -35800, z: 13200, r: 880, h: 580, far: true },
    { x: -36200, z: 26400, r: 920, h: 620, far: true },
    { x: -31500, z: -23700, r: 420, h: 280, far: false },
    { x: -22500, z: -25800, r: 380, h: 250, far: false },
    { x: -34800, z: 21900, r: 390, h: 260, far: false },
    { x: -8100, z: 22500, r: 360, h: 230, far: false },
    // Extended Nilgiri / Coonoor / Ooty peaks
    { x: -38000, z: -55000, r: 1200, h: 720, far: true },
    { x: -46000, z: -69000, r: 1400, h: 820, far: true },
    { x: -29000, z: -60000, r: 950, h: 580, far: false },
    // Extended Valparai & Kodaikanal peaks
    { x: -45000, z: 76000, r: 1100, h: 680, far: true },
    { x: 65000, z: 98000, r: 1150, h: 690, far: true },
    { x: 85000, z: 86000, r: 900, h: 540, far: false },
  ];

  const gantries = [
    { x: -14400, z: -11700, title: 'NH-544  ▲  SALEM / OOTY  |  COIMBATORE  ▼', sub: 'தமிழ்நாடு நெடுஞ்சாலை • இடதுபுறம் செல்லவும்', rotY: 0 },
    { x: 0, z: -11700, title: 'ERODE  ▲  |  DINDIGUL  |  TIRUNELVELI  ▼', sub: 'காவிரி பாலம் • SPEED LIMIT 80 KM/H', rotY: 0 },
    { x: 28800, z: -22200, title: 'CHENNAI CMBT  ▲  |  RAMESWARAM  ▼', sub: 'சென்னை – ராமேஸ்வரம் நெடுஞ்சாலை', rotY: 0 },
    { x: -16500, z: -15600, title: 'METTUPALAYAM  ⬅  |  OOTY 36-HAIRPIN GHAT ➔', sub: 'நீலகிரி மலைப்பாதை • 40 KM/H MAX', rotY: Math.PI / 2 },
    { x: 14400, z: 13200, title: 'TRICHY  ▲  |  MADURAI MEENAKSHI  ▼', sub: 'மதுரை மாட்டுத்தாவணி • பெரியார் நிலையம்', rotY: 0 },
    { x: 210000, z: 43200, title: 'NH-83  ▲  THANJAVUR BIG TEMPLE  |  TRICHY  ▼', sub: 'தஞ்சாவூர் – திருச்சி காவிரி டெல்டா நெடுஞ்சாலை', rotY: Math.PI / 2 },
    { x: -66000, z: -98000, title: 'NH-766  ▲  MUDUMALAI / MYSORE  |  OOTY  ▼', sub: 'கூடலூர் – பந்திப்பூர் வனச்சாலை • NO OVERTAKE', rotY: 0 },
    { x: -18500, z: 22600, title: 'BYP-544  ▲  EACHANARI / SALEM BYPASS  |  WALAYAR  ▼', sub: 'கோவை எல் & டி வெளிவட்டச் சாலை • 90 KM/H', rotY: Math.PI / 2 },
  ];

  const speedSigns = [
    { x: -14389.2, z: -8100, rot: 0, mat: speed60Mat },
    { x: -14410.8, z: -18600, rot: Math.PI, mat: speed80Mat },
    { x: -28789.2, z: -18900, rot: Math.PI, mat: speed45Mat },
    { x: 10.8, z: -2700, rot: 0, mat: speed80Mat },
    { x: 28789.2, z: -23700, rot: Math.PI, mat: speed60Mat },
    { x: 14389.2, z: 17400, rot: 0, mat: speed60Mat },
    { x: -28789.2, z: 17700, rot: 0, mat: speed45Mat },
    { x: 10.8, z: 20400, rot: 0, mat: speed80Mat },
  ];

  const buildingColors = ['#cbd5e1', '#e2e8f0', '#d6c7b2', '#94a3b8', '#e5d3b3', '#cbd5e1'];
  const shopNames = [
    'ஸ்ரீ அன்னபூர்ணா • SREE ANNAPOORNA',
    'கோவை சில்க்ஸ் • KOVAI SILKS',
    'சென்னை CMBT பிளாசா • CHENNAI PLAZA',
    'மதுரை முனியாண்டி விலாஸ் • MUNIYANDI VILAS',
    'ஏ2பி நெடுஞ்சாலை உணவகம் • A2B PLAZA',
    'திருச்சி ராக்ஃபோர்ட் டவர் • ROCKFORT ARCADE',
  ];

  const staticBuildings: StaticBuildingSpec[] = [
    // Coimbatore Gandhipuram & RS Puram Urban Blocks
    { x: -14356, z: -9900, w: 34, h: 19, d: 28, colorStr: buildingColors[0], nameIdx: 0, style: 'stucco_commercial' },
    { x: -14444, z: -9900, w: 32, h: 17, d: 26, colorStr: buildingColors[1], nameIdx: 1, style: 'terracotta_heritage' },
    { x: -14356, z: -9760, w: 30, h: 22, d: 26, colorStr: '#94a3b8', nameIdx: 4, style: 'glass_it_park' },
    { x: -14444, z: -10040, w: 32, h: 15, d: 24, colorStr: buildingColors[2], style: 'stucco_commercial' },
    { x: -14356, z: -2650, w: 30, h: 16, d: 24, colorStr: buildingColors[4], nameIdx: 1, style: 'terracotta_heritage' },
    { x: -14444, z: -2650, w: 28, h: 18, d: 24, colorStr: '#cbd5e1', style: 'glass_it_park' },
    { x: -14356, z: 3900, w: 36, h: 20, d: 32, colorStr: buildingColors[2], nameIdx: 0, style: 'stucco_commercial' },
    { x: -14444, z: 3900, w: 34, h: 16, d: 28, colorStr: buildingColors[3], nameIdx: 4, style: 'stucco_commercial' },
    // Tiruppur / Avinashi / Erode / Salem IT & Textile Complexes
    { x: -4500, z: -15642, w: 36, h: 18, d: 26, colorStr: buildingColors[4], nameIdx: 1, style: 'stucco_commercial' },
    { x: -4360, z: -15642, w: 32, h: 21, d: 24, colorStr: '#94a3b8', style: 'glass_it_park' },
    { x: 44, z: -9900, w: 34, h: 17, d: 30, colorStr: buildingColors[0], nameIdx: 5, style: 'stucco_commercial' },
    { x: -46, z: -9900, w: 30, h: 15, d: 26, colorStr: buildingColors[2], style: 'terracotta_heritage' },
    { x: -14446, z: -25500, w: 36, h: 19, d: 28, colorStr: buildingColors[2], nameIdx: 4, style: 'stucco_commercial' },
    { x: -14354, z: -25500, w: 32, h: 22, d: 26, colorStr: '#94a3b8', style: 'glass_it_park' },
    // Chennai CMBT & OMR / Tambaram Skyline
    { x: 28754, z: -26400, w: 42, h: 28, d: 38, colorStr: buildingColors[1], nameIdx: 2, style: 'glass_it_park' },
    { x: 28846, z: -26400, w: 38, h: 24, d: 34, colorStr: buildingColors[3], nameIdx: 2, style: 'glass_it_park' },
    { x: 28754, z: -26240, w: 34, h: 20, d: 28, colorStr: buildingColors[0], nameIdx: 4, style: 'stucco_commercial' },
    { x: 28756, z: -20100, w: 36, h: 19, d: 28, colorStr: buildingColors[5], nameIdx: 4, style: 'stucco_commercial' },
    // Trichy, Dindigul, Madurai & Tirunelveli Blocks
    { x: 14446, z: -9900, w: 36, h: 19, d: 30, colorStr: buildingColors[0], nameIdx: 5, style: 'terracotta_heritage' },
    { x: 14354, z: -9900, w: 32, h: 17, d: 28, colorStr: buildingColors[2], style: 'stucco_commercial' },
    { x: 46, z: 6900, w: 32, h: 15, d: 28, colorStr: buildingColors[4], nameIdx: 4, style: 'stucco_commercial' },
    { x: 6900, z: 15556, w: 36, h: 18, d: 30, colorStr: buildingColors[4], nameIdx: 3, style: 'terracotta_heritage' },
    { x: 14354, z: 20100, w: 34, h: 18, d: 30, colorStr: buildingColors[2], nameIdx: 3, style: 'terracotta_heritage' },
    { x: 48, z: 27300, w: 34, h: 16, d: 28, colorStr: buildingColors[1], nameIdx: 5, style: 'stucco_commercial' },
    // Hill Cottages (Ooty, Coonoor, Valparai, Kodaikanal)
    { x: -28756, z: -26700, w: 24, h: 10, d: 20, colorStr: '#fde68a', style: 'hill_cottage' },
    { x: -28846, z: -20700, w: 22, h: 9, d: 18, colorStr: '#fed7aa', style: 'hill_cottage' },
    { x: -33300, z: 31240, w: 24, h: 10, d: 18, colorStr: '#fde68a', style: 'hill_cottage' },
    { x: -6900, z: 17483, w: 24, h: 9, d: 18, colorStr: '#fed7aa', style: 'hill_cottage' },
  ];

  const roadsideStalls = [
    { x: -14387.8, z: -7200, rot: Math.PI, type: 'coco' as const },
    { x: -14412.2, z: 1200, rot: 0, type: 'tea' as const },
    { x: -14387.8, z: -9890, rot: Math.PI, type: 'tea' as const },
    { x: -14412.2, z: -2690, rot: 0, type: 'coco' as const },
    { x: 12.2, z: 4320, rot: -Math.PI / 2, type: 'coco' as const },
    { x: 28787.8, z: -23100, rot: Math.PI, type: 'tea' as const },
    { x: -28787.8, z: 8100, rot: Math.PI, type: 'coco' as const },
    { x: 14387.8, z: 17700, rot: 0, type: 'tea' as const },
  ];

  // Street-level Tamil Nadu Commercial Shop Rows (facing road at ±17.2m from center, zero roadway overlap)
  const commercialShops: Array<{
    x: number;
    z: number;
    rotY: number;
    kind: CommercialShopKind;
    ta: string;
    en: string;
    color: number;
  }> = [
    // Gandhipuram & RS Puram (X = -14400)
    { x: -14382.5, z: -10010, rotY: -Math.PI / 2, kind: 'bakery', ta: 'கோவை அய்யங்கார் பேக்கரி', en: 'IYENGAR BAKERY & TEA', color: 0xb45309 },
    { x: -14382.5, z: -9988, rotY: -Math.PI / 2, kind: 'pharmacy', ta: 'கற்பகம் மெடிக்கல்ஸ்', en: 'KARPAGAM PHARMACY 24H', color: 0x059669 },
    { x: -14382.5, z: -9962, rotY: -Math.PI / 2, kind: 'silks', ta: 'ஸ்ரீ கணபதி சில்க்ஸ்', en: 'GANAPATHY SILKS', color: 0x9f1239 },
    { x: -14382.5, z: -9925, rotY: -Math.PI / 2, kind: 'fruit_stall', ta: 'கோவை காய்கறி & பழக்கடை', en: 'KOVAI VEGETABLE MART', color: 0x15803d },
    { x: -14417.5, z: -9960, rotY: Math.PI / 2, kind: 'tiffin', ta: 'ஸ்ரீ அன்னபூர்ணா டிபன்', en: 'ANNAPOORNA TIFFIN', color: 0x0f766e },
    { x: -14417.5, z: -9935, rotY: Math.PI / 2, kind: 'supermarket', ta: 'கண்ணன் டிபார்ட்மென்ட்', en: 'KANNAN SUPERMARKET', color: 0x1d4ed8 },
    { x: -14417.5, z: -9895, rotY: Math.PI / 2, kind: 'hardware', ta: 'ஆறுமுகம் மொபைல் & ரீசார்ஜ்', en: 'KOVAI MOBILE & SPARES', color: 0x0284c7 },
    { x: -14417.5, z: -9850, rotY: Math.PI / 2, kind: 'hardware', ta: 'கொங்கு ஆட்டோ ஸ்பேர்ஸ்', en: 'KONGU AUTO SPARES', color: 0x334155 },
    // Ukkadam & Town Hall (X = -14400)
    { x: -14382.5, z: -2660, rotY: -Math.PI / 2, kind: 'fruit_stall', ta: 'உக்கடம் பழ அங்காடி', en: 'UKKADAM FRUIT MARKET', color: 0xd97706 },
    { x: -14382.5, z: -2635, rotY: -Math.PI / 2, kind: 'bakery', ta: 'நெல்லை ஹல்வா கடை', en: 'NELLAI SWEETS & COFFEE', color: 0xb91c1c },
    { x: -14417.5, z: -2735, rotY: Math.PI / 2, kind: 'pharmacy', ta: 'அப்போலோ மெடிக்கல்ஸ்', en: 'APOLLO PHARMACY', color: 0x059669 },
    // Singanallur (Z = 0, near X = -11100)
    { x: -11128, z: -17.5, rotY: 0, kind: 'tiffin', ta: 'ஆனந்த பவன் உணவகம்', en: 'ANANDA BHAVAN HOTEL', color: 0x0369a1 },
    { x: -11072, z: -17.5, rotY: 0, kind: 'bakery', ta: 'சிங்காநல்லூர் பேக்கரி', en: 'SINGAI HOT PUFFS', color: 0xd97706 },
    // Mettupalayam & Ooty Road Junction
    { x: -14382.5, z: -15535, rotY: -Math.PI / 2, kind: 'tiffin', ta: 'மேட்டுப்பாளையம் டீ ஸ்டால்', en: 'MTP HIGHWAY TEA KADAI', color: 0xb45309 },
    { x: -28817.5, z: -31140, rotY: Math.PI / 2, kind: 'bakery', ta: 'நீலகிரி ஹோம்மேட் சாக்லேட்', en: 'OOTY TEA & CHOCOLATE', color: 0x7c2d12 },
    // Tiruppur (Z = -15600, X = -4500)
    { x: -4530, z: -15582.5, rotY: Math.PI, kind: 'silks', ta: 'திருப்பூர் காட்டன் மார்ட்', en: 'TIRUPPUR KNITWEAR', color: 0x7c2d12 },
    { x: -4470, z: -15582.5, rotY: Math.PI, kind: 'tiffin', ta: 'அன்னபூரணி மெஸ்', en: 'TIRUPPUR TIFFIN', color: 0x0f766e },
    // Erode & Salem
    { x: -17.5, z: -9940, rotY: Math.PI / 2, kind: 'supermarket', ta: 'ஈரோடு டெக்ஸ்டைல் மால்', en: 'ERODE TEXTILE HUB', color: 0x0369a1 },
    { x: 17.5, z: -9860, rotY: -Math.PI / 2, kind: 'tiffin', ta: 'பவானி ஹோட்டல்', en: 'BHAVANI MESS & TEA', color: 0xb45309 },
    { x: -14382.5, z: -25460, rotY: -Math.PI / 2, kind: 'bakery', ta: 'சேலம் மாம்பழ ஜூஸ்', en: 'SALEM MANGO & BAKERY', color: 0xd97706 },
    // Trichy, Madurai & Chennai CMBT
    { x: 14382.5, z: -9935, rotY: -Math.PI / 2, kind: 'tiffin', ta: 'காவேரி ஃபில்டர் காபி', en: 'KAVERI COFFEE HOUSE', color: 0x78350f },
    { x: 14417.5, z: 20135, rotY: Math.PI / 2, kind: 'tiffin', ta: 'மதுரை முனியாண்டி விலாஸ்', en: 'MADURAI MUNIYANDI VILAS', color: 0x9f1239 },
    { x: 14382.5, z: 20060, rotY: -Math.PI / 2, kind: 'silks', ta: 'சுங்கடி சில்க்ஸ்', en: 'MADURAI SUNGUDI SILKS', color: 0xbe185d },
    { x: 28817.5, z: -26435, rotY: -Math.PI / 2, kind: 'supermarket', ta: 'சரவணா சூப்பர் மார்க்கெட்', en: 'CHENNAI GRAND PLAZA', color: 0x1d4ed8 },
    { x: 28817.5, z: -26365, rotY: -Math.PI / 2, kind: 'pharmacy', ta: 'மெட் பிளஸ் பார்மசி', en: 'MEDPLUS 24/7 CARE', color: 0x059669 },
    // Expanded Urban Retail Corridors (Tea Kadai, Mobile, Auto Spares, Showroom, ATM, Clinic)
    { x: -14380, z: -9780, rotY: -Math.PI / 2, kind: 'tea_kadai', ta: 'கோவை டீ கடை', en: 'KOVAI MASTER TEA KADAI', color: 0xb45309 },
    { x: -14380, z: -9750, rotY: -Math.PI / 2, kind: 'mobile_shop', ta: 'சக்தி மொபைல் வேர்ல்ட்', en: 'SAKTHI MOBILES & 5G', color: 0x0284c7 },
    { x: -14420, z: -9720, rotY: Math.PI / 2, kind: 'bank_atm', ta: 'பாரத ஸ்டேட் வங்கி ATM', en: 'SBI 24x7 ATM & BANK', color: 0x1d4ed8 },
    { x: -14420, z: -9685, rotY: Math.PI / 2, kind: 'clinic', ta: 'அருள் மருத்துவமனை', en: 'ARUL POLYCLINIC', color: 0x0ea5e9 },
    { x: -14380, z: -7080, rotY: -Math.PI / 2, kind: 'auto_spares', ta: 'லக்ஷ்மி டயர் & ஸ்பேர்ஸ்', en: 'LAKSHMI BUS SPARES', color: 0x334155 },
    { x: -14380, z: 3740, rotY: -Math.PI / 2, kind: 'showroom', ta: 'சென்னை சில்க்ஸ் ஷோரூம்', en: 'THE CHENNAI SILKS PLAZA', color: 0x9f1239 },
    { x: -14420, z: 3760, rotY: Math.PI / 2, kind: 'tea_kadai', ta: 'உக்கடம் நைட் டீ ஸ்டால்', en: 'UKKADAM 24H TEA', color: 0xd97706 },
    { x: -4565, z: -15620, rotY: 0, kind: 'showroom', ta: 'திருப்பூர் எக்ஸ்போர்ட் மால்', en: 'KONGU TEXTILE SHOWROOM', color: 0x0284c7 },
    { x: 24, z: -9760, rotY: -Math.PI / 2, kind: 'bank_atm', ta: 'இந்தியன் வங்கி ATM', en: 'INDIAN BANK ATM', color: 0x1e40af },
    { x: 14380, z: -9840, rotY: -Math.PI / 2, kind: 'clinic', ta: 'காவேரி கிளினிக்', en: 'KAVERI DENTAL & CLINIC', color: 0x0ea5e9 },
    { x: 28820, z: -26220, rotY: -Math.PI / 2, kind: 'mobile_shop', ta: 'சென்னை மொபைல் பஜார்', en: 'CMBT DIGITAL HUB', color: 0x0284c7 },
    { x: 28780, z: -26220, rotY: Math.PI / 2, kind: 'showroom', ta: 'போத்தீஸ் கிராண்ட் ஷோரூம்', en: 'POTHYS GRAND BAZAAR', color: 0xbe185d },
    // Pollachi Village Market
    { x: -28817.5, z: 10530, rotY: Math.PI / 2, kind: 'fruit_stall', ta: 'பொள்ளாச்சி தேங்காய் கடை', en: 'POLLACHI TENDER COCONUT', color: 0x15803d },
  ];

  // Institutional Landmarks (Hospital, School, Cinema, Workshop, Kongu Village Houses)
  const institutionalLandmarks: Array<{
    x: number;
    z: number;
    rotY: number;
    kind: InstitutionalBuildingKind;
    en: string;
    ta: string;
    halfW: number;
    halfD: number;
  }> = [
    { x: -14426, z: -9780, rotY: Math.PI / 2, kind: 'hospital', en: 'KOVAI MEDICAL CENTRE', ta: 'கோவை மருத்துவமனை', halfW: 10, halfD: 7 },
    { x: -14374, z: -2560, rotY: -Math.PI / 2, kind: 'cinema', en: 'KAVERI TALKIES 4K', ta: 'காவேரி திரையரங்கம்', halfW: 9, halfD: 9 },
    { x: -14426, z: 3820, rotY: Math.PI / 2, kind: 'school', en: 'GOVT HIGHER SEC SCHOOL', ta: 'அரசு மேல்நிலைப் பள்ளி', halfW: 8, halfD: 7 },
    { x: -14374, z: -7140, rotY: -Math.PI / 2, kind: 'workshop', en: 'TNSTC COIMBATORE DEPOT', ta: 'அரசு பேருந்து பணிமனை', halfW: 8, halfD: 7 },
    { x: 24, z: -9820, rotY: -Math.PI / 2, kind: 'hospital', en: 'ERODE GH HOSPITAL', ta: 'ஈரோடு அரசு மருத்துவமனை', halfW: 10, halfD: 7 },
    { x: 28826, z: -26300, rotY: -Math.PI / 2, kind: 'cinema', en: 'SATHYAM CINEMAS CMBT', ta: 'சத்யம் சினிமாஸ்', halfW: 9, halfD: 9 },
    { x: -28824, z: 10420, rotY: Math.PI / 2, kind: 'village_house', en: 'KONGU FARMHOUSE', ta: 'கொங்கு கிராம இல்லம்', halfW: 5, halfD: 4 },
    { x: -28776, z: 10440, rotY: -Math.PI / 2, kind: 'village_house', en: 'POLLACHI THINNAI', ta: 'பொள்ளாச்சி வீடு', halfW: 5, halfD: 4 },
    { x: -14424, z: 11040, rotY: Math.PI / 2, kind: 'village_house', en: 'PALANI PILGRIM REST', ta: 'பழனி மடம்', halfW: 5, halfD: 4 },
  ];

  // Traditional Tamil Nadu Dravidian Temples (Grand Gopuram landmarks & Town temples)
  const dravidianTemples: Array<{
    x: number;
    z: number;
    rotY: number;
    size: 'grand' | 'town';
    festivalLit: boolean;
    ta: string;
    en: string;
  }> = [
    { x: -14438, z: -2820, rotY: Math.PI / 2, size: 'grand', festivalLit: true, ta: 'அருள்மிகு கோனியம்மன் கோவில்', en: 'KONIAMMAN TEMPLE · KOVAI' },
    { x: -14362, z: -10180, rotY: -Math.PI / 2, size: 'town', festivalLit: false, ta: 'ஸ்ரீ விநாயகர் ஆலயம்', en: 'GANDHIPURAM VINAYAGAR' },
    { x: -14362, z: 4120, rotY: -Math.PI / 2, size: 'grand', festivalLit: true, ta: 'ஈச்சனாரி விநாயகர் கோவில்', en: 'EACHANARI TEMPLE' },
    { x: 24056, z: -22058, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'அவிநாசியப்பர் திருக்கோவில்', en: 'AVINASHI LINGESWARAR' },
    { x: 74060, z: -34060, rotY: -Math.PI * 0.75, size: 'town', festivalLit: false, ta: 'திண்டல் முருகன் கோவில்', en: 'THINDAL MURUGAN TEMPLE' },
    { x: 136064, z: -64062, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'சுகவனேஸ்வரர் திருக்கோவில்', en: 'SALEM SUGAVANESWARAR' },
    { x: 194060, z: 42062, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'ஸ்ரீரங்கம் ரங்கநாதர் கோவில்', en: 'SRIRANGAM RAJA GOPURAM' },
    { x: 248058, z: 46060, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'தஞ்சாவூர் பெரிய கோவில்', en: 'BRIHADEESWARAR BIG TEMPLE' },
    { x: 42060, z: 60060, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'பழனி தண்டாயுதபாணி', en: 'PALANI HILL TEMPLE' },
    { x: 122060, z: 140066, rotY: Math.PI, size: 'grand', festivalLit: true, ta: 'மதுரை மீனாட்சி அம்மன்', en: 'MEENAKSHI AMMAN TEMPLE' },
    { x: 248054, z: 166052, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'ராமநாதசுவாமி திருக்கோவில்', en: 'RAMESWARAM TEMPLE' },
    { x: 82058, z: 368048, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'பகவதி அம்மன் ஆலயம்', en: 'KANYAKUMARI AMMAN TEMPLE' },
    { x: 208052, z: -166054, rotY: -Math.PI * 0.75, size: 'town', festivalLit: false, ta: 'ஜலகண்டேஸ்வரர் கோவில்', en: 'VELLORE FORT TEMPLE' },
    { x: 318056, z: -260054, rotY: -Math.PI * 0.75, size: 'grand', festivalLit: true, ta: 'வடபழனி முருகன் கோவில்', en: 'VADAPALANI MURUGAN' },
  ];

  // Compact Tamil Nadu Roadside & Village Shrines
  const roadsideShrines: Array<{
    x: number;
    z: number;
    rotY: number;
    variant: 'pillaiyar' | 'amman' | 'murugan';
  }> = [
    { x: -14378, z: -22140, rotY: -Math.PI / 2, variant: 'amman' },
    { x: -8120, z: -24, rotY: 0, variant: 'pillaiyar' },
    { x: -26534, z: -47516, rotY: Math.PI / 2, variant: 'pillaiyar' },
    { x: -38532, z: -64524, rotY: Math.PI / 2, variant: 'murugan' },
    { x: -18034, z: 39028, rotY: Math.PI / 2, variant: 'murugan' },
    { x: -16230, z: 26816, rotY: Math.PI / 2, variant: 'pillaiyar' },
    { x: 135938, z: -64050, rotY: Math.PI / 4, variant: 'pillaiyar' },
    { x: 124050, z: 134040, rotY: -Math.PI * 0.75, variant: 'amman' },
  ];

  // Electric Bus & Car DC Fast Charging Hubs
  const evChargingHubs: Array<{ x: number; z: number; rotY: number; brand: string }> = [
    { x: -14374, z: -12080, rotY: -Math.PI / 2, brand: 'TANGEDCO EV HUB' },
    { x: 136052, z: -64015, rotY: -Math.PI * 0.65, brand: 'ZEON SALEM FAST DC' },
    { x: 124054, z: 133952, rotY: -Math.PI * 0.7, brand: 'TNSTC MADURAI E-HUB' },
    { x: 193946, z: 42048, rotY: Math.PI * 0.65, brand: 'TRICHY E-BUS CHARGE' },
    { x: 317946, z: -260050, rotY: Math.PI * 0.65, brand: 'CHENNAI CMBT E-HUB' },
  ];

  // Grand City Welcome Archways (>23.6m clear span over highways)
  const welcomeArches: Array<{
    x: number;
    z: number;
    rotY: number;
    ta: string;
    en: string;
    accent: number;
  }> = [
    { x: -14400, z: -13800, rotY: 0, ta: 'கோயம்புத்தூர் மாநகராட்சி', en: 'WELCOME TO COIMBATORE', accent: 0x168bff },
    { x: -14400, z: 6200, rotY: 0, ta: 'கொங்கு மண்டல நெடுஞ்சாலை', en: 'KONGU CORRIDOR · NH-83', accent: 0x059669 },
    { x: -14400, z: -28600, rotY: 0, ta: 'நீலகிரி மலைப்பாதை', en: 'WELCOME TO NILGIRIS · OOTY', accent: 0x15803d },
    { x: 20500, z: -20400, rotY: Math.atan2(5500, -2500), ta: 'திருப்பூர் – அவிநாசி', en: 'WELCOME TO TEXTILE BELT', accent: 0x0284c7 },
    { x: 131000, z: -61800, rotY: Math.atan2(20000, -8500), ta: 'சேலம் மாநகராட்சி', en: 'WELCOME TO SALEM', accent: 0xd97706 },
    { x: 123400, z: 135200, rotY: -0.69, ta: 'தூங்கா நகரம் மதுரை', en: 'WELCOME TO MADURAI', accent: 0x9f1239 },
    { x: 315500, z: -252000, rotY: -0.35, ta: 'சென்னை பெருநகரம்', en: 'WELCOME TO CHENNAI METRO', accent: 0x168bff },
  ];

  // Roadside Tamil Nadu Commercial Billboards
  const billboards = [
    { x: -14384, z: -9450, rotY: -Math.PI / 3, head: 'நெல்லை சில்க்ஸ் · KOVAI', sub: 'GRAND WEDDING SILK SAREE BAZAAR', bg: '#7f1d1d', acc: '#fde047' },
    { x: -14416, z: -4800, rotY: Math.PI / 3, head: 'A2B · சரவண பவன்', sub: 'PURE VEG HIGHWAY FILTER COFFEE 24H', bg: '#064e3b', acc: '#a7f3d0' },
    { x: 16, z: -7200, rotY: -Math.PI / 3, head: 'நீலகிரி தேயிலை · OOTY', sub: 'FRESH NILGIRI ORTHODOX TEA ESTATES', bg: '#14532d', acc: '#fef08a' },
    { x: 28784, z: -24200, rotY: Math.PI / 3, head: 'CHENNAI METRO PORT', sub: 'EXPRESS BUS TERMINAL GATEWAY · NH48', bg: '#1e3a8a', acc: '#bae6fd' },
    { x: 14384, z: 18400, rotY: -Math.PI / 3, head: 'மதுரை மல்லி · MEENAKSHI', sub: 'WELCOME TO TEMPLE CITY MADURAI', bg: '#831843', acc: '#fbcfe8' },
  ];

  const terminalDetailGroups: Array<{ group: THREE.Group; wx: number; wz: number }> = [];

  // Public Parks & Botanical Gardens across Tamil Nadu Cities
  const publicParks: Array<{ x: number; z: number; radius: number }> = [
    { x: -14358, z: -9640, radius: 24 }, // Coimbatore VOC Park
    { x: -14448, z: -10260, radius: 22 }, // Gandhipuram Urban Garden
    { x: 318060, z: -259920, radius: 26 }, // Chennai Semmozhi Poonga
    { x: 122060, z: 139880, radius: 24 }, // Madurai Rajaji Garden
    { x: 194065, z: 41920, radius: 24 }, // Trichy Teppakulam Park
    { x: -50940, z: -77940, radius: 28 }, // Ooty Botanical Park
    { x: -17935, z: 38930, radius: 24 }, // Pollachi Coconut Park
  ];

  const speedBreakerCoords: Array<{ x: number; z: number; rotY: number }> = [
    { x: -14400, z: -9750, rotY: 0 },
    { x: -14400, z: 3860, rotY: 0 },
    { x: 0, z: -9780, rotY: 0 },
    { x: 28800, z: -26250, rotY: 0 },
    { x: -28800, z: 10390, rotY: 0 },
  ];

  const dummy = new THREE.Object3D();
  const colPlain = new THREE.Color(0xc7b89c);
  const colTextile = new THREE.Color(0xd4c8a8);
  const colDelta = new THREE.Color(0x82b366);
  const colGhat = new THREE.Color(0x4c9150);
  const colTea = new THREE.Color(0x3a7d44);
  const colCoconut = new THREE.Color(0x6ca358);
  const colTemple = new THREE.Color(0xd6bf99);
  const colCoast = new THREE.Color(0xe7d8b1);
  const colTemp = new THREE.Color();
  const dryRoadColor = new THREE.Color(0xffffff);
  const mistRoadColor = new THREE.Color(0x64748b);
  const wetRoadColor = new THREE.Color(0x181a1f);
  const roadColorScratch = new THREE.Color();

  const buildChunk = (cx: number, cz: number): WorldChunk => {
    const key = `${cx}_${cz}`;
    const minX = cx * CHUNK_SIZE;
    const maxX = minX + CHUNK_SIZE;
    const minZ = cz * CHUNK_SIZE;
    const maxZ = minZ + CHUNK_SIZE;
    const centerX = minX + CHUNK_SIZE * 0.5;
    const centerZ = minZ + CHUNK_SIZE * 0.5;

    const group = new THREE.Group();
    group.position.set(centerX - renderOriginX, 0, centerZ - renderOriginZ);

    const chunkColliders: AABBCollider[] = [];
    const chunkSignals: TrafficSignalUnit[] = [];
    const chunkRailCrossings: RailCrossingUnit[] = [];
    const chunkStops: StopMeshTracker[] = [];
    const chunkWalkers: PedWalker[] = [];
    const ownedGeometries: THREE.BufferGeometry[] = [];
    const ownedMaterials: THREE.Material[] = [];
    const ownedTextures: THREE.Texture[] = [];

    const pushLocalBoxMatrix = (
      target: THREE.Matrix4[],
      wx: number,
      wy: number,
      wz: number,
      sx: number,
      sy: number,
      sz: number,
      rx: number = 0,
      ry: number = 0
    ) => {
      dummy.position.set(wx - centerX, wy, wz - centerZ);
      dummy.rotation.set(rx, ry, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      target.push(dummy.matrix.clone());
    };

    const addInstancedBatch = (
      geom: THREE.BufferGeometry,
      mat: THREE.Material,
      matrices: THREE.Matrix4[],
      castShadow = false,
      receiveShadow = false
    ) => {
      if (matrices.length === 0) return;
      const im = new THREE.InstancedMesh(geom, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        im.setMatrixAt(i, matrices[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = castShadow;
      im.receiveShadow = receiveShadow;
      group.add(im);
    };

    const chunk = {
      lighthouses: [] as THREE.Object3D[],
      bobbingBoats: [] as Array<{ obj: THREE.Object3D; baseY: number; phase: number }>,
      underpassTrains: [] as Array<{ group: THREE.Group; spanM: number; phase: number }>,
    };

    // A. Displaced Multi-Biome Terrain Tile with Carved Riverbeds, Canals, Seabeds & Dam Basins
    const terrainGeom = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 20, 20);
    ownedGeometries.push(terrainGeom);
    const tPos = terrainGeom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(tPos.count * 3);
    for (let i = 0; i < tPos.count; i++) {
      const wx = centerX + tPos.getX(i);
      const wz = centerZ - tPos.getY(i);
      const h = getGroundTerrainHeight(wx, wz);
      tPos.setZ(i, h - 0.08);

      const biome = getDistrictBiomeAt(wx, wz);
      const baseBiomeCol =
        biome === 'tea_estates'
          ? colTea
          : biome === 'forest_ghat'
            ? colGhat
            : biome === 'farmland_delta'
              ? colDelta
              : biome === 'coconut_grove'
                ? colCoconut
                : biome === 'textile_kongu'
                  ? colTextile
                  : biome === 'temple_commercial'
                    ? colTemple
                    : biome === 'coastal_windmills'
                      ? colCoast
                      : colPlain;

      const hillBlend = Math.min(1, Math.max(0, h) / 72.0);
      colTemp.copy(baseBiomeCol).lerp(colGhat, hillBlend * 0.55);

      const waterSample = getWaterSurfaceAt(wx, wz);
      if (waterSample.isBeachZone) {
        colTemp.lerp(colCoast, 0.88);
      } else if (waterSample.isWater) {
        colTemp.setHex(0x3b4d5e);
      }

      colors[i * 3 + 0] = colTemp.r;
      colors[i * 3 + 1] = colTemp.g;
      colors[i * 3 + 2] = colTemp.b;
    }
    terrainGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeom.computeVertexNormals();
    const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
    terrainMesh.rotation.x = -Math.PI / 2;
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    // B. Animated Rivers, Canals, Ocean Waves, Harbours, Lighthouses, Dams, Bridges, Flyovers, Underpasses & Tunnels
    const infraBuilt = populateChunkGeographyAndInfrastructure(
      group,
      minX,
      maxX,
      minZ,
      maxZ,
      centerX,
      centerZ,
      {
        concreteMat: bridgeConcreteMat,
        asphaltMat: ghatRoadMat,
        steelMat: geoSteelMat,
        guardrailMat,
        postMat: poleMat,
        stoneMat: geoStoneMat,
        sandMat: geoSandMat,
        lampBulbMat: sharedLampBulbMat,
        lampPoolMat: poolMat,
        cableMat: geoCableMat,
        rockMat: geoRockMat,
        hazardMat: geoHazardMat,
        railWoodMat: geoRailWoodMat,
        railSteelMat: geoRailSteelMat,
        shaders: geoShaders,
      },
      ownedGeometries,
      ownedMaterials,
      ownedTextures
    );
    for (let ic = 0; ic < infraBuilt.colliders.length; ic++) {
      chunkColliders.push(infraBuilt.colliders[ic] as AABBCollider);
    }
    chunk.lighthouses.push(...infraBuilt.rotatingLighthouses);
    chunk.bobbingBoats.push(...infraBuilt.bobbingBoats);
    chunk.underpassTrains.push(...infraBuilt.tunnelTrainUnits);

    // C. Mountain Ridges overlapping this chunk
    for (const m of mountainSpecs) {
      if (m.x >= minX && m.x < maxX && m.z >= minZ && m.z < maxZ) {
        const coneGeom = new THREE.ConeGeometry(m.r, m.h, 9);
        ownedGeometries.push(coneGeom);
        const hill = new THREE.Mesh(coneGeom, m.far ? mountainMatFar : mountainMatNear);
        const groundY = getTerrainHeight(m.x, m.z);
        hill.position.set(m.x - centerX, groundY + m.h * 0.42, m.z - centerZ);
        hill.scale.set(1.2, 1, 1.45);
        group.add(hill);
      }
    }

    const dashMatrices: THREE.Matrix4[] = [];
    const yellowLineMatrices: THREE.Matrix4[] = [];
    const curbMatrices: THREE.Matrix4[] = [];
    const sidewalkMatrices: THREE.Matrix4[] = [];
    const medianMatrices: THREE.Matrix4[] = [];
    const bollardMatrices: THREE.Matrix4[] = [];
    const shrubMatrices: THREE.Matrix4[] = [];
    const zebraMatrices: THREE.Matrix4[] = [];
    const lampPoleMatrices: THREE.Matrix4[] = [];
    const lampArmMatrices: THREE.Matrix4[] = [];
    const lampHeadMatrices: THREE.Matrix4[] = [];
    const lampPoolMatrices: THREE.Matrix4[] = [];
    const ebPoleMatrices: THREE.Matrix4[] = [];
    const ebCrossMatrices: THREE.Matrix4[] = [];
    const potholeMatrices: THREE.Matrix4[] = [];
    const drainGrateMatrices: THREE.Matrix4[] = [];
    const ghatPostMatrices: THREE.Matrix4[] = [];
    const ghatRailMatrices: THREE.Matrix4[] = [];
    const vegAnchors: VegetationAnchor[] = [];

    const roadW = ROAD_NETWORK.roadWidth;
    const halfRoad = roadW / 2;

    const placePavementArrow = (wx: number, wz: number, rotZ: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(arrowPlaneGeom, mat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rotZ;
      m.position.set(wx - centerX, getTerrainHeight(wx, wz) + 0.04, wz - centerZ);
      group.add(m);
    };

    const populateRoadFurniture = (centerAxisCoord: number, isVertical: boolean) => {
      const startAlong = Math.max(
        isVertical ? ROAD_NETWORK.gridMinZ : ROAD_NETWORK.gridMinX,
        isVertical ? minZ : minX
      );
      const endAlong = Math.min(
        isVertical ? ROAD_NETWORK.gridMaxZ : ROAD_NETWORK.gridMaxX,
        isVertical ? maxZ : maxX
      );
      if (endAlong <= startAlong) return;

      const spanLen = endAlong - startAlong;
      const spanMid = (startAlong + endAlong) * 0.5;
      const segCount = Math.max(8, Math.round(spanLen / 15));
      const roadGeom = isVertical
        ? new THREE.PlaneGeometry(roadW, spanLen, 4, segCount)
        : new THREE.PlaneGeometry(spanLen, roadW, segCount, 4);
      ownedGeometries.push(roadGeom);

      const wxBase = isVertical ? centerAxisCoord : spanMid;
      const wzBase = isVertical ? spanMid : centerAxisCoord;
      const posAttr = roadGeom.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const wx = wxBase + posAttr.getX(i);
        const wz = wzBase - posAttr.getY(i);
        posAttr.setZ(i, getTerrainHeight(wx, wz) + 0.025);
      }
      roadGeom.computeVertexNormals();

      const roadMesh = new THREE.Mesh(roadGeom, isVertical ? roadMatV : roadMatH);
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.position.set(wxBase - centerX, 0, wzBase - centerZ);
      roadMesh.receiveShadow = true;
      group.add(roadMesh);

      // Step every 12m cleanly aligned to world multiples of 12
      const firstStep = Math.ceil((startAlong + 0.01) / 12) * 12;
      for (let pos = firstStep; pos < endAlong; pos += 12) {
        const checkX = isVertical ? centerAxisCoord : pos;
        const checkZ = isVertical ? pos : centerAxisCoord;
        const inIntersection =
          ROAD_NETWORK.verticalX.some((vx) => Math.abs(checkX - vx) < 11.5) &&
          ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(checkZ - hz) < 11.5);

        if (inIntersection) continue;
        const gy = getTerrainHeight(checkX, checkZ);

        for (const laneDiv of [-4.0, 4.0]) {
          pushLocalBoxMatrix(
            dashMatrices,
            isVertical ? centerAxisCoord + laneDiv : pos,
            gy + 0.036,
            isVertical ? pos : centerAxisCoord + laneDiv,
            isVertical ? 0.22 : 4.2,
            isVertical ? 4.2 : 0.22,
            1,
            -Math.PI / 2
          );
        }

        pushLocalBoxMatrix(
          curbMatrices,
          isVertical ? centerAxisCoord - halfRoad - 0.25 : pos,
          gy + 0.12,
          isVertical ? pos : centerAxisCoord - halfRoad - 0.25,
          isVertical ? 0.55 : 12,
          0.24,
          isVertical ? 12 : 0.55
        );
        pushLocalBoxMatrix(
          curbMatrices,
          isVertical ? centerAxisCoord + halfRoad + 0.25 : pos,
          gy + 0.12,
          isVertical ? pos : centerAxisCoord + halfRoad + 0.25,
          isVertical ? 0.55 : 12,
          0.24,
          isVertical ? 12 : 0.55
        );

        // Urban interlocking paver sidewalks in city hubs cleanly outside road curbs (±12.4m)
        const isUrbanBlock =
          BUS_STOPS.some(
            (st) =>
              st.environment === 'city' &&
              Math.abs(checkX - st.x) < 160 &&
              Math.abs(checkZ - st.z) < 160
          );
        if (isUrbanBlock) {
          pushLocalBoxMatrix(
            sidewalkMatrices,
            isVertical ? centerAxisCoord - halfRoad - 2.35 : pos,
            gy + 0.08,
            isVertical ? pos : centerAxisCoord - halfRoad - 2.35,
            isVertical ? 3.7 : 12,
            0.16,
            isVertical ? 12 : 3.7
          );
          pushLocalBoxMatrix(
            sidewalkMatrices,
            isVertical ? centerAxisCoord + halfRoad + 2.35 : pos,
            gy + 0.08,
            isVertical ? pos : centerAxisCoord + halfRoad + 2.35,
            isVertical ? 3.7 : 12,
            0.16,
            isVertical ? 12 : 3.7
          );
        }

        // Deterministic asphalt pothole patches & roadside storm drainage grates (low instanced draw cost)
        const cellHash = Math.abs((Math.round(pos) * 31 + Math.round(centerAxisCoord) * 17) | 0);
        if (cellHash % 7 === 0) {
          const lateralJitter = ((cellHash % 5) - 2) * 2.2;
          pushLocalBoxMatrix(
            potholeMatrices,
            isVertical ? centerAxisCoord + lateralJitter : pos,
            gy + 0.037,
            isVertical ? pos : centerAxisCoord + lateralJitter,
            2.1,
            1.7,
            1,
            -Math.PI / 2,
            (cellHash % 4) * 0.8
          );
        }
        if (cellHash % 4 === 0) {
          pushLocalBoxMatrix(
            drainGrateMatrices,
            isVertical ? centerAxisCoord - halfRoad + 0.45 : pos,
            gy + 0.038,
            isVertical ? pos : centerAxisCoord - halfRoad + 0.45,
            isVertical ? 0.65 : 1.15,
            isVertical ? 1.15 : 0.65,
            1,
            -Math.PI / 2
          );
          pushLocalBoxMatrix(
            drainGrateMatrices,
            isVertical ? centerAxisCoord + halfRoad - 0.45 : pos,
            gy + 0.038,
            isVertical ? pos : centerAxisCoord + halfRoad - 0.45,
            isVertical ? 0.65 : 1.15,
            isVertical ? 1.15 : 0.65,
            1,
            -Math.PI / 2
          );
        }

        if (!isMedianGap(checkX, checkZ)) {
          const nearToll = HIGHWAY_FACILITIES.some(
            (f) => f.type === 'toll' && Math.abs(checkX - f.x) < 12 && Math.abs(checkZ - f.z) < 12
          );
          if (!nearToll) {
            pushLocalBoxMatrix(
              medianMatrices,
              checkX,
              gy + 0.13,
              checkZ,
              isVertical ? 1.1 : 11.6,
              0.26,
              isVertical ? 11.6 : 1.1
            );

            if (Math.abs(Math.round(pos)) % 24 < 12) {
              pushLocalBoxMatrix(bollardMatrices, checkX, gy + 0.52, checkZ, 1, 1, 1);
            } else {
              pushLocalBoxMatrix(shrubMatrices, checkX, gy + 0.48, checkZ, 1, 0.75, 1);
            }

            chunkColliders.push({
              minX: checkX - (isVertical ? 0.42 : 5.8),
              maxX: checkX + (isVertical ? 0.42 : 5.8),
              minZ: checkZ - (isVertical ? 5.8 : 0.42),
              maxZ: checkZ + (isVertical ? 5.8 : 0.42),
              kind: 'barrier',
            });
          }
        }
      }

      // Street lighting & EB poles along vertical highways (vegetation handled by vegetationSystem)
      if (isVertical) {

        // Chunk-instanced street lamps (every 72m along main corridors)
        const firstLamp = Math.ceil(startAlong / 72) * 72;
        for (let z = firstLamp; z < endAlong; z += 72) {
          if (ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(z - hz) < 20)) continue;
          const lx = centerAxisCoord + 11.0;
          if (getWaterSurfaceAt(lx, z).isWater) continue;
          const gy = getTerrainHeight(lx, z);
          pushLocalBoxMatrix(lampPoleMatrices, lx, gy + 3.2, z, 1, 1, 1);
          pushLocalBoxMatrix(lampArmMatrices, lx - 1.1, gy + 6.3, z, 1, 1, 1);
          pushLocalBoxMatrix(lampHeadMatrices, lx - 2.0, gy + 6.22, z, 1, 1, 1);
          pushLocalBoxMatrix(lampPoolMatrices, lx - 2.8, gy + 0.04, z, 1, 1, 1, -Math.PI / 2);
        }

        // EB concrete utility poles along outer right-of-way every 96m
        const firstEb = Math.ceil(startAlong / 96) * 96;
        for (let z = firstEb; z < endAlong; z += 96) {
          if (ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(z - hz) < 22)) continue;
          const ex = centerAxisCoord - 13.8;
          if (isInWaterOrStructureZone(ex, z, 2.0)) continue;
          const gy = getTerrainHeight(ex, z);
          pushLocalBoxMatrix(ebPoleMatrices, ex, gy + 3.8, z, 1, 1, 1);
          pushLocalBoxMatrix(ebCrossMatrices, ex, gy + 7.1, z, 1, 1, 1);
        }
      }
    };

    // D. Inner Kongu Trunk Grid Highways overlapping this chunk (bounded to inner Coimbatore hub)
    if (maxZ >= ROAD_NETWORK.gridMinZ && minZ <= ROAD_NETWORK.gridMaxZ) {
      for (const vx of ROAD_NETWORK.verticalX) {
        if (vx >= minX - 15 && vx <= maxX + 15) {
          populateRoadFurniture(vx, true);
        }
      }
    }
    if (maxX >= ROAD_NETWORK.gridMinX && minX <= ROAD_NETWORK.gridMaxX) {
      for (const hz of ROAD_NETWORK.horizontalZ) {
        if (hz >= minZ - 15 && hz <= maxZ + 15) {
          populateRoadFurniture(hz, false);
        }
      }
    }

    // D2. Statewide Intercity Highway Corridors (NH-544, NH-44, NH-45, NH-181, NH-83, NH-381, SH-21)
    for (let cbIdx = 0; cbIdx < corridorBBoxes.length; cbIdx++) {
      const cb = corridorBBoxes[cbIdx];
      const corr = cb.corridor;
      const halfW = corr.width * 0.5;
      const hitPad = halfW + 45;
      if (
        cb.maxX < minX - hitPad ||
        cb.minX > maxX + hitPad ||
        cb.maxZ < minZ - hitPad ||
        cb.minZ > maxZ + hitPad
      ) {
        continue;
      }

      const samples = cb.samples;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      let vCursor = 0;

      for (let i = 0; i < samples.length - 1; i++) {
        const s0 = samples[i];
        const s1 = samples[i + 1];
        const segMinX = Math.min(s0.x, s1.x) - hitPad;
        const segMaxX = Math.max(s0.x, s1.x) + hitPad;
        const segMinZ = Math.min(s0.z, s1.z) - hitPad;
        const segMaxZ = Math.max(s0.z, s1.z) + hitPad;
        if (segMaxX < minX || segMinX > maxX || segMaxZ < minZ || segMinZ > maxZ) {
          continue;
        }

        const segLen = Math.hypot(s1.x - s0.x, s1.z - s0.z);
        if (segLen < 0.5) continue;
        const subSteps = Math.max(1, Math.ceil(segLen / 36));
        let prevBase = -1;

        for (let st = 0; st <= subSteps; st++) {
          const t = st / subSteps;
          const mx = s0.x + (s1.x - s0.x) * t;
          const mz = s0.z + (s1.z - s0.z) * t;
          const flyY = s0.flyoverY + (s1.flyoverY - s0.flyoverY) * t;
          const tx = (s1.x - s0.x) / segLen;
          const tz = (s1.z - s0.z) / segLen;
          // LHT kerb vector (right-hand side facing direction of travel is (tz, -tx))
          const rxDir = tz;
          const rzDir = -tx;
          const lx = mx - rxDir * halfW;
          const lz = mz - rzDir * halfW;
          const rx = mx + rxDir * halfW;
          const rz = mz + rzDir * halfW;

          const baseCenterY = getTerrainHeight(mx, mz);
          const ly = flyY > 0.2 ? baseCenterY + 0.032 : getTerrainHeight(lx, lz) + 0.032;
          const ry = flyY > 0.2 ? baseCenterY + 0.032 : getTerrainHeight(rx, rz) + 0.032;
          const my = baseCenterY + 0.036;
          const distNow = s0.distFromStart + segLen * t;
          const yaw = Math.atan2(tx, tz);

          positions.push(lx - centerX, ly, lz - centerZ, rx - centerX, ry, rz - centerZ);
          uvs.push(0, distNow / 14, 1, distNow / 14);
          const curBase = vCursor;
          vCursor += 2;

          if (prevBase >= 0) {
            indices.push(prevBase, curBase, prevBase + 1, prevBase + 1, curBase, curBase + 1);
          }
          prevBase = curBase;

          // Furniture placement only inside this chunk's bounds and once per sub-step
          if (st < subSteps && mx >= minX && mx < maxX && mz >= minZ && mz < maxZ) {
            const nearHub =
              (mx >= ROAD_NETWORK.gridMinX &&
                mx <= ROAD_NETWORK.gridMaxX &&
                mz >= ROAD_NETWORK.gridMinZ &&
                mz <= ROAD_NETWORK.gridMaxZ &&
                (ROAD_NETWORK.verticalX.some((vx) => Math.abs(mx - vx) < 22) &&
                  ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(mz - hz) < 22)));
            if (!nearHub) {
              // Road-category lane markings: double solid yellow for Ghat no-overtaking, dashed lanes elsewhere, plus shoulder edge lines on expressways/bypasses
              const isNoOvertakeGhat = corr.roadCategory === 'ghat_mountain' || corr.noOvertaking || corr.zone === 'hill';
              if (isNoOvertakeGhat) {
                const segStepLen = Math.min(24, (segLen / subSteps) * 0.96);
                for (const yOff of [-0.24, 0.24]) {
                  pushLocalBoxMatrix(
                    yellowLineMatrices,
                    mx + rxDir * yOff,
                    my + 0.012,
                    mz + rzDir * yOff,
                    0.18,
                    segStepLen,
                    1,
                    -Math.PI / 2,
                    -yaw
                  );
                }
              } else {
                const dashOffsets =
                  corr.lanes === 6
                    ? [-8.2, -4.1, 4.1, 8.2]
                    : corr.lanes === 4
                      ? [-4.8, 4.8]
                      : [0];
                for (let dIdx = 0; dIdx < dashOffsets.length; dIdx++) {
                  const lo = dashOffsets[dIdx];
                  pushLocalBoxMatrix(
                    dashMatrices,
                    mx + rxDir * lo,
                    my + 0.01,
                    mz + rzDir * lo,
                    0.22,
                    Math.min(12, segLen / subSteps * 0.48),
                    1,
                    -Math.PI / 2,
                    -yaw
                  );
                }
                if (corr.roadCategory === 'nh_expressway' || corr.roadCategory === 'bypass') {
                  const edgeStepLen = Math.min(24, (segLen / subSteps) * 0.96);
                  for (const eSide of [-1, 1]) {
                    const eo = eSide * (halfW - 0.55);
                    pushLocalBoxMatrix(
                      yellowLineMatrices,
                      mx + rxDir * eo,
                      my + 0.011,
                      mz + rzDir * eo,
                      0.18,
                      edgeStepLen,
                      1,
                      -Math.PI / 2,
                      -yaw
                    );
                  }
                }
              }

              // Divided NH median barriers & shrubs (skip near roundabouts or toll plazas)
              const nearRoundabout = corr.points.some(
                (pt) => pt.isRoundabout && Math.hypot(mx - pt.x, mz - pt.z) < (pt.roundaboutRadius ?? 32) + 18
              );
              const nearToll = HIGHWAY_FACILITIES.some(
                (f) => f.type === 'toll' && Math.hypot(mx - f.x, mz - f.z) < 26
              );

              if (corr.divided && flyY < 0.8 && !nearRoundabout && !nearToll) {
                pushLocalBoxMatrix(
                  medianMatrices,
                  mx,
                  my + 0.14,
                  mz,
                  1.05,
                  0.28,
                  Math.min(28, segLen / subSteps),
                  0,
                  yaw
                );
                if (st % 2 === 0) {
                  pushLocalBoxMatrix(shrubMatrices, mx, my + 0.45, mz, 0.95, 0.72, 0.95);
                } else {
                  pushLocalBoxMatrix(bollardMatrices, mx, my + 0.48, mz, 1, 1, 1);
                }
                // Compact barrier collider aligned with corridor centerline
                chunkColliders.push({
                  minX: mx - 0.55,
                  maxX: mx + 0.55,
                  minZ: mz - 0.55,
                  maxZ: mz + 0.55,
                  kind: 'barrier',
                });
              }

              // Guardrails & flyover viaduct piers
              if (corr.zone === 'hill' || flyY > 0.8) {
                for (const side of [-1, 1]) {
                  const gx = mx + rxDir * side * (halfW - 0.3);
                  const gz = mz + rzDir * side * (halfW - 0.3);
                  const gy = flyY > 0.2 ? baseCenterY : getTerrainHeight(gx, gz);
                  pushLocalBoxMatrix(ghatPostMatrices, gx, gy + 0.36, gz, 0.18, 0.72, 0.18);
                  pushLocalBoxMatrix(ghatRailMatrices, gx, gy + 0.58, gz, 0.14, 0.24, Math.min(18, segLen / subSteps), 0, yaw);
                }
              }
              if (flyY > 1.4 && st % 2 === 0) {
                const pierH = flyY + 2.5;
                const pG = new THREE.CylinderGeometry(0.85, 1.05, pierH, 8);
                ownedGeometries.push(pG);
                const pier = new THREE.Mesh(pG, bridgeConcreteMat);
                pier.position.set(mx - centerX, baseCenterY - pierH * 0.5, mz - centerZ);
                group.add(pier);
              }

              // Highway Streetlights every ~72m on 4/6-lane NH corridors
              if (corr.lanes >= 4 && st % 2 === 0) {
                const lxPos = mx + rxDir * (halfW + 1.4);
                const lzPos = mz + rzDir * (halfW + 1.4);
                const lgy = flyY > 0.2 ? baseCenterY : getTerrainHeight(lxPos, lzPos);
                pushLocalBoxMatrix(lampPoleMatrices, lxPos, lgy + 3.2, lzPos, 1, 1, 1);
                pushLocalBoxMatrix(lampArmMatrices, lxPos - rxDir * 1.1, lgy + 6.3, lzPos - rzDir * 1.1, 1, 1, 1, 0, yaw - Math.PI / 2);
                pushLocalBoxMatrix(lampHeadMatrices, lxPos - rxDir * 2.0, lgy + 6.22, lzPos - rzDir * 2.0, 1, 1, 1, 0, yaw);
                pushLocalBoxMatrix(lampPoolMatrices, lxPos - rxDir * 2.6, lgy + 0.05, lzPos - rzDir * 2.6, 1, 1, 1, -Math.PI / 2);
              }

              // Roadside industrial/windmill corridor landmarks (roadside vegetation handled by vegetationSystem)
              if (st % 2 === 1 && flyY < 0.8) {

                // Textile mill / depot sheds along NH-544 & NH-381 textile belt
                if (corr.biome === 'textile_kongu' && i % 6 === 0 && st === 1) {
                  const sx = mx + rxDir * (halfW + 22);
                  const sz = mz + rzDir * (halfW + 22);
                  const sgy = getTerrainHeight(sx, sz);
                  const shed = new THREE.Group();
                  shed.position.set(sx - centerX, sgy, sz - centerZ);
                  shed.rotation.y = yaw;
                  const wall = new THREE.Mesh(textileShedGeom, textileWallMat);
                  wall.position.y = 3.75;
                  const roof = new THREE.Mesh(textileRoofGeom, textileRoofMat);
                  roof.position.y = 7.5;
                  shed.add(wall, roof);
                  group.add(shed);
                  chunkColliders.push({
                    minX: sx - 13,
                    maxX: sx + 13,
                    minZ: sz - 10,
                    maxZ: sz + 10,
                    kind: 'building',
                  });
                }

                // Coastal wind turbines in southern wind corridor
                if (corr.biome === 'coastal_windmills' && i % 2 === 0 && st === 1) {
                  const wxT = mx + rxDir * (halfW + 34);
                  const wzT = mz + rzDir * (halfW + 34);
                  const wgy = getTerrainHeight(wxT, wzT);
                  const turb = new THREE.Group();
                  turb.position.set(wxT - centerX, wgy, wzT - centerZ);
                  const tw = new THREE.Mesh(windmillTowerGeom, windmillWhiteMat);
                  tw.position.y = 18;
                  const hb = new THREE.Mesh(windmillHubGeom, windmillWhiteMat);
                  hb.position.set(0, 36.2, 0.8);
                  const rotor = new THREE.Group();
                  rotor.position.set(0, 36.2, 2.5);
                  for (let bIdx = 0; bIdx < 3; bIdx++) {
                    const bladePivot = new THREE.Group();
                    bladePivot.rotation.z = (bIdx * Math.PI * 2) / 3;
                    const blade = new THREE.Mesh(windmillBladeGeom, windmillWhiteMat);
                    blade.position.y = 7.75;
                    bladePivot.add(blade);
                    rotor.add(bladePivot);
                  }
                  turb.add(tw, hb, rotor);
                  group.add(turb);
                  rotatingWindTurbines.push(rotor);
                }

                // Rural Village Houses, Highway Hamlets, Hill Cottages & Roadside Shrines/Tea Stalls along Corridors
                if (st === 1 && flyY < 0.8 && !nearHub) {
                  const corridorMod = buildingDetailLevel === 'low' ? 7 : 4;
                  const isNearTown = BUS_STOPS.some(
                    (stop) => Math.abs(mx - stop.x) < 420 && Math.abs(mz - stop.z) < 420
                  );
                  const spawnHere = isNearTown ? i % 2 === 0 : i % corridorMod === 0;
                  if (spawnHere) {
                    const side = i % 2 === 0 ? 1 : -1;
                    const hHash = Math.abs((Math.round(mx) * 73856093) ^ (Math.round(mz) * 19349663) ^ (i * 83492791));
                    const setback = halfW + (isNearTown ? 19.5 : 18.0);
                    const vx = mx + rxDir * side * setback;
                    const vz = mz + rzDir * side * setback;
                    if (isLotClearOfRoadsAndTerminals(vx, vz, 6.8, 6.8)) {
                      const vgy = getTerrainHeight(vx, vz);
                      const slopeDelta = Math.max(
                        Math.abs(getTerrainHeight(vx + 4, vz) - vgy),
                        Math.abs(getTerrainHeight(vx, vz + 4) - vgy)
                      );
                      if (slopeDelta < 3.6) {
                        const facingRot = yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
                        const accentPalette = [0x0284c7, 0x059669, 0xd97706, 0x9f1239, 0x1e40af];
                        const accent = accentPalette[hHash % accentPalette.length];

                        let propGroup: THREE.Group;
                        let colR = 5.5;
                        if (corr.zone === 'hill' || vgy > 22) {
                          if (hHash % 7 === 0) {
                            propGroup = createRoadsideShrine(hHash % 2 === 0 ? 'murugan' : 'pillaiyar');
                            colR = 2.0;
                          } else {
                            propGroup = createTamilHouse('hill_cottage', accent);
                            colR = 5.2;
                          }
                        } else if (corr.roadCategory === 'village' || corr.zone === 'village' || corr.zone === 'coastal') {
                          if (hHash % 8 === 0) {
                            propGroup = createRoadsideShrine(hHash % 2 === 0 ? 'amman' : 'pillaiyar');
                            colR = 2.0;
                          } else if (hHash % 5 === 1) {
                            propGroup = createCommercialShopfront('tea_kadai', 'நெடுஞ்சாலை டீ', 'HIGHWAY TEA KADAI', accent);
                            colR = 4.6;
                          } else {
                            propGroup = createTamilHouse(hHash % 3 === 0 ? 'mixed_shop_flat' : 'tiled_village', accent);
                            colR = 5.2;
                          }
                        } else {
                          const urbanMod = hHash % 6;
                          if (urbanMod === 0 && isNearTown) {
                            propGroup = createTamilHouse('apartment', accent);
                            colR = 6.8;
                          } else if (urbanMod === 1) {
                            propGroup = createTamilHouse('mixed_shop_flat', accent);
                            colR = 5.4;
                          } else if (urbanMod === 2) {
                            propGroup = createTamilHouse('modern_independent', accent);
                            colR = 5.2;
                          } else if (urbanMod === 3) {
                            propGroup = createCommercialShopfront(
                              hHash % 2 === 0 ? 'auto_spares' : 'showroom',
                              'நெடுஞ்சாலை வணிகம்',
                              hHash % 2 === 0 ? 'HIGHWAY TYRES & SPARES' : 'TAMIL NADU BAZAAR',
                              accent
                            );
                            colR = 5.4;
                          } else if (urbanMod === 4) {
                            propGroup = createTamilHouse('tiled_village', accent);
                            colR = 5.0;
                          } else {
                            propGroup = createCommercialShopfront('tea_kadai', 'ஆனந்தம் டீ ஸ்டால்', 'CHAI & SNACKS 24H', accent);
                            colR = 4.4;
                          }
                        }

                        propGroup.position.set(vx - centerX, vgy, vz - centerZ);
                        propGroup.rotation.y = facingRot;
                        group.add(propGroup);
                        chunkColliders.push({
                          minX: vx - colR,
                          maxX: vx + colR,
                          minZ: vz - colR,
                          maxZ: vz + colR,
                          kind: 'building',
                        });

                        if (buildingDetailLevel !== 'low' && hHash % 4 === 0) {
                          const pvx = mx + rxDir * side * (halfW + 9.2);
                          const pvz = mz + rzDir * side * (halfW + 9.2);
                          if (isLotClearOfRoadsAndTerminals(pvx, pvz, 1.5, 2.2)) {
                            const pv = createParkedVehicleProp(
                              hHash % 2 === 0 ? 'scooter' : 'car',
                              accent
                            );
                            pv.position.set(pvx - centerX, getTerrainHeight(pvx, pvz), pvz - centerZ);
                            pv.rotation.y = yaw;
                            group.add(pv);
                          }
                        }
                      }
                    }

                    if (corr.roadCategory === 'village' && i % 5 === 0) {
                      const stallX = mx - rxDir * side * (halfW + 8.5);
                      const stallZ = mz - rzDir * side * (halfW + 8.5);
                      if (isLotClearOfRoadsAndTerminals(stallX, stallZ, 2.5, 2.5)) {
                        const stall = createTeaStall();
                        stall.position.set(stallX - centerX, getTerrainHeight(stallX, stallZ), stallZ - centerZ);
                        stall.rotation.y = yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
                        group.add(stall);
                      }
                    }
                  }
                }
              }

              // KM Milestone stone every ~5 km (once per 5km bucket) + periodic NH Shield + Speed limit
              const kmMark = Math.floor(distNow / 5000);
              const prevKmMark = Math.floor(Math.max(0, distNow - segLen / subSteps) / 5000);
              if (kmMark > 0 && kmMark > prevKmMark) {
                const kx = mx + rxDir * (halfW + 1.9);
                const kz = mz + rzDir * (halfW + 1.9);
                const kgy = getTerrainHeight(kx, kz);
                const stoneGroup = new THREE.Group();
                stoneGroup.position.set(kx - centerX, kgy, kz - centerZ);
                stoneGroup.rotation.y = yaw;
                const base = new THREE.Mesh(kmPostGeom, kmStoneMatWhite);
                base.position.y = 0.68;
                const cap = new THREE.Mesh(kmHeadGeom, kmStoneMatYellow);
                cap.rotation.x = Math.PI / 2;
                cap.position.y = 1.35;
                stoneGroup.add(base, cap);
                group.add(stoneGroup);

                if (kmMark % 2 === 0) {
                  const shieldPost = new THREE.Mesh(signPostGeom, poleMat);
                  shieldPost.position.set(kx - centerX, kgy + 1.4, kz - centerZ + 4);
                  const shieldBoard = new THREE.Mesh(nhShieldBoardGeom, getNhShieldMaterial(corr.highwayCode));
                  shieldBoard.position.set(kx - centerX, kgy + 3.1, kz - centerZ + 4);
                  shieldBoard.rotation.y = yaw;
                  group.add(shieldPost, shieldBoard);
                } else {
                  const sMat = corr.speedLimitKmh >= 95 ? speed100Mat : corr.speedLimitKmh >= 75 ? speed80Mat : corr.speedLimitKmh <= 50 ? speed45Mat : speed60Mat;
                  const sPost = new THREE.Mesh(speedSignPostGeom, poleMat);
                  sPost.position.set(kx - centerX, kgy + 1.6, kz - centerZ + 4);
                  const sBoard = new THREE.Mesh(speedSignBoardGeom, sMat);
                  sBoard.rotation.x = Math.PI / 2;
                  sBoard.rotation.z = yaw;
                  sBoard.position.set(kx - centerX, kgy + 3.1, kz - centerZ + 4);
                  group.add(sPost, sBoard);
                }
              }
            }
          }
        }
      }

      if (indices.length > 0) {
        const ribbonGeom = new THREE.BufferGeometry();
        ribbonGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        ribbonGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        ribbonGeom.setIndex(indices);
        ribbonGeom.computeVertexNormals();
        ownedGeometries.push(ribbonGeom);

        const corrMesh = new THREE.Mesh(ribbonGeom, ghatRoadMat);
        corrMesh.receiveShadow = true;
        group.add(corrMesh);
      }

      // Render highway roundabouts & town welcome gantries defined on this corridor
      for (let pIdx = 0; pIdx < corr.points.length; pIdx++) {
        const pt = corr.points[pIdx];
        if (pt.x < minX - 45 || pt.x > maxX + 45 || pt.z < minZ - 45 || pt.z > maxZ + 45) continue;
        const gy = getTerrainHeight(pt.x, pt.z);
        const lx = pt.x - centerX;
        const lz = pt.z - centerZ;

        if (pt.isRoundabout) {
          const rOut = pt.roundaboutRadius ?? 32;
          const rIn = rOut * 0.42;
          const apronGeom = new THREE.RingGeometry(rIn, rOut, 28);
          const islandGeom = new THREE.CylinderGeometry(rIn, rIn + 0.5, 0.5, 24);
          ownedGeometries.push(apronGeom, islandGeom);
          const apron = new THREE.Mesh(apronGeom, ghatRoadMat);
          apron.rotation.x = -Math.PI / 2;
          apron.position.set(lx, gy + 0.04, lz);
          apron.receiveShadow = true;
          const island = new THREE.Mesh(islandGeom, medianBushMat);
          island.position.set(lx, gy + 0.25, lz);
          group.add(apron, island);
          chunkColliders.push({
            minX: pt.x - rIn * 0.72,
            maxX: pt.x + rIn * 0.72,
            minZ: pt.z - rIn * 0.72,
            maxZ: pt.z + rIn * 0.72,
            kind: 'barrier',
          });
        }

        if (pt.townName && pt.x >= minX && pt.x < maxX && pt.z >= minZ && pt.z < maxZ) {
          const nextPt = corr.points[Math.min(corr.points.length - 1, pIdx + 1)];
          const prevPt = corr.points[Math.max(0, pIdx - 1)];
          const yaw = Math.atan2(nextPt.x - prevPt.x, nextPt.z - prevPt.z);

          const boardCanvas = document.createElement('canvas');
          boardCanvas.width = 768;
          boardCanvas.height = 192;
          const bctx = boardCanvas.getContext('2d')!;
          bctx.fillStyle = '#065f46';
          bctx.fillRect(0, 0, 768, 192);
          bctx.strokeStyle = '#ffffff';
          bctx.lineWidth = 8;
          bctx.strokeRect(8, 8, 752, 176);
          bctx.fillStyle = '#facc15';
          bctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
          bctx.textAlign = 'center';
          bctx.fillText(`${corr.highwayCode}  •  ${pt.townName.toUpperCase()}`, 384, 78);
          bctx.fillStyle = '#ffffff';
          bctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
          bctx.fillText(pt.junctionName || corr.name, 384, 134);
          const signTex = new THREE.CanvasTexture(boardCanvas);
          signTex.colorSpace = THREE.SRGBColorSpace;
          const signMat = new THREE.MeshStandardMaterial({
            map: signTex,
            emissive: 0xffffff,
            emissiveMap: signTex,
            emissiveIntensity: 0.25,
          });
          const pG = new THREE.CylinderGeometry(0.14, 0.16, 6.2, 8);
          const bG = new THREE.BoxGeometry(10.5, 2.3, 0.2);
          ownedTextures.push(signTex);
          ownedMaterials.push(signMat);
          ownedGeometries.push(pG, bG);

          const arch = new THREE.Group();
          arch.position.set(lx, gy, lz);
          arch.rotation.y = yaw;
          const lp = new THREE.Mesh(pG, poleMat);
          lp.position.set(-halfW - 0.8, 3.1, 0);
          const rp = new THREE.Mesh(pG, poleMat);
          rp.position.set(halfW + 0.8, 3.1, 0);
          const bd = new THREE.Mesh(bG, signMat);
          bd.position.set(0, 6.1, 0);
          arch.add(lp, rp, bd);
          group.add(arch);
        }

        // Grade-separated Underpass / Cross-Overbridge Deck & Abutments
        if (pt.underpassHeightM && pt.underpassHeightM > 3.5 && pt.x >= minX && pt.x < maxX && pt.z >= minZ && pt.z < maxZ) {
          const nextPt = corr.points[Math.min(corr.points.length - 1, pIdx + 1)];
          const prevPt = corr.points[Math.max(0, pIdx - 1)];
          const yaw = Math.atan2(nextPt.x - prevPt.x, nextPt.z - prevPt.z);
          const clearH = pt.underpassHeightM;
          const spanW = corr.width + 7.5;

          const bridgeGroup = new THREE.Group();
          bridgeGroup.position.set(lx, gy, lz);
          bridgeGroup.rotation.y = yaw;

          const deckG = new THREE.BoxGeometry(spanW, 1.35, 11.5);
          const parapetG = new THREE.BoxGeometry(spanW, 0.9, 0.45);
          const abutG = new THREE.BoxGeometry(2.2, clearH + 1.2, 11.8);
          ownedGeometries.push(deckG, parapetG, abutG);

          const deck = new THREE.Mesh(deckG, bridgeConcreteMat);
          deck.position.set(0, clearH + 0.68, 0);
          deck.castShadow = true;
          deck.receiveShadow = true;

          const pFront = new THREE.Mesh(parapetG, guardrailMat);
          pFront.position.set(0, clearH + 1.75, 5.5);
          const pBack = new THREE.Mesh(parapetG, guardrailMat);
          pBack.position.set(0, clearH + 1.75, -5.5);

          const leftAbut = new THREE.Mesh(abutG, bridgeConcreteMat);
          leftAbut.position.set(-halfW - 2.2, clearH * 0.5, 0);
          const rightAbut = new THREE.Mesh(abutG, bridgeConcreteMat);
          rightAbut.position.set(halfW + 2.2, clearH * 0.5, 0);

          bridgeGroup.add(deck, pFront, pBack, leftAbut, rightAbut);
          group.add(bridgeGroup);
        }
      }
    }

    // E. Curved Mountain Hairpin Roads overlapping this chunk
    const ghatCatEyeTransforms: Array<{ x: number; y: number; z: number; yaw: number }> = [];
    CURVED_ROADS.forEach((cr) => {
      const samples = curvedRoadSamples.get(cr.id);
      if (!samples || samples.length < 2) return;

      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const idxMap = new Map<number, number>();
      let vCursor = 0;

      for (let i = 0; i < samples.length - 1; i++) {
        const s0 = samples[i];
        const s1 = samples[i + 1];
        const segMinX = Math.min(s0.lx, s0.rx, s1.lx, s1.rx);
        const segMaxX = Math.max(s0.lx, s0.rx, s1.lx, s1.rx);
        const segMinZ = Math.min(s0.lz, s0.rz, s1.lz, s1.rz);
        const segMaxZ = Math.max(s0.lz, s0.rz, s1.lz, s1.rz);

        if (segMaxX < minX - 8 || segMinX > maxX + 8 || segMaxZ < minZ - 8 || segMinZ > maxZ + 8) {
          continue;
        }

        const addVertexPair = (idx: number): number => {
          const existing = idxMap.get(idx);
          if (existing !== undefined) return existing;
          const sp = samples[idx];
          positions.push(sp.lx - centerX, sp.ly, sp.lz - centerZ, sp.rx - centerX, sp.ry, sp.rz - centerZ);
          uvs.push(0, sp.accumLen / 12, 1, sp.accumLen / 12);
          const base = vCursor;
          vCursor += 2;
          idxMap.set(idx, base);
          return base;
        };

        const b0 = addVertexPair(i);
        const b1 = addVertexPair(i + 1);
        indices.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);

        if (s0.midX >= minX && s0.midX < maxX && s0.midZ >= minZ && s0.midZ < maxZ) {
          if (i % 2 === 0) {
            const centerDash = new THREE.Mesh(ghatDashGeom, ghatEdgeLineMat);
            centerDash.rotation.x = -Math.PI / 2;
            centerDash.rotation.z = -s0.yaw;
            centerDash.position.set(s0.midX - centerX, s0.midY, s0.midZ - centerZ);
            group.add(centerDash);
            ghatCatEyeTransforms.push({
              x: s0.midX - centerX,
              y: s0.midY + 0.02,
              z: s0.midZ - centerZ,
              yaw: s0.yaw,
            });
          }
          if (i % 4 === 0) {
            for (const [ex, ey, ez] of [
              [s0.lx, s0.ly, s0.lz],
              [s0.rx, s0.ry, s0.rz],
            ]) {
              const post = new THREE.Mesh(ghatPostGeom, guardrailPostMat);
              post.position.set(ex - centerX, ey + 0.36, ez - centerZ);
              const rail = new THREE.Mesh(ghatRailGeom, guardrailMat);
              rail.position.set(ex - centerX, ey + 0.58, ez - centerZ);
              rail.rotation.y = s0.yaw;
              group.add(post, rail);
            }
          }
          if (i % 10 === 0) {
            const outerSide = (Math.floor(i / 10) % 2 === 0) ? [s0.lx, s0.ly, s0.lz] : [s0.rx, s0.ry, s0.rz];
            const chevPost = new THREE.Mesh(ghatChevronPostGeom, ebPoleMat);
            chevPost.position.set(outerSide[0] - centerX, outerSide[1] + 1.1, outerSide[2] - centerZ);
            const chevBoard = new THREE.Mesh(ghatChevronBoardGeom, ghatChevronMat);
            chevBoard.position.set(outerSide[0] - centerX, outerSide[1] + 2.05, outerSide[2] - centerZ);
            chevBoard.rotation.y = s0.yaw;
            group.add(chevPost, chevBoard);
          }
        }
      }

      if (indices.length > 0) {
        const ribbonGeom = new THREE.BufferGeometry();
        ribbonGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        ribbonGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        ribbonGeom.setIndex(indices);
        ribbonGeom.computeVertexNormals();
        ownedGeometries.push(ribbonGeom);

        const ghatMesh = new THREE.Mesh(ribbonGeom, ghatRoadMat);
        ghatMesh.receiveShadow = true;
        group.add(ghatMesh);
      }
    });

    if (ghatCatEyeTransforms.length > 0) {
      const studInst = new THREE.InstancedMesh(ghatCatEyeGeom, ghatCatEyeMat, ghatCatEyeTransforms.length);
      for (let i = 0; i < ghatCatEyeTransforms.length; i++) {
        const st = ghatCatEyeTransforms[i];
        dummy.position.set(st.x, st.y, st.z);
        dummy.rotation.set(0, st.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        studInst.setMatrixAt(i, dummy.matrix);
      }
      studInst.instanceMatrix.needsUpdate = true;
      group.add(studInst);
    }

    // F. U-Turn Bay Markers overlapping this chunk
    for (const vx of ROAD_NETWORK.verticalX) {
      if (vx < minX || vx >= maxX) continue;
      for (const uz of ROAD_NETWORK.uturnBaysVerticalZ) {
        if (uz < minZ || uz >= maxZ) continue;
        const skip = HIGHWAY_FACILITIES.some((f) => Math.hypot(vx - f.x, uz - f.z) < 18);
        if (skip) continue;
        const gy = getTerrainHeight(vx, uz);
        placePavementArrow(vx + 2.6, uz - 8, Math.PI, uturnArrowMat);
        placePavementArrow(vx - 2.6, uz + 8, 0, uturnArrowMat);
        const post = new THREE.Mesh(signPostGeom, poleMat);
        post.position.set(vx - centerX, gy + 1.4, uz - 7 - centerZ);
        const sign = new THREE.Mesh(uturnSignBoxGeomV, uturnSignMat);
        sign.position.set(vx - centerX, gy + 2.6, uz - 7 - centerZ);
        group.add(post, sign);
      }
    }
    for (const hz of ROAD_NETWORK.horizontalZ) {
      if (hz < minZ || hz >= maxZ) continue;
      for (const ux of ROAD_NETWORK.uturnBaysHorizontalX) {
        if (ux < minX || ux >= maxX) continue;
        const skip = HIGHWAY_FACILITIES.some((f) => Math.hypot(ux - f.x, hz - f.z) < 18);
        if (skip) continue;
        const gy = getTerrainHeight(ux, hz);
        placePavementArrow(ux - 8, hz - 2.6, -Math.PI / 2, uturnArrowMat);
        placePavementArrow(ux + 8, hz + 2.6, Math.PI / 2, uturnArrowMat);
        const post = new THREE.Mesh(signPostGeom, poleMat);
        post.position.set(ux - 7 - centerX, gy + 1.4, hz - centerZ);
        const sign = new THREE.Mesh(uturnSignBoxGeomH, uturnSignMat);
        sign.position.set(ux - 7 - centerX, gy + 2.6, hz - centerZ);
        group.add(post, sign);
      }
    }

    // G. Speed Limit Signs overlapping this chunk
    for (const s of speedSigns) {
      if (s.x >= minX && s.x < maxX && s.z >= minZ && s.z < maxZ) {
        const gy = getTerrainHeight(s.x, s.z);
        const post = new THREE.Mesh(speedSignPostGeom, poleMat);
        post.position.set(s.x - centerX, gy + 1.6, s.z - centerZ);
        const board = new THREE.Mesh(speedSignBoardGeom, s.mat);
        board.rotation.x = Math.PI / 2;
        board.rotation.z = s.rot;
        board.position.set(s.x - centerX, gy + 3.1, s.z - centerZ);
        group.add(post, board);
      }
    }

    // H. Intersections & 4-Way Signals overlapping this chunk
    for (const ix of ROAD_NETWORK.verticalX) {
      if (ix < minX || ix >= maxX) continue;
      for (const iz of ROAD_NETWORK.horizontalZ) {
        if (iz < minZ || iz >= maxZ) continue;
        const gy = getTerrainHeight(ix, iz);

        for (let s = -8; s <= 8; s += 1.6) {
          pushLocalBoxMatrix(zebraMatrices, ix + s, gy + 0.038, iz - 11.4, 0.75, 2.6, 1, -Math.PI / 2);
          pushLocalBoxMatrix(zebraMatrices, ix + s, gy + 0.038, iz + 11.4, 0.75, 2.6, 1, -Math.PI / 2);
          pushLocalBoxMatrix(zebraMatrices, ix - 11.4, gy + 0.038, iz + s, 2.6, 0.75, 1, -Math.PI / 2);
          pushLocalBoxMatrix(zebraMatrices, ix + 11.4, gy + 0.038, iz + s, 2.6, 0.75, 1, -Math.PI / 2);
        }

        pushLocalBoxMatrix(zebraMatrices, ix + 5.0, gy + 0.039, iz - 13.4, 9.2, 0.45, 1, -Math.PI / 2);
        pushLocalBoxMatrix(zebraMatrices, ix - 5.0, gy + 0.039, iz + 13.4, 9.2, 0.45, 1, -Math.PI / 2);
        pushLocalBoxMatrix(zebraMatrices, ix - 13.4, gy + 0.039, iz - 5.0, 0.45, 9.2, 1, -Math.PI / 2);
        pushLocalBoxMatrix(zebraMatrices, ix + 13.4, gy + 0.039, iz + 5.0, 0.45, 9.2, 1, -Math.PI / 2);

        placePavementArrow(ix + 5.4, iz - 18, Math.PI, leftArrowMat);
        placePavementArrow(ix + 2.6, iz - 18, Math.PI, straightArrowMat);
        placePavementArrow(ix - 5.4, iz + 18, 0, leftArrowMat);
        placePavementArrow(ix - 2.6, iz + 18, 0, rightArrowMat);
        placePavementArrow(ix - 18, iz - 5.4, -Math.PI / 2, leftArrowMat);
        placePavementArrow(ix - 18, iz - 2.6, -Math.PI / 2, straightArrowMat);
        placePavementArrow(ix + 18, iz + 5.4, Math.PI / 2, leftArrowMat);
        placePavementArrow(ix + 18, iz + 2.6, Math.PI / 2, rightArrowMat);

        const nsRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.05 });
        const nsAmber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.05 });
        const nsGreen = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 2.4 });
        const ewRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.4 });
        const ewAmber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.05 });
        const ewGreen = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.05 });
        ownedMaterials.push(nsRed, nsAmber, nsGreen, ewRed, ewAmber, ewGreen);

        const createSignalPole = (
          px: number,
          pz: number,
          rotY: number,
          rMat: THREE.MeshStandardMaterial,
          aMat: THREE.MeshStandardMaterial,
          gMat: THREE.MeshStandardMaterial
        ) => {
          const g = new THREE.Group();
          g.position.set(px - centerX, getTerrainHeight(px, pz), pz - centerZ);
          g.rotation.y = rotY;
          const post = new THREE.Mesh(signalPostGeom, poleMat);
          post.position.y = 2.6;
          const arm = new THREE.Mesh(signalArmGeom, poleMat);
          arm.rotation.z = Math.PI / 2;
          arm.position.set(-1.7, 5.0, 0);
          const box = new THREE.Mesh(signalBoxGeom, housingMat);
          box.position.set(-3.2, 4.6, 0);

          const rL = new THREE.Mesh(lensGeom, rMat);
          rL.position.set(-3.2, 5.05, 0.22);
          const aL = new THREE.Mesh(lensGeom, aMat);
          aL.position.set(-3.2, 4.6, 0.22);
          const gL = new THREE.Mesh(lensGeom, gMat);
          gL.position.set(-3.2, 4.15, 0.22);

          const rL2 = new THREE.Mesh(lensGeom, rMat);
          rL2.position.set(-3.2, 5.05, -0.22);
          const aL2 = new THREE.Mesh(lensGeom, aMat);
          aL2.position.set(-3.2, 4.6, -0.22);
          const gL2 = new THREE.Mesh(lensGeom, gMat);
          gL2.position.set(-3.2, 4.15, -0.22);

          g.add(post, arm, box, rL, aL, gL, rL2, aL2, gL2);
          group.add(g);
        };

        createSignalPole(ix + 11.2, iz - 11.2, 0, nsRed, nsAmber, nsGreen);
        createSignalPole(ix - 11.2, iz + 11.2, Math.PI, nsRed, nsAmber, nsGreen);
        createSignalPole(ix - 11.2, iz - 11.2, Math.PI / 2, ewRed, ewAmber, ewGreen);
        createSignalPole(ix + 11.2, iz + 11.2, -Math.PI / 2, ewRed, ewAmber, ewGreen);

        chunkSignals.push({ ix, iz, nsRed, nsAmber, nsGreen, ewRed, ewAmber, ewGreen });
      }
    }

    // Commit chunk-batched InstancedMeshes (low draw calls per chunk!)
    addInstancedBatch(unitPlaneGeom, lineMat, dashMatrices);
    addInstancedBatch(unitPlaneGeom, ghatEdgeLineMat, yellowLineMatrices);
    addInstancedBatch(unitBoxGeom, sharedCurbMat, curbMatrices);
    addInstancedBatch(unitBoxGeom, sharedSidewalkMat, sidewalkMatrices, false, true);
    addInstancedBatch(unitBoxGeom, medianBodyMat, medianMatrices, false, true);
    addInstancedBatch(bollardGeom, bollardMat, bollardMatrices);
    addInstancedBatch(shrubGeom, medianBushMat, shrubMatrices);
    addInstancedBatch(unitPlaneGeom, lineMat, zebraMatrices);

    addInstancedBatch(lampPoleGeom, lampMat, lampPoleMatrices);
    addInstancedBatch(lampArmGeom, lampMat, lampArmMatrices);
    addInstancedBatch(lampHeadGeom, sharedLampBulbMat, lampHeadMatrices);
    addInstancedBatch(lampPoolGeom, poolMat, lampPoolMatrices);
    addInstancedBatch(ebPoleGeom, ebPoleMat, ebPoleMatrices);
    addInstancedBatch(ebCrossArmGeom, ebPoleMat, ebCrossMatrices);
    addInstancedBatch(unitPlaneGeom, potholeMat, potholeMatrices);
    addInstancedBatch(unitPlaneGeom, drainGrateMat, drainGrateMatrices);
    addInstancedBatch(ghatPostGeom, guardrailPostMat, ghatPostMatrices);
    addInstancedBatch(ghatRailGeom, guardrailMat, ghatRailMatrices);

    // I. Highway Directional Gantries overlapping this chunk
    for (const gt of gantries) {
      if (gt.x >= minX && gt.x < maxX && gt.z >= minZ && gt.z < maxZ) {
        const gantry = new THREE.Group();
        gantry.position.set(gt.x - centerX, getTerrainHeight(gt.x, gt.z), gt.z - centerZ);
        gantry.rotation.y = gt.rotY;

        const postG = new THREE.CylinderGeometry(0.18, 0.22, 6.8, 10);
        const trussG = new THREE.BoxGeometry(22.2, 0.35, 0.35);
        const boardG = new THREE.PlaneGeometry(12.5, 2.6);
        ownedGeometries.push(postG, trussG, boardG);

        const leftPost = new THREE.Mesh(postG, poleMat);
        leftPost.position.set(-10.8, 3.4, 0);
        const rightPost = new THREE.Mesh(postG, poleMat);
        rightPost.position.set(10.8, 3.4, 0);
        const truss = new THREE.Mesh(trussG, poleMat);
        truss.position.set(0, 6.5, 0);

        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 256;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#065f46';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 10;
        ctx.strokeRect(10, 10, 1004, 236);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 44px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(gt.title, 512, 105);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 34px "Noto Sans Tamil", sans-serif';
        ctx.fillText(gt.sub, 512, 185);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = anisotropy;
        const boardMat = new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.3,
          roughness: 0.4,
        });
        ownedTextures.push(tex);
        ownedMaterials.push(boardMat);

        const boardFront = new THREE.Mesh(boardG, boardMat);
        boardFront.position.set(0, 6.5, 0.22);
        const boardBack = new THREE.Mesh(boardG, boardMat);
        boardBack.position.set(0, 6.5, -0.22);
        boardBack.rotation.y = Math.PI;
        gantry.add(leftPost, rightPost, truss, boardFront, boardBack);
        group.add(gantry);
      }
    }

    // J. Highway Infrastructure: Tolls, Petrol Bunks, Rail Crossings, Bridges, Police & Construction
    for (const fac of HIGHWAY_FACILITIES) {
      if (fac.x >= minX && fac.x < maxX && fac.z >= minZ && fac.z < maxZ) {
        const gy = getTerrainHeight(fac.x, fac.z);
        const lx = fac.x - centerX;
        const lz = fac.z - centerZ;
        if (fac.type === 'toll') {
          const toll = createTollPlaza();
          toll.position.set(lx, gy, lz);
          if (fac.axis === 'horizontal') toll.rotation.y = Math.PI / 2;
          group.add(toll);
        } else if (fac.type === 'petrol') {
          const brand = fac.name.toUpperCase().includes('BHARAT')
            ? 'BHARAT PETROLEUM'
            : fac.name.toUpperCase().includes('INDIANOIL')
            ? 'INDIANOIL KAVERI'
            : 'HP HIGHWAY DIESEL';
          const bunk = createPetrolBunk(brand);
          bunk.position.set(lx + 8, gy, lz);
          bunk.rotation.y = -Math.PI / 2;
          group.add(bunk);
        } else if (fac.type === 'rail_crossing') {
          const rail = createRailwayCrossing();
          rail.position.set(lx, gy, lz);
          if (fac.axis === 'vertical') rail.rotation.y = Math.PI / 2;
          group.add(rail);
          const anim = rail.userData.railAnim as
            | { arms: THREE.Object3D[]; redMats: THREE.MeshStandardMaterial[]; trainGroup: THREE.Group }
            | undefined;
          if (anim) {
            chunkRailCrossings.push({
              facId: fac.id,
              arms: anim.arms,
              redMats: anim.redMats,
              trainGroup: anim.trainGroup,
            });
          }
        } else if (fac.type === 'speed_camera') {
          const gantry = createSpeedCameraGantry(fac.maxSpeedKmh ?? 80);
          gantry.position.set(lx, gy, lz);
          if (fac.axis === 'horizontal') gantry.rotation.y = Math.PI / 2;
          group.add(gantry);
        } else if (fac.type === 'bridge') {
          // Multi-span rivers, viaducts & dams are now procedurally built via worldGeography + infrastructureBuilder
        } else if (fac.type === 'rest_stop') {
          const tea = createTeaStall();
          tea.position.set(lx, gy, lz - 6.5);
          group.add(tea);
        } else if (fac.type === 'police_check') {
          const police = createPoliceCheckpost();
          police.position.set(lx, gy, lz);
          if (fac.axis === 'horizontal') police.rotation.y = Math.PI / 2;
          group.add(police);
        } else if (fac.type === 'construction') {
          const work = createConstructionZone();
          work.position.set(lx, gy, lz);
          if (fac.axis === 'vertical') work.rotation.y = Math.PI / 2;
          group.add(work);
        } else if (fac.type === 'school_zone') {
          const sz = new THREE.Group();
          sz.position.set(lx, gy, lz);
          if (fac.axis === 'horizontal') sz.rotation.y = Math.PI / 2;
          const postG = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8);
          const boardG = new THREE.BoxGeometry(1.5, 1.5, 0.12);
          const stripG = new THREE.BoxGeometry(19.0, 0.05, 1.2);
          ownedGeometries.push(postG, boardG, stripG);
          for (const sx of [-10.5, 10.5]) {
            const p = new THREE.Mesh(postG, poleMat);
            p.position.set(sx, 1.6, 0);
            const b = new THREE.Mesh(boardG, schoolSignMat);
            b.position.set(sx, 3.1, 0);
            b.rotation.z = Math.PI / 4;
            sz.add(p, b);
          }
          const strip = new THREE.Mesh(stripG, schoolSignMat);
          strip.position.set(0, 0.04, 0);
          sz.add(strip);
          group.add(sz);

          // Add 2 animated schoolchildren crossing the school-zone zebra strip
          for (let sc = 0; sc < 2; sc++) {
            const student = createPassengerCharacter(sc === 0 ? 0x1d4ed8 : 0x0f766e, 'student');
            student.scale.setScalar(0.78);
            const crossAxis: 'x' | 'z' = fac.axis === 'horizontal' ? 'z' : 'x';
            const studentLocalX = lx + (crossAxis === 'z' ? (sc === 0 ? -1.4 : 1.4) : 0);
            const studentLocalZ = lz + (crossAxis === 'x' ? (sc === 0 ? -1.4 : 1.4) : 0);
            student.position.set(studentLocalX, gy, studentLocalZ);
            group.add(student);
            chunkWalkers.push({
              group: student,
              axis: crossAxis,
              origin: crossAxis === 'x' ? studentLocalX : studentLocalZ,
              span: 7.4,
              speed: 0.72 + sc * 0.14,
              phase: sc * 2.2,
              hitCooldown: 0,
            });
          }
        } else if (fac.type === 'hospital') {
          const hp = new THREE.Group();
          hp.position.set(lx, gy, lz);
          const bldgG = new THREE.BoxGeometry(14, 9, 10);
          const crossVG = new THREE.BoxGeometry(0.9, 3.0, 0.35);
          const crossHG = new THREE.BoxGeometry(3.0, 0.9, 0.35);
          ownedGeometries.push(bldgG, crossVG, crossHG);
          const hWall = new THREE.Mesh(bldgG, hospitalWhiteMat);
          hWall.position.set(14, 4.5, 0);
          const cV = new THREE.Mesh(crossVG, hospitalRedMat);
          cV.position.set(7.0, 6.8, 0);
          const cH = new THREE.Mesh(crossHG, hospitalRedMat);
          cH.position.set(7.0, 6.8, 0);
          hp.add(hWall, cV, cH);
          group.add(hp);
        } else if (fac.type === 'flood_zone') {
          const waterG = new THREE.PlaneGeometry(24, 42);
          ownedGeometries.push(waterG);
          const water = new THREE.Mesh(waterG, floodWaterMat);
          water.rotation.x = -Math.PI / 2;
          water.position.set(lx, gy + 0.08, lz);
          if (fac.axis === 'horizontal') water.rotation.z = Math.PI / 2;
          water.visible = floodWaterMat.opacity > 0.02;
          floodMeshes.push(water);
          group.add(water);
        }
      }
    }

    // K. Multi-Volume Tamil Nadu Commercial Buildings & Heritage Landmarks
    for (const b of staticBuildings) {
      if (b.x >= minX && b.x < maxX && b.z >= minZ && b.z < maxZ) {
        const gy = getTerrainHeight(b.x, b.z);
        const lx = b.x - centerX;
        const lz = b.z - centerZ;
        const style = b.style || 'stucco_commercial';
        const mat = getSharedBuildingMaterial(b.colorStr, style);

        // Granite plinth base + main tower body
        const plinthGeom = new THREE.BoxGeometry(b.w + 0.9, 0.9, b.d + 0.9);
        const boxGeom = new THREE.BoxGeometry(b.w, b.h, b.d);
        const chajjaGeom = new THREE.BoxGeometry(b.w + 1.5, 0.35, b.d + 1.5);
        const parapetGeom = new THREE.BoxGeometry(b.w + 0.65, 0.85, b.d + 0.65);
        const mumtyGeom = new THREE.BoxGeometry(b.w * 0.32, 2.6, b.d * 0.28);
        const tankGeom = new THREE.CylinderGeometry(1.3, 1.3, 2.2, 10);
        ownedGeometries.push(plinthGeom, boxGeom, chajjaGeom, parapetGeom, mumtyGeom, tankGeom);

        const plinth = new THREE.Mesh(plinthGeom, plinthMat);
        plinth.position.set(lx, gy + 0.45, lz);
        const bldg = new THREE.Mesh(boxGeom, mat);
        bldg.position.set(lx, gy + b.h / 2, lz);
        bldg.castShadow = true;
        bldg.receiveShadow = true;

        // Ground-floor chajja sunshade overhang above shopfronts
        const chajja = new THREE.Mesh(chajjaGeom, chajjaMat);
        chajja.position.set(lx, gy + 4.35, lz);
        chajja.castShadow = true;

        const parapet = new THREE.Mesh(parapetGeom, roofDetailMat);
        parapet.position.set(lx, gy + b.h + 0.42, lz);
        const mumty = new THREE.Mesh(mumtyGeom, roofDetailMat);
        mumty.position.set(lx + b.w * 0.2, gy + b.h + 1.3, lz - b.d * 0.12);
        const waterTank = new THREE.Mesh(tankGeom, tankMat);
        waterTank.position.set(lx - b.w * 0.25, gy + b.h + 1.5, lz - b.d * 0.2);

        group.add(plinth, bldg, chajja, parapet, mumty, waterTank);

        // Hill cottages get pitched terracotta gable roofs; mid-rises get mid-floor balcony ledge
        if (style === 'hill_cottage') {
          const gableGeom = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.72, 3.6, 4);
          ownedGeometries.push(gableGeom);
          const gable = new THREE.Mesh(gableGeom, goldKalasamMat);
          gable.rotation.y = Math.PI / 4;
          gable.position.set(lx, gy + b.h + 1.8, lz);
          group.add(gable);
        } else if (b.h >= 18) {
          const balconyGeom = new THREE.BoxGeometry(b.w + 1.1, 0.3, b.d + 1.1);
          ownedGeometries.push(balconyGeom);
          const balcony = new THREE.Mesh(balconyGeom, chajjaMat);
          balcony.position.set(lx, gy + b.h * 0.56, lz);
          group.add(balcony);
        }

        chunkColliders.push({
          minX: b.x - b.w / 2 - 0.75,
          maxX: b.x + b.w / 2 + 0.75,
          minZ: b.z - b.d / 2 - 0.75,
          maxZ: b.z + b.d / 2 + 0.75,
          kind: 'building',
        });

        if (b.nameIdx !== undefined) {
          const bCanvas = document.createElement('canvas');
          bCanvas.width = 512;
          bCanvas.height = 128;
          const bctx = bCanvas.getContext('2d')!;
          const signGrad = bctx.createLinearGradient(0, 0, 512, 128);
          signGrad.addColorStop(0, '#090d16');
          signGrad.addColorStop(1, '#1e293b');
          bctx.fillStyle = signGrad;
          bctx.fillRect(0, 0, 512, 128);
          bctx.strokeStyle = '#facc15';
          bctx.lineWidth = 6;
          bctx.strokeRect(4, 4, 504, 120);
          bctx.fillStyle = '#fef08a';
          bctx.font = 'bold 24px "Noto Sans Tamil", "Plus Jakarta Sans", sans-serif';
          bctx.textAlign = 'center';
          bctx.fillText(shopNames[b.nameIdx % shopNames.length], 256, 62);
          bctx.fillStyle = '#34d399';
          bctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
          bctx.fillText('OPEN 24x7  •  TAMIL NADU BAZAAR', 256, 98);

          const bTex = new THREE.CanvasTexture(bCanvas);
          bTex.colorSpace = THREE.SRGBColorSpace;
          const boardGeom = new THREE.BoxGeometry(b.w * 0.78, 2.45, 0.26);
          const boardMat = new THREE.MeshStandardMaterial({
            map: bTex,
            emissive: 0xffffff,
            emissiveMap: bTex,
            emissiveIntensity: 0.56,
          });
          const neonStripGeom = new THREE.BoxGeometry(b.w * 0.84, 0.14, 0.18);
          ownedTextures.push(bTex);
          ownedGeometries.push(boardGeom, neonStripGeom);
          ownedMaterials.push(boardMat);
          const board = new THREE.Mesh(boardGeom, boardMat);
          board.position.set(lx, gy + 5.05, lz + b.d / 2 + 0.68);
          const neonTube = new THREE.Mesh(neonStripGeom, sharedLampBulbMat);
          neonTube.position.set(lx, gy + 4.18, lz + b.d / 2 + 0.72);
          group.add(board, neonTube);
        }
      }
    }

    // Coimbatore Clock Tower (-14366, -2700)
    if (-14366 >= minX && -14366 < maxX && -2700 >= minZ && -2700 < maxZ) {
      const clockTower = createClockTower();
      clockTower.position.set(-14366 - centerX, getTerrainHeight(-14366, -2700), -2700 - centerZ);
      group.add(clockTower);
      chunkColliders.push({ minX: -14371, maxX: -14361, minZ: -2705, maxZ: -2695, kind: 'building' });
    }

    // Madurai Meenakshi Temple Gopuram (122048, 140000) — Multi-Tier Dravidian Architecture
    if (122048 >= minX && 122048 < maxX && 140000 >= minZ && 140000 < maxZ) {
      const gopuram = new THREE.Group();
      gopuram.position.set(122048 - centerX, getTerrainHeight(122048, 140000), 140000 - centerZ);
      const mandapBaseGeom = new THREE.BoxGeometry(14.5, 4.2, 8.8);
      const mandapBaseMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
      const archVoidGeom = new THREE.BoxGeometry(3.4, 3.2, 9.0);
      const archVoidMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 });
      ownedGeometries.push(mandapBaseGeom, archVoidGeom);
      ownedMaterials.push(mandapBaseMat, archVoidMat);
      const mandapBase = new THREE.Mesh(mandapBaseGeom, mandapBaseMat);
      mandapBase.position.y = 2.1;
      mandapBase.castShadow = true;
      const archVoid = new THREE.Mesh(archVoidGeom, archVoidMat);
      archVoid.position.y = 1.6;
      gopuram.add(mandapBase, archVoid);

      const gopTierColors = [0xd97706, 0x059669, 0xdc2626, 0x0284c7, 0xfacc15];
      for (let tier = 0; tier < 5; tier++) {
        const tw = 12.2 - tier * 1.8;
        const td = 7.2 - tier * 1.0;
        const tGeom = new THREE.BoxGeometry(tw, 3.2, td);
        const corniceGeom = new THREE.BoxGeometry(tw + 0.7, 0.38, td + 0.6);
        const tMat = new THREE.MeshStandardMaterial({ color: gopTierColors[tier], roughness: 0.62 });
        ownedGeometries.push(tGeom, corniceGeom);
        ownedMaterials.push(tMat);
        const ty = 5.6 + tier * 3.35;
        const tMesh = new THREE.Mesh(tGeom, tMat);
        tMesh.position.y = ty;
        tMesh.castShadow = true;
        const cornice = new THREE.Mesh(corniceGeom, mandapBaseMat);
        cornice.position.y = ty + 1.65;
        gopuram.add(tMesh, cornice);
      }

      // Barrel-vaulted Sala crown + 5 gilded Kalasam finials
      const salaGeom = new THREE.CylinderGeometry(1.45, 1.6, 5.8, 10);
      salaGeom.rotateZ(Math.PI / 2);
      const kalasamGeom = new THREE.ConeGeometry(0.32, 1.5, 8);
      ownedGeometries.push(salaGeom, kalasamGeom);
      const sala = new THREE.Mesh(salaGeom, goldKalasamMat);
      sala.position.y = 22.8;
      gopuram.add(sala);
      for (let k = -2; k <= 2; k++) {
        const kalasam = new THREE.Mesh(kalasamGeom, goldKalasamMat);
        kalasam.position.set(k * 1.05, 24.4, 0);
        gopuram.add(kalasam);
      }

      group.add(gopuram);
      chunkColliders.push({ minX: 122040, maxX: 122056, minZ: 139994, maxZ: 140006, kind: 'building' });
    }

    // Trichy Rockfort Ucchi Pillayar Hilltop Shrine (194070, 42000)
    if (194070 >= minX && 194070 < maxX && 42000 >= minZ && 42000 < maxZ) {
      const rockfort = new THREE.Group();
      rockfort.position.set(194070 - centerX, getTerrainHeight(194070, 42000), 42000 - centerZ);
      const cragG = new THREE.CylinderGeometry(18, 28, 32, 8);
      const cragM = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.94 });
      const shrineG = new THREE.BoxGeometry(8, 5, 8);
      const towerG = new THREE.ConeGeometry(4.5, 7.5, 4);
      ownedGeometries.push(cragG, shrineG, towerG);
      ownedMaterials.push(cragM);
      const crag = new THREE.Mesh(cragG, cragM);
      crag.position.y = 16;
      const shrine = new THREE.Mesh(shrineG, chajjaMat);
      shrine.position.y = 34.5;
      const spire = new THREE.Mesh(towerG, goldKalasamMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.y = 40.5;
      rockfort.add(crag, shrine, spire);
      group.add(rockfort);
      chunkColliders.push({ minX: 194048, maxX: 194092, minZ: 41978, maxZ: 42022, kind: 'building' });
    }

    // Kanyakumari Vivekananda Rock Memorial (82000, 368360) — Offshore Island Granite & Colonnade
    if (82000 >= minX && 82000 < maxX && 368360 >= minZ && 368360 < maxZ) {
      const rockMemorial = new THREE.Group();
      rockMemorial.position.set(82000 - centerX, 0, 368360 - centerZ);
      const g1 = new THREE.CylinderGeometry(17, 23, 5.2, 9);
      const m1 = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
      const platG = new THREE.BoxGeometry(13.5, 1.2, 13.5);
      const colG = new THREE.CylinderGeometry(0.28, 0.32, 4.6, 8);
      const g2 = new THREE.BoxGeometry(8.5, 4.8, 8.5);
      const m2 = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 });
      const drumG = new THREE.CylinderGeometry(3.6, 4.2, 2.2, 12);
      const g3 = new THREE.SphereGeometry(3.7, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const m3 = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.58 });
      const spireG = new THREE.ConeGeometry(0.45, 2.2, 8);
      ownedGeometries.push(g1, platG, colG, g2, drumG, g3, spireG);
      ownedMaterials.push(m1, m2, m3);

      const rockBase = new THREE.Mesh(g1, m1);
      rockBase.position.y = 2.0;
      const platform = new THREE.Mesh(platG, m1);
      platform.position.y = 5.0;
      const domeBase = new THREE.Mesh(g2, m2);
      domeBase.position.y = 7.9;
      for (const px of [-5.8, 5.8]) {
        for (const pz of [-5.8, -2.0, 2.0, 5.8]) {
          const col = new THREE.Mesh(colG, m2);
          col.position.set(px, 7.8, pz);
          rockMemorial.add(col);
        }
      }
      const drum = new THREE.Mesh(drumG, m2);
      drum.position.y = 11.2;
      const domeTop = new THREE.Mesh(g3, m3);
      domeTop.position.y = 12.1;
      const spire = new THREE.Mesh(spireG, goldKalasamMat);
      spire.position.y = 16.5;
      rockMemorial.add(rockBase, platform, domeBase, drum, domeTop, spire);
      group.add(rockMemorial);
    }

    // L. Kerbside Bus Terminals & Animated Passengers overlapping this chunk
    for (const stop of BUS_STOPS) {
      if (stop.x >= minX && stop.x < maxX && stop.z >= minZ && stop.z < maxZ) {
        const gy = getTerrainHeight(stop.x, stop.z);
        const sx = stop.x + stop.shelterOffsetX;
        const sz = stop.z + stop.shelterOffsetZ;
        const shelter = createBusShelter(stop.nameTa, stop.nameEn);
        shelter.position.set(sx - centerX, getTerrainHeight(sx, sz), sz - centerZ);
        shelter.rotation.y = stop.shelterRotY;
        group.add(shelter);

        const bayGeom = new THREE.PlaneGeometry(3.8, 14);
        const bayMat = new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        ownedGeometries.push(bayGeom);
        ownedMaterials.push(bayMat);
        const bayBox = new THREE.Mesh(bayGeom, bayMat);
        bayBox.rotation.order = 'YXZ';
        bayBox.rotation.x = -Math.PI / 2;
        bayBox.rotation.y = stop.idealHeading;
        bayBox.position.set(stop.x - centerX, gy + 0.042, stop.z - centerZ);
        group.add(bayBox);

        const ringGeom = new THREE.RingGeometry(stop.radius * 0.74, stop.radius, 36);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        });
        ownedGeometries.push(ringGeom);
        ownedMaterials.push(ringMat);
        const ringMesh = new THREE.Mesh(ringGeom, ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.set(stop.x - centerX, gy + 0.055, stop.z - centerZ);
        group.add(ringMesh);

        // City-specific 3D Bus Terminal Architecture (unique per city, collider-safe concourse behind apron)
        const termSpec = getCityTerminalSpec(stop.id);
        const placement = computeTerminalPlacement(stop, termSpec);
        const builtTerminal = createCityTerminalGroup(
          termSpec,
          placement.worldX - centerX,
          getTerrainHeight(placement.worldX, placement.worldZ),
          placement.worldZ - centerZ,
          placement.rotY,
          'high'
        );
        group.add(builtTerminal.group);
        for (const g of builtTerminal.geometries) ownedGeometries.push(g);
        for (const m of builtTerminal.materials) ownedMaterials.push(m);
        for (const t of builtTerminal.textures) ownedTextures.push(t);
        terminalDetailGroups.push({
          group: builtTerminal.detailGroup,
          wx: placement.worldX,
          wz: placement.worldZ,
        });

        const rotCos = Math.abs(Math.cos(placement.rotY));
        const rotSin = Math.abs(Math.sin(placement.rotY));
        const halfW = termSpec.widthM * 0.48;
        const halfD = termSpec.depthM * 0.44;
        const colHalfX = halfW * rotCos + halfD * rotSin;
        const colHalfZ = halfW * rotSin + halfD * rotCos;
        chunkColliders.push({
          minX: placement.worldX - colHalfX,
          maxX: placement.worldX + colHalfX,
          minZ: placement.worldZ - colHalfZ,
          maxZ: placement.worldZ + colHalfZ,
          kind: 'terminal',
        });
        vegAnchors.push({
          x: placement.worldX,
          z: placement.worldZ,
          kind: 'terminal',
          radius: Math.max(colHalfX, colHalfZ),
        });

        // Numbered Platform Bay ground markers along stop bay apron
        const bays = getTerminalBaySlots(stop, termSpec);
        const bayLineGeom = new THREE.PlaneGeometry(2.6, 0.25);
        const bayLineMat = new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
        });
        ownedGeometries.push(bayLineGeom);
        ownedMaterials.push(bayLineMat);
        for (let bi = 0; bi < Math.min(4, bays.length); bi++) {
          const bSlot = bays[bi];
          const bMesh = new THREE.Mesh(bayLineGeom, bayLineMat);
          bMesh.rotation.x = -Math.PI / 2;
          bMesh.rotation.z = -bSlot.heading;
          bMesh.position.set(bSlot.worldX - centerX, gy + 0.048, bSlot.worldZ - centerZ);
          group.add(bMesh);
        }

        // Park an idle TNSTC / SETC AI coach on the outer departure apron at major & mega bus stands
        if (termSpec.bayCount >= 5 && bays.length >= 4) {
          const parkBay = bays[bays.length - 1];
          const shMag = Math.hypot(stop.shelterOffsetX, stop.shelterOffsetZ) || 1;
          const apronShift = Math.max(4.4, shMag * 0.44);
          const parkX = parkBay.worldX + (stop.shelterOffsetX / shMag) * apronShift;
          const parkZ = parkBay.worldZ + (stop.shelterOffsetZ / shMag) * apronShift;
          const isSetcHub = termSpec.tier === 'mega';
          const parkedCoach = createAiBus(isSetcHub ? 0x1e3a8a : 0x059669, isSetcHub ? 0xfbbf24 : 0xf8fafc);
          parkedCoach.group.position.set(parkX - centerX, getTerrainHeight(parkX, parkZ), parkZ - centerZ);
          parkedCoach.group.rotation.y = parkBay.heading;
          group.add(parkedCoach.group);
          chunkColliders.push({
            minX: parkX - 2.1,
            maxX: parkX + 2.1,
            minZ: parkZ - 2.1,
            maxZ: parkZ + 2.1,
            kind: 'terminal',
          });
        }

        const passengerColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899];
        const passengerStyles: Array<'commuter' | 'saree' | 'student' | 'vendor'> = [
          'commuter',
          'saree',
          'student',
          'vendor',
        ];
        const passengers: THREE.Group[] = [];
        const baseY: number[] = [];
        const dirToCurbX = Math.sign(stop.shelterOffsetX);
        const dirToCurbZ = Math.sign(stop.shelterOffsetZ);

        for (let p = 0; p < stop.passengersWaiting; p++) {
          const style = passengerStyles[p % passengerStyles.length];
          const char = createPassengerCharacter(
            passengerColors[p % passengerColors.length],
            style
          );
          const px =
            stop.x +
            stop.shelterOffsetX * 0.78 +
            (stop.roadAxis !== 'vertical' ? (p - 2) * 1.1 : dirToCurbX * (p % 2) * 0.8);
          const pz =
            stop.z +
            stop.shelterOffsetZ * 0.78 +
            (stop.roadAxis === 'vertical' ? (p - 2) * 1.1 : dirToCurbZ * (p % 2) * 0.8);
          const py = getTerrainHeight(px, pz);
          char.position.set(px - centerX, py, pz - centerZ);
          char.rotation.y = stop.shelterRotY;
          group.add(char);
          passengers.push(char);
          baseY.push(py);
        }

        const tracker: StopMeshTracker = {
          stopId: stop.id,
          group: shelter,
          passengers,
          baseY,
          markerRing: ringMesh,
        };
        chunkStops.push(tracker);
        activeStopTrackers.set(stop.id, tracker);
      }
    }

    // M. Roadside Coconut & Tea Stalls overlapping this chunk
    for (const s of roadsideStalls) {
      if (s.x >= minX && s.x < maxX && s.z >= minZ && s.z < maxZ) {
        const m = s.type === 'coco' ? createCoconutStall() : createTeaStall();
        m.position.set(s.x - centerX, getTerrainHeight(s.x, s.z), s.z - centerZ);
        m.rotation.y = s.rot;
        group.add(m);
      }
    }

    // N. Street-Level Commercial Shop Rows, Institutional Buildings, Hoardings & Speed Breakers
    for (const sh of commercialShops) {
      if (sh.x >= minX && sh.x < maxX && sh.z >= minZ && sh.z < maxZ) {
        const gy = getTerrainHeight(sh.x, sh.z);
        const shopGroup = createCommercialShopfront(sh.kind, sh.ta, sh.en, sh.color);
        shopGroup.position.set(sh.x - centerX, gy, sh.z - centerZ);
        shopGroup.rotation.y = sh.rotY;
        group.add(shopGroup);
        chunkColliders.push({
          minX: sh.x - 4.8,
          maxX: sh.x + 4.8,
          minZ: sh.z - 4.8,
          maxZ: sh.z + 4.8,
          kind: 'building',
        });

        // Add 1 strolling sidewalk shopper near market strip
        const shopper = createPassengerCharacter(sh.color, sh.kind === 'silks' ? 'saree' : 'commuter');
        const isZWalk = Math.abs(Math.sin(sh.rotY)) > 0.5;
        const walkX = sh.x + (isZWalk ? (sh.rotY > 0 ? 4.4 : -4.4) : 0);
        const walkZ = sh.z + (isZWalk ? 0 : sh.rotY === 0 ? 4.4 : -4.4);
        shopper.position.set(walkX - centerX, getTerrainHeight(walkX, walkZ), walkZ - centerZ);
        group.add(shopper);
        chunkWalkers.push({
          group: shopper,
          axis: isZWalk ? 'z' : 'x',
          origin: (isZWalk ? walkZ : walkX) - (isZWalk ? centerZ : centerX),
          span: 7.5,
          speed: 0.9,
          phase: (sh.x + sh.z) * 0.01,
          hitCooldown: 0,
        });
      }
    }

    for (const inst of institutionalLandmarks) {
      if (inst.x >= minX && inst.x < maxX && inst.z >= minZ && inst.z < maxZ) {
        const gy = getTerrainHeight(inst.x, inst.z);
        const bGroup = createInstitutionalBuilding(inst.kind, inst.en, inst.ta);
        bGroup.position.set(inst.x - centerX, gy, inst.z - centerZ);
        bGroup.rotation.y = inst.rotY;
        group.add(bGroup);
        chunkColliders.push({
          minX: inst.x - inst.halfW,
          maxX: inst.x + inst.halfW,
          minZ: inst.z - inst.halfD,
          maxZ: inst.z + inst.halfD,
          kind: 'building',
        });
      }
    }

    for (const bb of billboards) {
      if (bb.x >= minX && bb.x < maxX && bb.z >= minZ && bb.z < maxZ) {
        const gy = getTerrainHeight(bb.x, bb.z);
        const bbGroup = new THREE.Group();
        bbGroup.position.set(bb.x - centerX, gy, bb.z - centerZ);
        bbGroup.rotation.y = bb.rotY;

        const pylonGeom = new THREE.CylinderGeometry(0.24, 0.3, 6.2, 8);
        const frameGeom = new THREE.BoxGeometry(9.2, 4.4, 0.25);
        const bbTex = createBillboardTexture(bb.head, bb.sub, bb.bg, bb.acc);
        const bbMat = new THREE.MeshStandardMaterial({
          map: bbTex,
          emissive: 0xffffff,
          emissiveMap: bbTex,
          emissiveIntensity: 0.42,
        });
        ownedGeometries.push(pylonGeom, frameGeom);
        ownedMaterials.push(bbMat);
        ownedTextures.push(bbTex);

        const pylon = new THREE.Mesh(pylonGeom, poleMat);
        pylon.position.y = 3.1;
        const board = new THREE.Mesh(frameGeom, bbMat);
        board.position.y = 7.4;
        bbGroup.add(pylon, board);
        group.add(bbGroup);
      }
    }

    for (const sb of speedBreakerCoords) {
      if (sb.x >= minX && sb.x < maxX && sb.z >= minZ && sb.z < maxZ) {
        const gy = getTerrainHeight(sb.x, sb.z);
        const sbGeom = new THREE.BoxGeometry(19.2, 0.08, 1.35);
        ownedGeometries.push(sbGeom);
        const sbMesh = new THREE.Mesh(sbGeom, sharedSpeedBreakerMat);
        sbMesh.position.set(sb.x - centerX, gy + 0.04, sb.z - centerZ);
        sbMesh.rotation.y = sb.rotY;
        group.add(sbMesh);
      }
    }

    // O. Curated Dravidian Temples, Roadside Shrines, EV Hubs & Welcome Arches
    for (const tm of dravidianTemples) {
      if (tm.x >= minX && tm.x < maxX && tm.z >= minZ && tm.z < maxZ) {
        const halfW = tm.size === 'grand' ? 11 : 7;
        const halfD = tm.size === 'grand' ? 9.5 : 6.5;
        if (!isLotClearOfRoadsAndTerminals(tm.x, tm.z, halfW, halfD)) continue;
        const gy = getTerrainHeight(tm.x, tm.z);
        const tGroup = createDravidianTemple(tm.ta, tm.en, tm.size, tm.festivalLit);
        tGroup.position.set(tm.x - centerX, gy, tm.z - centerZ);
        tGroup.rotation.y = tm.rotY;
        group.add(tGroup);
        chunkColliders.push({
          minX: tm.x - halfW,
          maxX: tm.x + halfW,
          minZ: tm.z - halfD,
          maxZ: tm.z + halfD,
          kind: 'building',
        });
        vegAnchors.push({ x: tm.x, z: tm.z, kind: 'temple', radius: Math.max(halfW, halfD) });
      }
    }

    for (const sh of roadsideShrines) {
      if (sh.x >= minX && sh.x < maxX && sh.z >= minZ && sh.z < maxZ) {
        if (!isLotClearOfRoadsAndTerminals(sh.x, sh.z, 2.0, 2.0)) continue;
        const gy = getTerrainHeight(sh.x, sh.z);
        const sGroup = createRoadsideShrine(sh.variant);
        sGroup.position.set(sh.x - centerX, gy, sh.z - centerZ);
        sGroup.rotation.y = sh.rotY;
        group.add(sGroup);
        chunkColliders.push({
          minX: sh.x - 1.9,
          maxX: sh.x + 1.9,
          minZ: sh.z - 1.9,
          maxZ: sh.z + 1.9,
          kind: 'building',
        });
        vegAnchors.push({ x: sh.x, z: sh.z, kind: 'shrine', radius: 3.5 });
      }
    }

    for (const ev of evChargingHubs) {
      if (ev.x >= minX && ev.x < maxX && ev.z >= minZ && ev.z < maxZ) {
        if (!isLotClearOfRoadsAndTerminals(ev.x, ev.z, 7.5, 5.2)) continue;
        const gy = getTerrainHeight(ev.x, ev.z);
        const evGroup = createEVChargingStation(ev.brand);
        evGroup.position.set(ev.x - centerX, gy, ev.z - centerZ);
        evGroup.rotation.y = ev.rotY;
        group.add(evGroup);
        chunkColliders.push({
          minX: ev.x - 7.2,
          maxX: ev.x + 7.2,
          minZ: ev.z - 4.8,
          maxZ: ev.z + 4.8,
          kind: 'building',
        });
      }
    }

    for (const wa of welcomeArches) {
      if (wa.x >= minX && wa.x < maxX && wa.z >= minZ && wa.z < maxZ) {
        const gy = getTerrainHeight(wa.x, wa.z);
        const waGroup = createWelcomeArch(wa.ta, wa.en, wa.accent);
        waGroup.position.set(wa.x - centerX, gy, wa.z - centerZ);
        waGroup.rotation.y = wa.rotY;
        group.add(waGroup);
        const cosR = Math.cos(wa.rotY);
        const sinR = Math.sin(wa.rotY);
        for (const pSign of [-1, 1]) {
          const px = wa.x + cosR * (12.2 * pSign);
          const pz = wa.z - sinR * (12.2 * pSign);
          chunkColliders.push({
            minX: px - 1.2,
            maxX: px + 1.2,
            minZ: pz - 1.2,
            maxZ: pz + 1.2,
            kind: 'barrier',
          });
        }
      }
    }

    // P. Zone-Aware Procedural Tamil Nadu City Blocks, Homes & Living Streets along Grid Roads
    const gridLotStep = buildingDetailLevel === 'low' ? 68 : 36;
    const urbanShopKinds: CommercialShopKind[] = [
      'tea_kadai',
      'mobile_shop',
      'bank_atm',
      'clinic',
      'auto_spares',
      'bakery',
      'pharmacy',
      'tiffin',
    ];
    const urbanShopLabels: Array<[string, string]> = [
      ['ஸ்ரீ முருகன் டீ கடை', 'MURUGAN TEA & COFFEE'],
      ['தமிழ்நாடு மொபைல்ஸ்', 'TN MOBILES & RECHARGE'],
      ['கரூர் வைஸ்யா ATM', 'KVB 24x7 ATM'],
      ['அன்னை மெடிக்கல் & கிளினிக்', 'ANNAI CLINIC & CARE'],
      ['கொங்கு ஆட்டோ ஸ்பேர்ஸ்', 'KONGU AUTO & TYRES'],
      ['அய்யங்கார் பேக்கரி', 'IYENGAR BAKERY'],
      ['கற்பகம் பார்மசி', 'KARPAGAM PHARMACY'],
      ['சரவணா டிபன் சென்டர்', 'SARAVANA TIFFIN'],
    ];
    const urbanAccents = [0x168bff, 0x059669, 0xd97706, 0x0284c7, 0x9f1239, 0x0f766e];

    const spawnZoneLot = (bx: number, bz: number, rotY: number, isUrbanArea: boolean, hash: number) => {
      const gy = getTerrainHeight(bx, bz);
      const slopeDelta = Math.max(
        Math.abs(getTerrainHeight(bx + 4, bz) - gy),
        Math.abs(getTerrainHeight(bx, bz + 4) - gy)
      );
      if (slopeDelta > 3.8) return;

      const accent = urbanAccents[hash % urbanAccents.length];
      let built: THREE.Group;
      let halfW = 5.4;
      let halfD = 5.4;

      if (gy > 16) {
        if (!isLotClearOfRoadsAndTerminals(bx, bz, 5.2, 4.6)) return;
        built = hash % 6 === 0 ? createRoadsideShrine('murugan') : createTamilHouse('hill_cottage', accent);
        halfW = hash % 6 === 0 ? 1.8 : 5.0;
        halfD = hash % 6 === 0 ? 1.8 : 4.2;
      } else if (isUrbanArea) {
        const roll = hash % 10;
        if (roll < 3) {
          halfW = 7.0;
          halfD = 6.0;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createTamilHouse('apartment', accent);
        } else if (roll < 6) {
          halfW = 5.6;
          halfD = 4.6;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createTamilHouse('mixed_shop_flat', accent);
        } else if (roll < 8) {
          halfW = 5.4;
          halfD = 4.8;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createTamilHouse('modern_independent', accent);
        } else {
          const sIdx = hash % urbanShopKinds.length;
          const [ta, en] = urbanShopLabels[sIdx];
          halfW = 5.0;
          halfD = 4.4;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createCommercialShopfront(urbanShopKinds[sIdx], ta, en, accent);
        }
      } else {
        const roll = hash % 8;
        if (roll === 0) {
          halfW = 2.0;
          halfD = 2.0;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createRoadsideShrine(hash % 2 === 0 ? 'pillaiyar' : 'amman');
        } else if (roll <= 4) {
          halfW = 5.0;
          halfD = 4.2;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createTamilHouse('tiled_village', accent);
        } else if (roll <= 6) {
          halfW = 5.4;
          halfD = 4.6;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createTamilHouse('modern_independent', accent);
        } else {
          halfW = 5.5;
          halfD = 4.6;
          if (!isLotClearOfRoadsAndTerminals(bx, bz, halfW, halfD)) return;
          built = createTamilHouse('mixed_shop_flat', accent);
        }
      }

      built.position.set(bx - centerX, gy, bz - centerZ);
      built.rotation.y = rotY;
      group.add(built);
      chunkColliders.push({
        minX: bx - halfW,
        maxX: bx + halfW,
        minZ: bz - halfD,
        maxZ: bz + halfD,
        kind: 'building',
      });
      vegAnchors.push({ x: bx, z: bz, kind: 'building', radius: Math.max(halfW, halfD) });
    };

    if (maxZ >= ROAD_NETWORK.gridMinZ && minZ <= ROAD_NETWORK.gridMaxZ) {
      for (const vx of ROAD_NETWORK.verticalX) {
        if (vx + 45 < minX || vx - 45 > maxX) continue;
        const startZ = Math.max(ROAD_NETWORK.gridMinZ + 40, minZ);
        const endZ = Math.min(ROAD_NETWORK.gridMaxZ - 40, maxZ);
        const firstZ = Math.ceil(startZ / gridLotStep) * gridLotStep;
        for (let pz = firstZ; pz < endZ; pz += gridLotStep) {
          if (ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(pz - hz) < 42)) continue;
          const nearCityStop = BUS_STOPS.some(
            (st) => st.environment === 'city' && Math.hypot(vx - st.x, pz - st.z) < 2200
          );
          for (const side of [-1, 1]) {
            const hash = Math.abs(
              (Math.imul(Math.round(vx + side * 97), 73856093) ^ Math.imul(Math.round(pz), 19349663)) | 0
            );
            const bx = vx + side * (nearCityStop ? 24 : 22);
            if (bx >= minX && bx < maxX) {
              spawnZoneLot(bx, pz, side > 0 ? -Math.PI / 2 : Math.PI / 2, nearCityStop, hash);
              if (buildingDetailLevel !== 'low' && hash % 3 === 0) {
                const pvx = vx + side * 16.0;
                const pvz = pz + 6.5;
                if (isLotClearOfRoadsAndTerminals(pvx, pvz, 1.3, 2.1)) {
                  const pv = createParkedVehicleProp(hash % 2 === 0 ? 'scooter' : 'car', accentColorPick(hash));
                  pv.position.set(pvx - centerX, getTerrainHeight(pvx, pvz), pvz - centerZ);
                  pv.rotation.y = side > 0 ? 0 : Math.PI;
                  group.add(pv);
                }
              }
            }
          }
        }
      }
    }

    if (maxX >= ROAD_NETWORK.gridMinX && minX <= ROAD_NETWORK.gridMaxX) {
      for (const hz of ROAD_NETWORK.horizontalZ) {
        if (hz + 45 < minZ || hz - 45 > maxZ) continue;
        const startX = Math.max(ROAD_NETWORK.gridMinX + 40, minX);
        const endX = Math.min(ROAD_NETWORK.gridMaxX - 40, maxX);
        const firstX = Math.ceil(startX / gridLotStep) * gridLotStep;
        for (let px = firstX; px < endX; px += gridLotStep) {
          if (ROAD_NETWORK.verticalX.some((vx) => Math.abs(px - vx) < 42)) continue;
          const nearCityStop = BUS_STOPS.some(
            (st) => st.environment === 'city' && Math.hypot(px - st.x, hz - st.z) < 2200
          );
          for (const side of [-1, 1]) {
            const hash = Math.abs(
              (Math.imul(Math.round(px), 73856093) ^ Math.imul(Math.round(hz + side * 113), 19349663)) | 0
            );
            const bz = hz + side * (nearCityStop ? 24 : 22);
            if (bz >= minZ && bz < maxZ) {
              spawnZoneLot(px, bz, side > 0 ? Math.PI : 0, nearCityStop, hash);
              if (buildingDetailLevel !== 'low' && hash % 3 === 1) {
                const pvx = px + 6.5;
                const pvz = hz + side * 16.0;
                if (isLotClearOfRoadsAndTerminals(pvx, pvz, 2.1, 1.3)) {
                  const pv = createParkedVehicleProp(hash % 2 === 0 ? 'scooter' : 'car', accentColorPick(hash));
                  pv.position.set(pvx - centerX, getTerrainHeight(pvx, pvz), pvz - centerZ);
                  pv.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
                  group.add(pv);
                }
              }
            }
          }
        }
      }
    }

    function accentColorPick(h: number): number {
      const cols = [0x0ea5e9, 0xe2e8f0, 0xef4444, 0xf59e0b, 0x10b981, 0x64748b];
      return cols[h % cols.length];
    }

    for (const pk of publicParks) {
      if (pk.x >= minX - pk.radius && pk.x < maxX + pk.radius && pk.z >= minZ - pk.radius && pk.z < maxZ + pk.radius) {
        vegAnchors.push({ x: pk.x, z: pk.z, kind: 'park', radius: pk.radius });
      }
    }

    const chunkVegetation = populateChunkVegetation({
      group,
      minX,
      maxX,
      minZ,
      maxZ,
      centerX,
      centerZ,
      chunkColliders,
      anchors: vegAnchors,
      pool: vegetationPool,
      qualityCfg: vegQualityCfg,
    });

    scene.add(group);
    const chunkObj: WorldChunk = {
      key,
      cx,
      cz,
      minX,
      maxX,
      minZ,
      maxZ,
      centerX,
      centerZ,
      group,
      colliders: chunkColliders,
      signals: chunkSignals,
      railCrossings: chunkRailCrossings,
      stopTrackers: chunkStops,
      walkers: chunkWalkers,
      lighthouses: chunk.lighthouses,
      bobbingBoats: chunk.bobbingBoats,
      underpassTrains: chunk.underpassTrains,
      ownedGeometries,
      ownedMaterials,
      ownedTextures,
      vegetation: chunkVegetation,
    };
    loadedChunks.set(key, chunkObj);
    if (chunkSignals.length > 0) activeSignalChunks.add(chunkObj);
    if (chunkRailCrossings.length > 0) activeRailChunks.add(chunkObj);
    return chunkObj;
  };

  // Orient shared lampArmGeom horizontally along X so rotation 0 works cleanly in InstancedMesh
  lampArmGeom.rotateZ(Math.PI / 2);

  const activeSignalChunks = new Set<WorldChunk>();
  const activeRailChunks = new Set<WorldChunk>();
  let lastChunkScanX = Number.NaN;
  let lastChunkScanZ = Number.NaN;
  let lastChunkScanRadius = -1;
  let missingChunkQueue: Array<{ cx: number; cz: number; distSq: number }> = [];

  const unloadChunk = (key: string) => {
    const chunk = loadedChunks.get(key);
    if (!chunk) return;
    loadedChunks.delete(key);
    activeSignalChunks.delete(chunk);
    activeRailChunks.delete(chunk);
    scene.remove(chunk.group);

    for (const st of chunk.stopTrackers) {
      activeStopTrackers.delete(st.stopId);
    }
    disposeThreeObjectResources(chunk.group, sharedGeoms, sharedMats, sharedTexs);
    for (const g of chunk.ownedGeometries) g.dispose();
    for (const m of chunk.ownedMaterials) m.dispose();
    for (const t of chunk.ownedTextures) t.dispose();
  };

  const getMissingChunkCoords = (busX: number, busZ: number, loadRadius: number): Array<{ cx: number; cz: number; distSq: number }> => {
    const minCx = Math.floor((busX - loadRadius) / CHUNK_SIZE);
    const maxCx = Math.floor((busX + loadRadius) / CHUNK_SIZE);
    const minCz = Math.floor((busZ - loadRadius) / CHUNK_SIZE);
    const maxCz = Math.floor((busZ + loadRadius) / CHUNK_SIZE);
    const maxSq = (loadRadius + CHUNK_SIZE * 0.72) ** 2;
    const missing: Array<{ cx: number; cz: number; distSq: number }> = [];

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = `${cx}_${cz}`;
        if (loadedChunks.has(key)) continue;
        const centerX = (cx + 0.5) * CHUNK_SIZE;
        const centerZ = (cz + 0.5) * CHUNK_SIZE;
        const dx = centerX - busX;
        const dz = centerZ - busZ;
        const distSq = dx * dx + dz * dz;
        if (distSq <= maxSq) {
          missing.push({ cx, cz, distSq });
        }
      }
    }
    missing.sort((a, b) => a.distSq - b.distSq);
    return missing;
  };

  const preloadInitialChunksAsync = async (
    busX: number,
    busZ: number,
    viewRadius: number,
    onProgress?: (pct: number) => void
  ) => {
    const loadRadius = Math.max(420, Math.min(820, viewRadius + 160));
    const missing = getMissingChunkCoords(busX, busZ, loadRadius);
    const total = Math.max(1, missing.length);

    for (let i = 0; i < missing.length; i += 2) {
      const batchEnd = Math.min(missing.length, i + 2);
      for (let j = i; j < batchEnd; j++) {
        buildChunk(missing[j].cx, missing[j].cz);
      }
      if (onProgress) onProgress(Math.min(1, batchEnd / total));
      if (batchEnd < missing.length) {
        await new Promise<void>((resolve) => {
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => resolve());
          } else {
            setTimeout(resolve, 0);
          }
        });
      }
    }
    lastChunkScanX = busX;
    lastChunkScanZ = busZ;
    lastChunkScanRadius = loadRadius;
    missingChunkQueue = [];
    if (onProgress) onProgress(1);
  };

  const getNearbyColliders = (x: number, z: number): AABBCollider[] => {
    nearbyColliderScratch.length = 0;
    const busCx = Math.floor(x / CHUNK_SIZE);
    const busCz = Math.floor(z / CHUNK_SIZE);
    for (let dcx = -1; dcx <= 1; dcx++) {
      for (let dcz = -1; dcz <= 1; dcz++) {
        const chunk = loadedChunks.get(`${busCx + dcx}_${busCz + dcz}`);
        if (!chunk) continue;
        for (let i = 0; i < chunk.colliders.length; i++) {
          nearbyColliderScratch.push(chunk.colliders[i]);
        }
      }
    }
    return nearbyColliderScratch;
  };

  const checkPedestrianHazard = (
    busX: number,
    busZ: number,
    busHeading: number,
    speedKmh: number,
    delta: number
  ): { hit: boolean; nearMiss: boolean; x: number; z: number } | null => {
    const busCx = Math.floor(busX / CHUNK_SIZE);
    const busCz = Math.floor(busZ / CHUNK_SIZE);
    const sinH = Math.sin(busHeading);
    const cosH = Math.cos(busHeading);
    const frontX = busX + sinH * 3.8;
    const frontZ = busZ + cosH * 3.8;

    let result: { hit: boolean; nearMiss: boolean; x: number; z: number } | null = null;
    for (let dcx = -1; dcx <= 1; dcx++) {
      for (let dcz = -1; dcz <= 1; dcz++) {
        const chunk = loadedChunks.get(`${busCx + dcx}_${busCz + dcz}`);
        if (!chunk) continue;
        for (let i = 0; i < chunk.walkers.length; i++) {
          const w = chunk.walkers[i];
          if (w.hitCooldown > 0) w.hitCooldown = Math.max(0, w.hitCooldown - delta);
          const wx = chunk.centerX + w.group.position.x;
          const wz = chunk.centerZ + w.group.position.z;
          const dxC = wx - busX;
          const dzC = wz - busZ;
          const distCenterSq = dxC * dxC + dzC * dzC;
          const dxF = wx - frontX;
          const dzF = wz - frontZ;
          const distFrontSq = dxF * dxF + dzF * dzF;
          const minSq = Math.min(distCenterSq, distFrontSq);
          if (minSq < 2.35 * 2.35 && w.hitCooldown <= 0 && Math.abs(speedKmh) > 5) {
            w.hitCooldown = 2.6;
            result = { hit: true, nearMiss: false, x: wx, z: wz };
          } else if (!result && minSq < 4.2 * 4.2 && Math.abs(speedKmh) > 18 && w.hitCooldown <= 0) {
            result = { hit: false, nearMiss: true, x: wx, z: wz };
          }
        }
      }
    }
    return result;
  };

  // Pre-seed the single chunk right under Gandhipuram spawn so scene is immediately non-empty even before async preload
  buildChunk(Math.floor(-14394.8 / CHUNK_SIZE), Math.floor(-9900 / CHUNK_SIZE));

  return {
    colliders: nearbyColliderScratch,
    stopTrackers: [],
    getNearbyColliders,
    checkPedestrianHazard,
    setGraphicsOptions: (opts: {
      buildingDetail?: 'low' | 'medium' | 'high';
      reflectionQuality?: 'off' | 'low' | 'high';
      graphicsQuality?: GraphicsQuality;
      particleEffects?: boolean;
      shadowQuality?: 'off' | 'low' | 'medium' | 'high';
    }) => {
      if (opts.buildingDetail) {
        buildingDetailLevel = opts.buildingDetail;
      }
      if (opts.graphicsQuality) {
        currentGraphicsQuality = opts.graphicsQuality;
      }
      if (typeof opts.particleEffects === 'boolean') {
        currentParticleEffects = opts.particleEffects;
      }
      if (opts.shadowQuality) {
        currentShadowQuality = opts.shadowQuality;
      }
      vegQualityCfg = getVegetationQualityConfig(
        currentGraphicsQuality,
        buildingDetailLevel,
        currentParticleEffects,
        currentShadowQuality
      );
      if (opts.reflectionQuality) {
        roadEnvQualityScale =
          opts.reflectionQuality === 'off' ? 0.25 : opts.reflectionQuality === 'low' ? 0.72 : 1.15;
        waterMat.envMapIntensity =
          opts.reflectionQuality === 'off' ? 0.35 : opts.reflectionQuality === 'low' ? 0.85 : 1.35;
      }
      const simpleWaterVal = opts.reflectionQuality === 'off' || buildingDetailLevel === 'low' ? 1.0 : 0.0;
      const geoWaterMats = [
        geoShaders.riverWaterMat,
        geoShaders.canalWaterMat,
        geoShaders.oceanWaterMat,
        geoShaders.spillwayWaterMat,
      ];
      for (let i = 0; i < geoWaterMats.length; i++) {
        if (geoWaterMats[i].uniforms?.uSimpleMode) {
          geoWaterMats[i].uniforms.uSimpleMode.value = simpleWaterVal;
        }
      }
      const envMult = opts.reflectionQuality === 'off' ? 0.15 : opts.reflectionQuality === 'low' ? 0.55 : 1.12;
      for (let i = 0; i < buildingMaterials.length; i++) {
        buildingMaterials[i].envMapIntensity = envMult;
      }
      cloudInst.visible = buildingDetailLevel !== 'low';
    },
    setSeasonAndWeather: (opts: {
      season: SeasonId;
      weather: WeatherId;
      wetness: number;
      rainIntensity: number;
      fogIntensity: number;
      postRainBloom?: number;
      isNight: boolean;
    }) => {
      currentSeason = opts.season;
      currentVegWeather = opts.weather;
      currentVegWetness = opts.wetness;
      currentVegFog = opts.fogIntensity;
      if (typeof opts.postRainBloom === 'number') {
        currentVegPostRainBloom = opts.postRainBloom;
      }
      vegetationPool.updateAtmosphereState({
        timeSec: lastVegTimeSec,
        season: currentSeason,
        weather: currentVegWeather,
        rainIntensity: opts.rainIntensity,
        wetness: currentVegWetness,
        postRainBloom: currentVegPostRainBloom,
        fogIntensity: currentVegFog,
        isNight: opts.isNight,
      });
    },
    getActiveChunkCount: () => loadedChunks.size,
    ensureCenterChunkLoaded: (busX: number, busZ: number) => {
      const cx = Math.floor(busX / CHUNK_SIZE);
      const cz = Math.floor(busZ / CHUNK_SIZE);
      if (!loadedChunks.has(`${cx}_${cz}`)) {
        buildChunk(cx, cz);
      }
      lastChunkScanX = NaN;
      lastChunkScanZ = NaN;
    },
    preloadInitialChunksAsync,
    setFloodLevel: (level01: number) => {
      const clamped = Math.max(0, Math.min(1, level01));
      floodWaterMat.opacity = clamped * 0.72;
      for (let i = 0; i < floodMeshes.length; i++) {
        floodMeshes[i].visible = clamped > 0.05;
      }
    },
    setPatchedRoadZone: (x: number, z: number) => {
      patchedZones.push({ x, z, r: 22 });
      const busCx = Math.floor(x / CHUNK_SIZE);
      const busCz = Math.floor(z / CHUNK_SIZE);
      const chunk = loadedChunks.get(`${busCx}_${busCz}`);
      if (chunk) {
        const patchG = new THREE.PlaneGeometry(14, 16);
        chunk.ownedGeometries.push(patchG);
        const patch = new THREE.Mesh(patchG, roadPatchMat);
        patch.rotation.x = -Math.PI / 2;
        patch.position.set(x - chunk.centerX, getTerrainHeight(x, z) + 0.045, z - chunk.centerZ);
        chunk.group.add(patch);
      }
    },
    setWildlifeCrossing: (state) => {
      if (!state || !state.active) {
        wildlifeRoot.visible = false;
        return;
      }
      wildlifeRoot.visible = true;
      const gy = getTerrainHeight(state.x, state.z);
      wildlifeRoot.position.set(state.x - renderOriginX, gy, state.z - renderOriginZ);
      wildlifeRoot.rotation.y = state.heading;
      (Object.keys(wildlifeActors) as Array<'cattle' | 'spotted_deer' | 'elephant'>).forEach((k) => {
        const actor = wildlifeActors[k];
        actor.visible = k === state.species;
        if (actor.visible) {
          const legs = actor.userData.legs as THREE.Mesh[] | undefined;
          if (legs && legs.length === 4) {
            const swing = Math.sin(state.phase * 6.5) * 0.38;
            legs[0].rotation.x = swing;
            legs[3].rotation.x = swing;
            legs[1].rotation.x = -swing;
            legs[2].rotation.x = -swing;
          }
        }
      });
    },
    updatePassengers: (activeStopId: string, isBusStopped: boolean) => {
      const now = Date.now();
      const tSec = now * 0.001;
      activeStopTrackers.forEach((tracker) => {
        const isActive = tracker.stopId === activeStopId;
        if (isActive) {
          tracker.markerRing.visible = true;
          const mat = tracker.markerRing.material as THREE.MeshBasicMaterial;
          mat.color.setHex(0x10b981);
          mat.opacity = 0.5 + Math.sin(now * 0.005) * 0.3;
        } else {
          tracker.markerRing.visible = false;
        }

        if (isActive && isBusStopped) {
          tracker.passengers.forEach((char, idx) => {
            if (char.position.y > tracker.baseY[idx] - 2) {
              char.position.y -= 0.015;
              const limbs = char.userData.limbs as
                | { leftArm: THREE.Object3D; rightArm: THREE.Object3D; leftLeg: THREE.Object3D; rightLeg: THREE.Object3D }
                | undefined;
              const swing = Math.sin(now * 0.018 + idx) * 0.55;
              if (limbs) {
                limbs.leftArm.rotation.x = -swing;
                limbs.rightArm.rotation.x = swing;
                limbs.leftLeg.rotation.x = swing;
                limbs.rightLeg.rotation.x = -swing;
              } else {
                char.rotation.x = swing * 0.5;
              }
            }
          });
        } else {
          tracker.passengers.forEach((char, idx) => {
            char.rotation.z = Math.sin(now * 0.002 + idx * 1.4) * 0.025;
            const limbs = char.userData.limbs as
              | { leftArm: THREE.Object3D; rightArm: THREE.Object3D; leftLeg: THREE.Object3D; rightLeg: THREE.Object3D }
              | undefined;
            if (limbs) {
              const idle = Math.sin(tSec * 1.8 + idx) * 0.07;
              limbs.leftArm.rotation.x = idle;
              limbs.rightArm.rotation.x = -idle;
              limbs.leftLeg.rotation.x = 0;
              limbs.rightLeg.rotation.x = 0;
            }
          });
        }
      });

      // Animate sidewalk pedestrians strolling near city shops
      loadedChunks.forEach((chunk) => {
        for (let i = 0; i < chunk.walkers.length; i++) {
          const w = chunk.walkers[i];
          const phase = tSec * w.speed + w.phase;
          const posVal = w.origin + Math.sin(phase) * w.span;
          const dir = Math.cos(phase) >= 0 ? 0 : Math.PI;
          if (w.axis === 'z') {
            w.group.position.z = posVal;
            w.group.rotation.y = dir;
          } else {
            w.group.position.x = posVal;
            w.group.rotation.y = dir === 0 ? Math.PI / 2 : -Math.PI / 2;
          }
          const limbs = w.group.userData.limbs as
            | { leftArm: THREE.Object3D; rightArm: THREE.Object3D; leftLeg: THREE.Object3D; rightLeg: THREE.Object3D }
            | undefined;
          if (limbs) {
            const stride = Math.sin(phase * 4.5) * 0.48;
            limbs.leftLeg.rotation.x = stride;
            limbs.rightLeg.rotation.x = -stride;
            limbs.leftArm.rotation.x = -stride * 0.7;
            limbs.rightArm.rotation.x = stride * 0.7;
          }
        }
      });
    },
    setRenderOrigin: (ox: number, oz: number) => {
      renderOriginX = ox;
      renderOriginZ = oz;
      loadedChunks.forEach((chunk) => {
        chunk.group.position.set(chunk.centerX - renderOriginX, 0, chunk.centerZ - renderOriginZ);
      });
    },
    updateEnvironment: (
      timeSec: number,
      busX: number = -14394.8,
      busZ: number = -9900,
      viewRadius: number = 420,
      busY: number = 0
    ) => {
      skyDome.position.set(busX - renderOriginX, busY, busZ - renderOriginZ);
      cloudInst.position.set(busX - renderOriginX, busY, busZ - renderOriginZ);
      for (let i = 0; i < rotatingWindTurbines.length; i++) {
        rotatingWindTurbines[i].rotation.z = timeSec * 1.45 + i * 0.7;
      }
      for (let i = 0; i < cloudSpecs.length; i++) {
        const cs = cloudSpecs[i];
        const drift = ((cs.ox + timeSec * cs.speed + 950) % 1900) - 950;
        cloudDummy.position.set(drift, cs.oy, cs.oz);
        cloudDummy.scale.set(cs.sx, cs.sy, cs.sz);
        cloudDummy.updateMatrix();
        cloudInst.setMatrixAt(i, cloudDummy.matrix);
      }
      cloudInst.instanceMatrix.needsUpdate = true;

      // LOD distance culling on terminal interior benches/kiosks/signage (> 210m hides detailGroup)
      for (let i = 0; i < terminalDetailGroups.length; i++) {
        const td = terminalDetailGroups[i];
        const dx = td.wx - busX;
        const dz = td.wz - busZ;
        td.group.visible = dx * dx + dz * dz <= 210 * 210;
      }

      const loadRadius = Math.max(420, Math.min(820, viewRadius + 160));
      const movedFarEnough =
        Number.isNaN(lastChunkScanX) ||
        Math.abs(busX - lastChunkScanX) >= 32 ||
        Math.abs(busZ - lastChunkScanZ) >= 32 ||
        loadRadius !== lastChunkScanRadius;

      if (movedFarEnough) {
        lastChunkScanX = busX;
        lastChunkScanZ = busZ;
        lastChunkScanRadius = loadRadius;
        const unloadRadiusSq = (loadRadius + 380) ** 2;

        // 1. Unload distant chunks beyond hysteresis radius and release GPU memory
        const toUnload: string[] = [];
        loadedChunks.forEach((chunk, key) => {
          const dx = chunk.centerX - busX;
          const dz = chunk.centerZ - busZ;
          if (dx * dx + dz * dz > unloadRadiusSq) {
            toUnload.push(key);
          }
        });
        for (let i = 0; i < toUnload.length; i++) {
          unloadChunk(toUnload[i]);
        }

        // 2. Recompute missing chunks sorted closest-first
        missingChunkQueue = getMissingChunkCoords(busX, busZ, loadRadius);
      }

      // Stream in closest missing chunk (max 1 per frame to avoid stutter)
      while (missingChunkQueue.length > 0) {
        const next = missingChunkQueue.shift()!;
        if (!loadedChunks.has(`${next.cx}_${next.cz}`)) {
          buildChunk(next.cx, next.cz);
          break;
        }
      }

      // 3. Update traffic signals ONLY inside active chunks that actually contain intersections
      activeSignalChunks.forEach((chunk) => {
        for (let i = 0; i < chunk.signals.length; i++) {
          const sig = chunk.signals[i];
          const state = getSignalState(sig.ix, sig.iz, timeSec);
          sig.nsGreen.emissiveIntensity = state.ns === 'green' ? 2.5 : 0.05;
          sig.nsAmber.emissiveIntensity = state.ns === 'amber' ? 2.5 : 0.05;
          sig.nsRed.emissiveIntensity = state.ns === 'red' ? 2.5 : 0.05;
          sig.ewGreen.emissiveIntensity = state.ew === 'green' ? 2.5 : 0.05;
          sig.ewAmber.emissiveIntensity = state.ew === 'amber' ? 2.5 : 0.05;
          sig.ewRed.emissiveIntensity = state.ew === 'red' ? 2.5 : 0.05;
        }
      });

      // 4. Animate active Railway Crossing barriers, flashing warning lamps, and passing trains
      activeRailChunks.forEach((chunk) => {
        for (let i = 0; i < chunk.railCrossings.length; i++) {
          const rc = chunk.railCrossings[i];
          const railState = getRailCrossingState(rc.facId, timeSec);
          const armAngle = -1.25 + railState.barrierClosedRatio * 1.25;
          for (let a = 0; a < rc.arms.length; a++) {
            rc.arms[a].rotation.x = armAngle;
          }
          const flash = Math.sin(timeSec * 9.0) > 0;
          if (railState.phase === 'open') {
            rc.redMats[0].emissiveIntensity = 0.08;
            rc.redMats[1].emissiveIntensity = 0.08;
          } else {
            rc.redMats[0].emissiveIntensity = flash ? 3.2 : 0.2;
            rc.redMats[1].emissiveIntensity = !flash ? 3.2 : 0.2;
          }
          rc.trainGroup.visible = railState.phase === 'closed';
          if (railState.phase === 'closed') {
            rc.trainGroup.position.z = railState.trainProgress * 36;
          }
        }
      });

      // 5. Animate coastal lighthouse beacons, bobbing harbour boats, underpass trains & flowing water shaders
      geoShaders.updateUniforms(
        timeSec,
        currentWaterRainLevel,
        currentWaterIsNight,
        currentWaterSunHex,
        currentWaterFogHex,
        currentWaterIsTwilight
      );
      const dtVeg = lastVegTimeSec > 0 ? Math.max(0.001, Math.min(0.08, timeSec - lastVegTimeSec)) : 0.016;
      lastVegTimeSec = timeSec;
      vegetationPool.updateAtmosphereState({
        timeSec,
        season: currentSeason,
        weather: currentVegWeather,
        rainIntensity: currentWaterRainLevel,
        wetness: currentVegWetness,
        postRainBloom: currentVegPostRainBloom,
        fogIntensity: currentVegFog,
        isNight: currentWaterIsNight,
      });

      let localForestDensity = 0.22;
      loadedChunks.forEach((chunk) => {
        for (let i = 0; i < chunk.lighthouses.length; i++) {
          chunk.lighthouses[i].rotation.y = timeSec * 0.85;
        }
        for (let i = 0; i < chunk.bobbingBoats.length; i++) {
          const b = chunk.bobbingBoats[i];
          b.obj.position.y = b.baseY + Math.sin(timeSec * 1.9 + b.phase) * 0.14;
          b.obj.rotation.z = Math.sin(timeSec * 1.4 + b.phase) * 0.04;
        }
        for (let i = 0; i < chunk.underpassTrains.length; i++) {
          const ut = chunk.underpassTrains[i];
          const cycle = ((timeSec * 0.14 + ut.phase) % 1.0) * 2 - 1;
          ut.group.position.x = cycle * ut.spanM;
        }
        if (chunk.vegetation) {
          updateVegetationChunkLOD(chunk.vegetation, busX, busZ, vegQualityCfg);
          const dx = chunk.centerX - busX;
          const dz = chunk.centerZ - busZ;
          if (dx * dx + dz * dz <= 320 * 320) {
            localForestDensity = Math.max(localForestDensity, 0.25 + chunk.vegetation.forestDensityScore * 0.75);
          }
        }
      });

      const leavesEnabled =
        vegQualityCfg.particleEffects &&
        vegQualityCfg.quality !== 'low' &&
        (localForestDensity > 0.38 || currentSeason === 'monsoon' || currentVegWeather === 'thunderstorm');
      fallingLeaves.update(
        dtVeg,
        timeSec,
        busX,
        busY,
        busZ,
        renderOriginX,
        renderOriginZ,
        leavesEnabled,
        localForestDensity * (currentSeason === 'monsoon' ? 1.0 : 0.7),
        vegetationPool.uniforms.uWindDir.value.x,
        vegetationPool.uniforms.uWindDir.value.y
      );
    },
    setAtmosphere: (timeOfDay: TimeOfDayId, weather: WeatherId, isNight: boolean) => {
      const oldTex = skyDomeMat.map;
      skyDomeMat.map = createSkyDomeTexture(timeOfDay, weather);
      skyDomeMat.needsUpdate = true;
      if (oldTex) oldTex.dispose();

      const isRain = weather === 'rain' || weather === 'thunderstorm';
      const isStorm = weather === 'thunderstorm';
      const isFog = weather === 'fog';
      const isCloudy = weather === 'cloudy';
      currentWaterRainLevel = isStorm ? 1.0 : isRain ? 0.75 : 0;
      currentWaterIsNight = isNight;
      currentWaterIsTwilight = timeOfDay === 'sunset' || timeOfDay === 'sunrise';
      currentWaterSunHex = timeOfDay === 'sunset' ? 0xf97316 : timeOfDay === 'sunrise' ? 0xfbbf24 : 0xfffbeb;
      currentWaterFogHex = isNight ? 0x0b1120 : timeOfDay === 'sunset' ? 0xc2410c : isRain ? 0x475569 : 0xcbd5e1;

      const targetRoughness = isStorm ? 0.08 : isRain ? 0.10 : isFog ? 0.48 : isCloudy ? 0.62 : 0.84;
      const targetMetal = isStorm ? 0.22 : isRain ? 0.18 : 0.08;
      const targetEnv = (isStorm ? 2.45 : isRain ? 2.15 : isFog ? 1.15 : isCloudy ? 0.92 : 0.72) * roadEnvQualityScale;
      const roadTint = isStorm ? 0x0f141c : isRain ? 0x181a1f : isFog ? 0x334155 : isCloudy ? 0x94a3b8 : 0xffffff;
      roadMaterials.forEach((rm) => {
        rm.roughness = targetRoughness;
        rm.metalness = targetMetal;
        rm.envMapIntensity = targetEnv;
        rm.color.setHex(roadTint);
      });

      const isTwilight = timeOfDay === 'sunset' || timeOfDay === 'sunrise';
      currentWindowGlow = isNight
        ? timeOfDay === 'midnight'
          ? 1.35
          : 1.18
        : timeOfDay === 'sunset'
          ? 0.58
          : timeOfDay === 'sunrise'
            ? 0.38
            : isRain || isFog
              ? 0.54
              : 0.05;
      buildingMaterials.forEach((bm) => {
        bm.emissiveIntensity = currentWindowGlow;
      });

      const lampOn = isNight || isRain || isFog || isTwilight;
      sharedLampBulbMat.emissiveIntensity = lampOn ? (timeOfDay === 'sunrise' ? 1.45 : 2.55) : 0.15;
      poolMat.opacity = isNight ? 0.58 : isRain ? 0.36 : timeOfDay === 'sunset' ? 0.24 : 0.0;
    },
    updateWetnessAndMist: (
      roadWetness: number,
      mistIntensity: number,
      rainIntensity: number,
      timeOfDay: TimeOfDayId,
      isNight: boolean
    ) => {
      const wet = Math.max(0, Math.min(1, roadWetness));
      const mist = Math.max(0, Math.min(1, mistIntensity));
      const rain = Math.max(0, Math.min(1, rainIntensity));
      currentWaterRainLevel = rain;
      currentWaterIsNight = isNight;
      currentWaterIsTwilight = timeOfDay === 'sunset' || timeOfDay === 'sunrise';

      const targetRoughness = 0.84 - mist * 0.22 - wet * 0.74;
      const targetMetal = 0.08 + wet * 0.14;
      const targetEnv = (0.72 + mist * 0.35 + wet * 1.68) * roadEnvQualityScale;
      roadColorScratch
        .copy(dryRoadColor)
        .lerp(mistRoadColor, mist * 0.72)
        .lerp(wetRoadColor, wet);
      for (let i = 0; i < roadMaterials.length; i++) {
        const rm = roadMaterials[i];
        rm.roughness = Math.max(0.08, targetRoughness);
        rm.metalness = targetMetal;
        rm.envMapIntensity = targetEnv;
        rm.color.copy(roadColorScratch);
      }

      const weatherGlow = Math.max(rain * 0.45, mist * 0.4);
      const isTwilight = timeOfDay === 'sunset' || timeOfDay === 'sunrise';
      currentWindowGlow = isNight
        ? timeOfDay === 'midnight'
          ? 1.3
          : 1.15
        : timeOfDay === 'sunset'
          ? Math.max(0.55, weatherGlow)
          : timeOfDay === 'sunrise'
            ? Math.max(0.35, weatherGlow)
            : Math.max(0.05, weatherGlow);
      for (let i = 0; i < buildingMaterials.length; i++) {
        buildingMaterials[i].emissiveIntensity = currentWindowGlow;
      }

      const lampLevel = isNight || timeOfDay === 'sunset'
        ? 1
        : timeOfDay === 'sunrise'
          ? Math.max(0.45, rain * 1.2)
          : Math.min(1, rain * 1.4 + mist * 1.1);
      sharedLampBulbMat.emissiveIntensity = 0.15 + lampLevel * 2.25;
      poolMat.opacity = isNight ? 0.55 : rain * 0.32;

      cloudTintScratch.copy(
        isNight ? cloudNightCol : isTwilight ? cloudSunsetCol : cloudSunnyCol
      );
      cloudTintScratch.lerp(cloudRainCol, Math.min(1, rain * 0.9 + mist * 0.45));
      cloudMat.color.copy(cloudTintScratch);
      cloudMat.opacity = isNight ? 0.38 : 0.62 + rain * 0.24;
      currentVegWetness = wet;
      currentVegFog = mist;
    },
    dispose: () => {
      const allKeys = Array.from(loadedChunks.keys());
      for (const k of allKeys) unloadChunk(k);

      scene.remove(skyDome);
      scene.remove(cloudInst);
      scene.remove(wildlifeRoot);
      fallingLeaves.dispose();
      vegetationPool.dispose();
      geoShaders.dispose();
      if (skyDomeMat.map) skyDomeMat.map.dispose();
      sharedGeoms.forEach((g) => g.dispose());
      sharedMats.forEach((m) => m.dispose());
      sharedTexs.forEach((t) => t.dispose());
      sharedGeoms.clear();
      sharedMats.clear();
      sharedTexs.clear();
    },
  };
}
