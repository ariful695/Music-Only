import type {
  LyricLine,
  MusicAlbum,
  MusicArtist,
  MusicTrack,
  TopSearchResult,
} from '../src/types/media';

const PALETTE_PRESETS: [string, string, string][] = [
  ['#06B6D4', '#22D3EE', '#0E7490'],
  ['#DC2626', '#FB7185', '#7F1D1D'],
  ['#D97706', '#F59E0B', '#451A03'],
  ['#0284C7', '#38BDF8', '#082F49'],
  ['#6D28D9', '#8B5CF6', '#3B0764'],
  ['#059669', '#34D399', '#064E3B'],
];

export function hashPalette(seed: string): [string, string, string] {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) {
    sum = (sum * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PALETTE_PRESETS[sum % PALETTE_PRESETS.length];
}

export function upgradeThumbResolution(url?: string): string | undefined {
  if (!url) return undefined;
  let normalized = url.trim();
  if (!normalized) return undefined;
  if (normalized.startsWith('//')) {
    normalized = `https:${normalized}`;
  } else if (normalized.startsWith('http://')) {
    normalized = `https://${normalized.slice(7)}`;
  }
  if (normalized.includes('googleusercontent.com') || normalized.includes('ggpht.com')) {
    if (/=w\d+-h\d+[^&\s]*/i.test(normalized)) {
      return normalized.replace(/=w\d+-h\d+[^&\s]*/i, '=w544-h544-l90-rj');
    }
    if (/=s\d+[^&\s]*/i.test(normalized)) {
      return normalized.replace(/=s\d+[^&\s]*/i, '=w544-h544-l90-rj');
    }
  }
  return normalized;
}

export function parseDurationLabelToSeconds(label?: string): number {
  if (!label) return 210;
  const parts = label
    .trim()
    .split(':')
    .map((p) => Number.parseInt(p, 10))
    .filter((n) => !Number.isNaN(n));
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 210;
}

export function parseLrcSyncedLyrics(lrcText: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
  for (const rawLine of lrcText.split(/\r?\n/)) {
    const match = rawLine.trim().match(regex);
    if (!match) continue;
    const mins = Number.parseInt(match[1], 10);
    const secs = Number.parseInt(match[2], 10);
    const msRaw = match[3] ?? '0';
    const ms = Number.parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10);
    const text = match[4].trim();
    if (!text) continue;
    lines.push({
      timeSec: Number((mins * 60 + secs + ms / 1000).toFixed(2)),
      text,
    });
  }
  return lines.sort((a, b) => a.timeSec - b.timeSec);
}

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;|&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number.parseInt(dec, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
}

export function parseTtmlTimestamp(raw?: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+(?:\.\d+)?ms$/i.test(trimmed)) {
    return Number((Number.parseFloat(trimmed) / 1000).toFixed(3));
  }
  if (/^\d+(?:\.\d+)?s$/i.test(trimmed)) {
    return Number(Number.parseFloat(trimmed).toFixed(3));
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(Number.parseFloat(trimmed).toFixed(3));
  }
  const parts = trimmed.split(':').map((p) => Number.parseFloat(p));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 2) return Number((parts[0] * 60 + parts[1]).toFixed(3));
  if (parts.length === 3) return Number((parts[0] * 3600 + parts[1] * 60 + parts[2]).toFixed(3));
  return null;
}

function readAttr(attrs: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = attrs.match(new RegExp(`(?:^|\\s)${escaped}=["']([^"']*)["']`, 'i'));
  return match?.[1];
}

