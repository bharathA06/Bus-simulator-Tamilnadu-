import * as THREE from 'three';

/**
 * Merges heterogeneous BufferGeometries into a single clean non-indexed BufferGeometry
 * with position, normal, and uv attributes so procedural interior assemblies keep low draw calls.
 */
export function mergeInteriorGeometries(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    if (pos) totalVerts += pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    if (!pos) continue;

    for (let i = 0; i < pos.count; i++) {
      const i3 = (vOffset + i) * 3;
      const i2 = (vOffset + i) * 2;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);
      if (norm) {
        normals[i3] = norm.getX(i);
        normals[i3 + 1] = norm.getY(i);
        normals[i3 + 2] = norm.getZ(i);
      } else {
        normals[i3 + 1] = 1;
      }
      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }
    }
    vOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  for (let i = 0; i < nonIndexed.length; i++) {
    if (nonIndexed[i] !== geoms[i]) nonIndexed[i].dispose();
  }
  return merged;
}

/**
 * Helper: extrude a 2D side profile (shapeX -> world +Z, shapeY -> world +Y) across width along X.
 */
function extrudeProfileAlongX(
  shape: THREE.Shape,
  width: number,
  bevelSize = 0.015,
  bevelThickness = 0.015,
  curveSegments = 10
): THREE.BufferGeometry {
  const innerDepth = Math.max(0.02, width - bevelThickness * 2);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments,
  });
  geom.translate(0, 0, -innerDepth * 0.5);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sculpted contoured bus dashboard main body & wraparound lower knee apron.
 * Origin at (x=0, y=1.38, z=4.30) matching legacy dashMesh center.
 */
export function makeSculptedDashCowlGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Local Z relative to 4.30: front windshield base ~ +0.34 (4.64), driver-facing lip ~ -0.35 (3.95)
  // Local Y relative to 1.38: bottom ~ -0.22 (1.16), top pad ~ +0.20 (1.58)
  s.moveTo(-0.26, -0.22);
  s.lineTo(0.28, -0.18);
  s.lineTo(0.35, 0.14);
  s.quadraticCurveTo(0.32, 0.21, 0.16, 0.21);
  s.lineTo(-0.24, 0.18);
  s.quadraticCurveTo(-0.37, 0.16, -0.36, 0.03);
  s.quadraticCurveTo(-0.33, -0.11, -0.26, -0.22);
  return extrudeProfileAlongX(s, 2.24, 0.022, 0.022, 12);
}

/**
 * Padded stitched leatherette upper dashboard brow cap resting on top of dash cowl (top surface y~1.59).
 */
export function makeSculptedDashPadGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.33, 0.15);
  s.lineTo(0.34, 0.16);
  s.quadraticCurveTo(0.36, 0.22, 0.24, 0.225);
  s.lineTo(-0.25, 0.215);
  s.quadraticCurveTo(-0.36, 0.205, -0.33, 0.15);
  return extrudeProfileAlongX(s, 2.26, 0.014, 0.016, 10);
}

/**
 * Contoured arched binnacle visor hood wrapping smoothly around dashClusterGroup (-0.66, 1.76, 4.13).
 * Drawn in front XY plane and extruded back along +Z so front opening frames the 7 gauges cleanly.
 */
export function makeCurvedBinnacleHoodGeometry(): THREE.BufferGeometry {
  const outerW = 0.62; // half-width -> 1.24m wide
  const innerW = 0.54;
  const shape = new THREE.Shape();
  shape.moveTo(-outerW, -0.21);
  shape.lineTo(-outerW, 0.08);
  shape.quadraticCurveTo(-outerW, 0.27, -0.34, 0.29);
  shape.lineTo(0.34, 0.29);
  shape.quadraticCurveTo(outerW, 0.27, outerW, 0.08);
  shape.lineTo(outerW, -0.21);
  shape.lineTo(innerW, -0.21);
  shape.lineTo(innerW, 0.07);
  shape.quadraticCurveTo(innerW, 0.215, 0.30, 0.23);
  shape.lineTo(-0.30, 0.23);
  shape.quadraticCurveTo(-innerW, 0.215, -innerW, 0.07);
  shape.lineTo(-innerW, -0.21);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geom.translate(0, 0, -0.10);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Recessed circular automotive AC louver vent assembly.
 */
export function makeRoundAirVentGroup(
  bezelMat: THREE.Material,
  darkMat: THREE.Material,
  accentMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.009, 10, 24), bezelMat);
  const innerThroat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.024, 18), darkMat);
  innerThroat.rotation.x = Math.PI / 2;
  innerThroat.position.z = -0.008;
  g.add(outerRing, innerThroat);

  for (const vy of [-0.026, -0.009, 0.009, 0.026]) {
    const chord = Math.sqrt(Math.max(0.0004, 0.048 * 0.048 - vy * vy)) * 1.85;
    const vane = new THREE.Mesh(new THREE.BoxGeometry(chord, 0.004, 0.018), darkMat);
    vane.position.set(0, vy, 0.002);
    vane.rotation.x = 0.25;
    g.add(vane);
  }
  const sliderTab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.018), accentMat);
  sliderTab.position.set(0, 0, 0.009);
  g.add(sliderTab);
  return g;
}

