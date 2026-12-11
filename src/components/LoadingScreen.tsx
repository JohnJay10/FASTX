import React from 'react';

interface LoadingScreenProps {
  progress: number;
  label: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress, label }) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#07090e] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="font-display text-4xl font-bold italic tracking-wider text-white mb-2">
          FAST <span className="text-cyan-400">X</span>
        </div>
        <div className="text-xs text-slate-400 mb-4">{label}</div>
        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-cyan-400 transition-all duration-150"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
        <div className="mt-2 text-right font-mono-nums text-xs text-slate-400">
          {Math.round(progress)}%
        </div>
      </div>
    </div>
  );
};
