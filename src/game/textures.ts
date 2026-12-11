import * as THREE from 'three';
import type { TrackId } from './types';

export interface ProceduralTextureSet {
  roadMap: THREE.CanvasTexture;
  roadRoughnessMap: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  startFinishMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleMap: THREE.CanvasTexture;
  skidMap: THREE.CanvasTexture;
  skyMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createTrackTextures(trackId: TrackId, maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Road Albedo & Roughness
  const [roadCanvas, rCtx] = makeCanvas(512, 512);
  const [roughCanvas, rgCtx] = makeCanvas(512, 512);

  const baseAsphalt =
    trackId === 'city_night' ? '#171c26' : trackId === 'desert_highway' ? '#2c2725' : '#242933';
  rCtx.fillStyle = baseAsphalt;
  rCtx.fillRect(0, 0, 512, 512);

  rgCtx.fillStyle = trackId === 'city_night' ? '#909090' : '#d0d0d0';
  rgCtx.fillRect(0, 0, 512, 512);

  // Micro asphalt grain & wet puddle streaks
  for (let i = 0; i < 4200; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const v = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    rCtx.fillStyle = v;
    rCtx.fillRect(px, py, 2, 2);
  }

  if (trackId === 'city_night') {
    // Glossy rain puddle patches in roughnessMap (darker = smoother/wetter)
    for (let i = 0; i < 14; i++) {
      const px = ((i * 97) % 420) + 46;
      const py = ((i * 151) % 420) + 46;
      const rad = 32 + (i % 4) * 16;
      const grad = rgCtx.createRadialGradient(px, py, 4, px, py, rad);
      grad.addColorStop(0, '#222222');
      grad.addColorStop(1, 'rgba(144,144,144,0)');
      rgCtx.fillStyle = grad;
      rgCtx.beginPath();
      rgCtx.arc(px, py, rad, 0, Math.PI * 2);
      rgCtx.fill();
    }
  } else if (trackId === 'desert_highway') {
    // Warm sand drift along road edges
    const leftGrad = rCtx.createLinearGradient(0, 0, 72, 0);
    leftGrad.addColorStop(0, 'rgba(194, 134, 82, 0.55)');
    leftGrad.addColorStop(1, 'rgba(194, 134, 82, 0)');
    rCtx.fillStyle = leftGrad;
    rCtx.fillRect(0, 0, 72, 512);

    const rightGrad = rCtx.createLinearGradient(512, 0, 440, 0);
    rightGrad.addColorStop(0, 'rgba(194, 134, 82, 0.55)');
    rightGrad.addColorStop(1, 'rgba(194, 134, 82, 0)');
    rCtx.fillStyle = rightGrad;
    rCtx.fillRect(440, 0, 72, 512);
  }

  // Crisp shoulder lines
  rCtx.fillStyle = trackId === 'city_night' ? '#22d3ee' : '#f1f5f9';
  rCtx.fillRect(18, 0, 10, 512);
  rCtx.fillRect(484, 0, 10, 512);

  // Center lane dashes
  rCtx.fillStyle = trackId === 'desert_highway' ? '#f59e0b' : '#e2e8f0';
  for (let y = 16; y < 512; y += 96) {
    rCtx.fillRect(251, y, 10, 48);
  }

  const roadMap = new THREE.CanvasTexture(roadCanvas);
  roadMap.colorSpace = THREE.SRGBColorSpace;
  roadMap.wrapS = roadMap.wrapT = THREE.RepeatWrapping;
  roadMap.anisotropy = aniso;

  const roadRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  roadRoughnessMap.wrapS = roadRoughnessMap.wrapT = THREE.RepeatWrapping;
  roadRoughnessMap.anisotropy = aniso;

  // 2. Curb texture
  const [curbCanvas, cCtx] = makeCanvas(128, 256);
  const curbAccent =
    trackId === 'city_night' ? '#06b6d4' : trackId === 'desert_highway' ? '#f59e0b' : '#ef4444';
  const curbAlt = trackId === 'city_night' ? '#0f172a' : '#f8fafc';
  for (let i = 0; i < 4; i++) {
    cCtx.fillStyle = i % 2 === 0 ? curbAccent : curbAlt;
    cCtx.fillRect(0, i * 64, 128, 64);
  }
  const curbMap = new THREE.CanvasTexture(curbCanvas);
  curbMap.colorSpace = THREE.SRGBColorSpace;
  curbMap.wrapS = curbMap.wrapT = THREE.RepeatWrapping;
  curbMap.anisotropy = aniso;

  // 3. Ground terrain texture
  const [groundCanvas, gCtx] = makeCanvas(512, 512);
  if (trackId === 'city_night') {
    gCtx.fillStyle = '#090d16';
    gCtx.fillRect(0, 0, 512, 512);
    gCtx.strokeStyle = 'rgba(14, 165, 233, 0.14)';
    gCtx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      gCtx.beginPath();
      gCtx.moveTo(i, 0);
      gCtx.lineTo(i, 512);
      gCtx.stroke();
      gCtx.beginPath();
      gCtx.moveTo(0, i);
      gCtx.lineTo(512, i);
      gCtx.stroke();
    }
  } else if (trackId === 'desert_highway') {
    gCtx.fillStyle = '#a86036';
    gCtx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      gCtx.fillStyle = y % 64 === 0 ? 'rgba(245, 158, 11, 0.12)' : 'rgba(69, 26, 3, 0.12)';
      gCtx.fillRect(0, y, 512, 16);
    }
  } else {
    gCtx.fillStyle = '#1e2c26';
    gCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const px = Math.abs((Math.sin(i * 45.1) * 9123) % 1) * 512;
      const py = Math.abs((Math.cos(i * 19.7) * 7321) % 1) * 512;
      gCtx.fillStyle = i % 3 === 0 ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.18)';
      gCtx.fillRect(px, py, 6, 6);
    }
  }
  const groundMap = new THREE.CanvasTexture(groundCanvas);
  groundMap.colorSpace = THREE.SRGBColorSpace;
  groundMap.wrapS = groundMap.wrapT = THREE.RepeatWrapping;
  groundMap.repeat.set(42, 42);
  groundMap.anisotropy = aniso;

  // 4. Start / Finish checkered strip
  const [sfCanvas, sfCtx] = makeCanvas(512, 128);
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      sfCtx.fillStyle = ((x / sq + y / sq) & 1) === 0 ? '#f8fafc' : '#0f172a';
      sfCtx.fillRect(x, y, sq, sq);
    }
  }
  const startFinishMap = new THREE.CanvasTexture(sfCanvas);
  startFinishMap.colorSpace = THREE.SRGBColorSpace;
  startFinishMap.anisotropy = aniso;

  // 5. Contact shadow radial disc
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csCanvas);

  // 6. Soft particle sprite
  const [pCanvas, pCtx] = makeCanvas(64, 64);
  const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 64, 64);
  const particleMap = new THREE.CanvasTexture(pCanvas);

  // 7. Skid mark texture
  const [skCanvas, skCtx] = makeCanvas(64, 64);
  skCtx.fillStyle = 'rgba(10, 12, 16, 0.72)';
  skCtx.fillRect(8, 0, 48, 64);
  const skidMap = new THREE.CanvasTexture(skCanvas);

  // 8. Procedural Equirectangular Skybox Texture
  const [skyCanvas, skyCtx] = makeCanvas(1024, 512);
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
  if (trackId === 'city_night') {
    skyGrad.addColorStop(0, '#02040a');
    skyGrad.addColorStop(0.45, '#0b1428');
    skyGrad.addColorStop(0.58, '#162544');
    skyGrad.addColorStop(1, '#090d16');
  } else if (trackId === 'desert_highway') {
    skyGrad.addColorStop(0, '#1e1633');
    skyGrad.addColorStop(0.32, '#7c2d48');
    skyGrad.addColorStop(0.52, '#ea7b34');
    skyGrad.addColorStop(0.62, '#fbbf24');
    skyGrad.addColorStop(1, '#6b341c');
  } else {
    skyGrad.addColorStop(0, '#111d2e');
    skyGrad.addColorStop(0.42, '#334b63');
    skyGrad.addColorStop(0.56, '#62798f');
    skyGrad.addColorStop(1, '#202d38');
  }
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 1024, 512);

  if (trackId === 'city_night') {
    // Crisp starfield
    for (let i = 0; i < 240; i++) {
      const sx = Math.abs((Math.sin(i * 91.7) * 49123) % 1) * 1024;
      const sy = Math.abs((Math.cos(i * 37.3) * 18317) % 1) * 230;
      skyCtx.fillStyle = i % 5 === 0 ? 'rgba(56,189,248,0.8)' : 'rgba(255,255,255,0.75)';
      skyCtx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1.2, i % 4 === 0 ? 2 : 1.2);
    }
  } else if (trackId === 'desert_highway') {
    // Glowing sunset sun disc
    const sunGrad = skyCtx.createRadialGradient(512, 240, 8, 512, 240, 95);
    sunGrad.addColorStop(0, '#fff7ed');
    sunGrad.addColorStop(0.28, '#fde047');
    sunGrad.addColorStop(0.65, 'rgba(249, 115, 22, 0.35)');
    sunGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    skyCtx.fillStyle = sunGrad;
    skyCtx.beginPath();
    skyCtx.arc(512, 240, 95, 0, Math.PI * 2);
    skyCtx.fill();
  }

  const skyMap = new THREE.CanvasTexture(skyCanvas);
  skyMap.colorSpace = THREE.SRGBColorSpace;
  skyMap.mapping = THREE.EquirectangularReflectionMapping;

  return {
    roadMap,
    roadRoughnessMap,
    curbMap,
    groundMap,
    startFinishMap,
    contactShadowMap,
    particleMap,
    skidMap,
    skyMap,
    dispose: () => {
      roadMap.dispose();
      roadRoughnessMap.dispose();
      curbMap.dispose();
      groundMap.dispose();
      startFinishMap.dispose();
      contactShadowMap.dispose();
      particleMap.dispose();
      skidMap.dispose();
      skyMap.dispose();
    },
  };
}
