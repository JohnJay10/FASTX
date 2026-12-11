export type GameMode = 'circuit' | 'timetrial';
export type TrackId = 'city_night' | 'desert_highway' | 'mountain_pass';
export type CarId = 'apex_v8' | 'phantom_gt' | 'titan_evo' | 'volt_hyper';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type QualityLevel = 'low' | 'medium' | 'high';
export type CameraMode = 'chase' | 'hood' | 'far';
export type TouchControlStyle = 'buttons' | 'slider';
export type LanguageCode = 'en' | 'es' | 'fr';

export type ScreenState =
  | 'loading'
  | 'title'
  | 'mode'
  | 'track'
  | 'garage'
  | 'settings'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'results';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CarStats {
  topSpeedKmh: number;
  acceleration: number; // 1..100 rating
  handling: number; // 1..100 rating
  braking: number; // 1..100 rating
  weightKg: number;
}

export interface CarDefinition {
  id: CarId;
  name: string;
  tagline: string;
  price: number;
  defaultColor: string;
  stats: CarStats;
  // Tuned physics multipliers
  maxSpeedMs: number;
  engineForce: number;
  steerSpeed: number;
  brakeForce: number;
  mass: number;
  driftGrip: number;
  bodyStyle: 'coupe' | 'wedge' | 'muscle' | 'hyper';
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
  metallic: number;
  roughness: number;
}

export interface TrackDefinition {
  id: TrackId;
  name: string;
  location: string;
  description: string;
  laps: number;
  roadWidth: number;
  accentHex: string;
  skyTopHex: string;
  skyHorizonHex: string;
  fogHex: string;
  fogDensity: number;
  difficultyLabel: string;
  controlPoints: Vec3[];
}

export interface TrackSample {
  index: number;
  t: number; // 0..1 normalized progress
  distance: number;
  pos: Vec3;
  tangent: Vec3;
  right: Vec3;
  up: Vec3;
  width: number;
}

