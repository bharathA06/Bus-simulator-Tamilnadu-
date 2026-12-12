import * as THREE from 'three';
import {
  BUS_STOPS,
  BusCategory,
  BusLivery,
  BusStop,
  ROUTES,
  RouteDefinition,
  TimeOfDayId,
} from './constants';

export type TerminalArchitecturalStyle =
  | 'kongu_twin_wing'
  | 'kongu_lake_arcade'
  | 'textile_sawtooth'
  | 'foothill_depot_gate'
  | 'coconut_mandapam'
  | 'nilgiri_foothill'
  | 'hill_slate_chalet'
  | 'knitwear_modern_truss'
  | 'cauvery_pavilion'
  | 'steel_industrial_hub'
  | 'mega_hub_cmbt'
  | 'gst_gateway_hub'
  | 'rockfort_arch'
  | 'gopuram_concourse'
  | 'temple_city_arcade'
  | 'cape_coastal_pier'
  | 'regional_town_stand';

export interface TerminalDepartureRow {
  serviceNo: string;
  operator: string;
  destinationTa: string;
  destinationEn: string;
  bay: number;
  timeStr: string;
  status: 'BOARDING' | 'ON TIME' | 'ARRIVING' | 'DEPARTED';
}

export interface CityTerminalSpec {
  stopId: string;
  terminalNameEn: string;
  terminalNameTa: string;
  city: string;
  tier: 'mega' | 'major' | 'regional' | 'hill';
  architecturalStyle: TerminalArchitecturalStyle;
  bayCount: number;
  widthM: number;
  depthM: number;
  setbackM: number;
  speedLimitKmh: number;
  roofPrimaryHex: number;
  roofAccentHex: number;
  wallHex: number;
  hasMaintenanceBay: boolean;
  hasFuelBay: boolean;
  facilities: string[];
  departures: TerminalDepartureRow[];
}

export interface TerminalBaySlot {
  bayNumber: number;
  isArrival: boolean;
  worldX: number;
  worldZ: number;
  heading: number;
  label: string;
}

export interface BusServiceInfo {
  registration: string;
  operator: string;
  serviceNumber: string;
  categoryLabel: string;
  busCategory: BusCategory;
  originEn: string;
  destinationEn: string;
  intermediateStops: string[];
  platformBay: number;
  scheduledDeparture: string;
  scheduledArrival: string;
}

export interface TerminalOperationsState {
  terminalId: string;
  terminalNameEn: string;
  terminalNameTa: string;
  architecturalStyle: TerminalArchitecturalStyle;
  isInTerminalZone: boolean;
  distanceMeters: number;
  speedLimitKmh: number;
  isGateSpeedViolation: boolean;
  selectedBay: number;
  assignedBay: number;
  bayCount: number;
  parkingAccuracyPct: number;
  isProperlyParked: boolean;
  gatePhase: 'outside' | 'entering' | 'bay_approach' | 'bay_aligned' | 'boarding' | 'ready_depart';
  crowdLevelLabel: 'Peak Rush' | 'Busy' | 'Moderate' | 'Quiet Night';
  demandMultiplier: number;
  hasMaintenanceBay: boolean;
  hasFuelBay: boolean;
  facilities: string[];
  departures: TerminalDepartureRow[];
  busServiceInfo: BusServiceInfo;
}

const DEPARTURE_TIME_SLOTS = ['06:15', '06:40', '07:10', '07:45', '08:20', '09:00', '10:30'];

function buildDeparturesForStop(stop: BusStop, bayCount: number): TerminalDepartureRow[] {
  const matchingRoutes = ROUTES.filter((r) => r.stops.includes(stop.id));
  const rows: TerminalDepartureRow[] = [];

  for (let i = 0; i < Math.min(5, Math.max(3, matchingRoutes.length)); i++) {
    const route = matchingRoutes[i % Math.max(1, matchingRoutes.length)];
    if (route) {
      const destStopId =
        route.stops[route.stops.length - 1] === stop.id
          ? route.stops[0]
          : route.stops[route.stops.length - 1];
      const destStop = BUS_STOPS.find((s) => s.id === destStopId) || stop;
      const isSetc = route.code.startsWith('SETC');
      rows.push({
        serviceNo: route.code,
        operator: isSetc ? 'SETC' : i === 2 ? 'PRIVATE' : 'TNSTC',
        destinationTa: destStop.nameTa.split('—')[0].trim(),
        destinationEn: destStop.city.toUpperCase(),
        bay: (i % Math.max(2, bayCount)) + 1,
        timeStr: DEPARTURE_TIME_SLOTS[i % DEPARTURE_TIME_SLOTS.length],
        status: i === 0 ? 'BOARDING' : i === 1 ? 'ARRIVING' : 'ON TIME',
      });
    }
  }

  if (rows.length < 3) {
    const fallbacks: Array<[string, string, string, string]> = [
      ['TN-EXP', 'TNSTC', 'கோயம்புத்தூர்', 'COIMBATORE'],
      ['SETC-1', 'SETC', 'மதுரை', 'MADURAI'],
      ['CITY-9', 'TNSTC', 'திருச்சி', 'TRICHY'],
    ];
    for (let f = rows.length; f < 3; f++) {
      const fb = fallbacks[f];
      rows.push({
        serviceNo: fb[0],
        operator: fb[1],
        destinationTa: fb[2],
        destinationEn: fb[3],
        bay: (f % Math.max(2, bayCount)) + 1,
        timeStr: DEPARTURE_TIME_SLOTS[f],
        status: f === 0 ? 'BOARDING' : 'ON TIME',
      });
    }
  }
  return rows;
}

const NAMED_TERMINAL_OVERRIDES: Record<
  string,
  Omit<CityTerminalSpec, 'stopId' | 'city' | 'departures'>
