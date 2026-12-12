import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Heart,
  History,
  Play,
  Radio,
  Shuffle,
  User,
  Users,
  X,
} from 'lucide-react';
import type { MusicAlbum, MusicArtist, MusicTrack } from '../types/media';
import { buildDynamicTrackTheme } from '../utils/palette';
import { formatDuration } from '../utils/parsers';
import {
  fetchYtAlbum,
  fetchYtArtist,
  fetchYtHome,
  getAlbumArtFallback,
  getAlbumArtSrc,
  getArtistArtSrc,
  getTrackArtFallback,
  getTrackArtSrc,
} from '../utils/ytmusicClient';
import { M3ShimmerCard } from './M3Loaders';

interface MusicHubProps {
  tracks: MusicTrack[];
  albums: MusicAlbum[];
  likedTrackIds: string[];
  downloadedTrackIds: string[];
  recentTrackIds: string[];
  currentTrackId: string | null;
  onPlayTrack: (track: MusicTrack, queue?: MusicTrack[]) => void;
  onStartRadio: (track: MusicTrack) => void;
  onToggleLikeTrack: (trackId: string) => void;
  onToggleDownloadTrack: (trackId: string) => void;
  onOpenAccount: () => void;
}

const MOODS = ['All', 'Energize', 'Relax', 'Workout', 'Focus', 'Commute', 'Party'];

