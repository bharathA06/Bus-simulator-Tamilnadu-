import * as THREE from 'three';
import {
  COASTAL_ZONES,
  DAMS_AND_RESERVOIRS,
  ELEVATED_STRUCTURES,
  PEDESTRIAN_FOOTBRIDGES,
  RIVERS_AND_CANALS,
  TUNNEL_STRUCTURES,
  UNDERPASS_STRUCTURES,
  getGroundTerrainHeight,
  getTerrainHeight,
} from './constants';
import {
  CoastalZoneSpec,
  DamReservoirSpec,
  ElevatedStructureSpec,
  TunnelStructureSpec,
  UnderpassStructureSpec,
  getDrivableStructureAt,
  getShorelineCoord,
} from './worldGeography';

export interface InfraCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  kind?: 'building' | 'barrier' | 'tree' | 'terminal';
}

export interface GeographyShaders {
  riverWaterMat: THREE.ShaderMaterial;
  canalWaterMat: THREE.ShaderMaterial;
  oceanWaterMat: THREE.ShaderMaterial;
  spillwayWaterMat: THREE.ShaderMaterial;
  updateUniforms: (
    timeSec: number,
    rainLevel: number,
    isNight: boolean,
    sunColorHex: number,
    fogColorHex: number,
    isTwilight: boolean
  ) => void;
  dispose: () => void;
}

export function createGeographyShaderMaterials(isSoftwareGl: boolean): GeographyShaders {
  const sharedTime = { value: 0 };
  const sharedRain = { value: 0 };
  const sharedNight = { value: 0 };
  const sharedSunColor = { value: new THREE.Color(0xfffbeb) };
  const sharedFogColor = { value: new THREE.Color(0xcbd5e1) };
  const sharedTwilight = { value: 0 };

  const riverVert = /* glsl */ `
    uniform float uTime;
    uniform float uWaveAmp;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec3 pos = position;
      vec4 worldPos = modelMatrix * vec4(pos, 1.0);
      float ripple = sin(worldPos.x * 0.24 + uTime * 2.1) * cos(worldPos.z * 0.22 - uTime * 1.7) * uWaveAmp;
      worldPos.y += ripple;
      vWorldPos = worldPos.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;

  const riverFrag = /* glsl */ `
    uniform float uTime;
    uniform float uRain;
    uniform float uNight;
    uniform float uTwilight;
    uniform float uFlowSpeed;
    uniform vec3 uShallowCol;
    uniform vec3 uDeepCol;
    uniform vec3 uSunColor;
    uniform vec3 uFogColor;
    uniform float uSimpleMode;
    varying vec2 vUv;
    varying vec3 vWorldPos;

    void main() {
      float edgeDist = min(vUv.x, 1.0 - vUv.x);
      float depthMix = smoothstep(0.0, 0.26, edgeDist);
      vec3 baseCol = mix(uShallowCol, uDeepCol, depthMix);

      float flowCoord = vUv.y * 8.0 - uTime * uFlowSpeed;
      float streak1 = sin(flowCoord * 3.1 + sin(vUv.x * 18.0)) * 0.5 + 0.5;
      float streak2 = cos(flowCoord * 5.7 - vUv.x * 24.0 + uTime * 0.8) * 0.5 + 0.5;
      float rippleMask = streak1 * streak2;

      // Fresnel sky glint
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 2.8);

      // Shoreline / bank foam
      float bankFoam = (1.0 - smoothstep(0.0, 0.085, edgeDist)) * (0.45 + 0.55 * sin(vUv.y * 28.0 - uTime * 3.4));
      float rainSparkle = uRain * smoothstep(0.75, 0.98, sin(vWorldPos.x * 2.7 + uTime * 11.0) * cos(vWorldPos.z * 2.9 - uTime * 9.0));

      vec3 skyTint = mix(vec3(0.58, 0.82, 0.96), vec3(0.08, 0.14, 0.28), uNight);
      skyTint = mix(skyTint, uSunColor * 0.9, uTwilight * 0.65);

      vec3 col = baseCol;
      if (uSimpleMode < 0.5) {
        col += vec3(0.05, 0.11, 0.14) * rippleMask;
        col = mix(col, skyTint, clamp(fresnel * 0.68, 0.0, 0.72));
        col = mix(col, vec3(0.88, 0.95, 0.98), clamp(bankFoam * 0.58 + rainSparkle * 0.35, 0.0, 0.78));
      } else {
        col = mix(col, skyTint, 0.28);
        col = mix(col, vec3(0.85, 0.93, 0.97), clamp(bankFoam * 0.45, 0.0, 0.6));
      }

      col *= mix(1.0, 0.36, uNight);
      float camDist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(camDist * 0.0014, 2.0));
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.92));

      gl_FragColor = vec4(col, 0.9);
    }
  `;

  const oceanVert = /* glsl */ `
    uniform float uTime;
    uniform float uSimpleMode;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying float vWaveCrest;

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      float w1 = sin(worldPos.x * 0.065 + uTime * 1.45) * 0.15;
      float w2 = cos(worldPos.z * 0.055 - uTime * 1.15) * 0.12;
      float w3 = sin((worldPos.x + worldPos.z) * 0.11 + uTime * 2.1) * 0.06;
      float h = uSimpleMode > 0.5 ? (w1 * 0.6) : (w1 + w2 + w3);
      worldPos.y += h;
      vWaveCrest = clamp((h + 0.12) * 2.1, 0.0, 1.0);
      vWorldPos = worldPos.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;

  const oceanFrag = /* glsl */ `
    uniform float uTime;
    uniform float uRain;
    uniform float uNight;
    uniform float uTwilight;
    uniform vec3 uSunColor;
    uniform vec3 uFogColor;
    uniform float uSimpleMode;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying float vWaveCrest;

    void main() {
      vec3 deepSea = vec3(0.03, 0.25, 0.45);
      vec3 shallowSea = vec3(0.06, 0.56, 0.64);
      float shoreBand = smoothstep(0.0, 0.22, min(vUv.x, 1.0 - vUv.x));
      vec3 baseCol = mix(shallowSea, deepSea, shoreBand);

      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);

      float swellPattern = sin(vWorldPos.x * 0.14 - uTime * 2.2) * cos(vWorldPos.z * 0.12 + uTime * 1.6);
      float crestFoam = smoothstep(0.62, 0.96, vWaveCrest * 0.72 + swellPattern * 0.35);
      float surfLine = (1.0 - smoothstep(0.0, 0.075, vUv.x)) * (0.5 + 0.5 * sin(vUv.x * 95.0 - uTime * 3.2));

      vec3 skyCol = mix(vec3(0.45, 0.76, 0.96), vec3(0.05, 0.1, 0.22), uNight);
      skyCol = mix(skyCol, uSunColor, uTwilight * 0.78);

      vec3 col = baseCol;
      if (uSimpleMode < 0.5) {
        col = mix(col, skyCol, clamp(fresnel * 0.72, 0.0, 0.78));
        col += uSunColor * pow(max(0.0, swellPattern), 4.0) * (0.14 + uTwilight * 0.32);
        col = mix(col, vec3(0.92, 0.97, 1.0), clamp(crestFoam * 0.42 + surfLine * 0.75 + uRain * 0.1, 0.0, 0.85));
      } else {
        col = mix(col, skyCol, 0.32);
        col = mix(col, vec3(0.9, 0.96, 1.0), clamp(surfLine * 0.6, 0.0, 0.65));
      }

      col *= mix(1.0, 0.34, uNight);
      float camDist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(camDist * 0.0012, 2.0));
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.94));

      gl_FragColor = vec4(col, 0.92);
    }
  `;

  const spillwayFrag = /* glsl */ `
    uniform float uTime;
    uniform float uNight;
    uniform vec3 uFogColor;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    void main() {
      float rush = sin(vUv.y * 26.0 + uTime * 11.5) * 0.5 + 0.5;
      float streak = cos(vUv.x * 38.0 + sin(vUv.y * 12.0 + uTime * 6.0)) * 0.5 + 0.5;
      float foam = clamp(rush * 0.6 + streak * 0.55 + (1.0 - vUv.y) * 0.38, 0.0, 1.0);
      vec3 col = mix(vec3(0.14, 0.58, 0.72), vec3(0.93, 0.98, 1.0), foam);
      col *= mix(1.0, 0.42, uNight);
      float camDist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(camDist * 0.0014, 2.0));
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.9));
      gl_FragColor = vec4(col, 0.92);
    }
  `;

  const makeWaterMat = (vert: string, frag: string, shallow: number, deep: number, flowSpeed: number, waveAmp: number) =>
    new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: sharedTime,
        uRain: sharedRain,
        uNight: sharedNight,
        uTwilight: sharedTwilight,
        uSunColor: sharedSunColor,
        uFogColor: sharedFogColor,
        uFlowSpeed: { value: flowSpeed },
        uWaveAmp: { value: waveAmp },
        uShallowCol: { value: new THREE.Color(shallow) },
        uDeepCol: { value: new THREE.Color(deep) },
        uSimpleMode: { value: isSoftwareGl ? 1.0 : 0.0 },
      },
    });

  const riverWaterMat = makeWaterMat(riverVert, riverFrag, 0x16808a, 0x0a4261, 1.15, 0.04);
  const canalWaterMat = makeWaterMat(riverVert, riverFrag, 0x1e8f75, 0x0e5b52, 0.85, 0.025);
  const oceanWaterMat = makeWaterMat(oceanVert, oceanFrag, 0x0ea5a9, 0x063f6b, 1.4, 0.15);
  const spillwayWaterMat = makeWaterMat(riverVert, spillwayFrag, 0x38bdf8, 0xe0f2fe, 2.6, 0.08);

  return {
    riverWaterMat,
    canalWaterMat,
    oceanWaterMat,
    spillwayWaterMat,
    updateUniforms: (timeSec, rainLevel, isNight, sunColorHex, fogColorHex, isTwilight) => {
      sharedTime.value = timeSec;
      sharedRain.value = rainLevel;
      sharedNight.value = isNight ? 1.0 : 0.0;
      sharedTwilight.value = isTwilight ? 1.0 : 0.0;
      sharedSunColor.value.setHex(sunColorHex);
      sharedFogColor.value.setHex(fogColorHex);
    },
    dispose: () => {
      riverWaterMat.dispose();
      canalWaterMat.dispose();
      oceanWaterMat.dispose();
      spillwayWaterMat.dispose();
    },
  };
}

