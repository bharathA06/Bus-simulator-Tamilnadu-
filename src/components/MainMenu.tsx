import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Building2,
  Bus,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Compass,
  DoorOpen,
  Eye,
  Fuel,
  Gauge,
  LayoutGrid,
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
  Sparkles,
  Sun,
  Sunrise,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import careerModeImg from '../assets/images/career_mode_preview_1797226969938.jpg';
import freeDriveImg from '../assets/images/free_drive_preview_1797226971320.jpg';
import multiplayerImg from '../assets/images/multiplayer_convoy_preview_1797226971951.jpg';
import routeModeImg from '../assets/images/route_mode_preview_1797226973026.jpg';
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
import {
  GAME_MODE_CATALOG,
  buildMainMenuNotifications,
  getBusShowcaseMetadata,
} from '../game/mainMenuMetadata';
import { DepotTabId } from './BusDepotScreen';
import { BusCoachArtwork } from './BusCoachArtwork';
import { DailyMissionsPanel } from './DailyMissionsPanel';
import { PWAInstallButton } from './PWAInstallButton';

export type ShowcasePresetId =
  | 'showroom_hero'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'interior'
  | 'cockpit';

interface MainMenuProps {
  progress: PlayerProgress;
  previewBusId?: string;
  isMuted: boolean;
  doorsOpen?: boolean;
  onToggleMute: () => void;
  onSelectMode: (mode: GameMode) => void;
  onContinueJourney?: () => void;
  onNewGame: (preserveSettings: boolean) => void;
  onPreviewBusChange?: (busId: string) => void;
  onEquipBus?: (busId: string) => void;
  onShowcaseOrbitDrag?: (dxNorm: number, dyNorm: number, zoomDelta?: number) => void;
  onShowcaseViewModeChange?: (mode: 'exterior' | 'interior') => void;
  onToggleShowcaseRotate?: (enabled: boolean) => void;
  onShowcasePreset?: (preset: ShowcasePresetId) => void;
  onToggleDoors?: () => void;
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

type AtmosphereChoice = 'day' | 'evening' | 'night' | 'rain' | 'fog';

const MODE_PREVIEW_IMAGES: Record<'career' | 'free' | 'multiplayer' | 'route', string> = {
  career: careerModeImg,
  free: freeDriveImg,
  multiplayer: multiplayerImg,
  route: routeModeImg,
};

export function MainMenu({
  progress,
  previewBusId,
  isMuted,
  doorsOpen = false,
  onToggleMute,
  onSelectMode,
  onContinueJourney,
  onNewGame,
  onPreviewBusChange,
  onEquipBus,
  onShowcaseOrbitDrag,
  onShowcaseViewModeChange,
  onToggleShowcaseRotate,
  onShowcasePreset,
  onToggleDoors,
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
  const [modeSelectorOpen, setModeSelectorOpen] = useState(false);
  const [selectedModeCard, setSelectedModeCard] = useState<
    'career' | 'free' | 'multiplayer' | 'route'
  >('career');
  const [showroomInspectMode, setShowroomInspectMode] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'alerts' | 'quick' | 'missions'>('alerts');
  const [profileOpen, setProfileOpen] = useState(false);
  const [newGameConfirmOpen, setNewGameConfirmOpen] = useState(false);
  const [preserveSettingsOnReset, setPreserveSettingsOnReset] = useState(true);
  const [viewMode, setViewMode] = useState<'exterior' | 'interior'>('exterior');
  const [activePreset, setActivePreset] = useState<ShowcasePresetId>('showroom_hero');
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [failedModeImages, setFailedModeImages] = useState<Record<string, boolean>>({});

  const [activeAtmosphere, setActiveAtmosphere] = useState<AtmosphereChoice>(() => {
    if (progress.settings.preferredWeather === 'rain' || progress.settings.preferredWeather === 'thunderstorm') {
      return 'rain';
    }
    if (progress.settings.preferredWeather === 'fog') return 'fog';
    if (progress.settings.preferredTimeOfDay === 'night' || progress.settings.preferredTimeOfDay === 'midnight') {
      return 'night';
    }
    if (progress.settings.preferredTimeOfDay === 'sunset' || progress.settings.preferredTimeOfDay === 'sunrise') {
      return 'evening';
    }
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
  const showcaseMeta = getBusShowcaseMetadata(showcaseLivery, showcaseSpec);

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

  const notifications = buildMainMenuNotifications(progress);
  const alertCount = notifications.length;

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
    else if (choice === 'evening') onChangeAtmosphere('sunset', 'sunny');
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
    setActivePreset(mode === 'interior' ? 'interior' : 'showroom_hero');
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
      setActivePreset('showroom_hero');
    }
    onToggleShowcaseRotate?.(next);
  };

  const handleSelectCameraPreset = (preset: ShowcasePresetId) => {
    setActivePreset(preset);
    if (preset === 'interior' || preset === 'cockpit') {
      setViewMode('interior');
      if (isAutoRotating) {
        setIsAutoRotating(false);
        onToggleShowcaseRotate?.(false);
      }
    } else {
      setViewMode('exterior');
    }
    if (onShowcasePreset) {
      onShowcasePreset(preset);
    } else {
      onShowcaseViewModeChange?.(
        preset === 'interior' || preset === 'cockpit' ? 'interior' : 'exterior'
      );
    }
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

  const handleLaunchGameMode = (modeId: 'career' | 'free' | 'multiplayer' | 'route') => {
    setSelectedModeCard(modeId);
    setModeSelectorOpen(false);
    if (modeId === 'career') onSelectMode('career');
    else if (modeId === 'free') onSelectMode('free');
    else if (modeId === 'multiplayer') onOpenMultiplayer();
    else onOpenMapPlanner('route');
  };

  const handleNotificationAction = (
    target: 'garage' | 'missions' | 'profile' | 'shop'
  ) => {
    if (target === 'garage') {
      setNotificationsOpen(false);
      onOpenGarage();
    } else if (target === 'shop') {
      setNotificationsOpen(false);
      onOpenShop();
    } else if (target === 'profile') {
      setNotificationsOpen(false);
      setProfileOpen(true);
    } else {
      setDrawerTab('missions');
    }
  };

  // Career Profit Bars for SVG Analytics Chart
  const recentTrips = progress.tripLogs.slice(0, 6).reverse();
  const maxAbsProfit = Math.max(500, ...recentTrips.map((t) => Math.abs(t.netProfit)));
  const safetyDashOffset = 176 - (176 * Math.max(0, Math.min(100, driverStats.safetyScore))) / 100;

  const primaryNavItems = [
    {
      id: 'career',
      label: 'Career Mode',
      sub: 'Scheduled Shifts & XP',
      icon: Trophy,
      onClick: () => onSelectMode('career'),
    },
    {
      id: 'free',
      label: 'Free Drive',
      sub: `${BUS_STOPS.length} Tamil Nadu Hubs`,
      icon: Compass,
      onClick: () => onSelectMode('free'),
    },
    {
      id: 'multiplayer',
      label: 'Multiplayer',
      sub: 'Live Convoy Lobby',
      icon: Users,
      onClick: onOpenMultiplayer,
    },
    {
      id: 'routes',
      label: 'Route Select',
      sub: `${ROUTES.length} Dispatch Corridors`,
      icon: Route,
      onClick: () => onOpenMapPlanner('route'),
    },
    {
      id: 'maps',
      label: 'Map Selection',
      sub: 'Statewide GPS Atlas',
      icon: Map,
      onClick: () => onOpenMapPlanner('map'),
    },
    {
      id: 'garage',
      label: 'Garage',
      sub: vehicleCondition.overall < 85 ? `Service Due · ${vehicleCondition.overall}%` : 'Workshop & Maint',
      icon: Wrench,
      badge: vehicleCondition.overall < 85 ? `${vehicleCondition.overall}%` : undefined,
      badgeWarn: vehicleCondition.overall < 85,
      onClick: onOpenGarage,
    },
    {
      id: 'showroom',
      label: 'Vehicle Showroom',
      sub: showroomInspectMode ? 'Exit 360° Studio' : '360° Bus Inspection',
      icon: Camera,
      active: showroomInspectMode,
      onClick: () => {
        const next = !showroomInspectMode;
        setShowroomInspectMode(next);
        if (next) {
          handleSelectCameraPreset('showroom_hero');
        }
      },
    },
    {
      id: 'shop',
      label: 'Shop',
      sub: `${BUS_LIVERIES.length} Indian Coaches`,
      icon: ShoppingBag,
      onClick: onOpenShop,
    },
  ];

  return (
    <div className="fixed inset-0 h-[100dvh] z-20 flex flex-col justify-between safe-area-screen lg:px-5 lg:py-3.5 overflow-hidden pointer-events-none select-none bg-[linear-gradient(90deg,rgba(9,11,15,0.86)_0%,rgba(9,11,15,0.34)_24%,rgba(9,11,15,0.0)_46%,rgba(9,11,15,0.05)_78%,rgba(9,11,15,0.42)_100%)]">
      {/* Live Full-Screen 3D Bus & Tamil Nadu Terminal Canvas Orbit Surface */}
      <div
        onPointerDown={handleOrbitPointerDown}
        onPointerMove={handleOrbitPointerMove}
        onPointerUp={handleOrbitPointerUp}
        onPointerCancel={handleOrbitPointerUp}
        onWheel={handleOrbitWheel}
        aria-label="Drag to inspect 3D Ashok Leyland BS6 bus"
        className="absolute inset-0 z-0 pointer-events-auto cursor-grab active:cursor-grabbing"
      />

      {/* TOP BAR: Left Brand Lockup + Right-Top Player Profile, Level, XP, Currency, Atmosphere, Notifications & Settings */}
      <header className="relative z-10 flex items-center justify-between gap-2 shrink-0 aaa-enter pointer-events-auto">
        {/* Clean Luxury Brand Title Lockup (Unboxed, No Childish Clutter) */}
        <div className="min-w-0 pr-2">
          <div className="flex items-center gap-2">
            <span className="inline-block w-1.5 h-5 rounded-sm bg-gradient-to-b from-[#F59E0B] to-[#EA580C] shrink-0" />
            <h1 className="font-heading text-lg sm:text-2xl lg:text-[28px] tracking-wider uppercase text-[#F8FAFC] leading-none truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              Tamil Nadu Bus Simulator
            </h1>
          </div>
          <div className="menu-silver-rule mt-1 max-w-[300px]" />
          <p className="hidden sm:flex items-center gap-1.5 text-[10px] lg:text-[11px] font-mono uppercase tracking-[0.14em] text-[#CBD5E1] mt-1 truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
            <span className="text-amber-400 font-bold">Coimbatore</span>
            <span className="text-white/35">·</span>
            <span>{showcaseMeta.terminalBackdropName}</span>
          </p>
        </div>

        {/* Right-Top Utility Bar */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Day / Evening / Night / Rain / Fog Terminal Lighting Variations */}
          {onChangeAtmosphere && (
            <div className="hidden xl:flex items-center gap-0.5 p-1 rounded-xl menu-auto-panel">
              {(
                [
                  { id: 'day', label: 'Day', icon: Sun },
                  { id: 'evening', label: 'Evening', icon: Sunrise },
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
                    title={`Preview ${at.label} Terminal Scene`}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      active
                        ? 'menu-amber-pill'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{at.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Player Profile + Level + XP Bar */}
          <button
            onClick={() => setProfileOpen(true)}
            title="Player Profile, Career Level & Safety Record"
            className="min-h-[44px] menu-auto-panel hover:border-amber-400/50 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center gap-2.5 cursor-pointer transition-colors text-left"
          >
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="hidden md:block min-w-[118px]">
              <div className="flex items-center justify-between gap-2 text-[10px] leading-none">
                <span className="font-bold text-[#F8FAFC] truncate">{progress.driverName}</span>
                <span className="font-mono font-bold text-amber-400 tabular-nums shrink-0">
                  Lvl {levelInfo.level}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <div className="flex-1 h-1.5 rounded-sm bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#EA580C] to-[#FBBF24]"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono text-[#CBD5E1] tabular-nums shrink-0">
                  {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP
                </span>
              </div>
            </div>
            <span className="md:hidden text-[11px] font-mono font-bold text-amber-400 tabular-nums">
              L{levelInfo.level}
            </span>
          </button>

          {/* In-Game Currency */}
          <div
            title="In-Game Currency"
            className="menu-auto-panel rounded-xl px-2.5 sm:px-3.5 py-1.5 min-h-[44px] flex flex-col justify-center"
          >
            <div className="text-[9px] uppercase tracking-wider text-[#94A3B8] font-semibold leading-none">
              Balance
            </div>
            <div className="text-xs sm:text-sm font-black text-emerald-400 font-mono tabular-nums mt-0.5">
              ₹{progress.money.toLocaleString('en-IN')}
            </div>
          </div>

          {/* Notifications & Daily Dispatch Drawer Trigger */}
          <button
            onClick={() => {
              setDrawerTab('alerts');
              setNotificationsOpen((v) => !v);
            }}
            aria-label="Notifications"
            title="Fleet Alerts, Quick Access & Daily Missions"
            className={`relative min-h-[44px] min-w-[44px] p-2 rounded-xl menu-auto-panel hover:border-amber-400/50 text-[#F8FAFC] flex items-center justify-center transition-colors cursor-pointer ${
              notificationsOpen ? 'border-amber-400/70' : ''
            }`}
          >
            <Bell className={`w-4 h-4 ${alertCount > 0 ? 'text-amber-400' : 'text-[#CBD5E1]'}`} />
            {alertCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EA580C] text-white font-mono text-[9px] font-black flex items-center justify-center leading-none">
                {alertCount}
              </span>
            )}
          </button>

          {/* Settings Button */}
          <button
            onClick={onOpenSettings}
            title="Settings"
            className="min-h-[44px] px-2.5 sm:px-3 py-2 rounded-xl menu-auto-panel hover:border-amber-400/50 text-[#F8FAFC] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#CBD5E1]" />
            <span className="hidden sm:inline text-xs font-bold tracking-wide">Settings</span>
          </button>

          <PWAInstallButton />

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Gameplay'}
            className="hidden sm:flex min-h-[44px] min-w-[44px] p-2 rounded-xl menu-auto-panel hover:border-amber-400/50 text-[#F8FAFC] items-center justify-center transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-amber-400" />
            ) : (
              <Maximize2 className="w-4 h-4 text-[#CBD5E1]" />
            )}
          </button>

          <button
            onClick={onToggleMute}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            className="min-h-[44px] min-w-[44px] p-2 rounded-xl menu-auto-panel hover:border-amber-400/50 text-[#F8FAFC] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#CBD5E1]" />
            )}
          </button>
        </div>
      </header>

      {/* MIDDLE WORKSPACE: Clean Left Side Navigation Rail | Open 3D Hero Bus & Terminal Centerpiece */}
      <div className="relative z-10 flex-1 min-h-0 flex items-stretch justify-between gap-3 py-1.5 lg:py-2.5 aaa-enter pointer-events-none">
        {!showroomInspectMode ? (
          <nav
            aria-label="Main Simulator Navigation"
            className="w-[235px] sm:w-[270px] lg:w-[296px] max-h-full overflow-y-auto pr-1 flex flex-col justify-between gap-1.5 pointer-events-auto"
          >
            <div className="flex flex-col gap-1.5">
              {/* Primary CTA: Continue Journey */}
              {onContinueJourney && (
                <button
                  onClick={onContinueJourney}
                  className="min-h-[48px] lg:min-h-[54px] group flex items-center justify-between px-3.5 py-2 rounded-xl menu-amber-cta cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-black/20 flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4 fill-[#0B0D11] text-[#0B0D11]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-black tracking-tight leading-tight truncate">
                        Continue Journey
                      </div>
                      <div className="text-[10px] font-bold text-[#0B0D11]/80 truncate">
                        {hasSavedProgress
                          ? `${lastRoute.code} · ${lastRoute.titleEn}`
                          : `Quick Shift · ${lastRoute.titleEn}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#0B0D11]/80 group-hover:translate-x-1 transition-transform shrink-0" />
                </button>
              )}

              {/* Professional Game Mode Selector Trigger */}
              <button
                onClick={() => setModeSelectorOpen(true)}
                className="min-h-[44px] group flex items-center justify-between px-3 py-2 rounded-xl menu-auto-panel hover:border-amber-400/60 text-left text-[#F8FAFC] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                    <LayoutGrid className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold tracking-wide text-[#F8FAFC] truncate">
                      Select Game Mode
                    </div>
                    <div className="text-[10px] text-[#94A3B8] truncate">
                      Career · Free Drive · Multiplayer · Route
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Clean Architectural Navigation List */}
              <div className="aaa-panel menu-auto-panel rounded-2xl p-1.5 flex flex-col gap-0.5">
                {primaryNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={item.onClick}
                      className={`min-h-[44px] group relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                        item.active
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-400/45'
                          : 'text-[#E2E8F0] hover:bg-white/[0.06] hover:text-white border border-transparent hover:border-white/10'
                      }`}
                    >
                      <span
                        className={`absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-full transition-opacity ${
                          item.active
                            ? 'bg-amber-400 opacity-100'
                            : 'bg-amber-400 opacity-0 group-hover:opacity-100'
                        }`}
                      />
                      <div className="flex items-center gap-2.5 min-w-0 pl-1">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            item.active
                              ? 'text-amber-400'
                              : 'text-[#94A3B8] group-hover:text-amber-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold tracking-wide truncate leading-tight">
                            {item.label}
                          </div>
                          <div className="hidden sm:block text-[10px] text-[#94A3B8] truncate leading-tight mt-0.5">
                            {item.sub}
                          </div>
                        </div>
                      </div>
                      {item.badge ? (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                            item.badgeWarn
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-white/10 text-[#CBD5E1]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-white/25 group-hover:text-amber-400 transition-colors shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Utility Actions at Foot of Left Rail */}
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button
                onClick={() => onOpenDepot('terminals')}
                title="Bus Terminal Directory"
                className="min-h-[44px] px-2 py-1.5 rounded-xl menu-auto-panel hover:border-amber-400/45 text-[#CBD5E1] hover:text-white flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[10px] font-bold truncate max-w-full">Bus Terminal</span>
              </button>

              <button
                onClick={() => setNewGameConfirmOpen(true)}
                title="Start New Career"
                className="min-h-[44px] px-2 py-1.5 rounded-xl menu-auto-panel hover:border-amber-400/45 text-[#CBD5E1] hover:text-white flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#CBD5E1]" />
                <span className="text-[10px] font-bold truncate max-w-full">New Game</span>
              </button>

              <button
                onClick={onExitApp}
                title="Exit Simulator"
                className="min-h-[44px] px-2 py-1.5 rounded-xl menu-auto-panel hover:bg-red-950/75 hover:border-red-500/45 text-[#CBD5E1] hover:text-red-200 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
              >
                <Power className="w-3.5 h-3.5 text-red-400" />
                <span className="text-[10px] font-bold truncate max-w-full">Exit</span>
              </button>
            </div>
          </nav>
        ) : (
          /* Clean 360° Vehicle Showroom Studio Controls (keeps 3D hero center totally open) */
          <div className="flex flex-col justify-between items-start pointer-events-none">
            <div className="pointer-events-auto menu-auto-panel rounded-2xl p-3 space-y-2.5 max-w-[270px]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-[#F8FAFC]">
                    Vehicle Showroom
                  </span>
                </div>
                <button
                  onClick={() => setShowroomInspectMode(false)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-[#F8FAFC] cursor-pointer"
                >
                  Back to Menu
                </button>
              </div>
              <p className="text-[11px] text-[#CBD5E1] leading-snug">
                Drag anywhere on the 3D bay to inspect the {showcaseMeta.manufacturer} bodywork, cabin seats, and BS6 cockpit.
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                <div className="menu-auto-card rounded-lg p-2">
                  <div className="text-[#94A3B8]">Powertrain</div>
                  <div className="text-[#F8FAFC] font-bold mt-0.5 truncate">{showcaseMeta.powerTorqueLabel}</div>
                </div>
                <div className="menu-auto-card rounded-lg p-2">
                  <div className="text-[#94A3B8]">Configuration</div>
                  <div className="text-amber-400 font-bold mt-0.5 truncate">{showcaseMeta.seatsLabel}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {onToggleDoors && (
                  <button
                    onClick={onToggleDoors}
                    className={`min-h-[38px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                      doorsOpen
                        ? 'menu-amber-pill'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-[#E2E8F0]'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>{doorsOpen ? 'Close Doors' : 'Open Doors'}</span>
                  </button>
                )}
                <button
                  onClick={() => onOpenDepot('fleet')}
                  className="min-h-[38px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bus className="w-3.5 h-3.5 text-amber-400" />
                  <span>Fleet Directory</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Open Centerpiece 3D Scene (Right/Center completely clear of floating box clutter) */}
        <div className="hidden md:flex flex-col items-end justify-between pointer-events-none">
          {/* Compact Mobile/Tablet Atmosphere Strip for viewports < xl */}
          {onChangeAtmosphere && (
            <div className="xl:hidden flex items-center gap-1 p-1 rounded-xl menu-auto-panel pointer-events-auto">
              {(
                [
                  { id: 'day', label: 'Day', icon: Sun },
                  { id: 'evening', label: 'Evening', icon: Sunrise },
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
                    className={`min-h-[32px] px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                      active ? 'menu-amber-pill' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span className="hidden lg:inline">{at.label}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-auto px-2.5 py-1 rounded-lg bg-[#0B0D11]/75 border border-white/10 text-[10px] font-mono uppercase tracking-widest text-[#CBD5E1]">
            {viewMode === 'interior' ? 'BS6 Cockpit & Cabin Inspection' : 'Drag 3D Bay to Orbit 360°'}
          </div>
        </div>
      </div>

      {/* Showroom Camera Angle Strip (Visible in Vehicle Showroom Studio Mode) */}
      {showroomInspectMode && (
        <div className="relative z-10 flex items-center justify-center gap-1.5 pb-1.5 pointer-events-auto">
          <div className="menu-auto-panel rounded-xl p-1 flex flex-wrap items-center justify-center gap-1">
            {(
              [
                { id: 'showroom_hero', label: 'Hero Bay' },
                { id: 'front', label: 'Front' },
                { id: 'rear', label: 'Rear' },
                { id: 'left', label: 'Left Side' },
                { id: 'right', label: 'Right Side' },
                { id: 'cockpit', label: 'Cockpit' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                onClick={() => handleSelectCameraPreset(cam.id)}
                className={`min-h-[38px] px-3 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  activePreset === cam.id
                    ? 'menu-amber-pill'
                    : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM VEHICLE BAR: Manufacturer, Bus Model, Bus Category, Ownership Status & Interactive 3D Controls */}
      <footer className="relative z-10 shrink-0 pointer-events-auto">
        <div className="menu-auto-panel rounded-2xl px-3 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
          {/* Selected Bus Info & Cycle Controls */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              onClick={() => handleCycleBus(-1)}
              aria-label="Previous bus"
              title="Previous Bus"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/15 hover:border-amber-400/50 text-[#F8FAFC] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-amber-400" />
            </button>

            <div className="min-w-0 flex-1 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 items-center">
              <div className="min-w-0">
                <div className="text-[9px] font-mono uppercase tracking-wider text-[#94A3B8]">
                  Manufacturer
                </div>
                <div className="text-xs sm:text-[13px] font-black text-amber-400 truncate">
                  {showcaseMeta.manufacturer}
                </div>
              </div>

              <div className="min-w-0">
                <div className="text-[9px] font-mono uppercase tracking-wider text-[#94A3B8]">
                  Bus Model
                </div>
                <div className="text-xs sm:text-[13px] font-black text-[#F8FAFC] truncate">
                  {showcaseMeta.busModel}
                </div>
              </div>

              <div className="hidden sm:block min-w-0">
                <div className="text-[9px] font-mono uppercase tracking-wider text-[#94A3B8]">
                  Bus Category
                </div>
                <div className="text-xs font-bold text-[#CBD5E1] truncate">
                  {showcaseMeta.busCategory}
                </div>
              </div>

              <div className="hidden sm:block min-w-0">
                <div className="text-[9px] font-mono uppercase tracking-wider text-[#94A3B8]">
                  Ownership Status
                </div>
                <div
                  className={`text-xs font-black truncate ${
                    isEquippedShowcase
                      ? 'text-emerald-400'
                      : isOwnedShowcase
                        ? 'text-amber-300'
                        : 'text-[#CBD5E1]'
                  }`}
                >
                  {isEquippedShowcase
                    ? `Equipped · ${showcaseCustom.registrationNumber}`
                    : isOwnedShowcase
                      ? 'Owned in Fleet'
                      : `Locked · ₹${showcaseSpec.price.toLocaleString('en-IN')}`}
                </div>
              </div>
            </div>

            <button
              onClick={() => handleCycleBus(1)}
              aria-label="Next bus"
              title="Next Bus"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/15 hover:border-amber-400/50 text-[#F8FAFC] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ChevronRight className="w-5 h-5 text-amber-400" />
            </button>
          </div>

          {/* 3D Vehicle View & Equip Controls */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              onClick={handleToggleRotate}
              aria-pressed={isAutoRotating}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                isAutoRotating
                  ? 'menu-amber-cta'
                  : 'bg-white/[0.04] hover:bg-white/10 border-white/15 text-[#E2E8F0]'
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
                  ? 'menu-amber-pill'
                  : 'bg-white/[0.04] hover:bg-white/10 border-white/15 text-[#E2E8F0]'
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
                  ? 'menu-amber-pill'
                  : 'bg-white/[0.04] hover:bg-white/10 border-white/15 text-[#E2E8F0]'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>View Interior</span>
            </button>

            {!isEquippedShowcase && (
              isOwnedShowcase ? (
                <button
                  onClick={() => onEquipBus?.(showcaseLivery.id)}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Equip Bus</span>
                </button>
              ) : (
                <button
                  onClick={onOpenShop}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-xl menu-amber-cta text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Unlock in Shop</span>
                </button>
              )
            )}
          </div>
        </div>
      </footer>

      {/* PROFESSIONAL GAME MODE SELECTION OVERLAY (Career Mode, Free Drive, Multiplayer, Route Mode) */}
      {modeSelectorOpen && (
        <div className="fixed inset-0 z-50 bg-[#07090D]/90 flex items-center justify-center safe-area-screen p-3 sm:p-5 pointer-events-auto">
          <div className="w-full max-w-4xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl menu-auto-panel text-[#F8FAFC] aaa-enter">
            <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-amber-400">
                  Tamil Nadu Transport Operations
                </div>
                <h2 className="font-heading text-xl sm:text-2xl tracking-wider uppercase text-[#F8FAFC] leading-none mt-0.5">
                  Select Game Mode
                </h2>
              </div>
              <button
                onClick={() => setModeSelectorOpen(false)}
                aria-label="Close mode selection"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {GAME_MODE_CATALOG.map((mode) => {
                const imgSrc = MODE_PREVIEW_IMAGES[mode.id];
                const imgFailed = Boolean(failedModeImages[mode.id]);
                const isSelected = selectedModeCard === mode.id;

                return (
                  <div
                    key={mode.id}
                    onClick={() => setSelectedModeCard(mode.id)}
                    className={`rounded-2xl overflow-hidden menu-auto-card flex flex-col justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400/70'
                        : 'hover:border-white/30'
                    }`}
                  >
                    <div className="relative aspect-video w-full bg-[#12161E] overflow-hidden">
                      {!imgFailed ? (
                        <img
                          src={imgSrc}
                          alt={`${mode.title} preview`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedModeImages((prev) => ({ ...prev, [mode.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-[linear-gradient(135deg,#12161D_0%,#1F2633_55%,#7C2D12_100%)] flex flex-col items-center justify-center gap-2 p-4">
                          <Bus className="w-10 h-10 text-amber-400" />
                          <span className="text-xs font-mono uppercase tracking-widest text-[#CBD5E1]">
                            {mode.title}
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D1016] via-[#0D1016]/25 to-transparent" />
                      <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#0B0D11]/85 border border-amber-400/40 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300">
                        {mode.accentTag}
                      </div>
                    </div>

                    <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[#94A3B8]">
                          {mode.subtitle}
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-[#F8FAFC] mt-0.5">
                          {mode.title}
                        </h3>
                        <p className="text-xs text-[#CBD5E1] leading-relaxed mt-1">
                          {mode.description}
                        </p>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLaunchGameMode(mode.id);
                        }}
                        className="min-h-[44px] w-full px-4 rounded-xl menu-amber-cta text-xs font-black uppercase tracking-wider flex items-center justify-between cursor-pointer"
                      >
                        <span>{mode.ctaLabel}</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS, QUICK ACCESS & DAILY MISSIONS POPOVER DRAWER */}
      {notificationsOpen && (
        <div className="fixed inset-0 z-50 bg-[#07090D]/80 flex justify-end safe-area-screen p-3 sm:p-4 pointer-events-auto">
          <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl menu-auto-panel text-[#F8FAFC] flex flex-col aaa-enter">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-black uppercase tracking-wider">
                  Dispatch Center &amp; Alerts
                </h2>
              </div>
              <button
                onClick={() => setNotificationsOpen(false)}
                aria-label="Close notifications"
                className="min-h-[36px] min-w-[36px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-3 overflow-y-auto">
              {/* Sub-Tabs */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl menu-auto-card">
                {(
                  [
                    { id: 'alerts', label: `Alerts (${alertCount})` },
                    { id: 'quick', label: 'Quick Access' },
                    { id: 'missions', label: `Missions (${dailyDoneCount}/${syncedDaily.missions.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setDrawerTab(t.id)}
                    className={`min-h-[36px] px-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      drawerTab === t.id
                        ? 'menu-amber-pill'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {drawerTab === 'alerts' && (
                <div className="space-y-2">
                  {notifications.length === 0 ? (
                    <div className="p-4 rounded-xl menu-auto-card text-center space-y-1">
                      <Check className="w-6 h-6 text-emerald-400 mx-auto" />
                      <div className="text-xs font-bold text-[#F8FAFC]">All Fleet Systems Nominal</div>
                      <p className="text-[11px] text-[#94A3B8]">
                        Your {equippedLivery.name} is roadworthy and ready for Tamil Nadu dispatch.
                      </p>
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        className="p-3 rounded-xl menu-auto-card space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {notif.severity === 'warning' ? (
                              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            ) : notif.severity === 'success' ? (
                              <Trophy className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <Award className="w-4 h-4 text-[#CBD5E1] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#F8FAFC]">{notif.title}</div>
                              <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                                {notif.detail}
                              </p>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleNotificationAction(notif.target)}
                          className="min-h-[36px] w-full px-3 rounded-lg bg-white/[0.06] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/50 text-[11px] font-bold text-amber-300 flex items-center justify-between cursor-pointer"
                        >
                          <span>{notif.actionLabel}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {drawerTab === 'quick' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl menu-auto-card space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[#94A3B8] uppercase font-mono">Last Played Route</span>
                      <span className="font-mono text-amber-400 font-bold">{lastRoute.code}</span>
                    </div>
                    <div className="text-xs font-black text-[#F8FAFC]">{lastRoute.titleEn}</div>
                    <div className="text-[11px] text-[#94A3B8]">
                      {lastRoute.stops.length} terminals · ₹{lastRoute.baseReward} base fare
                    </div>
                  </div>

                  <div className="p-3 rounded-xl menu-auto-card flex items-center gap-3">
                    <div className="w-16 rounded-lg bg-[#0B0D11] border border-white/10 p-1 shrink-0">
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
                      <div className="text-[10px] text-[#94A3B8]">Active Equipped Coach</div>
                      <div className="text-xs font-black text-[#F8FAFC] truncate">{equippedLivery.name}</div>
                      <div className="text-[10px] font-mono text-amber-400 truncate">
                        {equippedSpec.chassisModel}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                    <div className="p-2.5 rounded-xl menu-auto-card">
                      <div className="text-[10px] font-sans text-[#94A3B8]">Career Level</div>
                      <div className="text-sm font-black text-[#F8FAFC]">Lvl {levelInfo.level}</div>
                    </div>
                    <div className="p-2.5 rounded-xl menu-auto-card">
                      <div className="text-[10px] font-sans text-[#94A3B8]">Missions Done</div>
                      <div className="text-sm font-black text-emerald-400">{totalCompletedMissions}</div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl menu-auto-card space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[#94A3B8] font-semibold uppercase font-mono">Latest Achievement</span>
                      <span className="font-mono text-amber-400 tabular-nums">
                        {progress.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#F8FAFC]">
                      {latestAchievement ? latestAchievement.title : 'Ready for First Shift Badge'}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      {latestAchievement
                        ? latestAchievement.desc
                        : 'Complete your first Tamil Nadu terminal dispatch to unlock.'}
                    </div>
                  </div>
                </div>
              )}

              {drawerTab === 'missions' && (
                <DailyMissionsPanel
                  dailyMissions={progress.dailyMissions}
                  onClaimMission={onClaimDailyMission}
                  onClaimSweepBonus={onClaimDailySweep}
                  variant="compact"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* NEW GAME CONFIRMATION MODAL */}
      {newGameConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-[#07090D]/90 flex items-center justify-center safe-area-screen p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl menu-auto-panel text-[#F8FAFC] p-5 space-y-4 aaa-enter">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/40 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[#F8FAFC]">Start New Career?</h2>
                  <p className="text-xs text-[#94A3B8]">Tamil Nadu Bus Simulator</p>
                </div>
              </div>
              <button
                onClick={() => setNewGameConfirmOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Starting a new game resets your cash balance, XP level, trip logs, owned fleet vehicles,
              and customizations back to a fresh trainee shift in Coimbatore.
            </p>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl menu-auto-card text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={preserveSettingsOnReset}
                onChange={(e) => setPreserveSettingsOnReset(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              <span>Keep current Graphics, Audio &amp; Control settings</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setNewGameConfirmOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-[#F8FAFC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setNewGameConfirmOpen(false);
                  onNewGame(preserveSettingsOnReset);
                }}
                className="min-h-[44px] px-4 rounded-xl menu-amber-cta text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Confirm New Game
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRIVER CAREER ANALYTICS & SAFETY RECORD MODAL */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 bg-[#07090D]/92 flex items-center justify-center safe-area-screen p-3 pointer-events-auto">
          <div className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl menu-auto-panel text-[#F8FAFC] aaa-enter">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400 truncate">
                    {progress.companyName}
                  </div>
                  <h2 className="text-sm sm:text-base font-black text-[#F8FAFC] truncate">
                    {progress.driverName} · {levelInfo.rank}
                  </h2>
                </div>
              </div>
              <button
                onClick={() => setProfileOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 space-y-3">
              {/* Visual Analytics Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5 rounded-xl menu-auto-card p-3 flex items-center gap-3">
                  <svg viewBox="0 0 72 72" className="w-16 h-16 shrink-0">
                    <circle cx="36" cy="36" r="28" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
                    <circle
                      cx="36"
                      cy="36"
                      r="28"
                      fill="none"
                      stroke={driverStats.safetyScore >= 85 ? '#10b981' : driverStats.safetyScore >= 60 ? '#f59e0b' : '#ef4444'}
                      strokeWidth="6"
                      strokeDasharray="176"
                      strokeDashoffset={safetyDashOffset}
                      strokeLinecap="round"
                      transform="rotate(-90 36 36)"
                    />
                    <text x="36" y="40" textAnchor="middle" fill="#F8FAFC" fontSize="14" fontWeight="900" fontFamily="monospace">
                      {driverStats.safetyScore}%
                    </text>
                  </svg>
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase text-amber-400">Safety Index</div>
                    <div className="text-xs font-bold text-[#F8FAFC]">{driverStats.cleanTrips} Clean Trips</div>
                    <div className="text-[10px] text-[#94A3B8]">{driverStats.totalCrashes} Incidents</div>
                  </div>
                </div>

                <div className="sm:col-span-7 rounded-xl menu-auto-card p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="uppercase text-amber-400">Recent Trip Net Profit</span>
                    <span className="text-[#94A3B8]">{recentTrips.length} Logs</span>
                  </div>
                  {recentTrips.length === 0 ? (
                    <div className="text-[11px] text-[#94A3B8] py-3 text-center">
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
                              fill={trip.netProfit >= 0 ? '#F59E0B' : '#EF4444'}
                            />
                            <text
                              x={x + barW / 2}
                              y={52}
                              textAnchor="middle"
                              fill="#94A3B8"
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
                <div className="p-2 rounded-xl menu-auto-card">
                  <div className="text-[9px] text-[#94A3B8] font-sans">Safety Score</div>
                  <div
                    className={`text-sm font-black mt-0.5 ${
                      driverStats.safetyScore >= 85
                        ? 'text-emerald-400'
                        : driverStats.safetyScore >= 60
                          ? 'text-amber-400'
                          : 'text-red-400'
                    }`}
                  >
                    {driverStats.safetyScore}/100
                  </div>
                </div>
                <div className="p-2 rounded-xl menu-auto-card">
                  <div className="text-[9px] text-[#94A3B8] font-sans">Clean Trips</div>
                  <div className="text-sm font-black text-emerald-400 mt-0.5">{driverStats.cleanTrips}</div>
                </div>
                <div className="p-2 rounded-xl menu-auto-card">
                  <div className="text-[9px] text-[#94A3B8] font-sans">Incidents</div>
                  <div className="text-sm font-black text-amber-400 mt-0.5">{driverStats.totalCrashes}</div>
                </div>
                <div className="p-2 rounded-xl menu-auto-card">
                  <div className="text-[9px] text-[#94A3B8] font-sans">Trips Done</div>
                  <div className="text-sm font-black text-[#F8FAFC] mt-0.5">{progress.completedRoutesCount}</div>
                </div>
                <div className="p-2 rounded-xl menu-auto-card">
                  <div className="text-[9px] text-[#94A3B8] font-sans">Distance</div>
                  <div className="text-sm font-black text-amber-400 mt-0.5">
                    {progress.totalKmDriven.toFixed(1)}km
                  </div>
                </div>
                <div className="p-2 rounded-xl menu-auto-card">
                  <div className="text-[9px] text-[#94A3B8] font-sans">Passengers</div>
                  <div className="text-sm font-black text-[#F8FAFC] mt-0.5">
                    {progress.totalPassengersCarried}
                  </div>
                </div>
              </div>

              <div className="rounded-xl menu-auto-card p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#94A3B8]">
                    Career Level {levelInfo.level} Progress
                  </span>
                  <span className="font-mono text-amber-400 tabular-nums">
                    {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
                  </span>
                </div>
                <div className="h-2 rounded-md bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#EA580C] to-[#FBBF24]"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl menu-auto-card p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  <span>Passenger Reputation &amp; Reviews</span>
                  <span className="font-mono text-amber-400">
                    ★ {(progress.driverReputation ?? 4.2).toFixed(2)} / 5.0
                  </span>
                </div>
                {(progress.driverFeedbackLog || []).length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">
                    Complete scheduled trips to collect passenger reviews.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                    {(progress.driverFeedbackLog || []).slice(0, 4).map((note, idx) => (
                      <div key={idx} className="px-2 py-1 rounded-lg bg-white/5 text-[11px] text-[#F8FAFC]">
                        {note}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl menu-auto-card p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  <span>Recent Accident &amp; Inspection Log ({crashHistory.length})</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#94A3B8]">
                    <Fuel className="w-3 h-3 text-amber-400" />
                    {showcaseSpec.fuelCapacityLiters}L BS6
                  </span>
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
                                ? 'text-red-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {c.severity}
                          </span>
                          <span className="text-[#F8FAFC] font-semibold truncate">{c.collisionType}</span>
                        </div>
                        <span className="font-mono text-[#94A3B8] shrink-0 tabular-nums">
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
