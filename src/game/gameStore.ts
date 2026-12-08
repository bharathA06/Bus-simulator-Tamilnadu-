import {
  BUS_LIVERIES,
  DASH_ACCESSORIES,
  HEADLIGHT_STYLES,
  MIRROR_STYLES,
  PAINT_PALETTE,
  ROUTES,
  TIME_OF_DAY_PRESETS,
  TYRE_STYLES,
  TimeOfDayId,
  UPHOLSTERY_STYLES,
  WeatherId,
  WHEEL_STYLES,
} from './constants';
import {
  DEFAULT_HUD_EDITOR_CONFIG,
  HudEditorConfig,
  sanitizeHudEditorConfig,
} from './hudLayoutConfig';
import { DailyMissionsState, getLocalDateKey, syncDailyMissionsState } from './dailyMissions';
import {
  PROGRESS_BACKUP_KEY,
  backupProgressSnapshotSync,
  saveProgressToIndexedDB,
} from './storageManager';

export type GameMode = 'free' | 'career';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type SpeedUnit = 'kmh' | 'mph';
export type ControlScheme = 'both' | 'wasd' | 'arrows';
export type SteeringControlMode = 'wheel' | 'arrows' | 'tilt';
export type OrientationPreference = 'auto' | 'landscape' | 'portrait';
export type HudLayoutMode = 'standard' | 'compact' | 'wide';
export type CockpitHudMode = 'full_cockpit' | 'driving_assistance';
export type AppLanguage = 'en' | 'ta_en';
export type TrafficDensity = 'off' | 'light' | 'normal' | 'heavy' | 'rush';
export type TrafficSpeedMode = 'calm' | 'normal' | 'fast';
export type RealismPreset = 'arcade' | 'standard' | 'simulation';
export type FuelBurnRateMode = 'low' | 'normal' | 'realistic';
export type DamageMultiplierMode = 'low' | 'normal' | 'realistic';
export type WeatherFrequencyMode = 'calm' | 'dynamic' | 'frequent';
export type DayNightCycleSpeedMode = 'static' | 'slow' | 'normal' | 'fast';
export type SoundQualityMode = 'standard' | 'enhanced';
export type DetailTier = 'low' | 'medium' | 'high';
export type TextureQualityTier = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowQualityTier = 'off' | 'low' | 'medium' | 'high';
export type ReflectionQualityTier = 'off' | 'low' | 'high';
export type DrawDistanceTier = 'near' | 'medium' | 'far' | 'ultra';

export interface AdvancedGraphicsSettings {
  textureQuality: TextureQualityTier;
  shadowQuality: ShadowQualityTier;
  reflectionQuality: ReflectionQualityTier;
  antiAliasing: boolean;
  drawDistance: DrawDistanceTier;
  vehicleDetail: DetailTier;
  buildingDetail: DetailTier;
  particleEffects: boolean;
  weatherEffects: boolean;
  renderScale: number; // 0.75..1.25
  cinematicCrashCam: boolean;
}

export const GRAPHICS_PRESET_CONFIGS: Record<GraphicsQuality, AdvancedGraphicsSettings> = {
  low: {
    textureQuality: 'low',
    shadowQuality: 'off',
    reflectionQuality: 'off',
    antiAliasing: false,
    drawDistance: 'near',
    vehicleDetail: 'low',
    buildingDetail: 'low',
    particleEffects: false,
    weatherEffects: true,
    renderScale: 0.85,
    cinematicCrashCam: false,
  },
  medium: {
    textureQuality: 'medium',
    shadowQuality: 'low',
    reflectionQuality: 'low',
    antiAliasing: false,
    drawDistance: 'medium',
    vehicleDetail: 'medium',
    buildingDetail: 'medium',
    particleEffects: true,
    weatherEffects: true,
    renderScale: 1.0,
    cinematicCrashCam: true,
  },
  high: {
    textureQuality: 'high',
    shadowQuality: 'medium',
    reflectionQuality: 'high',
    antiAliasing: true,
    drawDistance: 'far',
    vehicleDetail: 'high',
    buildingDetail: 'high',
    particleEffects: true,
    weatherEffects: true,
    renderScale: 1.05,
    cinematicCrashCam: true,
  },
  ultra: {
    textureQuality: 'ultra',
    shadowQuality: 'high',
    reflectionQuality: 'high',
    antiAliasing: true,
    drawDistance: 'ultra',
    vehicleDetail: 'high',
    buildingDetail: 'high',
    particleEffects: true,
    weatherEffects: true,
    renderScale: 1.2,
    cinematicCrashCam: true,
  },
};

export type CrashSeverity = 'minor' | 'moderate' | 'severe' | 'critical';
export type CrashDirection = 'front' | 'rear' | 'left' | 'right' | 'corner';
export type CrashZone =
  | 'front_left'
  | 'front_center'
  | 'front_right'
  | 'side_left'
  | 'side_right'
  | 'rear_left'
  | 'rear_center'
  | 'rear_right'
  | 'undercarriage';

export interface VehicleDamageZones {
  bumperFrontDent: number; // 0..1
  bumperRearDent: number; // 0..1
  grilleDamaged: number; // 0..1
  leftBodyDent: number; // 0..1 (physical bus left +X)
  rightBodyDent: number; // 0..1 (physical bus right -X)
  windshieldCracks: number; // 0..3 levels
  leftWindowCracked: boolean; // physical bus left (+X) side glazing
  rightWindowCracked: boolean; // physical bus right (-X) side glazing
  wheelDamage: number; // 0..1 rim/tyre scuff & alignment wobble
  leftHeadlightBroken: boolean; // physical bus left (+X lamp)
  rightHeadlightBroken: boolean; // physical bus right (-X lamp)
  leftTaillightBroken: boolean; // physical bus left (+X tail)
  rightTaillightBroken: boolean; // physical bus right (-X tail)
  leftIndicatorBroken: boolean; // physical bus left (+X turn signal pods)
  rightIndicatorBroken: boolean; // physical bus right (-X turn signal pods)
  leftMirrorDamaged: boolean; // physical bus left (+X mirror)
  rightMirrorDamaged: boolean; // physical bus right (-X mirror)
  doorJammed: boolean;
}

export interface VehicleConditionState {
  overall: number;
  body: number;
  glass: number;
  lights: number;
  engine: number;
  radiator: number;
  brakes: number;
  steering: number;
  suspension: number;
  tyres: number;
  transmission: number;
  doors: number;
  zones: VehicleDamageZones;
}

export interface CrashReport {
  id: string;
  timestamp: number;
  collisionType: string;
  direction: CrashDirection;
  zone: CrashZone;
  severity: CrashSeverity;
  impactSpeedKmh: number;
  damagedComponents: string[];
  repairEstimate: number;
  penaltyFine: number;
  safetyScoreDelta: number;
  driverReaction: string;
}

export interface DriverCareerStats {
  totalCrashes: number;
  cleanTrips: number;
  safetyScore: number; // 0..100
}

export type RepairServiceId =
  | 'quick_repair'
  | 'full_body'
  | 'engine'
  | 'brakes'
  | 'suspension'
  | 'tyres'
  | 'windshield'
  | 'headlights'
  | 'mirrors'
  | 'radiator';

