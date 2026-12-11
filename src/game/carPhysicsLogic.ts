import type { AIDifficulty, CarId, GameMode, SaveData, TrackId } from './types';
import { CARS } from './types';

export function computeSpeedSensitiveSteer(
  steerInput: number,
  speedMs: number,
  maxSpeedMs: number,
  baseSteerSpeed: number,
  isDrifting: boolean
): number {
  const speedRatio = Math.min(1, Math.abs(speedMs) / Math.max(1, maxSpeedMs));
  // Low-speed maneuverability floor + high-speed stability taper
  const lowSpeedRamp = Math.min(1, Math.abs(speedMs) / 4.5);
  const highSpeedFactor = 1.0 - speedRatio * 0.48;
  const driftBonus = isDrifting ? 1.24 : 1.0;
  return steerInput * baseSteerSpeed * lowSpeedRamp * highSpeedFactor * driftBonus;
}

export function updateNitroMeter(
  currentNitro: number,
  dt: number,
  isNitroPressed: boolean,
  isDrifting: boolean,
  speedMs: number,
  isCleanDriving: boolean
): { nitro: number; active: boolean } {
  const canUse = isNitroPressed && currentNitro > 1.5 && speedMs > 6;
  if (canUse) {
    const drained = Math.max(0, currentNitro - dt * 26);
    return { nitro: drained, active: drained > 0 };
  }

  let gain = 0;
  if (isDrifting && speedMs > 12) {
    gain += dt * 16; // Drifting fills nitro quickly
  } else if (isCleanDriving && speedMs > 25) {
    gain += dt * 4.5; // Clean high-speed driving fills nitro steadily
  }
  return {
    nitro: Math.min(100, currentNitro + gain),
    active: false,
  };
}

export function computeRubberBandFactor(
  aiTotalProgress: number,
  playerTotalProgress: number,
  difficulty: AIDifficulty
): number {
  const diff = playerTotalProgress - aiTotalProgress; // >0 means AI is behind player
  const baseSpeedByDiff: Record<AIDifficulty, number> = {
    easy: 0.84,
    medium: 0.94,
    hard: 1.03,
  };
  const base = baseSpeedByDiff[difficulty];
  // Rubber-band clamp: boost if behind, gently ease if far ahead
  const rubber = Math.max(-0.08, Math.min(0.14, diff * 0.65));
  return Math.max(0.74, Math.min(1.16, base + rubber));
}

export function computeCoinReward(
  mode: GameMode,
  position: number,
  totalRacers: number,
  isNewBestLap: boolean
): number {
  if (mode === 'timetrial') {
    return 75 + (isNewBestLap ? 100 : 0);
  }
  const placementRewards = [320, 210, 140, 95, 65, 45];
  const idx = Math.max(0, Math.min(totalRacers - 1, position - 1));
  return (placementRewards[idx] ?? 45) + (isNewBestLap ? 50 : 0);
}

export function tryPurchaseOrSelectCar(
  save: SaveData,
  carId: CarId
): { save: SaveData; status: 'selected' | 'unlocked' | 'insufficient_coins' } {
  if (save.unlockedCars.includes(carId)) {
    return {
      save: { ...save, selectedCar: carId },
      status: 'selected',
    };
  }
  const car = CARS.find((c) => c.id === carId);
  if (!car || save.coins < car.price) {
    return { save, status: 'insufficient_coins' };
  }
  return {
    save: {
      ...save,
      coins: save.coins - car.price,
      unlockedCars: [...save.unlockedCars, carId],
      selectedCar: carId,
    },
    status: 'unlocked',
  };
}

export function formatLapTimeMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) {
    return '--:--.--';
  }
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function getNextTrackId(current: TrackId): TrackId {
  const order: TrackId[] = ['city_night', 'desert_highway', 'mountain_pass'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}
