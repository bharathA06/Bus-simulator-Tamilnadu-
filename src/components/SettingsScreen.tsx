import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Car,
  Cpu,
  Gauge,
  Globe,
  HardDrive,
  Maximize2,
  Minimize2,
  RefreshCw,
  Settings,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { CAMERA_MODES } from '../game/constants';
import {
  FESTIVAL_PROFILES,
  FestivalId,
  SEASON_PROFILES,
  SeasonId,
} from '../game/controlRoomSystem';
import {
  AdvancedGraphicsSettings,
  AppLanguage,
  CockpitHudMode,
  ControlScheme,
  DEFAULT_SETTINGS,
  DamageMultiplierMode,
  DayNightCycleSpeedMode,
  DetailTier,
  DrawDistanceTier,
  FuelBurnRateMode,
  GRAPHICS_PRESET_CONFIGS,
  GameSettings,
  GraphicsQuality,
  HudLayoutMode,
  OrientationPreference,
  REALISM_PRESET_CONFIGS,
  RealismPreset,
  RealismSettings,
  ReflectionQualityTier,
  ShadowQualityTier,
  SoundQualityMode,
  SpeedUnit,
  SteeringControlMode,
  TextureQualityTier,
  TrafficDensity,
  TrafficSpeedMode,
  WeatherFrequencyMode,
  detectRecommendedQuality,
  getEffectiveGraphics,
  getEffectiveRealism,
} from '../game/gameStore';
import {
  DEFAULT_HUD_EDITOR_CONFIG,
  HudHandedness,
  applyHandednessToElements,
  sanitizeHudEditorConfig,
} from '../game/hudLayoutConfig';
import { resolveSyncedHudScale } from '../game/responsiveHud';
import {
  StorageBreakdown,
  clearNonEssentialCaches,
  getStorageBreakdown,
} from '../game/storageManager';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (nextSettings: GameSettings) => void;
  onBack: () => void;
  backLabel?: string;
  onOpenHudEditor?: () => void;
  onResetHudLayout?: () => void;
}

