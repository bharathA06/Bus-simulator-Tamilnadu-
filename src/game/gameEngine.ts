import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BUS_LIVERIES,
  BUS_STOPS,
  CAMERA_MODES,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  ROUTES,
  TIME_OF_DAY_PRESETS,
  TRAFFIC_RULES,
  WEATHER_PRESETS,
  BusLivery,
  BusStop,
  RoadCategory,
  RoadSurfaceType,
  RouteDefinition,
  TimeOfDayId,
  WeatherId,
  getNearestHighwayCorridor,
  getTerrainHeight,
} from './constants';
import {
  BUS_SHOP_SPECS,
  BusCustomization,
  ControlScheme,
  CrashReport,
  DayNightCycleSpeedMode,
  GameMode,
  GameSettings,
  RepairServiceId,
  SpeedUnit,
  TrafficDensity,
  TrafficSpeedMode,
  VehicleConditionState,
  calculateRefuelEstimate,
  calculateRepairCost,
  calculateSelectiveRepairCost,
  calculateWashCost,
  getEffectiveGraphics,
  getEffectiveRealism,
} from './gameStore';
import {
  CockpitActionId,
  createAiBus,
  createCoimbatoreBus,
  createPassengerCharacter,
} from './proceduralModels';
import { getCockpitVariantProfile } from './textures';
import { buildCoimbatoreCity } from './cityEnvironment';
import { createTrafficSystem } from './trafficSystem';
import { BusPhysics, LocalizedCollisionOutcome } from './busPhysics';
import { busAudio } from '../audio/busAudio';
import {
  ManeuverType,
  SignalLight,
  checkWrongWay,
  computeAmbientTempC,
  getCategoryCruiseMs,
  getDistanceFromRoutePolyline,
  getRailCrossingState,
  getSignalState,
  getZoneSpeedLimit,
  navigationGraph,
} from './navigationSystem';
import { ConvoyPeerTelemetry } from './convoySync';
import {
  computeAspectCompensatedFov,
  computeChaseDistanceAspectScale,
  getViewportDimensions,
} from './responsiveHud';
import { TerminalOperationsState, TerminalOperationsTracker } from './terminalSystem';
import {
  BreakdownState,
  CabinComfortState,
  ControlRoomCall,
  ControlRoomLogEntry,
  ControlRoomManager,
  DriverOutboundActionId,
  FESTIVAL_PROFILES,
  FestivalId,
  LuggageBalance,
  LuggageManifestState,
  MedicalEmergencyState,
  ParkingAssistState,
  PassengerBreakRequest,
  PreTripCheckId,
  PreTripInspectionState,
  ReplayCameraMode,
  ReplayIncidentBookmark,
  SEASON_PROFILES,
  ScheduleAdherenceState,
  ScheduledConvoyBus,
  SeasonId,
  VehicleDocumentsState,
  WildlifeCrossingState,
  buildPreTripChecks,
  computeRouteConvoySchedule,
  createDefaultVehicleDocuments,
  evaluateDocumentCompliance,
  getLuggageCapacityByCategory,
  pickWildlifeSpecies,
} from './controlRoomSystem';

export interface RuleAlertEvent {
  id: number;
  text: string;
  amount: number;
  isFine: boolean;
}

export interface FacilityPrompt {
  type:
    | 'toll'
    | 'petrol'
    | 'rail_crossing'
    | 'bridge'
    | 'rest_stop'
    | 'police_check'
    | 'construction'
    | 'speed_camera'
    | 'school_zone'
    | 'hospital'
    | 'flood_zone';
  name: string;
  maxSpeedKmh?: number;
  gateClosed?: boolean;
  waterDepthCm?: number;
}

export interface ReplayFrame {
  t: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  speedKmh: number;
  gear: string;
}

export type SpecialCameraView = 'none' | 'cabin' | 'cabin_front' | 'cabin_rear' | 'wheel' | 'reverse' | 'cinematic';

export interface GameTelemetry {
  speedKmh: number;
  rpm: number;
  airPressure: number;
  airPressurePrimary: number;
  airPressureSecondary: number;
  fuelPct: number;
  engineTempC: number;
  engineRunning: boolean;
  fatiguePct: number;
  healthPct: number;
  dirtinessPct: number;
  ticketsIssued: number;
  radioStationId: number;
  seatOffsetY: number;
  mirrorWide: boolean;
  announcementText: string | null;
  gear: string;
  currentStopName: string;
  currentStopTamil: string;
  passengerGroup: string;
  nextStopDistanceMeters: number;
  isAtStop: boolean;
  canOpenDoors: boolean;
  doorsOpen: boolean;
  parkingBrake: boolean;
  clutchPressed: boolean;
  manualGearbox: boolean;
  passengersBoarded: number;
  passengersOnboard: number;
  totalMassKg: number;
  totalPassengers: number;
  totalEarnings: number;
  fuelSpentTrip: number;
  tollsPaidTrip: number;
  passengerSatisfaction: number;
  timeRemaining: number;
  routeCompleted: boolean;
  missionFailed: boolean;
  activeRoute: RouteDefinition;
  cameraMode: number;
  specialCameraView?: SpecialCameraView;
  timeOfDay: TimeOfDayId;
  weather: WeatherId;
  targetWeather: WeatherId;
  weatherBlend: number;
  rainIntensity: number;
  mistIntensity: number;
  roadWetness: number;
  windshieldOcclusion: number;
  wiperSweepPhase: number;
  dynamicWeatherEnabled: boolean;
  engineOverheat: boolean;
  lowAirPressure: boolean;
  gripFactor: number;
  isDrifting: boolean;
  isBraking: boolean;
  steerAngle: number;
  leftIndicator: boolean;
  rightIndicator: boolean;
  hazardLights: boolean;
  wipersOn: boolean;
  cruiseSpeed: number | null;
  headlightsOn: boolean;
  parkingLightsOn: boolean;
  highBeam: boolean;
  activeHornId: number;
  livery: BusLivery;
  busX: number;
  busZ: number;
  busHeading: number;
  nextStopX: number;
  nextStopZ: number;
  nextManeuver: ManeuverType;
  maneuverDistance: number;
  nextRoadName: string;
  routePolyline: Array<{ x: number; z: number }>;
  trafficDots: Array<{ x: number; z: number }>;
  convoyPeers: Array<{ peerId: string; driverName: string; x: number; z: number; speedKmh: number }>;
  isWrongWay: boolean;
  isSpeeding: boolean;
  zoneSpeedLimitKmh: number;
  upcomingSignal: SignalLight | null;
  upcomingSignalDistance: number;
  ruleAlert: RuleAlertEvent | null;
  nearFacilityPrompt: FacilityPrompt | null;
  gameMode: 'free' | 'career';
  speedUnit: 'kmh' | 'mph';
  estimatedArrivalSec: number;
  totalDistanceTraveledM: number;
  isReplaying: boolean;
  replayPaused: boolean;
  replayProgressPct: number;
  replayFrameCount: number;
  replaySpeedMult: 1 | 2;
  collisionsCountTrip: number;
  brakeTempC: number;
  brakeFadeFactor: number;
  isStalled: boolean;
  surfaceType: RoadSurfaceType;
  surfaceLabel: string;
  turboBoostBar: number;
  retarderOn?: boolean;
  retarderActive?: boolean;
  mirrorPeek: 'left' | 'right' | null;
  dayNightCycleSpeed: DayNightCycleSpeedMode;
  wiperSpeed: 0 | 1 | 2 | 3;
  odometerKm: number;
  tripKm: number;
  batteryVolts: number;
  oilPressureBar: number;
  absActive: boolean;
  seatbeltOn: boolean;
  checkEngine: boolean;
  cabinLightOn: boolean;
  dashBrightness: number;
  mirrorYawOffset: number;
  mirrorPitchOffset: number;
  cockpitVariantLabel: string;
  highwayCode: string;
  roadCategory: RoadCategory;
  noOvertaking: boolean;
  nextTownName: string;
  nextTownDistanceMeters: number;
  upcomingJunctionName: string;
  routeTotalDistanceMeters: number;
  routeRemainingMeters: number;
  routeProgressPct: number;
  boardingProgress?: { current: number; target: number; boardedFare: number } | null;
  refuelCostEstimate?: number;
  repairCostEstimate?: number;
  vehicleCondition?: VehicleConditionState;
  latestCrashReport?: CrashReport | null;
  damageInspectionMode: boolean;
  terminalOps?: TerminalOperationsState | null;
  seatedPassengers?: number;
  standingPassengers?: number;
  seatCapacity?: number;
  passengerDestinations?: Array<{ stopName: string; count: number }>;
  luggageOpen?: boolean;
  hasLuggageBays?: boolean;
  ambientTempC?: number;
  railGateClosed?: boolean;
  perfStats?: PerfStats;
  preTripState?: PreTripInspectionState;
  controlRoomCall?: ControlRoomCall | null;
  controlRoomLogs?: ControlRoomLogEntry[];
  controlRoomUnread?: number;
  gpsRecalculating?: boolean;
  routeDeviationM?: number;
  hospitalDiversionTarget?: { name: string; x: number; z: number } | null;
  luggageManifest?: LuggageManifestState;
  breakRequest?: PassengerBreakRequest | null;
  blindSpotLeft?: boolean;
  blindSpotRight?: boolean;
  blindSpotWarning?: string | null;
  waterDepthCm?: number;
  replayCameraMode?: ReplayCameraMode;
  replayIncidents?: ReplayIncidentBookmark[];
  parkingAssist?: ParkingAssistState | null;
  breakdownState?: BreakdownState | null;
  season?: SeasonId;
  festival?: FestivalId;
  scheduleStatus?: ScheduleAdherenceState;
  vehicleDocuments?: VehicleDocumentsState;
  cabinComfort?: CabinComfortState;
  wildlifeAlert?: WildlifeCrossingState | null;
  aiRouteConvoy?: ScheduledConvoyBus[];
  dynamicPotholeCount?: number;
  reputationDelta?: number;
  structureLabel?: string;
  overheadClearanceM?: number;
  inTunnel?: boolean;
  underBridge?: boolean;
}

export interface PerfStats {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  activeChunks: number;
  activeTraffic: number;
  memoryMb: number;
  pixelRatio: number;
  qualityLevel: 'low' | 'medium' | 'high' | 'ultra';
}

export class GameEngine {
  private mount: HTMLDivElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean = false;
  private frameId: number = 0;
  private clock = new THREE.Clock();
  private targetFps: 30 | 60 | 0 = 60;
  private lastRenderMs = 0;
  private viewRadius = 420;
  private currentPixelRatio = 1.35;
  private currentQuality: 'low' | 'medium' | 'high' | 'ultra' = 'medium';
  private adaptiveQualityEnabled = true;
  private lowFpsAccum = 0;
  private frameCountAccum = 0;
  private fpsMonitorElapsed = 0;
  private emaFps = 60;
  private emaFrameMs = 16.6;
  private telemetryEmitAccum = 0;
  private forceTelemetryFlush = true;
  private voiceNavEnabled = true;
  private lastVoiceNavStepKey = '';
  private resizeObserver?: ResizeObserver;
  private orientationResizeTimer: number = 0;
  private pendingTimeouts = new Set<number>();
  private lastViewportW: number = 0;
  private lastViewportH: number = 0;
  private isDocumentHidden: boolean = typeof document !== 'undefined' ? document.hidden : false;
  private isDisposed: boolean = false;
  private scheduleNextFrameFn?: () => void;
  private mirrorRtScaleKey: 'medium' | 'high' | 'ultra' = 'medium';

  private scheduleTimeout(fn: () => void, delayMs: number) {
    const id = window.setTimeout(() => {
      this.pendingTimeouts.delete(id);
      fn();
    }, delayMs);
    this.pendingTimeouts.add(id);
  }

  // Lighting
  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private ambientLight!: THREE.AmbientLight;
  private showcaseSpotLight!: THREE.SpotLight;
  private showcaseRimLight!: THREE.DirectionalLight;
  private showcaseHeadlightConeGroup!: THREE.Group;
  private showcaseStopId: string = BUS_STOPS[0].id;
  private trafficDensityCache: TrafficDensity = 'normal';
  private trafficSpeedCache: TrafficSpeedMode = 'normal';
  private envMapTexture: THREE.Texture | null = null;

  // Subsystems
  private physics: BusPhysics;
  private busModel!: ReturnType<typeof createCoimbatoreBus>;
  private cityEnvironment!: ReturnType<typeof buildCoimbatoreCity>;
  private trafficSystem!: ReturnType<typeof createTrafficSystem>;

  // Convoy Multiplayer Peer Buses
  private convoyPeers: ConvoyPeerTelemetry[] = [];
  private convoyMeshes = new Map<string, { group: THREE.Group; liveryId: string }>();

  // 3D GPS Holographic Path Guide
  private gpsGuideLine!: THREE.Line;
  private gpsGuideGeom!: THREE.BufferGeometry;
  private gpsGuideMat!: THREE.LineBasicMaterial;
  private chevGeom!: THREE.ConeGeometry;
  private chevMat!: THREE.MeshBasicMaterial;
  private gpsChevrons: THREE.Mesh[] = [];
  private navRefreshTimer = 0;
  private dashRefreshTimer = 0;
  private cachedAdvice = navigationGraph.computeAdvice(-14394.8, -9900, 0, BUS_STOPS[0], 0);
  private renderOriginX = 0;
  private renderOriginZ = 0;
  private routeLegDistancesMeters: number[] = [];
  private routeLegEtaSeconds: number[] = [];
  private routeTotalDistanceMeters = 0;

  // Game Route State
  private activeRoute: RouteDefinition = ROUTES[0];
  private currentStopIndex: number = 0;
  private currentLivery: BusLivery = BUS_LIVERIES[0];
  private activeCustomization?: BusCustomization;
  private cameraMode: number = 0; // Default 0: Driver Cockpit
  private timeOfDay: TimeOfDayId = 'day';
  private weather: WeatherId = 'sunny';
  private fromWeather: WeatherId = 'sunny';
  private targetWeather: WeatherId = 'sunny';
  private weatherBlend: number = 1.0;
  private weatherHoldTimer: number = 46;
  private skyDomeAppliedForTarget: boolean = true;
  private dynamicWeatherEnabled: boolean = true;
  private rainIntensity: number = 0;
  private mistIntensity: number = 0;
  private roadWetness: number = 0;
  private postRainBloom: number = 0;
  private wiperHintCooldown: number = 0;
  private headlightsOn: boolean = false;
  private parkingLightsOn: boolean = false;
  private highBeam: boolean = false;
  private activeHornId: number = 0;

  // Pre-allocated weather color scratch objects (zero per-frame allocations)
  private readonly _bgColor = new THREE.Color(0x60a5fa);
  private readonly _fogExp = new THREE.FogExp2(0x93c5fd, 0.0026);
  private readonly _fromSkyCol = new THREE.Color();
  private readonly _toSkyCol = new THREE.Color();
  private readonly _fromFogCol = new THREE.Color();
  private readonly _toFogCol = new THREE.Color();
  private readonly _fromHemiCol = new THREE.Color();
  private readonly _toHemiCol = new THREE.Color();

  // Rule Enforcement & Facilities Cooldowns
  private ruleAlert: RuleAlertEvent | null = null;
  private ruleAlertTimer = 0;
  private ruleAlertSeq = 0;
  private wrongWayCooldown = 0;
  private noOvertakingCooldown = 0;
  private speedFineCooldown = 0;
  private lastRedLightJunction = '';
  private redLightCooldown = 0;
  private lastTollPaidId = '';
  private lastPoliceCheckId = '';
  private lastSpeedCamId = '';
  private lastRailViolationId = '';
  private nearFacilityPrompt: FacilityPrompt | null = null;
  private railGateClosed = false;
  private ignitionReminderCooldown = 0;
  private driveLockReminderCooldown = 0;
  private terminalTracker = new TerminalOperationsTracker();
  private lastTerminalOps: TerminalOperationsState | null = null;
  private terminalGateFineCooldown = 0;
  private prevInTerminalZone = false;
  private lastComfortSampleSpeedKmh = 0;
  private passengerComfortCooldown = 0;
  private smoothnessRecoverAccum = 0;
  private sustainedOverspeedTimer = 0;
  private luggageOpen = false;
  private passengerManifest: Map<string, number> = new Map();

  // Cab & Operations State
  private radioStationId = 1;
  private seatOffsetY = 0;
  private mirrorWide = false;
  private mirrorYawOffset = 0;
  private mirrorPitchOffset = 0;
  private cabinLightOn = false;
  private dashBrightness = 0.9;
  private mirrorsEnabled = true;
  private mirrorLiveAttached = false;
  private mirrorFrameIndex = 0;
  private dashChimeCooldown = 0;
  private busLeftMirrorRT: THREE.WebGLRenderTarget | null = null;
  private busRightMirrorRT: THREE.WebGLRenderTarget | null = null;
  private interiorMirrorRT: THREE.WebGLRenderTarget | null = null;
  private busLeftMirrorCam!: THREE.PerspectiveCamera;
  private busRightMirrorCam!: THREE.PerspectiveCamera;
  private interiorMirrorCam!: THREE.PerspectiveCamera;
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _pointerNdc = new THREE.Vector2();
  private ticketsIssued = 0;
  private announcementText: string | null = null;
  private announcementTimer = 0;

  // Trip Replay Recorder & Player
  private replayFrames: ReplayFrame[] = [];
  private replayRecordTimer = 0;
  private isReplaying = false;
  private replayPaused = false;
  private replayCursor = 0;
  private replaySpeedMult: 1 | 2 = 1;
  private replayElapsed = 0;
  private replayCameraMode: ReplayCameraMode = 'dashcam';
  private replayIncidents: ReplayIncidentBookmark[] = [];

  // Control Room, Compliance, Seasonal, Luggage & Safety Systems
  private controlRoom = new ControlRoomManager();
  private preTripState: PreTripInspectionState = { status: 'pending', items: [], scorePct: 100 };
  private luggageManifest: LuggageManifestState = {
    smallCount: 0,
    mediumCount: 0,
    heavyCount: 0,
    totalWeightKg: 0,
    maxCapacityKg: 480,
    balance: 'balanced',
  };
  private breakRequest: PassengerBreakRequest | null = null;
  private breakSpawnTimer = 48;
  private medicalEmergency: MedicalEmergencyState | null = null;
  private breakdownState: BreakdownState | null = null;
  private overheatSustainedSec = 0;
  private blindSpotLeft = false;
  private blindSpotRight = false;
  private blindSpotWarning: string | null = null;
  private blindSpotCooldown = 0;
  private parkingAssist: ParkingAssistState | null = null;
  private patchedRoadZones: Array<{ x: number; z: number }> = [];
  private dynamicPotholes: Array<{ x: number; z: number; severity: number }> = [];
  private potholeWearAccum = 0;
  private tunnelHeadlightAlertCooldown = 0;
  private deepWaterWarningCooldown = 0;
  private wildlifeState: WildlifeCrossingState | null = null;
  private wildlifeSpawnCooldown = 36;
  private wildlifePhase = 0;
  private wildlifeMoveVx = 0;
  private wildlifeMoveVz = 0;
  private aiRouteConvoy: ScheduledConvoyBus[] = [];
  private gpsRecalculating = false;
  private routeDeviationM = 0;
  private offRouteRecalcCooldown = 0;
  private season: SeasonId = 'summer';
  private festival: FestivalId = 'none';
  private vehicleDocuments: VehicleDocumentsState = createDefaultVehicleDocuments();
  private cabinComfort: CabinComfortState = {
    windowsOpen: false,
    curtainsClosed: false,
    acOn: true,
    readingLightsOn: false,
    seatsReclined: false,
  };
  private crossingGraceSec = 0;
  private scheduleGraceSec = 0;
  private routeElapsedSec = 0;
  private schoolZoneCooldown = 0;
  private floodWarningCooldown = 0;
  private reputationDelta = 0;
  private currentWeatherFloodLevel = 0;
  private equippedUpgradesCache: string[] = [];

  // Particles
  private rainLines!: THREE.LineSegments;
  private rainGeom!: THREE.BufferGeometry;
  private rainMat!: THREE.LineBasicMaterial;
  private rainCount = 1800;
  private sprayPoints!: THREE.Points;
  private sprayGeom!: THREE.BufferGeometry;
  private sprayMat!: THREE.PointsMaterial;
  private sprayCount = 70;
  private exhaustPoints!: THREE.Points;
  private exhaustGeom!: THREE.BufferGeometry;
  private exhaustMat!: THREE.PointsMaterial;
  private exhaustCount = 24;
  private exhaustPositions!: Float32Array;
  private exhaustAges!: Float32Array;
  private lightningTimer = 8;
  private lightningFlashDuration = 0;

  // Pooled Impact Particles & Tyre Skid Decals (zero per-frame heap allocations)
  private sparkPoints!: THREE.Points;
  private sparkGeom!: THREE.BufferGeometry;
  private sparkMat!: THREE.PointsMaterial;
  private readonly sparkCount = 48;
  private sparkPositions!: Float32Array;
  private sparkVelocities!: Float32Array;
  private sparkLives!: Float32Array;

  private shardPoints!: THREE.Points;
  private shardGeom!: THREE.BufferGeometry;
  private shardMat!: THREE.PointsMaterial;
  private readonly shardCount = 32;
  private shardPositions!: Float32Array;
  private shardVelocities!: Float32Array;
  private shardLives!: Float32Array;

  private dustPoints!: THREE.Points;
  private dustGeom!: THREE.BufferGeometry;
  private dustMat!: THREE.PointsMaterial;
  private readonly dustCount = 28;
  private dustPositions!: Float32Array;
  private dustVelocities!: Float32Array;
  private dustLives!: Float32Array;

  private skidGroup!: THREE.Group;
  private skidGeom!: THREE.PlaneGeometry;
  private skidMat!: THREE.MeshBasicMaterial;
  private skidMeshes: THREE.Mesh[] = [];
  private skidCursor = 0;
  private skidSpawnTimer = 0;

  private crashShakeTimer = 0;
  private crashShakeMag = 0;
  private crashCamTimer = 0;
  private crashSlowMoTimer = 0;
  private readonly crashSlowMoDuration = 0.48;
  private thunderDoubleFlashTimer = 0;
  private initialAntialias = true;
  private damageInspectionActive = false;
  private inspectionOrbitAngle = 0.52;
  private inspectionOrbitPitch = 0.22;
  private inspectionOrbitZoom = 10.6;
  private cinematicCrashCamEnabled = true;
  private particleEffectsEnabled = true;
  private weatherEffectsEnabled = true;
  private latestCrashReport: CrashReport | null = null;
  private pedNearMissCooldown = 0;

  // Scores & Telemetry
  private passengersBoardedTotal = 0;
  private totalPassengersTarget = 18;
  private totalEarnings = 0;
  private fuelSpentTrip = 0;
  private tollsPaidTrip = 0;
  private satisfaction = 100;
  private routeTimeLeft = 210;
  private routeCompleted = false;
  private missionFailed = false;
  private freeRoamFinalStopCompleted = false;
  private boardingTimer = 0;
  private isBoardingActive = false;
  private boardingTargetCount = 0;
  private boardingDoneCount = 0;
  private boardingFareAccum = 0;
  private boardingStopId = '';
  private boardingPaxGroup!: THREE.Group;
  private boardingPaxPool: Array<{
    group: THREE.Group;
    walkPhase: number;
  }> = [];
  private boardingVisualStopId = '';
  private boardingWalkProgress = 0;

  // Camera vectors & touch drag orbit
  private readonly _camCurrent = new THREE.Vector3(-14394.8, 5, -9913);
  private readonly _camLookAt = new THREE.Vector3(-14394.8, 2, -9893);
  private specialCameraView: SpecialCameraView = 'none';
  private cinematicAngle = 0.55;
  private cameraYawOffset = 0;
  private cameraPitchOffset = 0;
  private cameraSensitivity = 1.0;
  private cockpitCamHeight = 0;
  private cockpitCamDistance = 0;
  private cockpitFov = 72;
  private mirrorPeek: 'left' | 'right' | null = null;
  private weatherCycleMult: number = 1.0;
  private dayNightCycleSpeed: DayNightCycleSpeedMode = 'slow';
  private dayNightProgressTimer: number = 0;
  private wasStalled: boolean = false;
  private brakeOverheatAlertCooldown: number = 0;

  // Settings & Upgrades
  private gameMode: GameMode = 'career';
  private speedUnit: SpeedUnit = 'kmh';
  private controlScheme: ControlScheme = 'both';
  private fareBonusMult: number = 1.0;
  private isShowcaseOrbit: boolean = false;
  private showcaseHeroMode: boolean = false;
  private showcaseAutoRotate: boolean = false;
  private showcaseViewMode: 'exterior' | 'interior' = 'exterior';
  private showcaseCockpitCloseup: boolean = false;
  private orbitAngle: number = 0.58;
  private showcaseOrbitPitch: number = 0.19;
  private showcaseOrbitZoom: number = 11.8;
  private showcaseLastDragMs: number = 0;
  private readonly _showcaseTargetPos = new THREE.Vector3();
  private readonly _showcaseTargetLook = new THREE.Vector3();
  private readonly _showcaseCamLook = new THREE.Vector3();
  private distanceTraveledMeters: number = 0;
  private collisionCountTrip: number = 0;

  // Input & pause
  private isPaused: boolean = true;
  private keysHeld: Record<string, boolean> = {};
  private mobileInputsActive = false;
  private mobileThrottleInput = 0;
  private mobileSteerInput = 0;
  private mobileBrakeInput: boolean | number = 0;
  private mobileClutchInput = false;
  private mobileHandbrakeInput = false;
  private onTelemetryCallback?: (t: GameTelemetry) => void;
  private onRouteFinishCallback?: (
    success: boolean,
    earnings: number,
    satisfaction: number,
    expenses?: {
      fuelSpent: number;
      tollsPaid: number;
      healthPct?: number;
      dirtinessPct?: number;
      collisionsCount?: number;
    }
  ) => void;

  constructor(
    mount: HTMLDivElement,
    initialRouteId: string = ROUTES[0].id,
    initialLiveryId: string = BUS_LIVERIES[0].id,
    onTelemetry?: (t: GameTelemetry) => void,
    onRouteFinish?: (
      success: boolean,
      earnings: number,
      satisfaction: number,
      expenses?: {
        fuelSpent: number;
        tollsPaid: number;
        healthPct?: number;
        dirtinessPct?: number;
        collisionsCount?: number;
      }
    ) => void,
    initialAntialias: boolean = true
  ) {
    this.mount = mount;
    this.initialAntialias = initialAntialias;
    this.physics = new BusPhysics();
    this.onTelemetryCallback = onTelemetry;
    this.onRouteFinishCallback = onRouteFinish;

    const route = ROUTES.find((r) => r.id === initialRouteId) || ROUTES[0];
    const livery = BUS_LIVERIES.find((l) => l.id === initialLiveryId) || BUS_LIVERIES[0];
    this.activeRoute = route;
    this.currentLivery = livery;
    this.activeHornId = livery.hornDefault;
    this.routeTimeLeft = route.targetSeconds;
    const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === livery.id);
    if (spec) {
      this.physics.setBusTopSpeed(spec.topSpeedKmh);
      this.physics.setBusSpecs(spec.weightKg, spec.lengthMeters, spec);
    }

    this.totalPassengersTarget = route.stops.reduce((acc, sid) => {
      const stop = BUS_STOPS.find((st) => st.id === sid);
      return acc + (stop ? stop.passengersWaiting : 5);
    }, 0);
    this.computeRouteLegDistances(route);

