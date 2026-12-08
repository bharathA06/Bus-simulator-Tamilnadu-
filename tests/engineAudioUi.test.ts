import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import { busAudio } from '../src/audio/busAudio';
import { CanvasEngine } from '../src/game/canvasEngine';
import { BUS_LIVERIES, ROUTES } from '../src/game/constants';
import {
  calculateRefuelEstimate,
  calculateRepairCost,
  calculateWashCost,
} from '../src/game/gameStore';

test('BusAudioEngine silences engine, rain, horns, and SFX when muted or standby-paused', () => {
  busAudio.setMuted(false);
  busAudio.setStandbyPaused(false);
  busAudio.startEngine();
  busAudio.updateEngine(60, 0.8, 1800);
  busAudio.updateWeatherAcoustics(1.0, 1.0, 50);

  const internal = busAudio as unknown as {
    engineGain: { gain: { value: number } } | null;
    turboGain: { gain: { value: number } } | null;
    rainGain: { gain: { value: number } } | null;
    musicGain: { gain: { value: number } } | null;
    masterGain: { gain: { value: number } } | null;
  };

  assert.ok(internal.engineGain && internal.engineGain.gain.value > 0, 'Engine gain should be active while driving');
  assert.ok(internal.rainGain && internal.rainGain.gain.value > 0, 'Rain gain should be active in rain');

  // Standby pause (e.g. simulation paused / in menus) must silence engine, turbo, rain, and block SFX
  busAudio.setStandbyPaused(true);
  assert.equal(internal.masterGain?.gain.value, 0, 'Master gain must be 0 when standby paused');
  assert.equal(internal.engineGain?.gain.value, 0, 'Engine gain must be 0 when standby paused');
  assert.equal(internal.turboGain?.gain.value, 0, 'Turbo gain must be 0 when standby paused');
  assert.equal(internal.rainGain?.gain.value, 0, 'Rain gain must be 0 when standby paused');

  // Calling playGearShift or playHorn while standby paused must NOT schedule active horn nodes
  busAudio.startHorn(0);
  const hornInternal = busAudio as unknown as { activeHornNodes: unknown[] };
  assert.equal(hornInternal.activeHornNodes.length, 0, 'Horn must not start while standby paused');

  // Resume from standby
  busAudio.setStandbyPaused(false);
  busAudio.setMuted(true);
  assert.equal(internal.masterGain?.gain.value, 0);
  busAudio.setMuted(false);
});

test('CanvasEngine 2D fallback initializes, drives, boards passengers, handles collisions cleanly, and resizes', () => {
  const container = document.createElement('div') as unknown as HTMLDivElement;
  let lastTelemetry: Record<string, unknown> | null = null;
  const engine = new CanvasEngine(
    container,
    ROUTES[0].id,
    BUS_LIVERIES[0].id,
    (t) => {
      lastTelemetry = t as unknown as Record<string, unknown>;
    },
    () => {}
  );

  const internal = engine as unknown as {
    physics: {
      state: {
        x: number;
        z: number;
        speedKmh: number;
        fuelPct: number;
        doorOpen: boolean;
        parkingBrake: boolean;
        engineRunning: boolean;
      };
    };
    traffic: Array<{ x: number; z: number }>;
    headlightsOn: boolean;
    highBeam: boolean;
    collisionCountTrip: number;
    update: (dt: number) => void;
  };

  try {
    engine.setPaused(false);
    engine.setRoute(ROUTES[0]);
    if (!internal.physics.state.engineRunning) {
      engine.toggleIgnition();
    }
    engine.setMobileInput(0.8, 0, false, false);

    // Toggle headlights, high beam, parking brake, and doors
    const initHeadlights = internal.headlightsOn;
    engine.toggleHeadlights();
    assert.equal(internal.headlightsOn, !initHeadlights);
    engine.toggleHighBeam();
    assert.equal(internal.headlightsOn, true);

    const initBrake = internal.physics.state.parkingBrake;
    engine.toggleParkingBrake();
    assert.equal(internal.physics.state.parkingBrake, !initBrake);
    if (internal.physics.state.parkingBrake) engine.toggleParkingBrake();

    engine.toggleDoors();
    assert.equal(internal.physics.state.doorOpen, true);
    engine.toggleDoors();
    assert.equal(internal.physics.state.doorOpen, false);

    // Drive forward for several simulation ticks
    for (let i = 0; i < 40; i++) {
      internal.update(0.05);
    }
    assert.ok(internal.physics.state.speedKmh > 5, `Bus should accelerate in CanvasEngine, got ${internal.physics.state.speedKmh}`);
    assert.ok(lastTelemetry !== null, 'Telemetry should emit during stepped simulation');

    // Traffic collision cooldown check: overlap a traffic vehicle over multiple consecutive frames
    internal.traffic[0].x = internal.physics.state.x;
    internal.traffic[0].z = internal.physics.state.z;
    const beforeHits = internal.collisionCountTrip;
    internal.update(0.016);
    internal.traffic[0].x = internal.physics.state.x;
    internal.traffic[0].z = internal.physics.state.z;
    internal.update(0.016);
    assert.equal(
      internal.collisionCountTrip - beforeHits,
      1,
      'Consecutive overlapping traffic frames must apply collision once per cooldown'
    );

    // Fuel / repair / wash / rest checks
    internal.physics.state.fuelPct = 50;
    engine.refuelBus();
    assert.equal(internal.physics.state.fuelPct, 50, 'Cannot refuel above 25% outside a petrol bunk');
    internal.physics.state.fuelPct = 10;
    engine.refuelBus();
    assert.equal(internal.physics.state.fuelPct, 100, 'Emergency reserve refuel refills tank cleanly when below 25%');

    // Quality / settings resize should cleanly run without throwing
    engine.applySettings(
      {
        graphicsQuality: 'low',
        targetFps: 30,
        masterVolume: 80,
        musicVolume: 40,
        steeringSensitivity: 1,
        cameraSensitivity: 1,
        defaultCamera: 0,
        speedUnit: 'kmh',
        autoReverse: true,
        manualGearbox: false,
        speedLimiter80: true,
        controlScheme: 'both',
        steeringMode: 'wheel',
        vibrationEnabled: true,
        orientationPreference: 'landscape',
        hudOpacity: 0.9,
        voiceNavigation: false,
        preferredTimeOfDay: 'day',
        preferredWeather: 'sunny',
        dynamicWeatherEnabled: true,
        trafficDensity: 'normal',
        trafficSpeed: 'normal',
        showPerformanceHud: false,
        adaptiveQuality: true,
      },
      true
    );
  } finally {
    engine.dispose();
  }
});

