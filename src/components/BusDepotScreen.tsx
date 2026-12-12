import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  Bus,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  History,
  Lock,
  MapPin,
  Play,
  ShieldCheck,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { BUS_LIVERIES, ROUTES, RouteDefinition, TimeOfDayId, WeatherId } from '../game/constants';
import { DailyMissionMetric, getMissionDef, syncDailyMissionsState } from '../game/dailyMissions';
import { ALL_CITY_TERMINAL_SPECS } from '../game/terminalSystem';
import {
  createDefaultVehicleDocuments,
  evaluateDocumentCompliance,
} from '../game/controlRoomSystem';
import {
  ACHIEVEMENTS,
  BUS_SHOP_SPECS,
  COMPANY_DEPOTS,
  COMPANY_DRIVER_CANDIDATES,
  PlayerProgress,
  VehicleDocumentKey,
  calculateRepairCost,
  calculateWashCost,
  getCareerLevel,
  getCompanyDepotBonusPct,
  getCompanyTotalBays,
  getEffectiveBusCustomization,
} from '../game/gameStore';
import { BusCoachArtwork } from './BusCoachArtwork';
import { DailyMissionsPanel } from './DailyMissionsPanel';

export type DepotTabId =
  | 'dispatch'
  | 'terminals'
  | 'missions'
  | 'fleet'
  | 'company'
  | 'logs'
  | 'awards';

interface BusDepotScreenProps {
  progress: PlayerProgress;
  initialTab?: DepotTabId;
  onBack: () => void;
  onRepairBus: () => void;
  onWashBus: () => void;
  onLaunchScheduledRoute: (
    route: RouteDefinition,
    timeOfDay: TimeOfDayId,
    weather: WeatherId
  ) => void;
  onAssignBusRoute?: (busId: string, routeId: string) => void;
  onHireDriver?: (candidateId: string) => void;
  onAssignDriverBus?: (driverId: string, busId: string | null) => void;
  onUnlockDepot?: (depotId: string) => void;
  onRunFleetShift?: () => void;
  onRenameCompany?: (name: string) => void;
  onOpenGarage: () => void;
  onClaimDailyMission: (missionId: DailyMissionMetric) => void;
  onClaimDailySweep: () => void;
  onRenewDocument?: (docKey: VehicleDocumentKey) => void;
  onUpgradePermit?: () => void;
}