export interface ChunkGeoAssets {
  concreteMat: THREE.Material;
  asphaltMat: THREE.Material;
  steelMat: THREE.Material;
  guardrailMat: THREE.Material;
  postMat: THREE.Material;
  stoneMat: THREE.Material;
  sandMat: THREE.Material;
  lampBulbMat: THREE.Material;
  lampPoolMat: THREE.Material;
  cableMat: THREE.Material;
  rockMat: THREE.Material;
  hazardMat: THREE.Material;
  railWoodMat: THREE.Material;
  railSteelMat: THREE.Material;
  shaders: GeographyShaders;
}

export interface ChunkInfraBuildOutput {
  colliders: InfraCollider[];
  rotatingLighthouses: THREE.Object3D[];
  bobbingBoats: Array<{ obj: THREE.Object3D; baseY: number; phase: number }>;
  tunnelTrainUnits: Array<{ group: THREE.Group; spanM: number; phase: number }>;
}

/**
 * Populates a 360m world chunk with realistic rivers, canals, ocean waves/beaches,
 * harbours/lighthouses, dams/reservoirs, segmented bridges, multi-level flyovers,
 * underpasses, rock-cut mountain tunnels, and pedestrian footbridges.
 */
export function populateChunkGeographyAndInfrastructure(
  group: THREE.Group,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  centerX: number,
  centerZ: number,
  assets: ChunkGeoAssets,
  ownedGeometries: THREE.BufferGeometry[],
  ownedMaterials: THREE.Material[],
  ownedTextures: THREE.Texture[]
): ChunkInfraBuildOutput {
  const out: ChunkInfraBuildOutput = {
    colliders: [],
    rotatingLighthouses: [],
    bobbingBoats: [],
    tunnelTrainUnits: [],
  };

  // =========================================================================
  // 1. RIVERS & IRRIGATION CANALS (flowing ribbons + stone/concrete banks)
  // =========================================================================
  for (let rIdx = 0; rIdx < RIVERS_AND_CANALS.length; rIdx++) {
    const ch = RIVERS_AND_CANALS[rIdx];
    const pts = ch.points;
    const halfW = ch.widthM * 0.5;
    const pad = halfW + 40;

    let chMinX = Infinity;
    let chMaxX = -Infinity;
    let chMinZ = Infinity;
    let chMaxZ = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].x < chMinX) chMinX = pts[i].x;
      if (pts[i].x > chMaxX) chMaxX = pts[i].x;
      if (pts[i].z < chMinZ) chMinZ = pts[i].z;
      if (pts[i].z > chMaxZ) chMaxZ = pts[i].z;
    }
    if (chMaxX < minX - pad || chMinX > maxX + pad || chMaxZ < minZ - pad || chMinZ > maxZ + pad) {
      continue;
    }

    const wPos: number[] = [];
    const wUv: number[] = [];
    const wIdx: number[] = [];
    let vCur = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segMinX = Math.min(a.x, b.x) - pad;
      const segMaxX = Math.max(a.x, b.x) + pad;
      const segMinZ = Math.min(a.z, b.z) - pad;
      const segMaxZ = Math.max(a.z, b.z) + pad;
      if (segMaxX < minX || segMinX > maxX || segMaxZ < minZ || segMinZ > maxZ) continue;

      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      if (segLen < 1) continue;
      const steps = Math.max(2, Math.ceil(segLen / 45));
      const tx = (b.x - a.x) / segLen;
      const tz = (b.z - a.z) / segLen;
      const nx = tz;
      const nz = -tx;
      const yaw = Math.atan2(tx, tz);
      let prevBase = -1;

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const mx = a.x + (b.x - a.x) * t;
        const mz = a.z + (b.z - a.z) * t;
        if (mx < minX - 75 || mx > maxX + 75 || mz < minZ - 75 || mz > maxZ + 75) {
          prevBase = -1;
          continue;
        }
        const lx = mx - nx * halfW;
        const lz = mz - nz * halfW;
        const rx = mx + nx * halfW;
        const rz = mz + nz * halfW;
        wPos.push(lx - centerX, ch.waterY, lz - centerZ, rx - centerX, ch.waterY, rz - centerZ);
        wUv.push(0, (t * segLen) / 26, 1, (t * segLen) / 26);
        const cur = vCur;
        vCur += 2;
        if (prevBase >= 0) {
          wIdx.push(prevBase, cur, prevBase + 1, prevBase + 1, cur, cur + 1);
        }
        prevBase = cur;

        // Place river/canal embankments & rocks outside road crossings
        if (s < steps && mx >= minX && mx < maxX && mz >= minZ && mz < maxZ) {
          const nearBridgeDeck = getDrivableStructureAt(mx, mz, ch.waterY, undefined).onStructure;
          if (!nearBridgeDeck) {
            const bankLen = Math.min(48, segLen / steps + 2);
            if (ch.embankmentStyle !== 'natural') {
              const wallG = new THREE.BoxGeometry(1.1, 1.35, bankLen);
              ownedGeometries.push(wallG);
              const wallMat = ch.embankmentStyle === 'urban_concrete' ? assets.concreteMat : assets.stoneMat;
              for (const side of [-1, 1]) {
                const bx = mx + nx * side * (halfW + 0.5);
                const bz = mz + nz * side * (halfW + 0.5);
                const wall = new THREE.Mesh(wallG, wallMat);
                wall.position.set(bx - centerX, ch.waterY + 0.35, bz - centerZ);
                wall.rotation.y = yaw;
                group.add(wall);
              }
            } else {
              // Natural riverside granite boulders
              const rockG = new THREE.DodecahedronGeometry(1.4, 0);
              ownedGeometries.push(rockG);
              const side = s % 2 === 0 ? 1 : -1;
              const bx = mx + nx * side * (halfW + 1.1);
              const bz = mz + nz * side * (halfW + 1.1);
              const boulder = new THREE.Mesh(rockG, assets.rockMat);
              boulder.position.set(bx - centerX, ch.waterY + 0.2, bz - centerZ);
              boulder.scale.set(1.5, 0.72, 1.3);
              boulder.rotation.y = (s * 1.1) % Math.PI;
              group.add(boulder);
            }
          }
        }
      }
    }

    if (wIdx.length > 0) {
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
      wg.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
      wg.setIndex(wIdx);
      wg.computeVertexNormals();
      ownedGeometries.push(wg);
      const wm = new THREE.Mesh(
        wg,
        ch.kind === 'canal' ? assets.shaders.canalWaterMat : assets.shaders.riverWaterMat
      );
      group.add(wm);
    }
  }

  // =========================================================================
  // 2. COASTAL OCEAN WAVES, SANDY BEACHES, HARBOURS & LIGHTHOUSES
  // =========================================================================
  for (let cIdx = 0; cIdx < COASTAL_ZONES.length; cIdx++) {
    const czZone = COASTAL_ZONES[cIdx];
    if (
      maxX < czZone.minX - 240 ||
      minX > czZone.maxX + 240 ||
      maxZ < czZone.minZ - 240 ||
      minZ > czZone.maxZ + 240
    ) {
      continue;
    }

    const oceanPlane = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, 20, 20);
    ownedGeometries.push(oceanPlane);
    const uvAttr = oceanPlane.attributes.uv as THREE.BufferAttribute;
    const posAttr = oceanPlane.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const wx = centerX + posAttr.getX(i);
      const wz = centerZ - posAttr.getY(i);
      let shoreFactor = 0.5;
      if (czZone.mode === 'east_coast') {
        const shX = getShorelineCoord(czZone, wz);
        shoreFactor = Math.max(0, Math.min(1, (wx - shX) / 360));
      } else if (czZone.mode === 'south_tip') {
        const shZ = getShorelineCoord(czZone, wx);
        shoreFactor = Math.max(0, Math.min(1, (wz - shZ) / 320));
      } else {
        const wSh = getShorelineCoord(czZone, wz);
        const eSh = wSh + 2780;
        shoreFactor = Math.max(0, Math.min(1, Math.min(wx - wSh, eSh - wx) / 360));
      }
      uvAttr.setXY(i, shoreFactor, (wx + wz) * 0.015);
    }
    const oceanMesh = new THREE.Mesh(oceanMeshGeom(oceanPlane), assets.shaders.oceanWaterMat);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(0, czZone.waterY, 0);
    group.add(oceanMesh);

    // Coastal Harbour, Pier, Fishing Boats & Rotating Lighthouse
    if (
      czZone.lighthouseX !== undefined &&
      czZone.lighthouseZ !== undefined &&
      czZone.lighthouseX >= minX &&
      czZone.lighthouseX < maxX &&
      czZone.lighthouseZ >= minZ &&
      czZone.lighthouseZ < maxZ
    ) {
      const lh = buildLighthouseTower(ownedGeometries, ownedMaterials, assets);
      const lgy = Math.max(0.5, getGroundTerrainHeight(czZone.lighthouseX, czZone.lighthouseZ));
      lh.group.position.set(czZone.lighthouseX - centerX, lgy, czZone.lighthouseZ - centerZ);
      group.add(lh.group);
      out.rotatingLighthouses.push(lh.beaconHead);
      out.colliders.push({
        minX: czZone.lighthouseX - 3.6,
        maxX: czZone.lighthouseX + 3.6,
        minZ: czZone.lighthouseZ - 3.6,
        maxZ: czZone.lighthouseZ + 3.6,
        kind: 'building',
      });
    }

    if (
      czZone.harbourX !== undefined &&
      czZone.harbourZ !== undefined &&
      czZone.harbourX >= minX &&
      czZone.harbourX < maxX &&
      czZone.harbourZ >= minZ &&
      czZone.harbourZ < maxZ
    ) {
      const hGroup = new THREE.Group();
      const hgy = Math.max(0.4, getGroundTerrainHeight(czZone.harbourX, czZone.harbourZ));
      hGroup.position.set(czZone.harbourX - centerX, hgy, czZone.harbourZ - centerZ);

      const jettyG = new THREE.BoxGeometry(28, 1.4, 7.5);
      const bollardG = new THREE.CylinderGeometry(0.22, 0.26, 0.9, 8);
      ownedGeometries.push(jettyG, bollardG);
      const jetty = new THREE.Mesh(jettyG, assets.concreteMat);
      jetty.position.set(10, 0.2, 0);
      hGroup.add(jetty);
      for (let b = -2; b <= 2; b++) {
        const bol = new THREE.Mesh(bollardG, assets.hazardMat);
        bol.position.set(4 + b * 5.2, 1.2, 3.1);
        hGroup.add(bol);
      }

      // Docked Tamil coastal wooden fishing boats (Vallam / Trawlers)
      for (let bt = 0; bt < 3; bt++) {
        const boat = createCoastalFishingBoat(bt, ownedGeometries, ownedMaterials);
        const bx = 6 + bt * 9.5;
        const bz = bt % 2 === 0 ? 7.8 : -7.8;
        boat.position.set(bx, czZone.waterY - hgy + 0.15, bz);
        boat.rotation.y = bt * 0.45 + 0.2;
        hGroup.add(boat);
        out.bobbingBoats.push({
          obj: boat,
          baseY: czZone.waterY - hgy + 0.15,
          phase: bt * 1.9,
        });
      }
      group.add(hGroup);
    }
  }

  // =========================================================================
  // 3. DAMS & IRRIGATION RESERVOIRS (Aliyar Dam, Vaigai Basin)
  // =========================================================================
  for (let dIdx = 0; dIdx < DAMS_AND_RESERVOIRS.length; dIdx++) {
    const dam = DAMS_AND_RESERVOIRS[dIdx];
    const damPad = Math.max(dam.reservoirRadiusX, dam.reservoirRadiusZ) + 120;
    if (
      maxX < dam.reservoirCenterX - damPad ||
      minX > dam.reservoirCenterX + damPad ||
      maxZ < dam.reservoirCenterZ - damPad ||
      minZ > dam.reservoirCenterZ + damPad
    ) {
      continue;
    }

    // Reservoir elevated water surface (centered at reservoirCenter when in chunk)
    if (
      dam.reservoirCenterX >= minX - 240 &&
      dam.reservoirCenterX <= maxX + 240 &&
      dam.reservoirCenterZ >= minZ - 240 &&
      dam.reservoirCenterZ <= maxZ + 240
    ) {
      const resKey = `${dam.id}_res`;
      if (!group.getObjectByName(resKey)) {
        const resGeom = new THREE.CircleGeometry(1, 32);
        resGeom.rotateX(-Math.PI / 2);
        ownedGeometries.push(resGeom);
        const resMesh = new THREE.Mesh(resGeom, assets.shaders.riverWaterMat);
        resMesh.name = resKey;
        resMesh.position.set(dam.reservoirCenterX - centerX, dam.waterY, dam.reservoirCenterZ - centerZ);
        resMesh.scale.set(dam.reservoirRadiusX * 0.94, 1, dam.reservoirRadiusZ * 0.94);
        group.add(resMesh);
      }
    }

    // Concrete Gravity Dam Wall, Spillway Gates & Cascading Foam Chutes
    if (dam.x >= minX && dam.x < maxX && dam.z >= minZ && dam.z < maxZ) {
      const damGroup = buildDamStructure(dam, ownedGeometries, ownedMaterials, ownedTextures, assets);
      const baseY = getGroundTerrainHeight(dam.x, dam.z);
      damGroup.position.set(dam.x - centerX, baseY - 1.2, dam.z - centerZ);
      damGroup.rotation.y = dam.rotY;
      group.add(damGroup);

      // Viewpoint turnout apron & warning barrier adjacent to highway
      const vpY = getTerrainHeight(dam.viewpointX, dam.viewpointZ);
      const vpGeom = new THREE.BoxGeometry(16, 0.25, 22);
      ownedGeometries.push(vpGeom);
      const vpDeck = new THREE.Mesh(vpGeom, assets.asphaltMat);
      vpDeck.position.set(dam.viewpointX - centerX, vpY + 0.05, dam.viewpointZ - centerZ);
      vpDeck.rotation.y = dam.rotY;
      group.add(vpDeck);
    }
  }

  // =========================================================================
  // 4. BRIDGES, HIGHWAY FLYOVERS & APPROACH RAMPS (Segmented per Chunk!)
  // =========================================================================
  for (let sIdx = 0; sIdx < ELEVATED_STRUCTURES.length; sIdx++) {
    const st = ELEVATED_STRUCTURES[sIdx];
    const totalHalf = st.halfSpanM + st.rampLengthM;
    const bound = totalHalf + st.deckWidthM + 32;
    if (
      maxX < st.centerX - bound ||
      minX > st.centerX + bound ||
      maxZ < st.centerZ - bound ||
      minZ > st.centerZ + bound
    ) {
      continue;
    }

    buildSegmentedElevatedStructure(
      st,
      group,
      minX,
      maxX,
      minZ,
      maxZ,
      centerX,
      centerZ,
      assets,
      ownedGeometries,
      ownedMaterials,
      ownedTextures,
      out.colliders
    );
  }

  // =========================================================================
  // 5. RAILWAY & HIGHWAY UNDERPASSES (Lanka Corner, Madukkarai)
  // =========================================================================
  for (let uIdx = 0; uIdx < UNDERPASS_STRUCTURES.length; uIdx++) {
    const up = UNDERPASS_STRUCTURES[uIdx];
    if (up.centerX >= minX && up.centerX < maxX && up.centerZ >= minZ && up.centerZ < maxZ) {
      const built = buildUnderpassUnit(up, assets, ownedGeometries, ownedMaterials, ownedTextures);
      const groundAtUnderpass = getGroundTerrainHeight(up.centerX, up.centerZ);
      built.group.position.set(up.centerX - centerX, groundAtUnderpass, up.centerZ - centerZ);
      built.group.rotation.y = up.roadRotY;
      group.add(built.group);
      if (built.trainUnit) {
        out.tunnelTrainUnits.push(built.trainUnit);
      }

      // Retaining walls alongside sunken underpass road
      const cosR = Math.cos(up.roadRotY);
      const sinR = Math.sin(up.roadRotY);
      const latOff = up.roadWidthM * 0.5 + 1.0;
      for (const side of [-1, 1]) {
        const wx = up.centerX + cosR * side * latOff;
        const wz = up.centerZ - sinR * side * latOff;
        out.colliders.push({
          minX: wx - (Math.abs(cosR) * 1.0 + Math.abs(sinR) * up.halfLenM * 0.6),
          maxX: wx + (Math.abs(cosR) * 1.0 + Math.abs(sinR) * up.halfLenM * 0.6),
          minZ: wz - (Math.abs(sinR) * 1.0 + Math.abs(cosR) * up.halfLenM * 0.6),
          maxZ: wz + (Math.abs(sinR) * 1.0 + Math.abs(cosR) * up.halfLenM * 0.6),
          kind: 'barrier',
        });
      }
    }
  }

  // =========================================================================
  // 6. ROCK-CUT MOUNTAIN GHAT TUNNELS
  // =========================================================================
  for (let tIdx = 0; tIdx < TUNNEL_STRUCTURES.length; tIdx++) {
    const tn = TUNNEL_STRUCTURES[tIdx];
    if (tn.centerX >= minX && tn.centerX < maxX && tn.centerZ >= minZ && tn.centerZ < maxZ) {
      const tGroup = buildMountainTunnelGroup(tn, assets, ownedGeometries, ownedMaterials, ownedTextures);
      const tGround = getTerrainHeight(tn.centerX, tn.centerZ);
      tGroup.position.set(tn.centerX - centerX, tGround, tn.centerZ - centerZ);
      tGroup.rotation.y = tn.rotY;
      group.add(tGroup);

      // Tunnel side portal walls as colliders outside drivable width
      const cosR = Math.cos(tn.rotY);
      const sinR = Math.sin(tn.rotY);
      const halfL = tn.lengthM * 0.48;
      const wallOffset = tn.widthM * 0.5 + 1.2;
      for (let step = -halfL; step <= halfL; step += 22) {
        for (const side of [-1, 1]) {
          const wx = tn.centerX + sinR * step + cosR * side * wallOffset;
          const wz = tn.centerZ + cosR * step - sinR * side * wallOffset;
          out.colliders.push({
            minX: wx - 1.4,
            maxX: wx + 1.4,
            minZ: wz - 1.4,
            maxZ: wz + 1.4,
            kind: 'barrier',
          });
        }
      }
    }
  }

  // =========================================================================
  // 7. PEDESTRIAN FOOTBRIDGES (SKYWALKS)
  // =========================================================================
  for (let fIdx = 0; fIdx < PEDESTRIAN_FOOTBRIDGES.length; fIdx++) {
    const fob = PEDESTRIAN_FOOTBRIDGES[fIdx];
    if (fob.centerX >= minX && fob.centerX < maxX && fob.centerZ >= minZ && fob.centerZ < maxZ) {
      const fGroup = buildFootbridgeGroup(fob.spanWidthM, fob.clearanceM, assets, ownedGeometries);
      fGroup.position.set(
        fob.centerX - centerX,
        getGroundTerrainHeight(fob.centerX, fob.centerZ),
        fob.centerZ - centerZ
      );
      fGroup.rotation.y = fob.rotY;
      group.add(fGroup);

      const stairOff = fob.spanWidthM * 0.5 + 0.9;
      for (const side of [-1, 1]) {
        const sx = fob.centerX + Math.cos(fob.rotY) * side * stairOff;
        const sz = fob.centerZ - Math.sin(fob.rotY) * side * stairOff;
        out.colliders.push({
          minX: sx - 1.1,
          maxX: sx + 1.1,
          minZ: sz - 2.4,
          maxZ: sz + 2.4,
          kind: 'barrier',
        });
      }
    }
  }

  return out;
}

