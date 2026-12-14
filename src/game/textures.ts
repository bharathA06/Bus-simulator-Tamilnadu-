import * as THREE from 'three';
import { BusLivery, TimeOfDayId, WeatherId } from './constants';

/**
 * Procedural PBR Texture Generator for Tamil Nadu Bus Simulator
 * Zero external image dependencies — all maps generated on HTML5 2D Canvas
 * with proper SRGBColorSpace (albedo/emissive) vs NoColorSpace (bump/roughness).
 */

function configureRepeatTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTextures(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;

  // 1. Albedo Map
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  ctx.fillStyle = '#24262b';
  ctx.fillRect(0, 0, size, size);

  // Subtle worn tire wheel-path tracks along lanes
  const drawLaneTrack = (cx: number) => {
    const grad = ctx.createLinearGradient(cx - 42, 0, cx + 42, 0);
    grad.addColorStop(0, 'rgba(12, 14, 18, 0)');
    grad.addColorStop(0.5, 'rgba(12, 14, 18, 0.35)');
    grad.addColorStop(1, 'rgba(12, 14, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 42, 0, 84, size);
  };
  drawLaneTrack(110);
  drawLaneTrack(180);
  drawLaneTrack(332);
  drawLaneTrack(402);

  // Aggregate mineral grit speckles with realistic tarmac contrast
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 22 + Math.floor(Math.random() * 48);
    const s = Math.random() > 0.85 ? 2 : 1;
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    ctx.fillRect(x, y, s, s);
  }

  // Subtle asphalt hairlines / patched tar seams
  ctx.strokeStyle = 'rgba(12, 12, 15, 0.55)';
  ctx.lineWidth = 1.2;
  for (let c = 0; c < 6; c++) {
    ctx.beginPath();
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 45;
      cy += (Math.random() - 0.5) * 45;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Yellow shoulder edge lines & subtle shoulder rumble guide ticks
  ctx.fillStyle = '#eab308';
  ctx.fillRect(10, 0, 7, size);
  ctx.fillRect(size - 17, 0, 7, size);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
  for (let y = 16; y < size; y += 64) {
    ctx.fillRect(24, y, 4, 28);
    ctx.fillRect(size - 28, y, 4, 28);
  }

  // 2. Bump Map (crisp aggregate mineral grit + tar seam micro-relief)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 105 + Math.floor(Math.random() * 140);
    bctx.fillStyle = `rgb(${g},${g},${g})`;
    bctx.fillRect(x, y, 2, 2);
  }
  bctx.strokeStyle = 'rgba(40, 40, 40, 0.55)';
  bctx.lineWidth = 1.4;
  for (let c = 0; c < 6; c++) {
    bctx.beginPath();
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    bctx.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (Math.random() - 0.5) * 42;
      cy += (Math.random() - 0.5) * 42;
      bctx.lineTo(cx, cy);
    }
    bctx.stroke();
  }

  // 3. Roughness Map (polished tire wheel tracks + roadside drainage sheen + organic rain-puddle specular pools)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 158 + Math.floor(Math.random() * 88);
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.fillRect(x, y, 2, 2);
  }

  // Worn highway tire tracks hold more specular sheen (darker roughness)
  const drawRoughTrack = (cx: number, alpha: number) => {
    const grad = rctx.createLinearGradient(cx - 46, 0, cx + 46, 0);
    grad.addColorStop(0, 'rgba(64,64,64,0)');
    grad.addColorStop(0.5, `rgba(52,52,52,${alpha})`);
    grad.addColorStop(1, 'rgba(64,64,64,0)');
    rctx.fillStyle = grad;
    rctx.fillRect(cx - 46, 0, 92, size);
  };
  drawRoughTrack(110, 0.52);
  drawRoughTrack(180, 0.45);
  drawRoughTrack(332, 0.45);
  drawRoughTrack(402, 0.52);

  // Roadside shoulder rainwater drainage channels
  const leftDrain = rctx.createLinearGradient(0, 0, 54, 0);
  leftDrain.addColorStop(0, 'rgba(26,26,26,0.68)');
  leftDrain.addColorStop(1, 'rgba(26,26,26,0)');
  rctx.fillStyle = leftDrain;
  rctx.fillRect(0, 0, 54, size);

  const rightDrain = rctx.createLinearGradient(size - 54, 0, size, 0);
  rightDrain.addColorStop(0, 'rgba(26,26,26,0)');
  rightDrain.addColorStop(1, 'rgba(26,26,26,0.68)');
  rctx.fillStyle = rightDrain;
  rctx.fillRect(size - 54, 0, 54, size);

  // Multi-scale irregular puddle depressions that pop under headlights, streetlights & sun
  const puddleCenters = [
    { x: 112, y: 112, rx: 52, ry: 34, rot: 0.2 },
    { x: 378, y: 196, rx: 58, ry: 38, rot: -0.25 },
    { x: 158, y: 382, rx: 48, ry: 30, rot: 0.14 },
    { x: 346, y: 422, rx: 44, ry: 32, rot: -0.18 },
    { x: 256, y: 268, rx: 36, ry: 22, rot: 0.08 },
  ];
  for (const p of puddleCenters) {
    rctx.save();
    rctx.translate(p.x, p.y);
    rctx.rotate(p.rot);
    rctx.scale(1, p.ry / p.rx);
    const pg = rctx.createRadialGradient(0, 0, 4, 0, 0, p.rx);
    pg.addColorStop(0, 'rgba(12, 12, 12, 0.92)');
    pg.addColorStop(0.5, 'rgba(24, 24, 24, 0.68)');
    pg.addColorStop(0.82, 'rgba(58, 58, 58, 0.28)');
    pg.addColorStop(1, 'rgba(180, 180, 180, 0)');
    rctx.fillStyle = pg;
    rctx.beginPath();
    rctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    rctx.fill();
    rctx.restore();
  }

  return {
    map: configureRepeatTexture(colorCanvas, 1, 1, true, anisotropy),
    bumpMap: configureRepeatTexture(bumpCanvas, 1, 1, false, anisotropy),
    roughnessMap: configureRepeatTexture(roughCanvas, 1, 1, false, anisotropy),
  };
}

