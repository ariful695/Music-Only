import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Cast,
  ChevronDown,
  Download,
  Headphones,
  Heart,
  ListMusic,
  ListPlus,
  LocateFixed,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Moon,
  MoreHorizontal,
  MoreVertical,
  Pause,
  Play,
  PlaySquare,
  Radio,
  Repeat,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { MusicAlbum, MusicTrack, PlayerBackgroundStyle } from '../types/media';
import { EQ_FREQUENCIES } from '../utils/audioEngine';
import { buildDynamicTrackTheme } from '../utils/palette';
import { formatDuration } from '../utils/parsers';
import { MetrolistLyricsView } from './MetrolistLyricsView';
import {
  getAlbumArtFallback,
  getAlbumArtSrc,
  getTrackArtFallback,
  getTrackArtSrc,
} from '../utils/ytmusicClient';

interface FullMusicPlayerProps {
  track: MusicTrack | null;
  queue: MusicTrack[];
  relatedTracks: MusicTrack[];
  relatedPlaylists: MusicAlbum[];
  loadingLyrics?: boolean;
  isPlaying: boolean;
  currentTimeSec: number;
  isLiked: boolean;
  isDownloaded: boolean;
  shuffleEnabled: boolean;
  repeatMode: 'off' | 'all' | 'one';
  eqBands: number[];
  bassBoost: number;
  playbackRate: number;
  sleepTimerMinutes: number | null;
  playerBackgroundStyle?: PlayerBackgroundStyle;
  monochromeControls?: boolean;
  onCollapse: () => void;
  onTogglePlay: () => void;
  onPauseBackgroundAudio: () => void;
  onSeek: (sec: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleLike: () => void;
  onToggleDownload: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSelectTrack: (track: MusicTrack) => void;
  onStartRadio: (track: MusicTrack) => void;
  onReorderQueue: (fromIdx: number, toIdx: number) => void;
  onRemoveFromQueue: (trackId: string) => void;
  onUpdateEqBand: (idx: number, db: number) => void;
  onUpdateBassBoost: (db: number) => void;
  onUpdatePlaybackRate: (rate: number) => void;
  onSetSleepTimer: (mins: number | null) => void;
  onChangeBackgroundStyle?: (style: PlayerBackgroundStyle) => void;
  onToggleMonochromeControls?: () => void;
  onOpenLyricsSources?: () => void;
}

export const FullMusicPlayer: React.FC<FullMusicPlayerProps> = ({
  track,
  queue,
  relatedTracks,
  relatedPlaylists,
  loadingLyrics = false,
  isPlaying,
  currentTimeSec,
  isLiked,
  isDownloaded,
  shuffleEnabled,
  repeatMode,
  eqBands,
  bassBoost,
  playbackRate,
  sleepTimerMinutes,
  onCollapse,
  onTogglePlay,
  onPauseBackgroundAudio,
  onSeek,
  onPrev,
  onNext,
  onToggleLike,
  onToggleDownload,
  onToggleShuffle,
  onCycleRepeat,
  onSelectTrack,
  onStartRadio,
  onReorderQueue,
  onRemoveFromQueue,
  onUpdateEqBand,
  onUpdateBassBoost,
  onUpdatePlaybackRate,
  onSetSleepTimer,
  playerBackgroundStyle = 'blur',
  monochromeControls = false,
  onChangeBackgroundStyle,
  onToggleMonochromeControls,
  onOpenLyricsSources,
}) => {
  const [mediaMode, setMediaMode] = useState<'audio' | 'video'>('audio');
  const [activePanel, setActivePanel] = useState<
    'none' | 'lyrics' | 'queue' | 'menu' | 'eq' | 'sleep' | 'cast' | 'related'
  >('none');
  const [showTranslation, setShowTranslation] = useState(true);
  const [showRomanization, setShowRomanization] = useState(true);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(true);
  const [lyricsFullscreen, setLyricsFullscreen] = useState(false);
  const [showLyricsMenu, setShowLyricsMenu] = useState(false);
  const [shareToast, setShareToast] = useState(false);

  const setPanelSafe = (
    next: 'none' | 'lyrics' | 'queue' | 'menu' | 'eq' | 'sleep' | 'cast' | 'related'
  ) => {
    setActivePanel(next);
    if (next !== 'lyrics') {
      setLyricsFullscreen(false);
      setShowLyricsMenu(false);
    }
  };

  const theme = useMemo(() => {
    if (!track) {
      return buildDynamicTrackTheme(['#06B6D4', '#22D3EE', '#0E7490'], false, {
        backgroundStyle: playerBackgroundStyle,
        monochromeControls,
      });
    }
    return buildDynamicTrackTheme(track.paletteColors, Boolean(track.preferLightPlayer), {
      backgroundStyle: playerBackgroundStyle,
      monochromeControls,
      isArtworkBright: track.isArtworkBright,
      gradientColors: track.gradientColors,
    });
  }, [track, playerBackgroundStyle, monochromeControls]);

  if (!track) return null;

  const isLyricsView = activePanel === 'lyrics';
  const artUrl = getTrackArtSrc(track);
  const artFallback = getTrackArtFallback(track);
  const progressPct =
    track.durationSec > 0 ? Math.min(100, Math.max(0, (currentTimeSec / track.durationSec) * 100)) : 0;

  const displayRelatedTracks =
    relatedTracks.length > 0
      ? relatedTracks
      : queue.filter((q) => q.id !== track.id).slice(0, 5);

  const handleShare = () => {
    setShareToast(true);
    window.setTimeout(() => setShareToast(false), 1800);
  };

  const topControlStyle =
    theme.adaptiveBackdrop || theme.isLight
      ? { backgroundColor: theme.secondaryContainer, color: theme.onSecondaryContainer }
      : { backgroundColor: 'transparent', color: theme.onSurface };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Now playing ${track.title}`}
      data-testid="full-music-player"
      data-theme-light={theme.isLight ? 'true' : 'false'}
      data-bg-style={theme.backgroundStyle}
      data-palette-style={theme.paletteStyle}
      data-lyrics-fullscreen={isLyricsView && lyricsFullscreen ? 'true' : 'false'}
      className={`fixed inset-0 z-50 flex flex-col justify-between transition-colors duration-500 ${
        isLyricsView ? 'h-[100dvh] overflow-hidden' : 'overflow-y-auto'
      }`}
      style={{
        backgroundColor: theme.surface,
        color: theme.onSurface,
      }}
    >
      {/* Metrolist Background Style Layer (Solid / Gradient / Blurred Artwork) */}
      {theme.backgroundStyle === 'gradient' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 50% 22%, ${theme.gradientStops[0]} 0%, ${theme.gradientStops[1]} 48%, ${theme.gradientStops[2]} 82%, #000000 100%)`,
          }}
        />
      )}
      {theme.backgroundStyle === 'blur' && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden bg-black">
          <img
            key={`blur-bg-${track.id}`}
            src={artUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={(e) => {
              if (e.currentTarget.src !== artFallback) {
                e.currentTarget.src = artFallback;
              }
            }}
            className="h-full w-full scale-125 object-cover blur-[56px] saturate-150 brightness-75 transition-opacity duration-700"
          />
          <div
            className="absolute inset-0 transition-all duration-500"
            style={{
              background: isLyricsView
                ? 'linear-gradient(180deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0.88) 100%)'
                : 'linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.56) 55%, rgba(0,0,0,0.78) 100%)',
            }}
          />
        </div>
      )}

      <div
        className={`relative z-10 mx-auto flex w-full max-w-[440px] flex-1 min-h-0 flex-col justify-between px-6 pb-5 pt-4 ${
          isLyricsView ? 'h-full overflow-hidden' : ''
        }`}
      >
        {/* Top Bar: Standard Header (smoothly collapses when lyrics active) */}
        <header
          className={`flex items-center justify-between gap-3 m3-collapse-transition ${
            isLyricsView
              ? 'pointer-events-none -translate-y-4 opacity-0 max-h-0 py-0 overflow-hidden'
              : 'relative translate-y-0 opacity-100 max-h-16 py-1 pointer-events-auto'
          }`}
        >
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse music player"
            className="flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-300 active:scale-92"
            style={topControlStyle}
          >
            <ChevronDown className="h-5 w-5" />
          </button>

          <div
            className="flex items-center gap-1 rounded-2xl p-1 transition-colors duration-300"
            style={{
              backgroundColor:
                theme.adaptiveBackdrop || theme.isLight ? theme.secondaryContainer : 'transparent',
            }}
          >
            <button
              type="button"
              onClick={() => setMediaMode('audio')}
              aria-label="Audio mode"
              className="flex h-11 w-14 items-center justify-center rounded-2xl transition-colors duration-300 active:scale-92"
              style={
                mediaMode === 'audio'
                  ? { backgroundColor: theme.primary, color: theme.onPrimary }
                  : { color: theme.adaptiveBackdrop ? theme.onSecondaryContainer : theme.onSurfaceMuted }
              }
            >
              <Headphones className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaMode('video');
                if (track.videoId) {
                  onPauseBackgroundAudio();
                }
              }}
              aria-label="Video mode"
              className="flex h-11 w-14 items-center justify-center rounded-2xl transition-colors duration-300 active:scale-92"
              style={
                mediaMode === 'video'
                  ? { backgroundColor: theme.primary, color: theme.onPrimary }
                  : { color: theme.adaptiveBackdrop ? theme.onSecondaryContainer : theme.onSurfaceMuted }
              }
            >
              <PlaySquare className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPanelSafe(activePanel === 'cast' ? 'none' : 'cast')}
            aria-label="Cast to device"
            className="flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-300 active:scale-92"
            style={topControlStyle}
          >
            <Cast className="h-5 w-5" />
          </button>
        </header>

        {/* Top Bar: Fullscreen Lyrics Slim Header (smoothly slides down when entering fullscreen) */}
        <header
          className={`flex items-center justify-between gap-3 pb-2 shrink-0 m3-collapse-transition ${
            isLyricsView && lyricsFullscreen
              ? 'relative translate-y-0 opacity-100 max-h-16 py-1 pointer-events-auto'
              : 'pointer-events-none -translate-y-4 opacity-0 max-h-0 py-0 overflow-hidden'
          }`}
        >
          <button
            type="button"
            onClick={() => setPanelSafe('none')}
            aria-label="Back to album artwork"
            className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-95 transition-transform"
          >
            <img
              src={artUrl}
              alt={track.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.src !== artFallback) {
                  e.currentTarget.src = artFallback;
                }
              }}
              className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-md"
            />
            <div className="min-w-0">
              <div className="truncate font-slab text-base font-bold">{track.title}</div>
              <div className="truncate font-slab text-xs" style={{ color: theme.onSurfaceMuted }}>
                {track.artist}
              </div>
            </div>
          </button>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setLyricsFullscreen(false)}
              aria-label="Exit fullscreen lyrics"
              data-testid="lyrics-fullscreen-btn"
              className="flex h-11 w-12 items-center justify-center rounded-l-full rounded-r-md transition-colors duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <Minimize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowLyricsMenu((v) => !v)}
              aria-label="Lyrics options"
              data-testid="lyrics-options-btn"
              className="flex h-11 w-12 items-center justify-center rounded-r-full rounded-l-md transition-colors duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Center Canvas: Smooth Metrolist Morph between Cover Art and Full-Stage Lyrics */}
        <div className="relative flex flex-1 min-h-0 w-full flex-col items-center justify-center overflow-hidden my-1">
          {/* Cover Art Layer */}
          <div
            className={`flex flex-1 flex-col items-center justify-center w-full m3-stage-transition ${
              isLyricsView
                ? 'pointer-events-none absolute inset-0 opacity-0 scale-90 blur-[6px]'
                : 'relative opacity-100 scale-100 blur-0 pointer-events-auto'
            }`}
          >
            {mediaMode === 'video' ? (
              track.videoId ? (
                <div className="relative aspect-square w-full overflow-hidden rounded-[20px] bg-black shadow-2xl border border-white/10">
                  <iframe
                    title={`${track.title} video player`}
                    src={`https://www.youtube.com/embed/${track.videoId}?autoplay=1&rel=0&modestbranding=1`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              ) : (
                <div
                  className="relative aspect-square w-full overflow-hidden rounded-[20px] shadow-2xl flex flex-col items-center justify-center p-6 text-center"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${track.paletteColors[1]}, ${track.paletteColors[2]} 70%, #050507 100%)`,
                  }}
                >
                  <div className="flex items-end gap-1.5 h-20">
                    {[0.5, 0.9, 0.65, 1, 0.75, 0.85, 0.45].map((h, i) => (
                      <span
                        key={i}
                        className={`w-3 rounded-full bg-white/90 transition-all duration-300 ${
                          isPlaying ? 'animate-pulse' : ''
                        }`}
                        style={{ height: `${Math.round((isPlaying ? h : 0.25) * 76)}px` }}
                      />
                    ))}
                  </div>
                  <p className="mt-5 text-xs font-bold uppercase tracking-widest text-white/90">
                    YouTube Music Video Stream
                  </p>
                  <p className="mt-1 font-slab text-sm font-semibold text-white">
                    {track.title} · {formatDuration(currentTimeSec)}
                  </p>
                </div>
              )
            ) : (
              <img
                key={track.id}
                src={artUrl}
                alt={track.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (e.currentTarget.src !== artFallback) {
                    e.currentTarget.src = artFallback;
                  }
                }}
                className="aspect-square w-full max-h-[44vh] rounded-[20px] object-cover shadow-2xl"
              />
            )}
          </div>

          {/* Lyrics Stage Layer (glides in smoothly with fluid scaling & opacity) */}
          <div
            className={`flex flex-1 min-h-0 w-full flex-col m3-stage-transition ${
              isLyricsView
                ? 'relative opacity-100 translate-y-0 scale-100 pointer-events-auto'
                : 'pointer-events-none absolute inset-0 opacity-0 translate-y-6 scale-96'
            }`}
          >
            <MetrolistLyricsView
              trackId={track.id}
              lyrics={track.lyrics}
              lyricsProvider={track.lyricsProvider}
              loadingLyrics={loadingLyrics}
              isPlaying={isPlaying}
              playbackRate={playbackRate}
              currentTimeSec={currentTimeSec}
              showTranslation={showTranslation}
              showRomanization={showRomanization}
              autoScrollEnabled={autoScrollEnabled}
              theme={theme}
              onSeek={onSeek}
              onOpenSources={onOpenLyricsSources}
            />
          </div>
        </div>

        {/* Standard Metadata Row (large title + share / heart) */}
        <div
          className={`flex items-center justify-between gap-3 m3-collapse-transition ${
            !isLyricsView
              ? 'relative opacity-100 translate-y-0 max-h-24 pt-2 pointer-events-auto'
              : 'pointer-events-none opacity-0 -translate-y-3 max-h-0 overflow-hidden py-0'
          }`}
        >
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="overflow-hidden whitespace-nowrap">
              <h2
                className={`font-slab text-2xl font-bold tracking-tight ${
                  track.title.length > 20 ? 'animate-marquee' : 'truncate'
                }`}
              >
                {track.title}
              </h2>
            </div>
            <p className="mt-0.5 truncate font-slab text-sm font-medium" style={{ color: theme.onSurfaceMuted }}>
              {track.artist}
            </p>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share track"
              className="flex h-11 w-12 items-center justify-center rounded-l-full rounded-r-md transition-colors duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleLike}
              aria-label={isLiked ? 'Remove from favorites' : 'Add to favorites'}
              className="flex h-11 w-12 items-center justify-center rounded-r-full rounded-l-md transition-colors duration-300 active:scale-92"
              style={
                isLiked
                  ? { backgroundColor: theme.primary, color: theme.onPrimary }
                  : {
                      backgroundColor: theme.secondaryContainer,
                      color: theme.onSecondaryContainer,
                    }
              }
            >
              <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Compact Lyrics Metadata Row: Artwork thumbnail + split-pill [Fullscreen | More] */}
        <div
          className={`flex items-center justify-between gap-3 m3-collapse-transition ${
            isLyricsView && !lyricsFullscreen
              ? 'relative opacity-100 translate-y-0 max-h-24 pt-2 shrink-0 pointer-events-auto'
              : 'pointer-events-none opacity-0 translate-y-3 max-h-0 overflow-hidden py-0'
          }`}
        >
          <button
            type="button"
            onClick={() => setPanelSafe('none')}
            aria-label="Back to album artwork"
            data-testid="lyrics-compact-art-btn"
            className="flex min-w-0 flex-1 items-center gap-3.5 text-left group active:scale-95 transition-transform"
          >
            <img
              src={artUrl}
              alt={track.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.src !== artFallback) {
                  e.currentTarget.src = artFallback;
                }
              }}
              className="h-14 w-14 shrink-0 rounded-xl object-cover shadow-lg transition-transform duration-200 group-active:scale-95"
            />
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="overflow-hidden whitespace-nowrap">
                <h2
                  className={`font-slab text-xl font-bold tracking-tight ${
                    track.title.length > 22 ? 'animate-marquee' : 'truncate'
                  }`}
                >
                  {track.title}
                </h2>
              </div>
              <p
                className="mt-0.5 truncate font-slab text-sm font-medium"
                style={{ color: theme.onSurfaceMuted }}
              >
                {track.artist}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setLyricsFullscreen(true)}
              aria-label="Fullscreen lyrics"
              data-testid="lyrics-fullscreen-btn"
              className="flex h-11 w-12 items-center justify-center rounded-l-full rounded-r-md transition-colors duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowLyricsMenu((v) => !v)}
              aria-label="Lyrics options"
              data-testid="lyrics-options-btn"
              className="flex h-11 w-12 items-center justify-center rounded-r-full rounded-l-md transition-colors duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>

        {shareToast && !isLyricsView && (
          <p className="mt-1 text-xs font-semibold" style={{ color: theme.primary }}>
            Track link copied for sharing.
          </p>
        )}

        {/* Bottom Player Section: Seekbar + Metrolist Transport + Bottom Utility Bar (Smoothly slides out when entering Fullscreen) */}
        <div
          className={`w-full m3-collapse-transition ${
            isLyricsView && lyricsFullscreen
              ? 'pointer-events-none opacity-0 translate-y-8 max-h-0 overflow-hidden mt-0 py-0'
              : 'relative opacity-100 translate-y-0 max-h-[380px] pointer-events-auto'
          }`}
        >
          {/* Exact Metrolist Vertical-Handle M3 Expressive Seekbar */}
          <div className={isLyricsView ? 'mt-3 shrink-0' : 'mt-4'}>
            <div className="relative flex h-10 items-center">
              {/* Active Left Segment */}
              <div
                className="h-3.5 rounded-full transition-all duration-75"
                style={{
                  width: `max(0px, calc(${progressPct}% - 5px))`,
                  backgroundColor: theme.primary,
                }}
              />

              {/* Tall Vertical Pill Scrubber Handle */}
              <div
                className="mx-1 h-9 w-1.5 shrink-0 rounded-full shadow-sm"
                style={{ backgroundColor: theme.primary }}
              />

              {/* Inactive Right Track with End-Stop Dot */}
              <div
                className="relative flex-1 h-3.5 rounded-full flex items-center justify-end pr-1.5"
                style={{ backgroundColor: theme.surfaceContainerHigh }}
              >
                <span
                  className="h-1 w-1 rounded-full"
                  style={{ backgroundColor: theme.onSurfaceMuted }}
                  aria-hidden="true"
                />
              </div>

              <input
                type="range"
                min={0}
                max={track.durationSec}
                value={Math.floor(currentTimeSec)}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek music track"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <div
              className="mt-0.5 flex items-center justify-between text-xs font-medium font-mono-tabular"
              style={{ color: theme.onSurfaceMuted }}
            >
              <span>{formatDuration(currentTimeSec)}</span>
              <span>{formatDuration(track.durationSec)}</span>
            </div>
          </div>

          {/* Exact Metrolist Transport Row: Circular Prev, Tall Stadium Slab-Serif Play/Pause, Circular Next */}
          <div className={isLyricsView ? 'mt-2.5 flex items-center justify-between gap-3 shrink-0' : 'mt-3 flex items-center justify-between gap-3'}>
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full transition-all duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <SkipBack className="h-5 w-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              data-testid="full-player-play-btn"
              className="flex h-16 flex-1 items-center justify-center gap-2.5 rounded-full font-slab text-xl font-bold shadow-lg transition-all duration-300 active:scale-95"
              style={{ backgroundColor: theme.primary, color: theme.onPrimary }}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-5 w-5 fill-current m3-pop" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-current m3-pop" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full transition-all duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <SkipForward className="h-5 w-5 fill-current" />
            </button>
          </div>

          {/* Exact Metrolist Bottom Utility Bar: 5 Connected Squircle Buttons + Gap + Circular ⋮ */}
          <div className={isLyricsView ? 'mt-3 flex items-center justify-between gap-3 shrink-0' : 'mt-4 flex items-center justify-between gap-3'}>
            <div className="flex items-center gap-1">
              {[
                {
                  key: 'queue',
                  label: 'Up next queue',
                  icon: ListMusic,
                  active: activePanel === 'queue',
                  onClick: () => setPanelSafe(activePanel === 'queue' ? 'none' : 'queue'),
                },
                {
                  key: 'sleep',
                  label: 'Sleep timer',
                  icon: Moon,
                  active: sleepTimerMinutes !== null || activePanel === 'sleep',
                  onClick: () => setPanelSafe(activePanel === 'sleep' ? 'none' : 'sleep'),
                },
                {
                  key: 'shuffle',
                  label: 'Toggle shuffle',
                  icon: Shuffle,
                  active: shuffleEnabled,
                  onClick: onToggleShuffle,
                },
                {
                  key: 'lyrics',
                  label: 'Synced lyrics',
                  icon: MessageSquareQuote,
                  active: activePanel === 'lyrics',
                  onClick: () => setPanelSafe(activePanel === 'lyrics' ? 'none' : 'lyrics'),
                },
                {
                  key: 'repeat',
                  label: `Repeat mode ${repeatMode}`,
                  icon: Repeat,
                  active: repeatMode !== 'off',
                  onClick: onCycleRepeat,
                },
              ].map((btn, idx) => {
                const Icon = btn.icon;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={btn.onClick}
                    aria-label={btn.label}
                    className={`relative flex h-11 w-11 items-center justify-center transition-all duration-300 active:scale-90 ${
                      btn.active
                        ? 'rounded-full'
                        : idx === 0
                          ? 'rounded-l-2xl rounded-r-md'
                          : idx === 4
                            ? 'rounded-r-2xl rounded-l-md'
                            : 'rounded-md'
                    }`}
                    style={
                      btn.active
                        ? { backgroundColor: theme.primary, color: theme.onPrimary }
                        : {
                            backgroundColor: theme.secondaryContainer,
                            color: theme.onSecondaryContainer,
                          }
                    }
                  >
                    <Icon className={`h-4 w-4 ${btn.active ? 'm3-pop' : ''}`} />
                    {btn.key === 'repeat' && repeatMode === 'one' && (
                      <span className="absolute text-[9px] font-black">1</span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setPanelSafe(activePanel === 'menu' ? 'none' : 'menu')}
              aria-label="More track options"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-300 active:scale-92"
              style={{
                backgroundColor: theme.secondaryContainer,
                color: theme.onSecondaryContainer,
              }}
            >
              <MoreVertical className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Lyrics Options Bottom Sheet (from split-pill ··· in Lyrics view) */}
      {isLyricsView && showLyricsMenu && (
        <div
          data-testid="lyrics-options-sheet"
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-3xl bg-[#111318] p-5 text-white border-t border-white/15 shadow-2xl"
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-600" />
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <h3 className="font-slab text-base font-bold">Lyrics Options</h3>
              <p className="text-[11px] text-zinc-400">
                Provider:{' '}
                <span className="font-semibold text-white">
                  {track.lyricsProvider && track.lyricsProvider !== 'none'
                    ? track.lyricsProvider
                    : 'Not matched'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowLyricsMenu(false)}
              aria-label="Close lyrics options"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setAutoScrollEnabled((v) => !v)}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl p-3 text-xs font-semibold transition-colors"
              style={
                autoScrollEnabled
                  ? { backgroundColor: theme.primary, color: theme.onPrimary }
                  : { backgroundColor: '#18181B', color: '#E4E4E7' }
              }
            >
              <LocateFixed className="h-4 w-4" />
              <span>Auto-scroll</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTranslation((v) => !v)}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl p-3 text-xs font-semibold transition-colors"
              style={
                showTranslation
                  ? { backgroundColor: theme.primary, color: theme.onPrimary }
                  : { backgroundColor: '#18181B', color: '#E4E4E7' }
              }
            >
              <Sparkles className="h-4 w-4" />
              <span>Translate</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRomanization((v) => !v)}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl p-3 text-xs font-semibold transition-colors"
              style={
                showRomanization
                  ? { backgroundColor: theme.primary, color: theme.onPrimary }
                  : { backgroundColor: '#18181B', color: '#E4E4E7' }
              }
            >
              <MessageSquareQuote className="h-4 w-4" />
              <span>Romanize</span>
            </button>
          </div>
          <div className="mt-2.5 space-y-2">
            {onOpenLyricsSources && (
              <button
                type="button"
                onClick={() => {
                  setShowLyricsMenu(false);
                  onOpenLyricsSources();
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
              >
                <span>Manual lyrics sources</span>
                <span className="text-xs text-zinc-400">
                  {track.lyricsProvider && track.lyricsProvider !== 'none'
                    ? track.lyricsProvider
                    : 'Configure'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanelSafe('none')}
              className="flex w-full items-center justify-between rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
            >
              <span>Back to album cover</span>
              <span className="text-xs text-zinc-400">Player view</span>
            </button>
          </div>
        </div>
      )}

      {/* Queue Drawer Sheet */}
      {activePanel === 'queue' && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-3xl bg-[#111318] p-5 text-white border-t border-white/15 shadow-2xl">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-600" />
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="font-slab text-base font-bold">Up Next Queue ({queue.length})</h3>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close queue"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {queue.map((qItem, idx) => (
              <div
                key={`${qItem.id}-${idx}`}
                className={`flex items-center justify-between gap-2 rounded-2xl p-2.5 ${
                  qItem.id === track.id ? 'bg-white/15' : 'bg-zinc-900/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(qItem)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-sm font-semibold">{qItem.title}</div>
                  <div className="truncate text-xs text-zinc-400">{qItem.artist}</div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onReorderQueue(idx, idx - 1)}
                    aria-label={`Move ${qItem.title} up`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === queue.length - 1}
                    onClick={() => onReorderQueue(idx, idx + 1)}
                    aria-label={`Move ${qItem.title} down`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(qItem.id)}
                    aria-label={`Remove ${qItem.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Related Sheet ("You might also like" + "Recommended playlists") */}
      {activePanel === 'related' && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-3xl bg-[#101822] p-5 text-white border-t border-white/15 shadow-2xl">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-600" />
          <div className="flex items-center justify-between pb-3">
            <h3 className="font-slab text-lg font-bold">Related</h3>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close related sheet"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <h4 className="mt-1 mb-2.5 font-slab text-base font-bold">You might also like</h4>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {displayRelatedTracks.map((rel) => (
              <div key={rel.id} className="flex items-center justify-between gap-3 py-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTrack(rel);
                    setActivePanel('none');
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <img
                    src={getTrackArtSrc(rel)}
                    alt={rel.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.src = getTrackArtFallback(rel);
                    }}
                    className="h-11 w-11 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{rel.title}</div>
                    <div className="truncate text-xs text-zinc-400">{rel.artist}</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTrack(rel)}
                  aria-label={`Play related ${rel.title}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10"
                >
                  <ListPlus className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {relatedPlaylists.length > 0 && (
            <>
              <h4 className="mt-4 mb-2 font-slab text-base font-bold">Recommended playlists</h4>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {relatedPlaylists.slice(0, 5).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      onStartRadio(track);
                      setActivePanel('none');
                    }}
                    className="w-28 shrink-0 text-left"
                  >
                    <img
                      src={getAlbumArtSrc(pl)}
                      alt={pl.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = getAlbumArtFallback(pl);
                      }}
                      className="h-28 w-28 rounded-2xl object-cover border border-white/10"
                    />
                    <div className="mt-1 truncate text-xs font-semibold text-white">{pl.title}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Overflow ⋮ Menu Sheet */}
      {activePanel === 'menu' && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-3xl bg-[#111318] p-5 text-white border-t border-white/15 shadow-2xl">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-600" />
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="font-slab text-base font-bold">Track Options</h3>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close track menu"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setActivePanel('related')}
              className="flex items-center gap-2.5 rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
            >
              <Sparkles className="h-4 w-4" />
              <span>Related</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleDownload();
                setActivePanel('none');
              }}
              className="flex items-center gap-2.5 rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
            >
              <Download className="h-4 w-4" />
              <span>{isDownloaded ? 'Downloaded' : 'Download'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('eq')}
              className="flex items-center gap-2.5 rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
            >
              <Sliders className="h-4 w-4" />
              <span>10-Band EQ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onStartRadio(track);
                setActivePanel('none');
              }}
              className="flex items-center gap-2.5 rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
            >
              <Radio className="h-4 w-4" />
              <span>Start Radio</span>
            </button>
            {onOpenLyricsSources && (
              <button
                type="button"
                onClick={() => {
                  setActivePanel('none');
                  onOpenLyricsSources();
                }}
                className="col-span-2 flex items-center justify-between gap-2.5 rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
              >
                <span className="flex items-center gap-2.5">
                  <MessageSquareQuote className="h-4 w-4" />
                  <span>Manual lyrics sources</span>
                </span>
                <span className="text-xs text-zinc-400">
                  {track.lyricsProvider && track.lyricsProvider !== 'none'
                    ? track.lyricsProvider
                    : 'Configure'}
                </span>
              </button>
            )}
          </div>
          <div className="mt-4 rounded-2xl bg-zinc-900 p-3.5 text-xs text-zinc-300 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">Player Backdrop & Button Theme</span>
              <span className="text-[11px] text-zinc-400">{theme.paletteStyle}</span>
            </div>
            {onChangeBackgroundStyle && (
              <div className="grid grid-cols-3 gap-1.5">
                {(['solid', 'gradient', 'blur'] as PlayerBackgroundStyle[]).map((styleOpt) => (
                  <button
                    key={styleOpt}
                    type="button"
                    onClick={() => onChangeBackgroundStyle(styleOpt)}
                    className="rounded-xl py-2 text-[11px] font-bold capitalize transition-colors"
                    style={
                      playerBackgroundStyle === styleOpt
                        ? { backgroundColor: theme.primary, color: theme.onPrimary }
                        : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#E4E4E7' }
                    }
                  >
                    {styleOpt}
                  </button>
                ))}
              </div>
            )}
            {onToggleMonochromeControls && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (monochromeControls) onToggleMonochromeControls();
                  }}
                  className="rounded-xl py-2 text-[11px] font-bold transition-colors"
                  style={
                    !monochromeControls
                      ? { backgroundColor: theme.primary, color: theme.onPrimary }
                      : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#E4E4E7' }
                  }
                >
                  Artwork Tint
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!monochromeControls) onToggleMonochromeControls();
                  }}
                  className="rounded-xl py-2 text-[11px] font-bold transition-colors"
                  style={
                    monochromeControls
                      ? { backgroundColor: '#FFFFFF', color: '#09090B' }
                      : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#E4E4E7' }
                  }
                >
                  Monochrome
                </button>
              </div>
            )}
          </div>
          <div className="mt-3 rounded-2xl bg-zinc-900 p-3.5 text-xs text-zinc-300">
            <div className="font-bold text-white mb-1">Song Credits</div>
            <div>Title: {track.title}</div>
            <div>Artists: {track.artist}</div>
            <div>
              Album: {track.albumTitle} ({track.year}) · {track.bpm} BPM
            </div>
          </div>
        </div>
      )}

      {/* 10-Band Equalizer & Pitch/Tempo Sheet */}
      {activePanel === 'eq' && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-3xl bg-[#111318] p-5 text-white border-t border-white/15 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="font-slab text-base font-bold">10-Band Equalizer & Tempo</h3>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close equalizer"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-5 gap-3 sm:grid-cols-10">
            {EQ_FREQUENCIES.map((freq, idx) => (
              <div key={freq} className="flex flex-col items-center gap-1.5">
                <input
                  type="range"
                  min={-12}
                  max={12}
                  value={eqBands[idx] ?? 0}
                  onChange={(e) => onUpdateEqBand(idx, Number(e.target.value))}
                  aria-label={`${freq} Hz band`}
                  className="h-20 w-1.5 accent-white [writing-mode:vertical-lr] rotate-180 cursor-pointer"
                />
                <span className="text-[10px] text-zinc-400 font-mono-tabular">
                  {freq >= 1000 ? `${freq / 1000}k` : freq}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
            <label className="text-xs text-zinc-300">
              Bass Boost: <span className="font-mono-tabular font-bold">+{bassBoost} dB</span>
              <input
                type="range"
                min={0}
                max={12}
                value={bassBoost}
                onChange={(e) => onUpdateBassBoost(Number(e.target.value))}
                className="mt-1.5 w-full accent-white"
              />
            </label>
            <label className="text-xs text-zinc-300">
              Pitch / Tempo:{' '}
              <span className="font-mono-tabular font-bold">{playbackRate.toFixed(2)}x</span>
              <input
                type="range"
                min={0.75}
                max={1.5}
                step={0.05}
                value={playbackRate}
                onChange={(e) => onUpdatePlaybackRate(Number(e.target.value))}
                className="mt-1.5 w-full accent-white"
              />
            </label>
          </div>
        </div>
      )}

      {/* Sleep Timer Sheet */}
      {activePanel === 'sleep' && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-3xl bg-[#111318] p-5 text-white border-t border-white/15 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="font-slab text-base font-bold">Sleep Timer (Fade-Out)</h3>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close sleep timer"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {[null, 15, 30, 45, 60].map((mins) => (
              <button
                key={String(mins)}
                type="button"
                onClick={() => {
                  onSetSleepTimer(mins);
                  setActivePanel('none');
                }}
                className={`min-h-[40px] rounded-full px-4 text-xs font-semibold ${
                  sleepTimerMinutes === mins ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300'
                }`}
              >
                {mins === null ? 'Off' : `${mins} min`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cast / DLNA Sheet */}
      {activePanel === 'cast' && (
        <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-3xl bg-[#111318] p-5 text-white border-t border-white/15 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="font-slab text-base font-bold">Cast & DLNA Devices</h3>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              aria-label="Close cast picker"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {['Living Room TV (Google Cast)', 'Studio Soundbar (DLNA)'].map((dev) => (
              <button
                key={dev}
                type="button"
                onClick={() => setActivePanel('none')}
                className="flex w-full items-center justify-between rounded-2xl bg-zinc-900 p-3.5 text-sm font-semibold hover:bg-zinc-800"
              >
                <span>{dev}</span>
                <span className="text-xs text-emerald-400">Ready</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
