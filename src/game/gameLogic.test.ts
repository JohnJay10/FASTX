import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from './types';
import {
  buildTrackSamples,
  isHeadingWrongWay,
  projectOntoTrack,
  updateLapProgress,
} from './trackMath';
import {
  computeCoinReward,
  computeRubberBandFactor,
  computeSpeedSensitiveSteer,
  formatLapTimeMs,
  tryPurchaseOrSelectCar,
  updateNitroMeter,
} from './carPhysicsLogic';
import { createDefaultSave } from './save';

test('buildTrackSamples builds closed arc-length samples for all 3 tracks', () => {
  for (const track of TRACKS) {
    const built = buildTrackSamples(track, 200);
    assert.equal(built.samples.length, 200);
    assert.ok(built.totalLength > 500, `${track.id} length should be > 500m`);
    assert.ok(built.minimapPoints.length >= 50);

    // Every sample tangent should be unit length
    for (const s of built.samples) {
      const mag = Math.hypot(s.tangent.x, s.tangent.y, s.tangent.z);
      assert.ok(Math.abs(mag - 1) < 1e-3);
    }
  }
});

test('projectOntoTrack accurately resolves track center and lateral offset', () => {
  const built = buildTrackSamples(TRACKS[0], 240);
  const s10 = built.samples[10];
  const proj = projectOntoTrack(
    s10.pos.x + s10.right.x * 3.5,
    s10.pos.z + s10.right.z * 3.5,
    built.samples,
    10
  );
  assert.ok(Math.abs(proj.signedLateral - 3.5) < 0.35);
  assert.ok(proj.distanceFromRoadCenter < 4.0);
});

test('isHeadingWrongWay detects reverse driving at speed', () => {
  assert.equal(isHeadingWrongWay(0, 1, 0, -1, 15), true);
  assert.equal(isHeadingWrongWay(0, -1, 0, -1, 15), false);
  // Slow reversing shouldn't trigger false alarm
  assert.equal(isHeadingWrongWay(0, 1, 0, -1, 2), false);
});

test('updateLapProgress enforces 4 sectors and completes race at lap 3', () => {
  let state = { lap: 1, highestCheckpointMask: 0, lastProgress: 0.02, finished: false };
  // Reversing across start line must NOT increment lap
  const rev = updateLapProgress({ ...state, lastProgress: 0.01 }, 0.99, 3);
  assert.equal(rev.lapCompleted, false);
  assert.equal(rev.state.lap, 1);

  // Drive cleanly through sectors 1..4
  for (const p of [0.15, 0.4, 0.65, 0.9]) {
    state = updateLapProgress(state, p, 3).state;
  }
  assert.equal(state.highestCheckpointMask, 15);

  const lap1Done = updateLapProgress(state, 0.03, 3);
  assert.equal(lap1Done.lapCompleted, true);
  assert.equal(lap1Done.raceFinished, false);
  assert.equal(lap1Done.state.lap, 2);

  // Complete laps 2 and 3
  state = lap1Done.state;
  for (const p of [0.15, 0.4, 0.65, 0.9]) state = updateLapProgress(state, p, 3).state;
  state = updateLapProgress(state, 0.03, 3).state;
  assert.equal(state.lap, 3);

  for (const p of [0.15, 0.4, 0.65, 0.9]) state = updateLapProgress(state, p, 3).state;
  const finish = updateLapProgress(state, 0.02, 3);
  assert.equal(finish.lapCompleted, true);
  assert.equal(finish.raceFinished, true);
  assert.equal(finish.state.finished, true);
});

test('steering sensitivity tapers at high speed and amplifies during drift', () => {
  const slowSteer = computeSpeedSensitiveSteer(1, 10, 70, 2.6, false);
  const fastSteer = computeSpeedSensitiveSteer(1, 70, 70, 2.6, false);
  const driftSteer = computeSpeedSensitiveSteer(1, 40, 70, 2.6, true);
  const normalSteer = computeSpeedSensitiveSteer(1, 40, 70, 2.6, false);

  assert.ok(slowSteer > fastSteer);
  assert.ok(driftSteer > normalSteer);
});

test('nitro meter charges while drifting and drains while active', () => {
  const charged = updateNitroMeter(20, 1.0, false, true, 30, true);
  assert.ok(charged.nitro > 30);
  assert.equal(charged.active, false);

  const drained = updateNitroMeter(50, 1.0, true, false, 40, true);
  assert.ok(drained.nitro < 30);
  assert.equal(drained.active, true);
});

test('AI rubber-banding boosts lagging AI and scales by difficulty', () => {
  const easy = computeRubberBandFactor(1.0, 1.0, 'easy');
  const hard = computeRubberBandFactor(1.0, 1.0, 'hard');
  const behind = computeRubberBandFactor(0.8, 1.2, 'medium');
  const ahead = computeRubberBandFactor(1.4, 1.0, 'medium');

  assert.ok(hard > easy);
  assert.ok(behind > ahead);
});

test('car purchasing deducts coins and unlocks car', () => {
  const save = createDefaultSave();
  save.coins = 500;
  const fail = tryPurchaseOrSelectCar(save, 'titan_evo');
  assert.equal(fail.status, 'insufficient_coins');

  const ok = tryPurchaseOrSelectCar(save, 'phantom_gt');
  assert.equal(ok.status, 'unlocked');
  assert.equal(ok.save.coins, 50);
  assert.ok(ok.save.unlockedCars.includes('phantom_gt'));
  assert.equal(ok.save.selectedCar, 'phantom_gt');
});

test('coin rewards and lap time formatting', () => {
  assert.ok(computeCoinReward('circuit', 1, 6, true) > computeCoinReward('circuit', 4, 6, false));
  assert.equal(formatLapTimeMs(65430), '01:05.43');
  assert.equal(formatLapTimeMs(null), '--:--.--');
});
