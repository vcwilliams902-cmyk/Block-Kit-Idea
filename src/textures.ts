import * as THREE from 'three';
import { EffectivePack } from './types';

export interface PackMaterialSet {
  panel: THREE.MeshStandardMaterial;
  panelAlt: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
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

/** 1. Frontier Sci-Fi Composite Panel */
function createFrontierPanelTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#ebe5d8');
  grad.addColorStop(0.55, '#e2dacb');
  grad.addColorStop(1, '#d3cab8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  ctx.fillStyle = 'rgba(130, 120, 105, 0.09)';
  ctx.fillRect(0, S * 0.72, S, S * 0.28);
  addFineGrain(ctx, S, S, 101, 14, true);

  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, S, S);
  addFineGrain(bctx, S, S, 102, 10);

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

/** 2. Frontier / Industrial Floor Deck Plate */
function createDeckPlateTex(baseHex: string, seed: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  addFineGrain(ctx, S, S, seed, 18, true);

  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, S, S);
  addFineGrain(bctx, S, S, seed + 1, 16);

  ctx.strokeStyle = 'rgba(48, 54, 60, 0.48)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, S - 20, S - 20);
  bctx.strokeStyle = '#323232';
  bctx.lineWidth = 6;
  bctx.strokeRect(10, 10, S - 20, S - 20);

  ctx.strokeStyle = 'rgba(58, 64, 70, 0.28)';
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

