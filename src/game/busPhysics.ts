import * as THREE from 'three';
import { busAudio } from '../audio/busAudio';
import {
  ROAD_NETWORK,
  RoadSurfaceType,
  TRAFFIC_RULES,
  WeatherId,
  WEATHER_PRESETS,
  getDrivableSurfaceInfo,
  getRoadSurfaceAt,
  getTerrainHeight,
} from './constants';
import {
  CrashDirection,
  CrashReport,
  CrashSeverity,
  CrashZone,
  RealismSettings,
  RepairServiceId,
  VehicleConditionState,
  applySelectiveRepair,
  calculateRepairCost,
  computeOverallCondition,
  createDefaultVehicleCondition,
  sanitizeVehicleCondition,
} from './gameStore';

export interface BusPhysicsState {
  x: number;
  y: number;
  z: number;
  speedKmh: number;
  rpm: number;
  airPressure: number; // Min circuit PSI (30-120)
  airPressurePrimary: number; // Primary front/service circuit PSI
  airPressureSecondary: number; // Secondary rear/park circuit PSI
  fuelPct: number; // 0..100%
  engineTempC: number; // 78..108 C
  engineRunning: boolean;
  fatiguePct: number; // 0..100%
  healthPct: number; // 0..100%
  dirtinessPct: number; // 0..100%
  steerAngle: number;
  heading: number; // radians
  gear: 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6';
  rollTilt: number;
  pitchTilt: number;
  terrainPitch: number;
  suspensionBounce: number;
  isBraking: boolean;
  serviceBrakePedal: number; // 0..1 analog foot brake
  parkingBrake: boolean;
  clutchPressed: boolean;
  manualGearbox: boolean;
  manualGearIndex: number; // -1=R, 0=N, 1..6
  gearShiftAnim: number; // 0..1 countdown for animated hand on gearstick
  isReverse: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  hazardLights: boolean;
  parkingLightsOn: boolean;
  headlightsOn: boolean;
  highBeam: boolean;
  cabinLightOn: boolean;
  manualWipers: boolean;
  wiperSpeed: 0 | 1 | 2 | 3; // 0=off, 1=intermittent, 2=slow, 3=fast
  cruiseControlSpeed: number | null;
  throttleInput: number;
  steerInput: number;
  handbrake: boolean;
  doorOpen: boolean;
  seatbeltOn: boolean;
  weather: WeatherId;
  gripFactor: number;
  rainIntensity: number;
  mistIntensity: number;
  roadWetness: number;
  windshieldOcclusion: number;
  wiperSweepPhase: number;
  engineOverheat: boolean;
  lowAirPressure: boolean;
  checkEngine: boolean;
  absActive: boolean;
  batteryVolts: number;
  oilPressureBar: number;
  odometerKm: number;
  tripKm: number;
  roughnessVib: number;
  isDrifting: boolean;
  driftAngle: number;
  passengersOnboard: number;
  totalMassKg: number;
  brakeTempC: number;
  brakeFadeFactor: number;
  isStalled: boolean;
  surfaceType: RoadSurfaceType;
  surfaceLabel: string;
  surfaceGripMult: number;
  turboBoostBar: number;
  steeringPullSign: number;
  retarderOn: boolean;
  retarderActive: boolean;
  ambientTempC: number;
  luggageKg: number;
  luggageBalance: 'balanced' | 'front' | 'rear';
  waterDepthCm: number;
  underBridgeFactor: number;
  inTunnelFactor: number;
  overheadClearanceM: number;
  structureLabel: string;
  inDeepWater: boolean;
}

export interface LocalizedCollisionInput {
  targetType: string;
  targetLabel?: string;
  targetMassKg?: number;
  hitWorldX?: number;
  hitWorldZ?: number;
  targetVelX?: number;
  targetVelZ?: number;
  impulseFactor?: number;
}

export interface LocalizedCollisionOutcome {
  applied: boolean;
  report: CrashReport | null;
  shakeIntensity: number;
  shatterGlass: boolean;
  sparksWorld: { x: number; y: number; z: number } | null;
}

export function classifyImpactZone(dxLocal: number, dzLocal: number): {
  direction: CrashDirection;
  zone: CrashZone;
} {
  if (dzLocal >= 2.0) {
    const isCorner = Math.abs(dxLocal) > 0.72;
    return {
      direction: isCorner ? 'corner' : 'front',
      zone: dxLocal > 0.45 ? 'front_left' : dxLocal < -0.45 ? 'front_right' : 'front_center',
    };
  }
  if (dzLocal <= -2.0) {
    const isCorner = Math.abs(dxLocal) > 0.72;
    return {
      direction: isCorner ? 'corner' : 'rear',
      zone: dxLocal > 0.45 ? 'rear_left' : dxLocal < -0.45 ? 'rear_right' : 'rear_center',
    };
  }
  return {
    direction: dxLocal >= 0 ? 'left' : 'right',
    zone: dxLocal >= 0 ? 'side_left' : 'side_right',
  };
}

export class BusPhysics {
  public state: BusPhysicsState = {
    x: -14394.8,
    y: 0,
    z: -9900,
    speedKmh: 0,
    rpm: 0,
    airPressure: 115,
    airPressurePrimary: 116,
    airPressureSecondary: 115,
    fuelPct: 96,
    engineTempC: 76,
    engineRunning: false,
    fatiguePct: 6,
    healthPct: 100,
    dirtinessPct: 8,
    steerAngle: 0,
    heading: 0,
    gear: 'N',
    rollTilt: 0,
    pitchTilt: 0,
    terrainPitch: 0,
    suspensionBounce: 0,
    isBraking: false,
    serviceBrakePedal: 0,
    parkingBrake: false,
    clutchPressed: false,
    manualGearbox: false,
    manualGearIndex: 0,
    gearShiftAnim: 0,
    isReverse: false,
    leftIndicator: false,
    rightIndicator: false,
    hazardLights: false,
    parkingLightsOn: false,
    headlightsOn: false,
    highBeam: false,
    cabinLightOn: false,
    manualWipers: false,
    wiperSpeed: 0,
    cruiseControlSpeed: null,
    throttleInput: 0,
    steerInput: 0,
    handbrake: false,
    doorOpen: false,
    seatbeltOn: false,
    weather: 'sunny',
    gripFactor: 1.0,
    rainIntensity: 0,
    mistIntensity: 0,
    roadWetness: 0,
    windshieldOcclusion: 0,
    wiperSweepPhase: 0,
    engineOverheat: false,
    lowAirPressure: false,
    checkEngine: false,
    absActive: false,
    batteryVolts: 24.4,
    oilPressureBar: 0,
    odometerKm: 48210.4,
    tripKm: 0,
    roughnessVib: 0,
    isDrifting: false,
    driftAngle: 0,
    passengersOnboard: 0,
    totalMassKg: 11200,
    brakeTempC: 45,
    brakeFadeFactor: 1.0,
    isStalled: false,
    surfaceType: 'smooth_asphalt',
    surfaceLabel: 'NH Asphalt',
    surfaceGripMult: 1.0,
    turboBoostBar: 0,
    steeringPullSign: 1,
    retarderOn: false,
    retarderActive: false,
    ambientTempC: 31,
    luggageKg: 0,
    luggageBalance: 'balanced',
    waterDepthCm: 0,
    underBridgeFactor: 0,
    inTunnelFactor: 0,
    overheadClearanceM: 99,
    structureLabel: '',
    inDeepWater: false,
  };

  public condition: VehicleConditionState = createDefaultVehicleCondition(100);
  public latestCollisionReport: CrashReport | null = null;
  private _crashSeq = 0;

  private readonly _forward = new THREE.Vector3();
  private readonly _lateral = new THREE.Vector3();
  private _wheelbase = 6.2;
  private _busBaseMassKg = 11200;
  private _maxSteerAngle = 0.58;
  private _categoryTorqueScale = 1.0;
  private _categoryBrakeScale = 1.0;
  private _rideHeightOffset = 0;
  private _suspensionRollMult = 1.0;
  private _suspensionTravelMult = 1.0;
  private _gearSpeedSpread = 1.0;
  private _fuelBurnClassMult = 1.0;
  private _maxForwardSpeed = 80;
  private _speedLimiter80 = true;
  private readonly _maxReverseSpeed = 24;
  private _wasBraking = false;
  private _wasFootBraking = false;
  private _serviceBrakeHoldTimer = 0;
  private _hitCooldown = 0;
  private _indicatorPhase = 0;
  private _prevBlinkOn = false;
  private _roadPhase = 0;
  private _smoothedSteerInput = 0;
  private _indicatorEngagedTurnPeak = false;
  private _steeringSensitivity = 1.0;
  private _autoReverse = true;
  private _torqueBonus = 1.0;
  private _brakeBonus = 1.0;
  private _gripBonus = 0;
  private _fuelSaverMult = 1.0;
  private _prevGear: string = 'N';
  private _shiftDelayTimer = 0;
  private _crankTimer = 0;
  private _governorPurged = true;
  private _lastSyncedAirMin = 115;
  private _lastBumpBucket = '';
  private _wiperPhaseRad = 0;
  private _lastWiperDir = 1;
  private _wiperPauseTimer = 0;
  private _weatherGripBase = 1.0;
  private _stallExposureTimer = 0;
  private _stallSimulation = false;
  private _brakeFadeEnabled = true;
  private _fuelBurnRealismMult = 1.0;
  private _damageMultiplier = 1.0;
  private _tyreWearAccum = 0;
  private _brakeWearAccum = 0;
  private _roadSurfacePhysics = true;
  private _floodZoneDepthCm = 0;
  private _wasOnExpansionJoint = false;

  constructor() {
    this.reset(-14394.8, -9900, 0);
  }

