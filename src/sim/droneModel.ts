import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface DroneRig {
  root: THREE.Group;
  propellers: THREE.Group[];
  lidarOriginLocal: THREE.Vector3;
  depthCamOriginLocal: THREE.Vector3;
  setChassisColor: (hex: string) => void;
  dispose: () => void;
}

/**
 * Builds the composite quadcopter drone matching the reference image:
 * - Sculpted off-white aerodynamic fuselage + battery/gimbal belly
 * - Top-mounted Livox Mid-360 LiDAR (brushed aluminum heatsink + dark glossy dome + cyan/green optics)
 * - Front-mounted stereo depth camera bar (dual lenses + IR projector)
 * - 4 angled carbon arms, brushless motors, and gold-tipped 2-blade propellers
 * - 4 curved white EPP foam bumper arcs with black carbon side strips & corner clamps
 * - 4 radial braided metal struts + 2 crossed overhead metallic roll-cage arches + top clamp
 * - 4 tubular landing skids + rear vertical antenna mast
 */
export function buildQuadcopterRig(
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
  initialColor = '#e6e8ec',
): DroneRig {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Materials with deliberate roughness/metalness contrast
  const shellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialColor),
      roughness: 0.44,
      metalness: 0.12,
    }),
  );
  const darkCarbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e222a,
      roughness: 0.62,
      metalness: 0.18,
    }),
  );
  const motorMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.32,
      metalness: 0.72,
    }),
  );
  const foamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7f8fa,
      roughness: 0.88,
      metalness: 0.02,
      bumpMap: textures.foamBump,
      bumpScale: 0.008,
    }),
  );
  const livoxMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.brushedMetal,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  const livoxFrontMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.livoxPlate,
      roughness: 0.3,
      metalness: 0.75,
    }),
  );
  const braidedMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.braidedCable,
      roughness: 0.32,
      metalness: 0.78,
    }),
  );
  const lidarDomeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1626,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.88,
    }),
  );
  const lensOpticMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0891b2,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.9,
    }),
  );
  const goldTipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.65,
    }),
  );

  // 1. Central Molded Fuselage Shell (Primary Silhouette)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.1, -0.14);
  hullShape.quadraticCurveTo(0, -0.18, 0.1, -0.14);
  hullShape.quadraticCurveTo(0.14, 0, 0.1, 0.14);
  hullShape.quadraticCurveTo(0, 0.17, -0.1, 0.14);
  hullShape.quadraticCurveTo(-0.14, 0, -0.1, -0.14);

  const hullGeo = trackGeo(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.02,
      bevelSegments: 4,
    }),
  );
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.center();
  const hullMesh = new THREE.Mesh(hullGeo, shellMat);
  hullMesh.position.set(0, 0.02, 0);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Upper mounting deck & cooling louver vents
  const deckPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.145, 0.018, 0.145)),
    shellMat,
  );
  deckPlate.position.set(0, 0.078, 0);
  deckPlate.castShadow = true;
  root.add(deckPlate);

  const ventGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.006, 0.024));
  for (let i = -2; i <= 2; i++) {
    const vent = new THREE.Mesh(ventGeo, darkCarbonMat);
    vent.position.set(i * 0.016, 0.068, -0.095);
    root.add(vent);
  }

  // Lower battery pod + downward gimbal camera + belly stub antenna
  const batteryPod = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.13, 0.065, 0.17)),
    shellMat,
  );
  batteryPod.position.set(0, -0.055, 0.01);
  batteryPod.castShadow = true;
  root.add(batteryPod);

  const gimbalMount = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.058, 0.048, 0.052)),
    shellMat,
  );
  gimbalMount.position.set(0, -0.088, -0.115);
  root.add(gimbalMount);

  const gimbalLens = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 16)),
    darkCarbonMat,
  );
  gimbalLens.rotation.x = Math.PI / 2;
  gimbalLens.position.set(0, -0.09, -0.143);
  root.add(gimbalLens);

  const bellyStub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.01, 0.008, 0.04, 12)),
    shellMat,
  );
  bellyStub.position.set(0, -0.105, -0.02);
  root.add(bellyStub);

  // 2. Top-Mounted Livox Mid-360 LiDAR Sensor
  const livoxGroup = new THREE.Group();
  livoxGroup.position.set(0, 0.132, -0.005);

  const livoxMaterials = [
    livoxMetalMat, // +x
    livoxMetalMat, // -x
    livoxMetalMat, // +y
    livoxMetalMat, // -y
    livoxMetalMat, // +z
    livoxFrontMat, // -z (front facing -Z)
  ];
  const livoxBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.115, 0.085, 0.115)),
    livoxMaterials,
  );
  livoxBody.castShadow = true;
  livoxGroup.add(livoxBody);

  // Fin collar rings around Livox heatsink
  for (let f = 0; f < 4; f++) {
    const fin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.121, 0.006, 0.121)),
      darkCarbonMat,
    );
    fin.position.y = -0.02 + f * 0.015;
    livoxGroup.add(fin);
  }

  // Glossy black hemispherical optical dome + internal cyan/emerald optics
  const domeBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.016, 24)),
    darkCarbonMat,
  );
  domeBase.position.y = 0.048;
  livoxGroup.add(domeBase);

  const opticDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.047, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    lidarDomeMat,
  );
  opticDome.position.y = 0.052;
  livoxGroup.add(opticDome);

  // Inner dual lens eyes visible inside dome (matches photo)
  for (const lx of [-0.016, 0.016]) {
    const innerEye = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.01, 12, 12)),
      lensOpticMat,
    );
    innerEye.position.set(lx, 0.068, -0.022);
    livoxGroup.add(innerEye);
  }
  root.add(livoxGroup);

  // 3. Front-Mounted Stereo Depth Camera Bar (protruding cleanly ahead of front bumper so POV is never occluded)
  const depthBridgeGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.21, 8));
  depthBridgeGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.048, 0.048]) {
    const bridge = new THREE.Mesh(depthBridgeGeo, darkCarbonMat);
    bridge.position.set(bx, 0.02, -0.255);
    root.add(bridge);
  }

  const depthCamGroup = new THREE.Group();
  depthCamGroup.position.set(0, 0.025, -0.365);

  const camHousing = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.024, 0.155, 8, 16)),
    shellMat,
  );
  camHousing.rotation.z = Math.PI / 2;
  camHousing.castShadow = true;
  depthCamGroup.add(camHousing);

  const camFascia = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.018, 0.142, 8, 14)),
    darkCarbonMat,
  );
  camFascia.rotation.z = Math.PI / 2;
  camFascia.position.z = -0.009;
  depthCamGroup.add(camFascia);

  // Dual stereo IR/RGB lenses + center emitter
  const lensGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.008, 16));
  lensGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.052, 0.052]) {
    const lens = new THREE.Mesh(lensGeo, lensOpticMat);
    lens.position.set(sx, 0, -0.025);
    depthCamGroup.add(lens);
  }
  const emitter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.008, 12)),
    darkCarbonMat,
  );
  emitter.rotation.x = Math.PI / 2;
  emitter.position.set(0, 0, -0.025);
  depthCamGroup.add(emitter);

  root.add(depthCamGroup);

  // 4. Four Diagonal Carbon Motor Arms, Motors & Propellers
  const propellers: THREE.Group[] = [];
  const armAngles = [
    Math.PI * 0.25, // Front-Right (+X, -Z)
    Math.PI * 0.75, // Rear-Right (+X, +Z)
    Math.PI * 1.25, // Rear-Left (-X, +Z)
    Math.PI * 1.75, // Front-Left (-X, -Z)
  ];

  const motorRadius = 0.28;
  const cornerRadius = 0.43;

  const armGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 12));
  armGeo.rotateX(Math.PI / 2);
  const motorPodGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.028, 0.044, 18));
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.004, 0.026));
  const tipGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.005, 0.027));
  const strutGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.41, 10));
  strutGeo.rotateX(Math.PI / 2);

  const cornerPositions: THREE.Vector3[] = [];

  for (let i = 0; i < 4; i++) {
    const ang = armAngles[i];
    const dirX = Math.sin(ang);
    const dirZ = -Math.cos(ang);

    // Carbon motor arm
    const arm = new THREE.Mesh(armGeo, darkCarbonMat);
    arm.position.set(dirX * 0.17, 0.018, dirZ * 0.17);
    arm.rotation.y = -ang;
    arm.castShadow = true;
    root.add(arm);

    // Braided silver diagonal support rod extending to outer bumper corner
    const rod = new THREE.Mesh(strutGeo, braidedMetalMat);
    rod.position.set(dirX * 0.23, 0.016, dirZ * 0.23);
    rod.rotation.y = -ang;
    root.add(rod);

    // Motor pod + matching custom-color accent collar
    const mx = dirX * motorRadius;
    const mz = dirZ * motorRadius;
    const motor = new THREE.Mesh(motorPodGeo, motorMetalMat);
    motor.position.set(mx, 0.028, mz);
    motor.castShadow = true;
    root.add(motor);

    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0335, 0.0335, 0.01, 18)),
      shellMat,
    );
    collar.position.set(mx, 0.016, mz);
    root.add(collar);

    // Propeller assembly
    const propGroup = new THREE.Group();
    propGroup.position.set(mx, 0.056, mz);
    const propHub = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.014, 12)),
      motorMetalMat,
    );
    propGroup.add(propHub);

    const blade = new THREE.Mesh(bladeGeo, darkCarbonMat);
    blade.castShadow = true;
    propGroup.add(blade);

    for (const tx of [-0.108, 0.108]) {
      const tip = new THREE.Mesh(tipGeo, goldTipMat);
      tip.position.x = tx;
      propGroup.add(tip);
    }

    propGroup.rotation.y = i * 0.8;
    root.add(propGroup);
    propellers.push(propGroup);

    // Outer bumper corner clamp bracket
    const cx = dirX * cornerRadius;
    const cz = dirZ * cornerRadius;
    cornerPositions.push(new THREE.Vector3(cx, 0.018, cz));

    const clampMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.072, 0.036)),
      darkCarbonMat,
    );
    clampMesh.position.set(cx, 0.014, cz);
    clampMesh.rotation.y = -ang;
    root.add(clampMesh);
  }

  // Rear-Right GPS/Telemetry vertical black antenna mast (matches photo)
  const mast = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.125, 12)),
    darkCarbonMat,
  );
  mast.position.set(Math.sin(armAngles[1]) * motorRadius, 0.11, -Math.cos(armAngles[1]) * motorRadius);
  root.add(mast);

  // 5. Four Curved White EPP Foam Bumper Arcs with Black Carbon Strip
  const bumperPairs: [number, number][] = [
    [0, 1], // Right side
    [1, 2], // Rear
    [2, 3], // Left side
    [3, 0], // Front
  ];

  for (let b = 0; b < bumperPairs.length; b++) {
    const [idxA, idxB] = bumperPairs[b];
    const pA = cornerPositions[idxA];
    const pB = cornerPositions[idxB];
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const outDir = mid.clone().setY(0).normalize();

    // Sculpted outward S/C curve matching the foam guard in reference image
    const curvePts = [
      pA.clone().setY(0.015),
      pA.clone().lerp(pB, 0.28).addScaledVector(outDir, 0.085).setY(0.015),
      mid.clone().addScaledVector(outDir, 0.04).setY(0.015),
      pA.clone().lerp(pB, 0.72).addScaledVector(outDir, 0.085).setY(0.015),
      pB.clone().setY(0.015),
    ];
    const bumperCurve = new THREE.CatmullRomCurve3(curvePts);

    // Extrude vertical foam band along curve using tall thin profile
    const foamGeo = trackGeo(new THREE.TubeGeometry(bumperCurve, 22, 0.022, 8, false));
    foamGeo.scale(1, 2.25, 1);
    const foamArc = new THREE.Mesh(foamGeo, foamMat);
    foamArc.position.y = -0.018;
    foamArc.castShadow = true;
    root.add(foamArc);

    // Center black carbon reinforcement strip along the foam arc
    const stripGeo = trackGeo(new THREE.TubeGeometry(bumperCurve, 22, 0.024, 6, false));
    stripGeo.scale(1, 0.28, 1);
    const stripMesh = new THREE.Mesh(stripGeo, darkCarbonMat);
    stripMesh.position.y = 0.012;
    root.add(stripMesh);
  }

  // 6. Crossed Overhead Metallic Roll-Cage Arches (Signature Cage Above LiDAR)
  const archPairs: [number, number][] = [
    [0, 2], // Front-Right to Rear-Left
    [3, 1], // Front-Left to Rear-Right
  ];
  for (let a = 0; a < archPairs.length; a++) {
    const [iA, iB] = archPairs[a];
    const start = cornerPositions[iA].clone().setY(0.036);
    const end = cornerPositions[iB].clone().setY(0.036);
    const apexY = a === 0 ? 0.295 : 0.288;
    const mid1 = start.clone().lerp(end, 0.25).setY(0.245);
    const midTop = new THREE.Vector3(0, apexY, 0);
    const mid2 = start.clone().lerp(end, 0.75).setY(0.245);
    const archCurve = new THREE.CatmullRomCurve3([start, mid1, midTop, mid2, end]);
    const archMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(archCurve, 28, 0.0075, 8, false)),
      braidedMetalMat,
    );
    archMesh.castShadow = true;
    root.add(archMesh);
  }

  // Top junction clamp where both arches cross above the Livox LiDAR
  const apexClamp = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 12)),
    braidedMetalMat,
  );
  apexClamp.position.set(0, 0.292, 0);
  root.add(apexClamp);

  // 7. Bottom Tubular Landing Skids + Rubberized Feet
  const footGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.032, 0.028));
  for (let i = 0; i < 4; i++) {
    const c = cornerPositions[i];
    const dir = c.clone().setY(0).normalize();
    const skidCurve = new THREE.CatmullRomCurve3([
      c.clone().setY(-0.015),
      c.clone().multiplyScalar(0.86).setY(-0.092),
      c.clone().multiplyScalar(0.55).setY(-0.125),
      new THREE.Vector3(dir.x * 0.11, -0.075, dir.z * 0.11),
    ]);
    const skidMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(skidCurve, 14, 0.0055, 6, false)),
      darkCarbonMat,
    );
    root.add(skidMesh);

    const foot = new THREE.Mesh(footGeo, darkCarbonMat);
    foot.position.set(c.x * 0.78, -0.115, c.z * 0.78);
    foot.rotation.y = -armAngles[i];
    root.add(foot);
  }

  const baseFoamColor = new THREE.Color(0xf7f8fa);
  const chosenColor = new THREE.Color();

  const setChassisColor = (hex: string) => {
    chosenColor.set(hex);
    shellMat.color.copy(chosenColor);
    // Keep white foam crisp when near white, or subtly tint outer guard to harmonize with custom shell color
    const isLightNeutral = chosenColor.r > 0.85 && chosenColor.g > 0.85 && chosenColor.b > 0.85;
    foamMat.color.copy(baseFoamColor);
    if (!isLightNeutral) {
      foamMat.color.lerp(chosenColor, 0.14);
    }
  };
  setChassisColor(initialColor);

  return {
    root,
    propellers,
    lidarOriginLocal: new THREE.Vector3(0, 0.185, -0.005),
    // Positioned directly ahead of the protruding depth camera lens & front foam bumper for 100% unobstructed POV
    depthCamOriginLocal: new THREE.Vector3(0, 0.032, -0.43),
    setChassisColor,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
