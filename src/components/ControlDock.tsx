import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Globe,
  Palette,
  Play,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import type {
  CameraPreset,
  ControlInput,
  FlightMode,
  HeightMode,
  Waypoint,
} from '../sim/types';

interface ControlDockProps {
  t: Translations;
  lang: Language;
  mode: FlightMode;
  heightMode: HeightMode;
  cameraPreset: CameraPreset;
  isFlying: boolean;
  cursorAltitude: number;
  constantManualAltitude: number;
  gateCount: number;
  dockCollapsed: boolean;
  gamepadConnected: boolean;
  autoLandAtFinalWp: boolean;
  droneColor: string;
  waypoints: Waypoint[];
  onToggleLanguage: () => void;
  onModeChange: (mode: FlightMode) => void;
  onToggleFly: () => void;
  onReset: () => void;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onCursorAltitudeChange: (alt: number) => void;
  onGateCountChange: (count: number) => void;
  onHeightModeChange: (hm: HeightMode) => void;
  onAutoLandChange: (enabled: boolean) => void;
  onDroneColorChange: (hex: string) => void;
  onDeleteWaypoint: (id: number) => void;
  onDeleteLastWaypoint: () => void;
  onToggleDock: () => void;
  onVirtualStickChange: (stick: ControlInput) => void;
}

const DRONE_COLOR_PRESETS = ['#e6e8ec', '#f97316', '#2563eb', '#10b981', '#dc2626', '#27272a'];