function oceanMeshGeom(geom: THREE.PlaneGeometry): THREE.PlaneGeometry {
  return geom;
}

function createClearanceBoardTexture(
  title: string,
  sub: string,
  bgColor: string,
  accentColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 52);
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 22px "Noto Sans Tamil", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(sub, 256, 95);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildLighthouseTower(
  ownedGeometries: THREE.BufferGeometry[],
  ownedMaterials: THREE.Material[],
  assets: ChunkGeoAssets
): { group: THREE.Group; beaconHead: THREE.Group } {
  const g = new THREE.Group();
  const baseG = new THREE.CylinderGeometry(3.4, 4.2, 3.2, 10);
  const tierG = new THREE.CylinderGeometry(2.1, 2.55, 5.2, 12);
  const lanternG = new THREE.CylinderGeometry(1.75, 1.75, 3.2, 12);
  const domeG = new THREE.SphereGeometry(1.85, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const beamG = new THREE.ConeGeometry(8.5, 42, 12, 1, true);
  beamG.rotateX(Math.PI / 2);
  beamG.translate(0, 0, 21);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  ownedGeometries.push(baseG, tierG, lanternG, domeG, beamG);
  ownedMaterials.push(whiteMat, redMat, glassMat, beamMat);

  const plinth = new THREE.Mesh(baseG, assets.concreteMat);
  plinth.position.y = 1.6;
  g.add(plinth);

  for (let t = 0; t < 4; t++) {
    const tier = new THREE.Mesh(tierG, t % 2 === 0 ? whiteMat : redMat);
    tier.position.y = 5.8 + t * 5.0;
    tier.scale.setScalar(1 - t * 0.08);
    tier.castShadow = true;
    g.add(tier);
  }

  const lantern = new THREE.Mesh(lanternG, glassMat);
  lantern.position.y = 24.4;
  const dome = new THREE.Mesh(domeG, redMat);
  dome.position.y = 26.0;
  g.add(lantern, dome);

  const beaconHead = new THREE.Group();
  beaconHead.position.y = 24.4;
  const b1 = new THREE.Mesh(beamG, beamMat);
  const b2 = new THREE.Mesh(beamG, beamMat);
  b2.rotation.y = Math.PI;
  beaconHead.add(b1, b2);
  g.add(beaconHead);

  return { group: g, beaconHead };
}

function createCoastalFishingBoat(
  seed: number,
  ownedGeometries: THREE.BufferGeometry[],
  ownedMaterials: THREE.Material[]
): THREE.Group {
  const boat = new THREE.Group();
  const hullColors = [0x0284c7, 0xdc2626, 0x059669];
  const hullG = new THREE.BoxGeometry(2.4, 1.0, 6.4);
  const bowG = new THREE.ConeGeometry(1.2, 2.0, 4);
  bowG.rotateX(Math.PI / 2);
  const cabinG = new THREE.BoxGeometry(1.5, 1.25, 2.0);
  const mastG = new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6);

  const hullMat = new THREE.MeshStandardMaterial({ color: hullColors[seed % hullColors.length], roughness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 });
  ownedGeometries.push(hullG, bowG, cabinG, mastG);
  ownedMaterials.push(hullMat, trimMat);

  const hull = new THREE.Mesh(hullG, hullMat);
  hull.position.y = 0.25;
  const bow = new THREE.Mesh(bowG, trimMat);
  bow.position.set(0, 0.35, 4.1);
  bow.rotation.z = Math.PI / 4;
  const cabin = new THREE.Mesh(cabinG, trimMat);
  cabin.position.set(0, 1.25, -0.6);
  const mast = new THREE.Mesh(mastG, trimMat);
  mast.position.set(0, 2.4, 0.8);

  boat.add(hull, bow, cabin, mast);
  return boat;
}

