import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Disc,
  Eye,
  Lightbulb,
  Lock,
  Palette,
  RotateCw,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BUS_LIVERIES,
  DASH_ACCESSORIES,
  HEADLIGHT_STYLES,
  MIRROR_STYLES,
  PAINT_PALETTE,
  TYRE_STYLES,
  UPHOLSTERY_STYLES,
  WHEEL_STYLES,
  getBusDesignSpec,
} from '../game/constants';
import {
  BUS_SHOP_SPECS,
  BusCustomization,
  PlayerProgress,
  REPAIR_SERVICES,
  RepairServiceDef,
  RepairServiceId,
  UPGRADE_CATALOG,
  calculateRepairCost,
  calculateSelectiveRepairCost,
  calculateWashCost,
  createDefaultVehicleCondition,
  getEffectiveBusCustomization,
} from '../game/gameStore';
import { BusCoachArtwork } from './BusCoachArtwork';

export type GarageTabId = 'paint' | 'interior' | 'upgrades' | 'workshop';

interface GarageScreenProps {
  progress: PlayerProgress;
  initialTab?: GarageTabId;
  onBack: () => void;
  onSelectBus: (busId: string) => void;
  onToggleUpgrade: (upgradeId: string) => void;
  onUpdateCustomization: (busId: string, custom: BusCustomization) => void;
  onRepairBus: () => void;
  onRepairService?: (serviceId: RepairServiceId) => void;
  onWashBus: () => void;
  onOpenShop: () => void;
  onShowcaseOrbitDrag?: (dxNorm: number, dyNorm: number, zoomDelta?: number) => void;
  onShowcaseViewModeChange?: (mode: 'exterior' | 'interior') => void;
  onShowcasePreset?: (
    preset: 'front' | 'rear' | 'left' | 'right' | 'interior' | 'cockpit' | 'engine' | 'showroom_hero'
  ) => void;
  doorsOpen?: boolean;
  luggageOpen?: boolean;
  onToggleDoors?: () => void;
  onToggleLuggage?: () => void;
}

