import { CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Building2,
  Bus,
  Camera,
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
  Play,
  Radio,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  Ticket,
  Users,
  Volume2,
  VolumeX,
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
import { GameTelemetry } from '../game/gameEngine';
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
  vibrationEnabled: boolean;
  showPerformanceHud?: boolean;
  onAirHorn: () => void;
  onStartAirHorn: () => void;
  onStopAirHorn: () => void;
  onConductorWhistle: () => void;
  onToggleDoors: () => void;
  onToggleReverse: () => void;
  onToggleParkingBrake: () => void;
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
  onCycleCamera: () => void;
  onSetCameraMode: (mode: number) => void;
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
  vibrationEnabled,
  showPerformanceHud = false,
  onAirHorn,
  onStartAirHorn,
  onStopAirHorn,
  onConductorWhistle,
  onToggleDoors,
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
  onCycleCamera,
  onSetCameraMode,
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
  onMobileInput,
}: GameHUDProps) {
  const [isMapZoomed, setIsMapZoomed] = useState(false);
  const [showBusInfoSheet, setShowBusInfoSheet] = useState(false);
  const [showDepartureBoard, setShowDepartureBoard] = useState(false);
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
    window.addEventListener('blur', clearAll);
    return () => {
      window.removeEventListener('blur', clearAll);
      if (wheelReleaseRafRef.current !== null) {
        window.cancelAnimationFrame(wheelReleaseRafRef.current);
        wheelReleaseRafRef.current = null;
      }
    };
  }, [onStopAirHorn, pushTouchInputs]);

  // Windshield Weather & Wiper Visibility Overlay (active only in cockpit/dash cams when wet/misty)
  const isInteriorView = telemetry.cameraMode === 0 || telemetry.cameraMode === 1;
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
          if (isInteriorView && onCockpitTap?.(e.clientX, e.clientY)) {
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
  const rpmPct = Math.max(0, Math.min(1, telemetry.rpm / 3000));
  const rpmNeedleAngleDeg = -135 + rpmPct * 270;
  const speedNeedlePct = Math.max(0, Math.min(1, displaySpeed / (telemetry.speedUnit === 'mph' ? 80 : 120)));
  const speedNeedleAngleDeg = -135 + speedNeedlePct * 270;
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

  const safeHudScale = Math.max(0.85, Math.min(1.15, hudScale));
  const isCompactHud = hudLayout === 'compact';
  const isWideHud = hudLayout === 'wide';

  const getHudStyle = (id: HudElementId, origin: string = 'center'): CSSProperties => {
    if (!hudEditorConfig) return {};
    const el = hudEditorConfig.elements[id] ?? DEFAULT_HUD_EDITOR_CONFIG.elements[id];
    const base = DEFAULT_HUD_EDITOR_CONFIG.elements[id];
    if (!el.visible) {
      return { display: 'none' };
    }
    const catMult =
      id === 'steering'
        ? hudEditorConfig.wheelScale
        : id === 'accelerator' || id === 'brake' || id === 'clutch'
          ? hudEditorConfig.pedalScale
          : id === 'gps'
            ? hudEditorConfig.gpsScale
            : 1;
    const scale = Math.max(0.55, Math.min(1.65, hudEditorConfig.globalScale * el.scale * catMult));
    const dxVw = el.x - base.x;
    const dyVh = el.y - base.y;
    const transforms: string[] = [];
    if (Math.abs(dxVw) > 0.25 || Math.abs(dyVh) > 0.25) {
      transforms.push(`translate(${dxVw.toFixed(2)}vw, ${dyVh.toFixed(2)}vh)`);
    }
    if (Math.abs(scale - 1) > 0.01) {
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
            <Film className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-black uppercase tracking-wider text-amber-300">
              Trip Replay · {telemetry.activeRoute.code}
            </span>
            <span className="text-xs font-mono text-slate-300 tabular-nums">
              {displaySpeed} {speedUnitLabel} · Gear {telemetry.gear}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onCycleCamera}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-amber-300" />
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

        <div className="pointer-events-auto hud-panel max-w-2xl w-full mx-auto rounded-2xl p-3.5 flex items-center gap-3">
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
            className="flex-1 accent-amber-400 cursor-pointer"
          />

          <span className="text-xs font-mono font-bold text-slate-300 w-10 text-right tabular-nums">
            {telemetry.replayProgressPct}%
          </span>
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
            <RotateCw className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-black uppercase tracking-wider text-amber-300">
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
        <div className="flex items-start justify-between gap-1.5 sm:gap-2 min-w-0">
          {/* Top-Left: Route Progress, GPS Navigator Radar & Next Stop */}
          <div
            className={`pointer-events-auto flex flex-col gap-1 shrink-0 ${
              isCompactHud
                ? 'w-[136px] sm:w-[162px] lg:w-52'
                : isWideHud
                  ? 'w-[162px] sm:w-[205px] lg:w-72'
                  : 'w-[148px] sm:w-[178px] lg:w-64'
            }`}
          >
            {/* Route Progress & Next Stop Strip */}
            <div
              data-hud-element="distance"
              style={getHudStyle('distance', 'top left')}
              className="hud-panel rounded-xl px-2 py-1 border-[#C8A45B]/25"
            >
              <div className="flex items-center justify-between gap-1 text-[9px] lg:text-[10px]">
                <span className="font-mono font-black text-[#C8A45B] truncate">
                  {telemetry.activeRoute.code} · {finalStopName}
                </span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums shrink-0">
                  {tripProgressPct}%
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden mt-0.5">
                <div
                  className="h-full bg-gradient-to-r from-[#A98A4E] via-[#C8A45B] to-emerald-400 transition-all duration-300"
                  style={{ width: `${tripProgressPct}%` }}
                />
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-1 text-[9px] lg:text-[10px]">
                <div className="font-bold text-emerald-400 truncate">{telemetry.currentStopName}</div>
                <span className="font-mono font-bold text-[#F5F3ED] shrink-0 tabular-nums">
                  {fmtDist(telemetry.nextStopDistanceMeters)} · {etaText}
                </span>
              </div>
            </div>

            <div
              data-hud-element="gps"
              style={getHudStyle('gps', 'top left')}
              className="hud-panel rounded-xl lg:rounded-2xl p-1.5 lg:p-2.5 border-[#C8A45B]/25"
            >

              <div className="flex items-center justify-between gap-1 mb-1 lg:mb-1.5">
                <div className="flex items-center gap-1 min-w-0">
                  {renderManeuverIcon()}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[10px] lg:text-xs font-black text-white font-mono tabular-nums truncate">
                      {telemetry.highwayCode && (
                        <span className="px-1 py-0.2 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[8px] lg:text-[9px] shrink-0">
                          {telemetry.highwayCode}
                        </span>
                      )}
                      {telemetry.noOvertaking ? (
                        <span className="px-1 py-0.2 rounded bg-amber-500/25 border border-amber-400/60 text-amber-300 text-[8px] lg:text-[9px] shrink-0">
                          GHAT · NO OVERTAKE
                        </span>
                      ) : telemetry.roadCategory && (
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
                    <div className="text-[8px] lg:text-[10px] text-slate-300 truncate">
                      {telemetry.upcomingJunctionName || telemetry.nextRoadName}
                    </div>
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
                className={`w-full rounded-lg lg:rounded-xl bg-[#0b0e14] border border-white/10 overflow-hidden relative ${
                  isCompactHud ? 'h-12 short:h-10 lg:h-24' : 'h-14 short:h-12 lg:h-28'
                }`}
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
                  <div className="text-[8px] lg:text-[9px] text-amber-300/90 font-mono truncate">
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
          <div className="flex flex-col items-center gap-1 min-w-0 max-w-[230px] sm:max-w-xs lg:max-w-md shrink">
            <div className="pointer-events-auto hud-panel flex items-center gap-1 sm:gap-1.5 rounded-xl lg:rounded-2xl px-1.5 sm:px-2.5 py-1">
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
                style={getHudStyle('wipers', 'top center')}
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
                style={getHudStyle('headlights', 'top center')}
                onClick={() => {
                  haptic(10);
                  onToggleHeadlights();
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl border text-[10px] lg:text-[11px] font-bold cursor-pointer shrink-0 ${
                  telemetry.headlightsOn
                    ? 'bg-[#C8A45B]/25 border-[#C8A45B] text-[#F5F3ED]'
                    : 'bg-white/10 border-white/10 text-neutral-300 hover:bg-white/20'
                }`}
                title="Toggle Headlights [L]"
              >
                <Lightbulb className={`w-3.5 h-3.5 ${telemetry.headlightsOn ? 'text-[#C8A45B]' : ''}`} />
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
                  className="inline-flex items-center gap-1 px-1.5 py-1 lg:px-2 lg:py-1.5 rounded-lg lg:rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-[10px] lg:text-[11px] font-bold text-neutral-200 cursor-pointer shrink-0"
                  title="360° Exterior Damage Inspection"
                >
                  <Eye className="w-3.5 h-3.5 text-amber-300" />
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
                      : 'bg-white/5 border-white/10 text-neutral-300'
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
                      ? 'bg-[#C8A45B]/30 border-[#C8A45B] text-[#F5F3ED]'
                      : 'bg-white/10 border-white/10 text-[#C8A45B] hover:bg-white/20'
                  }`}
                  title="Bus Service Manifest & Route Schedule"
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Bus Info</span>
                </button>
              )}
            </div>

            <div
              data-hud-element="warnings"
              style={getHudStyle('warnings', 'top center')}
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
            </div>

            {telemetry.nearFacilityPrompt && (
              <div className="pointer-events-auto px-3 py-1.5 rounded-xl bg-neutral-900/95 border border-amber-400/60 shadow-xl flex items-center gap-2">
                {telemetry.nearFacilityPrompt.type === 'police_check' ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                ) : telemetry.nearFacilityPrompt.type === 'rest_stop' ? (
                  <Coffee className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : telemetry.nearFacilityPrompt.type === 'construction' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                ) : (
                  <Fuel className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                )}
                <div className="text-[11px]">
                  <div className="font-bold text-white leading-tight">{telemetry.nearFacilityPrompt.name}</div>
                </div>
                {telemetry.nearFacilityPrompt.type === 'petrol' && (
                  <button
                    onClick={onRefuel}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[11px] font-black cursor-pointer shrink-0 font-mono tabular-nums"
                  >
                    {refuelCost > 0 ? `Refuel ₹${refuelCost}` : 'Tank Full'}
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
              <div className="pointer-events-auto w-full max-w-[330px] sm:max-w-[380px] rounded-xl bg-[#101114]/95 border border-[#C8A45B]/45 p-2.5 shadow-xl text-left space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-[#C8A45B] truncate">
                      <Building2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">{telemetry.terminalOps.terminalNameTa}</span>
                    </div>
                    <div className="text-[11px] font-black text-[#F5F3ED] truncate">
                      {telemetry.terminalOps.terminalNameEn}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-black tabular-nums ${
                        telemetry.terminalOps.isGateSpeedViolation
                          ? 'bg-red-950 border-red-400 text-red-200'
                          : 'bg-[#C8A45B]/15 border-[#C8A45B]/40 text-[#C8A45B]'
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
                  <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] font-bold text-amber-200">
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
                            ? 'bg-[#C8A45B] border-[#F5F3ED] text-[#101114]'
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
                    className="ml-auto px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-[9px] font-bold text-[#C8A45B] cursor-pointer"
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

                {/* Expandable Live Departure Board */}
                {showDepartureBoard && (
                  <div className="mt-1 pt-1.5 border-t border-[#C8A45B]/25 space-y-1 max-h-32 overflow-y-auto">
                    {telemetry.terminalOps.departures.map((row, idx) => (
                      <div
                        key={`${row.serviceNo}_${idx}`}
                        className="flex items-center justify-between gap-2 text-[9px] px-1.5 py-0.5 rounded bg-black/50 border border-white/5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-black text-[#C8A45B] shrink-0">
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
            <div className="flex items-center gap-1 lg:gap-1.5">
              <div
                data-hud-element="passengers"
                style={getHudStyle('passengers', 'top right')}
                className="hud-panel rounded-xl lg:rounded-2xl px-2 lg:px-3 py-1 lg:py-1.5 flex items-center gap-1.5 lg:gap-2.5 text-[10px] lg:text-[11px] border-[#C8A45B]/25"
              >
                <div>
                  <div className="text-[8px] lg:text-[9px] text-neutral-400">Fares</div>
                  <div className="font-mono font-black text-emerald-400 tabular-nums">
                    ₹{telemetry.totalEarnings}
                  </div>
                </div>
                <div className="hidden lg:block">
                  <div className="text-[9px] text-neutral-400 flex items-center gap-0.5">
                    <Ticket className="w-2.5 h-2.5" /> Tix
                  </div>
                  <div className="font-mono font-bold text-sky-300 tabular-nums">
                    {telemetry.ticketsIssued}
                  </div>
                </div>
                <div>
                  <div className="text-[8px] lg:text-[9px] text-neutral-400 flex items-center gap-0.5">
                    <Users className="w-2.5 h-2.5" /> Pax
                  </div>
                  <div className="font-mono font-bold tabular-nums">
                    {telemetry.passengersBoarded}/{telemetry.totalPassengers}
                  </div>
                </div>
                <div className="hidden xl:block">
                  <div className="text-[9px] text-neutral-400">Happy</div>
                  <div className="font-mono font-bold text-[#C8A45B] tabular-nums">
                    {telemetry.passengerSatisfaction}%
                  </div>
                </div>
                <div>
                  <div className="text-[8px] lg:text-[9px] text-neutral-400">
                    {telemetry.gameMode === 'free' ? 'Mode' : 'Time'}
                  </div>
                  <div className="font-mono font-bold text-sky-300 tabular-nums">
                    {telemetry.gameMode === 'free' ? 'FREE' : timerText}
                  </div>
                </div>
              </div>

              <button
                data-hud-element="camera"
                style={getHudStyle('camera', 'top right')}
                onClick={() => toggleMenu('camera')}
                className={`min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] px-2 lg:px-2.5 rounded-xl border cursor-pointer shadow-lg flex items-center gap-1 text-[10px] lg:text-[11px] font-bold transition-colors ${
                  showCameraMenu
                    ? 'sim-btn-amber border-[#C8A45B]'
                    : 'hud-panel hover:border-[#C8A45B]/55 text-[#C8A45B]'
                }`}
                title="Switch Camera Angle [C]"
              >
                <Camera className="w-4 h-4" />
                <span className="hidden lg:inline">{activeCamera.name.split(' ')[0]}</span>
              </button>

              <button
                onClick={toggleFullscreen}
                className="min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:border-white/25 cursor-pointer flex items-center justify-center"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Gameplay'}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-[#C8A45B]" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-slate-200" />
                )}
              </button>

              <button
                onClick={onToggleMute}
                className="min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:border-white/25 cursor-pointer flex items-center justify-center"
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
                style={getHudStyle('pause', 'top right')}
                onClick={onPause}
                className="min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:border-[#C8A45B]/55 cursor-pointer flex items-center justify-center"
                title="Pause [Esc]"
              >
                <Pause className="w-4 h-4 text-[#F5F3ED]" />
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

              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    haptic(8);
                    onPeekMirror(telemetry.mirrorPeek === 'left' ? null : 'left');
                  }}
                  className={`px-2 py-0.5 rounded-lg border text-[9px] lg:text-[10px] font-bold cursor-pointer ${
                    telemetry.mirrorPeek === 'left'
                      ? 'bg-amber-500 text-[#0b0e14] border-amber-300'
                      : 'bg-[#0b0e14]/85 border-white/10 text-slate-300 hover:text-white'
                  }`}
                  title="Glance Left Side Mirror"
                >
                  ◀ L-Mirror
                </button>
                <button
                  onClick={() => {
                    haptic(8);
                    onPeekMirror(telemetry.mirrorPeek === 'right' ? null : 'right');
                  }}
                  className={`px-2 py-0.5 rounded-lg border text-[9px] lg:text-[10px] font-bold cursor-pointer ${
                    telemetry.mirrorPeek === 'right'
                      ? 'bg-amber-500 text-[#0b0e14] border-amber-300'
                      : 'bg-[#0b0e14]/85 border-white/10 text-slate-300 hover:text-white'
                  }`}
                  title="Glance Right Side Mirror"
                >
                  R-Mirror ▶
                </button>
                {onToggleCockpitHudMode && (
                  <button
                    onClick={() => {
                      haptic(8);
                      onToggleCockpitHudMode();
                    }}
                    className={`px-2 py-0.5 rounded-lg border text-[9px] lg:text-[10px] font-bold cursor-pointer ${
                      cockpitHudMode === 'full_cockpit'
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                        : 'bg-emerald-600/30 border-emerald-400/50 text-emerald-200'
                    }`}
                    title="Switch between Full Cockpit minimal bar and Driving Assistance analog dials"
                  >
                    {cockpitHudMode === 'full_cockpit' ? 'Cockpit HUD' : 'Assist HUD'}
                  </button>
                )}
                <button
                  onClick={onResetCameraLook}
                  className="px-2 py-0.5 rounded-lg bg-[#0b0e14]/85 border border-white/10 text-[9px] lg:text-[10px] text-slate-300 hover:text-white cursor-pointer"
                >
                  Reset View
                </button>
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
                    className="text-amber-400 cursor-pointer"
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
                      telemetry.cameraMode === cam.id
                        ? 'sim-btn-amber font-bold'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <div className="font-bold">{cam.name}</div>
                    <div className="text-[10px] opacity-75">{cam.hint}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM MOBILE-FIRST DRIVING INTERFACE */}
        <div className="flex flex-wrap sm:flex-nowrap items-end justify-between gap-1.5 sm:gap-2 w-full min-w-0">
          {/* LEFT SIDE: Steering Control + Indicators + Hazard */}
          <div
            className="pointer-events-auto flex flex-col items-start gap-1.5 shrink-0 origin-bottom-left"
            style={{
              transform: !hudEditorConfig && safeHudScale !== 1 ? `scale(${safeHudScale})` : undefined,
            }}
          >
            {/* Indicator & Hazard Row */}
            <div
              data-hud-element="indicators"
              style={getHudStyle('indicators', 'bottom left')}
              className="flex items-center gap-1 hud-panel rounded-xl p-1 border-[#C8A45B]/25"
            >
              <button
                onClick={() => {
                  haptic(10);
                  onToggleLeftIndicator();
                }}
                className={`min-w-[36px] min-h-[32px] lg:min-w-[44px] lg:min-h-[40px] px-1.5 lg:px-2.5 rounded-lg text-[10px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.leftIndicator || telemetry.hazardLights
                    ? 'bg-amber-500 border-amber-300 text-neutral-950'
                    : 'bg-white/5 border-white/10 text-neutral-300'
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
                className={`min-w-[34px] min-h-[32px] lg:min-w-[44px] lg:min-h-[40px] px-1.5 lg:px-2.5 rounded-lg text-[10px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.hazardLights
                    ? 'bg-red-500 border-red-300 text-white'
                    : 'bg-white/5 border-white/10 text-neutral-300'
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
                className={`min-w-[36px] min-h-[32px] lg:min-w-[44px] lg:min-h-[40px] px-1.5 lg:px-2.5 rounded-lg text-[10px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.rightIndicator || telemetry.hazardLights
                    ? 'bg-amber-500 border-amber-300 text-neutral-950'
                    : 'bg-white/5 border-white/10 text-neutral-300'
                }`}
                title="Right Indicator [Z]"
              >
                R ▶
              </button>
            </div>

            {/* Steering Modes: Large Realistic Ashok Leyland Virtual Wheel / Multi-Touch Arrows / Gyro Tilt */}
            {steeringMode === 'wheel' && (() => {
              const safeWheelSize = Math.max(0.75, Math.min(1.25, steeringWheelSize));
              const safeOffsetX = Math.max(-24, Math.min(48, steeringWheelOffsetX));
              const safeOffsetY = Math.max(-16, Math.min(64, steeringWheelOffsetY));
              const visualWheelPx = Math.round(236 * safeWheelSize);
              const hitTargetPx = Math.round(296 * safeWheelSize);
              const keyboardVisualSteer =
                Math.abs(telemetry.steerAngle) > 0.005
                  ? Math.max(-1, Math.min(1, telemetry.steerAngle / 0.62))
                  : 0;
              const displayedWheelSteer =
                Math.abs(wheelSteerVisual) > 0.004 ? wheelSteerVisual : keyboardVisualSteer;
              const isActivelyTurning = Math.abs(displayedWheelSteer) > 0.04;

              const wheelHudStyle = getHudStyle('steering', 'bottom left');
              const baseOffsetTx =
                safeOffsetX !== 0 || safeOffsetY !== 0
                  ? `translate(${safeOffsetX}px, ${-safeOffsetY}px)`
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
                  className="relative -m-2 sm:-m-3 rounded-full flex items-center justify-center touch-none cursor-grab active:cursor-grabbing select-none"
                  style={{
                    ...wheelHudStyle,
                    width: `min(${hitTargetPx}px, 50vw, 60dvh)`,
                    height: `min(${hitTargetPx}px, 50vw, 60dvh)`,
                    transform: mergedWheelTransform || undefined,
                  }}
                  aria-label="Virtual Steering Wheel"
                >
                  {/* Visual Ashok Leyland Wheel (220-260px default, nested inside 280-320px expanded thumb touch target) */}
                  <div
                    className={`relative rounded-full flex items-center justify-center shadow-[0_14px_34px_rgba(0,0,0,0.75)] border transition-colors ${
                      isActivelyTurning
                        ? 'bg-neutral-950/60 border-amber-400/50'
                        : 'bg-neutral-950/50 border-white/15'
                    }`}
                    style={{
                      width: `min(${visualWheelPx}px, 42vw, 52dvh)`,
                      height: `min(${visualWheelPx}px, 42vw, 52dvh)`,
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
                      {/* Top 12 o'clock amber alignment stripe */}
                      <rect x="113" y="8" width="14" height="24" rx="4" fill="#f59e0b" stroke="#fde68a" strokeWidth="1" />

                      {/* 3 Contoured Ashok Leyland metallic spokes (top window kept clear) */}
                      <path d="M28 111 L86 113 L86 131 L28 129 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                      <path d="M212 111 L154 113 L154 131 L212 129 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                      <path d="M106 150 L134 150 L130 212 L110 212 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
                      {/* Lower diagonal reinforcing spokes */}
                      <path d="M46 176 L92 142 L99 152 L54 185 Z" fill="#1e293b" stroke="#334155" strokeWidth="1.2" />
                      <path d="M194 176 L148 142 L141 152 L186 185 Z" fill="#1e293b" stroke="#334155" strokeWidth="1.2" />

                      {/* Cushioned Central Horn Pad */}
                      <circle cx="120" cy="122" r="36" fill="#0b111b" stroke="#334155" strokeWidth="4" />
                      <circle cx="120" cy="122" r="29" fill="#111827" stroke="#f59e0b" strokeWidth="2" />
                      <text x="120" y="118" textAnchor="middle" fill="#fbbf24" fontSize="11.5" fontWeight="900" letterSpacing="1.2">
                        ASHOK
                      </text>
                      <text x="120" y="131" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="800" letterSpacing="1.4">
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
                style={getHudStyle('steering', 'bottom left')}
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
                style={getHudStyle('steering', 'bottom left')}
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
            className="pointer-events-auto relative order-first sm:order-none w-full sm:w-auto flex flex-col items-center gap-1 min-w-0 shrink origin-bottom"
            style={{
              transform: !hudEditorConfig && safeHudScale !== 1 ? `scale(${safeHudScale})` : undefined,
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
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-white/5 border-white/10 text-neutral-300'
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
                        : 'bg-white/5 border-white/10 text-neutral-300'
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
                        : 'bg-white/5 border-white/10 text-neutral-300'
                    }`}
                  >
                    <Wind className="w-3.5 h-3.5" />
                    Wiper: {['OFF', 'INT', 'LO', 'HI'][telemetry.wiperSpeed ?? (telemetry.wipersOn ? 2 : 0)]}
                  </button>
                  <button
                    onClick={() => onToggleCabinLight?.()}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      telemetry.cabinLightOn
                        ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                        : 'bg-white/5 border-white/10 text-neutral-300'
                    }`}
                  >
                    Cabin Light
                  </button>
                  <button
                    onClick={() => onCycleDashBrightness?.()}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-neutral-200 cursor-pointer"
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
                        : 'bg-white/5 border-white/10 text-neutral-300'
                    }`}
                  >
                    {telemetry.cruiseSpeed !== null ? `CC ${telemetry.cruiseSpeed}` : 'CC [V]'}
                  </button>
                  <button
                    onClick={onConductorWhistle}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-neutral-200 cursor-pointer"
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
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-mono bg-amber-500/20 border border-amber-400/40 text-amber-200 cursor-pointer"
                  >
                    Horn ♪{telemetry.activeHornId + 1}
                  </button>
                  <button
                    onClick={() => toggleMenu('radio')}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-neutral-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5 text-amber-400" />
                    {activeStation.freq === '---' ? 'FM' : activeStation.freq}
                  </button>
                  <button
                    onClick={() => toggleMenu('cab')}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 border border-white/10 text-neutral-200 flex items-center gap-1 cursor-pointer"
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
                            ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
                            : 'text-neutral-400 hover:text-white'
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
                  <span className="text-[10px] font-mono text-amber-300 truncate max-w-[120px]">
                    {telemetry.cockpitVariantLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-lg bg-[#0b0e14] border border-white/10 font-mono text-[10px] tabular-nums">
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

            {/* Compact Active Warning Tell-Tale Strip (synced with 3D instrument cluster) */}
            {(telemetry.checkEngine ||
              telemetry.absActive ||
              telemetry.lowAirPressure ||
              telemetry.engineOverheat ||
              telemetry.parkingBrake ||
              !telemetry.seatbeltOn ||
              telemetry.doorsOpen ||
              (telemetry.engineRunning && telemetry.oilPressureBar < 1.8) ||
              telemetry.batteryVolts < 23.8 ||
              telemetry.highBeam) && (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0b0e14]/92 border border-white/15 text-[9px] font-mono font-black tracking-tight">
                {telemetry.parkingBrake && <span className="text-red-400">(P)</span>}
                {!telemetry.seatbeltOn && <span className="text-red-400">BELT</span>}
                {telemetry.absActive && <span className="text-amber-300">ABS</span>}
                {telemetry.checkEngine && <span className="text-amber-400">CHK</span>}
                {telemetry.lowAirPressure && <span className="text-red-400">AIR</span>}
                {telemetry.engineRunning && telemetry.oilPressureBar < 1.8 && <span className="text-red-400">OIL</span>}
                {telemetry.batteryVolts < 23.8 && <span className="text-amber-300">BAT</span>}
                {telemetry.engineOverheat && <span className="text-red-400">TEMP</span>}
                {telemetry.highBeam && <span className="text-sky-400">HI</span>}
                {telemetry.doorsOpen && <span className="text-amber-300">DOOR</span>}
              </div>
            )}

            {showMinimalCockpitHud ? (
              /* Full Cockpit Mode: slim unobtrusive control bar leaving 3D Ashok Leyland analog gauges & mirrors clear */
              <div className="hud-panel rounded-xl px-2.5 py-1 flex items-center gap-2 text-[10px] lg:text-[11px] border-[#C8A45B]/25">
                <div
                  data-hud-element="gear_indicator"
                  style={getHudStyle('gear_indicator', 'bottom center')}
                  className={`px-2 py-0.5 rounded-md font-mono font-black text-xs border ${
                    telemetry.gear === 'R'
                      ? 'bg-red-500/20 border-red-400 text-red-300'
                      : telemetry.gear === 'P'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  }`}
                >
                  {telemetry.gear}
                </div>
                <span
                  data-hud-element="speed"
                  style={getHudStyle('speed', 'bottom center')}
                  className="font-mono font-bold text-[#F5F3ED] tabular-nums"
                >
                  {displaySpeed} <span className="text-slate-400 text-[9px]">{speedUnitLabel}</span>
                </span>
                <span
                  data-hud-element="fuel"
                  style={getHudStyle('fuel', 'bottom center')}
                  className={`font-mono font-bold tabular-nums px-1.5 py-0.5 rounded bg-white/5 border border-white/10 ${
                    telemetry.fuelPct <= 20 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {telemetry.fuelPct}%
                </span>
                <button
                  onClick={() => {
                    haptic(10);
                    onToggleDoors();
                  }}
                  className={`min-h-[30px] px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                    telemetry.doorsOpen
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-200'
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
                    className="min-h-[30px] px-2 py-0.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-amber-300 cursor-pointer"
                    title="Show twin analog assistance gauges"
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
                      ? 'sim-btn-amber border-amber-300'
                      : 'bg-white/10 border-white/15 text-slate-200'
                  }`}
                >
                  <span>Cab</span>
                  {showMobileDrawer ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            ) : (
              /* Driving Assistance Mode: Ashok Leyland Traditional Twin Analog Speedo/RPM + Dual Air Gauge Pod */
              <div className="hud-panel rounded-xl lg:rounded-2xl px-2 lg:px-3 py-1 lg:py-1.5 flex items-center gap-1.5 sm:gap-2.5">
                {/* Analog RPM Dial (0-30 x100) */}
                <div className="relative w-11 h-11 short:w-10 short:h-10 lg:w-14 lg:h-14 shrink-0" title={`RPM: ${telemetry.rpm}`}>
                  <svg viewBox="0 0 64 64" className="w-full h-full">
                    <circle cx="32" cy="32" r="29" fill="#090d14" stroke="#334155" strokeWidth="2.5" />
                    {/* Green Economy Arc (700-1700 RPM) */}
                    <path
                      d="M 14 20 A 22 22 0 0 1 42 12"
                      fill="none"
                      stroke="#16a34a"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    {/* Redline Arc (>2400 RPM) */}
                    <path
                      d="M 52 24 A 22 22 0 0 1 48 48"
                      fill="none"
                      stroke="#dc2626"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <g transform={`rotate(${rpmNeedleAngleDeg} 32 32)`}>
                      <line x1="32" y1="35" x2="32" y2="10" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" />
                    </g>
                    <circle cx="32" cy="32" r="3.5" fill="#e2e8f0" />
                    <text x="32" y="51" textAnchor="middle" fill="#94a3b8" fontSize="6.5" fontWeight="bold">
                      RPM
                    </text>
                  </svg>
                </div>

                {/* Analog Speedometer Dial (0-120) */}
                <div
                  data-hud-element="speed"
                  style={getHudStyle('speed', 'bottom center')}
                  className="relative w-13 h-13 short:w-11 short:h-11 lg:w-16 lg:h-16 shrink-0"
                >
                  <svg viewBox="0 0 72 72" className="w-full h-full">
                    <circle cx="36" cy="36" r="33" fill="#090d14" stroke="#475569" strokeWidth="2.5" />
                    <circle cx="36" cy="36" r="27" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" strokeDasharray="3 5" />
                    <g transform={`rotate(${speedNeedleAngleDeg} 36 36)`}>
                      <line x1="36" y1="39" x2="36" y2="11" stroke="#f97316" strokeWidth="2.6" strokeLinecap="round" />
                    </g>
                    <circle cx="36" cy="36" r="4" fill="#cbd5e1" />
                    <text x="36" y="53" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="900" fontFamily="monospace">
                      {displaySpeed}
                    </text>
                    <text x="36" y="61" textAnchor="middle" fill="#94a3b8" fontSize="5.8" fontWeight="bold">
                      {speedUnitLabel}
                    </text>
                  </svg>
                </div>

                <div
                  data-hud-element="gear_indicator"
                  style={getHudStyle('gear_indicator', 'bottom center')}
                  className={`px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-lg font-mono font-black text-xs lg:text-sm border ${
                    telemetry.gear === 'R'
                      ? 'bg-red-500/20 border-red-400 text-red-300'
                      : telemetry.gear === 'P'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  }`}
                >
                  {telemetry.gear}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-2 gap-y-0.5 lg:gap-2.5 text-[9px] lg:text-[10px]">
                  <div>
                    <div className="text-neutral-400 leading-none">Air P/S</div>
                    <div
                      className={`font-mono tabular-nums leading-tight ${
                        telemetry.lowAirPressure ? 'text-red-400 font-bold' : 'text-sky-300'
                      }`}
                    >
                      {airPrimaryPsi}/{airSecondaryPsi}
                    </div>
                  </div>
                  <div data-hud-element="fuel" style={getHudStyle('fuel', 'bottom center')}>
                    <div className="text-neutral-400 leading-none">Fuel</div>
                    <div className={`font-mono tabular-nums leading-tight ${telemetry.fuelPct <= 20 ? 'text-red-400' : 'text-emerald-400'}`}>
                      {telemetry.fuelPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-400 leading-none">Temp</div>
                    <div
                      className={`font-mono tabular-nums leading-tight ${
                        telemetry.engineOverheat ? 'text-red-400 font-bold' : 'text-amber-300'
                      }`}
                    >
                      {telemetry.engineTempC}°
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-400 leading-none">Batt</div>
                    <div
                      className={`font-mono tabular-nums leading-tight ${
                        telemetry.batteryVolts < 23.2 ? 'text-amber-300 font-bold' : 'text-emerald-300'
                      }`}
                    >
                      {telemetry.batteryVolts.toFixed(1)}V
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    haptic(8);
                    toggleMenu('drawer');
                  }}
                  className={`min-h-[34px] lg:min-h-[38px] px-2 lg:px-2.5 py-1 rounded-xl border text-[10px] lg:text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    showMobileDrawer
                      ? 'sim-btn-amber border-amber-300'
                      : 'bg-white/10 border-white/15 text-slate-200'
                  }`}
                >
                  <span>Cab</span>
                  {showMobileDrawer ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>

          {/* RIGHT SIDE: Handbrake, Air Horn, Gearbox + Clutch/Brake/Gas Pedals */}
          <div
            className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0 origin-bottom-right"
            style={{
              transform: !hudEditorConfig && safeHudScale !== 1 ? `scale(${safeHudScale})` : undefined,
            }}
          >
            {/* Upper Utility Row: Handbrake, Air Horn, Reverse, Manual Gears */}
            <div className="flex items-center gap-1 lg:gap-1.5">
              <button
                data-hud-element="clutch"
                style={getHudStyle('clutch', 'bottom right')}
                onClick={() => {
                  haptic(14);
                  onToggleParkingBrake();
                }}
                className={`min-w-[36px] min-h-[36px] lg:min-w-[44px] lg:min-h-[42px] px-2 rounded-xl text-[11px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.parkingBrake
                    ? 'bg-red-600 border-red-300 text-white'
                    : 'hud-panel text-neutral-200 border-[#C8A45B]/25'
                }`}
                title="Handbrake [N]"
              >
                (P)
              </button>

              <button
                data-hud-element="horn"
                style={getHudStyle('horn', 'bottom right')}
                onPointerDown={handleHornDown}
                onPointerUp={handleHornUp}
                onPointerCancel={handleHornUp}
                onContextMenu={(e) => {
                  e.preventDefault();
                  toggleMenu('horn');
                }}
                className={`min-w-[40px] min-h-[36px] lg:min-w-[48px] lg:min-h-[42px] px-2 rounded-xl border text-[11px] lg:text-xs font-black flex items-center justify-center gap-1 touch-none cursor-pointer ${
                  pedalPressed.horn
                    ? 'bg-[#C8A45B] border-[#F5F3ED] text-[#101114]'
                    : 'bg-[#C8A45B]/20 border-[#C8A45B]/55 text-[#F5F3ED]'
                }`}
                title="Hold Air Horn [H]"
              >
                <Bell className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#C8A45B]" />
                <span className="hidden lg:inline">HORN</span>
              </button>

              <div
                data-hud-element="gears"
                style={getHudStyle('gears', 'bottom right')}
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
                      : 'hud-panel text-neutral-200 border-[#C8A45B]/25'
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
                      className="w-8 h-[36px] lg:w-10 lg:h-[42px] rounded-xl hud-panel border-[#C8A45B]/25 font-mono font-black text-sm hover:bg-white/15 cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      onClick={() => {
                        haptic(10);
                        onShiftGearUp();
                      }}
                      className="w-8 h-[36px] lg:w-10 lg:h-[42px] rounded-xl hud-panel border-[#C8A45B]/25 font-mono font-black text-sm hover:bg-white/15 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Pedal Bank: Clutch (when manual), Service Brake, Accelerator */}
            <div className="flex items-end gap-1.5 lg:gap-2">
              {telemetry.manualGearbox && (
                <button
                  style={getHudStyle('clutch', 'bottom right')}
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
                style={getHudStyle('brake', 'bottom right')}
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
                style={getHudStyle('accelerator', 'bottom right')}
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
          <div className="w-full max-w-md rounded-2xl bg-[#101114] border border-[#C8A45B]/50 p-4 shadow-2xl space-y-3 text-left">
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#C8A45B]/15 border border-[#C8A45B]/45 flex items-center justify-center shrink-0">
                  <Bus className="w-4 h-4 text-[#C8A45B]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#C8A45B]">
                    {telemetry.terminalOps.busServiceInfo.operator} · {telemetry.terminalOps.busServiceInfo.categoryLabel}
                  </div>
                  <div className="text-sm font-black text-[#F5F3ED] truncate">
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
                  <Clock className="w-3 h-3 text-[#C8A45B]" /> Schedule · Platform
                </div>
                <div className="font-mono font-bold text-[#C8A45B] mt-0.5">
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

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
              <span>
                Active Terminal: <strong className="text-slate-200">{telemetry.terminalOps.terminalNameEn}</strong>
              </span>
              <button
                onClick={() => setShowBusInfoSheet(false)}
                className="px-3 py-1.5 rounded-lg bg-[#C8A45B] text-[#101114] font-black text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