  public reset(x: number, z: number, heading: number = 0, initialY?: number) {
    this.state.x = x;
    this.state.y = (initialY !== undefined ? initialY : getTerrainHeight(x, z)) + this._rideHeightOffset;
    this.state.z = z;
    this.state.speedKmh = 0;
    this.state.rpm = 0;
    this.state.airPressure = 115;
    this.state.airPressurePrimary = 116;
    this.state.airPressureSecondary = 115;
    this._lastSyncedAirMin = 115;
    this.state.fuelPct = 96;
    this.state.engineTempC = 76;
    this.state.engineRunning = false;
    this.state.fatiguePct = 5;
    this.state.steerAngle = 0;
    this.state.heading = heading;
    this.state.gear = 'N';
    this.state.manualGearIndex = 0;
    this.state.gearShiftAnim = 0;
    this.state.rollTilt = 0;
    this.state.pitchTilt = 0;
    this.state.terrainPitch = 0;
    this.state.suspensionBounce = 0;
    this.state.isBraking = false;
    this.state.serviceBrakePedal = 0;
    this.state.parkingBrake = false;
    this.state.clutchPressed = false;
    this.state.handbrake = false;
    this.state.throttleInput = 0;
    this.state.steerInput = 0;
    this.state.isReverse = false;
    this.state.leftIndicator = false;
    this.state.rightIndicator = false;
    this.state.hazardLights = false;
    this.state.parkingLightsOn = false;
    this.state.headlightsOn = false;
    this.state.highBeam = false;
    this.state.cabinLightOn = false;
    this.state.manualWipers = false;
    this.state.wiperSpeed = 0;
    this.state.cruiseControlSpeed = null;
    this.state.doorOpen = false;
    this.state.windshieldOcclusion = 0;
    this.state.wiperSweepPhase = 0;
    this.state.engineOverheat = false;
    this.state.lowAirPressure = false;
    this.state.checkEngine = false;
    this.state.absActive = false;
    this.state.batteryVolts = 24.4;
    this.state.oilPressureBar = 0;
    this.state.tripKm = 0;
    this.state.roughnessVib = 0;
    this.state.isDrifting = false;
    this.state.driftAngle = 0;
    this.state.passengersOnboard = 0;
    this.state.totalMassKg = this._busBaseMassKg;
    this.state.brakeTempC = 45;
    this.state.brakeFadeFactor = 1.0;
    this.state.isStalled = false;
    const initSurf = getRoadSurfaceAt(x, z);
    this.state.surfaceType = initSurf.type;
    this.state.surfaceLabel = initSurf.label;
    this.state.surfaceGripMult = initSurf.gripMult;
    this.state.turboBoostBar = 0;
    this.state.retarderOn = false;
    this.state.retarderActive = false;
    this.state.luggageKg = 0;
    this.state.luggageBalance = 'balanced';
    this.state.waterDepthCm = 0;
    this.state.underBridgeFactor = 0;
    this.state.inTunnelFactor = 0;
    this.state.overheadClearanceM = 99;
    this.state.structureLabel = '';
    this.state.inDeepWater = false;
    this._floodZoneDepthCm = 0;
    this._wasOnExpansionJoint = false;
    this.latestCollisionReport = null;
    this._wasBraking = false;
    this._wasFootBraking = false;
    this._serviceBrakeHoldTimer = 0;
    this._hitCooldown = 0;
    this._indicatorPhase = 0;
    this._prevBlinkOn = false;
    this._smoothedSteerInput = 0;
    this._indicatorEngagedTurnPeak = false;
    this._prevGear = 'N';
    this._shiftDelayTimer = 0;
    this._crankTimer = 0;
    this._governorPurged = true;
    this._lastBumpBucket = '';
    this._wiperPhaseRad = 0;
    this._lastWiperDir = 1;
    this._wiperPauseTimer = 0;
    this._stallExposureTimer = 0;
  }

  public applyRealismConfig(cfg?: Partial<RealismSettings>) {
    if (!cfg) return;
    if (typeof cfg.stallSimulation === 'boolean') {
      this._stallSimulation = cfg.stallSimulation;
      if (!cfg.stallSimulation) {
        this.state.isStalled = false;
        this._stallExposureTimer = 0;
      }
    }
    if (typeof cfg.brakeFadeEnabled === 'boolean') {
      this._brakeFadeEnabled = cfg.brakeFadeEnabled;
      if (!cfg.brakeFadeEnabled) {
        this.state.brakeFadeFactor = 1.0;
      }
    }
    if (cfg.fuelBurnRate) {
      this._fuelBurnRealismMult =
        cfg.fuelBurnRate === 'low' ? 0.55 : cfg.fuelBurnRate === 'realistic' ? 1.55 : 1.0;
    }
    if (cfg.damageMultiplier) {
      this._damageMultiplier =
        cfg.damageMultiplier === 'low' ? 0.55 : cfg.damageMultiplier === 'realistic' ? 1.45 : 1.0;
    }
    if (typeof cfg.roadSurfacePhysics === 'boolean') {
      this._roadSurfacePhysics = cfg.roadSurfacePhysics;
      const surf = this._roadSurfacePhysics
        ? getRoadSurfaceAt(this.state.x, this.state.z)
        : { type: 'smooth_asphalt' as RoadSurfaceType, label: 'NH Asphalt', gripMult: 1.0 };
      this.state.surfaceType = surf.type;
      this.state.surfaceLabel = surf.label;
      this.state.surfaceGripMult = surf.gripMult;
      this.state.gripFactor = Number(
        Math.max(0.48, Math.min(1.08, this._weatherGripBase * surf.gripMult)).toFixed(3)
      );
    }
  }

  public setBusSpecs(
    weightKg: number,
    lengthMeters: number,
    handling?: {
      maxSteerAngleRad?: number;
      torqueScale?: number;
      brakeScale?: number;
      rideHeightOffset?: number;
      suspensionRollMult?: number;
      suspensionTravelMult?: number;
      gearSpeedSpread?: number;
      fuelBurnScale?: number;
    }
  ) {
    this._busBaseMassKg = Math.max(5500, Math.min(18000, weightKg));
    this._wheelbase = Math.max(3.6, Math.min(7.8, lengthMeters * 0.54));
    this._maxSteerAngle = handling?.maxSteerAngleRad
      ? Math.max(0.45, Math.min(0.75, handling.maxSteerAngleRad))
      : 0.58;
    this._categoryTorqueScale = handling?.torqueScale
      ? Math.max(0.75, Math.min(1.45, handling.torqueScale))
      : 1.0;
    this._categoryBrakeScale = handling?.brakeScale
      ? Math.max(0.8, Math.min(1.4, handling.brakeScale))
      : 1.0;
    this._rideHeightOffset = handling?.rideHeightOffset ?? 0;
    this._suspensionRollMult = handling?.suspensionRollMult
      ? Math.max(0.55, Math.min(1.5, handling.suspensionRollMult))
      : 1.0;
    this._suspensionTravelMult = handling?.suspensionTravelMult
      ? Math.max(0.55, Math.min(1.5, handling.suspensionTravelMult))
      : 1.0;
    this._gearSpeedSpread = handling?.gearSpeedSpread
      ? Math.max(0.8, Math.min(1.25, handling.gearSpeedSpread))
      : 1.0;
    this._fuelBurnClassMult = handling?.fuelBurnScale
      ? Math.max(0.55, Math.min(1.45, handling.fuelBurnScale))
      : 1.0;
    this.state.totalMassKg =
      this._busBaseMassKg + this.state.passengersOnboard * 68 + this.state.luggageKg;
  }

  public setPassengersCount(count: number) {
    this.state.passengersOnboard = Math.max(0, Math.min(80, Math.round(count)));
    this.state.totalMassKg =
      this._busBaseMassKg + this.state.passengersOnboard * 68 + this.state.luggageKg;
  }

  public setLuggageLoad(weightKg: number, balance: 'balanced' | 'front' | 'rear' = 'balanced') {
    this.state.luggageKg = Math.max(0, Math.min(1200, Math.round(weightKg)));
    this.state.luggageBalance = balance;
    this.state.totalMassKg =
      this._busBaseMassKg + this.state.passengersOnboard * 68 + this.state.luggageKg;
  }

  public setFloodWaterDepth(depthCm: number) {
    this._floodZoneDepthCm = Math.max(0, Math.min(55, Math.round(depthCm)));
  }

  public triggerMechanicalBreakdown() {
    this.state.engineRunning = false;
    this.state.isStalled = true;
    this.state.cruiseControlSpeed = null;
    this.state.hazardLights = true;
  }

  public recoverFromBreakdown(restoredPct: number = 68) {
    const target = Math.max(45, Math.min(100, restoredPct));
    this.condition.engine = Math.max(this.condition.engine, target);
    this.condition.radiator = Math.max(this.condition.radiator, target);
    this.condition.brakes = Math.max(this.condition.brakes, target);
    this.condition.overall = computeOverallCondition(this.condition);
    this.state.healthPct = this.condition.overall;
    this.state.engineTempC = Math.min(this.state.engineTempC, 84);
    this.state.isStalled = false;
    this.state.hazardLights = false;
  }

  public toggleIgnition(): boolean {
    this.state.engineRunning = !this.state.engineRunning;
    if (this.state.engineRunning) {
      this.state.isStalled = false;
      this._stallExposureTimer = 0;
      this.state.rpm = 720;
      this._crankTimer = 0.34;
      busAudio.playIgnitionCrank();
      busAudio.startEngine();
    } else {
      this.state.cruiseControlSpeed = null;
      this._crankTimer = 0;
      this.state.rpm = 0;
    }
    return this.state.engineRunning;
  }

  public setEngineRunning(running: boolean) {
    if (running === this.state.engineRunning) return;
    this.toggleIgnition();
  }

  public setSpeedLimiter80(enabled: boolean) {
    this._speedLimiter80 = enabled;
  }

  public setCondition(healthPct: number, dirtinessPct: number, conditionOverride?: VehicleConditionState) {
    if (conditionOverride) {
      this.condition = sanitizeVehicleCondition(conditionOverride, healthPct);
      this.state.healthPct = this.condition.overall;
    } else {
      const clamped = Math.max(10, Math.min(100, healthPct));
      this.condition = createDefaultVehicleCondition(clamped);
      this.state.healthPct = clamped;
    }
    this.state.dirtinessPct = Math.max(0, Math.min(100, dirtinessPct));
  }

  public setVehicleCondition(cond: VehicleConditionState) {
    this.condition = sanitizeVehicleCondition(cond, cond.overall);
    this.state.healthPct = this.condition.overall;
  }

  public repairService(serviceId: RepairServiceId): VehicleConditionState {
    this.condition = applySelectiveRepair(this.condition, serviceId);
    this.state.healthPct = this.condition.overall;
    if (serviceId === 'radiator' || serviceId === 'engine' || serviceId === 'full_body') {
      this.state.engineTempC = Math.min(this.state.engineTempC, 82);
      this.state.isStalled = false;
    }
    if (serviceId === 'brakes' || serviceId === 'full_body') {
      this.state.brakeTempC = 48;
      this.state.brakeFadeFactor = 1.0;
    }
    busAudio.playGearShift();
    return this.condition;
  }

  public repairBus() {
    this.condition = createDefaultVehicleCondition(100);
    this.state.healthPct = 100;
    this.state.engineTempC = 82;
    this.state.brakeTempC = 48;
    this.state.brakeFadeFactor = 1.0;
    this.state.isStalled = false;
    busAudio.playGearShift();
  }

  public washBus() {
    this.state.dirtinessPct = 0;
    busAudio.playRefuelSound();
  }

  public restBreak() {
    this.state.fatiguePct = 0;
    busAudio.playFareChime();
  }

  public setWeather(weather: WeatherId) {
    const preset = WEATHER_PRESETS.find((p) => p.id === weather);
    const rain = preset ? preset.rainIntensity : 0;
    const mist =
      weather === 'fog'
        ? 1.0
        : weather === 'thunderstorm'
        ? 0.44
        : weather === 'rain'
        ? 0.32
        : weather === 'cloudy'
        ? 0.25
        : 0;
    const wet =
      weather === 'rain' || weather === 'thunderstorm'
        ? 1.0
        : weather === 'fog'
        ? 0.06
        : weather === 'cloudy'
        ? 0.08
        : 0;
    this.setWeatherBlend(weather, rain, mist, wet);
    busAudio.setWeather(weather);
  }

