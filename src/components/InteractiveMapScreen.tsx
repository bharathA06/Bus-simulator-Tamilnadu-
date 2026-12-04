import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudFog,
  CloudRain,
  Compass,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  LocateFixed,
  Lock,
  MapPin,
  Moon,
  Navigation,
  Play,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  ROUTES,
  RouteDefinition,
  TIME_OF_DAY_PRESETS,
  TimeOfDayId,
  WEATHER_PRESETS,
  WeatherId,
} from '../game/constants';
import { GameMode, TrafficDensity } from '../game/gameStore';
import { navigationGraph } from '../game/navigationSystem';

interface InteractiveMapScreenProps {
  mode: GameMode;
  careerLevel: number;
  initialFocus?: 'map' | 'route';
  initialTimeOfDay: TimeOfDayId;
  initialWeather: WeatherId;
  initialTrafficDensity: TrafficDensity;
  onChangeMode?: (mode: GameMode) => void;
  onBack: () => void;
  onLaunchDrive: (
    route: RouteDefinition,
    timeOfDay: TimeOfDayId,
    weather: WeatherId,
    trafficDensity: TrafficDensity
  ) => void;
}

export function InteractiveMapScreen({
  mode,
  careerLevel,
  initialFocus = 'route',
  initialTimeOfDay,
  initialWeather,
  initialTrafficDensity,
  onChangeMode,
  onBack,
  onLaunchDrive,
}: InteractiveMapScreenProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(ROUTES[0].id);
  const [useCustomTrip, setUseCustomTrip] = useState<boolean>(initialFocus === 'map');
  const [originId, setOriginId] = useState<string>(BUS_STOPS[0].id);
  const [viaId, setViaId] = useState<string>('');
  const [destId, setDestId] = useState<string>(BUS_STOPS[8].id);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayId>(initialTimeOfDay);
  const [weather, setWeather] = useState<WeatherId>(initialWeather);
  const [trafficDensity, setTrafficDensity] = useState<TrafficDensity>(initialTrafficDensity);

  const [rightTab, setRightTab] = useState<'route' | 'env' | 'gps'>('route');
  const [gpsPage, setGpsPage] = useState(0);

  // Pan, zoom, & compass rotation state
  const [mapZoom, setMapZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const [rotated, setRotated] = useState<boolean>(false);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const activePreset = useMemo(
    () => ROUTES.find((r) => r.id === selectedPresetId) || ROUTES[0],
    [selectedPresetId]
  );

  const activeStopIds = useMemo(() => {
    if (!useCustomTrip) return activePreset.stops;
    const seq = [originId];
    if (viaId && viaId !== originId && viaId !== destId) seq.push(viaId);
    if (destId !== originId) seq.push(destId);
    return seq;
  }, [useCustomTrip, activePreset, originId, viaId, destId]);

  const stopSequence = useMemo(
    () =>
      activeStopIds
        .map((id) => BUS_STOPS.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [activeStopIds]
  );

  const routePlan = useMemo(
    () => navigationGraph.computeMultiStopPlan(stopSequence),
    [stopSequence]
  );

  const effectiveRoute: RouteDefinition = useMemo(() => {
    if (!useCustomTrip) return activePreset;
    const orig = BUS_STOPS.find((s) => s.id === originId) || BUS_STOPS[0];
    const dest = BUS_STOPS.find((s) => s.id === destId) || BUS_STOPS[1];
    return {
      id: `custom_${orig.id}_${viaId || 'direct'}_${dest.id}`,
      code: mode === 'free' ? 'FREE' : 'CHARTER',
      titleEn: `${orig.city} ➔ ${dest.city}`,
      titleTa: `${orig.nameTa} ➔ ${dest.nameTa}`,
      description: `Custom Tamil Nadu corridor from ${orig.nameEn} to ${dest.nameEn}.`,
      stops: activeStopIds,
      targetSeconds: Math.max(180, Math.round(routePlan.estimatedSeconds * 1.35)),
      baseReward: Math.max(300, Math.round(routePlan.totalDistanceMeters * 0.015)),
      color: '#10b981',
      unlockLevel: 1,
    };
  }, [useCustomTrip, activePreset, originId, viaId, destId, activeStopIds, routePlan, mode]);

  const isRouteLocked = mode === 'career' && !useCustomTrip && activePreset.unlockLevel > careerLevel;
  const originStop = BUS_STOPS.find((s) => s.id === originId) || BUS_STOPS[0];
  const destStop = BUS_STOPS.find((s) => s.id === destId) || BUS_STOPS[0];
  const isCustomLocked =
    mode === 'career' &&
    useCustomTrip &&
    (originStop.unlockLevel > careerLevel || destStop.unlockLevel > careerLevel);

  const handleStopClick = (stopId: string, unlockLevel: number) => {
    if (mode === 'career' && unlockLevel > careerLevel) return;
    setUseCustomTrip(true);
    setGpsPage(0);
    if (originId === stopId) return;
    if (destId === stopId) {
      setDestId(originId);
      setOriginId(stopId);
      return;
    }
    setDestId(stopId);
  };

  const baseW = 82000 / mapZoom;
  const baseH = 86000 / mapZoom;
  const viewBoxStr = `${pan.x - baseW / 2} ${pan.z - baseH / 2} ${baseW} ${baseH}`;
  const polylinePoints = routePlan.waypoints.map((p) => `${p.x},${p.z}`).join(' ');

  const STEPS_PER_PAGE = 4;
  const totalGpsPages = Math.max(1, Math.ceil(routePlan.steps.length / STEPS_PER_PAGE));
  const safeGpsPage = Math.min(gpsPage, totalGpsPages - 1);
  const visibleSteps = routePlan.steps.slice(
    safeGpsPage * STEPS_PER_PAGE,
    safeGpsPage * STEPS_PER_PAGE + STEPS_PER_PAGE
  );

  const renderWeatherIcon = (wId: WeatherId) => {
    if (wId === 'sunny') return <Sun className="w-3.5 h-3.5 text-amber-400" />;
    if (wId === 'cloudy') return <Cloud className="w-3.5 h-3.5 text-sky-300" />;
    if (wId === 'fog') return <CloudFog className="w-3.5 h-3.5 text-slate-300" />;
    return <CloudRain className="w-3.5 h-3.5 text-blue-400" />;
  };

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-neutral-950/96 text-white flex flex-col overflow-hidden select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Compact Non-Scrolling Header */}
      <header className="flex items-center justify-between gap-1.5 lg:gap-2 px-2.5 lg:px-4 py-1.5 lg:py-2 border-b border-white/10 bg-neutral-900 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[34px] lg:min-h-[42px] inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-base lg:text-xl tracking-wide leading-none flex items-center gap-1.5 truncate">
              <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">
                <span className="hidden md:inline">Tamil Nadu </span>Map &amp; Route<span className="hidden lg:inline"> Planner</span>
              </span>
            </h1>
            <p className="hidden lg:block text-[11px] text-neutral-400 truncate">
              {mode === 'career'
                ? `Career Mode (Lvl ${careerLevel}) · Drag map to pan, tap terminals to chart`
                : 'Free Mode · All 23 Tamil Nadu hubs & 3 mountain ghats unlocked'}
            </p>
          </div>
        </div>

        {/* Mode Switcher + Preset vs Custom Selector */}
        <div className="flex items-center gap-1 lg:gap-1.5 shrink-0 min-w-0">
          {onChangeMode && (
            <div className="flex items-center p-0.5 lg:p-1 rounded-xl bg-neutral-950 border border-white/10">
              <button
                onClick={() => onChangeMode('career')}
                className={`min-h-[30px] lg:min-h-[32px] px-2 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  mode === 'career' ? 'bg-amber-500 text-neutral-950' : 'text-neutral-300 hover:bg-white/5'
                }`}
              >
                Career
              </button>
              <button
                onClick={() => onChangeMode('free')}
                className={`min-h-[30px] lg:min-h-[32px] px-2 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  mode === 'free' ? 'bg-sky-500 text-neutral-950' : 'text-neutral-300 hover:bg-white/5'
                }`}
              >
                Free
              </button>
            </div>
          )}

          <div className="flex items-center p-0.5 lg:p-1 rounded-xl bg-neutral-950 border border-white/10">
            <button
              onClick={() => {
                setUseCustomTrip(false);
                setGpsPage(0);
              }}
              className={`min-h-[30px] lg:min-h-[32px] px-2 lg:px-2.5 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                !useCustomTrip ? 'bg-emerald-600 text-white' : 'text-neutral-300 hover:bg-white/5'
              }`}
            >
              Scheduled<span className="hidden lg:inline"> Line</span>
            </button>
            <button
              onClick={() => {
                setUseCustomTrip(true);
                setGpsPage(0);
              }}
              className={`min-h-[30px] lg:min-h-[32px] px-2 lg:px-2.5 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                useCustomTrip ? 'bg-amber-500 text-neutral-950' : 'text-neutral-300 hover:bg-white/5'
              }`}
            >
              Custom<span className="hidden lg:inline"> Map</span>
            </button>
          </div>

          {!useCustomTrip && (
            <select
              value={selectedPresetId}
              onChange={(e) => {
                setSelectedPresetId(e.target.value);
                setGpsPage(0);
              }}
              className="min-h-[34px] lg:min-h-[38px] max-w-[125px] sm:max-w-[170px] lg:max-w-[260px] px-2 lg:px-2.5 py-1 rounded-xl bg-neutral-950 border border-white/15 text-[11px] lg:text-xs font-bold text-white"
            >
              {ROUTES.map((r) => {
                const locked = mode === 'career' && r.unlockLevel > careerLevel;
                return (
                  <option key={r.id} value={r.id}>
                    {locked ? '[Locked] ' : ''}
                    {r.code} · {r.titleEn}
                  </option>
                );
              })}
            </select>
          )}
        </div>
      </header>

      {/* Main Horizontal Landscape Split — Never Stacks Vertically */}
      <div className="flex-1 grid grid-cols-12 min-h-0 overflow-hidden">
        {/* Left: Interactive Pan/Zoom/Rotate Tamil Nadu Corridor Map */}
        <div
          className="col-span-7 relative bg-neutral-950 flex flex-col min-h-0 border-r border-white/10 touch-none overflow-hidden"
          onPointerDown={(e) => {
            dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.lastX;
            const dy = e.clientY - dragRef.current.lastY;
            dragRef.current.lastX = e.clientX;
            dragRef.current.lastY = e.clientY;
            const scale = 110 / mapZoom;
            setPan((prev) => ({
              x: Math.max(-36000, Math.min(36000, prev.x - dx * scale)),
              z: Math.max(-38000, Math.min(38000, prev.z - dy * scale)),
            }));
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
        >
          {/* Map Legend & Zoom/Rotate Controls */}
          <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2 pointer-events-none">
            <div className="hidden md:flex px-2.5 py-1 rounded-xl bg-neutral-900/92 border border-white/10 text-[11px] text-neutral-300 items-center gap-3 pointer-events-auto">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Route
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-amber-400" /> Ghats
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-400" /> Coast
              </span>
            </div>

            <div className="flex items-center gap-1 pointer-events-auto ml-auto">
              <button
                onClick={() => setMapZoom((z) => Math.min(45, Number((z * 1.35).toFixed(2))))}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg bg-neutral-900/92 hover:bg-neutral-800 border border-white/10 text-white flex items-center justify-center cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMapZoom((z) => Math.max(0.85, Number((z / 1.35).toFixed(2))))}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg bg-neutral-900/92 hover:bg-neutral-800 border border-white/10 text-white flex items-center justify-center cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setRotated((r) => !r)}
                className={`min-h-[36px] min-w-[36px] p-1.5 rounded-lg border flex items-center justify-center cursor-pointer ${
                  rotated
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : 'bg-neutral-900/92 hover:bg-neutral-800 border-white/10 text-white'
                }`}
                title="Tilt / Rotate Map Perspective"
              >
                <Compass className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setPan({ x: 0, z: 0 });
                  setMapZoom(1);
                  setRotated(false);
                }}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg bg-neutral-900/92 hover:bg-neutral-800 border border-white/10 text-white flex items-center justify-center cursor-pointer"
                title="Reset Map View"
              >
                <LocateFixed className="w-4 h-4" />
              </button>
            </div>
          </div>

          <svg viewBox={viewBoxStr} className="w-full h-full flex-1">
            <g transform={rotated ? 'rotate(-14 0 0)' : undefined}>
              <rect x={-54000} y={-54000} width={108000} height={108000} fill="#0c1218" />

              {/* Hill Plateaus */}
              <ellipse cx={-25200} cy={-25200} rx={11700} ry={9900} fill="#143025" opacity={0.8} />
              <text x={-29700} y={-33300} fill="#34d399" fontSize="840" fontWeight="700" opacity={0.85}>
                NILGIRI GHATS (OOTY)
              </text>

              <ellipse cx={-31200} cy={24600} rx={7200} ry={7800} fill="#143025" opacity={0.75} />
              <text x={-34500} y={33900} fill="#34d399" fontSize="780" fontWeight="700" opacity={0.85}>
                VALPARAI 40-HAIRPIN
              </text>

              <ellipse cx={-6900} cy={18300} rx={5100} ry={3900} fill="#143025" opacity={0.7} />

              {/* Bay of Bengal & Indian Ocean Coastline */}
              <rect x={34500} y={-48000} width={21000} height={96000} fill="#0c2d48" opacity={0.9} />
              <rect x={-48000} y={36300} width={102000} height={21000} fill="#0c2d48" opacity={0.9} />
              <text x={35700} y={-8400} fill="#38bdf8" fontSize="900" fontWeight="700" opacity={0.85}>
                BAY OF BENGAL
              </text>
              <text x={3300} y={38700} fill="#38bdf8" fontSize="900" fontWeight="700" opacity={0.85}>
                INDIAN OCEAN · TRIVENI SANGAM
              </text>

              {/* Cauvery River */}
              <path
                d="M -38400 -2400 Q -12600 -300, 2400 1200 T 34800 -900"
                fill="none"
                stroke="#0284c7"
                strokeWidth="900"
                opacity={0.45}
              />

              {/* 5x5 Divided Tamil Nadu Trunk Highway Grid */}
              {ROAD_NETWORK.verticalX.map((vx) => (
                <g key={`v_${vx}`}>
                  <line
                    x1={vx}
                    y1={ROAD_NETWORK.minZ}
                    x2={vx}
                    y2={ROAD_NETWORK.maxZ}
                    stroke="#334155"
                    strokeWidth="960"
                    strokeLinecap="round"
                  />
                  <line
                    x1={vx}
                    y1={ROAD_NETWORK.minZ}
                    x2={vx}
                    y2={ROAD_NETWORK.maxZ}
                    stroke="#64748b"
                    strokeWidth="90"
                    strokeDasharray="480 480"
                  />
                </g>
              ))}
              {ROAD_NETWORK.horizontalZ.map((hz) => (
                <g key={`h_${hz}`}>
                  <line
                    x1={ROAD_NETWORK.minX}
                    y1={hz}
                    x2={ROAD_NETWORK.maxX}
                    y2={hz}
                    stroke="#334155"
                    strokeWidth="960"
                    strokeLinecap="round"
                  />
                  <line
                    x1={ROAD_NETWORK.minX}
                    y1={hz}
                    x2={ROAD_NETWORK.maxX}
                    y2={hz}
                    stroke="#64748b"
                    strokeWidth="90"
                    strokeDasharray="480 480"
                  />
                </g>
              ))}

              {/* Curved Mountain Hairpin Roads */}
              {CURVED_ROADS.map((seg) => (
                <polyline
                  key={seg.id}
                  points={seg.points.map((p) => `${p.x},${p.z}`).join(' ')}
                  fill="none"
                  stroke="#f59e0b"
                  strokeOpacity={0.55}
                  strokeWidth={Math.max(480, seg.width * 35)}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}

              {/* Planned Active GPS Polyline */}
              {polylinePoints && (
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="480"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Highway Facilities */}
              {HIGHWAY_FACILITIES.map((fac) => {
                const col =
                  fac.type === 'petrol'
                    ? '#f59e0b'
                    : fac.type === 'toll'
                      ? '#38bdf8'
                      : fac.type === 'rail_crossing'
                        ? '#ef4444'
                        : '#a78bfa';
                const tag =
                  fac.type === 'petrol'
                    ? 'F'
                    : fac.type === 'toll'
                      ? 'T'
                      : fac.type === 'rail_crossing'
                        ? 'R'
                        : 'B';
                return (
                  <g key={fac.id} transform={`translate(${fac.x}, ${fac.z})`}>
                    <rect x={-540} y={-540} width={1080} height={1080} rx={240} fill={col} stroke="#0f172a" strokeWidth={120} />
                    <text x={0} y={240} textAnchor="middle" fill="#09090b" fontSize="660" fontWeight="900">
                      {tag}
                    </text>
                  </g>
                );
              })}

              {/* All 23 Tamil Nadu Bus Terminals */}
              {BUS_STOPS.map((stop) => {
                const idxInRoute = activeStopIds.indexOf(stop.id);
                const isStart = idxInRoute === 0;
                const isEnd = idxInRoute === activeStopIds.length - 1 && activeStopIds.length > 1;
                const isOnRoute = idxInRoute >= 0;
                const locked = mode === 'career' && stop.unlockLevel > careerLevel;

                const fill = locked
                  ? '#475569'
                  : isStart
                    ? '#10b981'
                    : isEnd
                      ? '#f59e0b'
                      : isOnRoute
                        ? '#38bdf8'
                        : '#1e293b';

                return (
                  <g
                    key={stop.id}
                    transform={`translate(${stop.x}, ${stop.z})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStopClick(stop.id, stop.unlockLevel);
                    }}
                    className={locked ? 'cursor-not-allowed' : 'cursor-pointer'}
                  >
                    <circle
                      r={isOnRoute ? 900 : 660}
                      fill={fill}
                      stroke={isOnRoute ? '#ffffff' : '#94a3b8'}
                      strokeWidth={isOnRoute ? 210 : 120}
                    />
                    {isOnRoute && (
                      <text
                        x={0}
                        y={260}
                        textAnchor="middle"
                        fill="#09090b"
                        fontSize="720"
                        fontWeight="900"
                      >
                        {idxInRoute + 1}
                      </text>
                    )}
                    <text
                      x={0}
                      y={-1080}
                      textAnchor="middle"
                      fill={locked ? '#64748b' : isOnRoute ? '#ffffff' : '#cbd5e1'}
                      fontSize="840"
                      fontWeight={isOnRoute ? '800' : '600'}
                    >
                      {stop.city}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Right: Tabbed Route Configuration + Pinned Launch Button */}
        <div className="col-span-5 bg-neutral-900 flex flex-col justify-between min-h-0 overflow-hidden p-2 lg:p-3.5 gap-1.5 lg:gap-2">
          {/* Sub-Tab Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-950 border border-white/10 shrink-0">
            {(
              [
                { id: 'route', label: 'Route & Stats' },
                { id: 'env', label: 'Env & Traffic' },
                { id: 'gps', label: `GPS (${routePlan.steps.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setRightTab(t.id)}
                className={`min-h-[30px] lg:min-h-[32px] px-1.5 lg:px-2 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                  rightTab === t.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-neutral-300 hover:bg-white/5'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Active Tab Content */}
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center">
            {rightTab === 'route' && (
              <div className="p-2 lg:p-3.5 rounded-2xl bg-neutral-950/75 border border-white/10 space-y-1.5 lg:space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] lg:text-xs font-bold uppercase tracking-wider text-amber-400">
                    {useCustomTrip ? 'Custom Corridor' : `Schedule ${effectiveRoute.code}`}
                  </span>
                  {(isRouteLocked || isCustomLocked) && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                      <Lock className="w-3 h-3" /> Lvl{' '}
                      {useCustomTrip
                        ? Math.max(originStop.unlockLevel, destStop.unlockLevel)
                        : activePreset.unlockLevel}
                    </span>
                  )}
                </div>

                {!useCustomTrip ? (
                  <div>
                    <h2 className="text-xs lg:text-sm font-black text-white leading-tight truncate">
                      {effectiveRoute.titleEn}
                    </h2>
                    <p className="text-[11px] text-emerald-300 mt-0.5 truncate">{effectiveRoute.titleTa}</p>
                    <p className="hidden lg:block text-xs text-neutral-400 mt-1 line-clamp-2">
                      {effectiveRoute.description}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[9px] uppercase tracking-wider text-neutral-400 mb-0.5">
                          Origin
                        </label>
                        <select
                          value={originId}
                          onChange={(e) => {
                            const nextOrigin = e.target.value;
                            if (nextOrigin === destId) {
                              setDestId(originId);
                            }
                            if (viaId === nextOrigin) {
                              setViaId('');
                            }
                            setOriginId(nextOrigin);
                            setGpsPage(0);
                          }}
                          className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-neutral-900 border border-white/15 text-[11px] text-white"
                        >
                          {BUS_STOPS.map((s) => (
                            <option
                              key={s.id}
                              value={s.id}
                              disabled={s.id === destId || (mode === 'career' && s.unlockLevel > careerLevel)}
                            >
                              {s.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[9px] uppercase tracking-wider text-neutral-400 mb-0.5">
                          Destination
                        </label>
                        <select
                          value={destId}
                          onChange={(e) => {
                            const nextDest = e.target.value;
                            if (nextDest === originId) {
                              setOriginId(destId);
                            }
                            if (viaId === nextDest) {
                              setViaId('');
                            }
                            setDestId(nextDest);
                            setGpsPage(0);
                          }}
                          className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-neutral-900 border border-white/15 text-[11px] text-white"
                        >
                          {BUS_STOPS.map((s) => (
                            <option
                              key={s.id}
                              value={s.id}
                              disabled={s.id === originId || (mode === 'career' && s.unlockLevel > careerLevel)}
                            >
                              {s.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase tracking-wider text-neutral-400 mb-0.5">
                        Via Stop (Optional)
                      </label>
                      <select
                        value={viaId}
                        onChange={(e) => {
                          setViaId(e.target.value);
                          setGpsPage(0);
                        }}
                        className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-neutral-900 border border-white/15 text-[11px] text-white"
                      >
                        <option value="">Direct Shortest Highway Route</option>
                        {BUS_STOPS.filter((s) => s.id !== originId && s.id !== destId).map((s) => (
                          <option
                            key={s.id}
                            value={s.id}
                            disabled={mode === 'career' && s.unlockLevel > careerLevel}
                          >
                            Via {s.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Trip Telemetry Preview */}
                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-center">
                  <div className="p-1.5 rounded-xl bg-white/5">
                    <div className="text-[9px] sm:text-[10px] text-neutral-400 flex items-center justify-center gap-1">
                      <Navigation className="w-3 h-3 text-emerald-400" /> Dist
                    </div>
                    <div className="text-xs font-black font-mono tabular-nums mt-0.5">
                      {(routePlan.totalDistanceMeters / 1000).toFixed(1)} km
                    </div>
                  </div>
                  <div className="p-1.5 rounded-xl bg-white/5">
                    <div className="text-[9px] sm:text-[10px] text-neutral-400 flex items-center justify-center gap-1">
                      <Clock className="w-3 h-3 text-amber-400" /> ETA
                    </div>
                    <div className="text-xs font-black font-mono tabular-nums mt-0.5">
                      {routePlan.estimatedSeconds >= 3600
                        ? `${Math.floor(routePlan.estimatedSeconds / 3600)}h ${Math.floor((routePlan.estimatedSeconds % 3600) / 60)}m`
                        : `${Math.floor(routePlan.estimatedSeconds / 60)}m ${routePlan.estimatedSeconds % 60}s`}
                    </div>
                  </div>
                  <div className="p-1.5 rounded-xl bg-white/5">
                    <div className="text-[9px] sm:text-[10px] text-neutral-400 flex items-center justify-center gap-1">
                      <Flag className="w-3 h-3 text-sky-400" /> Payout
                    </div>
                    <div className="text-xs font-black font-mono text-emerald-400 tabular-nums mt-0.5">
                      {mode === 'career' ? `₹${effectiveRoute.baseReward}` : 'Free'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {rightTab === 'env' && (
              <div className="p-2 lg:p-3.5 rounded-2xl bg-neutral-950/75 border border-white/10 space-y-1.5 lg:space-y-2.5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                    Departure Time
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {TIME_OF_DAY_PRESETS.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTimeOfDay(t.id)}
                        className={`min-h-[34px] flex items-center justify-center gap-1 py-1 px-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                          timeOfDay === t.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {t.id === 'sunrise' ? (
                          <Sunrise className="w-3.5 h-3.5 text-orange-300" />
                        ) : t.id === 'day' ? (
                          <Sun className="w-3.5 h-3.5 text-amber-300" />
                        ) : t.id === 'afternoon' ? (
                          <Sun className="w-3.5 h-3.5 text-yellow-200" />
                        ) : t.id === 'sunset' ? (
                          <Sunset className="w-3.5 h-3.5 text-orange-400" />
                        ) : t.id === 'night' ? (
                          <Moon className="w-3.5 h-3.5 text-sky-300" />
                        ) : (
                          <Moon className="w-3.5 h-3.5 text-indigo-300" />
                        )}
                        <span className="capitalize">{t.id}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                    Tamil Nadu Weather
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {WEATHER_PRESETS.map((w) => (
                      <button
                        key={w.id}
                        onClick={() => setWeather(w.id)}
                        className={`min-h-[34px] flex items-center justify-center gap-1 py-1 px-1 rounded-xl text-[10px] sm:text-[11px] font-bold border transition-all cursor-pointer ${
                          weather === w.id
                            ? 'bg-sky-500/20 border-sky-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {renderWeatherIcon(w.id)}
                        <span className="truncate">{w.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                    Road Traffic Density
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {([
                      { id: 'off', label: 'Off' },
                      { id: 'light', label: 'Light' },
                      { id: 'normal', label: 'Normal' },
                      { id: 'heavy', label: 'Heavy' },
                      { id: 'rush', label: 'Rush' },
                    ] as { id: TrafficDensity; label: string }[]).map((td) => (
                      <button
                        key={td.id}
                        onClick={() => setTrafficDensity(td.id)}
                        className={`min-h-[34px] py-1 px-1 rounded-xl text-[10px] sm:text-[11px] font-bold border transition-all cursor-pointer ${
                          trafficDensity === td.id
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {td.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {rightTab === 'gps' && (
              <div className="p-2 lg:p-3.5 rounded-2xl bg-neutral-950/75 border border-white/10 flex flex-col justify-between gap-1.5 lg:gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Turn-by-Turn Guidance
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      disabled={safeGpsPage === 0}
                      onClick={() => setGpsPage((p) => Math.max(0, p - 1))}
                      className="min-h-[26px] min-w-[26px] rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono text-neutral-400 tabular-nums px-1">
                      {safeGpsPage + 1}/{totalGpsPages}
                    </span>
                    <button
                      disabled={safeGpsPage >= totalGpsPages - 1}
                      onClick={() => setGpsPage((p) => Math.min(totalGpsPages - 1, p + 1))}
                      className="min-h-[26px] min-w-[26px] rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 lg:space-y-1.5">
                  {visibleSteps.map((step, i) => (
                    <div
                      key={`${step.roadName}_${safeGpsPage}_${i}`}
                      className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 lg:px-2.5 lg:py-1.5 rounded-lg bg-white/5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {step.maneuver === 'left' ? (
                          <CornerUpLeft className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : step.maneuver === 'right' ? (
                          <CornerUpRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : step.maneuver === 'uturn' ? (
                          <RotateCcw className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        ) : step.maneuver === 'arrive' ? (
                          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <ArrowUp className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
                        )}
                        <span className="text-neutral-200 truncate">{step.instruction}</span>
                      </div>
                      <span className="text-[10px] font-mono text-neutral-400 shrink-0 tabular-nums">
                        {step.distanceMeters >= 1000
                          ? `${(step.distanceMeters / 1000).toFixed(1)}km`
                          : `${step.distanceMeters}m`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pinned Launch Drive Button */}
          <button
            disabled={isRouteLocked || isCustomLocked}
            onClick={() => onLaunchDrive(effectiveRoute, timeOfDay, weather, trafficDensity)}
            className={`w-full min-h-[38px] lg:min-h-[48px] py-2 lg:py-2.5 px-3 lg:px-4 rounded-xl lg:rounded-2xl font-black text-xs lg:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all shrink-0 ${
              isRouteLocked || isCustomLocked
                ? 'bg-neutral-800 text-neutral-500 border border-white/10 cursor-not-allowed'
                : 'bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white border border-emerald-300/40 cursor-pointer'
            }`}
          >
            {isRouteLocked || isCustomLocked ? (
              <>
                <Lock className="w-4 h-4" />
                Increase Driver Level to Unlock
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                Start Engine &amp; Drive Route
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
