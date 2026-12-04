export type EnvironmentZone = 'city' | 'highway' | 'hill' | 'village' | 'coastal';

export interface BusStop {
  id: string;
  nameEn: string;
  nameTa: string;
  city: string;
  x: number;
  z: number;
  radius: number;
  passengersWaiting: number;
  passengerGroup: 'Commuters' | 'Students' | 'Pilgrims' | 'Tourists';
  landmark: string;
  environment: EnvironmentZone;
  roadAxis: 'vertical' | 'horizontal' | 'curved';
  idealHeading: number;
  shelterOffsetX: number;
  shelterOffsetZ: number;
  shelterRotY: number;
  ticketRate: number;
  unlockLevel: number;
}

export interface RouteDefinition {
  id: string;
  code: string;
  titleEn: string;
  titleTa: string;
  description: string;
  stops: string[];
  targetSeconds: number;
  baseReward: number;
  color: string;
  unlockLevel: number;
}

export interface BusLivery {
  id: string;
  busClass: string;
  name: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bodyColorHex: number;
  stripeColorHex: number;
  roofColorHex: number;
  hornDefault: number;
  ledTamil: string;
  ledEnglish: string;
  isSleeper?: boolean;
  defaultReg: string;
}

export interface HornSoundOption {
  id: number;
  name: string;
  desc: string;
  shortcut: string;
}

export interface HighwayFacility {
  id: string;
  type: 'toll' | 'petrol' | 'rail_crossing' | 'bridge' | 'rest_stop' | 'police_check' | 'construction';
  name: string;
  x: number;
  z: number;
  axis: 'vertical' | 'horizontal';
  radius: number;
  fee?: number;
}

export interface CurvedRoadSegment {
  id: string;
  name: string;
  zone: EnvironmentZone;
  width: number;
  speedLimitKmh: number;
  fromAnchor: { x: number; z: number; axis: 'vertical' | 'horizontal' };
  toAnchor: { x: number; z: number; axis: 'vertical' | 'horizontal' };
  points: Array<{ x: number; z: number }>;
}

// Massive 60x Tamil Nadu Open-World Road Network (~74.4 km x 79.2 km playable world; 1 unit = 1m)
export const WORLD_SCALE = 60;

export const ROAD_NETWORK = {
  verticalX: [-28800, -14400, 0, 14400, 28800] as readonly number[],
  horizontalZ: [-31200, -15600, 0, 15600, 31200] as readonly number[],
  roadWidth: 20, // 20m divided 4-lane highways & city boulevards (kept 1x realistic width)
  medianWidth: 1.4,
  laneOffset: 5.2,
  innerLaneOffset: 2.6,
  uturnBaysVerticalZ: [
    -35400, -27500, -23400, -19300, -11900, -7800, -3500,
    4300, 8000, 12100, 19300, 23400, 27900, 35400,
  ] as readonly number[],
  uturnBaysHorizontalX: [
    -32600, -25200, -21600, -17800, -10800, -7200, -3600,
    3600, 7400, 11000, 18000, 21600, 25200, 33000,
  ] as readonly number[],
  minX: -37200,
  maxX: 37200,
  minZ: -39600,
  maxZ: 39600,
};

/**
 * Scenic curved mountain hairpin & coastal bypass routes connected directly into the trunk highway grid.
 */
export const CURVED_ROADS: CurvedRoadSegment[] = [
  {
    id: 'ghat_ooty_hairpins',
    name: 'Nilgiri 36-Hairpin Kallar–Ooty Ghat Road',
    zone: 'hill',
    width: 14,
    speedLimitKmh: 40,
    fromAnchor: { x: -14400, z: -15600, axis: 'horizontal' },
    toAnchor: { x: -28800, z: -31200, axis: 'vertical' },
    points: [
      { x: -14418, z: -15600 },
      { x: -18300, z: -17100 },
      { x: -17520, z: -20400 },
      { x: -21900, z: -21900 },
      { x: -20880, z: -25500 },
      { x: -25800, z: -26700 },
      { x: -24900, z: -29700 },
      { x: -28782, z: -31200 },
    ],
  },
  {
    id: 'ghat_valparai_hairpins',
    name: 'Aliyar – Valparai 40-Hairpin Estate Climb',
    zone: 'hill',
    width: 14,
    speedLimitKmh: 38,
    fromAnchor: { x: -28800, z: 15600, axis: 'vertical' },
    toAnchor: { x: -28800, z: 31200, axis: 'horizontal' },
    points: [
      { x: -28818, z: 15620 },
      { x: -33300, z: 18600 },
      { x: -30720, z: 21300 },
      { x: -34500, z: 23880 },
      { x: -31320, z: 26700 },
      { x: -33900, z: 29520 },
      { x: -28818, z: 31200 },
    ],
  },
  {
    id: 'ghat_kodaikanal_climb',
    name: 'Palani – Kodaikanal Silver Cascade Ghat',
    zone: 'hill',
    width: 14,
    speedLimitKmh: 42,
    fromAnchor: { x: -14400, z: 15600, axis: 'horizontal' },
    toAnchor: { x: 0, z: 15600, axis: 'vertical' },
    points: [
      { x: -14382, z: 15600 },
      { x: -10500, z: 19080 },
      { x: -6900, z: 17520 },
      { x: -4200, z: 19920 },
      { x: -18, z: 15620 },
    ],
  },
];

/**
 * Multi-biome continuous Tamil Nadu terrain elevation function (60x scale with smooth 1-3% grades):
 * - Nilgiri & Ooty plateau (NW) up to ~95m
 * - Valparai / Anaimalai Western Ghats ridge (SW-West) up to ~80m
 * - Kodaikanal / Palani hills plateau (South-Central West) up to ~70m
 * - Rolling Kongu plains and coastal flats near Chennai / Rameswaram / Kanyakumari
 */
export function getTerrainHeight(x: number, z: number): number {
  const smoothstep = (edge0: number, edge1: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  const sx = x / WORLD_SCALE;
  const sz = z / WORLD_SCALE;

  // 1. Nilgiri Hills (Ooty / Coonoor NW region)
  const nilX = smoothstep(-220, -455, sx);
  const nilZ = smoothstep(-220, -485, sz);
  const nilgiriLift = nilX * nilZ * 95.0;

  // 2. Valparai / Anaimalai Western Ghats (SW-West edge)
  const valX = smoothstep(-420, -565, sx);
  const valZ = smoothstep(230, 380, sz) * (1 - smoothstep(465, 585, sz));
  const valparaiLift = valX * valZ * 80.0;

  // 3. Kodaikanal / Palani Hills plateau
  const kodX = smoothstep(-220, -145, sx) * (1 - smoothstep(-50, 20, sx));
  const kodZ = smoothstep(235, 315, sz) * (1 - smoothstep(370, 460, sz));
  const kodaiLift = kodX * kodZ * 70.0;

  // 4. Subtle undulating countryside swells outside trunk road medians
  const undulation =
    Math.sin(x * 0.0022) * Math.cos(z * 0.0021) * 1.4 +
    Math.sin((x + z) * 0.0012) * 0.9;

  // Keep city intersections & main highways gently graded
  const nearMajorTrunk =
    ROAD_NETWORK.verticalX.some((vx) => Math.abs(x - vx) < 16) ||
    ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(z - hz) < 16);
  const swellFactor = nearMajorTrunk ? 0.16 : 1.0;

  return Math.max(0, nilgiriLift + valparaiLift + kodaiLift + Math.max(0, undulation * swellFactor));
}

