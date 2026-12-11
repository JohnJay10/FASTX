import React, { useMemo } from 'react';
import { ArrowLeft, ChevronRight, MapPin } from 'lucide-react';
import { TRACKS, type TrackId } from '../game/types';
import { buildTrackSamples } from '../game/trackMath';
import { formatLapTimeMs } from '../game/carPhysicsLogic';
import type { UIStrings } from '../game/i18n';

interface TrackSelectProps {
  selectedTrack: TrackId;
  bestLaps: Partial<Record<TrackId, number>>;
  strings: UIStrings;
  onSelectTrack: (trackId: TrackId) => void;
  onContinue: () => void;
  onBack: () => void;
}

export const TrackSelect: React.FC<TrackSelectProps> = ({
  selectedTrack,
  bestLaps,
  strings,
  onSelectTrack,
  onContinue,
  onBack,
}) => {
  const trackPreviews = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of TRACKS) {
      const built = buildTrackSamples(t, 120);
      map[t.id] = built.minimapPoints
        .map((p) => `${(12 + p.x * 76).toFixed(1)},${(12 + p.y * 76).toFixed(1)}`)
        .join(' ');
    }
    return map;
  }, []);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-8 bg-[#050811]/75">
      <div className="w-full max-w-3xl rounded-2xl bg-[#0a0f1d]/95 border border-white/12 p-5 sm:p-7 shadow-2xl menu-scroll max-h-[92vh] overflow-y-auto">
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
            {strings.selectTrack}
          </h2>
          <div className="w-14" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {TRACKS.map((t) => {
            const active = t.id === selectedTrack;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTrack(t.id)}
                className={`flex flex-col text-left rounded-xl p-4 border transition-colors ${
                  active
                    ? 'bg-white/8 border-cyan-400 text-white'
                    : 'bg-[#070b14]/85 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-3">
                  <span className="text-xs font-medium text-slate-400">{t.difficultyLabel}</span>
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: t.accentHex }}
                  />
                </div>

                <div className="w-full h-24 rounded-lg bg-[#050811] border border-white/8 flex items-center justify-center mb-3">
                  <svg viewBox="0 0 100 100" className="w-20 h-20">
                    <polygon
                      points={trackPreviews[t.id]}
                      fill="none"
                      stroke={t.accentHex}
                      strokeWidth="4"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="font-display text-lg font-bold text-white mb-0.5">{t.name}</div>
                <div className="flex items-center gap-1 text-[11px] text-slate-400 mb-2">
                  <MapPin className="w-3 h-3" />
                  <span>{t.location}</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-3 flex-1">
                  {t.description}
                </p>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs w-full">
                  <span className="text-slate-400">{strings.best}</span>
                  <span className="font-mono-nums text-amber-400 font-semibold">
                    {formatLapTimeMs(bestLaps[t.id])}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-base uppercase tracking-wide py-3.5 transition-colors"
        >
          <span>{strings.selectCar}</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
