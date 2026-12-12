import {
  BUS_STOPS,
  CURVED_ROADS,
  HIGHWAY_CORRIDORS,
  ROAD_NETWORK,
  BusStop,
  RoadCategory,
  TimeOfDayId,
  WeatherId,
  getCorridorSamples,
  getNearestHighwayCorridor,
} from './constants';

export type SignalLight = 'green' | 'amber' | 'red';
export type ManeuverType = 'straight' | 'left' | 'right' | 'uturn' | 'arrive';

export interface RoadWaypoint {
  x: number;
  z: number;
}

export interface RouteDirectionStep {
  maneuver: ManeuverType;
  instruction: string;
  roadName: string;
  highwayCode: string;
  roadCategory: RoadCategory;
  noOvertaking: boolean;
  distanceMeters: number;
  speedLimitKmh: number;
}

export interface DetailedRoutePlan {
  totalDistanceMeters: number;
  estimatedSeconds: number;
  waypoints: RoadWaypoint[];
  steps: RouteDirectionStep[];
}

export interface NavigationAdvice {
  maneuver: ManeuverType;
  distanceMeters: number;
  totalDistanceMeters: number;
  estimatedArrivalSec: number;
  nextRoadName: string;
  highwayCode: string;
  roadCategory: RoadCategory;
  noOvertaking: boolean;
  nextTownName: string;
  nextTownDistanceMeters: number;
  upcomingJunctionName: string;
  waypoints: RoadWaypoint[];
  isWrongWay: boolean;
  upcomingSignal: SignalLight | null;
  upcomingSignalDistance: number;
}

export function getCategoryCruiseMs(cat: RoadCategory): number {
  switch (cat) {
    case 'nh_expressway':
      return 24.0;
    case 'bypass':
      return 22.5;
    case 'nh_4lane':
      return 21.0;
    case 'sh_2lane':
      return 16.5;
    case 'industrial':
      return 15.0;
    case 'village':
      return 13.5;
    case 'city':
      return 11.5;
    case 'ghat_mountain':
      return 9.5;
    default:
      return 17.5;
  }
}

export interface IntersectionSignalState {
  ns: SignalLight;
  ew: SignalLight;
  cycleTime: number;
}

export const ROAD_NAMES_VERTICAL: Record<number, string> = {
  [-28800]: 'Coimbatore Western Bypass — Ooty / Walayar Hwy',
  [-14400]: 'Coimbatore – Gandhipuram / Ukkadam Trunk NH-544',
  [0]: 'Avinashi – Trichy Outer Ring Cross Hwy',
  [14400]: 'Sulur – Karumathampatti Express Connector',
  [28800]: 'Tiruppur Outer Ring Bypass Road',
};

export const ROAD_NAMES_HORIZONTAL: Record<number, string> = {
  [-31200]: 'Karamadai – MTP Foothills NH-181',
  [-15600]: 'Avinashi Road — Neelambur – Karumathampatti NH-544',
  [0]: 'Trichy Road — Singanallur – Sulur SH-19',
  [15600]: 'Pollachi Road — Kinathukadavu – Walayar NH-83',
  [31200]: 'Kongu Southern Agricultural Link',
};

const CURVED_ROAD_BOUNDS = CURVED_ROADS.map((cr) => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of cr.points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return { minX, maxX, minZ, maxZ };
});

function distanceToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { distSq: number; dirX: number; dirZ: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.001) return { distSq: (px - ax) ** 2 + (pz - az) ** 2, dirX: 0, dirZ: 1 };
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + t * vx;
  const cz = az + t * vz;
  const len = Math.sqrt(lenSq);
  return { distSq: (px - cx) ** 2 + (pz - cz) ** 2, dirX: vx / len, dirZ: vz / len };
}

export function getCurvedRoadAt(
  x: number,
  z: number,
  maxRadius: number = 11
): { roadName: string; speedLimitKmh: number; dirX: number; dirZ: number; signedOffset: number } | null {
  let bestDistSq = maxRadius * maxRadius;
  let match: { roadName: string; speedLimitKmh: number; dirX: number; dirZ: number; signedOffset: number } | null = null;

  for (let c = 0; c < CURVED_ROADS.length; c++) {
    const bnd = CURVED_ROAD_BOUNDS[c];
    if (
      x < bnd.minX - maxRadius ||
      x > bnd.maxX + maxRadius ||
      z < bnd.minZ - maxRadius ||
      z > bnd.maxZ + maxRadius
    ) {
      continue;
    }
    const cr = CURVED_ROADS[c];
    for (let i = 0; i < cr.points.length - 1; i++) {
      const a = cr.points[i];
      const b = cr.points[i + 1];
      const res = distanceToSegmentSq(x, z, a.x, a.z, b.x, b.z);
      if (res.distSq < bestDistSq) {
        bestDistSq = res.distSq;
        const dx = x - a.x;
        const dz = z - a.z;
        const signedOffset = dx * res.dirZ - dz * res.dirX;
        match = {
          roadName: cr.name,
          speedLimitKmh: cr.speedLimitKmh,
          dirX: res.dirX,
          dirZ: res.dirZ,
          signedOffset,
        };
      }
    }
  }
  return match;
}

const URBAN_HUBS: ReadonlyArray<readonly [number, number, number]> = BUS_STOPS.filter(
  (s) => s.environment === 'city'
).map((s) => [s.x, s.z, 320] as const);

const ROUNDABOUT_LIST: Array<{ x: number; z: number; r: number }> = [];
for (let c = 0; c < HIGHWAY_CORRIDORS.length; c++) {
  const corr = HIGHWAY_CORRIDORS[c];
  for (let p = 0; p < corr.points.length; p++) {
    const pt = corr.points[p];
    if (pt.isRoundabout) {
      ROUNDABOUT_LIST.push({ x: pt.x, z: pt.z, r: (pt.roundaboutRadius || 32) + 14 });
    }
  }
}

export function getZoneSpeedLimit(x: number, z: number): number {
  const curved = getCurvedRoadAt(x, z, 14);
  if (curved) return curved.speedLimitKmh; // 38-42 km/h mountain hairpins

  // Preserve Nilgiri foothill & high plateau 45 km/h zone check (includes (-28794.8, -26700) & Ooty/Valparai/Kodaikanal)
  if ((x < -16200 && z < -16200) || (x < -27600 && z > 15000)) {
    return 45;
  }

  for (let i = 0; i < URBAN_HUBS.length; i++) {
    const [hx, hz, r] = URBAN_HUBS[i];
    const dx = x - hx;
    const dz = z - hz;
    if (dx * dx + dz * dz < r * r) return 60;
  }

  const corr = getNearestHighwayCorridor(x, z, 12);
  if (corr) {
    return corr.corridor.speedLimitKmh;
  }

  return 80; // Open Tamil Nadu 4-Lane Highway (80 km/h limit)
}

export function getRoadHighwayInfoAt(
  x: number,
  z: number
): {
  highwayCode: string;
  roadName: string;
  speedLimitKmh: number;
  roadCategory: RoadCategory;
  noOvertaking: boolean;
  nextTownName: string;
  nextTownDistM: number;
} {
  const cr = getCurvedRoadAt(x, z, 14);
  if (cr) {
    return {
      highwayCode: 'GHAT',
      roadName: cr.roadName,
      speedLimitKmh: cr.speedLimitKmh,
      roadCategory: 'ghat_mountain',
      noOvertaking: true,
      nextTownName: 'Ghat Summit',
      nextTownDistM: 0,
    };
  }

  const corr = getNearestHighwayCorridor(x, z, 28);
  if (corr) {
    const roadCategory: RoadCategory = corr.corridor.roadCategory || (corr.corridor.zone === 'hill' ? 'ghat_mountain' : corr.corridor.lanes >= 6 ? 'nh_expressway' : corr.corridor.divided ? 'nh_4lane' : 'sh_2lane');
    return {
      highwayCode: corr.corridor.highwayCode,
      roadName: corr.corridor.name,
      speedLimitKmh: corr.corridor.speedLimitKmh,
      roadCategory,
      noOvertaking: Boolean(corr.corridor.noOvertaking || corr.corridor.zone === 'hill'),
      nextTownName: corr.nextTownName || corr.corridor.highwayCode,
      nextTownDistM: Math.round(corr.nextTownDistM || 0),
    };
  }

  if (z >= ROAD_NETWORK.gridMinZ - 15 && z <= ROAD_NETWORK.gridMaxZ + 15) {
    for (const vx of ROAD_NETWORK.verticalX) {
      if (Math.abs(x - vx) < 14) {
        return {
          highwayCode: vx === -14400 ? 'NH-544' : 'SH-CBT',
          roadName: ROAD_NAMES_VERTICAL[vx] || 'Coimbatore Trunk Highway',
          speedLimitKmh: getZoneSpeedLimit(x, z),
          roadCategory: vx === -28800 ? 'bypass' : vx === -14400 ? 'nh_4lane' : 'city',
          noOvertaking: false,
          nextTownName: 'Coimbatore Metro',
          nextTownDistM: 0,
        };
      }
    }
  }
  if (x >= ROAD_NETWORK.gridMinX - 15 && x <= ROAD_NETWORK.gridMaxX + 15) {
    for (const hz of ROAD_NETWORK.horizontalZ) {
      if (Math.abs(z - hz) < 14) {
        return {
          highwayCode: hz === -15600 ? 'NH-544' : hz === 15600 ? 'NH-83' : 'SH-19',
          roadName: ROAD_NAMES_HORIZONTAL[hz] || 'Kongu Cross Highway',
          speedLimitKmh: getZoneSpeedLimit(x, z),
          roadCategory: hz === -15600 || hz === 15600 ? 'nh_4lane' : 'city',
          noOvertaking: false,
          nextTownName: 'Coimbatore Metro',
          nextTownDistM: 0,
        };
      }
    }
  }

  return {
    highwayCode: 'TN-NH',
    roadName: 'Tamil Nadu Highway Network',
    speedLimitKmh: 80,
    roadCategory: 'nh_4lane',
    noOvertaking: false,
    nextTownName: 'Highway',
    nextTownDistM: 0,
  };
}