  public setWeatherBlend(
    weather: WeatherId,
    rainIntensity: number,
    mistIntensity: number,
    roadWetness: number
  ) {
    this.state.weather = weather;
    this.state.rainIntensity = Math.max(0, Math.min(1, rainIntensity));
    this.state.mistIntensity = Math.max(0, Math.min(1, mistIntensity));
    this.state.roadWetness = Math.max(0, Math.min(1, roadWetness));
    const baseGrip = 1.0 - this.state.mistIntensity * 0.135 - this.state.roadWetness * 0.28;
    const weatherMod = Math.max(this.state.roadWetness, this.state.mistIntensity);
    this._weatherGripBase = Math.max(0.58, Math.min(1.08, baseGrip + this._gripBonus * weatherMod));
    const surfMult = this._roadSurfacePhysics ? this.state.surfaceGripMult : 1.0;
    this.state.gripFactor = Number(
      Math.max(0.48, Math.min(1.08, this._weatherGripBase * surfMult)).toFixed(3)
    );
  }

  public setAmbientTempC(tempC: number) {
    this.state.ambientTempC = Math.round(Math.max(12, Math.min(46, tempC)));
  }

  public updateWipersAndVisibility(dt: number, wipersActive: boolean = this.state.manualWipers) {
    const s = this.state;
    const absSpd = Math.abs(s.speedKmh);
    const speedFactor = Math.min(1, absSpd / 65);

    const rainAccum = s.rainIntensity * (0.075 + 0.12 * speedFactor);
    const mistAccum = s.mistIntensity * (0.028 + 0.048 * speedFactor);
    const dryEvap = s.rainIntensity < 0.04 && s.mistIntensity < 0.08 ? 0.08 : 0.005;
    s.windshieldOcclusion = Math.max(
      0,
      Math.min(0.92, s.windshieldOcclusion + (rainAccum + mistAccum - dryEvap) * dt)
    );

    const effSpeed = wipersActive ? (s.wiperSpeed > 0 ? s.wiperSpeed : 2) : 0;
    if (effSpeed > 0) {
      if (effSpeed === 1 && this._wiperPauseTimer > 0) {
        this._wiperPauseTimer = Math.max(0, this._wiperPauseTimer - dt);
        s.wiperSweepPhase += (0 - s.wiperSweepPhase) * Math.min(1, 10 * dt);
        if (s.wiperSweepPhase < 0.01) s.wiperSweepPhase = 0;
        return;
      }

      const freq = effSpeed === 3 ? 5.6 : effSpeed === 1 ? 3.4 : s.rainIntensity > 0.45 ? 4.4 : 3.2;
      const prevSin = Math.sin(this._wiperPhaseRad);
      this._wiperPhaseRad += dt * freq;
      const sinVal = Math.sin(this._wiperPhaseRad);
      const nextPhase = (sinVal + 1) * 0.5;
      const dir = Math.cos(this._wiperPhaseRad) >= 0 ? 1 : -1;
      if (dir !== this._lastWiperDir) {
        this._lastWiperDir = dir;
        busAudio.playWiperSwish(s.roadWetness);
      }
      if (effSpeed === 1 && prevSin > -0.96 && sinVal <= -0.96) {
        this._wiperPauseTimer = 1.65;
        this._wiperPhaseRad = -Math.PI / 2;
      }
      s.wiperSweepPhase = nextPhase;

      const clearRate = effSpeed === 3 ? 2.4 : effSpeed === 1 ? 1.25 : 1.7;
      const minResidual = s.rainIntensity * 0.05 + s.mistIntensity * 0.035;
      s.windshieldOcclusion = Math.max(minResidual, s.windshieldOcclusion - clearRate * dt);
    } else {
      this._wiperPauseTimer = 0;
      s.wiperSweepPhase += (0 - s.wiperSweepPhase) * Math.min(1, 8 * dt);
      if (s.wiperSweepPhase < 0.01) s.wiperSweepPhase = 0;
    }
  }

  public setSteeringSensitivity(sensitivity: number) {
    this._steeringSensitivity = Math.max(0.4, Math.min(2.0, sensitivity));
  }

  public setAutoReverse(enabled: boolean) {
    this._autoReverse = enabled;
  }

  public setManualGearbox(enabled: boolean) {
    this.state.manualGearbox = enabled;
    if (enabled) {
      const idx =
        this.state.gear === 'R'
          ? -1
          : this.state.gear === 'N'
          ? 0
          : Math.max(1, Math.min(6, Number(this.state.gear) || 1));
      this.state.manualGearIndex = idx;
      this.syncManualGearLabel();
      this._prevGear = this.state.gear;
    }
  }

  public setBusTopSpeed(topSpeedKmh: number) {
    this._maxForwardSpeed = Math.max(72, Math.min(102, topSpeedKmh));
  }

  public setUpgradeModifiers(mods: {
    torqueBonus: number;
    brakeBonus: number;
    gripBonus: number;
    fuelSaverMult?: number;
  }) {
    this._torqueBonus = mods.torqueBonus;
    this._brakeBonus = mods.brakeBonus;
    this._gripBonus = mods.gripBonus;
    if (mods.fuelSaverMult !== undefined) this._fuelSaverMult = mods.fuelSaverMult;
    this.setWeather(this.state.weather);
  }

  public setInputs(
    throttle: number,
    steer: number,
    brake: boolean | number,
    reverse?: boolean,
    clutch: boolean = false,
    handbrakeOverride?: boolean
  ) {
    this.state.throttleInput = Math.max(-1, Math.min(1, throttle));
    this.state.steerInput = Math.max(-1, Math.min(1, steer * this._steeringSensitivity));
    if (typeof brake === 'number') {
      this.state.serviceBrakePedal = Math.max(0, Math.min(1, brake));
      this.state.handbrake = !!handbrakeOverride;
    } else {
      this.state.serviceBrakePedal = brake ? 1 : 0;
      this.state.handbrake = !!handbrakeOverride;
    }
    if (reverse !== undefined) {
      this.state.isReverse = reverse;
    }
    this.state.clutchPressed = clutch;

    if (
      this.state.serviceBrakePedal > 0.05 ||
      this.state.handbrake ||
      this.state.isReverse ||
      this.state.throttleInput < -0.1
    ) {
      this.state.cruiseControlSpeed = null;
    }
  }

  public setElectricalAccessories(opts: {
    parkingLightsOn?: boolean;
    headlightsOn?: boolean;
    highBeam?: boolean;
    cabinLightOn?: boolean;
  }) {
    if (opts.parkingLightsOn !== undefined) this.state.parkingLightsOn = opts.parkingLightsOn;
    if (opts.headlightsOn !== undefined) this.state.headlightsOn = opts.headlightsOn;
    if (opts.highBeam !== undefined) this.state.highBeam = opts.highBeam;
    if (opts.cabinLightOn !== undefined) this.state.cabinLightOn = opts.cabinLightOn;
  }

  public toggleReverse(): boolean {
    if (this.state.manualGearbox) {
      const nextIdx = this.state.manualGearIndex === -1 ? 0 : -1;
      if (nextIdx === -1 && this.state.speedKmh > 3.5) {
        if (this.state.engineRunning) busAudio.playGearShift();
        return false;
      }
      if (nextIdx !== this.state.manualGearIndex) {
        const roughShift = nextIdx !== 0 && !this.state.clutchPressed && Math.abs(this.state.speedKmh) > 2;
        this.state.manualGearIndex = nextIdx;
        this.state.isReverse = nextIdx === -1;
        this.syncManualGearLabel();
        this._prevGear = this.state.gear;
        this.state.gearShiftAnim = 1.0;
        this._shiftDelayTimer = this.state.gear !== 'N' ? (roughShift ? 0.28 : 0.12) : 0;
        if (roughShift) {
          this.state.healthPct = Math.max(10, this.state.healthPct - 0.15);
        }
        if (this.state.engineRunning) busAudio.playGearShift();
      }
    } else {
      if (!this.state.isReverse && this.state.speedKmh > 3.5) {
        return false;
      }
      this.state.isReverse = !this.state.isReverse;
      busAudio.playAirBrakeHiss();
    }
    this.state.cruiseControlSpeed = null;
    return this.state.isReverse;
  }

  public toggleParkingBrake(): boolean {
    this.state.parkingBrake = !this.state.parkingBrake;
    this.state.cruiseControlSpeed = null;
    this.state.airPressureSecondary = Math.max(30, this.state.airPressureSecondary - 2.4);
    this.state.airPressure = Math.min(this.state.airPressurePrimary, this.state.airPressureSecondary);
    this._lastSyncedAirMin = this.state.airPressure;
    busAudio.playAirBrakeHiss();
    return this.state.parkingBrake;
  }

  public toggleRetarder(): boolean {
    this.state.retarderOn = !this.state.retarderOn;
    if (!this.state.retarderOn) {
      this.state.retarderActive = false;
    }
    busAudio.playSwitchClick(true);
    return this.state.retarderOn;
  }

  private syncManualGearLabel() {
    const idx = this.state.manualGearIndex;
    this.state.gear = idx === -1 ? 'R' : idx === 0 ? 'N' : (String(idx) as '1' | '2' | '3' | '4' | '5' | '6');
  }

  public shiftGearUp() {
    if (!this.state.manualGearbox) return;
    if (this.state.manualGearIndex < 6) {
      const nextIdx = this.state.manualGearIndex + 1;
      if (nextIdx > 0 && this.state.speedKmh < -3.5) {
        if (this.state.engineRunning) busAudio.playGearShift();
        return;
      }
      const roughShift = nextIdx !== 0 && !this.state.clutchPressed && Math.abs(this.state.speedKmh) > 2;
      this.state.manualGearIndex = nextIdx;
      this.state.isReverse = this.state.manualGearIndex === -1;
      this.syncManualGearLabel();
      this._prevGear = this.state.gear;
      this.state.gearShiftAnim = 1.0;
      this._shiftDelayTimer = this.state.gear !== 'N' ? (roughShift ? 0.28 : 0.12) : 0;
      if (roughShift) {
        this.state.healthPct = Math.max(10, this.state.healthPct - 0.15);
      }
      if (this.state.engineRunning) busAudio.playGearShift();
    }
  }

  public shiftGearDown() {
    if (!this.state.manualGearbox) return;
    if (this.state.manualGearIndex > -1) {
      const nextIdx = this.state.manualGearIndex - 1;
      if (nextIdx === -1 && this.state.speedKmh > 3.5) {
        if (this.state.engineRunning) busAudio.playGearShift();
        return;
      }
      const roughShift = nextIdx !== 0 && !this.state.clutchPressed && Math.abs(this.state.speedKmh) > 2;
      this.state.manualGearIndex = nextIdx;
      this.state.isReverse = this.state.manualGearIndex === -1;
      this.syncManualGearLabel();
      this._prevGear = this.state.gear;
      this.state.gearShiftAnim = 1.0;
      this._shiftDelayTimer = this.state.gear !== 'N' ? (roughShift ? 0.28 : 0.12) : 0;
      if (roughShift) {
        this.state.healthPct = Math.max(10, this.state.healthPct - 0.15);
      }
      if (this.state.engineRunning) busAudio.playGearShift();
    }
  }

