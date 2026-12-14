/**
 * Pure-math Tamil Nadu Geographical & Civil Infrastructure Registry
 *
 * Defines rivers, canals, coastal shorelines, harbours, dams/reservoirs,
 * multi-span bridges, elevated flyovers + ramps, railway overbridges/underpasses,
 * pedestrian footbridges, and mountain ghat tunnels with zero DOM/WebGL deps.
 */

export type WaterBodyKind = 'river' | 'canal' | 'ocean' | 'reservoir';

export interface WaterChannelSegment {
  id: string;
  name: string;
  nameTa: string;
  kind: 'river' | 'canal';
  widthM: number;
  depthM: number;
  waterY: number;
  points: ReadonlyArray<{ x: number; z: number }>;
  embankmentStyle: 'natural' | 'urban_concrete' | 'delta_masonry';
}

export interface CoastalZoneSpec {
  id: string;
  name: string;
  nameTa: string;
  /** 'east_coast' => sea east of shoreX(z); 'south_tip' => sea south of shoreZ(x); 'pamban_strait' => strait across x range */
  mode: 'east_coast' | 'south_tip' | 'pamban_strait';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  shoreBaseCoord: number;
  shoreWaveAmp: number;
  shoreWaveFreq: number;
  beachWidthM: number;
  waterY: number;
  harbourX?: number;
  harbourZ?: number;
  lighthouseX?: number;
  lighthouseZ?: number;
}

export interface DamReservoirSpec {
  id: string;
  name: string;
  nameTa: string;
  x: number;
  z: number;
  rotY: number;
  wallLengthM: number;
  wallHeightM: number;
  reservoirCenterX: number;
  reservoirCenterZ: number;
  reservoirRadiusX: number;
  reservoirRadiusZ: number;
  waterY: number;
  spillwayWidthM: number;
  viewpointX: number;
  viewpointZ: number;
}

export type BridgeArchStyle =
  | 'concrete_viaduct'
  | 'steel_truss'
  | 'cable_stayed'
  | 'canal_masonry'
  | 'highway_flyover'
  | 'rail_overbridge_road'
  | 'dam_spillway_bridge';

export interface ElevatedStructureSpec {
  id: string;
  name: string;
  nameTa: string;
  style: BridgeArchStyle;
  centerX: number;
  centerZ: number;
  /** Heading along which the deck runs (radians, 0 = +Z, PI/2 = +X) */
  rotY: number;
  deckWidthM: number;
  /** Half-length of flat/elevated central span */
  halfSpanM: number;
  /** Length of each approach ramp at both ends */
  rampLengthM: number;
  /** Deck height above local groundY (or absolute offset if forceWaterY) */
  peakHeightM: number;
  /** Optional water surface Y if spanning water/valley */
  waterSurfaceY?: number;
  /** Whether an under-road passes underneath at ground level */
  hasUnderRoad?: boolean;
  /** Optional expansion joints along deck (every N meters) */
  jointSpacingM?: number;
  /** Speed limit across structure */
  speedLimitKmh: number;
}

export interface UnderpassStructureSpec {
  id: string;
  name: string;
  nameTa: string;
  kind: 'rail_underpass' | 'highway_underpass';
  centerX: number;
  centerZ: number;
  /** Direction of the road passing UNDER the bridge */
  roadRotY: number;
  halfLenM: number;
  roadWidthM: number;
  /** Negative vertical dip at center (e.g. -2.2m) */
  dipDepthM: number;
  /** Clear height from sunken road surface to overhead soffit */
  clearanceM: number;
  overheadDeckWidthM: number;
  overheadDeckLenM: number;
  hasRailwayTrack?: boolean;
}

export interface TunnelStructureSpec {
  id: string;
  name: string;
  nameTa: string;
  centerX: number;
  centerZ: number;
  rotY: number;
  lengthM: number;
  widthM: number;
  clearanceM: number;
}

export interface FootbridgeSpec {
  id: string;
  name: string;
  centerX: number;
  centerZ: number;
  rotY: number;
  spanWidthM: number;
  clearanceM: number;
}

// ============================================================================
// 1. TAMIL NADU RIVERS, IRRIGATION CANALS & MOUNTAIN STREAMS
// ============================================================================

