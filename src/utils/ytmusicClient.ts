import type {
  ExtractedArtworkAnalysis,
  LyricLine,
  LyricsProviderId,
  MusicAlbum,
  MusicArtist,
  MusicTrack,
  TopSearchResult,
} from '../types/media';
import { buildAlbumArtDataUrl } from './artwork';
import { extractArtworkAnalysis } from './palette';

export interface YtHomeResponse {
  tracks: MusicTrack[];
  albums: MusicAlbum[];
  live: boolean;
}

export interface YtSearchResponse {
  topResult?: TopSearchResult | null;
  tracks: MusicTrack[];
  albums: MusicAlbum[];
  artists: MusicArtist[];
  live: boolean;
}

export interface YtSuggestionsResponse {
  suggestions: string[];
  recommendedTracks: MusicTrack[];
  live?: boolean;
}

export interface YtLyricsResponse {
  lyrics: LyricLine[];
  synced: boolean;
  wordSynced?: boolean;
  provider: string;
}

export interface YtStreamResponse {
  streamable: boolean;
  useIframe: boolean;
  videoId: string;
  fullLength?: boolean;
  provider?: string;
  audioUrl?: string;
  mimeType?: string;
  bitrate?: number;
  durationSec?: number;
}

export function buildProxiedImageUrl(
  rawUrl?: string,
  meta?: { title?: string; artist?: string; videoId?: string }
): string | null {
  const trimmed = rawUrl?.trim();
  if (trimmed) {
    if (trimmed.startsWith('/api/') || trimmed.startsWith('data:')) {
      return trimmed;
    }
    const normalized = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
    if (normalized.startsWith('https://')) {
      const qs = new URLSearchParams({ url: normalized });
      if (meta?.title) qs.set('title', meta.title);
      if (meta?.artist) qs.set('artist', meta.artist);
      if (meta?.videoId) qs.set('videoId', meta.videoId);
      return `/api/ytmusic/proxy-image?${qs.toString()}`;
    }
  }
  if (meta?.title || meta?.videoId) {
    const qs = new URLSearchParams();
    if (meta.title) qs.set('title', meta.title);
    if (meta.artist) qs.set('artist', meta.artist);
    if (meta.videoId) qs.set('videoId', meta.videoId);
    return `/api/ytmusic/artwork?${qs.toString()}`;
  }
  return null;
}

export function getTrackArtFallback(track: MusicTrack): string {
  return buildAlbumArtDataUrl(track.title, track.artist, track.artStyle, track.paletteColors);
}

export function getTrackArtSrc(track: MusicTrack): string {
  return (
    buildProxiedImageUrl(track.thumbnailUrl, {
      title: track.title,
      artist: track.artist,
      videoId: track.videoId,
    }) || getTrackArtFallback(track)
  );
}

export function getAlbumArtFallback(album: MusicAlbum): string {
  return buildAlbumArtDataUrl(album.title, album.artist, album.artStyle, album.paletteColors);
}

export function getAlbumArtSrc(album: MusicAlbum): string {
  return (
    buildProxiedImageUrl(album.thumbnailUrl, {
      title: album.title,
      artist: album.artist,
    }) || getAlbumArtFallback(album)
  );
}

export function getArtistArtSrc(artist: MusicArtist, fallbackTrack?: MusicTrack): string {
  return (
    buildProxiedImageUrl(artist.thumbnailUrl, {
      title: artist.name,
      artist: artist.name,
    }) || (fallbackTrack ? getTrackArtFallback(fallbackTrack) : '')
  );
}

export async function fetchYtHome(mood = 'All'): Promise<YtHomeResponse> {
  const res = await fetch(`/api/ytmusic/home?mood=${encodeURIComponent(mood)}`);
  if (!res.ok) throw new Error('Failed to load YouTube Music home');
  return (await res.json()) as YtHomeResponse;
}

export async function searchYtMusic(q: string, filter = 'All'): Promise<YtSearchResponse> {
  const res = await fetch(
    `/api/ytmusic/search?q=${encodeURIComponent(q)}&filter=${encodeURIComponent(filter)}`
  );
  if (!res.ok) throw new Error('Failed to search YouTube Music');
  return (await res.json()) as YtSearchResponse;
}