export type RoadSurfaceType = 'smooth_asphalt' | 'rough_asphalt' | 'gravel' | 'pothole' | 'ghat_hill';

export interface RoadSurfaceInfo {
  type: RoadSurfaceType;
  label: string;
  gripMult: number;
  rollingDragMult: number;
  rumbleIntensity: number;
}

const SURFACE_PROFILES: Record<RoadSurfaceType, RoadSurfaceInfo> = {
  smooth_asphalt: {
    type: 'smooth_asphalt',
    label: 'NH Asphalt',
    gripMult: 1.0,
    rollingDragMult: 1.0,
    rumbleIntensity: 0.04,
  },
  rough_asphalt: {
    type: 'rough_asphalt',
    label: 'District Tarmac',
    gripMult: 0.94,
    rollingDragMult: 1.08,
    rumbleIntensity: 0.24,
  },
  gravel: {
    type: 'gravel',
    label: 'Gravel / Roadwork',
    gripMult: 0.78,
    rollingDragMult: 1.38,
    rumbleIntensity: 0.72,
  },
  pothole: {
    type: 'pothole',
    label: 'Broken Patch',
    gripMult: 0.84,
    rollingDragMult: 1.25,
    rumbleIntensity: 0.86,
  },
  ghat_hill: {
    type: 'ghat_hill',
    label: 'Ghat Granite',
    gripMult: 0.91,
    rollingDragMult: 1.12,
    rumbleIntensity: 0.28,
  },
};

const CONSTRUCTION_ZONES_FAST = [
  [-7200, -15600, 32],
  [14400, -4200, 32],
  [21000, 15600, 32],
] as const;

function isNearCurvedGhat(x: number, z: number): boolean {
  for (let i = 0; i < CURVED_ROADS.length; i++) {
    const seg = CURVED_ROADS[i];
    const pts = seg.points;
    const halfW = seg.width * 0.5 + 1.5;
    const halfWSq = halfW * halfW;
    for (let j = 0; j < pts.length - 1; j++) {
      const ax = pts[j].x;
      const az = pts[j].z;
      const bx = pts[j + 1].x;
      const bz = pts[j + 1].z;
      const abx = bx - ax;
      const abz = bz - az;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq));
      const dx = x - (ax + abx * t);
      const dz = z - (az + abz * t);
      if (dx * dx + dz * dz <= halfWSq) return true;
    }
  }
  return false;
}

export function getRoadSurfaceAt(x: number, z: number): RoadSurfaceInfo {
  for (let i = 0; i < CONSTRUCTION_ZONES_FAST.length; i++) {
    const [cx, cz, cr] = CONSTRUCTION_ZONES_FAST[i];
    if (Math.abs(x - cx) <= cr && Math.abs(z - cz) <= cr) {
      return SURFACE_PROFILES.gravel;
    }
  }

  let onTrunkRoad = false;
  for (let i = 0; i < ROAD_NETWORK.verticalX.length; i++) {
    if (Math.abs(x - ROAD_NETWORK.verticalX[i]) <= 9.8) {
      onTrunkRoad = true;
      break;
    }
  }
  if (!onTrunkRoad) {
    for (let i = 0; i < ROAD_NETWORK.horizontalZ.length; i++) {
      if (Math.abs(z - ROAD_NETWORK.horizontalZ[i]) <= 9.8) {
        onTrunkRoad = true;
        break;
      }
    }
  }

  const elev = getTerrainHeight(x, z);
  if (onTrunkRoad) {
    if (elev > 12) {
      return SURFACE_PROFILES.ghat_hill;
    }
    // Keep depot spawn and terminal corridors pristine smooth asphalt
    const nearSpawn = Math.abs(x + 14394.8) < 160 && Math.abs(z + 9900) < 160;
    if (!nearSpawn) {
      const patchWave = Math.abs(Math.sin(x * 0.017) * Math.cos(z * 0.019));
      if (patchWave > 0.972) {
        return SURFACE_PROFILES.pothole;
      }
      if (Math.abs(x) > 22000 || Math.abs(z) > 22000) {
        return SURFACE_PROFILES.rough_asphalt;
      }
    }
    return SURFACE_PROFILES.smooth_asphalt;
  }

  if (elev > 12 || isNearCurvedGhat(x, z)) {
    return SURFACE_PROFILES.ghat_hill;
  }
  return SURFACE_PROFILES.gravel;
}

export const TRAFFIC_RULES = {
  citySpeedLimitKmh: 60,
  highwaySpeedLimitKmh: 80,
  hillSpeedLimitKmh: 45,
  redLightFine: 60,
  collisionFine: 50,
  wrongWayFine: 35,
  safeStopBonus: 40,
  policeCheckFine: 100,
  policeCleanBonus: 50,
  repairCost: 150,
  washCost: 80,
  teaBreakCost: 40,
};

export const FM_RADIO_STATIONS = [
  { id: 0, name: 'FM Radio OFF', freq: '---', genre: 'Ambient Highway Only' },
  { id: 1, name: 'Kovai Melody FM', freq: '89.4', genre: 'Classic Western Ghats Acoustic' },
  { id: 2, name: 'Chennai Mass FM', freq: '93.5', genre: 'High-Energy Tamil Highway Beats' },
  { id: 3, name: 'Madurai Gold FM', freq: '98.3', genre: 'Twilight Retro Pad' },
] as const;

export const HORN_OPTIONS: HornSoundOption[] = [
  { id: 0, name: 'TNSTC Dual Air', desc: 'Classic Tamil Nadu twin brass trumpet', shortcut: '1' },
  { id: 1, name: 'Kovai DJ Melody', desc: 'Upbeat multi-note musical arpeggio', shortcut: '2' },
  { id: 2, name: 'SETC Express Horn', desc: 'Deep resonant highway air blast', shortcut: '3' },
  { id: 3, name: 'Madurai Mass Brass', desc: 'Festive high-energy chord fanfare', shortcut: '4' },
];