  public refuel(amount: number = 100) {
    this.state.fuelPct = Math.min(100, this.state.fuelPct + amount);
    busAudio.playRefuelSound();
  }

  public toggleLeftIndicator() {
    this.state.leftIndicator = !this.state.leftIndicator;
    if (this.state.leftIndicator) {
      this.state.rightIndicator = false;
      this.state.hazardLights = false;
    }
    this._indicatorPhase = 0;
    this._indicatorEngagedTurnPeak = false;
  }

  public toggleRightIndicator() {
    this.state.rightIndicator = !this.state.rightIndicator;
    if (this.state.rightIndicator) {
      this.state.leftIndicator = false;
      this.state.hazardLights = false;
    }
    this._indicatorPhase = 0;
    this._indicatorEngagedTurnPeak = false;
  }

  public toggleHazardLights() {
    this.state.hazardLights = !this.state.hazardLights;
    if (this.state.hazardLights) {
      this.state.leftIndicator = false;
      this.state.rightIndicator = false;
    }
    this._indicatorPhase = 0;
  }

  public toggleWipers() {
    this.setWiperSpeed(this.state.wiperSpeed > 0 ? 0 : 2);
  }

  public setWiperSpeed(speed: 0 | 1 | 2 | 3) {
    this.state.wiperSpeed = speed;
    this.state.manualWipers = speed > 0;
    if (speed === 0) {
      this._wiperPauseTimer = 0;
    }
  }

  public cycleWiperSpeed(): 0 | 1 | 2 | 3 {
    const next = ((this.state.wiperSpeed + 1) % 4) as 0 | 1 | 2 | 3;
    this.setWiperSpeed(next);
    return next;
  }

  public toggleSeatbelt(): boolean {
    this.state.seatbeltOn = !this.state.seatbeltOn;
    return this.state.seatbeltOn;
  }

  public resetTripMeter() {
    this.state.tripKm = 0;
  }

  public toggleCruiseControl(): number | null {
    if (this.state.cruiseControlSpeed !== null) {
      this.state.cruiseControlSpeed = null;
      return null;
    }
    const inNeutralManual = this.state.manualGearbox && this.state.manualGearIndex === 0;
    if (
      this.state.engineRunning &&
      this.state.fuelPct > 0.1 &&
      !inNeutralManual &&
      this.state.gear !== 'N' &&
      !this.state.isReverse &&
      !this.state.doorOpen &&
      !this.state.parkingBrake &&
      this.state.speedKmh >= 15
    ) {
      this.state.cruiseControlSpeed = Math.round(Math.min(80, this.state.speedKmh));
      return this.state.cruiseControlSpeed;
    }
    return null;
  }

  public toggleDoor(): boolean {
    if (Math.abs(this.state.speedKmh) > 3) return false;
    // Jammed doors occasionally hesitate and drain extra secondary air pressure
    if (this.condition.zones.doorJammed && Math.random() < 0.32) {
      this.state.airPressureSecondary = Math.max(30, this.state.airPressureSecondary - 4.5);
      this.state.airPressure = Math.min(this.state.airPressurePrimary, this.state.airPressureSecondary);
      this._lastSyncedAirMin = this.state.airPressure;
      busAudio.playAirBrakeHiss();
      return false;
    }
    this.state.doorOpen = !this.state.doorOpen;
    this.state.cruiseControlSpeed = null;
    this.state.airPressureSecondary = Math.max(30, this.state.airPressureSecondary - 2.6);
    this.state.airPressure = Math.min(this.state.airPressurePrimary, this.state.airPressureSecondary);
    this._lastSyncedAirMin = this.state.airPressure;
    busAudio.playDoorSound(this.state.doorOpen);
    return true;
  }

  public handleCollisionImpact(intensity: number = 1.0): boolean {
    const fx = Math.sin(this.state.heading);
    const fz = Math.cos(this.state.heading);
    const res = this.handleLocalizedCollision({
      targetType: 'obstacle',
      targetLabel: 'Road Obstacle',
      targetMassKg: 4500,
      hitWorldX: this.state.x + fx * 4.8,
      hitWorldZ: this.state.z + fz * 4.8,
      impulseFactor: intensity,
    });
    return res.applied;
  }

  public handleLocalizedCollision(input: LocalizedCollisionInput): LocalizedCollisionOutcome {
    if (this._hitCooldown > 0) {
      return { applied: false, report: null, shakeIntensity: 0, shatterGlass: false, sparksWorld: null };
    }
    this._hitCooldown = 0.4;
    const s = this.state;
    s.cruiseControlSpeed = null;

    const fx = Math.sin(s.heading);
    const fz = Math.cos(s.heading);
    const lx = Math.cos(s.heading);
    const lz = -Math.sin(s.heading);

    const hitX = input.hitWorldX ?? s.x + fx * (s.speedKmh < 0 ? -4.7 : 4.8);
    const hitZ = input.hitWorldZ ?? s.z + fz * (s.speedKmh < 0 ? -4.7 : 4.8);
    const relX = hitX - s.x;
    const relZ = hitZ - s.z;
    const dxLocal = relX * lx + relZ * lz; // +X physical bus left, -X physical bus right
    const dzLocal = relX * fx + relZ * fz; // +Z front, -Z rear

    const { direction, zone } = classifyImpactZone(dxLocal, dzLocal);

    const busVelX = (fx * s.speedKmh) / 3.6;
    const busVelZ = (fz * s.speedKmh) / 3.6;
    const targetVx = input.targetVelX ?? 0;
    const targetVz = input.targetVelZ ?? 0;
    const relSpeedKmh = Math.max(
      Math.abs(s.speedKmh),
      Math.hypot(busVelX - targetVx, busVelZ - targetVz) * 3.6
    );

    const massKg = input.targetMassKg ?? 4500;
    const massFactor = Math.max(0.35, Math.min(1.75, massKg / Math.max(5500, s.totalMassKg)));
    const imp = input.impulseFactor ?? 1.0;
    const energy = Math.max(0.28, (relSpeedKmh / 30) * (0.62 + 0.52 * massFactor) * imp * this._damageMultiplier);

    const severity: CrashSeverity =
      energy >= 1.55 ? 'critical' : energy >= 0.98 ? 'severe' : energy >= 0.52 ? 'moderate' : 'minor';

    const c = this.condition;
    const z = c.zones;
    const damaged: string[] = [];
    let shatterGlass = false;

    const dropSub = (key: keyof Omit<VehicleConditionState, 'overall' | 'zones'>, amount: number, label: string) => {
      if (amount <= 0.4) return;
      c[key] = Math.max(10, Math.round((c[key] - amount) * 10) / 10);
      if (!damaged.includes(label)) damaged.push(label);
    };

    const baseHit = Math.min(26, Math.max(3, 7.5 * energy));

    if (zone.startsWith('front')) {
      dropSub('body', baseHit * 1.15, 'Front Bumper & Nose');
      z.bumperFrontDent = Math.min(1, z.bumperFrontDent + 0.22 * energy);
      z.grilleDamaged = Math.min(1, z.grilleDamaged + 0.18 * energy);

      if (energy >= 0.52) {
        dropSub('radiator', baseHit * 0.95, 'Radiator Core');
        dropSub('lights', baseHit * 0.8, 'Headlamps');
      }
      if (energy >= 0.78) {
        dropSub('engine', baseHit * 0.75, 'Engine Block');
        dropSub('steering', baseHit * 0.45, 'Front Axle / Steering');
      }
      if (zone === 'front_left' && energy >= 0.55) {
        z.leftHeadlightBroken = true; // +X lamp mesh is physical left
        z.leftIndicatorBroken = true; // +X flInd pod is physical left
        z.wheelDamage = Math.min(1, z.wheelDamage + 0.24 * energy);
        if (energy >= 0.95) z.leftMirrorDamaged = true;
      } else if (zone === 'front_right' && energy >= 0.55) {
        z.rightHeadlightBroken = true; // -X lamp mesh is physical right
        z.rightIndicatorBroken = true; // -X frInd pod is physical right
        z.wheelDamage = Math.min(1, z.wheelDamage + 0.24 * energy);
        if (energy >= 0.95) z.rightMirrorDamaged = true;
      } else if (zone === 'front_center' && energy >= 0.9) {
        z.leftHeadlightBroken = true;
        z.rightHeadlightBroken = true;
        z.leftIndicatorBroken = true;
        z.rightIndicatorBroken = true;
      }

      if (severity === 'severe' || severity === 'critical') {
        shatterGlass = true;
        dropSub('glass', baseHit * 1.1, 'Panoramic Windshield');
        z.windshieldCracks = Math.min(3, Math.max(z.windshieldCracks + 1, severity === 'critical' ? 2 : 1));
      } else if (energy >= 0.68 && Math.random() < 0.45) {
        dropSub('glass', baseHit * 0.55, 'Windshield');
        z.windshieldCracks = Math.min(3, Math.max(1, z.windshieldCracks));
      }
    } else if (zone === 'side_left') {
      dropSub('body', baseHit * 0.95, 'Left Passenger Panels');
      z.leftBodyDent = Math.min(1, z.leftBodyDent + 0.26 * energy);
      if (energy >= 0.55) {
        z.leftMirrorDamaged = true;
        z.leftIndicatorBroken = true;
        damaged.push('Left Side Mirror');
      }
      if (energy >= 0.65) {
        z.leftWindowCracked = true;
        dropSub('glass', baseHit * 0.65, 'Passenger Side Glass');
        shatterGlass = true;
      }
      if (energy >= 0.85) {
        dropSub('doors', baseHit * 1.1, 'Boarding Doors');
        z.doorJammed = true;
      }
      if (energy >= 0.65) {
        s.steeringPullSign = 1;
        z.wheelDamage = Math.min(1, z.wheelDamage + 0.34 * energy);
        dropSub('steering', baseHit * 0.65, 'Steering Tie-Rod');
        dropSub('tyres', baseHit * 0.6, 'Left Tyres');
      }
    } else if (zone === 'side_right') {
      dropSub('body', baseHit * 0.95, 'Right Driver Panels');
      z.rightBodyDent = Math.min(1, z.rightBodyDent + 0.26 * energy);
      if (energy >= 0.55) {
        z.rightMirrorDamaged = true;
        z.rightIndicatorBroken = true;
        damaged.push('Right Side Mirror');
      }
      if (energy >= 0.65) {
        z.rightWindowCracked = true;
        dropSub('glass', baseHit * 0.65, 'Driver Side Glass');
        shatterGlass = true;
      }
      if (energy >= 0.65) {
        s.steeringPullSign = -1;
        z.wheelDamage = Math.min(1, z.wheelDamage + 0.34 * energy);
        dropSub('steering', baseHit * 0.65, 'Steering Tie-Rod');
        dropSub('tyres', baseHit * 0.6, 'Right Tyres');
      }
      if (severity === 'critical') {
        shatterGlass = true;
        dropSub('glass', baseHit * 0.75, 'Windshield');
        z.windshieldCracks = Math.min(3, z.windshieldCracks + 1);
      }
    } else {
      // Rear impact
      dropSub('body', baseHit * 1.0, 'Rear Bumper & Bulkhead');
      z.bumperRearDent = Math.min(1, z.bumperRearDent + 0.24 * energy);
      if (energy >= 0.55) {
        dropSub('lights', baseHit * 0.85, 'Tail Lights');
        if (zone === 'rear_left') {
          z.leftTaillightBroken = true;
          z.leftIndicatorBroken = true;
        } else if (zone === 'rear_right') {
          z.rightTaillightBroken = true;
          z.rightIndicatorBroken = true;
        } else {
          z.leftTaillightBroken = true;
          z.rightTaillightBroken = true;
        }
      }
      if (energy >= 0.85) {
        dropSub('suspension', baseHit * 0.75, 'Rear Air Suspension');
        dropSub('transmission', baseHit * 0.6, 'Rear Axle & Gearbox');
      }
    }

    if (energy >= 1.1) {
      dropSub('brakes', baseHit * 0.5, 'Air Brake Lines');
      dropSub('suspension', baseHit * 0.55, 'Leaf Springs');
      z.wheelDamage = Math.min(1, z.wheelDamage + 0.2);
    }

    c.overall = computeOverallCondition(c);
    s.healthPct = c.overall;

    // Velocity deflection: head-on rebounds slightly, side scrape bleeds momentum
    if (direction === 'left' || direction === 'right') {
      s.speedKmh = s.speedKmh * 0.62;
      s.rollTilt += (direction === 'left' ? -0.14 : 0.14) * Math.min(1.5, energy);
    } else {
      s.speedKmh = -s.speedKmh * 0.36;
      s.pitchTilt += (direction === 'rear' ? -0.1 : 0.12) * Math.min(1.6, energy);
    }
    s.suspensionBounce = Math.min(0.22, 0.08 * energy);

    busAudio.playCrashImpact(
      severity,
      input.targetType === 'building' || input.targetType === 'barrier' ? 'concrete' : 'metal'
    );

    const baseFine =
      severity === 'critical'
        ? TRAFFIC_RULES.collisionFine * 2
        : severity === 'severe'
          ? Math.round(TRAFFIC_RULES.collisionFine * 1.4)
          : severity === 'moderate'
            ? TRAFFIC_RULES.collisionFine
            : Math.round(TRAFFIC_RULES.collisionFine * 0.5);
    const repairEstimate = calculateRepairCost(c.overall);
    const safetyDelta = severity === 'critical' ? -12 : severity === 'severe' ? -7 : severity === 'moderate' ? -4 : -2;
    const reaction =
      severity === 'critical'
        ? 'Conductor: "Aiyo! Heavy impact! Passengers shaken — pull over and inspect the bus!"'
        : severity === 'severe'
          ? 'Passengers startled! Watch your mirrors and check mechanical damage.'
          : severity === 'moderate'
            ? 'Conductor: "Careful Anna! Check mirrors on the tight Kovai turn!"'
            : 'Minor scrape — keep safe clearance from roadside traffic.';

    this._crashSeq += 1;
    const report: CrashReport = {
      id: `crash_${Date.now()}_${this._crashSeq}`,
      timestamp: Date.now(),
      collisionType: input.targetLabel || input.targetType,
      direction,
      zone,
      severity,
      impactSpeedKmh: Math.round(relSpeedKmh),
      damagedComponents: damaged.length > 0 ? damaged : ['Paintwork & Trim'],
      repairEstimate,
      penaltyFine: baseFine,
      safetyScoreDelta: safetyDelta,
      driverReaction: reaction,
    };
    this.latestCollisionReport = report;

    return {
      applied: true,
      report,
      shakeIntensity: Math.min(1.0, 0.25 + energy * 0.45),
      shatterGlass,
      sparksWorld: {
        x: hitX,
        y: s.y + 1.05,
        z: hitZ,
      },
    };
  }

