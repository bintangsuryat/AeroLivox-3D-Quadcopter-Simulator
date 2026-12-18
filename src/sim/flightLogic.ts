import type {
  ControlInput,
  DronePhysicsState,
  FlightMode,
  GateConfig,
  HeightMode,
  LidarHit,
  ObstacleConfig,
  Vec3,
  Waypoint,
} from './types';

export const DRONE_SPAWN: Vec3 = { x: 0, y: 0.14, z: 9.5 };
export const MAX_LIDAR_RANGE = 18.0;
export const DRONE_COLLISION_RADIUS = 0.47;
export const DRONE_HEIGHT_DOWN = 0.14;
export const DRONE_HEIGHT_UP = 0.28;
export const ARENA_BOUNDS = {
  minX: -19.2,
  maxX: 19.2,
  minZ: -21.2,
  maxZ: 15.2,
  maxY: 7.5,
};

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function yawToHeadingDeg(yawRad: number): number {
  const deg = ((-yawRad * 180) / Math.PI) % 360;
  const normalized = deg < 0 ? deg + 360 : deg;
  return normalized === 0 ? 0 : normalized;
}

/**
 * Center altitude of an orange gate's inner opening.
 */
export function getGateCenterAltitude(gate: GateConfig): number {
  return gate.pedestalHeight + gate.height * 0.52;
}

/**
 * Generates an evenly-spaced 3D slalom/circuit course of customizable orange gates (1..12)
 * starting directly ahead of the drone's spawn point so Gate 1 is always clearly visible.
 */
export function generateGateCourse(count: number, gateSize = 2.4): {
  gates: GateConfig[];
  obstacles: ObstacleConfig[];
} {
  const safeCount = clamp(Math.round(count), 1, 12);
  const clampedSize = clamp(gateSize, 1.5, 4.0);
  const gates: GateConfig[] = [];

  // Closed-ish slalom loop in arena coordinates (-16..16 X, -18..10 Z)
  for (let i = 0; i < safeCount; i++) {
    let x = 0;
    let z = 0;
    let rotY = 0;

    if (safeCount === 1) {
      x = 0;
      z = -2.5;
      rotY = 0;
    } else if (safeCount <= 5) {
      // Forward slalom arc sweeping into a return curve
      const t = i / Math.max(1, safeCount - 1);
      const angle = t * Math.PI * 1.15;
      if (i === 0) {
        x = 0;
        z = 1.5;
        rotY = 0.08;
      } else {
        const radiusX = 9.5;
        const radiusZ = 10.5;
        x = Math.sin(angle) * radiusX;
        z = 1.5 - Math.sin(angle * 0.75) * radiusZ - t * 6.5;
        // Tangent heading along path
        const dx = Math.cos(angle) * radiusX * 0.4;
        const dz = -Math.cos(angle * 0.75) * radiusZ * 0.35 - 1.5;
        rotY = Math.atan2(-dx, -dz);
      }
    } else {
      // Full figure-oval circuit around arena
      const t = i / safeCount;
      const theta = -Math.PI / 2 + t * Math.PI * 2;
      const rx = 11.5;
      const rz = 11.5;
      const centerZ = -4.0;
      // Offset so Gate 0 starts near (0, 2.5) facing -Z
      x = Math.cos(theta + Math.PI / 2) * rx;
      z = centerZ + Math.sin(theta + Math.PI / 2) * rz * 0.92;
      if (i === 0) {
        x = 0;
        z = 2.0;
        rotY = -0.35;
      } else {
        const nextTheta = -Math.PI / 2 + ((i + 0.35) / safeCount) * Math.PI * 2;
        const nx = Math.cos(nextTheta + Math.PI / 2) * rx;
        const nz = centerZ + Math.sin(nextTheta + Math.PI / 2) * rz * 0.92;
        rotY = Math.atan2(-(nx - x), -(nz - z));
      }
    }

    // Varied pedestal heights so Gate-Adaptive Altitude visibly climbs and descends
    const heightVariation = [0.25, 0.85, 0.45, 1.15, 0.35, 0.95][i % 6];
    const pedestalHeight = i === 0 ? 0.3 : heightVariation;

    gates.push({
      id: i + 1,
      position: { x: Number(x.toFixed(2)), y: 0, z: Number(z.toFixed(2)) },
      rotationY: rotY,
      width: clampedSize * 1.12,
      height: clampedSize,
      pedestalHeight,
      passed: false,
    });
  }

  // Place studio obstacle pillars offset from gate corridors so LiDAR detects & avoids them
  const obstacles: ObstacleConfig[] = [
    { id: 1, position: { x: -4.8, y: 0, z: -2.2 }, radius: 0.55, height: 3.4, kind: 'pillar' },
    { id: 2, position: { x: 4.9, y: 0, z: -6.8 }, radius: 0.6, height: 3.8, kind: 'pillar' },
    { id: 3, position: { x: -1.5, y: 0, z: -12.5 }, radius: 0.65, height: 3.2, kind: 'block' },
    { id: 4, position: { x: 10.5, y: 0, z: 3.5 }, radius: 0.55, height: 3.5, kind: 'pillar' },
    { id: 5, position: { x: -10.5, y: 0, z: 4.5 }, radius: 0.55, height: 3.0, kind: 'block' },
  ];

  return { gates, obstacles };
}