export function BusDepotScreen({
  progress,
  initialTab = 'dispatch',
  onBack,
  onRepairBus,
  onWashBus,
  onLaunchScheduledRoute,
  onAssignBusRoute,
  onHireDriver,
  onAssignDriverBus,
  onUnlockDepot,
  onRunFleetShift,
  onRenameCompany,
  onOpenGarage,
  onClaimDailyMission,
  onClaimDailySweep,
  onRenewDocument,
  onUpgradePermit,
}: BusDepotScreenProps) {
  const [tab, setTab] = useState<DepotTabId>(initialTab);
  const [dispatchPage, setDispatchPage] = useState(0);
  const [terminalsPage, setTerminalsPage] = useState(0);
  const [terminalFilter, setTerminalFilter] = useState<'all' | 'mega' | 'major' | 'hill' | 'regional'>('all');
  const [logsPage, setLogsPage] = useState(0);
  const [awardsPage, setAwardsPage] = useState(0);
  const [companyDraft, setCompanyDraft] = useState(progress.companyName);
  const [shiftNotice, setShiftNotice] = useState<string | null>(null);

  const syncedDaily = syncDailyMissionsState(progress.dailyMissions);
  const completedMissionsCount = syncedDaily.missions.filter(
    (m) => m.progress >= getMissionDef(m.id).target
  ).length;
  const levelInfo = getCareerLevel(progress.xp);
  const activeBus =
    BUS_LIVERIES.find((b) => b.id === progress.selectedBusId) || BUS_LIVERIES[0];
  const activeSpec =
    BUS_SHOP_SPECS.find((s) => s.liveryId === activeBus.id) || BUS_SHOP_SPECS[0];
  const activeCustom = getEffectiveBusCustomization(progress, activeBus.id);
  const repairCost = calculateRepairCost(progress.vehicleHealthPct);
  const washCost = calculateWashCost(progress.dirtinessPct);

  const scheduleShifts: Array<{ shift: string; tod: TimeOfDayId; weather: WeatherId }> = [
    { shift: '06:15 AM Express', tod: 'day', weather: 'sunny' },
    { shift: '09:30 AM Ghat', tod: 'day', weather: 'cloudy' },
    { shift: '04:45 PM Misty', tod: 'sunset', weather: 'fog' },
    { shift: '07:10 PM Monsoon', tod: 'night', weather: 'rain' },
    { shift: '08:30 PM Hill', tod: 'sunset', weather: 'cloudy' },
    { shift: '10:15 PM SETC', tod: 'night', weather: 'sunny' },
    { shift: '11:00 PM Coast', tod: 'night', weather: 'cloudy' },
  ];

  const DISPATCH_PER_PAGE = 3;
  const totalDispatchPages = Math.max(1, Math.ceil(ROUTES.length / DISPATCH_PER_PAGE));
  const safeDispatchPage = Math.min(dispatchPage, totalDispatchPages - 1);
  const visibleRoutes = ROUTES.slice(
    safeDispatchPage * DISPATCH_PER_PAGE,
    safeDispatchPage * DISPATCH_PER_PAGE + DISPATCH_PER_PAGE
  );

  const LOGS_PER_PAGE = 4;
  const totalLogsPages = Math.max(1, Math.ceil(progress.tripLogs.length / LOGS_PER_PAGE));
  const safeLogsPage = Math.min(logsPage, totalLogsPages - 1);
  const visibleLogs = progress.tripLogs.slice(
    safeLogsPage * LOGS_PER_PAGE,
    safeLogsPage * LOGS_PER_PAGE + LOGS_PER_PAGE
  );

  const AWARDS_PER_PAGE = 3;
  const totalAwardsPages = Math.max(1, Math.ceil(ACHIEVEMENTS.length / AWARDS_PER_PAGE));
  const safeAwardsPage = Math.min(awardsPage, totalAwardsPages - 1);
  const visibleAwards = ACHIEVEMENTS.slice(
    safeAwardsPage * AWARDS_PER_PAGE,
    safeAwardsPage * AWARDS_PER_PAGE + AWARDS_PER_PAGE
  );

  const filteredTerminals = ALL_CITY_TERMINAL_SPECS.filter((t) =>
    terminalFilter === 'all' ? true : t.tier === terminalFilter
  );
  const TERMINALS_PER_PAGE = 4;
  const totalTerminalsPages = Math.max(1, Math.ceil(filteredTerminals.length / TERMINALS_PER_PAGE));
  const safeTerminalsPage = Math.min(terminalsPage, totalTerminalsPages - 1);
  const visibleTerminals = filteredTerminals.slice(
    safeTerminalsPage * TERMINALS_PER_PAGE,
    safeTerminalsPage * TERMINALS_PER_PAGE + TERMINALS_PER_PAGE
  );

  const showPager =
    tab === 'dispatch' ||
    tab === 'terminals' ||
    (tab === 'logs' && progress.tripLogs.length > 0) ||
    tab === 'awards';
  const currentPage =
    tab === 'dispatch'
      ? safeDispatchPage
      : tab === 'terminals'
        ? safeTerminalsPage
        : tab === 'logs'
          ? safeLogsPage
          : safeAwardsPage;
  const totalPages =
    tab === 'dispatch'
      ? totalDispatchPages
      : tab === 'terminals'
        ? totalTerminalsPages
        : tab === 'logs'
          ? totalLogsPages
          : totalAwardsPages;

  const handlePageDelta = (delta: number) => {
    if (tab === 'dispatch') {
      setDispatchPage((p) => Math.max(0, Math.min(totalDispatchPages - 1, p + delta)));
    } else if (tab === 'terminals') {
      setTerminalsPage((p) => Math.max(0, Math.min(totalTerminalsPages - 1, p + delta)));
    } else if (tab === 'logs') {
      setLogsPage((p) => Math.max(0, Math.min(totalLogsPages - 1, p + delta)));
    } else if (tab === 'awards') {
      setAwardsPage((p) => Math.max(0, Math.min(totalAwardsPages - 1, p + delta)));
    }
  };

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-[#101114]/97 text-[#F5F3ED] flex flex-col overflow-hidden select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 px-3 lg:px-5 py-1.5 lg:py-2 border-b border-[#C8A45B]/20 bg-[#191A1F] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[34px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#222329] hover:bg-[#2a2b33] border border-[#C8A45B]/25 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#C8A45B]" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-lg lg:text-2xl tracking-wide leading-none truncate">
              Tamil Nadu Transport Bus Depot
            </h1>
            <p className="hidden lg:block text-[11px] text-[#A6A6A6] mt-0.5 truncate">
              {progress.driverName} · Lvl {levelInfo.level} {levelInfo.rank}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-xl bg-[#0b0e14] border border-emerald-500/35 text-xs font-mono font-black text-emerald-400 tabular-nums">
            ₹{progress.money.toLocaleString('en-IN')}
          </div>
          <button
            onClick={onOpenGarage}
            className="min-h-[34px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl sim-btn-amber text-xs font-black transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span className="hidden lg:inline">Garage</span>
          </button>
        </div>
      </header>

      {/* Compact Career Stats Strip */}
      <div className="px-3 lg:px-5 pt-1.5 lg:pt-2 grid grid-cols-4 gap-1.5 lg:gap-2 shrink-0">
        <div className="px-2 lg:px-2.5 py-1 lg:py-1.5 rounded-xl aaa-panel flex items-center justify-between gap-1">
          <span className="text-[10px] lg:text-[11px] text-slate-400 truncate">Trips</span>
          <span className="text-xs lg:text-sm font-black font-mono tabular-nums text-white">
            {progress.completedRoutesCount}
          </span>
        </div>
        <div className="px-2 lg:px-2.5 py-1 lg:py-1.5 rounded-xl aaa-panel flex items-center justify-between gap-1">
          <span className="text-[10px] lg:text-[11px] text-slate-400 truncate">Distance</span>
          <span className="text-xs lg:text-sm font-black font-mono tabular-nums text-emerald-400">
            {progress.totalKmDriven.toFixed(1)} km
          </span>
        </div>
        <div className="px-2 lg:px-2.5 py-1 lg:py-1.5 rounded-xl aaa-panel flex items-center justify-between gap-1">
          <span className="text-[10px] lg:text-[11px] text-slate-400 truncate">Fuel/Toll</span>
          <span className="text-xs lg:text-sm font-black font-mono tabular-nums text-amber-300">
            ₹{(progress.totalFuelSpent + progress.totalTollsPaid).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="px-2 lg:px-2.5 py-1 lg:py-1.5 rounded-xl aaa-panel flex items-center justify-between gap-1">
          <span className="text-[10px] lg:text-[11px] text-slate-400 truncate">Coach</span>
          <span className="text-xs lg:text-sm font-black font-mono tabular-nums text-sky-300">
            {Math.round(progress.vehicleHealthPct)}%
          </span>
        </div>
      </div>

      {/* Category Tabs + Pager */}
      <div className="px-3 lg:px-5 pt-1.5 lg:pt-2 flex items-center justify-between gap-2 shrink-0">
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1 lg:gap-1.5 flex-1 max-w-5xl">
          {(
            [
              { id: 'dispatch', label: 'Dispatch', icon: CalendarClock },
              { id: 'terminals', label: `Terminals (${ALL_CITY_TERMINAL_SPECS.length})`, icon: MapPin },
              {
                id: 'missions',
                label: `Missions (${completedMissionsCount}/${syncedDaily.missions.length})`,
                icon: Target,
              },
              { id: 'fleet', label: 'Care', icon: Bus },
              { id: 'company', label: 'Company', icon: Building2 },
              { id: 'logs', label: `Logs (${progress.tripLogs.length})`, icon: History },
              {
                id: 'awards',
                label: `Badges (${progress.unlockedAchievements.length}/${ACHIEVEMENTS.length})`,
                icon: Award,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`min-h-[32px] lg:min-h-[36px] inline-flex items-center justify-center gap-1 lg:gap-1.5 px-1.5 lg:px-2 py-1 rounded-xl text-[10px] lg:text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap truncate ${
                  active
                    ? 'sim-btn-amber border-amber-300'
                    : 'sim-card text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {showPager && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              disabled={currentPage === 0}
              onClick={() => handlePageDelta(-1)}
              className="min-h-[30px] min-w-[30px] lg:min-h-[34px] lg:min-w-[34px] rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 disabled:opacity-35 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-slate-300 tabular-nums px-1">
              {currentPage + 1}/{totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages - 1}
              onClick={() => handlePageDelta(1)}
              className="min-h-[30px] min-w-[30px] lg:min-h-[34px] lg:min-w-[34px] rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 disabled:opacity-35 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 lg:p-5 flex items-center">
        {tab === 'dispatch' && (
          <div className="w-full grid grid-cols-3 gap-2 lg:gap-4">
            {visibleRoutes.map((route, idx) => {
              const globalIdx = safeDispatchPage * DISPATCH_PER_PAGE + idx;
              const locked = route.unlockLevel > levelInfo.level;
              const slot = scheduleShifts[globalIdx % scheduleShifts.length];
              return (
                <div
                  key={route.id}
                  className="rounded-2xl aaa-panel p-2.5 lg:p-4 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 text-[10px] lg:text-xs mb-1">
                      <span className="font-mono font-black text-amber-400">
                        BAY {globalIdx + 1} · {route.code}
                      </span>
                      <span className="text-slate-400 font-mono truncate">{slot.shift}</span>
                    </div>
                    <h3 className="text-xs lg:text-sm font-black text-white leading-snug line-clamp-1">
                      {route.titleEn}
                    </h3>
                    <p className="text-[11px] text-amber-300/90 mt-0.5 truncate">{route.titleTa}</p>
                    <p className="hidden lg:block text-xs text-slate-400 mt-1.5 line-clamp-2">
                      {route.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                    <div className="text-[11px] font-mono tabular-nums">
                      <span className="text-emerald-400 font-bold">₹{route.baseReward}</span>
                      <span className="text-slate-400"> · {route.stops.length} stops</span>
                    </div>
                    {locked ? (
                      <div className="min-h-[32px] lg:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0b0e14] border border-white/10 text-slate-400 text-[11px] font-bold">
                        <Lock className="w-3 h-3 text-amber-400" />
                        Lvl {route.unlockLevel}
                      </div>
                    ) : (
                      <button
                        onClick={() => onLaunchScheduledRoute(route, slot.tod, slot.weather)}
                        className="min-h-[32px] lg:min-h-[34px] inline-flex items-center gap-1 px-2.5 lg:px-3 py-1 rounded-xl sim-btn-amber text-[11px] font-black transition-colors cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        Dispatch
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'terminals' && (
          <div className="w-full max-w-6xl mx-auto space-y-2.5 lg:space-y-3 self-start">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All Hubs (${ALL_CITY_TERMINAL_SPECS.length})` },
                    { id: 'mega', label: 'Mega Terminals' },
                    { id: 'major', label: 'Major Stands' },
                    { id: 'hill', label: 'Hill & Ghat' },
                    { id: 'regional', label: 'Regional' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      setTerminalFilter(f.id);
                      setTerminalsPage(0);
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      terminalFilter === f.id
                        ? 'sim-btn-amber border-amber-300'
                        : 'sim-card text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Showing {visibleTerminals.length} of {filteredTerminals.length} Bus Stands
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-3">
              {visibleTerminals.map((term) => {
                const originRoute =
                  ROUTES.find((r) => r.stops[0] === term.stopId && r.unlockLevel <= levelInfo.level) ||
                  ROUTES.find((r) => r.stops.includes(term.stopId) && r.unlockLevel <= levelInfo.level) ||
                  ROUTES.find((r) => r.stops.includes(term.stopId)) ||
                  ROUTES[0];
                const routeLocked = originRoute.unlockLevel > levelInfo.level;
                const nextDep = term.departures[0];
                return (
                  <div
                    key={term.stopId}
                    className="rounded-2xl aaa-panel p-3 lg:p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span className="text-[#C8A45B] font-black uppercase">
                          {term.city} · {term.tier} hub
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          {term.bayCount} Bays · {term.speedLimitKmh} km/h zone
                        </span>
                      </div>
                      <h3 className="text-xs lg:text-sm font-black text-[#F5F3ED] truncate">
                        {term.terminalNameEn}
                      </h3>
                      <p className="text-[11px] text-amber-300/90 truncate">{term.terminalNameTa}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {term.facilities.slice(0, 4).join(' · ')}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="text-[11px] font-mono text-slate-300 truncate">
                        {nextDep
                          ? `Next: ${nextDep.serviceNo} → ${nextDep.destinationEn} (${nextDep.timeStr})`
                          : `${originRoute.code} · ${originRoute.titleEn}`}
                      </div>
                      {routeLocked ? (
                        <div className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0b0e14] border border-white/10 text-slate-400 text-[11px] font-bold shrink-0">
                          <Lock className="w-3 h-3 text-amber-400" />
                          Lvl {originRoute.unlockLevel}
                        </div>
                      ) : (
                        <button
                          onClick={() => onLaunchScheduledRoute(originRoute, 'day', 'sunny')}
                          className="min-h-[32px] inline-flex items-center gap-1 px-3 py-1 rounded-xl sim-btn-amber text-[11px] font-black transition-colors cursor-pointer shrink-0"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          Depart
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'missions' && (
          <div className="w-full max-w-5xl mx-auto">
            <DailyMissionsPanel
              dailyMissions={progress.dailyMissions}
              onClaimMission={onClaimDailyMission}
              onClaimSweepBonus={onClaimDailySweep}
              variant="full"
            />
          </div>
        )}

        {tab === 'fleet' && (
          <div className="w-full max-w-5xl mx-auto rounded-2xl aaa-panel p-2.5 lg:p-5 space-y-2.5 lg:space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-28 lg:w-36 rounded-xl bg-[#0b0e14] border border-[#C8A45B]/25 p-1.5 shrink-0">
                  <BusCoachArtwork
                    livery={activeBus}
                    bodyColorHex={activeCustom.bodyColorHex}
                    stripeColorHex={activeCustom.stripeColorHex}
                    registrationNumber={activeCustom.registrationNumber}
                    wheelStyleId={activeCustom.wheelStyleId}
                    headlightStyleId={activeCustom.headlightStyleId}
                    compact
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#C8A45B]">
                    Active Depot Bay · {activeCustom.registrationNumber}
                  </div>
                  <h2 className="text-xs sm:text-sm lg:text-lg font-black text-[#F5F3ED] truncate">{activeBus.name}</h2>
                  <p className="text-[10px] lg:text-[11px] text-[#A6A6A6] truncate">
                    {activeSpec.chassisModel} · {(activeSpec.weightKg / 1000).toFixed(1)}T ·{' '}
                    {activeSpec.lengthMeters}m · {activeSpec.seats} Seats
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 lg:gap-3">
              <div className="p-2.5 lg:p-4 rounded-xl sim-card space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#A6A6A6]">Mechanical Health</span>
                  <span className="font-mono font-black text-emerald-400 tabular-nums">
                    {Math.round(progress.vehicleHealthPct)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full ${progress.vehicleHealthPct < 45 ? 'bg-red-500' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.max(0, Math.min(100, progress.vehicleHealthPct))}%` }}
                  />
                </div>
                <button
                  disabled={repairCost === 0 || progress.money < repairCost}
                  onClick={onRepairBus}
                  className="w-full min-h-[38px] rounded-xl sim-btn-amber disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black flex items-center justify-center gap-2 cursor-pointer font-mono tabular-nums"
                >
                  <Wrench className="w-4 h-4" />
                  {repairCost === 0 ? 'Coach Healthy (100%)' : `Depot Overhaul (-₹${repairCost})`}
                </button>
              </div>

              <div className="p-2.5 lg:p-4 rounded-xl sim-card space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#A6A6A6]">Highway Mud &amp; Dust</span>
                  <span className="font-mono font-black text-[#C8A45B] tabular-nums">
                    {Math.round(progress.dirtinessPct)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#C8A45B]"
                    style={{ width: `${Math.max(0, Math.min(100, progress.dirtinessPct))}%` }}
                  />
                </div>
                <button
                  disabled={washCost === 0 || progress.money < washCost}
                  onClick={onWashBus}
                  className="w-full min-h-[38px] rounded-xl bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/45 text-sky-200 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black flex items-center justify-center gap-2 cursor-pointer font-mono tabular-nums"
                >
                  <Droplets className="w-4 h-4" />
                  {washCost === 0 ? 'Bodywork Spotless' : `High-Pressure Wash (-₹${washCost})`}
                </button>
              </div>
            </div>

            {onAssignBusRoute && (
              <div className="p-2.5 lg:p-3 rounded-xl sim-card space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-[#C8A45B]">
                    Fleet Corridor Assignment ({progress.ownedBusIds.length} Owned)
                  </span>
                  <span className="text-[#A6A6A6] font-mono">Saved per Coach</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                  {progress.ownedBusIds.map((busId) => {
                    const bus = BUS_LIVERIES.find((b) => b.id === busId);
                    if (!bus) return null;
                    const assignedRouteId = progress.depotAssignments?.[busId] || ROUTES[0].id;
                    const assignedRoute = ROUTES.find((r) => r.id === assignedRouteId) || ROUTES[0];
                    return (
                      <div
                        key={busId}
                        className="p-2 rounded-xl bg-[#101114] border border-[#C8A45B]/20 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#F5F3ED] truncate">{bus.name}</div>
                          <div className="text-[9px] font-mono text-[#A6A6A6] truncate">
                            {assignedRoute.code} · {assignedRoute.titleEn}
                          </div>
                        </div>
                        <select
                          aria-label={`Assign route for ${bus.name}`}
                          value={assignedRoute.id}
                          onChange={(e) => onAssignBusRoute(busId, e.target.value)}
                          className="max-w-[140px] min-h-[30px] px-2 rounded-lg bg-[#191A1F] border border-[#C8A45B]/35 text-[10px] font-mono text-[#F5F3ED] cursor-pointer focus:outline-none focus:border-[#C8A45B]"
                        >
                          {ROUTES.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.code}: {r.titleEn}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* RTO Vehicle Registration, Permits & Insurance Compliance */}
            {(() => {
              const docs = progress.vehicleDocuments || createDefaultVehicleDocuments();
              const compliance = evaluateDocumentCompliance(docs, false);
              const docCards: Array<{
                key: VehicleDocumentKey;
                label: string;
                trips: number;
                cost: number;
              }> = [
                { key: 'insurance', label: 'Motor Insurance', trips: docs.insuranceTripsLeft, cost: 180 },
                { key: 'fc', label: 'Fitness Cert (FC)', trips: docs.fcTripsLeft, cost: 210 },
                { key: 'permit', label: 'Route Permit', trips: docs.permitTripsLeft, cost: 150 },
                { key: 'puc', label: 'PUC Emission', trips: docs.pucTripsLeft, cost: 85 },
              ];
              return (
                <div className="p-2.5 lg:p-3 rounded-xl sim-card space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldCheck
                        className={`w-4 h-4 shrink-0 ${
                          compliance.allValid ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      />
                      <span className="font-bold uppercase tracking-wider text-[#C8A45B] truncate">
                        RTO Compliance · {docs.registrationNo} · {docs.permitType}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-black ${
                          compliance.allValid
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-red-500/20 text-red-300 border border-red-400/40'
                        }`}
                      >
                        {compliance.allValid
                          ? 'ALL DOCS VALID'
                          : `${compliance.expiredDocs.length} EXPIRED`}
                      </span>
                      {onUpgradePermit && docs.permitType !== 'Interstate Permit' && (
                        <button
                          disabled={progress.money < 260}
                          onClick={onUpgradePermit}
                          className="min-h-[28px] px-2.5 py-0.5 rounded-lg sim-btn-amber disabled:opacity-40 disabled:cursor-not-allowed text-[10px] font-black cursor-pointer"
                        >
                          Interstate Permit (-₹260)
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    {docCards.map((d) => {
                      const expired = d.trips <= 0;
                      const low = d.trips > 0 && d.trips <= 2;
                      return (
                        <div
                          key={d.key}
                          className="p-2 rounded-xl bg-[#101114] border border-white/10 flex flex-col justify-between gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="font-bold text-[#F5F3ED] truncate">{d.label}</span>
                            <span
                              className={`font-mono font-black shrink-0 ${
                                expired
                                  ? 'text-red-400'
                                  : low
                                    ? 'text-amber-300'
                                    : 'text-emerald-400'
                              }`}
                            >
                              {expired ? 'EXP' : `${d.trips}t`}
                            </span>
                          </div>
                          {onRenewDocument && (
                            <button
                              disabled={progress.money < d.cost || d.trips >= 15}
                              onClick={() => onRenewDocument(d.key)}
                              className="w-full min-h-[28px] px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed text-[10px] font-mono font-bold text-[#C8A45B] cursor-pointer"
                            >
                              {d.trips >= 15 ? 'Current' : `Renew (-₹${d.cost})`}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {tab === 'company' && (
          <div className="w-full max-w-6xl mx-auto space-y-3 self-start">
            {/* Company HQ Banner & Fleet Dispatch Shift Action */}
            <div className="rounded-2xl aaa-panel p-3 lg:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-[#C8A45B]">
                  <span>Transport Operator HQ</span>
                  <span>· Reputation {progress.companyReputation ?? 72}/100</span>
                  <span>· +{getCompanyDepotBonusPct(progress)}% Depot Bonus</span>
                  <span>
                    · {(progress.hiredDrivers || []).length}/{getCompanyTotalBays(progress)} Driver Bays
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={companyDraft}
                    maxLength={42}
                    onChange={(e) => setCompanyDraft(e.target.value)}
                    aria-label="Company Name"
                    className="flex-1 max-w-sm min-h-[34px] px-2.5 py-1 rounded-xl bg-[#0b0e14] border border-[#C8A45B]/35 text-xs font-bold text-[#F5F3ED] focus:outline-none focus:border-[#C8A45B]"
                  />
                  {onRenameCompany && companyDraft.trim() && companyDraft.trim() !== progress.companyName && (
                    <button
                      onClick={() => onRenameCompany(companyDraft.trim())}
                      className="min-h-[34px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer"
                    >
                      Save Name
                    </button>
                  )}
                </div>
                {shiftNotice && (
                  <div className="text-[11px] font-mono text-emerald-300">{shiftNotice}</div>
                )}
              </div>

              <button
                disabled={!(progress.hiredDrivers || []).some((d) => d.assignedBusId)}
                onClick={() => {
                  onRunFleetShift?.();
                  const activeCount = (progress.hiredDrivers || []).filter((d) => d.assignedBusId).length;
                  setShiftNotice(`Settled scheduled shift for ${activeCount} active coach(es).`);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl sim-btn-amber disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <TrendingUp className="w-4 h-4" />
                Dispatch Fleet Shift
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Hired Drivers & Coach Assignments */}
              <div className="rounded-2xl aaa-panel p-3 lg:p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#C8A45B] flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    Active Payroll ({(progress.hiredDrivers || []).length})
                  </h3>
                  <span className="text-[10px] font-mono text-slate-400">Assign Driver → Owned Bus</span>
                </div>

                {(progress.hiredDrivers || []).length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#0b0e14] border border-white/10 text-xs text-slate-400">
                    No hired fleet drivers yet. Recruit a driver below to run automated highway shifts alongside your own trips.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {(progress.hiredDrivers || []).map((drv) => {
                      const assignedRouteId = drv.assignedBusId
                        ? progress.depotAssignments?.[drv.assignedBusId] || ROUTES[0].id
                        : null;
                      const assignedRoute = assignedRouteId
                        ? ROUTES.find((r) => r.id === assignedRouteId)
                        : null;
                      return (
                        <div
                          key={drv.id}
                          className="p-2.5 rounded-xl sim-card flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-[#F5F3ED] truncate">
                              {drv.name} · {'★'.repeat(drv.skillRating)}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {drv.hometown} · {drv.specialty} · ₹{drv.shiftWage}/shift
                            </div>
                            <div className="text-[10px] font-mono text-emerald-400 truncate">
                              {assignedRoute
                                ? `Route: ${assignedRoute.code} (${drv.shiftsCompleted} shifts)`
                                : `Standby (${drv.shiftsCompleted} shifts)`}
                            </div>
                          </div>
                          <select
                            aria-label={`Assign bus for ${drv.name}`}
                            value={drv.assignedBusId || ''}
                            onChange={(e) => onAssignDriverBus?.(drv.id, e.target.value || null)}
                            className="max-w-[155px] min-h-[32px] px-2 rounded-lg bg-[#0b0e14] border border-[#C8A45B]/35 text-[10px] font-mono text-[#F5F3ED] cursor-pointer"
                          >
                            <option value="">Standby (Unassigned)</option>
                            {progress.ownedBusIds.map((bId) => {
                              const liv = BUS_LIVERIES.find((b) => b.id === bId);
                              return (
                                <option key={bId} value={bId}>
                                  {liv?.name || bId}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Driver Recruitment Desk */}
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Recruitment Desk
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {COMPANY_DRIVER_CANDIDATES.filter(
                      (cand) => !(progress.hiredDrivers || []).some((h) => h.id === cand.id)
                    ).map((cand) => {
                      const baysFull =
                        (progress.hiredDrivers || []).length >= getCompanyTotalBays(progress);
                      const canAfford = progress.money >= cand.hireCost;
                      return (
                        <div
                          key={cand.id}
                          className="p-2 rounded-xl bg-[#0b0e14] border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white truncate">
                              {cand.name} ({cand.skillRating}★)
                            </div>
                            <div className="text-[9px] text-slate-400 truncate">
                              {cand.hometown} · ₹{cand.shiftWage}/shift
                            </div>
                          </div>
                          <button
                            disabled={baysFull || !canAfford}
                            onClick={() => onHireDriver?.(cand.id)}
                            className="min-h-[28px] px-2 py-1 rounded-lg sim-btn-amber disabled:opacity-40 disabled:cursor-not-allowed text-[10px] font-black inline-flex items-center gap-1 cursor-pointer shrink-0 font-mono"
                          >
                            <UserPlus className="w-3 h-3" />
                            ₹{cand.hireCost}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Regional Bus Depots & Profit/Loss Ledger */}
              <div className="space-y-3">
                <div className="rounded-2xl aaa-panel p-3 lg:p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#C8A45B]">
                      Regional Depots ({(progress.unlockedDepots || ['depot_coimbatore_hq']).length}/{COMPANY_DEPOTS.length})
                    </h3>
                    <span className="text-[10px] font-mono text-slate-400">More Driver Bays &amp; Fare Yield</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                    {COMPANY_DEPOTS.map((dep) => {
                      const unlocked = (progress.unlockedDepots || ['depot_coimbatore_hq']).includes(dep.id);
                      const canAfford = progress.money >= dep.unlockCost;
                      return (
                        <div
                          key={dep.id}
                          className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
                            unlocked
                              ? 'bg-[#0e1525] border-emerald-400/40'
                              : 'bg-[#0b0e14] border-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white truncate">{dep.nameEn}</div>
                            <div className="text-[9px] font-mono text-slate-400 truncate">
                              +{dep.baysCapacity} Bays · +{dep.revenueBonusPct}% Yield
                            </div>
                          </div>
                          {unlocked ? (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold shrink-0">
                              Active
                            </span>
                          ) : (
                            <button
                              disabled={!canAfford}
                              onClick={() => onUnlockDepot?.(dep.id)}
                              className="min-h-[28px] px-2 py-1 rounded-lg sim-btn-amber disabled:opacity-40 disabled:cursor-not-allowed text-[10px] font-black cursor-pointer shrink-0 font-mono"
                            >
                              ₹{dep.unlockCost}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl aaa-panel p-3 lg:p-4 space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#C8A45B]">
                    Company Profit &amp; Loss Ledger
                  </h3>
                  {(progress.companyLedger || []).length === 0 ? (
                    <div className="p-3 rounded-xl bg-[#0b0e14] border border-white/10 text-[11px] text-slate-400">
                      No fleet shift settlements yet. Assign a hired driver to an owned coach and dispatch a shift.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {(progress.companyLedger || []).slice(0, 8).map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2 rounded-xl bg-[#0b0e14] border border-white/10 flex items-center justify-between gap-2 text-[10px] font-mono"
                        >
                          <div className="min-w-0">
                            <div className="font-sans font-bold text-white truncate">{entry.title}</div>
                            <div className="text-slate-400 truncate">
                              Fare ₹{entry.grossRevenue} · Fuel -₹{entry.fuelExpense} · Wage -₹{entry.wageExpense} · Maint -₹{entry.maintenanceExpense}
                            </div>
                          </div>
                          <span
                            className={`font-black shrink-0 tabular-nums ${
                              entry.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {entry.netProfit >= 0 ? `+₹${entry.netProfit}` : `-₹${Math.abs(entry.netProfit)}`}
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

        {tab === 'logs' && (
          <div className="w-full max-w-5xl mx-auto">
            {progress.tripLogs.length === 0 ? (
              <div className="p-6 rounded-2xl aaa-panel text-center text-xs sm:text-sm text-slate-400">
                No completed trips recorded yet. Dispatch a route to build your TNSTC duty logbook.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {visibleLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 sm:p-4 rounded-xl sim-card flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-amber-400 truncate">
                        {log.routeCode} · {log.busName}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-white truncate">
                        {log.routeTitle}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                        {log.kmDriven.toFixed(2)} km · {log.satisfaction}% Happy
                      </div>
                    </div>
                    <span
                      className={`text-xs sm:text-sm font-mono font-black shrink-0 tabular-nums ${
                        log.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {log.netProfit >= 0 ? `+₹${log.netProfit}` : `-₹${Math.abs(log.netProfit)}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'awards' && (
          <div className="w-full max-w-5xl mx-auto grid grid-cols-3 gap-2.5 sm:gap-3.5">
            {visibleAwards.map((ach) => {
              const unlocked = progress.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`p-3 sm:p-4 rounded-2xl border flex flex-col justify-between gap-2 ${
                    unlocked
                      ? 'bg-[#0e1525] border-amber-400/45 shadow-lg'
                      : 'sim-card opacity-80'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-white">
                      {unlocked ? (
                        <Check className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                      <span className="truncate">{ach.title}</span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-400 leading-snug line-clamp-2">
                      {ach.desc}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono">
                    <span className={unlocked ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                      {unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                    <span className="font-black text-amber-400 tabular-nums">+₹{ach.reward}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