export const PAINT_PALETTE = [
  { id: 'tnstc_green', name: 'TNSTC Heritage Green', bodyHex: 0x059669, stripeHex: 0xfacc15, hex: '#059669' },
  { id: 'mofussil_blue', name: 'Mofussil Classic Blue', bodyHex: 0x0284c7, stripeHex: 0xf8fafc, hex: '#0284c7' },
  { id: 'setc_royal', name: 'SETC Royal Indigo', bodyHex: 0x1e3a8a, stripeHex: 0x38bdf8, hex: '#1e3a8a' },
  { id: 'express_crimson', name: 'Govt Express Crimson', bodyHex: 0xb91c1c, stripeHex: 0xfef08a, hex: '#b91c1c' },
  { id: 'marudham_amber', name: 'Nilgiri Gold & Navy', bodyHex: 0xd97706, stripeHex: 0x1e293b, hex: '#d97706' },
  { id: 'luxury_obsidian', name: 'Private Obsidian Black', bodyHex: 0x18181b, stripeHex: 0xf59e0b, hex: '#18181b' },
  { id: 'madurai_saffron', name: 'Temple Saffron Orange', bodyHex: 0xea580c, stripeHex: 0xffffff, hex: '#ea580c' },
  { id: 'coastal_teal', name: 'Kanyakumari Ocean Teal', bodyHex: 0x0f766e, stripeHex: 0xfde047, hex: '#0f766e' },
] as const;

export const UPHOLSTERY_STYLES = [
  { id: 'red_rexine', name: 'Classic TNSTC Red Rexine', hex: 0x991b1b, accent: '#dc2626' },
  { id: 'setc_blue', name: 'SETC Executive Navy Cloth', hex: 0x1e3a8a, accent: '#2563eb' },
  { id: 'luxury_cream', name: 'Private Cream Quilted Leather', hex: 0xd6c7b2, accent: '#d97706' },
] as const;

export const WHEEL_STYLES = [
  { id: 'steel', name: 'Heavy Steel Commercial', hex: 0x94a3b8 },
  { id: 'chrome', name: 'Mirror Chrome Highway', hex: 0xf8fafc },
  { id: 'gold', name: 'Brushed Gold Alloy', hex: 0xfacc15 },
] as const;

export const BUS_LIVERIES: BusLivery[] = [
  {
    id: 'tnstc_ordinary',
    busClass: 'TNSTC Ordinary',
    name: 'TNSTC Town Ordinary',
    tagline: 'தமிழ்நாடு அரசு போக்குவரத்துக் கழகம் • City Lifeline',
    primaryColor: '#059669',
    secondaryColor: '#facc15',
    accentColor: '#ffffff',
    bodyColorHex: 0x059669,
    stripeColorHex: 0xfacc15,
    roofColorHex: 0xf3f4f6,
    hornDefault: 0,
    ledTamil: 'காந்திபுரம் ➔ உக்கடம்',
    ledEnglish: 'COIMBATORE TOWN 3D',
    defaultReg: 'TN 38 N 1402',
  },
  {
    id: 'tnstc_mofussil',
    busClass: 'Mofussil Intercity',
    name: 'TNSTC District Mofussil',
    tagline: 'மாவட்ட புறநகர் • Reliable District Runner',
    primaryColor: '#0284c7',
    secondaryColor: '#f8fafc',
    accentColor: '#facc15',
    bodyColorHex: 0x0284c7,
    stripeColorHex: 0xf8fafc,
    roofColorHex: 0xffffff,
    hornDefault: 0,
    ledTamil: 'ஈரோடு ➔ திருப்பூர் ➔ சேலம்',
    ledEnglish: 'ERODE ➔ TIRUPPUR ➔ SALEM',
    defaultReg: 'TN 33 N 2819',
  },
  {
    id: 'tnstc_express',
    busClass: 'Govt Express',
    name: 'TNSTC Government Express',
    tagline: 'அரசு விரைவு பேருந்து • Limited Stop Fast Track',
    primaryColor: '#dc2626',
    secondaryColor: '#fef08a',
    accentColor: '#ffffff',
    bodyColorHex: 0xb91c1c,
    stripeColorHex: 0xfef08a,
    roofColorHex: 0xf8fafc,
    hornDefault: 2,
    ledTamil: 'மதுரை பெரியார் ➔ திருச்சி',
    ledEnglish: 'MADURAI ➔ TRICHY EXPRESS',
    defaultReg: 'TN 58 N 4092',
  },
  {
    id: 'tnstc_deluxe',
    busClass: 'TNSTC Deluxe',
    name: 'TNSTC Deluxe 2+2 Coach',
    tagline: 'டீலக்ஸ் பேருந்து • Cushioned Air Suspension',
    primaryColor: '#0f766e',
    secondaryColor: '#fbbf24',
    accentColor: '#ffffff',
    bodyColorHex: 0x0f766e,
    stripeColorHex: 0xfbbf24,
    roofColorHex: 0xf1f5f9,
    hornDefault: 1,
    ledTamil: 'ஊட்டி ➔ குன்னூர் ➔ மேட்டுப்பாளையம்',
    ledEnglish: 'OOTY ➔ COONOOR DELUXE',
    defaultReg: 'TN 43 N 0918',
  },
  {
    id: 'setc_ultra_deluxe',
    busClass: 'SETC Ultra Deluxe',
    name: 'SETC Ultra Deluxe Cruiser',
    tagline: 'அரசு விரைவு போக்குவரத்து (SETC) • State Highway King',
    primaryColor: '#1e3a8a',
    secondaryColor: '#38bdf8',
    accentColor: '#ffffff',
    bodyColorHex: 0x1e3a8a,
    stripeColorHex: 0x38bdf8,
    roofColorHex: 0xf8fafc,
    hornDefault: 2,
    ledTamil: 'சென்னை கோயம்பேடு ➔ மதுரை',
    ledEnglish: 'CHENNAI CMBT ➔ MADURAI',
    defaultReg: 'TN 01 AN 6621',
  },
  {
    id: 'setc_ac_sleeper',
    busClass: 'Sleeper Bus',
    name: 'SETC Classic AC Sleeper',
    tagline: 'குளிர்சாதன படுக்கை வசதி • Overnight Highway Cruiser',
    primaryColor: '#0f172a',
    secondaryColor: '#14b8a6',
    accentColor: '#f59e0b',
    bodyColorHex: 0x134e4a,
    stripeColorHex: 0xf59e0b,
    roofColorHex: 0xe2e8f0,
    hornDefault: 2,
    ledTamil: 'சென்னை ➔ கன்னியாகுமரி ஸ்லீப்பர்',
    ledEnglish: 'CHENNAI ➔ KANYAKUMARI SLEEPER',
    isSleeper: true,
    defaultReg: 'TN 01 AN 8845',
  },
  {
    id: 'private_semi_sleeper',
    busClass: 'Semi-Sleeper',
    name: 'Kovai Mass Semi-Sleeper',
    tagline: 'கோவை கெத்து • Private Express Highway Charger',
    primaryColor: '#ea580c',
    secondaryColor: '#18181b',
    accentColor: '#facc15',
    bodyColorHex: 0xea580c,
    stripeColorHex: 0x18181b,
    roofColorHex: 0xf8fafc,
    hornDefault: 3,
    ledTamil: 'பொள்ளாச்சி ➔ கோவை ➔ சேலம்',
    ledEnglish: 'POLLACHI ➔ KOVAI ➔ SALEM',
    isSleeper: true,
    defaultReg: 'TN 38 CQ 7777',
  },
  {
    id: 'private_luxury_volvo',
    busClass: 'Private Luxury',
    name: 'Kaveri Twin-Axle Luxury',
    tagline: 'சொகுசு பஸ் • Executive Panorama Touring Coach',
    primaryColor: '#27272a',
    secondaryColor: '#f59e0b',
    accentColor: '#ffffff',
    bodyColorHex: 0x18181b,
    stripeColorHex: 0xf59e0b,
    roofColorHex: 0x27272a,
    hornDefault: 3,
    ledTamil: 'சென்னை ➔ ராமேஸ்வரம் லக்ஸரி',
    ledEnglish: 'CHENNAI ➔ RAMESWARAM LUXURY',
    defaultReg: 'TN 09 DK 9999',
  },
];