    this.initWebGL();
    this.initScene();
    this.initControls();
    this.resetOperationalSystemsForRoute(route);
    this.startLoop();
  }

  private computeRouteLegDistances(route: RouteDefinition) {
    this.routeLegDistancesMeters = [];
    this.routeLegEtaSeconds = [];
    let total = 0;
    for (let i = 0; i < route.stops.length - 1; i++) {
      const a = BUS_STOPS.find((s) => s.id === route.stops[i]);
      const b = BUS_STOPS.find((s) => s.id === route.stops[i + 1]);
      if (!a || !b) {
        this.routeLegDistancesMeters.push(0);
        this.routeLegEtaSeconds.push(0);
        continue;
      }
      const advice = navigationGraph.computeAdvice(a.x, a.z, a.idealHeading, b, 0);
      const legLen =
        advice.totalDistanceMeters > 1
          ? advice.totalDistanceMeters
          : Math.hypot(b.x - a.x, b.z - a.z);
      this.routeLegDistancesMeters.push(legLen);
      this.routeLegEtaSeconds.push(advice.estimatedArrivalSec || Math.round(legLen / 17.5));
      total += legLen;
    }
    this.routeTotalDistanceMeters = Math.max(1, Math.round(total));
  }

  private ensureRenderOrigin(force: boolean = false) {
    const s = this.physics.state;
    if (
      !force &&
      Math.abs(s.x - this.renderOriginX) <= 2048 &&
      Math.abs(s.z - this.renderOriginZ) <= 2048
    ) {
      return;
    }
    const prevOx = this.renderOriginX;
    const prevOz = this.renderOriginZ;
    const newOx = Math.round(s.x);
    const newOz = Math.round(s.z);
    this.renderOriginX = newOx;
    this.renderOriginZ = newOz;
    const dOx = newOx - prevOx;
    const dOz = newOz - prevOz;

    this.cityEnvironment?.setRenderOrigin(newOx, newOz);
    this.trafficSystem?.setRenderOrigin(newOx, newOz);

    if (dOx !== 0 || dOz !== 0) {
      this._camCurrent.x -= dOx;
      this._camCurrent.z -= dOz;
      this._camLookAt.x -= dOx;
      this._camLookAt.z -= dOz;
      for (let i = 0; i < this.skidMeshes.length; i++) {
        const m = this.skidMeshes[i];
        if (m.visible) {
          m.position.x -= dOx;
          m.position.z -= dOz;
        }
      }
      if (this.rainLines) {
        const arr = (this.rainGeom.attributes.position as THREE.BufferAttribute).array as Float32Array;
        for (let i = 0; i < this.rainCount; i++) {
          arr[i * 6 + 0] -= dOx;
          arr[i * 6 + 2] -= dOz;
          arr[i * 6 + 3] -= dOx;
          arr[i * 6 + 5] -= dOz;
        }
        this.rainGeom.attributes.position.needsUpdate = true;
      }
    }
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
    this.forceTelemetryFlush = true;
    if (paused) {
      this.keysHeld = {};
      this.mobileInputsActive = false;
      this.mobileThrottleInput = 0;
      this.mobileSteerInput = 0;
      this.mobileBrakeInput = 0;
      this.mobileClutchInput = false;
      this.mobileHandbrakeInput = false;
      this.physics.setInputs(0, 0, false, undefined, false);
      busAudio.stopHorn();
      busAudio.cancelSpeech();
    } else if (!this.isDisposed && typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        if (!this.isDisposed) {
          this.handleResize(true);
        }
      });
    }
  }

  public async preloadWorldAsync(onProgress?: (pct: number) => void): Promise<void> {
    const s = this.physics.state;
    await this.cityEnvironment.preloadInitialChunksAsync(s.x, s.z, this.viewRadius, onProgress);
    if (this.renderer && this.scene && this.camera && !this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setGameMode(mode: GameMode) {
    this.gameMode = mode;
  }

  private getShowcaseStopForLivery(livery: BusLivery) {
    const cat = livery.busCategory;
    let targetId = 'stop_cbt_gandhipuram';
    if (cat === 'hill_bus') targetId = 'stop_ooty';
    else if (cat === 'setc_long') targetId = 'stop_chennai_cmbt';
    else if (cat === 'low_floor_city') targetId = 'stop_chennai_tambaram';
    else if (cat === 'gov_express') targetId = 'stop_madurai_per';
    else if (cat === 'private_operator') targetId = 'stop_salem';
    else if (cat === 'mini_bus') targetId = 'stop_pollachi';
    else if (livery.id === 'tnstc_mofussil') targetId = 'stop_erode';
    return BUS_STOPS.find((st) => st.id === targetId) || BUS_STOPS[0];
  }

  private stageShowcaseTerminalStop(stop: (typeof BUS_STOPS)[number]) {
    const prevX = this.physics.state.x;
    const prevZ = this.physics.state.z;
    this.showcaseStopId = stop.id;
    this.physics.reset(stop.x, stop.z, stop.idealHeading);
    this.ensureRenderOrigin(true);
    const rx = stop.x - this.renderOriginX;
    const rz = stop.z - this.renderOriginZ;
    this.busModel.busGroup.position.set(rx, this.physics.state.y, rz);
    this.busModel.busGroup.rotation.set(0, stop.idealHeading, 0);
    this.cityEnvironment.ensureCenterChunkLoaded?.(stop.x, stop.z);
    if (Math.hypot(stop.x - prevX, stop.z - prevZ) > 180) {
      this.trafficSystem?.setTrafficSettings(
        this.trafficDensityCache,
        this.trafficSpeedCache,
        stop.x,
        stop.z
      );
    }
    this._showcaseCamLook.set(rx + 0.55, this.physics.state.y + 1.48, rz + 0.25);
  }

  public setShowcaseOrbit(active: boolean, heroMode: boolean = false) {
    this.isShowcaseOrbit = active;
    this.showcaseHeroMode = active && heroMode;
    if (active) {
      this.damageInspectionActive = false;
      this.showcaseAutoRotate = false;
      if (heroMode) {
        this.showcaseViewMode = 'exterior';
        this.showcaseCockpitCloseup = false;
        this.showcaseOrbitZoom = 11.7;
        this.showcaseOrbitPitch = 0.17;
        this.orbitAngle = 0.56;
        this.stageShowcaseTerminalStop(this.getShowcaseStopForLivery(this.currentLivery));
      } else {
        this.stageShowcaseTerminalStop(BUS_STOPS[0]);
      }
      const s = this.physics.state;
      const rx = s.x - this.renderOriginX;
      const rz = s.z - this.renderOriginZ;
      this._showcaseCamLook.set(rx + (heroMode ? 0.55 : 0), s.y + 1.48, rz + (heroMode ? 0.25 : 0));
      this.applyEnvironmentLighting();
    } else {
      this.showcaseHeroMode = false;
      this.showcaseAutoRotate = false;
      this.showcaseViewMode = 'exterior';
      this.showcaseCockpitCloseup = false;
      this.showcaseOrbitZoom = 12.2;
      this.showcaseOrbitPitch = 0.28;
      if (this.showcaseSpotLight) this.showcaseSpotLight.intensity = 0;
      if (this.showcaseRimLight) this.showcaseRimLight.intensity = 0;
      if (this.showcaseHeadlightConeGroup) this.showcaseHeadlightConeGroup.visible = false;
      if (this.luggageOpen) {
        this.luggageOpen = false;
        this.busModel.setLuggageOpen?.(false);
      }
      if (this.physics.state.doorOpen && !this.isBoardingActive) {
        this.physics.state.doorOpen = false;
        this.busModel.setDoorOpen(false);
      }
    }
  }

  public setShowcaseAutoRotate(enabled: boolean) {
    this.showcaseAutoRotate = enabled;
    this.showcaseHeroMode = false;
    if (enabled && this.showcaseViewMode === 'interior') {
      this.showcaseViewMode = 'exterior';
      this.showcaseCockpitCloseup = false;
      this.showcaseOrbitPitch = 0.21;
      this.showcaseOrbitZoom = 11.8;
    }
  }

  public setShowcaseViewMode(mode: 'exterior' | 'interior') {
    this.showcaseHeroMode = false;
    this.showcaseViewMode = mode;
    this.showcaseCockpitCloseup = false;
    if (mode === 'interior') {
      this.showcaseAutoRotate = false;
      this.showcaseOrbitPitch = -0.04;
      this.orbitAngle = 0.02;
    } else {
      this.showcaseOrbitPitch = 0.21;
      this.showcaseOrbitZoom = 11.8;
      this.orbitAngle = 0.58;
    }
  }

  public setShowcasePreset(
    preset: 'front' | 'rear' | 'left' | 'right' | 'interior' | 'cockpit' | 'engine' | 'showroom_hero'
  ) {
    this.showcaseLastDragMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.showcaseAutoRotate = false;
    if (preset === 'cockpit') {
      this.showcaseHeroMode = false;
      this.showcaseViewMode = 'interior';
      this.showcaseCockpitCloseup = true;
      this.showcaseOrbitPitch = -0.14;
      this.orbitAngle = 0.04;
      return;
    }
    if (preset === 'interior') {
      this.setShowcaseViewMode('interior');
      return;
    }
    this.showcaseHeroMode = preset === 'showroom_hero';
    this.showcaseViewMode = 'exterior';
    this.showcaseCockpitCloseup = false;
    this.showcaseOrbitZoom = preset === 'engine' ? 9.1 : preset === 'showroom_hero' ? 11.8 : 11.4;
    this.showcaseOrbitPitch = preset === 'engine' ? 0.14 : preset === 'showroom_hero' ? 0.19 : 0.22;
    this.orbitAngle =
      preset === 'showroom_hero'
        ? 0.58
        : preset === 'front'
          ? 0
          : preset === 'rear'
            ? Math.PI
            : preset === 'engine'
              ? Math.PI - 0.38
              : preset === 'left'
                ? Math.PI / 2
                : -Math.PI / 2;
  }

  public setShowcaseAtmosphere(timeOfDay: TimeOfDayId, weather: WeatherId) {
    this.setTimeOfDay(timeOfDay);
    this.setWeather(weather, true);
    this.weatherBlend = 1.0;
    this.fromWeather = weather;
    this.targetWeather = weather;
    const wPreset = WEATHER_PRESETS.find((w) => w.id === weather) || WEATHER_PRESETS[0];
    this.rainIntensity = wPreset.rainIntensity;
    this.mistIntensity = weather === 'fog' ? 1.0 : weather === 'rain' ? 0.34 : weather === 'thunderstorm' ? 0.44 : 0;
    this.roadWetness = wPreset.rainIntensity > 0.2 ? 0.9 : 0;
    this.applyEnvironmentLighting();
    const tPreset = TIME_OF_DAY_PRESETS.find((t) => t.id === timeOfDay);
    this.cityEnvironment.updateWetnessAndMist(
      this.roadWetness,
      this.mistIntensity,
      this.rainIntensity,
      this.timeOfDay,
      Boolean(tPreset?.isNight)
    );
  }

  public adjustShowcaseOrbit(dxNorm: number, dyNorm: number, zoomDelta: number = 0) {
    this.showcaseHeroMode = false;
    this.showcaseLastDragMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.orbitAngle -= dxNorm * Math.PI * 1.4;
    this.showcaseOrbitPitch = Math.max(-0.22, Math.min(0.68, this.showcaseOrbitPitch + dyNorm * 0.85));
    if (zoomDelta !== 0) {
      this.showcaseOrbitZoom = Math.max(7.2, Math.min(18.5, this.showcaseOrbitZoom + zoomDelta));
    }
  }

  public setDamageInspectionMode(
    enabled: boolean,
    preset?: 'front' | 'rear' | 'left' | 'right'
  ) {
    this.damageInspectionActive = enabled;
    if (enabled) {
      this.keysHeld = {};
      this.mobileInputsActive = false;
      this.physics.setInputs(0, 0, true, undefined, false);
      if (preset) {
        this.inspectionOrbitPitch = 0.2;
        this.inspectionOrbitZoom = preset === 'front' || preset === 'rear' ? 9.8 : 11.0;
        this.inspectionOrbitAngle =
          preset === 'front'
            ? 0.08
            : preset === 'rear'
              ? Math.PI - 0.08
              : preset === 'left'
                ? Math.PI * 0.5
                : -Math.PI * 0.5;
      }
    }
    this.forceTelemetryFlush = true;
  }

  public adjustInspectionOrbit(dxNorm: number, dyNorm: number, zoomDelta: number = 0) {
    this.inspectionOrbitAngle -= dxNorm * Math.PI * 1.35;
    this.inspectionOrbitPitch = Math.max(-0.08, Math.min(0.62, this.inspectionOrbitPitch + dyNorm * 0.85));
    if (zoomDelta !== 0) {
      this.inspectionOrbitZoom = Math.max(6.2, Math.min(18.0, this.inspectionOrbitZoom + zoomDelta));
    }
  }

  public applySettings(settings: GameSettings, applyDefaultCamera: boolean = false) {
    this.speedUnit = settings.speedUnit;
    this.controlScheme = settings.controlScheme;
    if (applyDefaultCamera) {
      this.cameraMode = settings.defaultCamera;
    }
    this.cameraSensitivity = settings.cameraSensitivity ?? 1.0;
    this.cockpitCamHeight = settings.cockpitCamHeight ?? 0;
    this.cockpitCamDistance = settings.cockpitCamDistance ?? 0;
    this.cockpitFov = settings.cockpitFov ?? 72;
    this.voiceNavEnabled = settings.voiceNavigation ?? true;
    this.dynamicWeatherEnabled = settings.dynamicWeatherEnabled ?? true;
    this.targetFps = settings.targetFps ?? 60;
    this.currentQuality = settings.graphicsQuality ?? 'medium';
    this.adaptiveQualityEnabled = settings.adaptiveQuality ?? true;
    const effectiveRealism = getEffectiveRealism(settings);
    this.physics.applyRealismConfig(effectiveRealism.config);
    busAudio.setSoundQuality(effectiveRealism.config.soundQuality);
    busAudio.setLanguage(settings.language ?? 'ta_en');
    this.dayNightCycleSpeed = effectiveRealism.config.dayNightCycleSpeed;
    this.weatherCycleMult =
      effectiveRealism.config.weatherFrequency === 'frequent'
        ? 0.55
        : effectiveRealism.config.weatherFrequency === 'calm'
          ? 1.75
          : 1.0;

    const effGfx = getEffectiveGraphics(settings);
    this.particleEffectsEnabled = effGfx.particleEffects;
    this.weatherEffectsEnabled = effGfx.weatherEffects;
    this.cinematicCrashCamEnabled = effGfx.cinematicCrashCam;

    this.physics.setSteeringSensitivity(settings.steeringSensitivity);
    this.physics.setAutoReverse(settings.autoReverse);
    this.physics.setManualGearbox(!!settings.manualGearbox);
    this.physics.setSpeedLimiter80(settings.speedLimiter80 ?? true);
    busAudio.setMasterVolume(settings.masterVolume);
    busAudio.setMusicVolume(settings.musicVolume ?? 45);
    this.trafficDensityCache = settings.trafficDensity ?? 'normal';
    this.trafficSpeedCache = settings.trafficSpeed ?? 'normal';
    this.trafficSystem?.setTrafficSettings(
      this.trafficDensityCache,
      this.trafficSpeedCache,
      this.physics.state.x,
      this.physics.state.z
    );

    this.viewRadius =
      effGfx.drawDistance === 'near'
        ? 260
        : effGfx.drawDistance === 'medium'
          ? 380
          : effGfx.drawDistance === 'far'
            ? 540
            : 720;
    if (this.camera) {
      this.camera.far = Math.max(900, this.viewRadius * 2.4);
      this.camera.updateProjectionMatrix();
    }

    const baseDpr = Math.min(window.devicePixelRatio || 1, 2.0);
    this.currentPixelRatio = Math.max(0.75, Math.min(2.25, Number((baseDpr * effGfx.renderScale).toFixed(2))));

    const shadowRes =
      effGfx.shadowQuality === 'off'
        ? 512
        : effGfx.shadowQuality === 'low'
          ? 512
          : effGfx.shadowQuality === 'medium'
            ? 1024
            : 2048;

    const envIntensityByQuality =
      this.currentQuality === 'ultra'
        ? 1.35
        : this.currentQuality === 'high'
          ? 1.15
          : this.currentQuality === 'medium'
            ? 0.85
            : 0.35;
    if (this.scene) {
      this.scene.environmentIntensity =
        effGfx.reflectionQuality === 'off' ? Math.min(0.35, envIntensityByQuality) : envIntensityByQuality;
    }

    const refMult =
      effGfx.reflectionQuality === 'off'
        ? 0.2
        : effGfx.reflectionQuality === 'low'
          ? 0.65
          : this.currentQuality === 'ultra'
            ? 1.35
            : 1.15;
    this.mirrorsEnabled = effGfx.reflectionQuality !== 'off';
    this.busModel?.setReflectionIntensity?.(refMult);
    this.cityEnvironment?.setGraphicsOptions?.({
      buildingDetail: effGfx.buildingDetail,
      reflectionQuality: effGfx.reflectionQuality,
      graphicsQuality: this.currentQuality,
      particleEffects: effGfx.particleEffects,
      shadowQuality: effGfx.shadowQuality,
    });
    if (!this.isSoftwareGl && this.busModel) {
      const targetMirrorTier: 'medium' | 'high' | 'ultra' =
        this.currentQuality === 'ultra' ? 'ultra' : this.currentQuality === 'high' ? 'high' : 'medium';
      this.ensureMirrorRenderTargets(targetMirrorTier);
    }

    this.season = settings.season ?? 'summer';
    this.festival = settings.festival ?? 'none';
    const seasonProf = SEASON_PROFILES[this.season];
    const festProf = FESTIVAL_PROFILES[this.festival];
    if (this.season === 'monsoon') {
      this.postRainBloom = Math.max(this.postRainBloom, 0.72);
    }
    const timePresetNow = TIME_OF_DAY_PRESETS.find((p) => p.id === this.timeOfDay) || TIME_OF_DAY_PRESETS[0];
    this.cityEnvironment?.setSeasonAndWeather?.({
      season: this.season,
      weather: this.weather,
      wetness: this.roadWetness,
      rainIntensity: this.rainIntensity,
      fogIntensity: this.mistIntensity,
      postRainBloom: this.postRainBloom,
      isNight: timePresetNow.isNight,
    });
    const floodLvl = Math.min(
      1,
      seasonProf.floodRiskBase * 0.45 + (this.rainIntensity > 0.35 ? this.rainIntensity * 0.65 : 0)
    );
    this.currentWeatherFloodLevel = floodLvl;
    this.cityEnvironment?.setFloodLevel?.(floodLvl);
    this.trafficSystem?.setFestivalTrafficMult?.(festProf.trafficDensityMult, floodLvl > 0.35);
    const upgradeFareBonus = this.equippedUpgradesCache.includes('interior_comfort') ? 1.18 : 1.0;
    this.fareBonusMult = upgradeFareBonus * festProf.fareBonusMult;

    if (this.renderer && !this.isSoftwareGl) {
      this.renderer.setPixelRatio(this.currentPixelRatio);
      this.renderer.shadowMap.enabled = effGfx.shadowQuality !== 'off';
      this.dirLight.castShadow = this.renderer.shadowMap.enabled;
      const d = shadowRes >= 2048 ? 105 : shadowRes >= 1024 ? 90 : 75;
      if (this.dirLight.shadow.camera.right !== d) {
        this.dirLight.shadow.camera.left = -d;
        this.dirLight.shadow.camera.right = d;
        this.dirLight.shadow.camera.top = d;
        this.dirLight.shadow.camera.bottom = -d;
        this.dirLight.shadow.camera.updateProjectionMatrix();
      }
      this.dirLight.shadow.bias = shadowRes >= 2048 ? -0.00035 : -0.0005;
      this.dirLight.shadow.normalBias = shadowRes >= 2048 ? 0.015 : 0.02;
      if (this.dirLight.shadow.mapSize.width !== shadowRes) {
        this.dirLight.shadow.mapSize.width = shadowRes;
        this.dirLight.shadow.mapSize.height = shadowRes;
        this.dirLight.shadow.map?.dispose();
        this.dirLight.shadow.map = null;
      }
      this.handleResize(true);
    }
  }

  public applyUpgrades(equippedIds: string[]) {
    this.equippedUpgradesCache = [...equippedIds];
    const torqueBonus = equippedIds.includes('engine_stage2') ? 1.16 : 1.0;
    const brakeBonus = equippedIds.includes('abs_brakes') ? 1.18 : 1.0;
    const gripBonus = equippedIds.includes('monsoon_tires') ? 0.16 : 0;
    const fuelSaverMult = equippedIds.includes('aux_fuel_tank') ? 0.7 : 1.0;
    const festBonus = FESTIVAL_PROFILES[this.festival]?.fareBonusMult ?? 1.0;
    this.fareBonusMult = (equippedIds.includes('interior_comfort') ? 1.18 : 1.0) * festBonus;
    this.physics.setUpgradeModifiers({ torqueBonus, brakeBonus, gripBonus, fuelSaverMult });
  }

  public setCustomization(custom: BusCustomization) {
    this.activeCustomization = custom;
    this.busModel.updateLivery(this.currentLivery, custom);
  }

  public static isWebGLSupported(): boolean {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2', { powerPreference: 'default', failIfMajorPerformanceCaveat: false });
      return !!gl;
    } catch {
      return false;
    }
  }

  private initWebGL() {
    const probeSoftwareGl = (): boolean => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2', {
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
        if (!gl) return false;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    };

    const preDetectedSoftwareGl = probeSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !preDetectedSoftwareGl && this.initialAntialias,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
      alpha: false,
    });

    this.isSoftwareGl = preDetectedSoftwareGl || (() => {
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.currentPixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const vp = getViewportDimensions();
    const mountRect = this.mount.getBoundingClientRect();
    const initW = Math.max(1, Math.round(mountRect.width || this.mount.clientWidth || vp.width));
    const initH = Math.max(1, Math.round(mountRect.height || this.mount.clientHeight || vp.height));
    this.lastViewportW = initW;
    this.lastViewportH = initH;
    this.renderer.setSize(initW, initH, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.mount.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.camera = new THREE.PerspectiveCamera(
      72,
      initW / Math.max(1, initH),
      0.06,
      1400
    );
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleContextRestored = () => {
    if (this.isDisposed || !this.renderer || !this.scene || !this.camera) return;
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.handleResize(true);
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignore post-restore shader compile warnings
      }
    }
    this.forceTelemetryFlush = true;
  };

  private initScene() {
    this.scene = new THREE.Scene();

    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.envMapTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envMapTexture;
      this.scene.environmentIntensity = 0.85;
      pmremGenerator.dispose();
    } catch (e) {
      console.warn('RoomEnvironment reflection skipped on fallback GPU:', e);
    }

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    this.dirLight.position.set(120, 180, 90);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 380;
    const d = 90;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x44403c, 0.72);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.26);
    this.scene.add(this.ambientLight);

    // Showroom cinematic key & rim lights + volumetric headlight beam cones (active only in showcase)
    this.showcaseSpotLight = new THREE.SpotLight(0xffe7c2, 0, 56, Math.PI / 4.2, 0.72, 1.35);
    this.showcaseSpotLight.castShadow = false;
    this.scene.add(this.showcaseSpotLight);
    this.scene.add(this.showcaseSpotLight.target);

    this.showcaseRimLight = new THREE.DirectionalLight(0xf59e0b, 0);
    this.scene.add(this.showcaseRimLight);
    this.scene.add(this.showcaseRimLight.target);

    this.showcaseHeadlightConeGroup = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(2.15, 16.5, 20, 1, true);
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.translate(0, 0, 8.25);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const leftBeamCone = new THREE.Mesh(coneGeo, coneMat);
    leftBeamCone.position.set(0.84, 0.86, 5.35);
    leftBeamCone.rotation.x = 0.08;
    const rightBeamCone = new THREE.Mesh(coneGeo, coneMat);
    rightBeamCone.position.set(-0.84, 0.86, 5.35);
    rightBeamCone.rotation.x = 0.08;
    this.showcaseHeadlightConeGroup.add(leftBeamCone, rightBeamCone);
    this.showcaseHeadlightConeGroup.visible = false;
    this.scene.add(this.showcaseHeadlightConeGroup);

    const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.cityEnvironment = buildCoimbatoreCity(this.scene, maxAniso);
    this.trafficSystem = createTrafficSystem(this.scene);

    this.busModel = createCoimbatoreBus(this.currentLivery, maxAniso, this.isSoftwareGl);
    this.busModel.busGroup.rotation.order = 'YXZ';
    this.scene.add(this.busModel.busGroup);
    const sInit = this.physics.state;
    this.busModel.updateDashNeedles?.(0.05, {
      speedKmh: 0,
      rpm: 0,
      engineRunning: sInit.engineRunning,
      airPressurePrimaryPsi: sInit.airPressurePrimary,
      airPressureSecondaryPsi: sInit.airPressureSecondary,
      airPressurePsi: sInit.airPressure,
      fuelPct: sInit.fuelPct,
      engineTempC: sInit.engineTempC,
      batteryVolts: sInit.batteryVolts,
      dashBrightness: this.dashBrightness,
    });

    this.busLeftMirrorCam = new THREE.PerspectiveCamera(46, 0.42, 0.25, 220);
    this.busRightMirrorCam = new THREE.PerspectiveCamera(46, 0.42, 0.25, 220);
    this.interiorMirrorCam = new THREE.PerspectiveCamera(60, 2.8, 0.4, 240);
    if (!this.isSoftwareGl) {
      this.ensureMirrorRenderTargets('medium', true);
    }

    // 3D Holographic GPS Path Ribbon & Waypoint Chevrons
    this.gpsGuideGeom = new THREE.BufferGeometry();
    const initPts = new Float32Array(72 * 3);
    this.gpsGuideGeom.setAttribute('position', new THREE.BufferAttribute(initPts, 3));
    this.gpsGuideMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
    });
    this.gpsGuideLine = new THREE.Line(this.gpsGuideGeom, this.gpsGuideMat);
    this.gpsGuideLine.frustumCulled = false;
    this.scene.add(this.gpsGuideLine);

    this.chevGeom = new THREE.ConeGeometry(0.42, 1.1, 3);
    this.chevGeom.rotateX(Math.PI / 2);
    this.chevMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(this.chevGeom, this.chevMat);
      m.visible = false;
      this.scene.add(m);
      this.gpsChevrons.push(m);
    }

    this.scene.background = this._bgColor;
    this.scene.fog = this._fogExp;
    this.setTimeOfDay('day');
    this.positionBusAtRouteStart(this.activeRoute);
    this.setHeadlights(false);

    // 3D Rain LineSegments
    this.rainCount = 1800;
    this.rainGeom = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(this.rainCount * 2 * 3);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 85;
      const ry = Math.random() * 26;
      const rz = (Math.random() - 0.5) * 85;
      rainPositions[i * 6 + 0] = rx;
      rainPositions[i * 6 + 1] = ry;
      rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx + 0.12;
      rainPositions[i * 6 + 4] = ry - 0.7;
      rainPositions[i * 6 + 5] = rz;
    }
    this.rainGeom.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeom, this.rainMat);
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Wheel Spray Particles
    this.sprayCount = 70;
    this.sprayGeom = new THREE.BufferGeometry();
    this.sprayGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.sprayCount * 3), 3));
    this.sprayMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.85,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.sprayPoints = new THREE.Points(this.sprayGeom, this.sprayMat);
    this.sprayPoints.visible = false;
    this.scene.add(this.sprayPoints);

    // Diesel Exhaust Particles
    this.exhaustGeom = new THREE.BufferGeometry();
    this.exhaustPositions = new Float32Array(this.exhaustCount * 3);
    this.exhaustAges = new Float32Array(this.exhaustCount);
    for (let i = 0; i < this.exhaustCount; i++) {
      this.exhaustAges[i] = i / this.exhaustCount;
    }
    this.exhaustGeom.setAttribute('position', new THREE.BufferAttribute(this.exhaustPositions, 3));
    this.exhaustMat = new THREE.PointsMaterial({
      color: 0x64748b,
      size: 0.65,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    this.exhaustPoints = new THREE.Points(this.exhaustGeom, this.exhaustMat);
    this.scene.add(this.exhaustPoints);

    // Pooled Metallic Crash Sparks
    this.sparkPositions = new Float32Array(this.sparkCount * 3);
    this.sparkVelocities = new Float32Array(this.sparkCount * 3);
    this.sparkLives = new Float32Array(this.sparkCount);
    this.sparkGeom = new THREE.BufferGeometry();
    this.sparkGeom.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.34,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeom, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.sparkPoints.visible = false;
    this.scene.add(this.sparkPoints);

    // Pooled Shattered Glass Shards
    this.shardPositions = new Float32Array(this.shardCount * 3);
    this.shardVelocities = new Float32Array(this.shardCount * 3);
    this.shardLives = new Float32Array(this.shardCount);
    this.shardGeom = new THREE.BufferGeometry();
    this.shardGeom.setAttribute('position', new THREE.BufferAttribute(this.shardPositions, 3));
    this.shardMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.28,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.shardPoints = new THREE.Points(this.shardGeom, this.shardMat);
    this.shardPoints.frustumCulled = false;
    this.shardPoints.visible = false;
    this.scene.add(this.shardPoints);

    // Pooled Impact Dust / Smoke Plume
    this.dustPositions = new Float32Array(this.dustCount * 3);
    this.dustVelocities = new Float32Array(this.dustCount * 3);
    this.dustLives = new Float32Array(this.dustCount);
    this.dustGeom = new THREE.BufferGeometry();
    this.dustGeom.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 1.05,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeom, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.visible = false;
    this.scene.add(this.dustPoints);

    // Pooled Tyre Skid Marks
    this.skidGroup = new THREE.Group();
    this.skidGeom = new THREE.PlaneGeometry(0.42, 1.65);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(this.skidGeom, this.skidMat);
      m.rotation.order = 'YXZ';
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.skidMeshes.push(m);
      this.skidGroup.add(m);
    }
    this.scene.add(this.skidGroup);

    // Pooled 3D Boarding Passenger Queue at active kerb stop
    this.boardingPaxGroup = new THREE.Group();
    const paxColors = [0xf59e0b, 0xe11d48, 0x0284c7, 0x16a34a, 0x9333ea];
    const paxStyles: Array<'saree' | 'commuter' | 'student' | 'vendor'> = [
      'saree',
      'commuter',
      'student',
      'vendor',
      'commuter',
    ];
    for (let i = 0; i < 5; i++) {
      const charGroup = createPassengerCharacter(paxColors[i], paxStyles[i]);
      charGroup.visible = false;
      this.boardingPaxPool.push({ group: charGroup, walkPhase: i * 0.9 });
      this.boardingPaxGroup.add(charGroup);
    }
    this.scene.add(this.boardingPaxGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private positionBusAtRouteStart(route: RouteDefinition) {
    const firstStopId = route.stops[0];
    const firstStop = BUS_STOPS.find((s) => s.id === firstStopId) || BUS_STOPS[0];
    this.physics.reset(firstStop.x, firstStop.z, firstStop.idealHeading);
    this.busModel.setDoorOpen(false);
    this.busModel.setSeatedPassengerCount?.(0);
    this.isBoardingActive = false;
    this.boardingTimer = 0;
    this.boardingTargetCount = 0;
    this.boardingDoneCount = 0;
    this.boardingFareAccum = 0;
    this.boardingStopId = '';
    this.prevInTerminalZone = false;
    this.lastComfortSampleSpeedKmh = 0;
    this.passengerComfortCooldown = 0;
    this.smoothnessRecoverAccum = 0;

    this.ensureRenderOrigin(true);
    const rx = firstStop.x - this.renderOriginX;
    const rz = firstStop.z - this.renderOriginZ;
    const gy = getTerrainHeight(firstStop.x, firstStop.z);
    const fx = Math.sin(firstStop.idealHeading);
    const fz = Math.cos(firstStop.idealHeading);
    this._camCurrent.set(rx - fx * 13.5, gy + 4.65, rz - fz * 13.5);
    this._camLookAt.set(rx + fx * 6.5, gy + 2.25, rz + fz * 6.5);
    this.busModel.busGroup.position.set(rx, gy, rz);
    this.busModel.busGroup.rotation.y = firstStop.idealHeading;
    this.cityEnvironment.updateEnvironment(0, firstStop.x, firstStop.z, this.viewRadius, gy);
    this.refreshNavigation(0);
    this.forceTelemetryFlush = true;
  }

  private initControls() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.handleOrientationResize);
    document.addEventListener('fullscreenchange', this.handleOrientationResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.visualViewport?.addEventListener('resize', this.onWindowResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.mount);
    }
    this.handleResize(true);
  }

  private ensureMirrorRenderTargets(tier: 'medium' | 'high' | 'ultra', force: boolean = false) {
    if (this.isSoftwareGl) return;
    if (!force && this.mirrorRtScaleKey === tier && this.busLeftMirrorRT && this.busRightMirrorRT && this.interiorMirrorRT) {
      return;
    }
    this.mirrorRtScaleKey = tier;
    const sideW = tier === 'ultra' ? 256 : tier === 'high' ? 192 : 160;
    const sideH = tier === 'ultra' ? 384 : tier === 'high' ? 288 : 240;
    const intW = tier === 'ultra' ? 384 : tier === 'high' ? 320 : 256;
    const intH = tier === 'ultra' ? 144 : tier === 'high' ? 120 : 96;

    this.busLeftMirrorRT?.dispose();
    this.busRightMirrorRT?.dispose();
    this.interiorMirrorRT?.dispose();

    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    };
    this.busLeftMirrorRT = new THREE.WebGLRenderTarget(sideW, sideH, rtOpts);
    this.busRightMirrorRT = new THREE.WebGLRenderTarget(sideW, sideH, rtOpts);
    this.interiorMirrorRT = new THREE.WebGLRenderTarget(intW, intH, rtOpts);
    if (this.mirrorsEnabled) {
      this.busModel.mirrors.setLiveMirrorTextures(
        true,
        this.busLeftMirrorRT.texture,
        this.busRightMirrorRT.texture,
        this.interiorMirrorRT.texture
      );
      this.mirrorLiveAttached = true;
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.isPaused && !this.isReplaying) return;

    this.keysHeld[e.code] = true;
    busAudio.startAmbientMusic();

    if (this.isReplaying) {
      if (e.code === 'KeyC' && !e.repeat) this.cycleCamera();
      else if (e.code === 'Space' && !e.repeat) this.toggleReplayPause();
      return;
    }

    if (e.code === 'KeyI' && !e.repeat) {
      this.toggleIgnition();
    } else if (e.code === 'KeyH') {
      this.playAirHorn();
    } else if (e.code === 'KeyB' && !e.repeat) {
      this.playConductorWhistle();
    } else if (e.code === 'KeyC' && !e.repeat) {
      this.cycleCamera();
    } else if (e.code === 'KeyE' && !e.repeat) {
      this.toggleDoors();
    } else if (e.code === 'KeyL' && !e.repeat) {
      this.toggleHeadlights();
    } else if (e.code === 'KeyJ' && !e.repeat) {
      this.toggleHighBeam();
    } else if (e.code === 'KeyR' && !e.repeat) {
      this.toggleReverse();
    } else if (e.code === 'KeyN' && !e.repeat) {
      this.toggleParkingBrake();
    } else if (e.code === 'KeyG' && !e.repeat) {
      this.shiftGearUp();
    } else if (e.code === 'KeyF' && !e.repeat) {
      this.shiftGearDown();
    } else if (e.code === 'KeyT' && !e.repeat) {
      this.refuelBus();
    } else if (e.code === 'KeyM' && !e.repeat) {
      this.cycleRadioStation();
    } else if (e.code === 'KeyU' && !e.repeat) {
      this.restAtStop();
    } else if (e.code === 'KeyY' && !e.repeat) {
      this.toggleMirrorView();
    } else if (e.code === 'KeyO' && !e.repeat) {
      this.announceNextStop();
    } else if (e.code === 'Digit1') {
      this.setHornSound(0);
    } else if (e.code === 'Digit2') {
      this.setHornSound(1);
    } else if (e.code === 'Digit3') {
      this.setHornSound(2);
    } else if (e.code === 'Digit4') {
      this.setHornSound(3);
    } else if (e.code === 'KeyK' && !e.repeat) {
      this.cycleWeather();
    } else if (e.code === 'KeyQ' && !e.repeat) {
      this.toggleLeftIndicator();
    } else if (e.code === 'KeyZ' && !e.repeat) {
      this.toggleRightIndicator();
    } else if (e.code === 'KeyX' && !e.repeat) {
      this.toggleHazardLights();
    } else if (e.code === 'KeyV' && !e.repeat) {
      this.toggleCruiseControl();
    } else if (e.code === 'KeyP' && !e.repeat) {
      this.toggleWipers();
    } else if (e.code === 'Semicolon' && !e.repeat) {
      this.toggleRetarder();
    } else if (e.code === 'BracketRight' && !e.repeat) {
      this.toggleLuggageBay();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld[e.code] = false;
  };

  private handleWindowBlur = () => {
    this.keysHeld = {};
    busAudio.stopHorn();
  };

  private handleVisibilityChange = () => {
    const hidden = typeof document !== 'undefined' ? document.hidden : false;
    this.isDocumentHidden = hidden;
    if (hidden) {
      this.keysHeld = {};
      busAudio.stopHorn();
      if (this.frameId) {
        cancelAnimationFrame(this.frameId);
        clearTimeout(this.frameId);
        this.frameId = 0;
      }
    } else if (!this.isDisposed && this.frameId === 0 && this.scheduleNextFrameFn) {
      this.clock.getDelta();
      this.lastRenderMs = performance.now();
      this.scheduleNextFrameFn();
    }
  };

  private onWindowResize = () => {
    this.handleResize();
  };

  private handleOrientationResize = () => {
    this.handleResize(true);
    if (this.orientationResizeTimer) {
      window.clearTimeout(this.orientationResizeTimer);
    }
    this.orientationResizeTimer = window.setTimeout(() => {
      if (!this.isDisposed) this.handleResize(true);
    }, 90);
    this.scheduleTimeout(() => {
      if (!this.isDisposed) this.handleResize(true);
    }, 260);
  };

  private handleResize = (force: boolean = false) => {
    if (!this.mount || !this.renderer || !this.camera) return;
    const rect = this.mount.getBoundingClientRect();
    const vp = getViewportDimensions();
    const w = Math.max(1, Math.round(rect.width || this.mount.clientWidth || vp.width));
    const h = Math.max(1, Math.round(rect.height || this.mount.clientHeight || vp.height));
    if (w <= 0 || h <= 0) return;
    if (!force && w === this.lastViewportW && h === this.lastViewportH) return;

    this.lastViewportW = w;
    this.lastViewportH = h;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.setSize(w, h, false);
  };

  private triggerRuleAlert(text: string, amount: number, isFine: boolean) {
    this.ruleAlertSeq += 1;
    this.ruleAlert = { id: this.ruleAlertSeq, text, amount, isFine };
    this.ruleAlertTimer = 3.2;
    this.forceTelemetryFlush = true;
    if (isFine) {
      this.totalEarnings = Math.max(0, this.totalEarnings - amount);
      this.satisfaction = Math.max(0, this.satisfaction - 5);
    } else if (amount > 0) {
      this.totalEarnings += amount;
    }
  }

  private scatterNearbyWildlife() {
    if (!this.wildlifeState?.active || this.wildlifeState.clearedByHorn) return;
    const s = this.physics.state;
    const distW = Math.hypot(this.wildlifeState.x - s.x, this.wildlifeState.z - s.z);
    if (distW < 72) {
      this.wildlifeState = { ...this.wildlifeState, clearedByHorn: true };
      this.reputationDelta += 0.06;
      this.triggerRuleAlert('WILDLIFE CLEARED SAFELY WITH HORN (+0.06★)', 0, false);
      this.forceTelemetryFlush = true;
    }
  }

  public playAirHorn() {
    busAudio.playHorn(this.activeHornId);
    const s = this.physics.state;
    this.trafficSystem?.notifyPlayerHorn(s.x, s.z, s.heading, false);
    this.scatterNearbyWildlife();
  }

  public startAirHorn() {
    busAudio.startHorn(this.activeHornId);
    const s = this.physics.state;
    this.trafficSystem?.notifyPlayerHorn(s.x, s.z, s.heading, false);
    this.scatterNearbyWildlife();
  }

  public stopAirHorn() {
    busAudio.stopHorn();
  }

  public playConductorWhistle() {
    busAudio.playWhistle();
    if (this.isBusAtActiveStop() && this.physics.state.doorOpen && !this.isBoardingActive) {
      this.startBoardingSequence();
    }
  }

  public setHornSound(hornId: number) {
    this.activeHornId = hornId;
    busAudio.playHorn(hornId);
  }

  public toggleDoors() {
    if (Math.abs(this.physics.state.speedKmh) >= 3) {
      this.triggerRuleAlert('STOP BUS (< 3 KM/H) TO OPERATE DOORS', 0, false);
      return;
    }
    const success = this.physics.toggleDoor();
    if (success) {
      this.forceTelemetryFlush = true;
      this.busModel.setDoorOpen(this.physics.state.doorOpen);
      if (this.physics.state.doorOpen && this.isBusAtActiveStop() && !this.isBoardingActive) {
        if (
          this.gameMode === 'free' &&
          this.currentStopIndex >= this.activeRoute.stops.length - 1 &&
          this.freeRoamFinalStopCompleted
        ) {
          this.triggerRuleAlert('DESTINATION ALREADY SERVED — DRIVE FREELY', 0, false);
        } else {
          this.startBoardingSequence();
        }
      } else if (!this.physics.state.doorOpen && this.isBoardingActive) {
        this.handlePrematureDoorClose();
      }
    }
  }

  public toggleLuggageBay() {
    if (!this.busModel.hasLuggageBays?.()) {
      this.triggerRuleAlert('THIS COACH HAS NO UNDERFLOOR LUGGAGE BAYS', 0, false);
      return;
    }
    if (Math.abs(this.physics.state.speedKmh) >= 3) {
      this.triggerRuleAlert('STOP BUS (< 3 KM/H) TO OPEN LUGGAGE BOOT', 0, false);
      return;
    }
    this.luggageOpen = !this.luggageOpen;
    this.busModel.setLuggageOpen?.(this.luggageOpen);
    busAudio.playSwitchClick(true);
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(
      this.luggageOpen ? 'UNDERFLOOR LUGGAGE BOOT OPEN' : 'UNDERFLOOR LUGGAGE BOOT CLOSED',
      0,
      false
    );
  }

  public toggleReverse() {
    this.physics.toggleReverse();
    this.forceTelemetryFlush = true;
  }

  public toggleParkingBrake() {
    const engaged = this.physics.toggleParkingBrake();
    busAudio.playSwitchClick(true);
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(engaged ? 'PARKING BRAKE ENGAGED (P)' : 'PARKING BRAKE RELEASED', 0, false);
  }

  public toggleRetarder(): boolean {
    const on = this.physics.toggleRetarder();
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(
      on ? 'EXHAUST RETARDER ARMED (NO-FADE)' : 'EXHAUST RETARDER OFF',
      0,
      false
    );
    return on;
  }

  public shiftGearUp() {
    this.physics.shiftGearUp();
    this.forceTelemetryFlush = true;
  }

  public shiftGearDown() {
    this.physics.shiftGearDown();
    this.forceTelemetryFlush = true;
  }

  public toggleIgnition() {
    const on = this.physics.toggleIgnition();
    busAudio.playSwitchClick(true);
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(on ? 'ENGINE STARTED — SAFE JOURNEY!' : 'IGNITION KEY OFF', 0, false);
  }

  public setRadioStation(stationId: number) {
    this.radioStationId = ((stationId % 4) + 4) % 4;
    busAudio.setRadioStation(this.radioStationId);
  }

  public cycleRadioStation() {
    this.setRadioStation((this.radioStationId + 1) % 4);
  }

  public adjustSeat(deltaY: number) {
    this.seatOffsetY = Math.max(-0.18, Math.min(0.22, Number((this.seatOffsetY + deltaY).toFixed(2))));
  }

  public toggleMirrorView() {
    this.mirrorWide = !this.mirrorWide;
    this.busModel?.mirrors?.setMirrorAngle(this.mirrorWide, this.mirrorYawOffset, this.mirrorPitchOffset);
    busAudio.playSwitchClick();
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(this.mirrorWide ? 'WIDE HIGHWAY MIRROR ANGLE' : 'STANDARD MIRROR ANGLE', 0, false);
  }

  public adjustMirrorAngle(deltaYaw: number, deltaPitch: number) {
    this.mirrorYawOffset = Math.max(-0.25, Math.min(0.25, Number((this.mirrorYawOffset + deltaYaw).toFixed(2))));
    this.mirrorPitchOffset = Math.max(-0.18, Math.min(0.18, Number((this.mirrorPitchOffset + deltaPitch).toFixed(2))));
    this.busModel?.mirrors?.setMirrorAngle(this.mirrorWide, this.mirrorYawOffset, this.mirrorPitchOffset);
    busAudio.playSwitchClick();
    this.forceTelemetryFlush = true;
  }

  public cycleWiperSpeed() {
    const spd = this.physics.cycleWiperSpeed();
    busAudio.playSwitchClick();
    const labels = ['WIPERS: OFF', 'WIPERS: INTERMITTENT', 'WIPERS: LOW SPEED', 'WIPERS: FAST MONSOON'];
    this.triggerRuleAlert(labels[spd], 0, false);
    this.forceTelemetryFlush = true;
  }

  public toggleSeatbelt() {
    const fastened = this.physics.toggleSeatbelt();
    busAudio.playSwitchClick(true);
    this.triggerRuleAlert(fastened ? 'DRIVER SEATBELT FASTENED' : 'SEATBELT UNBUCKLED', 0, false);
    this.forceTelemetryFlush = true;
  }

  public toggleCabinLight() {
    this.cabinLightOn = !this.cabinLightOn;
    busAudio.playSwitchClick();
    this.updateCabinLightIntensity();
    this.triggerRuleAlert(this.cabinLightOn ? 'CABIN DOME LIGHT ON' : 'CABIN DOME LIGHT OFF', 0, false);
    this.forceTelemetryFlush = true;
  }

  public cycleDashBrightness() {
    this.dashBrightness = this.dashBrightness >= 1.1 ? 0.42 : this.dashBrightness >= 0.8 ? 1.15 : 0.9;
    busAudio.playSwitchClick();
    const label = this.dashBrightness > 1 ? 'HIGH' : this.dashBrightness < 0.6 ? 'LOW' : 'NORMAL';
    this.triggerRuleAlert(`DASH ILLUMINATION: ${label}`, 0, false);
    this.forceTelemetryFlush = true;
  }

  public resetTripMeter() {
    this.physics.resetTripMeter();
    busAudio.playSwitchClick();
    this.triggerRuleAlert('TRIP METER RESET TO 0.0 KM', 0, false);
    this.forceTelemetryFlush = true;
  }

  public handleCockpitTap(clientX: number, clientY: number): boolean {
    const canTapInterior =
      this.cameraMode === 0 ||
      this.cameraMode === 1 ||
      this.specialCameraView === 'cabin_front';
    if (this.isPaused || this.isReplaying || !canTapInterior) {
      return false;
    }
    if (!this.renderer || !this.camera || !this.busModel?.cockpitClickables?.length) {
      return false;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    this._pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._pointerNdc.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
    this._raycaster.setFromCamera(this._pointerNdc, this.camera);

    const hits = this._raycaster.intersectObjects(this.busModel.cockpitClickables, false);
    if (hits.length === 0) return false;

    const action = hits[0].object.userData.cockpitAction as CockpitActionId | undefined;
    if (!action) return false;

    switch (action) {
      case 'ignition':
        this.toggleIgnition();
        break;
      case 'headlights':
        this.toggleHeadlights();
        break;
      case 'highBeam':
        this.toggleHighBeam();
        break;
      case 'leftInd':
        this.toggleLeftIndicator();
        break;
      case 'rightInd':
        this.toggleRightIndicator();
        break;
      case 'indCycle':
        if (this.physics.state.leftIndicator) {
          this.toggleRightIndicator();
        } else if (this.physics.state.rightIndicator) {
          this.toggleRightIndicator();
        } else {
          this.toggleLeftIndicator();
        }
        break;
      case 'hazard':
        this.toggleHazardLights();
        break;
      case 'wiperSpeed':
        this.cycleWiperSpeed();
        break;
      case 'horn':
        this.playAirHorn();
        break;
      case 'door':
        this.toggleDoors();
        break;
      case 'parkingBrake':
        this.toggleParkingBrake();
        break;
      case 'cabinLight':
        this.toggleCabinLight();
        break;
      case 'dashDimmer':
        this.cycleDashBrightness();
        break;
      case 'seatbelt':
        this.toggleSeatbelt();
        break;
      case 'mirrorAdjust':
        this.toggleMirrorView();
        break;
      case 'gearUp':
        if (this.physics.state.manualGearbox) {
          this.shiftGearUp();
        } else {
          this.toggleReverse();
        }
        break;
      case 'gearDown':
        if (this.physics.state.manualGearbox) {
          this.shiftGearDown();
        } else {
          this.toggleReverse();
        }
        break;
    }
    return true;
  }

  private updateCabinLightIntensity() {
    if (!this.busModel?.cabinLight) return;
    const targetIntensity = this.cabinLightOn ? 2.45 : this.headlightsOn ? 1.35 : 0.85;
    this.busModel.cabinLight.intensity = targetIntensity;
    if (this.busModel.rearCabinLight) {
      this.busModel.rearCabinLight.intensity = targetIntensity * 0.92;
    }
  }

  public setCondition(healthPct: number, dirtinessPct: number) {
    this.physics.setCondition(healthPct, dirtinessPct);
    this.busModel.setDirtLevel?.(dirtinessPct);
    this.busModel.applyDamageVisuals?.(this.physics.condition);
  }

  public setVehicleCondition(condition: VehicleConditionState) {
    this.physics.setVehicleCondition(condition);
    this.busModel.applyDamageVisuals?.(this.physics.condition);
    this.forceTelemetryFlush = true;
  }

  public clearLatestCrashReport() {
    this.latestCrashReport = null;
    this.physics.latestCollisionReport = null;
    this.forceTelemetryFlush = true;
  }

  public restAtStop() {
    const nearRest =
      this.nearFacilityPrompt?.type === 'rest_stop' ||
      Boolean(this.lastTerminalOps?.isInTerminalZone);
    if (!nearRest && this.physics.state.fatiguePct < 45) {
      this.triggerRuleAlert('STOP AT REST AREA OR WAIT FOR FATIGUE (> 45%)', 0, false);
      return;
    }
    const cost = TRAFFIC_RULES.teaBreakCost;
    this.fuelSpentTrip += cost;
    this.physics.restBreak();
    this.triggerRuleAlert(`FILTER COFFEE & TEA BREAK (-₹${cost}) · FATIGUE 0%`, 0, false);
  }

  public repairBusRoadside() {
    if (this.physics.state.healthPct >= 98) {
      this.triggerRuleAlert('COACH CONDITION ALREADY OPTIMAL', 0, false);
      return;
    }
    const isDepotBay = Boolean(
      this.lastTerminalOps?.isInTerminalZone && this.lastTerminalOps?.hasMaintenanceBay
    );
    const baseCost = calculateRepairCost(this.physics.state.healthPct);
    const cost = isDepotBay ? Math.round(baseCost * 0.75) : baseCost;
    this.fuelSpentTrip += cost;
    this.physics.repairBus();
    this.busModel.applyDamageVisuals?.(this.physics.condition);
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(
      isDepotBay
        ? `DEPOT SERVICE BAY REPAIR COMPLETE (-₹${cost})`
        : `MECHANIC REPAIR COMPLETE (-₹${cost})`,
      0,
      false
    );
  }

  public repairServiceRoadside(
    serviceId: RepairServiceId,
    trackInTripExpenses: boolean = true
  ): number {
    const cost = calculateSelectiveRepairCost(this.physics.condition, serviceId);
    if (cost <= 0) {
      this.triggerRuleAlert('SELECTED SYSTEM ALREADY HEALTHY', 0, false);
      return 0;
    }
    if (trackInTripExpenses) {
      this.fuelSpentTrip += cost;
    }
    this.physics.repairService(serviceId);
    this.busModel.applyDamageVisuals?.(this.physics.condition);
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(`ROADSIDE REPAIR COMPLETE (-₹${cost})`, 0, false);
    return cost;
  }

  public washBusRoadside() {
    if (this.physics.state.dirtinessPct <= 4) {
      this.triggerRuleAlert('COACH BODYWORK ALREADY CLEAN', 0, false);
      return;
    }
    const isDepotBay = Boolean(
      this.lastTerminalOps?.isInTerminalZone && this.lastTerminalOps?.hasMaintenanceBay
    );
    const baseCost = calculateWashCost(this.physics.state.dirtinessPct);
    const cost = isDepotBay ? Math.round(baseCost * 0.75) : baseCost;
    this.fuelSpentTrip += cost;
    this.physics.washBus();
    this.busModel.setDirtLevel?.(0);
    this.triggerRuleAlert(
      isDepotBay
        ? `DEPOT HIGH-PRESSURE WASH (-₹${cost})`
        : `HIGH-PRESSURE BUS WASH (-₹${cost})`,
      0,
      false
    );
  }

  public announceNextStop() {
    const stop = this.getActiveStop();
    if (!stop) return;
    this.announcementText = `Next Stop: ${stop.nameEn} (${stop.nameTa})`;
    this.announcementTimer = 4.5;
    busAudio.announceBusStop(stop.nameEn, false, stop.nameTa);
  }

  public startReplay() {
    if (this.replayFrames.length < 2) return;
    this.damageInspectionActive = false;
    this.isReplaying = true;
    this.replayPaused = false;
    this.replayCursor = 0;
    this.replayElapsed = 0;
    this.isPaused = false;
  }

  public stopReplay() {
    this.isReplaying = false;
    this.replayPaused = false;
  }

  public toggleReplayPause() {
    if (this.isReplaying) this.replayPaused = !this.replayPaused;
  }

  public setReplaySpeed(mult: 1 | 2) {
    this.replaySpeedMult = mult;
  }

  public setReplayCameraMode(mode: ReplayCameraMode) {
    this.replayCameraMode = mode;
    this.forceTelemetryFlush = true;
  }

  public jumpToReplayBookmark(tSec: number) {
    if (this.replayFrames.length === 0) return;
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < this.replayFrames.length; i++) {
      const diff = Math.abs(this.replayFrames[i].t - tSec);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    this.replayCursor = bestIdx;
    this.replayElapsed = this.replayFrames[bestIdx].t;
    this.forceTelemetryFlush = true;
  }

  private recordReplayIncident(
    label: string,
    severity: 'info' | 'warning' | 'critical'
  ) {
    const tSec =
      this.replayFrames.length > 0
        ? this.replayFrames[this.replayFrames.length - 1].t
        : 0;
    this.replayIncidents = [
      {
        id: `inc_${Date.now()}_${this.replayIncidents.length + 1}`,
        tSec,
        label,
        severity,
      },
      ...this.replayIncidents,
    ].slice(0, 12);
  }

  public setVehicleDocuments(docs: VehicleDocumentsState) {
    this.vehicleDocuments = { ...docs };
    this.forceTelemetryFlush = true;
  }

  public togglePreTripCheckItem(id: PreTripCheckId) {
    if (this.preTripState.status !== 'pending') return;
    const items = this.preTripState.items.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    );
    const done = items.filter((i) => i.checked).length;
    this.preTripState = {
      ...this.preTripState,
      items,
      scorePct: Math.round((done / Math.max(1, items.length)) * 100),
    };
    busAudio.playSwitchClick();
    this.forceTelemetryFlush = true;
  }

  public completePreTripInspection() {
    const items = this.preTripState.items.map((i) => ({ ...i, checked: true }));
    const criticalCount = items.filter((i) => i.status === 'critical').length;
    this.preTripState = {
      status: 'passed',
      items,
      scorePct: 100,
    };
    this.reputationDelta += criticalCount === 0 ? 0.12 : 0.05;
    busAudio.playControlRoomChime();
    this.controlRoom.addLog(
      'DRIVER',
      `Pre-trip walkaround completed (${items.length}/7 checks signed off).`,
      this.routeElapsedSec
    );
    this.triggerRuleAlert('PRE-TRIP INSPECTION SIGNED OFF (+0.1★ REP)', 0, false);
    this.forceTelemetryFlush = true;
  }

  public skipPreTripInspection() {
    this.preTripState = {
      ...this.preTripState,
      status: 'skipped',
    };
    this.reputationDelta -= 0.08;
    this.satisfaction = Math.max(0, this.satisfaction - 3);
    this.controlRoom.addLog(
      'DRIVER',
      'Departed terminal without completing 7-point pre-trip inspection.',
      this.routeElapsedSec
    );
    this.triggerRuleAlert('PRE-TRIP CHECK SKIPPED — SAFETY RATING IMPACT', 0, false);
    this.forceTelemetryFlush = true;
  }

  public rebalanceLuggage(balance: LuggageBalance) {
    this.luggageManifest = {
      ...this.luggageManifest,
      balance,
    };
    this.physics.setLuggageLoad(this.luggageManifest.totalWeightKg, balance);
    busAudio.playSwitchClick();
    this.triggerRuleAlert(`LUGGAGE TRIM SET: ${balance.toUpperCase()}`, 0, false);
    this.forceTelemetryFlush = true;
  }

  public togglePassengerWindows() {
    const windowsOpen = !this.cabinComfort.windowsOpen;
    this.cabinComfort = {
      ...this.cabinComfort,
      windowsOpen,
      acOn: windowsOpen ? false : this.cabinComfort.acOn,
    };
    this.busModel.setCabinComfortState?.(this.cabinComfort);
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      windowsOpen ? 'PASSENGER WINDOWS SLID OPEN' : 'PASSENGER WINDOWS CLOSED',
      0,
      false
    );
    this.forceTelemetryFlush = true;
  }

  public toggleCabinCurtains() {
    this.cabinComfort = {
      ...this.cabinComfort,
      curtainsClosed: !this.cabinComfort.curtainsClosed,
    };
    this.busModel.setCabinComfortState?.(this.cabinComfort);
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      this.cabinComfort.curtainsClosed ? 'SUN CURTAINS DRAWN' : 'SUN CURTAINS TIED BACK',
      0,
      false
    );
    this.forceTelemetryFlush = true;
  }

  public toggleCabinAc() {
    const acOn = !this.cabinComfort.acOn;
    this.cabinComfort = {
      ...this.cabinComfort,
      acOn,
      windowsOpen: acOn ? false : this.cabinComfort.windowsOpen,
    };
    this.busModel.setCabinComfortState?.(this.cabinComfort);
    busAudio.playSwitchClick();
    this.triggerRuleAlert(acOn ? 'COACH CABIN AC ACTIVE' : 'CABIN AC BLOWER OFF', 0, false);
    this.forceTelemetryFlush = true;
  }

  public toggleReadingLights() {
    const readingLightsOn = !this.cabinComfort.readingLightsOn;
    this.cabinComfort = {
      ...this.cabinComfort,
      readingLightsOn,
    };
    this.busModel.setCabinComfortState?.(this.cabinComfort);
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      readingLightsOn ? 'PASSENGER READING LAMPS ON' : 'PASSENGER READING LAMPS OFF',
      0,
      false
    );
    this.forceTelemetryFlush = true;
  }

  public toggleSeatRecliners() {
    const seatsReclined = !this.cabinComfort.seatsReclined;
    this.cabinComfort = {
      ...this.cabinComfort,
      seatsReclined,
    };
    this.busModel.setCabinComfortState?.(this.cabinComfort);
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      seatsReclined ? 'PUSH-BACK SEAT RECLINERS ENABLED' : 'SEATS RETURNED TO UPRIGHT',
      0,
      false
    );
    this.forceTelemetryFlush = true;
  }

  public respondToControlRoom(choiceId: string) {
    const res = this.controlRoom.respondToCall(choiceId, this.routeElapsedSec);
    if (!res) return;
    if (res.moneyDelta !== 0) {
      if (res.moneyDelta > 0) this.totalEarnings += res.moneyDelta;
      else this.fuelSpentTrip += Math.abs(res.moneyDelta);
    }
    this.reputationDelta += res.reputationDelta;
    this.scheduleGraceSec += res.scheduleGraceSec;

    if (choiceId === 'dispatch_van') {
      this.physics.recoverFromBreakdown(Math.min(100, this.physics.state.healthPct + 35));
      this.busModel.applyDamageVisuals?.(this.physics.condition);
    }
    if (res.acceptMedicalEmergency) {
      this.activateHospitalDiversion();
    }
    if (res.grantRestAllowance && this.breakRequest) {
      this.breakRequest = {
        ...this.breakRequest,
        maxUrgencySec: this.breakRequest.maxUrgencySec + 45,
        urgencySec: this.breakRequest.urgencySec + 45,
      };
    }

    this.announcementText = res.announcementEn;
    this.announcementTimer = 5.0;
    busAudio.announceCustomNotice(res.announcementEn, res.announcementTa);
    this.triggerRuleAlert(
      `CONTROL ROOM: ${res.logText.slice(0, 46).toUpperCase()}`,
      Math.max(0, res.moneyDelta),
      false
    );
    this.forceTelemetryFlush = true;
  }

  private activateHospitalDiversion() {
    const s = this.physics.state;
    const hospitals = HIGHWAY_FACILITIES.filter((f) => f.type === 'hospital');
    if (hospitals.length === 0) return;
    let nearest = hospitals[0];
    let bestD = Infinity;
    for (const h of hospitals) {
      const d = Math.hypot(s.x - h.x, s.z - h.z);
      if (d < bestD) {
        bestD = d;
        nearest = h;
      }
    }
    this.medicalEmergency = {
      active: true,
      passengerDesc: 'Senior passenger experiencing acute dizziness',
      condition: 'Urgent medical stabilization',
      hospitalId: nearest.id,
      hospitalName: nearest.name,
      hospitalX: nearest.x,
      hospitalZ: nearest.z,
      timeRemainingSec: 165,
      severity: 'critical',
    };
    this.recordReplayIncident(`Hospital Diversion: ${nearest.name}`, 'warning');
    this.refreshNavigation(this.clock.getElapsedTime());
    this.forceTelemetryFlush = true;
  }

  public callControlRoom(actionId: DriverOutboundActionId) {
    const s = this.physics.state;
    switch (actionId) {
      case 'report_road_damage': {
        this.patchedRoadZones.push({ x: s.x, z: s.z });
        this.dynamicPotholes = this.dynamicPotholes.filter((p) => Math.hypot(s.x - p.x, s.z - p.z) > 65);
        this.cityEnvironment.setPatchedRoadZone?.(s.x, s.z);
        this.controlRoom.addLog(
          'DRIVER',
          `Reported severe road damage at (${Math.round(s.x)}, ${Math.round(s.z)}). Highways crew dispatched.`,
          this.routeElapsedSec
        );
        this.totalEarnings += 35;
        this.reputationDelta += 0.1;
        busAudio.playControlRoomChime();
        this.triggerRuleAlert('HIGHWAYS CREW PATCHED ROAD (+₹35 CIVIC BONUS)', 35, false);
        break;
      }
      case 'request_mechanic': {
        if (this.breakdownState?.active) {
          this.requestRoadsideRecovery('mechanic');
        } else {
          this.fuelSpentTrip += 85;
          this.physics.recoverFromBreakdown(Math.min(100, this.physics.state.healthPct + 25));
          this.busModel.applyDamageVisuals?.(this.physics.condition);
          this.controlRoom.addLog(
            'DRIVER',
            'Requested mobile depot mechanic inspection en route (-₹85).',
            this.routeElapsedSec
          );
          busAudio.playControlRoomChime();
          this.triggerRuleAlert('MOBILE MECHANIC ASSISTED (+25% HEALTH · -₹85)', 0, false);
        }
        break;
      }
      case 'request_tow': {
        if (this.breakdownState?.active) {
          this.requestRoadsideRecovery('tow');
        } else {
          this.fuelSpentTrip += 140;
          this.physics.recoverFromBreakdown(92);
          this.busModel.applyDamageVisuals?.(this.physics.condition);
          this.controlRoom.addLog(
            'DRIVER',
            'Requested heavy recovery unit & towed to safe layby (-₹140).',
            this.routeElapsedSec
          );
          busAudio.playControlRoomChime();
          this.triggerRuleAlert('HEAVY RECOVERY COMPLETED (-₹140)', 0, false);
        }
        break;
      }
      case 'request_hospital_corridor': {
        this.activateHospitalDiversion();
        this.controlRoom.addLog(
          'DRIVER',
          `Requested emergency green corridor to ${this.medicalEmergency?.hospitalName || 'nearest hospital'}.`,
          this.routeElapsedSec
        );
        busAudio.announceCustomNotice(
          'Emergency medical green corridor active. Diverting to nearest hospital.',
          'அவசர மருத்துவ உதவி பாதை செயல்படுத்தப்பட்டது.'
        );
        this.triggerRuleAlert('GREEN CORRIDOR ACTIVE — FOLLOW GPS TO HOSPITAL', 0, false);
        break;
      }
      case 'notify_delay': {
        this.scheduleGraceSec += 40;
        this.controlRoom.addLog(
          'DRIVER',
          'Notified Division Control of traffic / crossing delay (+40s timetable grace).',
          this.routeElapsedSec
        );
        busAudio.announceCustomNotice(
          'Control room updated on highway traffic delay. Thank you for riding with us.',
          'கட்டுப்பாட்டு அறைக்கு தாமத தகவல் தெரிவிக்கப்பட்டது.'
        );
        this.triggerRuleAlert('CONTROL LOGGED DELAY (+40s GRACE)', 0, false);
        break;
      }
    }
    this.forceTelemetryFlush = true;
  }

  public requestRoadsideRecovery(mode: 'mechanic' | 'tow') {
    if (!this.breakdownState?.active) return;
    const eta = mode === 'tow' ? 8 : 5;
    const cost = mode === 'tow' ? 140 : 90;
    this.fuelSpentTrip += cost;
    this.breakdownState = {
      ...this.breakdownState,
      recoveryMode: mode,
      etaSeconds: eta,
      totalEtaSeconds: eta,
    };
    this.controlRoom.addLog(
      'DRIVER',
      `Dispatched ${mode === 'tow' ? 'Heavy Recovery Tow' : 'Mobile Mechanic'} (ETA ${eta}s · -₹${cost}).`,
      this.routeElapsedSec
    );
    busAudio.playControlRoomChime();
    this.triggerRuleAlert(
      `${mode === 'tow' ? 'TOW TRUCK' : 'MECHANIC'} DISPATCHED · ETA ${eta}s (-₹${cost})`,
      0,
      false
    );
    this.forceTelemetryFlush = true;
  }

  public scrubReplay(pct: number) {
    if (this.replayFrames.length === 0) return;
    const clamped = Math.max(0, Math.min(100, pct));
    this.replayCursor = Math.min(
      this.replayFrames.length - 1,
      Math.floor((clamped / 100) * (this.replayFrames.length - 1))
    );
    this.replayElapsed = this.replayFrames[this.replayCursor].t;
  }

  public refuelBus() {
    this.refuelWithOption('full');
  }

  public refuelWithOption(mode: '500' | '1500' | '25pct' | '50pct' | 'full') {
    const isNearPetrol =
      this.nearFacilityPrompt?.type === 'petrol' ||
      Boolean(this.lastTerminalOps?.isInTerminalZone && this.lastTerminalOps?.hasFuelBay);
    if (this.physics.state.fuelPct >= 98) {
      this.triggerRuleAlert('DIESEL TANK ALREADY FULL', 0, false);
      return;
    }
    if (!isNearPetrol && this.physics.state.fuelPct > 25) {
      this.triggerRuleAlert('VISIT PETROL BUNK TO REFUEL ABOVE 25%', 0, false);
      return;
    }

    const ratePerLiter = isNearPetrol ? 94 : 118;
    const tankLiters = 320;
    const currentLiters = (this.physics.state.fuelPct / 100) * tankLiters;
    const missingLiters = Math.max(0, tankLiters - currentLiters);

    let addLiters = missingLiters;
    if (mode === '500') addLiters = Math.min(missingLiters, 500 / ratePerLiter);
    else if (mode === '1500') addLiters = Math.min(missingLiters, 1500 / ratePerLiter);
    else if (mode === '25pct') addLiters = Math.min(missingLiters, tankLiters * 0.25);
    else if (mode === '50pct') addLiters = Math.min(missingLiters, tankLiters * 0.5);

    const addPct = (addLiters / tankLiters) * 100;
    const targetPct = Math.min(100, Math.round(this.physics.state.fuelPct + Math.max(2, addPct)));
    const estFull = calculateRefuelEstimate(this.physics.state.fuelPct, isNearPetrol);
    const ratio = Math.max(0.1, Math.min(1, (targetPct - this.physics.state.fuelPct) / Math.max(1, 100 - this.physics.state.fuelPct)));
    const cost = Math.max(20, Math.round((estFull.cost || 80) * ratio));
    const litersDispensed = Math.max(1, Math.round(addLiters));

    this.physics.refuel(targetPct);
    this.fuelSpentTrip += cost;
    busAudio.playFareChime();
    this.triggerRuleAlert(
      isNearPetrol
        ? `IOCL BUNK +${litersDispensed}L DIESEL (${targetPct}% · -₹${cost})`
        : `ROADSIDE EMERGENCY +${litersDispensed}L (-₹${cost})`,
      0,
      false
    );
    this.forceTelemetryFlush = true;
  }

  public toggleLeftIndicator() {
    this.physics.toggleLeftIndicator();
    busAudio.playIndicatorClick(true);
  }

  public toggleRightIndicator() {
    this.physics.toggleRightIndicator();
    busAudio.playIndicatorClick(true);
  }

  public toggleHazardLights() {
    this.physics.toggleHazardLights();
    busAudio.playIndicatorClick(true);
  }

  public toggleCruiseControl() {
    const target = this.physics.toggleCruiseControl();
    if (target !== null) {
      this.triggerRuleAlert(`CRUISE SET: ${target} KM/H`, 0, false);
    } else if (this.physics.state.cruiseControlSpeed === null) {
      this.triggerRuleAlert(
        this.physics.state.speedKmh < 15
          ? 'REACH 15+ KM/H FORWARD TO SET CRUISE'
          : 'CRUISE CONTROL OFF',
        0,
        false
      );
    }
  }

  public toggleWipers() {
    this.physics.toggleWipers();
    busAudio.playSwitchClick();
    this.forceTelemetryFlush = true;
  }

  public toggleHeadlights() {
    this.setHeadlights(!this.headlightsOn);
    busAudio.playSwitchClick();
  }

  public toggleParkingLights() {
    this.parkingLightsOn = !this.parkingLightsOn;
    if (!this.parkingLightsOn && this.headlightsOn) {
      this.setHeadlights(false);
    }
    busAudio.playSwitchClick();
    this.forceTelemetryFlush = true;
    this.triggerRuleAlert(
      this.parkingLightsOn ? 'PARKING LAMPS ON (POS)' : 'EXTERIOR LAMPS OFF',
      0,
      false
    );
  }

  public toggleHighBeam() {
    if (!this.headlightsOn) {
      this.setHeadlights(true);
      this.highBeam = true;
    } else {
      this.highBeam = !this.highBeam;
    }
    busAudio.playSwitchClick();
    if (this.highBeam) {
      const s = this.physics.state;
      this.trafficSystem?.notifyPlayerHorn(s.x, s.z, s.heading, true);
    }
    const intensity = this.headlightsOn ? (this.highBeam ? 6.5 : 4.0) : 0;
    const z = this.physics.condition.zones;
    this.busModel.leftHeadlight.intensity = z.leftHeadlightBroken ? 0 : intensity;
    this.busModel.rightHeadlight.intensity = z.rightHeadlightBroken ? 0 : intensity;
  }

  public setHeadlights(on: boolean) {
    this.headlightsOn = on;
    if (on) {
      this.parkingLightsOn = true;
    } else {
      this.parkingLightsOn = false;
      this.highBeam = false;
    }
    const intensity = on ? (this.highBeam ? 6.5 : 4.0) : 0;
    const z = this.physics.condition.zones;
    this.busModel.leftHeadlight.intensity = z.leftHeadlightBroken ? 0 : intensity;
    this.busModel.rightHeadlight.intensity = z.rightHeadlightBroken ? 0 : intensity;
    this.updateCabinLightIntensity();
  }

  public cycleCamera() {
    this.specialCameraView = 'none';
    this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
    if (this.cameraMode === 0 || this.cameraMode === 1) this.dashRefreshTimer = 0;
    this.resetCameraLook();
  }

  public setCameraMode(mode: number) {
    this.specialCameraView = 'none';
    this.cameraMode = Math.max(0, Math.min(CAMERA_MODES.length - 1, mode));
    if (this.cameraMode === 0 || this.cameraMode === 1) this.dashRefreshTimer = 0;
    this.resetCameraLook();
  }

  public setSpecialCameraView(view: SpecialCameraView) {
    this.specialCameraView = view;
    this.mirrorPeek = null;
    this.resetCameraLook();
    this.forceTelemetryFlush = true;
  }

  public setCameraLookDelta(dxNorm: number, dyNorm: number) {
    this.mirrorPeek = null;
    const sens = this.cameraSensitivity * 2.4;
    if (this.cameraMode === 7) {
      this.cameraYawOffset -= dxNorm * sens * 1.4;
      this.cameraPitchOffset = Math.max(-0.4, Math.min(0.65, this.cameraPitchOffset - dyNorm * sens * 0.7));
    } else {
      this.cameraYawOffset = Math.max(-2.2, Math.min(2.2, this.cameraYawOffset - dxNorm * sens));
      this.cameraPitchOffset = Math.max(-0.55, Math.min(0.65, this.cameraPitchOffset - dyNorm * sens * 0.7));
    }
  }

  public resetCameraLook() {
    this.mirrorPeek = null;
    this.cameraYawOffset = this.cameraMode === 7 ? 0.65 : 0;
    this.cameraPitchOffset = this.cameraMode === 7 ? 0.15 : 0;
  }

  public peekMirrorCamera(side: 'left' | 'right' | null) {
    this.mirrorPeek = side;
    if (side === 'left') {
      this.cameraYawOffset = 0.92;
      this.cameraPitchOffset = -0.05;
    } else if (side === 'right') {
      this.cameraYawOffset = -0.88;
      this.cameraPitchOffset = -0.05;
    } else {
      this.cameraYawOffset = 0;
      this.cameraPitchOffset = 0;
    }
    this.forceTelemetryFlush = true;
  }

  public setConvoyPeers(peers: ConvoyPeerTelemetry[]) {
    this.convoyPeers = peers;
  }

  public selectTerminalBay(stopId: string, bayNumber: number) {
    this.terminalTracker.selectBay(stopId, bayNumber);
    this.triggerRuleAlert(`PLATFORM BAY #${bayNumber} SELECTED FOR BOARDING`, 0, false);
    this.forceTelemetryFlush = true;
  }

  private syncBusLedBoard() {
    const destId = this.activeRoute.stops[this.activeRoute.stops.length - 1];
    const destStop = BUS_STOPS.find((st) => st.id === destId) || this.getActiveStop();
    const originId = this.activeRoute.stops[0];
    const originStop = BUS_STOPS.find((st) => st.id === originId);
    const tamil = originStop && destStop && originStop.id !== destStop.id
      ? `${originStop.nameTa.split(' ')[0]} ➔ ${destStop.nameTa.split(' ')[0]}`
      : destStop?.nameTa || this.currentLivery.ledTamil;
    const english = `${this.activeRoute.code} ${destStop ? destStop.city.toUpperCase() : this.currentLivery.ledEnglish}`;
    this.busModel.updateLedDestination?.(tamil, english);
  }

  public setLivery(livery: BusLivery) {
    this.currentLivery = livery;
    const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === livery.id);
    if (spec) {
      this.physics.setBusTopSpeed(spec.topSpeedKmh);
      this.physics.setBusSpecs(spec.weightKg, spec.lengthMeters, spec);
    }
    busAudio.setEngineProfile(livery.busCategory || 'gov_ordinary');
    this.busModel.updateLivery(livery, this.activeCustomization);
    if (this.luggageOpen && !this.busModel.hasLuggageBays?.()) {
      this.luggageOpen = false;
      this.busModel.setLuggageOpen?.(false);
    }
    this.syncBusLedBoard();
    if (this.isShowcaseOrbit && this.showcaseHeroMode) {
      this.stageShowcaseTerminalStop(this.getShowcaseStopForLivery(livery));
    }
    this.activeHornId = livery.hornDefault;
    this.forceTelemetryFlush = true;
  }

  public setTimeOfDay(id: TimeOfDayId) {
    this.timeOfDay = id;
    this.dayNightProgressTimer = 0;
    this.applyEnvironmentLighting();
  }

  public setWeather(weather: WeatherId, instant: boolean = true) {
    if (instant) {
      this.weather = weather;
      this.fromWeather = weather;
      this.targetWeather = weather;
      this.weatherBlend = 1.0;
      this.skyDomeAppliedForTarget = true;
      this.weatherHoldTimer = (44 + Math.random() * 24) * this.weatherCycleMult;
      const metrics = this.getWeatherPresetMetrics(weather);
      this.rainIntensity = metrics.rain;
      this.mistIntensity = metrics.mist;
      this.roadWetness = metrics.wet;
      this.physics.setWeather(weather);
      this.applyEnvironmentLighting();
      this.forceTelemetryFlush = true;
    } else {
      this.fromWeather = this.weather;
      this.targetWeather = weather;
      this.weatherBlend = 0;
      this.skyDomeAppliedForTarget = false;
      this.forceTelemetryFlush = true;
    }
  }

  public cycleWeather() {
    const list: WeatherId[] = ['sunny', 'cloudy', 'fog', 'rain', 'thunderstorm'];
    const nextIdx = (list.indexOf(this.weather) + 1) % list.length;
    this.setWeather(list[nextIdx], true);
  }

  private getWeatherPresetMetrics(w: WeatherId) {
    const timePreset = TIME_OF_DAY_PRESETS.find((p) => p.id === this.timeOfDay) || TIME_OF_DAY_PRESETS[0];
    const preset = WEATHER_PRESETS.find((p) => p.id === w) || WEATHER_PRESETS[0];
    let skyHex: number = timePreset.skyColor;
    let fogHex: number = timePreset.fogColor;
    let hemiHex: number = timePreset.ambientColor;

    if (w === 'thunderstorm') {
      skyHex = timePreset.isNight ? 0x020617 : 0x0f172a;
      fogHex = timePreset.isNight ? 0x020617 : 0x1e293b;
      hemiHex = 0x1e293b;
    } else if (w === 'rain') {
      skyHex = timePreset.isNight ? 0x05070d : 0x1e293b;
      fogHex = timePreset.isNight ? 0x05070d : 0x273549;
      hemiHex = 0x334155;
    } else if (w === 'fog') {
      skyHex = timePreset.isNight ? 0x0f172a : 0x94a3b8;
      fogHex = timePreset.isNight ? 0x1e293b : 0xcbd5e1;
      hemiHex = timePreset.isNight ? 0x334155 : 0xcbd5e1;
    } else if (w === 'cloudy') {
      skyHex = timePreset.isNight ? 0x070b14 : 0x64748b;
      fogHex = timePreset.isNight ? 0x070b14 : 0x94a3b8;
      hemiHex = timePreset.isNight ? 0x1e293b : 0x94a3b8;
    }

    return {
      rain: preset.rainIntensity,
      mist: w === 'fog' ? 1.0 : w === 'thunderstorm' ? 0.44 : w === 'cloudy' ? 0.28 : w === 'rain' ? 0.34 : 0,
      wet: w === 'rain' || w === 'thunderstorm' ? 1.0 : w === 'fog' ? 0.06 : w === 'cloudy' ? 0.08 : 0,
      skyDarken: preset.skyDarken,
      fogMult: preset.fogDensityMult,
      skyHex,
      fogHex,
      hemiHex,
    };
  }

  private pickNextDynamicWeather(): WeatherId {
    const altitude = this.physics.state.y;
    const isHillGhat = altitude > 16;
    const seasonProf = SEASON_PROFILES[this.season];
    const curr = this.targetWeather;
    if (this.season === 'monsoon') {
      if (curr === 'sunny') return 'cloudy';
      if (curr === 'cloudy') return Math.random() < 0.78 ? 'rain' : 'fog';
      if (curr === 'rain') return Math.random() < 0.55 ? 'thunderstorm' : 'rain';
      if (curr === 'thunderstorm') return 'rain';
      return 'rain';
    }
    if (this.season === 'winter') {
      if (curr === 'sunny') return Math.random() < 0.65 ? 'fog' : 'cloudy';
      if (curr === 'fog') return Math.random() < 0.55 ? 'cloudy' : 'fog';
      if (curr === 'cloudy') return Math.random() < 0.5 * seasonProf.fogProbabilityMult ? 'fog' : 'sunny';
      return 'cloudy';
    }
    if (isHillGhat) {
      if (curr === 'sunny') return 'cloudy';
      if (curr === 'cloudy') return Math.random() < 0.68 ? 'fog' : 'rain';
      if (curr === 'fog') return Math.random() < 0.5 ? 'rain' : 'cloudy';
      if (curr === 'rain') return Math.random() < 0.38 ? 'thunderstorm' : 'fog';
      return 'rain';
    }
    if (curr === 'sunny') return 'cloudy';
    if (curr === 'cloudy') return Math.random() < 0.62 ? 'rain' : 'fog';
    if (curr === 'rain') return Math.random() < 0.45 ? 'thunderstorm' : 'cloudy';
    if (curr === 'thunderstorm') return 'rain';
    return Math.random() < 0.55 ? 'sunny' : 'cloudy';
  }

  private updateDynamicWeather(dt: number) {
    const s = this.physics.state;
    const timePreset = TIME_OF_DAY_PRESETS.find((p) => p.id === this.timeOfDay) || TIME_OF_DAY_PRESETS[0];

    if (this.dynamicWeatherEnabled) {
      if (this.weatherBlend < 1) {
        this.weatherBlend = Math.min(1, this.weatherBlend + dt / 16.0);
        if (this.weatherBlend >= 0.55 && !this.skyDomeAppliedForTarget) {
          this.skyDomeAppliedForTarget = true;
          this.weather = this.targetWeather;
          this.cityEnvironment.setAtmosphere(this.timeOfDay, this.weather, timePreset.isNight);
          this.forceTelemetryFlush = true;
        }
      } else {
        this.weatherHoldTimer -= dt;
        if (this.weatherHoldTimer <= 0) {
          const nextW = this.pickNextDynamicWeather();
          this.weatherHoldTimer = (44 + Math.random() * 26) * this.weatherCycleMult;
          this.setWeather(nextW, false);
          const shiftLabel =
            nextW === 'thunderstorm'
              ? 'WEATHER SHIFT: SEVERE THUNDERSTORM & GALE!'
              : nextW === 'rain'
              ? 'WEATHER SHIFT: MONSOON RAIN APPROACHING'
              : nextW === 'fog'
              ? 'WEATHER SHIFT: HILL MIST ROLLING IN'
              : nextW === 'cloudy'
              ? 'WEATHER SHIFT: OVERCAST CLOUDS GATHERING'
              : 'WEATHER SHIFT: SKIES CLEARING UP';
          this.triggerRuleAlert(shiftLabel, 0, false);
        }
      }
    }

    const fromM = this.getWeatherPresetMetrics(this.fromWeather);
    const toM = this.getWeatherPresetMetrics(this.targetWeather);
    const t = this.weatherBlend;

    this.rainIntensity = fromM.rain + (toM.rain - fromM.rain) * t;
    this.mistIntensity = fromM.mist + (toM.mist - fromM.mist) * t;
    const targetWet = fromM.wet + (toM.wet - fromM.wet) * t;
    if (targetWet > this.roadWetness) {
      this.roadWetness = Math.min(1, this.roadWetness + Math.min(targetWet - this.roadWetness, dt * 0.08));
    } else {
      this.roadWetness = Math.max(targetWet, this.roadWetness - dt * 0.025);
    }

    this.physics.setWeatherBlend(this.weather, this.rainIntensity, this.mistIntensity, this.roadWetness);
    const seasonProf = SEASON_PROFILES[this.season];
    const floodLvl = Math.min(
      1,
      seasonProf.floodRiskBase * 0.45 + (this.rainIntensity > 0.35 ? this.rainIntensity * 0.65 : 0)
    );
    if (Math.abs(floodLvl - this.currentWeatherFloodLevel) > 0.04) {
      this.currentWeatherFloodLevel = floodLvl;
      this.cityEnvironment.setFloodLevel?.(floodLvl);
      this.trafficSystem.setFestivalTrafficMult?.(
        FESTIVAL_PROFILES[this.festival].trafficDensityMult,
        floodLvl > 0.35
      );
    }

    this._fromSkyCol.setHex(fromM.skyHex);
    this._toSkyCol.setHex(toM.skyHex);
    this._bgColor.copy(this._fromSkyCol).lerp(this._toSkyCol, t);
    this.scene.background = this._bgColor;

    this._fromFogCol.setHex(fromM.fogHex);
    this._toFogCol.setHex(toM.fogHex);
    this._fogExp.color.copy(this._fromFogCol).lerp(this._toFogCol, t);
    const fogMult = fromM.fogMult + (toM.fogMult - fromM.fogMult) * t;
    this._fogExp.density = 0.0026 * fogMult;
    this.scene.fog = this._fogExp;

    if (this.lightningFlashDuration <= 0) {
      const skyDarken = fromM.skyDarken + (toM.skyDarken - fromM.skyDarken) * t;
      this.dirLight.intensity = timePreset.sunIntensity * skyDarken;
      this._fromHemiCol.setHex(fromM.hemiHex);
      this._toHemiCol.setHex(toM.hemiHex);
      this.hemiLight.color.copy(this._fromHemiCol).lerp(this._toHemiCol, t);
    }

    if (this.rainIntensity > 0.25 || this.season === 'monsoon') {
      const targetBloom = this.season === 'monsoon' ? 0.95 : 0.85;
      this.postRainBloom = Math.min(1, Math.max(this.postRainBloom, targetBloom * Math.max(this.rainIntensity, this.season === 'monsoon' ? 0.75 : 0)));
    } else {
      this.postRainBloom = Math.max(0, this.postRainBloom - dt * 0.012);
    }

    this.cityEnvironment.updateWetnessAndMist(
      this.roadWetness,
      this.mistIntensity,
      this.rainIntensity,
      this.timeOfDay,
      timePreset.isNight
    );
    this.cityEnvironment.setSeasonAndWeather?.({
      season: this.season,
      weather: this.weather,
      wetness: this.roadWetness,
      rainIntensity: this.rainIntensity,
      fogIntensity: this.mistIntensity,
      postRainBloom: this.postRainBloom,
      isNight: timePreset.isNight,
    });
    this.busModel.updateWetLook(this.roadWetness);
    const needTrafficLights = timePreset.isNight || this.rainIntensity > 0.35 || this.mistIntensity > 0.45;
    this.trafficSystem.setTrafficLights(needTrafficLights);
    busAudio.updateWeatherAcoustics(this.rainIntensity, this.roadWetness, s.speedKmh);
  }

  private applyEnvironmentLighting() {
    const timePreset = TIME_OF_DAY_PRESETS.find((p) => p.id === this.timeOfDay) || TIME_OF_DAY_PRESETS[0];
    const m = this.getWeatherPresetMetrics(this.weather);

    this._bgColor.setHex(m.skyHex);
    this.scene.background = this._bgColor;
    this._fogExp.color.setHex(m.fogHex);
    this._fogExp.density = 0.0026 * m.fogMult;
    this.scene.fog = this._fogExp;

    this.dirLight.color.setHex(timePreset.sunColor);
    this.dirLight.intensity = timePreset.sunIntensity * m.skyDarken;
    this.hemiLight.intensity = 0.72;
    this.hemiLight.color.setHex(m.hemiHex);
    const isTwilight = this.timeOfDay === 'sunrise' || this.timeOfDay === 'sunset';
    this.hemiLight.groundColor.setHex(
      timePreset.isNight ? 0x161b26 : isTwilight ? 0x2b2d36 : 0x44403c
    );
    if (this.renderer) {
      this.renderer.toneMappingExposure = timePreset.isNight
        ? 1.08
        : isTwilight
          ? 1.14
          : 1.18;
    }

    const shouldHeadlights =
      timePreset.isNight ||
      (this.isShowcaseOrbit && isTwilight) ||
      this.weather === 'rain' ||
      this.weather === 'thunderstorm' ||
      this.weather === 'fog';
    this.setHeadlights(shouldHeadlights);

    const s = this.physics.state;
    const rx = s.x - this.renderOriginX;
    const rz = s.z - this.renderOriginZ;
    if (timePreset.isNight) {
      this.dirLight.position.set(rx - 25, s.y + 65, rz - 35);
    } else if (this.timeOfDay === 'sunrise') {
      this.dirLight.position.set(rx + 170, s.y + 52, rz + 110);
    } else if (this.timeOfDay === 'sunset') {
      this.dirLight.position.set(rx - 165, s.y + 48, rz - 90);
    } else if (this.timeOfDay === 'afternoon') {
      this.dirLight.position.set(rx - 75, s.y + 150, rz + 65);
    } else {
      this.dirLight.position.set(rx + 120, s.y + 180, rz + 90);
    }
    this.dirLight.target.position.set(rx, s.y, rz);
    this.dirLight.target.updateMatrixWorld();

    this.busModel.updateWetLook(m.wet);
    this.cityEnvironment.setAtmosphere(this.timeOfDay, this.weather, timePreset.isNight);
    this.cityEnvironment.setSeasonAndWeather?.({
      season: this.season,
      weather: this.weather,
      wetness: m.wet,
      rainIntensity: m.rain,
      fogIntensity: m.mist,
      postRainBloom: this.season === 'monsoon' ? Math.max(this.postRainBloom, 0.8) : this.postRainBloom,
      isNight: timePreset.isNight,
    });
    this.trafficSystem.setTrafficLights(shouldHeadlights);
    this.trafficSystem.setTrafficTimeOfDay?.(this.timeOfDay);
  }

  private updateDayNightProgression(dt: number) {
    if (this.dayNightCycleSpeed === 'static') return;
    const phaseDurationSec =
      this.dayNightCycleSpeed === 'fast'
        ? 32
        : this.dayNightCycleSpeed === 'normal'
          ? 68
          : 120;
    this.dayNightProgressTimer += dt;
    if (this.dayNightProgressTimer >= phaseDurationSec) {
      this.dayNightProgressTimer = 0;
      const idx = TIME_OF_DAY_PRESETS.findIndex((p) => p.id === this.timeOfDay);
      const next = TIME_OF_DAY_PRESETS[(idx + 1) % TIME_OF_DAY_PRESETS.length];
      this.setTimeOfDay(next.id);
      this.triggerRuleAlert(`TIME SHIFT: ${next.name.toUpperCase()}`, 0, false);
    }
  }

  private resetOperationalSystemsForRoute(route: RouteDefinition) {
    this.controlRoom.reset(`${route.code} · ${route.titleEn}`);
    this.preTripState = {
      status: 'pending',
      items: buildPreTripChecks(
        this.physics.condition,
        this.physics.state.fuelPct,
        this.physics.state.airPressure
      ),
      scorePct: 0,
    };
    const maxCap = getLuggageCapacityByCategory(this.currentLivery.busCategory);
    this.luggageManifest = {
      smallCount: 4,
      mediumCount: 2,
      heavyCount: 1,
      totalWeightKg: 95,
      maxCapacityKg: maxCap,
      balance: 'balanced',
    };
    this.physics.setLuggageLoad(this.luggageManifest.totalWeightKg, 'balanced');
    this.physics.setFloodWaterDepth(0);
    this.breakRequest = null;
    this.breakSpawnTimer = 46;
    this.medicalEmergency = null;
    this.breakdownState = null;
    this.overheatSustainedSec = 0;
    this.blindSpotLeft = false;
    this.blindSpotRight = false;
    this.blindSpotWarning = null;
    this.blindSpotCooldown = 0;
    this.parkingAssist = null;
    this.replayCameraMode = 'dashcam';
    this.replayIncidents = [];
    this.gpsRecalculating = false;
    this.routeDeviationM = 0;
    this.offRouteRecalcCooldown = 0;
    this.crossingGraceSec = 0;
    this.scheduleGraceSec = 0;
    this.routeElapsedSec = 0;
    this.schoolZoneCooldown = 0;
    this.floodWarningCooldown = 0;
    this.reputationDelta = 0;
  }

  public setRoute(route: RouteDefinition) {
    this.activeRoute = route;
    this.currentStopIndex = 0;
    this.passengersBoardedTotal = 0;
    this.ticketsIssued = 0;
    this.totalPassengersTarget = route.stops.reduce((acc, sid) => {
      const stop = BUS_STOPS.find((st) => st.id === sid);
      return acc + (stop ? stop.passengersWaiting : 5);
    }, 0);
    this.totalEarnings = 0;
    this.fuelSpentTrip = 0;
    this.tollsPaidTrip = 0;
    this.lastTollPaidId = '';
    this.lastPoliceCheckId = '';
    this.lastSpeedCamId = '';
    this.lastRailViolationId = '';
    this.lastRedLightJunction = '';
    this.lastVoiceNavStepKey = '';
    this.nearFacilityPrompt = null;
    this.railGateClosed = false;
    this.wrongWayCooldown = 0;
    this.speedFineCooldown = 0;
    this.redLightCooldown = 0;
    this.ruleAlertTimer = 0;
    this.announcementTimer = 0;
    this.ignitionReminderCooldown = 0;
    this.driveLockReminderCooldown = 0;
    this.sustainedOverspeedTimer = 0;
    this.luggageOpen = false;
    this.busModel.setLuggageOpen?.(false);
    this.passengerManifest.clear();
    this.replayFrames = [];
    this.replayRecordTimer = 0;
    this.damageInspectionActive = false;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayCursor = 0;
    this.replayElapsed = 0;
    this.keysHeld = {};
    this.mobileInputsActive = false;
    this.satisfaction = 100;
    this.distanceTraveledMeters = 0;
    this.collisionCountTrip = 0;
    this.routeTimeLeft = route.targetSeconds;
    this.routeCompleted = false;
    this.missionFailed = false;
    this.freeRoamFinalStopCompleted = false;
    this.isBoardingActive = false;
    this.boardingTimer = 0;
    this.boardingTargetCount = 0;
    this.boardingDoneCount = 0;
    this.boardingFareAccum = 0;
    this.boardingStopId = '';
    this.ruleAlert = null;
    this.announcementText = null;
    this.computeRouteLegDistances(route);
    this.positionBusAtRouteStart(route);
    this.resetOperationalSystemsForRoute(route);
    this.syncBusLedBoard();
  }

  public setMobileInput(
    throttle: number,
    steer: number,
    brake: boolean | number,
    _reverse: boolean,
    clutch: boolean = false,
    handbrake?: boolean
  ) {
    const brakeActive = typeof brake === 'number' ? brake > 0.02 : brake;
    this.mobileThrottleInput = throttle;
    this.mobileSteerInput = steer;
    this.mobileBrakeInput = brake;
    this.mobileClutchInput = clutch;
    this.mobileHandbrakeInput = !!handbrake;
    this.mobileInputsActive = throttle !== 0 || steer !== 0 || brakeActive || clutch || !!handbrake;
    this.physics.setInputs(throttle, steer, brake, undefined, clutch, handbrake);
    if (!this.isPaused) {
      if (this.physics.state.engineRunning) {
        busAudio.startEngine();
      }
      busAudio.startAmbientMusic();
    }
  }

  private isBusAtActiveStop(): boolean {
    const activeStop = this.getActiveStop();
    if (!activeStop) return false;
    const dist = Math.hypot(this.physics.state.x - activeStop.x, this.physics.state.z - activeStop.z);
    return dist <= activeStop.radius + 1.5;
  }

  private getActiveStop() {
    const stopId = this.activeRoute.stops[this.currentStopIndex];
    return BUS_STOPS.find((s) => s.id === stopId) || BUS_STOPS[0];
  }

  private refreshNavigation(timeSec: number) {
    const s = this.physics.state;
    const activeStop = this.getActiveStop();
    const targetStop: BusStop = this.medicalEmergency?.active
      ? {
          id: this.medicalEmergency.hospitalId,
          nameEn: this.medicalEmergency.hospitalName,
          nameTa: this.medicalEmergency.hospitalName,
          city: 'Emergency Hospital',
          x: this.medicalEmergency.hospitalX,
          z: this.medicalEmergency.hospitalZ,
          radius: 16,
          idealHeading: s.heading,
          passengerGroup: 'Commuters',
          landmark: 'Hospital Emergency Bay',
          roadAxis: 'vertical',
          shelterOffsetX: 0,
          shelterOffsetZ: 0,
          shelterRotY: 0,
          ticketRate: 0,
          passengersWaiting: 0,
          environment: 'city',
          unlockLevel: 1,
        }
      : activeStop;
    this.cachedAdvice = navigationGraph.computeAdvice(s.x, s.z, s.heading, targetStop, timeSec);
    this.routeDeviationM = Math.round(
      getDistanceFromRoutePolyline(s.x, s.z, this.cachedAdvice.waypoints)
    );
    const nowOffRoute =
      this.routeDeviationM > 44 && !this.isBusAtActiveStop() && Math.abs(s.speedKmh) > 5;
    if (nowOffRoute && !this.gpsRecalculating && this.offRouteRecalcCooldown <= 0) {
      this.offRouteRecalcCooldown = 9;
      if (this.voiceNavEnabled) {
        busAudio.speakNavInstruction('Missed turn detected. Recalculating Tamil Nadu GPS route.', true);
      }
      this.triggerRuleAlert('OFF ROUTE — RECALCULATING GPS CORRIDOR', 0, false);
    }
    this.gpsRecalculating = nowOffRoute;

    const pts = this.cachedAdvice.waypoints;
    const posAttr = this.gpsGuideGeom.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const maxPts = 72;

    // Build a local sliding window (<= 1,100m ahead of bus) subdivided every ~18m so the 3D hologram stays terrain-aligned across 60km corridors
    let count = 0;
    let accumDist = 0;
    const maxLocalSpan = 1100;
    const localXs: number[] = [];
    const localZs: number[] = [];

    if (pts.length > 0) {
      localXs.push(pts[0].x);
      localZs.push(pts[0].z);
      for (let i = 0; i < pts.length - 1 && localXs.length < maxPts && accumDist < maxLocalSpan; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
        if (segLen < 0.5) continue;
        const remaining = maxLocalSpan - accumDist;
        const usableLen = Math.min(segLen, remaining);
        const subSteps = Math.max(1, Math.ceil(usableLen / 18));
        for (let st = 1; st <= subSteps && localXs.length < maxPts; st++) {
          const distAlong = (usableLen * st) / subSteps;
          const t = distAlong / segLen;
          localXs.push(p0.x + (p1.x - p0.x) * t);
          localZs.push(p0.z + (p1.z - p0.z) * t);
        }
        accumDist += usableLen;
      }
      count = localXs.length;
      for (let i = 0; i < count; i++) {
        const px = localXs[i];
        const pz = localZs[i];
        arr[i * 3 + 0] = px - this.renderOriginX;
        arr[i * 3 + 1] = getTerrainHeight(px, pz) + 0.08;
        arr[i * 3 + 2] = pz - this.renderOriginZ;
      }
    }

    this.gpsGuideGeom.setDrawRange(0, count);
    posAttr.needsUpdate = true;

    let chevIdx = 0;
    let distSinceChev = 12;
    for (let i = 0; i < count - 1 && chevIdx < this.gpsChevrons.length; i++) {
      const x0 = localXs[i];
      const z0 = localZs[i];
      const x1 = localXs[i + 1];
      const z1 = localZs[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 2) continue;
      distSinceChev += segLen;
      if (distSinceChev >= 22) {
        distSinceChev = 0;
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;
        const m = this.gpsChevrons[chevIdx++];
        m.visible = true;
        m.position.set(cx - this.renderOriginX, getTerrainHeight(cx, cz) + 0.14, cz - this.renderOriginZ);
        m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      }
    }
    for (let k = chevIdx; k < this.gpsChevrons.length; k++) {
      this.gpsChevrons[k].visible = false;
    }
  }

  private distributeBoardingManifest(addedCount: number) {
    if (addedCount <= 0) return;
    const downstreamIds = this.activeRoute.stops.slice(this.currentStopIndex + 1);
    const downstreamNames = downstreamIds
      .map((sid) => BUS_STOPS.find((st) => st.id === sid)?.nameEn)
      .filter((name): name is string => Boolean(name));
    if (downstreamNames.length === 0) {
      const currentStop = this.getActiveStop();
      const fallbackName = currentStop ? currentStop.nameEn : 'Terminus';
      this.passengerManifest.set(
        fallbackName,
        (this.passengerManifest.get(fallbackName) ?? 0) + addedCount
      );
      return;
    }
    for (let i = 0; i < addedCount; i++) {
      const idx = Math.min(
        downstreamNames.length - 1,
        Math.floor(((i * 7 + this.ticketsIssued + 3) % (downstreamNames.length * 3)) / 3)
      );
      const destName = downstreamNames[idx];
      this.passengerManifest.set(destName, (this.passengerManifest.get(destName) ?? 0) + 1);
    }
  }

  private syncManifestTotal(targetTotal: number) {
    let total = 0;
    this.passengerManifest.forEach((v) => {
      total += v;
    });
    if (targetTotal <= 0) {
      this.passengerManifest.clear();
      return;
    }
    while (total > targetTotal && this.passengerManifest.size > 0) {
      const firstKey = this.passengerManifest.keys().next().value as string | undefined;
      if (!firstKey) break;
      const cur = this.passengerManifest.get(firstKey) ?? 0;
      if (cur <= 1) this.passengerManifest.delete(firstKey);
      else this.passengerManifest.set(firstKey, cur - 1);
      total -= 1;
    }
    if (total < targetTotal) {
      this.distributeBoardingManifest(targetTotal - total);
    }
  }

  private startBoardingSequence() {
    const stop = this.getActiveStop();
    const stopId = stop ? stop.id : 'stop';
    // Realistic destination-based alighting at intermediate & terminus stops
    if (this.boardingStopId !== stopId) {
      const currentOnboard = this.physics.state.passengersOnboard;
      const isFinalStop = this.currentStopIndex === this.activeRoute.stops.length - 1;
      if (isFinalStop && currentOnboard > 0) {
        this.physics.setPassengersCount(0);
        this.busModel.setSeatedPassengerCount?.(0);
        this.passengerManifest.clear();
        this.triggerRuleAlert(`TERMINUS REACHED · ${currentOnboard} PASSENGERS ALIGHTED`, 0, false);
      } else if (currentOnboard > 0 && this.currentStopIndex > 0) {
        const stopName = stop?.nameEn ?? '';
        const destCount = stopName ? (this.passengerManifest.get(stopName) ?? 0) : 0;
        if (stopName && destCount > 0) {
          this.passengerManifest.delete(stopName);
        }
        const alighting =
          destCount > 0
            ? destCount
            : currentOnboard > 2
              ? Math.max(1, Math.round(currentOnboard * 0.35))
              : 0;
        const afterAlight = Math.max(0, currentOnboard - alighting);
        this.physics.setPassengersCount(afterAlight);
        this.busModel.setSeatedPassengerCount?.(afterAlight);
        this.syncManifestTotal(afterAlight);
        if (alighting > 0) {
          this.triggerRuleAlert(`${alighting} PASSENGERS ALIGHTED AT ${stop?.nameEn.toUpperCase() || 'STOP'}`, 0, false);
        }
      }
      this.boardingStopId = stopId;
    const demandMult =
      (this.lastTerminalOps?.demandMultiplier ?? 1.0) *
      FESTIVAL_PROFILES[this.festival].passengerSurgeMult;
    this.boardingTargetCount = Math.max(
      2,
      Math.round((stop ? stop.passengersWaiting : 4) * demandMult)
    );
    this.boardingDoneCount = 0;
    this.boardingFareAccum = 0;
  }
  this.isBoardingActive = true;
  this.boardingTimer = 0.28;
  this.forceTelemetryFlush = true;
}

  private getBusCapacityStats(): {
    seatCap: number;
    allowsStanding: boolean;
    maxPassengers: number;
  } {
    const cat = this.currentLivery.busCategory;
    const seatCap = this.busModel?.getSeatCapacity?.() ?? 36;
    const allowsStanding =
      this.busModel?.allowsStanding !== undefined
        ? this.busModel.allowsStanding()
        : !this.currentLivery.isSleeper &&
          (cat === 'mini_bus' ||
            cat === 'city_town' ||
            cat === 'low_floor_city' ||
            cat === 'gov_ordinary' ||
            cat === 'gov_express' ||
            cat === 'hill_bus');
    const standingCap = cat === 'low_floor_city' ? 24 : cat === 'mini_bus' ? 8 : 16;
    return {
      seatCap,
      allowsStanding,
      maxPassengers: seatCap + (allowsStanding ? standingCap : 0),
    };
  }

  private stepStopBoarding() {
    const stop = this.getActiveStop();
    const rate = stop ? stop.ticketRate : 25;
    const { maxPassengers } = this.getBusCapacityStats();
    const prevOnboard = this.physics.state.passengersOnboard;
    const roomLeft = Math.max(0, maxPassengers - prevOnboard);
    if (roomLeft <= 0) {
      this.boardingDoneCount = this.boardingTargetCount;
      this.triggerRuleAlert(
        `COACH AT FULL CAPACITY (${maxPassengers}/${maxPassengers}) — READY TO DEPART`,
        0,
        false
      );
      this.completeStopBoarding(false);
      return;
    }
    const stepPax = this.boardingTargetCount > 10 ? 2 : 1;
    const actualAdd = Math.min(
      stepPax,
      roomLeft,
      Math.max(0, this.boardingTargetCount - this.boardingDoneCount)
    );
    if (actualAdd > 0) {
      this.boardingDoneCount += actualAdd;
      this.boardingWalkProgress = 0;
      this.passengersBoardedTotal += actualAdd;
      const nextOnboard = Math.min(maxPassengers, prevOnboard + actualAdd);
      this.physics.setPassengersCount(nextOnboard);
      this.busModel.setSeatedPassengerCount?.(nextOnboard);
      this.distributeBoardingManifest(Math.max(0, nextOnboard - prevOnboard));
      this.ticketsIssued += actualAdd;
      const fare = Math.round(actualAdd * rate * this.fareBonusMult);
      this.boardingFareAccum += fare;
      this.totalEarnings += fare;
      busAudio.playTicketPunch();
      this.forceTelemetryFlush = true;
    }
    if (this.boardingDoneCount >= this.boardingTargetCount || this.physics.state.passengersOnboard >= maxPassengers) {
      this.completeStopBoarding(false);
    } else {
      this.boardingTimer = 0.3;
    }
  }

  private handlePrematureDoorClose() {
    if (!this.isBoardingActive) return;
    if (this.boardingDoneCount === 0) {
      this.isBoardingActive = false;
      this.triggerRuleAlert('DOORS CLOSED BEFORE PASSENGERS BOARDED', 0, false);
      return;
    }
    this.satisfaction = Math.max(0, this.satisfaction - 3);
    this.triggerRuleAlert(
      `DEPARTED EARLY (${this.boardingDoneCount}/${this.boardingTargetCount} BOARDED)`,
      0,
      false
    );
    this.completeStopBoarding(true);
  }

  private completeStopBoarding(earlyDeparture: boolean = false) {
    this.isBoardingActive = false;
    const stop = this.getActiveStop();
    const { maxPassengers } = this.getBusCapacityStats();
    let count = this.boardingDoneCount > 0 ? this.boardingDoneCount : (stop ? stop.passengersWaiting : 4);
    if (this.boardingDoneCount === 0) {
      const rate = stop ? stop.ticketRate : 25;
      const prevOnboard = this.physics.state.passengersOnboard;
      const finalOnboard = Math.min(maxPassengers, prevOnboard + count);
      const boardedNow = Math.max(0, finalOnboard - prevOnboard);
      count = boardedNow;
      if (boardedNow > 0) {
        this.passengersBoardedTotal += boardedNow;
        this.physics.setPassengersCount(finalOnboard);
        this.busModel.setSeatedPassengerCount?.(finalOnboard);
        this.distributeBoardingManifest(boardedNow);
        this.ticketsIssued += boardedNow;
        this.totalEarnings += Math.round(boardedNow * rate * this.fareBonusMult);
        busAudio.playTicketPunch();
      }
    }
    this.scheduleTimeout(() => busAudio.playFareChime(), 160);

    if (!earlyDeparture && stop) {
      const s = this.physics.state;
      const fx = Math.sin(s.heading);
      const fz = Math.cos(s.heading);
      const idealMatch = fx * Math.sin(stop.idealHeading) + fz * Math.cos(stop.idealHeading);
      if (idealMatch > 0.72) {
        this.triggerRuleAlert(`SAFE KERB STOP + ${count} TICKETS ISSUED`, TRAFFIC_RULES.safeStopBonus, false);
      }
    }

    // Update dynamic baggage/luggage manifest per boarded stop
    const maxCap = getLuggageCapacityByCategory(this.currentLivery.busCategory);
    const festBagBonus = this.festival !== 'none' ? 2 : 0;
    const nextSmall = Math.min(28, this.luggageManifest.smallCount + Math.max(1, Math.round(count * 0.45)));
    const nextMed = Math.min(18, this.luggageManifest.mediumCount + Math.max(0, Math.round(count * 0.25)) + festBagBonus);
    const nextHeavy = Math.min(12, this.luggageManifest.heavyCount + (count >= 6 ? 1 : 0));
    const estWeight = Math.min(maxCap, nextSmall * 9 + nextMed * 20 + nextHeavy * 36);
    this.luggageManifest = {
      smallCount: nextSmall,
      mediumCount: nextMed,
      heavyCount: nextHeavy,
      totalWeightKg: estWeight,
      maxCapacityKg: maxCap,
      balance: this.luggageManifest.balance,
    };
    this.physics.setLuggageLoad(estWeight, this.luggageManifest.balance);

    if (this.breakRequest && !this.breakRequest.fulfilled) {
      this.breakRequest = { ...this.breakRequest, fulfilled: true };
      this.reputationDelta += 0.1;
      this.triggerRuleAlert('PASSENGER BREAK FULFILLED AT STOP (+0.1★ REP)', 0, false);
    }

    if (this.currentStopIndex < this.activeRoute.stops.length - 1) {
      this.currentStopIndex++;
      const nextStop = this.getActiveStop();
      if (nextStop) {
        this.announcementText = `Departing for ${nextStop.nameEn} (${nextStop.nameTa})`;
        this.announcementTimer = 4.5;
        busAudio.announceBusStop(nextStop.nameEn, true, nextStop.nameTa);
      }
      this.syncBusLedBoard();
      this.refreshNavigation(this.clock.getElapsedTime());
    } else if (this.gameMode === 'career') {
      this.routeCompleted = true;
      this.totalEarnings += Math.round(this.activeRoute.baseReward * this.fareBonusMult);
      if (this.onRouteFinishCallback) {
        this.onRouteFinishCallback(true, this.totalEarnings, this.satisfaction, {
          fuelSpent: this.fuelSpentTrip,
          tollsPaid: this.tollsPaidTrip,
          healthPct: this.physics.state.healthPct,
          dirtinessPct: this.physics.state.dirtinessPct,
          collisionsCount: this.collisionCountTrip,
        });
      }
    } else {
      this.freeRoamFinalStopCompleted = true;
      this.triggerRuleAlert('FREE ROAM DESTINATION REACHED!', 50, false);
    }
  }

  private updateBoardingPassengerQueue(
    dt: number,
    elapsedTime: number,
    activeStop: BusStop,
    isAtStop: boolean
  ) {
    if (!this.boardingPaxPool || this.boardingPaxPool.length === 0) return;

    if (this.boardingVisualStopId !== activeStop.id) {
      this.boardingVisualStopId = activeStop.id;
      this.boardingWalkProgress = 0;
    }

    const s = this.physics.state;
    const dxS = s.x - activeStop.x;
    const dzS = s.z - activeStop.z;
    if (this.routeCompleted || dxS * dxS + dzS * dzS > 45 * 45) {
      for (let i = 0; i < this.boardingPaxPool.length; i++) {
        this.boardingPaxPool[i].group.visible = false;
      }
      return;
    }

    const sH = Math.sin(activeStop.idealHeading);
    const cH = Math.cos(activeStop.idealHeading);
    const stopRx = activeStop.x - this.renderOriginX;
    const stopRz = activeStop.z - this.renderOriginZ;

    const busCos = Math.cos(s.heading);
    const busSin = Math.sin(s.heading);
    const doorRx = s.x - this.renderOriginX + 1.38 * busCos + 3.35 * busSin;
    const doorRz = s.z - this.renderOriginZ - 1.38 * busSin + 3.35 * busCos;
    const doorGy = s.y;

    const boardedSlots =
      this.boardingTargetCount > 0 && this.boardingStopId === activeStop.id
        ? Math.min(
            this.boardingPaxPool.length,
            Math.floor((this.boardingDoneCount / Math.max(1, this.boardingTargetCount)) * this.boardingPaxPool.length)
          )
        : 0;

    if (this.isBoardingActive && s.doorOpen) {
      this.boardingWalkProgress = Math.min(1, this.boardingWalkProgress + dt * 3.1);
    } else {
      this.boardingWalkProgress = 0;
    }

    for (let i = 0; i < this.boardingPaxPool.length; i++) {
      const entry = this.boardingPaxPool[i];
      if (i < boardedSlots) {
        entry.group.visible = false;
        continue;
      }
      const queueSlot = i - boardedSlots;
      const qLocalX = 3.25;
      const qLocalZ = 3.1 - queueSlot * 0.95;
      const waitX = stopRx + qLocalX * cH + qLocalZ * sH;
      const waitZ = stopRz - qLocalX * sH + qLocalZ * cH;
      const waitY = getTerrainHeight(waitX + this.renderOriginX, waitZ + this.renderOriginZ);

      entry.group.visible = true;
      const limbs = entry.group.userData.limbs as
        | {
            leftArm: THREE.Object3D;
            rightArm: THREE.Object3D;
            leftLeg: THREE.Object3D;
            rightLeg: THREE.Object3D;
          }
        | undefined;

      if (this.isBoardingActive && s.doorOpen && queueSlot === 0) {
        const t = this.boardingWalkProgress;
        const px = THREE.MathUtils.lerp(waitX, doorRx, t);
        const pz = THREE.MathUtils.lerp(waitZ, doorRz, t);
        const py = THREE.MathUtils.lerp(waitY, doorGy + (t > 0.72 ? (t - 0.72) * 1.15 : 0), t);
        entry.group.position.set(px, py, pz);
        entry.group.rotation.y = Math.atan2(doorRx - waitX, doorRz - waitZ);
        if (limbs) {
          const swing = Math.sin(elapsedTime * 11 + entry.walkPhase) * 0.55;
          limbs.leftLeg.rotation.x = swing;
          limbs.rightLeg.rotation.x = -swing;
          limbs.leftArm.rotation.x = -swing * 0.65;
          limbs.rightArm.rotation.x = swing * 0.65;
        }
      } else {
        entry.group.position.set(waitX, waitY, waitZ);
        entry.group.rotation.y = activeStop.idealHeading - Math.PI * 0.5;
        if (limbs) {
          limbs.leftLeg.rotation.x = 0;
          limbs.rightLeg.rotation.x = 0;
          limbs.leftArm.rotation.x = isAtStop ? Math.sin(elapsedTime * 4 + entry.walkPhase) * 0.14 : 0;
          limbs.rightArm.rotation.x = isAtStop ? -Math.sin(elapsedTime * 4 + entry.walkPhase) * 0.14 : 0;
        }
      }
    }
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = (nowMs: number = performance.now()) => {
      if (this.isDisposed || this.isDocumentHidden) {
        this.frameId = 0;
        return;
      }
      if (!this.isSoftwareGl && this.targetFps > 0) {
        const minDeltaMs = 1000 / this.targetFps - 1.5;
        if (nowMs - this.lastRenderMs < minDeltaMs) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
        this.lastRenderMs = nowMs;
      }

      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      if (rawDt > 0.0005 && rawDt < 0.5) {
        const instFps = 1 / rawDt;
        const instMs = rawDt * 1000;
        this.emaFps = this.emaFps * 0.9 + instFps * 0.1;
        this.emaFrameMs = this.emaFrameMs * 0.9 + instMs * 0.1;
      }

      // Adaptive DPR + View Radius scaler: if real GPU FPS drops below 24fps sustained, step down pixelRatio & radius smoothly
      if (!this.isSoftwareGl && !this.isPaused && this.adaptiveQualityEnabled && rawDt > 0) {
        this.frameCountAccum += 1;
        this.fpsMonitorElapsed += rawDt;
        if (this.fpsMonitorElapsed >= 2.5) {
          const avgFps = this.frameCountAccum / this.fpsMonitorElapsed;
          if (avgFps < 23 && this.currentPixelRatio > 0.85) {
            this.lowFpsAccum += 1;
            if (this.lowFpsAccum >= 2) {
              this.currentPixelRatio = Math.max(0.85, Number((this.currentPixelRatio - 0.25).toFixed(2)));
              this.renderer.setPixelRatio(this.currentPixelRatio);
              this.handleResize(true);
              this.viewRadius = Math.max(240, this.viewRadius - 60);
              this.lowFpsAccum = 0;
            }
          } else {
            this.lowFpsAccum = 0;
          }
          this.frameCountAccum = 0;
          this.fpsMonitorElapsed = 0;
        }
      }

      this.updateSimulation(dt);
      this.updateLiveMirrors();
      this.renderer.render(this.scene, this.camera);

      if (this.isDisposed || this.isDocumentHidden) {
        this.frameId = 0;
        return;
      }
      if (this.isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.scheduleNextFrameFn = () => {
      if (this.isDisposed || this.isDocumentHidden) return;
      if (this.isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.scheduleNextFrameFn();
  }

  private updateLiveMirrors() {
    if (
      !this.mirrorsEnabled ||
      this.isSoftwareGl ||
      this.isPaused ||
      (this.cameraMode !== 0 && this.cameraMode !== 1) ||
      !this.busLeftMirrorRT ||
      !this.busRightMirrorRT ||
      !this.interiorMirrorRT
    ) {
      if (this.mirrorLiveAttached) {
        this.busModel?.mirrors?.setLiveMirrorTextures(false);
        this.mirrorLiveAttached = false;
      }
      return;
    }

    if (!this.mirrorLiveAttached) {
      this.busModel.mirrors.setLiveMirrorTextures(
        true,
        this.busLeftMirrorRT.texture,
        this.busRightMirrorRT.texture,
        this.interiorMirrorRT.texture
      );
      this.mirrorLiveAttached = true;
    }

    const s = this.physics.state;
    const rx = s.x - this.renderOriginX;
    const rz = s.z - this.renderOriginZ;
    const cosH = Math.cos(s.heading);
    const sinH = Math.sin(s.heading);
    const wideSpread = this.mirrorWide ? 1.6 : 0;
    const cycleMod = this.currentQuality === 'low' ? 6 : 3;
    const slot = this.mirrorFrameIndex;
    this.mirrorFrameIndex = (this.mirrorFrameIndex + 1) % cycleMod;
    if (slot > 2) return;

    const prevTarget = this.renderer.getRenderTarget();
    try {
      if (slot === 0) {
        const cx = rx + 1.68 * cosH + 4.32 * sinH;
        const cz = rz - 1.68 * sinH + 4.32 * cosH;
        const lx = 0.85 + wideSpread + this.mirrorYawOffset * 8;
        const lz = -18;
        const tx = rx + lx * cosH + lz * sinH;
        const tz = rz - lx * sinH + lz * cosH;
        this.busLeftMirrorCam.position.set(cx, s.y + 2.46, cz);
        this.busLeftMirrorCam.lookAt(tx, s.y + 1.38 + this.mirrorPitchOffset * 8, tz);
        this.renderer.setRenderTarget(this.busLeftMirrorRT);
        this.renderer.render(this.scene, this.busLeftMirrorCam);
      } else if (slot === 1) {
        const cx = rx - 1.68 * cosH + 4.32 * sinH;
        const cz = rz + 1.68 * sinH + 4.32 * cosH;
        const lx = -0.85 - wideSpread + this.mirrorYawOffset * 8;
        const lz = -18;
        const tx = rx + lx * cosH + lz * sinH;
        const tz = rz - lx * sinH + lz * cosH;
        this.busRightMirrorCam.position.set(cx, s.y + 2.46, cz);
        this.busRightMirrorCam.lookAt(tx, s.y + 1.38 + this.mirrorPitchOffset * 8, tz);
        this.renderer.setRenderTarget(this.busRightMirrorRT);
        this.renderer.render(this.scene, this.busRightMirrorCam);
      } else {
        // Interior rearview mirror cam sits at upper front cab looking down passenger aisle & out rear windshield
        const localCamX = -0.04;
        const localCamZ = 4.18;
        const cx = rx + localCamX * cosH + localCamZ * sinH;
        const cz = rz - localCamX * sinH + localCamZ * cosH;
        const lx = localCamX - this.mirrorYawOffset * 8;
        const lz = -24;
        const tx = rx + lx * cosH + lz * sinH;
        const tz = rz - lx * sinH + lz * cosH;
        this.interiorMirrorCam.position.set(cx, s.y + 2.48, cz);
        this.interiorMirrorCam.lookAt(tx, s.y + 1.92 + this.mirrorPitchOffset * 5, tz);
        this.renderer.setRenderTarget(this.interiorMirrorRT);
        this.renderer.render(this.scene, this.interiorMirrorCam);
      }
    } finally {
      this.renderer.setRenderTarget(prevTarget);
    }
  }

  private updateSimulation(dt: number) {
    const elapsedTime = this.clock.getElapsedTime();

    // Replay Playback Mode
    if (this.isReplaying && this.replayFrames.length > 1) {
      if (!this.replayPaused) {
        this.replayElapsed += dt * this.replaySpeedMult;
        const maxT = this.replayFrames[this.replayFrames.length - 1].t;
        if (this.replayElapsed >= maxT) {
          this.replayElapsed = 0;
          this.replayCursor = 0;
        }
        while (
          this.replayCursor < this.replayFrames.length - 1 &&
          this.replayFrames[this.replayCursor + 1].t <= this.replayElapsed
        ) {
          this.replayCursor++;
        }
      }
      const f = this.replayFrames[this.replayCursor];
      this.physics.state.x = f.x;
      this.physics.state.y = f.y;
      this.physics.state.z = f.z;
      this.physics.state.heading = f.heading;
      this.physics.state.speedKmh = f.speedKmh;
      this.ensureRenderOrigin(false);
      this.busModel.busGroup.position.set(f.x - this.renderOriginX, f.y, f.z - this.renderOriginZ);
      this.busModel.busGroup.rotation.y = f.heading;
      this.busModel.busGroup.rotation.x = 0;
      this.busModel.busGroup.rotation.z = 0;
      this.updateCamera(dt);
      this.emitTelemetrySnapshot(f.gear, false, false, 80, elapsedTime);
      return;
    }

    if (this.isPaused || this.damageInspectionActive) {
      const s = this.physics.state;
      this.ensureRenderOrigin(false);
      const rx = s.x - this.renderOriginX;
      const rz = s.z - this.renderOriginZ;
      this.busModel.busGroup.position.set(rx, s.y, rz);
      this.busModel.busGroup.rotation.y = s.heading;
      this.busModel.busGroup.rotation.x = s.pitchTilt - s.terrainPitch;
      this.busModel.busGroup.rotation.z = s.rollTilt;

      if (this.damageInspectionActive) {
        this.busModel.applyDamageVisuals?.(this.physics.condition);
        this.updateCamera(dt);
        this.telemetryEmitAccum += dt;
        if (this.forceTelemetryFlush || this.telemetryEmitAccum >= 0.1) {
          this.telemetryEmitAccum = 0;
          this.forceTelemetryFlush = false;
          this.emitTelemetrySnapshot(s.gear, false, false, 60, elapsedTime);
        }
        return;
      }

      if (this.isShowcaseOrbit) {
        const todPreset = TIME_OF_DAY_PRESETS.find((t) => t.id === this.timeOfDay);
        const showroomNight = Boolean(todPreset?.isNight);
        const showroomTwilight = this.timeOfDay === 'sunset' || this.timeOfDay === 'sunrise';
        const showroomRain = this.rainIntensity > 0.25;
        const showroomBeamsOn = showroomNight || showroomTwilight || showroomRain || this.mistIntensity > 0.25;
        this.busModel.setSignalStates?.({
          headlights: true,
          parkingLights: true,
          highBeam: showroomNight || showroomTwilight,
          braking: false,
          reverse: false,
          leftSignal: false,
          rightSignal: false,
          cabinLightOn: showroomNight || showroomTwilight,
          engineRunning: true,
          gear: 'N',
          dashBrightness: 1.0,
          time: elapsedTime,
        });
        this.busModel.updateWipers(showroomRain, elapsedTime, this.rainIntensity);
        this.busModel.updateWetLook(this.roadWetness);
        const idleRpm = 680 + Math.sin(elapsedTime * 2.4) * 35;
        this.busModel.updateDashNeedles?.(dt, {
          speedKmh: 0,
          rpm: idleRpm,
          engineRunning: true,
          airPressurePrimaryPsi: 112,
          airPressureSecondaryPsi: 110,
          fuelPct: 86,
          engineTempC: 84,
          batteryVolts: 27.6,
          dashBrightness: 1.0,
        });
        this.dashRefreshTimer -= dt;
        if (this.dashRefreshTimer <= 0) {
          this.dashRefreshTimer = 0.12;
          this.busModel.updateDashboard?.({
            speedKmh: 0,
            rpm: Math.round(idleRpm),
            fuelPct: 86,
            engineTempC: 84,
            airPressurePsi: 111,
            airPressurePrimaryPsi: 112,
            airPressureSecondaryPsi: 110,
            oilPressureBar: 4.1,
            batteryVolts: 27.6,
            odometerKm: Math.round(s.odometerKm),
            tripKm: 0,
            gear: 'N',
            leftInd: false,
            rightInd: false,
            hazardLights: false,
            parkingLightsOn: true,
            highBeam: showroomNight || showroomTwilight,
            headlightsOn: true,
            parkingBrake: true,
            wipersOn: showroomRain,
            wiperSpeed: showroomRain ? 2 : 0,
            lowAir: false,
            brakeOverheat: false,
            isStalled: false,
            checkEngine: false,
            absActive: false,
            doorsOpen: s.doorOpen,
            seatbeltOn: true,
            engineRunning: true,
            dashBrightness: 1.0,
            blinkOn: Math.sin(elapsedTime * 8.5) > 0,
          });
        }
        if (this.forceTelemetryFlush) {
          this.forceTelemetryFlush = false;
          this.emitTelemetrySnapshot(s.gear, false, false, 60, elapsedTime);
        }

        // Update showroom spotlight, automotive rim light & volumetric headlight cones
        const sinH = Math.sin(s.heading);
        const cosH = Math.cos(s.heading);
        if (this.showcaseSpotLight) {
          this.showcaseSpotLight.position.set(rx + sinH * 8 + 6.5, s.y + 8.8, rz + cosH * 8 + 6.5);
          this.showcaseSpotLight.target.position.set(rx, s.y + 1.35, rz);
          this.showcaseSpotLight.target.updateMatrixWorld();
          this.showcaseSpotLight.intensity =
            this.currentQuality === 'low'
              ? 0
              : showroomNight
                ? 2.25
                : showroomTwilight
                  ? 1.75
                  : showroomRain
                    ? 1.55
                    : 0.72;
        }
        if (this.showcaseRimLight) {
          this.showcaseRimLight.position.set(rx - sinH * 14 - 8, s.y + 7.5, rz - cosH * 14 - 8);
          this.showcaseRimLight.target.position.set(rx, s.y + 1.4, rz);
          this.showcaseRimLight.target.updateMatrixWorld();
          this.showcaseRimLight.color.setHex(showroomTwilight ? 0xfb923c : showroomNight ? 0x38bdf8 : 0xfef3c7);
          this.showcaseRimLight.intensity =
            this.currentQuality === 'low' ? 0 : showroomNight ? 0.92 : showroomTwilight ? 0.85 : 0.42;
        }
        if (this.showcaseHeadlightConeGroup) {
          this.showcaseHeadlightConeGroup.visible =
            showroomBeamsOn && this.showcaseViewMode === 'exterior' && this.currentQuality !== 'low';
          if (this.showcaseHeadlightConeGroup.visible) {
            this.showcaseHeadlightConeGroup.position.copy(this.busModel.busGroup.position);
            this.showcaseHeadlightConeGroup.rotation.copy(this.busModel.busGroup.rotation);
          }
        }

        this.cityEnvironment.updateEnvironment(elapsedTime, s.x, s.z, this.viewRadius, s.y);
        this.cityEnvironment.updatePassengers(this.showcaseStopId || BUS_STOPS[0].id, false);
        this.trafficSystem.updateTraffic(dt, s.x, s.z, s.heading, elapsedTime, this.viewRadius);
        if (this.weatherEffectsEnabled && this.rainIntensity > 0.14 && this.rainLines) {
          this.rainLines.visible = true;
          const isStormShowroom = this.weather === 'thunderstorm';
          const fallSpeed = 34 + this.rainIntensity * (isStormShowroom ? 22 : 14);
          const rainSlantX = isStormShowroom ? 0.65 : 0.22;
          const posAttr = this.rainGeom.attributes.position as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const activeRainCount = Math.max(120, Math.floor(this.rainCount * this.rainIntensity));
          this.rainGeom.setDrawRange(0, activeRainCount * 2);
          for (let i = 0; i < activeRainCount; i++) {
            arr[i * 6 + 1] -= fallSpeed * dt;
            arr[i * 6 + 4] -= fallSpeed * dt;
            arr[i * 6 + 0] -= (isStormShowroom ? 6.5 : 1.5) * dt;
            arr[i * 6 + 3] -= (isStormShowroom ? 6.5 : 1.5) * dt;
            if (arr[i * 6 + 4] < s.y) {
              const newX = rx + (Math.random() - 0.5) * 85;
              const newZ = rz + (Math.random() - 0.5) * 85;
              const newY = s.y + 24 + Math.random() * 4;
              arr[i * 6 + 0] = newX;
              arr[i * 6 + 1] = newY;
              arr[i * 6 + 2] = newZ;
              arr[i * 6 + 3] = newX + rainSlantX;
              arr[i * 6 + 4] = newY - 1.05;
              arr[i * 6 + 5] = newZ;
            }
          }
          posAttr.needsUpdate = true;
          this.rainMat.opacity = Math.min(isStormShowroom ? 0.88 : 0.75, this.rainIntensity * (isStormShowroom ? 0.85 : 0.72));
        } else if (this.rainLines) {
          this.rainLines.visible = false;
        }

        const safeDt = Math.min(0.05, dt);
        if (this.showcaseViewMode === 'interior') {
          const cosH2 = Math.cos(s.heading);
          const sinH2 = Math.sin(s.heading);
          const localX = this.showcaseCockpitCloseup ? -0.60 : -0.04;
          const localZ = this.showcaseCockpitCloseup ? 3.24 : -2.55;
          const camX = rx + localX * cosH2 + localZ * sinH2;
          const camZ = rz - localX * sinH2 + localZ * cosH2;
          const camY = s.y + (this.showcaseCockpitCloseup ? 1.98 : 1.98);
          const lookHeading = s.heading + this.orbitAngle;
          this._showcaseTargetPos.set(camX, camY, camZ);
          this._showcaseTargetLook.set(
            camX + Math.sin(lookHeading) * 8.5,
            camY + (this.showcaseCockpitCloseup ? -1.05 : -0.36) + this.showcaseOrbitPitch * 4.5,
            camZ + Math.cos(lookHeading) * 8.5
          );
        } else {
          if (this.showcaseAutoRotate) {
            const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (nowMs - this.showcaseLastDragMs > 900) {
              this.orbitAngle += dt * 0.42;
            }
          } else if (this.showcaseHeroMode) {
            this.orbitAngle = 0.56 + Math.sin(elapsedTime * 0.21) * 0.22;
            this.showcaseOrbitPitch = 0.17 + Math.sin(elapsedTime * 0.15) * 0.025;
            this.showcaseOrbitZoom = 11.7 + Math.cos(elapsedTime * 0.17) * 0.42;
          }
          const radius = this.showcaseOrbitZoom;
          const horiz = Math.cos(this.showcaseOrbitPitch) * radius;
          const elev = Math.max(1.4, Math.sin(this.showcaseOrbitPitch) * radius + 1.3);
          this._showcaseTargetPos.set(
            rx + Math.sin(this.orbitAngle) * horiz,
            s.y + elev,
            rz + Math.cos(this.orbitAngle) * horiz
          );
          this._showcaseTargetLook.set(
            rx + (this.showcaseHeroMode ? 0.55 : 0),
            s.y + 1.48,
            rz + (this.showcaseHeroMode ? 0.25 : 0)
          );
        }

        if (this.camera.position.distanceToSquared(this._showcaseTargetPos) > 900) {
          this.camera.position.copy(this._showcaseTargetPos);
          this._showcaseCamLook.copy(this._showcaseTargetLook);
        } else {
          const dampLambda = this.showcaseViewMode === 'interior' ? 9 : 7.5;
          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._showcaseTargetPos.x, dampLambda, safeDt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._showcaseTargetPos.y, dampLambda, safeDt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this._showcaseTargetPos.z, dampLambda, safeDt);
          this._showcaseCamLook.x = THREE.MathUtils.damp(this._showcaseCamLook.x, this._showcaseTargetLook.x, dampLambda, safeDt);
          this._showcaseCamLook.y = THREE.MathUtils.damp(this._showcaseCamLook.y, this._showcaseTargetLook.y, dampLambda, safeDt);
          this._showcaseCamLook.z = THREE.MathUtils.damp(this._showcaseCamLook.z, this._showcaseTargetLook.z, dampLambda, safeDt);
        }
        this.camera.lookAt(this._showcaseCamLook);
      } else {
        this.updateCamera(dt);
      }
      return;
    }

    // Apply brief slow-motion time dilation right after a severe/critical collision
    let simDt = dt;
    if (this.crashSlowMoTimer > 0) {
      this.crashSlowMoTimer = Math.max(0, this.crashSlowMoTimer - dt);
      const easeRatio = 1 - this.crashSlowMoTimer / this.crashSlowMoDuration;
      simDt = dt * (0.28 + 0.72 * easeRatio);
    }

    // 1. Process Keyboard Inputs + Clutch
    let throttle = 0;
    let steer = 0;
    let brake = false;
    const clutch = !!(this.keysHeld['ShiftLeft'] || this.keysHeld['ShiftRight']);

    const allowWasd = this.controlScheme === 'wasd' || this.controlScheme === 'both';
    const allowArrows = this.controlScheme === 'arrows' || this.controlScheme === 'both';

    if ((allowWasd && this.keysHeld['KeyW']) || (allowArrows && this.keysHeld['ArrowUp'])) throttle += 1;
    if ((allowWasd && this.keysHeld['KeyS']) || (allowArrows && this.keysHeld['ArrowDown'])) throttle -= 1;
    if ((allowWasd && this.keysHeld['KeyA']) || (allowArrows && this.keysHeld['ArrowLeft'])) steer += 1;
    if ((allowWasd && this.keysHeld['KeyD']) || (allowArrows && this.keysHeld['ArrowRight'])) steer -= 1;
    if (this.keysHeld['Space']) brake = true;

    const mobileBrakeNum =
      typeof this.mobileBrakeInput === 'number'
        ? this.mobileBrakeInput
        : this.mobileBrakeInput
          ? 1
          : 0;
    const effThrottle = Math.abs(this.mobileThrottleInput) > 0.01 ? this.mobileThrottleInput : throttle;
    const effSteer = Math.abs(this.mobileSteerInput) > 0.01 ? this.mobileSteerInput : steer;
    const effBrake: boolean | number = mobileBrakeNum > 0.02 ? mobileBrakeNum : brake;
    const effClutch = this.mobileClutchInput || clutch;
    const effectiveInputThrottle = effThrottle;

    if (this.ignitionReminderCooldown > 0) this.ignitionReminderCooldown -= dt;
    if (this.driveLockReminderCooldown > 0) this.driveLockReminderCooldown -= dt;
    if (effectiveInputThrottle > 0 && !this.physics.state.engineRunning && this.ignitionReminderCooldown <= 0) {
      this.ignitionReminderCooldown = 3.0;
      this.triggerRuleAlert('PRESS [I] TO TURN IGNITION KEY & START ENGINE!', 0, false);
    } else if (
      effectiveInputThrottle > 0.1 &&
      this.physics.state.engineRunning &&
      this.physics.state.doorOpen &&
      this.driveLockReminderCooldown <= 0
    ) {
      this.driveLockReminderCooldown = 3.0;
      busAudio.playWarningBeep();
      this.triggerRuleAlert('DOOR INTERLOCK ACTIVE — CLOSE DOORS [E] BEFORE DRIVING!', 0, false);
    } else if (
      effectiveInputThrottle > 0.1 &&
      this.physics.state.engineRunning &&
      this.physics.state.parkingBrake &&
      Math.abs(this.physics.state.speedKmh) < 2 &&
      this.driveLockReminderCooldown <= 0
    ) {
      this.driveLockReminderCooldown = 3.0;
      busAudio.playWarningBeep();
      this.triggerRuleAlert('PARKING BRAKE ENGAGED — RELEASE (P) TO MOVE!', 0, false);
    }

    this.physics.setInputs(
      effThrottle,
      effSteer,
      effBrake,
      this.physics.state.isReverse,
      effClutch,
      this.mobileHandbrakeInput
    );
    this.physics.setElectricalAccessories({
      parkingLightsOn: this.parkingLightsOn,
      headlightsOn: this.headlightsOn,
      highBeam: this.highBeam,
      cabinLightOn: this.cabinLightOn,
    });

    // 2. Step Bus Physics with O(1) 3x3 chunk spatial colliders
    const nearbyColliders = this.cityEnvironment.getNearbyColliders(
      this.physics.state.x,
      this.physics.state.z
    );
    const { hitObstacle, collisionApplied, obstacleOutcome } = this.physics.update(simDt, nearbyColliders);
    if (hitObstacle && collisionApplied && obstacleOutcome) {
      this.handleCrashOutcome(obstacleOutcome);
    }

    // 3. Step Traffic Subsystem (with distance culling & vertical flyover level)
    const trafficRes = this.trafficSystem.updateTraffic(
      simDt,
      this.physics.state.x,
      this.physics.state.z,
      this.physics.state.heading,
      elapsedTime,
      this.viewRadius,
      this.physics.state.y
    );
    if (trafficRes.collided && trafficRes.vehicle) {
      const vehType = trafficRes.vehicle.type;
      const vehLabel =
        vehType === 'school_bus'
          ? 'School Bus'
          : vehType === 'delivery_van'
            ? 'Delivery Van'
            : vehType === 'auto'
              ? 'Auto Rickshaw'
              : vehType.charAt(0).toUpperCase() + vehType.slice(1);
      const outcome = this.physics.handleLocalizedCollision({
        targetType: vehType,
        targetLabel: vehLabel,
        targetMassKg: trafficRes.targetMassKg ?? 1800,
        hitWorldX: trafficRes.hitWorldX,
        hitWorldZ: trafficRes.hitWorldZ,
        targetVelX: trafficRes.targetVelX,
        targetVelZ: trafficRes.targetVelZ,
        impulseFactor: 1.15,
      });
      if (outcome.applied) {
        this.handleCrashOutcome(outcome);
      }
    }

    if (this.pedNearMissCooldown > 0) this.pedNearMissCooldown = Math.max(0, this.pedNearMissCooldown - dt);
    const pedRes = this.cityEnvironment.checkPedestrianHazard(
      this.physics.state.x,
      this.physics.state.z,
      this.physics.state.heading,
      this.physics.state.speedKmh,
      dt
    );
    if (pedRes?.hit) {
      const pedOutcome = this.physics.handleLocalizedCollision({
        targetType: 'pedestrian',
        targetLabel: 'Pedestrian',
        targetMassKg: 75,
        hitWorldX: pedRes.x,
        hitWorldZ: pedRes.z,
        impulseFactor: 0.45,
      });
      if (pedOutcome.applied) {
        this.handleCrashOutcome(pedOutcome, true);
      }
    } else if (pedRes?.nearMiss && this.pedNearMissCooldown <= 0) {
      this.pedNearMissCooldown = 4.0;
      this.triggerRuleAlert('PEDESTRIAN NEAR MISS! KEEP SAFE CLEARANCE', 0, false);
    }

    // 4. Update Bus 3D Transform (YXZ slope-aware), Visual Damage & Sun Frustum
    const s = this.physics.state;
    this.busModel.applyDamageVisuals?.(this.physics.condition);
    if (s.isStalled && !this.wasStalled) {
      busAudio.playEngineStall();
      this.triggerRuleAlert('ENGINE STALLED! PRESS [I] OR CRANK TO RESTART', 0, false);
    }
    this.wasStalled = s.isStalled;

    if (this.brakeOverheatAlertCooldown > 0) this.brakeOverheatAlertCooldown -= dt;
    if (s.brakeTempC > 275 && this.brakeOverheatAlertCooldown <= 0) {
      this.brakeOverheatAlertCooldown = 12;
      this.triggerRuleAlert('BRAKES OVERHEATING! USE DOWNHILL ENGINE BRAKE', 0, false);
    }

    const isStorm = this.weather === 'thunderstorm' || this.targetWeather === 'thunderstorm';
    const windGustRoll = isStorm
      ? (Math.sin(elapsedTime * 2.9) * 0.008 + Math.cos(elapsedTime * 5.3) * 0.004) *
        Math.min(1, 0.35 + Math.abs(s.speedKmh) / 60)
      : 0;
    this.ensureRenderOrigin(false);
    const rx = s.x - this.renderOriginX;
    const rz = s.z - this.renderOriginZ;
    this.busModel.busGroup.position.set(rx, s.y, rz);
    this.busModel.busGroup.rotation.y = s.heading;
    this.busModel.busGroup.rotation.x = s.pitchTilt - s.terrainPitch;
    this.busModel.busGroup.rotation.z = s.rollTilt + windGustRoll;

    if (this.luggageOpen && Math.abs(s.speedKmh) > 5) {
      this.luggageOpen = false;
      this.busModel.setLuggageOpen?.(false);
      this.triggerRuleAlert('UNDERFLOOR LUGGAGE BOOT AUTO-CLOSED', 0, false);
    }

    const isPatchedStretch = this.patchedRoadZones.some(
      (p) => Math.hypot(s.x - p.x, s.z - p.z) < 28
    );
    // Dynamic road deterioration during monsoon / heavy rain & heavy axle load
    if (Math.abs(s.speedKmh) > 22 && !isPatchedStretch) {
      const wearRate = SEASON_PROFILES[this.season].roadWearRateMult * (1 + this.rainIntensity * 1.4);
      this.potholeWearAccum += simDt * wearRate;
      if (this.potholeWearAccum >= 38 && this.dynamicPotholes.length < 18) {
        this.potholeWearAccum = 0;
        const aheadX = s.x + Math.sin(s.heading) * 64;
        const aheadZ = s.z + Math.cos(s.heading) * 64;
        this.dynamicPotholes.push({
          x: aheadX,
          z: aheadZ,
          severity: this.season === 'monsoon' ? 1.0 : 0.7,
        });
      }
    }
    const onDynamicPothole =
      !isPatchedStretch &&
      this.dynamicPotholes.some((p) => Math.hypot(s.x - p.x, s.z - p.z) < 9.5);
    if (isPatchedStretch && s.surfaceType === 'pothole') {
      s.surfaceType = 'smooth_asphalt';
      s.surfaceLabel = 'Repaired Bitumen';
    } else if (onDynamicPothole && s.surfaceType !== 'pothole') {
      s.surfaceType = 'pothole';
      s.surfaceLabel = this.season === 'monsoon' ? 'Monsoon Pothole' : 'Worn Asphalt';
      s.roughnessVib = Math.max(s.roughnessVib, 0.72);
    }

    this.physics.setAmbientTempC(
      computeAmbientTempC(
        this.timeOfDay,
        this.weather,
        s.y,
        SEASON_PROFILES[this.season].tempOffsetC
      )
    );
    this.updateDayNightProgression(dt);
    const activeTimePreset =
      TIME_OF_DAY_PRESETS.find((p) => p.id === this.timeOfDay) || TIME_OF_DAY_PRESETS[0];
    const isNightNow = activeTimePreset.isNight;

    if (isNightNow) {
      this.dirLight.position.set(rx - 25, s.y + 65, rz - 35);
    } else if (this.timeOfDay === 'sunrise') {
      this.dirLight.position.set(rx + 170, s.y + 52, rz + 110);
    } else if (this.timeOfDay === 'sunset') {
      this.dirLight.position.set(rx - 165, s.y + 48, rz - 90);
    } else if (this.timeOfDay === 'afternoon') {
      this.dirLight.position.set(rx - 75, s.y + 150, rz + 65);
    } else {
      this.dirLight.position.set(rx + 120, s.y + 180, rz + 90);
    }
    this.dirLight.target.position.set(rx, s.y, rz);
    this.dirLight.target.updateMatrixWorld();

    const rollAngle = (s.speedKmh * 1000 * dt) / (3600 * 0.55);
    this.busModel.updateWheelTurn(s.steerAngle, rollAngle, s.roughnessVib, elapsedTime);

    // 5. Rule Enforcement & Zone Speed Limits
    if (this.wrongWayCooldown > 0) this.wrongWayCooldown -= dt;
    if (this.noOvertakingCooldown > 0) this.noOvertakingCooldown -= dt;
    if (this.speedFineCooldown > 0) this.speedFineCooldown -= dt;
    if (this.redLightCooldown > 0) this.redLightCooldown -= dt;
    if (this.ruleAlertTimer > 0) {
      this.ruleAlertTimer -= dt;
      if (this.ruleAlertTimer <= 0) this.ruleAlert = null;
    }

    const isWrongWay = checkWrongWay(s.x, s.z, s.heading, s.speedKmh);
    if (isWrongWay && this.wrongWayCooldown <= 0) {
      this.wrongWayCooldown = 4.5;
      this.triggerRuleAlert('WRONG WAY! KEEP LEFT', TRAFFIC_RULES.wrongWayFine, true);
    } else if (this.cachedAdvice.noOvertaking && s.speedKmh > 26 && this.noOvertakingCooldown <= 0) {
      const ghatCorr = getNearestHighwayCorridor(s.x, s.z, 2);
      if (ghatCorr && ghatCorr.dist < 1.25 && (ghatCorr.corridor.noOvertaking || ghatCorr.corridor.zone === 'hill')) {
        this.noOvertakingCooldown = 6.0;
        this.triggerRuleAlert('GHAT NO-OVERTAKING ZONE! KEEP TO LEFT KERB', 25, true);
      }
    }

    const zoneLimit = getZoneSpeedLimit(s.x, s.z);
    const isSpeeding = s.speedKmh > zoneLimit + 5;
    if (isSpeeding && this.speedFineCooldown <= 0) {
      this.speedFineCooldown = 6.0;
      this.triggerRuleAlert(`OVERSPEEDING (>${zoneLimit} KM/H)`, 25, true);
    }

    if (
      s.speedKmh > 12 &&
      this.redLightCooldown <= 0 &&
      s.x >= ROAD_NETWORK.gridMinX &&
      s.x <= ROAD_NETWORK.gridMaxX &&
      s.z >= ROAD_NETWORK.gridMinZ &&
      s.z <= ROAD_NETWORK.gridMaxZ
    ) {
      const fx = Math.sin(s.heading);
      const fz = Math.cos(s.heading);
      for (const ix of ROAD_NETWORK.verticalX) {
        if (Math.abs(s.x - ix) >= 9.5) continue;
        for (const iz of ROAD_NETWORK.horizontalZ) {
          if (Math.abs(s.z - iz) < 9.5) {
            const jKey = `${ix}_${iz}`;
            if (this.lastRedLightJunction !== jKey) {
              const sig = getSignalState(ix, iz, elapsedTime);
              const myLight = Math.abs(fz) > Math.abs(fx) ? sig.ns : sig.ew;
              if (myLight === 'red') {
                this.lastRedLightJunction = jKey;
                this.redLightCooldown = 5.0;
                this.triggerRuleAlert('RED LIGHT VIOLATION!', TRAFFIC_RULES.redLightFine, true);
              }
            }
          }
        }
      }
    }

    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) this.announcementText = null;
    }

    // Stop, Terminal Operations & Facility Proximity Evaluation
    const activeStop = this.getActiveStop();
    const isAtStop = this.isBusAtActiveStop();
    this.cityEnvironment.updatePassengers(activeStop.id, isAtStop && s.doorOpen);
    this.updateBoardingPassengerQueue(dt, elapsedTime, activeStop, isAtStop);

    if (this.terminalGateFineCooldown > 0) {
      this.terminalGateFineCooldown = Math.max(0, this.terminalGateFineCooldown - dt);
    }
    this.lastTerminalOps = this.terminalTracker.evaluate({
      busX: s.x,
      busZ: s.z,
      busHeading: s.heading,
      speedKmh: s.speedKmh,
      activeStop,
      route: this.activeRoute,
      livery: this.currentLivery,
      registration: this.activeCustomization?.registrationNumber || this.currentLivery.defaultReg,
      timeOfDay: this.timeOfDay,
      doorsOpen: s.doorOpen,
      isBoardingActive: this.isBoardingActive,
    });
    if (this.lastTerminalOps.isInTerminalZone !== this.prevInTerminalZone) {
      this.prevInTerminalZone = this.lastTerminalOps.isInTerminalZone;
      busAudio.setTerminalAmbience(this.lastTerminalOps.isInTerminalZone);
    }
    if (this.lastTerminalOps.isGateSpeedViolation && this.terminalGateFineCooldown <= 0) {
      this.terminalGateFineCooldown = 8.0;
      this.triggerRuleAlert(
        `TERMINAL ZONE SPEED LIMIT (${this.lastTerminalOps.speedLimitKmh} KM/H)!`,
        20,
        true
      );
    }

    // Highway Facility Interactions (Tolls, Petrol Bunks, Rail Gates, Speed Cameras, Police, Construction, School Zones, Hospitals, Floods)
    let foundFacility: FacilityPrompt | null = null;
    let railGateClosedNow = false;
    let activeWaterDepthCm = 0;
    const isInterstateRoute =
      this.activeRoute.id.includes('interstate') ||
      /palakkad|mysuru|bangalore|hosur/i.test(this.activeRoute.titleEn);

    for (let fIdx = 0; fIdx < HIGHWAY_FACILITIES.length; fIdx++) {
      const fac = HIGHWAY_FACILITIES[fIdx];
      const dxF = s.x - fac.x;
      const dzF = s.z - fac.z;
      if (Math.abs(dxF) > fac.radius + 8 || Math.abs(dzF) > fac.radius + 8) continue;
      if (dxF * dxF + dzF * dzF <= fac.radius * fac.radius) {
        if (fac.type === 'rail_crossing') {
          const railState = getRailCrossingState(fac.id, elapsedTime);
          const gateClosed = railState.phase !== 'open';
          railGateClosedNow = railGateClosedNow || gateClosed;
          foundFacility = { type: fac.type, name: fac.name, gateClosed };
          if (gateClosed && Math.abs(s.speedKmh) < 4) {
            this.crossingGraceSec += dt;
          }
          if (
            railState.phase === 'closed' &&
            Math.hypot(dxF, dzF) < 7 &&
            Math.abs(s.speedKmh) > 8 &&
            this.lastRailViolationId !== fac.id
          ) {
            this.lastRailViolationId = fac.id;
            this.recordReplayIncident('Railway Barrier Violation', 'critical');
            this.triggerRuleAlert('CLOSED RAILWAY BARRIER VIOLATION!', 100, true);
          }
        } else if (fac.type === 'speed_camera') {
          foundFacility = { type: fac.type, name: fac.name, maxSpeedKmh: fac.maxSpeedKmh ?? zoneLimit };
          if (this.lastSpeedCamId !== fac.id) {
            this.lastSpeedCamId = fac.id;
            const camLimit = fac.maxSpeedKmh ?? zoneLimit;
            if (Math.abs(s.speedKmh) > camLimit + 4) {
              this.recordReplayIncident(`ANPR Speeding >${camLimit} km/h`, 'warning');
              this.triggerRuleAlert(`ANPR RADAR CHALLAN (>${camLimit} KM/H)!`, 150, true);
            } else {
              this.triggerRuleAlert('ANPR RADAR CLEAR — SAFE SPEED', 0, false);
            }
          }
        } else if (fac.type === 'school_zone') {
          foundFacility = { type: fac.type, name: fac.name, maxSpeedKmh: fac.maxSpeedKmh ?? 30 };
          if (Math.abs(s.speedKmh) > 34 && this.schoolZoneCooldown <= 0) {
            this.schoolZoneCooldown = 7.5;
            this.reputationDelta -= 0.08;
            this.recordReplayIncident(`School Zone Speeding (${fac.name})`, 'warning');
            this.triggerRuleAlert('SCHOOL ZONE OVERSPEEDING (>30 KM/H)!', 80, true);
          }
        } else if (fac.type === 'flood_zone') {
          const isWetSeasonOrRain = this.rainIntensity > 0.25 || this.season === 'monsoon';
          if (isWetSeasonOrRain) {
            activeWaterDepthCm = Math.min(
              38,
              Math.round(14 + (this.season === 'monsoon' ? 11 : 4) + this.rainIntensity * 12)
            );
            foundFacility = {
              type: fac.type,
              name: fac.name,
              waterDepthCm: activeWaterDepthCm,
            };
            if (activeWaterDepthCm > 24 && Math.abs(s.speedKmh) > 35 && this.floodWarningCooldown <= 0) {
              this.floodWarningCooldown = 6.5;
              this.recordReplayIncident(`Deep Flood Surge (${activeWaterDepthCm}cm)`, 'critical');
              this.triggerRuleAlert(
                `DEEP WATERLOGGING (${activeWaterDepthCm}CM)! SLOW DOWN <25 KM/H`,
                0,
                false
              );
            }
          } else {
            foundFacility = { type: fac.type, name: fac.name, waterDepthCm: 0 };
          }
        } else if (fac.type === 'hospital') {
          foundFacility = { type: fac.type, name: fac.name };
          if (this.medicalEmergency?.active) {
            this.medicalEmergency = null;
            this.totalEarnings += 250;
            this.reputationDelta += 0.25;
            this.scheduleGraceSec += 90;
            this.controlRoom.addLog(
              'DRIVER',
              `Patient safely handed over at ${fac.name} (+₹250 Hero Bonus).`,
              this.routeElapsedSec
            );
            busAudio.announceCustomNotice(
              `Arrived at ${fac.name}. Medical emergency handover complete.`,
              'மருத்துவமனையை அடைந்துவிட்டோம். பயணி பாதுகாப்பாக ஒப்படைக்கப்பட்டார்.'
            );
            this.triggerRuleAlert(`HOSPITAL HANDOVER COMPLETE (+₹250 HERO BONUS)`, 250, false);
            this.refreshNavigation(elapsedTime);
          }
        } else {
          foundFacility = { type: fac.type, name: fac.name };
        }

        if (fac.type === 'toll' && this.lastTollPaidId !== fac.id) {
          this.lastTollPaidId = fac.id;
          const fee = fac.fee || 35;
          this.tollsPaidTrip += fee;
          busAudio.playTollBeep();
          this.triggerRuleAlert(`FASTag TOLL PAID: ₹${fee}`, 0, false);
        } else if (fac.type === 'police_check' && this.lastPoliceCheckId !== fac.id) {
          this.lastPoliceCheckId = fac.id;
          const nightLightsMissing = isNightNow && !this.headlightsOn;
          const docCheck = evaluateDocumentCompliance(this.vehicleDocuments, isInterstateRoute);
          if (!docCheck.allValid) {
            this.reputationDelta -= 0.12;
            this.recordReplayIncident(`Expired Docs: ${docCheck.expiredDocs.join(', ')}`, 'warning');
            this.triggerRuleAlert(
              `RTO FINE: EXPIRED ${docCheck.expiredDocs[0].toUpperCase()}!`,
              Math.max(TRAFFIC_RULES.policeCheckFine, docCheck.totalFineRisk),
              true
            );
          } else if (s.speedKmh > 65 || nightLightsMissing || s.healthPct < 35) {
            this.triggerRuleAlert(
              nightLightsMissing ? 'POLICE CHALLAN: NO HEADLIGHTS AT NIGHT!' : 'POLICE CHECK: SPEED/SAFETY FINE!',
              TRAFFIC_RULES.policeCheckFine,
              true
            );
          } else {
            this.reputationDelta += 0.05;
            this.triggerRuleAlert('TN POLICE & DOCS PASSED (+₹50)', TRAFFIC_RULES.policeCleanBonus, false);
          }
        }
        break;
      }
    }
    this.physics.setFloodWaterDepth(activeWaterDepthCm);
    this.railGateClosed = railGateClosedNow;
    if (!foundFacility && this.lastTerminalOps?.isInTerminalZone) {
      if (s.fuelPct < 75 && this.lastTerminalOps.hasFuelBay) {
        foundFacility = {
          type: 'petrol',
          name: `${this.lastTerminalOps.terminalNameEn} Diesel Bay`,
        };
      } else if (s.fatiguePct >= 25) {
        foundFacility = {
          type: 'rest_stop',
          name: `${this.lastTerminalOps.terminalNameEn} Canteen`,
        };
      }
    }
    this.nearFacilityPrompt = foundFacility;

    const activeZoneLimit =
      foundFacility?.type === 'school_zone'
        ? Math.min(zoneLimit, foundFacility.maxSpeedKmh ?? 30)
        : foundFacility?.type === 'construction'
          ? Math.min(zoneLimit, 40)
          : foundFacility?.type === 'speed_camera' && foundFacility.maxSpeedKmh
            ? Math.min(zoneLimit, foundFacility.maxSpeedKmh)
            : zoneLimit;

    // Onboard Passenger Comfort & Smooth Cruise Satisfaction Feedback
    const absSpeedKmh = Math.abs(s.speedKmh);
    const speedDrop = this.lastComfortSampleSpeedKmh - absSpeedKmh;
    this.lastComfortSampleSpeedKmh = absSpeedKmh;
    this.passengerComfortCooldown = Math.max(0, this.passengerComfortCooldown - simDt);
    if (s.passengersOnboard > 0) {
      if (absSpeedKmh > activeZoneLimit + 6) {
        this.sustainedOverspeedTimer += simDt;
      } else if (absSpeedKmh <= activeZoneLimit + 2) {
        this.sustainedOverspeedTimer = Math.max(0, this.sustainedOverspeedTimer - simDt * 1.5);
      }

      const decelRate = simDt > 0.001 ? speedDrop / simDt : 0;
      if (this.passengerComfortCooldown <= 0) {
        if (decelRate > 22 && absSpeedKmh > 14) {
          this.passengerComfortCooldown = 7.0;
          this.smoothnessRecoverAccum = 0;
          this.satisfaction = Math.max(0, this.satisfaction - 2);
          this.triggerRuleAlert('HARSH BRAKING — PASSENGER COMFORT -2%', 0, false);
        } else if (this.sustainedOverspeedTimer >= 4.5) {
          this.sustainedOverspeedTimer = 0;
          this.passengerComfortCooldown = 7.0;
          this.smoothnessRecoverAccum = 0;
          this.satisfaction = Math.max(0, this.satisfaction - 2);
          this.triggerRuleAlert('SUSTAINED OVERSPEEDING — PASSENGER COMFORT -2%', 0, false);
        } else if (s.surfaceType === 'pothole' && absSpeedKmh > 38) {
          this.passengerComfortCooldown = 7.0;
          this.smoothnessRecoverAccum = 0;
          this.satisfaction = Math.max(0, this.satisfaction - 1);
          this.triggerRuleAlert('ROUGH POTHOLE IMPACT — SLOW DOWN FOR PASSENGERS', 0, false);
        } else if (Math.abs(s.rollTilt) > 0.048 && absSpeedKmh > 32) {
          this.passengerComfortCooldown = 7.0;
          this.smoothnessRecoverAccum = 0;
          this.satisfaction = Math.max(0, this.satisfaction - 1);
          this.triggerRuleAlert('SHARP CORNERING — PASSENGER COMFORT -1%', 0, false);
        }
      }
      if (
        absSpeedKmh >= 22 &&
        absSpeedKmh <= activeZoneLimit &&
        Math.abs(s.rollTilt) < 0.024 &&
        !s.isBraking &&
        s.surfaceType !== 'pothole'
      ) {
        this.smoothnessRecoverAccum += simDt;
        if (this.smoothnessRecoverAccum >= 4.5) {
          this.smoothnessRecoverAccum = 0;
          this.satisfaction = Math.min(100, this.satisfaction + 1);
        }
      } else {
        this.smoothnessRecoverAccum = 0;
      }
    } else {
      this.sustainedOverspeedTimer = 0;
    }

    // Sync Mud/Dirtiness Visual & Record Replay Keyframes
    this.busModel.setDirtLevel?.(s.dirtinessPct);
    this.replayRecordTimer += dt;
    if (this.replayRecordTimer >= 0.16 && this.replayFrames.length < 2400) {
      this.replayRecordTimer = 0;
      const baseT = this.replayFrames.length === 0 ? 0 : this.replayFrames[this.replayFrames.length - 1].t + 0.16;
      this.replayFrames.push({
        t: baseT,
        x: s.x,
        y: s.y,
        z: s.z,
        heading: s.heading,
        speedKmh: Math.round(Math.abs(s.speedKmh)),
        gear: s.gear,
      });
    }

    this.navRefreshTimer -= dt;
    if (this.navRefreshTimer <= 0) {
      this.navRefreshTimer = 0.14;
      this.refreshNavigation(elapsedTime);
      // Trigger spoken turn-by-turn guidance when approaching a maneuver
      if (this.voiceNavEnabled && s.speedKmh > 6) {
        const adv = this.cachedAdvice;
        if ((adv.maneuver === 'left' || adv.maneuver === 'right' || adv.maneuver === 'uturn') && adv.distanceMeters <= 55 && adv.distanceMeters >= 15) {
          const stepKey = `${activeStop.id}_${adv.maneuver}_${adv.nextRoadName}`;
          if (this.lastVoiceNavStepKey !== stepKey) {
            this.lastVoiceNavStepKey = stepKey;
            const actionText =
              adv.maneuver === 'left'
                ? `In ${adv.distanceMeters} meters, turn left onto ${adv.nextRoadName}`
                : adv.maneuver === 'right'
                ? `In ${adv.distanceMeters} meters, turn right onto ${adv.nextRoadName}`
                : `In ${adv.distanceMeters} meters, prepare for U turn`;
            busAudio.speakNavInstruction(actionText, true);
          }
        }
      }
    }

    if (this.isBoardingActive) {
      if (!s.doorOpen || !isAtStop) {
        this.handlePrematureDoorClose();
      } else {
        this.boardingTimer -= dt;
        if (this.boardingTimer <= 0) {
          this.stepStopBoarding();
        }
      }
    }

    this.distanceTraveledMeters += Math.abs(s.speedKmh) * (1000 / 3600) * dt;
    this.routeElapsedSec += simDt;
    if (this.offRouteRecalcCooldown > 0) this.offRouteRecalcCooldown = Math.max(0, this.offRouteRecalcCooldown - dt);
    if (this.schoolZoneCooldown > 0) this.schoolZoneCooldown = Math.max(0, this.schoolZoneCooldown - dt);
    if (this.floodWarningCooldown > 0) this.floodWarningCooldown = Math.max(0, this.floodWarningCooldown - dt);
    if (this.blindSpotCooldown > 0) this.blindSpotCooldown = Math.max(0, this.blindSpotCooldown - dt);

    // 6b. Control Room Live Dispatch, Blind-Spot, Parking Assist, Rest Breaks, Medical & Breakdown Loops
    const bs = this.trafficSystem.getBlindSpotOccupants?.(s.x, s.z, s.heading);
    this.blindSpotLeft = Boolean(bs?.left);
    this.blindSpotRight = Boolean(bs?.right);
    const mirrorZones = this.physics.condition.zones;
    if (mirrorZones.leftMirrorDamaged || mirrorZones.rightMirrorDamaged) {
      this.blindSpotWarning = mirrorZones.leftMirrorDamaged
        ? 'LEFT MIRROR DAMAGED — BLIND-SPOT RISK'
        : 'RIGHT MIRROR DAMAGED — BLIND-SPOT RISK';
    } else if (
      this.blindSpotLeft &&
      (s.leftIndicator || s.steerInput > 0.35) &&
      Math.abs(s.speedKmh) > 8
    ) {
      this.blindSpotWarning = 'BLIND SPOT VEHICLE ON LEFT KERB!';
      if (this.blindSpotCooldown <= 0) {
        this.blindSpotCooldown = 5.0;
        this.triggerRuleAlert('LEFT BLIND-SPOT VEHICLE! CHECK MIRROR', 0, false);
      }
    } else if (
      this.blindSpotRight &&
      (s.rightIndicator || s.steerInput < -0.35) &&
      Math.abs(s.speedKmh) > 8
    ) {
      this.blindSpotWarning = 'BLIND SPOT VEHICLE ON OVERTAKING RIGHT!';
      if (this.blindSpotCooldown <= 0) {
        this.blindSpotCooldown = 5.0;
        this.triggerRuleAlert('RIGHT BLIND-SPOT VEHICLE! CHECK MIRROR', 0, false);
      }
    } else {
      this.blindSpotWarning = null;
    }

    // Ultrasonic Parking Assistant during reverse gear or terminal bay approach
    const inParkingAssist =
      s.gear === 'R' ||
      this.lastTerminalOps?.gatePhase === 'bay_approach' ||
      this.lastTerminalOps?.gatePhase === 'bay_aligned';
    if (inParkingAssist) {
      const targetX = activeStop.x;
      const targetZ = activeStop.z;
      const rearDist = Math.max(0.3, Math.min(8.5, Math.hypot(s.x - targetX, s.z - targetZ) - 3.2));
      const cosStop = Math.cos(activeStop.idealHeading);
      const sinStop = Math.sin(activeStop.idealHeading);
      const lateralOff = (s.x - targetX) * cosStop - (s.z - targetZ) * sinStop;
      let hErr = ((s.heading - activeStop.idealHeading) * 180) / Math.PI;
      while (hErr > 180) hErr -= 360;
      while (hErr < -180) hErr += 360;
      const zone: ParkingAssistState['zone'] =
        rearDist < 0.85
          ? 'danger'
          : rearDist < 1.9
            ? 'caution'
            : Math.abs(lateralOff) < 1.3 && Math.abs(hErr) < 14
              ? 'aligned'
              : 'clear';
      this.parkingAssist = {
        active: true,
        rearDistanceM: Number(rearDist.toFixed(1)),
        lateralOffsetM: Number(lateralOff.toFixed(1)),
        headingErrorDeg: Math.round(hErr),
        zone,
      };
      if (s.gear === 'R' && rearDist < 4.0) {
        busAudio.playParkingSensorBeep(rearDist);
      }
    } else {
      this.parkingAssist = null;
    }

    // Roadside Mechanical Breakdown & Recovery Countdown
    if (s.engineOverheat && s.engineTempC >= 106) {
      this.overheatSustainedSec += simDt;
    } else {
      this.overheatSustainedSec = Math.max(0, this.overheatSustainedSec - simDt * 1.5);
    }
    if (!this.breakdownState?.active && (this.overheatSustainedSec >= 6.5 || s.healthPct < 22)) {
      const reason =
        this.overheatSustainedSec >= 6.5
          ? 'Severe Radiator Overheat Lockout'
          : 'Critical Chassis & Engine Fault';
      this.physics.triggerMechanicalBreakdown();
      this.breakdownState = {
        active: true,
        reason,
        recoveryMode: 'none',
        etaSeconds: 0,
        totalEtaSeconds: 0,
      };
      this.recordReplayIncident(`Breakdown: ${reason}`, 'critical');
      this.controlRoom.triggerScenario('breakdown_support', this.routeElapsedSec, {});
      busAudio.playControlRoomChime();
      this.triggerRuleAlert(`BREAKDOWN: ${reason.toUpperCase()} — CALL CONTROL!`, 0, false);
    } else if (this.breakdownState?.active && this.breakdownState.recoveryMode !== 'none') {
      const nextEta = Math.max(0, this.breakdownState.etaSeconds - dt);
      if (nextEta <= 0) {
        const modeLabel = this.breakdownState.recoveryMode === 'tow' ? 'Heavy Tow' : 'Mobile Mechanic';
        this.physics.recoverFromBreakdown(this.breakdownState.recoveryMode === 'tow' ? 88 : 70);
        this.busModel.applyDamageVisuals?.(this.physics.condition);
        this.breakdownState = null;
        this.overheatSustainedSec = 0;
        this.triggerRuleAlert(`${modeLabel.toUpperCase()} COMPLETE — COACH READY TO CRANK`, 0, false);
      } else {
        this.breakdownState = {
          ...this.breakdownState,
          etaSeconds: Number(nextEta.toFixed(1)),
        };
      }
    }

    // Passenger Rest Stop Break Requests
    if (s.passengersOnboard > 0 && !this.breakRequest) {
      this.breakSpawnTimer -= simDt;
      if (this.breakSpawnTimer <= 0) {
        this.breakSpawnTimer = 95;
        const types: Array<{ type: 'toilet' | 'tea' | 'food'; label: string; labelTa: string }> = [
          { type: 'tea', label: 'Highway Tea & Coffee Halt', labelTa: 'தேநீர் நிறுத்தம்' },
          { type: 'toilet', label: 'Restroom Bio-Break Needed', labelTa: 'கழிப்பறை நிறுத்தம்' },
          { type: 'food', label: 'Highway Motel Meal Break', labelTa: 'உணவு இடைவேளை' },
        ];
        const picked = types[Math.floor(Math.random() * types.length)];
        this.breakRequest = {
          id: `brk_${Date.now()}`,
          type: picked.type,
          label: picked.label,
          labelTa: picked.labelTa,
          urgencySec: 95,
          maxUrgencySec: 95,
          fulfilled: false,
        };
        busAudio.playControlRoomChime();
      }
    } else if (this.breakRequest && !this.breakRequest.fulfilled) {
      const rem = this.breakRequest.urgencySec - simDt;
      if (rem <= 0) {
        this.satisfaction = Math.max(0, this.satisfaction - 4);
        this.reputationDelta -= 0.08;
        this.breakRequest = null;
        this.triggerRuleAlert('PASSENGER REST BREAK MISSED (-4% COMFORT)', 0, false);
      } else {
        this.breakRequest = { ...this.breakRequest, urgencySec: Math.round(rem) };
      }
    }

    // Medical Emergency Countdown
    if (this.medicalEmergency?.active) {
      const rem = Math.max(0, this.medicalEmergency.timeRemainingSec - dt);
      if (rem <= 0) {
        this.medicalEmergency = null;
        this.reputationDelta -= 0.15;
        this.triggerRuleAlert('HOSPITAL DIVERSION EXPIRED — 108 PARAMEDICS INTERCEPTED', 0, false);
        this.refreshNavigation(elapsedTime);
      } else {
        this.medicalEmergency = { ...this.medicalEmergency, timeRemainingSec: Math.round(rem) };
      }
    }

    // Control Room Periodic Incoming Calls & Urgency Countdown
    if (this.controlRoom.activeCall && !this.controlRoom.activeCall.resolved) {
      const nextUrg = this.controlRoom.activeCall.urgencySec - dt;
      if (nextUrg <= 0) {
        this.respondToControlRoom(this.controlRoom.activeCall.choices[0].id);
      } else {
        this.controlRoom.activeCall = {
          ...this.controlRoom.activeCall,
          urgencySec: Math.round(nextUrg),
        };
      }
    } else if (Math.abs(s.speedKmh) > 8 && !this.routeCompleted && !this.missionFailed) {
      this.controlRoom.nextCallCooldown -= simDt;
      if (this.controlRoom.nextCallCooldown <= 0) {
        this.controlRoom.nextCallCooldown = 48 + Math.random() * 24;
        const nearHosp = HIGHWAY_FACILITIES.find(
          (f) => f.type === 'hospital' && Math.hypot(s.x - f.x, s.z - f.z) < 4200
        );
        const nearFlood = HIGHWAY_FACILITIES.find(
          (f) => f.type === 'flood_zone' && Math.hypot(s.x - f.x, s.z - f.z) < 3500
        );
        const cat = this.controlRoom.pickNextScenarioCategory({
          weather: this.weather,
          isFloodRisk: this.season === 'monsoon' || Boolean(nearFlood),
          healthPct: s.healthPct,
          scheduleDeltaSec: Math.round(this.routeTimeLeft - this.activeRoute.targetSeconds * 0.5),
          hasFestival: this.festival !== 'none',
          hasHospitalNearby: Boolean(nearHosp) && !this.medicalEmergency?.active,
          hasBreakPending: Boolean(this.breakRequest && !this.breakRequest.fulfilled),
        });
        const triggered = this.controlRoom.triggerScenario(cat, this.routeElapsedSec, {
          stopName: activeStop.nameEn,
          hospitalName: nearHosp?.name || 'Coimbatore Medical College Hospital',
          floodName: nearFlood?.name || 'Avinashi Underpass',
          festivalName: FESTIVAL_PROFILES[this.festival].name,
          delaySec: 30,
        });
        if (triggered) {
          busAudio.playControlRoomChime();
          this.forceTelemetryFlush = true;
        }
      }
    }

    // Rural / Ghat Roadside Wildlife Crossing Events (cattle, spotted deer, wild elephants)
    if (!this.wildlifeState?.active) {
      this.wildlifeSpawnCooldown = Math.max(0, this.wildlifeSpawnCooldown - simDt);
      const isRuralOrGhat = Math.abs(s.x) > 360 || Math.abs(s.z) > 360;
      if (
        this.wildlifeSpawnCooldown <= 0 &&
        isRuralOrGhat &&
        Math.abs(s.speedKmh) > 18 &&
        !this.routeCompleted &&
        !this.missionFailed
      ) {
        const nearCorr = getNearestHighwayCorridor(s.x, s.z, 2);
        const zoneKind = nearCorr?.corridor.zone || (s.y > 18 ? 'hill' : 'village');
        const picked = pickWildlifeSpecies(zoneKind);
        const fwdX = Math.sin(s.heading);
        const fwdZ = Math.cos(s.heading);
        const sideX = Math.cos(s.heading);
        const sideZ = -Math.sin(s.heading);
        const dirSign = Math.random() < 0.5 ? 1 : -1;
        const spawnX = s.x + fwdX * 62 - sideX * dirSign * 9.5;
        const spawnZ = s.z + fwdZ * 62 - sideZ * dirSign * 9.5;
        const moveSpeed = picked.species === 'spotted_deer' ? 3.2 : picked.species === 'elephant' ? 1.8 : 2.1;
        this.wildlifeMoveVx = sideX * dirSign * moveSpeed;
        this.wildlifeMoveVz = sideZ * dirSign * moveSpeed;
        this.wildlifePhase = 0;
        this.wildlifeState = {
          active: true,
          species: picked.species,
          label: picked.label,
          labelTa: picked.labelTa,
          x: spawnX,
          z: spawnZ,
          heading: Math.atan2(this.wildlifeMoveVx, this.wildlifeMoveVz),
          distanceM: 62,
          clearedByHorn: false,
        };
        this.wildlifeSpawnCooldown = 68 + Math.random() * 28;
        this.triggerRuleAlert(`${picked.label.toUpperCase()} AHEAD — SLOW OR HORN!`, 0, false);
        this.forceTelemetryFlush = true;
      }
      this.cityEnvironment.setWildlifeCrossing?.(null);
    } else {
      this.wildlifePhase += dt;
      const scatterMult = this.wildlifeState.clearedByHorn ? 3.4 : 1.0;
      const nx = this.wildlifeState.x + this.wildlifeMoveVx * scatterMult * dt;
      const nz = this.wildlifeState.z + this.wildlifeMoveVz * scatterMult * dt;
      const distW = Math.hypot(nx - s.x, nz - s.z);
      const clearedByHorn = this.wildlifeState.clearedByHorn;
      this.wildlifeState = {
        ...this.wildlifeState,
        x: nx,
        z: nz,
        distanceM: Math.round(distW),
        clearedByHorn,
      };
      this.cityEnvironment.setWildlifeCrossing?.({
        active: true,
        species: this.wildlifeState.species,
        x: nx,
        z: nz,
        heading: this.wildlifeState.heading,
        phase: this.wildlifePhase,
      });

      if (!clearedByHorn && distW < 4.2 && Math.abs(s.speedKmh) > 12) {
        this.reputationDelta -= 0.22;
        this.satisfaction = Math.max(0, this.satisfaction - 10);
        this.recordReplayIncident(`Wildlife Collision: ${this.wildlifeState.label}`, 'critical');
        this.triggerRuleAlert('WILDLIFE CROSSING IMPACT! SLOW DOWN ON RURAL ROADS', 150, true);
        this.wildlifeState = null;
        this.cityEnvironment.setWildlifeCrossing?.(null);
      } else if (this.wildlifePhase > 11 || distW > 95) {
        this.wildlifeState = null;
        this.cityEnvironment.setWildlifeCrossing?.(null);
      }
    }

    // Scheduled AI Route Bus Convoy (leading -6 min & trailing +9 min intercity coaches on active route)
    const activeRoutePoints = this.activeRoute.stops
      .map((id: string) => BUS_STOPS.find((st) => st.id === id))
      .filter((st): st is BusStop => Boolean(st))
      .map((st) => ({ x: st.x, z: st.z }));
    this.aiRouteConvoy = computeRouteConvoySchedule(
      this.activeRoute.id,
      activeRoutePoints,
      s.x,
      s.z,
      this.routeElapsedSec
    );

    // Passive Cabin Comfort Boost (Reading Lights at Night & Seat Recliners on Intercity Runs)
    if (s.passengersOnboard > 0) {
      let comfortRate = 0;
      if (isNightNow && this.cabinComfort.readingLightsOn) comfortRate += 0.14;
      if (this.cabinComfort.seatsReclined && Math.abs(s.speedKmh) > 25) comfortRate += 0.12;
      if (comfortRate > 0) {
        this.satisfaction = Math.min(100, this.satisfaction + comfortRate * dt);
      }
    }

    if (this.gameMode === 'career' && !this.routeCompleted && !this.missionFailed) {
      this.routeTimeLeft -= dt;
      if (this.routeTimeLeft <= 0) {
        this.missionFailed = true;
        if (this.onRouteFinishCallback) {
          this.onRouteFinishCallback(false, this.totalEarnings, this.satisfaction, {
            fuelSpent: this.fuelSpentTrip,
            tollsPaid: this.tollsPaidTrip,
            healthPct: s.healthPct,
            dirtinessPct: s.dirtinessPct,
            collisionsCount: this.collisionCountTrip,
          });
        }
      }
    } else if (this.gameMode === 'free') {
      this.routeTimeLeft = Math.max(0, this.routeTimeLeft);
    }

    // 7. Dynamic Mid-Journey Weather, Wiper Visibility, Particles & Lightning
    this.updateDynamicWeather(dt);
    this.updateCrashParticlesAndSkidMarks(simDt);

    const isRainingVisual = this.weatherEffectsEnabled && this.rainIntensity > 0.14;
    if (!isRainingVisual) {
      if (this.rainLines) this.rainLines.visible = false;
      if (this.sprayPoints) this.sprayPoints.visible = false;
    } else {
      if (this.rainLines) {
        this.rainLines.visible = true;
        const fallSpeed = 34 + this.rainIntensity * (isStorm ? 22 : 14);
        const rainSlantX = isStorm ? 0.65 : 0.22;
        const posAttr = this.rainGeom.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const activeRainCount = Math.max(120, Math.floor(this.rainCount * this.rainIntensity));
        this.rainGeom.setDrawRange(0, activeRainCount * 2);
        for (let i = 0; i < activeRainCount; i++) {
          arr[i * 6 + 1] -= fallSpeed * dt;
          arr[i * 6 + 4] -= fallSpeed * dt;
          arr[i * 6 + 0] -= (isStorm ? 6.5 : 1.5) * dt;
          arr[i * 6 + 3] -= (isStorm ? 6.5 : 1.5) * dt;
          if (arr[i * 6 + 4] < s.y) {
            const newX = rx + (Math.random() - 0.5) * 85;
            const newZ = rz + (Math.random() - 0.5) * 85;
            const newY = s.y + 24 + Math.random() * 4;
            arr[i * 6 + 0] = newX;
            arr[i * 6 + 1] = newY;
            arr[i * 6 + 2] = newZ;
            arr[i * 6 + 3] = newX + rainSlantX;
            arr[i * 6 + 4] = newY - 1.05;
            arr[i * 6 + 5] = newZ;
          }
        }
        posAttr.needsUpdate = true;
        this.rainMat.opacity = Math.min(isStorm ? 0.88 : 0.75, this.rainIntensity * (isStorm ? 0.85 : 0.72));
      }

      if (this.sprayPoints) {
        if (this.roadWetness > 0.3 && Math.abs(s.speedKmh) > 10) {
          this.sprayPoints.visible = true;
          const sprayAttr = this.sprayGeom.attributes.position as THREE.BufferAttribute;
          const sprayArr = sprayAttr.array as Float32Array;
          const forwardX = Math.sin(s.heading);
          const forwardZ = Math.cos(s.heading);
          const lateralX = Math.cos(s.heading);
          const lateralZ = -Math.sin(s.heading);

          for (let p = 0; p < this.sprayCount; p++) {
            const side = p % 2 === 0 ? -1.2 : 1.2;
            const spread = (Math.random() - 0.5) * 0.9;
            const backDist = 2.6 + Math.random() * 4.2 * (Math.abs(s.speedKmh) / 60);
            sprayArr[p * 3 + 0] = rx - forwardX * backDist + lateralX * (side + spread);
            sprayArr[p * 3 + 1] = s.y + 0.2 + Math.random() * 0.9;
            sprayArr[p * 3 + 2] = rz - forwardZ * backDist + lateralZ * (side + spread);
          }
          sprayAttr.needsUpdate = true;
          this.sprayMat.opacity = 0.45 * this.roadWetness;
        } else {
          this.sprayPoints.visible = false;
        }
      }
    }

    if (this.rainIntensity > 0.55) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = isStorm ? 3.8 + Math.random() * 4.5 : 9 + Math.random() * 8;
        this.lightningFlashDuration = isStorm ? 0.1 : 0.08;
        this.thunderDoubleFlashTimer = isStorm ? 0.16 : 0;
        this.scheduleTimeout(() => busAudio.playThunder(), isStorm ? 140 : 250);
      }
      if (this.thunderDoubleFlashTimer > 0) {
        this.thunderDoubleFlashTimer -= dt;
        if (this.thunderDoubleFlashTimer <= 0) {
          this.lightningFlashDuration = 0.09;
        }
      }
      if (this.lightningFlashDuration > 0) {
        this.lightningFlashDuration -= dt;
        this.dirLight.intensity = isStorm ? 4.4 : 3.6;
        this.hemiLight.color.setHex(0xe0f2fe);
      }
    }

    // Overhead flyover shadow & mountain rock-cut tunnel ambient enclosure dimming
    const enclosureShadow = Math.max(s.underBridgeFactor * 0.65, s.inTunnelFactor * 0.85);
    if (this.lightningFlashDuration <= 0) {
      if (enclosureShadow > 0.01) {
        this.dirLight.intensity *= 1 - enclosureShadow;
        this.hemiLight.intensity = 0.72 * (1 - enclosureShadow * 0.52);
      } else {
        this.hemiLight.intensity = 0.72;
      }
    }

    if (this.tunnelHeadlightAlertCooldown > 0) this.tunnelHeadlightAlertCooldown -= dt;
    if (s.inTunnelFactor > 0.4 && !this.headlightsOn && this.tunnelHeadlightAlertCooldown <= 0) {
      this.tunnelHeadlightAlertCooldown = 10;
      this.triggerRuleAlert('MOUNTAIN TUNNEL — SWITCH ON HEADLIGHTS [L]', 0, false);
    }

    if (this.deepWaterWarningCooldown > 0) this.deepWaterWarningCooldown -= dt;
    if (s.inDeepWater && Math.abs(s.speedKmh) > 10 && this.deepWaterWarningCooldown <= 0) {
      this.deepWaterWarningCooldown = 6;
      this.triggerRuleAlert('DEEP WATER — RETURN TO BRIDGE OR SHORE ROAD', 0, false);
    }

    const wipersActive = s.manualWipers;
    this.physics.updateWipersAndVisibility(dt, wipersActive);
    if (this.wiperHintCooldown > 0) this.wiperHintCooldown -= dt;
    if (
      !wipersActive &&
      s.windshieldOcclusion > 0.36 &&
      this.wiperHintCooldown <= 0 &&
      (this.cameraMode === 0 || this.cameraMode === 1)
    ) {
      this.wiperHintCooldown = 14;
      this.triggerRuleAlert('LOW VISIBILITY — TAP WIPERS [P]', 0, false);
    }

    busAudio.setCameraInterior(
      this.cameraMode === 0 ||
        this.cameraMode === 1 ||
        this.specialCameraView === 'cabin' ||
        this.specialCameraView === 'cabin_front' ||
        this.specialCameraView === 'cabin_rear'
    );
    this.busModel.updateWipers(wipersActive, s.wiperSweepPhase, true);
    this.busModel.setSignalStates?.({
      headlights: this.headlightsOn,
      parkingLights: this.parkingLightsOn,
      highBeam: this.highBeam,
      braking: s.isBraking || s.retarderActive,
      serviceBrakePedal: s.serviceBrakePedal,
      parkingBrake: s.parkingBrake,
      engineRunning: s.engineRunning,
      hazardLights: s.hazardLights,
      wiperSpeed: s.wiperSpeed,
      doorOpen: s.doorOpen,
      cabinLightOn: this.cabinLightOn,
      seatbeltOn: s.seatbeltOn,
      dashBrightness: this.dashBrightness,
      reverse: s.gear === 'R',
      leftSignal: s.leftIndicator || s.hazardLights,
      rightSignal: s.rightIndicator || s.hazardLights,
      gear: s.gear,
      gearShiftAnim: s.gearShiftAnim,
      clutchPressed: s.clutchPressed,
      throttle: s.throttleInput,
      rollTilt: s.rollTilt,
      time: elapsedTime,
    });

    if (this.dashChimeCooldown > 0) this.dashChimeCooldown -= dt;
    if ((s.engineOverheat || s.lowAirPressure) && s.engineRunning && this.dashChimeCooldown <= 0) {
      this.dashChimeCooldown = 10;
      busAudio.playDashChime(true);
    }

    // 60 FPS Smooth Physical 3D Analog Gauge Needles + ~15 Hz Canvas Tell-Tale/MID Refresh
    if (
      this.cameraMode === 0 ||
      this.cameraMode === 1 ||
      this.specialCameraView === 'cabin' ||
      this.specialCameraView === 'cabin_front'
    ) {
      this.busModel.updateDashNeedles?.(dt, {
        speedKmh: Math.abs(s.speedKmh),
        rpm: s.rpm,
        engineRunning: s.engineRunning,
        airPressurePrimaryPsi: s.airPressurePrimary,
        airPressureSecondaryPsi: s.airPressureSecondary,
        airPressurePsi: s.airPressure,
        fuelPct: s.fuelPct,
        engineTempC: s.engineTempC,
        batteryVolts: s.batteryVolts,
        dashBrightness: this.dashBrightness,
      });

      this.dashRefreshTimer -= dt;
      if (this.dashRefreshTimer <= 0) {
        this.dashRefreshTimer = 0.065;
        const blinkPhase = Math.sin(elapsedTime * 8.5) > 0;
        this.busModel.updateDashboard?.({
          speedKmh: Math.round(Math.abs(s.speedKmh)),
          rpm: Math.round(s.rpm),
          fuelPct: s.fuelPct,
          engineTempC: s.engineTempC,
          airPressurePsi: s.airPressure,
          airPressurePrimaryPsi: s.airPressurePrimary,
          airPressureSecondaryPsi: s.airPressureSecondary,
          oilPressureBar: s.oilPressureBar,
          batteryVolts: s.batteryVolts,
          odometerKm: s.odometerKm,
          tripKm: s.tripKm,
          gear: s.gear,
          leftInd: s.leftIndicator || s.hazardLights,
          rightInd: s.rightIndicator || s.hazardLights,
          hazardLights: s.hazardLights,
          parkingLightsOn: this.parkingLightsOn,
          highBeam: this.highBeam,
          headlightsOn: this.headlightsOn,
          parkingBrake: s.parkingBrake,
          wipersOn: wipersActive,
          wiperSpeed: s.wiperSpeed,
          lowAir: s.lowAirPressure,
          brakeOverheat: s.brakeTempC > 260,
          isStalled: s.isStalled,
          checkEngine: s.checkEngine,
          absActive: s.absActive,
          doorsOpen: s.doorOpen,
          seatbeltOn: s.seatbeltOn,
          engineRunning: s.engineRunning,
          dashBrightness: this.dashBrightness,
          blinkOn: blinkPhase,
        });
      }
    }

    this.cityEnvironment.updateEnvironment(elapsedTime, s.x, s.z, this.viewRadius, s.y);
    busAudio.updateAmbientEnvironment(
      isNightNow,
      activeZoneLimit <= TRAFFIC_RULES.citySpeedLimitKmh,
      s.speedKmh
    );
    busAudio.updateSurfaceAcoustics(s.surfaceType, s.speedKmh);
    busAudio.updateStructureAcoustics(s.underBridgeFactor, s.inTunnelFactor, s.speedKmh);
    busAudio.updatePassengerCabinAmbience(s.passengersOnboard, s.speedKmh);
    const coachCat = this.currentLivery.busCategory;
    const hasAcCoach =
      coachCat === 'low_floor_city' ||
      coachCat === 'setc_long' ||
      coachCat === 'private_operator' ||
      this.currentLivery.id === 'tnstc_deluxe';
    busAudio.setCabinAcActive(
      s.engineRunning &&
        (hasAcCoach || this.cabinComfort.acOn) &&
        !s.doorOpen &&
        !this.cabinComfort.windowsOpen
    );
    this.syncConvoyMeshes();

    // Exhaust smoke puffs from rear-right tailpipe
    const exForwardX = Math.sin(s.heading);
    const exForwardZ = Math.cos(s.heading);
    const exLatX = Math.cos(s.heading);
    const exLatZ = -Math.sin(s.heading);
    const pipeX = rx - exForwardX * 4.95 - exLatX * 0.92;
    const pipeZ = rz - exForwardZ * 4.95 - exLatZ * 0.92;
    const isAccelerating = s.throttleInput > 0.2 && !s.doorOpen;
    this.exhaustMat.opacity = isAccelerating ? 0.34 : 0.14;

    for (let i = 0; i < this.exhaustCount; i++) {
      this.exhaustAges[i] += dt * (isAccelerating ? 1.5 : 0.75);
      if (this.exhaustAges[i] >= 1) {
        this.exhaustAges[i] = 0;
        this.exhaustPositions[i * 3 + 0] = pipeX + (Math.random() - 0.5) * 0.15;
        this.exhaustPositions[i * 3 + 1] = s.y + 0.44;
        this.exhaustPositions[i * 3 + 2] = pipeZ + (Math.random() - 0.5) * 0.15;
      } else {
        this.exhaustPositions[i * 3 + 0] -= exForwardX * dt * 2.2 + (Math.random() - 0.5) * 0.04;
        this.exhaustPositions[i * 3 + 1] += dt * (0.5 + this.exhaustAges[i] * 0.8);
        this.exhaustPositions[i * 3 + 2] -= exForwardZ * dt * 2.2 + (Math.random() - 0.5) * 0.04;
      }
    }
    this.exhaustGeom.attributes.position.needsUpdate = true;

    // 8. Update Camera
    this.updateCamera(dt);

    // 9. Emit Telemetry throttled at ~18 Hz (with instant flush on events)
    this.telemetryEmitAccum += dt;
    if (this.forceTelemetryFlush || this.telemetryEmitAccum >= 0.055) {
      this.telemetryEmitAccum = 0;
      this.forceTelemetryFlush = false;
      this.emitTelemetrySnapshot(s.gear, isWrongWay, isSpeeding, activeZoneLimit, elapsedTime);
    }
  }

  private emitTelemetrySnapshot(
    gearStr: string,
    isWrongWay: boolean,
    isSpeeding: boolean,
    zoneLimit: number,
    _elapsedTime: number
  ) {
    if (!this.onTelemetryCallback) return;
    const s = this.physics.state;
    const activeStop = this.getActiveStop();
    const isAtStop = this.isBusAtActiveStop();
    const dist = Math.hypot(s.x - activeStop.x, s.z - activeStop.z);
    const wipersActive = s.manualWipers;
    const replayPct =
      this.replayFrames.length > 1
        ? Math.round((this.replayCursor / (this.replayFrames.length - 1)) * 100)
        : 0;
    const activeTraffic = this.trafficSystem.getActiveVehicles();
    const memInfo = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const memoryMb = memInfo ? Math.round(memInfo.usedJSHeapSize / (1024 * 1024)) : 0;

    let remainingLegsMeters = 0;
    let remainingLegsEtaSec = 0;
    for (let i = this.currentStopIndex; i < this.routeLegDistancesMeters.length; i++) {
      remainingLegsMeters += this.routeLegDistancesMeters[i];
      remainingLegsEtaSec += this.routeLegEtaSeconds[i] ?? 0;
    }
    const currentLegRemMeters = Math.max(0, this.cachedAdvice.totalDistanceMeters || dist);
    const routeRemainingMeters = Math.round(currentLegRemMeters + remainingLegsMeters);
    const routeTotalDist = Math.max(routeRemainingMeters, this.routeTotalDistanceMeters || routeRemainingMeters || 1);
    const routeProgressPct = Math.max(
      0,
      Math.min(100, Math.round((1 - routeRemainingMeters / routeTotalDist) * 100))
    );
    const catCruiseMs = getCategoryCruiseMs(this.cachedAdvice.roadCategory ?? 'nh_4lane');
    const liveCruiseMs =
      Math.abs(s.speedKmh) > 15
        ? Math.max(8, Math.min(28, (Math.abs(s.speedKmh) / 3.6) * 0.62 + catCruiseMs * 0.38))
        : catCruiseMs;
    const dynamicEtaSec = Math.max(
      1,
      Math.round(currentLegRemMeters / liveCruiseMs + remainingLegsEtaSec)
    );

    this.onTelemetryCallback({
      speedKmh: Math.round(Math.abs(s.speedKmh)),
      rpm: Math.round(s.rpm),
      airPressure: Math.round(s.airPressure),
      airPressurePrimary: Math.round(s.airPressurePrimary),
      airPressureSecondary: Math.round(s.airPressureSecondary),
      fuelPct: Math.round(s.fuelPct),
      engineTempC: Math.round(s.engineTempC),
      engineRunning: s.engineRunning,
      fatiguePct: Math.round(s.fatiguePct),
      healthPct: Math.round(s.healthPct),
      dirtinessPct: Math.round(s.dirtinessPct),
      ticketsIssued: this.ticketsIssued,
      radioStationId: this.radioStationId,
      seatOffsetY: this.seatOffsetY,
      mirrorWide: this.mirrorWide,
      announcementText: this.announcementText,
      gear: gearStr,
      currentStopName: activeStop.nameEn,
      currentStopTamil: activeStop.nameTa,
      passengerGroup: activeStop.passengerGroup,
      nextStopDistanceMeters: Math.round(currentLegRemMeters),
      isAtStop,
      canOpenDoors: isAtStop && Math.abs(s.speedKmh) <= 3,
      doorsOpen: s.doorOpen,
      parkingBrake: s.parkingBrake,
      clutchPressed: s.clutchPressed,
      manualGearbox: s.manualGearbox,
      passengersBoarded: this.passengersBoardedTotal,
      passengersOnboard: s.passengersOnboard,
      totalMassKg: Math.round(s.totalMassKg),
      totalPassengers: this.totalPassengersTarget,
      totalEarnings: this.totalEarnings,
      fuelSpentTrip: this.fuelSpentTrip,
      tollsPaidTrip: this.tollsPaidTrip,
      passengerSatisfaction: Math.round(this.satisfaction),
      timeRemaining: Math.max(0, Math.round(this.routeTimeLeft)),
      routeCompleted: this.routeCompleted,
      missionFailed: this.missionFailed,
      activeRoute: this.activeRoute,
      cameraMode: this.cameraMode,
      specialCameraView: this.specialCameraView,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      targetWeather: this.targetWeather,
      weatherBlend: Number(this.weatherBlend.toFixed(2)),
      rainIntensity: Number(this.rainIntensity.toFixed(2)),
      mistIntensity: Number(this.mistIntensity.toFixed(2)),
      roadWetness: Number(this.roadWetness.toFixed(2)),
      windshieldOcclusion: Number(s.windshieldOcclusion.toFixed(2)),
      wiperSweepPhase: Number(s.wiperSweepPhase.toFixed(3)),
      dynamicWeatherEnabled: this.dynamicWeatherEnabled,
      engineOverheat: s.engineOverheat,
      lowAirPressure: s.lowAirPressure,
      gripFactor: s.gripFactor,
      isDrifting: s.isDrifting,
      isBraking: s.isBraking,
      steerAngle: Number(s.steerAngle.toFixed(4)),
      leftIndicator: s.leftIndicator,
      rightIndicator: s.rightIndicator,
      hazardLights: s.hazardLights,
      wipersOn: wipersActive,
      cruiseSpeed: s.cruiseControlSpeed,
      headlightsOn: this.headlightsOn,
      parkingLightsOn: this.parkingLightsOn,
      highBeam: this.highBeam,
      activeHornId: this.activeHornId,
      livery: this.currentLivery,
      busX: s.x,
      busZ: s.z,
      busHeading: s.heading,
      nextStopX: activeStop.x,
      nextStopZ: activeStop.z,
      nextManeuver: this.cachedAdvice.maneuver,
      maneuverDistance: this.cachedAdvice.distanceMeters,
      nextRoadName: this.cachedAdvice.nextRoadName,
      routePolyline: this.cachedAdvice.waypoints,
      trafficDots: activeTraffic.map((v) => ({ x: v.x, z: v.z })),
      convoyPeers: [
        ...this.convoyPeers.map((p) => ({
          peerId: p.peerId,
          driverName: p.driverName,
          x: p.x,
          z: p.z,
          speedKmh: p.speedKmh,
        })),
        ...this.aiRouteConvoy.map((c) => ({
          peerId: c.id,
          driverName: `${c.serviceCode} (${c.intervalLabel})`,
          x: c.x,
          z: c.z,
          speedKmh: c.speedKmh,
        })),
      ],
      isWrongWay,
      isSpeeding,
      zoneSpeedLimitKmh: zoneLimit,
      upcomingSignal: this.cachedAdvice.upcomingSignal,
      upcomingSignalDistance: this.cachedAdvice.upcomingSignalDistance,
      ruleAlert: this.ruleAlert,
      nearFacilityPrompt: this.nearFacilityPrompt,
      gameMode: this.gameMode,
      speedUnit: this.speedUnit,
      estimatedArrivalSec: dynamicEtaSec,
      totalDistanceTraveledM: Math.round(this.distanceTraveledMeters),
      isReplaying: this.isReplaying,
      replayPaused: this.replayPaused,
      replayProgressPct: replayPct,
      replayFrameCount: this.replayFrames.length,
      replaySpeedMult: this.replaySpeedMult,
      collisionsCountTrip: this.collisionCountTrip,
      brakeTempC: Math.round(s.brakeTempC),
      brakeFadeFactor: Number(s.brakeFadeFactor.toFixed(2)),
      isStalled: s.isStalled,
      surfaceType: s.surfaceType,
      surfaceLabel: s.surfaceLabel,
      turboBoostBar: Number(s.turboBoostBar.toFixed(2)),
      retarderOn: s.retarderOn,
      retarderActive: s.retarderActive,
      mirrorPeek: this.mirrorPeek,
      dayNightCycleSpeed: this.dayNightCycleSpeed,
      wiperSpeed: s.wiperSpeed,
      odometerKm: Number(s.odometerKm.toFixed(1)),
      tripKm: Number(s.tripKm.toFixed(1)),
      batteryVolts: Number(s.batteryVolts.toFixed(1)),
      oilPressureBar: Number(s.oilPressureBar.toFixed(1)),
      absActive: s.absActive,
      seatbeltOn: s.seatbeltOn,
      checkEngine: s.checkEngine,
      cabinLightOn: this.cabinLightOn,
      dashBrightness: this.dashBrightness,
      mirrorYawOffset: this.mirrorYawOffset,
      mirrorPitchOffset: this.mirrorPitchOffset,
      cockpitVariantLabel: getCockpitVariantProfile(this.currentLivery).label,
      highwayCode: this.cachedAdvice.highwayCode ?? 'TN',
      roadCategory: this.cachedAdvice.roadCategory ?? 'nh_4lane',
      noOvertaking: Boolean(this.cachedAdvice.noOvertaking),
      nextTownName: this.cachedAdvice.nextTownName ?? activeStop.nameEn,
      nextTownDistanceMeters: this.cachedAdvice.nextTownDistanceMeters ?? Math.round(currentLegRemMeters),
      upcomingJunctionName: this.cachedAdvice.upcomingJunctionName ?? this.cachedAdvice.nextRoadName,
      routeTotalDistanceMeters: routeTotalDist,
      routeRemainingMeters,
      routeProgressPct,
      boardingProgress: this.isBoardingActive
        ? {
            current: this.boardingDoneCount,
            target: this.boardingTargetCount,
            boardedFare: this.boardingFareAccum,
          }
        : null,
      refuelCostEstimate: calculateRefuelEstimate(
        s.fuelPct,
        this.nearFacilityPrompt?.type === 'petrol' ||
          Boolean(this.lastTerminalOps?.isInTerminalZone && this.lastTerminalOps?.hasFuelBay)
      ).cost,
      repairCostEstimate:
        this.lastTerminalOps?.isInTerminalZone && this.lastTerminalOps?.hasMaintenanceBay
          ? Math.round(calculateRepairCost(s.healthPct) * 0.75)
          : calculateRepairCost(s.healthPct),
      vehicleCondition: this.physics.condition,
      latestCrashReport: this.latestCrashReport,
      damageInspectionMode: this.damageInspectionActive,
      terminalOps: this.lastTerminalOps,
      seatedPassengers: Math.min(this.getBusCapacityStats().seatCap, s.passengersOnboard),
      standingPassengers: this.getBusCapacityStats().allowsStanding
        ? Math.max(0, s.passengersOnboard - this.getBusCapacityStats().seatCap)
        : 0,
      seatCapacity: this.getBusCapacityStats().seatCap,
      passengerDestinations: Array.from(this.passengerManifest.entries()).map(([stopName, count]) => ({
        stopName,
        count,
      })),
      luggageOpen: this.luggageOpen,
      hasLuggageBays: Boolean(this.busModel.hasLuggageBays?.()),
      ambientTempC: s.ambientTempC,
      railGateClosed: this.railGateClosed,
      preTripState: this.preTripState,
      controlRoomCall: this.controlRoom.activeCall,
      controlRoomLogs: this.controlRoom.logs,
      controlRoomUnread: this.controlRoom.unreadCount,
      gpsRecalculating: this.gpsRecalculating,
      routeDeviationM: this.routeDeviationM,
      hospitalDiversionTarget: this.medicalEmergency?.active
        ? {
            name: this.medicalEmergency.hospitalName,
            x: this.medicalEmergency.hospitalX,
            z: this.medicalEmergency.hospitalZ,
          }
        : null,
      luggageManifest: this.luggageManifest,
      breakRequest: this.breakRequest,
      blindSpotLeft: this.blindSpotLeft,
      blindSpotRight: this.blindSpotRight,
      blindSpotWarning: this.blindSpotWarning,
      waterDepthCm: s.waterDepthCm,
      replayCameraMode: this.replayCameraMode,
      replayIncidents: this.replayIncidents,
      parkingAssist: this.parkingAssist,
      breakdownState: this.breakdownState,
      season: this.season,
      festival: this.festival,
      scheduleStatus: (() => {
        const expectedRem = Math.round(
          Math.max(
            0,
            this.activeRoute.targetSeconds * (routeRemainingMeters / Math.max(1, routeTotalDist))
          )
        );
        const deltaSec = Math.round(
          this.routeTimeLeft + this.crossingGraceSec + this.scheduleGraceSec - expectedRem
        );
        return {
          status: deltaSec >= 25 ? 'EARLY' : deltaSec <= -25 ? 'DELAYED' : 'ON TIME',
          deltaSec,
          scheduledStopLabel: activeStop.nameEn,
          crossingGraceSec: Math.round(this.crossingGraceSec),
        };
      })(),
      vehicleDocuments: this.vehicleDocuments,
      cabinComfort: this.cabinComfort,
      wildlifeAlert: this.wildlifeState,
      aiRouteConvoy: this.aiRouteConvoy,
      dynamicPotholeCount: this.dynamicPotholes.length,
      reputationDelta: Number(this.reputationDelta.toFixed(2)),
      structureLabel: s.structureLabel || undefined,
      overheadClearanceM: s.overheadClearanceM < 50 ? s.overheadClearanceM : undefined,
      inTunnel: s.inTunnelFactor > 0.3,
      underBridge: s.underBridgeFactor > 0.2,
      perfStats: {
        fps: Math.round(this.emaFps),
        frameTimeMs: Number(this.emaFrameMs.toFixed(1)),
        drawCalls: this.renderer?.info.render.calls ?? 0,
        triangles: this.renderer?.info.render.triangles ?? 0,
        activeChunks: this.cityEnvironment.getActiveChunkCount(),
        activeTraffic: activeTraffic.length,
        memoryMb,
        pixelRatio: Number(this.currentPixelRatio.toFixed(2)),
        qualityLevel: this.currentQuality,
      },
    });
  }

  private syncConvoyMeshes() {
    const s = this.physics.state;
    const combinedPeers: Array<{ peerId: string; liveryId: string; x: number; z: number; heading: number }> = [
      ...this.convoyPeers.map((p) => ({
        peerId: p.peerId,
        liveryId: p.liveryId,
        x: p.x,
        z: p.z,
        heading: p.heading,
      })),
      ...this.aiRouteConvoy
        .filter((c) => Math.hypot(c.x - s.x, c.z - s.z) < 480)
        .map((c) => ({
          peerId: c.id,
          liveryId: c.positionRelation === 'ahead' ? 'tnstc_express' : 'setc_ultradeluxe',
          x: c.x,
          z: c.z,
          heading: c.heading,
        })),
    ];

    const activeIds = new Set(combinedPeers.map((p) => p.peerId));
    this.convoyMeshes.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        this.convoyMeshes.delete(id);
      }
    });

    combinedPeers.forEach((peer) => {
      let entry = this.convoyMeshes.get(peer.peerId);
      if (!entry) {
        const liv = BUS_LIVERIES.find((l) => l.id === peer.liveryId) || BUS_LIVERIES[4];
        const built = createAiBus(liv.bodyColorHex, liv.stripeColorHex);
        this.scene.add(built.group);
        entry = { group: built.group, liveryId: peer.liveryId };
        this.convoyMeshes.set(peer.peerId, entry);
      }
      entry.group.position.set(
        peer.x - this.renderOriginX,
        getTerrainHeight(peer.x, peer.z),
        peer.z - this.renderOriginZ
      );
      entry.group.rotation.y = peer.heading;
    });
  }

  private updateCamera(dt: number) {
    const s = this.physics.state;
    const rx = s.x - this.renderOriginX;
    const rz = s.z - this.renderOriginZ;
    const forwardX = Math.sin(s.heading);
    const forwardZ = Math.cos(s.heading);
    const cosH = Math.cos(s.heading);
    const sinH = Math.sin(s.heading);
    const speedRatio = Math.min(Math.abs(s.speedKmh) / 85, 1);

    const isCabinSpecial =
      this.specialCameraView === 'cabin' ||
      this.specialCameraView === 'cabin_front' ||
      this.specialCameraView === 'cabin_rear';
    const isInteriorCam =
      !this.damageInspectionActive &&
      (isCabinSpecial || this.cameraMode === 0 || this.cameraMode === 1);
    const baseFov =
      isCabinSpecial
        ? (this.cockpitFov ?? 72) - 2
        : this.cameraMode === 0
        ? (this.cockpitFov ?? 72) + (this.mirrorWide ? 6 : 0)
        : this.cameraMode === 1
        ? Math.max(48, (this.cockpitFov ?? 72) - 14)
        : this.cameraMode === 2
        ? 64
        : this.cameraMode === 5 || this.cameraMode === 6
        ? 64
        : 58 + speedRatio * 9;
    // Hor+ aspect-ratio compensation keeps mirrors, cockpit, and road unclipped across portrait, 4:3 tablets, and 20:9 phones
    const aspect = this.camera.aspect || 16 / 9;
    const targetFov = computeAspectCompensatedFov(
      baseFov,
      aspect,
      this.cockpitFov ?? 72,
      isInteriorCam
    );
    const chaseDistScale = computeChaseDistanceAspectScale(aspect);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.isReplaying) {
      if (this.replayCameraMode === 'dashcam') {
        const localX = -0.32;
        const localZ = 3.85;
        const camX = rx + localX * cosH + localZ * sinH;
        const camZ = rz - localX * sinH + localZ * cosH;
        this.camera.position.set(camX, s.y + 2.38, camZ);
        this.camera.lookAt(camX + forwardX * 28, s.y + 1.65, camZ + forwardZ * 28);
        return;
      }
      if (this.replayCameraMode === 'wheel') {
        const localX = 2.05;
        const localZ = -1.65;
        const camX = rx + localX * cosH + localZ * sinH;
        const camZ = rz - localX * sinH + localZ * cosH;
        this.camera.position.set(camX, s.y + 0.72, camZ);
        this.camera.lookAt(rx + 1.15 * cosH + 3.8 * sinH, s.y + 0.6, rz - 1.15 * sinH + 3.8 * cosH);
        return;
      }
      if (this.replayCameraMode === 'overhead') {
        this.camera.position.set(rx - forwardX * 4, s.y + 22, rz - forwardZ * 4);
        this.camera.lookAt(rx + forwardX * 4, s.y + 0.8, rz + forwardZ * 4);
        return;
      }
      // 'chase' angle
      const replayChaseDist = 14.2 * chaseDistScale;
      const camX = rx - forwardX * replayChaseDist;
      const camZ = rz - forwardZ * replayChaseDist;
      this.camera.position.set(camX, s.y + 4.8 * (chaseDistScale > 1.1 ? 1.08 : 1.0), camZ);
      this.camera.lookAt(rx + forwardX * 4, s.y + 1.9, rz + forwardZ * 4);
      return;
    }

    if (this.damageInspectionActive) {
      const orbitHeading = s.heading + this.inspectionOrbitAngle;
      const radius = this.inspectionOrbitZoom;
      const horiz = Math.cos(this.inspectionOrbitPitch) * radius;
      const elev = Math.max(1.0, Math.sin(this.inspectionOrbitPitch) * radius + 1.35);
      this.camera.position.set(
        rx + Math.sin(orbitHeading) * horiz,
        s.y + elev,
        rz + Math.cos(orbitHeading) * horiz
      );
      this.camera.lookAt(rx, s.y + 1.45, rz);
      return;
    }

    if (this.specialCameraView === 'cabin') {
      const localX = 0.0;
      const localZ = 1.85;
      const camX = rx + localX * cosH + localZ * sinH;
      const camZ = rz - localX * sinH + localZ * cosH;
      const eyeY = s.y + Math.max(1.42, Math.min(2.66, 2.24 + s.suspensionBounce * 0.45));
      const lookHeading = s.heading + Math.PI + Math.max(-1.8, Math.min(1.8, this.cameraYawOffset * 0.85));
      const lookY = Math.max(s.y + 1.15, Math.min(s.y + 2.72, eyeY - 0.34 + this.cameraPitchOffset * 3.6));
      this.camera.position.set(camX, eyeY, camZ);
      this.camera.lookAt(
        camX + Math.sin(lookHeading) * 8.5,
        lookY,
        camZ + Math.cos(lookHeading) * 8.5
      );
      return;
    } else if (this.specialCameraView === 'cabin_front') {
      const localX = 0.22;
      const localZ = 2.48;
      const camX = rx + localX * cosH + localZ * sinH;
      const camZ = rz - localX * sinH + localZ * cosH;
      const eyeY = s.y + Math.max(1.42, Math.min(2.66, 2.18 + s.suspensionBounce * 0.45));
      const lookHeading = s.heading + Math.max(-2.0, Math.min(2.0, this.cameraYawOffset * 0.9));
      const lookY = Math.max(s.y + 0.95, Math.min(s.y + 2.75, eyeY - 0.52 + this.cameraPitchOffset * 4.0));
      this.camera.position.set(camX, eyeY, camZ);
      this.camera.lookAt(
        camX + Math.sin(lookHeading) * 9.0,
        lookY,
        camZ + Math.cos(lookHeading) * 9.0
      );
      return;
    } else if (this.specialCameraView === 'cabin_rear') {
      const localX = 0.0;
      const localZ = -3.55;
      const camX = rx + localX * cosH + localZ * sinH;
      const camZ = rz - localX * sinH + localZ * cosH;
      const eyeY = s.y + Math.max(1.45, Math.min(2.66, 2.20 + s.suspensionBounce * 0.45));
      const lookHeading = s.heading + Math.max(-1.6, Math.min(1.6, this.cameraYawOffset * 0.8));
      const lookY = Math.max(s.y + 1.05, Math.min(s.y + 2.72, eyeY - 0.32 + this.cameraPitchOffset * 3.6));
      this.camera.position.set(camX, eyeY, camZ);
      this.camera.lookAt(
        camX + Math.sin(lookHeading) * 10.5,
        lookY,
        camZ + Math.cos(lookHeading) * 10.5
      );
      return;
    } else if (this.specialCameraView === 'wheel') {
      const localX = 1.98;
      const localZ = -1.65;
      const camX = rx + localX * cosH + localZ * sinH;
      const camZ = rz - localX * sinH + localZ * cosH;
      const lookX = 1.28 + this.cameraYawOffset * 1.4;
      const lookZ = 3.15;
      this.camera.position.set(camX, s.y + 0.68, camZ);
      this.camera.lookAt(
        rx + lookX * cosH + lookZ * sinH,
        s.y + 0.56 + this.cameraPitchOffset * 2.2,
        rz - lookX * sinH + lookZ * cosH
      );
      return;
    } else if (this.specialCameraView === 'reverse') {
      const localX = 0.0;
      const localZ = -5.68;
      const camX = rx + localX * cosH + localZ * sinH;
      const camZ = rz - localX * sinH + localZ * cosH;
      const lookX = this.cameraYawOffset * 6;
      const lookZ = -22;
      this.camera.position.set(camX, s.y + 2.68, camZ);
      this.camera.lookAt(
        rx + lookX * cosH + lookZ * sinH,
        s.y + 0.42 + this.cameraPitchOffset * 5,
        rz - lookX * sinH + lookZ * cosH
      );
      return;
    } else if (this.specialCameraView === 'cinematic') {
      this.cinematicAngle += dt * 0.28;
      const camDist = (15.2 + speedRatio * 2.2) * chaseDistScale;
      const orbitHeading = s.heading + 0.42 + Math.sin(this.cinematicAngle) * 0.48 + this.cameraYawOffset;
      const orbX = Math.sin(orbitHeading);
      const orbZ = Math.cos(orbitHeading);
      const targetCamX = rx - orbX * camDist;
      const targetCamZ = rz - orbZ * camDist;
      const targetCamY = s.y + Math.max(2.1, 4.1 + Math.cos(this.cinematicAngle * 0.7) * 0.9 - this.cameraPitchOffset * 3.0);
      this._camCurrent.x = THREE.MathUtils.damp(this._camCurrent.x, targetCamX, 5.5, dt);
      this._camCurrent.y = THREE.MathUtils.damp(this._camCurrent.y, targetCamY, 5.5, dt);
      this._camCurrent.z = THREE.MathUtils.damp(this._camCurrent.z, targetCamZ, 5.5, dt);
      this.camera.position.copy(this._camCurrent);
      this._camLookAt.set(rx + forwardX * 2.4, s.y + 1.85, rz + forwardZ * 2.4);
      this.camera.lookAt(this._camLookAt);
      return;
    }

    if (this.cameraMode === 0) {
      // 0: Driver Cockpit View (1st-person RHD eye behind steering wheel & live gauges, clamped against headrest/roof/partition)
      const localX = -0.66;
      const localZ = Math.max(3.16, Math.min(3.55, 3.28 - this.cockpitCamDistance));
      const cabinX = rx + localX * cosH + localZ * sinH;
      const cabinZ = rz - localX * sinH + localZ * cosH;
      const lookHeading = s.heading + s.steerAngle * 0.35 + Math.max(-1.65, Math.min(1.65, this.cameraYawOffset));
      const clampedEyeOffset = Math.max(1.86, Math.min(2.54, 2.06 + this.seatOffsetY + this.cockpitCamHeight));
      const eyeY = s.y + clampedEyeOffset + s.suspensionBounce * 0.6;
      this.camera.position.set(cabinX, eyeY, cabinZ);
      this.camera.lookAt(
        cabinX + Math.sin(lookHeading) * 26,
        eyeY - 3.35 + this.cameraPitchOffset * 8 - (s.pitchTilt - s.terrainPitch) * 14,
        cabinZ + Math.cos(lookHeading) * 26
      );
    } else if (this.cameraMode === 1) {
      // 1: Dashboard Close-up (Unobstructed focused view of Ashok Leyland analog dials, switches & wheel)
      const localX = -0.66;
      const localZ = Math.max(3.32, Math.min(3.64, 3.46 - this.cockpitCamDistance * 0.5));
      const dashX = rx + localX * cosH + localZ * sinH;
      const dashZ = rz - localX * sinH + localZ * cosH;
      const lookHeading = s.heading + Math.max(-1.1, Math.min(1.1, this.cameraYawOffset * 0.45));
      const clampedDashEye = Math.max(1.76, Math.min(2.42, 1.90 + this.seatOffsetY * 0.6 + this.cockpitCamHeight * 0.5));
      const eyeY = s.y + clampedDashEye;
      this.camera.position.set(dashX, eyeY, dashZ);
      this.camera.lookAt(
        dashX + Math.sin(lookHeading) * 16,
        eyeY - 3.6 + this.cameraPitchOffset * 5 - (s.pitchTilt - s.terrainPitch) * 10,
        dashZ + Math.cos(lookHeading) * 16
      );
    } else if (this.cameraMode === 2) {
      // 2: Front Windshield Camera (Unobstructed forward road vista ahead of windshield)
      const frontX = rx + forwardX * 4.92;
      const frontZ = rz + forwardZ * 4.92;
      const lookH = s.heading + this.cameraYawOffset * 0.4;
      this.camera.position.set(frontX, s.y + 2.02, frontZ);
      this.camera.lookAt(
        frontX + Math.sin(lookH) * 32,
        s.y + 1.65 + this.cameraPitchOffset * 6 - (s.pitchTilt - s.terrainPitch) * 18,
        frontZ + Math.cos(lookH) * 32
      );
    } else if (this.cameraMode === 3) {
      // 3: Exterior Front (Shows front grille, LED board, headlamps & headlights beam ahead)
      const frontOrbitH = s.heading + 0.28 + this.cameraYawOffset;
      const radius = 11.4 * chaseDistScale;
      this.camera.position.set(
        rx + Math.sin(frontOrbitH) * radius,
        s.y + 3.05 - this.cameraPitchOffset * 2.5,
        rz + Math.cos(frontOrbitH) * radius
      );
      this.camera.lookAt(rx, s.y + 1.55, rz);
    } else if (this.cameraMode === 4) {
      // 4: Exterior Rear Chase Cam (Smooth frame-rate-independent damped follow camera)
      const camDist = (13.5 + speedRatio * 1.25) * chaseDistScale;
      const orbitHeading = s.heading + this.cameraYawOffset;
      const orbX = Math.sin(orbitHeading);
      const orbZ = Math.cos(orbitHeading);
      const targetCamX = rx - orbX * camDist;
      const targetCamZ = rz - orbZ * camDist;
      const targetCamY = s.y + Math.max(1.8, 4.75 * (chaseDistScale > 1.1 ? 1.06 : 1.0) - this.cameraPitchOffset * 3.5);

      this._camCurrent.x = THREE.MathUtils.damp(this._camCurrent.x, targetCamX, 8.5, dt);
      this._camCurrent.y = THREE.MathUtils.damp(this._camCurrent.y, targetCamY, 8.5, dt);
      this._camCurrent.z = THREE.MathUtils.damp(this._camCurrent.z, targetCamZ, 8.5, dt);

      this.camera.position.copy(this._camCurrent);
      this._camLookAt.set(
        rx + forwardX * 4.5 + cosH * s.steerAngle * 1.35,
        s.y + 2.15 - (s.pitchTilt - s.terrainPitch) * 2.5,
        rz + forwardZ * 4.5 - sinH * s.steerAngle * 1.35
      );
      this.camera.lookAt(this._camLookAt);
    } else if (this.cameraMode === 5) {
      // 5: Left-Side Cam (Kerbside +X door/curb clearance view looking back along flank)
      const localX = 1.72;
      const localZ = 3.15;
      const camX = rx + localX * cosH + localZ * sinH;
      const camZ = rz - localX * sinH + localZ * cosH;
      const lookX = 1.25 + this.cameraYawOffset * 2.5;
      const lookZ = -8.5;
      this.camera.position.set(camX, s.y + 2.18, camZ);
      this.camera.lookAt(
        rx + lookX * cosH + lookZ * sinH,
        s.y + 1.05 + this.cameraPitchOffset * 3,
        rz - lookX * sinH + lookZ * cosH
      );
    } else if (this.cameraMode === 6) {
      // 6: Right-Side Cam (Driver -X flank & overtaking lane clearance view)
      const localX = -1.72;
      const localZ = 3.15;
      const camX = rx + localX * cosH + localZ * sinH;
      const camZ = rz - localX * sinH + localZ * cosH;
      const lookX = -1.25 + this.cameraYawOffset * 2.5;
      const lookZ = -8.5;
      this.camera.position.set(camX, s.y + 2.18, camZ);
      this.camera.lookAt(
        rx + lookX * cosH + lookZ * sinH,
        s.y + 1.05 + this.cameraPitchOffset * 3,
        rz - lookX * sinH + lookZ * cosH
      );
    } else {
      // 7: Free Camera (Full 360-degree touch/drag orbit around the bus)
      const orbitHeading = s.heading + Math.PI + this.cameraYawOffset;
      const pitch = Math.max(-0.1, Math.min(0.68, 0.22 - this.cameraPitchOffset));
      const radius = 14.2 * chaseDistScale;
      const horiz = Math.cos(pitch) * radius;
      const elev = Math.max(1.2, Math.sin(pitch) * radius + 1.5);
      this.camera.position.set(
        rx + Math.sin(orbitHeading) * horiz,
        s.y + elev,
        rz + Math.cos(orbitHeading) * horiz
      );
      this.camera.lookAt(rx, s.y + 1.65, rz);
    }

    if (this.crashCamTimer > 0) {
      this.crashCamTimer = Math.max(0, this.crashCamTimer - dt);
      if (this.cinematicCrashCamEnabled && this.cameraMode !== 0 && this.cameraMode !== 1) {
        const angle = s.heading + Math.PI * 0.35;
        this.camera.position.set(rx + Math.sin(angle) * 11.2, s.y + 3.4, rz + Math.cos(angle) * 11.2);
        this.camera.lookAt(rx + forwardX * 1.5, s.y + 1.6, rz + forwardZ * 1.5);
      }
    }

    if (this.crashShakeTimer > 0) {
      this.crashShakeTimer = Math.max(0, this.crashShakeTimer - dt);
      const decay = this.crashShakeTimer / 0.45;
      const mag = this.crashShakeMag * decay;
      this.camera.position.x += (Math.random() - 0.5) * mag;
      this.camera.position.y += (Math.random() - 0.5) * mag * 0.7;
      this.camera.position.z += (Math.random() - 0.5) * mag;
    }
  }

  private handleCrashOutcome(outcome: LocalizedCollisionOutcome, isPedestrian: boolean = false) {
    if (!outcome.applied || !outcome.report) return;
    const r = outcome.report;
    this.collisionCountTrip += 1;
    const satDrop =
      r.severity === 'critical' ? 16 : r.severity === 'severe' ? 11 : r.severity === 'moderate' ? 7 : 4;
    this.satisfaction = Math.max(0, this.satisfaction - satDrop);
    this.latestCrashReport = r;

    this.crashShakeTimer = r.severity === 'critical' ? 0.55 : r.severity === 'severe' ? 0.42 : 0.25;
    this.crashShakeMag = r.severity === 'critical' ? 0.48 : r.severity === 'severe' ? 0.32 : 0.16;
    if (this.cinematicCrashCamEnabled && (r.severity === 'severe' || r.severity === 'critical')) {
      this.crashCamTimer = 0.78;
      this.crashSlowMoTimer = this.crashSlowMoDuration;
    }

    if (this.particleEffectsEnabled) {
      const hitX = outcome.sparksWorld?.x ?? this.physics.state.x;
      const hitZ = outcome.sparksWorld?.z ?? this.physics.state.z;
      this.spawnImpactParticles(hitX, hitZ, r.severity, outcome.shatterGlass);
    }

    const alertMsg = isPedestrian
      ? 'PEDESTRIAN COLLISION! FINE & SAFETY PENALTY'
      : `${r.severity.toUpperCase()} ${r.direction.toUpperCase()} IMPACT (${r.collisionType.toUpperCase()})`;
    this.recordReplayIncident(
      isPedestrian ? 'Pedestrian Incident' : `${r.severity} ${r.collisionType} Impact`,
      r.severity === 'critical' || r.severity === 'severe' ? 'critical' : 'warning'
    );
    this.reputationDelta -= r.severity === 'critical' ? 0.35 : r.severity === 'severe' ? 0.22 : 0.1;
    this.triggerRuleAlert(alertMsg, r.penaltyFine, true);
    this.busModel.applyDamageVisuals?.(this.physics.condition);
    this.forceTelemetryFlush = true;
  }

  private spawnImpactParticles(
    wx: number,
    wz: number,
    severity: 'minor' | 'moderate' | 'severe' | 'critical',
    shatterGlass: boolean
  ) {
    const wy = getTerrainHeight(wx, wz) + 1.05;
    const rx = wx - this.renderOriginX;
    const rz = wz - this.renderOriginZ;
    const sparkTotal = severity === 'critical' ? 32 : severity === 'severe' ? 22 : 12;
    let spawned = 0;
    for (let i = 0; i < this.sparkCount && spawned < sparkTotal; i++) {
      if (this.sparkLives[i] <= 0) {
        this.sparkLives[i] = 0.35 + Math.random() * 0.32;
        this.sparkPositions[i * 3 + 0] = rx + (Math.random() - 0.5) * 0.6;
        this.sparkPositions[i * 3 + 1] = wy + (Math.random() - 0.4) * 0.4;
        this.sparkPositions[i * 3 + 2] = rz + (Math.random() - 0.5) * 0.6;
        this.sparkVelocities[i * 3 + 0] = (Math.random() - 0.5) * 11;
        this.sparkVelocities[i * 3 + 1] = 2.5 + Math.random() * 6.5;
        this.sparkVelocities[i * 3 + 2] = (Math.random() - 0.5) * 11;
        spawned++;
      }
    }

    if (shatterGlass) {
      let glassSpawned = 0;
      for (let i = 0; i < this.shardCount && glassSpawned < 22; i++) {
        if (this.shardLives[i] <= 0) {
          this.shardLives[i] = 0.5 + Math.random() * 0.35;
          this.shardPositions[i * 3 + 0] = rx + (Math.random() - 0.5) * 1.1;
          this.shardPositions[i * 3 + 1] = wy + 0.8 + Math.random() * 0.5;
          this.shardPositions[i * 3 + 2] = rz + (Math.random() - 0.5) * 1.1;
          this.shardVelocities[i * 3 + 0] = (Math.random() - 0.5) * 8.5;
          this.shardVelocities[i * 3 + 1] = 1.8 + Math.random() * 4.5;
          this.shardVelocities[i * 3 + 2] = (Math.random() - 0.5) * 8.5;
          glassSpawned++;
        }
      }
    }

    const dustTotal = severity === 'minor' ? 8 : 18;
    let dustSpawned = 0;
    for (let i = 0; i < this.dustCount && dustSpawned < dustTotal; i++) {
      if (this.dustLives[i] <= 0) {
        this.dustLives[i] = 0.65 + Math.random() * 0.5;
        this.dustPositions[i * 3 + 0] = rx + (Math.random() - 0.5) * 1.2;
        this.dustPositions[i * 3 + 1] = wy - 0.3 + Math.random() * 0.6;
        this.dustPositions[i * 3 + 2] = rz + (Math.random() - 0.5) * 1.2;
        this.dustVelocities[i * 3 + 0] = (Math.random() - 0.5) * 3.5;
        this.dustVelocities[i * 3 + 1] = 1.2 + Math.random() * 2.2;
        this.dustVelocities[i * 3 + 2] = (Math.random() - 0.5) * 3.5;
        dustSpawned++;
      }
    }
  }

  private updateCrashParticlesAndSkidMarks(dt: number) {
    // Pooled tyre skid decals during hard braking / wet drift / crash deceleration
    const s = this.physics.state;
    const hardSkid = s.isDrifting || (s.isBraking && Math.abs(s.speedKmh) > 20) || this.crashShakeTimer > 0.1;
    if (hardSkid) {
      this.skidSpawnTimer -= dt;
      if (this.skidSpawnTimer <= 0) {
        this.skidSpawnTimer = 0.08;
        const fx = Math.sin(s.heading);
        const fz = Math.cos(s.heading);
        const lx = Math.cos(s.heading);
        const lz = -Math.sin(s.heading);
        const rearX = s.x - fx * 2.5;
        const rearZ = s.z - fz * 2.5;
        for (const side of [-1.18, 1.18]) {
          const m = this.skidMeshes[this.skidCursor];
          this.skidCursor = (this.skidCursor + 1) % this.skidMeshes.length;
          const sx = rearX + lx * side;
          const sz = rearZ + lz * side;
          m.position.set(sx - this.renderOriginX, getTerrainHeight(sx, sz) + 0.045, sz - this.renderOriginZ);
          m.rotation.y = s.heading;
          m.visible = true;
        }
      }
    }

    if (!this.particleEffectsEnabled) {
      if (this.sparkPoints) this.sparkPoints.visible = false;
      if (this.shardPoints) this.shardPoints.visible = false;
      if (this.dustPoints) this.dustPoints.visible = false;
      return;
    }

    let anySpark = false;
    for (let i = 0; i < this.sparkCount; i++) {
      if (this.sparkLives[i] > 0) {
        anySpark = true;
        this.sparkLives[i] -= dt;
        this.sparkVelocities[i * 3 + 1] -= 16 * dt;
        this.sparkPositions[i * 3 + 0] += this.sparkVelocities[i * 3 + 0] * dt;
        this.sparkPositions[i * 3 + 1] += this.sparkVelocities[i * 3 + 1] * dt;
        this.sparkPositions[i * 3 + 2] += this.sparkVelocities[i * 3 + 2] * dt;
        if (this.sparkLives[i] <= 0) this.sparkPositions[i * 3 + 1] = -9999;
      }
    }
    this.sparkPoints.visible = anySpark;
    if (anySpark) this.sparkGeom.attributes.position.needsUpdate = true;

    let anyShard = false;
    for (let i = 0; i < this.shardCount; i++) {
      if (this.shardLives[i] > 0) {
        anyShard = true;
        this.shardLives[i] -= dt;
        this.shardVelocities[i * 3 + 1] -= 15 * dt;
        this.shardPositions[i * 3 + 0] += this.shardVelocities[i * 3 + 0] * dt;
        this.shardPositions[i * 3 + 1] += this.shardVelocities[i * 3 + 1] * dt;
        this.shardPositions[i * 3 + 2] += this.shardVelocities[i * 3 + 2] * dt;
        if (this.shardLives[i] <= 0) this.shardPositions[i * 3 + 1] = -9999;
      }
    }
    this.shardPoints.visible = anyShard;
    if (anyShard) this.shardGeom.attributes.position.needsUpdate = true;

    let anyDust = false;
    for (let i = 0; i < this.dustCount; i++) {
      if (this.dustLives[i] > 0) {
        anyDust = true;
        this.dustLives[i] -= dt;
        this.dustPositions[i * 3 + 0] += this.dustVelocities[i * 3 + 0] * dt;
        this.dustPositions[i * 3 + 1] += this.dustVelocities[i * 3 + 1] * dt;
        this.dustPositions[i * 3 + 2] += this.dustVelocities[i * 3 + 2] * dt;
        if (this.dustLives[i] <= 0) this.dustPositions[i * 3 + 1] = -9999;
      }
    }
    this.dustPoints.visible = anyDust;
    if (anyDust) this.dustGeom.attributes.position.needsUpdate = true;
  }

  public dispose() {
    this.isDisposed = true;
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    }
    if (this.orientationResizeTimer) {
      window.clearTimeout(this.orientationResizeTimer);
    }
    this.pendingTimeouts.forEach((id) => window.clearTimeout(id));
    this.pendingTimeouts.clear();
    this.resizeObserver?.disconnect();
    busAudio.stopHorn();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.handleOrientationResize);
    document.removeEventListener('fullscreenchange', this.handleOrientationResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.visualViewport?.removeEventListener('resize', this.onWindowResize);
    this.renderer?.domElement?.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer?.domElement?.removeEventListener('webglcontextrestored', this.handleContextRestored);

    const protectedTextures = new Set<THREE.Texture | undefined>([
      this.busLeftMirrorRT?.texture,
      this.busRightMirrorRT?.texture,
      this.interiorMirrorRT?.texture,
      this.envMapTexture ?? undefined,
    ]);
    const disposedTextures = new Set<THREE.Texture>();
    const disposedMaterials = new Set<THREE.Material>();
    const disposedGeoms = new Set<THREE.BufferGeometry>();

    const disposeObjectTree = (root?: THREE.Object3D) => {
      if (!root) return;
      root.traverse((obj) => {
        const meshObj = obj as THREE.Mesh;
        if (meshObj.geometry && !disposedGeoms.has(meshObj.geometry)) {
          disposedGeoms.add(meshObj.geometry);
          meshObj.geometry.dispose();
        }
        const mats = Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material];
        for (const mat of mats) {
          if (!mat || disposedMaterials.has(mat)) continue;
          disposedMaterials.add(mat);
          const m = mat as unknown as Record<string, unknown>;
          for (const key of ['map', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'normalMap', 'alphaMap']) {
            const tex = m[key] as THREE.Texture | undefined;
            if (tex && !protectedTextures.has(tex) && !disposedTextures.has(tex) && typeof tex.dispose === 'function') {
              disposedTextures.add(tex);
              tex.dispose();
            }
          }
          mat.dispose?.();
        }
      });
    };

    this.convoyMeshes.forEach((m) => {
      this.scene.remove(m.group);
      disposeObjectTree(m.group);
    });
    this.convoyMeshes.clear();

    disposeObjectTree(this.busModel?.busGroup);
    if (this.showcaseHeadlightConeGroup) {
      this.scene.remove(this.showcaseHeadlightConeGroup);
      disposeObjectTree(this.showcaseHeadlightConeGroup);
    }
    if (this.boardingPaxGroup) {
      this.scene.remove(this.boardingPaxGroup);
      disposeObjectTree(this.boardingPaxGroup);
      this.boardingPaxPool = [];
    }

    this.gpsGuideGeom?.dispose();
    this.gpsGuideMat?.dispose();
    this.chevGeom?.dispose();
    this.chevMat?.dispose();
    this.rainGeom?.dispose();
    this.rainMat?.dispose();
    this.sprayGeom?.dispose();
    this.sprayMat?.dispose();
    this.exhaustGeom?.dispose();
    this.exhaustMat?.dispose();
    this.sparkGeom?.dispose();
    this.sparkMat?.dispose();
    this.shardGeom?.dispose();
    this.shardMat?.dispose();
    this.dustGeom?.dispose();
    this.dustMat?.dispose();
    this.skidGeom?.dispose();
    this.skidMat?.dispose();
    this.busLeftMirrorRT?.dispose();
    this.busRightMirrorRT?.dispose();
    this.interiorMirrorRT?.dispose();
    this.envMapTexture?.dispose();
    this.scene.environment = null;

    this.cityEnvironment.dispose();
    this.trafficSystem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement?.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
