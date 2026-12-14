import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import { BUS_LIVERIES, HEADLIGHT_STYLES, ROUTES } from '../src/game/constants';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  getEffectiveBusCustomization,
  loadPlayerProgress,
  resetPlayerProgress,
  savePlayerProgress,
} from '../src/game/gameStore';

test('HEADLIGHT_STYLES and BusCustomization fallback/persistence handle valid and invalid optic IDs', () => {
  assert.ok(HEADLIGHT_STYLES.length >= 3, 'Expected Halogen, Xenon, and Amber DRL optic styles');
  const busId = BUS_LIVERIES[0].id;

  const customDefault = getEffectiveBusCustomization(DEFAULT_PROGRESS, busId);
  assert.equal(customDefault.headlightStyleId, 'halogen');

  const withXenon = {
    ...DEFAULT_PROGRESS,
    busCustomizations: {
      [busId]: {
        ...customDefault,
        headlightStyleId: 'xenon' as const,
      },
    },
  };
  assert.equal(getEffectiveBusCustomization(withXenon, busId).headlightStyleId, 'xenon');

  const withBogus = {
    ...DEFAULT_PROGRESS,
    busCustomizations: {
      [busId]: {
        ...customDefault,
        headlightStyleId: 'invalid_beam' as 'halogen',
      },
    },
  };
  assert.equal(getEffectiveBusCustomization(withBogus, busId).headlightStyleId, 'halogen');
});

test('loadPlayerProgress safely validates & clamps hudScale, hudLayout, language, lastRouteId, and lastGameMode', () => {
  assert.equal(DEFAULT_SETTINGS.language, 'en');
  assert.equal(DEFAULT_SETTINGS.hudScale, 1.0);
  assert.equal(DEFAULT_SETTINGS.hudLayout, 'standard');

  const sampleSave = {
    ...DEFAULT_PROGRESS,
    lastRouteId: ROUTES[1].id,
    lastGameMode: 'free' as const,
    settings: {
      ...DEFAULT_SETTINGS,
      language: 'ta_en' as const,
      hudScale: 1.5, // out of bounds -> should clamp to 1.30
      hudLayout: 'wide' as const,
    },
  };
  savePlayerProgress(sampleSave);

  const loaded = loadPlayerProgress();
  assert.equal(loaded.lastRouteId, ROUTES[1].id);
  assert.equal(loaded.lastGameMode, 'free');
  assert.equal(loaded.settings.language, 'ta_en');
  assert.equal(loaded.settings.hudScale, 1.3);
  assert.equal(loaded.settings.hudLayout, 'wide');

  // Verify invalid values fall back cleanly without throwing or discarding valid money/xp
  window.localStorage.setItem(
    'tn_bus_sim_progress_v2',
    JSON.stringify({
      ...sampleSave,
      money: 88000,
      lastRouteId: 'nonexistent_route_999',
      lastGameMode: 'arcade_bogus',
      settings: {
        ...DEFAULT_SETTINGS,
        language: 'fr',
        hudScale: 0.2,
        hudLayout: 'ultra_tiny',
      },
    })
  );
  const sanitized = loadPlayerProgress();
  assert.equal(sanitized.money, 88000);
  assert.equal(sanitized.lastRouteId, undefined);
  assert.equal(sanitized.lastGameMode, undefined);
  assert.equal(sanitized.settings.language, 'en');
  assert.equal(sanitized.settings.hudScale, 0.7);
  assert.equal(sanitized.settings.hudLayout, 'standard');

  window.localStorage.removeItem('tn_bus_sim_progress_v2');
});

