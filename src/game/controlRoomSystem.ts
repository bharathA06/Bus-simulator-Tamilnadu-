import { BusCategory, WeatherId } from './constants';
import { VehicleConditionState } from './gameStore';

export type SeasonId = 'summer' | 'monsoon' | 'winter';
export type FestivalId = 'none' | 'pongal' | 'deepavali' | 'temple_fest';

export interface SeasonProfile {
  id: SeasonId;
  name: string;
  nameTa: string;
  tempOffsetC: number;
  rainProbabilityMult: number;
  fogProbabilityMult: number;
  floodRiskBase: number;
  roadWearRateMult: number;
  desc: string;
}

export interface FestivalProfile {
  id: FestivalId;
  name: string;
  nameTa: string;
  passengerSurgeMult: number;
  trafficDensityMult: number;
  fareBonusMult: number;
  desc: string;
}

export const SEASON_PROFILES: Record<SeasonId, SeasonProfile> = {
  summer: {
    id: 'summer',
    name: 'Agni Summer',
    nameTa: 'கோடை காலம்',
    tempOffsetC: 4.5,
    rainProbabilityMult: 0.35,
    fogProbabilityMult: 0.3,
    floodRiskBase: 0,
    roadWearRateMult: 0.85,
    desc: 'High ambient heat (+4.5°C), heavy AC load & radiator stress on ghats.',
  },
  monsoon: {
    id: 'monsoon',
    name: 'NE Monsoon',
    nameTa: 'வடகிழக்கு பருவமழை',
    tempOffsetC: -3.2,
    rainProbabilityMult: 2.1,
    fogProbabilityMult: 1.5,
    floodRiskBase: 1.0,
    roadWearRateMult: 1.85,
    desc: 'Frequent downpours, waterlogged underpasses & rapid pothole wear.',
  },
  winter: {
    id: 'winter',
    name: 'Margazhi Winter',
    nameTa: 'மார்கழி குளிர்காலம்',
    tempOffsetC: -5.5,
    rainProbabilityMult: 0.55,
    fogProbabilityMult: 2.3,
    floodRiskBase: 0.15,
    roadWearRateMult: 1.0,
    desc: 'Cool dawn mist & dense Nilgiri/highway hill fog.',
  },
};

export const FESTIVAL_PROFILES: Record<FestivalId, FestivalProfile> = {
  none: {
    id: 'none',
    name: 'Regular Weekday',
    nameTa: 'வழக்கமான நாள்',
    passengerSurgeMult: 1.0,
    trafficDensityMult: 1.0,
    fareBonusMult: 1.0,
    desc: 'Standard daily TNSTC / SETC commuter & highway schedule.',
  },
  pongal: {
    id: 'pongal',
    name: 'Thai Pongal Rush',
    nameTa: 'தை பொங்கல் சிறப்பு பேருந்து',
    passengerSurgeMult: 1.45,
    trafficDensityMult: 1.32,
    fareBonusMult: 1.18,
    desc: 'Village homecoming rush, extra luggage & +18% special service fares.',
  },
  deepavali: {
    id: 'deepavali',
    name: 'Deepavali Mega Rush',
    nameTa: 'தீபாவளி சிறப்பு பேருந்து',
    passengerSurgeMult: 1.6,
    trafficDensityMult: 1.45,
    fareBonusMult: 1.24,
    desc: 'Peak intercity highway congestion & maximum festive boarding.',
  },
  temple_fest: {
    id: 'temple_fest',
    name: 'Chithirai / Temple Fest',
    nameTa: 'திருவிழா சிறப்பு சேவை',
    passengerSurgeMult: 1.38,
    trafficDensityMult: 1.26,
    fareBonusMult: 1.14,
    desc: 'High pilgrim demand around Madurai, Palani & Delta corridors.',
  },
};

export interface VehicleDocumentsState {
  registrationNo: string;
  permitType: 'TN Stage Carriage' | 'Interstate Permit';
  insuranceTripsLeft: number;
  fcTripsLeft: number; // Fitness Certificate
  permitTripsLeft: number;
  pucTripsLeft: number; // Pollution Under Control
}

export function createDefaultVehicleDocuments(regNo: string = 'TN 38 N 1402'): VehicleDocumentsState {
  return {
    registrationNo: regNo,
    permitType: 'TN Stage Carriage',
    insuranceTripsLeft: 12,
    fcTripsLeft: 10,
    permitTripsLeft: 14,
    pucTripsLeft: 8,
  };
}

