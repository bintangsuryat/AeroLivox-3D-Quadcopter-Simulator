import * as THREE from 'three';
import { ARENA_BOUNDS, computeSafeLandingPosition } from './flightLogic';
import type { GateConfig, ObstacleConfig, Waypoint } from './types';
import type { ProceduralTextures } from './textures';

/**
 * Builds a composite multi-part Orange Racing Gate (pedestal bases, tubular vertical uprights,
 * top crossbar with gate number plate, and inner status LED strip).
 */
export function buildOrangeGateMesh(
  gate: GateConfig,
  textures: ProceduralTextures,
): { group: THREE.Group; colliders: THREE.Object3D[]; statusStripMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  group.position.set(gate.position.x, 0, gate.position.z);
  group.rotation.y = gate.rotationY;

  const colliders: THREE.Object3D[] = [];

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.gateChevron,
    roughness: 0.5,
    metalness: 0.08,
  });
  const solidOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.48,
    metalness: 0.1,
  });
  const baseFootMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.25,
  });
  const statusStripMat = new THREE.MeshStandardMaterial({
    color: gate.passed ? 0x10b981 : 0xf97316,
    emissive: gate.passed ? 0x10b981 : 0xea580c,
    emissiveIntensity: gate.passed ? 0.6 : 0.25,
    roughness: 0.3,
  });

  const halfW = gate.width / 2;
  const pillarRadius = 0.11;
  const totalTopY = gate.pedestalHeight + gate.height;

  // Weighted base feet
  const footGeo = new THREE.BoxGeometry(0.46, 0.09, 0.65);
  for (const sx of [-halfW - pillarRadius, halfW + pillarRadius]) {
    const foot = new THREE.Mesh(footGeo, baseFootMat);
    foot.position.set(sx, 0.045, 0);
    foot.castShadow = true;
    foot.receiveShadow = true;
    group.add(foot);
    colliders.push(foot);
  }

  // Left & Right vertical pillars from floor up to top crossbar
  const pillarGeo = new THREE.CylinderGeometry(pillarRadius, pillarRadius, totalTopY, 16);
  for (const sx of [-halfW - pillarRadius, halfW + pillarRadius]) {
    const pillar = new THREE.Mesh(pillarGeo, orangeMat);
    pillar.position.set(sx, totalTopY / 2, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);
    colliders.push(pillar);
  }

  // Bottom aperture sill bar (visible pedestal height bar so gate opening height is unmistakable)
  const sillGeo = new THREE.BoxGeometry(gate.width + pillarRadius * 2, 0.12, 0.16);
  const sill = new THREE.Mesh(sillGeo, solidOrangeMat);
  sill.position.set(0, Math.max(0.06, gate.pedestalHeight), 0);
  sill.castShadow = true;
  group.add(sill);
  colliders.push(sill);

  // Top crossbar
  const topBarGeo = new THREE.BoxGeometry(gate.width + pillarRadius * 2.8, 0.18, 0.2);
  const topBar = new THREE.Mesh(topBarGeo, solidOrangeMat);
  topBar.position.set(0, totalTopY + 0.09, 0);
  topBar.castShadow = true;
  group.add(topBar);
  colliders.push(topBar);

  // Inner glowing accent trim along top & sides
  const innerTopTrim = new THREE.Mesh(
    new THREE.BoxGeometry(gate.width, 0.05, 0.22),
    statusStripMat,
  );
  innerTopTrim.position.set(0, totalTopY - 0.02, 0);
  group.add(innerTopTrim);

  // Crisp Gate Number Sign on top crossbar
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 192;
  signCanvas.height = 96;
  const ctx = signCanvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 192, 96);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 184, 88);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`G${gate.id}`, 96, 49);

  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.4,
    metalness: 0.1,
  });
  const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.06), signMat);
  signPlate.position.set(0, totalTopY + 0.35, 0);
  group.add(signPlate);

  return { group, colliders, statusStripMat };
}

