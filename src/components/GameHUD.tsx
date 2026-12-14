import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Briefcase,
  Building2,
  Bus,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coffee,
  CornerUpLeft,
  CornerUpRight,
  DoorOpen,
  Droplets,
  Eye,
  Film,
  Fuel,
  Info,
  KeyRound,
  Lightbulb,
  MapPin,
  Maximize2,
  Megaphone,
  Minimize2,
  Moon,
  Navigation,
  Pause,
  PhoneCall,
  Play,
  Radio,
  RotateCcw,
  RotateCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  Ticket,
  Users,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BUS_STOPS,
  CAMERA_MODES,
  CURVED_ROADS,
  FM_RADIO_STATIONS,
  HIGHWAY_CORRIDORS,
  HORN_OPTIONS,
  ROAD_NETWORK,
  TIME_OF_DAY_PRESETS,
  TimeOfDayId,
  WEATHER_PRESETS,
  WeatherId,
  getCorridorSamples,
} from '../game/constants';
import {
  DriverOutboundActionId,
  FESTIVAL_PROFILES,
  LuggageBalance,
  PreTripCheckId,
  ReplayCameraMode,
  SEASON_PROFILES,
} from '../game/controlRoomSystem';
import { GameTelemetry, SpecialCameraView } from '../game/gameEngine';
import {
  CockpitHudMode,
  HudLayoutMode,
  SteeringControlMode,
  calculateRepairCost,
  calculateWashCost,
} from '../game/gameStore';
import {
  DEFAULT_HUD_EDITOR_CONFIG,
  HudEditorConfig,
  HudElementId,
} from '../game/hudLayoutConfig';
import {
  clampResponsive,
  classifyViewport,
  getViewportDimensions,
  resolveSyncedHudScale,
} from '../game/responsiveHud';

interface HudDialTick {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  lx: number;
  ly: number;
  major: boolean;
  redZone: boolean;
  label?: string;
}

function polarDialPoint(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [
    Number((cx + Math.cos(rad) * r).toFixed(2)),
    Number((cy + Math.sin(rad) * r).toFixed(2)),
  ];
}

function buildDialArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const [sx, sy] = polarDialPoint(cx, cy, r, startDeg);
  const [ex, ey] = polarDialPoint(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${largeArc} 1 ${ex} ${ey}`;
}

function buildHudDialTicks(opts: {
  cx: number;
  cy: number;
  outerR: number;
  innerMajor: number;
  innerMinor: number;
  labelR: number;
  maxVal: number;
  step: number;
  majorStep: number;
  redFrom: number;
}): HudDialTick[] {
  const ticks: HudDialTick[] = [];
  const count = Math.round(opts.maxVal / opts.step);
  for (let i = 0; i <= count; i++) {
    const val = i * opts.step;
    const pct = val / opts.maxVal;
    const angleDeg = -135 + pct * 270;
    const major = Math.abs(val % opts.majorStep) < 0.001;
    const [x1, y1] = polarDialPoint(opts.cx, opts.cy, opts.outerR, angleDeg);
    const [x2, y2] = polarDialPoint(
      opts.cx,
      opts.cy,
      major ? opts.innerMajor : opts.innerMinor,
      angleDeg,
    );
    const [lx, ly] = polarDialPoint(opts.cx, opts.cy, opts.labelR, angleDeg);
    ticks.push({
      key: `${val}`,
      x1,
      y1,
      x2,
      y2,
      lx,
      ly,
      major,
      redZone: val >= opts.redFrom,
      label: major ? `${Math.round(val)}` : undefined,
    });
  }
  return ticks;
}

const HUD_RPM_TICKS = buildHudDialTicks({
  cx: 50,
  cy: 50,
  outerR: 42,
  innerMajor: 35,
  innerMinor: 38.5,
  labelR: 27.5,
  maxVal: 30,
  step: 2.5,
  majorStep: 5,
  redFrom: 23,
});
const HUD_RPM_SCALE_ARC = buildDialArcPath(50, 50, 42, -135, 135);
const HUD_RPM_REDLINE_ARC = buildDialArcPath(50, 50, 40.5, -135 + (23 / 30) * 270, 135);

const HUD_SPEEDO_TICKS_KMH = buildHudDialTicks({
  cx: 56,
  cy: 56,
  outerR: 48,
  innerMajor: 40.5,
  innerMinor: 44,
  labelR: 32,
  maxVal: 120,
  step: 10,
  majorStep: 20,
  redFrom: 90,
});
const HUD_SPEEDO_TICKS_MPH = buildHudDialTicks({
  cx: 56,
  cy: 56,
  outerR: 48,
  innerMajor: 40.5,
  innerMinor: 44,
  labelR: 32,
  maxVal: 80,
  step: 10,
  majorStep: 20,
  redFrom: 60,
});
const HUD_SPEEDO_SCALE_ARC = buildDialArcPath(56, 56, 48, -135, 135);
const HUD_SPEEDO_RED_ARC = buildDialArcPath(56, 56, 46.5, -135 + 0.75 * 270, 135);

interface GameHUDProps {
  telemetry: GameTelemetry;
  dailyMissionBanner?: string | null;
  steeringMode: SteeringControlMode;
  steeringWheelSize?: number;
  steeringWheelOffsetX?: number;
  steeringWheelOffsetY?: number;
  hudOpacity: number;
  hudScale?: number;
  hudLayout?: HudLayoutMode;
  hudEditorConfig?: HudEditorConfig;
  cockpitHudMode?: CockpitHudMode;
  onToggleCockpitHudMode?: () => void;
  showDashboardHud?: boolean;
  onToggleDashboardHud?: () => void;
  vibrationEnabled: boolean;
  showPerformanceHud?: boolean;
  onAirHorn: () => void;
  onStartAirHorn: () => void;
  onStopAirHorn: () => void;
  onConductorWhistle: () => void;
  onToggleDoors: () => void;
  onToggleLuggage?: () => void;
  onToggleReverse: () => void;
  onToggleParkingBrake: () => void;
  onToggleRetarder?: () => void;
  onShiftGearUp: () => void;
  onShiftGearDown: () => void;
  onRefuel: () => void;
  onToggleIgnition: () => void;
  onCycleRadio: () => void;
  onSelectRadio: (id: number) => void;
  onRestBreak: () => void;
  onRepairRoadside: () => void;
  onWashRoadside: () => void;
  onInspectBus?: () => void;
  onExitInspect?: () => void;
  onInspectPreset?: (preset: 'front' | 'rear' | 'left' | 'right') => void;
  onInspectOrbitDrag?: (dxNorm: number, dyNorm: number, zoomDelta?: number) => void;
  onSelectTerminalBay?: (stopId: string, bayNumber: number) => void;
  onAdjustSeat: (deltaY: number) => void;
  onToggleMirror: () => void;
  onAdjustMirrorAngle?: (deltaYaw: number, deltaPitch: number) => void;
  onPeekMirror: (side: 'left' | 'right' | null) => void;
  onCycleWiperSpeed?: () => void;
  onToggleSeatbelt?: () => void;
  onToggleCabinLight?: () => void;
  onCycleDashBrightness?: () => void;
  onResetTripMeter?: () => void;
  onCockpitTap?: (clientX: number, clientY: number) => boolean;
  onAnnounceStop: () => void;
  onToggleReplayPause: () => void;
  onScrubReplay: (pct: number) => void;
  onSetReplaySpeed: (mult: 1 | 2) => void;
  onExitReplay: () => void;
  onSetReplayCameraMode?: (mode: ReplayCameraMode) => void;
  onJumpReplayBookmark?: (tSec: number) => void;
  onTogglePreTripItem?: (id: PreTripCheckId) => void;
  onCompletePreTrip?: () => void;
  onSkipPreTrip?: () => void;
  onRespondControlRoom?: (choiceId: string) => void;
  onCallControlRoom?: (actionId: DriverOutboundActionId) => void;
  onRebalanceLuggage?: (balance: LuggageBalance) => void;
  onToggleWindows?: () => void;
  onToggleCurtains?: () => void;
  onToggleAc?: () => void;
  onToggleReadingLights?: () => void;
  onToggleSeatRecliners?: () => void;
  onRequestRecovery?: (mode: 'mechanic' | 'tow') => void;
  onRefuelOption?: (mode: '500' | '1500' | '25pct' | '50pct' | 'full') => void;
  onCycleCamera: () => void;
  onSetCameraMode: (mode: number) => void;
  onSetSpecialCameraView?: (view: SpecialCameraView) => void;
  onCameraLookDelta: (dxNorm: number, dyNorm: number) => void;
  onResetCameraLook: () => void;
  onSetTimeOfDay: (t: TimeOfDayId) => void;
  onSetWeather: (w: WeatherId) => void;
  onCycleWeather: () => void;
  onToggleHeadlights: () => void;
  onToggleParkingLights?: () => void;
  onToggleHighBeam: () => void;
  onToggleLeftIndicator: () => void;
  onToggleRightIndicator: () => void;
  onToggleHazardLights: () => void;
  onToggleCruiseControl: () => void;
  onToggleWipers: () => void;
  onSelectHorn: (id: number) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onMobileInput: (
    th: number,
    st: number,
    br: boolean | number,
    rev: boolean,
    clutch?: boolean,
    handbrake?: boolean
  ) => void;
}

interface TouchInputState {
  throttle: number;
  steer: number;
  brake: boolean | number;
  reverse: boolean;
  clutch: boolean;
  handbrake: boolean;
}

const WINDSHIELD_DROPS = Array.from({ length: 48 }, (_, i) => ({
  xFrac: ((i * 73 + 19) % 97) / 97,
  yFrac: ((i * 41 + 11) % 89) / 89,
  radius: 1.6 + (i % 4) * 0.9,
  speedMult: 0.7 + ((i * 29) % 10) * 0.08,
  seed: i * 1.37,
}));

export function GameHUD({
  telemetry,
  dailyMissionBanner,
  steeringMode,
  steeringWheelSize = 1.0,
  steeringWheelOffsetX = 0,
  steeringWheelOffsetY = 0,
  hudOpacity,
  hudScale = 1.0,
  hudLayout = 'standard',
  hudEditorConfig,
  cockpitHudMode = 'full_cockpit',
  onToggleCockpitHudMode,
  showDashboardHud = true,
  onToggleDashboardHud,
  vibrationEnabled,
  showPerformanceHud = false,
  onAirHorn,
  onStartAirHorn,
  onStopAirHorn,
  onConductorWhistle,
  onToggleDoors,
  onToggleLuggage,
  onToggleReverse,
  onToggleParkingBrake,
  onShiftGearUp,
  onShiftGearDown,
  onRefuel,
  onToggleIgnition,
  onCycleRadio,
  onSelectRadio,
  onRestBreak,
  onRepairRoadside,
  onWashRoadside,
  onInspectBus,
  onExitInspect,
  onInspectPreset,
  onInspectOrbitDrag,
  onSelectTerminalBay,
  onAdjustSeat,
  onToggleMirror,
  onAdjustMirrorAngle,
  onPeekMirror,
  onCycleWiperSpeed,
  onToggleSeatbelt,
  onToggleCabinLight,
  onCycleDashBrightness,
  onResetTripMeter,
  onCockpitTap,
  onAnnounceStop,
  onToggleReplayPause,
  onScrubReplay,
  onSetReplaySpeed,
  onExitReplay,
  onSetReplayCameraMode,
  onJumpReplayBookmark,
  onTogglePreTripItem,
  onCompletePreTrip,
  onSkipPreTrip,
  onRespondControlRoom,
  onCallControlRoom,
  onRebalanceLuggage,
  onToggleWindows,
  onToggleCurtains,
  onToggleAc,
  onToggleReadingLights,
  onToggleSeatRecliners,
  onRequestRecovery,
  onRefuelOption,
  onCycleCamera,
  onSetCameraMode,
  onSetSpecialCameraView,
  onCameraLookDelta,
  onResetCameraLook,
  onSetTimeOfDay,
  onSetWeather,
  onCycleWeather,
  onToggleHeadlights,
  onToggleParkingLights,
  onToggleHighBeam,
  onToggleLeftIndicator,
  onToggleRightIndicator,
  onToggleHazardLights,
  onToggleCruiseControl,
  onToggleWipers,
  onSelectHorn,
  isMuted,
  onToggleMute,
  onPause,
  onToggleRetarder,
  onMobileInput,
}: GameHUDProps) {
  const [isMapZoomed, setIsMapZoomed] = useState(false);
  const [showBusInfoSheet, setShowBusInfoSheet] = useState(false);
  const [showDepartureBoard, setShowDepartureBoard] = useState(false);
  const [showControlRoomModal, setShowControlRoomModal] = useState(false);
  const [showPreTripModal, setShowPreTripModal] = useState(true);
  const [showFuelPumpModal, setShowFuelPumpModal] = useState(false);
  const [activeMenu, setActiveMenu] = useState<'none' | 'camera' | 'drawer' | 'horn' | 'radio' | 'cab'>('none');
  const toggleMenu = (menu: 'camera' | 'drawer' | 'horn' | 'radio' | 'cab') => {
    setActiveMenu((prev) => (prev === menu ? 'none' : menu));
  };
  const showHornMenu = activeMenu === 'horn';
  const showCameraMenu = activeMenu === 'camera';
  const showRadioMenu = activeMenu === 'radio';
  const showCabMenu = activeMenu === 'cab';
  const showMobileDrawer = activeMenu === 'drawer';
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [viewportDims, setViewportDims] = useState<{ width: number; height: number }>(() =>
    getViewportDimensions()
  );
  useEffect(() => {
    const syncViewport = () => setViewportDims(getViewportDimensions());
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);
  const vp = useMemo(
    () => classifyViewport(viewportDims.width, viewportDims.height),
    [viewportDims.width, viewportDims.height]
  );
  const [wheelSteerVisual, setWheelSteerVisual] = useState(0);
  const [pedalPressed, setPedalPressed] = useState<{ gas: boolean; brake: boolean; clutch: boolean; horn: boolean }>({
    gas: false,
    brake: false,
    clutch: false,
    horn: false,
  });
  const [tiltPermitted, setTiltPermitted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const doe = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    return !doe?.requestPermission;
  });

  // Combined multi-touch control state so simultaneous inputs never cancel each other
  const controlsRef = useRef<TouchInputState>({
    throttle: 0,
    steer: 0,
    brake: 0,
    reverse: false,
    clutch: false,
    handbrake: false,
  });

  const wheelPointerIdRef = useRef<number | null>(null);
  const wheelPrevAngleRef = useRef<number>(0);
  const wheelAccumDegRef = useRef<number>(0);
  const wheelReleaseRafRef = useRef<number | null>(null);
  const arrowSteerHeldRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const lookPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const lookStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const lastLookTapRef = useRef<number>(0);
  const inspectStageRef = useRef<HTMLDivElement | null>(null);
  const inspectDragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });
  const wiperCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const telemetryRef = useRef<GameTelemetry>(telemetry);
  telemetryRef.current = telemetry;
  const [visibleCrashId, setVisibleCrashId] = useState<string | null>(null);
  const latestCrash = telemetry.latestCrashReport;

  useEffect(() => {
    if (!latestCrash) {
      setVisibleCrashId(null);
      return;
    }
    setVisibleCrashId(latestCrash.id);
    const timer = window.setTimeout(() => {
      setVisibleCrashId((curr) => (curr === latestCrash.id ? null : curr));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [latestCrash]);

  const haptic = useCallback(
    (ms = 12) => {
      if (vibrationEnabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(ms);
        } catch {
          // Ignore unsupported vibrate errors
        }
      }
    },
    [vibrationEnabled]
  );

  const pushTouchInputs = useCallback(() => {
    const c = controlsRef.current;
    onMobileInput(c.throttle, c.steer, c.brake, c.reverse, c.clutch, c.handbrake);
  }, [onMobileInput]);

  const updateTouchField = useCallback(
    (patch: Partial<TouchInputState>) => {
      controlsRef.current = { ...controlsRef.current, ...patch };
      pushTouchInputs();
    },
    [pushTouchInputs]
  );

  // Sync fullscreen status listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    haptic(14);
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore browser fullscreen restriction
    }
  };

  // Device orientation listener for 'tilt' steering mode
  useEffect(() => {
    if (steeringMode !== 'tilt' || !tiltPermitted) return;
    const handleOrient = (ev: DeviceOrientationEvent) => {
      const isLandscape = window.innerWidth >= window.innerHeight;
      const rawTilt = isLandscape ? ev.beta ?? 0 : ev.gamma ?? 0;
      // Deadzone 4 deg, full lock at 32 deg; positive beta/gamma tilts right -> steer = -1 (right turn in BusPhysics)
      const absTilt = Math.abs(rawTilt);
      if (absTilt < 4) {
        controlsRef.current.steer = 0;
        setWheelSteerVisual(0);
      } else {
        const norm = Math.max(-1, Math.min(1, ((absTilt - 4) / 28) * Math.sign(rawTilt)));
        const steerVal = -norm;
        controlsRef.current.steer = steerVal;
        setWheelSteerVisual(steerVal);
      }
      pushTouchInputs();
    };
    window.addEventListener('deviceorientation', handleOrient);
    return () => {
      window.removeEventListener('deviceorientation', handleOrient);
      controlsRef.current.steer = 0;
      setWheelSteerVisual(0);
      pushTouchInputs();
    };
  }, [steeringMode, tiltPermitted, pushTouchInputs]);

  const requestTiltPermission = async () => {
    const doe = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (doe?.requestPermission) {
      try {
        const res = await doe.requestPermission();
        setTiltPermitted(res === 'granted');
      } catch {
        setTiltPermitted(false);
      }
    } else {
      setTiltPermitted(true);
    }
  };

  // Clear stuck inputs on blur/visibility change & unmount
  useEffect(() => {
    const clearAll = () => {
      if (wheelReleaseRafRef.current !== null) {
        window.cancelAnimationFrame(wheelReleaseRafRef.current);
        wheelReleaseRafRef.current = null;
      }
      wheelPointerIdRef.current = null;
      lookPointerRef.current = null;
      wheelAccumDegRef.current = 0;
      arrowSteerHeldRef.current = { left: false, right: false };
      controlsRef.current = { throttle: 0, steer: 0, brake: 0, reverse: false, clutch: false, handbrake: false };
      setWheelSteerVisual(0);
      setPedalPressed({ gas: false, brake: false, clutch: false, horn: false });
      onStopAirHorn();
      pushTouchInputs();
    };
    const onVisChange = () => {
      if (document.hidden) clearAll();
    };
    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', onVisChange);
      if (wheelReleaseRafRef.current !== null) {
        window.cancelAnimationFrame(wheelReleaseRafRef.current);
        wheelReleaseRafRef.current = null;
      }
    };
  }, [onStopAirHorn, pushTouchInputs]);

  // Windshield Weather & Wiper Visibility Overlay (active only in standard cockpit/dash cams when wet/misty)
  const isInteriorView =
    (telemetry.cameraMode === 0 || telemetry.cameraMode === 1) &&
    (!telemetry.specialCameraView || telemetry.specialCameraView === 'none');
  const hasWindshieldFx =
    telemetry.windshieldOcclusion > 0.015 ||
    telemetry.rainIntensity > 0.02 ||
    telemetry.mistIntensity > 0.02 ||
    telemetry.wipersOn;

  useEffect(() => {
    const canvas = wiperCanvasRef.current;
    if (!canvas) return;
    if (!isInteriorView || !hasWindshieldFx) {
      const ctx = canvas.getContext('2d');
      if (ctx && canvas.width > 0 && canvas.height > 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let dropScroll = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const t = telemetryRef.current;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        const dpr = Math.min(1.5, window.devicePixelRatio || 1);
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          const occ = t.windshieldOcclusion;
          const rain = t.rainIntensity;
          const mist = t.mistIntensity;
          const phase = t.wiperSweepPhase;

          // Subtle windshield mist / condensation veil scaled strictly by occlusion & mist
          const hazeAlpha = Math.min(0.42, occ * 0.38 + mist * 0.14);
          if (hazeAlpha > 0.01) {
            ctx.fillStyle = `rgba(205, 222, 236, ${hazeAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, w, h * 0.92);
          }

          // Rain droplets & speed streaks across the glass
          if (rain > 0.02 || occ > 0.08) {
            const speedNorm = Math.min(1, Math.abs(t.speedKmh) / 75);
            dropScroll = (dropScroll + dt * (0.12 + rain * 0.35 + speedNorm * 0.45)) % 1;
            const visibleCount = Math.max(
              6,
              Math.floor(WINDSHIELD_DROPS.length * Math.min(1, rain * 0.85 + occ * 0.65))
            );
            ctx.lineCap = 'round';
            for (let i = 0; i < visibleCount; i++) {
              const d = WINDSHIELD_DROPS[i];
              const dx = (d.xFrac + Math.sin(now * 0.001 + d.seed) * 0.006) * w;
              const dy = ((d.yFrac + dropScroll * d.speedMult) % 0.92) * h;
              const streakLen = (4 + speedNorm * 26) * (0.5 + rain * 0.7);
              const alpha = Math.min(0.45, 0.12 + occ * 0.32 + rain * 0.14);
              ctx.strokeStyle = `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
              ctx.lineWidth = d.radius * 0.75;
              ctx.beginPath();
              ctx.moveTo(dx, dy);
              ctx.lineTo(dx + (d.xFrac - 0.5) * speedNorm * 12, dy + streakLen);
              ctx.stroke();
            }
          }

          // Dual wiper-cleared radial sectors (destination-out cuts cleanly to reveal WebGL underneath)
          const pivotY = h * 0.97;
          const pivotLeftX = w * 0.28;
          const pivotRightX = w * 0.68;
          const bladeLen = Math.min(w * 0.44, h * 0.78);
          const restAngle = -Math.PI * 0.86; // parked down-left
          const sweepSpan = Math.PI * 0.66; // sweeps across ~118 deg arc
          const activeAngle = restAngle + phase * sweepSpan;

          if (t.wipersOn || phase > 0.02) {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
            for (const px of [pivotLeftX, pivotRightX]) {
              ctx.beginPath();
              ctx.moveTo(px, pivotY);
              ctx.arc(px, pivotY, bladeLen, restAngle, restAngle + sweepSpan);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }

          // Render articulated wiper arms matched to wiperSweepPhase
          if (t.wipersOn || phase > 0.02 || rain > 0.08 || occ > 0.15) {
            ctx.save();
            ctx.lineCap = 'round';
            for (const px of [pivotLeftX, pivotRightX]) {
              const tipX = px + Math.cos(activeAngle) * bladeLen;
              const tipY = pivotY + Math.sin(activeAngle) * bladeLen;
              const midX = px + Math.cos(activeAngle) * (bladeLen * 0.38);
              const midY = pivotY + Math.sin(activeAngle) * (bladeLen * 0.38);

              // Lower arm
              ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
              ctx.lineWidth = 4.5;
              ctx.beginPath();
              ctx.moveTo(px, pivotY);
              ctx.lineTo(midX, midY);
              ctx.stroke();

              // Rubber squeegee blade
              ctx.strokeStyle = 'rgba(9, 9, 11, 0.88)';
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.moveTo(px + Math.cos(activeAngle) * (bladeLen * 0.26), pivotY + Math.sin(activeAngle) * (bladeLen * 0.26));
              ctx.lineTo(tipX, tipY);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [isInteriorView, hasWindshieldFx]);

  // Interactive Virtual Steering Wheel pointer handlers (165 deg lock + smooth progressive self-centering)
  const WHEEL_LOCK_DEG = 165;

  const stopWheelReturnToCenter = useCallback(() => {
    if (wheelReleaseRafRef.current !== null) {
      window.cancelAnimationFrame(wheelReleaseRafRef.current);
      wheelReleaseRafRef.current = null;
    }
  }, []);

  const startWheelReturnToCenter = useCallback(() => {
    stopWheelReturnToCenter();
    let lastTs = performance.now();
    const stepReturn = (now: number) => {
      if (wheelPointerIdRef.current !== null) {
        wheelReleaseRafRef.current = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      wheelAccumDegRef.current *= Math.exp(-9.5 * dt);
      if (Math.abs(wheelAccumDegRef.current) < 0.6) {
        wheelAccumDegRef.current = 0;
        setWheelSteerVisual(0);
        updateTouchField({ steer: 0 });
        wheelReleaseRafRef.current = null;
        return;
      }
      const nextSteer = Math.max(-1, Math.min(1, -wheelAccumDegRef.current / WHEEL_LOCK_DEG));
      setWheelSteerVisual(nextSteer);
      updateTouchField({ steer: nextSteer });
      wheelReleaseRafRef.current = window.requestAnimationFrame(stepReturn);
    };
    wheelReleaseRafRef.current = window.requestAnimationFrame(stepReturn);
  }, [stopWheelReturnToCenter, updateTouchField]);

  const updateArrowSteer = useCallback(
    (dir: 'left' | 'right', pressed: boolean) => {
      arrowSteerHeldRef.current[dir] = pressed;
      const next = (arrowSteerHeldRef.current.left ? 1 : 0) - (arrowSteerHeldRef.current.right ? 1 : 0);
      setWheelSteerVisual(next);
      updateTouchField({ steer: next });
    },
    [updateTouchField]
  );

  const getWheelAngleDeg = (el: HTMLElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    stopWheelReturnToCenter();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event without active pointer capture
    }
    wheelPointerIdRef.current = e.pointerId;
    wheelPrevAngleRef.current = getWheelAngleDeg(e.currentTarget, e.clientX, e.clientY);
    wheelAccumDegRef.current = -controlsRef.current.steer * WHEEL_LOCK_DEG;
    haptic(8);
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const currAngle = getWheelAngleDeg(e.currentTarget, e.clientX, e.clientY);
    let step = currAngle - wheelPrevAngleRef.current;
    if (step > 180) step -= 360;
    if (step < -180) step += 360;
    wheelPrevAngleRef.current = currAngle;
    wheelAccumDegRef.current = Math.max(-WHEEL_LOCK_DEG, Math.min(WHEEL_LOCK_DEG, wheelAccumDegRef.current + step));
    // Clockwise (+deg) = steer right (-steer in physics); Counter-clockwise (-deg) = steer left (+steer)
    const nextSteer = Math.max(-1, Math.min(1, -wheelAccumDegRef.current / WHEEL_LOCK_DEG));
    setWheelSteerVisual(nextSteer);
    updateTouchField({ steer: nextSteer });
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic pointer capture error
    }
    wheelPointerIdRef.current = null;
    startWheelReturnToCenter();
  };

  // Background Gesture Layer for 3D Camera Rotation + Direct 3D Cockpit Switch Tapping
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current !== null) return;
    lookStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    lookPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookPointerRef.current || lookPointerRef.current.id !== e.pointerId) return;
    const dx = e.clientX - lookPointerRef.current.x;
    const dy = e.clientY - lookPointerRef.current.y;
    lookPointerRef.current.x = e.clientX;
    lookPointerRef.current.y = e.clientY;
    onCameraLookDelta(dx / Math.max(320, window.innerWidth), dy / Math.max(320, window.innerHeight));
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current?.id === e.pointerId) {
      const start = lookStartRef.current;
      lookPointerRef.current = null;
      lookStartRef.current = null;
      if (start) {
        const now = performance.now();
        const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (moved < 7 && now - start.t < 280) {
          const canTapCockpit = isInteriorView || telemetry.specialCameraView === 'cabin_front';
          if (canTapCockpit && onCockpitTap?.(e.clientX, e.clientY)) {
            haptic(10);
            lastLookTapRef.current = 0;
            return;
          }
          if (now - lastLookTapRef.current < 300) {
            onResetCameraLook();
            haptic(10);
          }
          lastLookTapRef.current = now;
        }
      }
    }
  };

  const handleHornDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setPedalPressed((p) => ({ ...p, horn: true }));
    haptic(15);
    onStartAirHorn();
  };

  const handleHornUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setPedalPressed((p) => ({ ...p, horn: false }));
    onStopAirHorn();
  };

  const displaySpeed =
    telemetry.speedUnit === 'mph'
      ? Math.round(telemetry.speedKmh * 0.621371)
      : telemetry.speedKmh;
  const displayLimit =
    telemetry.speedUnit === 'mph'
      ? Math.round(telemetry.zoneSpeedLimitKmh * 0.621371)
      : telemetry.zoneSpeedLimitKmh;
  const speedUnitLabel = telemetry.speedUnit === 'mph' ? 'MPH' : 'KM/H';
  const refuelCost = telemetry.refuelCostEstimate ?? (telemetry.nearFacilityPrompt?.type === 'petrol' ? 120 : 180);
  const repairCost = telemetry.repairCostEstimate ?? calculateRepairCost(telemetry.healthPct);
  const washCost = calculateWashCost(telemetry.dirtinessPct);
  const condition = telemetry.vehicleCondition;
  const overallCond = condition?.overall ?? Math.round(telemetry.healthPct);
  const crackLevel = condition?.zones.windshieldCracks ?? 0;
  const worstSubsystem = condition
    ? (
        [
          ['Eng', condition.engine],
          ['Rad', condition.radiator],
          ['Brk', condition.brakes],
          ['Str', condition.steering],
          ['Susp', condition.suspension],
          ['Tyre', condition.tyres],
          ['Gear', condition.transmission],
          ['Body', condition.body],
          ['Glass', condition.glass],
          ['Lamp', condition.lights],
          ['Door', condition.doors],
        ] as Array<[string, number]>
      ).sort((a, b) => a[1] - b[1])[0]
    : null;
  const liveRpm = telemetry.engineRunning ? Math.max(0, telemetry.rpm) : 0;
  const rpmPct = Math.max(0, Math.min(1, liveRpm / 3000));
  const rpmNeedleAngleDeg = -135 + rpmPct * 270;
  const speedNeedlePct = Math.max(0, Math.min(1, displaySpeed / (telemetry.speedUnit === 'mph' ? 80 : 120)));
  const speedNeedleAngleDeg = -135 + speedNeedlePct * 270;
  const fuelGaugePct = Math.max(0, Math.min(100, telemetry.fuelPct));
  const isLowFuel = telemetry.fuelPct <= 20;
  const tempGaugePct = Math.max(0, Math.min(100, ((telemetry.engineTempC - 55) / 60) * 100));
  const isHotTemp = telemetry.engineOverheat || telemetry.engineTempC >= 100;
  const isWarmTemp = !isHotTemp && telemetry.engineTempC >= 95;
  const speedoDialTicks = telemetry.speedUnit === 'mph' ? HUD_SPEEDO_TICKS_MPH : HUD_SPEEDO_TICKS_KMH;
  const airPrimaryPsi = Math.round(telemetry.airPressurePrimary ?? telemetry.airPressure);
  const airSecondaryPsi = Math.round(telemetry.airPressureSecondary ?? telemetry.airPressure);
  const showMinimalCockpitHud = cockpitHudMode === 'full_cockpit' && isInteriorView;

  const polylineStr = telemetry.routePolyline.map((p) => `${p.x},${p.z}`).join(' ');
  const activeCamera = CAMERA_MODES[telemetry.cameraMode] || CAMERA_MODES[0];
  const activeStation =
    FM_RADIO_STATIONS.find((st) => st.id === telemetry.radioStationId) || FM_RADIO_STATIONS[0];
  const weatherMeta = WEATHER_PRESETS.find((w) => w.id === telemetry.weather) || WEATHER_PRESETS[0];
  const targetWeatherMeta =
    WEATHER_PRESETS.find((w) => w.id === telemetry.targetWeather) || weatherMeta;
  const isWeatherShifting =
    telemetry.dynamicWeatherEnabled &&
    telemetry.weatherBlend < 0.98 &&
    telemetry.targetWeather !== telemetry.weather;

  const etaHrs = Math.floor(telemetry.estimatedArrivalSec / 3600);
  const etaMin = Math.floor((telemetry.estimatedArrivalSec % 3600) / 60);
  const etaSec = telemetry.estimatedArrivalSec % 60;
  const etaText = etaHrs > 0 ? `${etaHrs}h${etaMin}m` : `${etaMin}m${etaSec}s`;

  const timerHrs = Math.floor(telemetry.timeRemaining / 3600);
  const timerMin = Math.floor((telemetry.timeRemaining % 3600) / 60);
  const timerSec = Math.floor(telemetry.timeRemaining % 60);
  const timerText =
    timerHrs > 0
      ? `${timerHrs}:${timerMin.toString().padStart(2, '0')}:${timerSec.toString().padStart(2, '0')}`
      : `${timerMin}:${timerSec.toString().padStart(2, '0')}`;

  const fmtDist = (meters: number) =>
    meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`;

  const rawHudScale = resolveSyncedHudScale(hudScale, hudEditorConfig);
  const safeHudScale = Math.min(rawHudScale, vp.safeHudScaleCap);
  const isCompactHud = hudLayout === 'compact';
  const isWideHud = hudLayout === 'wide';
  const isSwappedControls = hudEditorConfig?.handedness === 'swapped';
  const layoutDensityMult = isCompactHud ? 0.92 : isWideHud ? 1.06 : 1.0;

  const getHudStyle = (
    id: HudElementId,
    origin: string = 'center',
    options?: { skipScale?: boolean; skipTranslate?: boolean }
  ): CSSProperties => {
    const base = DEFAULT_HUD_EDITOR_CONFIG.elements[id];
    const el = hudEditorConfig?.elements[id] ?? base;
    if (!el.visible) {
      return { display: 'none' };
    }
    const swappedSet = new Set<HudElementId>([
      'steering',
      'accelerator',
      'brake',
      'clutch',
      'gears',
      'horn',
    ]);
    const refX = isSwappedControls && swappedSet.has(id) ? 100 - base.x : base.x;
    const dxVw = clampResponsive(el.x - refX, -18, 18);
    const dyVh = clampResponsive(el.y - base.y, -18, 18);

    const catMult =
      id === 'steering'
        ? hudEditorConfig?.wheelScale ?? steeringWheelSize
        : id === 'accelerator' || id === 'brake' || id === 'clutch'
          ? hudEditorConfig?.pedalScale ?? 1.0
          : id === 'gps'
            ? hudEditorConfig?.gpsScale ?? 1.0
            : 1;
    const rawScale = safeHudScale * el.scale * catMult;
    const maxElementScale = vp.isShortLandscape || (vp.isPortrait && !vp.isTablet) ? 1.15 : 1.45;
    const scale = clampResponsive(rawScale, 0.6, maxElementScale);

    const transforms: string[] = [];
    if (!options?.skipTranslate && (Math.abs(dxVw) > 0.35 || Math.abs(dyVh) > 0.35)) {
      transforms.push(`translate(${dxVw.toFixed(2)}vw, ${dyVh.toFixed(2)}vh)`);
    }
    if (!options?.skipScale && Math.abs(scale - 1) > 0.01) {
      transforms.push(`scale(${scale.toFixed(3)})`);
    }
    return {
      opacity: el.opacity,
      transform: transforms.length > 0 ? transforms.join(' ') : undefined,
      transformOrigin: origin,
    };
  };

  // Real routed trip progress from highway navigation engine
  const routeStops = telemetry.activeRoute.stops
    .map((id) => BUS_STOPS.find((s) => s.id === id))
    .filter((s): s is (typeof BUS_STOPS)[number] => Boolean(s));
  const tripProgressPct = telemetry.routeCompleted
    ? 100
    : telemetry.routeProgressPct ?? 0;
  const finalStopName =
    routeStops.length > 0 ? routeStops[routeStops.length - 1].nameEn : telemetry.activeRoute.titleEn;

  const renderWeatherIcon = (id: WeatherId, size = 'w-3.5 h-3.5') => {
    if (id === 'sunny') return <Sun className={`${size} text-amber-400`} />;
    if (id === 'cloudy') return <Cloud className={`${size} text-sky-300`} />;
    if (id === 'fog') return <CloudFog className={`${size} text-slate-300`} />;
    if (id === 'thunderstorm') return <CloudLightning className={`${size} text-amber-300`} />;
    return <CloudRain className={`${size} text-blue-400`} />;
  };

  const renderManeuverIcon = () => {
    switch (telemetry.nextManeuver) {
      case 'left':
        return <CornerUpLeft className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />;
      case 'right':
        return <CornerUpRight className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400" />;
      case 'uturn':
        return <RotateCcw className="w-5 h-5 sm:w-6 sm:h-6 text-sky-400" />;
      case 'arrive':
        return <Navigation className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />;
      default:
        return <ArrowUp className="w-5 h-5 sm:w-6 sm:h-6 text-white" />;
    }
  };

  // Dedicated Trip Replay HUD Overlay
  if (telemetry.isReplaying) {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4 safe-area-hud select-none text-white">
        <div className="pointer-events-auto hud-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <Film className="w-4 h-4 text-[#00D4E8]" />
            <span className="text-xs font-black uppercase tracking-wider text-[#00D4E8]">
              Trip Replay · {telemetry.activeRoute.code}
            </span>
            <span className="text-xs font-mono text-slate-300 tabular-nums">
              {displaySpeed} {speedUnitLabel} · Gear {telemetry.gear}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onSetReplayCameraMode && (
              <div className="flex items-center p-0.5 rounded-xl bg-black/40 border border-white/10">
                {(['dashcam', 'chase', 'wheel', 'overhead'] as ReplayCameraMode[]).map((rm) => (
                  <button
                    key={rm}
                    onClick={() => onSetReplayCameraMode(rm)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer ${
                      (telemetry.replayCameraMode ?? 'chase') === rm
                        ? 'sim-btn-amber font-black'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {rm}
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={onCycleCamera}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#00D4E8]" />
              {activeCamera.name}
            </button>
            <button
              onClick={onExitReplay}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-black cursor-pointer"
            >
              Exit Replay
            </button>
          </div>
        </div>

        <div className="pointer-events-auto max-w-2xl w-full mx-auto space-y-1.5">
          {telemetry.replayIncidents && telemetry.replayIncidents.length > 0 && onJumpReplayBookmark && (
            <div className="hud-panel rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[10px] font-mono uppercase text-[#00D4E8] shrink-0">Bookmarks:</span>
              {telemetry.replayIncidents.map((bm) => (
                <button
                  key={bm.id}
                  onClick={() => onJumpReplayBookmark(bm.tSec)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 cursor-pointer ${
                    bm.severity === 'critical'
                      ? 'bg-red-500/20 border-red-400/50 text-red-200 hover:bg-red-500/35'
                      : bm.severity === 'warning'
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 hover:bg-amber-500/35'
                        : 'bg-sky-500/20 border-sky-400/50 text-sky-200 hover:bg-sky-500/35'
                  }`}
                >
                  {bm.label} ({Math.round(bm.tSec)}s)
                </button>
              ))}
            </div>
          )}

          <div className="hud-panel rounded-2xl p-3.5 flex items-center gap-3">
            <button
              onClick={onToggleReplayPause}
              className="w-11 h-11 rounded-xl sim-btn-amber flex items-center justify-center shrink-0 cursor-pointer"
              title="Play / Pause [Space]"
            >
              {telemetry.replayPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
            </button>

            <button
              onClick={() => onSetReplaySpeed(telemetry.replaySpeedMult === 1 ? 2 : 1)}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-mono font-black shrink-0 cursor-pointer"
            >
              {telemetry.replaySpeedMult}x
            </button>

            <input
              type="range"
              min={0}
              max={100}
              value={telemetry.replayProgressPct}
              onChange={(e) => onScrubReplay(Number(e.target.value))}
              className="flex-1 accent-[#168BFF] cursor-pointer"
            />

            <span className="text-xs font-mono font-bold text-slate-300 w-10 text-right tabular-nums">
              {telemetry.replayProgressPct}%
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Interactive 360° Coach Damage Inspection Mode
  if (telemetry.damageInspectionMode) {
    const inspectZoneAlerts: string[] = [];
    if (condition?.zones.bumperFrontDent && condition.zones.bumperFrontDent > 0.25) inspectZoneAlerts.push('Front Bumper');
    if (condition?.zones.bumperRearDent && condition.zones.bumperRearDent > 0.25) inspectZoneAlerts.push('Rear Bumper');
    if (condition?.zones.windshieldCracks && condition.zones.windshieldCracks > 0) {
      inspectZoneAlerts.push(`Windshield Lv${condition.zones.windshieldCracks}`);
    }
    if (condition?.zones.leftWindowCracked) inspectZoneAlerts.push('L-Side Glass');
    if (condition?.zones.rightWindowCracked) inspectZoneAlerts.push('R-Side Glass');
    if (condition?.zones.leftHeadlightBroken || condition?.zones.rightHeadlightBroken) inspectZoneAlerts.push('Headlamps');
    if (condition?.zones.leftTaillightBroken || condition?.zones.rightTaillightBroken) inspectZoneAlerts.push('Taillamps');
    if (condition?.zones.leftIndicatorBroken || condition?.zones.rightIndicatorBroken) inspectZoneAlerts.push('Indicators');
    if (condition?.zones.leftMirrorDamaged || condition?.zones.rightMirrorDamaged) inspectZoneAlerts.push('Mirrors');
    if (condition?.zones.doorJammed) inspectZoneAlerts.push('Door Jammed');
    if (condition?.zones.wheelDamage && condition.zones.wheelDamage > 0.25) inspectZoneAlerts.push('Wheel/Rim');

    const inspectSubsystems: Array<[string, number]> = condition
      ? [
          ['Eng', condition.engine],
          ['Brk', condition.brakes],
          ['Str', condition.steering],
          ['Tyre', condition.tyres],
          ['Body', condition.body],
          ['Glass', condition.glass],
          ['Lamp', condition.lights],
          ['Door', condition.doors],
        ]
      : [];

    return (
      <div
        ref={inspectStageRef}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          inspectDragRef.current = { active: true, x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!inspectDragRef.current.active) return;
          const rect = inspectStageRef.current?.getBoundingClientRect();
          const w = Math.max(120, rect?.width || 400);
          const h = Math.max(120, rect?.height || 300);
          const dx = (e.clientX - inspectDragRef.current.x) / w;
          const dy = (e.clientY - inspectDragRef.current.y) / h;
          inspectDragRef.current.x = e.clientX;
          inspectDragRef.current.y = e.clientY;
          onInspectOrbitDrag?.(dx, dy, 0);
        }}
        onPointerUp={(e) => {
          inspectDragRef.current.active = false;
          try {
            e.currentTarget.releasePointerCapture?.(e.pointerId);
          } catch {
            // Ignore capture release error
          }
        }}
        onPointerCancel={() => {
          inspectDragRef.current.active = false;
        }}
        onWheel={(e) => onInspectOrbitDrag?.(0, 0, Math.sign(e.deltaY) * 0.9)}
        className="fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 safe-area-hud select-none text-white cursor-grab active:cursor-grabbing touch-none overflow-hidden"
      >
        {/* Top Inspection Bar */}
        <div className="hud-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2 pointer-events-auto">
          <div className="flex items-center gap-2 min-w-0">
            <RotateCw className="w-4 h-4 text-[#00D4E8] shrink-0" />
            <span className="text-xs font-black uppercase tracking-wider text-[#00D4E8]">
              360° Coach Inspection
            </span>
            <span
              className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-black tabular-nums border ${
                overallCond < 45
                  ? 'bg-red-950/90 border-red-500 text-red-200'
                  : overallCond < 85
                    ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                    : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
              }`}
            >
              Cond {overallCond}%
            </span>
            <div className="hidden md:flex items-center gap-1 flex-wrap">
              {inspectZoneAlerts.length === 0 ? (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                  No Structural Damage
                </span>
              ) : (
                inspectZoneAlerts.slice(0, 5).map((tag) => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded bg-red-950/85 border border-red-500/40 text-[10px] font-mono text-red-200"
                  >
                    {tag}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {overallCond < 98 && (
              <button
                onClick={onRepairRoadside}
                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-black flex items-center gap-1 cursor-pointer font-mono tabular-nums"
              >
                <Wrench className="w-3.5 h-3.5" />
                Patch (-₹{repairCost})
              </button>
            )}
            <button
              onClick={() => onExitInspect?.()}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Resume Drive
            </button>
          </div>
        </div>

        {/* Bottom Preset + Subsystem Diagnostics Bar */}
        <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
          {inspectSubsystems.length > 0 && (
            <div className="hud-panel rounded-xl px-2.5 py-1.5 flex items-center gap-2.5 overflow-x-auto max-w-full">
              {inspectSubsystems.map(([label, val]) => (
                <div key={label} className="text-[10px] font-mono tabular-nums text-center shrink-0">
                  <span className="text-neutral-400 mr-1">{label}</span>
                  <span
                    className={`font-black ${
                      val < 45 ? 'text-red-400' : val < 80 ? 'text-amber-300' : 'text-emerald-400'
                    }`}
                  >
                    {Math.round(val)}%
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="hud-panel rounded-2xl px-2.5 py-1.5 flex items-center gap-1.5">
            {(
              [
                { id: 'front', label: 'Front' },
                { id: 'left', label: 'Door Side' },
                { id: 'right', label: 'Driver Side' },
                { id: 'rear', label: 'Rear' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                onClick={() => onInspectPreset?.(preset.id)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/18 text-[11px] font-bold text-neutral-100 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
            <div className="flex items-center gap-1 pl-1.5 border-l border-white/10">
              <button
                onClick={() => onInspectOrbitDrag?.(0, 0, -1.2)}
                className="min-h-[30px] min-w-[30px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onInspectOrbitDrag?.(0, 0, 1.2)}
                className="min-h-[30px] min-w-[30px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="hidden sm:inline text-[10px] text-neutral-400 pl-1">
              Drag anywhere to orbit 360°
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none text-white">
      {/* Interior Windshield Rain/Mist & Wiper Sweep Overlay (pointer-events-none above WebGL) */}
      <canvas
        ref={wiperCanvasRef}
        className="absolute inset-0 z-[1] pointer-events-none w-full h-full"
        aria-hidden="true"
      />

      {/* Reverse Camera Parking Guide Lines Overlay */}
      {telemetry.specialCameraView === 'reverse' && (
        <div className="absolute inset-0 z-[2] pointer-events-none flex items-end justify-center pb-14">
          <div className="relative w-[min(78vw,460px)] h-[36vh] flex flex-col items-center justify-end">
            <div className="mb-auto px-2.5 py-0.5 rounded-lg bg-[#101318]/90 border border-red-400/50 text-[10px] font-mono font-bold tracking-wider text-red-300">
              REAR BACKUP CAM · {telemetry.gear}
            </div>
            <svg viewBox="0 0 320 150" className="w-full h-full opacity-85">
              <path
                d="M 55 142 L 96 42 M 265 142 L 224 42"
                stroke="#22c55e"
                strokeWidth="3"
                strokeDasharray="10 6"
                fill="none"
              />
              <path
                d="M 68 112 L 82 78 M 252 112 L 238 78"
                stroke="#f59e0b"
                strokeWidth="3.2"
                fill="none"
              />
              <path
                d="M 56 142 L 66 116 M 264 142 L 254 116"
                stroke="#ef4444"
                strokeWidth="3.5"
                fill="none"
              />
              <line x1="96" y1="42" x2="224" y2="42" stroke="#22c55e" strokeWidth="2" strokeDasharray="6 6" />
              <line x1="78" y1="84" x2="242" y2="84" stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 6" />
              <line x1="60" y1="128" x2="260" y2="128" stroke="#ef4444" strokeWidth="2.5" />
            </svg>
          </div>
        </div>
      )}

      {/* Cockpit Windshield Crack Fracture Overlay */}
      {isInteriorView && crackLevel > 0 && (
        <svg
          viewBox="0 0 1200 700"
          preserveAspectRatio="none"
          className="absolute inset-0 z-[2] pointer-events-none w-full h-full"
          aria-hidden="true"
        >
          <g
            stroke="rgba(226, 242, 255, 0.72)"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M 320 210 L 280 155 L 245 130 M 320 210 L 365 162 L 420 135 M 320 210 L 290 270 L 250 315 M 320 210 L 390 245 L 445 275" />
            <circle cx="320" cy="210" r="16" strokeOpacity="0.45" />
            <circle cx="320" cy="210" r="34" strokeOpacity="0.32" />
            {crackLevel >= 2 && (
              <>
                <path d="M 365 162 L 405 110 M 280 155 L 220 170 M 390 245 L 510 265 M 290 270 L 315 350" />
                <path d="M 780 260 L 730 215 L 675 188 M 780 260 L 835 218 L 895 190 M 780 260 L 810 325 L 860 370" />
                <circle cx="780" cy="260" r="22" strokeOpacity="0.38" />
              </>
            )}
            {crackLevel >= 3 && (
              <>
                <path d="M 555 170 L 495 115 L 440 85 M 555 170 L 615 118 L 690 95 M 555 170 L 540 250 L 495 335 M 555 170 L 635 230 L 700 295" />
                <path d="M 245 130 L 160 95 M 895 190 L 980 155 M 860 370 L 940 430 M 250 315 L 175 375" />
              </>
            )}
          </g>
        </svg>
      )}

      {/* Blind-Spot Mirror Radar Edge Strips */}
      {telemetry.blindSpotLeft && (
        <div
          className="fixed left-0 top-1/4 bottom-1/4 w-2.5 z-[5] pointer-events-none bg-gradient-to-r from-red-500/85 to-transparent"
          aria-hidden="true"
        />
      )}
      {telemetry.blindSpotRight && (
        <div
          className="fixed right-0 top-1/4 bottom-1/4 w-2.5 z-[5] pointer-events-none bg-gradient-to-l from-red-500/85 to-transparent"
          aria-hidden="true"
        />
      )}

      {/* Full-Viewport Camera Swipe Look Surface (underneath HUD buttons) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="absolute inset-0 z-0 pointer-events-auto touch-none"
        aria-label="Drag screen to look around camera"
      />

      <div
        className="relative z-10 w-full h-full flex flex-col justify-between safe-area-hud pointer-events-none"
        style={{ opacity: hudEditorConfig ? hudEditorConfig.globalOpacity : hudOpacity }}
      >
        {/* TOP HUD ROW */}
        <div
          className={`flex items-start justify-between gap-1.5 sm:gap-2 min-w-0 w-full ${
            vp.profile === 'portrait_phone' ? 'flex-wrap' : 'flex-nowrap'
          }`}
        >
          {/* Top-Left: Route Progress, GPS Navigator Radar & Next Stop */}
          <div
            className="pointer-events-auto flex flex-col gap-1 shrink-0"
            style={{
              width: `${Math.round(
                clampResponsive(
                  vp.topLeftWidthPx * layoutDensityMult * (0.78 + 0.22 * safeHudScale),
                  128,
                  vp.isPortrait && !vp.isTablet ? Math.round(vp.width * 0.43) : 288
                )
              )}px`,
            }}
          >
            {/* Route Progress & Next Stop Strip */}
            <div
              data-hud-element="distance"
              style={getHudStyle('distance', 'top left', { skipScale: true })}
              className="hud-panel rounded-xl px-2 py-1 border-[#168BFF]/30"
            >
              <div className="flex items-center justify-between gap-1 text-[9px] lg:text-[10px]">
                <span className="font-mono font-black text-[#00D4E8] truncate">
                  {telemetry.activeRoute.code} · {finalStopName}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {telemetry.scheduleStatus && !vp.isShortLandscape && (
                    <span
                      className={`px-1 py-0.2 rounded text-[8px] font-mono font-black ${
                        telemetry.scheduleStatus.status === 'DELAYED'
                          ? 'bg-red-500/25 text-red-300 border border-red-400/40'
                          : telemetry.scheduleStatus.status === 'EARLY'
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      }`}
                      title={`Schedule delta: ${telemetry.scheduleStatus.deltaSec >= 0 ? '+' : ''}${Math.round(telemetry.scheduleStatus.deltaSec)}s${telemetry.scheduleStatus.crossingGraceSec > 0 ? ` · Crossing Grace +${Math.round(telemetry.scheduleStatus.crossingGraceSec)}s` : ''}`}
                    >
                      {telemetry.scheduleStatus.status}
                    </span>
                  )}
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    {tripProgressPct}%
                  </span>
                </div>
              </div>
              <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden mt-0.5">
                <div
                  className="h-full bg-gradient-to-r from-[#168BFF] via-[#00D4E8] to-emerald-400 transition-all duration-300"
                  style={{ width: `${tripProgressPct}%` }}
                />
              </div>
              {!vp.isShortLandscape && (
                <div className="mt-0.5 flex items-center justify-between gap-1 text-[9px] lg:text-[10px]">
                  <div className="font-bold text-emerald-400 truncate">{telemetry.currentStopName}</div>
                  <span className="font-mono font-bold text-[#F8FAFC] shrink-0 tabular-nums">
                    {fmtDist(telemetry.nextStopDistanceMeters)} · {etaText}
                  </span>
                </div>
              )}
              {telemetry.gpsRecalculating && (
                <div className="mt-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[8px] lg:text-[9px] font-mono font-black text-amber-200 truncate">
                  GPS Rerouting · Off-route {Math.round(telemetry.routeDeviationM ?? 0)}m
                </div>
              )}
            </div>

            <div
              data-hud-element="gps"
              style={getHudStyle('gps', 'top left', { skipScale: true })}
              className="hud-panel rounded-xl lg:rounded-2xl p-1.5 lg:p-2 border-[#168BFF]/30"
            >
              <div className="flex items-center justify-between gap-1 mb-0.5 lg:mb-1.5">
                <div className="flex items-center gap-1 min-w-0">
                  {renderManeuverIcon()}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[9.5px] lg:text-xs font-black text-white font-mono tabular-nums truncate">
                      {telemetry.highwayCode && (
                        <span className="px-1 py-0.2 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[8px] lg:text-[9px] shrink-0">
                          {telemetry.highwayCode}
                        </span>
                      )}
                      {telemetry.noOvertaking ? (
                        <span className="px-1 py-0.2 rounded bg-amber-500/25 border border-amber-400/60 text-amber-300 text-[8px] lg:text-[9px] shrink-0">
                          GHAT · NO OVERTAKE
                        </span>
                      ) : telemetry.roadCategory && !vp.isShortLandscape && (
                        <span className="hidden sm:inline px-1 py-0.2 rounded bg-white/10 border border-white/15 text-slate-200 text-[8px] shrink-0">
                          {telemetry.roadCategory === 'nh_expressway'
                            ? '6-LANE NH'
                            : telemetry.roadCategory === 'bypass'
                              ? 'BYPASS'
                              : telemetry.roadCategory === 'village'
                                ? 'VILLAGE'
                                : telemetry.roadCategory === 'industrial'
                                  ? 'IND ROAD'
                                  : telemetry.roadCategory === 'sh_2lane'
                                    ? 'SH 2-LANE'
                                    : telemetry.roadCategory === 'city'
                                      ? 'CITY'
                                      : '4-LANE NH'}
                        </span>
                      )}
                      <span className="truncate">
                        {fmtDist(telemetry.maneuverDistance)} · {telemetry.nextManeuver.toUpperCase()}
                      </span>
                    </div>
                    {!vp.isShortLandscape && (
                      <div className="text-[8px] lg:text-[10px] text-slate-300 truncate">
                        {telemetry.upcomingJunctionName || telemetry.nextRoadName}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setIsMapZoomed((v) => !v)}
                  className="px-1.5 py-0.5 lg:px-2 lg:py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[9px] lg:text-[10px] font-bold cursor-pointer shrink-0"
                >
                  {isMapZoomed ? 'State' : 'Radar'}
                </button>
              </div>

              {/* SVG Minimap (Bounded City Grid + Statewide Highway Corridors + Convoy Peers) */}
              <div
                className="w-full rounded-lg lg:rounded-xl bg-[#101318] border border-white/10 overflow-hidden relative"
                style={{
                  height: `${Math.round(
                    clampResponsive(
                      vp.gpsMapHeightPx * (isCompactHud ? 0.88 : 1.0),
                      34,
                      124
                    )
                  )}px`,
                }}
              >
                <svg
                  viewBox={
                    isMapZoomed
                      ? '-95000 -300000 450000 700000'
                      : `${telemetry.busX - 85} ${telemetry.busZ - 85} 170 170`
                  }
                  className="w-full h-full"
                >
                  <g
                    transform={
                      isMapZoomed
                        ? undefined
                        : `rotate(${(telemetry.busHeading * 180) / Math.PI - 180}, ${telemetry.busX}, ${telemetry.busZ})`
                    }
                  >
                    {ROAD_NETWORK.verticalX.map((vx) => (
                      <line
                        key={`mv_${vx}`}
                        x1={vx}
                        y1={ROAD_NETWORK.gridMinZ}
                        x2={vx}
                        y2={ROAD_NETWORK.gridMaxZ}
                        stroke="#334155"
                        strokeWidth={isMapZoomed ? 2400 : 14}
                      />
                    ))}
                    {ROAD_NETWORK.horizontalZ.map((hz) => (
                      <line
                        key={`mh_${hz}`}
                        x1={ROAD_NETWORK.gridMinX}
                        y1={hz}
                        x2={ROAD_NETWORK.gridMaxX}
                        y2={hz}
                        stroke="#334155"
                        strokeWidth={isMapZoomed ? 2400 : 14}
                      />
                    ))}
                    {HIGHWAY_CORRIDORS.map((cor) => {
                      const pts = getCorridorSamples(cor.id)
                        .filter((_, idx, arr) => isMapZoomed ? (idx % 6 === 0 || idx === arr.length - 1) : (idx % 2 === 0 || idx === arr.length - 1))
                        .map((pt) => `${Math.round(pt.x)},${Math.round(pt.z)}`)
                        .join(' ');
                      const strokeCol =
                        cor.roadCategory === 'ghat_mountain'
                          ? '#92400e'
                          : cor.roadCategory === 'bypass'
                            ? '#134e4a'
                            : cor.roadCategory === 'village'
                              ? '#3f3f46'
                              : cor.roadCategory === 'industrial'
                                ? '#312e81'
                                : '#334155';
                      return (
                        <polyline
                          key={`mc_${cor.id}`}
                          points={pts}
                          fill="none"
                          stroke={strokeCol}
                          strokeWidth={isMapZoomed ? (cor.lanes === 6 ? 3400 : 2400) : cor.width}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      );
                    })}
                    {CURVED_ROADS.map((cr) => (
                      <polyline
                        key={cr.id}
                        points={cr.points.map((pt) => `${pt.x},${pt.z}`).join(' ')}
                        fill="none"
                        stroke="#78350f"
                        strokeWidth={isMapZoomed ? 2200 : 10}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}

                    {polylineStr && (
                      <polyline
                        points={polylineStr}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth={isMapZoomed ? 3600 : 4.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {telemetry.trafficDots.map((dot, idx) => (
                      <circle
                        key={`td_${idx}`}
                        cx={dot.x}
                        cy={dot.z}
                        r={isMapZoomed ? 2200 : 3}
                        fill="#f59e0b"
                      />
                    ))}

                    {telemetry.convoyPeers.map((peer) => (
                      <circle
                        key={peer.peerId}
                        cx={peer.x}
                        cy={peer.z}
                        r={isMapZoomed ? 4000 : 4.5}
                        fill="#38bdf8"
                        stroke="#ffffff"
                        strokeWidth={isMapZoomed ? 900 : 1.5}
                      />
                    ))}

                    {BUS_STOPS.map((st) => (
                      <circle
                        key={st.id}
                        cx={st.x}
                        cy={st.z}
                        r={isMapZoomed ? 4200 : 4}
                        fill={
                          Math.hypot(st.x - telemetry.nextStopX, st.z - telemetry.nextStopZ) < 120
                            ? '#10b981'
                            : '#64748b'
                        }
                      />
                    ))}

                    {/* Bus Arrow Marker */}
                    <g
                      transform={`translate(${telemetry.busX}, ${telemetry.busZ}) rotate(${
                        180 - (telemetry.busHeading * 180) / Math.PI
                      })`}
                    >
                      <polygon
                        points={isMapZoomed ? '0,-9000 6000,6000 0,3000 -6000,6000' : '0,-8 6,6 0,3 -6,6'}
                        fill="#facc15"
                        stroke="#09090b"
                        strokeWidth={isMapZoomed ? 1200 : 1.2}
                      />
                    </g>
                  </g>
                </svg>
              </div>

              {/* Active Stop, Next Town Countdown & Route ETA Summary */}
              <div className="mt-1 pt-1 border-t border-white/10 space-y-0.5 text-[9px] lg:text-[11px]">
                <div className="flex items-center justify-between gap-1">
                  <div className="font-bold text-emerald-400 truncate">{telemetry.currentStopName}</div>
                  <span className="font-mono font-bold text-white shrink-0 tabular-nums">
                    {fmtDist(telemetry.nextStopDistanceMeters)}
                  </span>
                </div>
                {telemetry.nextTownName && telemetry.nextTownName !== telemetry.currentStopName && (
                  <div className="text-[8px] lg:text-[9px] text-[#00D4E8]/90 font-mono truncate">
                    Next town: {telemetry.nextTownName} ({fmtDist(telemetry.nextTownDistanceMeters)})
                  </div>
                )}
                <div className="hidden lg:block text-[9px] text-neutral-400 truncate">
                  {telemetry.passengersOnboard} pax · {(telemetry.totalMassKg / 1000).toFixed(1)}t ·{' '}
                  {fmtDist(telemetry.routeRemainingMeters)} left · ETA {etaText}
                </div>
              </div>
            </div>
          </div>

          {/* Top-Center: Speed Limit, Signal, Weather & Dynamic Action Prompts */}
          <div
            className={`flex flex-col items-center gap-1 min-w-0 shrink ${
              vp.profile === 'portrait_phone' ? 'order-last w-full pt-0.5' : ''
            }`}
            style={{ maxWidth: `${vp.topCenterMaxWidthPx}px` }}
          >
            <div className="pointer-events-auto hud-panel flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 sm:gap-1.5 rounded-xl lg:rounded-2xl px-1.5 sm:px-2 py-1 max-w-full overflow-x-auto">
              {/* Speed Limit Sign */}
              <div
                className={`w-7 h-7 lg:w-9 lg:h-9 rounded-full border-2 lg:border-4 flex flex-col items-center justify-center font-mono font-black leading-none shrink-0 ${
                  telemetry.isSpeeding
                    ? 'border-red-500 bg-red-950 text-red-200'
                    : 'border-red-500 bg-white text-neutral-950'
                }`}
                title={`Zone Limit: ${displayLimit} ${speedUnitLabel}`}
              >
                <span className="text-[10px] lg:text-xs tabular-nums">{displayLimit}</span>
              </div>

              {/* Upcoming Signal */}
              {telemetry.upcomingSignal && (
                <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-neutral-950 border border-white/10">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      telemetry.upcomingSignal === 'red'
                        ? 'bg-red-500'
                        : telemetry.upcomingSignal === 'amber'
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                    }`}
                  />
                  <span className="text-[10px] font-mono font-bold tabular-nums">
                    {telemetry.upcomingSignalDistance}m
                  </span>
                </div>
              )}

              {/* Weather Cycle Button (shows mid-journey transition + live tyre grip %) */}
              <button
                onClick={onCycleWeather}
                className="inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl bg-white/10 hover:bg-white/20 text-[10px] lg:text-[11px] font-bold cursor-pointer shrink-0"
                title={
                  isWeatherShifting
                    ? `Weather shifting: ${weatherMeta.name} to ${targetWeatherMeta.name} [K]`
                    : 'Cycle Weather [K]'
                }
              >
                {renderWeatherIcon(telemetry.weather)}
                <span className="hidden lg:inline">
                  {isWeatherShifting ? `${weatherMeta.name} → ${targetWeatherMeta.name}` : weatherMeta.name}
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    telemetry.gripFactor < 0.78
                      ? 'text-sky-300'
                      : telemetry.gripFactor < 0.92
                        ? 'text-amber-300'
                        : 'text-neutral-300'
                  }`}
                >
                  {Math.round(telemetry.gripFactor * 100)}%
                </span>
              </button>

              {/* Quick 1-Tap Windshield Wipers Toggle [P] */}
              <button
                data-hud-element="wipers"
                style={getHudStyle('wipers', 'top center', { skipScale: true })}
                onClick={() => {
                  haptic(10);
                  onToggleWipers();
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl border text-[10px] lg:text-[11px] font-bold cursor-pointer shrink-0 ${
                  telemetry.wipersOn
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : telemetry.windshieldOcclusion > 0.32
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'bg-white/10 border-white/10 text-neutral-300 hover:bg-white/20'
                }`}
                title="Toggle Wipers [P]"
              >
                <Droplets className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{telemetry.wipersOn ? 'Wipers ON' : 'Wipers'}</span>
              </button>

              {/* Quick 1-Tap Headlights Toggle [L] */}
              <button
                data-hud-element="headlights"
                style={getHudStyle('headlights', 'top center', { skipScale: true })}
                onClick={() => {
                  haptic(10);
                  onToggleHeadlights();
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl border text-[10px] lg:text-[11px] font-bold cursor-pointer shrink-0 ${
                  telemetry.headlightsOn
                    ? 'bg-[#168BFF]/25 border-[#00D4E8] text-[#F8FAFC]'
                    : 'bg-white/10 border-white/10 text-slate-300 hover:bg-white/20'
                }`}
                title="Toggle Headlights [L]"
              >
                <Lightbulb className={`w-3.5 h-3.5 ${telemetry.headlightsOn ? 'text-[#00D4E8]' : ''}`} />
                <span className="hidden xl:inline">{telemetry.headlightsOn ? 'Lights ON' : 'Lights'}</span>
              </button>

              {/* Compact Vehicle Condition Indicator */}
              <button
                onClick={() => {
                  haptic(10);
                  if (overallCond < 92) {
                    onRepairRoadside();
                  } else if (onInspectBus) {
                    onInspectBus();
                  } else {
                    onSetCameraMode(4);
                  }
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl border text-[10px] lg:text-[11px] font-mono font-bold tabular-nums cursor-pointer shrink-0 ${
                  overallCond < 45
                    ? 'bg-red-950/90 border-red-500 text-red-200'
                    : overallCond < 80
                      ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                      : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                }`}
                title={
                  worstSubsystem && worstSubsystem[1] < 92
                    ? `Lowest: ${worstSubsystem[0]} ${Math.round(worstSubsystem[1])}% · Tap to patch (-₹${repairCost})`
                    : 'Coach Condition Optimal · Tap to inspect exterior'
                }
              >
                <Wrench className="w-3 h-3 shrink-0" />
                <span>{overallCond}%</span>
                {worstSubsystem && worstSubsystem[1] < 78 && (
                  <span className="hidden md:inline text-[9px] font-sans">
                    · {worstSubsystem[0]} {Math.round(worstSubsystem[1])}%
                  </span>
                )}
              </button>

              {onInspectBus && (
                <button
                  onClick={() => {
                    haptic(10);
                    onInspectBus();
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-[10px] lg:text-[11px] font-bold text-slate-200 cursor-pointer shrink-0"
                  title="360° Exterior Damage Inspection"
                >
                  <Eye className="w-3.5 h-3.5 text-[#00D4E8]" />
                  <span className="hidden xl:inline">Inspect</span>
                </button>
              )}

              {/* Live Road Surface Telemetry */}
              <div
                className={`hidden sm:inline-flex items-center px-2 py-1 rounded-lg lg:rounded-xl border text-[9px] lg:text-[10px] font-bold shrink-0 ${
                  telemetry.surfaceType === 'gravel' || telemetry.surfaceType === 'pothole'
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : telemetry.surfaceType === 'ghat_hill'
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-white/5 border-white/10 text-slate-300'
                }`}
                title="Active Road Surface"
              >
                {telemetry.surfaceLabel}
              </div>

              {telemetry.terminalOps?.busServiceInfo && (
                <button
                  onClick={() => {
                    haptic(10);
                    setShowBusInfoSheet((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl border text-[10px] lg:text-[11px] font-bold cursor-pointer shrink-0 ${
                    showBusInfoSheet
                      ? 'bg-[#168BFF]/30 border-[#168BFF] text-[#F8FAFC]'
                      : 'bg-white/10 border-white/10 text-[#00D4E8] hover:bg-white/20'
                  }`}
                  title="Bus Service Manifest & Route Schedule"
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Bus Info</span>
                </button>
              )}

              {/* Control Room Radio Dispatch Showcase Button */}
              <button
                onClick={() => {
                  haptic(10);
                  setShowControlRoomModal((v) => !v);
                }}
                className={`relative inline-flex items-center gap-1 px-1.5 py-1 lg:px-2.5 lg:py-1.5 rounded-lg lg:rounded-xl border text-[10px] lg:text-[11px] font-black cursor-pointer shrink-0 ${
                  telemetry.controlRoomCall && !telemetry.controlRoomCall.resolved
                    ? 'bg-amber-500 border-amber-200 text-neutral-950 shadow-md shadow-amber-500/30'
                    : showControlRoomModal
                      ? 'bg-[#168BFF]/30 border-[#168BFF] text-[#F8FAFC]'
                      : 'bg-white/10 border-white/15 text-[#00D4E8] hover:bg-white/20'
                }`}
                title="Tamil Nadu Transport Control Room Dispatch"
              >
                <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Dispatch</span>
                {(telemetry.controlRoomUnread ?? 0) > 0 && (
                  <span className="px-1 rounded bg-red-600 text-white text-[8px] font-mono font-black leading-tight">
                    {telemetry.controlRoomUnread}
                  </span>
                )}
              </button>
            </div>

            <div
              data-hud-element="warnings"
              style={getHudStyle('warnings', 'top center', { skipScale: true })}
              className="flex flex-col items-center gap-1 max-w-full"
            >
            {latestCrash && visibleCrashId === latestCrash.id && (
              <div className="px-3 py-1 rounded-xl bg-red-950/95 border border-red-400/70 text-red-100 text-[10px] lg:text-[11px] font-bold flex items-center gap-1.5 shadow-xl max-w-full">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">
                  {latestCrash.collisionType} ({latestCrash.impactSpeedKmh} km/h) · {latestCrash.driverReaction}
                </span>
              </div>
            )}

            {!telemetry.engineRunning && (
              <button
                onClick={() => {
                  haptic(15);
                  onToggleIgnition();
                }}
                className={`pointer-events-auto min-h-[40px] px-3.5 py-1.5 rounded-xl border text-[11px] font-black flex items-center gap-1.5 shadow-xl cursor-pointer ${
                  telemetry.isStalled
                    ? 'bg-red-600 hover:bg-red-500 text-white border-red-300'
                    : 'bg-amber-500 hover:bg-amber-400 text-neutral-950 border-amber-200'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {telemetry.isStalled ? 'Stalled · Tap to Crank [I]' : 'Tap to Start Engine [I]'}
              </button>
            )}

            {telemetry.announcementText && (
              <div className="px-3 py-1 rounded-xl bg-sky-950/95 border border-sky-400/60 text-sky-200 text-[11px] font-bold flex items-center gap-1.5 shadow-lg">
                <Megaphone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate max-w-[230px] sm:max-w-sm">{telemetry.announcementText}</span>
              </div>
            )}

            {telemetry.isWrongWay && (
              <div className="px-3 py-1 rounded-xl bg-red-600 border border-red-300 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg">
                <AlertTriangle className="w-3.5 h-3.5" />
                Wrong-Way! Keep Left
              </div>
            )}

            {telemetry.isSpeeding && !telemetry.isWrongWay && (
              <div className="px-3 py-1 rounded-xl bg-amber-500 text-neutral-950 text-[11px] font-black uppercase tracking-wider shadow-lg">
                Overspeed! Limit {displayLimit}
              </div>
            )}

            {telemetry.lowAirPressure && (
              <div className="px-3 py-1 rounded-xl bg-red-950/95 border border-red-400 text-red-200 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                Low Air Pressure · Brakes Derated
              </div>
            )}

            {(telemetry.brakeFadeFactor < 0.85 || telemetry.brakeTempC > 260) && (
              <div className="px-3 py-1 rounded-xl bg-amber-950/95 border border-amber-400 text-amber-200 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg font-mono tabular-nums">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Brakes Hot ({Math.round(telemetry.brakeTempC)}°C) · {Math.round(telemetry.brakeFadeFactor * 100)}%
              </div>
            )}

            {telemetry.engineOverheat && (
              <div className="px-3 py-1 rounded-xl bg-orange-950/95 border border-orange-400 text-orange-200 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                Engine Overheat ({telemetry.engineTempC}°C)
              </div>
            )}

            {telemetry.ruleAlert && (
              <div
                className={`px-3 py-1 rounded-xl border text-[11px] font-black shadow-lg ${
                  telemetry.ruleAlert.isFine
                    ? 'bg-red-950/95 border-red-500 text-red-200'
                    : 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                }`}
              >
                {telemetry.ruleAlert.text}
              </div>
            )}

            {dailyMissionBanner && (
              <div className="px-3.5 py-1.5 rounded-xl bg-emerald-600 border border-emerald-300 text-white text-[11px] font-black shadow-xl">
                {dailyMissionBanner}
              </div>
            )}

            {telemetry.blindSpotWarning && (
              <div className="px-3 py-1 rounded-xl bg-amber-950/95 border border-amber-400 text-amber-200 text-[10px] lg:text-[11px] font-black flex items-center gap-1.5 shadow-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{telemetry.blindSpotWarning}</span>
              </div>
            )}

            {(telemetry.waterDepthCm ?? 0) > 2 && (
              <div className="px-3 py-1 rounded-xl bg-sky-950/95 border border-sky-400 text-sky-200 text-[10px] lg:text-[11px] font-black flex items-center gap-1.5 shadow-lg font-mono tabular-nums">
                <Waves className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>
                  Flood Water {Math.round(telemetry.waterDepthCm ?? 0)} cm · Slow &lt; 36 km/h
                </span>
              </div>
            )}

            {telemetry.wildlifeAlert?.active && (
              <div className="px-3 py-1 rounded-xl bg-orange-950/95 border border-orange-400 text-orange-100 text-[10px] lg:text-[11px] font-black flex items-center gap-1.5 shadow-lg font-mono tabular-nums">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {telemetry.wildlifeAlert.label} ({telemetry.wildlifeAlert.distanceM}m) ·{' '}
                  {telemetry.wildlifeAlert.clearedByHorn ? 'CLEARING ROAD' : 'SLOW OR BLOW HORN'}
                </span>
              </div>
            )}

            {telemetry.hospitalDiversionTarget && (
              <div className="px-3 py-1 rounded-xl bg-emerald-950/95 border border-emerald-400 text-emerald-100 text-[10px] lg:text-[11px] font-black flex items-center gap-1.5 shadow-lg">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  Medical Green Corridor ➔ {telemetry.hospitalDiversionTarget.name}
                </span>
              </div>
            )}

            {telemetry.breakRequest && !telemetry.breakRequest.fulfilled && (
              <div className="pointer-events-auto px-3 py-1 rounded-xl bg-amber-950/95 border border-amber-400/70 text-amber-100 text-[10px] lg:text-[11px] font-bold flex items-center gap-2 shadow-lg">
                <Coffee className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {telemetry.breakRequest.label} ({Math.ceil(telemetry.breakRequest.urgencySec)}s)
                </span>
              </div>
            )}

            {/* Incoming Live Control Room Dispatch Banner */}
            {telemetry.controlRoomCall && !telemetry.controlRoomCall.resolved && (
              <div className="pointer-events-auto w-full max-w-[330px] sm:max-w-sm rounded-xl bg-[#101318]/96 border border-amber-400/70 p-2.5 shadow-2xl space-y-1.5 text-left">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-mono font-black uppercase text-amber-300 flex items-center gap-1 truncate">
                    <PhoneCall className="w-3 h-3 shrink-0" />
                    {telemetry.controlRoomCall.caller} · {telemetry.controlRoomCall.channel}
                  </span>
                  <span className="font-mono font-bold text-red-300 shrink-0 tabular-nums">
                    {Math.ceil(telemetry.controlRoomCall.urgencySec)}s
                  </span>
                </div>
                <div className="text-[11px] font-black text-white leading-snug">
                  {telemetry.controlRoomCall.title}
                </div>
                <div className="text-[10px] text-slate-300 leading-snug">
                  {telemetry.controlRoomCall.messageEn}
                </div>
                <div className="text-[10px] text-amber-200/90 leading-snug">
                  {telemetry.controlRoomCall.messageTa}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {telemetry.controlRoomCall.choices.map((ch) => (
                    <button
                      key={ch.id}
                      onClick={() => {
                        haptic(12);
                        onRespondControlRoom?.(ch.id);
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                        ch.style === 'primary'
                          ? 'sim-btn-amber'
                          : ch.style === 'warning'
                            ? 'bg-red-600 hover:bg-red-500 text-white'
                            : 'bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                  <button
                    onClick={() => setShowControlRoomModal(true)}
                    className="ml-auto px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[9px] font-bold text-[#00D4E8] cursor-pointer"
                  >
                    Radio Console
                  </button>
                </div>
              </div>
            )}
            </div>

            {telemetry.nearFacilityPrompt && (
              <div
                className={`pointer-events-auto px-3 py-1.5 rounded-xl bg-neutral-900/95 border shadow-xl flex items-center gap-2 ${
                  telemetry.nearFacilityPrompt.type === 'speed_camera'
                    ? 'border-rose-400/70'
                    : telemetry.nearFacilityPrompt.type === 'rail_crossing' &&
                        (telemetry.nearFacilityPrompt.gateClosed || telemetry.railGateClosed)
                      ? 'border-red-500/80'
                      : telemetry.nearFacilityPrompt.type === 'flood_zone'
                        ? 'border-sky-400/80'
                        : telemetry.nearFacilityPrompt.type === 'hospital'
                          ? 'border-emerald-400/80'
                          : telemetry.nearFacilityPrompt.type === 'school_zone'
                            ? 'border-yellow-400/80'
                            : 'border-amber-400/60'
                }`}
              >
                {telemetry.nearFacilityPrompt.type === 'police_check' ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                ) : telemetry.nearFacilityPrompt.type === 'speed_camera' ? (
                  <Camera className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                ) : telemetry.nearFacilityPrompt.type === 'rest_stop' ? (
                  <Coffee className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : telemetry.nearFacilityPrompt.type === 'flood_zone' ? (
                  <Waves className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                ) : telemetry.nearFacilityPrompt.type === 'hospital' ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : telemetry.nearFacilityPrompt.type === 'construction' ||
                  telemetry.nearFacilityPrompt.type === 'school_zone' ||
                  telemetry.nearFacilityPrompt.type === 'rail_crossing' ? (
                  <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 ${
                      telemetry.nearFacilityPrompt.type === 'rail_crossing'
                        ? 'text-red-400'
                        : telemetry.nearFacilityPrompt.type === 'school_zone'
                          ? 'text-yellow-400'
                          : 'text-orange-400'
                    }`}
                  />
                ) : (
                  <Fuel className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                )}
                <div className="text-[11px]">
                  <div className="font-bold text-white leading-tight">{telemetry.nearFacilityPrompt.name}</div>
                  {telemetry.nearFacilityPrompt.type === 'speed_camera' && (
                    <div className="text-[9px] font-mono font-black text-rose-300 uppercase">
                      ANPR Radar · Max {telemetry.nearFacilityPrompt.maxSpeedKmh ?? telemetry.zoneSpeedLimitKmh} km/h
                    </div>
                  )}
                  {telemetry.nearFacilityPrompt.type === 'school_zone' && (
                    <div className="text-[9px] font-mono font-black text-yellow-300 uppercase">
                      SCHOOL ZONE · MAX 30 KM/H · PEDESTRIANS
                    </div>
                  )}
                  {telemetry.nearFacilityPrompt.type === 'flood_zone' && (
                    <div className="text-[9px] font-mono font-black text-sky-300 uppercase">
                      WATERLOGGING {Math.round(telemetry.nearFacilityPrompt.waterDepthCm ?? 15)} CM
                    </div>
                  )}
                  {telemetry.nearFacilityPrompt.type === 'rail_crossing' && (
                    <div
                      className={`text-[9px] font-mono font-black uppercase ${
                        telemetry.nearFacilityPrompt.gateClosed || telemetry.railGateClosed
                          ? 'text-red-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {telemetry.nearFacilityPrompt.gateClosed || telemetry.railGateClosed
                        ? 'GATE CLOSED · TRAIN APPROACHING'
                        : 'LEVEL CROSSING · PROCEED WITH CAUTION'}
                    </div>
                  )}
                </div>
                {telemetry.nearFacilityPrompt.type === 'petrol' && (
                  <button
                    onClick={() => {
                      if (onRefuelOption) {
                        setShowFuelPumpModal(true);
                      } else {
                        onRefuel();
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[11px] font-black cursor-pointer shrink-0 font-mono tabular-nums"
                  >
                    {refuelCost > 0 ? `Diesel Pump · ₹${refuelCost}` : 'Tank Full'}
                  </button>
                )}
                {telemetry.nearFacilityPrompt.type === 'rest_stop' && (
                  <button
                    onClick={onRestBreak}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-[11px] font-black cursor-pointer shrink-0"
                  >
                    Tea ₹40
                  </button>
                )}
              </div>
            )}

            {telemetry.fuelPct <= 20 && !telemetry.nearFacilityPrompt && (
              <button
                onClick={onRefuel}
                className="pointer-events-auto px-3 py-1 rounded-xl bg-red-600 hover:bg-red-500 border border-red-300 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-lg font-mono tabular-nums"
              >
                <Fuel className="w-3.5 h-3.5" />
                Low Diesel ({telemetry.fuelPct}%) · ₹{refuelCost}
              </button>
            )}

            {telemetry.fatiguePct >= 55 && telemetry.nearFacilityPrompt?.type !== 'rest_stop' && (
              <button
                onClick={onRestBreak}
                className="pointer-events-auto px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-500 border border-amber-300 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Coffee className="w-3.5 h-3.5" />
                Fatigue {telemetry.fatiguePct}% · Tea ₹40
              </button>
            )}

            {telemetry.healthPct < 70 && (
              <button
                onClick={onRepairRoadside}
                className="pointer-events-auto px-3 py-1 rounded-xl bg-red-700 hover:bg-red-600 border border-red-300 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-lg font-mono tabular-nums"
              >
                <Wrench className="w-3.5 h-3.5" />
                Repair ({telemetry.healthPct}%) · ₹{repairCost}
              </button>
            )}

            {telemetry.dirtinessPct > 60 && (
              <button
                onClick={onWashRoadside}
                className="pointer-events-auto px-3 py-1 rounded-xl bg-sky-700 hover:bg-sky-600 border border-sky-300 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-lg font-mono tabular-nums"
              >
                <Droplets className="w-3.5 h-3.5" />
                Wash ({telemetry.dirtinessPct}%) · ₹{washCost}
              </button>
            )}

            {telemetry.isAtStop && (
              <button
                onClick={() => {
                  haptic(14);
                  onToggleDoors();
                }}
                className="pointer-events-auto min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300 text-xs font-black flex items-center gap-2 shadow-xl cursor-pointer"
              >
                <DoorOpen className="w-4 h-4 shrink-0" />
                {telemetry.doorsOpen && telemetry.boardingProgress ? (
                  <span className="flex items-center gap-2 font-mono tabular-nums">
                    <span>
                      Boarding {telemetry.boardingProgress.current}/{telemetry.boardingProgress.target} Pax
                      {telemetry.boardingProgress.boardedFare > 0
                        ? ` · +₹${telemetry.boardingProgress.boardedFare}`
                        : ''}
                    </span>
                    <span className="text-[10px] font-sans font-semibold text-emerald-100 hidden sm:inline">
                      [E] Close
                    </span>
                  </span>
                ) : telemetry.doorsOpen ? (
                  `Boarding... Tap [B] Whistle`
                ) : telemetry.canOpenDoors ? (
                  'Open Doors [E]'
                ) : (
                  'Slow < 3 km/h for Doors'
                )}
              </button>
            )}

            {/* Terminal Operations HUD Card (visible inside terminal zone) */}
            {telemetry.terminalOps?.isInTerminalZone && (
              <div className="pointer-events-auto w-full max-w-[330px] sm:max-w-[380px] rounded-xl bg-[#101318]/95 border border-[#168BFF]/40 p-2.5 shadow-xl text-left space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-[#00D4E8] truncate">
                      <Building2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">{telemetry.terminalOps.terminalNameTa}</span>
                    </div>
                    <div className="text-[11px] font-black text-[#F8FAFC] truncate">
                      {telemetry.terminalOps.terminalNameEn}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-black tabular-nums ${
                        telemetry.terminalOps.isGateSpeedViolation
                          ? 'bg-red-950 border-red-400 text-red-200'
                          : 'bg-[#168BFF]/15 border-[#168BFF]/40 text-[#00D4E8]'
                      }`}
                    >
                      GATE {telemetry.terminalOps.speedLimitKmh} KM/H
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                        telemetry.terminalOps.isProperlyParked
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : 'bg-white/10 text-slate-200 border border-white/10'
                      }`}
                    >
                      {telemetry.terminalOps.gatePhase.replace('_', ' ')}
                    </span>
                    <span className="text-slate-300">
                      Align:{' '}
                      <strong
                        className={
                          telemetry.terminalOps.parkingAccuracyPct >= 75
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }
                      >
                        {telemetry.terminalOps.parkingAccuracyPct}%
                      </strong>
                    </span>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] font-bold text-slate-200">
                    {telemetry.terminalOps.crowdLevelLabel} · {telemetry.terminalOps.demandMultiplier.toFixed(2)}x
                  </span>
                </div>

                {/* Interactive Bay Selector */}
                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  <span className="text-[9px] text-slate-400 uppercase font-bold mr-0.5">Bays:</span>
                  {Array.from(
                    { length: Math.min(8, Math.max(2, telemetry.terminalOps.bayCount)) },
                    (_, i) => i + 1
                  ).map((bayNum) => {
                    const isSelected = telemetry.terminalOps?.selectedBay === bayNum;
                    const isAssigned = telemetry.terminalOps?.assignedBay === bayNum;
                    return (
                      <button
                        key={bayNum}
                        onClick={() => {
                          haptic(8);
                          if (telemetry.terminalOps) {
                            onSelectTerminalBay?.(telemetry.terminalOps.terminalId, bayNum);
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#168BFF] border-[#00D4E8] text-white'
                            : isAssigned
                              ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200 hover:bg-emerald-900'
                              : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/15'
                        }`}
                        title={bayNum === 1 ? 'Bay 1 (Arrival / Express)' : `Departure Bay ${bayNum}`}
                      >
                        B{bayNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setShowDepartureBoard((v) => !v)}
                    className="ml-auto px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-[9px] font-bold text-[#00D4E8] cursor-pointer"
                  >
                    {showDepartureBoard ? 'Hide Board' : 'Departures'}
                  </button>
                </div>

                {/* Facilities Tags */}
                {telemetry.terminalOps.facilities.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {telemetry.terminalOps.facilities.slice(0, 4).map((fac) => (
                      <span
                        key={fac}
                        className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[8px] text-slate-300"
                      >
                        {fac}
                      </span>
                    ))}
                  </div>
                )}

                {/* Terminal Depot Service Actions */}
                {(telemetry.terminalOps.hasFuelBay ||
                  telemetry.terminalOps.hasMaintenanceBay ||
                  telemetry.fatiguePct >= 15) && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {telemetry.terminalOps.hasFuelBay && telemetry.fuelPct < 98 && (
                      <button
                        onClick={() => {
                          haptic(10);
                          setShowFuelPumpModal(true);
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-400/40 text-[9px] font-bold text-emerald-200 cursor-pointer"
                      >
                        <Fuel className="w-2.5 h-2.5" />
                        <span>Diesel Pump ₹{refuelCost}</span>
                      </button>
                    )}
                    {telemetry.terminalOps.hasMaintenanceBay && telemetry.healthPct < 98 && (
                      <button
                        onClick={() => {
                          haptic(10);
                          onRepairRoadside();
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/90 hover:bg-amber-900 border border-amber-400/40 text-[9px] font-bold text-amber-200 cursor-pointer"
                      >
                        <Wrench className="w-2.5 h-2.5" />
                        <span>Depot Repair ₹{repairCost}</span>
                      </button>
                    )}
                    {telemetry.terminalOps.hasMaintenanceBay && telemetry.dirtinessPct > 4 && (
                      <button
                        onClick={() => {
                          haptic(10);
                          onWashRoadside();
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/90 hover:bg-sky-900 border border-sky-400/40 text-[9px] font-bold text-sky-200 cursor-pointer"
                      >
                        <Droplets className="w-2.5 h-2.5" />
                        <span>Depot Wash ₹{Math.round(washCost * 0.75)}</span>
                      </button>
                    )}
                    {telemetry.fatiguePct >= 15 && (
                      <button
                        onClick={() => {
                          haptic(10);
                          onRestBreak();
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-[9px] font-bold text-amber-200 cursor-pointer"
                      >
                        <Coffee className="w-2.5 h-2.5" />
                        <span>Canteen Tea</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Expandable Live Departure Board */}
                {showDepartureBoard && (
                  <div className="mt-1 pt-1.5 border-t border-[#168BFF]/25 space-y-1 max-h-32 overflow-y-auto">
                    {telemetry.terminalOps.departures.map((row, idx) => (
                      <div
                        key={`${row.serviceNo}_${idx}`}
                        className="flex items-center justify-between gap-2 text-[9px] px-1.5 py-0.5 rounded bg-black/50 border border-white/5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-black text-[#00D4E8] shrink-0">
                            {row.serviceNo}
                          </span>
                          <span className="text-slate-200 truncate">
                            {row.destinationTa} · {row.destinationEn}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono shrink-0">
                          <span className="text-slate-400">B{row.bay}</span>
                          <span className="text-white">{row.timeStr}</span>
                          <span
                            className={
                              row.status === 'BOARDING'
                                ? 'text-emerald-400 font-bold'
                                : row.status === 'ARRIVING'
                                  ? 'text-sky-300'
                                  : 'text-amber-300'
                            }
                          >
                            {row.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Top-Right: Compact Stats + Camera + Fullscreen + Mute + Pause */}
          <div className="pointer-events-auto flex flex-col items-end gap-1 relative shrink-0">
            <div className="flex items-center gap-1 lg:gap-1.5 flex-wrap justify-end">
              <div
                data-hud-element="passengers"
                style={getHudStyle('passengers', 'top right', { skipScale: true })}
                className="hud-panel rounded-xl lg:rounded-2xl px-1.5 sm:px-2 lg:px-3 py-1 lg:py-1.5 flex items-center gap-1.5 lg:gap-2.5 text-[9.5px] sm:text-[10px] lg:text-[11px] border-[#168BFF]/30"
              >
                <div>
                  <div className="text-[7.5px] lg:text-[9px] text-slate-400">Fares</div>
                  <div className="font-mono font-black text-emerald-400 tabular-nums">
                    ₹{telemetry.totalEarnings}
                  </div>
                </div>
                {!vp.hideSecondaryTopStats && (
                  <div className="hidden lg:block">
                    <div className="text-[9px] text-slate-400 flex items-center gap-0.5">
                      <Ticket className="w-2.5 h-2.5" /> Tix
                    </div>
                    <div className="font-mono font-bold text-sky-300 tabular-nums">
                      {telemetry.ticketsIssued}
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-[7.5px] lg:text-[9px] text-slate-400 flex items-center gap-0.5">
                    <Users className="w-2.5 h-2.5" /> Pax
                  </div>
                  <div className="font-mono font-bold tabular-nums">
                    {telemetry.passengersOnboard}/{telemetry.seatCapacity ?? 36}
                    {(telemetry.standingPassengers ?? 0) > 0 && (
                      <span className="text-amber-300 ml-0.5">+{telemetry.standingPassengers}St</span>
                    )}
                  </div>
                </div>
                {!vp.hideSecondaryTopStats && (
                  <div className="hidden xl:block">
                    <div className="text-[9px] text-slate-400">Happy</div>
                    <div className="font-mono font-bold text-[#00D4E8] tabular-nums">
                      {telemetry.passengerSatisfaction}%
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-[7.5px] lg:text-[9px] text-slate-400">
                    {telemetry.gameMode === 'free' ? 'Mode' : 'Time'}
                  </div>
                  <div className="font-mono font-bold text-sky-300 tabular-nums">
                    {telemetry.gameMode === 'free' ? 'FREE' : timerText}
                  </div>
                </div>
              </div>

              <button
                data-hud-element="camera"
                style={getHudStyle('camera', 'top right', { skipScale: true })}
                onClick={() => toggleMenu('camera')}
                className={`min-w-[32px] min-h-[32px] sm:min-w-[34px] sm:min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] px-1.5 sm:px-2 lg:px-2.5 rounded-xl border cursor-pointer shadow-lg flex items-center gap-1 text-[10px] lg:text-[11px] font-bold transition-colors ${
                  showCameraMenu
                    ? 'sim-btn-amber border-[#00D4E8]'
                    : 'hud-panel hover:border-[#168BFF]/55 text-[#00D4E8]'
                }`}
                title="Switch Camera Angle [C]"
              >
                <Camera className="w-4 h-4" />
                <span className="hidden lg:inline">
                  {telemetry.specialCameraView && telemetry.specialCameraView !== 'none'
                    ? telemetry.specialCameraView.toUpperCase()
                    : activeCamera.name.split(' ')[0]}
                </span>
              </button>

              <button
                onClick={toggleFullscreen}
                className="min-w-[32px] min-h-[32px] sm:min-w-[34px] sm:min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:border-white/25 cursor-pointer flex items-center justify-center"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Gameplay'}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-[#00D4E8]" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-slate-200" />
                )}
              </button>

              <button
                onClick={onToggleMute}
                className="min-w-[32px] min-h-[32px] sm:min-w-[34px] sm:min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:border-white/25 cursor-pointer flex items-center justify-center"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-red-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
              </button>

              <button
                data-hud-element="pause"
                style={getHudStyle('pause', 'top right', { skipScale: true })}
                onClick={onPause}
                className="min-w-[32px] min-h-[32px] sm:min-w-[34px] sm:min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:border-[#168BFF]/55 cursor-pointer flex items-center justify-center"
                title="Pause [Esc]"
              >
                <Pause className="w-4 h-4 text-[#F8FAFC]" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {showPerformanceHud && telemetry.perfStats && (
                <div className="hud-panel px-2 py-0.5 rounded-lg text-[9px] lg:text-[10px] font-mono tabular-nums flex items-center gap-1.5 lg:gap-2 text-slate-200">
                  <span
                    className={
                      telemetry.perfStats.fps >= 45
                        ? 'text-emerald-400 font-bold'
                        : telemetry.perfStats.fps >= 28
                          ? 'text-amber-300 font-bold'
                          : 'text-red-400 font-bold'
                    }
                  >
                    {telemetry.perfStats.fps} FPS
                  </span>
                  <span className="text-slate-400">{telemetry.perfStats.frameTimeMs}ms</span>
                  <span className="text-sky-300">DC {telemetry.perfStats.drawCalls}</span>
                  <span className="hidden sm:inline text-slate-300">
                    {(telemetry.perfStats.triangles / 1000).toFixed(0)}k△
                  </span>
                  <span className="text-emerald-300">C:{telemetry.perfStats.activeChunks}</span>
                  <span className="text-amber-300">T:{telemetry.perfStats.activeTraffic}</span>
                  {telemetry.perfStats.memoryMb > 0 && (
                    <span className="hidden lg:inline text-slate-300">{telemetry.perfStats.memoryMb}MB</span>
                  )}
                  <span className="hidden lg:inline text-slate-400">
                    {telemetry.perfStats.pixelRatio.toFixed(1)}× · {telemetry.perfStats.qualityLevel}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-1 flex-wrap justify-end">
                <button
                  onClick={() => {
                    haptic(8);
                    onPeekMirror(telemetry.mirrorPeek === 'left' ? null : 'left');
                  }}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-lg border text-[8.5px] sm:text-[9px] lg:text-[10px] font-bold cursor-pointer ${
                    telemetry.mirrorPeek === 'left'
                      ? 'bg-[#168BFF] text-white border-[#00D4E8]'
                      : 'bg-[#101318]/85 border-white/10 text-slate-300 hover:text-white'
                  }`}
                  title="Glance Left Side Mirror"
                >
                  ◀ L-Mir
                </button>
                <button
                  onClick={() => {
                    haptic(8);
                    onPeekMirror(telemetry.mirrorPeek === 'right' ? null : 'right');
                  }}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-lg border text-[8.5px] sm:text-[9px] lg:text-[10px] font-bold cursor-pointer ${
                    telemetry.mirrorPeek === 'right'
                      ? 'bg-[#168BFF] text-white border-[#00D4E8]'
                      : 'bg-[#101318]/85 border-white/10 text-slate-300 hover:text-white'
                  }`}
                  title="Glance Right Side Mirror"
                >
                  R-Mir ▶
                </button>
                {onToggleCockpitHudMode && (
                  <button
                    onClick={() => {
                      haptic(8);
                      onToggleCockpitHudMode();
                    }}
                    className={`px-1.5 sm:px-2 py-0.5 rounded-lg border text-[8.5px] sm:text-[9px] lg:text-[10px] font-bold cursor-pointer ${
                      cockpitHudMode === 'full_cockpit'
                        ? 'bg-[#168BFF]/25 border-[#00D4E8]/55 text-sky-100'
                        : 'bg-emerald-600/30 border-emerald-400/50 text-emerald-200'
                    }`}
                    title="Switch between Full Cockpit minimal bar and Driving Assistance analog dials"
                  >
                    {cockpitHudMode === 'full_cockpit' ? 'Cockpit' : 'Assist'}
                  </button>
                )}
                {!vp.isShortLandscape && (
                  <button
                    onClick={onResetCameraLook}
                    className="px-1.5 sm:px-2 py-0.5 rounded-lg bg-[#101318]/85 border border-white/10 text-[8.5px] sm:text-[9px] lg:text-[10px] text-slate-300 hover:text-white cursor-pointer"
                  >
                    Reset View
                  </button>
                )}
              </div>
            </div>

            {/* 8 Camera Angles Dropdown */}
            {showCameraMenu && (
              <div className="absolute top-10 lg:top-12 right-0 w-56 sm:w-60 max-h-[calc(100dvh-5.5rem)] overflow-y-auto p-2 rounded-2xl aaa-panel border border-white/15 shadow-2xl space-y-1 z-40">
                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span>Camera Views (8 Angles)</span>
                  <button
                    onClick={() => {
                      onCycleCamera();
                      setActiveMenu('none');
                    }}
                    className="text-[#00D4E8] cursor-pointer"
                  >
                    Cycle [C]
                  </button>
                </div>
                {CAMERA_MODES.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => {
                      haptic(10);
                      onSetCameraMode(cam.id);
                      setActiveMenu('none');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs cursor-pointer ${
                      telemetry.cameraMode === cam.id && (!telemetry.specialCameraView || telemetry.specialCameraView === 'none')
                        ? 'sim-btn-amber font-bold'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <div className="font-bold">{cam.name}</div>
                    <div className="text-[10px] opacity-75">{cam.hint}</div>
                  </button>
                ))}
                {onSetSpecialCameraView && (
                  <div className="pt-1.5 mt-1.5 border-t border-white/10">
                    <div className="px-2 pb-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Special Angles
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'cabin', label: 'Cabin' },
                          { id: 'cabin_front', label: 'Front Cab' },
                          { id: 'cabin_rear', label: 'Rear Cab' },
                          { id: 'wheel', label: 'Wheel' },
                          { id: 'reverse', label: 'Reverse' },
                          { id: 'cinematic', label: 'Cinema' },
                        ] as const
                      ).map((sv) => (
                        <button
                          key={sv.id}
                          onClick={() => {
                            haptic(10);
                            onSetSpecialCameraView(telemetry.specialCameraView === sv.id ? 'none' : sv.id);
                            setActiveMenu('none');
                          }}
                          className={`px-2 py-1.5 rounded-xl text-center text-[11px] font-bold border cursor-pointer ${
                            telemetry.specialCameraView === sv.id
                              ? 'sim-btn-amber border-[#00D4E8]'
                              : 'bg-[#101318]/85 border-white/10 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {sv.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM MOBILE-FIRST DRIVING INTERFACE */}
        <div
          className={
            vp.isPortrait
              ? 'grid grid-cols-2 items-end gap-x-2 gap-y-1.5 w-full min-w-0'
              : 'flex flex-nowrap items-end justify-between gap-1.5 sm:gap-2 w-full min-w-0'
          }
        >
          {/* STEERING DOCK (Left by default; Right when Left/Right Control Layout is Swapped) */}
          <div
            className={`pointer-events-auto flex flex-col gap-1 shrink-0 ${
              vp.isPortrait
                ? isSwappedControls
                  ? 'col-start-2 row-start-2 justify-self-end items-end origin-bottom-right'
                  : 'col-start-1 row-start-2 justify-self-start items-start origin-bottom-left'
                : isSwappedControls
                  ? 'order-3 items-end origin-bottom-right'
                  : 'order-1 items-start origin-bottom-left'
            }`}
          >
            {/* Indicator & Hazard Row */}
            <div
              data-hud-element="indicators"
              style={getHudStyle('indicators', isSwappedControls ? 'bottom right' : 'bottom left')}
              className="flex items-center gap-1 hud-panel rounded-xl p-0.5 sm:p-1 border-[#168BFF]/30"
            >
              <button
                onClick={() => {
                  haptic(10);
                  onToggleLeftIndicator();
                }}
                className={`min-w-[34px] min-h-[30px] lg:min-w-[44px] lg:min-h-[40px] px-1.5 lg:px-2.5 rounded-lg text-[10px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.leftIndicator || telemetry.hazardLights
                    ? 'bg-amber-500 border-amber-300 text-neutral-950'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
                title="Left Indicator [Q]"
              >
                ◀ L
              </button>
              <button
                onClick={() => {
                  haptic(10);
                  onToggleHazardLights();
                }}
                className={`min-w-[32px] min-h-[30px] lg:min-w-[44px] lg:min-h-[40px] px-1.5 lg:px-2.5 rounded-lg text-[10px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.hazardLights
                    ? 'bg-red-500 border-red-300 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
                title="Hazard Lights [X]"
              >
                ▲
              </button>
              <button
                onClick={() => {
                  haptic(10);
                  onToggleRightIndicator();
                }}
                className={`min-w-[34px] min-h-[30px] lg:min-w-[44px] lg:min-h-[40px] px-1.5 lg:px-2.5 rounded-lg text-[10px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.rightIndicator || telemetry.hazardLights
                    ? 'bg-amber-500 border-amber-300 text-neutral-950'
                    : 'bg-white/5 border-white/10 text-slate-300'
                }`}
                title="Right Indicator [Z]"
              >
                R ▶
              </button>
            </div>

            {/* Steering Modes: Large Realistic Ashok Leyland Virtual Wheel / Multi-Touch Arrows / Gyro Tilt */}
            {steeringMode === 'wheel' && (() => {
              const rawWheelScale = clampResponsive(
                hudEditorConfig?.wheelScale ?? steeringWheelSize,
                0.7,
                1.35
              );
              const safeOffsetX = Math.max(-24, Math.min(48, steeringWheelOffsetX));
              const safeOffsetY = Math.max(-16, Math.min(64, steeringWheelOffsetY));
              const responsiveBaseWheel = Math.min(220, Math.round(vp.maxWheelPx * 0.92));
              const visualWheelPx = Math.round(
                clampResponsive(
                  responsiveBaseWheel * rawWheelScale * (0.68 + 0.32 * safeHudScale),
                  92,
                  vp.maxWheelPx
                )
              );
              const hitTargetPx = Math.round(
                clampResponsive(visualWheelPx * 1.16, visualWheelPx + 8, vp.maxWheelHitPx)
              );
              const keyboardVisualSteer =
                Math.abs(telemetry.steerAngle) > 0.005
                  ? Math.max(-1, Math.min(1, telemetry.steerAngle / 0.62))
                  : 0;
              const displayedWheelSteer =
                Math.abs(wheelSteerVisual) > 0.004 ? wheelSteerVisual : keyboardVisualSteer;
              const isActivelyTurning = Math.abs(displayedWheelSteer) > 0.04;

              const wheelHudStyle = getHudStyle(
                'steering',
                isSwappedControls ? 'bottom right' : 'bottom left',
                { skipScale: true }
              );
              const baseOffsetTx =
                safeOffsetX !== 0 || safeOffsetY !== 0
                  ? `translate(${isSwappedControls ? -safeOffsetX : safeOffsetX}px, ${-safeOffsetY}px)`
                  : '';
              const mergedWheelTransform = [wheelHudStyle.transform, baseOffsetTx]
                .filter(Boolean)
                .join(' ');

              return (
                <div
                  data-hud-element="steering"
                  onPointerDown={handleWheelPointerDown}
                  onPointerMove={handleWheelPointerMove}
                  onPointerUp={handleWheelPointerUp}
                  onPointerCancel={handleWheelPointerUp}
                  onLostPointerCapture={handleWheelPointerUp}
                  className="relative -m-1 sm:-m-2 rounded-full flex items-center justify-center touch-none cursor-grab active:cursor-grabbing select-none"
                  style={{
                    ...wheelHudStyle,
                    width: `${hitTargetPx}px`,
                    height: `${hitTargetPx}px`,
                    transform: mergedWheelTransform || undefined,
                  }}
                  aria-label="Virtual Steering Wheel"
                >
                  {/* Visual Ashok Leyland Wheel scaled smoothly by viewport + user size without overlapping GPS */}
                  <div
                    className={`relative rounded-full flex items-center justify-center shadow-[0_14px_34px_rgba(0,0,0,0.75)] border transition-colors ${
                      isActivelyTurning
                        ? 'bg-[#101318]/65 border-[#168BFF]/65'
                        : 'bg-[#101318]/50 border-white/15'
                    }`}
                    style={{
                      width: `${visualWheelPx}px`,
                      height: `${visualWheelPx}px`,
                    }}
                  >
                    <svg
                      viewBox="0 0 240 240"
                      className="w-[95%] h-[95%] pointer-events-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.7)]"
                      style={{ transform: `rotate(${-displayedWheelSteer * 200}deg)` }}
                    >
                      {/* Outer vulcanized rubber grip rim */}
                      <circle cx="120" cy="120" r="100" fill="none" stroke="#11161f" strokeWidth="26" />
                      <circle cx="120" cy="120" r="100" fill="none" stroke="#1f2733" strokeWidth="20" />
                      <circle cx="120" cy="120" r="100" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
                      {/* Ribbed grip notches along upper & lateral arc */}
                      <circle
                        cx="120"
                        cy="120"
                        r="100"
                        fill="none"
                        stroke="rgba(148,163,184,0.22)"
                        strokeWidth="16"
                        strokeDasharray="2 7"
                      />
                      {/* Molded thumb rests at 9:30 and 2:30 */}
                      <path d="M23 94 Q32 104 24 116" fill="none" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
                      <path d="M217 94 Q208 104 216 116" fill="none" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
                      {/* Top 12 o'clock cyan-silver alignment stripe */}
                      <rect x="113" y="8" width="14" height="24" rx="4" fill="#00D4E8" stroke="#E2E8F0" strokeWidth="1" />

                      {/* 3 Contoured Ashok Leyland metallic spokes (top window kept clear) */}
                      <path d="M28 111 L86 113 L86 131 L28 129 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                      <path d="M212 111 L154 113 L154 131 L212 129 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                      <path d="M106 150 L134 150 L130 212 L110 212 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                      {/* Lower diagonal reinforcing spokes */}
                      <path d="M46 176 L92 142 L99 152 L54 185 Z" fill="#1e293b" stroke="#334155" strokeWidth="1.2" />
                      <path d="M194 176 L148 142 L141 152 L186 185 Z" fill="#1e293b" stroke="#334155" strokeWidth="1.2" />

                      {/* Cushioned Central Horn Pad */}
                      <circle cx="120" cy="122" r="36" fill="#0b111b" stroke="#334155" strokeWidth="4" />
                      <circle cx="120" cy="122" r="29" fill="#101318" stroke="#168BFF" strokeWidth="2" />
                      <text x="120" y="118" textAnchor="middle" fill="#F8FAFC" fontSize="11.5" fontWeight="900" letterSpacing="1.2">
                        ASHOK
                      </text>
                      <text x="120" y="131" textAnchor="middle" fill="#00D4E8" fontSize="8.5" fontWeight="800" letterSpacing="1.4">
                        TNSTC
                      </text>
                    </svg>
                  </div>
                </div>
              );
            })()}

            {steeringMode === 'arrows' && (
              <div
                data-hud-element="steering"
                style={getHudStyle('steering', isSwappedControls ? 'bottom right' : 'bottom left')}
                className="flex items-center gap-2"
              >
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture error
                    }
                    haptic(10);
                    updateArrowSteer('left', true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    updateArrowSteer('left', false);
                  }}
                  onPointerCancel={() => updateArrowSteer('left', false)}
                  onLostPointerCapture={() => updateArrowSteer('left', false)}
                  className="w-15 h-15 lg:w-20 lg:h-20 rounded-2xl hud-panel border-2 border-white/25 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                  aria-label="Steer Left"
                >
                  <ArrowLeft className="w-7 h-7 lg:w-8 lg:h-8" />
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture error
                    }
                    haptic(10);
                    updateArrowSteer('right', true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    updateArrowSteer('right', false);
                  }}
                  onPointerCancel={() => updateArrowSteer('right', false)}
                  onLostPointerCapture={() => updateArrowSteer('right', false)}
                  className="w-15 h-15 lg:w-20 lg:h-20 rounded-2xl hud-panel border-2 border-white/25 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                  aria-label="Steer Right"
                >
                  <ArrowRight className="w-7 h-7 lg:w-8 lg:h-8" />
                </button>
              </div>
            )}

            {steeringMode === 'tilt' && (
              <div
                data-hud-element="steering"
                style={getHudStyle('steering', isSwappedControls ? 'bottom right' : 'bottom left')}
                className="flex flex-col gap-1.5"
              >
                {!tiltPermitted ? (
                  <button
                    onClick={requestTiltPermission}
                    className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-amber-500 text-neutral-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    Enable Gyro Tilt
                  </button>
                ) : (
                  <div className="px-2.5 py-1 rounded-xl hud-panel text-[10px] font-mono text-emerald-300 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" />
                    Tilt: {Math.round(-wheelSteerVisual * 100)}%
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore synthetic pointer capture error
                      }
                      updateArrowSteer('left', true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      updateArrowSteer('left', false);
                    }}
                    onPointerCancel={() => updateArrowSteer('left', false)}
                    className="w-12 h-12 lg:w-13 lg:h-13 rounded-xl hud-panel border border-white/20 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                    aria-label="Steer Left"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore synthetic pointer capture error
                      }
                      updateArrowSteer('right', true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      updateArrowSteer('right', false);
                    }}
                    onPointerCancel={() => updateArrowSteer('right', false)}
                    className="w-12 h-12 lg:w-13 lg:h-13 rounded-xl hud-panel border border-white/20 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                    aria-label="Steer Right"
                  >
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CENTER-BOTTOM: Full Cockpit Minimal Bar OR Ashok Leyland Analog Assistance Cluster */}
          <div
            className={`pointer-events-auto relative flex flex-col items-center gap-1 min-w-0 shrink origin-bottom ${
              vp.isPortrait ? 'col-span-2 row-start-1 justify-self-center w-full' : 'order-2 w-auto'
            }`}
            style={{
              transform: `scale(${Number(
                clampResponsive(
                  vp.clusterScale * (0.72 + 0.28 * safeHudScale),
                  0.66,
                  1.18
                ).toFixed(3)
              )})`,
            }}
          >
            {/* Collapsible Cab & Lights Popover Drawer */}
            {showMobileDrawer && (
              <div className="hud-panel rounded-2xl p-2 lg:p-2.5 w-[min(86vw,420px)] max-h-[calc(100dvh-7.5rem)] overflow-y-auto absolute bottom-full mb-1.5 space-y-1.5 lg:space-y-2 z-30">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={onToggleIgnition}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-black border flex items-center gap-1 cursor-pointer ${
                      telemetry.engineRunning
                        ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                        : 'bg-amber-500 text-neutral-950 border-amber-300'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Engine [I]
                  </button>
                  <button
                    onClick={onToggleDoors}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      telemetry.doorsOpen
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-white/5 border-white/10 text-neutral-300'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    Doors [E]
                  </button>
                  {telemetry.hasLuggageBays && onToggleLuggage && (
                    <button
                      onClick={onToggleLuggage}
                      className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                        telemetry.luggageOpen
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-white/5 border-white/10 text-neutral-300'
                      }`}
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      Luggage [ ]
                    </button>
                  )}
                  {onToggleParkingLights && (
                    <button
                      onClick={onToggleParkingLights}
                      className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                        telemetry.parkingLightsOn || telemetry.headlightsOn
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                          : 'bg-white/5 border-white/10 text-neutral-300'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      POS
                    </button>
                  )}
                  <button
                    onClick={onToggleHeadlights}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      telemetry.headlightsOn
                        ? 'bg-[#168BFF]/25 border-[#168BFF] text-sky-100'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    Lights [L]
                  </button>
                  <button
                    onClick={onToggleHighBeam}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      telemetry.highBeam
                        ? 'bg-sky-500 border-sky-300 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Beam [J]
                  </button>
                  <button
                    onClick={onCycleWiperSpeed ?? onToggleWipers}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      telemetry.wiperSpeed > 0 || telemetry.wipersOn
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    <Wind className="w-3.5 h-3.5" />
                    Wiper: {['OFF', 'INT', 'LO', 'HI'][telemetry.wiperSpeed ?? (telemetry.wipersOn ? 2 : 0)]}
                  </button>
                  <button
                    onClick={() => onToggleCabinLight?.()}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      telemetry.cabinLightOn
                        ? 'bg-[#168BFF]/25 border-[#00D4E8] text-sky-100'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    Cabin Light
                  </button>
                  <button
                    onClick={() => onCycleDashBrightness?.()}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                  >
                    Dash {telemetry.dashBrightness > 1 ? 'HI' : telemetry.dashBrightness < 0.6 ? 'LO' : 'STD'}
                  </button>
                  <button
                    onClick={() => onToggleSeatbelt?.()}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      telemetry.seatbeltOn
                        ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                        : 'bg-red-500/20 border-red-400/50 text-red-200'
                    }`}
                  >
                    {telemetry.seatbeltOn ? 'Belt Fastened' : 'Fasten Belt'}
                  </button>
                  <button
                    onClick={onToggleCruiseControl}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      telemetry.cruiseSpeed !== null
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {telemetry.cruiseSpeed !== null ? `CC ${telemetry.cruiseSpeed}` : 'CC [V]'}
                  </button>
                  <button
                    onClick={onConductorWhistle}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
                  >
                    Whistle [B]
                  </button>
                  <button
                    onClick={onAnnounceStop}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/20 border border-sky-400/40 text-sky-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    Stop [O]
                  </button>
                  <button
                    onClick={() => toggleMenu('horn')}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#168BFF]/20 border border-[#168BFF]/45 text-sky-200 cursor-pointer"
                  >
                    Horn ♪{telemetry.activeHornId + 1}
                  </button>
                  <button
                    onClick={() => toggleMenu('radio')}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5 text-[#00D4E8]" />
                    {activeStation.freq === '---' ? 'FM' : activeStation.freq}
                  </button>
                  <button
                    onClick={() => toggleMenu('cab')}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Seat &amp; Mirrors
                  </button>
                </div>

                {/* Time & Weather Switchers */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                  <div className="flex items-center gap-1 flex-wrap">
                    {TIME_OF_DAY_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => onSetTimeOfDay(preset.id)}
                        title={preset.name}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          telemetry.timeOfDay === preset.id
                            ? 'bg-[#168BFF]/25 text-[#00D4E8] border border-[#168BFF]/50'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {preset.id === 'sunrise' ? (
                          <Sunrise className="w-3.5 h-3.5 text-orange-300" />
                        ) : preset.id === 'day' ? (
                          <Sun className="w-3.5 h-3.5 text-amber-300" />
                        ) : preset.id === 'afternoon' ? (
                          <Sun className="w-3.5 h-3.5 text-yellow-200" />
                        ) : preset.id === 'sunset' ? (
                          <Sunset className="w-3.5 h-3.5 text-orange-400" />
                        ) : preset.id === 'night' ? (
                          <Moon className="w-3.5 h-3.5 text-sky-300" />
                        ) : (
                          <Moon className="w-3.5 h-3.5 text-indigo-300" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {(['sunny', 'cloudy', 'fog', 'rain', 'thunderstorm'] as WeatherId[]).map((wid) => (
                      <button
                        key={wid}
                        onClick={() => onSetWeather(wid)}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          telemetry.weather === wid
                            ? 'bg-sky-500/25 border border-sky-400/40'
                            : 'opacity-65 hover:opacity-100'
                        }`}
                      >
                        {renderWeatherIcon(wid)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Passenger Cabin Comfort Controls */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-white/10">
                  {onToggleWindows && (
                    <button
                      onClick={() => {
                        haptic(8);
                        onToggleWindows();
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        telemetry.cabinComfort?.windowsOpen
                          ? 'bg-sky-600/35 border-sky-400 text-sky-100'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      Windows {telemetry.cabinComfort?.windowsOpen ? 'Open' : 'Closed'}
                    </button>
                  )}
                  {onToggleCurtains && (
                    <button
                      onClick={() => {
                        haptic(8);
                        onToggleCurtains();
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        telemetry.cabinComfort?.curtainsClosed
                          ? 'bg-[#168BFF]/25 border-[#168BFF] text-sky-100'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      Curtains {telemetry.cabinComfort?.curtainsClosed ? 'Drawn' : 'Open'}
                    </button>
                  )}
                  {onToggleAc && (
                    <button
                      onClick={() => {
                        haptic(8);
                        onToggleAc();
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        telemetry.cabinComfort?.acOn
                          ? 'bg-emerald-600/35 border-emerald-400 text-emerald-100'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      AC {telemetry.cabinComfort?.acOn ? 'ON' : 'OFF'}
                    </button>
                  )}
                  {onToggleReadingLights && (
                    <button
                      onClick={() => {
                        haptic(8);
                        onToggleReadingLights();
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        telemetry.cabinComfort?.readingLightsOn
                          ? 'bg-[#168BFF]/25 border-[#00D4E8] text-sky-100'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      Reading Lamps {telemetry.cabinComfort?.readingLightsOn ? 'ON' : 'OFF'}
                    </button>
                  )}
                  {onToggleSeatRecliners && (
                    <button
                      onClick={() => {
                        haptic(8);
                        onToggleSeatRecliners();
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        telemetry.cabinComfort?.seatsReclined
                          ? 'bg-[#168BFF]/35 border-[#00D4E8] text-sky-100'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      Seats {telemetry.cabinComfort?.seatsReclined ? 'Reclined' : 'Upright'}
                    </button>
                  )}
                  {telemetry.preTripState && (
                    <button
                      onClick={() => setShowPreTripModal(true)}
                      className="min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold border bg-white/8 hover:bg-white/15 border-white/15 text-[#00D4E8] cursor-pointer ml-auto"
                    >
                      Pre-Trip ({telemetry.preTripState.scorePct}%)
                    </button>
                  )}
                </div>

                {/* Scheduled AI Route Bus Convoy Intervals */}
                {telemetry.aiRouteConvoy && telemetry.aiRouteConvoy.length > 0 && (
                  <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono text-slate-300">
                    <span className="text-[#00D4E8] font-bold">Route Convoy:</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {telemetry.aiRouteConvoy.map((c) => (
                        <span
                          key={c.id}
                          className="px-1.5 py-0.5 rounded bg-white/8 border border-white/12 text-[9px] text-slate-200"
                        >
                          {c.serviceCode} · {c.intervalLabel} ({c.distanceMeters}m)
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Luggage Hold Weight & Trim Distribution */}
                {telemetry.luggageManifest && onRebalanceLuggage && (
                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-mono text-slate-300 truncate">
                      Luggage: {telemetry.luggageManifest.totalWeightKg}/{telemetry.luggageManifest.maxCapacityKg}kg
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {(['front', 'balanced', 'rear'] as LuggageBalance[]).map((bal) => (
                        <button
                          key={bal}
                          onClick={() => {
                            haptic(8);
                            onRebalanceLuggage(bal);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border cursor-pointer ${
                            telemetry.luggageManifest?.balance === bal
                              ? 'sim-btn-amber border-[#00D4E8]'
                              : 'bg-white/5 border-white/10 text-slate-300'
                          }`}
                        >
                          {bal}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Horn Selector Popup */}
            {showHornMenu && (
              <div className="w-56 max-h-[calc(100dvh-7.5rem)] overflow-y-auto p-2 rounded-xl aaa-panel border border-white/15 shadow-2xl space-y-1 z-40 absolute bottom-full mb-1.5">
                {HORN_OPTIONS.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => {
                      onSelectHorn(h.id);
                      onAirHorn();
                      setActiveMenu('none');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex justify-between cursor-pointer ${
                      telemetry.activeHornId === h.id
                        ? 'sim-btn-amber font-bold'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <span>{h.name}</span>
                    <span className="font-mono">[{h.shortcut}]</span>
                  </button>
                ))}
              </div>
            )}

            {/* FM Radio Popup */}
            {showRadioMenu && (
              <div className="w-60 max-h-[calc(100dvh-7.5rem)] overflow-y-auto p-2 rounded-xl aaa-panel border border-white/15 shadow-2xl space-y-1 z-40 absolute bottom-full mb-1.5">
                {FM_RADIO_STATIONS.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      onSelectRadio(st.id);
                      setActiveMenu('none');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs cursor-pointer ${
                      telemetry.radioStationId === st.id
                        ? 'sim-btn-amber font-bold'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <div className="flex justify-between">
                      <span>{st.name}</span>
                      <span className="font-mono">{st.freq}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Seat, Mirrors & Cluster Diagnostics Popup */}
            {showCabMenu && (
              <div className="w-64 max-h-[calc(100dvh-7.5rem)] overflow-y-auto p-2.5 rounded-xl aaa-panel border border-white/15 shadow-2xl space-y-2 z-40 text-xs absolute bottom-full mb-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-200">Cockpit &amp; Mirrors</span>
                  <span className="text-[10px] font-mono text-[#00D4E8] truncate max-w-[120px]">
                    {telemetry.cockpitVariantLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-lg bg-[#101318] border border-white/10 font-mono text-[10px] tabular-nums">
                  <div>
                    <span className="text-slate-400">ODO </span>
                    <span className="text-white font-bold">{telemetry.odometerKm.toFixed(1)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>
                      <span className="text-slate-400">TRP </span>
                      <span className="text-emerald-300 font-bold">{telemetry.tripKm.toFixed(1)}</span>
                    </span>
                    <button
                      onClick={() => onResetTripMeter?.()}
                      className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[9px] font-sans font-bold cursor-pointer"
                    >
                      RST
                    </button>
                  </div>
                  <div>
                    <span className="text-slate-400">BAT </span>
                    <span className={telemetry.batteryVolts < 23.2 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                      {telemetry.batteryVolts.toFixed(1)}V
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">OIL </span>
                    <span className={telemetry.engineRunning && telemetry.oilPressureBar < 1.2 ? 'text-red-400 font-bold' : 'text-sky-300 font-bold'}>
                      {telemetry.oilPressureBar.toFixed(1)}b
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Seat Height</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onAdjustSeat(-0.04)}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-mono cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-mono w-10 text-center tabular-nums">
                      {telemetry.seatOffsetY >= 0
                        ? `+${telemetry.seatOffsetY.toFixed(2)}`
                        : telemetry.seatOffsetY.toFixed(2)}
                    </span>
                    <button
                      onClick={() => onAdjustSeat(0.04)}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-mono cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">Mirror Aim</span>
                  <div className="flex items-center gap-1 font-mono">
                    <button
                      onClick={() => onAdjustMirrorAngle?.(-0.04, 0)}
                      className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                      title="Pan Mirrors In/Left"
                    >
                      ◀
                    </button>
                    <button
                      onClick={() => onAdjustMirrorAngle?.(0, 0.03)}
                      className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                      title="Tilt Mirrors Up"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => onAdjustMirrorAngle?.(0, -0.03)}
                      className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                      title="Tilt Mirrors Down"
                    >
                      ▼
                    </button>
                    <button
                      onClick={() => onAdjustMirrorAngle?.(0.04, 0)}
                      className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                      title="Pan Mirrors Out/Right"
                    >
                      ▶
                    </button>
                  </div>
                </div>
                <button
                  onClick={onToggleMirror}
                  className={`w-full py-1.5 rounded-lg font-bold text-xs cursor-pointer ${
                    telemetry.mirrorWide ? 'sim-btn-amber' : 'bg-white/10 text-slate-200'
                  }`}
                >
                  Mirror FOV: {telemetry.mirrorWide ? 'Wide (76°)' : 'Standard (68°)'}
                </button>
              </div>
            )}

            {/* Breakdown & Roadside Recovery Lockout Panel */}
            {telemetry.breakdownState?.active && (
              <div className="hud-panel rounded-xl p-2.5 w-[min(88vw,380px)] border border-red-400/70 bg-red-950/90 space-y-1.5 text-left mb-1">
                <div className="flex items-center justify-between text-[11px] font-black text-red-200">
                  <span className="flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-amber-300" />
                    Breakdown: {telemetry.breakdownState.reason}
                  </span>
                  {telemetry.breakdownState.recoveryMode !== 'none' && (
                    <span className="font-mono text-amber-300">
                      ETA {Math.ceil(telemetry.breakdownState.etaSeconds)}s
                    </span>
                  )}
                </div>
                {telemetry.breakdownState.recoveryMode === 'none' ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => onRequestRecovery?.('mechanic')}
                      className="min-h-[34px] px-2 py-1 rounded-lg sim-btn-amber text-[10px] font-black cursor-pointer"
                    >
                      Mobile Mechanic (-₹90 · 5s)
                    </button>
                    <button
                      onClick={() => onRequestRecovery?.('tow')}
                      className="min-h-[34px] px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-black cursor-pointer"
                    >
                      Tow Recovery (-₹140 · 8s)
                    </button>
                  </div>
                ) : (
                  <div className="h-1.5 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{
                        width: `${Math.max(
                          5,
                          Math.round(
                            ((telemetry.breakdownState.totalEtaSeconds - telemetry.breakdownState.etaSeconds) /
                              Math.max(1, telemetry.breakdownState.totalEtaSeconds)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Ultrasonic Parking Assistant Bar */}
            {telemetry.parkingAssist?.active && (
              <div
                className={`px-3 py-1 rounded-xl border text-[10px] font-mono font-black flex items-center gap-2.5 shadow-lg ${
                  telemetry.parkingAssist.zone === 'danger'
                    ? 'bg-red-950/95 border-red-400 text-red-200'
                    : telemetry.parkingAssist.zone === 'caution'
                      ? 'bg-amber-950/95 border-amber-400 text-amber-200'
                      : telemetry.parkingAssist.zone === 'aligned'
                        ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                        : 'bg-sky-950/95 border-sky-400 text-sky-200'
                }`}
              >
                <span>PARK {telemetry.parkingAssist.zone.toUpperCase()}</span>
                <span>Rear {telemetry.parkingAssist.rearDistanceM.toFixed(1)}m</span>
                <span>Lat {telemetry.parkingAssist.lateralOffsetM.toFixed(1)}m</span>
                <span>Yaw {Math.round(telemetry.parkingAssist.headingErrorDeg)}°</span>
              </div>
            )}

            {/* Dedicated Warning & Semantic Tell-Tale Strip (synced with 3D Ashok Leyland cluster) */}
            {showDashboardHud && (telemetry.leftIndicator ||
              telemetry.rightIndicator ||
              telemetry.hazardLights ||
              telemetry.headlightsOn ||
              telemetry.highBeam ||
              isLowFuel ||
              telemetry.checkEngine ||
              telemetry.absActive ||
              telemetry.lowAirPressure ||
              isHotTemp ||
              telemetry.parkingBrake ||
              !telemetry.seatbeltOn ||
              telemetry.doorsOpen ||
              (telemetry.engineRunning && telemetry.oilPressureBar < 1.8) ||
              telemetry.batteryVolts < 23.8 ||
              telemetry.retarderOn) && (
              <div
                data-hud-element="dashboard_warnings"
                className="flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#101318]/95 border border-slate-700/80 text-[9px] font-mono font-black tracking-wide shadow-lg"
              >
                {(telemetry.leftIndicator || telemetry.hazardLights) && (
                  <span className="text-emerald-400">◀ L</span>
                )}
                {(telemetry.rightIndicator || telemetry.hazardLights) && (
                  <span className="text-emerald-400">R ▶</span>
                )}
                {telemetry.headlightsOn && !telemetry.highBeam && (
                  <span className="text-emerald-400">HEAD</span>
                )}
                {telemetry.highBeam && <span className="text-sky-400">HI</span>}
                {telemetry.parkingBrake && <span className="text-red-400">(P)</span>}
                {!telemetry.seatbeltOn && <span className="text-red-400">BELT</span>}
                {isLowFuel && <span className="text-yellow-300">FUEL</span>}
                {telemetry.absActive && <span className="text-amber-300">ABS</span>}
                {telemetry.checkEngine && <span className="text-amber-400">CHK</span>}
                {telemetry.lowAirPressure && <span className="text-red-400">AIR</span>}
                {telemetry.engineRunning && telemetry.oilPressureBar < 1.8 && (
                  <span className="text-red-400">OIL</span>
                )}
                {telemetry.batteryVolts < 23.8 && <span className="text-amber-300">BAT</span>}
                {isHotTemp && <span className="text-red-400">TEMP</span>}
                {telemetry.doorsOpen && <span className="text-amber-300">DOOR</span>}
                {telemetry.retarderOn && (
                  <span className={telemetry.retarderActive ? 'text-sky-300' : 'text-slate-200'}>
                    RET
                  </span>
                )}
              </div>
            )}

            {!showDashboardHud ? (
              <div className="rounded-xl px-2 py-1 flex items-center gap-1.5 bg-[#101318]/90 border border-[#168BFF]/35 shadow-lg">
                <button
                  onClick={() => {
                    haptic(10);
                    onToggleDoors();
                  }}
                  className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                    telemetry.doorsOpen
                      ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                      : 'bg-[#1B222C] border-slate-600 text-white hover:bg-slate-700'
                  }`}
                >
                  {telemetry.doorsOpen ? 'Doors Open' : 'Doors [E]'}
                </button>
                {onToggleDashboardHud && (
                  <button
                    onClick={() => {
                      haptic(8);
                      onToggleDashboardHud();
                    }}
                    className="min-h-[30px] px-2 py-0.5 rounded-lg bg-[#168BFF]/20 hover:bg-[#168BFF]/35 border border-[#00D4E8]/50 text-[10px] font-bold text-[#00D4E8] cursor-pointer"
                    title="Show dashboard gauges"
                  >
                    Show Dash
                  </button>
                )}
                <button
                  onClick={() => {
                    haptic(8);
                    toggleMenu('drawer');
                  }}
                  className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    showMobileDrawer
                      ? 'sim-btn-amber border-[#00D4E8]'
                      : 'bg-[#1B222C] border-slate-600 text-white'
                  }`}
                >
                  <span>Cab</span>
                  {showMobileDrawer ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            ) : showMinimalCockpitHud ? (
              /* Full Cockpit Mode: dark charcoal high-contrast slim bar leaving unobstructed 3D dashboard clear */
              <div className="rounded-xl px-2.5 py-1 flex flex-wrap justify-center sm:flex-nowrap items-center gap-1.5 sm:gap-2 max-w-full text-[10px] lg:text-[11px] bg-[#101318]/95 border border-[#168BFF]/35 shadow-xl">
                <div
                  data-hud-element="gear_indicator"
                  style={getHudStyle('gear_indicator', 'bottom center')}
                  className={`px-2 py-0.5 rounded-md font-mono font-black text-xs border ${
                    telemetry.gear === 'R'
                      ? 'bg-red-950/90 border-red-400 text-red-300'
                      : telemetry.gear === 'P'
                        ? 'bg-amber-950/90 border-amber-400 text-amber-300'
                        : 'bg-[#1B222C] border-slate-500 text-white'
                  }`}
                >
                  {telemetry.gear}
                </div>
                <span
                  data-hud-element="speed"
                  style={getHudStyle('speed', 'bottom center')}
                  className="font-mono font-black text-white tabular-nums"
                >
                  {displaySpeed} <span className="text-slate-300 text-[9px] font-bold">{speedUnitLabel}</span>
                </span>
                <span className="hidden sm:inline font-mono font-bold text-slate-200 tabular-nums text-[9px]">
                  {Math.round(liveRpm)} <span className="text-slate-400">RPM</span>
                </span>
                <div
                  data-hud-element="fuel"
                  style={getHudStyle('fuel', 'bottom center')}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1B222C] border ${
                    isLowFuel ? 'border-yellow-400/80 text-yellow-300' : 'border-slate-700 text-white'
                  }`}
                >
                  <span className="text-[8px] font-bold text-slate-300">F</span>
                  <div className="w-8 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${isLowFuel ? 'bg-yellow-400' : 'bg-[#00D4E8]'}`}
                      style={{ width: `${fuelGaugePct}%` }}
                    />
                  </div>
                  <span className="font-mono font-bold tabular-nums text-[9px]">{telemetry.fuelPct}%</span>
                </div>
                <div
                  className={`hidden md:flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1B222C] border ${
                    isHotTemp
                      ? 'border-red-500 text-red-400'
                      : isWarmTemp
                        ? 'border-amber-400/70 text-amber-300'
                        : 'border-slate-700 text-white'
                  }`}
                >
                  <span className="text-[8px] font-bold text-slate-300">T</span>
                  <span className="font-mono font-bold tabular-nums text-[9px]">{telemetry.engineTempC}°C</span>
                </div>
                <button
                  onClick={() => {
                    haptic(10);
                    onToggleDoors();
                  }}
                  className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                    telemetry.doorsOpen
                      ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                      : 'bg-[#1B222C] border-slate-600 text-white hover:bg-slate-700'
                  }`}
                >
                  {telemetry.doorsOpen ? 'Doors Open' : 'Doors [E]'}
                </button>
                {onToggleCockpitHudMode && (
                  <button
                    onClick={() => {
                      haptic(8);
                      onToggleCockpitHudMode();
                    }}
                    className="min-h-[30px] px-2 py-0.5 rounded-lg bg-[#1B222C] hover:bg-slate-700 border border-slate-500 text-[10px] font-bold text-white cursor-pointer"
                    title="Show full analog instrument cluster"
                  >
                    Dials
                  </button>
                )}
                <button
                  onClick={() => {
                    haptic(8);
                    toggleMenu('drawer');
                  }}
                  className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    showMobileDrawer
                      ? 'sim-btn-amber border-[#00D4E8]'
                      : 'bg-[#1B222C] border-slate-600 text-white'
                  }`}
                >
                  <span>Cab</span>
                  {showMobileDrawer ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            ) : (
              /* High-Contrast Ashok Leyland Commercial Instrument Cluster (Deep Charcoal + Electric Blue Trim + White Scales + Red Needles) */
              <div
                data-hud-element="instrument_cluster"
                className="rounded-xl lg:rounded-2xl px-2 sm:px-2.5 lg:px-3.5 py-1.5 lg:py-2 flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 bg-[#101318]/96 border border-[#168BFF]/40 shadow-2xl"
              >
                {/* Left Instrument: RPM Tachometer (0–30 x100 RPM, crisp white scale + redline) */}
                <div
                  className="relative w-[56px] h-[56px] short:w-[48px] short:h-[48px] sm:w-[64px] sm:h-[64px] lg:w-[78px] lg:h-[78px] shrink-0"
                  title={`Engine RPM: ${Math.round(liveRpm)}`}
                >
                  <svg viewBox="0 0 100 100" className="w-full h-full block">
                    <circle cx="50" cy="50" r="48" fill="#0B1017" stroke="#64748b" strokeWidth="2.4" />
                    <circle cx="50" cy="50" r="44.8" fill="none" stroke="#1e293b" strokeWidth="1" />
                    <path d={HUD_RPM_SCALE_ARC} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
                    <path d={HUD_RPM_REDLINE_ARC} fill="none" stroke="#ef4444" strokeWidth="3.8" strokeLinecap="butt" />
                    {HUD_RPM_TICKS.map((t) => (
                      <g key={t.key}>
                        <line
                          x1={t.x1}
                          y1={t.y1}
                          x2={t.x2}
                          y2={t.y2}
                          stroke={t.redZone ? '#f87171' : '#ffffff'}
                          strokeWidth={t.major ? '1.8' : '1.05'}
                          strokeLinecap="round"
                        />
                        {t.label && (
                          <text
                            x={t.lx}
                            y={t.ly + 2.6}
                            textAnchor="middle"
                            fill={t.redZone ? '#fca5a5' : '#ffffff'}
                            fontSize="7.4"
                            fontWeight="800"
                            fontFamily="monospace"
                          >
                            {t.label}
                          </text>
                        )}
                      </g>
                    ))}
                    <g
                      style={{
                        transform: `rotate(${rpmNeedleAngleDeg}deg)`,
                        transformOrigin: '50px 50px',
                        transition: 'transform 85ms linear',
                      }}
                    >
                      <line x1="50" y1="56" x2="50" y2="14" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
                    </g>
                    <circle cx="50" cy="50" r="5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.6" />
                    <text
                      x="50"
                      y="73"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10.5"
                      fontWeight="900"
                      fontFamily="monospace"
                    >
                      {Math.round(liveRpm)}
                    </text>
                    <text x="50" y="83" textAnchor="middle" fill="#cbd5e1" fontSize="6.4" fontWeight="800">
                      RPM x100
                    </text>
                  </svg>
                </div>

                {/* Main Central Instrument: Large Speedometer (0–120 KM/H or 0–80 MPH) */}
                <div
                  data-hud-element="speed"
                  style={getHudStyle('speed', 'bottom center')}
                  className="relative w-[68px] h-[68px] short:w-[58px] short:h-[58px] sm:w-[78px] sm:h-[78px] lg:w-[94px] lg:h-[94px] shrink-0"
                  title={`Speed: ${displaySpeed} ${speedUnitLabel}`}
                >
                  <svg viewBox="0 0 112 112" className="w-full h-full block">
                    <circle cx="56" cy="56" r="54" fill="#0B1017" stroke="#94a3b8" strokeWidth="2.8" />
                    <circle cx="56" cy="56" r="50.5" fill="none" stroke="#1e293b" strokeWidth="1.1" />
                    <path d={HUD_SPEEDO_SCALE_ARC} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth="1.5" />
                    <path d={HUD_SPEEDO_RED_ARC} fill="none" stroke="#ef4444" strokeWidth="3.6" strokeLinecap="butt" />
                    {speedoDialTicks.map((t) => (
                      <g key={t.key}>
                        <line
                          x1={t.x1}
                          y1={t.y1}
                          x2={t.x2}
                          y2={t.y2}
                          stroke={t.redZone ? '#f87171' : '#ffffff'}
                          strokeWidth={t.major ? '2.0' : '1.15'}
                          strokeLinecap="round"
                        />
                        {t.label && (
                          <text
                            x={t.lx}
                            y={t.ly + 2.8}
                            textAnchor="middle"
                            fill={t.redZone ? '#fca5a5' : '#ffffff'}
                            fontSize="8.2"
                            fontWeight="800"
                            fontFamily="monospace"
                          >
                            {t.label}
                          </text>
                        )}
                      </g>
                    ))}
                    <g
                      style={{
                        transform: `rotate(${speedNeedleAngleDeg}deg)`,
                        transformOrigin: '56px 56px',
                        transition: 'transform 85ms linear',
                      }}
                    >
                      <line x1="56" y1="63" x2="56" y2="14" stroke="#ff3b1f" strokeWidth="3.1" strokeLinecap="round" />
                    </g>
                    <circle cx="56" cy="56" r="5.6" fill="#1e293b" stroke="#e2e8f0" strokeWidth="1.8" />
                    <text
                      x="56"
                      y="82"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="16"
                      fontWeight="900"
                      fontFamily="monospace"
                    >
                      {displaySpeed}
                    </text>
                    <text x="56" y="92" textAnchor="middle" fill="#cbd5e1" fontSize="6.8" fontWeight="800">
                      {speedUnitLabel}
                    </text>
                  </svg>
                </div>

                {/* Gear Indicator Badge (Crisp White normal, Amber Park, Red Reverse) */}
                <div className="flex flex-col items-center gap-0.5 shrink-0">
                  <span className="text-[8px] font-bold tracking-wider text-slate-400 uppercase leading-none">
                    GEAR
                  </span>
                  <div
                    data-hud-element="gear_indicator"
                    style={getHudStyle('gear_indicator', 'bottom center')}
                    className={`min-w-[28px] lg:min-w-[34px] text-center px-2 py-1 rounded-lg font-mono font-black text-xs lg:text-base border ${
                      telemetry.gear === 'R'
                        ? 'bg-red-950/90 border-red-400 text-red-300'
                        : telemetry.gear === 'P'
                          ? 'bg-amber-950/90 border-amber-400 text-amber-300'
                          : 'bg-[#1B222C] border-slate-400/80 text-white'
                    }`}
                  >
                    {telemetry.gear}
                  </div>
                </div>

                {/* Separate Dedicated Fuel & Engine Temperature Gauges + Air/Batt */}
                <div className="flex flex-col gap-1.5 min-w-[96px] sm:min-w-[118px] lg:min-w-[144px]">
                  {/* Dedicated Fuel Gauge (White normal, Yellow warning <= 20%) */}
                  <div
                    data-hud-element="fuel"
                    style={getHudStyle('fuel', 'bottom center')}
                    className="flex flex-col gap-0.5"
                  >
                    <div className="flex items-center justify-between text-[9px] lg:text-[10px] leading-none">
                      <span className="font-bold tracking-wide text-slate-300">FUEL</span>
                      <span
                        className={`font-mono font-black tabular-nums ${
                          isLowFuel ? 'text-yellow-300' : 'text-white'
                        }`}
                      >
                        {telemetry.fuelPct}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className={`text-[8px] font-mono font-bold ${isLowFuel ? 'text-yellow-300' : 'text-slate-400'}`}>
                        E
                      </span>
                      <div className="relative flex-1 h-2 rounded-full bg-[#1B222C] border border-slate-700 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${isLowFuel ? 'bg-yellow-400' : 'bg-white'}`}
                          style={{ width: `${fuelGaugePct}%` }}
                        />
                        <div className="absolute inset-y-0 left-1/2 w-px bg-slate-500/70" />
                      </div>
                      <span className="text-[8px] font-mono font-bold text-slate-300">F</span>
                    </div>
                  </div>

                  {/* Dedicated Engine Temperature Gauge (White normal, Red overheat warning) */}
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[9px] lg:text-[10px] leading-none">
                      <span className="font-bold tracking-wide text-slate-300">TEMP</span>
                      <span
                        className={`font-mono font-black tabular-nums ${
                          isHotTemp ? 'text-red-400' : isWarmTemp ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {telemetry.engineTempC}°C
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[8px] font-mono font-bold text-slate-400">C</span>
                      <div className="relative flex-1 h-2 rounded-full bg-[#1B222C] border border-slate-700 overflow-hidden">
                        <div className="absolute inset-y-0 right-0 w-[22%] bg-red-500/25" />
                        <div
                          className={`h-full transition-all duration-150 ${
                            isHotTemp ? 'bg-red-500' : isWarmTemp ? 'bg-amber-400' : 'bg-white'
                          }`}
                          style={{ width: `${tempGaugePct}%` }}
                        />
                        <div className="absolute inset-y-0 left-1/2 w-px bg-slate-500/70" />
                      </div>
                      <span className={`text-[8px] font-mono font-bold ${isHotTemp ? 'text-red-400' : 'text-red-300/80'}`}>
                        H
                      </span>
                    </div>
                  </div>

                  {/* Compact Air Pressure & Battery Status Row */}
                  <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-800 text-[8.5px] lg:text-[9.5px] font-mono leading-none">
                    <span className={telemetry.lowAirPressure ? 'text-red-400 font-black' : 'text-slate-200 font-bold'}>
                      AIR {airPrimaryPsi}/{airSecondaryPsi}
                    </span>
                    <span className={telemetry.batteryVolts < 23.2 ? 'text-amber-300 font-black' : 'text-slate-200 font-bold'}>
                      {telemetry.batteryVolts.toFixed(1)}V
                    </span>
                  </div>
                </div>

                {/* Cab / Interior Controls Button */}
                <button
                  onClick={() => {
                    haptic(8);
                    toggleMenu('drawer');
                  }}
                  className={`min-h-[34px] lg:min-h-[38px] px-2 lg:px-2.5 py-1 rounded-xl border text-[10px] lg:text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    showMobileDrawer
                      ? 'sim-btn-amber border-[#00D4E8]'
                      : 'bg-[#1B222C] border-slate-600 text-white hover:bg-slate-700'
                  }`}
                >
                  <span>Cab</span>
                  {showMobileDrawer ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>

          {/* PEDALS & GEAR DOCK (Right by default; Left when Left/Right Control Layout is Swapped) */}
          <div
            className={`pointer-events-auto flex flex-col gap-1.5 shrink-0 ${
              vp.isPortrait
                ? isSwappedControls
                  ? 'col-start-1 row-start-2 justify-self-start items-start origin-bottom-left'
                  : 'col-start-2 row-start-2 justify-self-end items-end origin-bottom-right'
                : isSwappedControls
                  ? 'order-1 items-start origin-bottom-left'
                  : 'order-3 items-end origin-bottom-right'
            }`}
            style={{
              transform: `scale(${Number(
                clampResponsive(
                  vp.pedalScale *
                    (0.72 + 0.28 * safeHudScale) *
                    clampResponsive(hudEditorConfig?.pedalScale ?? 1.0, 0.7, 1.35),
                  0.66,
                  1.26
                ).toFixed(3)
              )})`,
            }}
          >
            {/* Upper Utility Row: Handbrake, Air Horn, Reverse, Manual Gears */}
            <div className={`flex items-center gap-1 lg:gap-1.5 ${isSwappedControls ? 'flex-row-reverse' : ''}`}>
              <button
                data-hud-element="clutch"
                style={getHudStyle('clutch', isSwappedControls ? 'bottom left' : 'bottom right', { skipScale: true })}
                onClick={() => {
                  haptic(14);
                  onToggleParkingBrake();
                }}
                className={`min-w-[36px] min-h-[36px] lg:min-w-[44px] lg:min-h-[42px] px-2 rounded-xl text-[11px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.parkingBrake
                    ? 'bg-red-600 border-red-300 text-white'
                    : 'hud-panel text-slate-200 border-[#168BFF]/30'
                }`}
                title="Handbrake [N]"
              >
                (P)
              </button>

              {onToggleRetarder && (
                <button
                  onClick={() => {
                    haptic(12);
                    onToggleRetarder();
                  }}
                  className={`min-w-[36px] min-h-[36px] lg:min-w-[44px] lg:min-h-[42px] px-2 rounded-xl text-[11px] lg:text-xs font-black border cursor-pointer ${
                    telemetry.retarderActive
                      ? 'bg-cyan-500 border-cyan-200 text-slate-950'
                      : telemetry.retarderOn
                        ? 'bg-sky-600/80 border-sky-300 text-white'
                        : 'hud-panel text-slate-200 border-[#168BFF]/30'
                  }`}
                  title="Exhaust Retarder [;]"
                >
                  RET
                </button>
              )}

              <button
                data-hud-element="horn"
                style={getHudStyle('horn', isSwappedControls ? 'bottom left' : 'bottom right', { skipScale: true })}
                onPointerDown={handleHornDown}
                onPointerUp={handleHornUp}
                onPointerCancel={handleHornUp}
                onLostPointerCapture={handleHornUp}
                onContextMenu={(e) => {
                  e.preventDefault();
                  toggleMenu('horn');
                }}
                className={`min-w-[40px] min-h-[36px] lg:min-w-[48px] lg:min-h-[42px] px-2 rounded-xl border text-[11px] lg:text-xs font-black flex items-center justify-center gap-1 touch-none cursor-pointer ${
                  pedalPressed.horn
                    ? 'bg-[#168BFF] border-[#00D4E8] text-white'
                    : 'bg-[#168BFF]/20 border-[#168BFF]/55 text-[#F8FAFC]'
                }`}
                title="Hold Air Horn [H]"
              >
                <Bell className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#00D4E8]" />
                <span className="hidden lg:inline">HORN</span>
              </button>

              <div
                data-hud-element="gears"
                style={getHudStyle('gears', isSwappedControls ? 'bottom left' : 'bottom right', { skipScale: true })}
                className="flex items-center gap-1"
              >
                <button
                  onClick={() => {
                    haptic(12);
                    onToggleReverse();
                  }}
                  className={`min-w-[36px] min-h-[36px] lg:min-w-[44px] lg:min-h-[42px] px-2 rounded-xl text-[11px] lg:text-xs font-black border cursor-pointer ${
                    telemetry.gear === 'R'
                      ? 'bg-red-500/35 border-red-400 text-red-200'
                      : 'hud-panel text-slate-200 border-[#168BFF]/30'
                  }`}
                  title="Reverse Gear [R]"
                >
                  R
                </button>

                {telemetry.manualGearbox && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        haptic(10);
                        onShiftGearDown();
                      }}
                      className="w-8 h-[36px] lg:w-10 lg:h-[42px] rounded-xl hud-panel border-[#168BFF]/30 font-mono font-black text-sm hover:bg-white/15 cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      onClick={() => {
                        haptic(10);
                        onShiftGearUp();
                      }}
                      className="w-8 h-[36px] lg:w-10 lg:h-[42px] rounded-xl hud-panel border-[#168BFF]/30 font-mono font-black text-sm hover:bg-white/15 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Pedal Bank: Clutch (when manual), Service Brake, Accelerator */}
            <div className={`flex items-end gap-1.5 lg:gap-2 ${isSwappedControls ? 'flex-row-reverse' : ''}`}>
              {telemetry.manualGearbox && (
                <button
                  style={getHudStyle('clutch', isSwappedControls ? 'bottom left' : 'bottom right', { skipScale: true })}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    haptic(10);
                    setPedalPressed((p) => ({ ...p, clutch: true }));
                    updateTouchField({ clutch: true });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    setPedalPressed((p) => ({ ...p, clutch: false }));
                    updateTouchField({ clutch: false });
                  }}
                  onPointerCancel={() => {
                    setPedalPressed((p) => ({ ...p, clutch: false }));
                    updateTouchField({ clutch: false });
                  }}
                  onLostPointerCapture={() => {
                    setPedalPressed((p) => ({ ...p, clutch: false }));
                    updateTouchField({ clutch: false });
                  }}
                  className={`w-10 lg:w-12 h-16 short:h-15 lg:h-24 rounded-xl lg:rounded-2xl border-2 font-black text-[9px] lg:text-[10px] tracking-wider flex flex-col items-center justify-end pb-1.5 lg:pb-2 touch-none cursor-pointer ${
                    pedalPressed.clutch
                      ? 'bg-sky-600 border-sky-200 text-white'
                      : 'hud-panel border-sky-400/40 text-sky-200'
                  }`}
                >
                  CLUTCH
                </button>
              )}

              {/* Service Brake Pedal */}
              <button
                data-hud-element="brake"
                style={getHudStyle('brake', isSwappedControls ? 'bottom left' : 'bottom right', { skipScale: true })}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  haptic(14);
                  setPedalPressed((p) => ({ ...p, brake: true }));
                  updateTouchField({ brake: 1 });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setPedalPressed((p) => ({ ...p, brake: false }));
                  updateTouchField({ brake: 0 });
                }}
                onPointerCancel={() => {
                  setPedalPressed((p) => ({ ...p, brake: false }));
                  updateTouchField({ brake: 0 });
                }}
                onLostPointerCapture={() => {
                  setPedalPressed((p) => ({ ...p, brake: false }));
                  updateTouchField({ brake: 0 });
                }}
                className={`w-12 lg:w-16 h-16 short:h-15 lg:h-24 rounded-xl lg:rounded-2xl border-2 font-black text-[10px] lg:text-xs tracking-wider flex flex-col items-center justify-end pb-1.5 lg:pb-2.5 touch-none cursor-pointer shadow-xl transition-transform ${
                  pedalPressed.brake
                    ? 'bg-red-600 border-red-200 text-white scale-95'
                    : 'bg-red-950/90 border-red-500/70 text-red-200'
                }`}
              >
                BRAKE
              </button>

              {/* Accelerator Pedal */}
              <button
                data-hud-element="accelerator"
                style={getHudStyle('accelerator', isSwappedControls ? 'bottom left' : 'bottom right', { skipScale: true })}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  haptic(10);
                  setPedalPressed((p) => ({ ...p, gas: true }));
                  updateTouchField({ throttle: 1 });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setPedalPressed((p) => ({ ...p, gas: false }));
                  updateTouchField({ throttle: 0 });
                }}
                onPointerCancel={() => {
                  setPedalPressed((p) => ({ ...p, gas: false }));
                  updateTouchField({ throttle: 0 });
                }}
                onLostPointerCapture={() => {
                  setPedalPressed((p) => ({ ...p, gas: false }));
                  updateTouchField({ throttle: 0 });
                }}
                className={`w-13 lg:w-18 h-22 short:h-20 lg:h-32 rounded-xl lg:rounded-2xl border-2 font-black text-[10px] lg:text-xs tracking-wider flex flex-col items-center justify-end pb-2 lg:pb-3 touch-none cursor-pointer shadow-xl transition-transform ${
                  pedalPressed.gas
                    ? 'bg-emerald-500 border-emerald-200 text-neutral-950 scale-95'
                    : 'bg-emerald-950/90 border-emerald-400/70 text-emerald-300'
                }`}
              >
                GAS
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bus Service Manifest & Schedule Modal */}
      {showBusInfoSheet && telemetry.terminalOps?.busServiceInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl bg-[#101318] border border-[#168BFF]/45 p-4 shadow-2xl space-y-3 text-left">
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#168BFF]/15 border border-[#168BFF]/45 flex items-center justify-center shrink-0">
                  <Bus className="w-4 h-4 text-[#00D4E8]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#00D4E8]">
                    {telemetry.terminalOps.busServiceInfo.operator} · {telemetry.terminalOps.busServiceInfo.categoryLabel}
                  </div>
                  <div className="text-sm font-black text-[#F8FAFC] truncate">
                    {telemetry.terminalOps.busServiceInfo.serviceNumber} ·{' '}
                    {telemetry.terminalOps.busServiceInfo.registration}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowBusInfoSheet(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close Bus Info"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                <div className="text-[9px] uppercase text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-emerald-400" /> Origin ➔ Destination
                </div>
                <div className="font-bold text-white mt-0.5 truncate">
                  {telemetry.terminalOps.busServiceInfo.originEn} ➔ {telemetry.terminalOps.busServiceInfo.destinationEn}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                <div className="text-[9px] uppercase text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#00D4E8]" /> Schedule · Platform
                </div>
                <div className="font-mono font-bold text-[#00D4E8] mt-0.5">
                  {telemetry.terminalOps.busServiceInfo.scheduledDeparture} – {telemetry.terminalOps.busServiceInfo.scheduledArrival} · Bay {telemetry.terminalOps.busServiceInfo.platformBay}
                </div>
              </div>
            </div>

            {telemetry.terminalOps.busServiceInfo.intermediateStops.length > 0 && (
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                <div className="text-[9px] uppercase font-bold text-slate-400 mb-1.5">
                  Via Intermediate Halts
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {telemetry.terminalOps.busServiceInfo.intermediateStops.map((st, idx) => (
                    <span
                      key={`${st}_${idx}`}
                      className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] text-slate-200"
                    >
                      {idx + 1}. {st}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                <div className="text-[9px] uppercase text-slate-400">Seated Pax</div>
                <div className="font-mono font-bold text-emerald-300 mt-0.5 tabular-nums">
                  {telemetry.seatedPassengers ?? telemetry.passengersOnboard}/{telemetry.seatCapacity ?? 36}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                <div className="text-[9px] uppercase text-slate-400">Standing Pax</div>
                <div className="font-mono font-bold text-amber-300 mt-0.5 tabular-nums">
                  {telemetry.standingPassengers ?? 0}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                <div className="text-[9px] uppercase text-slate-400">Ambient Temp</div>
                <div className="font-mono font-bold text-sky-300 mt-0.5 tabular-nums">
                  {telemetry.ambientTempC ?? 31}°C
                </div>
              </div>
            </div>

            {telemetry.passengerDestinations && telemetry.passengerDestinations.length > 0 && (
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                <div className="text-[9px] uppercase font-bold text-slate-400 mb-1.5">
                  Onboard Destination Manifest
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {telemetry.passengerDestinations.map((entry) => (
                    <span
                      key={entry.stopName}
                      className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] text-emerald-200 font-mono"
                    >
                      {entry.stopName}: {entry.count} pax
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
              <span>
                Active Terminal: <strong className="text-slate-200">{telemetry.terminalOps.terminalNameEn}</strong>
              </span>
              <button
                onClick={() => setShowBusInfoSheet(false)}
                className="px-3 py-1.5 rounded-lg bg-[#168BFF] text-white font-black text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7-Point Pre-Trip Vehicle Inspection Modal */}
      {showPreTripModal &&
        telemetry.preTripState &&
        telemetry.preTripState.status === 'pending' &&
        Math.abs(telemetry.speedKmh) < 3 && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 pointer-events-auto">
            <div className="w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-[#101318] border border-[#168BFF]/50 p-4 shadow-2xl space-y-3 text-left">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#00D4E8]">
                    Pre-Trip Walkaround · {telemetry.vehicleDocuments?.registrationNo || 'TN 38 N 1402'}
                  </div>
                  <h2 className="text-sm sm:text-base font-black text-white">
                    7-Point Ashok Leyland BS6 Safety Inspection
                  </h2>
                </div>
                <button
                  onClick={() => setShowPreTripModal(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                  aria-label="Minimize Pre-Trip Check"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {telemetry.preTripState.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      haptic(8);
                      onTogglePreTripItem?.(item.id);
                    }}
                    className={`p-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      item.checked
                        ? 'bg-emerald-950/60 border-emerald-400/60'
                        : 'bg-black/45 border-white/10 hover:border-[#168BFF]/55'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">{item.detail}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                          item.status === 'critical'
                            ? 'bg-red-500/20 text-red-300'
                            : item.status === 'warn'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {item.reading}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                          item.checked
                            ? 'bg-emerald-500 border-emerald-300 text-neutral-950'
                            : 'bg-white/5 border-white/20 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-[11px] font-mono text-slate-300">
                  Season: {SEASON_PROFILES[telemetry.season ?? 'summer'].name} ·{' '}
                  {FESTIVAL_PROFILES[telemetry.festival ?? 'none'].name}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      onSkipPreTrip?.();
                      setShowPreTripModal(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-300 cursor-pointer"
                  >
                    Skip Check
                  </button>
                  <button
                    onClick={() => {
                      haptic(14);
                      onCompletePreTrip?.();
                      setShowPreTripModal(false);
                    }}
                    className="px-3.5 py-1.5 rounded-xl sim-btn-amber text-xs font-black cursor-pointer"
                  >
                    Inspect All &amp; Sign Off
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* Realistic Transport Control Room Dispatch Console */}
      {showControlRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 pointer-events-auto">
          <div className="w-full max-w-xl max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-[#101318] border border-[#168BFF]/50 p-4 shadow-2xl space-y-3 text-left">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#168BFF]/15 border border-[#168BFF]/45 flex items-center justify-center shrink-0">
                  <PhoneCall className="w-4 h-4 text-[#00D4E8]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#00D4E8]">
                    TNSTC / SETC State Transport Command VHF
                  </div>
                  <h2 className="text-sm sm:text-base font-black text-white truncate">
                    Realistic Transport Control Room
                  </h2>
                </div>
              </div>
              <button
                onClick={() => setShowControlRoomModal(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                aria-label="Close Dispatch Console"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {telemetry.controlRoomCall && !telemetry.controlRoomCall.resolved ? (
              <div className="p-3 rounded-xl bg-amber-950/45 border border-amber-400/60 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-amber-300">
                  <span>
                    INCOMING · {telemetry.controlRoomCall.caller} ({telemetry.controlRoomCall.channel})
                  </span>
                  <span className="text-red-300 font-black">
                    {Math.ceil(telemetry.controlRoomCall.urgencySec)}s
                  </span>
                </div>
                <div className="text-xs font-black text-white">{telemetry.controlRoomCall.title}</div>
                <div className="text-[11px] text-slate-200">{telemetry.controlRoomCall.messageEn}</div>
                <div className="text-[11px] text-amber-200">{telemetry.controlRoomCall.messageTa}</div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {telemetry.controlRoomCall.choices.map((ch) => (
                    <button
                      key={ch.id}
                      onClick={() => {
                        haptic(12);
                        onRespondControlRoom?.(ch.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                        ch.style === 'primary'
                          ? 'sim-btn-amber'
                          : ch.style === 'warning'
                            ? 'bg-red-600 hover:bg-red-500 text-white'
                            : 'bg-white/10 hover:bg-white/20 border border-white/15 text-white'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-black/45 border border-white/10 text-[11px] text-slate-400">
                Dispatch channel clear. Use outbound VHF actions below to coordinate road repairs, recovery, medical corridors, or schedule grace.
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Outbound Driver Radio Actions
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'report_road_damage', label: 'Report Pothole / Damage (+₹35)' },
                    { id: 'request_mechanic', label: 'Dispatch Mobile Mechanic' },
                    { id: 'request_tow', label: 'Request Heavy Tow Truck' },
                    { id: 'request_hospital_corridor', label: 'Hospital Green Corridor' },
                    { id: 'notify_delay', label: 'Log Crossing/Traffic Delay (+40s)' },
                  ] as Array<{ id: DriverOutboundActionId; label: string }>
                ).map((act) => (
                  <button
                    key={act.id}
                    onClick={() => {
                      haptic(10);
                      onCallControlRoom?.(act.id);
                    }}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/16 border border-white/15 text-[11px] font-bold text-[#F8FAFC] flex items-center gap-1.5 cursor-pointer text-left"
                  >
                    <Send className="w-3 h-3 text-[#00D4E8] shrink-0" />
                    <span className="truncate">{act.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Dispatch Transmission Log
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {(telemetry.controlRoomLogs || []).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 text-[11px] flex items-start gap-2"
                  >
                    <span
                      className={`font-mono font-black shrink-0 ${
                        entry.sender === 'CONTROL' ? 'text-[#00D4E8]' : 'text-emerald-400'
                      }`}
                    >
                      [{entry.timeLabel}] {entry.sender}:
                    </span>
                    <span className="text-slate-200">{entry.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IOCL Highway Diesel Refuelling & Payment Modal */}
      {showFuelPumpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl bg-[#101318] border border-[#168BFF]/50 p-4 shadow-2xl space-y-3 text-left">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-2">
                <Fuel className="w-4 h-4 text-[#00D4E8]" />
                <div>
                  <div className="text-[10px] font-mono uppercase text-[#00D4E8]">
                    IndianOil Highway Bunk · ₹94 / Litre
                  </div>
                  <h3 className="text-sm font-black text-white">Diesel Pump &amp; Payment</h3>
                </div>
              </div>
              <button
                onClick={() => setShowFuelPumpModal(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                aria-label="Close Diesel Pump"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-black/45 border border-white/10 space-y-1">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-slate-400">Current Tank Level</span>
                <span className="font-black text-emerald-400">{telemetry.fuelPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-500"
                  style={{ width: `${Math.max(0, Math.min(100, telemetry.fuelPct))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { mode: '500', label: '₹500 (~5L)' },
                  { mode: '1500', label: '₹1,500 (~16L)' },
                  { mode: '25pct', label: '+25% Tank' },
                  { mode: '50pct', label: '+50% Tank' },
                  { mode: 'full', label: `Full Tank (~₹${refuelCost})` },
                ] as Array<{ mode: '500' | '1500' | '25pct' | '50pct' | 'full'; label: string }>
              ).map((opt) => (
                <button
                  key={opt.mode}
                  onClick={() => {
                    haptic(12);
                    onRefuelOption?.(opt.mode);
                    setShowFuelPumpModal(false);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                    opt.mode === 'full'
                      ? 'col-span-2 sim-btn-amber'
                      : 'bg-white/10 hover:bg-white/20 border border-white/15 text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
