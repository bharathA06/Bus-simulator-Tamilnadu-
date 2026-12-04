import test from 'node:test';
import assert from 'node:assert/strict';
import { installDomShim } from './setupDomShim';

const { storage } = installDomShim();

import { busAudio } from '../src/audio/busAudio';
import { BusPhysics } from '../src/game/busPhysics';
import { CanvasEngine } from '../src/game/canvasEngine';
import {
  BUS_LIVERIES,
  ROUTES,
  TIME_OF_DAY_PRESETS,
  getRoadSurfaceAt,
} from '../src/game/constants';
import {
  DEFAULT_SETTINGS,
  REALISM_PRESET_CONFIGS,
  getEffectiveRealism,
  loadPlayerProgress,
  savePlayerProgress,
} from '../src/game/gameStore';
import {
  backupProgressSnapshotSync,
  restoreProgressBackup,
} from '../src/game/storageManager';
import { createSkyDomeTexture } from '../src/game/textures';

test('Non-destructive save migration and backup/restore preserve player fleet, cash, and XP', async () => {
  storage.clear();
  const legacySave = {
    driverName: 'Kovai Karthik',
    companyName: 'Kongu Express',
    money: 12850,
    xp: 940,
    ownedBusIds: ['tnstc_ordinary', 'setc_ultra_deluxe'],
    selectedBusId: 'setc_ultra_deluxe',
    settings: {
      masterVolume: 72,
      defaultCamera: 1,
    },
  };
  storage.setItem('tn_bus_sim_progress_v2', JSON.stringify(legacySave));

  const migrated = loadPlayerProgress();
  assert.equal(migrated.money, 12850, 'Money must be preserved during migration');
  assert.equal(migrated.xp, 940, 'XP must be preserved during migration');
  assert.deepEqual(migrated.ownedBusIds, ['tnstc_ordinary', 'setc_ultra_deluxe']);
  assert.equal(migrated.selectedBusId, 'setc_ultra_deluxe');
  assert.equal(migrated.settings.masterVolume, 72);
  assert.ok(migrated.settings.realismPreset, 'Migration populates realismPreset');
  assert.ok(migrated.settings.realism, 'Migration populates realism config');

  // Backup snapshot sync + restore roundtrip
  savePlayerProgress(migrated);
  const ok = backupProgressSnapshotSync(migrated, 3);
  assert.equal(ok, true, 'Sync backup should succeed');
  const restored = await restoreProgressBackup();
  assert.ok(restored && restored.progress, 'Backup snapshot should restore cleanly');
  assert.equal(restored.progress.money, 12850);
  assert.equal(restored.progress.selectedBusId, 'setc_ultra_deluxe');
});

test('REALISM_PRESET_CONFIGS and getEffectiveRealism resolve arcade, standard, simulation, and custom overrides', () => {
  const arcade = getEffectiveRealism({ ...DEFAULT_SETTINGS, realismPreset: 'arcade', realism: undefined });
  assert.equal(arcade.preset, 'arcade');
  assert.equal(arcade.config.stallSimulation, false);
  assert.equal(arcade.config.brakeFadeEnabled, false);
  assert.equal(arcade.config.roadSurfacePhysics, false);
  assert.equal(arcade.config.fuelBurnRate, 'low');

  const standard = getEffectiveRealism({ ...DEFAULT_SETTINGS, realismPreset: 'standard', realism: undefined });
  assert.equal(standard.preset, 'standard');
  assert.equal(standard.config.stallSimulation, false);
  assert.equal(standard.config.brakeFadeEnabled, true);
  assert.equal(standard.config.roadSurfacePhysics, true);

  const sim = getEffectiveRealism({ ...DEFAULT_SETTINGS, realismPreset: 'simulation', realism: undefined });
  assert.equal(sim.preset, 'simulation');
  assert.equal(sim.config.stallSimulation, true);
  assert.equal(sim.config.fuelBurnRate, 'realistic');
  assert.equal(sim.config.damageMultiplier, 'realistic');
  assert.equal(sim.config.weatherFrequency, 'frequent');

  const customOverride = getEffectiveRealism({
    ...DEFAULT_SETTINGS,
    realismPreset: 'standard',
    realism: {
      ...REALISM_PRESET_CONFIGS.standard,
      stallSimulation: true,
      soundQuality: 'standard',
    },
  });
  assert.equal(customOverride.config.stallSimulation, true);
  assert.equal(customOverride.config.soundQuality, 'standard');
});

test('getRoadSurfaceAt classifies NH highway asphalt, construction gravel, and Ooty ghat surfaces', () => {
  const highway = getRoadSurfaceAt(-14394.8, -9900);
  assert.equal(highway.type, 'smooth_asphalt');
  assert.equal(highway.gripMult, 1.0);

  const constructionGravel = getRoadSurfaceAt(-7200, -15600);
  assert.equal(constructionGravel.type, 'gravel');
  assert.ok(constructionGravel.gripMult < 0.85, 'Construction gravel reduces grip');

  const offroadGravel = getRoadSurfaceAt(500, 500);
  assert.equal(offroadGravel.type, 'gravel');

  const ootyGhat = getRoadSurfaceAt(-21900, -21900);
  assert.equal(ootyGhat.type, 'ghat_hill');
  assert.ok(ootyGhat.gripMult < 1.0);
});