export interface RepairServiceDef {
  id: RepairServiceId;
  name: string;
  category: 'package' | 'mechanical' | 'bodywork' | 'safety';
  desc: string;
  baseCost: number;
  timeLabel: string;
}

export const REPAIR_SERVICES: RepairServiceDef[] = [
  {
    id: 'quick_repair',
    name: 'Quick Roadside Fix',
    category: 'package',
    desc: 'Emergency patches restoring critical drivability up to 75% across subsystems.',
    baseCost: 75,
    timeLabel: '15 min bay',
  },
  {
    id: 'full_body',
    name: 'Full Depot Overhaul',
    category: 'package',
    desc: 'Complete mechanical, electrical, glass, denting & alignment restoration to 100%.',
    baseCost: 190,
    timeLabel: '4 hrs depot',
  },
  {
    id: 'engine',
    name: 'Engine & Gearbox Service',
    category: 'mechanical',
    desc: 'Clears misfires, restores peak BS6 torque, clutch bite, and transmission response.',
    baseCost: 95,
    timeLabel: '90 min bay',
  },
  {
    id: 'radiator',
    name: 'Radiator & Coolant Flush',
    category: 'mechanical',
    desc: 'Seals front core leaks, straightens grille fins, and prevents overheating climbs.',
    baseCost: 70,
    timeLabel: '45 min bay',
  },
  {
    id: 'brakes',
    name: 'Pneumatic Brake Overhaul',
    category: 'safety',
    desc: 'Replaces worn drum linings & air valves for crisp emergency stopping distance.',
    baseCost: 80,
    timeLabel: '60 min bay',
  },
  {
    id: 'suspension',
    name: 'Suspension & Steering Align',
    category: 'mechanical',
    desc: 'Straightens tie-rods, balances leaf springs, and eliminates steering pull drift.',
    baseCost: 85,
    timeLabel: '60 min bay',
  },
  {
    id: 'tyres',
    name: 'Tyre Replacement Set',
    category: 'safety',
    desc: 'Installs fresh radial tyres to cure wheel wobble and restore highway wet grip.',
    baseCost: 90,
    timeLabel: '35 min bay',
  },
  {
    id: 'windshield',
    name: 'Windshield & Door Fitment',
    category: 'bodywork',
    desc: 'Replaces cracked laminated front glass and realigns jammed passenger doors.',
    baseCost: 65,
    timeLabel: '40 min bay',
  },
  {
    id: 'headlights',
    name: 'Headlights & Tail Cluster',
    category: 'safety',
    desc: 'Replaces shattered projector headlamps, indicator pods, and rear brake lamps.',
    baseCost: 55,
    timeLabel: '25 min bay',
  },
  {
    id: 'mirrors',
    name: 'Side Mirror Assemblies',
    category: 'bodywork',
    desc: 'Replaces snapped wide-angle convex mirrors and straightens side panels/bumpers.',
    baseCost: 50,
    timeLabel: '20 min bay',
  },
];

export interface RealismSettings {
  stallSimulation: boolean;
  brakeFadeEnabled: boolean;
  fuelBurnRate: FuelBurnRateMode;
  damageMultiplier: DamageMultiplierMode;
  roadSurfacePhysics: boolean;
  weatherFrequency: WeatherFrequencyMode;
  dayNightCycleSpeed: DayNightCycleSpeedMode;
  soundQuality: SoundQualityMode;
}

export const REALISM_PRESET_CONFIGS: Record<RealismPreset, RealismSettings> = {
  arcade: {
    stallSimulation: false,
    brakeFadeEnabled: false,
    fuelBurnRate: 'low',
    damageMultiplier: 'low',
    roadSurfacePhysics: false,
    weatherFrequency: 'calm',
    dayNightCycleSpeed: 'static',
    soundQuality: 'standard',
  },
  standard: {
    stallSimulation: false,
    brakeFadeEnabled: true,
    fuelBurnRate: 'normal',
    damageMultiplier: 'normal',
    roadSurfacePhysics: true,
    weatherFrequency: 'dynamic',
    dayNightCycleSpeed: 'slow',
    soundQuality: 'enhanced',
  },
  simulation: {
    stallSimulation: true,
    brakeFadeEnabled: true,
    fuelBurnRate: 'realistic',
    damageMultiplier: 'realistic',
    roadSurfacePhysics: true,
    weatherFrequency: 'frequent',
    dayNightCycleSpeed: 'normal',
    soundQuality: 'enhanced',
  },
};

export interface BusShopSpec {
  liveryId: string;
  price: number;
  engineHp: number;
  torqueNm: number;
  fuelCapacityLiters: number;
  topSpeedKmh: number;
  brakingScore: number;
  comfortScore: number;
  seats: number;
  weightKg: number;
  lengthMeters: number;
  chassisModel: string;
  unlockLevel: number;
  maxSteerAngleRad?: number;
  torqueScale?: number;
  brakeScale?: number;
  rideHeightOffset?: number;
}

export interface UpgradeItem {
  id: string;
  name: string;
  category: 'powertrain' | 'safety' | 'tires' | 'accessories';
  description: string;
  price: number;
  statBoost: string;
}

export interface BusCustomization {
  bodyColorHex: number;
  stripeColorHex: number;
  registrationNumber: string;
  upholsteryId: string;
  wheelStyleId: string;
  headlightStyleId?: 'halogen' | 'xenon' | 'amber_drl';
  mirrorStyleId?: 'tnstc_black' | 'highway_chrome' | 'champagne_exec';
  tyreStyleId?: 'std_highway' | 'gold_ring' | 'whitewall_classic';
  dashAccessoryId?: 'none' | 'brass_idol' | 'jasmine_garland' | 'digital_clock';
}

export interface TripLogEntry {
  id: string;
  routeCode: string;
  routeTitle: string;
  busName: string;
  netProfit: number;
  satisfaction: number;
  kmDriven: number;
  success: boolean;
  timestamp: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  reward: number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  targetFps: 30 | 60 | 0; // 0 = Auto / Native Display
  masterVolume: number; // 0..100
  musicVolume: number; // 0..100
  steeringSensitivity: number; // 0.5..1.8
  cameraSensitivity: number; // 0.5..2.0
  defaultCamera: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  speedUnit: SpeedUnit;
  autoReverse: boolean;
  manualGearbox: boolean;
  speedLimiter80: boolean;
  controlScheme: ControlScheme;
  steeringMode: SteeringControlMode;
  vibrationEnabled: boolean;
  orientationPreference: OrientationPreference;
  hudOpacity: number; // 0.65..1.0
  voiceNavigation: boolean;
  preferredTimeOfDay: TimeOfDayId;
  preferredWeather: WeatherId;
  dynamicWeatherEnabled: boolean;
  trafficDensity: TrafficDensity;
  trafficSpeed: TrafficSpeedMode;
  showPerformanceHud: boolean;
  adaptiveQuality: boolean;
  realismPreset?: RealismPreset;
  realism?: RealismSettings;
  advancedGraphics?: AdvancedGraphicsSettings;
  language?: AppLanguage;
  hudScale?: number; // 0.85..1.15
  hudLayout?: HudLayoutMode;
  cockpitHudMode?: CockpitHudMode;
  steeringWheelSize?: number; // 0.75..1.25 (scales 220-260px phone wheel & 280-320px hit zone)
  steeringWheelOffsetX?: number; // -24..48 px
  steeringWheelOffsetY?: number; // -16..64 px
  cockpitCamHeight?: number; // -0.12..0.16 m
  cockpitCamDistance?: number; // -0.14..0.14 m
  cockpitFov?: number; // 58..84 deg
  hudEditor?: HudEditorConfig;
}

