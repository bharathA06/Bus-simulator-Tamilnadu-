import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

const { storage } = installDomShim();

import { BUS_LIVERIES, ROUTES } from '../src/game/constants';
import { BusPhysics } from '../src/game/busPhysics';
import { CanvasEngine } from '../src/game/canvasEngine';
import { createCoimbatoreBus } from '../src/game/proceduralModels';
import {
  DEFAULT_PROGRESS,
  hasStoredPrimaryProgress,
  loadPlayerProgress,
  savePlayerProgress,
} from '../src/game/gameStore';
import { PROGRESS_BACKUP_KEY } from '../src/game/storageManager';

test('RHD 3D headlight, taillight, beam, and collision zones share consistent +X left / -X right symmetry', () => {
  const built = createCoimbatoreBus(BUS_LIVERIES[0]);
  assert.ok(built.leftHeadlight.position.x > 0, 'Left SpotLight must be on +X kerb side');
  assert.ok(built.rightHeadlight.position.x < 0, 'Right SpotLight must be on -X driver side');

  const physics = new BusPhysics();
  physics.reset(0, 0, 0);
  physics.state.speedKmh = 42;

  // Front-left impact (+X, +Z) must break LEFT headlight/indicator, not right
  const frontLeftOutcome = physics.handleLocalizedCollision({
    targetType: 'car',
    targetMassKg: 1800,
    hitWorldX: 1.05,
    hitWorldZ: 4.8,
    impulseFactor: 1.1,
  });
  assert.equal(frontLeftOutcome.applied, true);
  assert.equal(physics.condition.zones.leftHeadlightBroken, true, 'Front-left impact breaks left headlight');
  assert.equal(physics.condition.zones.leftIndicatorBroken, true, 'Front-left impact breaks left indicator');
  assert.equal(physics.condition.zones.rightHeadlightBroken, false, 'Front-left impact must not break right headlight');

  // Advance past collision cooldown & test rear-right impact (-X, -Z)
  for (let i = 0; i < 12; i++) physics.update(0.05);
  physics.state.speedKmh = -30;
  const rearRightOutcome = physics.handleLocalizedCollision({
    targetType: 'wall',
    targetMassKg: 4500,
    hitWorldX: physics.state.x - 1.0,
    hitWorldZ: physics.state.z - 4.8,
    impulseFactor: 1.0,
  });
  assert.equal(rearRightOutcome.applied, true);
  assert.equal(physics.condition.zones.rightTaillightBroken, true, 'Rear-right impact breaks right taillight');
  assert.equal(physics.condition.zones.leftTaillightBroken, false, 'Rear-right impact must not break left taillight');
});

test('Service air brake pedal (Space) stays distinct from handbrake while decelerating & consuming air', () => {
  const physics = new BusPhysics();
  physics.reset(-14394.8, -9900, 0);
  physics.toggleIgnition();
  physics.state.speedKmh = 48;
  const initialAir = physics.state.airPressurePrimary;

  physics.setInputs(0, 0, true);
  assert.equal(physics.state.serviceBrakePedal, 1);
  assert.equal(physics.state.handbrake, false, 'Service brake must not silently engage handbrake');

  physics.update(0.05);
  assert.ok(physics.state.speedKmh < 48, 'Service air brake slows bus');
  assert.ok(physics.state.airPressurePrimary < initialAir, 'Initial air brake bite consumes reservoir air');

  physics.setInputs(0, 0, false, undefined, false, true);
  assert.equal(physics.state.handbrake, true, 'Explicit handbrake override engages handbrake');
});