function buildDamStructure(
  dam: DamReservoirSpec,
  ownedGeometries: THREE.BufferGeometry[],
  ownedMaterials: THREE.Material[],
  ownedTextures: THREE.Texture[],
  assets: ChunkGeoAssets
): THREE.Group {
  const g = new THREE.Group();

  const wallG = new THREE.BoxGeometry(dam.wallLengthM, dam.wallHeightM, 14);
  const buttressG = new THREE.BoxGeometry(4.5, dam.wallHeightM * 0.9, 10);
  const gateG = new THREE.BoxGeometry(11, 5.2, 1.4);
  const chuteG = new THREE.PlaneGeometry(10.5, dam.wallHeightM * 1.15);
  const crestRoadG = new THREE.BoxGeometry(dam.wallLengthM, 0.4, 8.2);
  const railG = new THREE.BoxGeometry(dam.wallLengthM, 0.95, 0.28);

  ownedGeometries.push(wallG, buttressG, gateG, chuteG, crestRoadG, railG);

  const wall = new THREE.Mesh(wallG, assets.concreteMat);
  wall.position.set(0, dam.wallHeightM * 0.5, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const crest = new THREE.Mesh(crestRoadG, assets.asphaltMat);
  crest.position.set(0, dam.wallHeightM + 0.2, 0);
  g.add(crest);

  for (const rOff of [-3.9, 3.9]) {
    const rail = new THREE.Mesh(railG, assets.guardrailMat);
    rail.position.set(0, dam.wallHeightM + 0.85, rOff);
    g.add(rail);
  }

  // Spillway gates & animated falling water chutes
  const gateCount = 5;
  const startX = -((gateCount - 1) * 14) * 0.5;
  for (let i = 0; i < gateCount; i++) {
    const gx = startX + i * 14;
    const buttress = new THREE.Mesh(buttressG, assets.concreteMat);
    buttress.position.set(gx - 7, dam.wallHeightM * 0.45, 9);
    const gate = new THREE.Mesh(gateG, assets.steelMat);
    gate.position.set(gx, dam.wallHeightM * 0.72, 7.2);
    const chute = new THREE.Mesh(chuteG, assets.shaders.spillwayWaterMat);
    chute.position.set(gx, dam.wallHeightM * 0.45, 9.6);
    chute.rotation.x = -0.36;
    g.add(buttress, gate, chute);
  }

  // Dam viewpoint board
  const signTex = createClearanceBoardTexture(dam.name.toUpperCase(), dam.nameTa, '#065f46', '#fde047');
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.28,
  });
  const signG = new THREE.BoxGeometry(10.5, 2.6, 0.3);
  ownedTextures.push(signTex);
  ownedMaterials.push(signMat);
  ownedGeometries.push(signG);
  const board = new THREE.Mesh(signG, signMat);
  board.position.set(0, dam.wallHeightM + 3.1, 4.4);
  g.add(board);

  return g;
}