/**
 * Ensures any final landing touchdown spot sits safely away from orange gates,
 * studio obstacle pillars, and arena walls (>= 2.8m clearance from gate centers).
 */
export function computeSafeLandingPosition(
  pos: Vec3,
  gates: GateConfig[],
  obstacles: ObstacleConfig[] = [],
): Vec3 {
  let lx = clamp(pos.x, ARENA_BOUNDS.minX + 1.4, ARENA_BOUNDS.maxX - 1.4);
  let lz = clamp(pos.z, ARENA_BOUNDS.minZ + 1.4, ARENA_BOUNDS.maxZ - 1.4);

  // Run two relaxation passes against gates and obstacles
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      const safeGateDist = Math.max(2.9, g.width * 1.15);
      const dx = lx - g.position.x;
      const dz = lz - g.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < safeGateDist) {
        // Prefer pushing along the gate's exit normal (-sin, -cos) if very close to center
        const nx = -Math.sin(g.rotationY);
        const nz = -Math.cos(g.rotationY);
        const dirX = dist > 0.25 ? dx / dist : nx;
        const dirZ = dist > 0.25 ? dz / dist : nz;
        lx = g.position.x + dirX * safeGateDist;
        lz = g.position.z + dirZ * safeGateDist;
      }
    }

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const safeObsDist = obs.radius + 1.45;
      const dx = lx - obs.position.x;
      const dz = lz - obs.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < safeObsDist) {
        const dirX = dist > 0.1 ? dx / dist : 1;
        const dirZ = dist > 0.1 ? dz / dist : 0;
        lx = obs.position.x + dirX * safeObsDist;
        lz = obs.position.z + dirZ * safeObsDist;
      }
    }

    lx = clamp(lx, ARENA_BOUNDS.minX + 1.4, ARENA_BOUNDS.maxX - 1.4);
    lz = clamp(lz, ARENA_BOUNDS.minZ + 1.4, ARENA_BOUNDS.maxZ - 1.4);
  }

  return {
    x: Number(lx.toFixed(2)),
    y: pos.y,
    z: Number(lz.toFixed(2)),
  };
}

/**
 * Creates a waypoint list routing cleanly through every orange gate's center aperture,
 * optionally followed by a clear landing pad waypoint safely past the final gate.
 */
export function buildGateWaypoints(
  gates: GateConfig[],
  matchGateHeight: boolean,
  cursorAlt: number,
  includeSafeLandingWp = true,
  obstacles: ObstacleConfig[] = [],
): Waypoint[] {
  const list: Waypoint[] = gates.map((gate, idx) => ({
    id: idx + 1,
    gateId: gate.id,
    position: {
      x: gate.position.x,
      y: matchGateHeight ? getGateCenterAltitude(gate) : cursorAlt,
      z: gate.position.z,
    },
    reached: false,
  }));

  if (includeSafeLandingWp && gates.length > 0) {
    const lastGate = gates[gates.length - 1];
    const exitX = -Math.sin(lastGate.rotationY);
    const exitZ = -Math.cos(lastGate.rotationY);
    const rawPad: Vec3 = {
      x: lastGate.position.x + exitX * 3.6,
      y: matchGateHeight ? clamp(getGateCenterAltitude(lastGate) * 0.75, 0.85, 1.5) : clamp(cursorAlt, 0.85, 1.8),
      z: lastGate.position.z + exitZ * 3.6,
    };
    const safePad = computeSafeLandingPosition(rawPad, gates, obstacles);
    list.push({
      id: gates.length + 1,
      position: safePad,
      reached: false,
    });
  }

  return list;
}

