import * as THREE from 'three';
import {
  BusCategory,
  BusLivery,
  getBusDesignSpec,
  MIRROR_STYLES,
  TYRE_STYLES,
  UPHOLSTERY_STYLES,
  WHEEL_STYLES,
} from './constants';
import { VehicleConditionState } from './gameStore';
import {
  CockpitVariantId,
  createBusFloorTexture,
  createBusSideLiveryTexture,
  createCurtainFabricTexture,
  createDamageTextures,
  createDashLeatherStitchTexture,
  createDashPlasticTexture,
  createDigitalClockFaceTexture,
  createEmergencyExitSignTexture,
  createFastagStickerTexture,
  createHGateCapTexture,
  createInteriorPanelTexture,
  createLiveDashboardController,
  createRadioHeadUnitTexture,
  createSeatFabricTexture,
  createShopSignTexture,
  createSteeringGripTexture,
  createTempleGopuramTexture,
  createTempleWallTexture,
  createTerminalBoardTexture,
  createWelcomeArchTexture,
  createWoodTrimTexture,
  DASH_DIAL_LAYOUT,
  getCockpitVariantProfile,
  LiveCockpitMetrics,
} from './textures';
import {
  makeAntimacassarCoverGeom,
  makeCabFanGroup,
  makeContouredArmrestGeom,
  makeContouredSeatBackGeom,
  makeContouredSeatCushionGeom,
  makeContouredSeatRearShellGeom,
  makeCurvedBinnacleHoodGeometry,
  makeErgonomicShiftKnobGeometry,
  makeHandStrapLoopGeom,
  makeHelicalPaCordGeometry,
  makePleatedCurtainGeometry,
  makeRoundAirVentGroup,
  makeSculptedBrassIdolGroup,
  makeSculptedDashCowlGeometry,
  makeSculptedDashPadGeometry,
  makeSculptedHandAssembly,
  makeSculptedPassengerGeometries,
  makeSeatSuspensionBellowsGeometry,
  makeShifterBellowsGeometry,
  makeSteelFlaskGeometry,
  makeTubularSeatFrameGeom,
} from './busInteriorGeometry';

export type CockpitActionId =
  | 'ignition'
  | 'headlights'
  | 'highBeam'
  | 'leftInd'
  | 'rightInd'
  | 'hazard'
  | 'wiperSpeed'
  | 'horn'
  | 'door'
  | 'parkingBrake'
  | 'cabinLight'
  | 'dashDimmer'
  | 'seatbelt'
  | 'mirrorAdjust'
  | 'gearUp'
  | 'gearDown'
  | 'indCycle';

/**
 * Creates high-res procedural LED destination board texture
 */
export function createLedBoardTexture(tamilText: string, englishText: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#04060a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Authentic LED dot matrix pixel grid
  ctx.fillStyle = '#0c131d';
  for (let x = 0; x < canvas.width; x += 8) {
    for (let y = 0; y < canvas.height; y += 8) {
      ctx.fillRect(x, y, 5, 5);
    }
  }

  ctx.shadowColor = '#fbbf24';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 64px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tamilText, canvas.width / 2, 76);

  ctx.font = 'bold 50px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#38bdf8';
  ctx.shadowColor = '#0284c7';
  ctx.shadowBlur = 10;
  ctx.fillText(englishText, canvas.width / 2, 178);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createTireTreadTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#191a1f';
  ctx.fillRect(0, 0, 256, 256);

  // Heavy commercial radial highway tread ribs & sipes
  ctx.fillStyle = '#09090b';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(14, y, 54, 9);
    ctx.fillRect(88, y + 6, 80, 7);
    ctx.fillRect(188, y, 54, 9);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 5);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/**
 * Builds a high-detail composite Coimbatore Private Bus (Ashok Leyland / BharatBenz Coach Style)
 */
