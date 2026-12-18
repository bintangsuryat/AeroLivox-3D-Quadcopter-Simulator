import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildGateWaypoints,
  checkGatePass,
  clamp,
  createInitialDroneState,
  MAX_LIDAR_RANGE,
  stepDronePhysics,
  yawToHeadingDeg,
} from '../sim/flightLogic';
import { createProceduralTextures } from '../sim/textures';
import { buildQuadcopterRig } from '../sim/droneModel';
import {
  buildArenaWallsMesh,
  buildObstacleMesh,
  buildOrangeGateMesh,
  buildWaypointsGroup,
} from '../sim/arenaBuilder';
import type {
  CameraPreset,
  ControlInput,
  DronePhysicsState,
  FlightMode,
  GateConfig,
  HeightMode,
  LidarHit,
  ObstacleConfig,
  TelemetrySnapshot,
  Vec3,
  Waypoint,
} from '../sim/types';

interface DroneViewportProps {
  mode: FlightMode;
  heightMode: HeightMode;
  cameraPreset: CameraPreset;
  gates: GateConfig[];
  obstacles: ObstacleConfig[];
  waypoints: Waypoint[];
  cursorAltitude: number;
  constantManualAltitude: number;
  autoLandAtFinalWp: boolean;
  isFlying: boolean;
  resetSignal: number;
  panelOpen: boolean;
  droneColor: string;
  virtualStick: ControlInput;
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onAddWaypoint: (pos: Vec3) => void;
  onDeleteWaypoint: (id: number) => void;
  onWaypointsUpdate: (updater: (prev: Waypoint[]) => Waypoint[]) => void;
  onGatesUpdate: (updater: (prev: GateConfig[]) => GateConfig[]) => void;
  onCursorAltitudeChange: (alt: number) => void;
  onMissionComplete: () => void;
  onGamepadChange: (connected: boolean) => void;
}

