import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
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
  HIGHWAY_CORRIDORS,
  HIGHWAY_FACILITIES,
  ROAD_NETWORK,
  ROUTES,
  RouteDefinition,
  TIME_OF_DAY_PRESETS,
  TimeOfDayId,
  WEATHER_PRESETS,
  WeatherId,
  getCorridorSamples,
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

  // Pan, zoom, & compass rotation state (centered across statewide Tamil Nadu)
  const [mapZoom, setMapZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; z: number }>({ x: 120000, z: 42000 });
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

  const baseW = 470000 / mapZoom;
  const baseH = 690000 / mapZoom;
  const viewBoxStr = `${pan.x - baseW / 2} ${pan.z - baseH / 2} ${baseW} ${baseH}`;
  const symScale = Math.max(0.14, 1 / Math.pow(mapZoom, 0.72));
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
    if (wId === 'thunderstorm') return <CloudLightning className="w-3.5 h-3.5 text-amber-300" />;
    return <CloudRain className="w-3.5 h-3.5 text-blue-400" />;
  };

  const hasHill = stopSequence.some((s) => s.environment === 'hill') || routePlan.steps.some((st) => st.roadCategory === 'ghat_mountain');
  const hasCoastal = stopSequence.some((s) => s.environment === 'coastal');
  const hasVillage = stopSequence.some((s) => s.environment === 'village') || routePlan.steps.some((st) => st.roadCategory === 'village');
  const hasBypass = routePlan.steps.some((st) => st.roadCategory === 'bypass');
  const hasCity = stopSequence.some((s) => s.environment === 'city');
  const roadTypeLabel = hasHill
    ? 'Mountain Ghat Hairpins · No Overtake'
    : hasCoastal
      ? 'Coastal Express Corridor'
      : hasVillage && routePlan.totalDistanceMeters < 180000
        ? 'Highway & Rural Village Connector'
        : hasBypass
          ? 'Expressway & Ring Bypass'
          : hasCity && routePlan.totalDistanceMeters < 22000
            ? 'Urban City Corridor'
            : 'Multi-Lane National Highway';
  const difficultyLabel =
    hasHill || routePlan.totalDistanceMeters >= 150000
      ? 'Challenging'
      : routePlan.totalDistanceMeters >= 55000 || effectiveRoute.unlockLevel >= 2
        ? 'Moderate'
        : 'Standard';

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-[#101114] text-[#F5F3ED] flex flex-col overflow-hidden select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Compact Non-Scrolling Header */}
      <header className="flex items-center justify-between gap-1.5 lg:gap-2 px-2.5 lg:px-4 py-1.5 lg:py-2 border-b border-[#C8A45B]/20 bg-[#191A1F] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[34px] lg:min-h-[42px] inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1 rounded-xl bg-[#222329] hover:bg-[#2c2e36] border border-[#C8A45B]/25 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#C8A45B]" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-base lg:text-xl tracking-wide leading-none flex items-center gap-1.5 truncate">
              <Compass className="w-4 h-4 text-[#C8A45B] shrink-0" />
              <span className="truncate">
                <span className="hidden md:inline">Tamil Nadu </span>Map &amp; Route<span className="hidden lg:inline"> Planner</span>
              </span>
            </h1>
            <p className="hidden lg:block text-[11px] text-[#A6A6A6] truncate">
              {mode === 'career'
                ? `Career Mode (Lvl ${careerLevel}) · Drag map to pan, scroll/tap zoom, click terminals`
                : `Free Mode · All ${BUS_STOPS.length} Tamil Nadu hubs & ${HIGHWAY_CORRIDORS.length} intercity highways unlocked`}
            </p>
          </div>
        </div>

        {/* Mode Switcher + Preset vs Custom Selector */}
        <div className="flex items-center gap-1 lg:gap-1.5 shrink-0 min-w-0">
          {onChangeMode && (
            <div className="flex items-center p-0.5 lg:p-1 rounded-xl bg-[#0b0e14] border border-white/10">
              <button
                onClick={() => onChangeMode('career')}
                className={`min-h-[30px] lg:min-h-[32px] px-2 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  mode === 'career' ? 'bg-amber-500 text-[#0b0e14] font-black' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                Career
              </button>
              <button
                onClick={() => onChangeMode('free')}
                className={`min-h-[30px] lg:min-h-[32px] px-2 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  mode === 'free' ? 'bg-amber-500 text-[#0b0e14] font-black' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                Free
              </button>
            </div>
          )}

          <div className="flex items-center p-0.5 lg:p-1 rounded-xl bg-[#0b0e14] border border-white/10">
            <button
              onClick={() => {
                setUseCustomTrip(false);
                setGpsPage(0);
              }}
              className={`min-h-[30px] lg:min-h-[32px] px-2 lg:px-2.5 py-0.5 lg:py-1 rounded-lg text-[10px] lg:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                !useCustomTrip ? 'bg-amber-500 text-[#0b0e14] font-black' : 'text-slate-300 hover:bg-white/5'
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
                useCustomTrip ? 'bg-amber-500 text-[#0b0e14] font-black' : 'text-slate-300 hover:bg-white/5'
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
              className="min-h-[34px] lg:min-h-[38px] max-w-[125px] sm:max-w-[170px] lg:max-w-[260px] px-2 lg:px-2.5 py-1 rounded-xl bg-[#0b0e14] border border-white/15 text-[11px] lg:text-xs font-bold text-white"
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
        {/* Left: Interactive Pan/Zoom/Rotate Statewide Tamil Nadu Map */}
        <div
          className="col-span-7 relative bg-[#090d14] flex flex-col min-h-0 border-r border-white/10 touch-none overflow-hidden"
          onWheel={(e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.2 : 0.84;
            setMapZoom((z) => Math.max(0.85, Math.min(90, Number((z * factor).toFixed(2)))));
          }}
          onPointerDown={(e) => {
            dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.lastX;
            const dy = e.clientY - dragRef.current.lastY;
            dragRef.current.lastX = e.clientX;
            dragRef.current.lastY = e.clientY;
            const scale = 680 / mapZoom;
            setPan((prev) => ({
              x: Math.max(-95000, Math.min(365000, prev.x - dx * scale)),
              z: Math.max(-305000, Math.min(405000, prev.z - dy * scale)),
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
            <div className="hidden md:flex px-2.5 py-1 rounded-xl hud-panel text-[11px] text-slate-300 items-center gap-3 pointer-events-auto">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> Route
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-amber-400" /> Ghats
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-400" /> Bypass
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-lime-400" /> Village
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-400" /> Coast
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-rose-500" /> Cam
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-orange-500" /> Work
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-yellow-400" /> School
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-emerald-500" /> Hosp
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-sky-500" /> Flood
              </span>
            </div>

            <div className="flex items-center gap-1 pointer-events-auto ml-auto">
              <button
                onClick={() => setMapZoom((z) => Math.min(90, Number((z * 1.4).toFixed(2))))}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg hud-panel hover:border-amber-400/40 text-white flex items-center justify-center cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMapZoom((z) => Math.max(0.85, Number((z / 1.4).toFixed(2))))}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg hud-panel hover:border-amber-400/40 text-white flex items-center justify-center cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setRotated((r) => !r)}
                className={`min-h-[36px] min-w-[36px] p-1.5 rounded-lg border flex items-center justify-center cursor-pointer ${
                  rotated
                    ? 'bg-amber-500 border-amber-300 text-[#0b0e14]'
                    : 'hud-panel hover:border-amber-400/40 text-white'
                }`}
                title="Tilt / Rotate Map Perspective"
              >
                <Compass className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setPan({ x: 120000, z: 42000 });
                  setMapZoom(1);
                  setRotated(false);
                }}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg hud-panel hover:border-amber-400/40 text-white flex items-center justify-center cursor-pointer"
                title="Reset Statewide Map View"
              >
                <LocateFixed className="w-4 h-4" />
              </button>
            </div>
          </div>

          <svg viewBox={viewBoxStr} className="w-full h-full flex-1">
            <g transform={rotated ? 'rotate(-14 120000 42000)' : undefined}>
              <rect x={-220000} y={-440000} width={880000} height={1040000} fill="#0c1218" />

              {/* Arabian Sea / Kerala Western Border Shelf */}
              <path
                d="M -220000 -440000 L -48000 -440000 L -56000 -100000 L -68000 45000 L -58000 180000 L 12000 285000 L 95000 375000 L -220000 440000 Z"
                fill="#0b2236"
                opacity={0.75}
              />

              {/* Bay of Bengal & Indian Ocean Coastline */}
              <path
                d="M 308000 -440000 L 580000 -440000 L 580000 560000 L 82000 560000 L 105000 356000 L 165000 308000 L 218000 218000 L 245000 135000 L 274000 45000 L 288000 -120000 L 308000 -255000 Z"
                fill="#0c2d48"
                opacity={0.92}
              />
              <text x={312000} y={-75000} fill="#38bdf8" fontSize={7500 * symScale} fontWeight="700" opacity={0.85}>
                BAY OF BENGAL
              </text>
              <text x={115000} y={386000} fill="#38bdf8" fontSize={7000 * symScale} fontWeight="700" opacity={0.85}>
                INDIAN OCEAN · KANYAKUMARI
              </text>

              {/* Hill Plateaus */}
              <ellipse cx={-35000} cy={-56000} rx={21000} ry={17000} fill="#143025" opacity={0.85} />
              <text x={-48000} y={-74000} fill="#34d399" fontSize={5400 * symScale} fontWeight="700" opacity={0.9}>
                NILGIRI GHATS
              </text>

              <ellipse cx={-36000} cy={52000} rx={16000} ry={14000} fill="#143025" opacity={0.8} />
              <text x={-48000} y={69000} fill="#34d399" fontSize={5200 * symScale} fontWeight="700" opacity={0.85}>
                VALPARAI 40-HAIRPIN
              </text>

              <ellipse cx={64000} cy={126000} rx={24000} ry={14000} fill="#143025" opacity={0.75} />
              <text x={45000} y={145000} fill="#34d399" fontSize={5000 * symScale} fontWeight="700" opacity={0.82}>
                PALANI HILLS
              </text>

              {/* Cauvery River Basin */}
              <path
                d="M 75000 -92000 Q 82000 -38000, 118000 18000 T 274000 45000"
                fill="none"
                stroke="#0284c7"
                strokeWidth={Math.max(900, 2600 * symScale)}
                opacity={0.45}
              />

              {/* Inner Coimbatore 5x5 Trunk Highway Grid */}
              {ROAD_NETWORK.verticalX.map((vx) => (
                <line
                  key={`v_${vx}`}
                  x1={vx}
                  y1={ROAD_NETWORK.gridMinZ}
                  x2={vx}
                  y2={ROAD_NETWORK.gridMaxZ}
                  stroke="#334155"
                  strokeWidth={Math.max(450, 1100 * symScale)}
                  strokeLinecap="round"
                />
              ))}
              {ROAD_NETWORK.horizontalZ.map((hz) => (
                <line
                  key={`h_${hz}`}
                  x1={ROAD_NETWORK.gridMinX}
                  y1={hz}
                  x2={ROAD_NETWORK.gridMaxX}
                  y2={hz}
                  stroke="#334155"
                  strokeWidth={Math.max(450, 1100 * symScale)}
                  strokeLinecap="round"
                />
              ))}

              {/* Statewide Multi-Lane Highway Corridors (Catmull-Rom) */}
              {HIGHWAY_CORRIDORS.map((cor) => {
                const samples = getCorridorSamples(cor.id);
                if (samples.length < 2) return null;
                const pts = samples
                  .filter((_, idx) => idx % 3 === 0 || idx === samples.length - 1)
                  .map((p) => `${Math.round(p.x)},${Math.round(p.z)}`)
                  .join(' ');
                const mid = samples[Math.floor(samples.length * 0.5)];
                const baseStroke = cor.lanes === 6 ? 2800 : cor.lanes === 4 ? 2200 : 1600;
                const roadBaseCol =
                  cor.roadCategory === 'ghat_mountain'
                    ? '#92400e'
                    : cor.roadCategory === 'bypass'
                      ? '#134e4a'
                      : cor.roadCategory === 'industrial'
                        ? '#312e81'
                        : cor.roadCategory === 'village'
                          ? '#3f3f46'
                          : '#334155';
                const centerStripeCol =
                  cor.roadCategory === 'nh_expressway'
                    ? '#f59e0b'
                    : cor.roadCategory === 'bypass'
                      ? '#2dd4bf'
                      : cor.roadCategory === 'industrial'
                        ? '#818cf8'
                        : cor.roadCategory === 'village'
                          ? '#a3e635'
                          : '#64748b';
                return (
                  <g key={cor.id}>
                    <polyline
                      points={pts}
                      fill="none"
                      stroke={roadBaseCol}
                      strokeWidth={Math.max(cor.width * 1.4, baseStroke * symScale)}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {(cor.divided || cor.roadCategory === 'village' || cor.roadCategory === 'industrial') && (
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={centerStripeCol}
                        strokeOpacity={0.7}
                        strokeWidth={Math.max(120, 460 * symScale)}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {cor.roadCategory === 'ghat_mountain' && (
                      <polyline
                        points={pts}
                        fill="none"
                        stroke="#fbbf24"
                        strokeOpacity={0.7}
                        strokeWidth={Math.max(120, 420 * symScale)}
                        strokeDasharray={`${1600 * symScale} ${1200 * symScale}`}
                        strokeLinecap="round"
                      />
                    )}
                    {mid && (
                      <text
                        x={mid.x}
                        y={mid.z - 2200 * symScale}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize={3800 * symScale}
                        fontWeight="800"
                        opacity={0.85}
                      >
                        {cor.highwayCode}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Curved Local Bypass Hairpins */}
              {CURVED_ROADS.map((seg) => (
                <polyline
                  key={seg.id}
                  points={seg.points.map((p) => `${p.x},${p.z}`).join(' ')}
                  fill="none"
                  stroke="#f59e0b"
                  strokeOpacity={0.55}
                  strokeWidth={Math.max(420, 1200 * symScale)}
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
                  strokeWidth={Math.max(550, 2600 * symScale)}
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
                        : fac.type === 'speed_camera'
                          ? '#f43f5e'
                          : fac.type === 'construction'
                            ? '#f97316'
                            : fac.type === 'school_zone'
                              ? '#eab308'
                              : fac.type === 'hospital'
                                ? '#10b981'
                                : fac.type === 'flood_zone'
                                  ? '#0284c7'
                                  : '#a78bfa';
                const tag =
                  fac.type === 'petrol'
                    ? 'F'
                    : fac.type === 'toll'
                      ? 'T'
                      : fac.type === 'rail_crossing'
                        ? 'R'
                        : fac.type === 'speed_camera'
                          ? 'C'
                          : fac.type === 'construction'
                            ? 'W'
                            : fac.type === 'school_zone'
                              ? 'S'
                              : fac.type === 'hospital'
                                ? 'H'
                                : fac.type === 'flood_zone'
                                  ? 'FL'
                                  : 'B';
                const sz = 2800 * symScale;
                return (
                  <g key={fac.id} transform={`translate(${fac.x}, ${fac.z})`}>
                    <rect
                      x={-sz}
                      y={-sz}
                      width={sz * 2}
                      height={sz * 2}
                      rx={sz * 0.45}
                      fill={col}
                      stroke="#0f172a"
                      strokeWidth={sz * 0.22}
                    />
                    <text
                      x={0}
                      y={sz * 0.42}
                      textAnchor="middle"
                      fill="#09090b"
                      fontSize={sz * 1.25}
                      fontWeight="900"
                    >
                      {tag}
                    </text>
                  </g>
                );
              })}

              {/* All Tamil Nadu Bus Terminals */}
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
                const r = (isOnRoute ? 5200 : 3400) * symScale;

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
                      r={r}
                      fill={fill}
                      stroke={isOnRoute ? '#ffffff' : '#94a3b8'}
                      strokeWidth={(isOnRoute ? 1150 : 650) * symScale}
                    />
                    {isOnRoute && (
                      <text
                        x={0}
                        y={1600 * symScale}
                        textAnchor="middle"
                        fill="#09090b"
                        fontSize={4400 * symScale}
                        fontWeight="900"
                      >
                        {idxInRoute + 1}
                      </text>
                    )}
                    <text
                      x={0}
                      y={-r - 1800 * symScale}
                      textAnchor="middle"
                      fill={locked ? '#64748b' : isOnRoute ? '#ffffff' : '#cbd5e1'}
                      fontSize={(isOnRoute ? 5600 : 4400) * symScale}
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
        <div className="col-span-5 bg-[#191A1F] border-l border-[#C8A45B]/15 flex flex-col justify-between min-h-0 overflow-hidden p-2 lg:p-3.5 gap-1.5 lg:gap-2">
          {/* Sub-Tab Selector */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0b0e14] border border-[#C8A45B]/20 shrink-0">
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
                    ? 'sim-btn-amber font-black'
                    : 'text-[#A6A6A6] hover:bg-[#222329] hover:text-[#F5F3ED]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Active Tab Content */}
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center">
            {rightTab === 'route' && (
              <div className="p-2 lg:p-3.5 rounded-2xl sim-card space-y-1.5 lg:space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] lg:text-xs font-bold uppercase tracking-wider text-amber-400 truncate">
                    {useCustomTrip ? 'Custom Corridor' : `Schedule ${effectiveRoute.code}`} · {roadTypeLabel}
                  </span>
                  {(isRouteLocked || isCustomLocked) ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 shrink-0">
                      <Lock className="w-3 h-3" /> Lvl{' '}
                      {useCustomTrip
                        ? Math.max(originStop.unlockLevel, destStop.unlockLevel)
                        : activePreset.unlockLevel}
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-mono font-bold shrink-0 ${
                        difficultyLabel === 'Challenging'
                          ? 'text-orange-400'
                          : difficultyLabel === 'Moderate'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {difficultyLabel}
                    </span>
                  )}
                </div>

                {!useCustomTrip ? (
                  <div>
                    <h2 className="text-xs lg:text-sm font-black text-white leading-tight truncate">
                      {effectiveRoute.titleEn}
                    </h2>
                    <p className="text-[11px] text-amber-300/90 mt-0.5 truncate">{effectiveRoute.titleTa}</p>
                    <p className="hidden lg:block text-xs text-slate-400 mt-1 line-clamp-2">
                      {effectiveRoute.description}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">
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
                          className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-[#0b0e14] border border-white/15 text-[11px] text-white"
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
                        <label className="block text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">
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
                          className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-[#0b0e14] border border-white/15 text-[11px] text-white"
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
                      <label className="block text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">
                        Via Stop (Optional)
                      </label>
                      <select
                        value={viaId}
                        onChange={(e) => {
                          setViaId(e.target.value);
                          setGpsPage(0);
                        }}
                        className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-[#0b0e14] border border-white/15 text-[11px] text-white"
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

                {/* Trip Telemetry Preview + Stop Strip */}
                <div className="pt-1.5 border-t border-white/10 space-y-1.5">
                  <div className="text-[10px] text-slate-300 truncate">
                    <span className="text-slate-400 mr-1">Stops:</span>
                    {stopSequence.map((s) => s.city).join(' ➔ ')}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="p-1.5 rounded-xl bg-white/5 border border-white/8">
                      <div className="text-[9px] sm:text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Navigation className="w-3 h-3 text-emerald-400" /> Dist
                      </div>
                      <div className="text-xs font-black font-mono tabular-nums mt-0.5">
                        {(routePlan.totalDistanceMeters / 1000).toFixed(1)} km
                      </div>
                    </div>
                    <div className="p-1.5 rounded-xl bg-white/5 border border-white/8">
                      <div className="text-[9px] sm:text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Clock className="w-3 h-3 text-amber-400" /> ETA
                      </div>
                      <div className="text-xs font-black font-mono tabular-nums mt-0.5">
                        {routePlan.estimatedSeconds >= 3600
                          ? `${Math.floor(routePlan.estimatedSeconds / 3600)}h ${Math.floor((routePlan.estimatedSeconds % 3600) / 60)}m`
                          : `${Math.floor(routePlan.estimatedSeconds / 60)}m ${routePlan.estimatedSeconds % 60}s`}
                      </div>
                    </div>
                    <div className="p-1.5 rounded-xl bg-white/5 border border-white/8">
                      <div className="text-[9px] sm:text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Flag className="w-3 h-3 text-amber-400" /> Payout
                      </div>
                      <div className="text-xs font-black font-mono text-emerald-400 tabular-nums mt-0.5">
                        {mode === 'career' ? `₹${effectiveRoute.baseReward}` : 'Free'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {rightTab === 'env' && (
              <div className="p-2 lg:p-3.5 rounded-2xl sim-card space-y-1.5 lg:space-y-2.5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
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
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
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
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Tamil Nadu Weather
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {WEATHER_PRESETS.map((w) => (
                      <button
                        key={w.id}
                        onClick={() => setWeather(w.id)}
                        className={`min-h-[34px] flex items-center justify-center gap-1 py-1 px-1 rounded-xl text-[10px] sm:text-[11px] font-bold border transition-all cursor-pointer ${
                          weather === w.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {renderWeatherIcon(w.id)}
                        <span className="truncate">{w.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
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
                            ? 'bg-amber-500 border-amber-300 text-[#0b0e14] font-black'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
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
              <div className="p-2 lg:p-3.5 rounded-2xl sim-card flex flex-col justify-between gap-1.5 lg:gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums px-1">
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
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : (
                          <ArrowUp className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        )}
                        <span className="text-slate-200 truncate">{step.instruction}</span>
                        {step.noOvertaking && (
                          <span className="px-1 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[9px] font-bold text-amber-300 shrink-0">
                            GHAT
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">
                        {step.highwayCode} · {step.distanceMeters >= 1000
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
            className={`w-full min-h-[38px] lg:min-h-[48px] py-2 lg:py-2.5 px-3 lg:px-4 rounded-xl lg:rounded-2xl font-black text-xs lg:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shrink-0 ${
              isRouteLocked || isCustomLocked
                ? 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                : 'sim-btn-amber cursor-pointer'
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
