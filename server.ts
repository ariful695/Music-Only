import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  cleanQueryArtist,
  cleanQueryTitle,
  decodeHtmlEntities,
  getTrackCoreTitle,
  parseLyricsProvidersParam,
  selectBestAudiusStream,
  selectBestSaavnStream,
  stripVideoClutter,
  tokenOverlapScore,
  type AudiusTrackCandidate,
  type SaavnSongCandidate,
} from './server/streamSelector';
import {
  mergeSearchRecommendations,
  parseInnerTubeAlbumDetail,
  parseInnerTubeAlbums,
  parseInnerTubeArtistDetail,
  parseInnerTubeArtists,
  parseInnerTubeSuggestions,
  parseInnerTubeTopResult,
  parseInnerTubeTracks,
  parseLrcSyncedLyrics,
  parseTtmlLyrics,
} from './server/ytmusicParsers';
import { SEED_ALBUMS, SEED_TRACKS } from './src/data/catalog';
import type { LyricLine, LyricsProviderId } from './src/types/media';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const YTM_BASE = 'https://music.youtube.com/youtubei/v1';

const WEB_REMIX_CONTEXT = {
  client: {
    clientName: 'WEB_REMIX',
    clientVersion: '1.20250115.01.00',
    hl: 'en',
    gl: 'US',
  },
};

const ANDROID_VR_CONTEXT = {
  client: {
    clientName: 'ANDROID_VR',
    clientVersion: '1.60.19',
    deviceMake: 'Oculus',
    deviceModel: 'Quest 3',
    androidSdkVersion: 32,
    hl: 'en',
    gl: 'US',
  },
};

const IOS_CONTEXT = {
  client: {
    clientName: 'IOS',
    clientVersion: '19.45.4',
    deviceModel: 'iPhone16,2',
    hl: 'en',
    gl: 'US',
  },
};

const SEARCH_FILTER_PARAMS: Record<string, string | undefined> = {
  All: undefined,
  Songs: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV',
  Tracks: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV',
  Videos: 'EgWKAQIQAWoMEAMQBBAJEAoQBRAV',
  Albums: 'EgWKAQIYAWoMEAMQBBAJEAoQBRAV',
  Artists: 'EgWKAQIgAWoMEAMQBBAJEAoQBRAV',
  Playlists: 'EgWKAQIoAWoMEAMQBBAJEAoQBRAV',
};

const MOOD_QUERY_MAP: Record<string, string> = {
  Energize: 'high energy pop dance hits',
  Relax: 'chill lofi acoustic relax music',
  Workout: 'gym workout phonk hip hop hits',
  Focus: 'deep focus ambient instrumental',
  Commute: 'top hits radio mix driving',
  Party: 'party dance club hits remix',
};

interface CachedStream {
  url: string;
  mimeType: string;
  bitrate: number;
  durationSec?: number;
  provider: 'youtube' | 'saavn' | 'audius' | 'deezer' | 'itunes';
  expiresAt: number;
}

interface CachedImage {
  contentType: string;
  buf: Buffer;
  expiresAt: number;
}

const streamCache = new Map<string, CachedStream>();
const imageCache = new Map<string, CachedImage>();
const artworkUrlCache = new Map<string, { url: string; expiresAt: number }>();
const videoIdCache = new Map<string, { videoId: string; expiresAt: number }>();

function setBoundedMap<K, V>(map: Map<K, V>, key: K, val: V, maxSize = 200) {
  if (map.size >= maxSize) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
  map.set(key, val);
}