export interface PlayerProgress {
  driverName: string;
  companyName: string;
  money: number;
  xp: number;
  ownedBusIds: string[];
  selectedBusId: string;
  ownedUpgrades: string[];
  equippedUpgrades: string[];
  busCustomizations: Record<string, BusCustomization>;
  depotAssignments?: Record<string, string>; // busId -> routeId
  completedRoutesCount: number;
  totalPassengersCarried: number;
  totalKmDriven: number;
  totalFuelSpent: number;
  totalTollsPaid: number;
  dirtinessPct: number;
  vehicleHealthPct: number;
  vehicleCondition?: VehicleConditionState;
  crashHistory?: CrashReport[];
  driverStats?: DriverCareerStats;
  unlockedAchievements: string[];
  tripLogs: TripLogEntry[];
  dailyMissions: DailyMissionsState;
  settings: GameSettings;
  lastRouteId?: string;
  lastGameMode?: GameMode;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_trip', title: 'First Departure', desc: 'Complete your first Tamil Nadu passenger trip', reward: 150 },
  { id: 'ghat_master', title: 'Ghat Pilot', desc: 'Drive 5+ cumulative km across hills & highways', reward: 250 },
  { id: 'fleet_owner', title: 'Depot Magnate', desc: 'Own at least 3 Tamil Nadu buses in your fleet', reward: 400 },
  { id: 'five_star_service', title: '5-Star Conductor', desc: 'Complete a route with 90%+ passenger satisfaction', reward: 300 },
  { id: 'highway_veteran', title: 'State Highway Veteran', desc: 'Complete 5 scheduled Career trips', reward: 500 },
];

export const BUS_SHOP_SPECS: BusShopSpec[] = [
  {
    liveryId: 'tnstc_ordinary',
    price: 0,
    engineHp: 195,
    torqueNm: 700,
    fuelCapacityLiters: 240,
    topSpeedKmh: 78,
    brakingScore: 74,
    comfortScore: 72,
    seats: 48,
    weightKg: 10800,
    lengthMeters: 11.0,
    chassisModel: 'TNSTC Viking Town 11M',
    unlockLevel: 1,
  },
  {
    liveryId: 'tnstc_mofussil',
    price: 650,
    engineHp: 230,
    torqueNm: 850,
    fuelCapacityLiters: 280,
    topSpeedKmh: 84,
    brakingScore: 78,
    comfortScore: 78,
    seats: 52,
    weightKg: 11400,
    lengthMeters: 11.8,
    chassisModel: 'TNSTC District Intercity 12M',
    unlockLevel: 1,
  },
  {
    liveryId: 'tnstc_express',
    price: 950,
    engineHp: 260,
    torqueNm: 960,
    fuelCapacityLiters: 320,
    topSpeedKmh: 88,
    brakingScore: 82,
    comfortScore: 82,
    seats: 50,
    weightKg: 11800,
    lengthMeters: 12.0,
    chassisModel: 'TN Express Fast-Track BS6',
    unlockLevel: 1,
  },
  {
    liveryId: 'tnstc_deluxe',
    price: 1350,
    engineHp: 280,
    torqueNm: 1050,
    fuelCapacityLiters: 340,
    topSpeedKmh: 90,
    brakingScore: 85,
    comfortScore: 86,
    seats: 44,
    weightKg: 12200,
    lengthMeters: 12.0,
    chassisModel: 'TNSTC Air-Ride Deluxe 2+2',
    unlockLevel: 2,
  },
  {
    liveryId: 'setc_ultra_deluxe',
    price: 1800,
    engineHp: 310,
    torqueNm: 1200,
    fuelCapacityLiters: 360,
    topSpeedKmh: 94,
    brakingScore: 88,
    comfortScore: 90,
    seats: 40,
    weightKg: 12600,
    lengthMeters: 12.5,
    chassisModel: 'SETC Ultra Deluxe Cruiser',
    unlockLevel: 2,
  },
  {
    liveryId: 'setc_ac_sleeper',
    price: 2400,
    engineHp: 335,
    torqueNm: 1380,
    fuelCapacityLiters: 400,
    topSpeedKmh: 96,
    brakingScore: 90,
    comfortScore: 94,
    seats: 32,
    weightKg: 13400,
    lengthMeters: 13.0,
    chassisModel: 'SETC Twin-Deck AC Sleeper',
    unlockLevel: 3,
  },
  {
    liveryId: 'private_semi_sleeper',
    price: 2900,
    engineHp: 360,
    torqueNm: 1550,
    fuelCapacityLiters: 420,
    topSpeedKmh: 98,
    brakingScore: 92,
    comfortScore: 95,
    seats: 38,
    weightKg: 13600,
    lengthMeters: 13.2,
    chassisModel: 'Kovai Private Semi-Sleeper',
    unlockLevel: 3,
  },
  {
    liveryId: 'private_luxury_volvo',
    price: 3800,
    engineHp: 410,
    torqueNm: 1950,
    fuelCapacityLiters: 460,
    topSpeedKmh: 102,
    brakingScore: 96,
    comfortScore: 99,
    seats: 44,
    weightKg: 14500,
    lengthMeters: 13.8,
    chassisModel: 'B11R Multi-Axle Panorama Luxury',
    unlockLevel: 4,
    maxSteerAngleRad: 0.56,
    torqueScale: 1.08,
    brakeScale: 1.08,
  },
  {
    liveryId: 'tnstc_town_metro',
    price: 450,
    engineHp: 190,
    torqueNm: 720,
    fuelCapacityLiters: 210,
    topSpeedKmh: 72,
    brakingScore: 80,
    comfortScore: 76,
    seats: 44,
    weightKg: 10200,
    lengthMeters: 11.0,
    chassisModel: 'TNSTC Urban Twin-Door Metro 11M',
    unlockLevel: 1,
    maxSteerAngleRad: 0.62,
    torqueScale: 1.05,
    brakeScale: 1.04,
  },
  {
    liveryId: 'tnstc_nilgiri_hill',
    price: 880,
    engineHp: 245,
    torqueNm: 1020,
    fuelCapacityLiters: 240,
    topSpeedKmh: 76,
    brakingScore: 92,
    comfortScore: 80,
    seats: 40,
    weightKg: 9800,
    lengthMeters: 9.2,
    chassisModel: 'TNSTC Nilgiri Ghat Short-WB 9.2M',
    unlockLevel: 1,
    maxSteerAngleRad: 0.68,
    torqueScale: 1.2,
    brakeScale: 1.18,
    rideHeightOffset: 0.08,
  },
];