export const HIGHWAY_FACILITIES: HighwayFacility[] = [
  // Signature Tamil Nadu Landmarks, Tolls, Bunks & Rest Plazas (60x Highway Network, 1x kerb offset)
  { id: 'toll_nh544', type: 'toll', name: 'Neelambur Fastag Toll Plaza', x: -14400, z: -7800, axis: 'vertical', radius: 16, fee: 35 },
  { id: 'toll_nh48', type: 'toll', name: 'Krishnagiri-Chennai Toll Gate', x: 21600, z: -31200, axis: 'horizontal', radius: 16, fee: 55 },
  { id: 'toll_nh44_south', type: 'toll', name: 'Kappalur Madurai FASTag Plaza', x: 0, z: 23400, axis: 'vertical', radius: 16, fee: 45 },
  { id: 'toll_salem_omallur', type: 'toll', name: 'Omallur Salem NH-44 FASTag', x: -14400, z: -21000, axis: 'vertical', radius: 16, fee: 40 },
  { id: 'toll_trichy_samayapuram', type: 'toll', name: 'Samayapuram Trichy FASTag', x: 14400, z: -19500, axis: 'vertical', radius: 16, fee: 45 },
  { id: 'toll_vikravandi', type: 'toll', name: 'Vikravandi GST Road Toll', x: 28800, z: -10200, axis: 'vertical', radius: 16, fee: 50 },
  { id: 'toll_nanguneri', type: 'toll', name: 'Nanguneri Southern FASTag', x: 0, z: 30000, axis: 'vertical', radius: 16, fee: 40 },

  // Petrol & Diesel Bunks spaced across every major highway leg (~12-18km apart)
  { id: 'petrol_kovai', type: 'petrol', name: 'Bharat Petroleum Kongu Bunk', x: -14386, z: -3600, axis: 'vertical', radius: 16 },
  { id: 'petrol_avinashi', type: 'petrol', name: 'IndianOil Avinashi Highway Bunk', x: -9200, z: -15614, axis: 'horizontal', radius: 16 },
  { id: 'petrol_trichy', type: 'petrol', name: 'IndianOil Kaveri Bunk', x: 14, z: -5100, axis: 'vertical', radius: 16 },
  { id: 'petrol_salem_west', type: 'petrol', name: 'HP Sankagiri Diesel Plaza', x: -7800, z: -31214, axis: 'horizontal', radius: 16 },
  { id: 'petrol_vellore', type: 'petrol', name: 'Bharat Petroleum Vellore Bunk', x: 11200, z: -31214, axis: 'horizontal', radius: 16 },
  { id: 'petrol_ulundurpet', type: 'petrol', name: 'IndianOil Ulundurpet Bunk', x: 28814, z: -4800, axis: 'vertical', radius: 16 },
  { id: 'petrol_perambalur', type: 'petrol', name: 'HP Perambalur Highway Bunk', x: 14414, z: 5400, axis: 'vertical', radius: 16 },
  { id: 'petrol_madurai', type: 'petrol', name: 'HP Highway Diesel Hub (Theni)', x: -14386, z: 25800, axis: 'vertical', radius: 16 },
  { id: 'petrol_dindigul_south', type: 'petrol', name: 'Bharat Petroleum Dindigul South', x: 14, z: 18600, axis: 'vertical', radius: 16 },
  { id: 'petrol_kovilpatti', type: 'petrol', name: 'IndianOil Kovilpatti Diesel Hub', x: 14, z: 22200, axis: 'vertical', radius: 16 },
  { id: 'petrol_mtp_foot', type: 'petrol', name: 'HP Kallar Foothills Diesel', x: -28786, z: -9000, axis: 'vertical', radius: 16 },
  { id: 'petrol_pollachi_south', type: 'petrol', name: 'Bharat Petroleum Pollachi South', x: -28786, z: 4200, axis: 'vertical', radius: 16 },
  { id: 'petrol_ramanathapuram', type: 'petrol', name: 'IndianOil Ramnad Coastal Bunk', x: 21500, z: 15614, axis: 'horizontal', radius: 16 },

  // Railway Crossings & Landmark Bridges
  { id: 'rail_central', type: 'rail_crossing', name: 'Southern Railway Crossing (Karur)', x: 7200, z: 0, axis: 'horizontal', radius: 14 },
  { id: 'rail_south', type: 'rail_crossing', name: 'Madurai–Tirunelveli Rail Gate', x: 14400, z: 23400, axis: 'vertical', radius: 14 },
  { id: 'rail_erode_west', type: 'rail_crossing', name: 'Erode–Gobichettipalayam Gate', x: -7200, z: 0, axis: 'horizontal', radius: 14 },
  { id: 'bridge_pamban', type: 'bridge', name: 'Pamban Sea Viaduct', x: 28800, z: 7800, axis: 'vertical', radius: 26 },
  { id: 'bridge_kaveri', type: 'bridge', name: 'Cauvery Heritage Bridge', x: 0, z: 0, axis: 'vertical', radius: 26 },
  { id: 'bridge_vaigai', type: 'bridge', name: 'Vaigai River Highway Bridge', x: 14400, z: 15600, axis: 'vertical', radius: 26 },

  // Highway Rest Plazas & Tea Stalls
  { id: 'rest_salem', type: 'rest_stop', name: 'A2B Highway Plaza & Tea Stall', x: -7200, z: -31208, axis: 'horizontal', radius: 18 },
  { id: 'rest_pollachi', type: 'rest_stop', name: 'Anaimalai Coconut Chai Stop', x: -21600, z: 15592, axis: 'horizontal', radius: 18 },
  { id: 'rest_chengalpattu', type: 'rest_stop', name: 'Saravana Bhavan GST Highway Plaza', x: 28808, z: -15600, axis: 'vertical', radius: 18 },
  { id: 'rest_namakkal', type: 'rest_stop', name: 'Namakkal Highway Chai Motel', x: 8, z: -21600, axis: 'vertical', radius: 18 },
  { id: 'rest_virudhunagar', type: 'rest_stop', name: 'Virudhunagar Parotta & Chai Plaza', x: 14408, z: 27000, axis: 'vertical', radius: 18 },
  { id: 'rest_vellakovil', type: 'rest_stop', name: 'Kangeyam Highway Tea Stall', x: -8, z: 3600, axis: 'vertical', radius: 18 },

  // Police Checkposts & Roadwork Zones
  { id: 'police_nh44', type: 'police_check', name: 'TN Traffic Police Highway Checkpost', x: -14400, z: 7800, axis: 'vertical', radius: 16 },
  { id: 'police_south', type: 'police_check', name: 'Tirunelveli Highway Patrol', x: 14400, z: 31200, axis: 'horizontal', radius: 16 },
  { id: 'police_north', type: 'police_check', name: 'Hosur–Krishnagiri Checkpost', x: 14400, z: -31200, axis: 'horizontal', radius: 16 },
  { id: 'const_central', type: 'construction', name: 'NH-44 Flyover Construction Zone (Slow)', x: -7200, z: -15600, axis: 'horizontal', radius: 18 },
  { id: 'const_trichy_bypass', type: 'construction', name: 'Trichy Ring Road Widening Zone', x: 14400, z: -4200, axis: 'vertical', radius: 18 },
  { id: 'const_madurai_east', type: 'construction', name: 'Madurai–Melur Highway Work', x: 21000, z: 15600, axis: 'horizontal', radius: 18 },
];