export const RIVERS_AND_CANALS: WaterChannelSegment[] = [
  {
    id: 'river_noyyal_coimbatore',
    name: 'Noyyal River (Coimbatore)',
    nameTa: 'நொய்யல் ஆறு · கோவை',
    kind: 'river',
    widthM: 36,
    depthM: 2.6,
    waterY: -0.45,
    embankmentStyle: 'urban_concrete',
    points: [
      { x: -33000, z: 2560 },
      { x: -28800, z: 2450 },
      { x: -21500, z: 2380 },
      { x: -14400, z: 2450 },
      { x: -7200, z: 2520 },
      { x: 0, z: 2450 },
      { x: 7500, z: 2390 },
      { x: 14400, z: 2450 },
      { x: 24000, z: 2520 },
      { x: 32000, z: 2600 },
    ],
  },
  {
    id: 'river_bhavani_mtp',
    name: 'Bhavani River (Mettupalayam Foothills)',
    nameTa: 'பவானி ஆறு · மேட்டுப்பாளையம்',
    kind: 'river',
    widthM: 46,
    depthM: 3.0,
    waterY: -0.5,
    embankmentStyle: 'natural',
    points: [
      { x: -30000, z: -41400 },
      { x: -22200, z: -43400 },
      { x: -13000, z: -44600 },
    ],
  },
  {
    id: 'river_bhavani_cauvery_erode',
    name: 'Bhavani–Cauvery Confluence (NH-544)',
    nameTa: 'பவானி கூடுதுறை · காவிரி',
    kind: 'river',
    widthM: 64,
    depthM: 3.4,
    waterY: -0.55,
    embankmentStyle: 'natural',
    points: [
      { x: 83400, z: -45500 },
      { x: 84000, z: -39500 },
      { x: 84700, z: -33000 },
    ],
  },
  {
    id: 'river_cauvery_velur',
    name: 'Cauvery River (Paramathi Velur)',
    nameTa: 'காவிரி ஆறு · வேலூர்',
    kind: 'river',
    widthM: 68,
    depthM: 3.6,
    waterY: -0.55,
    embankmentStyle: 'natural',
    points: [
      { x: 132000, z: 4200 },
      { x: 137500, z: 4500 },
      { x: 144000, z: 4900 },
    ],
  },
  {
    id: 'river_cauvery_trichy',
    name: 'Cauvery & Kollidam Rivers (Trichy)',
    nameTa: 'காவிரி – கொள்ளிடம் · திருச்சி',
    kind: 'river',
    widthM: 86,
    depthM: 3.8,
    waterY: -0.55,
    embankmentStyle: 'delta_masonry',
    points: [
      { x: 201000, z: 14100 },
      { x: 208000, z: 14550 },
      { x: 215000, z: 15000 },
    ],
  },
  {
    id: 'river_vennar_thanjavur',
    name: 'Vennar Cauvery Delta Canal (Thanjavur)',
    nameTa: 'வெண்ணாறு · தஞ்சாவூர்',
    kind: 'canal',
    widthM: 28,
    depthM: 2.2,
    waterY: -0.4,
    embankmentStyle: 'delta_masonry',
    points: [
      { x: 241600, z: 41000 },
      { x: 242000, z: 45600 },
      { x: 242500, z: 50200 },
    ],
  },
  {
    id: 'river_vaigai_madurai',
    name: 'Vaigai River (Madurai)',
    nameTa: 'வைகை ஆறு · மதுரை',
    kind: 'river',
    widthM: 58,
    depthM: 2.9,
    waterY: -0.5,
    embankmentStyle: 'urban_concrete',
    points: [
      { x: 117000, z: 135800 },
      { x: 123000, z: 137000 },
      { x: 129500, z: 138300 },
    ],
  },
  {
    id: 'river_thamirabarani',
    name: 'Thamirabarani River (Tirunelveli)',
    nameTa: 'தாமிரபரணி ஆறு · நெல்லை',
    kind: 'river',
    widthM: 54,
    depthM: 3.1,
    waterY: -0.5,
    embankmentStyle: 'natural',
    points: [
      { x: 84000, z: 293500 },
      { x: 90000, z: 294320 },
      { x: 96000, z: 295100 },
    ],
  },
  {
    id: 'river_kabini_nanjangud',
    name: 'Kabini River (Nanjangud)',
    nameTa: 'கபினி ஆறு · நஞ்சன்கூடு',
    kind: 'river',
    widthM: 48,
    depthM: 2.8,
    waterY: -0.45,
    embankmentStyle: 'natural',
    points: [
      { x: -60000, z: -169650 },
      { x: -55000, z: -169320 },
      { x: -50000, z: -168950 },
    ],
  },
  {
    id: 'canal_pollachi_pap',
    name: 'PAP Aliyar Irrigation Canal (Pollachi–Negamam)',
    nameTa: 'பரம்பிக்குளம் – ஆழியாறு பாசன கால்வாய்',
    kind: 'canal',
    widthM: 15,
    depthM: 1.7,
    waterY: -0.35,
    embankmentStyle: 'delta_masonry',
    points: [
      { x: 4500, z: 29200 },
      { x: 6000, z: 33100 },
      { x: 7500, z: 37400 },
    ],
  },
  {
    id: 'canal_udumalpet_contour',
    name: 'Udumalpet Contour Irrigation Canal',
    nameTa: 'உடுமலை கால்வாய்',
    kind: 'canal',
    widthM: 15,
    depthM: 1.7,
    waterY: -0.35,
    embankmentStyle: 'delta_masonry',
    points: [
      { x: 4200, z: 51450 },
      { x: 8000, z: 51450 },
      { x: 11800, z: 51450 },
    ],
  },
  {
    id: 'stream_coonoor_kallar',
    name: 'Kallar Mountain Stream (Nilgiri Ghat)',
    nameTa: 'கல்லாறு மலை ஓடை · நீலகிரி',
    kind: 'canal',
    widthM: 14,
    depthM: 1.6,
    waterY: -0.3,
    embankmentStyle: 'natural',
    points: [
      { x: -33800, z: -55200 },
      { x: -30200, z: -55800 },
      { x: -26800, z: -56500 },
    ],
  },
];

// ============================================================================
// 2. COASTAL BAY OF BENGAL, PAMBAN STRAIT & KANYAKUMARI OCEAN ZONES
// ============================================================================

export const COASTAL_ZONES: CoastalZoneSpec[] = [
  {
    id: 'coast_chennai_marina',
    name: 'Marina Coast & Bay of Bengal (Chennai)',
    nameTa: 'மெரினா கடற்கரை · வங்காள விரிகுடா',
    mode: 'east_coast',
    minX: 320900,
    maxX: 336000,
    minZ: -286000,
    maxZ: -216000,
    shoreBaseCoord: 321680,
    shoreWaveAmp: 120,
    shoreWaveFreq: 0.00024,
    beachWidthM: 220,
    waterY: -0.05,
    harbourX: 321350,
    harbourZ: -259800,
    lighthouseX: 321480,
    lighthouseZ: -260150,
  },
  {
    id: 'coast_pamban_strait',
    name: 'Pamban Strait & Gulf of Mannar (Rameswaram)',
    nameTa: 'பாம்பன் கடல் · மன்னார் வளைகுடா',
    mode: 'pamban_strait',
    minX: 231800,
    maxX: 248800,
    minZ: 152000,
    maxZ: 176000,
    shoreBaseCoord: 232320, // mainland shore west edge; strait ends at 235100
    shoreWaveAmp: 65,
    shoreWaveFreq: 0.00045,
    beachWidthM: 140,
    waterY: -0.04,
    harbourX: 246750,
    harbourZ: 166480,
    lighthouseX: 235320,
    lighthouseZ: 162240,
  },
  {
    id: 'coast_kanyakumari_cape',
    name: 'Kanyakumari Triveni Sangam & Indian Ocean',
    nameTa: 'கன்னியாகுமரி முக்கடல் சங்கமம்',
    mode: 'south_tip',
    minX: 74000,
    maxX: 90000,
    minZ: 368020,
    maxZ: 374000,
    shoreBaseCoord: 368115,
    shoreWaveAmp: 28,
    shoreWaveFreq: 0.0008,
    beachWidthM: 58,
    waterY: -0.05,
    harbourX: 82260,
    harbourZ: 368085,
    lighthouseX: 81840,
    lighthouseZ: 368065,
  },
];

// ============================================================================
// 3. DAMS & IRRIGATION RESERVOIRS
// ============================================================================