export const UPGRADE_CATALOG: UpgradeItem[] = [
  {
    id: 'engine_stage2',
    name: 'Turbo Diesel Stage II Tune',
    category: 'powertrain',
    description: 'Higher low-end torque for Nilgiri & Valparai ghat climbs and +16% acceleration.',
    price: 420,
    statBoost: '+16% Acceleration',
  },
  {
    id: 'abs_brakes',
    name: 'ABS Pneumatic Air Brakes',
    category: 'safety',
    description: 'Shorter downhill & emergency stopping distances and faster PSI recovery.',
    price: 360,
    statBoost: '+18% Braking Power',
  },
  {
    id: 'monsoon_tires',
    name: 'Western Ghats Wet-Grip Radials',
    category: 'tires',
    description: 'Deep hydroplane tread boosting wet grip in rain and hill fog.',
    price: 390,
    statBoost: '+16% Wet Traction',
  },
  {
    id: 'air_horn_pack',
    name: 'Multi-Tone Brass Horn Kit',
    category: 'accessories',
    description: 'High-output air horn compressor with full Tamil Nadu melody banks.',
    price: 240,
    statBoost: 'Custom Brass Horns',
  },
  {
    id: 'interior_comfort',
    name: 'Executive Cabin & Push-Back Seats',
    category: 'accessories',
    description: 'Boosts passenger ticket earnings by +18% per completed trip.',
    price: 550,
    statBoost: '+18% Fare Income',
  },
  {
    id: 'aux_fuel_tank',
    name: 'Long-Haul 420L Auxiliary Diesel Tank',
    category: 'powertrain',
    description: 'Reduces fuel burn rate by 30% across cross-state trips to Kanyakumari.',
    price: 480,
    statBoost: '-30% Fuel Burn',
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'medium', // Balanced default for mobile smartphones & tablets
  targetFps: 60,
  masterVolume: 80,
  musicVolume: 45,
  steeringSensitivity: 1.0,
  cameraSensitivity: 1.0,
  defaultCamera: 0, // First-person Driver Cockpit default!
  speedUnit: 'kmh',
  autoReverse: true,
  manualGearbox: false,
  speedLimiter80: true,
  controlScheme: 'both',
  steeringMode: 'wheel',
  vibrationEnabled: true,
  orientationPreference: 'auto',
  hudOpacity: 0.92,
  voiceNavigation: true,
  preferredTimeOfDay: 'day',
  preferredWeather: 'sunny',
  dynamicWeatherEnabled: true,
  trafficDensity: 'normal',
  trafficSpeed: 'normal',
  showPerformanceHud: false,
  adaptiveQuality: true,
  realismPreset: 'standard',
  realism: { ...REALISM_PRESET_CONFIGS.standard },
  advancedGraphics: { ...GRAPHICS_PRESET_CONFIGS.medium },
  language: 'en',
  hudScale: 1.0,
  hudLayout: 'standard',
  cockpitHudMode: 'full_cockpit',
  steeringWheelSize: 1.0,
  steeringWheelOffsetX: 0,
  steeringWheelOffsetY: 0,
  cockpitCamHeight: 0,
  cockpitCamDistance: 0,
  cockpitFov: 72,
  hudEditor: DEFAULT_HUD_EDITOR_CONFIG,
};

export function createDefaultVehicleCondition(healthPct: number = 100): VehicleConditionState {
  const h = Math.max(10, Math.min(100, Math.round(healthPct)));
  return {
    overall: h,
    body: h,
    glass: h,
    lights: h,
    engine: h,
    radiator: h,
    brakes: h,
    steering: h,
    suspension: h,
    tyres: h,
    transmission: h,
    doors: h,
    zones: {
      bumperFrontDent: h < 70 ? Math.min(0.85, (100 - h) / 100) : 0,
      bumperRearDent: 0,
      grilleDamaged: h < 60 ? Math.min(0.8, (100 - h) / 110) : 0,
      leftBodyDent: 0,
      rightBodyDent: 0,
      windshieldCracks: h < 45 ? 2 : h < 70 ? 1 : 0,
      leftWindowCracked: false,
      rightWindowCracked: false,
      wheelDamage: h < 50 ? Math.min(0.85, (100 - h) / 100) : 0,
      leftHeadlightBroken: h < 40,
      rightHeadlightBroken: false,
      leftTaillightBroken: false,
      rightTaillightBroken: false,
      leftIndicatorBroken: h < 35,
      rightIndicatorBroken: false,
      leftMirrorDamaged: false,
      rightMirrorDamaged: false,
      doorJammed: h < 30,
    },
  };
}

export const DEFAULT_PROGRESS: PlayerProgress = {
  driverName: 'Bharath Arumugam',
  companyName: 'Tamil Nadu State & Express Fleet',
  money: 1500,
  xp: 120,
  ownedBusIds: [BUS_LIVERIES[0].id],
  selectedBusId: BUS_LIVERIES[0].id,
  ownedUpgrades: [],
  equippedUpgrades: [],
  busCustomizations: {},
  completedRoutesCount: 0,
  totalPassengersCarried: 0,
  totalKmDriven: 0,
  totalFuelSpent: 0,
  totalTollsPaid: 0,
  dirtinessPct: 8,
  vehicleHealthPct: 100,
  vehicleCondition: createDefaultVehicleCondition(100),
  crashHistory: [],
  driverStats: {
    totalCrashes: 0,
    cleanTrips: 0,
    safetyScore: 100,
  },
  unlockedAchievements: [],
  tripLogs: [],
  dailyMissions: syncDailyMissionsState(undefined, getLocalDateKey()),
  settings: DEFAULT_SETTINGS,
};

const STORAGE_KEY = 'tn_bus_sim_progress_v2';

export function getDriverRank(xp: number): string {
  if (xp < 300) return 'Beginner Trainee Driver';
  if (xp < 600) return 'Town Route Driver';
  if (xp < 1000) return 'District Mofussil Pilot';
  if (xp < 1500) return 'SETC Express Captain';
  if (xp < 2200) return 'Nilgiri Ghat Specialist';
  return 'Tamil Nadu Master Pilot';
}

export function getCareerLevel(xp: number): {
  level: number;
  rank: string;
  currentLevelXp: number;
  nextLevelXp: number;
} {
  const xpPerLevel = 300;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const currentLevelXp = xp % xpPerLevel;
  return { level, rank: getDriverRank(xp), currentLevelXp, nextLevelXp: xpPerLevel };
}

export function getEffectiveBusCustomization(progress: PlayerProgress, busId: string): BusCustomization {
  const livery = BUS_LIVERIES.find((b) => b.id === busId) || BUS_LIVERIES[0];
  const saved = progress.busCustomizations[busId];
  return {
    bodyColorHex: saved?.bodyColorHex ?? livery.bodyColorHex,
    stripeColorHex: saved?.stripeColorHex ?? livery.stripeColorHex,
    registrationNumber: saved?.registrationNumber || livery.defaultReg,
    upholsteryId: saved?.upholsteryId || UPHOLSTERY_STYLES[0].id,
    wheelStyleId: saved?.wheelStyleId || WHEEL_STYLES[0].id,
    headlightStyleId:
      saved?.headlightStyleId === 'halogen' ||
      saved?.headlightStyleId === 'xenon' ||
      saved?.headlightStyleId === 'amber_drl'
        ? saved.headlightStyleId
        : HEADLIGHT_STYLES[0].id,
    mirrorStyleId:
      saved?.mirrorStyleId === 'tnstc_black' ||
      saved?.mirrorStyleId === 'highway_chrome' ||
      saved?.mirrorStyleId === 'champagne_exec'
        ? saved.mirrorStyleId
        : MIRROR_STYLES[0].id,
    tyreStyleId:
      saved?.tyreStyleId === 'std_highway' ||
      saved?.tyreStyleId === 'gold_ring' ||
      saved?.tyreStyleId === 'whitewall_classic'
        ? saved.tyreStyleId
        : TYRE_STYLES[0].id,
    dashAccessoryId:
      saved?.dashAccessoryId === 'none' ||
      saved?.dashAccessoryId === 'brass_idol' ||
      saved?.dashAccessoryId === 'jasmine_garland' ||
      saved?.dashAccessoryId === 'digital_clock'
        ? saved.dashAccessoryId
        : DASH_ACCESSORIES[0].id,
  };
}

export function getPaintSwatchHex(bodyColorHex: number): string {
  const found = PAINT_PALETTE.find((p) => p.bodyHex === bodyColorHex);
  return found ? found.hex : '#059669';
}

export function getEffectiveRealism(settings?: Partial<GameSettings>): {
  preset: RealismPreset;
  config: RealismSettings;
} {
  const presetRaw = settings?.realismPreset;
  const preset: RealismPreset =
    presetRaw === 'arcade' || presetRaw === 'standard' || presetRaw === 'simulation'
      ? presetRaw
      : 'standard';
  const base = REALISM_PRESET_CONFIGS[preset];
  const raw = settings?.realism;
  return {
    preset,
    config: {
      stallSimulation: typeof raw?.stallSimulation === 'boolean' ? raw.stallSimulation : base.stallSimulation,
      brakeFadeEnabled: typeof raw?.brakeFadeEnabled === 'boolean' ? raw.brakeFadeEnabled : base.brakeFadeEnabled,
      fuelBurnRate:
        raw?.fuelBurnRate === 'low' || raw?.fuelBurnRate === 'normal' || raw?.fuelBurnRate === 'realistic'
          ? raw.fuelBurnRate
          : base.fuelBurnRate,
      damageMultiplier:
        raw?.damageMultiplier === 'low' || raw?.damageMultiplier === 'normal' || raw?.damageMultiplier === 'realistic'
          ? raw.damageMultiplier
          : base.damageMultiplier,
      roadSurfacePhysics:
        typeof raw?.roadSurfacePhysics === 'boolean' ? raw.roadSurfacePhysics : base.roadSurfacePhysics,
      weatherFrequency:
        raw?.weatherFrequency === 'calm' || raw?.weatherFrequency === 'dynamic' || raw?.weatherFrequency === 'frequent'
          ? raw.weatherFrequency
          : base.weatherFrequency,
      dayNightCycleSpeed:
        raw?.dayNightCycleSpeed === 'static' ||
        raw?.dayNightCycleSpeed === 'slow' ||
        raw?.dayNightCycleSpeed === 'normal' ||
        raw?.dayNightCycleSpeed === 'fast'
          ? raw.dayNightCycleSpeed
          : base.dayNightCycleSpeed,
      soundQuality:
        raw?.soundQuality === 'standard' || raw?.soundQuality === 'enhanced'
          ? raw.soundQuality
          : base.soundQuality,
    },
  };
}

export function getEffectiveGraphics(settings?: Partial<GameSettings>): AdvancedGraphicsSettings {
  const tier: GraphicsQuality =
    settings?.graphicsQuality === 'low' ||
    settings?.graphicsQuality === 'medium' ||
    settings?.graphicsQuality === 'high' ||
    settings?.graphicsQuality === 'ultra'
      ? settings.graphicsQuality
      : 'medium';
  const base = GRAPHICS_PRESET_CONFIGS[tier];
  const raw = settings?.advancedGraphics;
  if (!raw) return { ...base };
  return {
    textureQuality:
      raw.textureQuality === 'low' ||
      raw.textureQuality === 'medium' ||
      raw.textureQuality === 'high' ||
      raw.textureQuality === 'ultra'
        ? raw.textureQuality
        : base.textureQuality,
    shadowQuality:
      raw.shadowQuality === 'off' ||
      raw.shadowQuality === 'low' ||
      raw.shadowQuality === 'medium' ||
      raw.shadowQuality === 'high'
        ? raw.shadowQuality
        : base.shadowQuality,
    reflectionQuality:
      raw.reflectionQuality === 'off' || raw.reflectionQuality === 'low' || raw.reflectionQuality === 'high'
        ? raw.reflectionQuality
        : base.reflectionQuality,
    antiAliasing: typeof raw.antiAliasing === 'boolean' ? raw.antiAliasing : base.antiAliasing,
    drawDistance:
      raw.drawDistance === 'near' ||
      raw.drawDistance === 'medium' ||
      raw.drawDistance === 'far' ||
      raw.drawDistance === 'ultra'
        ? raw.drawDistance
        : base.drawDistance,
    vehicleDetail:
      raw.vehicleDetail === 'low' || raw.vehicleDetail === 'medium' || raw.vehicleDetail === 'high'
        ? raw.vehicleDetail
        : base.vehicleDetail,
    buildingDetail:
      raw.buildingDetail === 'low' || raw.buildingDetail === 'medium' || raw.buildingDetail === 'high'
        ? raw.buildingDetail
        : base.buildingDetail,
    particleEffects: typeof raw.particleEffects === 'boolean' ? raw.particleEffects : base.particleEffects,
    weatherEffects: typeof raw.weatherEffects === 'boolean' ? raw.weatherEffects : base.weatherEffects,
    renderScale: clampNum(raw.renderScale, 0.75, 1.25, base.renderScale),
    cinematicCrashCam: typeof raw.cinematicCrashCam === 'boolean' ? raw.cinematicCrashCam : base.cinematicCrashCam,
  };
}

export function computeOverallCondition(c: Omit<VehicleConditionState, 'overall'> | VehicleConditionState): number {
  const weighted =
    c.engine * 0.16 +
    c.radiator * 0.08 +
    c.brakes * 0.14 +
    c.steering * 0.11 +
    c.suspension * 0.1 +
    c.tyres * 0.1 +
    c.transmission * 0.09 +
    c.body * 0.1 +
    c.glass * 0.05 +
    c.lights * 0.04 +
    c.doors * 0.03;
  return Math.max(10, Math.min(100, Math.round(weighted)));
}

export function sanitizeVehicleCondition(
  raw: Partial<VehicleConditionState> | undefined,
  fallbackHealthPct: number = 100
): VehicleConditionState {
  const base = createDefaultVehicleCondition(fallbackHealthPct);
  if (!raw || typeof raw !== 'object') return base;
  const zRaw = (raw.zones || {}) as Partial<VehicleDamageZones>;
  const next: VehicleConditionState = {
    overall: base.overall,
    body: clampNum(raw.body, 10, 100, base.body),
    glass: clampNum(raw.glass, 10, 100, base.glass),
    lights: clampNum(raw.lights, 10, 100, base.lights),
    engine: clampNum(raw.engine, 10, 100, base.engine),
    radiator: clampNum(raw.radiator, 10, 100, base.radiator),
    brakes: clampNum(raw.brakes, 10, 100, base.brakes),
    steering: clampNum(raw.steering, 10, 100, base.steering),
    suspension: clampNum(raw.suspension, 10, 100, base.suspension),
    tyres: clampNum(raw.tyres, 10, 100, base.tyres),
    transmission: clampNum(raw.transmission, 10, 100, base.transmission),
    doors: clampNum(raw.doors, 10, 100, base.doors),
    zones: {
      bumperFrontDent: clampNum(zRaw.bumperFrontDent, 0, 1, base.zones.bumperFrontDent),
      bumperRearDent: clampNum(zRaw.bumperRearDent, 0, 1, base.zones.bumperRearDent),
      grilleDamaged: clampNum(zRaw.grilleDamaged, 0, 1, base.zones.grilleDamaged),
      leftBodyDent: clampNum(zRaw.leftBodyDent, 0, 1, base.zones.leftBodyDent),
      rightBodyDent: clampNum(zRaw.rightBodyDent, 0, 1, base.zones.rightBodyDent),
      windshieldCracks: Math.round(clampNum(zRaw.windshieldCracks, 0, 3, base.zones.windshieldCracks)),
      leftWindowCracked: Boolean(zRaw.leftWindowCracked),
      rightWindowCracked: Boolean(zRaw.rightWindowCracked),
      wheelDamage: clampNum(zRaw.wheelDamage, 0, 1, base.zones.wheelDamage),
      leftHeadlightBroken: Boolean(zRaw.leftHeadlightBroken),
      rightHeadlightBroken: Boolean(zRaw.rightHeadlightBroken),
      leftTaillightBroken: Boolean(zRaw.leftTaillightBroken),
      rightTaillightBroken: Boolean(zRaw.rightTaillightBroken),
      leftIndicatorBroken: Boolean(zRaw.leftIndicatorBroken),
      rightIndicatorBroken: Boolean(zRaw.rightIndicatorBroken),
      leftMirrorDamaged: Boolean(zRaw.leftMirrorDamaged),
      rightMirrorDamaged: Boolean(zRaw.rightMirrorDamaged),
      doorJammed: Boolean(zRaw.doorJammed),
    },
  };
  next.overall = computeOverallCondition(next);
  return next;
}

function cloneDefaultProgress(): PlayerProgress {
  return {
    ...DEFAULT_PROGRESS,
    ownedBusIds: [...DEFAULT_PROGRESS.ownedBusIds],
    ownedUpgrades: [...DEFAULT_PROGRESS.ownedUpgrades],
    equippedUpgrades: [...DEFAULT_PROGRESS.equippedUpgrades],
    busCustomizations: {},
    vehicleCondition: createDefaultVehicleCondition(100),
    crashHistory: [],
    driverStats: { ...DEFAULT_PROGRESS.driverStats! },
    unlockedAchievements: [...DEFAULT_PROGRESS.unlockedAchievements],
    tripLogs: [],
    dailyMissions: syncDailyMissionsState(undefined, getLocalDateKey()),
    settings: {
      ...DEFAULT_SETTINGS,
      realism: { ...REALISM_PRESET_CONFIGS.standard },
      advancedGraphics: { ...GRAPHICS_PRESET_CONFIGS.medium },
    },
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
}

export function hasStoredPrimaryProgress(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && typeof parsed === 'object');
  } catch {
    return false;
  }
}

