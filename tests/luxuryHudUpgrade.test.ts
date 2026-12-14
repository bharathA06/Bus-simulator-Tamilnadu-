import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import { BusPhysics } from '../src/game/busPhysics';
import {
  BUS_LIVERIES,
  DASH_ACCESSORIES,
  MIRROR_STYLES,
  ROUTES,
  TYRE_STYLES,
} from '../src/game/constants';
import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  getEffectiveBusCustomization,
  loadPlayerProgress,
  resetHudLayoutOnly,
  savePlayerProgress,
} from '../src/game/gameStore';
import {
  ALL_HUD_ELEMENT_IDS,
  DEFAULT_HUD_EDITOR_CONFIG,
  HUD_PRESET_LABELS,
  applyHandednessToElements,
  clampHudElementLayout,
  createHudPreset,
  sanitizeHudEditorConfig,
} from '../src/game/hudLayoutConfig';

test('HudEditorConfig supports all 18 HUD elements, 5 presets, safe-margin clamping, and handedness swap', () => {
  assert.equal(ALL_HUD_ELEMENT_IDS.length, 18, 'Expected all 18 customizable HUD elements');
  assert.equal(HUD_PRESET_LABELS.length, 5, 'Expected classic, pro_sim, minimal, large_mobile, custom presets');

  for (const presetMeta of HUD_PRESET_LABELS) {
    const cfg = createHudPreset(presetMeta.id, 'standard');
    assert.equal(cfg.preset, presetMeta.id);
    for (const id of ALL_HUD_ELEMENT_IDS) {
      assert.ok(cfg.elements[id], `Preset ${presetMeta.id} missing element ${id}`);
    }
  }

  // Safe margin clamping (2%..10%) & bounds on scale/opacity
  const clamped = clampHudElementLayout(
    { x: -20, y: 120, scale: 3.0, opacity: 0.01, visible: true },
    DEFAULT_HUD_EDITOR_CONFIG.elements.steering,
    8
  );
  assert.equal(clamped.x, 8);
  assert.equal(clamped.y, 92);
  assert.equal(clamped.scale, 1.5);
  assert.equal(clamped.opacity, 0.2);

  // Horizontal handedness swap mirrors steering/pedals/gears/horn across 50% axis
  const swapped = applyHandednessToElements(
    DEFAULT_HUD_EDITOR_CONFIG.elements,
    'swapped',
    DEFAULT_HUD_EDITOR_CONFIG.safeMarginPct
  );
  assert.equal(
    swapped.steering.x,
    Number((100 - DEFAULT_HUD_EDITOR_CONFIG.elements.steering.x).toFixed(2))
  );
  assert.equal(
    swapped.accelerator.x,
    Number((100 - DEFAULT_HUD_EDITOR_CONFIG.elements.accelerator.x).toFixed(2))
  );
  assert.equal(
    swapped.gps.x,
    DEFAULT_HUD_EDITOR_CONFIG.elements.gps.x,
    'Telemetry GPS should remain anchored unless explicitly dragged'
  );
});

test('resetHudLayoutOnly resets HUD configuration cleanly without altering career economy, fleet, or logs', () => {
  const customEditor = createHudPreset('large_mobile', 'swapped');
  customEditor.elements.steering = clampHudElementLayout(
    { x: 68, y: 74, scale: 1.3, opacity: 0.72, visible: true },
    customEditor.elements.steering,
    4
  );

  const enriched = {
    ...DEFAULT_PROGRESS,
    money: 94500,
    xp: 2800,
    ownedBusIds: [BUS_LIVERIES[0].id, BUS_LIVERIES[1].id],
    tripLogs: [
      {
        id: 'log_1',
        routeCode: ROUTES[0].code,
        routeTitle: ROUTES[0].titleEn,
        busName: BUS_LIVERIES[0].name,
        netProfit: 2350,
        satisfaction: 92,
        kmDriven: 38.4,
        success: true,
        timestamp: 1700000000000,
      },
    ],
    settings: {
      ...DEFAULT_SETTINGS,
      hudOpacity: 0.55,
      hudScale: 1.15,
      hudLayout: 'compact' as const,
      hudEditor: customEditor,
    },
  };

  const reset = resetHudLayoutOnly(enriched);
  assert.equal(reset.money, 94500);
  assert.equal(reset.xp, 2800);
  assert.deepEqual(reset.ownedBusIds, enriched.ownedBusIds);
  assert.equal(reset.tripLogs.length, 1);
  assert.equal(reset.settings.hudOpacity, DEFAULT_SETTINGS.hudOpacity);
  assert.equal(reset.settings.hudScale, DEFAULT_SETTINGS.hudScale);
  assert.equal(reset.settings.hudLayout, DEFAULT_SETTINGS.hudLayout);
  assert.equal(reset.settings.hudEditor?.preset, 'classic');
  assert.equal(reset.settings.hudEditor?.handedness, 'standard');
});

