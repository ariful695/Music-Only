import React from 'react';
import { Bookmark, Home, Search, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { MainTab, MusicTrack, PlayerBackgroundStyle } from '../types/media';
import {
  buildRemainingTrackPath,
  buildWavyCircleArcPath,
  clampProgressPercent,
  getProgressIndicatorDot,
} from '../utils/miniPlayerRing';
import { buildDynamicTrackTheme } from '../utils/palette';
import { getTrackArtFallback, getTrackArtSrc } from '../utils/ytmusicClient';

interface NavigationBarProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  progressPercent: number;
  playerBackgroundStyle?: PlayerBackgroundStyle;
  monochromeControls?: boolean;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onExpandPlayer: () => void;
}

const NAV_ITEMS: { id: MainTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'library', label: 'Library', icon: Bookmark },
];

interface MiniWavyArtworkRingProps {
  track: MusicTrack;
  artSrc: string;
  fallbackSrc: string;
  progressPercent: number;
  isPlaying: boolean;
  primaryColor: string;
  trackBgColor: string;
  sizeClass?: string;
  imgSizeClass?: string;
  instanceKey: string;
}

const MiniWavyArtworkRing: React.FC<MiniWavyArtworkRingProps> = ({
  track,
  artSrc,
  fallbackSrc,
  progressPercent,
  isPlaying,
  primaryColor,
  trackBgColor,
  sizeClass = 'h-12 w-12',
  imgSizeClass = 'h-8 w-8',
  instanceKey,
}) => {
  const cx = 24;
  const cy = 24;
  const radius = 20.4;
  const waveCount = 9;
  const pct = clampProgressPercent(progressPercent);
  const initialAmplitude = isPlaying ? 1.55 : 0;
  const initialActivePath = buildWavyCircleArcPath({
    cx,
    cy,
    radius,
    progressPercent: pct,
    waveCount,
    waveAmplitude: initialAmplitude,
    phaseRad: 0,
  });
  const remainingTrackPath = buildRemainingTrackPath(cx, cy, radius, pct, isPlaying ? 3.2 : 1.6);
  const startDot = getProgressIndicatorDot({
    cx,
    cy,
    radius,
    progressPercent: 0,
    waveCount,
    waveAmplitude: 0,
  });

  return (
    <div
      data-testid="mini-player-wavy-ring"
      data-wavy={isPlaying ? 'true' : 'false'}
      className={`relative flex ${sizeClass} shrink-0 items-center justify-center`}
    >
      <img
        key={`${instanceKey}-${track.id}`}
        src={artSrc}
        alt={track.title}
        referrerPolicy="no-referrer"
        onError={(e) => {
          if (e.currentTarget.src !== fallbackSrc) {
            e.currentTarget.src = fallbackSrc;
          }
        }}
        className={`${imgSizeClass} rounded-full object-cover ring-1 ring-black/25`}
      />
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 48 48" aria-hidden="true">
        {remainingTrackPath && (
          <path d={remainingTrackPath} fill="none" stroke={trackBgColor} strokeWidth="2.4" strokeLinecap="round" />
        )}
        {pct <= 0.4 && <circle cx={startDot.x} cy={startDot.y} r="1.9" fill={primaryColor} />}
        <path
          d={initialActivePath}
          fill="none"
          stroke={primaryColor}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

export const NavigationBar: React.FC<NavigationBarProps> = ({
  activeTab,
  onSelectTab,
  currentTrack,
  isPlaying,
  progressPercent,
  playerBackgroundStyle = 'blur',
  monochromeControls = false,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onExpandPlayer,
}) => {
  const miniArt = currentTrack ? getTrackArtSrc(currentTrack) : '';
  const miniFallback = currentTrack ? getTrackArtFallback(currentTrack) : '';
  const miniTheme = currentTrack
    ? buildDynamicTrackTheme(currentTrack.paletteColors, Boolean(currentTrack.preferLightPlayer), {
        backgroundStyle: playerBackgroundStyle,
        monochromeControls,
        isArtworkBright: currentTrack.isArtworkBright,
        gradientColors: currentTrack.gradientColors,
      })
    : null;

  const accentPrimary = miniTheme ? miniTheme.primary : '#A78BFA';
  const surfaceContainer = miniTheme ? miniTheme.surfaceContainerHigh : 'rgba(255, 255, 255, 0.08)';
  const outlineColor = miniTheme ? miniTheme.outline : 'rgba(255, 255, 255, 0.12)';

  return (
    <>
      {/* Top Metrolist Header: Home & Library Grouped in Rounded Capsule + Separate Search Circle Button */}
      <header
        aria-label="Top Navigation Header"
        className="sticky top-0 z-40 flex w-full items-center justify-between px-4 py-3 bg-black/85 backdrop-blur-xl"
      >
        <div
          className="flex items-center rounded-full p-1 border shadow-xl transition-colors duration-300"
          style={{
            backgroundColor: surfaceContainer,
            borderColor: outlineColor,
          }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 rounded-full px-5 py-2.5 font-slab text-sm font-bold transition-all duration-300 active:scale-95 ${
                  active ? 'shadow-lg' : 'text-zinc-400 hover:text-white'
                }`}
                style={
                  active
                    ? { backgroundColor: accentPrimary, color: '#09090B' }
                    : { color: 'rgba(255, 255, 255, 0.72)' }
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          key="search-circle"
          type="button"
          onClick={() => onSelectTab('search')}
          aria-label="Search"
          aria-current={activeTab === 'search' ? 'page' : undefined}
          className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-full shadow-xl transition-all duration-300 active:scale-92 border ${
            activeTab === 'search' ? 'ring-2 ring-white/30' : ''
          }`}
          style={
            activeTab === 'search'
              ? { backgroundColor: accentPrimary, color: '#09090B', borderColor: accentPrimary }
              : { backgroundColor: surfaceContainer, color: '#F8FAFC', borderColor: outlineColor }
          }
        >
          <Search className="h-5 w-5" />
        </button>
      </header>

      {/* Bottom Floating Capsule Mini-Player */}
      {currentTrack && miniTheme && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center px-3 pb-3">
          <div
            data-testid="floating-mini-player"
            data-theme-primary={miniTheme.primary}
            data-theme-surface={miniTheme.surfaceContainerHigh}
            className="pointer-events-auto relative flex w-full max-w-md items-center justify-between gap-2 overflow-hidden rounded-full border px-2 py-1.5 shadow-2xl backdrop-blur-xl transition-colors duration-300"
            style={{
              backgroundColor: miniTheme.surfaceContainerHigh,
              borderColor: miniTheme.outline,
              color: miniTheme.onSurface,
            }}
          >
            <button
              type="button"
              onClick={onExpandPlayer}
              aria-label={`Expand player: ${currentTrack.title}`}
              className="relative z-10 flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <MiniWavyArtworkRing
                track={currentTrack}
                artSrc={miniArt}
                fallbackSrc={miniFallback}
                progressPercent={progressPercent}
                isPlaying={isPlaying}
                primaryColor={miniTheme.primary}
                trackBgColor={miniTheme.isLight ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.22)'}
                sizeClass="h-12 w-12"
                imgSizeClass="h-[34px] w-[34px]"
                instanceKey="mini"
              />
              <div className="min-w-0 flex-1 overflow-hidden">
                <div
                  className="truncate font-slab text-[15px] font-bold leading-tight"
                  style={{ color: miniTheme.onSurface }}
                >
                  {currentTrack.title}
                </div>
                <div
                  className="truncate font-slab text-[12px] font-normal mt-0.5"
                  style={{ color: miniTheme.onSurfaceMuted }}
                >
                  {currentTrack.artist}
                </div>
              </div>
            </button>

            <div className="relative z-10 flex items-center gap-1.5 shrink-0 pr-0.5">
              <button
                type="button"
                onClick={onPrevTrack}
                aria-label="Previous track"
                className="flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-95"
                style={{
                  backgroundColor: miniTheme.secondaryContainer,
                  color: miniTheme.onSecondaryContainer,
                }}
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause music' : 'Play music'}
                data-testid="mini-player-play-btn"
                className="flex h-11 w-11 items-center justify-center rounded-full transition-all duration-300 active:scale-95 shadow-sm"
                style={{
                  backgroundColor: miniTheme.primary,
                  color: miniTheme.onPrimary,
                }}
              >
                {isPlaying ? (
                  <Pause className="h-[18px] w-[18px] fill-current" />
                ) : (
                  <Play className="h-[18px] w-[18px] fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Next track"
                className="flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-95"
                style={{
                  backgroundColor: miniTheme.secondaryContainer,
                  color: miniTheme.onSecondaryContainer,
                }}
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
