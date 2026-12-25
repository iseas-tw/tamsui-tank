import * as THREE from 'three';

export interface ProceduralTextureSet {
  tileAlbedo: THREE.CanvasTexture;
  brickAlbedo: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const tileAlbedo = createTileTexture(maxAnisotropy);
  const brickAlbedo = createBrickTexture(maxAnisotropy);
  const woodPlank = createWoodPlankTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();

  return {
    tileAlbedo,
    brickAlbedo,
    woodPlank,
    contactShadow,
    dispose: () => {
      tileAlbedo.dispose();
      brickAlbedo.dispose();
      woodPlank.dispose();
      contactShadow.dispose();
    },
  };
}

function createTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // White-neutral base so per-instance color tints cleanly
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, size, size);

  // Subtle carved chamfered harbor stone border
  ctx.strokeStyle = 'rgba(70, 58, 48, 0.18)';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  // Subtle stone grain speckles
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(60, 48, 38, 0.06)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, y, r, r);
  }

  // Subtle corner rivets / harbor paver detail
  const inset = 34;
  const corners = [
    [inset, inset],
    [size - inset, inset],
    [inset, size - inset],
    [size - inset, size - inset],
  ];
  ctx.fillStyle = 'rgba(60, 48, 38, 0.12)';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createBrickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm colonial lime mortar
  ctx.fillStyle = '#d8c7b4';
  ctx.fillRect(0, 0, w, h);

  const rows = 8;
  const cols = 4;
  const rowH = h / rows;
  const colW = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const shade = Math.floor((Math.random() - 0.5) * 26);
      const red = Math.min(255, Math.max(120, 174 + shade));
      const grn = Math.min(255, Math.max(40, 62 + Math.floor(shade * 0.5)));
      const blu = Math.min(255, Math.max(30, 46 + Math.floor(shade * 0.4)));
      ctx.fillStyle = `rgb(${red}, ${grn}, ${blu})`;
      ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      // Subtle brick top highlight
      ctx.fillStyle = 'rgba(255, 225, 200, 0.12)';
      ctx.fillRect(bx + 2, by + 2, colW - 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createWoodPlankTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b6244';
  ctx.fillRect(0, 0, w, h);

  const planks = 6;
  const ph = h / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const tone = (i % 3 - 1) * 10;
    ctx.fillStyle = `rgb(${142 + tone}, ${98 + tone}, ${66 + Math.floor(tone * 0.7)})`;
    ctx.fillRect(0, y + 1, w, ph - 2);

    ctx.strokeStyle = 'rgba(42, 24, 14, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(65, 38, 22, 0.15)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 4; g++) {
      const gy = y + 6 + g * 8;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(w * 0.3, gy + 2, w * 0.7, gy - 2, w, gy);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(12, 10, 20, 0.65)');
  grad.addColorStop(0.55, 'rgba(12, 10, 20, 0.32)');
  grad.addColorStop(1, 'rgba(12, 10, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
