import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  FlipHorizontal2,
  LayoutGrid,
  Move,
  RotateCcw,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { BUS_LIVERIES, ROUTES } from '../game/constants';
import { GameTelemetry } from '../game/gameEngine';
import {
  ALL_HUD_ELEMENT_IDS,
  HUD_ELEMENT_META,
  HUD_PRESET_LABELS,
  HudEditorConfig,
  HudElementId,
  HudPresetId,
  applyHandednessToElements,
  clampHudElementLayout,
  createHudPreset,
  sanitizeHudEditorConfig,
} from '../game/hudLayoutConfig';
import { GameSettings } from '../game/gameStore';
import { GameHUD } from './GameHUD';

interface HudEditorScreenProps {
  initialConfig: HudEditorConfig;
  settings: GameSettings;
  onSave: (nextConfig: HudEditorConfig) => void;
  onCancel: () => void;
  onResetHudOnly: () => HudEditorConfig;
}

const SAMPLE_TELEMETRY: GameTelemetry = {
  speedKmh: 68,
  rpm: 1620,
  airPressure: 108,
  airPressurePrimary: 108,
  airPressureSecondary: 105,
  fuelPct: 78,
  engineTempC: 86,
  engineRunning: true,
  fatiguePct: 18,
  healthPct: 96,
  dirtinessPct: 12,
  ticketsIssued: 34,
  radioStationId: 1,
  seatOffsetY: 0,
  mirrorWide: false,
  announcementText: null,
  gear: '4',
  currentStopName: 'Perundurai SIPCOT',
  currentStopTamil: 'பெருந்துறை சிப்காட்',
  passengerGroup: 'Intercity Express',
  nextStopDistanceMeters: 3400,
  isAtStop: false,
  canOpenDoors: false,
  doorsOpen: false,
  parkingBrake: false,
  clutchPressed: false,
  manualGearbox: true,
  passengersBoarded: 34,
  passengersOnboard: 34,
  totalMassKg: 13200,
  totalPassengers: 48,
  totalEarnings: 1480,
  fuelSpentTrip: 0,
  tollsPaidTrip: 35,
  passengerSatisfaction: 94,
  timeRemaining: 1240,
  routeCompleted: false,
  missionFailed: false,
  activeRoute: ROUTES[0],
  cameraMode: 0,
  timeOfDay: 'afternoon',
  weather: 'sunny',
  targetWeather: 'sunny',
  weatherBlend: 1,
  rainIntensity: 0,
  mistIntensity: 0,
  roadWetness: 0,
  windshieldOcclusion: 0,
  wiperSweepPhase: 0,
  dynamicWeatherEnabled: true,
  engineOverheat: false,
  lowAirPressure: false,
  gripFactor: 1,
  isDrifting: false,
  isBraking: false,
  steerAngle: -0.08,
  leftIndicator: false,
  rightIndicator: false,
  hazardLights: false,
  wipersOn: false,
  cruiseSpeed: null,
  headlightsOn: true,
  parkingLightsOn: true,
  highBeam: false,
  activeHornId: 0,
  livery: BUS_LIVERIES[0],
  busX: 24000,
  busZ: -22000,
  busHeading: 0.4,
  nextStopX: 54000,
  nextStopZ: -32000,
  nextManeuver: 'straight',
  maneuverDistance: 850,
  nextRoadName: 'NH-544 Six-Lane Expressway',
  routePolyline: [],
  trafficDots: [],
  convoyPeers: [],
  isWrongWay: false,
  isSpeeding: false,
  zoneSpeedLimitKmh: 80,
  upcomingSignal: null,
  upcomingSignalDistance: 999,
  ruleAlert: null,
  nearFacilityPrompt: null,
  gameMode: 'career',
  speedUnit: 'kmh',
  estimatedArrivalSec: 4920,
  totalDistanceTraveledM: 42600,
  isReplaying: false,
  replayPaused: false,
  replayProgressPct: 0,
  replayFrameCount: 0,
  replaySpeedMult: 1,
  collisionsCountTrip: 0,
  brakeTempC: 112,
  brakeFadeFactor: 1,
  isStalled: false,
  surfaceType: 'smooth_asphalt',
  surfaceLabel: 'NH Asphalt',
  turboBoostBar: 0.4,
  mirrorPeek: null,
  dayNightCycleSpeed: 'slow',
  wiperSpeed: 0,
  odometerKm: 48253,
  tripKm: 42.6,
  batteryVolts: 27.6,
  oilPressureBar: 4.1,
  absActive: false,
  seatbeltOn: true,
  checkEngine: false,
  cabinLightOn: false,
  dashBrightness: 1,
  mirrorYawOffset: 0,
  mirrorPitchOffset: 0,
  cockpitVariantLabel: 'Ashok Leyland BS6',
  highwayCode: 'NH-544',
  roadCategory: 'nh_expressway',
  noOvertaking: false,
  nextTownName: 'Erode',
  nextTownDistanceMeters: 18400,
  upcomingJunctionName: 'Chengapalli Flyover',
  routeTotalDistanceMeters: 165000,
  routeRemainingMeters: 124000,
  routeProgressPct: 25,
  damageInspectionMode: false,
};

