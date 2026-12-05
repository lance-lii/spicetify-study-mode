# Study Mode

[![CI](https://github.com/lance-lii/spicetify-study-mode/actions/workflows/ci.yml/badge.svg)](https://github.com/lance-lii/spicetify-study-mode/actions/workflows/ci.yml)

A Pomodoro timer that lives in the Spotify desktop app. It can sit in the player bar or float as a widget you drag anywhere in the window. Focus blocks play a playlist you choose (lo-fi, instrumental, whatever actually helps you work). Breaks switch to a second playlist. When a block ends you get a chime and, if you want it, a desktop notification. Focus time, your streak, and a 7-day chart stay on your machine. The timer can take its colors from the song that is playing.

Study Mode is a [Spicetify](https://spicetify.app) extension for Spicetify CLI 2.46 or newer and Spotify 1.3.x. It does not talk to any server.

![Study Mode in the Spotify player bar](assets/preview.png)

<!-- Replace assets/preview.png with a screenshot or GIF of the timer in Spotify, including the lyrics badge. -->

## Features

- Focus, short break, and long break blocks. Defaults are 25, 5, and 15 minutes, with a long break every 4 focus blocks.
- Plays your focus playlist during focus and your break playlist during breaks. Each playlist resumes near where it left off when Spotify allows it.
- Compact controls in the player bar: start, pause, skip, and reset, plus the time remaining. A top-bar button opens the full panel.
- Timer size: compact, normal, large, a custom scale (slider or drag the widget's resize handle), or fit-to-container. The choice is saved. A focus screen shows a large countdown, with Esc to leave and an optional document full screen.
- A floating widget replaces the old lyrics pill. Collapsed, it is a progress ring and the time remaining. Drag it anywhere in the Spotify window; it snaps to edges and corners, stays on screen when the window changes size, and remembers where you left it. Click it, or press Enter, to expand a card with the countdown, block name, progress, controls, size shortcuts, and the song background. Collapse returns to the icon. Arrow keys move it while the icon or the card's drag handle is focused. Reduced motion turns the slide off.
- **Timer placement** chooses the floating widget or the player bar. **Show floating widget** is "on the lyrics view" (the player bar shows the rest of the time) or "everywhere" (the bar stays hidden). Only one of those timers is visible. The focus screen hides both. The player-bar timer mounts inside the player bar and is never pinned over the library. Lyrics detection still covers Spotify's lyrics page and cinema view, and [Spicy Lyrics](https://github.com/Spikerko/spicy-lyrics) including cinema and fullscreen.
- Colors follow the song. Spicy Lyrics' cover-color layer is used when it is on screen; otherwise the palette comes from the album art. Text stays light or dark so it stays readable. Turn this off to keep the static theme.
- A song background on the focus screen, the settings panel, and the expanded widget. **Glass** (the default) keeps the album cover recognizable, with a light frost and translucent panels. **Blur** is the heavier wash. It crossfades when the song changes, drifts while music is playing, and holds still when playback is paused. Turn it off, or pick Still / Calm / Flow, in settings. Reduced-motion stops the drift.
- The focus screen and the expanded widget include playback controls, separate from the study timer: title, artist, cover, previous, play or pause, next, a seek bar, shuffle, repeat, like, and volume.
- **Lyrics** on the focus screen and the expanded widget shows the current song's Spotify lyrics in a large, bold layout like Spicy Lyrics. The active line is highlighted, and word timing is used when Spotify sends it. Click a line to seek. The countdown and the music controls stay on screen, with a smaller clock while lyrics are open.
- Settings for durations, both playlists (pick from your library or paste a URI), auto-start, a short volume dip on playlist changes, desktop notifications, a chime, and adaptive colors.
- Optional webcam timelapse, off by default. While a focus block is running it grabs a small frame every few seconds, then saves a video file on your computer. Nothing is uploaded.
- Stats stored in `localStorage`: today's focus time, a daily streak, and a weekly bar chart. Export CSV or JSON, or clear the history.
- The timer survives a reload. If Spotify was closed past the next block, that missed time is not counted as focus.

## Install

Install [Spicetify](https://spicetify.app/docs/getting-started) and apply it once so Spotify is ready for extensions.

### Marketplace

In the Spicetify Marketplace, search for **Study Mode** and install it. Marketplace listing requires this repository to be public and tagged [`spicetify-extensions`](https://github.com/spicetify/marketplace/wiki/Publishing-to-Marketplace).

### Manual

From a clone of this repo, with `dist/study-mode.js` already built (it is committed):

Linux and macOS:

```bash
mkdir -p ~/.config/spicetify/Extensions
cp dist/study-mode.js ~/.config/spicetify/Extensions/study-mode.js
spicetify config extensions study-mode.js
spicetify apply
```

Windows (PowerShell):

```powershell
New-Item -ItemType Directory -Force -Path "$env:APPDATA\spicetify\Extensions"
Copy-Item dist\study-mode.js "$env:APPDATA\spicetify\Extensions\study-mode.js"
spicetify config extensions study-mode.js
spicetify apply
```

`spicetify apply` restarts Spotify. To remove it later:

```bash
spicetify config extensions study-mode.js-
spicetify apply
```

## Usage

1. Open Study Mode from the gear in the player-bar cluster, or from the book icon at the right of the top bar.
2. Set a focus playlist and a break playlist. Choose one of yours, or paste `spotify:playlist:…` / an `open.spotify.com/playlist/…` link.
3. Press **Start**. The focus playlist begins (or keeps playing if it is already on). The readout shows the block and the time left.
4. Pause freezes the countdown and pauses Spotify. Start continues the same block and the same track.
5. Skip ends the block early. A skipped focus block is not added to your stats. Reset returns to an idle focus block and pauses playback if the timer was running. Reset does not delete history.
6. When a focus block finishes, Study Mode logs it, chimes, and switches to the break playlist. After the configured number of focus blocks, the next break is the long one. Then the set starts over.
7. Open lyrics (Spotify's lyrics button, or Spicy Lyrics). A small ring appears at the top-right. Drag it; it snaps to the edges and corners and does not cover lyric clicks outside its own circle. Click the ring to expand the card. **Collapse** (or Esc) returns to the icon. Close lyrics and the widget hides; the player-bar timer comes back. Set **Show floating widget** to **Everywhere** to keep the widget on every page, or **Timer placement** to **Player bar** to leave the widget off.
8. Change **Timer size** in settings, or use Compact / Normal / Large on the expanded card. Drag the handle at the bottom-right of the card (or press Left and Right while that handle is focused) to set a custom scale. Choose **Fit to container** to grow the card toward the window. The expand icon opens the focus screen. You should see the album cover behind a glass panel, not a flat color wash. Under the countdown are the study controls (Pause, Skip, Reset, Full screen, Exit). Under those are the music controls. Drag the seek bar or focus it and use Left and Right (Shift for a bigger jump). Esc, or **Exit**, leaves the focus screen. **Background style → Blur** restores the heavier wash. While the card's move handle or the collapsed ring is focused, the arrow keys nudge it. Shift makes a longer nudge.

If auto-start is off, the next block waits at full length until you press Start. The previous playlist keeps playing until you do.

A block that was actually running is still counted if it ends while Spotify is closed. Later blocks that nobody was here for are not counted, and the timer waits for you.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| Focus minutes | 25 | Length of a focus block (1–180) |
| Break minutes | 5 | Length of a short break (1–60) |
| Long break minutes | 15 | Length of a long break (1–120) |
| Focus blocks before a long break | 4 | Set to 1 for a long break after every focus block |
| Focus / break playlist | empty | `spotify:playlist:` URI. Empty means the timer runs and Spotify is left on whatever is already playing |
| Auto-start the next block | on | Start the following block (and its playlist) as soon as one ends |
| Dip the volume | off | Briefly lower the volume while the playlist changes, then restore it |
| Desktop notification | on | Ask the OS to show a notification in addition to Spotify's own bubble |
| Chime | on | Play a short tone generated in the client. No audio file is downloaded |
| Match colors to the current song | on | Tint the controls, and feed the reactive background, from the song. Off leaves the static theme |
| Song-reactive background | on | Cover and color behind the focus screen, settings panel, and expanded widget |
| Background style | Glass | Glass keeps the cover visible. Blur is the heavier wash |
| Show lyrics | off | Spotify lyrics on the focus screen and the expanded widget. The same switch as the Lyrics button |
| Background strength | 70% | Glass gets clearer as this rises. Blur lets more of the cover through the scrim (20–100) |
| Background motion | Calm | Still, Calm, or Flow. Paused playback and reduced-motion hold the picture still |
| Timer placement | Floating widget | Floating widget or the player-bar cluster. The widget hides the bar while it is on screen |
| Show floating widget | On the lyrics view | On the lyrics view, or everywhere in the Spotify window |
| Timer size | Normal | Compact, normal, large, custom, or fit. Fit scales the widget toward the window, and the bar and panel to their own containers |
| Custom scale | 100% | 70% to 240%. Drag the card handle, use the slider, or the arrow keys on that handle |
| Record a webcam timelapse | off | Capture frames only while a focus block is running. Pause closes the camera and keeps the frames. Skip and reset end the recording |
| Seconds between frames | 10 | How often a frame is taken (2–120) |
| Video frames per second | 12 | Playback speed of the saved file |
| Target length in seconds | 0 | 0 keeps every frame. A larger number shortens the video by sampling frames |
| Stamp focus time / date / block | on | Optional text burned into the video |

Stats and settings are stored under `study-mode:*` keys in Spicetify's local storage. Export from the panel writes a CSV or JSON file on your computer.

The streak counts consecutive local days with at least one finished focus block. If you have not finished one today, yesterday's streak still stands until the day is over.

## Lyrics inside Study Mode

The **Lyrics** button on the focus screen and the expanded card, and **Show lyrics** in settings, open Spotify's lyrics over the glass cover. Spicy Lyrics keeps its parsed lines inside that extension. Its API requires a key, and the terms say not to ship a secret key in an extension, so Study Mode does not call it or read its cache. The lines come from Spotify through Spicetify's Cosmos client (`color-lyrics/v2`, then `wg://lyrics/v1` if that fails). The motion matches Spicy's renderer: a left-to-right fill, a small lift and glow, neighbors that blur with distance, a spring that holds the active line, and three dots across a gap longer than about three seconds. Line-synced songs fill the whole line. Unsynced songs scroll as plain text. Lyrics stay in memory for the current track and are not written to disk.

What you get depends on the track:

- Word timing, when Spotify marks the song syllable-synced. Each syllable fills left to right, with a slight scale and glow. This is not Spicy's community syllable sync, so a song that is karaoke in Spicy can still be line-synced here.
- Line timing otherwise. The whole line fills smoothly.
- A long gap draws three dots that fill one after another.
- A background vocal, when the payload includes one, sits smaller and offset. Spotify's usual payload does not include those parts.
- Unsynced text scrolls as plain type and does not seek.
- **Instrumental**, or **No lyrics for this song**, when Spotify has nothing to show. A failed request says it couldn't load lyrics. The timer keeps running.

Click a synced line to jump the playhead. The list follows the playhead and holds still when the surface is hidden. Reduced motion scrolls without animation. Lyrics are not saved to disk.

## Lyrics view and color

The floating widget, when it is set to the lyrics view, looks for, in order:

- `#SpicyLyricsPage`, including the `Fullscreen` class Spicy uses for cinema and for real fullscreen. Document fullscreen tells those two apart.
- Spotify's full-panel lyrics view (`.Root__cinema-view` or `#lyrics-cinema`).
- A native lyrics container (`[data-testid="lyrics-container"]`, the older lyrics container class, or a lyrics line).

If none of those are on screen, the lyrics-scoped widget stays hidden and the player-bar timer shows. **Everywhere** skips that check and keeps the widget up on any page. A separate Spicy cinema window (a different document or picture-in-picture window) is not drawn into. The widget only follows lyrics that live in this Spotify window, and it only receives clicks inside its own box.

Color order when adaptive colors are on:

1. Spicy's Cover Colors layer (`--DeepColor`, `--WashColor`, `--HighContrastColor` on `.ColorBackground`).
2. Spotify's `--lyrics-color-background`, when the lyrics view sets it.
3. `Spicetify.colorExtractor` on the album, then the track. If that fails, `Spicetify.extractColorPreset` on the cover image.

Spicy's canvas, shader, and background-video frames are not sampled. When that style is on and the cover-color variables are absent, the timer uses the album art instead of the pixels in the video. If no color can be read, the static theme stays. Changes ease over about half a second on song change.

## Timelapse and the camera

The timelapse is off until you turn it on in Study Mode settings and press **Save settings**. Frames are JPEGs kept in memory (at most 720 frames or about 48 MB, scaled down to 640×360). They are not written to disk until you press **Save timelapse**, and they are never sent to a server.

The camera opens only while a focus block is running. Pause, a break, and closing the preview all stop the tracks, so the camera light should go out. A red **REC** mark shows on the player bar, the floating widget, and the focus screen while a frame is being captured. It scales with the timer. Skip and reset end that recording and build the video if there are at least two frames. **Save timelapse** does the same and downloads a `.webm` file (or `.mp4` when this Spotify build's recorder supports it).

**Test camera** opens a live preview or a specific error. It does not record.

### macOS

Spotify is a signed Chromium app. macOS will only show a camera prompt, and will only list Spotify under **System Settings → Privacy & Security → Camera**, if that Spotify build includes the camera entitlement (`com.apple.security.device.camera`). Study Mode cannot add an entitlement.

1. Open Study Mode settings and click **Test camera**.
2. If macOS asks, allow Spotify.
3. If the panel says the camera was blocked (`NotAllowedError`):
   - Open **System Settings → Privacy & Security → Camera**.
   - If **Spotify** is in the list, turn it on, quit Spotify, open it again, and click **Test camera**.
   - If **Spotify** is not in the list, this install cannot use the camera. Leave the timelapse off. The study timer still runs. Do not re-sign Spotify to force the entitlement; that breaks its signature and updates.
4. A missing camera is `NotFoundError`. A camera used by another app is `NotReadableError` ("Camera is busy"). If the panel says the camera API is unavailable, this Spotify window does not expose `getUserMedia`.

On Windows, allow desktop camera access for Spotify under **Settings → Privacy & security → Camera**. On Linux, accept the portal prompt for Spotify if one appears.

## Develop

Node.js 20 or newer.

```bash
npm install
npm test
npm run lint
npm run typecheck
npm run build
```

`npm run build` writes a single file to `dist/study-mode.js`. `npm run dev` rebuilds it when `src/` changes. Copy that file into the Extensions folder and run `spicetify apply` to try it in Spotify.

The timer state machine, stats, playlist parsing, playback decisions, palette choice, and lyrics-view choice are plain TypeScript with no Spotify dependency. UI code is the only part that touches `Spicetify.Player`, `Platform`, `PopupModal`, `Playbar`, `Topbar`, `LocalStorage`, and `colorExtractor`. The entry waits until those APIs exist, because Spotify loads them after the extension script.

```text
src/timer/       countdown state machine
src/stats/       today, streak, week, CSV and JSON
src/playback/    playlist changes, seek math, and track time
src/theme/       palette choice, contrast, and background motion
src/ui/placement.ts which timer is visible, and where the player-bar cluster mounts
src/ui/widget-geom.ts drag clamping, snapping, and the saved position
src/lyrics/      which lyrics view is open
src/layout/      timer scale, fit, and drag math
src/timelapse/   when to capture, the frame budget, overlay text, and the video plan
src/app/         wires the timer to playback, storage, and notifications
src/ui/          player-bar cluster and settings panel
src/platform/    Spicetify adapters, including color extraction
```

## Contributing

Open an issue or a pull request. Please run `npm test` and `npm run lint` before sending changes, and keep `dist/study-mode.js` in sync with `npm run build` (CI checks that).

To show the extension in the Marketplace, the GitHub repo needs the topic `spicetify-extensions` and a valid [`manifest.json`](manifest.json).

## License

[MIT](LICENSE) © 2026 Lance Li