function buildSegmentedElevatedStructure(
  st: ElevatedStructureSpec,
  group: THREE.Group,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  centerX: number,
  centerZ: number,
  assets: ChunkGeoAssets,
  ownedGeometries: THREE.BufferGeometry[],
  ownedMaterials: THREE.Material[],
  ownedTextures: THREE.Texture[],
  colliders: InfraCollider[]
) {
  const totalHalf = st.halfSpanM + st.rampLengthM;
  const bayLen = st.halfSpanM > 400 ? 48 : 30;
  const sinR = Math.sin(st.rotY);
  const cosR = Math.cos(st.rotY);
  const halfW = st.deckWidthM * 0.5;

  const evalPoint = (along: number) => {
    const wx = st.centerX + sinR * along;
    const wz = st.centerZ + cosR * along;
    const gY = getGroundTerrainHeight(wx, wz);
    const hit = getDrivableStructureAt(wx, wz, gY, gY + st.peakHeightM + 2);
    return { wx, wz, gY, deckY: hit.deckY };
  };

  let pylonIndex = 0;
  for (let s0 = -totalHalf; s0 < totalHalf; s0 += bayLen) {
    const s1 = Math.min(totalHalf, s0 + bayLen);
    const sMid = (s0 + s1) * 0.5;
    const midPt = evalPoint(sMid);

    // Only build this bay inside the owning chunk!
    if (midPt.wx < minX || midPt.wx >= maxX || midPt.wz < minZ || midPt.wz >= maxZ) {
      pylonIndex++;
      continue;
    }

    const p0 = evalPoint(s0);
    const p1 = evalPoint(s1);
    const segLen = s1 - s0;
    const dY = p1.deckY - p0.deckY;
    const pitch = Math.atan2(dY, segLen);
    const slopeLen = Math.hypot(segLen, dY) + 0.15;

    const bayGroup = new THREE.Group();
    bayGroup.position.set(midPt.wx - centerX, midPt.deckY, midPt.wz - centerZ);
    bayGroup.rotation.order = 'YXZ';
    bayGroup.rotation.y = st.rotY;
    bayGroup.rotation.x = -pitch;

    // Top asphalt deck slab & concrete box-girder soffit
    const deckG = new THREE.BoxGeometry(st.deckWidthM, 0.36, slopeLen);
    const girderG = new THREE.BoxGeometry(st.deckWidthM * 0.72, 1.25, slopeLen);
    const parapetG = new THREE.BoxGeometry(0.65, 1.15, slopeLen);
    const railTopG = new THREE.BoxGeometry(0.22, 0.18, slopeLen);
    ownedGeometries.push(deckG, girderG, parapetG, railTopG);

    const deck = new THREE.Mesh(deckG, assets.asphaltMat);
    deck.position.y = -0.15;
    deck.receiveShadow = true;
    const girder = new THREE.Mesh(girderG, assets.concreteMat);
    girder.position.y = -0.92;
    girder.castShadow = true;
    bayGroup.add(deck, girder);

    for (const side of [-1, 1]) {
      const px = side * (halfW - 0.35);
      const wall = new THREE.Mesh(parapetG, assets.concreteMat);
      wall.position.set(px, 0.58, 0);
      wall.castShadow = true;
      const rail = new THREE.Mesh(railTopG, assets.guardrailMat);
      rail.position.set(px, 1.22, 0);
      bayGroup.add(wall, rail);

      // Height-aware guardrail colliders so vehicles UNDER a flyover pass freely!
      const cwX = midPt.wx + cosR * px;
      const cwZ = midPt.wz - sinR * px;
      const spanHalfX = Math.abs(sinR) * (slopeLen * 0.48) + 0.5;
      const spanHalfZ = Math.abs(cosR) * (slopeLen * 0.48) + 0.5;
      colliders.push({
        minX: cwX - spanHalfX,
        maxX: cwX + spanHalfX,
        minZ: cwZ - spanHalfZ,
        maxZ: cwZ + spanHalfZ,
        minY: midPt.deckY - 0.25,
        maxY: midPt.deckY + 3.2,
        kind: 'barrier',
      });
    }

    // Steel expansion joint strip across deck ends
    if (Math.abs(sMid) <= st.halfSpanM) {
      const jointG = new THREE.BoxGeometry(st.deckWidthM - 1.2, 0.05, 0.45);
      ownedGeometries.push(jointG);
      const joint = new THREE.Mesh(jointG, assets.steelMat);
      joint.position.set(0, 0.035, slopeLen * 0.48);
      bayGroup.add(joint);
    }

    // Steel Truss Arch on steel_truss bridges
    if (st.style === 'steel_truss' && Math.abs(sMid) <= st.halfSpanM + 8) {
      const postG = new THREE.BoxGeometry(0.32, 4.6, 0.32);
      const topChordG = new THREE.BoxGeometry(0.36, 0.36, slopeLen);
      const diagG = new THREE.BoxGeometry(0.24, 5.4, 0.24);
      const crossBeamG = new THREE.BoxGeometry(st.deckWidthM - 0.8, 0.34, 0.38);
      ownedGeometries.push(postG, topChordG, diagG, crossBeamG);
      for (const side of [-1, 1]) {
        const sx = side * (halfW - 0.45);
        const pF = new THREE.Mesh(postG, assets.steelMat);
        pF.position.set(sx, 2.3, slopeLen * 0.35);
        const pB = new THREE.Mesh(postG, assets.steelMat);
        pB.position.set(sx, 2.3, -slopeLen * 0.35);
        const topC = new THREE.Mesh(topChordG, assets.steelMat);
        topC.position.set(sx, 4.6, 0);
        const diag = new THREE.Mesh(diagG, assets.steelMat);
        diag.position.set(sx, 2.3, 0);
        diag.rotation.x = 0.55;
        bayGroup.add(pF, pB, topC, diag);
      }
      const cross = new THREE.Mesh(crossBeamG, assets.steelMat);
      cross.position.set(0, 4.6, 0);
      bayGroup.add(cross);
    }

    // Cable-Stayed Twin Pylons & Stay Cables (Pamban & Grand Kaveri Viaduct)
    if (st.style === 'cable_stayed' && Math.abs(sMid) <= st.halfSpanM && pylonIndex % 3 === 0) {
      const pylonH = st.id === 'struct_pamban_sea_bridge' ? 24 : 18;
      const pylonG = new THREE.BoxGeometry(1.15, pylonH, 1.45);
      const crossArmG = new THREE.BoxGeometry(st.deckWidthM + 1.2, 1.1, 1.35);
      const stayG = new THREE.CylinderGeometry(0.06, 0.06, pylonH * 1.05, 5);
      ownedGeometries.push(pylonG, crossArmG, stayG);

      for (const side of [-1, 1]) {
        const sx = side * (halfW - 0.55);
        const py = new THREE.Mesh(pylonG, assets.concreteMat);
        py.position.set(sx, pylonH * 0.5 - 1.2, 0);
        py.castShadow = true;
        bayGroup.add(py);

        for (const cableZ of [-10, -5, 5, 10]) {
          const stay = new THREE.Mesh(stayG, assets.cableMat);
          stay.position.set(sx, pylonH * 0.42, cableZ * 0.9);
          stay.rotation.x = cableZ > 0 ? -0.58 : 0.58;
          bayGroup.add(stay);
        }
      }
      const header = new THREE.Mesh(crossArmG, assets.concreteMat);
      header.position.set(0, pylonH - 2.4, 0);
      bayGroup.add(header);
    }

    // Streetlights along elevated deck
    if (pylonIndex % 2 === 0) {
      const poleG = new THREE.CylinderGeometry(0.09, 0.12, 5.4, 6);
      const lampG = new THREE.BoxGeometry(1.1, 0.14, 0.35);
      ownedGeometries.push(poleG, lampG);
      const lp = new THREE.Mesh(poleG, assets.postMat);
      lp.position.set(halfW - 0.5, 3.1, 0);
      const lh = new THREE.Mesh(lampG, assets.lampBulbMat);
      lh.position.set(halfW - 1.1, 5.8, 0);
      bayGroup.add(lp, lh);
    }

    group.add(bayGroup);

    // Substructure Piers anchored down into riverbed / seabed / ground median
    const clearAboveGround = midPt.deckY - midPt.gY;
    if (clearAboveGround > 1.8) {
      const pierH = clearAboveGround + 1.8;
      const pierRadiusTop = st.hasUnderRoad ? 1.05 : 0.9;
      const pierG = new THREE.CylinderGeometry(pierRadiusTop, pierRadiusTop * 1.22, pierH, 10);
      const capG = new THREE.BoxGeometry(st.hasUnderRoad ? 5.6 : st.deckWidthM * 0.72, 1.15, 2.6);
      ownedGeometries.push(pierG, capG);

      if (st.hasUnderRoad) {
        // Single central Y-pier so traffic underneath flows unobstructed on BOTH sides!
        const pier = new THREE.Mesh(pierG, assets.concreteMat);
        pier.position.set(midPt.wx - centerX, midPt.deckY - 1.2 - pierH * 0.5, midPt.wz - centerZ);
        pier.castShadow = true;
        const cap = new THREE.Mesh(capG, assets.concreteMat);
        cap.position.set(midPt.wx - centerX, midPt.deckY - 1.5, midPt.wz - centerZ);
        cap.rotation.y = st.rotY;
        group.add(pier, cap);

        // Under-deck soffit sodium lamp every 2nd bay
        if (pylonIndex % 2 === 1) {
          const sofG = new THREE.BoxGeometry(1.4, 0.14, 0.65);
          ownedGeometries.push(sofG);
          const sof = new THREE.Mesh(sofG, assets.lampBulbMat);
          sof.position.set(midPt.wx - centerX, midPt.deckY - 1.62, midPt.wz - centerZ);
          sof.rotation.y = st.rotY;
          group.add(sof);
        }

        // Height-aware pier collider active only BELOW the deck
        colliders.push({
          minX: midPt.wx - 1.25,
          maxX: midPt.wx + 1.25,
          minZ: midPt.wz - 1.25,
          maxZ: midPt.wz + 1.25,
          minY: midPt.gY - 1,
          maxY: midPt.deckY - 0.8,
          kind: 'barrier',
        });
      } else if (pylonIndex % 2 === 0 || Math.abs(sMid) <= st.halfSpanM) {
        for (const side of [-1, 1]) {
          const sx = side * (halfW * 0.52);
          const px = midPt.wx + cosR * sx;
          const pz = midPt.wz - sinR * sx;
          const pier = new THREE.Mesh(pierG, assets.concreteMat);
          pier.position.set(px - centerX, midPt.deckY - 1.2 - pierH * 0.5, pz - centerZ);
          pier.castShadow = true;
          group.add(pier);
        }
        const cap = new THREE.Mesh(capG, assets.concreteMat);
        cap.position.set(midPt.wx - centerX, midPt.deckY - 1.5, midPt.wz - centerZ);
        cap.rotation.y = st.rotY;
        group.add(cap);
      }
    }

    // Approach Bridge Name / Clearance Signage near start of bridge
    if (pylonIndex === 1) {
      const signTex = createClearanceBoardTexture(
        st.name.toUpperCase(),
        st.hasUnderRoad ? `FLYOVER ↑ · CLEARANCE ${(st.peakHeightM - 1.0).toFixed(1)}M` : `${st.nameTa} · ${st.speedLimitKmh} KM/H`,
        st.hasUnderRoad ? '#1e3a8a' : '#065f46',
        '#fde047'
      );
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.35,
      });
      const signG = new THREE.BoxGeometry(8.5, 2.2, 0.25);
      const postG = new THREE.CylinderGeometry(0.14, 0.18, 5.2, 6);
      ownedTextures.push(signTex);
      ownedMaterials.push(signMat);
      ownedGeometries.push(signG, postG);

      const post = new THREE.Mesh(postG, assets.postMat);
      post.position.set(midPt.wx - centerX + cosR * (halfW + 1.8), midPt.deckY + 2.6, midPt.wz - centerZ - sinR * (halfW + 1.8));
      const board = new THREE.Mesh(signG, signMat);
      board.position.set(midPt.wx - centerX + cosR * (halfW + 1.8), midPt.deckY + 5.2, midPt.wz - centerZ - sinR * (halfW + 1.8));
      board.rotation.y = st.rotY;
      group.add(post, board);
    }

    pylonIndex++;
  }
}