// All 23 Authentic Tamil Nadu Terminals across the 60x Open-World Network (strictly 1x LHT kerbside!)
export const BUS_STOPS: BusStop[] = [
  {
    id: 'stop_cbt_gandhipuram',
    city: 'Coimbatore',
    nameEn: 'Coimbatore — Gandhipuram',
    nameTa: 'கோயம்புத்தூர் — காந்திபுரம்',
    x: -14394.8,
    z: -9900,
    radius: 12,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Gandhipuram Central Bus Terminus',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: 0, // Southbound (+Z) on X=-14400
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 25,
    unlockLevel: 1,
  },
  {
    id: 'stop_cbt_ukkadam',
    city: 'Coimbatore',
    nameEn: 'Coimbatore — Ukkadam',
    nameTa: 'கோயம்புத்தூர் — உக்கடம்',
    x: -14394.8,
    z: 3900,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Ukkadam Lake & Town Terminal',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 25,
    unlockLevel: 1,
  },
  {
    id: 'stop_cbt_singanallur',
    city: 'Coimbatore',
    nameEn: 'Coimbatore — Singanallur',
    nameTa: 'கோயம்புத்தூர் — சிங்காநல்லூர்',
    x: -8400,
    z: -5.2,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Students',
    landmark: 'Singanallur Trichy Road Hub',
    environment: 'city',
    roadAxis: 'horizontal',
    idealHeading: Math.PI / 2, // Eastbound (+X) on Z=0
    shelterOffsetX: 0,
    shelterOffsetZ: -7.4,
    shelterRotY: 0,
    ticketRate: 28,
    unlockLevel: 1,
  },
  {
    id: 'stop_cbt_mtp',
    city: 'Mettupalayam',
    nameEn: 'Mettupalayam Foothills',
    nameTa: 'மேட்டுப்பாளையம் பேருந்து நிலையம்',
    x: -18900,
    z: -15605.2,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Tourists',
    landmark: 'Nilgiri Mountain Railway Foothill Gate',
    environment: 'highway',
    roadAxis: 'horizontal',
    idealHeading: Math.PI / 2,
    shelterOffsetX: 0,
    shelterOffsetZ: -7.4,
    shelterRotY: 0,
    ticketRate: 35,
    unlockLevel: 1,
  },
  {
    id: 'stop_coonoor',
    city: 'Coonoor',
    nameEn: 'Coonoor Tea Estates',
    nameTa: 'குன்னூர் மலைப்பாதை',
    x: -28805.2,
    z: -20700,
    radius: 12,
    passengersWaiting: 5,
    passengerGroup: 'Tourists',
    landmark: 'Sim’s Park & Nilgiri Tea Slopes',
    environment: 'hill',
    roadAxis: 'vertical',
    idealHeading: Math.PI, // Northbound (-Z) on X=-28800
    shelterOffsetX: -7.4,
    shelterOffsetZ: 0,
    shelterRotY: Math.PI / 2,
    ticketRate: 52,
    unlockLevel: 2,
  },
  {
    id: 'stop_ooty',
    city: 'Ooty',
    nameEn: 'Ooty (Udhagamandalam)',
    nameTa: 'ஊட்டி (உதகமண்டலம்)',
    x: -28794.8,
    z: -26700,
    radius: 12.5,
    passengersWaiting: 8,
    passengerGroup: 'Tourists',
    landmark: 'Queen of Hill Stations · Botanical Garden',
    environment: 'hill',
    roadAxis: 'vertical',
    idealHeading: 0, // Southbound (+Z) on X=-28800
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 62,
    unlockLevel: 2,
  },
  {
    id: 'stop_pollachi',
    city: 'Pollachi',
    nameEn: 'Pollachi Coconut Hub',
    nameTa: 'பொள்ளாச்சி பேருந்து நிலையம்',
    x: -28794.8,
    z: 10500,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Anaimalai Groves & Village Market',
    environment: 'village',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 38,
    unlockLevel: 1,
  },
  {
    id: 'stop_valparai',
    city: 'Valparai',
    nameEn: 'Valparai Tea Plateau',
    nameTa: 'வால்பாறை தேயிலை தோட்டம்',
    x: -33300,
    z: 31205.2,
    radius: 12.5,
    passengersWaiting: 6,
    passengerGroup: 'Tourists',
    landmark: '40-Hairpin Western Ghats Tea Estates',
    environment: 'hill',
    roadAxis: 'horizontal',
    idealHeading: -Math.PI / 2, // Westbound on Z=31200
    shelterOffsetX: 0,
    shelterOffsetZ: 7.4,
    shelterRotY: Math.PI,
    ticketRate: 65,
    unlockLevel: 2,
  },
  {
    id: 'stop_tiruppur',
    city: 'Tiruppur',
    nameEn: 'Tiruppur New Bus Stand',
    nameTa: 'திருப்பூர் புதிய பேருந்து நிலையம்',
    x: -4500,
    z: -15594.8,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Knitwear Capital Avinashi Highway',
    environment: 'city',
    roadAxis: 'horizontal',
    idealHeading: -Math.PI / 2, // Westbound (-X) on Z=-15600
    shelterOffsetX: 0,
    shelterOffsetZ: 7.4,
    shelterRotY: Math.PI,
    ticketRate: 36,
    unlockLevel: 1,
  },
  {
    id: 'stop_erode',
    city: 'Erode',
    nameEn: 'Erode Central Terminal',
    nameTa: 'ஈரோடு மத்திய பேருந்து நிலையம்',
    x: 5.2,
    z: -9900,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Students',
    landmark: 'Turmeric City & Bhavani Junction',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 44,
    unlockLevel: 1,
  },
  {
    id: 'stop_salem',
    city: 'Salem',
    nameEn: 'Salem — New Bus Stand',
    nameTa: 'சேலம் — புதிய பேருந்து நிலையம்',
    x: -14405.2,
    z: -25500,
    radius: 12.5,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Yercaud Foothills & NH-544 Hub',
    environment: 'highway',
    roadAxis: 'vertical',
    idealHeading: Math.PI, // Northbound (-Z) on X=-14400
    shelterOffsetX: -7.4,
    shelterOffsetZ: 0,
    shelterRotY: Math.PI / 2,
    ticketRate: 50,
    unlockLevel: 1,
  },
  {
    id: 'stop_trichy',
    city: 'Trichy',
    nameEn: 'Trichy — Central Bus Stand',
    nameTa: 'திருச்சி — மத்திய பேருந்து நிலையம்',
    x: 14405.2,
    z: -9900,
    radius: 12.5,
    passengersWaiting: 8,
    passengerGroup: 'Pilgrims',
    landmark: 'Rockfort Temple & Kaveri Basin',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 55,
    unlockLevel: 1,
  },
  {
    id: 'stop_palani',
    city: 'Palani',
    nameEn: 'Palani Hill Temple Stand',
    nameTa: 'பழனி அடிவாரம் பேருந்து நிலையம்',
    x: -14394.8,
    z: 11100,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Pilgrims',
    landmark: 'Murugan Hill Temple & Foothills',
    environment: 'village',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 46,
    unlockLevel: 1,
  },
  {
    id: 'stop_kodaikanal',
    city: 'Kodaikanal',
    nameEn: 'Kodaikanal Star Lake',
    nameTa: 'கொடைக்கானல் ஏரி நிலையம்',
    x: -6900,
    z: 17520,
    radius: 12.5,
    passengersWaiting: 6,
    passengerGroup: 'Tourists',
    landmark: 'Princess of Hill Stations · Coaker’s Walk',
    environment: 'hill',
    roadAxis: 'curved',
    idealHeading: Math.PI / 2,
    shelterOffsetX: 0,
    shelterOffsetZ: -7.4,
    shelterRotY: 0,
    ticketRate: 64,
    unlockLevel: 2,
  },
  {
    id: 'stop_dindigul',
    city: 'Dindigul',
    nameEn: 'Dindigul Lock & Biriyani Hub',
    nameTa: 'திண்டுக்கல் பேருந்து நிலையம்',
    x: 5.2,
    z: 6900,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Rock Fort & Highway Junction',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 52,
    unlockLevel: 1,
  },
  {
    id: 'stop_theni',
    city: 'Theni',
    nameEn: 'Theni Western Ghats Stand',
    nameTa: 'தேனி புதிய பேருந்து நிலையம்',
    x: -14394.8,
    z: 21900,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Commuters',
    landmark: 'Cardamom & Vaigai Dam Gateway',
    environment: 'village',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 50,
    unlockLevel: 2,
  },
  {
    id: 'stop_madurai_mat',
    city: 'Madurai',
    nameEn: 'Madurai — Mattuthavani',
    nameTa: 'மதுரை — மாட்டுத்தாவணி',
    x: 6900,
    z: 15594.8,
    radius: 12.5,
    passengersWaiting: 9,
    passengerGroup: 'Pilgrims',
    landmark: 'MGR Integrated Bus Terminus',
    environment: 'city',
    roadAxis: 'horizontal',
    idealHeading: Math.PI / 2, // Eastbound (+X) on Z=15600
    shelterOffsetX: 0,
    shelterOffsetZ: -7.4,
    shelterRotY: 0,
    ticketRate: 62,
    unlockLevel: 2,
  },
  {
    id: 'stop_madurai_per',
    city: 'Madurai',
    nameEn: 'Madurai — Periyar Bus Stand',
    nameTa: 'மதுரை — பெரியார் பேருந்து நிலையம்',
    x: 14394.8,
    z: 20100,
    radius: 12,
    passengersWaiting: 8,
    passengerGroup: 'Pilgrims',
    landmark: 'Meenakshi Amman Temple Old City Hub',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: Math.PI,
    shelterOffsetX: -7.4,
    shelterOffsetZ: 0,
    shelterRotY: Math.PI / 2,
    ticketRate: 64,
    unlockLevel: 2,
  },
  {
    id: 'stop_chennai_cmbt',
    city: 'Chennai',
    nameEn: 'Chennai — CMBT Koyambedu',
    nameTa: 'சென்னை — கோயம்பேடு (CMBT)',
    x: 28794.8,
    z: -26400,
    radius: 13,
    passengersWaiting: 10,
    passengerGroup: 'Commuters',
    landmark: 'Asia’s Largest Bus Terminus · Koyambedu',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: Math.PI,
    shelterOffsetX: -7.4,
    shelterOffsetZ: 0,
    shelterRotY: Math.PI / 2,
    ticketRate: 82,
    unlockLevel: 2,
  },
  {
    id: 'stop_chennai_tambaram',
    city: 'Chennai',
    nameEn: 'Chennai — Tambaram',
    nameTa: 'சென்னை — தாம்பரம்',
    x: 28805.2,
    z: -20100,
    radius: 12,
    passengersWaiting: 8,
    passengerGroup: 'Students',
    landmark: 'GST Road Southern Gateway',
    environment: 'highway',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 76,
    unlockLevel: 2,
  },
  {
    id: 'stop_rameswaram',
    city: 'Rameswaram',
    nameEn: 'Rameswaram Pamban Terminal',
    nameTa: 'ராமேஸ்வரம் பாம்பன் பாலம்',
    x: 28805.2,
    z: 11100,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Pilgrims',
    landmark: 'Pamban Sea Bridge & Ramanathaswamy Isle',
    environment: 'coastal',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 86,
    unlockLevel: 3,
  },
  {
    id: 'stop_tirunelveli',
    city: 'Tirunelveli',
    nameEn: 'Tirunelveli — Vannarpettai',
    nameTa: 'திருநெல்வேலி — வண்ணாரப்பேட்டை',
    x: 5.2,
    z: 27300,
    radius: 12,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Thamirabarani River & Halwa City Hub',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 74,
    unlockLevel: 3,
  },
  {
    id: 'stop_kanyakumari',
    city: 'Kanyakumari',
    nameEn: 'Kanyakumari Vivekananda Hub',
    nameTa: 'கன்னியாகுமரி முக்கடல் சங்கமம்',
    x: 9900,
    z: 31205.2,
    radius: 12.5,
    passengersWaiting: 8,
    passengerGroup: 'Tourists',
    landmark: 'Triveni Sangam Southern Tip of India',
    environment: 'coastal',
    roadAxis: 'horizontal',
    idealHeading: -Math.PI / 2,
    shelterOffsetX: 0,
    shelterOffsetZ: 7.4,
    shelterRotY: Math.PI,
    ticketRate: 92,
    unlockLevel: 3,
  },
];