> = {
  stop_cbt_gandhipuram: {
    terminalNameEn: 'Coimbatore — Gandhipuram Central Bus Stand',
    terminalNameTa: 'கோயம்புத்தூர் — காந்திபுரம் மத்திய பேருந்து நிலையம்',
    tier: 'mega',
    architecturalStyle: 'kongu_twin_wing',
    bayCount: 8,
    widthM: 38,
    depthM: 18,
    setbackM: 24,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x065f46,
    roofAccentHex: 0xc8a45b,
    wallHex: 0xf1f5f9,
    hasMaintenanceBay: true,
    hasFuelBay: true,
    facilities: ['Ticket Counter', 'Waiting Hall', 'Tea & Meals', 'Restrooms', 'RO Water', 'Wash & Service Bay'],
  },
  stop_cbt_ukkadam: {
    terminalNameEn: 'Coimbatore — Ukkadam Bus Stand',
    terminalNameTa: 'கோயம்புத்தூர் — உக்கடம் பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'kongu_lake_arcade',
    bayCount: 6,
    widthM: 32,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x0f766e,
    roofAccentHex: 0xfacc15,
    wallHex: 0xe2e8f0,
    hasMaintenanceBay: false,
    hasFuelBay: true,
    facilities: ['Ticket Counter', 'Lakefront Waiting', 'Tea Stall', 'Restrooms', 'RO Water'],
  },
  stop_cbt_singanallur: {
    terminalNameEn: 'Coimbatore — Singanallur Bus Stand',
    terminalNameTa: 'கோயம்புத்தூர் — சிங்காநல்லூர் பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'textile_sawtooth',
    bayCount: 6,
    widthM: 32,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x1e3a8a,
    roofAccentHex: 0xfbbf24,
    wallHex: 0xf8fafc,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Ticket Counter', 'Passenger Lounge', 'Bakery & Tea', 'Restrooms', 'Security Cabin'],
  },
  stop_cbt_mtp_road: {
    terminalNameEn: 'Coimbatore — Mettupalayam Road Bus Terminal',
    terminalNameTa: 'கோயம்புத்தூர் — மேட்டுப்பாளையம் சாலை பேருந்து முனையம்',
    tier: 'major',
    architecturalStyle: 'foothill_depot_gate',
    bayCount: 5,
    widthM: 30,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x166534,
    roofAccentHex: 0xfde047,
    wallHex: 0xf1f5f9,
    hasMaintenanceBay: true,
    hasFuelBay: false,
    facilities: ['Ticket Counter', 'Hill Route Desk', 'Tea Canteen', 'Restrooms', 'Brake Check Pit'],
  },
  stop_pollachi: {
    terminalNameEn: 'Pollachi Municipal Bus Stand',
    terminalNameTa: 'பொள்ளாச்சி நகராட்சி பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'coconut_mandapam',
    bayCount: 6,
    widthM: 30,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x9a3412,
    roofAccentHex: 0xfacc15,
    wallHex: 0xfef3c7,
    hasMaintenanceBay: false,
    hasFuelBay: true,
    facilities: ['Ticket Counter', 'Coconut Chai Plaza', 'Waiting Hall', 'Restrooms', 'RO Water'],
  },
  stop_cbt_mtp: {
    terminalNameEn: 'Mettupalayam Foothills Bus Stand',
    terminalNameTa: 'மேட்டுப்பாளையம் பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'nilgiri_foothill',
    bayCount: 5,
    widthM: 28,
    depthM: 15,
    setbackM: 21,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x14532d,
    roofAccentHex: 0xfbbf24,
    wallHex: 0xf8fafc,
    hasMaintenanceBay: true,
    hasFuelBay: false,
    facilities: ['Ghat Dispatch Desk', 'Hill Tea Stall', 'Waiting Hall', 'Restrooms', 'Mountain Check'],
  },
  stop_ooty: {
    terminalNameEn: 'Ooty Central Hill Bus Stand',
    terminalNameTa: 'ஊட்டி மத்திய மலைப்பாதை பேருந்து நிலையம்',
    tier: 'hill',
    architecturalStyle: 'hill_slate_chalet',
    bayCount: 5,
    widthM: 28,
    depthM: 15,
    setbackM: 21,
    speedLimitKmh: 18,
    roofPrimaryHex: 0x334155,
    roofAccentHex: 0xd97706,
    wallHex: 0xfefce8,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Nilgiri Ticket Desk', 'Hot Masala Tea', 'Heated Lounge', 'Restrooms', 'Tourist Info'],
  },
  stop_tiruppur: {
    terminalNameEn: 'Tiruppur Central Bus Stand',
    terminalNameTa: 'திருப்பூர் மத்திய பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'knitwear_modern_truss',
    bayCount: 6,
    widthM: 32,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x312e81,
    roofAccentHex: 0xf59e0b,
    wallHex: 0xf1f5f9,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Ticket Counter', 'Waiting Concourse', 'Tiffin Centre', 'Restrooms', 'RO Water'],
  },
  stop_erode: {
    terminalNameEn: 'Erode Central Bus Stand',
    terminalNameTa: 'ஈரோடு மத்திய பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'cauvery_pavilion',
    bayCount: 7,
    widthM: 34,
    depthM: 17,
    setbackM: 23,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x7c2d12,
    roofAccentHex: 0xfde047,
    wallHex: 0xfef3c7,
    hasMaintenanceBay: true,
    hasFuelBay: false,
    facilities: ['Reservation Desk', 'Waiting Hall', 'Hotel & Tea', 'Restrooms', 'Service Pit'],
  },
  stop_salem: {
    terminalNameEn: 'Salem Central Integrated Bus Stand',
    terminalNameTa: 'சேலம் மத்திய ஒருங்கிணைந்த பேருந்து நிலையம்',
    tier: 'mega',
    architecturalStyle: 'steel_industrial_hub',
    bayCount: 8,
    widthM: 38,
    depthM: 18,
    setbackM: 24,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x1e293b,
    roofAccentHex: 0x38bdf8,
    wallHex: 0xe2e8f0,
    hasMaintenanceBay: true,
    hasFuelBay: true,
    facilities: ['SETC & TNSTC Counters', 'AC Waiting Lounge', 'Food Court', 'Restrooms', 'Bus Wash'],
  },
  stop_chennai_cmbt: {
    terminalNameEn: 'Chennai CMBT / Kilambakkam Mega Terminus',
    terminalNameTa: 'சென்னை கோயம்பேடு / கிளாம்பாக்கம் பேருந்து முனையம்',
    tier: 'mega',
    architecturalStyle: 'mega_hub_cmbt',
    bayCount: 10,
    widthM: 44,
    depthM: 20,
    setbackM: 26,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x0f172a,
    roofAccentHex: 0xc8a45b,
    wallHex: 0xf8fafc,
    hasMaintenanceBay: true,
    hasFuelBay: true,
    facilities: ['Mega Booking Plaza', 'AC Lounge', 'Restaurant Court', 'Restrooms', 'RO Water', 'Depot Wash Bay'],
  },
  stop_chennai_tambaram: {
    terminalNameEn: 'Chennai Tambaram Gateway Terminal',
    terminalNameTa: 'சென்னை தாம்பரம் பேருந்து முனையம்',
    tier: 'major',
    architecturalStyle: 'gst_gateway_hub',
    bayCount: 6,
    widthM: 32,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x1e3a8a,
    roofAccentHex: 0xc8a45b,
    wallHex: 0xf1f5f9,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['GST Ticket Desk', 'Waiting Hall', 'Canteen', 'Restrooms'],
  },
  stop_trichy: {
    terminalNameEn: 'Trichy Central Bus Stand',
    terminalNameTa: 'திருச்சி மத்திய பேருந்து நிலையம்',
    tier: 'mega',
    architecturalStyle: 'rockfort_arch',
    bayCount: 7,
    widthM: 36,
    depthM: 18,
    setbackM: 24,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x881337,
    roofAccentHex: 0xfbbf24,
    wallHex: 0xfef3c7,
    hasMaintenanceBay: true,
    hasFuelBay: false,
    facilities: ['SETC Desk', 'Rockfort Waiting Hall', 'Veg Restaurant', 'Restrooms', 'RO Water', 'Maintenance Bay'],
  },
  stop_madurai_mat: {
    terminalNameEn: 'Madurai Mattuthavani (MGR) Bus Terminal',
    terminalNameTa: 'மதுரை மாட்டுத்தாவணி ஒருங்கிணைந்த பேருந்து முனையம்',
    tier: 'mega',
    architecturalStyle: 'gopuram_concourse',
    bayCount: 8,
    widthM: 38,
    depthM: 18,
    setbackM: 24,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x7f1d1d,
    roofAccentHex: 0xfacc15,
    wallHex: 0xfef2f2,
    hasMaintenanceBay: true,
    hasFuelBay: true,
    facilities: ['Reservation Plaza', 'Meenakshi Lounge', 'Jigarthanda & Meals', 'Restrooms', 'Bus Wash'],
  },
  stop_madurai_per: {
    terminalNameEn: 'Madurai Periyar City Bus Stand',
    terminalNameTa: 'மதுரை பெரியார் நகரப் பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'temple_city_arcade',
    bayCount: 6,
    widthM: 30,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x991b1b,
    roofAccentHex: 0xfde047,
    wallHex: 0xfef3c7,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Town Ticket Counter', 'Waiting Arcade', 'Tea & Snacks', 'Restrooms'],
  },
  stop_kanyakumari: {
    terminalNameEn: 'Kanyakumari Triveni Bus Stand',
    terminalNameTa: 'கன்னியாகுமரி பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'cape_coastal_pier',
    bayCount: 5,
    widthM: 30,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x0369a1,
    roofAccentHex: 0xf8fafc,
    wallHex: 0xf0f9ff,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Coastal Ticket Desk', 'Sea Breeze Lounge', 'Tea & Juice', 'Restrooms', 'RO Water'],
  },
  stop_thanjavur: {
    terminalNameEn: 'Thanjavur New Central Bus Terminus',
    terminalNameTa: 'தஞ்சாவூர் புதிய மத்திய பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'gopuram_concourse',
    bayCount: 6,
    widthM: 34,
    depthM: 17,
    setbackM: 23,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x92400e,
    roofAccentHex: 0xfacc15,
    wallHex: 0xfef3c7,
    hasMaintenanceBay: true,
    hasFuelBay: true,
    facilities: ['Delta Booking Hall', 'Chola Heritage Lounge', 'Degree Coffee & Meals', 'Restrooms', 'RO Water'],
  },
  stop_ramanathapuram: {
    terminalNameEn: 'Ramanathapuram Aranmanai Bus Stand',
    terminalNameTa: 'ராமநாதபுரம் அரண்மனை பேருந்து நிலையம்',
    tier: 'regional',
    architecturalStyle: 'cape_coastal_pier',
    bayCount: 5,
    widthM: 28,
    depthM: 15,
    setbackM: 21,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x0e7490,
    roofAccentHex: 0xfde047,
    wallHex: 0xf0f9ff,
    hasMaintenanceBay: false,
    hasFuelBay: true,
    facilities: ['Coastal Ticket Counter', 'Pilgrim Waiting Hall', 'Tea & Snacks', 'Restrooms', 'RO Water'],
  },
  stop_pudukottai: {
    terminalNameEn: 'Pudukkottai Central Bus Stand',
    terminalNameTa: 'புதுக்கோட்டை மத்திய பேருந்து நிலையம்',
    tier: 'regional',
    architecturalStyle: 'temple_city_arcade',
    bayCount: 5,
    widthM: 28,
    depthM: 15,
    setbackM: 21,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x7c2d12,
    roofAccentHex: 0xfbbf24,
    wallHex: 0xfefce8,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Ticket Counter', 'Chettinad Arcade', 'Filter Coffee Stall', 'Restrooms'],
  },
  stop_krishnagiri: {
    terminalNameEn: 'Krishnagiri New Highway Bus Stand',
    terminalNameTa: 'கிருஷ்ணகிரி புதிய பேருந்து நிலையம்',
    tier: 'major',
    architecturalStyle: 'gst_gateway_hub',
    bayCount: 5,
    widthM: 30,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x1e40af,
    roofAccentHex: 0xf59e0b,
    wallHex: 0xf8fafc,
    hasMaintenanceBay: false,
    hasFuelBay: true,
    facilities: ['NH-48 Booking Desk', 'Mango City Lounge', 'Highway Canteen', 'Restrooms', 'RO Water'],
  },
  stop_vellore: {
    terminalNameEn: 'Vellore Fort Green Circle Bus Terminus',
    terminalNameTa: 'வேலூர் கோட்டை பசுமை வட்ட பேருந்து முனையம்',
    tier: 'major',
    architecturalStyle: 'rockfort_arch',
    bayCount: 6,
    widthM: 32,
    depthM: 16,
    setbackM: 22,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x065f46,
    roofAccentHex: 0xc8a45b,
    wallHex: 0xf1f5f9,
    hasMaintenanceBay: true,
    hasFuelBay: false,
    facilities: ['SETC & TNSTC Desk', 'Fort Waiting Hall', 'Biriyani & Tea Court', 'Restrooms', 'RO Water'],
  },
  stop_kinathukadavu: {
    terminalNameEn: 'Kinathukadavu Village Highway Bus Stand',
    terminalNameTa: 'கிணத்துக்கடவு கிராமிய பேருந்து நிலையம்',
    tier: 'regional',
    architecturalStyle: 'coconut_mandapam',
    bayCount: 4,
    widthM: 24,
    depthM: 14,
    setbackM: 20,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x15803d,
    roofAccentHex: 0xfde047,
    wallHex: 0xfefce8,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Village Ticket Shed', 'Coconut Grove Canopy', 'Tea Stall', 'RO Water'],
  },
  stop_gudalur: {
    terminalNameEn: 'Gudalur Nilgiri Forest Check Bus Stand',
    terminalNameTa: 'கூடலூர் நீலகிரி வனச்சாலை பேருந்து நிலையம்',
    tier: 'hill',
    architecturalStyle: 'hill_slate_chalet',
    bayCount: 5,
    widthM: 26,
    depthM: 15,
    setbackM: 21,
    speedLimitKmh: 18,
    roofPrimaryHex: 0x14532d,
    roofAccentHex: 0xfbbf24,
    wallHex: 0xf8fafc,
    hasMaintenanceBay: true,
    hasFuelBay: false,
    facilities: ['Forest Check Desk', 'Hill Tea Canteen', 'Waiting Hall', 'Restrooms', 'Brake Inspection'],
  },
  stop_mysore: {
    terminalNameEn: 'Mysore KSRTC Suburban Bus Terminus',
    terminalNameTa: 'மைசூர் மத்திய பேருந்து முனையம்',
    tier: 'mega',
    architecturalStyle: 'temple_city_arcade',
    bayCount: 6,
    widthM: 36,
    depthM: 18,
    setbackM: 24,
    speedLimitKmh: 20,
    roofPrimaryHex: 0x701a75,
    roofAccentHex: 0xc8a45b,
    wallHex: 0xfef3c7,
    hasMaintenanceBay: true,
    hasFuelBay: true,
    facilities: ['Interstate KSRTC/SETC Counter', 'Palace Heritage Lounge', 'South Indian Meals', 'Restrooms', 'Wash Bay'],
  },
};

