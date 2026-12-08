export type HudElementId =
  | 'steering'
  | 'accelerator'
  | 'brake'
  | 'clutch'
  | 'gears'
  | 'indicators'
  | 'horn'
  | 'headlights'
  | 'wipers'
  | 'camera'
  | 'pause'
  | 'gps'
  | 'speed'
  | 'gear_indicator'
  | 'fuel'
  | 'distance'
  | 'passengers'
  | 'warnings';

export type HudPresetId = 'classic' | 'pro_sim' | 'minimal' | 'large_mobile' | 'custom';
export type HudHandedness = 'standard' | 'swapped';

export interface HudElementLayout {
  x: number; // % from left (center anchor), clamped within safeMarginPct..(100 - safeMarginPct)
  y: number; // % from top (center anchor), clamped within safeMarginPct..(100 - safeMarginPct)
  scale: number; // 0.65..1.50
  opacity: number; // 0.20..1.00
  visible: boolean;
}

export interface HudEditorConfig {
  preset: HudPresetId;
  globalScale: number; // 0.70..1.30 (70% - 130%)
  globalOpacity: number; // 0.20..1.00 (20% - 100%)
  wheelScale: number; // 0.70..1.35
  pedalScale: number; // 0.70..1.35
  gpsScale: number; // 0.70..1.35
  fontScale: number; // 0.80..1.30
  controlSpacing: number; // 0..24 px
  safeMarginPct: number; // 2..10 %
  handedness: HudHandedness;
  elements: Record<HudElementId, HudElementLayout>;
}

export interface HudElementMeta {
  id: HudElementId;
  label: string;
  category: 'driving' | 'switches' | 'telemetry';
  defaultW: number;
  defaultH: number;
  shortCode: string;
}

export const HUD_ELEMENT_META: HudElementMeta[] = [
  { id: 'steering', label: 'Steering Control', category: 'driving', defaultW: 120, defaultH: 120, shortCode: 'STEER' },
  { id: 'accelerator', label: 'Accelerator Pedal', category: 'driving', defaultW: 54, defaultH: 88, shortCode: 'GAS' },
  { id: 'brake', label: 'Brake Pedal', category: 'driving', defaultW: 54, defaultH: 80, shortCode: 'BRAKE' },
  { id: 'clutch', label: 'Clutch & Handbrake', category: 'driving', defaultW: 96, defaultH: 48, shortCode: 'CLUTCH' },
  { id: 'gears', label: 'Gear Selector', category: 'driving', defaultW: 112, defaultH: 44, shortCode: 'GEARS' },
  { id: 'indicators', label: 'Turn Indicators & Hazard', category: 'switches', defaultW: 114, defaultH: 40, shortCode: 'IND' },
  { id: 'horn', label: 'Air Horn Button', category: 'switches', defaultW: 60, defaultH: 42, shortCode: 'HORN' },
  { id: 'headlights', label: 'Headlights & High Beam', category: 'switches', defaultW: 90, defaultH: 40, shortCode: 'LIGHTS' },
  { id: 'wipers', label: 'Windshield Wipers', category: 'switches', defaultW: 72, defaultH: 40, shortCode: 'WIPER' },
  { id: 'camera', label: 'Camera Switch', category: 'switches', defaultW: 76, defaultH: 38, shortCode: 'CAM' },
  { id: 'pause', label: 'Pause Button', category: 'switches', defaultW: 48, defaultH: 38, shortCode: 'PAUSE' },
  { id: 'gps', label: 'GPS / Route Minimap', category: 'telemetry', defaultW: 136, defaultH: 96, shortCode: 'GPS' },
  { id: 'speed', label: 'Digital Speedometer', category: 'telemetry', defaultW: 96, defaultH: 52, shortCode: 'KM/H' },
  { id: 'gear_indicator', label: 'Current Gear Display', category: 'telemetry', defaultW: 60, defaultH: 44, shortCode: 'GEAR' },
  { id: 'fuel', label: 'Fuel Gauge', category: 'telemetry', defaultW: 86, defaultH: 36, shortCode: 'FUEL' },
  { id: 'distance', label: 'Distance & Route Progress', category: 'telemetry', defaultW: 180, defaultH: 42, shortCode: 'DIST' },
  { id: 'passengers', label: 'Passenger & Door Status', category: 'telemetry', defaultW: 98, defaultH: 38, shortCode: 'PAX' },
  { id: 'warnings', label: 'Safety & Traffic Alerts', category: 'telemetry', defaultW: 148, defaultH: 36, shortCode: 'ALERTS' },
];

export const ALL_HUD_ELEMENT_IDS: HudElementId[] = HUD_ELEMENT_META.map((m) => m.id);

