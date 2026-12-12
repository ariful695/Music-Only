import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLyricWordProgress, findActiveLyricIndex, formatDuration } from './parsers';

test('findActiveLyricIndex tracks timestamp progression and pre-intro cleanly', () => {
  const lyrics = [
    { timeSec: 4.0, text: 'Verse 1' },
    { timeSec: 12.0, text: 'Chorus' },
  ];
  assert.equal(findActiveLyricIndex(lyrics, 1.0), -1);
  assert.equal(findActiveLyricIndex(lyrics, 6.0), 0);
  assert.equal(findActiveLyricIndex(lyrics, 15.0), 1);
});

test('computeLyricWordProgress calculates progressive sweep for TTML words and line-synced LRC', () => {
  const lineSynced = { timeSec: 10, text: 'Il vit mais parle à peine' };
  const early = computeLyricWordProgress(lineSynced, 14, 10.4, true);
  assert.equal(early.length, 6);
  assert.ok(early[0].progress > 0.5, 'First word should illuminate early in the line');
  assert.equal(early[5].progress, 0, 'Last word should still be dimmed early in the line');

  const ttmlLine = {
    timeSec: 10,
    text: 'Hello world',
    words: [
      { timeSec: 10.0, endTimeSec: 10.5, text: 'Hello' },
      { timeSec: 10.6, endTimeSec: 11.2, text: 'world' },
    ],
  };
  const midTtml = computeLyricWordProgress(ttmlLine, 12, 10.9, true);
  assert.equal(midTtml[0].progress, 1);
  assert.ok(midTtml[1].progress > 0.4 && midTtml[1].progress < 0.6);

  const inactive = computeLyricWordProgress(ttmlLine, 12, 10.9, false);
  assert.equal(inactive[0].progress, 0);
  assert.equal(inactive[1].progress, 0);
});

test('formatDuration formats seconds and hours cleanly', () => {
  assert.equal(formatDuration(4), '0:04');
  assert.equal(formatDuration(233), '3:53');
  assert.equal(formatDuration(2745), '45:45');
  assert.equal(formatDuration(3665), '1:01:05');
});