const SIGNAL_CYCLE_SEC = 18;

/**
 * Deterministic 4-way traffic signal phase shared across 3D visuals, AI traffic, and violation enforcement.
 */
export function getSignalState(ix: number, iz: number, timeSec: number): IntersectionSignalState {
  const ixIdx = ROAD_NETWORK.verticalX.indexOf(ix);
  const izIdx = ROAD_NETWORK.horizontalZ.indexOf(iz);
  const offset = (ixIdx >= 0 ? ixIdx : 0) * 3.4 + (izIdx >= 0 ? izIdx : 0) * 5.7;
  const t = ((timeSec + offset) % SIGNAL_CYCLE_SEC + SIGNAL_CYCLE_SEC) % SIGNAL_CYCLE_SEC;

  if (t < 7.0) {
    return { ns: 'green', ew: 'red', cycleTime: t };
  }
  if (t < 9.0) {
    return { ns: 'amber', ew: 'red', cycleTime: t };
  }
  if (t < 16.0) {
    return { ns: 'red', ew: 'green', cycleTime: t };
  }
  return { ns: 'red', ew: 'amber', cycleTime: t };
}

export interface RailCrossingCycleState {
  phase: 'open' | 'warning' | 'closed';
  barrierClosedRatio: number; // 0 = raised open, 1 = lowered closed
  trainProgress: number; // -1..1 across crossing when closed, 0 otherwise
}

const RAIL_CYCLE_SEC = 52;

/**
 * Deterministic level-crossing schedule so 3D barriers/passing Southern Railway train,
 * AI traffic stops, and player rule enforcement stay synchronized.
 */
export function getRailCrossingState(facId: string, timeSec: number): RailCrossingCycleState {
  let hash = 0;
  for (let i = 0; i < facId.length; i++) {
    hash = (hash * 31 + facId.charCodeAt(i)) | 0;
  }
  const offset = (Math.abs(hash) % 29) + 5;
  const t = ((timeSec + offset) % RAIL_CYCLE_SEC + RAIL_CYCLE_SEC) % RAIL_CYCLE_SEC;

  // 0..34s: open; 34..37.5s: warning bells & gates lowering; 37.5..48.5s: closed & train passes; 48.5..52s: gates rising
  if (t < 34.0) {
    return { phase: 'open', barrierClosedRatio: 0, trainProgress: 0 };
  }
  if (t < 37.5) {
    const ratio = Math.min(1, (t - 34.0) / 3.5);
    return { phase: 'warning', barrierClosedRatio: ratio, trainProgress: -1 };
  }
  if (t < 48.5) {
    const passNorm = (t - 37.5) / 11.0; // 0 -> 1
    return {
      phase: 'closed',
      barrierClosedRatio: 1,
      trainProgress: passNorm * 2 - 1,
    };
  }
  const liftRatio = Math.max(0, 1 - (t - 48.5) / 3.5);
  return { phase: 'warning', barrierClosedRatio: liftRatio, trainProgress: 1 };
}

export function computeAmbientTempC(
  timeOfDay: TimeOfDayId,
  weather: WeatherId,
  altitudeY: number,
  seasonOffsetC: number = 0
): number {
  let base = 34 + seasonOffsetC;
  if (timeOfDay === 'afternoon') base = 38 + seasonOffsetC;
  else if (timeOfDay === 'sunset') base = 30 + seasonOffsetC;
  else if (timeOfDay === 'sunrise') base = 25 + seasonOffsetC;
  else if (timeOfDay === 'night') base = 23 + seasonOffsetC;
  else if (timeOfDay === 'midnight') base = 21 + seasonOffsetC;

  if (weather === 'rain' || weather === 'thunderstorm') base -= 5;
  else if (weather === 'fog') base -= 4;
  else if (weather === 'cloudy') base -= 2;
  else if (weather === 'sunny' && (timeOfDay === 'day' || timeOfDay === 'afternoon')) base += 2;

  const hillCooling = Math.min(13, Math.max(0, (altitudeY - 12) * 0.16));
  return Math.round(Math.max(12, Math.min(46, base - hillCooling)));
}

export function getDistanceFromRoutePolyline(
  x: number,
  z: number,
  waypoints: Array<{ x: number; z: number }>
): number {
  if (!waypoints || waypoints.length === 0) return 0;
  if (waypoints.length === 1) {
    return Math.hypot(x - waypoints[0].x, z - waypoints[0].z);
  }
  let bestDistSq = Infinity;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-4) {
      const dSq = (x - a.x) ** 2 + (z - a.z) ** 2;
      if (dSq < bestDistSq) bestDistSq = dSq;
      continue;
    }
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dSq = (x - px) ** 2 + (z - pz) ** 2;
    if (dSq < bestDistSq) bestDistSq = dSq;
  }
  return Math.sqrt(bestDistSq);
}

/**
 * Checks whether coordinates fall inside an intersection box, corridor roundabout, or mid-block U-turn bay opening.
 */
export function isMedianGap(x: number, z: number): boolean {
  if (
    x >= ROAD_NETWORK.gridMinX - 20 &&
    x <= ROAD_NETWORK.gridMaxX + 20 &&
    z >= ROAD_NETWORK.gridMinZ - 20 &&
    z <= ROAD_NETWORK.gridMaxZ + 20
  ) {
    for (const ix of ROAD_NETWORK.verticalX) {
      for (const iz of ROAD_NETWORK.horizontalZ) {
        if (Math.abs(x - ix) < 12.5 && Math.abs(z - iz) < 12.5) return true;
      }
    }
    for (const ix of ROAD_NETWORK.verticalX) {
      if (Math.abs(x - ix) < 10) {
        for (const uz of ROAD_NETWORK.uturnBaysVerticalZ) {
          if (Math.abs(z - uz) < 6.5) return true;
        }
      }
    }
    for (const iz of ROAD_NETWORK.horizontalZ) {
      if (Math.abs(z - iz) < 10) {
        for (const ux of ROAD_NETWORK.uturnBaysHorizontalX) {
          if (Math.abs(x - ux) < 6.5) return true;
        }
      }
    }
  }

  for (let i = 0; i < ROUNDABOUT_LIST.length; i++) {
    const rb = ROUNDABOUT_LIST[i];
    const dx = x - rb.x;
    const dz = z - rb.z;
    if (dx * dx + dz * dz <= rb.r * rb.r) return true;
  }

  return false;
}

/**
 * Detects if the bus is driving against Indian Left-Hand Traffic (LHT) lane flow.
 */
