import { HudEditorConfig } from './hudLayoutConfig';

export type ScreenProfileKind =
  | 'portrait_phone'
  | 'portrait_tablet'
  | 'short_landscape'
  | 'standard_landscape'
  | 'tablet_wide';

export interface ViewportMetrics {
  width: number;
  height: number;
  aspectRatio: number;
  isPortrait: boolean;
  isShortLandscape: boolean;
  isNarrowWidth: boolean;
  isUltraWide: boolean;
  isTablet: boolean;
  profile: ScreenProfileKind;
  topLeftWidthPx: number;
  gpsMapHeightPx: number;
  topCenterMaxWidthPx: number;
  maxWheelPx: number;
  maxWheelHitPx: number;
  pedalScale: number;
  clusterScale: number;
  safeHudScaleCap: number;
  compactTopActions: boolean;
  hideSecondaryTopStats: boolean;
}

export function clampResponsive(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getViewportDimensions(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720 };
  }
  const vv = window.visualViewport;
  const w = Math.max(1, Math.round(vv?.width || window.innerWidth || document.documentElement.clientWidth || 1280));
  const h = Math.max(1, Math.round(vv?.height || window.innerHeight || document.documentElement.clientHeight || 720));
  return { width: w, height: h };
}

/**
 * Computes responsive HUD layout metrics so top, bottom, and side controls
 * never collide or clip across 16:9, 18:9, 19.5:9, 20:9, tablet landscape,
 * tablet portrait, and phone portrait displays.
 */
export function classifyViewport(rawWidth: number, rawHeight: number): ViewportMetrics {
  const width = Math.max(280, Math.round(rawWidth));
  const height = Math.max(280, Math.round(rawHeight));
  const aspectRatio = width / height;
  const isPortrait = width < height;
  const minDim = Math.min(width, height);
  const isTablet = minDim >= 600;
  const isShortLandscape = !isPortrait && height <= 470;
  const isNarrowWidth = width < 680;
  const isUltraWide = !isPortrait && aspectRatio >= 2.05;

  const profile: ScreenProfileKind = isPortrait
    ? isTablet
      ? 'portrait_tablet'
      : 'portrait_phone'
    : isShortLandscape
      ? 'short_landscape'
      : isTablet && width >= 960
        ? 'tablet_wide'
        : 'standard_landscape';

  const compactTopActions = isShortLandscape || width < 920;
  const hideSecondaryTopStats = width < 1024 || isShortLandscape;

  // Top-left GPS block sizing calibrated per viewport
  const topLeftWidthPx = isPortrait
    ? isTablet
      ? 188
      : Math.round(clampResponsive(width * 0.42, 134, 176))
    : isShortLandscape
      ? Math.round(clampResponsive(width * 0.21, 132, 168))
      : width >= 1100
        ? 248
        : 184;

  const gpsMapHeightPx = isPortrait
    ? isTablet
      ? 92
      : 54
    : height <= 375
      ? 38
      : isShortLandscape
        ? 46
        : height >= 680
          ? 108
          : 76;

  // Estimate vertical footprint of Top-Left Route + GPS card + padding so Bottom-Left Wheel never touches it
  const estimatedTopLeftHeightPx = isPortrait
    ? 110 + gpsMapHeightPx
    : (height <= 375 ? 92 : 100) + gpsMapHeightPx;

  const indicatorAndPaddingPx = isPortrait ? 50 : 48;
  const verticalBreathingPx = isShortLandscape ? 14 : 24;
  const availableLeftBottomHeight = Math.max(
    112,
    height - estimatedTopLeftHeightPx - indicatorAndPaddingPx - verticalBreathingPx
  );

  const maxWheelByWidth = isPortrait
    ? Math.round(width * (isTablet ? 0.32 : 0.40))
    : Math.round(width * 0.26);

  const baseMaxWheel = isTablet ? 248 : 224;
  const maxWheelPx = Math.round(
    clampResponsive(
      Math.min(baseMaxWheel, maxWheelByWidth, availableLeftBottomHeight),
      108,
      baseMaxWheel
    )
  );
  const maxWheelHitPx = Math.round(clampResponsive(maxWheelPx * 1.16, maxWheelPx + 10, maxWheelPx + 36));

  // Estimate Top-Right container width to ensure Top-Center bar fits cleanly between Left and Right
  const estimatedTopRightWidthPx = isPortrait
    ? isTablet
      ? 280
      : Math.round(width * 0.56)
    : hideSecondaryTopStats
      ? 236
      : 330;

  const topCenterMaxWidthPx = isPortrait
    ? isTablet
      ? Math.max(180, width - topLeftWidthPx - estimatedTopRightWidthPx - 28)
      : Math.max(260, width - 16)
    : Math.max(190, width - topLeftWidthPx - estimatedTopRightWidthPx - 30);

  // Pedals & Instrument cluster scaling so lower dock fits cleanly within width
  const pedalScale = isPortrait
    ? isTablet
      ? 1.0
      : clampResponsive(width / 430, 0.78, 0.96)
    : isShortLandscape
      ? clampResponsive(height / 420, 0.78, 0.95)
      : 1.0;

  // On landscape, compute available center width between steering wheel and right pedal bank
  const rightDockApproxW = Math.round(148 * pedalScale);
  const leftDockApproxW = maxWheelPx + 14;
  const landscapeRemainingCenterW = width - leftDockApproxW - rightDockApproxW - 24;

  const clusterScale = isPortrait
    ? clampResponsive((width - 20) / 340, 0.74, 1.04)
    : clampResponsive(landscapeRemainingCenterW / 348, 0.72, 1.05);

  const safeHudScaleCap = isShortLandscape
    ? 1.08
    : isPortrait && !isTablet
      ? 1.12
      : 1.3;

  return {
    width,
    height,
    aspectRatio,
    isPortrait,
    isShortLandscape,
    isNarrowWidth,
    isUltraWide,
    isTablet,
    profile,
    topLeftWidthPx,
    gpsMapHeightPx,
    topCenterMaxWidthPx,
    maxWheelPx,
    maxWheelHitPx,
    pedalScale,
    clusterScale,
    safeHudScaleCap,
    compactTopActions,
    hideSecondaryTopStats,
  };
}