test('AAA UI Redesign modules preserve existing features and expose upgraded controls across screens', () => {
  const rootDir = path.resolve(process.cwd());
  const read = (rel: string) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

  const css = read('src/index.css');
  assert.ok(css.includes('.aaa-panel') && css.includes('aaaEnter'), 'index.css defines AAA panel tokens and GPU enter animation');
  assert.ok(css.includes('prefers-reduced-motion'), 'index.css respects reduced motion preference');

  const mainMenu = read('src/components/MainMenu.tsx');
  assert.ok(mainMenu.includes('onContinueJourney') && mainMenu.includes('Continue Journey'), 'MainMenu exposes Continue Journey CTA');
  assert.ok(mainMenu.includes('aaa-panel'), 'MainMenu uses AAA panel styling');

  const gameHud = read('src/components/GameHUD.tsx');
  assert.ok(gameHud.includes('hudScale') && gameHud.includes('hudLayout'), 'GameHUD supports HUD scale and layout modes');
  assert.ok(gameHud.includes('tripProgressPct'), 'GameHUD displays route completion progress bar');

  const garage = read('src/components/GarageScreen.tsx');
  assert.ok(garage.includes('HEADLIGHT_STYLES') && garage.includes('Headlight Beam'), 'GarageScreen includes Headlight Beam customization');
  assert.ok(garage.includes('Manual 6-Speed') && garage.includes('Automated 6-Speed'), 'GarageScreen shows coach transmission specs');

  const shop = read('src/components/ShopScreen.tsx');
  assert.ok(shop.includes('searchQuery') && shop.includes('Search'), 'ShopScreen includes fleet and upgrade search filter');
  assert.ok(shop.includes("'setc'") && shop.includes("'tnstc'") && shop.includes("'sleeper'"), 'ShopScreen supports expanded operator & coach filters');

  const mapScreen = read('src/components/InteractiveMapScreen.tsx');
  assert.ok(mapScreen.includes('difficultyLabel') && mapScreen.includes('roadTypeLabel'), 'InteractiveMapScreen derives route difficulty and road terrain');

  const modals = read('src/components/GameModals.tsx');
  assert.ok(modals.includes('onSelectCamera') && modals.includes('onOpenSettings') && modals.includes('onSaveProgress'), 'PauseModal supports inline camera switch, settings shortcut, and save trigger');
  assert.ok(modals.includes('pendingConfirm') && modals.includes('Progress Saved'), 'PauseModal confirms restart/exit and shows save confirmation');

  const settings = read('src/components/SettingsScreen.tsx');
  assert.ok(settings.includes('backLabel') && settings.includes('Low-End Mobile'), 'SettingsScreen supports dynamic back label and Low-End Mobile mode');
  assert.ok(settings.includes('HUD Scale (70%–130%)') && settings.includes('HUD Layout Density'), 'SettingsScreen includes HUD size and layout customization');
  assert.ok(settings.includes('Language') && settings.includes('Fullscreen'), 'SettingsScreen includes language toggle and fullscreen control');

  const app = read('src/App.tsx');
  assert.ok(app.includes('settingsReturnScreen') && app.includes('handleContinueJourney') && app.includes('handleExplicitSave'), 'App.tsx wires Pause->Settings return, Continue Journey, and manual save');
});

test('Rebranding removes Kovai Mass City wording while preserving Tamil Nadu Bus Simulator title and locations', () => {
  const rootDir = path.resolve(process.cwd());
  const read = (rel: string) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

  const filesToScan = [
    'index.html',
    'vite.config.ts',
    'src/App.tsx',
    'src/components/IntroLoadingScreens.tsx',
    'src/components/MainMenu.tsx',
    'src/components/GameModals.tsx',
    'src/components/SettingsScreen.tsx',
    'src/components/GarageScreen.tsx',
    'src/components/ShopScreen.tsx',
    'src/components/BusDepotScreen.tsx',
    'src/components/InteractiveMapScreen.tsx',
    'src/components/MultiplayerScreen.tsx',
    'src/components/GameHUD.tsx',
    'src/components/PWAInstallButton.tsx',
  ];

  for (const file of filesToScan) {
    const content = read(file);
    assert.equal(
      /kovai\s+mass\s+city/i.test(content),
      false,
      `${file} must not contain "Kovai Mass City" branding`
    );
  }

  const indexHtml = read('index.html');
  assert.ok(indexHtml.includes('<title>Tamil Nadu Bus Simulator</title>'), 'Browser tab title updated to Tamil Nadu Bus Simulator');
  assert.ok(indexHtml.includes('content="Tamil Nadu Bus Simulator"'), 'Meta display title updated to Tamil Nadu Bus Simulator');

  const intro = read('src/components/IntroLoadingScreens.tsx');
  assert.ok(intro.includes('Tamil Nadu Bus Simulator'), 'Intro/Loading screen shows Tamil Nadu Bus Simulator');

  const menu = read('src/components/MainMenu.tsx');
  assert.ok(menu.includes('Tamil Nadu Bus Simulator') && menu.includes('Coimbatore'), 'MainMenu shows Tamil Nadu Bus Simulator while preserving Coimbatore location');
});

