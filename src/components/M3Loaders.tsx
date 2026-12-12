import React from 'react';

export const CircularWavyProgressIndicator: React.FC<{
  size?: number;
  color?: string;
  label?: string;
}> = ({ size = 36, color = '#FFFFFF', label = 'Loading' }) => {
  return (
    <div
      className="inline-flex items-center justify-center"
      role="status"
      aria-label={label}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        className="animate-spin"
        style={{ animationDuration: '1.35s' }}
      >
        <path
          d="M24 4 C27 4 28 7 31 8 C34 9 37 7 39 10 C41 13 39 16 40 19 C41 22 44 23 44 26 C44 29 41 30 40 33 C39 36 41 39 38 41 C35 43 32 40 29 41 C26 42 25 45 22 44 C19 43 18 40 15 39 C12 38 9 40 7 37 C5 34 8 31 7 28 C6 25 3 24 4 21"
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

export const LinearWavyProgressIndicator: React.FC<{
  progress: number;
  color?: string;
  trackColor?: string;
}> = ({ progress, color = '#FFFFFF', trackColor = 'rgba(255,255,255,0.22)' }) => {
  const clamped = Math.max(0, Math.min(100, progress));
  return (
    <div className="relative h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: trackColor }}>
      <div
        className="h-full overflow-hidden rounded-full transition-all duration-150"
        style={{ width: `${clamped}%` }}
      >
        <svg className="h-2.5 w-[200%] m3-wavy-line" viewBox="0 0 120 10" preserveAspectRatio="none">
          <path
            d="M0 5 Q6 1 12 5 T24 5 T36 5 T48 5 T60 5 T72 5 T84 5 T96 5 T108 5 T120 5"
            fill="none"
            stroke={color}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
};

export const M3ShimmerCard: React.FC<{ className?: string }> = ({ className = 'h-48 w-full rounded-3xl' }) => (
  <div className={`m3-shimmer border border-white/5 ${className}`} aria-hidden="true" />
);