export function SettingsScreen({
  settings,
  onUpdateSettings,
  onBack,
  backLabel = 'Menu',
  onOpenHudEditor,
  onResetHudLayout,
}: SettingsScreenProps) {
  const [tab, setTab] = useState<'graphics' | 'audio' | 'controls' | 'realism' | 'storage'>('graphics');
  const [autoNotice, setAutoNotice] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageBreakdown | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const effectiveRealism = getEffectiveRealism(settings);
  const effectiveGraphics = getEffectiveGraphics(settings);
  const currentHudEditor = sanitizeHudEditorConfig(settings.hudEditor ?? DEFAULT_HUD_EDITOR_CONFIG);
  const syncedHudScale = resolveSyncedHudScale(settings.hudScale, settings.hudEditor);
  const syncedWheelSize = settings.hudEditor?.wheelScale ?? settings.steeringWheelSize ?? 1.0;

  const patch = (partial: Partial<GameSettings>) => {
    onUpdateSettings({
      ...settings,
      ...partial,
    });
  };

  const patchRealism = (partial: Partial<RealismSettings>) => {
    onUpdateSettings({
      ...settings,
      realism: {
        ...effectiveRealism.config,
        ...partial,
      },
    });
  };

  const patchAdvancedGraphics = (partial: Partial<AdvancedGraphicsSettings>) => {
    onUpdateSettings({
      ...settings,
      advancedGraphics: {
        ...effectiveGraphics,
        ...partial,
      },
    });
  };

  const refreshStorage = useCallback(async () => {
    const info = await getStorageBreakdown();
    setStorageInfo(info);
  }, []);

  useEffect(() => {
    if (tab === 'storage') {
      void refreshStorage();
    }
  }, [tab, refreshStorage]);

  const recommendedQuality = detectRecommendedQuality();
  const hardwareCores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;
  const hardwareRam =
    typeof navigator !== 'undefined' &&
    typeof (navigator as { deviceMemory?: number }).deviceMemory === 'number'
      ? `${(navigator as { deviceMemory?: number }).deviceMemory} GB`
      : 'Auto';

  const handleApplyRecommended = () => {
    const rec = detectRecommendedQuality();
    patch({
      graphicsQuality: rec,
      targetFps: rec === 'low' ? 30 : 60,
      adaptiveQuality: true,
      advancedGraphics: { ...GRAPHICS_PRESET_CONFIGS[rec] },
    });
    setAutoNotice(`Applied ${rec.toUpperCase()} preset (${hardwareCores} cores · ${hardwareRam})`);
  };

  const handleClearCaches = async () => {
    const removed = await clearNonEssentialCaches();
    await refreshStorage();
    setCacheNotice(
      removed > 0
        ? `Cleared ${removed} offline cache bundle${removed > 1 ? 's' : ''}. Saved progress untouched.`
        : 'No non-essential cache bundles found. Saved progress intact.'
    );
  };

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
      // Ignore fullscreen browser restrictions
    }
  };

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const handleApplyLowEndMobile = () => {
    patch({
      graphicsQuality: 'low',
      targetFps: 30,
      adaptiveQuality: true,
      trafficDensity: 'light',
      advancedGraphics: {
        ...GRAPHICS_PRESET_CONFIGS.low,
        renderScale: 0.85,
      },
    });
    setAutoNotice('Low-End Mobile Mode active (Low shadows, 0.85× scale, 30 FPS cap)');
  };

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-[#101318]/97 text-[#F8FAFC] flex flex-col overflow-hidden select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 px-3 lg:px-5 py-1.5 lg:py-2 border-b border-[#168BFF]/25 bg-[#1B222C] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[34px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#222B38] hover:bg-[#2A3444] border border-[#168BFF]/30 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#00D4E8]" />
            {backLabel}
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-base lg:text-xl tracking-wide flex items-center gap-1.5 truncate leading-none">
              <Settings className="w-4 h-4 text-[#00D4E8] shrink-0" />
              Simulator &amp; Mobile Settings
            </h1>
            <p className="hidden lg:block text-[11px] text-[#94A3B8] truncate mt-0.5">
              Portrait &amp; landscape orientation, HUD scaling, traffic density, 8 cameras, hardware preset &amp; cache
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => void toggleFullscreen()}
            className="min-h-[34px] lg:min-h-[38px] px-2.5 lg:px-3 py-1 rounded-xl bg-[#222B38] hover:bg-[#2A3444] border border-[#168BFF]/30 text-xs font-bold text-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-[#00D4E8]" /> : <Maximize2 className="w-3.5 h-3.5 text-[#00D4E8]" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
          </button>
          <button
            onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
            className="min-h-[34px] lg:min-h-[38px] px-3 py-1 rounded-xl bg-[#222B38] hover:bg-[#2A3444] border border-[#168BFF]/30 text-xs font-bold text-[#F8FAFC] cursor-pointer"
          >
            Reset Defaults
          </button>
        </div>
      </header>

      {/* Category Tabs */}
      <div className="px-3 lg:px-5 pt-1.5 lg:pt-2 max-w-5xl w-full mx-auto shrink-0">
        <div className="grid grid-cols-5 gap-1 lg:gap-2 p-1 rounded-2xl bg-[#1B222C] border border-[#168BFF]/25">
          <button
            onClick={() => setTab('graphics')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'graphics' ? 'sim-btn-amber' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Graphics</span>
          </button>
          <button
            onClick={() => setTab('audio')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'audio' ? 'sim-btn-amber' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Audio &amp; Cam</span>
          </button>
          <button
            onClick={() => setTab('controls')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'controls' ? 'sim-btn-amber' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Controls &amp; HUD</span>
          </button>
          <button
            onClick={() => setTab('realism')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'realism' ? 'sim-btn-amber' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Realism</span>
          </button>
          <button
            onClick={() => setTab('storage')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'storage' ? 'sim-btn-amber' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Device</span>
          </button>
        </div>
      </div>

      {/* Responsive Settings Workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 lg:p-5 max-w-5xl w-full mx-auto flex items-start md:items-center">
        {tab === 'graphics' && (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-4 items-stretch">
            {/* Left Column: Preset, Granular 3D Pipeline Tiers & Render Scale */}
            <section className="p-2.5 lg:p-3.5 rounded-2xl aaa-panel border border-white/10 space-y-2">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-bold text-slate-300">
                    Render Quality Preset
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleApplyLowEndMobile}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold cursor-pointer"
                    >
                      <Smartphone className="w-3 h-3" />
                      Low-End Mobile
                    </button>
                    <button
                      onClick={handleApplyRecommended}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#168BFF]/15 hover:bg-[#168BFF]/25 border border-[#00D4E8]/40 text-[#00D4E8] text-[10px] font-bold cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Auto ({recommendedQuality.toUpperCase()})
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() =>
                        patch({
                          graphicsQuality: q,
                          advancedGraphics: { ...GRAPHICS_PRESET_CONFIGS[q] },
                        })
                      }
                      className={`min-h-[32px] py-0.5 rounded-xl text-[10px] lg:text-[11px] font-bold uppercase border cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'sim-btn-amber border-[#00D4E8]'
                          : 'sim-card text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {autoNotice ? (
                  <p className="text-[10px] text-emerald-400 font-mono mt-1">{autoNotice}</p>
                ) : (
                  <p className="text-[10px] text-slate-400 mt-1">
                    Tip: For smooth 4 GB RAM Android play, tap <strong className="text-slate-200">Low-End Mobile</strong>.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Textures
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['low', 'medium', 'high', 'ultra'] as TextureQualityTier[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => patchAdvancedGraphics({ textureQuality: t })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.textureQuality === t
                            ? 'bg-[#168BFF] text-[#F8FAFC] border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {t.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Shadows
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['off', 'low', 'medium', 'high'] as ShadowQualityTier[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => patchAdvancedGraphics({ shadowQuality: s })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.shadowQuality === s
                            ? 'bg-[#168BFF] text-[#F8FAFC] border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {s === 'medium' ? 'MED' : s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Reflections
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['off', 'low', 'high'] as ReflectionQualityTier[]).map((r) => (
                      <button
                        key={r}
                        onClick={() => patchAdvancedGraphics({ reflectionQuality: r })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.reflectionQuality === r
                            ? 'bg-[#168BFF] text-[#F8FAFC] border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Draw Distance
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['near', 'medium', 'far', 'ultra'] as DrawDistanceTier[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => patchAdvancedGraphics({ drawDistance: d })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.drawDistance === d
                            ? 'bg-[#168BFF] text-[#F8FAFC] border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {d === 'medium' ? 'MED' : d.slice(0, 4)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Vehicle Detail
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as DetailTier[]).map((v) => (
                      <button
                        key={v}
                        onClick={() => patchAdvancedGraphics({ vehicleDetail: v })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.vehicleDetail === v
                            ? 'bg-[#168BFF] text-[#F8FAFC] border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {v === 'medium' ? 'MED' : v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">
                    Building LOD
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as DetailTier[]).map((b) => (
                      <button
                        key={b}
                        onClick={() => patchAdvancedGraphics({ buildingDetail: b })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.buildingDetail === b
                            ? 'bg-[#168BFF] text-[#F8FAFC] border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {b === 'medium' ? 'MED' : b}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] font-bold mb-0.5">
                  <span className="text-slate-300">Render Resolution Scale</span>
                  <span className="font-mono text-[#00D4E8] tabular-nums">
                    {effectiveGraphics.renderScale.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.25}
                  step={0.05}
                  value={effectiveGraphics.renderScale}
                  onChange={(e) => patchAdvancedGraphics({ renderScale: Number(e.target.value) })}
                  className="w-full accent-[#168BFF] cursor-pointer"
                />
              </div>
            </section>

            {/* Right Column: FPS Cap, Effects Toggles, Traffic Density & Speed */}
            <section className="p-2.5 lg:p-3.5 rounded-2xl aaa-panel border border-white/10 space-y-2 flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    FPS Cap
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { val: 30, label: '30' },
                      { val: 60, label: '60' },
                      { val: 0, label: 'Auto' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.val}
                        onClick={() => patch({ targetFps: opt.val })}
                        className={`min-h-[30px] rounded-lg text-[10px] font-bold border cursor-pointer ${
                          settings.targetFps === opt.val
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    Speed Units
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {([
                      { id: 'kmh', label: 'KM/H' },
                      { id: 'mph', label: 'MPH' },
                    ] as { id: SpeedUnit; label: string }[]).map((u) => (
                      <button
                        key={u.id}
                        onClick={() => patch({ speedUnit: u.id })}
                        className={`min-h-[30px] rounded-lg text-[10px] font-bold border cursor-pointer ${
                          settings.speedUnit === u.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {u.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { key: 'antiAliasing', label: 'Anti-Aliasing', checked: effectiveGraphics.antiAliasing },
                    { key: 'particleEffects', label: 'Crash Sparks & Dust', checked: effectiveGraphics.particleEffects },
                    { key: 'weatherEffects', label: 'Rain & Hill Mist', checked: effectiveGraphics.weatherEffects },
                    { key: 'cinematicCrashCam', label: 'Crash Impact Cam', checked: effectiveGraphics.cinematicCrashCam },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between px-2 py-1 rounded-xl sim-card cursor-pointer gap-1.5"
                  >
                    <span className="text-[10px] font-bold text-white truncate">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => patchAdvancedGraphics({ [item.key]: e.target.checked })}
                      className="w-3.5 h-3.5 accent-[#168BFF] cursor-pointer shrink-0"
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-300 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-[#00D4E8]" />
                  Traffic Density &amp; AI Speed
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {([
                    { id: 'off', label: 'Off', count: '0' },
                    { id: 'light', label: 'Light', count: '16' },
                    { id: 'normal', label: 'Norm', count: '33' },
                    { id: 'heavy', label: 'Heavy', count: '50' },
                    { id: 'rush', label: 'Rush', count: '66' },
                  ] as { id: TrafficDensity; label: string; count: string }[]).map((td) => (
                    <button
                      key={td.id}
                      onClick={() => patch({ trafficDensity: td.id })}
                      className={`min-h-[32px] py-0.5 px-1 rounded-lg border flex flex-col items-center justify-center cursor-pointer ${
                        (settings.trafficDensity ?? 'normal') === td.id
                          ? 'sim-btn-amber border-[#00D4E8]'
                          : 'sim-card text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-[9px] font-black">{td.label}</span>
                      <span className="text-[8px] font-mono tabular-nums opacity-80">{td.count}</span>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'calm', label: 'Calm 0.7×' },
                    { id: 'normal', label: 'Real 1.0×' },
                    { id: 'fast', label: 'Fast 1.3×' },
                  ] as { id: TrafficSpeedMode; label: string }[]).map((sp) => (
                    <button
                      key={sp.id}
                      onClick={() => patch({ trafficSpeed: sp.id })}
                      className={`min-h-[28px] py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        (settings.trafficSpeed ?? 'normal') === sp.id
                          ? 'sim-btn-amber border-[#00D4E8]'
                          : 'sim-card text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex items-center justify-between px-2 py-1 rounded-xl sim-card cursor-pointer gap-1.5">
                  <span className="text-[10px] font-bold text-white truncate">Auto Adaptive FPS</span>
                  <input
                    type="checkbox"
                    checked={settings.adaptiveQuality ?? true}
                    onChange={(e) => patch({ adaptiveQuality: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#168BFF] cursor-pointer shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1 rounded-xl sim-card cursor-pointer gap-1.5">
                  <span className="text-[10px] font-bold text-white truncate">Live Perf / FPS HUD</span>
                  <input
                    type="checkbox"
                    checked={settings.showPerformanceHud ?? false}
                    onChange={(e) => patch({ showPerformanceHud: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#168BFF] cursor-pointer shrink-0"
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {tab === 'audio' && (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-5">
            <section className="p-2.5 lg:p-4 rounded-2xl aaa-panel border border-white/10 space-y-2.5 lg:space-y-3 flex flex-col justify-center">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-300">Engine, Traffic &amp; Ambience</span>
                  <span className="font-mono text-[#00D4E8] tabular-nums">{settings.masterVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.masterVolume}
                  onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-[#168BFF] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-300">Tamil FM Radio &amp; Music</span>
                  <span className="font-mono text-[#00D4E8] tabular-nums">{settings.musicVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.musicVolume}
                  onChange={(e) => patch({ musicVolume: Number(e.target.value) })}
                  className="w-full accent-[#168BFF] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-300">HUD Control Opacity</span>
                  <span className="font-mono text-[#00D4E8] tabular-nums">
                    {Math.round((settings.hudOpacity ?? 0.92) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.0}
                  step={0.05}
                  value={settings.hudOpacity ?? 0.92}
                  onChange={(e) => patch({ hudOpacity: Number(e.target.value) })}
                  className="w-full accent-[#168BFF] cursor-pointer"
                />
              </div>
            </section>

            <section className="p-2.5 lg:p-4 rounded-2xl aaa-panel border border-white/10 space-y-1.5 lg:space-y-2">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#00D4E8]" />
                Default Spawn Camera View
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {CAMERA_MODES.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => patch({ defaultCamera: cam.id as GameSettings['defaultCamera'] })}
                    className={`min-h-[32px] lg:min-h-[38px] px-2 lg:px-2.5 py-1 lg:py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                      settings.defaultCamera === cam.id
                        ? 'bg-[#168BFF]/20 border-[#00D4E8] text-[#F8FAFC]'
                        : 'sim-card text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{cam.name}</div>
                    <div className="hidden lg:block text-[9px] text-slate-400 truncate">{cam.hint}</div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'controls' && (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-5 items-stretch">
            <section className="p-2.5 lg:p-4 rounded-2xl aaa-panel border border-white/10 space-y-1.5 lg:space-y-2 flex flex-col justify-center">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    Touch Steering Style
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'wheel', label: 'Wheel' },
                      { id: 'arrows', label: 'Arrows' },
                      { id: 'tilt', label: 'Tilt' },
                    ] as { id: SteeringControlMode; label: string }[]).map((sm) => (
                      <button
                        key={sm.id}
                        onClick={() => patch({ steeringMode: sm.id })}
                        className={`min-h-[32px] py-0.5 px-1 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          settings.steeringMode === sm.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {sm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1 flex items-center gap-1">
                    <Globe className="w-3 h-3 text-[#00D4E8]" />
                    Language / மொழி
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {([
                      { id: 'en', label: 'English' },
                      { id: 'ta_en', label: 'தமிழ் + EN' },
                    ] as { id: AppLanguage; label: string }[]).map((lang) => (
                      <button
                        key={lang.id}
                        onClick={() => patch({ language: lang.id })}
                        className={`min-h-[32px] py-0.5 px-1.5 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          (settings.language ?? 'en') === lang.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    Keyboard Mapping
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'both', label: 'Both' },
                      { id: 'wasd', label: 'WASD' },
                      { id: 'arrows', label: 'Arrows' },
                    ] as { id: ControlScheme; label: string }[]).map((cs) => (
                      <button
                        key={cs.id}
                        onClick={() => patch({ controlScheme: cs.id })}
                        className={`min-h-[32px] py-0.5 px-1 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          settings.controlScheme === cs.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {cs.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    HUD Layout Density
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'standard', label: 'Standard' },
                      { id: 'compact', label: 'Compact' },
                      { id: 'wide', label: 'Wide' },
                    ] as { id: HudLayoutMode; label: string }[]).map((hl) => (
                      <button
                        key={hl.id}
                        onClick={() => patch({ hudLayout: hl.id })}
                        className={`min-h-[32px] py-0.5 px-1 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          (settings.hudLayout ?? 'standard') === hl.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {hl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    Cockpit HUD Mode
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {([
                      { id: 'full_cockpit', label: 'Full Cockpit' },
                      { id: 'driving_assistance', label: 'Assist Dials' },
                    ] as { id: CockpitHudMode; label: string }[]).map((cm) => (
                      <button
                        key={cm.id}
                        onClick={() => patch({ cockpitHudMode: cm.id })}
                        className={`min-h-[32px] py-0.5 px-1.5 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          (settings.cockpitHudMode ?? 'full_cockpit') === cm.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {cm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    Screen Orientation
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'auto', label: 'Auto' },
                      { id: 'landscape', label: 'Land' },
                      { id: 'portrait', label: 'Port' },
                    ] as { id: OrientationPreference; label: string }[]).map((or) => (
                      <button
                        key={or.id}
                        onClick={() => patch({ orientationPreference: or.id })}
                        className={`min-h-[32px] py-0.5 px-1 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          (settings.orientationPreference ?? 'auto') === or.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {or.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    Left/Right Control Layout
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {([
                      { id: 'standard', label: 'Standard (Wheel L)' },
                      { id: 'swapped', label: 'Swapped (Wheel R)' },
                    ] as { id: HudHandedness; label: string }[]).map((hl) => (
                      <button
                        key={hl.id}
                        onClick={() => {
                          if (currentHudEditor.handedness === hl.id) return;
                          patch({
                            hudEditor: sanitizeHudEditorConfig({
                              ...currentHudEditor,
                              preset: 'custom',
                              handedness: hl.id,
                              elements: applyHandednessToElements(
                                currentHudEditor.elements,
                                'swapped',
                                currentHudEditor.safeMarginPct
                              ),
                            }),
                          });
                        }}
                        className={`min-h-[32px] py-0.5 px-1.5 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          currentHudEditor.handedness === hl.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {hl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-300 mb-1">
                    Dashboard HUD Visibility
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { visible: true, label: 'Show Gauges' },
                      { visible: false, label: 'Hide Dash' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => patch({ showDashboardHud: opt.visible })}
                        className={`min-h-[32px] py-0.5 px-1.5 rounded-xl text-[10px] font-bold border cursor-pointer ${
                          (settings.showDashboardHud ?? true) === opt.visible
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold mb-0.5">
                  <span className="text-slate-300">HUD Scale (70%–130%)</span>
                  <span className="font-mono text-[#00D4E8] tabular-nums">
                    {Math.round(syncedHudScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.3}
                  step={0.05}
                  value={syncedHudScale}
                  onChange={(e) => {
                    const nextScale = Number(e.target.value);
                    patch({
                      hudScale: nextScale,
                      hudEditor: {
                        ...currentHudEditor,
                        globalScale: nextScale,
                      },
                    });
                  }}
                  className="w-full accent-[#168BFF] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold mb-0.5">
                  <span className="text-slate-300">Steering Sensitivity</span>
                  <span className="font-mono text-[#00D4E8] tabular-nums">
                    {settings.steeringSensitivity.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.05}
                  value={settings.steeringSensitivity}
                  onChange={(e) => patch({ steeringSensitivity: Number(e.target.value) })}
                  className="w-full accent-[#168BFF] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold mb-0.5">
                  <span className="text-slate-300">Camera Look Sensitivity</span>
                  <span className="font-mono text-[#00D4E8] tabular-nums">
                    {(settings.cameraSensitivity ?? 1.0).toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={settings.cameraSensitivity ?? 1.0}
                  onChange={(e) => patch({ cameraSensitivity: Number(e.target.value) })}
                  className="w-full accent-[#168BFF] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-white/10">
                <div>
                  <div className="flex justify-between text-[10px] font-bold mb-0.5">
                    <span className="text-slate-300">Steering Wheel Size</span>
                    <span className="font-mono text-[#00D4E8] tabular-nums">
                      {Math.round(syncedWheelSize * 100)}% ({Math.round(syncedWheelSize * 220)}px)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.35}
                    step={0.05}
                    value={syncedWheelSize}
                    onChange={(e) => {
                      const nextWheelSize = Number(e.target.value);
                      patch({
                        steeringWheelSize: nextWheelSize,
                        hudEditor: {
                          ...currentHudEditor,
                          wheelScale: nextWheelSize,
                        },
                      });
                    }}
                    className="w-full accent-[#168BFF] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold mb-0.5">
                    <span className="text-slate-300">Camera Field of View (FOV)</span>
                    <span className="font-mono text-[#00D4E8] tabular-nums">
                      {Math.round(settings.cockpitFov ?? 72)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={55}
                    max={90}
                    step={1}
                    value={settings.cockpitFov ?? 72}
                    onChange={(e) => patch({ cockpitFov: Number(e.target.value) })}
                    className="w-full accent-[#168BFF] cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px] font-bold mb-0.5">
                    <span className="text-slate-300">Wheel Offset X</span>
                    <span className="font-mono text-[#00D4E8] tabular-nums">
                      {(settings.steeringWheelOffsetX ?? 0) >= 0 ? `+${Math.round(settings.steeringWheelOffsetX ?? 0)}` : Math.round(settings.steeringWheelOffsetX ?? 0)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-24}
                    max={48}
                    step={2}
                    value={settings.steeringWheelOffsetX ?? 0}
                    onChange={(e) => patch({ steeringWheelOffsetX: Number(e.target.value) })}
                    className="w-full accent-[#168BFF] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold mb-0.5">
                    <span className="text-slate-300">Wheel Offset Y</span>
                    <span className="font-mono text-[#00D4E8] tabular-nums">
                      {(settings.steeringWheelOffsetY ?? 0) >= 0 ? `+${Math.round(settings.steeringWheelOffsetY ?? 0)}` : Math.round(settings.steeringWheelOffsetY ?? 0)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-16}
                    max={64}
                    step={2}
                    value={settings.steeringWheelOffsetY ?? 0}
                    onChange={(e) => patch({ steeringWheelOffsetY: Number(e.target.value) })}
                    className="w-full accent-[#168BFF] cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px] font-bold mb-0.5">
                    <span className="text-slate-300">Cockpit Eye Height</span>
                    <span className="font-mono text-[#00D4E8] tabular-nums">
                      {Math.round((settings.cockpitCamHeight ?? 0) * 100)}cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.12}
                    max={0.16}
                    step={0.01}
                    value={settings.cockpitCamHeight ?? 0}
                    onChange={(e) => patch({ cockpitCamHeight: Number(e.target.value) })}
                    className="w-full accent-[#168BFF] cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold mb-0.5">
                    <span className="text-slate-300">Cockpit Eye Distance</span>
                    <span className="font-mono text-[#00D4E8] tabular-nums">
                      {Math.round((settings.cockpitCamDistance ?? 0) * 100)}cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.14}
                    max={0.14}
                    step={0.01}
                    value={settings.cockpitCamDistance ?? 0}
                    onChange={(e) => patch({ cockpitCamDistance: Number(e.target.value) })}
                    className="w-full accent-[#168BFF] cursor-pointer"
                  />
                </div>
              </div>
            </section>

            <section className="p-2.5 lg:p-4 rounded-2xl aaa-panel border border-white/10 grid grid-cols-1 short:grid-cols-2 lg:grid-cols-1 gap-1.5 content-center">
              {(
                [
                  {
                    key: 'dynamicWeatherEnabled',
                    title: 'Dynamic Mid-Journey Weather',
                    desc: 'Sunny, hill mist & rain transitions en route',
                    checked: settings.dynamicWeatherEnabled ?? true,
                  },
                  {
                    key: 'manualGearbox',
                    title: 'Manual 6-Speed & Clutch',
                    desc: 'Shift with [G]/[F] or Gear +/-',
                    checked: settings.manualGearbox,
                  },
                  {
                    key: 'speedLimiter80',
                    title: '80 KM/H Speed Governor',
                    desc: 'TNSTC / SETC highway limit',
                    checked: settings.speedLimiter80 ?? true,
                  },
                  {
                    key: 'autoReverse',
                    title: 'Auto-Reverse on Stop Brake',
                    desc: 'Hold brake when stopped',
                    checked: settings.autoReverse,
                  },
                  {
                    key: 'voiceNavigation',
                    title: 'GPS Spoken Voice Turns',
                    desc: 'Audio guidance ahead of turns',
                    checked: settings.voiceNavigation ?? true,
                  },
                  {
                    key: 'vibrationEnabled',
                    title: 'Touch Haptic Feedback',
                    desc: 'Vibration on horn & shifts',
                    checked: settings.vibrationEnabled ?? true,
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between px-2 lg:px-2.5 py-1.5 rounded-xl sim-card cursor-pointer gap-1.5 lg:gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] sm:text-[11px] lg:text-xs font-bold text-white leading-tight truncate">{item.title}</div>
                    <div className="hidden lg:block text-[10px] text-slate-400 truncate">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => patch({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-[#168BFF] cursor-pointer shrink-0"
                  />
                </label>
              ))}

              {(onOpenHudEditor || onResetHudLayout) && (
                <div className="mt-1.5 p-2.5 rounded-xl bg-[#101318] border border-[#168BFF]/30 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#00D4E8]">
                      Interface &amp; HUD Layout
                    </span>
                    <span className="text-[10px] font-mono text-[#94A3B8] uppercase">
                      {settings.hudEditor?.preset || 'classic'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {onOpenHudEditor && (
                      <button
                        onClick={onOpenHudEditor}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl sim-btn-amber text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        Open HUD Editor
                      </button>
                    )}
                    {onResetHudLayout && (
                      <button
                        onClick={() => {
                          onResetHudLayout();
                          setAutoNotice('HUD layout reset to Classic (Career progress untouched)');
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#222B38] hover:bg-[#2A3444] border border-[#168BFF]/30 text-[11px] font-bold text-[#F8FAFC] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#00D4E8]" />
                        Reset HUD Layout
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'realism' && (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-5 items-stretch">
            <section className="p-2.5 lg:p-4 rounded-2xl aaa-panel border border-white/10 space-y-2 lg:space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-[#00D4E8]" />
                    Realism Preset
                  </label>
                  <span className="text-[10px] font-mono font-bold uppercase text-[#00D4E8]">
                    {effectiveRealism.preset}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'arcade', label: 'Arcade', sub: 'Forgiving' },
                    { id: 'standard', label: 'Standard', sub: 'Balanced' },
                    { id: 'simulation', label: 'Simulation', sub: 'Extreme' },
                  ] as { id: RealismPreset; label: string; sub: string }[]).map((p) => (
                    <button
                      key={p.id}
                      onClick={() =>
                        patch({
                          realismPreset: p.id,
                          realism: { ...REALISM_PRESET_CONFIGS[p.id] },
                        })
                      }
                      className={`min-h-[38px] lg:min-h-[44px] py-1 px-1.5 rounded-xl border flex flex-col items-center justify-center cursor-pointer transition-colors ${
                        effectiveRealism.preset === p.id
                          ? 'sim-btn-amber border-[#00D4E8]'
                          : 'sim-card text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-[11px] font-black leading-tight">{p.label}</span>
                      <span className="text-[9px] opacity-80 leading-tight">{p.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                {(
                  [
                    {
                      key: 'stallSimulation',
                      title: 'Manual Clutch Stall Simulation',
                      desc: 'Engine stalls if launched without clutch / low RPM',
                      checked: effectiveRealism.config.stallSimulation,
                    },
                    {
                      key: 'brakeFadeEnabled',
                      title: 'Brake Thermal Heating & Fade',
                      desc: 'Repeated downhill braking heats drums & reduces bite',
                      checked: effectiveRealism.config.brakeFadeEnabled,
                    },
                    {
                      key: 'roadSurfacePhysics',
                      title: 'Road Surface Grip & Vibration',
                      desc: 'Asphalt, pothole, gravel & ghat surface physics',
                      checked: effectiveRealism.config.roadSurfacePhysics,
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between px-2 lg:px-2.5 py-1.5 rounded-xl sim-card cursor-pointer gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] lg:text-xs font-bold text-white leading-tight truncate">
                        {item.title}
                      </div>
                      <div className="hidden lg:block text-[10px] text-slate-400 truncate">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => patchRealism({ [item.key]: e.target.checked })}
                      className="w-4 h-4 accent-[#168BFF] cursor-pointer shrink-0"
                    />
                  </label>
                ))}
              </div>
            </section>

            <section className="p-2.5 lg:p-4 rounded-2xl aaa-panel border border-white/10 space-y-1.5 lg:space-y-2 flex flex-col justify-center">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] lg:text-[11px] font-bold text-slate-300 mb-1">
                    Diesel Fuel Burn
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'low', label: 'Low' },
                      { id: 'normal', label: 'Norm' },
                      { id: 'realistic', label: 'Real' },
                    ] as { id: FuelBurnRateMode; label: string }[]).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => patchRealism({ fuelBurnRate: opt.id })}
                        className={`min-h-[30px] lg:min-h-[34px] py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          effectiveRealism.config.fuelBurnRate === opt.id
                            ? 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] lg:text-[11px] font-bold text-slate-300 mb-1">
                    Collision Damage
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'low', label: 'Low' },
                      { id: 'normal', label: 'Norm' },
                      { id: 'realistic', label: 'Real' },
                    ] as { id: DamageMultiplierMode; label: string }[]).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => patchRealism({ damageMultiplier: opt.id })}
                        className={`min-h-[30px] lg:min-h-[34px] py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          effectiveRealism.config.damageMultiplier === opt.id
                            ? opt.id === 'realistic'
                              ? 'bg-red-600 border-red-400 text-white'
                              : 'sim-btn-amber border-[#00D4E8]'
                            : 'sim-card text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] lg:text-[11px] font-bold text-slate-300 mb-1">
                  Dynamic Weather Transitions
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'calm', label: 'Calm' },
                    { id: 'dynamic', label: 'Dynamic' },
                    { id: 'frequent', label: 'Frequent' },
                  ] as { id: WeatherFrequencyMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => patchRealism({ weatherFrequency: opt.id })}
                      className={`min-h-[30px] lg:min-h-[34px] py-0.5 rounded-xl text-[10px] lg:text-[11px] font-bold border cursor-pointer ${
                        effectiveRealism.config.weatherFrequency === opt.id
                          ? 'sim-btn-amber border-[#00D4E8]'
                          : 'sim-card text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] lg:text-[11px] font-bold text-slate-300 mb-1">
                  Day / Night Cycle Progression
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { id: 'static', label: 'Static' },
                    { id: 'slow', label: 'Slow' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'fast', label: 'Fast' },
                  ] as { id: DayNightCycleSpeedMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => patchRealism({ dayNightCycleSpeed: opt.id })}
                      className={`min-h-[30px] lg:min-h-[34px] py-0.5 rounded-xl text-[10px] font-bold border cursor-pointer ${
                        effectiveRealism.config.dayNightCycleSpeed === opt.id
                          ? 'sim-btn-amber border-[#00D4E8]'
                          : 'sim-card text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] lg:text-[11px] font-bold text-slate-300 mb-1">
                  Engine, Turbo &amp; Surface Acoustics
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {([
                    { id: 'standard', label: 'Standard Audio' },
                    { id: 'enhanced', label: 'Enhanced Acoustic Sim' },
                  ] as { id: SoundQualityMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => patchRealism({ soundQuality: opt.id })}
                      className={`min-h-[30px] lg:min-h-[34px] py-0.5 rounded-xl text-[10px] lg:text-[11px] font-bold border cursor-pointer ${
                        effectiveRealism.config.soundQuality === opt.id
                          ? 'sim-btn-amber border-[#00D4E8]'
                          : 'sim-card text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] lg:text-[11px] font-bold text-slate-300 mb-1">
                    Seasonal World Climate
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['summer', 'monsoon', 'winter'] as SeasonId[]).map((sid) => {
                      const sp = SEASON_PROFILES[sid];
                      const active = (settings.season ?? 'summer') === sid;
                      return (
                        <button
                          key={sid}
                          onClick={() => patch({ season: sid })}
                          title={sp.desc}
                          className={`min-h-[30px] lg:min-h-[34px] py-0.5 px-1 rounded-lg text-[10px] font-bold border cursor-pointer truncate ${
                            active
                              ? 'sim-btn-amber border-[#00D4E8]'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {sp.name.split(' ')[1] || sp.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] lg:text-[11px] font-bold text-slate-300 mb-1">
                    Tamil Nadu Festival Crowd
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'none', label: 'Normal' },
                        { id: 'pongal', label: 'Pongal' },
                        { id: 'deepavali', label: 'Deepavali' },
                        { id: 'temple_fest', label: 'Temple' },
                      ] as Array<{ id: FestivalId; label: string }>
                    ).map((f) => {
                      const active = (settings.festival ?? 'none') === f.id;
                      const fp = FESTIVAL_PROFILES[f.id];
                      return (
                        <button
                          key={f.id}
                          onClick={() => patch({ festival: f.id })}
                          title={fp.desc}
                          className={`min-h-[30px] lg:min-h-[34px] py-0.5 px-1 rounded-lg text-[9px] lg:text-[10px] font-bold border cursor-pointer truncate ${
                            active
                              ? 'sim-btn-amber border-[#00D4E8]'
                              : 'sim-card text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {tab === 'storage' && (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-5">
            <section className="p-3 lg:p-4 rounded-2xl aaa-panel border border-white/10 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Cpu className="w-4 h-4 text-[#00D4E8]" />
                  Device Hardware Auto-Calibration
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center font-mono tabular-nums">
                  <div className="p-2 rounded-xl sim-card">
                    <div className="text-[10px] text-slate-400">CPU Cores</div>
                    <div className="text-sm font-bold text-white mt-0.5">{hardwareCores}</div>
                  </div>
                  <div className="p-2 rounded-xl sim-card">
                    <div className="text-[10px] text-slate-400">Device RAM</div>
                    <div className="text-sm font-bold text-white mt-0.5">{hardwareRam}</div>
                  </div>
                  <div className="p-2 rounded-xl sim-card">
                    <div className="text-[10px] text-slate-400">Recommended</div>
                    <div className="text-sm font-bold text-emerald-400 uppercase mt-0.5">
                      {recommendedQuality}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Automatically scales 3D shadow map resolution (512–2048px), cloud puffs, pixel ratio, and traffic chunk radius for smooth 30–60 FPS gameplay.
                </p>
              </div>

              <button
                onClick={handleApplyRecommended}
                className="w-full min-h-[40px] rounded-xl sim-btn-amber text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Apply Recommended Preset ({recommendedQuality.toUpperCase()})
              </button>
            </section>

            <section className="p-3 lg:p-4 rounded-2xl aaa-panel border border-white/10 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <HardDrive className="w-4 h-4 text-[#00D4E8]" />
                    IndexedDB &amp; Offline Cache Storage
                  </div>
                  <button
                    onClick={() => void refreshStorage()}
                    className="min-h-[28px] px-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Refresh
                  </button>
                </div>

                <div className="rounded-xl sim-card p-2.5 space-y-1.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-400">IndexedDB Career Mirror</span>
                    <span className={storageInfo?.indexedDbActive ? 'text-emerald-400 font-bold' : 'text-[#00D4E8]'}>
                      {storageInfo ? (storageInfo.indexedDbActive ? 'Active (Synced)' : 'LocalStorage Fallback') : 'Checking...'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Storage Used / Quota</span>
                    <span className="text-white">
                      {storageInfo ? `${storageInfo.usageMb} MB / ${storageInfo.quotaMb || '—'} MB` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Offline Cache Entries</span>
                    <span className="text-sky-300">
                      {storageInfo ? `${storageInfo.cacheEntries} files (${storageInfo.cacheNames.length} bundles)` : '—'}
                    </span>
                  </div>
                </div>

                {cacheNotice && (
                  <p className="text-[11px] text-emerald-400 font-medium">{cacheNotice}</p>
                )}
              </div>

              <button
                onClick={() => void handleClearCaches()}
                className="w-full min-h-[40px] rounded-xl bg-white/8 hover:bg-red-950/60 border border-white/15 hover:border-red-500/40 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4 text-[#00D4E8]" />
                Clear Non-Essential Asset Cache
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