export function createCoimbatoreBus(
  livery: BusLivery,
  anisotropy: number = 4,
  isSoftwareGl: boolean = false
): {
  busGroup: THREE.Group;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Group[];
  steeringWheel: THREE.Object3D;
  leftHeadlight: THREE.SpotLight;
  rightHeadlight: THREE.SpotLight;
  cabinLight: THREE.PointLight;
  rearCabinLight?: THREE.PointLight;
  doorsMesh: THREE.Object3D;
  updateLivery: (
    newL: BusLivery,
    custom?: {
      bodyColorHex?: number;
      stripeColorHex?: number;
      registrationNumber?: string;
      upholsteryId?: string;
      wheelStyleId?: string;
      headlightStyleId?: string;
      mirrorStyleId?: string;
      tyreStyleId?: string;
      dashAccessoryId?: string;
    }
  ) => void;
  updateWheelTurn: (turnAngle: number, rollAngle: number, roughnessVib?: number, time?: number) => void;
  setDoorOpen: (isOpen: boolean) => void;
  setLuggageOpen?: (isOpen: boolean) => void;
  hasLuggageBays?: () => boolean;
  setCabinComfortState?: (opts: {
    windowsOpen: boolean;
    curtainsClosed: boolean;
    acOn: boolean;
    readingLightsOn?: boolean;
    seatsReclined?: boolean;
  }) => void;
  updateLedDestination?: (tamilText: string, englishText: string) => void;
  setSeatedPassengerCount?: (count: number) => void;
  getSeatCapacity?: () => number;
  allowsStanding?: () => boolean;
  updateWipers: (isRaining: boolean, timeOrPhase: number, intensityOrUseDirect?: number | boolean) => void;
  updateWetLook: (wetness: number | boolean) => void;
  setDirtLevel?: (dirtPct: number) => void;
  setReflectionIntensity?: (mult: number) => void;
  applyDamageVisuals?: (condition: VehicleConditionState) => void;
  updateDashboard?: (metrics: LiveCockpitMetrics) => void;
  updateDashNeedles?: (
    dt: number,
    metrics: {
      speedKmh: number;
      rpm: number;
      engineRunning?: boolean;
      airPressurePrimaryPsi?: number;
      airPressureSecondaryPsi?: number;
      airPressurePsi?: number;
      fuelPct: number;
      engineTempC: number;
      batteryVolts?: number;
      dashBrightness?: number;
    }
  ) => void;
  cockpitClickables: THREE.Object3D[];
  mirrors: {
    busLeftGlass: THREE.Mesh;
    busRightGlass: THREE.Mesh;
    interiorGlass: THREE.Mesh;
    busLeftHead: THREE.Object3D;
    busRightHead: THREE.Object3D;
    interiorHead: THREE.Object3D;
    setMirrorAngle: (wide: boolean, yawOffset?: number, pitchOffset?: number) => void;
    setLiveMirrorTextures: (
      enabled: boolean,
      busLeftTex?: THREE.Texture | null,
      busRightTex?: THREE.Texture | null,
      interiorTex?: THREE.Texture | null
    ) => void;
  };
  getCockpitVariantId: () => CockpitVariantId;
  setSignalStates?: (opts: {
    headlights: boolean;
    parkingLights?: boolean;
    highBeam?: boolean;
    braking: boolean;
    serviceBrakePedal?: number;
    parkingBrake?: boolean;
    engineRunning?: boolean;
    hazardLights?: boolean;
    wiperSpeed?: 0 | 1 | 2 | 3;
    doorOpen?: boolean;
    cabinLightOn?: boolean;
    seatbeltOn?: boolean;
    dashBrightness?: number;
    reverse: boolean;
    leftSignal: boolean;
    rightSignal: boolean;
    gear: string;
    gearShiftAnim?: number;
    clutchPressed?: boolean;
    throttle?: number;
    rollTilt?: number;
    time: number;
  }) => void;
} {
  const busGroup = new THREE.Group();

  // Calibrated PBR Materials
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: livery.bodyColorHex,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });

  const stripeMaterial = new THREE.MeshPhysicalMaterial({
    color: livery.stripeColorHex,
    roughness: 0.25,
    metalness: 0.4,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });

  const roofMaterial = new THREE.MeshStandardMaterial({
    color: livery.roofColorHex,
    roughness: 0.48,
    metalness: 0.15,
  });

  const chromeMaterial = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.08,
    metalness: 0.96,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x162436,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: isSoftwareGl ? 0.30 : 0.34,
    depthWrite: false,
  });

  // Crystal-clear laminated front windshield glass so cockpit drivers see outside roads brightly
  const frontWindshieldMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.03,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: isSoftwareGl ? 0.14 : 0.17,
    envMapIntensity: 0.65,
    depthWrite: false,
  });

  const blackTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.78,
    metalness: 0.18,
  });

  // Procedural Interior Materials (Anti-Slip Floor, Light Pearl Ceiling/Walls, Textured Upholstery)
  const floorTexSet = createBusFloorTexture(anisotropy);
  const interiorFloorMat = new THREE.MeshStandardMaterial({
    map: floorTexSet.map,
    bumpMap: floorTexSet.bumpMap,
    bumpScale: 0.016,
    roughness: 0.86,
    metalness: 0.06,
  });

  const panelTexSet = createInteriorPanelTexture(anisotropy);
  const interiorPanelMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf3,
    map: panelTexSet.map,
    bumpMap: panelTexSet.bumpMap,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.05,
  });

  const interiorLowerWallMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    map: panelTexSet.map,
    bumpMap: panelTexSet.bumpMap,
    bumpScale: 0.01,
    roughness: 0.78,
    metalness: 0.06,
  });

  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
    metalness: 0.1,
  });

  // 1. Heavy Chassis Frame & Recessed Undercarriage
  const chassisMesh = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.36, 9.65), blackTrimMaterial);
  chassisMesh.position.set(0, 0.48, 0);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  busGroup.add(chassisMesh);

  // Side Diesel Fuel Tank & Battery Box (authentic under-skirt mechanical detail)
  const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.35, 14), chromeMaterial);
  fuelTank.rotation.x = Math.PI / 2;
  fuelTank.position.set(-1.18, 0.56, 0.6);
  busGroup.add(fuelTank);

  // Rear Tail Assembly Group (translates dynamically along Z per coach overhang: Mini 7.6m -> Volvo 13.8m)
  const rearTailGroup = new THREE.Group();
  busGroup.add(rearTailGroup);

  // Exhaust tailpipe (rear left)
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 12), chromeMaterial);
  exhaustPipe.rotation.x = Math.PI / 2;
  exhaustPipe.position.set(-0.92, 0.42, -4.75);
  rearTailGroup.add(exhaustPipe);

  // 2. Hollow Composite Cabin Lower Body Shell (Real Open Doorways + Recessed Passenger Stairwell)
  const lowerBodySideLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 9.5), bodyMaterial);
  lowerBodySideLeft.position.set(-1.21, 1.2, 0);
  lowerBodySideLeft.castShadow = true;
  lowerBodySideLeft.receiveShadow = true;

  // Kerbside (+X) lower skirts split cleanly around front door (z: 2.24..3.16), low-floor center door (z: -1.20..0.0), & rear Town door (z: -3.01..-2.09)
  const kerbSkirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 1.59), bodyMaterial);
  kerbSkirtFront.position.set(1.21, 1.2, 3.955);
  kerbSkirtFront.castShadow = true;
  const kerbSkirtMidFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 2.24), bodyMaterial);
  kerbSkirtMidFront.position.set(1.21, 1.2, 1.12);
  kerbSkirtMidFront.castShadow = true;
  const centerDoorLowerInfill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 1.20), bodyMaterial);
  centerDoorLowerInfill.position.set(1.21, 1.2, -0.60);
  centerDoorLowerInfill.castShadow = true;
  const kerbSkirtMidRear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.89), bodyMaterial);
  kerbSkirtMidRear.position.set(1.21, 1.2, -1.645);
  kerbSkirtMidRear.castShadow = true;
  const kerbSkirtRear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 1.74), bodyMaterial);
  kerbSkirtRear.position.set(1.21, 1.2, -3.88);
  kerbSkirtRear.castShadow = true;

  // Solid lower infill over rear Town door opening when driving coach/express/sleeper variants
  const rearDoorLowerInfill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.92), bodyMaterial);
  rearDoorLowerInfill.position.set(1.21, 1.2, -2.55);
  busGroup.add(
    lowerBodySideLeft,
    kerbSkirtFront,
    kerbSkirtMidFront,
    centerDoorLowerInfill,
    kerbSkirtMidRear,
    kerbSkirtRear,
    rearDoorLowerInfill
  );

  // Low-Floor City Bus Deep-Cut Side Skirts & Center-Door Split (never crosses front door z=2.24..3.16)
  const lowFloorSkirtGroup = new THREE.Group();
  const lfSkirtLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 9.1), bodyMaterial);
  lfSkirtLeft.position.set(-1.21, 0.52, -0.05);
  const lfSkirtRFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 1.48), bodyMaterial);
  lfSkirtRFront.position.set(1.21, 0.52, 3.96);
  const lfSkirtRMidFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 2.04), bodyMaterial);
  lfSkirtRMidFront.position.set(1.21, 0.52, 1.14);
  const lfSkirtRRear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 3.25), bodyMaterial);
  lfSkirtRRear.position.set(1.21, 0.52, -2.98);
  // Blue/cyan low-floor lower accent band
  const lfAccentL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.10, 9.0), stripeMaterial);
  lfAccentL.position.set(-1.22, 0.44, -0.05);
  lowFloorSkirtGroup.add(lfSkirtLeft, lfSkirtRFront, lfSkirtRMidFront, lfSkirtRRear, lfAccentL);
  busGroup.add(lowFloorSkirtGroup);

  // Anti-slip Commercial Rubber Floor Deck (notched cleanly at front stairwell x=+0.68..1.25, z=2.24..3.16)
  const mainCabinFloor = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.08, 6.96), interiorFloorMat);
  mainCabinFloor.position.set(0, 0.92, -1.24);
  mainCabinFloor.receiveShadow = true;
  const frontCabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.08, 2.38), interiorFloorMat);
  frontCabFloor.position.set(-0.24, 0.92, 3.43);
  frontCabFloor.receiveShadow = true;
  const frontBulkheadDeck = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 1.46), interiorFloorMat);
  frontBulkheadDeck.position.set(0.91, 0.92, 3.89);

  // Center aisle yellow safety edge strips (offset Y + polygonOffset for zero Z-fighting)
  const aisleTapeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const aisleStripL = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 6.8), aisleTapeMat);
  aisleStripL.rotation.x = -Math.PI / 2;
  aisleStripL.position.set(-0.28, 0.962, -1.16);
  const aisleStripR = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 6.8), aisleTapeMat);
  aisleStripR.rotation.x = -Math.PI / 2;
  aisleStripR.position.set(0.28, 0.962, -1.16);
  busGroup.add(mainCabinFloor, frontCabFloor, frontBulkheadDeck, aisleStripL, aisleStripR);

  // Recessed 2-Step Diamond-Plate Passenger Entry Stairwell (Front Door z=2.24..3.16, +X kerbside)
  const stepwellGroup = new THREE.Group();
  const stepPlateMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65, metalness: 0.45 });
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.90), stepPlateMat);
  step1.position.set(0.95, 0.46, 2.70);
  const step1Nosing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.90), aisleTapeMat);
  step1Nosing.position.set(1.22, 0.465, 2.70);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.90), stepPlateMat);
  step2.position.set(0.84, 0.71, 2.70);
  const step2Nosing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.90), aisleTapeMat);
  step2Nosing.position.set(1.01, 0.715, 2.70);
  const stepRiserInner = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.90), stepPlateMat);
  stepRiserInner.position.set(0.67, 0.70, 2.70);
  const stepSideFront = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.04), interiorLowerWallMat);
  stepSideFront.position.set(0.94, 0.70, 3.15);
  const stepSideRear = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.04), interiorLowerWallMat);
  stepSideRear.position.set(0.94, 0.70, 2.25);
  const stepLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfacc15,
    emissiveIntensity: 1.1,
  });
  const stepCourtesyLamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.24), stepLightMat);
  stepCourtesyLamp.position.set(0.70, 0.86, 2.70);
  // Chrome entry boarding grab rail
  const entryRailV = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.38, 8), chromeMaterial);
  entryRailV.position.set(0.86, 1.66, 2.24);
  const entryRailH = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), chromeMaterial);
  entryRailH.rotation.z = Math.PI / 2;
  entryRailH.position.set(1.03, 1.48, 2.24);
  stepwellGroup.add(
    step1,
    step1Nosing,
    step2,
    step2Nosing,
    stepRiserInner,
    stepSideFront,
    stepSideRear,
    stepCourtesyLamp,
    entryRailV,
    entryRailH
  );
  busGroup.add(stepwellGroup);

  // Interior Lower Wall Trim Panels & Window Sill Moldings + Rear Wheelhouse Humps
  const innerWallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 8.9), interiorLowerWallMat);
  innerWallLeft.position.set(-1.155, 1.39, -0.15);
  const innerWallRightMidFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 2.22), interiorLowerWallMat);
  innerWallRightMidFront.position.set(1.155, 1.39, 1.11);
  const centerDoorWallInfill = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 1.20), interiorLowerWallMat);
  centerDoorWallInfill.position.set(1.155, 1.39, -0.60);
  const innerWallRightMidRear = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 0.88), interiorLowerWallMat);
  innerWallRightMidRear.position.set(1.155, 1.39, -1.64);
  const innerWallRightRear = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 1.66), interiorLowerWallMat);
  innerWallRightRear.position.set(1.155, 1.39, -3.86);
  const innerWallRightFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 1.42), interiorLowerWallMat);
  innerWallRightFront.position.set(1.155, 1.39, 3.89);
  const sillL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 8.9), blackTrimMaterial);
  sillL.position.set(-1.145, 1.83, -0.15);
  const sillRMidFront = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 2.22), blackTrimMaterial);
  sillRMidFront.position.set(1.145, 1.83, 1.11);
  const sillRCenterInfill = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 1.20), blackTrimMaterial);
  sillRCenterInfill.position.set(1.145, 1.83, -0.60);
  const sillRMidRear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.88), blackTrimMaterial);
  sillRMidRear.position.set(1.145, 1.83, -1.64);
  const wheelHumpL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 1.16), interiorFloorMat);
  wheelHumpL.position.set(-0.92, 1.04, -2.5);
  const wheelHumpR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 1.16), interiorFloorMat);
  wheelHumpR.position.set(0.92, 1.04, -2.5);
  busGroup.add(
    innerWallLeft,
    innerWallRightMidFront,
    centerDoorWallInfill,
    innerWallRightMidRear,
    innerWallRightRear,
    innerWallRightFront,
    sillL,
    sillRMidFront,
    sillRCenterInfill,
    sillRMidRear,
    wheelHumpL,
    wheelHumpR
  );

  // Side livery metal panels with rivet/seam bump map (split cleanly around kerbside doorways!)
  const sideTexSet = createBusSideLiveryTexture(livery, anisotropy);
  const liveryPlaneGeom = new THREE.PlaneGeometry(8.95, 1.12);
  const liveryPlaneMat = new THREE.MeshPhysicalMaterial({
    map: sideTexSet.map,
    bumpMap: sideTexSet.bumpMap,
    bumpScale: 0.015,
    roughness: 0.25,
    metalness: 0.25,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });

  const leftDecal = new THREE.Mesh(liveryPlaneGeom, liveryPlaneMat);
  leftDecal.position.set(-1.26, 1.2, 0);
  leftDecal.rotation.y = -Math.PI / 2;
  busGroup.add(leftDecal);

  // Kerbside (+X) decal planes split at front doorway (z=2.24..3.16) & low-floor center exit (z=-1.20..0.0)
  const rightDecalMidFront = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.12), liveryPlaneMat);
  rightDecalMidFront.position.set(1.26, 1.2, 1.12);
  rightDecalMidFront.rotation.y = Math.PI / 2;
  const centerDoorDecalInfill = new THREE.Mesh(new THREE.PlaneGeometry(1.20, 1.12), liveryPlaneMat);
  centerDoorDecalInfill.position.set(1.26, 1.2, -0.60);
  centerDoorDecalInfill.rotation.y = Math.PI / 2;
  const rightDecalMidRear = new THREE.Mesh(new THREE.PlaneGeometry(3.52, 1.12), liveryPlaneMat);
  rightDecalMidRear.position.set(1.26, 1.2, -2.96);
  rightDecalMidRear.rotation.y = Math.PI / 2;
  const rightDecalFront = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.12), liveryPlaneMat);
  rightDecalFront.position.set(1.26, 1.2, 3.94);
  rightDecalFront.rotation.y = Math.PI / 2;
  busGroup.add(rightDecalMidFront, centerDoorDecalInfill, rightDecalMidRear, rightDecalFront);

  // Localized Visual Damage Decals (scratches/dents + shattered windshield layer)
  const damageTexSet = createDamageTextures(anisotropy);
  const physLeftPanelDamageMat = new THREE.MeshStandardMaterial({
    map: damageTexSet.dentScratchMap,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    roughness: 0.72,
  });
  const physRightPanelDamageMat = physLeftPanelDamageMat.clone();
  const frontDamageMat = physLeftPanelDamageMat.clone();
  const rearDamageMat = physLeftPanelDamageMat.clone();

  // +X is physical left (door side), -X is physical right (driver side)
  const physLeftPanelDamageOverlay = new THREE.Mesh(new THREE.PlaneGeometry(6.35, 1.1), physLeftPanelDamageMat);
  physLeftPanelDamageOverlay.position.set(1.268, 1.22, -1.05);
  physLeftPanelDamageOverlay.rotation.y = Math.PI / 2;
  physLeftPanelDamageOverlay.visible = false;

  const physRightPanelDamageOverlay = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.1), physRightPanelDamageMat);
  physRightPanelDamageOverlay.position.set(-1.268, 1.22, 0);
  physRightPanelDamageOverlay.rotation.y = -Math.PI / 2;
  physRightPanelDamageOverlay.visible = false;

  const frontDamageOverlay = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.05), frontDamageMat);
  frontDamageOverlay.position.set(0, 1.2, 4.905);
  frontDamageOverlay.visible = false;

  const rearDamageOverlay = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.05), rearDamageMat);
  rearDamageOverlay.position.set(0, 1.2, -4.775);
  rearDamageOverlay.rotation.y = Math.PI;
  rearDamageOverlay.visible = false;

  busGroup.add(
    physLeftPanelDamageOverlay,
    physRightPanelDamageOverlay,
    frontDamageOverlay,
    rearDamageOverlay
  );

  // Wheel arch rubber flares (rear arches grouped for short-WB / long-WB offset)
  const archGeom = new THREE.TorusGeometry(0.66, 0.08, 8, 16, Math.PI);
  const frontArchL = new THREE.Mesh(archGeom, blackTrimMaterial);
  frontArchL.position.set(-1.24, 0.56, 3.0);
  frontArchL.rotation.y = Math.PI / 2;
  const frontArchR = new THREE.Mesh(archGeom, blackTrimMaterial);
  frontArchR.position.set(1.24, 0.56, 3.0);
  frontArchR.rotation.y = Math.PI / 2;
  busGroup.add(frontArchL, frontArchR);

  const rearAxleDecorGroup = new THREE.Group();
  const rearArchL = new THREE.Mesh(archGeom, blackTrimMaterial);
  rearArchL.position.set(-1.24, 0.56, -2.5);
  rearArchL.rotation.y = Math.PI / 2;
  const rearArchR = new THREE.Mesh(archGeom, blackTrimMaterial);
  rearArchR.position.set(1.24, 0.56, -2.5);
  rearArchR.rotation.y = Math.PI / 2;
  rearAxleDecorGroup.add(rearArchL, rearArchR);
  busGroup.add(rearAxleDecorGroup);

  // 3. Upper Window Frame Pillars (A, B, C, D pillars + vertical sashes)
  const pillarGeom = new THREE.BoxGeometry(0.14, 1.15, 0.16);
  const pillarZCoords = [4.62, 3.4, 2.0, 0.65, -0.7, -2.05, -3.4, -4.65];
  const rearEndPillarGroup = new THREE.Group();
  busGroup.add(rearEndPillarGroup);
  pillarZCoords.forEach((pz, pIdx) => {
    const lp = new THREE.Mesh(pillarGeom, bodyMaterial);
    lp.position.set(-1.2, 2.34, pz);
    lp.castShadow = true;

    const rp = new THREE.Mesh(pillarGeom, bodyMaterial);
    rp.position.set(1.2, 2.34, pz);
    rp.castShadow = true;
    if (pIdx === pillarZCoords.length - 1) {
      rearEndPillarGroup.add(lp, rp);
    } else {
      busGroup.add(lp, rp);
    }
  });

  // Rear bulkhead solid panel with rear glass window + rear chrome bumper (inside rearTailGroup)
  const rearUpper = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.45, 0.15), bodyMaterial);
  rearUpper.position.set(0, 2.7, -4.68);
  rearTailGroup.add(rearUpper);

  const rearLower = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.15, 0.15), bodyMaterial);
  rearLower.position.set(0, 1.2, -4.68);
  rearTailGroup.add(rearLower);

  const rearBumperMesh = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.28, 0.22), chromeMaterial);
  rearBumperMesh.position.set(0, 0.58, -4.82);
  rearBumperMesh.castShadow = true;
  rearTailGroup.add(rearBumperMesh);

  // Rear BS6 Engine Compartment Louvers + Twin Stainless Exhaust Tips
  const rearLouverPlate = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 0.04), blackTrimMaterial);
  rearLouverPlate.position.set(0, 1.18, -4.76);
  rearTailGroup.add(rearLouverPlate);
  const rearLouverSlatGeom = new THREE.BoxGeometry(1.42, 0.028, 0.06);
  for (let ly = 0.98; ly <= 1.38; ly += 0.095) {
    const slat = new THREE.Mesh(rearLouverSlatGeom, chromeMaterial);
    slat.position.set(0, ly, -4.77);
    rearTailGroup.add(slat);
  }
  const exhaustTipGeom = new THREE.CylinderGeometry(0.048, 0.052, 0.26, 10);
  exhaustTipGeom.rotateX(Math.PI / 2);
  [-0.86, -0.98].forEach((ex) => {
    const tip = new THREE.Mesh(exhaustTipGeom, chromeMaterial);
    tip.position.set(ex, 0.44, -4.84);
    rearTailGroup.add(tip);
  });

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.06), glassMaterial);
  rearGlass.position.set(0, 2.22, -4.68);
  rearTailGroup.add(rearGlass);

  // Distinct Rear Tail Style Modules (Vertical LED Pillars for SETC/Low-Floor/Sleeper, Luxury Diffuser for Volvo)
  const rearLedPillarGroup = new THREE.Group();
  const rearPillarLampMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  [-1.12, 1.12].forEach((rx) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.18, 0.09), blackTrimMaterial);
    housing.position.set(rx, 1.62, -4.76);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.06, 0.05), rearPillarLampMat);
    bar.position.set(rx, 1.62, -4.80);
    rearLedPillarGroup.add(housing, bar);
  });
  const rearSpoilerBrakeBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.065, 0.10), rearPillarLampMat);
  rearSpoilerBrakeBar.position.set(0, 3.04, -4.76);
  rearLedPillarGroup.add(rearSpoilerBrakeBar);
  rearTailGroup.add(rearLedPillarGroup);

  const rearLuxuryDiffuserGroup = new THREE.Group();
  const diffuserMask = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.44, 0.12), blackTrimMaterial);
  diffuserMask.position.set(0, 0.56, -4.80);
  const rearGlassBackMask = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.96, 0.05), blackTrimMaterial);
  rearGlassBackMask.position.set(0, 2.18, -4.71);
  [0.72, 0.88, -0.72, -0.88].forEach((tx) => {
    const quadTip = new THREE.Mesh(exhaustTipGeom, chromeMaterial);
    quadTip.position.set(tx, 0.42, -4.88);
    rearLuxuryDiffuserGroup.add(quadTip);
  });
  rearLuxuryDiffuserGroup.add(diffuserMask, rearGlassBackMask);
  rearTailGroup.add(rearLuxuryDiffuserGroup);

  // Extended Body Hull Sleeves (unit Z=1.0 centered at 0 inside group so scale.z matches any long-overhang coach cleanly)
  const rearExtendHullGroup = new THREE.Group();
  const extLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 1.0), bodyMaterial);
  extLeftWall.position.set(-1.21, 1.2, 0);
  const extRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 1.0), bodyMaterial);
  extRightWall.position.set(1.21, 1.2, 0);
  const extLeftWin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.94, 0.96), glassMaterial);
  extLeftWin.position.set(-1.19, 2.34, 0);
  const extRightWin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.94, 0.96), glassMaterial);
  extRightWin.position.set(1.19, 2.34, 0);
  const extRoof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 1.0), roofMaterial);
  extRoof.position.set(0, 3.04, 0);
  const extFloor = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.08, 1.0), interiorFloorMat);
  extFloor.position.set(0, 0.92, 0);
  rearExtendHullGroup.add(extLeftWall, extRightWall, extLeftWin, extRightWin, extRoof, extFloor);
  busGroup.add(rearExtendHullGroup);

  // 4. Aerodynamic Sculpted Front Nose & Sloped Panoramic Windshield
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.12, 0.35), bodyMaterial);
  frontNose.position.set(0, 1.2, 4.72);
  frontNose.castShadow = true;
  busGroup.add(frontNose);

  // Rounded front brow above windshield (holds LED board)
  const browMesh = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.42, 0.4), bodyMaterial);
  browMesh.position.set(0, 2.86, 4.62);
  browMesh.rotation.x = 0.12;
  busGroup.add(browMesh);

  // Sloped panoramic windshield glass + ceramic black frit perimeter border + FASTag decal
  const windshieldMesh = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.12, 0.035), frontWindshieldMat);
  windshieldMesh.position.set(0, 2.24, 4.74);
  windshieldMesh.rotation.x = -0.14;
  windshieldMesh.renderOrder = 3;
  busGroup.add(windshieldMesh);

  // Inner windshield rubber gasket / ceramic frit border + FASTag RFID toll sticker
  const windshieldFritGroup = new THREE.Group();
  windshieldFritGroup.position.set(0, 2.24, 4.715);
  windshieldFritGroup.rotation.x = -0.14;
  const fritTop = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.055, 0.015), blackTrimMaterial);
  fritTop.position.set(0, 0.53, 0);
  const fritBot = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.045, 0.015), blackTrimMaterial);
  fritBot.position.set(0, -0.535, 0);
  const fritLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.12, 0.015), blackTrimMaterial);
  fritLeft.position.set(-1.10, 0, 0);
  const fritRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.12, 0.015), blackTrimMaterial);
  fritRight.position.set(1.10, 0, 0);
  const fastagTex = createFastagStickerTexture(anisotropy);
  const fastagSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.06),
    new THREE.MeshBasicMaterial({ map: fastagTex, side: THREE.DoubleSide })
  );
  fastagSticker.position.set(0.08, 0.44, -0.012);
  fastagSticker.rotation.y = Math.PI;
  windshieldFritGroup.add(fritTop, fritBot, fritLeft, fritRight, fastagSticker);
  busGroup.add(windshieldFritGroup);

  // Low-floor deep-cut front windshield lower glass apron + aerodynamic raked sun-visor
  const lowFloorWindshieldDropMesh = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.24, 0.035), frontWindshieldMat);
  lowFloorWindshieldDropMesh.position.set(0, 1.62, 4.82);
  lowFloorWindshieldDropMesh.rotation.x = -0.1;
  busGroup.add(lowFloorWindshieldDropMesh);

  const aeroSunVisor = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.14, 0.28), blackTrimMaterial);
  aeroSunVisor.position.set(0, 2.75, 4.84);
  aeroSunVisor.rotation.x = 0.22;
  busGroup.add(aeroSunVisor);

  const windshieldCrackMat = new THREE.MeshBasicMaterial({
    map: damageTexSet.windshieldCrackTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const windshieldCrackOverlay = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.08), windshieldCrackMat);
  windshieldCrackOverlay.position.set(0, 2.24, 4.778);
  windshieldCrackOverlay.rotation.x = -0.14;
  windshieldCrackOverlay.renderOrder = 4;
  windshieldCrackOverlay.visible = false;
  busGroup.add(windshieldCrackOverlay);

  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.14, 0.08), blackTrimMaterial);
  centerMullion.position.set(0, 2.24, 4.75);
  centerMullion.rotation.x = -0.14;
  busGroup.add(centerMullion);

  // Individually Framed Bay Windows (Zero Z-fighting or overlap with Pillars or Doors)
  const windowBayIntervals: Array<{ zMax: number; zMin: number; isFrontDoorBay?: boolean; isRearDoorBay?: boolean }> = [
    { zMax: 4.62, zMin: 3.4 },
    { zMax: 3.4, zMin: 2.0, isFrontDoorBay: true },
    { zMax: 2.0, zMin: 0.65 },
    { zMax: 0.65, zMin: -0.7 },
    { zMax: -0.7, zMin: -2.05 },
    { zMax: -2.05, zMin: -3.4, isRearDoorBay: true },
    { zMax: -3.4, zMin: -4.65 },
  ];
  const rightSlidingSashes: THREE.Mesh[] = [];
  const leftSlidingSashes: THREE.Mesh[] = [];
  const rearBayWindowGroup = new THREE.Group();
  busGroup.add(rearBayWindowGroup);
  const lowFloorDeepGlassGroup = new THREE.Group();
  busGroup.add(lowFloorDeepGlassGroup);
  const centerBayWindowGroup = new THREE.Group();
  busGroup.add(centerBayWindowGroup);
  const centerDoorTransomGroup = new THREE.Group();
  busGroup.add(centerDoorTransomGroup);

  windowBayIntervals.forEach((bay, bIdx) => {
    const bayLen = bay.zMax - bay.zMin - 0.16;
    const bayZ = (bay.zMax + bay.zMin) * 0.5;
    if (bayLen <= 0.1) return;
    const targetParent = bIdx === windowBayIntervals.length - 1 ? rearBayWindowGroup : busGroup;

    // Driver side (-X): full framed glazing + horizontal sliding sash
    const winL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.94, bayLen), glassMaterial);
    winL.position.set(-1.19, 2.34, bayZ);
    winL.renderOrder = 2;
    const sashL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, bayLen), chromeMaterial);
    sashL.position.set(-1.18, 2.36, bayZ);
    leftSlidingSashes.push(sashL);
    targetParent.add(winL, sashL);

    if (bIdx < windowBayIntervals.length - 1) {
      const deepL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.34, bayLen), glassMaterial);
      deepL.position.set(-1.205, 1.70, bayZ);
      lowFloorDeepGlassGroup.add(deepL);
      if (!bay.isFrontDoorBay && bIdx !== 3) {
        const deepR = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.34, bayLen), glassMaterial);
        deepR.position.set(1.205, 1.70, bayZ);
        lowFloorDeepGlassGroup.add(deepR);
      }
    }

    // Kerbside (+X): leave doorway bay clear for folding door + upper transom glass
    if (bay.isFrontDoorBay) {
      const transomGlass = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, bayLen), glassMaterial);
      transomGlass.position.set(1.19, 2.66, bayZ);
      transomGlass.renderOrder = 2;
      const doorHeaderBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, bayLen), blackTrimMaterial);
      doorHeaderBar.position.set(1.18, 2.46, bayZ);
      targetParent.add(transomGlass, doorHeaderBar);
    } else if (bIdx === 3) {
      // Center exit door bay (z=-0.7..0.65): toggle full window vs low-floor exit transom
      const winR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.94, bayLen), glassMaterial);
      winR.position.set(1.19, 2.34, bayZ);
      winR.renderOrder = 2;
      const sashR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, bayLen), chromeMaterial);
      sashR.position.set(1.18, 2.36, bayZ);
      rightSlidingSashes.push(sashR);
      centerBayWindowGroup.add(winR, sashR);

      const midTransomGlass = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, bayLen), glassMaterial);
      midTransomGlass.position.set(1.19, 2.66, bayZ);
      midTransomGlass.renderOrder = 2;
      const midHeaderBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, bayLen), blackTrimMaterial);
      midHeaderBar.position.set(1.18, 2.46, bayZ);
      centerDoorTransomGroup.add(midTransomGlass, midHeaderBar);
    } else {
      const winR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.94, bayLen), glassMaterial);
      winR.position.set(1.19, 2.34, bayZ);
      winR.renderOrder = 2;
      const sashR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, bayLen), chromeMaterial);
      sashR.position.set(1.18, 2.36, bayZ);
      rightSlidingSashes.push(sashR);
      targetParent.add(winR, sashR);
    }
  });

  const sideWinCrackMatLeft = new THREE.MeshBasicMaterial({
    map: damageTexSet.sideWindowCrackTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const sideWinCrackMatRight = sideWinCrackMatLeft.clone();
  const physLeftWindowCrackOverlay = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.92), sideWinCrackMatLeft);
  physLeftWindowCrackOverlay.position.set(1.236, 2.34, 0.05);
  physLeftWindowCrackOverlay.rotation.y = Math.PI / 2;
  physLeftWindowCrackOverlay.renderOrder = 4;
  physLeftWindowCrackOverlay.visible = false;

  const physRightWindowCrackOverlay = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.92), sideWinCrackMatRight);
  physRightWindowCrackOverlay.position.set(-1.236, 2.34, 0.05);
  physRightWindowCrackOverlay.rotation.y = -Math.PI / 2;
  physRightWindowCrackOverlay.renderOrder = 4;
  physRightWindowCrackOverlay.visible = false;
  busGroup.add(physLeftWindowCrackOverlay, physRightWindowCrackOverlay);

  // Windshield wipers with realistic bottom pivot arms
  const wiperArmGeom = new THREE.BoxGeometry(0.035, 0.56, 0.035);
  wiperArmGeom.translate(0, 0.28, 0);

  const leftWiperGroup = new THREE.Group();
  leftWiperGroup.position.set(-0.55, 1.78, 4.82);
  leftWiperGroup.rotation.x = -0.14;
  leftWiperGroup.add(new THREE.Mesh(wiperArmGeom, blackTrimMaterial));
  leftWiperGroup.rotation.z = -0.38;

  const rightWiperGroup = new THREE.Group();
  rightWiperGroup.position.set(0.55, 1.78, 4.82);
  rightWiperGroup.rotation.x = -0.14;
  rightWiperGroup.add(new THREE.Mesh(wiperArmGeom, blackTrimMaterial));
  rightWiperGroup.rotation.z = -0.38;
  busGroup.add(leftWiperGroup, rightWiperGroup);

  // 5. LED Destination Boards (Front & Rear)
  const ledTexture = createLedBoardTexture(livery.ledTamil, livery.ledEnglish);
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTexture,
    emissive: 0xffffff,
    emissiveMap: ledTexture,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  const ledMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.34), ledMat);
  ledMesh.position.set(0, 2.86, 4.83);
  ledMesh.rotation.x = 0.08;
  busGroup.add(ledMesh);

  const rearLedMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.32), ledMat);
  rearLedMesh.position.set(0, 2.72, -4.77);
  rearLedMesh.rotation.y = Math.PI;
  rearTailGroup.add(rearLedMesh);

  // 6. Sculpted Roof Dome, Light Commercial Interior Ceiling Liner, AC Pods & Luggage Carrier Rack
  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 9.45), roofMaterial);
  roofMesh.position.set(0, 3.04, 0);
  roofMesh.castShadow = true;
  busGroup.add(roofMesh);

  // Light-colored commercial interior ceiling paneling + angled cant-rail trim + structural ceiling ribs + cove LEDs
  const interiorCeilingLiner = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.035, 9.1), interiorPanelMat);
  interiorCeilingLiner.position.set(0, 2.915, 0.02);
  const cantRailL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 9.0), interiorPanelMat);
  cantRailL.position.set(-1.05, 2.86, 0.02);
  cantRailL.rotation.z = 0.34;
  const cantRailR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 9.0), interiorPanelMat);
  cantRailR.position.set(1.05, 2.86, 0.02);
  cantRailR.rotation.z = -0.34;
  const frontHeaderLiner = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.34, 0.16), interiorPanelMat);
  frontHeaderLiner.position.set(0, 2.75, 4.52);

  // Recessed front overhead cab speaker grilles & destination controller trim
  const overheadConsoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.14), blackTrimMaterial);
  overheadConsoleBox.position.set(0.12, 2.74, 4.44);
  const overheadSpeakerGeom = new THREE.CylinderGeometry(0.055, 0.055, 0.02, 14);
  overheadSpeakerGeom.rotateX(Math.PI / 2);
  const cabSpeakerL = new THREE.Mesh(overheadSpeakerGeom, blackTrimMaterial);
  cabSpeakerL.position.set(0.78, 2.75, 4.44);
  const cabSpeakerR = new THREE.Mesh(overheadSpeakerGeom, blackTrimMaterial);
  cabSpeakerR.position.set(-0.96, 2.75, 4.44);

  // Transverse structural ceiling rib moldings along the cabin roof
  const ceilingRibGeom = new THREE.BoxGeometry(2.14, 0.032, 0.065);
  for (const rz of [3.25, 1.95, 0.65, -0.65, -1.95, -3.25]) {
    const rib = new THREE.Mesh(ceilingRibGeom, interiorPanelMat);
    rib.position.set(0, 2.89, rz);
    busGroup.add(rib);
  }

  // Subtle recessed LED ambient cove lighting strips along left & right cant-rails
  const coveLedMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const coveStripGeom = new THREE.BoxGeometry(0.024, 0.022, 6.8);
  const coveStripL = new THREE.Mesh(coveStripGeom, coveLedMat);
  coveStripL.position.set(-0.94, 2.835, -0.45);
  const coveStripR = new THREE.Mesh(coveStripGeom, coveLedMat);
  coveStripR.position.set(0.94, 2.835, -0.45);

  busGroup.add(
    interiorCeilingLiner,
    cantRailL,
    cantRailR,
    frontHeaderLiner,
    overheadConsoleBox,
    cabSpeakerL,
    cabSpeakerR,
    coveStripL,
    coveStripR
  );

  // Curved roof crown bevel + Dual Roof Emergency Escape Hatches
  const roofCrown = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 9.3, 12, 1, false, 0, Math.PI), roofMaterial);
  roofCrown.rotation.z = Math.PI / 2;
  roofCrown.rotation.y = Math.PI / 2;
  roofCrown.scale.set(1, 0.2, 1);
  roofCrown.position.set(0, 3.12, 0);
  busGroup.add(roofCrown);

  const hatchFrameGeom = new THREE.BoxGeometry(0.84, 0.06, 0.78);
  const hatchLidGeom = new THREE.BoxGeometry(0.76, 0.04, 0.7);
  [1.75, -1.95].forEach((hz) => {
    const hatchFrame = new THREE.Mesh(hatchFrameGeom, blackTrimMaterial);
    hatchFrame.position.set(0, 3.18, hz);
    const hatchLid = new THREE.Mesh(hatchLidGeom, roofMaterial);
    hatchLid.position.set(0, 3.21, hz);
    busGroup.add(hatchFrame, hatchLid);
  });

  // Chrome Luggage Carrier Railing
  const rackGroup = new THREE.Group();
  const rackPipeGeom = new THREE.CylinderGeometry(0.03, 0.03, 5.6);
  const leftRackPipe = new THREE.Mesh(rackPipeGeom, chromeMaterial);
  leftRackPipe.rotation.x = Math.PI / 2;
  leftRackPipe.position.set(-0.98, 3.32, -1.1);
  const rightRackPipe = new THREE.Mesh(rackPipeGeom, chromeMaterial);
  rightRackPipe.rotation.x = Math.PI / 2;
  rightRackPipe.position.set(0.98, 3.32, -1.1);
  rackGroup.add(leftRackPipe, rightRackPipe);

  for (let z = -3.6; z <= 1.4; z += 0.85) {
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.98), chromeMaterial);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, 3.32, z);
    rackGroup.add(crossBar);
  }
  busGroup.add(rackGroup);

  // Rooftop HVAC AC Condenser Pods (Express / Deluxe / SETC / Sleeper / Luxury)
  const acPodsGroup = new THREE.Group();
  const acShellMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.26,
    metalness: 0.25,
    clearcoat: 0.8,
  });
  const acVentMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  [-1.7, 0.85].forEach((podZ) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 2.05), acShellMat);
    pod.position.set(0, 3.24, podZ);
    pod.castShadow = true;
    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 1.55), acVentMat);
    vent.position.set(0, 3.38, podZ);
    acPodsGroup.add(pod, vent);
  });
  busGroup.add(acPodsGroup);

  // Double-tier Sleeper Berth Raised High-Deck Roof Crown + Framing & Pleated Privacy Curtains
  const curtainTexSet = createCurtainFabricTexture(anisotropy);
  const pleatedCurtainGeom = makePleatedCurtainGeometry(0.86, 0.26);
  const sleeperCurtainGeom = makePleatedCurtainGeometry(0.46, 0.42);
  const curtainRailGeom = new THREE.CylinderGeometry(0.009, 0.009, 8.6, 8);
  curtainRailGeom.rotateX(Math.PI / 2);

  const highDeckSleeperShellGroup = new THREE.Group();
  const highDeckShell = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.28, 9.3), bodyMaterial);
  highDeckShell.position.set(0, 3.24, -0.15);
  const highDeckRoofCap = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.12, 9.2), roofMaterial);
  highDeckRoofCap.position.set(0, 3.40, -0.15);
  const highDeckTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 9.2), chromeMaterial);
  highDeckTrimL.position.set(-1.22, 3.12, -0.15);
  const highDeckTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 9.2), chromeMaterial);
  highDeckTrimR.position.set(1.22, 3.12, -0.15);
  highDeckSleeperShellGroup.add(highDeckShell, highDeckRoofCap, highDeckTrimL, highDeckTrimR);
  busGroup.add(highDeckSleeperShellGroup);

  const sleeperFramingGroup = new THREE.Group();
  const berthRailGeom = new THREE.BoxGeometry(0.06, 0.06, 8.75);
  const leftBerthRail = new THREE.Mesh(berthRailGeom, bodyMaterial);
  leftBerthRail.position.set(-1.21, 2.38, 0.05);
  const rightBerthRail = new THREE.Mesh(berthRailGeom, bodyMaterial);
  rightBerthRail.position.set(1.21, 2.38, 0.05);
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    map: curtainTexSet.map,
    bumpMap: curtainTexSet.bumpMap,
    bumpScale: 0.015,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const sleeperCurtainMeshes: THREE.Mesh[] = [];
  for (let cz = -3.8; cz <= 3.0; cz += 1.7) {
    const cL = new THREE.Mesh(sleeperCurtainGeom, curtainMat);
    cL.position.set(-1.13, 2.52, cz);
    const cR = new THREE.Mesh(sleeperCurtainGeom, curtainMat);
    cR.position.set(1.13, 2.52, cz);
    sleeperFramingGroup.add(cL, cR);
    sleeperCurtainMeshes.push(cL, cR);
  }
  sleeperFramingGroup.add(leftBerthRail, rightBerthRail);
  busGroup.add(sleeperFramingGroup);

  // Express / SETC / Luxury Pleated Pillar Curtains + Curtain Track Rails + Tie-Backs
  const coachCurtainsGroup = new THREE.Group();
  const coachCurtainMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    map: curtainTexSet.map,
    bumpMap: curtainTexSet.bumpMap,
    bumpScale: 0.016,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const tieBackMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const curtainRailL = new THREE.Mesh(curtainRailGeom, chromeMaterial);
  curtainRailL.position.set(-1.14, 2.79, -0.3);
  const curtainRailR = new THREE.Mesh(curtainRailGeom, chromeMaterial);
  curtainRailR.position.set(1.14, 2.79, -0.3);
  coachCurtainsGroup.add(curtainRailL, curtainRailR);

  const coachCurtainMeshes: THREE.Mesh[] = [];
  [-3.4, -2.05, -0.7, 0.65, 2.0].forEach((cz) => {
    const pCurtainL = new THREE.Mesh(pleatedCurtainGeom, coachCurtainMat);
    pCurtainL.position.set(-1.135, 2.34, cz);
    const pCurtainR = new THREE.Mesh(pleatedCurtainGeom, coachCurtainMat);
    pCurtainR.position.set(1.135, 2.34, cz);
    const tieL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.24), tieBackMat);
    tieL.position.set(-1.13, 2.24, cz);
    const tieR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.24), tieBackMat);
    tieR.position.set(1.13, 2.24, cz);
    coachCurtainsGroup.add(pCurtainL, pCurtainR, tieL, tieR);
    coachCurtainMeshes.push(pCurtainL, pCurtainR);
  });
  busGroup.add(coachCurtainsGroup);

  const emerTrimMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const emerTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 1.28), emerTrimMat);
  emerTop.position.set(-1.225, 2.81, -2.72);
  const emerBot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 1.28), emerTrimMat);
  emerBot.position.set(-1.225, 1.87, -2.72);
  const emerPostF = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.94, 0.055), emerTrimMat);
  emerPostF.position.set(-1.225, 2.34, -2.10);
  const emerPostR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.94, 0.055), emerTrimMat);
  emerPostR.position.set(-1.225, 2.34, -3.34);
  const emerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), emerTrimMat);
  emerHandle.position.set(-1.23, 2.04, -2.72);
  const emerSignTex = createEmergencyExitSignTexture(anisotropy);
  const emerInteriorPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.18),
    new THREE.MeshBasicMaterial({ map: emerSignTex })
  );
  emerInteriorPlaque.position.set(-1.14, 2.75, -2.72);
  emerInteriorPlaque.rotation.y = Math.PI / 2;
  const emerHammerGroup = new THREE.Group();
  emerHammerGroup.position.set(-1.14, 2.12, -2.06);
  const hammerHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 8), emerTrimMat);
  const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.028, 0.085), chromeMaterial);
  hammerHead.position.y = 0.075;
  emerHammerGroup.add(hammerHandle, hammerHead);
  busGroup.add(emerTop, emerBot, emerPostF, emerPostR, emerHandle, emerInteriorPlaque, emerHammerGroup);

  // Category-specific Exterior Hardware Groups (Town / Ordinary / Express / SETC / Private / Hill)
  // (a) Hill Bus Steel Rock-Guard Bullbar + Yellow Ghat Fog Lamps + Rear Climbing Ladder
  const hillBullbarGroup = new THREE.Group();
  const bullBarBeam = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 0.14), chromeMaterial);
  bullBarBeam.position.set(0, 0.86, 5.14);
  const bullBarLower = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.07, 0.12), chromeMaterial);
  bullBarLower.position.set(0, 0.56, 5.14);
  [-0.96, -0.42, 0.42, 0.96].forEach((bx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.52, 8), chromeMaterial);
    post.position.set(bx, 0.72, 5.14);
    hillBullbarGroup.add(post);
  });
  const fogLampMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });
  [-0.68, 0.68].forEach((fx) => {
    const fogHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 12), blackTrimMaterial);
    fogHousing.rotation.x = Math.PI / 2;
    fogHousing.position.set(fx, 0.88, 5.06);
    const fogLens = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.02, 12), fogLampMat);
    fogLens.rotation.x = Math.PI / 2;
    fogLens.position.set(fx, 0.88, 5.11);
    hillBullbarGroup.add(fogHousing, fogLens);
  });
  busGroup.add(hillBullbarGroup);

  // Rear Climbing Ladder (Gov Ordinary + Hill Bus, inside rearTailGroup)
  const rearLadderGroup = new THREE.Group();
  [-0.98, -0.68].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.22, 8), chromeMaterial);
    rail.position.set(lx, 2.02, -4.82);
    rearLadderGroup.add(rail);
  });
  for (let ry = 1.1; ry <= 2.95; ry += 0.34) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 6), chromeMaterial);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(-0.83, ry, -4.82);
    rearLadderGroup.add(rung);
  }
  rearTailGroup.add(rearLadderGroup);

  // (b) Town Metro Illuminated Roof Route Box & Steel Rub Rails
  const townCrownGroup = new THREE.Group();
  const routeBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.28), blackTrimMaterial);
  routeBox.position.set(0, 3.22, 4.55);
  const routePlateMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.9,
  });
  const routePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.16), routePlateMat);
  routePlate.position.set(0, 3.22, 4.7);
  const rubRailL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 8.6), chromeMaterial);
  rubRailL.position.set(-1.26, 0.95, 0);
  const rubRailRFront = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.4), chromeMaterial);
  rubRailRFront.position.set(1.26, 0.95, 3.95);
  const rubRailRMid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 4.15), chromeMaterial);
  rubRailRMid.position.set(1.26, 0.95, 0.075);
  const rubRailRRear = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.55), chromeMaterial);
  rubRailRRear.position.set(1.26, 0.95, -3.85);
  townCrownGroup.add(routeBox, routePlate, rubRailL, rubRailRFront, rubRailRMid, rubRailRRear);
  busGroup.add(townCrownGroup);

  // (c) Gov Express Aerodynamic Front Roof Fairing Dome
  const expressFairingGroup = new THREE.Group();
  const aeroCrown = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.3), bodyMaterial);
  aeroCrown.position.set(0, 3.22, 3.85);
  aeroCrown.rotation.x = 0.16;
  expressFairingGroup.add(aeroCrown);
  busGroup.add(expressFairingGroup);

  // (d) Underfloor Luggage Bay Locker Hatches (SETC Long-Distance & Private Operators — kerbside hatches open upward)
  const underfloorBaysGroup = new THREE.Group();
  const bayFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });
  const bayInteriorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const luggageCaseMatA = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const luggageCaseMatB = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });
  const kerbsideBayPivots: THREE.Group[] = [];
  [-1.265, 1.265].forEach((bx) => {
    [-1.2, 0.0, 1.2].forEach((bz, bIdx) => {
      if (bx > 0) {
        const recess = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.98), bayInteriorMat);
        recess.position.set(bx - 0.24, 0.88, bz);
        const suitcase = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.28, 0.52),
          bIdx % 2 === 0 ? luggageCaseMatA : luggageCaseMatB
        );
        suitcase.position.set(bx - 0.22, 0.82, bz);
        underfloorBaysGroup.add(recess, suitcase);

        const pivot = new THREE.Group();
        pivot.position.set(bx, 1.11, bz);
        const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 1.06), bayFrameMat);
        bayDoor.position.set(0, -0.23, 0);
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.16), chromeMaterial);
        latch.position.set(0.01, -0.39, 0);
        pivot.add(bayDoor, latch);
        underfloorBaysGroup.add(pivot);
        kerbsideBayPivots.push(pivot);
      } else {
        const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.46, 1.06), bayFrameMat);
        bayDoor.position.set(bx, 0.88, bz);
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.16), chromeMaterial);
        latch.position.set(bx, 0.72, bz);
        underfloorBaysGroup.add(bayDoor, latch);
      }
    });
  });
  busGroup.add(underfloorBaysGroup);

  // (e) Private Operator LED DRL Front Lightbar & Chrome Side Skirts
  const privateDrlGroup = new THREE.Group();
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
  });
  [-0.95, 0.95].forEach((dx) => {
    const drlStrip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), drlMat);
    drlStrip.position.set(dx, 0.92, 4.92);
    privateDrlGroup.add(drlStrip);
  });
  const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 8.7), chromeMaterial);
  skirtL.position.set(-1.26, 0.62, 0);
  const skirtRFront = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 1.4), chromeMaterial);
  skirtRFront.position.set(1.26, 0.62, 3.95);
  const skirtRMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 6.4), chromeMaterial);
  skirtRMid.position.set(1.26, 0.62, -1.05);
  privateDrlGroup.add(skirtL, skirtRFront, skirtRMid);
  busGroup.add(privateDrlGroup);

  // 7. Chrome Roof Air Horn Trumpets (4-Barrel Kovai Fanfare)
  const hornGroup = new THREE.Group();
  const trumpetTubeGeom = new THREE.CylinderGeometry(0.045, 0.13, 0.72, 12);
  [-0.42, -0.16, 0.16, 0.42].forEach((hx, i) => {
    const h = new THREE.Mesh(trumpetTubeGeom, chromeMaterial);
    h.rotation.x = Math.PI / 2;
    h.position.set(hx, 3.28, i === 1 || i === 2 ? 3.45 : 3.28);
    hornGroup.add(h);
  });
  busGroup.add(hornGroup);

  // 8. Heavy Front Bumper, Slatted Chrome Grille, Lamps & Volumetric Headlight Cones
  const bumperMesh = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.36, 0.42), chromeMaterial);
  bumperMesh.position.set(0, 0.6, 4.86);
  bumperMesh.castShadow = true;
  busGroup.add(bumperMesh);

  // Radiator Grille frame + 4 horizontal chrome slats + Ashok Leyland BS6 V-wing crest
  const frontGrilleGroup = new THREE.Group();
  frontGrilleGroup.position.set(0, 1.18, 4.88);
  const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.48, 0.06), blackTrimMaterial);
  frontGrilleGroup.add(grilleBacking);
  for (let gy = -0.16; gy <= 0.16; gy += 0.1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.08), chromeMaterial);
    slat.position.set(0, gy, 0.02);
    frontGrilleGroup.add(slat);
  }
  const crestHub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 16), chromeMaterial);
  crestHub.rotation.x = Math.PI / 2;
  crestHub.position.set(0, 0.01, 0.055);
  const crestWingGeom = new THREE.BoxGeometry(0.24, 0.026, 0.03);
  const crestWingL = new THREE.Mesh(crestWingGeom, chromeMaterial);
  crestWingL.position.set(-0.12, 0.035, 0.052);
  crestWingL.rotation.z = -0.22;
  const crestWingR = new THREE.Mesh(crestWingGeom, chromeMaterial);
  crestWingR.position.set(0.12, 0.035, 0.052);
  crestWingR.rotation.z = 0.22;
  frontGrilleGroup.add(crestHub, crestWingL, crestWingR);
  busGroup.add(frontGrilleGroup);

  // Headlight housings + recessed chrome bezels + dual glowing lenses
  const leftHeadlampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 0.4,
    roughness: 0.1,
  });
  const rightHeadlampMat = leftHeadlampMat.clone();
  const lampGeom = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16);
  lampGeom.rotateX(Math.PI / 2);
  const bezelRingGeom = new THREE.TorusGeometry(0.155, 0.022, 8, 20);

  // +X is physical left (kerbside), -X is physical right (driver side)
  const leftLamp = new THREE.Mesh(lampGeom, leftHeadlampMat);
  leftLamp.position.set(0.96, 1.14, 4.9);
  const leftBezel = new THREE.Mesh(bezelRingGeom, chromeMaterial);
  leftBezel.position.set(0.96, 1.14, 4.918);
  const rightLamp = new THREE.Mesh(lampGeom, rightHeadlampMat);
  rightLamp.position.set(-0.96, 1.14, 4.9);
  const rightBezel = new THREE.Mesh(bezelRingGeom, chromeMaterial);
  rightBezel.position.set(-0.96, 1.14, 4.918);

  // Amber front corner bumper clearance LEDs & upper roof-brow marker LEDs
  const markerLedMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const cornerMarkerGeom = new THREE.BoxGeometry(0.12, 0.045, 0.04);
  const cornerMarkerL = new THREE.Mesh(cornerMarkerGeom, markerLedMat);
  cornerMarkerL.position.set(1.18, 0.72, 4.95);
  const cornerMarkerR = new THREE.Mesh(cornerMarkerGeom, markerLedMat);
  cornerMarkerR.position.set(-1.18, 0.72, 4.95);
  const roofMarkerGeom = new THREE.BoxGeometry(0.09, 0.045, 0.04);
  const roofMarkerL = new THREE.Mesh(roofMarkerGeom, markerLedMat);
  roofMarkerL.position.set(0.95, 3.04, 4.78);
  const roofMarkerR = new THREE.Mesh(roofMarkerGeom, markerLedMat);
  roofMarkerR.position.set(-0.95, 3.04, 4.78);

  const brokenLampCapMat = new THREE.MeshStandardMaterial({
    map: damageTexSet.windshieldCrackTex,
    color: 0x334155,
    transparent: true,
    opacity: 0.9,
    roughness: 0.85,
  });
  const brokenLeftLampCap = new THREE.Mesh(new THREE.CircleGeometry(0.135, 14), brokenLampCapMat);
  brokenLeftLampCap.position.set(0.96, 1.14, 4.946);
  brokenLeftLampCap.visible = false;
  const brokenRightLampCap = new THREE.Mesh(new THREE.CircleGeometry(0.135, 14), brokenLampCapMat);
  brokenRightLampCap.position.set(-0.96, 1.14, 4.946);
  brokenRightLampCap.visible = false;
  busGroup.add(
    leftLamp,
    leftBezel,
    rightLamp,
    rightBezel,
    cornerMarkerL,
    cornerMarkerR,
    roofMarkerL,
    roofMarkerR,
    brokenLeftLampCap,
    brokenRightLampCap
  );

  // Per-Class Distinct Front Fascia & Headlight Assembly Overlays
  const fasciaMiniGroup = new THREE.Group();
  const miniBlackMask = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.44, 0.06), blackTrimMaterial);
  miniBlackMask.position.set(0, 1.14, 4.90);
  const miniRectLampGeom = new THREE.BoxGeometry(0.30, 0.16, 0.08);
  const miniLampL = new THREE.Mesh(miniRectLampGeom, leftHeadlampMat);
  miniLampL.position.set(0.84, 1.12, 4.92);
  const miniLampR = new THREE.Mesh(miniRectLampGeom, rightHeadlampMat);
  miniLampR.position.set(-0.84, 1.12, 4.92);
  const miniBumper = new THREE.Mesh(new THREE.BoxGeometry(2.30, 0.24, 0.34), blackTrimMaterial);
  miniBumper.position.set(0, 0.58, 4.84);
  fasciaMiniGroup.add(miniBlackMask, miniLampL, miniLampR, miniBumper);
  busGroup.add(fasciaMiniGroup);

  const fasciaUrbanLedGroup = new THREE.Group();
  const urbanMask = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.54, 0.07), blackTrimMaterial);
  urbanMask.position.set(0, 1.15, 4.90);
  const urbanProjGeom = new THREE.BoxGeometry(0.42, 0.18, 0.08);
  const urbanLampL = new THREE.Mesh(urbanProjGeom, leftHeadlampMat);
  urbanLampL.position.set(0.92, 1.12, 4.93);
  const urbanLampR = new THREE.Mesh(urbanProjGeom, rightHeadlampMat);
  urbanLampR.position.set(-0.92, 1.12, 4.93);
  const urbanDrlMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.6,
  });
  const urbanDrlL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.05), urbanDrlMat);
  urbanDrlL.position.set(0.92, 1.24, 4.94);
  const urbanDrlR = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.05), urbanDrlMat);
  urbanDrlR.position.set(-0.92, 1.24, 4.94);
  const urbanLowBumper = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.30, 0.38), bodyMaterial);
  urbanLowBumper.position.set(0, 0.56, 4.86);
  fasciaUrbanLedGroup.add(urbanMask, urbanLampL, urbanLampR, urbanDrlL, urbanDrlR, urbanLowBumper);
  busGroup.add(fasciaUrbanLedGroup);

  const fasciaExpressQuadGroup = new THREE.Group();
  const quadPodMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
  [-0.95, 0.95].forEach((qx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.08), quadPodMat);
    pod.position.set(qx, 1.14, 4.90);
    const lensInner = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.14, 0.05),
      qx > 0 ? leftHeadlampMat : rightHeadlampMat
    );
    lensInner.position.set(qx + (qx > 0 ? -0.11 : 0.11), 1.14, 4.93);
    const lensOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.14, 0.05),
      qx > 0 ? leftHeadlampMat : rightHeadlampMat
    );
    lensOuter.position.set(qx + (qx > 0 ? 0.11 : -0.11), 1.14, 4.93);
    fasciaExpressQuadGroup.add(pod, lensInner, lensOuter);
  });
  busGroup.add(fasciaExpressQuadGroup);

  const fasciaSetcSweptGroup = new THREE.Group();
  const setcVGrille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.44, 0.08), chromeMaterial);
  setcVGrille.position.set(0, 1.18, 4.91);
  [-0.96, 0.96].forEach((sx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.08), blackTrimMaterial);
    pod.position.set(sx, 1.15, 4.91);
    const topProj = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14),
      sx > 0 ? leftHeadlampMat : rightHeadlampMat
    );
    topProj.rotation.x = Math.PI / 2;
    topProj.position.set(sx, 1.24, 4.94);
    const botProj = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14),
      sx > 0 ? leftHeadlampMat : rightHeadlampMat
    );
    botProj.rotation.x = Math.PI / 2;
    botProj.position.set(sx, 1.06, 4.94);
    fasciaSetcSweptGroup.add(pod, topProj, botProj);
  });
  fasciaSetcSweptGroup.add(setcVGrille);
  busGroup.add(fasciaSetcSweptGroup);

  const fasciaLuxuryAeroGroup = new THREE.Group();
  const luxAeroMask = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.68, 0.09), blackTrimMaterial);
  luxAeroMask.position.set(0, 1.18, 4.90);
  const luxChromeVBarL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.06), chromeMaterial);
  luxChromeVBarL.position.set(0.38, 1.32, 4.94);
  luxChromeVBarL.rotation.z = 0.16;
  const luxChromeVBarR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.06), chromeMaterial);
  luxChromeVBarR.position.set(-0.38, 1.32, 4.94);
  luxChromeVBarR.rotation.z = -0.16;
  [-0.96, 0.96].forEach((lx) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.09), blackTrimMaterial);
    housing.position.set(lx, 1.12, 4.91);
    [-0.14, 0, 0.14].forEach((ox) => {
      const triLens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.06, 12),
        lx > 0 ? leftHeadlampMat : rightHeadlampMat
      );
      triLens.rotation.x = Math.PI / 2;
      triLens.position.set(lx + ox, 1.12, 4.945);
      fasciaLuxuryAeroGroup.add(triLens);
    });
    const wingDrl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.04), urbanDrlMat);
    wingDrl.position.set(lx, 1.24, 4.95);
    fasciaLuxuryAeroGroup.add(housing, wingDrl);
  });
  const luxFrontSplitter = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.12, 0.44), blackTrimMaterial);
  luxFrontSplitter.position.set(0, 0.48, 4.88);
  fasciaLuxuryAeroGroup.add(luxAeroMask, luxChromeVBarL, luxChromeVBarR, luxFrontSplitter);
  busGroup.add(fasciaLuxuryAeroGroup);

  // Volumetric headlight cone meshes (visible at night & monsoon)
  const beamGeom = new THREE.ConeGeometry(3.4, 22, 16, 1, true);
  beamGeom.translate(0, -11, 0);
  beamGeom.rotateX(-Math.PI / 2);
  const leftBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const rightBeamMat = leftBeamMat.clone();
  const leftBeamMesh = new THREE.Mesh(beamGeom, leftBeamMat);
  leftBeamMesh.position.set(0.96, 1.14, 4.95);
  leftBeamMesh.rotation.x = 0.08;
  const rightBeamMesh = new THREE.Mesh(beamGeom, rightBeamMat);
  rightBeamMesh.position.set(-0.96, 1.14, 4.95);
  rightBeamMesh.rotation.x = 0.08;
  busGroup.add(leftBeamMesh, rightBeamMesh);

  // Real Three.js SpotLights for road illumination
  const leftHeadlight = new THREE.SpotLight(0xfff5db, 0, 55, Math.PI / 5.5, 0.45, 1.1);
  leftHeadlight.position.set(0.96, 1.14, 4.92);
  leftHeadlight.target.position.set(0.96, 0.0, 28);
  busGroup.add(leftHeadlight, leftHeadlight.target);

  const rightHeadlight = new THREE.SpotLight(0xfff5db, 0, 55, Math.PI / 5.5, 0.45, 1.1);
  rightHeadlight.position.set(-0.96, 1.14, 4.92);
  rightHeadlight.target.position.set(-0.96, 0.0, 28);
  busGroup.add(rightHeadlight, rightHeadlight.target);

  // Working Brake Lamps, Reverse Lamps & Amber Corner Turn Indicators
  const leftTailLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.5,
  });
  const rightTailLightMat = leftTailLightMat.clone();
  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
  });
  const leftIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
  });
  const rightIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
  });

  const tailBezelGeom = new THREE.BoxGeometry(0.76, 0.24, 0.04);
  [-0.86, 0.86].forEach((bx) => {
    const bezel = new THREE.Mesh(tailBezelGeom, blackTrimMaterial);
    bezel.position.set(bx, 1.05, -4.75);
    rearTailGroup.add(bezel);
  });

  const tailGeom = new THREE.BoxGeometry(0.32, 0.16, 0.06);
  const leftTail = new THREE.Mesh(tailGeom, leftTailLightMat);
  leftTail.position.set(0.98, 1.05, -4.765);
  const rightTail = new THREE.Mesh(tailGeom, rightTailLightMat);
  rightTail.position.set(-0.98, 1.05, -4.765);
  rearTailGroup.add(leftTail, rightTail);

  const revGeom = new THREE.BoxGeometry(0.18, 0.14, 0.06);
  const leftRev = new THREE.Mesh(revGeom, reverseLightMat);
  leftRev.position.set(0.68, 1.05, -4.765);
  const rightRev = new THREE.Mesh(revGeom, reverseLightMat);
  rightRev.position.set(-0.68, 1.05, -4.765);
  rearTailGroup.add(leftRev, rightRev);

  const indGeom = new THREE.BoxGeometry(0.16, 0.14, 0.08);
  // busLeft is +X, busRight is -X when facing +Z
  const flInd = new THREE.Mesh(indGeom, leftIndicatorMat);
  flInd.position.set(1.14, 1.14, 4.9);
  const rlInd = new THREE.Mesh(indGeom, leftIndicatorMat);
  rlInd.position.set(1.18, 1.25, -4.765);
  const frInd = new THREE.Mesh(indGeom, rightIndicatorMat);
  frInd.position.set(-1.14, 1.14, 4.9);
  const rrInd = new THREE.Mesh(indGeom, rightIndicatorMat);
  rrInd.position.set(-1.18, 1.25, -4.765);
  busGroup.add(flInd, frInd);
  rearTailGroup.add(rlInd, rrInd);

  // License plates (Dynamic Tamil Nadu Plate Canvas)
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 64;
  const pctx = plateCanvas.getContext('2d')!;
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const drawPlate = (reg: string) => {
    pctx.fillStyle = '#facc15';
    pctx.fillRect(0, 0, 256, 64);
    pctx.strokeStyle = '#111827';
    pctx.lineWidth = 4;
    pctx.strokeRect(2, 2, 252, 60);
    pctx.fillStyle = '#111827';
    pctx.font = 'bold 30px monospace';
    pctx.textAlign = 'center';
    pctx.fillText((reg || 'TN 38 N 1402').slice(0, 13), 128, 43);
    plateTex.needsUpdate = true;
  };
  drawPlate(livery.defaultReg);
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });

  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.19), plateMat);
  frontPlate.position.set(0, 0.6, 5.08);
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.19), plateMat);
  rearPlate.position.set(0, 0.78, -4.77);
  rearPlate.rotation.y = Math.PI;
  busGroup.add(frontPlate);
  rearTailGroup.add(rearPlate);

  // 9. Curved Side Rearview Mirrors (Tamil Nadu Coach Style with Real Mirror Surfaces)
  const flipPlaneUvHorizontal = (geom: THREE.PlaneGeometry) => {
    const uv = geom.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;
    return geom;
  };

  const fallbackMirrorMatBase = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    metalness: 0.92,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const busRightMirrorGlassMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
  const busLeftMirrorGlassMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
  const interiorMirrorGlassMat = new THREE.MeshBasicMaterial({ color: 0x64748b });

  const mirrorStalkMat = new THREE.MeshStandardMaterial({
    color: MIRROR_STYLES[0].stalkHex,
    roughness: 0.25,
    metalness: 0.78,
  });
  const mirrorShellMat = new THREE.MeshStandardMaterial({
    color: MIRROR_STYLES[0].shellHex,
    roughness: 0.42,
    metalness: 0.28,
  });

  const mirrorStalkGeom = new THREE.CylinderGeometry(0.022, 0.022, 0.5);
  // -X side: Physical Driver/Right Wing Mirror
  const rightStalk = new THREE.Mesh(mirrorStalkGeom, mirrorStalkMat);
  rightStalk.rotation.z = Math.PI / 3;
  rightStalk.position.set(-1.38, 2.38, 4.45);
  const rightMirrorHead = new THREE.Group();
  rightMirrorHead.position.set(-1.58, 2.46, 4.48);
  rightMirrorHead.rotation.set(0, -0.34, 0);
  const rightWingShell = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.14), mirrorShellMat);
  const busRightGlass = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
    flipPlaneUvHorizontal(new THREE.PlaneGeometry(0.14, 0.4)),
    fallbackMirrorMatBase
  );
  busRightGlass.position.set(0, 0, -0.074);
  busRightGlass.rotation.y = Math.PI;
  rightMirrorHead.add(rightWingShell, busRightGlass);

  // +X side: Physical Kerbside/Left Wing Mirror
  const leftStalk = new THREE.Mesh(mirrorStalkGeom, mirrorStalkMat);
  leftStalk.rotation.z = -Math.PI / 3;
  leftStalk.position.set(1.38, 2.38, 4.45);
  const leftMirrorHead = new THREE.Group();
  leftMirrorHead.position.set(1.58, 2.46, 4.48);
  leftMirrorHead.rotation.set(0, 0.52, 0);
  const leftWingShell = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.14), mirrorShellMat);
  const busLeftGlass = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
    flipPlaneUvHorizontal(new THREE.PlaneGeometry(0.14, 0.4)),
    fallbackMirrorMatBase
  );
  busLeftGlass.position.set(0, 0, -0.074);
  busLeftGlass.rotation.y = Math.PI;
  leftMirrorHead.add(leftWingShell, busLeftGlass);

  busGroup.add(leftStalk, leftMirrorHead, rightStalk, rightMirrorHead);

  // 10. Detailed Multi-Variant RHD Driver Cockpit, Live 3D Dials, Switches, Stalks, H-Gate Shifter & Pedals
  let currentCockpitProfile = getCockpitVariantProfile(livery);
  const dashPlasticTexSet = createDashPlasticTexture(anisotropy);
  const dashCowlMat = new THREE.MeshStandardMaterial({
    color: currentCockpitProfile.cowlColorHex,
    map: dashPlasticTexSet.map,
    bumpMap: dashPlasticTexSet.bumpMap,
    bumpScale: 0.012,
    roughness: 0.74,
    metalness: 0.12,
  });
  const dashLeatherTexSet = createDashLeatherStitchTexture(anisotropy);
  const dashLeatherMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: dashLeatherTexSet.map,
    bumpMap: dashLeatherTexSet.bumpMap,
    bumpScale: 0.015,
    roughness: 0.62,
    metalness: 0.08,
  });
  const dashAccentMat = new THREE.MeshStandardMaterial({
    color: currentCockpitProfile.trimAccentHex,
    roughness: 0.38,
    metalness: 0.52,
  });
  const dashBezelMat = new THREE.MeshStandardMaterial({
    color: currentCockpitProfile.bezelColorHex,
    roughness: 0.26,
    metalness: 0.80,
  });
  const shifterKnobMat = new THREE.MeshStandardMaterial({
    color: currentCockpitProfile.shifterKnobColorHex,
    roughness: 0.34,
    metalness: 0.24,
  });

  const liveDash = createLiveDashboardController();
  const cockpitClickables: THREE.Object3D[] = [];
  const registerClickable = (obj: THREE.Object3D, action: CockpitActionId) => {
    obj.userData.cockpitAction = action;
    cockpitClickables.push(obj);
  };

  // Sculpted full-width bus dashboard cowl + stitched leatherette upper brow + arched binnacle visor
  const dashMesh = new THREE.Mesh(makeSculptedDashCowlGeometry(), dashCowlMat);
  dashMesh.position.set(0, 1.38, 4.30);
  const dashUpperPad = new THREE.Mesh(makeSculptedDashPadGeometry(), dashLeatherMat);
  dashUpperPad.position.set(0, 1.38, 4.30);
  const dashBinnacleHood = new THREE.Mesh(makeCurvedBinnacleHoodGeometry(), dashCowlMat);
  dashBinnacleHood.position.set(-0.66, 1.76, 4.13);
  dashBinnacleHood.rotation.x = -0.22;
  const dashTrimStrip = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.026, 0.028), dashAccentMat);
  dashTrimStrip.position.set(0, 1.43, 3.94);
  busGroup.add(dashMesh, dashUpperPad, dashBinnacleHood, dashTrimStrip);

  // Per-class 3D Dashboard Modules: (a) Wide TFT Telematics Wing, (b) Executive Wood Veneer, (c) Utility Grab Bar
  const dashWideWingGroup = new THREE.Group();
  const tftPodHousing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.075), dashCowlMat);
  tftPodHousing.position.set(0.16, 1.72, 4.10);
  tftPodHousing.rotation.y = Math.PI - 0.32;
  const tftBezelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.21, 0.015), dashBezelMat);
  tftBezelFrame.position.set(0.15, 1.72, 4.062);
  tftBezelFrame.rotation.y = Math.PI - 0.32;
  const tftScreenMat = new THREE.MeshStandardMaterial({
    color: 0x06101d,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.72,
    roughness: 0.2,
  });
  const tftScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), tftScreenMat);
  tftScreen.position.set(0.145, 1.72, 4.054);
  tftScreen.rotation.y = Math.PI - 0.32;
  dashWideWingGroup.add(tftPodHousing, tftBezelFrame, tftScreen);
  busGroup.add(dashWideWingGroup);

  const dashTeakOverlayGroup = new THREE.Group();
  const woodTrimTex = createWoodTrimTexture(anisotropy);
  const teakMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: woodTrimTex,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const teakDashBar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.065, 0.045), teakMat);
  teakDashBar.position.set(0.46, 1.49, 3.935);
  dashTeakOverlayGroup.add(teakDashBar);
  busGroup.add(dashTeakOverlayGroup);

  const dashMiniUtilityBar = new THREE.Group();
  const utilGrabRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 10), chromeMaterial);
  utilGrabRail.rotation.z = Math.PI / 2;
  utilGrabRail.position.set(0.58, 1.62, 3.92);
  const utilPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 8), blackTrimMaterial);
  utilPostL.position.set(0.28, 1.59, 3.96);
  const utilPostR = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 8), blackTrimMaterial);
  utilPostR.position.set(0.88, 1.59, 3.96);
  dashMiniUtilityBar.add(utilGrabRail, utilPostL, utilPostR);
  busGroup.add(dashMiniUtilityBar);

  // Sculpted Round Directional AC Vents + Defroster Windshield Louvers + Inner A-Pillar Trim + Grab Handles
  [-1.04, -0.24, 0.36, 0.92].forEach((vx) => {
    const roundVent = makeRoundAirVentGroup(dashBezelMat, blackTrimMaterial, dashAccentMat);
    roundVent.position.set(vx, 1.50, 3.955);
    roundVent.rotation.y = Math.PI;
    roundVent.rotation.x = 0.14;
    busGroup.add(roundVent);
  });
  [-0.88, -0.22, 0.56].forEach((vx) => {
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.018, 0.09), blackTrimMaterial);
    ventFrame.position.set(vx, 1.595, 4.50);
    busGroup.add(ventFrame);
    for (let sx = -0.09; sx <= 0.09; sx += 0.045) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.024, 0.075), dashAccentMat);
      slat.position.set(vx + sx, 1.598, 4.50);
      busGroup.add(slat);
    }
  });
  [-1.16, 1.16].forEach((px, pIdx) => {
    const aPillarTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 0.11), dashCowlMat);
    aPillarTrim.position.set(px, 2.18, 4.46);
    aPillarTrim.rotation.x = -0.08;
    const sign = pIdx === 0 ? 1 : -1;
    const grabCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px + sign * 0.04, 1.82, 4.40),
      new THREE.Vector3(px + sign * 0.09, 1.96, 4.35),
      new THREE.Vector3(px + sign * 0.09, 2.28, 4.35),
      new THREE.Vector3(px + sign * 0.04, 2.42, 4.40),
    ]);
    const aPillarGrab = new THREE.Mesh(new THREE.TubeGeometry(grabCurve, 14, 0.015, 8, false), chromeMaterial);
    busGroup.add(aPillarTrim, aPillarGrab);
  });

  // 1-DIN Radio & PA Stereo Head Unit + Hanging PA Mic + Helical Cord + Tea Flask Cupholder
  const radioTex = createRadioHeadUnitTexture(anisotropy);
  const radioHeadUnit = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.075, 0.03),
    new THREE.MeshStandardMaterial({ map: radioTex, roughness: 0.35, metalness: 0.25 })
  );
  radioHeadUnit.position.set(-0.08, 1.48, 3.935);
  radioHeadUnit.rotation.y = Math.PI;

  const paMicGroup = new THREE.Group();
  paMicGroup.position.set(-0.24, 1.42, 3.92);
  const micBody = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.085, 0.03), blackTrimMaterial);
  const micGrille = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.036, 0.012), dashBezelMat);
  micGrille.position.set(0, 0.016, -0.014);
  const paCord = new THREE.Mesh(makeHelicalPaCordGeometry(), blackTrimMaterial);
  paCord.position.set(0, -0.04, 0.01);
  paMicGroup.add(micBody, micGrille, paCord);

  const cupHolderRing = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.05, 14), blackTrimMaterial);
  cupHolderRing.position.set(-1.04, 1.56, 4.18);
  const steelFlask = new THREE.Mesh(makeSteelFlaskGeometry(), chromeMaterial);
  steelFlask.position.set(-1.04, 1.565, 4.18);

  // Coin & bus ticket tray recessed into top dash ledge
  const ticketTray = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.14), blackTrimMaterial);
  ticketTray.position.set(0.18, 1.596, 4.24);
  busGroup.add(radioHeadUnit, paMicGroup, cupHolderRing, steelFlask, ticketTray);

  // Drop-down Tinted Acrylic Driver Sun-Visor + 12V Oscillating Cab Fan (Non-AC Buses)
  const driverVisorGroup = new THREE.Group();
  driverVisorGroup.position.set(-0.66, 2.66, 4.44);
  driverVisorGroup.rotation.x = -0.35;
  const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.15, 0.012), blackTrimMaterial);
  const visorAcrylic = new THREE.Mesh(
    new THREE.BoxGeometry(0.50, 0.12, 0.008),
    new THREE.MeshPhysicalMaterial({
      color: 0x064e3b,
      transparent: true,
      opacity: 0.42,
      roughness: 0.12,
      depthWrite: false,
    })
  );
  visorAcrylic.position.z = -0.004;
  driverVisorGroup.add(visorFrame, visorAcrylic);
  busGroup.add(driverVisorGroup);

  const cabFanAsm = makeCabFanGroup(chromeMaterial, blackTrimMaterial);
  cabFanAsm.group.position.set(-1.02, 2.74, 4.44);
  busGroup.add(cabFanAsm.group);

  // Driver Right Side Elbow Console, Window Frame Latch & Ribbed Driver Rubber Floor Mat
  const driverSideConsole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.72), dashCowlMat);
  driverSideConsole.position.set(-1.08, 1.24, 3.68);
  const driverArmLedge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.56), dashLeatherMat);
  driverArmLedge.position.set(-1.08, 1.47, 3.66);
  const windowSlideLatch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.04), chromeMaterial);
  windowSlideLatch.position.set(-1.14, 2.04, 3.62);

  const floorMatGroup = new THREE.Group();
  const floorMatBase = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.022, 0.96), blackTrimMaterial);
  floorMatBase.position.set(-0.66, 0.968, 3.62);
  floorMatGroup.add(floorMatBase);
  for (let rz = -0.34; rz <= 0.34; rz += 0.11) {
    const treadRib = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.008, 0.022), dashCowlMat);
    treadRib.position.set(-0.66, 0.981, 3.62 + rz);
    floorMatGroup.add(treadRib);
  }
  busGroup.add(driverSideConsole, driverArmLedge, windowSlideLatch, floorMatGroup);

  // Driver Privacy Modesty Partition behind driver seat + Framed Safety Glass
  const driverPartitionGroup = new THREE.Group();
  const partitionLower = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.045), interiorLowerWallMat);
  partitionLower.position.set(-0.70, 1.40, 2.74);
  const partitionStanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.92, 10), chromeMaterial);
  partitionStanchion.position.set(-0.24, 1.92, 2.74);
  const partitionFrameBot = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.035, 0.04), blackTrimMaterial);
  partitionFrameBot.position.set(-0.70, 1.85, 2.74);
  const partitionGlass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 0.024), glassMaterial);
  partitionGlass.position.set(-0.70, 2.14, 2.74);
  partitionGlass.renderOrder = 2;
  const partitionTopRail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 10), chromeMaterial);
  partitionTopRail.rotation.z = Math.PI / 2;
  partitionTopRail.position.set(-0.70, 2.44, 2.74);
  driverPartitionGroup.add(partitionLower, partitionStanchion, partitionFrameBot, partitionGlass, partitionTopRail);

  // Sculpted Contoured Pneumatic Air-Suspension Driver Seat + Accordion Bellows + Recliner Lever + Diagonal Seatbelt
  const seatFabricTexSet = createSeatFabricTexture(anisotropy);
  const driverSeatMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: seatFabricTexSet.map,
    bumpMap: seatFabricTexSet.bumpMap,
    bumpScale: 0.014,
    roughness: 0.68,
    metalness: 0.06,
  });
  const driverSeatGroup = new THREE.Group();
  driverSeatGroup.position.set(-0.66, 0.98, 3.22);
  const seatBasePlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), blackTrimMaterial);
  seatBasePlate.position.y = 0.0;
  const seatPedestal = new THREE.Mesh(makeSeatSuspensionBellowsGeometry(), blackTrimMaterial);
  seatPedestal.position.y = 0.01;
  const driverCushion = new THREE.Mesh(makeContouredSeatCushionGeom(0.54, 0.50), driverSeatMat);
  driverCushion.position.set(0, 0.27, 0.05);
  const bolsterL = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.34, 4, 8), driverSeatMat);
  bolsterL.rotation.x = Math.PI / 2;
  bolsterL.position.set(0.24, 0.30, 0.05);
  const bolsterR = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.34, 4, 8), driverSeatMat);
  bolsterR.rotation.x = Math.PI / 2;
  bolsterR.position.set(-0.24, 0.30, 0.05);
  const driverBackrest = new THREE.Mesh(makeContouredSeatBackGeom(0.50, 0.72, 0.12), driverSeatMat);
  driverBackrest.position.set(0, 0.65, -0.18);
  driverBackrest.rotation.x = -0.12;
  const driverBackShell = new THREE.Mesh(makeContouredSeatRearShellGeom(0.48, 0.70), blackTrimMaterial);
  driverBackShell.position.set(0, 0.64, -0.245);
  driverBackShell.rotation.x = -0.12;
  const driverHeadrest = new THREE.Mesh(makeContouredSeatBackGeom(0.28, 0.22, 0.10), driverSeatMat);
  driverHeadrest.position.set(0, 1.07, -0.22);
  const armRestGeom = makeContouredArmrestGeom();
  const armRestL = new THREE.Mesh(armRestGeom, dashLeatherMat);
  armRestL.position.set(0.28, 0.46, 0.01);
  const armRestR = new THREE.Mesh(armRestGeom, dashLeatherMat);
  armRestR.position.set(-0.28, 0.46, 0.01);
  const reclinerLever = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, 0.13), blackTrimMaterial);
  reclinerLever.position.set(0.29, 0.27, -0.08);
  reclinerLever.rotation.x = 0.28;
  const shoulderBeltStrap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.62, 0.018), blackTrimMaterial);
  shoulderBeltStrap.position.set(-0.08, 0.66, -0.11);
  shoulderBeltStrap.rotation.z = 0.56;
  driverSeatGroup.add(
    seatBasePlate,
    seatPedestal,
    driverCushion,
    bolsterL,
    bolsterR,
    driverBackrest,
    driverBackShell,
    driverHeadrest,
    armRestL,
    armRestR,
    reclinerLever,
    shoulderBeltStrap
  );
  busGroup.add(driverPartitionGroup, driverSeatGroup);

  // Illuminated Driver Instrument Cluster Group (aligned 1:1 with DASH_DIAL_LAYOUT, clear above wheel rim)
  const dashClusterGroup = new THREE.Group();
  dashClusterGroup.name = 'dashClusterGroup';
  dashClusterGroup.position.set(-0.66, 1.76, 4.13);
  dashClusterGroup.rotation.y = Math.PI;
  dashClusterGroup.rotation.x = 0.22;
  busGroup.add(dashClusterGroup);

  const dashClusterBacking = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.41, 0.035), blackTrimMaterial);
  dashClusterBacking.position.z = -0.022;
  dashClusterGroup.add(dashClusterBacking);

  const dashDisplayMat = new THREE.MeshStandardMaterial({
    color: 0x05070a,
    emissive: 0xffffff,
    emissiveMap: liveDash.texture,
    emissiveIntensity: 1.05,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.0,
    toneMapped: false,
  });
  const dashDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(DASH_DIAL_LAYOUT.planeW, DASH_DIAL_LAYOUT.planeH),
    dashDisplayMat
  );
  dashDisplay.name = 'dashDisplayMesh';
  dashClusterGroup.add(dashDisplay);

  const canvasToClusterXY = (cx: number, cy: number) => ({
    x: (cx / DASH_DIAL_LAYOUT.canvasW - 0.5) * DASH_DIAL_LAYOUT.planeW,
    y: (0.5 - cy / DASH_DIAL_LAYOUT.canvasH) * DASH_DIAL_LAYOUT.planeH,
  });

  const buildPhysicalGaugeNeedle = (
    cx: number,
    cy: number,
    rPx: number,
    lengthScale: number,
    needleColor: number
  ) => {
    const pos = canvasToClusterXY(cx, cy);
    const radiusWorld = (rPx / DASH_DIAL_LAYOUT.canvasW) * DASH_DIAL_LAYOUT.planeW;
    const bezel = new THREE.Mesh(
      new THREE.TorusGeometry(radiusWorld, 0.0052, 8, 28),
      dashBezelMat
    );
    bezel.position.set(pos.x, pos.y, 0.003);
    dashClusterGroup.add(bezel);

    const pivot = new THREE.Group();
    pivot.position.set(pos.x, pos.y, 0.007);
    const len = radiusWorld * lengthScale;
    const bladeGeom = new THREE.BoxGeometry(0.0052, len, 0.0022);
    bladeGeom.translate(0, len * 0.42, 0);
    const blade = new THREE.Mesh(
      bladeGeom,
      new THREE.MeshBasicMaterial({ color: needleColor, toneMapped: false })
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0082, 0.0082, 0.005, 12),
      dashBezelMat
    );
    cap.rotation.x = Math.PI / 2;
    pivot.add(blade, cap);
    dashClusterGroup.add(pivot);
    return pivot;
  };

  const rpmNeedlePivot = buildPhysicalGaugeNeedle(
    DASH_DIAL_LAYOUT.rpm.cx,
    DASH_DIAL_LAYOUT.rpm.cy,
    DASH_DIAL_LAYOUT.rpm.r,
    0.78,
    0xef4444
  );
  rpmNeedlePivot.name = 'rpmNeedlePivot';
  const speedoNeedlePivot = buildPhysicalGaugeNeedle(
    DASH_DIAL_LAYOUT.speedo.cx,
    DASH_DIAL_LAYOUT.speedo.cy,
    DASH_DIAL_LAYOUT.speedo.r,
    0.78,
    0xff3b1f
  );
  speedoNeedlePivot.name = 'speedoNeedlePivot';
  const tempNeedlePivot = buildPhysicalGaugeNeedle(
    DASH_DIAL_LAYOUT.temp.cx,
    DASH_DIAL_LAYOUT.temp.cy,
    DASH_DIAL_LAYOUT.temp.r,
    0.72,
    0xf87171
  );
  const fuelNeedlePivot = buildPhysicalGaugeNeedle(
    DASH_DIAL_LAYOUT.fuel.cx,
    DASH_DIAL_LAYOUT.fuel.cy,
    DASH_DIAL_LAYOUT.fuel.r,
    0.72,
    0xfacc15
  );
  const battNeedlePivot = buildPhysicalGaugeNeedle(
    DASH_DIAL_LAYOUT.batt.cx,
    DASH_DIAL_LAYOUT.batt.cy,
    DASH_DIAL_LAYOUT.batt.r,
    0.7,
    0xf8fafc
  );
  const airPrimaryNeedlePivot = buildPhysicalGaugeNeedle(
    DASH_DIAL_LAYOUT.airPrimary.cx,
    DASH_DIAL_LAYOUT.airPrimary.cy,
    DASH_DIAL_LAYOUT.airPrimary.r,
    0.72,
    0xf8fafc
  );
  const airSecondaryNeedlePivot = buildPhysicalGaugeNeedle(
    DASH_DIAL_LAYOUT.airSecondary.cx,
    DASH_DIAL_LAYOUT.airSecondary.cy,
    DASH_DIAL_LAYOUT.airSecondary.r,
    0.72,
    0xf8fafc
  );

  // Subtle low-glare acrylic cluster cover lens (never washes out black/white contrast)
  const clusterLens = new THREE.Mesh(
    new THREE.PlaneGeometry(DASH_DIAL_LAYOUT.planeW - 0.02, DASH_DIAL_LAYOUT.planeH - 0.02),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.025,
      roughness: 0.18,
      clearcoat: 0.15,
      envMapIntensity: 0.1,
      depthWrite: false,
    })
  );
  clusterLens.position.z = 0.012;
  dashClusterGroup.add(clusterLens);

  // RHD Steering Column + Tapered Gaiter Boot + Tilt Lever + Turn/Wiper Stalks + Ignition Key Cylinder
  const steeringColGroup = new THREE.Group();
  steeringColGroup.position.set(-0.66, 1.40, 3.92);
  steeringColGroup.rotation.x = 1.04;
  const colShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.076, 0.36, 16), dashCowlMat);
  colShroud.rotation.x = Math.PI / 2;
  const colRubberBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 0.14, 16), blackTrimMaterial);
  colRubberBoot.rotation.x = Math.PI / 2;
  colRubberBoot.position.z = 0.18;
  const tiltLever = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.12, 8), blackTrimMaterial);
  tiltLever.rotation.z = Math.PI / 2;
  tiltLever.position.set(-0.075, -0.05, 0.08);
  steeringColGroup.add(colShroud, colRubberBoot, tiltLever);

  // Ignition Key Lock Cylinder (right side of steering column)
  const ignBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.045, 12), chromeMaterial);
  ignBarrel.rotation.z = Math.PI / 2;
  ignBarrel.position.set(-0.07, -0.02, 0.02);
  const ignKeyPivot = new THREE.Group();
  ignKeyPivot.position.set(-0.095, -0.02, 0.02);
  const ignKeyGrip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.024), blackTrimMaterial);
  ignKeyPivot.add(ignKeyGrip);
  registerClickable(ignBarrel, 'ignition');
  registerClickable(ignKeyGrip, 'ignition');
  steeringColGroup.add(ignBarrel, ignKeyPivot);

  // Turn Signal Stalk (-X driver right hand) & Wiper Multi-Speed Stalk (+X driver left hand)
  const indStalkPivot = new THREE.Group();
  indStalkPivot.position.set(-0.058, 0.01, -0.04);
  const indStalkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.16, 8), blackTrimMaterial);
  indStalkMesh.rotation.z = Math.PI / 2;
  indStalkMesh.position.x = -0.08;
  const indStalkTip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.055, 10), blackTrimMaterial);
  indStalkTip.rotation.z = Math.PI / 2;
  indStalkTip.position.x = -0.185;
  indStalkPivot.add(indStalkMesh, indStalkTip);
  registerClickable(indStalkMesh, 'leftInd');
  registerClickable(indStalkTip, 'rightInd');

  const wiperStalkPivot = new THREE.Group();
  wiperStalkPivot.position.set(0.058, 0.01, -0.04);
  const wiperStalkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.2, 8), blackTrimMaterial);
  wiperStalkMesh.rotation.z = Math.PI / 2;
  wiperStalkMesh.position.x = 0.1;
  const wiperStalkTip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.010, 0.045, 10), blackTrimMaterial);
  wiperStalkTip.rotation.z = Math.PI / 2;
  wiperStalkTip.position.x = 0.20;
  wiperStalkPivot.add(wiperStalkMesh, wiperStalkTip);
  registerClickable(wiperStalkMesh, 'wiperSpeed');
  registerClickable(wiperStalkTip, 'wiperSpeed');
  steeringColGroup.add(indStalkPivot, wiperStalkPivot);
  busGroup.add(steeringColGroup);

  // Realistic Heavy Ashok Leyland Bus Steering Wheel (~57cm diameter, textured vulcanized rubber rim, multi-spoke & horn pad)
  const steeringGripTex = createSteeringGripTexture(anisotropy);
  const steeringRubberMat = new THREE.MeshPhysicalMaterial({
    color: 0x16191f,
    map: steeringGripTex.map,
    bumpMap: steeringGripTex.bumpMap,
    bumpScale: 0.015,
    roughness: 0.52,
    metalness: 0.08,
    clearcoat: 0.22,
    clearcoatRoughness: 0.42,
  });
  const steeringTopStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.42,
    metalness: 0.15,
  });

  const steeringGroup = new THREE.Group();
  const wheelRadius = 0.285;
  const wheelTorus = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.032, 16, 44), steeringRubberMat);
  wheelTorus.name = 'steeringWheelRim';
  const wheelTopMarker = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius, 0.034, 10, 10, 0.16),
    steeringTopStripeMat
  );
  wheelTopMarker.rotation.z = Math.PI / 2 - 0.08;
  const wheelAccentRing = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.008, 8, 40), dashAccentMat);
  wheelAccentRing.position.z = 0.025;

  const steeringHubBoss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.092, 0.082, 22),
    blackTrimMaterial
  );
  steeringHubBoss.rotation.x = Math.PI / 2;
  steeringHubBoss.position.z = -0.025;

  const hornPadMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a202c,
    roughness: 0.46,
    metalness: 0.22,
    clearcoat: 0.16,
  });
  const hornPad = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.106, 0.048, 24), hornPadMat);
  hornPad.rotation.x = Math.PI / 2;
  hornPad.position.z = 0.008;
  registerClickable(hornPad, 'horn');
  const hornRing = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.006, 8, 26), chromeMaterial);
  hornRing.position.z = 0.033;
  const hornEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.052, 18), chromeMaterial);
  hornEmblem.rotation.x = Math.PI / 2;
  hornEmblem.position.z = 0.01;
  registerClickable(hornEmblem, 'horn');

  const spokeTop = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.24, 0.022), dashBezelMat);
  spokeTop.position.set(0, 0.135, -0.005);
  const spokeBot = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.23, 0.024), dashBezelMat);
  spokeBot.position.set(0, -0.145, -0.005);
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.044, 0.024), dashBezelMat);
  spokeH.position.set(0, -0.018, -0.005);
  const spokeDiagL = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.036, 0.022), dashBezelMat);
  spokeDiagL.position.set(0.135, -0.115, -0.005);
  spokeDiagL.rotation.z = -0.68;
  const spokeDiagR = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.036, 0.022), dashBezelMat);
  spokeDiagR.position.set(-0.135, -0.115, -0.005);
  spokeDiagR.rotation.z = 0.68;
  const wheelFlatBottomBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.042, 0.044), dashBezelMat);
  wheelFlatBottomBar.position.set(0, -0.258, 0.0);

  steeringGroup.add(
    wheelTorus,
    wheelTopMarker,
    wheelAccentRing,
    steeringHubBoss,
    hornPad,
    hornRing,
    hornEmblem,
    spokeTop,
    spokeBot,
    spokeH,
    spokeDiagL,
    spokeDiagR,
    wheelFlatBottomBar
  );
  const applySteeringStyle = (
    style: typeof currentCockpitProfile.steeringStyle,
    variantId: CockpitVariantId = currentCockpitProfile.id
  ) => {
    spokeTop.visible = false;
    spokeBot.visible = style === 'sport_3spoke' || style === 'luxury_flat';
    spokeH.visible = style !== 'luxury_flat';
    spokeDiagL.visible = style === 'executive_4spoke' || style === 'luxury_flat';
    spokeDiagR.visible = style === 'executive_4spoke' || style === 'luxury_flat';
    wheelAccentRing.visible = style !== 'classic_2spoke';
    wheelFlatBottomBar.visible = style === 'luxury_flat';
    const wScale =
      variantId === 'mini_shuttle'
        ? 0.88
        : variantId === 'luxury_volvo' || variantId === 'low_floor_urban'
          ? 0.92
          : variantId === 'tnstc_classic' || variantId === 'hill_ghat'
            ? 1.03
            : 0.96;
    steeringGroup.scale.set(wScale, wScale, 1);
  };
  applySteeringStyle(currentCockpitProfile.steeringStyle, currentCockpitProfile.id);
  steeringGroup.position.set(-0.66, 1.50, 3.76);
  steeringGroup.rotation.x = 1.04;
  busGroup.add(steeringGroup);

  // Sculpted Anatomical Driver Hands & Uniform Cuffs Gripping the Steering Wheel Rim
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.72 });
  const uniformMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.74 });
  const uniformCuffMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.70 });

  const leftHandOnWheel = makeSculptedHandAssembly(true, skinMat, uniformMat, uniformCuffMat);
  leftHandOnWheel.position.set(0.275, 0.02, 0.02);

  const rightHandOnWheel = makeSculptedHandAssembly(false, skinMat, uniformMat, uniformCuffMat);
  rightHandOnWheel.position.set(-0.275, 0.02, 0.02);

  steeringGroup.add(leftHandOnWheel, rightHandOnWheel);

  // Interactive 3D Side Rocker Switch Bank Wing (mounted via solid console spine, clear of main dash cowl)
  const switchConsoleArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), dashCowlMat);
  switchConsoleArm.position.set(0.06, 1.46, 3.94);
  busGroup.add(switchConsoleArm);

  const switchConsoleGroup = new THREE.Group();
  switchConsoleGroup.position.set(0.04, 1.54, 3.85);
  switchConsoleGroup.rotation.y = Math.PI - 0.36;
  switchConsoleGroup.rotation.x = 0.24;
  busGroup.add(switchConsoleGroup);

  const consoleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.04), dashCowlMat);
  switchConsoleGroup.add(consoleBacking);

  interface SwitchControlEntry {
    action: CockpitActionId;
    pivot: THREE.Group;
    ledMat: THREE.MeshStandardMaterial;
  }
  const switchEntries: SwitchControlEntry[] = [];

  const switchSpecs: Array<{
    action: CockpitActionId;
    label: string;
    row: number;
    col: number;
    onHex: number;
  }> = [
    { action: 'ignition', label: 'IGN', row: 0, col: 0, onHex: 0x10b981 },
    { action: 'headlights', label: 'LAMP', row: 0, col: 1, onHex: 0x34d399 },
    { action: 'highBeam', label: 'HI BM', row: 0, col: 2, onHex: 0x38bdf8 },
    { action: 'hazard', label: 'HAZ', row: 0, col: 3, onHex: 0xef4444 },
    { action: 'door', label: 'DOOR', row: 1, col: 0, onHex: 0xf59e0b },
    { action: 'wiperSpeed', label: 'WIPER', row: 1, col: 1, onHex: 0x38bdf8 },
    { action: 'cabinLight', label: 'CABIN', row: 1, col: 2, onHex: 0xfde047 },
    { action: 'dashDimmer', label: 'DIM', row: 1, col: 3, onHex: 0xa78bfa },
  ];

  // Painted switchbank label plate so players can read every physical 3D switch
  const swLabelCanvas = document.createElement('canvas');
  swLabelCanvas.width = 512;
  swLabelCanvas.height = 256;
  const swCtx = swLabelCanvas.getContext('2d')!;
  swCtx.fillStyle = '#0f172a';
  swCtx.fillRect(0, 0, 512, 256);
  swCtx.strokeStyle = '#334155';
  swCtx.lineWidth = 6;
  swCtx.strokeRect(4, 4, 504, 248);
  swCtx.font = 'bold 22px monospace';
  swCtx.textAlign = 'center';
  swCtx.fillStyle = '#cbd5e1';
  switchSpecs.forEach((sp) => {
    const px = 76 + sp.col * 120;
    const py = sp.row === 0 ? 40 : 162;
    swCtx.fillText(sp.label, px, py);
  });
  const swPlateTex = new THREE.CanvasTexture(swLabelCanvas);
  swPlateTex.colorSpace = THREE.SRGBColorSpace;
  const swPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.43, 0.23),
    new THREE.MeshBasicMaterial({ map: swPlateTex })
  );
  swPlate.position.z = 0.022;
  switchConsoleGroup.add(swPlate);

  const paddleGeom = new THREE.BoxGeometry(0.052, 0.068, 0.024);
  const ledGeom = new THREE.BoxGeometry(0.036, 0.011, 0.008);
  switchSpecs.forEach((sp) => {
    const sx = -0.155 + sp.col * 0.103;
    const sy = sp.row === 0 ? 0.038 : -0.062;
    const pivot = new THREE.Group();
    pivot.position.set(sx, sy, 0.024);
    const paddle = new THREE.Mesh(paddleGeom, blackTrimMaterial);
    const ledMat = new THREE.MeshStandardMaterial({
      color: sp.onHex,
      emissive: sp.onHex,
      emissiveIntensity: 0.15,
    });
    const led = new THREE.Mesh(ledGeom, ledMat);
    led.position.set(0, 0.02, 0.012);
    pivot.add(paddle, led);
    registerClickable(paddle, sp.action);
    registerClickable(led, sp.action);
    switchConsoleGroup.add(pivot);
    switchEntries.push({ action: sp.action, pivot, ledMat });
  });

  // Animated Sculpted Left Gear-Shifting Hand anchored near driver left shoulder
  const shiftArmGroup = makeSculptedHandAssembly(true, skinMat, uniformMat, uniformCuffMat);
  shiftArmGroup.position.set(-0.24, 1.70, 3.72);
  shiftArmGroup.rotation.x = 0.65;
  shiftArmGroup.visible = false;
  busGroup.add(shiftArmGroup);

  // 6-Speed + R + N H-Gate Shifter Assembly (Pleated Rubber Gaiter Boot, Ergonomic Knob & H-Gate Diagram Cap)
  const shifterPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.32), dashCowlMat);
  shifterPedestal.position.set(-0.24, 1.10, 3.72);
  const gearStickGroup = new THREE.Group();
  gearStickGroup.position.set(-0.24, 1.24, 3.72);
  const shifterBasePlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.24), dashCowlMat);
  shifterBasePlate.position.set(-0.24, 1.24, 3.72);
  const shifterTrimRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 8, 22), dashBezelMat);
  shifterTrimRing.rotation.x = Math.PI / 2;
  shifterTrimRing.position.set(-0.24, 1.26, 3.72);
  const shifterBoot = new THREE.Mesh(makeShifterBellowsGeometry(), blackTrimMaterial);
  shifterBoot.position.y = 0.018;
  const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.44, 12), chromeMaterial);
  stickShaft.position.y = 0.22;
  const stickKnob = new THREE.Mesh(makeErgonomicShiftKnobGeometry(), shifterKnobMat);
  stickKnob.position.y = 0.41;
  const hGateTex = createHGateCapTexture(anisotropy);
  const knobCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.008, 16),
    new THREE.MeshStandardMaterial({ map: hGateTex, roughness: 0.32, metalness: 0.18 })
  );
  knobCap.position.y = 0.504;
  knobCap.rotation.y = Math.PI;
  registerClickable(stickKnob, 'gearUp');
  registerClickable(knobCap, 'gearUp');
  registerClickable(stickShaft, 'gearDown');
  registerClickable(shifterBoot, 'gearDown');
  gearStickGroup.add(shifterBoot, stickShaft, stickKnob, knobCap);
  busGroup.add(shifterPedestal, shifterBasePlate, shifterTrimRing, gearStickGroup);

  // Physical 3D Pneumatic Parking Brake Lever on floor-grounded right-hand console pod (-1.04)
  const parkBrakePod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.42), dashCowlMat);
  parkBrakePod.position.set(-1.07, 1.15, 3.66);
  const parkBrakeBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.22), blackTrimMaterial);
  parkBrakeBase.position.set(-1.04, 1.35, 3.68);
  const parkBrakePivot = new THREE.Group();
  parkBrakePivot.position.set(-1.04, 1.39, 3.72);
  const parkShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.28, 10), chromeMaterial);
  parkShaft.rotation.x = Math.PI / 2;
  parkShaft.position.z = -0.12;
  const parkGrip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.068, 5, 10),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 })
  );
  parkGrip.rotation.x = Math.PI / 2;
  parkGrip.position.z = -0.25;
  registerClickable(parkGrip, 'parkingBrake');
  registerClickable(parkShaft, 'parkingBrake');
  parkBrakePivot.add(parkShaft, parkGrip);
  busGroup.add(parkBrakePod, parkBrakeBase, parkBrakePivot);

  // Anchored Driver Footwell Pedals (Suspended Clutch & Brake + Floor-Hinged Organ Accelerator with Grip Ribs)
  const pedalBracketBeam = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.07), blackTrimMaterial);
  pedalBracketBeam.position.set(-0.68, 1.25, 4.08);
  const pedalArmGeom = new THREE.BoxGeometry(0.022, 0.22, 0.024);
  const pedalPadGeom = new THREE.BoxGeometry(0.085, 0.13, 0.024);
  const pedalTreadRibGeom = new THREE.BoxGeometry(0.072, 0.012, 0.008);

  const clutchPedal = new THREE.Group();
  clutchPedal.position.set(-0.81, 1.24, 4.08);
  clutchPedal.rotation.x = -0.24;
  const clutchArm = new THREE.Mesh(pedalArmGeom, chromeMaterial);
  clutchArm.position.set(0, -0.10, -0.02);
  const clutchPad = new THREE.Mesh(pedalPadGeom, blackTrimMaterial);
  clutchPad.position.set(0, -0.19, -0.035);
  clutchPedal.add(clutchArm, clutchPad);
  for (const ry of [-0.04, 0, 0.04]) {
    const rib = new THREE.Mesh(pedalTreadRibGeom, chromeMaterial);
    rib.position.set(0, -0.19 + ry, -0.048);
    clutchPedal.add(rib);
  }

  const brakePedal = new THREE.Group();
  brakePedal.position.set(-0.66, 1.24, 4.08);
  brakePedal.rotation.x = -0.24;
  const brakeArm = new THREE.Mesh(pedalArmGeom, chromeMaterial);
  brakeArm.position.set(0, -0.10, -0.02);
  const brakePad = new THREE.Mesh(pedalPadGeom, blackTrimMaterial);
  brakePad.position.set(0, -0.19, -0.035);
  brakePedal.add(brakeArm, brakePad);
  for (const ry of [-0.04, 0, 0.04]) {
    const rib = new THREE.Mesh(pedalTreadRibGeom, chromeMaterial);
    rib.position.set(0, -0.19 + ry, -0.048);
    brakePedal.add(rib);
  }

  const accelBasePlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.08), blackTrimMaterial);
  accelBasePlate.position.set(-0.51, 0.98, 4.01);
  const accelPedal = new THREE.Group();
  accelPedal.position.set(-0.51, 0.985, 4.00);
  accelPedal.rotation.x = 0.42;
  const accelPad = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.21, 0.026), chromeMaterial);
  accelPad.position.set(0, 0.105, 0.01);
  accelPedal.add(accelPad);
  busGroup.add(pedalBracketBeam, clutchPedal, brakePedal, accelBasePlate, accelPedal);

  // Auspicious Tamil Nadu Marigold Flower Garland on Windshield (Cord + Marigolds + Mango Leaf Accents)
  const garlandGroup = new THREE.Group();
  const marigoldOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 });
  const marigoldYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72 });
  const mangoLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
  const garlandPts: THREE.Vector3[] = [];
  for (let gx = -0.88; gx <= 0.88; gx += 0.11) {
    const sag = Math.cos((gx / 0.92) * (Math.PI / 2)) * 0.19;
    garlandPts.push(new THREE.Vector3(gx, 2.57 - sag, 4.48));
  }
  const garlandCord = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garlandPts), 24, 0.007, 6, false),
    mangoLeafMat
  );
  garlandGroup.add(garlandCord);
  for (let gx = -0.84; gx <= 0.84; gx += 0.12) {
    const sag = Math.cos((gx / 0.92) * (Math.PI / 2)) * 0.19;
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 10, 8),
      Math.abs(Math.round(gx * 10)) % 2 === 0 ? marigoldOrange : marigoldYellow
    );
    flower.position.set(gx, 2.57 - sag, 4.48);
    garlandGroup.add(flower);
    if (Math.abs(Math.round(gx * 25)) % 2 === 0) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.055, 0.008), mangoLeafMat);
      leaf.position.set(gx + 0.045, 2.54 - sag, 4.48);
      leaf.rotation.z = gx * 0.35;
      garlandGroup.add(leaf);
    }
  }
  busGroup.add(garlandGroup);

  // Customizable Dashboard Centerpiece Accessories (Flush ON top of dash surface y=1.59)
  const dashAccessoryGroup = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.22,
  });
  const brassIdolGroup = makeSculptedBrassIdolGroup(brassMat);
  brassIdolGroup.position.set(-0.22, 1.595, 4.38);
  brassIdolGroup.visible = false;

  const jasmineGarlandGroup = new THREE.Group();
  const jasmineMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.55 });
  for (let j = -0.35; j <= 0.35; j += 0.065) {
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), jasmineMat);
    bud.position.set(j, 2.48 - Math.cos(j * 3.5) * 0.08, 4.42);
    jasmineGarlandGroup.add(bud);
  }
  jasmineGarlandGroup.visible = false;

  const digitalClockGroup = new THREE.Group();
  digitalClockGroup.position.set(-0.2, 1.618, 4.38);
  const clockHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.055, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.4 })
  );
  const clockTex = createDigitalClockFaceTexture(anisotropy);
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.118, 0.038),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clockTex,
      emissive: 0xffffff,
      emissiveMap: clockTex,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  clockFace.position.z = -0.021;
  clockFace.rotation.y = Math.PI;
  digitalClockGroup.add(clockHousing, clockFace);
  digitalClockGroup.visible = false;

  dashAccessoryGroup.add(brassIdolGroup, jasmineGarlandGroup, digitalClockGroup);
  busGroup.add(dashAccessoryGroup);

  // Interior overhead convex wide rearview mirror + Cast-Metal Ceiling Mount Stem
  const intMirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.19, 8), blackTrimMaterial);
  intMirrorStem.position.set(-0.24, 2.66, 4.39);
  intMirrorStem.rotation.x = 0.42;
  const intMirrorHead = new THREE.Group();
  intMirrorHead.position.set(-0.24, 2.57, 4.34);
  intMirrorHead.rotation.set(-0.16, 0.22, 0);
  const intMirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.03), blackTrimMaterial);
  const interiorGlass = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
    flipPlaneUvHorizontal(new THREE.PlaneGeometry(0.35, 0.088)),
    fallbackMirrorMatBase
  );
  interiorGlass.position.z = -0.018;
  interiorGlass.rotation.y = Math.PI;
  registerClickable(intMirrorFrame, 'mirrorAdjust');
  registerClickable(interiorGlass, 'mirrorAdjust');
  intMirrorHead.add(intMirrorFrame, interiorGlass);
  busGroup.add(intMirrorStem, intMirrorHead);

  // Clickable Seatbelt Buckle Switch on driver's left hip bolster
  const beltBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.09, 0.055),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45 })
  );
  beltBuckle.position.set(-0.44, 1.34, 3.45);
  registerClickable(beltBuckle, 'seatbelt');
  busGroup.add(beltBuckle);

  // Cushioned Passenger Cabin Interiors (Sculpted Contoured Seats, Molded Rear Shells, Antimacassars, Tubular Frames)
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    map: seatFabricTexSet.map,
    bumpMap: seatFabricTexSet.bumpMap,
    bumpScale: 0.016,
    roughness: 0.70,
    metalness: 0.04,
  });
  const seatShellMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.62,
    metalness: 0.12,
  });
  const antimacassarMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.86,
    metalness: 0.02,
  });
  const berthSheetMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.74 });
  const berthBlanketMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.82 });
  const nightLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.2,
  });
  const tvScreenMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.55,
  });

  // Shared static sculpted geometries so switching buses/liveries creates zero GPU geometry leaks
  const cushionStdGeom = makeContouredSeatCushionGeom(0.75, 0.44);
  const backrestLowGeom = makeContouredSeatBackGeom(0.75, 0.52, 0.11);
  const rearShellLowGeom = makeContouredSeatRearShellGeom(0.75, 0.52);
  const backrestHighGeom = makeContouredSeatBackGeom(0.75, 0.74, 0.12);
  const rearShellHighGeom = makeContouredSeatRearShellGeom(0.75, 0.74);
  const benchTripleCushionGeom = makeContouredSeatCushionGeom(0.98, 0.44);
  const benchTripleBackGeom = makeContouredSeatBackGeom(0.98, 0.52, 0.11);
  const rearShellTripleGeom = makeContouredSeatRearShellGeom(0.98, 0.52);
  const execSingleCushionGeom = makeContouredSeatCushionGeom(0.64, 0.48);
  const execSingleBackGeom = makeContouredSeatBackGeom(0.64, 0.84, 0.13);
  const rearShellExecSingleGeom = makeContouredSeatRearShellGeom(0.64, 0.84);
  const execTwinCushionGeom = makeContouredSeatCushionGeom(0.98, 0.48);
  const execTwinBackGeom = makeContouredSeatBackGeom(0.98, 0.84, 0.13);
  const rearShellExecTwinGeom = makeContouredSeatRearShellGeom(0.98, 0.84);
  const sleeperSingleBunkGeom = new THREE.BoxGeometry(0.68, 0.15, 1.55);
  const sleeperTwinBunkGeom = new THREE.BoxGeometry(1.06, 0.15, 1.55);
  const bolsterPillowGeom = new THREE.CylinderGeometry(0.065, 0.065, 0.42, 12);
  bolsterPillowGeom.rotateZ(Math.PI / 2);
  const seatFrameStdGeom = makeTubularSeatFrameGeom(0.245);
  const seatFrameWideGeom = makeTubularSeatFrameGeom(0.32);
  const seatFrameNarrowGeom = makeTubularSeatFrameGeom(0.20);
  const sleeperLegGeom = new THREE.CylinderGeometry(0.022, 0.022, 1.16, 10);
  const headrestPillowGeom = new THREE.BoxGeometry(0.30, 0.14, 0.075);
  const antimacassarClothGeom = makeAntimacassarCoverGeom(0.30);
  const seatArmrestGeom = makeContouredArmrestGeom();
  const stanchionGeom = new THREE.CylinderGeometry(0.018, 0.018, 1.92, 10);
  const handStrapLoopGeom = makeHandStrapLoopGeom();
  const seatGrabBarGeom = new THREE.CylinderGeometry(0.014, 0.014, 0.62, 8);
  seatGrabBarGeom.rotateZ(Math.PI / 2);
  const parcelShelfGeom = new THREE.BoxGeometry(0.42, 0.032, 6.2);
  const lockerDoorGeom = new THREE.BoxGeometry(0.46, 0.24, 6.2);

  const cabinInteriorGroup = new THREE.Group();
  busGroup.add(cabinInteriorGroup);

  const grabRailGeom = new THREE.CylinderGeometry(0.02, 0.02, 6.2, 10);
  grabRailGeom.rotateX(Math.PI / 2);
  const leftRail = new THREE.Mesh(grabRailGeom, chromeMaterial);
  leftRail.position.set(-0.52, 2.74, -1.0);
  const rightRail = new THREE.Mesh(grabRailGeom, chromeMaterial);
  rightRail.position.set(0.52, 2.74, -1.0);
  busGroup.add(leftRail, rightRail);

  // Overhead AC ceiling louver diffuser strips (shown on AC / SETC / Private luxury coaches)
  const acDiffuserGroup = new THREE.Group();
  const acDuctGeom = new THREE.BoxGeometry(0.18, 0.05, 6.2);
  const acDuctL = new THREE.Mesh(acDuctGeom, interiorPanelMat);
  acDuctL.position.set(-0.74, 2.86, -1.0);
  const acDuctR = new THREE.Mesh(acDuctGeom, interiorPanelMat);
  acDuctR.position.set(0.74, 2.86, -1.0);
  acDiffuserGroup.add(acDuctL, acDuctR);
  const acNozzleGeom = new THREE.CylinderGeometry(0.026, 0.026, 0.04, 10);
  for (let nz = 1.85; nz >= -3.65; nz -= 1.1) {
    const nozL = new THREE.Mesh(acNozzleGeom, chromeMaterial);
    nozL.position.set(-0.74, 2.825, nz);
    const nozR = new THREE.Mesh(acNozzleGeom, chromeMaterial);
    nozR.position.set(0.74, 2.825, nz);
    acDiffuserGroup.add(nozL, nozR);
  }
  busGroup.add(acDiffuserGroup);

  // Individual overhead passenger reading lamps (toggled from Cab Comfort drawer)
  const readingLightsGroup = new THREE.Group();
  const readingLampGeom = new THREE.BoxGeometry(0.11, 0.03, 0.16);
  const readingLampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.05,
    roughness: 0.3,
  });
  for (let lz = 1.85; lz >= -3.65; lz -= 1.1) {
    const lampL = new THREE.Mesh(readingLampGeom, readingLampMat);
    lampL.position.set(-0.92, 2.79, lz);
    const lampR = new THREE.Mesh(readingLampGeom, readingLampMat);
    lampR.position.set(0.92, 2.79, lz);
    readingLightsGroup.add(lampL, lampR);
  }
  busGroup.add(readingLightsGroup);

  // Pooled 3D Seated & Standing Cabin Passengers (strictly 2 InstancedMesh objects = 2 GPU draw calls)
  const MAX_SEATED_PAX = 36;
  const MAX_STANDING_PAX = 24;
  const MAX_TOTAL_PAX = MAX_SEATED_PAX + MAX_STANDING_PAX;
  const seatedPaxGroup = new THREE.Group();
  seatedPaxGroup.visible = false;
  const { torsoGeom: paxTorsoGeom, headGeom: paxHeadGeom } = makeSculptedPassengerGeometries();
  const paxTorsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const paxHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const paxTorsoInst = new THREE.InstancedMesh(paxTorsoGeom, paxTorsoMat, MAX_TOTAL_PAX);
  const paxHeadInst = new THREE.InstancedMesh(paxHeadGeom, paxHeadMat, MAX_TOTAL_PAX);
  paxTorsoInst.frustumCulled = false;
  paxHeadInst.frustumCulled = false;
  paxTorsoInst.count = 0;
  paxHeadInst.count = 0;

  const attirePalette = [
    0x1d4ed8, 0xd97706, 0x059669, 0xbe123c, 0x7c3aed,
    0x0284c7, 0xb45309, 0x334155, 0x0f766e, 0xe11d48,
  ];
  const skinPalette = [0x8d5524, 0xc68642, 0x6f4321, 0xa5693c, 0x7a4b27];
  const tmpPaxColor = new THREE.Color();
  for (let i = 0; i < MAX_TOTAL_PAX; i++) {
    tmpPaxColor.setHex(attirePalette[(i * 7 + 3) % attirePalette.length]);
    paxTorsoInst.setColorAt(i, tmpPaxColor);
    tmpPaxColor.setHex(skinPalette[(i * 5 + 1) % skinPalette.length]);
    paxHeadInst.setColorAt(i, tmpPaxColor);
  }
  if (paxTorsoInst.instanceColor) paxTorsoInst.instanceColor.needsUpdate = true;
  if (paxHeadInst.instanceColor) paxHeadInst.instanceColor.needsUpdate = true;
  seatedPaxGroup.add(paxTorsoInst, paxHeadInst);
  busGroup.add(seatedPaxGroup);

  const standSlots: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < MAX_STANDING_PAX; i++) {
    if (i < 16) {
      standSlots.push({
        x: i % 2 === 0 ? -0.10 : 0.12,
        z: 1.66 - Math.floor(i / 2) * 0.48,
      });
    } else {
      const bayIdx = i - 16;
      standSlots.push({
        x: bayIdx % 2 === 0 ? 0.56 : 0.78,
        z: 1.56 - Math.floor(bayIdx / 2) * 0.42,
      });
    }
  }

  let seatSlots: Array<{ x: number; y: number; z: number }> = [];
  let lastSeatedPaxCount = 0;
  let currentInteriorCat: BusCategory = livery.busCategory || 'gov_ordinary';
  let currentInteriorSleeper = Boolean(livery.isSleeper);
  const paxDummy = new THREE.Object3D();

  const applySeatedPaxInstances = (count: number) => {
    lastSeatedPaxCount = Math.max(0, Math.round(count));
    const maxSeated = Math.min(seatSlots.length, MAX_SEATED_PAX);
    const targetSeated = Math.min(maxSeated, lastSeatedPaxCount);
    const allowsStanding =
      !currentInteriorSleeper &&
      (currentInteriorCat === 'mini_bus' ||
        currentInteriorCat === 'low_floor_city' ||
        currentInteriorCat === 'city_town' ||
        currentInteriorCat === 'gov_ordinary' ||
        currentInteriorCat === 'gov_express' ||
        currentInteriorCat === 'hill_bus');
    const overflow = Math.max(0, lastSeatedPaxCount - maxSeated);
    const targetStanding = allowsStanding ? Math.min(MAX_STANDING_PAX, overflow) : 0;
    const totalVisible = targetSeated + targetStanding;

    paxTorsoInst.count = totalVisible;
    paxHeadInst.count = totalVisible;
    seatedPaxGroup.visible = totalVisible > 0;

    for (let i = 0; i < targetSeated; i++) {
      const slot = seatSlots[i];
      const yawJitter = ((i * 19) % 7 - 3) * 0.04;
      const heightOffset = ((i * 13) % 5 - 2) * 0.014;
      paxDummy.scale.set(1, 1, 1);
      paxDummy.position.set(slot.x, slot.y + 0.22 + heightOffset, slot.z);
      paxDummy.rotation.set(0.06, yawJitter, 0);
      paxDummy.updateMatrix();
      paxTorsoInst.setMatrixAt(i, paxDummy.matrix);

      paxDummy.scale.set(1, 1, 1);
      paxDummy.position.set(slot.x, slot.y + 0.54 + heightOffset, slot.z + 0.01);
      paxDummy.rotation.set(0, yawJitter * 1.4, 0);
      paxDummy.updateMatrix();
      paxHeadInst.setMatrixAt(i, paxDummy.matrix);
    }
    for (let i = 0; i < targetStanding; i++) {
      const slot = standSlots[i];
      const slotIdx = targetSeated + i;
      const yawJitter = ((i * 17) % 5 - 2) * 0.08;
      // Ground standing figure on floor y=0.96..1.76 with head at y=1.91
      paxDummy.scale.set(0.95, 1.82, 0.95);
      paxDummy.position.set(slot.x, 1.38, slot.z);
      paxDummy.rotation.set(0, yawJitter, 0);
      paxDummy.updateMatrix();
      paxTorsoInst.setMatrixAt(slotIdx, paxDummy.matrix);

      paxDummy.scale.set(1, 1, 1);
      paxDummy.position.set(slot.x, 1.91, slot.z);
      paxDummy.rotation.set(0, yawJitter, 0);
      paxDummy.updateMatrix();
      paxHeadInst.setMatrixAt(slotIdx, paxDummy.matrix);
    }
    if (totalVisible > 0) {
      paxTorsoInst.instanceMatrix.needsUpdate = true;
      paxHeadInst.instanceMatrix.needsUpdate = true;
      paxTorsoInst.computeBoundingSphere();
      paxHeadInst.computeBoundingSphere();
    }
  };

  const seatBackrestMeshes: THREE.Object3D[] = [];
  let seatsReclinedState = false;

  const addGroundedSeatLegs = (centerX: number, halfWidth: number, centerZ: number) => {
    const frameGeom =
      halfWidth > 0.38
        ? seatFrameWideGeom
        : halfWidth < 0.30
          ? seatFrameNarrowGeom
          : seatFrameStdGeom;
    const pedestal = new THREE.Mesh(frameGeom, blackTrimMaterial);
    pedestal.position.set(centerX, 1.065, centerZ);
    cabinInteriorGroup.add(pedestal);
  };

  const buildContouredSeatBackGroup = (
    backGeom: THREE.BufferGeometry,
    shellGeom: THREE.BufferGeometry,
    backThicknessOffset: number,
    options?: { antimacassarPositionsX?: number[]; headrestY?: number; backHeight?: number }
  ) => {
    const g = new THREE.Group();
    const cushionBack = new THREE.Mesh(backGeom, seatMat);
    const rearShell = new THREE.Mesh(shellGeom, seatShellMat);
    rearShell.position.z = -backThicknessOffset * 0.52;
    g.add(cushionBack, rearShell);
    if (options?.antimacassarPositionsX && options.headrestY !== undefined) {
      for (const hx of options.antimacassarPositionsX) {
        const cover = new THREE.Mesh(antimacassarClothGeom, antimacassarMat);
        cover.position.set(hx, options.headrestY, 0);
        g.add(cover);
      }
    }
    return g;
  };

  const rebuildCabinInterior = (cat: BusCategory, isSleeperBus: boolean) => {
    currentInteriorCat = cat;
    currentInteriorSleeper = isSleeperBus;
    seatBackrestMeshes.length = 0;
    while (cabinInteriorGroup.children.length > 0) {
      cabinInteriorGroup.remove(cabinInteriorGroup.children[0]);
    }
    const nextSlots: Array<{ x: number; y: number; z: number }> = [];

    if (isSleeperBus) {
      // 2+1 Double-Tier Sleeper Berths (12 berth slots split across lower y=1.25 and upper y=1.90 tiers)
      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const z = 1.42 - rIdx * 1.71;
        nextSlots.push({ x: -0.82, y: 1.25, z: z + 0.1 });
        nextSlots.push({ x: 0.8, y: rIdx % 2 === 0 ? 1.25 : 1.90, z: z + 0.1 });
        nextSlots.push({ x: -0.42, y: rIdx % 2 === 0 ? 1.90 : 1.25, z: z + 0.1 });
        [1.18, 2.08].forEach((by) => {
          const twinMat = new THREE.Mesh(sleeperTwinBunkGeom, seatMat);
          twinMat.position.set(-0.62, by, z);
          const twinSheet = new THREE.Mesh(sleeperTwinBunkGeom, berthSheetMat);
          twinSheet.scale.set(0.92, 0.35, 0.85);
          twinSheet.position.set(-0.62, by + 0.09, z - 0.05);
          const twinBlanket = new THREE.Mesh(sleeperTwinBunkGeom, berthBlanketMat);
          twinBlanket.scale.set(0.90, 0.28, 0.42);
          twinBlanket.position.set(-0.62, by + 0.115, z - 0.32);
          const twinPillow = new THREE.Mesh(bolsterPillowGeom, berthSheetMat);
          twinPillow.scale.set(1, 1.35, 1);
          twinPillow.position.set(-0.62, by + 0.13, z + 0.58);

          const singleMat = new THREE.Mesh(sleeperSingleBunkGeom, seatMat);
          singleMat.position.set(0.8, by, z);
          const singleSheet = new THREE.Mesh(sleeperSingleBunkGeom, berthSheetMat);
          singleSheet.scale.set(0.9, 0.35, 0.85);
          singleSheet.position.set(0.8, by + 0.09, z - 0.05);
          const singleBlanket = new THREE.Mesh(sleeperSingleBunkGeom, berthBlanketMat);
          singleBlanket.scale.set(0.88, 0.28, 0.42);
          singleBlanket.position.set(0.8, by + 0.115, z - 0.32);
          const singlePillow = new THREE.Mesh(bolsterPillowGeom, berthSheetMat);
          singlePillow.position.set(0.8, by + 0.13, z + 0.58);

          cabinInteriorGroup.add(
            twinMat,
            twinSheet,
            twinBlanket,
            twinPillow,
            singleMat,
            singleSheet,
            singleBlanket,
            singlePillow
          );
        });
        [
          [-0.22, z + 0.62],
          [-0.22, z - 0.62],
          [0.48, z + 0.62],
          [0.48, z - 0.62],
        ].forEach(([lx, lz]) => {
          const post = new THREE.Mesh(sleeperLegGeom, chromeMaterial);
          post.position.set(lx, 1.54, lz);
          cabinInteriorGroup.add(post);
        });
        // Chrome safety guard rails & upper-bunk climb rungs
        const guardRailL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.24, 8), chromeMaterial);
        guardRailL.rotation.x = Math.PI / 2;
        guardRailL.position.set(-0.22, 2.26, z);
        const guardRailR = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.24, 8), chromeMaterial);
        guardRailR.rotation.x = Math.PI / 2;
        guardRailR.position.set(0.48, 2.26, z);
        cabinInteriorGroup.add(guardRailL, guardRailR);
        for (const ry of [1.46, 1.74]) {
          const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), chromeMaterial);
          rung.rotation.x = Math.PI / 2;
          rung.position.set(-0.22, ry, z + 0.46);
          cabinInteriorGroup.add(rung);
        }
      }
      const nightStripL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 6.2), nightLedMat);
      nightStripL.position.set(-1.12, 2.55, -1.05);
      const nightStripR = nightStripL.clone();
      nightStripR.position.x = 1.12;
      cabinInteriorGroup.add(nightStripL, nightStripR);
      seatSlots = nextSlots;
      applySeatedPaxInstances(lastSeatedPaxCount);
      return;
    }

    if (cat === 'mini_bus') {
      // 2+1 Compact Gramiya Mini-Shuttle Seats (6 tight rows from z=1.65 to -2.35 -> 18 seats + wide aisle)
      for (let r = 0; r < 6; r++) {
        const z = 1.65 - r * 0.80;
        nextSlots.push({ x: -0.92, y: 1.21, z: z + 0.04 });
        nextSlots.push({ x: -0.52, y: 1.21, z: z + 0.04 });
        nextSlots.push({ x: 0.78, y: 1.21, z: z + 0.04 });

        const twinC = new THREE.Mesh(cushionStdGeom, seatMat);
        twinC.position.set(-0.72, 1.14, z + 0.14);
        const twinB = buildContouredSeatBackGroup(backrestLowGeom, rearShellLowGeom, 0.11);
        twinB.position.set(-0.72, 1.40, z - 0.06);
        addGroundedSeatLegs(-0.72, 0.34, z + 0.14);

        const singleC = new THREE.Mesh(execSingleCushionGeom, seatMat);
        singleC.position.set(0.78, 1.14, z + 0.14);
        const singleB = buildContouredSeatBackGroup(backrestLowGeom, rearShellLowGeom, 0.11);
        singleB.scale.x = 0.85;
        singleB.position.set(0.78, 1.40, z - 0.06);
        addGroundedSeatLegs(0.78, 0.28, z + 0.14);

        cabinInteriorGroup.add(twinC, twinB, singleC, singleB);
      }
      for (let z = 1.1; z >= -1.8; z -= 1.45) {
        const pole = new THREE.Mesh(stanchionGeom, chromeMaterial);
        pole.position.set(0.18, 1.92, z);
        cabinInteriorGroup.add(pole);
      }
      seatSlots = nextSlots;
      applySeatedPaxInstances(lastSeatedPaxCount);
      return;
    }

    if (cat === 'low_floor_city') {
      // MTC Low-Floor AC City: Open wheelchair/standee bay (+X, z=0.35..1.85), wide center exit clearance (z=-1.2..0.0), 24 perimeter seats
      const lfRows = [1.80, 0.90, 0.05, -0.80, -1.65, -2.50, -3.35, -4.15];
      const yellowPoleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.22 });
      lfRows.forEach((z, rIdx) => {
        nextSlots.push({ x: -0.94, y: 1.21, z: z + 0.04 });
        nextSlots.push({ x: -0.54, y: 1.21, z: z + 0.04 });
        const leftC = new THREE.Mesh(cushionStdGeom, seatMat);
        leftC.position.set(-0.74, 1.14, z + 0.14);
        const leftB = buildContouredSeatBackGroup(backrestLowGeom, rearShellLowGeom, 0.11);
        leftB.position.set(-0.74, 1.41, z - 0.06);
        addGroundedSeatLegs(-0.74, 0.34, z + 0.14);
        cabinInteriorGroup.add(leftC, leftB);

        if (rIdx >= 4) {
          nextSlots.push({ x: 0.54, y: 1.21, z: z + 0.04 });
          nextSlots.push({ x: 0.94, y: 1.21, z: z + 0.04 });
          const rightC = new THREE.Mesh(cushionStdGeom, seatMat);
          rightC.position.set(0.74, 1.14, z + 0.14);
          const rightB = buildContouredSeatBackGroup(backrestLowGeom, rearShellLowGeom, 0.11);
          rightB.position.set(0.74, 1.41, z - 0.06);
          addGroundedSeatLegs(0.74, 0.34, z + 0.14);
          cabinInteriorGroup.add(rightC, rightB);
        }
      });

      const bayRailV1 = new THREE.Mesh(stanchionGeom, yellowPoleMat);
      bayRailV1.position.set(0.45, 1.92, 1.72);
      const bayRailV2 = new THREE.Mesh(stanchionGeom, yellowPoleMat);
      bayRailV2.position.set(0.45, 1.92, 0.42);
      const bayRailH = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.32, 10), yellowPoleMat);
      bayRailH.rotation.x = Math.PI / 2;
      bayRailH.position.set(0.45, 1.52, 1.07);
      const bayBackPad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 1.10), seatMat);
      bayBackPad.position.set(1.12, 1.48, 1.08);
      cabinInteriorGroup.add(bayRailV1, bayRailV2, bayRailH, bayBackPad);

      for (let z = 1.4; z >= -3.1; z -= 1.5) {
        const yPole = new THREE.Mesh(stanchionGeom, yellowPoleMat);
        yPole.position.set(-0.22, 1.92, z);
        const strap = new THREE.Mesh(handStrapLoopGeom, yellowPoleMat);
        strap.position.set(0.52, 2.61, z - 0.25);
        cabinInteriorGroup.add(yPole, strap);
      }
      const nextStopBanner = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.04), nightLedMat);
      nextStopBanner.position.set(0, 2.68, 2.86);
      cabinInteriorGroup.add(nextStopBanner);

      seatSlots = nextSlots;
      applySeatedPaxInstances(lastSeatedPaxCount);
      return;
    }

    if (cat === 'setc_long' || cat === 'private_operator') {
      // 2+1 Executive Wide Push-Back Recliners with Antimacassars & Molded Rear Magazine Shells
      for (let z = 1.80; z >= -3.70; z -= 1.10) {
        nextSlots.push({ x: -0.91, y: 1.24, z: z + 0.04 });
        nextSlots.push({ x: 0.79, y: 1.24, z: z + 0.04 });
        nextSlots.push({ x: -0.41, y: 1.24, z: z + 0.04 });

        const twinC = new THREE.Mesh(execTwinCushionGeom, seatMat);
        twinC.position.set(-0.66, 1.16, z + 0.14);
        const twinB = buildContouredSeatBackGroup(execTwinBackGeom, rearShellExecTwinGeom, 0.13, {
          antimacassarPositionsX: [-0.24, 0.24],
          headrestY: 0.34,
        });
        twinB.position.set(-0.66, 1.54, z - 0.09);
        twinB.rotation.x = seatsReclinedState ? -0.34 : -0.14;
        seatBackrestMeshes.push(twinB);
        const twinArm = new THREE.Mesh(seatArmrestGeom, blackTrimMaterial);
        twinArm.position.set(-0.18, 1.32, z + 0.12);
        addGroundedSeatLegs(-0.66, 0.44, z + 0.14);

        const singleC = new THREE.Mesh(execSingleCushionGeom, seatMat);
        singleC.position.set(0.79, 1.16, z + 0.14);
        const singleB = buildContouredSeatBackGroup(execSingleBackGeom, rearShellExecSingleGeom, 0.13, {
          antimacassarPositionsX: [0],
          headrestY: 0.34,
        });
        singleB.position.set(0.79, 1.54, z - 0.09);
        singleB.rotation.x = seatsReclinedState ? -0.34 : -0.14;
        seatBackrestMeshes.push(singleB);
        const singleArm = new THREE.Mesh(seatArmrestGeom, blackTrimMaterial);
        singleArm.position.set(0.47, 1.32, z + 0.12);
        addGroundedSeatLegs(0.79, 0.28, z + 0.14);

        cabinInteriorGroup.add(twinC, twinB, twinArm, singleC, singleB, singleArm);
      }
      const lockerL = new THREE.Mesh(lockerDoorGeom, interiorPanelMat);
      lockerL.position.set(-0.92, 2.74, -1.0);
      const lockerR = new THREE.Mesh(lockerDoorGeom, interiorPanelMat);
      lockerR.position.set(0.92, 2.74, -1.0);
      const tvBezel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.41, 0.055), blackTrimMaterial);
      tvBezel.position.set(0, 2.66, 2.95);
      const tvPanel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.04), tvScreenMat);
      tvPanel.position.set(0, 2.66, 2.935);
      cabinInteriorGroup.add(lockerL, lockerR, tvBezel, tvPanel);
      seatSlots = nextSlots;
      applySeatedPaxInstances(lastSeatedPaxCount);
      return;
    }

    if (cat === 'city_town' || cat === 'gov_ordinary') {
      // 3+2 High-Capacity Commuter Benches (Clear of front stairwell z<=1.82 and Town rear doorway)
      const isTown = cat === 'city_town';
      const zRows = [1.82, 0.86, -0.10, -1.06, -2.02, -2.98, -3.94];
      zRows.forEach((z) => {
        nextSlots.push({ x: -0.95, y: 1.21, z: z + 0.04 });
        nextSlots.push({ x: -0.57, y: 1.21, z: z + 0.04 });
        const leftBenchC = new THREE.Mesh(cushionStdGeom, seatMat);
        leftBenchC.position.set(-0.76, 1.14, z + 0.14);
        const leftBenchB = buildContouredSeatBackGroup(backrestLowGeom, rearShellLowGeom, 0.11);
        leftBenchB.position.set(-0.76, 1.4, z - 0.06);
        addGroundedSeatLegs(-0.76, 0.34, z + 0.14);
        cabinInteriorGroup.add(leftBenchC, leftBenchB);

        const blockedByRearDoor = isTown && z <= -1.95 && z >= -3.05;
        if (!blockedByRearDoor) {
          nextSlots.push({ x: 0.92, y: 1.21, z: z + 0.04 });
          nextSlots.push({ x: 0.38, y: 1.21, z: z + 0.04 });
          nextSlots.push({ x: 0.65, y: 1.21, z: z + 0.04 });
          const rightBenchC = new THREE.Mesh(benchTripleCushionGeom, seatMat);
          rightBenchC.position.set(0.65, 1.14, z + 0.14);
          const rightBenchB = buildContouredSeatBackGroup(benchTripleBackGeom, rearShellTripleGeom, 0.11);
          rightBenchB.position.set(0.65, 1.4, z - 0.06);
          addGroundedSeatLegs(0.65, 0.44, z + 0.14);
          cabinInteriorGroup.add(rightBenchC, rightBenchB);
        }
      });

      for (let z = 1.45; z >= -3.2; z -= 1.55) {
        [-0.24, 0.14].forEach((px) => {
          const pole = new THREE.Mesh(stanchionGeom, chromeMaterial);
          pole.position.set(px, 1.92, z);
          cabinInteriorGroup.add(pole);
        });
        [-0.52, 0.52].forEach((rx) => {
          const strap = new THREE.Mesh(handStrapLoopGeom, blackTrimMaterial);
          strap.position.set(rx, 2.61, z - 0.35);
          cabinInteriorGroup.add(strap);
        });
      }
      // Conductor ETM ticket machine with backlit LCD on driver partition stanchion
      const etmMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.08), blackTrimMaterial);
      etmMount.position.set(-0.20, 1.58, 2.74);
      const etmScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.10, 0.075, 0.01),
        new THREE.MeshStandardMaterial({ color: 0x064e3b, emissive: 0x10b981, emissiveIntensity: 0.85 })
      );
      etmScreen.position.set(-0.20, 1.61, 2.696);
      cabinInteriorGroup.add(etmMount, etmScreen);
      seatSlots = nextSlots;
      applySeatedPaxInstances(lastSeatedPaxCount);
      return;
    }

    // Gov Express & Nilgiri Hill Bus: 2+2 High-Back Seats + Headrests + Antimacassars + Parcel Shelves
    const rearLimitZ = cat === 'hill_bus' ? -3.18 : -4.18;
    for (let z = 1.82; z >= rearLimitZ; z -= 1.0) {
      nextSlots.push({ x: -0.87, y: 1.22, z: z + 0.04 });
      nextSlots.push({ x: 0.87, y: 1.22, z: z + 0.04 });
      nextSlots.push({ x: -0.49, y: 1.22, z: z + 0.04 });
      nextSlots.push({ x: 0.49, y: 1.22, z: z + 0.04 });
      [-0.68, 0.68].forEach((sx) => {
        const cushion = new THREE.Mesh(cushionStdGeom, seatMat);
        cushion.position.set(sx, 1.15, z + 0.14);
        const back = buildContouredSeatBackGroup(
          backrestHighGeom,
          rearShellHighGeom,
          0.12,
          cat === 'gov_express'
            ? { antimacassarPositionsX: [-0.19, 0.19], headrestY: 0.34 }
            : undefined
        );
        back.position.set(sx, 1.5, z - 0.06);
        back.rotation.x = seatsReclinedState ? -0.26 : -0.06;
        seatBackrestMeshes.push(back);
        const h1 = new THREE.Mesh(headrestPillowGeom, interiorPanelMat);
        h1.position.set(sx - 0.19, 1.84, z - 0.03);
        const h2 = new THREE.Mesh(headrestPillowGeom, interiorPanelMat);
        h2.position.set(sx + 0.19, 1.84, z - 0.03);
        addGroundedSeatLegs(sx, 0.34, z + 0.14);
        cabinInteriorGroup.add(cushion, back, h1, h2);
        if (cat === 'hill_bus') {
          const grabHandle = new THREE.Mesh(seatGrabBarGeom, chromeMaterial);
          grabHandle.position.set(sx, 1.91, z - 0.06);
          cabinInteriorGroup.add(grabHandle);
        }
      });
    }
    const shelfL = new THREE.Mesh(parcelShelfGeom, chromeMaterial);
    shelfL.position.set(-0.95, 2.68, cat === 'hill_bus' ? -0.65 : -1.0);
    if (cat === 'hill_bus') shelfL.scale.z = 0.82;
    const shelfR = new THREE.Mesh(parcelShelfGeom, chromeMaterial);
    shelfR.position.set(0.95, 2.68, cat === 'hill_bus' ? -0.65 : -1.0);
    if (cat === 'hill_bus') shelfR.scale.z = 0.82;
    const shelfLipL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 6.2, 8), blackTrimMaterial);
    shelfLipL.rotation.x = Math.PI / 2;
    shelfLipL.position.set(-0.74, 2.71, cat === 'hill_bus' ? -0.65 : -1.0);
    if (cat === 'hill_bus') shelfLipL.scale.y = 0.82;
    const shelfLipR = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 6.2, 8), blackTrimMaterial);
    shelfLipR.rotation.x = Math.PI / 2;
    shelfLipR.position.set(0.74, 2.71, cat === 'hill_bus' ? -0.65 : -1.0);
    if (cat === 'hill_bus') shelfLipR.scale.y = 0.82;
    cabinInteriorGroup.add(shelfL, shelfR, shelfLipL, shelfLipR);
    seatSlots = nextSlots;
    applySeatedPaxInstances(lastSeatedPaxCount);
  };
  rebuildCabinInterior(livery.busCategory || 'gov_ordinary', Boolean(livery.isSleeper));

  // Driver bulkhead mounted fire extinguisher with pressure gauge & nozzle + frosted ceiling dome housing
  const extMountBracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.08), blackTrimMaterial);
  extMountBracket.position.set(-1.12, 1.24, 2.84);
  const extBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.34, 14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.15 })
  );
  extBody.position.set(-1.05, 1.24, 2.86);
  const extValve = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.055, 10), chromeMaterial);
  extValve.position.set(-1.05, 1.43, 2.86);
  const extHorn = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 10), blackTrimMaterial);
  extHorn.rotation.z = -0.7;
  extHorn.position.set(-1.01, 1.44, 2.86);
  const ceilingStripHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 6.9), interiorPanelMat);
  ceilingStripHousing.position.set(0, 2.905, -0.5);
  const ceilingStripMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.5,
  });
  const ceilingStrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 6.8), ceilingStripMat);
  ceilingStrip.position.set(0, 2.895, -0.5);
  busGroup.add(extMountBracket, extBody, extValve, extHorn, ceilingStripHousing, ceilingStrip);

  // Front & Rear Cabin Dome Lights (balanced warm illumination with natural decay=1.35 for bright clear interior)
  const cabinLight = new THREE.PointLight(0xffedd5, 0.9, 9.5, 1.35);
  cabinLight.position.set(0, 2.74, 2.10);
  const rearCabinLight = new THREE.PointLight(0xffedd5, 0.82, 9.5, 1.35);
  rearCabinLight.position.set(0, 2.74, -2.05);
  busGroup.add(cabinLight, rearCabinLight);

  // 11. Articulated 2-Leaf Bi-Fold Pneumatic Passenger Doors + Town Twin Rear Door
  const buildArticulatedDoorAssembly = (posZ: number, includeDentOverlay: boolean) => {
    const group = new THREE.Group();
    group.position.set(1.22, 1.45, posZ);

    const frontLeafPivot = new THREE.Group();
    frontLeafPivot.position.set(0, 0, 0.45);
    const fLower = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.9, 0.44), stripeMaterial);
    fLower.position.set(0, -0.35, -0.22);
    const fUpper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.85, 0.44), glassMaterial);
    fUpper.position.set(0, 0.52, -0.22);
    frontLeafPivot.add(fLower, fUpper);

    const rearLeafPivot = new THREE.Group();
    rearLeafPivot.position.set(0, 0, -0.45);
    const rLower = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.9, 0.44), stripeMaterial);
    rLower.position.set(0, -0.35, 0.22);
    const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.85, 0.44), glassMaterial);
    rUpper.position.set(0, 0.52, 0.22);
    rearLeafPivot.add(rLower, rUpper);

    let dentOverlay: THREE.Mesh | null = null;
    if (includeDentOverlay) {
      const doorDentMat = new THREE.MeshStandardMaterial({
        map: damageTexSet.dentScratchMap,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        roughness: 0.78,
      });
      dentOverlay = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.84), doorDentMat);
      dentOverlay.position.set(0.032, -0.35, -0.22);
      dentOverlay.rotation.y = Math.PI / 2;
      dentOverlay.visible = false;
      frontLeafPivot.add(dentOverlay);
    }

    group.add(frontLeafPivot, rearLeafPivot);
    busGroup.add(group);
    return { group, frontLeafPivot, rearLeafPivot, dentOverlay };
  };

  const frontDoorAsm = buildArticulatedDoorAssembly(2.7, true);
  const doorsGroup = frontDoorAsm.group;
  const doorDentOverlay = frontDoorAsm.dentOverlay!;
  const centerExitDoorAsm = buildArticulatedDoorAssembly(-0.60, false);
  const centerExitDoorsGroup = centerExitDoorAsm.group;
  centerExitDoorsGroup.scale.set(1, 1, 1.26);
  const rearDoorAsm = buildArticulatedDoorAssembly(-2.55, false);
  const rearDoorsGroup = rearDoorAsm.group;

  // 12. 6 Heavy Duty Wheels with Tread, Slotted Steel Hubs & Mudflaps
  const tireTreadTexture = createTireTreadTexture(anisotropy);
  const tireMaterial = new THREE.MeshStandardMaterial({
    map: tireTreadTexture,
    bumpMap: tireTreadTexture,
    bumpScale: 0.025,
    roughness: 0.88,
    metalness: 0.08,
  });

  const rimMaterial = new THREE.MeshStandardMaterial({
    color: livery.stripeColorHex,
    roughness: 0.22,
    metalness: 0.85,
  });

  const tyreSidewallMat = new THREE.MeshStandardMaterial({
    color: TYRE_STYLES[0].sidewallHex,
    roughness: 0.72,
    metalness: 0.12,
  });

  const createWheel = (isDualRear: boolean = false) => {
    const wheelG = new THREE.Group();
    const width = isDualRear ? 0.52 : 0.36;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, width, 24), tireMaterial);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelG.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, width + 0.02, 16), rimMaterial);
    rim.rotation.z = Math.PI / 2;
    wheelG.add(rim);

    const sidewallRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, width + 0.012, 20),
      tyreSidewallMat
    );
    sidewallRing.rotation.z = Math.PI / 2;
    wheelG.add(sidewallRing);

    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, width + 0.05, 12), chromeMaterial);
    hubCap.rotation.z = Math.PI / 2;
    wheelG.add(hubCap);

    return wheelG;
  };

  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Group[] = [];

  const flWheel = createWheel(false);
  flWheel.position.set(-1.22, 0.55, 3.0);
  const frWheel = createWheel(false);
  frWheel.position.set(1.22, 0.55, 3.0);
  busGroup.add(flWheel, frWheel);
  frontWheels.push(flWheel, frWheel);

  const rlWheel = createWheel(true);
  rlWheel.position.set(-1.18, 0.55, -2.5);
  const rrWheel = createWheel(true);
  rrWheel.position.set(1.18, 0.55, -2.5);
  busGroup.add(rlWheel, rrWheel);
  rearWheels.push(rlWheel, rrWheel);

  // Multi-Axle Tag Wheels (for B11R Luxury Volvo class)
  const tandemAxleGroup = new THREE.Group();
  const tlWheel = createWheel(false);
  tlWheel.position.set(-1.2, 0.55, -3.65);
  const trWheel = createWheel(false);
  trWheel.position.set(1.2, 0.55, -3.65);
  const tagArchL = new THREE.Mesh(archGeom, blackTrimMaterial);
  tagArchL.position.set(-1.24, 0.56, -3.65);
  tagArchL.rotation.y = Math.PI / 2;
  const tagArchR = new THREE.Mesh(archGeom, blackTrimMaterial);
  tagArchR.position.set(1.24, 0.56, -3.65);
  tagArchR.rotation.y = Math.PI / 2;
  tandemAxleGroup.add(tlWheel, trWheel, tagArchL, tagArchR);
  busGroup.add(tandemAxleGroup);
  rearWheels.push(tlWheel, trWheel);

  // Rubber Mudflaps behind rear wheels (before applyBusClassFeatures so short-WB shifts them too)
  const flapGeom = new THREE.BoxGeometry(0.5, 0.42, 0.04);
  const leftFlap = new THREE.Mesh(flapGeom, blackTrimMaterial);
  leftFlap.position.set(-1.18, 0.35, -3.15);
  const rightFlap = new THREE.Mesh(flapGeom, blackTrimMaterial);
  rightFlap.position.set(1.18, 0.35, -3.15);
  busGroup.add(leftFlap, rightFlap);

  // Ground Contact Shadow Plane
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 10.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.025, 0);
  busGroup.add(shadowPlane);

  // Class-specific exterior hardware, body proportions & interior layout sync across all 8 TN Bus Categories
  let lastLedSignature = `${livery.ledTamil}|${livery.ledEnglish}`;
  let useClassicRoundHeadlamps = true;
  let currentRearOverhangOffsetZ = 0;

  const setLongitudinalSpan = (
    mesh: THREE.Object3D,
    origLen: number,
    zMax: number,
    zMin: number,
    zAxisScaleIsScaleZ: boolean = true
  ) => {
    const newLen = Math.max(0.2, zMax - zMin);
    const center = (zMax + zMin) * 0.5;
    if (zAxisScaleIsScaleZ) {
      mesh.scale.z = newLen / origLen;
    } else {
      mesh.scale.x = newLen / origLen;
    }
    mesh.position.z = center;
  };

  const applyBusClassFeatures = (targetLivery: BusLivery) => {
    const cat = targetLivery.busCategory || 'gov_ordinary';
    const design = getBusDesignSpec(targetLivery);
    const isHill = cat === 'hill_bus' || targetLivery.id === 'tnstc_nilgiri_hill';
    const isTown = cat === 'city_town' || targetLivery.id === 'tnstc_town_metro';
    const isLowFloor = cat === 'low_floor_city' || targetLivery.id === 'mtc_low_floor';
    const isMini = cat === 'mini_bus' || targetLivery.id === 'tnstc_mini_bus';
    const isOrdinary = cat === 'gov_ordinary';
    const isExpress = cat === 'gov_express';
    const isSetc = cat === 'setc_long';
    const isPrivate = cat === 'private_operator';
    const isSleeperBus = Boolean(targetLivery.isSleeper);
    currentRearOverhangOffsetZ = design.rearOverhangOffsetZ;

    // 1. Exterior roof hardware, underfloor bays, curtains, bullbars
    rackGroup.visible = isOrdinary || isHill;
    rearLadderGroup.visible = isOrdinary || isHill;
    hillBullbarGroup.visible = isHill;
    townCrownGroup.visible = isTown || isLowFloor;
    expressFairingGroup.visible = isExpress;
    const hasAcSystem = isSetc || isPrivate || isLowFloor || targetLivery.id === 'tnstc_deluxe';
    acPodsGroup.visible = hasAcSystem;
    acDiffuserGroup.visible = hasAcSystem;
    cabFanAsm.group.visible = !hasAcSystem;
    underfloorBaysGroup.visible = isSetc || isPrivate || targetLivery.id === 'tnstc_deluxe';
    privateDrlGroup.visible = isPrivate;
    sleeperFramingGroup.visible = isSleeperBus;
    highDeckSleeperShellGroup.visible = isSleeperBus;
    coachCurtainsGroup.visible = !isSleeperBus && (isExpress || isSetc || isPrivate);
    tandemAxleGroup.visible = targetLivery.id === 'private_luxury_volvo';

    // 2. Doors & side wall cutouts (Twin Town Rear Door vs Wide Low-Floor Center Exit Door)
    rearDoorsGroup.visible = isTown;
    rearDoorLowerInfill.visible = !isTown && !isMini;
    centerExitDoorsGroup.visible = isLowFloor;
    centerDoorLowerInfill.visible = !isLowFloor;
    centerDoorWallInfill.visible = !isLowFloor;
    sillRCenterInfill.visible = !isLowFloor;
    centerDoorDecalInfill.visible = !isLowFloor;
    centerBayWindowGroup.visible = !isLowFloor;
    centerDoorTransomGroup.visible = isLowFloor;

    // 3. Low-floor deep drop glass, kneeling skirts & sun-visor
    lowFloorSkirtGroup.visible = isLowFloor;
    lowFloorDeepGlassGroup.visible = isLowFloor;
    lowFloorWindshieldDropMesh.visible = isLowFloor;
    aeroSunVisor.visible =
      design.windshieldStyle === 'raked_seamless' || design.fasciaStyle === 'express_quad';
    centerMullion.visible = design.windshieldStyle === 'split_classic';
    const rakeAngle = design.windshieldStyle === 'raked_seamless' ? -0.22 : -0.14;
    windshieldMesh.rotation.x = rakeAngle;
    windshieldFritGroup.rotation.x = rakeAngle;
    windshieldCrackOverlay.rotation.x = rakeAngle;

    // 4. Distinct Front Fascia & Headlight Assemblies
    fasciaMiniGroup.visible = design.fasciaStyle === 'mini_shuttle';
    fasciaUrbanLedGroup.visible =
      design.fasciaStyle === 'urban_metro' || design.fasciaStyle === 'low_floor_flat';
    fasciaExpressQuadGroup.visible = design.fasciaStyle === 'express_quad';
    fasciaSetcSweptGroup.visible = design.fasciaStyle === 'setc_swept';
    fasciaLuxuryAeroGroup.visible = design.fasciaStyle === 'luxury_aero';

    useClassicRoundHeadlamps =
      design.fasciaStyle === 'classic_round' || design.fasciaStyle === 'hill_armored';
    leftLamp.visible = useClassicRoundHeadlamps;
    rightLamp.visible = useClassicRoundHeadlamps;
    leftBezel.visible = useClassicRoundHeadlamps;
    rightBezel.visible = useClassicRoundHeadlamps;
    frontGrilleGroup.visible = useClassicRoundHeadlamps || design.fasciaStyle === 'express_quad';
    bumperMesh.visible =
      design.fasciaStyle !== 'mini_shuttle' &&
      design.fasciaStyle !== 'low_floor_flat' &&
      design.fasciaStyle !== 'luxury_aero';

    // 5. Rear Fascia & Tail Light Modules
    rearTailGroup.position.z = design.rearOverhangOffsetZ;
    rearDamageOverlay.position.z = -4.775 + design.rearOverhangOffsetZ;
    rearLedPillarGroup.visible = design.rearStyle === 'modern_led_pillar' || design.rearStyle === 'luxury_diffuser';
    rearLuxuryDiffuserGroup.visible = design.rearStyle === 'luxury_diffuser';
    rearLouverPlate.visible = design.rearStyle !== 'luxury_diffuser';
    rearBumperMesh.visible = design.rearStyle !== 'luxury_diffuser';

    // 6. Extended Rear Overhang Sleeve vs Short-WB Mini/Hill Proportions
    if (design.rearOverhangOffsetZ < -0.15) {
      rearExtendHullGroup.visible = true;
      rearExtendHullGroup.position.z = -4.68 + design.rearOverhangOffsetZ * 0.5;
      rearExtendHullGroup.scale.z = Math.abs(design.rearOverhangOffsetZ) + 0.08;
    } else {
      rearExtendHullGroup.visible = false;
    }

    const trimRear = Math.max(0, design.rearOverhangOffsetZ);
    const rearWallZ = -4.68 + trimRear;
    setLongitudinalSpan(chassisMesh, 9.65, 4.825, -4.825 + trimRear);
    setLongitudinalSpan(lowerBodySideLeft, 9.5, 4.75, -4.75 + trimRear);
    setLongitudinalSpan(roofMesh, 9.45, 4.725, -4.725 + trimRear);
    setLongitudinalSpan(roofCrown, 9.3, 4.65, -4.65 + trimRear);
    setLongitudinalSpan(interiorCeilingLiner, 9.1, 4.57, -4.53 + trimRear);
    setLongitudinalSpan(cantRailL, 9.0, 4.52, -4.48 + trimRear);
    setLongitudinalSpan(cantRailR, 9.0, 4.52, -4.48 + trimRear);
    setLongitudinalSpan(mainCabinFloor, 6.96, 2.24, -4.72 + trimRear);
    setLongitudinalSpan(innerWallLeft, 8.9, 4.30, -4.60 + trimRear);
    setLongitudinalSpan(sillL, 8.9, 4.30, -4.60 + trimRear);
    setLongitudinalSpan(leftDecal, 8.95, 4.475, -4.475 + trimRear, false);
    setLongitudinalSpan(rightDecalMidRear, 3.52, -1.20, -4.72 + trimRear, false);
    setLongitudinalSpan(aisleStripL, 6.8, 2.24, -4.56 + trimRear);
    setLongitudinalSpan(aisleStripR, 6.8, 2.24, -4.56 + trimRear);
    setLongitudinalSpan(ceilingStrip, 6.8, 2.9, -3.9 + trimRear);
    setLongitudinalSpan(leftRail, 6.2, 2.1, -4.1 + trimRear);
    setLongitudinalSpan(rightRail, 6.2, 2.1, -4.1 + trimRear);
    const shadowTargetLen = Math.max(8.6, 10.8 - design.rearOverhangOffsetZ);
    shadowPlane.scale.y = shadowTargetLen / 10.8;
    shadowPlane.position.z = design.rearOverhangOffsetZ * 0.5;

    if (trimRear > 0.1) {
      const rearSkirtEndZ = Math.min(-3.03, rearWallZ);
      kerbSkirtRear.visible = !isMini;
      innerWallRightRear.visible = !isMini;
      if (!isMini) {
        setLongitudinalSpan(kerbSkirtRear, 1.74, -3.01, rearSkirtEndZ);
        setLongitudinalSpan(innerWallRightRear, 1.66, -3.03, rearSkirtEndZ);
      }
      rearEndPillarGroup.visible = !isMini;
      rearBayWindowGroup.visible = !isMini;
      if (!isMini) {
        rearEndPillarGroup.position.z = trimRear;
        setLongitudinalSpan(rearBayWindowGroup, 1.25, -3.4, rearWallZ);
      }
      // Shift rear axle & wheel arches forward cleanly for shorter 7.6m Mini / 9.2m Hill wheelbase
      const axleShiftZ = isMini ? 0.82 : 0.42;
      rlWheel.position.z = -2.5 + axleShiftZ;
      rrWheel.position.z = -2.5 + axleShiftZ;
      rearAxleDecorGroup.position.z = axleShiftZ;
      wheelHumpL.position.z = -2.5 + axleShiftZ;
      wheelHumpR.position.z = -2.5 + axleShiftZ;
      leftFlap.position.z = -3.15 + axleShiftZ;
      rightFlap.position.z = -3.15 + axleShiftZ;
    } else {
      kerbSkirtRear.visible = true;
      setLongitudinalSpan(kerbSkirtRear, 1.74, -3.01, -4.75);
      innerWallRightRear.visible = true;
      setLongitudinalSpan(innerWallRightRear, 1.66, -3.03, -4.69);
      rearEndPillarGroup.visible = true;
      rearEndPillarGroup.position.z = 0;
      rearBayWindowGroup.visible = true;
      rearBayWindowGroup.scale.z = 1;
      rearBayWindowGroup.position.z = 0;
      rlWheel.position.z = -2.5;
      rrWheel.position.z = -2.5;
      rearAxleDecorGroup.position.z = 0;
      wheelHumpL.position.z = -2.5;
      wheelHumpR.position.z = -2.5;
      leftFlap.position.z = -3.15;
      rightFlap.position.z = -3.15;
    }

    // 7. Physical 3D Dashboard Variant Architecture
    dashWideWingGroup.visible =
      isSleeperBus ||
      design.dashStyle === 'low_floor_tft' ||
      design.dashStyle === 'express_wraparound' ||
      design.dashStyle === 'setc_executive' ||
      design.dashStyle === 'luxury_glass';
    dashTeakOverlayGroup.visible =
      design.dashStyle === 'setc_executive' || design.dashStyle === 'luxury_glass';
    dashMiniUtilityBar.visible =
      isHill ||
      design.dashStyle === 'mini_pod' ||
      design.dashStyle === 'classic_leyland';

    rebuildCabinInterior(cat, isSleeperBus);
  };
  applyBusClassFeatures(livery);

  let lastVisualSignature = '';
  let currentRimColorHex = livery.stripeColorHex;
  let wheelDamageState = 0;
  let doorJammedState = false;
  let leftHeadlightBroken = false;
  let rightHeadlightBroken = false;
  let leftTaillightBroken = false;
  let rightTaillightBroken = false;
  let leftIndicatorBroken = false;
  let rightIndicatorBroken = false;
  let mirrorWideState = false;
  let mirrorYawOffsetState = 0;
  let mirrorPitchOffsetState = 0;
  let leftMirrorDamagedState = false;
  let rightMirrorDamagedState = false;
  let smoothGearX = 0;
  let smoothGearZ = 0;
  let smoothSpeedoZ = 0.75 * Math.PI;
  let smoothRpmZ = 0.75 * Math.PI;
  let smoothTempZ = 0.75 * Math.PI;
  let smoothFuelZ = 0.75 * Math.PI;
  let smoothBattZ = 0.75 * Math.PI;
  let smoothAirPZ = 0.75 * Math.PI;
  let smoothAirSZ = 0.75 * Math.PI;

  const computeNeedleTargets = (m: {
    speedKmh: number;
    rpm: number;
    engineRunning?: boolean;
    airPressurePrimaryPsi?: number;
    airPressureSecondaryPsi?: number;
    airPressurePsi?: number;
    fuelPct: number;
    engineTempC: number;
    batteryVolts?: number;
  }) => {
    const spdNorm = Math.max(0, Math.min(1, m.speedKmh / 120));
    const rpmVal = m.engineRunning === false ? 0 : m.rpm;
    const rpmNorm = Math.max(0, Math.min(1, rpmVal / 3000));
    const tempNorm = Math.max(0, Math.min(1, (m.engineTempC - 55) / 60));
    const fuelNorm = Math.max(0, Math.min(1, m.fuelPct / 100));
    const battNorm = Math.max(0, Math.min(1, ((m.batteryVolts ?? 24.4) - 20) / 12));
    const airP = m.airPressurePrimaryPsi ?? m.airPressurePsi ?? 114;
    const airS = m.airPressureSecondaryPsi ?? m.airPressurePsi ?? airP;
    const airPNorm = Math.max(0, Math.min(1, (airP - 30) / 100));
    const airSNorm = Math.max(0, Math.min(1, (airS - 30) / 100));
    return {
      speedo: (0.75 - spdNorm * 1.5) * Math.PI,
      rpm: (0.75 - rpmNorm * 1.5) * Math.PI,
      temp: (0.75 - tempNorm * 1.5) * Math.PI,
      fuel: (0.75 - fuelNorm * 1.5) * Math.PI,
      batt: (0.75 - battNorm * 1.5) * Math.PI,
      airP: (0.75 - airPNorm * 1.5) * Math.PI,
      airS: (0.75 - airSNorm * 1.5) * Math.PI,
    };
  };

  return {
    busGroup,
    frontWheels,
    rearWheels,
    steeringWheel: steeringGroup,
    leftHeadlight,
    rightHeadlight,
    cabinLight,
    rearCabinLight,
    doorsMesh: doorsGroup,
    cockpitClickables,
    mirrors: {
      busLeftGlass,
      busRightGlass,
      interiorGlass,
      busLeftHead: leftMirrorHead,
      busRightHead: rightMirrorHead,
      interiorHead: intMirrorHead,
      setMirrorAngle: (wide: boolean, yawOffset: number = 0, pitchOffset: number = 0) => {
        mirrorWideState = wide;
        mirrorYawOffsetState = yawOffset;
        mirrorPitchOffsetState = pitchOffset;
        const wideYaw = wide ? 0.1 : 0;
        if (!leftMirrorDamagedState) {
          leftMirrorHead.rotation.set(pitchOffset, 0.52 + wideYaw - yawOffset, 0);
        }
        if (!rightMirrorDamagedState) {
          rightMirrorHead.rotation.set(pitchOffset, -0.34 - wideYaw + yawOffset, 0);
        }
        intMirrorHead.rotation.set(-0.16 + pitchOffset * 0.5, 0.22 + yawOffset * 0.4, 0);
      },
      setLiveMirrorTextures: (enabled, busLeftTex, busRightTex, interiorTex) => {
        if (enabled && busLeftTex && busRightTex && interiorTex) {
          busLeftMirrorGlassMat.map = busLeftTex;
          busLeftMirrorGlassMat.needsUpdate = true;
          busRightMirrorGlassMat.map = busRightTex;
          busRightMirrorGlassMat.needsUpdate = true;
          interiorMirrorGlassMat.map = interiorTex;
          interiorMirrorGlassMat.needsUpdate = true;
          busLeftGlass.material = busLeftMirrorGlassMat;
          busRightGlass.material = busRightMirrorGlassMat;
          interiorGlass.material = interiorMirrorGlassMat;
        } else {
          busLeftGlass.material = fallbackMirrorMatBase;
          busRightGlass.material = fallbackMirrorMatBase;
          interiorGlass.material = fallbackMirrorMatBase;
        }
      },
    },
    getCockpitVariantId: () => currentCockpitProfile.id,
    updateLivery: (newL, custom) => {
      const bodyHex = custom?.bodyColorHex ?? newL.bodyColorHex;
      const stripeHex = custom?.stripeColorHex ?? newL.stripeColorHex;
      const rimObj = WHEEL_STYLES.find((w) => w.id === custom?.wheelStyleId);
      const uphObj = UPHOLSTERY_STYLES.find((u) => u.id === custom?.upholsteryId);
      const mirrorObj = MIRROR_STYLES.find((m) => m.id === custom?.mirrorStyleId) || MIRROR_STYLES[0];
      const tyreObj = TYRE_STYLES.find((t) => t.id === custom?.tyreStyleId) || TYRE_STYLES[0];
      const dashAccId = custom?.dashAccessoryId || 'none';
      const reg = custom?.registrationNumber || newL.defaultReg;
      const rimHex = rimObj ? rimObj.hex : stripeHex;
      const seatHex = uphObj ? uphObj.hex : 0x991b1b;
      const hlStyle = custom?.headlightStyleId || 'halogen';
      const hlLampHex =
        hlStyle === 'xenon' ? 0xe0f2fe : hlStyle === 'amber_drl' ? 0xfbbf24 : 0xfffbeb;
      const hlBeamHex =
        hlStyle === 'xenon' ? 0xbae6fd : hlStyle === 'amber_drl' ? 0xf59e0b : 0xfef08a;

      const sig = `${newL.id}|${bodyHex}|${stripeHex}|${reg}|${rimHex}|${seatHex}|${hlStyle}|${mirrorObj.id}|${tyreObj.id}|${dashAccId}`;
      if (sig === lastVisualSignature) return;
      lastVisualSignature = sig;

      bodyMaterial.color.setHex(bodyHex);
      stripeMaterial.color.setHex(stripeHex);
      roofMaterial.color.setHex(newL.roofColorHex);
      currentRimColorHex = rimHex;
      rimMaterial.color.setHex(wheelDamageState > 0.35 ? 0x64748b : rimHex);
      tyreSidewallMat.color.setHex(tyreObj.sidewallHex);
      mirrorStalkMat.color.setHex(mirrorObj.stalkHex);
      mirrorShellMat.color.setHex(mirrorObj.shellHex);
      brassIdolGroup.visible = dashAccId === 'brass_idol';
      jasmineGarlandGroup.visible = dashAccId === 'jasmine_garland';
      digitalClockGroup.visible = dashAccId === 'digital_clock';
      seatMat.color.setHex(seatHex);
      leftHeadlampMat.emissive.setHex(hlLampHex);
      rightHeadlampMat.emissive.setHex(hlLampHex);
      leftBeamMat.color.setHex(hlBeamHex);
      rightBeamMat.color.setHex(hlBeamHex);
      leftHeadlight.color.setHex(hlLampHex);
      rightHeadlight.color.setHex(hlLampHex);
      applyBusClassFeatures(newL);
      drawPlate(reg);

      currentCockpitProfile = getCockpitVariantProfile(newL);
      dashCowlMat.color.setHex(currentCockpitProfile.cowlColorHex);
      dashAccentMat.color.setHex(currentCockpitProfile.trimAccentHex);
      dashBezelMat.color.setHex(currentCockpitProfile.bezelColorHex);
      shifterKnobMat.color.setHex(currentCockpitProfile.shifterKnobColorHex);
      applySteeringStyle(currentCockpitProfile.steeringStyle, currentCockpitProfile.id);

      const hexToCss = (h: number) => `#${h.toString(16).padStart(6, '0')}`;
      const newTexSet = createBusSideLiveryTexture(newL, anisotropy, {
        bodyHexStr: hexToCss(bodyHex),
        stripeHexStr: hexToCss(stripeHex),
        registration: reg,
      });
      const oldMap = liveryPlaneMat.map;
      const oldBump = liveryPlaneMat.bumpMap;
      liveryPlaneMat.map = newTexSet.map;
      liveryPlaneMat.bumpMap = newTexSet.bumpMap;
      liveryPlaneMat.needsUpdate = true;
      if (oldMap && oldMap !== newTexSet.map) oldMap.dispose();
      if (oldBump && oldBump !== newTexSet.bumpMap && oldBump !== oldMap) oldBump.dispose();

      const oldLed = ledMat.map;
      const oldLedEmissive = ledMat.emissiveMap;
      const newLedTex = createLedBoardTexture(newL.ledTamil, newL.ledEnglish);
      ledMat.map = newLedTex;
      ledMat.emissiveMap = newLedTex;
      ledMat.needsUpdate = true;
      lastLedSignature = `${newL.ledTamil}|${newL.ledEnglish}`;
      if (oldLed && oldLed !== newLedTex) oldLed.dispose();
      if (oldLedEmissive && oldLedEmissive !== oldLed && oldLedEmissive !== newLedTex) {
        oldLedEmissive.dispose();
      }
    },
    updateLedDestination: (tamilText: string, englishText: string) => {
      const sig = `${tamilText}|${englishText}`;
      if (sig === lastLedSignature) return;
      lastLedSignature = sig;
      const oldLed = ledMat.map;
      const oldLedEmissive = ledMat.emissiveMap;
      const newLedTex = createLedBoardTexture(tamilText, englishText);
      ledMat.map = newLedTex;
      ledMat.emissiveMap = newLedTex;
      ledMat.needsUpdate = true;
      if (oldLed && oldLed !== newLedTex) oldLed.dispose();
      if (oldLedEmissive && oldLedEmissive !== oldLed && oldLedEmissive !== newLedTex) {
        oldLedEmissive.dispose();
      }
    },
    setSeatedPassengerCount: (count: number) => {
      applySeatedPaxInstances(count);
    },
    getSeatCapacity: () => seatSlots.length,
    allowsStanding: () =>
      !currentInteriorSleeper &&
      (currentInteriorCat === 'mini_bus' ||
        currentInteriorCat === 'low_floor_city' ||
        currentInteriorCat === 'city_town' ||
        currentInteriorCat === 'gov_ordinary' ||
        currentInteriorCat === 'gov_express' ||
        currentInteriorCat === 'hill_bus'),
    hasLuggageBays: () => underfloorBaysGroup.visible,
    setLuggageOpen: (isOpen: boolean) => {
      const openAngle = isOpen ? 1.18 : 0;
      for (let i = 0; i < kerbsideBayPivots.length; i++) {
        kerbsideBayPivots[i].rotation.z = openAngle;
      }
    },
    setCabinComfortState: ({ windowsOpen, curtainsClosed, acOn, readingLightsOn, seatsReclined }) => {
      const targetSashY = windowsOpen ? 2.12 : 2.36;
      for (let i = 0; i < leftSlidingSashes.length; i++) {
        leftSlidingSashes[i].position.y = targetSashY;
      }
      for (let i = 0; i < rightSlidingSashes.length; i++) {
        rightSlidingSashes[i].position.y = targetSashY;
      }
      for (let i = 0; i < coachCurtainMeshes.length; i++) {
        coachCurtainMeshes[i].scale.z = curtainsClosed ? 2.65 : 1.0;
      }
      for (let i = 0; i < sleeperCurtainMeshes.length; i++) {
        sleeperCurtainMeshes[i].scale.z = curtainsClosed ? 2.15 : 1.0;
      }
      acDiffuserGroup.children.forEach((ch, idx) => {
        if (idx >= 2) {
          ch.scale.y = acOn ? 1.35 : 1.0;
        }
      });
      if (typeof readingLightsOn === 'boolean') {
        readingLampMat.emissiveIntensity = readingLightsOn ? 2.4 : 0.05;
        coveLedMat.emissiveIntensity = readingLightsOn ? 0.95 : 0.35;
      }
      if (typeof seatsReclined === 'boolean') {
        seatsReclinedState = seatsReclined;
        const targetAngle =
          currentInteriorCat === 'setc_long' || currentInteriorCat === 'private_operator'
            ? seatsReclined
              ? -0.34
              : -0.14
            : seatsReclined
              ? -0.26
              : -0.06;
        for (let i = 0; i < seatBackrestMeshes.length; i++) {
          seatBackrestMeshes[i].rotation.x = targetAngle;
        }
      }
    },
    updateWheelTurn: (turnAngle: number, rollAngle: number, roughnessVib: number = 0, time: number = 0) => {
      frontWheels.forEach((w, idx) => {
        w.rotation.y = turnAngle;
        w.rotation.z =
          wheelDamageState > 0.25 ? Math.sin(time * 22 + idx * 1.9) * wheelDamageState * 0.048 : 0;
        w.children[0].rotation.x += rollAngle;
        w.children[1].rotation.x += rollAngle;
      });
      rearWheels.forEach((w, idx) => {
        w.rotation.z =
          wheelDamageState > 0.35 ? Math.sin(time * 19 + idx * 2.1) * wheelDamageState * 0.032 : 0;
        w.children[0].rotation.x += rollAngle;
        w.children[1].rotation.x += rollAngle;
      });
      const vibJitter = roughnessVib > 0.02 ? Math.sin(time * 44) * roughnessVib * 0.024 : 0;
      steeringGroup.rotation.z = -turnAngle * 3.6 + vibJitter;
    },
    setDoorOpen: (isOpen: boolean) => {
      if (doorJammedState) {
        frontDoorAsm.frontLeafPivot.rotation.y = isOpen ? 0.42 : 0.08;
        frontDoorAsm.rearLeafPivot.rotation.y = isOpen ? -0.36 : -0.05;
        doorsGroup.position.x = isOpen ? 1.25 : 1.22;
        doorsGroup.rotation.z = isOpen ? 0.06 : 0.02;
      } else {
        frontDoorAsm.frontLeafPivot.rotation.y = isOpen ? 1.38 : 0;
        frontDoorAsm.rearLeafPivot.rotation.y = isOpen ? -1.38 : 0;
        doorsGroup.position.x = 1.22;
        doorsGroup.rotation.z = 0;
      }
      if (centerExitDoorsGroup.visible) {
        centerExitDoorAsm.frontLeafPivot.rotation.y = isOpen ? 1.38 : 0;
        centerExitDoorAsm.rearLeafPivot.rotation.y = isOpen ? -1.38 : 0;
      }
      if (rearDoorsGroup.visible) {
        rearDoorAsm.frontLeafPivot.rotation.y = isOpen ? 1.38 : 0;
        rearDoorAsm.rearLeafPivot.rotation.y = isOpen ? -1.38 : 0;
      }
    },
    updateWipers: (isRaining: boolean, timeOrPhase: number, intensityOrUseDirect: number | boolean = 1.0) => {
      if (intensityOrUseDirect === true) {
        const angle = -0.38 + Math.max(0, Math.min(1, timeOrPhase)) * 1.15;
        leftWiperGroup.rotation.z = angle;
        rightWiperGroup.rotation.z = angle;
        return;
      }
      const intensity = typeof intensityOrUseDirect === 'number' ? intensityOrUseDirect : 1.0;
      if (isRaining) {
        const speed = intensity > 0.5 ? 9.5 : 5.8;
        const sweep = (Math.sin(timeOrPhase * speed) + 1) * 0.5;
        const angle = -0.38 + sweep * 1.15;
        leftWiperGroup.rotation.z = angle;
        rightWiperGroup.rotation.z = angle;
      } else {
        leftWiperGroup.rotation.z += (-0.38 - leftWiperGroup.rotation.z) * 0.2;
        rightWiperGroup.rotation.z += (-0.38 - rightWiperGroup.rotation.z) * 0.2;
      }
    },
    updateWetLook: (wetness: number | boolean) => {
      const w = typeof wetness === 'boolean' ? (wetness ? 1 : 0) : Math.max(0, Math.min(1, wetness));
      bodyMaterial.roughness = 0.28 - w * 0.2;
      bodyMaterial.clearcoatRoughness = 0.14 - w * 0.11;
      stripeMaterial.roughness = 0.25 - w * 0.17;
      liveryPlaneMat.roughness = 0.25 - w * 0.17;
      glassMaterial.roughness = 0.05 - w * 0.03;
      frontWindshieldMat.roughness = 0.03 - w * 0.02;
    },
    setDirtLevel: (dirtPct: number) => {
      const norm = Math.max(0, Math.min(1, dirtPct / 100));
      bodyMaterial.clearcoat = 0.9 - norm * 0.65;
      liveryPlaneMat.roughness = 0.25 + norm * 0.55;
    },
    setReflectionIntensity: (mult: number) => {
      const m = Math.max(0.1, Math.min(1.8, mult));
      bodyMaterial.envMapIntensity = m;
      stripeMaterial.envMapIntensity = m;
      chromeMaterial.envMapIntensity = m * 1.15;
      glassMaterial.envMapIntensity = m;
      frontWindshieldMat.envMapIntensity = m * 0.85;
    },
    applyDamageVisuals: (condition: VehicleConditionState) => {
      const z = condition.zones;
      const frontDent = Math.max(0, Math.min(1, z.bumperFrontDent));
      const grilleDent = Math.max(0, Math.min(1, z.grilleDamaged));
      const rearDent = Math.max(0, Math.min(1, z.bumperRearDent));
      const leftDent = Math.max(0, Math.min(1, z.leftBodyDent));
      const rightDent = Math.max(0, Math.min(1, z.rightBodyDent));

      bumperMesh.position.set(0, 0.6 - frontDent * 0.12, 4.86 - frontDent * 0.16);
      bumperMesh.rotation.z = frontDent * 0.06;
      bumperMesh.rotation.x = frontDent * 0.08;

      frontGrilleGroup.position.set(0, 1.18 - grilleDent * 0.05, 4.88 - grilleDent * 0.1);
      frontGrilleGroup.rotation.z = -grilleDent * 0.055;

      rearBumperMesh.position.set(0, 0.58 - rearDent * 0.1, -4.82 + rearDent * 0.13);
      rearBumperMesh.rotation.z = -rearDent * 0.05;
      rearDamageOverlay.position.z = -4.775 + currentRearOverhangOffsetZ;

      physLeftPanelDamageOverlay.visible = leftDent > 0.04;
      physLeftPanelDamageMat.opacity = Math.min(0.88, leftDent * 0.92);

      physRightPanelDamageOverlay.visible = rightDent > 0.04;
      physRightPanelDamageMat.opacity = Math.min(0.88, rightDent * 0.92);

      frontDamageOverlay.visible = frontDent > 0.05;
      frontDamageMat.opacity = Math.min(0.85, frontDent * 0.9);

      rearDamageOverlay.visible = rearDent > 0.05;
      rearDamageMat.opacity = Math.min(0.85, rearDent * 0.9);

      windshieldCrackOverlay.visible = z.windshieldCracks > 0;
      windshieldCrackMat.opacity =
        z.windshieldCracks >= 3 ? 0.92 : z.windshieldCracks === 2 ? 0.7 : z.windshieldCracks === 1 ? 0.45 : 0;
      physLeftWindowCrackOverlay.visible = Boolean(z.leftWindowCracked);
      physRightWindowCrackOverlay.visible = Boolean(z.rightWindowCracked);

      wheelDamageState = Math.max(
        0,
        Math.min(1, Math.max(z.wheelDamage ?? 0, condition.tyres < 50 ? (50 - condition.tyres) / 50 : 0))
      );
      rimMaterial.roughness = 0.22 + wheelDamageState * 0.58;
      rimMaterial.color.setHex(wheelDamageState > 0.35 ? 0x64748b : currentRimColorHex);

      leftMirrorDamagedState = z.leftMirrorDamaged;
      rightMirrorDamagedState = z.rightMirrorDamaged;
      const wideYaw = mirrorWideState ? 0.1 : 0;

      if (z.leftMirrorDamaged) {
        leftStalk.rotation.z = -Math.PI / 1.8;
        leftMirrorHead.position.set(1.46, 2.08, 4.35);
        leftMirrorHead.rotation.set(0.35, -0.25, -0.65);
      } else {
        leftStalk.rotation.z = -Math.PI / 3;
        leftMirrorHead.position.set(1.58, 2.46, 4.48);
        leftMirrorHead.rotation.set(mirrorPitchOffsetState, 0.52 + wideYaw - mirrorYawOffsetState, 0);
      }
      if (z.rightMirrorDamaged) {
        rightStalk.rotation.z = Math.PI / 1.8;
        rightMirrorHead.position.set(-1.46, 2.08, 4.35);
        rightMirrorHead.rotation.set(0.35, 0.25, 0.65);
      } else {
        rightStalk.rotation.z = Math.PI / 3;
        rightMirrorHead.position.set(-1.58, 2.46, 4.48);
        rightMirrorHead.rotation.set(mirrorPitchOffsetState, -0.34 - wideYaw + mirrorYawOffsetState, 0);
      }

      leftHeadlightBroken = z.leftHeadlightBroken;
      rightHeadlightBroken = z.rightHeadlightBroken;
      leftTaillightBroken = z.leftTaillightBroken;
      rightTaillightBroken = z.rightTaillightBroken;
      leftIndicatorBroken = Boolean(z.leftIndicatorBroken);
      rightIndicatorBroken = Boolean(z.rightIndicatorBroken);
      doorJammedState = z.doorJammed;
      doorDentOverlay.visible = z.doorJammed || leftDent > 0.28;

      // Darken & crack broken headlamp/taillamp/indicator housings while preserving active fascia style
      leftLamp.visible = useClassicRoundHeadlamps;
      rightLamp.visible = useClassicRoundHeadlamps;
      brokenLeftLampCap.visible = useClassicRoundHeadlamps && leftHeadlightBroken;
      brokenRightLampCap.visible = useClassicRoundHeadlamps && rightHeadlightBroken;
      leftHeadlampMat.color.setHex(leftHeadlightBroken ? 0x1e293b : 0xffffff);
      leftHeadlampMat.roughness = leftHeadlightBroken ? 0.78 : 0.1;
      rightHeadlampMat.color.setHex(rightHeadlightBroken ? 0x1e293b : 0xffffff);
      rightHeadlampMat.roughness = rightHeadlightBroken ? 0.78 : 0.1;

      leftTailLightMat.color.setHex(leftTaillightBroken ? 0x2a0a0a : 0x991b1b);
      leftTailLightMat.roughness = leftTaillightBroken ? 0.8 : 0.35;
      rightTailLightMat.color.setHex(rightTaillightBroken ? 0x2a0a0a : 0x991b1b);
      rightTailLightMat.roughness = rightTaillightBroken ? 0.8 : 0.35;

      leftIndicatorMat.color.setHex(leftIndicatorBroken ? 0x292524 : 0xd97706);
      rightIndicatorMat.color.setHex(rightIndicatorBroken ? 0x292524 : 0xd97706);

      if (leftHeadlightBroken) {
        leftHeadlight.intensity = 0;
        leftHeadlampMat.emissiveIntensity = 0;
        leftBeamMat.opacity = 0;
      }
      if (rightHeadlightBroken) {
        rightHeadlight.intensity = 0;
        rightHeadlampMat.emissiveIntensity = 0;
        rightBeamMat.opacity = 0;
      }
    },
    updateDashNeedles: (dt, metrics) => {
      const alpha = 1 - Math.exp(-16 * Math.max(0.001, dt));
      const t = computeNeedleTargets(metrics);
      smoothSpeedoZ += (t.speedo - smoothSpeedoZ) * alpha;
      smoothRpmZ += (t.rpm - smoothRpmZ) * alpha;
      smoothTempZ += (t.temp - smoothTempZ) * alpha;
      smoothFuelZ += (t.fuel - smoothFuelZ) * alpha;
      smoothBattZ += (t.batt - smoothBattZ) * alpha;
      smoothAirPZ += (t.airP - smoothAirPZ) * alpha;
      smoothAirSZ += (t.airS - smoothAirSZ) * alpha;

      speedoNeedlePivot.rotation.z = smoothSpeedoZ;
      rpmNeedlePivot.rotation.z = smoothRpmZ;
      tempNeedlePivot.rotation.z = smoothTempZ;
      fuelNeedlePivot.rotation.z = smoothFuelZ;
      battNeedlePivot.rotation.z = smoothBattZ;
      airPrimaryNeedlePivot.rotation.z = smoothAirPZ;
      airSecondaryNeedlePivot.rotation.z = smoothAirSZ;

      dashDisplayMat.emissiveIntensity = 0.72 + (metrics.dashBrightness ?? 0.9) * 0.58;
    },
    updateDashboard: (metrics) => {
      dashDisplayMat.emissiveIntensity = 0.72 + (metrics.dashBrightness ?? 0.9) * 0.58;

      liveDash.update({
        ...metrics,
        variantId: currentCockpitProfile.id,
      });
    },
    setSignalStates: ({
      headlights,
      parkingLights = false,
      highBeam = false,
      braking,
      serviceBrakePedal,
      parkingBrake = false,
      engineRunning = true,
      hazardLights = false,
      wiperSpeed = 0,
      doorOpen = false,
      cabinLightOn = false,
      seatbeltOn = false,
      dashBrightness = 0.9,
      reverse,
      leftSignal,
      rightSignal,
      gear,
      gearShiftAnim = 0,
      clutchPressed = false,
      throttle = 0,
      rollTilt = 0,
      time,
    }) => {
      const hlIntensity = highBeam ? 3.8 : headlights ? 2.4 : parkingLights ? 0.85 : 0.3;
      const beamOp = highBeam ? 0.26 : headlights ? 0.14 : 0.0;
      leftHeadlampMat.emissiveIntensity = leftHeadlightBroken ? 0 : hlIntensity;
      rightHeadlampMat.emissiveIntensity = rightHeadlightBroken ? 0 : hlIntensity;
      leftBeamMat.opacity = leftHeadlightBroken ? 0 : beamOp;
      rightBeamMat.opacity = rightHeadlightBroken ? 0 : beamOp;

      const tlIntensity = braking ? 3.5 : headlights || parkingLights ? 1.15 : 0.3;
      leftTailLightMat.emissiveIntensity = leftTaillightBroken ? 0 : tlIntensity;
      rightTailLightMat.emissiveIntensity = rightTaillightBroken ? 0 : tlIntensity;
      reverseLightMat.emissiveIntensity = reverse ? 2.8 : 0.0;

      const blink = Math.sin(time * 8.5) > 0;
      leftIndicatorMat.emissiveIntensity = leftSignal && !leftIndicatorBroken && blink ? 3.0 : 0.0;
      rightIndicatorMat.emissiveIntensity = rightSignal && !rightIndicatorBroken && blink ? 3.0 : 0.0;

      // 6-Speed + R + N H-Gate X/Z lever throws
      const targetGearX =
        gear === '1' || gear === '3' || gear === '5'
          ? 0.16
          : gear === '2' || gear === '4' || gear === '6'
          ? -0.16
          : gear === 'R'
          ? -0.18
          : 0;
      const targetGearZ =
        gear === 'R'
          ? 0.16
          : gear === '1' || gear === '2'
          ? 0.09
          : gear === '5' || gear === '6'
          ? -0.12
          : 0;
      smoothGearX += (targetGearX - smoothGearX) * 0.28;
      smoothGearZ += (targetGearZ - smoothGearZ) * 0.28;
      gearStickGroup.rotation.x = smoothGearX;
      gearStickGroup.rotation.z = smoothGearZ;

      // Animate left driver hand reaching to H-gate gearstick during shifts!
      const isShifting = gearShiftAnim > 0.15;
      leftHandOnWheel.visible = !isShifting;
      shiftArmGroup.visible = isShifting;
      if (isShifting) {
        shiftArmGroup.position.set(-0.24 - smoothGearZ * 0.28, 1.69, 3.72 + smoothGearX * 0.35);
      }

      // Column stalks (Indicator + Wiper speed) & Ignition Key rotation
      const stalkTargetY = leftSignal && !hazardLights ? 0.22 : rightSignal && !hazardLights ? -0.22 : 0;
      indStalkPivot.rotation.z += (stalkTargetY - indStalkPivot.rotation.z) * 0.25;
      wiperStalkPivot.rotation.z += (-wiperSpeed * 0.11 - wiperStalkPivot.rotation.z) * 0.25;
      ignKeyPivot.rotation.x += ((engineRunning ? 0.85 : 0) - ignKeyPivot.rotation.x) * 0.28;

      // Parking brake lever, dome ceiling strip, cant-rail cove strips & oscillating 12V cab fan
      parkBrakePivot.rotation.x += ((parkingBrake ? 0.72 : 0.04) - parkBrakePivot.rotation.x) * 0.28;
      ceilingStripMat.emissiveIntensity = cabinLightOn ? 1.55 : headlights ? 0.45 : 0.15;
      coveLedMat.emissiveIntensity = cabinLightOn ? 0.95 : headlights ? 0.55 : 0.22;
      if (engineRunning && cabFanAsm.group.visible) {
        cabFanAsm.bladeHub.rotation.z += 0.36;
      }

      // Dashboard switches tilt + LED brightness
      for (const sw of switchEntries) {
        const isActive =
          sw.action === 'ignition'
            ? engineRunning
            : sw.action === 'headlights'
            ? headlights || parkingLights
            : sw.action === 'highBeam'
            ? highBeam
            : sw.action === 'hazard'
            ? hazardLights && blink
            : sw.action === 'door'
            ? doorOpen
            : sw.action === 'wiperSpeed'
            ? wiperSpeed > 0
            : sw.action === 'cabinLight'
            ? cabinLightOn
            : dashBrightness > 0.6;
        sw.pivot.rotation.x += ((isActive ? -0.22 : 0.18) - sw.pivot.rotation.x) * 0.35;
        sw.ledMat.emissiveIntensity = isActive ? 2.2 : 0.12;
      }

      // Seatbelt buckle clasp highlight
      const beltMat = beltBuckle.material as THREE.MeshStandardMaterial;
      beltMat.emissiveIntensity = seatbeltOn ? 0.1 : 1.6;
      beltMat.color.setHex(seatbeltOn ? 0x10b981 : 0xef4444);

      // Footwell proportional pedal travel & garland sway
      const brakeTravel = serviceBrakePedal !== undefined ? serviceBrakePedal : braking ? 1 : 0;
      clutchPedal.rotation.x = clutchPressed ? -0.58 : -0.24;
      brakePedal.rotation.x = -0.24 - brakeTravel * 0.34;
      accelPedal.rotation.x = 0.42 + Math.max(0, throttle) * 0.34;
      garlandGroup.rotation.z = rollTilt * 0.75 + Math.sin(time * 2.2) * 0.015;
    },
  };
}

