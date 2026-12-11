import React from 'react';
import { Play, RotateCcw, Settings, Home } from 'lucide-react';
import type { UIStrings } from '../game/i18n';

interface PauseModalProps {
  strings: UIStrings;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onQuit: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  strings,
  onResume,
  onRestart,
  onOpenSettings,
  onQuit,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#050811]/78">
      <div
        role="dialog"
        aria-label={strings.paused}
        className="w-full max-w-sm rounded-2xl bg-[#0a0f1d]/96 border border-white/12 p-6 shadow-2xl"
      >
        <h2 className="font-display text-2xl font-bold text-white uppercase tracking-wide text-center mb-6">
          {strings.paused}
        </h2>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-base uppercase py-3 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{strings.resume}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#070b14] border border-white/15 hover:border-white/30 text-white font-semibold text-sm py-3 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{strings.restart}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#070b14] border border-white/15 hover:border-white/30 text-white font-semibold text-sm py-3 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>{strings.settings}</span>
          </button>

          <button
            type="button"
            onClick={onQuit}
            className="flex items-center justify-center gap-2 rounded-xl bg-transparent border border-white/10 hover:border-red-400/50 text-slate-300 hover:text-white font-semibold text-sm py-3 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>{strings.quitToMenu}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
