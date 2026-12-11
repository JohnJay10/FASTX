import React, { useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import type {
  CameraMode,
  GameSettings,
  LanguageCode,
  QualityLevel,
  TouchControlStyle,
} from '../game/types';
import type { UIStrings } from '../game/i18n';

interface SettingsModalProps {
  settings: GameSettings;
  strings: UIStrings;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onRequestGyroPermission: () => Promise<boolean>;
  onResetProgress: () => void;
  onBack: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  strings,
  onUpdate,
  onRequestGyroPermission,
  onResetProgress,
  onBack,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const handleToggleTilt = async () => {
    if (!settings.tiltSteering) {
      const ok = await onRequestGyroPermission();
      onUpdate({ tiltSteering: ok });
    } else {
      onUpdate({ tiltSteering: false });
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8 bg-[#050811]/82">
      <div className="w-full max-w-xl rounded-2xl bg-[#0a0f1d]/98 border border-white/12 p-5 sm:p-7 shadow-2xl menu-scroll max-h-[90vh] overflow-y-auto">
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
            {strings.settings}
          </h2>
          <div className="w-14" />
        </div>

        <div className="space-y-5">
          {/* Graphics Quality */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              {strings.quality}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdate({ quality: q })}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold uppercase border transition-colors ${
                    settings.quality === q
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-[#070b14] text-slate-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Volume Sliders */}
          <div className="space-y-3">
            {[
              { key: 'masterVolume' as const, label: strings.masterVol },
              { key: 'musicVolume' as const, label: strings.musicVol },
              { key: 'sfxVolume' as const, label: strings.sfxVol },
            ].map((item) => (
              <div key={item.key}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{item.label}</span>
                  <span className="font-mono-nums text-cyan-300">
                    {Math.round(settings[item.key] * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  aria-label={item.label}
                  value={settings[item.key]}
                  onChange={(e) => onUpdate({ [item.key]: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            ))}
          </div>

          {/* Touch Controls & Default Camera */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {strings.touchLayout}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['buttons', 'slider'] as TouchControlStyle[]).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onUpdate({ touchStyle: style })}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                      settings.touchStyle === style
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-[#070b14] text-slate-300 border-white/10'
                    }`}
                  >
                    {style === 'buttons' ? strings.buttons : strings.slider}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {strings.defaultCamera}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['chase', 'hood', 'far'] as CameraMode[]).map((cam) => (
                  <button
                    key={cam}
                    type="button"
                    onClick={() => onUpdate({ defaultCamera: cam })}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold uppercase border transition-colors ${
                      settings.defaultCamera === cam
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-[#070b14] text-slate-300 border-white/10'
                    }`}
                  >
                    {cam}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Gyro Tilt & Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <button
              type="button"
              onClick={handleToggleTilt}
              className={`py-2.5 px-4 rounded-xl text-xs font-semibold border flex items-center justify-between transition-colors ${
                settings.tiltSteering
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-[#070b14] border-white/10 text-slate-300'
              }`}
            >
              <span>{strings.tiltSteering}</span>
              <span>{settings.tiltSteering ? 'ON' : 'OFF'}</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 shrink-0">{strings.language}</span>
              <div className="grid grid-cols-3 gap-1.5 flex-1">
                {(['en', 'es', 'fr'] as LanguageCode[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onUpdate({ language: l })}
                    className={`py-2 rounded-lg text-xs font-semibold uppercase border ${
                      settings.language === l
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-[#070b14] text-slate-300 border-white/10'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Reset Progress */}
          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-2 text-xs font-semibold text-red-400 hover:text-red-300 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>{strings.resetProgress}</span>
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
                >
                  {strings.resetConfirm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-2 text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