export function sanitizeLoadedProgress(rawInput: unknown): PlayerProgress {
  const defaults = cloneDefaultProgress();
  try {
    if (!rawInput || typeof rawInput !== 'object') {
      return defaults;
    }
    const parsed = rawInput as Partial<PlayerProgress>;

    const validLiveryIds = new Set(BUS_LIVERIES.map((b) => b.id));
    const ownedBusIdsRaw = Array.isArray(parsed.ownedBusIds)
      ? parsed.ownedBusIds.filter((id): id is string => typeof id === 'string' && validLiveryIds.has(id))
      : [];
    const ownedBusIds = ownedBusIdsRaw.length > 0 ? Array.from(new Set(ownedBusIdsRaw)) : [...defaults.ownedBusIds];
    const selectedBusId =
      typeof parsed.selectedBusId === 'string' && ownedBusIds.includes(parsed.selectedBusId)
        ? parsed.selectedBusId
        : ownedBusIds[0];

    const rawSettings = (parsed.settings || {}) as Partial<GameSettings>;
    const defCamNum = clampNum(rawSettings.defaultCamera, 0, 7, DEFAULT_SETTINGS.defaultCamera);
    const validTimes = new Set<string>(TIME_OF_DAY_PRESETS.map((t) => t.id));
    const preferredTimeOfDay: TimeOfDayId =
      typeof rawSettings.preferredTimeOfDay === 'string' && validTimes.has(rawSettings.preferredTimeOfDay)
        ? (rawSettings.preferredTimeOfDay as TimeOfDayId)
        : DEFAULT_SETTINGS.preferredTimeOfDay;
    const effectiveRealism = getEffectiveRealism(rawSettings);
    const effectiveGraphics = getEffectiveGraphics(rawSettings);

    const legacyHealth = clampNum(parsed.vehicleHealthPct, 10, 100, defaults.vehicleHealthPct);
    const vehicleCondition = sanitizeVehicleCondition(parsed.vehicleCondition, legacyHealth);
    const crashHistory = Array.isArray(parsed.crashHistory) ? parsed.crashHistory.slice(0, 20) : [];
    const rawDriverStats = parsed.driverStats;
    const driverStats: DriverCareerStats = {
      totalCrashes: clampNum(rawDriverStats?.totalCrashes, 0, 100_000, defaults.driverStats!.totalCrashes),
      cleanTrips: clampNum(rawDriverStats?.cleanTrips, 0, 100_000, defaults.driverStats!.cleanTrips),
      safetyScore: clampNum(rawDriverStats?.safetyScore, 0, 100, defaults.driverStats!.safetyScore),
    };

    const validRouteIds = new Set(ROUTES.map((r) => r.id));
    const lastRouteId =
      typeof parsed.lastRouteId === 'string' && validRouteIds.has(parsed.lastRouteId)
        ? parsed.lastRouteId
        : undefined;
    const lastGameMode: GameMode | undefined =
      parsed.lastGameMode === 'free' || parsed.lastGameMode === 'career'
        ? parsed.lastGameMode
        : undefined;
    const language: AppLanguage =
      rawSettings.language === 'ta_en' || rawSettings.language === 'en'
        ? rawSettings.language
        : 'en';
    const hudLayout: HudLayoutMode =
      rawSettings.hudLayout === 'compact' ||
      rawSettings.hudLayout === 'wide' ||
      rawSettings.hudLayout === 'standard'
        ? rawSettings.hudLayout
        : 'standard';
    const cockpitHudMode: CockpitHudMode =
      rawSettings.cockpitHudMode === 'driving_assistance' ||
      rawSettings.cockpitHudMode === 'full_cockpit'
        ? rawSettings.cockpitHudMode
        : 'full_cockpit';
    const orientationPreference: OrientationPreference =
      rawSettings.orientationPreference === 'auto' ||
      rawSettings.orientationPreference === 'landscape' ||
      rawSettings.orientationPreference === 'portrait'
        ? rawSettings.orientationPreference
        : 'auto';

    return {
      ...defaults,
      ...parsed,
      money: clampNum(parsed.money, 0, 100_000_000, defaults.money),
      xp: clampNum(parsed.xp, 0, 10_000_000, defaults.xp),
      dirtinessPct: clampNum(parsed.dirtinessPct, 0, 100, defaults.dirtinessPct),
      vehicleHealthPct: parsed.vehicleCondition ? vehicleCondition.overall : legacyHealth,
      vehicleCondition,
      crashHistory,
      driverStats,
      ownedBusIds,
      selectedBusId,
      lastRouteId,
      lastGameMode,
      ownedUpgrades: Array.isArray(parsed.ownedUpgrades) ? [...parsed.ownedUpgrades] : [],
      equippedUpgrades: Array.isArray(parsed.equippedUpgrades) ? [...parsed.equippedUpgrades] : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? [...parsed.unlockedAchievements] : [],
      tripLogs: Array.isArray(parsed.tripLogs) ? [...parsed.tripLogs] : [],
      dailyMissions: syncDailyMissionsState(parsed.dailyMissions, getLocalDateKey()),
      busCustomizations:
        parsed.busCustomizations && typeof parsed.busCustomizations === 'object'
          ? { ...parsed.busCustomizations }
          : {},
      depotAssignments: (() => {
        const clean: Record<string, string> = {};
        const rawAssign = parsed.depotAssignments;
        if (rawAssign && typeof rawAssign === 'object') {
          for (const [bId, rId] of Object.entries(rawAssign)) {
            if (validLiveryIds.has(bId) && typeof rId === 'string' && validRouteIds.has(rId)) {
              clean[bId] = rId;
            }
          }
        }
        return clean;
      })(),
      settings: {
        ...DEFAULT_SETTINGS,
        ...rawSettings,
        preferredTimeOfDay,
        masterVolume: clampNum(rawSettings.masterVolume, 0, 100, DEFAULT_SETTINGS.masterVolume),
        musicVolume: clampNum(rawSettings.musicVolume, 0, 100, DEFAULT_SETTINGS.musicVolume),
        steeringSensitivity: clampNum(rawSettings.steeringSensitivity, 0.4, 2.0, DEFAULT_SETTINGS.steeringSensitivity),
        cameraSensitivity: clampNum(rawSettings.cameraSensitivity, 0.4, 2.0, DEFAULT_SETTINGS.cameraSensitivity),
        hudOpacity: clampNum(rawSettings.hudOpacity, 0.5, 1.0, DEFAULT_SETTINGS.hudOpacity),
        hudScale: clampNum(rawSettings.hudScale, 0.85, 1.15, 1.0),
        steeringWheelSize: clampNum(rawSettings.steeringWheelSize, 0.75, 1.25, 1.0),
        steeringWheelOffsetX: clampNum(rawSettings.steeringWheelOffsetX, -24, 48, 0),
        steeringWheelOffsetY: clampNum(rawSettings.steeringWheelOffsetY, -16, 64, 0),
        cockpitCamHeight: clampNum(rawSettings.cockpitCamHeight, -0.12, 0.16, 0),
        cockpitCamDistance: clampNum(rawSettings.cockpitCamDistance, -0.14, 0.14, 0),
        cockpitFov: clampNum(rawSettings.cockpitFov, 58, 84, 72),
        hudLayout,
        cockpitHudMode,
        orientationPreference,
        language,
        defaultCamera: Math.round(defCamNum) as GameSettings['defaultCamera'],
        realismPreset: effectiveRealism.preset,
        realism: effectiveRealism.config,
        advancedGraphics: effectiveGraphics,
        hudEditor: sanitizeHudEditorConfig(rawSettings.hudEditor),
      },
    };
  } catch {
    return defaults;
  }
}

