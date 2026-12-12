import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeSearchRecommendations,
  parseDurationLabelToSeconds,
  parseInnerTubeAlbumDetail,
  parseInnerTubeAlbums,
  parseInnerTubeArtists,
  parseInnerTubeSuggestions,
  parseInnerTubeTopResult,
  parseInnerTubeTracks,
  parseLrcSyncedLyrics,
  parseTtmlLyrics,
  upgradeThumbResolution,
} from './ytmusicParsers';

test('parseLrcSyncedLyrics parses timestamped LRC lines accurately', () => {
  const lrc = `[00:04.25] So the bar is where I go
[00:12.5] Drinking fast and then we talk slow
[01:02.000] I'm in love with the shape of you`;
  const parsed = parseLrcSyncedLyrics(lrc);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].timeSec, 4.25);
  assert.equal(parsed[1].timeSec, 12.5);
  assert.equal(parsed[2].timeSec, 62);
  assert.equal(parsed[2].text, "I'm in love with the shape of you");
});

test('parseDurationLabelToSeconds parses MM:SS and HH:MM:SS formats', () => {
  assert.equal(parseDurationLabelToSeconds('3:53'), 233);
  assert.equal(parseDurationLabelToSeconds('1:02:05'), 3725);
});

test('upgradeThumbResolution upscales googleusercontent artwork URLs and normalizes schemes', () => {
  assert.equal(
    upgradeThumbResolution('https://lh3.googleusercontent.com/abc=w120-h120-l90-rj'),
    'https://lh3.googleusercontent.com/abc=w544-h544-l90-rj'
  );
  assert.equal(
    upgradeThumbResolution('//yt3.googleusercontent.com/xyz=s120-c-k-c0x00ffffff-no-rj'),
    'https://yt3.googleusercontent.com/xyz=w544-h544-l90-rj'
  );
  assert.equal(
    upgradeThumbResolution('http://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg'),
    'https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg'
  );
});

test('parseInnerTubeTracks extracts tracks from responsive list renderers and panel items', () => {
  const mockPayload = {
    contents: [
      {
        musicResponsiveListItemRenderer: {
          playlistItemData: { videoId: 'JGwWNGJdvx8' },
          flexColumns: [
            {
              musicResponsiveListItemFlexColumnRenderer: {
                text: { runs: [{ text: 'Shape of You' }] },
              },
            },
            {
              musicResponsiveListItemFlexColumnRenderer: {
                text: {
                  runs: [
                    {
                      text: 'Ed Sheeran',
                      navigationEndpoint: { browseEndpoint: { browseId: 'UC0C-w0YjGpqDXGB8IHb662A' } },
                    },
                    { text: ' • ' },
                    { text: '3:53' },
                  ],
                },
              },
            },
          ],
          thumbnail: {
            musicThumbnailRenderer: {
              thumbnail: { thumbnails: [{ url: 'https://i.ytimg.com/vi/JGwWNGJdvx8/hqdefault.jpg' }] },
            },
          },
        },
      },
    ],
  };

  const tracks = parseInnerTubeTracks(mockPayload);
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].videoId, 'JGwWNGJdvx8');
  assert.equal(tracks[0].title, 'Shape of You');
  assert.equal(tracks[0].artist, 'Ed Sheeran');
  assert.equal(tracks[0].durationSec, 233);
  assert.equal(tracks[0].source, 'youtube');
});

test('parseInnerTubeAlbums, artists, detail, and suggestions extract metadata cleanly', () => {
  const payload = {
    items: [
      {
        musicTwoRowItemRenderer: {
          title: { runs: [{ text: 'After Hours' }] },
          subtitle: { runs: [{ text: 'The Weeknd' }] },
          navigationEndpoint: { browseEndpoint: { browseId: 'MPREb_12345' } },
        },
      },
      {
        musicResponsiveListItemRenderer: {
          navigationEndpoint: { browseEndpoint: { browseId: 'UC123456' } },
          flexColumns: [
            { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: 'Ed Sheeran' }] } } },
            { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: '120M monthly listeners' }] } } },
          ],
        },
      },
      {
        searchSuggestionRenderer: {
          suggestion: { runs: [{ text: 'blinding lights' }] },
        },
      },
    ],
  };

  const albums = parseInnerTubeAlbums(payload);
  assert.equal(albums.length, 1);
  assert.equal(albums[0].browseId, 'MPREb_12345');

  const artists = parseInnerTubeArtists(payload);
  assert.equal(artists.length, 1);
  assert.equal(artists[0].name, 'Ed Sheeran');

  const detail = parseInnerTubeAlbumDetail(
    {
      header: {
        musicResponsiveHeaderRenderer: {
          title: { runs: [{ text: 'Divide' }] },
          subtitle: { runs: [{ text: 'Ed Sheeran • 2017' }] },
        },
      },
      contents: [],
    },
    'MPREb_DIVIDE'
  );
  assert.equal(detail.album.title, 'Divide');
  assert.equal(detail.album.year, 2017);

  const sugs = parseInnerTubeSuggestions(payload);
  assert.deepEqual(sugs, ['blinding lights']);
});

test('parseInnerTubeTopResult handles both track and artist card shelves, and mergeSearchRecommendations deduplicates', () => {
  const artistTopPayload = {
    musicCardShelfRenderer: {
      title: { runs: [{ text: 'Indila' }] },
      subtitle: { runs: [{ text: 'Artist • 15M monthly audience' }] },
      onTap: { browseEndpoint: { browseId: 'UC_INDILA' } },
    },
  };
  const topArtist = parseInnerTubeTopResult(artistTopPayload);
  assert.equal(topArtist?.kind, 'artist');
  if (topArtist?.kind === 'artist') {
    assert.equal(topArtist.artist.name, 'Indila');
  }

  const base = parseInnerTubeTracks({
    contents: [
      {
        musicCardShelfRenderer: {
          title: { runs: [{ text: 'Love Story' }] },
          subtitle: { runs: [{ text: 'Song • Indila • 5:17' }] },
          onTap: { watchEndpoint: { videoId: 'DF3XjEhJ40Y' } },
        },
      },
    ],
  });
  const merged = mergeSearchRecommendations(base, base, 'love story');
  assert.equal(merged.length, 1);
  assert.equal(merged[0].title, 'Love Story');
});

test('parseTtmlLyrics parses word-synced TTML spans, agents, and background vocals', () => {
  const ttml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttm="http://www.w3.org/ns/ttml#metadata">
    <body>
      <p begin="9.731" end="12.105" ttm:agent="v1">
        <span begin="9.731" end="10.2">The</span>
        <span begin="10.2" end="11.0">club</span>
        <span begin="11.1" end="12.0" ttm:role="x-bg">ooh</span>
      </p>
      <p begin="1:02.50" end="1:05.00" ttm:agent="v2">
        I&apos;m in love &amp; blinded
      </p>
    </body>
  </tt>`;
  const lines = parseTtmlLyrics(ttml);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].timeSec, 9.731);
  assert.equal(lines[0].agent, 'v1');
  assert.equal(lines[0].isBackground, true);
  assert.equal(lines[0].words?.length, 3);
  assert.equal(lines[0].text, 'The club (ooh)');
  assert.equal(lines[1].timeSec, 62.5);
  assert.equal(lines[1].text, "I'm in love & blinded");
});
