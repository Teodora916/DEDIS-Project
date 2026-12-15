import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface ScoreRingProps {
  score: number;
  /** Grade from the API; the ring colour follows the same thresholds (A ≥ 90, B ≥ 75, C ≥ 60, D ≥ 40). */
  grade?: string;
  size?: number;
  animated?: boolean;
  className?: string;
}

const STYLES: Record<string, { color: string; glow: string }> = {
  A: { color: 'text-emerald-500', glow: 'rgba(16, 185, 129, 0.4)' },
  B: { color: 'text-accent', glow: 'rgba(34, 197, 94, 0.4)' },
  C: { color: 'text-yellow-400', glow: 'rgba(250, 204, 21, 0.4)' },
  D: { color: 'text-amber-500', glow: 'rgba(245, 158, 11, 0.4)' },
  F: { color: 'text-red-500', glow: 'rgba(239, 68, 68, 0.4)' },
};

export function gradeOf(score: number): string {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

/** Animated circular score (0–100) with its grade. */
export const ScoreRing: React.FC<ScoreRingProps> = ({ score, grade, size = 120, animated = true, className }) => {
  const [current, setCurrent] = useState(animated ? 0 : score);

  useEffect(() => {
    if (!animated) {
      setCurrent(score);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (time: number) => {
      const progress = Math.min((time - start) / 1000, 1);
      setCurrent(Math.round(score * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [score, animated]);

  const g = grade ?? gradeOf(score);
  const { color, glow } = STYLES[g] ?? STYLES.F;
  const strokeWidth = Math.max(size * 0.08, 4);
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (current / 100) * circumference;

  return (
    <div
      className={cn('relative inline-flex items-center justify-center rounded-full', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${score} / 100, ${g}`}
    >
      <svg className="absolute top-0 left-0 -rotate-90 transform" width={size} height={size}>
        <circle
          className="text-surface-border stroke-current"
          strokeWidth={strokeWidth}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className={cn('stroke-current transition-all duration-1000 ease-out', color)}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 8px ${glow})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display font-bold leading-none text-text-primary" style={{ fontSize: size * 0.28 }}>
          {current}
        </span>
        <span className={cn('font-bold', color)} style={{ fontSize: size * 0.15, marginTop: size * 0.02 }}>
          {g}
        </span>
      </div>
    </div>
  );
};
