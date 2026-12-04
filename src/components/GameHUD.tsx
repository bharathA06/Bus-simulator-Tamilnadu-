import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Camera,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudRain,
  Coffee,
  CornerUpLeft,
  CornerUpRight,
  DoorOpen,
  Droplets,
  Film,
  Fuel,
  KeyRound,
  Lightbulb,
  Maximize2,
  Megaphone,
  Minimize2,
  Moon,
  Navigation,
  Pause,
  Play,
  Radio,
  RotateCcw,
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
  Zap,
} from 'lucide-react';
import {
  BUS_STOPS,
  CAMERA_MODES,
  CURVED_ROADS,
  FM_RADIO_STATIONS,
  HORN_OPTIONS,
  ROAD_NETWORK,
  TIME_OF_DAY_PRESETS,
  TimeOfDayId,
  WEATHER_PRESETS,
  WeatherId,
} from '../game/constants';
import { GameTelemetry } from '../game/gameEngine';
import { SteeringControlMode, calculateRepairCost, calculateWashCost } from '../game/gameStore';

interface GameHUDProps {
  telemetry: GameTelemetry;
  dailyMissionBanner?: string | null;
  steeringMode: SteeringControlMode;
  hudOpacity: number;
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
  onAdjustSeat: (deltaY: number) => void;
  onToggleMirror: () => void;
  onPeekMirror: (side: 'left' | 'right' | null) => void;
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
  hudOpacity,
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
  onAdjustSeat,
  onToggleMirror,
  onPeekMirror,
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
  const lookPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastLookTapRef = useRef<number>(0);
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