/**
 * Computes desired altitude based on active mode, gate-adaptive toggle, and cursor altitude.
 */
export function computeTargetAltitude(params: {
  mode: FlightMode;
  heightMode: HeightMode;
  cursorAltitude: number;
  constantManualAltitude: number;
  activeWaypoint: Waypoint | null;
  gates: GateConfig[];
}): number {
  const { mode, heightMode, cursorAltitude, constantManualAltitude, activeWaypoint, gates } = params;

  if (mode === 'manual') {
    return clamp(constantManualAltitude, 0.5, 6.0);
  }

  if (heightMode === 'gate_adaptive') {
    if (activeWaypoint?.gateId !== undefined) {
      const gate = gates.find((g) => g.id === activeWaypoint.gateId);
      if (gate) {
        return clamp(getGateCenterAltitude(gate), 0.8, 6.0);
      }
    }
    if (activeWaypoint) {
      return clamp(activeWaypoint.position.y, 0.6, 6.0);
    }
  }

  return clamp(cursorAltitude, 0.6, 6.0);
}

/**
 * Computes an obstacle-avoidance steering vector in XZ from live LiDAR hits.
 * Uses soft repulsion outside the safety envelope so the drone cleanly steers around
 * gate pillars and studio columns without jittering.
 */
export function computeAvoidanceVector(
  dronePos: Vec3,
  hits: LidarHit[],
  safetyRadius = 1.9,
): Vec3 {
  let ax = 0;
  let az = 0;
  let weightSum = 0;

  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i];
    if (!hit.isObstacle || hit.distance >= safetyRadius || hit.distance < 0.15) continue;

    // Ignore floor hits well below the drone
    if (hit.worldPoint.y < dronePos.y - 0.55) continue;

    const dx = dronePos.x - hit.worldPoint.x;
    const dz = dronePos.z - hit.worldPoint.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) continue;

    const strength = (safetyRadius - hit.distance) / safetyRadius;
    const weight = strength * strength;
    ax += (dx / len) * weight;
    az += (dz / len) * weight;
    weightSum += weight;
  }

  if (weightSum <= 0.0001) {
    return { x: 0, y: 0, z: 0 };
  }

  const norm = Math.hypot(ax, az);
  if (norm < 0.001) return { x: 0, y: 0, z: 0 };
  const scale = clamp(weightSum * 1.4, 0, 2.2);
  return { x: (ax / norm) * scale, y: 0, z: (az / norm) * scale };
}

/**
 * Detects whether the drone crossed through an orange gate's inner plane between prevPos and currPos.
 */
export function checkGatePass(prevPos: Vec3, currPos: Vec3, gate: GateConfig): boolean {
  const nx = -Math.sin(gate.rotationY);
  const nz = -Math.cos(gate.rotationY);
  const rx = Math.cos(gate.rotationY);
  const rz = -Math.sin(gate.rotationY);

  const prevRelX = prevPos.x - gate.position.x;
  const prevRelZ = prevPos.z - gate.position.z;
  const currRelX = currPos.x - gate.position.x;
  const currRelZ = currPos.z - gate.position.z;

  const prevSignedDist = prevRelX * nx + prevRelZ * nz;
  const currSignedDist = currRelX * nx + currRelZ * nz;

  // Must cross plane (sign change or touching plane within step)
  const crossed =
    (prevSignedDist <= 0 && currSignedDist > 0) ||
    (prevSignedDist >= 0 && currSignedDist < 0);
  if (!crossed) return false;

  const t = Math.abs(prevSignedDist) / (Math.abs(prevSignedDist) + Math.abs(currSignedDist) + 1e-6);
  const crossX = prevPos.x + (currPos.x - prevPos.x) * t;
  const crossY = prevPos.y + (currPos.y - prevPos.y) * t;
  const crossZ = prevPos.z + (currPos.z - prevPos.z) * t;

  const lateralOffset = Math.abs((crossX - gate.position.x) * rx + (crossZ - gate.position.z) * rz);
  const minY = gate.pedestalHeight + 0.15;
  const maxY = gate.pedestalHeight + gate.height - 0.15;

  return lateralOffset <= gate.width * 0.55 && crossY >= minY && crossY <= maxY;
}

