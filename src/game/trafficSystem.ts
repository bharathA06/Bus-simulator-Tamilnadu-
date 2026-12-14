import * as THREE from 'three';
import {
  BUS_STOPS,
  ROAD_NETWORK,
  HIGHWAY_CORRIDORS,
  HIGHWAY_FACILITIES,
  TimeOfDayId,
  getCorridorSamples,
  getDrivableSurfaceInfo,
  getNearestHighwayCorridor,
  getTerrainHeight,
} from './constants';
import { TrafficDensity, TrafficSpeedMode } from './gameStore';
import { getRailCrossingState, getSignalState } from './navigationSystem';
import { createAiBus, createAmbulance, createAutoRickshaw, createMotorbike, createSchoolBus, createScooter } from './proceduralModels';

export const TRAFFIC_DENSITY_COUNTS: Record<TrafficDensity, number> = {
  off: 0,
  light: 16,
  normal: 33,
  heavy: 50,
  rush: 66,
};

export const TRAFFIC_SPEED_MULTS: Record<TrafficSpeedMode, number> = {
  calm: 0.72,
  normal: 1.0,
  fast: 1.28,
};

type TurnPhase = {
  p0x: number;
  p0z: number;
  p1x: number;
  p1z: number;
  p2x: number;
  p2z: number;
  t: number;
  duration: number;
  nextLane: 'vertical' | 'horizontal';
  nextDir: 1 | -1;
  nextRoadCoord: number;
  signalSide: 'left' | 'right';
};

export interface TrafficVehicle {
  mesh: THREE.Group;
  type: 'auto' | 'car' | 'bike' | 'lorry' | 'bus' | 'scooter' | 'school_bus' | 'ambulance' | 'delivery_van';
  x: number;
  y: number;
  z: number;
  speed: number;
  baseTargetSpeed: number;
  targetSpeed: number;
  heading: number;
  lane: 'vertical' | 'horizontal';
  roadCoord: number;
  laneOffset: number;
  baseLaneOffset: number;
  targetLaneOffset: number;
  direction: 1 | -1;
  boundsRadius: number;
  massKg: number;
  hitCooldown: number;
  hazardTimer: number;
  hornYieldTimer: number;
  ackFlashTimer: number;
  wheels: THREE.Object3D[];
  leftIndMat?: THREE.MeshStandardMaterial;
  rightIndMat?: THREE.MeshStandardMaterial;
  beaconRed?: THREE.MeshStandardMaterial;
  beaconBlue?: THREE.MeshStandardMaterial;
  turnPhase: TurnPhase | null;
  plannedTurn: 'straight' | 'left' | 'right' | 'uturn';
  lastDecisionCoord: number;
  corridorId?: string;
  corridorDist?: number;
  busStopDwellTimer?: number;
  busStopCooldown?: number;
}

export interface TrafficCollisionResult {
  collided: boolean;
  vehicle?: TrafficVehicle;
  hitWorldX?: number;
  hitWorldZ?: number;
  targetVelX?: number;
  targetVelZ?: number;
  targetMassKg?: number;
}

const VEHICLE_MASS_KG: Record<TrafficVehicle['type'], number> = {
  scooter: 135,
  bike: 185,
  auto: 420,
  car: 1450,
  delivery_van: 2650,
  ambulance: 3200,
  school_bus: 8800,
  bus: 11500,
  lorry: 14500,
};

function getLanePosition(
  lane: 'vertical' | 'horizontal',
  roadCoord: number,
  direction: 1 | -1,
  offset: number
): number {
  if (lane === 'vertical') {
    return direction === 1 ? roadCoord + offset : roadCoord - offset;
  }
  return direction === 1 ? roadCoord - offset : roadCoord + offset;
}