export const DAMS_AND_RESERVOIRS: DamReservoirSpec[] = [
  {
    id: 'dam_aliyar_pollachi',
    name: 'Aliyar Dam & Reservoir (SH-78 Valparai Ghat Gate)',
    nameTa: 'ஆழியாறு அணை · பொள்ளாச்சி',
    x: -25080,
    z: 46520,
    rotY: -0.62,
    wallLengthM: 320,
    wallHeightM: 14.5,
    reservoirCenterX: -25420,
    reservoirCenterZ: 46340,
    reservoirRadiusX: 340,
    reservoirRadiusZ: 270,
    waterY: 6.2,
    spillwayWidthM: 76,
    viewpointX: -24885,
    viewpointZ: 46540,
  },
  {
    id: 'dam_vaigai_theni',
    name: 'Vaigai Reservoir Basin (NH-183 Theni)',
    nameTa: 'வைகை அணை நீர்த்தேக்கம்',
    x: 88380,
    z: 106380,
    rotY: 0.45,
    wallLengthM: 260,
    wallHeightM: 12.0,
    reservoirCenterX: 88720,
    reservoirCenterZ: 106680,
    reservoirRadiusX: 280,
    reservoirRadiusZ: 220,
    waterY: 4.8,
    spillwayWidthM: 64,
    viewpointX: 88140,
    viewpointZ: 106150,
  },
];

// ============================================================================
// 4. BRIDGES, HIGHWAY FLYOVERS, RAMPS & OVERPASSES
// ============================================================================