  // Clear stuck inputs on blur/visibility change
  useEffect(() => {
    const clearAll = () => {
      wheelPointerIdRef.current = null;
      lookPointerRef.current = null;
      wheelAccumDegRef.current = 0;
      controlsRef.current = { throttle: 0, steer: 0, brake: 0, reverse: false, clutch: false, handbrake: false };
      setWheelSteerVisual(0);
      setPedalPressed({ gas: false, brake: false, clutch: false, horn: false });
      onStopAirHorn();
      pushTouchInputs();
    };
    window.addEventListener('blur', clearAll);
    return () => window.removeEventListener('blur', clearAll);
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

  // Interactive Virtual Steering Wheel pointer handlers (incremental delta avoids +/-180 wrap snap)
  const getWheelAngleDeg = (el: HTMLElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    wheelPointerIdRef.current = e.pointerId;
    wheelPrevAngleRef.current = getWheelAngleDeg(e.currentTarget, e.clientX, e.clientY);
    wheelAccumDegRef.current = -controlsRef.current.steer * 140;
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
    wheelAccumDegRef.current = Math.max(-140, Math.min(140, wheelAccumDegRef.current + step));
    // Clockwise (+deg) = steer right (-steer in physics); Counter-clockwise (-deg) = steer left (+steer)
    const nextSteer = Math.max(-1, Math.min(1, -wheelAccumDegRef.current / 140));
    setWheelSteerVisual(nextSteer);
    updateTouchField({ steer: nextSteer });
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (wheelPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    wheelPointerIdRef.current = null;
    wheelAccumDegRef.current = 0;
    setWheelSteerVisual(0);
    updateTouchField({ steer: 0 });
  };

  // Background Gesture Layer for 3D Camera Rotation (swipe anywhere outside HUD buttons)
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current !== null) return;
    const now = performance.now();
    if (now - lastLookTapRef.current < 280) {
      onResetCameraLook();
      haptic(10);
    }
    lastLookTapRef.current = now;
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
      lookPointerRef.current = null;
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
  const rpmPct = Math.max(0, Math.min(1, telemetry.rpm / 2800));
  const rpmArcLength = 151; // 240deg arc on r=36 circle (2*PI*36*240/360 = 150.8)
  const rpmStrokeOffset = rpmArcLength * (1 - rpmPct);
  const rpmStrokeColor =
    telemetry.rpm > 2450 ? '#ef4444' : telemetry.rpm > 1950 ? '#f59e0b' : '#10b981';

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

  const renderWeatherIcon = (id: WeatherId, size = 'w-3.5 h-3.5') => {
    if (id === 'sunny') return <Sun className={`${size} text-amber-400`} />;
    if (id === 'cloudy') return <Cloud className={`${size} text-sky-300`} />;
    if (id === 'fog') return <CloudFog className={`${size} text-slate-300`} />;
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
            <Film className="w-4 h-4 text-sky-400" />
            <span className="text-xs font-black uppercase tracking-wider text-sky-300">
              Trip Replay · {telemetry.activeRoute.code}
            </span>
            <span className="text-xs font-mono text-neutral-300 tabular-nums">
              {displaySpeed} {speedUnitLabel} · Gear {telemetry.gear}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onCycleCamera}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-sky-300" />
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
            className="w-11 h-11 rounded-xl bg-sky-600 hover:bg-sky-500 flex items-center justify-center shrink-0 cursor-pointer"
            title="Play / Pause [Space]"
          >
            {telemetry.replayPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
          </button>

          <button
            onClick={() => onSetReplaySpeed(telemetry.replaySpeedMult === 1 ? 2 : 1)}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-mono font-black shrink-0 cursor-pointer"
          >
            {telemetry.replaySpeedMult}x
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={telemetry.replayProgressPct}
            onChange={(e) => onScrubReplay(Number(e.target.value))}
            className="flex-1 accent-sky-400 cursor-pointer"
          />

          <span className="text-xs font-mono font-bold text-neutral-300 w-10 text-right tabular-nums">
            {telemetry.replayProgressPct}%
          </span>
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
        style={{ opacity: hudOpacity }}
      >
        {/* TOP HUD ROW */}
        <div className="flex items-start justify-between gap-1.5 sm:gap-2 min-w-0">
          {/* Top-Left: GPS Navigator Radar + Next Stop */}
          <div className="pointer-events-auto flex flex-col gap-1 w-[144px] sm:w-[172px] lg:w-60 shrink-0">
            <div className="hud-panel rounded-xl lg:rounded-2xl p-1.5 lg:p-2.5">
              <div className="flex items-center justify-between gap-1 mb-1 lg:mb-1.5">
                <div className="flex items-center gap-1 min-w-0">
                  {renderManeuverIcon()}
                  <div className="min-w-0">
                    <div className="text-[10px] lg:text-xs font-black text-white font-mono tabular-nums truncate">
                      {fmtDist(telemetry.maneuverDistance)} · {telemetry.nextManeuver.toUpperCase()}
                    </div>
                    <div className="text-[8px] lg:text-[10px] text-neutral-300 truncate">
                      {telemetry.nextRoadName}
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

              {/* SVG Minimap (5x5 Tamil Nadu Grid + Curved Ghats + Convoy Peers) */}
              <div className="w-full h-14 short:h-12 lg:h-28 rounded-lg lg:rounded-xl bg-neutral-950 border border-white/10 overflow-hidden relative">
                <svg
                  viewBox={
                    isMapZoomed
                      ? '-37200 -39600 74400 79200'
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
                        y1={ROAD_NETWORK.minZ}
                        x2={vx}
                        y2={ROAD_NETWORK.maxZ}
                        stroke="#334155"
                        strokeWidth={isMapZoomed ? 960 : 14}
                      />
                    ))}
                    {ROAD_NETWORK.horizontalZ.map((hz) => (
                      <line
                        key={`mh_${hz}`}
                        x1={ROAD_NETWORK.minX}
                        y1={hz}
                        x2={ROAD_NETWORK.maxX}
                        y2={hz}
                        stroke="#334155"
                        strokeWidth={isMapZoomed ? 960 : 14}
                      />
                    ))}
                    {CURVED_ROADS.map((cr) => (
                      <polyline
                        key={cr.id}
                        points={cr.points.map((pt) => `${pt.x},${pt.z}`).join(' ')}
                        fill="none"
                        stroke="#78350f"
                        strokeWidth={isMapZoomed ? 720 : 10}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}

                    {polylineStr && (
                      <polyline
                        points={polylineStr}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth={isMapZoomed ? 600 : 4.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {telemetry.trafficDots.map((dot, idx) => (
                      <circle
                        key={`td_${idx}`}
                        cx={dot.x}
                        cy={dot.z}
                        r={isMapZoomed ? 480 : 3}
                        fill="#f59e0b"
                      />
                    ))}

                    {telemetry.convoyPeers.map((peer) => (
                      <circle
                        key={peer.peerId}
                        cx={peer.x}
                        cy={peer.z}
                        r={isMapZoomed ? 720 : 4.5}
                        fill="#38bdf8"
                        stroke="#ffffff"
                        strokeWidth={isMapZoomed ? 90 : 1.5}
                      />
                    ))}

                    {BUS_STOPS.map((st) => (
                      <circle
                        key={st.id}
                        cx={st.x}
                        cy={st.z}
                        r={isMapZoomed ? 660 : 4}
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
                        points={isMapZoomed ? '0,-1440 960,960 0,480 -960,960' : '0,-8 6,6 0,3 -6,6'}
                        fill="#facc15"
                        stroke="#09090b"
                        strokeWidth={isMapZoomed ? 180 : 1.2}
                      />
                    </g>
                  </g>
                </svg>
              </div>

              {/* Active Stop & Weight/Load Summary */}
              <div className="mt-1 pt-1 border-t border-white/10 flex items-center justify-between gap-1 text-[9px] lg:text-[11px]">
                <div className="min-w-0">
                  <div className="font-bold text-emerald-400 truncate">{telemetry.currentStopName}</div>
                  <div className="hidden lg:block text-[9px] text-neutral-400 truncate">
                    {telemetry.passengersOnboard} pax · {(telemetry.totalMassKg / 1000).toFixed(1)}t · ETA{' '}
                    {etaText}
                  </div>
                </div>
                <span className="font-mono font-bold text-white shrink-0 tabular-nums">
                  {fmtDist(telemetry.nextStopDistanceMeters)}
                </span>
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
            </div>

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
          </div>

          {/* Top-Right: Compact Stats + Camera + Fullscreen + Mute + Pause */}
          <div className="pointer-events-auto flex flex-col items-end gap-1 relative shrink-0">
            <div className="flex items-center gap-1 lg:gap-1.5">
              <div className="hud-panel rounded-xl lg:rounded-2xl px-2 lg:px-3 py-1 lg:py-1.5 flex items-center gap-1.5 lg:gap-2.5 text-[10px] lg:text-[11px]">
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
                  <div className="font-mono font-bold text-amber-300 tabular-nums">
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
                onClick={() => toggleMenu('camera')}
                className="min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] px-2 lg:px-2.5 rounded-xl bg-sky-600/90 hover:bg-sky-500 border border-sky-300/40 cursor-pointer shadow-lg flex items-center gap-1 text-[10px] lg:text-[11px] font-bold"
                title="Switch Camera Angle [C]"
              >
                <Camera className="w-4 h-4" />
                <span className="hidden lg:inline">{activeCamera.name.split(' ')[0]}</span>
              </button>

              <button
                onClick={toggleFullscreen}
                className="min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:bg-neutral-800 cursor-pointer flex items-center justify-center"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Gameplay'}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-sky-300" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-neutral-200" />
                )}
              </button>

              <button
                onClick={onToggleMute}
                className="min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:bg-neutral-800 cursor-pointer flex items-center justify-center"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-red-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                )}
              </button>

              <button
                onClick={onPause}
                className="min-w-[34px] min-h-[34px] lg:min-w-[40px] lg:min-h-[40px] p-1.5 lg:p-2 rounded-xl hud-panel hover:bg-neutral-800 cursor-pointer flex items-center justify-center"
                title="Pause [Esc]"
              >
                <Pause className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {showPerformanceHud && telemetry.perfStats && (
                <div className="hud-panel px-2 py-0.5 rounded-lg text-[9px] lg:text-[10px] font-mono tabular-nums flex items-center gap-1.5 lg:gap-2 text-neutral-200">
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
                  <span className="text-neutral-400">{telemetry.perfStats.frameTimeMs}ms</span>
                  <span className="text-sky-300">DC {telemetry.perfStats.drawCalls}</span>
                  <span className="hidden sm:inline text-neutral-300">
                    {(telemetry.perfStats.triangles / 1000).toFixed(0)}k△
                  </span>
                  <span className="text-emerald-300">C:{telemetry.perfStats.activeChunks}</span>
                  <span className="text-amber-300">T:{telemetry.perfStats.activeTraffic}</span>
                  {telemetry.perfStats.memoryMb > 0 && (
                    <span className="hidden lg:inline text-neutral-300">{telemetry.perfStats.memoryMb}MB</span>
                  )}
                  <span className="hidden lg:inline text-neutral-400">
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
                      ? 'bg-sky-600 border-sky-400 text-white'
                      : 'bg-neutral-900/80 border-white/10 text-neutral-300 hover:text-white'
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
                      ? 'bg-sky-600 border-sky-400 text-white'
                      : 'bg-neutral-900/80 border-white/10 text-neutral-300 hover:text-white'
                  }`}
                  title="Glance Right Side Mirror"
                >
                  R-Mirror ▶
                </button>
                <button
                  onClick={onResetCameraLook}
                  className="px-2 py-0.5 rounded-lg bg-neutral-900/80 border border-white/10 text-[9px] lg:text-[10px] text-neutral-300 hover:text-white cursor-pointer"
                >
                  Reset View
                </button>
              </div>
            </div>

            {/* 7 Camera Angles Dropdown */}
            {showCameraMenu && (
              <div className="absolute top-10 lg:top-12 right-0 w-56 sm:w-60 max-h-[calc(100dvh-5.5rem)] overflow-y-auto p-2 rounded-2xl bg-neutral-950 border border-white/15 shadow-2xl space-y-1 z-40">
                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-400 flex items-center justify-between">
                  <span>Camera Views (7 Angles)</span>
                  <button
                    onClick={() => {
                      onCycleCamera();
                      setActiveMenu('none');
                    }}
                    className="text-sky-400 cursor-pointer"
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
                        ? 'bg-sky-500 text-white font-bold'
                        : 'hover:bg-white/10 text-neutral-200'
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
        <div className="flex items-end justify-between gap-1.5 sm:gap-2 w-full min-w-0">
          {/* LEFT SIDE: Steering Control + Indicators + Hazard */}
          <div className="pointer-events-auto flex flex-col items-start gap-1.5 shrink-0">
            {/* Indicator & Hazard Row */}
            <div className="flex items-center gap-1 hud-panel rounded-xl p-1">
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

            {/* Steering Modes: Virtual Wheel / Touch Arrows / Gyro Tilt */}
            {steeringMode === 'wheel' && (
              <div
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerUp}
                onPointerCancel={handleWheelPointerUp}
                className="relative w-24 h-24 short:w-22 short:h-22 lg:w-34 lg:h-34 rounded-full bg-neutral-950/75 border-2 border-white/20 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-2xl"
                aria-label="Virtual Steering Wheel"
              >
                <svg
                  viewBox="0 0 120 120"
                  className="w-20 h-20 short:w-18 short:h-18 lg:w-30 lg:h-30 pointer-events-none transition-transform duration-75"
                  style={{ transform: `rotate(${-wheelSteerVisual * 210}deg)` }}
                >
                  <circle cx="60" cy="60" r="48" fill="none" stroke="#1e293b" strokeWidth="14" />
                  <circle cx="60" cy="60" r="48" fill="none" stroke="#94a3b8" strokeWidth="3" strokeDasharray="18 282" strokeDashoffset="76" />
                  {/* Top Center Amber Marker */}
                  <rect x="56" y="6" width="8" height="12" rx="2" fill="#f59e0b" />
                  {/* 3 Spokes */}
                  <path d="M16 58 L46 58 L46 66 L16 66 Z" fill="#334155" />
                  <path d="M74 58 L104 58 L104 66 L74 66 Z" fill="#334155" />
                  <path d="M55 72 L65 72 L65 104 L55 104 Z" fill="#334155" />
                  {/* Center Horn Pad */}
                  <circle cx="60" cy="60" r="16" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
                  <text x="60" y="63" textAnchor="middle" fill="#fbbf24" fontSize="8" fontWeight="bold">
                    TNSTC
                  </text>
                </svg>
              </div>
            )}

            {steeringMode === 'arrows' && (
              <div className="flex items-center gap-2">
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    haptic(10);
                    updateTouchField({ steer: 1 });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    updateTouchField({ steer: 0 });
                  }}
                  onPointerCancel={() => updateTouchField({ steer: 0 })}
                  className="w-13 h-13 lg:w-18 lg:h-18 rounded-2xl hud-panel border-2 border-white/25 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                  aria-label="Steer Left"
                >
                  <ArrowLeft className="w-6 h-6 lg:w-7 lg:h-7" />
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    haptic(10);
                    updateTouchField({ steer: -1 });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    updateTouchField({ steer: 0 });
                  }}
                  onPointerCancel={() => updateTouchField({ steer: 0 })}
                  className="w-13 h-13 lg:w-18 lg:h-18 rounded-2xl hud-panel border-2 border-white/25 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                  aria-label="Steer Right"
                >
                  <ArrowRight className="w-6 h-6 lg:w-7 lg:h-7" />
                </button>
              </div>
            )}

            {steeringMode === 'tilt' && (
              <div className="flex flex-col gap-1.5">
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
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updateTouchField({ steer: 1 });
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      updateTouchField({ steer: 0 });
                    }}
                    onPointerCancel={() => updateTouchField({ steer: 0 })}
                    className="w-11 h-11 lg:w-12 lg:h-12 rounded-xl hud-panel border border-white/20 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                    aria-label="Steer Left"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updateTouchField({ steer: -1 });
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      updateTouchField({ steer: 0 });
                    }}
                    onPointerCancel={() => updateTouchField({ steer: 0 })}
                    className="w-11 h-11 lg:w-12 lg:h-12 rounded-xl hud-panel border border-white/20 flex items-center justify-center active:bg-emerald-600 touch-none cursor-pointer"
                    aria-label="Steer Right"
                  >
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CENTER-BOTTOM: Compact Digital Dashboard Cluster + Cab Utility Drawer */}
          <div className="pointer-events-auto relative flex flex-col items-center gap-1 min-w-0 shrink">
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
                    onClick={onToggleWipers}
                    className={`min-h-[38px] px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      telemetry.wipersOn
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-white/5 border-white/10 text-neutral-300'
                    }`}
                  >
                    <Wind className="w-3.5 h-3.5" />
                    Wipers [P]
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
                    Seat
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
                    {(['sunny', 'cloudy', 'fog', 'rain'] as WeatherId[]).map((wid) => (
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
              <div className="w-56 max-h-[calc(100dvh-7.5rem)] overflow-y-auto p-2 rounded-xl bg-neutral-950 border border-white/15 shadow-2xl space-y-1 z-40 absolute bottom-full mb-1.5">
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
                        ? 'bg-amber-500 text-neutral-950 font-bold'
                        : 'hover:bg-white/10 text-neutral-200'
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
              <div className="w-60 max-h-[calc(100dvh-7.5rem)] overflow-y-auto p-2 rounded-xl bg-neutral-950 border border-white/15 shadow-2xl space-y-1 z-40 absolute bottom-full mb-1.5">
                {FM_RADIO_STATIONS.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      onSelectRadio(st.id);
                      setActiveMenu('none');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs cursor-pointer ${
                      telemetry.radioStationId === st.id
                        ? 'bg-amber-500 text-neutral-950 font-bold'
                        : 'hover:bg-white/10 text-neutral-200'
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

            {/* Seat & Mirror Popup */}
            {showCabMenu && (
              <div className="w-56 max-h-[calc(100dvh-7.5rem)] overflow-y-auto p-2.5 rounded-xl bg-neutral-950 border border-white/15 shadow-2xl space-y-2 z-40 text-xs absolute bottom-full mb-1.5">
                <div className="font-bold text-neutral-300">Driver Seat &amp; Mirror</div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-400">Seat Height</span>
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
                <button
                  onClick={onToggleMirror}
                  className={`w-full py-1.5 rounded-lg font-bold text-xs cursor-pointer ${
                    telemetry.mirrorWide ? 'bg-sky-600 text-white' : 'bg-white/10 text-neutral-200'
                  }`}
                >
                  Mirror FOV: {telemetry.mirrorWide ? 'Wide (76°)' : 'Standard (68°)'}
                </button>
              </div>
            )}

            {/* Illuminated Digital & SVG RPM Arc Gauge Cluster */}
            <div className="hud-panel rounded-xl lg:rounded-2xl px-2 lg:px-3 py-1 lg:py-1.5 flex items-center gap-1.5 sm:gap-2.5">
              {/* SVG RPM Sweep Dial + Digital Speedometer */}
              <div className="relative w-12 h-11 short:w-11 short:h-10 lg:w-15 lg:h-14 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 88 78" className="w-full h-full overflow-visible">
                  <g transform="rotate(150 44 44)">
                    <circle
                      cx="44"
                      cy="44"
                      r="36"
                      fill="none"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${rpmArcLength} 240`}
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r="36"
                      fill="none"
                      stroke={rpmStrokeColor}
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${rpmArcLength} 240`}
                      strokeDashoffset={rpmStrokeOffset}
                    />
                  </g>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
                  <div className="text-base lg:text-xl font-black font-mono tabular-nums leading-none text-white">
                    {displaySpeed}
                  </div>
                  <div className="text-[7px] lg:text-[8px] font-mono text-neutral-400 mt-0.5 leading-none">
                    {speedUnitLabel}
                  </div>
                </div>
              </div>

              <div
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
                <div className="hidden lg:block">
                  <div className="text-neutral-400">RPM</div>
                  <div className="font-mono text-white tabular-nums">{telemetry.rpm}</div>
                </div>
                <div>
                  <div className="text-neutral-400 leading-none">Fuel</div>
                  <div className={`font-mono tabular-nums leading-tight ${telemetry.fuelPct <= 20 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {telemetry.fuelPct}%
                  </div>
                </div>
                <div>
                  <div className="text-neutral-400 leading-none">Air</div>
                  <div
                    className={`font-mono tabular-nums leading-tight ${
                      telemetry.lowAirPressure ? 'text-red-400 font-bold' : 'text-sky-300'
                    }`}
                  >
                    {telemetry.airPressure}
                  </div>
                </div>
                <div className="col-span-2 lg:col-span-1 flex lg:block items-center gap-1">
                  <div className="text-neutral-400 leading-none">Temp</div>
                  <div
                    className={`font-mono tabular-nums leading-tight ${
                      telemetry.engineOverheat ? 'text-red-400 font-bold' : 'text-amber-300'
                    }`}
                  >
                    {telemetry.engineTempC}°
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
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-white/10 border-white/15 text-neutral-200'
                }`}
              >
                <span>Cab</span>
                {showMobileDrawer ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* RIGHT SIDE: Handbrake, Air Horn, Gearbox + Clutch/Brake/Gas Pedals */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
            {/* Upper Utility Row: Handbrake, Air Horn, Reverse, Manual Gears */}
            <div className="flex items-center gap-1 lg:gap-1.5">
              <button
                onClick={() => {
                  haptic(14);
                  onToggleParkingBrake();
                }}
                className={`min-w-[36px] min-h-[36px] lg:min-w-[44px] lg:min-h-[42px] px-2 rounded-xl text-[11px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.parkingBrake
                    ? 'bg-red-600 border-red-300 text-white'
                    : 'hud-panel text-neutral-200'
                }`}
                title="Handbrake [N]"
              >
                (P)
              </button>

              <button
                onPointerDown={handleHornDown}
                onPointerUp={handleHornUp}
                onPointerCancel={handleHornUp}
                onContextMenu={(e) => {
                  e.preventDefault();
                  toggleMenu('horn');
                }}
                className={`min-w-[40px] min-h-[36px] lg:min-w-[48px] lg:min-h-[42px] px-2 rounded-xl border text-[11px] lg:text-xs font-black flex items-center justify-center gap-1 touch-none cursor-pointer ${
                  pedalPressed.horn
                    ? 'bg-amber-400 border-white text-neutral-950'
                    : 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                }`}
                title="Hold Air Horn [H]"
              >
                <Bell className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                <span className="hidden lg:inline">HORN</span>
              </button>

              <button
                onClick={() => {
                  haptic(12);
                  onToggleReverse();
                }}
                className={`min-w-[36px] min-h-[36px] lg:min-w-[44px] lg:min-h-[42px] px-2 rounded-xl text-[11px] lg:text-xs font-black border cursor-pointer ${
                  telemetry.gear === 'R'
                    ? 'bg-red-500/35 border-red-400 text-red-200'
                    : 'hud-panel text-neutral-200'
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
                    className="w-8 h-[36px] lg:w-10 lg:h-[42px] rounded-xl hud-panel font-mono font-black text-sm hover:bg-white/15 cursor-pointer"
                  >
                    -
                  </button>
                  <button
                    onClick={() => {
                      haptic(10);
                      onShiftGearUp();
                    }}
                    className="w-8 h-[36px] lg:w-10 lg:h-[42px] rounded-xl hud-panel font-mono font-black text-sm hover:bg-white/15 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              )}
            </div>

            {/* Pedal Bank: Clutch (when manual), Service Brake, Accelerator */}
            <div className="flex items-end gap-1.5 lg:gap-2">
              {telemetry.manualGearbox && (
                <button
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
    </div>
  );
}
