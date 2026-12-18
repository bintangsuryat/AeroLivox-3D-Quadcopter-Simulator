import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_BOUNDS,
  buildGateWaypoints,
  checkGatePass,
  computeAvoidanceVector,
  computeSafeLandingPosition,
  computeTargetAltitude,
  createInitialDroneState,
  DRONE_COLLISION_RADIUS,
  generateGateCourse,
  resolveDroneCollisions,
  stepDronePhysics,
  yawToHeadingDeg,
} from './flightLogic';

test('generateGateCourse builds customizable number of orange gates with Gate 1 ahead of spawn', () => {
  const two = generateGateCourse(2, 2.4);
  assert.equal(two.gates.length, 2);
  assert.equal(two.gates[0].position.x, 0);
  assert.ok(two.gates[0].position.z < 9.5);

  const eight = generateGateCourse(8, 2.8);
  assert.equal(eight.gates.length, 8);
  assert.equal(eight.gates[0].height, 2.8);
});

test('gate-adaptive altitude matches each gate center height while cursor mode uses cursorAltitude', () => {
  const { gates } = generateGateCourse(4, 2.5);
  const wps = buildGateWaypoints(gates, true, 1.8);

  const gate2Alt = computeTargetAltitude({
    mode: 'auto',
    heightMode: 'gate_adaptive',
    cursorAltitude: 3.5,
    constantManualAltitude: 2.0,
    activeWaypoint: wps[1],
    gates,
  });
  const expectedGate2Alt = gates[1].pedestalHeight + gates[1].height * 0.52;
  assert.ok(Math.abs(gate2Alt - expectedGate2Alt) < 1e-6);

  const cursorAlt = computeTargetAltitude({
    mode: 'auto',
    heightMode: 'cursor_manual',
    cursorAltitude: 3.4,
    constantManualAltitude: 2.0,
    activeWaypoint: wps[1],
    gates,
  });
  assert.equal(cursorAlt, 3.4);
});

test('manual mode maintains constant altitude while moving horizontally with keyboard input', () => {
  let state = createInitialDroneState();
  state.armed = true;
  state.flying = true;
  state.position.y = 2.2;

  for (let i = 0; i < 60; i++) {
    const res = stepDronePhysics({
      state,
      mode: 'manual',
      heightMode: 'cursor_manual',
      cursorAltitude: 4.0, // Should be ignored in manual constant-altitude mode
      constantManualAltitude: 2.2,
      manualInput: { forward: 1, strafe: 0.4, yaw: -0.5 },
      waypoints: [],
      gates: [],
      lidarHits: [],
      dt: 0.016,
    });
    state = res.nextState;
  }

  assert.ok(Math.abs(state.position.y - 2.2) < 0.08, `Expected constant altitude ~2.2, got ${state.position.y}`);
  assert.ok(state.position.z < 9.5, 'Expected drone to move forward along -Z');
  assert.ok(state.pitchDeg < 0, 'Expected nose-down pitch while accelerating forward');
});

test('computeAvoidanceVector pushes drone away from nearby LiDAR obstacle hits', () => {
  const avoid = computeAvoidanceVector(
    { x: 0, y: 2, z: 0 },
    [
      {
        worldPoint: { x: 0.8, y: 2, z: 0 },
        distance: 0.8,
        angleRad: 0,
        elevationRad: 0,
        isObstacle: true,
      },
    ],
    2.0,
  );
  assert.ok(avoid.x < -0.2, `Expected repulsion away from +X obstacle, got ${avoid.x}`);
});

test('checkGatePass detects crossing through orange gate aperture and ignores wide misses', () => {
  const gate = {
    id: 1,
    position: { x: 0, y: 0, z: 0 },
    rotationY: 0,
    width: 2.5,
    height: 2.2,
    pedestalHeight: 0.3,
    passed: false,
  };

  assert.equal(
    checkGatePass({ x: 0, y: 1.4, z: 0.5 }, { x: 0, y: 1.4, z: -0.5 }, gate),
    true,
  );
  assert.equal(
    checkGatePass({ x: 4, y: 1.4, z: 0.5 }, { x: 4, y: 1.4, z: -0.5 }, gate),
    false,
  );
  assert.equal(
    checkGatePass({ x: 0, y: 3.5, z: 0.5 }, { x: 0, y: 3.5, z: -0.5 }, gate),
    false,
  );
});

test('yawToHeadingDeg maps 0 rad (-Z) to 0 deg North and -PI/2 (+X) to 90 deg East', () => {
  assert.equal(Math.round(yawToHeadingDeg(0)), 0);
  assert.equal(Math.round(yawToHeadingDeg(-Math.PI / 2)), 90);
});

