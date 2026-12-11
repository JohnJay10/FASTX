import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="pointer-events-auto flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm px-4 py-2.5 shadow-lg transition-colors"
      >
        <Download className="w-4 h-4" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || isAndroid) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#070b14]/88 border border-white/12 hover:border-cyan-400/60 text-slate-200 hover:text-white font-medium text-sm px-3.5 py-2.5 transition-colors"
        >
          <Smartphone className="w-4 h-4 text-cyan-400" />
          <span>{isAndroid ? 'Install on Android' : 'Install on iOS'}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#050811]/85 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0a0f1d] border border-white/15 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-lg font-bold text-white">
                  {isAndroid ? 'Install on Android' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  aria-label="Close install instructions"
                  onClick={() => setShowGuide(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {isAndroid ? (
                <p className="text-sm text-slate-300 leading-relaxed mb-4">
                  1. Open the browser menu (<strong className="text-white">⋮</strong>) in Chrome.
                  <br />
                  2. Tap <strong className="text-white">Add to Home screen</strong> or{' '}
                  <strong className="text-white">Install app</strong> to play offline in fullscreen.
                </p>
              ) : (
                <p className="text-sm text-slate-300 leading-relaxed mb-4">
                  1. Tap the <strong className="text-white">Share</strong> button in Safari.
                  <br />
                  2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm py-2.5 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