async function postInnerTube(
  endpoint: string,
  body: Record<string, unknown>,
  clientMode: 'web' | 'android_vr' | 'ios' = 'web'
): Promise<Record<string, unknown>> {
  const context =
    clientMode === 'android_vr'
      ? ANDROID_VR_CONTEXT
      : clientMode === 'ios'
        ? IOS_CONTEXT
        : WEB_REMIX_CONTEXT;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept-Language': 'en-US,en;q=0.9',
  };
  if (clientMode === 'web') {
    headers['User-Agent'] =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    headers['Origin'] = 'https://music.youtube.com';
    headers['Referer'] = 'https://music.youtube.com/';
    headers['X-Goog-Api-Format-Version'] = '1';
  } else if (clientMode === 'ios') {
    headers['User-Agent'] = 'com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X)';
  } else {
    headers['User-Agent'] = 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip';
  }

  const res = await fetch(`${YTM_BASE}/${endpoint}?prettyPrint=false`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ context, ...body }),
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) {
    throw new Error(`InnerTube ${endpoint} returned ${res.status}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

function isAllowedImageHost(hostname: string): boolean {
  return (
    hostname === 'i.ytimg.com' ||
    hostname === 'i9.ytimg.com' ||
    hostname.endsWith('.ytimg.com') ||
    hostname.endsWith('.googleusercontent.com') ||
    hostname.endsWith('.ggpht.com') ||
    hostname.endsWith('.dzcdn.net') ||
    hostname === 'dzcdn.net' ||
    hostname.endsWith('.mzstatic.com') ||
    hostname.endsWith('.audius.co') ||
    hostname === 'audius.co'
  );
}

function isAllowedMediaHost(hostname: string): boolean {
  return (
    hostname === 'googlevideo.com' ||
    hostname.endsWith('.googlevideo.com') ||
    hostname === 'saavncdn.com' ||
    hostname.endsWith('.saavncdn.com') ||
    hostname.endsWith('.dzcdn.net') ||
    hostname === 'dzcdn.net' ||
    hostname === 'audio-ssl.itunes.apple.com' ||
    hostname.endsWith('.itunes.apple.com') ||
    hostname.endsWith('.mzstatic.com') ||
    hostname.endsWith('.audius.co') ||
    hostname === 'audius.co'
  );
}

async function resolveArtworkUrl(params: {
  title?: string;
  artist?: string;
  videoId?: string;
}): Promise<string | null> {
  const title = (params.title || '').trim();
  const artist = (params.artist || '').trim();
  const videoId = (params.videoId || '').trim();
  const cacheKey = `${videoId}|${title.toLowerCase()}|${artist.toLowerCase()}`;

  const cached = artworkUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  if (title) {
    const cleanTitle = cleanQueryTitle(title);
    const cleanArtist = cleanQueryArtist(artist);
    const query = [cleanTitle, cleanArtist].filter(Boolean).join(' ');

    // 1. Deezer high-res album artwork (500x500)
    try {
      const dzRes = await fetch(
        `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=4`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (dzRes.ok) {
        const dzJson = (await dzRes.json()) as {
          data?: Array<{
            title?: string;
            artist?: { name?: string };
            album?: { cover_xl?: string; cover_big?: string; cover_medium?: string };
          }>;
        };
        const candidates = (dzJson.data ?? [])
          .filter((item) => item.album?.cover_big || item.album?.cover_xl || item.album?.cover_medium)
          .sort(
            (a, b) =>
              tokenOverlapScore(b.title ?? '', b.artist?.name ?? '', title, artist) -
              tokenOverlapScore(a.title ?? '', a.artist?.name ?? '', title, artist)
          );
        const best = candidates[0];
        const coverUrl = best?.album?.cover_big || best?.album?.cover_xl || best?.album?.cover_medium;
        if (coverUrl && coverUrl.startsWith('https://')) {
          setBoundedMap(artworkUrlCache, cacheKey, {
            url: coverUrl,
            expiresAt: Date.now() + 60 * 60 * 1000,
          }, 300);
          return coverUrl;
        }
      }
    } catch {
      // Proceed to iTunes
    }

    // 2. iTunes 600x600 artwork
    try {
      const itRes = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=4`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (itRes.ok) {
        const itJson = (await itRes.json()) as {
          results?: Array<{ trackName?: string; artistName?: string; artworkUrl100?: string }>;
        };
        const candidates = (itJson.results ?? [])
          .filter((r) => r.artworkUrl100)
          .sort(
            (a, b) =>
              tokenOverlapScore(b.trackName ?? '', b.artistName ?? '', title, artist) -
              tokenOverlapScore(a.trackName ?? '', a.artistName ?? '', title, artist)
          );
        const best = candidates[0];
        if (best?.artworkUrl100) {
          const hdUrl = best.artworkUrl100.replace(/\/\d+x\d+bb\./i, '/600x600bb.');
          setBoundedMap(artworkUrlCache, cacheKey, {
            url: hdUrl,
            expiresAt: Date.now() + 60 * 60 * 1000,
          }, 300);
          return hdUrl;
        }
      }
    } catch {
      // Proceed to YouTube thumbnail
    }
  }

  if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    const ytThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    setBoundedMap(artworkUrlCache, cacheKey, {
      url: ytThumb,
      expiresAt: Date.now() + 60 * 60 * 1000,
    }, 300);
    return ytThumb;
  }

  return null;
}

async function fetchAndCacheImage(
  imageUrl: string,
  fallbackMeta?: { title?: string; artist?: string; videoId?: string }
): Promise<{ contentType: string; buf: Buffer } | null> {
  const cached = imageCache.get(imageUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return { contentType: cached.contentType, buf: cached.buf };
  }

  const candidateUrls: string[] = [imageUrl];
  if (imageUrl.includes('googleusercontent.com') || imageUrl.includes('ggpht.com')) {
    if (imageUrl.includes('=w544-h544-l90-rj')) {
      candidateUrls.push(imageUrl.replace('=w544-h544-l90-rj', '=w300-h300-l90-rj'));
      candidateUrls.push(imageUrl.replace('=w544-h544-l90-rj', '=s0'));
    }
  }

  for (const url of candidateUrls) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' || !isAllowedImageHost(parsed.hostname)) continue;
      const upstream = await fetch(parsed.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!upstream.ok) continue;
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) continue;
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length < 128) continue;
      setBoundedMap(imageCache, imageUrl, {
        contentType,
        buf,
        expiresAt: Date.now() + 30 * 60 * 1000,
      });
      return { contentType, buf };
    } catch {
      // Try next candidate
    }
  }

  if (fallbackMeta && (fallbackMeta.title || fallbackMeta.videoId)) {
    const resolvedFallback = await resolveArtworkUrl(fallbackMeta);
    if (resolvedFallback && resolvedFallback !== imageUrl) {
      return fetchAndCacheImage(resolvedFallback);
    }
  }

  return null;
}

async function resolveTrackVideoId(
  title?: string,
  artist?: string,
  durationSec?: number
): Promise<string> {
  const safeTitle = stripVideoClutter(title || '');
  const safeArtist = decodeHtmlEntities(artist || '').trim();
  const query = [safeTitle, safeArtist].filter(Boolean).join(' ').trim();
  if (!query) return '';

  const cacheKey = `${safeTitle.toLowerCase()}|||${safeArtist.toLowerCase()}`;
  const cached = videoIdCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.videoId;
  }

  try {
    const payload = await postInnerTube('search', {
      query,
      params: SEARCH_FILTER_PARAMS.Tracks,
    });
    const candidates = parseInnerTubeTracks(payload)
      .filter((t) => Boolean(t.videoId))
      .map((t) => ({
        videoId: t.videoId!,
        score: tokenOverlapScore(
          t.title,
          t.artist,
          title || '',
          artist || '',
          durationSec,
          t.durationSec
        ),
      }))
      .sort((a, b) => b.score - a.score);

    const best = candidates[0];
    if (best && best.score >= 10) {
      setBoundedMap(videoIdCache, cacheKey, {
        videoId: best.videoId,
        expiresAt: Date.now() + 60 * 60 * 1000,
      });
      return best.videoId;
    }
  } catch {
    // Ignore InnerTube search failure
  }
  return '';
}

