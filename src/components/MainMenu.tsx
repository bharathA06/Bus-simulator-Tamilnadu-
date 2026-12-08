import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  ChevronRight,
  CloudRain,
  Compass,
  Map,
  Maximize2,
  Minimize2,
  Moon,
  Play,
  Power,
  Route,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { BUS_LIVERIES, ROUTES, TimeOfDayId, WeatherId } from '../game/constants';
import { DailyMissionMetric } from '../game/dailyMissions';
import {
  GameMode,
  PlayerProgress,
  createDefaultVehicleCondition,
  getCareerLevel,
  getEffectiveBusCustomization,
} from '../game/gameStore';
import { BusCoachArtwork } from './BusCoachArtwork';
import { DailyMissionsPanel } from './DailyMissionsPanel';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  progress: PlayerProgress;
  isMuted: boolean;
  onToggleMute: () => void;
  onSelectMode: (mode: GameMode) => void;
  onContinueJourney?: () => void;
  onOpenMapPlanner: (focus: 'map' | 'route') => void;
  onOpenGarage: () => void;
  onOpenShop: () => void;
  onOpenDepot: () => void;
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
  isMuted,
  onToggleMute,
  onSelectMode,
  onContinueJourney,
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
  const [rightTab, setRightTab] = useState<'missions' | 'coach'>('missions');
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeAtmosphere, setActiveAtmosphere] = useState<AtmosphereChoice>(() => {
    if (progress.settings.preferredWeather === 'rain' || progress.settings.preferredWeather === 'thunderstorm') {
      return 'rain';
    }
    if (progress.settings.preferredWeather === 'fog') return 'fog';
    if (progress.settings.preferredTimeOfDay === 'night') return 'night';
    return 'day';
  });

  const activeLivery =
    BUS_LIVERIES.find((b) => b.id === progress.selectedBusId) || BUS_LIVERIES[0];
  const activeCustom = getEffectiveBusCustomization(progress, activeLivery.id);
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
      // Ignore browser fullscreen restriction in iframe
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

  const secondaryNav = [
    { label: 'Map', sub: '23 Hubs', icon: Map, color: 'text-[#C8A45B]', bg: 'bg-[#C8A45B]/12', onClick: () => onOpenMapPlanner('map') },
    { label: 'Routes', sub: `${ROUTES.length} Lines`, icon: Route, color: 'text-[#C8A45B]', bg: 'bg-[#C8A45B]/12', onClick: () => onOpenMapPlanner('route') },
    {
      label: 'Garage',
      sub: vehicleCondition.overall < 85 ? `${vehicleCondition.overall}% Cond` : '3D Showroom',
      icon: Wrench,
      color: vehicleCondition.overall < 60 ? 'text-[#D9534F]' : 'text-[#C8A45B]',
      bg: vehicleCondition.overall < 60 ? 'bg-[#D9534F]/15' : 'bg-[#C8A45B]/12',
      onClick: onOpenGarage,
    },
    { label: 'Shop', sub: 'Dealership', icon: ShoppingBag, color: 'text-[#E09F3E]', bg: 'bg-[#E09F3E]/12', onClick: onOpenShop },
    { label: 'Depot', sub: 'Dispatch', icon: Building2, color: 'text-[#F5F3ED]', bg: 'bg-[#222329]', onClick: onOpenDepot },
    { label: 'Multiplayer', sub: 'Convoy Sync', icon: Users, color: 'text-[#C8A45B]', bg: 'bg-[#C8A45B]/12', onClick: onOpenMultiplayer },
    { label: 'Settings', sub: 'HUD & Audio', icon: Settings, color: 'text-[#F5F3ED]', bg: 'bg-[#222329]', onClick: onOpenSettings },
    { label: 'Exit Shift', sub: 'Standby', icon: Power, color: 'text-[#D9534F]', bg: 'bg-[#D9534F]/12', onClick: onExitApp, danger: true },
  ];

  // Career Profit Bars for SVG Analytics Chart
  const recentTrips = progress.tripLogs.slice(0, 6).reverse();
  const maxAbsProfit = Math.max(
    500,
    ...recentTrips.map((t) => Math.abs(t.netProfit))
  );
  const safetyDashOffset = 176 - (176 * Math.max(0, Math.min(100, driverStats.safetyScore))) / 100;

  return (
    <div className="fixed inset-0 h-[100dvh] z-20 flex flex-col justify-between safe-area-screen lg:p-5 overflow-hidden pointer-events-none select-none bg-gradient-to-r from-[#101114]/92 via-[#101114]/28 to-[#101114]/55">
      {/* Top Luxury Command Bar */}
      <header className="flex items-center justify-between gap-2 shrink-0 aaa-enter pointer-events-auto">
        <div className="flex items-center gap-2.5 aaa-panel border-[#C8A45B]/30 rounded-xl lg:rounded-2xl px-2.5 lg:px-3.5 py-1.5 lg:py-2 min-w-0">
          <div className="px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-lg bg-gradient-to-r from-[#C8A45B] to-[#A98A4E] text-[#101114] font-mono font-black text-xs tracking-wider shrink-0 shadow">
            TN
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-lg sm:text-xl lg:text-2xl tracking-wide text-[#F5F3ED] leading-none truncate">
              Tamil Nadu Bus Simulator
            </h1>
            <p className="hidden lg:block text-[11px] text-[#C8A45B] font-medium truncate">
              தமிழ்நாடு பேருந்து சிமுலேட்டர் · TNSTC · SETC · Signature Edition
            </p>
          </div>
        </div>

        {/* Driver Stats, Showroom Atmosphere, Balance, Fullscreen, Mute */}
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
                    title={`Preview ${at.label} 3D Showroom Atmosphere`}
                    className={`min-h-[30px] px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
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
              className={`min-h-[40px] sm:min-h-[44px] px-2.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors ${
                vehicleCondition.overall < 50
                  ? 'bg-red-950/90 border-red-500/50 text-red-200 hover:bg-red-900/80'
                  : 'bg-[#222329] border-[#E09F3E]/50 text-[#E09F3E] hover:bg-[#2a2b33]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[10px] sm:text-xs font-mono font-bold tabular-nums">
                {vehicleCondition.overall}%
              </span>
            </button>
          )}

          <button
            onClick={() => setProfileOpen(true)}
            title="Driver Career & Safety Record"
            className="min-h-[40px] sm:min-h-[44px] aaa-panel hover:border-[#C8A45B]/55 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center gap-2 cursor-pointer transition-colors text-left"
          >
            <Award className="w-4 h-4 text-[#C8A45B] shrink-0" />
            <div className="hidden sm:block">
              <div className="text-[10px] text-[#A6A6A6] font-semibold leading-none">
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

          <div className="aaa-panel border-[#C8A45B]/30 rounded-xl px-2.5 sm:px-3.5 py-1.5">
            <div className="text-[9px] sm:text-[10px] text-[#A6A6A6] font-semibold leading-none">Balance</div>
            <div className="text-xs sm:text-sm font-black text-emerald-400 font-mono tabular-nums mt-0.5">
              ₹{progress.money.toLocaleString('en-IN')}
            </div>
          </div>

          <PWAInstallButton />

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Gameplay'}
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] p-2 rounded-xl aaa-panel hover:border-[#C8A45B]/45 text-[#F5F3ED] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-[#C8A45B]" /> : <Maximize2 className="w-4 h-4 text-[#A6A6A6]" />}
          </button>

          <button
            onClick={onToggleMute}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] p-2 rounded-xl aaa-panel hover:border-[#C8A45B]/45 text-[#F5F3ED] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-[#D9534F]" /> : <Volume2 className="w-4 h-4 text-[#C8A45B]" />}
          </button>
        </div>
      </header>

      {/* Main Landscape Workspace: Compact Left Dock + Open Center 3D Bus Showcase + Right Panel */}
      <div className="flex-1 min-h-0 grid grid-cols-12 items-center gap-2.5 lg:gap-4 py-1 lg:py-2 aaa-enter">
        {/* Compact Left Navigation Rail (keeps center 3D bus viewport unobstructed) */}
        <nav className="col-span-5 lg:col-span-4 flex flex-col gap-1.5 lg:gap-2 pointer-events-auto">
          {hasSavedProgress && onContinueJourney && (
            <button
              onClick={onContinueJourney}
              className="min-h-[44px] lg:min-h-[54px] group flex items-center justify-between px-3 py-2 lg:px-4 lg:py-2.5 rounded-xl lg:rounded-2xl sim-btn-amber transition-all cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-xl bg-[#101114]/20 flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 lg:w-5 lg:h-5 fill-[#101114] text-[#101114]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm lg:text-base font-black tracking-tight leading-tight truncate">
                    Continue Journey
                  </div>
                  <div className="text-[10px] lg:text-[11px] font-bold text-[#101114]/80 truncate">
                    {lastRoute.code} · {lastRoute.titleEn} · {activeLivery.name}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#101114]/80 group-hover:translate-x-1 transition-transform shrink-0" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onSelectMode('career')}
              className={`min-h-[44px] lg:min-h-[54px] group flex items-center justify-between p-2 lg:p-3 rounded-xl lg:rounded-2xl text-left transition-all cursor-pointer ${
                hasSavedProgress
                  ? 'aaa-panel hover:border-[#C8A45B]/55 text-[#F5F3ED]'
                  : 'sim-btn-amber'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    hasSavedProgress ? 'bg-[#C8A45B]/15 border border-[#C8A45B]/35' : 'bg-[#101114]/15'
                  }`}
                >
                  <Trophy
                    className={`w-4 h-4 ${
                      hasSavedProgress ? 'text-[#C8A45B]' : 'text-[#101114]'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs lg:text-sm font-black tracking-tight truncate">Career Mode</div>
                  <div
                    className={`text-[9px] lg:text-[10px] truncate ${
                      hasSavedProgress ? 'text-[#A6A6A6]' : 'text-[#101114]/80 font-semibold'
                    }`}
                  >
                    Trips &amp; XP
                  </div>
                </div>
              </div>
              <ChevronRight
                className={`w-4 h-4 group-hover:translate-x-1 transition-transform shrink-0 hidden xl:block ${
                  hasSavedProgress ? 'text-[#C8A45B]' : 'text-[#101114]/80'
                }`}
              />
            </button>

            <button
              onClick={() => onSelectMode('free')}
              className="min-h-[44px] lg:min-h-[54px] group flex items-center justify-between p-2 lg:p-3 rounded-xl lg:rounded-2xl aaa-panel hover:border-[#C8A45B]/50 text-left text-[#F5F3ED] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#C8A45B]/12 border border-[#C8A45B]/30 flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4 text-[#C8A45B]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs lg:text-sm font-bold tracking-tight truncate">Free Mode</div>
                  <div className="text-[9px] lg:text-[10px] text-[#A6A6A6] truncate">23 TN Hubs</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#A6A6A6] group-hover:translate-x-1 transition-transform shrink-0 hidden xl:block" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-1.5">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`min-h-[40px] lg:min-h-[48px] flex items-center gap-1.5 p-1.5 lg:p-2 rounded-xl aaa-panel text-left text-[#F5F3ED] transition-colors cursor-pointer ${
                    item.danger ? 'hover:bg-red-950/70 hover:border-red-500/45' : 'hover:border-[#C8A45B]/45 hover:bg-[#222329]'
                  }`}
                >
                  <div className={`w-6 h-6 lg:w-7 lg:h-7 rounded-lg ${item.bg} flex items-center justify-center shrink-0`}>
                    <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] lg:text-[11px] font-bold truncate whitespace-nowrap">{item.label}</div>
                    <div className="hidden xl:block text-[9px] text-[#A6A6A6] truncate">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Center Open 3D Showroom Window (pointer-events-none lets user drag/orbit canvas freely) */}
        <div className="hidden lg:flex lg:col-span-4 h-full items-end justify-center pb-2 pointer-events-none">
          <div className="px-3 py-1 rounded-full bg-[#101114]/75 border border-[#C8A45B]/30 text-[10px] font-mono text-[#C8A45B] tracking-wider uppercase">
            {activeLivery.name} · Drag Viewport to Orbit
          </div>
        </div>

        {/* Right Column: Compact Card Preserving Open Center 3D Bus Showcase */}
        <div className="col-span-7 lg:col-span-4 lg:max-w-sm lg:ml-auto w-full flex flex-col gap-1.5 min-h-0 self-start lg:self-center pointer-events-auto">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl aaa-panel shrink-0">
            <button
              onClick={() => setRightTab('missions')}
              className={`min-h-[30px] sm:min-h-[34px] px-2 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                rightTab === 'missions'
                  ? 'lux-btn-gold'
                  : 'text-[#A6A6A6] hover:text-[#F5F3ED] hover:bg-white/5'
              }`}
            >
              Daily Missions
            </button>
            <button
              onClick={() => setRightTab('coach')}
              className={`min-h-[30px] sm:min-h-[34px] px-2 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                rightTab === 'coach'
                  ? 'lux-btn-gold'
                  : 'text-[#A6A6A6] hover:text-[#F5F3ED] hover:bg-white/5'
              }`}
            >
              Active Coach
            </button>
          </div>

          {rightTab === 'missions' ? (
            <DailyMissionsPanel
              dailyMissions={progress.dailyMissions}
              onClaimMission={onClaimDailyMission}
              onClaimSweepBonus={onClaimDailySweep}
              variant="compact"
            />
          ) : (
            <div className="aaa-panel rounded-2xl p-2.5 lg:p-4 w-full space-y-2 lg:space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono uppercase tracking-wider text-[#C8A45B] font-bold">
                  Active Fleet Coach
                </span>
                <span className="text-[#A6A6A6] font-semibold">{activeLivery.busClass}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-24 lg:w-28 rounded-xl sim-card p-1 shrink-0">
                  <BusCoachArtwork
                    livery={activeLivery}
                    bodyColorHex={activeCustom.bodyColorHex}
                    stripeColorHex={activeCustom.stripeColorHex}
                    registrationNumber={activeCustom.registrationNumber}
                    wheelStyleId={activeCustom.wheelStyleId}
                    headlightStyleId={activeCustom.headlightStyleId}
                    compact
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#F5F3ED] truncate">{activeLivery.name}</div>
                  <div className="text-xs text-[#A6A6A6] truncate">
                    {activeLivery.ledEnglish} · {activeCustom.registrationNumber}
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-white/10 grid grid-cols-4 gap-1.5 text-center">
                <div>
                  <div className="text-[10px] text-[#A6A6A6]">Trips</div>
                  <div className="text-xs sm:text-sm font-bold text-[#F5F3ED] font-mono tabular-nums">
                    {progress.completedRoutesCount}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#A6A6A6]">Distance</div>
                  <div className="text-xs sm:text-sm font-bold text-[#F5F3ED] font-mono tabular-nums">
                    {progress.totalKmDriven.toFixed(1)}km
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#A6A6A6]">Fleet</div>
                  <div className="text-xs sm:text-sm font-bold text-[#C8A45B] font-mono tabular-nums">
                    {progress.ownedBusIds.length}/{BUS_LIVERIES.length}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#A6A6A6]">Cond.</div>
                  <div
                    className={`text-xs sm:text-sm font-bold font-mono tabular-nums ${
                      vehicleCondition.overall < 50
                        ? 'text-[#D9534F]'
                        : vehicleCondition.overall < 80
                          ? 'text-[#E09F3E]'
                          : 'text-emerald-400'
                    }`}
                  >
                    {vehicleCondition.overall}%
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Hint */}
      <footer className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#A6A6A6] shrink-0 pointer-events-auto">
        <div className="flex items-center gap-2 min-w-0 aaa-panel rounded-lg px-2.5 py-1">
          <Map className="w-3.5 h-3.5 text-[#C8A45B] shrink-0" />
          <span className="truncate">
            Active: <strong className="text-[#F5F3ED]">{activeLivery.name}</strong> · Coimbatore · Ooty · Chennai · Madurai · Kanyakumari
          </span>
        </div>
        <span className="hidden md:inline font-mono text-[11px] text-[#A6A6A6] shrink-0">
          23 Terminals · 3 Mountain Ghats · Luxury Showroom Edition
        </span>
      </footer>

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
