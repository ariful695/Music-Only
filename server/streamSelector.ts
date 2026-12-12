import type { LyricsProviderId } from '../src/types/media';

export const FULL_LENGTH_MIN_DURATION_SEC = 45;

export interface ResolvedAudioCandidate {
  url: string;
  mimeType: string;
  bitrate: number;
  durationSec?: number;
  provider: 'youtube' | 'saavn' | 'audius' | 'deezer' | 'itunes';
}

export interface SaavnSongCandidate {
  id?: string;
  name?: string;
  primaryArtists?: string;
  duration?: string | number;
  downloadUrl?: Array<{ quality?: string; link?: string; url?: string }>;
}

export interface AudiusTrackCandidate {
  id?: string;
  title?: string;
  duration?: number;
  user?: { name?: string };
}

export const VARIANT_TAGS = [
  'remix',
  'slowed',
  'reverb',
  'acoustic',
  'instrumental',
  'live',
  'sped up',
  'speed up',
  'edit',
  'extended',
  'orchestra',
  'orchestral',
  'cover',
  'karaoke',
  'nightcore',
  'club mix',
  'unplugged',
  'clean',
  'explicit',
  'acapella',
  'a cappella',
  'dub mix',
  'radio edit',
  'vip mix',
] as const;

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/**
 * Strips ONLY video/audio marketing clutter (Official Video, 4K, HD, MV, Visualizer),
 * strictly PRESERVING musical versions like (Remix), (Slowed + Reverb), Acoustic, Live, etc.
 */