const TERMINAL_SPEC_MAP: Map<string, CityTerminalSpec> = new Map();

function buildTerminalSpec(stop: BusStop): CityTerminalSpec {
  const override = NAMED_TERMINAL_OVERRIDES[stop.id];
  if (override) {
    return {
      stopId: stop.id,
      city: stop.city,
      ...override,
      departures: buildDeparturesForStop(stop, override.bayCount),
    };
  }

  const isHill = stop.environment === 'hill';
  const isCoastal = stop.environment === 'coastal';
  const bayCount = stop.radius >= 13 ? 5 : 4;
  return {
    stopId: stop.id,
    terminalNameEn: `${stop.nameEn} Bus Stand`,
    terminalNameTa: stop.nameTa,
    city: stop.city,
    tier: isHill ? 'hill' : 'regional',
    architecturalStyle: isHill
      ? 'hill_slate_chalet'
      : isCoastal
        ? 'cape_coastal_pier'
        : 'regional_town_stand',
    bayCount,
    widthM: isHill ? 24 : 26,
    depthM: 14,
    setbackM: 20,
    speedLimitKmh: isHill ? 18 : 20,
    roofPrimaryHex: isHill ? 0x1e293b : isCoastal ? 0x0284c7 : 0x065f46,
    roofAccentHex: 0xfacc15,
    wallHex: 0xf1f5f9,
    hasMaintenanceBay: false,
    hasFuelBay: false,
    facilities: ['Ticket Counter', 'Waiting Shed', 'Tea Stall', 'Restrooms', 'RO Water'],
    departures: buildDeparturesForStop(stop, bayCount),
  };
}