export function createKonguTerrainTextures(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich Kongu soil + tropical green turf base
  ctx.fillStyle = '#254222';
  ctx.fillRect(0, 0, size, size);

  // Organic soil & grass mottling
  for (let i = 0; i < 450; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 26;
    const isRedSoil = Math.random() > 0.65;
    ctx.fillStyle = isRedSoil
      ? `rgba(110, 68, 42, ${0.14 + Math.random() * 0.16})`
      : `rgba(38, 86, 36, ${0.18 + Math.random() * 0.22})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine blade & pebble grain
  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(22, 48, 22, 0.35)' : 'rgba(134, 158, 85, 0.2)';
    ctx.fillRect(x, y, 2, 3);
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const v = 90 + Math.floor(Math.random() * 80);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  return {
    map: configureRepeatTexture(canvas, 32, 32, true, anisotropy),
    bumpMap: configureRepeatTexture(bumpCanvas, 32, 32, false, anisotropy),
  };
}

export function createCurbTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  // Alternating Coimbatore yellow & charcoal concrete safety kerb blocks
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eab308' : '#27272a';
    ctx.fillRect(i * 64, 0, 64, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(i * 64, 0, 3, 64);
  }

  // Concrete weathering speckle
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 64, 2, 2);
  }

  return configureRepeatTexture(canvas, 1, 1, true, anisotropy);
}

export function createSidewalkTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6b7280';
  ctx.fillRect(0, 0, size, size);

  // Interlocking paver tile grid
  const tile = 32;
  ctx.strokeStyle = '#4b5563';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += tile) {
    const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
    for (let x = -tile; x < size + tile; x += tile) {
      const shade = 95 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(x + offset + 1, y + 1, tile - 2, tile - 2);
    }
  }

  return configureRepeatTexture(canvas, 1, 1, true, anisotropy);
}

export type BuildingFacadeStyle = 'stucco_commercial' | 'glass_it_park' | 'terracotta_heritage' | 'hill_cottage';

export function createBuildingFacadeTextures(
  baseHex: string,
  anisotropy: number = 4,
  style: BuildingFacadeStyle = 'stucco_commercial'
): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = w;
  emissiveCanvas.height = h;
  const ectx = emissiveCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Exterior wall base coat with vertical gradient shading
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0, baseHex);
  wallGrad.addColorStop(0.75, baseHex);
  wallGrad.addColorStop(1, '#334155');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Granite / stone plinth & concrete floor slab bands
  for (let y = 0; y < h - 78; y += 64) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(0, y, w, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(0, y + 6, w, 2);
  }

  // Vertical architectural concrete pilasters between bays
  const cols = style === 'glass_it_park' ? 8 : style === 'hill_cottage' ? 4 : 6;
  const rows = style === 'hill_cottage' ? 3 : 7;
  const padX = 20;
  const colW = (w - padX * 2) / cols;
  const rowH = (h - 92) / rows;

  for (let p = 0; p <= cols; p++) {
    const px = padX + p * colW - 4;
    ctx.fillStyle = style === 'terracotta_heritage' ? 'rgba(120, 53, 15, 0.28)' : 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(px, 0, 8, h - 78);
  }

  // Upper floor recessed windows & AC outdoor condenser units
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * colW + (style === 'glass_it_park' ? 5 : 10);
      const wy = 22 + r * rowH + 10;
      const ww = colW - (style === 'glass_it_park' ? 10 : 20);
      const wh = rowH - 22;

      if (style === 'glass_it_park') {
        // Curtain-wall reflective blue/teal IT tower glazing
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        const glassGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        glassGrad.addColorStop(0, '#0284c7');
        glassGrad.addColorStop(0.5, '#0c4a6e');
        glassGrad.addColorStop(1, '#082f49');
        ctx.fillStyle = glassGrad;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(wx + 3, wy + 3, 5, wh - 6);
      } else {
        // Concrete chajja lintel shadow above window
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(wx - 4, wy - 6, ww + 8, 5);
        ctx.fillStyle = style === 'terracotta_heritage' ? '#7c2d12' : '#1e293b';
        ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

        const winGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        winGrad.addColorStop(0, '#334155');
        winGrad.addColorStop(0.5, '#1e3a5f');
        winGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = winGrad;
        ctx.fillRect(wx, wy, ww, wh);

        // Window bars / mullions
        ctx.fillStyle = '#64748b';
        ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        if (style === 'hill_cottage') {
          ctx.fillRect(wx, wy + wh / 2 - 1, ww, 2);
        }
      }

      // Deterministic lit interior windows for night/dusk emissiveMap
      const seed = ((r * 13 + c * 7 + baseHex.charCodeAt(1)) % 11) / 11;
      if (seed > 0.34) {
        const warm = seed > 0.62 ? '#fef08a' : '#bae6fd';
        ectx.fillStyle = warm;
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        ectx.fillStyle = '#000000';
        ectx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
      }

      // Occasional split-AC condenser unit on stucco walls
      if (style === 'stucco_commercial' && (r + c) % 4 === 1 && r > 0) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(wx + ww - 14, wy + wh + 2, 13, 8);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(wx + ww - 9, wy + wh + 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Ground floor commercial shutter / veranda arcade storefront
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, h - 82, w, 82);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, h - 84, w, 5);
  for (let sx = 16; sx < w - 24; sx += 96) {
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(sx, h - 72, 76, 66);
    // Corrugated shutter ribs
    ctx.fillStyle = '#27272a';
    for (let sy = h - 68; sy < h - 10; sy += 6) {
      ctx.fillRect(sx + 2, sy, 72, 2);
    }
    // Shopfront illuminated doorway / showcase
    if ((sx + baseHex.charCodeAt(2)) % 3 !== 0) {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(sx + 8, h - 56, 60, 46);
      ectx.fillStyle = '#fef3c7';
      ectx.fillRect(sx + 8, h - 56, 60, 46);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;

  return { map, emissiveMap };
}

export function createBusSideLiveryTexture(
  livery: BusLivery,
  anisotropy: number = 4,
  custom?: { bodyHexStr?: string; stripeHexStr?: string; registration?: string }
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const primaryHex = custom?.bodyHexStr || livery.primaryColor;
  const secondaryHex = custom?.stripeHexStr || livery.secondaryColor;
  const regText = custom?.registration || livery.defaultReg;

  // Metallic gradient base coat
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, primaryHex);
  baseGrad.addColorStop(0.55, primaryHex);
  baseGrad.addColorStop(1, '#09090b');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Sweeping TNSTC / SETC / Private coach speed ribbons
  ctx.fillStyle = secondaryHex;
  ctx.beginPath();
  ctx.moveTo(0, 310);
  ctx.bezierCurveTo(280, 355, 620, 210, 1024, 270);
  ctx.lineTo(1024, 385);
  ctx.bezierCurveTo(620, 325, 280, 445, 0, 415);
  ctx.closePath();
  ctx.fill();

  // Secondary crisp white/gold pinstripe
  ctx.fillStyle = livery.accentColor;
  ctx.beginPath();
  ctx.moveTo(0, 286);
  ctx.bezierCurveTo(280, 330, 620, 188, 1024, 248);
  ctx.lineTo(1024, 263);
  ctx.bezierCurveTo(620, 203, 280, 345, 0, 301);
  ctx.closePath();
  ctx.fill();

  // Lower skirt dark metallic band + reflective conspicuity tape
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, 430, 1024, 82);
  for (let x = 20; x < 1000; x += 64) {
    ctx.fillStyle = x % 128 === 20 ? '#facc15' : '#ef4444';
    ctx.fillRect(x, 445, 42, 10);
  }

  // Fleet branding typography with subtle drop shadow
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.font = 'bold 52px "Teko", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(livery.name.toUpperCase(), 525, 165);

  ctx.font = 'bold 28px "Noto Sans Tamil", sans-serif';
  ctx.fillStyle = secondaryHex;
  ctx.fillText(livery.tagline, 525, 215);
  ctx.shadowBlur = 0;

  // Commercial Tamil Nadu registration badge on body side
  ctx.fillStyle = '#09090b';
  ctx.fillRect(64, 130, 178, 52);
  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(64, 130, 178, 52);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(regText.slice(0, 13), 153, 165);

  // Sheet-metal panel seams & louver vents
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 2;
  for (let px = 128; px < 1024; px += 128) {
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, 512);
    ctx.stroke();
  }

  // Rear engine radiator air louvers
  ctx.fillStyle = '#111827';
  for (let ly = 320; ly < 420; ly += 14) {
    ctx.fillRect(36, ly, 78, 7);
  }

  // Matching Bump Map for sheet metal seams & rivets
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 1024, 512);
  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 3;
  for (let px = 128; px < 1024; px += 128) {
    bctx.beginPath();
    bctx.moveTo(px, 0);
    bctx.lineTo(px, 512);
    bctx.stroke();
    // Rivets
    bctx.fillStyle = '#c0c0c0';
    for (let ry = 24; ry < 490; ry += 48) {
      bctx.fillRect(px - 6, ry, 3, 3);
      bctx.fillRect(px + 3, ry, 3, 3);
    }
  }
  bctx.fillStyle = '#202020';
  for (let ly = 320; ly < 420; ly += 14) {
    bctx.fillRect(36, ly, 78, 7);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

export type CockpitVariantId =
  | 'tnstc_classic'
  | 'mini_shuttle'
  | 'town_metro'
  | 'low_floor_urban'
  | 'hill_ghat'
  | 'express_deluxe'
  | 'setc_highway'
  | 'sleeper_coach'
  | 'luxury_volvo';

export interface CockpitVariantProfile {
  id: CockpitVariantId;
  label: string;
  cowlColorHex: number;
  trimAccentHex: number;
  bezelColorHex: number;
  steeringStyle: 'classic_2spoke' | 'sport_3spoke' | 'executive_4spoke' | 'luxury_flat';
  shifterKnobColorHex: number;
  faceBg: string;
  bezelStroke: string;
  primaryArc: string;
  rpmArc: string;
  backlightColor: string;
  accentText: string;
  midBg: string;
}

export const COCKPIT_VARIANTS: Record<CockpitVariantId, CockpitVariantProfile> = {
  tnstc_classic: {
    id: 'tnstc_classic',
    label: 'TNSTC / Ashok Leyland Classic',
    cowlColorHex: 0x1a1d22,
    trimAccentHex: 0x374151,
    bezelColorHex: 0x52525b,
    steeringStyle: 'classic_2spoke',
    shifterKnobColorHex: 0x18181b,
    faceBg: '#07090d',
    bezelStroke: '#64748b',
    primaryArc: '#e2e8f0',
    rpmArc: '#e2e8f0',
    backlightColor: '#ffffff',
    accentText: '#f8fafc',
    midBg: '#0c1017',
  },
  mini_shuttle: {
    id: 'mini_shuttle',
    label: 'Gramiya Compact Shuttle Pod',
    cowlColorHex: 0x1d2422,
    trimAccentHex: 0xd97706,
    bezelColorHex: 0x71717a,
    steeringStyle: 'classic_2spoke',
    shifterKnobColorHex: 0x292524,
    faceBg: '#080a0c',
    bezelStroke: '#a8a29e',
    primaryArc: '#fde68a',
    rpmArc: '#fcd34d',
    backlightColor: '#ffffff',
    accentText: '#fde047',
    midBg: '#111513',
  },
  town_metro: {
    id: 'town_metro',
    label: 'Kovai Metro Twin-Door Urban Cockpit',
    cowlColorHex: 0x1b1e26,
    trimAccentHex: 0x475569,
    bezelColorHex: 0x64748b,
    steeringStyle: 'classic_2spoke',
    shifterKnobColorHex: 0x27272a,
    faceBg: '#07090d',
    bezelStroke: '#94a3b8',
    primaryArc: '#e2e8f0',
    rpmArc: '#e2e8f0',
    backlightColor: '#ffffff',
    accentText: '#f472b6',
    midBg: '#0e1118',
  },
  low_floor_urban: {
    id: 'low_floor_urban',
    label: 'MTC Low-Floor Kneeling TFT Cockpit',
    cowlColorHex: 0x101c2c,
    trimAccentHex: 0x0ea5e9,
    bezelColorHex: 0x94a3b8,
    steeringStyle: 'sport_3spoke',
    shifterKnobColorHex: 0x0369a1,
    faceBg: '#050a12',
    bezelStroke: '#38bdf8',
    primaryArc: '#7dd3fc',
    rpmArc: '#38bdf8',
    backlightColor: '#ffffff',
    accentText: '#38bdf8',
    midBg: '#091526',
  },
  hill_ghat: {
    id: 'hill_ghat',
    label: 'Nilgiri Ghat Short-Wheelbase Climb Pod',
    cowlColorHex: 0x1c1f24,
    trimAccentHex: 0xb45309,
    bezelColorHex: 0x71717a,
    steeringStyle: 'classic_2spoke',
    shifterKnobColorHex: 0x1f2937,
    faceBg: '#07090d',
    bezelStroke: '#f59e0b',
    primaryArc: '#fcd34d',
    rpmArc: '#fbbf24',
    backlightColor: '#ffffff',
    accentText: '#fbbf24',
    midBg: '#12110d',
  },
  express_deluxe: {
    id: 'express_deluxe',
    label: 'Express / Deluxe Twin-Pod',
    cowlColorHex: 0x181c24,
    trimAccentHex: 0x94a3b8,
    bezelColorHex: 0xcbd5e1,
    steeringStyle: 'sport_3spoke',
    shifterKnobColorHex: 0x334155,
    faceBg: '#07090d',
    bezelStroke: '#cbd5e1',
    primaryArc: '#bae6fd',
    rpmArc: '#e2e8f0',
    backlightColor: '#ffffff',
    accentText: '#e0f2fe',
    midBg: '#0c121b',
  },
  setc_highway: {
    id: 'setc_highway',
    label: 'SETC Ultra Deluxe Teak Console',
    cowlColorHex: 0x2b1810,
    trimAccentHex: 0xb45309,
    bezelColorHex: 0xd4af37,
    steeringStyle: 'executive_4spoke',
    shifterKnobColorHex: 0x78350f,
    faceBg: '#08090c',
    bezelStroke: '#d97706',
    primaryArc: '#fde68a',
    rpmArc: '#f59e0b',
    backlightColor: '#ffffff',
    accentText: '#fbbf24',
    midBg: '#160e0a',
  },
  sleeper_coach: {
    id: 'sleeper_coach',
    label: 'AC Sleeper Touring Cockpit',
    cowlColorHex: 0x141b2d,
    trimAccentHex: 0x14b8a6,
    bezelColorHex: 0x94a3b8,
    steeringStyle: 'executive_4spoke',
    shifterKnobColorHex: 0x1e293b,
    faceBg: '#060910',
    bezelStroke: '#38bdf8',
    primaryArc: '#7dd3fc',
    rpmArc: '#38bdf8',
    backlightColor: '#ffffff',
    accentText: '#38bdf8',
    midBg: '#0a1220',
  },
  luxury_volvo: {
    id: 'luxury_volvo',
    label: 'Volvo / BharatBenz TFT Glass Cockpit',
    cowlColorHex: 0x0d1117,
    trimAccentHex: 0x64748b,
    bezelColorHex: 0xe2e8f0,
    steeringStyle: 'luxury_flat',
    shifterKnobColorHex: 0x0f172a,
    faceBg: '#04070d',
    bezelStroke: '#e2e8f0',
    primaryArc: '#38bdf8',
    rpmArc: '#a5f3fc',
    backlightColor: '#ffffff',
    accentText: '#7dd3fc',
    midBg: '#080e1a',
  },
};

export function getCockpitVariantProfile(livery?: BusLivery | string): CockpitVariantProfile {
  const id = typeof livery === 'string' ? livery : livery?.id || 'tnstc_ordinary';
  const cat = typeof livery === 'string' ? undefined : livery?.busCategory;
  if (id === 'private_luxury_volvo') return COCKPIT_VARIANTS.luxury_volvo;
  if (id === 'private_ac_sleeper' || id === 'setc_ac_sleeper' || id === 'private_semi_sleeper') {
    return COCKPIT_VARIANTS.sleeper_coach;
  }
  if (id === 'setc_ultra_deluxe' || cat === 'setc_long') return COCKPIT_VARIANTS.setc_highway;
  if (id === 'tnstc_express' || id === 'tnstc_deluxe' || id === 'private_intercity_deluxe' || cat === 'gov_express') {
    return COCKPIT_VARIANTS.express_deluxe;
  }
  if (id === 'mtc_low_floor' || cat === 'low_floor_city') return COCKPIT_VARIANTS.low_floor_urban;
  if (id === 'tnstc_mini_bus' || cat === 'mini_bus') return COCKPIT_VARIANTS.mini_shuttle;
  if (id === 'tnstc_town_metro' || cat === 'city_town') return COCKPIT_VARIANTS.town_metro;
  if (id === 'tnstc_nilgiri_hill' || cat === 'hill_bus') return COCKPIT_VARIANTS.hill_ghat;
  if (cat === 'private_operator') return COCKPIT_VARIANTS.luxury_volvo;
  return COCKPIT_VARIANTS.tnstc_classic;
}

export function createDashPlasticTexture(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, 256, 256);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Fine molded ABS dashboard grain (deterministic pseudo-random so textures are crisp)
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4200; i++) {
    const x = Math.floor(nextRand() * 256);
    const y = Math.floor(nextRand() * 256);
    const sz = nextRand() > 0.72 ? 2 : 1;
    const tone = nextRand() > 0.5 ? '#252932' : '#14161b';
    ctx.fillStyle = tone;
    ctx.fillRect(x, y, sz, sz);
    bctx.fillStyle = nextRand() > 0.5 ? '#969696' : '#6a6a6a';
    bctx.fillRect(x, y, sz, sz);
  }

  // Subtle molded horizontal rib seam
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 126, 256, 3);
  bctx.fillStyle = '#4a4a4a';
  bctx.fillRect(0, 126, 256, 3);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

export function createSteeringGripTexture(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14171c';
  ctx.fillRect(0, 0, 128, 128);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 128;
  bumpCanvas.height = 128;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);

  // Subtle vulcanized rubber grip ribs along the steering rim circumference
  for (let x = 0; x < 128; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? '#1e222a' : '#0d0f13';
    ctx.fillRect(x, 0, 2, 128);
    bctx.fillStyle = x % 12 === 0 ? '#a8a8a8' : '#585858';
    bctx.fillRect(x, 0, 2, 128);
  }

  // Fine micro-pebble grain
  let seed = 4207;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1400; i++) {
    const rx = Math.floor(nextRand() * 128);
    const ry = Math.floor(nextRand() * 128);
    ctx.fillStyle = nextRand() > 0.5 ? '#1b1f27' : '#0c0e12';
    ctx.fillRect(rx, ry, 1, 1);
    bctx.fillStyle = nextRand() > 0.5 ? '#989898' : '#646464';
    bctx.fillRect(rx, ry, 1, 1);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 2);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

export const DASH_DIAL_LAYOUT = {
  canvasW: 1024,
  canvasH: 384,
  planeW: 1.04,
  planeH: 0.39,
  rpm: { cx: 174, cy: 198, r: 102 },
  speedo: { cx: 432, cy: 198, r: 120 },
  fuel: { cx: 766, cy: 132, r: 58 },
  temp: { cx: 916, cy: 132, r: 58 },
  airPrimary: { cx: 742, cy: 278, r: 44 },
  airSecondary: { cx: 842, cy: 278, r: 44 },
  batt: { cx: 942, cy: 278, r: 44 },
  // Backward-compatible alias for primary air dial center
  air: { cx: 742, cy: 278, r: 44 },
} as const;

export interface LiveCockpitMetrics {
  speedKmh: number;
  rpm: number;
  fuelPct: number;
  engineTempC: number;
  airPressurePsi?: number;
  airPressurePrimaryPsi?: number;
  airPressureSecondaryPsi?: number;
  oilPressureBar?: number;
  batteryVolts?: number;
  odometerKm?: number;
  tripKm?: number;
  gear: string;
  leftInd: boolean;
  rightInd: boolean;
  hazardLights?: boolean;
  parkingLightsOn?: boolean;
  highBeam: boolean;
  headlightsOn?: boolean;
  parkingBrake: boolean;
  blinkOn: boolean;
  wipersOn?: boolean;
  wiperSpeed?: 0 | 1 | 2 | 3;
  lowAir?: boolean;
  brakeOverheat?: boolean;
  isStalled?: boolean;
  checkEngine?: boolean;
  absActive?: boolean;
  doorsOpen?: boolean;
  seatbeltOn?: boolean;
  engineRunning?: boolean;
  dashBrightness?: number;
  variantId?: CockpitVariantId;
}

export function createLiveDashboardController(): {
  texture: THREE.CanvasTexture;
  update: (m: LiveCockpitMetrics) => void;
} {
  const { canvasW, canvasH } = DASH_DIAL_LAYOUT;
  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawMainDialFace = (
    cx: number,
    cy: number,
    r: number,
    profile: CockpitVariantProfile,
    _arcColor: string,
    maxTickLabel: number,
    stepLabel: number,
    redStartRatio: number,
    unitLabel: string,
    digitalVal: string,
    dimMult: number,
    _unusedBand?: [number, number]
  ) => {
    ctx.save();
    // Deep matte black dial face with brushed-metal outer bezel
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = profile.faceBg;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = profile.bezelStroke;
    ctx.stroke();

    // Subtle inner rim ring for crisp separation
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const startA = Math.PI * 0.75;
    const endA = Math.PI * 2.25;
    const span = endA - startA;

    // Clean high-contrast outer scale track using per-bus variant color
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, startA, startA + span * redStartRatio);
    ctx.strokeStyle = _arcColor || profile.primaryArc;
    ctx.globalAlpha = 0.55 + 0.4 * dimMult;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Bold Redline / Overspeed warning zone arc
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, startA + span * redStartRatio, endA);
    ctx.strokeStyle = '#ef4444';
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Major & minor graduated tick marks
    const totalSubTicks = 24;
    for (let i = 0; i <= totalSubTicks; i++) {
      const ratio = i / totalSubTicks;
      const a = startA + span * ratio;
      const major = i % 2 === 0;
      const innerR = major ? r - 23 : r - 15;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
      ctx.strokeStyle =
        ratio >= redStartRatio
          ? '#ef4444'
          : major
          ? '#ffffff'
          : 'rgba(226, 232, 240, 0.58)';
      ctx.lineWidth = major ? 3.0 : 1.5;
      ctx.stroke();
    }

    // Crisp High-Contrast White Scale Numerals
    ctx.globalAlpha = 0.85 + 0.15 * dimMult;
    const isLarge = r >= 112;
    ctx.font = `800 ${isLarge ? 18 : 16}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelCount = Math.round(maxTickLabel / stepLabel);
    for (let i = 0; i <= labelCount; i++) {
      const ratio = i / labelCount;
      const a = startA + span * ratio;
      const tx = cx + Math.cos(a) * (r - (isLarge ? 39 : 35));
      const ty = cy + Math.sin(a) * (r - (isLarge ? 39 : 35));
      ctx.fillStyle = ratio >= redStartRatio ? '#f87171' : '#ffffff';
      ctx.fillText(String(i * stepLabel), tx, ty);
    }

    // Digital inset window cleanly below center hub
    ctx.globalAlpha = 1;
    const boxW = isLarge ? 84 : 74;
    const boxH = isLarge ? 30 : 26;
    const boxY = cy + (isLarge ? 34 : 28);
    ctx.fillStyle = '#030509';
    ctx.fillRect(cx - boxW / 2, boxY, boxW, boxH);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cx - boxW / 2, boxY, boxW, boxH);

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${isLarge ? 21 : 17}px monospace`;
    ctx.fillText(digitalVal, cx, boxY + boxH / 2 + 1);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 11px monospace';
    ctx.fillText(unitLabel, cx, boxY + boxH + 13);
    ctx.restore();
  };

  const drawSubDialFace = (
    cx: number,
    cy: number,
    r: number,
    profile: CockpitVariantProfile,
    label: string,
    lowWarn: boolean,
    highWarn: boolean,
    valText: string,
    minTick: string,
    maxTick: string,
    zoneStyle: 'fuel' | 'temp' | 'neutral' = 'neutral'
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = profile.faceBg;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = highWarn
      ? '#ef4444'
      : lowWarn
      ? zoneStyle === 'fuel'
        ? '#facc15'
        : '#ef4444'
      : profile.bezelStroke;
    ctx.stroke();

    const startA = Math.PI * 0.75;
    const endA = Math.PI * 2.25;
    const span = endA - startA;

    // White scale base arc
    ctx.beginPath();
    ctx.arc(cx, cy, r - 8, startA, endA);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Dedicated semantic zone arc: yellow low-fuel zone or red overheat zone
    if (zoneStyle === 'fuel') {
      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, startA, startA + span * 0.24);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4.5;
      ctx.stroke();
    } else if (zoneStyle === 'temp') {
      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, startA + span * 0.76, endA);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4.5;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, startA, startA + span * 0.22);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.6;
      ctx.stroke();
    }

    for (let i = 0; i <= 8; i++) {
      const a = startA + (span * i) / 8;
      const major = i % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - (major ? 12 : 9)), cy + Math.sin(a) * (r - (major ? 12 : 9)));
      ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
      ctx.strokeStyle =
        zoneStyle === 'fuel' && i <= 2
          ? '#facc15'
          : zoneStyle === 'temp' && i >= 6
          ? '#ef4444'
          : major
          ? '#ffffff'
          : 'rgba(226, 232, 240, 0.65)';
      ctx.lineWidth = major ? 2.4 : 1.3;
      ctx.stroke();
    }

    const isMedium = r >= 52;
    ctx.font = `800 ${isMedium ? 11 : 9}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = zoneStyle === 'fuel' ? '#fde047' : '#e2e8f0';
    ctx.fillText(minTick, cx - r * 0.46, cy + r * 0.42);
    ctx.fillStyle = zoneStyle === 'temp' ? '#f87171' : '#e2e8f0';
    ctx.fillText(maxTick, cx + r * 0.46, cy + r * 0.42);

    ctx.fillStyle = highWarn
      ? '#f87171'
      : lowWarn
      ? zoneStyle === 'fuel'
        ? '#fde047'
        : '#f87171'
      : '#ffffff';
    ctx.font = `900 ${isMedium ? 14 : 12}px monospace`;
    ctx.fillText(valText, cx, cy + r * 0.56);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `800 ${isMedium ? 12 : 10}px monospace`;
    ctx.fillText(label, cx, cy - r * 0.36);
    ctx.restore();
  };

  const drawTellTale = (
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    active: boolean,
    activeBg: string,
    activeText: string
  ) => {
    ctx.fillStyle = active ? activeBg : '#0b0e14';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = active ? activeText : '#27303f';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = active ? activeText : '#475569';
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  };

  const update = (m: LiveCockpitMetrics) => {
    const profile = COCKPIT_VARIANTS[m.variantId || 'tnstc_classic'];
    const dim = Math.max(0.35, Math.min(1, m.dashBrightness ?? 0.9));

    // Deep charcoal / black console housing backing
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Subtle metallic fascia frame themed per coach cockpit
    ctx.fillStyle = profile.midBg;
    ctx.fillRect(10, 10, canvasW - 20, canvasH - 20);
    ctx.strokeStyle = profile.bezelStroke;
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, canvasW - 20, canvasH - 20);

    const engOn = m.engineRunning !== false;
    const battV = m.batteryVolts ?? 27.9;
    const oilBar = m.oilPressureBar ?? 3.8;
    const airP = Math.round(m.airPressurePrimaryPsi ?? m.airPressurePsi ?? (m.lowAir ? 82 : 114));
    const airS = Math.round(m.airPressureSecondaryPsi ?? m.airPressurePsi ?? airP);
    const minAir = Math.min(airP, airS);

    const oilWarn = !engOn || oilBar < 1.8;
    const battWarn = !engOn || battV < 24.8;
    const tempWarn = m.engineTempC >= 98;
    const fuelWarn = m.fuelPct <= 20;
    const airWarn = Boolean(m.lowAir) || minAir < 88;
    const checkWarn = Boolean(m.checkEngine || m.isStalled);

    // Dedicated Top 16-Window Warning Tell-Tale Bar (strict semantic colors)
    const tellTales: Array<[string, boolean, string, string]> = [
      ['◀ L', m.leftInd && m.blinkOn, '#052e16', '#4ade80'],
      ['HAZ', Boolean(m.hazardLights) && m.blinkOn, '#7f1d1d', '#f87171'],
      ['POS', Boolean(m.parkingLightsOn || m.headlightsOn), '#052e16', '#86efac'],
      ['HEAD', Boolean(m.headlightsOn), '#052e16', '#4ade80'],
      ['≡D HI', m.highBeam, '#0c4a6e', '#38bdf8'],
      ['(P)', m.parkingBrake, '#7f1d1d', '#fca5a5'],
      ['ABS', Boolean(m.absActive), '#78350f', '#fde047'],
      ['DOOR', Boolean(m.doorsOpen), '#78350f', '#fbbf24'],
      ['BELT', m.seatbeltOn === false, '#7f1d1d', '#fca5a5'],
      ['CHK', checkWarn && (!m.isStalled || m.blinkOn), '#78350f', '#fbbf24'],
      ['OIL', oilWarn, '#7f1d1d', '#fca5a5'],
      ['TEMP', tempWarn, '#7f1d1d', '#fca5a5'],
      ['FUEL', fuelWarn, '#78350f', '#fde047'],
      ['AIR', airWarn && m.blinkOn, '#7f1d1d', '#fca5a5'],
      ['BAT', battWarn, '#78350f', '#fbbf24'],
      ['R ▶', m.rightInd && m.blinkOn, '#052e16', '#4ade80'],
    ];
    tellTales.forEach(([label, active, bg, fg], idx) => {
      drawTellTale(34 + idx * 60, 16, 55, 28, label, active, bg, fg);
    });

    // Left Large Dial: RPM Tachometer (0-30 x100 RPM, crisp white scale + redline)
    const dispRpm = engOn ? Math.round(m.rpm) : 0;
    drawMainDialFace(
      DASH_DIAL_LAYOUT.rpm.cx,
      DASH_DIAL_LAYOUT.rpm.cy,
      DASH_DIAL_LAYOUT.rpm.r,
      profile,
      profile.rpmArc,
      30,
      5,
      0.77,
      'RPM x100',
      String(dispRpm),
      dim
    );

    // Main Central Instrument: Large High-Contrast Speedometer (0-120 km/h)
    drawMainDialFace(
      DASH_DIAL_LAYOUT.speedo.cx,
      DASH_DIAL_LAYOUT.speedo.cy,
      DASH_DIAL_LAYOUT.speedo.r,
      profile,
      profile.primaryArc,
      120,
      20,
      0.75,
      'KM/H',
      String(Math.round(m.speedKmh)).padStart(2, '0'),
      dim
    );

    // Compact Multi-Information Display (MID) Column (x: 572..684, y: 64..332)
    ctx.fillStyle = profile.midBg;
    ctx.fillRect(572, 64, 112, 268);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(572, 64, 112, 268);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GEAR', 628, 80);

    ctx.fillStyle = m.gear === 'R' ? '#f87171' : m.gear === 'P' ? '#fbbf24' : '#ffffff';
    ctx.font = '900 44px monospace';
    ctx.fillText(m.gear, 628, 118);

    // N / R quick tell-tale pills inside MID
    drawTellTale(580, 146, 44, 20, 'N', m.gear === 'N', '#1e293b', '#ffffff');
    drawTellTale(632, 146, 44, 20, 'R', m.gear === 'R', '#7f1d1d', '#fca5a5');

    // Odometer & Trip Meter (Crisp White on Black)
    ctx.fillStyle = '#030509';
    ctx.fillRect(578, 174, 100, 44);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(578, 174, 100, 44);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px monospace';
    const odoStr = String(Math.floor(m.odometerKm ?? 48210)).padStart(6, '0');
    const tripStr = (m.tripKm ?? 0).toFixed(1).padStart(5, '0');
    ctx.fillText(`OD ${odoStr}`, 583, 190);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`TR ${tripStr}k`, 583, 208);

    // Battery Voltage, Oil Pressure & Wiper readout
    ctx.fillStyle = battWarn ? '#fbbf24' : '#f8fafc';
    ctx.fillText(`BT ${battV.toFixed(1)}V`, 583, 236);
    ctx.fillStyle = oilWarn ? '#f87171' : '#f8fafc';
    ctx.fillText(`OL ${oilBar.toFixed(1)}b`, 583, 255);

    const wiperLabel =
      m.wiperSpeed === 3
        ? 'WPR HI'
        : m.wiperSpeed === 2
        ? 'WPR LO'
        : m.wiperSpeed === 1
        ? 'WPR INT'
        : m.wipersOn
        ? 'WPR ON'
        : 'WPR OFF';
    ctx.fillStyle = m.wipersOn || (m.wiperSpeed ?? 0) > 0 ? '#ffffff' : '#64748b';
    ctx.fillText(wiperLabel, 583, 274);

    if (m.brakeOverheat) {
      ctx.fillStyle = m.blinkOn ? '#dc2626' : '#7f1d1d';
      ctx.fillRect(578, 294, 100, 28);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '800 10px monospace';
      ctx.fillText('BRAKE HOT', 628, 309);
    } else if (m.isStalled) {
      ctx.fillStyle = m.blinkOn ? '#dc2626' : '#7f1d1d';
      ctx.fillRect(578, 294, 100, 28);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '800 10px monospace';
      ctx.fillText('STALLED', 628, 309);
    } else if (minAir < 68) {
      ctx.fillStyle = m.blinkOn ? '#dc2626' : '#7f1d1d';
      ctx.fillRect(578, 294, 100, 28);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '800 10px monospace';
      ctx.fillText('LOW AIR!', 628, 309);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(578, 294, 100, 28);
      ctx.fillStyle = engOn ? '#f8fafc' : '#94a3b8';
      ctx.textAlign = 'center';
      ctx.font = '800 10px monospace';
      ctx.fillText(engOn ? 'READY' : 'IGN OFF', 628, 309);
    }

    // Dedicated Upper-Right Fuel & Coolant Temperature Gauges (Enlarged & High-Contrast)
    drawSubDialFace(
      DASH_DIAL_LAYOUT.fuel.cx,
      DASH_DIAL_LAYOUT.fuel.cy,
      DASH_DIAL_LAYOUT.fuel.r,
      profile,
      'FUEL',
      fuelWarn,
      false,
      `${Math.round(m.fuelPct)}%`,
      'E',
      'F',
      'fuel'
    );
    drawSubDialFace(
      DASH_DIAL_LAYOUT.temp.cx,
      DASH_DIAL_LAYOUT.temp.cy,
      DASH_DIAL_LAYOUT.temp.r,
      profile,
      'TEMP',
      false,
      tempWarn,
      `${Math.round(m.engineTempC)}°C`,
      'C',
      'H',
      'temp'
    );

    // Lower-Right Auxiliary Sub-Dials: Air Primary, Air Secondary, Battery Voltage
    drawSubDialFace(
      DASH_DIAL_LAYOUT.airPrimary.cx,
      DASH_DIAL_LAYOUT.airPrimary.cy,
      DASH_DIAL_LAYOUT.airPrimary.r,
      profile,
      'AIR P',
      airP < 88,
      false,
      `${airP}`,
      '30',
      '130',
      'neutral'
    );
    drawSubDialFace(
      DASH_DIAL_LAYOUT.airSecondary.cx,
      DASH_DIAL_LAYOUT.airSecondary.cy,
      DASH_DIAL_LAYOUT.airSecondary.r,
      profile,
      'AIR S',
      airS < 88,
      false,
      `${airS}`,
      '30',
      '130',
      'neutral'
    );
    drawSubDialFace(
      DASH_DIAL_LAYOUT.batt.cx,
      DASH_DIAL_LAYOUT.batt.cy,
      DASH_DIAL_LAYOUT.batt.r,
      profile,
      'VOLT',
      battV < 23.8,
      false,
      `${battV.toFixed(1)}V`,
      '20',
      '32',
      'neutral'
    );

    // Bottom fascia legend
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${profile.label.toUpperCase()}  ·  BS6 INSTRUMENT CLUSTER`, 34, 358);

    tex.needsUpdate = true;
  };

  update({
    speedKmh: 0,
    rpm: 0,
    fuelPct: 96,
    engineTempC: 76,
    airPressurePsi: 115,
    airPressurePrimaryPsi: 115,
    airPressureSecondaryPsi: 115,
    oilPressureBar: 0,
    batteryVolts: 24.4,
    odometerKm: 48210,
    tripKm: 0,
    gear: 'N',
    leftInd: false,
    rightInd: false,
    hazardLights: false,
    parkingLightsOn: false,
    highBeam: false,
    headlightsOn: false,
    parkingBrake: false,
    blinkOn: false,
    seatbeltOn: false,
    engineRunning: false,
    dashBrightness: 0.9,
  });

  return { texture: tex, update };
}

export function createDashboardTexture(): THREE.CanvasTexture {
  return createLiveDashboardController().texture;
}

export function createSkyDomeTexture(
  timeOfDay: TimeOfDayId,
  weather: WeatherId
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const isDarkSky = timeOfDay === 'night' || timeOfDay === 'midnight';
  const isWarmHorizon = timeOfDay === 'sunset' || timeOfDay === 'sunrise';
  const grad = ctx.createLinearGradient(0, 0, 0, 256);

  if (weather === 'thunderstorm') {
    if (isDarkSky) {
      grad.addColorStop(0, '#010308');
      grad.addColorStop(0.45, '#090e1c');
      grad.addColorStop(1, '#111a2e');
    } else {
      grad.addColorStop(0, '#0b1120');
      grad.addColorStop(0.48, '#1e293b');
      grad.addColorStop(1, '#334155');
    }
  } else if (weather === 'rain') {
    if (isDarkSky) {
      grad.addColorStop(0, '#02040a');
      grad.addColorStop(0.55, '#0b1220');
      grad.addColorStop(1, '#162032');
    } else {
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.5, '#334155');
      grad.addColorStop(1, '#475569');
    }
  } else if (weather === 'fog') {
    if (isDarkSky) {
      grad.addColorStop(0, '#0b1320');
      grad.addColorStop(0.55, '#1e293b');
      grad.addColorStop(1, '#334155');
    } else {
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(0.55, '#cbd5e1');
      grad.addColorStop(1, '#e2e8f0');
    }
  } else if (weather === 'cloudy') {
    if (isDarkSky) {
      grad.addColorStop(0, '#050812');
      grad.addColorStop(0.55, '#111827');
      grad.addColorStop(1, '#1e293b');
    } else if (isWarmHorizon) {
      grad.addColorStop(0, '#3b3252');
      grad.addColorStop(0.55, '#64546b');
      grad.addColorStop(1, '#9a7b78');
    } else {
      grad.addColorStop(0, '#475569');
      grad.addColorStop(0.55, '#64748b');
      grad.addColorStop(1, '#94a3b8');
    }
  } else {
    if (timeOfDay === 'midnight') {
      grad.addColorStop(0, '#01030d');
      grad.addColorStop(0.55, '#090d1b');
      grad.addColorStop(1, '#131b2e');
    } else if (timeOfDay === 'night') {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.55, '#0f172a');
      grad.addColorStop(1, '#1e293b');
    } else if (timeOfDay === 'sunrise') {
      grad.addColorStop(0, '#1e3a8a');
      grad.addColorStop(0.38, '#ea580c');
      grad.addColorStop(0.7, '#fbbf24');
      grad.addColorStop(1, '#fef3c7');
    } else if (timeOfDay === 'sunset') {
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(0.35, '#9a3412');
      grad.addColorStop(0.65, '#f97316');
      grad.addColorStop(1, '#fed7aa');
    } else if (timeOfDay === 'afternoon') {
      grad.addColorStop(0, '#0369a1');
      grad.addColorStop(0.45, '#0ea5e9');
      grad.addColorStop(0.78, '#fde68a');
      grad.addColorStop(1, '#fef9c3');
    } else {
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.45, '#38bdf8');
      grad.addColorStop(0.8, '#bae6fd');
      grad.addColorStop(1, '#e0f2fe');
    }
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  if (isDarkSky && weather !== 'rain' && weather !== 'thunderstorm' && weather !== 'fog') {
    const starCount = timeOfDay === 'midnight' ? 240 : 180;
    for (let i = 0; i < starCount; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 125;
      const alpha = 0.25 + Math.random() * 0.7;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(sx, sy, 1.3, 1.3);
    }
  }

  const cloudCount =
    weather === 'thunderstorm'
      ? 62
      : weather === 'rain'
      ? 45
      : weather === 'cloudy'
      ? 38
      : weather === 'fog'
      ? 28
      : 16;
  for (let i = 0; i < cloudCount; i++) {
    const cx = Math.random() * 512;
    const cy = 22 + Math.random() * 112;
    const rx = 25 + Math.random() * 58;
    const ry = 7 + Math.random() * 16;
    ctx.fillStyle =
      weather === 'thunderstorm'
        ? 'rgba(6, 10, 20, 0.58)'
        : weather === 'rain'
        ? 'rgba(15, 23, 42, 0.45)'
        : weather === 'fog'
        ? 'rgba(226, 232, 240, 0.35)'
        : isDarkSky
        ? 'rgba(30, 41, 59, 0.3)'
        : isWarmHorizon
        ? 'rgba(254, 215, 170, 0.25)'
        : 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createShopSignTexture(
  titleTa: string,
  titleEn: string,
  accentColor: string = '#facc15',
  bgColor: string = '#0f172a'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 28px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(titleTa, 256, 54);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(titleEn, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTerminalBoardTexture(
  nameTa: string,
  nameEn: string,
  platformCount: number = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 238, 1024, 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(nameTa, 512, 92);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${nameEn.toUpperCase()} · TNSTC / SETC TERMINUS`, 512, 154);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`PLATFORMS 1–${platformCount}  |  TICKETS  |  WAITING HALL  |  RESTROOMS`, 512, 208);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBillboardTexture(
  headline: string,
  subline: string,
  bgHex: string = '#7f1d1d',
  accentHex: string = '#fde047'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 40px "Noto Sans Tamil", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(headline, 256, 112);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subline, 256, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSpeedBreakerTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#facc15';
  for (let x = -32; x < 288; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }

  return configureRepeatTexture(canvas, 3, 1, true, anisotropy);
}

