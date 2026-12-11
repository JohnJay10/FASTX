import React from 'react';
import { Gauge, Camera, Pause, RotateCcw, AlertTriangle, Flag } from 'lucide-react';
import type { GameMode, HudSnapshot, TrackDefinition } from '../game/types';
import { formatLapTimeMs } from '../game/carPhysicsLogic';
import type { UIStrings } from '../game/i18n';
import { Minimap } from './Minimap';

interface RaceHUDProps {
  hud: HudSnapshot;
  mode: GameMode;
  track: TrackDefinition;
  minimapPoints: { x: number; y: number }[];
  trackBounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  strings: UIStrings;
  isTouchLayout: boolean;
  onPause: () => void;
  onCycleCamera: () => void;
  onResetCar: () => void;
  onFinishTimeTrial: () => void;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  hud,
  mode,
  track,
  minimapPoints,
  trackBounds,
  strings,
  isTouchLayout,
  onPause,
  onCycleCamera,
  onResetCar,
  onFinishTimeTrial,
}) => {
  const rpmSegments = 14;
  const activeSegments = Math.round(hud.rpmRatio * rpmSegments);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between safe-top safe-bottom safe-x p-3 sm:p-5">
      {/* Top Bar Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Position, Lap & Timers */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 rounded-xl bg-[#070b14]/88 border border-white/12 px-3 py-2 sm:px-3.5 sm:py-2.5 shadow-lg">
            {mode === 'circuit' && (
              <div className="pr-2.5 sm:pr-3 border-r border-white/12">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {strings.pos}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold leading-none tabular-nums text-white whitespace-nowrap">
                  {hud.position}
                  <span className="text-sm text-slate-400 font-normal">/{hud.totalRacers}</span>
                </div>
              </div>
            )}

            <div className="pr-2.5 sm:pr-3 border-r border-white/12">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                {strings.lap}
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold leading-none tabular-nums text-cyan-400 whitespace-nowrap">
                {mode === 'timetrial' ? (
                  hud.lap
                ) : (
                  <>
                    {hud.lap}
                    <span className="text-sm text-slate-400 font-normal">/{hud.totalLaps}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-0.5 text-xs">
              <div className="flex items-center justify-between gap-2.5">
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Time</span>
                <span className="font-mono-nums text-white font-semibold whitespace-nowrap" data-testid="hud-lap-time">
                  {formatLapTimeMs(hud.currentLapMs)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2.5">
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">
                  {strings.best}
                </span>
                <span className="font-mono-nums text-amber-400 font-semibold whitespace-nowrap">
                  {formatLapTimeMs(hud.bestLapMs)}
                </span>
              </div>
            </div>
          </div>

          {mode === 'timetrial' && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onFinishTimeTrial();
              }}
              className="pointer-events-auto self-start flex items-center gap-1.5 rounded-lg bg-[#070b14]/88 border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <Flag className="w-3.5 h-3.5 text-cyan-400" />
              <span>End Session</span>
            </button>
          )}
        </div>

        {/* Top-Right: Minimap & Utility Icon Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Reset Car (R)"
              title="Reset Car (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetCar();
              }}
              className="w-10 h-10 rounded-xl bg-[#070b14]/88 border border-white/12 flex items-center justify-center text-slate-200 hover:text-white hover:border-cyan-400/60 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Camera: ${hud.cameraMode} (C)`}
              title={`Camera: ${hud.cameraMode} (C)`}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="h-10 px-2.5 rounded-xl bg-[#070b14]/88 border border-white/12 flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-200 hover:text-white hover:border-cyan-400/60 transition-colors"
            >
              <Camera className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline">{hud.cameraMode}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause (Esc)"
              title="Pause (Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-10 h-10 rounded-xl bg-[#070b14]/88 border border-white/12 flex items-center justify-center text-slate-100 hover:border-amber-400/70 transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden sm:block">
            <Minimap
              points={minimapPoints}
              racers={hud.racers}
              bounds={trackBounds}
              accentHex={track.accentHex}
            />
          </div>
        </div>
      </div>

      {/* Center Alerts: Countdown, Wrong Way, Reset */}
      <div className="flex flex-col items-center justify-center gap-2 my-auto">
        {hud.countdownValue > 0 && (
          <div
            className="font-display text-7xl sm:text-8xl font-bold italic tracking-tight text-white drop-shadow-[0_4px_24px_rgba(6,182,212,0.7)]"
            data-testid="countdown-value"
          >
            {hud.countdownValue}
          </div>
        )}

        {hud.isWrongWay && (
          <div className="flex items-center gap-2 rounded-xl bg-red-600/95 border border-red-300/60 px-5 py-2.5 text-white font-display font-bold text-lg tracking-wide uppercase shadow-xl">
            <AlertTriangle className="w-5 h-5" />
            <span>{strings.wrongWay}</span>
          </div>
        )}

        {hud.isResetting && (
          <div className="rounded-xl bg-[#070b14]/92 border border-amber-400/60 px-4 py-2 text-amber-300 text-xs font-semibold uppercase tracking-wider">
            {strings.resetting}
          </div>
        )}
      </div>

      {/* Bottom Cluster: Speedometer + RPM + Nitro */}
      <div
        className={`flex ${
          isTouchLayout
            ? 'fixed top-[82px] left-3 right-auto sm:static sm:justify-center sm:mb-36 pointer-events-none'
            : 'justify-between items-end'
        }`}
      >
        {!isTouchLayout && (
          <div className="hidden md:flex items-center gap-3 text-xs text-slate-300 bg-[#070b14]/80 border border-white/10 rounded-xl px-3 py-2">
            <span>W/↑ Gas</span>
            <span className="text-slate-600">·</span>
            <span>S/↓ Brake</span>
            <span className="text-slate-600">·</span>
            <span>A/D Steer</span>
            <span className="text-slate-600">·</span>
            <span>Space Drift</span>
            <span className="text-slate-600">·</span>
            <span>Shift Nitro</span>
            <span className="text-slate-600">·</span>
            <span>C Cam</span>
          </div>
        )}

        <div
          className={`rounded-2xl bg-[#070b14]/88 border border-white/12 shadow-xl ${
            isTouchLayout ? 'px-3 py-2 min-w-[168px]' : 'px-4 py-3 min-w-[215px]'
          }`}
        >
          <div className="flex items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-1.5">
              <span
                className="font-display text-4xl sm:text-5xl font-bold leading-none tabular-nums text-white"
                data-testid="hud-speed"
              >
                {hud.speedKmh}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                km/h
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-display text-lg font-bold text-amber-400 tabular-nums">
                {hud.gear === 0 ? 'R' : `G${hud.gear}`}
              </span>
            </div>
          </div>

          {/* RPM Bar */}
          <div className="mt-2 flex items-center gap-1" aria-label="RPM">
            {Array.from({ length: rpmSegments }).map((_, idx) => {
              const active = idx < activeSegments;
              const isRedline = idx >= rpmSegments - 3;
              return (
                <div
                  key={idx}
                  className={`h-2 flex-1 rounded-xs transition-colors ${
                    active
                      ? isRedline
                        ? 'bg-red-500'
                        : 'bg-cyan-400'
                      : 'bg-slate-800'
                  }`}
                />
              );
            })}
          </div>

          {/* Nitro Bar */}
          <div className="mt-2.5 flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 w-10">
              {strings.nitro}
            </span>
            <div className="h-2.5 flex-1 rounded-full bg-slate-800 overflow-hidden border border-white/10">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.isNitroActive ? 'bg-amber-400' : 'bg-cyan-400'
                }`}
                style={{ width: `${hud.nitro}%` }}
              />
            </div>
            <span className="font-mono-nums text-[11px] text-slate-300 w-7 text-right">
              {hud.nitro}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