export async function fetchYtSuggestions(q: string): Promise<YtSuggestionsResponse> {
  const res = await fetch(`/api/ytmusic/suggestions?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error('Failed to load suggestions');
  return (await res.json()) as YtSuggestionsResponse;
}

export async function fetchYtAlbum(
  browseId: string
): Promise<{ album: MusicAlbum; tracks: MusicTrack[]; live: boolean }> {
  const res = await fetch(`/api/ytmusic/album?browseId=${encodeURIComponent(browseId)}`);
  if (!res.ok) throw new Error('Failed to load album');
  return (await res.json()) as { album: MusicAlbum; tracks: MusicTrack[]; live: boolean };
}

export async function fetchYtArtist(params: {
  browseId?: string;
  name?: string;
}): Promise<{ artist: MusicArtist; tracks: MusicTrack[]; albums: MusicAlbum[]; live: boolean }> {
  const qs = new URLSearchParams();
  if (params.browseId) qs.set('browseId', params.browseId);
  if (params.name) qs.set('name', params.name);
  const res = await fetch(`/api/ytmusic/artist?${qs.toString()}`);
  if (!res.ok) throw new Error('Failed to load artist');
  return (await res.json()) as {
    artist: MusicArtist;
    tracks: MusicTrack[];
    albums: MusicAlbum[];
    live: boolean;
  };
}

export async function fetchYtRelated(
  videoId: string
): Promise<{ tracks: MusicTrack[]; playlists: MusicAlbum[]; live: boolean }> {
  const res = await fetch(`/api/ytmusic/related?videoId=${encodeURIComponent(videoId)}`);
  if (!res.ok) throw new Error('Failed to load related tracks');
  return (await res.json()) as { tracks: MusicTrack[]; playlists: MusicAlbum[]; live: boolean };
}

export async function fetchYtLyrics(
  track: MusicTrack,
  providers?: LyricsProviderId[]
): Promise<YtLyricsResponse> {
  const qs = new URLSearchParams({
    title: track.title,
    artist: track.artist,
    durationSec: String(track.durationSec),
  });
  if (track.videoId) qs.set('videoId', track.videoId);
  if (providers !== undefined) qs.set('providers', providers.join(','));
  const res = await fetch(`/api/ytmusic/lyrics?${qs.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch lyrics');
  return (await res.json()) as YtLyricsResponse;
}

export async function fetchYtStreamMeta(
  videoId?: string,
  title?: string,
  artist?: string
): Promise<YtStreamResponse> {
  const qs = new URLSearchParams();
  if (videoId) qs.set('videoId', videoId);
  if (title) qs.set('title', title);
  if (artist) qs.set('artist', artist);
  const res = await fetch(`/api/ytmusic/stream?${qs.toString()}`);
  if (!res.ok) return { streamable: false, useIframe: Boolean(videoId), videoId: videoId || '' };
  return (await res.json()) as YtStreamResponse;
}

const analysisCache = new Map<string, ExtractedArtworkAnalysis>();

export async function extractArtworkAnalysisFromImageUrl(
  imageUrl: string
): Promise<ExtractedArtworkAnalysis | null> {
  if (!imageUrl || typeof window === 'undefined') return null;
  const cached = analysisCache.get(imageUrl);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, 96, 96);
        const { data } = ctx.getImageData(0, 0, 96, 96);
        const analysis = extractArtworkAnalysis(data);
        if (analysisCache.size >= 48) {
          const oldest = analysisCache.keys().next().value;
          if (oldest) analysisCache.delete(oldest);
        }
        analysisCache.set(imageUrl, analysis);
        resolve(analysis);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src =
      imageUrl.startsWith('/api/') || imageUrl.startsWith('data:')
        ? imageUrl
        : `/api/ytmusic/proxy-image?url=${encodeURIComponent(imageUrl)}`;
  });
}

export async function extractPaletteFromImageUrl(
  imageUrl: string
): Promise<[string, string, string] | null> {
  const analysis = await extractArtworkAnalysisFromImageUrl(imageUrl);
  return analysis ? analysis.paletteColors : null;
}
