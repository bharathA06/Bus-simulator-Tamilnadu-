import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import { BUS_LIVERIES } from '../src/game/constants';
import {
  BUS_SHOP_SPECS,
  DEFAULT_PROGRESS,
  createDefaultVehicleCondition,
} from '../src/game/gameStore';
import {
  GAME_MODE_CATALOG,
  buildMainMenuNotifications,
  getBusShowcaseMetadata,
} from '../src/game/mainMenuMetadata';

test('getBusShowcaseMetadata maps all 12 Indian buses with manufacturer, model, category, and category-specific terminal backdrops', () => {
  assert.equal(BUS_LIVERIES.length, 12);
  const backdrops = new Set<string>();

  for (const livery of BUS_LIVERIES) {
    assert.equal(/school/i.test(livery.name), false, 'Zero playable school bus allowed');
    const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === livery.id) || BUS_SHOP_SPECS[0];
    const meta = getBusShowcaseMetadata(livery, spec);
    assert.ok(meta.manufacturer.length > 2);
    assert.equal(meta.busModel, livery.name);
    assert.equal(meta.busCategory, livery.busClass);
    assert.ok(meta.terminalBackdropName.length > 5);
    backdrops.add(meta.terminalBackdropName);
  }

  assert.ok(backdrops.size >= 6, 'Expected distinct terminal showcase backdrops across bus categories');
});

test('buildMainMenuNotifications produces real workshop, mission, and document alerts when warranted', () => {
  const damaged = {
    ...DEFAULT_PROGRESS,
    vehicleHealthPct: 48,
    vehicleCondition: createDefaultVehicleCondition(48),
    dailyMissions: {
      ...DEFAULT_PROGRESS.dailyMissions,
      missions: DEFAULT_PROGRESS.dailyMissions.missions.map((m, idx) =>
        idx === 0 ? { ...m, progress: 999, claimed: false } : m
      ),
    },
    vehicleDocuments: {
      registrationNo: 'TN 38 N 1402',
      permitType: 'TN Stage Carriage' as const,
      insuranceTripsLeft: 12,
      fcTripsLeft: 0,
      permitTripsLeft: 14,
      pucTripsLeft: 8,
    },
  };

  const alerts = buildMainMenuNotifications(damaged);
  assert.ok(alerts.some((a) => a.target === 'garage'), 'Expected critical workshop alert for <55% vehicle');
  assert.ok(alerts.some((a) => a.target === 'missions'), 'Expected claimable daily mission alert');
  assert.ok(alerts.some((a) => a.id === 'notif_docs_due'), 'Expected RTO document renewal alert');
});

test('GAME_MODE_CATALOG covers Career Mode, Free Drive, Multiplayer, and Route Mode', () => {
  assert.deepEqual(
    GAME_MODE_CATALOG.map((m) => m.id),
    ['career', 'free', 'multiplayer', 'route']
  );
  for (const mode of GAME_MODE_CATALOG) {
    assert.ok(mode.title.length > 3 && mode.description.length > 20 && mode.ctaLabel.length > 5);
  }
});

test('AAA Main Menu redesign and 3D showroom integration audit pass without backdrop-blur', () => {
  const rootDir = path.resolve(process.cwd());
  const read = (rel: string) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

  const menu = read('src/components/MainMenu.tsx');
  const requiredMenuTokens = [
    'Tamil Nadu Bus Simulator',
    'Continue Journey',
    'Select Game Mode',
    'Career Mode',
    'Free Drive',
    'Multiplayer',
    'Route Select',
    'Map Selection',
    'Garage',
    'Vehicle Showroom',
    'Shop',
    'Settings',
    'Notifications',
    'Manufacturer',
    'Bus Model',
    'Bus Category',
    'Ownership Status',
    'Previous Bus',
    'Next Bus',
    'Rotate Vehicle',
    'View Exterior',
    'View Interior',
    'Evening',
    'Night',
    'career_mode_preview_',
    'free_drive_preview_',
    'multiplayer_convoy_preview_',
    'route_mode_preview_',
    'onError',
  ];

  for (const token of requiredMenuTokens) {
    assert.ok(menu.includes(token), `MainMenu.tsx missing "${token}"`);
  }
  assert.equal(/backdrop-blur/.test(menu), false, 'MainMenu.tsx must not use backdrop-blur');

  const engine = read('src/game/gameEngine.ts');
  for (const hook of [
    'getShowcaseStopForLivery',
    'stageShowcaseTerminalStop',
    'showcaseSpotLight',
    'showcaseRimLight',
    'showcaseHeadlightConeGroup',
  ]) {
    assert.ok(engine.includes(hook), `gameEngine.ts missing 3D showroom feature "${hook}"`);
  }
});