async function resolveAudioStream(params: {
  videoId?: string;
  title?: string;
  artist?: string;
  durationSec?: number;
}): Promise<CachedStream | null> {
  const videoId = (params.videoId || '').trim();
  const title = (params.title || '').trim();
  const artist = (params.artist || '').trim();
  const cacheKey = `full|${videoId}|${title.toLowerCase()}|${artist.toLowerCase()}`;

  const existing = streamCache.get(cacheKey);
  if (existing && existing.expiresAt > Date.now()) {
    return existing;
  }

  // 1. Try YouTube InnerTube player for direct googlevideo full-length audio
  if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    for (const clientMode of ['android_vr', 'ios', 'web'] as const) {
      try {
        const payload = await postInnerTube(
          'player',
          {
            videoId,
            playbackContext: {
              contentPlaybackContext: {
                html5Preference: 'HTML5_PREF_WANTS',
              },
            },
          },
          clientMode
        );

        const streamingData = payload.streamingData as
          | { adaptiveFormats?: Array<Record<string, unknown>>; formats?: Array<Record<string, unknown>> }
          | undefined;
        const allFormats = [
          ...(streamingData?.adaptiveFormats ?? []),
          ...(streamingData?.formats ?? []),
        ];

        const directAudio = allFormats
          .filter((f) => {
            const mime = String(f.mimeType ?? '');
            const url = typeof f.url === 'string' ? f.url : '';
            return mime.startsWith('audio/') && url.startsWith('https://');
          })
          .sort((a, b) => Number(b.bitrate ?? 0) - Number(a.bitrate ?? 0));

        const chosen = directAudio[0];
        if (chosen && typeof chosen.url === 'string') {
          const videoDetails = payload.videoDetails as { lengthSeconds?: string } | undefined;
          const durationSec = videoDetails?.lengthSeconds
            ? Number.parseInt(videoDetails.lengthSeconds, 10)
            : undefined;
          const entry: CachedStream = {
            url: chosen.url,
            mimeType: String(chosen.mimeType || 'audio/mp4').split(';')[0],
            bitrate: Number(chosen.bitrate ?? 128000),
            durationSec,
            provider: 'youtube',
            expiresAt: Date.now() + 20 * 60 * 1000,
          };
          setBoundedMap(streamCache, cacheKey, entry);
          return entry;
        }
      } catch {
        // Try next InnerTube client profile
      }
    }
  }

  // 2. Full-length catalog streams (320kbps Saavn AAC + Audius full tracks) — never 30s previews
  if (title) {
    const safeTitle = stripVideoClutter(title);
    const safeArtist = decodeHtmlEntities(artist).trim();
    const primaryArtist = cleanQueryArtist(artist);
    const queries = [
      `${safeArtist} ${safeTitle}`.trim(),
      `${primaryArtist} ${safeTitle}`.trim(),
    ].filter((q, i, arr) => q && arr.indexOf(q) === i);

    for (let qi = 0; qi < queries.length; qi++) {
      const q = queries[qi];
      const minScore = 12;

      // 2a. Full-length 320kbps AAC catalog stream (aac.saavncdn.com)
      try {
        const svRes = await fetch(
          `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encodeURIComponent(q)}&limit=6`,
          { signal: AbortSignal.timeout(5500) }
        );
        if (svRes.ok) {
          const svJson = (await svRes.json()) as {
            data?: { results?: SaavnSongCandidate[] };
          };
          const selected = selectBestSaavnStream(svJson.data?.results ?? [], title, artist, {
            requireFullLength: true,
            minScore,
            targetDurationSec: params.durationSec,
          });
          if (selected) {
            const entry: CachedStream = {
              url: selected.url,
              mimeType: selected.mimeType,
              bitrate: selected.bitrate,
              durationSec: selected.durationSec,
              provider: 'saavn',
              expiresAt: Date.now() + 20 * 60 * 1000,
            };
            setBoundedMap(streamCache, cacheKey, entry);
            return entry;
          }
        }
      } catch {
        // Try Audius next
      }

      // 2b. Audius full-track stream
      try {
        const auRes = await fetch(
          `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(q)}&app_name=Metrolist`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (auRes.ok) {
          const auJson = (await auRes.json()) as {
            data?: AudiusTrackCandidate[];
          };
          const selected = selectBestAudiusStream(auJson.data ?? [], title, artist, {
            requireFullLength: true,
            minScore: 12,
            targetDurationSec: params.durationSec,
          });
          if (selected) {
            const entry: CachedStream = {
              url: selected.url,
              mimeType: selected.mimeType,
              bitrate: selected.bitrate,
              durationSec: selected.durationSec,
              provider: 'audius',
              expiresAt: Date.now() + 20 * 60 * 1000,
            };
            setBoundedMap(streamCache, cacheKey, entry);
            return entry;
          }
        }
      } catch {
        // Continue query variations
      }
    }
  }

  return null;
}

interface LyricsFetchResult {
  lyrics: LyricLine[];
  synced: boolean;
  wordSynced: boolean;
  provider: string;
}

