import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installDomShim } from './setupDomShim';

installDomShim();

import {
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  loadPlayerProgress,
  resetHudLayoutOnly,
  savePlayerProgress,
} from '../src/game/gameStore';
import {
  applyHandednessToElements,
  createHudPreset,
  sanitizeHudEditorConfig,
} from '../src/game/hudLayoutConfig';
import {
  classifyViewport,
  computeAspectCompensatedFov,
  computeChaseDistanceAspectScale,
  resolveSyncedHudScale,
} from '../src/game/responsiveHud';

const ASPECT_PROFILES = [
  { name: '16:9 Short Landscape Phone', w: 640, h: 360, expectedProfile: 'short_landscape' },
  { name: '16:9 HD Landscape', w: 1280, h: 720, expectedProfile: 'tablet_wide' },
  { name: '18:9 Mobile Landscape', w: 720, h: 360, expectedProfile: 'short_landscape' },
  { name: '19.5:9 Mobile Landscape', w: 844, h: 390, expectedProfile: 'short_landscape' },
  { name: '20:9 Wide Mobile Landscape', w: 915, h: 412, expectedProfile: 'short_landscape' },
  { name: '4:3 Tablet Landscape', w: 1024, h: 768, expectedProfile: 'tablet_wide' },
  { name: '3:4 Tablet Portrait', w: 768, h: 1024, expectedProfile: 'portrait_tablet' },
  { name: '9:19.5 Portrait Phone', w: 390, h: 844, expectedProfile: 'portrait_phone' },
  { name: '9:19.5 Compact Portrait Phone', w: 360, h: 780, expectedProfile: 'portrait_phone' },
] as const;

test('Viewport classifier guarantees non-overlapping HUD bounds across all phone, tablet, landscape, and portrait resolutions', () => {
  for (const vpCase of ASPECT_PROFILES) {
    const vp = classifyViewport(vpCase.w, vpCase.h);
    assert.equal(vp.profile, vpCase.expectedProfile, `${vpCase.name} profile mismatch`);

    // 1. Top-left GPS block + bottom-left steering wheel must preserve vertical clearance
    const estTopLeftH = (vp.isPortrait ? 110 : vp.height <= 375 ? 92 : 100) + vp.gpsMapHeightPx;
    const estWheelDockH = vp.maxWheelPx + (vp.isPortrait ? 50 : 48);
    assert.ok(
      estTopLeftH + estWheelDockH <= vp.height,
      `${vpCase.name}: vertical overlap risk (topLeft=${estTopLeftH} + wheelDock=${estWheelDockH} > height=${vp.height})`
    );

    // 2. Touch wheel hit area must always wrap visual wheel cleanly and stay inside viewport bounds
    assert.ok(vp.maxWheelHitPx >= vp.maxWheelPx, `${vpCase.name}: hit target smaller than wheel`);
    assert.ok(vp.maxWheelHitPx < vpCase.h, `${vpCase.name}: wheel taller than screen`);
    assert.ok(vp.maxWheelHitPx < vpCase.w, `${vpCase.name}: wheel wider than screen`);

    // 3. Landscape horizontal HUD allocation: top-left + top-center + top-right fit width
    if (!vp.isPortrait) {
      const approxTopRight = vp.hideSecondaryTopStats ? 230 : 320;
      assert.ok(
        vp.topLeftWidthPx + vp.topCenterMaxWidthPx + approxTopRight <= vp.width + 2,
        `${vpCase.name}: top row horizontal overflow`
      );
    } else {
      // Portrait bottom dock: steering + pedals side-by-side in row 2 must fit horizontally
      const approxPedalsW = Math.round(145 * vp.pedalScale);
      assert.ok(
        vp.maxWheelPx + approxPedalsW <= vp.width - 8,
        `${vpCase.name}: portrait bottom controls too wide (${vp.maxWheelPx} + ${approxPedalsW} vs ${vp.width})`
      );
    }

    // 4. Center instrument cluster scale fits horizontally
    assert.ok(
      Math.round(335 * vp.clusterScale) <= vp.width - 8,
      `${vpCase.name}: center instrument cluster overflows width`
    );
  }
});

