import type { GameSettings, QualityLevel, SaveData } from './types';

const STORAGE_KEY = 'fastx_save_v1';

export function detectDefaultQuality(): QualityLevel {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'medium';
  }
  const isMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    window.innerWidth < 768;
  if (isMobile) return 'low';
  const cores = navigator.hardwareConcurrency ?? 4;
  if (cores >= 8) return 'high';
  return 'medium';
}

export function createDefaultSettings(): GameSettings {
  return {
    quality: detectDefaultQuality(),
    masterVolume: 0.75,
    musicVolume: 0.45,
    sfxVolume: 0.85,
    touchStyle: 'buttons',
    defaultCamera: 'chase',
    tiltSteering: false,
    language: 'en',
    difficulty: 'medium',
  };
}

export function createDefaultSave(): SaveData {
  return {
    coins: 250,
    unlockedCars: ['apex_v8'],
    selectedCar: 'apex_v8',
    selectedColors: {
      apex_v8: '#06b6d4',
      phantom_gt: '#ef4444',
      titan_evo: '#f59e0b',
      volt_hyper: '#ec4899',
    },
    bestLapMs: {},
    bestGhost: {},
    settings: createDefaultSettings(),
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...fallback,
      ...parsed,
      unlockedCars:
        Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
          ? parsed.unlockedCars
          : fallback.unlockedCars,
      selectedColors: {
        ...fallback.selectedColors,
        ...(parsed.selectedColors ?? {}),
      },
      bestLapMs: {
        ...(parsed.bestLapMs ?? {}),
      },
      bestGhost: {
        ...(parsed.bestGhost ?? {}),
      },
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted/incognito contexts
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  persistSaveData(fresh);
  return fresh;
}