test('Brake thermal heating & brake fade engage when brakeFadeEnabled is true and stay disabled in arcade', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.applyRealismConfig(REALISM_PRESET_CONFIGS.simulation);

  // Sustain heavy high-speed braking bursts to heat drums above 260°C
  for (let cycle = 0; cycle < 18; cycle++) {
    physics.state.speedKmh = 78;
    physics.setInputs(0, 0, 1.0);
    for (let step = 0; step < 12; step++) {
      physics.update(0.08);
    }
  }
  assert.ok(
    physics.state.brakeTempC > 260,
    `Expected brake temp > 260°C after sustained braking, got ${physics.state.brakeTempC}`
  );
  assert.ok(
    physics.state.brakeFadeFactor < 1.0,
    `Expected brake fade factor < 1.0 when hot, got ${physics.state.brakeFadeFactor}`
  );

  // Arcade preset disables brake fade even when drums are hot
  physics.applyRealismConfig(REALISM_PRESET_CONFIGS.arcade);
  physics.update(0.05);
  assert.equal(physics.state.brakeFadeFactor, 1.0, 'Arcade mode must disable brake fade');
});

test('Manual clutch stall simulation stalls engine in high gear with no clutch when enabled', () => {
  const simPhysics = new BusPhysics();
  simPhysics.reset(-14394.8, -9900, 0);
  simPhysics.toggleIgnition();
  simPhysics.setManualGearbox(true);
  simPhysics.applyRealismConfig(REALISM_PRESET_CONFIGS.simulation);

  // Shift directly into 4th gear at 0 km/h with no throttle and no clutch -> should stall
  simPhysics.state.manualGearIndex = 4;
  simPhysics.state.gear = '4';
  simPhysics.setInputs(0, 0, false, false, false);
  for (let i = 0; i < 20; i++) {
    simPhysics.update(0.05);
  }
  assert.equal(simPhysics.state.isStalled, true, 'Engine must stall in high gear at standstill with no clutch');
  assert.equal(simPhysics.state.engineRunning, false, 'Stalled engine must stop running');

  // Re-cranking clears isStalled
  simPhysics.toggleIgnition();
  assert.equal(simPhysics.state.isStalled, false);
  assert.equal(simPhysics.state.engineRunning, true);

  // Standard preset keeps stallSimulation off
  const stdPhysics = new BusPhysics();
  stdPhysics.reset(-14394.8, -9900, 0);
  stdPhysics.toggleIgnition();
  stdPhysics.setManualGearbox(true);
  stdPhysics.applyRealismConfig(REALISM_PRESET_CONFIGS.standard);
  stdPhysics.state.manualGearIndex = 4;
  stdPhysics.state.gear = '4';
  stdPhysics.setInputs(0, 0, false, false, false);
  for (let i = 0; i < 20; i++) {
    stdPhysics.update(0.05);
  }
  assert.equal(stdPhysics.state.isStalled, false);
  assert.equal(stdPhysics.state.engineRunning, true);
});

test('6-phase time of day presets, sky textures, mirror peek, and audio quality gating work cleanly', () => {
  assert.equal(TIME_OF_DAY_PRESETS.length, 6);
  const expectedIds = ['sunrise', 'day', 'afternoon', 'sunset', 'night', 'midnight'];
  assert.deepEqual(
    TIME_OF_DAY_PRESETS.map((p) => p.id),
    expectedIds
  );

  for (const tid of ['sunrise', 'afternoon', 'midnight'] as const) {
    const tex = createSkyDomeTexture(tid, 'sunny');
    assert.ok(tex, `Sky dome texture constructs cleanly for ${tid}`);
  }

  // Audio quality + surface acoustics + standby pause mute check
  busAudio.setSoundQuality('enhanced');
  busAudio.setMuted(false);
  busAudio.setStandbyPaused(false);
  busAudio.startEngine();
  busAudio.updateSurfaceAcoustics('gravel', 55);
  const audioInternal = busAudio as unknown as {
    surfaceGain: { gain: { value: number } } | null;
  };
  assert.ok(audioInternal.surfaceGain && audioInternal.surfaceGain.gain.value > 0, 'Surface rumble active on gravel');
  busAudio.setStandbyPaused(true);
  assert.equal(audioInternal.surfaceGain?.gain.value, 0, 'Surface gain silenced on standby pause');
  busAudio.setStandbyPaused(false);

  // CanvasEngine mirror peek and realism telemetry fields
  const container = document.createElement('div') as unknown as HTMLDivElement;
  const telBox: { latest?: Record<string, unknown> } = {};
  const engine = new CanvasEngine(
    container,
    ROUTES[0].id,
    BUS_LIVERIES[0].id,
    (t) => {
      telBox.latest = t as unknown as Record<string, unknown>;
    },
    () => {}
  );
  try {
    engine.peekMirrorCamera('left');
    engine.setPaused(false);
    const engInternal = engine as unknown as { update: (dt: number) => void };
    for (let i = 0; i < 4; i++) engInternal.update(0.05);
    assert.ok(telBox.latest !== undefined);
    assert.equal(telBox.latest.mirrorPeek, 'left');
    assert.equal(typeof telBox.latest.brakeTempC, 'number');
    assert.equal(typeof telBox.latest.brakeFadeFactor, 'number');
    assert.equal(typeof telBox.latest.surfaceLabel, 'string');
    engine.peekMirrorCamera(null);
    for (let i = 0; i < 4; i++) engInternal.update(0.05);
    assert.equal(telBox.latest.mirrorPeek, null);
  } finally {
    engine.dispose();
  }
});
