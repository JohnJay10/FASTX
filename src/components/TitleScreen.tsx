import React, { useEffect } from 'react';
import { Play, Wrench, Settings, Coins, Compass } from 'lucide-react';
import type { UIStrings } from '../game/i18n';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  coins: number;
  strings: UIStrings;
  onQuickStart: () => void;
  onSelectModeFlow: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  coins,
  strings,
  onQuickStart,
  onSelectModeFlow,
  onOpenGarage,
  onOpenSettings,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onQuickStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onQuickStart]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between safe-top safe-bottom safe-x p-5 sm:p-10">
      {/* Top Row: Minimal Coin Balance + Install & Settings */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-xl bg-[#070b14]/88 border border-white/12 px-3.5 py-2 text-sm font-semibold text-amber-300">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="font-mono-nums">{coins}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={strings.settings}
            className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#070b14]/88 border border-white/12 px-4 py-2.5 text-sm font-medium text-slate-200 hover:text-white hover:border-cyan-400/60 transition-colors"
          >
            <Settings className="w-4 h-4 text-cyan-400" />
            <span>{strings.settings}</span>
          </button>
        </div>
      </div>

      {/* Left-Aligned Title Lockup & Actions leaving center-right 3D Hero Car unobstructed */}
      <div className="pointer-events-auto max-w-md my-auto rounded-2xl bg-[#070b14]/78 border border-white/10 p-5 sm:p-6 shadow-2xl">
        <svg
          viewBox="0 0 380 86"
          className="w-64 sm:w-80 h-auto mb-3 drop-shadow-[0_6px_22px_rgba(6,182,212,0.35)]"
          aria-label="FAST X"
        >
          <polygon points="0,70 28,16 42,16 14,70" fill="#06b6d4" />
          <polygon points="22,70 50,16 58,16 30,70" fill="#f59e0b" />
          <text
            x="68"
            y="64"
            fill="#f8fafc"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="700"
            fontStyle="italic"
            fontSize="60"
            letterSpacing="2"
          >
            FAST
          </text>
          <text
            x="236"
            y="66"
            fill="#06b6d4"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="700"
            fontStyle="italic"
            fontSize="68"
          >
            X
          </text>
        </svg>

        <p className="text-sm sm:text-base text-slate-300 mb-6 max-w-sm leading-relaxed">
          High-velocity 3D circuit racing across night streets, canyon highways, and alpine passes.
        </p>

        <div className="flex flex-col gap-3 max-w-xs">
          <button
            type="button"
            data-start="true"
            onClick={onQuickStart}
            className="flex items-center justify-center gap-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-lg uppercase tracking-wide px-6 py-3.5 shadow-lg shadow-cyan-500/20 transition-colors"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{strings.playNow}</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onSelectModeFlow}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#070b14]/90 border border-white/15 hover:border-cyan-400/60 text-white font-semibold text-sm px-4 py-3 transition-colors"
            >
              <Compass className="w-4 h-4 text-cyan-400" />
              <span>{strings.selectMode}</span>
            </button>

            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#070b14]/90 border border-white/15 hover:border-amber-400/60 text-white font-semibold text-sm px-4 py-3 transition-colors"
            >
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>{strings.garage}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Safe-Margin Flat Control Hint */}
      <div className="flex items-center gap-3 text-xs text-slate-400">
        <span>WASD / Arrows Drive</span>
        <span aria-hidden="true">·</span>
        <span>Space Drift</span>
        <span aria-hidden="true">·</span>
        <span>Shift Nitro</span>
        <span aria-hidden="true">·</span>
        <span>Esc Pause</span>
      </div>
    </div>
  );
};