export function resetHudLayoutOnly(progress: PlayerProgress): PlayerProgress {
  return {
    ...progress,
    settings: {
      ...progress.settings,
      hudOpacity: DEFAULT_SETTINGS.hudOpacity,
      hudScale: DEFAULT_SETTINGS.hudScale,
      hudLayout: DEFAULT_SETTINGS.hudLayout,
      steeringWheelSize: DEFAULT_SETTINGS.steeringWheelSize,
      steeringWheelOffsetX: 0,
      steeringWheelOffsetY: 0,
      hudEditor: sanitizeHudEditorConfig(DEFAULT_HUD_EDITOR_CONFIG),
    },
  };
}

export function loadPlayerProgress(): PlayerProgress {
  const defaults = cloneDefaultProgress();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaults;
    }
    let parsed: Partial<PlayerProgress> | null = null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const candidate = JSON.parse(raw);
        if (candidate && typeof candidate === 'object') {
          parsed = candidate as Partial<PlayerProgress>;
        }
      } catch {
        parsed = null;
      }
    }

    // Fallback to local backup snapshot if primary key was evicted or corrupted
    if (!parsed) {
      const backupRaw = window.localStorage.getItem(PROGRESS_BACKUP_KEY);
      if (backupRaw) {
        try {
          const backupParsed = JSON.parse(backupRaw) as { progress?: unknown };
          if (backupParsed?.progress && typeof backupParsed.progress === 'object') {
            parsed = backupParsed.progress as Partial<PlayerProgress>;
          }
        } catch {
          parsed = null;
        }
      }
    }

    if (!parsed) return defaults;

    // Non-destructive snapshot before migrating legacy saves that lack realism schema
    if (!window.localStorage.getItem(PROGRESS_BACKUP_KEY)) {
      backupProgressSnapshotSync(parsed as PlayerProgress, 2);
    }

    return sanitizeLoadedProgress(parsed);
  } catch {
    return defaults;
  }
}