function buildUnderpassUnit(
  up: UnderpassStructureSpec,
  assets: ChunkGeoAssets,
  ownedGeometries: THREE.BufferGeometry[],
  ownedMaterials: THREE.Material[],
  ownedTextures: THREE.Texture[]
): { group: THREE.Group; trainUnit?: { group: THREE.Group; spanM: number; phase: number } } {
  const g = new THREE.Group();

  // Sunken retaining walls flanking the road dip
  const wallG = new THREE.BoxGeometry(1.2, 3.6, up.halfLenM * 1.4);
  ownedGeometries.push(wallG);
  for (const side of [-1, 1]) {
    const rw = new THREE.Mesh(wallG, assets.stoneMat);
    rw.position.set(side * (up.roadWidthM * 0.5 + 0.7), 1.4, 0);
    g.add(rw);
  }

  // Overhead Rail/Highway Steel Girder Bridge Deck
  const deckY = up.clearanceM + 0.65;
  const overGirderG = new THREE.BoxGeometry(up.overheadDeckLenM, 1.35, up.overheadDeckWidthM);
  const parapetG = new THREE.BoxGeometry(up.overheadDeckLenM, 1.0, 0.45);
  const soffitLampG = new THREE.BoxGeometry(1.6, 0.14, 0.55);
  ownedGeometries.push(overGirderG, parapetG, soffitLampG);

  const girder = new THREE.Mesh(overGirderG, up.hasRailwayTrack ? assets.steelMat : assets.concreteMat);
  girder.position.set(0, deckY, 0);
  girder.castShadow = true;
  g.add(girder);

  for (const zSide of [-1, 1]) {
    const para = new THREE.Mesh(parapetG, assets.guardrailMat);
    para.position.set(0, deckY + 1.05, zSide * (up.overheadDeckWidthM * 0.5 - 0.25));
    g.add(para);
  }

  for (const xLamp of [-5.5, 0, 5.5]) {
    const lamp = new THREE.Mesh(soffitLampG, assets.lampBulbMat);
    lamp.position.set(xLamp, deckY - 0.7, 0);
    g.add(lamp);
  }

  // Hazard clearance board
  const signTex = createClearanceBoardTexture(
    up.name.toUpperCase(),
    `MAX HEIGHT ${up.clearanceM.toFixed(1)}M · ${up.nameTa}`,
    '#991b1b',
    '#facc15'
  );
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.42,
  });
  const signG = new THREE.BoxGeometry(9.6, 1.45, 0.2);
  ownedTextures.push(signTex);
  ownedMaterials.push(signMat);
  ownedGeometries.push(signG);

  for (const zDir of [-1, 1]) {
    const board = new THREE.Mesh(signG, signMat);
    board.position.set(0, deckY - 0.15, zDir * (up.overheadDeckWidthM * 0.5 + 0.15));
    if (zDir < 0) board.rotation.y = Math.PI;
    g.add(board);
  }

  let trainUnit: { group: THREE.Group; spanM: number; phase: number } | undefined;
  if (up.hasRailwayTrack) {
    const railG = new THREE.BoxGeometry(up.overheadDeckLenM + 20, 0.14, 0.16);
    const sleeperG = new THREE.BoxGeometry(0.28, 0.12, 2.4);
    ownedGeometries.push(railG, sleeperG);

    for (const rz of [-0.75, 0.75]) {
      const rail = new THREE.Mesh(railG, assets.railSteelMat);
      rail.position.set(0, deckY + 0.75, rz);
      g.add(rail);
    }
    for (let sx = -up.overheadDeckLenM * 0.48; sx <= up.overheadDeckLenM * 0.48; sx += 1.4) {
      const sl = new THREE.Mesh(sleeperG, assets.railWoodMat);
      sl.position.set(sx, deckY + 0.68, 0);
      g.add(sl);
    }

    // Overhead Southern Railway Locomotive + Coaches animated across the viaduct
    const trainGroup = new THREE.Group();
    trainGroup.position.set(0, deckY + 0.85, 0);
    const locoG = new THREE.BoxGeometry(9.2, 2.8, 2.4);
    const coachG = new THREE.BoxGeometry(10.5, 2.7, 2.35);
    const locoMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 });
    const coachMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.48 });
    ownedGeometries.push(locoG, coachG);
    ownedMaterials.push(locoMat, coachMat);

    const loco = new THREE.Mesh(locoG, locoMat);
    loco.position.set(8, 1.5, 0);
    const c1 = new THREE.Mesh(coachG, coachMat);
    c1.position.set(-2.5, 1.45, 0);
    const c2 = new THREE.Mesh(coachG, coachMat);
    c2.position.set(-13.6, 1.45, 0);
    trainGroup.add(loco, c1, c2);
    g.add(trainGroup);
    trainUnit = { group: trainGroup, spanM: up.overheadDeckLenM + 26, phase: 0.4 };
  }

  return { group: g, trainUnit };
}

