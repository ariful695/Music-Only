import type {
  DynamicTrackTheme,
  ExtractedArtworkAnalysis,
  PaletteStyleName,
  PlayerBackgroundStyle,
} from '../types/media';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

export interface DynamicThemeOptions {
  backgroundStyle?: PlayerBackgroundStyle;
  monochromeControls?: boolean;
  isArtworkBright?: boolean;
  gradientColors?: [string, string, string];
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 24, g: 24, b: 27 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixRgb(a: RgbColor, b: RgbColor, weightB: number): RgbColor {
  const t = Math.max(0, Math.min(1, weightB));
  return {
    r: a.r * (1 - t) + b.r * t,
    g: a.g * (1 - t) + b.g * t,
    b: a.b * (1 - t) + b.b * t,
  };
}

export function rgbToHsv({ r, g, b }: RgbColor): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    } else if (max === gn) {
      h = ((bn - rn) / d + 2) * 60;
    } else {
      h = ((rn - gn) / d + 4) * 60;
    }
  }
  const s = max === 0 ? 0 : d / max;
  return { h: (h + 360) % 360, s, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hue < 60) {
    rn = c;
    gn = x;
  } else if (hue < 120) {
    rn = x;
    gn = c;
  } else if (hue < 180) {
    gn = c;
    bn = x;
  } else if (hue < 240) {
    gn = x;
    bn = c;
  } else if (hue < 300) {
    rn = x;
    bn = c;
  } else {
    rn = c;
    bn = x;
  }
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

export function rgbToHsl({ r, g, b }: RgbColor): { h: number; s: number; l: number } {
  const { h, s: valueSat, v: max } = rgbToHsv({ r, g, b });
  const l = max * (1 - valueSat / 2);
  const denom = 1 - Math.abs(2 * l - 1);
  const s = denom <= 1e-5 ? 0 : (max * valueSat) / denom;
  return { h, s, l };
}

/**
 * Computes perceptual CIELAB chroma (~equivalent to HCT chroma for Neutral/TonalSpot/Vibrant routing).
 */
export function approximateChroma(rgb: RgbColor): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = lin(rgb.r);
  const g = lin(rgb.g);
  const b = lin(rgb.b);
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
  const z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  const aStar = 500 * (fx - fy);
  const bStar = 200 * (fy - fz);
  return Math.hypot(aStar, bStar);
}

/**
 * Mirrors Metrolist `dynamicArtworkPaletteStyle`: classifies seed color chroma into
 * Neutral (<14), TonalSpot (14..44), or Vibrant (>=44).
 */
export function classifyPaletteStyle(rgb: RgbColor): PaletteStyleName {
  const chroma = approximateChroma(rgb);
  if (chroma < 14) return 'Neutral';
  if (chroma < 44) return 'TonalSpot';
  return 'Vibrant';
}

export function relativeLuminance({ r, g, b }: RgbColor): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: RgbColor, b: RgbColor): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const bright = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * Mirrors Metrolist `PlayerColorExtractor.isAllowedColor`:
 * filters out near-black/near-white pixels and washed-out pale skin tones (10..37 deg hue with s <= 0.35).
 */
export function isAllowedPlayerColor(rgb: RgbColor): boolean {
  const { h, s, l } = rgbToHsl(rgb);
  if (l <= 0.05 || l >= 0.95) return false;
  if (h >= 10 && h <= 37 && s <= 0.35) return false;
  return true;
}

/**
 * Mirrors Metrolist `PlayerColorExtractor.enhanceColorVividness`.
 */
export function enhanceColorVividness(rgb: RgbColor, saturationFactor: number): RgbColor {
  const hsv = rgbToHsv(rgb);
  return hsvToRgb(
    hsv.h,
    Math.min(1, hsv.s * saturationFactor),
    Math.max(0.4, Math.min(0.85, hsv.v * 0.9))
  );
}

/**
 * Mirrors Metrolist `CommonTheme.getGradientColors`: builds 3 harmonious dark gradient stops.
 */
export function getMetrolistGradientStops(accentRgb: RgbColor): [string, string, string] {
  const hsv = rgbToHsv(accentRgb);
  const c1 = hsvToRgb(hsv.h, Math.max(hsv.s, 0.7), 0.42);
  const c2 = hsvToRgb((hsv.h + 28) % 360, Math.max(0.38, Math.min(0.58, hsv.s)), 0.22);
  const c3 = hsvToRgb((hsv.h - 28 + 360) % 360, Math.max(0.28, Math.min(0.48, hsv.s)), 0.09);
  return [rgbToHex(c1), rgbToHex(c2), rgbToHex(c3)];
}