export function stripVideoClutter(title: string): string {
  return (
    decodeHtmlEntities(title)
      .replace(/\[\s*(official\s*(music\s*)?video|official\s*audio|visualizer|lyric\s*video|4k|hd|mv|audio)\s*\]/gi, '')
      .replace(/\(\s*(official\s*(music\s*)?video|official\s*audio|visualizer|lyric\s*video|4k|hd|mv|audio)\s*\)/gi, '')
      .replace(/\|\s*(official\s*(music\s*)?video|official\s*audio|lyrics|hd|4k|mv)\s*$/gi, '')
      .replace(/[\-–—]\s*(official\s*(music\s*)?video|official\s*audio)\s*$/gi, '')
      .replace(/[~\-•·|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || decodeHtmlEntities(title).trim()
  );
}

/**
 * Strips brackets and version modifiers to obtain the canonical base track title
 * (useful for fallback lyrics search when version-specific lyrics are not present).
 */
export function getTrackCoreTitle(title: string): string {
  return (
    stripVideoClutter(title)
      .replace(/[\(\[][^\)\]]*[\)\]]/g, ' ')
      .replace(/\b(remix|slowed|reverb|acoustic|instrumental|live|sped\s*up|edit|orchestral?|cover)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim() || stripVideoClutter(title)
  );
}

/**
 * Alias for backward compatibility with existing tests and imports.
 * Delegates to stripVideoClutter so musical variant identifiers are never destroyed.
 */
export function cleanQueryTitle(title: string): string {
  return stripVideoClutter(title);
}

export function cleanQueryArtist(artist: string): string {
  return decodeHtmlEntities(artist).split(/[,&•·/]/)[0]?.trim() || decodeHtmlEntities(artist).trim();
}

export function normalizeMatchText(s: string): string {
  return decodeHtmlEntities(s)
    .toLowerCase()
    .replace(/[\(\)\[\]\-_,.'’!?:;~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractVariantTags(text: string): Set<string> {
  const norm = ` ${normalizeMatchText(text)} `;
  const found = new Set<string>();
  for (const tag of VARIANT_TAGS) {
    if (norm.includes(` ${tag} `)) {
      found.add(tag);
    }
  }
  return found;
}

export function extractArtists(artistStr: string): string[] {
  return decodeHtmlEntities(artistStr)
    .split(/[,&•·/+]|\bfeat\.?\b|\bft\.?\b/i)
    .map((s) => normalizeMatchText(s))
    .filter((s) => s.length > 1);
}

/**
 * Calculates a high-precision matching score between a stream/video candidate and target track.
 * Enforces:
 *  1. Strict variant matching (Remix vs Original separation with severe penalty on mismatch)
 *  2. Multi-artist / featured artist matching (e.g. ROSALÍA on The Weeknd remix)
 *  3. Core title token overlap
 *  4. Duration boundary enforcement when durationSec is provided
 */
export function tokenOverlapScore(
  candidateTitle: string,
  candidateArtist: string,
  targetTitle: string,
  targetArtist: string,
  targetDurationSec?: number,
  candidateDurationSec?: number
): number {
  const cFull = normalizeMatchText(candidateTitle);
  const tFull = normalizeMatchText(targetTitle);
  const cCore = normalizeMatchText(getTrackCoreTitle(candidateTitle));
  const tCore = normalizeMatchText(getTrackCoreTitle(targetTitle));
  const cArt = normalizeMatchText(candidateArtist);
  const tArt = normalizeMatchText(targetArtist);
  const cCombined = `${cFull} ${cArt}`.trim();

  // Core words check: Candidate must match the core title words
  const tCoreWords = tCore.split(' ').filter((w) => w.length > 1);
  if (tCoreWords.length > 0) {
    const hits = tCoreWords.filter((w) => cCore.includes(w)).length;
    // If not even half the core title words match, reject
    if (hits === 0 || hits / tCoreWords.length < 0.5) {
      return -50;
    }
  }

  let score = 0;

  // Title scoring
  if (cFull && cFull === tFull) {
    score += 24;
  } else if (cCore && cCore === tCore) {
    score += 14;
  } else {
    const words = tCore.split(' ').filter((w) => w.length > 1);
    const hits = words.filter((w) => cCore.includes(w)).length;
    if (words.length > 0) {
      score += Math.round((hits / words.length) * 10);
    }
  }

  // Strict Variant Matching (Remix, Slowed, Acoustic, Live, Instrumental, etc.)
  const tVariants = extractVariantTags(`${targetTitle} ${targetArtist}`);
  const cVariants = extractVariantTags(`${candidateTitle} ${candidateArtist}`);

  if (tVariants.size > 0) {
    // User requested a variant (e.g., Remix or Slowed)
    for (const tag of tVariants) {
      if (cVariants.has(tag)) {
        score += 22; // Strong bonus for matching variant tag
      } else {
        score -= 35; // Severe penalty: original song must NOT win when user asked for remix
      }
    }
  } else {
    // User requested original song without remix/slowed tags
    if (cVariants.size > 0) {
      // Candidate is a remix/live/slowed when original was requested
      score -= 35;
    }
  }

  // Artist & Collaboration Matching
  const tArtists = extractArtists(targetArtist);
  const cArtists = extractArtists(candidateArtist);

  if (tArtists.length > 0) {
    const primaryTarget = tArtists[0];
    const primaryCandidate = cArtists[0] ?? '';

    // Primary artist match
    if (primaryCandidate && (primaryCandidate === primaryTarget || cArt.includes(primaryTarget))) {
      score += 12;
    } else if (primaryTarget && cCombined.includes(primaryTarget)) {
      score += 8;
    } else {
      score -= 15; // Primary artist mismatch penalty
    }

    // Featured / Collaboration artist check (e.g. ROSALÍA on The Weeknd remix)
    if (tArtists.length > 1) {
      for (let i = 1; i < tArtists.length; i++) {
        const feat = tArtists[i];
        if (cCombined.includes(feat)) {
          score += 14;
        } else {
          score -= 10;
        }
      }
    }
  }

  // Duration proximity check when both are provided
  if (
    targetDurationSec &&
    candidateDurationSec &&
    targetDurationSec > 0 &&
    candidateDurationSec > 0
  ) {
    const delta = Math.abs(targetDurationSec - candidateDurationSec);
    if (delta <= 6) {
      score += 8;
    } else if (delta <= 18) {
      score += 4;
    } else if (delta > 45) {
      score -= 25; // Drastic length difference: likely wrong edit or wrong track
    }
  }

  return score;
}

export function selectBestSaavnStream(
  results: SaavnSongCandidate[],
  targetTitle: string,
  targetArtist: string,
  options: { requireFullLength?: boolean; minScore?: number; targetDurationSec?: number } = {}
): ResolvedAudioCandidate | null {
  const requireFullLength = options.requireFullLength ?? true;
  const minScore = options.minScore ?? 12;

  const scored = results
    .map((item) => {
      const durationSec = Number(item.duration ?? 0);
      const links = (item.downloadUrl ?? [])
        .map((d) => ({
          url: (d.link || d.url || '').trim(),
          kbps: Number.parseInt(String(d.quality || '128').replace(/\D/g, ''), 10) || 128,
        }))
        .filter((d) => d.url.startsWith('https://'))
        .sort((a, b) => b.kbps - a.kbps);

      const bestLink = links[0];
      const title = decodeHtmlEntities(item.name || '');
      const artist = decodeHtmlEntities(item.primaryArtists || '');
      const score = tokenOverlapScore(
        title,
        artist,
        targetTitle,
        targetArtist,
        options.targetDurationSec,
        durationSec
      );
      return { item, durationSec, bestLink, score };
    })
    .filter((entry) => {
      if (!entry.bestLink) return false;
      if (requireFullLength && (!Number.isFinite(entry.durationSec) || entry.durationSec < FULL_LENGTH_MIN_DURATION_SEC)) {
        return false;
      }
      return entry.score >= minScore;
    })
    .sort((a, b) => b.score - a.score || b.durationSec - a.durationSec);

  const chosen = scored[0];
  if (!chosen || !chosen.bestLink) return null;

  return {
    url: chosen.bestLink.url,
    mimeType: 'audio/mp4',
    bitrate: chosen.bestLink.kbps * 1000,
    durationSec: Math.round(chosen.durationSec),
    provider: 'saavn',
  };
}

export function selectBestAudiusStream(
  tracks: AudiusTrackCandidate[],
  targetTitle: string,
  targetArtist: string,
  options: { requireFullLength?: boolean; minScore?: number; targetDurationSec?: number } = {}
): ResolvedAudioCandidate | null {
  const requireFullLength = options.requireFullLength ?? true;
  const minScore = options.minScore ?? 12;

  const scored = tracks
    .filter((t) => Boolean(t.id))
    .map((t) => {
      const durationSec = Number(t.duration ?? 0);
      return {
        item: t,
        durationSec,
        score: tokenOverlapScore(
          t.title ?? '',
          t.user?.name ?? '',
          targetTitle,
          targetArtist,
          options.targetDurationSec,
          durationSec
        ),
      };
    })
    .filter((entry) => {
      if (requireFullLength && (!Number.isFinite(entry.durationSec) || entry.durationSec < FULL_LENGTH_MIN_DURATION_SEC)) {
        return false;
      }
      return entry.score >= minScore;
    })
    .sort((a, b) => b.score - a.score);

  const chosen = scored[0];
  if (!chosen || !chosen.item.id) return null;

  return {
    url: `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(chosen.item.id)}/stream?app_name=Metrolist`,
    mimeType: 'audio/mpeg',
    bitrate: 320000,
    durationSec: chosen.durationSec ? Math.round(chosen.durationSec) : undefined,
    provider: 'audius',
  };
}

const VALID_LYRICS_PROVIDERS: LyricsProviderId[] = [
  'lyprio',
  'betterlyrics',
  'lrcred',
  'unison',
  'lrclib',
  'kugou',
];

export function parseLyricsProvidersParam(raw?: string | null): LyricsProviderId[] {
  if (raw === undefined || raw === null) {
    return [...VALID_LYRICS_PROVIDERS];
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }
  const seen = new Set<LyricsProviderId>();
  const result: LyricsProviderId[] = [];
  for (const token of trimmed.split(',')) {
    const id = token.trim().toLowerCase() as LyricsProviderId;
    if (VALID_LYRICS_PROVIDERS.includes(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}
