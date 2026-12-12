import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRemainingTrackPath,
  buildWavyCircleArcPath,
  clampProgressPercent,
  getProgressIndicatorDot,
  sampleWavyCirclePoint,
} from './miniPlayerRing';

test('clampProgressPercent bounds invalid and out-of-range values', () => {
  assert.equal(clampProgressPercent(-15), 0);
  assert.equal(clampProgressPercent(Number.NaN), 0);
  assert.equal(clampProgressPercent(42.5), 42.5);
  assert.equal(clampProgressPercent(145), 100);
});

test('buildWavyCircleArcPath draws scalloped wavy arc from 12 o clock when playing', () => {
  const empty = buildWavyCircleArcPath({
    cx: 24,
    cy: 24,
    radius: 20,
    progressPercent: 0,
    waveAmplitude: 1.6,
  });
  assert.equal(empty, '');

  const halfPath = buildWavyCircleArcPath({
    cx: 24,
    cy: 24,
    radius: 20,
    progressPercent: 50,
    waveCount: 10,
    waveAmplitude: 1.6,
  });
  assert.ok(halfPath.startsWith('M 24 '));
  assert.ok(!halfPath.endsWith('Z'));

  const fullPath = buildWavyCircleArcPath({
    cx: 24,
    cy: 24,
    radius: 20,
    progressPercent: 100,
    waveCount: 10,
    waveAmplitude: 1.6,
  });
  assert.ok(fullPath.endsWith('Z'));
});

test('sampleWavyCirclePoint modulates radius symmetrically when waveAmplitude > 0', () => {
  const smooth = sampleWavyCirclePoint(0, { cx: 24, cy: 24, radius: 20, waveAmplitude: 0 });
  assert.deepEqual(smooth, { x: 44, y: 24 });

  const peak = sampleWavyCirclePoint(Math.PI / 20, {
    cx: 24,
    cy: 24,
    radius: 20,
    waveCount: 10,
    waveAmplitude: 2,
    phaseRad: 0,
  });
  const dist = Math.hypot(peak.x - 24, peak.y - 24);
  assert.ok(Math.abs(dist - 22) < 0.05, `Expected radial crest ~22, got ${dist}`);
});

test('buildRemainingTrackPath and getProgressIndicatorDot return bounded geometry', () => {
  const rem = buildRemainingTrackPath(24, 24, 20, 60);
  assert.ok(rem.startsWith('M '));
  assert.equal(buildRemainingTrackPath(24, 24, 20, 100), '');

  const startDot = getProgressIndicatorDot({
    cx: 24,
    cy: 24,
    radius: 20,
    progressPercent: 0,
    waveAmplitude: 0,
  });
  assert.deepEqual(startDot, { x: 24, y: 4 });
});
