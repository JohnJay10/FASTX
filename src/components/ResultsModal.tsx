import React from 'react';
import { Trophy, Coins, RotateCcw, ChevronRight, Home } from 'lucide-react';
import type { RaceResultSummary } from '../game/types';
import { formatLapTimeMs } from '../game/carPhysicsLogic';
import type { UIStrings } from '../game/i18n';

interface ResultsModalProps {
  summary: RaceResultSummary;
  strings: UIStrings;
  onRetry: () => void;
  onNextTrack: () => void;
  onMainMenu: () => void;
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  summary,
  strings,
  onRetry,
  onNextTrack,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#050811]/82">
      <div
        role="dialog"
        aria-label={strings.raceComplete}
        className="w-full max-w-lg rounded-2xl bg-[#0a0f1d]/96 border border-white/12 p-6 shadow-2xl menu-scroll max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">
              {strings.raceComplete}
            </div>
            <h2 className="font-display text-3xl font-bold text-white mt-0.5">
              {summary.mode === 'circuit'
                ? `Position ${summary.position} / ${summary.totalRacers}`
                : 'Session Summary'}
            </h2>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-amber-500/15 border border-amber-400/40 px-3.5 py-2 text-amber-300 font-semibold">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-mono-nums">+{summary.coinsEarned}</span>
          </div>
        </div>

        {/* Stat Tiles */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="rounded-xl bg-[#070b14] border border-white/10 p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Total Time</div>
            <div className="font-mono-nums text-xl font-bold text-white mt-1">
              {formatLapTimeMs(summary.totalTimeMs)}
            </div>
          </div>
          <div className="rounded-xl bg-[#070b14] border border-white/10 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                {strings.best}
              </span>
              {summary.isNewBestLap && (
                <span className="text-[10px] font-bold text-amber-400 uppercase">
                  {strings.newBestLap}
                </span>
              )}
            </div>
            <div className="font-mono-nums text-xl font-bold text-amber-400 mt-1">
              {formatLapTimeMs(summary.bestLapMs)}
            </div>
          </div>
        </div>

        {/* Standings Table */}
        {summary.standings.length > 1 && (
          <div className="rounded-xl bg-[#070b14] border border-white/10 overflow-hidden mb-6">
            {summary.standings.map((row) => (
              <div
                key={`${row.position}-${row.name}`}
                className={`flex items-center justify-between px-4 py-2.5 text-sm border-b border-white/6 last:border-b-0 ${
                  row.isPlayer ? 'bg-cyan-500/12 text-white font-semibold' : 'text-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono-nums w-5 text-slate-400">{row.position}.</span>
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: row.color }}
                  />
                  <span>{row.name}</span>
                  {row.position === 1 && <Trophy className="w-3.5 h-3.5 text-amber-400" />}
                </div>
                <span className="font-mono-nums text-xs text-slate-300">
                  {formatLapTimeMs(row.timeMs)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#070b14] border border-white/15 hover:border-white/30 text-white font-semibold text-sm py-3 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{strings.retry}</span>
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm uppercase py-3 transition-colors"
          >
            <span>{strings.nextTrack}</span>
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#070b14] border border-white/15 hover:border-white/30 text-slate-300 hover:text-white font-semibold text-sm py-3 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>{strings.mainMenu}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
