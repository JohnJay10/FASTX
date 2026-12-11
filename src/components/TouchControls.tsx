import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Disc } from 'lucide-react';
import type { InputManager } from '../game/input';
import type { TouchControlStyle } from '../game/types';

interface TouchControlsProps {
  input: InputManager;
  touchStyle: TouchControlStyle;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ input, touchStyle }) => {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [sliderKnob, setSliderKnob] = useState(0); // -1..1

  const updateSliderFromPointer = (clientX: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const norm = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const clamped = Math.max(-1, Math.min(1, norm));
    setSliderKnob(clamped);
    input.touch.steerSlider = clamped;
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex items-end justify-between safe-bottom safe-x px-3 pb-3 sm:px-6 sm:pb-5"
      data-testid="touch-controls"
    >
      {/* Left Side: Steering Buttons or Virtual Slider */}
      <div className="pointer-events-auto flex items-center gap-3">
        {touchStyle === 'slider' ? (
          <div
            ref={sliderRef}
            role="slider"
            aria-label="Steering Slider"
            aria-valuemin={-1}
            aria-valuemax={1}
            aria-valuenow={Number(sliderKnob.toFixed(2))}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input.vibrate(8);
              updateSliderFromPointer(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === 'touch') {
                updateSliderFromPointer(e.clientX);
              }
            }}
            onPointerUp={() => {
              setSliderKnob(0);
              input.touch.steerSlider = null;
            }}
            onPointerCancel={() => {
              setSliderKnob(0);
              input.touch.steerSlider = null;
            }}
            className="relative w-44 h-16 rounded-2xl bg-[#070b14]/88 border border-white/18 flex items-center justify-center touch-none shadow-xl"
          >
            <div className="w-32 h-1.5 rounded-full bg-slate-700" />
            <div
              className="absolute w-12 h-12 rounded-xl bg-cyan-500/90 border border-cyan-200/70 flex items-center justify-center text-slate-950 font-bold shadow-lg"
              style={{
                transform: `translateX(${sliderKnob * 58}px)`,
              }}
            >
              ↔
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              aria-label="Steer Left"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                input.vibrate(10);
                input.touch.steerLeft = true;
              }}
              onPointerUp={() => {
                input.touch.steerLeft = false;
              }}
              onPointerCancel={() => {
                input.touch.steerLeft = false;
              }}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#070b14]/88 border border-white/18 active:bg-cyan-500/35 active:border-cyan-400 flex items-center justify-center text-white shadow-xl touch-none"
            >
              <ChevronLeft className="w-9 h-9" />
            </button>
            <button
              type="button"
              aria-label="Steer Right"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                input.vibrate(10);
                input.touch.steerRight = true;
              }}
              onPointerUp={() => {
                input.touch.steerRight = false;
              }}
              onPointerCancel={() => {
                input.touch.steerRight = false;
              }}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#070b14]/88 border border-white/18 active:bg-cyan-500/35 active:border-cyan-400 flex items-center justify-center text-white shadow-xl touch-none"
            >
              <ChevronRight className="w-9 h-9" />
            </button>
          </>
        )}
      </div>

      {/* Right Side: Drift, Nitro, Brake, Gas */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-label="Nitro Boost"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input.vibrate(16);
              input.touch.nitro = true;
            }}
            onPointerUp={() => {
              input.touch.nitro = false;
            }}
            onPointerCancel={() => {
              input.touch.nitro = false;
            }}
            className="w-14 h-12 rounded-xl bg-[#070b14]/88 border border-cyan-400/50 active:bg-cyan-500/45 flex flex-col items-center justify-center text-cyan-300 text-[10px] font-bold uppercase touch-none"
          >
            <Flame className="w-4 h-4" />
            <span>N2O</span>
          </button>

          <button
            type="button"
            aria-label="Brake / Reverse"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input.vibrate(10);
              input.touch.brake = true;
            }}
            onPointerUp={() => {
              input.touch.brake = false;
            }}
            onPointerCancel={() => {
              input.touch.brake = false;
            }}
            className="w-14 h-14 rounded-xl bg-red-950/85 border border-red-400/50 active:bg-red-600/60 flex items-center justify-center text-red-200 text-xs font-bold uppercase touch-none"
          >
            BRK
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-label="Handbrake Drift"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input.vibrate(12);
              input.touch.drift = true;
            }}
            onPointerUp={() => {
              input.touch.drift = false;
            }}
            onPointerCancel={() => {
              input.touch.drift = false;
            }}
            className="w-16 h-12 rounded-xl bg-[#070b14]/88 border border-amber-400/50 active:bg-amber-500/45 flex items-center justify-center gap-1 text-amber-300 text-[11px] font-bold uppercase touch-none"
          >
            <Disc className="w-4 h-4" />
            <span>DRIFT</span>
          </button>

          <button
            type="button"
            aria-label="Accelerate"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input.vibrate(12);
              input.touch.throttle = true;
            }}
            onPointerUp={() => {
              input.touch.throttle = false;
            }}
            onPointerCancel={() => {
              input.touch.throttle = false;
            }}
            className="w-16 h-20 rounded-2xl bg-emerald-950/88 border border-emerald-400/65 active:bg-emerald-500/50 flex items-center justify-center text-emerald-200 font-display text-sm font-bold uppercase shadow-xl touch-none"
          >
            GAS
          </button>
        </div>
      </div>
    </div>
  );
};
