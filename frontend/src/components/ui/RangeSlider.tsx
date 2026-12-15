import React, { useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface RangeSliderProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  error?: boolean;
  className?: string;
  /** Accessible name, read by screen readers. */
  label?: string;
}

/** Pointer- and keyboard-operated slider with the brand gradient. */
export const RangeSlider: React.FC<RangeSliderProps> = ({
  min,
  max,
  step = 1,
  value,
  onChange,
  error,
  className,
  label,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v / step) * step));

  const calculateValue = (clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onChange(clamp(min + percent * (max - min)));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsDragging(true);
    trackRef.current?.setPointerCapture(e.pointerId);
    calculateValue(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isDragging) calculateValue(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    trackRef.current?.releasePointerCapture(e.pointerId);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const delta = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step }[e.key];
    if (delta !== undefined) {
      e.preventDefault();
      onChange(clamp(value + delta));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(max);
    }
  };

  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div
      className={cn(
        'relative w-full h-8 flex items-center cursor-pointer select-none touch-none',
        error && 'animate-[shake_0.4s_ease-in-out]',
        className,
      )}
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="absolute w-full h-2 rounded-full overflow-hidden bg-surface-border">
        <div
          className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-100 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div
        className={cn(
          'absolute h-5 w-5 -ml-2.5 rounded-full bg-white border-2 border-primary shadow-sm transition-transform duration-100',
          isDragging ? 'scale-110 shadow-md' : 'hover:scale-110',
          error && 'border-red-500',
        )}
        style={{ left: `${percentage}%` }}
      />
    </div>
  );
};