export interface GhostSample {
  t: number; // elapsed seconds in lap
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface GameSettings {
  quality: QualityLevel;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  touchStyle: TouchControlStyle;
  defaultCamera: CameraMode;
  tiltSteering: boolean;
  language: LanguageCode;
  difficulty: AIDifficulty;
}

export interface SaveData {
  coins: number;
  unlockedCars: CarId[];
  selectedCar: CarId;
  selectedColors: Record<CarId, string>;
  bestLapMs: Partial<Record<TrackId, number>>;
  bestGhost: Partial<Record<TrackId, GhostSample[]>>;
  settings: GameSettings;
}

export interface RacerHudInfo {
  id: string;
  name: string;
  isPlayer: boolean;
  color: string;
  position: number;
  lap: number;
  progress: number;
  totalProgress: number;
  x: number;
  z: number;
  finished: boolean;
  finishTimeMs: number;
}

export interface HudSnapshot {
  speedKmh: number;
  rpmRatio: number; // 0..1
  gear: number;
  nitro: number; // 0..100
  isNitroActive: boolean;
  isDrifting: boolean;
  isWrongWay: boolean;
  isResetting: boolean;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  currentLapMs: number;
  bestLapMs: number | null;
  totalRaceMs: number;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  cameraMode: CameraMode;
  racers: RacerHudInfo[];
  inputDevice: 'keyboard' | 'touch' | 'gamepad';
}

export interface RaceResultSummary {
  mode: GameMode;
  trackId: TrackId;
  position: number;
  totalRacers: number;
  totalTimeMs: number;
  bestLapMs: number | null;
  isNewBestLap: boolean;
  coinsEarned: number;
  standings: {
    name: string;
    isPlayer: boolean;
    position: number;
    timeMs: number;
    color: string;
  }[];
}

export const CAR_COLORS: ColorSwatch[] = [
  { id: 'crimson', name: 'Crimson Volt', hex: '#ef4444', metallic: 0.65, roughness: 0.22 },
  { id: 'cyan', name: 'Electric Cyan', hex: '#06b6d4', metallic: 0.72, roughness: 0.18 },
  { id: 'amber', name: 'Solar Amber', hex: '#f59e0b', metallic: 0.68, roughness: 0.2 },
  { id: 'silver', name: 'Titanium Silver', hex: '#cbd5e1', metallic: 0.88, roughness: 0.16 },
  { id: 'cobalt', name: 'Cobalt Pulse', hex: '#3b82f6', metallic: 0.7, roughness: 0.2 },
  { id: 'lime', name: 'Acid Lime', hex: '#84cc16', metallic: 0.55, roughness: 0.25 },
  { id: 'obsidian', name: 'Stealth Matte', hex: '#1e293b', metallic: 0.25, roughness: 0.62 },
  { id: 'magenta', name: 'Neon Magenta', hex: '#ec4899', metallic: 0.65, roughness: 0.22 },
];

export const CARS: CarDefinition[] = [
  {
    id: 'apex_v8',
    name: 'Apex V8',
    tagline: 'Balanced street-track GT with razor-sharp corner balance',
    price: 0,
    defaultColor: '#06b6d4',
    stats: {
      topSpeedKmh: 245,
      acceleration: 74,
      handling: 82,
      braking: 80,
      weightKg: 1320,
    },
    maxSpeedMs: 68, // ~245 km/h
    engineForce: 29,
    steerSpeed: 2.65,
    brakeForce: 42,
    mass: 1320,
    driftGrip: 0.86,
    bodyStyle: 'coupe',
  },
  {
    id: 'phantom_gt',
    name: 'Phantom GT',
    tagline: 'Low-drag wedge supercar built for long straightaways',
    price: 450,
    defaultColor: '#ef4444',
    stats: {
      topSpeedKmh: 272,
      acceleration: 80,
      handling: 76,
      braking: 78,
      weightKg: 1240,
    },
    maxSpeedMs: 75.5,
    engineForce: 32,
    steerSpeed: 2.5,
    brakeForce: 41,
    mass: 1240,
    driftGrip: 0.83,
    bodyStyle: 'wedge',
  },
  {
    id: 'titan_evo',
    name: 'Titan Evo',
    tagline: 'Wide-body AWD powerhouse with ferocious corner exit grip',
    price: 800,
    defaultColor: '#f59e0b',
    stats: {
      topSpeedKmh: 258,
      acceleration: 88,
      handling: 86,
      braking: 88,
      weightKg: 1480,
    },
    maxSpeedMs: 71.5,
    engineForce: 35,
    steerSpeed: 2.8,
    brakeForce: 48,
    mass: 1480,
    driftGrip: 0.9,
    bodyStyle: 'muscle',
  },
  {
    id: 'volt_hyper',
    name: 'Volt Hyper',
    tagline: 'Quad-motor prototype hypercar with instantaneous torque',
    price: 1400,
    defaultColor: '#ec4899',
    stats: {
      topSpeedKmh: 295,
      acceleration: 95,
      handling: 92,
      braking: 92,
      weightKg: 1180,
    },
    maxSpeedMs: 82,
    engineForce: 39,
    steerSpeed: 2.95,
    brakeForce: 52,
    mass: 1180,
    driftGrip: 0.92,
    bodyStyle: 'hyper',
  },
];

export const TRACKS: TrackDefinition[] = [
  {
    id: 'city_night',
    name: 'Neon District',
    location: 'Metro Loop · City Night',
    description: 'Rain-slicked downtown avenues framed by neon towers and rapid chicanes.',
    laps: 3,
    roadWidth: 16,
    accentHex: '#06b6d4',
    skyTopHex: '#050814',
    skyHorizonHex: '#111b33',
    fogHex: '#0c1324',
    fogDensity: 0.0028,
    difficultyLabel: 'Technical',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -115 },
      { x: 55, y: 0, z: -185 },
      { x: 155, y: 0, z: -175 },
      { x: 215, y: 0, z: -95 },
      { x: 185, y: 0, z: -10 },
      { x: 115, y: 0, z: 30 },
      { x: 155, y: 0, z: 110 },
      { x: 115, y: 0, z: 185 },
      { x: 20, y: 0, z: 170 },
      { x: -35, y: 0, z: 105 },
      { x: -10, y: 0, z: 50 },
    ],
  },
  {
    id: 'desert_highway',
    name: 'Suncrest Canyon',
    location: 'Red Mesa · Desert Highway',
    description: 'High-speed sunset sweepers cutting across sandstone canyons and open dunes.',
    laps: 3,
    roadWidth: 17,
    accentHex: '#f59e0b',
    skyTopHex: '#251734',
    skyHorizonHex: '#d97736',
    fogHex: '#b35c37',
    fogDensity: 0.0022,
    difficultyLabel: 'High Speed',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -145 },
      { x: 85, y: 1.5, z: -230 },
      { x: 210, y: 2.5, z: -200 },
      { x: 260, y: 0.5, z: -75 },
      { x: 205, y: 0, z: 45 },
      { x: 250, y: 1.5, z: 155 },
      { x: 160, y: 2, z: 235 },
      { x: 45, y: 0.5, z: 205 },
      { x: -45, y: 0, z: 120 },
    ],
  },
  {
    id: 'mountain_pass',
    name: 'Mistral Peak',
    location: 'Alpine Ridge · Mountain Pass',
    description: 'Fog-shrouded elevation climbs and tight switchbacks above pine valleys.',
    laps: 3,
    roadWidth: 15,
    accentHex: '#38bdf8',
    skyTopHex: '#182436',
    skyHorizonHex: '#51677d',
    fogHex: '#43576b',
    fogDensity: 0.0042,
    difficultyLabel: 'Challenging',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 1.5, z: -110 },
      { x: 65, y: 6, z: -185 },
      { x: 165, y: 11, z: -155 },
      { x: 135, y: 12, z: -65 },
      { x: 225, y: 9, z: -10 },
      { x: 235, y: 5, z: 95 },
      { x: 145, y: 3, z: 155 },
      { x: 75, y: 5, z: 95 },
      { x: 25, y: 3, z: 165 },
      { x: -45, y: 1, z: 115 },
    ],
  },
];

export const AI_RACER_PROFILES = [
  { name: 'K. Vance', color: '#ef4444' },
  { name: 'S. Takahashi', color: '#f59e0b' },
  { name: 'M. Rossi', color: '#84cc16' },
  { name: 'E. Lindqvist', color: '#3b82f6' },
  { name: 'D. Mercer', color: '#ec4899' },
];