export function ControlDock({
  t,
  lang,
  mode,
  heightMode,
  cameraPreset,
  isFlying,
  cursorAltitude,
  constantManualAltitude,
  gateCount,
  dockCollapsed,
  gamepadConnected,
  autoLandAtFinalWp,
  droneColor,
  waypoints,
  onToggleLanguage,
  onModeChange,
  onToggleFly,
  onReset,
  onCameraPresetChange,
  onCursorAltitudeChange,
  onGateCountChange,
  onHeightModeChange,
  onAutoLandChange,
  onDroneColorChange,
  onDeleteWaypoint,
  onDeleteLastWaypoint,
  onToggleDock,
  onVirtualStickChange,
}: ControlDockProps) {
  const [showVirtualStick, setShowVirtualStick] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);

  if (dockCollapsed) {
    return (
      <div className="fixed bottom-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="px-3 py-2 rounded-lg bg-white/95 border border-slate-200 shadow-sm text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          {lang === 'en' ? 'ID' : 'EN'}
        </button>
        <button
          type="button"
          onClick={onToggleDock}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white shadow-md text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <ChevronUp className="w-4 h-4" />
          <span>{t.actions.showHud}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[96vw] flex flex-col items-center gap-1.5">
      {/* Contextual Drone Color Popover */}
      {showColorPicker && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/95 border border-slate-200 shadow-md">
          <span className="text-[11px] font-semibold text-slate-700 whitespace-nowrap">
            {t.mission.droneColor}:
          </span>
          {DRONE_COLOR_PRESETS.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Dock ${t.mission.droneColor} ${hex}`}
              onClick={() => onDroneColorChange(hex)}
              className={`w-5 h-5 rounded-full border transition-transform ${
                droneColor.toLowerCase() === hex.toLowerCase()
                  ? 'border-slate-900 scale-110 ring-2 ring-orange-400'
                  : 'border-slate-300 hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-300 text-[11px] font-medium text-slate-700 cursor-pointer hover:bg-slate-100">
            <input
              type="color"
              value={droneColor}
              aria-label={`Dock ${t.mission.customColor}`}
              onChange={(e) => onDroneColorChange(e.target.value)}
              className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
            />
            <span>{t.mission.customColor}</span>
          </label>
        </div>
      )}

      {/* Contextual Hint / Quick Waypoint Chips / Manual Bar */}
      {mode === 'planning' && (
        <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 shadow-sm text-[11px] text-slate-600 max-w-full overflow-x-auto">
          <span className="whitespace-nowrap">{t.actions.addWaypointHint}</span>
          {waypoints.length > 0 && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                |
              </span>
              <div className="flex items-center gap-1">
                {waypoints.map((wp, idx) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => onDeleteWaypoint(wp.id)}
                    aria-label={`${t.mission.deleteWp} ${idx + 1}`}
                    title={`${t.mission.deleteWp} #${idx + 1}`}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-50 hover:bg-red-50 border border-sky-200 hover:border-red-300 text-[10px] font-semibold font-mono-tabular text-sky-800 hover:text-red-700 transition-colors whitespace-nowrap"
                  >
                    <span>WP{idx + 1}</span>
                    <X className="w-2.5 h-2.5" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onDeleteLastWaypoint}
                  className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-red-50 border border-slate-300 hover:border-red-300 text-[10px] font-semibold text-slate-700 hover:text-red-700 transition-colors whitespace-nowrap"
                >
                  {t.actions.removeLastWp}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {mode === 'manual' && (
        <div className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-white/95 border border-slate-200 shadow-sm text-xs text-slate-700">
          <span className="font-medium whitespace-nowrap">{t.manual.controlsHint}</span>
          <span className="text-slate-300" aria-hidden="true">
            |
          </span>
          <span className="font-mono-tabular font-semibold text-orange-600 whitespace-nowrap">
            {t.manual.constantAltBadge}: {constantManualAltitude.toFixed(1)} m
          </span>
          <span className="text-slate-300" aria-hidden="true">
            |
          </span>
          <span className="inline-flex items-center gap-1 text-slate-600 whitespace-nowrap">
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{gamepadConnected ? t.manual.gamepadConnected : t.manual.gamepadDisconnected}</span>
          </span>
          <button
            type="button"
            onClick={() => setShowVirtualStick((s) => !s)}
            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
              showVirtualStick
                ? 'bg-orange-500 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.manual.virtualStick}
          </button>
        </div>
      )}

      {/* Optional On-Screen Controller Pad for Mouse/Touch Manual Flight */}
      {mode === 'manual' && showVirtualStick && (
        <div className="flex items-center gap-4 px-4 py-2.5 rounded-xl bg-white/95 border border-slate-200 shadow-md">
          <div className="grid grid-cols-3 gap-1 w-28">
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualStickChange({ forward: 1, strafe: 0, yaw: 0 })}
              onPointerUp={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              onPointerLeave={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              className="py-1.5 rounded bg-slate-100 hover:bg-orange-100 text-xs font-bold text-slate-800"
            >
              W
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualStickChange({ forward: 0, strafe: -1, yaw: 0 })}
              onPointerUp={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              onPointerLeave={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              className="py-1.5 rounded bg-slate-100 hover:bg-orange-100 text-xs font-bold text-slate-800"
            >
              A
            </button>
            <button
              type="button"
              onPointerDown={() => onVirtualStickChange({ forward: -1, strafe: 0, yaw: 0 })}
              onPointerUp={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              onPointerLeave={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              className="py-1.5 rounded bg-slate-100 hover:bg-orange-100 text-xs font-bold text-slate-800"
            >
              S
            </button>
            <button
              type="button"
              onPointerDown={() => onVirtualStickChange({ forward: 0, strafe: 1, yaw: 0 })}
              onPointerUp={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              onPointerLeave={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              className="py-1.5 rounded bg-slate-100 hover:bg-orange-100 text-xs font-bold text-slate-800"
            >
              D
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 1 })}
              onPointerUp={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              onPointerLeave={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              className="px-3 py-2 rounded bg-slate-100 hover:bg-orange-100 text-xs font-bold text-slate-800"
            >
              Q ↺
            </button>
            <button
              type="button"
              onPointerDown={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: -1 })}
              onPointerUp={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              onPointerLeave={() => onVirtualStickChange({ forward: 0, strafe: 0, yaw: 0 })}
              className="px-3 py-2 rounded bg-slate-100 hover:bg-orange-100 text-xs font-bold text-slate-800"
            >
              E ↻
            </button>
          </div>
        </div>
      )}

      {/* Main Compact Bottom Control Dock */}
      <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/95 border border-slate-200 shadow-md max-w-full">
        {/* Flight Mode Selector */}
        <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg shrink-0">
          {(['planning', 'auto', 'manual'] as FlightMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onModeChange(m)}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === m
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.modes[m]}
            </button>
          ))}
        </div>

        {/* Primary Flight Action */}
        {mode !== 'manual' && (
          <button
            type="button"
            onClick={onToggleFly}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isFlying
                ? 'bg-amber-500 text-white hover:bg-amber-600'
                : 'bg-orange-500 text-white hover:bg-orange-600'
            }`}
          >
            {isFlying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isFlying ? t.actions.stopFlight : t.actions.startAuto}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          title={t.actions.resetDrone}
          aria-label={t.actions.resetDrone}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t.actions.resetDrone}</span>
        </button>

        {/* Quick Gate Count Stepper */}
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] shrink-0">
          <span className="text-slate-600 font-medium whitespace-nowrap">{t.ahrs.gatesPassed}:</span>
          <button
            type="button"
            aria-label="Decrease orange gates"
            onClick={() => onGateCountChange(Math.max(1, gateCount - 1))}
            className="w-4 h-4 rounded bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 leading-none"
          >
            -
          </button>
          <span className="w-4 text-center font-mono-tabular font-bold text-orange-600">{gateCount}</span>
          <button
            type="button"
            aria-label="Increase orange gates"
            onClick={() => onGateCountChange(Math.min(12, gateCount + 1))}
            className="w-4 h-4 rounded bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 leading-none"
          >
            +
          </button>
        </div>

        {/* Cursor Altitude Slider + Gate-Adaptive Toggle */}
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] shrink-0">
          <button
            type="button"
            onClick={() =>
              onHeightModeChange(heightMode === 'gate_adaptive' ? 'cursor_manual' : 'gate_adaptive')
            }
            className={`px-1.5 py-0.5 rounded font-semibold transition-colors whitespace-nowrap ${
              heightMode === 'gate_adaptive'
                ? 'bg-orange-500 text-white'
                : 'bg-white border border-slate-300 text-slate-700'
            }`}
          >
            {heightMode === 'gate_adaptive' ? t.mission.gateAdaptive : t.mission.cursorAltitude}
          </button>
          <input
            type="range"
            min={0.6}
            max={5.0}
            step={0.05}
            value={cursorAltitude}
            aria-label="Dock Cursor Altitude"
            onChange={(e) => {
              onHeightModeChange('cursor_manual');
              onCursorAltitudeChange(Number(e.target.value));
            }}
            className="w-16 sim-slider"
          />
          <span className="w-9 text-right font-mono-tabular font-semibold text-slate-800">
            {cursorAltitude.toFixed(1)}m
          </span>
        </div>

        {/* Auto-Land at Final Waypoint Toggle */}
        {mode !== 'manual' && (
          <button
            type="button"
            onClick={() => onAutoLandChange(!autoLandAtFinalWp)}
            aria-pressed={autoLandAtFinalWp}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              autoLandAtFinalWp
                ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.mission.autoLandShort}
          </button>
        )}

        {/* Camera Presets */}
        <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg shrink-0">
          <Camera className="w-3 h-3 text-slate-500 ml-1 mr-0.5 shrink-0" />
          {(['chase', 'orbit', 'depth', 'top'] as CameraPreset[]).map((cam) => (
            <button
              key={cam}
              type="button"
              onClick={() => onCameraPresetChange(cam)}
              className={`px-1.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                cameraPreset === cam
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.camera[cam]}
            </button>
          ))}
        </div>

        {/* Drone Color Customizer Toggle */}
        <button
          type="button"
          onClick={() => setShowColorPicker((s) => !s)}
          aria-label={t.mission.droneColor}
          title={t.mission.droneColor}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            showColorPicker
              ? 'bg-orange-50 border-orange-400 text-orange-700'
              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <span
            className="w-3 h-3 rounded-full border border-slate-400 shrink-0"
            style={{ backgroundColor: droneColor }}
          />
          <Palette className="w-3 h-3 shrink-0" />
        </button>

        {/* Language Toggle & Hide HUD */}
        <button
          type="button"
          onClick={onToggleLanguage}
          aria-label="Toggle Language"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Globe className="w-3 h-3" />
          <span>{lang.toUpperCase()}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDock}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white transition-colors whitespace-nowrap shrink-0"
        >
          <ChevronDown className="w-3 h-3" />
          <span>{t.actions.hideHud}</span>
        </button>
      </div>
    </div>
  );
}