export const ELEVATED_STRUCTURES: ElevatedStructureSpec[] = [
  // River Bridges across Coimbatore Noyyal River (z ~ 2450)
  {
    id: 'struct_noyyal_ukkadam',
    name: 'Noyyal River Concrete Viaduct (Ukkadam)',
    nameTa: 'நொய்யல் ஆற்றுப் பாலம் · உக்கடம்',
    style: 'concrete_viaduct',
    centerX: -14400,
    centerZ: 2450,
    rotY: 0,
    deckWidthM: 21,
    halfSpanM: 42,
    rampLengthM: 65,
    peakHeightM: 3.4,
    waterSurfaceY: -0.45,
    jointSpacingM: 28,
    speedLimitKmh: 60,
  },
  {
    id: 'struct_noyyal_west',
    name: 'Noyyal River West Bridge (Kuniyamuthur)',
    nameTa: 'நொய்யல் மேற்குப் பாலம்',
    style: 'concrete_viaduct',
    centerX: -28800,
    centerZ: 2450,
    rotY: 0,
    deckWidthM: 21,
    halfSpanM: 40,
    rampLengthM: 60,
    peakHeightM: 3.2,
    waterSurfaceY: -0.45,
    jointSpacingM: 28,
    speedLimitKmh: 60,
  },
  {
    id: 'struct_noyyal_center',
    name: 'Noyyal Trichy-Bypass River Bridge',
    nameTa: 'நொய்யல் நடுப் பாலம்',
    style: 'concrete_viaduct',
    centerX: 0,
    centerZ: 2450,
    rotY: 0,
    deckWidthM: 21,
    halfSpanM: 40,
    rampLengthM: 60,
    peakHeightM: 3.2,
    waterSurfaceY: -0.45,
    jointSpacingM: 28,
    speedLimitKmh: 65,
  },
  {
    id: 'struct_noyyal_east',
    name: 'Noyyal Sulur River Bridge',
    nameTa: 'சூலூர் நொய்யல் பாலம்',
    style: 'concrete_viaduct',
    centerX: 14400,
    centerZ: 2450,
    rotY: 0,
    deckWidthM: 21,
    halfSpanM: 40,
    rampLengthM: 60,
    peakHeightM: 3.2,
    waterSurfaceY: -0.45,
    jointSpacingM: 28,
    speedLimitKmh: 65,
  },
  // Bhavani River Steel Truss Bridge (Mettupalayam)
  {
    id: 'struct_bhavani_mtp',
    name: 'Bhavani River Steel Truss Bridge (Mettupalayam)',
    nameTa: 'பவானி இரும்புப் பாலம் · மேட்டுப்பாளையம்',
    style: 'steel_truss',
    centerX: -22200,
    centerZ: -43400,
    rotY: -0.46,
    deckWidthM: 18,
    halfSpanM: 48,
    rampLengthM: 72,
    peakHeightM: 4.2,
    waterSurfaceY: -0.5,
    jointSpacingM: 30,
    speedLimitKmh: 50,
  },
  // Bhavani–Cauvery Erode NH-544 Bridge
  {
    id: 'struct_bhavani_nh544',
    name: 'Bhavani–Cauvery Four-Lane Highway Bridge',
    nameTa: 'பவானி – காவிரி நான்கு வழிப் பாலம்',
    style: 'concrete_viaduct',
    centerX: 84000,
    centerZ: -39500,
    rotY: Math.PI / 2 - 0.38,
    deckWidthM: 23,
    halfSpanM: 68,
    rampLengthM: 88,
    peakHeightM: 4.8,
    waterSurfaceY: -0.55,
    jointSpacingM: 32,
    speedLimitKmh: 80,
  },
  // Cauvery Velur Bridge
  {
    id: 'struct_cauvery_velur',
    name: 'Cauvery Heritage Bridge (Paramathi Velur)',
    nameTa: 'வேலூர் காவிரி பாலம்',
    style: 'steel_truss',
    centerX: 137500,
    centerZ: 4500,
    rotY: 0.22,
    deckWidthM: 21,
    halfSpanM: 68,
    rampLengthM: 88,
    peakHeightM: 4.9,
    waterSurfaceY: -0.55,
    jointSpacingM: 32,
    speedLimitKmh: 80,
  },
  // Trichy Grand Kaveri–Kollidam Viaduct (placed at z=14550 just south of Samayapuram toll)
  {
    id: 'struct_trichy_kaveri',
    name: 'Grand Kaveri–Kollidam Viaduct (Trichy)',
    nameTa: 'திருச்சி காவிரி – கொள்ளிடம் பெரும் பாலம்',
    style: 'cable_stayed',
    centerX: 208000,
    centerZ: 14550,
    rotY: 0.44,
    deckWidthM: 26,
    halfSpanM: 105,
    rampLengthM: 110,
    peakHeightM: 6.2,
    waterSurfaceY: -0.55,
    jointSpacingM: 35,
    speedLimitKmh: 80,
  },
  // Vennar Delta Masonry Canal Bridge (Thanjavur)
  {
    id: 'struct_thanjavur_vennar',
    name: 'Vennar Delta Bridge (Thanjavur)',
    nameTa: 'தஞ்சாவூர் வெண்ணாறு பாலம்',
    style: 'canal_masonry',
    centerX: 242000,
    centerZ: 45600,
    rotY: Math.PI / 2 + 0.08,
    deckWidthM: 20,
    halfSpanM: 36,
    rampLengthM: 58,
    peakHeightM: 3.1,
    waterSurfaceY: -0.4,
    jointSpacingM: 28,
    speedLimitKmh: 70,
  },
  // Vaigai River Highway Bridge (Madurai)
  {
    id: 'struct_vaigai_madurai',
    name: 'Vaigai River Highway Bridge (Madurai)',
    nameTa: 'மதுரை வைகை ஆற்றுப் பாலம்',
    style: 'concrete_viaduct',
    centerX: 123000,
    centerZ: 137000,
    rotY: -0.32,
    deckWidthM: 22,
    halfSpanM: 62,
    rampLengthM: 82,
    peakHeightM: 4.6,
    waterSurfaceY: -0.5,
    jointSpacingM: 30,
    speedLimitKmh: 70,
  },
  // Thamirabarani River Bridge (Tirunelveli)
  {
    id: 'struct_thamirabarani',
    name: 'Thamirabarani River Bridge (Tirunelveli)',
    nameTa: 'திருநெல்வேலி தாமிரபரணி பாலம்',
    style: 'concrete_viaduct',
    centerX: 90000,
    centerZ: 294320,
    rotY: 0.34,
    deckWidthM: 22,
    halfSpanM: 56,
    rampLengthM: 76,
    peakHeightM: 4.5,
    waterSurfaceY: -0.5,
    jointSpacingM: 30,
    speedLimitKmh: 75,
  },
  // Kabini River Bridge (Nanjangud)
  {
    id: 'struct_kabini_nanjangud',
    name: 'Kabini River Bridge (Nanjangud)',
    nameTa: 'கபினி ஆற்றுப் பாலம் · நஞ்சன்கூடு',
    style: 'steel_truss',
    centerX: -55000,
    centerZ: -169320,
    rotY: 0.06,
    deckWidthM: 14,
    halfSpanM: 48,
    rampLengthM: 68,
    peakHeightM: 3.8,
    waterSurfaceY: -0.45,
    jointSpacingM: 28,
    speedLimitKmh: 50,
  },
  // Pamban Cable-Stayed Sea Bridge (Mandapam -> Rameswaram Island)
  {
    id: 'struct_pamban_sea_bridge',
    name: 'Pamban Cable-Stayed Sea Bridge (Rameswaram)',
    nameTa: 'பாம்பன் கடல் பாலம் · ராமேஸ்வரம்',
    style: 'cable_stayed',
    centerX: 233700,
    centerZ: 162410,
    rotY: Math.PI / 2 - 0.24,
    deckWidthM: 19,
    halfSpanM: 1220,
    rampLengthM: 190,
    peakHeightM: 9.2,
    waterSurfaceY: -0.04,
    jointSpacingM: 48,
    speedLimitKmh: 65,
  },
  // Canal Bridges
  {
    id: 'struct_canal_pollachi',
    name: 'PAP Irrigation Canal Masonry Bridge',
    nameTa: 'பாசன கால்வாய் பாலம்',
    style: 'canal_masonry',
    centerX: 6000,
    centerZ: 33100,
    rotY: Math.PI / 2 - 0.14,
    deckWidthM: 14,
    halfSpanM: 24,
    rampLengthM: 42,
    peakHeightM: 2.6,
    waterSurfaceY: -0.35,
    jointSpacingM: 24,
    speedLimitKmh: 55,
  },
  {
    id: 'struct_canal_udumalpet',
    name: 'Udumalpet Contour Canal Bridge',
    nameTa: 'உடுமலை கால்வாய் பாலம்',
    style: 'canal_masonry',
    centerX: 8000,
    centerZ: 51450,
    rotY: 0.25,
    deckWidthM: 18,
    halfSpanM: 24,
    rampLengthM: 42,
    peakHeightM: 2.6,
    waterSurfaceY: -0.35,
    jointSpacingM: 24,
    speedLimitKmh: 65,
  },
  // ============================================================================
  // MULTI-LEVEL URBAN & HIGHWAY FLYOVERS (drivable BOTH atop deck AND underneath!)
  // ============================================================================
  {
    id: 'flyover_cbt_avinashi',
    name: 'Coimbatore Avinashi Road Elevated Flyover',
    nameTa: 'கோவை அவிநாசி சாலை மேம்பாலம்',
    style: 'highway_flyover',
    centerX: -14400,
    centerZ: -15600,
    rotY: Math.PI / 2, // runs E-W over the N-S arterial at x = -14400!
    deckWidthM: 19,
    halfSpanM: 195,
    rampLengthM: 165,
    peakHeightM: 6.2,
    hasUnderRoad: true,
    jointSpacingM: 36,
    speedLimitKmh: 65,
  },
  {
    id: 'flyover_cbt_neelambur_byp',
    name: 'Neelambur L&T Bypass Interchange Flyover',
    nameTa: 'நீலாம்பூர் பைபாஸ் மேம்பாலம்',
    style: 'highway_flyover',
    centerX: 28800,
    centerZ: 0,
    rotY: 0, // runs N-S over E-W Trichy/Kongu trunk road z = 0!
    deckWidthM: 21,
    halfSpanM: 170,
    rampLengthM: 160,
    peakHeightM: 6.2,
    hasUnderRoad: true,
    jointSpacingM: 36,
    speedLimitKmh: 80,
  },
  {
    id: 'flyover_eachanari_byp',
    name: 'Eachanari L&T Bypass Flyover',
    nameTa: 'ஈச்சனாரி பைபாஸ் மேம்பாலம்',
    style: 'highway_flyover',
    centerX: -18500,
    centerZ: 22600,
    rotY: Math.PI / 2 - 0.12,
    deckWidthM: 21,
    halfSpanM: 145,
    rampLengthM: 145,
    peakHeightM: 5.8,
    hasUnderRoad: true,
    jointSpacingM: 34,
    speedLimitKmh: 80,
  },
  {
    id: 'flyover_chennai_koyambedu',
    name: 'Chennai Koyambedu Metro Flyover',
    nameTa: 'சென்னை கோயம்பேடு மேம்பாலம்',
    style: 'highway_flyover',
    centerX: 317200,
    centerZ: -257700,
    rotY: -0.32,
    deckWidthM: 24,
    halfSpanM: 165,
    rampLengthM: 155,
    peakHeightM: 6.4,
    hasUnderRoad: true,
    jointSpacingM: 36,
    speedLimitKmh: 65,
  },
  {
    id: 'flyover_tambaram_gst',
    name: 'Tambaram GST Express Flyover',
    nameTa: 'தாம்பரம் ஜி.எஸ்.டி மேம்பாலம்',
    style: 'highway_flyover',
    centerX: 309450,
    centerZ: -234650,
    rotY: -0.34,
    deckWidthM: 24,
    halfSpanM: 155,
    rampLengthM: 145,
    peakHeightM: 6.0,
    hasUnderRoad: true,
    jointSpacingM: 36,
    speedLimitKmh: 75,
  },
  {
    id: 'flyover_salem_kondalampatti',
    name: 'Salem Five-Roads NH-544 Flyover',
    nameTa: 'சேலம் ஐந்து சாலை மேம்பாலம்',
    style: 'highway_flyover',
    centerX: 135350,
    centerZ: -64000,
    rotY: Math.PI / 2 - 0.25,
    deckWidthM: 22,
    halfSpanM: 145,
    rampLengthM: 140,
    peakHeightM: 5.9,
    hasUnderRoad: true,
    jointSpacingM: 34,
    speedLimitKmh: 70,
  },
  {
    id: 'flyover_karaikudi_rob',
    name: 'Chettinad Karaikudi Railway Overbridge',
    nameTa: 'காரைக்குடி ரயில்வே மேம்பாலம்',
    style: 'rail_overbridge_road',
    centerX: 208000,
    centerZ: 125000,
    rotY: 0.14,
    deckWidthM: 16,
    halfSpanM: 75,
    rampLengthM: 120,
    peakHeightM: 5.8,
    hasUnderRoad: false,
    jointSpacingM: 32,
    speedLimitKmh: 60,
  },
];