export const ROUTES: RouteDefinition[] = [
  {
    id: 'route_3d_kovai',
    code: '3D',
    titleEn: 'Kongu Express: Gandhipuram ➔ Singanallur ➔ Tiruppur',
    titleTa: 'கொங்கு நகர்: காந்திபுரம் ➔ சிங்காநல்லூர் ➔ திருப்பூர்',
    description: 'Start at Gandhipuram Central, serve Ukkadam & Singanallur commuters, and cruise the Avinashi industrial corridor to Tiruppur.',
    stops: ['stop_cbt_gandhipuram', 'stop_cbt_ukkadam', 'stop_cbt_singanallur', 'stop_tiruppur'],
    targetSeconds: 2280,
    baseReward: 1850,
    color: '#10b981',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_salem',
    code: 'NH544',
    titleEn: 'Kongu Intercity: Coimbatore ➔ Tiruppur ➔ Salem',
    titleTa: 'கோவை ➔ திருப்பூர் ➔ சேலம் விரைவு',
    description: 'Fast 42 km Kongu corridor haul through Avinashi and Sankagiri diesel plazas into Salem New Bus Stand.',
    stops: ['stop_cbt_gandhipuram', 'stop_tiruppur', 'stop_salem'],
    targetSeconds: 2100,
    baseReward: 1950,
    color: '#06b6d4',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_trichy',
    code: 'KVR-T',
    titleEn: 'Cauvery Corridor: Coimbatore ➔ Erode ➔ Trichy',
    titleTa: 'கோவை ➔ ஈரோடு ➔ திருச்சி எக்ஸ்பிரஸ்',
    description: '55 km Mofussil service crossing Karur and the Cauvery Heritage Bridge to Trichy Central Bus Stand.',
    stops: ['stop_cbt_gandhipuram', 'stop_erode', 'stop_trichy'],
    targetSeconds: 2880,
    baseReward: 2600,
    color: '#0284c7',
    unlockLevel: 1,
  },
  {
    id: 'route_salem_trichy',
    code: '11M',
    titleEn: 'Delta Express: Tiruppur ➔ Erode ➔ Salem ➔ Trichy',
    titleTa: 'காவிரி எக்ஸ்பிரஸ்: திருப்பூர் ➔ ஈரோடு ➔ சேலம் ➔ திருச்சி',
    description: 'Long-distance TNSTC Mofussil service across 74 km of the Cauvery basin with petrol bunk stops and toll plazas.',
    stops: ['stop_tiruppur', 'stop_erode', 'stop_salem', 'stop_trichy'],
    targetSeconds: 3720,
    baseReward: 3400,
    color: '#0ea5e9',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_madurai',
    code: 'MDU-1',
    titleEn: 'Temple Highway: Coimbatore ➔ Palani ➔ Dindigul ➔ Madurai',
    titleTa: 'கோவை ➔ பழனி ➔ திண்டுக்கல் ➔ மதுரை',
    description: '64 km pilgrim and intercity run past Pollachi crossroads, Palani foothills, Dindigul, and Mattuthavani.',
    stops: ['stop_cbt_gandhipuram', 'stop_palani', 'stop_dindigul', 'stop_madurai_mat'],
    targetSeconds: 3360,
    baseReward: 3200,
    color: '#f97316',
    unlockLevel: 1,
  },
  {
    id: 'route_nilgiri_ghat',
    code: 'OOTY',
    titleEn: 'Nilgiri Hairpin Climber: Coimbatore ➔ MTP ➔ Coonoor ➔ Ooty',
    titleTa: 'நீலகிரி மலைப்பாதை: கோவை ➔ மேட்டுப்பாளையம் ➔ குன்னூர் ➔ ஊட்டி',
    description: 'Long 46 km ascent climbing Kallar–Nilgiri hairpin bends into cool misty tea estates toward Coonoor and Ooty.',
    stops: ['stop_cbt_gandhipuram', 'stop_cbt_mtp', 'stop_coonoor', 'stop_ooty'],
    targetSeconds: 3120,
    baseReward: 3600,
    color: '#f59e0b',
    unlockLevel: 2,
  },
  {
    id: 'route_valparai_ghat',
    code: 'VLP',
    titleEn: 'Western Ghats Express: Coimbatore ➔ Pollachi ➔ Valparai',
    titleTa: 'வால்பாறை எக்ஸ்பிரஸ்: கோவை ➔ பொள்ளாச்சி ➔ வால்பாறை',
    description: '52 km Western Ghats journey through Pollachi coconut groves up the 40-hairpin Aliyar–Valparai forest ridge.',
    stops: ['stop_cbt_ukkadam', 'stop_pollachi', 'stop_valparai'],
    targetSeconds: 3300,
    baseReward: 3500,
    color: '#14b8a6',
    unlockLevel: 2,
  },
  {
    id: 'route_temple_belt',
    code: 'SETC-1',
    titleEn: 'Hill & Temple Run: Palani ➔ Kodaikanal ➔ Dindigul ➔ Madurai',
    titleTa: 'மலை & ஆன்மீக வழித்தடம்: பழனி ➔ கொடைக்கானல் ➔ மதுரை',
    description: '58 km scenic haul climbing Silver Cascade hairpins to Kodaikanal Star Lake and descending to Madurai Mattuthavani.',
    stops: ['stop_palani', 'stop_kodaikanal', 'stop_dindigul', 'stop_madurai_mat'],
    targetSeconds: 3480,
    baseReward: 3800,
    color: '#ef4444',
    unlockLevel: 2,
  },
  {
    id: 'route_kovai_tirunelveli',
    code: 'SETC-T',
    titleEn: 'Southern Trunk Express: Coimbatore ➔ Madurai ➔ Tirunelveli',
    titleTa: 'கோவை ➔ மதுரை ➔ திருநெல்வேலி விரைவு',
    description: '82 km full-hour SETC run past Kappalur FASTag plaza and Virudhunagar into Tirunelveli Vannarpettai.',
    stops: ['stop_cbt_gandhipuram', 'stop_madurai_per', 'stop_tirunelveli'],
    targetSeconds: 4320,
    baseReward: 4800,
    color: '#ec4899',
    unlockLevel: 2,
  },
  {
    id: 'route_madurai_ooty',
    code: 'GHAT-X',
    titleEn: 'Heritage to Hills: Madurai ➔ Dindigul ➔ Coimbatore ➔ Ooty',
    titleTa: 'மதுரை ➔ திண்டுக்கல் ➔ கோவை ➔ ஊட்டி மலைப்பாதை',
    description: '86 km cross-state marathon linking Madurai temples with Coimbatore plains and the misty Nilgiri summit.',
    stops: ['stop_madurai_mat', 'stop_dindigul', 'stop_cbt_gandhipuram', 'stop_ooty'],
    targetSeconds: 5100,
    baseReward: 5600,
    color: '#a855f7',
    unlockLevel: 2,
  },
  {
    id: 'route_kovai_kk',
    code: 'SETC-K',
    titleEn: 'Cape Highway Marathon: Coimbatore ➔ Madurai ➔ Tirunelveli ➔ Kanyakumari',
    titleTa: 'கோவை ➔ மதுரை ➔ திருநெல்வேலி ➔ கன்னியாகுமரி',
    description: '105 km ~1.5-hour SETC endurance journey from Gandhipuram Central down to the Southern Tip at Kanyakumari.',
    stops: ['stop_cbt_gandhipuram', 'stop_madurai_per', 'stop_tirunelveli', 'stop_kanyakumari'],
    targetSeconds: 5520,
    baseReward: 6800,
    color: '#eab308',
    unlockLevel: 2,
  },
  {
    id: 'route_kovai_chennai',
    code: 'SETC-C',
    titleEn: 'Capital Night Flyer: Coimbatore ➔ Salem ➔ Trichy ➔ Chennai CMBT',
    titleTa: 'கோவை ➔ சேலம் ➔ சென்னை கோயம்பேடு விரைவு',
    description: '122 km ~1h 45m flagship interstate SETC trunk link across NH-544 & NH-48 into Tambaram and Koyambedu CMBT.',
    stops: ['stop_cbt_gandhipuram', 'stop_salem', 'stop_trichy', 'stop_chennai_tambaram', 'stop_chennai_cmbt'],
    targetSeconds: 6300,
    baseReward: 8400,
    color: '#38bdf8',
    unlockLevel: 2,
  },
  {
    id: 'route_chennai_kk',
    code: 'SETC-X',
    titleEn: 'Grand State Cruiser: Chennai ➔ Rameswaram ➔ Madurai ➔ Tirunelveli ➔ Kanyakumari',
    titleTa: 'மாநில விரைவு: சென்னை ➔ ராமேஸ்வரம் ➔ திருநெல்வேலி ➔ கன்னியாகுமரி',
    description: '148 km 2-hour flagship east-coast & southern marathon linking CMBT, Pamban Sea Bridge, Madurai, and Kanyakumari.',
    stops: ['stop_chennai_cmbt', 'stop_rameswaram', 'stop_madurai_per', 'stop_tirunelveli', 'stop_kanyakumari'],
    targetSeconds: 7500,
    baseReward: 11500,
    color: '#8b5cf6',
    unlockLevel: 3,
  },
];

