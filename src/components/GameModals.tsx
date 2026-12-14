import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  Check,
  Compass,
  Eye,
  Film,
  Home,
  Map,
  Play,
  RefreshCw,
  Save,
  Settings,
  ShieldAlert,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { BusLivery, CAMERA_MODES, RouteDefinition } from '../game/constants';
import { DailyMissionMetric, DailyMissionsState } from '../game/dailyMissions';
import {
  CrashReport,
  GameMode,
  TrafficDensity,
  TrafficSpeedMode,
  VehicleConditionState,
  calculateSelectiveRepairCost,
} from '../game/gameStore';
import { DailyMissionsPanel } from './DailyMissionsPanel';

interface PauseModalProps {
  isOpen: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenMap: () => void;
  onExitToMenu: () => void;
  route: RouteDefinition;
  livery: BusLivery;
  gameMode: GameMode;
  trafficDensity: TrafficDensity;
  trafficSpeed: TrafficSpeedMode;
  onChangeTraffic: (density: TrafficDensity, speed: TrafficSpeedMode) => void;
  cameraMode?: number;
  onSelectCamera?: (id: number) => void;
  onOpenSettings?: () => void;
  onOpenHudEditor?: () => void;
  onSaveProgress?: () => void;
}

export function PauseModal({
  isOpen,
  onResume,
  onRestart,
  onOpenMap,
  onExitToMenu,
  route,
  livery,
  gameMode,
  trafficDensity,
  trafficSpeed,
  onChangeTraffic,
  cameraMode = 0,
  onSelectCamera,
  onOpenSettings,
  onOpenHudEditor,
  onSaveProgress,
}: PauseModalProps) {
  const [pendingConfirm, setPendingConfirm] = useState<'restart' | 'menu' | null>(null);
  const [tab, setTab] = useState<'session' | 'keys'>('session');
  const [savedNotice, setSavedNotice] = useState(false);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const handleSaveNow = () => {
    onSaveProgress?.();
    setSavedNotice(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const keyBindings = [
    ['I', 'Ignition Key ON/OFF'],
    ['W / S', 'Throttle / Brake'],
    ['A / D', 'Steer Left / Right'],
    ['Space', 'Service Air Brake'],
    ['Shift', 'Clutch Pedal'],
    ['G / F', '6-Speed Gear Up/Down'],
    ['N / R', 'Handbrake / Reverse'],
    ['E / B', 'Doors / Whistle'],
    ['T / U', 'Refuel / Tea Break'],
    ['M / O', 'FM Radio / Announce'],
    ['Y / C', 'Mirror / 8 Cameras'],
    ['L / J / H', 'Lights / Beam / Horn'],
  ];

  return (
    <div className="fixed inset-0 h-[100dvh] z-40 bg-[#101318]/94 flex items-center justify-center safe-area-screen lg:p-4 overflow-hidden select-none">
      <div className="w-full max-w-2xl max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl aaa-panel border border-[#168BFF]/35 shadow-2xl text-[#F8FAFC]">
        <div className="px-3 lg:px-4 py-2 lg:py-2.5 bg-[#1B222C] border-b border-[#168BFF]/25 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#00D4E8] block truncate">
              Tamil Nadu Bus Simulator · {gameMode === 'career' ? 'Career Trip' : 'Free Roam'}
            </span>
            <h2 className="font-heading text-base lg:text-xl tracking-wide leading-tight text-[#F8FAFC]">Simulation Paused</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#101318] border border-white/10">
              <button
                onClick={() => setTab('session')}
                className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                  tab === 'session' ? 'sim-btn-amber' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                Session
              </button>
              <button
                onClick={() => setTab('keys')}
                className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                  tab === 'keys' ? 'sim-btn-amber' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                Controls
              </button>
            </div>
            <button
              onClick={() => {
                setPendingConfirm(null);
                onResume();
              }}
              aria-label="Resume driving"
              className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-2.5 lg:p-4 space-y-2 lg:space-y-3">
          {tab === 'session' ? (
            <>
              <div className="px-3 py-2 rounded-xl sim-card flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#00D4E8] truncate">
                    Route {route.code}: {route.titleEn}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{livery.name}</div>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#101318] border border-white/10 text-slate-200 shrink-0">
                  {livery.defaultReg}
                </span>
              </div>

              <div className="p-2.5 lg:p-3 rounded-xl sim-card space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Live Road Traffic Control
                  </span>
                  <div className="flex items-center gap-1">
                    {(['calm', 'normal', 'fast'] as TrafficSpeedMode[]).map((sp) => (
                      <button
                        key={sp}
                        onClick={() => onChangeTraffic(trafficDensity, sp)}
                        className={`min-h-[28px] px-2.5 rounded-lg text-[10px] font-bold capitalize border cursor-pointer ${
                          trafficSpeed === sp
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                        }`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([
                    { id: 'off', label: 'Off (0)' },
                    { id: 'light', label: 'Light' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'heavy', label: 'Heavy' },
                    { id: 'rush', label: 'Rush' },
                  ] as { id: TrafficDensity; label: string }[]).map((td) => (
                    <button
                      key={td.id}
                      onClick={() => onChangeTraffic(td.id, trafficSpeed)}
                      className={`min-h-[34px] rounded-lg text-[11px] font-bold border cursor-pointer ${
                        trafficDensity === td.id
                          ? 'bg-[#168BFF] text-[#F8FAFC] border-[#00D4E8] font-black'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {td.label}
                    </button>
                  ))}
                </div>
              </div>

              {onSelectCamera && (
                <div className="p-2.5 lg:p-3 rounded-xl sim-card space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-[#00D4E8]" />
                      Active Camera Angle
                    </span>
                    <span className="text-[10px] font-mono text-[#00D4E8]">
                      {CAMERA_MODES[cameraMode]?.name ?? 'Chase Cam'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1">
                    {CAMERA_MODES.map((cam) => (
                      <button
                        key={cam.id}
                        onClick={() => onSelectCamera(cam.id)}
                        className={`min-h-[32px] px-1.5 rounded-lg text-[10px] font-bold border cursor-pointer truncate ${
                          cameraMode === cam.id
                            ? 'bg-[#168BFF]/25 border-[#00D4E8] text-[#F8FAFC]'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                        title={cam.hint}
                      >
                        {cam.name.replace(' Cam', '').replace(' View', '')}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(onOpenSettings || onOpenHudEditor || onSaveProgress) && (
                <div className={`grid gap-2 ${onOpenHudEditor ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  {onOpenSettings && (
                    <button
                      onClick={() => {
                        setPendingConfirm(null);
                        onOpenSettings();
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#222B38] hover:bg-[#2c3747] border border-[#168BFF]/30 text-xs font-bold text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#00D4E8]" />
                      <span className="truncate">Settings</span>
                    </button>
                  )}
                  {onOpenHudEditor && (
                    <button
                      onClick={() => {
                        setPendingConfirm(null);
                        onOpenHudEditor();
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#222B38] hover:bg-[#168BFF]/15 border border-[#168BFF]/35 text-xs font-bold text-[#00D4E8] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#00D4E8]" />
                      <span className="truncate">HUD Editor</span>
                    </button>
                  )}
                  {onSaveProgress && (
                    <button
                      onClick={handleSaveNow}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        savedNotice
                          ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200'
                          : 'bg-[#222B38] hover:bg-[#2c3747] border-[#168BFF]/30 text-[#F8FAFC]'
                      }`}
                    >
                      {savedNotice ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Progress Saved
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5 text-[#00D4E8]" />
                          Save Progress
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
              {keyBindings.map(([key, action]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg sim-card"
                >
                  <span className="font-mono font-bold text-[#00D4E8] shrink-0">{key}</span>
                  <span className="text-slate-300 truncate">{action}</span>
                </div>
              ))}
            </div>
          )}

          {pendingConfirm ? (
            <div className="p-3 rounded-xl bg-red-950/55 border border-red-500/45 flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-red-100">
                {pendingConfirm === 'restart'
                  ? 'Restart this route from the starting bus stand? Current trip fares will reset.'
                  : 'Exit trip and return to Main Menu? Unfinished fares will not be saved.'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setPendingConfirm(null)}
                  className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    const action = pendingConfirm;
                    setPendingConfirm(null);
                    if (action === 'restart') onRestart();
                    else onExitToMenu();
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-black cursor-pointer"
                >
                  {pendingConfirm === 'restart' ? 'Restart' : 'Exit'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 pt-0.5">
              <button
                onClick={onResume}
                className="min-h-[40px] py-2 px-3 rounded-xl sim-btn-amber font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume
              </button>
              <button
                onClick={() => setPendingConfirm('restart')}
                className="min-h-[40px] py-2 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Restart
              </button>
              <button
                onClick={() => {
                  setPendingConfirm(null);
                  onOpenMap();
                }}
                className="min-h-[40px] py-2 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Map className="w-4 h-4 text-[#00D4E8]" />
                GPS Map
              </button>
              <button
                onClick={() => setPendingConfirm('menu')}
                className="min-h-[40px] py-2 px-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/35 text-red-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Menu
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  isOpen: boolean;
  isVictory: boolean;
  earnings: number;
  fuelSpent: number;
  tollsPaid: number;
  xpEarned: number;
  satisfaction: number;
  reputationDelta?: number;
  newRank: string;
  gameMode: GameMode;
  route: RouteDefinition;
  hasReplay?: boolean;
  onWatchReplay?: () => void;
  onNextRoute: () => void;
  onRetry: () => void;
  onOpenMap: () => void;
  onExitToMenu: () => void;
  dailyMissions?: DailyMissionsState;
  onClaimDailyMission?: (missionId: DailyMissionMetric) => void;
  onClaimDailySweep?: () => void;
}

export function GameOverModal({
  isOpen,
  isVictory,
  earnings,
  fuelSpent,
  tollsPaid,
  xpEarned,
  satisfaction,
  reputationDelta,
  newRank,
  gameMode,
  route,
  hasReplay,
  onWatchReplay,
  onNextRoute,
  onRetry,
  onOpenMap,
  onExitToMenu,
  dailyMissions,
  onClaimDailyMission,
  onClaimDailySweep,
}: GameOverModalProps) {
  if (!isOpen) return null;

  const netProfit = earnings - fuelSpent - tollsPaid;

  return (
    <div className="fixed inset-0 h-[100dvh] z-40 bg-[#101318]/94 flex items-center justify-center safe-area-screen lg:p-4 overflow-hidden select-none">
      <div className="w-full max-w-4xl max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl aaa-panel border border-[#168BFF]/35 shadow-2xl text-[#F8FAFC]">
        {/* Compact Header */}
        <div
          className={`px-3 lg:px-4 py-2 lg:py-2.5 border-b border-[#168BFF]/25 flex items-center justify-between gap-3 ${
            isVictory ? 'bg-[#1B222C]' : 'bg-red-950/45'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 lg:w-9 lg:h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isVictory ? 'bg-gradient-to-br from-[#168BFF] to-[#00D4E8] text-[#F8FAFC]' : 'bg-red-500/20 text-red-400'
              }`}
            >
              {isVictory ? <Trophy className="w-4 h-4 lg:w-5 lg:h-5" /> : <Compass className="w-4 h-4 lg:w-5 lg:h-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#00D4E8] truncate">
                {route.code} · {route.titleEn}
              </div>
              <h2 className="text-xs sm:text-sm lg:text-lg font-black leading-tight truncate">
                {isVictory ? 'Terminal Reached — Trip Settled!' : 'Schedule Time Expired'}
              </h2>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-[#168BFF]/12 border border-[#168BFF]/35 text-xs text-[#CBD5E1] shrink-0">
            <Award className="w-4 h-4 text-[#00D4E8]" />
            <span>
              Rank: <strong className="text-[#F8FAFC]">{newRank}</strong>
            </span>
          </div>
        </div>

        {/* Horizontal 2-Column Settlement Body */}
        <div className="p-2.5 lg:p-4 grid grid-cols-12 gap-2.5 lg:gap-4 items-center">
          {/* Left: Ledger & Metrics */}
          <div className="col-span-6 space-y-1.5 lg:space-y-2">
            <div className="rounded-xl sim-card p-2.5 lg:p-3 space-y-1 lg:space-y-1.5 text-[11px] lg:text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Gross Fares &amp; Bonus</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums">
                  +₹{earnings.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Diesel Bunk Refueling</span>
                <span className="font-mono font-bold text-red-400 tabular-nums">
                  -₹{fuelSpent.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">FASTag Highway Tolls</span>
                <span className="font-mono font-bold text-red-400 tabular-nums">
                  -₹{tollsPaid.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="pt-1.5 border-t border-white/10 flex justify-between text-xs sm:text-sm font-black">
                <span>Net Trip Settlement</span>
                <span
                  className={`font-mono tabular-nums ${
                    netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {netProfit >= 0 ? `+₹${netProfit}` : `-₹${Math.abs(netProfit)}`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl sim-card">
                <div className="text-[10px] text-slate-400">Rating</div>
                <div className="text-xs sm:text-sm font-black text-[#00D4E8] font-mono tabular-nums">
                  {satisfaction}%
                </div>
                {typeof reputationDelta === 'number' && (
                  <div
                    className={`text-[9px] font-mono font-bold mt-0.5 ${
                      reputationDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    ★ {reputationDelta >= 0 ? '+' : ''}
                    {reputationDelta.toFixed(2)} Rep
                  </div>
                )}
              </div>
              <div className="p-2 rounded-xl sim-card">
                <div className="text-[10px] text-slate-400">XP Gained</div>
                <div className="text-xs sm:text-sm font-black text-[#168BFF] font-mono tabular-nums">
                  +{xpEarned} XP
                </div>
              </div>
              <div className="p-2 rounded-xl sim-card">
                <div className="text-[10px] text-slate-400">Mode</div>
                <div className="text-xs font-black text-white uppercase mt-0.5">{gameMode}</div>
              </div>
            </div>

            {hasReplay && onWatchReplay && (
              <button
                onClick={onWatchReplay}
                className="w-full min-h-[36px] py-1.5 px-3 rounded-xl bg-[#168BFF]/15 hover:bg-[#168BFF]/25 border border-[#00D4E8]/40 text-[#00D4E8] font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                Watch Trip Replay
              </button>
            )}
          </div>

          {/* Right: Daily Missions + Action Buttons */}
          <div className="col-span-6 space-y-2.5">
            {dailyMissions && onClaimDailyMission && onClaimDailySweep && (
              <DailyMissionsPanel
                dailyMissions={dailyMissions}
                onClaimMission={onClaimDailyMission}
                onClaimSweepBonus={onClaimDailySweep}
                variant="compact"
              />
            )}

            <div className={`grid gap-2 ${isVictory ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {isVictory && (
                <button
                  onClick={onNextRoute}
                  className="min-h-[38px] py-2 px-2 rounded-xl sim-btn-amber font-black text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Next
                </button>
              )}
              <button
                onClick={onRetry}
                className="min-h-[38px] py-2 px-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
              <button
                onClick={onOpenMap}
                className="min-h-[38px] py-2 px-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Map className="w-3.5 h-3.5 text-[#00D4E8]" />
                Map
              </button>
              <button
                onClick={onExitToMenu}
                className="min-h-[38px] py-2 px-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                Menu
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AccidentReportModalProps {
  isOpen: boolean;
  report: CrashReport | null;
  condition: VehicleConditionState;
  money: number;
  onContinue: () => void;
  onInspectDamage: () => void;
  onRoadsideQuickFix: () => void;
  onOpenWorkshop: () => void;
}

export function AccidentReportModal({
  isOpen,
  report,
  condition,
  money,
  onContinue,
  onInspectDamage,
  onRoadsideQuickFix,
  onOpenWorkshop,
}: AccidentReportModalProps) {
  if (!isOpen || !report) return null;

  const quickFixCost = calculateSelectiveRepairCost(condition, 'quick_repair');
  const canAffordQuickFix = quickFixCost > 0 && money >= quickFixCost;
  const severityTone =
    report.severity === 'critical'
      ? 'bg-red-950/75 border-red-500/60 text-red-200'
      : report.severity === 'severe'
        ? 'bg-orange-950/75 border-orange-500/60 text-orange-200'
        : 'bg-amber-950/75 border-amber-500/50 text-amber-200';

  return (
    <div className="fixed inset-0 h-[100dvh] z-40 bg-[#101318]/94 flex items-center justify-center safe-area-screen lg:p-4 overflow-hidden select-none">
      <div className="w-full max-w-2xl max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl aaa-panel border border-red-500/45 shadow-2xl text-[#F8FAFC]">
        <div className="px-3 lg:px-4 py-2.5 bg-red-950/55 border-b border-red-500/25 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-xl bg-red-500/20 border border-red-400/40 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 lg:w-5 lg:h-5 text-red-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-widest text-red-300 truncate">
                Collision Incident Report · {report.direction} ({report.zone.replace('_', ' ')})
              </div>
              <h2 className="font-heading text-base lg:text-xl tracking-wide leading-tight truncate">
                {report.collisionType}
              </h2>
            </div>
          </div>

          <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono font-black uppercase shrink-0 ${severityTone}`}>
            {report.severity}
          </span>
        </div>

        <div className="p-3 lg:p-4 space-y-2.5">
          <div className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
            <div className="p-2 rounded-xl sim-card">
              <div className="text-[9px] text-slate-400 font-sans">Impact Speed</div>
              <div className="text-xs lg:text-sm font-black text-amber-300 mt-0.5">
                {report.impactSpeedKmh} km/h
              </div>
            </div>
            <div className="p-2 rounded-xl sim-card">
              <div className="text-[9px] text-slate-400 font-sans">Bus Condition</div>
              <div
                className={`text-xs lg:text-sm font-black mt-0.5 ${
                  condition.overall < 45 ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {condition.overall}%
              </div>
            </div>
            <div className="p-2 rounded-xl sim-card">
              <div className="text-[9px] text-slate-400 font-sans">Fine / Repair Est</div>
              <div className="text-xs lg:text-sm font-black text-red-400 mt-0.5">
                ₹{report.penaltyFine} / ₹{report.repairEstimate}
              </div>
            </div>
            <div className="p-2 rounded-xl sim-card">
              <div className="text-[9px] text-slate-400 font-sans">Safety Score</div>
              <div className="text-xs lg:text-sm font-black text-red-300 mt-0.5">
                {report.safetyScoreDelta} pts
              </div>
            </div>
          </div>

          <div className="rounded-xl sim-card p-2.5 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Affected Vehicle Components
            </div>
            <div className="flex flex-wrap gap-1.5">
              {report.damagedComponents.map((comp) => (
                <span
                  key={comp}
                  className="px-2 py-0.5 rounded-md bg-red-500/15 border border-red-400/30 text-[10px] font-mono text-red-200"
                >
                  {comp}
                </span>
              ))}
            </div>
            <p className="text-xs text-slate-300 pt-1 border-t border-white/10 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>&ldquo;{report.driverReaction}&rdquo;</span>
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-0.5">
            <button
              onClick={onContinue}
              className="min-h-[40px] py-2 px-3 rounded-xl sim-btn-amber font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Continue
            </button>
            <button
              onClick={onInspectDamage}
              className="min-h-[40px] py-2 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#00D4E8]" />
              Inspect Bus
            </button>
            <button
              disabled={!canAffordQuickFix}
              onClick={onRoadsideQuickFix}
              className="min-h-[40px] py-2 px-3 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 disabled:bg-white/8 disabled:text-slate-500 border border-emerald-400/45 disabled:border-white/10 text-emerald-200 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed font-mono tabular-nums"
            >
              <Wrench className="w-4 h-4" />
              {quickFixCost > 0 ? `Quick Fix ₹${quickFixCost}` : 'Drivable'}
            </button>
            <button
              onClick={onOpenWorkshop}
              className="min-h-[40px] py-2 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-4 h-4 text-red-400" />
              Workshop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