export interface DocumentComplianceReport {
  allValid: boolean;
  expiredDocs: string[];
  warningDocs: string[];
  totalFineRisk: number;
}

export function evaluateDocumentCompliance(
  docs: VehicleDocumentsState | undefined,
  requiresInterstate: boolean = false
): DocumentComplianceReport {
  const safe = docs || createDefaultVehicleDocuments();
  const expiredDocs: string[] = [];
  const warningDocs: string[] = [];

  if (safe.insuranceTripsLeft <= 0) expiredDocs.push('Insurance');
  else if (safe.insuranceTripsLeft <= 2) warningDocs.push('Insurance');

  if (safe.fcTripsLeft <= 0) expiredDocs.push('Fitness Certificate (FC)');
  else if (safe.fcTripsLeft <= 2) warningDocs.push('Fitness Certificate (FC)');

  if (safe.permitTripsLeft <= 0) expiredDocs.push('Route Permit');
  else if (safe.permitTripsLeft <= 2) warningDocs.push('Route Permit');

  if (safe.pucTripsLeft <= 0) expiredDocs.push('PUC Emission');
  else if (safe.pucTripsLeft <= 2) warningDocs.push('PUC Emission');

  if (requiresInterstate && safe.permitType !== 'Interstate Permit') {
    expiredDocs.push('Interstate Endorsement');
  }

  return {
    allValid: expiredDocs.length === 0,
    expiredDocs,
    warningDocs,
    totalFineRisk: expiredDocs.length * 120,
  };
}

export type PreTripCheckId =
  | 'tyres'
  | 'lights'
  | 'mirrors'
  | 'brakes'
  | 'doors'
  | 'fuel'
  | 'engine';

export interface PreTripCheckItem {
  id: PreTripCheckId;
  label: string;
  detail: string;
  checked: boolean;
  status: 'good' | 'warn' | 'critical';
  reading: string;
}

export interface PreTripInspectionState {
  status: 'pending' | 'passed' | 'skipped';
  items: PreTripCheckItem[];
  scorePct: number;
}

export function buildPreTripChecks(
  condition: VehicleConditionState | undefined,
  fuelPct: number,
  airPressure: number
): PreTripCheckItem[] {
  const tyres = condition?.tyres ?? 100;
  const lights = condition?.lights ?? 100;
  const mirrorsOk = !(condition?.zones?.leftMirrorDamaged || condition?.zones?.rightMirrorDamaged);
  const brakes = condition?.brakes ?? 100;
  const doors = condition?.doors ?? 100;
  const engine = condition?.engine ?? 100;

  return [
    {
      id: 'tyres',
      label: 'Tyres & Wheel Nuts',
      detail: 'Tread depth, sidewall cuts & lug torque',
      checked: false,
      status: tyres < 45 ? 'critical' : tyres < 75 ? 'warn' : 'good',
      reading: `${Math.round(tyres)}% tread`,
    },
    {
      id: 'lights',
      label: 'Headlamps & Indicators',
      detail: 'Low/high beam, hazard & brake tail lamps',
      checked: false,
      status:
        condition?.zones?.leftHeadlightBroken || condition?.zones?.rightHeadlightBroken
          ? 'critical'
          : lights < 75
          ? 'warn'
          : 'good',
      reading: `${Math.round(lights)}% output`,
    },
    {
      id: 'mirrors',
      label: 'Blind-Spot & Side Mirrors',
      detail: 'Wide-angle kerb & overtaking mirror alignment',
      checked: false,
      status: mirrorsOk ? 'good' : 'critical',
      reading: mirrorsOk ? 'Aligned' : 'Damaged',
    },
    {
      id: 'brakes',
      label: 'Air Brakes & Reservoir PSI',
      detail: 'Dual circuit pneumatic pressure & slack adjusters',
      checked: false,
      status: brakes < 45 || airPressure < 60 ? 'critical' : brakes < 75 ? 'warn' : 'good',
      reading: `${Math.round(brakes)}% · ${Math.round(airPressure)} PSI`,
    },
    {
      id: 'doors',
      label: 'Pneumatic Entry Doors',
      detail: 'Front/rear door seal, emergency valve & buzzers',
      checked: false,
      status: condition?.zones?.doorJammed ? 'critical' : doors < 75 ? 'warn' : 'good',
      reading: condition?.zones?.doorJammed ? 'Jammed' : `${Math.round(doors)}%`,
    },
    {
      id: 'fuel',
      label: 'Diesel Tank & DEF Level',
      detail: 'Verify diesel reserve for assigned corridor',
      checked: false,
      status: fuelPct < 20 ? 'critical' : fuelPct < 38 ? 'warn' : 'good',
      reading: `${Math.round(fuelPct)}% tank`,
    },
    {
      id: 'engine',
      label: 'BS6 Engine & Coolant',
      detail: 'Radiator hoses, belt tension & oil level',
      checked: false,
      status: engine < 45 ? 'critical' : engine < 75 ? 'warn' : 'good',
      reading: `${Math.round(engine)}% health`,
    },
  ];
}