// ============================================================================
// 5. GRADE-SEPARATED UNDERPASSES & RAILWAY UNDERBRIDGES
// ============================================================================

export const UNDERPASS_STRUCTURES: UnderpassStructureSpec[] = [
  {
    id: 'underpass_lanka_corner',
    name: 'Coimbatore Lanka Corner Railway Underpass',
    nameTa: 'லங்கா கார்னர் ரயில்வே சுரங்கப்பாதை',
    kind: 'rail_underpass',
    centerX: -14400,
    centerZ: -2600,
    roadRotY: 0, // N-S arterial passes under E-W Southern Railway viaduct
    halfLenM: 95,
    roadWidthM: 20,
    dipDepthM: 2.1,
    clearanceM: 5.2,
    overheadDeckWidthM: 11,
    overheadDeckLenM: 48,
    hasRailwayTrack: true,
  },
  {
    id: 'underpass_madukkarai_byp',
    name: 'Madukkarai NH-544 Underpass',
    nameTa: 'மதுக்கரை சுரங்கப்பாதை',
    kind: 'highway_underpass',
    centerX: -28800,
    centerZ: 15600,
    roadRotY: 0,
    halfLenM: 90,
    roadWidthM: 20,
    dipDepthM: 1.9,
    clearanceM: 5.5,
    overheadDeckWidthM: 16,
    overheadDeckLenM: 52,
    hasRailwayTrack: false,
  },
];

// ============================================================================
// 6. ROCK-CUT MOUNTAIN GHAT TUNNELS
// ============================================================================

export const TUNNEL_STRUCTURES: TunnelStructureSpec[] = [
  {
    id: 'tunnel_kallar_nilgiri',
    name: 'Kallar–Coonoor Nilgiri Rock Tunnel',
    nameTa: 'கல்லார் நீலகிரி மலைக்குகை',
    centerX: -31650,
    centerZ: -54500,
    rotY: -0.78,
    lengthM: 135,
    widthM: 14.5,
    clearanceM: 5.6,
  },
  {
    id: 'tunnel_valparai_ghat',
    name: 'Anaimalai Sholayar Ghat Rock Tunnel',
    nameTa: 'வால்பாறை ஆனைமலை மலைக்குகை',
    centerX: -34800,
    centerZ: 57600,
    rotY: -0.55,
    lengthM: 120,
    widthM: 14.0,
    clearanceM: 5.5,
  },
  {
    id: 'tunnel_kodaikanal_cascade',
    name: 'Palani Hills Silver Cascade Tunnel',
    nameTa: 'கொடைக்கானல் வெள்ளி அருவி குகை',
    centerX: 59000,
    centerZ: 88200,
    rotY: 0.72,
    lengthM: 115,
    widthM: 14.0,
    clearanceM: 5.5,
  },
];

// ============================================================================
// 7. URBAN PEDESTRIAN FOOTBRIDGES
// ============================================================================

export const PEDESTRIAN_FOOTBRIDGES: FootbridgeSpec[] = [
  {
    id: 'fob_gandhipuram',
    name: 'Gandhipuram Bus Stand Skywalk',
    centerX: -14400,
    centerZ: -9660,
    rotY: 0,
    spanWidthM: 24,
    clearanceM: 5.8,
  },
  {
    id: 'fob_ukkadam',
    name: 'Ukkadam Market Footbridge',
    centerX: -14400,
    centerZ: 4160,
    rotY: 0,
    spanWidthM: 24,
    clearanceM: 5.8,
  },
  {
    id: 'fob_cmbt',
    name: 'Chennai CMBT Metro Skywalk',
    centerX: 318000,
    centerZ: -259650,
    rotY: 0,
    spanWidthM: 28,
    clearanceM: 6.0,
  },
  {
    id: 'fob_madurai',
    name: 'Madurai Periyar Footbridge',
    centerX: 122000,
    centerZ: 140280,
    rotY: 0,
    spanWidthM: 24,
    clearanceM: 5.8,
  },
];

// ============================================================================
// PURE SPATIAL QUERIES
// ============================================================================

function smoothstep(edge0: number, edge1: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function pointToPolylineInfo(
  x: number,
  z: number,
  pts: ReadonlyArray<{ x: number; z: number }>
): { dist: number; tx: number; tz: number; tNorm: number } {
  let bestDistSq = Infinity;
  let bestTx = 1;
  let bestTz = 0;
  let bestSeg = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-4) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dx = x - px;
    const dz = z - pz;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      const len = Math.sqrt(lenSq);
      bestTx = abx / len;
      bestTz = abz / len;
      bestSeg = i + t;
    }
  }
  return {
    dist: Math.sqrt(bestDistSq),
    tx: bestTx,
    tz: bestTz,
    tNorm: bestSeg / Math.max(1, pts.length - 1),
  };
}

export function getShorelineCoord(zone: CoastalZoneSpec, alongCoord: number): number {
  return zone.shoreBaseCoord + Math.sin(alongCoord * zone.shoreWaveFreq) * zone.shoreWaveAmp;
}

export interface WaterSurfaceQuery {
  isWater: boolean;
  kind: WaterBodyKind | null;
  waterY: number;
  depthM: number;
  flowX: number;
  flowZ: number;
  isBeachZone: boolean;
  shoreDistM: number;
  zoneId?: string;
}

