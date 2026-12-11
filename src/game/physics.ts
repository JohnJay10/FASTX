import * as CANNON from 'cannon-es';
import type { CarDefinition, TrackSample } from './types';
import { computeSpeedSensitiveSteer, updateNitroMeter } from './carPhysicsLogic';
import { isHeadingWrongWay, projectOntoTrack, updateLapProgress, type LapTrackerState } from './trackMath';

export interface CarControlInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (+1 = right, -1 = left)
  handbrake: boolean;
  nitro: boolean;
}

export interface PhysicsCollisionEvent {
  x: number;
  y: number;
  z: number;
  intensity: number;
  involvesPlayer: boolean;
}

export interface VehicleState {
  id: string;
  name: string;
  isPlayer: boolean;
  color: string;
  carDef: CarDefinition;
  body: CANNON.Body;
  yaw: number;
  steerAngle: number;
  wheelSpin: number;
  forwardSpeed: number;
  lateralSpeed: number;
  chassisPitch: number;
  chassisRoll: number;
  nitro: number;
  isNitroActive: boolean;
  isDrifting: boolean;
  isWrongWay: boolean;
  stuckTimer: number;
  resetFlashTimer: number;
  hintSampleIndex: number;
  signedLateral: number;
  trackProgress: number;
  lapState: LapTrackerState;
  lapStartTimeMs: number;
  bestLapMs: number | null;
  finishTimeMs: number;
  aiLaneOffset: number;
  aiTimer: number;
}

const _fwd = new CANNON.Vec3();
const _right = new CANNON.Vec3();

export class RacePhysicsWorld {
  public readonly world: CANNON.World;
  public readonly carMaterial: CANNON.Material;
  public readonly wallMaterial: CANNON.Material;
  public readonly vehicles: VehicleState[] = [];

  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private lastCollisionTime = 0;

