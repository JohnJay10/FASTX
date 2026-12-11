import React from 'react';
import type { RacerHudInfo } from '../game/types';

interface MinimapProps {
  points: { x: number; y: number }[];
  racers: RacerHudInfo[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  accentHex: string;
}

export const Minimap: React.FC<MinimapProps> = ({ points, racers, bounds, accentHex }) => {
  if (points.length < 2) return null;

  const size = 112;
  const pad = 12;
  const inner = size - pad * 2;

  const polyPoints = points
    .map((p) => `${(pad + p.x * inner).toFixed(1)},${(pad + p.y * inner).toFixed(1)}`)
    .join(' ');

  const projectRacer = (x: number, z: number) => {
    if (!bounds) return { cx: size / 2, cy: size / 2 };
    const spanX = Math.max(1, bounds.maxX - bounds.minX);
    const spanZ = Math.max(1, bounds.maxZ - bounds.minZ);
    const span = Math.max(spanX, spanZ);
    const padX = (span - spanX) * 0.5;
    const padZ = (span - spanZ) * 0.5;
    const nx = (x - bounds.minX + padX) / span;
    const ny = (z - bounds.minZ + padZ) / span;
    return {
      cx: pad + Math.max(0, Math.min(1, nx)) * inner,
      cy: pad + Math.max(0, Math.min(1, ny)) * inner,
    };
  };

  return (
    <div
      className="rounded-xl bg-[#070b14]/88 border border-white/12 p-1.5 shadow-lg"
      aria-label="Track Minimap"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        <polygon
          points={polyPoints}
          fill="none"
          stroke="rgba(148,163,184,0.35)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <polygon
          points={polyPoints}
          fill="none"
          stroke={accentHex}
          strokeWidth="2"
          strokeLinejoin="round"
          opacity="0.85"
        />
        {racers.map((r) => {
          const { cx, cy } = projectRacer(r.x, r.z);
          return r.isPlayer ? (
            <g key={r.id}>
              <circle cx={cx} cy={cy} r={5.5} fill="#ffffff" />
              <circle cx={cx} cy={cy} r={3.5} fill={accentHex} />
            </g>
          ) : (
            <circle
              key={r.id}
              cx={cx}
              cy={cy}
              r={3}
              fill={r.color}
              stroke="#070b14"
              strokeWidth="1"
            />
          );
        })}
      </svg>
    </div>
  );
};