export const TIME_OF_DAY_PRESETS = [
  { id: 'sunrise', name: 'Eastern Ghats Dawn', skyColor: 0xfb923c, sunColor: 0xffedd5, ambientColor: 0xfed7aa, fogColor: 0xfdba74, sunIntensity: 0.95, isNight: false },
  { id: 'day', name: 'Sunny Tamil Nadu Noon', skyColor: 0x60a5fa, sunColor: 0xfffbeb, ambientColor: 0xe0e7ff, fogColor: 0x93c5fd, sunIntensity: 1.4, isNight: false },
  { id: 'afternoon', name: 'Kongu Golden Afternoon', skyColor: 0x38bdf8, sunColor: 0xfef3c7, ambientColor: 0xfef9c3, fogColor: 0xbae6fd, sunIntensity: 1.32, isNight: false },
  { id: 'sunset', name: 'Western Ghats Golden Hour', skyColor: 0xfdba74, sunColor: 0xffedd5, ambientColor: 0xfed7aa, fogColor: 0xfb923c, sunIntensity: 1.2, isNight: false },
  { id: 'night', name: 'Highway Night Express', skyColor: 0x090d16, sunColor: 0x38bdf8, ambientColor: 0x1e293b, fogColor: 0x090d16, sunIntensity: 0.35, isNight: true },
  { id: 'midnight', name: 'Midnight Ghat Fog', skyColor: 0x030712, sunColor: 0x60a5fa, ambientColor: 0x0f172a, fogColor: 0x030712, sunIntensity: 0.22, isNight: true },
] as const;

