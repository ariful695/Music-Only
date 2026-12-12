export interface WavyRingOptions {
  cx: number;
  cy: number;
  radius: number;
  progressPercent: number;
  waveCount?: number;
  waveAmplitude?: number;
  phaseRad?: number;
  segments?: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export function clampProgressPercent(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.max(0, Math.min(100, pct));
}

export function sampleWavyCirclePoint(
  thetaRad: number,
  options: Pick<WavyRingOptions, 'cx' | 'cy' | 'radius' | 'waveCount' | 'waveAmplitude' | 'phaseRad'>
): Point2D {
  const waveCount = options.waveCount ?? 10;
  const waveAmplitude = options.waveAmplitude ?? 0;
  const phaseRad = options.phaseRad ?? 0;
  const r = options.radius + waveAmplitude * Math.sin(waveCount * thetaRad - phaseRad);
  return {
    x: Number((options.cx + r * Math.cos(thetaRad)).toFixed(2)),
    y: Number((options.cy + r * Math.sin(thetaRad)).toFixed(2)),
  };
}

/**
 * Generates an SVG path string starting at 12 o'clock (-PI/2) moving clockwise
 * over `progressPercent` (0..100) using a Material 3 Expressive sinusoidal wavy radius.
 */
export function buildWavyCircleArcPath(options: WavyRingOptions): string {
  const pct = clampProgressPercent(options.progressPercent);
  if (pct <= 0.4) return '';

  const startAngle = -Math.PI / 2;
  const sweepAngle = (pct / 100) * Math.PI * 2;
  const segments = Math.max(24, Math.round((pct / 100) * (options.segments ?? 140)));
  const rawAmp = options.waveAmplitude ?? 0;
  const effectiveAmp = pct < 6 ? rawAmp * (pct / 6) : rawAmp;

  const commands: string[] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = startAngle + (sweepAngle * i) / segments;
    const pt = sampleWavyCirclePoint(theta, {
      ...options,
      waveAmplitude: effectiveAmp,
    });
    commands.push(`${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`);
  }
  if (pct >= 99.8) {
    commands.push('Z');
  }
  return commands.join(' ');
}

/**
 * Generates the unplayed circular remainder arc from `progressPercent` to `100%`
 * so the dim background track never visually clashes with the active wavy arc cap.
 */
export function buildRemainingTrackPath(
  cx: number,
  cy: number,
  radius: number,
  progressPercent: number,
  gapPercent = 2.5
): string {
  const pct = clampProgressPercent(progressPercent);
  if (pct >= 99.5) return '';
  const startPct = pct <= 0.4 ? 0 : Math.min(99, pct + gapPercent);
  const endPct = pct <= 0.4 ? 100 : Math.max(startPct, 100 - gapPercent);
  if (endPct - startPct < 1) return '';

  const startAngle = -Math.PI / 2 + (startPct / 100) * Math.PI * 2;
  const endAngle = -Math.PI / 2 + (endPct / 100) * Math.PI * 2;
  const steps = Math.max(16, Math.round(((endPct - startPct) / 100) * 72));
  const commands: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const theta = startAngle + ((endAngle - startAngle) * i) / steps;
    const x = Number((cx + radius * Math.cos(theta)).toFixed(2));
    const y = Number((cy + radius * Math.sin(theta)).toFixed(2));
    commands.push(`${i === 0 ? 'M' : 'L'} ${x} ${y}`);
  }
  return commands.join(' ');
}

export function getProgressIndicatorDot(
  options: Pick<WavyRingOptions, 'cx' | 'cy' | 'radius' | 'progressPercent' | 'waveCount' | 'waveAmplitude' | 'phaseRad'>
): Point2D {
  const pct = clampProgressPercent(options.progressPercent);
  const theta = -Math.PI / 2 + (pct / 100) * Math.PI * 2;
  return sampleWavyCirclePoint(theta, options);
}
