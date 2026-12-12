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
  WEATHER_PRESETS,
} from '../src/game/constants';
import {
  BUS_SHOP_SPECS,
  applySelectiveRepair,
  calculateSelectiveRepairCost,
  createDefaultVehicleCondition,
  loadPlayerProgress,
} from '../src/game/gameStore';
import { createDamageTextures, createSkyDomeTexture } from '../src/game/textures';

test('Thunderstorm weather preset, grip derating, sky dome texture, and audio rain intensity', () => {
  const stormPreset = WEATHER_PRESETS.find((w) => w.id === 'thunderstorm');
  assert.ok(stormPreset, 'WEATHER_PRESETS must include thunderstorm');
  assert.equal(stormPreset.rainIntensity, 1.0);
  assert.ok(stormPreset.gripFactor <= 0.6, `Expected slippery storm grip <= 0.6, got ${stormPreset.gripFactor}`);

  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.setWeather('rain');
  const rainGrip = physics.state.gripFactor;
  physics.setWeather('thunderstorm');
  assert.equal(physics.state.weather, 'thunderstorm');
  assert.ok(physics.state.gripFactor <= rainGrip, 'Thunderstorm grip is at least as slippery as rain');

  const stormSky = createSkyDomeTexture('night', 'thunderstorm');
  assert.ok(stormSky, 'createSkyDomeTexture constructs cleanly for thunderstorm');

  const dmgTex = createDamageTextures();
  assert.ok(dmgTex.sideWindowCrackTex, 'Damage texture bundle includes sideWindowCrackTex');

  busAudio.setMuted(false);
  busAudio.setStandbyPaused(false);
  busAudio.setWeather('thunderstorm');
  const audioInternal = busAudio as unknown as {
    currentWeather: string;
    rainGain: { gain: { value: number } } | null;
  };
  assert.equal(audioInternal.currentWeather, 'thunderstorm');
  assert.ok(audioInternal.rainGain !== null, 'Thunderstorm initializes rain ambient gain node');
  busAudio.setWeather('sunny');
});

test('All 12 fleet coaches expose realistic torqueNm and fuelCapacityLiters specs', () => {
  assert.equal(BUS_SHOP_SPECS.length, 12);
  for (const spec of BUS_SHOP_SPECS) {
    const isMini = spec.liveryId === 'tnstc_mini_bus';
    assert.ok(spec.torqueNm >= 400, `${spec.liveryId} torqueNm must be >= 400`);
    assert.ok(
      spec.fuelCapacityLiters >= (isMini ? 130 : 200),
      `${spec.liveryId} fuelCapacityLiters must be realistic`
    );
    assert.ok(spec.engineHp >= 140, `${spec.liveryId} engineHp must be >= 140`);
    assert.ok(spec.topSpeedKmh >= (isMini ? 65 : 70), `${spec.liveryId} topSpeedKmh must be realistic`);
  }
});