/**
 * Sinusoidal pleated rubber gaiter boot (LatheGeometry) for the 6-speed + R floor shifter.
 */
export function makeShifterBellowsGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 18;
  const h = 0.145;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const baseR = 0.082 * (1 - t) + 0.022 * t;
    const pleat = Math.sin(t * Math.PI * 8) * 0.012 * (1 - t * 0.5);
    pts.push(new THREE.Vector2(Math.max(0.016, baseR + pleat), t * h));
  }
  const geom = new THREE.LatheGeometry(pts, 18);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sculpted ergonomic truck/bus gearshift knob (LatheGeometry).
 */
export function makeErgonomicShiftKnobGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.016, 0.0),
    new THREE.Vector2(0.024, 0.015),
    new THREE.Vector2(0.036, 0.038),
    new THREE.Vector2(0.044, 0.062),
    new THREE.Vector2(0.042, 0.082),
    new THREE.Vector2(0.030, 0.092),
    new THREE.Vector2(0.0, 0.094),
  ];
  const geom = new THREE.LatheGeometry(pts, 20);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Accordion rubber air-suspension bellows skirt for the driver's pneumatic seat base.
 */
export function makeSeatSuspensionBellowsGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const h = 0.24;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const r = 0.155 + Math.sin(t * Math.PI * 6) * 0.018;
    pts.push(new THREE.Vector2(r, t * h));
  }
  const geom = new THREE.LatheGeometry(pts, 16);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Coiled helical PA microphone cord (TubeGeometry).
 */
export function makeHelicalPaCordGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 7;
  const totalPts = 56;
  for (let i = 0; i <= totalPts; i++) {
    const t = i / totalPts;
    const ang = t * Math.PI * 2 * turns;
    const sag = Math.sin(t * Math.PI) * 0.075;
    pts.push(
      new THREE.Vector3(
        Math.cos(ang) * 0.014,
        -t * 0.20 - sag,
        Math.sin(ang) * 0.014 - t * 0.04
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 52, 0.0045, 6, false);
}

/**
 * Brushed stainless steel bus driver tea/water flask (LatheGeometry).
 */
export function makeSteelFlaskGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.038, 0.015),
    new THREE.Vector2(0.038, 0.145),
    new THREE.Vector2(0.030, 0.168),
    new THREE.Vector2(0.025, 0.178),
    new THREE.Vector2(0.026, 0.205),
    new THREE.Vector2(0.0, 0.208),
  ];
  const geom = new THREE.LatheGeometry(pts, 18);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sculpted anatomical driver hand gripping the steering wheel rim + khaki uniform cuff & sleeve.
 * Replaces boxy Minecraft-like cubes on the steering wheel.
 */