/**
 * Detailed Coimbatore Green & Yellow Bajaj Auto-Rickshaw
 */
export function createAutoRickshaw(): THREE.Group {
  const auto = new THREE.Group();

  const yellowMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.2, clearcoat: 0.7 });
  const greenMat = new THREE.MeshPhysicalMaterial({ color: 0x15803d, roughness: 0.3, metalness: 0.15, clearcoat: 0.5 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.92, roughness: 0.12 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, transparent: true, opacity: 0.55, roughness: 0.08 });

  // Lower body shell
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.44, 2.38), greenMat);
  lowerBody.position.y = 0.48;
  lowerBody.castShadow = true;
  auto.add(lowerBody);

  // Rounded front nose apron
  const frontNose = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.75, 12, 1, false, -Math.PI / 2, Math.PI), yellowMat);
  frontNose.position.set(0, 0.65, 1.0);
  frontNose.castShadow = true;
  auto.add(frontNose);

  // Passenger compartment & upper yellow sides
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.58, 1.35), yellowMat);
  upperBody.position.set(0, 0.96, -0.45);
  upperBody.castShadow = true;
  auto.add(upperBody);

  // Curved canvas roof top
  const canvasTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.68, 2.05, 10, 1, false, 0, Math.PI), blackMat);
  canvasTop.rotation.z = Math.PI / 2;
  canvasTop.rotation.y = Math.PI / 2;
  canvasTop.scale.set(1, 0.28, 1);
  canvasTop.position.set(0, 1.44, -0.1);
  canvasTop.castShadow = true;
  auto.add(canvasTop);

  // Sloped windshield + frame
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.52, 0.05), glassMat);
  windshield.position.set(0, 1.16, 0.82);
  windshield.rotation.x = -0.25;
  auto.add(windshield);

  // Front mudguard & glowing headlamp
  const frontLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.9 })
  );
  frontLamp.rotation.x = Math.PI / 2;
  frontLamp.position.set(0, 0.68, 1.36);
  auto.add(frontLamp);

  // Rear tail lamps
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 });
  [-0.5, 0.5].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.05), tailMat);
    tl.position.set(tx, 0.58, -1.2);
    auto.add(tl);
  });

  // 3 Wheels with chrome hubs
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const createAutoWheel = () => {
    const g = new THREE.Group();
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.castShadow = true;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 12), chromeMat);
    h.rotation.z = Math.PI / 2;
    g.add(w, h);
    return g;
  };

  const fw = createAutoWheel();
  fw.position.set(0, 0.28, 1.05);
  const rl = createAutoWheel();
  rl.position.set(-0.64, 0.28, -0.72);
  const rr = createAutoWheel();
  rr.position.set(0.64, 0.28, -0.72);
  auto.add(fw, rl, rr);

  return auto;
}

