import * as THREE from 'three';
import { EffectivePack } from './types';

export interface PackMaterialSet {
  panel: THREE.MeshStandardMaterial;
  panelAlt: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  trimDark: THREE.MeshStandardMaterial;
  woodOrBulkhead: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  awning: THREE.MeshStandardMaterial;
  emissiveStrip: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  crate: THREE.MeshStandardMaterial;
  terminalScreen: THREE.MeshStandardMaterial;
  beaconLens: THREE.MeshStandardMaterial;
}

export interface TextureAndMaterialLibrary {
  packs: Record<EffectivePack, PackMaterialSet>;
  ghostValid: THREE.MeshStandardMaterial;
  ghostTrim: THREE.MeshStandardMaterial;
  deleteHighlight: THREE.MeshStandardMaterial;
  terrainMat: THREE.MeshStandardMaterial;
  oceanMat: THREE.MeshStandardMaterial;
  cliffMat: THREE.MeshStandardMaterial;
  skyTexture: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  setLowResFiltering: (lowRes: boolean) => void;
  dispose: () => void;
}

/** Deterministic pseudo-random generator for clean, repeatable canvas textures */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function addFineGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  amount: number,
  warmTint = false
) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const rng = mulberry32(seed);
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n + (warmTint ? 2 : 0)));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n - (warmTint ? 2 : 0)));
  }
  ctx.putImageData(img, 0, 0);
}

