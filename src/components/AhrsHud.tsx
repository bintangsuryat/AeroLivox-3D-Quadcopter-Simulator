import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Crosshair, Layers, Plus, Radar, Trash2 } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import { MAX_LIDAR_RANGE } from '../sim/flightLogic';
import type { HeightMode, TelemetrySnapshot, Waypoint } from '../sim/types';

interface AhrsHudProps {
  t: Translations;
  telemetry: TelemetrySnapshot;
  open: boolean;
  onToggleOpen: () => void;
  gateCount: number;
  gateSize: number;
  heightMode: HeightMode;
  cursorAltitude: number;
  constantManualAltitude: number;
  autoLandAtFinalWp: boolean;
  droneColor: string;
  waypoints: Waypoint[];
  onGateCountChange: (count: number) => void;
  onGateSizeChange: (size: number) => void;
  onHeightModeChange: (mode: HeightMode) => void;
  onCursorAltitudeChange: (alt: number) => void;
  onConstantManualAltChange: (alt: number) => void;
  onAutoLandChange: (enabled: boolean) => void;
  onDroneColorChange: (hex: string) => void;
  onAutoRouteGates: () => void;
  onClearWaypoints: () => void;
  onUpdateWaypointAlt: (id: number, alt: number) => void;
  onDeleteWaypoint: (id: number) => void;
  onDeleteLastWaypoint: () => void;
}

type HudTab = 'ahrs' | 'sensors' | 'mission';