export function detectRecommendedQuality(): GraphicsQuality {
  if (typeof navigator === 'undefined') return 'medium';
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  const mem =
    typeof (navigator as { deviceMemory?: number }).deviceMemory === 'number'
      ? (navigator as { deviceMemory?: number }).deviceMemory!
      : 4;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  if (cores <= 2 || mem <= 2) return 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  if (cores >= 8 && mem >= 8 && dpr <= 2.5) return 'ultra';
  return 'high';
}

export function savePlayerProgress(progress: PlayerProgress): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
      backupProgressSnapshotSync(progress, 3);
    }
    void saveProgressToIndexedDB(progress);
  } catch {
    // Ignore storage quota errors in sandboxed frames
  }
}

export function calculateRepairCost(healthPct: number): number {
  const missing = Math.max(0, 100 - Math.min(100, Math.round(healthPct)));
  if (missing <= 1) return 0;
  return Math.max(35, Math.min(240, Math.round(missing * 2.2)));
}

export function calculateSelectiveRepairCost(
  condition: VehicleConditionState,
  serviceId: RepairServiceId
): number {
  const def = REPAIR_SERVICES.find((s) => s.id === serviceId);
  if (!def) return 0;

  let deficit = 0;
  switch (serviceId) {
    case 'quick_repair': {
      const minSub = Math.min(
        condition.engine,
        condition.brakes,
        condition.radiator,
        condition.steering,
        condition.suspension,
        condition.tyres,
        condition.body
      );
      deficit = minSub >= 75 ? 0 : Math.max(12, 75 - minSub);
      break;
    }
    case 'full_body': {
      const hasVisual =
        condition.zones.bumperFrontDent > 0.02 ||
        condition.zones.bumperRearDent > 0.02 ||
        condition.zones.leftBodyDent > 0.02 ||
        condition.zones.rightBodyDent > 0.02 ||
        condition.zones.windshieldCracks > 0 ||
        condition.zones.leftWindowCracked ||
        condition.zones.rightWindowCracked ||
        condition.zones.wheelDamage > 0.05 ||
        condition.zones.leftHeadlightBroken ||
        condition.zones.rightHeadlightBroken ||
        condition.zones.leftIndicatorBroken ||
        condition.zones.rightIndicatorBroken ||
        condition.zones.leftMirrorDamaged ||
        condition.zones.rightMirrorDamaged ||
        condition.zones.doorJammed;
      deficit = Math.max(hasVisual ? 15 : 0, 100 - condition.overall);
      break;
    }
    case 'engine':
      deficit = Math.max(100 - condition.engine, 100 - condition.transmission);
      break;
    case 'radiator':
      deficit = Math.max(100 - condition.radiator, Math.round(condition.zones.grilleDamaged * 45));
      break;
    case 'brakes':
      deficit = 100 - condition.brakes;
      break;
    case 'suspension':
      deficit = Math.max(100 - condition.suspension, 100 - condition.steering);
      break;
    case 'tyres':
      deficit = Math.max(100 - condition.tyres, Math.round(condition.zones.wheelDamage * 65));
      break;
    case 'windshield':
      deficit = Math.max(
        100 - condition.glass,
        100 - condition.doors,
        condition.zones.windshieldCracks * 28,
        condition.zones.leftWindowCracked || condition.zones.rightWindowCracked ? 25 : 0,
        condition.zones.doorJammed ? 35 : 0
      );
      break;
    case 'headlights':
      deficit = Math.max(
        100 - condition.lights,
        (condition.zones.leftHeadlightBroken ? 35 : 0) +
          (condition.zones.rightHeadlightBroken ? 35 : 0) +
          (condition.zones.leftTaillightBroken ? 20 : 0) +
          (condition.zones.rightTaillightBroken ? 20 : 0) +
          (condition.zones.leftIndicatorBroken ? 18 : 0) +
          (condition.zones.rightIndicatorBroken ? 18 : 0)
      );
      break;
    case 'mirrors':
      deficit = Math.max(
        100 - condition.body,
        condition.zones.leftMirrorDamaged || condition.zones.rightMirrorDamaged ? 30 : 0
      );
      break;
  }

  if (deficit <= 1.5) return 0;
  return Math.max(25, Math.min(340, Math.round((def.baseCost * Math.max(20, deficit)) / 65)));
}

