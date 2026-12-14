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
  VehicleConditionState,
  calculateRefuelEstimate,
  calculateRepairCost,
  calculateSelectiveRepairCost,
  calculateWashCost,
  getEffectiveRealism,
} from './gameStore';
import { TRAFFIC_SPEED_MULTS } from './trafficSystem';
import {
  BUS_LIVERIES,
  BUS_STOPS,
  BusStop,
  CAMERA_MODES,
  CURVED_ROADS,
  HIGHWAY_CORRIDORS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  ROUTES,
  TIME_OF_DAY_PRESETS,
  TRAFFIC_RULES,
  BusLivery,
  RouteDefinition,
  TimeOfDayId,
  WeatherId,
  getCorridorSamples,
  getNearestHighwayCorridor,
  getTerrainHeight,
} from './constants';
import { BusPhysics } from './busPhysics';
import { busAudio } from '../audio/busAudio';
import {
  FacilityPrompt,
  GameTelemetry,
  ReplayFrame,
  RuleAlertEvent,
  SpecialCameraView,
} from './gameEngine';
import { getCockpitVariantProfile } from './textures';
import {
  checkWrongWay,
  computeAmbientTempC,
  getDistanceFromRoutePolyline,
  getRailCrossingState,
  getSignalState,
  getZoneSpeedLimit,
  navigationGraph,
} from './navigationSystem';
import { ConvoyPeerTelemetry } from './convoySync';
import {
  BreakdownState,
  CabinComfortState,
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

interface SimpleTrafficVeh {
  x: number;
  z: number;
  type: 'auto' | 'car' | 'bike' | 'bus';
  speed: number;
  dir: 1 | -1;
  lane: 'vertical' | 'horizontal';
  color: string;
  corridorId?: string;
  corridorDist?: number;
  heading?: number;
}

/**
 * 2D Canvas Engine: Fallback engine for browsers/GPUs without hardware WebGL2.
 * Shares the full 4x4 Tamil Nadu highway network, physics, navigation, audio, and telemetry.
 */
export class CanvasEngine {
  private mount: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private frameId: number = 0;
  private lastTime: number = performance.now();
  private elapsedSec: number = 0;
  private resizeObserver?: ResizeObserver;
  private orientationResizeTimer: number = 0;
  private pendingTimeouts = new Set<number>();
  private viewW: number = 1280;
  private viewH: number = 720;
  private dpr: number = 1;

  private scheduleTimeout(fn: () => void, delayMs: number) {
    const id = window.setTimeout(() => {
      this.pendingTimeouts.delete(id);
      fn();
    }, delayMs);
    this.pendingTimeouts.add(id);
  }

  private physics: BusPhysics;
  private activeRoute: RouteDefinition = ROUTES[0];
  private currentStopIndex: number = 0;
  private currentLivery: BusLivery = BUS_LIVERIES[0];
  private activeCustomization?: BusCustomization;
  private cameraMode: number = 0;
  private specialCameraView: SpecialCameraView = 'none';
  private timeOfDay: TimeOfDayId = 'day';
  private weather: WeatherId = 'sunny';
  private fromWeather: WeatherId = 'sunny';
  private targetWeather: WeatherId = 'sunny';
  private weatherBlend: number = 1.0;
  private weatherHoldTimer: number = 46;
  private dynamicWeatherEnabled: boolean = true;
  private rainIntensity: number = 0;
  private mistIntensity: number = 0;
  private roadWetness: number = 0;
  private headlightsOn: boolean = false;
  private parkingLightsOn: boolean = false;
  private highBeam: boolean = false;
  private activeHornId: number = 0;

  private lightningTimer: number = 8;
  private lightningFlashDuration: number = 0;

  private passengersBoardedTotal = 0;
  private totalPassengersTarget = 18;
  private totalEarnings = 0;
  private fuelSpentTrip = 0;
  private tollsPaidTrip = 0;
  private lastTollPaidId = '';
  private lastPoliceCheckId = '';
  private lastSpeedCamId = '';
  private lastRailViolationId = '';
  private nearFacilityPrompt: FacilityPrompt | null = null;
  private railGateClosed = false;
  private passengerManifest: Map<string, number> = new Map();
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

  private ruleAlert: RuleAlertEvent | null = null;
  private ruleAlertTimer = 0;
  private ruleAlertSeq = 0;
  private wrongWayCooldown = 0;
  private speedFineCooldown = 0;
  private redLightCooldown = 0;
  private lastRedLightJunction = '';
  private ignitionReminderCooldown = 0;
  private driveLockReminderCooldown = 0;

  // Cab & Operations State
  private radioStationId = 1;
  private seatOffsetY = 0;
  private mirrorWide = false;
  private mirrorYawOffset = 0;
  private mirrorPitchOffset = 0;
  private cabinLightOn = false;
  private dashBrightness = 0.9;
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
  private preTripState: PreTripInspectionState = { status: 'pending', items: [], scorePct: 0 };
  private luggageManifest: LuggageManifestState = {
    smallCount: 4,
    mediumCount: 2,
    heavyCount: 1,
    totalWeightKg: 95,
    maxCapacityKg: 480,
    balance: 'balanced',
  };
  private breakRequest: PassengerBreakRequest | null = null;
  private breakSpawnTimer = 46;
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
  private equippedUpgradesCache: string[] = [];

  private gameMode: GameMode = 'career';
  private speedUnit: SpeedUnit = 'kmh';
  private controlScheme: ControlScheme = 'both';
  private fareBonusMult: number = 1.0;
  private distanceTraveledMeters: number = 0;
  private routeLegDistancesMeters: number[] = [];
  private routeTotalDistanceMeters: number = 1000;
  private collisionCountTrip: number = 0;
  private latestCrashReport: CrashReport | null = null;

  private traffic: SimpleTrafficVeh[] = [];
  private activeTrafficLimit: number = 18;
  private trafficSpeedMult: number = 1.0;
  private convoyPeers: ConvoyPeerTelemetry[] = [];
  private cameraYawOffset = 0;
  private cameraPitchOffset = 0;
  private mirrorPeek: 'left' | 'right' | null = null;
  private weatherCycleMult: number = 1.0;
  private dayNightCycleSpeed: DayNightCycleSpeedMode = 'slow';
  private dayNightProgressTimer: number = 0;
  private wasStalled: boolean = false;
  private brakeOverheatAlertCooldown: number = 0;
  private isPaused: boolean = true;
  private damageInspectionActive: boolean = false;
  private keysHeld: Record<string, boolean> = {};
  private mobileThrottleInput = 0;
  private mobileSteerInput = 0;
  private mobileBrakeInput: boolean | number = 0;
  private mobileClutchInput = false;
  private mobileHandbrakeInput = false;
  private emaFps = 60;
  private emaFrameMs = 16.6;
  private telemetryEmitAccum = 0;
  private currentQuality: 'low' | 'medium' | 'high' | 'ultra' = 'medium';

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
    ) => void
  ) {
    this.mount = mount;
    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.mount.appendChild(this.canvas);

    this.ctx = this.canvas.getContext('2d')!;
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

    const firstStopId = route.stops[0];
    const firstStop = BUS_STOPS.find((s) => s.id === firstStopId) || BUS_STOPS[0];
    this.physics.reset(firstStop.x, firstStop.z, firstStop.idealHeading);
    this.computeRouteLegDistances(route);
    this.resetOperationalSystemsForRoute(route);

    this.initTraffic();
    this.initControls();
    this.handleResize();
    this.startLoop();
  }

  private computeRouteLegDistances(route: RouteDefinition) {
    this.routeLegDistancesMeters = [];
    let total = 0;
    for (let i = 0; i < route.stops.length - 1; i++) {
      const a = BUS_STOPS.find((s) => s.id === route.stops[i]);
      const b = BUS_STOPS.find((s) => s.id === route.stops[i + 1]);
      if (!a || !b) {
        this.routeLegDistancesMeters.push(0);
        continue;
      }
      const advice = navigationGraph.computeAdvice(a.x, a.z, a.idealHeading, b, 0);
      const legLen =
        advice.totalDistanceMeters > 1
          ? advice.totalDistanceMeters
          : Math.hypot(b.x - a.x, b.z - a.z);
      this.routeLegDistancesMeters.push(legLen);
      total += legLen;
    }
    this.routeTotalDistanceMeters = Math.max(1, Math.round(total));
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
    if (paused) {
      this.keysHeld = {};
      this.mobileThrottleInput = 0;
      this.mobileSteerInput = 0;
      this.mobileBrakeInput = 0;
      this.mobileClutchInput = false;
      this.mobileHandbrakeInput = false;
      this.physics.setInputs(0, 0, false, undefined, false);
      busAudio.stopHorn();
      busAudio.cancelSpeech();
    } else if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => this.handleResize());
    }
  }

  public async preloadWorldAsync(onProgress?: (pct: number) => void): Promise<void> {
    if (onProgress) onProgress(1);
  }

  public setGameMode(mode: GameMode) {
    this.gameMode = mode;
  }

  public setShowcaseOrbit(_active: boolean, _heroMode: boolean = false) {}
  public setShowcaseAutoRotate(_enabled: boolean) {}
  public setShowcaseViewMode(_mode: 'exterior' | 'interior') {}
  public setShowcasePreset(
    _preset: 'front' | 'rear' | 'left' | 'right' | 'interior' | 'cockpit' | 'engine' | 'showroom_hero'
  ) {}
  public setShowcaseAtmosphere(_timeOfDay: TimeOfDayId, _weather: WeatherId) {}
  public adjustShowcaseOrbit(_dxNorm: number, _dyNorm: number, _zoomDelta: number = 0) {}

  public applySettings(settings: GameSettings, applyDefaultCamera: boolean = false) {
    this.speedUnit = settings.speedUnit;
    this.controlScheme = settings.controlScheme;
    if (applyDefaultCamera) {
      this.cameraMode = settings.defaultCamera;
    }
    this.currentQuality = settings.graphicsQuality ?? 'medium';
    this.dynamicWeatherEnabled = settings.dynamicWeatherEnabled ?? true;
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

    this.physics.setSteeringSensitivity(settings.steeringSensitivity);
    this.physics.setAutoReverse(settings.autoReverse);
    this.physics.setManualGearbox(!!settings.manualGearbox);
    this.physics.setSpeedLimiter80(settings.speedLimiter80 ?? true);
    busAudio.setMasterVolume(settings.masterVolume);
    busAudio.setMusicVolume(settings.musicVolume ?? 45);
    const densityMap: Record<TrafficDensity, number> = {
      off: 0,
      light: 9,
      normal: 18,
      heavy: 27,
      rush: 36,
    };
    this.season = settings.season ?? 'summer';
    this.festival = settings.festival ?? 'none';
    const festProf = FESTIVAL_PROFILES[this.festival];
    const baseDensity = densityMap[settings.trafficDensity ?? 'normal'];
    this.activeTrafficLimit = Math.min(
      this.traffic.length,
      Math.round(baseDensity * festProf.trafficDensityMult)
    );
    this.trafficSpeedMult = TRAFFIC_SPEED_MULTS[settings.trafficSpeed ?? 'normal'] ?? 1.0;
    const upgradeFareBonus = this.equippedUpgradesCache.includes('interior_comfort') ? 1.18 : 1.0;
    this.fareBonusMult = upgradeFareBonus * festProf.fareBonusMult;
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
  }

  private initTraffic() {
    // Seeded around Gandhipuram Coimbatore (-14400, -9900); dynamically recycles around bus in update()
    this.traffic = [
      { x: -14394.8, z: -9980, type: 'auto', speed: 10, dir: 1, lane: 'vertical', color: '#facc15' },
      { x: -14405.2, z: -9780, type: 'auto', speed: 12, dir: -1, lane: 'vertical', color: '#facc15' },
      { x: -14394.8, z: -9640, type: 'car', speed: 14, dir: 1, lane: 'vertical', color: '#ffffff' },
      { x: -14405.2, z: -10120, type: 'bus', speed: 13, dir: -1, lane: 'vertical', color: '#0284c7' },
      { x: -14394.8, z: -10260, type: 'bus', speed: 14, dir: 1, lane: 'vertical', color: '#dc2626' },
      { x: -14405.2, z: -9850, type: 'car', speed: 12, dir: -1, lane: 'vertical', color: '#e2e8f0' },
      { x: -14540, z: -15594.8, type: 'auto', speed: 11, dir: 1, lane: 'horizontal', color: '#facc15' },
      { x: -14250, z: -15605.2, type: 'car', speed: 15, dir: -1, lane: 'horizontal', color: '#3b82f6' },
      { x: -14460, z: -9900, type: 'bike', speed: 14, dir: 1, lane: 'vertical', color: '#10b981' },
      { x: -14320, z: 5.2, type: 'auto', speed: 10, dir: -1, lane: 'horizontal', color: '#facc15' },
      { x: -14180, z: -5.2, type: 'car', speed: 16, dir: 1, lane: 'horizontal', color: '#f97316' },
      { x: -14394.8, z: -9520, type: 'bus', speed: 13, dir: 1, lane: 'vertical', color: '#0284c7' },
      { x: -14405.2, z: -9600, type: 'auto', speed: 11, dir: -1, lane: 'vertical', color: '#facc15' },
      { x: -14394.8, z: -9720, type: 'car', speed: 14, dir: 1, lane: 'vertical', color: '#f8fafc' },
      { x: -14405.2, z: -9940, type: 'bike', speed: 15, dir: -1, lane: 'vertical', color: '#1d4ed8' },
      { x: -14394.8, z: -10060, type: 'auto', speed: 10, dir: 1, lane: 'vertical', color: '#facc15' },
      { x: -14510, z: 5.2, type: 'car', speed: 14, dir: 1, lane: 'horizontal', color: '#dc2626' },
      { x: -14110, z: -5.2, type: 'bus', speed: 12, dir: -1, lane: 'horizontal', color: '#1e3a8a' },
      { x: -14405.2, z: -10200, type: 'car', speed: 14, dir: -1, lane: 'vertical', color: '#475569' },
      { x: -14394.8, z: -9840, type: 'bike', speed: 15, dir: 1, lane: 'vertical', color: '#0f766e' },
      { x: -14394.8, z: -10180, type: 'bus', speed: 13, dir: 1, lane: 'vertical', color: '#0284c7' },
      { x: -14405.2, z: -9470, type: 'car', speed: 14, dir: -1, lane: 'vertical', color: '#d97706' },
      { x: -14394.8, z: -10310, type: 'car', speed: 15, dir: 1, lane: 'vertical', color: '#2563eb' },
      { x: -14405.2, z: -9540, type: 'bike', speed: 14, dir: -1, lane: 'vertical', color: '#dc2626' },
      { x: -14394.8, z: -9895, type: 'car', speed: 14, dir: 1, lane: 'vertical', color: '#0f766e' },
      { x: -14405.2, z: -10090, type: 'auto', speed: 11, dir: -1, lane: 'vertical', color: '#facc15' },
      { x: -14394.8, z: -10340, type: 'car', speed: 13, dir: 1, lane: 'vertical', color: '#ffffff' },
      { x: -14585, z: 5.2, type: 'car', speed: 15, dir: 1, lane: 'horizontal', color: '#3b82f6' },
      { x: -14185, z: -5.2, type: 'bus', speed: 12, dir: -1, lane: 'horizontal', color: '#0284c7' },
      { x: -14740, z: 5.2, type: 'car', speed: 14, dir: -1, lane: 'horizontal', color: '#e2e8f0' },
      { x: -14065, z: -5.2, type: 'bike', speed: 15, dir: 1, lane: 'horizontal', color: '#f59e0b' },
      { x: -14580, z: 5.2, type: 'auto', speed: 11, dir: 1, lane: 'horizontal', color: '#facc15' },
      { x: -14140, z: -5.2, type: 'bus', speed: 13, dir: -1, lane: 'horizontal', color: '#1e3a8a' },
      { x: -14510, z: 5.2, type: 'car', speed: 14, dir: 1, lane: 'horizontal', color: '#dc2626' },
      { x: -14210, z: -5.2, type: 'bike', speed: 15, dir: -1, lane: 'horizontal', color: '#10b981' },
      { x: -14735, z: 5.2, type: 'car', speed: 13, dir: 1, lane: 'horizontal', color: '#f8fafc' },
    ];
  }

  private initControls() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationResize);
    document.addEventListener('fullscreenchange', this.handleOrientationResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.mount);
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
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld[e.code] = false;
  };

  private handleWindowBlur = () => {
    this.keysHeld = {};
  };

  private handleOrientationResize = () => {
    this.handleResize();
    if (this.orientationResizeTimer) {
      window.clearTimeout(this.orientationResizeTimer);
    }
    this.orientationResizeTimer = window.setTimeout(() => {
      this.handleResize();
    }, 90);
    window.setTimeout(() => {
      this.handleResize();
    }, 260);
  };

  private handleResize = () => {
    if (!this.mount || !this.canvas) return;
    const rect = this.mount.getBoundingClientRect();
    const vv = window.visualViewport;
    const w = Math.max(1, Math.round(rect.width || this.mount.clientWidth || vv?.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || this.mount.clientHeight || vv?.height || window.innerHeight));
    if (w <= 0 || h <= 0) return;
    const qualityCap = this.currentQuality === 'low' ? 1 : this.currentQuality === 'medium' ? 1.35 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, qualityCap);
    this.viewW = w;
    this.viewH = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  };

  private triggerRuleAlert(text: string, amount: number, isFine: boolean) {
    this.ruleAlertSeq += 1;
    this.ruleAlert = { id: this.ruleAlertSeq, text, amount, isFine };
    this.ruleAlertTimer = 3.2;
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
    }
  }

  public playAirHorn() {
    busAudio.playHorn(this.activeHornId);
    this.scatterNearbyWildlife();
  }

  public startAirHorn() {
    busAudio.startHorn(this.activeHornId);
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
    if (success && this.physics.state.doorOpen && this.isBusAtActiveStop() && !this.isBoardingActive) {
      if (
        this.gameMode === 'free' &&
        this.currentStopIndex >= this.activeRoute.stops.length - 1 &&
        this.freeRoamFinalStopCompleted
      ) {
        this.triggerRuleAlert('DESTINATION ALREADY SERVED — DRIVE FREELY', 0, false);
      } else {
        this.startBoardingSequence();
      }
    } else if (success && !this.physics.state.doorOpen && this.isBoardingActive) {
      this.handlePrematureDoorClose();
    }
  }

  public toggleReverse() {
    this.physics.toggleReverse();
  }

  public toggleParkingBrake() {
    const engaged = this.physics.toggleParkingBrake();
    this.triggerRuleAlert(engaged ? 'PARKING BRAKE ENGAGED (P)' : 'PARKING BRAKE RELEASED', 0, false);
  }

  public toggleRetarder(): boolean {
    const on = this.physics.toggleRetarder();
    this.triggerRuleAlert(on ? 'EXHAUST RETARDER ARMED (NO-FADE)' : 'EXHAUST RETARDER OFF', 0, false);
    return on;
  }

  public shiftGearUp() {
    this.physics.shiftGearUp();
  }

  public shiftGearDown() {
    this.physics.shiftGearDown();
  }

  public toggleIgnition() {
    const on = this.physics.toggleIgnition();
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
    busAudio.playSwitchClick();
    this.triggerRuleAlert(this.mirrorWide ? 'WIDE HIGHWAY MIRROR ANGLE' : 'STANDARD MIRROR ANGLE', 0, false);
  }

  public adjustMirrorAngle(deltaYaw: number, deltaPitch: number) {
    this.mirrorYawOffset = Math.max(-0.25, Math.min(0.25, Number((this.mirrorYawOffset + deltaYaw).toFixed(2))));
    this.mirrorPitchOffset = Math.max(-0.18, Math.min(0.18, Number((this.mirrorPitchOffset + deltaPitch).toFixed(2))));
    busAudio.playSwitchClick();
  }

  public cycleWiperSpeed() {
    const spd = this.physics.cycleWiperSpeed();
    busAudio.playSwitchClick();
    const labels = ['WIPERS: OFF', 'WIPERS: INTERMITTENT', 'WIPERS: LOW SPEED', 'WIPERS: FAST MONSOON'];
    this.triggerRuleAlert(labels[spd], 0, false);
  }

  public toggleSeatbelt() {
    const fastened = this.physics.toggleSeatbelt();
    busAudio.playSwitchClick(true);
    this.triggerRuleAlert(fastened ? 'DRIVER SEATBELT FASTENED' : 'SEATBELT UNBUCKLED', 0, false);
  }

  public toggleCabinLight() {
    this.cabinLightOn = !this.cabinLightOn;
    busAudio.playSwitchClick();
    this.triggerRuleAlert(this.cabinLightOn ? 'CABIN DOME LIGHT ON' : 'CABIN DOME LIGHT OFF', 0, false);
  }

  public cycleDashBrightness() {
    this.dashBrightness = this.dashBrightness >= 1.1 ? 0.42 : this.dashBrightness >= 0.8 ? 1.15 : 0.9;
    busAudio.playSwitchClick();
  }

  public resetTripMeter() {
    this.physics.resetTripMeter();
    busAudio.playSwitchClick();
    this.triggerRuleAlert('TRIP METER RESET TO 0.0 KM', 0, false);
  }

  public handleCockpitTap(_clientX: number, _clientY: number): boolean {
    return false;
  }

  public setCondition(healthPct: number, dirtinessPct: number) {
    this.physics.setCondition(healthPct, dirtinessPct);
  }

  public setVehicleCondition(condition: VehicleConditionState) {
    this.physics.setVehicleCondition(condition);
  }

  public clearLatestCrashReport() {
    this.latestCrashReport = null;
    this.physics.latestCollisionReport = null;
  }

  public restAtStop() {
    const nearRest = this.nearFacilityPrompt?.type === 'rest_stop';
    if (!nearRest && !this.breakRequest && this.physics.state.fatiguePct < 45) {
      this.triggerRuleAlert('STOP AT REST AREA OR WAIT FOR FATIGUE (> 45%)', 0, false);
      return;
    }
    const cost = TRAFFIC_RULES.teaBreakCost;
    this.fuelSpentTrip += cost;
    this.physics.restBreak();
    if (this.breakRequest && !this.breakRequest.fulfilled) {
      this.breakRequest = { ...this.breakRequest, fulfilled: true };
      this.reputationDelta += 0.12;
      this.satisfaction = Math.min(100, this.satisfaction + 4);
      this.controlRoom.addLog(
        'DRIVER',
        `Completed ${this.breakRequest.label} break for passengers.`,
        this.routeElapsedSec
      );
    }
    this.triggerRuleAlert(`FILTER COFFEE & TEA BREAK (-₹${cost}) · FATIGUE 0%`, 0, false);
  }

  public repairBusRoadside() {
    if (this.physics.state.healthPct >= 98) {
      this.triggerRuleAlert('COACH CONDITION ALREADY OPTIMAL', 0, false);
      return;
    }
    const cost = calculateRepairCost(this.physics.state.healthPct);
    this.fuelSpentTrip += cost;
    this.physics.repairBus();
    this.triggerRuleAlert(`MECHANIC REPAIR COMPLETE (-₹${cost})`, 0, false);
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
    this.triggerRuleAlert(`ROADSIDE REPAIR COMPLETE (-₹${cost})`, 0, false);
    return cost;
  }

  public washBusRoadside() {
    if (this.physics.state.dirtinessPct <= 4) {
      this.triggerRuleAlert('COACH BODYWORK ALREADY CLEAN', 0, false);
      return;
    }
    const cost = calculateWashCost(this.physics.state.dirtinessPct);
    this.fuelSpentTrip += cost;
    this.physics.washBus();
    this.triggerRuleAlert(`HIGH-PRESSURE BUS WASH (-₹${cost})`, 0, false);
  }

  public announceNextStop() {
    const stop = this.getActiveStop();
    if (!stop) return;
    this.announcementText = `Next Stop: ${stop.nameEn} (${stop.nameTa})`;
    this.announcementTimer = 4.5;
    busAudio.announceBusStop(stop.nameEn, false);
  }

  public startReplay() {
    if (this.replayFrames.length < 2) return;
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
  }

  public rebalanceLuggage(balance: LuggageBalance) {
    this.luggageManifest = {
      ...this.luggageManifest,
      balance,
    };
    this.physics.setLuggageLoad(this.luggageManifest.totalWeightKg, balance);
    busAudio.playSwitchClick();
    this.triggerRuleAlert(`LUGGAGE TRIM SET: ${balance.toUpperCase()}`, 0, false);
  }

  public togglePassengerWindows() {
    const windowsOpen = !this.cabinComfort.windowsOpen;
    this.cabinComfort = {
      ...this.cabinComfort,
      windowsOpen,
      acOn: windowsOpen ? false : this.cabinComfort.acOn,
    };
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      windowsOpen ? 'PASSENGER WINDOWS SLID OPEN' : 'PASSENGER WINDOWS CLOSED',
      0,
      false
    );
  }

  public toggleCabinCurtains() {
    this.cabinComfort = {
      ...this.cabinComfort,
      curtainsClosed: !this.cabinComfort.curtainsClosed,
    };
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      this.cabinComfort.curtainsClosed ? 'SUN CURTAINS DRAWN' : 'SUN CURTAINS TIED BACK',
      0,
      false
    );
  }

  public toggleCabinAc() {
    const acOn = !this.cabinComfort.acOn;
    this.cabinComfort = {
      ...this.cabinComfort,
      acOn,
      windowsOpen: acOn ? false : this.cabinComfort.windowsOpen,
    };
    busAudio.playSwitchClick();
    this.triggerRuleAlert(acOn ? 'COACH CABIN AC ACTIVE' : 'CABIN AC BLOWER OFF', 0, false);
  }

  public toggleReadingLights() {
    const readingLightsOn = !this.cabinComfort.readingLightsOn;
    this.cabinComfort = { ...this.cabinComfort, readingLightsOn };
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      readingLightsOn ? 'PASSENGER READING LAMPS ON' : 'PASSENGER READING LAMPS OFF',
      0,
      false
    );
  }

  public toggleSeatRecliners() {
    const seatsReclined = !this.cabinComfort.seatsReclined;
    this.cabinComfort = { ...this.cabinComfort, seatsReclined };
    busAudio.playSwitchClick();
    this.triggerRuleAlert(
      seatsReclined ? 'PUSH-BACK SEAT RECLINERS ENABLED' : 'SEATS RETURNED TO UPRIGHT',
      0,
      false
    );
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
  }

  public callControlRoom(actionId: DriverOutboundActionId) {
    const s = this.physics.state;
    switch (actionId) {
      case 'report_road_damage': {
        this.patchedRoadZones.push({ x: s.x, z: s.z });
        this.dynamicPotholes = this.dynamicPotholes.filter((p) => Math.hypot(s.x - p.x, s.z - p.z) > 65);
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
    const isNearPetrol = this.nearFacilityPrompt?.type === 'petrol';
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
    const ratio = Math.max(
      0.1,
      Math.min(1, (targetPct - this.physics.state.fuelPct) / Math.max(1, 100 - this.physics.state.fuelPct))
    );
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
  }

  public toggleHeadlights() {
    this.headlightsOn = !this.headlightsOn;
    if (this.headlightsOn) {
      this.parkingLightsOn = true;
    } else {
      this.parkingLightsOn = false;
      this.highBeam = false;
    }
  }

  public toggleParkingLights() {
    this.parkingLightsOn = !this.parkingLightsOn;
    if (!this.parkingLightsOn && this.headlightsOn) {
      this.headlightsOn = false;
      this.highBeam = false;
    }
    busAudio.playSwitchClick();
  }

  public toggleHighBeam() {
    if (!this.headlightsOn) {
      this.headlightsOn = true;
      this.parkingLightsOn = true;
      this.highBeam = true;
    } else {
      this.highBeam = !this.highBeam;
    }
  }

  public cycleCamera() {
    this.specialCameraView = 'none';
    this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
    this.resetCameraLook();
  }

  public setCameraMode(mode: number) {
    this.specialCameraView = 'none';
    this.cameraMode = Math.max(0, Math.min(CAMERA_MODES.length - 1, mode));
    this.resetCameraLook();
  }

  public setSpecialCameraView(view: SpecialCameraView) {
    this.specialCameraView = view;
    this.mirrorPeek = null;
    this.resetCameraLook();
  }

  public setCameraLookDelta(dxNorm: number, dyNorm: number) {
    this.mirrorPeek = null;
    if (this.cameraMode === 7) {
      this.cameraYawOffset -= dxNorm * 2.4;
      this.cameraPitchOffset = Math.max(-0.5, Math.min(0.5, this.cameraPitchOffset - dyNorm));
    } else {
      this.cameraYawOffset = Math.max(-1.6, Math.min(1.6, this.cameraYawOffset - dxNorm * 1.8));
      this.cameraPitchOffset = Math.max(-0.5, Math.min(0.5, this.cameraPitchOffset - dyNorm));
    }
  }

  public resetCameraLook() {
    this.mirrorPeek = null;
    this.cameraYawOffset = this.cameraMode === 7 ? 0.65 : 0;
    this.cameraPitchOffset = 0;
  }

  public peekMirrorCamera(side: 'left' | 'right' | null) {
    this.mirrorPeek = side;
    if (side === 'left') {
      this.cameraYawOffset = 0.85;
    } else if (side === 'right') {
      this.cameraYawOffset = -0.85;
    } else {
      this.cameraYawOffset = 0;
    }
    this.cameraPitchOffset = 0;
  }

  public setConvoyPeers(peers: ConvoyPeerTelemetry[]) {
    this.convoyPeers = peers;
  }

  public setLivery(livery: BusLivery) {
    this.currentLivery = livery;
    const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === livery.id);
    if (spec) {
      this.physics.setBusTopSpeed(spec.topSpeedKmh);
      this.physics.setBusSpecs(spec.weightKg, spec.lengthMeters, spec);
    }
    this.activeHornId = livery.hornDefault;
  }

  public setDamageInspectionMode(
    enabled: boolean,
    _preset?: 'front' | 'rear' | 'left' | 'right'
  ) {
    this.damageInspectionActive = enabled;
    if (enabled) {
      this.physics.setInputs(0, 0, true, undefined, false);
    }
    this.emitTelemetry(this.physics.state.gear, false, false, 60);
  }

  public adjustInspectionOrbit(dxNorm: number, _dyNorm: number, _zoomDelta: number = 0) {
    this.cameraYawOffset = Math.max(-3.14, Math.min(3.14, this.cameraYawOffset - dxNorm * 2.4));
  }

  public setTimeOfDay(id: TimeOfDayId) {
    this.timeOfDay = id;
    this.dayNightProgressTimer = 0;
    const preset = TIME_OF_DAY_PRESETS.find((p) => p.id === id);
    if (
      preset?.isNight ||
      this.weather === 'rain' ||
      this.weather === 'thunderstorm' ||
      this.weather === 'fog'
    ) {
      this.headlightsOn = true;
      this.parkingLightsOn = true;
    }
  }

  public setWeather(weather: WeatherId, instant: boolean = true) {
    if (instant) {
      this.weather = weather;
      this.fromWeather = weather;
      this.targetWeather = weather;
      this.weatherBlend = 1.0;
      this.weatherHoldTimer = (44 + Math.random() * 24) * this.weatherCycleMult;
      this.rainIntensity =
        weather === 'rain' || weather === 'thunderstorm' ? 1 : weather === 'cloudy' ? 0.08 : 0;
      this.mistIntensity =
        weather === 'fog'
          ? 1
          : weather === 'thunderstorm'
            ? 0.44
            : weather === 'cloudy'
              ? 0.28
              : weather === 'rain'
                ? 0.34
                : 0;
      this.roadWetness =
        weather === 'rain' || weather === 'thunderstorm'
          ? 1
          : weather === 'fog'
            ? 0.06
            : weather === 'cloudy'
              ? 0.08
              : 0;
      this.physics.setWeather(weather);
      if (weather === 'rain' || weather === 'thunderstorm' || weather === 'fog') {
        this.headlightsOn = true;
        this.parkingLightsOn = true;
      }
    } else {
      this.fromWeather = this.weather;
      this.targetWeather = weather;
      this.weatherBlend = 0;
    }
  }

  public cycleWeather() {
    const list: WeatherId[] = ['sunny', 'cloudy', 'fog', 'rain', 'thunderstorm'];
    const nextIdx = (list.indexOf(this.weather) + 1) % list.length;
    this.setWeather(list[nextIdx], true);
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
    this.nearFacilityPrompt = null;
    this.railGateClosed = false;
    this.passengerManifest.clear();
    this.wrongWayCooldown = 0;
    this.speedFineCooldown = 0;
    this.redLightCooldown = 0;
    this.lastRedLightJunction = '';
    this.ruleAlertTimer = 0;
    this.announcementTimer = 0;
    this.ignitionReminderCooldown = 0;
    this.driveLockReminderCooldown = 0;
    this.replayFrames = [];
    this.replayRecordTimer = 0;
    this.isReplaying = false;
    this.replayPaused = false;
    this.replayCursor = 0;
    this.replayElapsed = 0;
    this.keysHeld = {};
    this.mobileThrottleInput = 0;
    this.mobileSteerInput = 0;
    this.mobileBrakeInput = 0;
    this.mobileClutchInput = false;
    this.mobileHandbrakeInput = false;
    this.satisfaction = 100;
    this.distanceTraveledMeters = 0;
    this.collisionCountTrip = 0;
    this.routeTimeLeft = route.targetSeconds;
    this.routeCompleted = false;
    this.missionFailed = false;
    this.freeRoamFinalStopCompleted = false;
    this.ruleAlert = null;
    this.announcementText = null;
    this.isBoardingActive = false;
    this.boardingTimer = 0;
    this.boardingTargetCount = 0;
    this.boardingDoneCount = 0;
    this.boardingFareAccum = 0;
    this.boardingStopId = '';

    const firstStopId = route.stops[0];
    const firstStop = BUS_STOPS.find((s) => s.id === firstStopId) || BUS_STOPS[0];
    this.physics.reset(firstStop.x, firstStop.z, firstStop.idealHeading);
    this.computeRouteLegDistances(route);
    this.resetOperationalSystemsForRoute(route);
  }

  public setMobileInput(
    throttle: number,
    steer: number,
    brake: boolean | number,
    _reverse: boolean,
    clutch: boolean = false,
    handbrake?: boolean
  ) {
    this.mobileThrottleInput = throttle;
    this.mobileSteerInput = steer;
    this.mobileBrakeInput = brake;
    this.mobileClutchInput = clutch;
    this.mobileHandbrakeInput = !!handbrake;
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
    return dist <= activeStop.radius + 2;
  }

  private getActiveStop() {
    const stopId = this.activeRoute.stops[this.currentStopIndex];
    return BUS_STOPS.find((s) => s.id === stopId) || BUS_STOPS[0];
  }

  public toggleLuggageBay() {
    this.triggerRuleAlert('LUGGAGE BAY ANIMATION AVAILABLE IN 3D MODE', 0, false);
  }

  private distributeBoardingManifest(addedCount: number) {
    if (addedCount <= 0) return;
    const downstreamNames = this.activeRoute.stops
      .slice(this.currentStopIndex + 1)
      .map((sid) => BUS_STOPS.find((st) => st.id === sid)?.nameEn)
      .filter((name): name is string => Boolean(name));
    if (downstreamNames.length === 0) {
      const stopName = this.getActiveStop()?.nameEn || 'Terminus';
      this.passengerManifest.set(stopName, (this.passengerManifest.get(stopName) ?? 0) + addedCount);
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
    if (this.boardingStopId !== stopId) {
      const currentOnboard = this.physics.state.passengersOnboard;
      const isFinalStop = this.currentStopIndex === this.activeRoute.stops.length - 1;
      if (isFinalStop && currentOnboard > 0) {
        this.physics.setPassengersCount(0);
        this.passengerManifest.clear();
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
        this.syncManifestTotal(afterAlight);
      }
      this.boardingStopId = stopId;
      this.boardingTargetCount = stop ? stop.passengersWaiting : 4;
      this.boardingDoneCount = 0;
      this.boardingFareAccum = 0;
    }
    this.isBoardingActive = true;
    this.boardingTimer = 0.28;
  }

  private getBusCapacityStats(): {
    seatCap: number;
    allowsStanding: boolean;
    maxPassengers: number;
  } {
    const cat = this.currentLivery.busCategory;
    const isSleeper = Boolean(this.currentLivery.isSleeper);
    const seatCap = isSleeper
      ? 12
      : cat === 'mini_bus'
        ? 18
        : cat === 'low_floor_city'
          ? 24
          : cat === 'setc_long' || cat === 'private_operator'
            ? 15
            : cat === 'gov_express' || cat === 'hill_bus'
              ? 28
              : cat === 'city_town'
                ? 32
                : 35;
    const allowsStanding =
      !isSleeper &&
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
      this.completeStopBoarding();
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
      this.passengersBoardedTotal += actualAdd;
      const nextOnboard = Math.min(maxPassengers, prevOnboard + actualAdd);
      this.physics.setPassengersCount(nextOnboard);
      this.distributeBoardingManifest(Math.max(0, nextOnboard - prevOnboard));
      this.ticketsIssued += actualAdd;
      const fare = Math.round(actualAdd * rate * this.fareBonusMult);
      this.boardingFareAccum += fare;
      this.totalEarnings += fare;
      busAudio.playTicketPunch();
    }
    if (this.boardingDoneCount >= this.boardingTargetCount || this.physics.state.passengersOnboard >= maxPassengers) {
      this.completeStopBoarding();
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
    this.completeStopBoarding();
  }

  private completeStopBoarding() {
    this.isBoardingActive = false;
    const stop = this.getActiveStop();
    const { maxPassengers } = this.getBusCapacityStats();
    let count = this.boardingDoneCount > 0 ? this.boardingDoneCount : (stop ? stop.passengersWaiting : 4);
    if (this.boardingDoneCount === 0) {
      const rate = stop ? stop.ticketRate : 25;
      const prevOnboard = this.physics.state.passengersOnboard;
      const nextOnboard = Math.min(maxPassengers, prevOnboard + count);
      const boardedNow = Math.max(0, nextOnboard - prevOnboard);
      count = boardedNow;
      if (boardedNow > 0) {
        this.passengersBoardedTotal += boardedNow;
        this.physics.setPassengersCount(nextOnboard);
        this.distributeBoardingManifest(boardedNow);
        this.ticketsIssued += boardedNow;
        this.totalEarnings += Math.round(boardedNow * rate * this.fareBonusMult);
        busAudio.playTicketPunch();
      }
    }
    this.scheduleTimeout(() => busAudio.playFareChime(), 160);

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

  private startLoop() {
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      this.elapsedSec += dt;

      if (rawDt > 0.0005 && rawDt < 0.5) {
        this.emaFps = this.emaFps * 0.9 + (1 / rawDt) * 0.1;
        this.emaFrameMs = this.emaFrameMs * 0.9 + rawDt * 1000 * 0.1;
      }

      this.update(dt);
      this.render();

      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private sampleCorridorAtDist(corridorId: string, dist: number) {
    const samples = getCorridorSamples(corridorId);
    if (samples.length === 0) return { x: 0, z: 0, tx: 0, tz: 1 };
    const clamped = Math.max(0, Math.min(samples[samples.length - 1].distFromStart, dist));
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].distFromStart <= clamped) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = Math.max(0.001, b.distFromStart - a.distFromStart);
    const t = Math.max(0, Math.min(1, (clamped - a.distFromStart) / span));
    return {
      x: a.x + (b.x - a.x) * t,
      z: a.z + (b.z - a.z) * t,
      tx: a.tx + (b.tx - a.tx) * t,
      tz: a.tz + (b.tz - a.tz) * t,
    };
  }

  private emitTelemetry(
    gearStr: string,
    isWrongWay: boolean,
    isSpeeding: boolean,
    zoneLimit: number
  ) {
    if (!this.onTelemetryCallback) return;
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
    const dist = Math.hypot(s.x - targetStop.x, s.z - targetStop.z);
    const advice = navigationGraph.computeAdvice(s.x, s.z, s.heading, targetStop, this.elapsedSec);
    const replayPct =
      this.replayFrames.length > 1
        ? Math.round((this.replayCursor / (this.replayFrames.length - 1)) * 100)
        : 0;

    let remainingLegsMeters = 0;
    for (let i = this.currentStopIndex; i < this.routeLegDistancesMeters.length; i++) {
      remainingLegsMeters += this.routeLegDistancesMeters[i];
    }
    const currentLegRemMeters = Math.max(0, advice.totalDistanceMeters || dist);
    const routeRemainingMeters = Math.round(currentLegRemMeters + remainingLegsMeters);
    const routeTotalDist = Math.max(routeRemainingMeters, this.routeTotalDistanceMeters || routeRemainingMeters || 1);
    const routeProgressPct = Math.max(
      0,
      Math.min(100, Math.round((1 - routeRemainingMeters / routeTotalDist) * 100))
    );
    const liveCruiseMs =
      Math.abs(s.speedKmh) > 15
        ? Math.max(10, Math.min(28, (Math.abs(s.speedKmh) / 3.6) * 0.68 + 17.5 * 0.32))
        : 17.5;
    const dynamicEtaSec = Math.max(1, Math.round(routeRemainingMeters / liveCruiseMs));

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
      isAtStop: this.isBusAtActiveStop(),
      canOpenDoors: this.isBusAtActiveStop() && Math.abs(s.speedKmh) <= 3,
      doorsOpen: s.doorOpen,
      parkingBrake: s.parkingBrake,
      clutchPressed: s.clutchPressed,
      manualGearbox: s.manualGearbox,
      passengersBoarded: this.passengersBoardedTotal,
      passengersOnboard: s.passengersOnboard,
      totalMassKg: s.totalMassKg,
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
      wipersOn: s.manualWipers,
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
      nextManeuver: advice.maneuver,
      maneuverDistance: advice.distanceMeters,
      nextRoadName: advice.nextRoadName,
      routePolyline: advice.waypoints,
      trafficDots: this.traffic.slice(0, this.activeTrafficLimit).map((v) => ({ x: v.x, z: v.z })),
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
      upcomingSignal: advice.upcomingSignal,
      upcomingSignalDistance: advice.upcomingSignalDistance,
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
      highwayCode: advice.highwayCode ?? 'TN',
      roadCategory: advice.roadCategory ?? 'city',
      noOvertaking: Boolean(advice.noOvertaking),
      nextTownName: advice.nextTownName ?? activeStop.nameEn,
      nextTownDistanceMeters: advice.nextTownDistanceMeters ?? Math.round(currentLegRemMeters),
      upcomingJunctionName: advice.upcomingJunctionName ?? advice.nextRoadName,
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
        this.nearFacilityPrompt?.type === 'petrol'
      ).cost,
      repairCostEstimate: calculateRepairCost(s.healthPct),
      vehicleCondition: this.physics.condition,
      latestCrashReport: this.latestCrashReport,
      damageInspectionMode: this.damageInspectionActive,
      seatedPassengers: Math.min(this.getBusCapacityStats().seatCap, s.passengersOnboard),
      standingPassengers: this.getBusCapacityStats().allowsStanding
        ? Math.max(0, s.passengersOnboard - this.getBusCapacityStats().seatCap)
        : 0,
      seatCapacity: this.getBusCapacityStats().seatCap,
      passengerDestinations: Array.from(this.passengerManifest.entries()).map(([stopName, count]) => ({
        stopName,
        count,
      })),
      luggageOpen: false,
      hasLuggageBays: false,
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
      perfStats: {
        fps: Math.round(this.emaFps),
        frameTimeMs: Number(this.emaFrameMs.toFixed(1)),
        drawCalls: 1,
        triangles: 0,
        activeChunks: 1,
        activeTraffic: this.activeTrafficLimit,
        memoryMb: 0,
        pixelRatio: Number(Math.min(window.devicePixelRatio || 1, 2).toFixed(2)),
        qualityLevel: this.currentQuality,
      },
    });
  }

  private update(dt: number) {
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
      this.emitTelemetry(f.gear, false, false, 80);
      return;
    }

    if (this.isPaused || this.damageInspectionActive) return;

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

    const effThrottle = Math.abs(this.mobileThrottleInput) > 0.02 ? this.mobileThrottleInput : throttle;
    const effSteer = Math.abs(this.mobileSteerInput) > 0.01 ? this.mobileSteerInput : steer;
    const mobileBrakeActive =
      typeof this.mobileBrakeInput === 'number' ? this.mobileBrakeInput > 0.02 : this.mobileBrakeInput;
    const effBrake: boolean | number = brake ? true : mobileBrakeActive ? this.mobileBrakeInput : false;
    const effClutch = clutch || this.mobileClutchInput;
    const effHandbrake = this.mobileHandbrakeInput ? true : undefined;

    if (this.ignitionReminderCooldown > 0) this.ignitionReminderCooldown -= dt;
    if (this.driveLockReminderCooldown > 0) this.driveLockReminderCooldown -= dt;
    if (effThrottle > 0 && !this.physics.state.engineRunning && this.ignitionReminderCooldown <= 0) {
      this.ignitionReminderCooldown = 3.0;
      this.triggerRuleAlert('PRESS [I] TO TURN IGNITION KEY & START ENGINE!', 0, false);
    } else if (
      effThrottle > 0.1 &&
      this.physics.state.engineRunning &&
      this.physics.state.doorOpen &&
      this.driveLockReminderCooldown <= 0
    ) {
      this.driveLockReminderCooldown = 3.0;
      busAudio.playWarningBeep();
      this.triggerRuleAlert('DOOR INTERLOCK ACTIVE — CLOSE DOORS [E] BEFORE DRIVING!', 0, false);
    } else if (
      effThrottle > 0.1 &&
      this.physics.state.engineRunning &&
      this.physics.state.parkingBrake &&
      Math.abs(this.physics.state.speedKmh) < 2 &&
      this.driveLockReminderCooldown <= 0
    ) {
      this.driveLockReminderCooldown = 3.0;
      busAudio.playWarningBeep();
      this.triggerRuleAlert('PARKING BRAKE ENGAGED — RELEASE (P) TO MOVE!', 0, false);
    }

    this.physics.setInputs(effThrottle, effSteer, effBrake, this.physics.state.isReverse, effClutch, effHandbrake);
    this.physics.setElectricalAccessories({
      parkingLightsOn: this.parkingLightsOn,
      headlightsOn: this.headlightsOn,
      highBeam: this.highBeam,
      cabinLightOn: this.cabinLightOn,
    });

    const { hitObstacle, collisionApplied, obstacleOutcome } = this.physics.update(dt, []);
    if (hitObstacle && collisionApplied) {
      this.collisionCountTrip += 1;
      this.satisfaction = Math.max(0, this.satisfaction - 5);
      if (obstacleOutcome?.report) this.latestCrashReport = obstacleOutcome.report;
      this.triggerRuleAlert('COLLISION DAMAGE & PENALTY', TRAFFIC_RULES.collisionFine, true);
    }

    for (let i = 0; i < this.activeTrafficLimit; i++) {
      const veh = this.traffic[i];
      const dx = this.physics.state.x - veh.x;
      const dz = this.physics.state.z - veh.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 640 * 640) {
        const nearCor = getNearestHighwayCorridor(this.physics.state.x, this.physics.state.z, 2600);
        const insideGrid =
          this.physics.state.x >= ROAD_NETWORK.gridMinX + 60 &&
          this.physics.state.x <= ROAD_NETWORK.gridMaxX - 60 &&
          this.physics.state.z >= ROAD_NETWORK.gridMinZ + 60 &&
          this.physics.state.z <= ROAD_NETWORK.gridMaxZ - 60;
        if (nearCor && (!insideGrid || Math.random() < 0.55)) {
          const samples = getCorridorSamples(nearCor.corridor.id);
          const totalLen = samples.length > 0 ? samples[samples.length - 1].distFromStart : 1000;
          const span = (Math.random() < 0.5 ? 1 : -1) * (150 + Math.random() * 280);
          veh.corridorId = nearCor.corridor.id;
          veh.corridorDist = Math.max(40, Math.min(totalLen - 40, nearCor.distFromStart + span));
          const pt = this.sampleCorridorAtDist(veh.corridorId, veh.corridorDist);
          const lat = veh.corridorDist >= 0 ? (veh.dir === 1 ? -nearCor.corridor.width * 0.25 : nearCor.corridor.width * 0.25) : 0;
          const lx = pt.tz;
          const lz = -pt.tx;
          veh.x = pt.x + lx * lat;
          veh.z = pt.z + lz * lat;
          veh.heading = Math.atan2(pt.tx * veh.dir, pt.tz * veh.dir);
          continue;
        }
        veh.corridorId = undefined;
        veh.heading = undefined;
        const useVert = veh.lane === 'vertical';
        const candidates = useVert ? ROAD_NETWORK.verticalX : ROAD_NETWORK.horizontalZ;
        let bestRoad = candidates[0];
        let bestD = Math.abs((useVert ? this.physics.state.x : this.physics.state.z) - bestRoad);
        for (let r = 1; r < candidates.length; r++) {
          const d = Math.abs((useVert ? this.physics.state.x : this.physics.state.z) - candidates[r]);
          if (d < bestD) {
            bestD = d;
            bestRoad = candidates[r];
          }
        }
        const span = (Math.random() < 0.5 ? 1 : -1) * (150 + Math.random() * 280);
        if (useVert) {
          veh.x = veh.dir === 1 ? bestRoad + 5.2 : bestRoad - 5.2;
          veh.z = Math.max(ROAD_NETWORK.gridMinZ + 30, Math.min(ROAD_NETWORK.gridMaxZ - 30, this.physics.state.z + span));
        } else {
          veh.z = veh.dir === 1 ? bestRoad - 5.2 : bestRoad + 5.2;
          veh.x = Math.max(ROAD_NETWORK.gridMinX + 30, Math.min(ROAD_NETWORK.gridMaxX - 30, this.physics.state.x + span));
        }
        continue;
      }
      if (dSq < 3.2 * 3.2) {
        const outcome = this.physics.handleLocalizedCollision({
          targetType: veh.type,
          targetLabel: veh.type.toUpperCase(),
          targetMassKg: veh.type === 'bus' ? 11500 : veh.type === 'auto' ? 420 : veh.type === 'bike' ? 185 : 1450,
          hitWorldX: veh.x,
          hitWorldZ: veh.z,
          impulseFactor: 1.1,
        });
        if (outcome.applied) {
          this.collisionCountTrip += 1;
          this.satisfaction = Math.max(0, this.satisfaction - 8);
          this.reputationDelta -= 0.12;
          if (outcome.report) this.latestCrashReport = outcome.report;
          this.recordReplayIncident(`Traffic Collision (${veh.type})`, 'warning');
          this.triggerRuleAlert('TRAFFIC COLLISION', outcome.report?.penaltyFine ?? TRAFFIC_RULES.collisionFine, true);
        }
      }

      const effSpeed = veh.speed * this.trafficSpeedMult;
      if (veh.corridorId && veh.corridorDist !== undefined) {
        const cor = HIGHWAY_CORRIDORS.find((c) => c.id === veh.corridorId);
        const samples = getCorridorSamples(veh.corridorId);
        const maxLen = samples.length > 0 ? samples[samples.length - 1].distFromStart : 1000;
        veh.corridorDist += veh.dir * effSpeed * dt;
        if (veh.corridorDist < 20 || veh.corridorDist > maxLen - 20) {
          veh.corridorDist = Math.max(20, Math.min(maxLen - 20, veh.corridorDist));
          veh.dir = veh.dir === 1 ? -1 : 1;
        }
        const pt = this.sampleCorridorAtDist(veh.corridorId, veh.corridorDist);
        const halfOff = cor ? cor.width * 0.25 : 4.2;
        const lat = veh.dir === 1 ? -halfOff : halfOff;
        veh.x = pt.x + pt.tz * lat;
        veh.z = pt.z - pt.tx * lat;
        veh.heading = Math.atan2(pt.tx * veh.dir, pt.tz * veh.dir);
      } else if (veh.lane === 'vertical') {
        veh.z += veh.dir * effSpeed * dt;
      } else {
        veh.x += veh.dir * effSpeed * dt;
      }
    }

    if (this.wrongWayCooldown > 0) this.wrongWayCooldown -= dt;
    if (this.speedFineCooldown > 0) this.speedFineCooldown -= dt;
    if (this.redLightCooldown > 0) this.redLightCooldown -= dt;
    if (this.offRouteRecalcCooldown > 0) this.offRouteRecalcCooldown -= dt;
    if (this.schoolZoneCooldown > 0) this.schoolZoneCooldown -= dt;
    if (this.floodWarningCooldown > 0) this.floodWarningCooldown -= dt;
    if (this.blindSpotCooldown > 0) this.blindSpotCooldown -= dt;
    if (this.ruleAlertTimer > 0) {
      this.ruleAlertTimer -= dt;
      if (this.ruleAlertTimer <= 0) this.ruleAlert = null;
    }
    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) this.announcementText = null;
    }

    const s = this.physics.state;
    const isPatchedStretch = this.patchedRoadZones.some((p) => Math.hypot(s.x - p.x, s.z - p.z) < 28);
    if (Math.abs(s.speedKmh) > 22 && !isPatchedStretch) {
      const wearRate = SEASON_PROFILES[this.season].roadWearRateMult * (1 + (this.weather === 'rain' ? 1.0 : 0));
      this.potholeWearAccum += dt * wearRate;
      if (this.potholeWearAccum >= 38 && this.dynamicPotholes.length < 18) {
        this.potholeWearAccum = 0;
        this.dynamicPotholes.push({
          x: s.x + Math.sin(s.heading) * 64,
          z: s.z + Math.cos(s.heading) * 64,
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

    if (this.dayNightCycleSpeed !== 'static') {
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
      }
    }
    const isNightNow = Boolean(TIME_OF_DAY_PRESETS.find((p) => p.id === this.timeOfDay)?.isNight);

    const isWrongWay = checkWrongWay(s.x, s.z, s.heading, s.speedKmh);
    if (isWrongWay && this.wrongWayCooldown <= 0) {
      this.wrongWayCooldown = 4.5;
      this.triggerRuleAlert('WRONG WAY! KEEP LEFT', TRAFFIC_RULES.wrongWayFine, true);
    }

    let foundFacility: FacilityPrompt | null = null;
    let railGateClosedNow = false;
    let activeWaterDepthCm = 0;
    const isInterstateRoute =
      this.activeRoute.id.includes('interstate') ||
      /palakkad|mysuru|bangalore|hosur/i.test(this.activeRoute.titleEn);

    for (const fac of HIGHWAY_FACILITIES) {
      const distF = Math.hypot(s.x - fac.x, s.z - fac.z);
      if (distF <= fac.radius) {
        if (fac.type === 'rail_crossing') {
          const railState = getRailCrossingState(fac.id, this.elapsedSec);
          const gateClosed = railState.phase !== 'open';
          railGateClosedNow = railGateClosedNow || gateClosed;
          foundFacility = { type: fac.type, name: fac.name, gateClosed };
          if (gateClosed && Math.abs(s.speedKmh) < 4) {
            this.crossingGraceSec += dt;
          }
          if (
            railState.phase === 'closed' &&
            distF < 7 &&
            Math.abs(s.speedKmh) > 8 &&
            this.lastRailViolationId !== fac.id
          ) {
            this.lastRailViolationId = fac.id;
            this.recordReplayIncident('Railway Barrier Violation', 'critical');
            this.triggerRuleAlert('CLOSED RAILWAY BARRIER VIOLATION!', 100, true);
          }
        } else if (fac.type === 'speed_camera') {
          const camLimit = fac.maxSpeedKmh ?? getZoneSpeedLimit(s.x, s.z);
          foundFacility = { type: fac.type, name: fac.name, maxSpeedKmh: camLimit };
          if (this.lastSpeedCamId !== fac.id) {
            this.lastSpeedCamId = fac.id;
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
            this.triggerRuleAlert('HOSPITAL HANDOVER COMPLETE (+₹250 HERO BONUS)', 250, false);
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
    this.nearFacilityPrompt = foundFacility;

    const baseZoneLimit = getZoneSpeedLimit(s.x, s.z);
    const activeZoneLimit =
      foundFacility?.type === 'school_zone'
        ? Math.min(baseZoneLimit, foundFacility.maxSpeedKmh ?? 30)
        : foundFacility?.type === 'construction'
          ? Math.min(baseZoneLimit, 40)
          : foundFacility?.type === 'speed_camera' && foundFacility.maxSpeedKmh
            ? Math.min(baseZoneLimit, foundFacility.maxSpeedKmh)
            : baseZoneLimit;
    const isSpeeding = s.speedKmh > activeZoneLimit + 5;
    if (isSpeeding && this.speedFineCooldown <= 0) {
      this.speedFineCooldown = 6.0;
      this.triggerRuleAlert(`OVERSPEEDING (>${activeZoneLimit} KM/H)`, 25, true);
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
              const sig = getSignalState(ix, iz, this.elapsedSec);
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

    this.replayRecordTimer += dt;
    if (this.replayRecordTimer >= 0.16 && this.replayFrames.length < 2400) {
      this.replayRecordTimer = 0;
      const baseT = this.replayFrames.length === 0 ? 0 : this.replayFrames[this.replayFrames.length - 1].t + 0.16;
      this.replayFrames.push({
        t: baseT,
        x: s.x,
        y: getTerrainHeight(s.x, s.z),
        z: s.z,
        heading: s.heading,
        speedKmh: Math.round(Math.abs(s.speedKmh)),
        gear: s.gear,
      });
    }

    if (this.isBoardingActive) {
      if (!s.doorOpen || !this.isBusAtActiveStop()) {
        this.handlePrematureDoorClose();
      } else {
        this.boardingTimer -= dt;
        if (this.boardingTimer <= 0) {
          this.stepStopBoarding();
        }
      }
    }

    this.distanceTraveledMeters += Math.abs(s.speedKmh) * (1000 / 3600) * dt;
    this.routeElapsedSec += dt;

    // Live GPS off-route detection
    const activeStopNav = this.getActiveStop();
    const adviceNav = navigationGraph.computeAdvice(s.x, s.z, s.heading, activeStopNav, this.elapsedSec);
    this.routeDeviationM = Math.round(getDistanceFromRoutePolyline(s.x, s.z, adviceNav.waypoints));
    const nowOffRoute =
      this.routeDeviationM > 44 && !this.isBusAtActiveStop() && Math.abs(s.speedKmh) > 5;
    if (nowOffRoute && !this.gpsRecalculating && this.offRouteRecalcCooldown <= 0) {
      this.offRouteRecalcCooldown = 9;
      this.triggerRuleAlert('OFF ROUTE — RECALCULATING GPS CORRIDOR', 0, false);
    }
    this.gpsRecalculating = nowOffRoute;

    // Blind-spot checks against 2D traffic
    const cosH = Math.cos(s.heading);
    const sinH = Math.sin(s.heading);
    let bsLeft = false;
    let bsRight = false;
    for (let i = 0; i < this.activeTrafficLimit; i++) {
      const v = this.traffic[i];
      const vx = v.x - s.x;
      const vz = v.z - s.z;
      const localX = vx * cosH - vz * sinH;
      const localZ = vx * sinH + vz * cosH;
      if (localZ > -7.5 && localZ < 3.5) {
        if (localX > 1.3 && localX < 4.5) bsLeft = true;
        if (localX < -1.3 && localX > -4.5) bsRight = true;
      }
    }
    this.blindSpotLeft = bsLeft;
    this.blindSpotRight = bsRight;
    const mirrorZones = this.physics.condition.zones;
    if (mirrorZones.leftMirrorDamaged || mirrorZones.rightMirrorDamaged) {
      this.blindSpotWarning = mirrorZones.leftMirrorDamaged
        ? 'LEFT MIRROR DAMAGED — BLIND-SPOT RISK'
        : 'RIGHT MIRROR DAMAGED — BLIND-SPOT RISK';
    } else if (bsLeft && (s.leftIndicator || s.steerInput > 0.35) && Math.abs(s.speedKmh) > 8) {
      this.blindSpotWarning = 'BLIND SPOT VEHICLE ON LEFT KERB!';
      if (this.blindSpotCooldown <= 0) {
        this.blindSpotCooldown = 5.0;
        this.triggerRuleAlert('LEFT BLIND-SPOT VEHICLE! CHECK MIRROR', 0, false);
      }
    } else if (bsRight && (s.rightIndicator || s.steerInput < -0.35) && Math.abs(s.speedKmh) > 8) {
      this.blindSpotWarning = 'BLIND SPOT VEHICLE ON OVERTAKING RIGHT!';
      if (this.blindSpotCooldown <= 0) {
        this.blindSpotCooldown = 5.0;
        this.triggerRuleAlert('RIGHT BLIND-SPOT VEHICLE! CHECK MIRROR', 0, false);
      }
    } else {
      this.blindSpotWarning = null;
    }

    // Ultrasonic Parking Assistant in Reverse
    if (s.gear === 'R') {
      const rearDist = Math.max(0.3, Math.min(8.5, Math.hypot(s.x - activeStopNav.x, s.z - activeStopNav.z) - 3.2));
      const cosStop = Math.cos(activeStopNav.idealHeading);
      const sinStop = Math.sin(activeStopNav.idealHeading);
      const lateralOff = (s.x - activeStopNav.x) * cosStop - (s.z - activeStopNav.z) * sinStop;
      let hErr = ((s.heading - activeStopNav.idealHeading) * 180) / Math.PI;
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
      if (rearDist < 4.0) busAudio.playParkingSensorBeep(rearDist);
    } else {
      this.parkingAssist = null;
    }

    // Rural Wildlife Crossings & Scheduled AI Route Convoy
    if (!this.wildlifeState?.active) {
      this.wildlifeSpawnCooldown = Math.max(0, this.wildlifeSpawnCooldown - dt);
      if (
        this.wildlifeSpawnCooldown <= 0 &&
        (Math.abs(s.x) > 360 || Math.abs(s.z) > 360) &&
        Math.abs(s.speedKmh) > 18 &&
        !this.routeCompleted &&
        !this.missionFailed
      ) {
        const picked = pickWildlifeSpecies(s.y > 18 ? 'hill' : 'village');
        const fwdX = Math.sin(s.heading);
        const fwdZ = Math.cos(s.heading);
        const sideX = Math.cos(s.heading);
        const sideZ = -Math.sin(s.heading);
        const dirSign = Math.random() < 0.5 ? 1 : -1;
        const spd = picked.species === 'spotted_deer' ? 3.2 : 2.0;
        this.wildlifeMoveVx = sideX * dirSign * spd;
        this.wildlifeMoveVz = sideZ * dirSign * spd;
        this.wildlifePhase = 0;
        this.wildlifeState = {
          active: true,
          species: picked.species,
          label: picked.label,
          labelTa: picked.labelTa,
          x: s.x + fwdX * 62 - sideX * dirSign * 9.5,
          z: s.z + fwdZ * 62 - sideZ * dirSign * 9.5,
          heading: Math.atan2(this.wildlifeMoveVx, this.wildlifeMoveVz),
          distanceM: 62,
          clearedByHorn: false,
        };
        this.wildlifeSpawnCooldown = 68 + Math.random() * 28;
        this.triggerRuleAlert(`${picked.label.toUpperCase()} AHEAD — SLOW OR HORN!`, 0, false);
      }
    } else {
      this.wildlifePhase += dt;
      const mult = this.wildlifeState.clearedByHorn ? 3.4 : 1.0;
      const nx = this.wildlifeState.x + this.wildlifeMoveVx * mult * dt;
      const nz = this.wildlifeState.z + this.wildlifeMoveVz * mult * dt;
      const distW = Math.hypot(nx - s.x, nz - s.z);
      const clearedByHorn = this.wildlifeState.clearedByHorn;
      this.wildlifeState = {
        ...this.wildlifeState,
        x: nx,
        z: nz,
        distanceM: Math.round(distW),
        clearedByHorn,
      };
      if (!clearedByHorn && distW < 4.2 && Math.abs(s.speedKmh) > 12) {
        this.reputationDelta -= 0.22;
        this.satisfaction = Math.max(0, this.satisfaction - 10);
        this.recordReplayIncident(`Wildlife Collision: ${this.wildlifeState.label}`, 'critical');
        this.triggerRuleAlert('WILDLIFE CROSSING IMPACT! SLOW DOWN ON RURAL ROADS', 150, true);
        this.wildlifeState = null;
      } else if (this.wildlifePhase > 11 || distW > 95) {
        this.wildlifeState = null;
      }
    }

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

    // Breakdown & Recovery
    if (s.engineOverheat && s.engineTempC >= 106) {
      this.overheatSustainedSec += dt;
    } else {
      this.overheatSustainedSec = Math.max(0, this.overheatSustainedSec - dt * 1.5);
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
        this.breakdownState = null;
        this.overheatSustainedSec = 0;
        this.triggerRuleAlert(`${modeLabel.toUpperCase()} COMPLETE — COACH READY TO CRANK`, 0, false);
      } else {
        this.breakdownState = { ...this.breakdownState, etaSeconds: Number(nextEta.toFixed(1)) };
      }
    }

    // Passenger Rest Break Requests
    if (s.passengersOnboard > 0 && !this.breakRequest) {
      this.breakSpawnTimer -= dt;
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
      const rem = this.breakRequest.urgencySec - dt;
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
      this.controlRoom.nextCallCooldown -= dt;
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
          stopName: activeStopNav.nameEn,
          hospitalName: nearHosp?.name || 'Coimbatore Medical College Hospital',
          floodName: nearFlood?.name || 'Avinashi Underpass',
          festivalName: FESTIVAL_PROFILES[this.festival].name,
          delaySec: 30,
        });
        if (triggered) busAudio.playControlRoomChime();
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
    }

    if (this.dynamicWeatherEnabled) {
      if (this.weatherBlend < 1) {
        this.weatherBlend = Math.min(1, this.weatherBlend + dt / 16.0);
        if (this.weatherBlend >= 0.55) this.weather = this.targetWeather;
      } else {
        this.weatherHoldTimer -= dt;
        if (this.weatherHoldTimer <= 0) {
          this.weatherHoldTimer = (44 + Math.random() * 24) * this.weatherCycleMult;
          const nextW: WeatherId =
            this.targetWeather === 'sunny'
              ? 'cloudy'
              : this.targetWeather === 'cloudy'
              ? Math.random() < 0.6 ? 'rain' : 'fog'
              : this.targetWeather === 'rain'
              ? Math.random() < 0.4 ? 'thunderstorm' : 'cloudy'
              : this.targetWeather === 'thunderstorm'
              ? 'rain'
              : 'sunny';
          this.setWeather(nextW, false);
        }
      }
    }

    const wVals = (w: WeatherId) => ({
      rain: w === 'rain' || w === 'thunderstorm' ? 1 : w === 'cloudy' ? 0.08 : 0,
      mist: w === 'fog' ? 1 : w === 'thunderstorm' ? 0.44 : w === 'cloudy' ? 0.28 : w === 'rain' ? 0.34 : 0,
      wet: w === 'rain' || w === 'thunderstorm' ? 1 : w === 'fog' ? 0.06 : w === 'cloudy' ? 0.08 : 0,
    });
    const fm = wVals(this.fromWeather);
    const tm = wVals(this.targetWeather);
    this.rainIntensity = fm.rain + (tm.rain - fm.rain) * this.weatherBlend;
    this.mistIntensity = fm.mist + (tm.mist - fm.mist) * this.weatherBlend;
    const tWet = fm.wet + (tm.wet - fm.wet) * this.weatherBlend;
    this.roadWetness =
      tWet > this.roadWetness
        ? Math.min(tWet, this.roadWetness + dt * 0.08)
        : Math.max(tWet, this.roadWetness - dt * 0.025);
    this.physics.setWeatherBlend(this.weather, this.rainIntensity, this.mistIntensity, this.roadWetness);
    this.physics.updateWipersAndVisibility(dt, s.manualWipers);
    busAudio.updateWeatherAcoustics(this.rainIntensity, this.roadWetness, s.speedKmh);
    busAudio.updateSurfaceAcoustics(s.surfaceType, s.speedKmh);
    busAudio.updatePassengerCabinAmbience(s.passengersOnboard, s.speedKmh);

    if (this.rainIntensity > 0.55) {
      const isStorm = this.weather === 'thunderstorm' || this.targetWeather === 'thunderstorm';
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = isStorm ? 4.2 + Math.random() * 4.5 : 9 + Math.random() * 8;
        this.lightningFlashDuration = isStorm ? 0.1 : 0.08;
        this.scheduleTimeout(() => busAudio.playThunder(), isStorm ? 150 : 250);
      }
      if (this.lightningFlashDuration > 0) {
        this.lightningFlashDuration -= dt;
      }
    }

    this.telemetryEmitAccum += dt;
    if (this.telemetryEmitAccum >= 0.055) {
      this.telemetryEmitAccum = 0;
      this.emitTelemetry(s.gear, isWrongWay, isSpeeding, activeZoneLimit);
    }
  }

  private render() {
    const ctx = this.ctx;
    const width = this.viewW;
    const height = this.viewH;
    if (width === 0 || height === 0) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (this.timeOfDay === 'midnight') {
      ctx.fillStyle = '#030712';
    } else if (this.timeOfDay === 'night') {
      ctx.fillStyle = '#090d16';
    } else if (this.timeOfDay === 'sunset') {
      ctx.fillStyle = '#3f1d24';
    } else if (this.timeOfDay === 'sunrise') {
      ctx.fillStyle = '#3b2618';
    } else if (this.timeOfDay === 'afternoon') {
      ctx.fillStyle = '#1b512d';
    } else {
      ctx.fillStyle = '#14532d';
    }
    ctx.fillRect(0, 0, width, height);

    const s = this.physics.state;
    ctx.save();
    ctx.translate(width / 2, height / 2);

    const scale = 5.0 * Math.max(0.75, Math.min(1.4, Math.min(width, height) / 420));
    ctx.scale(scale, scale);

    if (this.cameraMode !== 7) {
      ctx.rotate(s.heading - Math.PI + this.cameraYawOffset * 0.45);
    }
    ctx.translate(-s.x, -s.z);

    // Statewide Coastlines (Bay of Bengal & Indian Ocean)
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(295000, -300000, 90000, 700000);
    ctx.fillRect(-120000, 326000, 520000, 90000);

    // Divided 20m Road Network (Inner Kongu Trunk Grid)
    ctx.fillStyle = '#27272a';
    ROAD_NETWORK.verticalX.forEach((vx) =>
      ctx.fillRect(vx - 10, ROAD_NETWORK.gridMinZ, 20, ROAD_NETWORK.gridMaxZ - ROAD_NETWORK.gridMinZ)
    );
    ROAD_NETWORK.horizontalZ.forEach((hz) =>
      ctx.fillRect(ROAD_NETWORK.gridMinX, hz - 10, ROAD_NETWORK.gridMaxX - ROAD_NETWORK.gridMinX, 20)
    );

    // Statewide Multi-Lane Highway Corridors (NH-44, NH-544, NH-181, NH-83, NH-38, etc.)
    HIGHWAY_CORRIDORS.forEach((cor) => {
      const samples = getCorridorSamples(cor.id);
      if (samples.length < 2) return;
      ctx.save();
      ctx.strokeStyle = cor.zone === 'hill' ? '#334155' : '#27272a';
      ctx.lineWidth = cor.width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(samples[0].x, samples[0].z);
      for (let i = 1; i < samples.length; i += 2) {
        ctx.lineTo(samples[i].x, samples[i].z);
      }
      ctx.lineTo(samples[samples.length - 1].x, samples[samples.length - 1].z);
      ctx.stroke();
      if (cor.divided) {
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    });

    // Curved Mountain Hairpins
    CURVED_ROADS.forEach((seg) => {
      if (seg.points.length < 2) return;
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = seg.width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(seg.points[0].x, seg.points[0].z);
      for (let i = 1; i < seg.points.length; i++) {
        ctx.lineTo(seg.points[i].x, seg.points[i].z);
      }
      ctx.stroke();
      ctx.restore();
    });

    // Highway Facility Interactions (nearby only)
    HIGHWAY_FACILITIES.forEach((fac) => {
      if (Math.abs(fac.x - s.x) > 450 || Math.abs(fac.z - s.z) > 450) return;
      ctx.save();
      ctx.translate(fac.x, fac.z);
      ctx.fillStyle =
        fac.type === 'police_check'
          ? '#1d4ed8'
          : fac.type === 'construction'
            ? '#ea580c'
            : fac.type === 'petrol'
              ? '#eab308'
              : fac.type === 'rest_stop'
                ? '#10b981'
                : fac.type === 'school_zone'
                  ? '#f59e0b'
                  : fac.type === 'hospital'
                    ? '#ef4444'
                    : fac.type === 'flood_zone'
                      ? '#0ea5e9'
                      : '#64748b';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 2.6px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        fac.type === 'police_check'
          ? 'POLICE'
          : fac.type === 'construction'
            ? 'WORK 40'
            : fac.type === 'school_zone'
              ? 'SCHOOL 30'
              : fac.type === 'hospital'
                ? 'HOSPITAL'
                : fac.type === 'flood_zone'
                  ? 'FLOOD'
                  : fac.type.toUpperCase(),
        0,
        -5.5
      );
      ctx.restore();
    });

    // Bus Stops (nearby only)
    const activeStopId = this.getActiveStop().id;
    BUS_STOPS.forEach((stop) => {
      if (Math.abs(stop.x - s.x) > 450 || Math.abs(stop.z - s.z) > 450) return;
      const isActive = activeStopId === stop.id;
      ctx.beginPath();
      ctx.arc(stop.x, stop.z, stop.radius, 0, Math.PI * 2);
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = isActive ? '#10b981' : '#64748b';
      ctx.stroke();
      if (isActive) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
        ctx.fill();
      }
      ctx.fillStyle = isActive ? '#fbbf24' : '#cbd5e1';
      ctx.font = 'bold 3.2px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stop.nameEn, stop.x, stop.z - stop.radius - 1);
    });

    // AI Traffic
    for (let i = 0; i < this.activeTrafficLimit; i++) {
      const v = this.traffic[i];
      ctx.save();
      ctx.translate(v.x, v.z);
      ctx.rotate(
        v.heading !== undefined
          ? -v.heading
          : v.lane === 'vertical'
            ? v.dir === 1
              ? 0
              : Math.PI
            : v.dir === 1
              ? Math.PI / 2
              : -Math.PI / 2
      );
      ctx.fillStyle = v.type === 'auto' ? '#facc15' : v.color;
      const w = v.type === 'bike' ? 0.8 : v.type === 'bus' ? 2.3 : 1.7;
      const len = v.type === 'bike' ? 1.8 : v.type === 'bus' ? 8.5 : 3.2;
      ctx.fillRect(-w / 2, -len / 2, w, len);
      ctx.restore();
    }

    // Convoy Peer Buses
    this.convoyPeers.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.z);
      ctx.rotate(-p.heading);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-1.25, -4.7, 2.5, 9.4);
      ctx.restore();
      ctx.fillStyle = '#bae6fd';
      ctx.font = 'bold 2.8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.driverName.split(' ')[0], p.x, p.z - 6.5);
    });

    // Player Bus
    const bodyHex = this.activeCustomization
      ? `#${this.activeCustomization.bodyColorHex.toString(16).padStart(6, '0')}`
      : this.currentLivery.primaryColor;
    const stripeHex = this.activeCustomization
      ? `#${this.activeCustomization.stripeColorHex.toString(16).padStart(6, '0')}`
      : this.currentLivery.secondaryColor;

    ctx.save();
    ctx.translate(s.x, s.z);
    ctx.rotate(-s.heading);
    ctx.fillStyle = bodyHex;
    ctx.fillRect(-1.25, -4.7, 2.5, 9.4);
    ctx.fillStyle = stripeHex;
    ctx.fillRect(-1.25, -2.5, 2.5, 3.5);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-1.15, 3.5, 2.3, 1.1);

    if (this.headlightsOn || this.parkingLightsOn) {
      ctx.fillStyle = this.highBeam ? '#fef9c3' : this.headlightsOn ? '#fde047' : '#f59e0b';
      ctx.fillRect(-1.05, 4.5, 0.35, 0.22);
      ctx.fillRect(0.7, 4.5, 0.35, 0.22);
      if (this.headlightsOn) {
        const reach = this.highBeam ? 30 : 20;
        const spread = this.highBeam ? 6.2 : 4.2;
        ctx.fillStyle = this.highBeam ? 'rgba(254, 240, 138, 0.24)' : 'rgba(254, 240, 138, 0.16)';
        ctx.beginPath();
        ctx.moveTo(-0.9, 4.7);
        ctx.lineTo(-spread, 4.7 + reach);
        ctx.lineTo(spread, 4.7 + reach);
        ctx.lineTo(0.9, 4.7);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (s.isBraking || this.headlightsOn || this.parkingLightsOn) {
      ctx.fillStyle = s.isBraking ? '#ef4444' : '#991b1b';
      ctx.fillRect(-1.02, -4.72, 0.36, 0.18);
      ctx.fillRect(0.66, -4.72, 0.36, 0.18);
    }
    if (s.gear === 'R') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-0.56, -4.72, 0.24, 0.16);
      ctx.fillRect(0.32, -4.72, 0.24, 0.16);
    }
    const blink = Math.sin(performance.now() * 0.0085) > 0;
    if ((s.leftIndicator || s.hazardLights) && blink) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(1.04, 4.5, 0.25, 0.25);
      ctx.fillRect(1.04, -4.7, 0.25, 0.25);
    }
    if ((s.rightIndicator || s.hazardLights) && blink) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-1.28, 4.5, 0.25, 0.25);
      ctx.fillRect(-1.28, -4.7, 0.25, 0.25);
    }
    if (s.doorOpen) {
      ctx.fillStyle = '#10b981';
      ctx.fillRect(1.25, 2.2, 0.4, 1.0);
    }
    ctx.restore();
    ctx.restore();

    if (this.rainIntensity > 0.12) {
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${(0.65 * this.rainIntensity).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      const now = performance.now() * 0.001;
      const dropCount = Math.max(20, Math.round(160 * this.rainIntensity));
      ctx.beginPath();
      for (let i = 0; i < dropCount; i++) {
        const rx = ((i * 47 + now * 120) % (width + 60)) - 30;
        const ry = (i * 31 + now * 980) % height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + 26);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (this.mistIntensity > 0.15) {
      ctx.save();
      ctx.fillStyle = `rgba(203, 213, 225, ${(0.28 * this.mistIntensity).toFixed(2)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    if (this.lightningFlashDuration > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(240, 249, 255, 0.45)';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  public dispose() {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
    }
    if (this.orientationResizeTimer) {
      window.clearTimeout(this.orientationResizeTimer);
    }
    this.pendingTimeouts.forEach((id) => window.clearTimeout(id));
    this.pendingTimeouts.clear();
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationResize);
    document.removeEventListener('fullscreenchange', this.handleOrientationResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    if (this.canvas && this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
