import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  ChevronRight,
  Compass,
  Map,
  Maximize2,
  Minimize2,
  Power,
  Route,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { BUS_LIVERIES, ROUTES } from '../game/constants';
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
  onOpenMapPlanner: (focus: 'map' | 'route') => void;
  onOpenGarage: () => void;
  onOpenShop: () => void;
  onOpenDepot: () => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onClaimDailyMission: (missionId: DailyMissionMetric) => void;
  onClaimDailySweep: () => void;
  onExitApp: () => void;
}

export function MainMenu({
  progress,
  isMuted,
  onToggleMute,
  onSelectMode,
  onOpenMapPlanner,
  onOpenGarage,
  onOpenShop,
  onOpenDepot,
  onOpenMultiplayer,
  onOpenSettings,
  onClaimDailyMission,
  onClaimDailySweep,
  onExitApp,
}: MainMenuProps) {
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' ? !!document.fullscreenElement : false
  );
  const [rightTab, setRightTab] = useState<'missions' | 'coach'>('missions');
  const [profileOpen, setProfileOpen] = useState(false);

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

  const secondaryNav = [
    { label: 'Map', sub: '23 Hubs', icon: Map, color: 'text-emerald-400', bg: 'bg-emerald-500/15', onClick: () => onOpenMapPlanner('map') },
    { label: 'Routes', sub: `${ROUTES.length} Lines`, icon: Route, color: 'text-amber-400', bg: 'bg-amber-500/15', onClick: () => onOpenMapPlanner('route') },
    {
      label: 'Garage',
      sub: vehicleCondition.overall < 85 ? `${vehicleCondition.overall}% Cond` : 'Tuning',
      icon: Wrench,
      color: vehicleCondition.overall < 60 ? 'text-red-400' : vehicleCondition.overall < 85 ? 'text-amber-400' : 'text-sky-400',
      bg: vehicleCondition.overall < 60 ? 'bg-red-500/15' : 'bg-sky-500/15',
      onClick: onOpenGarage,
    },
    { label: 'Shop', sub: 'Fleet', icon: ShoppingBag, color: 'text-amber-400', bg: 'bg-amber-500/15', onClick: onOpenShop },
    { label: 'Depot', sub: 'Dispatch', icon: Building2, color: 'text-emerald-400', bg: 'bg-emerald-500/15', onClick: onOpenDepot },
    { label: 'Convoy', sub: 'Sync', icon: Users, color: 'text-sky-400', bg: 'bg-sky-500/15', onClick: onOpenMultiplayer },
    { label: 'Settings', sub: 'Controls', icon: Settings, color: 'text-neutral-300', bg: 'bg-neutral-700/40', onClick: onOpenSettings },
    { label: 'Exit Shift', sub: 'Standby', icon: Power, color: 'text-red-400', bg: 'bg-red-500/15', onClick: onExitApp, danger: true },
  ];

  return (
    <div className="fixed inset-0 h-[100dvh] z-20 flex flex-col justify-between safe-area-screen lg:p-5 overflow-hidden pointer-events-auto select-none bg-gradient-to-r from-neutral-950/92 via-neutral-950/60 to-neutral-950/30">
      {/* Top ETS2-Style Command Bar */}
      <header className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 bg-neutral-900/92 border border-white/10 rounded-xl lg:rounded-2xl px-2.5 lg:px-3 py-1.5 lg:py-2 shadow-lg min-w-0">
          <div className="px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-lg bg-amber-400 text-neutral-950 font-mono font-black text-xs tracking-wider shrink-0">
            TN
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-lg sm:text-xl lg:text-2xl tracking-wide text-white leading-none truncate">
              Tamil Nadu Bus Simulator
            </h1>
            <p className="hidden lg:block text-[11px] text-amber-300/90 font-medium truncate">
              தமிழ்நாடு பேருந்து சிமுலேட்டர் · Kovai Mass City Drive
            </p>
          </div>
        </div>

        {/* Driver Stats, Bus Condition Alert, Bank Balance, PWA Install & Fullscreen */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {vehicleCondition.overall < 85 && (
            <button
              onClick={onOpenGarage}
              title="Open Garage Workshop"
              className={`min-h-[40px] sm:min-h-[44px] px-2.5 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors ${
                vehicleCondition.overall < 50
                  ? 'bg-red-950/90 border-red-500/50 text-red-200 hover:bg-red-900/80'
                  : 'bg-amber-950/90 border-amber-500/50 text-amber-200 hover:bg-amber-900/80'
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
            className="min-h-[40px] sm:min-h-[44px] bg-neutral-900/92 hover:bg-neutral-800 border border-white/10 rounded-xl px-2.5 sm:px-3 py-1.5 flex items-center gap-2 cursor-pointer transition-colors text-left"
          >
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="hidden sm:block">
              <div className="text-[10px] text-neutral-400 font-semibold leading-none">
                Lvl {levelInfo.level} · Safety {driverStats.safetyScore}%
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-bold text-white leading-none">{progress.driverName}</span>
                <div className="w-12 h-1.5 rounded-sm bg-white/10 overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
            </div>
            <span className="sm:hidden text-[11px] font-mono font-bold text-amber-300 tabular-nums">
              L{levelInfo.level}
            </span>
          </button>

          <div className="bg-neutral-900/92 border border-emerald-500/30 rounded-xl px-2.5 sm:px-3.5 py-1.5">
            <div className="text-[9px] sm:text-[10px] text-emerald-300 font-semibold leading-none">Balance</div>
            <div className="text-xs sm:text-sm font-black text-white font-mono tabular-nums mt-0.5">
              ₹{progress.money.toLocaleString('en-IN')}
            </div>
          </div>

          <PWAInstallButton />

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Gameplay'}
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] p-2 rounded-xl bg-neutral-900/92 hover:bg-neutral-800 border border-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-amber-300" /> : <Maximize2 className="w-4 h-4 text-neutral-200" />}
          </button>

          <button
            onClick={onToggleMute}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] p-2 rounded-xl bg-neutral-900/92 hover:bg-neutral-800 border border-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </header>

      {/* Main Landscape Workspace: Left Nav Dock + Right Tabbed Missions/Coach Panel */}
      <div className="flex-1 min-h-0 grid grid-cols-12 items-center gap-2.5 lg:gap-5 py-1 lg:py-2">
        {/* Left Navigation Dock */}
        <nav className="col-span-7 flex flex-col gap-1.5 lg:gap-2.5">
          <div className="grid grid-cols-2 gap-1.5 lg:gap-2">
            <button
              onClick={() => onSelectMode('career')}
              className="min-h-[44px] lg:min-h-[60px] group flex items-center justify-between p-2 lg:p-3.5 rounded-xl lg:rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 border border-emerald-400/40 text-left text-white shadow-xl transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 lg:gap-2.5 min-w-0">
                <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 lg:w-5 lg:h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs lg:text-base font-black tracking-tight truncate">Career Mode</div>
                  <div className="text-[10px] lg:text-[11px] text-emerald-100 truncate">Scheduled trips &amp; XP</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-white/80 group-hover:translate-x-1 transition-transform shrink-0 hidden lg:block" />
            </button>

            <button
              onClick={() => onSelectMode('free')}
              className="min-h-[44px] lg:min-h-[60px] group flex items-center justify-between p-2 lg:p-3.5 rounded-xl lg:rounded-2xl bg-neutral-900/92 hover:bg-neutral-800 border border-white/15 text-left text-white shadow-lg transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2 lg:gap-2.5 min-w-0">
                <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4 lg:w-5 lg:h-5 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs lg:text-base font-bold tracking-tight truncate">Free Mode</div>
                  <div className="text-[10px] lg:text-[11px] text-neutral-300 truncate">Open-world 23 hubs</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-1 transition-transform shrink-0 hidden lg:block" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 lg:gap-2">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`min-h-[40px] lg:min-h-[54px] flex items-center gap-1.5 lg:gap-2 p-1.5 lg:p-2.5 rounded-xl bg-neutral-900/92 border border-white/10 text-left text-white transition-colors cursor-pointer ${
                    item.danger ? 'hover:bg-red-950/70 hover:border-red-500/40' : 'hover:bg-neutral-800'
                  }`}
                >
                  <div className={`w-6 h-6 lg:w-8 lg:h-8 rounded-lg ${item.bg} flex items-center justify-center shrink-0`}>
                    <Icon className={`w-3.5 h-3.5 lg:w-4 lg:h-4 ${item.color}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] sm:text-[11px] lg:text-xs font-bold truncate whitespace-nowrap">{item.label}</div>
                    <div className="hidden lg:block text-[10px] text-neutral-400 truncate">{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Right Column: Segmented Switcher for Daily Missions & Active Coach (zero overflow on all heights) */}
        <div className="col-span-5 flex flex-col gap-1.5 min-h-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-900/94 border border-white/10 shrink-0">
            <button
              onClick={() => setRightTab('missions')}
              className={`min-h-[30px] sm:min-h-[34px] px-2 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                rightTab === 'missions'
                  ? 'bg-emerald-600 text-white'
                  : 'text-neutral-300 hover:bg-white/5'
              }`}
            >
              Daily Missions
            </button>
            <button
              onClick={() => setRightTab('coach')}
              className={`min-h-[30px] sm:min-h-[34px] px-2 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                rightTab === 'coach'
                  ? 'bg-amber-500 text-neutral-950'
                  : 'text-neutral-300 hover:bg-white/5'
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
            <div className="bg-neutral-900/92 border border-white/10 rounded-2xl p-2.5 lg:p-4 w-full shadow-xl space-y-2 lg:space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono uppercase tracking-wider text-amber-400">
                  Active Fleet Coach
                </span>
                <span className="text-neutral-300 font-semibold">{activeLivery.busClass}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-24 lg:w-28 rounded-xl bg-neutral-950/85 border border-white/10 p-1 shrink-0">
                  <BusCoachArtwork
                    livery={activeLivery}
                    bodyColorHex={activeCustom.bodyColorHex}
                    stripeColorHex={activeCustom.stripeColorHex}
                    registrationNumber={activeCustom.registrationNumber}
                    wheelStyleId={activeCustom.wheelStyleId}
                    compact
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{activeLivery.name}</div>
                  <div className="text-xs text-neutral-400 truncate">
                    {activeLivery.ledEnglish} · {activeCustom.registrationNumber}
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-white/10 grid grid-cols-4 gap-1.5 text-center">
                <div>
                  <div className="text-[10px] text-neutral-400">Trips</div>
                  <div className="text-xs sm:text-sm font-bold text-white font-mono tabular-nums">
                    {progress.completedRoutesCount}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-400">Distance</div>
                  <div className="text-xs sm:text-sm font-bold text-white font-mono tabular-nums">
                    {progress.totalKmDriven.toFixed(1)}km
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-400">Fleet</div>
                  <div className="text-xs sm:text-sm font-bold text-emerald-400 font-mono tabular-nums">
                    {progress.ownedBusIds.length}/{BUS_LIVERIES.length}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-400">Cond.</div>
                  <div
                    className={`text-xs sm:text-sm font-bold font-mono tabular-nums ${
                      vehicleCondition.overall < 50
                        ? 'text-red-400'
                        : vehicleCondition.overall < 80
                          ? 'text-amber-300'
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
      <footer className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-neutral-400 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Map className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">
            Active: <strong className="text-neutral-200">{activeLivery.name}</strong> · Coimbatore · Ooty · Chennai · Madurai · Kanyakumari
          </span>
        </div>
        <span className="hidden md:inline font-mono text-[11px] text-neutral-500 shrink-0">
          23 Terminals · 3 Mountain Ghats
        </span>
      </footer>

      {/* Driver Career & Safety Record Modal */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/92 flex items-center justify-center safe-area-screen p-3">
          <div className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl bg-neutral-900 border border-white/15 shadow-2xl text-white">
            <div className="px-4 py-2.5 bg-neutral-950 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 truncate">
                    {progress.companyName}
                  </div>
                  <h2 className="text-sm sm:text-base font-black text-white truncate">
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
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono tabular-nums">
                <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                  <div className="text-[9px] text-neutral-400 font-sans">Safety Score</div>
                  <div
                    className={`text-sm font-black mt-0.5 ${
                      driverStats.safetyScore >= 85
                        ? 'text-emerald-400'
                        : driverStats.safetyScore >= 60
                          ? 'text-amber-300'
                          : 'text-red-400'
                    }`}
                  >
                    {driverStats.safetyScore}/100
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                  <div className="text-[9px] text-neutral-400 font-sans">Clean Trips</div>
                  <div className="text-sm font-black text-emerald-400 mt-0.5">{driverStats.cleanTrips}</div>
                </div>
                <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                  <div className="text-[9px] text-neutral-400 font-sans">Incidents</div>
                  <div className="text-sm font-black text-amber-300 mt-0.5">{driverStats.totalCrashes}</div>
                </div>
                <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                  <div className="text-[9px] text-neutral-400 font-sans">Trips Done</div>
                  <div className="text-sm font-black text-white mt-0.5">{progress.completedRoutesCount}</div>
                </div>
                <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                  <div className="text-[9px] text-neutral-400 font-sans">Distance</div>
                  <div className="text-sm font-black text-sky-300 mt-0.5">
                    {progress.totalKmDriven.toFixed(1)}km
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                  <div className="text-[9px] text-neutral-400 font-sans">Passengers</div>
                  <div className="text-sm font-black text-white mt-0.5">
                    {progress.totalPassengersCarried}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-neutral-950 border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-300">
                    Career Level {levelInfo.level} Progress
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
                  </span>
                </div>
                <div className="h-2 rounded-md bg-white/10 overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
                </div>
              </div>

              <div className="rounded-xl bg-neutral-950 border border-white/10 p-3 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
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
                                ? 'text-red-400'
                                : 'text-amber-300'
                            }`}
                          >
                            {c.severity}
                          </span>
                          <span className="text-white font-semibold truncate">{c.collisionType}</span>
                        </div>
                        <span className="font-mono text-neutral-400 shrink-0 tabular-nums">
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