/**
 * Resolves the effective user HUD scale (0.70 .. 1.30), unifying legacy `hudScale`
 * with `hudEditorConfig.globalScale`.
 */
export function resolveSyncedHudScale(
  hudScale: number | undefined,
  hudEditorConfig?: HudEditorConfig
): number {
  const raw =
    typeof hudEditorConfig?.globalScale === 'number' && Number.isFinite(hudEditorConfig.globalScale)
      ? hudEditorConfig.globalScale
      : typeof hudScale === 'number' && Number.isFinite(hudScale)
        ? hudScale
        : 1.0;
  return clampResponsive(raw, 0.7, 1.3);
}

/**
 * Computes Hor+-compensated vertical FOV for Three.js PerspectiveCamera across
 * portrait phones (9:20), 3:4 tablets, 16:9, and 21:9 ultra-wide displays.
 */
export function computeAspectCompensatedFov(
  baseFovDeg: number,
  aspect: number,
  fovSettingDeg: number = 72,
  isInteriorCamera: boolean = false
): number {
  const safeFovSetting = clampResponsive(fovSettingDeg, 55, 90);
  const fovDelta = safeFovSetting - 72;
  const desiredBase = clampResponsive(
    isInteriorCamera ? safeFovSetting + (baseFovDeg - 72) : baseFovDeg + fovDelta * 0.65,
    46,
    98
  );

  const safeAspect = clampResponsive(aspect || 16 / 9, 0.42, 3.2);

  if (safeAspect < 1.55) {
    // Preserve comfortable horizontal framing in 4:3 tablets and portrait phones
    const refAspect = safeAspect < 1.0 ? 1.24 : 1.48;
    const baseHalfRad = (desiredBase * Math.PI) / 360;
    const targetHalfHFovTan = Math.tan(baseHalfRad) * refAspect;
    const effectiveAspect = Math.max(safeAspect, 0.56);
    const vFovRad = 2 * Math.atan(targetHalfHFovTan / effectiveAspect);
    const vFovDeg = (vFovRad * 180) / Math.PI;
    const maxAllowed = isInteriorCamera ? 105 : 96;
    return clampResponsive(vFovDeg, desiredBase, maxAllowed);
  }

  if (safeAspect > 2.02) {
    const wideScale = clampResponsive(1.0 - (safeAspect - 2.02) * 0.12, 0.9, 1.0);
    return clampResponsive(desiredBase * wideScale, 44, 96);
  }

  return desiredBase;
}

/**
 * Pulls exterior chase/orbit cameras slightly further back in portrait or square
 * aspects so the full length of the bus remains uncropped inside the screen.
 */
export function computeChaseDistanceAspectScale(aspect: number): number {
  const safeAspect = clampResponsive(aspect || 16 / 9, 0.42, 3.0);
  if (safeAspect >= 1.25) return 1.0;
  return clampResponsive(1.0 + (1.25 - safeAspect) * 0.54, 1.0, 1.42);
}