/**
 * Historic Indo-Saracenic Coimbatore Town Hall Clock Tower (1877)
 */
export function createClockTower(): THREE.Group {
  const tower = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.78 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.65 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.75 });
  const clockDialMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.2,
    emissive: 0xfef08a,
    emissiveIntensity: 0.65,
  });

  // Multi-stepped granite plinth
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.2, 9.2), darkStoneMat);
  plinth1.position.y = 0.6;
  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.0, 7.6), terracottaMat);
  plinth2.position.y = 2.2;
  tower.add(plinth1, plinth2);

  // Main Sandstone Shaft with cornice ledges
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.4, 17, 5.4), stoneMat);
  body.position.y = 11.7;
  body.castShadow = true;
  body.receiveShadow = true;
  tower.add(body);

  [7.5, 13.5, 19.8].forEach((cy) => {
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.45, 6.1), terracottaMat);
    cornice.position.y = cy;
    tower.add(cornice);
  });

  // Illuminated Clock Faces + Hour/Minute Hands on 4 sides
  const dialGeom = new THREE.CircleGeometry(1.45, 24);
  const rimGeom = new THREE.TorusGeometry(1.48, 0.12, 8, 24);
  const handMat = new THREE.MeshBasicMaterial({ color: 0x18181b });

  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((angle) => {
    const faceGroup = new THREE.Group();
    faceGroup.position.y = 17.2;
    faceGroup.rotation.y = angle;

    const dial = new THREE.Mesh(dialGeom, clockDialMat);
    dial.position.z = 2.75;
    const rim = new THREE.Mesh(rimGeom, darkStoneMat);
    rim.position.z = 2.75;
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.04), handMat);
    hourHand.position.set(0, 0.25, 2.78);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.0, 0.04), handMat);
    minHand.position.set(0.32, 0.15, 2.79);
    minHand.rotation.z = -Math.PI / 3;

    faceGroup.add(dial, rim, hourHand, minHand);
    tower.add(faceGroup);
  });

  // Octagonal Turret Belfry & Copper Finial Dome
  const belfry = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 3.2, 8), terracottaMat);
  belfry.position.y = 21.6;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.8, 8), darkStoneMat);
  crown.position.y = 25.4;
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.8, 8), clockDialMat);
  finial.position.y = 28.4;
  tower.add(belfry, crown, finial);

  return tower;
}