  ctx.fillStyle = 'rgba(60, 62, 66, 0.18)';
  bctx.fillStyle = '#606060';
  for (let i = 0; i < 6; i++) {
    const offset = 36 + i * 16;
    ctx.fillRect(offset, 34, 8, 28);
    ctx.fillRect(S - offset - 8, S - 62, 8, 28);
    bctx.fillRect(offset, 34, 8, 28);
    bctx.fillRect(S - offset - 8, S - 62, 8, 28);
  }

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 3. Matte Brushed Metal Trim Strip */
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
  for (let y = 0; y < S; y += 2) {
    const alpha = (rng() - 0.5) * 0.08;
    ctx.fillStyle = alpha > 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${-alpha})`;
    ctx.fillRect(0, y, S, 2);
    const bVal = Math.round(128 + (rng() - 0.5) * 28);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.fillRect(0, y, S, 2);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fillRect(0, 4, S, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, S - 7, S, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(S / 2 - 1, 0, 2, S);

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 4. Matte Stucco / Architectural Precast Concrete Plaster */
function createStuccoTex(
  baseTop: string,
  baseBot: string,
  seed: number,
  gridLines = false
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
  for (let i = 0; i < 620; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 6 + rng() * 22;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,252,244,0.055)' : 'rgba(110,104,96,0.045)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = light ? 142 : 114;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
    bctx.beginPath();
    bctx.ellipse(x, y, r * 0.7, r * 0.4, rng() * Math.PI, 0, Math.PI * 2);
    bctx.fill();
  }

  addFineGrain(ctx, S, S, seed + 1, 14, !gridLines);
  addFineGrain(bctx, S, S, seed + 2, 22);

  if (gridLines) {
    // Crisp architectural precast concrete / modern office panel reveals
    ctx.strokeStyle = 'rgba(70, 82, 92, 0.25)';
    ctx.lineWidth = 3;
    bctx.strokeStyle = '#3c3c3c';
    bctx.lineWidth = 3;
    for (const p of [S * 0.25, S * 0.5, S * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(S, p);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, p);
      bctx.lineTo(S, p);
      bctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(S * 0.5, 0);
    ctx.lineTo(S * 0.5, S);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(110, 96, 82, 0.16)';
    ctx.fillRect(0, S - 10, S, 2);
    ctx.fillRect(0, Math.floor(S * 0.78), S, 2);
  }

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 5. Wood Slats / Rough-Hewn Timber Texture */
function createWoodSlatsTex(
  rBase: number,
  gBase: number,
  bBase: number,
  numSlats: number,
  seed: number
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = `rgb(${Math.max(15, rBase - 62)},${Math.max(10, gBase - 45)},${Math.max(8, bBase - 32)})`;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#242424';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(seed);
  const slatW = S / numSlats;

  for (let i = 0; i < numSlats; i++) {
    const x = i * slatW;
    const shade = (rng() - 0.5) * 18;
    const r = Math.min(255, Math.max(0, Math.round(rBase + shade)));
    const g = Math.min(255, Math.max(0, Math.round(gBase + shade * 0.75)));
    const b = Math.min(255, Math.max(0, Math.round(bBase + shade * 0.55)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x + 2, 0, slatW - 5, S);

    bctx.fillStyle = '#c0c0c0';
    bctx.fillRect(x + 2, 0, slatW - 5, S);

    for (let s = 0; s < 14; s++) {
      const gx = x + 3 + rng() * Math.max(2, slatW - 8);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(28,16,10,0.22)' : 'rgba(215,175,135,0.12)';
      ctx.fillRect(gx, 0, 1.5, S);
    }
    ctx.fillStyle = 'rgba(225, 190, 150, 0.14)';
    ctx.fillRect(x + 2, 0, 2, S);
  }

  addFineGrain(ctx, S, S, seed + 1, 10, true);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 6. Paver / Terrazzo / Tile Grid Floor */
function createPaverTex(
  rBase: number,
  gBase: number,
  bBase: number,
  cells: number,
  seed: number
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = `rgb(${rBase},${gBase},${bBase})`;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(seed);
  const step = S / cells;
  for (let gx = 0; gx < cells; gx++) {
    for (let gy = 0; gy < cells; gy++) {
      const d = (rng() - 0.5) * 14;
      ctx.fillStyle = `rgb(${Math.round(rBase + d)}, ${Math.round(gBase + d)}, ${Math.round(bBase + d)})`;
      ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);
    }
  }
  addFineGrain(ctx, S, S, seed + 1, 14, true);

  ctx.strokeStyle = 'rgba(90, 86, 80, 0.38)';
  ctx.lineWidth = 4;
  bctx.strokeStyle = '#383838';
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

/** 7. Running-Bond Kiln Brick Wall (Brick Building pack) */
function createBrickTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  // Warm lime mortar background
  ctx.fillStyle = '#cfc5b6';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#363636';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(612);
  const rows = 16;
  const cols = 8;
  const rowH = S / rows;
  const colW = S / cols;
  const mortar = 3.5;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const v = (rng() - 0.5) * 28;
      const warm = rng() > 0.72 ? 14 : 0;
      const rr = Math.min(255, Math.max(0, Math.round(156 + v + warm)));
      const gg = Math.min(255, Math.max(0, Math.round(80 + v * 0.55 + warm * 0.4)));
      const bb = Math.min(255, Math.max(0, Math.round(62 + v * 0.4)));
      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, rowH - mortar);

      const bv = Math.round(188 + (rng() - 0.5) * 24);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, rowH - mortar);
    }
  }

  addFineGrain(ctx, S, S, 613, 18, true);
  addFineGrain(bctx, S, S, 614, 18);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 8. Suburban Horizontal Clapboard Siding */
function createClapboardTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const planks = 14;
  const plankH = S / planks;

  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const grad = ctx.createLinearGradient(0, y, 0, y + plankH);
    grad.addColorStop(0.0, '#f0ece1');
    grad.addColorStop(0.84, '#e2ddd0');
    grad.addColorStop(0.92, '#b9b2a4');
    grad.addColorStop(1.0, '#cec7b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, S, plankH);

    const bgrad = bctx.createLinearGradient(0, y, 0, y + plankH);
    bgrad.addColorStop(0.0, '#d8d8d8');
    bgrad.addColorStop(0.86, '#909090');
    bgrad.addColorStop(0.93, '#2c2c2c');
    bgrad.addColorStop(1.0, '#b0b0b0');
    bctx.fillStyle = bgrad;
    bctx.fillRect(0, y, S, plankH);
  }

  addFineGrain(ctx, S, S, 640, 10, true);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 9. Industrial Corrugated Steel Siding */
function createCorrugatedMetalTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const ribs = 24;
  const ribW = S / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0.0, '#69747c');
    grad.addColorStop(0.32, '#8b969e');
    grad.addColorStop(0.55, '#7c878f');
    grad.addColorStop(0.85, '#59636b');
    grad.addColorStop(1.0, '#69747c');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW + 0.5, S);

    const bgrad = bctx.createLinearGradient(x, 0, x + ribW, 0);
    bgrad.addColorStop(0.0, '#505050');
    bgrad.addColorStop(0.35, '#e2e2e2');
    bgrad.addColorStop(0.75, '#424242');
    bgrad.addColorStop(1.0, '#505050');
    bctx.fillStyle = bgrad;
    bctx.fillRect(x, 0, ribW + 0.5, S);
  }

  // Subtle horizontal sheet lap seam & weathering streak
  ctx.fillStyle = 'rgba(42, 46, 50, 0.35)';
  ctx.fillRect(0, S * 0.5, S, 4);
  ctx.fillStyle = 'rgba(118, 72, 46, 0.14)';
  ctx.fillRect(0, S * 0.78, S, S * 0.22);

  addFineGrain(ctx, S, S, 670, 16);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 10. Medieval / European Half-Timbered Plaster & Cobble Stone */
function createMedievalTimberPlasterTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  // Warm aged lime plaster base
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#ebe2ce');
  grad.addColorStop(1, '#d7cbb4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#929292';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(710);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,238,0.06)' : 'rgba(110,94,72,0.06)';
    ctx.beginPath();
    ctx.arc(rng() * S, rng() * S, 6 + rng() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  addFineGrain(ctx, S, S, 711, 18, true);

  // Dark rough-hewn European half-timbering frame & cross-braces
  const drawBeam = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    ctx.strokeStyle = '#533a27';
    ctx.lineWidth = w;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(28, 18, 11, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + w * 0.45);
    ctx.lineTo(x2, y2 + w * 0.45);
    ctx.stroke();

    bctx.strokeStyle = '#d4d4d4';
    bctx.lineWidth = w;
    bctx.beginPath();
    bctx.moveTo(x1, y1);
    bctx.lineTo(x2, y2);
    bctx.stroke();
  };

  drawBeam(0, 18, S, 18, 32);
  drawBeam(0, S * 0.52, S, S * 0.52, 28);
  drawBeam(0, S - 18, S, S - 18, 32);
  drawBeam(18, 0, 18, S, 30);
  drawBeam(S - 18, 0, S - 18, S, 30);
  drawBeam(S * 0.5, 0, S * 0.5, S, 24);
  // Classic diagonal timber knee-braces
  drawBeam(22, S * 0.52, S * 0.5, 22, 18);
  drawBeam(S - 22, S * 0.52, S * 0.5, 22, 18);

  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 11. Medieval Coursed Ashlar / Cobblestone Floor & Plinth */
function createStoneMasonryTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = '#6f6a60';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#323232';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(722);
  const rows = 8;
  const rowH = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 === 1 ? -28 : 0;
    while (x < S) {
      const w = 52 + rng() * 58;
      const shade = (rng() - 0.5) * 28;
      const warm = (rng() - 0.5) * 10;
      ctx.fillStyle = `rgb(${Math.round(154 + shade + warm)},${Math.round(147 + shade)},${Math.round(135 + shade - warm)})`;
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);

      const bv = Math.round(182 + (rng() - 0.5) * 28);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);
      x += w;
    }
  }

  addFineGrain(ctx, S, S, 723, 20, true);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 12. Roof Shingle / Barrel Clay Tile Texture */
function createRoofShingleTex(
  rBase: number,
  gBase: number,
  bBase: number,
  seed: number
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  ctx.fillStyle = `rgb(${rBase - 25},${gBase - 22},${bBase - 20})`;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, S, S);

  const rng = mulberry32(seed);
  const rows = 12;
  const cols = 10;
  const rh = S / rows;
  const cw = S / cols;

  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 1 ? cw * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + off;
      const y = r * rh;
      const d = (rng() - 0.5) * 20;
      const grad = ctx.createLinearGradient(0, y, 0, y + rh);
      grad.addColorStop(0, `rgb(${Math.round(rBase + d + 8)},${Math.round(gBase + d + 6)},${Math.round(bBase + d + 5)})`);
      grad.addColorStop(0.85, `rgb(${Math.round(rBase + d - 10)},${Math.round(gBase + d - 10)},${Math.round(bBase + d - 10)})`);
      grad.addColorStop(1, `rgb(${Math.round(rBase - 34)},${Math.round(gBase - 30)},${Math.round(bBase - 28)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 1, cw - 4, rh - 2);

      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(x + 2, y + 1, cw - 4, rh - 5);
    }
  }
  addFineGrain(ctx, S, S, seed + 1, 14, true);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 13. Space Ship Corridor Ribbed Hull Bulkhead Plating */
