import * as THREE from 'three';
import {
  AI_RACER_PROFILES,
  CAR_COLORS,
  CARS,
  TRACKS,
  type CameraMode,
  type CarId,
  type GameMode,
  type GameSettings,
  type GhostSample,
  type HudSnapshot,
  type RaceResultSummary,
  type SaveData,
  type ScreenState,
  type TrackId,
} from './types';
import { buildTrackSamples, type BuiltTrackData } from './trackMath';
import { computeCoinReward, getNextTrackId, tryPurchaseOrSelectCar } from './carPhysicsLogic';
import { loadSaveData, persistSaveData, resetSaveData } from './save';
import { createTrackTextures, type ProceduralTextureSet } from './textures';
import { buildCarModel, type CarRig } from './carModel';
import { buildTrackScene, type BuiltTrackScene } from './trackBuilder';
import { RacePhysicsWorld, type VehicleState } from './physics';
import { computeAIControl } from './ai';
import { ParticlePoolSystem } from './particles';
import { SoundEngine } from './audio';
import { InputManager } from './input';
import { RaceRenderer } from './renderer';

export interface EngineCallbacks {
  onScreenChange: (screen: ScreenState) => void;
  onSaveChange: (save: SaveData) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onMinimapPathChange: (points: { x: number; y: number }[], trackId: TrackId) => void;
  onResultsReady: (summary: RaceResultSummary) => void;
  onLoadProgress: (progress: number, label: string) => void;
  onContextLostChange: (lost: boolean) => void;
}

export class GameEngine {
  private callbacks: EngineCallbacks;
  private save: SaveData;
  private sound = new SoundEngine();
  private input: InputManager;
  private raceRenderer: RaceRenderer;
  private container: HTMLElement;

  private screen: ScreenState = 'loading';
  private selectedMode: GameMode = 'circuit';
  private selectedTrackId: TrackId = 'city_night';
  private cameraMode: CameraMode = 'chase';

  private textures: ProceduralTextureSet | null = null;
  private trackData: BuiltTrackData | null = null;
  private trackScene: BuiltTrackScene | null = null;
  private physics: RacePhysicsWorld | null = null;
  private particles: ParticlePoolSystem | null = null;
  private carRigs = new Map<string, CarRig>();
  private ghostRig: CarRig | null = null;
  private currentGhostSamples: GhostSample[] = [];
  private bestGhostSamples: GhostSample[] = [];
  private ghostRecordTimer = 0;

  private showcaseCarRig: CarRig | null = null;

  private frameId = 0;
  private lastTime = 0;
  private countdownTimer = 0;
  private prevCountdownInt = 4;
  private raceElapsedMs = 0;
  private hudEmitAccum = 0;
  private nitroWasPressed = false;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.save = loadSaveData();
    this.cameraMode = this.save.settings.defaultCamera;
    this.sound.updateSettings(this.save.settings);

    this.raceRenderer = new RaceRenderer(container, this.save.settings.quality, (lost) => {
      this.callbacks.onContextLostChange(lost);
    });

    this.input = new InputManager({
      onPause: () => {
        if (this.screen === 'playing' || this.screen === 'countdown') {
          this.pauseRace();
        } else if (this.screen === 'paused') {
          this.resumeRace();
        }
      },
      onCamera: () => {
        if (this.screen === 'playing' || this.screen === 'countdown') {
          this.cycleCamera();
        }
      },
      onReset: () => {
        if (this.screen === 'playing') {
          this.resetPlayerCar();
        }
      },
    });
    this.input.setTiltEnabled(this.save.settings.tiltSteering);

    this.resizeObserver = new ResizeObserver(() => {
      this.raceRenderer.resize(container.clientWidth, container.clientHeight);
    });
    this.resizeObserver.observe(container);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