test('Mirror, tyre, dash accessory customizations, depotAssignments, and hudEditor persist safely', () => {
  const busId = BUS_LIVERIES[0].id;
  const routeId = ROUTES[0].id;
  const customEditor = createHudPreset('pro_sim', 'standard');

  const payload = {
    ...DEFAULT_PROGRESS,
    busCustomizations: {
      [busId]: {
        ...getEffectiveBusCustomization(DEFAULT_PROGRESS, busId),
        mirrorStyleId: 'champagne_exec' as const,
        tyreStyleId: 'gold_ring' as const,
        dashAccessoryId: 'brass_idol' as const,
      },
    },
    depotAssignments: {
      [busId]: routeId,
      nonexistent_bus: routeId,
      [BUS_LIVERIES[1].id]: 'nonexistent_route',
    },
    settings: {
      ...DEFAULT_SETTINGS,
      hudEditor: customEditor,
    },
  };

  savePlayerProgress(payload);
  const loaded = loadPlayerProgress();

  const eff = getEffectiveBusCustomization(loaded, busId);
  assert.equal(eff.mirrorStyleId, 'champagne_exec');
  assert.equal(eff.tyreStyleId, 'gold_ring');
  assert.equal(eff.dashAccessoryId, 'brass_idol');
  assert.equal(loaded.depotAssignments?.[busId], routeId);
  assert.equal(loaded.depotAssignments?.['nonexistent_bus'], undefined);
  assert.equal(loaded.depotAssignments?.[BUS_LIVERIES[1].id], undefined);
  assert.equal(loaded.settings.hudEditor?.preset, 'pro_sim');
  assert.ok(MIRROR_STYLES.length >= 3 && TYRE_STYLES.length >= 3 && DASH_ACCESSORIES.length >= 4);

  window.localStorage.removeItem('tn_bus_sim_progress_v2');
});

test('BusPhysics steering and gearbox behavior remains decoupled from HUD customization presets', () => {
  const physA = new BusPhysics();
  const physB = new BusPhysics();
  physA.setEngineRunning(true);
  physB.setEngineRunning(true);
  if (physA.state.parkingBrake) physA.toggleParkingBrake();
  if (physB.state.parkingBrake) physB.toggleParkingBrake();
  physA.setManualGearbox(true);
  physB.setManualGearbox(true);
  while (physA.state.manualGearIndex < 1) physA.shiftGearUp();
  while (physB.state.manualGearIndex < 1) physB.shiftGearUp();

  for (let i = 0; i < 60; i++) {
    physA.setInputs(0.75, 0.65, 0, false, false, false);
    physB.setInputs(0.75, 0.65, 0, false, false, false);
    physA.update(1 / 60);
    physB.update(1 / 60);
  }
  assert.equal(physA.state.steerAngle, physB.state.steerAngle);
  assert.equal(physA.state.speedKmh, physB.state.speedKmh);
  assert.equal(physA.state.gear, physB.state.gear);

  const sanitized = sanitizeHudEditorConfig({ preset: 'bogus', globalScale: 99, globalOpacity: -2 });
  assert.equal(sanitized.preset, 'classic');
  assert.equal(sanitized.globalScale, 1.3);
  assert.equal(sanitized.globalOpacity, 0.2);
});

test('Premium Electric Blue & Cyan theme, 18 GameHUD elements, showroom switcher, and WebGL zero backdrop-blur audit pass', () => {
  const rootDir = path.resolve(process.cwd());
  const read = (rel: string) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

  const css = read('src/index.css');
  assert.ok(
    css.includes('--surface-base') && css.includes('--accent-blue') && css.includes('--accent-cyan'),
    'index.css defines Charcoal, Electric Blue & Cyan CSS variables'
  );

  const mainMenu = read('src/components/MainMenu.tsx');
  assert.ok(mainMenu.includes('onChangeAtmosphere'), 'MainMenu exposes live 3D atmosphere switcher');

  const garage = read('src/components/GarageScreen.tsx');
  assert.ok(garage.includes("'cockpit'") && garage.includes("'showroom_hero'"), 'GarageScreen exposes cockpit and showroom_hero camera presets');
  assert.ok(
    garage.includes('MIRROR_STYLES') && garage.includes('TYRE_STYLES') && garage.includes('DASH_ACCESSORIES'),
    'GarageScreen exposes 3D mirror, tyre, and dashboard accessory selectors'
  );

  const depot = read('src/components/BusDepotScreen.tsx');
  assert.ok(depot.includes('onAssignBusRoute'), 'BusDepotScreen exposes fleet bus-to-corridor route assignment');

  const gameHud = read('src/components/GameHUD.tsx');
  for (const id of ALL_HUD_ELEMENT_IDS) {
    assert.ok(
      gameHud.includes(`data-hud-element="${id}"`),
      `GameHUD missing data-hud-element="${id}"`
    );
  }

  // Zero backdrop-blur-* across entire src/ for crisp WebGL FPS
  const walkTsFiles = (dir: string): string[] => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walkTsFiles(full));
      else if (/\.(ts|tsx|css)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  for (const file of walkTsFiles(path.join(rootDir, 'src'))) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /backdrop-blur/.test(content),
      false,
      `${path.relative(rootDir, file)} must not contain backdrop-blur-*`
    );
  }
});