  public update(
    dt: number,
    colliders: { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number; maxY?: number; kind?: string }[] = []
  ): { hitObstacle: boolean; collisionApplied: boolean; obstacleOutcome: LocalizedCollisionOutcome | null } {
    if (this._hitCooldown > 0) this._hitCooldown -= dt;
    if (this._shiftDelayTimer > 0) this._shiftDelayTimer = Math.max(0, this._shiftDelayTimer - dt);
    if (this._crankTimer > 0) this._crankTimer = Math.max(0, this._crankTimer - dt);

    const s = this.state;
    if (s.gearShiftAnim > 0) {
      s.gearShiftAnim = Math.max(0, s.gearShiftAnim - dt * 2.2);
    }
    s.engineOverheat = s.engineTempC >= 100;
    if (Math.abs(s.airPressure - this._lastSyncedAirMin) > 0.01) {
      s.airPressurePrimary = Math.max(30, Math.min(120, s.airPressure));
      s.airPressureSecondary = Math.max(30, Math.min(120, s.airPressure));
    }
    s.lowAirPressure = s.airPressure < 88 || s.airPressurePrimary < 88 || s.airPressureSecondary < 88;
    s.checkEngine = this.condition.engine < 68 || s.isStalled || s.engineOverheat;

    const surf = this._roadSurfacePhysics
      ? getRoadSurfaceAt(s.x, s.z)
      : {
          type: 'smooth_asphalt' as RoadSurfaceType,
          label: 'NH Asphalt',
          gripMult: 1.0,
          rollingDragMult: 1.0,
          rumbleIntensity: 0.04,
        };
    s.surfaceType = surf.type;
    s.surfaceLabel = surf.label;
    s.surfaceGripMult = surf.gripMult;
    s.gripFactor = Number(
      Math.max(0.48, Math.min(1.08, this._weatherGripBase * surf.gripMult)).toFixed(3)
    );

    const outOfFuel = s.fuelPct <= 0.1;
    if (s.cruiseControlSpeed !== null && (!s.engineRunning || outOfFuel || s.gear === 'N' || (s.manualGearbox && s.manualGearIndex === 0))) {
      s.cruiseControlSpeed = null;
    }

    // Cruise control gentle throttle
    let rawThrottle = s.throttleInput;
    if (s.cruiseControlSpeed !== null && !s.doorOpen && !s.handbrake && !s.parkingBrake && !s.isReverse) {
      const speedErr = s.cruiseControlSpeed - s.speedKmh;
      if (rawThrottle <= 0) {
        rawThrottle = Math.max(0, Math.min(0.65, speedErr * 0.08 + 0.14));
      }
    }

    // Authentic manual clutch-release stall simulation when enabled
    const absSpdPre = Math.abs(s.speedKmh);
    if (this._stallSimulation && s.manualGearbox && s.engineRunning) {
      const inGear = s.manualGearIndex !== 0;
      const clutchEngaged = !s.clutchPressed;
      const lowThrottleBog = absSpdPre < 2.1 && Math.max(0, rawThrottle) < 0.08;
      const wrongHighGearBog = s.manualGearIndex >= 4 && absSpdPre < 4.5 && Math.max(0, rawThrottle) < 0.38;
      const parkingBrakeStall = s.parkingBrake && Math.max(0, rawThrottle) > 0.15 && absSpdPre < 1.5;
      if (inGear && clutchEngaged && (lowThrottleBog || wrongHighGearBog || parkingBrakeStall)) {
        this._stallExposureTimer += dt;
        if (this._stallExposureTimer >= 0.45) {
          this._stallExposureTimer = 0;
          s.isStalled = true;
          s.engineRunning = false;
          s.rpm = 0;
          s.cruiseControlSpeed = null;
          s.suspensionBounce += 0.025;
          busAudio.playGearShift();
        }
      } else {
        this._stallExposureTimer = Math.max(0, this._stallExposureTimer - dt * 2.5);
      }
    } else {
      this._stallExposureTimer = 0;
    }

    const driveDisengaged = s.doorOpen || s.parkingBrake || s.clutchPressed || outOfFuel || !s.engineRunning;
    const effectiveThrottle = driveDisengaged
      ? rawThrottle < 0
        ? rawThrottle
        : 0
      : rawThrottle;

    // Smooth steering wheel ramp & speed-dependent caster self-centering
    const inputRampRate = s.steerInput !== 0 ? 3.2 : 4.6;
    if (s.steerInput !== 0) {
      const delta = s.steerInput - this._smoothedSteerInput;
      const step = Math.sign(delta) * Math.min(Math.abs(delta), inputRampRate * dt);
      this._smoothedSteerInput += step;
    } else {
      const centerRate = 3.2 + Math.min(Math.abs(s.speedKmh) / 20, 3.0);
      this._smoothedSteerInput += (0 - this._smoothedSteerInput) * Math.min(1, centerRate * dt);
      if (Math.abs(this._smoothedSteerInput) < 0.01) this._smoothedSteerInput = 0;
    }

    const speedSteerFactor = 1.0 - Math.min(Math.abs(s.speedKmh) / 122, 0.52);
    // Damaged steering tie-rods & punctured tyres cause drift pull & wheel shimmy
    const steeringDeficit = Math.max(0, 100 - this.condition.steering) / 100;
    const tyreDeficit = Math.max(0, 50 - this.condition.tyres) / 50;
    const alignmentPull =
      (steeringDeficit > 0.12 || tyreDeficit > 0.1) && Math.abs(s.speedKmh) > 6
        ? (s.steeringPullSign * (steeringDeficit * 0.14 + tyreDeficit * 0.08) +
            (tyreDeficit > 0.15 ? Math.sin(this._roadPhase * 2.4) * tyreDeficit * 0.045 : 0)) *
          Math.min(1, Math.abs(s.speedKmh) / 45)
        : 0;
    const targetSteer = (this._smoothedSteerInput * this._maxSteerAngle * speedSteerFactor) + alignmentPull;
    s.steerAngle += (targetSteer - s.steerAngle) * Math.min(1, 11 * dt);

    // Indicator relay audio & auto-cancel
    if (s.leftIndicator || s.rightIndicator || s.hazardLights) {
      this._indicatorPhase += dt;
      const blinkOn = Math.sin(this._indicatorPhase * 8.5) > 0;
      if (blinkOn !== this._prevBlinkOn) {
        this._prevBlinkOn = blinkOn;
        busAudio.playIndicatorClick(blinkOn);
      }

      if (!s.hazardLights && Math.abs(s.speedKmh) > 5) {
        if ((s.leftIndicator && s.steerAngle > 0.22) || (s.rightIndicator && s.steerAngle < -0.22)) {
          this._indicatorEngagedTurnPeak = true;
        } else if (this._indicatorEngagedTurnPeak && Math.abs(s.steerAngle) < 0.07) {
          s.leftIndicator = false;
          s.rightIndicator = false;
          this._indicatorEngagedTurnPeak = false;
          busAudio.playIndicatorClick(false);
        }
      }
    }

    // Multi-level drivable surface, overhead enclosure & terrain slope calculation
    const baseBusY = s.y - this._rideHeightOffset;
    const surfInfo = getDrivableSurfaceInfo(s.x, s.z, baseBusY);
    s.underBridgeFactor = Number(surfInfo.shadowFactor.toFixed(3));
    s.inTunnelFactor = Number(surfInfo.tunnelFactor.toFixed(3));
    s.overheadClearanceM = Number(surfInfo.clearanceM.toFixed(2));
    s.structureLabel = surfInfo.structureName;
    s.inDeepWater = surfInfo.inDeepWater;
    const structureWaterCm =
      surfInfo.waterDepthM > 0.02 ? Math.min(55, Math.round(surfInfo.waterDepthM * 100)) : 0;
    s.waterDepthCm = Math.max(this._floodZoneDepthCm, structureWaterCm);

    if (surfInfo.isExpansionJoint && !this._wasOnExpansionJoint && Math.abs(s.speedKmh) > 12) {
      busAudio.playSuspensionThud(Math.min(0.65, 0.22 + (Math.abs(s.speedKmh) / 80) * 0.28));
      s.suspensionBounce += 0.016;
    }
    this._wasOnExpansionJoint = surfInfo.isExpansionJoint;

    const fxTmp = Math.sin(s.heading);
    const fzTmp = Math.cos(s.heading);
    const yFront = getDrivableSurfaceInfo(s.x + fxTmp * 2.5, s.z + fzTmp * 2.5, baseBusY).y;
    const yBack = getDrivableSurfaceInfo(s.x - fxTmp * 2.5, s.z - fzTmp * 2.5, baseBusY).y;
    const slope = (yFront - yBack) / 5.0; // tangent of hill / flyover ramp grade
    s.terrainPitch += (Math.atan(slope) - s.terrainPitch) * Math.min(1, 8 * dt);

    const massRatio = 11500 / Math.max(5500, s.totalMassKg);
    const footBrake = s.serviceBrakePedal > 0.05;

    let acceleration = 0;
    const manualAllowsForward = !s.manualGearbox || s.manualGearIndex > 0;
    const manualAllowsReverse = !s.manualGearbox ? s.isReverse : s.manualGearIndex === -1;

    const isManualReverseAccel = manualAllowsReverse && effectiveThrottle > 0 && !s.clutchPressed && !s.parkingBrake && !footBrake;
    const isAutoReverseAccel =
      !driveDisengaged &&
      !s.manualGearbox &&
      this._autoReverse &&
      !s.isReverse &&
      effectiveThrottle < 0 &&
      s.speedKmh <= 0.6 &&
      !s.handbrake &&
      !s.parkingBrake &&
      !footBrake;

    const doorInterlockHold = s.doorOpen && Math.abs(s.speedKmh) < 3.5;

    s.isBraking =
      doorInterlockHold ||
      s.handbrake ||
      s.parkingBrake ||
      footBrake ||
      (!s.isReverse && effectiveThrottle < 0 && s.speedKmh > 0.6) ||
      (s.isReverse && effectiveThrottle > 0 && s.speedKmh > 0.6) ||
      (s.isReverse && effectiveThrottle < 0 && s.speedKmh < -0.6);

    const shiftEngagement = this._shiftDelayTimer > 0 ? 0.15 : 1.0;
    const overheatScale = s.engineOverheat ? 0.8 : 1.0;
    if (isManualReverseAccel) {
      acceleration = -12.0 * effectiveThrottle * s.gripFactor * this._torqueBonus * this._categoryTorqueScale * massRatio * shiftEngagement * overheatScale;
    } else if (isAutoReverseAccel) {
      acceleration = 12.0 * effectiveThrottle * s.gripFactor * this._torqueBonus * this._categoryTorqueScale * massRatio * shiftEngagement * overheatScale;
    } else if (!s.isReverse && manualAllowsForward && effectiveThrottle > 0 && !s.handbrake && !s.parkingBrake && !footBrake) {
      const highGearLaunchBog =
        s.manualGearbox && s.manualGearIndex >= 3 && s.speedKmh < 7 ? 0.34 : 1.0;
      const gSpread = this._gearSpeedSpread;
      const gearCapFactor = s.manualGearbox
        ? s.manualGearIndex === 1
          ? Math.max(0.1, 1 - s.speedKmh / (16 * gSpread))
          : s.manualGearIndex === 2
          ? Math.max(0.14, 1 - Math.max(0, s.speedKmh - 16 * gSpread) / (14 * gSpread))
          : s.manualGearIndex === 3
          ? Math.max(0.18, 1 - Math.max(0, s.speedKmh - 30 * gSpread) / (15 * gSpread))
          : s.manualGearIndex === 4
          ? Math.max(0.22, 1 - Math.max(0, s.speedKmh - 46 * gSpread) / (16 * gSpread))
          : s.manualGearIndex === 5
          ? Math.max(0.25, 1 - Math.max(0, s.speedKmh - 62 * gSpread) / (16 * gSpread))
          : 1.0
        : 1.0;

      const engineHealthScale = 0.62 + 0.38 * (this.condition.engine / 100);
      const healthScale = (s.healthPct < 35 ? 0.68 : 1.0) * engineHealthScale;
      const turboSpool = s.rpm > 1100 ? 1.0 + Math.min(0.24, ((s.rpm - 1100) / 1100) * 0.24) : 0.92;
      const torqueMultiplier =
        (s.speedKmh < 14 ? 1.75 : s.speedKmh < 28 ? 1.48 : s.speedKmh < 44 ? 1.24 : s.speedKmh < 64 ? 1.02 : 0.84) *
        turboSpool;
      const tyreGripScale = 0.72 + 0.28 * (this.condition.tyres / 100);
      const effGrip = s.gripFactor * tyreGripScale;
      const tractionMod = s.speedKmh < 22 ? 0.58 + 0.42 * effGrip : 0.82 + 0.18 * effGrip;
      acceleration =
        19.2 *
        effectiveThrottle *
        torqueMultiplier *
        tractionMod *
        this._torqueBonus *
        this._categoryTorqueScale *
        gearCapFactor *
        highGearLaunchBog *
        healthScale *
        massRatio *
        shiftEngagement *
        overheatScale;
    }

    // Slope gravity effect (heavier bus feels steeper climb / descent!) + aerodynamic, surface & wet hydroplaning drag
    // Static hill-hold threshold prevents micro-undulation creep on nearly flat roads when parked/idling
    const effectiveSlope = Math.abs(slope) < 0.015 && Math.abs(s.speedKmh) < 0.35 && Math.abs(acceleration) < 0.01 ? 0 : slope;
    const slopeGravity = -effectiveSlope * (22.0 / Math.max(0.72, massRatio));
    const drag = s.speedKmh * 0.13;
    const hydroDrag =
      s.roadWetness > 0.65 && Math.abs(s.speedKmh) > 52
        ? Math.sign(s.speedKmh) * (s.roadWetness - 0.65) * 4.5
        : 0;
    const floodWaterDrag =
      s.waterDepthCm > 4 && Math.abs(s.speedKmh) > 1
        ? Math.sign(s.speedKmh) * (s.waterDepthCm / 32) * (3.2 + Math.abs(s.speedKmh) * 0.19)
        : 0;
    if (s.waterDepthCm > 24 && Math.abs(s.speedKmh) > 36 && s.engineRunning) {
      // Deep water hydro-lock stall if splashing too fast
      s.engineRunning = false;
      s.isStalled = true;
      s.cruiseControlSpeed = null;
      this.condition.engine = Math.max(20, Number((this.condition.engine - 4.5).toFixed(1)));
      this.condition.overall = computeOverallCondition(this.condition);
      s.healthPct = this.condition.overall;
      busAudio.playAirBrakeHiss();
    }
    const rollingResistance = (s.speedKmh > 0 ? 1.9 : s.speedKmh < 0 ? -1.9 : 0) * surf.rollingDragMult;

    // Downhill engine braking in low gears (1-3) + Electromagnetic/Exhaust Retarder (zero brake drum fade!)
    const gearNum = s.gear === '1' ? 1 : s.gear === '2' ? 2 : s.gear === '3' ? 3 : 0;
    const engineBrake =
      slope < -0.015 &&
      effectiveThrottle === 0 &&
      !s.clutchPressed &&
      gearNum >= 1 &&
      gearNum <= 3 &&
      s.speedKmh > 10 &&
      !s.isBraking
        ? (4 - gearNum) * 3.8 * Math.min(1, s.speedKmh / 15)
        : 0;

    const retarderEngaged =
      s.retarderOn &&
      !s.clutchPressed &&
      s.gear !== 'N' &&
      s.gear !== 'R' &&
      Math.max(0, effectiveThrottle) < 0.05 &&
      s.speedKmh > 10 &&
      !s.doorOpen &&
      !s.handbrake &&
      !s.parkingBrake;
    s.retarderActive = retarderEngaged;
    const retarderDecel = retarderEngaged
      ? (5.8 + Math.min(1, s.speedKmh / 65) * 6.5) * Math.min(1.1, massRatio)
      : 0;

    // Brake drum thermal buildup & fade on sustained highway/downhill braking
    const brakeLoad = s.isBraking && absSpdPre > 3
      ? absSpdPre * Math.max(0.3, s.serviceBrakePedal || (s.handbrake || s.parkingBrake ? 0.85 : 0.45)) * (slope < -0.02 ? 1.4 : 1.0)
      : 0;
    const wetCoolMult = 1 + s.roadWetness * 0.65;
    const brakeCoolRate = (2.4 + absSpdPre * 0.08) * wetCoolMult;
    const minBrakeAmbientTemp = Math.max(24, Math.min(48, s.ambientTempC + 6));
    s.brakeTempC = Math.max(
      minBrakeAmbientTemp,
      Math.min(480, s.brakeTempC + (brakeLoad * 0.62 - brakeCoolRate) * dt)
    );
    if (this._brakeFadeEnabled && s.brakeTempC > 260) {
      s.brakeFadeFactor = Number(
        Math.max(0.48, 1.0 - ((s.brakeTempC - 260) / 220) * 0.52).toFixed(3)
      );
    } else {
      s.brakeFadeFactor = 1.0;
    }

    let brakeDecel = 0;
    const minAir = Math.min(s.airPressurePrimary, s.airPressureSecondary);
    const airScale = minAir < 55 ? 0.36 : minAir < 70 ? 0.55 : s.lowAirPressure ? 0.74 : 1.0;
    const brakeHealthScale = 0.52 + 0.48 * (this.condition.brakes / 100);
    const absCapable =
      s.engineRunning &&
      (s.serviceBrakePedal > 0.55 || s.handbrake) &&
      absSpdPre > 10 &&
      s.gripFactor < 0.88;
    s.absActive = absCapable;
    const absModulation = absCapable
      ? 0.92 + Math.sin(this._roadPhase * 18) * 0.08
      : 1.0;

    if (s.parkingBrake || s.handbrake || doorInterlockHold) {
      brakeDecel = 36 * s.gripFactor * this._brakeBonus * this._categoryBrakeScale * airScale * s.brakeFadeFactor * brakeHealthScale * (0.88 + 0.12 * massRatio) * absModulation;
    } else if (s.isBraking) {
      const brakeIntensity = Math.max(s.serviceBrakePedal, Math.abs(effectiveThrottle));
      brakeDecel = 31 * brakeIntensity * s.gripFactor * this._brakeBonus * this._categoryBrakeScale * airScale * s.brakeFadeFactor * brakeHealthScale * (0.84 + 0.16 * massRatio) * absModulation;
    }

    const footBrakeNow = s.serviceBrakePedal > 0.08 && !s.handbrake && !s.parkingBrake;
    if (footBrakeNow && absSpdPre > 3) {
      this._serviceBrakeHoldTimer += dt;
    } else {
      if (!footBrakeNow && this._wasFootBraking && this._serviceBrakeHoldTimer > 0.22) {
        busAudio.playAirBrakeHiss(0.65);
      }
      this._serviceBrakeHoldTimer = 0;
    }
    this._wasFootBraking = footBrakeNow;

    if (s.isBraking && !this._wasBraking && Math.abs(s.speedKmh) > 4) {
      busAudio.playAirBrakeHiss();
      s.airPressurePrimary = Math.max(30, s.airPressurePrimary - 3.6);
      s.airPressureSecondary = Math.max(30, s.airPressureSecondary - 2.8);
      if (Math.min(s.airPressurePrimary, s.airPressureSecondary) < 88) busAudio.playWarningBeep();
    } else if (s.isBraking && s.serviceBrakePedal > 0.15) {
      s.airPressurePrimary = Math.max(30, s.airPressurePrimary - 0.65 * dt);
      s.airPressureSecondary = Math.max(30, s.airPressureSecondary - 0.45 * dt);
      if (s.lowAirPressure && Math.abs(s.speedKmh) > 5) {
        busAudio.playWarningBeep();
      }
    } else if (s.isBraking && s.lowAirPressure && Math.abs(s.speedKmh) > 5) {
      busAudio.playWarningBeep();
    }
    this._wasBraking = s.isBraking;
    if (Math.min(s.airPressurePrimary, s.airPressureSecondary) < 108) this._governorPurged = false;
    if (s.engineRunning && s.fuelPct > 0.1) {
      const compressorRate = (2.2 + Math.max(0, (s.rpm - 650) / 1800) * 2.5) * this._brakeBonus;
      s.airPressurePrimary = Math.min(120, s.airPressurePrimary + compressorRate * dt);
      s.airPressureSecondary = Math.min(120, s.airPressureSecondary + compressorRate * 0.94 * dt);
      if (s.airPressurePrimary >= 118.2 && s.airPressureSecondary >= 117.5 && !this._governorPurged) {
        this._governorPurged = true;
        busAudio.playAirBrakeHiss();
      }
    }
    s.airPressure = Math.min(s.airPressurePrimary, s.airPressureSecondary);
    this._lastSyncedAirMin = s.airPressure;
    s.lowAirPressure = s.airPressure < 88;
    // Spring emergency parking brake engages if pneumatic reserve falls critically low (<48 PSI) at low speed
    if (s.airPressure < 48 && Math.abs(s.speedKmh) < 12 && !s.parkingBrake) {
      s.parkingBrake = true;
      busAudio.playAirBrakeHiss();
    }

    if (s.isBraking) {
      if (s.speedKmh > 0) s.speedKmh = Math.max(0, s.speedKmh - brakeDecel * dt);
      else if (s.speedKmh < 0) s.speedKmh = Math.min(0, s.speedKmh + brakeDecel * dt);
    } else {
      s.speedKmh += (acceleration + slopeGravity - drag - rollingResistance - hydroDrag - floodWaterDrag - engineBrake - retarderDecel) * dt;
    }

    const activeTopSpeed = this._speedLimiter80 ? Math.min(80, this._maxForwardSpeed) : this._maxForwardSpeed;
    const damagedTopCap = s.healthPct < 35 ? Math.min(activeTopSpeed, 52) : activeTopSpeed;
    s.speedKmh = Math.max(-this._maxReverseSpeed, Math.min(damagedTopCap, s.speedKmh));
    if (doorInterlockHold && Math.abs(s.speedKmh) < 0.35) {
      s.speedKmh = 0;
    } else if (Math.abs(s.speedKmh) < 0.2 && Math.abs(acceleration) < 0.01 && Math.abs(effectiveSlope) < 0.015) {
      s.speedKmh = 0;
    }

    // 6-Speed Front + 1 Rear + 1 Neutral Transmission
    const absSpd = Math.abs(s.speedKmh);
    let gearMin = 0;
    let gearMax = 16;

    if (s.manualGearbox) {
      const idx = s.manualGearIndex;
      if (idx === -1) {
        s.gear = 'R';
        gearMin = 0;
        gearMax = 24;
      } else if (idx === 0) {
        s.gear = 'N';
      } else {
        s.gear = String(idx) as '1' | '2' | '3' | '4' | '5' | '6';
        const sp = this._gearSpeedSpread;
        const bands = [
          [0, 16 * sp],
          [11 * sp, 28 * sp],
          [22 * sp, 42 * sp],
          [36 * sp, 58 * sp],
          [50 * sp, 72 * sp],
          [64 * sp, 92 * sp],
        ];
        gearMin = bands[idx - 1][0];
        gearMax = bands[idx - 1][1];
      }
    } else {
      const sp = this._gearSpeedSpread;
      if (s.speedKmh < -0.4 || s.isReverse) {
        s.gear = 'R';
        gearMin = 0;
        gearMax = 24;
      } else if (absSpd < 0.4 && effectiveThrottle <= 0) {
        s.gear = 'N';
        gearMin = 0;
        gearMax = 12;
      } else if (absSpd < 13 * sp) {
        s.gear = '1';
        gearMin = 0;
        gearMax = 15 * sp;
      } else if (absSpd < 25 * sp) {
        s.gear = '2';
        gearMin = 10 * sp;
        gearMax = 27 * sp;
      } else if (absSpd < 39 * sp) {
        s.gear = '3';
        gearMin = 21 * sp;
        gearMax = 41 * sp;
      } else if (absSpd < 54 * sp) {
        s.gear = '4';
        gearMin = 35 * sp;
        gearMax = 56 * sp;
      } else if (absSpd < 68 * sp) {
        s.gear = '5';
        gearMin = 49 * sp;
        gearMax = 70 * sp;
      } else {
        s.gear = '6';
        gearMin = 63 * sp;
        gearMax = 88 * sp;
      }
    }

    if (s.gear !== this._prevGear) {
      this._prevGear = s.gear;
      s.gearShiftAnim = 1.0;
      if (s.manualGearbox && s.gear !== 'N') {
        this._shiftDelayTimer = 0.18;
      }
      if (s.engineRunning) busAudio.playGearShift();
    }

    if (!s.engineRunning) {
      s.rpm += (0 - s.rpm) * Math.min(1, 6 * dt);
      s.turboBoostBar += (0 - s.turboBoostBar) * Math.min(1, 6 * dt);
      const offTempTarget = 68 + (s.ambientTempC - 30) * 0.25;
      s.engineTempC += (offTempTarget - s.engineTempC) * Math.min(1, 0.15 * dt);
      s.oilPressureBar += (0 - s.oilPressureBar) * Math.min(1, 8 * dt);
      const elecDrainLoad =
        (s.headlightsOn ? 0.042 : s.parkingLightsOn ? 0.015 : 0) +
        (s.highBeam ? 0.032 : 0) +
        (s.cabinLightOn ? 0.014 : 0) +
        (s.hazardLights ? 0.012 : 0) +
        (s.manualWipers ? 0.012 : 0);
      if (elecDrainLoad > 0) {
        s.batteryVolts = Math.max(20.4, s.batteryVolts - elecDrainLoad * dt);
      } else {
        s.batteryVolts += (24.3 - s.batteryVolts) * Math.min(1, 3.2 * dt);
      }
    } else {
      const gearRatioNorm =
        s.gear === 'N' ? 0 : Math.max(0, Math.min(1, (absSpd - gearMin) / Math.max(10, gearMax - gearMin)));
      const revClutch = s.clutchPressed || s.gear === 'N' ? Math.max(0, rawThrottle) * 1150 : 0;
      const crankFlare = this._crankTimer > 0 ? Math.sin((this._crankTimer / 0.34) * Math.PI) * 310 : 0;
      const targetRpm =
        s.gear === 'N' || s.clutchPressed
          ? 680 + crankFlare + revClutch
          : 820 + crankFlare * 0.4 + gearRatioNorm * 1620 + Math.abs(effectiveThrottle) * 165;
      s.rpm += (targetRpm - s.rpm) * Math.min(1, 9.5 * dt);

      const engineHealthOil = 0.45 + 0.55 * (this.condition.engine / 100);
      const targetOil = (2.7 + Math.min(2.8, Math.max(0, (s.rpm - 650) / 1700) * 2.6)) * engineHealthOil;
      s.oilPressureBar += (targetOil - s.oilPressureBar) * Math.min(1, 6 * dt);
      const loadSag =
        (s.headlightsOn ? 0.12 : 0) + (s.highBeam ? 0.18 : 0) + (s.cabinLightOn ? 0.08 : 0);
      const alternatorHealthOk = this.condition.engine >= 42;
      const targetBatt =
        this._crankTimer > 0
          ? 22.6
          : alternatorHealthOk
            ? 27.9 + Math.min(0.55, (s.rpm - 650) / 3400) - loadSag
            : 24.4 - loadSag;
      s.batteryVolts += (targetBatt - s.batteryVolts) * Math.min(1, 5 * dt);

      const targetBoost =
        Math.max(0, effectiveThrottle) * (s.rpm > 1050 ? Math.min(1.4, (s.rpm - 900) / 1000) : 0.1) * this._torqueBonus;
      s.turboBoostBar += (targetBoost - s.turboBoostBar) * Math.min(1, 5.2 * dt);

      const loadFactor = 1.0 + Math.max(0, (s.totalMassKg - 11000) / 14000);
      const hillFuelMult = slope > 0.01 ? 1 + Math.min(0.65, slope * 14) : slope < -0.02 ? 0.65 : 1.0;
      const fuelBurn =
        (0.00075 + Math.max(0, effectiveThrottle) * 0.0038 + (s.rpm / 2600) * 0.0018) *
        loadFactor *
        hillFuelMult *
        this._fuelSaverMult *
        this._fuelBurnRealismMult *
        this._fuelBurnClassMult *
        dt;
      s.fuelPct = Math.max(0, s.fuelPct - fuelBurn);
      const radiatorPenalty = Math.max(0, 100 - this.condition.radiator) * 0.34;
      const ambientOffset = (s.ambientTempC - 30) * 0.28;
      const targetTemp =
        79 +
        ambientOffset +
        (s.rpm - 680) / 140 +
        (slope > 0.01 ? 5 : 0) +
        (s.healthPct < 45 ? 10 : 0) +
        radiatorPenalty;
      const heatRate = 0.35 + Math.max(0, 100 - this.condition.radiator) * 0.012;
      s.engineTempC += (targetTemp - s.engineTempC) * Math.min(1, heatRate * dt);
    }

    // Driver fatigue & coach mud accumulation while rolling (calibrated for 30-120 min long-haul routes)
    if (absSpd > 4) {
      s.fatiguePct = Math.min(100, s.fatiguePct + dt * 0.045);
      const mudRate =
        s.waterDepthCm > 8 ? 0.36 : s.weather === 'rain' || s.weather === 'thunderstorm' ? 0.14 : 0.025;
      s.dirtinessPct = Math.min(100, s.dirtinessPct + dt * mudRate);
    }

    const speedMs = (s.speedKmh * 1000) / 3600;
    const stepKm = (Math.abs(speedMs) * dt) / 1000;
    s.odometerKm += stepKm;
    s.tripKm += stepKm;

    // Gradual distance/terrain tyre & thermal brake pad wear across intercity highways and ghats
    const loadWearMult = 1.0 + Math.max(0, (s.totalMassKg - 11000) / 16000);
    const surfWearMult = surf.type === 'pothole' ? 2.2 : surf.type === 'gravel' ? 1.7 : 1.0;
    this._tyreWearAccum += stepKm * 0.022 * loadWearMult * surfWearMult * (s.isDrifting ? 3.5 : 1.0);
    if (s.isBraking && absSpd > 6) {
      const thermalBrakeMult = s.brakeTempC > 220 ? 2.1 : 1.0;
      const hillBrakeMult = slope < -0.02 ? 1.45 : 1.0;
      this._brakeWearAccum += dt * 0.0014 * thermalBrakeMult * hillBrakeMult;
    }
    let condChanged = false;
    if (this._tyreWearAccum >= 0.1) {
      const dec = Math.floor(this._tyreWearAccum * 10) / 10;
      this._tyreWearAccum -= dec;
      this.condition.tyres = Math.max(15, Number((this.condition.tyres - dec).toFixed(1)));
      condChanged = true;
    }
    if (this._brakeWearAccum >= 0.1) {
      const dec = Math.floor(this._brakeWearAccum * 10) / 10;
      this._brakeWearAccum -= dec;
      this.condition.brakes = Math.max(15, Number((this.condition.brakes - dec).toFixed(1)));
      condChanged = true;
    }
    if (condChanged) {
      this.condition.overall = computeOverallCondition(this.condition);
      s.healthPct = this.condition.overall;
    }

    s.roughnessVib = Number(
      Math.min(
        1,
        (surf.rumbleIntensity * 1.35 + (1 - Math.min(1, this.condition.steering / 100)) * 0.45) *
          Math.min(1, Math.abs(speedMs) / 14)
      ).toFixed(3)
    );

    // Ackermann steering
    if (Math.abs(s.steerAngle) > 0.001 && Math.abs(speedMs) > 0.05) {
      const turnRate = (speedMs / this._wheelbase) * Math.sin(s.steerAngle);
      s.heading += turnRate * dt;
    }

    // Wet drift / lateral slip
    const tyreGripBonusScale = 0.72 + 0.28 * (this.condition.tyres / 100);
    const lateralDemand = Math.abs(speedMs * Math.sin(s.steerAngle));
    const gripThreshold = 3.5 * s.gripFactor * tyreGripBonusScale;
    if (lateralDemand > gripThreshold && Math.abs(speedMs) > 3.5) {
      const slipExcess = (lateralDemand - gripThreshold) / 3.0;
      const targetDrift = s.steerAngle * slipExcess * 0.42;
      s.driftAngle += (targetDrift - s.driftAngle) * Math.min(1, 4.2 * dt);
      s.isDrifting = Math.abs(s.driftAngle) > 0.035;
      if (s.isDrifting) busAudio.playTireSkid();
    } else {
      s.driftAngle += (0 - s.driftAngle) * Math.min(1, 7 * dt);
      s.isDrifting = false;
    }

    this._forward.set(Math.sin(s.heading), 0, Math.cos(s.heading));
    this._lateral.set(Math.cos(s.heading), 0, -Math.sin(s.heading));

    let nextX = s.x + this._forward.x * speedMs * dt + this._lateral.x * s.driftAngle * speedMs * dt * 0.6;
    let nextZ = s.z + this._forward.z * speedMs * dt + this._lateral.z * s.driftAngle * speedMs * dt * 0.6;

    // 3-Sphere Full-Chassis Collision (tracks exact impact point for localized damage!)
    let hitObstacle = false;
    let firstHitX = nextX + this._forward.x * 4.5;
    let firstHitZ = nextZ + this._forward.z * 4.5;
    let firstHitKind = 'building';
    const sphereRadius = 1.28;
    const spineOffsets = [3.1, 0, -2.9];

    const busBottomY = baseBusY - 0.25;
    const busTopY = baseBusY + 3.6;

    for (const c of colliders) {
      if (
        (c.maxY !== undefined && busBottomY > c.maxY) ||
        (c.minY !== undefined && busTopY < c.minY)
      ) {
        continue;
      }
      for (const offset of spineOffsets) {
        const sx = nextX + this._forward.x * offset;
        const sz = nextZ + this._forward.z * offset;
        const closestX = Math.max(c.minX, Math.min(sx, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(sz, c.maxZ));
        const dx = sx - closestX;
        const dz = sz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < sphereRadius * sphereRadius) {
          if (!hitObstacle) {
            firstHitX = closestX;
            firstHitZ = closestZ;
            firstHitKind = c.kind || 'building';
          }
          hitObstacle = true;
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const push = sphereRadius - dist + 0.03;
            nextX += (dx / dist) * push;
            nextZ += (dz / dist) * push;
          } else {
            const dLeft = Math.abs(sx - c.minX);
            const dRight = Math.abs(c.maxX - sx);
            const dTop = Math.abs(sz - c.minZ);
            const dBot = Math.abs(c.maxZ - sz);
            const minD = Math.min(dLeft, dRight, dTop, dBot);
            if (minD === dLeft) nextX -= dLeft + sphereRadius;
            else if (minD === dRight) nextX += dRight + sphereRadius;
            else if (minD === dTop) nextZ -= dTop + sphereRadius;
            else nextZ += dBot + sphereRadius;
          }
          break;
        }
      }
    }

