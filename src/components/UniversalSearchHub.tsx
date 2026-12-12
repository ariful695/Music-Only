import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpLeft,
  AudioLines,
  Check,
  History,
  Mic,
  Play,
  Plus,
  Radio,
  Search,
  X,
} from 'lucide-react';
import type {
  MusicAlbum,
  MusicArtist,
  MusicTrack,
  TopSearchResult,
} from '../types/media';
import { formatDuration } from '../utils/parsers';
import {
  DEFAULT_RECENT_QUERIES,
  RECENT_SEARCH_QUERIES_KEY,
  RECENT_SEARCH_TRACKS_KEY,
  formatSearchTrackSubtitle,
  pushRecentSearchQuery,
  pushRecentSearchTrack,
} from '../utils/searchHistory';
import {
  fetchYtAlbum,
  fetchYtArtist,
  fetchYtSuggestions,
  getAlbumArtFallback,
  getAlbumArtSrc,
  getArtistArtSrc,
  getTrackArtFallback,
  getTrackArtSrc,
  searchYtMusic,
} from '../utils/ytmusicClient';
import { M3ShimmerCard } from './M3Loaders';

interface UniversalSearchHubProps {
  tracks: MusicTrack[];
  albums: MusicAlbum[];
  likedTrackIds: string[];
  onPlayTrackFromSearch: (track: MusicTrack, queue?: MusicTrack[]) => void;
  onStartRadioFromSearch?: (track: MusicTrack) => void;
  onToggleLikeTrack: (trackId: string) => void;
}

type MusicFilterChip = 'All' | 'Songs' | 'Videos' | 'Albums' | 'Artists' | 'Playlists';

const FILTER_CHIPS: MusicFilterChip[] = [
  'All',
  'Songs',
  'Videos',
  'Albums',
  'Artists',
  'Playlists',
];