test('Localized side/corner crashes trigger window cracks, broken indicators, wheel damage, tyre pull, and selective repair resets them', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0); // heading = 0 -> +X is bus left, -X is bus right
  physics.toggleIgnition();

  // Left-side impact at 55 km/h
  physics.state.speedKmh = 55;
  const leftHit = physics.handleLocalizedCollision({
    targetType: 'traffic',
    targetLabel: 'Tipper Lorry',
    targetMassKg: 9500,
    hitWorldX: physics.state.x + 1.4,
    hitWorldZ: physics.state.z + 0.5,
    impulseFactor: 1.25,
  });
  assert.equal(leftHit.applied, true);
  assert.equal(physics.condition.zones.leftWindowCracked, true, 'Left side crash cracks passenger side window');
  assert.equal(physics.condition.zones.leftIndicatorBroken, true, 'Left side crash breaks left turn indicator');
  assert.ok(physics.condition.zones.wheelDamage > 0.2, 'Left side crash scuffs/bends wheel');

  // Clear cooldown and hit right side at 55 km/h
  for (let i = 0; i < 30; i++) physics.update(0.05);
  physics.state.speedKmh = 55;
  const rightHit = physics.handleLocalizedCollision({
    targetType: 'traffic',
    targetLabel: 'Tanker',
    targetMassKg: 9500,
    hitWorldX: physics.state.x - 1.4,
    hitWorldZ: physics.state.z + 0.5,
    impulseFactor: 1.25,
  });
  assert.equal(rightHit.applied, true);
  assert.equal(physics.condition.zones.rightWindowCracked, true, 'Right side crash cracks driver side window');
  assert.equal(physics.condition.zones.rightIndicatorBroken, true, 'Right side crash breaks right turn indicator');

  // Selective glass + light + tyre repairs charge > 0 and clear targeted zones
  assert.ok(calculateSelectiveRepairCost(physics.condition, 'windshield') > 0);
  assert.ok(calculateSelectiveRepairCost(physics.condition, 'headlights') > 0);
  assert.ok(calculateSelectiveRepairCost(physics.condition, 'tyres') > 0);

  const afterGlass = applySelectiveRepair(physics.condition, 'windshield');
  assert.equal(afterGlass.zones.leftWindowCracked, false);
  assert.equal(afterGlass.zones.rightWindowCracked, false);

  const afterLights = applySelectiveRepair(afterGlass, 'headlights');
  assert.equal(afterLights.zones.leftIndicatorBroken, false);
  assert.equal(afterLights.zones.rightIndicatorBroken, false);

  const afterAlignment = applySelectiveRepair(afterLights, 'tyres');
  assert.equal(afterAlignment.zones.wheelDamage, 0);

  // Tyre wear < 42% causes lateral pull even with zero steer input
  const wornBus = new BusPhysics();
  wornBus.reset(-14394.8, -9900, 0);
  wornBus.toggleIgnition();
  wornBus.condition.tyres = 30;
  wornBus.state.steeringPullSign = 1;
  wornBus.state.speedKmh = 48;
  wornBus.setInputs(0.6, 0, false);
  for (let i = 0; i < 20; i++) wornBus.update(0.05);
  assert.notEqual(
    Number(wornBus.state.heading.toFixed(4)),
    0,
    'Severely worn tyres (<42%) introduce noticeable lateral pull drift'
  );
});

test('360-degree Damage Inspection mode pauses driving physics and updates telemetry cleanly', () => {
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
    engine.setPaused(false);
    engine.setDamageInspectionMode(true, 'left');
    engine.adjustInspectionOrbit(0.25, -0.1, -1.0);
    const engInternal = engine as unknown as { update: (dt: number) => void; physics: BusPhysics };
    const startX = engInternal.physics.state.x;
    engInternal.physics.state.speedKmh = 45;
    engInternal.update(0.05);

    assert.equal(telBox.latest?.damageInspectionMode, true, 'Telemetry reports damageInspectionMode=true');
    assert.equal(engInternal.physics.state.x, startX, 'Physics position freezes while inspecting bus');

    engine.setDamageInspectionMode(false);
    engInternal.update(0.05);
    assert.equal(telBox.latest?.damageInspectionMode, false, 'Telemetry reports damageInspectionMode=false after exit');
  } finally {
    engine.dispose();
  }
});

test('Legacy saves migrate cleanly with new VehicleDamageZones fields without losing player progress', () => {
  storage.clear();
  const baseCond = createDefaultVehicleCondition(72);
  const legacyProgress = {
    driverName: 'Selvam',
    money: 45200,
    xp: 1200,
    vehicleCondition: {
      ...baseCond,
      zones: {
        windshieldCracks: 1,
        bumperFrontDent: 0.4,
      },
    },
  };
  storage.setItem('tn_bus_sim_progress_v2', JSON.stringify(legacyProgress));
  const migrated = loadPlayerProgress();
  assert.equal(migrated.money, 45200);
  assert.equal(migrated.vehicleCondition?.zones.windshieldCracks, 1);
  assert.equal(migrated.vehicleCondition?.zones.leftWindowCracked, false);
  assert.equal(migrated.vehicleCondition?.zones.rightWindowCracked, false);
  assert.equal(migrated.vehicleCondition?.zones.leftIndicatorBroken, false);
  assert.equal(migrated.vehicleCondition?.zones.rightIndicatorBroken, false);
  assert.equal(typeof migrated.vehicleCondition?.zones.wheelDamage, 'number');
});