export function getWaterSurfaceAt(x: number, z: number): WaterSurfaceQuery {
  // 1. Dams / Reservoirs (higher waterY in hills/valleys)
  for (let i = 0; i < DAMS_AND_RESERVOIRS.length; i++) {
    const dam = DAMS_AND_RESERVOIRS[i];
    const dx = (x - dam.reservoirCenterX) / dam.reservoirRadiusX;
    const dz = (z - dam.reservoirCenterZ) / dam.reservoirRadiusZ;
    const r = Math.hypot(dx, dz);
    if (r <= 1.05) {
      const depth = Math.max(0.2, (1.05 - r) * 8.5);
      return {
        isWater: r <= 0.96,
        kind: 'reservoir',
        waterY: dam.waterY,
        depthM: depth,
        flowX: Math.cos(dam.rotY) * 0.25,
        flowZ: Math.sin(dam.rotY) * 0.25,
        isBeachZone: r > 0.92 && r <= 1.05,
        shoreDistM: (0.96 - r) * Math.min(dam.reservoirRadiusX, dam.reservoirRadiusZ),
        zoneId: dam.id,
      };
    }
  }

  // 2. Coastal Ocean Zones (Chennai Marina, Pamban Strait, Kanyakumari Tip)
  for (let i = 0; i < COASTAL_ZONES.length; i++) {
    const c = COASTAL_ZONES[i];
    if (x < c.minX - 240 || x > c.maxX + 240 || z < c.minZ - 240 || z > c.maxZ + 240) continue;

    if (c.mode === 'east_coast') {
      const shoreX = getShorelineCoord(c, z);
      const signedSea = x - shoreX; // >0 => ocean, [-beachWidth, 0] => sandy beach
      if (signedSea > -c.beachWidthM) {
        const isWater = signedSea > 0;
        const depth = isWater ? Math.min(4.2, 0.25 + signedSea * 0.038) : 0;
        return {
          isWater,
          kind: 'ocean',
          waterY: c.waterY,
          depthM: depth,
          flowX: -0.65,
          flowZ: 0.22,
          isBeachZone: signedSea <= 14 && signedSea > -c.beachWidthM,
          shoreDistM: signedSea,
          zoneId: c.id,
        };
      }
    } else if (c.mode === 'south_tip') {
      const shoreZ = getShorelineCoord(c, x);
      const signedSea = z - shoreZ;
      // Preserve Vivekananda Rock Island dry granite pedestal around (82000, 368360)
      const rockDist = Math.hypot(x - 82000, z - 368360);
      if (rockDist < 24) {
        return {
          isWater: false,
          kind: null,
          waterY: c.waterY,
          depthM: 0,
          flowX: 0,
          flowZ: 0,
          isBeachZone: false,
          shoreDistM: rockDist - 24,
        };
      }
      if (signedSea > -c.beachWidthM) {
        const isWater = signedSea > 0;
        const depth = isWater ? Math.min(4.5, 0.28 + signedSea * 0.042) : 0;
        return {
          isWater,
          kind: 'ocean',
          waterY: c.waterY,
          depthM: depth,
          flowX: 0.35,
          flowZ: -0.65,
          isBeachZone: signedSea <= 12 && signedSea > -c.beachWidthM,
          shoreDistM: signedSea,
          zoneId: c.id,
        };
      }
    } else if (c.mode === 'pamban_strait') {
      // Strait runs across x in [232320 + wave, 235120 + wave]
      const westShore = getShorelineCoord(c, z);
      const eastShore = westShore + 2780;
      const distFromWest = x - westShore;
      const distToEast = eastShore - x;
      const signedSea = Math.min(distFromWest, distToEast);
      if (signedSea > -c.beachWidthM) {
        const isWater = signedSea > 0;
        const depth = isWater ? Math.min(4.8, 0.35 + signedSea * 0.025) : 0;
        return {
          isWater,
          kind: 'ocean',
          waterY: c.waterY,
          depthM: depth,
          flowX: 0.12,
          flowZ: 0.82,
          isBeachZone: signedSea <= 14 && signedSea > -c.beachWidthM,
          shoreDistM: signedSea,
          zoneId: c.id,
        };
      }
    }
  }

  // 3. Rivers & Canals
  for (let i = 0; i < RIVERS_AND_CANALS.length; i++) {
    const r = RIVERS_AND_CANALS[i];
    const pts = r.points;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let j = 0; j < pts.length; j++) {
      if (pts[j].x < minX) minX = pts[j].x;
      if (pts[j].x > maxX) maxX = pts[j].x;
      if (pts[j].z < minZ) minZ = pts[j].z;
      if (pts[j].z > maxZ) maxZ = pts[j].z;
    }
    const pad = r.widthM + 30;
    if (x < minX - pad || x > maxX + pad || z < minZ - pad || z > maxZ + pad) continue;

    const info = pointToPolylineInfo(x, z, pts);
    const halfW = r.widthM * 0.5;
    if (info.dist <= halfW + 14) {
      const isWater = info.dist <= halfW;
      const centerFactor = Math.max(0, 1 - info.dist / halfW);
      return {
        isWater,
        kind: r.kind,
        waterY: r.waterY,
        depthM: isWater ? 0.35 + centerFactor * r.depthM : 0,
        flowX: info.tx,
        flowZ: info.tz,
        isBeachZone: !isWater,
        shoreDistM: halfW - info.dist,
        zoneId: r.id,
      };
    }
  }

  return {
    isWater: false,
    kind: null,
    waterY: 0,
    depthM: 0,
    flowX: 0,
    flowZ: 0,
    isBeachZone: false,
    shoreDistM: -999,
  };
}

/**
 * Shapes ground terrain elevation by carving riverbeds, canals, ocean seabeds,
 * dam reservoir basins, and sunken road underpasses cleanly underneath bridges.
 */