/**
 * Ensures a button/accent fill satisfies minimum contrast against both its foreground text (>= 4.5)
 * and its backdrop surface (>= 2.8), adjusting lightness of the ACTUAL hue step-by-step.
 * NEVER swaps the hue with an arbitrary fallback color like cyan!
 */
export function ensureAccessibleAccent(
  candidate: RgbColor,
  surface: RgbColor,
  isDarkBackdrop: boolean
): { primary: RgbColor; onPrimary: RgbColor } {
  const white: RgbColor = { r: 255, g: 255, b: 255 };
  const black: RgbColor = { r: 9, g: 9, b: 11 };

  let current = candidate;
  for (let step = 0; step < 14; step++) {
    const surfaceRatio = contrastRatio(current, surface);
    const bestText = contrastRatio(current, black) >= contrastRatio(current, white) ? black : white;
    const textRatio = contrastRatio(current, bestText);
    if (surfaceRatio >= 2.8 && textRatio >= 4.5) {
      return { primary: current, onPrimary: bestText };
    }
    // Shift luminance along the track's own hue without altering its color family
    current = isDarkBackdrop ? mixRgb(current, white, 0.12) : mixRgb(current, black, 0.12);
  }
  const finalText = contrastRatio(current, black) >= contrastRatio(current, white) ? black : white;
  return { primary: current, onPrimary: finalText };
}

/**
 * Generates an authentic Metrolist Material 3 Expressive DynamicTrackTheme from artwork colors:
 *  - Faithful preservation of the artwork's dominant hue for buttons, seekbars, and mini player
 *  - Tone 80/85 primary pill in dark mode matching Metrolist Compose implementation
 *  - Tactile dark slate container tints for mini-player capsule and secondary buttons
 *  - Guaranteed WCAG AA contrast (text >= 4.5, accent vs backdrop >= 2.8) without cyan replacement
 */
