# Study Mode

[![CI](https://github.com/lance-lii/spicetify-study-mode/actions/workflows/ci.yml/badge.svg)](https://github.com/lance-lii/spicetify-study-mode/actions/workflows/ci.yml)

A Pomodoro timer that lives in the Spotify desktop player bar. Focus blocks play a playlist you choose (lo-fi, instrumental, whatever actually helps you work). Breaks switch to a second playlist. When a block ends you get a chime and, if you want it, a desktop notification. Focus time, your streak, and a 7-day chart stay on your machine.

Study Mode is a [Spicetify](https://spicetify.app) extension for Spicetify CLI 2.46 or newer and Spotify 1.3.x. It does not talk to any server.

![Study Mode in the Spotify player bar](assets/preview.png)

<!-- Replace assets/preview.png with a screenshot or GIF of the timer running inside Spotify. -->

## Features

- Focus, short break, and long break blocks. Defaults are 25, 5, and 15 minutes, with a long break every 4 focus blocks.
- Plays your focus playlist during focus and your break playlist during breaks. Each playlist resumes near where it left off when Spotify allows it.
- Compact controls in the player bar: start, pause, skip, and reset, plus the time remaining. A top-bar button opens the full panel.
- Settings for durations, both playlists (pick from your library or paste a URI), auto-start, a short volume dip on playlist changes, desktop notifications, and a chime.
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

Stats and settings are stored under `study-mode:*` keys in Spicetify's local storage. Export from the panel writes a CSV or JSON file on your computer.

The streak counts consecutive local days with at least one finished focus block. If you have not finished one today, yesterday's streak still stands until the day is over.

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

The timer state machine, stats, playlist parsing, and playback decisions are plain TypeScript with no Spotify dependency. UI code is the only part that touches `Spicetify.Player`, `Platform`, `PopupModal`, `Playbar`, `Topbar`, and `LocalStorage`. The entry waits until those APIs exist, because Spotify loads them after the extension script.

```text
src/timer/       countdown state machine
src/stats/       today, streak, week, CSV and JSON
src/playback/    when to switch or resume a playlist
src/app/         wires the timer to playback, storage, and notifications
src/ui/          player-bar cluster and settings panel
src/platform/    Spicetify adapters
```

## Contributing

Open an issue or a pull request. Please run `npm test` and `npm run lint` before sending changes, and keep `dist/study-mode.js` in sync with `npm run build` (CI checks that).

To show the extension in the Marketplace, the GitHub repo needs the topic `spicetify-extensions` and a valid [`manifest.json`](manifest.json).

## License

[MIT](LICENSE) © 2026 Lance Li
