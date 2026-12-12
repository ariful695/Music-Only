import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { FullMusicPlayer } from './components/FullMusicPlayer';
import { LibraryHub } from './components/LibraryHub';
import { ManualLyricsSourcesSheet } from './components/ManualLyricsSourcesSheet';
import { MusicHub } from './components/MusicHub';
import { NavigationBar } from './components/NavigationBar';
import { UniversalSearchHub } from './components/UniversalSearchHub';
import {
  SEED_ALBUMS,
  SEED_SMART_PLAYLISTS,
  SEED_TRACKS,
} from './data/catalog';
import {
  DEFAULT_LYRICS_SOURCES,
  type LyricsProviderId,
  type LyricsSourceConfig,
  type MainTab,
  type MusicAlbum,
  type MusicTrack,
  type PlayerBackgroundStyle,
  type SmartPlaylist,
} from './types/media';
import { audioEngine, type PlaybackBackendMode } from './utils/audioEngine';
import { initMetrolistButtonMotion } from './utils/metrolistMotion';
import { cacheTrackAnalysis, getCachedTrackAnalysis } from './utils/paletteCache';
import { buildSearchRadioQueue } from './utils/searchHistory';
import {
  extractArtworkAnalysisFromImageUrl,
  fetchYtLyrics,
  fetchYtRelated,
  getTrackArtSrc,
} from './utils/ytmusicClient';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('home');

  // Music Player & Library state
  const [knownTracks, setKnownTracks] = useState<MusicTrack[]>(SEED_TRACKS);
  const [queue, setQueue] = useState<MusicTrack[]>(SEED_TRACKS);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(SEED_TRACKS[0]);
  const [relatedTracks, setRelatedTracks] = useState<MusicTrack[]>([]);
  const [relatedPlaylists, setRelatedPlaylists] = useState<MusicAlbum[]>(SEED_ALBUMS);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [playbackMode, setPlaybackMode] = useState<PlaybackBackendMode>('idle');
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(4);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>(() =>
    readStoredJson('euthopiar_liked_tracks', ['trk-shape', 'trk-blinding', 'trk-love-story'])
  );
  const [downloadedTrackIds, setDownloadedTrackIds] = useState<string[]>(() =>
    readStoredJson('euthopiar_downloaded_tracks', ['trk-turu', 'trk-show-me-love'])
  );
  const [recentTrackIds, setRecentTrackIds] = useState<string[]>(() =>
    readStoredJson('euthopiar_recent_tracks', ['trk-shape', 'trk-blinding', 'trk-turu'])
  );
  const [smartPlaylists, setSmartPlaylists] = useState<SmartPlaylist[]>(() =>
    readStoredJson('euthopiar_playlists', SEED_SMART_PLAYLISTS)
  );

  // Audio DSP & Account Settings
  const [eqBands, setEqBands] = useState<number[]>(() => Array(10).fill(0));
  const [bassBoost, setBassBoost] = useState(2);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [gaplessEnabled, setGaplessEnabled] = useState(true);
  const [normalizeAudio, setNormalizeAudio] = useState(true);
  const [skipSilence, setSkipSilence] = useState(false);
  const [scrobbleLastFm, setScrobbleLastFm] = useState(true);
  const [playerBackgroundStyle, setPlayerBackgroundStyle] = useState<PlayerBackgroundStyle>(() =>
    readStoredJson<PlayerBackgroundStyle>('euthopiar_player_bg_style_v2', 'blur')
  );
  const [monochromeControls, setMonochromeControls] = useState<boolean>(() =>
    readStoredJson<boolean>('euthopiar_monochrome_controls_v2', false)
  );
  const [lyricsSources, setLyricsSources] = useState<LyricsSourceConfig[]>(() =>
    readStoredJson<LyricsSourceConfig[]>('euthopiar_lyrics_sources_v1', DEFAULT_LYRICS_SOURCES)
  );
  const [showLyricsSourcesModal, setShowLyricsSourcesModal] = useState(false);

  // Persist user music collections & preferences to localStorage
  useEffect(() => {
    localStorage.setItem('euthopiar_liked_tracks', JSON.stringify(likedTrackIds));
  }, [likedTrackIds]);
  useEffect(() => {
    localStorage.setItem('euthopiar_downloaded_tracks', JSON.stringify(downloadedTrackIds));
  }, [downloadedTrackIds]);
  useEffect(() => {
    localStorage.setItem('euthopiar_recent_tracks', JSON.stringify(recentTrackIds));
  }, [recentTrackIds]);
  useEffect(() => {
    localStorage.setItem('euthopiar_playlists', JSON.stringify(smartPlaylists));
  }, [smartPlaylists]);
  useEffect(() => {
    localStorage.setItem('euthopiar_player_bg_style_v2', JSON.stringify(playerBackgroundStyle));
  }, [playerBackgroundStyle]);
  useEffect(() => {
    localStorage.setItem('euthopiar_monochrome_controls_v2', JSON.stringify(monochromeControls));
  }, [monochromeControls]);
  useEffect(() => {
    localStorage.setItem('euthopiar_lyrics_sources_v1', JSON.stringify(lyricsSources));
  }, [lyricsSources]);

  const registerKnownTracks = useCallback((items: MusicTrack[]) => {
    setKnownTracks((prev) => {
      const byId = new Map(prev.map((t) => [t.id, t]));
      for (const item of items) {
        byId.set(item.id, item);
      }
      return Array.from(byId.values()).slice(0, 80);
    });
  }, []);

  const handleNextTrack = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    if (repeatMode === 'one') {
      setCurrentTimeSec(0);
      audioEngine.seek(0);
      if (isMusicPlaying) audioEngine.playTrack(currentTrack, 0);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const nextIdx = shuffleEnabled
      ? Math.floor(Math.random() * queue.length)
      : (idx + 1) % queue.length;
    const nextTrack = queue[nextIdx];
    setCurrentTrack(nextTrack);
    setCurrentTimeSec(0);
    setIsMusicPlaying(true);
    audioEngine.playTrack(nextTrack, 0);
  }, [currentTrack, queue, repeatMode, shuffleEnabled, isMusicPlaying]);

  const handleNextRef = useRef(handleNextTrack);
  useEffect(() => {
    handleNextRef.current = handleNextTrack;
  }, [handleNextTrack]);

  // Bind audioEngine live callbacks once
  useEffect(() => {
    const cleanupMotion = initMetrolistButtonMotion();
    audioEngine.setCallbacks({
      onTimeUpdate: (sec) => setCurrentTimeSec(sec),
      onDurationChange: (dur) => {
        setCurrentTrack((prev) => (prev ? { ...prev, durationSec: dur } : prev));
      },
      onEnded: () => handleNextRef.current(),
      onModeChange: (mode) => setPlaybackMode(mode),
    });
    return () => {
      cleanupMotion();
    };
  }, []);

  const handlePrevTrack = () => {
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = (idx - 1 + queue.length) % queue.length;
    const prevTrack = queue[prevIdx];
    setCurrentTrack(prevTrack);
    setCurrentTimeSec(0);
    setIsMusicPlaying(true);
    audioEngine.playTrack(prevTrack, 0);
  };

  // Fallback ticker only when in synth or idle mode
  useEffect(() => {
    if (!isMusicPlaying || !currentTrack) return;
    if (playbackMode === 'html5-audio' || playbackMode === 'youtube-iframe') return;
    const id = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        const next = prev + playbackRate;
        if (next >= currentTrack.durationSec) {
          handleNextRef.current();
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isMusicPlaying, currentTrack, playbackMode, playbackRate]);

  // Dynamic YouTube cover art palette extraction, multi-provider synced lyrics, & Related tracks
  const currentTrackId = currentTrack?.id ?? null;
  const currentVideoId = currentTrack?.videoId ?? null;
  const currentThumb = currentTrack?.thumbnailUrl ?? null;
  const enabledLyricsProviders = lyricsSources.filter((s) => s.enabled).map((s) => s.id);
  const enabledLyricsKey = enabledLyricsProviders.join(',');

  useEffect(() => {
    if (!currentTrack) return;
    let cancelled = false;

    const resolvedArtSrc = getTrackArtSrc(currentTrack);
    if (resolvedArtSrc && !resolvedArtSrc.startsWith('data:')) {
      extractArtworkAnalysisFromImageUrl(resolvedArtSrc).then((analysis) => {
        if (cancelled || !analysis) return;
        cacheTrackAnalysis(currentTrack, analysis);
        const updatedTrack = {
          ...currentTrack,
          paletteColors: analysis.paletteColors,
          gradientColors: analysis.gradientColors,
          isArtworkBright: analysis.isArtworkBright,
        };
        setCurrentTrack((prev) => (prev && prev.id === currentTrack.id ? updatedTrack : prev));
        setQueue((prevQueue) =>
          prevQueue.map((t) => (t.id === currentTrack.id ? { ...t, ...updatedTrack } : t))
        );
        setKnownTracks((prevTracks) =>
          prevTracks.map((t) => (t.id === currentTrack.id ? { ...t, ...updatedTrack } : t))
        );
      });
    }

    if (enabledLyricsProviders.length === 0) {
      setLoadingLyrics(false);
      setCurrentTrack((prev) =>
        prev && prev.id === currentTrack.id ? { ...prev, lyrics: [], lyricsProvider: 'none' } : prev
      );
    } else {
      setLoadingLyrics(true);
      fetchYtLyrics(currentTrack, enabledLyricsProviders)
        .then((res) => {
          if (cancelled || res.lyrics.length === 0) return;
          setCurrentTrack((prev) =>
            prev && prev.id === currentTrack.id
              ? { ...prev, lyrics: res.lyrics, lyricsProvider: res.provider }
              : prev
          );
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingLyrics(false);
        });
    }

    if (currentVideoId) {
      fetchYtRelated(currentVideoId)
        .then((res) => {
          if (cancelled) return;
          setRelatedTracks(res.tracks);
          if (res.playlists.length > 0) setRelatedPlaylists(res.playlists);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrackId, currentVideoId, currentThumb, enabledLyricsKey]);

  const handlePlayTrack = useCallback(
    (incomingTrack: MusicTrack, nextQueue?: MusicTrack[]) => {
      const cached = getCachedTrackAnalysis(incomingTrack);
      const track: MusicTrack = cached
        ? {
            ...incomingTrack,
            paletteColors: cached.paletteColors,
            gradientColors: cached.gradientColors,
            isArtworkBright: cached.isArtworkBright,
          }
        : incomingTrack;

      if (nextQueue && nextQueue.length > 0) {
        const enrichedQueue = nextQueue.map((t) => {
          if (t.id === track.id) return track;
          const hit = getCachedTrackAnalysis(t);
          return hit
            ? {
                ...t,
                paletteColors: hit.paletteColors,
                gradientColors: hit.gradientColors,
                isArtworkBright: hit.isArtworkBright,
              }
            : t;
        });
        setQueue(enrichedQueue);
        registerKnownTracks([track, ...enrichedQueue]);
      } else {
        registerKnownTracks([track]);
      }
      setCurrentTrack(track);
      setCurrentTimeSec(0);
      setIsMusicPlaying(true);
      setRecentTrackIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)].slice(0, 12));
      audioEngine.playTrack(track, 0);
    },
    [registerKnownTracks]
  );

  const handleStartRadio = useCallback(
    async (track: MusicTrack) => {
      handlePlayTrack(track, [track]);
      if (track.videoId) {
        try {
          const res = await fetchYtRelated(track.videoId);
          if (res.tracks.length > 0) {
            const radioQueue = buildSearchRadioQueue(track, [track], res.tracks);
            setQueue(radioQueue);
            registerKnownTracks(radioQueue);
          }
        } catch {
          // Keep active track
        }
      }
    },
    [handlePlayTrack, registerKnownTracks]
  );

  const handlePlayTrackFromSearch = useCallback(
    (track: MusicTrack, candidateQueue?: MusicTrack[]) => {
      const initialQueue =
        candidateQueue && candidateQueue.length > 0
          ? buildSearchRadioQueue(track, candidateQueue, [])
          : [track];
      handlePlayTrack(track, initialQueue);
      setPlayerExpanded(true);

      if (track.videoId) {
        fetchYtRelated(track.videoId)
          .then((res) => {
            if (res.tracks.length > 0) {
              const radioQueue = buildSearchRadioQueue(track, initialQueue, res.tracks);
              setQueue(radioQueue);
              registerKnownTracks(radioQueue);
            }
          })
          .catch(() => {
            // Keep initial search queue
          });
      }
    },
    [handlePlayTrack, registerKnownTracks]
  );

  const handleStartRadioFromSearch = useCallback(
    (track: MusicTrack) => {
      setPlayerExpanded(true);
      void handleStartRadio(track);
    },
    [handleStartRadio]
  );

  const handleToggleMusicPlay = () => {
    if (!currentTrack) return;
    if (isMusicPlaying) {
      audioEngine.pause();
      setIsMusicPlaying(false);
    } else {
      if (audioEngine.getMode() === 'idle') {
        audioEngine.playTrack(currentTrack, currentTimeSec);
      } else {
        audioEngine.resume();
      }
      setIsMusicPlaying(true);
    }
  };

  const progressPercent =
    currentTrack && currentTrack.durationSec > 0
      ? (currentTimeSec / currentTrack.durationSec) * 100
      : 0;

  return (
    <div className="min-h-screen bg-black text-white pb-24">
      {activeTab === 'home' && (
        <MusicHub
          tracks={knownTracks}
          albums={SEED_ALBUMS}
          likedTrackIds={likedTrackIds}
          downloadedTrackIds={downloadedTrackIds}
          recentTrackIds={recentTrackIds}
          currentTrackId={currentTrack?.id ?? null}
          onPlayTrack={handlePlayTrack}
          onStartRadio={handleStartRadio}
          onToggleLikeTrack={(id) =>
            setLikedTrackIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onToggleDownloadTrack={(id) =>
            setDownloadedTrackIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onOpenAccount={() => setShowAccountModal(true)}
        />
      )}

      {activeTab === 'search' && (
        <UniversalSearchHub
          tracks={knownTracks}
          albums={SEED_ALBUMS}
          likedTrackIds={likedTrackIds}
          onPlayTrackFromSearch={handlePlayTrackFromSearch}
          onStartRadioFromSearch={handleStartRadioFromSearch}
          onToggleLikeTrack={(id) =>
            setLikedTrackIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
        />
      )}

      {activeTab === 'library' && (
        <LibraryHub
          tracks={knownTracks}
          albums={SEED_ALBUMS}
          likedTrackIds={likedTrackIds}
          downloadedTrackIds={downloadedTrackIds}
          smartPlaylists={smartPlaylists}
          onPlayTrack={handlePlayTrack}
          onCreatePlaylist={(name) => {
            setSmartPlaylists((prev) => [
              ...prev,
              {
                id: `pl-${Date.now()}`,
                name,
                subtitle: 'Custom playlist',
                gradientFrom: '#14B8A6',
                gradientTo: '#0F766E',
                iconType: 'custom',
                trackIds: currentTrack ? [currentTrack.id] : [SEED_TRACKS[0].id],
              },
            ]);
          }}
          onOpenAccount={() => setShowAccountModal(true)}
        />
      )}

      {/* Persistent Capsule Mini-Player & Navigation Bar */}
      <NavigationBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentTrack={currentTrack}
        isPlaying={isMusicPlaying}
        progressPercent={progressPercent}
        playerBackgroundStyle={playerBackgroundStyle}
        monochromeControls={monochromeControls}
        onTogglePlay={handleToggleMusicPlay}
        onPrevTrack={handlePrevTrack}
        onNextTrack={handleNextTrack}
        onExpandPlayer={() => setPlayerExpanded(true)}
      />

      {/* Full-Screen 1:1 Metrolist Now Playing Player */}
      {playerExpanded && (
        <FullMusicPlayer
          track={currentTrack}
          queue={queue}
          relatedTracks={relatedTracks}
          relatedPlaylists={relatedPlaylists}
          loadingLyrics={loadingLyrics}
          isPlaying={isMusicPlaying}
          currentTimeSec={currentTimeSec}
          isLiked={currentTrack ? likedTrackIds.includes(currentTrack.id) : false}
          isDownloaded={currentTrack ? downloadedTrackIds.includes(currentTrack.id) : false}
          shuffleEnabled={shuffleEnabled}
          repeatMode={repeatMode}
          eqBands={eqBands}
          bassBoost={bassBoost}
          playbackRate={playbackRate}
          sleepTimerMinutes={sleepTimerMinutes}
          onCollapse={() => setPlayerExpanded(false)}
          onTogglePlay={handleToggleMusicPlay}
          onPauseBackgroundAudio={() => {
            audioEngine.pause();
            setIsMusicPlaying(false);
          }}
          onSeek={(sec) => {
            setCurrentTimeSec(sec);
            audioEngine.seek(sec);
          }}
          onPrev={handlePrevTrack}
          onNext={handleNextTrack}
          onToggleLike={() => {
            if (!currentTrack) return;
            setLikedTrackIds((prev) =>
              prev.includes(currentTrack.id)
                ? prev.filter((id) => id !== currentTrack.id)
                : [...prev, currentTrack.id]
            );
          }}
          onToggleDownload={() => {
            if (!currentTrack) return;
            setDownloadedTrackIds((prev) =>
              prev.includes(currentTrack.id)
                ? prev.filter((id) => id !== currentTrack.id)
                : [...prev, currentTrack.id]
            );
          }}
          onToggleShuffle={() => setShuffleEnabled((s) => !s)}
          onCycleRepeat={() =>
            setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
          }
          onSelectTrack={(trk) => handlePlayTrack(trk)}
          onStartRadio={handleStartRadio}
          onReorderQueue={(from, to) => {
            setQueue((prev) => {
              const next = [...prev];
              const [moved] = next.splice(from, 1);
              next.splice(to, 0, moved);
              return next;
            });
          }}
          onRemoveFromQueue={(id) =>
            setQueue((prev) => (prev.length > 1 ? prev.filter((t) => t.id !== id) : prev))
          }
          onUpdateEqBand={(idx, db) => {
            audioEngine.setEqBand(idx, db);
            setEqBands((prev) => prev.map((v, i) => (i === idx ? db : v)));
          }}
          onUpdateBassBoost={(db) => {
            audioEngine.setBassBoost(db);
            setBassBoost(db);
          }}
          onUpdatePlaybackRate={(rate) => {
            audioEngine.setPlaybackRate(rate);
            setPlaybackRate(rate);
          }}
          onSetSleepTimer={(mins) => setSleepTimerMinutes(mins)}
          playerBackgroundStyle={playerBackgroundStyle}
          monochromeControls={monochromeControls}
          onChangeBackgroundStyle={setPlayerBackgroundStyle}
          onToggleMonochromeControls={() => setMonochromeControls((v) => !v)}
          onOpenLyricsSources={() => setShowLyricsSourcesModal(true)}
        />
      )}

      {/* Account & Audio Engine Preferences Modal */}
      {showAccountModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Preferences and audio engine"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-zinc-950 p-6 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold">Playback & Theme Preferences</h2>
              <button
                type="button"
                onClick={() => setShowAccountModal(false)}
                aria-label="Close preferences"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              {[
                {
                  label: 'Gapless Playback',
                  value: gaplessEnabled,
                  toggle: () => setGaplessEnabled((v) => !v),
                },
                {
                  label: 'Audio Normalization',
                  value: normalizeAudio,
                  toggle: () => setNormalizeAudio((v) => !v),
                },
                {
                  label: 'Skip Silence',
                  value: skipSilence,
                  toggle: () => setSkipSilence((v) => !v),
                },
                {
                  label: 'Monochrome Player Controls',
                  value: monochromeControls,
                  toggle: () => setMonochromeControls((v) => !v),
                },
                {
                  label: 'Last.fm / Discord RPC Scrobbling',
                  value: scrobbleLastFm,
                  toggle: () => setScrobbleLastFm((v) => !v),
                },
              ].map((pref) => (
                <button
                  key={pref.label}
                  type="button"
                  onClick={pref.toggle}
                  className="flex w-full items-center justify-between rounded-2xl bg-zinc-900 p-3.5 text-left"
                >
                  <span className="font-semibold">{pref.label}</span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      pref.value ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {pref.value ? 'On' : 'Off'}
                  </span>
                </button>
              ))}
              <div className="rounded-2xl bg-zinc-900 p-3.5">
                <div className="mb-2 font-semibold">Player Background Style</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['solid', 'gradient', 'blur'] as PlayerBackgroundStyle[]).map((styleOption) => (
                    <button
                      key={styleOption}
                      type="button"
                      onClick={() => setPlayerBackgroundStyle(styleOption)}
                      className={`rounded-xl py-2 text-xs font-bold capitalize transition-colors ${
                        playerBackgroundStyle === styleOption
                          ? 'bg-white text-black'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {styleOption}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAccountModal(false);
                  setShowLyricsSourcesModal(true);
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-zinc-900 p-3.5 text-left hover:bg-zinc-800"
              >
                <div>
                  <div className="font-semibold">Manual lyrics sources</div>
                  <div className="text-xs text-zinc-400">
                    {lyricsSources
                      .filter((s) => s.enabled)
                      .map((s) => s.name)
                      .slice(0, 3)
                      .join(', ') || 'None enabled'}
                  </div>
                </div>
                <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-bold text-zinc-200">
                  {lyricsSources.filter((s) => s.enabled).length}/6
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showLyricsSourcesModal && (
        <ManualLyricsSourcesSheet
          sources={lyricsSources}
          onClose={() => setShowLyricsSourcesModal(false)}
          onToggleSource={(id: LyricsProviderId) => {
            setLyricsSources((prev) =>
              prev.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
            );
          }}
          onReorderSources={(fromIdx, toIdx) => {
            setLyricsSources((prev) => {
              const next = [...prev];
              const [moved] = next.splice(fromIdx, 1);
              if (!moved) return prev;
              next.splice(toIdx, 0, moved);
              return next;
            });
          }}
        />
      )}
    </div>
  );
}
