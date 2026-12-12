import type { MusicTrack } from '../types/media';
import { formatDuration } from './parsers';

export const RECENT_SEARCH_QUERIES_KEY = 'euthopiar_recent_searches_v1';
export const RECENT_SEARCH_TRACKS_KEY = 'euthopiar_recent_search_tracks_v1';

export const DEFAULT_RECENT_QUERIES = [
  'love story',
  'shape of you',
  'blinding lights remix',
];

export function pushRecentSearchQuery(
  existing: string[],
  query: string,
  limit = 10
): string[] {
  const clean = query.trim();
  if (!clean) return existing;
  const lower = clean.toLowerCase();
  return [clean, ...existing.filter((item) => item.trim().toLowerCase() !== lower)].slice(
    0,
    limit
  );
}

export function pushRecentSearchTrack(
  existing: MusicTrack[],
  track: MusicTrack,
  limit = 15
): MusicTrack[] {
  const key = track.videoId ? `yt:${track.videoId}` : track.id;
  const filtered = existing.filter((item) => {
    const itemKey = item.videoId ? `yt:${item.videoId}` : item.id;
    return itemKey !== key && item.id !== track.id;
  });
  return [track, ...filtered].slice(0, limit);
}

export function formatSearchTrackSubtitle(track: MusicTrack): string {
  const artist = track.artist?.trim() || 'YouTube Music';
  if (track.durationSec > 0) {
    return `${artist} · ${formatDuration(track.durationSec)}`;
  }
  if (track.playsLabel && track.playsLabel !== 'YouTube Music') {
    return `${artist} · ${track.playsLabel}`;
  }
  return artist;
}

export function buildSearchRadioQueue(
  selected: MusicTrack,
  primaryQueue: MusicTrack[],
  relatedTracks: MusicTrack[]
): MusicTrack[] {
  const seen = new Set<string>();
  const keyOf = (t: MusicTrack) => (t.videoId ? `yt:${t.videoId}` : t.id);
  const result: MusicTrack[] = [];

  for (const item of [selected, ...relatedTracks, ...primaryQueue]) {
    const k = keyOf(item);
    if (seen.has(k) || seen.has(item.id)) continue;
    seen.add(k);
    seen.add(item.id);
    result.push(item);
  }
  return result;
}