function createShipCorridorTex(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  // Cool matte dove-titanium starship hull panels
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0.0, '#ccd4dc');
  grad.addColorStop(0.55, '#bcc6d0');
  grad.addColorStop(1.0, '#9faab6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, S, S);

  // Recessed technical corridor dado & ribbed padding zone
  ctx.fillStyle = 'rgba(42, 56, 70, 0.16)';
  ctx.fillRect(0, S * 0.62, S, S * 0.38);
  for (let y = Math.floor(S * 0.65); y < S - 24; y += 18) {
    ctx.fillStyle = 'rgba(38, 50, 62, 0.28)';
    ctx.fillRect(24, y, S - 48, 5);
    bctx.fillStyle = '#404040';
    bctx.fillRect(24, y, S - 48, 5);
  }

  // Crisp hull plate seam lines & access panels
  ctx.strokeStyle = 'rgba(40, 52, 66, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 22, S - 36, S * 0.55);
  ctx.beginPath();
  ctx.moveTo(S * 0.5, 22);
  ctx.lineTo(S * 0.5, S * 0.55 + 22);
  ctx.stroke();

  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 4;
  bctx.strokeRect(18, 22, S - 36, S * 0.55);

  // Subtle matte cyan/slate deck stripe
  ctx.fillStyle = 'rgba(72, 168, 182, 0.52)';
  ctx.fillRect(24, S * 0.59, S - 48, 8);

  addFineGrain(ctx, S, S, 780, 10);
  return { color: new THREE.CanvasTexture(c), bump: new THREE.CanvasTexture(bc) };
}