/**
 * Builds clean studio obstacle pillars/blocks for LiDAR scanning & avoidance demonstration.
 */
export function buildObstacleMesh(obs: ObstacleConfig): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: obs.kind === 'pillar' ? 0xdbeafe : 0xe2e8f0,
    roughness: 0.55,
    metalness: 0.12,
  });

  const geo =
    obs.kind === 'pillar'
      ? new THREE.CylinderGeometry(obs.radius, obs.radius * 1.08, obs.height, 18)
      : new THREE.BoxGeometry(obs.radius * 1.8, obs.height, obs.radius * 1.8);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(obs.position.x, obs.height / 2, obs.position.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Subtle top cap accent
  const cap = new THREE.Mesh(
    obs.kind === 'pillar'
      ? new THREE.CylinderGeometry(obs.radius * 1.04, obs.radius * 1.04, 0.08, 18)
      : new THREE.BoxGeometry(obs.radius * 1.86, 0.08, obs.radius * 1.86),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45 }),
  );
  cap.position.y = obs.height / 2 + 0.04;
  mesh.add(cap);

  return mesh;
}

/**
 * Builds clean studio perimeter barrier walls along ARENA_BOUNDS so LiDAR scans
 * and physical wall collisions match visible arena boundaries.
 */
export function buildArenaWallsMesh(): { group: THREE.Group; colliders: THREE.Object3D[] } {
  const group = new THREE.Group();
  const colliders: THREE.Object3D[] = [];

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.72,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.5,
    metalness: 0.25,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.45,
    metalness: 0.1,
  });

  const wallH = 1.65;
  const thick = 0.36;
  const spanX = ARENA_BOUNDS.maxX - ARENA_BOUNDS.minX + thick * 2;
  const spanZ = ARENA_BOUNDS.maxZ - ARENA_BOUNDS.minZ + thick * 2;
  const midX = (ARENA_BOUNDS.minX + ARENA_BOUNDS.maxX) / 2;
  const midZ = (ARENA_BOUNDS.minZ + ARENA_BOUNDS.maxZ) / 2;

  const specs = [
    // North (-Z), South (+Z), West (-X), East (+X)
    { w: spanX, d: thick, x: midX, z: ARENA_BOUNDS.minZ - thick / 2 },
    { w: spanX, d: thick, x: midX, z: ARENA_BOUNDS.maxZ + thick / 2 },
    { w: thick, d: spanZ, x: ARENA_BOUNDS.minX - thick / 2, z: midZ },
    { w: thick, d: spanZ, x: ARENA_BOUNDS.maxX + thick / 2, z: midZ },
  ];

  for (const s of specs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(s.w, wallH, s.d), wallMat);
    wall.position.set(s.x, wallH / 2, s.z);
    wall.receiveShadow = true;
    wall.castShadow = true;
    group.add(wall);
    colliders.push(wall);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.04, 0.08, s.d + 0.04), trimMat);
    cap.position.set(s.x, wallH + 0.04, s.z);
    group.add(cap);

    const baseStripe = new THREE.Mesh(
      new THREE.BoxGeometry(s.w + 0.02, 0.09, s.d + 0.02),
      stripeMat,
    );
    baseStripe.position.set(s.x, 0.045, s.z);
    group.add(baseStripe);
  }

  return { group, colliders };
}

