import {
  COASTAL_ZONES,
  DAMS_AND_RESERVOIRS,
  ELEVATED_STRUCTURES,
  PEDESTRIAN_FOOTBRIDGES,
  RIVERS_AND_CANALS,
  TUNNEL_STRUCTURES,
  UNDERPASS_STRUCTURES,
  applyGeographicalGroundShaping,
  getDrivableStructureAt,
  getOverheadStructureAt,
  getWaterSurfaceAt,
  isInWaterOrStructureZone,
} from './worldGeography';

export {
  COASTAL_ZONES,
  DAMS_AND_RESERVOIRS,
  ELEVATED_STRUCTURES,
  PEDESTRIAN_FOOTBRIDGES,
  RIVERS_AND_CANALS,
  TUNNEL_STRUCTURES,
  UNDERPASS_STRUCTURES,
  applyGeographicalGroundShaping,
  getDrivableStructureAt,
  getOverheadStructureAt,
  getWaterSurfaceAt,
  isInWaterOrStructureZone,
};

export type EnvironmentZone = 'city' | 'highway' | 'hill' | 'village' | 'coastal';

export type DistrictBiome =
  | 'coimbatore_industrial'
  | 'textile_kongu'
  | 'farmland_delta'
  | 'forest_ghat'
  | 'tea_estates'
  | 'coconut_grove'
  | 'temple_commercial'
  | 'coastal_windmills';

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

export type BusCategory =
  | 'mini_bus'
  | 'city_town'
  | 'low_floor_city'
  | 'gov_ordinary'
  | 'gov_express'
  | 'setc_long'
  | 'private_operator'
  | 'hill_bus';

export interface BusBodyDesignSpec {
  fasciaStyle:
    | 'classic_round'
    | 'mini_shuttle'
    | 'urban_metro'
    | 'low_floor_flat'
    | 'express_quad'
    | 'setc_swept'
    | 'luxury_aero'
    | 'hill_armored';
  windshieldStyle: 'split_classic' | 'single_panoramic' | 'raked_seamless';
  headlightStyle:
    | 'round_twin'
    | 'compact_rect'
    | 'urban_led_bar'
    | 'express_quad'
    | 'stacked_projector'
    | 'tri_led_aero';
  rearStyle:
    | 'classic_bar'
    | 'mini_compact'
    | 'urban_vented'
    | 'modern_led_pillar'
    | 'luxury_diffuser';
  interiorStyle:
    | 'ordinary_bench'
    | 'mini_shuttle'
    | 'town_standing'
    | 'low_floor_urban'
    | 'express_2x2'
    | 'setc_2x1'
    | 'sleeper_berth';
  dashStyle:
    | 'classic_leyland'
    | 'mini_pod'
    | 'urban_led'
    | 'low_floor_tft'
    | 'express_wraparound'
    | 'setc_executive'
    | 'luxury_glass';
  doorConfig: 'single_front' | 'twin_front_rear' | 'wide_front_center';
  axleConfig: '4x2 Short-WB' | '4x2 Standard' | '4x2 Low-Entry' | '6x2 Multi-Axle';
  seatingLayoutLabel: string;
  chassisTag: string;
  rearOverhangOffsetZ: number;
  roofCrownOffsetY: number;
  skirtDropOffsetY: number;
}

