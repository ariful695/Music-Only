import test from 'node:test';
import assert from 'node:assert/strict';
import type { MusicTrack } from '../types/media';
import {
  buildSearchRadioQueue,
  formatSearchTrackSubtitle,
  pushRecentSearchQuery,
  pushRecentSearchTrack,
} from './searchHistory';

function makeTrack(id: string, title: string, artist: string, durationSec = 210, videoId?: string): MusicTrack {
  return {
    id,
    videoId,
    title,
    artist,
    albumId: `alb-${id}`,
    albumTitle: title,
    year: 2024,
    durationSec,
    playsLabel: '3.6M plays',
    moods: ['Pop'],
    artSeed: id,
    artStyle: 'cobalt-wave',
    paletteColors: ['#06B6D4', '#22D3EE', '#0E7490'],
    baseNoteFreq: 261.63,
    bpm: 120,
    lyrics: [],
  };
}

test('pushRecentSearchQuery deduplicates case-insensitively and preserves latest first', () => {
  const list = pushRecentSearchQuery(['love story', 'shape of you'], 'Love Story');
  assert.deepEqual(list, ['Love Story', 'shape of you']);
  const ignored = pushRecentSearchQuery(list, '   ');
  assert.deepEqual(ignored, ['Love Story', 'shape of you']);
});

test('pushRecentSearchTrack deduplicates by videoId and caps limit', () => {
  const a = makeTrack('t1', 'Love Story', 'Indila', 317, 'vidA');
  const b = makeTrack('t2', 'Shape of You', 'Ed Sheeran', 233, 'vidB');
  const aDup = makeTrack('yt-vidA', 'Love Story', 'Indila', 317, 'vidA');
  const next = pushRecentSearchTrack([a, b], aDup, 10);
  assert.equal(next.length, 2);
  assert.equal(next[0].id, 'yt-vidA');
  assert.equal(next[1].id, 't2');
});

test('formatSearchTrackSubtitle formats artist and duration like Metrolist', () => {
  const t = makeTrack('t1', 'Love Story', 'Indila', 317);
  assert.equal(formatSearchTrackSubtitle(t), 'Indila · 5:17');
});

test('buildSearchRadioQueue puts selected track first, related recommendations next, and deduplicates', () => {
  const selected = makeTrack('s1', 'Love Story', 'Indila', 317, 'vid1');
  const rel1 = makeTrack('r1', 'Derniere Danse', 'Indila', 213, 'vid2');
  const relDup = makeTrack('s1-dup', 'Love Story', 'Indila', 317, 'vid1');
  const queueItem = makeTrack('q1', 'Tourner Dans Le Vide', 'Indila', 246, 'vid3');

  const q = buildSearchRadioQueue(selected, [selected, queueItem], [relDup, rel1]);
  assert.deepEqual(
    q.map((t) => t.title),
    ['Love Story', 'Derniere Danse', 'Tourner Dans Le Vide']
  );
});