export function buildDynamicTrackTheme(
  paletteHexes: [string, string, string],
  preferLight = false,
  options: DynamicThemeOptions = {}
): DynamicTrackTheme {
  const backgroundStyle: PlayerBackgroundStyle = options.backgroundStyle ?? 'blur';
  const monochromeControls = Boolean(options.monochromeControls);

  const dominant = hexToRgb(paletteHexes[0]);
  const vibrant = hexToRgb(paletteHexes[1]);
  const accent = hexToRgb(paletteHexes[2]);

  // Seed selection: prefer vibrant if chromatic enough, otherwise dominant
  const seedRgb = approximateChroma(vibrant) >= approximateChroma(dominant) ? vibrant : dominant;
  const paletteStyle = classifyPaletteStyle(seedRgb);
  const isNeutral = paletteStyle === 'Neutral';

  // In Metrolist, gradient and blurred artwork backdrops sit over a dark scrim so controls read crisply
  const adaptiveBackdrop = backgroundStyle !== 'solid';
  const isLight = backgroundStyle === 'solid' ? Boolean(preferLight) : false;

  const white: RgbColor = { r: 255, g: 255, b: 255 };
  const offWhite: RgbColor = { r: 248, g: 250, b: 252 };
  const ink: RgbColor = { r: 24, g: 20, b: 14 };
  const darkBackdrop: RgbColor = { r: 5, g: 5, b: 7 };

  const gradientStops: [string, string, string] = options.gradientColors
    ? options.gradientColors
    : isNeutral
      ? ['#282C35', '#16191E', '#08090B']
      : getMetrolistGradientStops(seedRgb);

  if (isLight) {
    const surfaceRgb = isNeutral ? { r: 246, g: 245, b: 243 } : mixRgb(dominant, white, 0.6);
    const containerRgb = isNeutral ? { r: 233, g: 231, b: 229 } : mixRgb(dominant, white, 0.44);
    const containerHighRgb = isNeutral ? { r: 222, g: 220, b: 218 } : mixRgb(dominant, white, 0.32);

    const rawPrimary = monochromeControls
      ? { r: 10, g: 10, b: 10 }
      : isNeutral
        ? { r: 24, g: 24, b: 27 }
        : mixRgb(seedRgb, ink, paletteStyle === 'Vibrant' ? 0.38 : 0.48);

    const { primary: primaryRgb, onPrimary: onPrimaryRgb } = monochromeControls
      ? { primary: { r: 10, g: 10, b: 10 }, onPrimary: white }
      : ensureAccessibleAccent(rawPrimary, surfaceRgb, false);

    const secondaryContainer = monochromeControls
      ? 'rgba(0, 0, 0, 0.14)'
      : rgbToHex(containerRgb);
    const onSecondaryContainer = rgbToHex(ink);

    return {
      isLight: true,
      paletteStyle,
      adaptiveBackdrop: false,
      backgroundStyle,
      surface: rgbToHex(surfaceRgb),
      surfaceContainer: rgbToHex(containerRgb),
      surfaceContainerHigh: rgbToHex(containerHighRgb),
      secondaryContainer,
      onSecondaryContainer,
      primary: rgbToHex(primaryRgb),
      onPrimary: rgbToHex(onPrimaryRgb),
      primaryContainer: rgbToHex(mixRgb(accent, white, 0.6)),
      onPrimaryContainer: rgbToHex(ink),
      onSurface: '#18140E',
      onSurfaceMuted: '#4A4133',
      outline: 'rgba(24, 20, 14, 0.14)',
      gradientStops,
    };
  }

  // Dark / Blur / Gradient Theme (Default Metrolist Player Theme)
  // Adaptive monochrome fallback for users who explicitly enable monochrome mode
  if (monochromeControls) {
    return {
      isLight: false,
      paletteStyle,
      adaptiveBackdrop,
      backgroundStyle,
      surface: '#000000',
      surfaceContainer: 'rgba(255, 255, 255, 0.14)',
      surfaceContainerHigh: 'rgba(255, 255, 255, 0.20)',
      secondaryContainer: 'rgba(255, 255, 255, 0.16)',
      onSecondaryContainer: '#FFFFFF',
      primary: '#FFFFFF',
      onPrimary: '#09090B',
      primaryContainer: 'rgba(255, 255, 255, 0.22)',
      onPrimaryContainer: '#FFFFFF',
      onSurface: '#FFFFFF',
      onSurfaceMuted: 'rgba(255, 255, 255, 0.72)',
      outline: 'rgba(255, 255, 255, 0.16)',
      gradientStops,
    };
  }

  // Metrolist Dynamic Artwork Tint:
  // Tone 80/85 Primary: Light, high-chroma tint of the artwork's actual seed color
  const mixWeight = paletteStyle === 'Vibrant' ? 0.32 : paletteStyle === 'TonalSpot' ? 0.44 : 0.54;
  const rawPrimary = mixRgb(seedRgb, offWhite, mixWeight);

  // Guarantee contrast against dark backdrop (#000000 / dark scrim)
  const { primary: primaryRgb, onPrimary: onPrimaryRgb } = ensureAccessibleAccent(
    rawPrimary,
    darkBackdrop,
    true
  );

  // Metrolist Container Tones: dark charcoal/slate tinted with the artwork dominant hue
  // (matches user screenshots where the mini-player capsule is #35373F / #383A42 and prev/next is #262933)
  const containerHighRgb = mixRgb(dominant, { r: 35, g: 37, b: 44 }, 0.72);
  const secondaryContainerRgb = mixRgb(dominant, { r: 42, g: 45, b: 54 }, 0.62);
  const containerRgb = mixRgb(dominant, { r: 24, g: 26, b: 32 }, 0.82);

  return {
    isLight: false,
    paletteStyle,
    adaptiveBackdrop,
    backgroundStyle,
    surface: '#000000',
    surfaceContainer: rgbToHex(containerRgb),
    surfaceContainerHigh: rgbToHex(containerHighRgb),
    secondaryContainer: rgbToHex(secondaryContainerRgb),
    onSecondaryContainer: '#F1F5F9',
    primary: rgbToHex(primaryRgb),
    onPrimary: rgbToHex(onPrimaryRgb),
    primaryContainer: rgbToHex(mixRgb(accent, { r: 20, g: 22, b: 28 }, 0.6)),
    onPrimaryContainer: '#FFFFFF',
    onSurface: '#F8FAFC',
    onSurfaceMuted: 'rgba(241, 245, 249, 0.72)',
    outline: 'rgba(255, 255, 255, 0.14)',
    gradientStops,
  };
}

/**
 * Full Metrolist-grade pixel analyzer:
 *  - Downsamples evenly up to ~10,000 samples
 *  - Measures Rec.601 brightness (`isArtworkBright >= 160`)
 *  - Filters near-black, near-white, and muddy skin tones (`isAllowedPlayerColor`)
 *  - Scores vibrant accents (`population * (sat + val) * vibrancyBonus` + perceptual chroma)
 *  - Computes enhanced gradient stops `[primary, c2, c3]`
 */
