import React from 'react';
import { ArrowLeft, Trophy, Timer, ChevronRight } from 'lucide-react';
import type { AIDifficulty, GameMode } from '../game/types';
import type { UIStrings } from '../game/i18n';

interface ModeSelectProps {
  mode: GameMode;
  difficulty: AIDifficulty;
  strings: UIStrings;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (diff: AIDifficulty) => void;
  onContinue: () => void;
  onBack: () => void;
}

export const ModeSelect: React.FC<ModeSelectProps> = ({
  mode,
  difficulty,
  strings,
  onSelectMode,
  onSelectDifficulty,
  onContinue,
  onBack,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-8 bg-[#050811]/75">
      <div className="w-full max-w-2xl rounded-2xl bg-[#0a0f1d]/95 border border-white/12 p-5 sm:p-7 shadow-2xl menu-scroll max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{strings.back}</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-white uppercase tracking-wide">
            {strings.selectMode}
          </h2>
          <div className="w-14" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <button
            type="button"
            onClick={() => onSelectMode('circuit')}
            className={`text-left rounded-xl p-5 border transition-colors ${
              mode === 'circuit'
                ? 'bg-cyan-500/15 border-cyan-400 text-white'
                : 'bg-[#070b14]/80 border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <Trophy className="w-7 h-7 text-cyan-400 mb-3" />
            <div className="font-display text-xl font-bold mb-1">{strings.circuitRace}</div>
            <p className="text-xs text-slate-400 leading-relaxed">
              3-lap championship grid battle against 5 adaptive AI rivals. Earn coin payouts by podium finish.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('timetrial')}
            className={`text-left rounded-xl p-5 border transition-colors ${
              mode === 'timetrial'
                ? 'bg-amber-500/15 border-amber-400 text-white'
                : 'bg-[#070b14]/80 border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <Timer className="w-7 h-7 text-amber-400 mb-3" />
            <div className="font-display text-xl font-bold mb-1">{strings.timeTrial}</div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Solo hotlap session against your holographic best-lap ghost car. Beat the track record for bonus coins.
            </p>
          </button>
        </div>

        {mode === 'circuit' && (
          <div className="mb-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              {strings.difficulty}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as AIDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDifficulty(d)}
                  className={`py-2.5 px-3 rounded-xl text-sm font-semibold border transition-colors ${
                    difficulty === d
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-[#070b14] text-slate-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {strings[d]}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onContinue}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-base uppercase tracking-wide py-3.5 transition-colors"
        >
          <span>{strings.selectTrack}</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