export interface BusLivery {
  id: string;
  busClass: string;
  busCategory?: BusCategory;
  operatorName?: string;
  serviceCode?: string;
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
  type:
    | 'toll'
    | 'petrol'
    | 'rail_crossing'
    | 'bridge'
    | 'rest_stop'
    | 'police_check'
    | 'construction'
    | 'speed_camera'
    | 'school_zone'
    | 'hospital'
    | 'flood_zone';
  name: string;
  x: number;
  z: number;
  axis: 'vertical' | 'horizontal';
  radius: number;
  fee?: number;
  maxSpeedKmh?: number;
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

export type RoadCategory =
  | 'nh_expressway'
  | 'nh_4lane'
  | 'sh_2lane'
  | 'bypass'
  | 'industrial'
  | 'village'
  | 'city'
  | 'ghat_mountain';

export interface CorridorNodePoint {
  x: number;
  z: number;
  townName?: string;
  junctionName?: string;
  flyoverHeightM?: number;
  underpassHeightM?: number;
  isRoundabout?: boolean;
  roundaboutRadius?: number;
}

export interface HighwayCorridorSpec {
  id: string;
  highwayCode: string;
  name: string;
  zone: EnvironmentZone;
  biome: DistrictBiome;
  roadCategory?: RoadCategory;
  noOvertaking?: boolean;
  lanes: 2 | 4 | 6;
  width: number;
  divided: boolean;
  speedLimitKmh: number;
  points: CorridorNodePoint[];
}

export interface CorridorSample {
  x: number;
  z: number;
  flyoverY: number;
  tx: number;
  tz: number;
  distFromStart: number;
  townName?: string;
  junctionName?: string;
}

export interface CorridorProjection {
  corridor: HighwayCorridorSpec;
  distSq: number;
  dist: number;
  projX: number;
  projZ: number;
  flyoverY: number;
  tx: number;
  tz: number;
  distFromStart: number;
  totalLength: number;
  nextTownName?: string;
  nextTownDistM?: number;
}

// Authentic 1:1 Meter Statewide Tamil Nadu Road Network (~430 km E-W x ~680 km N-S)
export const WORLD_SCALE = 60;

export const ROAD_NETWORK = {
  verticalX: [-28800, -14400, 0, 14400, 28800] as readonly number[],
  horizontalZ: [-31200, -15600, 0, 15600, 31200] as readonly number[],
  gridMinX: -37200,
  gridMaxX: 37200,
  gridMinZ: -39600,
  gridMaxZ: 39600,
  roadWidth: 20, // 20m divided 4-lane highways & city boulevards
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
  minX: -85000,
  maxX: 345000,
  minZ: -290000,
  maxZ: 390000,
};

/**
 * Legacy inner-Kongu curved ghat hairpins connected into the inner trunk grid.
 */
export const CURVED_ROADS: CurvedRoadSegment[] = [
  {
    id: 'ghat_ooty_hairpins',
    name: 'Kallar–MTP Foothill Bypass Curve',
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
    name: 'Pollachi–Aliyar Estate Bypass Curve',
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
    name: 'Kongu South Ring Ridge Link',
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
 * Statewide Tamil Nadu Real-Distance Intercity Highway Corridors (1 unit = 1 meter).
 * Continuous, interconnected roads spanning ~700 km N-S and ~420 km E-W.
 */
export const HIGHWAY_CORRIDORS: HighwayCorridorSpec[] = [
  // 1. NH-544 Six-Lane Expressway: Coimbatore (Karumathampatti) -> Avinashi -> Perundurai -> Erode -> Sankari -> Salem (~167 km)
  {
    id: 'nh544_cbt_salem',
    highwayCode: 'NH-544',
    name: 'NH-544 Salem Six-Lane Expressway',
    zone: 'highway',
    biome: 'textile_kongu',
    roadCategory: 'nh_expressway',
    lanes: 6,
    width: 26,
    divided: true,
    speedLimitKmh: 100,
    points: [
      { x: 14400, z: -15600, junctionName: 'Karumathampatti Interchange' },
      { x: 18500, z: -19500, townName: 'Karumathampatti' },
      { x: 24000, z: -22000, townName: 'Avinashi', junctionName: 'Avinashi Bypass Circle', isRoundabout: true, roundaboutRadius: 34 },
      { x: 35000, z: -26800, flyoverHeightM: 5.5, junctionName: 'Chengapalli Flyover' },
      { x: 44500, z: -29200, townName: 'Vijayamangalam' },
      { x: 54000, z: -32000, townName: 'Perundurai', junctionName: 'Perundurai SIPCOT Interchange', isRoundabout: true, roundaboutRadius: 32 },
      { x: 64500, z: -33200, townName: 'Chithode' },
      { x: 74000, z: -34000, townName: 'Erode', junctionName: 'Erode Ring Road', isRoundabout: true, roundaboutRadius: 34 },
      { x: 84000, z: -39500, townName: 'Bhavani', flyoverHeightM: 6.0, junctionName: 'Cauvery Four-Lane Bridge' },
      { x: 96000, z: -47000, townName: 'Sankari' },
      { x: 116000, z: -55500, townName: 'Vaikundam' },
      { x: 136000, z: -64000, townName: 'Salem', junctionName: 'Salem Kondalampatti Roundabout', isRoundabout: true, roundaboutRadius: 38 },
    ],
  },
  // 2. NH-181 Nilgiri Ghat Highway: Coimbatore (MTP Gate) -> Mettupalayam -> Kallar -> 36-Hairpin Ascent -> Coonoor -> Ooty (~88 km)
  {
    id: 'nh181_cbt_ooty',
    highwayCode: 'NH-181',
    name: 'NH-181 Nilgiri 36-Hairpin Ghat Road',
    zone: 'hill',
    biome: 'tea_estates',
    roadCategory: 'ghat_mountain',
    noOvertaking: true,
    lanes: 2,
    width: 13,
    divided: false,
    speedLimitKmh: 45,
    points: [
      { x: -14400, z: -31200, junctionName: 'Karamadai Highway Gate' },
      { x: -17200, z: -36500, townName: 'Karamadai' },
      { x: -20500, z: -41500, townName: 'Mettupalayam', junctionName: 'MTP Railway Gate Circle' },
      { x: -26500, z: -47500, townName: 'Kallar' },
      // 36-Hairpin Nilgiri climb switching back naturally up the slope
      { x: -30200, z: -49200 },
      { x: -28200, z: -52400 },
      { x: -33100, z: -54000 },
      { x: -30900, z: -57400, townName: 'Burliar' },
      { x: -36200, z: -59200 },
      { x: -34300, z: -62600 },
      { x: -38500, z: -64500, townName: 'Coonoor' },
      { x: -42800, z: -68200, townName: 'Wellington' },
      { x: -46800, z: -72500, townName: 'Ketti Valley' },
      { x: -51000, z: -78000, townName: 'Ooty' },
    ],
  },
  // 3. NH-83 Kongu–Palani Highway: Coimbatore (Kinathukadavu) -> Pollachi -> Udumalpet -> Palani (~108 km)
  {
    id: 'nh83_cbt_palani',
    highwayCode: 'NH-83',
    name: 'NH-83 Pollachi–Udumalpet–Palani Coconut Corridor',
    zone: 'village',
    biome: 'coconut_grove',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 18,
    divided: true,
    speedLimitKmh: 80,
    points: [
      { x: -14400, z: 15600, junctionName: 'Kinathukadavu Junction' },
      { x: -16200, z: 26800, townName: 'Kinathukadavu' },
      { x: -18000, z: 39000, townName: 'Pollachi', junctionName: 'Pollachi Outer Ring', isRoundabout: true, roundaboutRadius: 30 },
      { x: -4500, z: 46500, townName: 'Gomangalam' },
      { x: 8000, z: 52000, townName: 'Udumalpet' },
      { x: 24500, z: 56200, townName: 'Madathukulam' },
      { x: 42000, z: 60000, townName: 'Palani', junctionName: 'Palani Bypass Circle', isRoundabout: true, roundaboutRadius: 30 },
    ],
  },
  // 3B. Pollachi -> Valparai 40-Hairpin Western Ghats Forest Highway (~54 km)
  {
    id: 'sh78_pollachi_valparai',
    highwayCode: 'SH-78',
    name: 'SH-78 Aliyar–Valparai 40-Hairpin Estate Road',
    zone: 'hill',
    biome: 'forest_ghat',
    roadCategory: 'ghat_mountain',
    noOvertaking: true,
    lanes: 2,
    width: 12,
    divided: false,
    speedLimitKmh: 38,
    points: [
      { x: -18000, z: 39000, townName: 'Pollachi' },
      { x: -24800, z: 46500, townName: 'Aliyar Dam' },
      { x: -30200, z: 50500 },
      { x: -27500, z: 54500 },
      { x: -34800, z: 57200 },
      { x: -32200, z: 61500, townName: 'Waterfall Estate' },
      { x: -38500, z: 64200 },
      { x: -42000, z: 68000, townName: 'Valparai' },
    ],
  },
  // 4. Tiruppur Textile Loop: Avinashi -> Tiruppur -> Perundurai + Sulur -> Tiruppur
  {
    id: 'nh381_avinashi_tiruppur_perundurai',
    highwayCode: 'NH-381',
    name: 'NH-381 Avinashi–Tiruppur–Perundurai Textile Corridor',
    zone: 'city',
    biome: 'textile_kongu',
    roadCategory: 'city',
    lanes: 4,
    width: 20,
    divided: true,
    speedLimitKmh: 70,
    points: [
      { x: 24000, z: -22000, townName: 'Avinashi' },
      { x: 26400, z: -15200, flyoverHeightM: 4.5, junctionName: 'Pushpa Flyover' },
      { x: 28000, z: -8000, townName: 'Tiruppur', junctionName: 'Tiruppur Kangeyam Cross', isRoundabout: true, roundaboutRadius: 30 },
      { x: 39500, z: -18200, townName: 'Uthukuli' },
      { x: 54000, z: -32000, townName: 'Perundurai' },
    ],
  },
  {
    id: 'sh19_sulur_tiruppur',
    highwayCode: 'SH-19',
    name: 'SH-19 Sulur–Palladam–Tiruppur Link',
    zone: 'highway',
    biome: 'textile_kongu',
    roadCategory: 'sh_2lane',
    lanes: 4,
    width: 18,
    divided: true,
    speedLimitKmh: 70,
    points: [
      { x: 14400, z: 0, junctionName: 'Sulur Flyover' },
      { x: 21500, z: -3200, townName: 'Mangalam' },
      { x: 28000, z: -8000, townName: 'Tiruppur' },
    ],
  },
  // 5. NH-44 / NH-81 Salem -> Namakkal -> Karur -> Trichy (~154 km)
  {
    id: 'nh44_salem_karur_trichy',
    highwayCode: 'NH-44/81',
    name: 'NH-44 & NH-81 Salem–Namakkal–Karur–Trichy Corridor',
    zone: 'highway',
    biome: 'farmland_delta',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 22,
    divided: true,
    speedLimitKmh: 90,
    points: [
      { x: 136000, z: -64000, townName: 'Salem' },
      { x: 139500, z: -39500, townName: 'Rasipuram' },
      { x: 142000, z: -14000, townName: 'Namakkal', junctionName: 'Namakkal Bypass', isRoundabout: true, roundaboutRadius: 32 },
      { x: 137500, z: 4500, townName: 'Velur', flyoverHeightM: 5.5, junctionName: 'Cauvery Bridge Velur' },
      { x: 132000, z: 22000, townName: 'Karur', junctionName: 'Karur Grand Circle', isRoundabout: true, roundaboutRadius: 34 },
      { x: 162000, z: 33500, townName: 'Kulithalai' },
      { x: 194000, z: 42000, townName: 'Trichy', junctionName: 'Trichy Central Ring', isRoundabout: true, roundaboutRadius: 38 },
    ],
  },
  // 5B. NH-81 Erode -> Karur Delta Connector (~64 km)
  {
    id: 'nh81_erode_karur',
    highwayCode: 'NH-81',
    name: 'NH-81 Erode–Kodumudi–Karur Cauvery Road',
    zone: 'highway',
    biome: 'farmland_delta',
    roadCategory: 'sh_2lane',
    lanes: 4,
    width: 18,
    divided: true,
    speedLimitKmh: 80,
    points: [
      { x: 74000, z: -34000, townName: 'Erode' },
      { x: 103000, z: -7500, townName: 'Kodumudi' },
      { x: 132000, z: 22000, townName: 'Karur' },
    ],
  },
  // 6. NH-83 / SH-21 Coimbatore -> Sulur -> Dharapuram -> Dindigul -> Madurai (~214 km)
  {
    id: 'sh21_cbt_dharapuram_madurai',
    highwayCode: 'NH-83/SH-21',
    name: 'Coimbatore–Dharapuram–Dindigul–Madurai Corridor',
    zone: 'highway',
    biome: 'temple_commercial',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 20,
    divided: true,
    speedLimitKmh: 80,
    points: [
      { x: 14400, z: 0, junctionName: 'Sulur Airport Road' },
      { x: 34000, z: 12000, townName: 'Palladam' },
      { x: 60000, z: 28000, townName: 'Dharapuram', isRoundabout: true, roundaboutRadius: 28 },
      { x: 83000, z: 54000, townName: 'Oddanchatram' },
      { x: 104000, z: 82000, townName: 'Dindigul', junctionName: 'Dindigul Four-Way Bypass', isRoundabout: true, roundaboutRadius: 34 },
      { x: 115000, z: 109000, townName: 'Vadipatti' },
      { x: 124000, z: 134000, townName: 'Madurai', junctionName: 'Madurai Mattuthavani Ring', isRoundabout: true, roundaboutRadius: 38 },
      { x: 122000, z: 140000, townName: 'Madurai Periyar' },
    ],
  },
  // 6B. Dharapuram <-> Palani <-> Dindigul & Karur <-> Dindigul NH-44
  {
    id: 'nh83_dharapuram_palani_dindigul',
    highwayCode: 'NH-83',
    name: 'NH-83 Dharapuram–Palani–Dindigul Temple Highway',
    zone: 'village',
    biome: 'coconut_grove',
    roadCategory: 'sh_2lane',
    lanes: 4,
    width: 18,
    divided: true,
    speedLimitKmh: 75,
    points: [
      { x: 60000, z: 28000, townName: 'Dharapuram' },
      { x: 42000, z: 60000, townName: 'Palani' },
      { x: 74000, z: 71000, townName: 'Oddanchatram' },
      { x: 104000, z: 82000, townName: 'Dindigul' },
    ],
  },
  {
    id: 'sh156_palani_kodaikanal_dindigul',
    highwayCode: 'SH-156',
    name: 'Palani–Kodaikanal Silver Cascade Mountain Ghat',
    zone: 'hill',
    biome: 'forest_ghat',
    roadCategory: 'ghat_mountain',
    noOvertaking: true,
    lanes: 2,
    width: 12,
    divided: false,
    speedLimitKmh: 40,
    points: [
      { x: 42000, z: 60000, townName: 'Palani' },
      { x: 54000, z: 74000, townName: 'Perumalmalai' },
      { x: 61500, z: 84000 },
      { x: 57800, z: 92000 },
      { x: 72000, z: 102000, townName: 'Kodaikanal' },
      { x: 89000, z: 92000, townName: 'Batlagundu' },
      { x: 104000, z: 82000, townName: 'Dindigul' },
    ],
  },
  {
    id: 'nh44_karur_dindigul',
    highwayCode: 'NH-44',
    name: 'NH-44 Karur–Dindigul Express Link',
    zone: 'highway',
    biome: 'farmland_delta',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 20,
    divided: true,
    speedLimitKmh: 90,
    points: [
      { x: 132000, z: 22000, townName: 'Karur' },
      { x: 118000, z: 52000, townName: 'Aravakurichi' },
      { x: 104000, z: 82000, townName: 'Dindigul' },
    ],
  },
  {
    id: 'nh183_dindigul_theni_madurai',
    highwayCode: 'NH-183',
    name: 'NH-183 Western Ghats Theni Valley Loop',
    zone: 'village',
    biome: 'coconut_grove',
    roadCategory: 'village',
    lanes: 2,
    width: 14,
    divided: false,
    speedLimitKmh: 60,
    points: [
      { x: 104000, z: 82000, townName: 'Dindigul' },
      { x: 88000, z: 106000, townName: 'Periyakulam' },
      { x: 78000, z: 124000, townName: 'Theni' },
      { x: 100000, z: 132000, townName: 'Usilampatti' },
      { x: 122000, z: 140000, townName: 'Madurai Periyar' },
    ],
  },
  // 7. NH-544 West Interstate: Coimbatore (Walayar Gate) -> Palakkad (~54 km total from Gandhipuram/Ukkadam)
  {
    id: 'nh544_cbt_palakkad',
    highwayCode: 'NH-544',
    name: 'NH-544 Walayar–Palakkad Interstate Pass',
    zone: 'highway',
    biome: 'forest_ghat',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 20,
    divided: true,
    speedLimitKmh: 80,
    points: [
      { x: -28800, z: 15600, junctionName: 'Ettimadai Gate' },
      { x: -41500, z: 16800, townName: 'Walayar Checkpost' },
      { x: -50500, z: 17500, townName: 'Kanjikode' },
      { x: -58000, z: 18000, townName: 'Palakkad' },
    ],
  },
  // 8. NH-45 / NH-38 Grand Southern Trunk: Chennai CMBT -> Tambaram -> Villupuram -> Trichy -> Madurai (~462 km)
  {
    id: 'nh45_chennai_trichy_madurai',
    highwayCode: 'NH-45/38',
    name: 'NH-45 & NH-38 Grand Southern Trunk Express Corridor',
    zone: 'highway',
    biome: 'temple_commercial',
    roadCategory: 'nh_expressway',
    lanes: 6,
    width: 26,
    divided: true,
    speedLimitKmh: 100,
    points: [
      { x: 318000, z: -260000, townName: 'Chennai CMBT', junctionName: 'Koyambedu Flyover', flyoverHeightM: 6.0 },
      { x: 310000, z: -236000, townName: 'Tambaram', junctionName: 'Tambaram GST Flyover', flyoverHeightM: 5.0 },
      { x: 294000, z: -194000, townName: 'Chengalpattu' },
      { x: 277000, z: -154000, townName: 'Tindivanam' },
      { x: 258000, z: -112000, townName: 'Villupuram', junctionName: 'Vikravandi / Villupuram Bypass', isRoundabout: true, roundaboutRadius: 36 },
      { x: 242000, z: -72000, townName: 'Ulundurpet' },
      { x: 224000, z: -22000, townName: 'Perambalur' },
      { x: 208000, z: 14000, townName: 'Samayapuram', flyoverHeightM: 5.5, junctionName: 'Kaveri Grand Viaduct' },
      { x: 194000, z: 42000, townName: 'Trichy' },
      { x: 171000, z: 74000, townName: 'Viralimalai' },
      { x: 148000, z: 105000, townName: 'Melur' },
      { x: 124000, z: 134000, townName: 'Madurai Mattuthavani' },
    ],
  },
  // 8B. NH-48 / NH-79 Salem <-> Chennai & Salem <-> Villupuram Connectors
  {
    id: 'nh48_salem_chennai',
    highwayCode: 'NH-48',
    name: 'NH-48 Salem–Vellore–Chennai Capital Expressway',
    zone: 'highway',
    biome: 'coimbatore_industrial',
    roadCategory: 'nh_expressway',
    lanes: 6,
    width: 24,
    divided: true,
    speedLimitKmh: 100,
    points: [
      { x: 136000, z: -64000, townName: 'Salem' },
      { x: 164000, z: -118000, townName: 'Krishnagiri', isRoundabout: true, roundaboutRadius: 34 },
      { x: 208000, z: -166000, townName: 'Vellore' },
      { x: 262000, z: -204000, townName: 'Kanchipuram', flyoverHeightM: 4.5, junctionName: 'Kanchipuram Underpass Overbridge' },
      { x: 310000, z: -236000, townName: 'Tambaram' },
    ],
  },
  {
    id: 'nh79_salem_villupuram',
    highwayCode: 'NH-79',
    name: 'NH-79 Salem–Attur–Villupuram Link',
    zone: 'highway',
    biome: 'farmland_delta',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 18,
    divided: true,
    speedLimitKmh: 80,
    points: [
      { x: 136000, z: -64000, townName: 'Salem' },
      { x: 196000, z: -88000, townName: 'Kallakurichi' },
      { x: 258000, z: -112000, townName: 'Villupuram' },
    ],
  },
  // 9. NH-44 South Corridor: Madurai -> Tirunelveli -> Nagercoil -> Kanyakumari (~244 km)
  {
    id: 'nh44_madurai_kanyakumari',
    highwayCode: 'NH-44',
    name: 'NH-44 Madurai–Tirunelveli–Nagercoil–Kanyakumari Cape Highway',
    zone: 'coastal',
    biome: 'coastal_windmills',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 22,
    divided: true,
    speedLimitKmh: 90,
    points: [
      { x: 122000, z: 140000, townName: 'Madurai Periyar' },
      { x: 114000, z: 182000, townName: 'Virudhunagar' },
      { x: 102000, z: 238000, townName: 'Kovilpatti' },
      { x: 90000, z: 294000, townName: 'Tirunelveli', junctionName: 'Vannarpettai Bridge', flyoverHeightM: 5.0, isRoundabout: true, roundaboutRadius: 32 },
      { x: 79000, z: 324000, townName: 'Nanguneri' },
      { x: 68000, z: 354000, townName: 'Nagercoil', junctionName: 'Nagercoil Vadasery Circle', isRoundabout: true, roundaboutRadius: 28 },
      { x: 82000, z: 368000, townName: 'Kanyakumari' },
    ],
  },
  // 9B. NH-87 Madurai -> Ramanathapuram -> Rameswaram Pamban Viaduct (~132 km)
  {
    id: 'nh87_madurai_rameswaram',
    highwayCode: 'NH-87',
    name: 'NH-87 Madurai–Pamban Sea Viaduct Coastal Highway',
    zone: 'coastal',
    biome: 'coastal_windmills',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 18,
    divided: true,
    speedLimitKmh: 80,
    points: [
      { x: 122000, z: 140000, townName: 'Madurai Periyar' },
      { x: 162000, z: 148000, townName: 'Paramakudi' },
      { x: 204000, z: 156000, townName: 'Ramanathapuram', isRoundabout: true, roundaboutRadius: 28 },
      { x: 232000, z: 162000, townName: 'Mandapam', flyoverHeightM: 8.5, junctionName: 'Pamban Sea Bridge' },
      { x: 248000, z: 166000, townName: 'Rameswaram' },
    ],
  },
  // 10. NH-83 Cauvery Delta Corridor: Trichy -> Thuvakudi -> Vallam -> Thanjavur (~56 km)
  {
    id: 'nh83_trichy_thanjavur',
    highwayCode: 'NH-83',
    name: 'NH-83 Trichy–Thanjavur Cauvery Delta Highway',
    zone: 'highway',
    biome: 'farmland_delta',
    roadCategory: 'nh_4lane',
    lanes: 4,
    width: 20,
    divided: true,
    speedLimitKmh: 85,
    points: [
      { x: 194000, z: 42000, townName: 'Trichy' },
      { x: 210000, z: 43200, townName: 'Thuvakudi', junctionName: 'BHEL Industrial Overpass', flyoverHeightM: 4.5 },
      { x: 224000, z: 44200, townName: 'Sengipatti' },
      { x: 236000, z: 45200, townName: 'Vallam', isRoundabout: true, roundaboutRadius: 28 },
      { x: 248000, z: 46000, townName: 'Thanjavur', junctionName: 'Thanjavur New Bus Stand Ring', isRoundabout: true, roundaboutRadius: 34 },
    ],
  },
  // 11. NH-36 / NH-536 Delta–Coastal Link: Thanjavur -> Pudukkottai -> Karaikudi -> Ramanathapuram (~122 km)
  {
    id: 'nh36_thanjavur_ramnad',
    highwayCode: 'NH-36',
    name: 'NH-36 Thanjavur–Pudukkottai–Ramanathapuram Corridor',
    zone: 'village',
    biome: 'farmland_delta',
    roadCategory: 'sh_2lane',
    lanes: 2,
    width: 15,
    divided: false,
    speedLimitKmh: 70,
    points: [
      { x: 248000, z: 46000, townName: 'Thanjavur' },
      { x: 229000, z: 72000, townName: 'Gandarvakottai' },
      { x: 212000, z: 96000, townName: 'Pudukkottai', junctionName: 'Pudukkottai Central Circle', isRoundabout: true, roundaboutRadius: 30 },
      { x: 208000, z: 125000, townName: 'Karaikudi', flyoverHeightM: 4.5, junctionName: 'Chettinad Rail Overbridge' },
      { x: 204000, z: 156000, townName: 'Ramanathapuram' },
    ],
  },
  // 12. NH-181 / NH-766 Interstate Forest Ghat: Ooty -> Gudalur -> Mudumalai -> Bandipur -> Nanjangud -> Mysore (~122 km)
  {
    id: 'nh181_ooty_mysore',
    highwayCode: 'NH-181/766',
    name: 'NH-181 & NH-766 Ooty–Gudalur–Bandipur–Mysore Forest Ghat',
    zone: 'hill',
    biome: 'forest_ghat',
    roadCategory: 'ghat_mountain',
    noOvertaking: true,
    lanes: 2,
    width: 12,
    divided: false,
    speedLimitKmh: 42,
    points: [
      { x: -51000, z: -78000, townName: 'Ooty' },
      { x: -57500, z: -83500, townName: 'Pykara' },
      { x: -61800, z: -87200 },
      { x: -59200, z: -90500, townName: 'Naduvattam' },
      { x: -65800, z: -93500 },
      { x: -66000, z: -98000, townName: 'Gudalur', junctionName: 'Gudalur Nilgiri Checkpost', isRoundabout: true, roundaboutRadius: 26 },
      { x: -62500, z: -114000, townName: 'Mudumalai' },
      { x: -59000, z: -130000, townName: 'Bandipur Forest' },
      { x: -56500, z: -149000, townName: 'Gundlupet' },
      { x: -55000, z: -169000, townName: 'Nanjangud', flyoverHeightM: 4.5, junctionName: 'Kabini River Bridge' },
      { x: -54000, z: -188000, townName: 'Mysore', junctionName: 'Mysore Suburban Bus Terminus', isRoundabout: true, roundaboutRadius: 34 },
    ],
  },
  // 13. Coimbatore Outer L&T Bypass Corridor: Walayar Gate -> Eachanari -> Sulur -> Avinashi (~64 km)
  {
    id: 'cbt_lnt_bypass',
    highwayCode: 'BYP-544',
    name: 'Coimbatore L&T Outer Ring & Southern Bypass',
    zone: 'highway',
    biome: 'coimbatore_industrial',
    roadCategory: 'bypass',
    lanes: 4,
    width: 22,
    divided: true,
    speedLimitKmh: 90,
    points: [
      { x: -28800, z: 15600, junctionName: 'Madukkarai Bypass Underpass', underpassHeightM: 5.5 },
      { x: -18500, z: 22600, townName: 'Eachanari', flyoverHeightM: 5.0, junctionName: 'Eachanari Bypass Flyover' },
      { x: -4000, z: 23800, townName: 'Chettipalayam' },
      { x: 14400, z: 15600, junctionName: 'Palladam Bypass Circle', isRoundabout: true, roundaboutRadius: 30 },
      { x: 28800, z: 0, flyoverHeightM: 5.0, junctionName: 'Neelambur East Bypass Overpass' },
      { x: 24000, z: -22000, townName: 'Avinashi' },
    ],
  },
  // 14. Coimbatore Kurichi SIDCO Industrial Estate Connector
  {
    id: 'cbt_kurichi_sidco_industrial',
    highwayCode: 'IND-SIDCO',
    name: 'Kurichi SIDCO & Athupalam Industrial Estate Road',
    zone: 'city',
    biome: 'coimbatore_industrial',
    roadCategory: 'industrial',
    lanes: 4,
    width: 18,
    divided: true,
    speedLimitKmh: 60,
    points: [
      { x: -14400, z: 15600, junctionName: 'Eachanari SIDCO Gate' },
      { x: -7200, z: 8600, townName: 'Kurichi SIDCO' },
      { x: 0, z: 0, junctionName: 'Singanallur Ring Industrial Cross' },
    ],
  },
  // 15. Kongu Rural Village Connector: Pollachi -> Negamam -> Gudimangalam -> Dharapuram (~82 km)
  {
    id: 'kongu_village_pollachi_dharapuram',
    highwayCode: 'VR-KNG',
    name: 'Pollachi–Negamam–Dharapuram Rural Village Road',
    zone: 'village',
    biome: 'coconut_grove',
    roadCategory: 'village',
    lanes: 2,
    width: 12,
    divided: false,
    speedLimitKmh: 55,
    points: [
      { x: -18000, z: 39000, townName: 'Pollachi' },
      { x: -4000, z: 34200, townName: 'Negamam Village' },
      { x: 22000, z: 31500, townName: 'Gudimangalam' },
      { x: 60000, z: 28000, townName: 'Dharapuram' },
    ],
  },
];

// Memoized Catmull-Rom spline samples per corridor (pure math, safe in Node tests & browser)
const _corridorSampleCache = new Map<string, CorridorSample[]>();
const _corridorBBoxCache = new Map<string, { minX: number; maxX: number; minZ: number; maxZ: number }>();
const _corridorTotalLenCache = new Map<string, number>();

function evalCatmullRomScalar(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export function getCorridorSamples(corridorId: string): CorridorSample[] {
  const cached = _corridorSampleCache.get(corridorId);
  if (cached) return cached;

  const spec = HIGHWAY_CORRIDORS.find((c) => c.id === corridorId);
  if (!spec || spec.points.length < 2) return [];

  const pts = spec.points;
  const samples: CorridorSample[] = [];
  let accumDist = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const chord = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    // Higher sample density on curved ghat hairpins/flyovers; efficient ~450m spacing on highway straights
    const stepSize = spec.zone === 'hill' ? 120 : 420;
    const subCount = Math.max(4, Math.min(48, Math.ceil(chord / stepSize)));

    for (let s = 0; s < subCount; s++) {
      const t = s / subCount;
      const x = evalCatmullRomScalar(p0.x, p1.x, p2.x, p3.x, t);
      const z = evalCatmullRomScalar(p0.z, p1.z, p2.z, p3.z, t);
      const flyoverY = 0;

      if (samples.length > 0) {
        const prev = samples[samples.length - 1];
        accumDist += Math.hypot(x - prev.x, z - prev.z);
      }

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;

      samples.push({
        x,
        z,
        flyoverY,
        tx: 0,
        tz: 1,
        distFromStart: accumDist,
        townName: s === 0 ? p1.townName : undefined,
        junctionName: s === 0 ? p1.junctionName : undefined,
      });
    }
  }

  const last = pts[pts.length - 1];
  if (samples.length > 0) {
    const prev = samples[samples.length - 1];
    accumDist += Math.hypot(last.x - prev.x, last.z - prev.z);
  }
  if (last.x < minX) minX = last.x;
  if (last.x > maxX) maxX = last.x;
  if (last.z < minZ) minZ = last.z;
  if (last.z > maxZ) maxZ = last.z;
  samples.push({
    x: last.x,
    z: last.z,
    flyoverY: 0,
    tx: 0,
    tz: 1,
    distFromStart: accumDist,
    townName: last.townName,
    junctionName: last.junctionName,
  });

  // Compute unit tangents across all samples
  for (let i = 0; i < samples.length; i++) {
    const a = samples[Math.max(0, i - 1)];
    const b = samples[Math.min(samples.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    samples[i].tx = dx / len;
    samples[i].tz = dz / len;
  }

  _corridorSampleCache.set(corridorId, samples);
  _corridorBBoxCache.set(corridorId, { minX, maxX, minZ, maxZ });
  _corridorTotalLenCache.set(corridorId, accumDist);
  return samples;
}

// Warm bbox & length cache lazily on first query
function ensureCorridorCached(id: string) {
  if (!_corridorSampleCache.has(id)) {
    getCorridorSamples(id);
  }
}

export function getNearestHighwayCorridor(x: number, z: number, maxMargin: number = 18): CorridorProjection | null {
  let best: CorridorProjection | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < HIGHWAY_CORRIDORS.length; i++) {
    const c = HIGHWAY_CORRIDORS[i];
    ensureCorridorCached(c.id);
    const bbox = _corridorBBoxCache.get(c.id)!;
    const margin = c.width * 0.5 + maxMargin;
    if (
      x < bbox.minX - margin ||
      x > bbox.maxX + margin ||
      z < bbox.minZ - margin ||
      z > bbox.maxZ + margin
    ) {
      continue;
    }

    const samples = _corridorSampleCache.get(c.id)!;
    const totalLength = _corridorTotalLenCache.get(c.id) || 1;
    const marginSq = margin * margin;

    for (let j = 0; j < samples.length - 1; j++) {
      const a = samples[j];
      const b = samples[j + 1];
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
      if (dSq <= marginSq && dSq < bestDistSq) {
        bestDistSq = dSq;
        const segLen = Math.sqrt(lenSq);
        const curDist = a.distFromStart + segLen * t;
        // Find next named town ahead or behind depending on corridor orientation
        let nextTownName: string | undefined;
        let nextTownDistM: number | undefined;
        for (let k = j + 1; k < samples.length; k++) {
          if (samples[k].townName) {
            nextTownName = samples[k].townName;
            nextTownDistM = Math.max(0, samples[k].distFromStart - curDist);
            break;
          }
        }
        best = {
          corridor: c,
          distSq: dSq,
          dist: Math.sqrt(dSq),
          projX: px,
          projZ: pz,
          flyoverY: a.flyoverY + (b.flyoverY - a.flyoverY) * t,
          tx: abx / segLen,
          tz: abz / segLen,
          distFromStart: curDist,
          totalLength,
          nextTownName,
          nextTownDistM,
        };
      }
    }
  }
  return best;
}

export function getDistrictBiomeAt(x: number, z: number): DistrictBiome {
  if (x <= -22000 && z <= -44000) return 'tea_estates';
  if (x <= -32000 && z >= 12000) return 'forest_ghat';
  if (x >= 180000 && z >= 110000) return 'coastal_windmills';
  if (z >= 260000) return 'coastal_windmills';
  if (x >= 18000 && x <= 115000 && z >= -52000 && z <= 4000) return 'textile_kongu';
  if (x >= 95000 && x <= 215000 && z >= -75000 && z <= 65000) return 'farmland_delta';
  if (x >= -26000 && x <= 55000 && z >= 26000 && z <= 78000) return 'coconut_grove';
  if (x >= 90000 || z <= -120000) return 'temple_commercial';
  return 'coimbatore_industrial';
}

let _geographyAlignedToSplines = false;

/**
 * Aligns curved-corridor bridges & mountain tunnels once to exact Catmull-Rom
 * road centerline samples so every portal and viaduct deck aligns seamlessly.
 */
export function ensureGeographyAlignedToCorridors(): void {
  if (_geographyAlignedToSplines) return;
  _geographyAlignedToSplines = true;

  const gridSnapIds = new Set([
    'struct_noyyal_ukkadam',
    'struct_noyyal_west',
    'struct_noyyal_center',
    'struct_noyyal_east',
    'flyover_cbt_avinashi',
    'flyover_cbt_neelambur_byp',
  ]);

  for (let i = 0; i < ELEVATED_STRUCTURES.length; i++) {
    const st = ELEVATED_STRUCTURES[i];
    if (gridSnapIds.has(st.id)) continue;
    const hit = getNearestHighwayCorridor(st.centerX, st.centerZ, 380);
    if (hit) {
      st.centerX = hit.projX;
      st.centerZ = hit.projZ;
      st.rotY = Math.atan2(hit.tx, hit.tz);
    }
  }

  for (let i = 0; i < TUNNEL_STRUCTURES.length; i++) {
    const tn = TUNNEL_STRUCTURES[i];
    const hit = getNearestHighwayCorridor(tn.centerX, tn.centerZ, 380);
    if (hit) {
      tn.centerX = hit.projX;
      tn.centerZ = hit.projZ;
      tn.rotY = Math.atan2(hit.tx, hit.tz);
    }
  }
}

export function getRawBaseTerrainHeight(x: number, z: number): number {
  const smoothstep = (edge0: number, edge1: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  const sx = x / WORLD_SCALE;
  const sz = z / WORLD_SCALE;

  // 1. Nilgiri Hills & Ooty Summit (Kallar -> Coonoor -> Ooty + descent NW through Gudalur/Mudumalai to Mysore plateau)
  const nilX = smoothstep(-220, -455, sx);
  const nilZ = smoothstep(-220, -485, sz);
  const mysoreDescent = 1 - smoothstep(-1420, -2500, sz) * 0.56;
  const nilgiriBase = nilX * nilZ * 95.0 * mysoreDescent;
  const ootySummit = smoothstep(-400, -760, sx) * smoothstep(-740, -1180, sz) * 92.0 * (1 - smoothstep(-1420, -2200, sz) * 0.72);

  // 2. Valparai / Anaimalai Western Ghats (SW corridor)
  const valX = smoothstep(-360, -640, sx);
  const valZ = smoothstep(660, 980, sz) * (1 - smoothstep(1260, 1540, sz));
  const valparaiLift = valX * valZ * 96.0;

  // 2B. Legacy Valparai ridge kept gently elevated
  const legacyVal = smoothstep(-440, -565, sx) * smoothstep(260, 390, sz) * (1 - smoothstep(465, 585, sz)) * 68.0;

  // 3. Kodaikanal / Palani Hills plateau
  const kodX = smoothstep(820, 1080, sx) * (1 - smoothstep(1380, 1650, sx));
  const kodZ = smoothstep(1150, 1520, sz) * (1 - smoothstep(1820, 2100, sz));
  const kodaiLift = kodX * kodZ * 92.0;

  // 4. Subtle undulating countryside swells outside trunk road medians
  const undulation =
    Math.sin(x * 0.0022) * Math.cos(z * 0.0021) * 1.4 +
    Math.sin((x + z) * 0.0012) * 0.9;

  const inInnerGridX = z >= ROAD_NETWORK.gridMinZ && z <= ROAD_NETWORK.gridMaxZ;
  const inInnerGridZ = x >= ROAD_NETWORK.gridMinX && x <= ROAD_NETWORK.gridMaxX;
  const nearMajorTrunk =
    (inInnerGridX && ROAD_NETWORK.verticalX.some((vx) => Math.abs(x - vx) < 16)) ||
    (inInnerGridZ && ROAD_NETWORK.horizontalZ.some((hz) => Math.abs(z - hz) < 16));
  const swellFactor = nearMajorTrunk ? 0.16 : 1.0;

  return Math.max(
    0,
    nilgiriBase + ootySummit + Math.max(valparaiLift, legacyVal) + kodaiLift + Math.max(0, undulation * swellFactor)
  );
}

/**
 * Ground terrain elevation including carved riverbeds, canals, ocean seabeds,
 * dam reservoir basins, and sunken road underpasses (ignores elevated bridge decks).
 */
export function getGroundTerrainHeight(x: number, z: number): number {
  ensureGeographyAlignedToCorridors();
  return applyGeographicalGroundShaping(x, z, getRawBaseTerrainHeight(x, z));
}

export interface DrivableSurfaceQuery {
  y: number;
  groundY: number;
  onElevatedStructure: boolean;
  surfaceKind: 'ground' | 'bridge' | 'flyover' | 'dam_road';
  isExpansionJoint: boolean;
  underStructure: boolean;
  overheadKind: 'flyover' | 'rail_overbridge' | 'tunnel' | 'footbridge' | null;
  shadowFactor: number;
  echoFactor: number;
  tunnelFactor: number;
  clearanceM: number;
  structureName: string;
  waterDepthM: number;
  inDeepWater: boolean;
}

/**
 * Multi-level drivable surface query:
 * Handles ground roads, carved riverbeds/seabeds, single-level river/sea bridges,
 * and multi-level flyovers (driving BOTH atop viaduct deck AND underneath on lower arterial).
 */
export function getDrivableSurfaceInfo(x: number, z: number, currentBusY?: number): DrivableSurfaceQuery {
  const groundY = getGroundTerrainHeight(x, z);
  const structHit = getDrivableStructureAt(x, z, groundY, currentBusY);
  const y = structHit.onStructure ? structHit.deckY : groundY;
  const overhead = getOverheadStructureAt(x, z, y);
  const water = getWaterSurfaceAt(x, z);
  const waterDepthM = !structHit.onStructure && water.isWater ? Math.max(0, water.waterY - groundY) : 0;

  return {
    y,
    groundY,
    onElevatedStructure: structHit.onStructure,
    surfaceKind: structHit.surfaceKind,
    isExpansionJoint: structHit.isExpansionJoint,
    underStructure: overhead.underStructure,
    overheadKind: overhead.kind,
    shadowFactor: overhead.shadowFactor,
    echoFactor: overhead.echoFactor,
    tunnelFactor: overhead.tunnelFactor,
    clearanceM: overhead.clearanceM,
    structureName: structHit.onStructure ? structHit.label : overhead.structureName,
    waterDepthM,
    inDeepWater: waterDepthM > 0.35,
  };
}

/**
 * Backward-compatible terrain height query:
 * Returns ground elevation + single-level river/sea/canal bridge deck elevation
 * (while keeping multi-level `hasUnderRoad` flyovers separate so lower roads stay level).
 */
export function getTerrainHeight(x: number, z: number): number {
  const groundY = getGroundTerrainHeight(x, z);
  const structHit = getDrivableStructureAt(x, z, groundY, undefined);
  if (structHit.onStructure && structHit.spec && !structHit.spec.hasUnderRoad) {
    return structHit.deckY;
  }
  return groundY;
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
  if (z >= ROAD_NETWORK.gridMinZ && z <= ROAD_NETWORK.gridMaxZ) {
    for (let i = 0; i < ROAD_NETWORK.verticalX.length; i++) {
      if (Math.abs(x - ROAD_NETWORK.verticalX[i]) <= 9.8) {
        onTrunkRoad = true;
        break;
      }
    }
  }
  if (!onTrunkRoad && x >= ROAD_NETWORK.gridMinX && x <= ROAD_NETWORK.gridMaxX) {
    for (let i = 0; i < ROAD_NETWORK.horizontalZ.length; i++) {
      if (Math.abs(z - ROAD_NETWORK.horizontalZ[i]) <= 9.8) {
        onTrunkRoad = true;
        break;
      }
    }
  }

  const elev = getTerrainHeight(x, z);
  const corridorHit = !onTrunkRoad ? getNearestHighwayCorridor(x, z, 1.5) : null;

  if (corridorHit) {
    if (corridorHit.corridor.zone === 'hill' || elev > 22) {
      return SURFACE_PROFILES.ghat_hill;
    }
    if (corridorHit.corridor.lanes >= 4) {
      return SURFACE_PROFILES.smooth_asphalt;
    }
    return SURFACE_PROFILES.rough_asphalt;
  }

  if (onTrunkRoad) {
    if (elev > 12) {
      return SURFACE_PROFILES.ghat_hill;
    }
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
  expresswaySpeedLimitKmh: 100,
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

export const HEADLIGHT_STYLES = [
  { id: 'halogen', name: 'Warm Quartz Halogen', hex: 0xfff5db, beamHex: 0xfef08a, cssHex: '#fef08a' },
  { id: 'xenon', name: 'Cool Xenon HID 6000K', hex: 0xe0f2fe, beamHex: 0xbae6fd, cssHex: '#bae6fd' },
  { id: 'amber_drl', name: 'Ghat Amber Fog & DRL', hex: 0xfde68a, beamHex: 0xf59e0b, cssHex: '#fbbf24' },
] as const;

export const MIRROR_STYLES = [
  { id: 'tnstc_black', name: 'Matte Black Tubular', stalkHex: 0x18181b, shellHex: 0x111827, cssHex: '#18181b' },
  { id: 'highway_chrome', name: 'Highway Polished Chrome', stalkHex: 0xd4d4d8, shellHex: 0xe5e7eb, cssHex: '#e5e7eb' },
  { id: 'champagne_exec', name: 'Champagne Gold Trim', stalkHex: 0xa98a4e, shellHex: 0x222329, cssHex: '#c8a45b' },
] as const;

export const TYRE_STYLES = [
  { id: 'std_highway', name: 'Standard Commercial Black', sidewallHex: 0x18181b, cssHex: '#18181b' },
  { id: 'gold_ring', name: 'SETC Gold Pinstripe', sidewallHex: 0xc8a45b, cssHex: '#c8a45b' },
  { id: 'whitewall_classic', name: 'Heritage Whitewall', sidewallHex: 0xf5f3ed, cssHex: '#f5f3ed' },
] as const;

export const DASH_ACCESSORIES = [
  { id: 'none', name: 'Clean Factory Cowl', desc: 'Unobstructed Ashok Leyland dashboard surface' },
  { id: 'brass_idol', name: 'Brass Ganesha Idol', desc: 'Traditional auspicious Tamil Nadu dashboard centerpiece' },
  { id: 'jasmine_garland', name: 'Madurai Jasmine Garland', desc: 'Fragrant jasmine & marigold mirror swag' },
  { id: 'digital_clock', name: 'Champagne Digital Clock', desc: 'Illuminated amber-gold trip timer & cabin thermometer' },
] as const;

export const BUS_LIVERIES: BusLivery[] = [
  {
    id: 'tnstc_ordinary',
    busClass: 'TNSTC Ordinary',
    busCategory: 'gov_ordinary',
    operatorName: 'TNSTC Coimbatore Division',
    serviceCode: '3D',
    name: 'TNSTC Town Ordinary',
    tagline: 'தமிழ்நாடு அரசு போக்குவரத்துக் கழகம் • Classic Ordinary',
    primaryColor: '#059669',
    secondaryColor: '#facc15',
    accentColor: '#ffffff',
    bodyColorHex: 0x059669,
    stripeColorHex: 0xfacc15,
    roofColorHex: 0xf3f4f6,
    hornDefault: 0,
    ledTamil: 'காந்திபுரம் ➔ உக்கடம்',
    ledEnglish: 'COIMBATORE ORDINARY 3D',
    defaultReg: 'TN 38 N 1402',
  },
  {
    id: 'tnstc_mofussil',
    busClass: 'Mofussil Intercity',
    busCategory: 'gov_ordinary',
    operatorName: 'TNSTC Salem & Erode Division',
    serviceCode: '204B',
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
    busCategory: 'gov_express',
    operatorName: 'TNSTC Express Wing',
    serviceCode: 'EXP-12',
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
    busCategory: 'gov_express',
    operatorName: 'TNSTC Deluxe Operations',
    serviceCode: 'DLX-43',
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
    busCategory: 'setc_long',
    operatorName: 'State Express Transport Corp (SETC)',
    serviceCode: 'SETC-301',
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
    busCategory: 'setc_long',
    operatorName: 'State Express Transport Corp (SETC)',
    serviceCode: 'SETC-SL9',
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
    busCategory: 'private_operator',
    operatorName: 'Kongu Travels Private Ltd',
    serviceCode: 'PVT-777',
    name: 'Express Intercity Semi-Sleeper',
    tagline: 'நெடுஞ்சாலை விரைவு • Private Express Highway Charger',
    primaryColor: '#ea580c',
    secondaryColor: '#18181b',
    accentColor: '#facc15',
    bodyColorHex: 0xea580c,
    stripeColorHex: 0x18181b,
    roofColorHex: 0xf8fafc,
    hornDefault: 3,
    ledTamil: 'பொள்ளாச்சி ➔ கோவை ➔ சேலம்',
    ledEnglish: 'POLLACHI ➔ COIMBATORE ➔ SALEM',
    isSleeper: true,
    defaultReg: 'TN 38 CQ 7777',
  },
  {
    id: 'private_luxury_volvo',
    busClass: 'Private Luxury',
    busCategory: 'private_operator',
    operatorName: 'Kaveri Tours & Travels',
    serviceCode: 'LUX-999',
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
  {
    id: 'tnstc_town_metro',
    busClass: 'Town City Bus',
    busCategory: 'city_town',
    operatorName: 'TNSTC Coimbatore Town Metro',
    serviceCode: '11G',
    name: 'TNSTC Kovai Metro Town Bus',
    tagline: 'மாநகர டவுன் பஸ் • Twin-Door Low-Step Urban Commuter',
    primaryColor: '#be185d',
    secondaryColor: '#fef08a',
    accentColor: '#ffffff',
    bodyColorHex: 0xbe185d,
    stripeColorHex: 0xfef08a,
    roofColorHex: 0xf8fafc,
    hornDefault: 0,
    ledTamil: 'காந்திபுரம் ➔ சிங்காநல்லூர் ➔ உக்கடம்',
    ledEnglish: '11G KOVAI TOWN METRO',
    defaultReg: 'TN 38 N 3107',
  },
  {
    id: 'tnstc_nilgiri_hill',
    busClass: 'Nilgiri Hill Bus',
    busCategory: 'hill_bus',
    operatorName: 'TNSTC Nilgiri Ghat Wing',
    serviceCode: 'GH-36',
    name: 'Nilgiri Ghat Mountain Special',
    tagline: 'மலைப்பாதை சிறப்பு பஸ் • Short-Wheelbase Hairpin Climber',
    primaryColor: '#15803d',
    secondaryColor: '#facc15',
    accentColor: '#ffffff',
    bodyColorHex: 0x166534,
    stripeColorHex: 0xfacc15,
    roofColorHex: 0xf1f5f9,
    hornDefault: 1,
    ledTamil: 'மேட்டுப்பாளையம் ➔ குன்னூர் ➔ ஊட்டி',
    ledEnglish: 'NILGIRI GHAT 36-HAIRPIN',
    defaultReg: 'TN 43 N 0774',
  },
  {
    id: 'tnstc_mini_bus',
    busClass: 'Mini Bus',
    busCategory: 'mini_bus',
    operatorName: 'TNSTC Gramiya Feeder Service',
    serviceCode: 'M-18',
    name: 'TNSTC Gramiya Mini Shuttle',
    tagline: 'கிராமிய மினி பஸ் • Agile Compact Feeder Coach',
    primaryColor: '#0d9488',
    secondaryColor: '#fde047',
    accentColor: '#ffffff',
    bodyColorHex: 0x0d9488,
    stripeColorHex: 0xfde047,
    roofColorHex: 0xf8fafc,
    hornDefault: 0,
    ledTamil: 'பொள்ளாச்சி ➔ கிணத்துக்கடவு',
    ledEnglish: 'GRAMIYA MINI SHUTTLE M-18',
    defaultReg: 'TN 38 N 5214',
  },
  {
    id: 'mtc_low_floor',
    busClass: 'Low-Floor AC City',
    busCategory: 'low_floor_city',
    operatorName: 'MTC Chennai Metro Division',
    serviceCode: 'M70-LF',
    name: 'Chennai MTC Low-Floor AC City',
    tagline: 'தாழ்தள மாநகர ஏசி பஸ் • Wide-Entry Kneeling Metro Liner',
    primaryColor: '#0369a1',
    secondaryColor: '#38bdf8',
    accentColor: '#fde047',
    bodyColorHex: 0x0369a1,
    stripeColorHex: 0x38bdf8,
    roofColorHex: 0xe0f2fe,
    hornDefault: 2,
    ledTamil: 'கோயம்பேடு ➔ கிண்டி ➔ அடையாறு',
    ledEnglish: 'MTC LOW-FLOOR AC M70',
    defaultReg: 'TN 01 N 9402',
  },
];

export function getBusDesignSpec(livery: BusLivery): BusBodyDesignSpec {
  const cat = livery.busCategory || 'gov_ordinary';
  if (livery.id === 'private_luxury_volvo') {
    return {
      fasciaStyle: 'luxury_aero',
      windshieldStyle: 'raked_seamless',
      headlightStyle: 'tri_led_aero',
      rearStyle: 'luxury_diffuser',
      interiorStyle: 'setc_2x1',
      dashStyle: 'luxury_glass',
      doorConfig: 'single_front',
      axleConfig: '6x2 Multi-Axle',
      seatingLayoutLabel: '2+1 Executive Recliner',
      chassisTag: '6x2 Multi-Axle Panorama',
      rearOverhangOffsetZ: -0.92,
      roofCrownOffsetY: 0.08,
      skirtDropOffsetY: -0.04,
    };
  }
  if (livery.isSleeper) {
    return {
      fasciaStyle: 'setc_swept',
      windshieldStyle: 'raked_seamless',
      headlightStyle: 'stacked_projector',
      rearStyle: 'modern_led_pillar',
      interiorStyle: 'sleeper_berth',
      dashStyle: cat === 'private_operator' ? 'luxury_glass' : 'setc_executive',
      doorConfig: 'single_front',
      axleConfig: '4x2 Standard',
      seatingLayoutLabel: 'Double-Tier Sleeper Berths',
      chassisTag: 'High-Deck AC Sleeper',
      rearOverhangOffsetZ: -0.75,
      roofCrownOffsetY: 0.24,
      skirtDropOffsetY: -0.02,
    };
  }
  switch (cat) {
    case 'mini_bus':
      return {
        fasciaStyle: 'mini_shuttle',
        windshieldStyle: 'split_classic',
        headlightStyle: 'compact_rect',
        rearStyle: 'mini_compact',
        interiorStyle: 'mini_shuttle',
        dashStyle: 'mini_pod',
        doorConfig: 'single_front',
        axleConfig: '4x2 Short-WB',
        seatingLayoutLabel: '2+1 Compact Shuttle',
        chassisTag: '7.6m Short-WB Feeder',
        rearOverhangOffsetZ: 1.25,
        roofCrownOffsetY: -0.08,
        skirtDropOffsetY: 0.03,
      };
    case 'low_floor_city':
      return {
        fasciaStyle: 'low_floor_flat',
        windshieldStyle: 'single_panoramic',
        headlightStyle: 'urban_led_bar',
        rearStyle: 'modern_led_pillar',
        interiorStyle: 'low_floor_urban',
        dashStyle: 'low_floor_tft',
        doorConfig: 'wide_front_center',
        axleConfig: '4x2 Low-Entry',
        seatingLayoutLabel: 'Perimeter 2+1 & Standing Bay',
        chassisTag: '400mm Low-Entry Kneeling',
        rearOverhangOffsetZ: -0.1,
        roofCrownOffsetY: 0.02,
        skirtDropOffsetY: -0.14,
      };
    case 'city_town':
      return {
        fasciaStyle: 'urban_metro',
        windshieldStyle: 'single_panoramic',
        headlightStyle: 'urban_led_bar',
        rearStyle: 'urban_vented',
        interiorStyle: 'town_standing',
        dashStyle: 'urban_led',
        doorConfig: 'twin_front_rear',
        axleConfig: '4x2 Standard',
        seatingLayoutLabel: 'Twin-Door 3+2 & Standees',
        chassisTag: '11.0m Twin-Door Metro',
        rearOverhangOffsetZ: 0,
        roofCrownOffsetY: 0,
        skirtDropOffsetY: -0.03,
      };
    case 'hill_bus':
      return {
        fasciaStyle: 'hill_armored',
        windshieldStyle: 'split_classic',
        headlightStyle: 'round_twin',
        rearStyle: 'classic_bar',
        interiorStyle: 'express_2x2',
        dashStyle: 'classic_leyland',
        doorConfig: 'single_front',
        axleConfig: '4x2 Short-WB',
        seatingLayoutLabel: '2+2 High-Grip Ghat',
        chassisTag: '9.2m Lifted Ghat Frame',
        rearOverhangOffsetZ: 0.65,
        roofCrownOffsetY: 0.02,
        skirtDropOffsetY: 0.08,
      };
    case 'gov_express':
      return {
        fasciaStyle: 'express_quad',
        windshieldStyle: 'split_classic',
        headlightStyle: 'express_quad',
        rearStyle: 'urban_vented',
        interiorStyle: 'express_2x2',
        dashStyle: 'express_wraparound',
        doorConfig: 'single_front',
        axleConfig: '4x2 Standard',
        seatingLayoutLabel: '2+2 High-Back Express',
        chassisTag: '12.0m Express Aero Frame',
        rearOverhangOffsetZ: -0.28,
        roofCrownOffsetY: 0.02,
        skirtDropOffsetY: 0,
      };
    case 'setc_long':
      return {
        fasciaStyle: 'setc_swept',
        windshieldStyle: 'raked_seamless',
        headlightStyle: 'stacked_projector',
        rearStyle: 'modern_led_pillar',
        interiorStyle: 'setc_2x1',
        dashStyle: 'setc_executive',
        doorConfig: 'single_front',
        axleConfig: '4x2 Standard',
        seatingLayoutLabel: '2+1 Executive Push-Back',
        chassisTag: '12.5m Long-Haul Cruiser',
        rearOverhangOffsetZ: -0.58,
        roofCrownOffsetY: 0.04,
        skirtDropOffsetY: -0.02,
      };
    case 'private_operator':
      return {
        fasciaStyle: 'luxury_aero',
        windshieldStyle: 'raked_seamless',
        headlightStyle: 'tri_led_aero',
        rearStyle: 'luxury_diffuser',
        interiorStyle: 'setc_2x1',
        dashStyle: 'luxury_glass',
        doorConfig: 'single_front',
        axleConfig: '4x2 Standard',
        seatingLayoutLabel: '2+1 Executive Semi-Sleeper',
        chassisTag: '13.2m Intercity Coach',
        rearOverhangOffsetZ: -0.7,
        roofCrownOffsetY: 0.06,
        skirtDropOffsetY: -0.03,
      };
    default:
      return {
        fasciaStyle: 'classic_round',
        windshieldStyle: 'split_classic',
        headlightStyle: 'round_twin',
        rearStyle: 'classic_bar',
        interiorStyle: 'ordinary_bench',
        dashStyle: 'classic_leyland',
        doorConfig: 'single_front',
        axleConfig: '4x2 Standard',
        seatingLayoutLabel: '3+2 Classic Ordinary',
        chassisTag: 'Viking Front-Engine 4x2',
        rearOverhangOffsetZ: livery.id === 'tnstc_mofussil' ? -0.18 : 0,
        roofCrownOffsetY: 0,
        skirtDropOffsetY: 0,
      };
  }
}

export const HIGHWAY_FACILITIES: HighwayFacility[] = [
  // FASTag Toll Plazas across every major National Highway
  { id: 'toll_nh544', type: 'toll', name: 'Neelambur NH-544 FASTag Toll', x: 8000, z: -15600, axis: 'horizontal', radius: 18, fee: 35 },
  { id: 'toll_vijayamangalam', type: 'toll', name: 'Vijayamangalam Six-Lane FASTag', x: 44500, z: -29200, axis: 'horizontal', radius: 18, fee: 55 },
  { id: 'toll_vaikundam', type: 'toll', name: 'Vaikundam Salem NH-544 Toll', x: 116000, z: -55500, axis: 'horizontal', radius: 18, fee: 50 },
  { id: 'toll_nh48', type: 'toll', name: 'Krishnagiri NH-48 Toll Plaza', x: 164000, z: -118000, axis: 'horizontal', radius: 18, fee: 65 },
  { id: 'toll_vikravandi', type: 'toll', name: 'Vikravandi GST Road Toll', x: 268000, z: -134000, axis: 'vertical', radius: 18, fee: 60 },
  { id: 'toll_paranur', type: 'toll', name: 'Paranur Chengalpattu FASTag', x: 294000, z: -194000, axis: 'vertical', radius: 18, fee: 55 },
  { id: 'toll_trichy_samayapuram', type: 'toll', name: 'Samayapuram Trichy FASTag', x: 208000, z: 14000, axis: 'vertical', radius: 18, fee: 50 },
  { id: 'toll_nh44_south', type: 'toll', name: 'Kappalur Madurai FASTag Plaza', x: 118000, z: 162000, axis: 'vertical', radius: 18, fee: 45 },
  { id: 'toll_nanguneri', type: 'toll', name: 'Nanguneri Southern FASTag', x: 79000, z: 324000, axis: 'vertical', radius: 18, fee: 40 },
  { id: 'toll_walayar', type: 'toll', name: 'Walayar Interstate Toll Plaza', x: -38000, z: 16450, axis: 'horizontal', radius: 18, fee: 45 },

  // Petrol & Diesel Bunks spaced across all highways (essential for 400+ km trips!)
  { id: 'petrol_kovai', type: 'petrol', name: 'Bharat Petroleum Kongu Bunk', x: -14386, z: -3600, axis: 'vertical', radius: 18 },
  { id: 'petrol_avinashi', type: 'petrol', name: 'IndianOil Avinashi Highway Bunk', x: 24000, z: -22000, axis: 'horizontal', radius: 18 },
  { id: 'petrol_erode', type: 'petrol', name: 'HP Erode Chithode Diesel Plaza', x: 64500, z: -33200, axis: 'horizontal', radius: 18 },
  { id: 'petrol_salem_west', type: 'petrol', name: 'HP Sankari NH-544 Diesel Hub', x: 96000, z: -47000, axis: 'horizontal', radius: 18 },
  { id: 'petrol_namakkal', type: 'petrol', name: 'IndianOil Namakkal Bypass Bunk', x: 142000, z: -14000, axis: 'vertical', radius: 18 },
  { id: 'petrol_trichy', type: 'petrol', name: 'IndianOil Kaveri Bunk (Trichy)', x: 194000, z: 42000, axis: 'vertical', radius: 18 },
  { id: 'petrol_vellore', type: 'petrol', name: 'Bharat Petroleum Vellore NH-48 Bunk', x: 208000, z: -166000, axis: 'horizontal', radius: 18 },
  { id: 'petrol_ulundurpet', type: 'petrol', name: 'IndianOil Ulundurpet GST Bunk', x: 242000, z: -72000, axis: 'vertical', radius: 18 },
  { id: 'petrol_villupuram', type: 'petrol', name: 'HP Villupuram Bypass Diesel', x: 258000, z: -112000, axis: 'vertical', radius: 18 },
  { id: 'petrol_perambalur', type: 'petrol', name: 'HP Perambalur Highway Bunk', x: 224000, z: -22000, axis: 'vertical', radius: 18 },
  { id: 'petrol_dindigul_south', type: 'petrol', name: 'Bharat Petroleum Dindigul Hub', x: 104000, z: 82000, axis: 'vertical', radius: 18 },
  { id: 'petrol_madurai', type: 'petrol', name: 'HP Madurai Ring Road Diesel Hub', x: 124000, z: 134000, axis: 'vertical', radius: 18 },
  { id: 'petrol_kovilpatti', type: 'petrol', name: 'IndianOil Kovilpatti Diesel Hub', x: 102000, z: 238000, axis: 'vertical', radius: 18 },
  { id: 'petrol_mtp_foot', type: 'petrol', name: 'HP Kallar Foothills Diesel', x: -26500, z: -47500, axis: 'vertical', radius: 18 },
  { id: 'petrol_pollachi_south', type: 'petrol', name: 'Bharat Petroleum Pollachi Bunk', x: -18000, z: 39000, axis: 'vertical', radius: 18 },
  { id: 'petrol_dharapuram', type: 'petrol', name: 'IndianOil Dharapuram SH-21 Bunk', x: 60000, z: 28000, axis: 'horizontal', radius: 18 },
  { id: 'petrol_ramanathapuram', type: 'petrol', name: 'IndianOil Ramnad Coastal Bunk', x: 204000, z: 156000, axis: 'horizontal', radius: 18 },

  // Landmark River Bridges, Dams & Railway Crossings
  { id: 'bridge_noyyal_ukkadam', type: 'bridge', name: 'Noyyal River Concrete Viaduct (Coimbatore)', x: -14400, z: 2450, axis: 'vertical', radius: 28 },
  { id: 'bridge_bhavani_mtp', type: 'bridge', name: 'Bhavani Steel Truss Bridge (Mettupalayam)', x: -22200, z: -43400, axis: 'vertical', radius: 28 },
  { id: 'bridge_aliyar_dam', type: 'bridge', name: 'Aliyar Dam Spillway & Reservoir Viewpoint (SH-78)', x: -24800, z: 46500, axis: 'horizontal', radius: 32 },
  { id: 'bridge_bhavani', type: 'bridge', name: 'Bhavani–Cauvery NH-544 Four-Lane Bridge', x: 84000, z: -39500, axis: 'horizontal', radius: 28 },
  { id: 'bridge_kaveri', type: 'bridge', name: 'Cauvery Heritage Bridge (Velur)', x: 137500, z: 4500, axis: 'vertical', radius: 28 },
  { id: 'bridge_trichy_kaveri', type: 'bridge', name: 'Grand Kaveri–Kollidam Viaduct (Trichy)', x: 208000, z: 14550, axis: 'vertical', radius: 28 },
  { id: 'bridge_vaigai', type: 'bridge', name: 'Vaigai River Highway Bridge (Madurai)', x: 123000, z: 137000, axis: 'vertical', radius: 28 },
  { id: 'bridge_thamirabarani', type: 'bridge', name: 'Thamirabarani River Bridge (Tirunelveli)', x: 90000, z: 294320, axis: 'vertical', radius: 28 },
  { id: 'bridge_pamban', type: 'bridge', name: 'Pamban Cable-Stayed Sea Bridge (Rameswaram)', x: 233700, z: 162410, axis: 'horizontal', radius: 36 },
  { id: 'rail_central', type: 'rail_crossing', name: 'Southern Railway Crossing (Palladam)', x: 34000, z: 12000, axis: 'horizontal', radius: 16 },
  { id: 'rail_south', type: 'rail_crossing', name: 'Madurai–Tirunelveli Rail Gate', x: 114000, z: 182000, axis: 'vertical', radius: 16 },
  { id: 'rail_erode_west', type: 'rail_crossing', name: 'Erode–Karur Railway Gate', x: 103000, z: -7500, axis: 'horizontal', radius: 16 },

  // Highway Rest Plazas & Tea Stalls spaced every ~80–120 km along all corridors
  { id: 'rest_perundurai', type: 'rest_stop', name: 'A2B Perundurai Highway Motel (80 km Stop)', x: 54000, z: -32000, axis: 'horizontal', radius: 22 },
  { id: 'rest_salem', type: 'rest_stop', name: 'Salem Yercaud Highway Plaza & Tea Stall', x: 136000, z: -64000, axis: 'horizontal', radius: 22 },
  { id: 'rest_pollachi', type: 'rest_stop', name: 'Anaimalai Coconut Chai Plaza (Pollachi)', x: -18000, z: 39000, axis: 'vertical', radius: 22 },
  { id: 'rest_udumalpet', type: 'rest_stop', name: 'Udumalpet Palm Grove Rest Stop', x: 8000, z: 52000, axis: 'horizontal', radius: 22 },
  { id: 'rest_namakkal', type: 'rest_stop', name: 'Namakkal Highway Chai Motel', x: 140000, z: -26000, axis: 'vertical', radius: 22 },
  { id: 'rest_ulundurpet', type: 'rest_stop', name: 'Saravana Bhavan GST Highway Plaza (Ulundurpet)', x: 242000, z: -72000, axis: 'vertical', radius: 22 },
  { id: 'rest_chengalpattu', type: 'rest_stop', name: 'Chengalpattu NH-45 Rest & Food Court', x: 294000, z: -194000, axis: 'vertical', radius: 22 },
  { id: 'rest_viralimalai', type: 'rest_stop', name: 'Viralimalai NH-38 Highway Plaza', x: 171000, z: 74000, axis: 'vertical', radius: 22 },
  { id: 'rest_virudhunagar', type: 'rest_stop', name: 'Virudhunagar Parotta & Chai Plaza', x: 114000, z: 182000, axis: 'vertical', radius: 22 },
  { id: 'rest_nagercoil', type: 'rest_stop', name: 'Nagercoil Windmill View Highway Plaza', x: 68000, z: 354000, axis: 'vertical', radius: 22 },
  { id: 'rest_krishnagiri', type: 'rest_stop', name: 'Krishnagiri NH-48 Highway Food Court', x: 186000, z: -142000, axis: 'horizontal', radius: 22 },
  { id: 'rest_kallakurichi', type: 'rest_stop', name: 'Kallakurichi NH-79 Tea Plaza', x: 196000, z: -88000, axis: 'horizontal', radius: 22 },

  // Police Checkposts & Roadwork Zones
  { id: 'police_nh44', type: 'police_check', name: 'TN Traffic Police Checkpost (Ukkadam)', x: -14400, z: 7800, axis: 'vertical', radius: 16 },
  { id: 'police_walayar', type: 'police_check', name: 'Walayar TN–Kerala Border Checkpost', x: -41500, z: 16800, axis: 'horizontal', radius: 18 },
  { id: 'police_south', type: 'police_check', name: 'Tirunelveli Highway Patrol', x: 90000, z: 294000, axis: 'vertical', radius: 18 },
  { id: 'police_north', type: 'police_check', name: 'Krishnagiri Interstate Patrol', x: 164000, z: -118000, axis: 'horizontal', radius: 18 },
  { id: 'police_bandipur', type: 'police_check', name: 'Mudumalai–Bandipur Forest Checkpost', x: -62500, z: -114000, axis: 'vertical', radius: 18 },
  { id: 'const_central', type: 'construction', name: 'Avinashi Road Flyover Work (Slow)', x: -7200, z: -15600, axis: 'horizontal', radius: 18 },
  { id: 'const_trichy_bypass', type: 'construction', name: 'Trichy Ring Road Widening Zone', x: 14400, z: -4200, axis: 'vertical', radius: 18 },
  { id: 'const_madurai_east', type: 'construction', name: 'Sulur–Palladam Bypass Work', x: 21000, z: 15600, axis: 'horizontal', radius: 18 },

  // Extended Thanjavur, Delta, Ooty-Mysore & Bypass Facilities
  { id: 'toll_vallam_nh83', type: 'toll', name: 'Vallam Thanjavur NH-83 FASTag', x: 236000, z: 45200, axis: 'horizontal', radius: 18, fee: 45 },
  { id: 'toll_lnt_bypass', type: 'toll', name: 'Madukkarai–Eachanari L&T Bypass Toll', x: -18500, z: 22600, axis: 'horizontal', radius: 18, fee: 40 },
  { id: 'petrol_thanjavur', type: 'petrol', name: 'IndianOil Chola Diesel Bunk (Thanjavur)', x: 224000, z: 44200, axis: 'horizontal', radius: 18 },
  { id: 'petrol_gudalur', type: 'petrol', name: 'Bharat Petroleum Gudalur Ghat Diesel', x: -66000, z: -98000, axis: 'vertical', radius: 18 },
  { id: 'petrol_mysore', type: 'petrol', name: 'HP Nanjangud–Mysore Highway Bunk', x: -55000, z: -169000, axis: 'vertical', radius: 18 },
  { id: 'bridge_thanjavur_vennar', type: 'bridge', name: 'Vennar River Delta Bridge (Thanjavur)', x: 242000, z: 45600, axis: 'horizontal', radius: 26 },
  { id: 'bridge_kabini', type: 'bridge', name: 'Kabini River Bridge (Nanjangud)', x: -55000, z: -169000, axis: 'vertical', radius: 26 },
  { id: 'rest_thanjavur', type: 'rest_stop', name: 'Thanjavur Chola Highway Tea & Tiffin Plaza', x: 248000, z: 46000, axis: 'horizontal', radius: 22 },
  { id: 'rest_gundlupet', type: 'rest_stop', name: 'Gundlupet Jungle Safari Highway Plaza', x: -56500, z: -149000, axis: 'vertical', radius: 22 },

  // Automated ANPR Speed Enforcement Radar Gantries across TN National Highways
  { id: 'cam_nh544_avinashi', type: 'speed_camera', name: 'NH-544 Avinashi ANPR Speed Radar (80 KM/H)', x: 16500, z: -18500, axis: 'horizontal', radius: 24, maxSpeedKmh: 80 },
  { id: 'cam_kovai_city', type: 'speed_camera', name: 'Gandhipuram–Avinashi Rd Speed Cam (60 KM/H)', x: -14400, z: -6100, axis: 'vertical', radius: 22, maxSpeedKmh: 60 },
  { id: 'cam_nh44_salem', type: 'speed_camera', name: 'NH-44 Salem–Thoppur Speed Trap (75 KM/H)', x: 136000, z: -84000, axis: 'vertical', radius: 24, maxSpeedKmh: 75 },
  { id: 'cam_nh48_vellore', type: 'speed_camera', name: 'NH-48 Vellore Six-Lane ANPR Radar (80 KM/H)', x: 225000, z: -176000, axis: 'horizontal', radius: 24, maxSpeedKmh: 80 },
  { id: 'cam_nh45_gst', type: 'speed_camera', name: 'GST NH-45 Tindivanam Radar Gantry (80 KM/H)', x: 274000, z: -156000, axis: 'vertical', radius: 24, maxSpeedKmh: 80 },
  { id: 'cam_nh44_madurai', type: 'speed_camera', name: 'NH-44 Dindigul–Madurai Radar (75 KM/H)', x: 112000, z: 114000, axis: 'vertical', radius: 24, maxSpeedKmh: 75 },

  // School Zones (30 km/h pedestrian safety corridors)
  { id: 'school_kovai_rs', type: 'school_zone', name: 'Gandhipuram Govt Higher Sec School Zone (30 KM/H)', x: -14400, z: -12400, axis: 'vertical', radius: 28, maxSpeedKmh: 30 },
  { id: 'school_ukkadam', type: 'school_zone', name: 'Ukkadam Girls High School Zone (30 KM/H)', x: -14400, z: 4200, axis: 'vertical', radius: 28, maxSpeedKmh: 30 },
  { id: 'school_erode', type: 'school_zone', name: 'Erode Bharathi Vidya School Zone (30 KM/H)', x: 76000, z: -38000, axis: 'horizontal', radius: 28, maxSpeedKmh: 30 },
  { id: 'school_madurai', type: 'school_zone', name: 'Madurai American College & School Zone (30 KM/H)', x: 121000, z: 141000, axis: 'vertical', radius: 28, maxSpeedKmh: 30 },

  // Government & Trauma Hospitals for Medical Emergency Diversions
  { id: 'hosp_kovai_gh', type: 'hospital', name: 'Coimbatore Medical College Hospital (CMCH)', x: -12800, z: -8000, axis: 'vertical', radius: 34 },
  { id: 'hosp_salem_gh', type: 'hospital', name: 'Salem Mohan Kumaramangalam GH', x: 132000, z: -61000, axis: 'horizontal', radius: 34 },
  { id: 'hosp_trichy_gh', type: 'hospital', name: 'Trichy MGM Government Hospital', x: 204000, z: 22000, axis: 'vertical', radius: 34 },
  { id: 'hosp_madurai_gh', type: 'hospital', name: 'Madurai Govt Rajaji Hospital', x: 124500, z: 146000, axis: 'vertical', radius: 34 },
  { id: 'hosp_chennai_gh', type: 'hospital', name: 'Chennai Rajiv Gandhi Govt Hospital', x: 304000, z: -232000, axis: 'vertical', radius: 34 },

  // Monsoon Lowland / Underpass Flood Zones
  { id: 'flood_lanka_corner', type: 'flood_zone', name: 'Lanka Corner Railway Underpass (Flood Prone)', x: -14400, z: -2600, axis: 'vertical', radius: 32 },
  { id: 'flood_avinashi_sub', type: 'flood_zone', name: 'Avinashi Flyover Lowland Drain', x: 2600, z: -15600, axis: 'horizontal', radius: 32 },
  { id: 'flood_trichy_cauvery', type: 'flood_zone', name: 'Cauvery Floodplain Causeway', x: 199000, z: 29000, axis: 'vertical', radius: 34 },
  { id: 'flood_chennai_velachery', type: 'flood_zone', name: 'Tambaram–Velachery Monsoon Basin', x: 298000, z: -214000, axis: 'vertical', radius: 34 },
];

// All 34 Authentic Tamil Nadu Stops (Indices 0..22 preserved identically for compatibility; 23..33 appended)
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
    idealHeading: 0,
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
    idealHeading: Math.PI / 2,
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
    x: -20504.4,
    z: -41497.2,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Tourists',
    landmark: 'Nilgiri Mountain Railway Foothill Gate (34 km)',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: -2.44,
    shelterOffsetX: -5.7,
    shelterOffsetZ: 4.8,
    shelterRotY: 2.27,
    ticketRate: 45,
    unlockLevel: 1,
  },
  {
    id: 'stop_coonoor',
    city: 'Coonoor',
    nameEn: 'Coonoor Tea Estates',
    nameTa: 'குன்னூர் மலைப்பாதை',
    x: -38504.2,
    z: -64497.0,
    radius: 12,
    passengersWaiting: 5,
    passengerGroup: 'Tourists',
    landmark: 'Sim’s Park & Nilgiri Tea Slopes (68 km)',
    environment: 'hill',
    roadAxis: 'curved',
    idealHeading: -2.16,
    shelterOffsetX: -4.1,
    shelterOffsetZ: 6.2,
    shelterRotY: 2.55,
    ticketRate: 68,
    unlockLevel: 2,
  },
  {
    id: 'stop_ooty',
    city: 'Ooty',
    nameEn: 'Ooty (Udhagamandalam)',
    nameTa: 'ஊட்டி (உதகமண்டலம்)',
    x: -50995.8,
    z: -78003.0,
    radius: 13,
    passengersWaiting: 9,
    passengerGroup: 'Tourists',
    landmark: 'Queen of Hill Stations · Botanical Garden (88 km)',
    environment: 'hill',
    roadAxis: 'curved',
    idealHeading: 0.65,
    shelterOffsetX: 5.9,
    shelterOffsetZ: -4.5,
    shelterRotY: -0.92,
    ticketRate: 92,
    unlockLevel: 2,
  },
  {
    id: 'stop_pollachi',
    city: 'Pollachi',
    nameEn: 'Pollachi Coconut Hub',
    nameTa: 'பொள்ளாச்சி பேருந்து நிலையம்',
    x: -17994.8,
    z: 39000,
    radius: 13,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Anaimalai Coconut Groves & Market (40 km)',
    environment: 'village',
    roadAxis: 'curved',
    idealHeading: 0.57,
    shelterOffsetX: 6.2,
    shelterOffsetZ: -4.0,
    shelterRotY: -1.0,
    ticketRate: 48,
    unlockLevel: 1,
  },
  {
    id: 'stop_valparai',
    city: 'Valparai',
    nameEn: 'Valparai Tea Plateau',
    nameTa: 'வால்பாறை தேயிலை தோட்டம்',
    x: -41996.0,
    z: 67996.4,
    radius: 13,
    passengersWaiting: 6,
    passengerGroup: 'Tourists',
    landmark: '40-Hairpin Western Ghats Tea Estates (95 km)',
    environment: 'hill',
    roadAxis: 'curved',
    idealHeading: -0.73,
    shelterOffsetX: 5.5,
    shelterOffsetZ: 4.9,
    shelterRotY: -2.3,
    ticketRate: 88,
    unlockLevel: 2,
  },
  {
    id: 'stop_tiruppur',
    city: 'Tiruppur',
    nameEn: 'Tiruppur New Bus Stand',
    nameTa: 'திருப்பூர் புதிய பேருந்து நிலையம்',
    x: 27994.8,
    z: -8000,
    radius: 13,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Knitwear Capital NH-381 Hub (52 km)',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 1.66,
    shelterOffsetX: -0.7,
    shelterOffsetZ: -7.4,
    shelterRotY: 0.09,
    ticketRate: 54,
    unlockLevel: 1,
  },
  {
    id: 'stop_erode',
    city: 'Erode',
    nameEn: 'Erode Central Terminal',
    nameTa: 'ஈரோடு மத்திய பேருந்து நிலையம்',
    x: 74000,
    z: -34005.2,
    radius: 13,
    passengersWaiting: 8,
    passengerGroup: 'Students',
    landmark: 'Turmeric & Textile Hub NH-544 (97 km)',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 1.9,
    shelterOffsetX: -2.4,
    shelterOffsetZ: -7.0,
    shelterRotY: 0.33,
    ticketRate: 76,
    unlockLevel: 1,
  },
  {
    id: 'stop_salem',
    city: 'Salem',
    nameEn: 'Salem — New Bus Stand',
    nameTa: 'சேலம் — புதிய பேருந்து நிலையம்',
    x: 135998,
    z: -64004.8,
    radius: 14,
    passengersWaiting: 9,
    passengerGroup: 'Commuters',
    landmark: 'Yercaud Foothills & NH-544 / NH-44 Mega Junction (167 km)',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: 2.67,
    shelterOffsetX: -6.6,
    shelterOffsetZ: -3.4,
    shelterRotY: 1.1,
    ticketRate: 115,
    unlockLevel: 1,
  },
  {
    id: 'stop_trichy',
    city: 'Trichy',
    nameEn: 'Trichy — Central Bus Stand',
    nameTa: 'திருச்சி — மத்திய பேருந்து நிலையம்',
    x: 194005.2,
    z: 42000,
    radius: 14,
    passengersWaiting: 9,
    passengerGroup: 'Pilgrims',
    landmark: 'Rockfort Temple & Kaveri Basin Hub',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: -0.55,
    shelterOffsetX: 6.3,
    shelterOffsetZ: 3.9,
    shelterRotY: -2.12,
    ticketRate: 120,
    unlockLevel: 1,
  },
  {
    id: 'stop_palani',
    city: 'Palani',
    nameEn: 'Palani Hill Temple Stand',
    nameTa: 'பழனி அடிவாரம் பேருந்து நிலையம்',
    x: 42000,
    z: 59994.8,
    radius: 13,
    passengersWaiting: 8,
    passengerGroup: 'Pilgrims',
    landmark: 'Murugan Hill Temple & Foothills (108 km)',
    environment: 'village',
    roadAxis: 'curved',
    idealHeading: 0.25,
    shelterOffsetX: 7.2,
    shelterOffsetZ: -1.8,
    shelterRotY: -1.32,
    ticketRate: 78,
    unlockLevel: 1,
  },
  {
    id: 'stop_kodaikanal',
    city: 'Kodaikanal',
    nameEn: 'Kodaikanal Star Lake',
    nameTa: 'கொடைக்கானல் ஏரி நிலையம்',
    x: 72003.4,
    z: 101996.2,
    radius: 13,
    passengersWaiting: 6,
    passengerGroup: 'Tourists',
    landmark: 'Princess of Hill Stations · Coaker’s Walk',
    environment: 'hill',
    roadAxis: 'curved',
    idealHeading: 1.6,
    shelterOffsetX: -0.2,
    shelterOffsetZ: -7.4,
    shelterRotY: 0.03,
    ticketRate: 96,
    unlockLevel: 2,
  },
  {
    id: 'stop_dindigul',
    city: 'Dindigul',
    nameEn: 'Dindigul Lock & Biriyani Hub',
    nameTa: 'திண்டுக்கல் பேருந்து நிலையம்',
    x: 104004.8,
    z: 81998.0,
    radius: 13,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Rock Fort & Four-Highway Junction',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: -0.44,
    shelterOffsetX: 6.7,
    shelterOffsetZ: 3.2,
    shelterRotY: -2.01,
    ticketRate: 92,
    unlockLevel: 1,
  },
  {
    id: 'stop_theni',
    city: 'Theni',
    nameEn: 'Theni Western Ghats Stand',
    nameTa: 'தேனி புதிய பேருந்து நிலையம்',
    x: 78003.8,
    z: 123996.4,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Commuters',
    landmark: 'Cardamom & Vaigai Dam Gateway',
    environment: 'village',
    roadAxis: 'curved',
    idealHeading: 0.39,
    shelterOffsetX: 6.8,
    shelterOffsetZ: -2.8,
    shelterRotY: -1.18,
    ticketRate: 85,
    unlockLevel: 2,
  },
  {
    id: 'stop_madurai_mat',
    city: 'Madurai',
    nameEn: 'Madurai — Mattuthavani',
    nameTa: 'மதுரை — மாட்டுத்தாவணி',
    x: 124005.0,
    z: 133998.6,
    radius: 14,
    passengersWaiting: 10,
    passengerGroup: 'Pilgrims',
    landmark: 'MGR Integrated Bus Terminus (218 km from Cbt)',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: -0.69,
    shelterOffsetX: 5.7,
    shelterOffsetZ: 4.7,
    shelterRotY: -2.26,
    ticketRate: 135,
    unlockLevel: 2,
  },
  {
    id: 'stop_madurai_per',
    city: 'Madurai',
    nameEn: 'Madurai — Periyar Bus Stand',
    nameTa: 'மதுரை — பெரியார் பேருந்து நிலையம்',
    x: 121994.8,
    z: 140000,
    radius: 13,
    passengersWaiting: 9,
    passengerGroup: 'Pilgrims',
    landmark: 'Meenakshi Amman Temple Old City Hub',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: -1.92,
    shelterOffsetX: -2.5,
    shelterOffsetZ: 7.0,
    shelterRotY: 2.79,
    ticketRate: 138,
    unlockLevel: 2,
  },
  {
    id: 'stop_chennai_cmbt',
    city: 'Chennai',
    nameEn: 'Chennai — CMBT Koyambedu',
    nameTa: 'சென்னை — கோயம்பேடு (CMBT)',
    x: 317995.0,
    z: -259998.2,
    radius: 15,
    passengersWaiting: 11,
    passengerGroup: 'Commuters',
    landmark: 'Asia’s Largest Bus Terminus · Koyambedu',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 2.82,
    shelterOffsetX: -7.0,
    shelterOffsetZ: -2.3,
    shelterRotY: 1.25,
    ticketRate: 210,
    unlockLevel: 2,
  },
  {
    id: 'stop_chennai_tambaram',
    city: 'Chennai',
    nameEn: 'Chennai — Tambaram',
    nameTa: 'சென்னை — தாம்பரம்',
    x: 310004.8,
    z: -236002.0,
    radius: 13,
    passengersWaiting: 9,
    passengerGroup: 'Students',
    landmark: 'GST Road Southern Gateway (NH-45)',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: -0.35,
    shelterOffsetX: 7.0,
    shelterOffsetZ: 2.5,
    shelterRotY: -1.92,
    ticketRate: 190,
    unlockLevel: 2,
  },
  {
    id: 'stop_rameswaram',
    city: 'Rameswaram',
    nameEn: 'Rameswaram Pamban Terminal',
    nameTa: 'ராமேஸ்வரம் பாம்பன் பாலம்',
    x: 247998.8,
    z: 165994.8,
    radius: 13,
    passengersWaiting: 7,
    passengerGroup: 'Pilgrims',
    landmark: 'Pamban Sea Bridge & Ramanathaswamy Isle',
    environment: 'coastal',
    roadAxis: 'curved',
    idealHeading: 1.32,
    shelterOffsetX: 1.8,
    shelterOffsetZ: -7.2,
    shelterRotY: -0.25,
    ticketRate: 165,
    unlockLevel: 3,
  },
  {
    id: 'stop_tirunelveli',
    city: 'Tirunelveli',
    nameEn: 'Tirunelveli — Vannarpettai',
    nameTa: 'திருநெல்வேலி — வண்ணாரப்பேட்டை',
    x: 90004.8,
    z: 294001.6,
    radius: 14,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Thamirabarani River & Halwa City Hub (NH-44)',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: -0.34,
    shelterOffsetX: 6.9,
    shelterOffsetZ: 2.5,
    shelterRotY: -1.91,
    ticketRate: 155,
    unlockLevel: 3,
  },
  {
    id: 'stop_kanyakumari',
    city: 'Kanyakumari',
    nameEn: 'Kanyakumari Vivekananda Hub',
    nameTa: 'கன்னியாகுமரி முக்கடல் சங்கமம்',
    x: 82003.6,
    z: 367996.4,
    radius: 14,
    passengersWaiting: 9,
    passengerGroup: 'Tourists',
    landmark: 'Triveni Sangam Southern Tip of India (244 km from Madurai)',
    environment: 'coastal',
    roadAxis: 'curved',
    idealHeading: 0.78,
    shelterOffsetX: 5.2,
    shelterOffsetZ: -5.2,
    shelterRotY: -0.78,
    ticketRate: 185,
    unlockLevel: 3,
  },
  // Appended Intercity Corridor Stops (Indices 23..33)
  {
    id: 'stop_avinashi',
    city: 'Avinashi',
    nameEn: 'Avinashi Lingeswarar Bypass',
    nameTa: 'அவிநாசி பேருந்து நிலையம்',
    x: 24000,
    z: -22005.2,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Commuters',
    landmark: 'NH-544 & NH-381 Textile Crossroads (43 km)',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: 1.99,
    shelterOffsetX: -3.0,
    shelterOffsetZ: -6.8,
    shelterRotY: 0.42,
    ticketRate: 42,
    unlockLevel: 1,
  },
  {
    id: 'stop_perundurai',
    city: 'Perundurai',
    nameEn: 'Perundurai SIPCOT Highway Stand',
    nameTa: 'பெருந்துறை பேருந்து நிலையம்',
    x: 54000,
    z: -32005.2,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Students',
    landmark: 'SIPCOT Industrial Estate NH-544 (76 km)',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: 1.76,
    shelterOffsetX: -1.4,
    shelterOffsetZ: -7.3,
    shelterRotY: 0.19,
    ticketRate: 62,
    unlockLevel: 1,
  },
  {
    id: 'stop_sankari',
    city: 'Sankari',
    nameEn: 'Sankari Durg Highway Stand',
    nameTa: 'சங்ககிரி பேருந்து நிலையம்',
    x: 95997.4,
    z: -47004.4,
    radius: 12,
    passengersWaiting: 5,
    passengerGroup: 'Commuters',
    landmark: 'Sankari Hill Fort & Transport Hub (122 km)',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: 2.04,
    shelterOffsetX: -3.3,
    shelterOffsetZ: -6.6,
    shelterRotY: 0.47,
    ticketRate: 88,
    unlockLevel: 1,
  },
  {
    id: 'stop_kallar',
    city: 'Kallar',
    nameEn: 'Kallar Foothills Fruit Garden',
    nameTa: 'கல்லார் மலை அடிவாரம்',
    x: -26503.6,
    z: -47496.4,
    radius: 12,
    passengersWaiting: 4,
    passengerGroup: 'Tourists',
    landmark: 'Nilgiri 36-Hairpin Ascent Start Point (43 km)',
    environment: 'hill',
    roadAxis: 'curved',
    idealHeading: -2.22,
    shelterOffsetX: -4.5,
    shelterOffsetZ: 5.9,
    shelterRotY: 2.49,
    ticketRate: 52,
    unlockLevel: 1,
  },
  {
    id: 'stop_udumalpet',
    city: 'Udumalpet',
    nameEn: 'Udumalpet Coconut Town Stand',
    nameTa: 'உடுமலைப்பேட்டை பேருந்து நிலையம்',
    x: 8000,
    z: 51994.8,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Commuters',
    landmark: 'Amaravathi Dam & Windmills Belt NH-83 (72 km)',
    environment: 'village',
    roadAxis: 'curved',
    idealHeading: 1.25,
    shelterOffsetX: -2.3,
    shelterOffsetZ: -7.0,
    shelterRotY: 0.32,
    ticketRate: 64,
    unlockLevel: 1,
  },
  {
    id: 'stop_namakkal',
    city: 'Namakkal',
    nameEn: 'Namakkal Anjaneyar Hub',
    nameTa: 'நாமக்கல் பேருந்து நிலையம்',
    x: 142005.2,
    z: -14000,
    radius: 12.5,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Namakkal Rock Fort & Poultry Express Hub',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 0.05,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 95,
    unlockLevel: 1,
  },
  {
    id: 'stop_karur',
    city: 'Karur',
    nameEn: 'Karur Textile Terminus',
    nameTa: 'கரூர் பேருந்து நிலையம்',
    x: 132005.0,
    z: 21998.0,
    radius: 13,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'Amaravathi River & Bus Body Building Capital',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 0.73,
    shelterOffsetX: 5.5,
    shelterOffsetZ: -4.9,
    shelterRotY: -0.84,
    ticketRate: 105,
    unlockLevel: 1,
  },
  {
    id: 'stop_dharapuram',
    city: 'Dharapuram',
    nameEn: 'Dharapuram Amaravathi Stand',
    nameTa: 'தாராபுரம் பேருந்து நிலையம்',
    x: 60004.2,
    z: 27997.0,
    radius: 12,
    passengersWaiting: 6,
    passengerGroup: 'Commuters',
    landmark: 'Amaravathi Valley Junction (86 km)',
    environment: 'village',
    roadAxis: 'curved',
    idealHeading: 0.92,
    shelterOffsetX: 4.5,
    shelterOffsetZ: -5.8,
    shelterRotY: -0.65,
    ticketRate: 74,
    unlockLevel: 1,
  },
  {
    id: 'stop_palakkad',
    city: 'Palakkad',
    nameEn: 'Palakkad Municipal Bus Stand',
    nameTa: 'பாலக்காடு நகராட்சி நிலையம்',
    x: -58000,
    z: 18005.2,
    radius: 13,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Palakkad Gap Interstate Terminus via Walayar (54 km)',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: -Math.PI / 2,
    shelterOffsetX: 0,
    shelterOffsetZ: 7.4,
    shelterRotY: Math.PI,
    ticketRate: 65,
    unlockLevel: 1,
  },
  {
    id: 'stop_villupuram',
    city: 'Villupuram',
    nameEn: 'Villupuram New Terminus',
    nameTa: 'விழுப்புரம் புதிய பேருந்து நிலையம்',
    x: 258004.8,
    z: -112002.0,
    radius: 13,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Grand Southern Trunk NH-45 / NH-38 Mega Hub',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: -0.4,
    shelterOffsetX: 6.8,
    shelterOffsetZ: 2.9,
    shelterRotY: -1.97,
    ticketRate: 145,
    unlockLevel: 2,
  },
  {
    id: 'stop_nagercoil',
    city: 'Nagercoil',
    nameEn: 'Nagercoil Vadasery Stand',
    nameTa: 'நாகர்கோவில் வடசேரி நிலையம்',
    x: 68004.8,
    z: 354001.8,
    radius: 13,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Windmill Corridor & Cape Highway Hub (224 km)',
    environment: 'coastal',
    roadAxis: 'curved',
    idealHeading: 0.1,
    shelterOffsetX: 7.4,
    shelterOffsetZ: -0.7,
    shelterRotY: -1.47,
    ticketRate: 170,
    unlockLevel: 3,
  },
  {
    id: 'stop_cbt_mtp_road',
    city: 'Coimbatore',
    nameEn: 'Coimbatore — Mettupalayam Road Terminal',
    nameTa: 'கோயம்புத்தூர் — மேட்டுப்பாளையம் சாலை நிலையம்',
    x: -14394.8,
    z: -22400,
    radius: 13,
    passengersWaiting: 8,
    passengerGroup: 'Commuters',
    landmark: 'Mettupalayam Road (NH-181) North Coimbatore Bus Terminus',
    environment: 'city',
    roadAxis: 'vertical',
    idealHeading: 0,
    shelterOffsetX: 7.4,
    shelterOffsetZ: 0,
    shelterRotY: -Math.PI / 2,
    ticketRate: 30,
    unlockLevel: 1,
  },
  // Extended Regional & Statewide Hubs (Indices 35..42)
  {
    id: 'stop_thanjavur',
    city: 'Thanjavur',
    nameEn: 'Thanjavur — New Bus Terminus',
    nameTa: 'தஞ்சாவூர் — புதிய பேருந்து நிலையம்',
    x: 248000.3,
    z: 45994.8,
    radius: 14,
    passengersWaiting: 9,
    passengerGroup: 'Pilgrims',
    landmark: 'Brihadeeswarar Big Temple & Cauvery Delta Hub (NH-83)',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 1.5,
    shelterOffsetX: 0.5,
    shelterOffsetZ: -7.4,
    shelterRotY: 0.07,
    ticketRate: 140,
    unlockLevel: 1,
  },
  {
    id: 'stop_ramanathapuram',
    city: 'Ramanathapuram',
    nameEn: 'Ramanathapuram — Aranmanai Bus Stand',
    nameTa: 'ராமநாதபுரம் — அரண்மனை பேருந்து நிலையம்',
    x: 204001.0,
    z: 155994.9,
    radius: 13,
    passengersWaiting: 7,
    passengerGroup: 'Pilgrims',
    landmark: 'NH-87 Setupati Palace & Coastal Gateway',
    environment: 'coastal',
    roadAxis: 'curved',
    idealHeading: 1.38,
    shelterOffsetX: 1.4,
    shelterOffsetZ: -7.3,
    shelterRotY: -0.19,
    ticketRate: 148,
    unlockLevel: 2,
  },
  {
    id: 'stop_pudukottai',
    city: 'Pudukkottai',
    nameEn: 'Pudukkottai — Central Bus Stand',
    nameTa: 'புதுக்கோட்டை — மத்திய பேருந்து நிலையம்',
    x: 212002.4,
    z: 96001.5,
    radius: 12.5,
    passengersWaiting: 6,
    passengerGroup: 'Commuters',
    landmark: 'Chettinad & NH-36 Delta Crossroads',
    environment: 'village',
    roadAxis: 'curved',
    idealHeading: -0.37,
    shelterOffsetX: 6.9,
    shelterOffsetZ: 2.7,
    shelterRotY: -1.94,
    ticketRate: 130,
    unlockLevel: 2,
  },
  {
    id: 'stop_krishnagiri',
    city: 'Krishnagiri',
    nameEn: 'Krishnagiri — New Highway Bus Stand',
    nameTa: 'கிருஷ்ணகிரி — புதிய பேருந்து நிலையம்',
    x: 163996.3,
    z: -118003.8,
    radius: 13,
    passengersWaiting: 7,
    passengerGroup: 'Commuters',
    landmark: 'NH-48 / NH-44 Mango City Five-Road Junction',
    environment: 'highway',
    roadAxis: 'curved',
    idealHeading: 2.52,
    shelterOffsetX: -6.0,
    shelterOffsetZ: -4.3,
    shelterRotY: 0.95,
    ticketRate: 145,
    unlockLevel: 1,
  },
  {
    id: 'stop_vellore',
    city: 'Vellore',
    nameEn: 'Vellore — Fort Green Circle Stand',
    nameTa: 'வேலூர் — கோட்டை பசுமை வட்ட நிலையம்',
    x: 207997.0,
    z: -166004.3,
    radius: 13.5,
    passengersWaiting: 8,
    passengerGroup: 'Students',
    landmark: 'Vellore Fort, CMC & VIT Highway Gateway (NH-48)',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 2.29,
    shelterOffsetX: -4.9,
    shelterOffsetZ: -5.6,
    shelterRotY: 0.72,
    ticketRate: 165,
    unlockLevel: 1,
  },
  {
    id: 'stop_kinathukadavu',
    city: 'Kinathukadavu',
    nameEn: 'Kinathukadavu — Village Highway Stand',
    nameTa: 'கிணத்துக்கடவு — கிராமிய பேருந்து நிலையம்',
    x: -16194.9,
    z: 26799.2,
    radius: 12,
    passengersWaiting: 5,
    passengerGroup: 'Commuters',
    landmark: 'NH-83 Coconut Belt Rural Village Halt (26 km)',
    environment: 'village',
    roadAxis: 'curved',
    idealHeading: -0.15,
    shelterOffsetX: 7.3,
    shelterOffsetZ: 1.1,
    shelterRotY: -1.72,
    ticketRate: 34,
    unlockLevel: 1,
  },
  {
    id: 'stop_gudalur',
    city: 'Gudalur',
    nameEn: 'Gudalur — Nilgiri Forest Check Stand',
    nameTa: 'கூடலூர் — நீலகிரி வனச்சாலை நிலையம்',
    x: -66002.6,
    z: -98001.2,
    radius: 12.5,
    passengersWaiting: 6,
    passengerGroup: 'Tourists',
    landmark: 'Mudumalai Wildlife Corridor & Three-State Junction',
    environment: 'hill',
    roadAxis: 'curved',
    idealHeading: -2.72,
    shelterOffsetX: -6.7,
    shelterOffsetZ: -3.1,
    shelterRotY: 1.14,
    ticketRate: 112,
    unlockLevel: 2,
  },
  {
    id: 'stop_mysore',
    city: 'Mysore',
    nameEn: 'Mysore — KSRTC Suburban Bus Terminus',
    nameTa: 'மைசூர் — மத்திய பேருந்து முனையம்',
    x: -54002.8,
    z: -188000.2,
    radius: 14,
    passengersWaiting: 9,
    passengerGroup: 'Tourists',
    landmark: 'Interstate Karnataka Heritage Palace Hub (NH-766)',
    environment: 'city',
    roadAxis: 'curved',
    idealHeading: 3.09,
    shelterOffsetX: -7.4,
    shelterOffsetZ: 0.4,
    shelterRotY: 1.52,
    ticketRate: 155,
    unlockLevel: 2,
  },
];

export const ROUTES: RouteDefinition[] = [
  {
    id: 'route_3d_kovai',
    code: '3D',
    titleEn: 'Kongu City & Textile Express: Gandhipuram ➔ Singanallur ➔ Tiruppur',
    titleTa: 'கொங்கு நகர்: காந்திபுரம் ➔ சிங்காநல்லூர் ➔ திருப்பூர்',
    description: 'Serve Gandhipuram, Ukkadam, and Singanallur commuters before cruising the NH-381 textile corridor to Tiruppur (~64 km).',
    stops: ['stop_cbt_gandhipuram', 'stop_cbt_ukkadam', 'stop_cbt_singanallur', 'stop_tiruppur'],
    targetSeconds: 3600,
    baseReward: 2600,
    color: '#10b981',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_salem',
    code: 'NH544',
    titleEn: 'NH-544 Express: Coimbatore ➔ Avinashi ➔ Perundurai ➔ Erode ➔ Sankari ➔ Salem',
    titleTa: 'கோவை ➔ அவிநாசி ➔ பெருந்துறை ➔ ஈரோடு ➔ சங்ககிரி ➔ சேலம்',
    description: 'Authentic ~167 km 6-lane NH-544 intercity haul past Avinashi, Perundurai SIPCOT, Erode Cauvery bridge, and Sankari.',
    stops: ['stop_cbt_gandhipuram', 'stop_avinashi', 'stop_perundurai', 'stop_erode', 'stop_sankari', 'stop_salem'],
    targetSeconds: 9600,
    baseReward: 6800,
    color: '#06b6d4',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_trichy',
    code: 'KVR-T',
    titleEn: 'Cauvery Corridor: Coimbatore ➔ Erode ➔ Karur ➔ Trichy',
    titleTa: 'கோவை ➔ ஈரோடு ➔ கரூர் ➔ திருச்சி எக்ஸ்பிரஸ்',
    description: 'Real ~195 km Mofussil service across the Kongu expressway, Kodumudi farmland, Karur, and Cauvery Delta to Trichy.',
    stops: ['stop_cbt_gandhipuram', 'stop_erode', 'stop_karur', 'stop_trichy'],
    targetSeconds: 10800,
    baseReward: 7800,
    color: '#0284c7',
    unlockLevel: 1,
  },
  {
    id: 'route_salem_trichy',
    code: 'NH44',
    titleEn: 'Delta Express: Salem ➔ Namakkal ➔ Karur ➔ Trichy',
    titleTa: 'காவிரி எக்ஸ்பிரஸ்: சேலம் ➔ நாமக்கல் ➔ கரூர் ➔ திருச்சி',
    description: 'True ~152 km NH-44 / NH-81 intercity service through Namakkal Rockfort, Velur Cauvery Bridge, Karur, and Trichy.',
    stops: ['stop_salem', 'stop_namakkal', 'stop_karur', 'stop_trichy'],
    targetSeconds: 8600,
    baseReward: 6200,
    color: '#0ea5e9',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_madurai',
    code: 'SH21',
    titleEn: 'Southern Heartland: Coimbatore ➔ Dharapuram ➔ Dindigul ➔ Madurai',
    titleTa: 'கோவை ➔ தாராபுரம் ➔ திண்டுக்கல் ➔ மதுரை',
    description: 'Authentic ~214 km haul from Gandhipuram via Sulur, Dharapuram, Oddanchatram, and Dindigul into Madurai.',
    stops: ['stop_cbt_gandhipuram', 'stop_dharapuram', 'stop_dindigul', 'stop_madurai_mat'],
    targetSeconds: 12000,
    baseReward: 8800,
    color: '#f97316',
    unlockLevel: 1,
  },
  {
    id: 'route_nilgiri_ghat',
    code: 'NH181',
    titleEn: 'Nilgiri Ghat Climber: Coimbatore ➔ MTP ➔ Kallar ➔ Coonoor ➔ Ooty',
    titleTa: 'நீலகிரி மலைப்பாதை: கோவை ➔ மேட்டுப்பாளையம் ➔ கல்லார் ➔ குன்னூர் ➔ ஊட்டி',
    description: 'Genuine ~88 km ascent climbing Kallar 36-hairpin mountain bends into misty tea slopes of Coonoor and Ooty.',
    stops: ['stop_cbt_gandhipuram', 'stop_cbt_mtp', 'stop_kallar', 'stop_coonoor', 'stop_ooty'],
    targetSeconds: 6600,
    baseReward: 6400,
    color: '#f59e0b',
    unlockLevel: 1,
  },
  {
    id: 'route_valparai_ghat',
    code: 'VLP',
    titleEn: 'Western Ghats Express: Coimbatore ➔ Pollachi ➔ Valparai',
    titleTa: 'வால்பாறை எக்ஸ்பிரஸ்: கோவை ➔ பொள்ளாச்சி ➔ வால்பாறை',
    description: 'Real ~95 km Western Ghats expedition through Pollachi coconut groves up the 40-hairpin Aliyar–Valparai ridge.',
    stops: ['stop_cbt_ukkadam', 'stop_pollachi', 'stop_valparai'],
    targetSeconds: 6900,
    baseReward: 6600,
    color: '#14b8a6',
    unlockLevel: 2,
  },
  {
    id: 'route_temple_belt',
    code: 'SETC-1',
    titleEn: 'Hill & Temple Run: Palani ➔ Kodaikanal ➔ Dindigul ➔ Madurai',
    titleTa: 'மலை & ஆன்மீக வழித்தடம்: பழனி ➔ கொடைக்கானல் ➔ மதுரை',
    description: 'Scenic ~165 km haul climbing Silver Cascade hairpins to Kodaikanal Star Lake and descending to Madurai.',
    stops: ['stop_palani', 'stop_kodaikanal', 'stop_dindigul', 'stop_madurai_mat'],
    targetSeconds: 9800,
    baseReward: 7600,
    color: '#ef4444',
    unlockLevel: 2,
  },
  {
    id: 'route_kovai_tirunelveli',
    code: 'SETC-T',
    titleEn: 'Southern Trunk Express: Coimbatore ➔ Madurai ➔ Tirunelveli',
    titleTa: 'கோவை ➔ மதுரை ➔ திருநெல்வேலி விரைவு',
    description: 'Long ~378 km SETC trunk haul across Tamil Nadu into Madurai Periyar, Kappalur FASTag, and Tirunelveli.',
    stops: ['stop_cbt_gandhipuram', 'stop_madurai_per', 'stop_tirunelveli'],
    targetSeconds: 20500,
    baseReward: 15500,
    color: '#ec4899',
    unlockLevel: 2,
  },
  {
    id: 'route_madurai_ooty',
    code: 'GHAT-X',
    titleEn: 'Heritage to Hills: Madurai ➔ Dindigul ➔ Coimbatore ➔ Ooty',
    titleTa: 'மதுரை ➔ திண்டுக்கல் ➔ கோவை ➔ ஊட்டி மலைப்பாதை',
    description: 'Epic ~305 km cross-state run linking Madurai temples through Coimbatore up to misty Ooty.',
    stops: ['stop_madurai_mat', 'stop_dindigul', 'stop_cbt_gandhipuram', 'stop_ooty'],
    targetSeconds: 17500,
    baseReward: 13800,
    color: '#a855f7',
    unlockLevel: 2,
  },
  {
    id: 'route_kovai_kk',
    code: 'SETC-K',
    titleEn: 'Cape Highway Marathon: Coimbatore ➔ Madurai ➔ Tirunelveli ➔ Nagercoil ➔ Kanyakumari',
    titleTa: 'கோவை ➔ மதுரை ➔ திருநெல்வேலி ➔ நாகர்கோவில் ➔ கன்னியாகுமரி',
    description: 'Full ~462 km SETC endurance run to India’s southern tip at Kanyakumari past Aralvaimozhi windmills.',
    stops: ['stop_cbt_gandhipuram', 'stop_madurai_per', 'stop_tirunelveli', 'stop_nagercoil', 'stop_kanyakumari'],
    targetSeconds: 25000,
    baseReward: 19500,
    color: '#eab308',
    unlockLevel: 2,
  },
  {
    id: 'route_kovai_chennai',
    code: 'SETC-C',
    titleEn: 'Capital Night Flyer: Coimbatore ➔ Salem ➔ Krishnagiri ➔ Vellore ➔ Tambaram ➔ Chennai CMBT',
    titleTa: 'கோவை ➔ சேலம் ➔ வேலூர் ➔ சென்னை கோயம்பேடு விரைவு',
    description: 'Flagship ~505 km overnight interstate SETC service via NH-544 & NH-48 Krishnagiri–Vellore into CMBT.',
    stops: ['stop_cbt_gandhipuram', 'stop_salem', 'stop_krishnagiri', 'stop_vellore', 'stop_chennai_tambaram', 'stop_chennai_cmbt'],
    targetSeconds: 26500,
    baseReward: 22000,
    color: '#38bdf8',
    unlockLevel: 2,
  },
  {
    id: 'route_chennai_kk',
    code: 'SETC-X',
    titleEn: 'Grand State Cruiser: Chennai ➔ Trichy ➔ Thanjavur ➔ Ramnad ➔ Rameswaram ➔ Madurai ➔ Kanyakumari',
    titleTa: 'மாநில விரைவு: சென்னை ➔ திருச்சி ➔ தஞ்சாவூர் ➔ ராமேஸ்வரம் ➔ கன்னியாகுமரி',
    description: 'Massive coast-to-cape flagship route spanning CMBT, Cauvery Delta, Pamban Sea Viaduct, Madurai, and Kanyakumari.',
    stops: ['stop_chennai_cmbt', 'stop_trichy', 'stop_thanjavur', 'stop_ramanathapuram', 'stop_rameswaram', 'stop_madurai_per', 'stop_tirunelveli', 'stop_kanyakumari'],
    targetSeconds: 42000,
    baseReward: 32500,
    color: '#8b5cf6',
    unlockLevel: 3,
  },
  // Additional Dedicated Intercity Corridors (Corridors 3, 4, 7, 8, 9)
  {
    id: 'route_pollachi_palani',
    code: 'NH83',
    titleEn: 'Coconut Grove Corridor: Coimbatore ➔ Pollachi ➔ Udumalpet ➔ Palani',
    titleTa: 'கோவை ➔ பொள்ளாச்சி ➔ உடுமலைப்பேட்டை ➔ பழனி',
    description: 'Authentic ~151 km NH-83 corridor through Kinathukadavu, Pollachi groves, and Udumalpet to Palani.',
    stops: ['stop_cbt_ukkadam', 'stop_kinathukadavu', 'stop_pollachi', 'stop_udumalpet', 'stop_palani'],
    targetSeconds: 6600,
    baseReward: 5200,
    color: '#22c55e',
    unlockLevel: 1,
  },
  {
    id: 'route_tiruppur_erode',
    code: 'NH381',
    titleEn: 'Kongu Textile Belt: Coimbatore ➔ Avinashi ➔ Tiruppur ➔ Perundurai ➔ Erode',
    titleTa: 'கோவை ➔ அவிநாசி ➔ திருப்பூர் ➔ பெருந்துறை ➔ ஈரோடு',
    description: 'Real ~145 km textile belt loop linking Gandhipuram, Avinashi, Tiruppur, Perundurai, and Erode.',
    stops: ['stop_cbt_gandhipuram', 'stop_avinashi', 'stop_tiruppur', 'stop_perundurai', 'stop_erode'],
    targetSeconds: 6500,
    baseReward: 5100,
    color: '#0d9488',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_palakkad',
    code: 'KL-TN',
    titleEn: 'Walayar Interstate: Coimbatore ➔ Palakkad',
    titleTa: 'கோவை ➔ வாளையாறு ➔ பாலக்காடு',
    description: 'Classic ~54 km interstate NH-544 run crossing Ukkadam, Madukkarai foothills, and Walayar pass to Palakkad.',
    stops: ['stop_cbt_ukkadam', 'stop_palakkad'],
    targetSeconds: 3400,
    baseReward: 2900,
    color: '#84cc16',
    unlockLevel: 1,
  },
  {
    id: 'route_chennai_madurai',
    code: 'NH45',
    titleEn: 'Grand Southern Trunk: Chennai CMBT ➔ Tambaram ➔ Villupuram ➔ Trichy ➔ Madurai',
    titleTa: 'சென்னை ➔ தாம்பரம் ➔ விழுப்புரம் ➔ திருச்சி ➔ மதுரை',
    description: 'True ~465 km NH-45 / NH-38 GST highway marathon linking Chennai CMBT, Villupuram, Trichy, and Madurai.',
    stops: ['stop_chennai_cmbt', 'stop_chennai_tambaram', 'stop_villupuram', 'stop_trichy', 'stop_madurai_mat'],
    targetSeconds: 24500,
    baseReward: 20500,
    color: '#f43f5e',
    unlockLevel: 2,
  },
  {
    id: 'route_madurai_kanyakumari',
    code: 'NH44S',
    titleEn: 'Southern Cape Express: Madurai ➔ Tirunelveli ➔ Nagercoil ➔ Kanyakumari',
    titleTa: 'மதுரை ➔ திருநெல்வேலி ➔ நாகர்கோவில் ➔ கன்னியாகுமரி',
    description: 'Real ~244 km NH-44 run from Madurai Periyar past Kovilpatti, Tirunelveli, Nagercoil, and Kanyakumari.',
    stops: ['stop_madurai_per', 'stop_tirunelveli', 'stop_nagercoil', 'stop_kanyakumari'],
    targetSeconds: 13200,
    baseReward: 10800,
    color: '#d97706',
    unlockLevel: 2,
  },
  {
    id: 'route_kovai_mtp',
    code: 'MTP-181',
    titleEn: 'North Kongu Foothill Link: Gandhipuram ➔ MTP Road ➔ Mettupalayam',
    titleTa: 'கோவை காந்திபுரம் ➔ மேட்டுப்பாளையம் சாலை ➔ மேட்டுப்பாளையம்',
    description: 'Dedicated ~35 km NH-181 commuter shuttle linking Gandhipuram Central, MTP Road Terminal, and Mettupalayam Foothills.',
    stops: ['stop_cbt_gandhipuram', 'stop_cbt_mtp_road', 'stop_cbt_mtp'],
    targetSeconds: 2600,
    baseReward: 2400,
    color: '#10b981',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_pollachi',
    code: 'PLC-83',
    titleEn: 'Coconut Belt Express: Gandhipuram ➔ Ukkadam ➔ Kinathukadavu ➔ Pollachi',
    titleTa: 'கோவை காந்திபுரம் ➔ உக்கடம் ➔ கிணத்துக்கடவு ➔ பொள்ளாச்சி',
    description: 'Direct ~44 km commuter corridor connecting Gandhipuram and Ukkadam terminals via Kinathukadavu to Pollachi.',
    stops: ['stop_cbt_gandhipuram', 'stop_cbt_ukkadam', 'stop_kinathukadavu', 'stop_pollachi'],
    targetSeconds: 3100,
    baseReward: 2700,
    color: '#16a34a',
    unlockLevel: 1,
  },
  // Newly Added Geographical Routes (Indices 20..27)
  {
    id: 'route_kovai_erode',
    code: 'ERD-544',
    titleEn: 'Kongu Highway Express: Coimbatore ➔ Avinashi ➔ Perundurai ➔ Erode',
    titleTa: 'கோவை ➔ அவிநாசி ➔ பெருந்துறை ➔ ஈரோடு விரைவு',
    description: 'Fast ~98 km NH-544 six-lane run from Gandhipuram through Avinashi & Perundurai SIPCOT to Erode.',
    stops: ['stop_cbt_gandhipuram', 'stop_avinashi', 'stop_perundurai', 'stop_erode'],
    targetSeconds: 5200,
    baseReward: 4200,
    color: '#0ea5e9',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_dindigul',
    code: 'DGL-83',
    titleEn: 'Kongu Lock City Flyer: Coimbatore ➔ Dharapuram ➔ Dindigul',
    titleTa: 'கோவை ➔ தாராபுரம் ➔ திண்டுக்கல் விரைவு',
    description: 'Direct ~146 km SH-21 / NH-83 corridor through Sulur, Dharapuram, and Oddanchatram into Dindigul.',
    stops: ['stop_cbt_gandhipuram', 'stop_dharapuram', 'stop_dindigul'],
    targetSeconds: 7800,
    baseReward: 5900,
    color: '#f59e0b',
    unlockLevel: 1,
  },
  {
    id: 'route_kovai_thanjavur',
    code: 'TNJ-83',
    titleEn: 'Chola Delta Express: Coimbatore ➔ Erode ➔ Karur ➔ Trichy ➔ Thanjavur',
    titleTa: 'சோழா டெல்டா எக்ஸ்பிரஸ்: கோவை ➔ ஈரோடு ➔ கரூர் ➔ திருச்சி ➔ தஞ்சாவூர்',
    description: 'Authentic ~252 km Cauvery Basin run linking Kongu textile towns to Trichy and Thanjavur Big Temple.',
    stops: ['stop_cbt_gandhipuram', 'stop_erode', 'stop_karur', 'stop_trichy', 'stop_thanjavur'],
    targetSeconds: 13600,
    baseReward: 10200,
    color: '#d97706',
    unlockLevel: 1,
  },
  {
    id: 'route_madurai_rameswaram',
    code: 'RMD-87',
    titleEn: 'Pamban Sea Viaduct Express: Madurai ➔ Ramanathapuram ➔ Rameswaram',
    titleTa: 'பாம்பன் பாலம் விரைவு: மதுரை ➔ ராமநாதபுரம் ➔ ராமேஸ்வரம்',
    description: 'Scenic ~134 km NH-87 pilgrimage haul past Paramakudi, Ramanathapuram, and across the Pamban Sea Bridge.',
    stops: ['stop_madurai_per', 'stop_ramanathapuram', 'stop_rameswaram'],
    targetSeconds: 7200,
    baseReward: 6200,
    color: '#06b6d4',
    unlockLevel: 2,
  },
  {
    id: 'route_salem_chennai',
    code: 'NH48-C',
    titleEn: 'Capital NH-48 Flyer: Salem ➔ Krishnagiri ➔ Vellore ➔ Tambaram ➔ Chennai CMBT',
    titleTa: 'சேலம் ➔ கிருஷ்ணகிரி ➔ வேலூர் ➔ தாம்பரம் ➔ சென்னை கோயம்பேடு',
    description: 'Major ~342 km NH-48 six-lane express corridor through Krishnagiri, Vellore Fort, and Tambaram.',
    stops: ['stop_salem', 'stop_krishnagiri', 'stop_vellore', 'stop_chennai_tambaram', 'stop_chennai_cmbt'],
    targetSeconds: 17500,
    baseReward: 14800,
    color: '#3b82f6',
    unlockLevel: 1,
  },
  {
    id: 'route_erode_tiruppur',
    code: 'ETP-381',
    titleEn: 'Textile Belt Shuttle: Erode ➔ Perundurai ➔ Tiruppur',
    titleTa: 'ஈரோடு ➔ பெருந்துறை ➔ திருப்பூர்',
    description: 'Real ~56 km Kongu industrial shuttle linking Erode Central, Perundurai SIPCOT, and Tiruppur.',
    stops: ['stop_erode', 'stop_perundurai', 'stop_tiruppur'],
    targetSeconds: 3200,
    baseReward: 2650,
    color: '#14b8a6',
    unlockLevel: 1,
  },
  {
    id: 'route_trichy_chennai',
    code: 'GST-45',
    titleEn: 'Grand Southern Trunk: Trichy ➔ Villupuram ➔ Tambaram ➔ Chennai CMBT',
    titleTa: 'திருச்சி ➔ விழுப்புரம் ➔ தாம்பரம் ➔ சென்னை கோயம்பேடு',
    description: 'Classic ~330 km NH-45 GST Road express service across Samayapuram, Ulundurpet, Villupuram, and Tambaram.',
    stops: ['stop_trichy', 'stop_villupuram', 'stop_chennai_tambaram', 'stop_chennai_cmbt'],
    targetSeconds: 17000,
    baseReward: 14400,
    color: '#6366f1',
    unlockLevel: 1,
  },
  {
    id: 'route_ooty_mysore',
    code: 'MYS-766',
    titleEn: 'Nilgiri–Bandipur Interstate: Ooty ➔ Gudalur ➔ Mysore',
    titleTa: 'ஊட்டி ➔ கூடலூர் ➔ பந்திப்பூர் ➔ மைசூர்',
    description: 'Epic ~122 km mountain & wildlife forest expedition descending Ooty through Gudalur, Mudumalai, Bandipur, and Mysore.',
    stops: ['stop_ooty', 'stop_gudalur', 'stop_mysore'],
    targetSeconds: 9200,
    baseReward: 8400,
    color: '#22c55e',
    unlockLevel: 2,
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
  { id: 0, name: 'Driver Cockpit', hint: 'First-Person RHD Cockpit & Hands' },
  { id: 1, name: 'Dashboard Close-up', hint: 'Analog Cluster, Dual Air & Switches' },
  { id: 2, name: 'Front Windshield', hint: 'Panorama Windshield Highway View' },
  { id: 3, name: 'Exterior Front', hint: 'Front Grille & Coach Bumper View' },
  { id: 4, name: 'Exterior Rear', hint: '3rd Person Rear Chase Coach View' },
  { id: 5, name: 'Left-Side Cam', hint: 'Kerbside Boarding Door & Mirror Flank' },
  { id: 6, name: 'Right-Side Cam', hint: 'Driver Overtaking Flank View' },
  { id: 7, name: 'Free Camera', hint: '360° Touch/Drag Free Orbit Look' },
] as const;

export type WeatherId = 'sunny' | 'cloudy' | 'fog' | 'rain' | 'thunderstorm';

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
  {
    id: 'thunderstorm',
    name: 'Thunderstorm',
    nameTa: 'இடி மின்னல் மழை',
    desc: 'Severe cloudburst with lightning flashes, crosswind gusts & 56% slick grip',
    gripFactor: 0.56,
    rainIntensity: 1.0,
    skyDarken: 0.34,
    fogDensityMult: 3.0,
    thunderInterval: 4.5,
  },
];
