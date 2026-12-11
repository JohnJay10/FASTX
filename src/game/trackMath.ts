import type { TrackDefinition, TrackSample, Vec3 } from './types';

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function evaluateClosedSpline(points: Vec3[], tNormalized: number): Vec3 {
  const n = points.length;
  const u = ((tNormalized % 1) + 1) % 1;
  const scaled = u * n;
  const idx = Math.floor(scaled);
  const localT = scaled - idx;

  const p0 = points[(idx - 1 + n) % n];
  const p1 = points[idx % n];
  const p2 = points[(idx + 1) % n];
  const p3 = points[(idx + 2) % n];

  return {
    x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
    y: catmullRom(p0.y, p1.y, p2.y, p3.y, localT),
    z: catmullRom(p0.z, p1.z, p2.z, p3.z, localT),
  };
}

function normalizeVec(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export interface BuiltTrackData {
  samples: TrackSample[];
  totalLength: number;
  minimapPoints: { x: number; y: number }[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/**
 * Samples a closed track spline into arc-length parameterized TrackSamples.
 */
export function buildTrackSamples(track: TrackDefinition, sampleCount = 320): BuiltTrackData {
  // First oversample to compute arc length accurately
  const denseCount = sampleCount * 4;
  const densePts: Vec3[] = [];
  const cumulative: number[] = [0];
  let totalLen = 0;

  for (let i = 0; i <= denseCount; i++) {
    const pt = evaluateClosedSpline(track.controlPoints, i / denseCount);
    densePts.push(pt);
    if (i > 0) {
      const prev = densePts[i - 1];
      totalLen += Math.hypot(pt.x - prev.x, pt.y - prev.y, pt.z - prev.z);
      cumulative.push(totalLen);
    }
  }

  // Resample evenly by arc length
  const samples: TrackSample[] = [];
  let denseIdx = 0;
  for (let i = 0; i < sampleCount; i++) {
    const targetDist = (i / sampleCount) * totalLen;
    while (denseIdx < denseCount - 1 && cumulative[denseIdx + 1] < targetDist) {
      denseIdx++;
    }
    const segStart = cumulative[denseIdx];
    const segEnd = cumulative[denseIdx + 1];
    const alpha = segEnd > segStart ? (targetDist - segStart) / (segEnd - segStart) : 0;
    const a = densePts[denseIdx];
    const b = densePts[denseIdx + 1];

    const pos: Vec3 = {
      x: a.x + (b.x - a.x) * alpha,
      y: a.y + (b.y - a.y) * alpha,
      z: a.z + (b.z - a.z) * alpha,
    };

    samples.push({
      index: i,
      t: i / sampleCount,
      distance: targetDist,
      pos,
      tangent: { x: 0, y: 0, z: -1 },
      right: { x: 1, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      width: track.roadWidth,
    });
  }

  // Compute tangents & orthonormal road frame (world-up stabilized so road stays flat laterally)
  const worldUp: Vec3 = { x: 0, y: 1, z: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 1 + sampleCount) % sampleCount].pos;
    const next = samples[(i + 1) % sampleCount].pos;
    const tangent = normalizeVec({
      x: next.x - prev.x,
      y: next.y - prev.y,
      z: next.z - prev.z,
    });
    const right = normalizeVec(cross(tangent, worldUp));
    const up = normalizeVec(cross(right, tangent));

    samples[i].tangent = tangent;
    samples[i].right = right;
    samples[i].up = up;

    if (samples[i].pos.x < minX) minX = samples[i].pos.x;
    if (samples[i].pos.x > maxX) maxX = samples[i].pos.x;
    if (samples[i].pos.z < minZ) minZ = samples[i].pos.z;
    if (samples[i].pos.z > maxZ) maxZ = samples[i].pos.z;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const span = Math.max(spanX, spanZ);
  const padX = (span - spanX) * 0.5;
  const padZ = (span - spanZ) * 0.5;

  const minimapPoints = samples
    .filter((_, i) => i % 2 === 0)
    .map((s) => ({
      x: (s.pos.x - minX + padX) / span,
      y: (s.pos.z - minZ + padZ) / span,
    }));

  return {
    samples,
    totalLength: totalLen,
    minimapPoints,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

export interface TrackProjection {
  sampleIndex: number;
  progress: number; // 0..1
  signedLateral: number; // meters from center (+ right, - left)
  closestPoint: Vec3;
  tangent: Vec3;
  right: Vec3;
  up: Vec3;
  distanceFromRoadCenter: number;
}

/**
 * Projects a world (x, z) position onto the closest track sample.
 * Uses a local search window around hintIndex if provided, falling back to full scan if far.
 */
export function projectOntoTrack(
  x: number,
  z: number,
  samples: TrackSample[],
  hintIndex?: number
): TrackProjection {
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < n) {
    const window = 28;
    for (let offset = -window; offset <= window; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const p = samples[idx].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  // Fallback global search if hint wasn't given or distance is unexpectedly large
  if (bestDistSq > 40 * 40) {
    bestDistSq = Infinity;
    for (let i = 0; i < n; i++) {
      const p = samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const s = samples[bestIdx];
  const next = samples[(bestIdx + 1) % n];

  // Segment interpolation along tangent in XZ
  const segX = next.pos.x - s.pos.x;
  const segZ = next.pos.z - s.pos.z;
  const segLenSq = segX * segX + segZ * segZ || 1;
  const relX = x - s.pos.x;
  const relZ = z - s.pos.z;
  const frac = Math.max(0, Math.min(1, (relX * segX + relZ * segZ) / segLenSq));

  const cx = s.pos.x + segX * frac;
  const cy = s.pos.y + (next.pos.y - s.pos.y) * frac;
  const cz = s.pos.z + segZ * frac;

  const offX = x - cx;
  const offZ = z - cz;
  const signedLateral = offX * s.right.x + offZ * s.right.z;
  const progress = ((bestIdx + frac) / n) % 1;

  return {
    sampleIndex: bestIdx,
    progress,
    signedLateral,
    closestPoint: { x: cx, y: cy, z: cz },
    tangent: s.tangent,
    right: s.right,
    up: s.up,
    distanceFromRoadCenter: Math.abs(signedLateral),
  };
}

export function isHeadingWrongWay(
  forwardX: number,
  forwardZ: number,
  tangentX: number,
  tangentZ: number,
  speedMs: number
): boolean {
  if (speedMs < 3.5) return false;
  const dot = forwardX * tangentX + forwardZ * tangentZ;
  return dot < -0.35;
}

export interface LapTrackerState {
  lap: number; // 1-based current lap
  highestCheckpointMask: number; // bitmask of 4 quadrants (0..15)
  lastProgress: number;
  finished: boolean;
}

/**
 * Tracks 4 sector gates (0..3) around the loop so crossing start/finish only counts
 * when the car has driven through the circuit sectors in forward order.
 */
export function updateLapProgress(
  state: LapTrackerState,
  newProgress: number,
  totalLaps: number
): { state: LapTrackerState; lapCompleted: boolean; raceFinished: boolean } {
  if (state.finished) {
    return { state, lapCompleted: false, raceFinished: false };
  }

  let mask = state.highestCheckpointMask;
  // 4 sectors: [0.05..0.3], [0.28..0.55], [0.53..0.8], [0.78..0.98]
  if (newProgress >= 0.08 && newProgress < 0.35) mask |= 1;
  if (newProgress >= 0.3 && newProgress < 0.6 && (mask & 1)) mask |= 2;
  if (newProgress >= 0.55 && newProgress < 0.85 && (mask & 2)) mask |= 4;
  if (newProgress >= 0.8 && (mask & 4)) mask |= 8;

  // Crossed start/finish line forward (from >0.82 to <0.18) with all 4 gates cleared
  const crossedForward = state.lastProgress > 0.82 && newProgress < 0.18;
  let lapCompleted = false;
  let raceFinished = false;
  let lap = state.lap;
  let finished = false;

  if (crossedForward && mask === 15) {
    lapCompleted = true;
    if (lap >= totalLaps) {
      finished = true;
      raceFinished = true;
    } else {
      lap += 1;
      mask = 0;
    }
  }

  return {
    state: {
      lap,
      highestCheckpointMask: mask,
      lastProgress: newProgress,
      finished,
    },
    lapCompleted,
    raceFinished,
  };
}
