import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import type { DynamicTrackTheme, LyricLine } from '../types/media';
import { audioEngine } from '../utils/audioEngine';
import { computeLyricWordProgress, findActiveLyricIndex } from '../utils/parsers';

interface MetrolistLyricsViewProps {
  trackId: string;
  lyrics: LyricLine[];
  lyricsProvider?: string;
  loadingLyrics?: boolean;
  isPlaying: boolean;
  playbackRate: number;
  currentTimeSec: number;
  showTranslation: boolean;
  showRomanization: boolean;
  autoScrollEnabled: boolean;
  theme: DynamicTrackTheme;
  onSeek: (sec: number) => void;
  onOpenSources?: () => void;
}

export const MetrolistLyricsView: React.FC<MetrolistLyricsViewProps> = ({
  trackId,
  lyrics,
  loadingLyrics = false,
  isPlaying,
  playbackRate,
  currentTimeSec,
  showTranslation,
  showRomanization,
  autoScrollEnabled,
  theme,
  onSeek,
  onOpenSources,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isProgrammaticScrollingRef = useRef<boolean>(false);
  const programmaticScrollUntilRef = useRef<number>(0);
  const lastProgrammaticTopRef = useRef<number>(0);
  const manualPauseTimerRef = useRef<number | null>(null);

  const [manualPaused, setManualPaused] = useState(false);
  const [smoothTimeSec, setSmoothTimeSec] = useState(currentTimeSec);
  const lastSyncRef = useRef<{ baseSec: number; wallMs: number }>({
    baseSec: currentTimeSec,
    wallMs: performance.now(),
  });
  const lastLiveSeenRef = useRef<number>(-1);

  // Reset manual scroll pause & clock when track changes
  useEffect(() => {
    setManualPaused(false);
    setSmoothTimeSec(currentTimeSec);
    lastSyncRef.current = { baseSec: currentTimeSec, wallMs: performance.now() };
    lastLiveSeenRef.current = -1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId]);

  useEffect(() => {
    lastSyncRef.current = { baseSec: currentTimeSec, wallMs: performance.now() };
    setSmoothTimeSec(currentTimeSec);
  }, [currentTimeSec]);

  // Smooth ~30fps time interpolation while playing so karaoke sweep & line advances glide cleanly across HTML5, YT IFrame, & synth
  useEffect(() => {
    if (!isPlaying || lyrics.length === 0) return;
    let rafId = 0;
    let lastEmitMs = 0;

    const tick = (now: number) => {
      const liveTime = audioEngine.getCurrentTimeSec();
      if (liveTime !== null && Math.abs(liveTime - lastLiveSeenRef.current) > 0.015) {
        lastLiveSeenRef.current = liveTime;
        lastSyncRef.current = { baseSec: liveTime, wallMs: now };
      }

      if (now - lastEmitMs >= 32) {
        lastEmitMs = now;
        const dt = ((now - lastSyncRef.current.wallMs) / 1000) * playbackRate;
        setSmoothTimeSec(lastSyncRef.current.baseSec + Math.max(0, dt));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, playbackRate, lyrics.length]);

  const activeIdx = findActiveLyricIndex(lyrics, smoothTimeSec);
  const focusIndex = activeIdx >= 0 ? activeIdx : 0;

  // Center active line helper
  const centerActiveLine = (behavior: ScrollBehavior) => {
    const container = containerRef.current;
    const targetEl = lineRefs.current[focusIndex];
    if (!container || !targetEl) return;
    const containerHeight = container.clientHeight;
    if (containerHeight <= 0) return;
    const maxScrollTop = Math.max(0, container.scrollHeight - containerHeight);
    const targetTop = Math.min(
      maxScrollTop,
      Math.max(0, targetEl.offsetTop - containerHeight * 0.44 + targetEl.offsetHeight * 0.5)
    );
    lastProgrammaticTopRef.current = targetTop;
    isProgrammaticScrollingRef.current = true;
    programmaticScrollUntilRef.current = performance.now() + (behavior === 'smooth' ? 2400 : 400);
    container.scrollTo({ top: targetTop, behavior });
  };

  // Clear programmatic flag reliably when browser finishes smooth scroll
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onScrollEnd = () => {
      if (Math.abs(container.scrollTop - lastProgrammaticTopRef.current) <= 24) {
        isProgrammaticScrollingRef.current = false;
      }
    };
    container.addEventListener('scrollend', onScrollEnd);
    return () => container.removeEventListener('scrollend', onScrollEnd);
  }, [lyrics.length]);

  // Smooth Metrolist centered auto-scroll whenever active lyric index changes (including -1 -> 0)
  useEffect(() => {
    if (!autoScrollEnabled || manualPaused || lyrics.length === 0) return;
    centerActiveLine('smooth');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIdx, focusIndex, autoScrollEnabled, manualPaused, lyrics.length, trackId]);

  // Center active line immediately after DOM paints on mount or track/lyrics list replacement
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => centerActiveLine('auto'));
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, lyrics.length]);

  // Re-center active lyric smoothly when container height changes (e.g. toggling fullscreen lyrics or viewport resize)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    let prevHeight = container.clientHeight;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextHeight = Math.round(entry.contentRect.height);
      if (nextHeight > 0 && Math.abs(nextHeight - prevHeight) > 8) {
        prevHeight = nextHeight;
        if (autoScrollEnabled && !manualPaused && lyrics.length > 0) {
          centerActiveLine('smooth');
        }
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusIndex, autoScrollEnabled, manualPaused, lyrics.length]);

  const scheduleAutoResume = () => {
    isProgrammaticScrollingRef.current = false;
    setManualPaused(true);
    if (manualPauseTimerRef.current !== null) {
      window.clearTimeout(manualPauseTimerRef.current);
    }
    manualPauseTimerRef.current = window.setTimeout(() => {
      setManualPaused(false);
    }, 5000);
  };

  // Wheel / touch gestures always indicate intentional user browsing, even mid-animation
  const handleDirectUserScroll = () => {
    scheduleAutoResume();
  };

  // Scroll events only pause if outside programmatic smooth-scroll cycle and away from target
  const handleScrollEvent = () => {
    const container = containerRef.current;
    if (!container) return;
    if (Math.abs(container.scrollTop - lastProgrammaticTopRef.current) <= 20) {
      isProgrammaticScrollingRef.current = false;
      return;
    }
    if (
      isProgrammaticScrollingRef.current &&
      performance.now() < programmaticScrollUntilRef.current
    ) {
      return;
    }
    scheduleAutoResume();
  };

  useEffect(() => {
    return () => {
      if (manualPauseTimerRef.current !== null) {
        window.clearTimeout(manualPauseTimerRef.current);
      }
    };
  }, []);

  const handleResumeAutoScroll = () => {
    setManualPaused(false);
    if (manualPauseTimerRef.current !== null) {
      window.clearTimeout(manualPauseTimerRef.current);
    }
    centerActiveLine('smooth');
  };

  const activeTextColor = theme.isLight ? theme.onSurface : '#FFFFFF';
  const dimWordColor = theme.isLight ? 'rgba(24, 20, 14, 0.36)' : 'rgba(255, 255, 255, 0.38)';
  const showIntroDots = activeIdx === -1 && lyrics.length > 0 && lyrics[0].timeSec > 1.5;

  if (lyrics.length === 0) {
    return (
      <div
        data-testid="metrolist-lyrics-view"
        className="flex flex-1 min-h-0 flex-col items-center justify-center px-6 text-center"
      >
        <p className="font-slab text-xl font-bold" style={{ color: activeTextColor }}>
          {loadingLyrics ? 'Loading synced lyrics...' : 'No synced lyrics found'}
        </p>
        <p className="mt-2 text-xs" style={{ color: theme.onSurfaceMuted }}>
          {loadingLyrics
            ? 'Checking enabled lyrics providers...'
            : 'Enable or reorder sources to search another database.'}
        </p>
        {onOpenSources && !loadingLyrics && (
          <button
            type="button"
            onClick={onOpenSources}
            className="mt-4 rounded-full px-4 py-2 text-xs font-bold transition-colors"
            style={{ backgroundColor: theme.primary, color: theme.onPrimary }}
          >
            Manual lyrics sources
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="metrolist-lyrics-view"
      data-autoscroll-paused={manualPaused ? 'true' : 'false'}
      data-active-lyric-index={activeIdx}
      className="relative flex flex-1 min-h-0 w-full flex-col"
    >
      <div
        ref={containerRef}
        onWheel={handleDirectUserScroll}
        onTouchMove={handleDirectUserScroll}
        onScroll={handleScrollEvent}
        className="no-scrollbar relative flex-1 overflow-y-auto px-3 sm:px-5"
        style={{
          maskImage:
            'linear-gradient(180deg, transparent 0%, rgba(0,0,0,1) 18%, rgba(0,0,0,1) 82%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(180deg, transparent 0%, rgba(0,0,0,1) 18%, rgba(0,0,0,1) 82%, transparent 100%)',
        }}
      >
        {/* Top spacer so even line 0 sits comfortably at vertical center */}
        <div className="h-[34%]" aria-hidden="true" />

        <div className="flex flex-col items-center space-y-9 py-4">
          {showIntroDots && (
            <div
              aria-label="Instrumental intro"
              className="flex items-center justify-center gap-2 py-2"
            >
              {[0, 1, 2].map((dotIdx) => {
                const progress = Math.min(1, Math.max(0, smoothTimeSec / lyrics[0].timeSec));
                const lit = progress >= (dotIdx + 1) / 3.4;
                return (
                  <span
                    key={dotIdx}
                    className={`h-2.5 w-2.5 rounded-full transition-all duration-300 ${
                      isPlaying && !lit ? 'animate-pulse' : ''
                    }`}
                    style={{
                      backgroundColor: activeTextColor,
                      opacity: lit ? 0.95 : 0.35,
                      transform: lit ? 'scale(1.15)' : 'scale(0.95)',
                    }}
                  />
                );
              })}
            </div>
          )}

          {lyrics.map((line, idx) => {
            const isCurrent = idx === activeIdx;
            const distance = activeIdx >= 0 ? Math.abs(idx - activeIdx) : idx;
            const nextTimeSec = lyrics[idx + 1]?.timeSec;
            const wordStates = isCurrent
              ? computeLyricWordProgress(line, nextTimeSec, smoothTimeSec, true)
              : null;

            return (
              <button
                key={`${line.timeSec}-${idx}`}
                ref={(el) => {
                  lineRefs.current[idx] = el;
                }}
                type="button"
                data-lyric-active={isCurrent ? 'true' : 'false'}
                onClick={() => {
                  setManualPaused(false);
                  setSmoothTimeSec(line.timeSec);
                  lastSyncRef.current = { baseSec: line.timeSec, wallMs: performance.now() };
                  lastLiveSeenRef.current = -1;
                  onSeek(line.timeSec);
                }}
                className={`group block w-full max-w-[380px] rounded-2xl px-2 py-1 text-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isCurrent
                    ? 'scale-[1.03] opacity-100'
                    : distance <= 1
                      ? 'scale-100 opacity-38 hover:opacity-78'
                      : 'scale-[0.97] opacity-26 hover:opacity-68'
                }`}
              >
                <div
                  className={`font-slab font-bold tracking-tight transition-transform duration-500 ${
                    line.isBackground
                      ? 'text-[22px] sm:text-[24px] italic leading-[1.24]'
                      : 'text-[29px] sm:text-[31px] leading-[1.2]'
                  }`}
                >
                  {isCurrent && wordStates && wordStates.length > 0 ? (
                    <span className="inline">
                      {wordStates.map((w, wi) => {
                        const pct = Math.round(w.progress * 100);
                        return (
                          <React.Fragment key={`${wi}-${w.text}`}>
                            <span
                              className="inline-block"
                              style={
                                pct >= 100
                                  ? { color: activeTextColor }
                                  : pct <= 0
                                    ? { color: dimWordColor }
                                    : {
                                        backgroundImage: `linear-gradient(90deg, ${activeTextColor} 0%, ${activeTextColor} ${pct}%, ${dimWordColor} ${Math.min(100, pct + 14)}%, ${dimWordColor} 100%)`,
                                        WebkitBackgroundClip: 'text',
                                        backgroundClip: 'text',
                                        color: 'transparent',
                                      }
                              }
                            >
                              {w.text}
                            </span>
                            {wi < wordStates.length - 1 ? ' ' : ''}
                          </React.Fragment>
                        );
                      })}
                    </span>
                  ) : (
                    <span style={{ color: activeTextColor }}>{line.text}</span>
                  )}
                </div>

                {showTranslation && line.translation && (
                  <div
                    className={`mt-1.5 font-sans text-xs sm:text-sm font-medium transition-opacity duration-300 ${
                      isCurrent ? 'opacity-85' : 'opacity-65'
                    }`}
                    style={{ color: activeTextColor }}
                  >
                    {line.translation}
                  </div>
                )}
                {showRomanization && line.romanization && (
                  <div
                    className={`mt-0.5 font-sans text-[11px] sm:text-xs italic transition-opacity duration-300 ${
                      isCurrent ? 'opacity-75' : 'opacity-55'
                    }`}
                    style={{ color: activeTextColor }}
                  >
                    {line.romanization}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom spacer so last line also scrolls to vertical center */}
        <div className="h-[42%]" aria-hidden="true" />
      </div>

      {/* Floating Re-sync pill when user manually scrolls lyrics */}
      {manualPaused && autoScrollEnabled && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
          <button
            type="button"
            onClick={handleResumeAutoScroll}
            data-testid="lyrics-resync-btn"
            className="pointer-events-auto flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold shadow-xl backdrop-blur-md transition-transform active:scale-95"
            style={{
              backgroundColor: theme.primary,
              color: theme.onPrimary,
            }}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>Sync</span>
          </button>
        </div>
      )}
    </div>
  );
};