    this.callbacks.onSaveChange(this.save);
    void this.bootAsync();
  }

  private handleVisibilityChange = (): void => {
    this.input.clearAllInputs();
    // Auto-pause if browser tab / mobile app is hidden mid-race
    if (document.hidden && (this.screen === 'playing' || this.screen === 'countdown')) {
      this.pauseRace();
    }
  };

  private async bootAsync(): Promise<void> {
    this.callbacks.onLoadProgress(20, 'Generating track geometry...');
    await new Promise((r) => setTimeout(r, 30));

    this.callbacks.onLoadProgress(55, 'Synthesizing PBR surfaces...');
    this.loadTrackEnvironment(this.selectedTrackId, true);
    await new Promise((r) => setTimeout(r, 30));

    this.callbacks.onLoadProgress(88, 'Compiling shaders...');
    this.raceRenderer.prewarm();
    this.callbacks.onLoadProgress(100, 'Ready');
    await new Promise((r) => setTimeout(r, 40));

    if (this.disposed) return;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startRace('circuit', 'city_night');
    } else {
      this.setScreen('title');
    }

    // Render first frame synchronously so title/autostart is visible on frame 0
    this.updateFrame(0.016);
    this.raceRenderer.render();
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private setScreen(next: ScreenState): void {
    this.screen = next;
    if (typeof document !== 'undefined') {
      const bodyState =
        next === 'countdown' || next === 'playing'
          ? 'playing'
          : next === 'paused'
            ? 'paused'
            : next === 'results'
              ? 'gameover'
              : 'title';
      document.body.dataset.state = bodyState;
      document.body.dataset.screen = next;
    }
    this.callbacks.onScreenChange(next);
  }

  public getSave(): SaveData {
    return this.save;
  }

  public getInput(): InputManager {
    return this.input;
  }

  public getSelectedMode(): GameMode {
    return this.selectedMode;
  }

  public getSelectedTrack(): TrackId {
    return this.selectedTrackId;
  }

  public navigateTo(screen: ScreenState): void {
    this.sound.playClick();
    if (screen === 'garage' || screen === 'title' || screen === 'mode' || screen === 'track') {
      if (!this.showcaseCarRig) {
        this.loadTrackEnvironment(this.selectedTrackId, true);
      } else {
        const p = this.showcaseCarRig.root.position;
        this.raceRenderer.snapShowcaseCamera(p.x, p.y, p.z, screen === 'garage');
      }
    }
    this.setScreen(screen);
  }

  public setMode(mode: GameMode): void {
    this.sound.playClick();
    this.selectedMode = mode;
  }

  public setTrack(trackId: TrackId): void {
    this.sound.playClick();
    if (this.selectedTrackId !== trackId) {
      this.selectedTrackId = trackId;
      this.loadTrackEnvironment(trackId, true);
    }
  }

  public selectOrBuyCar(carId: CarId): 'selected' | 'unlocked' | 'insufficient_coins' {
    this.sound.playClick();
    const res = tryPurchaseOrSelectCar(this.save, carId);
    if (res.status !== 'insufficient_coins') {
      this.save = res.save;
      persistSaveData(this.save);
      this.callbacks.onSaveChange(this.save);
      this.rebuildShowcaseCar();
    }
    return res.status;
  }

  public setCarColor(carId: CarId, hex: string): void {
    this.sound.playClick();
    this.save = {
      ...this.save,
      selectedColors: {
        ...this.save.selectedColors,
        [carId]: hex,
      },
    };
    persistSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
    const swatch = CAR_COLORS.find((c) => c.hex === hex);
    this.showcaseCarRig?.setBodyColor(hex, swatch?.metallic ?? 0.68, swatch?.roughness ?? 0.2);
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.save = {
      ...this.save,
      settings: {
        ...this.save.settings,
        ...partial,
      },
    };
    persistSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
    this.sound.updateSettings(this.save.settings);
    this.raceRenderer.setQuality(this.save.settings.quality);
    this.input.setTiltEnabled(this.save.settings.tiltSteering);
    if (partial.defaultCamera) {
      this.cameraMode = partial.defaultCamera;
    }
  }

  public resetProgress(): void {
    this.sound.playClick();
    this.save = resetSaveData();
    persistSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
    this.sound.updateSettings(this.save.settings);
    this.raceRenderer.setQuality(this.save.settings.quality);
    this.rebuildShowcaseCar();
  }

  private clearWorldEntities(): void {
    for (const rig of this.carRigs.values()) {
      this.raceRenderer.scene.remove(rig.root);
      rig.dispose();
    }
    this.carRigs.clear();

    if (this.ghostRig) {
      this.raceRenderer.scene.remove(this.ghostRig.root);
      this.ghostRig.dispose();
      this.ghostRig = null;
    }

    if (this.showcaseCarRig) {
      this.raceRenderer.scene.remove(this.showcaseCarRig.root);
      this.showcaseCarRig.dispose();
      this.showcaseCarRig = null;
    }

    if (this.particles) {
      this.raceRenderer.scene.remove(this.particles.group);
      this.particles.dispose();
      this.particles = null;
    }

    if (this.trackScene) {
      this.raceRenderer.scene.remove(this.trackScene.group);
      this.trackScene.dispose();
      this.trackScene = null;
    }

    if (this.textures) {
      this.textures.dispose();
      this.textures = null;
    }

    this.physics?.dispose();
    this.physics = null;
  }

  private loadTrackEnvironment(trackId: TrackId, forShowcase: boolean): void {
    this.clearWorldEntities();

    const track = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
    this.trackData = buildTrackSamples(track, 320);
    this.callbacks.onMinimapPathChange(this.trackData.minimapPoints, track.id);

    const maxAniso = this.raceRenderer.renderer.capabilities.getMaxAnisotropy();
    this.textures = createTrackTextures(track.id, maxAniso);
    this.raceRenderer.configureTrackAtmosphere(track, this.textures.skyMap);

    this.physics = new RacePhysicsWorld();
    this.trackScene = buildTrackScene(
      track,
      this.trackData,
      this.textures,
      this.physics.world,
      this.physics.wallMaterial
    );
    this.raceRenderer.scene.add(this.trackScene.group);

    this.particles = new ParticlePoolSystem(this.textures.particleMap, this.textures.skidMap);
    this.raceRenderer.scene.add(this.particles.group);

    if (forShowcase) {
      this.rebuildShowcaseCar();
    }
  }

  private rebuildShowcaseCar(): void {
    if (!this.trackData || !this.textures) return;
    if (this.showcaseCarRig) {
      this.raceRenderer.scene.remove(this.showcaseCarRig.root);
      this.showcaseCarRig.dispose();
      this.showcaseCarRig = null;
    }
    const carDef = CARS.find((c) => c.id === this.save.selectedCar) ?? CARS[0];
    const color = this.save.selectedColors[carDef.id] ?? carDef.defaultColor;
    const swatch = CAR_COLORS.find((s) => s.hex === color);
    this.showcaseCarRig = buildCarModel(carDef, color, this.textures.contactShadowMap);
    if (swatch) {
      this.showcaseCarRig.setBodyColor(swatch.hex, swatch.metallic, swatch.roughness);
    }

    const s0 = this.trackData.samples[0];
    const yaw = Math.atan2(s0.tangent.x, s0.tangent.z);
    this.showcaseCarRig.root.position.set(s0.pos.x, s0.pos.y + 0.04, s0.pos.z);
    this.showcaseCarRig.root.rotation.y = yaw + Math.PI;
    this.raceRenderer.scene.add(this.showcaseCarRig.root);
    this.raceRenderer.snapShowcaseCamera(s0.pos.x, s0.pos.y + 0.04, s0.pos.z, this.screen === 'garage');
  }

  public startRace(mode?: GameMode, trackId?: TrackId): void {
    this.sound.unlock();
    this.sound.playClick();
    if (mode) this.selectedMode = mode;
    if (trackId) this.selectedTrackId = trackId;

    this.input.clearAllInputs();
    this.loadTrackEnvironment(this.selectedTrackId, false);

    if (!this.trackData || !this.textures || !this.physics) return;
    const track = TRACKS.find((t) => t.id === this.selectedTrackId) ?? TRACKS[0];
    const samples = this.trackData.samples;

    const playerCar = CARS.find((c) => c.id === this.save.selectedCar) ?? CARS[0];
    const playerColor = this.save.selectedColors[playerCar.id] ?? playerCar.defaultColor;
    const swatch = CAR_COLORS.find((s) => s.hex === playerColor);

    const gridSlots = [
      { lat: -3.2, back: 24 },
      { lat: 3.2, back: 20 },
      { lat: -3.2, back: 16 },
      { lat: 3.2, back: 12 },
      { lat: -3.2, back: 8 },
      { lat: 3.2, back: 4 },
    ];

    if (this.selectedMode === 'circuit') {
      // Spawn 5 AI racers ahead on the starting grid
      for (let i = 0; i < 5; i++) {
        const profile = AI_RACER_PROFILES[i];
        const aiCar = CARS[(i + 1) % CARS.length];
        const slot = gridSlots[5 - i];
        const vs = this.physics.addVehicle(
          `ai_${i}`,
          profile.name,
          false,
          profile.color,
          aiCar,
          samples[0],
          slot.lat,
          slot.back
        );
        const rig = buildCarModel(aiCar, profile.color, this.textures.contactShadowMap, {
          castShadow: false,
        });
        this.carRigs.set(vs.id, rig);
        this.raceRenderer.scene.add(rig.root);
      }
    }

    // Spawn player car
    const playerSlot = this.selectedMode === 'circuit' ? gridSlots[0] : { lat: 0, back: 8 };
    const playerVs = this.physics.addVehicle(
      'player',
      'You',
      true,
      playerColor,
      playerCar,
      samples[0],
      playerSlot.lat,
      playerSlot.back
    );
    const playerRig = buildCarModel(playerCar, playerColor, this.textures.contactShadowMap);
    if (swatch) {
      playerRig.setBodyColor(swatch.hex, swatch.metallic, swatch.roughness);
    }
    this.carRigs.set(playerVs.id, playerRig);
    this.raceRenderer.scene.add(playerRig.root);

    // Setup Ghost Car in Time Trial if a best lap ghost exists
    this.currentGhostSamples = [];
    this.ghostRecordTimer = 0;
    this.bestGhostSamples = this.save.bestGhost[this.selectedTrackId] ?? [];
    if (this.selectedMode === 'timetrial' && this.bestGhostSamples.length > 5) {
      this.ghostRig = buildCarModel(playerCar, '#22d3ee', undefined, { isGhost: true });
      this.raceRenderer.scene.add(this.ghostRig.root);
    }

    // Register collision sparks & audio
    this.physics.registerCollisionHandler((ev) => {
      this.particles?.spawnSparks(ev.x, ev.y, ev.z, 12);
      if (ev.involvesPlayer) {
        this.sound.playCollision(ev.intensity);
        this.raceRenderer.addImpactTrauma(ev.intensity * 0.75);
      }
    });

    this.cameraMode = this.save.settings.defaultCamera;
    this.raceRenderer.snapCameraToPlayer(
      playerVs.body.position.x,
      playerVs.body.position.y,
      playerVs.body.position.z,
      playerVs.yaw,
      this.cameraMode
    );

    this.raceElapsedMs = 0;
    this.countdownTimer = 3.0;
    this.prevCountdownInt = 4;
    this.sound.setDrivingActive(true);
    this.sound.setPaused(false);
    this.setScreen('countdown');
    this.emitHudSnapshot(track.laps);
  }

  public pauseRace(): void {
    if (this.screen !== 'playing' && this.screen !== 'countdown') return;
    this.sound.playClick();
    this.sound.setPaused(true);
    this.input.clearAllInputs();
    this.setScreen('paused');
  }

  public resumeRace(): void {
    if (this.screen !== 'paused') return;
    this.sound.playClick();
    this.sound.setPaused(false);
    this.lastTime = performance.now();
    this.setScreen(this.countdownTimer > 0 ? 'countdown' : 'playing');
  }

  public quitToTitle(): void {
    this.sound.playClick();
    this.sound.setDrivingActive(false);
    this.input.clearAllInputs();
    this.loadTrackEnvironment(this.selectedTrackId, true);
    this.setScreen('title');
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'hood', 'far'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.sound.playClick();
  }

  public resetPlayerCar(): void {
    if (!this.physics || !this.trackData) return;
    const player = this.physics.vehicles.find((v) => v.isPlayer);
    if (player) {
      this.physics.resetVehicleToTrack(player, this.trackData.samples);
      this.sound.playClick();
    }
  }

  public startNextTrack(): void {
    const next = getNextTrackId(this.selectedTrackId);
    this.startRace(this.selectedMode, next);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.raceRenderer.isSoftwareGl) {
      const gl = this.raceRenderer.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            this.frameId = window.setTimeout(this.tick, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(this.tick, 80);
      }
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    const dt = this.raceRenderer.isSoftwareGl
      ? Math.min(0.35, rawDt)
      : Math.min(0.05, rawDt);
    this.lastTime = now;

    this.updateFrame(dt, Math.min(0.5, rawDt));
    this.raceRenderer.render();
    this.scheduleNextTick();
  };

  private updateFrame(dt: number, realDt = dt): void {
    const track = TRACKS.find((t) => t.id === this.selectedTrackId) ?? TRACKS[0];

    if (
      this.screen === 'title' ||
      this.screen === 'mode' ||
      this.screen === 'track' ||
      this.screen === 'garage' ||
      this.screen === 'settings' ||
      this.screen === 'results'
    ) {
      if (this.showcaseCarRig) {
        const p = this.showcaseCarRig.root.position;
        this.raceRenderer.updateShowcaseCamera(p.x, p.y, p.z, dt, this.screen === 'garage');
      } else if (this.physics) {
        const player = this.physics.vehicles.find((v) => v.isPlayer);
        if (player) {
          this.raceRenderer.updateShowcaseCamera(
            player.body.position.x,
            player.body.position.y,
            player.body.position.z,
            dt,
            false
          );
        }
      }
      this.particles?.update(dt);
      return;
    }

    if (this.screen === 'paused' || this.screen === 'loading') {
      return;
    }

    if (!this.physics || !this.trackData) return;

    const totalLaps = this.selectedMode === 'timetrial' ? 99 : track.laps;

    if (this.screen === 'countdown') {
      this.countdownTimer -= realDt;
      const countInt = Math.ceil(this.countdownTimer);
      if (countInt !== this.prevCountdownInt && countInt >= 1 && countInt <= 3) {
        this.prevCountdownInt = countInt;
        this.sound.playCountdownBeep(false);
      }
      if (this.countdownTimer <= 0) {
        this.sound.playCountdownBeep(true);
        this.setScreen('playing');
      }
      const player = this.physics.vehicles.find((v) => v.isPlayer);
      if (player) {
        this.syncVisualCars(dt);
        this.raceRenderer.updateRaceCamera(
          player.body.position.x,
          player.body.position.y,
          player.body.position.z,
          player.yaw,
          0,
          false,
          this.cameraMode,
          dt
        );
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHudSnapshot(totalLaps);
      }
      return;
    }

    // Active Playing state
    this.raceElapsedMs += dt * 1000;
    const playerCtrl = this.input.sampleControl();
    const player = this.physics.vehicles.find((v) => v.isPlayer) ?? null;

    if (playerCtrl.nitro && !this.nitroWasPressed && player && player.nitro > 4) {
      this.sound.playNitroTrigger();
    }
    this.nitroWasPressed = playerCtrl.nitro;

    this.physics.step(
      dt,
      this.trackData.samples,
      totalLaps,
      this.raceElapsedMs,
      (v) => {
        if (v.isPlayer) return playerCtrl;
        return computeAIControl(
          v,
          player,
          this.physics!.vehicles,
          this.trackData!.samples,
          this.save.settings.difficulty,
          dt
        );
      },
      (v, lapTimeMs, raceFinished) => {
        if (v.isPlayer) {
          this.handlePlayerLap(track.id, lapTimeMs, raceFinished);
        }
      }
    );

    // Record player ghost in Time Trial
    if (this.selectedMode === 'timetrial' && player) {
      this.ghostRecordTimer += dt;
      if (this.ghostRecordTimer >= 0.1) {
        this.ghostRecordTimer = 0;
        const lapSec = (this.raceElapsedMs - player.lapStartTimeMs) / 1000;
        this.currentGhostSamples.push({
          t: lapSec,
          x: Number(player.body.position.x.toFixed(2)),
          y: Number(player.body.position.y.toFixed(2)),
          z: Number(player.body.position.z.toFixed(2)),
          yaw: Number(player.yaw.toFixed(3)),
        });
      }
      this.updateGhostPlayback((this.raceElapsedMs - player.lapStartTimeMs) / 1000);
    }

    this.syncVisualCars(dt);
    this.emitVehicleParticles(dt, track.id);
    this.particles?.update(dt);

    if (player) {
      const speedRatio = Math.min(1, Math.abs(player.forwardSpeed) / player.carDef.maxSpeedMs);
      const gearRatio = (speedRatio * 5) % 1;
      const rpmRatio = Math.min(1, 0.18 + speedRatio * 0.45 + gearRatio * 0.37);
      this.sound.updateEngine(
        rpmRatio,
        playerCtrl.throttle,
        player.isDrifting ? 1 : 0,
        player.isNitroActive
      );

      this.raceRenderer.updateRaceCamera(
        player.body.position.x,
        player.body.position.y,
        player.body.position.z,
        player.yaw,
        player.forwardSpeed,
        player.isNitroActive,
        this.cameraMode,
        dt
      );
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot(totalLaps);
    }
  }

  private updateGhostPlayback(lapSec: number): void {
    if (!this.ghostRig || this.bestGhostSamples.length < 2) return;
    const samples = this.bestGhostSamples;
    const loopT = lapSec % samples[samples.length - 1].t;
    let idx = 0;
    while (idx < samples.length - 2 && samples[idx + 1].t < loopT) {
      idx++;
    }
    const a = samples[idx];
    const b = samples[idx + 1];
    const alpha = b.t > a.t ? (loopT - a.t) / (b.t - a.t) : 0;
    this.ghostRig.root.position.set(
      a.x + (b.x - a.x) * alpha,
      a.y + (b.y - a.y) * alpha - 0.5,
      a.z + (b.z - a.z) * alpha
    );
    this.ghostRig.root.rotation.y = a.yaw + (b.yaw - a.yaw) * alpha + Math.PI;
  }

  private syncVisualCars(dt: number): void {
    if (!this.physics) return;
    const nowSec = this.raceElapsedMs / 1000;
    for (const v of this.physics.vehicles) {
      const rig = this.carRigs.get(v.id);
      if (!rig) continue;
      rig.root.position.set(v.body.position.x, v.body.position.y - 0.5, v.body.position.z);
      rig.root.rotation.y = v.yaw + Math.PI;
      rig.chassisGroup.rotation.x = v.chassisPitch;
      rig.chassisGroup.rotation.z = v.chassisRoll;
      rig.wheelSteerPivots[0].rotation.y = v.steerAngle;
      rig.wheelSteerPivots[1].rotation.y = v.steerAngle;
      for (const w of rig.wheels) {
        w.rotation.x = -v.wheelSpin;
      }
      rig.setBraking(v.forwardSpeed > 2 && this.input.sampleControl().throttle < -0.1 && v.isPlayer);
      rig.setNitroActive(v.isNitroActive, nowSec + dt);
    }
  }

  private emitVehicleParticles(dt: number, trackId: TrackId): void {
    if (!this.physics || !this.particles || this.save.settings.quality === 'low') return;
    for (const v of this.physics.vehicles) {
      const sinY = Math.sin(v.yaw);
      const cosY = Math.cos(v.yaw);
      const rx = v.body.position.x - sinY * 1.45;
      const ry = v.body.position.y - 0.35;
      const rz = v.body.position.z - cosY * 1.45;

      if (v.isDrifting) {
        const rightX = -cosY;
        const rightZ = sinY;
        this.particles.addSkidMark(rx - rightX * 0.9, ry, rz - rightZ * 0.9, v.yaw);
        this.particles.addSkidMark(rx + rightX * 0.9, ry, rz + rightZ * 0.9, v.yaw);

        if (Math.random() < dt * 28) {
          this.particles.spawn(
            rx + (Math.random() - 0.5) * 1.6,
            ry + 0.15,
            rz + (Math.random() - 0.5) * 1.6,
            (Math.random() - 0.5) * 1.5,
            0.8 + Math.random() * 1.1,
            (Math.random() - 0.5) * 1.5,
            0xe2e8f0,
            0.35,
            1.35,
            0.55
          );
        }
      } else if (trackId === 'desert_highway' && Math.abs(v.forwardSpeed) > 28 && Math.random() < dt * 14) {
        this.particles.spawn(
          rx + (Math.random() - 0.5) * 1.4,
          ry + 0.1,
          rz + (Math.random() - 0.5) * 1.4,
          0,
          0.6,
          0,
          0xd97706,
          0.25,
          0.95,
          0.45
        );
      }

      if (v.isNitroActive && Math.random() < dt * 40) {
        this.particles.spawn(
          rx - sinY * 0.7,
          ry + 0.2,
          rz - cosY * 0.7,
          -sinY * 6,
          0.3,
          -cosY * 6,
          0x38bdf8,
          0.28,
          0.05,
          0.22
        );
      }
    }
  }

  private handlePlayerLap(trackId: TrackId, lapTimeMs: number, raceFinished: boolean): void {
    const prevBest = this.save.bestLapMs[trackId];
    const isNewBest = prevBest === undefined || lapTimeMs < prevBest;

    if (isNewBest) {
      this.save = {
        ...this.save,
        bestLapMs: { ...this.save.bestLapMs, [trackId]: Math.round(lapTimeMs) },
        bestGhost: {
          ...this.save.bestGhost,
          [trackId]: this.currentGhostSamples.slice(0, 1200),
        },
      };
      persistSaveData(this.save);
      this.callbacks.onSaveChange(this.save);
      this.bestGhostSamples = this.save.bestGhost[trackId] ?? [];
      if (this.selectedMode === 'timetrial' && !this.ghostRig && this.textures) {
        const carDef = CARS.find((c) => c.id === this.save.selectedCar) ?? CARS[0];
        this.ghostRig = buildCarModel(carDef, '#22d3ee', undefined, { isGhost: true });
        this.raceRenderer.scene.add(this.ghostRig.root);
      }
    }

    this.currentGhostSamples = [];
    this.sound.playLapChime(raceFinished);

    if (this.selectedMode === 'timetrial' && isNewBest) {
      // Reward Time Trial record breaks cleanly while letting player keep running hotlaps
      const bonus = 100;
      this.save = { ...this.save, coins: this.save.coins + bonus };
      persistSaveData(this.save);
      this.callbacks.onSaveChange(this.save);
    }

    if (raceFinished) {
      this.finishRace(isNewBest);
    }
  }

  public finishTimeTrialSession(): void {
    this.finishRace(false);
  }

  private finishRace(isNewBestLap: boolean): void {
    if (!this.physics) return;
    const sorted = this.getSortedStandings();
    const playerIdx = sorted.findIndex((r) => r.isPlayer);
    const position = playerIdx >= 0 ? playerIdx + 1 : 1;
    const player = this.physics.vehicles.find((v) => v.isPlayer);

    const coinsEarned = computeCoinReward(
      this.selectedMode,
      position,
      sorted.length,
      isNewBestLap
    );

    this.save = {
      ...this.save,
      coins: this.save.coins + coinsEarned,
    };
    persistSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
    this.sound.setDrivingActive(false);

    const summary: RaceResultSummary = {
      mode: this.selectedMode,
      trackId: this.selectedTrackId,
      position,
      totalRacers: sorted.length,
      totalTimeMs: Math.round(this.raceElapsedMs),
      bestLapMs: player?.bestLapMs ?? this.save.bestLapMs[this.selectedTrackId] ?? null,
      isNewBestLap,
      coinsEarned,
      standings: sorted.map((r, i) => ({
        name: r.name,
        isPlayer: r.isPlayer,
        position: i + 1,
        timeMs: r.lapState.finished
          ? Math.round(r.finishTimeMs)
          : Math.round(this.raceElapsedMs + (i - playerIdx) * 1450),
        color: r.color,
      })),
    };

    this.callbacks.onResultsReady(summary);
    this.setScreen('results');
  }

  private getSortedStandings(): VehicleState[] {
    if (!this.physics) return [];
    return [...this.physics.vehicles].sort((a, b) => {
      if (a.lapState.finished && b.lapState.finished) {
        return a.finishTimeMs - b.finishTimeMs;
      }
      if (a.lapState.finished !== b.lapState.finished) {
        return a.lapState.finished ? -1 : 1;
      }
      const progA = a.lapState.lap - 1 + a.trackProgress;
      const progB = b.lapState.lap - 1 + b.trackProgress;
      return progB - progA;
    });
  }

  private emitHudSnapshot(totalLaps: number): void {
    if (!this.physics) return;
    const sorted = this.getSortedStandings();
    const player = this.physics.vehicles.find((v) => v.isPlayer);
    if (!player) return;

    const pos = Math.max(1, sorted.findIndex((r) => r.isPlayer) + 1);
    const speedKmh = Math.round(Math.abs(player.forwardSpeed) * 3.6);
    const speedRatio = Math.min(1, Math.abs(player.forwardSpeed) / player.carDef.maxSpeedMs);
    const gear = player.forwardSpeed < -0.5 ? 0 : Math.min(6, Math.max(1, Math.floor(speedRatio * 6) + 1));
    const rpmRatio = Math.min(1, 0.15 + ((speedRatio * 5) % 1) * 0.72 + speedRatio * 0.13);

    this.callbacks.onHudUpdate({
      speedKmh,
      rpmRatio,
      gear,
      nitro: Math.round(player.nitro),
      isNitroActive: player.isNitroActive,
      isDrifting: player.isDrifting,
      isWrongWay: player.isWrongWay,
      isResetting: player.resetFlashTimer > 0,
      lap: player.lapState.lap,
      totalLaps,
      position: pos,
      totalRacers: sorted.length,
      currentLapMs: Math.max(0, Math.round(this.raceElapsedMs - player.lapStartTimeMs)),
      bestLapMs: player.bestLapMs ?? this.save.bestLapMs[this.selectedTrackId] ?? null,
      totalRaceMs: Math.round(this.raceElapsedMs),
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      cameraMode: this.cameraMode,
      inputDevice: this.input.activeDevice,
      racers: sorted.map((r, idx) => ({
        id: r.id,
        name: r.name,
        isPlayer: r.isPlayer,
        color: r.color,
        position: idx + 1,
        lap: r.lapState.lap,
        progress: r.trackProgress,
        totalProgress: r.lapState.lap - 1 + r.trackProgress,
        x: r.body.position.x,
        z: r.body.position.z,
        finished: r.lapState.finished,
        finishTimeMs: r.finishTimeMs,
      })),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.clearWorldEntities();
    this.input.dispose();
    this.sound.dispose();
    this.raceRenderer.dispose();
  }
}
