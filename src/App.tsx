import { useEffect, useRef, useState } from "react";
import { VegaPlayer } from "./player";
import type { MediaTrack } from "@vega/libmedia-engine/core/media";
import type { PlaybackError, PlaybackState, VideoQuality } from "@vega/libmedia-engine/core/playback-state";

const detectFormat = (url: string): string | undefined => {
  const path = url.split("?")[0].toLowerCase();
  if (path.endsWith(".m3u8") || path.endsWith(".m3u")) return "hls";
  if (path.endsWith(".mpd")) return "mpd";
  if (path.endsWith(".mp4") || path.endsWith(".m4v") || path.endsWith(".mov")) return "mp4";
  if (path.endsWith(".mkv")) return "mkv";
  if (path.endsWith(".ts")) return "mpegts";
  return undefined;
};

export default function App() {
  const surface = useRef<HTMLDivElement>(null);
  const player = useRef<VegaPlayer | null>(null);
  const [url, setUrl] = useState("");
  const [headers, setHeaders] = useState("");
  const [state, setState] = useState<Partial<PlaybackState>>({ status: "idle" });
  const [error, setError] = useState<PlaybackError | null>(null);
  const [tracks, setTracks] = useState<{ audio: MediaTrack[]; subtitle: MediaTrack[]; video: MediaTrack[] }>({ audio: [], subtitle: [], video: [] });
  const [qualities, setQualities] = useState<VideoQuality[]>([]);
  const [volume, setVolume] = useState(1);
  const [log, setLog] = useState<string[]>([]);

  const addLog = (message: string) => setLog(old => [`${new Date().toLocaleTimeString()}  ${message}`, ...old].slice(0, 80));

  useEffect(() => {
    if (!surface.current) return;
    const instance = new VegaPlayer();
    player.current = instance;
    instance.attach(surface.current);
    instance.setEvents({
      onStateChange: next => setState(old => ({ ...old, ...next })),
      onError: err => { setError(err); addLog(`ERROR: ${err.category} — ${err.message}`); },
      onTracksChange: setTracks,
      onQualitiesChange: setQualities
    });
    addLog("Vega Libmedia engine attached");
    return () => {
      player.current = null;
      void instance.destroy();
    };
  }, []);

  const load = async () => {
    if (!player.current || !url.trim()) return;
    setError(null);
    try {
      const parsedHeaders = headers.trim() ? JSON.parse(headers) as Record<string, string> : undefined;
      addLog(`Loading ${url.trim()}`);
      await player.current.load({ url: url.trim(), format: detectFormat(url.trim()), headers: parsedHeaders, title: url.trim() });
      addLog("Source loaded");
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError({ category: "UNKNOWN_ERROR", message, recoverable: false, timestamp: Date.now() });
      addLog(`LOAD FAILED: ${message}`);
    }
  };

  const act = async (name: string, fn: () => Promise<void> | void) => {
    try { await fn(); addLog(name); }
    catch (e) { const message = e instanceof Error ? e.message : String(e); addLog(`${name} failed: ${message}`); }
  };

  const current = state.currentTime ?? 0;
  const duration = state.duration ?? 0;
  const time = (n: number) => new Date(Math.max(0, n) * 1000).toISOString().slice(11, 19);

  return <main className="app">
    <header><div><span className="eyebrow">LIBMEDIA ENGINE</span><h1>Vega Player</h1></div><span className={`status ${state.status ?? "idle"}`}>{state.status ?? "idle"}</span></header>
    <section className="source panel">
      <label>Stream URL<input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/live.m3u8" /></label>
      <label>Request headers <span className="hint">JSON · optional</span><textarea value={headers} onChange={e => setHeaders(e.target.value)} placeholder={'{ "Referer": "https://example.com/" }'} rows={2} /></label>
      <button className="primary" onClick={() => void load()}>Load stream</button>
    </section>
    <section className="screen panel"><div className="video" ref={surface}><div className="video-hint">Player output appears here</div></div>
      <div className="timeline"><span>{time(current)}</span><input aria-label="Seek" type="range" min={0} max={Math.max(duration, 1)} step={1} value={Math.min(current, duration || current)} onChange={e => void act("Seek", () => player.current?.seek(Number(e.target.value)))} /><span>{time(duration)}</span></div>
      <div className="controls">
        <button onClick={() => void act("Play", () => player.current?.play())}>Play</button>
        <button onClick={() => void act("Pause", () => player.current?.pause())}>Pause</button>
        <button onClick={() => void act("Stop", () => player.current?.stop())}>Stop</button>
        <label className="volume">Volume <input type="range" min={0} max={2} step={0.05} value={volume} onChange={e => { const v=Number(e.target.value); setVolume(v); player.current?.setVolume(v); }} /> {Math.round(volume*100)}%</label>
      </div>
    </section>
    <section className="details">
      <div className="panel"><h2>Playback tracks</h2>
        <label>Quality<select defaultValue="" onChange={e => void act("Quality changed", () => player.current?.selectQuality(Number(e.target.value)))}><option value="">Auto</option>{qualities.map(q => <option key={q.id} value={q.id}>{q.label || `${q.width}×${q.height}`}</option>)}</select></label>
        <label>Audio<select defaultValue="" onChange={e => void act("Audio track changed", () => player.current?.selectAudioTrack(Number(e.target.value)))}><option value="">Default</option>{tracks.audio.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Subtitles<select defaultValue="-1" onChange={e => void act("Subtitle selection changed", () => Number(e.target.value) < 0 ? player.current?.setSubtitlesEnabled(false) : player.current?.selectSubtitleTrack(Number(e.target.value)))}><option value="-1">Off</option>{tracks.subtitle.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label>Speed<select defaultValue="1" onChange={e => player.current?.setPlaybackRate(Number(e.target.value))}>{[0.5,0.75,1,1.25,1.5,2].map(n => <option key={n} value={n}>{n}×</option>)}</select></label>
      </div>
      <div className="panel"><h2>Diagnostics</h2><div className="stats"><span>Engine<b>Libmedia</b></span><span>Status<b>{state.status ?? "idle"}</b></span><span>Decoder<b>{state.diagnostics?.decoderPath ?? "—"}</b></span><span>Resolution<b>{state.diagnostics?.resolution ?? "—"}</b></span><span>Video codec<b>{state.diagnostics?.videoCodec ?? "—"}</b></span><span>Audio codec<b>{state.diagnostics?.audioCodec ?? "—"}</b></span></div>{error && <p className="error">{error.category}: {error.message}</p>}</div>
    </section>
    <section className="panel log"><div className="log-head"><h2>Player log</h2><button onClick={() => setLog([])}>Clear</button></div>{log.length ? log.map((line,i)=><div key={i}>{line}</div>) : <p className="hint">Load a stream to see playback events and errors.</p>}</section>
    <footer>Vega Libmedia playback core · no Shaka fallback · protected DRM streams are not supported by this build.</footer>
  </main>;
}