    // Clamp to expanded Tamil Nadu regional bounds
    nextX = Math.max(ROAD_NETWORK.minX - 6, Math.min(ROAD_NETWORK.maxX + 6, nextX));
    nextZ = Math.max(ROAD_NETWORK.minZ - 6, Math.min(ROAD_NETWORK.maxZ + 6, nextZ));

    s.x = nextX;
    s.z = nextZ;

    let collisionApplied = false;
    let obstacleOutcome: LocalizedCollisionOutcome | null = null;
    if (hitObstacle && Math.abs(s.speedKmh) > 3.5) {
      const targetLabel =
        firstHitKind === 'barrier'
          ? 'Road Barrier'
          : firstHitKind === 'tree'
            ? 'Roadside Tree'
            : firstHitKind === 'terminal'
              ? 'Terminal Pillar'
              : 'Building / Structure';
      obstacleOutcome = this.handleLocalizedCollision({
        targetType: firstHitKind,
        targetLabel,
        targetMassKg: 28000,
        hitWorldX: firstHitX,
        hitWorldZ: firstHitZ,
        impulseFactor: 1.0,
      });
      collisionApplied = obstacleOutcome.applied;
    } else if (hitObstacle) {
      s.speedKmh *= 0.4;
    }

    this._roadPhase += Math.abs(speedMs) * dt * 1.4;
    const suspDamageBoost = 1.0 + (Math.max(0, 100 - this.condition.suspension) / 100) * 1.35;
    const tyreWobbleAmp = (Math.max(0, 100 - this.condition.tyres) / 100) * 0.025;
    const surfaceRippleAmp = (0.018 + surf.rumbleIntensity * 0.022 + tyreWobbleAmp) * suspDamageBoost * this._suspensionTravelMult;
    const roadRipple =
      Math.abs(speedMs) > 1.5
        ? Math.sin(this._roadPhase * (1 + surf.rumbleIntensity * 1.2)) *
          surfaceRippleAmp *
          Math.min(1, Math.abs(speedMs) / 14)
        : 0;
    const loadSag = -Math.min(0.05, (s.passengersOnboard / 60) * 0.035) * this._suspensionTravelMult;

