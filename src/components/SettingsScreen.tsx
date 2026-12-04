import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Car,
  Cpu,
  Gauge,
  HardDrive,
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
  AdvancedGraphicsSettings,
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
  StorageBreakdown,
  clearNonEssentialCaches,
  getStorageBreakdown,
} from '../game/storageManager';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (nextSettings: GameSettings) => void;
  onBack: () => void;
}

export function SettingsScreen({
  settings,
  onUpdateSettings,
  onBack,
}: SettingsScreenProps) {
  const [tab, setTab] = useState<'graphics' | 'audio' | 'controls' | 'realism' | 'storage'>('graphics');
  const [autoNotice, setAutoNotice] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageBreakdown | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  const effectiveRealism = getEffectiveRealism(settings);
  const effectiveGraphics = getEffectiveGraphics(settings);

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

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-neutral-950/96 text-white flex flex-col overflow-hidden select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 px-3 lg:px-5 py-1.5 lg:py-2 border-b border-white/10 bg-neutral-900 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[34px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-base lg:text-xl tracking-wide flex items-center gap-1.5 truncate leading-none">
              <Settings className="w-4 h-4 text-neutral-300 shrink-0" />
              Simulator &amp; Mobile Settings
            </h1>
            <p className="hidden lg:block text-[11px] text-neutral-400 truncate mt-0.5">
              Fixed-landscape calibration, traffic density, cameras, hardware preset &amp; storage cache
            </p>
          </div>
        </div>

        <button
          onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
          className="min-h-[34px] lg:min-h-[38px] px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-neutral-200 cursor-pointer shrink-0"
        >
          Reset Defaults
        </button>
      </header>

      {/* Category Tabs */}
      <div className="px-3 lg:px-5 pt-1.5 lg:pt-2 max-w-5xl w-full mx-auto shrink-0">
        <div className="grid grid-cols-5 gap-1 lg:gap-2 p-1 rounded-2xl bg-neutral-900 border border-white/10">
          <button
            onClick={() => setTab('graphics')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'graphics' ? 'bg-amber-500 text-neutral-950' : 'text-neutral-300 hover:bg-white/5'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Graphics</span>
          </button>
          <button
            onClick={() => setTab('audio')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'audio' ? 'bg-sky-600 text-white' : 'text-neutral-300 hover:bg-white/5'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Audio &amp; Cam</span>
          </button>
          <button
            onClick={() => setTab('controls')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'controls' ? 'bg-emerald-600 text-white' : 'text-neutral-300 hover:bg-white/5'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Controls</span>
          </button>
          <button
            onClick={() => setTab('realism')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'realism' ? 'bg-orange-500 text-neutral-950' : 'text-neutral-300 hover:bg-white/5'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Realism</span>
          </button>
          <button
            onClick={() => setTab('storage')}
            className={`min-h-[32px] lg:min-h-[36px] rounded-xl text-[10px] sm:text-[11px] lg:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'storage' ? 'bg-sky-500 text-white' : 'text-neutral-300 hover:bg-white/5'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Device</span>
          </button>
        </div>
      </div>

      {/* Landscape Settings Workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 lg:p-5 max-w-5xl w-full mx-auto flex items-center">
        {tab === 'graphics' && (
          <div className="w-full grid grid-cols-2 gap-2.5 lg:gap-4 items-stretch">
            {/* Left Column: Preset, Granular 3D Pipeline Tiers & Render Scale */}
            <section className="p-2.5 lg:p-3.5 rounded-2xl bg-neutral-900 border border-white/10 space-y-2">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-bold text-neutral-300">
                    Render Quality Preset
                  </label>
                  <button
                    onClick={handleApplyRecommended}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-[10px] font-bold cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Auto ({recommendedQuality.toUpperCase()})
                  </button>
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
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {autoNotice && (
                  <p className="text-[10px] text-emerald-400 font-mono mt-1">{autoNotice}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                    Textures
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['low', 'medium', 'high', 'ultra'] as TextureQualityTier[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => patchAdvancedGraphics({ textureQuality: t })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.textureQuality === t
                            ? 'bg-amber-500 text-neutral-950 border-amber-300'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {t.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                    Shadows
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['off', 'low', 'medium', 'high'] as ShadowQualityTier[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => patchAdvancedGraphics({ shadowQuality: s })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.shadowQuality === s
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {s === 'medium' ? 'MED' : s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                    Reflections
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['off', 'low', 'high'] as ReflectionQualityTier[]).map((r) => (
                      <button
                        key={r}
                        onClick={() => patchAdvancedGraphics({ reflectionQuality: r })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.reflectionQuality === r
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                    Draw Distance
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['near', 'medium', 'far', 'ultra'] as DrawDistanceTier[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => patchAdvancedGraphics({ drawDistance: d })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.drawDistance === d
                            ? 'bg-amber-500 text-neutral-950 border-amber-300'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {d === 'medium' ? 'MED' : d.slice(0, 4)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                    Vehicle Detail
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as DetailTier[]).map((v) => (
                      <button
                        key={v}
                        onClick={() => patchAdvancedGraphics({ vehicleDetail: v })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.vehicleDetail === v
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {v === 'medium' ? 'MED' : v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-neutral-400 mb-1">
                    Building LOD
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['low', 'medium', 'high'] as DetailTier[]).map((b) => (
                      <button
                        key={b}
                        onClick={() => patchAdvancedGraphics({ buildingDetail: b })}
                        className={`min-h-[28px] rounded-lg text-[9px] font-bold uppercase border cursor-pointer ${
                          effectiveGraphics.buildingDetail === b
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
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
                  <span className="text-neutral-300">Render Resolution Scale</span>
                  <span className="font-mono text-amber-400 tabular-nums">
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
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </section>

            {/* Right Column: FPS Cap, Effects Toggles, Traffic Density & Speed */}
            <section className="p-2.5 lg:p-3.5 rounded-2xl bg-neutral-900 border border-white/10 space-y-2 flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] font-bold text-neutral-300 mb-1">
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
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-neutral-300 mb-1">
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
                            ? 'bg-amber-500 text-neutral-950 border-amber-300'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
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
                    className="flex items-center justify-between px-2 py-1 rounded-xl bg-white/5 border border-white/10 cursor-pointer gap-1.5"
                  >
                    <span className="text-[10px] font-bold text-white truncate">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => patchAdvancedGraphics({ [item.key]: e.target.checked })}
                      className="w-3.5 h-3.5 accent-amber-500 cursor-pointer shrink-0"
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-300 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-amber-400" />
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
                          ? 'bg-amber-500 text-neutral-950 border-amber-300'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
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
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex items-center justify-between px-2 py-1 rounded-xl bg-white/5 border border-white/10 cursor-pointer gap-1.5">
                  <span className="text-[10px] font-bold text-white truncate">Auto Adaptive FPS</span>
                  <input
                    type="checkbox"
                    checked={settings.adaptiveQuality ?? true}
                    onChange={(e) => patch({ adaptiveQuality: e.target.checked })}
                    className="w-3.5 h-3.5 accent-emerald-500 cursor-pointer shrink-0"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1 rounded-xl bg-white/5 border border-white/10 cursor-pointer gap-1.5">
                  <span className="text-[10px] font-bold text-white truncate">Live Perf / FPS HUD</span>
                  <input
                    type="checkbox"
                    checked={settings.showPerformanceHud ?? false}
                    onChange={(e) => patch({ showPerformanceHud: e.target.checked })}
                    className="w-3.5 h-3.5 accent-amber-500 cursor-pointer shrink-0"
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {tab === 'audio' && (
          <div className="w-full grid grid-cols-2 gap-2.5 lg:gap-5">
            <section className="p-2.5 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 space-y-2.5 lg:space-y-3 flex flex-col justify-center">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-neutral-300">Engine, Traffic &amp; Ambience</span>
                  <span className="font-mono text-emerald-400 tabular-nums">{settings.masterVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.masterVolume}
                  onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-neutral-300">Tamil FM Radio &amp; Music</span>
                  <span className="font-mono text-sky-400 tabular-nums">{settings.musicVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.musicVolume}
                  onChange={(e) => patch({ musicVolume: Number(e.target.value) })}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-neutral-300">HUD Control Opacity</span>
                  <span className="font-mono text-emerald-400 tabular-nums">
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
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </section>

            <section className="p-2.5 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 space-y-1.5 lg:space-y-2">
              <label className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                Default Spawn Camera View
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {CAMERA_MODES.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => patch({ defaultCamera: cam.id as GameSettings['defaultCamera'] })}
                    className={`min-h-[32px] lg:min-h-[38px] px-2 lg:px-2.5 py-1 lg:py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                      settings.defaultCamera === cam.id
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{cam.name}</div>
                    <div className="hidden lg:block text-[9px] text-neutral-400 truncate">{cam.hint}</div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'controls' && (
          <div className="w-full grid grid-cols-2 gap-2.5 lg:gap-5 items-stretch">
            <section className="p-2.5 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 space-y-1.5 lg:space-y-2.5 flex flex-col justify-center">
              <div>
                <label className="block text-[11px] font-bold text-neutral-300 mb-1">
                  Touch Steering Style
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'wheel', label: 'Wheel' },
                    { id: 'arrows', label: 'Arrows' },
                    { id: 'tilt', label: 'Gyro Tilt' },
                  ] as { id: SteeringControlMode; label: string }[]).map((sm) => (
                    <button
                      key={sm.id}
                      onClick={() => patch({ steeringMode: sm.id })}
                      className={`min-h-[36px] py-1 px-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        settings.steeringMode === sm.id
                          ? 'bg-amber-500 text-neutral-950 border-amber-300'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {sm.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-300 mb-1">
                  Keyboard Mapping
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'both', label: 'WASD + Arrows' },
                    { id: 'wasd', label: 'WASD' },
                    { id: 'arrows', label: 'Arrows' },
                  ] as { id: ControlScheme; label: string }[]).map((cs) => (
                    <button
                      key={cs.id}
                      onClick={() => patch({ controlScheme: cs.id })}
                      className={`min-h-[36px] py-1 px-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        settings.controlScheme === cs.id
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {cs.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold mb-0.5">
                  <span className="text-neutral-300">Steering Sensitivity</span>
                  <span className="font-mono text-amber-400 tabular-nums">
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
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold mb-0.5">
                  <span className="text-neutral-300">Camera Look Sensitivity</span>
                  <span className="font-mono text-sky-400 tabular-nums">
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
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </section>

            <section className="p-2.5 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 grid grid-cols-1 short:grid-cols-2 lg:grid-cols-1 gap-1.5 content-center">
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
                  className="flex items-center justify-between px-2 lg:px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer gap-1.5 lg:gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] sm:text-[11px] lg:text-xs font-bold text-white leading-tight truncate">{item.title}</div>
                    <div className="hidden lg:block text-[10px] text-neutral-400 truncate">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => patch({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </section>
          </div>
        )}

        {tab === 'realism' && (
          <div className="w-full grid grid-cols-2 gap-2.5 lg:gap-5 items-stretch">
            <section className="p-2.5 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 space-y-2 lg:space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[11px] font-bold text-neutral-300 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-orange-400" />
                    Realism Preset
                  </label>
                  <span className="text-[10px] font-mono font-bold uppercase text-orange-300">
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
                          ? 'bg-orange-500 border-orange-300 text-neutral-950'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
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
                    className="flex items-center justify-between px-2 lg:px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] lg:text-xs font-bold text-white leading-tight truncate">
                        {item.title}
                      </div>
                      <div className="hidden lg:block text-[10px] text-neutral-400 truncate">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => patchRealism({ [item.key]: e.target.checked })}
                      className="w-4 h-4 accent-orange-500 cursor-pointer shrink-0"
                    />
                  </label>
                ))}
              </div>
            </section>

            <section className="p-2.5 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 space-y-1.5 lg:space-y-2 flex flex-col justify-center">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] lg:text-[11px] font-bold text-neutral-300 mb-1">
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
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] lg:text-[11px] font-bold text-neutral-300 mb-1">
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
                            ? 'bg-red-600 border-red-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] lg:text-[11px] font-bold text-neutral-300 mb-1">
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
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] lg:text-[11px] font-bold text-neutral-300 mb-1">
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
                          ? 'bg-amber-500 border-amber-300 text-neutral-950'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] lg:text-[11px] font-bold text-neutral-300 mb-1">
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
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-white/5 border-white/10 text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {tab === 'storage' && (
          <div className="w-full grid grid-cols-2 gap-2.5 lg:gap-5">
            <section className="p-3 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Cpu className="w-4 h-4 text-amber-400" />
                  Device Hardware Auto-Calibration
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center font-mono tabular-nums">
                  <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                    <div className="text-[10px] text-neutral-400">CPU Cores</div>
                    <div className="text-sm font-bold text-white mt-0.5">{hardwareCores}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                    <div className="text-[10px] text-neutral-400">Device RAM</div>
                    <div className="text-sm font-bold text-white mt-0.5">{hardwareRam}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-neutral-950 border border-white/10">
                    <div className="text-[10px] text-neutral-400">Recommended</div>
                    <div className="text-sm font-bold text-emerald-400 uppercase mt-0.5">
                      {recommendedQuality}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Automatically scales 3D shadow map resolution (512–2048px), cloud puffs, pixel ratio, and traffic chunk radius for smooth 30–60 FPS gameplay.
                </p>
              </div>

              <button
                onClick={handleApplyRecommended}
                className="w-full min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Apply Recommended Preset ({recommendedQuality.toUpperCase()})
              </button>
            </section>

            <section className="p-3 lg:p-4 rounded-2xl bg-neutral-900 border border-white/10 space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <HardDrive className="w-4 h-4 text-sky-400" />
                    IndexedDB &amp; Offline Cache Storage
                  </div>
                  <button
                    onClick={() => void refreshStorage()}
                    className="min-h-[28px] px-2 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Refresh
                  </button>
                </div>

                <div className="rounded-xl bg-neutral-950 border border-white/10 p-2.5 space-y-1.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-neutral-400">IndexedDB Career Mirror</span>
                    <span className={storageInfo?.indexedDbActive ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                      {storageInfo ? (storageInfo.indexedDbActive ? 'Active (Synced)' : 'LocalStorage Fallback') : 'Checking...'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Storage Used / Quota</span>
                    <span className="text-white">
                      {storageInfo ? `${storageInfo.usageMb} MB / ${storageInfo.quotaMb || '—'} MB` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Offline Cache Entries</span>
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
                className="w-full min-h-[40px] rounded-xl bg-white/10 hover:bg-red-950/60 border border-white/15 hover:border-red-500/40 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4 text-amber-300" />
                Clear Non-Essential Asset Cache
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
