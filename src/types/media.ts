export type MainTab = 'home' | 'search' | 'library';

export type LyricsProviderId =
  | 'lyprio'
  | 'betterlyrics'
  | 'lrcred'
  | 'unison'
  | 'lrclib'
  | 'kugou';

export interface LyricsSourceConfig {
  id: LyricsProviderId;
  name: string;
  description: string;
  enabled: boolean;
}

export const DEFAULT_LYRICS_SOURCES: LyricsSourceConfig[] = [
  {
    id: 'lyprio',
    name: 'Lyprio',
    description:
      'Multi-backend source with word or line timing, singer roles, background vocals, and transliterations',
    enabled: true,
  },
  {
    id: 'betterlyrics',
    name: 'BetterLyrics',
    description:
      'Word-synced TTML with singer roles, background vocals, and transliterations when available',
    enabled: true,
  },
  {
    id: 'lrcred',
    name: 'lrc.red',
    description:
      'Database of line-level and word-by-word lyrics with timestamps or automatic syncing',
    enabled: true,
  },
  {
    id: 'unison',
    name: 'Unison',
    description:
      'This crowdsourced source matches by YouTube ID or metadata. It can return word-synced, line-synced or plain lyrics.',
    enabled: true,
  },
  {
    id: 'lrclib',
    name: 'LrcLib',
    description: 'Community database with line-synced or plain lyrics',
    enabled: true,
  },
  {
    id: 'kugou',
    name: 'KuGou',
    description: 'Line-synced LRC with transliteration when available',
    enabled: true,
  },
];

export interface LyricWord {
  timeSec: number;
  endTimeSec?: number;
  text: string;
}

export interface LyricLine {
  timeSec: number;
  endTimeSec?: number;
  text: string;
  translation?: string;
  romanization?: string;
  agent?: string;
  isBackground?: boolean;
  words?: LyricWord[];
}

export type PlayerBackgroundStyle = 'solid' | 'gradient' | 'blur';

export type PaletteStyleName = 'Neutral' | 'TonalSpot' | 'Vibrant';

export interface ExtractedArtworkAnalysis {
  paletteColors: [string, string, string];
  gradientColors: [string, string, string];
  isArtworkBright: boolean;
  seedChroma: number;
}

export interface MusicTrack {
  id: string;
  videoId?: string;
  title: string;
  artist: string;
  albumId: string;
  albumTitle: string;
  browseId?: string;
  artistBrowseId?: string;
  year: number;
  durationSec: number;
  playsLabel: string;
  explicit?: boolean;
  moods: string[];
  artSeed: string;
  artStyle: 'cyan-dots' | 'coral-duo' | 'gold-manga' | 'peach-crest' | 'violet-noir' | 'emerald-synth' | 'cobalt-wave';
  paletteColors: [string, string, string];
  gradientColors?: [string, string, string];
  isArtworkBright?: boolean;
  thumbnailUrl?: string;
  source?: 'youtube' | 'local';
  preferLightPlayer?: boolean;
  baseNoteFreq: number;
  bpm: number;
  lyrics: LyricLine[];
  lyricsProvider?: string;
}

export interface MusicAlbum {
  id: string;
  browseId?: string;
  title: string;
  artist: string;
  year: number;
  type: 'Album' | 'Single' | 'EP' | 'Playlist';
  artSeed: string;
  artStyle: MusicTrack['artStyle'];
  paletteColors: [string, string, string];
  thumbnailUrl?: string;
  trackIds: string[];
}

export interface MusicArtist {
  id: string;
  browseId: string;
  name: string;
  subtitle: string;
  thumbnailUrl?: string;
  paletteColors: [string, string, string];
}

export type TopSearchResult =
  | { kind: 'track'; track: MusicTrack }
  | { kind: 'album'; album: MusicAlbum }
  | { kind: 'artist'; artist: MusicArtist };

export interface SmartPlaylist {
  id: string;
  name: string;
  subtitle: string;
  gradientFrom: string;
  gradientTo: string;
  iconType: 'liked' | 'downloaded' | 'top100' | 'cached' | 'uploaded' | 'custom';
  trackIds: string[];
}

export interface DynamicTrackTheme {
  isLight: boolean;
  paletteStyle: PaletteStyleName;
  adaptiveBackdrop: boolean;
  backgroundStyle: PlayerBackgroundStyle;
  surface: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  onSurface: string;
  onSurfaceMuted: string;
  outline: string;
  gradientStops: [string, string, string];
}