    // Deterministic speed breakers & monsoon potholes outside intersections
    let bumpImpulse = 0;
    if (absSpd > 10) {
      const bx = Math.round(s.x / 220);
      const bz = Math.round(s.z / 220);
      const inBumpStrip = Math.abs(s.x % 220) < 2.4 || Math.abs(s.z % 220) < 2.4;
      const bucket = `${bx}_${bz}`;
      if (inBumpStrip && bucket !== this._lastBumpBucket && ((bx * 31 + bz * 17) & 3) === 0) {
        this._lastBumpBucket = bucket;
        const surfBumpBoost = surf.type === 'pothole' ? 1.45 : surf.type === 'gravel' ? 1.25 : 1.0;
        const bumpStrength = (0.042 + s.roadWetness * 0.028) * surfBumpBoost * suspDamageBoost * this._suspensionTravelMult * Math.min(1.4, absSpd / 36);
        bumpImpulse = bumpStrength;
        s.pitchTilt += (Math.random() - 0.5) * 0.022 * suspDamageBoost * this._suspensionTravelMult;
        busAudio.playSuspensionThud(Math.min(1, absSpd / 48));
        if (absSpd > 58 && this._damageMultiplier >= 1.0) {
          this.condition.suspension = Math.max(10, Number((this.condition.suspension - 0.6).toFixed(1)));
          this.condition.overall = computeOverallCondition(this.condition);
          s.healthPct = this.condition.overall;
        }
      } else if (!inBumpStrip) {
        this._lastBumpBucket = '';
      }
    }