async function resolveTrackIsrc(title: string, artist: string, videoId?: string): Promise<string | null> {
  if (videoId) {
    try {
      const uRes = await fetch(`https://unison.betterlyrics.org/lyrics?v=${encodeURIComponent(videoId)}`, {
        headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
        signal: AbortSignal.timeout(3500),
      });
      if (uRes.ok) {
        const uJson = (await uRes.json()) as { data?: { isrc?: string } };
        if (uJson.data?.isrc) return uJson.data.isrc;
      }
    } catch {
      // Ignore
    }
  }

  if (title) {
    try {
      const cleanTitle = cleanQueryTitle(title);
      const cleanArtist = cleanQueryArtist(artist);
      const uRes = await fetch(
        `https://unison.betterlyrics.org/lyrics?song=${encodeURIComponent(cleanTitle)}&artist=${encodeURIComponent(cleanArtist)}`,
        {
          headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
          signal: AbortSignal.timeout(3500),
        }
      );
      if (uRes.ok) {
        const uJson = (await uRes.json()) as { data?: { isrc?: string } };
        if (uJson.data?.isrc) return uJson.data.isrc;
      }
    } catch {
      // Ignore
    }

    try {
      const q = [cleanQueryTitle(title), cleanQueryArtist(artist)].filter(Boolean).join(' ');
      const dzSearch = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=3`, {
        signal: AbortSignal.timeout(3500),
      });
      if (dzSearch.ok) {
        const dzJson = (await dzSearch.json()) as {
          data?: Array<{ id?: number; title?: string; artist?: { name?: string } }>;
        };
        const ranked = (dzJson.data ?? [])
          .filter((d) => Boolean(d.id))
          .sort(
            (a, b) =>
              tokenOverlapScore(b.title ?? '', b.artist?.name ?? '', title, artist) -
              tokenOverlapScore(a.title ?? '', a.artist?.name ?? '', title, artist)
          );
        const topId = ranked[0]?.id;
        if (topId) {
          const dzTrack = await fetch(`https://api.deezer.com/track/${topId}`, {
            signal: AbortSignal.timeout(3500),
          });
          if (dzTrack.ok) {
            const trkJson = (await dzTrack.json()) as { isrc?: string };
            if (trkJson.isrc) return trkJson.isrc;
          }
        }
      }
    } catch {
      // Ignore
    }
  }
  return null;
}

async function fetchBetterLyrics(title: string, artist: string): Promise<LyricsFetchResult | null> {
  if (!title) return null;
  const cleanTitle = cleanQueryTitle(title);
  const cleanArtist = cleanQueryArtist(artist);
  const attempts = [
    { s: title, a: artist },
    { s: cleanTitle, a: cleanArtist },
  ];
  for (const att of attempts) {
    try {
      const res = await fetch(
        `https://lyrics-api.boidu.dev/getLyrics?a=${encodeURIComponent(att.a)}&s=${encodeURIComponent(att.s)}`,
        {
          headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
          signal: AbortSignal.timeout(4500),
        }
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { ttml?: string };
      if (data.ttml) {
        const parsed = parseTtmlLyrics(data.ttml);
        if (parsed.length > 0) {
          return {
            lyrics: parsed,
            synced: true,
            wordSynced: parsed.some((l) => Boolean(l.words?.length)),
            provider: 'BetterLyrics',
          };
        }
      }
    } catch {
      // Try next variation
    }
  }
  return null;
}

async function fetchUnisonLyrics(
  videoId: string,
  title: string,
  artist: string
): Promise<LyricsFetchResult | null> {
  const urls: string[] = [];
  if (videoId) {
    urls.push(`https://unison.betterlyrics.org/lyrics?v=${encodeURIComponent(videoId)}`);
  }
  if (title) {
    urls.push(
      `https://unison.betterlyrics.org/lyrics?song=${encodeURIComponent(cleanQueryTitle(title))}&artist=${encodeURIComponent(cleanQueryArtist(artist))}`
    );
  }
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        success?: boolean;
        data?: { lyrics?: string; format?: string };
      };
      const rawLyrics = json.data?.lyrics;
      if (!json.success || !rawLyrics) continue;
      if (rawLyrics.includes('<tt') || json.data?.format === 'ttml') {
        const parsed = parseTtmlLyrics(rawLyrics);
        if (parsed.length > 0) {
          return {
            lyrics: parsed,
            synced: true,
            wordSynced: parsed.some((l) => Boolean(l.words?.length)),
            provider: 'Unison',
          };
        }
      }
      const lrc = parseLrcSyncedLyrics(rawLyrics);
      if (lrc.length > 0) {
        return { lyrics: lrc, synced: true, wordSynced: false, provider: 'Unison' };
      }
      const plain = rawLyrics
        .split(/\r?\n/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text, idx) => ({ timeSec: idx * 4, text }));
      if (plain.length > 0) {
        return { lyrics: plain, synced: false, wordSynced: false, provider: 'Unison' };
      }
    } catch {
      // Try next URL
    }
  }
  return null;
}