export function extractArtworkAnalysis(pixels: Uint8ClampedArray): ExtractedArtworkAnalysis {
  if (pixels.length < 4) {
    return {
      paletteColors: ['#06B6D4', '#22D3EE', '#0E7490'],
      gradientColors: ['#0E7490', '#083344', '#020617'],
      isArtworkBright: false,
      seedChroma: 48,
    };
  }

  const totalPixels = Math.floor(pixels.length / 4);
  const step = Math.max(4, Math.floor(totalPixels / 2500) * 4);

  let opaqueCount = 0;
  let luminanceSum = 0;

  interface Bucket {
    rSum: number;
    gSum: number;
    bSum: number;
    count: number;
  }

  const filteredBuckets = new Map<string, Bucket>();
  const allBuckets = new Map<string, Bucket>();

  for (let i = 0; i < pixels.length - 3; i += step) {
    const a = pixels[i + 3];
    if (a < 128) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    opaqueCount += 1;
    luminanceSum += (r * 299 + g * 587 + b * 114) / 1000;

    // 16-step quantization keeps accents sharp without collapsing distinct tones
    const qr = Math.round(r / 16) * 16;
    const qg = Math.round(g / 16) * 16;
    const qb = Math.round(b / 16) * 16;
    const key = `${qr},${qg},${qb}`;

    const allExisting = allBuckets.get(key);
    if (allExisting) {
      allExisting.rSum += r;
      allExisting.gSum += g;
      allExisting.bSum += b;
      allExisting.count += 1;
    } else {
      allBuckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
    }

    if (isAllowedPlayerColor({ r, g, b })) {
      const existing = filteredBuckets.get(key);
      if (existing) {
        existing.rSum += r;
        existing.gSum += g;
        existing.bSum += b;
        existing.count += 1;
      } else {
        filteredBuckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
      }
    }
  }

  const isArtworkBright = opaqueCount > 0 && luminanceSum / opaqueCount >= 160;
  const activeBuckets = filteredBuckets.size > 0 ? filteredBuckets : allBuckets;

  const candidates = [...activeBuckets.values()].map((bucket) => {
    const rgb: RgbColor = {
      r: Math.round(bucket.rSum / bucket.count),
      g: Math.round(bucket.gSum / bucket.count),
      b: Math.round(bucket.bSum / bucket.count),
    };
    const hsv = rgbToHsv(rgb);
    const chroma = approximateChroma(rgb);
    const vibrancyBonus = hsv.s > 0.3 && hsv.v > 0.3 ? 1.5 : 1.0;
    const proportion = opaqueCount > 0 ? bucket.count / opaqueCount : 0;
    // Combines Metrolist PlayerColorExtractor weight + Material Score.score chroma weighting
    const weightScore = bucket.count * vibrancyBonus * (hsv.s + hsv.v);
    const materialScore = proportion * 70 + (chroma / 100) * 30;
    return { rgb, hsv, chroma, count: bucket.count, weightScore, materialScore };
  });

  candidates.sort((a, b) => b.count - a.count);
  const dominantEntry = candidates[0] ?? {
    rgb: { r: 14, g: 116, b: 144 },
    hsv: { h: 192, s: 0.9, v: 0.56 },
    chroma: 45,
    count: 1,
    weightScore: 1,
    materialScore: 1,
  };

  const vibrantEntry =
    [...candidates].sort((a, b) => b.weightScore - a.weightScore)[0] ?? dominantEntry;
  const scoredSeedEntry =
    [...candidates].sort((a, b) => b.materialScore - a.materialScore)[0] ?? vibrantEntry;

  const isVibrant =
    vibrantEntry.hsv.s > 0.22 && vibrantEntry.hsv.v > 0.2 && vibrantEntry.hsv.v < 0.92;
  const primaryCandidate = isVibrant ? vibrantEntry.rgb : dominantEntry.rgb;
  const enhancedPrimary = enhanceColorVividness(primaryCandidate, isVibrant ? 1.25 : 1.1);

  const secondaryCandidate =
    candidates.find((c) => c !== dominantEntry && c !== vibrantEntry)?.rgb ??
    candidates[1]?.rgb ??
    scoredSeedEntry.rgb;

  const seedRgb =
    scoredSeedEntry.chroma >= 14 ? scoredSeedEntry.rgb : vibrantEntry.rgb;
  const seedChroma = approximateChroma(seedRgb);

  const gradientColors: [string, string, string] =
    seedChroma < 14
      ? ['#282C35', '#16191E', '#08090B']
      : getMetrolistGradientStops(enhancedPrimary);

  return {
    paletteColors: [
      rgbToHex(dominantEntry.rgb),
      rgbToHex(seedRgb),
      rgbToHex(secondaryCandidate),
    ],
    gradientColors,
    isArtworkBright,
    seedChroma,
  };
}

/**
 * Extracts `[dominant, vibrantSeed, secondary]` hexes from raw RGBA pixel buffer.
 */
export function extractPaletteFromRgba(pixels: Uint8ClampedArray): [string, string, string] {
  return extractArtworkAnalysis(pixels).paletteColors;
}