/** 1. Frontier Sci-Fi Composite Panel (matte off-white / warm sand with panel lines & subtle weathering) */
function createFrontierPanelTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  // Base warm off-white matte composite
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#ebe5d8');
  grad.addColorStop(0.55, '#e2dacb');
  grad.addColorStop(1, '#d3cab8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle horizontal architectural band
  ctx.fillStyle = 'rgba(130, 120, 105, 0.09)';
  ctx.fillRect(0, S * 0.72, S, S * 0.28);

  addFineGrain(ctx, S, S, 101, 14, true);

  // Bump base
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, S, S);
  addFineGrain(bctx, S, S, 102, 10);

  // Crisp recessed matte panel seams
  const drawSeamH = (y: number, width = 3) => {
    ctx.fillStyle = 'rgba(72, 68, 62, 0.42)';
    ctx.fillRect(0, y, S, width);
    ctx.fillStyle = 'rgba(255, 252, 245, 0.35)';
    ctx.fillRect(0, y + width, S, 2);

    bctx.fillStyle = '#303030';
    bctx.fillRect(0, y, S, width);
  };
  const drawSeamV = (x: number, width = 3) => {
    ctx.fillStyle = 'rgba(72, 68, 62, 0.36)';
    ctx.fillRect(x, 0, width, S);
    ctx.fillStyle = 'rgba(255, 252, 245, 0.28)';
    ctx.fillRect(x + width, 0, 2, S);

    bctx.fillStyle = '#383838';
    bctx.fillRect(x, 0, width, S);
  };

  drawSeamH(12, 3);
  drawSeamH(Math.floor(S * 0.34), 3);
  drawSeamH(Math.floor(S * 0.72), 4);
  drawSeamH(S - 16, 3);
  drawSeamV(8, 2);
  drawSeamV(S - 10, 2);
  drawSeamV(S / 2 - 1, 2);

  // Flush technical fastener dots near panel corners
  const rivets = [
    [28, 30],
    [S - 28, 30],
    [28, S * 0.34 - 16],
    [S - 28, S * 0.34 - 16],
    [28, S * 0.34 + 22],
    [S - 28, S * 0.34 + 22],
    [28, S * 0.72 - 16],
    [S - 28, S * 0.72 - 16],
    [28, S * 0.72 + 22],
    [S - 28, S * 0.72 + 22],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = 'rgba(85, 82, 76, 0.45)';
    ctx.beginPath();
    ctx.arc(rx, ry, 3, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = '#404040';
    bctx.beginPath();
    bctx.arc(rx, ry, 3, 0, Math.PI * 2);
    bctx.fill();
  }

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 2. Frontier Floor Deck Plate */
function createFrontierFloorTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = '#c8c2b6';
  ctx.fillRect(0, 0, S, S);
  addFineGrain(ctx, S, S, 201, 18, true);

  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, S, S);
  addFineGrain(bctx, S, S, 202, 16);

  // Subtle recessed inner deck border
  ctx.strokeStyle = 'rgba(65, 68, 72, 0.48)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, S - 20, S - 20);
  bctx.strokeStyle = '#323232';
  bctx.lineWidth = 6;
  bctx.strokeRect(10, 10, S - 20, S - 20);

  // Subtle quad subdivision seams
  ctx.strokeStyle = 'rgba(72, 74, 76, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(S / 2, 10);
  ctx.lineTo(S / 2, S - 10);
  ctx.moveTo(10, S / 2);
  ctx.lineTo(S - 10, S / 2);
  ctx.stroke();

  bctx.strokeStyle = '#484848';
  bctx.lineWidth = 3;
  bctx.beginPath();
  bctx.moveTo(S / 2, 10);
  bctx.lineTo(S / 2, S - 10);
  bctx.moveTo(10, S / 2);
  bctx.lineTo(S - 10, S / 2);
  bctx.stroke();

  // Matte anti-slip micro-grooves inside corners
  ctx.fillStyle = 'rgba(76, 74, 70, 0.16)';
  bctx.fillStyle = '#606060';
  for (let i = 0; i < 6; i++) {
    const offset = 36 + i * 16;
    ctx.fillRect(offset, 34, 8, 28);
    ctx.fillRect(S - offset - 8, S - 62, 8, 28);
    bctx.fillRect(offset, 34, 8, 28);
    bctx.fillRect(S - offset - 8, S - 62, 8, 28);
  }

  // Subtle corner inspection bolt marks
  ctx.fillStyle = 'rgba(55, 60, 66, 0.45)';
  const corners = [
    [24, 24],
    [S - 24, 24],
    [24, S - 24],
    [S - 24, S - 24],
  ];
  for (const [x, y] of corners) {
    ctx.fillRect(x - 4, y - 4, 8, 8);
  }

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 3. Matte Brushed Gunmetal / Slate Steel Trim Strip */
function createBrushedTrimTex(baseHex: string, seed: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(seed);
  // Subtle horizontal brushed grain
  for (let y = 0; y < S; y += 2) {
    const alpha = (rng() - 0.5) * 0.08;
    ctx.fillStyle = alpha > 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${-alpha})`;
    ctx.fillRect(0, y, S, 2);

    const bVal = Math.round(128 + (rng() - 0.5) * 28);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.fillRect(0, y, S, 2);
  }

  // Edge bevel reveal lines
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fillRect(0, 4, S, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, S - 7, S, 4);

  // Subtle seam line & rivets
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(S / 2 - 1, 0, 2, S);
  for (let y = 24; y < S; y += 64) {
    ctx.fillStyle = 'rgba(20, 24, 28, 0.5)';
    ctx.beginPath();
    ctx.arc(S / 2 - 14, y, 2.5, 0, Math.PI * 2);
    ctx.arc(S / 2 + 14, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 4. Coastal Contemporary Warm Stucco Plaster */
function createStuccoTex(
  baseTop: string,
  baseBot: string,
  seed: number
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, baseTop);
  grad.addColorStop(1, baseBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(seed);
  // Organic trowel patches
  for (let i = 0; i < 650; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 6 + rng() * 24;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,252,244,0.055)' : 'rgba(120,104,88,0.045)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = light ? 142 : 114;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
    bctx.beginPath();
    bctx.ellipse(x, y, r * 0.7, r * 0.4, rng() * Math.PI, 0, Math.PI * 2);
    bctx.fill();
  }

  addFineGrain(ctx, S, S, seed + 1, 15, true);
  addFineGrain(bctx, S, S, seed + 2, 24);

  // Subtle architectural expansion joint
  ctx.fillStyle = 'rgba(110, 96, 82, 0.16)';
  ctx.fillRect(0, S - 10, S, 2);
  ctx.fillRect(0, Math.floor(S * 0.78), S, 2);

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 5. Coastal Walnut Wood Slats */
function createWalnutSlatsTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = '#382216';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(404);
  const numSlats = 16;
  const slatW = S / numSlats;

  for (let i = 0; i < numSlats; i++) {
    const x = i * slatW;
    const shade = (rng() - 0.5) * 18;
    const r = Math.round(118 + shade);
    const g = Math.round(77 + shade * 0.7);
    const b = Math.round(52 + shade * 0.5);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x + 2, 0, slatW - 5, S);

    bctx.fillStyle = '#c0c0c0';
    bctx.fillRect(x + 2, 0, slatW - 5, S);

    // Subtle wood grain streaks inside slat
    for (let s = 0; s < 14; s++) {
      const gx = x + 3 + rng() * (slatW - 8);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(42,24,14,0.2)' : 'rgba(168,118,82,0.14)';
      ctx.fillRect(gx, 0, 1.5, S);
    }

    // Warm edge highlight on left of slat
    ctx.fillStyle = 'rgba(210, 168, 128, 0.16)';
    ctx.fillRect(x + 2, 0, 2, S);
  }

  addFineGrain(ctx, S, S, 405, 10, true);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 6. Coastal Travertine / Sunlit Concrete Plaza Paver */
function createCoastalPaverTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = '#e5ddce';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(505);
  const cells = 4;
  const step = S / cells;
  for (let gx = 0; gx < cells; gx++) {
    for (let gy = 0; gy < cells; gy++) {
      const d = (rng() - 0.5) * 10;
      ctx.fillStyle = `rgb(${Math.round(229 + d)}, ${Math.round(220 + d)}, ${Math.round(204 + d)})`;
      ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);
    }
  }

  addFineGrain(ctx, S, S, 506, 15, true);

  // Clean travertine grout joints
  ctx.strokeStyle = 'rgba(132, 120, 104, 0.42)';
  ctx.lineWidth = 4;
  bctx.strokeStyle = '#363636';
  bctx.lineWidth = 4;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(p, 0);
    bctx.lineTo(p, S);
    bctx.moveTo(0, p);
    bctx.lineTo(S, p);
    bctx.stroke();
  }

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 7. Comm Terminal Glowing Retro PSO / Dreamcast Screen */
function createTerminalScreenTex(pack: EffectivePack): THREE.CanvasTexture {
  const W = 256;
  const H = 192;
  const [c, ctx] = makeCanvas(W, H);

  const bg = pack === 'frontier' ? '#13242b' : '#102930';
  const primary = pack === 'frontier' ? '#f0a83e' : '#5fd4c9';
  const secondary = pack === 'frontier' ? '#70c4c2' : '#f2a463';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle CRT scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 1);
  }

  // Border frame
  ctx.strokeStyle = primary;
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Header bar
  ctx.fillStyle = primary;
  ctx.fillRect(16, 16, W - 32, 20);
  ctx.fillStyle = bg;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(pack === 'frontier' ? 'OUTPOST PAD 04' : 'PACIFICA PORT', 24, 30);

  // Orbital radar ring graphic on left
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(68, 108, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(68, 108, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(26, 108);
  ctx.lineTo(110, 108);
  ctx.moveTo(68, 66);
  ctx.lineTo(68, 150);
  ctx.stroke();

  // Status blocks on right
  ctx.fillStyle = primary;
  ctx.fillRect(126, 56, 98, 12);
  ctx.fillStyle = secondary;
  ctx.fillRect(126, 78, 76, 8);
  ctx.fillRect(126, 94, 88, 8);
  ctx.fillRect(126, 110, 62, 8);

  // Bottom bar waveform / landing clearance bars
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? primary : secondary;
    const h = 10 + ((i * 7) % 22);
    ctx.fillRect(126 + i * 13, 158 - h, 8, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 8. Hiroshi Nagai Coastal Sky Dome Gradient */
function createNagaiSkyTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);

  // Top (y=0) is zenith, middle (y=256) is horizon, bottom (y=512) is below horizon
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#1e63ad'); // Deep crisp Nagai cobalt zenith
  grad.addColorStop(0.22, '#3a84cc'); // Bright afternoon azure
  grad.addColorStop(0.39, '#7ab8e3'); // Soft coastal cerulean
  grad.addColorStop(0.47, '#c7e3f1'); // Crisp pale mist just above horizon
  grad.addColorStop(0.505, '#efe7d6'); // Warm sunlit coastal horizon glow
  grad.addColorStop(0.54, '#8dbcd4'); // Distant ocean reflection tint
  grad.addColorStop(1.0, '#6a9db8');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle stylized flat-bottomed Nagai cumulus clouds near horizon band
  const rng = mulberry32(909);
  ctx.fillStyle = 'rgba(255, 251, 244, 0.72)';
  for (let i = 0; i < 18; i++) {
    const cx = rng() * W;
    const baseY = H * (0.425 + rng() * 0.035);
    const w = 26 + rng() * 58;
    const puffs = 3 + Math.floor(rng() * 4);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.6, baseY);
    for (let p = 0; p < puffs; p++) {
      const px = cx - w * 0.45 + (p / (puffs - 1 || 1)) * w * 0.9;
      const pr = 9 + rng() * 14;
      ctx.arc(px, baseY - pr * 0.35, pr, Math.PI, 0, false);
    }
    ctx.lineTo(cx + w * 0.6, baseY);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** 9. Coastal Ground Apron Texture (warm sandstone/coastal concrete grit) */
function createTerrainTex(): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#d4c8b2';
  ctx.fillRect(0, 0, S, S);

  const rng = mulberry32(707);
  for (let i = 0; i < 800; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 4 + rng() * 20;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(242,234,218,0.08)' : 'rgba(148,132,108,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  addFineGrain(ctx, S, S, 708, 16, true);

  // Subtle wide expansion grid on ground apron
  ctx.strokeStyle = 'rgba(130, 118, 102, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, S - 2, S - 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

/** 10. Soft Radial Contact Shadow Texture */
function createContactShadowTex(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const grad = ctx.createRadialGradient(S / 2, S / 2, S * 0.12, S / 2, S / 2, S * 0.48);
  grad.addColorStop(0, 'rgba(32, 42, 54, 0.34)');
  grad.addColorStop(0.6, 'rgba(32, 42, 54, 0.14)');
  grad.addColorStop(1, 'rgba(32, 42, 54, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTextureAndMaterialLibrary(
  renderer: THREE.WebGLRenderer
): TextureAndMaterialLibrary {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const allTextures: THREE.Texture[] = [];
  const allMaterials: THREE.Material[] = [];

  const registerTex = (
    tex: THREE.CanvasTexture,
    isColor: boolean,
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    allTextures.push(tex);
    return tex;
  };

  const registerMat = <T extends THREE.Material>(m: T): T => {
    allMaterials.push(m);
    return m;
  };

  // Generate procedural textures
  const fPanel = createFrontierPanelTex();
  registerTex(fPanel.color, true);
  registerTex(fPanel.bump, false);

  const fFloor = createFrontierFloorTex();
  registerTex(fFloor.color, true);
  registerTex(fFloor.bump, false);

  const fTrim = createBrushedTrimTex('#3b444e', 301);
  registerTex(fTrim.color, true);
  registerTex(fTrim.bump, false);

  const cStucco = createStuccoTex('#f5f0e6', '#eae3d5', 351);
  registerTex(cStucco.color, true);
  registerTex(cStucco.bump, false);

  const cTerra = createStuccoTex('#cf714d', '#ba603e', 361);
  registerTex(cTerra.color, true);
  registerTex(cTerra.bump, false);

  const cWood = createWalnutSlatsTex();
  registerTex(cWood.color, true);
  registerTex(cWood.bump, false);

  const cFloor = createCoastalPaverTex();
  registerTex(cFloor.color, true);
  registerTex(cFloor.bump, false);

  const cTrim = createBrushedTrimTex('#475765', 371);
  registerTex(cTrim.color, true);
  registerTex(cTrim.bump, false);

  const fScreenTex = createTerminalScreenTex('frontier');
  allTextures.push(fScreenTex);
  const cScreenTex = createTerminalScreenTex('coastal');
  allTextures.push(cScreenTex);

  const skyTexture = createNagaiSkyTexture();
  allTextures.push(skyTexture);

  const terrainTex = createTerrainTex();
  terrainTex.anisotropy = maxAniso;
  allTextures.push(terrainTex);

  const contactShadowTex = createContactShadowTex();
  allTextures.push(contactShadowTex);

  // Frontier Sci-Fi Pack (strict matte roughness 0.82 - 0.92, vertexColors enabled for corner AO)
  const frontier: PackMaterialSet = {
    panel: registerMat(
      new THREE.MeshStandardMaterial({
        map: fPanel.color,
        bumpMap: fPanel.bump,
        bumpScale: 0.015,
        roughness: 0.87,
        metalness: 0.04,
        vertexColors: true,
      })
    ),
    panelAlt: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xd4cab8,
        map: fPanel.color,
        bumpMap: fPanel.bump,
        bumpScale: 0.014,
        roughness: 0.89,
        metalness: 0.05,
        vertexColors: true,
      })
    ),
    floor: registerMat(
      new THREE.MeshStandardMaterial({
        map: fFloor.color,
        bumpMap: fFloor.bump,
        bumpScale: 0.018,
        roughness: 0.86,
        metalness: 0.06,
        vertexColors: true,
      })
    ),
    trim: registerMat(
      new THREE.MeshStandardMaterial({
        map: fTrim.color,
        bumpMap: fTrim.bump,
        bumpScale: 0.012,
        roughness: 0.82,
        metalness: 0.22,
        vertexColors: true,
      })
    ),
    trimDark: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c343d,
        bumpMap: fTrim.bump,
        bumpScale: 0.01,
        roughness: 0.84,
        metalness: 0.18,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x56606a,
        map: fTrim.color,
        bumpMap: fTrim.bump,
        bumpScale: 0.014,
        roughness: 0.84,
        metalness: 0.18,
        vertexColors: true,
      })
    ),
    accent: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xd98a2e,
        roughness: 0.84,
        metalness: 0.05,
        vertexColors: true,
      })
    ),
    awning: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x5d6a73,
        map: fTrim.color,
        roughness: 0.86,
        metalness: 0.14,
        vertexColors: true,
      })
    ),
    emissiveStrip: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4ae44,
        emissive: 0xd9831a,
        emissiveIntensity: 0.65,
        roughness: 0.82,
        metalness: 0.02,
      })
    ),
    glass: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x486d78,
        roughness: 0.34,
        metalness: 0.1,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      })
    ),
    crate: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2a26b,
        map: fPanel.color,
        roughness: 0.88,
        metalness: 0.05,
        vertexColors: true,
      })
    ),
    terminalScreen: registerMat(
      new THREE.MeshStandardMaterial({
        map: fScreenTex,
        emissiveMap: fScreenTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.82,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
    beaconLens: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb84d,
        emissive: 0xe68a1e,
        emissiveIntensity: 1.0,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // Coastal Contemporary Pack (Pacifica Starport / Hiroshi Nagai)
  const coastal: PackMaterialSet = {
    panel: registerMat(
      new THREE.MeshStandardMaterial({
        map: cStucco.color,
        bumpMap: cStucco.bump,
        bumpScale: 0.022,
        roughness: 0.91,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    panelAlt: registerMat(
      new THREE.MeshStandardMaterial({
        map: cTerra.color,
        bumpMap: cTerra.bump,
        bumpScale: 0.02,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    floor: registerMat(
      new THREE.MeshStandardMaterial({
        map: cFloor.color,
        bumpMap: cFloor.bump,
        bumpScale: 0.016,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    trim: registerMat(
      new THREE.MeshStandardMaterial({
        map: cTrim.color,
        bumpMap: cTrim.bump,
        bumpScale: 0.01,
        roughness: 0.83,
        metalness: 0.16,
        vertexColors: true,
      })
    ),
    trimDark: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x354552,
        roughness: 0.84,
        metalness: 0.14,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: registerMat(
      new THREE.MeshStandardMaterial({
        map: cWood.color,
        bumpMap: cWood.bump,
        bumpScale: 0.024,
        roughness: 0.85,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    accent: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xd99247,
        roughness: 0.87,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    awning: registerMat(
      new THREE.MeshStandardMaterial({
        map: cTerra.color,
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    emissiveStrip: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x62c2bc,
        emissive: 0x3fa39e,
        emissiveIntensity: 0.58,
        roughness: 0.83,
        metalness: 0.0,
      })
    ),
    glass: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c8a91,
        roughness: 0.28,
        metalness: 0.08,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    ),
    crate: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0xe9e1d2,
        map: cStucco.color,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    terminalScreen: registerMat(
      new THREE.MeshStandardMaterial({
        map: cScreenTex,
        emissiveMap: cScreenTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.82,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
    beaconLens: registerMat(
      new THREE.MeshStandardMaterial({
        color: 0x56d1c6,
        emissive: 0x2ea69e,
        emissiveIntensity: 0.95,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // Ghost & Delete Highlight Materials
  const ghostValid = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x45b8b0,
      emissive: 0x1d6c68,
      emissiveIntensity: 0.35,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );

  const ghostTrim = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6a645,
      emissive: 0x996018,
      emissiveIntensity: 0.35,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
  );

  const deleteHighlight = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xd95848,
      emissive: 0xa62f22,
      emissiveIntensity: 0.4,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );

  // Environment Materials (strictly matte coastal Nagai palette)
  const terrainMat = registerMat(
    new THREE.MeshStandardMaterial({
      map: terrainTex,
      color: 0xe6dcc9,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const oceanMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b8ea8,
      roughness: 0.65,
      metalness: 0.05,
    })
  );

  const cliffMat = registerMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2ab8e,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const setLowResFiltering = (lowRes: boolean) => {
    for (const tex of allTextures) {
      if (tex === skyTexture || tex === contactShadowTex) continue;
      tex.magFilter = lowRes ? THREE.NearestFilter : THREE.LinearFilter;
      tex.minFilter = lowRes ? THREE.NearestMipmapLinearFilter : THREE.LinearMipmapLinearFilter;
      tex.anisotropy = lowRes ? 1 : maxAniso;
      tex.needsUpdate = true;
    }
  };

  return {
    packs: { frontier, coastal },
    ghostValid,
    ghostTrim,
    deleteHighlight,
    terrainMat,
    oceanMat,
    cliffMat,
    skyTexture,
    contactShadowTex,
    setLowResFiltering,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