for (const stop of BUS_STOPS) {
  TERMINAL_SPEC_MAP.set(stop.id, buildTerminalSpec(stop));
}

export const ALL_CITY_TERMINAL_SPECS: CityTerminalSpec[] = BUS_STOPS.map(
  (s) => TERMINAL_SPEC_MAP.get(s.id)!
);

export function getCityTerminalSpec(stopId: string): CityTerminalSpec {
  return TERMINAL_SPEC_MAP.get(stopId) || ALL_CITY_TERMINAL_SPECS[0];
}

export function getTerminalBaySlots(stop: BusStop, spec: CityTerminalSpec): TerminalBaySlot[] {
  const fx = Math.sin(stop.idealHeading);
  const fz = Math.cos(stop.idealHeading);
  const count = Math.max(2, spec.bayCount);
  const span = Math.min(spec.widthM - 6, count * 3.8);
  const slots: TerminalBaySlot[] = [];
  for (let i = 0; i < count; i++) {
    const along = -span * 0.5 + (span * i) / Math.max(1, count - 1);
    slots.push({
      bayNumber: i + 1,
      isArrival: i === 0,
      worldX: stop.x + fx * along,
      worldZ: stop.z + fz * along,
      heading: stop.idealHeading,
      label: i === 0 ? 'Bay 1 (Arrival / Express)' : `Bay ${i + 1} (Departure)`,
    });
  }
  return slots;
}

