import type { ExtractedArtworkAnalysis, MusicTrack } from '../types/media';

const STORAGE_KEY = 'euthopiar_palette_cache_v2';

// Pre-seeded high-accuracy Metrolist-grade palettes for catalog tracks
const PRESET_ANALYSES: Record<string, ExtractedArtworkAnalysis> = {
  // Indila - Love Story: Cool Slate / Monochrome Portrait (mirrors user Metrolist screenshot)
  'trk-love-story': {
    paletteColors: ['#4A505E', '#A8B3C7', '#252932'],
    gradientColors: ['#282C35', '#16191E', '#08090B'],
    isArtworkBright: false,
    seedChroma: 16,
  },
  K5KAc5CoCuk: {
    paletteColors: ['#4A505E', '#A8B3C7', '#252932'],
    gradientColors: ['#282C35', '#16191E', '#08090B'],
    isArtworkBright: false,
    seedChroma: 16,
  },
  // Ed Sheeran - Shape of You: Vivid Cyan / Azure
  'trk-shape': {
    paletteColors: ['#0284C7', '#38BDF8', '#0369A1'],
    gradientColors: ['#0E7490', '#083344', '#020617'],
    isArtworkBright: false,
    seedChroma: 54,
  },
  JGwWNGJdvx8: {
    paletteColors: ['#0284C7', '#38BDF8', '#0369A1'],
    gradientColors: ['#0E7490', '#083344', '#020617'],
    isArtworkBright: false,
    seedChroma: 54,
  },
  // The Weeknd - Blinding Lights: Crimson Red / Rose
  'trk-blinding': {
    paletteColors: ['#DC2626', '#F87171', '#7F1D1D'],
    gradientColors: ['#7F1D1D', '#450A0A', '#0B0203'],
    isArtworkBright: false,
    seedChroma: 58,
  },
  Soly0ne467M: {
    paletteColors: ['#DC2626', '#F87171', '#7F1D1D'],
    gradientColors: ['#7F1D1D', '#450A0A', '#0B0203'],
    isArtworkBright: false,
    seedChroma: 58,
  },
  fHI8X4OXluQ: {
    paletteColors: ['#DC2626', '#F87171', '#7F1D1D'],
    gradientColors: ['#7F1D1D', '#450A0A', '#0B0203'],
    isArtworkBright: false,
    seedChroma: 58,
  },
  // TURU R9 - Phonk / Slowed: Warm Amber Gold
  'trk-turu': {
    paletteColors: ['#D97706', '#F59E0B', '#78350F'],
    gradientColors: ['#78350F', '#451A03', '#0E0601'],
    isArtworkBright: false,
    seedChroma: 48,
  },
  // FUNK POWER
  'trk-funk-power': {
    paletteColors: ['#C2410C', '#FB923C', '#7C2D12'],
    gradientColors: ['#7C2D12', '#431407', '#0E0402'],
    isArtworkBright: false,
    seedChroma: 46,
  },
};

const memoryCache = new Map<string, ExtractedArtworkAnalysis>();

function loadPersistedCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, ExtractedArtworkAnalysis>;
    for (const [k, v] of Object.entries(parsed)) {
      if (v && Array.isArray(v.paletteColors) && v.paletteColors.length >= 3) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore storage parse error
  }
}

function persistCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, ExtractedArtworkAnalysis> = {};
    for (const [k, v] of memoryCache.entries()) {
      obj[k] = v;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage write error
  }
}

// Initialise memory cache on module load
loadPersistedCache();

export function getCachedTrackAnalysis(
  track: Partial<MusicTrack>
): ExtractedArtworkAnalysis | null {
  const keys: string[] = [];
  if (track.videoId) keys.push(track.videoId);
  if (track.id) keys.push(track.id);
  if (track.thumbnailUrl) keys.push(track.thumbnailUrl);
  if (track.title && track.artist) {
    keys.push(`${track.title.toLowerCase()}|||${track.artist.toLowerCase()}`);
  }

  for (const k of keys) {
    const hit = memoryCache.get(k) || PRESET_ANALYSES[k];
    if (hit) return hit;
  }
  return null;
}

export function cacheTrackAnalysis(
  track: Partial<MusicTrack>,
  analysis: ExtractedArtworkAnalysis
): void {
  if (!analysis || !Array.isArray(analysis.paletteColors) || analysis.paletteColors.length < 3) {
    return;
  }
  const keys: string[] = [];
  if (track.videoId) keys.push(track.videoId);
  if (track.id) keys.push(track.id);
  if (track.thumbnailUrl) keys.push(track.thumbnailUrl);
  if (track.title && track.artist) {
    keys.push(`${track.title.toLowerCase()}|||${track.artist.toLowerCase()}`);
  }

  for (const k of keys) {
    memoryCache.set(k, analysis);
  }
  if (memoryCache.size > 200) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  persistCache();
}