/**
 * Coimbatore Smart-City Bus Shelter
 */
export function createBusShelter(nameTamil: string, nameEnglish: string): THREE.Group {
  const shelter = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.28, metalness: 0.8 });
  const roofMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.18, metalness: 0.3, clearcoat: 0.6 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.7 });

  const plat = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 0.28, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 })
  );
  plat.position.set(0, 0.14, 0);
  plat.receiveShadow = true;
  shelter.add(plat);

  const pillarGeom = new THREE.CylinderGeometry(0.09, 0.09, 3.3, 12);
  [-4.2, 0, 4.2].forEach((x) => {
    const pillar = new THREE.Mesh(pillarGeom, steelMat);
    pillar.position.set(x, 1.65, -1.45);
    pillar.castShadow = true;
    shelter.add(pillar);
  });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.14, 3.9), roofMat);
  roof.position.set(0, 3.34, -0.32);
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  shelter.add(roof);

  // Backlit Glass Route Map Display & Rear Screen
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 2.2, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })
  );
  backPanel.position.set(0, 1.55, -1.55);
  const routeGlass = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.4, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    })
  );
  routeGlass.position.set(-3.1, 1.65, -1.48);
  const safetyTrim = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 0.06, 0.35),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 })
  );
  safetyTrim.position.set(0, 0.29, 1.92);
  shelter.add(backPanel, routeGlass, safetyTrim);

  // Illuminated Shelter Signboard
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#075985';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(nameTamil, 256, 52);
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(nameEnglish.toUpperCase(), 256, 98);

  const signTex = new THREE.CanvasTexture(canvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.2),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.42,
    })
  );
  signMesh.position.set(0, 3.32, 1.54);
  shelter.add(signMesh);

  // Stainless Steel Seating Bench with dividers
  const bench = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.48, 0.65), benchMat);
  bench.position.set(0.6, 0.48, -1.1);
  shelter.add(bench);

  return shelter;
}

