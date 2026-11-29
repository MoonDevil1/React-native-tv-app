import type { ExternalSubtitleDescriptor, MediaTrack } from "@vega/libmedia-engine/core/media";
import type { PlaybackError, PlaybackState, DiagnosticsStats, VideoQuality } from "@vega/libmedia-engine/core/playback-state";

export type VegaStreamFormat = "hls" | "mpd" | "mp4" | "mkv" | "webm" | "ts" | string;

export interface VegaStream {
  url: string;
  title?: string;
  format?: VegaStreamFormat;
  headers?: Record<string, string>;
  startPosition?: number;
  externalSubtitles?: ExternalSubtitleDescriptor[];
}

export interface VegaPlayerEvents {
  onStateChange?: (state: Partial<PlaybackState>) => void;
  onError?: (error: PlaybackError) => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onTracksChange?: (tracks: { audio: MediaTrack[]; subtitle: MediaTrack[]; video: MediaTrack[] }) => void;
  onQualitiesChange?: (qualities: VideoQuality[]) => void;
}

export interface VegaPlayerSnapshot {
  state: Partial<PlaybackState>;
  diagnostics: DiagnosticsStats | null;
}
