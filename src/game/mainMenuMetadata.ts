import { BusLivery } from './constants';
import { getMissionDef, syncDailyMissionsState } from './dailyMissions';
import {
  ACHIEVEMENTS,
  BusShopSpec,
  PlayerProgress,
  createDefaultVehicleCondition,
} from './gameStore';

export interface BusShowcaseMetadata {
  manufacturer: string;
  busModel: string;
  chassisModel: string;
  busCategory: string;
  terminalBackdropName: string;
  powerTorqueLabel: string;
  seatsLabel: string;
}

export interface MainMenuNotificationItem {
  id: string;
  title: string;
  detail: string;
  severity: 'warning' | 'info' | 'success';
  actionLabel: string;
  target: 'garage' | 'missions' | 'profile' | 'shop';
}

export interface GameModeCatalogItem {
  id: 'career' | 'free' | 'multiplayer' | 'route';
  title: string;
  subtitle: string;
  description: string;
  ctaLabel: string;
  accentTag: string;
}

export const GAME_MODE_CATALOG: GameModeCatalogItem[] = [
  {
    id: 'career',
    title: 'Career Mode',
    subtitle: 'Scheduled State Corridors',
    description:
      'Operate authentic Tamil Nadu routes on timetable, earn ticket revenue, level up your license, and expand your transport fleet.',
    ctaLabel: 'Start Career Shift',
    accentTag: 'XP & Revenue',
  },
  {
    id: 'free',
    title: 'Free Drive',
    subtitle: 'Open Tamil Nadu Highways',
    description:
      'Drive freely across 43 terminals, Nilgiri 36-hairpin mountain ghats, and six-lane NH-544 expressways with dynamic weather.',
    ctaLabel: 'Launch Free Drive',
    accentTag: '43 Hubs Open',
  },
  {
    id: 'multiplayer',
    title: 'Multiplayer',
    subtitle: 'Live Highway Convoy',
    description:
      'Join live multi-bus convoys with real-time VHF radio chat, synchronized schedules, and shared Tamil Nadu highway corridors.',
    ctaLabel: 'Enter Convoy Lobby',
    accentTag: 'Live Convoy',
  },
  {
    id: 'route',
    title: 'Route Mode',
    subtitle: '28 Curated Dispatch Lines',
    description:
      'Select any intercity, town metro, express, or hill-ghat corridor and customize time-of-day, monsoon weather, and traffic.',
    ctaLabel: 'Open Route Planner',
    accentTag: '28 Corridors',
  },
];

export function getBusShowcaseMetadata(
  livery: BusLivery,
  spec: BusShopSpec
): BusShowcaseMetadata {
  let manufacturer = 'Ashok Leyland';
  if (livery.id === 'private_luxury_volvo') {
    manufacturer = 'Volvo Buses';
  } else if (livery.id === 'private_semi_sleeper') {
    manufacturer = 'BharatBenz';
  } else if (livery.id === 'tnstc_mini_bus') {
    manufacturer = 'Eicher Motors';
  }

  let terminalBackdropName = 'Coimbatore Gandhipuram Terminus';
  const cat = livery.busCategory;
  if (cat === 'hill_bus') terminalBackdropName = 'Ooty Nilgiri Hill Terminus';
  else if (cat === 'setc_long') terminalBackdropName = 'Chennai CMBT Mega Terminus';
  else if (cat === 'low_floor_city') terminalBackdropName = 'Chennai Tambaram Metro Hub';
  else if (cat === 'gov_express') terminalBackdropName = 'Madurai Periyar Terminus';
  else if (cat === 'private_operator') terminalBackdropName = 'Salem NH-544 Mega Junction';
  else if (cat === 'mini_bus') terminalBackdropName = 'Pollachi Coconut Groves Hub';
  else if (livery.id === 'tnstc_mofussil') terminalBackdropName = 'Erode Central Bus Terminus';

  return {
    manufacturer,
    busModel: livery.name,
    chassisModel: spec.chassisModel,
    busCategory: livery.busClass,
    terminalBackdropName,
    powerTorqueLabel: `${spec.engineHp} HP · ${spec.torqueNm} Nm BS6`,
    seatsLabel: `${spec.seats} Pax · ${spec.lengthMeters.toFixed(1)}m`,
  };
}

export function buildMainMenuNotifications(progress: PlayerProgress): MainMenuNotificationItem[] {
  const items: MainMenuNotificationItem[] = [];
  const cond =
    progress.vehicleCondition || createDefaultVehicleCondition(progress.vehicleHealthPct);

  if (cond.overall < 55) {
    items.push({
      id: 'notif_critical_service',
      title: `Critical Workshop Alert (${cond.overall}%)`,
      detail: 'Brakes, suspension, or body damage needs urgent overhaul before long-haul dispatch.',
      severity: 'warning',
      actionLabel: 'Open Garage',
      target: 'garage',
    });
  } else if (cond.overall < 85) {
    items.push({
      id: 'notif_service_due',
      title: `Scheduled Bay Service (${cond.overall}%)`,
      detail: 'Routine inspection and wash recommended to maximize passenger safety rating.',
      severity: 'warning',
      actionLabel: 'Inspect in Garage',
      target: 'garage',
    });
  }

  const syncedDaily = syncDailyMissionsState(progress.dailyMissions);
  const claimableMissions = syncedDaily.missions.filter(
    (m) => !m.claimed && m.progress >= getMissionDef(m.id).target
  );
  if (claimableMissions.length > 0) {
    items.push({
      id: 'notif_daily_claims',
      title: `${claimableMissions.length} Daily Mission Reward Ready`,
      detail: 'Collect bonus ₹ cash and XP from completed Tamil Nadu daily shift targets.',
      severity: 'success',
      actionLabel: 'Claim Rewards',
      target: 'missions',
    });
  }

  const docs = progress.vehicleDocuments;
  if (
    docs &&
    (docs.fcTripsLeft <= 1 ||
      docs.insuranceTripsLeft <= 1 ||
      docs.permitTripsLeft <= 1 ||
      docs.pucTripsLeft <= 1)
  ) {
    items.push({
      id: 'notif_docs_due',
      title: 'RTO Permit / Fitness Renewal Due',
      detail: 'Update your Fitness Certificate, Insurance, or State Permit to avoid checkpost fines.',
      severity: 'warning',
      actionLabel: 'Check Fleet Status',
      target: 'profile',
    });
  }

  if (progress.unlockedAchievements.length > 0) {
    const latestId = progress.unlockedAchievements[progress.unlockedAchievements.length - 1];
    const found = ACHIEVEMENTS.find((a) => a.id === latestId);
    if (found) {
      items.push({
        id: 'notif_latest_achievement',
        title: `Badge Unlocked: ${found.title}`,
        detail: found.desc,
        severity: 'info',
        actionLabel: 'View Profile',
        target: 'profile',
      });
    }
  }

  if (progress.ownedBusIds.length < 3 && progress.money >= 900) {
    items.push({
      id: 'notif_shop_upgrade',
      title: 'Dealership Fleet Expansion Ready',
      detail: `You hold ₹${progress.money.toLocaleString('en-IN')} — new Express & Luxury coaches available.`,
      severity: 'info',
      actionLabel: 'Visit Shop',
      target: 'shop',
    });
  }

  return items;
}