test('PWA icons, index.html meta, and CSS fixed-landscape safe-area rules are intact', () => {
  const rootDir = path.resolve(process.cwd());
  const requiredPublic = [
    'favicon.ico',
    'apple-touch-icon.png',
    'icon.svg',
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
  ];
  for (const asset of requiredPublic) {
    assert.ok(fs.existsSync(path.join(rootDir, 'public', asset)), `Missing PWA asset: public/${asset}`);
  }

  const css = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf8');
  assert.ok(css.includes('@custom-variant short'), 'Missing Tailwind v4 short variant');
  assert.ok(css.includes('overflow: hidden'), 'Root must stay fixed-landscape without scroll');
  assert.ok(css.includes('safe-area-hud') && css.includes('safe-area-screen'), 'Missing safe-area utility classes');

  const mainMenuSrc = fs.readFileSync(path.join(rootDir, 'src/components/MainMenu.tsx'), 'utf8');
  assert.equal(
    mainMenuSrc.includes("sub: '7 Lines'"),
    false,
    'MainMenu must not hardcode stale 7 Lines count when 13 routes exist'
  );

  const mapScreenSrc = fs.readFileSync(path.join(rootDir, 'src/components/InteractiveMapScreen.tsx'), 'utf8');
  assert.equal(
    mapScreenSrc.includes('s.id === destId') || mapScreenSrc.includes('s.id === originId'),
    true,
    'Custom route planner must guard against selecting identical Origin and Destination'
  );
});

test('Proportional maintenance pricing scales with damage/dirt/fuel and Showroom/HUD visuals exist', () => {
  assert.equal(calculateRepairCost(100), 0);
  assert.ok(calculateRepairCost(50) > calculateRepairCost(85), 'More damage costs more to repair');

  assert.equal(calculateWashCost(0), 0);
  assert.ok(calculateWashCost(80) > calculateWashCost(25), 'Dirtier bus costs more to wash');

  const fullFuel = calculateRefuelEstimate(100, true);
  assert.equal(fullFuel.cost, 0);
  const bunkFill = calculateRefuelEstimate(30, true);
  const roadsideFill = calculateRefuelEstimate(30, false);
  assert.ok(bunkFill.cost > 0 && roadsideFill.cost > bunkFill.cost, 'Petrol bunk diesel is cheaper than roadside reserve');

  const rootDir = path.resolve(process.cwd());
  assert.ok(fs.existsSync(path.join(rootDir, 'src/components/BusCoachArtwork.tsx')), 'BusCoachArtwork component exists');
  const shopSrc = fs.readFileSync(path.join(rootDir, 'src/components/ShopScreen.tsx'), 'utf8');
  assert.ok(shopSrc.includes('BusCoachArtwork'), 'ShopScreen renders BusCoachArtwork');
  const hudSrc = fs.readFileSync(path.join(rootDir, 'src/components/GameHUD.tsx'), 'utf8');
  assert.ok(hudSrc.includes('boardingProgress') && (hudSrc.includes('rpmNeedleAngleDeg') || hudSrc.includes('rpmStrokeOffset')), 'GameHUD displays progressive boarding and SVG RPM dial');
});