function createWaypointNumberSprite(indexNum: number, hexColor: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const rHex = `#${hexColor.toString(16).padStart(6, '0')}`;
  ctx.clearRect(0, 0, 128, 128);

  // Outer crisp white halo so number badge pops against white floor & orange gates
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(64, 64, 44, 0, Math.PI * 2);
  ctx.fillStyle = rHex;
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(indexNum), 64, 67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.52, 0.52, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/**
 * Builds 3D waypoint markers (pin sphere + floating number badge + vertical altitude stem + floor ring)
 * and trajectory spline. Tags interactive pin/sprite/ring objects with userData.waypointId.
 */
export function buildWaypointsGroup(
  waypoints: Waypoint[],
  activeIndex: number,
  droneStart: THREE.Vector3,
  autoLandAtFinalWp = true,
  gates: GateConfig[] = [],
  obstacles: ObstacleConfig[] = [],
): THREE.Group {
  const group = new THREE.Group();
  const hitTargets: THREE.Object3D[] = [];
  group.userData.hitTargets = hitTargets;

  if (waypoints.length === 0) return group;

  const pinGeo = new THREE.SphereGeometry(0.17, 16, 12);
  const ringGeo = new THREE.RingGeometry(0.18, 0.28, 20);
  ringGeo.rotateX(-Math.PI / 2);

  const curvePoints: THREE.Vector3[] = [droneStart.clone()];

  waypoints.forEach((wp, idx) => {
    const isActive = idx === activeIndex;
    const isFinal = idx === waypoints.length - 1;
    const color = wp.reached ? 0x10b981 : isActive ? 0xf97316 : 0x0284c7;

    const pinMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: isActive ? 0.55 : 0.2,
      roughness: 0.3,
    });
    const stemMat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.55,
    });

    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set(wp.position.x, wp.position.y, wp.position.z);
    pin.userData.waypointId = wp.id;
    group.add(pin);
    hitTargets.push(pin);

    // Floating Number Badge ("1", "2", "3", ...) above every waypoint
    const numSprite = createWaypointNumberSprite(idx + 1, color);
    numSprite.position.set(wp.position.x, wp.position.y + 0.44, wp.position.z);
    numSprite.userData.waypointId = wp.id;
    group.add(numSprite);
    hitTargets.push(numSprite);

    // Ground ring
    const ring = new THREE.Mesh(ringGeo, pinMat);
    ring.position.set(wp.position.x, 0.025, wp.position.z);
    ring.userData.waypointId = wp.id;
    group.add(ring);
    hitTargets.push(ring);

    // Final Waypoint Helipad / Landing Zone marker (guaranteed clear of any orange gate)
    if (isFinal && autoLandAtFinalWp) {
      const safePad = computeSafeLandingPosition(wp.position, gates, obstacles);
      const padOuter = new THREE.Mesh(
        new THREE.RingGeometry(0.48, 0.6, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }),
      );
      padOuter.position.set(safePad.x, 0.028, safePad.z);
      group.add(padOuter);

      const hBarMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      const leftBar = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.44).rotateX(-Math.PI / 2), hBarMat);
      leftBar.position.set(safePad.x - 0.14, 0.029, safePad.z);
      const rightBar = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.44).rotateX(-Math.PI / 2), hBarMat);
      rightBar.position.set(safePad.x + 0.14, 0.029, safePad.z);
      const midBar = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.08).rotateX(-Math.PI / 2), hBarMat);
      midBar.position.set(safePad.x, 0.029, safePad.z);
      group.add(leftBar, rightBar, midBar);
    }

    // Vertical altitude stem
    const stemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(wp.position.x, 0.02, wp.position.z),
      new THREE.Vector3(wp.position.x, wp.position.y, wp.position.z),
    ]);
    const stem = new THREE.Line(stemGeo, stemMat);
    group.add(stem);

    curvePoints.push(new THREE.Vector3(wp.position.x, wp.position.y, wp.position.z));
  });

  if (curvePoints.length >= 2) {
    const curve = new THREE.CatmullRomCurve3(curvePoints, false, 'catmullrom', 0.25);
    const pts = curve.getPoints(Math.max(24, curvePoints.length * 14));
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lineMat = new THREE.LineDashedMaterial({
      color: 0x0284c7,
      dashSize: 0.35,
      gapSize: 0.18,
    });
    const line = new THREE.Line(lineGeo, lineMat);
    line.computeLineDistances();
    group.add(line);
  }

  return group;
}