export function applyGeographicalGroundShaping(
  x: number,
  z: number,
  rawBaseTerrainY: number
): number {
  let elev = rawBaseTerrainY;

  // Carve sunken road underpasses (Lanka Corner, Madukkarai)
  for (let i = 0; i < UNDERPASS_STRUCTURES.length; i++) {
    const up = UNDERPASS_STRUCTURES[i];
    const dx = x - up.centerX;
    const dz = z - up.centerZ;
    if (Math.abs(dx) > up.halfLenM + 20 || Math.abs(dz) > up.halfLenM + 20) continue;
    const sinR = Math.sin(up.roadRotY);
    const cosR = Math.cos(up.roadRotY);
    const along = dx * sinR + dz * cosR;
    const lat = Math.abs(dx * cosR - dz * sinR);
    if (Math.abs(along) <= up.halfLenM && lat <= up.roadWidthM * 0.68) {
      const tAlong = 1 - Math.abs(along) / up.halfLenM;
      const profile = tAlong * tAlong * (3 - 2 * tAlong);
      const latBlend = 1 - smoothstep(up.roadWidthM * 0.48, up.roadWidthM * 0.68, lat);
      elev -= up.dipDepthM * profile * latBlend;
    }
  }

  // Shape Dam Reservoir Basin & Downstream Gorge
  for (let i = 0; i < DAMS_AND_RESERVOIRS.length; i++) {
    const dam = DAMS_AND_RESERVOIRS[i];
    const r = Math.hypot((x - dam.reservoirCenterX) / dam.reservoirRadiusX, (z - dam.reservoirCenterZ) / dam.reservoirRadiusZ);
    if (r < 1.08) {
      const basinDepth = (1 - smoothstep(0.68, 1.08, r)) * 6.5;
      elev = Math.max(-2.5, dam.waterY - basinDepth + (r > 0.92 ? (r - 0.92) * 18 : 0));
    }
  }

  // Carve Ocean Seabed & Sandy Beach Profile
  const waterInfo = getWaterSurfaceAt(x, z);
  if (waterInfo.kind === 'ocean') {
    if (waterInfo.isWater) {
      const bedDepth = Math.min(3.4, 0.35 + Math.max(0, waterInfo.shoreDistM) * 0.045);
      return Math.min(elev, waterInfo.waterY - bedDepth);
    }
    if (waterInfo.isBeachZone) {
      // Smooth sandy beach from waterY up to terrain elevation
      const beachFactor = smoothstep(-28, 0, waterInfo.shoreDistM);
      return Math.min(elev, Math.max(waterInfo.waterY + 0.08, (1 - beachFactor) * 1.45));
    }
  }

  // Carve Rivers & Canals cleanly below waterY
  if (waterInfo.kind === 'river' || waterInfo.kind === 'canal') {
    if (waterInfo.isWater) {
      const bankSmooth = smoothstep(0, 8, waterInfo.shoreDistM);
      return Math.min(elev, waterInfo.waterY - 0.35 - bankSmooth * (waterInfo.depthM - 0.35));
    }
    if (waterInfo.isBeachZone) {
      // Smooth bank rise from waterY to ground
      const bankSlope = 1 - smoothstep(-13, 0, waterInfo.shoreDistM);
      const bankY = waterInfo.waterY + 0.1 + bankSlope * Math.max(0.6, elev - waterInfo.waterY);
      return Math.min(elev, bankY);
    }
  }

  return elev;
}

export interface DrivableStructureHit {
  onStructure: boolean;
  spec: ElevatedStructureSpec | null;
  deckY: number;
  deckHeightAboveGround: number;
  isExpansionJoint: boolean;
  slopeSign: number;
  surfaceKind: 'bridge' | 'flyover' | 'dam_road' | 'ground';
  label: string;
}

/**
 * Evaluates whether (x, z) lies on an elevated bridge/flyover deck OR beneath one.
 * Passing `currentBusY` enables genuine multi-level separation:
 * - A bus driving under a flyover at groundY (~0m) stays on the ground road.
 * - A bus climbing the ramp (currentY rising smoothly with ramp) stays on the elevated deck.
 */
export function getDrivableStructureAt(
  x: number,
  z: number,
  groundY: number,
  currentBusY?: number
): DrivableStructureHit {
  for (let i = 0; i < ELEVATED_STRUCTURES.length; i++) {
    const st = ELEVATED_STRUCTURES[i];
    const totalHalf = st.halfSpanM + st.rampLengthM;
    const maxBound = totalHalf + st.deckWidthM + 10;
    const dx = x - st.centerX;
    const dz = z - st.centerZ;
    if (Math.abs(dx) > maxBound || Math.abs(dz) > maxBound) continue;

    const sinR = Math.sin(st.rotY);
    const cosR = Math.cos(st.rotY);
    const along = dx * sinR + dz * cosR;
    const lat = Math.abs(dx * cosR - dz * sinR);
    const halfW = st.deckWidthM * 0.5 + 0.8;

    if (Math.abs(along) <= totalHalf && lat <= halfW) {
      let rampFactor = 1.0;
      let slopeSign = 0;
      const absAlong = Math.abs(along);
      if (absAlong > st.halfSpanM) {
        const rampT = 1 - (absAlong - st.halfSpanM) / Math.max(1, st.rampLengthM);
        rampFactor = rampT * rampT * (3 - 2 * rampT);
        slopeSign = -Math.sign(along);
      }

      const targetDeckAboveWaterOrGround =
        st.waterSurfaceY !== undefined
          ? Math.max(groundY, st.waterSurfaceY + st.peakHeightM * rampFactor)
          : groundY + st.peakHeightM * rampFactor;

      const heightDiffAboveGround = targetDeckAboveWaterOrGround - groundY;

      // Multi-level check: if under-road exists & deck is high above ground & caller is near ground level, stay under!
      if (
        st.hasUnderRoad &&
        currentBusY !== undefined &&
        heightDiffAboveGround > 2.4 &&
        currentBusY < targetDeckAboveWaterOrGround - 2.3
      ) {
        continue;
      }

      // Expansion joint strips near start/end of center deck & regular bridge joints
      let isExpansionJoint = false;
      if (st.jointSpacingM && absAlong <= st.halfSpanM + 4) {
        const jSpacing = st.jointSpacingM;
        const distToJoint = Math.abs(((absAlong + jSpacing * 0.5) % jSpacing) - jSpacing * 0.5);
        if (distToJoint < 0.75) {
          isExpansionJoint = true;
        }
      }

      return {
        onStructure: true,
        spec: st,
        deckY: targetDeckAboveWaterOrGround,
        deckHeightAboveGround: heightDiffAboveGround,
        isExpansionJoint,
        slopeSign,
        surfaceKind: st.style === 'highway_flyover' ? 'flyover' : 'bridge',
        label: st.name,
      };
    }
  }

  return {
    onStructure: false,
    spec: null,
    deckY: groundY,
    deckHeightAboveGround: 0,
    isExpansionJoint: false,
    slopeSign: 0,
    surfaceKind: 'ground',
    label: '',
  };
}

export interface OverheadStructureInfo {
  underStructure: boolean;
  kind: 'flyover' | 'rail_overbridge' | 'tunnel' | 'footbridge' | null;
  shadowFactor: number; // 0..1 overhead shadow dimming
  echoFactor: number; // 0..1 acoustic reverberation
  tunnelFactor: number; // 0..1 enclosed rock tunnel
  clearanceM: number;
  structureName: string;
}

/**
 * Checks whether the bus at (x, z, busY) is beneath an overhead flyover,
 * railway underpass deck, pedestrian footbridge, or inside a rock-cut mountain tunnel.
 */