export const MusicHub: React.FC<MusicHubProps> = ({
  tracks,
  albums,
  likedTrackIds,
  downloadedTrackIds,
  recentTrackIds,
  currentTrackId,
  onPlayTrack,
  onStartRadio,
  onToggleLikeTrack,
  onToggleDownloadTrack,
  onOpenAccount,
}) => {
  const [selectedMood, setSelectedMood] = useState<string>('All');
  const [liveTracks, setLiveTracks] = useState<MusicTrack[] | null>(null);
  const [liveAlbums, setLiveAlbums] = useState<MusicAlbum[] | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [selectedAlbum, setSelectedAlbum] = useState<MusicAlbum | null>(null);
  const [albumTracks, setAlbumTracks] = useState<MusicTrack[]>([]);
  const [loadingAlbum, setLoadingAlbum] = useState(false);

  const [selectedArtist, setSelectedArtist] = useState<{
    name: string;
    browseId?: string;
    detail?: MusicArtist;
    tracks: MusicTrack[];
  } | null>(null);
  const [loadingArtist, setLoadingArtist] = useState(false);

  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showListenTogether, setShowListenTogether] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingFeed(true);
    fetchYtHome(selectedMood)
      .then((res) => {
        if (cancelled) return;
        if (res.tracks.length > 0) setLiveTracks(res.tracks);
        if (res.albums.length > 0) setLiveAlbums(res.albums);
      })
      .catch(() => {
        // Keep local fallback seamlessly
      })
      .finally(() => {
        if (!cancelled) setLoadingFeed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMood]);

  const activeTracks = useMemo(() => {
    if (liveTracks && liveTracks.length > 0) return liveTracks;
    if (selectedMood === 'All') return tracks;
    const filtered = tracks.filter((t) => t.moods.includes(selectedMood));
    return filtered.length > 0 ? filtered : tracks;
  }, [liveTracks, tracks, selectedMood]);

  const activeAlbums = useMemo(
    () => (liveAlbums && liveAlbums.length > 0 ? liveAlbums : albums),
    [liveAlbums, albums]
  );

  const handleOpenAlbum = async (alb: MusicAlbum) => {
    setSelectedAlbum(alb);
    const localMatches = activeTracks.filter(
      (t) => alb.trackIds.includes(t.id) || t.albumId === alb.id
    );
    setAlbumTracks(localMatches);

    if (alb.browseId) {
      setLoadingAlbum(true);
      try {
        const res = await fetchYtAlbum(alb.browseId);
        if (res.tracks.length > 0) {
          setSelectedAlbum(res.album);
          setAlbumTracks(res.tracks);
        }
      } catch {
        // Keep fallback tracks
      } finally {
        setLoadingAlbum(false);
      }
    }
  };

  const handleOpenArtist = async (name: string, browseId?: string) => {
    const cleanName = name.split('•')[0].trim();
    const fallbackTracks = activeTracks.filter((t) =>
      t.artist.toLowerCase().includes(cleanName.split(',')[0].trim().toLowerCase())
    );
    setSelectedAlbum(null);
    setSelectedArtist({
      name: cleanName,
      browseId,
      tracks: fallbackTracks.length > 0 ? fallbackTracks : activeTracks.slice(0, 6),
    });
    setLoadingArtist(true);
    try {
      const res = await fetchYtArtist({ browseId, name: cleanName });
      setSelectedArtist({
        name: res.artist.name || cleanName,
        browseId: res.artist.browseId,
        detail: res.artist,
        tracks: res.tracks.length > 0 ? res.tracks : fallbackTracks,
      });
    } catch {
      // Keep fallback
    } finally {
      setLoadingArtist(false);
    }
  };

  // Album Detail View
  if (selectedAlbum) {
    const theme = buildDynamicTrackTheme(selectedAlbum.paletteColors, false);
    const cover = getAlbumArtSrc(selectedAlbum);
    const coverFallback = getAlbumArtFallback(selectedAlbum);
    const allDownloaded =
      albumTracks.length > 0 && albumTracks.every((t) => downloadedTrackIds.includes(t.id));

    return (
      <div
        className="min-h-screen pb-40 transition-colors duration-500"
        style={{
          background: `linear-gradient(180deg, ${theme.surfaceContainerHigh} 0%, #000000 55%)`,
          color: '#FFFFFF',
        }}
      >
        <div className="mx-auto max-w-4xl px-4 pt-5 lg:px-8">
          <button
            type="button"
            onClick={() => setSelectedAlbum(null)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/40 px-4 text-sm font-semibold text-white hover:bg-black/60"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Music</span>
          </button>

          <div className="mt-6 flex flex-col items-center text-center">
            <img
              src={cover}
              alt={selectedAlbum.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = coverFallback;
              }}
              className="h-[220px] w-[220px] rounded-3xl object-cover shadow-2xl border border-white/15"
            />
            <h1 className="mt-5 font-display text-2xl sm:text-3xl font-extrabold text-white">
              {selectedAlbum.title}
            </h1>
            <button
              type="button"
              onClick={() => handleOpenArtist(selectedAlbum.artist)}
              className="mt-1 text-sm font-medium text-zinc-300 hover:underline"
            >
              {selectedAlbum.artist}
            </button>
            <p className="mt-1 text-xs text-zinc-400 font-mono-tabular">
              {selectedAlbum.type} · {selectedAlbum.year} · {albumTracks.length} songs
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => albumTracks[0] && onPlayTrack(albumTracks[0], albumTracks)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 text-sm font-bold shadow-lg"
                style={{ backgroundColor: theme.primary, color: theme.onPrimary }}
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const shuffled = [...albumTracks].sort(() => Math.random() - 0.5);
                  if (shuffled[0]) onPlayTrack(shuffled[0], shuffled);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/15 px-5 text-sm font-semibold text-white hover:bg-white/25"
              >
                <Shuffle className="h-4 w-4" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => albumTracks.forEach((t) => onToggleDownloadTrack(t.id))}
                aria-label="Download all album tracks"
                className={`flex h-11 w-11 items-center justify-center rounded-full border ${
                  allDownloaded
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-white/20 bg-white/10 text-white'
                }`}
              >
                {allDownloaded ? <Check className="h-5 w-5" /> : <Download className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div className="mt-8 space-y-2">
            {loadingAlbum && albumTracks.length === 0 ? (
              <div className="space-y-2.5">
                <M3ShimmerCard className="h-14 w-full rounded-2xl" />
                <M3ShimmerCard className="h-14 w-full rounded-2xl" />
                <M3ShimmerCard className="h-14 w-full rounded-2xl" />
              </div>
            ) : (
              albumTracks.map((trk, idx) => {
                const active = trk.id === currentTrackId;
                const liked = likedTrackIds.includes(trk.id);
                return (
                  <div
                    key={trk.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 transition-colors ${
                      active ? 'bg-white/15' : 'hover:bg-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayTrack(trk, albumTracks)}
                      className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                    >
                      <span className="w-6 text-center text-xs font-bold text-zinc-400 font-mono-tabular">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-white">{trk.title}</div>
                        <div className="truncate text-xs text-zinc-400">
                          {trk.artist} · {trk.playsLabel}
                        </div>
                      </div>
                      <span className="text-xs text-zinc-400 font-mono-tabular">
                        {formatDuration(trk.durationSec)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleLikeTrack(trk.id)}
                      aria-label={liked ? `Unlike ${trk.title}` : `Like ${trk.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10"
                    >
                      <Heart className={`h-4 w-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  // Artist Page View
  if (selectedArtist) {
    const artistTracks = selectedArtist.tracks;
    const leadTrack = artistTracks[0] ?? activeTracks[0];
    const heroImg = selectedArtist.detail
      ? getArtistArtSrc(selectedArtist.detail, leadTrack)
      : leadTrack
        ? getTrackArtSrc(leadTrack)
        : '';
    const heroFallback = leadTrack ? getTrackArtFallback(leadTrack) : '';

    return (
      <div className="min-h-screen bg-black pb-40 text-white">
        <div className="relative h-64 w-full overflow-hidden">
          <img
            src={heroImg || heroFallback}
            alt={selectedArtist.name}
            referrerPolicy="no-referrer"
            onError={(e) => {
              if (heroFallback) e.currentTarget.src = heroFallback;
            }}
            className="h-full w-full object-cover opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
          <button
            type="button"
            onClick={() => setSelectedArtist(null)}
            className="absolute left-4 top-4 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-black/60 px-4 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <div className="absolute bottom-5 left-6 right-6">
            <h1 className="font-display text-3xl font-extrabold text-white">{selectedArtist.name}</h1>
            <div className="mt-3 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => leadTrack && onStartRadio(leadTrack)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-black"
              >
                <Radio className="h-3.5 w-3.5" />
                <span>Start Radio</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedArtist(null)}
                className="min-h-[40px] rounded-full border border-white/25 px-4 text-xs font-semibold text-white"
              >
                Subscribed
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-4xl px-4 pt-6 space-y-3">
          <h2 className="font-display text-lg font-bold">Top Songs</h2>
          {loadingArtist && artistTracks.length === 0 ? (
            <M3ShimmerCard className="h-20 w-full rounded-2xl" />
          ) : (
            artistTracks.map((trk) => {
              const art = getTrackArtSrc(trk);
              const fallback = getTrackArtFallback(trk);
              return (
                <button
                  key={trk.id}
                  type="button"
                  onClick={() => onPlayTrack(trk, artistTracks)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-zinc-950 p-3 text-left hover:bg-zinc-900"
                >
                  <img
                    src={art}
                    alt={trk.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.src = fallback;
                    }}
                    className="h-12 w-12 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-white">{trk.title}</div>
                    <div className="truncate text-xs text-zinc-400">
                      {trk.albumTitle} · {trk.playsLabel}
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono-tabular">
                    {formatDuration(trk.durationSec)}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black pb-40 text-white">
      <div className="mx-auto max-w-7xl px-4 pt-5 lg:px-8">
        {/* Music Top Bar (History, Listen Together, Account) */}
        <header className="flex items-center justify-between gap-4 pb-4">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
            Metrolist Music
          </h1>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              aria-label="Listening history"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
            >
              <History className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowListenTogether(true)}
              aria-label="Listen Together room"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
            >
              <Users className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Open settings and account"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
            >
              <User className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Horizontal Mood & Genre Filter Chips */}
        <div className="mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {MOODS.map((mood) => {
            const active = selectedMood === mood;
            return (
              <button
                key={mood}
                type="button"
                onClick={() => setSelectedMood(mood)}
                className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-black'
                    : 'bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800'
                }`}
              >
                {mood}
              </button>
            );
          })}
        </div>

        {/* 4-Row Swipeable Quick Picks Grid with Play All Pill */}
        <section aria-label="Quick picks">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white">Quick picks</h2>
            <button
              type="button"
              onClick={() => activeTracks[0] && onPlayTrack(activeTracks[0], activeTracks)}
              className="min-h-[36px] rounded-full border border-white/20 px-4 text-xs font-semibold text-white hover:bg-white/10"
            >
              Play all
            </button>
          </div>

          {loadingFeed && !liveTracks ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <M3ShimmerCard className="h-16 w-full rounded-2xl" />
              <M3ShimmerCard className="h-16 w-full rounded-2xl" />
              <M3ShimmerCard className="h-16 w-full rounded-2xl" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {activeTracks.slice(0, 9).map((trk) => {
                const art = getTrackArtSrc(trk);
                const fallback = getTrackArtFallback(trk);
                const active = trk.id === currentTrackId;
                return (
                  <button
                    key={trk.id}
                    type="button"
                    onClick={() => onPlayTrack(trk, activeTracks)}
                    className={`flex items-center gap-3 rounded-2xl p-2.5 text-left transition-colors ${
                      active ? 'bg-white/15 ring-1 ring-white/20' : 'bg-zinc-950 hover:bg-zinc-900'
                    }`}
                  >
                    <img
                      src={art}
                      alt={trk.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = fallback;
                      }}
                      className="h-13 w-13 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">{trk.title}</div>
                      <div className="truncate text-xs text-zinc-400">
                        {trk.artist} · {trk.playsLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Speed Dial 3-Column Square Grid */}
        <section className="mt-9" aria-label="Speed Dial">
          <h2 className="mb-3 font-display text-xl font-bold text-white">Speed dial</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {activeTracks.slice(0, 6).map((trk) => {
              const art = getTrackArtSrc(trk);
              const fallback = getTrackArtFallback(trk);
              return (
                <button
                  key={trk.id}
                  type="button"
                  onClick={() => onPlayTrack(trk, activeTracks)}
                  className="group text-left"
                >
                  <div className="relative aspect-square overflow-hidden rounded-2xl border border-white/10 bg-zinc-900">
                    <img
                      src={art}
                      alt={trk.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = fallback;
                      }}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-1.5 truncate text-xs font-semibold text-white">{trk.title}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recommended Albums Shelf */}
        <section className="mt-9" aria-label="Recommended albums">
          <h2 className="mb-3 font-display text-xl font-bold text-white">Recommended albums</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {activeAlbums.slice(0, 8).map((alb) => {
              const art = getAlbumArtSrc(alb);
              const fallback = getAlbumArtFallback(alb);
              return (
                <button
                  key={alb.id}
                  type="button"
                  onClick={() => handleOpenAlbum(alb)}
                  className="group text-left"
                >
                  <div className="aspect-square overflow-hidden rounded-3xl border border-white/10 bg-zinc-900">
                    <img
                      src={art}
                      alt={alb.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = fallback;
                      }}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-2 truncate text-sm font-semibold text-white">{alb.title}</div>
                  <div className="truncate text-xs text-zinc-400">
                    {alb.type} · {alb.artist}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Forgotten Favorites */}
        <section className="mt-9" aria-label="Forgotten favorites">
          <h2 className="mb-3 font-display text-xl font-bold text-white">Forgotten favorites</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {[...activeTracks].reverse().slice(0, 6).map((trk) => {
              const art = getTrackArtSrc(trk);
              const fallback = getTrackArtFallback(trk);
              return (
                <button
                  key={trk.id}
                  type="button"
                  onClick={() => onPlayTrack(trk, activeTracks)}
                  className="group text-left"
                >
                  <div className="aspect-square overflow-hidden rounded-2xl border border-white/10 bg-zinc-900">
                    <img
                      src={art}
                      alt={trk.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = fallback;
                      }}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-1.5 truncate text-xs font-semibold text-white">{trk.title}</div>
                  <div className="truncate text-[11px] text-zinc-400">{trk.artist}</div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* History Modal */}
      {showHistoryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Listening history"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-zinc-950 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold">Listening History</h2>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                aria-label="Close history"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2 max-h-72 overflow-y-auto">
              {(recentTrackIds.length > 0 ? recentTrackIds : activeTracks.slice(0, 4).map((t) => t.id)).map(
                (id) => {
                  const trk = [...activeTracks, ...tracks].find((t) => t.id === id);
                  if (!trk) return null;
                  return (
                    <button
                      key={trk.id}
                      type="button"
                      onClick={() => {
                        onPlayTrack(trk, activeTracks);
                        setShowHistoryModal(false);
                      }}
                      className="flex w-full items-center justify-between rounded-2xl bg-zinc-900 p-3 text-left hover:bg-zinc-800"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white">{trk.title}</div>
                        <div className="truncate text-xs text-zinc-400">{trk.artist}</div>
                      </div>
                      <Play className="h-4 w-4 shrink-0 text-white" />
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      )}

      {/* Listen Together Modal */}
      {showListenTogether && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Listen Together session"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-zinc-950 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold">Listen Together</h2>
              <button
                type="button"
                onClick={() => setShowListenTogether(false)}
                aria-label="Close Listen Together"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-sm text-zinc-300">
              Share your live Metrolist room code so friends stay synced on every beat, queue jump, and tempo change.
            </p>
            <div className="mt-4 rounded-2xl border border-white/10 bg-zinc-900 p-4 text-center font-mono text-xl font-bold tracking-widest text-white">
              METRO-4829
            </div>
            <button
              type="button"
              onClick={() => setShowListenTogether(false)}
              className="mt-5 w-full min-h-[44px] rounded-full bg-white text-sm font-bold text-black hover:bg-zinc-200"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
