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
import { FacilityPrompt, GameTelemetry, ReplayFrame, RuleAlertEvent } from './gameEngine';
import { getCockpitVariantProfile } from './textures';
import { checkWrongWay, getSignalState, getZoneSpeedLimit, navigationGraph } from './navigationSystem';
import { ConvoyPeerTelemetry } from './convoySync';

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
  private nearFacilityPrompt: FacilityPrompt | null = null;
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
      this.physics.setBusSpecs(spec.weightKg, spec.lengthMeters);
    }

    this.totalPassengersTarget = route.stops.reduce((acc, sid) => {
      const stop = BUS_STOPS.find((st) => st.id === sid);
      return acc + (stop ? stop.passengersWaiting : 5);
    }, 0);

    const firstStopId = route.stops[0];
    const firstStop = BUS_STOPS.find((s) => s.id === firstStopId) || BUS_STOPS[0];
    this.physics.reset(firstStop.x, firstStop.z, firstStop.idealHeading);
    this.computeRouteLegDistances(route);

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
    }
  }

  public async preloadWorldAsync(onProgress?: (pct: number) => void): Promise<void> {
    if (onProgress) onProgress(1);
  }

  public setGameMode(mode: GameMode) {
    this.gameMode = mode;
  }

  public setShowcaseOrbit(_active: boolean, _heroMode: boolean = false) {}
  public setShowcasePreset(
    _preset: 'front' | 'rear' | 'left' | 'right' | 'interior' | 'cockpit' | 'showroom_hero'
  ) {}
  public setShowcaseAtmosphere(_timeOfDay: TimeOfDayId, _weather: WeatherId) {}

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
    this.activeTrafficLimit = Math.min(
      this.traffic.length,
      densityMap[settings.trafficDensity ?? 'normal']
    );
    this.trafficSpeedMult = TRAFFIC_SPEED_MULTS[settings.trafficSpeed ?? 'normal'] ?? 1.0;
  }

  public applyUpgrades(equippedIds: string[]) {
    const torqueBonus = equippedIds.includes('engine_stage2') ? 1.16 : 1.0;
    const brakeBonus = equippedIds.includes('abs_brakes') ? 1.18 : 1.0;
    const gripBonus = equippedIds.includes('monsoon_tires') ? 0.16 : 0;
    const fuelSaverMult = equippedIds.includes('aux_fuel_tank') ? 0.7 : 1.0;
    this.fareBonusMult = equippedIds.includes('interior_comfort') ? 1.18 : 1.0;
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
    }, 150);
  };

  private handleResize = () => {
    if (!this.mount || !this.canvas) return;
    const rect = this.mount.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || this.mount.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || this.mount.clientHeight || window.innerHeight));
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

  public playAirHorn() {
    busAudio.playHorn(this.activeHornId);
  }

  public startAirHorn() {
    busAudio.startHorn(this.activeHornId);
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
    const isNearPetrol = this.nearFacilityPrompt?.type === 'petrol';
    if (this.physics.state.fuelPct >= 98) {
      this.triggerRuleAlert('DIESEL TANK ALREADY FULL', 0, false);
      return;
    }
    if (!isNearPetrol && this.physics.state.fuelPct > 25) {
      this.triggerRuleAlert('VISIT PETROL BUNK TO REFUEL ABOVE 25%', 0, false);
      return;
    }
    const est = calculateRefuelEstimate(this.physics.state.fuelPct, isNearPetrol);
    const cost = est.cost || (isNearPetrol ? 65 : 140);
    this.physics.refuel(100);
    this.fuelSpentTrip += cost;
    this.triggerRuleAlert(
      isNearPetrol
        ? `DIESEL +${est.liters}L FULL TANK (-₹${cost})`
        : `ROADSIDE EMERGENCY +${est.liters}L (-₹${cost})`,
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
    this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
    this.resetCameraLook();
  }

  public setCameraMode(mode: number) {
    this.cameraMode = Math.max(0, Math.min(CAMERA_MODES.length - 1, mode));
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
      this.physics.setBusSpecs(spec.weightKg, spec.lengthMeters);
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
    this.nearFacilityPrompt = null;
    this.wrongWayCooldown = 0;
    this.speedFineCooldown = 0;
    this.redLightCooldown = 0;
    this.lastRedLightJunction = '';
    this.ruleAlertTimer = 0;
    this.announcementTimer = 0;
    this.ignitionReminderCooldown = 0;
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

  private startBoardingSequence() {
    const stop = this.getActiveStop();
    const stopId = stop ? stop.id : 'stop';
    if (this.boardingStopId !== stopId) {
      const currentOnboard = this.physics.state.passengersOnboard;
      if (currentOnboard > 2 && this.currentStopIndex > 0) {
        const alighting = Math.max(1, Math.round(currentOnboard * 0.35));
        this.physics.setPassengersCount(Math.max(0, currentOnboard - alighting));
      }
      this.boardingStopId = stopId;
      this.boardingTargetCount = stop ? stop.passengersWaiting : 4;
      this.boardingDoneCount = 0;
      this.boardingFareAccum = 0;
    }
    this.isBoardingActive = true;
    this.boardingTimer = 0.28;
  }

  private stepStopBoarding() {
    const stop = this.getActiveStop();
    const rate = stop ? stop.ticketRate : 25;
    const stepPax = this.boardingTargetCount > 10 ? 2 : 1;
    const actualAdd = Math.min(stepPax, Math.max(0, this.boardingTargetCount - this.boardingDoneCount));
    if (actualAdd > 0) {
      this.boardingDoneCount += actualAdd;
      this.passengersBoardedTotal += actualAdd;
      this.physics.setPassengersCount(Math.min(62, this.physics.state.passengersOnboard + actualAdd));
      this.ticketsIssued += actualAdd;
      const fare = Math.round(actualAdd * rate * this.fareBonusMult);
      this.boardingFareAccum += fare;
      this.totalEarnings += fare;
      busAudio.playTicketPunch();
    }
    if (this.boardingDoneCount >= this.boardingTargetCount) {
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
    const count = this.boardingDoneCount > 0 ? this.boardingDoneCount : (stop ? stop.passengersWaiting : 4);
    if (this.boardingDoneCount === 0) {
      const rate = stop ? stop.ticketRate : 25;
      this.passengersBoardedTotal += count;
      this.physics.setPassengersCount(Math.min(62, this.physics.state.passengersOnboard + count));
      this.ticketsIssued += count;
      this.totalEarnings += Math.round(count * rate * this.fareBonusMult);
      busAudio.playTicketPunch();
    }
    this.scheduleTimeout(() => busAudio.playFareChime(), 160);

    if (this.currentStopIndex < this.activeRoute.stops.length - 1) {
      this.currentStopIndex++;
      const nextStop = this.getActiveStop();
      if (nextStop) {
        this.announcementText = `Departing for ${nextStop.nameEn} (${nextStop.nameTa})`;
        this.announcementTimer = 4.5;
        busAudio.announceBusStop(nextStop.nameEn, true);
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
    const dist = Math.hypot(s.x - activeStop.x, s.z - activeStop.z);
    const advice = navigationGraph.computeAdvice(s.x, s.z, s.heading, activeStop, this.elapsedSec);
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
      convoyPeers: this.convoyPeers.map((p) => ({
        peerId: p.peerId,
        driverName: p.driverName,
        x: p.x,
        z: p.z,
        speedKmh: p.speedKmh,
      })),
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
    if (effThrottle > 0 && !this.physics.state.engineRunning && this.ignitionReminderCooldown <= 0) {
      this.ignitionReminderCooldown = 3.0;
      this.triggerRuleAlert('PRESS [I] TO TURN IGNITION KEY & START ENGINE!', 0, false);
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
          if (outcome.report) this.latestCrashReport = outcome.report;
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
    if (this.ruleAlertTimer > 0) {
      this.ruleAlertTimer -= dt;
      if (this.ruleAlertTimer <= 0) this.ruleAlert = null;
    }
    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) this.announcementText = null;
    }

    const s = this.physics.state;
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
    for (const fac of HIGHWAY_FACILITIES) {
      if (Math.hypot(s.x - fac.x, s.z - fac.z) <= fac.radius) {
        foundFacility = { type: fac.type, name: fac.name };
        if (fac.type === 'toll' && this.lastTollPaidId !== fac.id) {
          this.lastTollPaidId = fac.id;
          const fee = fac.fee || 35;
          this.tollsPaidTrip += fee;
          busAudio.playTollBeep();
          this.triggerRuleAlert(`FASTag TOLL PAID: ₹${fee}`, 0, false);
        } else if (fac.type === 'police_check' && this.lastPoliceCheckId !== fac.id) {
          this.lastPoliceCheckId = fac.id;
          const nightLightsMissing = isNightNow && !this.headlightsOn;
          if (s.speedKmh > 65 || nightLightsMissing || s.healthPct < 35) {
            this.triggerRuleAlert(
              nightLightsMissing ? 'POLICE CHALLAN: NO HEADLIGHTS AT NIGHT!' : 'POLICE CHECK: SPEED/SAFETY FINE!',
              TRAFFIC_RULES.policeCheckFine,
              true
            );
          } else {
            this.triggerRuleAlert('TN POLICE INSPECTION PASSED (+₹50)', TRAFFIC_RULES.policeCleanBonus, false);
          }
        }
        break;
      }
    }
    this.nearFacilityPrompt = foundFacility;

    const baseZoneLimit = getZoneSpeedLimit(s.x, s.z);
    const activeZoneLimit =
      foundFacility?.type === 'construction' ? Math.min(baseZoneLimit, 40) : baseZoneLimit;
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

    // Highway Facilities (nearby only)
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
                : '#64748b';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 2.6px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(fac.type === 'police_check' ? 'POLICE' : fac.type === 'construction' ? 'WORK 40' : fac.type.toUpperCase(), 0, -5.5);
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