export type LuggageBalance = 'balanced' | 'front' | 'rear';

export interface LuggageManifestState {
  smallCount: number;
  mediumCount: number;
  heavyCount: number;
  totalWeightKg: number;
  maxCapacityKg: number;
  balance: LuggageBalance;
}

export function getLuggageCapacityByCategory(category?: BusCategory): number {
  switch (category) {
    case 'setc_long':
      return 900;
    case 'private_operator':
      return 850;
    case 'gov_express':
      return 650;
    case 'hill_bus':
      return 500;
    case 'low_floor_city':
      return 240;
    case 'city_town':
      return 280;
    case 'mini_bus':
      return 180;
    default:
      return 480;
  }
}

export interface PassengerBreakRequest {
  id: string;
  type: 'toilet' | 'tea' | 'food';
  label: string;
  labelTa: string;
  urgencySec: number;
  maxUrgencySec: number;
  fulfilled: boolean;
}

export interface MedicalEmergencyState {
  active: boolean;
  passengerDesc: string;
  condition: string;
  hospitalId: string;
  hospitalName: string;
  hospitalX: number;
  hospitalZ: number;
  timeRemainingSec: number;
  severity: 'urgent' | 'critical';
}

export interface BreakdownState {
  active: boolean;
  reason: string;
  recoveryMode: 'none' | 'mechanic' | 'tow';
  etaSeconds: number;
  totalEtaSeconds: number;
}

export interface ParkingAssistState {
  active: boolean;
  rearDistanceM: number;
  lateralOffsetM: number;
  headingErrorDeg: number;
  zone: 'clear' | 'caution' | 'danger' | 'aligned';
}

export type ReplayCameraMode = 'dashcam' | 'chase' | 'wheel' | 'overhead';

export interface ReplayIncidentBookmark {
  id: string;
  tSec: number;
  label: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface ScheduleAdherenceState {
  status: 'EARLY' | 'ON TIME' | 'DELAYED';
  deltaSec: number; // positive = ahead, negative = late
  scheduledStopLabel: string;
  crossingGraceSec: number;
}

export type ControlRoomCallCategory =
  | 'traffic_diversion'
  | 'flood_alert'
  | 'medical_emergency'
  | 'festival_surge'
  | 'breakdown_support'
  | 'schedule_check'
  | 'permit_audit'
  | 'rest_clearance';

export interface ControlRoomChoice {
  id: string;
  label: string;
  hint: string;
  style: 'primary' | 'secondary' | 'warning';
}

export interface ControlRoomCall {
  id: string;
  caller: string;
  channel: string;
  category: ControlRoomCallCategory;
  title: string;
  messageEn: string;
  messageTa: string;
  urgencySec: number;
  choices: ControlRoomChoice[];
  resolved?: boolean;
  selectedChoiceLabel?: string;
}

export interface ControlRoomLogEntry {
  id: string;
  timeLabel: string;
  sender: 'CONTROL' | 'DRIVER';
  text: string;
}

export type DriverOutboundActionId =
  | 'report_road_damage'
  | 'request_mechanic'
  | 'request_tow'
  | 'request_hospital_corridor'
  | 'notify_delay';

export interface ControlRoomResolution {
  logText: string;
  announcementEn: string;
  announcementTa: string;
  moneyDelta: number;
  reputationDelta: number;
  scheduleGraceSec: number;
  diversionMode?: 'avoid_flood' | 'highway_bypass' | 'hospital_priority' | 'none';
  acceptMedicalEmergency?: boolean;
  grantRestAllowance?: boolean;
}

export class ControlRoomManager {
  public activeCall: ControlRoomCall | null = null;
  public logs: ControlRoomLogEntry[] = [];
  public unreadCount = 0;
  public nextCallCooldown = 26;
  private seq = 0;
  private usedCategories = new Set<ControlRoomCallCategory>();