export function createDamageTextures(anisotropy: number = 4): {
  dentScratchMap: THREE.CanvasTexture;
  windshieldCrackTex: THREE.CanvasTexture;
  sideWindowCrackTex: THREE.CanvasTexture;
} {
  // 1. Bodywork Scratches, Primer Exposed & Impact Scuff Map
  const scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = 256;
  scratchCanvas.height = 128;
  const sctx = scratchCanvas.getContext('2d')!;
  sctx.clearRect(0, 0, 256, 128);

  // Dark crumpled crease & rubber transfer smudges
  for (let i = 0; i < 12; i++) {
    const gx = 20 + ((i * 53) % 210);
    const gy = 18 + ((i * 29) % 92);
    const grad = sctx.createRadialGradient(gx, gy, 4, gx, gy, 32);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
    grad.addColorStop(0.55, 'rgba(30, 41, 59, 0.35)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(gx, gy, 32, 0, Math.PI * 2);
    sctx.fill();
  }

  // Metallic scrape gouges
  sctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const x0 = 12 + ((i * 37) % 190);
    const y0 = 16 + ((i * 41) % 96);
    const len = 28 + (i % 5) * 14;
    sctx.strokeStyle = i % 3 === 0 ? 'rgba(203, 213, 225, 0.82)' : 'rgba(17, 24, 39, 0.85)';
    sctx.lineWidth = i % 4 === 0 ? 2.6 : 1.3;
    sctx.beginPath();
    sctx.moveTo(x0, y0);
    sctx.lineTo(x0 + len, y0 + ((i % 3) - 1) * 8);
    sctx.stroke();
  }

  const dentScratchMap = new THREE.CanvasTexture(scratchCanvas);
  dentScratchMap.colorSpace = THREE.SRGBColorSpace;
  dentScratchMap.anisotropy = anisotropy;

  // 2. Laminated Glass Spiderweb Shatter Map
  const glassCanvas = document.createElement('canvas');
  glassCanvas.width = 512;
  glassCanvas.height = 256;
  const gctx = glassCanvas.getContext('2d')!;
  gctx.clearRect(0, 0, 512, 256);

  const drawSpiderweb = (cx: number, cy: number, radius: number, rays: number) => {
    const frost = gctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    frost.addColorStop(0, 'rgba(248, 250, 252, 0.85)');
    frost.addColorStop(0.28, 'rgba(226, 232, 240, 0.36)');
    frost.addColorStop(1, 'rgba(226, 232, 240, 0)');
    gctx.fillStyle = frost;
    gctx.beginPath();
    gctx.arc(cx, cy, radius, 0, Math.PI * 2);
    gctx.fill();

    gctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    for (let r = 0; r < rays; r++) {
      const a = (r / rays) * Math.PI * 2 + (r % 2) * 0.12;
      gctx.lineWidth = r % 3 === 0 ? 1.8 : 1.1;
      gctx.beginPath();
      gctx.moveTo(cx, cy);
      const midR = radius * 0.55;
      const endR = radius * (0.72 + (r % 4) * 0.08);
      gctx.lineTo(cx + Math.cos(a + 0.06) * midR, cy + Math.sin(a + 0.06) * midR);
      gctx.lineTo(cx + Math.cos(a) * endR, cy + Math.sin(a) * endR);
      gctx.stroke();
    }

    gctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
    gctx.lineWidth = 1.1;
    [0.24, 0.48, 0.72].forEach((scale) => {
      gctx.beginPath();
      gctx.arc(cx, cy, radius * scale, 0, Math.PI * 2);
      gctx.stroke();
    });
  };

  drawSpiderweb(175, 138, 108, 16);
  drawSpiderweb(362, 104, 84, 13);

  const windshieldCrackTex = new THREE.CanvasTexture(glassCanvas);
  windshieldCrackTex.colorSpace = THREE.SRGBColorSpace;
  windshieldCrackTex.anisotropy = anisotropy;

  // 3. Long Passenger Side-Glazing Shatter Strips
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 512;
  sideCanvas.height = 128;
  const sideCtx = sideCanvas.getContext('2d')!;
  sideCtx.clearRect(0, 0, 512, 128);
  const drawSideSpider = (cx: number, cy: number, radius: number) => {
    const g = sideCtx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    g.addColorStop(0, 'rgba(248, 250, 252, 0.88)');
    g.addColorStop(0.32, 'rgba(203, 213, 225, 0.4)');
    g.addColorStop(1, 'rgba(203, 213, 225, 0)');
    sideCtx.fillStyle = g;
    sideCtx.beginPath();
    sideCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    sideCtx.fill();
    sideCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    for (let r = 0; r < 14; r++) {
      const a = (r / 14) * Math.PI * 2;
      sideCtx.lineWidth = r % 3 === 0 ? 1.7 : 1.0;
      sideCtx.beginPath();
      sideCtx.moveTo(cx, cy);
      sideCtx.lineTo(cx + Math.cos(a) * radius * 0.9, cy + Math.sin(a) * radius * 0.85);
      sideCtx.stroke();
    }
  };
  drawSideSpider(148, 66, 56);
  drawSideSpider(342, 58, 48);
  const sideWindowCrackTex = new THREE.CanvasTexture(sideCanvas);
  sideWindowCrackTex.colorSpace = THREE.SRGBColorSpace;
  sideWindowCrackTex.anisotropy = anisotropy;

  return { dentScratchMap, windshieldCrackTex, sideWindowCrackTex };
}