  constructor() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, 0, 0), // Road elevation & suspension handled smoothly on spline Y
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);

    this.carMaterial = new CANNON.Material('car');
    this.wallMaterial = new CANNON.Material('wall');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.carMaterial, this.wallMaterial, {
        friction: 0.04,
        restitution: 0.35,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.carMaterial, this.carMaterial, {
        friction: 0.05,
        restitution: 0.45,
      })
    );
  }

  public addVehicle(
    id: string,
    name: string,
    isPlayer: boolean,
    color: string,
    carDef: CarDefinition,
    spawnSample: TrackSample,
    lateralOffset: number,
    backwardOffset: number
  ): VehicleState {
    const yaw = Math.atan2(spawnSample.tangent.x, spawnSample.tangent.z);
    const sx =
      spawnSample.pos.x + spawnSample.right.x * lateralOffset - spawnSample.tangent.x * backwardOffset;
    const sz =
      spawnSample.pos.z + spawnSample.right.z * lateralOffset - spawnSample.tangent.z * backwardOffset;

    const body = new CANNON.Body({
      mass: carDef.mass,
      material: this.carMaterial,
      shape: new CANNON.Box(new CANNON.Vec3(0.95, 0.48, 2.15)),
      linearDamping: 0.08,
      angularDamping: 0.85,
    });
    body.position.set(sx, spawnSample.pos.y + 0.5, sz);
    body.quaternion.setFromEuler(0, yaw, 0);
    // Lock roll/pitch physics rotations on body so cars never get jammed vertically on wall seams
    body.angularFactor.set(0, 1, 0);
    this.world.addBody(body);

    const vs: VehicleState = {
      id,
      name,
      isPlayer,
      color,
      carDef,
      body,
      yaw,
      steerAngle: 0,
      wheelSpin: 0,
      forwardSpeed: 0,
      lateralSpeed: 0,
      chassisPitch: 0,
      chassisRoll: 0,
      nitro: 55,
      isNitroActive: false,
      isDrifting: false,
      isWrongWay: false,
      stuckTimer: 0,
      resetFlashTimer: 0,
      hintSampleIndex: spawnSample.index,
      signedLateral: lateralOffset,
      trackProgress: spawnSample.t,
      lapState: {
        lap: 1,
        highestCheckpointMask: 0,
        lastProgress: spawnSample.t,
        finished: false,
      },
      lapStartTimeMs: 0,
      bestLapMs: null,
      finishTimeMs: 0,
      aiLaneOffset: lateralOffset,
      aiTimer: Math.random() * 10,
    };

    this.vehicles.push(vs);
    return vs;
  }

  public registerCollisionHandler(onCollision: (ev: PhysicsCollisionEvent) => void): void {
    for (const v of this.vehicles) {
      v.body.addEventListener('collide', (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
        const now = performance.now();
        if (now - this.lastCollisionTime < 90 && !v.isPlayer) return;
        const impactVel = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (impactVel < 4.5) return;
        this.lastCollisionTime = now;
        const intensity = Math.min(1, impactVel / 28);
        // Apply realistic speed scrub on wall/car hit
        v.body.velocity.scale(1 - intensity * 0.22, v.body.velocity);
        onCollision({
          x: v.body.position.x,
          y: v.body.position.y,
          z: v.body.position.z,
          intensity,
          involvesPlayer: v.isPlayer,
        });
      });
    }
  }

  public resetVehicleToTrack(v: VehicleState, samples: TrackSample[]): void {
    const s = samples[v.hintSampleIndex % samples.length];
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    v.body.position.set(s.pos.x, s.pos.y + 0.55, s.pos.z);
    v.body.velocity.set(0, 0, 0);
    v.body.angularVelocity.set(0, 0, 0);
    v.body.quaternion.setFromEuler(0, yaw, 0);
    v.yaw = yaw;
    v.forwardSpeed = 0;
    v.lateralSpeed = 0;
    v.stuckTimer = 0;
    v.resetFlashTimer = 0.8;
  }

  public step(
    dt: number,
    samples: TrackSample[],
    totalLaps: number,
    raceElapsedMs: number,
    getControl: (v: VehicleState) => CarControlInput,
    onLapCompleted: (v: VehicleState, lapTimeMs: number, raceFinished: boolean) => void
  ): void {
    this.accumulator += Math.min(dt, 0.35);

    while (this.accumulator >= this.fixedDt) {
      this.accumulator -= this.fixedDt;

      for (const v of this.vehicles) {
        const ctrl = getControl(v);
        this.applyVehicleDynamics(v, ctrl, this.fixedDt, samples, totalLaps, raceElapsedMs, onLapCompleted);
      }

      this.world.step(this.fixedDt);

      // Sync yaw & keep road Y clamped smoothly to spline height
      for (const v of this.vehicles) {
        const proj = projectOntoTrack(v.body.position.x, v.body.position.z, samples, v.hintSampleIndex);
        v.hintSampleIndex = proj.sampleIndex;
        v.signedLateral = proj.signedLateral;
        v.trackProgress = proj.progress;
        v.body.position.y = proj.closestPoint.y + 0.5;
        v.body.velocity.y = 0;

        // Extract current yaw from quaternion (forward is +Z in body local? Let's keep consistent!)
        // Note: in carModel, front of car is -Z! Wait: tangent direction atan2(tx, tz) is +Z forward.
        // Let's verify: if carModel faces -Z, rotating by yaw + PI makes -Z point along (sin(yaw), cos(yaw)) = tangent!
        // In physics, let's define forward vector as (sin(yaw), 0, cos(yaw)) and render carModel at rotation.y = yaw + Math.PI!
        const q = v.body.quaternion;
        const siny = 2 * (q.w * q.y + q.z * q.x);
        const cosy = 1 - 2 * (q.y * q.y + q.z * q.z);
        v.yaw = Math.atan2(siny, cosy);
      }
    }
  }

  private applyVehicleDynamics(
    v: VehicleState,
    ctrl: CarControlInput,
    dt: number,
    samples: TrackSample[],
    totalLaps: number,
    raceElapsedMs: number,
    onLapCompleted: (v: VehicleState, lapTimeMs: number, raceFinished: boolean) => void
  ): void {
    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    _fwd.set(sinY, 0, cosY);
    // Right vector in Three/Cannon XZ when forward = (sinY, 0, cosY): (-cosY, 0, sinY)
    _right.set(-cosY, 0, sinY);

    const vx = v.body.velocity.x;
    const vz = v.body.velocity.z;
    const forwardSpeed = vx * _fwd.x + vz * _fwd.z;
    const lateralSpeed = vx * _right.x + vz * _right.z;
    v.forwardSpeed = forwardSpeed;
    v.lateralSpeed = lateralSpeed;

    // Update Nitro
    const isClean = Math.abs(v.signedLateral) < samples[v.hintSampleIndex].width * 0.48;
    const nitroRes = updateNitroMeter(
      v.nitro,
      dt,
      ctrl.nitro,
      v.isDrifting,
      forwardSpeed,
      isClean
    );
    v.nitro = nitroRes.nitro;
    v.isNitroActive = nitroRes.active;

    const maxSpd = v.carDef.maxSpeedMs * (v.isNitroActive ? 1.24 : 1.0);
    const accel = v.carDef.engineForce * (v.isNitroActive ? 1.55 : 1.0);

    // Longitudinal velocity update
    let nextFwd = forwardSpeed;
    if (ctrl.throttle > 0.05) {
      if (forwardSpeed < -1.5) {
        nextFwd += v.carDef.brakeForce * dt;
      } else {
        const torqueCurve = 1 - Math.max(0, forwardSpeed / maxSpd) * 0.58;
        nextFwd += ctrl.throttle * accel * torqueCurve * dt;
      }
    } else if (ctrl.throttle < -0.05) {
      if (forwardSpeed > 1.5) {
        nextFwd -= v.carDef.brakeForce * Math.abs(ctrl.throttle) * dt;
      } else {
        // Reverse gear (capped at 22 m/s)
        nextFwd = Math.max(-22, nextFwd + ctrl.throttle * accel * 0.65 * dt);
      }
    } else {
      // Natural coasting drag
      nextFwd *= 1 - 0.55 * dt;
    }

    if (ctrl.handbrake) {
      nextFwd *= 1 - 1.35 * dt;
    }
    nextFwd = Math.max(-22, Math.min(maxSpd, nextFwd));

    // Steering & Drift physics
    const driftSlipCondition =
      (ctrl.handbrake && Math.abs(forwardSpeed) > 10) ||
      (Math.abs(lateralSpeed) > 5.5 && Math.abs(forwardSpeed) > 14);
    v.isDrifting = driftSlipCondition;

    const targetSteerVisual = -ctrl.steer * 0.42;
    v.steerAngle += (targetSteerVisual - v.steerAngle) * Math.min(1, dt * 12);

    const steerDirection = forwardSpeed >= -0.5 ? 1 : -1;
    const yawRate = computeSpeedSensitiveSteer(
      -ctrl.steer * steerDirection,
      forwardSpeed,
      v.carDef.maxSpeedMs,
      v.carDef.steerSpeed,
      v.isDrifting
    );

    v.yaw += yawRate * dt;
    v.body.quaternion.setFromEuler(0, v.yaw, 0);
    v.body.angularVelocity.set(0, 0, 0);

    // Lateral grip (damps sideways velocity quickly unless drifting)
    const gripFactor = v.isDrifting ? 2.4 : 8.5 * v.carDef.driftGrip;
    const nextLat = lateralSpeed * Math.max(0, 1 - gripFactor * dt);

    const newSin = Math.sin(v.yaw);
    const newCos = Math.cos(v.yaw);
    v.body.velocity.x = newSin * nextFwd - newCos * nextLat;
    v.body.velocity.z = newCos * nextFwd + newSin * nextLat;

    // Visual wheel spin & suspension pitch/roll
    v.wheelSpin += nextFwd * dt * 2.8;
    const targetPitch = ctrl.throttle > 0.1 ? -0.028 : ctrl.throttle < -0.1 ? 0.038 : 0;
    const targetRoll = ctrl.steer * Math.min(1, Math.abs(forwardSpeed) / 30) * 0.065;
    v.chassisPitch += (targetPitch - v.chassisPitch) * Math.min(1, dt * 8);
    v.chassisRoll += (targetRoll - v.chassisRoll) * Math.min(1, dt * 8);

    // Wrong way & Stuck recovery timer
    const sample = samples[v.hintSampleIndex];
    v.isWrongWay = v.isPlayer && isHeadingWrongWay(newSin, newCos, sample.tangent.x, sample.tangent.z, forwardSpeed);

    if (v.resetFlashTimer > 0) v.resetFlashTimer = Math.max(0, v.resetFlashTimer - dt);

    if (Math.abs(forwardSpeed) < 1.2 && Math.abs(ctrl.throttle) > 0.4 && raceElapsedMs > 1500) {
      v.stuckTimer += dt;
      if (v.stuckTimer >= 3.0) {
        this.resetVehicleToTrack(v, samples);
      }
    } else {
      v.stuckTimer = 0;
    }

    // Lap & checkpoint tracking
    const lapUpdate = updateLapProgress(v.lapState, v.trackProgress, totalLaps);
    v.lapState = lapUpdate.state;
    if (lapUpdate.lapCompleted) {
      const lapTimeMs = raceElapsedMs - v.lapStartTimeMs;
      v.lapStartTimeMs = raceElapsedMs;
      if (v.bestLapMs === null || lapTimeMs < v.bestLapMs) {
        v.bestLapMs = lapTimeMs;
      }
      if (lapUpdate.raceFinished) {
        v.finishTimeMs = raceElapsedMs;
      }
      onLapCompleted(v, lapTimeMs, lapUpdate.raceFinished);
    }
  }

  public dispose(): void {
    for (const v of this.vehicles) {
      this.world.removeBody(v.body);
    }
    this.vehicles.length = 0;
  }
}