export function parseTtmlLyrics(ttml: string): LyricLine[] {
  if (!ttml || !ttml.includes('<p')) return [];
  const lines: LyricLine[] = [];
  const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null;

  while ((match = pRegex.exec(ttml)) !== null) {
    const attrs = match[1] ?? '';
    const inner = match[2] ?? '';
    const begin = parseTtmlTimestamp(readAttr(attrs, 'begin'));
    const end = parseTtmlTimestamp(readAttr(attrs, 'end')) ?? undefined;
    if (begin === null) continue;

    const agent = readAttr(attrs, 'ttm:agent');
    const role = readAttr(attrs, 'ttm:role');

    const words: Array<{ timeSec: number; endTimeSec?: number; text: string }> = [];
    const spanRegex = /<span\b([^>]*)>([\s\S]*?)<\/span>/gi;
    let spanMatch: RegExpExecArray | null;
    let hasBg = role === 'x-bg';
    const bgSegments: string[] = [];
    const mainWords: string[] = [];

    while ((spanMatch = spanRegex.exec(inner)) !== null) {
      const sAttrs = spanMatch[1] ?? '';
      const sInner = spanMatch[2] ?? '';
      const sRole = readAttr(sAttrs, 'ttm:role');
      if (sRole === 'x-bg') {
        hasBg = true;
      }
      if (sRole === 'x-translation' || sRole === 'x-roman') {
        continue;
      }
      const cleanWord = decodeXmlEntities(sInner.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      if (!cleanWord) continue;
      if (sRole === 'x-bg') {
        bgSegments.push(cleanWord);
      } else {
        mainWords.push(cleanWord);
      }
      const wBegin = parseTtmlTimestamp(readAttr(sAttrs, 'begin'));
      const wEnd = parseTtmlTimestamp(readAttr(sAttrs, 'end')) ?? undefined;
      if (wBegin !== null) {
        words.push({ timeSec: wBegin, endTimeSec: wEnd, text: cleanWord });
      }
    }

    const strippedFull = decodeXmlEntities(
      inner
        .replace(/<span[^>]*ttm:role=["'](?:x-translation|x-roman)["'][^>]*>[\s\S]*?<\/span>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    )
      .replace(/\s+/g, ' ')
      .trim();

    const text =
      mainWords.length > 0
        ? bgSegments.length > 0
          ? `${mainWords.join(' ')} (${bgSegments.join(' ')})`
          : mainWords.join(' ')
        : strippedFull;

    if (!text) continue;

    const translationMatch = inner.match(
      /<span[^>]*ttm:role=["']x-translation["'][^>]*>([\s\S]*?)<\/span>/i
    );
    const romanMatch = inner.match(
      /<span[^>]*ttm:role=["']x-roman["'][^>]*>([\s\S]*?)<\/span>/i
    );

    lines.push({
      timeSec: begin,
      endTimeSec: end,
      text,
      translation: translationMatch?.[1]
        ? decodeXmlEntities(translationMatch[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
        : undefined,
      romanization: romanMatch?.[1]
        ? decodeXmlEntities(romanMatch[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
        : undefined,
      agent,
      isBackground: hasBg,
      words: words.length > 0 ? words : undefined,
    });
  }

  return lines.sort((a, b) => a.timeSec - b.timeSec);
}

type JsonObj = Record<string, unknown>;

function getTextRuns(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const obj = node as JsonObj;
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  const runs = obj.runs as Array<{ text?: string }> | undefined;
  if (Array.isArray(runs)) {
    return runs.map((r) => r.text ?? '').join('').trim();
  }
  return '';
}

function getBestThumbnail(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const obj = node as JsonObj;
  const thumbnails =
    ((obj.musicThumbnailRenderer as JsonObj | undefined)?.thumbnail as JsonObj | undefined)?.thumbnails ??
    (obj.thumbnails as unknown[]);
  if (!Array.isArray(thumbnails) || thumbnails.length === 0) return undefined;
  const last = thumbnails[thumbnails.length - 1] as { url?: string } | undefined;
  return upgradeThumbResolution(last?.url);
}

function normalizeTrackFromResponsiveRenderer(
  renderer: JsonObj,
  fallbackAlbum?: { title?: string; artist?: string; browseId?: string; thumb?: string }
): MusicTrack | null {
  const playlistItemData = renderer.playlistItemData as { videoId?: string } | undefined;
  const overlayNav = (
    ((renderer.overlay as JsonObj)?.musicItemThumbnailOverlayRenderer as JsonObj)?.content as JsonObj
  )?.musicPlayButtonRenderer as JsonObj | undefined;
  const videoId =
    playlistItemData?.videoId ??
    ((overlayNav?.playNavigationEndpoint as JsonObj)?.watchEndpoint as { videoId?: string } | undefined)
      ?.videoId;

  const flexColumns = renderer.flexColumns as JsonObj[] | undefined;
  if (!Array.isArray(flexColumns) || flexColumns.length === 0) return null;

  const title = getTextRuns(
    (flexColumns[0]?.musicResponsiveListItemFlexColumnRenderer as JsonObj)?.text
  );
  if (!title || !videoId) return null;

  const subtitleNode = (flexColumns[1]?.musicResponsiveListItemFlexColumnRenderer as JsonObj)?.text as
    | { runs?: Array<{ text?: string; navigationEndpoint?: JsonObj }> }
    | undefined;
  const runs = subtitleNode?.runs ?? [];

  let artist = fallbackAlbum?.artist || 'YouTube Music';
  let albumTitle = fallbackAlbum?.title || title;
  let albumId = fallbackAlbum?.browseId || '';
  let artistBrowseId = '';
  let durationLabel = '';
  let playsLabel = 'YouTube Music';

  const textParts = runs.map((r) => r.text ?? '').filter((t) => t && t !== ' • ' && t !== ' · ');
  for (const run of runs) {
    const browseId = ((run.navigationEndpoint as JsonObj)?.browseEndpoint as { browseId?: string } | undefined)
      ?.browseId;
    if (browseId?.startsWith('UC') && !artistBrowseId) {
      artistBrowseId = browseId;
      artist = run.text ?? artist;
    } else if ((browseId?.startsWith('MPRE') || browseId?.startsWith('OLAK')) && !albumId) {
      albumId = browseId;
      albumTitle = run.text ?? albumTitle;
    }
  }
  if (artist === 'YouTube Music' && textParts.length > 0) {
    artist = textParts.find((p) => !['Song', 'Video', 'Episode'].includes(p) && !/^\d{1,2}:\d{2}/.test(p)) ?? 'YouTube Music';
  }
  for (const part of textParts) {
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(part)) durationLabel = part;
    if (/plays|views/i.test(part)) playsLabel = part;
  }

  const fixedCols = renderer.fixedColumns as JsonObj[] | undefined;
  if (!durationLabel && Array.isArray(fixedCols) && fixedCols[0]) {
    const colText = getTextRuns(
      (fixedCols[0].musicResponsiveListItemFixedColumnRenderer as JsonObj)?.text
    );
    if (/^\d{1,2}:\d{2}/.test(colText)) durationLabel = colText;
  }

  const badges = renderer.badges as JsonObj[] | undefined;
  const explicit = Array.isArray(badges)
    ? badges.some(
        (b) =>
          (b.musicInlineBadgeRenderer as { icon?: { iconType?: string } } | undefined)?.icon?.iconType ===
          'MUSIC_EXPLICIT_BADGE'
      )
    : false;

  const thumb = getBestThumbnail(renderer.thumbnail) ?? fallbackAlbum?.thumb;

  return {
    id: `yt-${videoId}`,
    videoId,
    title,
    artist,
    albumId: albumId || `yt-alb-${videoId}`,
    albumTitle,
    browseId: albumId || undefined,
    artistBrowseId: artistBrowseId || undefined,
    year: new Date().getFullYear(),
    durationSec: parseDurationLabelToSeconds(durationLabel),
    playsLabel,
    explicit,
    moods: ['YouTube Music'],
    artSeed: videoId,
    artStyle: 'cobalt-wave',
    paletteColors: hashPalette(videoId),
    thumbnailUrl: thumb,
    source: 'youtube',
    baseNoteFreq: 261.63,
    bpm: 116,
    lyrics: [],
  };
}

function collectRenderers(node: unknown, key: string, acc: JsonObj[] = []): JsonObj[] {
  if (!node || typeof node !== 'object') return acc;
  if (Array.isArray(node)) {
    for (const item of node) collectRenderers(item, key, acc);
    return acc;
  }
  const obj = node as JsonObj;
  if (obj[key] && typeof obj[key] === 'object') {
    acc.push(obj[key] as JsonObj);
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') collectRenderers(val, key, acc);
  }
  return acc;
}

export function parseInnerTubeTracks(
  payload: unknown,
  fallbackAlbum?: { title?: string; artist?: string; browseId?: string; thumb?: string }
): MusicTrack[] {
  const tracks: MusicTrack[] = [];
  const seen = new Set<string>();

  // 1. Parse musicCardShelfRenderer first (YouTube Music's official "Top result" card)
  const cardShelves = collectRenderers(payload, 'musicCardShelfRenderer');
  for (const card of cardShelves) {
    const onTapWatch = ((card.onTap as JsonObj)?.watchEndpoint as { videoId?: string } | undefined)?.videoId;
    const titleWatch = (
      ((card.title as JsonObj)?.runs as Array<{ navigationEndpoint?: JsonObj }> | undefined)?.[0]
        ?.navigationEndpoint?.watchEndpoint as { videoId?: string } | undefined
    )?.videoId;
    const videoId = onTapWatch ?? titleWatch;
    const title = getTextRuns(card.title);
    if (!videoId || !title || seen.has(videoId)) continue;
    seen.add(videoId);
    const subtitle = getTextRuns(card.subtitle);
    const parts = subtitle.split('•').map((s) => s.trim()).filter(Boolean);
    const artist = parts.find((p) => !['Song', 'Video', 'Single', 'EP'].includes(p)) || 'YouTube Music';
    const durPart = parts.find((p) => /^\d{1,2}:\d{2}/.test(p));
    const playsPart = parts.find((p) => /plays|views/i.test(p)) || 'YouTube Music';
    tracks.push({
      id: `yt-${videoId}`,
      videoId,
      title,
      artist,
      albumId: `yt-alb-${videoId}`,
      albumTitle: title,
      year: new Date().getFullYear(),
      durationSec: parseDurationLabelToSeconds(durPart),
      playsLabel: playsPart,
      moods: ['YouTube Music'],
      artSeed: videoId,
      artStyle: 'cobalt-wave',
      paletteColors: hashPalette(videoId),
      thumbnailUrl: getBestThumbnail(card.thumbnail),
      source: 'youtube',
      baseNoteFreq: 261.63,
      bpm: 118,
      lyrics: [],
    });
  }

  const responsive = collectRenderers(payload, 'musicResponsiveListItemRenderer');
  for (const r of responsive) {
    const t = normalizeTrackFromResponsiveRenderer(r, fallbackAlbum);
    if (t && t.videoId && !seen.has(t.videoId)) {
      seen.add(t.videoId);
      tracks.push(t);
    }
  }

  // Also parse musicTwoRowItemRenderer songs/videos (used on Home Quick Picks & Moods)
  const twoRow = collectRenderers(payload, 'musicTwoRowItemRenderer');
  for (const item of twoRow) {
    const watchEndpoint = (item.navigationEndpoint as JsonObj)?.watchEndpoint as
      | { videoId?: string }
      | undefined;
    const videoId = watchEndpoint?.videoId;
    const title = getTextRuns(item.title);
    if (!videoId || !title || seen.has(videoId)) continue;
    seen.add(videoId);
    const subtitle = getTextRuns(item.subtitle);
    const artist = subtitle.split('•')[0]?.trim() || 'YouTube Music';
    tracks.push({
      id: `yt-${videoId}`,
      videoId,
      title,
      artist,
      albumId: `yt-alb-${videoId}`,
      albumTitle: title,
      year: new Date().getFullYear(),
      durationSec: 210,
      playsLabel: subtitle.includes('•') ? subtitle.split('•').slice(1).join('·').trim() : 'YouTube Music',
      moods: ['YouTube Music'],
      artSeed: videoId,
      artStyle: 'cobalt-wave',
      paletteColors: hashPalette(videoId),
      thumbnailUrl: getBestThumbnail(item.thumbnailRenderer),
      source: 'youtube',
      baseNoteFreq: 261.63,
      bpm: 118,
      lyrics: [],
    });
  }

  // Also parse playlistPanelVideoRenderer (used in InnerTube `next` automix/related)
  const panelItems = collectRenderers(payload, 'playlistPanelVideoRenderer');
  for (const p of panelItems) {
    const videoId = typeof p.videoId === 'string' ? p.videoId : '';
    const title = getTextRuns(p.title);
    if (!videoId || !title || seen.has(videoId)) continue;
    seen.add(videoId);
    const artist = getTextRuns(p.shortBylineText) || getTextRuns(p.longBylineText) || 'YouTube Music';
    const durText = getTextRuns(p.lengthText);
    const thumb = getBestThumbnail(p.thumbnail);
    tracks.push({
      id: `yt-${videoId}`,
      videoId,
      title,
      artist,
      albumId: `yt-alb-${videoId}`,
      albumTitle: title,
      year: new Date().getFullYear(),
      durationSec: parseDurationLabelToSeconds(durText),
      playsLabel: 'YouTube Music',
      moods: ['Radio'],
      artSeed: videoId,
      artStyle: 'emerald-synth',
      paletteColors: hashPalette(videoId),
      thumbnailUrl: thumb,
      source: 'youtube',
      baseNoteFreq: 261.63,
      bpm: 118,
      lyrics: [],
    });
  }

  return tracks;
}

export function parseInnerTubeAlbums(payload: unknown): MusicAlbum[] {
  const albums: MusicAlbum[] = [];
  const seen = new Set<string>();

  const twoRow = collectRenderers(payload, 'musicTwoRowItemRenderer');
  for (const item of twoRow) {
    const browseId = (
      (item.navigationEndpoint as JsonObj)?.browseEndpoint as { browseId?: string } | undefined
    )?.browseId;
    if (
      !browseId ||
      (!browseId.startsWith('MPRE') &&
        !browseId.startsWith('VL') &&
        !browseId.startsWith('PL') &&
        !browseId.startsWith('RDCLAK') &&
        !browseId.startsWith('OLAK')) ||
      seen.has(browseId)
    ) {
      continue;
    }
    const title = getTextRuns(item.title);
    const subtitle = getTextRuns(item.subtitle);
    if (!title) continue;
    seen.add(browseId);

    const thumb = getBestThumbnail(item.thumbnailRenderer);
    albums.push({
      id: browseId,
      browseId,
      title,
      artist: subtitle || 'YouTube Music',
      year: new Date().getFullYear(),
      type:
        browseId.startsWith('VL') || browseId.startsWith('PL') || browseId.startsWith('RDCLAK')
          ? 'Playlist'
          : 'Album',
      artSeed: browseId,
      artStyle: 'cobalt-wave',
      paletteColors: hashPalette(browseId),
      thumbnailUrl: thumb,
      trackIds: [],
    });
  }

  // Also check musicResponsiveListItemRenderer (Albums / Playlists filter in search)
  const responsive = collectRenderers(payload, 'musicResponsiveListItemRenderer');
  for (const item of responsive) {
    const browseId = (
      (item.navigationEndpoint as JsonObj)?.browseEndpoint as { browseId?: string } | undefined
    )?.browseId;
    if (
      !browseId ||
      (!browseId.startsWith('MPRE') &&
        !browseId.startsWith('VL') &&
        !browseId.startsWith('PL') &&
        !browseId.startsWith('RDCLAK') &&
        !browseId.startsWith('OLAK')) ||
      seen.has(browseId)
    ) {
      continue;
    }
    const flexColumns = item.flexColumns as JsonObj[] | undefined;
    const title = getTextRuns((flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer as JsonObj)?.text);
    const subtitle = getTextRuns((flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer as JsonObj)?.text);
    if (!title) continue;
    seen.add(browseId);
    albums.push({
      id: browseId,
      browseId,
      title,
      artist: subtitle || 'YouTube Music',
      year: new Date().getFullYear(),
      type:
        browseId.startsWith('VL') || browseId.startsWith('PL') || browseId.startsWith('RDCLAK')
          ? 'Playlist'
          : 'Album',
      artSeed: browseId,
      artStyle: 'cobalt-wave',
      paletteColors: hashPalette(browseId),
      thumbnailUrl: getBestThumbnail(item.thumbnail),
      trackIds: [],
    });
  }

  return albums;
}

export function parseInnerTubeArtists(payload: unknown): MusicArtist[] {
  const artists: MusicArtist[] = [];
  const seen = new Set<string>();
  const responsive = collectRenderers(payload, 'musicResponsiveListItemRenderer');

  for (const item of responsive) {
    const browseId = (
      (item.navigationEndpoint as JsonObj)?.browseEndpoint as { browseId?: string } | undefined
    )?.browseId;
    if (!browseId || !browseId.startsWith('UC') || seen.has(browseId)) continue;
    const flexColumns = item.flexColumns as JsonObj[] | undefined;
    const name = getTextRuns((flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer as JsonObj)?.text);
    const subtitle = getTextRuns((flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer as JsonObj)?.text);
    if (!name) continue;
    seen.add(browseId);
    artists.push({
      id: browseId,
      browseId,
      name,
      subtitle: subtitle || 'Artist',
      thumbnailUrl: getBestThumbnail(item.thumbnail),
      paletteColors: hashPalette(browseId),
    });
  }
  return artists;
}

export function parseInnerTubeAlbumDetail(
  payload: unknown,
  browseId: string
): { album: MusicAlbum; tracks: MusicTrack[] } {
  const responsiveHeader = collectRenderers(payload, 'musicResponsiveHeaderRenderer')[0];
  const detailHeader = collectRenderers(payload, 'musicDetailHeaderRenderer')[0];
  const header = responsiveHeader ?? detailHeader;

  const title = header ? getTextRuns(header.title) : 'YouTube Music Album';
  const subtitle = header ? getTextRuns(header.subtitle) || getTextRuns(header.straplineTextOne) : 'YouTube Music';
  const thumb = header ? getBestThumbnail(header.thumbnail) : undefined;
  const yearMatch = subtitle.match(/\b(19|20)\d{2}\b/);
  const year = yearMatch ? Number.parseInt(yearMatch[0], 10) : new Date().getFullYear();

  const tracks = parseInnerTubeTracks(payload, {
    title,
    artist: subtitle.split('•')[0]?.trim() || 'YouTube Music',
    browseId,
    thumb,
  });

  const album: MusicAlbum = {
    id: browseId,
    browseId,
    title: title || 'Album',
    artist: subtitle || 'YouTube Music',
    year,
    type: browseId.startsWith('VL') ? 'Playlist' : 'Album',
    artSeed: browseId,
    artStyle: 'cobalt-wave',
    paletteColors: hashPalette(browseId),
    thumbnailUrl: thumb ?? tracks[0]?.thumbnailUrl,
    trackIds: tracks.map((t) => t.id),
  };

  return { album, tracks };
}

export function parseInnerTubeArtistDetail(
  payload: unknown,
  browseId: string
): { artist: MusicArtist; tracks: MusicTrack[]; albums: MusicAlbum[] } {
  const header = collectRenderers(payload, 'musicImmersiveHeaderRenderer')[0]
    ?? collectRenderers(payload, 'musicVisualHeaderRenderer')[0];
  const name = header ? getTextRuns(header.title) : 'Artist';
  const subtitle = header ? getTextRuns(header.subscriptionButton ? header.description : header.title) : 'YouTube Music Artist';
  const thumb = header ? getBestThumbnail(header.thumbnail) : undefined;

  return {
    artist: {
      id: browseId,
      browseId,
      name: name || 'Artist',
      subtitle: subtitle ? subtitle.slice(0, 120) : 'YouTube Music Artist',
      thumbnailUrl: thumb,
      paletteColors: hashPalette(browseId),
    },
    tracks: parseInnerTubeTracks(payload),
    albums: parseInnerTubeAlbums(payload),
  };
}

export function parseInnerTubeSuggestions(payload: unknown): string[] {
  const suggestions = collectRenderers(payload, 'searchSuggestionRenderer');
  const results: string[] = [];
  for (const s of suggestions) {
    const text = getTextRuns(s.suggestion);
    if (text && !results.includes(text)) {
      results.push(text);
    }
  }
  return results;
}

export function parseInnerTubeTopResult(payload: unknown): TopSearchResult | null {
  const card = collectRenderers(payload, 'musicCardShelfRenderer')[0];
  if (!card) return null;

  const title = getTextRuns(card.title);
  if (!title) return null;
  const subtitle = getTextRuns(card.subtitle);
  const thumb = getBestThumbnail(card.thumbnail);

  const onTapWatch = ((card.onTap as JsonObj)?.watchEndpoint as { videoId?: string } | undefined)?.videoId;
  const titleWatch = (
    ((card.title as JsonObj)?.runs as Array<{ navigationEndpoint?: JsonObj }> | undefined)?.[0]
      ?.navigationEndpoint?.watchEndpoint as { videoId?: string } | undefined
  )?.videoId;
  const videoId = onTapWatch ?? titleWatch;

  if (videoId) {
    const parts = subtitle.split('•').map((s) => s.trim()).filter(Boolean);
    const artist = parts.find((p) => !['Song', 'Video', 'Single', 'EP'].includes(p)) || 'YouTube Music';
    const durPart = parts.find((p) => /^\d{1,2}:\d{2}/.test(p));
    const playsPart = parts.find((p) => /plays|views/i.test(p)) || 'YouTube Music';
    return {
      kind: 'track',
      track: {
        id: `yt-${videoId}`,
        videoId,
        title,
        artist,
        albumId: `yt-alb-${videoId}`,
        albumTitle: title,
        year: new Date().getFullYear(),
        durationSec: parseDurationLabelToSeconds(durPart),
        playsLabel: playsPart,
        moods: ['YouTube Music'],
        artSeed: videoId,
        artStyle: 'cobalt-wave',
        paletteColors: hashPalette(videoId),
        thumbnailUrl: thumb,
        source: 'youtube',
        baseNoteFreq: 261.63,
        bpm: 118,
        lyrics: [],
      },
    };
  }

  const browseId =
    ((card.onTap as JsonObj)?.browseEndpoint as { browseId?: string } | undefined)?.browseId ??
    (
      ((card.title as JsonObj)?.runs as Array<{ navigationEndpoint?: JsonObj }> | undefined)?.[0]
        ?.navigationEndpoint?.browseEndpoint as { browseId?: string } | undefined
    )?.browseId;

  if (browseId?.startsWith('UC')) {
    return {
      kind: 'artist',
      artist: {
        id: browseId,
        browseId,
        name: title,
        subtitle: subtitle || 'Artist',
        thumbnailUrl: thumb,
        paletteColors: hashPalette(browseId),
      },
    };
  }

  if (
    browseId &&
    (browseId.startsWith('MPRE') ||
      browseId.startsWith('OLAK') ||
      browseId.startsWith('VL') ||
      browseId.startsWith('PL') ||
      browseId.startsWith('RDCLAK'))
  ) {
    return {
      kind: 'album',
      album: {
        id: browseId,
        browseId,
        title,
        artist: subtitle || 'YouTube Music',
        year: new Date().getFullYear(),
        type:
          browseId.startsWith('VL') || browseId.startsWith('PL') || browseId.startsWith('RDCLAK')
            ? 'Playlist'
            : 'Album',
        artSeed: browseId,
        artStyle: 'cobalt-wave',
        paletteColors: hashPalette(browseId),
        thumbnailUrl: thumb,
        trackIds: [],
      },
    };
  }

  return null;
}

export function mergeSearchRecommendations(
  primary: MusicTrack[],
  supplemental: MusicTrack[],
  query: string,
  limit = 6
): MusicTrack[] {
  const byKey = new Map<string, MusicTrack>();
  const combined: MusicTrack[] = [];
  const lowerWords = query
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);

  for (const trk of primary) {
    const key = trk.videoId ? `yt:${trk.videoId}` : trk.id;
    if (byKey.has(key)) continue;
    byKey.set(key, trk);
    combined.push(trk);
  }

  for (const sup of supplemental) {
    const key = sup.videoId ? `yt:${sup.videoId}` : sup.id;
    const existing = byKey.get(key);
    if (existing) {
      if (existing.durationSec === 210 && sup.durationSec !== 210) {
        existing.durationSec = sup.durationSec;
      }
      if (existing.playsLabel === 'YouTube Music' && sup.playsLabel !== 'YouTube Music') {
        existing.playsLabel = sup.playsLabel;
      }
      if (!existing.thumbnailUrl && sup.thumbnailUrl) {
        existing.thumbnailUrl = sup.thumbnailUrl;
      }
      continue;
    }
    byKey.set(key, sup);
    combined.push(sup);
  }

  if (lowerWords.length === 0) return combined.slice(0, limit);

  return combined
    .map((trk, idx) => {
      const hay = `${trk.title} ${trk.artist} ${trk.albumTitle}`.toLowerCase();
      let score = 0;
      for (const w of lowerWords) {
        if (trk.title.toLowerCase().includes(w)) score += 4;
        else if (trk.artist.toLowerCase().includes(w)) score += 3;
        else if (hay.includes(w)) score += 1;
      }
      if (idx < primary.length) score += 2;
      return { trk, score, idx };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, limit)
    .map((entry) => entry.trk);
}