export function computeTerminalPlacement(
  stop: BusStop,
  spec: CityTerminalSpec
): { worldX: number; worldZ: number; rotY: number } {
  const mag = Math.hypot(stop.shelterOffsetX, stop.shelterOffsetZ) || 1;
  const ux = stop.shelterOffsetX / mag;
  const uz = stop.shelterOffsetZ / mag;
  const distFromRoad = Math.hypot(stop.shelterOffsetX, stop.shelterOffsetZ) + spec.setbackM * 0.72;
  return {
    worldX: stop.x + ux * distFromRoad,
    worldZ: stop.z + uz * distFromRoad,
    rotY: stop.shelterRotY,
  };
}

function createTerminalLedDisplayTexture(spec: CityTerminalSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, 1024, 512);

  // Header band
  const accentCss = `#${spec.roofAccentHex.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = '#111827';
  ctx.fillRect(16, 16, 992, 118);
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, 992, 480);

  ctx.fillStyle = accentCss;
  ctx.font = 'bold 34px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(spec.terminalNameTa, 512, 62);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${spec.terminalNameEn.toUpperCase()}  ·  SPEED LIMIT ${spec.speedLimitKmh} KM/H`, 512, 108);

  // Column headers
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SVC', 36, 168);
  ctx.fillText('OPERATOR', 155, 168);
  ctx.fillText('DESTINATION (தமிழ் / ENG)', 315, 168);
  ctx.fillText('BAY', 765, 168);
  ctx.fillText('TIME', 855, 168);

  ctx.fillStyle = 'rgba(200,164,91,0.35)';
  ctx.fillRect(28, 180, 968, 2);

  spec.departures.slice(0, 5).forEach((row, idx) => {
    const y = 224 + idx * 54;
    if (idx % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(26, y - 32, 972, 46);
    }
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(row.serviceNo, 36, y);

    ctx.fillStyle = row.operator === 'SETC' ? '#38bdf8' : row.operator === 'PRIVATE' ? '#fb923c' : '#34d399';
    ctx.fillText(row.operator, 155, y);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px "Noto Sans Tamil", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${row.destinationTa} · ${row.destinationEn}`.slice(0, 34), 315, y);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`B${row.bay}`, 770, y);

    ctx.fillStyle = row.status === 'BOARDING' ? '#34d399' : '#cbd5e1';
    ctx.fillText(`${row.timeStr} ${row.status === 'BOARDING' ? '●' : ''}`, 852, y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGateSignTexture(lineTa: string, lineEn: string, bgHex: string, borderHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);

  ctx.fillStyle = borderHex;
  ctx.font = 'bold 28px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(lineTa, 256, 52);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(lineEn, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface BuiltCityTerminal {
  group: THREE.Group;
  detailGroup: THREE.Group;
  colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; kind?: string }>;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

/**
 * Builds an authentic, city-specific 3D Tamil Nadu bus terminal behind the kerbside bay.
 * Local +Z faces the main highway/apron; local -Z extends back into the concourse lot.
 * Drive-in apron & entry/exit arches have clear collider-free lanes for player & AI buses.
 */
export function createCityTerminalGroup(
  spec: CityTerminalSpec,
  worldX: number,
  worldY: number,
  worldZ: number,
  rotY: number,
  detailTier: 'low' | 'medium' | 'high' = 'high'
): BuiltCityTerminal {
  const group = new THREE.Group();
  const detailGroup = new THREE.Group();
  group.position.set(worldX, worldY, worldZ);
  group.rotation.y = rotY;
  group.add(detailGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const w = spec.widthM;
  const d = spec.depthM;

  const concourseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 }));
  const apronMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }));
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: spec.roofPrimaryHex, roughness: 0.42, metalness: 0.3 })
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: spec.roofAccentHex, roughness: 0.35, metalness: 0.35 })
  );
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.wallHex, roughness: 0.72 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.75, roughness: 0.28 }));
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.18,
    })
  );
  const benchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48 }));
  const warmLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.4,
    })
  );

  // 1. Apron Pad (+Z toward bus road) + Raised Passenger Concourse (-Z)
  const apronMesh = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w + 8, 0.08, 10)), apronMat);
  apronMesh.position.set(0, 0.04, d * 0.5 + 4.8);
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  const deckMesh = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w, 0.38, d)), concourseMat);
  deckMesh.position.set(0, 0.19, 0);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Yellow safety platform kerb edge & pedestrian zebra stripes
  const safetyEdge = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w, 0.12, 0.45)), accentMat);
  safetyEdge.position.set(0, 0.4, d * 0.5 - 0.2);
  group.add(safetyEdge);

  const zebraGeom = trackGeom(new THREE.BoxGeometry(0.45, 0.02, 2.2));
  const whitePaintMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
  for (let zx = -2.2; zx <= 2.2; zx += 0.9) {
    const zStripe = new THREE.Mesh(zebraGeom, whitePaintMat);
    zStripe.position.set(zx, 0.09, d * 0.5 + 1.4);
    detailGroup.add(zStripe);
  }

  // 2. Entry & Exit Gate Arch Portals flanking the Apron (clear 20m+ gap for buses!)
  const gateSpanX = w * 0.48;
  const gateZ = d * 0.5 + 5.2;
  const pillarGeom = trackGeom(new THREE.BoxGeometry(0.95, 5.6, 0.95));
  const createGatePortal = (xPos: number, ta: string, en: string, bg: string, border: string) => {
    const pL = new THREE.Mesh(pillarGeom, wallMat);
    pL.position.set(xPos - 2.6, 2.8, gateZ);
    const pR = new THREE.Mesh(pillarGeom, wallMat);
    pR.position.set(xPos + 2.6, 2.8, gateZ);
    const beam = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(6.2, 1.15, 0.9)), roofMat);
    beam.position.set(xPos, 5.55, gateZ);
    const signTex = trackTex(createGateSignTexture(ta, en, bg, border));
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.4,
      })
    );
    const signFace = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(5.6, 1.0)), signMat);
    signFace.position.set(xPos, 5.55, gateZ + 0.47);
    group.add(pL, pR, beam, signFace);
  };
  createGatePortal(-gateSpanX, 'நுழைவு · வேகம் 20', `ENTRY · MAX ${spec.speedLimitKmh} KM/H`, '#064e3b', '#facc15');
  createGatePortal(gateSpanX, 'வெளியேற்றம்', 'EXIT · SAFE JOURNEY', '#7f1d1d', '#fde047');

  // 3. Structural Columns via InstancedMesh + Bay Number Boards
  const colCount = Math.max(3, Math.min(10, spec.bayCount));
  const colGeom = trackGeom(new THREE.CylinderGeometry(0.24, 0.28, 5.4, 10));
  const colInst = new THREE.InstancedMesh(colGeom, steelMat, colCount * 2);
  const dummy = new THREE.Object3D();
  const baySpacing = (w - 6) / Math.max(1, colCount - 1);
  for (let i = 0; i < colCount; i++) {
    const px = -((w - 6) / 2) + i * baySpacing;
    dummy.position.set(px, 2.9, d * 0.5 - 1.1);
    dummy.updateMatrix();
    colInst.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(px, 2.9, -d * 0.5 + 1.2);
    dummy.updateMatrix();
    colInst.setMatrixAt(i * 2 + 1, dummy.matrix);

    const bayTex = trackTex(
      createGateSignTexture(
        i === 0 ? `வருகை · BAY ${i + 1}` : `நடைமேடை · BAY ${i + 1}`,
        i === 0 ? 'ARRIVAL / EXPRESS' : `DEPARTURE BAY ${i + 1}`,
        '#0f172a',
        '#facc15'
      )
    );
    const bayBoard = new THREE.Mesh(
      trackGeom(new THREE.BoxGeometry(2.1, 0.72, 0.16)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: bayTex,
          emissive: 0xffffff,
          emissiveMap: bayTex,
          emissiveIntensity: 0.45,
        })
      )
    );
    bayBoard.position.set(px, 4.35, d * 0.5 - 0.8);
    detailGroup.add(bayBoard);
  }
  colInst.instanceMatrix.needsUpdate = true;
  group.add(colInst);

  // 4. City-Specific Architectural Roof Canopy
  if (spec.architecturalStyle === 'hill_slate_chalet' || spec.architecturalStyle === 'nilgiri_foothill') {
    const gable = new THREE.Mesh(trackGeom(new THREE.ConeGeometry(w * 0.62, 3.4, 4)), roofMat);
    gable.rotation.y = Math.PI / 4;
    gable.scale.set(1.15, 1, (d + 3) / (w * 0.88));
    gable.position.set(0, 7.2, 0);
    const eaves = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w + 2.2, 0.35, d + 2.4)), accentMat);
    eaves.position.set(0, 5.5, 0);
    group.add(gable, eaves);
  } else if (spec.architecturalStyle === 'textile_sawtooth' || spec.architecturalStyle === 'steel_industrial_hub') {
    const bayN = 4;
    const segW = (w + 1.5) / bayN;
    for (let s = 0; s < bayN; s++) {
      const tooth = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(segW, 0.45, d + 2.2)), roofMat);
      tooth.position.set(-(w + 1.5) * 0.5 + segW * (s + 0.5), 5.95, 0.4);
      tooth.rotation.z = 0.16;
      const skylight = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.18, 0.9, d + 2)), glassMat);
      skylight.position.set(-(w + 1.5) * 0.5 + segW * (s + 1) - 0.15, 6.2, 0.4);
      group.add(tooth, skylight);
    }
  } else if (spec.architecturalStyle === 'gopuram_concourse' || spec.architecturalStyle === 'rockfort_arch') {
    const baseRoof = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w + 2, 0.55, d + 2.4)), roofMat);
    baseRoof.position.set(0, 5.75, 0.4);
    const tier1 = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w * 0.55, 1.3, 4.2)), accentMat);
    tier1.position.set(0, 6.65, d * 0.5 - 1.2);
    const tier2 = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w * 0.34, 1.15, 3.0)), roofMat);
    tier2.position.set(0, 7.85, d * 0.5 - 1.2);
    const kalasam = new THREE.Mesh(trackGeom(new THREE.ConeGeometry(0.55, 1.2, 8)), accentMat);
    kalasam.position.set(0, 8.95, d * 0.5 - 1.2);
    group.add(baseRoof, tier1, tier2, kalasam);
  } else if (spec.architecturalStyle === 'mega_hub_cmbt' || spec.architecturalStyle === 'kongu_twin_wing') {
    // Sweeping twin vaulted barrel roofs + glass atrium crest
    const vaultGeo = trackGeom(
      new THREE.CylinderGeometry(d * 0.56, d * 0.56, w + 2.2, 16, 1, false, 0, Math.PI)
    );
    const vault = new THREE.Mesh(vaultGeo, roofMat);
    vault.rotation.z = Math.PI / 2;
    vault.scale.set(0.32, 1, 1);
    vault.position.set(0, 5.7, 0.3);
    const skyAtrium = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w * 0.45, 1.1, d * 0.45)), glassMat);
    skyAtrium.position.set(0, 7.1, 0);
    const fascia = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w + 2.4, 0.35, d + 2.6)), accentMat);
    fascia.position.set(0, 5.5, 0.3);
    group.add(vault, skyAtrium, fascia);
  } else {
    const mainRoof = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w + 1.8, 0.52, d + 2.2)), roofMat);
    mainRoof.position.set(0, 5.75, 0.4);
    const trim = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w + 2.0, 0.24, d + 2.4)), accentMat);
    trim.position.set(0, 5.42, 0.4);
    group.add(mainRoof, trim);
  }

  // 5. Live Bilingual Electronic Departure Display Board
  const ledTex = trackTex(createTerminalLedDisplayTexture(spec));
  const ledMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ledTex,
      emissive: 0xffffff,
      emissiveMap: ledTex,
      emissiveIntensity: 0.7,
    })
  );
  const ledBoard = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(13.5, 4.2, 0.28)), ledMat);
  ledBoard.position.set(0, 7.8, d * 0.5 + 0.9);
  group.add(ledBoard);

  // 6. Ticket Counter, Waiting Hall Benches, Tea Canteen, Restrooms, RO Water & Security Booth
  const ticketPavilion = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(7.6, 3.4, 4.6)), wallMat);
  ticketPavilion.position.set(-w * 0.26, 2.05, -d * 0.24);
  const ticketGlass = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(6.2, 1.3, 4.68)), glassMat);
  ticketGlass.position.set(-w * 0.26, 2.4, -d * 0.24);
  const ticketTex = trackTex(
    createGateSignTexture('டிக்கெட் முன்பதிவு · OFFICE', 'TICKET COUNTERS & STATION MASTER', '#065f46', '#fde047')
  );
  const ticketSign = new THREE.Mesh(
    trackGeom(new THREE.PlaneGeometry(6.2, 0.95)),
    trackMat(new THREE.MeshStandardMaterial({ map: ticketTex, emissive: 0xffffff, emissiveMap: ticketTex, emissiveIntensity: 0.45 }))
  );
  ticketSign.position.set(-w * 0.26, 3.45, -d * 0.24 + 2.34);
  group.add(ticketPavilion, ticketGlass, ticketSign);

  // Canteen / Tea Stall
  const canteen = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(5.2, 3.0, 4.0)), wallMat);
  canteen.position.set(w * 0.27, 1.85, -d * 0.25);
  const canteenSignTex = trackTex(
    createGateSignTexture('உணவகம் & தேநீர்', 'CANTEEN & TEA STALL', '#9a3412', '#fef08a')
  );
  const canteenSign = new THREE.Mesh(
    trackGeom(new THREE.PlaneGeometry(4.6, 0.8)),
    trackMat(new THREE.MeshStandardMaterial({ map: canteenSignTex, emissive: 0xffffff, emissiveMap: canteenSignTex, emissiveIntensity: 0.45 }))
  );
  canteenSign.position.set(w * 0.27, 3.05, -d * 0.25 + 2.04);
  group.add(canteen, canteenSign);

  if (detailTier !== 'low') {
    // Waiting Hall Benches (Instanced)
    const benchCount = Math.min(6, Math.max(3, Math.floor(w / 6)));
    const benchInst = new THREE.InstancedMesh(trackGeom(new THREE.BoxGeometry(2.6, 0.5, 0.72)), benchMat, benchCount);
    for (let b = 0; b < benchCount; b++) {
      dummy.position.set(-w * 0.25 + b * (w * 0.14), 0.62, 1.6);
      dummy.updateMatrix();
      benchInst.setMatrixAt(b, dummy.matrix);
    }
    benchInst.instanceMatrix.needsUpdate = true;
    detailGroup.add(benchInst);

    // Restroom & Drinking Water Block
    const utilityBox = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(4.4, 2.7, 3.4)), wallMat);
    utilityBox.position.set(0, 1.7, -d * 0.28);
    const utilTex = trackTex(
      createGateSignTexture('குடிநீர் · கழிப்பறை', 'RO DRINKING WATER & RESTROOMS', '#0f172a', '#38bdf8')
    );
    const utilSign = new THREE.Mesh(
      trackGeom(new THREE.PlaneGeometry(3.9, 0.75)),
      trackMat(new THREE.MeshStandardMaterial({ map: utilTex, emissive: 0xffffff, emissiveMap: utilTex, emissiveIntensity: 0.4 }))
    );
    utilSign.position.set(0, 2.7, -d * 0.28 + 1.74);
    detailGroup.add(utilityBox, utilSign);

    // Security Cabin near Entry Gate
    const secCabin = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.2, 2.6, 2.2)), wallMat);
    secCabin.position.set(-gateSpanX - 3.6, 1.45, gateZ - 1.2);
    const secWin = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.25, 0.9, 1.6)), glassMat);
    secWin.position.set(-gateSpanX - 3.6, 1.9, gateZ - 1.2);
    detailGroup.add(secCabin, secWin);

    // Terminal Streetlamps
    const lampPoleGeom = trackGeom(new THREE.CylinderGeometry(0.08, 0.1, 6.2, 8));
    const lampHeadGeom = trackGeom(new THREE.BoxGeometry(0.85, 0.18, 0.4));
    [-w * 0.44, 0, w * 0.44].forEach((lx) => {
      const pole = new THREE.Mesh(lampPoleGeom, steelMat);
      pole.position.set(lx, 3.1, d * 0.5 + 1.8);
      const head = new THREE.Mesh(lampHeadGeom, warmLightMat);
      head.position.set(lx, 6.2, d * 0.5 + 2.05);
      detailGroup.add(pole, head);
    });
  }

  // 7. Optional Bus Wash & Maintenance Pit at Major Depots (placed off rear-side wing so road stays open)
  if (spec.hasMaintenanceBay) {
    const washGantry = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(5.6, 4.4, 8.0)), steelMat);
    washGantry.position.set(w * 0.5 + 4.2, 2.2, -1.5);
    const washRoof = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(6.2, 0.35, 8.6)), accentMat);
    washRoof.position.set(w * 0.5 + 4.2, 4.5, -1.5);
    const washTex = trackTex(
      createGateSignTexture('பஸ் பராமரிப்பு', 'DEPOT WASH & SERVICE BAY', '#1e3a8a', '#facc15')
    );
    const washSign = new THREE.Mesh(
      trackGeom(new THREE.PlaneGeometry(5.2, 0.9)),
      trackMat(new THREE.MeshStandardMaterial({ map: washTex, emissive: 0xffffff, emissiveMap: washTex, emissiveIntensity: 0.4 }))
    );
    washSign.position.set(w * 0.5 + 4.2, 4.0, 2.85);
    detailGroup.add(washGantry, washRoof, washSign);
  }

  // 8. World-space AABB collider ONLY around the concourse deck (never across the drive-in apron or roadway!)
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const halfW = w * 0.48;
  const halfD = d * 0.45;
  const colHalfX = halfW * cos + halfD * sin;
  const colHalfZ = halfW * sin + halfD * cos;

  return {
    group,
    detailGroup,
    colliders: [
      {
        minX: worldX - colHalfX,
        maxX: worldX + colHalfX,
        minZ: worldZ - colHalfZ,
        maxZ: worldZ + colHalfZ,
        kind: 'terminal',
      },
    ],
    geometries,
    materials,
    textures,
  };
}

export class TerminalOperationsTracker {
  private selectedBayByStop = new Map<string, number>();

  public selectBay(stopId: string, bayNumber: number) {
    const spec = getCityTerminalSpec(stopId);
    const clamped = Math.max(1, Math.min(spec.bayCount, Math.round(bayNumber)));
    this.selectedBayByStop.set(stopId, clamped);
  }

  public getSelectedBay(stopId: string): number {
    const existing = this.selectedBayByStop.get(stopId);
    if (existing) return existing;
    const spec = getCityTerminalSpec(stopId);
    return Math.min(2, spec.bayCount);
  }

  public evaluate(params: {
    busX: number;
    busZ: number;
    busHeading: number;
    speedKmh: number;
    activeStop: BusStop;
    route: RouteDefinition;
    livery: BusLivery;
    registration: string;
    timeOfDay: TimeOfDayId;
    doorsOpen: boolean;
    isBoardingActive: boolean;
  }): TerminalOperationsState {
    const {
      busX,
      busZ,
      busHeading,
      speedKmh,
      activeStop,
      route,
      livery,
      registration,
      timeOfDay,
      doorsOpen,
      isBoardingActive,
    } = params;

    const spec = getCityTerminalSpec(activeStop.id);
    const dist = Math.hypot(busX - activeStop.x, busZ - activeStop.z);
    const zoneRadius = spec.tier === 'mega' ? 58 : spec.tier === 'major' ? 46 : 36;
    const isInTerminalZone = dist <= zoneRadius;
    const absSpd = Math.abs(speedKmh);
    const isGateSpeedViolation = isInTerminalZone && absSpd > spec.speedLimitKmh + 2;

    const assignedBay = Math.min(spec.bayCount, 2);
    const selectedBay = this.getSelectedBay(activeStop.id);

    // Alignment accuracy relative to active stop bay pad and ideal heading
    const distNorm = Math.max(0, 1 - dist / Math.max(10, activeStop.radius + 3));
    const headingMatch = Math.max(
      0,
      Math.sin(busHeading) * Math.sin(activeStop.idealHeading) +
        Math.cos(busHeading) * Math.cos(activeStop.idealHeading)
    );
    const parkingAccuracyPct = isInTerminalZone
      ? Math.round((distNorm * 0.65 + headingMatch * 0.35) * 100)
      : 0;
    const isProperlyParked = dist <= activeStop.radius + 1.5 && absSpd <= 3 && headingMatch >= 0.55;

    let gatePhase: TerminalOperationsState['gatePhase'] = 'outside';
    if (isBoardingActive || (isProperlyParked && doorsOpen)) {
      gatePhase = 'boarding';
    } else if (isProperlyParked) {
      gatePhase = 'bay_aligned';
    } else if (isInTerminalZone && dist <= activeStop.radius + 14) {
      gatePhase = 'bay_approach';
    } else if (isInTerminalZone) {
      gatePhase = 'entering';
    }

    const crowdInfo: Record<TimeOfDayId, { label: TerminalOperationsState['crowdLevelLabel']; mult: number }> = {
      sunrise: { label: 'Peak Rush', mult: 1.35 },
      day: { label: 'Busy', mult: 1.05 },
      afternoon: { label: 'Busy', mult: 1.1 },
      sunset: { label: 'Peak Rush', mult: 1.4 },
      night: { label: 'Moderate', mult: 0.8 },
      midnight: { label: 'Quiet Night', mult: 0.6 },
    };
    const crowd = crowdInfo[timeOfDay] || { label: 'Busy', mult: 1.0 };

    const originStop = BUS_STOPS.find((s) => s.id === route.stops[0]) || activeStop;
    const destStop = BUS_STOPS.find((s) => s.id === route.stops[route.stops.length - 1]) || activeStop;
    const intermediateStops = route.stops
      .slice(1, -1)
      .map((sid) => BUS_STOPS.find((s) => s.id === sid)?.city || sid);

    const busCategory: BusCategory =
      livery.busCategory ||
      (livery.id === 'tnstc_mini_bus'
        ? 'mini_bus'
        : livery.id === 'mtc_low_floor'
          ? 'low_floor_city'
          : livery.id === 'tnstc_town_metro'
            ? 'city_town'
            : livery.id === 'tnstc_nilgiri_hill'
              ? 'hill_bus'
              : livery.id.startsWith('setc_')
                ? 'setc_long'
                : livery.id.startsWith('private_')
                  ? 'private_operator'
                  : livery.id === 'tnstc_express' || livery.id === 'tnstc_deluxe'
                    ? 'gov_express'
                    : 'gov_ordinary');

    return {
      terminalId: spec.stopId,
      terminalNameEn: spec.terminalNameEn,
      terminalNameTa: spec.terminalNameTa,
      architecturalStyle: spec.architecturalStyle,
      isInTerminalZone,
      distanceMeters: Math.round(dist),
      speedLimitKmh: spec.speedLimitKmh,
      isGateSpeedViolation,
      selectedBay,
      assignedBay,
      bayCount: spec.bayCount,
      parkingAccuracyPct,
      isProperlyParked,
      gatePhase,
      crowdLevelLabel: crowd.label,
      demandMultiplier: crowd.mult,
      hasMaintenanceBay: spec.hasMaintenanceBay,
      hasFuelBay: spec.hasFuelBay,
      facilities: spec.facilities,
      departures: spec.departures,
      busServiceInfo: {
        registration: registration || livery.defaultReg,
        operator: livery.operatorName || 'TNSTC Division',
        serviceNumber: `${route.code} / ${livery.serviceCode || 'TN'}`,
        categoryLabel: livery.busClass,
        busCategory,
        originEn: originStop.nameEn,
        destinationEn: destStop.nameEn,
        intermediateStops,
        platformBay: selectedBay,
        scheduledDeparture: '06:30 IST',
        scheduledArrival: `${Math.max(1, Math.round(route.targetSeconds / 3600))}h trip`,
      },
    };
  }
}