export function createBusFloorTexture(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Heavy-duty charcoal anti-slip PVC commercial bus flooring
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  // Subtle mineral vinyl flecks (authentic Tarabus/Tarkett commercial flooring look)
  let seed = 9187;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2200; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    ctx.fillStyle = rand() > 0.65 ? '#2d333f' : rand() > 0.3 ? '#3b4252' : '#111419';
    ctx.fillRect(x, y, 2, 2);
  }

  // Raised circular coin / diamond anti-slip traction studs
  for (let y = 8; y < size; y += 16) {
    const offset = ((y / 16) % 2) * 8;
    for (let x = 8; x < size; x += 16) {
      const px = (x + offset) % size;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.arc(px, y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = '#b8b8b8';
      bctx.beginPath();
      bctx.arc(px, y, 3.4, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const map = configureRepeatTexture(canvas, 3, 10, true, anisotropy);
  const bumpMap = configureRepeatTexture(bumpCanvas, 3, 10, false, anisotropy);
  return { map, bumpMap };
}

export function createSeatFabricTexture(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Neutral silver-ivory base so Three.js material.color multiplies cleanly for any upholstery
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle moquette weave warp & weft threads
  let seed = 7319;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const shade = nextRand();
      ctx.fillStyle = shade > 0.65 ? 'rgba(255,255,255,0.22)' : shade < 0.35 ? 'rgba(15,23,42,0.14)' : 'rgba(148,163,184,0.10)';
      ctx.fillRect(x, y, 3, 2);
      bctx.fillStyle = shade > 0.5 ? '#969696' : '#6e6e6e';
      bctx.fillRect(x, y, 2, 2);
    }
  }

  // Ribbed quilted diamond stitch pattern + commercial jacquard grain
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 2.0;
  bctx.strokeStyle = '#484848';
  bctx.lineWidth = 2.4;

  for (let i = -size; i < size * 2; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + size, size);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(i + size, 0);
    bctx.lineTo(i, size);
    bctx.stroke();
  }

  // Subtle vertical pleated stitching ribs + center bolster highlight
  for (let x = 0; x < size; x += 64) {
    const grad = ctx.createLinearGradient(x, 0, x + 64, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.12)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 64, size);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(x, 0, 2, size);
    bctx.fillStyle = '#3a3a3a';
    bctx.fillRect(x, 0, 3, size);
  }

  const map = configureRepeatTexture(canvas, 2, 2, true, anisotropy);
  const bumpMap = configureRepeatTexture(bumpCanvas, 2, 2, false, anisotropy);
  return { map, bumpMap };
}