export function GarageScreen({
  progress,
  initialTab = 'paint',
  onBack,
  onSelectBus,
  onToggleUpgrade,
  onUpdateCustomization,
  onRepairBus,
  onRepairService,
  onWashBus,
  onOpenShop,
  onShowcaseOrbitDrag,
  onShowcaseViewModeChange,
  onShowcasePreset,
  doorsOpen = false,
  luggageOpen = false,
  onToggleDoors,
  onToggleLuggage,
}: GarageScreenProps) {
  const [rightTab, setRightTab] = useState<GarageTabId>(initialTab);
  const [viewMode, setViewMode] = useState<'exterior' | 'interior'>('exterior');
  const [fleetPage, setFleetPage] = useState(0);
  const [partsPage, setPartsPage] = useState(0);
  const [serviceBanner, setServiceBanner] = useState<string | null>(null);
  const [pendingService, setPendingService] = useState<{
    def: RepairServiceDef;
    cost: number;
  } | null>(null);

  useEffect(() => {
    setRightTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!serviceBanner) return;
    const timer = window.setTimeout(() => setServiceBanner(null), 3000);
    return () => window.clearTimeout(timer);
  }, [serviceBanner]);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const selectedLivery =
    BUS_LIVERIES.find((b) => b.id === progress.selectedBusId) || BUS_LIVERIES[0];
  const selectedSpec =
    BUS_SHOP_SPECS.find((s) => s.liveryId === selectedLivery.id) || BUS_SHOP_SPECS[0];
  const currentCustom = getEffectiveBusCustomization(progress, selectedLivery.id);
  const vehicleCondition =
    progress.vehicleCondition || createDefaultVehicleCondition(progress.vehicleHealthPct);
  const repairCost = calculateRepairCost(vehicleCondition.overall);
  const washCost = calculateWashCost(progress.dirtinessPct);

  const designSpec = getBusDesignSpec(selectedLivery);
  const hasLuggageBays =
    selectedLivery.busCategory === 'setc_long' ||
    selectedLivery.busCategory === 'private_operator' ||
    selectedLivery.id === 'tnstc_deluxe';

  const patchCustom = (partial: Partial<BusCustomization>) => {
    onUpdateCustomization(selectedLivery.id, {
      ...currentCustom,
      ...partial,
    });
  };

  const handleViewModeToggle = (mode: 'exterior' | 'interior') => {
    setViewMode(mode);
    onShowcaseViewModeChange?.(mode);
  };

  const handlePresetAngle = (
    preset: 'front' | 'rear' | 'left' | 'right' | 'interior' | 'cockpit' | 'engine' | 'showroom_hero'
  ) => {
    const isInt = preset === 'interior' || preset === 'cockpit';
    setViewMode(isInt ? 'interior' : 'exterior');
    if (onShowcasePreset) {
      onShowcasePreset(preset);
    } else {
      onShowcaseViewModeChange?.(isInt ? 'interior' : 'exterior');
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const rect = stageRef.current?.getBoundingClientRect();
    const w = Math.max(120, rect?.width || 400);
    const h = Math.max(120, rect?.height || 300);
    const dx = (e.clientX - dragRef.current.x) / w;
    const dy = (e.clientY - dragRef.current.y) / h;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    onShowcaseOrbitDrag?.(dx, dy, 0);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
  };

  const FLEET_PER_PAGE = 4;
  const totalFleetPages = Math.max(1, Math.ceil(BUS_LIVERIES.length / FLEET_PER_PAGE));
  const safeFleetPage = Math.min(fleetPage, totalFleetPages - 1);
  const visibleFleet = BUS_LIVERIES.slice(
    safeFleetPage * FLEET_PER_PAGE,
    safeFleetPage * FLEET_PER_PAGE + FLEET_PER_PAGE
  );

  const PARTS_PER_PAGE = 2;
  const totalPartsPages = Math.max(1, Math.ceil(UPGRADE_CATALOG.length / PARTS_PER_PAGE));
  const safePartsPage = Math.min(partsPage, totalPartsPages - 1);
  const visibleParts = UPGRADE_CATALOG.slice(
    safePartsPage * PARTS_PER_PAGE,
    safePartsPage * PARTS_PER_PAGE + PARTS_PER_PAGE
  );

  const subsystemBars = [
    { label: 'Engine', value: vehicleCondition.engine },
    { label: 'Radiator', value: vehicleCondition.radiator },
    { label: 'Brakes', value: vehicleCondition.brakes },
    { label: 'Steering', value: vehicleCondition.steering },
    { label: 'Suspension', value: vehicleCondition.suspension },
    { label: 'Tyres', value: vehicleCondition.tyres },
    { label: 'Gearbox', value: vehicleCondition.transmission },
    { label: 'Bodywork', value: vehicleCondition.body },
    { label: 'Windshield', value: vehicleCondition.glass },
    { label: 'Lights', value: vehicleCondition.lights },
    { label: 'Doors', value: vehicleCondition.doors },
  ];

  const activeZoneAlerts: string[] = [];
  if (vehicleCondition.zones.leftHeadlightBroken) activeZoneAlerts.push('L-Headlamp');
  if (vehicleCondition.zones.rightHeadlightBroken) activeZoneAlerts.push('R-Headlamp');
  if (vehicleCondition.zones.leftTaillightBroken || vehicleCondition.zones.rightTaillightBroken) {
    activeZoneAlerts.push('Taillamps');
  }
  if (vehicleCondition.zones.leftIndicatorBroken || vehicleCondition.zones.rightIndicatorBroken) {
    activeZoneAlerts.push('Indicators');
  }
  if (vehicleCondition.zones.windshieldCracks > 0) {
    activeZoneAlerts.push(`Windshield Lv${vehicleCondition.zones.windshieldCracks}`);
  }
  if (vehicleCondition.zones.leftWindowCracked) activeZoneAlerts.push('L-Side Glass');
  if (vehicleCondition.zones.rightWindowCracked) activeZoneAlerts.push('R-Side Glass');
  if (vehicleCondition.zones.leftMirrorDamaged || vehicleCondition.zones.rightMirrorDamaged) {
    activeZoneAlerts.push('Side Mirrors');
  }
  if (vehicleCondition.zones.doorJammed) activeZoneAlerts.push('Door Jammed');
  if (vehicleCondition.zones.wheelDamage > 0.25) activeZoneAlerts.push('Wheel/Rim');
  if (vehicleCondition.zones.bumperFrontDent > 0.25) activeZoneAlerts.push('Front Bumper');
  if (vehicleCondition.zones.bumperRearDent > 0.25) activeZoneAlerts.push('Rear Bumper');

  const barColor = (val: number) =>
    val >= 80 ? 'bg-emerald-400' : val >= 45 ? 'bg-amber-400' : 'bg-red-500';
  const textTone = (val: number) =>
    val >= 80 ? 'text-emerald-400' : val >= 45 ? 'text-amber-300' : 'text-red-400';

  const confirmWorkshopService = () => {
    if (!pendingService) return;
    if (onRepairService) {
      onRepairService(pendingService.def.id);
    } else {
      onRepairBus();
    }
    setServiceBanner(`Completed: ${pendingService.def.name}`);
    setPendingService(null);
  };

  return (
    <div className="fixed inset-0 h-[100dvh] z-20 flex flex-col justify-between safe-area-screen lg:p-4 overflow-hidden pointer-events-none select-none">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 pointer-events-auto aaa-panel rounded-xl lg:rounded-2xl px-2.5 lg:px-3.5 py-1.5 lg:py-2 shrink-0 border-[#168BFF]/30">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[34px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1 rounded-xl bg-[#222B38] hover:bg-[#2A3444] border border-[#168BFF]/30 text-xs font-bold text-[#F8FAFC] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#00D4E8]" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-base lg:text-xl tracking-wide text-[#F8FAFC] flex items-center gap-1.5 truncate leading-none">
              <Wrench className="w-4 h-4 text-[#00D4E8] shrink-0" />
              Depot Garage, Workshop &amp; 3D Customization
            </h1>
            <p className="hidden lg:block text-[11px] text-[#94A3B8] truncate mt-0.5">
              {selectedLivery.name} · {selectedLivery.busClass} · {selectedSpec.chassisModel} ·{' '}
              {progress.settings.manualGearbox ? 'Manual 6-Speed' : 'Automated 6-Speed'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl sim-card text-[11px] font-mono font-bold tabular-nums ${
              vehicleCondition.overall < 50
                ? 'border-red-500/40 text-red-300'
                : vehicleCondition.overall < 85
                  ? 'border-amber-500/40 text-amber-300'
                  : 'border-emerald-500/30 text-emerald-300'
            }`}
          >
            <span>Cond {vehicleCondition.overall}%</span>
          </div>
          <div className="px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-xl sim-card border-emerald-500/30 text-xs font-mono font-bold text-emerald-400 tabular-nums">
            ₹{progress.money.toLocaleString('en-IN')}
          </div>
          <button
            onClick={onOpenShop}
            className="min-h-[34px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1 rounded-xl sim-btn-amber text-xs font-black transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4" />
            Shop
          </button>
        </div>
      </header>

      {/* Horizontal Split with Unobstructed Live 3D Bus Stage */}
      <div className="flex-1 flex flex-row items-stretch justify-between gap-2 lg:gap-3 my-1.5 lg:my-2 min-h-0 overflow-hidden">
        {/* Left Sidebar: Paginated Fleet Bays */}
        <aside className="w-40 md:w-48 lg:w-60 aaa-panel rounded-2xl p-2 lg:p-3 pointer-events-auto flex flex-col justify-between overflow-hidden shrink-0">
          <div className="flex items-center justify-between gap-1 px-1 mb-1.5 shrink-0">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 truncate">
              Fleet ({progress.ownedBusIds.length}/{BUS_LIVERIES.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                disabled={safeFleetPage === 0}
                onClick={() => setFleetPage((p) => Math.max(0, p - 1))}
                className="min-h-[26px] min-w-[26px] rounded bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                {safeFleetPage + 1}/{totalFleetPages}
              </span>
              <button
                disabled={safeFleetPage >= totalFleetPages - 1}
                onClick={() => setFleetPage((p) => Math.min(totalFleetPages - 1, p + 1))}
                className="min-h-[26px] min-w-[26px] rounded bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5 flex-1 min-h-0 flex flex-col justify-center">
            {visibleFleet.map((bus) => {
              const owned = progress.ownedBusIds.includes(bus.id);
              const active = progress.selectedBusId === bus.id;
              return (
                <button
                  key={bus.id}
                  disabled={!owned}
                  onClick={() => owned && onSelectBus(bus.id)}
                  className={`w-full p-1.5 lg:p-2 rounded-xl border text-left transition-all flex items-center gap-1.5 lg:gap-2 ${
                    active
                      ? 'bg-[#222B38] border-[#00D4E8] text-[#F8FAFC] shadow-md'
                      : owned
                        ? 'sim-card hover:border-[#168BFF]/50 text-[#F8FAFC]/90 cursor-pointer'
                        : 'bg-[#101318]/75 border-white/5 text-[#94A3B8]/60 cursor-not-allowed'
                  }`}
                >
                  <div className="w-10 lg:w-13 rounded-lg bg-[#101318] p-0.5 border border-white/10 shrink-0 relative">
                    <BusCoachArtwork livery={bus} compact className={owned ? '' : 'opacity-45 grayscale'} />
                    {!owned && (
                      <Lock className="w-3 h-3 text-[#00D4E8] absolute right-0.5 top-0.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] lg:text-xs font-bold truncate">{bus.name}</div>
                    <div className="text-[9px] lg:text-[10px] text-slate-400 truncate">{bus.busClass}</div>
                  </div>
                  {active && <Check className="w-3.5 h-3.5 text-[#00D4E8] shrink-0" />}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Open Interactive 3D Orbit & Cabin Inspection Viewport */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          onWheel={(e) => onShowcaseOrbitDrag?.(0, 0, Math.sign(e.deltaY) * 0.9)}
          className="flex-1 min-w-0 h-full relative pointer-events-auto cursor-grab active:cursor-grabbing touch-none flex flex-col justify-between items-center py-1"
        >
          {/* Top Camera Switcher Bar */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl hud-panel shadow-lg">
            <button
              onClick={() => handleViewModeToggle('exterior')}
              className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[10px] lg:text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                viewMode === 'exterior'
                  ? 'bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-[#F8FAFC] font-black'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <RotateCw className="w-3 h-3" />
              Exterior 360°
            </button>
            <button
              onClick={() => handleViewModeToggle('interior')}
              className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[10px] lg:text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                viewMode === 'interior'
                  ? 'bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-[#F8FAFC] font-black'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Eye className="w-3 h-3" />
              Driver Cabin
            </button>
            {onToggleDoors && (
              <div className="flex items-center gap-1 pl-1 border-l border-white/10">
                <button
                  onClick={onToggleDoors}
                  className={`min-h-[28px] px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                    doorsOpen
                      ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200'
                  }`}
                >
                  {doorsOpen ? 'Close Doors' : 'Open Doors'}
                </button>
                {hasLuggageBays && onToggleLuggage && (
                  <button
                    onClick={onToggleLuggage}
                    className={`min-h-[28px] px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                      luggageOpen
                        ? 'bg-[#168BFF]/25 border border-[#00D4E8]/50 text-[#F8FAFC]'
                        : 'bg-white/10 hover:bg-white/20 text-slate-200'
                    }`}
                  >
                    {luggageOpen ? 'Close Boot' : 'Luggage Boot'}
                  </button>
                )}
              </div>
            )}
            {viewMode === 'exterior' && (
              <div className="flex items-center gap-1 pl-1 border-l border-white/10">
                <button
                  title="Zoom In"
                  onClick={() => onShowcaseOrbitDrag?.(0, 0, -1.3)}
                  className="min-h-[28px] min-w-[28px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  title="Zoom Out"
                  onClick={() => onShowcaseOrbitDrag?.(0, 0, 1.3)}
                  className="min-h-[28px] min-w-[28px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Bottom Quick Angle Presets */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1 p-1 rounded-xl hud-panel shadow-lg border-[#168BFF]/30">
              {(
                [
                  { id: 'showroom_hero', label: 'Showroom' },
                  { id: 'front', label: 'Front' },
                  { id: 'left', label: 'Door Side' },
                  { id: 'right', label: 'Driver Side' },
                  { id: 'rear', label: 'Rear' },
                  { id: 'engine', label: 'Rear Engine' },
                  { id: 'cockpit', label: 'Cockpit' },
                  { id: 'interior', label: 'Cabin' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handlePresetAngle(preset.id)}
                  className="min-h-[26px] px-2 py-0.5 rounded-lg bg-[#222B38] hover:bg-[#168BFF]/25 hover:text-[#00D4E8] text-[9px] lg:text-[10px] font-bold text-[#F8FAFC] cursor-pointer whitespace-nowrap transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="px-3 py-0.5 rounded-lg hud-panel text-[9px] lg:text-[10px] text-[#94A3B8] pointer-events-none tabular-nums">
              {designSpec.chassisTag} · {designSpec.axleConfig} · {designSpec.seatingLayoutLabel} · {selectedSpec.lengthMeters}m · {(selectedSpec.weightKg / 1000).toFixed(1)}T
            </div>
          </div>
        </div>

        {/* Right Sidebar: Tabbed Live Customization, Upgrades & Damage Workshop */}
        <aside className="w-60 md:w-72 lg:w-96 aaa-panel rounded-2xl p-2 lg:p-3.5 pointer-events-auto flex flex-col justify-between overflow-hidden shrink-0">
          {/* Active Coach Compact Summary + Live SVG Livery Preview */}
          {rightTab !== 'workshop' ? (
            <div className="pb-1.5 lg:pb-2 border-b border-white/10 shrink-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] lg:text-sm font-black text-white truncate">{selectedLivery.name}</span>
                <span className="text-[9px] lg:text-[10px] font-mono text-[#00D4E8] font-bold shrink-0">
                  {currentCustom.registrationNumber}
                </span>
              </div>
              <div className="my-1 rounded-xl sim-card px-2 py-1 flex items-center justify-center">
                <BusCoachArtwork
                  livery={selectedLivery}
                  bodyColorHex={currentCustom.bodyColorHex}
                  stripeColorHex={currentCustom.stripeColorHex}
                  registrationNumber={currentCustom.registrationNumber}
                  wheelStyleId={currentCustom.wheelStyleId}
                  headlightStyleId={currentCustom.headlightStyleId}
                  compact
                  className="max-w-[155px] lg:max-w-[185px]"
                />
              </div>
              <div className="grid grid-cols-5 gap-1 text-[8px] lg:text-[9px] font-mono tabular-nums text-center">
                <div className="sim-card rounded-lg py-0.5 lg:py-1">
                  <span className="text-slate-400 block">HP</span>
                  <span className="font-bold text-white">{selectedSpec.engineHp}</span>
                </div>
                <div className="sim-card rounded-lg py-0.5 lg:py-1">
                  <span className="text-slate-400 block">Nm</span>
                  <span className="font-bold text-[#00D4E8]">{selectedSpec.torqueNm}</span>
                </div>
                <div className="sim-card rounded-lg py-0.5 lg:py-1">
                  <span className="text-slate-400 block">Tank</span>
                  <span className="font-bold text-sky-300">{selectedSpec.fuelCapacityLiters}L</span>
                </div>
                <div className="sim-card rounded-lg py-0.5 lg:py-1">
                  <span className="text-slate-400 block">Max</span>
                  <span className="font-bold text-emerald-400">{selectedSpec.topSpeedKmh}</span>
                </div>
                <div className="sim-card rounded-lg py-0.5 lg:py-1">
                  <span className="text-slate-400 block">Gear</span>
                  <span className="font-bold text-[#168BFF]">
                    {progress.settings.manualGearbox ? '6MT' : '6AT'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="pb-1.5 border-b border-white/10 shrink-0 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#00D4E8]">
                  Mechanical Inspection Bay
                </div>
                <div className="text-xs lg:text-sm font-black text-white truncate">
                  {selectedLivery.name} · {currentCustom.registrationNumber}
                </div>
              </div>
              <div className={`text-sm font-mono font-black tabular-nums ${textTone(vehicleCondition.overall)}`}>
                {vehicleCondition.overall}%
              </div>
            </div>
          )}

          {/* 4 Compact Sub-Tabs Unified to Electric Blue Active Highlight */}
          <div className="grid grid-cols-4 gap-1 my-1.5 p-0.5 lg:p-1 rounded-xl bg-[#101318] border border-white/10 shrink-0">
            <button
              onClick={() => setRightTab('paint')}
              className={`min-h-[28px] lg:min-h-[30px] rounded-lg text-[9px] lg:text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                rightTab === 'paint'
                  ? 'bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-[#F8FAFC] font-black'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Palette className="w-3 h-3" />
              Paint
            </button>
            <button
              onClick={() => setRightTab('interior')}
              className={`min-h-[28px] lg:min-h-[30px] rounded-lg text-[9px] lg:text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                rightTab === 'interior'
                  ? 'bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-[#F8FAFC] font-black'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Disc className="w-3 h-3" />
              Cabin
            </button>
            <button
              onClick={() => setRightTab('upgrades')}
              className={`min-h-[28px] lg:min-h-[30px] rounded-lg text-[9px] lg:text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                rightTab === 'upgrades'
                  ? 'bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-[#F8FAFC] font-black'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              Parts
            </button>
            <button
              onClick={() => setRightTab('workshop')}
              className={`min-h-[28px] lg:min-h-[30px] rounded-lg text-[9px] lg:text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                rightTab === 'workshop'
                  ? 'bg-gradient-to-r from-[#168BFF] to-[#00D4E8] text-[#F8FAFC] font-black'
                  : vehicleCondition.overall < 85
                    ? 'text-amber-300 hover:bg-white/5'
                    : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Wrench className="w-3 h-3" />
              Repair
            </button>
          </div>

          {/* Tab Body */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
            {rightTab === 'paint' && (
              <div className="space-y-1.5 lg:space-y-2.5">
                <div>
                  <label className="block text-[9px] lg:text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Coach Paint &amp; Stripe Livery
                  </label>
                  <div className="grid grid-cols-4 gap-1 lg:gap-1.5">
                    {PAINT_PALETTE.map((p) => {
                      const active = currentCustom.bodyColorHex === p.bodyHex;
                      return (
                        <button
                          key={p.id}
                          title={p.name}
                          onClick={() =>
                            patchCustom({
                              bodyColorHex: p.bodyHex,
                              stripeColorHex: p.stripeHex,
                            })
                          }
                          className={`h-6 lg:h-8 rounded-lg border-2 flex items-center justify-center cursor-pointer transition-transform ${
                            active ? 'border-[#00D4E8] scale-105' : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: p.hex }}
                        >
                          {active && <Check className="w-3 h-3 lg:w-3.5 lg:h-3.5 text-white drop-shadow" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Tamil Nadu Registration Plate
                  </label>
                  <input
                    type="text"
                    maxLength={14}
                    value={currentCustom.registrationNumber}
                    onChange={(e) =>
                      patchCustom({ registrationNumber: e.target.value.toUpperCase() })
                    }
                    className="w-full min-h-[34px] px-2.5 py-1 rounded-xl bg-[#168BFF]/12 border border-[#168BFF]/40 text-[#F8FAFC] font-mono font-bold text-xs tracking-wider focus:outline-none focus:border-[#00D4E8]"
                    placeholder="TN 38 N 1402"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Wheel Trim Style
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {WHEEL_STYLES.map((w) => {
                      const active = currentCustom.wheelStyleId === w.id;
                      return (
                        <button
                          key={w.id}
                          onClick={() => patchCustom({ wheelStyleId: w.id })}
                          className={`py-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                            active
                              ? 'bg-[#168BFF]/20 border-[#00D4E8] text-[#F8FAFC]'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <Disc className="w-3.5 h-3.5" />
                          <span>{w.id.toUpperCase()}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Headlight Beam &amp; DRL Optics
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HEADLIGHT_STYLES.map((hl) => {
                      const active = (currentCustom.headlightStyleId || 'halogen') === hl.id;
                      return (
                        <button
                          key={hl.id}
                          title={hl.name}
                          onClick={() => patchCustom({ headlightStyleId: hl.id })}
                          className={`py-1.5 px-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                            active
                              ? 'bg-[#168BFF]/20 border-[#00D4E8] text-[#F8FAFC]'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <Lightbulb className="w-3 h-3 shrink-0" style={{ color: hl.cssHex }} />
                          <span className="truncate">
                            {hl.id === 'amber_drl' ? 'AMBER' : hl.id.toUpperCase()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Side Mirror Trim
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MIRROR_STYLES.map((ms) => {
                      const active = (currentCustom.mirrorStyleId || 'tnstc_black') === ms.id;
                      return (
                        <button
                          key={ms.id}
                          title={ms.name}
                          onClick={() => patchCustom({ mirrorStyleId: ms.id })}
                          className={`py-1.5 px-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                            active
                              ? 'bg-[#168BFF]/20 border-[#00D4E8] text-[#F8FAFC]'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: ms.cssHex }}
                          />
                          <span className="truncate">
                            {ms.id === 'tnstc_black'
                              ? 'MATTE'
                              : ms.id === 'highway_chrome'
                                ? 'CHROME'
                                : 'GOLD'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Tyre Sidewall Profile
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {TYRE_STYLES.map((ts) => {
                      const active = (currentCustom.tyreStyleId || 'std_highway') === ts.id;
                      return (
                        <button
                          key={ts.id}
                          title={ts.name}
                          onClick={() => patchCustom({ tyreStyleId: ts.id })}
                          className={`py-1.5 px-1.5 rounded-xl border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                            active
                              ? 'bg-[#168BFF]/20 border-[#00D4E8] text-[#F8FAFC]'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                            style={{ backgroundColor: ts.cssHex }}
                          />
                          <span className="truncate">
                            {ts.id === 'std_highway'
                              ? 'STD'
                              : ts.id === 'gold_ring'
                                ? 'GOLD'
                                : 'WHITE'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {rightTab === 'interior' && (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Cabin Upholstery
                  </label>
                  <div className="space-y-1">
                    {UPHOLSTERY_STYLES.map((u) => {
                      const active = currentCustom.upholsteryId === u.id;
                      return (
                        <button
                          key={u.id}
                          onClick={() => patchCustom({ upholsteryId: u.id })}
                          className={`w-full px-2.5 py-1.5 rounded-xl border text-left text-[11px] font-semibold flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-[#168BFF]/20 border-[#00D4E8] text-white'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-sm border border-white/30 shrink-0"
                              style={{ backgroundColor: u.accent }}
                            />
                            <span className="truncate">{u.name}</span>
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-[#00D4E8] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Dashboard Accessory
                  </label>
                  <div className="space-y-1">
                    {DASH_ACCESSORIES.map((acc) => {
                      const active = (currentCustom.dashAccessoryId || 'none') === acc.id;
                      return (
                        <button
                          key={acc.id}
                          onClick={() => patchCustom({ dashAccessoryId: acc.id })}
                          className={`w-full px-2.5 py-1.5 rounded-xl border text-left text-[11px] font-semibold flex items-center justify-between gap-2 cursor-pointer ${
                            active
                              ? 'bg-[#168BFF]/20 border-[#00D4E8] text-[#F8FAFC]'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{acc.name}</div>
                            <div className="text-[9px] text-[#94A3B8] truncate">{acc.desc}</div>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 text-[#00D4E8] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Condition & Quick Wash/Overhaul */}
                <div className="p-2 rounded-xl sim-card space-y-1.5">
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-mono tabular-nums">
                    <div>
                      <div className="flex justify-between text-slate-400 mb-0.5">
                        <span>Condition</span>
                        <span className={textTone(vehicleCondition.overall)}>
                          {vehicleCondition.overall}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-sm bg-white/10 overflow-hidden">
                        <div
                          className={`h-full ${barColor(vehicleCondition.overall)}`}
                          style={{ width: `${Math.max(0, Math.min(100, vehicleCondition.overall))}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-400 mb-0.5">
                        <span>Dust</span>
                        <span className={progress.dirtinessPct > 55 ? 'text-amber-400' : 'text-sky-300'}>
                          {Math.round(progress.dirtinessPct)}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-sm bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${Math.max(0, Math.min(100, progress.dirtinessPct))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      disabled={repairCost === 0 || progress.money < repairCost}
                      onClick={() => {
                        if (onRepairService) onRepairService('full_body');
                        else onRepairBus();
                        setServiceBanner('Coach Overhaul Completed');
                      }}
                      className="min-h-[30px] py-1 px-2 rounded-lg text-[10px] font-bold bg-[#168BFF]/20 hover:bg-[#168BFF]/35 border border-[#00D4E8]/45 text-[#F8FAFC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono tabular-nums"
                    >
                      {repairCost === 0 ? 'Healthy' : `Full Fix (-₹${repairCost})`}
                    </button>
                    <button
                      disabled={washCost === 0 || progress.money < washCost}
                      onClick={() => {
                        onWashBus();
                        setServiceBanner('Foam & Mud Wash Completed');
                      }}
                      className="min-h-[30px] py-1 px-2 rounded-lg text-[10px] font-bold bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono tabular-nums"
                    >
                      {washCost === 0 ? 'Clean' : `Wash (-₹${washCost})`}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {rightTab === 'upgrades' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Installed Performance Parts ({progress.equippedUpgrades.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      disabled={safePartsPage === 0}
                      onClick={() => setPartsPage((p) => Math.max(0, p - 1))}
                      className="min-h-[26px] min-w-[26px] rounded bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      {safePartsPage + 1}/{totalPartsPages}
                    </span>
                    <button
                      disabled={safePartsPage >= totalPartsPages - 1}
                      onClick={() => setPartsPage((p) => Math.min(totalPartsPages - 1, p + 1))}
                      className="min-h-[26px] min-w-[26px] rounded bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {visibleParts.map((u) => {
                  const owned = progress.ownedUpgrades.includes(u.id);
                  const equipped = progress.equippedUpgrades.includes(u.id);
                  return (
                    <div
                      key={u.id}
                      className={`p-2.5 rounded-xl border ${
                        equipped ? 'bg-[#168BFF]/15 border-[#00D4E8]/50' : 'sim-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">{u.name}</span>
                        <span className="text-[10px] font-mono text-[#00D4E8] shrink-0">{u.statBoost}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{u.description}</p>
                      <div className="mt-1.5">
                        {owned ? (
                          <button
                            onClick={() => onToggleUpgrade(u.id)}
                            className={`w-full min-h-[28px] py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              equipped
                                ? 'sim-btn-amber'
                                : 'bg-white/10 hover:bg-white/20 text-slate-200'
                            }`}
                          >
                            {equipped ? 'Equipped (Click to Remove)' : 'Equip Part'}
                          </button>
                        ) : (
                          <button
                            onClick={onOpenShop}
                            className="w-full min-h-[28px] py-1 rounded-lg bg-[#168BFF]/15 hover:bg-[#168BFF]/25 border border-[#00D4E8]/40 text-[#00D4E8] text-[11px] font-bold cursor-pointer"
                          >
                            Buy in Shop (₹{u.price})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {rightTab === 'workshop' && (
              <div className="space-y-2">
                {/* 11-Subsystem Vehicle Damage Dashboard */}
                <div className="p-2 rounded-xl sim-card space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>11-Point Coach Diagnostics</span>
                    <button
                      disabled={washCost === 0 || progress.money < washCost}
                      onClick={() => {
                        onWashBus();
                        setServiceBanner('Coach Washed & Detailed');
                      }}
                      className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 disabled:opacity-40 cursor-pointer font-mono text-[9px]"
                    >
                      {washCost === 0 ? 'Body Clean' : `Wash ₹${washCost}`}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9px] font-mono tabular-nums">
                    {subsystemBars.map((s) => (
                      <div key={s.label}>
                        <div className="flex justify-between text-slate-300">
                          <span>{s.label}</span>
                          <span className={textTone(s.value)}>{Math.round(s.value)}%</span>
                        </div>
                        <div className="h-1 rounded-sm bg-white/10 overflow-hidden mt-0.5">
                          <div className={`h-full ${barColor(s.value)}`} style={{ width: `${s.value}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  {activeZoneAlerts.length > 0 && (
                    <div className="pt-1 border-t border-white/10 flex flex-wrap gap-1">
                      {activeZoneAlerts.map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded bg-red-950/80 border border-red-500/40 text-[9px] font-mono text-red-200"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* 10 Selective Workshop Services */}
                <div className="space-y-1">
                  {REPAIR_SERVICES.map((svc) => {
                    const cost = calculateSelectiveRepairCost(vehicleCondition, svc.id);
                    const affordable = progress.money >= cost;
                    return (
                      <div
                        key={svc.id}
                        className="p-2 rounded-xl sim-card flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-white truncate">{svc.name}</div>
                          <div className="text-[9px] text-slate-400 truncate">
                            {svc.timeLabel} · {svc.desc}
                          </div>
                        </div>
                        <button
                          disabled={cost === 0 || !affordable}
                          onClick={() => setPendingService({ def: svc, cost })}
                          className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[10px] font-mono font-black shrink-0 tabular-nums cursor-pointer ${
                            cost === 0
                              ? 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 cursor-default'
                              : affordable
                                ? 'sim-btn-amber'
                                : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {cost === 0 ? 'OK' : `₹${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Workshop Service Confirmation Modal */}
      {pendingService && (
        <div className="fixed inset-0 z-50 bg-[#101318]/90 flex items-center justify-center safe-area-screen p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl aaa-panel border-[#168BFF]/40 shadow-2xl p-4 space-y-3 text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#168BFF]/15 border border-[#00D4E8]/40 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4 text-[#00D4E8]" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#00D4E8]">
                    Confirm Depot Workshop Job · {pendingService.def.timeLabel}
                  </div>
                  <h3 className="text-base font-black text-white mt-0.5">{pendingService.def.name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{pendingService.def.desc}</p>
                </div>
              </div>
              <button
                onClick={() => setPendingService(null)}
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl sim-card p-3 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-slate-300">
                <span>Current Balance</span>
                <span>₹{progress.money.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#00D4E8] font-bold">
                <span>Workshop Estimate</span>
                <span>-₹{pendingService.cost.toLocaleString('en-IN')}</span>
              </div>
              <div className="pt-1.5 border-t border-white/10 flex justify-between text-emerald-400 font-bold">
                <span>Balance After Service</span>
                <span>₹{Math.max(0, progress.money - pendingService.cost).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {vehicleCondition.overall < 45 && pendingService.def.id === 'quick_repair' && (
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-950/60 border border-amber-500/30 text-[11px] text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Quick Fix restores drivability to ~78%. Choose Full Overhaul for 100%.</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setPendingService(null)}
                className="min-h-[40px] rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmWorkshopService}
                className="min-h-[40px] rounded-xl sim-btn-amber text-xs font-black cursor-pointer"
              >
                Authorize Repair
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GPU-Composited Workshop Service Toast */}
      <div
        className={`pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ${
          serviceBanner ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
        }`}
        aria-live="polite"
      >
        {serviceBanner && (
          <div className="px-4 py-2 rounded-xl sim-btn-amber text-xs font-black shadow-xl flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{serviceBanner}</span>
          </div>
        )}
      </div>
    </div>
  );
}
