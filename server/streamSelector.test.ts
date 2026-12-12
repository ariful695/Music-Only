import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLyricsProvidersParam,
  selectBestAudiusStream,
  selectBestSaavnStream,
} from './streamSelector';

test('selectBestSaavnStream rejects 30s preview clips and selects full-length 320kbps artist match', () => {
  const chosen = selectBestSaavnStream(
    [
      {
        id: 'preview-clip',
        name: 'Love Story',
        primaryArtists: 'Indila',
        duration: 30,
        downloadUrl: [{ quality: '320kbps', link: 'https://aac.saavncdn.com/preview.mp4' }],
      },
      {
        id: 'piano-cover',
        name: 'Love Story - Indila',
        primaryArtists: 'Penguin Piano',
        duration: 109,
        downloadUrl: [{ quality: '320kbps', link: 'https://aac.saavncdn.com/piano.mp4' }],
      },
      {
        id: 'real-indila',
        name: 'Love Story',
        primaryArtists: 'Indila',
        duration: 316,
        downloadUrl: [
          { quality: '96kbps', link: 'https://aac.saavncdn.com/indila_96.mp4' },
          { quality: '320kbps', link: 'https://aac.saavncdn.com/indila_320.mp4' },
        ],
      },
    ],
    'Love Story',
    'Indila',
    { requireFullLength: true }
  );

  assert.ok(chosen);
  assert.equal(chosen.url, 'https://aac.saavncdn.com/indila_320.mp4');
  assert.equal(chosen.durationSec, 316);
  assert.equal(chosen.bitrate, 320000);
  assert.equal(chosen.provider, 'saavn');
});

test('selectBestSaavnStream preserves slowed/remix variant intent', () => {
  const chosen = selectBestSaavnStream(
    [
      {
        id: 'orig',
        name: 'TURU R9, Vol. 2',
        primaryArtists: 'DJ Ikeraus, 0to8',
        duration: 75,
        downloadUrl: [{ quality: '320kbps', link: 'https://aac.saavncdn.com/orig.mp4' }],
      },
      {
        id: 'slowed',
        name: 'TURU R9, Vol. 2 (Slowed)',
        primaryArtists: 'DJ Ikeraus, 0to8',
        duration: 94,
        downloadUrl: [{ quality: '320kbps', link: 'https://aac.saavncdn.com/slowed.mp4' }],
      },
    ],
    'TURU R9, Vol. 2 (Slowed)',
    'DJ Ikeraus, oto8',
    { requireFullLength: true }
  );

  assert.ok(chosen);
  assert.equal(chosen.url, 'https://aac.saavncdn.com/slowed.mp4');
  assert.equal(chosen.durationSec, 94);
});

test('selectBestSaavnStream strictly distinguishes Blinding Lights (Remix) from original Blinding Lights', () => {
  const candidates = [
    {
      id: 'orig-weeknd',
      name: 'Blinding Lights',
      primaryArtists: 'The Weeknd',
      duration: 200,
      downloadUrl: [{ quality: '320kbps', link: 'https://aac.saavncdn.com/orig_blinding.mp4' }],
    },
    {
      id: 'remix-rosalia',
      name: 'Blinding Lights (Remix)',
      primaryArtists: 'The Weeknd, ROSALÍA',
      duration: 216,
      downloadUrl: [{ quality: '320kbps', link: 'https://aac.saavncdn.com/remix_blinding.mp4' }],
    },
  ];

  // 1. When Remix is requested:
  const remixChosen = selectBestSaavnStream(
    candidates,
    'Blinding Lights (Remix)',
    'The Weeknd, ROSALÍA',
    { requireFullLength: true }
  );
  assert.ok(remixChosen);
  assert.equal(remixChosen.url, 'https://aac.saavncdn.com/remix_blinding.mp4');
  assert.equal(remixChosen.durationSec, 216);

  // 2. When Original is requested:
  const origChosen = selectBestSaavnStream(
    candidates,
    'Blinding Lights',
    'The Weeknd',
    { requireFullLength: true }
  );
  assert.ok(origChosen);
  assert.equal(origChosen.url, 'https://aac.saavncdn.com/orig_blinding.mp4');
  assert.equal(origChosen.durationSec, 200);
});

test('selectBestAudiusStream ignores short <45s previews when full-length is required', () => {
  const shortOnly = selectBestAudiusStream(
    [{ id: 'short-1', title: 'Blinding Lights', duration: 30, user: { name: 'The Weeknd' } }],
    'Blinding Lights',
    'The Weeknd',
    { requireFullLength: true }
  );
  assert.equal(shortOnly, null);
});

test('parseLyricsProvidersParam preserves user order and handles empty disabled state', () => {
  assert.deepEqual(parseLyricsProvidersParam('kugou,lrclib,lyprio,invalid'), [
    'kugou',
    'lrclib',
    'lyprio',
  ]);
  assert.deepEqual(parseLyricsProvidersParam(''), []);
  assert.deepEqual(parseLyricsProvidersParam(undefined), [
    'lyprio',
    'betterlyrics',
    'lrcred',
    'unison',
    'lrclib',
    'kugou',
  ]);
});