export function applySelectiveRepair(
  condition: VehicleConditionState,
  serviceId: RepairServiceId
): VehicleConditionState {
  const next = sanitizeVehicleCondition(condition, condition.overall);
  const z = next.zones;

  switch (serviceId) {
    case 'quick_repair': {
      const floor = 78;
      next.engine = Math.max(next.engine, floor);
      next.radiator = Math.max(next.radiator, floor);
      next.brakes = Math.max(next.brakes, floor);
      next.steering = Math.max(next.steering, floor);
      next.suspension = Math.max(next.suspension, floor);
      next.tyres = Math.max(next.tyres, floor);
      next.transmission = Math.max(next.transmission, floor);
      next.body = Math.max(next.body, 72);
      next.doors = Math.max(next.doors, 80);
      z.doorJammed = false;
      z.wheelDamage = Math.min(z.wheelDamage, 0.2);
      break;
    }
    case 'full_body':
      return createDefaultVehicleCondition(100);
    case 'engine':
      next.engine = 100;
      next.transmission = 100;
      break;
    case 'radiator':
      next.radiator = 100;
      z.grilleDamaged = 0;
      break;
    case 'brakes':
      next.brakes = 100;
      break;
    case 'suspension':
      next.suspension = 100;
      next.steering = 100;
      break;
    case 'tyres':
      next.tyres = 100;
      z.wheelDamage = 0;
      break;
    case 'windshield':
      next.glass = 100;
      next.doors = 100;
      z.windshieldCracks = 0;
      z.leftWindowCracked = false;
      z.rightWindowCracked = false;
      z.doorJammed = false;
      break;
    case 'headlights':
      next.lights = 100;
      z.leftHeadlightBroken = false;
      z.rightHeadlightBroken = false;
      z.leftTaillightBroken = false;
      z.rightTaillightBroken = false;
      z.leftIndicatorBroken = false;
      z.rightIndicatorBroken = false;
      break;
    case 'mirrors':
      next.body = Math.max(next.body, 96);
      z.leftMirrorDamaged = false;
      z.rightMirrorDamaged = false;
      z.leftBodyDent = Math.min(z.leftBodyDent, 0.1);
      z.rightBodyDent = Math.min(z.rightBodyDent, 0.1);
      z.bumperFrontDent = Math.min(z.bumperFrontDent, 0.1);
      z.bumperRearDent = Math.min(z.bumperRearDent, 0.1);
      if (next.body >= 96) {
        z.leftBodyDent = 0;
        z.rightBodyDent = 0;
        z.bumperFrontDent = 0;
        z.bumperRearDent = 0;
      }
      break;
  }

  next.overall = computeOverallCondition(next);
  return next;
}

export function calculateWashCost(dirtinessPct: number): number {
  const dirt = Math.max(0, Math.min(100, Math.round(dirtinessPct)));
  if (dirt <= 2) return 0;
  return Math.max(25, Math.min(110, Math.round(dirt * 0.95)));
}

export function calculateRefuelEstimate(fuelPct: number, isNearPetrol: boolean): { liters: number; cost: number } {
  const missingPct = Math.max(0, 100 - Math.max(0, Math.min(100, fuelPct)));
  if (missingPct < 2) return { liters: 0, cost: 0 };
  const liters = Math.max(1, Math.round(missingPct * 3.2));
  const ratePerPct = isNearPetrol ? 1.45 : 2.25;
  const cost = Math.max(isNearPetrol ? 35 : 60, Math.round(missingPct * ratePerPct));
  return { liters, cost };
}