export function createInteriorPanelTexture(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Clean light pearl-ivory commercial ABS / FRP bus ceiling & side trim paneling
  ctx.fillStyle = '#dde3ea';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle modular panel joints
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  bctx.strokeStyle = '#484848';
  bctx.lineWidth = 2.5;
  bctx.strokeRect(2, 2, size - 4, size - 4);
  bctx.beginPath();
  bctx.moveTo(0, size / 2);
  bctx.lineTo(size, size / 2);
  bctx.stroke();

  // Micro acoustic perforations
  ctx.fillStyle = 'rgba(71, 85, 105, 0.14)';
  for (let y = 14; y < size; y += 18) {
    for (let x = 14; x < size; x += 18) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const map = configureRepeatTexture(canvas, 2, 6, true, anisotropy);
  const bumpMap = configureRepeatTexture(bumpCanvas, 2, 6, false, anisotropy);
  return { map, bumpMap };
}

export function createEmergencyExitSignTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 250, 58);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('EMERGENCY EXIT', 128, 22);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('அவசர வழி', 128, 45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTempleGopuramTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm sandstone / ochre lime base
  ctx.fillStyle = '#e7cba9';
  ctx.fillRect(0, 0, size, size);

  const tierColors = ['#ea580c', '#facc15', '#0284c7', '#dc2626', '#10b981', '#d97706'];
  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.fillStyle = r % 2 === 0 ? '#f5d0a9' : '#d6b08c';
    ctx.fillRect(0, y, size, rowH);

    // Horizontal sculpted cornice moulding band
    ctx.fillStyle = tierColors[r % tierColors.length];
    ctx.fillRect(0, y, size, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(0, y + 8, size, 3);

    // Sculpted Dravidian kudu / niche arches across tier
    for (let x = 12; x < size - 16; x += 32) {
      ctx.fillStyle = tierColors[(r + Math.floor(x / 32)) % tierColors.length];
      ctx.fillRect(x, y + 14, 18, rowH - 18);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(x + 4, y + 18, 10, rowH - 24);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(x + 6, y + 22, 6, rowH - 28);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createTempleWallTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Traditional Tamil Nadu temple vertical kaavi (terracotta red) & vibhuti (chalk white) stripes
  const stripeW = 32;
  for (let x = 0; x < size; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#f8fafc' : '#b91c1c';
    ctx.fillRect(x, 0, stripeW, size - 48);
  }
  // Carved granite base plinth
  ctx.fillStyle = '#57534e';
  ctx.fillRect(0, size - 48, size, 48);
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 3;
  for (let x = 0; x < size; x += 64) {
    ctx.strokeRect(x, size - 48, 64, 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWelcomeArchTexture(titleTa: string, titleEn: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#0c4a6e');
  grad.addColorStop(0.5, '#1e3a8a');
  grad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 192);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 1012, 180);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 42px "Noto Sans Tamil", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`நல்வரவு · ${titleTa}`, 512, 76);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`WELCOME TO ${titleEn.toUpperCase()}`, 512, 140);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createDashLeatherStitchTexture(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#191d24';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  let seed = 8841;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4800; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    ctx.fillStyle = rand() > 0.5 ? '#222731' : '#12151a';
    ctx.fillRect(x, y, 2, 2);
    bctx.fillStyle = rand() > 0.5 ? '#9c9c9c' : '#656565';
    bctx.fillRect(x, y, 2, 2);
  }

  // Twin automotive saddle-stitch seams
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  bctx.strokeStyle = '#c4c4c4';
  bctx.lineWidth = 2;
  bctx.setLineDash([6, 4]);
  for (const sy of [22, 234]) {
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(size, sy);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, sy);
    bctx.lineTo(size, sy);
    bctx.stroke();
  }
  ctx.setLineDash([]);
  bctx.setLineDash([]);

  const map = configureRepeatTexture(canvas, 3, 1, true, anisotropy);
  const bumpMap = configureRepeatTexture(bumpCanvas, 3, 1, false, anisotropy);
  return { map, bumpMap };
}