// Pre-allocated scratch math objects (zero GC in animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _lidarOrigin = new THREE.Vector3();
const _camOrigin = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export function DroneViewport({
  mode,
  heightMode,
  cameraPreset,
  gates,
  obstacles,
  waypoints,
  cursorAltitude,
  constantManualAltitude,
  autoLandAtFinalWp,
  isFlying,
  resetSignal,
  panelOpen,
  droneColor,
  virtualStick,
  onTelemetry,
  onAddWaypoint,
  onDeleteWaypoint,
  onWaypointsUpdate,
  onGatesUpdate,
  onCursorAltitudeChange,
  onMissionComplete,
  onGamepadChange,
}: DroneViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Store latest React props in refs so WebGL mount runs once without teardown
  const propsRef = useRef({
    mode,
    heightMode,
    cameraPreset,
    gates,
    obstacles,
    waypoints,
    cursorAltitude,
    constantManualAltitude,
    autoLandAtFinalWp,
    isFlying,
    panelOpen,
    droneColor,
    virtualStick,
    onTelemetry,
    onAddWaypoint,
    onDeleteWaypoint,
    onWaypointsUpdate,
    onGatesUpdate,
    onCursorAltitudeChange,
    onMissionComplete,
    onGamepadChange,
  });
  propsRef.current = {
    mode,
    heightMode,
    cameraPreset,
    gates,
    obstacles,
    waypoints,
    cursorAltitude,
    constantManualAltitude,
    autoLandAtFinalWp,
    isFlying,
    panelOpen,
    droneColor,
    virtualStick,
    onTelemetry,
    onAddWaypoint,
    onDeleteWaypoint,
    onWaypointsUpdate,
    onGatesUpdate,
    onCursorAltitudeChange,
    onMissionComplete,
    onGamepadChange,
  };

  const sceneSyncRef = useRef<{
    rebuildGatesAndObstacles: () => void;
    rebuildWaypoints: () => void;
    resetDrone: () => void;
    setDroneColor: (hex: string) => void;
  } | null>(null);

  // Sync gates / obstacles rebuild when config changes
  useEffect(() => {
    sceneSyncRef.current?.rebuildGatesAndObstacles();
  }, [gates.length, gates[0]?.height, obstacles.length]);

  useEffect(() => {
    sceneSyncRef.current?.rebuildWaypoints();
  }, [waypoints, autoLandAtFinalWp]);

  useEffect(() => {
    sceneSyncRef.current?.setDroneColor(droneColor);
  }, [droneColor]);

  useEffect(() => {
    if (resetSignal > 0) {
      sceneSyncRef.current?.resetDrone();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect software WebGL (headless SwiftShader / llvmpipe)
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Clear crisp pure white studio simulator background + horizon-matched fog
    scene.background = new THREE.Color(0xffffff);
    scene.fog = new THREE.Fog(0xffffff, 30, 74);

    // Mandatory studio environment map for metallic Livox heatsink & glossy dome reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Warm Key Light + Cool Hemisphere Fill
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0xe2e8f0, 0.95);
    hemiLight.position.set(0, 30, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff8ed, 1.55);
    keyLight.position.set(12, 22, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 65;
    keyLight.shadow.camera.left = -24;
    keyLight.shadow.camera.right = 24;
    keyLight.shadow.camera.top = 24;
    keyLight.shadow.camera.bottom = -24;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    rimLight.position.set(-14, 10, -16);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    // Calibrated 3/4 course framing: drone clear in foreground center-right, orange gates behind
    camera.position.set(1.35, 1.08, 12.65);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 0.9;
    controls.maxDistance = 44;
    controls.target.set(-0.35, 0.35, 8.2);
    controls.update();

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAnisotropy);

    // Pure white studio floor with crisp technical grid
    const floorGeo = new THREE.PlaneGeometry(140, 140);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.floorGrid,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Studio Arena Perimeter Barrier Walls (physical obstacle & LiDAR boundary)
    const arenaWalls = buildArenaWallsMesh();
    scene.add(arenaWalls.group);

    // Center Arena Floor Medallion with Bean Electronics Labs Logo (exact 3:1 aspect ratio)
    const logoTex = new THREE.TextureLoader().load(
      '/assets/aistudio/bean_ee501aef.png',
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAnisotropy;
        logoMat.needsUpdate = true;
        if (!disposed && isSoftwareGl) {
          renderer.render(scene, camera);
        }
      },
    );
    logoTex.colorSpace = THREE.SRGBColorSpace;
    const logoGeo = new THREE.PlaneGeometry(4.5, 1.5);
    logoGeo.rotateX(-Math.PI / 2);
    const logoMat = new THREE.MeshBasicMaterial({
      map: logoTex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const centerLogoMesh = new THREE.Mesh(logoGeo, logoMat);
    centerLogoMesh.position.set(0, 0.012, 5.2);
    scene.add(centerLogoMesh);

    const logoFrameGeo = new THREE.RingGeometry(2.65, 2.74, 48);
    logoFrameGeo.rotateX(-Math.PI / 2);
    const logoFrameMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const centerLogoRing = new THREE.Mesh(logoFrameGeo, logoFrameMat);
    centerLogoRing.position.set(0, 0.011, 5.2);
    scene.add(centerLogoRing);

    // Build custom quadcopter rig matching attached reference image
    const droneRig = buildQuadcopterRig(textures, isSoftwareGl, propsRef.current.droneColor);
    scene.add(droneRig.root);

    // Soft radial contact shadow beneath quadcopter
    const contactShadowGeo = new THREE.PlaneGeometry(1.4, 1.4);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.position.set(0, 0.015, 0);
    scene.add(contactShadow);

    // Target altitude cursor indicator ring beneath/around drone
    const altRingGeo = new THREE.RingGeometry(0.56, 0.62, 32);
    altRingGeo.rotateX(-Math.PI / 2);
    const altRingMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const altRing = new THREE.Mesh(altRingGeo, altRingMat);
    scene.add(altRing);

    // Containers for gates, obstacles, and waypoints
    const gatesGroup = new THREE.Group();
    const obstaclesGroup = new THREE.Group();
    let waypointsGroup = new THREE.Group();
    scene.add(gatesGroup);
    scene.add(obstaclesGroup);
    scene.add(waypointsGroup);

    let lidarTargets: THREE.Object3D[] = [];
    const gateStatusStrips = new Map<number, THREE.MeshStandardMaterial>();

    const rebuildGatesAndObstacles = () => {
      while (gatesGroup.children.length > 0) {
        gatesGroup.remove(gatesGroup.children[0]);
      }
      while (obstaclesGroup.children.length > 0) {
        obstaclesGroup.remove(obstaclesGroup.children[0]);
      }
      lidarTargets = [floorMesh, ...arenaWalls.colliders];
      gateStatusStrips.clear();

      const { gates: curGates, obstacles: curObs } = propsRef.current;
      for (const g of curGates) {
        const built = buildOrangeGateMesh(g, textures);
        gatesGroup.add(built.group);
        lidarTargets.push(...built.colliders);
        gateStatusStrips.set(g.id, built.statusStripMat);
      }

      for (const o of curObs) {
        const mesh = buildObstacleMesh(o);
        obstaclesGroup.add(mesh);
        lidarTargets.push(mesh);
      }
    };

    const rebuildWaypoints = () => {
      scene.remove(waypointsGroup);
      const wps = propsRef.current.waypoints;
      if (wps.length === 0) {
        droneState.activeWaypointIndex = 0;
      } else if (droneState.activeWaypointIndex >= wps.length) {
        droneState.activeWaypointIndex = wps.length - 1;
      }
      waypointsGroup = buildWaypointsGroup(
        wps,
        droneState.activeWaypointIndex,
        new THREE.Vector3(droneState.position.x, droneState.position.y, droneState.position.z),
        propsRef.current.autoLandAtFinalWp,
        propsRef.current.gates,
        propsRef.current.obstacles,
      );
      scene.add(waypointsGroup);
    };

    // Livox Mid-360 Point Cloud Buffer (900 points rolling ring buffer)
    const POINT_CAPACITY = 900;
    const ptPositions = new Float32Array(POINT_CAPACITY * 3);
    const ptColors = new Float32Array(POINT_CAPACITY * 3);
    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(ptPositions, 3));
    ptGeo.setAttribute('color', new THREE.BufferAttribute(ptColors, 3));
    const ptMat = new THREE.PointsMaterial({
      size: 0.09,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
    });
    const lidarCloud = new THREE.Points(ptGeo, ptMat);
    lidarCloud.frustumCulled = false;
    scene.add(lidarCloud);
    let ptCursor = 0;

    // Live subtle laser scan beams (24 visible rays per sweep)
    const BEAM_COUNT = 24;
    const beamPositions = new Float32Array(BEAM_COUNT * 2 * 3);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPositions, 3));
    const beamMat = new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.28,
    });
    const lidarBeams = new THREE.LineSegments(beamGeo, beamMat);
    lidarBeams.frustumCulled = false;
    scene.add(lidarBeams);

    // Simulation state
    let droneState: DronePhysicsState = createInitialDroneState();
    let lidarSweepPhase = 0;
    const sectorDistances = new Array<number>(16).fill(MAX_LIDAR_RANGE);
    let latestHits: LidarHit[] = [];

    const resetDrone = () => {
      droneState = createInitialDroneState();
      prevWaypointIdx = 0;
      ptPositions.fill(0);
      ptGeo.attributes.position.needsUpdate = true;
      latestHits = [];
      sectorDistances.fill(MAX_LIDAR_RANGE);
      droneRig.root.position.set(droneState.position.x, droneState.position.y, droneState.position.z);
      droneRig.root.rotation.set(0, droneState.yaw, 0);
      contactShadow.position.set(droneState.position.x, 0.015, droneState.position.z);
      altRing.position.set(droneState.position.x, propsRef.current.cursorAltitude, droneState.position.z);
      altRing.visible = propsRef.current.heightMode === 'cursor_manual';
      camera.position.set(1.35, 1.08, 12.65);
      controls.target.set(propsRef.current.panelOpen ? -0.35 : 0, 0.35, 8.2);
      controls.update();
      rebuildWaypoints();
    };

    sceneSyncRef.current = {
      rebuildGatesAndObstacles,
      rebuildWaypoints,
      resetDrone,
      setDroneColor: (hex: string) => droneRig.setChassisColor(hex),
    };

    rebuildGatesAndObstacles();
    rebuildWaypoints();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Keyboard & Pointer Interaction
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const clickRaycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let isShiftAltDragging = false;
    let shiftDragStartY = 0;
    let shiftDragStartAlt = 1.8;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (e.shiftKey) {
        isShiftAltDragging = true;
        shiftDragStartY = e.clientY;
        shiftDragStartAlt = propsRef.current.cursorAltitude;
        controls.enabled = false;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isShiftAltDragging) {
        const dy = shiftDragStartY - e.clientY;
        const nextAlt = clamp(Number((shiftDragStartAlt + dy * 0.015).toFixed(2)), 0.6, 5.5);
        propsRef.current.onCursorAltitudeChange(nextAlt);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isShiftAltDragging) {
        isShiftAltDragging = false;
        controls.enabled = propsRef.current.cameraPreset === 'orbit' || propsRef.current.mode === 'planning';
        return;
      }

      // Click without drag in planning mode -> click existing WP to delete it, or click floor to place waypoint
      const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (distMoved < 6 && propsRef.current.mode === 'planning') {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        clickRaycaster.setFromCamera(pointerNdc, camera);

        const wpTargets = (waypointsGroup.userData.hitTargets as THREE.Object3D[] | undefined) ?? [];
        if (wpTargets.length > 0) {
          const wpHits = clickRaycaster.intersectObjects(wpTargets, false);
          if (wpHits.length > 0) {
            const clickedWpId = wpHits[0].object.userData.waypointId as number | undefined;
            if (clickedWpId !== undefined) {
              propsRef.current.onDeleteWaypoint(clickedWpId);
              return;
            }
          }
        }

        const hits = clickRaycaster.intersectObject(floorMesh, false);
        if (hits.length > 0) {
          const p = hits[0].point;
          if (Math.abs(p.x) <= 18.2 && p.z >= -20.2 && p.z <= 14.2) {
            propsRef.current.onAddWaypoint({
              x: Number(p.x.toFixed(2)),
              y: Number(propsRef.current.cursorAltitude.toFixed(2)),
              z: Number(p.z.toFixed(2)),
            });
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // WebGL Context loss listeners
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // ResizeObserver for crisp layout
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Livox Mid-360 Raycaster
    const lidarRaycaster = new THREE.Raycaster();
    lidarRaycaster.near = 0.2;
    lidarRaycaster.far = MAX_LIDAR_RANGE;

    const scanLidar = () => {
      _lidarOrigin.copy(droneRig.lidarOriginLocal);
      _euler.set(
        THREE.MathUtils.degToRad(droneState.pitchDeg),
        droneState.yaw,
        -THREE.MathUtils.degToRad(droneState.rollDeg),
        'YXZ',
      );
      _quat.setFromEuler(_euler);
      _lidarOrigin.applyQuaternion(_quat).add(droneRig.root.position);

      const raysPerFrame = isSoftwareGl ? 24 : 42;
      const newHits: LidarHit[] = [];
      let minDist = MAX_LIDAR_RANGE;
      sectorDistances.fill(MAX_LIDAR_RANGE);

      lidarSweepPhase += 0.43;

      for (let i = 0; i < raysPerFrame; i++) {
        // Non-repetitive Livox rosette-like azimuth + elevation sweep
        const frac = i / raysPerFrame;
        const az = lidarSweepPhase + frac * Math.PI * 2;
        const el =
          i % 3 === 0
            ? 0.02
            : i % 3 === 1
              ? 0.22 * Math.sin(az * 3 + lidarSweepPhase)
              : -0.14 + 0.12 * Math.cos(az * 2);

        const worldAz = droneState.yaw + az;
        const cosEl = Math.cos(el);
        _v1.set(-Math.sin(worldAz) * cosEl, Math.sin(el), -Math.cos(worldAz) * cosEl).normalize();

        lidarRaycaster.set(_lidarOrigin, _v1);
        const hits = lidarRaycaster.intersectObjects(lidarTargets, false);

        let hitDist = MAX_LIDAR_RANGE;
        let isObs = false;

        if (hits.length > 0) {
          const hit = hits[0];
          hitDist = hit.distance;
          isObs = hit.object !== floorMesh;

          if (isObs && hitDist < minDist) {
            minDist = hitDist;
          }

          // Update 16-bin 360° polar radar
          if (isObs) {
            const relDeg = (((-az * 180) / Math.PI) % 360 + 360) % 360;
            const bin = Math.floor((relDeg / 360) * 16) % 16;
            if (hitDist < sectorDistances[bin]) {
              sectorDistances[bin] = hitDist;
            }
          }

          const wp = hit.point;
          newHits.push({
            worldPoint: { x: wp.x, y: wp.y, z: wp.z },
            distance: hitDist,
            angleRad: az,
            elevationRad: el,
            isObstacle: isObs,
          });

          // Write into ring buffer
          const idx = ptCursor * 3;
          ptPositions[idx] = wp.x;
          ptPositions[idx + 1] = wp.y;
          ptPositions[idx + 2] = wp.z;

          if (!isObs) {
            // Subtle slate-cyan floor return
            ptColors[idx] = 0.08;
            ptColors[idx + 1] = 0.65;
            ptColors[idx + 2] = 0.85;
          } else if (hitDist < 1.6) {
            // Close obstacle warning red
            ptColors[idx] = 0.94;
            ptColors[idx + 1] = 0.22;
            ptColors[idx + 2] = 0.22;
          } else if (hitDist < 3.0) {
            // Mid-range amber
            ptColors[idx] = 0.96;
            ptColors[idx + 1] = 0.52;
            ptColors[idx + 2] = 0.08;
          } else {
            // Clear emerald-teal
            ptColors[idx] = 0.06;
            ptColors[idx + 1] = 0.72;
            ptColors[idx + 2] = 0.51;
          }
          ptCursor = (ptCursor + 1) % POINT_CAPACITY;
        }

        // Update visible laser scan beams
        if (i < BEAM_COUNT) {
          const bi = i * 6;
          beamPositions[bi] = _lidarOrigin.x;
          beamPositions[bi + 1] = _lidarOrigin.y;
          beamPositions[bi + 2] = _lidarOrigin.z;
          const beamLen = Math.min(hitDist, 7.5);
          beamPositions[bi + 3] = _lidarOrigin.x + _v1.x * beamLen;
          beamPositions[bi + 4] = _lidarOrigin.y + _v1.y * beamLen;
          beamPositions[bi + 5] = _lidarOrigin.z + _v1.z * beamLen;
        }
      }

      ptGeo.attributes.position.needsUpdate = true;
      ptGeo.attributes.color.needsUpdate = true;
      beamGeo.attributes.position.needsUpdate = true;
      latestHits = newHits;
      droneState.lidarMinDist = minDist;
    };

    // Main loop with Software-WebGL pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let lastHudPublish = 0;
    let lastGamepadState = false;
    let prevWaypointIdx = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const p = propsRef.current;

      // Read Keyboard + Gamepad + Virtual Stick for Manual Mode
      let fwd = 0;
      let strafe = 0;
      let yawIn = 0;

      if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
      if (keys['KeyS'] || keys['ArrowDown']) fwd -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) strafe += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) strafe -= 1;
      if (keys['KeyQ']) yawIn += 1;
      if (keys['KeyE']) yawIn -= 1;

      // Poll physical Gamepad / Controller if connected
      let gamepadConnected = false;
      const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const gp of gamepads) {
        if (gp && gp.connected) {
          gamepadConnected = true;
          const deadzone = 0.14;
          const ax0 = Math.abs(gp.axes[0] || 0) > deadzone ? gp.axes[0] : 0; // Left stick X -> Yaw
          const ax2 = Math.abs(gp.axes[2] || 0) > deadzone ? gp.axes[2] : 0; // Right stick X -> Strafe
          const ax3 = Math.abs(gp.axes[3] || 0) > deadzone ? gp.axes[3] : 0; // Right stick Y -> Pitch/Fwd
          yawIn -= ax0;
          strafe += ax2;
          fwd -= ax3;
          break;
        }
      }
      if (gamepadConnected !== lastGamepadState) {
        lastGamepadState = gamepadConnected;
        p.onGamepadChange(gamepadConnected);
      }

      fwd = clamp(fwd + p.virtualStick.forward, -1, 1);
      strafe = clamp(strafe + p.virtualStick.strafe, -1, 1);
      yawIn = clamp(yawIn + p.virtualStick.yaw, -1, 1);

      // Sync Armed / Flying state from React prop (allow landing phase to auto-disarm on touchdown)
      if (p.isFlying && droneState.missionPhase !== 'landed') {
        droneState.armed = true;
        droneState.flying = true;
      } else if (p.mode === 'manual') {
        droneState.armed = true;
        droneState.flying = true;
      } else if (!p.isFlying) {
        droneState.armed = false;
        droneState.flying = false;
        if (droneState.missionPhase === 'landed') {
          droneState.missionPhase = 'idle';
        }
      }

      // Scan live 3D LiDAR
      scanLidar();

      // Advance quadcopter physics
      const stepRes = stepDronePhysics({
        state: droneState,
        mode: p.mode,
        heightMode: p.heightMode,
        cursorAltitude: p.cursorAltitude,
        constantManualAltitude: p.constantManualAltitude,
        autoLandAtFinalWp: p.autoLandAtFinalWp,
        manualInput: { forward: fwd, strafe, yaw: yawIn },
        waypoints: p.waypoints,
        gates: p.gates,
        obstacles: p.obstacles,
        lidarHits: latestHits,
        dt,
      });
      droneState = stepRes.nextState;

      // Mark passed gates & reached waypoints
      if (stepRes.passedGateIds.length > 0) {
        for (const gid of stepRes.passedGateIds) {
          const strip = gateStatusStrips.get(gid);
          if (strip) {
            strip.color.setHex(0x10b981);
            strip.emissive.setHex(0x10b981);
            strip.emissiveIntensity = 0.65;
          }
        }
        p.onGatesUpdate((prev) =>
          prev.map((g) => (stepRes.passedGateIds.includes(g.id) ? { ...g, passed: true } : g)),
        );
      }

      if (stepRes.reachedWaypointIndex !== null) {
        const reachedIdx = stepRes.reachedWaypointIndex;
        p.onWaypointsUpdate((prev) =>
          prev.map((w, idx) => (idx === reachedIdx ? { ...w, reached: true } : w)),
        );
      }

      if (droneState.activeWaypointIndex !== prevWaypointIdx) {
        prevWaypointIdx = droneState.activeWaypointIndex;
        rebuildWaypoints();
      }

      if (stepRes.missionCompleted) {
        p.onMissionComplete();
      }

      // Apply transform to 3D quadcopter rig
      droneRig.root.position.set(droneState.position.x, droneState.position.y, droneState.position.z);
      droneRig.root.rotation.set(
        THREE.MathUtils.degToRad(droneState.pitchDeg),
        droneState.yaw,
        -THREE.MathUtils.degToRad(droneState.rollDeg),
      );

      // Spin propellers realistically based on PWM
      for (let i = 0; i < 4; i++) {
        const spinDir = i % 2 === 0 ? 1 : -1;
        const speed = droneState.armed ? 22 + (droneState.motorsPwm[i] - 1000) * 0.035 : 0;
        droneRig.propellers[i].rotation.y += spinDir * speed * dt;
      }

      // Update contact shadow & target altitude cursor ring
      contactShadow.position.set(droneState.position.x, 0.015, droneState.position.z);
      const shadowScale = clamp(1.25 - droneState.position.y * 0.08, 0.55, 1.25);
      contactShadow.scale.set(shadowScale, 1, shadowScale);
      contactShadowMat.opacity = clamp(0.5 - droneState.position.y * 0.06, 0.14, 0.5);

      const ringY = p.mode === 'planning' ? p.cursorAltitude : droneState.targetAltitude;
      altRing.position.set(droneState.position.x, ringY, droneState.position.z);
      altRing.visible = p.heightMode === 'cursor_manual';

      // Smooth damped camera choreography
      const isOrbitMode = p.cameraPreset === 'orbit' || (p.mode === 'planning' && p.cameraPreset === 'chase');
      controls.enabled = isOrbitMode;

      // Offset camera target slightly left when AHRS panel is open so drone sits cleanly in open right space
      const hudOffsetScale = p.panelOpen ? -0.45 : 0;
      const rightX = Math.cos(droneState.yaw);
      const rightZ = -Math.sin(droneState.yaw);

      if (p.cameraPreset === 'depth') {
        // First-person Stereo Depth Camera View mounted at the nose
        _camOrigin.copy(droneRig.depthCamOriginLocal);
        _euler.set(
          THREE.MathUtils.degToRad(droneState.pitchDeg),
          droneState.yaw,
          -THREE.MathUtils.degToRad(droneState.rollDeg),
          'YXZ',
        );
        _quat.setFromEuler(_euler);
        _camOrigin.applyQuaternion(_quat).add(droneRig.root.position);
        _v2.set(0, 0, -10).applyQuaternion(_quat).add(_camOrigin);
        camera.position.copy(_camOrigin);
        camera.lookAt(_v2);
      } else if (p.cameraPreset === 'top') {
        const camAlpha = 1 - Math.exp(-6 * dt);
        _v2.set(droneState.position.x + hudOffsetScale * 4, 24, droneState.position.z + 2.5);
        camera.position.lerp(_v2, camAlpha);
        _camTarget.set(droneState.position.x + hudOffsetScale * 4, 0, droneState.position.z - 2);
        camera.lookAt(_camTarget);
      } else if (p.cameraPreset === 'chase' && p.mode !== 'planning') {
        const camAlpha = 1 - Math.exp(-5.5 * dt);
        const fwdX = -Math.sin(droneState.yaw);
        const fwdZ = -Math.cos(droneState.yaw);
        _v2.set(
          droneState.position.x - fwdX * 3.1 + rightX * hudOffsetScale,
          droneState.position.y + 1.15,
          droneState.position.z - fwdZ * 3.1 + rightZ * hudOffsetScale,
        );
        camera.position.lerp(_v2, camAlpha);
        _camTarget.set(
          droneState.position.x + fwdX * 2.2 + rightX * hudOffsetScale,
          droneState.position.y + 0.1,
          droneState.position.z + fwdZ * 2.2 + rightZ * hudOffsetScale,
        );
        camera.lookAt(_camTarget);
      } else {
        // Orbit mode: allow free manual orbiting when grounded; follow gently while airborne
        if (droneState.flying) {
          const damp = 1 - Math.exp(-4 * dt);
          _v3.set(
            droneState.position.x + hudOffsetScale * 0.8,
            Math.max(0.32, droneState.position.y),
            droneState.position.z - 0.3,
          );
          controls.target.lerp(_v3, damp);
        }
        controls.update();
      }

      renderer.render(scene, camera);

      // Publish throttled telemetry snapshot (<= 10Hz) for ArduPilot AHRS HUD
      if (now - lastHudPublish >= 100) {
        lastHudPublish = now;
        const activeWp =
          p.waypoints.length > 0 && droneState.activeWaypointIndex < p.waypoints.length
            ? p.waypoints[droneState.activeWaypointIndex]
            : null;
        const distToWp = activeWp
          ? Math.hypot(
              activeWp.position.x - droneState.position.x,
              activeWp.position.y - droneState.position.y,
              activeWp.position.z - droneState.position.z,
            )
          : 0;

        p.onTelemetry({
          altitude: droneState.position.y,
          targetAltitude: droneState.targetAltitude,
          groundSpeed: Math.hypot(droneState.velocity.x, droneState.velocity.z),
          verticalSpeed: droneState.velocity.y,
          headingDeg: yawToHeadingDeg(droneState.yaw),
          rollDeg: droneState.rollDeg,
          pitchDeg: droneState.pitchDeg,
          distToWp,
          activeWpIndex: droneState.activeWaypointIndex,
          totalWaypoints: p.waypoints.length,
          gatesPassed: droneState.gatesPassedCount,
          totalGates: p.gates.length,
          lidarMinDist: droneState.lidarMinDist,
          batteryPct: droneState.batteryPct,
          batteryVoltage: droneState.batteryVoltage,
          motorsPwm: droneState.motorsPwm,
          armed: droneState.armed,
          missionPhase: droneState.missionPhase,
          mode: p.mode,
          heightMode: p.heightMode,
          sectorDistances: [...sectorDistances],
          collisionCount: droneState.collisionCount,
          lastCollisionKind: droneState.lastCollisionKind,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Ensure Frame 0 renders the drone, shadow, altitude ring & LiDAR at exact spawn coordinates
    droneRig.root.position.set(droneState.position.x, droneState.position.y, droneState.position.z);
    contactShadow.position.set(droneState.position.x, 0.015, droneState.position.z);
    altRing.position.set(droneState.position.x, propsRef.current.cursorAltitude, droneState.position.z);
    altRing.visible = propsRef.current.heightMode === 'cursor_manual';
    scanLidar();

    {
      const p0 = propsRef.current;
      const wp0 = p0.waypoints.length > 0 ? p0.waypoints[0] : null;
      const dist0 = wp0
        ? Math.hypot(
            wp0.position.x - droneState.position.x,
            wp0.position.y - droneState.position.y,
            wp0.position.z - droneState.position.z,
          )
        : 0;
      p0.onTelemetry({
        altitude: droneState.position.y,
        targetAltitude: droneState.targetAltitude,
        groundSpeed: 0,
        verticalSpeed: 0,
        headingDeg: yawToHeadingDeg(droneState.yaw),
        rollDeg: droneState.rollDeg,
        pitchDeg: droneState.pitchDeg,
        distToWp: dist0,
        activeWpIndex: 0,
        totalWaypoints: p0.waypoints.length,
        gatesPassed: 0,
        totalGates: p0.gates.length,
        lidarMinDist: droneState.lidarMinDist,
        batteryPct: droneState.batteryPct,
        batteryVoltage: droneState.batteryVoltage,
        motorsPwm: droneState.motorsPwm,
        armed: droneState.armed,
        missionPhase: droneState.missionPhase,
        mode: p0.mode,
        heightMode: p0.heightMode,
        sectorDistances: [...sectorDistances],
        collisionCount: droneState.collisionCount,
        lastCollisionKind: droneState.lastCollisionKind,
      });
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      droneRig.dispose();
      textures.dispose();
      logoTex.dispose();
      logoGeo.dispose();
      logoMat.dispose();
      logoFrameGeo.dispose();
      logoFrameMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      altRingGeo.dispose();
      altRingMat.dispose();
      ptGeo.dispose();
      ptMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="drone-3d-canvas"
      className="absolute inset-0 w-full h-full bg-white cursor-crosshair"
    />
  );
}