function buildMountainTunnelGroup(
  tn: TunnelStructureSpec,
  assets: ChunkGeoAssets,
  ownedGeometries: THREE.BufferGeometry[],
  ownedMaterials: THREE.Material[],
  ownedTextures: THREE.Texture[]
): THREE.Group {
  const g = new THREE.Group();
  const halfW = tn.widthM * 0.5;
  const wallH = tn.clearanceM - 1.2;

  // Side concrete lining walls + ceiling arch slabs + rocky outer mountain crown
  const sideWallG = new THREE.BoxGeometry(1.6, wallH, tn.lengthM);
  const roofShellG = new THREE.BoxGeometry(tn.widthM + 3.6, 1.6, tn.lengthM);
  const hillCrownG = new THREE.CylinderGeometry(tn.widthM * 0.72, tn.widthM * 0.95, tn.lengthM * 0.96, 8);
  hillCrownG.rotateX(Math.PI / 2);
  const portalArchG = new THREE.BoxGeometry(tn.widthM + 4.4, 2.2, 1.8);
  const ceilingLampG = new THREE.BoxGeometry(1.4, 0.16, 2.4);

  ownedGeometries.push(sideWallG, roofShellG, hillCrownG, portalArchG, ceilingLampG);

  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(sideWallG, assets.concreteMat);
    sw.position.set(side * (halfW + 0.8), wallH * 0.5, 0);
    sw.castShadow = true;
    g.add(sw);
  }

  const roof = new THREE.Mesh(roofShellG, assets.concreteMat);
  roof.position.set(0, tn.clearanceM + 0.45, 0);
  const rockCrown = new THREE.Mesh(hillCrownG, assets.rockMat);
  rockCrown.position.set(0, tn.clearanceM + 2.8, 0);
  rockCrown.scale.set(1.25, 0.65, 1.0);
  g.add(roof, rockCrown);

  // Interior sodium tunnel ceiling lights every 18m
  for (let lz = -tn.lengthM * 0.42; lz <= tn.lengthM * 0.42; lz += 18) {
    const cl = new THREE.Mesh(ceilingLampG, assets.lampBulbMat);
    cl.position.set(0, tn.clearanceM - 0.35, lz);
    g.add(cl);
  }

  // Portal signboards at both ends
  const signTex = createClearanceBoardTexture(
    `${tn.name.toUpperCase()}`,
    `HEADLIGHTS ON · MAX 40 KM/H · CLEARANCE ${tn.clearanceM.toFixed(1)}M`,
    '#1c1917',
    '#facc15'
  );
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.45,
  });
  const signG = new THREE.BoxGeometry(9.8, 1.5, 0.22);
  ownedTextures.push(signTex);
  ownedMaterials.push(signMat);
  ownedGeometries.push(signG);

  for (const zDir of [-1, 1]) {
    const portal = new THREE.Mesh(portalArchG, assets.rockMat);
    portal.position.set(0, tn.clearanceM + 0.7, zDir * (tn.lengthM * 0.5 - 0.5));
    const board = new THREE.Mesh(signG, signMat);
    board.position.set(0, tn.clearanceM + 0.45, zDir * (tn.lengthM * 0.5 + 0.55));
    if (zDir < 0) board.rotation.y = Math.PI;
    g.add(portal, board);
  }

  return g;
}

