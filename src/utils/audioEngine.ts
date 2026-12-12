import type { MusicTrack } from '../types/media';
import { fetchYtStreamMeta } from './ytmusicClient';

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export type PlaybackBackendMode = 'idle' | 'html5-audio' | 'youtube-iframe' | 'synth';

interface YtPlayerInstance {
  loadVideoById: (id: string, startSeconds?: number) => void;
  cueVideoById: (id: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  setPlaybackRate: (rate: number) => void;
  setVolume: (vol: number) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        opts: {
          videoId?: string;
          width?: string | number;
          height?: string | number;
          playerVars?: Record<string, unknown>;
          events?: {
            onReady?: (e: { target: YtPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YtPlayerInstance }) => void;
            onError?: () => void;
          };
        }
      ) => YtPlayerInstance;
      PlayerState?: { ENDED: number; PLAYING: number; PAUSED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

class MetrolistAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private audioEl: HTMLAudioElement | null = null;
  private mediaSourceNode: MediaElementAudioSourceNode | null = null;

  private ytPlayer: YtPlayerInstance | null = null;
  private ytHostEl: HTMLElement | null = null;
  private ytReady = false;
  private ytPollTimer: number | null = null;
  private ytLoadingPromise: Promise<void> | null = null;

  private synthTimer: number | null = null;
  private isPlaying = false;
  private mode: PlaybackBackendMode = 'idle';
  private activeRequestToken = 0;
  private pendingSeekSec: number | null = null;

  private stepIndex = 0;
  private baseFreq = 220;
  private bpm = 112;
  private volume = 0.85;
  private playbackRate = 1.0;

  private currentTrack: MusicTrack | null = null;
  private onTimeUpdateCb?: (sec: number) => void;
  private onDurationCb?: (sec: number) => void;
  private onEndedCb?: () => void;
  private onModeChangeCb?: (mode: PlaybackBackendMode) => void;

  public setCallbacks(cbs: {
    onTimeUpdate?: (sec: number) => void;
    onDurationChange?: (sec: number) => void;
    onEnded?: () => void;
    onModeChange?: (mode: PlaybackBackendMode) => void;
  }) {
    this.onTimeUpdateCb = cbs.onTimeUpdate;
    this.onDurationCb = cbs.onDurationChange;
    this.onEndedCb = cbs.onEnded;
    this.onModeChangeCb = cbs.onModeChange;
  }

  public getMode(): PlaybackBackendMode {
    return this.mode;
  }

  public getCurrentTimeSec(): number | null {
    if (this.pendingSeekSec !== null) {
      return null;
    }
    if (this.mode === 'html5-audio' && this.audioEl) {
      if (this.audioEl.paused || this.audioEl.readyState < 2) {
        return null;
      }
      return Number.isFinite(this.audioEl.currentTime) ? this.audioEl.currentTime : null;
    }
    if (this.mode === 'youtube-iframe' && this.ytPlayer && this.ytReady) {
      if (!this.isPlaying) return null;
      try {
        const t = this.ytPlayer.getCurrentTime?.();
        return typeof t === 'number' && Number.isFinite(t) && t > 0 ? t : null;
      } catch {
        return null;
      }
    }
    return null;
  }

  private setMode(next: PlaybackBackendMode) {
    this.mode = next;
    this.onModeChangeCb?.(next);
  }

  private ensureAudioContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 95;
      this.bassFilter.gain.value = 2;

      this.eqFilters = EQ_FREQUENCIES.map((freq) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.2;
        filter.gain.value = 0;
        return filter;
      });

