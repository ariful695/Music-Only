import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Heart,
  LayoutGrid,
  List,
  Plus,
  Search,
  Sparkles,
  Upload,
  User,
  X,
} from 'lucide-react';
import type {
  MusicAlbum,
  MusicTrack,
  SmartPlaylist,
} from '../types/media';
import {
  getAlbumArtFallback,
  getAlbumArtSrc,
  getTrackArtFallback,
  getTrackArtSrc,
} from '../utils/ytmusicClient';

interface LibraryHubProps {
  tracks: MusicTrack[];
  albums: MusicAlbum[];
  likedTrackIds: string[];
  downloadedTrackIds: string[];
  smartPlaylists: SmartPlaylist[];
  onPlayTrack: (track: MusicTrack, queue?: MusicTrack[]) => void;
  onCreatePlaylist: (name: string) => void;
  onOpenAccount: () => void;
}

type MusicLibraryTab = 'Tracks' | 'Playlists' | 'Artists' | 'Albums';

export const LibraryHub: React.FC<LibraryHubProps> = ({
  tracks,
  albums,
  likedTrackIds,
  downloadedTrackIds,
  smartPlaylists,
  onPlayTrack,
  onCreatePlaylist,
  onOpenAccount,
}) => {
  const [musicTab, setMusicTab] = useState<MusicLibraryTab>('Playlists');
  const [sortBy, setSortBy] = useState<'Date added' | 'Alphabetical'>('Date added');
  const [localFilter, setLocalFilter] = useState('');
  const [showFilterInput, setShowFilterInput] = useState(false);
  const [gridView, setGridView] = useState(true);
  const [selectedPlaylist, setSelectedPlaylist] = useState<SmartPlaylist | null>(null);

  // Create Playlist Modal
  const [showNewPlaylistModal, setShowNewPlaylistModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [playlistError, setPlaylistError] = useState('');

  const filteredTracks = useMemo(() => {
    const q = localFilter.trim().toLowerCase();
    const list = q
      ? tracks.filter(
          (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
        )
      : tracks;
    return sortBy === 'Alphabetical'
      ? [...list].sort((a, b) => a.title.localeCompare(b.title))
      : list;
  }, [tracks, localFilter, sortBy]);

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlaylistName.trim();
    if (!clean) {
      setPlaylistError('Please enter a playlist name.');
      return;
    }
    onCreatePlaylist(clean);
    setNewPlaylistName('');
    setPlaylistError('');
    setShowNewPlaylistModal(false);
  };

  const handleExportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      likedTrackIds,
      downloadedTrackIds,
      playlists: smartPlaylists,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'euthopiar-music-library-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-black pb-40 text-white">
      <div className="mx-auto max-w-6xl px-4 pt-5 lg:px-8">
        {/* Top Library Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">Library</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-white/15 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Backup</span>
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Open account and audio settings"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-200 hover:bg-zinc-800 shrink-0"
            >
              <User className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div>
            {/* Metrolist Library Sub-Tabs (Fig 13) */}
            <div className="flex items-center gap-5 border-b border-white/10 pb-2 overflow-x-auto no-scrollbar">
              {(['Tracks', 'Playlists', 'Artists', 'Albums'] as MusicLibraryTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setMusicTab(t);
                    setSelectedPlaylist(null);
                  }}
                  className={`min-h-[38px] text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    musicTab === t ? 'text-white border-b-2 border-white pb-1' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Sort Dropdown + Filter Search + Grid/List Toggle */}
            <div className="mt-4 flex items-center justify-between gap-3">
              <select
                aria-label="Sort library"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="min-h-[36px] rounded-full border border-white/15 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-200"
              >
                <option value="Date added">Date added</option>
                <option value="Alphabetical">Alphabetical</option>
              </select>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFilterInput((v) => !v)}
                  aria-label="Filter local library"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 hover:text-white"
                >
                  <Search className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setGridView((g) => !g)}
                  aria-label={gridView ? 'Switch to list view' : 'Switch to grid view'}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 hover:text-white"
                >
                  {gridView ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {showFilterInput && (
              <input
                type="search"
                value={localFilter}
                onChange={(e) => setLocalFilter(e.target.value)}
                placeholder="Filter your saved tracks..."
                aria-label="Filter saved tracks"
                className="mt-3 w-full rounded-2xl border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm text-white focus:border-white focus:outline-none"
              />
            )}

            {/* Playlist Drilldown */}
            {selectedPlaylist ? (
              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">{selectedPlaylist.name}</h2>
                  <button
                    type="button"
                    onClick={() => setSelectedPlaylist(null)}
                    className="text-xs font-semibold text-zinc-400 hover:text-white"
                  >
                    Back to Playlists
                  </button>
                </div>
                {tracks
                  .filter((t) =>
                    selectedPlaylist.id === 'pl-liked'
                      ? likedTrackIds.includes(t.id)
                      : selectedPlaylist.id === 'pl-downloaded'
                        ? downloadedTrackIds.includes(t.id)
                        : selectedPlaylist.trackIds.includes(t.id)
                  )
                  .map((trk) => (
                    <button
                      key={trk.id}
                      type="button"
                      onClick={() => onPlayTrack(trk, tracks)}
                      className="flex w-full items-center gap-3 rounded-2xl bg-zinc-950 p-2.5 text-left hover:bg-zinc-900"
                    >
                      <img
                        src={getTrackArtSrc(trk)}
                        alt={trk.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = getTrackArtFallback(trk);
                        }}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-white">{trk.title}</div>
                        <div className="truncate text-xs text-zinc-400">{trk.artist}</div>
                      </div>
                    </button>
                  ))}
              </div>
            ) : musicTab === 'Playlists' ? (
              /* Fig 13: 3-Column Gradient Squircle Smart Playlist Cards */
              <div className="mt-5">
                <div
                  className={
                    gridView
                      ? 'grid grid-cols-3 gap-3.5 sm:grid-cols-4 md:grid-cols-5'
                      : 'space-y-2.5'
                  }
                >
                  {smartPlaylists.map((pl) => {
                    const count =
                      pl.id === 'pl-liked'
                        ? likedTrackIds.length
                        : pl.id === 'pl-downloaded'
                          ? downloadedTrackIds.length
                          : pl.trackIds.length;
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => setSelectedPlaylist(pl)}
                        className={
                          gridView
                            ? 'group text-left'
                            : 'flex w-full items-center gap-3 rounded-2xl bg-zinc-950 p-2.5 text-left hover:bg-zinc-900'
                        }
                      >
                        <div
                          className={`flex items-center justify-center rounded-2xl shadow-lg transition-transform group-hover:scale-[1.03] ${
                            gridView ? 'aspect-square w-full' : 'h-14 w-14 shrink-0'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${pl.gradientFrom}, ${pl.gradientTo})`,
                          }}
                        >
                          {pl.iconType === 'liked' && <Heart className="h-8 w-8 fill-white text-white" />}
                          {pl.iconType === 'downloaded' && <Download className="h-8 w-8 text-white" />}
                          {pl.iconType === 'top100' && <Sparkles className="h-8 w-8 text-white" />}
                          {pl.iconType === 'cached' && <Check className="h-8 w-8 text-white" />}
                          {pl.iconType === 'uploaded' && <Upload className="h-8 w-8 text-white" />}
                          {pl.iconType === 'custom' && <Plus className="h-8 w-8 text-white" />}
                        </div>
                        <div className={gridView ? 'mt-2' : 'min-w-0 flex-1'}>
                          <div className="truncate text-sm font-bold text-white">{pl.name}</div>
                          <div className="truncate text-xs text-zinc-400">
                            {pl.subtitle} · {count}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Floating + New playlist pill */}
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowNewPlaylistModal(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-zinc-800 px-5 text-sm font-bold text-white shadow-xl ring-1 ring-white/15 hover:bg-zinc-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New playlist</span>
                  </button>
                </div>
              </div>
            ) : musicTab === 'Tracks' ? (
              <div className="mt-5 space-y-2">
                {filteredTracks.map((trk) => (
                  <button
                    key={trk.id}
                    type="button"
                    onClick={() => onPlayTrack(trk, filteredTracks)}
                    className="flex w-full items-center gap-3 rounded-2xl bg-zinc-950 p-2.5 text-left hover:bg-zinc-900"
                  >
                    <img
                      src={getTrackArtSrc(trk)}
                      alt={trk.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = getTrackArtFallback(trk);
                      }}
                      className="h-12 w-12 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">{trk.title}</div>
                      <div className="truncate text-xs text-zinc-400">
                        {trk.artist} · {trk.albumTitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : musicTab === 'Albums' ? (
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {albums.map((alb) => (
                  <div key={alb.id} className="rounded-2xl bg-zinc-950 p-3 border border-white/10">
                    <img
                      src={getAlbumArtSrc(alb)}
                      alt={alb.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = getAlbumArtFallback(alb);
                      }}
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                    <div className="mt-2 truncate text-sm font-bold text-white">{alb.title}</div>
                    <div className="truncate text-xs text-zinc-400">{alb.artist}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 space-y-2">
                {[...new Set(tracks.map((t) => t.artist))].map((artist) => (
                  <div
                    key={artist}
                    className="flex items-center justify-between rounded-2xl bg-zinc-950 p-3.5 border border-white/10"
                  >
                    <span className="text-sm font-bold text-white">{artist}</span>
                    <span className="text-xs text-zinc-400">Subscribed</span>
                  </div>
                ))}
              </div>
            )}
        </div>
      </div>

      {/* New Playlist Modal */}
      {showNewPlaylistModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create new playlist"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <form
            onSubmit={handleCreatePlaylistSubmit}
            className="w-full max-w-sm rounded-3xl border border-white/15 bg-zinc-950 p-6 text-white"
          >
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-lg font-bold">New Playlist</h2>
              <button
                type="button"
                onClick={() => setShowNewPlaylistModal(false)}
                aria-label="Close new playlist modal"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label htmlFor="playlist-name-input" className="block text-xs text-zinc-400 mb-2">
              Playlist title
            </label>
            <input
              id="playlist-name-input"
              type="text"
              value={newPlaylistName}
              onChange={(e) => {
                setNewPlaylistName(e.target.value);
                setPlaylistError('');
              }}
              placeholder="Late Night Synthwave"
              className="w-full rounded-2xl border border-white/15 bg-zinc-900 px-4 py-3 text-sm text-white focus:border-white focus:outline-none"
            />
            {playlistError && <p className="mt-2 text-xs text-rose-400">{playlistError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewPlaylistModal(false)}
                className="min-h-[40px] rounded-full border border-white/15 px-4 text-xs font-semibold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-full bg-white px-5 text-xs font-bold text-black"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