function buildFootbridgeGroup(
  spanWidthM: number,
  clearanceM: number,
  assets: ChunkGeoAssets,
  ownedGeometries: THREE.BufferGeometry[]
): THREE.Group {
  const g = new THREE.Group();
  const towerG = new THREE.BoxGeometry(2.1, clearanceM + 1.8, 3.8);
  const deckG = new THREE.BoxGeometry(spanWidthM + 2.2, 0.45, 2.8);
  const canopyG = new THREE.BoxGeometry(spanWidthM + 2.6, 0.25, 3.1);
  const railG = new THREE.BoxGeometry(spanWidthM + 2.2, 1.05, 0.14);
  ownedGeometries.push(towerG, deckG, canopyG, railG);

  for (const side of [-1, 1]) {
    const tw = new THREE.Mesh(towerG, assets.concreteMat);
    tw.position.set(side * (spanWidthM * 0.5 + 0.9), (clearanceM + 1.8) * 0.5, 0);
    tw.castShadow = true;
    g.add(tw);
  }
  const deck = new THREE.Mesh(deckG, assets.steelMat);
  deck.position.set(0, clearanceM, 0);
  const canopy = new THREE.Mesh(canopyG, assets.guardrailMat);
  canopy.position.set(0, clearanceM + 2.7, 0);
  g.add(deck, canopy);

  for (const rz of [-1.35, 1.35]) {
    const r = new THREE.Mesh(railG, assets.guardrailMat);
    r.position.set(0, clearanceM + 0.65, rz);
    g.add(r);
  }
  return g;
}