  public reset(routeTitle: string) {
    this.activeCall = null;
    this.unreadCount = 0;
    this.nextCallCooldown = 22;
    this.usedCategories.clear();
    this.logs = [
      {
        id: 'cr_boot',
        timeLabel: '00:00',
        sender: 'CONTROL',
        text: `Coimbatore Central Control online. Tracking ${routeTitle}.`,
      },
    ];
  }

  private nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}_${this.seq}`;
  }

  private fmtElapsed(elapsedSec: number): string {
    const m = Math.floor(elapsedSec / 60);
    const s = Math.floor(elapsedSec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  public addLog(sender: 'CONTROL' | 'DRIVER', text: string, elapsedSec: number) {
    this.logs = [
      {
        id: this.nextId('log'),
        timeLabel: this.fmtElapsed(elapsedSec),
        sender,
        text,
      },
      ...this.logs,
    ].slice(0, 18);
  }

  public triggerScenario(
    category: ControlRoomCallCategory,
    elapsedSec: number,
    context: {
      stopName?: string;
      hospitalName?: string;
      floodName?: string;
      festivalName?: string;
      delaySec?: number;
    } = {}
  ): ControlRoomCall | null {
    if (this.activeCall && !this.activeCall.resolved) return null;

    let call: ControlRoomCall;
    switch (category) {
      case 'flood_alert':
        call = {
          id: this.nextId('call'),
          caller: 'Regional Flood & Traffic Desk',
          channel: 'CH-04 MONSOON',
          category,
          title: 'Waterlogging Alert Ahead',
          messageEn: `Control Room alert: Heavy waterlogging reported near ${context.floodName || 'underpass ahead'}. Reroute or proceed below 25 km/h.`,
          messageTa: 'முன்னால் உள்ள சுரங்கப்பாதையில் மழைநீர் தேங்கியுள்ளது. மாற்றுப்பாதையில் செல்லவும் அல்லது மெதுவாக செல்லவும்.',
          urgencySec: 32,
          choices: [
            {
              id: 'divert_flood',
              label: 'Accept Flood Diversion',
              hint: '+60s grace, safe bypass',
              style: 'primary',
            },
            {
              id: 'crawl_through',
              label: 'Crawl Slowly (<25 km/h)',
              hint: 'Keep direct route, watch water depth',
              style: 'warning',
            },
          ],
        };
        break;
      case 'medical_emergency':
        call = {
          id: this.nextId('call'),
          caller: '108 & Fleet Medical Desk',
          channel: 'CH-01 PRIORITY',
          category,
          title: 'Onboard Medical Emergency',
          messageEn: `Passenger experiencing severe dizziness! Nearest trauma unit: ${context.hospitalName || 'Government General Hospital'}. Divert immediately?`,
          messageTa: 'பயணிக்கு உடல்நலக் குறைவு! அருகிலுள்ள அரசு மருத்துவமனைக்கு உடனே திருப்பவும்.',
          urgencySec: 28,
          choices: [
            {
              id: 'divert_hospital',
              label: 'Divert to Hospital Now',
              hint: 'GPS reroute + Hero Bonus',
              style: 'primary',
            },
            {
              id: 'summon_ambulance',
              label: 'Hold at Next Bay for 108',
              hint: 'Continue route at reduced speed',
              style: 'secondary',
            },
          ],
        };
        break;
      case 'festival_surge':
        call = {
          id: this.nextId('call'),
          caller: 'TNSTC Dispatch HQ',
          channel: 'CH-02 EXPRESS',
          category,
          title: `${context.festivalName || 'Festival'} Crowd Surge`,
          messageEn: `Heavy passenger queue waiting at ${context.stopName || 'next main terminal'}. Authorize extra standby boarding?`,
          messageTa: 'பேருந்து நிலையத்தில் அதிக பயணிகள் காத்திருக்கின்றனர். கூடுதல் பயணிகளை ஏற்றவும்.',
          urgencySec: 30,
          choices: [
            {
              id: 'extra_boarding',
              label: 'Accept Extra Load (+₹180)',
              hint: 'Heavier bus mass, high ticket earnings',
              style: 'primary',
            },
            {
              id: 'keep_express',
              label: 'Express Schedule Priority',
              hint: 'Keep strict timetable',
              style: 'secondary',
            },
          ],
        };
        break;
      case 'traffic_diversion':
        call = {
          id: this.nextId('call'),
          caller: 'Highway Patrol Control',
          channel: 'CH-03 HIGHWAY',
          category,
          title: 'NH Highway Congestion Ahead',
          messageEn: 'Multi-truck breakdown causing 15-min bottleneck ahead. Control authorizes outer bypass corridor.',
          messageTa: 'நெடுஞ்சாலையில் போக்குவரத்து நெரிசல். புறவழிச்சாலை வழியாக செல்ல கட்டுப்பாட்டு அறை அனுமதிக்கிறது.',
          urgencySec: 30,
          choices: [
            {
              id: 'take_bypass',
              label: 'Use Bypass Corridor',
              hint: '+75s schedule cushion, smooth flow',
              style: 'primary',
            },
            {
              id: 'stay_trunk',
              label: 'Stay on Main Trunk',
              hint: 'Risk traffic slowdown',
              style: 'secondary',
            },
          ],
        };
        break;
      case 'schedule_check':
        call = {
          id: this.nextId('call'),
          caller: 'Division Timekeeper',
          channel: 'CH-02 SCHEDULE',
          category,
          title: 'Timetable & Crossing Check',
          messageEn: `Coach running ${Math.abs(Math.round(context.delaySec || 25))}s behind target schedule. Confirm cause for log.`,
          messageTa: 'பேருந்து நேர அட்டவணையை விட சற்று தாமதமாக செல்கிறது. காரணத்தை உறுதிப்படுத்தவும்.',
          urgencySec: 26,
          choices: [
            {
              id: 'log_traffic_weather',
              label: 'Log Traffic / Gate Delay',
              hint: 'Schedule grace +50s',
              style: 'primary',
            },
            {
              id: 'push_pace',
              label: 'Make Up Time Safely',
              hint: '+0.15 Rep if on-time finish',
              style: 'secondary',
            },
          ],
        };
        break;
      case 'permit_audit':
        call = {
          id: this.nextId('call'),
          caller: 'RTO & Enforcement Desk',
          channel: 'CH-05 COMPLIANCE',
          category,
          title: 'Live Permit & FC Check',
          messageEn: 'RTO enforcement checkpost active ahead. Transmit digital FC, Insurance & Stage Permit packet.',
          messageTa: 'முன்னால் வட்டார போக்குவரத்து சோதனை சாவடி. வாகன ஆவணங்களை சரிபார்க்கவும்.',
          urgencySec: 26,
          choices: [
            {
              id: 'transmit_docs',
              label: 'Transmit Digital Docs',
              hint: 'Instant checkpost clearance',
              style: 'primary',
            },
            {
              id: 'manual_stop',
              label: 'Stop Physically at Booth',
              hint: 'Manual verification at gate',
              style: 'secondary',
            },
          ],
        };
        break;
      case 'rest_clearance':
        call = {
          id: this.nextId('call'),
          caller: 'Passenger Welfare Desk',
          channel: 'CH-02 WELFARE',
          category,
          title: 'Tea & Rest Stop Request',
          messageEn: 'Passengers requesting a 10-minute highway tea & washroom halt at the next plaza.',
          messageTa: 'பயணிகள் தேநீர் மற்றும் கழிப்பறை இடைவேளை கோருகின்றனர்.',
          urgencySec: 28,
          choices: [
            {
              id: 'approve_break',
              label: 'Approve Rest Plaza Stop',
              hint: '+45s grace, +0.15 Reputation',
              style: 'primary',
            },
            {
              id: 'continue_nonstop',
              label: 'Express Non-Stop Run',
              hint: 'Maintain ETA without stop',
              style: 'warning',
            },
          ],
        };
        break;
      case 'breakdown_support':
      default:
        call = {
          id: this.nextId('call'),
          caller: 'Depot Technical Control',
          channel: 'CH-01 SOS',
          category: 'breakdown_support',
          title: 'Mechanical Health Warning',
          messageEn: 'Telematics flagged drivetrain heat or low chassis health. Dispatch mobile mechanic van ahead?',
          messageTa: 'பேருந்து இயந்திர வெப்பநிலை அதிகமாக உள்ளது. பழுது நீக்கும் வாகனம் அனுப்பவா?',
          urgencySec: 30,
          choices: [
            {
              id: 'dispatch_van',
              label: 'Dispatch Mobile Mechanic (₹90)',
              hint: 'Restores +35% health en route',
              style: 'primary',
            },
            {
              id: 'limp_mode',
              label: 'Nurse Coach to Terminal',
              hint: 'No cost, watch engine temp',
              style: 'warning',
            },
          ],
        };
        break;
    }

    this.usedCategories.add(category);
    this.activeCall = call;
    this.unreadCount += 1;
    this.addLog('CONTROL', `${call.title}: ${call.messageEn}`, elapsedSec);
    return call;
  }

  public pickNextScenarioCategory(params: {
    weather: WeatherId;
    isFloodRisk: boolean;
    healthPct: number;
    scheduleDeltaSec: number;
    hasFestival: boolean;
    hasHospitalNearby: boolean;
    hasBreakPending: boolean;
  }): ControlRoomCallCategory {
    const candidates: ControlRoomCallCategory[] = [];
    if (params.isFloodRisk || params.weather === 'rain' || params.weather === 'thunderstorm') {
      candidates.push('flood_alert');
    }
    if (params.healthPct < 58) candidates.push('breakdown_support');
    if (params.hasHospitalNearby) candidates.push('medical_emergency');
    if (params.scheduleDeltaSec < -20) candidates.push('schedule_check');
    if (params.hasFestival) candidates.push('festival_surge');
    if (params.hasBreakPending) candidates.push('rest_clearance');
    candidates.push('traffic_diversion', 'permit_audit', 'schedule_check');

    const fresh = candidates.find((c) => !this.usedCategories.has(c));
    if (fresh) return fresh;
    this.usedCategories.clear();
    return candidates[0];
  }

  public respondToCall(choiceId: string, elapsedSec: number): ControlRoomResolution | null {
    if (!this.activeCall) return null;
    const choice = this.activeCall.choices.find((c) => c.id === choiceId) || this.activeCall.choices[0];
    this.activeCall = {
      ...this.activeCall,
      resolved: true,
      selectedChoiceLabel: choice.label,
    };
    this.unreadCount = 0;

    let res: ControlRoomResolution = {
      logText: `Acknowledged (${choice.label}).`,
      announcementEn: 'Control room instruction acknowledged. Thank you for travelling with TNSTC.',
      announcementTa: 'கட்டுப்பாட்டு அறை தகவல் உறுதி செய்யப்பட்டது.',
      moneyDelta: 0,
      reputationDelta: 0.08,
      scheduleGraceSec: 0,
      diversionMode: 'none',
    };

    switch (choice.id) {
      case 'divert_flood':
        res = {
          logText: 'Diverting around flooded underpass per Control instruction.',
          announcementEn: 'Due to monsoon waterlogging ahead, this bus is taking a safe diversion.',
          announcementTa: 'மழைநீர் தேக்கம் காரணமாக பேருந்து பாதுகாப்பான மாற்றுப் பாதையில் செல்கிறது.',
          moneyDelta: 40,
          reputationDelta: 0.14,
          scheduleGraceSec: 60,
          diversionMode: 'avoid_flood',
        };
        break;
      case 'crawl_through':
        res = {
          logText: 'Proceeding cautiously through flooded stretch below 25 km/h.',
          announcementEn: 'We are crossing a waterlogged stretch slowly for passenger safety.',
          announcementTa: 'பாதுகாப்பிற்காக மழைநீர் தேங்கிய சாலையை மெதுவாக கடக்கிறோம்.',
          moneyDelta: 0,
          reputationDelta: 0.04,
          scheduleGraceSec: 25,
          diversionMode: 'none',
        };
        break;
      case 'divert_hospital':
        res = {
          logText: 'PRIORITY GREEN CORRIDOR: Diverting directly to nearest hospital.',
          announcementEn: 'Medical emergency onboard. Diverting immediately to the nearest hospital.',
          announcementTa: 'அவசர மருத்துவ உதவிக்காக பேருந்து அருகிலுள்ள மருத்துவமனைக்கு செல்கிறது.',
          moneyDelta: 0,
          reputationDelta: 0.2,
          scheduleGraceSec: 120,
          diversionMode: 'hospital_priority',
          acceptMedicalEmergency: true,
        };
        break;
      case 'extra_boarding':
        res = {
          logText: 'Authorized festival standby boarding at upcoming stop.',
          announcementEn: 'Festival special standby passengers permitted on this coach.',
          announcementTa: 'திருவிழா சிறப்பு பயணிகள் ஏற அனுமதிக்கப்படுகிறது.',
          moneyDelta: 180,
          reputationDelta: 0.12,
          scheduleGraceSec: 35,
        };
        break;
      case 'take_bypass':
        res = {
          logText: 'Routing via outer bypass to clear NH bottleneck.',
          announcementEn: 'Taking highway bypass corridor to avoid congestion ahead.',
          announcementTa: 'போக்குவரத்து நெரிசலை தவிர்க்க புறவழிச்சாலை வழியாக செல்கிறோம்.',
          moneyDelta: 35,
          reputationDelta: 0.1,
          scheduleGraceSec: 75,
          diversionMode: 'highway_bypass',
        };
        break;
      case 'log_traffic_weather':
        res = {
          logText: 'Logged verified highway/gate delay with Division Timekeeper.',
          announcementEn: 'Our arrival is slightly delayed due to traffic. Thank you for your patience.',
          announcementTa: 'போக்குவரத்து காரணமாக பேருந்து சற்று தாமதமாகும். ஒத்துழைப்புக்கு நன்றி.',
          moneyDelta: 0,
          reputationDelta: 0.06,
          scheduleGraceSec: 50,
        };
        break;
      case 'transmit_docs':
        res = {
          logText: 'Transmitted e-Permit, FC & Insurance bundle to RTO Enforcement.',
          announcementEn: 'Electronic checkpost clearance completed.',
          announcementTa: 'மின்னணு வாகன ஆவண சரிபார்ப்பு முடிந்தது.',
          moneyDelta: 30,
          reputationDelta: 0.08,
          scheduleGraceSec: 15,
        };
        break;
      case 'approve_break':
        res = {
          logText: 'Approved 10-minute highway tea & restroom break at next plaza.',
          announcementEn: 'A brief tea and restroom break will be provided at the next highway plaza.',
          announcementTa: 'அடுத்த நெடுஞ்சாலை நிறுத்தத்தில் தேநீர் மற்றும் கழிப்பறை இடைவேளை வழங்கப்படும்.',
          moneyDelta: 0,
          reputationDelta: 0.15,
          scheduleGraceSec: 45,
          grantRestAllowance: true,
        };
        break;
      case 'continue_nonstop':
        res = {
          logText: 'Continuing express non-stop service.',
          announcementEn: 'This is a non-stop express service.',
          announcementTa: 'இது நிற்காமல் செல்லும் விரைவு பேருந்து.',
          moneyDelta: 0,
          reputationDelta: -0.06,
          scheduleGraceSec: 0,
        };
        break;
      case 'dispatch_van':
        res = {
          logText: 'Requested Depot Mobile Mechanic unit to intercept ahead.',
          announcementEn: 'Depot inspection team scheduled to inspect coach systems shortly.',
          announcementTa: 'பணிமனை தொழில்நுட்ப குழு பேருந்தை விரைவில் ஆய்வு செய்யும்.',
          moneyDelta: -90,
          reputationDelta: 0.1,
          scheduleGraceSec: 30,
        };
        break;
      default:
        break;
    }

    this.addLog('DRIVER', res.logText, elapsedSec);
    return res;
  }
}

export interface CabinComfortState {
  windowsOpen: boolean;
  curtainsClosed: boolean;
  acOn: boolean;
  readingLightsOn: boolean;
  seatsReclined: boolean;
}

export type WildlifeSpecies = 'cattle' | 'spotted_deer' | 'elephant';

export interface WildlifeCrossingState {
  active: boolean;
  species: WildlifeSpecies;
  label: string;
  labelTa: string;
  x: number;
  z: number;
  heading: number;
  distanceM: number;
  clearedByHorn: boolean;
}

export function pickWildlifeSpecies(zone: string): {
  species: WildlifeSpecies;
  label: string;
  labelTa: string;
} {
  if (zone === 'hill' || zone === 'forest') {
    const roll = Math.random();
    if (roll < 0.45) {
      return { species: 'elephant', label: 'Wild Elephant Crossing', labelTa: 'காட்டு யானை கடக்கிறது' };
    }
    return { species: 'spotted_deer', label: 'Spotted Deer Herd', labelTa: 'புள்ளிமான் கடக்கிறது' };
  }
  return { species: 'cattle', label: 'Rural Cattle Crossing', labelTa: 'கால்நடைகள் சாலையைக் கடக்கின்றன' };
}

export interface ScheduledConvoyBus {
  id: string;
  serviceCode: string;
  operator: string;
  intervalLabel: string;
  offsetMin: number;
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  distanceMeters: number;
  positionRelation: 'ahead' | 'behind';
}

/**
 * Computes two scheduled AI buses operating on the same active route corridor
 * with staggered departure intervals (-6 min leading express & +9 min trailing coach).
 */
export function computeRouteConvoySchedule(
  routeId: string,
  stopPoints: Array<{ x: number; z: number }>,
  busX: number,
  busZ: number,
  elapsedSec: number
): ScheduledConvoyBus[] {
  if (stopPoints.length < 2) return [];

  // Build cumulative polyline lengths along the active route
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < stopPoints.length - 1; i++) {
    const d = Math.hypot(stopPoints[i + 1].x - stopPoints[i].x, stopPoints[i + 1].z - stopPoints[i].z);
    segLengths.push(Math.max(1, d));
    totalLen += Math.max(1, d);
  }
  if (totalLen < 40) return [];

  // Project player bus onto route polyline to get current route distance S
  let bestDistSq = Infinity;
  let playerS = 0;
  let accum = 0;
  for (let i = 0; i < stopPoints.length - 1; i++) {
    const a = stopPoints[i];
    const b = stopPoints[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = Math.max(1, dx * dx + dz * dz);
    const t = Math.max(0, Math.min(1, ((busX - a.x) * dx + (busZ - a.z) * dz) / lenSq));
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const dSq = (busX - px) ** 2 + (busZ - pz) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      playerS = accum + segLengths[i] * t;
    }
    accum += segLengths[i];
  }

  const sampleAtS = (rawS: number): { x: number; z: number; heading: number } => {
    const clamped = Math.max(0, Math.min(totalLen - 0.1, rawS));
    let acc = 0;
    for (let i = 0; i < segLengths.length; i++) {
      const sl = segLengths[i];
      if (acc + sl >= clamped || i === segLengths.length - 1) {
        const localT = Math.max(0, Math.min(1, (clamped - acc) / sl));
        const a = stopPoints[i];
        const b = stopPoints[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        return {
          x: a.x + dx * localT,
          z: a.z + dz * localT,
          heading: Math.atan2(dx, dz),
        };
      }
      acc += sl;
    }
    return { x: stopPoints[0].x, z: stopPoints[0].z, heading: 0 };
  };

  // Gentle dynamic spacing drift so the convoy coaches visibly travel at realistic intercity pace
  const leadDrift = Math.sin(elapsedSec * 0.045) * 45;
  const trailDrift = Math.cos(elapsedSec * 0.038) * 50;
  const leadGap = Math.min(totalLen * 0.42, Math.max(120, 260 + leadDrift));
  const trailGap = Math.min(totalLen * 0.42, Math.max(140, 320 + trailDrift));

  const leadS = Math.min(totalLen - 12, playerS + leadGap);
  const trailS = Math.max(12, playerS - trailGap);

  const leadPt = sampleAtS(leadS);
  const trailPt = sampleAtS(trailS);
  const routeNum = routeId.replace(/[^0-9A-Za-z]/g, '').slice(-3).toUpperCase() || '101';

  return [
    {
      id: `ai_convoy_lead_${routeId}`,
      serviceCode: `TNSTC-${routeNum}A`,
      operator: 'TNSTC Express',
      intervalLabel: '-6 min Lead',
      offsetMin: -6,
      x: leadPt.x,
      z: leadPt.z,
      heading: leadPt.heading,
      speedKmh: Math.round(52 + Math.sin(elapsedSec * 0.25) * 6),
      distanceMeters: Math.round(Math.hypot(leadPt.x - busX, leadPt.z - busZ)),
      positionRelation: 'ahead',
    },
    {
      id: `ai_convoy_trail_${routeId}`,
      serviceCode: `SETC-${routeNum}B`,
      operator: 'SETC Super Deluxe',
      intervalLabel: '+9 min Trail',
      offsetMin: 9,
      x: trailPt.x,
      z: trailPt.z,
      heading: trailPt.heading,
      speedKmh: Math.round(48 + Math.cos(elapsedSec * 0.22) * 5),
      distanceMeters: Math.round(Math.hypot(trailPt.x - busX, trailPt.z - busZ)),
      positionRelation: 'behind',
    },
  ];
}

