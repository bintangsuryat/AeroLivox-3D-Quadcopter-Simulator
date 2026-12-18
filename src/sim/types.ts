export type FlightMode = 'planning' | 'auto' | 'manual';
export type HeightMode = 'gate_adaptive' | 'cursor_manual';
export type CameraPreset = 'chase' | 'orbit' | 'depth' | 'top';
export type MissionPhase = 'idle' | 'flying' | 'landing' | 'landed';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GateConfig {
  id: number;
  position: Vec3; // Base center position on the ground (y = pedestal elevation)
  rotationY: number; // Radians, gate normal points along (-sin(rotY), 0, -cos(rotY))
  width: number; // Inner opening width (m)
  height: number; // Inner opening height (m)
  pedestalHeight: number; // Height from floor to bottom of gate opening (m)
  passed: boolean;
}

export interface ObstacleConfig {
  id: number;
  position: Vec3;
  radius: number;
  height: number;
  kind: 'pillar' | 'block';
}

export interface Waypoint {
  id: number;
  position: Vec3;
  gateId?: number;
  reached: boolean;
}

export interface LidarHit {
  worldPoint: Vec3;
  distance: number;
  angleRad: number; // Relative to drone heading
  elevationRad: number;
  isObstacle: boolean;
}

export interface DronePhysicsState {
  position: Vec3;
  velocity: Vec3;
  yaw: number; // Radians, 0 = facing -Z
  yawRate: number; // rad/s
  pitchDeg: number; // +nose up
  rollDeg: number; // +right wing down
  targetAltitude: number;
  armed: boolean;
  flying: boolean;
  missionPhase: MissionPhase;
  motorsPwm: [number, number, number, number]; // 1000..2000 PWM
  batteryPct: number;
  batteryVoltage: number;
  activeWaypointIndex: number;
  gatesPassedCount: number;
  lidarMinDist: number;
  collisionCount: number;
  lastCollisionKind: 'none' | 'gate' | 'obstacle' | 'wall';
}

export interface ControlInput {
  forward: number; // -1..1
  strafe: number; // -1..1 (+right)
  yaw: number; // -1..1 (+left / CCW)
  throttleAltDelta?: number;
}

export interface TelemetrySnapshot {
  altitude: number;
  targetAltitude: number;
  groundSpeed: number;
  verticalSpeed: number;
  headingDeg: number;
  rollDeg: number;
  pitchDeg: number;
  distToWp: number;
  activeWpIndex: number;
  totalWaypoints: number;
  gatesPassed: number;
  totalGates: number;
  lidarMinDist: number;
  batteryPct: number;
  batteryVoltage: number;
  motorsPwm: [number, number, number, number];
  armed: boolean;
  missionPhase: MissionPhase;
  mode: FlightMode;
  heightMode: HeightMode;
  sectorDistances: number[]; // 16 radial bins (0..360 deg) for mini LiDAR radar
  collisionCount: number;
  lastCollisionKind: 'none' | 'gate' | 'obstacle' | 'wall';
}
