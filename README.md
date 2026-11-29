# React Native TV App — Vega-style playback core

This branch adds a standalone player core based on Vega Desktop's shared
`@vega/libmedia-engine`. It deliberately does **not** use Shaka Player,
hls.js, or another playback-engine fallback.

## Player module

`src/player/VegaPlayer.ts` exposes a UI-independent player API:

- HLS / M3U8, DASH / MPD, MP4 and other formats supported by the pinned Libmedia engine
- Per-stream HTTP headers and start position
- Playback, pause, seek, volume, mute and playback speed
- Audio, subtitle and quality track selection
- External subtitles and subtitle delay
- Playback state, errors, time updates and diagnostics

The app owns its existing player controls and UI; this module only owns playback.
Attach a full-size `HTMLDivElement` to the player and connect its event callbacks
to the existing controls.

```ts
import { VegaPlayer } from "./src/player";

const player = new VegaPlayer();
player.attach(document.querySelector("#player-surface")!);
player.setEvents({
  onStateChange: state => console.log(state),
  onError: error => console.error(error)
});
await player.load({
  url: "https://example.com/live.m3u8",
  format: "hls",
  headers: { Referer: "https://example.com/" }
});
await player.play();

// On component disposal:
await player.destroy();
```

## Build integration

The Libmedia engine uses WASM assets and lazy chunks. Follow the engine's
asset setup in its README: use `copyLibmediaAssets` and `libmediaChunkPlugin`
in the consuming Vite build, and exclude `@libmedia/avplayer` from Vite
dependency prebundling. WASM decoders currently load from the engine's pinned
CDN by default; pass `wasmBaseUrl` to `VegaPlayer` to host them yourself.

## DRM

This player intentionally has no Shaka integration. The current Libmedia
engine source descriptor does not expose a DRM/license configuration, so
Widevine/PlayReady/FairPlay-protected streams are **not claimed as supported**
by this player. Unencrypted streams and formats supported by Libmedia are the
scope of this implementation. Keep any Shaka-based fallback in the separate
IPTV repository, as requested.

## Dependency

The Libmedia engine is pinned to Vega's exact source commit
`727ed02d2a85fc3e0a0b78ea1c1c6f86777dc430`, not a floating branch.
It is powered by upstream libmedia (LGPL-3.0-or-later); see the engine's
third-party notices before distributing builds.


## Windows test build

Pushes to `feature/tauri-iptv-desktop` run the Windows CI workflow. A successful
run publishes a prerelease containing the NSIS `.exe` installer and MSI package.
Download the latest test build from the repository Releases page.

The Tauri Windows icon is stored at `src-tauri/icons/icon.ico`.
