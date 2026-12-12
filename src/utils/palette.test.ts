import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDynamicTrackTheme,
  classifyPaletteStyle,
  contrastRatio,
  extractArtworkAnalysis,
  extractPaletteFromRgba,
  hexToRgb,
  isAllowedPlayerColor,
} from './palette';

test('buildDynamicTrackTheme defaults to blur backdrop + Artwork Tint with WCAG AA contrast', () => {
  const defaultTheme = buildDynamicTrackTheme(['#DC2626', '#FB7185', '#7F1D1D'], false);
  assert.equal(defaultTheme.backgroundStyle, 'blur');
  assert.equal(defaultTheme.adaptiveBackdrop, true);
  assert.equal(defaultTheme.isLight, false);
  assert.notEqual(defaultTheme.primary, '#FFFFFF');

  const theme = buildDynamicTrackTheme(['#00B4D8', '#38BDF8', '#0284C7'], false);
  assert.equal(theme.isLight, false);
  assert.equal(theme.paletteStyle, 'TonalSpot');
  const vibrantTheme = buildDynamicTrackTheme(['#9F1239', '#E11D48', '#4C0519'], false);
  assert.equal(vibrantTheme.paletteStyle, 'Vibrant');
  const ratio = contrastRatio(hexToRgb(theme.onSurface), hexToRgb(theme.surface));
  assert.ok(ratio >= 4.5, `Expected contrast >= 4.5, got ${ratio}`);
  const btnRatio = contrastRatio(hexToRgb(theme.onPrimary), hexToRgb(theme.primary));
  assert.ok(btnRatio >= 4.5, `Expected primary button contrast >= 4.5, got ${btnRatio}`);
});

test('buildDynamicTrackTheme boosts dark primary seeds to stay legible over pure black', () => {
  const theme = buildDynamicTrackTheme(['#1E1B4B', '#312E81', '#09090B'], false);
  const surfaceContrast = contrastRatio(hexToRgb(theme.primary), hexToRgb(theme.surface));
  const textContrast = contrastRatio(hexToRgb(theme.primary), hexToRgb(theme.onPrimary));
  assert.ok(surfaceContrast >= 2.8, `Expected primary vs black >= 2.8, got ${surfaceContrast}`);
  assert.ok(textContrast >= 4.5, `Expected primary vs onPrimary >= 4.5, got ${textContrast}`);
});

test('buildDynamicTrackTheme maintains WCAG AA >= 4.5 contrast in solid light warm-gold mode', () => {
  const theme = buildDynamicTrackTheme(['#EAB308', '#CA8A04', '#A16207'], true, {
    backgroundStyle: 'solid',
  });
  assert.equal(theme.isLight, true);
  const ratio = contrastRatio(hexToRgb(theme.onSurface), hexToRgb(theme.surface));
  assert.ok(ratio >= 4.5, `Expected light surface contrast >= 4.5, got ${ratio}`);
  const btnRatio = contrastRatio(hexToRgb(theme.onPrimary), hexToRgb(theme.primary));
  assert.ok(btnRatio >= 4.5, `Expected light primary button contrast >= 4.5, got ${btnRatio}`);
});

test('buildDynamicTrackTheme switches to adaptive monochrome white/black buttons over gradient/blur backdrop', () => {
  const theme = buildDynamicTrackTheme(['#DC2626', '#FB7185', '#7F1D1D'], false, {
    backgroundStyle: 'blur',
    monochromeControls: true,
  });
  assert.equal(theme.adaptiveBackdrop, true);
  assert.equal(theme.primary, '#FFFFFF');
  assert.equal(theme.onPrimary, '#09090B');
  assert.equal(theme.onSecondaryContainer, '#FFFFFF');
});

test('classifyPaletteStyle routes grayscale to Neutral and saturated hues to Vibrant', () => {
  assert.equal(classifyPaletteStyle({ r: 160, g: 160, b: 164 }), 'Neutral');
  assert.equal(classifyPaletteStyle({ r: 225, g: 29, b: 72 }), 'Vibrant');
});

test('isAllowedPlayerColor filters near-black, near-white, and muddy brown hues', () => {
  assert.equal(isAllowedPlayerColor({ r: 4, g: 4, b: 4 }), false);
  assert.equal(isAllowedPlayerColor({ r: 252, g: 252, b: 252 }), false);
  assert.equal(isAllowedPlayerColor({ r: 120, g: 85, b: 60 }), false); // muted brown hue
  assert.equal(isAllowedPlayerColor({ r: 14, g: 165, b: 233 }), true);
});

test('extractPaletteFromRgba identifies dominant cyan pixels and detects bright vs dark covers', () => {
  const pixels = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 12;
    pixels[i + 1] = 180;
    pixels[i + 2] = 220;
    pixels[i + 3] = 255;
  }
  const [dominant] = extractPaletteFromRgba(pixels);
  const rgb = hexToRgb(dominant);
  assert.ok(rgb.b > rgb.r && rgb.g > rgb.r);

  const brightPixels = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < brightPixels.length; i += 4) {
    brightPixels[i] = 230;
    brightPixels[i + 1] = 220;
    brightPixels[i + 2] = 180;
    brightPixels[i + 3] = 255;
  }
  const brightAnalysis = extractArtworkAnalysis(brightPixels);
  assert.equal(brightAnalysis.isArtworkBright, true);
});

test('buildDynamicTrackTheme preserves authentic dominant hue family without foreign fallback', () => {
  // Red track (The Weeknd): Dominant & Seed are crimson red
  const redTheme = buildDynamicTrackTheme(['#DC2626', '#F87171', '#7F1D1D'], false);
  const redRgb = hexToRgb(redTheme.primary);
  assert.ok(redRgb.r > redRgb.b && redRgb.r > redRgb.g, `Expected red primary to have r > b and r > g, got ${redTheme.primary}`);

  // Cool slate portrait (Indila - Love Story)
  const slateTheme = buildDynamicTrackTheme(['#4A505E', '#A8B3C7', '#252932'], false);
  const slateRgb = hexToRgb(slateTheme.primary);
  // Should be a balanced light cool slate (r ~ 190..215, g ~ 200..220, b ~ 210..235), NOT cyan '#38BDF8'
  assert.notEqual(slateTheme.primary.toLowerCase(), '#38bdf8');
  assert.ok(slateRgb.r > 160 && slateRgb.b > 160, `Expected light slate primary, got ${slateTheme.primary}`);

  // Warm Amber / Gold track (TURU R9)
  const goldTheme = buildDynamicTrackTheme(['#D97706', '#F59E0B', '#78350F'], false);
  const goldRgb = hexToRgb(goldTheme.primary);
  assert.ok(goldRgb.r > goldRgb.b && goldRgb.g > goldRgb.b, `Expected warm amber/gold primary, got ${goldTheme.primary}`);
});