/** 14. Comm Terminal Glowing Retro Screen (custom-styled per genre) */
function createTerminalScreenTex(
  title: string,
  bg: string,
  primary: string,
  secondary: string
): THREE.CanvasTexture {
  const W = 256;
  const H = 192;
  const [c, ctx] = makeCanvas(W, H);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 1);
  }

  ctx.strokeStyle = primary;
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.fillStyle = primary;
  ctx.fillRect(16, 16, W - 32, 20);
  ctx.fillStyle = bg;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(title, 24, 30);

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

  ctx.fillStyle = primary;
  ctx.fillRect(126, 56, 98, 12);
  ctx.fillStyle = secondary;
  ctx.fillRect(126, 78, 76, 8);
  ctx.fillRect(126, 94, 88, 8);
  ctx.fillRect(126, 110, 62, 8);

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? primary : secondary;
    const h = 10 + ((i * 7) % 22);
    ctx.fillRect(126 + i * 13, 158 - h, 8, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 15. Hiroshi Nagai Coastal Sky Dome Gradient */
function createNagaiSkyTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#1e63ad');
  grad.addColorStop(0.22, '#3a84cc');
  grad.addColorStop(0.39, '#7ab8e3');
  grad.addColorStop(0.47, '#c7e3f1');
  grad.addColorStop(0.505, '#efe7d6');
  grad.addColorStop(0.54, '#8dbcd4');
  grad.addColorStop(1.0, '#6a9db8');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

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

/** 16. Coastal Ground Apron Texture */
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

/** 17. Soft Radial Contact Shadow Texture */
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

  const regPair = (
    pair: { color: THREE.CanvasTexture; bump: THREE.CanvasTexture },
    repeatX = 1,
    repeatY = 1
  ) => {
    for (const [tex, isColor] of [
      [pair.color, true],
      [pair.bump, false],
    ] as const) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      allTextures.push(tex);
    }
    return pair;
  };

  const regMat = <T extends THREE.Material>(m: T): T => {
    allMaterials.push(m);
    return m;
  };

  const regScreen = (title: string, bg: string, p: string, s: string) => {
    const tex = createTerminalScreenTex(title, bg, p, s);
    allTextures.push(tex);
    return regMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.82,
        roughness: 0.82,
        metalness: 0.0,
      })
    );
  };

  // Shared procedural texture sets (all matte, zero external URLs)
  const fPanel = regPair(createFrontierPanelTex());
  const fFloor = regPair(createDeckPlateTex('#c8c2b6', 201));
  const fTrim = regPair(createBrushedTrimTex('#3b444e', 301));

  const cStucco = regPair(createStuccoTex('#f5f0e6', '#eae3d5', 351));
  const cTerra = regPair(createStuccoTex('#cf714d', '#ba603e', 361));
  const cWood = regPair(createWoodSlatsTex(118, 77, 52, 16, 404));
  const cFloor = regPair(createPaverTex(229, 220, 204, 4, 505));
  const cTrim = regPair(createBrushedTrimTex('#475765', 371));

  // New Genre Textures
  const oPrecast = regPair(createStuccoTex('#e2e7eb', '#d1d9df', 801, true));
  const oFloor = regPair(createPaverTex(206, 212, 216, 4, 805));
  const oTrim = regPair(createBrushedTrimTex('#2d3640', 809));

  const bBrick = regPair(createBrickTex());
  const bLimestone = regPair(createStuccoTex('#dfd6c4', '#cfc4af', 815));
  const bRoof = regPair(createRoofShingleTex(88, 92, 98, 818));
  const bTrim = regPair(createBrushedTrimTex('#2d3238', 821));

  const sClapboard = regPair(createClapboardTex());
  const sRoof = regPair(createRoofShingleTex(86, 94, 102, 830));
  const sDeckWood = regPair(createWoodSlatsTex(154, 114, 82, 12, 835));
  const sTrimWhite = regPair(createStuccoTex('#f6f3ec', '#ede8dd', 839));

  const iCorrugated = regPair(createCorrugatedMetalTex());
  const iConcrete = regPair(createDeckPlateTex('#989a97', 845));
  const iRustSteel = regPair(createBrushedTrimTex('#6f3f33', 849));
  const iDarkSteel = regPair(createBrushedTrimTex('#363c42', 852));

  const mPlaster = regPair(createMedievalTimberPlasterTex());
  const mStone = regPair(createStoneMasonryTex());
  const mClayRoof = regPair(createRoofShingleTex(164, 82, 58, 860));
  const mOak = regPair(createWoodSlatsTex(86, 60, 42, 8, 865));

  const scHull = regPair(createShipCorridorTex());
  const scDeck = regPair(createDeckPlateTex('#7e8994', 875));
  const scTrim = regPair(createBrushedTrimTex('#313e4c', 879));

  const skyTexture = createNagaiSkyTexture();
  allTextures.push(skyTexture);
  const terrainTex = createTerrainTex();
  terrainTex.anisotropy = maxAniso;
  allTextures.push(terrainTex);
  const contactShadowTex = createContactShadowTex();
  allTextures.push(contactShadowTex);

  // ===========================================================================
  // 1. FRONTIER SCI-FI
  // ===========================================================================
  const frontier: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: fPanel.color,
        bumpMap: fPanel.bump,
        bumpScale: 0.015,
        roughness: 0.87,
        metalness: 0.04,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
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
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: fFloor.color,
        bumpMap: fFloor.bump,
        bumpScale: 0.018,
        roughness: 0.86,
        metalness: 0.06,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc9bfa9,
        map: fPanel.color,
        bumpMap: fPanel.bump,
        bumpScale: 0.016,
        roughness: 0.88,
        metalness: 0.06,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: fTrim.color,
        bumpMap: fTrim.bump,
        bumpScale: 0.012,
        roughness: 0.82,
        metalness: 0.22,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c343d,
        bumpMap: fTrim.bump,
        bumpScale: 0.01,
        roughness: 0.84,
        metalness: 0.18,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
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
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd98a2e,
        roughness: 0.84,
        metalness: 0.05,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x5d6a73,
        map: fTrim.color,
        roughness: 0.86,
        metalness: 0.14,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4ae44,
        emissive: 0xd9831a,
        emissiveIntensity: 0.65,
        roughness: 0.82,
        metalness: 0.02,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x486d78,
        roughness: 0.34,
        metalness: 0.1,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2a26b,
        map: fPanel.color,
        roughness: 0.88,
        metalness: 0.05,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('OUTPOST PAD 04', '#13242b', '#f0a83e', '#70c4c2'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb84d,
        emissive: 0xe68a1e,
        emissiveIntensity: 1.0,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // ===========================================================================
  // 2. COASTAL CONTEMPORARY
  // ===========================================================================
  const coastal: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: cStucco.color,
        bumpMap: cStucco.bump,
        bumpScale: 0.022,
        roughness: 0.91,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
      new THREE.MeshStandardMaterial({
        map: cTerra.color,
        bumpMap: cTerra.bump,
        bumpScale: 0.02,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: cFloor.color,
        bumpMap: cFloor.bump,
        bumpScale: 0.016,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        map: cTerra.color,
        bumpMap: cTerra.bump,
        bumpScale: 0.02,
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: cTrim.color,
        bumpMap: cTrim.bump,
        bumpScale: 0.01,
        roughness: 0.83,
        metalness: 0.16,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x354552,
        roughness: 0.84,
        metalness: 0.14,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
      new THREE.MeshStandardMaterial({
        map: cWood.color,
        bumpMap: cWood.bump,
        bumpScale: 0.024,
        roughness: 0.85,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd99247,
        roughness: 0.87,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        map: cTerra.color,
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x62c2bc,
        emissive: 0x3fa39e,
        emissiveIntensity: 0.58,
        roughness: 0.83,
        metalness: 0.0,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c8a91,
        roughness: 0.28,
        metalness: 0.08,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xe9e1d2,
        map: cStucco.color,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('PACIFICA PORT', '#102930', '#5fd4c9', '#f2a463'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x56d1c6,
        emissive: 0x2ea69e,
        emissiveIntensity: 0.95,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // ===========================================================================
  // 3. MODERN OFFICE
  // ===========================================================================
  const office: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: oPrecast.color,
        bumpMap: oPrecast.bump,
        bumpScale: 0.014,
        roughness: 0.86,
        metalness: 0.03,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa8b4,
        map: oPrecast.color,
        bumpMap: oPrecast.bump,
        bumpScale: 0.012,
        roughness: 0.85,
        metalness: 0.08,
        vertexColors: true,
      })
    ),
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: oFloor.color,
        bumpMap: oFloor.bump,
        bumpScale: 0.012,
        roughness: 0.84,
        metalness: 0.02,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x7e8d99,
        map: oPrecast.color,
        roughness: 0.86,
        metalness: 0.1,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: oTrim.color,
        bumpMap: oTrim.bump,
        bumpScale: 0.01,
        roughness: 0.82,
        metalness: 0.22,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x20272e,
        roughness: 0.83,
        metalness: 0.2,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x627382,
        map: oTrim.color,
        roughness: 0.84,
        metalness: 0.12,
        vertexColors: true,
      })
    ),
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x487694,
        roughness: 0.83,
        metalness: 0.08,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x4f6170,
        map: oTrim.color,
        roughness: 0.84,
        metalness: 0.16,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xddeef5,
        emissive: 0x8cc2d9,
        emissiveIntensity: 0.55,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x4f7d99,
        roughness: 0.24,
        metalness: 0.14,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xbec7ce,
        map: oPrecast.color,
        roughness: 0.86,
        metalness: 0.06,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('PLAZA DIRECTORY', '#162330', '#84c6e8', '#d5e4ee'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x9bd2ec,
        emissive: 0x5aa6cc,
        emissiveIntensity: 0.85,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // ===========================================================================
  // 4. BRICK BUILDING
  // ===========================================================================
  const brick: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: bBrick.color,
        bumpMap: bBrick.bump,
        bumpScale: 0.032,
        roughness: 0.91,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
      new THREE.MeshStandardMaterial({
        map: bLimestone.color,
        bumpMap: bLimestone.bump,
        bumpScale: 0.02,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: cFloor.color,
        color: 0xc9c2b8,
        bumpMap: cFloor.bump,
        bumpScale: 0.018,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        map: bRoof.color,
        bumpMap: bRoof.bump,
        bumpScale: 0.025,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: bTrim.color,
        bumpMap: bTrim.bump,
        bumpScale: 0.012,
        roughness: 0.83,
        metalness: 0.18,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x24282c,
        roughness: 0.85,
        metalness: 0.15,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b5447, // Classic heritage dark forest storefront trim
        roughness: 0.86,
        metalness: 0.02,
        vertexColors: true,
      })
    ),
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd6cab4, // Buff limestone keystone / belt course
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x3d5c4c, // Classic matte hunter-green storefront canvas awning
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4cc7c,
        emissive: 0xd49a3a,
        emissiveIntensity: 0.62,
        roughness: 0.84,
        metalness: 0.0,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x455f66,
        roughness: 0.3,
        metalness: 0.06,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        map: sDeckWood.color,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('METRO TRANSIT', '#1d1c19', '#f2bd63', '#a6c9a8'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xf6cf80,
        emissive: 0xd69b36,
        emissiveIntensity: 0.9,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // ===========================================================================
  // 5. SUBURBAN
  // ===========================================================================
  const suburban: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: sClapboard.color,
        bumpMap: sClapboard.bump,
        bumpScale: 0.026,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xb9c5b8, // Soft matte suburban sage trim/foundation accent
        map: sTrimWhite.color,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: sDeckWood.color,
        bumpMap: sDeckWood.bump,
        bumpScale: 0.024,
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        map: sRoof.color,
        bumpMap: sRoof.bump,
        bumpScale: 0.028,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: sTrimWhite.color,
        bumpMap: sTrimWhite.bump,
        bumpScale: 0.012,
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b5c55, // Matte slate-sage shutters & foundation trim
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
      new THREE.MeshStandardMaterial({
        map: cWood.color,
        bumpMap: cWood.bump,
        bumpScale: 0.022,
        roughness: 0.86,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c7a69, // Classic suburban sage green accent
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x627c6e,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe0a6,
        emissive: 0xe3ad54,
        emissiveIntensity: 0.65,
        roughness: 0.84,
        metalness: 0.0,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x688e9c,
        roughness: 0.28,
        metalness: 0.04,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        map: sDeckWood.color,
        color: 0xd9c2a3,
        roughness: 0.88,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('HOME INTERCOM', '#1b2824', '#a8deb8', '#f2cf88'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe2a3,
        emissive: 0xe0a94c,
        emissiveIntensity: 0.92,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // ===========================================================================
  // 6. INDUSTRIAL
  // ===========================================================================
  const industrial: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: iCorrugated.color,
        bumpMap: iCorrugated.bump,
        bumpScale: 0.03,
        roughness: 0.85,
        metalness: 0.2,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
      new THREE.MeshStandardMaterial({
        map: iConcrete.color,
        bumpMap: iConcrete.bump,
        bumpScale: 0.022,
        roughness: 0.91,
        metalness: 0.02,
        vertexColors: true,
      })
    ),
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: iConcrete.color,
        bumpMap: iConcrete.bump,
        bumpScale: 0.02,
        roughness: 0.89,
        metalness: 0.06,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x6c747a,
        map: iCorrugated.color,
        bumpMap: iCorrugated.bump,
        bumpScale: 0.028,
        roughness: 0.86,
        metalness: 0.18,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: iRustSteel.color,
        bumpMap: iRustSteel.bump,
        bumpScale: 0.018,
        roughness: 0.86,
        metalness: 0.2,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        map: iDarkSteel.color,
        bumpMap: iDarkSteel.bump,
        bumpScale: 0.015,
        roughness: 0.85,
        metalness: 0.22,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b5359,
        map: iDarkSteel.color,
        roughness: 0.86,
        metalness: 0.18,
        vertexColors: true,
      })
    ),
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xd99e26, // Matte industrial safety ochre-yellow
        roughness: 0.85,
        metalness: 0.04,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x6e4337,
        map: iCorrugated.color,
        roughness: 0.87,
        metalness: 0.14,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4b63d,
        emissive: 0xd48e1a,
        emissiveIntensity: 0.7,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c7270,
        roughness: 0.4,
        metalness: 0.05,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x8f744c,
        map: iConcrete.color,
        roughness: 0.88,
        metalness: 0.06,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('PLANT SECTOR 7', '#1c1d18', '#f0b83a', '#9eb878'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb336,
        emissive: 0xd98014,
        emissiveIntensity: 1.0,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // ===========================================================================
  // 7. MEDIEVAL / EUROPEAN
  // ===========================================================================
  const medieval: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: mPlaster.color,
        bumpMap: mPlaster.bump,
        bumpScale: 0.028,
        roughness: 0.92,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
      new THREE.MeshStandardMaterial({
        map: mStone.color,
        bumpMap: mStone.bump,
        bumpScale: 0.032,
        roughness: 0.92,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: mStone.color,
        bumpMap: mStone.bump,
        bumpScale: 0.03,
        roughness: 0.92,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        map: mClayRoof.color,
        bumpMap: mClayRoof.bump,
        bumpScale: 0.03,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: mOak.color,
        bumpMap: mOak.bump,
        bumpScale: 0.026,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b2a1e,
        map: mOak.color,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
      new THREE.MeshStandardMaterial({
        map: mOak.color,
        bumpMap: mOak.bump,
        bumpScale: 0.028,
        roughness: 0.89,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xa6503b, // Warm heritage red-ochre timber accent
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        map: mClayRoof.color,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd185,
        emissive: 0xd99232,
        emissiveIntensity: 0.72,
        roughness: 0.84,
        metalness: 0.0,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x627c7d,
        roughness: 0.36,
        metalness: 0.02,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        map: mOak.color,
        color: 0xc29e78,
        roughness: 0.9,
        metalness: 0.0,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('GUILD NOTICE', '#241b13', '#f0c678', '#c99b5e'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffce75,
        emissive: 0xd98a26,
        emissiveIntensity: 0.95,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // ===========================================================================
  // 8. SPACE SHIP CORRIDOR
  // ===========================================================================
  const corridor: PackMaterialSet = {
    panel: regMat(
      new THREE.MeshStandardMaterial({
        map: scHull.color,
        bumpMap: scHull.bump,
        bumpScale: 0.022,
        roughness: 0.84,
        metalness: 0.14,
        vertexColors: true,
      })
    ),
    panelAlt: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x8d9aa6,
        map: scHull.color,
        bumpMap: scHull.bump,
        bumpScale: 0.018,
        roughness: 0.84,
        metalness: 0.16,
        vertexColors: true,
      })
    ),
    floor: regMat(
      new THREE.MeshStandardMaterial({
        map: scDeck.color,
        bumpMap: scDeck.bump,
        bumpScale: 0.024,
        roughness: 0.83,
        metalness: 0.18,
        vertexColors: true,
      })
    ),
    roof: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b2,
        map: scHull.color,
        bumpMap: scHull.bump,
        bumpScale: 0.02,
        roughness: 0.84,
        metalness: 0.16,
        vertexColors: true,
      })
    ),
    trim: regMat(
      new THREE.MeshStandardMaterial({
        map: scTrim.color,
        bumpMap: scTrim.bump,
        bumpScale: 0.016,
        roughness: 0.82,
        metalness: 0.24,
        vertexColors: true,
      })
    ),
    trimDark: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x222c38,
        roughness: 0.83,
        metalness: 0.22,
        vertexColors: true,
      })
    ),
    woodOrBulkhead: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x465666,
        map: scTrim.color,
        roughness: 0.83,
        metalness: 0.2,
        vertexColors: true,
      })
    ),
    accent: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x4eb4c2, // PSO Pioneer 2 / Dreamcast cool cyan-teal hull stripe
        roughness: 0.83,
        metalness: 0.08,
        vertexColors: true,
      })
    ),
    awning: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b5c6e,
        map: scTrim.color,
        roughness: 0.84,
        metalness: 0.2,
        vertexColors: true,
      })
    ),
    emissiveStrip: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x74d8e3,
        emissive: 0x3ba8b8,
        emissiveIntensity: 0.72,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
    glass: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b768c,
        roughness: 0.25,
        metalness: 0.12,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      })
    ),
    crate: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa8b5,
        map: scHull.color,
        roughness: 0.85,
        metalness: 0.14,
        vertexColors: true,
      })
    ),
    terminalScreen: regScreen('DECK 02 AIRLOCK', '#0f202c', '#68dce8', '#f0aa46'),
    beaconLens: regMat(
      new THREE.MeshStandardMaterial({
        color: 0x72e0eb,
        emissive: 0x35aebf,
        emissiveIntensity: 1.0,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
  };

  // Ghost & Delete Highlight Materials
  const ghostValid = regMat(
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

  const ghostTrim = regMat(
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

  const deleteHighlight = regMat(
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

  // Environment Materials
  const terrainMat = regMat(
    new THREE.MeshStandardMaterial({
      map: terrainTex,
      color: 0xe6dcc9,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const oceanMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b8ea8,
      roughness: 0.65,
      metalness: 0.05,
    })
  );

  const cliffMat = regMat(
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
    packs: {
      frontier,
      coastal,
      office,
      brick,
      suburban,
      industrial,
      medieval,
      corridor,
    },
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