export function getOverheadStructureAt(
  x: number,
  z: number,
  busY: number
): OverheadStructureInfo {
  // 1. Check mountain tunnels first (strongest enclosure & shadow)
  for (let i = 0; i < TUNNEL_STRUCTURES.length; i++) {
    const t = TUNNEL_STRUCTURES[i];
    const dx = x - t.centerX;
    const dz = z - t.centerZ;
    if (Math.abs(dx) > t.lengthM && Math.abs(dz) > t.lengthM) continue;
    const sinR = Math.sin(t.rotY);
    const cosR = Math.cos(t.rotY);
    const along = Math.abs(dx * sinR + dz * cosR);
    const lat = Math.abs(dx * cosR - dz * sinR);
    const halfL = t.lengthM * 0.5;
    if (along <= halfL + 6 && lat <= t.widthM * 0.55) {
      const fade = 1 - smoothstep(halfL - 10, halfL + 6, along);
      return {
        underStructure: fade > 0.05,
        kind: 'tunnel',
        shadowFactor: Math.min(1, fade * 0.94),
        echoFactor: fade,
        tunnelFactor: fade,
        clearanceM: t.clearanceM,
        structureName: t.name,
      };
    }
  }

  // 2. Check railway & highway underpasses
  for (let i = 0; i < UNDERPASS_STRUCTURES.length; i++) {
    const u = UNDERPASS_STRUCTURES[i];
    const dx = x - u.centerX;
    const dz = z - u.centerZ;
    if (Math.abs(dx) > u.overheadDeckWidthM + 16 && Math.abs(dz) > u.overheadDeckWidthM + 16) continue;
    const sinR = Math.sin(u.roadRotY);
    const cosR = Math.cos(u.roadRotY);
    const along = Math.abs(dx * sinR + dz * cosR);
    const lat = Math.abs(dx * cosR - dz * sinR);
    const halfCover = u.overheadDeckWidthM * 0.5;
    if (along <= halfCover + 6 && lat <= u.overheadDeckLenM * 0.5) {
      const fade = 1 - smoothstep(halfCover - 2, halfCover + 6, along);
      return {
        underStructure: fade > 0.05,
        kind: u.hasRailwayTrack ? 'rail_overbridge' : 'flyover',
        shadowFactor: fade * 0.78,
        echoFactor: fade * 0.72,
        tunnelFactor: 0,
        clearanceM: u.clearanceM,
        structureName: u.name,
      };
    }
  }

  // 3. Check elevated highway flyovers when bus is driving BELOW the viaduct
  for (let i = 0; i < ELEVATED_STRUCTURES.length; i++) {
    const st = ELEVATED_STRUCTURES[i];
    if (!st.hasUnderRoad) continue;
    const dx = x - st.centerX;
    const dz = z - st.centerZ;
    if (Math.abs(dx) > st.halfSpanM + 20 || Math.abs(dz) > st.halfSpanM + 20) continue;
    const sinR = Math.sin(st.rotY);
    const cosR = Math.cos(st.rotY);
    const along = Math.abs(dx * sinR + dz * cosR);
    const lat = Math.abs(dx * cosR - dz * sinR);
    const deckWorldY = st.peakHeightM;
    if (along <= st.halfSpanM && lat <= st.deckWidthM * 0.5 + 5 && busY < deckWorldY - 2.3) {
      const edgeFade = 1 - smoothstep(st.deckWidthM * 0.42, st.deckWidthM * 0.5 + 5, lat);
      return {
        underStructure: edgeFade > 0.05,
        kind: 'flyover',
        shadowFactor: edgeFade * 0.72,
        echoFactor: edgeFade * 0.65,
        tunnelFactor: 0,
        clearanceM: Math.max(4.5, st.peakHeightM - 1.1),
        structureName: st.name,
      };
    }
  }

  // 4. Pedestrian Footbridges
  for (let i = 0; i < PEDESTRIAN_FOOTBRIDGES.length; i++) {
    const fob = PEDESTRIAN_FOOTBRIDGES[i];
    const dx = Math.abs(x - fob.centerX);
    const dz = Math.abs(z - fob.centerZ);
    if (dx < 14 && dz < 4.5 && busY < fob.clearanceM - 1.2) {
      const fade = 1 - smoothstep(1.2, 4.5, dz);
      return {
        underStructure: fade > 0.05,
        kind: 'footbridge',
        shadowFactor: fade * 0.42,
        echoFactor: fade * 0.3,
        tunnelFactor: 0,
        clearanceM: fob.clearanceM,
        structureName: fob.name,
      };
    }
  }

  return {
    underStructure: false,
    kind: null,
    shadowFactor: 0,
    echoFactor: 0,
    tunnelFactor: 0,
    clearanceM: 99,
    structureName: '',
  };
}

/**
 * Checks whether a prop/building lot collides with any water body, coastal surf,
 * dam reservoir, bridge ramp, flyover footprint, or tunnel portal.
 */
export function isInWaterOrStructureZone(x: number, z: number, padM: number = 8): boolean {
  const water = getWaterSurfaceAt(x, z);
  if (water.isWater || (water.kind === 'ocean' && water.shoreDistM > -22)) {
    return true;
  }
  if ((water.kind === 'river' || water.kind === 'canal') && water.shoreDistM > -padM) {
    return true;
  }

  for (let i = 0; i < DAMS_AND_RESERVOIRS.length; i++) {
    const dam = DAMS_AND_RESERVOIRS[i];
    if (Math.hypot(x - dam.x, z - dam.z) < 95 + padM) return true;
  }

  for (let i = 0; i < ELEVATED_STRUCTURES.length; i++) {
    const st = ELEVATED_STRUCTURES[i];
    const totalHalf = st.halfSpanM + st.rampLengthM + padM;
    const dx = x - st.centerX;
    const dz = z - st.centerZ;
    if (Math.abs(dx) > totalHalf + st.deckWidthM || Math.abs(dz) > totalHalf + st.deckWidthM) continue;
    const sinR = Math.sin(st.rotY);
    const cosR = Math.cos(st.rotY);
    const along = Math.abs(dx * sinR + dz * cosR);
    const lat = Math.abs(dx * cosR - dz * sinR);
    if (along <= totalHalf && lat <= st.deckWidthM * 0.5 + padM) {
      return true;
    }
  }

  for (let i = 0; i < TUNNEL_STRUCTURES.length; i++) {
    const t = TUNNEL_STRUCTURES[i];
    if (Math.hypot(x - t.centerX, z - t.centerZ) < t.lengthM * 0.55 + padM) {
      return true;
    }
  }

  return false;
}