export type TimeOfDayId = typeof TIME_OF_DAY_PRESETS[number]['id'];

export const CAMERA_MODES = [
  { id: 0, name: 'Driver Cockpit', hint: 'First-Person RHD & Animated Hands' },
  { id: 1, name: 'Dashboard View', hint: 'Focused Gauges, Wheel & Windshield' },
  { id: 2, name: 'Front Camera', hint: 'Low Bumper Highway View' },
  { id: 3, name: 'Rear Camera', hint: 'Rear Reverse & Tail Mirror' },
  { id: 4, name: 'Exterior Chase', hint: '3rd Person Coach View' },
  { id: 5, name: 'Passenger View', hint: 'Inside Cabin Aisle Seat' },
  { id: 6, name: 'Cinematic Cam', hint: 'Dynamic Three-Quarter Orbit' },
] as const;

export type WeatherId = 'sunny' | 'cloudy' | 'fog' | 'rain';

export interface WeatherPreset {
  id: WeatherId;
  name: string;
  nameTa: string;
  desc: string;
  gripFactor: number;
  rainIntensity: number;
  skyDarken: number;
  fogDensityMult: number;
  thunderInterval: number;
}

export const WEATHER_PRESETS: WeatherPreset[] = [
  {
    id: 'sunny',
    name: 'Sunny',
    nameTa: 'தெளிவான வெயில்',
    desc: 'Dry Tamil Nadu asphalt, 100% tire grip, crisp highway visibility',
    gripFactor: 1.0,
    rainIntensity: 0,
    skyDarken: 1.0,
    fogDensityMult: 1.0,
    thunderInterval: 0,
  },
  {
    id: 'cloudy',
    name: 'Cloudy',
    nameTa: 'மேகமூட்டம்',
    desc: 'Cool overcast monsoon clouds, gentle breeze, 94% tire grip',
    gripFactor: 0.94,
    rainIntensity: 0.08,
    skyDarken: 0.82,
    fogDensityMult: 1.45,
    thunderInterval: 0,
  },
  {
    id: 'fog',
    name: 'Hill Fog',
    nameTa: 'பனிமூட்டம்',
    desc: 'Dense Nilgiri & highway morning mist, reduced visibility, 85% grip',
    gripFactor: 0.85,
    rainIntensity: 0,
    skyDarken: 0.72,
    fogDensityMult: 3.1,
    thunderInterval: 0,
  },
  {
    id: 'rain',
    name: 'Monsoon Rain',
    nameTa: 'பருவமழை',
    desc: 'Heavy monsoon downpour, reflective slick roads (68% grip), wipers & thunder',
    gripFactor: 0.68,
    rainIntensity: 1.0,
    skyDarken: 0.48,
    fogDensityMult: 2.5,
    thunderInterval: 9,
  },
];