async function fetchLrcRedLyrics(
  title: string,
  artist: string,
  videoId: string
): Promise<LyricsFetchResult | null> {
  const isrc = await resolveTrackIsrc(title, artist, videoId);
  if (!isrc) return null;
  try {
    const res = await fetch(`https://lrc.red/s/${encodeURIComponent(isrc)}.ttml`, {
      headers: {
        'User-Agent': 'Euthopiar-Metrolist/1.0 (https://github.com/MetrolistGroup/Metrolist)',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const body = await res.text();
    if (body.includes('<tt')) {
      const parsed = parseTtmlLyrics(body);
      if (parsed.length > 0) {
        return {
          lyrics: parsed,
          synced: true,
          wordSynced: parsed.some((l) => Boolean(l.words?.length)),
          provider: 'lrc.red',
        };
      }
    }
    const lrc = parseLrcSyncedLyrics(body);
    if (lrc.length > 0) {
      return { lyrics: lrc, synced: true, wordSynced: false, provider: 'lrc.red' };
    }
  } catch {
    // Ignore
  }
  return null;
}

async function fetchLrcLibLyrics(
  title: string,
  artist: string,
  duration?: number
): Promise<LyricsFetchResult | null> {
  if (!title) return null;
  try {
    const cleanTitle = cleanQueryTitle(title);
    const cleanArtist = cleanQueryArtist(artist);
    const params = new URLSearchParams({
      track_name: cleanTitle || title,
      artist_name: cleanArtist,
      ...(duration && Number.isFinite(duration) ? { duration: String(Math.round(duration)) } : {}),
    });
    const lrcRes = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (lrcRes.ok) {
      const data = (await lrcRes.json()) as { syncedLyrics?: string; plainLyrics?: string };
      if (data.syncedLyrics) {
        const lines = parseLrcSyncedLyrics(data.syncedLyrics);
        if (lines.length > 0) {
          return { lyrics: lines, synced: true, wordSynced: false, provider: 'LrcLib' };
        }
      }
      if (data.plainLyrics) {
        const lines: LyricLine[] = data.plainLyrics
          .split(/\r?\n/)
          .map((t) => t.trim())
          .filter(Boolean)
          .map((text, idx) => ({ timeSec: idx * 4, text }));
        if (lines.length > 0) {
          return { lyrics: lines, synced: false, wordSynced: false, provider: 'LrcLib' };
        }
      }
    }

    const searchRes = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${cleanArtist}`)}`,
      {
        headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (searchRes.ok) {
      const items = (await searchRes.json()) as Array<{ syncedLyrics?: string; plainLyrics?: string }>;
      const firstSynced = items.find((i) => i.syncedLyrics);
      if (firstSynced?.syncedLyrics) {
        const lines = parseLrcSyncedLyrics(firstSynced.syncedLyrics);
        if (lines.length > 0) {
          return { lyrics: lines, synced: true, wordSynced: false, provider: 'LrcLib' };
        }
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

async function fetchKuGouLyrics(title: string, artist: string): Promise<LyricsFetchResult | null> {
  if (!title) return null;
  try {
    const cleanTitle = cleanQueryTitle(title);
    const cleanArtist = cleanQueryArtist(artist);
    const keyword = `${cleanTitle} ${cleanArtist}`.trim();
    const searchRes = await fetch(
      `https://mobileservice.kugou.com/api/v3/search/song?format=json&keyword=${encodeURIComponent(keyword)}&page=1&pagesize=5`,
      {
        headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!searchRes.ok) return null;
    const searchJson = (await searchRes.json()) as {
      data?: {
        info?: Array<{ hash?: string; songname?: string; singername?: string; duration?: number }>;
      };
    };
    const songs = (searchJson.data?.info ?? [])
      .filter((s) => Boolean(s.hash))
      .sort(
        (a, b) =>
          tokenOverlapScore(b.songname ?? '', b.singername ?? '', title, artist) -
          tokenOverlapScore(a.songname ?? '', a.singername ?? '', title, artist)
      );
    const topSong = songs[0];
    if (!topSong?.hash) return null;

    const krcSearchRes = await fetch(
      `https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&hash=${encodeURIComponent(topSong.hash)}`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!krcSearchRes.ok) return null;
    const krcJson = (await krcSearchRes.json()) as {
      candidates?: Array<{ id?: string; accesskey?: string }>;
    };
    const cand = krcJson.candidates?.[0];
    if (!cand?.id || !cand?.accesskey) return null;

    const dlRes = await fetch(
      `https://lyrics.kugou.com/download?ver=1&client=pc&id=${encodeURIComponent(cand.id)}&accesskey=${encodeURIComponent(cand.accesskey)}&fmt=lrc&charset=utf8`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!dlRes.ok) return null;
    const dlJson = (await dlRes.json()) as { content?: string };
    if (!dlJson.content) return null;
    const decoded = Buffer.from(dlJson.content, 'base64').toString('utf8');
    const lines = parseLrcSyncedLyrics(decoded);
    if (lines.length > 0) {
      return { lyrics: lines, synced: true, wordSynced: false, provider: 'KuGou' };
    }
  } catch {
    // Ignore
  }
  return null;
}

async function fetchLyprioLyrics(
  title: string,
  artist: string,
  videoId: string
): Promise<LyricsFetchResult | null> {
  // Multi-backend aggregator (Apple Music ID lookup via Paxsenix, then rich-sync BetterLyrics / Unison / lrc.red)
  if (title) {
    try {
      const q = `${cleanQueryArtist(artist)} ${cleanQueryTitle(title)}`.trim();
      const itRes = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=3`,
        { signal: AbortSignal.timeout(3500) }
      );
      if (itRes.ok) {
        const itJson = (await itRes.json()) as {
          results?: Array<{ trackId?: number; trackName?: string; artistName?: string }>;
        };
        const match = (itJson.results ?? [])
          .filter((r) => Boolean(r.trackId))
          .sort(
            (a, b) =>
              tokenOverlapScore(b.trackName ?? '', b.artistName ?? '', title, artist) -
              tokenOverlapScore(a.trackName ?? '', a.artistName ?? '', title, artist)
          )[0];
        if (match?.trackId) {
          const paxRes = await fetch(
            `https://lyrics.paxsenix.org/apple-music/lyrics?id=${encodeURIComponent(String(match.trackId))}`,
            {
              headers: { 'User-Agent': 'Euthopiar-Metrolist/1.0' },
              signal: AbortSignal.timeout(4000),
            }
          );
          if (paxRes.ok) {
            const paxJson = (await paxRes.json()) as { ttml?: string; lrc?: string; lyrics?: unknown };
            if (paxJson.ttml) {
              const parsed = parseTtmlLyrics(paxJson.ttml);
              if (parsed.length > 0) {
                return {
                  lyrics: parsed,
                  synced: true,
                  wordSynced: parsed.some((l) => Boolean(l.words?.length)),
                  provider: 'Lyprio',
                };
              }
            }
            if (paxJson.lrc) {
              const lines = parseLrcSyncedLyrics(paxJson.lrc);
              if (lines.length > 0) {
                return { lyrics: lines, synced: true, wordSynced: false, provider: 'Lyprio' };
              }
            }
          }
        }
      }
    } catch {
      // Fallback to multi-backend TTML/Unison/lrc.red
    }
  }

  const bl = await fetchBetterLyrics(title, artist);
  if (bl) return { ...bl, provider: 'Lyprio' };
  const uni = await fetchUnisonLyrics(videoId, title, artist);
  if (uni) return { ...uni, provider: 'Lyprio' };
  const red = await fetchLrcRedLyrics(title, artist, videoId);
  if (red) return { ...red, provider: 'Lyprio' };
  return null;
}

async function fetchLyricsFromProvider(
  providerId: LyricsProviderId,
  params: { title: string; artist: string; videoId: string; duration?: number }
): Promise<LyricsFetchResult | null> {
  switch (providerId) {
    case 'lyprio':
      return fetchLyprioLyrics(params.title, params.artist, params.videoId);
    case 'betterlyrics':
      return fetchBetterLyrics(params.title, params.artist);
    case 'lrcred':
      return fetchLrcRedLyrics(params.title, params.artist, params.videoId);
    case 'unison':
      return fetchUnisonLyrics(params.videoId, params.title, params.artist);
    case 'lrclib':
      return fetchLrcLibLyrics(params.title, params.artist, params.duration);
    case 'kugou':
      return fetchKuGouLyrics(params.title, params.artist);
    default:
      return null;
  }
}

function createApiRouter() {
  const router = express.Router();

  router.get('/home', async (req: Request, res: Response) => {
    const mood = typeof req.query.mood === 'string' ? req.query.mood : 'All';
    try {
      if (mood !== 'All' && MOOD_QUERY_MAP[mood]) {
        const searchPayload = await postInnerTube('search', {
          query: MOOD_QUERY_MAP[mood],
          params: SEARCH_FILTER_PARAMS.Tracks,
        });
        const tracks = parseInnerTubeTracks(searchPayload).map((t) => ({
          ...t,
          moods: [mood, 'YouTube Music'],
        }));
        const albumSearch = await postInnerTube('search', {
          query: MOOD_QUERY_MAP[mood],
          params: SEARCH_FILTER_PARAMS.Playlists,
        });
        const albums = parseInnerTubeAlbums(albumSearch);
        if (tracks.length > 0) {
          return res.json({ tracks, albums: albums.length ? albums : SEED_ALBUMS, live: true });
        }
      }

      const homePayload = await postInnerTube('browse', { browseId: 'FEmusic_home' });
      const tracks = parseInnerTubeTracks(homePayload);
      const albums = parseInnerTubeAlbums(homePayload);

      if (tracks.length === 0) {
        // Query top global charts / popular hits if FEmusic_home returned personalized empty shelves
        const hitsPayload = await postInnerTube('search', {
          query: 'top global music hits 2025',
          params: SEARCH_FILTER_PARAMS.Tracks,
        });
        const hitTracks = parseInnerTubeTracks(hitsPayload);
        return res.json({
          tracks: hitTracks.length > 0 ? hitTracks : SEED_TRACKS,
          albums: albums.length > 0 ? albums : SEED_ALBUMS,
          live: hitTracks.length > 0,
        });
      }

      return res.json({
        tracks,
        albums: albums.length > 0 ? albums : SEED_ALBUMS,
        live: true,
      });
    } catch {
      return res.json({
        tracks: SEED_TRACKS,
        albums: SEED_ALBUMS,
        live: false,
      });
    }
  });

  router.get('/search', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'All';
    if (!q) {
      return res.json({ topResult: null, tracks: [], albums: [], artists: [], live: true });
    }

    try {
      const params = SEARCH_FILTER_PARAMS[filter];
      const payload = await postInnerTube('search', {
        query: q,
        ...(params ? { params } : {}),
      });
      const topResult = filter === 'All' ? parseInnerTubeTopResult(payload) : null;
      const tracks = parseInnerTubeTracks(payload);
      const albums = parseInnerTubeAlbums(payload);
      const artists = parseInnerTubeArtists(payload);
      return res.json({ topResult, tracks, albums, artists, live: true });
    } catch {
      const lower = q.toLowerCase();
      const tracks = SEED_TRACKS.filter(
        (t) =>
          t.title.toLowerCase().includes(lower) ||
          t.artist.toLowerCase().includes(lower) ||
          t.albumTitle.toLowerCase().includes(lower)
      );
      const albums = SEED_ALBUMS.filter(
        (a) => a.title.toLowerCase().includes(lower) || a.artist.toLowerCase().includes(lower)
      );
      const topResult = tracks[0] ? { kind: 'track' as const, track: tracks[0] } : null;
      return res.json({ topResult, tracks, albums, artists: [], live: false });
    }
  });

  router.get('/suggestions', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      return res.json({ suggestions: [], recommendedTracks: [] });
    }
    try {
      const payload = await postInnerTube('music/get_search_suggestions', { input: q });
      const suggestions = parseInnerTubeSuggestions(payload);
      const directRecs = parseInnerTubeTracks(payload);
      let supplementalRecs = [] as ReturnType<typeof parseInnerTubeTracks>;

      if (directRecs.length < 3) {
        try {
          const searchQuery = suggestions[0] || q;
          const searchPayload = await postInnerTube('search', {
            query: searchQuery,
            params: SEARCH_FILTER_PARAMS.Songs,
          });
          supplementalRecs = parseInnerTubeTracks(searchPayload);
        } catch {
          // Keep direct suggestion tracks if supplemental search fails
        }
      }

      const recommendedTracks = mergeSearchRecommendations(directRecs, supplementalRecs, q, 6);
      return res.json({ suggestions, recommendedTracks, live: true });
    } catch {
      const lower = q.toLowerCase();
      const suggestions = SEED_TRACKS.map((t) => t.title)
        .filter((s) => s.toLowerCase().includes(lower))
        .slice(0, 5);
      const recommendedTracks = SEED_TRACKS.filter(
        (t) =>
          t.title.toLowerCase().includes(lower) ||
          t.artist.toLowerCase().includes(lower) ||
          t.albumTitle.toLowerCase().includes(lower)
      ).slice(0, 5);
      return res.json({ suggestions, recommendedTracks, live: false });
    }
  });

  router.get('/album', async (req: Request, res: Response) => {
    const browseId = typeof req.query.browseId === 'string' ? req.query.browseId.trim() : '';
    if (!browseId) {
      return res.status(400).json({ error: 'browseId is required' });
    }
    try {
      const payload = await postInnerTube('browse', { browseId });
      const detail = parseInnerTubeAlbumDetail(payload, browseId);
      return res.json({ ...detail, live: true });
    } catch {
      const fallbackAlb = SEED_ALBUMS.find((a) => a.id === browseId) ?? SEED_ALBUMS[0];
      const fallbackTracks = SEED_TRACKS.filter((t) => fallbackAlb.trackIds.includes(t.id));
      return res.json({ album: fallbackAlb, tracks: fallbackTracks, live: false });
    }
  });

  router.get('/artist', async (req: Request, res: Response) => {
    const browseId = typeof req.query.browseId === 'string' ? req.query.browseId.trim() : '';
    const artistName = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    try {
      if (browseId.startsWith('UC')) {
        const payload = await postInnerTube('browse', { browseId });
        const detail = parseInnerTubeArtistDetail(payload, browseId);
        return res.json({ ...detail, live: true });
      }
      if (artistName) {
        const searchPayload = await postInnerTube('search', {
          query: artistName,
          params: SEARCH_FILTER_PARAMS.Tracks,
        });
        const tracks = parseInnerTubeTracks(searchPayload);
        return res.json({
          artist: {
            id: artistName,
            browseId: artistName,
            name: artistName,
            subtitle: 'YouTube Music Artist',
            thumbnailUrl: tracks[0]?.thumbnailUrl,
            paletteColors: tracks[0]?.paletteColors ?? ['#06B6D4', '#22D3EE', '#0E7490'],
          },
          tracks,
          albums: [],
          live: true,
        });
      }
      return res.status(400).json({ error: 'browseId or name is required' });
    } catch {
      return res.json({
        artist: {
          id: browseId || artistName,
          browseId: browseId || artistName,
          name: artistName || 'Artist',
          subtitle: 'Offline Artist Library',
          paletteColors: ['#06B6D4', '#22D3EE', '#0E7490'],
        },
        tracks: SEED_TRACKS.slice(0, 4),
        albums: [],
        live: false,
      });
    }
  });

  router.get('/related', async (req: Request, res: Response) => {
    const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
    if (!videoId) {
      return res.json({ tracks: SEED_TRACKS.slice(0, 6), playlists: SEED_ALBUMS, live: false });
    }
    try {
      const nextPayload = await postInnerTube('next', {
        videoId,
        playlistId: `RDAMVM${videoId}`,
        isAudioOnly: true,
      });
      const tracks = parseInnerTubeTracks(nextPayload).filter((t) => t.videoId !== videoId);
      const playlists = parseInnerTubeAlbums(nextPayload);
      return res.json({
        tracks: tracks.length > 0 ? tracks : SEED_TRACKS.slice(0, 6),
        playlists: playlists.length > 0 ? playlists : SEED_ALBUMS,
        live: tracks.length > 0,
      });
    } catch {
      return res.json({ tracks: SEED_TRACKS.slice(0, 6), playlists: SEED_ALBUMS, live: false });
    }
  });

  router.get('/lyrics', async (req: Request, res: Response) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
    const duration = typeof req.query.durationSec === 'string' ? Number(req.query.durationSec) : undefined;
    const providersRaw = typeof req.query.providers === 'string' ? req.query.providers : undefined;
    const orderedProviders = parseLyricsProvidersParam(providersRaw);

    for (const providerId of orderedProviders) {
      const result = await fetchLyricsFromProvider(providerId, {
        title,
        artist,
        videoId,
        duration,
      });
      if (result && result.lyrics.length > 0) {
        return res.json(result);
      }
    }

    // YouTube Music InnerTube lyrics tab fallback when enabled providers had no match
    if (videoId && orderedProviders.length > 0) {
      try {
        const nextData = await postInnerTube('next', { videoId });
        const rawStr = JSON.stringify(nextData);
        const browseMatch = rawStr.match(/"browseId":"(MPLYt_[^"]+)"/);
        if (browseMatch?.[1]) {
          const lyricsPayload = await postInnerTube('browse', { browseId: browseMatch[1] });
          const textMatch = JSON.stringify(lyricsPayload).match(/"description":\{"runs":\[\{"text":"([^"]+)"/);
          if (textMatch?.[1]) {
            const decoded = textMatch[1].replace(/\\n/g, '\n');
            const lines = decoded
              .split('\n')
              .map((t) => t.trim())
              .filter(Boolean)
              .map((text, idx) => ({ timeSec: idx * 5, text }));
            if (lines.length > 0) {
              return res.json({ lyrics: lines, synced: false, wordSynced: false, provider: 'YouTube Music' });
            }
          }
        }
      } catch {
        // Ignore
      }
    }

    return res.json({ lyrics: [], synced: false, wordSynced: false, provider: 'none' });
  });

  router.get('/stream', async (req: Request, res: Response) => {
    const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';

    if (!videoId && !title) {
      return res.status(400).json({ error: 'videoId or title is required' });
    }
    if (videoId && !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return res.status(400).json({ error: 'Valid videoId is required' });
    }

    const resolved = await resolveAudioStream({ videoId, title, artist });
    if (!resolved) {
      const resolvedVideoId = videoId || (await resolveTrackVideoId(title, artist));
      return res.json({
        streamable: false,
        useIframe: Boolean(resolvedVideoId),
        videoId: resolvedVideoId,
        fullLength: Boolean(resolvedVideoId),
      });
    }
    const qs = new URLSearchParams();
    if (videoId) qs.set('videoId', videoId);
    if (title) qs.set('title', title);
    if (artist) qs.set('artist', artist);

    return res.json({
      streamable: true,
      useIframe: false,
      videoId,
      fullLength: true,
      provider: resolved.provider,
      audioUrl: `/api/ytmusic/audio?${qs.toString()}`,
      mimeType: resolved.mimeType,
      bitrate: resolved.bitrate,
      durationSec: resolved.durationSec,
    });
  });

  router.get('/audio', async (req: Request, res: Response) => {
    const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';

    if (!videoId && !title) {
      return res.status(400).json({ error: 'videoId or title is required' });
    }
    if (videoId && !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return res.status(400).json({ error: 'Valid videoId is required' });
    }

    const resolved = await resolveAudioStream({ videoId, title, artist });
    if (!resolved) {
      return res.status(404).json({ error: 'Direct audio stream unavailable' });
    }

    try {
      const parsed = new URL(resolved.url);
      if (parsed.protocol !== 'https:' || !isAllowedMediaHost(parsed.hostname)) {
        return res.status(403).json({ error: 'Disallowed upstream audio host' });
      }
      const headers: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      };
      if (req.headers.range) {
        headers.Range = req.headers.range;
      }

      const upstream = await fetch(resolved.url, {
        headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      res.status(upstream.status);
      for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      if (!upstream.headers.get('content-type')) {
        res.setHeader('Content-Type', resolved.mimeType);
      }
      if (!upstream.headers.get('accept-ranges')) {
        res.setHeader('Accept-Ranges', 'bytes');
      }
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.setHeader('Access-Control-Allow-Origin', '*');

      if (!upstream.body) {
        return res.end();
      }
      let clientClosed = false;
      req.on('close', () => {
        clientClosed = true;
      });
      const reader = upstream.body.getReader();
      while (!clientClosed) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && !clientClosed) {
          res.write(Buffer.from(value));
        }
      }
      if (!clientClosed) {
        return res.end();
      }
      return undefined;
    } catch {
      if (!res.headersSent) {
        return res.status(502).json({ error: 'Audio proxy failed' });
      }
      return res.end();
    }
  });

  router.get('/artwork', async (req: Request, res: Response) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';

    if (!title && !videoId) {
      return res.status(400).json({ error: 'title or videoId is required' });
    }

    const artUrl = await resolveArtworkUrl({ title, artist, videoId });
    if (!artUrl) {
      return res.status(404).json({ error: 'Artwork not found' });
    }

    const img = await fetchAndCacheImage(artUrl);
    if (!img) {
      return res.status(404).json({ error: 'Artwork image unavailable' });
    }

    res.setHeader('Content-Type', img.contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(img.buf);
  });

  router.get('/proxy-image', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';

    try {
      const normalized = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
      const parsed = new URL(normalized);
      if (parsed.protocol !== 'https:' || !isAllowedImageHost(parsed.hostname)) {
        return res.status(403).json({ error: 'Disallowed image host' });
      }
      const img = await fetchAndCacheImage(parsed.toString(), { title, artist, videoId });
      if (!img) {
        return res.status(404).json({ error: 'Image unavailable' });
      }
      res.setHeader('Content-Type', img.contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(img.buf);
    } catch {
      if (title || videoId) {
        const fallbackUrl = await resolveArtworkUrl({ title, artist, videoId });
        if (fallbackUrl) {
          const img = await fetchAndCacheImage(fallbackUrl);
          if (img) {
            res.setHeader('Content-Type', img.contentType);
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return res.send(img.buf);
          }
        }
      }
      return res.status(400).json({ error: 'Invalid image URL' });
    }
  });

  return router;
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use('/api/ytmusic', createApiRouter());

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Explicit fallback for SPA HTML when middleware passes through
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) return next();
      try {
        const htmlPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(htmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Euthopiar Metrolist server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