export function createInitialDroneState(): DronePhysicsState {
  return {
    position: { ...DRONE_SPAWN },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: 0,
    yawRate: 0,
    pitchDeg: 0,
    rollDeg: 0,
    targetAltitude: 1.8,
    armed: false,
    flying: false,
    missionPhase: 'idle',
    motorsPwm: [1000, 1000, 1000, 1000],
    batteryPct: 100,
    batteryVoltage: 16.8,
    activeWaypointIndex: 0,
    gatesPassedCount: 0,
    lidarMinDist: MAX_LIDAR_RANGE,
    collisionCount: 0,
    lastCollisionKind: 'none',
  };
}

function resolveHorizCircleVsAabb3D(
  pos: Vec3,
  vel: Vec3,
  radius: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  restitution = 0.45,
): boolean {
  // Check vertical envelope against box Y span
  if (pos.y + DRONE_HEIGHT_UP <= minY || pos.y - DRONE_HEIGHT_DOWN >= maxY) {
    return false;
  }

  const cx = clamp(pos.x, minX, maxX);
  const cz = clamp(pos.z, minZ, maxZ);
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return false;
  }

  const dist = Math.sqrt(distSq);
  let horizPen = 0;
  let nx = 0;
  let nz = 0;

  if (dist > 1e-5) {
    horizPen = radius - dist;
    nx = dx / dist;
    nz = dz / dist;
  } else {
    // Center inside rectangle in XZ -> push along closest XZ face
    const dLeft = Math.abs(pos.x - minX);
    const dRight = Math.abs(maxX - pos.x);
    const dBack = Math.abs(pos.z - minZ);
    const dFront = Math.abs(maxZ - pos.z);
    const minFace = Math.min(dLeft, dRight, dBack, dFront);
    if (minFace === dLeft) {
      nx = -1;
      horizPen = dLeft + radius;
    } else if (minFace === dRight) {
      nx = 1;
      horizPen = dRight + radius;
    } else if (minFace === dBack) {
      nz = -1;
      horizPen = dBack + radius;
    } else {
      nz = 1;
      horizPen = dFront + radius;
    }
  }

  // Compare horizontal penetration vs vertical penetration so flying over/under a bar resolves vertically
  const penDown = pos.y + DRONE_HEIGHT_UP - minY;
  const penUp = maxY - (pos.y - DRONE_HEIGHT_DOWN);
  const vertPen = Math.min(penDown, penUp);

  if (vertPen < horizPen * 0.85) {
    if (penDown < penUp) {
      pos.y = minY - DRONE_HEIGHT_UP;
      if (vel.y > 0) vel.y = -vel.y * restitution;
    } else {
      pos.y = maxY + DRONE_HEIGHT_DOWN;
      if (vel.y < 0) vel.y = -vel.y * restitution;
    }
  } else {
    pos.x += nx * horizPen;
    pos.z += nz * horizPen;
    const vDotN = vel.x * nx + vel.z * nz;
    if (vDotN < 0) {
      vel.x -= (1 + restitution) * vDotN * nx;
      vel.z -= (1 + restitution) * vDotN * nz;
    }
  }

  return true;
}

/**
 * Resolves solid physical collisions between the quadcopter's EPP guard envelope
 * and arena walls, studio columns/blocks, and orange gate pillars/crossbars.
 */
