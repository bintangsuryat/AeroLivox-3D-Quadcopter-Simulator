import { useCallback, useEffect, useMemo, useState } from 'react';
import { AhrsHud } from './components/AhrsHud';
import { ControlDock } from './components/ControlDock';
import { DroneViewport } from './components/DroneViewport';
import { TRANSLATIONS, type Language } from './i18n/translations';
import {
  buildGateWaypoints,
  generateGateCourse,
  MAX_LIDAR_RANGE,
} from './sim/flightLogic';
import type {
  CameraPreset,
  ControlInput,
  FlightMode,
  GateConfig,
  HeightMode,
  ObstacleConfig,
  TelemetrySnapshot,
  Vec3,
  Waypoint,
} from './sim/types';

const INITIAL_GATE_COUNT = 4;
const INITIAL_GATE_SIZE = 2.4;

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const initialCourse = useMemo(
    () => generateGateCourse(INITIAL_GATE_COUNT, INITIAL_GATE_SIZE),
    [],
  );

  const [lang, setLang] = useState<Language>('id');
  const t = TRANSLATIONS[lang];

  const [mode, setMode] = useState<FlightMode>(autostart ? 'auto' : 'planning');
  const [heightMode, setHeightMode] = useState<HeightMode>('gate_adaptive');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(autostart ? 'chase' : 'orbit');
  const [isFlying, setIsFlying] = useState<boolean>(autostart);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const [gateCount, setGateCount] = useState<number>(INITIAL_GATE_COUNT);
  const [gateSize, setGateSize] = useState<number>(INITIAL_GATE_SIZE);
  const [gates, setGates] = useState<GateConfig[]>(initialCourse.gates);
  const [obstacles, setObstacles] = useState<ObstacleConfig[]>(initialCourse.obstacles);

  const [cursorAltitude, setCursorAltitude] = useState<number>(1.8);
  const [constantManualAltitude, setConstantManualAltitude] = useState<number>(1.8);
  const [autoLandAtFinalWp, setAutoLandAtFinalWp] = useState<boolean>(true);
  const [waypoints, setWaypoints] = useState<Waypoint[]>(() =>
    buildGateWaypoints(initialCourse.gates, true, 1.8, true, initialCourse.obstacles),
  );

  const [panelOpen, setPanelOpen] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [droneColor, setDroneColor] = useState<string>('#e6e8ec');
  const [gamepadConnected, setGamepadConnected] = useState<boolean>(false);
  const [virtualStick, setVirtualStick] = useState<ControlInput>({
    forward: 0,
    strafe: 0,
    yaw: 0,
  });

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    altitude: 0.14,
    targetAltitude: 1.8,
    groundSpeed: 0,
    verticalSpeed: 0,
    headingDeg: 0,
    rollDeg: 0,
    pitchDeg: 0,
    distToWp: 0,
    activeWpIndex: 0,
    totalWaypoints: initialCourse.gates.length,
    gatesPassed: 0,
    totalGates: initialCourse.gates.length,
    lidarMinDist: MAX_LIDAR_RANGE,
    batteryPct: 100,
    batteryVoltage: 16.8,
    motorsPwm: [1000, 1000, 1000, 1000],
    armed: autostart,
    missionPhase: autostart ? 'flying' : 'idle',
    mode: autostart ? 'auto' : 'planning',
    heightMode: 'gate_adaptive',
    sectorDistances: new Array(16).fill(MAX_LIDAR_RANGE),
    collisionCount: 0,
    lastCollisionKind: 'none',
  });

  // Expose lightweight verification attributes on body
  useEffect(() => {
    document.body.dataset.mode = mode;
    document.body.dataset.flying = String(isFlying);
    document.body.dataset.gates = String(gateCount);
    document.body.dataset.gatesPassed = String(telemetry.gatesPassed);
    document.body.dataset.waypoints = String(waypoints.length);
    document.body.dataset.droneColor = droneColor;
    document.body.dataset.collisions = String(telemetry.collisionCount);
  }, [
    mode,
    isFlying,
    gateCount,
    telemetry.gatesPassed,
    waypoints.length,
    droneColor,
    telemetry.collisionCount,
  ]);

  // Keyboard shortcut 'H' for Clean Demo Mode (hide/show all HUD overlays)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && document.activeElement?.tagName !== 'INPUT') {
        setDockCollapsed((prev) => {
          const next = !prev;
          setPanelOpen(!next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const rebuildCourse = useCallback(
    (nextCount: number, nextSize: number, nextHeightMode: HeightMode, nextCursorAlt: number) => {
      const course = generateGateCourse(nextCount, nextSize);
      setGates(course.gates);
      setObstacles(course.obstacles);
      setWaypoints(
        buildGateWaypoints(
          course.gates,
          nextHeightMode === 'gate_adaptive',
          nextCursorAlt,
          autoLandAtFinalWp,
          course.obstacles,
        ),
      );
      setIsFlying(false);
      setResetSignal((s) => s + 1);
    },
    [autoLandAtFinalWp],
  );

  const handleGateCountChange = useCallback(
    (count: number) => {
      setGateCount(count);
      rebuildCourse(count, gateSize, heightMode, cursorAltitude);
    },
    [gateSize, heightMode, cursorAltitude, rebuildCourse],
  );

  const handleGateSizeChange = useCallback(
    (size: number) => {
      setGateSize(size);
      rebuildCourse(gateCount, size, heightMode, cursorAltitude);
    },
    [gateCount, heightMode, cursorAltitude, rebuildCourse],
  );

  const handleHeightModeChange = useCallback(
    (nextHm: HeightMode) => {
      setHeightMode(nextHm);
      setWaypoints((prev) => {
        if (nextHm === 'gate_adaptive') {
          return prev.map((wp) => {
            if (wp.gateId !== undefined) {
              const g = gates.find((gate) => gate.id === wp.gateId);
              if (g) {
                return {
                  ...wp,
                  position: { ...wp.position, y: g.pedestalHeight + g.height * 0.52 },
                };
              }
            }
            return wp;
          });
        }
        return prev;
      });
    },
    [gates],
  );

  const handleAutoRouteGates = useCallback(() => {
    setWaypoints(
      buildGateWaypoints(
        gates,
        heightMode === 'gate_adaptive',
        cursorAltitude,
        autoLandAtFinalWp,
        obstacles,
      ),
    );
  }, [gates, heightMode, cursorAltitude, autoLandAtFinalWp, obstacles]);

  const handleClearWaypoints = useCallback(() => {
    setWaypoints([]);
  }, []);

  const handleAddWaypoint = useCallback((pos: Vec3) => {
    setWaypoints((prev) => [
      ...prev,
      {
        id: Date.now() + Math.floor(Math.random() * 1000),
        position: pos,
        reached: false,
      },
    ]);
  }, []);

  const handleUpdateWaypointAlt = useCallback((id: number, alt: number) => {
    setWaypoints((prev) =>
      prev.map((w) => (w.id === id ? { ...w, position: { ...w.position, y: alt } } : w)),
    );
  }, []);

  const handleDeleteWaypoint = useCallback((id: number) => {
    setWaypoints((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const handleDeleteLastWaypoint = useCallback(() => {
    setWaypoints((prev) => prev.slice(0, -1));
  }, []);

  const handleModeChange = useCallback(
    (nextMode: FlightMode) => {
      setMode(nextMode);
      if (nextMode === 'auto') {
        setIsFlying(true);
        if (cameraPreset === 'orbit') setCameraPreset('chase');
      } else if (nextMode === 'manual') {
        setIsFlying(true);
        if (cameraPreset === 'orbit') setCameraPreset('chase');
      } else {
        setIsFlying(false);
      }
    },
    [cameraPreset],
  );

  const handleToggleFly = useCallback(() => {
    setIsFlying((prev) => {
      const next = !prev;
      if (next) {
        if (waypoints.length === 0) {
          setWaypoints(
            buildGateWaypoints(
              gates,
              heightMode === 'gate_adaptive',
              cursorAltitude,
              autoLandAtFinalWp,
              obstacles,
            ),
          );
        }
        setMode('auto');
        if (cameraPreset === 'orbit') setCameraPreset('chase');
      }
      return next;
    });
  }, [waypoints.length, gates, heightMode, cursorAltitude, autoLandAtFinalWp, obstacles, cameraPreset]);

  const handleReset = useCallback(() => {
    setIsFlying(false);
    setMode('planning');
    setGates((prev) => prev.map((g) => ({ ...g, passed: false })));
    setWaypoints((prev) => prev.map((w) => ({ ...w, reached: false })));
    setResetSignal((s) => s + 1);
  }, []);

  const handleMissionComplete = useCallback(() => {
    if (autoLandAtFinalWp) {
      setIsFlying(false);
    } else {
      setIsFlying(true);
    }
  }, [autoLandAtFinalWp]);

  const handleToggleDock = useCallback(() => {
    setDockCollapsed((prev) => {
      const next = !prev;
      setPanelOpen(!next);
      return next;
    });
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-white select-none">
      {/* Full-Bleed Clear White 3D Simulator Viewport */}
      <DroneViewport
        mode={mode}
        heightMode={heightMode}
        cameraPreset={cameraPreset}
        gates={gates}
        obstacles={obstacles}
        waypoints={waypoints}
        cursorAltitude={cursorAltitude}
        constantManualAltitude={constantManualAltitude}
        autoLandAtFinalWp={autoLandAtFinalWp}
        isFlying={isFlying}
        resetSignal={resetSignal}
        panelOpen={panelOpen}
        droneColor={droneColor}
        virtualStick={virtualStick}
        onTelemetry={setTelemetry}
        onAddWaypoint={handleAddWaypoint}
        onDeleteWaypoint={handleDeleteWaypoint}
        onWaypointsUpdate={setWaypoints}
        onGatesUpdate={setGates}
        onCursorAltitudeChange={setCursorAltitude}
        onMissionComplete={handleMissionComplete}
        onGamepadChange={setGamepadConnected}
      />

      {/* Top-Left Corner Bean Electronics Labs Attribution Badge */}
      <div className="fixed top-3 left-3 z-30 flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-white/95 border border-slate-200 shadow-sm pointer-events-none">
        <img
          src="/assets/aistudio/bean_ee501aef.png"
          alt="Bean Electronics Labs"
          className="h-6 w-auto object-contain shrink-0"
        />
        <span className="text-[11px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
          {t.madeBy}
        </span>
      </div>

      {/* Left Collapsible ArduPilot Mission Planner AHRS & Instruments */}
      <AhrsHud
        t={t}
        telemetry={telemetry}
        open={panelOpen}
        onToggleOpen={() => setPanelOpen((o) => !o)}
        gateCount={gateCount}
        gateSize={gateSize}
        heightMode={heightMode}
        cursorAltitude={cursorAltitude}
        constantManualAltitude={constantManualAltitude}
        autoLandAtFinalWp={autoLandAtFinalWp}
        droneColor={droneColor}
        waypoints={waypoints}
        onGateCountChange={handleGateCountChange}
        onGateSizeChange={handleGateSizeChange}
        onHeightModeChange={handleHeightModeChange}
        onCursorAltitudeChange={setCursorAltitude}
        onConstantManualAltChange={setConstantManualAltitude}
        onAutoLandChange={setAutoLandAtFinalWp}
        onDroneColorChange={setDroneColor}
        onAutoRouteGates={handleAutoRouteGates}
        onClearWaypoints={handleClearWaypoints}
        onUpdateWaypointAlt={handleUpdateWaypointAlt}
        onDeleteWaypoint={handleDeleteWaypoint}
        onDeleteLastWaypoint={handleDeleteLastWaypoint}
      />

      {/* Compact Collapsible Bottom Control Dock (Never Covers Center Quadcopter) */}
      <ControlDock
        t={t}
        lang={lang}
        mode={mode}
        heightMode={heightMode}
        cameraPreset={cameraPreset}
        isFlying={isFlying}
        cursorAltitude={cursorAltitude}
        constantManualAltitude={constantManualAltitude}
        gateCount={gateCount}
        dockCollapsed={dockCollapsed}
        gamepadConnected={gamepadConnected}
        autoLandAtFinalWp={autoLandAtFinalWp}
        droneColor={droneColor}
        waypoints={waypoints}
        onToggleLanguage={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
        onModeChange={handleModeChange}
        onToggleFly={handleToggleFly}
        onReset={handleReset}
        onCameraPresetChange={setCameraPreset}
        onCursorAltitudeChange={setCursorAltitude}
        onGateCountChange={handleGateCountChange}
        onHeightModeChange={handleHeightModeChange}
        onAutoLandChange={setAutoLandAtFinalWp}
        onDroneColorChange={setDroneColor}
        onDeleteWaypoint={handleDeleteWaypoint}
        onDeleteLastWaypoint={handleDeleteLastWaypoint}
        onToggleDock={handleToggleDock}
        onVirtualStickChange={setVirtualStick}
      />
    </main>
  );
}