/**
 * Roadside Tender Coconut Stall (Elaneer Vandi)
 */
export function createCoconutStall(): THREE.Group {
  const stall = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
  const umbrellaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });

  const table = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.88, 1.4), woodMat);
  table.position.y = 0.44;
  table.castShadow = true;
  stall.add(table);

  // Wheels on cart
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  [-1.0, 1.0].forEach((wx) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14), wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.3, 0.72);
    stall.add(w);
  });

  const cocoGeom = new THREE.SphereGeometry(0.18, 10, 10);
  for (let i = 0; i < 10; i++) {
    const coco = new THREE.Mesh(cocoGeom, coconutMat);
    coco.position.set(-0.8 + (i % 4) * 0.35, 0.96 + Math.floor(i / 8) * 0.22, -0.3 + Math.floor((i % 8) / 4) * 0.36);
    coco.scale.set(0.9, 1.2, 0.9);
    stall.add(coco);
  }

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7), woodMat);
  pole.position.set(0.85, 1.35, 0);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.65, 12), umbrellaMat);
  canopy.position.set(0.85, 2.65, 0);
  canopy.castShadow = true;
  stall.add(pole, canopy);

  return stall;
}

/**
 * Multi-tier Organic Gulmohar or Coconut Palm Tree
 */
export function createRoadsideTree(isPalm: boolean = false): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x45220b, roughness: 0.92 });

  if (isPalm) {
    // Segmented curving Coconut Palm trunk
    for (let seg = 0; seg < 6; seg++) {
      const rBot = 0.28 - seg * 0.025;
      const rTop = 0.25 - seg * 0.025;
      const piece = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 1.25, 8), trunkMat);
      piece.position.set(seg * 0.08, 0.6 + seg * 1.15, 0);
      piece.rotation.z = -0.07;
      piece.castShadow = true;
      tree.add(piece);
    }

    const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.68, side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const frondGroup = new THREE.Group();
      frondGroup.position.set(0.45, 7.1, 0);
      frondGroup.rotation.y = (i * Math.PI * 2) / 9;

      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.5), frondMat);
      inner.position.set(0, 0.12, 0.75);
      inner.rotation.x = -0.18;
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 1.4), frondMat);
      outer.position.set(0, -0.08, 2.0);
      outer.rotation.x = 0.35;

      frondGroup.add(inner, outer);
      tree.add(frondGroup);
    }
  } else {
    // Multi-branching Kovai Gulmohar Tree
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 4.4, 8), trunkMat);
    trunk.position.y = 2.2;
    trunk.castShadow = true;
    tree.add(trunk);

    const branch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.4, 6), trunkMat);
    branch1.position.set(-0.7, 4.0, 0.3);
    branch1.rotation.z = 0.55;
    const branch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.4, 6), trunkMat);
    branch2.position.set(0.7, 4.1, -0.3);
    branch2.rotation.z = -0.55;
    tree.add(branch1, branch2);

    const flameMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.82 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

    const clusters = [
      { pos: [0, 5.2, 0], r: 2.1, mat: flameMat, scale: [1.35, 0.72, 1.35] },
      { pos: [-1.1, 4.6, 0.6], r: 1.5, mat: greenMat, scale: [1.2, 0.75, 1.2] },
      { pos: [1.1, 4.7, -0.5], r: 1.6, mat: orangeMat, scale: [1.25, 0.72, 1.25] },
      { pos: [0.3, 5.5, 0.9], r: 1.3, mat: flameMat, scale: [1.2, 0.7, 1.2] },
    ];
    clusters.forEach((c) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r, 1), c.mat);
      m.position.set(c.pos[0], c.pos[1], c.pos[2]);
      m.scale.set(c.scale[0], c.scale[1], c.scale[2]);
      m.castShadow = true;
      tree.add(m);
    });
  }

  return tree;
}