export function resolveDroneCollisions(params: {
  position: Vec3;
  velocity: Vec3;
  gates: GateConfig[];
  obstacles: ObstacleConfig[];
}): { collided: boolean; kind: 'none' | 'gate' | 'obstacle' | 'wall' } {
  const { position, velocity, gates, obstacles } = params;
  const R = DRONE_COLLISION_RADIUS;
  let collided = false;
  let kind: 'none' | 'gate' | 'obstacle' | 'wall' = 'none';

  // 1. Arena Perimeter Walls
  if (position.x - R < ARENA_BOUNDS.minX) {
    position.x = ARENA_BOUNDS.minX + R;
    if (velocity.x < 0) velocity.x = Math.max(0.35, -velocity.x * 0.45);
    collided = true;
    kind = 'wall';
  } else if (position.x + R > ARENA_BOUNDS.maxX) {
    position.x = ARENA_BOUNDS.maxX - R;
    if (velocity.x > 0) velocity.x = Math.min(-0.35, -velocity.x * 0.45);
    collided = true;
    kind = 'wall';
  }

  if (position.z - R < ARENA_BOUNDS.minZ) {
    position.z = ARENA_BOUNDS.minZ + R;
    if (velocity.z < 0) velocity.z = Math.max(0.35, -velocity.z * 0.45);
    collided = true;
    kind = 'wall';
  } else if (position.z + R > ARENA_BOUNDS.maxZ) {
    position.z = ARENA_BOUNDS.maxZ - R;
    if (velocity.z > 0) velocity.z = Math.min(-0.35, -velocity.z * 0.45);
    collided = true;
    kind = 'wall';
  }

  // 2. Studio Obstacle Pillars & Blocks
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const maxY = obs.height + 0.08;
    if (position.y - DRONE_HEIGHT_DOWN >= maxY) continue;

    if (obs.kind === 'pillar') {
      const dx = position.x - obs.position.x;
      const dz = position.z - obs.position.z;
      const dist = Math.hypot(dx, dz);
      const minDist = R + obs.radius;
      if (dist < minDist) {
        const nx = dist > 1e-4 ? dx / dist : 0;
        const nz = dist > 1e-4 ? dz / dist : 1;
        const pen = minDist - dist;
        position.x += nx * pen;
        position.z += nz * pen;
        const vDotN = velocity.x * nx + velocity.z * nz;
        if (vDotN < 0) {
          velocity.x -= 1.45 * vDotN * nx;
          velocity.z -= 1.45 * vDotN * nz;
        }
        collided = true;
        kind = 'obstacle';
      }
    } else {
      const half = obs.radius * 0.93;
      if (
        resolveHorizCircleVsAabb3D(
          position,
          velocity,
          R,
          obs.position.x - half,
          obs.position.x + half,
          0,
          maxY,
          obs.position.z - half,
          obs.position.z + half,
          0.45,
        )
      ) {
        collided = true;
        kind = 'obstacle';
      }
    }
  }

  // 3. Orange Racing Gate Pillars, Bottom Sills & Top Crossbars
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    const cos = Math.cos(g.rotationY);
    const sin = Math.sin(g.rotationY);

    const relX = position.x - g.position.x;
    const relZ = position.z - g.position.z;

    // World -> Gate Local (inverse of Y-rotation)
    const localPos: Vec3 = {
      x: relX * cos - relZ * sin,
      y: position.y,
      z: relX * sin + relZ * cos,
    };
    const localVel: Vec3 = {
      x: velocity.x * cos - velocity.z * sin,
      y: velocity.y,
      z: velocity.x * sin + velocity.z * cos,
    };

    let gateHit = false;
    const halfW = g.width / 2;
    const pillarR = 0.11;
    const totalTopY = g.pedestalHeight + g.height;
    const sillY = Math.max(0.06, g.pedestalHeight);

    // Left & Right vertical pillars
    if (localPos.y - DRONE_HEIGHT_DOWN < totalTopY + 0.18) {
      for (const px of [-halfW - pillarR, halfW + pillarR]) {
        const dx = localPos.x - px;
        const dz = localPos.z;
        const dist = Math.hypot(dx, dz);
        const minDist = R + pillarR;
        if (dist < minDist) {
          const nx = dist > 1e-4 ? dx / dist : 0;
          const nz = dist > 1e-4 ? dz / dist : 1;
          const pen = minDist - dist;
          localPos.x += nx * pen;
          localPos.z += nz * pen;
          const vDotN = localVel.x * nx + localVel.z * nz;
          if (vDotN < 0) {
            localVel.x -= 1.45 * vDotN * nx;
            localVel.z -= 1.45 * vDotN * nz;
          }
          gateHit = true;
        }
      }
    }

    // Bottom aperture sill bar
    if (
      resolveHorizCircleVsAabb3D(
        localPos,
        localVel,
        R,
        -halfW - pillarR,
        halfW + pillarR,
        sillY - 0.06,
        sillY + 0.06,
        -0.08,
        0.08,
        0.45,
      )
    ) {
      gateHit = true;
    }

    // Top crossbar + sign frame
    if (
      resolveHorizCircleVsAabb3D(
        localPos,
        localVel,
        R,
        -halfW - pillarR * 1.4,
        halfW + pillarR * 1.4,
        totalTopY,
        totalTopY + 0.2,
        -0.1,
        0.1,
        0.45,
      )
    ) {
      gateHit = true;
    }

    if (gateHit) {
      // Gate Local -> World
      position.x = g.position.x + localPos.x * cos + localPos.z * sin;
      position.y = localPos.y;
      position.z = g.position.z - localPos.x * sin + localPos.z * cos;

      velocity.x = localVel.x * cos + localVel.z * sin;
      velocity.y = localVel.y;
      velocity.z = -localVel.x * sin + localVel.z * cos;

      collided = true;
      kind = 'gate';
    }
  }

  return { collided, kind };
}

