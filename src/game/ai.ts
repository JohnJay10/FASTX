import type { AIDifficulty, TrackSample } from './types';
import type { CarControlInput, VehicleState } from './physics';
import { computeRubberBandFactor } from './carPhysicsLogic';

export function computeAIControl(
  ai: VehicleState,
  player: VehicleState | null,
  allVehicles: VehicleState[],
  samples: TrackSample[],
  difficulty: AIDifficulty,
  dt: number
): CarControlInput {
  ai.aiTimer += dt;
  const n = samples.length;
  const speed = Math.max(5, ai.forwardSpeed);
  const lookAheadSteps = Math.max(5, Math.min(18, Math.round(speed * 0.28)));
  const targetSample = samples[(ai.hintSampleIndex + lookAheadSteps) % n];
  const farSample = samples[(ai.hintSampleIndex + lookAheadSteps * 2) % n];

  // Slight organic racing-line variation
  const wander = Math.sin(ai.aiTimer * 0.65 + ai.body.id * 1.7) * 1.4;
  let desiredLane = Math.max(
    -targetSample.width * 0.34,
    Math.min(targetSample.width * 0.34, ai.aiLaneOffset + wander)
  );

  // Overtaking / obstacle avoidance against cars immediately ahead
  for (const other of allVehicles) {
    if (other.id === ai.id) continue;
    const dx = other.body.position.x - ai.body.position.x;
    const dz = other.body.position.z - ai.body.position.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < 15 * 15) {
      const fwdDot = dx * Math.sin(ai.yaw) + dz * Math.cos(ai.yaw);
      if (fwdDot > 0 && fwdDot < 14) {
        // Steer around car ahead
        const pushDir = ai.signedLateral >= other.signedLateral ? 1 : -1;
        desiredLane = Math.max(
          -targetSample.width * 0.38,
          Math.min(targetSample.width * 0.38, other.signedLateral + pushDir * 3.8)
        );
      }
    }
  }

  const tx = targetSample.pos.x + targetSample.right.x * desiredLane;
  const tz = targetSample.pos.z + targetSample.right.z * desiredLane;

  const toTargetX = tx - ai.body.position.x;
  const toTargetZ = tz - ai.body.position.z;
  const desiredYaw = Math.atan2(toTargetX, toTargetZ);

  let angleDiff = desiredYaw - ai.yaw;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  // Note: steer +1 turns right (-yaw), steer -1 turns left (+yaw)
  const steer = Math.max(-1, Math.min(1, -angleDiff * 2.2));

  // Corner curvature speed check
  const dotCorner =
    targetSample.tangent.x * farSample.tangent.x + targetSample.tangent.z * farSample.tangent.z;
  const sharpTurn = dotCorner < 0.86;

  // Rubber-banding relative to player
  const aiTotalProg = ai.lapState.lap - 1 + ai.trackProgress;
  const playerTotalProg = player ? player.lapState.lap - 1 + player.trackProgress : aiTotalProg;
  const paceFactor = computeRubberBandFactor(aiTotalProg, playerTotalProg, difficulty);
  const targetSpeed = ai.carDef.maxSpeedMs * paceFactor * (sharpTurn ? 0.72 : 1.0);

  let throttle = 1.0;
  if (ai.forwardSpeed > targetSpeed + 4) {
    throttle = -0.35;
  } else if (ai.forwardSpeed > targetSpeed) {
    throttle = 0.25;
  }

  // AI uses nitro occasionally on straights when behind
  const useNitro =
    !sharpTurn &&
    ai.nitro > 45 &&
    aiTotalProg < playerTotalProg - 0.04 &&
    Math.abs(angleDiff) < 0.14;

  return {
    throttle,
    steer,
    handbrake: sharpTurn && Math.abs(angleDiff) > 0.55 && ai.forwardSpeed > 32,
    nitro: useNitro,
  };
}