test('Unified Deep Charcoal, Dark Graphite & Electric Blue design tokens apply consistently across all UI screens', () => {
  const rootDir = path.resolve(process.cwd());
  const read = (rel: string) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

  const css = read('src/index.css');
  assert.ok(css.includes('--surface-base') && css.includes('#101318'), 'index.css defines --surface-base #101318');
  assert.ok(css.includes('--surface-graphite') && css.includes('#1B222C'), 'index.css defines --surface-graphite #1B222C');
  assert.ok(css.includes('--accent-blue') && css.includes('#168BFF'), 'index.css defines --accent-blue #168BFF');
  assert.ok(css.includes('--accent-cyan') && css.includes('#00D4E8'), 'index.css defines --accent-cyan #00D4E8');
  assert.ok(css.includes('.sim-card') && css.includes('.sim-btn-amber'), 'index.css defines .sim-card and .sim-btn-amber utilities');

  const depot = read('src/components/BusDepotScreen.tsx');
  assert.ok(depot.includes('#101318') && depot.includes('sim-btn-amber') && depot.includes('sim-card'), 'BusDepotScreen uses Deep Charcoal and Electric Blue design tokens');

  const multiplayer = read('src/components/MultiplayerScreen.tsx');
  assert.ok(
    multiplayer.includes('#101318') &&
      multiplayer.includes('sim-btn-amber') &&
      multiplayer.includes('Convoy VHF Radio Chat'),
    'MultiplayerScreen uses Deep Charcoal & Electric Blue tokens and preserves Convoy VHF Radio Chat'
  );

  const modals = read('src/components/GameModals.tsx');
  assert.ok(
    modals.includes('Simulation Paused') &&
      modals.includes('sim-btn-amber') &&
      modals.includes('sim-card'),
    'GameModals uses unified Graphite & Electric Blue styling and preserves Simulation Paused controls'
  );

  const settings = read('src/components/SettingsScreen.tsx');
  assert.ok(
    settings.includes('Simulator &amp; Mobile Settings') &&
      settings.includes('sim-btn-amber') &&
      settings.includes('sim-card'),
    'SettingsScreen uses unified Graphite & Electric Blue styling and preserves Simulator & Mobile Settings'
  );

  const gameHud = read('src/components/GameHUD.tsx');
  assert.ok(
    gameHud.includes('aaa-panel') && gameHud.includes('sim-btn-amber') && gameHud.includes('#101318'),
    'GameHUD integrates Deep Charcoal & Electric Blue panel styling'
  );

  const app = read('src/App.tsx');
  assert.ok(
    app.includes('#101318') && app.includes('sim-btn-amber') && app.includes('Resume Driving Session'),
    'App.tsx uses Deep Charcoal root styling and Electric Blue resume action'
  );
});

test('Cinematic Home Screen exposes New Game reset, 3D showcase controls, Profile/Quick Access, and Terminals tab', () => {
  savePlayerProgress({
    ...DEFAULT_PROGRESS,
    money: 99500,
    xp: 2400,
    completedRoutesCount: 14,
    totalKmDriven: 412.5,
    ownedBusIds: [BUS_LIVERIES[0].id, BUS_LIVERIES[1].id],
    selectedBusId: BUS_LIVERIES[1].id,
    settings: {
      ...DEFAULT_SETTINGS,
      language: 'ta_en',
      masterVolume: 42,
    },
  });

  const resetPreserve = resetPlayerProgress(true);
  assert.equal(resetPreserve.money, DEFAULT_PROGRESS.money);
  assert.equal(resetPreserve.completedRoutesCount, 0);
  assert.deepEqual(resetPreserve.ownedBusIds, [BUS_LIVERIES[0].id]);
  assert.equal(resetPreserve.settings.language, 'ta_en');
  assert.equal(resetPreserve.settings.masterVolume, 42);

  const resetFull = resetPlayerProgress(false);
  assert.equal(resetFull.settings.language, 'en');
  assert.equal(resetFull.settings.masterVolume, DEFAULT_SETTINGS.masterVolume);

  window.localStorage.removeItem('tn_bus_sim_progress_v2');

  const rootDir = path.resolve(process.cwd());
  const read = (rel: string) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

  const menu = read('src/components/MainMenu.tsx');
  const requiredTokens = [
    'Continue Journey',
    'New Game',
    'Start New Career?',
    'Career Mode',
    'Free Drive',
    'Route Select',
    'Bus Terminal',
    'Garage',
    'Shop',
    'Settings',
    'Previous Bus',
    'Next Bus',
    'Rotate Vehicle',
    'View Exterior',
    'View Interior',
    'Quick Access',
    'Last Played Route',
    'Latest Achievement',
  ];
  for (const token of requiredTokens) {
    assert.ok(menu.includes(token), `MainMenu.tsx must include "${token}"`);
  }
  assert.equal(/backdrop-blur/.test(menu), false, 'MainMenu.tsx must not use backdrop-blur');

  const depot = read('src/components/BusDepotScreen.tsx');
  assert.ok(
    depot.includes('ALL_CITY_TERMINAL_SPECS') && depot.includes("id: 'terminals'"),
    'BusDepotScreen.tsx exposes Bus Terminals directory tab'
  );
});


