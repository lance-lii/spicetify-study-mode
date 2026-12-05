# Study Mode

[![CI](https://github.com/lance-lii/spicetify-study-mode/actions/workflows/ci.yml/badge.svg)](https://github.com/lance-lii/spicetify-study-mode/actions/workflows/ci.yml)

A Pomodoro timer that lives in the Spotify desktop player bar and follows you into the lyrics view. Focus blocks play a playlist you choose (lo-fi, instrumental, whatever actually helps you work). Breaks switch to a second playlist. When a block ends you get a chime and, if you want it, a desktop notification. Focus time, your streak, and a 7-day chart stay on your machine. The timer can take its colors from the song that is playing.

Study Mode is a [Spicetify](https://spicetify.app) extension for Spicetify CLI 2.46 or newer and Spotify 1.3.x. It does not talk to any server.

![Study Mode in the Spotify player bar](assets/preview.png)

<!-- Replace assets/preview.png with a screenshot or GIF of the timer in Spotify, including the lyrics badge. -->

## Features

- Focus, short break, and long break blocks. Defaults are 25, 5, and 15 minutes, with a long break every 4 focus blocks.
- Plays your focus playlist during focus and your break playlist during breaks. Each playlist resumes near where it left off when Spotify allows it.
- Compact controls in the player bar: start, pause, skip, and reset, plus the time remaining. A top-bar button opens the full panel.
- Timer size: compact, normal, large, a custom scale (slider or drag the lyrics badge handle), or fit-to-container. The choice is saved. A focus screen shows a large countdown, with Esc to leave and an optional document full screen.
- The same badge sits on the lyrics view: Spotify's lyrics page and cinema view, and [Spicy Lyrics](https://github.com/Spikerko/spicy-lyrics) including its cinema and fullscreen layouts. While that badge is showing, the player-bar copy is hidden, so only one timer is on screen. The player-bar timer is mounted inside the player bar and is never pinned over the library.
- Colors follow the song. Spicy Lyrics' cover-color layer is used when it is on screen; otherwise the palette comes from the album art. Text stays light or dark so it stays readable. Turn this off to keep the static theme.
- A blurred, slowly drifting cover-art background on the focus screen, the settings panel, and the lyrics badge. It crossfades when the song changes, drifts while music is playing, and holds still when playback is paused. Turn it off, or pick Still / Calm / Flow, in settings. Reduced-motion stops the drift.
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
7. Open lyrics (Spotify's lyrics button, or Spicy Lyrics) and the same countdown sits over that view. Start, pause, skip, and reset work from the badge. Close the lyrics view and the badge goes away; the player-bar timer stays.
8. Change **Timer size** in settings. Drag the handle on the right of the lyrics badge (or press Left and Right while it is focused) to set a custom scale. Choose **Fit to container** to grow the timer to the lyrics view or the panel. The expand icon on the timer opens the focus screen: a large countdown using the song colors. **Full screen** asks the window to take the display. Esc, or **Exit**, leaves the focus screen.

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
| Song-reactive background | on | Blurred cover and color blobs behind the focus screen, settings panel, and lyrics badge |
| Background strength | 70% | How much of the cover shows through the scrim (20–100). Text stays on the scrim |
| Background motion | Calm | Still, Calm, or Flow. Paused playback and reduced-motion hold the picture still |
| Timer size | Normal | Compact, normal, large, custom, or fit. Fit scales the timer to the player bar, lyrics view, or settings panel |
| Custom scale | 100% | 70% to 240%. Drag the handle on the lyrics badge, use the slider, or the arrow keys on that handle |
| Record a webcam timelapse | off | Capture frames only while a focus block is running. Pause closes the camera and keeps the frames. Skip and reset end the recording |
| Seconds between frames | 10 | How often a frame is taken (2–120) |
| Video frames per second | 12 | Playback speed of the saved file |
| Target length in seconds | 0 | 0 keeps every frame. A larger number shortens the video by sampling frames |
| Stamp focus time / date / block | on | Optional text burned into the video |

Stats and settings are stored under `study-mode:*` keys in Spicetify's local storage. Export from the panel writes a CSV or JSON file on your computer.

The streak counts consecutive local days with at least one finished focus block. If you have not finished one today, yesterday's streak still stands until the day is over.

## Lyrics and color

The badge looks for, in order:

- `#SpicyLyricsPage`, including the `Fullscreen` class Spicy uses for cinema and for real fullscreen. Document fullscreen tells those two apart.
- Spotify's full-panel lyrics view (`.Root__cinema-view` or `#lyrics-cinema`).
- A native lyrics container (`[data-testid="lyrics-container"]`, the older lyrics container class, or a lyrics line).

If none of those are on screen, nothing is overlaid. A separate Spicy cinema window (a different document or picture-in-picture window) is not drawn into; the badge only follows lyrics that live in this Spotify window.

Color order when adaptive colors are on:

1. Spicy's Cover Colors layer (`--DeepColor`, `--WashColor`, `--HighContrastColor` on `.ColorBackground`).
2. Spotify's `--lyrics-color-background`, when the lyrics view sets it.
3. `Spicetify.colorExtractor` on the album, then the track. If that fails, `Spicetify.extractColorPreset` on the cover image.

Spicy's canvas, shader, and background-video frames are not sampled. When that style is on and the cover-color variables are absent, the timer uses the album art instead of the pixels in the video. If no color can be read, the static theme stays. Changes ease over about half a second on song change.

## Timelapse and the camera

The timelapse is off until you turn it on in Study Mode settings and press **Save settings**. Frames are JPEGs kept in memory (at most 720 frames or about 48 MB, scaled down to 640×360). They are not written to disk until you press **Save timelapse**, and they are never sent to a server.

The camera opens only while a focus block is running. Pause, a break, and closing the preview all stop the tracks, so the camera light should go out. A red **REC** mark shows on the player bar, the lyrics badge, and the focus screen while a frame is being captured. It scales with the timer. Skip and reset end that recording and build the video if there are at least two frames. **Save timelapse** does the same and downloads a `.webm` file (or `.mp4` when this Spotify build's recorder supports it).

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
src/playback/    when to switch or resume a playlist
src/theme/       palette choice, contrast, and background motion
src/ui/placement.ts which timer is visible, and where the player-bar cluster mounts
src/lyrics/      which lyrics view is open, and the badge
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