export function checkWrongWay(x: number, z: number, heading: number, speedKmh: number): boolean {
  if (speedKmh < 7) return false;
  if (isMedianGap(x, z)) return false;

  const fx = Math.sin(heading);
  const fz = Math.cos(heading);

  if (z >= ROAD_NETWORK.gridMinZ - 12 && z <= ROAD_NETWORK.gridMaxZ + 12) {
    for (const rx of ROAD_NETWORK.verticalX) {
      const dx = x - rx;
      if (Math.abs(dx) <= 10.2 && Math.abs(dx) >= 1.1) {
        if (dx > 1.1 && fz < -0.42) return true;
        if (dx < -1.1 && fz > 0.42) return true;
        return false;
      }
    }
  }

  if (x >= ROAD_NETWORK.gridMinX - 12 && x <= ROAD_NETWORK.gridMaxX + 12) {
    for (const rz of ROAD_NETWORK.horizontalZ) {
      const dz = z - rz;
      if (Math.abs(dz) <= 10.2 && Math.abs(dz) >= 1.1) {
        if (dz < -1.1 && fx < -0.42) return true;
        if (dz > 1.1 && fx > 0.42) return true;
        return false;
      }
    }
  }

  // Check curved mountain ghat roads (2-lane undivided LHT)
  const curved = getCurvedRoadAt(x, z, 7.5);
  if (curved && Math.abs(curved.signedOffset) > 1.3) {
    const alignDot = fx * curved.dirX + fz * curved.dirZ;
    if (curved.signedOffset > 1.3 && alignDot < -0.55) return true;
    if (curved.signedOffset < -1.3 && alignDot > 0.55) return true;
    return false;
  }

  // Check statewide NH/SH corridors
  const corr = getNearestHighwayCorridor(x, z, 2);
  if (corr && corr.dist <= corr.corridor.width * 0.52) {
    const signedLeft = (x - corr.projX) * corr.tz - (z - corr.projZ) * corr.tx;
    if (Math.abs(signedLeft) > 1.3) {
      const alignDot = fx * corr.tx + fz * corr.tz;
      if (signedLeft > 1.3 && alignDot < -0.5) return true;
      if (signedLeft < -1.3 && alignDot > 0.5) return true;
    }
  }

  return false;
}

interface GraphNode {
  id: string;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  roadName: string;
  highwayCode: string;
  townName?: string;
  junctionName?: string;
  edges: Array<{ to: string; cost: number; maneuverHint?: ManeuverType }>;
}

/**
 * Directed LHT Road-Lane Graph covering inner Coimbatore trunk axes AND the entire
 * multi-hundred-km Tamil Nadu intercity highway corridor network.
 */
class NavigationGraph {
  private nodes: Map<string, GraphNode> = new Map();
  private nodeList: GraphNode[] = [];

  constructor() {
    this.buildGraph();
  }

  private addNode(node: Omit<GraphNode, 'edges'>) {
    const full: GraphNode = { ...node, edges: [] };
    this.nodes.set(node.id, full);
    this.nodeList.push(full);
  }

  private addEdge(fromId: string, toId: string, penalty: number = 0, maneuverHint?: ManeuverType) {
    const a = this.nodes.get(fromId);
    const b = this.nodes.get(toId);
    if (!a || !b) return;
    const dist = Math.hypot(b.x - a.x, b.z - a.z) + penalty;
    a.edges.push({ to: toId, cost: dist, maneuverHint });
  }