export const HUD_PRESET_LABELS: Array<{ id: HudPresetId; name: string; desc: string }> = [
  { id: 'classic', name: 'Classic', desc: 'Balanced Tamil Nadu coach layout with left wheel & right pedals' },
  { id: 'pro_sim', name: 'Pro Simulator', desc: 'Compact telemetry & clear windshield sightlines for cockpit focus' },
  { id: 'minimal', name: 'Minimal', desc: 'Distraction-free highway view hiding secondary indicators' },
  { id: 'large_mobile', name: 'Large Mobile', desc: 'Oversized touch targets engineered for phone & tablet thumbs' },
  { id: 'custom', name: 'Custom', desc: 'Personalized layout edited directly in the HUD Editor' },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function clampHudElementLayout(
  el: Partial<HudElementLayout> | undefined,
  fallback: HudElementLayout,
  safeMarginPct: number = 4
): HudElementLayout {
  const margin = clamp(safeMarginPct, 2, 10);
  const x = typeof el?.x === 'number' && Number.isFinite(el.x) ? el.x : fallback.x;
  const y = typeof el?.y === 'number' && Number.isFinite(el.y) ? el.y : fallback.y;
  const scale = typeof el?.scale === 'number' && Number.isFinite(el.scale) ? el.scale : fallback.scale;
  const opacity = typeof el?.opacity === 'number' && Number.isFinite(el.opacity) ? el.opacity : fallback.opacity;
  const visible = typeof el?.visible === 'boolean' ? el.visible : fallback.visible;

  return {
    x: Number(clamp(x, margin, 100 - margin).toFixed(2)),
    y: Number(clamp(y, margin, 100 - margin).toFixed(2)),
    scale: Number(clamp(scale, 0.65, 1.5).toFixed(2)),
    opacity: Number(clamp(opacity, 0.2, 1.0).toFixed(2)),
    visible,
  };
}

function buildBaseElements(): Record<HudElementId, HudElementLayout> {
  return {
    gps: { x: 10, y: 12, scale: 1.0, opacity: 0.94, visible: true },
    distance: { x: 50, y: 7, scale: 1.0, opacity: 0.94, visible: true },
    warnings: { x: 50, y: 16, scale: 1.0, opacity: 0.96, visible: true },
    speed: { x: 75, y: 9, scale: 1.0, opacity: 0.94, visible: true },
    gear_indicator: { x: 64, y: 9, scale: 1.0, opacity: 0.94, visible: true },
    fuel: { x: 84, y: 9, scale: 1.0, opacity: 0.94, visible: true },
    passengers: { x: 79, y: 18, scale: 1.0, opacity: 0.92, visible: true },
    camera: { x: 91, y: 9, scale: 1.0, opacity: 0.95, visible: true },
    pause: { x: 96, y: 9, scale: 1.0, opacity: 0.95, visible: true },

    steering: { x: 14, y: 75, scale: 1.0, opacity: 0.94, visible: true },
    indicators: { x: 14, y: 50, scale: 1.0, opacity: 0.92, visible: true },
    horn: { x: 26, y: 84, scale: 1.0, opacity: 0.94, visible: true },
    headlights: { x: 24, y: 57, scale: 1.0, opacity: 0.92, visible: true },
    wipers: { x: 24, y: 44, scale: 1.0, opacity: 0.92, visible: true },

    gears: { x: 72, y: 84, scale: 1.0, opacity: 0.94, visible: true },
    clutch: { x: 72, y: 69, scale: 1.0, opacity: 0.94, visible: true },
    brake: { x: 83, y: 79, scale: 1.0, opacity: 0.95, visible: true },
    accelerator: { x: 93, y: 78, scale: 1.0, opacity: 0.95, visible: true },
  };
}

export function applyHandednessToElements(
  elements: Record<HudElementId, HudElementLayout>,
  handedness: HudHandedness,
  safeMarginPct: number = 4
): Record<HudElementId, HudElementLayout> {
  if (handedness !== 'swapped') return elements;
  const swapIds: HudElementId[] = ['steering', 'accelerator', 'brake', 'clutch', 'gears', 'horn'];
  const next: Record<HudElementId, HudElementLayout> = { ...elements };
  for (const id of swapIds) {
    const cur = next[id];
    next[id] = clampHudElementLayout({ ...cur, x: 100 - cur.x }, cur, safeMarginPct);
  }
  return next;
}

export function createHudPreset(
  preset: HudPresetId,
  handedness: HudHandedness = 'standard'
): HudEditorConfig {
  const base = buildBaseElements();
  let config: HudEditorConfig;

  switch (preset) {
    case 'pro_sim': {
      const elements: Record<HudElementId, HudElementLayout> = {
        ...base,
        gps: { x: 9, y: 11, scale: 0.88, opacity: 0.88, visible: true },
        distance: { x: 50, y: 6, scale: 0.9, opacity: 0.88, visible: true },
        speed: { x: 74, y: 8, scale: 0.9, opacity: 0.88, visible: true },
        gear_indicator: { x: 64, y: 8, scale: 0.88, opacity: 0.88, visible: true },
        fuel: { x: 83, y: 8, scale: 0.88, opacity: 0.88, visible: true },
        passengers: { x: 80, y: 16, scale: 0.85, opacity: 0.84, visible: true },
        headlights: { x: 24, y: 56, scale: 0.9, opacity: 0.88, visible: true },
        wipers: { x: 24, y: 44, scale: 0.9, opacity: 0.88, visible: true },
        steering: { x: 13, y: 78, scale: 0.92, opacity: 0.86, visible: true },
        accelerator: { x: 94, y: 80, scale: 0.94, opacity: 0.9, visible: true },
        brake: { x: 85, y: 81, scale: 0.94, opacity: 0.9, visible: true },
        clutch: { x: 74, y: 72, scale: 0.92, opacity: 0.88, visible: true },
        gears: { x: 74, y: 86, scale: 0.94, opacity: 0.9, visible: true },
      };
      config = {
        preset: 'pro_sim',
        globalScale: 0.92,
        globalOpacity: 0.86,
        wheelScale: 0.92,
        pedalScale: 0.94,
        gpsScale: 0.88,
        fontScale: 0.95,
        controlSpacing: 8,
        safeMarginPct: 4,
        handedness,
        elements,
      };
      break;
    }
    case 'minimal': {
      const elements: Record<HudElementId, HudElementLayout> = {
        ...base,
        gps: { x: 10, y: 12, scale: 0.88, opacity: 0.84, visible: true },
        distance: { x: 50, y: 6, scale: 0.9, opacity: 0.82, visible: true },
        warnings: { x: 50, y: 14, scale: 0.92, opacity: 0.9, visible: true },
        speed: { x: 78, y: 9, scale: 0.92, opacity: 0.85, visible: true },
        gear_indicator: { x: 67, y: 9, scale: 0.9, opacity: 0.85, visible: true },
        fuel: { x: 85, y: 18, scale: 0.85, opacity: 0.8, visible: false },
        passengers: { x: 80, y: 18, scale: 0.85, opacity: 0.8, visible: false },
        indicators: { x: 14, y: 50, scale: 0.9, opacity: 0.84, visible: true },
        headlights: { x: 24, y: 57, scale: 0.88, opacity: 0.82, visible: false },
        wipers: { x: 24, y: 44, scale: 0.88, opacity: 0.82, visible: false },
        clutch: { x: 73, y: 70, scale: 0.9, opacity: 0.84, visible: false },
        gears: { x: 73, y: 84, scale: 0.92, opacity: 0.86, visible: false },
        steering: { x: 13, y: 78, scale: 0.95, opacity: 0.82, visible: true },
        accelerator: { x: 94, y: 80, scale: 0.95, opacity: 0.84, visible: true },
        brake: { x: 84, y: 81, scale: 0.95, opacity: 0.84, visible: true },
      };
      config = {
        preset: 'minimal',
        globalScale: 0.9,
        globalOpacity: 0.78,
        wheelScale: 0.95,
        pedalScale: 0.95,
        gpsScale: 0.88,
        fontScale: 0.95,
        controlSpacing: 10,
        safeMarginPct: 4,
        handedness,
        elements,
      };
      break;
    }
    case 'large_mobile': {
      const elements: Record<HudElementId, HudElementLayout> = {
        ...base,
        gps: { x: 12, y: 13, scale: 1.12, opacity: 0.96, visible: true },
        distance: { x: 50, y: 7, scale: 1.08, opacity: 0.96, visible: true },
        speed: { x: 76, y: 10, scale: 1.12, opacity: 0.96, visible: true },
        gear_indicator: { x: 64, y: 10, scale: 1.1, opacity: 0.96, visible: true },
        fuel: { x: 85, y: 10, scale: 1.08, opacity: 0.96, visible: true },
        steering: { x: 16, y: 73, scale: 1.24, opacity: 0.96, visible: true },
        horn: { x: 29, y: 83, scale: 1.18, opacity: 0.96, visible: true },
        indicators: { x: 14, y: 47, scale: 1.14, opacity: 0.96, visible: true },
        headlights: { x: 26, y: 55, scale: 1.12, opacity: 0.96, visible: true },
        wipers: { x: 26, y: 42, scale: 1.12, opacity: 0.96, visible: true },
        gears: { x: 70, y: 84, scale: 1.14, opacity: 0.96, visible: true },
        clutch: { x: 70, y: 67, scale: 1.12, opacity: 0.96, visible: true },
        brake: { x: 82, y: 78, scale: 1.22, opacity: 0.96, visible: true },
        accelerator: { x: 92, y: 77, scale: 1.24, opacity: 0.96, visible: true },
      };
      config = {
        preset: 'large_mobile',
        globalScale: 1.15,
        globalOpacity: 0.96,
        wheelScale: 1.24,
        pedalScale: 1.22,
        gpsScale: 1.12,
        fontScale: 1.12,
        controlSpacing: 12,
        safeMarginPct: 5,
        handedness,
        elements,
      };
      break;
    }
    case 'custom':
    case 'classic':
    default:
      config = {
        preset: preset === 'custom' ? 'custom' : 'classic',
        globalScale: 1.0,
        globalOpacity: 0.94,
        wheelScale: 1.0,
        pedalScale: 1.0,
        gpsScale: 1.0,
        fontScale: 1.0,
        controlSpacing: 8,
        safeMarginPct: 4,
        handedness,
        elements: base,
      };
      break;
  }

  if (handedness === 'swapped') {
    config.elements = applyHandednessToElements(config.elements, 'swapped', config.safeMarginPct);
  }
  return config;
}

export const DEFAULT_HUD_EDITOR_CONFIG: HudEditorConfig = createHudPreset('classic', 'standard');

export function sanitizeHudEditorConfig(rawInput: unknown): HudEditorConfig {
  const defaults = createHudPreset('classic', 'standard');
  if (!rawInput || typeof rawInput !== 'object') {
    return defaults;
  }
  const raw = rawInput as Partial<HudEditorConfig>;
  const preset: HudPresetId =
    raw.preset === 'classic' ||
    raw.preset === 'pro_sim' ||
    raw.preset === 'minimal' ||
    raw.preset === 'large_mobile' ||
    raw.preset === 'custom'
      ? raw.preset
      : 'classic';
  const handedness: HudHandedness = raw.handedness === 'swapped' ? 'swapped' : 'standard';
  const safeMarginPct = clamp(
    typeof raw.safeMarginPct === 'number' && Number.isFinite(raw.safeMarginPct) ? raw.safeMarginPct : 4,
    2,
    10
  );

  const elements = {} as Record<HudElementId, HudElementLayout>;
  const rawElements = (raw.elements && typeof raw.elements === 'object' ? raw.elements : {}) as Partial<
    Record<HudElementId, Partial<HudElementLayout>>
  >;
  for (const id of ALL_HUD_ELEMENT_IDS) {
    elements[id] = clampHudElementLayout(rawElements[id], defaults.elements[id], safeMarginPct);
  }

  return {
    preset,
    globalScale: Number(
      clamp(
        typeof raw.globalScale === 'number' && Number.isFinite(raw.globalScale) ? raw.globalScale : 1.0,
        0.7,
        1.3
      ).toFixed(2)
    ),
    globalOpacity: Number(
      clamp(
        typeof raw.globalOpacity === 'number' && Number.isFinite(raw.globalOpacity) ? raw.globalOpacity : 0.94,
        0.2,
        1.0
      ).toFixed(2)
    ),
    wheelScale: Number(
      clamp(
        typeof raw.wheelScale === 'number' && Number.isFinite(raw.wheelScale) ? raw.wheelScale : 1.0,
        0.7,
        1.35
      ).toFixed(2)
    ),
    pedalScale: Number(
      clamp(
        typeof raw.pedalScale === 'number' && Number.isFinite(raw.pedalScale) ? raw.pedalScale : 1.0,
        0.7,
        1.35
      ).toFixed(2)
    ),
    gpsScale: Number(
      clamp(
        typeof raw.gpsScale === 'number' && Number.isFinite(raw.gpsScale) ? raw.gpsScale : 1.0,
        0.7,
        1.35
      ).toFixed(2)
    ),
    fontScale: Number(
      clamp(
        typeof raw.fontScale === 'number' && Number.isFinite(raw.fontScale) ? raw.fontScale : 1.0,
        0.8,
        1.3
      ).toFixed(2)
    ),
    controlSpacing: Math.round(
      clamp(
        typeof raw.controlSpacing === 'number' && Number.isFinite(raw.controlSpacing)
          ? raw.controlSpacing
          : 8,
        0,
        24
      )
    ),
    safeMarginPct: Math.round(safeMarginPct),
    handedness,
    elements,
  };
}