export function createWoodTrimTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size * 0.4);
  grad.addColorStop(0, '#5c260e');
  grad.addColorStop(0.5, '#783515');
  grad.addColorStop(1, '#4a1c08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let seed = 3191;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(28, 10, 3, 0.48)' : 'rgba(180, 95, 42, 0.24)';
    ctx.lineWidth = 1.5 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.33,
      y + (rand() - 0.5) * 18,
      size * 0.66,
      y + (rand() - 0.5) * 18,
      size,
      y + (rand() - 0.5) * 8
    );
    ctx.stroke();
  }

  return configureRepeatTexture(canvas, 2, 1, true, anisotropy);
}

export function createCurtainFabricTexture(anisotropy: number = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#f8f0d8';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Soft vertical accordion curtain pleats
  for (let x = 0; x < size; x += 32) {
    const grad = ctx.createLinearGradient(x, 0, x + 32, 0);
    grad.addColorStop(0, '#c8b68c');
    grad.addColorStop(0.45, '#fef9e7');
    grad.addColorStop(0.55, '#fffdf5');
    grad.addColorStop(1, '#c2af84');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 32, size);

    const bgrad = bctx.createLinearGradient(x, 0, x + 32, 0);
    bgrad.addColorStop(0, '#444444');
    bgrad.addColorStop(0.5, '#c8c8c8');
    bgrad.addColorStop(1, '#444444');
    bctx.fillStyle = bgrad;
    bctx.fillRect(x, 0, 32, size);
  }

  // Subtle woven golden border trim along top and bottom hems
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, 0, size, 12);
  ctx.fillRect(0, size - 14, size, 14);

  const map = configureRepeatTexture(canvas, 2, 1, true, anisotropy);
  const bumpMap = configureRepeatTexture(bumpCanvas, 2, 1, false, anisotropy);
  return { map, bumpMap };
}