export function makeSculptedHandAssembly(
  isLeft: boolean,
  skinMat: THREE.Material,
  uniformMat: THREE.Material,
  cuffMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const sign = isLeft ? 1 : -1;

  // Curved palm wrapping naturally along the steering torus arc
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.046, 6, 12), skinMat);
  palm.rotation.z = sign * 0.12;
  palm.position.set(sign * 0.012, 0, -0.012);
  g.add(palm);

  // 4 curled fingers wrapping over the rim edge
  for (let f = 0; f < 4; f++) {
    const fy = 0.026 - f * 0.017;
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.032, 4, 8), skinMat);
    finger.rotation.z = Math.PI / 2 - sign * 0.15;
    finger.rotation.y = sign * 0.42;
    finger.position.set(-sign * 0.008, fy, 0.016);
    g.add(finger);
  }

  // Opposable thumb resting inside the inner rim
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.028, 4, 8), skinMat);
  thumb.rotation.x = 0.45;
  thumb.rotation.z = sign * 0.55;
  thumb.position.set(-sign * 0.014, 0.032, -0.004);
  g.add(thumb);

  // Wrist & khaki TNSTC uniform cuff + angled forearm sleeve
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.025, 0.045, 10), skinMat);
  wrist.rotation.x = Math.PI / 2.25;
  wrist.position.set(sign * 0.024, -0.01, -0.052);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.035, 12), cuffMat);
  cuff.rotation.x = Math.PI / 2.25;
  cuff.position.set(sign * 0.032, -0.018, -0.088);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.30, 12), uniformMat);
  sleeve.rotation.x = Math.PI / 2.2;
  sleeve.rotation.z = -sign * 0.14;
  sleeve.position.set(sign * 0.068, -0.038, -0.225);

  g.add(wrist, cuff, sleeve);
  return g;
}

/**
 * Multi-part detailed 12V oscillating cab cooling fan mounted near upper windshield corner.
 */
export function makeCabFanGroup(
  chromeMat: THREE.Material,
  darkMat: THREE.Material
): { group: THREE.Group; bladeHub: THREE.Group } {
  const group = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.022, 14), darkMat);
  const neckArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.085, 8), chromeMat);
  neckArm.position.set(0, -0.042, -0.015);
  neckArm.rotation.x = 0.35;

  const head = new THREE.Group();
  head.position.set(0, -0.075, -0.048);
  head.rotation.x = 0.24;

  const motorPod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.068, 12), darkMat);
  motorPod.rotation.x = Math.PI / 2;
  motorPod.position.z = 0.02;

  const cageRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.0045, 6, 24), chromeMat);
  const cageRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.0035, 6, 20), chromeMat);
  cageRingInner.position.z = -0.008;

  const bladeHub = new THREE.Group();
  const centerBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.022, 12), darkMat);
  centerBoss.rotation.x = Math.PI / 2;
  bladeHub.add(centerBoss);

  const bladeGeom = new THREE.BoxGeometry(0.026, 0.078, 0.004);
  bladeGeom.translate(0, 0.046, 0);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(bladeGeom, chromeMat);
    blade.rotation.z = (i * Math.PI) / 2;
    blade.rotation.y = 0.28;
    bladeHub.add(blade);
  }

  head.add(motorPod, cageRingOuter, cageRingInner, bladeHub);
  group.add(basePlate, neckArm, head);
  return { group, bladeHub };
}

/**
 * Detailed Brass Ganesha Dashboard Idol (lotus pedestal + sculpted torso + head + curved trunk + halo arch).
 */
export function makeSculptedBrassIdolGroup(brassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.022, 16), brassMat);
  const lotusRim = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 8, 18), brassMat);
  lotusRim.rotation.x = Math.PI / 2;
  lotusRim.position.y = 0.012;

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), brassMat);
  torso.scale.set(1.05, 0.95, 0.9);
  torso.position.y = 0.044;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), brassMat);
  head.position.y = 0.084;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, -0.018),
    new THREE.Vector3(0, 0.066, -0.034),
    new THREE.Vector3(-0.012, 0.054, -0.030),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.006, 6, false), brassMat);

  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.036, 10), brassMat);
  crown.position.y = 0.118;

  const haloArch = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.0055, 8, 20, Math.PI * 1.15),
    brassMat
  );
  haloArch.position.set(0, 0.068, 0.014);
  haloArch.rotation.z = -Math.PI * 0.075;

  g.add(plinth, lotusRim, torso, head, trunk, crown, haloArch);
  return g;
}

/**
 * Sculpted contoured bus seat cushion (rounded front waterfall thigh edge + subtle bolster wings).
 */
export function makeContouredSeatCushionGeom(width: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hd = depth * 0.5;
  s.moveTo(-hd, -0.065);
  s.lineTo(hd - 0.05, -0.065);
  s.quadraticCurveTo(hd + 0.015, -0.06, hd + 0.015, 0.01);
  s.quadraticCurveTo(hd + 0.01, 0.072, hd - 0.06, 0.072);
  s.lineTo(-hd + 0.04, 0.062);
  s.quadraticCurveTo(-hd - 0.01, 0.055, -hd - 0.01, 0.0);
  s.lineTo(-hd, -0.065);
  return extrudeProfileAlongX(s, width, 0.018, 0.018, 8);
}