export interface StepParams {
  state: DronePhysicsState;
  mode: FlightMode;
  heightMode: HeightMode;
  cursorAltitude: number;
  constantManualAltitude: number;
  autoLandAtFinalWp?: boolean;
  manualInput: ControlInput;
  waypoints: Waypoint[];
  gates: GateConfig[];
  obstacles?: ObstacleConfig[];
  lidarHits: LidarHit[];
  dt: number;
}

export interface StepResult {
  nextState: DronePhysicsState;
  reachedWaypointIndex: number | null;
  passedGateIds: number[];
  missionCompleted: boolean;
  collided: boolean;
}

/**
 * Advances quadcopter physics, autonomous LiDAR waypoint steering, or manual constant-altitude flight.
 */
export function stepDronePhysics(params: StepParams): StepResult {
  const {
    state,
    mode,
    heightMode,
    cursorAltitude,
    constantManualAltitude,
    autoLandAtFinalWp = true,
    manualInput,
    waypoints,
    gates,
    obstacles = [],
    lidarHits,
    dt,
  } = params;

  const safeDt = clamp(dt, 0.001, 0.05);
  const next: DronePhysicsState = {
    ...state,
    position: { ...state.position },
    velocity: { ...state.velocity },
    motorsPwm: [...state.motorsPwm] as [number, number, number, number],
  };

  let reachedWaypointIndex: number | null = null;
  let missionCompleted = false;
  const passedGateIds: number[] = [];

  if (!next.armed || !next.flying) {
    // Grounded / disarmed idle settle
    next.position.y = Math.max(0.14, next.position.y - safeDt * 1.8);
    if (next.position.y <= 0.145) {
      next.position.y = 0.14;
      next.velocity.x *= 0.85;
      next.velocity.y = 0;
      next.velocity.z *= 0.85;
      next.pitchDeg *= 0.85;
      next.rollDeg *= 0.85;
    }
    next.motorsPwm = [1000, 1000, 1000, 1000];
    return { nextState: next, reachedWaypointIndex, passedGateIds, missionCompleted, collided: false };
  }

  const activeWp =
    waypoints.length > 0 && next.activeWaypointIndex < waypoints.length
      ? waypoints[next.activeWaypointIndex]
      : null;

  const finalWp = waypoints.length > 0 ? waypoints[waypoints.length - 1] : null;

  if (mode === 'auto' && next.missionPhase === 'landing' && finalWp) {
    // Controlled vertical descent over final waypoint landing pad (guaranteed clear of any gate)
    const landPos = computeSafeLandingPosition(finalWp.position, gates, obstacles);
    next.targetAltitude = 0.14;
    const dx = landPos.x - next.position.x;
    const dz = landPos.z - next.position.z;
    const desiredVx = clamp(dx * 2.4, -1.5, 1.5);
    const desiredVz = clamp(dz * 2.4, -1.5, 1.5);
    const prevPos = { ...next.position };

    const ax = (desiredVx - next.velocity.x) * 4.5;
    const az = (desiredVz - next.velocity.z) * 4.5;
    next.velocity.x += ax * safeDt;
    next.velocity.z += az * safeDt;

    // Gentle flared descent speed
    const descentRate = next.position.y > 0.6 ? -0.78 : -0.36;
    next.velocity.y += (descentRate - next.velocity.y) * 5.0 * safeDt;

    next.position.x += next.velocity.x * safeDt;
    next.position.y = clamp(next.position.y + next.velocity.y * safeDt, 0.14, ARENA_BOUNDS.maxY);
    next.position.z += next.velocity.z * safeDt;

    const col = resolveDroneCollisions({
      position: next.position,
      velocity: next.velocity,
      gates,
      obstacles,
    });
    if (col.collided) {
      next.collisionCount += 1;
      next.lastCollisionKind = col.kind;
    }

    const attAlpha = 1 - Math.exp(-8 * safeDt);
    next.pitchDeg += (0 - next.pitchDeg) * attAlpha;
    next.rollDeg += (0 - next.rollDeg) * attAlpha;
    next.yawRate = 0;

    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (!g.passed && checkGatePass(prevPos, next.position, g)) {
        passedGateIds.push(g.id);
        next.gatesPassedCount += 1;
      }
    }

    if (next.position.y <= 0.155) {
      next.position.y = 0.14;
      next.velocity = { x: 0, y: 0, z: 0 };
      next.pitchDeg = 0;
      next.rollDeg = 0;
      next.armed = false;
      next.flying = false;
      next.missionPhase = 'landed';
      next.motorsPwm = [1000, 1000, 1000, 1000];
      missionCompleted = true;
      return { nextState: next, reachedWaypointIndex, passedGateIds, missionCompleted, collided: col.collided };
    }

    const landPwm = 1380;
    next.motorsPwm = [landPwm, landPwm, landPwm, landPwm];
    return { nextState: next, reachedWaypointIndex, passedGateIds, missionCompleted, collided: col.collided };
  }

  next.missionPhase = 'flying';
  next.targetAltitude = computeTargetAltitude({
    mode,
    heightMode,
    cursorAltitude,
    constantManualAltitude,
    activeWaypoint: activeWp,
    gates,
  });

  // Desired horizontal velocity
  let desiredVx = 0;
  let desiredVz = 0;
  let desiredYaw = next.yaw;

  if (mode === 'manual') {
    // Manual flight: constant altitude hold + keyboard/gamepad horizontal & yaw
    const fwdX = -Math.sin(next.yaw);
    const fwdZ = -Math.cos(next.yaw);
    const rightX = Math.cos(next.yaw);
    const rightZ = -Math.sin(next.yaw);

    const maxManualSpeed = 5.4;
    desiredVx = (fwdX * manualInput.forward + rightX * manualInput.strafe) * maxManualSpeed;
    desiredVz = (fwdZ * manualInput.forward + rightZ * manualInput.strafe) * maxManualSpeed;

    next.yawRate = manualInput.yaw * 1.9;
    next.yaw = normalizeAngleRad(next.yaw + next.yawRate * safeDt);
  } else if (mode === 'auto' && activeWp) {
    const dx = activeWp.position.x - next.position.x;
    const dz = activeWp.position.z - next.position.z;
    const distXZ = Math.hypot(dx, dz);

    // Steering toward waypoint + LiDAR obstacle avoidance
    const cruiseSpeed = clamp(distXZ * 1.65, 2.2, 4.8);
    let steerX = distXZ > 0.05 ? (dx / distXZ) * cruiseSpeed : 0;
    let steerZ = distXZ > 0.05 ? (dz / distXZ) * cruiseSpeed : 0;

    // Use tighter clearance inside gate apertures so centered gate posts don't brake forward entry
    const avoidSafety = activeWp?.gateId !== undefined && distXZ < 2.5 ? 1.05 : 1.65;
    const avoid = computeAvoidanceVector(next.position, lidarHits, avoidSafety);
    steerX += avoid.x * 1.85;
    steerZ += avoid.z * 1.85;

    // Limit total horizontal speed
    const totalSpd = Math.hypot(steerX, steerZ);
    if (totalSpd > 5.0) {
      steerX = (steerX / totalSpd) * 5.0;
      steerZ = (steerZ / totalSpd) * 5.0;
    }

    desiredVx = steerX;
    desiredVz = steerZ;

    // Smoothly align nose with travel direction when > 0.6m away
    if (distXZ > 0.6) {
      desiredYaw = Math.atan2(-dx, -dz);
      const yawErr = normalizeAngleRad(desiredYaw - next.yaw);
      next.yawRate = clamp(yawErr * 3.5, -2.4, 2.4);
      next.yaw = normalizeAngleRad(next.yaw + next.yawRate * safeDt);
    } else {
      next.yawRate = 0;
    }

    // Waypoint arrival check
    const dist3D = Math.hypot(dx, next.targetAltitude - next.position.y, dz);
    if (distXZ < 0.72 && Math.abs(next.position.y - next.targetAltitude) < 0.85 && dist3D < 1.15) {
      reachedWaypointIndex = next.activeWaypointIndex;
      if (next.activeWaypointIndex + 1 < waypoints.length) {
        next.activeWaypointIndex += 1;
      } else if (autoLandAtFinalWp) {
        next.missionPhase = 'landing';
      } else {
        missionCompleted = true;
      }
    }
  } else {
    // Loiter hold in place
    desiredVx = 0;
    desiredVz = 0;
    next.yawRate = 0;
  }

  // Horizontal acceleration with realistic air drag
  const prevPos = { ...next.position };
  const accelGain = 4.2;
  const ax = (desiredVx - next.velocity.x) * accelGain;
  const az = (desiredVz - next.velocity.z) * accelGain;

  next.velocity.x += ax * safeDt;
  next.velocity.z += az * safeDt;

  // Vertical altitude-hold PD controller (locked constant height in Manual, adaptive in Auto)
  const altErr = next.targetAltitude - next.position.y;
  const desiredVy = clamp(altErr * 2.8, -2.6, 2.6);
  const ay = (desiredVy - next.velocity.y) * 5.5;
  next.velocity.y += ay * safeDt;

  next.position.x += next.velocity.x * safeDt;
  next.position.y = clamp(next.position.y + next.velocity.y * safeDt, 0.14, ARENA_BOUNDS.maxY);
  next.position.z += next.velocity.z * safeDt;

  // True physical obstacle collisions against gate pillars/bars, studio obstacles, and arena walls
  const col = resolveDroneCollisions({
    position: next.position,
    velocity: next.velocity,
    gates,
    obstacles,
  });
  if (col.collided) {
    next.collisionCount += 1;
    next.lastCollisionKind = col.kind;
  }

  // Convert world acceleration to local forward/right for realistic drone pitch & roll banking
  const fwdX = -Math.sin(next.yaw);
  const fwdZ = -Math.cos(next.yaw);
  const rightX = Math.cos(next.yaw);
  const rightZ = -Math.sin(next.yaw);

  const localFwdAccel = ax * fwdX + az * fwdZ;
  const localRightAccel = ax * rightX + az * rightZ;
  const localFwdVel = next.velocity.x * fwdX + next.velocity.z * fwdZ;
  const localRightVel = next.velocity.x * rightX + next.velocity.z * rightZ;

  // +pitchDeg = nose up; forward velocity + accel tilts nose down (-pitch)
  const targetPitchDeg = clamp(-(localFwdAccel * 2.1 + localFwdVel * 2.4), -22, 22);
  // +rollDeg = right wing down; rightward velocity + accel banks right (+roll)
  const targetRollDeg = clamp(localRightAccel * 2.1 + localRightVel * 2.4, -22, 22);

  const attAlpha = 1 - Math.exp(-10 * safeDt);
  next.pitchDeg += (targetPitchDeg - next.pitchDeg) * attAlpha;
  next.rollDeg += (targetRollDeg - next.rollDeg) * attAlpha;
  if (col.collided) {
    next.rollDeg = clamp(next.rollDeg + (Math.random() > 0.5 ? 5.5 : -5.5), -24, 24);
  }

  // Check orange gate crossings
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    if (!g.passed && checkGatePass(prevPos, next.position, g)) {
      passedGateIds.push(g.id);
      next.gatesPassedCount += 1;
    }
  }

  // Motor PWM outputs (1000..2000) reflecting thrust + attitude mixing (X-frame quad)
  const baseHover = 1480 + clamp(next.velocity.y * 65, -180, 260);
  const pitchMix = -next.pitchDeg * 4.5;
  const rollMix = next.rollDeg * 4.5;
  const yawMix = next.yawRate * 24;
  // M1: Front-Right, M2: Rear-Left, M3: Front-Left, M4: Rear-Right (ArduPilot Quad-X)
  next.motorsPwm = [
    Math.round(clamp(baseHover - rollMix + pitchMix + yawMix, 1100, 1980)),
    Math.round(clamp(baseHover + rollMix - pitchMix + yawMix, 1100, 1980)),
    Math.round(clamp(baseHover + rollMix + pitchMix - yawMix, 1100, 1980)),
    Math.round(clamp(baseHover - rollMix - pitchMix - yawMix, 1100, 1980)),
  ];

  // Subtle realistic battery consumption
  next.batteryPct = Math.max(5, next.batteryPct - safeDt * 0.14);
  next.batteryVoltage = Number((14.0 + (next.batteryPct / 100) * 2.8).toFixed(2));

  return {
    nextState: next,
    reachedWaypointIndex,
    passedGateIds,
    missionCompleted,
    collided: col.collided,
  };
}