  private buildGraph() {
    const off = ROAD_NETWORK.laneOffset; // 5.2m LHT kerb lane offset
    const vXs = ROAD_NETWORK.verticalX;
    const hZs = ROAD_NETWORK.horizontalZ;

    // 1. Inner Coimbatore 5x5 trunk grid directional nodes & intersections
    for (let xi = 0; xi < vXs.length; xi++) {
      const ix = vXs[xi];
      const vName = ROAD_NAMES_VERTICAL[ix] || 'Coimbatore Trunk Highway';
      const vCode = ix === -14400 ? 'NH-544' : 'SH-CBT';
      for (let zi = 0; zi < hZs.length; zi++) {
        const iz = hZs[zi];
        const hName = ROAD_NAMES_HORIZONTAL[iz] || 'Kongu Cross Hwy';
        const hCode = iz === -15600 ? 'NH-544' : iz === 15600 ? 'NH-83' : 'SH-19';

        this.addNode({ id: `app_S_${xi}_${zi}`, x: ix + off, z: iz - 11, dirX: 0, dirZ: 1, roadName: vName, highwayCode: vCode });
        this.addNode({ id: `ext_S_${xi}_${zi}`, x: ix + off, z: iz + 11, dirX: 0, dirZ: 1, roadName: vName, highwayCode: vCode });

        this.addNode({ id: `app_N_${xi}_${zi}`, x: ix - off, z: iz + 11, dirX: 0, dirZ: -1, roadName: vName, highwayCode: vCode });
        this.addNode({ id: `ext_N_${xi}_${zi}`, x: ix - off, z: iz - 11, dirX: 0, dirZ: -1, roadName: vName, highwayCode: vCode });

        this.addNode({ id: `app_E_${xi}_${zi}`, x: ix - 11, z: iz - off, dirX: 1, dirZ: 0, roadName: hName, highwayCode: hCode });
        this.addNode({ id: `ext_E_${xi}_${zi}`, x: ix + 11, z: iz - off, dirX: 1, dirZ: 0, roadName: hName, highwayCode: hCode });

        this.addNode({ id: `app_W_${xi}_${zi}`, x: ix + 11, z: iz + off, dirX: -1, dirZ: 0, roadName: hName, highwayCode: hCode });
        this.addNode({ id: `ext_W_${xi}_${zi}`, x: ix - 11, z: iz + off, dirX: -1, dirZ: 0, roadName: hName, highwayCode: hCode });

        this.addEdge(`app_S_${xi}_${zi}`, `ext_S_${xi}_${zi}`, 0, 'straight');
        this.addEdge(`app_S_${xi}_${zi}`, `ext_E_${xi}_${zi}`, 4, 'left');
        this.addEdge(`app_S_${xi}_${zi}`, `ext_W_${xi}_${zi}`, 7, 'right');
        this.addEdge(`app_S_${xi}_${zi}`, `ext_N_${xi}_${zi}`, 14, 'uturn');

        this.addEdge(`app_N_${xi}_${zi}`, `ext_N_${xi}_${zi}`, 0, 'straight');
        this.addEdge(`app_N_${xi}_${zi}`, `ext_W_${xi}_${zi}`, 4, 'left');
        this.addEdge(`app_N_${xi}_${zi}`, `ext_E_${xi}_${zi}`, 7, 'right');
        this.addEdge(`app_N_${xi}_${zi}`, `ext_S_${xi}_${zi}`, 14, 'uturn');

        this.addEdge(`app_E_${xi}_${zi}`, `ext_E_${xi}_${zi}`, 0, 'straight');
        this.addEdge(`app_E_${xi}_${zi}`, `ext_N_${xi}_${zi}`, 4, 'left');
        this.addEdge(`app_E_${xi}_${zi}`, `ext_S_${xi}_${zi}`, 7, 'right');
        this.addEdge(`app_E_${xi}_${zi}`, `ext_W_${xi}_${zi}`, 14, 'uturn');

        this.addEdge(`app_W_${xi}_${zi}`, `ext_W_${xi}_${zi}`, 0, 'straight');
        this.addEdge(`app_W_${xi}_${zi}`, `ext_S_${xi}_${zi}`, 4, 'left');
        this.addEdge(`app_W_${xi}_${zi}`, `ext_N_${xi}_${zi}`, 7, 'right');
        this.addEdge(`app_W_${xi}_${zi}`, `ext_E_${xi}_${zi}`, 14, 'uturn');
      }
    }

    // Connect bounded vertical trunk links & U-turn bays within inner Coimbatore grid
    const nEndZ = ROAD_NETWORK.gridMinZ + 22;
    const sEndZ = ROAD_NETWORK.gridMaxZ - 22;
    for (let xi = 0; xi < vXs.length; xi++) {
      const ix = vXs[xi];
      const vName = ROAD_NAMES_VERTICAL[ix] || 'City Avenue';
      const vCode = ix === -14400 ? 'NH-544' : 'SH-CBT';

      this.addNode({ id: `end_N_in_${xi}`, x: ix - off, z: nEndZ, dirX: 0, dirZ: -1, roadName: vName, highwayCode: vCode });
      this.addNode({ id: `end_N_out_${xi}`, x: ix + off, z: nEndZ, dirX: 0, dirZ: 1, roadName: vName, highwayCode: vCode });

      const northBays = ROAD_NETWORK.uturnBaysVerticalZ
        .filter((uz) => uz < hZs[0] - 25 && uz > nEndZ + 25)
        .sort((a, b) => b - a);
      let prevNorthIn = `ext_N_${xi}_0`;
      const northBayNodes: Array<{ nId: string; sId: string }> = [];
      northBays.forEach((uz, bi) => {
        const nId = `ut_VN_out_${xi}_${bi}`;
        const sId = `ut_VS_in_${xi}_${bi}`;
        this.addNode({ id: nId, x: ix - off, z: uz, dirX: 0, dirZ: -1, roadName: vName, highwayCode: vCode });
        this.addNode({ id: sId, x: ix + off, z: uz, dirX: 0, dirZ: 1, roadName: vName, highwayCode: vCode });
        this.addEdge(nId, sId, 9, 'uturn');
        this.addEdge(sId, nId, 9, 'uturn');
        this.addEdge(prevNorthIn, nId, 0, 'straight');
        prevNorthIn = nId;
        northBayNodes.push({ nId, sId });
      });
      this.addEdge(prevNorthIn, `end_N_in_${xi}`, 0, 'straight');
      this.addEdge(`end_N_in_${xi}`, `end_N_out_${xi}`, 8, 'uturn');
      let prevSouthOut = `end_N_out_${xi}`;
      for (let bi = northBayNodes.length - 1; bi >= 0; bi--) {
        this.addEdge(prevSouthOut, northBayNodes[bi].sId, 0, 'straight');
        prevSouthOut = northBayNodes[bi].sId;
      }
      this.addEdge(prevSouthOut, `app_S_${xi}_0`, 0, 'straight');

      this.addNode({ id: `end_S_in_${xi}`, x: ix + off, z: sEndZ, dirX: 0, dirZ: 1, roadName: vName, highwayCode: vCode });
      this.addNode({ id: `end_S_out_${xi}`, x: ix - off, z: sEndZ, dirX: 0, dirZ: -1, roadName: vName, highwayCode: vCode });

      const southBays = ROAD_NETWORK.uturnBaysVerticalZ
        .filter((uz) => uz > hZs[hZs.length - 1] + 25 && uz < sEndZ - 25)
        .sort((a, b) => a - b);
      let prevSouthIn = `ext_S_${xi}_${hZs.length - 1}`;
      const southBayNodes: Array<{ sId: string; nId: string }> = [];
      southBays.forEach((uz, bi) => {
        const sId = `ut_VS_out_${xi}_${bi}`;
        const nId = `ut_VN_in_${xi}_${bi}`;
        this.addNode({ id: sId, x: ix + off, z: uz, dirX: 0, dirZ: 1, roadName: vName, highwayCode: vCode });
        this.addNode({ id: nId, x: ix - off, z: uz, dirX: 0, dirZ: -1, roadName: vName, highwayCode: vCode });
        this.addEdge(sId, nId, 9, 'uturn');
        this.addEdge(nId, sId, 9, 'uturn');
        this.addEdge(prevSouthIn, sId, 0, 'straight');
        prevSouthIn = sId;
        southBayNodes.push({ sId, nId });
      });
      this.addEdge(prevSouthIn, `end_S_in_${xi}`, 0, 'straight');
      this.addEdge(`end_S_in_${xi}`, `end_S_out_${xi}`, 8, 'uturn');
      let prevNorthReturn = `end_S_out_${xi}`;
      for (let bi = southBayNodes.length - 1; bi >= 0; bi--) {
        this.addEdge(prevNorthReturn, southBayNodes[bi].nId, 0, 'straight');
        prevNorthReturn = southBayNodes[bi].nId;
      }
      this.addEdge(prevNorthReturn, `app_N_${xi}_${hZs.length - 1}`, 0, 'straight');

      for (let zi = 0; zi < hZs.length - 1; zi++) {
        const zStart = hZs[zi];
        const zEnd = hZs[zi + 1];
        const bays = ROAD_NETWORK.uturnBaysVerticalZ
          .filter((uz) => uz > zStart + 25 && uz < zEnd - 25)
          .sort((a, b) => a - b);

        if (bays.length > 0) {
          let prevS = `ext_S_${xi}_${zi}`;
          const bayIds: Array<{ sId: string; nId: string }> = [];
          for (let bi = 0; bi < bays.length; bi++) {
            const uz = bays[bi];
            const sId = `ut_V_S_${xi}_${zi}_${bi}`;
            const nId = `ut_V_N_${xi}_${zi}_${bi}`;
            this.addNode({ id: sId, x: ix + off, z: uz, dirX: 0, dirZ: 1, roadName: vName, highwayCode: vCode });
            this.addNode({ id: nId, x: ix - off, z: uz, dirX: 0, dirZ: -1, roadName: vName, highwayCode: vCode });
            this.addEdge(prevS, sId, 0, 'straight');
            this.addEdge(sId, nId, 9, 'uturn');
            this.addEdge(nId, sId, 9, 'uturn');
            prevS = sId;
            bayIds.push({ sId, nId });
          }
          this.addEdge(prevS, `app_S_${xi}_${zi + 1}`, 0, 'straight');

          let prevN = `ext_N_${xi}_${zi + 1}`;
          for (let bi = bayIds.length - 1; bi >= 0; bi--) {
            this.addEdge(prevN, bayIds[bi].nId, 0, 'straight');
            prevN = bayIds[bi].nId;
          }
          this.addEdge(prevN, `app_N_${xi}_${zi}`, 0, 'straight');
        } else {
          this.addEdge(`ext_S_${xi}_${zi}`, `app_S_${xi}_${zi + 1}`, 0, 'straight');
          this.addEdge(`ext_N_${xi}_${zi + 1}`, `app_N_${xi}_${zi}`, 0, 'straight');
        }
      }
    }

    // Connect bounded horizontal trunk links & U-turn bays
    const wEndX = ROAD_NETWORK.gridMinX + 22;
    const eEndX = ROAD_NETWORK.gridMaxX - 22;
    for (let zi = 0; zi < hZs.length; zi++) {
      const iz = hZs[zi];
      const hName = ROAD_NAMES_HORIZONTAL[iz] || 'Cross Road';
      const hCode = iz === -15600 ? 'NH-544' : iz === 15600 ? 'NH-83' : 'SH-19';

      this.addNode({ id: `end_W_in_${zi}`, x: wEndX, z: iz + off, dirX: -1, dirZ: 0, roadName: hName, highwayCode: hCode });
      this.addNode({ id: `end_W_out_${zi}`, x: wEndX, z: iz - off, dirX: 1, dirZ: 0, roadName: hName, highwayCode: hCode });

      const westBays = ROAD_NETWORK.uturnBaysHorizontalX
        .filter((ux) => ux < vXs[0] - 25 && ux > wEndX + 25)
        .sort((a, b) => b - a);
      let prevWestIn = `ext_W_0_${zi}`;
      const westBayNodes: Array<{ wId: string; eId: string }> = [];
      westBays.forEach((ux, bi) => {
        const wId = `ut_HW_out_${zi}_${bi}`;
        const eId = `ut_HE_in_${zi}_${bi}`;
        this.addNode({ id: wId, x: ux, z: iz + off, dirX: -1, dirZ: 0, roadName: hName, highwayCode: hCode });
        this.addNode({ id: eId, x: ux, z: iz - off, dirX: 1, dirZ: 0, roadName: hName, highwayCode: hCode });
        this.addEdge(wId, eId, 9, 'uturn');
        this.addEdge(eId, wId, 9, 'uturn');
        this.addEdge(prevWestIn, wId, 0, 'straight');
        prevWestIn = wId;
        westBayNodes.push({ wId, eId });
      });
      this.addEdge(prevWestIn, `end_W_in_${zi}`, 0, 'straight');
      this.addEdge(`end_W_in_${zi}`, `end_W_out_${zi}`, 8, 'uturn');
      let prevEastOut = `end_W_out_${zi}`;
      for (let bi = westBayNodes.length - 1; bi >= 0; bi--) {
        this.addEdge(prevEastOut, westBayNodes[bi].eId, 0, 'straight');
        prevEastOut = westBayNodes[bi].eId;
      }
      this.addEdge(prevEastOut, `app_E_0_${zi}`, 0, 'straight');

      this.addNode({ id: `end_E_in_${zi}`, x: eEndX, z: iz - off, dirX: 1, dirZ: 0, roadName: hName, highwayCode: hCode });
      this.addNode({ id: `end_E_out_${zi}`, x: eEndX, z: iz + off, dirX: -1, dirZ: 0, roadName: hName, highwayCode: hCode });

      const eastBays = ROAD_NETWORK.uturnBaysHorizontalX
        .filter((ux) => ux > vXs[vXs.length - 1] + 25 && ux < eEndX - 25)
        .sort((a, b) => a - b);
      let prevEastIn = `ext_E_${vXs.length - 1}_${zi}`;
      const eastBayNodes: Array<{ eId: string; wId: string }> = [];
      eastBays.forEach((ux, bi) => {
        const eId = `ut_HE_out_${zi}_${bi}`;
        const wId = `ut_HW_in_${zi}_${bi}`;
        this.addNode({ id: eId, x: ux, z: iz - off, dirX: 1, dirZ: 0, roadName: hName, highwayCode: hCode });
        this.addNode({ id: wId, x: ux, z: iz + off, dirX: -1, dirZ: 0, roadName: hName, highwayCode: hCode });
        this.addEdge(eId, wId, 9, 'uturn');
        this.addEdge(wId, eId, 9, 'uturn');
        this.addEdge(prevEastIn, eId, 0, 'straight');
        prevEastIn = eId;
        eastBayNodes.push({ eId, wId });
      });
      this.addEdge(prevEastIn, `end_E_in_${zi}`, 0, 'straight');
      this.addEdge(`end_E_in_${zi}`, `end_E_out_${zi}`, 8, 'uturn');
      let prevWestReturn = `end_E_out_${zi}`;
      for (let bi = eastBayNodes.length - 1; bi >= 0; bi--) {
        this.addEdge(prevWestReturn, eastBayNodes[bi].wId, 0, 'straight');
        prevWestReturn = eastBayNodes[bi].wId;
      }
      this.addEdge(prevWestReturn, `app_W_${vXs.length - 1}_${zi}`, 0, 'straight');

      for (let xi = 0; xi < vXs.length - 1; xi++) {
        const xStart = vXs[xi];
        const xEnd = vXs[xi + 1];
        const bays = ROAD_NETWORK.uturnBaysHorizontalX
          .filter((ux) => ux > xStart + 25 && ux < xEnd - 25)
          .sort((a, b) => a - b);

        if (bays.length > 0) {
          let prevE = `ext_E_${xi}_${zi}`;
          const bayIds: Array<{ eId: string; wId: string }> = [];
          for (let bi = 0; bi < bays.length; bi++) {
            const ux = bays[bi];
            const eId = `ut_H_E_${xi}_${zi}_${bi}`;
            const wId = `ut_H_W_${xi}_${zi}_${bi}`;
            this.addNode({ id: eId, x: ux, z: iz - off, dirX: 1, dirZ: 0, roadName: hName, highwayCode: hCode });
            this.addNode({ id: wId, x: ux, z: iz + off, dirX: -1, dirZ: 0, roadName: hName, highwayCode: hCode });
            this.addEdge(prevE, eId, 0, 'straight');
            this.addEdge(eId, wId, 9, 'uturn');
            this.addEdge(wId, eId, 9, 'uturn');
            prevE = eId;
            bayIds.push({ eId, wId });
          }
          this.addEdge(prevE, `app_E_${xi + 1}_${zi}`, 0, 'straight');

          let prevW = `ext_W_${xi + 1}_${zi}`;
          for (let bi = bayIds.length - 1; bi >= 0; bi--) {
            this.addEdge(prevW, bayIds[bi].wId, 0, 'straight');
            prevW = bayIds[bi].wId;
          }
          this.addEdge(prevW, `app_W_${xi}_${zi}`, 0, 'straight');
        } else {
          this.addEdge(`ext_E_${xi}_${zi}`, `app_E_${xi + 1}_${zi}`, 0, 'straight');
          this.addEdge(`ext_W_${xi + 1}_${zi}`, `app_W_${xi}_${zi}`, 0, 'straight');
        }
      }
    }

    // 2. Connect inner curved bypass links
    const curveOff = 2.6;
    for (const cr of CURVED_ROADS) {
      const pts = cr.points;
      if (pts.length < 2) continue;
      const fwdIds: string[] = [];
      const revIds: string[] = [];

      for (let k = 0; k < pts.length; k++) {
        const pPrev = pts[Math.max(0, k - 1)];
        const pNext = pts[Math.min(pts.length - 1, k + 1)];
        const dx = pNext.x - pPrev.x;
        const dz = pNext.z - pPrev.z;
        const len = Math.hypot(dx, dz) || 1;
        const dirX = dx / len;
        const dirZ = dz / len;
        const leftX = dirZ;
        const leftZ = -dirX;

        const fwdId = `cr_${cr.id}_fwd_${k}`;
        const revId = `cr_${cr.id}_rev_${k}`;
        fwdIds.push(fwdId);
        revIds.push(revId);

        this.addNode({
          id: fwdId,
          x: pts[k].x + leftX * curveOff,
          z: pts[k].z + leftZ * curveOff,
          dirX,
          dirZ,
          roadName: cr.name,
          highwayCode: 'GHAT',
        });
        this.addNode({
          id: revId,
          x: pts[k].x - leftX * curveOff,
          z: pts[k].z - leftZ * curveOff,
          dirX: -dirX,
          dirZ: -dirZ,
          roadName: cr.name,
          highwayCode: 'GHAT',
        });
      }

      for (let k = 0; k < pts.length - 1; k++) {
        this.addEdge(fwdIds[k], fwdIds[k + 1], 0, 'straight');
        this.addEdge(revIds[k + 1], revIds[k], 0, 'straight');
      }

      const fromXi = vXs.indexOf(cr.fromAnchor.x);
      const fromZi = hZs.indexOf(cr.fromAnchor.z);
      const toXi = vXs.indexOf(cr.toAnchor.x);
      const toZi = hZs.indexOf(cr.toAnchor.z);
      const dirs = ['N', 'S', 'E', 'W'] as const;
      if (fromXi >= 0 && fromZi >= 0) {
        const firstFwd = this.nodes.get(fwdIds[0])!;
        const firstRev = this.nodes.get(revIds[0])!;
        dirs.forEach((d) => {
          const app = this.nodes.get(`app_${d}_${fromXi}_${fromZi}`);
          const ext = this.nodes.get(`ext_${d}_${fromXi}_${fromZi}`);
          if (app) {
            const dot = app.dirX * firstFwd.dirX + app.dirZ * firstFwd.dirZ;
            const cross = app.dirX * firstFwd.dirZ - app.dirZ * firstFwd.dirX;
            this.addEdge(app.id, fwdIds[0], dot < -0.5 ? 24 : 3, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
          }
          if (ext) {
            const dot = firstRev.dirX * ext.dirX + firstRev.dirZ * ext.dirZ;
            const cross = firstRev.dirX * ext.dirZ - firstRev.dirZ * ext.dirX;
            this.addEdge(revIds[0], ext.id, dot < -0.5 ? 24 : 3, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
          }
        });
      }
      if (toXi >= 0 && toZi >= 0) {
        const lastIdx = pts.length - 1;
        const lastFwd = this.nodes.get(fwdIds[lastIdx])!;
        const lastRev = this.nodes.get(revIds[lastIdx])!;
        dirs.forEach((d) => {
          const ext = this.nodes.get(`ext_${d}_${toXi}_${toZi}`);
          const app = this.nodes.get(`app_${d}_${toXi}_${toZi}`);
          if (ext) {
            const dot = lastFwd.dirX * ext.dirX + lastFwd.dirZ * ext.dirZ;
            const cross = lastFwd.dirX * ext.dirZ - lastFwd.dirZ * ext.dirX;
            this.addEdge(fwdIds[lastIdx], ext.id, dot < -0.5 ? 24 : 3, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
          }
          if (app) {
            const dot = app.dirX * lastRev.dirX + app.dirZ * lastRev.dirZ;
            const cross = app.dirX * lastRev.dirZ - app.dirZ * lastRev.dirX;
            this.addEdge(app.id, revIds[lastIdx], dot < -0.5 ? 24 : 3, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
          }
        });
      }
    }

    // 3. Build Statewide Intercity HIGHWAY_CORRIDORS & connect all junctions / hubs seamlessly
    const hubBuckets = new Map<string, Array<{
      fwdInId: string | null;
      fwdOutId: string | null;
      revInId: string | null;
      revOutId: string | null;
      tx: number;
      tz: number;
    }>>();

    const addHubHook = (
      hx: number,
      hz: number,
      hook: {
        fwdInId: string | null;
        fwdOutId: string | null;
        revInId: string | null;
        revOutId: string | null;
        tx: number;
        tz: number;
      }
    ) => {
      const key = `${Math.round(hx)}_${Math.round(hz)}`;
      let list = hubBuckets.get(key);
      if (!list) {
        list = [];
        hubBuckets.set(key, list);
      }
      list.push(hook);
    };

    for (let ci = 0; ci < HIGHWAY_CORRIDORS.length; ci++) {
      const corr = HIGHWAY_CORRIDORS[ci];
      const samples = getCorridorSamples(corr.id);
      if (samples.length < 2) continue;

      // Downsample corridor splines sensibly for sub-millisecond A* while keeping every town/junction/hairpin node
      const pickedIndices: number[] = [0];
      let lastDist = 0;
      const stride = corr.zone === 'hill' ? 650 : 4200;
      for (let i = 1; i < samples.length - 1; i++) {
        const s = samples[i];
        const mustKeep = !!(s.townName || s.junctionName);
        if (mustKeep || s.distFromStart - lastDist >= stride) {
          pickedIndices.push(i);
          lastDist = s.distFromStart;
        }
      }
      pickedIndices.push(samples.length - 1);

      const laneOff = corr.divided ? 5.2 : 2.8;
      const fwdIds: string[] = [];
      const revIds: string[] = [];

      for (let p = 0; p < pickedIndices.length; p++) {
        const s = samples[pickedIndices[p]];
        const leftX = s.tz;
        const leftZ = -s.tx;
        const fwdId = `hw_${corr.id}_f_${p}`;
        const revId = `hw_${corr.id}_r_${p}`;
        fwdIds.push(fwdId);
        revIds.push(revId);

        this.addNode({
          id: fwdId,
          x: s.x + leftX * laneOff,
          z: s.z + leftZ * laneOff,
          dirX: s.tx,
          dirZ: s.tz,
          roadName: corr.name,
          highwayCode: corr.highwayCode,
          townName: s.townName,
          junctionName: s.junctionName,
        });
        this.addNode({
          id: revId,
          x: s.x - leftX * laneOff,
          z: s.z - leftZ * laneOff,
          dirX: -s.tx,
          dirZ: -s.tz,
          roadName: corr.name,
          highwayCode: corr.highwayCode,
          townName: s.townName,
          junctionName: s.junctionName,
        });

        // Allow legal U-turn at town bypass hubs & endpoints so every stop can reach every other stop
        if (s.townName || s.junctionName || p === 0 || p === pickedIndices.length - 1) {
          this.addEdge(fwdId, revId, 16, 'uturn');
          this.addEdge(revId, fwdId, 16, 'uturn');
        }
      }

      for (let p = 0; p < fwdIds.length - 1; p++) {
        this.addEdge(fwdIds[p], fwdIds[p + 1], 0, 'straight');
        this.addEdge(revIds[p + 1], revIds[p], 0, 'straight');
      }

      // Register corridor anchor points (start, end, and any shared town hubs) for cross-corridor stitching
      for (let k = 0; k < corr.points.length; k++) {
        const cp = corr.points[k];
        // Find closest picked sample to cp
        let bestP = 0;
        let bestD = Infinity;
        for (let p = 0; p < pickedIndices.length; p++) {
          const s = samples[pickedIndices[p]];
          const d = Math.hypot(s.x - cp.x, s.z - cp.z);
          if (d < bestD) {
            bestD = d;
            bestP = p;
          }
        }
        const matchedSample = samples[pickedIndices[bestP]];
        addHubHook(cp.x, cp.z, {
          fwdInId: bestP > 0 ? fwdIds[bestP] : null,
          fwdOutId: bestP < fwdIds.length - 1 ? fwdIds[bestP] : null,
          revInId: bestP < revIds.length - 1 ? revIds[bestP] : null,
          revOutId: bestP > 0 ? revIds[bestP] : null,
          tx: matchedSample.tx,
          tz: matchedSample.tz,
        });

        // Also stitch directly into inner Coimbatore 5x5 trunk grid intersections when matching (vx, hz)
        const xi = vXs.indexOf(cp.x);
        const zi = hZs.indexOf(cp.z);
        if (xi >= 0 && zi >= 0) {
          const dirs = ['N', 'S', 'E', 'W'] as const;
          const fNode = this.nodes.get(fwdIds[bestP])!;
          const rNode = this.nodes.get(revIds[bestP])!;
          dirs.forEach((d) => {
            const app = this.nodes.get(`app_${d}_${xi}_${zi}`);
            const ext = this.nodes.get(`ext_${d}_${xi}_${zi}`);
            if (app) {
              if (bestP === 0) {
                const dot = app.dirX * fNode.dirX + app.dirZ * fNode.dirZ;
                const cross = app.dirX * fNode.dirZ - app.dirZ * fNode.dirX;
                this.addEdge(app.id, fNode.id, dot < -0.5 ? 20 : 4, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
              } else {
                const dot = app.dirX * rNode.dirX + app.dirZ * rNode.dirZ;
                const cross = app.dirX * rNode.dirZ - app.dirZ * rNode.dirX;
                this.addEdge(app.id, rNode.id, dot < -0.5 ? 20 : 4, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
              }
            }
            if (ext) {
              if (bestP === 0) {
                const dot = rNode.dirX * ext.dirX + rNode.dirZ * ext.dirZ;
                const cross = rNode.dirX * ext.dirZ - rNode.dirZ * ext.dirX;
                this.addEdge(rNode.id, ext.id, dot < -0.5 ? 20 : 4, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
              } else {
                const dot = fNode.dirX * ext.dirX + fNode.dirZ * ext.dirZ;
                const cross = fNode.dirX * ext.dirZ - fNode.dirZ * ext.dirX;
                this.addEdge(fNode.id, ext.id, dot < -0.5 ? 20 : 4, dot > 0.5 ? 'straight' : cross < 0 ? 'left' : 'right');
              }
            }
          });
        }
      }
    }

    // Stitch corridors meeting at shared intercity hubs / bypass circles
    hubBuckets.forEach((hooks) => {
      if (hooks.length < 2) return;
      for (let i = 0; i < hooks.length; i++) {
        for (let j = 0; j < hooks.length; j++) {
          if (i === j) continue;
          const a = hooks[i];
          const b = hooks[j];
          const aIns = [a.fwdInId, a.revInId].filter((x): x is string => !!x);
          const bOuts = [b.fwdOutId, b.revOutId].filter((x): x is string => !!x);
          for (const fromId of aIns) {
            const fn = this.nodes.get(fromId)!;
            for (const toId of bOuts) {
              const tn = this.nodes.get(toId)!;
              const dot = fn.dirX * tn.dirX + fn.dirZ * tn.dirZ;
              const cross = fn.dirX * tn.dirZ - fn.dirZ * fn.dirX;
              const hint: ManeuverType = dot > 0.5 ? 'straight' : dot < -0.5 ? 'uturn' : cross < 0 ? 'left' : 'right';
              this.addEdge(fromId, toId, dot < -0.5 ? 18 : 6, hint);
            }
          }
        }
      }
    });
  }

  public computeAdvice(
    busX: number,
    busZ: number,
    busHeading: number,
    targetStop: BusStop,
    timeSec: number
  ): NavigationAdvice {
    const fx = Math.sin(busHeading);
    const fz = Math.cos(busHeading);
    const stopDist = Math.hypot(targetStop.x - busX, targetStop.z - busZ);

    // Find closest ahead graph node matching bus direction
    let startNode: GraphNode | null = null;
    let bestStartScore = Infinity;

    for (let i = 0; i < this.nodeList.length; i++) {
      const node = this.nodeList[i];
      const dx = node.x - busX;
      const dz = node.z - busZ;
      const distSq = dx * dx + dz * dz;
      if (distSq > bestStartScore * bestStartScore) continue;
      const dist = Math.sqrt(distSq);
      const forwardDot = dist > 0.5 ? (dx * fx + dz * fz) / dist : 1;
      const dirDot = node.dirX * fx + node.dirZ * fz;

      if (dirDot > 0.35 && forwardDot > -0.25) {
        const score = dist + (forwardDot < 0.2 ? 30 : 0);
        if (score < bestStartScore) {
          bestStartScore = score;
          startNode = node;
        }
      }
    }

    if (!startNode) {
      for (let i = 0; i < this.nodeList.length; i++) {
        const node = this.nodeList[i];
        const dist = Math.hypot(node.x - busX, node.z - busZ);
        if (dist < bestStartScore) {
          bestStartScore = dist;
          startNode = node;
        }
      }
    }

    // Find closest node aligned with targetStop arrival heading
    const sx = Math.sin(targetStop.idealHeading);
    const sz = Math.cos(targetStop.idealHeading);
    let goalNode: GraphNode | null = null;
    let bestGoalScore = Infinity;

    for (let i = 0; i < this.nodeList.length; i++) {
      const node = this.nodeList[i];
      const dx = targetStop.x - node.x;
      const dz = targetStop.z - node.z;
      const dist = Math.hypot(dx, dz);
      if (dist > bestGoalScore) continue;
      const dirDot = node.dirX * sx + node.dirZ * sz;
      if (dirDot > 0.45) {
        const aheadOfGoal = dx * sx + dz * sz;
        if (aheadOfGoal >= -20) {
          bestGoalScore = dist;
          goalNode = node;
        }
      }
    }

    if (!goalNode) {
      for (let i = 0; i < this.nodeList.length; i++) {
        const node = this.nodeList[i];
        const dist = Math.hypot(targetStop.x - node.x, targetStop.z - node.z);
        if (dist < bestGoalScore) {
          bestGoalScore = dist;
          goalNode = node;
        }
      }
    }

    const hwHere = getRoadHighwayInfoAt(busX, busZ);

    // Check upcoming traffic signal ahead along bus heading (spatial early-reject within inner metro grid)
    let upcomingSignal: SignalLight | null = null;
    let bestRawSigDist = 999;
    if (
      busX >= ROAD_NETWORK.gridMinX - 100 &&
      busX <= ROAD_NETWORK.gridMaxX + 100 &&
      busZ >= ROAD_NETWORK.gridMinZ - 100 &&
      busZ <= ROAD_NETWORK.gridMaxZ + 100
    ) {
      for (const ix of ROAD_NETWORK.verticalX) {
        const dx = ix - busX;
        if (Math.abs(dx) > 95) continue;
        for (const iz of ROAD_NETWORK.horizontalZ) {
          const dz = iz - busZ;
          if (Math.abs(dz) > 95) continue;
          const dist = Math.hypot(dx, dz);
          if (dist > 10 && dist < 90) {
            const forwardDot = (dx * fx + dz * fz) / dist;
            const lateralDist = Math.abs(dx * fz - dz * fx);
            if (forwardDot > 0.85 && lateralDist < 9.5 && dist < bestRawSigDist) {
              const sig = getSignalState(ix, iz, timeSec);
              upcomingSignal = Math.abs(fz) > Math.abs(fx) ? sig.ns : sig.ew;
              bestRawSigDist = dist;
            }
          }
        }
      }
    }
    const upcomingSignalDistance = bestRawSigDist < 999 ? Math.max(0, Math.round(bestRawSigDist - 10)) : 999;

    const waypoints: RoadWaypoint[] = [{ x: busX, z: busZ }];

    const toStopX = targetStop.x - busX;
    const toStopZ = targetStop.z - busZ;
    const alignedWithStop = stopDist > 0.1 ? (toStopX * sx + toStopZ * sz) / stopDist : 1;
    const headingMatchStop = fx * sx + fz * sz;
    if (stopDist < 65 && alignedWithStop > 0.82 && headingMatchStop > 0.65) {
      waypoints.push({ x: targetStop.x, z: targetStop.z });
      return {
        maneuver: 'arrive',
        distanceMeters: Math.round(stopDist),
        totalDistanceMeters: Math.round(stopDist),
        estimatedArrivalSec: Math.max(3, Math.round(stopDist / Math.min(12, getCategoryCruiseMs(hwHere.roadCategory)))),
        nextRoadName: targetStop.nameEn,
        highwayCode: hwHere.highwayCode,
        roadCategory: hwHere.roadCategory,
        noOvertaking: hwHere.noOvertaking,
        nextTownName: targetStop.city,
        nextTownDistanceMeters: Math.round(stopDist),
        upcomingJunctionName: targetStop.landmark,
        waypoints,
        isWrongWay: false,
        upcomingSignal,
        upcomingSignalDistance: Math.max(0, upcomingSignalDistance),
      };
    }

    if (!startNode || !goalNode) {
      waypoints.push({ x: targetStop.x, z: targetStop.z });
      return {
        maneuver: 'straight',
        distanceMeters: Math.round(stopDist),
        totalDistanceMeters: Math.round(stopDist),
        estimatedArrivalSec: Math.max(5, Math.round(stopDist / getCategoryCruiseMs(hwHere.roadCategory))),
        nextRoadName: targetStop.nameEn,
        highwayCode: hwHere.highwayCode,
        roadCategory: hwHere.roadCategory,
        noOvertaking: hwHere.noOvertaking,
        nextTownName: targetStop.city,
        nextTownDistanceMeters: Math.round(stopDist),
        upcomingJunctionName: '',
        waypoints,
        isWrongWay: false,
        upcomingSignal,
        upcomingSignalDistance: Math.max(0, upcomingSignalDistance),
      };
    }

    // Binary Min-Heap A* Search from startNode to goalNode (fast across 600+ km corridors)
    const gScore = new Map<string, number>();
    const prevMap = new Map<string, { nodeId: string; hint?: ManeuverType }>();
    const visited = new Set<string>();
    const startH = Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z);
    const heap: Array<{ id: string; g: number; f: number }> = [{ id: startNode.id, g: 0, f: startH }];

    const heapPush = (item: { id: string; g: number; f: number }) => {
      heap.push(item);
      let idx = heap.length - 1;
      while (idx > 0) {
        const parent = (idx - 1) >> 1;
        if (heap[parent].f <= heap[idx].f) break;
        const tmp = heap[parent];
        heap[parent] = heap[idx];
        heap[idx] = tmp;
        idx = parent;
      }
    };

    const heapPop = (): { id: string; g: number; f: number } | undefined => {
      if (heap.length === 0) return undefined;
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        let idx = 0;
        const len = heap.length;
        while (true) {
          const left = idx * 2 + 1;
          const right = left + 1;
          let smallest = idx;
          if (left < len && heap[left].f < heap[smallest].f) smallest = left;
          if (right < len && heap[right].f < heap[smallest].f) smallest = right;
          if (smallest === idx) break;
          const tmp = heap[idx];
          heap[idx] = heap[smallest];
          heap[smallest] = tmp;
          idx = smallest;
        }
      }
      return top;
    };

    gScore.set(startNode.id, 0);

    while (heap.length > 0) {
      const top = heapPop()!;
      const currentId = top.id;
      if (visited.has(currentId)) continue;
      if (currentId === goalNode.id) break;
      visited.add(currentId);

      const currentNode = this.nodes.get(currentId);
      if (!currentNode) continue;

      for (let e = 0; e < currentNode.edges.length; e++) {
        const edge = currentNode.edges[e];
        if (visited.has(edge.to)) continue;
        const nextNode = this.nodes.get(edge.to);
        if (!nextNode) continue;
        const altG = top.g + edge.cost;
        if (altG < (gScore.get(edge.to) ?? Infinity)) {
          gScore.set(edge.to, altG);
          prevMap.set(edge.to, { nodeId: currentId, hint: edge.maneuverHint });
          const h = Math.hypot(goalNode.x - nextNode.x, goalNode.z - nextNode.z);
          heapPush({ id: edge.to, g: altG, f: altG + h });
        }
      }
    }

    const pathIds: string[] = [];
    const hints: Array<ManeuverType | undefined> = [];
    let curr: string | undefined = goalNode.id;
    while (curr) {
      pathIds.unshift(curr);
      const prev = prevMap.get(curr);
      if (prev) {
        hints.unshift(prev.hint);
        curr = prev.nodeId;
      } else {
        curr = undefined;
      }
    }

    for (let i = 0; i < pathIds.length; i++) {
      const n = this.nodes.get(pathIds[i]);
      if (!n) continue;
      waypoints.push({ x: n.x, z: n.z });
      const hint = hints[i];
      const nextNode = i + 1 < pathIds.length ? this.nodes.get(pathIds[i + 1]) : undefined;
      if (nextNode && (hint === 'left' || hint === 'right')) {
        const cornerX = n.dirX === 0 ? n.x : nextNode.x;
        const cornerZ = n.dirZ === 0 ? n.z : nextNode.z;
        waypoints.push({
          x: (n.x + 2 * cornerX + nextNode.x) / 4,
          z: (n.z + 2 * cornerZ + nextNode.z) / 4,
        });
      } else if (nextNode && hint === 'uturn') {
        waypoints.push({
          x: (n.x + nextNode.x) / 2 + n.dirX * 5.5,
          z: (n.z + nextNode.z) / 2 + n.dirZ * 5.5,
        });
      }
    }
    waypoints.push({ x: targetStop.x, z: targetStop.z });

    let nextManeuver: ManeuverType = 'arrive';
    let maneuverDist = stopDist;
    let nextRoadName = targetStop.nameEn;
    let nextTownName = targetStop.city;
    let nextTownDistanceMeters = Math.round(stopDist);
    let upcomingJunctionName = '';
    let activeHighwayCode = hwHere.highwayCode;

    let pathAccum = 0;
    for (let i = 0; i < pathIds.length; i++) {
      const n = this.nodes.get(pathIds[i]);
      if (!n) continue;
      if (i > 0) {
        const prevN = this.nodes.get(pathIds[i - 1]);
        if (prevN) pathAccum += Math.hypot(n.x - prevN.x, n.z - prevN.z);
      } else {
        pathAccum += Math.hypot(n.x - busX, n.z - busZ);
      }
      if (i === 0 && n.highwayCode) {
        activeHighwayCode = n.highwayCode;
      }
      if (n.townName && pathAccum > 80 && nextTownName === targetStop.city) {
        nextTownName = n.townName;
        nextTownDistanceMeters = Math.round(pathAccum);
      }
      if (!upcomingJunctionName && n.junctionName && pathAccum > 60) {
        upcomingJunctionName = n.junctionName;
      }
    }

    for (let i = 0; i < hints.length; i++) {
      const h = hints[i];
      if (h === 'left' || h === 'right' || h === 'uturn') {
        const nodeAtTurn = this.nodes.get(pathIds[i]);
        const targetNode = this.nodes.get(pathIds[i + 1]);
        if (nodeAtTurn) {
          nextManeuver = h;
          maneuverDist = Math.hypot(nodeAtTurn.x - busX, nodeAtTurn.z - busZ);
          nextRoadName = targetNode ? targetNode.roadName : nodeAtTurn.roadName;
          break;
        }
      }
    }

    let totalPathDist = 0;
    let weightedEtaSec = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const segLen = Math.hypot(waypoints[i + 1].x - waypoints[i].x, waypoints[i + 1].z - waypoints[i].z);
      totalPathDist += segLen;
      if (segLen > 1) {
        const midInfo = getRoadHighwayInfoAt((waypoints[i].x + waypoints[i + 1].x) * 0.5, (waypoints[i].z + waypoints[i + 1].z) * 0.5);
        weightedEtaSec += segLen / getCategoryCruiseMs(midInfo.roadCategory);
      }
    }

    return {
      maneuver: nextManeuver,
      distanceMeters: Math.round(maneuverDist),
      totalDistanceMeters: Math.round(totalPathDist),
      estimatedArrivalSec: Math.max(5, Math.round(weightedEtaSec)),
      nextRoadName,
      highwayCode: activeHighwayCode,
      roadCategory: hwHere.roadCategory,
      noOvertaking: hwHere.noOvertaking,
      nextTownName,
      nextTownDistanceMeters,
      upcomingJunctionName,
      waypoints,
      isWrongWay: false,
      upcomingSignal,
      upcomingSignalDistance: Math.max(0, upcomingSignalDistance),
    };
  }

  public computeMultiStopPlan(stopSequence: BusStop[]): DetailedRoutePlan {
    if (stopSequence.length === 0) {
      return { totalDistanceMeters: 0, estimatedSeconds: 0, waypoints: [], steps: [] };
    }
    if (stopSequence.length === 1) {
      const only = stopSequence[0];
      const hwOnly = getRoadHighwayInfoAt(only.x, only.z);
      return {
        totalDistanceMeters: 0,
        estimatedSeconds: 0,
        waypoints: [{ x: only.x, z: only.z }],
        steps: [
          {
            maneuver: 'arrive',
            instruction: `Explore Tamil Nadu starting from ${only.nameEn}`,
            roadName: only.landmark,
            highwayCode: hwOnly.highwayCode,
            roadCategory: hwOnly.roadCategory,
            noOvertaking: hwOnly.noOvertaking,
            distanceMeters: 0,
            speedLimitKmh: hwOnly.speedLimitKmh,
          },
        ],
      };
    }

    const allWaypoints: RoadWaypoint[] = [{ x: stopSequence[0].x, z: stopSequence[0].z }];
    const steps: RouteDirectionStep[] = [];
    let totalDistanceMeters = 0;
    let totalEtaSeconds = 0;

    for (let sIdx = 0; sIdx < stopSequence.length - 1; sIdx++) {
      const origin = stopSequence[sIdx];
      const dest = stopSequence[sIdx + 1];
      const seg = this.computeLegDetailed(origin, dest);
      totalDistanceMeters += seg.legDistanceMeters;
      totalEtaSeconds += seg.legEstimatedSeconds;
      for (let w = 1; w < seg.waypoints.length; w++) {
        allWaypoints.push(seg.waypoints[w]);
      }
      steps.push(...seg.steps);
    }

    const estimatedSeconds = Math.round(totalEtaSeconds) + (stopSequence.length - 1) * 20;

    return {
      totalDistanceMeters: Math.round(totalDistanceMeters),
      estimatedSeconds,
      waypoints: allWaypoints,
      steps,
    };
  }

  private computeLegDetailed(
    origin: BusStop,
    dest: BusStop
  ): { legDistanceMeters: number; legEstimatedSeconds: number; waypoints: RoadWaypoint[]; steps: RouteDirectionStep[] } {
    const advice = this.computeAdvice(origin.x, origin.z, origin.idealHeading, dest, 0);
    const fx = Math.sin(origin.idealHeading);
    const fz = Math.cos(origin.idealHeading);

    const wps = advice.waypoints;
    let legDistanceMeters = 0;
    for (let i = 0; i < wps.length - 1; i++) {
      legDistanceMeters += Math.hypot(wps[i + 1].x - wps[i].x, wps[i + 1].z - wps[i].z);
    }

    const steps: RouteDirectionStep[] = [];
    let prevDirX = fx;
    let prevDirZ = fz;
    let accumDist = 0;

    for (let i = 0; i < wps.length - 1; i++) {
      const dx = wps[i + 1].x - wps[i].x;
      const dz = wps[i + 1].z - wps[i].z;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 1.5) continue;

      const nx = dx / segLen;
      const nz = dz / segLen;
      const dot = prevDirX * nx + prevDirZ * nz;
      const cross = prevDirX * nz - prevDirZ * nx;
      const onCurved = !!getCurvedRoadAt(wps[i].x, wps[i].z, 12);
      const infoCurr = getRoadHighwayInfoAt(wps[i].x, wps[i].z);
      const infoNext = getRoadHighwayInfoAt(wps[i + 1].x, wps[i + 1].z);

      if (dot < -0.55 && !onCurved) {
        if (accumDist > 5) {
          steps.push({
            maneuver: 'straight',
            instruction: `Drive along ${infoCurr.roadName}`,
            roadName: infoCurr.roadName,
            highwayCode: infoCurr.highwayCode,
            roadCategory: infoCurr.roadCategory,
            noOvertaking: infoCurr.noOvertaking,
            distanceMeters: Math.round(accumDist),
            speedLimitKmh: infoCurr.speedLimitKmh,
          });
          accumDist = 0;
        }
        steps.push({
          maneuver: 'uturn',
          instruction: `Make U-Turn via median bay onto ${infoNext.roadName}`,
          roadName: infoNext.roadName,
          highwayCode: infoNext.highwayCode,
          roadCategory: infoNext.roadCategory,
          noOvertaking: infoNext.noOvertaking,
          distanceMeters: Math.round(segLen),
          speedLimitKmh: 30,
        });
      } else if (dot < 0.45 && Math.abs(cross) > 0.35) {
        if (accumDist > 5) {
          steps.push({
            maneuver: 'straight',
            instruction: `Continue straight along ${infoCurr.roadName}`,
            roadName: infoCurr.roadName,
            highwayCode: infoCurr.highwayCode,
            roadCategory: infoCurr.roadCategory,
            noOvertaking: infoCurr.noOvertaking,
            distanceMeters: Math.round(accumDist),
            speedLimitKmh: infoCurr.speedLimitKmh,
          });
          accumDist = 0;
        }
        const turn: ManeuverType = cross < 0 ? 'left' : 'right';
        steps.push({
          maneuver: turn,
          instruction: onCurved || infoNext.noOvertaking
            ? turn === 'left'
              ? `Swing Left around Ghat Hairpin (No Overtake) on ${infoNext.roadName}`
              : `Swing Right around Ghat Hairpin (No Overtake) on ${infoNext.roadName}`
            : turn === 'left'
            ? `Turn Left onto ${infoNext.roadName}`
            : `Turn Right onto ${infoNext.roadName}`,
          roadName: infoNext.roadName,
          highwayCode: infoNext.highwayCode,
          roadCategory: infoNext.roadCategory,
          noOvertaking: infoNext.noOvertaking,
          distanceMeters: Math.round(segLen),
          speedLimitKmh: Math.min(45, infoNext.speedLimitKmh),
        });
      } else {
        accumDist += segLen;
      }

      prevDirX = nx;
      prevDirZ = nz;
    }

    if (accumDist > 5) {
      const destInfo = getRoadHighwayInfoAt(dest.x, dest.z);
      steps.push({
        maneuver: 'straight',
        instruction: `Stay left on ${destInfo.highwayCode} & approach ${dest.nameEn}`,
        roadName: dest.nameEn,
        highwayCode: destInfo.highwayCode,
        roadCategory: destInfo.roadCategory,
        noOvertaking: destInfo.noOvertaking,
        distanceMeters: Math.round(accumDist),
        speedLimitKmh: destInfo.speedLimitKmh,
      });
    }

    const arriveInfo = getRoadHighwayInfoAt(dest.x, dest.z);
    steps.push({
      maneuver: 'arrive',
      instruction: `Pull into Kerb Bus Bay: ${dest.nameEn}`,
      roadName: dest.nameTa,
      highwayCode: arriveInfo.highwayCode,
      roadCategory: arriveInfo.roadCategory,
      noOvertaking: arriveInfo.noOvertaking,
      distanceMeters: Math.round(dest.radius),
      speedLimitKmh: 20,
    });

    return { legDistanceMeters, legEstimatedSeconds: advice.estimatedArrivalSec, waypoints: wps, steps };
  }
}

export const navigationGraph = new NavigationGraph();