/**
 * Sculpted ergonomic contoured seat backrest with lumbar swell and curved upper shoulder.
 */
export function makeContouredSeatBackGeom(
  width: number,
  height: number,
  thickness: number
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hh = height * 0.5;
  const ht = thickness * 0.5;
  // Local shapeX (+Z forward towards passenger back), shapeY (+Y up)
  s.moveTo(-ht, -hh + 0.02);
  s.quadraticCurveTo(-ht * 0.8, 0, -ht * 0.65, hh - 0.04);
  s.quadraticCurveTo(0, hh + 0.02, ht * 0.75, hh - 0.04);
  s.quadraticCurveTo(ht * 1.15, 0.08, ht * 1.22, -0.04);
  s.quadraticCurveTo(ht * 0.9, -hh + 0.03, ht * 0.7, -hh + 0.01);
  s.lineTo(-ht, -hh + 0.02);
  return extrudeProfileAlongX(s, width, 0.016, 0.016, 10);
}

/**
 * Molded charcoal ABS rear seat-back shell + lower magazine pocket lip (mounted on rear face of backrest).
 */
export function makeContouredSeatRearShellGeom(width: number, height: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hh = height * 0.48;
  s.moveTo(-0.022, -hh + 0.02);
  s.lineTo(-0.026, -0.06);
  // Subtle magazine pocket bulge
  s.lineTo(-0.042, -0.04);
  s.lineTo(-0.040, -hh + 0.08);
  s.lineTo(-0.022, -hh + 0.02);
  const pocketGeom = extrudeProfileAlongX(s, width * 0.88, 0.008, 0.008, 6);

  const shellShape = new THREE.Shape();
  shellShape.moveTo(-0.024, -hh);
  shellShape.quadraticCurveTo(-0.018, 0, -0.016, hh);
  shellShape.lineTo(0.006, hh);
  shellShape.lineTo(0.006, -hh);
  shellShape.closePath();
  const shellGeom = extrudeProfileAlongX(shellShape, width * 0.95, 0.01, 0.01, 8);

  const merged = mergeInteriorGeometries([shellGeom, pocketGeom]);
  shellGeom.dispose();
  pocketGeom.dispose();
  return merged;
}

/**
 * Draped crisp white/cream antimacassar headrest cloth cover for Express/SETC/Private coaches.
 */
export function makeAntimacassarCoverGeom(width: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.08, -0.14);
  s.lineTo(-0.082, 0.05);
  s.quadraticCurveTo(0, 0.095, 0.084, 0.05);
  s.lineTo(0.088, -0.12);
  s.lineTo(0.066, -0.12);
  s.lineTo(0.064, 0.035);
  s.quadraticCurveTo(0, 0.068, -0.060, 0.035);
  s.lineTo(-0.062, -0.14);
  s.closePath();
  return extrudeProfileAlongX(s, width, 0.006, 0.006, 8);
}

/**
 * Single merged tubular steel seat pedestal frame grounded to y=0.96 (relative to seat cushion y~1.15 -> delta -0.19).
 */
export function makeTubularSeatFrameGeom(halfSpanX: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const legGeom = new THREE.CylinderGeometry(0.018, 0.020, 0.21, 8);
  const footGeom = new THREE.CylinderGeometry(0.032, 0.034, 0.016, 10);

  for (const dx of [-halfSpanX, halfSpanX]) {
    for (const dz of [-0.13, 0.13]) {
      const leg = legGeom.clone();
      leg.translate(dx, 0, dz);
      parts.push(leg);

      const foot = footGeom.clone();
      foot.translate(dx, -0.098, dz);
      parts.push(foot);
    }
    const runner = new THREE.CylinderGeometry(0.016, 0.016, 0.30, 8);
    runner.rotateX(Math.PI / 2);
    runner.translate(dx, 0.085, 0);
    parts.push(runner);
  }
  const crossTube = new THREE.CylinderGeometry(0.016, 0.016, halfSpanX * 2, 8);
  crossTube.rotateZ(Math.PI / 2);
  crossTube.translate(0, 0.05, 0);
  parts.push(crossTube);

  const merged = mergeInteriorGeometries(parts);
  legGeom.dispose();
  footGeom.dispose();
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Curved ergonomic hanging commuter hand-strap loop (replaces rectangular BoxGeometry straps).
 */
export function makeHandStrapLoopGeom(): THREE.BufferGeometry {
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.12, 0),
    new THREE.Vector3(0, 0.04, 0),
    new THREE.Vector3(-0.042, -0.035, 0),
    new THREE.Vector3(-0.036, -0.105, 0),
    new THREE.Vector3(0, -0.115, 0),
    new THREE.Vector3(0.036, -0.105, 0),
    new THREE.Vector3(0.042, -0.035, 0),
    new THREE.Vector3(0, 0.04, 0),
  ]);
  const loop = new THREE.TubeGeometry(strapCurve, 26, 0.010, 7, false);
  const collar = new THREE.CylinderGeometry(0.018, 0.018, 0.032, 10);
  collar.rotateX(Math.PI / 2);
  collar.translate(0, 0.125, 0);
  const merged = mergeInteriorGeometries([loop, collar]);
  loop.dispose();
  collar.dispose();
  return merged;
}