    s.suspensionBounce += (roadRipple + loadSag - s.suspensionBounce) * Math.min(1, 14 * dt) + bumpImpulse;
    const postMoveSurf = getDrivableSurfaceInfo(s.x, s.z, baseBusY);
    s.y = postMoveSurf.y + this._rideHeightOffset + s.suspensionBounce;

    const loadRollMult = (1.0 + Math.min(0.32, (s.passengersOnboard / 60) * 0.25)) * (1 + (100 - this.condition.suspension) * 0.004) * this._suspensionRollMult;
    const targetRoll = (-s.steerAngle * (speedMs / 11.5) * 0.13 + s.driftAngle * 0.09) * loadRollMult;
    s.rollTilt += (targetRoll - s.rollTilt) * Math.min(1, 7.5 * dt);

    const luggagePitchBias =
      s.luggageBalance === 'front' ? 0.008 : s.luggageBalance === 'rear' ? -0.008 : 0;
    const targetPitch =
      (s.isBraking && absSpd > 2 ? 0.052 : s.retarderActive ? 0.022 : -Math.max(0, effectiveThrottle) * 0.024) +
      luggagePitchBias;
    s.pitchTilt += (targetPitch - s.pitchTilt) * Math.min(1, 9.5 * dt);

    busAudio.updateEngine(s.speedKmh, effectiveThrottle, s.rpm);
    busAudio.setRetarderState(s.retarderActive && s.engineRunning, s.speedKmh);
    return { hitObstacle, collisionApplied, obstacleOutcome };
  }
}