test('Save/Load automatically recovers from backup snapshot when primary localStorage is corrupted or evicted', () => {
  storage.clear();
  const saved = {
    ...DEFAULT_PROGRESS,
    driverName: 'Karthik TNSTC',
    money: 2450,
    xp: 680,
    completedRoutesCount: 4,
  };
  savePlayerProgress(saved);
  assert.equal(hasStoredPrimaryProgress(), true);

  // Corrupt primary save key -> must recover seamlessly from backup snapshot
  storage.setItem('tn_bus_sim_progress_v2', '{corrupt-json');
  assert.equal(hasStoredPrimaryProgress(), false);

  const recovered = loadPlayerProgress();
  assert.equal(recovered.driverName, 'Karthik TNSTC');
  assert.equal(recovered.money, 2450);
  assert.equal(recovered.xp, 680);
  assert.equal(recovered.completedRoutesCount, 4);

  // Remove primary save completely while backup remains -> still recovers
  storage.removeItem('tn_bus_sim_progress_v2');
  assert.ok(storage.getItem(PROGRESS_BACKUP_KEY));
  const recoveredAfterEvict = loadPlayerProgress();
  assert.equal(recoveredAfterEvict.driverName, 'Karthik TNSTC');
  assert.equal(recoveredAfterEvict.money, 2450);
  storage.clear();
});

test('Direct-paid roadside quick repair does not double-charge trip expenses in CanvasEngine', () => {
  const container = document.createElement('div') as unknown as HTMLDivElement;
  let lastTelemetry: Record<string, unknown> | undefined;
  const engine = new CanvasEngine(
    container,
    ROUTES[0].id,
    BUS_LIVERIES[0].id,
    (t) => {
      lastTelemetry = t as unknown as Record<string, unknown>;
    },
    () => {}
  );

  try {
    engine.setPaused(false);
    engine.setRoute(ROUTES[0]);
    engine.setCondition(45, 30);

    // Direct-paid repair (used by AccidentReportModal when progress.money is deducted immediately)
    const directCost = engine.repairServiceRoadside('quick_repair', false);
    assert.ok(directCost > 0, 'Damaged bus quick repair returns non-zero cost');

    const internal = engine as unknown as { update: (dt: number) => void };
    for (let i = 0; i < 4; i++) internal.update(0.05);

    assert.equal(lastTelemetry?.fuelSpentTrip, 0, 'Direct-paid repair must NOT inflate fuelSpentTrip');

    // Now test in-trip repair tracked at route end
    engine.setCondition(45, 30);
    const trackedCost = engine.repairServiceRoadside('quick_repair', true);
    assert.ok(trackedCost > 0);
    for (let i = 0; i < 4; i++) internal.update(0.05);
    assert.equal(lastTelemetry?.fuelSpentTrip, trackedCost, 'Deferred trip repair records into fuelSpentTrip once');
  } finally {
    engine.dispose();
  }
});

test('CanvasEngine electrical lights, indicators, reverse lamp, boarding & disposal operate cleanly', () => {
  const container = document.createElement('div') as unknown as HTMLDivElement;
  let lastTelemetry: Record<string, unknown> | undefined;
  const engine = new CanvasEngine(
    container,
    ROUTES[0].id,
    BUS_LIVERIES[0].id,
    (t) => {
      lastTelemetry = t as unknown as Record<string, unknown>;
    },
    () => {}
  );

  try {
    engine.setPaused(false);
    engine.setRoute(ROUTES[0]);
    engine.toggleIgnition();
    engine.toggleHeadlights();
    engine.toggleHighBeam();
    engine.toggleLeftIndicator();
    engine.toggleDoors(); // Stopped at Route 0 Stop 0 -> opens doors & initiates boarding

    const internal = engine as unknown as { update: (dt: number) => void; render: () => void };
    for (let i = 0; i < 12; i++) {
      internal.update(0.05);
      internal.render();
    }

    assert.equal(lastTelemetry?.engineRunning, true);
    assert.equal(lastTelemetry?.headlightsOn, true);
    assert.equal(lastTelemetry?.highBeam, true);
    assert.equal(lastTelemetry?.leftIndicator, true);
    assert.equal(lastTelemetry?.doorsOpen, true);
  } finally {
    engine.dispose();
  }

  // Verify no Coimbatore Bus Simulator comment remnants in src/game/textures.ts
  const texturesText = fs.readFileSync(path.resolve(process.cwd(), 'src/game/textures.ts'), 'utf8');
  assert.equal(/Coimbatore Bus Simulator/i.test(texturesText), false);
});