export function createHGateCapTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f131a';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();

  // H-gate tracks (R, 1-2, 3-4, 5-6)
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(26, 64);
  ctx.lineTo(102, 64);
  for (const gx of [26, 52, 76, 102]) {
    ctx.moveTo(gx, gx === 26 ? 34 : 34);
    ctx.lineTo(gx, gx === 26 ? 64 : 94);
  }
  ctx.stroke();

  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('R', 26, 22);

  ctx.fillStyle = '#f8fafc';
  ctx.fillText('1', 52, 22);
  ctx.fillText('3', 76, 22);
  ctx.fillText('5', 102, 22);
  ctx.fillText('2', 52, 106);
  ctx.fillText('4', 76, 106);
  ctx.fillText('6', 102, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRadioHeadUnitTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 152);

  // Backlit OLED radio/PA screen
  ctx.fillStyle = '#041424';
  ctx.fillRect(108, 22, 286, 86);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2;
  ctx.strokeRect(108, 22, 286, 86);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('104.8 FM', 124, 56);
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('KOVAI AIR · PA MIC RDY', 124, 88);

  // Preset buttons row
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(114 + i * 46, 118, 38, 24);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(114 + i * 46, 118, 38, 24);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 133 + i * 46, 134);
    ctx.fillStyle = '#1e293b';
  }

  // Rotary knob ticks left & right
  for (const kx of [54, 456]) {
    ctx.beginPath();
    ctx.arc(kx, 80, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFastagStickerTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 74, 256, 22);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NHAI FASTag', 128, 19);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('CLASS 4 · TN BUS', 128, 56);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('RFID ELECTRONIC TOLL', 128, 89);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createDigitalClockFaceTexture(anisotropy: number = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 90);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('08:45 AM', 128, 46);
  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('27°C · TRIP OK', 128, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}