test('auto mode lands and disarms smoothly at final waypoint when autoLandAtFinalWp is enabled', () => {
  let state = createInitialDroneState();
  state.armed = true;
  state.flying = true;
  state.position = { x: 0, y: 2.0, z: 1.0 };

  const waypoints = [
    { id: 1, position: { x: 0, y: 2.0, z: 0.5 }, reached: false },
  ];

  let completed = false;
  for (let i = 0; i < 360; i++) {
    const res = stepDronePhysics({
      state,
      mode: 'auto',
      heightMode: 'cursor_manual',
      cursorAltitude: 2.0,
      constantManualAltitude: 2.0,
      autoLandAtFinalWp: true,
      manualInput: { forward: 0, strafe: 0, yaw: 0 },
      waypoints,
      gates: [],
      lidarHits: [],
      dt: 0.02,
    });
    state = res.nextState;
    if (res.missionCompleted) {
      completed = true;
      break;
    }
  }

  assert.equal(completed, true, 'Expected missionCompleted after touchdown');
  assert.equal(state.missionPhase, 'landed');
  assert.equal(state.armed, false);
  assert.equal(state.flying, false);
  assert.ok(Math.abs(state.position.y - 0.14) < 0.02);
});

test('resolveDroneCollisions blocks drone from clipping through gate pillars, obstacles, and arena walls', () => {
  const gate = {
    id: 1,
    position: { x: 0, y: 0, z: 1.5 },
    rotationY: 0,
    width: 2.6,
    height: 2.4,
    pedestalHeight: 0.3,
    passed: false,
  };
  const obstacle = {
    id: 1,
    position: { x: -4.8, y: 0, z: -2.2 },
    radius: 0.55,
    height: 3.4,
    kind: 'pillar' as const,
  };

  // 1. Hit left orange gate pillar at x = -(2.6/2 + 0.11) = -1.41
  const posGate = { x: -1.35, y: 1.5, z: 1.6 };
  const velGate = { x: 0, y: 0, z: -3.0 };
  const resGate = resolveDroneCollisions({
    position: posGate,
    velocity: velGate,
    gates: [gate],
    obstacles: [obstacle],
  });
  assert.equal(resGate.collided, true);
  assert.equal(resGate.kind, 'gate');
  assert.ok(velGate.z > 0, 'Expected bounce back in +Z off gate pillar');

  // 2. Centered inside gate aperture passes cleanly with no collision
  const resClear = resolveDroneCollisions({
    position: { x: 0, y: 1.5, z: 1.5 },
    velocity: { x: 0, y: 0, z: -3.0 },
    gates: [gate],
    obstacles: [obstacle],
  });
  assert.equal(resClear.collided, false);

  // 3. Hit studio obstacle pillar
  const posObs = { x: -4.8, y: 1.5, z: -1.4 };
  const velObs = { x: 0, y: 0, z: -2.0 };
  const resObs = resolveDroneCollisions({
    position: posObs,
    velocity: velObs,
    gates: [gate],
    obstacles: [obstacle],
  });
  assert.equal(resObs.collided, true);
  assert.equal(resObs.kind, 'obstacle');
  assert.ok(Math.hypot(posObs.x - obstacle.position.x, posObs.z - obstacle.position.z) >= DRONE_COLLISION_RADIUS + obstacle.radius - 1e-4);

  // 4. Hit arena wall boundary
  const posWall = { x: ARENA_BOUNDS.minX - 0.1, y: 1.5, z: 0 };
  const velWall = { x: -2.5, y: 0, z: 0 };
  const resWall = resolveDroneCollisions({
    position: posWall,
    velocity: velWall,
    gates: [gate],
    obstacles: [obstacle],
  });
  assert.equal(resWall.collided, true);
  assert.equal(resWall.kind, 'wall');
  assert.ok(posWall.x >= ARENA_BOUNDS.minX + DRONE_COLLISION_RADIUS - 1e-4);
  assert.ok(velWall.x > 0);
});

test('final landing waypoint keeps safe clearance away from every orange gate', () => {
  const { gates, obstacles } = generateGateCourse(4, 2.4);
  const wps = buildGateWaypoints(gates, true, 1.8, true, obstacles);
  assert.equal(wps.length, 5);
  const finalWp = wps[wps.length - 1];
  for (const g of gates) {
    const d = Math.hypot(finalWp.position.x - g.position.x, finalWp.position.z - g.position.z);
    assert.ok(d >= 2.75, `Expected final landing WP to be >= 2.75m away from Gate ${g.id}, got ${d.toFixed(2)}m`);
  }

  // Even if user passes a point directly inside a gate, computeSafeLandingPosition shifts it clear
  const shifted = computeSafeLandingPosition({ x: gates[0].position.x, y: 1.5, z: gates[0].position.z }, gates, obstacles);
  const distFromGate1 = Math.hypot(shifted.x - gates[0].position.x, shifted.z - gates[0].position.z);
  assert.ok(distFromGate1 >= 2.75);
});

