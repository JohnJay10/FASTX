import type { LanguageCode } from './types';

export interface UIStrings {
  playNow: string;
  circuitRace: string;
  timeTrial: string;
  garage: string;
  settings: string;
  back: string;
  continueBtn: string;
  startRace: string;
  selectMode: string;
  selectTrack: string;
  selectCar: string;
  unlockFor: string;
  equipped: string;
  select: string;
  notEnoughCoins: string;
  difficulty: string;
  easy: string;
  medium: string;
  hard: string;
  lap: string;
  pos: string;
  best: string;
  nitro: string;
  wrongWay: string;
  resetting: string;
  paused: string;
  resume: string;
  restart: string;
  quitToMenu: string;
  raceComplete: string;
  retry: string;
  nextTrack: string;
  mainMenu: string;
  coinsEarned: string;
  newBestLap: string;
  quality: string;
  masterVol: string;
  musicVol: string;
  sfxVol: string;
  touchLayout: string;
  buttons: string;
  slider: string;
  defaultCamera: string;
  tiltSteering: string;
  language: string;
  resetProgress: string;
  resetConfirm: string;
  topSpeed: string;
  acceleration: string;
  handling: string;
  braking: string;
}

const EN: UIStrings = {
  playNow: 'Play Race',
  circuitRace: 'Circuit Race',
  timeTrial: 'Time Trial',
  garage: 'Garage',
  settings: 'Settings',
  back: 'Back',
  continueBtn: 'Continue',
  startRace: 'Start Race',
  selectMode: 'Select Mode',
  selectTrack: 'Select Track',
  selectCar: 'Select Car',
  unlockFor: 'Unlock',
  equipped: 'Equipped',
  select: 'Select',
  notEnoughCoins: 'Need more coins',
  difficulty: 'AI Difficulty',
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  lap: 'Lap',
  pos: 'Pos',
  best: 'Best',
  nitro: 'Nitro',
  wrongWay: 'Wrong Way',
  resetting: 'Recovering Vehicle...',
  paused: 'Race Paused',
  resume: 'Resume',
  restart: 'Restart',
  quitToMenu: 'Main Menu',
  raceComplete: 'Finish',
  retry: 'Retry',
  nextTrack: 'Next Track',
  mainMenu: 'Main Menu',
  coinsEarned: 'Coins Earned',
  newBestLap: 'New Track Record',
  quality: 'Graphics Quality',
  masterVol: 'Master Volume',
  musicVol: 'Music Volume',
  sfxVol: 'SFX Volume',
  touchLayout: 'Touch Steering',
  buttons: 'Buttons',
  slider: 'Virtual Slider',
  defaultCamera: 'Default Camera',
  tiltSteering: 'Tilt Steering (Gyro)',
  language: 'Language',
  resetProgress: 'Reset Progress',
  resetConfirm: 'Confirm Reset',
  topSpeed: 'Top Speed',
  acceleration: 'Acceleration',
  handling: 'Handling',
  braking: 'Braking',
};

const ES: UIStrings = {
  ...EN,
  playNow: 'Jugar Carrera',
  circuitRace: 'Circuito',
  timeTrial: 'Contrarreloj',
  garage: 'Garaje',
  settings: 'Ajustes',
  back: 'Volver',
  continueBtn: 'Continuar',
  startRace: 'Iniciar Carrera',
  selectMode: 'Elegir Modo',
  selectTrack: 'Elegir Circuito',
  selectCar: 'Elegir Coche',
  unlockFor: 'Desbloquear',
  equipped: 'Equipado',
  select: 'Elegir',
  notEnoughCoins: 'Faltan monedas',
  difficulty: 'Dificultad IA',
  easy: 'Fácil',
  medium: 'Medio',
  hard: 'Difícil',
  lap: 'Vuelta',
  pos: 'Pos',
  best: 'Mejor',
  wrongWay: 'Dirección Contraria',
  resetting: 'Recuperando Vehículo...',
  paused: 'En Pausa',
  resume: 'Reanudar',
  restart: 'Reiniciar',
  quitToMenu: 'Menú Principal',
  raceComplete: 'Meta',
  retry: 'Reintentar',
  nextTrack: 'Siguiente Pista',
  mainMenu: 'Menú Principal',
  coinsEarned: 'Monedas Ganadas',
  newBestLap: 'Nuevo Récord',
  quality: 'Calidad Gráfica',
  masterVol: 'Volumen Maestro',
  musicVol: 'Música',
  sfxVol: 'Efectos',
  touchLayout: 'Control Táctil',
  buttons: 'Botones',
  slider: 'Deslizador',
  defaultCamera: 'Cámara Predeterminada',
  tiltSteering: 'Giroscopio',
  language: 'Idioma',
  resetProgress: 'Reiniciar Progreso',
  resetConfirm: 'Confirmar Reinicio',
  topSpeed: 'Velocidad Máx',
  acceleration: 'Aceleración',
  handling: 'Manejo',
  braking: 'Frenado',
};

const FR: UIStrings = {
  ...EN,
  playNow: 'Lancer Course',
  circuitRace: 'Course Circuit',
  timeTrial: 'Contre-la-Montre',
  garage: 'Garage',
  settings: 'Paramètres',
  back: 'Retour',
  continueBtn: 'Continuer',
  startRace: 'Démarrer',
  selectMode: 'Mode de Jeu',
  selectTrack: 'Choisir Circuit',
  selectCar: 'Choisir Voiture',
  unlockFor: 'Débloquer',
  equipped: 'Équipée',
  select: 'Choisir',
  notEnoughCoins: 'Pièces insuffisantes',
  difficulty: 'Difficulté IA',
  easy: 'Facile',
  medium: 'Moyen',
  hard: 'Difficile',
  lap: 'Tour',
  pos: 'Pos',
  best: 'Record',
  wrongWay: 'Sens Inverse',
  resetting: 'Récupération...',
  paused: 'Pause',
  resume: 'Reprendre',
  restart: 'Recommencer',
  quitToMenu: 'Menu Principal',
  raceComplete: 'Arrivée',
  retry: 'Réessayer',
  nextTrack: 'Circuit Suivant',
  mainMenu: 'Menu Principal',
  coinsEarned: 'Pièces Gagnées',
  newBestLap: 'Nouveau Record',
  quality: 'Qualité Graphique',
  masterVol: 'Volume Principal',
  musicVol: 'Musique',
  sfxVol: 'Effets Sonores',
  touchLayout: 'Direction Tactile',
  buttons: 'Boutons',
  slider: 'Curseur',
  defaultCamera: 'Caméra par Défaut',
  tiltSteering: 'Gyroscope',
  language: 'Langue',
  resetProgress: 'Réinitialiser',
  resetConfirm: 'Confirmer',
  topSpeed: 'Vitesse Max',
  acceleration: 'Accélération',
  handling: 'Tenue de Route',
  braking: 'Freinage',
};

const DICTIONARIES: Record<LanguageCode, UIStrings> = {
  en: EN,
  es: ES,
  fr: FR,
};

export function getStrings(lang: LanguageCode): UIStrings {
  return DICTIONARIES[lang] ?? EN;
}
