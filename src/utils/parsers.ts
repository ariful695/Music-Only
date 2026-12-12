import type { LyricLine } from '../types/media';

/**
 * Returns the index of the active lyric line for a given playback timestamp in seconds.
 */
export function findActiveLyricIndex(lyrics: LyricLine[], currentTimeSec: number): number {
  if (lyrics.length === 0) return -1;
  if (currentTimeSec + 0.15 < lyrics[0].timeSec) return -1;
  let active = 0;
  for (let i = 0; i < lyrics.length; i++) {
    if (lyrics[i].timeSec <= currentTimeSec + 0.15) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

export interface WordSweepState {
  text: string;
  /** 0 = upcoming (muted), 1 = fully sung (bright white), 0..1 = sweeping */
  progress: number;
}

/**
 * Computes per-word progressive fill progress (0..1) for the active lyric line.
 * Uses true word timestamps when available (TTML) and smooth proportional word
 * timing when only line-level LRC timestamps exist.
 */
export function computeLyricWordProgress(
  line: LyricLine,
  nextLineTimeSec: number | undefined,
  currentTimeSec: number,
  isActive: boolean
): WordSweepState[] {
  if (line.words && line.words.length > 0) {
    return line.words.map((w, idx) => {
      if (!isActive) {
        return { text: w.text, progress: 0 };
      }
      const nextWord = line.words![idx + 1];
      const endSec = w.endTimeSec ?? nextWord?.timeSec ?? w.timeSec + 0.35;
      const span = Math.max(0.08, endSec - w.timeSec);
      const raw = (currentTimeSec - w.timeSec) / span;
      return {
        text: w.text,
        progress: Math.max(0, Math.min(1, raw)),
      };
    });
  }

  const tokens = line.text.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  if (!isActive) {
    return tokens.map((text) => ({ text, progress: 0 }));
  }

  const rawEnd = line.endTimeSec ?? nextLineTimeSec ?? line.timeSec + 3.5;
  const lineDur = Math.max(1.0, Math.min(9.0, rawEnd - line.timeSec));
  const activeSweepDur = lineDur * 0.88;
  const elapsed = Math.max(0, currentTimeSec - line.timeSec);

  const weights = tokens.map((t) => Math.max(2, t.length + 1));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = 0;
  return tokens.map((text, idx) => {
    const share = (weights[idx] / totalWeight) * activeSweepDur;
    const start = cursor;
    cursor += share;
    const raw = (elapsed - start) / Math.max(0.12, share);
    return {
      text,
      progress: Math.max(0, Math.min(1, raw)),
    };
  });
}

/**
 * Formats seconds into M:SS or H:MM:SS with clean tabular formatting.
 */
export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