function MissionPlannerPfd({
  telemetry,
  t,
  collisionFlash,
}: {
  telemetry: TelemetrySnapshot;
  t: Translations;
  collisionFlash: boolean;
}) {
  const roll = telemetry.rollDeg;
  const pitch = telemetry.pitchDeg;
  const heading = telemetry.headingDeg;
  const pitchOffsetPx = pitch * 2.1; // 2.1px per degree

  const modeLabel =
    telemetry.missionPhase === 'landing'
      ? t.ahrs.modeLand
      : telemetry.missionPhase === 'landed'
        ? t.ahrs.landed
        : telemetry.mode === 'auto'
          ? t.ahrs.modeAuto
          : telemetry.mode === 'manual'
            ? t.ahrs.modeManual
            : t.ahrs.modeGuided;

  const pitchAngles = [-20, -10, 10, 20];

  const compassCardinals = [
    { deg: 0, label: 'N' },
    { deg: 45, label: 'NE' },
    { deg: 90, label: 'E' },
    { deg: 135, label: 'SE' },
    { deg: 180, label: 'S' },
    { deg: 225, label: 'SW' },
    { deg: 270, label: 'W' },
    { deg: 315, label: 'NW' },
  ];

  return (
    <div className="relative w-full rounded-lg overflow-hidden border border-slate-300 bg-slate-900 select-none">
      <svg viewBox="0 0 300 190" className="w-full h-[186px] block" aria-label="ArduPilot AHRS Primary Flight Display">
        <defs>
          <clipPath id="pfd-horizon-clip">
            <rect x="34" y="24" width="232" height="142" rx="3" />
          </clipPath>
        </defs>

        {/* Artificial Horizon Sky & Ground */}
        <g clipPath="url(#pfd-horizon-clip)">
          <g transform={`translate(150, 95) rotate(${-roll}) translate(0, ${pitchOffsetPx})`}>
            {/* Sky */}
            <rect x="-240" y="-240" width="480" height="240" fill="#2b7de9" />
            {/* Ground */}
            <rect x="-240" y="0" width="480" height="240" fill="#7a5b36" />
            {/* Horizon line */}
            <line x1="-240" y1="0" x2="240" y2="0" stroke="#ffffff" strokeWidth="1.6" />

            {/* Pitch Ladder */}
            {pitchAngles.map((deg) => {
              const y = -deg * 2.1;
              const isNeg = deg < 0;
              return (
                <g key={deg} transform={`translate(0, ${y})`}>
                  <line
                    x1="-36"
                    y1="0"
                    x2="-12"
                    y2="0"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    strokeDasharray={isNeg ? '4 3' : undefined}
                  />
                  <line
                    x1="12"
                    y1="0"
                    x2="36"
                    y2="0"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    strokeDasharray={isNeg ? '4 3' : undefined}
                  />
                  <text x="-40" y="3" fill="#ffffff" fontSize="8" textAnchor="end" fontFamily="monospace">
                    {deg > 0 ? `+${deg}` : deg}
                  </text>
                  <text x="40" y="3" fill="#ffffff" fontSize="8" textAnchor="start" fontFamily="monospace">
                    {deg > 0 ? `+${deg}` : deg}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Bank Angle Arc at top */}
          <path
            d="M 102 44 A 58 58 0 0 1 198 44"
            fill="none"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.2"
          />
          {[-30, -15, 0, 15, 30].map((a) => {
            const rad = ((a - 90) * Math.PI) / 180;
            const x1 = 150 + Math.cos(rad) * 58;
            const y1 = 92 + Math.sin(rad) * 58;
            const x2 = 150 + Math.cos(rad) * 63;
            const y2 = 92 + Math.sin(rad) * 63;
            return <line key={a} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth="1.2" />;
          })}
          {/* Roll pointer */}
          <g transform={`translate(150, 92) rotate(${-roll})`}>
            <polygon points="0,-57 -4,-49 4,-49" fill="#facc15" />
          </g>

          {/* Fixed Aircraft Waterline Reticle */}
          <path
            d="M 118 95 L 138 95 L 143 101 L 150 95 L 157 101 L 162 95 L 182 95"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="150" cy="95" r="2.2" fill="#f59e0b" />
        </g>

        {/* Top Heading Compass Tape */}
        <rect x="0" y="0" width="300" height="23" fill="#0f172a" />
        {Array.from({ length: 24 }).map((_, i) => {
          const deg = i * 15;
          let diff = deg - heading;
          while (diff > 180) diff -= 360;
          while (diff < -180) diff += 360;
          if (Math.abs(diff) > 65) return null;
          const x = 150 + diff * 1.9;
          const card = compassCardinals.find((c) => c.deg === deg);
          return (
            <g key={deg}>
              <line x1={x} y1="17" x2={x} y2="23" stroke="#94a3b8" strokeWidth="1" />
              <text
                x={x}
                y="13"
                fill={card ? '#f97316' : '#cbd5e1'}
                fontSize={card ? '9.5' : '8'}
                fontWeight={card ? '700' : '500'}
                textAnchor="middle"
                fontFamily="monospace"
              >
                {card ? card.label : String(deg).padStart(3, '0')}
              </text>
            </g>
          );
        })}
        {/* Center Heading Readout Box */}
        <rect x="132" y="2" width="36" height="17" rx="2" fill="#1e293b" stroke="#f97316" strokeWidth="1" />
        <text x="150" y="13.5" fill="#ffffff" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="monospace">
          {Math.round(heading).toString().padStart(3, '0')}°
        </text>

        {/* Left Airspeed / Groundspeed Tape */}
        <rect x="0" y="23" width="34" height="144" fill="#0f172a" fillOpacity="0.88" />
        <text x="17" y="34" fill="#94a3b8" fontSize="7" textAnchor="middle" fontFamily="monospace">
          SPD
        </text>
        <rect x="2" y="86" width="30" height="18" rx="2" fill="#020617" stroke="#38bdf8" strokeWidth="1" />
        <text x="17" y="98" fill="#ffffff" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="monospace">
          {telemetry.groundSpeed.toFixed(1)}
        </text>

        {/* Right Altitude Tape */}
        <rect x="266" y="23" width="34" height="144" fill="#0f172a" fillOpacity="0.88" />
        <text x="283" y="34" fill="#94a3b8" fontSize="7" textAnchor="middle" fontFamily="monospace">
          ALT
        </text>
        <rect x="268" y="86" width="30" height="18" rx="2" fill="#020617" stroke="#22c55e" strokeWidth="1" />
        <text x="283" y="98" fill="#ffffff" fontSize="9.5" fontWeight="700" textAnchor="middle" fontFamily="monospace">
          {telemetry.altitude.toFixed(1)}
        </text>
        {/* Target Altitude bug */}
        <text x="283" y="114" fill="#f97316" fontSize="7.5" textAnchor="middle" fontFamily="monospace">
          T:{telemetry.targetAltitude.toFixed(1)}
        </text>

        {/* Corner HUD Callouts (ArduPilot Mission Planner style) */}
        <text
          x="40"
          y="37"
          fill={telemetry.armed ? '#4ade80' : '#f87171'}
          fontSize="9"
          fontWeight="700"
          fontFamily="monospace"
        >
          {telemetry.armed ? t.ahrs.armed : t.ahrs.disarmed}
        </text>
        <text x="40" y="48" fill="#e2e8f0" fontSize="8" fontFamily="monospace">
          {modeLabel}
        </text>
        <text x="260" y="37" fill="#38bdf8" fontSize="8" fontWeight="600" textAnchor="end" fontFamily="monospace">
          {t.ahrs.lidarLock}
        </text>
        <text x="260" y="48" fill="#cbd5e1" fontSize="8" textAnchor="end" fontFamily="monospace">
          {telemetry.batteryVoltage.toFixed(1)}V · {Math.round(telemetry.batteryPct)}%
        </text>

        {/* Bottom Status Bar inside PFD */}
        <rect x="0" y="167" width="300" height="23" fill="#0f172a" />
        <text x="10" y="181" fill="#f97316" fontSize="8.5" fontWeight="700" fontFamily="monospace">
          {t.ahrs.gatesPassed}: {telemetry.gatesPassed}/{telemetry.totalGates}
        </text>
        <text x="150" y="181" fill="#e2e8f0" fontSize="8.5" textAnchor="middle" fontFamily="monospace">
          WP {telemetry.totalWaypoints > 0 ? Math.min(telemetry.activeWpIndex + 1, telemetry.totalWaypoints) : 0}/{telemetry.totalWaypoints}
        </text>
        <text
          x="290"
          y="181"
          fill={telemetry.lidarMinDist < 1.8 ? '#f87171' : '#34d399'}
          fontSize="8.5"
          fontWeight="600"
          textAnchor="end"
          fontFamily="monospace"
        >
          {telemetry.lidarMinDist >= MAX_LIDAR_RANGE - 0.1
            ? t.ahrs.clear
            : `${telemetry.lidarMinDist.toFixed(1)}m`}
        </text>
      </svg>
      {collisionFlash && (
        <div className="absolute top-7 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded bg-red-600/95 text-white text-[10px] font-bold tracking-wide shadow animate-pulse pointer-events-none whitespace-nowrap">
          {t.ahrs.collisionAlert} · {telemetry.lastCollisionKind.toUpperCase()} ({telemetry.collisionCount})
        </div>
      )}
    </div>
  );
}

function LidarAndDepthCanvas({ telemetry, t }: { telemetry: TelemetrySnapshot; t: Translations }) {
  const radarRef = useRef<HTMLCanvasElement | null>(null);
  const depthRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = radarRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = cx - 10;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Polar rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    for (const frac of [0.33, 0.66, 1.0]) {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * frac, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx, h - 6);
    ctx.moveTo(6, cy);
    ctx.lineTo(w - 6, cy);
    ctx.stroke();

    // Sector obstacle points
    const bins = telemetry.sectorDistances;
    const displayRange = 10.0;
    for (let i = 0; i < bins.length; i++) {
      const dist = bins[i];
      if (dist >= MAX_LIDAR_RANGE - 0.5) continue;
      const angle = (i / bins.length) * Math.PI * 2 - Math.PI / 2;
      const norm = Math.min(1, dist / displayRange);
      const r = norm * maxR;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;

      ctx.fillStyle = dist < 1.8 ? '#ef4444' : dist < 3.4 ? '#f59e0b' : '#10b981';
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center drone marker
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx - 5, cy + 5);
    ctx.lineTo(cx + 5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }, [telemetry]);

  useEffect(() => {
    const c = depthRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Front FOV bins (indices 14, 15, 0, 1, 2 around 0 deg)
    const frontIndices = [13, 14, 15, 0, 1, 2, 3];
    const colW = w / frontIndices.length;

    frontIndices.forEach((binIdx, idx) => {
      const d = telemetry.sectorDistances[binIdx] ?? MAX_LIDAR_RANGE;
      const prox = Math.max(0, Math.min(1, 1 - d / 10));
      // Stereo depth colormap: far=deep blue, mid=cyan/emerald, close=orange/red
      const r = Math.round(prox > 0.5 ? 245 : prox * 60);
      const g = Math.round(prox > 0.7 ? 70 : 120 + (1 - prox) * 80);
      const b = Math.round(prox < 0.4 ? 220 : 40);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      const barH = Math.max(12, prox * (h - 16));
      ctx.fillRect(idx * colW + 2, (h - barH) / 2, colW - 4, barH);
    });
  }, [telemetry]);

  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
          <span>{t.ahrs.lidarRadar}</span>
          <span className="font-mono-tabular text-slate-800">
            {telemetry.lidarMinDist < MAX_LIDAR_RANGE - 0.1
              ? `${telemetry.lidarMinDist.toFixed(2)} m`
              : t.ahrs.clear}
          </span>
        </div>
        <div className="flex justify-center bg-slate-900 rounded-lg p-2 border border-slate-200">
          <canvas ref={radarRef} width={164} height={164} className="rounded" />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
          <span>{t.ahrs.depthFeed}</span>
          <span className="font-mono-tabular text-slate-500">FOV 86°</span>
        </div>
        <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-900 p-1.5">
          <canvas ref={depthRef} width={270} height={68} className="w-full h-[68px] rounded" />
        </div>
      </div>
    </div>
  );
}

export function AhrsHud({
  t,
  telemetry,
  open,
  onToggleOpen,
  gateCount,
  gateSize,
  heightMode,
  cursorAltitude,
  constantManualAltitude,
  autoLandAtFinalWp,
  droneColor,
  waypoints,
  onGateCountChange,
  onGateSizeChange,
  onHeightModeChange,
  onCursorAltitudeChange,
  onConstantManualAltChange,
  onAutoLandChange,
  onDroneColorChange,
  onAutoRouteGates,
  onClearWaypoints,
  onUpdateWaypointAlt,
  onDeleteWaypoint,
  onDeleteLastWaypoint,
}: AhrsHudProps) {
  const [activeTab, setActiveTab] = useState<HudTab>('ahrs');
  const [collisionFlash, setCollisionFlash] = useState<boolean>(false);
  const lastCollisionCountRef = useRef<number>(telemetry.collisionCount);

  useEffect(() => {
    if (telemetry.collisionCount > lastCollisionCountRef.current) {
      lastCollisionCountRef.current = telemetry.collisionCount;
      setCollisionFlash(true);
      const timer = window.setTimeout(() => setCollisionFlash(false), 1600);
      return () => window.clearTimeout(timer);
    }
    if (telemetry.collisionCount < lastCollisionCountRef.current) {
      lastCollisionCountRef.current = telemetry.collisionCount;
      setCollisionFlash(false);
    }
  }, [telemetry.collisionCount]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={t.actions.showPanel}
        className="fixed top-[60px] left-3 z-20 flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/95 border border-slate-200 shadow-sm text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
      >
        <ChevronRight className="w-4 h-4 text-orange-500" />
        <span>{t.actions.showPanel}</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="ArduPilot Mission Planner AHRS"
      className="fixed top-[60px] left-3 bottom-20 z-20 w-[328px] flex flex-col bg-white/95 border border-slate-200 rounded-xl shadow-md overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 bg-slate-50">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold text-slate-900 tracking-tight whitespace-nowrap">
              {t.appTitle}
            </span>
            <span className="text-xs text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-medium text-slate-600 truncate">Mission Planner</span>
          </div>
          <div className="text-[10px] font-medium text-slate-500 truncate">{t.appSubtitle}</div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          title={t.actions.hidePanel}
          aria-label={t.actions.hidePanel}
          className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* ArduPilot Primary Flight Display */}
      <div className="p-2.5 pb-2">
        <MissionPlannerPfd telemetry={telemetry} t={t} collisionFlash={collisionFlash} />
      </div>

      {/* Navigation Tabs */}
      <div className="px-2.5 pb-2">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('ahrs')}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'ahrs'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tabs.ahrs}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sensors')}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'sensors'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radar className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tabs.sensors}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mission')}
            className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'mission'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.tabs.mission}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-3">
        {activeTab === 'ahrs' && (
          <>
            {/* Mission Planner 6-Cell Quick Telemetry */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] text-slate-500">{t.ahrs.altitude}</div>
                <div className="text-base font-bold text-slate-900 font-mono-tabular">
                  {telemetry.altitude.toFixed(2)} m
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] text-slate-500">{t.ahrs.groundSpeed}</div>
                <div className="text-base font-bold text-slate-900 font-mono-tabular">
                  {telemetry.groundSpeed.toFixed(2)} m/s
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] text-slate-500">{t.ahrs.distToWp}</div>
                <div className="text-base font-bold text-orange-600 font-mono-tabular">
                  {telemetry.distToWp.toFixed(2)} m
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] text-slate-500">{t.ahrs.yaw}</div>
                <div className="text-base font-bold text-slate-900 font-mono-tabular">
                  {Math.round(telemetry.headingDeg)}°
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] text-slate-500">{t.ahrs.climbRate}</div>
                <div className="text-base font-bold text-slate-900 font-mono-tabular">
                  {telemetry.verticalSpeed >= 0 ? '+' : ''}
                  {telemetry.verticalSpeed.toFixed(2)} m/s
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] text-slate-500">{t.ahrs.lidarMin}</div>
                <div
                  className={`text-base font-bold font-mono-tabular ${
                    telemetry.lidarMinDist < 1.8 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {telemetry.lidarMinDist >= MAX_LIDAR_RANGE - 0.1
                    ? t.ahrs.clear
                    : `${telemetry.lidarMinDist.toFixed(2)} m`}
                </div>
              </div>
            </div>

            {/* Attitude Numeric Readouts */}
            <div className="grid grid-cols-3 gap-1.5 text-center p-2 rounded-lg bg-slate-50 border border-slate-200/80">
              <div>
                <div className="text-[10px] text-slate-500">{t.ahrs.roll}</div>
                <div className="text-xs font-semibold font-mono-tabular text-slate-900">
                  {telemetry.rollDeg.toFixed(1)}°
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">{t.ahrs.pitch}</div>
                <div className="text-xs font-semibold font-mono-tabular text-slate-900">
                  {telemetry.pitchDeg.toFixed(1)}°
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">{t.ahrs.heading}</div>
                <div className="text-xs font-semibold font-mono-tabular text-slate-900">
                  {Math.round(telemetry.headingDeg)}°
                </div>
              </div>
            </div>

            {/* 4-Motor PWM Outputs */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="text-xs font-semibold text-slate-700">{t.ahrs.motors}</div>
              {telemetry.motorsPwm.map((pwm, idx) => {
                const pct = Math.max(0, Math.min(100, ((pwm - 1000) / 1000) * 100));
                return (
                  <div key={idx} className="flex items-center gap-2 text-[11px] font-mono-tabular">
                    <span className="w-6 text-slate-500 font-semibold">M{idx + 1}</span>
                    <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-orange-500 transition-all duration-100"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-slate-700">{pwm}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {activeTab === 'sensors' && <LidarAndDepthCanvas telemetry={telemetry} t={t} />}

        {activeTab === 'mission' && (
          <div className="space-y-3">
            {/* Gate Count & Size */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                  <span>{t.mission.gateCount}</span>
                  <span className="font-mono-tabular font-bold text-orange-600">{gateCount}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={gateCount}
                  aria-label={t.mission.gateCount}
                  onChange={(e) => onGateCountChange(Number(e.target.value))}
                  className="w-full sim-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                  <span>{t.mission.gateSize}</span>
                  <span className="font-mono-tabular font-bold text-slate-800">{gateSize.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={1.6}
                  max={3.6}
                  step={0.1}
                  value={gateSize}
                  aria-label={t.mission.gateSize}
                  onChange={(e) => onGateSizeChange(Number(e.target.value))}
                  className="w-full sim-slider"
                />
              </div>
            </div>

            {/* Custom Drone Color */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>{t.mission.droneColor}</span>
                <span className="font-mono-tabular text-[11px] uppercase text-slate-500">{droneColor}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {['#e6e8ec', '#f97316', '#2563eb', '#10b981', '#dc2626', '#27272a'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`${t.mission.droneColor} ${hex}`}
                    onClick={() => onDroneColorChange(hex)}
                    className={`w-6 h-6 rounded-md border transition-transform ${
                      droneColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-slate-900 scale-110 ring-2 ring-orange-400'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <label className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-300 text-[11px] font-medium text-slate-700 cursor-pointer hover:bg-slate-100">
                  <input
                    type="color"
                    value={droneColor}
                    aria-label={t.mission.customColor}
                    onChange={(e) => onDroneColorChange(e.target.value)}
                    className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                  />
                  <span>{t.mission.customColor}</span>
                </label>
              </div>
            </div>

            {/* Altitude Mode */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-700">{t.mission.gateHeightMode}</div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => onHeightModeChange('gate_adaptive')}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    heightMode === 'gate_adaptive'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.mission.gateAdaptive}
                </button>
                <button
                  type="button"
                  onClick={() => onHeightModeChange('cursor_manual')}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    heightMode === 'cursor_manual'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.mission.cursorAltitude}
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                  <span>{t.mission.cursorAltitude}</span>
                  <span className="font-mono-tabular font-semibold text-orange-600">
                    {cursorAltitude.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={5.0}
                  step={0.05}
                  value={cursorAltitude}
                  aria-label={t.mission.cursorAltitude}
                  onChange={(e) => onCursorAltitudeChange(Number(e.target.value))}
                  className="w-full sim-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                  <span>{t.mission.constantAltManual}</span>
                  <span className="font-mono-tabular font-semibold text-slate-800">
                    {constantManualAltitude.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={4.5}
                  step={0.1}
                  value={constantManualAltitude}
                  aria-label={t.mission.constantAltManual}
                  onChange={(e) => onConstantManualAltChange(Number(e.target.value))}
                  className="w-full sim-slider"
                />
              </div>

              <label className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 cursor-pointer">
                <span className="text-xs font-medium text-slate-700">{t.mission.autoLandFinalWp}</span>
                <input
                  type="checkbox"
                  checked={autoLandAtFinalWp}
                  onChange={(e) => onAutoLandChange(e.target.checked)}
                  className="w-4 h-4 accent-orange-500 rounded cursor-pointer"
                />
              </label>
            </div>

            {/* Waypoint List & Planner Controls */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                  {t.mission.waypointsTitle} ({waypoints.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onAutoRouteGates}
                    className="inline-flex items-center gap-1 px-1.5 py-1 rounded bg-orange-500 text-white text-[10px] font-semibold hover:bg-orange-600 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{t.actions.autoRouteGates}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteLastWaypoint}
                    disabled={waypoints.length === 0}
                    className="px-1.5 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold hover:bg-slate-300 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    {t.actions.removeLastWp}
                  </button>
                  <button
                    type="button"
                    onClick={onClearWaypoints}
                    disabled={waypoints.length === 0}
                    className="px-1.5 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold hover:bg-red-100 hover:text-red-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    {t.actions.clearWaypoints}
                  </button>
                </div>
              </div>

              {waypoints.length === 0 ? (
                <div className="py-3 text-center text-xs text-slate-500">
                  <div>{t.mission.noWaypoints}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{t.mission.clickArenaToAdd}</div>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {waypoints.map((wp, idx) => (
                    <div
                      key={wp.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-white border border-slate-200 text-xs"
                    >
                      <Crosshair
                        className={`w-3.5 h-3.5 shrink-0 ${
                          wp.reached ? 'text-emerald-600' : 'text-orange-500'
                        }`}
                      />
                      <div className="min-w-[54px]">
                        <div className="font-semibold text-slate-800 font-mono-tabular">
                          WP{idx + 1}
                          {wp.gateId ? `·G${wp.gateId}` : ''}
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={4.8}
                        step={0.1}
                        value={wp.position.y}
                        aria-label={`WP${idx + 1} ${t.mission.heightLabel}`}
                        onChange={(e) => onUpdateWaypointAlt(wp.id, Number(e.target.value))}
                        className="flex-1 sim-slider"
                      />
                      <span className="w-10 text-right font-mono-tabular text-[11px] text-slate-700">
                        {wp.position.y.toFixed(1)}m
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteWaypoint(wp.id)}
                        aria-label={`${t.mission.deleteWp} ${idx + 1}`}
                        className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