const noop = () => {};

export function HudEditorScreen({
  initialConfig,
  settings,
  onSave,
  onCancel,
  onResetHudOnly,
}: HudEditorScreenProps) {
  const [draft, setDraft] = useState<HudEditorConfig>(() => sanitizeHudEditorConfig(initialConfig));
  const [selectedId, setSelectedId] = useState<HudElementId>('steering');
  const [inspectorTab, setInspectorTab] = useState<'element' | 'global' | 'presets'>('element');
  const [filterCat, setFilterCat] = useState<'all' | 'driving' | 'switches' | 'telemetry'>('all');
  const [previewLive, setPreviewLive] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: HudElementId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const selectedMeta = useMemo(
    () => HUD_ELEMENT_META.find((m) => m.id === selectedId) || HUD_ELEMENT_META[0],
    [selectedId]
  );
  const selectedEl = draft.elements[selectedId];

  const updateElement = (id: HudElementId, patch: Partial<HudEditorConfig['elements'][HudElementId]>) => {
    setDraft((prev) => {
      const merged = clampHudElementLayout(
        { ...prev.elements[id], ...patch },
        prev.elements[id],
        prev.safeMarginPct
      );
      return {
        ...prev,
        preset: 'custom',
        elements: {
          ...prev.elements,
          [id]: merged,
        },
      };
    });
  };

  const updateGlobal = (patch: Partial<HudEditorConfig>) => {
    setDraft((prev) => {
      const nextMargin = patch.safeMarginPct ?? prev.safeMarginPct;
      const nextElements = { ...prev.elements };
      if (patch.safeMarginPct !== undefined) {
        for (const id of ALL_HUD_ELEMENT_IDS) {
          nextElements[id] = clampHudElementLayout(nextElements[id], nextElements[id], nextMargin);
        }
      }
      return sanitizeHudEditorConfig({
        ...prev,
        ...patch,
        elements: nextElements,
      });
    });
  };

  const handleSelectPreset = (presetId: HudPresetId) => {
    if (presetId === 'custom') {
      setDraft((prev) => ({ ...prev, preset: 'custom' }));
      return;
    }
    setDraft((prev) => createHudPreset(presetId, prev.handedness));
  };

  const handleSwapHandedness = () => {
    setDraft((prev) => {
      const nextHandedness = prev.handedness === 'standard' ? 'swapped' : 'standard';
      return {
        ...prev,
        preset: 'custom',
        handedness: nextHandedness,
        elements: applyHandednessToElements(prev.elements, 'swapped', prev.safeMarginPct),
      };
    });
  };

  const handlePointerDownItem = (e: React.PointerEvent<HTMLDivElement>, id: HudElementId) => {
    if (previewLive) return;
    e.stopPropagation();
    setSelectedId(id);
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cur = draft.elements[id];
    const centerPxX = (cur.x / 100) * rect.width;
    const centerPxY = (cur.y / 100) * rect.height;
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - rect.left - centerPxX,
      offsetY: e.clientY - rect.top - centerPxY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveStage = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = dragRef.current;
    if (!active || e.pointerId !== active.pointerId) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = ((e.clientX - rect.left - active.offsetX) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top - active.offsetY) / rect.height) * 100;
    updateElement(active.id, { x: xPct, y: yPct });
  };

  const handlePointerUpStage = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current && dragRef.current.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const visibleCatalog = HUD_ELEMENT_META.filter((m) =>
    filterCat === 'all' ? true : m.category === filterCat
  );

  return (
    <div className="fixed inset-0 h-[100dvh] z-40 bg-[#101114]/96 flex flex-col safe-area-screen text-[#F5F3ED] select-none overflow-hidden">
      {/* Header Bar */}
      <header className="px-3 lg:px-5 py-2 bg-[#191A1F] border-b border-[#C8A45B]/25 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#C8A45B]/15 border border-[#C8A45B]/45 flex items-center justify-center shrink-0">
            <LayoutGrid className="w-4 h-4 text-[#C8A45B]" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8A45B] truncate">
              Driving HUD Customization Studio
            </div>
            <h1 className="font-heading text-base lg:text-xl leading-none tracking-wide truncate">
              Drag, Scale &amp; Tune Every Cockpit HUD Control
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
          <button
            onClick={() => setPreviewLive((v) => !v)}
            className={`min-h-[34px] px-2.5 lg:px-3 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              previewLive
                ? 'lux-btn-gold'
                : 'bg-[#222329] hover:bg-[#2a2b33] border-[#C8A45B]/30 text-[#F5F3ED]'
            }`}
          >
            {previewLive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-[#C8A45B]" />}
            <span className="hidden sm:inline">{previewLive ? 'Edit Layout' : 'Preview Live HUD'}</span>
          </button>

          <button
            onClick={() => {
              const resetCfg = sanitizeHudEditorConfig(onResetHudOnly());
              setDraft(resetCfg);
              setResetNotice('HUD layout reset to factory Classic (progress & vehicles untouched)');
              window.setTimeout(() => setResetNotice(null), 3200);
            }}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#222329] hover:bg-[#2a2b33] border border-[#C8A45B]/25 text-[11px] font-bold text-[#F5F3ED] flex items-center gap-1.5 cursor-pointer"
            title="Reset HUD Layout Only"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#C8A45B]" />
            <span className="hidden md:inline">Reset HUD Only</span>
          </button>

          <button
            onClick={onCancel}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#222329] hover:bg-[#2a2b33] border border-white/15 text-[11px] font-bold text-[#A6A6A6] hover:text-[#F5F3ED] flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cancel</span>
          </button>

          <button
            onClick={() => onSave(sanitizeHudEditorConfig(draft))}
            className="min-h-[34px] px-3 lg:px-4 rounded-lg lux-btn-gold text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Save HUD
          </button>
        </div>
      </header>

      {resetNotice && (
        <div className="px-4 py-1.5 bg-[#C8A45B]/15 border-b border-[#C8A45B]/35 text-[11px] font-semibold text-[#F5F3ED] text-center">
          {resetNotice}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-2.5 p-2.5 lg:p-3 overflow-hidden">
        {/* Left / Center Stage: Interactive Drag Canvas or Live GameHUD Preview */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-2 min-h-0">
          {/* Quick Preset Bar */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl lux-panel flex-wrap">
            <div className="flex items-center gap-1 flex-wrap">
              {HUD_PRESET_LABELS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleSelectPreset(p.id)}
                  className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                    draft.preset === p.id
                      ? 'lux-btn-gold'
                      : 'bg-[#222329] hover:bg-[#2b2c34] border-white/10 text-[#A6A6A6] hover:text-[#F5F3ED]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <button
              onClick={handleSwapHandedness}
              className="min-h-[28px] px-2.5 rounded-lg bg-[#222329] hover:bg-[#2b2c34] border border-[#C8A45B]/30 text-[11px] font-bold text-[#C8A45B] flex items-center gap-1.5 cursor-pointer"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              {draft.handedness === 'standard' ? 'Standard Layout' : 'Mirrored / Left-Hand'}
            </button>
          </div>

          {/* Interactive HUD Drag Canvas */}
          <div
            ref={stageRef}
            onPointerMove={handlePointerMoveStage}
            onPointerUp={handlePointerUpStage}
            onPointerCancel={handlePointerUpStage}
            className="relative flex-1 min-h-[240px] rounded-2xl border border-[#C8A45B]/30 bg-[#101114] overflow-hidden shadow-2xl"
          >
            {/* Subtle alignment grid */}
            <div
              className="absolute inset-0 pointer-events-none opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(200,164,91,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(200,164,91,0.16) 1px, transparent 1px)',
                backgroundSize: '10% 10%',
              }}
            />

            {/* Safe Margin Indicator Frame */}
            <div
              className="absolute pointer-events-none border border-dashed border-[#C8A45B]/35 rounded-xl"
              style={{
                inset: `${draft.safeMarginPct}%`,
              }}
            />

            {previewLive ? (
              <div className="relative w-full h-full pointer-events-none">
                <GameHUD
                  telemetry={SAMPLE_TELEMETRY}
                  steeringMode={settings.steeringMode}
                  steeringWheelSize={settings.steeringWheelSize ?? 1.0}
                  steeringWheelOffsetX={settings.steeringWheelOffsetX ?? 0}
                  steeringWheelOffsetY={settings.steeringWheelOffsetY ?? 0}
                  hudOpacity={draft.globalOpacity}
                  hudScale={draft.globalScale}
                  hudLayout={settings.hudLayout ?? 'standard'}
                  hudEditorConfig={draft}
                  cockpitHudMode={settings.cockpitHudMode ?? 'full_cockpit'}
                  vibrationEnabled={false}
                  showPerformanceHud={false}
                  isMuted={true}
                  onAirHorn={noop}
                  onStartAirHorn={noop}
                  onStopAirHorn={noop}
                  onConductorWhistle={noop}
                  onToggleDoors={noop}
                  onToggleReverse={noop}
                  onToggleParkingBrake={noop}
                  onShiftGearUp={noop}
                  onShiftGearDown={noop}
                  onRefuel={noop}
                  onToggleIgnition={noop}
                  onCycleRadio={noop}
                  onSelectRadio={noop}
                  onRestBreak={noop}
                  onRepairRoadside={noop}
                  onWashRoadside={noop}
                  onAdjustSeat={noop}
                  onToggleMirror={noop}
                  onPeekMirror={noop}
                  onAnnounceStop={noop}
                  onToggleReplayPause={noop}
                  onScrubReplay={noop}
                  onSetReplaySpeed={noop}
                  onExitReplay={noop}
                  onCycleCamera={noop}
                  onSetCameraMode={noop}
                  onCameraLookDelta={noop}
                  onResetCameraLook={noop}
                  onSetTimeOfDay={noop}
                  onSetWeather={noop}
                  onCycleWeather={noop}
                  onToggleHeadlights={noop}
                  onToggleHighBeam={noop}
                  onToggleLeftIndicator={noop}
                  onToggleRightIndicator={noop}
                  onToggleHazardLights={noop}
                  onToggleCruiseControl={noop}
                  onToggleWipers={noop}
                  onSelectHorn={noop}
                  onToggleMute={noop}
                  onPause={noop}
                  onMobileInput={noop}
                />
              </div>
            ) : (
              HUD_ELEMENT_META.map((meta) => {
                const el = draft.elements[meta.id];
                const isSelected = selectedId === meta.id;
                const catMult =
                  meta.id === 'steering'
                    ? draft.wheelScale
                    : meta.id === 'accelerator' || meta.id === 'brake' || meta.id === 'clutch'
                      ? draft.pedalScale
                      : meta.id === 'gps'
                        ? draft.gpsScale
                        : 1;
                const effectiveScale = Math.max(0.55, Math.min(1.65, draft.globalScale * el.scale * catMult));
                const effectiveOpacity = el.visible ? Math.max(0.2, draft.globalOpacity * el.opacity) : 0.24;

                return (
                  <div
                    key={meta.id}
                    data-hud-editor-node={meta.id}
                    onPointerDown={(e) => handlePointerDownItem(e, meta.id)}
                    style={{
                      left: `${el.x}%`,
                      top: `${el.y}%`,
                      width: `${meta.defaultW}px`,
                      height: `${meta.defaultH}px`,
                      transform: `translate(-50%, -50%) scale(${effectiveScale})`,
                      opacity: effectiveOpacity,
                    }}
                    className={`absolute rounded-xl border px-1.5 py-1 flex flex-col items-center justify-center text-center cursor-grab active:cursor-grabbing transition-colors ${
                      isSelected
                        ? 'bg-[#C8A45B]/22 border-[#C8A45B] ring-2 ring-[#C8A45B]/60 z-20'
                        : el.visible
                          ? 'bg-[#191A1F]/90 border-white/25 hover:border-[#C8A45B]/60 z-10'
                          : 'bg-[#101114]/70 border-dashed border-[#D9534F]/60 z-10'
                    }`}
                  >
                    <div className="flex items-center gap-1 text-[10px] font-black tracking-wider text-[#F5F3ED]">
                      <Move className="w-2.5 h-2.5 text-[#C8A45B]" />
                      <span>{meta.shortCode}</span>
                    </div>
                    <div className="text-[9px] font-mono text-[#A6A6A6] tabular-nums">
                      {Math.round(el.x)}%, {Math.round(el.y)}%
                    </div>
                    {!el.visible && (
                      <span className="text-[8px] font-mono uppercase text-[#D9534F] font-bold">
                        Hidden
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Inspector Sidebar */}
        <aside className="col-span-12 lg:col-span-4 rounded-2xl lux-panel p-3 flex flex-col gap-2.5 min-h-0 overflow-hidden">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#101114] border border-white/10 shrink-0">
            {[
              { id: 'element', label: 'Selected', icon: Move },
              { id: 'global', label: 'Global', icon: Sliders },
              { id: 'presets', label: 'All 18', icon: Sparkles },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setInspectorTab(t.id as 'element' | 'global' | 'presets')}
                  className={`min-h-[32px] px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    inspectorTab === t.id
                      ? 'lux-btn-gold'
                      : 'text-[#A6A6A6] hover:text-[#F5F3ED]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
            {inspectorTab === 'element' && (
              <>
                <div className="p-2.5 rounded-xl lux-card space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-[#C8A45B]">
                        {selectedMeta.category} control
                      </div>
                      <div className="text-sm font-black text-[#F5F3ED] truncate">
                        {selectedMeta.label}
                      </div>
                    </div>
                    <button
                      onClick={() => updateElement(selectedId, { visible: !selectedEl.visible })}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        selectedEl.visible
                          ? 'bg-[#C8A45B]/20 border-[#C8A45B]/50 text-[#F5F3ED]'
                          : 'bg-[#222329] border-[#D9534F]/50 text-[#D9534F]'
                      }`}
                    >
                      {selectedEl.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {selectedEl.visible ? 'Visible' : 'Hidden'}
                    </button>
                  </div>

                  {/* Fine Nudge D-Pad */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="text-[11px] text-[#A6A6A6]">
                      Position:{' '}
                      <span className="font-mono text-[#F5F3ED] tabular-nums">
                        {selectedEl.x.toFixed(0)}%, {selectedEl.y.toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateElement(selectedId, { x: selectedEl.x - 2 })}
                        className="p-1.5 rounded-lg bg-[#101114] border border-white/10 hover:border-[#C8A45B]/50 cursor-pointer"
                        aria-label="Nudge left"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => updateElement(selectedId, { y: selectedEl.y - 2 })}
                        className="p-1.5 rounded-lg bg-[#101114] border border-white/10 hover:border-[#C8A45B]/50 cursor-pointer"
                        aria-label="Nudge up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => updateElement(selectedId, { y: selectedEl.y + 2 })}
                        className="p-1.5 rounded-lg bg-[#101114] border border-white/10 hover:border-[#C8A45B]/50 cursor-pointer"
                        aria-label="Nudge down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => updateElement(selectedId, { x: selectedEl.x + 2 })}
                        className="p-1.5 rounded-lg bg-[#101114] border border-white/10 hover:border-[#C8A45B]/50 cursor-pointer"
                        aria-label="Nudge right"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Per-element Scale & Opacity */}
                  <div className="space-y-2 pt-1">
                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-0.5">
                        <span className="text-[#A6A6A6]">Element Scale</span>
                        <span className="font-mono text-[#C8A45B] tabular-nums">
                          {Math.round(selectedEl.scale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={65}
                        max={150}
                        step={5}
                        value={Math.round(selectedEl.scale * 100)}
                        onChange={(e) => updateElement(selectedId, { scale: Number(e.target.value) / 100 })}
                        className="w-full accent-[#C8A45B] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-0.5">
                        <span className="text-[#A6A6A6]">Element Opacity</span>
                        <span className="font-mono text-[#C8A45B] tabular-nums">
                          {Math.round(selectedEl.opacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        step={5}
                        value={Math.round(selectedEl.opacity * 100)}
                        onChange={(e) => updateElement(selectedId, { opacity: Number(e.target.value) / 100 })}
                        className="w-full accent-[#C8A45B] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Switch Element Chip Grid */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#A6A6A6]">
                      Select HUD Widget
                    </span>
                    <div className="flex gap-1">
                      {(['all', 'driving', 'switches', 'telemetry'] as const).map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setFilterCat(cat)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize cursor-pointer ${
                            filterCat === cat
                              ? 'bg-[#C8A45B]/25 text-[#F5F3ED] border border-[#C8A45B]/50'
                              : 'text-[#A6A6A6] hover:text-[#F5F3ED]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleCatalog.map((m) => {
                      const el = draft.elements[m.id];
                      return (
                        <button
                          key={m.id}
                          onClick={() => setSelectedId(m.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-bold flex items-center justify-between gap-1 cursor-pointer ${
                            selectedId === m.id
                              ? 'bg-[#C8A45B]/20 border-[#C8A45B] text-[#F5F3ED]'
                              : 'bg-[#191A1F] border-white/10 text-[#A6A6A6] hover:text-[#F5F3ED]'
                          }`}
                        >
                          <span className="truncate">{m.shortCode}</span>
                          {!el.visible && <EyeOff className="w-3 h-3 text-[#D9534F] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {inspectorTab === 'global' && (
              <div className="p-2.5 rounded-xl lux-card space-y-2.5">
                {(
                  [
                    {
                      label: 'Global HUD Scale',
                      val: `${Math.round(draft.globalScale * 100)}%`,
                      min: 70,
                      max: 130,
                      step: 5,
                      raw: Math.round(draft.globalScale * 100),
                      onChange: (v: number) => updateGlobal({ globalScale: v / 100 }),
                    },
                    {
                      label: 'Global HUD Transparency',
                      val: `${Math.round(draft.globalOpacity * 100)}%`,
                      min: 20,
                      max: 100,
                      step: 5,
                      raw: Math.round(draft.globalOpacity * 100),
                      onChange: (v: number) => updateGlobal({ globalOpacity: v / 100 }),
                    },
                    {
                      label: 'Steering Wheel Size',
                      val: `${Math.round(draft.wheelScale * 100)}%`,
                      min: 70,
                      max: 135,
                      step: 5,
                      raw: Math.round(draft.wheelScale * 100),
                      onChange: (v: number) => updateGlobal({ wheelScale: v / 100 }),
                    },
                    {
                      label: 'Accelerator & Brake Pedal Size',
                      val: `${Math.round(draft.pedalScale * 100)}%`,
                      min: 70,
                      max: 135,
                      step: 5,
                      raw: Math.round(draft.pedalScale * 100),
                      onChange: (v: number) => updateGlobal({ pedalScale: v / 100 }),
                    },
                    {
                      label: 'GPS Map Size',
                      val: `${Math.round(draft.gpsScale * 100)}%`,
                      min: 70,
                      max: 135,
                      step: 5,
                      raw: Math.round(draft.gpsScale * 100),
                      onChange: (v: number) => updateGlobal({ gpsScale: v / 100 }),
                    },
                    {
                      label: 'Telemetry Font Size',
                      val: `${Math.round(draft.fontScale * 100)}%`,
                      min: 80,
                      max: 130,
                      step: 5,
                      raw: Math.round(draft.fontScale * 100),
                      onChange: (v: number) => updateGlobal({ fontScale: v / 100 }),
                    },
                    {
                      label: 'Control Spacing',
                      val: `${draft.controlSpacing}px`,
                      min: 0,
                      max: 24,
                      step: 2,
                      raw: draft.controlSpacing,
                      onChange: (v: number) => updateGlobal({ controlSpacing: v }),
                    },
                    {
                      label: 'Safe Screen Margins',
                      val: `${draft.safeMarginPct}%`,
                      min: 2,
                      max: 10,
                      step: 1,
                      raw: draft.safeMarginPct,
                      onChange: (v: number) => updateGlobal({ safeMarginPct: v }),
                    },
                  ] as const
                ).map((s) => (
                  <div key={s.label}>
                    <div className="flex justify-between text-[11px] font-bold mb-0.5">
                      <span className="text-[#A6A6A6]">{s.label}</span>
                      <span className="font-mono text-[#C8A45B] tabular-nums">{s.val}</span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={s.raw}
                      onChange={(e) => s.onChange(Number(e.target.value))}
                      className="w-full accent-[#C8A45B] cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            )}

            {inspectorTab === 'presets' && (
              <div className="space-y-1.5">
                {HUD_ELEMENT_META.map((m) => {
                  const el = draft.elements[m.id];
                  return (
                    <div
                      key={m.id}
                      onClick={() => {
                        setSelectedId(m.id);
                        setInspectorTab('element');
                      }}
                      className="p-2 rounded-xl lux-card flex items-center justify-between gap-2 cursor-pointer hover:border-[#C8A45B]/50"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#F5F3ED] truncate">{m.label}</div>
                        <div className="text-[10px] font-mono text-[#A6A6A6] tabular-nums">
                          {Math.round(el.scale * 100)}% · {Math.round(el.opacity * 100)}% α
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateElement(m.id, { visible: !el.visible });
                        }}
                        className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                          el.visible
                            ? 'bg-[#C8A45B]/20 border-[#C8A45B]/50 text-[#F5F3ED]'
                            : 'bg-[#101114] border-[#D9534F]/50 text-[#D9534F]'
                        }`}
                      >
                        {el.visible ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
