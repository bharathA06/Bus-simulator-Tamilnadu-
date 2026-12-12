import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  Bus,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Compass,
  Eye,
  Fuel,
  Gauge,
  Lock,
  Map,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  Power,
  RotateCcw,
  RotateCw,
  Route,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Target,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { BUS_LIVERIES, BUS_STOPS, ROUTES, TimeOfDayId, WeatherId } from '../game/constants';
import { DailyMissionMetric, getMissionDef, syncDailyMissionsState } from '../game/dailyMissions';
import {
  ACHIEVEMENTS,
  BUS_SHOP_SPECS,
  GameMode,
  PlayerProgress,
  createDefaultVehicleCondition,
  getCareerLevel,
  getEffectiveBusCustomization,
} from '../game/gameStore';
import { DepotTabId } from './BusDepotScreen';
import { BusCoachArtwork } from './BusCoachArtwork';
import { DailyMissionsPanel } from './DailyMissionsPanel';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  progress: PlayerProgress;
  previewBusId?: string;
  isMuted: boolean;
  onToggleMute: () => void;
  onSelectMode: (mode: GameMode) => void;
  onContinueJourney?: () => void;
  onNewGame: (preserveSettings: boolean) => void;
  onPreviewBusChange?: (busId: string) => void;
  onEquipBus?: (busId: string) => void;
  onShowcaseOrbitDrag?: (dxNorm: number, dyNorm: number, zoomDelta?: number) => void;
  onShowcaseViewModeChange?: (mode: 'exterior' | 'interior') => void;
  onToggleShowcaseRotate?: (enabled: boolean) => void;
  onOpenMapPlanner: (focus: 'map' | 'route') => void;
  onOpenGarage: () => void;
  onOpenShop: () => void;
  onOpenDepot: (initialTab?: DepotTabId) => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onClaimDailyMission: (missionId: DailyMissionMetric) => void;
  onClaimDailySweep: () => void;
  onChangeAtmosphere?: (timeOfDay: TimeOfDayId, weather: WeatherId) => void;
  onExitApp: () => void;
}

type AtmosphereChoice = 'day' | 'night' | 'rain' | 'fog';

