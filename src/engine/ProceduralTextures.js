import * as THREE from 'three';

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

/**
 * Weathered dark-gray touge asphalt with aggregate grain, pre-laid rubber skidmarks,
 * crisp white/yellow lane markings, and red-and-white FIA racing curbs along edges.
 */
export function createRoadTexture() {
  const { canvas, ctx } = createCanvas(512, 512);

  // Base weathered asphalt
  ctx.fillStyle = '#242830';
  ctx.fillRect(0, 0, 512, 512);

  // Aggregate stone speckle noise (deterministic)
  for (let i = 0; i < 9000; i++) {
    const x = (i * 73 + (i % 13) * 19) % 512;
    const y = (i * 137 + (i % 7) * 29) % 512;
    const bright = i % 3 === 0;
    ctx.fillStyle = bright ? 'rgba(210, 215, 225, 0.055)' : 'rgba(10, 12, 16, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle pre-laid rubber drift skidmarks along lane centers
  const tireGrooves = [52, 76, 180, 204, 308, 332, 436, 460];
  for (const gx of tireGrooves) {
    ctx.fillStyle = 'rgba(12, 14, 18, 0.22)';
    ctx.fillRect(gx - 5, 0, 10, 512);
  }

  // Red-and-white FIA racing curbs (rumble strips) along left & right edges
  const curbWidth = 18;
  const blockH = 64;
  for (let y = 0; y < 512; y += blockH) {
    const isRed = (y / blockH) % 2 === 0;
    ctx.fillStyle = isRed ? '#c82333' : '#e6e8ec';
    ctx.fillRect(0, y, curbWidth, blockH);
    ctx.fillRect(512 - curbWidth, y, curbWidth, blockH);
  }

  // Crisp white outer track boundary lines inside curbs
  ctx.fillStyle = '#eceff4';
  ctx.fillRect(curbWidth + 2, 0, 5, 512);
  ctx.fillRect(512 - curbWidth - 7, 0, 5, 512);

  // Dashed lane dividers: double yellow center line (256px) and crisp white outer lane dashes
  ctx.fillStyle = '#e5a93c';
  for (let y = 12; y < 512; y += 86) {
    ctx.fillRect(251, y, 3, 46);
    ctx.fillRect(258, y, 3, 46);
  }

  ctx.fillStyle = 'rgba(240, 242, 245, 0.85)';
  for (const x of [128, 384]) {
    for (let y = 12; y < 512; y += 96) {
      ctx.fillRect(x - 2, y, 4, 48);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Red-and-white motorsport hazard chevrons for track barriers.
 */
export function createBarrierTexture() {
  const { canvas, ctx } = createCanvas(256, 64);
  ctx.fillStyle = '#eceff4';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#c82333';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 56, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#1f242d';
  ctx.fillRect(0, 0, 256, 5);
  ctx.fillRect(0, 59, 256, 5);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * 2x2 twill carbon-fiber weave texture for matte aero parts, hood, and racing wheel.
 */
export function createCarbonTexture() {
  const { canvas, ctx } = createCanvas(64, 64);
  ctx.fillStyle = '#16181d';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const shift = (y / 8) % 2 === 0 ? 0 : 4;
      ctx.fillStyle = '#252932';
      ctx.fillRect((x + shift) % 64, y, 4, 4);
      ctx.fillStyle = '#1e2128';
      ctx.fillRect((x + shift + 4) % 64, y + 4, 4, 4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Grooved dark rubber tire tread texture.
 */
export function createTireTreadTexture() {
  const { canvas, ctx } = createCanvas(128, 128);
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#090a0c';
  ctx.fillRect(30, 0, 7, 128);
  ctx.fillRect(60, 0, 8, 128);
  ctx.fillRect(91, 0, 7, 128);

  ctx.strokeStyle = '#090a0c';
  ctx.lineWidth = 4;
  for (let y = 0; y < 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(28, y + 8);
    ctx.moveTo(128, y);
    ctx.lineTo(100, y + 8);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 5);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Parameterized vertical sky dome gradient texture for Sunset, Midnight Neon, and Cyber Rain.
 */
export function createSkyTexture(stops) {
  const { canvas, ctx } = createCanvas(64, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Golden-hour coastal/mountain sunset sky dome gradient texture.
 */
export function createSunsetSkyTexture() {
  return createSkyTexture([
    [0.0, '#182442'],
    [0.28, '#3b4a70'],
    [0.45, '#7c5c78'],
    [0.56, '#c96f55'],
    [0.64, '#f2a25c'],
    [0.72, '#ffd088'],
    [0.84, '#d98a52'],
    [1.0, '#3a2b25']
  ]);
}

/**
 * Translucent hexagonal lattice pattern for the Holo-Shield overlay.
 */
export function createHexShieldTexture() {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const r = 22;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);

  ctx.strokeStyle = 'rgba(0, 255, 136, 0.85)';
  ctx.lineWidth = 2;

  for (let col = -1; col < 10; col++) {
    for (let row = -1; row < 10; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);

      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const px = cx + r * Math.cos(angle);
        const py = cy + r * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 255, 136, 0.08)';
      ctx.fill();
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Soft radial glow / smoke puff texture.
 */
export function createRadialGlowTexture(innerColor = '#ffffff', outerColor = 'rgba(255, 255, 255, 0)') {
  const { canvas, ctx } = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, innerColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * High-contrast checkered motorsport banner & start-line texture.
 */
export function createCheckeredBannerTexture() {
  const { canvas, ctx } = createCanvas(512, 128);
  const cell = 32;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 512; x += cell) {
      const dark = ((x / cell) + (y / cell)) % 2 === 0;
      ctx.fillStyle = dark ? '#111318' : '#f3f4f6';
      ctx.fillRect(x, y, cell, cell);
    }
  }

  ctx.fillStyle = 'rgba(14, 16, 22, 0.88)';
  ctx.fillRect(96, 32, 320, 64);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.strokeRect(98, 34, 316, 60);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DRIFT LEGENDS GP', 256, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Trackside motorsport sector distance marker board texture (500m / 1000m / 1500m).
 */
export function createSectorMarkerTexture(label) {
  const { canvas, ctx } = createCanvas(256, 128);
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillRect(0, 112, 256, 16);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