/**
 * 3D Animated Articulated Passenger Character (Commuter / Saree / Student / Vendor)
 */
export function createPassengerCharacter(
  colorHex: number,
  style: 'commuter' | 'saree' | 'student' | 'vendor' = 'commuter'
): THREE.Group {
  const passenger = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const clothMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 10), skinMat);
  head.position.y = 1.62;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.635;
  passenger.add(head, hair);

  if (style === 'saree') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), hairMat);
    bun.position.set(0, 1.56, -0.15);
    const blouse = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.34, 10), clothMat);
    blouse.position.y = 1.3;
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.84, 10), clothMat);
    drape.position.y = 0.72;
    const border = new THREE.Mesh(new THREE.CylinderGeometry(0.223, 0.225, 0.1, 10), accentMat);
    border.position.y = 0.34;
    const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.28), accentMat);
    pallu.position.set(-0.13, 1.24, 0);
    pallu.rotation.z = 0.25;
    passenger.add(bun, blouse, drape, border, pallu);
  } else {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.155, 0.62, 10), clothMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    passenger.add(torso);

    if (style === 'student') {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.14), darkMat);
      bag.position.set(0, 1.18, -0.2);
      passenger.add(bag);
    } else if (style === 'vendor') {
      const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.24), accentMat);
      satchel.position.set(0.22, 1.0, 0);
      passenger.add(satchel);
    }
  }

  // Pivoted arms at shoulders (y = 1.40) and legs at hips (y = 0.82) for walking/boarding swing
  const armGeom = new THREE.CylinderGeometry(0.048, 0.042, 0.5, 8);
  armGeom.translate(0, -0.22, 0);
  const leftArm = new THREE.Mesh(armGeom, clothMat);
  leftArm.position.set(-0.22, 1.4, 0);
  const rightArm = new THREE.Mesh(armGeom, clothMat);
  rightArm.position.set(0.22, 1.4, 0);
  passenger.add(leftArm, rightArm);

  const legGeom = new THREE.CylinderGeometry(0.068, 0.056, 0.78, 8);
  legGeom.translate(0, -0.39, 0);
  const leftLeg = new THREE.Mesh(legGeom, darkMat);
  leftLeg.position.set(-0.095, 0.82, 0);
  const rightLeg = new THREE.Mesh(legGeom, darkMat);
  rightLeg.position.set(0.095, 0.82, 0);
  if (style === 'saree') {
    leftLeg.visible = false;
    rightLeg.visible = false;
  }
  passenger.add(leftLeg, rightLeg);

  passenger.userData.limbs = { leftArm, rightArm, leftLeg, rightLeg };
  return passenger;
}

/**
 * Tamil Nadu Indian Commuter Motorbike + Helmeted Rider
 */
export function createMotorbike(colorHex: number = 0xdc2626): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const bike = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const metalMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.5 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.8 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 1.35), metalMat);
  frame.position.set(0, 0.62, 0);
  frame.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.65), blackMat);
  seat.position.set(0, 0.82, -0.18);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8), blackMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.98, 0.52);

  const headlamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.0 })
  );
  headlamp.position.set(0, 0.88, 0.68);

  // Helmeted Rider
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.24), jacketMat);
  torso.position.set(0, 1.15, -0.05);
  torso.rotation.x = 0.18;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), metalMat);
  helmet.position.set(0, 1.52, 0.04);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.1), skinMat);
  visor.position.set(0, 1.50, 0.15);

  const wheelGeom = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 14);
  wheelGeom.rotateZ(Math.PI / 2);
  [0.64, -0.62].forEach((wz) => {
    const w = new THREE.Mesh(wheelGeom, blackMat);
    w.position.set(0, 0.3, wz);
    w.castShadow = true;
    bike.add(w);
    wheels.push(w);
  });

  bike.add(frame, seat, handle, headlamp, torso, helmet, visor);
  return { group: bike, wheels };
}

/**
 * AI Intercity TNSTC / SETC Highway Bus
 */
export function createAiBus(bodyHex: number = 0x0284c7, stripeHex: number = 0xf8fafc): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
} {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: bodyHex, roughness: 0.3, metalness: 0.28, clearcoat: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.42, 2.35, 9.1), bodyMat);
  body.position.set(0, 1.62, 0);
  body.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.32, 9.12), stripeMat);
  stripe.position.set(0, 1.35, 0);
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.86, 8.6), glassMat);
  winBand.position.set(0, 2.25, 0.05);
  const headL = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.16, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.9 })
  );
  headL.position.set(-0.85, 0.9, 4.56);
  const headR = headL.clone();
  headR.position.x = 0.85;

  const wg = new THREE.CylinderGeometry(0.5, 0.5, 0.34, 14);
  wg.rotateZ(Math.PI / 2);
  [
    [-1.14, 0.5, 2.8],
    [1.14, 0.5, 2.8],
    [-1.14, 0.5, -2.5],
    [1.14, 0.5, -2.5],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wg, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
    wheels.push(w);
  });

  g.add(body, stripe, winBand, headL, headR);
  return { group: g, wheels };
}

/**
 * Tamil Nadu Highway Petrol Bunk Station (Bharat Petroleum / IndianOil Style)
 */
export function createPetrolBunk(brandName: string = 'BHARAT PETROLEUM'): THREE.Group {
  const bunk = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.35 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.18, 12), concreteMat);
  pad.position.set(0, 0.09, 0);
  pad.receiveShadow = true;
  bunk.add(pad);

  [
    [-5.5, -3.5],
    [5.5, -3.5],
    [-5.5, 3.5],
    [5.5, 3.5],
  ].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), pillarMat);
    col.position.set(px, 2.6, pz);
    col.castShadow = true;
    bunk.add(col);
  });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.75, 11.5), canopyMat);
  roof.position.set(0, 5.3, 0);
  roof.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(15.65, 0.25, 11.65), fasciaMat);
  trim.position.set(0, 5.05, 0);
  bunk.add(roof, trim);

  [-2.5, 2.5].forEach((px) => {
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 3.8), concreteMat);
    island.position.set(px, 0.24, 0);
    const disp = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.75, 0.95), pumpMat);
    disp.position.set(px, 1.15, 0);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.38, 0.98),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.7 })
    );
    screen.position.set(px, 1.5, 0);
    const bollardF = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.95, 8), fasciaMat);
    bollardF.position.set(px, 0.65, 1.65);
    const bollardB = bollardF.clone();
    bollardB.position.z = -1.65;
    bunk.add(island, disp, screen, bollardF, bollardB);
  });

  // Illuminated Price Totem Pylon at Bunk Entrance
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 0.55), canopyMat);
  pylon.position.set(-7.6, 3.1, 5.2);
  const pylonSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 2.4, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xfacc15, emissiveIntensity: 0.45 })
  );
  pylonSign.position.set(-7.6, 4.4, 5.2);
  bunk.add(pylon, pylonSign);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#075985';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 36px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${brandName} · DIESEL`, 256, 62);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.4), signMat);
  sign.position.set(0, 5.35, 5.84);
  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.4), signMat);
  signBack.position.set(0, 5.35, -5.84);
  signBack.rotation.y = Math.PI;
  bunk.add(sign, signBack);

  return bunk;
}

/**
 * FASTag National Highway Toll Gate Plaza
 */
export function createTollPlaza(): THREE.Group {
  const toll = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
  const boothMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.1, metalness: 0.6 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.45 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.8 });
  const greenArrowMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.8 });

  // Center & outer divider glazed toll booths
  [-9.5, 0, 9.5].forEach((bx) => {
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 7.8), concreteMat);
    island.position.set(bx, 0.17, 0);
    const booth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 3.6), boothMat);
    booth.position.set(bx, 1.8, 0);
    booth.castShadow = true;
    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.95, 3.1), glassMat);
    windowBand.position.set(bx, 2.35, 0);
    toll.add(island, booth, windowBand);
  });

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(22.5, 1.1, 7.2), canopyMat);
  canopy.position.set(0, 5.8, 0);
  canopy.castShadow = true;
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(22.7, 0.22, 7.4), amberMat);
  canopyTrim.position.set(0, 5.2, 0);
  toll.add(canopy, canopyTrim);

  // FASTag open lane green beacons above pass-through lanes
  [-4.8, 4.8].forEach((lx) => {
    const laneLight = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.25), greenArrowMat);
    laneLight.position.set(lx, 4.95, 3.66);
    const laneLightBack = laneLight.clone();
    laneLightBack.position.z = -3.66;
    toll.add(laneLight, laneLightBack);
  });

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FASTag · NHAI TAMIL NADU TOLL', 256, 60);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 1.8),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45 })
  );
  board.position.set(0, 5.8, 3.65);
  const boardBack = board.clone();
  boardBack.position.z = -3.65;
  boardBack.rotation.y = Math.PI;
  toll.add(board, boardBack);

  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), amberMat);
  beacon.position.set(0, 4.9, 3.2);
  toll.add(beacon);

  return toll;
}

/**
 * Southern Railway Level Crossing Track, Animated Barrier Gates & Passing ICF Express Train
 */
export function createRailwayCrossing(): THREE.Group {
  const rail = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const warnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.25 });
  const redBandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const redLampMatA = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.1 });
  const redLampMatB = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.1 });

  // Twin steel rails spanning across 20m highway
  [-0.85, 0.85].forEach((rx) => {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 48), steelMat);
    r.position.set(rx, 0.08, 0);
    rail.add(r);
  });

  // Wooden railway sleepers
  for (let z = -22; z <= 22; z += 1.2) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.28), woodMat);
    tie.position.set(0, 0.04, z);
    rail.add(tie);
  }

  // Pivoting barrier gates & alternating red flashers on road shoulders
  const armGeom = new THREE.BoxGeometry(0.12, 0.12, 8.6);
  armGeom.translate(0, 0, 4.3);
  const bandGeom = new THREE.BoxGeometry(0.14, 0.14, 0.9);
  const arms: THREE.Object3D[] = [];

  [
    { pz: -11.4, rotY: 0, lampMat: redLampMatA },
    { pz: 11.4, rotY: Math.PI, lampMat: redLampMatB },
  ].forEach(({ pz, rotY, lampMat }) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.1, 8), warnMat);
    post.position.set(-2.3, 1.55, pz);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampMat);
    lamp.position.set(-2.3, 3.25, pz);

    const armPivot = new THREE.Group();
    armPivot.position.set(-2.3, 1.35, pz);
    armPivot.rotation.y = rotY;
    armPivot.rotation.x = -1.25; // Raised open by default
    const arm = new THREE.Mesh(armGeom, warnMat);
    armPivot.add(arm);
    for (let bz = 1.4; bz <= 7.8; bz += 2.0) {
      const band = new THREE.Mesh(bandGeom, redBandMat);
      band.position.set(0, 0, bz);
      armPivot.add(band);
    }
    arms.push(armPivot);
    rail.add(post, lamp, armPivot);
  });

  // Southern Railway Diesel Loco + ICF Blue Express Coach (animated when crossing closed)
  const trainGroup = new THREE.Group();
  const locoRedMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.35 });
  const icfBlueMat = new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.34, metalness: 0.3 });
  const creamStripeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const headGlowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 2.2 });

  const locoBody = new THREE.Mesh(new THREE.BoxGeometry(2.85, 3.3, 12.5), locoRedMat);
  locoBody.position.set(0, 2.15, 6.8);
  const locoStripe = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.45, 12.52), creamStripeMat);
  locoStripe.position.set(0, 1.85, 6.8);
  const locoHeadlamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.14), headGlowMat);
  locoHeadlamp.position.set(0, 3.05, 13.08);
  const locoRoof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 12.3), roofDarkMat);
  locoRoof.position.set(0, 3.9, 6.8);

  const coachBody = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.25, 16.5), icfBlueMat);
  coachBody.position.set(0, 2.12, -8.5);
  const coachStripe = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.36, 16.52), creamStripeMat);
  coachStripe.position.set(0, 2.45, -8.5);
  const coachRoof = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.25, 16.3), roofDarkMat);
  coachRoof.position.set(0, 3.85, -8.5);

  trainGroup.add(locoBody, locoStripe, locoHeadlamp, locoRoof, coachBody, coachStripe, coachRoof);
  trainGroup.visible = false;
  rail.add(trainGroup);

  rail.userData.railAnim = {
    arms,
    redMats: [redLampMatA, redLampMatB],
    trainGroup,
  };

  return rail;
}

/**
 * Highway Chai / Tea Kadai Stall (Tamil Nadu Roadside Classic)
 */
export function createTeaStall(): THREE.Group {
  const stall = new THREE.Group();
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 2.1), counterMat);
  base.position.set(0, 0.5, 0);
  base.castShadow = true;
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.65, 12), steelMat);
  boiler.position.set(-0.9, 1.32, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.15, 2.9), roofMat);
  roof.position.set(0, 2.75, 0);
  roof.castShadow = true;

  [-1.7, 1.7].forEach((px) => {
    [-0.9, 0.9].forEach((pz) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 6), steelMat);
      p.position.set(px, 1.35, pz);
      stall.add(p);
    });
  });

  stall.add(base, boiler, roof);
  return stall;
}

/**
 * Tamil Nadu Traffic Police Checkpost Booth & Barricades
 */
export function createPoliceCheckpost(): THREE.Group {
  const grp = new THREE.Group();
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const beaconRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
  });
  const beaconBlue = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 2.0,
  });

  // Roadside police kiosk
  const booth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 2.6), whiteMat);
  booth.position.set(11.6, 1.35, 0);
  booth.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.45, 3.0), blueMat);
  roof.position.set(11.6, 2.85, 0);
  const beaconR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 10), beaconRed);
  beaconR.position.set(11.3, 3.22, 0);
  const beaconB = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 10), beaconBlue);
  beaconB.position.set(11.9, 3.22, 0);

  // Checkpost steel barricade on shoulder
  [-8.2, 8.2].forEach((bx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 0.35), blueMat);
    bar.position.set(bx, 0.5, 2.2);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.24, 0.38), whiteMat);
    strip.position.set(bx, 0.72, 2.2);
    grp.add(bar, strip);
  });

  grp.add(booth, roof, beaconR, beaconB);
  return grp;
}

/**
 * Highway Roadwork Construction Cones & Diversion Barriers
 */
export function createConstructionZone(): THREE.Group {
  const grp = new THREE.Group();
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  // Place traffic cones along shoulder / edge lane without blocking passable lane
  for (let i = -10; i <= 10; i += 4) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.78, 10), orangeMat);
    cone.position.set(i, 0.39, -7.8);
    cone.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.16, 10), whiteMat);
    band.position.set(i, 0.42, -7.8);
    grp.add(cone, band);
  }

  const barrier = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.95, 0.55), orangeMat);
  barrier.position.set(0, 0.48, -8.5);
  barrier.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.22, 0.58), whiteMat);
  stripe.position.set(0, 0.65, -8.5);
  grp.add(barrier, stripe);

  return grp;
}

/**
 * Tamil Nadu Police ANPR Automated Speed Enforcement Radar Gantry
 */
export function createSpeedCameraGantry(maxSpeedKmh: number = 80): THREE.Group {
  const grp = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.3 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.5,
  });

  [-11.5, 11.5].forEach((px) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.4, 8), steelMat);
    mast.position.set(px, 3.2, 0);
    mast.castShadow = true;
    grp.add(mast);
  });

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(23.4, 0.36, 0.42), steelMat);
  crossBeam.position.set(0, 6.2, 0);
  crossBeam.castShadow = true;
  grp.add(crossBeam);

  // Dual overhead ANPR radar pods
  [-4.2, 4.2].forEach((cx) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.95), housingMat);
    pod.position.set(cx, 5.78, 0);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(cx, 5.75, 0.52);
    const lensBack = lens.clone();
    lensBack.position.z = -0.52;
    grp.add(pod, lens, lensBack);
  });

  // High-contrast speed enforcement signboard
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 152);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ANPR SPEED RADAR', 256, 56);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(`MAX ${maxSpeedKmh} KM/H`, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const boardMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.45,
  });
  const boardFront = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.35, 0.16), boardMat);
  boardFront.position.set(0, 6.2, 0.28);
  grp.add(boardFront);

  return grp;
}

export type CommercialShopKind =
  | 'bakery'
  | 'tiffin'
  | 'pharmacy'
  | 'supermarket'
  | 'silks'
  | 'hardware'
  | 'fruit_stall'
  | 'tea_kadai'
  | 'mobile_shop'
  | 'auto_spares'
  | 'showroom'
  | 'bank_atm'
  | 'clinic';

/**
 * Detailed Tamil Nadu Commercial Shopfront (+Z front facade) with illuminated interior, awning & signage
 */
