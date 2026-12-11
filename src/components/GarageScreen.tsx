import React, { useState } from 'react';
import { ArrowLeft, Coins, Lock, Play, Check } from 'lucide-react';
import { CAR_COLORS, CARS, type CarId, type SaveData } from '../game/types';
import type { UIStrings } from '../game/i18n';

interface GarageScreenProps {
  save: SaveData;
  strings: UIStrings;
  showStartButton: boolean;
  onSelectOrBuyCar: (carId: CarId) => 'selected' | 'unlocked' | 'insufficient_coins';
  onSetColor: (carId: CarId, hex: string) => void;
  onStartRace: () => void;
  onBack: () => void;
}

export const GarageScreen: React.FC<GarageScreenProps> = ({
  save,
  strings,
  showStartButton,
  onSelectOrBuyCar,
  onSetColor,
  onStartRace,
  onBack,
}) => {
  const [viewedCarId, setViewedCarId] = useState<CarId>(save.selectedCar);
  const [feedback, setFeedback] = useState<string | null>(null);

  const car = CARS.find((c) => c.id === viewedCarId) ?? CARS[0];
  const isUnlocked = save.unlockedCars.includes(car.id);
  const isEquipped = save.selectedCar === car.id;
  const currentColor = save.selectedColors[car.id] ?? car.defaultColor;

  const handleCarClick = (id: CarId) => {
    setViewedCarId(id);
    setFeedback(null);
    if (save.unlockedCars.includes(id)) {
      onSelectOrBuyCar(id);
    }
  };

  const handleAction = () => {
    const res = onSelectOrBuyCar(car.id);
    if (res === 'insufficient_coins') {
      setFeedback(strings.notEnoughCoins);
    } else {
      setFeedback(null);
    }
  };

  const statRows = [
    { label: strings.topSpeed, val: `${car.stats.topSpeedKmh} km/h`, pct: (car.stats.topSpeedKmh / 310) * 100 },
    { label: strings.acceleration, val: `${car.stats.acceleration}`, pct: car.stats.acceleration },
    { label: strings.handling, val: `${car.stats.handling}`, pct: car.stats.handling },
    { label: strings.braking, val: `${car.stats.braking}`, pct: car.stats.braking },
  ];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6 safe-top safe-bottom safe-x">
      {/* Top Bar */}
      <div className="pointer-events-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-xl bg-[#070b14]/90 border border-white/12 px-4 py-2.5 text-sm font-medium text-slate-200 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{strings.back}</span>
        </button>

        <div className="flex items-center gap-2 rounded-xl bg-[#070b14]/90 border border-white/12 px-4 py-2 text-sm font-semibold text-amber-300">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="font-mono-nums">{save.coins}</span>
        </div>
      </div>

      {/* Left Panel (leaves right/center 3D spinning car clearly visible!) */}
      <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-[#0a0f1d]/94 border border-white/12 p-5 shadow-2xl menu-scroll max-h-[78vh] overflow-y-auto my-auto">
        <h2 className="font-display text-2xl font-bold text-white uppercase tracking-wide mb-3">
          {strings.garage}
        </h2>

        {/* 4 Car Tabs */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {CARS.map((c) => {
            const locked = !save.unlockedCars.includes(c.id);
            const active = c.id === car.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleCarClick(c.id)}
                className={`px-2.5 py-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                    : 'bg-[#070b14] text-slate-300 border-white/10 hover:border-white/25'
                }`}
              >
                {locked && <Lock className="w-3 h-3 shrink-0" />}
                <span className="truncate">{c.name}</span>
              </button>
            );
          })}
        </div>

        <div className="mb-4">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-xl font-bold text-white">{car.name}</h3>
            <span className="text-xs text-slate-400 font-mono-nums">{car.stats.weightKg} kg</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">{car.tagline}</p>
        </div>

        {/* Stat Bars */}
        <div className="space-y-2.5 mb-5">
          {statRows.map((s) => (
            <div key={s.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">{s.label}</span>
                <span className="font-mono-nums text-cyan-300 font-semibold">{s.val}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-200"
                  style={{ width: `${Math.min(100, s.pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Color Swatches */}
        <div className="mb-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Paint Finish
          </div>
          <div className="flex flex-wrap gap-2">
            {CAR_COLORS.map((sw) => {
              const selected = currentColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.id}
                  type="button"
                  aria-label={`Color ${sw.name}`}
                  title={sw.name}
                  onClick={() => {
                    onSetColor(car.id, sw.hex);
                  }}
                  className={`w-8 h-8 rounded-full border-2 transition-transform ${
                    selected ? 'border-white scale-110' : 'border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              );
            })}
          </div>
        </div>

        {feedback && <p className="text-xs text-red-400 mb-2 font-medium">{feedback}</p>}

        <div className="flex flex-col gap-2.5">
          {!isUnlocked ? (
            <button
              type="button"
              onClick={handleAction}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm uppercase tracking-wide py-3 transition-colors"
            >
              <Coins className="w-4 h-4" />
              <span>
                {strings.unlockFor} · {car.price}
              </span>
            </button>
          ) : !isEquipped ? (
            <button
              type="button"
              onClick={handleAction}
              className="w-full rounded-xl bg-slate-200 hover:bg-white text-slate-950 font-display font-bold text-sm uppercase tracking-wide py-3 transition-colors"
            >
              {strings.select}
            </button>
          ) : (
            <div className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-semibold text-sm py-2.5">
              <Check className="w-4 h-4" />
              <span>{strings.equipped}</span>
            </div>
          )}

          {showStartButton && isUnlocked && isEquipped && (
            <button
              type="button"
              onClick={onStartRace}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-base uppercase tracking-wide py-3.5 transition-colors"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{strings.startRace}</span>
            </button>
          )}
        </div>
      </div>

      <div />
    </div>
  );
};