function readStoredList<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const UniversalSearchHub: React.FC<UniversalSearchHubProps> = ({
  tracks,
  albums,
  likedTrackIds,
  onPlayTrackFromSearch,
  onStartRadioFromSearch,
  onToggleLikeTrack,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [musicQuery, setMusicQuery] = useState('');
  const [musicSubmitted, setMusicSubmitted] = useState(false);
  const [musicChip, setMusicChip] = useState<MusicFilterChip>('All');

  const [recentQueries, setRecentQueries] = useState<string[]>(() =>
    readStoredList<string[]>(RECENT_SEARCH_QUERIES_KEY, DEFAULT_RECENT_QUERIES)
  );
  const [recentSearchTracks, setRecentSearchTracks] = useState<MusicTrack[]>(() =>
    readStoredList<MusicTrack[]>(RECENT_SEARCH_TRACKS_KEY, [])
  );
  const [dismissedFromRecent, setDismissedFromRecent] = useState(false);

  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);
  const [liveRecTracks, setLiveRecTracks] = useState<MusicTrack[]>([]);
  const [searchResults, setSearchResults] = useState<{
    topResult?: TopSearchResult | null;
    tracks: MusicTrack[];
    albums: MusicAlbum[];
    artists: MusicArtist[];
  } | null>(null);
  const [searchingMusic, setSearchingMusic] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Audio Recognition Modal
  const [recognitionOpen, setRecognitionOpen] = useState(false);
  const [recognitionMatch, setRecognitionMatch] = useState<MusicTrack | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_SEARCH_QUERIES_KEY, JSON.stringify(recentQueries));
    } catch {
      // Ignore storage quota error
    }
  }, [recentQueries]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_SEARCH_TRACKS_KEY, JSON.stringify(recentSearchTracks));
    } catch {
      // Ignore storage quota error
    }
  }, [recentSearchTracks]);

  // Debounced live YouTube Music suggestions + recommended matches while typing
  useEffect(() => {
    const q = musicQuery.trim();
    if (!q || musicSubmitted) {
      setLoadingSuggestions(false);
      return;
    }

    let cancelled = false;
    setLoadingSuggestions(true);
    const timer = window.setTimeout(() => {
      fetchYtSuggestions(q)
        .then((res) => {
          if (cancelled) return;
          setLiveSuggestions(res.suggestions);
          setLiveRecTracks(res.recommendedTracks);
        })
        .catch(() => {
          // Keep local fallback matching
        })
        .finally(() => {
          if (!cancelled) setLoadingSuggestions(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [musicQuery, musicSubmitted]);

  // Execute live YouTube Music search when submitted or filter chip changes
  useEffect(() => {
    const q = musicQuery.trim();
    if (!musicSubmitted || !q) return;

    let cancelled = false;
    setSearchingMusic(true);
    searchYtMusic(q, musicChip)
      .then((res) => {
        if (cancelled) return;
        setSearchResults({
          topResult: res.topResult ?? null,
          tracks: res.tracks,
          albums: res.albums,
          artists: res.artists,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setSearchResults(null);
      })
      .finally(() => {
        if (!cancelled) setSearchingMusic(false);
      });

    return () => {
      cancelled = true;
    };
  }, [musicQuery, musicSubmitted, musicChip]);

  // Keep "From recent searches" carousel rich: recently search-played tracks first, plus discovery items unless dismissed
  const fromRecentCards = useMemo(() => {
    if (dismissedFromRecent) return [];
    const seen = new Set<string>();
    const merged: MusicTrack[] = [];
    for (const trk of [...recentSearchTracks, ...tracks]) {
      const key = trk.videoId ? `yt:${trk.videoId}` : trk.id;
      if (seen.has(key) || seen.has(trk.id)) continue;
      seen.add(key);
      seen.add(trk.id);
      merged.push(trk);
    }
    return merged.slice(0, 10);
  }, [dismissedFromRecent, recentSearchTracks, tracks]);

  const matchingHistoryQueries = useMemo(() => {
    const q = musicQuery.trim().toLowerCase();
    if (!q) return [];
    return recentQueries.filter((h) => h.toLowerCase().includes(q)).slice(0, 3);
  }, [musicQuery, recentQueries]);

  const fallbackSuggestions = useMemo(() => {
    const q = musicQuery.trim().toLowerCase();
    if (!q) return [];
    const base = [...tracks.map((t) => `${t.title} ${t.artist}`), ...tracks.map((t) => t.title)];
    return [...new Set(base)].filter((s) => s.toLowerCase().includes(q)).slice(0, 5);
  }, [musicQuery, tracks]);

  const mergedAutocomplete = useMemo(() => {
    const historySet = new Set(matchingHistoryQueries.map((s) => s.toLowerCase()));
    const remote = (liveSuggestions.length > 0 ? liveSuggestions : fallbackSuggestions).filter(
      (s) => !historySet.has(s.toLowerCase())
    );
    return [
      ...matchingHistoryQueries.map((text) => ({ text, isHistory: true })),
      ...remote.slice(0, 6).map((text) => ({ text, isHistory: false })),
    ];
  }, [matchingHistoryQueries, liveSuggestions, fallbackSuggestions]);

  const fallbackMatchedTracks = useMemo(() => {
    const q = musicQuery.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.albumTitle.toLowerCase().includes(q)
    );
  }, [musicQuery, tracks]);

  const displayedTracks = useMemo(() => {
    if (musicSubmitted && searchResults) {
      return searchResults.tracks.length > 0 ? searchResults.tracks : fallbackMatchedTracks;
    }
    if (!musicSubmitted && liveRecTracks.length > 0) {
      return liveRecTracks;
    }
    return fallbackMatchedTracks;
  }, [musicSubmitted, searchResults, liveRecTracks, fallbackMatchedTracks]);

  const displayedAlbums = useMemo(() => {
    if (musicSubmitted && searchResults) {
      return searchResults.albums;
    }
    return albums;
  }, [musicSubmitted, searchResults, albums]);

  const displayedArtists = useMemo(() => {
    if (musicSubmitted && searchResults) {
      return searchResults.artists;
    }
    return [];
  }, [musicSubmitted, searchResults]);

  const resolvedTopResult = useMemo<TopSearchResult | null>(() => {
    if (!musicSubmitted || musicChip !== 'All') return null;
    if (searchResults?.topResult) return searchResults.topResult;
    if (displayedTracks[0]) return { kind: 'track', track: displayedTracks[0] };
    return null;
  }, [musicSubmitted, musicChip, searchResults, displayedTracks]);

  const recordPlayedFromSearch = (trk: MusicTrack) => {
    setDismissedFromRecent(false);
    setRecentSearchTracks((prev) => pushRecentSearchTrack(prev, trk, 15));
  };

  const handleSelectMusicTrack = (trk: MusicTrack, candidateQueue?: MusicTrack[]) => {
    if (musicQuery.trim()) {
      setRecentQueries((prev) => pushRecentSearchQuery(prev, musicQuery.trim(), 10));
    }
    recordPlayedFromSearch(trk);
    onPlayTrackFromSearch(trk, candidateQueue);
  };

  const handleTriggerRecognition = () => {
    setRecognitionOpen(true);
    setRecognitionMatch(null);
    window.setTimeout(() => {
      setRecognitionMatch(tracks[0] ?? null);
    }, 850);
  };

  const handleSubmitMusicSearch = (queryStr: string) => {
    const clean = queryStr.trim();
    if (!clean) return;
    setMusicQuery(clean);
    setMusicSubmitted(true);
    setRecentQueries((prev) => pushRecentSearchQuery(prev, clean, 10));
  };

  const handleResetToPreSearch = () => {
    setMusicQuery('');
    setMusicSubmitted(false);
    setMusicChip('All');
    setLiveSuggestions([]);
    setLiveRecTracks([]);
    setSearchResults(null);
  };

  const handleFillQueryInput = (q: string) => {
    setMusicQuery(q);
    setMusicSubmitted(false);
    inputRef.current?.focus();
  };

  const handlePlayAlbum = async (alb: MusicAlbum) => {
    if (alb.browseId) {
      try {
        const res = await fetchYtAlbum(alb.browseId);
        if (res.tracks[0]) {
          handleSelectMusicTrack(res.tracks[0], res.tracks);
          return;
        }
      } catch {
        // Fallback below
      }
    }
    const localTracks = tracks.filter((t) => alb.trackIds.includes(t.id));
    if (localTracks[0]) handleSelectMusicTrack(localTracks[0], localTracks);
  };

  const handlePlayArtist = async (artist: MusicArtist) => {
    try {
      const res = await fetchYtArtist({ browseId: artist.browseId, name: artist.name });
      if (res.tracks[0]) {
        handleSelectMusicTrack(res.tracks[0], res.tracks);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-black pb-44 text-white">
      <div className="mx-auto max-w-4xl px-4 pt-3 lg:px-8 lg:pt-6">
        <h1 className="sr-only">Search Music</h1>

        {/* Integrated Metrolist Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitMusicSearch(musicQuery);
          }}
          className="flex items-center gap-2 border-b border-white/10 pb-2.5 pt-1"
        >
          {musicQuery.trim() || musicSubmitted ? (
            <button
              type="button"
              onClick={handleResetToPreSearch}
              aria-label="Back to search home"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center text-white" aria-hidden="true">
              <Search className="h-5 w-5" />
            </span>
          )}

          <input
            ref={inputRef}
            type="text"
            value={musicQuery}
            onChange={(e) => {
              setMusicQuery(e.target.value);
              setMusicSubmitted(false);
            }}
            placeholder="Search songs, artists, albums..."
            aria-label="Search songs, artists, albums"
            className="w-full min-w-0 bg-transparent py-1.5 font-slab text-[18px] font-medium text-white placeholder:text-zinc-500 focus:outline-none"
          />

          {musicQuery && (
            <button
              type="button"
              onClick={handleResetToPreSearch}
              aria-label="Clear music search"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleTriggerRecognition}
            aria-label="Voice or song recognition"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10"
          >
            <Mic className="h-5 w-5" />
          </button>
        </form>

        {/* State 1: Pre-Search Screen matching Metrolist */}
        {!musicQuery.trim() && !musicSubmitted && (
          <div className="mt-6 space-y-8">
            {fromRecentCards.length > 0 && (
              <section aria-label="From recent searches">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <h2 className="font-slab text-[26px] leading-[1.15] font-bold tracking-tight text-white">
                    From recent searches
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setDismissedFromRecent(true);
                      setRecentSearchTracks([]);
                    }}
                    aria-label="Clear from recent searches"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                  {fromRecentCards.map((trk) => (
                    <button
                      key={`recent-card-${trk.id}`}
                      type="button"
                      onClick={() => handleSelectMusicTrack(trk, fromRecentCards)}
                      className="w-[138px] shrink-0 text-left group"
                    >
                      <img
                        src={getTrackArtSrc(trk)}
                        alt={trk.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = getTrackArtFallback(trk);
                        }}
                        className="h-[138px] w-[138px] rounded-xl bg-zinc-900 object-cover transition-transform duration-200 group-active:scale-95"
                      />
                      <div className="mt-2 truncate font-slab text-[13px] font-bold text-white">
                        {trk.title}
                      </div>
                      <div className="truncate font-slab text-[12px] text-zinc-400">
                        {formatSearchTrackSubtitle(trk)}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section aria-label="Recent searches">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-slab text-[26px] leading-[1.15] font-bold tracking-tight text-white">
                  Recent searches
                </h2>
                {recentQueries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRecentQueries([])}
                    aria-label="Clear recent searches"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>

              {recentQueries.length === 0 ? (
                <p className="py-4 font-slab text-sm text-zinc-500">
                  No recent searches yet. Search for a song, artist, or album.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {recentQueries.map((q) => (
                    <div
                      key={q}
                      className="flex min-h-[52px] items-center justify-between gap-2 rounded-xl px-1 transition-colors hover:bg-zinc-900/70"
                    >
                      <button
                        type="button"
                        onClick={() => handleSubmitMusicSearch(q)}
                        className="flex min-h-[48px] flex-1 items-center gap-4 text-left"
                      >
                        <History className="h-5 w-5 shrink-0 text-zinc-400" />
                        <span className="truncate font-slab text-[16px] font-semibold text-white">
                          {q}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFillQueryInput(q)}
                        aria-label={`Autofill ${q}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
                      >
                        <ArrowUpLeft className="h-5 w-5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* State 2: Live Typing Suggestions + Metrolist Live Recommendations */}
        {musicQuery.trim() && !musicSubmitted && (
          <div className="mt-4 space-y-6">
            <section aria-label="Search suggestions" className="space-y-0.5">
              {mergedAutocomplete.map((sug) => (
                <div
                  key={`${sug.isHistory ? 'hist' : 'sug'}-${sug.text}`}
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl px-1 hover:bg-zinc-900/70"
                >
                  <button
                    type="button"
                    onClick={() => handleSubmitMusicSearch(sug.text)}
                    className="flex min-h-[44px] flex-1 items-center gap-3.5 text-left"
                  >
                    {sug.isHistory ? (
                      <History className="h-[18px] w-[18px] shrink-0 text-zinc-400" />
                    ) : (
                      <Search className="h-[18px] w-[18px] shrink-0 text-zinc-400" />
                    )}
                    <span className="truncate font-slab text-[15px] font-medium text-white">
                      {sug.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFillQueryInput(sug.text)}
                    aria-label={`Fill suggestion ${sug.text}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    <ArrowUpLeft className="h-[18px] w-[18px]" />
                  </button>
                </div>
              ))}
            </section>

            <section aria-label="Recommended matches" className="space-y-2">
              <h2 className="font-slab text-xl font-bold text-white">Recommended</h2>
              {loadingSuggestions && displayedTracks.length === 0 ? (
                <div className="space-y-2">
                  <M3ShimmerCard className="h-16 w-full rounded-2xl" />
                  <M3ShimmerCard className="h-16 w-full rounded-2xl" />
                </div>
              ) : (
                <div className="space-y-1">
                  {displayedTracks.slice(0, 6).map((trk) => (
                    <button
                      key={`rec-${trk.id}`}
                      type="button"
                      onClick={() => handleSelectMusicTrack(trk, displayedTracks)}
                      className="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-zinc-900/90"
                    >
                      <img
                        src={getTrackArtSrc(trk)}
                        alt={trk.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = getTrackArtFallback(trk);
                        }}
                        className="h-12 w-12 shrink-0 rounded-xl bg-zinc-900 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-slab text-[15px] font-bold text-white">
                          {trk.title}
                        </div>
                        <div className="truncate font-slab text-xs text-zinc-400">
                          {formatSearchTrackSubtitle(trk)}
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs text-zinc-500">
                        {formatDuration(trk.durationSec)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* State 3: Metrolist Search Results View */}
        {musicQuery.trim() && musicSubmitted && (
          <div className="mt-4 space-y-6">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {FILTER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setMusicChip(chip)}
                  className={`min-h-[36px] rounded-lg px-4 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    musicChip === chip
                      ? 'bg-white text-black'
                      : 'bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>

            {searchingMusic ? (
              <div className="space-y-3">
                <M3ShimmerCard className="h-36 w-full rounded-3xl" />
                <M3ShimmerCard className="h-16 w-full rounded-2xl" />
                <M3ShimmerCard className="h-16 w-full rounded-2xl" />
              </div>
            ) : (
              <>
                {/* Metrolist Top Result Card */}
                {resolvedTopResult && (
                  <section aria-label="Top result">
                    <h2 className="mb-3 font-slab text-2xl font-bold text-white">Top result</h2>

                    {resolvedTopResult.kind === 'track' && (
                      <div className="rounded-3xl border border-white/10 bg-zinc-900/95 p-4">
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectMusicTrack(resolvedTopResult.track, displayedTracks)
                          }
                          className="flex w-full items-center gap-4 text-left"
                        >
                          <img
                            src={getTrackArtSrc(resolvedTopResult.track)}
                            alt={resolvedTopResult.track.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src = getTrackArtFallback(resolvedTopResult.track);
                            }}
                            className="h-20 w-20 shrink-0 rounded-2xl bg-zinc-800 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-slab text-xl font-bold text-white">
                              {resolvedTopResult.track.title}
                            </div>
                            <div className="mt-0.5 truncate font-slab text-xs text-zinc-300">
                              Song · {formatSearchTrackSubtitle(resolvedTopResult.track)}
                            </div>
                          </div>
                        </button>

                        <div className="mt-4 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectMusicTrack(resolvedTopResult.track, displayedTracks)
                            }
                            className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full bg-white text-xs font-bold text-black hover:bg-zinc-200"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Play</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleLikeTrack(resolvedTopResult.track.id)}
                            className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-white/15"
                          >
                            {likedTrackIds.includes(resolvedTopResult.track.id) ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Saved</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                <span>Save</span>
                              </>
                            )}
                          </button>
                          {onStartRadioFromSearch && (
                            <button
                              type="button"
                              onClick={() => {
                                recordPlayedFromSearch(resolvedTopResult.track);
                                onStartRadioFromSearch(resolvedTopResult.track);
                              }}
                              aria-label={`Start radio from ${resolvedTopResult.track.title}`}
                              className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/15"
                            >
                              <Radio className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {resolvedTopResult.kind === 'artist' && (
                      <div className="rounded-3xl border border-white/10 bg-zinc-900/95 p-4">
                        <button
                          type="button"
                          onClick={() => handlePlayArtist(resolvedTopResult.artist)}
                          className="flex w-full items-center gap-4 text-left"
                        >
                          <img
                            src={getArtistArtSrc(resolvedTopResult.artist, tracks[0])}
                            alt={resolvedTopResult.artist.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src = getTrackArtFallback(tracks[0]);
                            }}
                            className="h-20 w-20 shrink-0 rounded-full bg-zinc-800 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-slab text-xl font-bold text-white">
                              {resolvedTopResult.artist.name}
                            </div>
                            <div className="mt-0.5 truncate font-slab text-xs text-zinc-300">
                              Artist · {resolvedTopResult.artist.subtitle}
                            </div>
                          </div>
                        </button>
                        <div className="mt-4">
                          <button
                            type="button"
                            onClick={() => handlePlayArtist(resolvedTopResult.artist)}
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold text-black hover:bg-zinc-200"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Play Artist Mix</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {resolvedTopResult.kind === 'album' && (
                      <div className="rounded-3xl border border-white/10 bg-zinc-900/95 p-4">
                        <button
                          type="button"
                          onClick={() => handlePlayAlbum(resolvedTopResult.album)}
                          className="flex w-full items-center gap-4 text-left"
                        >
                          <img
                            src={getAlbumArtSrc(resolvedTopResult.album)}
                            alt={resolvedTopResult.album.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src = getAlbumArtFallback(resolvedTopResult.album);
                            }}
                            className="h-20 w-20 shrink-0 rounded-2xl bg-zinc-800 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-slab text-xl font-bold text-white">
                              {resolvedTopResult.album.title}
                            </div>
                            <div className="mt-0.5 truncate font-slab text-xs text-zinc-300">
                              {resolvedTopResult.album.type} · {resolvedTopResult.album.artist}
                            </div>
                          </div>
                        </button>
                        <div className="mt-4">
                          <button
                            type="button"
                            onClick={() => handlePlayAlbum(resolvedTopResult.album)}
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-white text-xs font-bold text-black hover:bg-zinc-200"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Play {resolvedTopResult.album.type}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Songs / Videos List */}
                {(musicChip === 'All' || musicChip === 'Songs' || musicChip === 'Videos') && (
                  <section aria-label={musicChip === 'Videos' ? 'Videos' : 'Songs'}>
                    <h2 className="mb-3 font-slab text-2xl font-bold text-white">
                      {musicChip === 'Videos' ? 'Videos' : 'Songs'}
                    </h2>
                    {displayedTracks.length === 0 ? (
                      <p className="py-4 font-slab text-sm text-zinc-400">
                        No matching songs found for &ldquo;{musicQuery}&rdquo;.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {displayedTracks.map((trk) => (
                          <button
                            key={trk.id}
                            type="button"
                            onClick={() => handleSelectMusicTrack(trk, displayedTracks)}
                            className="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-zinc-900"
                          >
                            <img
                              src={getTrackArtSrc(trk)}
                              alt={trk.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.src = getTrackArtFallback(trk);
                              }}
                              className="h-12 w-12 shrink-0 rounded-xl bg-zinc-900 object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-slab text-[15px] font-bold text-white">
                                  {trk.title}
                                </span>
                                {trk.explicit && (
                                  <span className="rounded bg-zinc-700 px-1 text-[10px] font-bold text-zinc-200">
                                    E
                                  </span>
                                )}
                              </div>
                              <div className="truncate font-slab text-xs text-zinc-400">
                                {formatSearchTrackSubtitle(trk)}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Albums / Playlists Section */}
                {(musicChip === 'Albums' ||
                  musicChip === 'Playlists' ||
                  (musicChip === 'All' && displayedAlbums.length > 0)) && (
                  <section
                    aria-label={musicChip === 'Playlists' ? 'Playlists' : 'Albums'}
                  >
                    <h2 className="mb-3 font-slab text-2xl font-bold text-white">
                      {musicChip === 'Playlists' ? 'Playlists' : 'Albums'}
                    </h2>
                    {displayedAlbums.length === 0 ? (
                      <p className="py-4 font-slab text-sm text-zinc-400">
                        No albums or playlists matched.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {displayedAlbums.map((alb) => (
                          <button
                            key={alb.id}
                            type="button"
                            onClick={() => handlePlayAlbum(alb)}
                            className="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-zinc-900"
                          >
                            <img
                              src={getAlbumArtSrc(alb)}
                              alt={alb.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.src = getAlbumArtFallback(alb);
                              }}
                              className="h-12 w-12 shrink-0 rounded-xl bg-zinc-900 object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-slab text-[15px] font-bold text-white">
                                {alb.title}
                              </div>
                              <div className="truncate font-slab text-xs text-zinc-400">
                                {alb.type} · {alb.artist}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Artists Section */}
                {(musicChip === 'Artists' ||
                  (musicChip === 'All' && displayedArtists.length > 0)) && (
                  <section aria-label="Artists">
                    <h2 className="mb-3 font-slab text-2xl font-bold text-white">Artists</h2>
                    {displayedArtists.length === 0 ? (
                      <p className="py-4 font-slab text-sm text-zinc-400">
                        No artist profiles matched. Try switching to All or Songs.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {displayedArtists.map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => handlePlayArtist(art)}
                            className="flex w-full items-center gap-3.5 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-zinc-900"
                          >
                            <img
                              src={getArtistArtSrc(art, tracks[0])}
                              alt={art.name}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.src = getTrackArtFallback(tracks[0]);
                              }}
                              className="h-12 w-12 shrink-0 rounded-full bg-zinc-900 object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-slab text-[15px] font-bold text-white">
                                {art.name}
                              </div>
                              <div className="truncate font-slab text-xs text-zinc-400">
                                {art.subtitle}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {/* Floating Music Recognition Squircle FAB matching Metrolist */}
        <button
          type="button"
          onClick={handleTriggerRecognition}
          aria-label="Identify song"
          className="fixed bottom-40 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#4B4F5A] text-white shadow-2xl transition-transform hover:scale-105 hover:bg-[#585D6A] lg:bottom-24 lg:right-8"
        >
          <AudioLines className="h-6 w-6" />
        </button>
      </div>

      {/* Song Recognition Modal */}
      {recognitionOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Song recognition"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-zinc-950 p-6 text-center text-white">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setRecognitionOpen(false)}
                aria-label="Close song recognition"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {!recognitionMatch ? (
              <div className="py-8">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-white animate-pulse">
                  <AudioLines className="h-9 w-9" />
                </div>
                <p className="mt-4 font-slab text-lg font-bold">Listening for music...</p>
                <p className="mt-1 text-xs text-zinc-400">Matching audio signature</p>
              </div>
            ) : (
              <div className="py-4">
                <img
                  src={getTrackArtSrc(recognitionMatch)}
                  alt={recognitionMatch.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src = getTrackArtFallback(recognitionMatch);
                  }}
                  className="mx-auto h-32 w-32 rounded-2xl object-cover shadow-xl"
                />
                <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Match Found
                </p>
                <h3 className="mt-1 font-slab text-xl font-bold">{recognitionMatch.title}</h3>
                <p className="text-sm text-zinc-400">{recognitionMatch.artist}</p>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectMusicTrack(recognitionMatch, tracks);
                    setRecognitionOpen(false);
                  }}
                  className="mt-5 w-full min-h-[44px] rounded-full bg-white text-sm font-bold text-black hover:bg-zinc-200"
                >
                  Play Track Now
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