      let head: AudioNode = this.bassFilter;
      for (const f of this.eqFilters) {
        head.connect(f);
        head = f;
      }
      head.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioEl) {
      const audio = document.createElement('audio');
      audio.crossOrigin = 'anonymous';
      audio.preload = 'auto';
      audio.style.display = 'none';
      document.body.appendChild(audio);

      audio.addEventListener('timeupdate', () => {
        if (this.mode === 'html5-audio') {
          this.onTimeUpdateCb?.(audio.currentTime);
        }
      });
      audio.addEventListener('loadedmetadata', () => {
        if (this.mode === 'html5-audio') {
          if (
            Number.isFinite(audio.duration) &&
            audio.duration > 0 &&
            (audio.duration >= 45 || (this.currentTrack?.durationSec ?? 0) <= 45)
          ) {
            this.onDurationCb?.(Math.round(audio.duration));
          }
          if (this.pendingSeekSec !== null && this.pendingSeekSec > 0) {
            const target =
              Number.isFinite(audio.duration) && audio.duration > 0
                ? Math.min(this.pendingSeekSec, Math.max(0, audio.duration - 0.5))
                : this.pendingSeekSec;
            audio.currentTime = target;
            this.pendingSeekSec = null;
          }
        }
      });
      audio.addEventListener('ended', () => {
        if (this.mode === 'html5-audio') {
          this.onEndedCb?.();
        }
      });
      audio.addEventListener('error', () => {
        if (this.mode === 'html5-audio' && this.currentTrack && this.isPlaying) {
          if (this.currentTrack.videoId) {
            this.playWithYouTubeIframe(this.currentTrack.videoId, 0);
          } else {
            this.startSynth(this.currentTrack.baseNoteFreq, this.currentTrack.bpm);
          }
        }
      });

      const ctx = this.ensureAudioContext();
      if (ctx && this.bassFilter) {
        try {
          this.mediaSourceNode = ctx.createMediaElementSource(audio);
          this.mediaSourceNode.connect(this.bassFilter);
        } catch {
          // MediaElementAudioSource already bound or unsupported
        }
      }
      this.audioEl = audio;
    }
    return this.audioEl;
  }

  private loadYouTubeIframeApi(): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();
    if (window.YT?.Player) return Promise.resolve();
    if (this.ytLoadingPromise) return this.ytLoadingPromise;

    this.ytLoadingPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        tag.onerror = () => resolve();
        document.head.appendChild(tag);
      }
      window.setTimeout(() => resolve(), 3500);
    });
    return this.ytLoadingPromise;
  }

  private ensureHiddenYtContainer(): HTMLElement {
    if (this.ytHostEl) return this.ytHostEl;
    let host = document.getElementById('metrolist-yt-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'metrolist-yt-host';
      host.style.position = 'fixed';
      host.style.bottom = '0px';
      host.style.right = '0px';
      host.style.width = '2px';
      host.style.height = '2px';
      host.style.overflow = 'hidden';
      host.style.pointerEvents = 'none';
      host.style.opacity = '0.01';
      document.body.appendChild(host);
    }
    this.ytHostEl = host;
    return host;
  }

  private async playWithYouTubeIframe(videoId: string, startSec = 0) {
    this.stopSynthOnly();
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.setMode('youtube-iframe');
    await this.loadYouTubeIframeApi();
    if (!window.YT?.Player) {
      if (this.currentTrack) {
        this.startSynth(this.currentTrack.baseNoteFreq, this.currentTrack.bpm);
      }
      return;
    }

    const host = this.ensureHiddenYtContainer();
    if (!this.ytPlayer) {
      this.ytReady = false;
      this.ytPlayer = new window.YT.Player(host, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 0,
          enablejsapi: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: (e) => {
            this.ytReady = true;
            e.target.setVolume(Math.round(this.volume * 100));
            e.target.setPlaybackRate(this.playbackRate);
            if (startSec > 0) e.target.seekTo(startSec, true);
            if (this.isPlaying) e.target.playVideo();
            this.startYtPoll();
          },
          onStateChange: (e) => {
            if (e.data === 0) {
              this.onEndedCb?.();
            } else if (e.data === 1) {
              const dur = e.target.getDuration?.();
              if (dur && Number.isFinite(dur) && dur > 0) {
                this.onDurationCb?.(Math.round(dur));
              }
            }
          },
          onError: () => {
            if (this.currentTrack) {
              this.startSynth(this.currentTrack.baseNoteFreq, this.currentTrack.bpm);
            }
          },
        },
      });
    } else if (this.ytReady) {
      this.ytPlayer.loadVideoById(videoId, startSec);
      this.ytPlayer.setPlaybackRate(this.playbackRate);
      if (this.isPlaying) this.ytPlayer.playVideo();
      this.startYtPoll();
    }
  }

  private startYtPoll() {
    if (this.ytPollTimer !== null) window.clearInterval(this.ytPollTimer);
    this.ytPollTimer = window.setInterval(() => {
      if (this.mode !== 'youtube-iframe' || !this.isPlaying || !this.ytPlayer || !this.ytReady) return;
      try {
        const cur = this.ytPlayer.getCurrentTime?.();
        if (typeof cur === 'number' && Number.isFinite(cur)) {
          this.onTimeUpdateCb?.(cur);
        }
      } catch {
        // Ignore poll error
      }
    }, 500);
  }

  public async playTrack(track: MusicTrack, startSec = 0) {
    const token = ++this.activeRequestToken;
    this.currentTrack = track;
    this.baseFreq = track.baseNoteFreq;
    this.bpm = track.bpm;
    this.isPlaying = true;
    this.pendingSeekSec = startSec > 0 ? startSec : null;
    this.stopAllOutputs();

    // Unlock Web Audio + prepare HTML5 <audio> synchronously inside user gesture
    this.ensureAudioContext();
    const audio = this.ensureAudioElement();

    const streamMeta = await fetchYtStreamMeta(track.videoId, track.title, track.artist);
    if (token !== this.activeRequestToken || !this.isPlaying) return;

    const resolvedVideoId = streamMeta.videoId || track.videoId;
    if (
      audio &&
      streamMeta.streamable &&
      streamMeta.audioUrl &&
      (!streamMeta.durationSec || streamMeta.durationSec >= 45)
    ) {
      if (streamMeta.durationSec && streamMeta.durationSec >= 45) {
        this.onDurationCb?.(streamMeta.durationSec);
      }
      this.setMode('html5-audio');
      audio.src = streamMeta.audioUrl;
      audio.playbackRate = this.playbackRate;
      audio.volume = this.volume;

      try {
        await audio.play();
        return;
      } catch (err) {
        if (token !== this.activeRequestToken || !this.isPlaying) return;
        const name = err instanceof Error ? err.name : '';
        // AbortError happens when another track replaces this one immediately
        if (name === 'AbortError') return;
      }
    }

    if (token !== this.activeRequestToken || !this.isPlaying) return;
    if (resolvedVideoId) {
      await this.playWithYouTubeIframe(resolvedVideoId, startSec);
      return;
    }

    this.startSynth(track.baseNoteFreq, track.bpm);
  }

  public startSynth(baseFreq: number, bpm: number) {
    this.baseFreq = baseFreq;
    this.bpm = bpm;
    this.stopSynthOnly();
    this.isPlaying = true;
    this.setMode('synth');
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const scale = [1, 1.122, 1.259, 1.498, 1.681, 2, 1.498, 1.259];
    const intervalMs = Math.max(180, Math.round((60 / (this.bpm * this.playbackRate)) * 1000 * 0.5));

    const playStep = () => {
      if (!this.isPlaying || !this.ctx || !this.bassFilter) return;
      const now = this.ctx.currentTime;
      const freq =
        this.baseFreq * scale[this.stepIndex % scale.length] * (0.94 + this.playbackRate * 0.06);
      this.stepIndex += 1;

      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = this.stepIndex % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      osc.connect(env);
      env.connect(this.bassFilter);
      osc.start(now);
      osc.stop(now + 0.45);
    };

    playStep();
    this.synthTimer = window.setInterval(playStep, intervalMs);
  }

  public resume() {
    this.isPlaying = true;
    if (this.mode === 'html5-audio' && this.audioEl) {
      if (this.audioEl.error || !this.audioEl.src) {
        if (this.currentTrack) {
          this.playTrack(this.currentTrack, 0);
          return;
        }
      }
      this.ensureAudioContext();
      this.audioEl.play().catch(() => {
        if (this.currentTrack?.videoId) {
          this.playWithYouTubeIframe(this.currentTrack.videoId, 0);
        } else if (this.currentTrack) {
          this.startSynth(this.currentTrack.baseNoteFreq, this.currentTrack.bpm);
        }
      });
    } else if (this.mode === 'youtube-iframe' && this.ytPlayer && this.ytReady) {
      this.ytPlayer.playVideo();
      this.startYtPoll();
    } else if (this.currentTrack) {
      this.playTrack(this.currentTrack, 0);
    } else {
      this.startSynth(this.baseFreq, this.bpm);
    }
  }

  public pause() {
    this.isPlaying = false;
    this.stopSynthOnly();
    if (this.audioEl) this.audioEl.pause();
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }
    if (this.ytPollTimer !== null) {
      window.clearInterval(this.ytPollTimer);
      this.ytPollTimer = null;
    }
  }

  public seek(sec: number) {
    if (!Number.isFinite(sec)) return;
    const clamped = Math.max(0, sec);
    if (this.mode === 'html5-audio' && this.audioEl) {
      if (this.audioEl.readyState >= 1) {
        this.pendingSeekSec = null;
        this.audioEl.currentTime = clamped;
      } else {
        this.pendingSeekSec = clamped;
      }
    } else if (this.mode === 'youtube-iframe' && this.ytPlayer && this.ytReady) {
      this.pendingSeekSec = null;
      this.ytPlayer.seekTo(clamped, true);
    } else {
      this.pendingSeekSec = clamped;
    }
  }

  private stopSynthOnly() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private stopAllOutputs() {
    this.stopSynthOnly();
    if (this.audioEl) this.audioEl.pause();
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }
    if (this.ytPollTimer !== null) {
      window.clearInterval(this.ytPollTimer);
      this.ytPollTimer = null;
    }
  }

  public setEqBand(index: number, db: number) {
    const f = this.eqFilters[index];
    if (f) f.gain.value = Math.max(-12, Math.min(12, db));
  }

  public setBassBoost(db: number) {
    if (this.bassFilter) {
      this.bassFilter.gain.value = Math.max(0, Math.min(12, db));
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain) this.masterGain.gain.value = this.volume;
    if (this.audioEl) this.audioEl.volume = this.volume;
    if (this.ytPlayer && this.ytReady) this.ytPlayer.setVolume(Math.round(this.volume * 100));
  }

  public setPlaybackRate(rate: number) {
    this.playbackRate = Math.max(0.5, Math.min(2.0, rate));
    if (this.audioEl) this.audioEl.playbackRate = this.playbackRate;
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setPlaybackRate(this.playbackRate);
      } catch {
        // Ignore
      }
    }
    if (this.isPlaying && this.mode === 'synth') {
      this.startSynth(this.baseFreq, this.bpm);
    }
  }
}

export const audioEngine = new MetrolistAudioEngine();