export function MainMenu({
  progress,
  previewBusId,
  isMuted,
  onToggleMute,
  onSelectMode,
  onContinueJourney,
  onNewGame,
  onPreviewBusChange,
  onEquipBus,
  onShowcaseOrbitDrag,
  onShowcaseViewModeChange,
  onToggleShowcaseRotate,
  onOpenMapPlanner,
  onOpenGarage,
  onOpenShop,
  onOpenDepot,
  onOpenMultiplayer,
  onOpenSettings,
  onClaimDailyMission,
  onClaimDailySweep,
  onChangeAtmosphere,
  onExitApp,
}: MainMenuProps) {
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' ? !!document.fullscreenElement : false
  );
  const [rightTab, setRightTab] = useState<'profile' | 'quick' | 'missions'>('profile');
  const [profileOpen, setProfileOpen] = useState(false);
  const [newGameConfirmOpen, setNewGameConfirmOpen] = useState(false);
  const [preserveSettingsOnReset, setPreserveSettingsOnReset] = useState(true);
  const [viewMode, setViewMode] = useState<'exterior' | 'interior'>('exterior');
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [activeAtmosphere, setActiveAtmosphere] = useState<AtmosphereChoice>(() => {
    if (progress.settings.preferredWeather === 'rain' || progress.settings.preferredWeather === 'thunderstorm') {
      return 'rain';
    }
    if (progress.settings.preferredWeather === 'fog') return 'fog';
    if (progress.settings.preferredTimeOfDay === 'night') return 'night';
    return 'day';
  });

  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const activeBusId = previewBusId || progress.selectedBusId;
  const showcaseIndex = Math.max(
    0,
    BUS_LIVERIES.findIndex((b) => b.id === activeBusId)
  );
  const showcaseLivery = BUS_LIVERIES[showcaseIndex] || BUS_LIVERIES[0];
  const showcaseSpec =
    BUS_SHOP_SPECS.find((s) => s.liveryId === showcaseLivery.id) || BUS_SHOP_SPECS[0];
  const showcaseCustom = getEffectiveBusCustomization(progress, showcaseLivery.id);

  const equippedLivery =
    BUS_LIVERIES.find((b) => b.id === progress.selectedBusId) || BUS_LIVERIES[0];
  const equippedSpec =
    BUS_SHOP_SPECS.find((s) => s.liveryId === equippedLivery.id) || BUS_SHOP_SPECS[0];

  const isOwnedShowcase = progress.ownedBusIds.includes(showcaseLivery.id);
  const isEquippedShowcase = progress.selectedBusId === showcaseLivery.id;

  const levelInfo = getCareerLevel(progress.xp);
  const xpPct = Math.min(100, Math.round((levelInfo.currentLevelXp / levelInfo.nextLevelXp) * 100));
  const vehicleCondition =
    progress.vehicleCondition || createDefaultVehicleCondition(progress.vehicleHealthPct);
  const driverStats = progress.driverStats || {
    totalCrashes: 0,
    cleanTrips: 0,
    safetyScore: 100,
  };
  const crashHistory = progress.crashHistory || [];
  const hasSavedProgress =
    progress.completedRoutesCount > 0 ||
    progress.totalKmDriven > 0.1 ||
    progress.tripLogs.length > 0 ||
    Boolean(progress.lastRouteId);
  const lastRoute =
    (progress.lastRouteId && ROUTES.find((r) => r.id === progress.lastRouteId)) || ROUTES[0];

  const syncedDaily = syncDailyMissionsState(progress.dailyMissions);
  const dailyDoneCount = syncedDaily.missions.filter(
    (m) => m.progress >= getMissionDef(m.id).target
  ).length;
  const totalCompletedMissions = progress.completedRoutesCount + dailyDoneCount;

  const latestAchievement = (() => {
    for (let i = progress.unlockedAchievements.length - 1; i >= 0; i--) {
      const found = ACHIEVEMENTS.find((a) => a.id === progress.unlockedAchievements[i]);
      if (found) return found;
    }
    return null;
  })();

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen restriction inside embedded iframes
    }
  };

  const handleAtmospherePick = (choice: AtmosphereChoice) => {
    setActiveAtmosphere(choice);
    if (!onChangeAtmosphere) return;
    if (choice === 'day') onChangeAtmosphere('day', 'sunny');
    else if (choice === 'night') onChangeAtmosphere('night', 'sunny');
    else if (choice === 'rain') onChangeAtmosphere('sunset', 'rain');
    else onChangeAtmosphere('sunset', 'fog');
  };

  const handleCycleBus = (delta: number) => {
    const nextIdx = (showcaseIndex + delta + BUS_LIVERIES.length) % BUS_LIVERIES.length;
    const nextBus = BUS_LIVERIES[nextIdx];
    if (nextBus && onPreviewBusChange) {
      onPreviewBusChange(nextBus.id);
    }
  };

  const handleSetViewMode = (mode: 'exterior' | 'interior') => {
    setViewMode(mode);
    if (mode === 'interior' && isAutoRotating) {
      setIsAutoRotating(false);
      onToggleShowcaseRotate?.(false);
    }
    onShowcaseViewModeChange?.(mode);
  };

  const handleToggleRotate = () => {
    const next = !isAutoRotating;
    setIsAutoRotating(next);
    if (next && viewMode === 'interior') {
      setViewMode('exterior');
    }
    onToggleShowcaseRotate?.(next);
  };

  const handleOrbitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleOrbitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || !onShowcaseOrbitDrag) return;
    const dx = (e.clientX - dragRef.current.x) / Math.max(320, window.innerWidth * 0.5);
    const dy = (e.clientY - dragRef.current.y) / Math.max(240, window.innerHeight * 0.5);
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    onShowcaseOrbitDrag(dx, dy, 0);
  };

  const handleOrbitPointerUp = () => {
    dragRef.current.active = false;
  };

  const handleOrbitWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    onShowcaseOrbitDrag?.(0, 0, Math.sign(e.deltaY) * 0.65);
  };

  // Career Profit Bars for SVG Analytics Chart
  const recentTrips = progress.tripLogs.slice(0, 6).reverse();
  const maxAbsProfit = Math.max(500, ...recentTrips.map((t) => Math.abs(t.netProfit)));
  const safetyDashOffset = 176 - (176 * Math.max(0, Math.min(100, driverStats.safetyScore))) / 100;

  const secondaryMenuItems = [
    {
      label: 'Route Select',
      sub: `${ROUTES.length} Corridors`,
      icon: Route,
      color: 'text-[#C8A45B]',
      bg: 'bg-[#C8A45B]/12',
      onClick: () => onOpenMapPlanner('route'),
    },
    {
      label: 'Bus Terminal',
      sub: `${BUS_STOPS.length} City Hubs`,
      icon: Building2,
      color: 'text-[#C8A45B]',
      bg: 'bg-[#C8A45B]/12',
      onClick: () => onOpenDepot('terminals'),
    },
    {
      label: 'Garage',
      sub: vehicleCondition.overall < 85 ? `${vehicleCondition.overall}% Cond` : 'Workshop & Maint',
      icon: Wrench,
      color: vehicleCondition.overall < 60 ? 'text-[#D9534F]' : 'text-[#C8A45B]',
      bg: vehicleCondition.overall < 60 ? 'bg-[#D9534F]/15' : 'bg-[#C8A45B]/12',
      onClick: onOpenGarage,
    },
    {
      label: 'Shop',
      sub: `${BUS_LIVERIES.length} Coaches`,
      icon: ShoppingBag,
      color: 'text-[#E09F3E]',
      bg: 'bg-[#E09F3E]/12',
      onClick: onOpenShop,
    },
    {
      label: 'Settings',
      sub: 'HUD & Realism',
      icon: Settings,
      color: 'text-[#F5F3ED]',
      bg: 'bg-[#222329]',
      onClick: onOpenSettings,
    },
    {
      label: 'Network Map',
      sub: 'GPS Overview',
      icon: Map,
      color: 'text-[#C8A45B]',
      bg: 'bg-[#C8A45B]/12',
      onClick: () => onOpenMapPlanner('map'),
    },
    {
      label: 'Convoy',
      sub: 'Multiplayer',
      icon: Users,
      color: 'text-[#C8A45B]',
      bg: 'bg-[#C8A45B]/12',
      onClick: onOpenMultiplayer,
    },
    {
      label: 'Exit Shift',
      sub: 'Standby',
      icon: Power,
      color: 'text-[#D9534F]',
      bg: 'bg-[#D9534F]/12',
      onClick: onExitApp,
      danger: true,
    },
  ];

  return (
    <div className="fixed inset-0 h-[100dvh] z-20 flex flex-col justify-between safe-area-screen lg:p-4 overflow-hidden pointer-events-none select-none bg-[linear-gradient(90deg,rgba(11,14,20,0.92)_0%,rgba(11,14,20,0.22)_30%,rgba(11,14,20,0.08)_54%,rgba(11,14,20,0.78)_100%)]">
      {/* Interactive Open 3D Canvas Orbit Layer Behind HUD Panels */}
      <div
        onPointerDown={handleOrbitPointerDown}
        onPointerMove={handleOrbitPointerMove}
        onPointerUp={handleOrbitPointerUp}
        onPointerCancel={handleOrbitPointerUp}
        onWheel={handleOrbitWheel}
        aria-label="Drag to inspect 3D Ashok Leyland BS6 bus"
        className="absolute inset-0 z-0 pointer-events-auto cursor-grab active:cursor-grabbing"
      />

      {/* Top Command Header */}
      <header className="relative z-10 flex items-center justify-between gap-2 shrink-0 aaa-enter pointer-events-auto">
        <div className="flex items-center gap-2.5 aaa-panel border-[#C8A45B]/30 rounded-xl lg:rounded-2xl px-2.5 lg:px-4 py-1.5 lg:py-2 min-w-0">
          <div className="px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-lg bg-gradient-to-r from-[#C8A45B] to-[#A98A4E] text-[#0b0e14] font-mono font-black text-xs tracking-wider shrink-0">
            TN
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-base sm:text-xl lg:text-2xl tracking-wide text-[#F5F3ED] leading-none truncate">
              Tamil Nadu Bus Simulator
            </h1>
            <p className="hidden sm:block text-[10px] lg:text-[11px] text-[#C8A45B] font-mono tracking-wider uppercase mt-0.5 truncate">
              Coimbatore · TNSTC · SETC · Ashok Leyland BS6
            </p>
          </div>
        </div>

        {/* Showroom Atmosphere, Profile Quick Status, Balance & System Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onChangeAtmosphere && (
            <div className="hidden md:flex items-center gap-1 p-1 rounded-xl aaa-panel border-[#C8A45B]/25">
              {(
                [
                  { id: 'day', label: 'Day', icon: Sun },
                  { id: 'night', label: 'Night', icon: Moon },
                  { id: 'rain', label: 'Rain', icon: CloudRain },
                  { id: 'fog', label: 'Fog', icon: Wind },
                ] as const
              ).map((at) => {
                const Icon = at.icon;
                const active = activeAtmosphere === at.id;
                return (
                  <button
                    key={at.id}
                    onClick={() => handleAtmospherePick(at.id)}
                    title={`Preview ${at.label} Terminal Atmosphere`}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      active
                        ? 'lux-btn-gold'
                        : 'text-[#A6A6A6] hover:text-[#F5F3ED] hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{at.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {vehicleCondition.overall < 85 && (
            <button
              onClick={onOpenGarage}
              title="Open Garage Workshop"
              className={`min-h-[44px] px-2.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors ${
                vehicleCondition.overall < 50
                  ? 'bg-red-950/90 border-red-500/50 text-red-200 hover:bg-red-900/80'
                  : 'bg-[#191A1F] border-[#E09F3E]/50 text-[#E09F3E] hover:bg-[#222329]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[11px] font-mono font-bold tabular-nums">
                {vehicleCondition.overall}%
              </span>
            </button>
          )}

          <button
            onClick={() => setProfileOpen(true)}
            title="Driver Career & Safety Record"
            className="min-h-[44px] aaa-panel hover:border-[#C8A45B]/55 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center gap-2 cursor-pointer transition-colors text-left"
          >
            <Award className="w-4 h-4 text-[#C8A45B] shrink-0" />
            <div className="hidden sm:block">
              <div className="text-[10px] text-[#A6A6A6] font-semibold leading-none tabular-nums">
                Lvl {levelInfo.level} · Safety {driverStats.safetyScore}%
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-bold text-[#F5F3ED] leading-none">{progress.driverName}</span>
                <div className="w-12 h-1.5 rounded-sm bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#A98A4E] to-[#C8A45B]" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
            </div>
            <span className="sm:hidden text-[11px] font-mono font-bold text-[#C8A45B] tabular-nums">
              L{levelInfo.level}
            </span>
          </button>

          <div className="aaa-panel border-[#C8A45B]/30 rounded-xl px-2.5 sm:px-3.5 py-1.5 min-h-[44px] flex flex-col justify-center">
            <div className="text-[9px] sm:text-[10px] text-[#A6A6A6] font-semibold leading-none">Balance</div>
            <div className="text-xs sm:text-sm font-black text-emerald-400 font-mono tabular-nums mt-0.5">
              ₹{progress.money.toLocaleString('en-IN')}
            </div>
          </div>

          <PWAInstallButton />

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Gameplay'}
            className="min-h-[44px] min-w-[44px] p-2 rounded-xl aaa-panel hover:border-[#C8A45B]/45 text-[#F5F3ED] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-[#C8A45B]" /> : <Maximize2 className="w-4 h-4 text-[#A6A6A6]" />}
          </button>

          <button
            onClick={onToggleMute}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            className="min-h-[44px] min-w-[44px] p-2 rounded-xl aaa-panel hover:border-[#C8A45B]/45 text-[#F5F3ED] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-[#D9534F]" /> : <Volume2 className="w-4 h-4 text-[#C8A45B]" />}
          </button>
        </div>
      </header>

      {/* Main 3-Zone Workspace: Left Navigation Rail | Open 3D Ashok Leyland Bus Center | Right Profile & Quick Access */}
      <div className="relative z-10 flex-1 min-h-0 grid grid-cols-12 items-center gap-2.5 lg:gap-4 py-1.5 lg:py-2 aaa-enter pointer-events-none">
        {/* Left Navigation Column */}
        <nav className="col-span-6 md:col-span-4 xl:col-span-3 max-h-full overflow-y-auto pr-0.5 flex flex-col gap-1.5 lg:gap-2 pointer-events-auto">
          {onContinueJourney && (
            <button
              onClick={onContinueJourney}
              className="min-h-[46px] lg:min-h-[54px] group flex items-center justify-between px-3 py-2 lg:px-4 lg:py-2.5 rounded-xl lg:rounded-2xl sim-btn-amber transition-all cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-xl bg-[#0b0e14]/20 flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 lg:w-5 lg:h-5 fill-[#0b0e14] text-[#0b0e14]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm lg:text-base font-black tracking-tight leading-tight truncate">
                    Continue Journey
                  </div>
                  <div className="text-[10px] lg:text-[11px] font-bold text-[#0b0e14]/80 truncate">
                    {hasSavedProgress
                      ? `${lastRoute.code} · ${lastRoute.titleEn}`
                      : `Quick Shift · ${lastRoute.titleEn}`}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#0b0e14]/80 group-hover:translate-x-1 transition-transform shrink-0" />
            </button>
          )}

          {/* Primary Driving Modes + New Game */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onSelectMode('career')}
              className="min-h-[44px] lg:min-h-[50px] group flex items-center justify-between p-2 lg:p-2.5 rounded-xl aaa-panel hover:border-[#C8A45B]/55 text-left text-[#F5F3ED] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 lg:w-8 lg:h-8 rounded-lg bg-[#C8A45B]/15 border border-[#C8A45B]/35 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-[#C8A45B]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] lg:text-xs font-black tracking-tight truncate">Career Mode</div>
                  <div className="text-[9px] lg:text-[10px] text-[#A6A6A6] truncate">Trips &amp; XP</div>
                </div>
              </div>
            </button>

            <button
              onClick={() => onSelectMode('free')}
              className="min-h-[44px] lg:min-h-[50px] group flex items-center justify-between p-2 lg:p-2.5 rounded-xl aaa-panel hover:border-[#C8A45B]/50 text-left text-[#F5F3ED] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 lg:w-8 lg:h-8 rounded-lg bg-[#C8A45B]/12 border border-[#C8A45B]/30 flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4 text-[#C8A45B]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] lg:text-xs font-bold tracking-tight truncate">Free Drive</div>
                  <div className="text-[9px] lg:text-[10px] text-[#A6A6A6] truncate">{BUS_STOPS.length} TN Hubs</div>
                </div>
              </div>
            </button>
          </div>

          <button
            onClick={() => setNewGameConfirmOpen(true)}
            className="min-h-[44px] flex items-center justify-between px-3 py-1.5 rounded-xl aaa-panel hover:border-[#C8A45B]/50 text-left text-[#F5F3ED] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#222329] border border-white/10 flex items-center justify-center shrink-0">
                <RotateCcw className="w-3.5 h-3.5 text-[#C8A45B]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] lg:text-xs font-bold truncate">New Game</div>
                <div className="text-[9px] lg:text-[10px] text-[#A6A6A6] truncate">Start Fresh Career</div>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#A6A6A6] shrink-0" />
          </button>

          {/* Secondary Simulator Navigation */}
          <div className="grid grid-cols-2 gap-1.5">
            {secondaryMenuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`min-h-[44px] flex items-center gap-2 p-2 rounded-xl aaa-panel text-left text-[#F5F3ED] transition-colors cursor-pointer ${
                    item.danger
                      ? 'hover:bg-red-950/75 hover:border-red-500/45'
                      : 'hover:border-[#C8A45B]/45 hover:bg-[#222329]'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-lg ${item.bg} flex items-center justify-center shrink-0`}>
                    <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold truncate whitespace-nowrap">{item.label}</div>
                    <div className="hidden xl:block text-[9px] text-[#A6A6A6] truncate">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Center Open 3D Ashok Leyland BS6 Bus Showcase (pointer-events-none lets user drag/orbit canvas freely) */}
        <div className="hidden md:flex md:col-span-4 xl:col-span-6 h-full items-start justify-center pt-1 pointer-events-none">
          <div className="px-3 py-1 rounded-lg bg-[#0b0e14]/80 border border-[#C8A45B]/30 text-[10px] font-mono text-[#d6d3cb] tracking-wider uppercase">
            {showcaseLivery.name} · {viewMode === 'interior' ? 'BS6 Cockpit & Cabin View' : 'Drag Canvas to Orbit 360°'}
          </div>
        </div>

        {/* Right Column: Player Profile, Quick Access & Daily Missions */}
        <aside className="col-span-6 md:col-span-4 xl:col-span-3 max-h-full overflow-y-auto pl-0.5 flex flex-col gap-1.5 min-h-0 pointer-events-auto">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl aaa-panel shrink-0">
            {(
              [
                { id: 'profile', label: 'Profile' },
                { id: 'quick', label: 'Quick Access' },
                { id: 'missions', label: `Missions (${dailyDoneCount}/${syncedDaily.missions.length})` },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.id}
                onClick={() => setRightTab(tabItem.id)}
                className={`min-h-[34px] px-1.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                  rightTab === tabItem.id
                    ? 'lux-btn-gold'
                    : 'text-[#A6A6A6] hover:text-[#F5F3ED] hover:bg-white/5'
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          {rightTab === 'profile' && (
            <div className="aaa-panel rounded-2xl p-3 lg:p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#C8A45B]/15 border border-[#C8A45B]/40 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-[#C8A45B]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-black text-[#F5F3ED] truncate">
                      {progress.driverName}
                    </div>
                    <div className="text-[10px] font-mono text-[#C8A45B] truncate">
                      Level {levelInfo.level} · {levelInfo.rank}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setProfileOpen(true)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#222329] hover:bg-[#2d2f37] border border-[#C8A45B]/30 text-[10px] font-bold text-[#F5F3ED] cursor-pointer shrink-0"
                >
                  Analytics
                </button>
              </div>

              {/* XP Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                  <span className="text-[#A6A6A6]">Career XP Progress</span>
                  <span className="text-[#C8A45B] font-bold">
                    {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
                  </span>
                </div>
                <div className="h-2 rounded-md bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#A98A4E] to-[#f59e0b]"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>

              {/* Profile Metrics Grid */}
              <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums">
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] font-sans text-[#A6A6A6]">Total Distance</div>
                  <div className="text-xs sm:text-sm font-black text-[#F5F3ED]">
                    {progress.totalKmDriven.toFixed(1)} km
                  </div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] font-sans text-[#A6A6A6]">Completed Journeys</div>
                  <div className="text-xs sm:text-sm font-black text-[#F5F3ED]">
                    {progress.completedRoutesCount}
                  </div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] font-sans text-[#A6A6A6]">Owned Buses</div>
                  <div className="text-xs sm:text-sm font-black text-[#C8A45B]">
                    {progress.ownedBusIds.length} / {BUS_LIVERIES.length}
                  </div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] font-sans text-[#A6A6A6]">Available Currency</div>
                  <div className="text-xs sm:text-sm font-black text-emerald-400">
                    ₹{progress.money.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="p-2 rounded-xl sim-card flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#A6A6A6] font-semibold">Safety &amp; Reputation</span>
                <span
                  className={`font-mono font-black tabular-nums ${
                    driverStats.safetyScore >= 85
                      ? 'text-emerald-400'
                      : driverStats.safetyScore >= 60
                        ? 'text-[#C8A45B]'
                        : 'text-[#D9534F]'
                  }`}
                >
                  {driverStats.safetyScore}% · ★{(progress.driverReputation ?? 4.2).toFixed(2)}
                </span>
              </div>
              {(progress.driverFeedbackLog || []).length > 0 && (
                <div className="px-2.5 py-1.5 rounded-xl bg-[#0b0e14]/75 border border-[#C8A45B]/20 text-[10px] text-[#d6d3cb] italic truncate">
                  &ldquo;{(progress.driverFeedbackLog || [])[0]}&rdquo;
                </div>
              )}
            </div>
          )}

          {rightTab === 'quick' && (
            <div className="aaa-panel rounded-2xl p-3 lg:p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#C8A45B]">
                <span>Quick Access Dispatch</span>
                <span>{progress.lastGameMode === 'free' ? 'Free Mode' : 'Career'}</span>
              </div>

              <div className="p-2.5 rounded-xl sim-card space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#A6A6A6]">Last Played Route</span>
                  <span className="text-[10px] font-mono text-[#C8A45B] font-bold">{lastRoute.code}</span>
                </div>
                <div className="text-xs font-black text-[#F5F3ED] truncate">{lastRoute.titleEn}</div>
                <div className="text-[10px] text-[#A6A6A6] truncate">
                  {lastRoute.stops.length} terminals · ₹{lastRoute.baseReward} base fare
                </div>
              </div>

              <div className="p-2.5 rounded-xl sim-card flex items-center gap-2.5">
                <div className="w-16 rounded-lg bg-[#0b0e14] border border-white/10 p-1 shrink-0">
                  <BusCoachArtwork
                    livery={equippedLivery}
                    bodyColorHex={getEffectiveBusCustomization(progress, equippedLivery.id).bodyColorHex}
                    stripeColorHex={getEffectiveBusCustomization(progress, equippedLivery.id).stripeColorHex}
                    registrationNumber={getEffectiveBusCustomization(progress, equippedLivery.id).registrationNumber}
                    wheelStyleId={getEffectiveBusCustomization(progress, equippedLivery.id).wheelStyleId}
                    headlightStyleId={getEffectiveBusCustomization(progress, equippedLivery.id).headlightStyleId}
                    compact
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-[#A6A6A6]">Selected Bus</div>
                  <div className="text-xs font-black text-[#F5F3ED] truncate">{equippedLivery.name}</div>
                  <div className="text-[10px] font-mono text-[#C8A45B] truncate">
                    {equippedSpec.chassisModel}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums">
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] font-sans text-[#A6A6A6]">Career Level</div>
                  <div className="text-xs font-black text-[#F5F3ED]">Lvl {levelInfo.level}</div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] font-sans text-[#A6A6A6]">Missions Done</div>
                  <div className="text-xs font-black text-emerald-400">{totalCompletedMissions}</div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl sim-card space-y-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#A6A6A6] font-semibold">Latest Achievement</span>
                  <span className="font-mono text-[#C8A45B] tabular-nums">
                    {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                  </span>
                </div>
                <div className="text-xs font-bold text-[#F5F3ED] truncate">
                  {latestAchievement ? latestAchievement.title : 'Ready for First Shift Badge'}
                </div>
                <div className="text-[10px] text-[#A6A6A6] truncate">
                  {latestAchievement
                    ? latestAchievement.desc
                    : 'Complete your first Tamil Nadu terminal dispatch to unlock.'}
                </div>
              </div>
            </div>
          )}

          {rightTab === 'missions' && (
            <DailyMissionsPanel
              dailyMissions={progress.dailyMissions}
              onClaimMission={onClaimDailyMission}
              onClaimSweepBonus={onClaimDailySweep}
              variant="compact"
            />
          )}
        </aside>
      </div>

      {/* Bottom Interactive 3D Ashok Leyland BS6 Vehicle Showcase Bar */}
      <footer className="relative z-10 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2 shrink-0 pointer-events-auto">
        <div className="aaa-panel border-[#C8A45B]/30 rounded-2xl px-3 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 flex-1">
          {/* Vehicle Selector: Previous / Vehicle Info / Next */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              onClick={() => handleCycleBus(-1)}
              aria-label="Previous bus"
              title="Previous Bus"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#191A1F] hover:bg-[#252730] border border-[#C8A45B]/30 text-[#F5F3ED] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-[#C8A45B]" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono uppercase tracking-wider">
                <span className="text-[#C8A45B] font-black">{showcaseLivery.operatorName}</span>
                <span className="text-[#A6A6A6]">·</span>
                <span className="text-[#d6d3cb]">{showcaseLivery.busClass}</span>
                <span className="text-[#A6A6A6]">·</span>
                <span
                  className={
                    isEquippedShowcase
                      ? 'text-emerald-400 font-bold'
                      : isOwnedShowcase
                        ? 'text-amber-300 font-bold'
                        : 'text-slate-400 font-bold'
                  }
                >
                  {isEquippedShowcase
                    ? 'Active Coach'
                    : isOwnedShowcase
                      ? 'Owned in Fleet'
                      : `Locked · ₹${showcaseSpec.price.toLocaleString('en-IN')}`}
                </span>
              </div>
              <div className="text-xs sm:text-sm font-black text-[#F5F3ED] truncate">
                {showcaseLivery.name}{' '}
                <span className="font-normal text-[#A6A6A6] text-[11px]">
                  ({showcaseSpec.chassisModel})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-mono text-[#A6A6A6] tabular-nums mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Fuel className="w-3 h-3 text-[#C8A45B]" />
                  {showcaseSpec.fuelCapacityLiters}L BS6 Diesel
                </span>
                <span>
                  Condition:{' '}
                  <strong
                    className={
                      vehicleCondition.overall < 50
                        ? 'text-[#D9534F]'
                        : vehicleCondition.overall < 80
                          ? 'text-[#E09F3E]'
                          : 'text-emerald-400'
                    }
                  >
                    {isEquippedShowcase ? `${vehicleCondition.overall}%` : '100%'}
                  </strong>
                </span>
                <span>{showcaseCustom.registrationNumber}</span>
              </div>
            </div>

            <button
              onClick={() => handleCycleBus(1)}
              aria-label="Next bus"
              title="Next Bus"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#191A1F] hover:bg-[#252730] border border-[#C8A45B]/30 text-[#F5F3ED] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ChevronRight className="w-5 h-5 text-[#C8A45B]" />
            </button>
          </div>

          {/* Showcase Camera & Equip Actions */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              onClick={handleToggleRotate}
              aria-pressed={isAutoRotating}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                isAutoRotating
                  ? 'sim-btn-amber border-amber-300'
                  : 'bg-[#191A1F] hover:bg-[#252730] border-white/12 text-[#F5F3ED]'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rotate Vehicle</span>
            </button>

            <button
              onClick={() => handleSetViewMode('exterior')}
              aria-pressed={viewMode === 'exterior'}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                viewMode === 'exterior'
                  ? 'sim-btn-amber border-amber-300'
                  : 'bg-[#191A1F] hover:bg-[#252730] border-white/12 text-[#F5F3ED]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Exterior</span>
            </button>

            <button
              onClick={() => handleSetViewMode('interior')}
              aria-pressed={viewMode === 'interior'}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                viewMode === 'interior'
                  ? 'sim-btn-amber border-amber-300'
                  : 'bg-[#191A1F] hover:bg-[#252730] border-white/12 text-[#F5F3ED]'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>View Interior</span>
            </button>

            {!isEquippedShowcase && (
              isOwnedShowcase ? (
                <button
                  onClick={() => onEquipBus?.(showcaseLivery.id)}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/50 text-emerald-200 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Equip Bus</span>
                </button>
              ) : (
                <button
                  onClick={onOpenShop}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#191A1F] hover:bg-[#252730] border border-[#C8A45B]/45 text-[#C8A45B] text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Unlock in Shop</span>
                </button>
              )
            )}
          </div>
        </div>
      </footer>

      {/* New Game Confirmation Modal */}
      {newGameConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-[#0b0e14]/92 flex items-center justify-center safe-area-screen p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl aaa-panel border border-[#C8A45B]/40 text-[#F5F3ED] p-5 space-y-4 aaa-enter">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#D9534F]/15 border border-[#D9534F]/40 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5 text-[#D9534F]" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[#F5F3ED]">Start New Career?</h2>
                  <p className="text-xs text-[#A6A6A6]">Tamil Nadu Bus Simulator</p>
                </div>
              </div>
              <button
                onClick={() => setNewGameConfirmOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#d6d3cb] leading-relaxed">
              Starting a new game resets your cash balance, XP level, trip logs, owned fleet vehicles,
              and customizations back to a fresh trainee shift in Coimbatore.
            </p>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl sim-card text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={preserveSettingsOnReset}
                onChange={(e) => setPreserveSettingsOnReset(e.target.checked)}
                className="accent-[#f59e0b] w-4 h-4"
              />
              <span>Keep current Graphics, Audio &amp; Control settings</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setNewGameConfirmOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#222329] hover:bg-[#2d2f37] border border-white/10 text-xs font-bold text-[#F5F3ED] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setNewGameConfirmOpen(false);
                  onNewGame(preserveSettingsOnReset);
                }}
                className="min-h-[44px] px-4 rounded-xl sim-btn-amber text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Confirm New Game
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver Career Analytics & Safety Record Modal */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 bg-[#101114]/94 flex items-center justify-center safe-area-screen p-3 pointer-events-auto">
          <div className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl aaa-panel border border-[#C8A45B]/35 text-[#F5F3ED] aaa-enter">
            <div className="px-4 py-2.5 bg-[#191A1F] border-b border-[#C8A45B]/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#C8A45B]/15 border border-[#C8A45B]/40 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#C8A45B]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#C8A45B] truncate">
                    {progress.companyName}
                  </div>
                  <h2 className="text-sm sm:text-base font-black text-[#F5F3ED] truncate">
                    {progress.driverName} · {levelInfo.rank}
                  </h2>
                </div>
              </div>
              <button
                onClick={() => setProfileOpen(false)}
                className="min-h-[34px] min-w-[34px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 space-y-3">
              {/* Visual Analytics Row: Safety Index Ring + Trip Profit SVG Chart */}
              <div className="grid grid-cols-12 gap-2.5">
                <div className="col-span-5 rounded-xl sim-card p-3 flex items-center gap-3">
                  <svg viewBox="0 0 72 72" className="w-16 h-16 shrink-0">
                    <circle cx="36" cy="36" r="28" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
                    <circle
                      cx="36"
                      cy="36"
                      r="28"
                      fill="none"
                      stroke={driverStats.safetyScore >= 85 ? '#34d399' : driverStats.safetyScore >= 60 ? '#C8A45B' : '#D9534F'}
                      strokeWidth="6"
                      strokeDasharray="176"
                      strokeDashoffset={safetyDashOffset}
                      strokeLinecap="round"
                      transform="rotate(-90 36 36)"
                    />
                    <text x="36" y="40" textAnchor="middle" fill="#F5F3ED" fontSize="14" fontWeight="900" fontFamily="monospace">
                      {driverStats.safetyScore}%
                    </text>
                  </svg>
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase text-[#C8A45B]">Safety Index</div>
                    <div className="text-xs font-bold text-[#F5F3ED]">{driverStats.cleanTrips} Clean Trips</div>
                    <div className="text-[10px] text-[#A6A6A6]">{driverStats.totalCrashes} Incidents</div>
                  </div>
                </div>

                <div className="col-span-7 rounded-xl sim-card p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="uppercase text-[#C8A45B]">Recent Trip Net Profit</span>
                    <span className="text-[#A6A6A6]">{recentTrips.length} Logs</span>
                  </div>
                  {recentTrips.length === 0 ? (
                    <div className="text-[11px] text-[#A6A6A6] py-3 text-center">
                      Complete trips to chart corridor profit analytics
                    </div>
                  ) : (
                    <svg viewBox="0 0 240 54" className="w-full h-14 mt-1">
                      {recentTrips.map((trip, i) => {
                        const slotW = 240 / Math.max(1, recentTrips.length);
                        const barW = Math.min(26, slotW - 8);
                        const x = i * slotW + (slotW - barW) / 2;
                        const h = Math.max(6, Math.round((Math.abs(trip.netProfit) / maxAbsProfit) * 38));
                        const y = 42 - h;
                        return (
                          <g key={trip.id}>
                            <rect
                              x={x}
                              y={y}
                              width={barW}
                              height={h}
                              rx={4}
                              fill={trip.netProfit >= 0 ? '#C8A45B' : '#D9534F'}
                            />
                            <text
                              x={x + barW / 2}
                              y={52}
                              textAnchor="middle"
                              fill="#A6A6A6"
                              fontSize="8"
                              fontFamily="monospace"
                            >
                              {trip.routeCode}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono tabular-nums">
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] text-[#A6A6A6] font-sans">Safety Score</div>
                  <div
                    className={`text-sm font-black mt-0.5 ${
                      driverStats.safetyScore >= 85
                        ? 'text-emerald-400'
                        : driverStats.safetyScore >= 60
                          ? 'text-[#C8A45B]'
                          : 'text-[#D9534F]'
                    }`}
                  >
                    {driverStats.safetyScore}/100
                  </div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] text-[#A6A6A6] font-sans">Clean Trips</div>
                  <div className="text-sm font-black text-emerald-400 mt-0.5">{driverStats.cleanTrips}</div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] text-[#A6A6A6] font-sans">Incidents</div>
                  <div className="text-sm font-black text-[#E09F3E] mt-0.5">{driverStats.totalCrashes}</div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] text-[#A6A6A6] font-sans">Trips Done</div>
                  <div className="text-sm font-black text-[#F5F3ED] mt-0.5">{progress.completedRoutesCount}</div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] text-[#A6A6A6] font-sans">Distance</div>
                  <div className="text-sm font-black text-[#C8A45B] mt-0.5">
                    {progress.totalKmDriven.toFixed(1)}km
                  </div>
                </div>
                <div className="p-2 rounded-xl sim-card">
                  <div className="text-[9px] text-[#A6A6A6] font-sans">Passengers</div>
                  <div className="text-sm font-black text-[#F5F3ED] mt-0.5">
                    {progress.totalPassengersCarried}
                  </div>
                </div>
              </div>

              <div className="rounded-xl sim-card p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#A6A6A6]">
                    Career Level {levelInfo.level} Progress
                  </span>
                  <span className="font-mono text-[#C8A45B] tabular-nums">
                    {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
                  </span>
                </div>
                <div className="h-2 rounded-md bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#A98A4E] to-[#C8A45B]" style={{ width: `${xpPct}%` }} />
                </div>
              </div>

              <div className="rounded-xl sim-card p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#A6A6A6]">
                  <span>Passenger Reputation &amp; Reviews</span>
                  <span className="font-mono text-[#C8A45B]">
                    ★ {(progress.driverReputation ?? 4.2).toFixed(2)} / 5.0
                  </span>
                </div>
                {(progress.driverFeedbackLog || []).length === 0 ? (
                  <p className="text-xs text-[#A6A6A6]">
                    Complete scheduled trips to collect passenger reviews.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                    {(progress.driverFeedbackLog || []).slice(0, 4).map((note, idx) => (
                      <div key={idx} className="px-2 py-1 rounded-lg bg-white/5 text-[11px] text-[#F5F3ED]">
                        {note}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl sim-card p-3 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#A6A6A6]">
                  Recent Accident &amp; Inspection Log ({crashHistory.length})
                </div>
                {crashHistory.length === 0 ? (
                  <p className="text-xs text-emerald-400 font-medium">
                    Spotless safety record — zero collision incidents logged.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                    {crashHistory.slice(0, 6).map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span
                            className={`font-mono uppercase font-black mr-1.5 ${
                              c.severity === 'critical' || c.severity === 'severe'
                                ? 'text-[#D9534F]'
                                : 'text-[#E09F3E]'
                            }`}
                          >
                            {c.severity}
                          </span>
                          <span className="text-[#F5F3ED] font-semibold truncate">{c.collisionType}</span>
                        </div>
                        <span className="font-mono text-[#A6A6A6] shrink-0 tabular-nums">
                          {c.impactSpeedKmh} km/h · Est ₹{c.repairEstimate}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