export function createCommercialShopfront(
  kind: CommercialShopKind,
  titleTa: string,
  titleEn: string,
  brandColorHex: number = 0x0f766e
): THREE.Group {
  const shop = new THREE.Group();
  const isWide = kind === 'supermarket' || kind === 'silks' || kind === 'showroom';
  const width = isWide ? 11.2 : 8.2;
  const height = isWide ? 5.6 : 4.6;
  const depth = 6.4;

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
  const wallMat = new THREE.MeshStandardMaterial({
    color: kind === 'clinic' ? 0xf8fafc : kind === 'showroom' ? 0x1e293b : 0xe2e8f0,
    roughness: kind === 'showroom' ? 0.35 : 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: brandColorHex, roughness: 0.45 });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: kind === 'mobile_shop' || kind === 'showroom' ? 0xbae6fd : 0xfde68a,
    emissiveIntensity: kind === 'showroom' ? 0.55 : 0.35,
    roughness: 0.6,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.38,
  });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });

  // Granite stepped plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.36, depth + 1.2), plinthMat);
  plinth.position.set(0, 0.18, 0.3);
  plinth.receiveShadow = true;
  shop.add(plinth);

  // Back + side walls enclosure so front bay opens onto recessed shop interior
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.45), wallMat);
  backWall.position.set(0, height / 2 + 0.36, -depth / 2 + 0.22);
  backWall.castShadow = true;

  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.45, height, depth), wallMat);
  sideWallL.position.set(-width / 2 + 0.22, height / 2 + 0.36, 0);
  sideWallL.castShadow = true;
  const sideWallR = sideWallL.clone();
  sideWallR.position.x = width / 2 - 0.22;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.42, depth + 0.8), wallMat);
  roof.position.set(0, height + 0.52, 0.2);
  roof.castShadow = true;
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.55, depth + 1.0), accentMat);
  parapet.position.set(0, height + 0.96, 0.2);

  // Warm-lit interior ceiling & counter display
  const interiorBack = new THREE.Mesh(new THREE.PlaneGeometry(width - 1.0, height - 0.8), interiorMat);
  interiorBack.position.set(0, height * 0.5 + 0.36, -depth / 2 + 0.48);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 1.05, 0.9), counterMat);
  counter.position.set(0, 0.88, 0.65);

  const displayCase = new THREE.Mesh(new THREE.BoxGeometry(width * 0.58, 0.72, 0.78), glassMat);
  displayCase.position.set(0, 1.72, 0.65);

  // Rolled shutter casing + striped awning sunshade over entrance
  const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(width - 0.9, 0.42, 0.48), shutterMat);
  shutterBox.position.set(0, 3.15, depth / 2 - 0.12);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.14, 1.85), accentMat);
  awning.position.set(0, 2.95, depth / 2 + 0.78);
  awning.rotation.x = 0.24;
  awning.castShadow = true;

  // Bilingual glowing shop fascia board
  const accentCss = '#' + brandColorHex.toString(16).padStart(6, '0');
  const signTex = createShopSignTexture(titleTa, titleEn, '#fde047', '#0f172a');
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 1.18, 0.18), signMat);
  signBoard.position.set(0, height - 0.2, depth / 2 + 0.18);

  // Category-specific landmarks
  if (kind === 'pharmacy' || kind === 'clinic') {
    const crossHex = kind === 'clinic' ? 0x0ea5e9 : 0x10b981;
    const crossMat = new THREE.MeshStandardMaterial({
      color: crossHex,
      emissive: crossHex,
      emissiveIntensity: 1.4,
    });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 0.22), crossMat);
    crossV.position.set(width / 2 - 0.6, height - 0.2, depth / 2 + 0.35);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.22), crossMat);
    crossH.position.set(width / 2 - 0.6, height - 0.2, depth / 2 + 0.35);
    shop.add(crossV, crossH);
  } else if (kind === 'fruit_stall' || kind === 'bakery') {
    const crateColors = [0xf97316, 0xeab308, 0x16a34a];
    for (let i = -1; i <= 1; i++) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.58, 0.75),
        new THREE.MeshStandardMaterial({ color: crateColors[i + 1], roughness: 0.7 })
      );
      crate.position.set(i * 1.25, 0.65, depth / 2 + 0.45);
      shop.add(crate);
    }
  } else if (kind === 'tea_kadai') {
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.24 });
    const samovar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.86, 12), brassMat);
    samovar.position.set(-1.35, 1.78, 0.65);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.55), counterMat);
    bench.position.set(1.3, 0.52, depth / 2 + 0.7);
    shop.add(samovar, bench);
  } else if (kind === 'auto_spares') {
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const tyreGeom = new THREE.TorusGeometry(0.36, 0.14, 8, 14);
    for (let i = 0; i < 3; i++) {
      const tyre = new THREE.Mesh(tyreGeom, rubberMat);
      tyre.rotation.x = Math.PI / 2;
      tyre.position.set(-width * 0.34, 0.48 + i * 0.24, depth / 2 + 0.52);
      shop.add(tyre);
    }
    const oilDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12), accentMat);
    oilDrum.position.set(width * 0.34, 0.82, depth / 2 + 0.5);
    shop.add(oilDrum);
  } else if (kind === 'bank_atm') {
    const atmKiosk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.85), shutterMat);
    atmKiosk.position.set(width * 0.28, 1.38, 1.15);
    const atmScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x00d4e8, emissiveIntensity: 1.35 })
    );
    atmScreen.position.set(width * 0.28, 1.65, 1.59);
    shop.add(atmKiosk, atmScreen);
  } else if (kind === 'mobile_shop' || kind === 'showroom') {
    const ledBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.3, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x00d4e8, emissiveIntensity: 1.25 })
    );
    ledBlade.position.set(-width / 2 - 0.14, 2.7, depth / 2 + 0.1);
    const glazeWin = new THREE.Mesh(new THREE.BoxGeometry(width - 1.4, 2.4, 0.08), glassMat);
    glazeWin.position.set(0, 1.68, depth / 2 - 0.05);
    shop.add(ledBlade, glazeWin);
  } else {
    // Decorative accent strip along facade pillars
    const pillarStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, height - 0.5, 0.18),
      new THREE.MeshStandardMaterial({ color: accentCss, roughness: 0.4 })
    );
    pillarStrip.position.set(-width / 2 + 0.22, height / 2 + 0.36, depth / 2 + 0.05);
    const pillarStripR = pillarStrip.clone();
    pillarStripR.position.x = width / 2 - 0.22;
    shop.add(pillarStrip, pillarStripR);
  }

  shop.add(
    backWall,
    sideWallL,
    sideWallR,
    roof,
    parapet,
    interiorBack,
    counter,
    displayCase,
    shutterBox,
    awning,
    signBoard
  );
  return shop;
}

export type InstitutionalBuildingKind = 'hospital' | 'school' | 'cinema' | 'village_house' | 'workshop';

/**
 * Tamil Nadu Institutional & Vernacular Landmarks (+Z facing street)
 */
export function createInstitutionalBuilding(
  kind: InstitutionalBuildingKind,
  titleEn: string,
  titleTa: string
): THREE.Group {
  const grp = new THREE.Group();

  if (kind === 'village_house') {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5e6c8, roughness: 0.85 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.5, 7.6), plinthMat);
    plinth.position.set(0, 0.25, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 6.2), wallMat);
    body.position.set(0, 2.1, -0.3);
    body.castShadow = true;
    const roofPitch = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.5, 4), tileMat);
    roofPitch.rotation.y = Math.PI / 4;
    roofPitch.position.set(0, 4.9, -0.2);
    roofPitch.castShadow = true;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.15), woodMat);
    door.position.set(0, 1.55, 2.82);

    // Front thinnai verandah pillars
    [-3.4, -1.4, 1.4, 3.4].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.8, 8), woodMat);
      p.position.set(px, 1.9, 3.35);
      grp.add(p);
    });
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.16, 1.6), tileMat);
    porchRoof.position.set(0, 3.35, 3.15);
    porchRoof.rotation.x = 0.25;
    grp.add(plinth, body, roofPitch, door, porchRoof);
    return grp;
  }

  const w = kind === 'hospital' ? 20 : kind === 'cinema' ? 18 : 16;
  const h = kind === 'hospital' ? 10.5 : kind === 'cinema' ? 9.5 : 7.6;
  const d = kind === 'cinema' ? 18 : 13;

  const wallHex =
    kind === 'hospital' ? 0xf8fafc : kind === 'school' ? 0xfef3c7 : kind === 'cinema' ? 0x1e1b4b : 0x475569;
  const accentHex =
    kind === 'hospital' ? 0x0284c7 : kind === 'school' ? 0xb91c1c : kind === 'cinema' ? 0xf43f5e : 0xf59e0b;

  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.65 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.set(0, h / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.7, d + 0.6), accentMat);
  fascia.position.set(0, h + 0.25, 0);

  const portico = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.45, 3.6), accentMat);
  portico.position.set(0, 3.6, d / 2 + 1.8);
  const porticoWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, h * 0.46, 0.25), glassMat);
  porticoWin.position.set(0, h * 0.56, d / 2 + 0.08);

  const signTex = createShopSignTexture(
    titleTa,
    titleEn,
    kind === 'cinema' ? '#fda4af' : '#fde047',
    kind === 'hospital' ? '#075985' : '#0f172a'
  );
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.55,
  });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 1.5, 0.2), signMat);
  sign.position.set(0, kind === 'hospital' ? h - 1.2 : 4.8, d / 2 + 0.35);

  if (kind === 'hospital') {
    const redCrossMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.3,
    });
    const rv = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 0.28), redCrossMat);
    rv.position.set(0, h + 1.6, d / 2);
    const rh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.28), redCrossMat);
    rh.position.set(0, h + 1.6, d / 2);
    grp.add(rv, rh);
  } else if (kind === 'school') {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 });
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.8, 8), poleMat);
    flagPole.position.set(-w * 0.36, 2.4, d / 2 + 2.4);
    grp.add(flagPole);
  } else if (kind === 'cinema') {
    const neonFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 5.2, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1.5 })
    );
    neonFin.position.set(w * 0.36, h + 1.2, d / 2 + 0.3);
    grp.add(neonFin);
  }

  grp.add(body, fascia, portico, porticoWin, sign);
  return grp;
}

/**
 * Major Tamil Nadu City Bus Terminus Concourse (Placed behind kerbside bay; +Z faces roadway)
 */
export function createMajorBusTerminal(
  nameTa: string,
  nameEn: string,
  platformCount: number = 4
): THREE.Group {
  const term = new THREE.Group();
  const width = 26;
  const depth = 16;

  const concourseMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.42, metalness: 0.28 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.3 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const boothWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const boothGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  // Raised passenger concourse deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.36, depth), concourseMat);
  deck.position.set(0, 0.18, 0);
  deck.receiveShadow = true;
  term.add(deck);

  // Structural canopy columns & Bay number boards
  const baySpacing = (width - 6) / Math.max(1, platformCount - 1);
  for (let i = 0; i < platformCount; i++) {
    const px = -((width - 6) / 2) + i * baySpacing;
    const colFront = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.4, 10), steelMat);
    colFront.position.set(px, 2.85, depth / 2 - 1.2);
    colFront.castShadow = true;
    const colBack = colFront.clone();
    colBack.position.z = -depth / 2 + 1.4;
    term.add(colFront, colBack);

    const bayTag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.16), yellowMat);
    bayTag.position.set(px, 4.1, depth / 2 - 0.9);
    term.add(bayTag);
  }

  // Sweeping cantilever terminal roof
  const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.55, depth + 2.2), roofMat);
  mainRoof.position.set(0, 5.65, 0.5);
  mainRoof.castShadow = true;
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 1.6, 0.22, depth + 2.4), yellowMat);
  roofTrim.position.set(0, 5.32, 0.5);
  term.add(mainRoof, roofTrim);

  // Bilingual Illuminated Terminus Board
  const boardTex = createTerminalBoardTexture(nameTa, nameEn, platformCount);
  const boardMat = new THREE.MeshStandardMaterial({
    map: boardTex,
    emissive: 0xffffff,
    emissiveMap: boardTex,
    emissiveIntensity: 0.55,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(15.5, 2.3, 0.25), boardMat);
  board.position.set(0, 6.9, depth / 2 + 0.9);
  term.add(board);

  // Ticket Booking & Enquiry Office Pavilion
  const office = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.3, 4.2), boothWallMat);
  office.position.set(-5.8, 1.9, -3.2);
  office.castShadow = true;
  const officeGlass = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.25, 4.26), boothGlassMat);
  officeGlass.position.set(-5.8, 2.25, -3.2);
  const ticketSignTex = createShopSignTexture('டிக்கெட் முன்பதிவு', 'TNSTC · TICKET COUNTER', '#fde047', '#065f46');
  const ticketSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 0.85),
    new THREE.MeshStandardMaterial({
      map: ticketSignTex,
      emissive: 0xffffff,
      emissiveMap: ticketSignTex,
      emissiveIntensity: 0.45,
    })
  );
  ticketSign.position.set(-5.8, 3.25, -1.04);
  term.add(office, officeGlass, ticketSign);

  // Waiting Lounge Benches + Aavin / Tea Counter
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 });
  for (let b = 0; b < 3; b++) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 0.72), benchMat);
    bench.position.set(2.5 + b * 3.4, 0.6, 1.4);
    term.add(bench);
  }

  const teaKiosk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.9, 3.4), boothWallMat);
  teaKiosk.position.set(8.5, 1.65, -3.4);
  const kioskRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 3.8), yellowMat);
  kioskRoof.position.set(8.5, 3.2, -3.4);
  term.add(teaKiosk, kioskRoof);

  return term;
}

/**
 * Tamil Nadu 108 Emergency Ambulance with Flashing Lightbar
 */
export function createAmbulance(): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  redBeacon: THREE.MeshStandardMaterial;
  blueBeacon: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.22, clearcoat: 0.8 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
  const redBeacon = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.8 });
  const blueBeacon = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.2 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.65, 5.2), bodyMat);
  chassis.position.set(0, 1.15, 0);
  chassis.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.24, 5.22), stripeMat);
  stripe.position.set(0, 1.05, 0);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 1.45), glassMat);
  cabGlass.position.set(0, 1.55, 1.55);

  const barRed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.32), redBeacon);
  barRed.position.set(-0.36, 2.08, 1.1);
  const barBlue = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.32), blueBeacon);
  barBlue.position.set(0.36, 2.08, 1.1);

  const wg = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12);
  wg.rotateZ(Math.PI / 2);
  [
    [-0.95, 0.36, 1.65],
    [0.95, 0.36, 1.65],
    [-0.95, 0.36, -1.6],
    [0.95, 0.36, -1.6],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wg, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
    wheels.push(w);
  });

  g.add(chassis, stripe, cabGlass, barRed, barBlue);
  return { group: g, wheels, redBeacon, blueBeacon };
}

/**
 * Tamil Nadu Yellow School Bus
 */
export function createSchoolBus(): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.3, clearcoat: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.05, 7.6), bodyMat);
  body.position.set(0, 1.45, 0);
  body.castShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.26, 7.62), stripeMat);
  band.position.set(0, 1.25, 0);
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.27, 0.72, 6.8), glassMat);
  winBand.position.set(0, 1.98, 0.1);

  const wg = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
  wg.rotateZ(Math.PI / 2);
  [
    [-1.05, 0.42, 2.3],
    [1.05, 0.42, 2.3],
    [-1.05, 0.42, -2.2],
    [1.05, 0.42, -2.2],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wg, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
    wheels.push(w);
  });

  g.add(body, band, winBand);
  return { group: g, wheels };
}

/**
 * Indian Urban Gearless Scooter + Rider
 */
export function createScooter(colorHex: number = 0x0ea5e9): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const paintMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const riderMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });

  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.42), paintMat);
  apron.position.set(0, 0.62, 0.44);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.85), paintMat);
  body.position.set(0, 0.56, -0.25);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.65), darkMat);
  seat.position.set(0, 0.78, -0.22);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.22), riderMat);
  torso.position.set(0, 1.12, -0.15);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 10), paintMat);
  helmet.position.set(0, 1.5, -0.08);

  const wg = new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12);
  wg.rotateZ(Math.PI / 2);
  [0.52, -0.5].forEach((wz) => {
    const w = new THREE.Mesh(wg, darkMat);
    w.position.set(0, 0.22, wz);
    g.add(w);
    wheels.push(w);
  });

  g.add(apron, body, seat, torso, helmet);
  return { group: g, wheels };
}

/**
 * Traditional Tamil Nadu Dravidian Temple (+Z street-facing entrance Gopuram)
 */
export function createDravidianTemple(
  nameTa: string,
  nameEn: string,
  size: 'grand' | 'town' = 'town',
  festivalLit: boolean = false
): THREE.Group {
  const temple = new THREE.Group();
  const isGrand = size === 'grand';
  const spanW = isGrand ? 22 : 14;
  const spanD = isGrand ? 19 : 13;

  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 });
  const wallTex = createTempleWallTexture();
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.82 });
  const gopuramTex = createTempleGopuramTexture();
  const gopuramMat = new THREE.MeshStandardMaterial({ map: gopuramTex, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.24 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.6,
  });

  // Raised stone courtyard plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.45, spanD), graniteMat);
  plinth.position.set(0, 0.22, 0);
  plinth.receiveShadow = true;
  temple.add(plinth);

  // Prakaram compound walls with open front gateway
  const wallH = isGrand ? 3.2 : 2.5;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(spanW - 0.6, wallH, 0.55), wallMat);
  backWall.position.set(0, 0.45 + wallH / 2, -spanD / 2 + 0.35);
  backWall.castShadow = true;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.55, wallH, spanD - 0.6), wallMat);
  sideL.position.set(-spanW / 2 + 0.35, 0.45 + wallH / 2, 0);
  sideL.castShadow = true;
  const sideR = sideL.clone();
  sideR.position.x = spanW / 2 - 0.35;

  const frontWallSegW = (spanW - 5.2) / 2;
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(frontWallSegW, wallH, 0.55), wallMat);
  frontL.position.set(-(spanW / 2 - frontWallSegW / 2 - 0.2), 0.45 + wallH / 2, spanD / 2 - 0.35);
  const frontR = frontL.clone();
  frontR.position.x = -frontL.position.x;
  temple.add(backWall, sideL, sideR, frontL, frontR);

  // Twin entrance gateway stone pillars & overhead Tamil/English temple arch board
  const pillarH = wallH + 1.6;
  [-2.4, 2.4].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, pillarH, 0.75), graniteMat);
    pillar.position.set(px, 0.45 + pillarH / 2, spanD / 2 - 0.3);
    pillar.castShadow = true;
    const lampCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampGlowMat);
    lampCap.position.set(px, 0.45 + pillarH + 0.25, spanD / 2 - 0.3);
    temple.add(pillar, lampCap);
  });

  // Hanging brass temple bell inside gateway
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 12), goldMat);
  bell.position.set(0, 0.45 + pillarH - 0.65, spanD / 2 - 0.3);
  temple.add(bell);

  const archTex = createShopSignTexture(nameTa, nameEn, '#fde047', '#7c2d12');
  const archBoard = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 1.05, 0.25),
    new THREE.MeshStandardMaterial({
      map: archTex,
      emissive: 0xffffff,
      emissiveMap: archTex,
      emissiveIntensity: 0.45,
    })
  );
  archBoard.position.set(0, 0.45 + pillarH + 0.1, spanD / 2 - 0.2);
  temple.add(archBoard);

  // Multi-tiered Raja Gopuram Tower
  const tiers = isGrand ? 5 : 3;
  let curY = 0.45 + wallH;
  const gopuramZ = isGrand ? spanD / 2 - 2.6 : -1.2;
  const baseW = isGrand ? 7.6 : 5.2;
  const baseD = isGrand ? 5.2 : 4.2;

  const baseMantle = new THREE.Mesh(new THREE.BoxGeometry(baseW, 2.2, baseD), graniteMat);
  baseMantle.position.set(0, 0.45 + 1.1, gopuramZ);
  baseMantle.castShadow = true;
  temple.add(baseMantle);
  curY = 0.45 + 2.2;

  for (let t = 0; t < tiers; t++) {
    const frac = 1 - t * (isGrand ? 0.14 : 0.2);
    const tw = baseW * frac;
    const td = baseD * frac;
    const th = isGrand ? 1.65 : 1.45;
    const tierMesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), gopuramMat);
    tierMesh.position.set(0, curY + th / 2, gopuramZ);
    tierMesh.castShadow = true;
    temple.add(tierMesh);
    curY += th;
  }

  // Barrel-vaulted Shala crown + golden Kalasam spires
  const topW = baseW * (1 - tiers * (isGrand ? 0.13 : 0.18));
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, topW, 12), gopuramMat);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0, curY + 0.55, gopuramZ);
  temple.add(crown);

  const kalasamCount = isGrand ? 5 : 3;
  for (let k = 0; k < kalasamCount; k++) {
    const kx = ((k - (kalasamCount - 1) / 2) * topW) / Math.max(2, kalasamCount);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), goldMat);
    pot.position.set(kx, curY + 1.35, gopuramZ);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 8), goldMat);
    tip.position.set(kx, curY + 1.68, gopuramZ);
    temple.add(pot, tip);
  }

  // Pillared Mandapam + Golden Dwajasthambam flagstaff
  const mandapamRoof = new THREE.Mesh(new THREE.BoxGeometry(spanW * 0.52, 0.45, spanD * 0.42), graniteMat);
  mandapamRoof.position.set(0, 3.6, -spanD * 0.18);
  temple.add(mandapamRoof);

  const flagstaff = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, isGrand ? 7.2 : 5.2, 10), goldMat);
  flagstaff.position.set(isGrand ? -3.4 : -2.2, 0.45 + (isGrand ? 3.6 : 2.6), 1.4);
  temple.add(flagstaff);

  if (festivalLit) {
    const festColors = [0xfacc15, 0xf43f5e, 0x00d4e8, 0x10b981];
    const bulbGeom = new THREE.SphereGeometry(0.14, 8, 8);
    for (let i = -5; i <= 5; i++) {
      const col = festColors[Math.abs(i) % festColors.length];
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.0 });
      const bulb = new THREE.Mesh(bulbGeom, mat);
      bulb.position.set(i * (spanW * 0.085), wallH + 0.65 - Math.abs(i) * 0.06, spanD / 2 - 0.05);
      temple.add(bulb);
    }
  }

  return temple;
}

/**
 * Compact Tamil Nadu Roadside / Village Shrine (+Z facing road)
 */
export function createRoadsideShrine(
  variant: 'pillaiyar' | 'amman' | 'murugan' = 'pillaiyar'
): THREE.Group {
  const shrine = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.88 });
  const wallTex = createTempleWallTexture();
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8 });
  const gopuramMat = new THREE.MeshStandardMaterial({
    color: variant === 'amman' ? 0xdc2626 : variant === 'murugan' ? 0xea580c : 0xf59e0b,
    roughness: 0.55,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.82, roughness: 0.25 });
  const diyaMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf97316,
    emissiveIntensity: 1.8,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.36, 3.2), stoneMat);
  base.position.set(0, 0.18, 0);
  const sanctum = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.1), wallMat);
  sanctum.position.set(0, 1.36, -0.2);
  sanctum.castShadow = true;

  const vimana1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 1.7), gopuramMat);
  vimana1.position.set(0, 2.72, -0.2);
  const vimana2 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.15, 4), gopuramMat);
  vimana2.rotation.y = Math.PI / 4;
  vimana2.position.set(0, 3.65, -0.2);
  const kalasam = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 8), goldMat);
  kalasam.position.set(0, 4.35, -0.2);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), diyaMat);
  lamp.position.set(0, 1.3, 0.95);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 8), goldMat);
  bell.position.set(0, 2.05, 0.92);

  shrine.add(base, sanctum, vimana1, vimana2, kalasam, lamp, bell);
  return shrine;
}

export type TamilHouseVariant =
  | 'tiled_village'
  | 'modern_independent'
  | 'hill_cottage'
  | 'apartment'
  | 'mixed_shop_flat';

/**
 * Tamil Nadu Residential Houses, Hill Cottages, Urban Apartments & Mixed Shop-Flats (+Z facing street)
 */
export function createTamilHouse(
  variant: TamilHouseVariant,
  accentHex: number = 0x0284c7
): THREE.Group {
  const house = new THREE.Group();
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0xfde68a,
    emissiveIntensity: 0.42,
    roughness: 0.2,
  });

  if (variant === 'tiled_village') {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 7.2), plinthMat);
    plinth.position.set(0, 0.22, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.1, 5.8), wallMat);
    body.position.set(0, 2.0, -0.3);
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.4, 4), tileMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 4.7, -0.2);
    roof.castShadow = true;
    [-3.1, -1.2, 1.2, 3.1].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 8), woodMat);
      p.position.set(px, 1.75, 3.1);
      house.add(p);
    });
    const porch = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.16, 1.45), tileMat);
    porch.position.set(0, 3.15, 2.95);
    porch.rotation.x = 0.22;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.05, 0.14), woodMat);
    door.position.set(0, 1.45, 2.62);
    const winL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.14), winGlowMat);
    winL.position.set(-2.2, 1.9, 2.62);
    const winR = winL.clone();
    winR.position.x = 2.2;
    house.add(plinth, body, roof, porch, door, winL, winR);
    return house;
  }

  if (variant === 'hill_cottage') {
    const stoneWallMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.6, 7.6), plinthMat);
    plinth.position.set(0, 0.3, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.4, 6.2), stoneWallMat);
    body.position.set(0, 2.3, 0);
    body.castShadow = true;
    const gable = new THREE.Mesh(new THREE.ConeGeometry(6.6, 3.0, 4), slateMat);
    gable.rotation.y = Math.PI / 4;
    gable.position.set(0, 5.5, 0);
    gable.castShadow = true;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 0.75), stoneWallMat);
    chimney.position.set(2.4, 5.4, -1.2);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.26, 6.4), trimMat);
    fascia.position.set(0, 4.0, 0);
    const bayWin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 0.35), winGlowMat);
    bayWin.position.set(-1.6, 2.2, 3.15);
    house.add(plinth, body, gable, chimney, fascia, bayWin);
    return house;
  }

  if (variant === 'apartment') {
    const w = 13.2;
    const d = 10.4;
    const floors = 4;
    const floorH = 3.1;
    const totalH = floors * floorH;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.48 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), wallMat);
    body.position.set(0, totalH / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.75, d + 0.4), accentMat);
    parapet.position.set(0, totalH + 0.38, 0);
    const liftHead = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.0), wallMat);
    liftHead.position.set(0, totalH + 1.1, -1.5);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.4, 12), darkTrimMat);
    tank.position.set(-3.4, totalH + 1.1, -2.0);
    house.add(parapet, liftHead, tank);

    for (let f = 1; f < floors; f++) {
      const fy = f * floorH + 0.25;
      [-3.6, 3.6].forEach((bx) => {
        const balc = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.9, 0.9), accentMat);
        balc.position.set(bx, fy, d / 2 + 0.45);
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.3, 0.14), winGlowMat);
        win.position.set(bx, fy + 1.0, d / 2 + 0.04);
        house.add(balc, win);
      });
    }
    return house;
  }

  if (variant === 'mixed_shop_flat') {
    const w = 10.2;
    const d = 7.4;
    const lowerWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const upperWallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45 });

    const ground = new THREE.Mesh(new THREE.BoxGeometry(w, 3.8, d), lowerWallMat);
    ground.position.set(0, 1.9, 0);
    ground.castShadow = true;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, 3.6, d), upperWallMat);
    upper.position.set(0, 5.6, 0);
    upper.castShadow = true;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.16, 1.6), accentMat);
    awning.position.set(0, 3.1, d / 2 + 0.72);
    awning.rotation.x = 0.22;
    const signTex = createShopSignTexture('ஸ்ரீ முருகன் ஸ்டோர்ஸ்', 'GENERAL STORES & FLATS', '#fde047', '#0f172a');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.8, 0.95, 0.16),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.42 })
    );
    sign.position.set(0, 3.7, d / 2 + 0.12);
    const balcRail = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 0.85, 0.85), accentMat);
    balcRail.position.set(0, 4.4, d / 2 + 0.42);
    const upperWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 1.25, 0.14), winGlowMat);
    upperWin.position.set(0, 5.8, d / 2 + 0.05);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.15, 10), darkTrimMat);
    tank.position.set(2.8, 7.95, -1.6);
    house.add(ground, upper, awning, sign, balcRail, upperWin, tank);
    return house;
  }

  // 'modern_independent' 2-storey TN residential bungalow
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.4, 8.6), plinthMat);
  plinth.position.set(0, 0.2, 0);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.2, 7.2), wallMat);
  ground.position.set(0, 2.0, -0.2);
  ground.castShadow = true;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.0, 6.4), wallMat);
  upper.position.set(-0.9, 5.1, -0.4);
  upper.castShadow = true;
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.85, 1.1), accentMat);
  balcony.position.set(-0.9, 4.1, 3.2);
  const portico = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 3.4), accentMat);
  portico.position.set(2.8, 3.45, 2.4);
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, 0.14), winGlowMat);
  win1.position.set(-1.4, 2.1, 3.44);
  const win2 = win1.clone();
  win2.position.set(-0.9, 5.2, 2.84);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 10), darkTrimMat);
  tank.position.set(-2.4, 7.1, -1.8);
  house.add(plinth, ground, upper, balcony, portico, win1, win2, tank);
  return house;
}

/**
 * Tamil Nadu Electric Bus & Car DC Fast Charging Hub (+Z facing highway/depot road)
 */
export function createEVChargingStation(brand: string = 'TANGEDCO EV HUB'): THREE.Group {
  const ev = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 });
  const solarMat = new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.18, metalness: 0.65 });
  const cyanLedMat = new THREE.MeshStandardMaterial({
    color: 0x00d4e8,
    emissive: 0x00d4e8,
    emissiveIntensity: 1.5,
  });
  const chargerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.28 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.2, 9.5), padMat);
  pad.position.set(0, 0.1, 0);
  pad.receiveShadow = true;
  ev.add(pad);

  [-5.0, 5.0].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.65), steelMat);
    col.position.set(px, 2.4, -1.8);
    col.castShadow = true;
    ev.add(col);
  });

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.42, 7.6), canopyMat);
  canopy.position.set(0, 4.7, 0.2);
  canopy.rotation.x = -0.08;
  canopy.castShadow = true;
  const solarTop = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.08, 7.0), solarMat);
  solarTop.position.set(0, 4.94, 0.2);
  solarTop.rotation.x = -0.08;
  const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.14, 0.18), cyanLedMat);
  edgeStrip.position.set(0, 4.5, 4.0);
  ev.add(canopy, solarTop, edgeStrip);

  [-3.2, 0, 3.2].forEach((cx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.55), chargerMat);
    tower.position.set(cx, 1.2, -1.4);
    tower.castShadow = true;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.58), cyanLedMat);
    screen.position.set(cx, 1.55, -1.4);
    ev.add(tower, screen);
  });

  const signTex = createShopSignTexture('மின்சார வாகன நிலையம்', `${brand} · DC FAST`, '#00d4e8', '#090d16');
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 1.05, 0.2),
    new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5 })
  );
  signBoard.position.set(0, 5.25, 3.85);
  ev.add(signBoard);

  return ev;
}

/**
 * Grand Tamil Nadu Highway Welcome Archway (>23.6m clear span, >7.4m clear headroom)
 */
export function createWelcomeArch(
  titleTa: string,
  titleEn: string,
  accentHex: number = 0x168bff
): THREE.Group {
  const arch = new THREE.Group();
  const colMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.28 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });

  // Side columns positioned at +/- 12.2m so 20m roadway stays 100% clear
  [-12.2, 12.2].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 2.1), accentMat);
    plinth.position.set(px, 0.6, 0);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 7.6, 1.45), colMat);
    pillar.position.set(px, 4.4, 0);
    pillar.castShadow = true;
    const dome = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.5, 6), goldMat);
    dome.position.set(px, 9.0, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lampMat);
    lamp.position.set(px, 9.9, 0);
    arch.add(plinth, pillar, dome, lamp);
  });

  // High overhead span beam (underside at y = 7.45m, well above 4.2m buses)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(26.0, 1.65, 1.3), accentMat);
  beam.position.set(0, 8.28, 0);
  beam.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.25, 1.45), goldMat);
  trim.position.set(0, 7.45, 0);
  arch.add(beam, trim);

  const tex = createWelcomeArchTexture(titleTa, titleEn);
  const boardMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.5,
  });
  const boardFront = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 2.3), boardMat);
  boardFront.position.set(0, 8.35, 0.68);
  const boardBack = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 2.3), boardMat);
  boardBack.position.set(0, 8.35, -0.68);
  boardBack.rotation.y = Math.PI;
  arch.add(boardFront, boardBack);

  return arch;
}

/**
 * Stationary Off-Road Parked Indian Scooter or Compact Car for Living Streets
 */
export function createParkedVehicleProp(
  kind: 'scooter' | 'car',
  colorHex: number = 0x0ea5e9
): THREE.Group {
  const g = new THREE.Group();
  const paintMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.42 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.55 });

  if (kind === 'scooter') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.38), paintMat);
    apron.position.set(0, 0.58, 0.42);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.82), paintMat);
    body.position.set(0, 0.52, -0.22);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.62), tireMat);
    seat.position.set(0, 0.74, -0.2);
    const wg = new THREE.CylinderGeometry(0.21, 0.21, 0.1, 10);
    wg.rotateZ(Math.PI / 2);
    [0.48, -0.46].forEach((wz) => {
      const w = new THREE.Mesh(wg, tireMat);
      w.position.set(0, 0.21, wz);
      g.add(w);
    });
    g.add(apron, body, seat);
    return g;
  }

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72, 3.85), paintMat);
  lower.position.set(0, 0.64, 0);
  lower.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.62, 2.05), paintMat);
  cabin.position.set(0, 1.28, -0.15);
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.45, 1.9), glassMat);
  winBand.position.set(0, 1.28, -0.15);
  const wg = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12);
  wg.rotateZ(Math.PI / 2);
  [
    [-0.84, 0.32, 1.15],
    [0.84, 0.32, 1.15],
    [-0.84, 0.32, -1.15],
    [0.84, 0.32, -1.15],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wg, tireMat);
    w.position.set(wx, wy, wz);
    g.add(w);
  });
  g.add(lower, cabin, winBand);
  return g;
}