/**
 * Contoured cushioned armrest with rounded front end.
 */
export function makeContouredArmrestGeom(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.17, -0.018);
  s.lineTo(0.15, -0.018);
  s.quadraticCurveTo(0.185, -0.012, 0.185, 0.012);
  s.quadraticCurveTo(0.18, 0.03, 0.14, 0.03);
  s.lineTo(-0.15, 0.025);
  s.quadraticCurveTo(-0.18, 0.02, -0.18, 0.0);
  s.closePath();
  return extrudeProfileAlongX(s, 0.06, 0.01, 0.01, 8);
}

/**
 * Sculpted anatomical passenger upper-body + head geometries for the 2 InstancedMesh batches
 * (torso+shoulders+upper arms+neck; head+hair cap), preserving exact Y bounding offsets.
 */
export function makeSculptedPassengerGeometries(): {
  torsoGeom: THREE.BufferGeometry;
  headGeom: THREE.BufferGeometry;
} {
  // Torso centered near local y=0 (height ~0.44), matching paxTorsoInst slot.y + 0.22
  const chest = new THREE.CapsuleGeometry(0.115, 0.20, 6, 12);
  chest.scale(1.18, 1.0, 0.78);
  chest.translate(0, 0.01, 0);

  const shoulderL = new THREE.CapsuleGeometry(0.046, 0.22, 5, 8);
  shoulderL.rotateZ(0.14);
  shoulderL.rotateX(0.12);
  shoulderL.translate(0.148, -0.02, 0.015);

  const shoulderR = new THREE.CapsuleGeometry(0.046, 0.22, 5, 8);
  shoulderR.rotateZ(-0.14);
  shoulderR.rotateX(0.12);
  shoulderR.translate(-0.148, -0.02, 0.015);

  const neck = new THREE.CylinderGeometry(0.044, 0.052, 0.08, 10);
  neck.translate(0, 0.205, 0.005);

  const torsoGeom = mergeInteriorGeometries([chest, shoulderL, shoulderR, neck]);
  chest.dispose();
  shoulderL.dispose();
  shoulderR.dispose();
  neck.dispose();

  // Head + contoured hair cap centered near local y=0, matching slot.y + 0.54
  const cranium = new THREE.SphereGeometry(0.098, 12, 10);
  cranium.scale(0.92, 1.12, 1.0);

  const hairCap = new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hairCap.scale(0.94, 1.08, 1.04);
  hairCap.rotateX(-0.22);
  hairCap.translate(0, 0.012, -0.008);

  const headGeom = mergeInteriorGeometries([cranium, hairCap]);
  cranium.dispose();
  hairCap.dispose();

  return { torsoGeom, headGeom };
}

/**
 * Draped pleated window curtain panel with subtle inward curtain-fold curvature.
 */
export function makePleatedCurtainGeometry(
  height = 0.86,
  widthZ = 0.26
): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(widthZ, height, 8, 10);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // along Z when rotated Y = Math.PI/2
    const y = pos.getY(i);
    const vNorm = (y + height * 0.5) / height; // 0 bottom .. 1 top
    const pleatWave = Math.sin((x / widthZ) * Math.PI * 6) * 0.016;
    // Slight inward cinch near mid-height like a gathered tie-back curtain
    const waistCinch = Math.sin(vNorm * Math.PI) * 0.012;
    pos.setZ(i, pleatWave + waistCinch);
  }
  geom.rotateY(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}
