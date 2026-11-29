import { LibmediaEngine } from "@vega/libmedia-engine";
import type { ExternalSubtitleDescriptor, MediaTrack } from "@vega/libmedia-engine/core/media";
import type { PlaybackError, PlaybackState, DiagnosticsStats, VideoQuality } from "@vega/libmedia-engine/core/playback-state";
import type { VegaPlayerEvents, VegaPlayerSnapshot, VegaStream } from "./types";

export class VegaPlayer {
  private readonly engine: LibmediaEngine;
  private events: VegaPlayerEvents = {};
  private destroyed = false;
  private sourceGeneration = 0;
  private state: Partial<PlaybackState> = {};

  constructor(options: { wasmBaseUrl?: string } = {}) {
    this.engine = new LibmediaEngine(options);
    this.engine.setEventListeners({
      onStateChange: (state) => {
        if (this.destroyed) return;
        this.state = { ...this.state, ...state };
        this.events.onStateChange?.(state);
        if (state.currentTime !== undefined || state.duration !== undefined) {
          this.events.onTimeUpdate?.(
            state.currentTime ?? this.state.currentTime ?? 0,
            state.duration ?? this.state.duration ?? 0
          );
        }
        if (state.audioTracks || state.subtitleTracks || state.videoTracks) {
          this.events.onTracksChange?.({
            audio: state.audioTracks ?? this.engine.getAudioTracks(),
            subtitle: state.subtitleTracks ?? this.engine.getSubtitleTracks(),
            video: state.videoTracks ?? this.engine.getVideoTracks()
          });
        }
        if (state.qualities) this.events.onQualitiesChange?.(state.qualities);
      },
      onError: (error: PlaybackError) => {
        if (!this.destroyed) this.events.onError?.(error);
      }
    });
  }

  attach(container: HTMLDivElement): void {
    this.assertAlive();
    this.engine.attach(container);
  }

  setEvents(events: VegaPlayerEvents): void {
    this.events = events;
  }

  async load(stream: VegaStream): Promise<void> {
    this.assertAlive();
    const generation = ++this.sourceGeneration;
    this.state = { status: "loading", currentTime: 0, duration: 0, error: null };
    await this.engine.load({
      id: `stream-${generation}`,
      title: stream.title,
      source: stream.url,
      format: stream.format,
      headers: stream.headers,
      startPosition: stream.startPosition,
      externalSubtitles: stream.externalSubtitles
    });
  }

  async play(): Promise<void> { this.assertAlive(); await this.engine.play(); }
  async pause(): Promise<void> { this.assertAlive(); await this.engine.pause(); }
  async seek(seconds: number): Promise<void> { this.assertAlive(); await this.engine.seek(Math.max(0, seconds)); }
  setVolume(volume: number): void { this.assertAlive(); this.engine.setVolume(Math.max(0, Math.min(2, volume))); }
  setMuted(muted: boolean): void { this.assertAlive(); this.engine.setMuted(muted); }
  setPlaybackRate(rate: number): void { this.assertAlive(); this.engine.setPlaybackRate(rate); }
  async selectQuality(id: number): Promise<void> { this.assertAlive(); await this.engine.selectQuality(id); }
  async selectAudioTrack(id: number): Promise<void> { this.assertAlive(); await this.engine.selectAudioTrack(id); }
  async selectSubtitleTrack(id: number): Promise<void> { this.assertAlive(); await this.engine.selectSubtitleTrack(id); }
  async setSubtitlesEnabled(enabled: boolean): Promise<void> { this.assertAlive(); await this.engine.setSubtitleEnabled(enabled); }
  setSubtitleDelay(seconds: number): void { this.assertAlive(); this.engine.setSubtitleDelay(seconds); }
  async addExternalSubtitle(subtitle: ExternalSubtitleDescriptor): Promise<number> {
    this.assertAlive();
    return this.engine.loadExternalSubtitle(subtitle);
  }

  getAudioTracks(): MediaTrack[] { return this.engine.getAudioTracks(); }
  getSubtitleTracks(): MediaTrack[] { return this.engine.getSubtitleTracks(); }
  getVideoTracks(): MediaTrack[] { return this.engine.getVideoTracks(); }
  getDiagnostics(): DiagnosticsStats { return this.engine.getDiagnostics(); }
  getSnapshot(): VegaPlayerSnapshot { return { state: { ...this.state }, diagnostics: this.getDiagnostics() }; }

  async stop(): Promise<void> {
    this.assertAlive();
    ++this.sourceGeneration;
    await this.engine.unload();
    this.state = { status: "idle", currentTime: 0, duration: 0 };
  }

  async destroy(): Promise<void> {
    if (this.destroyed) return;
    this.destroyed = true;
    ++this.sourceGeneration;
    this.events = {};
    await this.engine.destroy();
  }

  private assertAlive(): void {
    if (this.destroyed) throw new Error("VegaPlayer has been destroyed");
  }
}
