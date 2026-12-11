/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { createDefaultSave } from './game/save';
import { getStrings } from './game/i18n';
import { buildTrackSamples } from './game/trackMath';
import {
  TRACKS,
  type GameMode,
  type HudSnapshot,
  type RaceResultSummary,
  type SaveData,
  type ScreenState,
  type TrackId,
} from './game/types';
import { LoadingScreen } from './components/LoadingScreen';
import { TitleScreen } from './components/TitleScreen';
import { ModeSelect } from './components/ModeSelect';
import { TrackSelect } from './components/TrackSelect';
import { GarageScreen } from './components/GarageScreen';
import { SettingsModal } from './components/SettingsModal';
import { RaceHUD } from './components/RaceHUD';
import { TouchControls } from './components/TouchControls';
import { PauseModal } from './components/PauseModal';
import { ResultsModal } from './components/ResultsModal';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  rpmRatio: 0.15,
  gear: 1,
  nitro: 55,
  isNitroActive: false,
  isDrifting: false,
  isWrongWay: false,
  isResetting: false,
  lap: 1,
  totalLaps: 3,
  position: 1,
  totalRacers: 6,
  currentLapMs: 0,
  bestLapMs: null,
  totalRaceMs: 0,
  countdownValue: 3,
  cameraMode: 'chase',
  racers: [],
  inputDevice: 'keyboard',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<ScreenState>('loading');
  const [save, setSave] = useState<SaveData>(() => createDefaultSave());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mode, setMode] = useState<GameMode>('circuit');
  const [trackId, setTrackId] = useState<TrackId>('city_night');
  const [minimapPoints, setMinimapPoints] = useState<{ x: number; y: number }[]>([]);
  const [results, setResults] = useState<RaceResultSummary | null>(null);
  const [loadState, setLoadState] = useState({ progress: 5, label: 'Initializing 3D engine...' });
  const [contextLost, setContextLost] = useState(false);

  const [settingsOrigin, setSettingsOrigin] = useState<'title' | 'paused'>('title');
  const [garageFromSetup, setGarageFromSetup] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, {
      onScreenChange: (next) => setScreen(next),
      onSaveChange: (nextSave) => setSave(nextSave),
      onHudUpdate: (snapshot) => setHud(snapshot),
      onMinimapPathChange: (pts, tId) => {
        setMinimapPoints(pts);
        setTrackId(tId);
      },
      onResultsReady: (summary) => setResults(summary),
      onLoadProgress: (progress, label) => setLoadState({ progress, label }),
      onContextLostChange: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const strings = useMemo(() => getStrings(save.settings.language), [save.settings.language]);
  const activeTrack = useMemo(
    () => TRACKS.find((t) => t.id === trackId) ?? TRACKS[0],
    [trackId]
  );
  const trackBounds = useMemo(() => buildTrackSamples(activeTrack, 120).bounds, [activeTrack]);

  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      hud.inputDevice === 'touch' ||
      viewportWidth < 900 ||
      (('ontouchstart' in window || navigator.maxTouchPoints > 0) && viewportWidth < 1024)
    );
  }, [hud.inputDevice, viewportWidth]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#07090e]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" data-testid="webgl-container" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090e]/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl bg-[#0a0f1d] border border-white/15 p-6">
            <h2 className="font-display text-xl font-bold text-white mb-2">
              Graphics Context Paused
            </h2>
            <p className="text-xs text-slate-300 mb-4">
              WebGL rendering context was interrupted by the browser. Restoring automatically or reload to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {screen === 'loading' && <LoadingScreen progress={loadState.progress} label={loadState.label} />}

      {screen === 'title' && (
        <TitleScreen
          coins={save.coins}
          strings={strings}
          onQuickStart={() => {
            engineRef.current?.startRace(mode, trackId);
          }}
          onSelectModeFlow={() => {
            engineRef.current?.navigateTo('mode');
          }}
          onOpenGarage={() => {
            setGarageFromSetup(false);
            engineRef.current?.navigateTo('garage');
          }}
          onOpenSettings={() => {
            setSettingsOrigin('title');
            engineRef.current?.navigateTo('settings');
          }}
        />
      )}

      {screen === 'mode' && (
        <ModeSelect
          mode={mode}
          difficulty={save.settings.difficulty}
          strings={strings}
          onSelectMode={(m) => {
            setMode(m);
            engineRef.current?.setMode(m);
          }}
          onSelectDifficulty={(d) => {
            engineRef.current?.updateSettings({ difficulty: d });
          }}
          onContinue={() => engineRef.current?.navigateTo('track')}
          onBack={() => engineRef.current?.navigateTo('title')}
        />
      )}

      {screen === 'track' && (
        <TrackSelect
          selectedTrack={trackId}
          bestLaps={save.bestLapMs}
          strings={strings}
          onSelectTrack={(tId) => {
            setTrackId(tId);
            engineRef.current?.setTrack(tId);
          }}
          onContinue={() => {
            setGarageFromSetup(true);
            engineRef.current?.navigateTo('garage');
          }}
          onBack={() => engineRef.current?.navigateTo('mode')}
        />
      )}

      {screen === 'garage' && (
        <GarageScreen
          save={save}
          strings={strings}
          showStartButton={garageFromSetup}
          onSelectOrBuyCar={(cId) => engineRef.current?.selectOrBuyCar(cId) ?? 'selected'}
          onSetColor={(cId, hex) => engineRef.current?.setCarColor(cId, hex)}
          onStartRace={() => engineRef.current?.startRace(mode, trackId)}
          onBack={() => engineRef.current?.navigateTo(garageFromSetup ? 'track' : 'title')}
        />
      )}

      {screen === 'settings' && (
        <SettingsModal
          settings={save.settings}
          strings={strings}
          onUpdate={(partial) => engineRef.current?.updateSettings(partial)}
          onRequestGyroPermission={() =>
            engineRef.current?.getInput().requestGyroPermission() ?? Promise.resolve(false)
          }
          onResetProgress={() => engineRef.current?.resetProgress()}
          onBack={() => engineRef.current?.navigateTo(settingsOrigin)}
        />
      )}

      {(screen === 'countdown' || screen === 'playing') && (
        <>
          <RaceHUD
            hud={hud}
            mode={mode}
            track={activeTrack}
            minimapPoints={minimapPoints}
            trackBounds={trackBounds}
            strings={strings}
            isTouchLayout={isTouchDevice}
            onPause={() => engineRef.current?.pauseRace()}
            onCycleCamera={() => engineRef.current?.cycleCamera()}
            onResetCar={() => engineRef.current?.resetPlayerCar()}
            onFinishTimeTrial={() => engineRef.current?.finishTimeTrialSession()}
          />
          {isTouchDevice && engineRef.current && (
            <TouchControls input={engineRef.current.getInput()} touchStyle={save.settings.touchStyle} />
          )}
        </>
      )}

      {screen === 'paused' && (
        <PauseModal
          strings={strings}
          onResume={() => engineRef.current?.resumeRace()}
          onRestart={() => engineRef.current?.startRace(mode, trackId)}
          onOpenSettings={() => {
            setSettingsOrigin('paused');
            engineRef.current?.navigateTo('settings');
          }}
          onQuit={() => engineRef.current?.quitToTitle()}
        />
      )}

      {screen === 'results' && results && (
        <ResultsModal
          summary={results}
          strings={strings}
          onRetry={() => engineRef.current?.startRace(mode, trackId)}
          onNextTrack={() => engineRef.current?.startNextTrack()}
          onMainMenu={() => engineRef.current?.quitToTitle()}
        />
      )}
    </div>
  );
}