export function createTrafficSystem(scene: THREE.Scene): {
  vehicles: TrafficVehicle[];
  getActiveVehicles: () => TrafficVehicle[];
  setTrafficSettings: (
    density: TrafficDensity,
    speedMode: TrafficSpeedMode,
    busX?: number,
    busZ?: number
  ) => void;
  updateTraffic: (
    delta: number,
    busX: number,
    busZ: number,
    busHeading?: number,
    timeSec?: number,
    viewRadius?: number,
    busY?: number
  ) => TrafficCollisionResult;
  notifyPlayerHorn: (busX: number, busZ: number, busHeading: number, isHighBeamFlash?: boolean) => void;
  setTrafficLights: (lightsOn: boolean) => void;
  setTrafficTimeOfDay?: (timeOfDay: TimeOfDayId) => void;
  setFestivalTrafficMult?: (mult: number, flooded?: boolean) => void;
  getBlindSpotOccupants?: (busX: number, busZ: number, busHeading: number) => { left: boolean; right: boolean };
  setRenderOrigin: (ox: number, oz: number) => void;
  dispose: () => void;
} {
  const vehicles: TrafficVehicle[] = [];
  const headLampMats: THREE.MeshStandardMaterial[] = [];
  const tailLampMats: THREE.MeshStandardMaterial[] = [];
  let activeLimit = TRAFFIC_DENSITY_COUNTS.normal;
  let speedMult = TRAFFIC_SPEED_MULTS.normal;
  let timeOfDayTrafficMult = 1.0;
  let festivalTrafficMult = 1.0;
  let floodCautionActive = false;
  let renderOriginX = 0;
  let renderOriginZ = 0;

  const createCityCar = (
    colorHex: number
  ): {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    leftIndMat: THREE.MeshStandardMaterial;
    rightIndMat: THREE.MeshStandardMaterial;
  } => {
    const car = new THREE.Group();
    const wheels: THREE.Object3D[] = [];

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.65,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.2 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.3 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.5 });
    const leftIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0 });
    const rightIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0 });
    headLampMats.push(headMat);
    tailLampMats.push(tailMat);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.58, 3.95), bodyMat);
    body.position.y = 0.54;
    body.castShadow = true;
    body.receiveShadow = true;
    car.add(body);

    const cabinShell = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.58, 2.05), bodyMat);
    cabinShell.position.set(0, 1.08, -0.25);
    cabinShell.castShadow = true;
    car.add(cabinShell);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.44, 1.85), glassMat);
    glassBand.position.set(0, 1.06, -0.25);
    car.add(glassBand);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.06), glassMat);
    windshield.position.set(0, 1.05, 0.78);
    windshield.rotation.x = -0.55;
    car.add(windshield);

    [-0.65, 0.65].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headMat);
      hl.position.set(lx, 0.62, 1.98);
      car.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.06), tailMat);
      tl.position.set(lx, 0.65, -1.98);
      car.add(tl);
    });

    const indGeom = new THREE.BoxGeometry(0.14, 0.12, 0.08);
    const fl = new THREE.Mesh(indGeom, leftIndMat);
    fl.position.set(0.84, 0.62, 1.98);
    const rl = new THREE.Mesh(indGeom, leftIndMat);
    rl.position.set(0.84, 0.65, -1.98);
    const fr = new THREE.Mesh(indGeom, rightIndMat);
    fr.position.set(-0.84, 0.62, 1.98);
    const rr = new THREE.Mesh(indGeom, rightIndMat);
    rr.position.set(-0.84, 0.65, -1.98);
    car.add(fl, rl, fr, rr);

    const makeWheel = (wx: number, wz: number) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), wheelMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(tire, rim);
      wg.position.set(wx, 0.32, wz);
      car.add(wg);
      wheels.push(wg);
    };
    makeWheel(-0.92, 1.18);
    makeWheel(0.92, 1.18);
    makeWheel(-0.92, -1.18);
    makeWheel(0.92, -1.18);

    return { group: car, wheels, leftIndMat, rightIndMat };
  };

  const createCityLorry = (): {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    leftIndMat: THREE.MeshStandardMaterial;
    rightIndMat: THREE.MeshStandardMaterial;
  } => {
    const lorry = new THREE.Group();
    const wheels: THREE.Object3D[] = [];

    const cabMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.35, clearcoat: 0.6 });
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.75 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.1 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.3 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.5 });
    const leftIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0 });
    const rightIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0 });
    headLampMats.push(headMat);
    tailLampMats.push(tailMat);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.75, 1.7), cabMat);
    cab.position.set(0, 1.35, 1.85);
    cab.castShadow = true;
    lorry.add(cab);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 0.06), glassMat);
    wind.position.set(0, 1.75, 2.71);
    lorry.add(wind);

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 3.9), cargoMat);
    cargo.position.set(0, 1.45, -1.0);
    cargo.castShadow = true;
    lorry.add(cargo);

    [-0.78, 0.78].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.06), headMat);
      hl.position.set(lx, 0.85, 2.72);
      lorry.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), tailMat);
      tl.position.set(lx, 0.8, -2.96);
      lorry.add(tl);
    });

    const indGeom = new THREE.BoxGeometry(0.16, 0.14, 0.08);
    const fl = new THREE.Mesh(indGeom, leftIndMat);
    fl.position.set(0.98, 0.85, 2.72);
    const fr = new THREE.Mesh(indGeom, rightIndMat);
    fr.position.set(-0.98, 0.85, 2.72);
    lorry.add(fl, fr);

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    [
      [-1.05, 1.7],
      [1.05, 1.7],
      [-1.05, -1.8],
      [1.05, -1.8],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.42, wz);
      w.castShadow = true;
      lorry.add(w);
      wheels.push(w);
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 5.4), frameMat);
    chassis.position.set(0, 0.48, -0.2);
    lorry.add(chassis);

    return { group: lorry, wheels, leftIndMat, rightIndMat };
  };

  const createDeliveryVan = (
    cargoHex: number
  ): {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    leftIndMat: THREE.MeshStandardMaterial;
    rightIndMat: THREE.MeshStandardMaterial;
  } => {
    const van = new THREE.Group();
    const wheels: THREE.Object3D[] = [];

    const cabMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.34, clearcoat: 0.6 });
    const cargoMat = new THREE.MeshStandardMaterial({ color: cargoHex, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 0.3 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.5 });
    const leftIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0 });
    const rightIndMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0 });
    headLampMats.push(headMat);
    tailLampMats.push(tailMat);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.32, 1.32), cabMat);
    cab.position.set(0, 1.02, 1.24);
    cab.castShadow = true;
    van.add(cab);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.52, 0.05), glassMat);
    wind.position.set(0, 1.28, 1.91);
    van.add(wind);

    const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.36, 2.55), cargoMat);
    cargoBox.position.set(0, 1.18, -0.78);
    cargoBox.castShadow = true;
    van.add(cargoBox);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.2, 3.85), trimMat);
    chassis.position.set(0, 0.4, 0);
    van.add(chassis);

    [-0.58, 0.58].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), headMat);
      hl.position.set(lx, 0.64, 1.91);
      van.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), tailMat);
      tl.position.set(lx, 0.62, -2.07);
      van.add(tl);
    });

    const indGeom = new THREE.BoxGeometry(0.14, 0.12, 0.07);
    const fl = new THREE.Mesh(indGeom, leftIndMat);
    fl.position.set(0.76, 0.64, 1.91);
    const fr = new THREE.Mesh(indGeom, rightIndMat);
    fr.position.set(-0.76, 0.64, 1.91);
    van.add(fl, fr);

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
    [
      [-0.78, 1.22],
      [0.78, 1.22],
      [-0.78, -1.18],
      [0.78, -1.18],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      w.castShadow = true;
      van.add(w);
      wheels.push(w);
    });

    return { group: van, wheels, leftIndMat, rightIndMat };
  };

  const carColors = [0xf8fafc, 0xd97706, 0x2563eb, 0xdc2626, 0x475569, 0x0f766e];
  const bikeColors = [0xdc2626, 0x1d4ed8, 0x0f766e, 0xf59e0b];

  const vehicleSpecs: Array<{
    type: TrafficVehicle['type'];
    offset: number;
    lane: 'vertical' | 'horizontal';
    dir: 1 | -1;
    initAlongOffset: number;
  }> = [
    { type: 'auto', offset: 5.2, lane: 'vertical', dir: 1, initAlongOffset: -240 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: 1, initAlongOffset: -140 },
    { type: 'scooter', offset: 5.2, lane: 'vertical', dir: -1, initAlongOffset: -80 },
    { type: 'bus', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: 65 },
    { type: 'lorry', offset: 5.0, lane: 'vertical', dir: 1, initAlongOffset: 195 },
    { type: 'delivery_van', offset: 5.0, lane: 'vertical', dir: -1, initAlongOffset: 310 },
    { type: 'car', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: -260 },
    { type: 'bike', offset: 5.2, lane: 'horizontal', dir: -1, initAlongOffset: -120 },
    { type: 'school_bus', offset: 5.0, lane: 'horizontal', dir: 1, initAlongOffset: 150 },
    { type: 'auto', offset: 5.2, lane: 'horizontal', dir: -1, initAlongOffset: 290 },
    { type: 'bus', offset: 2.8, lane: 'vertical', dir: 1, initAlongOffset: -360 },
    { type: 'ambulance', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: -95 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: 1, initAlongOffset: 110 },
    { type: 'scooter', offset: 5.2, lane: 'vertical', dir: -1, initAlongOffset: 250 },
    { type: 'delivery_van', offset: 5.0, lane: 'horizontal', dir: 1, initAlongOffset: -330 },
    { type: 'auto', offset: 5.2, lane: 'horizontal', dir: -1, initAlongOffset: -180 },
    { type: 'bus', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: 90 },
    { type: 'bike', offset: 5.2, lane: 'horizontal', dir: -1, initAlongOffset: 220 },
    { type: 'school_bus', offset: 5.0, lane: 'vertical', dir: 1, initAlongOffset: -420 },
    { type: 'auto', offset: 5.2, lane: 'vertical', dir: -1, initAlongOffset: -200 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: 1, initAlongOffset: 75 },
    { type: 'lorry', offset: 5.0, lane: 'vertical', dir: -1, initAlongOffset: 380 },
    { type: 'car', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: -400 },
    { type: 'lorry', offset: 5.0, lane: 'horizontal', dir: -1, initAlongOffset: 360 },
    { type: 'delivery_van', offset: 5.0, lane: 'vertical', dir: 1, initAlongOffset: -300 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: 165 },
    { type: 'scooter', offset: 5.2, lane: 'horizontal', dir: 1, initAlongOffset: -70 },
    { type: 'auto', offset: 5.2, lane: 'horizontal', dir: 1, initAlongOffset: 410 },
    { type: 'bus', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: -470 },
    { type: 'car', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: -220 },
    { type: 'auto', offset: 5.2, lane: 'vertical', dir: -1, initAlongOffset: 440 },
    { type: 'car', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: 55 },
    { type: 'bike', offset: 5.2, lane: 'vertical', dir: -1, initAlongOffset: -335 },
    // Heavy / Peak Rush Additional Tamil Nadu Fleet (34..66)
    { type: 'car', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: -275 },
    { type: 'ambulance', offset: 2.8, lane: 'vertical', dir: 1, initAlongOffset: -105 },
    { type: 'scooter', offset: 5.2, lane: 'vertical', dir: 1, initAlongOffset: 85 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: 280 },
    { type: 'delivery_van', offset: 5.0, lane: 'vertical', dir: 1, initAlongOffset: 485 },
    { type: 'auto', offset: 5.2, lane: 'horizontal', dir: -1, initAlongOffset: -350 },
    { type: 'bus', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: -155 },
    { type: 'car', offset: 2.8, lane: 'horizontal', dir: -1, initAlongOffset: 270 },
    { type: 'lorry', offset: 5.0, lane: 'vertical', dir: 1, initAlongOffset: -450 },
    { type: 'bike', offset: 5.2, lane: 'vertical', dir: 1, initAlongOffset: -170 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: 45 },
    { type: 'auto', offset: 5.2, lane: 'vertical', dir: 1, initAlongOffset: 340 },
    { type: 'scooter', offset: 5.2, lane: 'horizontal', dir: -1, initAlongOffset: -460 },
    { type: 'lorry', offset: 5.0, lane: 'horizontal', dir: 1, initAlongOffset: -245 },
    { type: 'delivery_van', offset: 5.0, lane: 'horizontal', dir: -1, initAlongOffset: 120 },
    { type: 'car', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: 330 },
    { type: 'bike', offset: 5.2, lane: 'vertical', dir: 1, initAlongOffset: -385 },
    { type: 'school_bus', offset: 5.0, lane: 'vertical', dir: -1, initAlongOffset: -60 },
    { type: 'auto', offset: 5.2, lane: 'vertical', dir: 1, initAlongOffset: 215 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: 395 },
    { type: 'auto', offset: 5.2, lane: 'horizontal', dir: 1, initAlongOffset: -375 },
    { type: 'bus', offset: 2.8, lane: 'horizontal', dir: -1, initAlongOffset: -35 },
    { type: 'scooter', offset: 5.2, lane: 'horizontal', dir: 1, initAlongOffset: 440 },
    { type: 'lorry', offset: 5.0, lane: 'vertical', dir: -1, initAlongOffset: -495 },
    { type: 'auto', offset: 5.2, lane: 'vertical', dir: 1, initAlongOffset: -65 },
    { type: 'car', offset: 2.8, lane: 'vertical', dir: -1, initAlongOffset: 175 },
    { type: 'car', offset: 2.8, lane: 'horizontal', dir: 1, initAlongOffset: -295 },
    { type: 'bike', offset: 5.2, lane: 'horizontal', dir: -1, initAlongOffset: -90 },
    { type: 'lorry', offset: 5.0, lane: 'horizontal', dir: 1, initAlongOffset: 250 },
    { type: 'bike', offset: 5.2, lane: 'vertical', dir: -1, initAlongOffset: -315 },
    { type: 'bus', offset: 2.8, lane: 'vertical', dir: 1, initAlongOffset: 135 },
    { type: 'auto', offset: 5.2, lane: 'vertical', dir: -1, initAlongOffset: 355 },
    { type: 'lorry', offset: 5.0, lane: 'horizontal', dir: 1, initAlongOffset: -415 },
  ];

  const pickNextTurn = (): 'straight' | 'left' | 'right' | 'uturn' => {
    const r = Math.random();
    if (r < 0.54) return 'straight';
    if (r < 0.76) return 'left';
    if (r < 0.94) return 'right';
    return 'uturn';
  };

  const minZLoop = ROAD_NETWORK.gridMinZ + 35;
  const maxZLoop = ROAD_NETWORK.gridMaxZ - 35;
  const minXLoop = ROAD_NETWORK.gridMinX + 35;
  const maxXLoop = ROAD_NETWORK.gridMaxX - 35;

  const sampleCorridorPoint = (corridorId: string, targetDist: number) => {
    const samples = getCorridorSamples(corridorId);
    if (samples.length < 2) return null;
    const totalLength = samples[samples.length - 1].distFromStart || 1;
    const d = Math.max(0, Math.min(totalLength, targetDist));
    let lo = 0;
    let hi = samples.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].distFromStart <= d) lo = mid;
      else hi = mid - 1;
    }
    const a = samples[lo];
    const b = samples[lo + 1];
    const span = Math.max(1e-4, b.distFromStart - a.distFromStart);
    const t = Math.max(0, Math.min(1, (d - a.distFromStart) / span));
    const tx = a.tx + (b.tx - a.tx) * t;
    const tz = a.tz + (b.tz - a.tz) * t;
    const tLen = Math.hypot(tx, tz) || 1;
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      tx: tx / tLen,
      tz: tz / tLen,
      totalLength,
    };
  };

  const findNearestRoadCoord = (target: number, candidates: readonly number[]): number => {
    let best = candidates[0];
    let bestDist = Math.abs(target - best);
    for (let i = 1; i < candidates.length; i++) {
      const d = Math.abs(target - candidates[i]);
      if (d < bestDist) {
        bestDist = d;
        best = candidates[i];
      }
    }
    return best;
  };

  const nearbyVerticalPool: number[] = [];
  const nearbyHorizontalPool: number[] = [];

  const repositionVehicleIntoBubble = (
    veh: TrafficVehicle,
    selfIdx: number,
    busX: number,
    busZ: number,
    busHeading: number,
    viewRadius: number
  ) => {
    const outerRadius = Math.max(460, viewRadius + 160);
    const minRing = 155;
    const maxRing = Math.max(minRing + 180, outerRadius);

    const insideInnerGrid =
      busX >= ROAD_NETWORK.gridMinX - 350 &&
      busX <= ROAD_NETWORK.gridMaxX + 350 &&
      busZ >= ROAD_NETWORK.gridMinZ - 350 &&
      busZ <= ROAD_NETWORK.gridMaxZ + 350;

    nearbyVerticalPool.length = 0;
    nearbyHorizontalPool.length = 0;
    if (insideInnerGrid) {
      if (busZ >= ROAD_NETWORK.gridMinZ - 250 && busZ <= ROAD_NETWORK.gridMaxZ + 250) {
        for (const vx of ROAD_NETWORK.verticalX) {
          if (Math.abs(vx - busX) <= outerRadius) nearbyVerticalPool.push(vx);
        }
      }
      if (busX >= ROAD_NETWORK.gridMinX - 250 && busX <= ROAD_NETWORK.gridMaxX + 250) {
        for (const hz of ROAD_NETWORK.horizontalZ) {
          if (Math.abs(hz - busZ) <= outerRadius) nearbyHorizontalPool.push(hz);
        }
      }
    }

    const nearestCorridor = getNearestHighwayCorridor(busX, busZ, outerRadius);
    const busFx = Math.sin(busHeading);
    const busFz = Math.cos(busHeading);

    const preferCorridor =
      !!nearestCorridor &&
      ((nearbyVerticalPool.length === 0 && nearbyHorizontalPool.length === 0) || Math.random() < 0.72);

    if (preferCorridor && nearestCorridor) {
      const corr = nearestCorridor.corridor;
      const totalLen = nearestCorridor.totalLength;
      const alongSign = busFx * nearestCorridor.tx + busFz * nearestCorridor.tz >= 0 ? 1 : -1;

      for (let attempt = 0; attempt < 6; attempt++) {
        const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
        const signBias = attempt < 4 ? alongSign : (Math.random() < 0.5 ? 1 : -1);
        const span = minRing + Math.random() * (maxRing - minRing);
        const candDist = Math.max(25, Math.min(totalLen - 25, nearestCorridor.distFromStart + signBias * span));
        const sampled = sampleCorridorPoint(corr.id, candDist);
        if (!sampled) break;

        const ux = dir * sampled.tx;
        const uz = dir * sampled.tz;
        const laneOff = corr.width <= 15 ? Math.min(3.4, Math.max(2.4, veh.baseLaneOffset * 0.65)) : veh.baseLaneOffset;
        const candX = sampled.x + uz * laneOff;
        const candZ = sampled.z - ux * laneOff;

        const bdx = candX - busX;
        const bdz = candZ - busZ;
        if (bdx * bdx + bdz * bdz < 36 * 36) continue;

        let crowded = false;
        for (let j = 0; j < activeLimit; j++) {
          if (j === selfIdx) continue;
          const other = vehicles[j];
          const odx = candX - other.x;
          const odz = candZ - other.z;
          if (odx * odx + odz * odz < 24 * 24) {
            crowded = true;
            break;
          }
        }
        if (crowded && attempt < 5) continue;

        veh.corridorId = corr.id;
        veh.corridorDist = candDist;
        veh.direction = dir;
        veh.laneOffset = laneOff;
        veh.targetLaneOffset = laneOff;
        veh.x = candX;
        veh.z = candZ;
        veh.heading = Math.atan2(ux, uz);
        veh.turnPhase = null;
        veh.plannedTurn = 'straight';
        veh.lastDecisionCoord = -999999;
        veh.y = getDrivableSurfaceInfo(veh.x, veh.z, undefined).y;
        veh.mesh.position.set(veh.x - renderOriginX, veh.y, veh.z - renderOriginZ);
        veh.mesh.rotation.y = veh.heading;
        return;
      }
    }

    // Inner Coimbatore grid street placement (strictly bounded within inner grid)
    if (!insideInnerGrid || (nearbyVerticalPool.length === 0 && nearbyHorizontalPool.length === 0)) {
      return;
    }

    for (let attempt = 0; attempt < 6; attempt++) {
      let useVertical = veh.lane === 'vertical';
      if (useVertical && nearbyVerticalPool.length === 0 && nearbyHorizontalPool.length > 0) {
        useVertical = false;
      } else if (!useVertical && nearbyHorizontalPool.length === 0 && nearbyVerticalPool.length > 0) {
        useVertical = true;
      }

      const roadCoord = useVertical
        ? nearbyVerticalPool.length > 0
          ? nearbyVerticalPool[Math.floor(Math.random() * nearbyVerticalPool.length)]
          : findNearestRoadCoord(busX, ROAD_NETWORK.verticalX)
        : nearbyHorizontalPool.length > 0
        ? nearbyHorizontalPool[Math.floor(Math.random() * nearbyHorizontalPool.length)]
        : findNearestRoadCoord(busZ, ROAD_NETWORK.horizontalZ);

      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const signBias =
        attempt < 4
          ? useVertical
            ? busFz >= 0
              ? 1
              : -1
            : busFx >= 0
            ? 1
            : -1
          : Math.random() < 0.5
          ? 1
          : -1;
      const span = minRing + Math.random() * (maxRing - minRing);

      let candX: number;
      let candZ: number;
      if (useVertical) {
        candX = getLanePosition('vertical', roadCoord, dir, veh.laneOffset);
        const baseZ = Math.abs(roadCoord - busX) <= maxRing ? busZ : Math.max(minZLoop, Math.min(maxZLoop, busZ));
        candZ = Math.max(minZLoop, Math.min(maxZLoop, baseZ + signBias * span));
      } else {
        candZ = getLanePosition('horizontal', roadCoord, dir, veh.laneOffset);
        const baseX = Math.abs(roadCoord - busZ) <= maxRing ? busX : Math.max(minXLoop, Math.min(maxXLoop, busX));
        candX = Math.max(minXLoop, Math.min(maxXLoop, baseX + signBias * span));
      }

      const bdx = candX - busX;
      const bdz = candZ - busZ;
      if (bdx * bdx + bdz * bdz < 36 * 36) continue;

      let crowded = false;
      for (let j = 0; j < activeLimit; j++) {
        if (j === selfIdx) continue;
        const other = vehicles[j];
        const odx = candX - other.x;
        const odz = candZ - other.z;
        if (odx * odx + odz * odz < 24 * 24) {
          crowded = true;
          break;
        }
      }
      if (crowded && attempt < 5) continue;

      veh.corridorId = undefined;
      veh.corridorDist = undefined;
      veh.lane = useVertical ? 'vertical' : 'horizontal';
      veh.roadCoord = roadCoord;
      veh.direction = dir;
      veh.x = candX;
      veh.z = candZ;
      veh.heading =
        veh.lane === 'vertical'
          ? dir === 1
            ? 0
            : Math.PI
          : dir === 1
          ? Math.PI / 2
          : -Math.PI / 2;
      veh.turnPhase = null;
      veh.plannedTurn = pickNextTurn();
      veh.lastDecisionCoord = -999999;
      veh.y = getTerrainHeight(veh.x, veh.z);
      veh.mesh.position.set(veh.x - renderOriginX, veh.y, veh.z - renderOriginZ);
      veh.mesh.rotation.y = veh.heading;
      return;
    }
  };

  // Seed initial traffic bubble around Gandhipuram Coimbatore (-14400, -9900)
  const initSpawnX = -14400;
  const initSpawnZ = -9900;
  const initHorizZ = -15600;

  vehicleSpecs.forEach((cfg, idx) => {
    let mesh: THREE.Group;
    let wheels: THREE.Object3D[] = [];
    let leftIndMat: THREE.MeshStandardMaterial | undefined;
    let rightIndMat: THREE.MeshStandardMaterial | undefined;
    let beaconRed: THREE.MeshStandardMaterial | undefined;
    let beaconBlue: THREE.MeshStandardMaterial | undefined;

    if (cfg.type === 'auto') {
      mesh = createAutoRickshaw();
    } else if (cfg.type === 'bike') {
      const built = createMotorbike(bikeColors[idx % bikeColors.length]);
      mesh = built.group;
      wheels = built.wheels;
    } else if (cfg.type === 'scooter') {
      const built = createScooter(bikeColors[idx % bikeColors.length]);
      mesh = built.group;
      wheels = built.wheels;
    } else if (cfg.type === 'lorry') {
      const built = createCityLorry();
      mesh = built.group;
      wheels = built.wheels;
      leftIndMat = built.leftIndMat;
      rightIndMat = built.rightIndMat;
    } else if (cfg.type === 'delivery_van') {
      const vanColors = [0x1d4ed8, 0x0f766e, 0xd97706, 0x334155];
      const built = createDeliveryVan(vanColors[idx % vanColors.length]);
      mesh = built.group;
      wheels = built.wheels;
      leftIndMat = built.leftIndMat;
      rightIndMat = built.rightIndMat;
    } else if (cfg.type === 'bus') {
      const built = createAiBus(idx % 2 === 0 ? 0x0284c7 : 0x1e3a8a, 0xf8fafc);
      mesh = built.group;
      wheels = built.wheels;
    } else if (cfg.type === 'school_bus') {
      const built = createSchoolBus();
      mesh = built.group;
      wheels = built.wheels;
    } else if (cfg.type === 'ambulance') {
      const built = createAmbulance();
      mesh = built.group;
      wheels = built.wheels;
      beaconRed = built.redBeacon;
      beaconBlue = built.blueBeacon;
    } else {
      const built = createCityCar(carColors[idx % carColors.length]);
      mesh = built.group;
      wheels = built.wheels;
      leftIndMat = built.leftIndMat;
      rightIndMat = built.rightIndMat;
    }

    const roadCoord = cfg.lane === 'vertical' ? initSpawnX : initHorizZ;
    const x =
      cfg.lane === 'vertical'
        ? getLanePosition('vertical', roadCoord, cfg.dir, cfg.offset)
        : initSpawnX + cfg.initAlongOffset;
    const z =
      cfg.lane === 'horizontal'
        ? getLanePosition('horizontal', roadCoord, cfg.dir, cfg.offset)
        : initSpawnZ + cfg.initAlongOffset;
    const initY = getTerrainHeight(x, z);
    mesh.position.set(x, initY, z);

    const heading =
      cfg.lane === 'vertical'
        ? cfg.dir === 1
          ? 0
          : Math.PI
        : cfg.dir === 1
        ? Math.PI / 2
        : -Math.PI / 2;
    mesh.rotation.y = heading;
    mesh.visible = idx < activeLimit;
    scene.add(mesh);

    const baseTargetSpeed =
      cfg.type === 'lorry' || cfg.type === 'school_bus'
        ? 10.2
        : cfg.type === 'delivery_van'
        ? 12.2
        : cfg.type === 'ambulance'
        ? 19.5
        : cfg.type === 'bus'
        ? 13.0
        : cfg.type === 'bike' || cfg.type === 'scooter'
        ? 14.0
        : 12.0 + Math.random() * 6;

    vehicles.push({
      mesh,
      type: cfg.type,
      x,
      y: initY,
      z,
      speed: cfg.type === 'bike' || cfg.type === 'scooter' ? 13 : 10 + Math.random() * 5,
      baseTargetSpeed,
      targetSpeed: baseTargetSpeed * speedMult,
      heading,
      lane: cfg.lane,
      roadCoord,
      laneOffset: cfg.offset,
      baseLaneOffset: cfg.offset,
      targetLaneOffset: cfg.offset,
      direction: cfg.dir,
      boundsRadius:
        cfg.type === 'bike' || cfg.type === 'scooter'
          ? 1.05
          : cfg.type === 'auto'
          ? 1.55
          : cfg.type === 'lorry'
          ? 2.8
          : cfg.type === 'bus' || cfg.type === 'school_bus'
          ? 3.7
          : 2.15,
      massKg: VEHICLE_MASS_KG[cfg.type],
      hitCooldown: 0,
      hazardTimer: 0,
      hornYieldTimer: 0,
      ackFlashTimer: 0,
      wheels,
      leftIndMat,
      rightIndMat,
      beaconRed,
      beaconBlue,
      turnPhase: null,
      plannedTurn: pickNextTurn(),
      lastDecisionCoord: -999999,
    });
  });

  const buildIntersectionTurn = (
    veh: TrafficVehicle,
    ix: number,
    iz: number,
    turn: 'left' | 'right' | 'uturn'
  ): TurnPhase | null => {
    const off = veh.laneOffset;
    if (veh.lane === 'vertical') {
      if (turn === 'uturn') {
        const exitX = getLanePosition('vertical', ix, (veh.direction === 1 ? -1 : 1) as 1 | -1, off);
        return {
          p0x: veh.x,
          p0z: veh.z,
          p1x: ix,
          p1z: iz,
          p2x: exitX,
          p2z: veh.z,
          t: 0,
          duration: 1.7,
          nextLane: 'vertical',
          nextDir: (veh.direction === 1 ? -1 : 1) as 1 | -1,
          nextRoadCoord: ix,
          signalSide: 'right',
        };
      }
      const nextDir: 1 | -1 =
        turn === 'left'
          ? (veh.direction === 1 ? 1 : -1)
          : (veh.direction === 1 ? -1 : 1);
      const exitX = ix + nextDir * 12;
      const exitZ = getLanePosition('horizontal', iz, nextDir, off);
      return {
        p0x: veh.x,
        p0z: veh.z,
        p1x: veh.x,
        p1z: exitZ,
        p2x: exitX,
        p2z: exitZ,
        t: 0,
        duration: turn === 'left' ? 1.15 : 1.55,
        nextLane: 'horizontal',
        nextDir,
        nextRoadCoord: iz,
        signalSide: turn,
      };
    } else {
      if (turn === 'uturn') {
        const exitZ = getLanePosition('horizontal', iz, (veh.direction === 1 ? -1 : 1) as 1 | -1, off);
        return {
          p0x: veh.x,
          p0z: veh.z,
          p1x: ix,
          p1z: iz,
          p2x: veh.x,
          p2z: exitZ,
          t: 0,
          duration: 1.7,
          nextLane: 'horizontal',
          nextDir: (veh.direction === 1 ? -1 : 1) as 1 | -1,
          nextRoadCoord: iz,
          signalSide: 'right',
        };
      }
      const nextDir: 1 | -1 =
        turn === 'left'
          ? (veh.direction === 1 ? -1 : 1)
          : (veh.direction === 1 ? 1 : -1);
      const exitX = getLanePosition('vertical', ix, nextDir, off);
      const exitZ = iz + nextDir * 12;
      return {
        p0x: veh.x,
        p0z: veh.z,
        p1x: exitX,
        p1z: veh.z,
        p2x: exitX,
        p2z: exitZ,
        t: 0,
        duration: turn === 'left' ? 1.15 : 1.55,
        nextLane: 'vertical',
        nextDir,
        nextRoadCoord: ix,
        signalSide: turn,
      };
    }
  };

  return {
    vehicles,
    getActiveVehicles: () => vehicles.slice(0, activeLimit),
    setTrafficSettings: (
      density: TrafficDensity,
      speedMode: TrafficSpeedMode,
      busX?: number,
      busZ?: number
    ) => {
      const prevLimit = activeLimit;
      activeLimit = Math.min(vehicles.length, TRAFFIC_DENSITY_COUNTS[density] ?? 33);
      speedMult = TRAFFIC_SPEED_MULTS[speedMode] ?? 1.0;

      for (let idx = 0; idx < vehicles.length; idx++) {
        const veh = vehicles[idx];
        veh.targetSpeed = veh.baseTargetSpeed * speedMult;
        if (idx >= activeLimit) {
          veh.mesh.visible = false;
          veh.turnPhase = null;
        } else {
          if (busX !== undefined && busZ !== undefined) {
            const dx = veh.x - busX;
            const dz = veh.z - busZ;
            const dSq = dx * dx + dz * dz;
            if (idx >= prevLimit && (dSq < 28 * 28 || dSq > 720 * 720)) {
              repositionVehicleIntoBubble(veh, idx, busX, busZ, 0, 420);
            }
          }
          veh.mesh.visible = true;
        }
      }
    },
    updateTraffic: (
      delta: number,
      busX: number,
      busZ: number,
      busHeading: number = 0,
      timeSec: number = 0,
      viewRadius: number = 420,
      busY?: number
    ): TrafficCollisionResult => {
      let collided = false;
      let hitVeh: TrafficVehicle | undefined;
      let hitWorldX: number | undefined;
      let hitWorldZ: number | undefined;
      let targetVelX: number | undefined;
      let targetVelZ: number | undefined;
      let targetMassKg: number | undefined;

      if (activeLimit <= 0) {
        return { collided: false, vehicle: undefined };
      }

      const blinkOn = Math.sin(timeSec * 8.5) > 0;
      const busSin = Math.sin(busHeading);
      const busCos = Math.cos(busHeading);
      const busSpineOffsets = [3.1, 0, -2.9];
      const recycleRadius = Math.max(580, viewRadius + 240);
      const recycleRadiusSq = recycleRadius * recycleRadius;
      const visibleRadiusSq = (viewRadius + 90) * (viewRadius + 90);

      for (let selfIdx = 0; selfIdx < activeLimit; selfIdx++) {
        const veh = vehicles[selfIdx];
        if (veh.hitCooldown > 0) veh.hitCooldown = Math.max(0, veh.hitCooldown - delta);
        if (veh.hazardTimer > 0) veh.hazardTimer = Math.max(0, veh.hazardTimer - delta);
        if (veh.hornYieldTimer > 0) veh.hornYieldTimer = Math.max(0, veh.hornYieldTimer - delta);
        if (veh.ackFlashTimer > 0) veh.ackFlashTimer = Math.max(0, veh.ackFlashTimer - delta);

        const centerDx = busX - veh.x;
        const centerDz = busZ - veh.z;
        const centerDistSq = centerDx * centerDx + centerDz * centerDz;

        // Recycle vehicles that drift outside the active highway bubble back ahead/around the bus
        if (centerDistSq > recycleRadiusSq) {
          repositionVehicleIntoBubble(veh, selfIdx, busX, busZ, busHeading, viewRadius);
          continue;
        }

        let minBusDistSq = centerDistSq;
        let nearestSpineDx = centerDx;
        let nearestSpineDz = centerDz;
        let nearestSpineX = busX;
        let nearestSpineZ = busZ;
        const sameVerticalLevel = busY === undefined || Math.abs(busY - veh.y) < 3.4;
        if (centerDistSq < 36 * 36 && sameVerticalLevel) {
          minBusDistSq = Infinity;
          for (let sIdx = 0; sIdx < 3; sIdx++) {
            const off = busSpineOffsets[sIdx];
            const bx = busX + busSin * off;
            const bz = busZ + busCos * off;
            const ddx = bx - veh.x;
            const ddz = bz - veh.z;
            const dSq = ddx * ddx + ddz * ddz;
            if (dSq < minBusDistSq) {
              minBusDistSq = dSq;
              nearestSpineDx = ddx;
              nearestSpineDz = ddz;
              nearestSpineX = bx;
              nearestSpineZ = bz;
            }
          }
          const hitThresh = veh.boundsRadius + 1.25;
          if (minBusDistSq < hitThresh * hitThresh) {
            collided = true;
            if (!hitVeh) {
              hitVeh = veh;
              hitWorldX = (nearestSpineX + veh.x) * 0.5;
              hitWorldZ = (nearestSpineZ + veh.z) * 0.5;
              targetVelX = Math.sin(veh.heading) * veh.speed;
              targetVelZ = Math.cos(veh.heading) * veh.speed;
              targetMassKg = veh.massKg;
            }
            if (veh.hitCooldown <= 0) {
              veh.hitCooldown = 1.6;
              veh.hazardTimer = 4.5;
              veh.speed *= 0.15;
            }
          }
        }

        const fx = Math.sin(veh.heading);
        const fz = Math.cos(veh.heading);
        let mustStop = false;
        let mustSlow = false;
        let desiredOffset = veh.baseLaneOffset;
        let shiftingLane = false;

        if (sameVerticalLevel && minBusDistSq < 225) {
          const forwardBus = nearestSpineDx * fx + nearestSpineDz * fz;
          const lateralBus = Math.abs(nearestSpineDx * fz - nearestSpineDz * fx);
          if (forwardBus > 0 && forwardBus < 14 && lateralBus < 2.9) {
            mustStop = forwardBus < 7.0;
            mustSlow = true;
          }
        }

        veh.busStopCooldown = Math.max(0, (veh.busStopCooldown ?? 0) - delta);
        for (let sIdx = 0; sIdx < BUS_STOPS.length; sIdx++) {
          const st = BUS_STOPS[sIdx];
          const dxS = veh.x - st.x;
          const dzS = veh.z - st.z;
          if (Math.abs(dxS) < 28 && Math.abs(dzS) < 28) {
            const distSqS = dxS * dxS + dzS * dzS;
            if (distSqS < 784) {
              mustSlow = true;
              if (
                (veh.type === 'bus' || veh.type === 'school_bus') &&
                distSqS < 256 &&
                (veh.busStopCooldown ?? 0) <= 0 &&
                (veh.busStopDwellTimer ?? 0) <= 0
              ) {
                veh.busStopDwellTimer = 3.2;
                veh.busStopCooldown = 32;
              }
              break;
            }
          }
        }
        if ((veh.busStopDwellTimer ?? 0) > 0) {
          veh.busStopDwellTimer = Math.max(0, (veh.busStopDwellTimer ?? 0) - delta);
          mustStop = true;
        }

        // Slow near highway roadworks, school zones, flood zones & obey animated level crossing barrier gates
        for (let fIdx = 0; fIdx < HIGHWAY_FACILITIES.length; fIdx++) {
          const fac = HIGHWAY_FACILITIES[fIdx];
          if (
            fac.type !== 'construction' &&
            fac.type !== 'rail_crossing' &&
            fac.type !== 'school_zone' &&
            fac.type !== 'flood_zone'
          ) {
            continue;
          }
          const dxF = fac.x - veh.x;
          const dzF = fac.z - veh.z;
          if (Math.abs(dxF) > 42 || Math.abs(dzF) > 42) continue;
          const distSqF = dxF * dxF + dzF * dzF;
          if ((fac.type === 'construction' || fac.type === 'school_zone') && distSqF < 1296) {
            mustSlow = true;
          } else if (fac.type === 'flood_zone' && floodCautionActive && distSqF < 1444) {
            mustSlow = true;
          } else if (fac.type === 'rail_crossing' && distSqF < 2116) {
            const railState = getRailCrossingState(fac.id, timeSec);
            if (railState.phase !== 'open') {
              const fwdR = dxF * fx + dzF * fz;
              if (fwdR > 2 && fwdR < 42) {
                mustStop = true;
                mustSlow = true;
              }
            }
          }
        }

        let slowLeadAhead = false;
        let innerLaneBlocked = false;
        let yieldingToAmbulance = false;

        for (let j = 0; j < activeLimit; j++) {
          if (j === selfIdx) continue;
          const other = vehicles[j];
          const dxO = other.x - veh.x;
          const dzO = other.z - veh.z;
          const dSq = dxO * dxO + dzO * dzO;
          if (dSq < 625 && Math.abs(other.y - veh.y) < 3.4) {
            const fwdO = dxO * fx + dzO * fz;
            const latO = Math.abs(dxO * fz - dzO * fx);
            if (fwdO > 0 && fwdO < 13.5 && latO < 2.2) {
              mustStop = fwdO < 7.4;
              mustSlow = true;
            }
            if (
              other.lane === veh.lane &&
              other.direction === veh.direction &&
              other.roadCoord === veh.roadCoord
            ) {
              // Fast vehicles detect slow lorry/auto/school_bus ahead in kerb lane to overtake via inner lane
              if (
                fwdO > 8 &&
                fwdO < 23 &&
                Math.abs(other.laneOffset - veh.laneOffset) < 1.35 &&
                other.speed < veh.targetSpeed - 1.5
              ) {
                slowLeadAhead = true;
              }
              if (other.laneOffset < 3.6 && fwdO > -14 && fwdO < 18) {
                innerLaneBlocked = true;
              }
              // Yield to oncoming-from-behind 108 Ambulance by pulling onto outer kerb lane
              if (other.type === 'ambulance' && fwdO < 0 && fwdO > -32) {
                yieldingToAmbulance = true;
              }
            }
          }
        }

        const activeCorrSpec = veh.corridorId
          ? HIGHWAY_CORRIDORS.find((c) => c.id === veh.corridorId)
          : undefined;
        const canOvertakeHere = activeCorrSpec
          ? Boolean(activeCorrSpec.divided && !activeCorrSpec.noOvertaking && activeCorrSpec.zone !== 'hill')
          : true;

        if (yieldingToAmbulance) {
          desiredOffset = activeCorrSpec && activeCorrSpec.width <= 15 ? 3.5 : 5.4;
          shiftingLane = Math.abs(veh.laneOffset - desiredOffset) > 0.2;
        } else if (veh.hornYieldTimer > 0 && veh.type !== 'ambulance') {
          const maxShoulder = activeCorrSpec && activeCorrSpec.width <= 15 ? 4.0 : 5.4;
          desiredOffset = Math.min(maxShoulder, veh.baseLaneOffset + 1.15);
          shiftingLane = Math.abs(veh.laneOffset - desiredOffset) > 0.16;
        } else if (
          canOvertakeHere &&
          slowLeadAhead &&
          !innerLaneBlocked &&
          (veh.type === 'car' || veh.type === 'bus' || veh.type === 'ambulance')
        ) {
          desiredOffset = 2.7;
          shiftingLane = Math.abs(veh.laneOffset - desiredOffset) > 0.2;
        }
        veh.targetLaneOffset = desiredOffset;

        const isVisible = minBusDistSq <= visibleRadiusSq;

        if (isVisible && veh.beaconRed && veh.beaconBlue) {
          const sirenFlash = Math.sin(timeSec * 14) > 0;
          veh.beaconRed.emissiveIntensity = sirenFlash ? 3.2 : 0.25;
          veh.beaconBlue.emissiveIntensity = sirenFlash ? 0.25 : 3.2;
        }

        if (veh.turnPhase) {
          const tp = veh.turnPhase;
          const speedScale = mustStop ? 0 : mustSlow ? 0.45 : Math.max(0.45, veh.speed / 10);
          tp.t += (delta * speedScale) / tp.duration;

          if (tp.t >= 1) {
            veh.x = tp.p2x;
            veh.z = tp.p2z;
            veh.lane = tp.nextLane;
            veh.direction = tp.nextDir;
            veh.roadCoord = tp.nextRoadCoord;
            veh.heading =
              veh.lane === 'vertical'
                ? veh.direction === 1
                  ? 0
                  : Math.PI
                : veh.direction === 1
                ? Math.PI / 2
                : -Math.PI / 2;
            veh.turnPhase = null;
            veh.plannedTurn = pickNextTurn();
          } else {
            const u = 1 - tp.t;
            veh.x = u * u * tp.p0x + 2 * u * tp.t * tp.p1x + tp.t * tp.t * tp.p2x;
            veh.z = u * u * tp.p0z + 2 * u * tp.t * tp.p1z + tp.t * tp.t * tp.p2z;
            const dxdt = 2 * u * (tp.p1x - tp.p0x) + 2 * tp.t * (tp.p2x - tp.p1x);
            const dzdt = 2 * u * (tp.p1z - tp.p0z) + 2 * tp.t * (tp.p2z - tp.p1z);
            veh.heading = Math.atan2(dxdt, dzdt);
          }

          if (isVisible) {
            if (veh.leftIndMat) {
              veh.leftIndMat.emissiveIntensity = tp.signalSide === 'left' && blinkOn ? 2.8 : 0;
            }
            if (veh.rightIndMat) {
              veh.rightIndMat.emissiveIntensity = tp.signalSide === 'right' && blinkOn ? 2.8 : 0;
            }
          }
        } else if (veh.corridorId) {
          if (isVisible) {
            const hazardFlash = (veh.hazardTimer > 0 || veh.ackFlashTimer > 0) && blinkOn;
            if (veh.leftIndMat) veh.leftIndMat.emissiveIntensity = hazardFlash ? 2.6 : 0;
            if (veh.rightIndMat) veh.rightIndMat.emissiveIntensity = veh.hazardTimer > 0 && blinkOn ? 2.6 : 0;
          }

          const corrSpec = activeCorrSpec;
          const catScale =
            corrSpec?.roadCategory === 'nh_expressway'
              ? 0.96
              : corrSpec?.roadCategory === 'bypass'
              ? 0.93
              : corrSpec?.roadCategory === 'nh_4lane'
              ? 0.9
              : corrSpec?.roadCategory === 'ghat_mountain'
              ? 0.78
              : corrSpec?.roadCategory === 'village'
              ? 0.82
              : 0.86;
          const corrSpeedCap = corrSpec
            ? Math.min(veh.targetSpeed * timeOfDayTrafficMult, (corrSpec.speedLimitKmh / 3.6) * catScale)
            : veh.targetSpeed * timeOfDayTrafficMult;
          const nearRoundaboutSlow = corrSpec
            ? corrSpec.points.some((pt) => pt.isRoundabout && Math.hypot(veh.x - pt.x, veh.z - pt.z) < (pt.roundaboutRadius ?? 32) + 28)
            : false;
          if (mustStop || veh.hazardTimer > 2.8) {
            veh.speed = Math.max(0, veh.speed - 22 * delta);
          } else if (mustSlow || nearRoundaboutSlow || veh.hazardTimer > 0) {
            veh.speed = Math.max(3, veh.speed - 10 * delta);
          } else {
            veh.speed += (corrSpeedCap - veh.speed) * 0.9 * delta;
          }
          veh.laneOffset += (veh.targetLaneOffset - veh.laneOffset) * Math.min(1, delta * 2.6);

          const nextDist = (veh.corridorDist ?? 0) + veh.direction * veh.speed * delta;
          const sampled = sampleCorridorPoint(veh.corridorId, nextDist);
          if (!sampled || nextDist < 12 || nextDist > sampled.totalLength - 12) {
            repositionVehicleIntoBubble(veh, selfIdx, busX, busZ, busHeading, viewRadius);
            continue;
          }
          veh.corridorDist = nextDist;
          const ux = veh.direction * sampled.tx;
          const uz = veh.direction * sampled.tz;
          const clampedOff = corrSpec && corrSpec.width <= 15 ? Math.min(3.5, veh.laneOffset) : veh.laneOffset;
          veh.x = sampled.x + uz * clampedOff;
          veh.z = sampled.z - ux * clampedOff;
          veh.heading = Math.atan2(ux, uz);
        } else {
          const axisPos = veh.lane === 'vertical' ? veh.z : veh.x;
          const crossCoords = veh.lane === 'vertical' ? ROAD_NETWORK.horizontalZ : ROAD_NETWORK.verticalX;
          let approachingSignalStop = false;
          let approachingIndicator: 'left' | 'right' | null = null;

          for (let cIdx = 0; cIdx < crossCoords.length; cIdx++) {
            const cCoord = crossCoords[cIdx];
            const distToCenter = (cCoord - axisPos) * veh.direction;
            if (distToCenter > 10 && distToCenter < 24) {
              const ix = veh.lane === 'vertical' ? veh.roadCoord : cCoord;
              const iz = veh.lane === 'vertical' ? cCoord : veh.roadCoord;
              const sig = getSignalState(ix, iz, timeSec);
              const myLight = veh.lane === 'vertical' ? sig.ns : sig.ew;

              if (myLight === 'red' || (myLight === 'amber' && distToCenter > 13.5)) {
                approachingSignalStop = true;
              }
              if (veh.plannedTurn === 'left') approachingIndicator = 'left';
              else if (veh.plannedTurn === 'right' || veh.plannedTurn === 'uturn') approachingIndicator = 'right';
            }

            if (distToCenter > 9.5 && distToCenter < 12.5 && veh.lastDecisionCoord !== cCoord) {
              veh.lastDecisionCoord = cCoord;
              const ix = veh.lane === 'vertical' ? veh.roadCoord : cCoord;
              const iz = veh.lane === 'vertical' ? cCoord : veh.roadCoord;
              const sig = getSignalState(ix, iz, timeSec);
              const myLight = veh.lane === 'vertical' ? sig.ns : sig.ew;

              if (myLight !== 'red' && veh.plannedTurn !== 'straight') {
                veh.turnPhase = buildIntersectionTurn(veh, ix, iz, veh.plannedTurn);
              }
            }
          }

          if (!veh.turnPhase && veh.plannedTurn === 'uturn') {
            const uturnBays =
              veh.lane === 'vertical' ? ROAD_NETWORK.uturnBaysVerticalZ : ROAD_NETWORK.uturnBaysHorizontalX;
            for (let uIdx = 0; uIdx < uturnBays.length; uIdx++) {
              const bayCoord = uturnBays[uIdx];
              const distToBay = (bayCoord - axisPos) * veh.direction;
              if (distToBay > 6 && distToBay < 18) {
                approachingIndicator = 'right';
              }
              if (distToBay > 3.5 && distToBay < 7.5 && veh.lastDecisionCoord !== bayCoord) {
                veh.lastDecisionCoord = bayCoord;
                const nextDir = (veh.direction === 1 ? -1 : 1) as 1 | -1;
                if (veh.lane === 'vertical') {
                  const exitX = getLanePosition('vertical', veh.roadCoord, nextDir, veh.laneOffset);
                  veh.turnPhase = {
                    p0x: veh.x,
                    p0z: veh.z,
                    p1x: veh.roadCoord,
                    p1z: bayCoord + veh.direction * 3.5,
                    p2x: exitX,
                    p2z: veh.z,
                    t: 0,
                    duration: 1.65,
                    nextLane: 'vertical',
                    nextDir,
                    nextRoadCoord: veh.roadCoord,
                    signalSide: 'right',
                  };
                } else {
                  const exitZ = getLanePosition('horizontal', veh.roadCoord, nextDir, veh.laneOffset);
                  veh.turnPhase = {
                    p0x: veh.x,
                    p0z: veh.z,
                    p1x: bayCoord + veh.direction * 3.5,
                    p1z: veh.roadCoord,
                    p2x: veh.x,
                    p2z: exitZ,
                    t: 0,
                    duration: 1.65,
                    nextLane: 'horizontal',
                    nextDir,
                    nextRoadCoord: veh.roadCoord,
                    signalSide: 'right',
                  };
                }
                break;
              }
            }
          }

          if (isVisible) {
            const hazardFlash = veh.hazardTimer > 0 && blinkOn;
            const overtakingSign = shiftingLane && veh.targetLaneOffset < veh.laneOffset ? 'right' : null;
            const yieldSign = (shiftingLane && veh.targetLaneOffset > veh.laneOffset) || veh.ackFlashTimer > 0 ? 'left' : null;
            const activeInd = approachingIndicator ?? overtakingSign ?? yieldSign;
            if (veh.leftIndMat) {
              veh.leftIndMat.emissiveIntensity = hazardFlash || (activeInd === 'left' && blinkOn) ? 2.6 : 0;
            }
            if (veh.rightIndMat) {
              veh.rightIndMat.emissiveIntensity = hazardFlash || (activeInd === 'right' && blinkOn) ? 2.6 : 0;
            }
          }

          if (mustStop || approachingSignalStop || veh.hazardTimer > 2.8) {
            veh.speed = Math.max(0, veh.speed - 22 * delta);
          } else if (mustSlow || veh.hazardTimer > 0) {
            veh.speed = Math.max(3, veh.speed - 10 * delta);
          } else {
            veh.speed += (veh.targetSpeed * timeOfDayTrafficMult - veh.speed) * 0.9 * delta;
          }

          // Smoothly interpolate lateral offset for lane shifts / overtaking / yielding
          veh.laneOffset += (veh.targetLaneOffset - veh.laneOffset) * Math.min(1, delta * 2.6);

          if (veh.lane === 'vertical') {
            veh.z += veh.direction * veh.speed * delta;
            veh.x = getLanePosition('vertical', veh.roadCoord, veh.direction, veh.laneOffset);
            if (veh.direction === 1 && veh.z > maxZLoop) {
              repositionVehicleIntoBubble(veh, selfIdx, busX, busZ, busHeading, viewRadius);
            } else if (veh.direction === -1 && veh.z < minZLoop) {
              repositionVehicleIntoBubble(veh, selfIdx, busX, busZ, busHeading, viewRadius);
            }
          } else {
            veh.x += veh.direction * veh.speed * delta;
            veh.z = getLanePosition('horizontal', veh.roadCoord, veh.direction, veh.laneOffset);
            if (veh.direction === 1 && veh.x > maxXLoop) {
              repositionVehicleIntoBubble(veh, selfIdx, busX, busZ, busHeading, viewRadius);
            } else if (veh.direction === -1 && veh.x < minXLoop) {
              repositionVehicleIntoBubble(veh, selfIdx, busX, busZ, busHeading, viewRadius);
            }
          }
        }

        veh.y = getDrivableSurfaceInfo(veh.x, veh.z, veh.y).y;
        veh.mesh.visible = isVisible;
        if (isVisible) {
          const wheelSpin = (veh.speed * delta) / 0.32;
          for (let w = 0; w < veh.wheels.length; w++) {
            veh.wheels[w].rotation.x += wheelSpin;
          }
          veh.mesh.position.set(veh.x - renderOriginX, veh.y, veh.z - renderOriginZ);
          veh.mesh.rotation.y = veh.heading;
        }
      }

      return {
        collided,
        vehicle: hitVeh,
        hitWorldX,
        hitWorldZ,
        targetVelX,
        targetVelZ,
        targetMassKg,
      };
    },
    notifyPlayerHorn: (
      busX: number,
      busZ: number,
      busHeading: number,
      isHighBeamFlash: boolean = false
    ) => {
      const fx = Math.sin(busHeading);
      const fz = Math.cos(busHeading);
      const maxRange = isHighBeamFlash ? 62 : 54;
      for (let i = 0; i < activeLimit; i++) {
        const veh = vehicles[i];
        const dx = veh.x - busX;
        const dz = veh.z - busZ;
        const fwd = dx * fx + dz * fz;
        if (fwd < 5 || fwd > maxRange) continue;
        const lat = Math.abs(dx * fz - dz * fx);
        if (lat > 7.5) continue;
        const headingAlign = Math.cos(veh.heading - busHeading);
        if (headingAlign > 0.35) {
          veh.hornYieldTimer = isHighBeamFlash ? 2.2 : 3.2;
          veh.ackFlashTimer = 1.1;
        }
      }
    },
    setRenderOrigin: (ox: number, oz: number) => {
      renderOriginX = ox;
      renderOriginZ = oz;
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        v.mesh.position.set(v.x - renderOriginX, v.y, v.z - renderOriginZ);
      }
    },
    setTrafficLights: (lightsOn: boolean) => {
      headLampMats.forEach((m) => {
        m.emissiveIntensity = lightsOn ? 2.4 : 0.25;
      });
      tailLampMats.forEach((m) => {
        m.emissiveIntensity = lightsOn ? 1.8 : 0.45;
      });
    },
    setTrafficTimeOfDay: (timeOfDay: TimeOfDayId) => {
      timeOfDayTrafficMult =
        (timeOfDay === 'sunrise' || timeOfDay === 'sunset' ? 0.82 : timeOfDay === 'midnight' ? 1.14 : 1.0) *
        festivalTrafficMult;
    },
    setFestivalTrafficMult: (mult: number, flooded: boolean = false) => {
      festivalTrafficMult = Math.max(0.75, Math.min(1.5, mult));
      floodCautionActive = flooded;
    },
    getBlindSpotOccupants: (busX: number, busZ: number, busHeading: number) => {
      const fx = Math.sin(busHeading);
      const fz = Math.cos(busHeading);
      // Right-hand side = +cos, -sin? Let's match BusPhysics _lateral = (cos(h), 0, -sin(h)) which points LEFT of bus!
      const lx = Math.cos(busHeading);
      const lz = -Math.sin(busHeading);
      let left = false;
      let right = false;
      for (let i = 0; i < activeLimit; i++) {
        const v = vehicles[i];
        const dx = v.x - busX;
        const dz = v.z - busZ;
        if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue;
        const fwd = dx * fx + dz * fz;
        const side = dx * lx + dz * lz;
        if (fwd >= -11.5 && fwd <= 4.8) {
          if (side > 1.75 && side < 6.1) left = true;
          else if (side < -1.75 && side > -6.1) right = true;
        }
        if (left && right) break;
      }
      return { left, right };
    },
    dispose: () => {
      const disposedGeoms = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      const disposedTex = new Set<THREE.Texture>();
      vehicles.forEach((v) => {
        scene.remove(v.mesh);
        v.mesh.traverse((obj) => {
          const meshObj = obj as THREE.Mesh;
          if (meshObj.geometry && !disposedGeoms.has(meshObj.geometry)) {
            disposedGeoms.add(meshObj.geometry);
            meshObj.geometry.dispose();
          }
          const mats = Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material];
          for (const mat of mats) {
            if (mat && !disposedMats.has(mat)) {
              disposedMats.add(mat);
              const m = mat as unknown as Record<string, unknown>;
              for (const key of ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'normalMap', 'alphaMap']) {
                const tex = m[key] as THREE.Texture | undefined;
                if (tex && !disposedTex.has(tex) && typeof tex.dispose === 'function') {
                  disposedTex.add(tex);
                  tex.dispose();
                }
              }
              mat.dispose();
            }
          }
        });
      });
      vehicles.length = 0;
    },
  };
}
