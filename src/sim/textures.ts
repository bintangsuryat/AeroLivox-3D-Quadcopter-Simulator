import * as THREE from 'three';

export interface ProceduralTextures {
  floorGrid: THREE.CanvasTexture;
  foamBump: THREE.CanvasTexture;
  brushedMetal: THREE.CanvasTexture;
  braidedCable: THREE.CanvasTexture;
  livoxPlate: THREE.CanvasTexture;
  gateChevron: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Clean pure white studio floor with crisp technical metric grid
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, 512, 512);
  // Minor 0.5m subdivisions
  fctx.strokeStyle = '#f1f5f9';
  fctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const p = (i * 512) / 4;
    fctx.beginPath();
    fctx.moveTo(p, 0);
    fctx.lineTo(p, 512);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, p);
    fctx.lineTo(512, p);
    fctx.stroke();
  }
  // Major 2m grid lines
  fctx.strokeStyle = '#cbd5e1';
  fctx.lineWidth = 2;
  fctx.strokeRect(0, 0, 512, 512);
  // Corner crosshair ticks
  fctx.strokeStyle = '#94a3b8';
  fctx.lineWidth = 2.5;
  fctx.beginPath();
  fctx.moveTo(0, 14);
  fctx.lineTo(0, 0);
  fctx.lineTo(14, 0);
  fctx.stroke();

  const floorGrid = new THREE.CanvasTexture(floorCanvas);
  floorGrid.colorSpace = THREE.SRGBColorSpace;
  floorGrid.wrapS = THREE.RepeatWrapping;
  floorGrid.wrapT = THREE.RepeatWrapping;
  floorGrid.repeat.set(32, 32);
  floorGrid.anisotropy = maxAnisotropy;

  // 2. EPP Foam micro-bead bump map (grayscale)
  const foamCanvas = document.createElement('canvas');
  foamCanvas.width = 128;
  foamCanvas.height = 128;
  const fmctx = foamCanvas.getContext('2d')!;
  fmctx.fillStyle = '#999999';
  fmctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 128;
    const py = Math.abs(y) * 128;
    fmctx.fillStyle = i % 2 === 0 ? '#bdbdbd' : '#7a7a7a';
    fmctx.beginPath();
    fmctx.arc(px, py, 2.2, 0, Math.PI * 2);
    fmctx.fill();
  }
  const foamBump = new THREE.CanvasTexture(foamCanvas);
  foamBump.wrapS = THREE.RepeatWrapping;
  foamBump.wrapT = THREE.RepeatWrapping;
  foamBump.repeat.set(4, 2);

  // 3. Brushed aluminum heatsink texture
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mctx = metalCanvas.getContext('2d')!;
  mctx.fillStyle = '#b8c0c8';
  mctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 165 + Math.round(Math.sin(y * 0.7) * 18);
    mctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 8})`;
    mctx.fillRect(0, y, 256, 1);
  }
  const brushedMetal = new THREE.CanvasTexture(metalCanvas);
  brushedMetal.colorSpace = THREE.SRGBColorSpace;
  brushedMetal.wrapS = THREE.RepeatWrapping;
  brushedMetal.wrapT = THREE.RepeatWrapping;
  brushedMetal.anisotropy = maxAnisotropy;

  // 4. Braided silver cable texture for roll-cage arches & struts
  const braidCanvas = document.createElement('canvas');
  braidCanvas.width = 128;
  braidCanvas.height = 128;
  const bctx = braidCanvas.getContext('2d')!;
  bctx.fillStyle = '#aeb6c2';
  bctx.fillRect(0, 0, 128, 128);
  bctx.strokeStyle = '#64748b';
  bctx.lineWidth = 4;
  for (let i = -128; i < 256; i += 16) {
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 128, 128);
    bctx.stroke();
    bctx.strokeStyle = '#e2e8f0';
    bctx.beginPath();
    bctx.moveTo(i + 8, 0);
    bctx.lineTo(i + 136, 128);
    bctx.stroke();
    bctx.strokeStyle = '#64748b';
  }
  const braidedCable = new THREE.CanvasTexture(braidCanvas);
  braidedCable.colorSpace = THREE.SRGBColorSpace;
  braidedCable.wrapS = THREE.RepeatWrapping;
  braidedCable.wrapT = THREE.RepeatWrapping;
  braidedCable.repeat.set(10, 1);
  braidedCable.anisotropy = maxAnisotropy;

  // 5. Livox Mid-360 front faceplate label
  const livoxCanvas = document.createElement('canvas');
  livoxCanvas.width = 256;
  livoxCanvas.height = 128;
  const lctx = livoxCanvas.getContext('2d')!;
  lctx.fillStyle = '#9ea6b0';
  lctx.fillRect(0, 0, 256, 128);
  // Horizontal heatsink fins
  for (let y = 12; y < 78; y += 11) {
    lctx.fillStyle = '#475569';
    lctx.fillRect(10, y, 236, 4);
  }
  lctx.fillStyle = '#334155';
  lctx.font = 'bold 18px sans-serif';
  lctx.textAlign = 'center';
  lctx.fillText('LIVOX  MID-360', 128, 108);
  const livoxPlate = new THREE.CanvasTexture(livoxCanvas);
  livoxPlate.colorSpace = THREE.SRGBColorSpace;
  livoxPlate.anisotropy = maxAnisotropy;

  // 6. Orange safety gate chevron texture (rich racing orange for white studio contrast)
  const gateCanvas = document.createElement('canvas');
  gateCanvas.width = 256;
  gateCanvas.height = 256;
  const gctx = gateCanvas.getContext('2d')!;
  gctx.fillStyle = '#ea580c';
  gctx.fillRect(0, 0, 256, 256);
  gctx.fillStyle = '#fb923c';
  for (let i = -256; i < 512; i += 64) {
    gctx.beginPath();
    gctx.moveTo(i, 0);
    gctx.lineTo(i + 26, 0);
    gctx.lineTo(i + 154, 256);
    gctx.lineTo(i + 128, 256);
    gctx.closePath();
    gctx.fill();
  }
  const gateChevron = new THREE.CanvasTexture(gateCanvas);
  gateChevron.colorSpace = THREE.SRGBColorSpace;
  gateChevron.wrapS = THREE.RepeatWrapping;
  gateChevron.wrapT = THREE.RepeatWrapping;
  gateChevron.repeat.set(1, 3);
  gateChevron.anisotropy = maxAnisotropy;

  // 7. Soft radial contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  return {
    floorGrid,
    foamBump,
    brushedMetal,
    braidedCable,
    livoxPlate,
    gateChevron,
    contactShadow,
    dispose: () => {
      floorGrid.dispose();
      foamBump.dispose();
      brushedMetal.dispose();
      braidedCable.dispose();
      livoxPlate.dispose();
      gateChevron.dispose();
      contactShadow.dispose();
    },
  };
}