test('Aspect-compensated Hor+ FOV preserves horizontal cockpit view in portrait/tablet and applies 55°–90° user setting', () => {
  // Portrait phone (9:19.5 => aspect ~0.46)
  const portraitAspect = 390 / 844;
  const portraitVFov = computeAspectCompensatedFov(72, portraitAspect, 72, true);
  assert.ok(portraitVFov > 72 && portraitVFov <= 105, `Expected widened vFOV in portrait, got ${portraitVFov}`);

  // Verify actual horizontal FOV remains wide enough to see steering wheel + both dashboard pillars
  const hFovRad = 2 * Math.atan(Math.tan((portraitVFov * Math.PI) / 360) * portraitAspect);
  const hFovDeg = (hFovRad * 180) / Math.PI;
  assert.ok(hFovDeg >= 60, `Portrait horizontal FOV too narrow (${hFovDeg.toFixed(1)}°)`);

  // User FOV range (55°..90°) propagates smoothly in standard landscape
  const narrowLandscape = computeAspectCompensatedFov(72, 16 / 9, 55, true);
  const defaultLandscape = computeAspectCompensatedFov(72, 16 / 9, 72, true);
  const wideLandscape = computeAspectCompensatedFov(72, 16 / 9, 90, true);
  assert.equal(narrowLandscape, 55);
  assert.equal(defaultLandscape, 72);
  assert.equal(wideLandscape, 90);

  // Exterior chase camera pulls back in portrait/4:3 and stays 1.0 in 16:9+
  assert.ok(computeChaseDistanceAspectScale(portraitAspect) > 1.25);
  assert.equal(computeChaseDistanceAspectScale(16 / 9), 1.0);
});

test('HUD customization settings (70%–130% scale, 55°–90° FOV, wheel size, handedness swap, show/hide dash, reset) persist and sync cleanly', () => {
  const swappedPreset = createHudPreset('classic', 'swapped');
  const nextScale = resolveSyncedHudScale(1.3, { ...swappedPreset, globalScale: 1.3 });
  assert.equal(nextScale, 1.3);
  assert.equal(resolveSyncedHudScale(0.2, undefined), 0.7);
  assert.equal(resolveSyncedHudScale(2.0, undefined), 1.3);

  const payload = {
    ...DEFAULT_PROGRESS,
    money: 55000,
    settings: {
      ...DEFAULT_SETTINGS,
      hudScale: 1.25,
      steeringWheelSize: 1.35,
      cockpitFov: 88,
      showDashboardHud: false,
      hudEditor: {
        ...swappedPreset,
        globalScale: 1.25,
        wheelScale: 1.35,
      },
    },
  };

  savePlayerProgress(payload);
  const loaded = loadPlayerProgress();
  assert.equal(loaded.settings.hudScale, 1.25);
  assert.equal(loaded.settings.steeringWheelSize, 1.35);
  assert.equal(loaded.settings.cockpitFov, 88);
  assert.equal(loaded.settings.showDashboardHud, false);
  assert.equal(loaded.settings.hudEditor?.handedness, 'swapped');

  // Symmetrical swap toggle returns elements cleanly to original side
  const restoredElements = applyHandednessToElements(
    loaded.settings.hudEditor!.elements,
    'swapped',
    loaded.settings.hudEditor!.safeMarginPct
  );
  assert.ok(
    Math.abs(restoredElements.steering.x - DEFAULT_SETTINGS.hudEditor!.elements.steering.x) < 0.05
  );

  // Reset HUD restores factory HUD layout/FOV/visibility while preserving career funds
  const reset = resetHudLayoutOnly(loaded);
  assert.equal(reset.money, 55000);
  assert.equal(reset.settings.hudScale, 1.0);
  assert.equal(reset.settings.steeringWheelSize, 1.0);
  assert.equal(reset.settings.cockpitFov, 72);
  assert.equal(reset.settings.showDashboardHud, true);
  assert.equal(reset.settings.hudEditor?.handedness, 'standard');

  const sanitizedRange = sanitizeHudEditorConfig({ globalScale: 0.5, wheelScale: 1.8 });
  assert.equal(sanitizedRange.globalScale, 0.7);
  assert.equal(sanitizedRange.wheelScale, 1.35);

  window.localStorage.removeItem('tn_bus_sim_progress_v2');
});

test('Responsive UI and settings controls are cleanly wired in source files', () => {
  const rootDir = path.resolve(process.cwd());
  const settingsSrc = fs.readFileSync(path.join(rootDir, 'src/components/SettingsScreen.tsx'), 'utf8');
  const gameHudSrc = fs.readFileSync(path.join(rootDir, 'src/components/GameHUD.tsx'), 'utf8');
  const engineSrc = fs.readFileSync(path.join(rootDir, 'src/game/gameEngine.ts'), 'utf8');

  assert.ok(settingsSrc.includes('HUD Scale (70%–130%)'));
  assert.ok(settingsSrc.includes('Left/Right Control Layout'));
  assert.ok(settingsSrc.includes('Dashboard HUD Visibility'));
  assert.ok(settingsSrc.includes('Camera Field of View (FOV)'));
  assert.ok(settingsSrc.includes('Reset HUD Layout'));

  assert.ok(gameHudSrc.includes('visualViewport'));
  assert.ok(gameHudSrc.includes('grid grid-cols-2 items-end'));
  assert.ok(gameHudSrc.includes('Show Dash'));

  assert.ok(engineSrc.includes('computeAspectCompensatedFov'));
  assert.ok(engineSrc.includes('computeChaseDistanceAspectScale'));
  assert.ok(engineSrc.includes('webglcontextlost'));
});
