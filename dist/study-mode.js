/* Study Mode — Pomodoro study timer for Spotify. MIT License. */
"use strict";
(() => {
  // src/playback/plan.ts
  function planPlayback(input) {
    const target = input.phase === "focus" ? input.focusUri : input.breakUri;
    const managed = new Set([input.focusUri, input.breakUri].filter((uri) => uri.length > 0));
    let bookmark = null;
    const { contextUri, trackUri, positionMs } = input.snapshot;
    if (contextUri && trackUri && managed.has(contextUri)) {
      bookmark = {
        playlistUri: contextUri,
        bookmark: {
          trackUri,
          positionMs: Math.max(0, Math.round(positionMs))
        }
      };
    }
    if (!target) {
      return { missingPlaylist: true, bookmark, play: null };
    }
    if (contextUri === target) {
      return { missingPlaylist: false, bookmark, play: null };
    }
    const saved = input.bookmarks[target];
    return {
      missingPlaylist: false,
      bookmark,
      play: {
        playlistUri: target,
        resume: saved?.trackUri ? saved : null
      }
    };
  }
  function dippedVolume(current, ratio) {
    if (!Number.isFinite(current) || current <= 0) return 0;
    const safeRatio = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 1;
    return Math.min(1, Math.max(0, current * safeRatio));
  }

  // src/stats/stats.ts
  function dayKey(epochMs, timeZone) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(epochMs));
  }
  function addDays(day, delta) {
    const [year, month, date] = day.split("-").map((part) => Number(part));
    const utc = new Date(Date.UTC(year, month - 1, date + delta));
    return utc.toISOString().slice(0, 10);
  }
  function weekdayLabel(day) {
    const [year, month, date] = day.split("-").map((part) => Number(part));
    return new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(
      new Date(Date.UTC(year, month - 1, date))
    );
  }
  function todayFocusMs(sessions, now, timeZone) {
    const today = dayKey(now, timeZone);
    return sessions.reduce((total, session) => {
      return dayKey(session.endedAt, timeZone) === today ? total + session.durationMs : total;
    }, 0);
  }
  function focusStreak(sessions, now, timeZone) {
    const days = new Set(sessions.map((session) => dayKey(session.endedAt, timeZone)));
    let cursor = dayKey(now, timeZone);
    if (!days.has(cursor)) cursor = addDays(cursor, -1);
    let streak = 0;
    while (days.has(cursor) && streak < 3660) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }
  function weeklyFocus(sessions, now, timeZone) {
    const end = dayKey(now, timeZone);
    const start3 = addDays(end, -6);
    const dates = Array.from({ length: 7 }, (_, index) => addDays(start3, index));
    const totals = new Map(dates.map((date) => [date, 0]));
    for (const session of sessions) {
      const date = dayKey(session.endedAt, timeZone);
      if (totals.has(date)) totals.set(date, (totals.get(date) ?? 0) + session.durationMs);
    }
    return dates.map((date) => ({
      date,
      label: weekdayLabel(date),
      focusMs: totals.get(date) ?? 0
    }));
  }
  function formatDuration(ms) {
    const minutes = Math.max(0, Math.round(ms / 6e4));
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
  }
  function sessionsToCsv(sessions) {
    const lines = [
      "id,startedAt,endedAt,durationMs,durationMinutes",
      ...sessions.map(
        (session) => [
          csvEscape(session.id),
          new Date(session.startedAt).toISOString(),
          new Date(session.endedAt).toISOString(),
          String(session.durationMs),
          (session.durationMs / 6e4).toFixed(2)
        ].join(",")
      )
    ];
    return `${lines.join("\n")}
`;
  }
  function sessionsToJson(sessions) {
    return `${JSON.stringify(sessions, null, 2)}
`;
  }
  function csvEscape(value) {
    if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
    return value;
  }

  // src/layout/size.ts
  var TIMER_SIZE_MODES = ["compact", "normal", "large", "custom", "fit"];
  var TIMER_SCALE_MIN = 0.7;
  var TIMER_SCALE_MAX = 2.4;
  var PRESET_SCALE = {
    compact: 0.85,
    normal: 1,
    large: 1.45
  };
  var TIMER_NATURAL_SIZE = {
    cluster: { width: 220, height: 32 },
    badge: { width: 240, height: 40 },
    panel: { width: 280, height: 96 }
  };
  function parseTimerSizeMode(value) {
    if (typeof value === "string" && TIMER_SIZE_MODES.includes(value)) {
      return value;
    }
    return "normal";
  }
  function clampTimerScale(value) {
    if (!Number.isFinite(value)) return 1;
    const rounded = Math.round(value * 100) / 100;
    return Math.min(TIMER_SCALE_MAX, Math.max(TIMER_SCALE_MIN, rounded));
  }
  function fitTimerScale(input) {
    const padding = input.padding ?? 32;
    if (input.naturalWidth <= 0 || input.naturalHeight <= 0) return 1;
    const availableWidth = input.containerWidth - padding * 2;
    const availableHeight = input.containerHeight - padding * 2;
    if (availableWidth <= 0 || availableHeight <= 0) return TIMER_SCALE_MIN;
    return clampTimerScale(Math.min(availableWidth / input.naturalWidth, availableHeight / input.naturalHeight));
  }
  function scaleFromDrag(input) {
    const pxPerStep = input.pxPerStep ?? 140;
    if (!Number.isFinite(input.deltaX) || pxPerStep === 0) return clampTimerScale(input.startScale);
    return clampTimerScale(input.startScale + input.deltaX / pxPerStep);
  }
  function resolveTimerScale(input) {
    if (input.mode === "fit") {
      return fitTimerScale({
        containerWidth: input.containerWidth ?? 0,
        containerHeight: input.containerHeight ?? 0,
        naturalWidth: input.naturalWidth,
        naturalHeight: input.naturalHeight
      });
    }
    if (input.mode === "custom") return clampTimerScale(input.customScale);
    return PRESET_SCALE[input.mode];
  }

  // src/playlists/uri.ts
  var PLAYLIST_ID = "[A-Za-z0-9]{16,32}";
  function normalizePlaylistUri(input) {
    const trimmed = input.trim();
    if (!trimmed) return "";
    const uri = trimmed.match(new RegExp(`^spotify:(?:user:[^:]+:)?playlist:(${PLAYLIST_ID})$`));
    if (uri?.[1]) return `spotify:playlist:${uri[1]}`;
    const url = trimmed.match(
      new RegExp(`^https?://open\\.spotify\\.com/(?:embed/)?playlist/(${PLAYLIST_ID})(?:[/?#].*)?$`)
    );
    if (url?.[1]) return `spotify:playlist:${url[1]}`;
    return null;
  }

  // src/settings/settings.ts
  var DEFAULT_SETTINGS = {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
    autoStartNext: true,
    focusPlaylistUri: "",
    breakPlaylistUri: "",
    volumeDipEnabled: false,
    volumeDipRatio: 0.4,
    volumeDipHoldMs: 1200,
    desktopNotifications: true,
    chime: true,
    adaptiveColors: true,
    timerSizeMode: "normal",
    timerScale: 1
  };
  function sanitizeSettings(input) {
    const source = input && typeof input === "object" ? input : {};
    return {
      focusMinutes: readNumber(source.focusMinutes, DEFAULT_SETTINGS.focusMinutes, 1, 180),
      shortBreakMinutes: readNumber(source.shortBreakMinutes, DEFAULT_SETTINGS.shortBreakMinutes, 1, 60),
      longBreakMinutes: readNumber(source.longBreakMinutes, DEFAULT_SETTINGS.longBreakMinutes, 1, 120),
      cyclesBeforeLongBreak: readNumber(
        source.cyclesBeforeLongBreak,
        DEFAULT_SETTINGS.cyclesBeforeLongBreak,
        1,
        12
      ),
      autoStartNext: readBoolean(source.autoStartNext, DEFAULT_SETTINGS.autoStartNext),
      focusPlaylistUri: readPlaylist(source.focusPlaylistUri),
      breakPlaylistUri: readPlaylist(source.breakPlaylistUri),
      volumeDipEnabled: readBoolean(source.volumeDipEnabled, DEFAULT_SETTINGS.volumeDipEnabled),
      volumeDipRatio: readRatio(source.volumeDipRatio, DEFAULT_SETTINGS.volumeDipRatio),
      volumeDipHoldMs: readNumber(source.volumeDipHoldMs, DEFAULT_SETTINGS.volumeDipHoldMs, 200, 5e3),
      desktopNotifications: readBoolean(source.desktopNotifications, DEFAULT_SETTINGS.desktopNotifications),
      chime: readBoolean(source.chime, DEFAULT_SETTINGS.chime),
      adaptiveColors: readBoolean(source.adaptiveColors, DEFAULT_SETTINGS.adaptiveColors),
      timerSizeMode: parseTimerSizeMode(source.timerSizeMode),
      timerScale: clampTimerScale(
        typeof source.timerScale === "number" ? source.timerScale : typeof source.timerScale === "string" ? Number(source.timerScale) : DEFAULT_SETTINGS.timerScale
      )
    };
  }
  function toTimerConfig(settings) {
    return {
      focusMs: settings.focusMinutes * 6e4,
      shortBreakMs: settings.shortBreakMinutes * 6e4,
      longBreakMs: settings.longBreakMinutes * 6e4,
      cyclesBeforeLongBreak: settings.cyclesBeforeLongBreak,
      autoStartNext: settings.autoStartNext
    };
  }
  function readNumber(value, fallback, min, max) {
    const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
    if (!Number.isFinite(numeric)) return fallback;
    return Math.min(max, Math.max(min, Math.round(numeric)));
  }
  function readRatio(value, fallback) {
    const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
    if (!Number.isFinite(numeric)) return fallback;
    const rounded = Math.round(numeric * 100) / 100;
    return Math.min(0.9, Math.max(0.05, rounded));
  }
  function readBoolean(value, fallback) {
    if (typeof value === "boolean") return value;
    return fallback;
  }
  function readPlaylist(value) {
    if (typeof value !== "string") return "";
    return normalizePlaylistUri(value) ?? "";
  }

  // src/timer/machine.ts
  var MIN_BLOCK_MS = 1e3;
  function durationOf(phase, config) {
    const raw = phase === "focus" ? config.focusMs : phase === "shortBreak" ? config.shortBreakMs : config.longBreakMs;
    if (!Number.isFinite(raw) || raw < MIN_BLOCK_MS) return MIN_BLOCK_MS;
    return Math.round(raw);
  }
  function initialState(config) {
    const durationMs = durationOf("focus", config);
    return {
      phase: "focus",
      status: "idle",
      durationMs,
      remainingMs: durationMs,
      runningSince: null,
      completedInCycle: 0,
      blockStartedAt: null
    };
  }
  function remainingMs(state, now) {
    if (state.status === "running" && state.runningSince != null) {
      return Math.max(0, state.remainingMs - (now - state.runningSince));
    }
    return Math.max(0, state.remainingMs);
  }
  function start(state, _config, now) {
    if (state.status === "running") return state;
    if (state.status === "paused") {
      return { ...state, status: "running", runningSince: now };
    }
    return {
      ...state,
      status: "running",
      remainingMs: state.durationMs,
      runningSince: now,
      blockStartedAt: now
    };
  }
  function pause(state, now) {
    if (state.status !== "running" || state.runningSince == null) return state;
    const elapsed = Math.max(0, now - state.runningSince);
    return {
      ...state,
      status: "paused",
      remainingMs: Math.max(0, state.remainingMs - elapsed),
      runningSince: null
    };
  }
  function skip(state, config, now) {
    if (state.status === "idle") return state;
    return armNext(state, config, now, false);
  }
  function reset(config) {
    return initialState(config);
  }
  function withConfig(state, config) {
    if (state.status === "idle") {
      const durationMs = durationOf("focus", config);
      return { ...initialState(config), durationMs, remainingMs: durationMs };
    }
    if (state.status === "waiting") {
      const durationMs = durationOf(state.phase, config);
      return { ...state, durationMs, remainingMs: durationMs };
    }
    return state;
  }
  function tick(state, config, now) {
    if (state.status !== "running" || state.runningSince == null) {
      return { state, completed: [], held: false };
    }
    const end = state.runningSince + state.remainingMs;
    if (now < end) return { state, completed: [], held: false };
    const completed = {
      phase: state.phase,
      startedAt: state.blockStartedAt ?? end - state.durationMs,
      endedAt: end,
      durationMs: state.durationMs
    };
    let next = armNext(state, config, end, state.phase === "focus");
    let held = false;
    if (next.status === "running" && next.runningSince != null) {
      const nextEnd = next.runningSince + next.remainingMs;
      if (now >= nextEnd) {
        held = true;
        next = {
          ...next,
          status: "waiting",
          runningSince: null,
          blockStartedAt: null,
          remainingMs: next.durationMs
        };
      }
    }
    return { state: next, completed: [completed], held };
  }
  function armNext(state, config, at, countFocus) {
    const next = nextPhase(state, config, countFocus);
    const durationMs = durationOf(next.phase, config);
    if (config.autoStartNext) {
      return {
        phase: next.phase,
        status: "running",
        durationMs,
        remainingMs: durationMs,
        runningSince: at,
        completedInCycle: next.completedInCycle,
        blockStartedAt: at
      };
    }
    return {
      phase: next.phase,
      status: "waiting",
      durationMs,
      remainingMs: durationMs,
      runningSince: null,
      completedInCycle: next.completedInCycle,
      blockStartedAt: null
    };
  }
  function nextPhase(state, config, countFocus) {
    if (state.phase !== "focus") {
      return { phase: "focus", completedInCycle: state.completedInCycle };
    }
    if (!countFocus) {
      return { phase: "shortBreak", completedInCycle: state.completedInCycle };
    }
    const done = state.completedInCycle + 1;
    const threshold = Math.max(1, Math.round(config.cyclesBeforeLongBreak) || 1);
    if (done >= threshold) {
      return { phase: "longBreak", completedInCycle: 0 };
    }
    return { phase: "shortBreak", completedInCycle: done };
  }

  // src/storage/persistence.ts
  var STORAGE_KEYS = {
    settings: "study-mode:settings",
    sessions: "study-mode:sessions",
    timer: "study-mode:timer",
    bookmarks: "study-mode:bookmarks"
  };
  var MAX_SESSIONS = 2e3;
  function loadSettings(store) {
    return sanitizeSettings(readJson(store, STORAGE_KEYS.settings));
  }
  function saveSettings(store, settings) {
    store.set(STORAGE_KEYS.settings, JSON.stringify(settings));
  }
  function loadSessions(store) {
    const parsed = readJson(store, STORAGE_KEYS.sessions);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSession).slice(-MAX_SESSIONS);
  }
  function saveSessions(store, sessions) {
    store.set(STORAGE_KEYS.sessions, JSON.stringify(sessions.slice(-MAX_SESSIONS)));
  }
  function loadTimer(store, config) {
    return parseTimerState(readJson(store, STORAGE_KEYS.timer), config);
  }
  function saveTimer(store, state) {
    store.set(STORAGE_KEYS.timer, JSON.stringify(state));
  }
  function loadBookmarks(store) {
    const parsed = readJson(store, STORAGE_KEYS.bookmarks);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const bookmarks = {};
    for (const [uri, value] of Object.entries(parsed)) {
      if (!value || typeof value !== "object") continue;
      const record = value;
      if (typeof record.trackUri !== "string" || !record.trackUri) continue;
      if (typeof record.positionMs !== "number" || !Number.isFinite(record.positionMs)) continue;
      bookmarks[uri] = { trackUri: record.trackUri, positionMs: Math.max(0, Math.round(record.positionMs)) };
    }
    return bookmarks;
  }
  function saveBookmarks(store, bookmarks) {
    store.set(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
  }
  function parseTimerState(raw, config) {
    const fallback = initialState(config);
    if (!raw || typeof raw !== "object") return fallback;
    const value = raw;
    const phase = value.phase === "focus" || value.phase === "shortBreak" || value.phase === "longBreak" ? value.phase : null;
    const status = value.status === "idle" || value.status === "running" || value.status === "paused" || value.status === "waiting" ? value.status : null;
    if (!phase || !status) return fallback;
    const durationMs = finite(value.durationMs);
    const remainingMs2 = finite(value.remainingMs);
    const completedInCycle = finite(value.completedInCycle);
    if (durationMs == null || remainingMs2 == null || completedInCycle == null) return fallback;
    if (durationMs < 1e3 || remainingMs2 < 0 || completedInCycle < 0) return fallback;
    const runningSince = value.runningSince == null ? null : finite(value.runningSince);
    const blockStartedAt = value.blockStartedAt == null ? null : finite(value.blockStartedAt);
    if (status === "running" && runningSince == null) return fallback;
    return {
      phase,
      status,
      durationMs: Math.round(durationMs),
      remainingMs: Math.round(remainingMs2),
      runningSince: status === "running" ? runningSince : null,
      completedInCycle: Math.round(completedInCycle),
      blockStartedAt
    };
  }
  function configFromStore(store) {
    const settings = loadSettings(store);
    return { settings, config: toTimerConfig(settings) };
  }
  function readJson(store, key) {
    const raw = store.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  function isSession(value) {
    if (!value || typeof value !== "object") return false;
    const session = value;
    return typeof session.id === "string" && typeof session.startedAt === "number" && typeof session.endedAt === "number" && typeof session.durationMs === "number" && Number.isFinite(session.startedAt) && Number.isFinite(session.endedAt) && Number.isFinite(session.durationMs) && session.durationMs >= 0;
  }
  function finite(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  // src/timer/messages.ts
  function phaseName(phase) {
    if (phase === "focus") return "Focus";
    if (phase === "shortBreak") return "Break";
    return "Long break";
  }
  function transitionCopy(input) {
    if (input.reason === "skip") {
      return {
        title: "Skipped",
        body: input.next.status === "running" ? starting(input.next.phase) : ready(input.next.phase)
      };
    }
    const done = input.completed[0];
    const title = done ? `${phaseName(done.phase)} done` : "Study Mode";
    if (input.held) {
      return {
        title,
        body: "The next block already passed, so nothing else was counted. Press start when you want to continue."
      };
    }
    return {
      title,
      body: input.next.status === "running" ? starting(input.next.phase) : ready(input.next.phase)
    };
  }
  function starting(phase) {
    if (phase === "focus") return "Starting focus.";
    if (phase === "shortBreak") return "Starting break.";
    return "Starting long break.";
  }
  function ready(phase) {
    if (phase === "focus") return "Focus is ready. Press start.";
    if (phase === "shortBreak") return "Break is ready. Press start.";
    return "Long break is ready. Press start.";
  }

  // src/timer/view.ts
  function formatClock(ms) {
    const totalSeconds = Math.ceil(Math.max(0, ms) / 1e3);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds % 3600 / 60);
    const seconds = totalSeconds % 60;
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    if (hours > 0) return `${hours}:${mm}:${ss}`;
    return `${mm}:${ss}`;
  }
  function toTimerView(state, now) {
    const timeLabel = formatClock(remainingMs(state, now));
    const phaseLabel = phaseName(state.phase);
    const primaryAction = state.status === "running" ? "pause" : "start";
    const primaryLabel = primaryAction === "pause" ? "Pause" : "Start";
    let tooltip = `${phaseLabel} ${timeLabel}`;
    if (state.status === "paused") tooltip = `${phaseLabel} paused at ${timeLabel}`;
    if (state.status === "waiting") tooltip = `${phaseLabel} ready, ${timeLabel}`;
    if (state.status === "idle") tooltip = `Start focus, ${timeLabel}`;
    return {
      phase: state.phase,
      phaseLabel,
      timeLabel,
      status: state.status,
      primaryAction,
      primaryLabel,
      tooltip
    };
  }

  // src/app/controller.ts
  var BOOKMARK_MOVE_MS = 5e3;
  function createController(deps) {
    const timeZone = deps.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    let { settings, config } = configFromStore(deps.store);
    let sessions = loadSessions(deps.store);
    let bookmarks = loadBookmarks(deps.store);
    let state = loadTimer(deps.store, config);
    let chain = Promise.resolve();
    let dipToken = 0;
    const startup = tick(state, config, deps.now());
    if (startup.completed.length > 0 || startup.state !== state) {
      state = startup.state;
      appendCompleted(startup.completed);
      persistTimer();
      if (startup.completed.length > 0) announce(startup.completed, state, startup.held, "tick");
      if (state.status === "running") enqueue(() => applyPlayback(state.phase));
    } else if (state.status === "running") {
      enqueue(() => applyPlayback(state.phase));
    }
    function enqueue(task) {
      chain = chain.then(task).catch((error) => {
        console.error("[study-mode]", error);
      });
    }
    function persistTimer() {
      saveTimer(deps.store, state);
    }
    function appendCompleted(completed) {
      let changed = false;
      for (const block of completed) {
        if (block.phase !== "focus") continue;
        sessions.push({
          id: `focus-${block.endedAt}-${block.durationMs}`,
          startedAt: block.startedAt,
          endedAt: block.endedAt,
          durationMs: block.durationMs
        });
        changed = true;
      }
      if (!changed) return;
      if (sessions.length > MAX_SESSIONS) sessions = sessions.slice(-MAX_SESSIONS);
      saveSessions(deps.store, sessions);
    }
    function announce(completed, next, held, reason) {
      const copy = transitionCopy({ completed, next, held, reason });
      deps.notifier.notify(copy.title, copy.body, settings.desktopNotifications);
      if (settings.chime) deps.notifier.chime();
    }
    async function applyPlayback(phase) {
      const plan = planPlayback({
        phase,
        focusUri: settings.focusPlaylistUri,
        breakUri: settings.breakPlaylistUri,
        snapshot: deps.playback.getSnapshot(),
        bookmarks
      });
      if (plan.bookmark) remember(plan.bookmark.playlistUri, plan.bookmark.bookmark);
      if (plan.missingPlaylist) {
        deps.notifier.notify(
          "Study Mode",
          phase === "focus" ? "Pick a focus playlist in Study Mode settings." : "Pick a break playlist in Study Mode settings.",
          false
        );
        deps.playback.resume();
        return;
      }
      if (!plan.play) {
        deps.playback.resume();
        return;
      }
      const token = ++dipToken;
      const currentVolume = deps.playback.getSnapshot().volume;
      if (settings.volumeDipEnabled) {
        deps.playback.setVolume(dippedVolume(currentVolume, settings.volumeDipRatio));
      }
      try {
        await deps.playback.playContext(plan.play.playlistUri, plan.play.resume);
      } catch (error) {
        console.error("[study-mode] playlist switch failed", error);
        deps.notifier.notify("Study Mode", "Couldn't switch playlists. The timer is still running.", false);
      } finally {
        if (settings.volumeDipEnabled) {
          await deps.delay(settings.volumeDipHoldMs);
          if (token === dipToken) deps.playback.setVolume(currentVolume);
        }
      }
    }
    function remember(playlistUri, bookmark) {
      const previous = bookmarks[playlistUri];
      if (previous && previous.trackUri === bookmark.trackUri && Math.abs(previous.positionMs - bookmark.positionMs) < BOOKMARK_MOVE_MS) {
        return;
      }
      bookmarks = { ...bookmarks, [playlistUri]: bookmark };
      saveBookmarks(deps.store, bookmarks);
    }
    function finishIfDue() {
      const result = tick(state, config, deps.now());
      if (result.completed.length === 0) return false;
      state = result.state;
      appendCompleted(result.completed);
      persistTimer();
      announce(result.completed, state, result.held, "tick");
      if (state.status === "running") enqueue(() => applyPlayback(state.phase));
      return true;
    }
    return {
      start() {
        if (finishIfDue()) return;
        if (state.status === "running") return;
        state = start(state, config, deps.now());
        persistTimer();
        enqueue(() => applyPlayback(state.phase));
      },
      pause() {
        if (finishIfDue()) return;
        if (state.status !== "running") return;
        state = pause(state, deps.now());
        persistTimer();
        enqueue(async () => {
          deps.playback.pause();
        });
      },
      toggle() {
        if (state.status === "running") this.pause();
        else this.start();
      },
      skip() {
        if (state.status === "idle") return;
        const next = skip(state, config, deps.now());
        if (next === state) return;
        state = next;
        persistTimer();
        announce([], state, false, "skip");
        if (state.status === "running") enqueue(() => applyPlayback(state.phase));
      },
      reset() {
        const wasRunning = state.status === "running";
        state = reset(config);
        persistTimer();
        if (wasRunning) {
          enqueue(async () => {
            deps.playback.pause();
          });
        }
      },
      tick() {
        finishIfDue();
      },
      updateSettings(input) {
        settings = sanitizeSettings({ ...settings, ...input && typeof input === "object" ? input : {} });
        config = toTimerConfig(settings);
        state = withConfig(state, config);
        saveSettings(deps.store, settings);
        persistTimer();
        if (state.status === "running" || state.status === "paused") {
          enqueue(() => applyPlayback(state.phase));
        }
        return settings;
      },
      clearSessions() {
        sessions = [];
        saveSessions(deps.store, sessions);
      },
      captureBookmark() {
        const snapshot = deps.playback.getSnapshot();
        if (!snapshot.contextUri || !snapshot.trackUri) return;
        const managed = snapshot.contextUri === settings.focusPlaylistUri || snapshot.contextUri === settings.breakPlaylistUri;
        if (!managed) return;
        remember(snapshot.contextUri, {
          trackUri: snapshot.trackUri,
          positionMs: Math.max(0, Math.round(snapshot.positionMs))
        });
      },
      getState: () => state,
      getSettings: () => settings,
      getSessions: () => sessions.slice(),
      view() {
        const now = deps.now();
        return {
          timer: toTimerView(state, now),
          todayMs: todayFocusMs(sessions, now, timeZone),
          todayLabel: formatDuration(todayFocusMs(sessions, now, timeZone)),
          streak: focusStreak(sessions, now, timeZone),
          week: weeklyFocus(sessions, now, timeZone),
          settings,
          sessionCount: sessions.length
        };
      },
      exportCsv: () => sessionsToCsv(sessions),
      exportJson: () => sessionsToJson(sessions),
      settle: () => chain
    };
  }

  // src/playlists/flatten.ts
  function flattenPlaylists(root) {
    const playlists = [];
    const seen = /* @__PURE__ */ new Set();
    const visit = (node) => {
      if (Array.isArray(node)) {
        for (const child of node) visit(child);
        return;
      }
      if (!node || typeof node !== "object") return;
      const record = node;
      if (isPlaylist(record)) {
        const uri = canonicalUri(record.uri);
        const name = playlistName(record);
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          playlists.push({ uri, name });
        }
        return;
      }
      if (Array.isArray(record.items)) {
        for (const child of record.items) visit(child);
      }
    };
    visit(root);
    return playlists;
  }
  function isPlaylist(record) {
    const type = typeof record.type === "string" ? record.type : "";
    if (type === "folder" || type === "playlist-folder") return false;
    if (type === "playlist" || type === "playlist-v2") return true;
    return typeof record.uri === "string" && record.uri.includes(":playlist:");
  }
  function canonicalUri(value) {
    if (typeof value !== "string") return null;
    const normalized = normalizePlaylistUri(value);
    if (!normalized) return null;
    return normalized;
  }
  function playlistName(record) {
    if (typeof record.name === "string" && record.name.trim()) return record.name.trim();
    if (typeof record.title === "string" && record.title.trim()) return record.title.trim();
    const metadata = record.metadata;
    if (metadata && typeof metadata === "object") {
      const title = metadata.title;
      if (typeof title === "string" && title.trim()) return title.trim();
    }
    return "Playlist";
  }

  // src/platform/playlists.ts
  async function fetchUserPlaylists() {
    const getContents = Spicetify?.Platform?.RootlistAPI?.getContents;
    if (!getContents) return [];
    try {
      const root = await getContents();
      return flattenPlaylists(root);
    } catch (error) {
      console.error("[study-mode] could not list playlists", error);
      return [];
    }
  }

  // src/platform/playback.ts
  function createSpotifyPlayback() {
    return {
      getSnapshot() {
        const data = Spicetify?.Player?.data;
        return {
          contextUri: data?.context?.uri ?? null,
          trackUri: data?.item?.uri ?? null,
          positionMs: readProgress(),
          volume: readVolume()
        };
      },
      async playContext(playlistUri, resume) {
        await playPlaylist(playlistUri, resume);
      },
      pause() {
        try {
          Spicetify?.Player?.pause();
        } catch (error) {
          console.error("[study-mode] pause failed", error);
        }
      },
      resume() {
        try {
          Spicetify?.Player?.play();
        } catch (error) {
          console.error("[study-mode] resume failed", error);
        }
      },
      setVolume(level) {
        try {
          Spicetify?.Player?.setVolume(Math.min(1, Math.max(0, level)));
        } catch (error) {
          console.error("[study-mode] volume change failed", error);
        }
      }
    };
  }
  async function playPlaylist(playlistUri, resume) {
    const player = Spicetify?.Player;
    if (!player) throw new Error("Spicetify.Player is unavailable");
    if (!resume?.trackUri) {
      await player.playUri(playlistUri);
      return;
    }
    const trackUri = resume.trackUri;
    const options = {};
    if (resume.positionMs > 0) options.seekTo = Math.round(resume.positionMs);
    if (await tryPlay(() => player.playUri(playlistUri, { skipTo: { uri: trackUri } }, options))) {
      if (await waitForTrack(trackUri, 1e3)) {
        seekWhenReady(resume);
        return;
      }
    }
    if (await tryPlay(() => player.playUri(trackUri, { uri: playlistUri }, options))) {
      if (await waitForTrack(trackUri, 1e3)) {
        seekWhenReady(resume);
        return;
      }
    }
    await player.playUri(playlistUri);
  }
  async function tryPlay(run) {
    try {
      await run();
      return true;
    } catch {
      return false;
    }
  }
  function waitForTrack(uri, timeoutMs) {
    if (Spicetify?.Player?.data?.item?.uri === uri) return Promise.resolve(true);
    return new Promise((resolve) => {
      const started = Date.now();
      const check = () => {
        if (Spicetify?.Player?.data?.item?.uri === uri) {
          resolve(true);
          return;
        }
        if (Date.now() - started >= timeoutMs) {
          resolve(false);
          return;
        }
        window.setTimeout(check, 100);
      };
      window.setTimeout(check, 100);
    });
  }
  function seekWhenReady(resume) {
    if (resume.positionMs <= 1e3) return;
    window.setTimeout(() => {
      try {
        if (Spicetify?.Player?.data?.item?.uri !== resume.trackUri) return;
        Spicetify.Player.seek(Math.round(resume.positionMs));
      } catch (error) {
        console.error("[study-mode] seek failed", error);
      }
    }, 300);
  }
  function readProgress() {
    try {
      const progress = Spicetify?.Player?.getProgress();
      if (typeof progress === "number" && Number.isFinite(progress)) return Math.max(0, progress);
    } catch {
    }
    const stamped = Spicetify?.Player?.data?.positionAsOfTimestamp;
    return typeof stamped === "number" && Number.isFinite(stamped) ? Math.max(0, stamped) : 0;
  }
  function readVolume() {
    try {
      const volume = Spicetify?.Player?.getVolume();
      if (typeof volume === "number" && Number.isFinite(volume)) return Math.min(1, Math.max(0, volume));
    } catch {
    }
    return 1;
  }

  // src/platform/chime.ts
  function playChime() {
    const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioCtx) return;
    const context = new AudioCtx();
    const start3 = context.currentTime;
    const notes = [523.25, 659.25, 783.99];
    for (const [index, frequency] of notes.entries()) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      const when = start3 + index * 0.09;
      gain.gain.setValueAtTime(1e-4, when);
      gain.gain.exponentialRampToValueAtTime(0.07, when + 0.02);
      gain.gain.exponentialRampToValueAtTime(1e-4, when + 0.28);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(when);
      osc.stop(when + 0.3);
    }
    window.setTimeout(() => {
      void context.close();
    }, 900);
  }

  // src/platform/notify.ts
  function createNotifier() {
    return {
      notify(title, body, desktop) {
        try {
          Spicetify?.showNotification?.(`${title} \u2014 ${body}`);
        } catch (error) {
          console.error("[study-mode] notification failed", error);
        }
        if (desktop) void desktopNotify(title, body);
      },
      chime() {
        try {
          playChime();
        } catch (error) {
          console.error("[study-mode] chime failed", error);
        }
      }
    };
  }
  async function desktopNotify(title, body) {
    if (typeof Notification === "undefined") return;
    try {
      let permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
      if (permission !== "granted") return;
      new Notification(title, { body });
    } catch (error) {
      console.error("[study-mode] desktop notification failed", error);
    }
  }

  // src/platform/store.ts
  function createSpicetifyStore() {
    return {
      get(key) {
        try {
          if (Spicetify?.LocalStorage) return Spicetify.LocalStorage.get(key);
        } catch (error) {
          console.error("[study-mode] local storage read failed", error);
        }
        try {
          return window.localStorage.getItem(key);
        } catch {
          return null;
        }
      },
      set(key, value) {
        try {
          if (Spicetify?.LocalStorage) {
            Spicetify.LocalStorage.set(key, value);
            return;
          }
        } catch (error) {
          console.error("[study-mode] local storage write failed", error);
        }
        try {
          window.localStorage.setItem(key, value);
        } catch (error) {
          console.error("[study-mode] local storage write failed", error);
        }
      },
      remove(key) {
        try {
          if (Spicetify?.LocalStorage) {
            Spicetify.LocalStorage.remove(key);
            return;
          }
        } catch (error) {
          console.error("[study-mode] local storage remove failed", error);
        }
        try {
          window.localStorage.removeItem(key);
        } catch (error) {
          console.error("[study-mode] local storage remove failed", error);
        }
      }
    };
  }

  // src/ui/icons.ts
  var svg = (body) => `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${body}</svg>`;
  var ICONS = {
    study: svg(
      `<path d="M2.5 2.2h6.4c1.3 0 2.3 1 2.3 2.3V13.2H4.2c-.9 0-1.7.7-1.7 1.6V2.2z"/><path d="M11.2 4.2h1.6v7.8c0 .6-.4 1-1 1H6" fill="none" stroke="currentColor" stroke-width="1.3"/>`
    ),
    play: svg(`<path d="M4.2 2.6v10.8L13 8 4.2 2.6z"/>`),
    pause: svg(`<path d="M3.5 2.5h3.2v11H3.5zm5.8 0H12.5v11H9.3z"/>`),
    skip: svg(`<path d="M2.5 3.2v9.6L10 8 2.5 3.2zM11.2 3.2h2.1v9.6h-2.1z"/>`),
    reset: svg(
      `<path d="M8 2.4a5.6 5.6 0 1 1-4.6 8.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.1 5.2V2.6H5.8"/>`
    ),
    expand: svg(
      `<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6"/>`
    ),
    gear: svg(
      `<path d="M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z"/><path d="M6.7 1.6h2.6l.3 1.5c.3.1.6.2.9.4l1.4-.6 1.3 2.2-1.1 1.1c.1.3.1.6.1.9s0 .6-.1.9l1.1 1.1-1.3 2.2-1.4-.6c-.3.2-.6.3-.9.4l-.3 1.5H6.7l-.3-1.5c-.3-.1-.6-.2-.9-.4l-1.4.6-1.3-2.2 1.1-1.1A3.6 3.6 0 0 1 3.6 8c0-.3 0-.6.1-.9L2.6 6.1 3.9 3.9l1.4.6c.3-.2.6-.3.9-.4l.5-2.5z"/>`
    )
  };

  // src/lyrics/detect.ts
  function chooseLyricsSurface(signals) {
    if (signals.spicyPage && signals.spicyFullscreen && signals.documentFullscreen) return "spicy-fullscreen";
    if (signals.spicyPage && signals.spicyFullscreen) return "spicy-cinema";
    if (signals.spicyPage) return "spicy";
    if (signals.nativeCinema) return "spotify-cinema";
    if (signals.documentFullscreen && signals.nativeLyrics) return "spotify-fullscreen";
    if (signals.nativeLyrics) return "spotify";
    return "none";
  }

  // src/lyrics/host.ts
  var MIN_EDGE = 80;
  function readLyricsSignals(doc) {
    const spicy = visible(doc.querySelector("#SpicyLyricsPage"));
    return {
      spicyPage: spicy !== null,
      spicyFullscreen: spicy?.classList.contains("Fullscreen") ?? false,
      documentFullscreen: doc.fullscreenElement != null,
      nativeCinema: visible(doc.querySelector(".Root__cinema-view, #lyrics-cinema")) !== null,
      nativeLyrics: visible(
        doc.querySelector(
          '[data-testid="lyrics-container"], .lyrics-lyricsContainer-LyricsContainer, [data-testid="lyrics-line"]'
        )
      ) !== null
    };
  }
  function findLyricsHost(doc) {
    const surface = chooseLyricsSurface(readLyricsSignals(doc));
    const element = hostElement(doc, surface);
    if (!element) return null;
    return { element, surface };
  }
  function hostElement(doc, surface) {
    if (surface === "spicy" || surface === "spicy-cinema" || surface === "spicy-fullscreen") {
      return visible(doc.querySelector("#SpicyLyricsPage"));
    }
    if (surface === "spotify-cinema") {
      return visible(doc.querySelector(".Root__cinema-view")) ?? visible(doc.querySelector("#lyrics-cinema"));
    }
    if (surface === "spotify" || surface === "spotify-fullscreen") {
      return visible(doc.querySelector('[data-testid="lyrics-container"]')) ?? visible(doc.querySelector(".lyrics-lyricsContainer-LyricsContainer")) ?? visible(doc.querySelector('[data-testid="lyrics-line"]')?.parentElement ?? null);
    }
    return null;
  }
  function visible(element) {
    if (!(element instanceof HTMLElement)) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width < MIN_EDGE || rect.height < MIN_EDGE) return null;
    return element;
  }

  // src/lyrics/overlay.ts
  function mountLyricsOverlay(doc, handlers) {
    const badge = doc.createElement("div");
    badge.id = "study-mode-lyrics";
    badge.hidden = true;
    badge.dataset.surface = "none";
    const toggle = button(doc, handlers.onToggle);
    const icon = doc.createElement("span");
    icon.className = "study-mode-icon";
    const phase = doc.createElement("span");
    phase.className = "study-mode-phase";
    const readout = doc.createElement("span");
    readout.className = "study-mode-readout";
    toggle.append(icon, phase, readout);
    const resize = doc.createElement("div");
    resize.className = "study-mode-resize";
    resize.tabIndex = 0;
    resize.setAttribute("role", "slider");
    resize.setAttribute("aria-label", "Resize timer");
    resize.setAttribute("aria-valuemin", String(TIMER_SCALE_MIN));
    resize.setAttribute("aria-valuemax", String(TIMER_SCALE_MAX));
    resize.setAttribute("aria-valuenow", "1");
    badge.append(
      toggle,
      iconButton(doc, "Skip to the next block", ICONS.skip, handlers.onSkip),
      iconButton(doc, "Reset the timer", ICONS.reset, handlers.onReset),
      iconButton(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen),
      iconButton(doc, "Open focus timer", ICONS.expand, handlers.onFocus),
      resize
    );
    let anchored = null;
    let applied = 1;
    resize.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const startX = event.clientX;
      const startScale = applied;
      const move = (pointer) => {
        const next = scaleFromDrag({ startScale, deltaX: pointer.clientX - startX });
        applied = next;
        badge.style.setProperty("--study-timer-scale", String(next));
        resize.setAttribute("aria-valuenow", String(next));
      };
      const up = (pointer) => {
        handlers.onResize(scaleFromDrag({ startScale, deltaX: pointer.clientX - startX }));
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    resize.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 0.1 : 0.05;
      let next = null;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") next = clampTimerScale(applied + step);
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = clampTimerScale(applied - step);
      if (event.key === "Home") next = 1;
      if (next == null) return;
      event.preventDefault();
      handlers.onResize(next);
    });
    return {
      update(view, sizing) {
        const host = findLyricsHost(doc);
        if (!host) {
          badge.hidden = true;
          badge.dataset.surface = "none";
          releaseAnchor();
        } else {
          anchor(host.element);
          const inset = host.surface === "spicy" || host.surface === "spotify" ? 16 : 28;
          badge.hidden = false;
          badge.dataset.surface = host.surface;
          badge.style.top = `${inset}px`;
          badge.style.right = "16px";
          const rect = host.element.getBoundingClientRect();
          applied = resolveTimerScale({
            mode: sizing?.mode ?? "normal",
            customScale: sizing?.scale ?? 1,
            containerWidth: rect.width,
            containerHeight: rect.height,
            naturalWidth: TIMER_NATURAL_SIZE.badge.width,
            naturalHeight: TIMER_NATURAL_SIZE.badge.height
          });
          badge.style.setProperty("--study-timer-scale", String(applied));
          resize.setAttribute("aria-valuenow", String(applied));
        }
        phase.textContent = view.phaseLabel;
        readout.textContent = view.timeLabel;
        if (icon.dataset.icon !== view.primaryAction) {
          icon.dataset.icon = view.primaryAction;
          icon.innerHTML = view.primaryAction === "pause" ? ICONS.pause : ICONS.play;
        }
        toggle.setAttribute("aria-label", view.tooltip);
        toggle.title = view.tooltip;
      },
      destroy() {
        releaseAnchor();
        badge.remove();
      }
    };
    function anchor(host) {
      if (anchored !== host) releaseAnchor();
      if (getComputedStyle(host).position === "static") {
        host.dataset.studyPositioned = "1";
        host.style.position = "relative";
      }
      anchored = host;
      if (badge.parentElement !== host) host.append(badge);
    }
    function releaseAnchor() {
      if (anchored?.dataset.studyPositioned === "1") {
        anchored.style.position = "";
        delete anchored.dataset.studyPositioned;
      }
      anchored = null;
    }
  }
  function button(doc, onClick) {
    const element = doc.createElement("button");
    element.type = "button";
    element.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    return element;
  }
  function iconButton(doc, label, icon, onClick) {
    const element = button(doc, onClick);
    element.innerHTML = icon;
    element.title = label;
    element.setAttribute("aria-label", label);
    return element;
  }

  // src/theme/color.ts
  var TEXT_CONTRAST = 4.5;
  var ACCENT_CONTRAST = 3;
  var BLACK = { r: 0, g: 0, b: 0 };
  var WHITE = { r: 255, g: 255, b: 255 };
  function parseColor(input) {
    if (!input) return null;
    const value = input.trim();
    const hex = value.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex?.[1]) {
      const body = hex[1].length === 3 ? hex[1].replace(/./g, (channel) => channel + channel) : hex[1];
      return {
        r: Number.parseInt(body.slice(0, 2), 16),
        g: Number.parseInt(body.slice(2, 4), 16),
        b: Number.parseInt(body.slice(4, 6), 16)
      };
    }
    const fn = value.match(/^rgba?\(\s*([\d.]+)[%]?\s*,\s*([\d.]+)[%]?\s*,\s*([\d.]+)/i);
    if (fn?.[1] && fn[2] && fn[3]) return channels(fn[1], fn[2], fn[3]);
    const tuple = value.match(/^([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*[\d.]+)?$/);
    if (tuple?.[1] && tuple[2] && tuple[3]) return channels(tuple[1], tuple[2], tuple[3]);
    return null;
  }
  function relativeLuminance(rgb) {
    return 0.2126 * linear(rgb.r) + 0.7152 * linear(rgb.g) + 0.0722 * linear(rgb.b);
  }
  function contrastRatio(a, b) {
    const left = relativeLuminance(a);
    const right = relativeLuminance(b);
    const lighter = Math.max(left, right);
    const darker = Math.min(left, right);
    return (lighter + 0.05) / (darker + 0.05);
  }
  function selectPalette(input) {
    if (!input.adaptive) return null;
    const spicy = fromSpicy(input.spicy);
    const lyrics = fromLyrics(input.lyricsBackground);
    const artwork = fromArtwork(input.artwork);
    const chosen = spicy ?? lyrics ?? artwork;
    if (!chosen) return null;
    const background = tuneBackground(chosen.background);
    const text = bestText(background);
    const accent = tuneAccent(chosen.accent ?? text, background, text);
    return {
      background: toHex(background),
      accent: toHex(accent),
      text: toHex(text),
      muted: toHex(mix(text, background, 0.45)),
      onAccent: toHex(bestText(accent)),
      source: chosen.source
    };
  }
  function fromSpicy(channels2) {
    if (!channels2) return null;
    const background = parseColor(channels2.deep) ?? parseColor(channels2.high);
    if (!background) return null;
    return {
      background,
      accent: parseColor(channels2.wash) ?? parseColor(channels2.high),
      source: "spicy"
    };
  }
  function fromLyrics(value) {
    const background = parseColor(value);
    if (!background) return null;
    return { background, accent: null, source: "lyrics" };
  }
  function fromArtwork(colors) {
    if (!colors) return null;
    const background = parseColor(colors.darkVibrant) ?? parseColor(colors.prominent) ?? parseColor(colors.vibrant);
    if (!background) return null;
    return {
      background,
      accent: parseColor(colors.vibrant) ?? parseColor(colors.lightVibrant),
      source: "artwork"
    };
  }
  function tuneBackground(background) {
    let current = background;
    for (let step = 0; step < 8; step += 1) {
      if (contrastRatio(bestText(current), current) >= TEXT_CONTRAST) return current;
      const toward = relativeLuminance(current) > 0.4 ? BLACK : WHITE;
      current = mix(current, toward, 0.22);
    }
    return current;
  }
  function tuneAccent(accent, background, text) {
    let current = accent;
    for (let step = 0; step < 6; step += 1) {
      if (contrastRatio(current, background) >= ACCENT_CONTRAST) return current;
      current = mix(current, text, 0.4);
    }
    return contrastRatio(current, background) >= ACCENT_CONTRAST ? current : text;
  }
  function bestText(background) {
    return contrastRatio(WHITE, background) >= contrastRatio(BLACK, background) ? WHITE : BLACK;
  }
  function mix(a, b, amountOfB) {
    const t = Math.min(1, Math.max(0, amountOfB));
    return {
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t
    };
  }
  function channels(r, g, b) {
    const red = Number(r);
    const green = Number(g);
    const blue = Number(b);
    if (![red, green, blue].every(Number.isFinite)) return null;
    return {
      r: clampChannel(red),
      g: clampChannel(green),
      b: clampChannel(blue)
    };
  }
  function clampChannel(value) {
    return Math.min(255, Math.max(0, value));
  }
  function linear(channel) {
    const s = clampChannel(channel) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }
  function toHex(rgb) {
    return `#${byte(rgb.r)}${byte(rgb.g)}${byte(rgb.b)}`;
  }
  function byte(value) {
    return Math.round(clampChannel(value)).toString(16).padStart(2, "0");
  }

  // src/platform/theme.ts
  var THEME_VARS = ["--study-bg", "--study-accent", "--study-text", "--study-muted", "--study-on-accent"];
  function applyTimerColors(doc, colors) {
    const root = doc.documentElement;
    if (!colors) {
      for (const name of THEME_VARS) root.style.removeProperty(name);
      delete root.dataset.studyTheme;
      return;
    }
    root.style.setProperty("--study-bg", colors.background);
    root.style.setProperty("--study-accent", colors.accent);
    root.style.setProperty("--study-text", colors.text);
    root.style.setProperty("--study-muted", colors.muted);
    root.style.setProperty("--study-on-accent", colors.onAccent);
    root.dataset.studyTheme = colors.source;
  }
  function createThemeSync(doc) {
    const cache = /* @__PURE__ */ new Map();
    let pendingKey = null;
    let enabled = false;
    const paint = () => {
      if (!enabled) {
        applyTimerColors(doc, null);
        return;
      }
      const trackKey = currentTrackKey();
      applyTimerColors(
        doc,
        selectPalette({
          adaptive: true,
          spicy: readSpicyChannels(doc),
          lyricsBackground: readLyricsBackground(doc),
          artwork: trackKey ? cache.get(trackKey) ?? null : null
        })
      );
    };
    return {
      sync(adaptive) {
        enabled = adaptive;
        paint();
        const trackKey = currentTrackKey();
        if (!adaptive || !trackKey || cache.has(trackKey) || pendingKey === trackKey) return;
        pendingKey = trackKey;
        void loadArtwork(trackKey).then((artwork) => {
          cache.set(trackKey, artwork);
          if (cache.size > 32) {
            const oldest = cache.keys().next().value;
            if (oldest) cache.delete(oldest);
          }
          if (pendingKey === trackKey) pendingKey = null;
          if (!enabled || currentTrackKey() !== trackKey) return;
          paint();
        }).catch((error) => {
          if (pendingKey === trackKey) pendingKey = null;
          console.error("[study-mode] color extraction failed", error);
        });
      }
    };
  }
  function currentTrackKey() {
    const uri = Spicetify?.Player?.data?.item?.uri;
    return typeof uri === "string" && uri ? uri : null;
  }
  function readSpicyChannels(doc) {
    const layer = doc.querySelector("#SpicyLyricsPage .ColorBackground") ?? doc.querySelector("#SpicyLyricsPage .spicy-dynamic-bg");
    return {
      deep: cssVariable(layer, "--DeepColor"),
      wash: cssVariable(layer, "--WashColor"),
      high: cssVariable(layer, "--HighContrastColor")
    };
  }
  function readLyricsBackground(doc) {
    const styled = doc.querySelector("[style*='--lyrics-color-background']");
    const inline = styled ? cssVariable(styled, "--lyrics-color-background") : null;
    if (inline) return inline;
    const host = doc.querySelector(".Root__cinema-view, #lyrics-cinema, [data-testid='lyrics-container']");
    return cssVariable(host, "--lyrics-color-background");
  }
  function cssVariable(element, name) {
    if (!element) return null;
    const inline = element.style.getPropertyValue(name).trim();
    if (inline) return inline;
    const computed = getComputedStyle(element).getPropertyValue(name).trim();
    return computed || null;
  }
  async function loadArtwork(trackKey) {
    const candidates = coverCandidates(trackKey);
    if (Spicetify?.colorExtractor) {
      for (const uri of candidates) {
        try {
          const colors = await Spicetify.colorExtractor(uri);
          const artwork = {
            vibrant: colors?.VIBRANT ?? null,
            darkVibrant: colors?.DARK_VIBRANT ?? null,
            lightVibrant: colors?.LIGHT_VIBRANT ?? null,
            prominent: colors?.PROMINENT ?? null
          };
          if (parseColor(artwork.vibrant) || parseColor(artwork.darkVibrant) || parseColor(artwork.prominent)) {
            return artwork;
          }
        } catch {
        }
      }
    }
    const image = candidates.find((value) => value.startsWith("http") || value.startsWith("spotify:image:"));
    if (!image || !Spicetify?.extractColorPreset) return null;
    try {
      const presets = await Spicetify.extractColorPreset(image);
      const first = presets?.find((preset) => preset && !preset.isFallback) ?? presets?.[0];
      if (!first) return null;
      return {
        vibrant: colorToCss(first.colorRaw),
        lightVibrant: colorToCss(first.colorLight),
        darkVibrant: colorToCss(first.colorDark)
      };
    } catch {
      return null;
    }
  }
  function coverCandidates(trackKey) {
    const item = Spicetify?.Player?.data?.item;
    const values = [
      item?.album?.uri,
      trackKey,
      item?.metadata?.image_xlarge_url,
      item?.metadata?.image_large_url,
      item?.metadata?.image_url,
      item?.images?.[0]?.url
    ];
    return values.filter((value) => typeof value === "string" && value.length > 0);
  }
  function colorToCss(value) {
    if (typeof value === "string" && parseColor(value)) return value;
    if (!value || typeof value !== "object") return null;
    const record = value;
    if (typeof record.hex === "string" && parseColor(record.hex)) return record.hex;
    if (typeof record.red === "number" && typeof record.green === "number" && typeof record.blue === "number") {
      return `rgb(${record.red}, ${record.green}, ${record.blue})`;
    }
    return null;
  }

  // src/ui/cluster.ts
  var HOST_SELECTORS = [
    ".main-nowPlayingBar-right > div",
    ".main-nowPlayingWidget-nowPlaying",
    ".main-nowPlayingBar-left"
  ];
  function mountTimerCluster(doc, handlers) {
    const cluster = doc.createElement("div");
    cluster.id = "study-mode-cluster";
    cluster.dataset.phase = "focus";
    cluster.dataset.status = "idle";
    const toggle = button2(doc, handlers.onToggle);
    const icon = doc.createElement("span");
    icon.className = "study-mode-icon";
    icon.innerHTML = ICONS.play;
    const phase = doc.createElement("span");
    phase.className = "study-mode-phase";
    const readout = doc.createElement("span");
    readout.className = "study-mode-readout";
    toggle.append(icon, phase, readout);
    const skip2 = iconButton2(doc, "Skip to the next block", ICONS.skip, handlers.onSkip);
    const reset2 = iconButton2(doc, "Reset the timer", ICONS.reset, handlers.onReset);
    const settings = iconButton2(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen);
    const focus = iconButton2(doc, "Open focus timer", ICONS.expand, handlers.onFocus);
    cluster.append(toggle, skip2, reset2, settings, focus);
    let observer = null;
    let observed = null;
    let attachQueued = false;
    const attach = () => {
      for (const selector of HOST_SELECTORS) {
        const host = doc.querySelector(selector);
        if (!host) continue;
        cluster.classList.remove("study-mode-floating");
        if (cluster.parentElement === host) return;
        if (selector.includes("nowPlayingBar-right")) host.prepend(cluster);
        else host.appendChild(cluster);
        return;
      }
      if (!cluster.isConnected) {
        cluster.classList.add("study-mode-floating");
        doc.body.appendChild(cluster);
      }
    };
    const queueAttach = () => {
      if (attachQueued) return;
      attachQueued = true;
      requestAnimationFrame(() => {
        attachQueued = false;
        attach();
      });
    };
    const watch = () => {
      const root = doc.querySelector(".main-nowPlayingBar-right") ?? doc.querySelector(".main-nowPlayingBar-left") ?? doc.body;
      if (observed === root) return;
      observer?.disconnect();
      observed = root;
      observer = new MutationObserver(() => queueAttach());
      observer.observe(root, { childList: true, subtree: true });
    };
    attach();
    watch();
    mountTopbar(handlers.onOpen);
    return {
      update(view, sizing) {
        watch();
        attach();
        const host = cluster.parentElement?.getBoundingClientRect();
        const scale = resolveTimerScale({
          mode: sizing?.mode ?? "normal",
          customScale: sizing?.scale ?? 1,
          containerWidth: host?.width,
          containerHeight: host?.height,
          naturalWidth: TIMER_NATURAL_SIZE.cluster.width,
          naturalHeight: TIMER_NATURAL_SIZE.cluster.height
        });
        cluster.style.setProperty("--study-timer-scale", String(scale));
        cluster.dataset.phase = view.phase;
        cluster.dataset.status = view.status;
        cluster.classList.toggle("is-running", view.status === "running");
        phase.textContent = view.phaseLabel;
        readout.textContent = view.timeLabel;
        if (icon.dataset.icon !== view.primaryAction) {
          icon.dataset.icon = view.primaryAction;
          icon.innerHTML = view.primaryAction === "pause" ? ICONS.pause : ICONS.play;
        }
        toggle.setAttribute("aria-label", view.tooltip);
        toggle.title = view.tooltip;
      },
      destroy() {
        observer?.disconnect();
        cluster.remove();
      }
    };
  }
  function button2(doc, onClick) {
    const element = doc.createElement("button");
    element.type = "button";
    element.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    return element;
  }
  function iconButton2(doc, label, icon, onClick) {
    const element = button2(doc, onClick);
    element.innerHTML = icon;
    element.title = label;
    element.setAttribute("aria-label", label);
    return element;
  }
  function mountTopbar(onOpen) {
    if (!Spicetify?.Topbar?.Button) return;
    try {
      new Spicetify.Topbar.Button("Study Mode", ICONS.study, () => onOpen(), false, true);
    } catch (error) {
      console.error("[study-mode] topbar button failed", error);
    }
  }

  // src/ui/focus-screen.ts
  function mountFocusScreen(doc, handlers) {
    const screen = doc.createElement("div");
    screen.id = "study-mode-focus";
    screen.hidden = true;
    screen.setAttribute("role", "dialog");
    screen.setAttribute("aria-modal", "true");
    screen.setAttribute("aria-label", "Focus timer");
    const phase = doc.createElement("p");
    phase.className = "study-mode-phase";
    const clock = doc.createElement("p");
    clock.className = "study-mode-clock";
    const actions = doc.createElement("div");
    actions.className = "study-mode-actions";
    const toggle = actionButton(doc, handlers.onToggle, "Start");
    const skip2 = actionButton(doc, handlers.onSkip, "Skip");
    const reset2 = actionButton(doc, handlers.onReset, "Reset");
    const fullscreen = actionButton(doc, () => void toggleDocumentFullscreen(screen), "Full screen");
    fullscreen.setAttribute("aria-label", "Toggle document full screen");
    const exit = actionButton(doc, () => close(), "Exit");
    exit.setAttribute("aria-label", "Exit focus timer");
    actions.append(toggle, skip2, reset2, fullscreen, exit);
    screen.append(phase, clock, actions);
    doc.body.append(screen);
    let open = false;
    let previousFocus = null;
    const onKey = (event) => {
      if (!open || event.key !== "Escape") return;
      event.preventDefault();
      close();
    };
    const onFullscreenChange = () => {
      fullscreen.textContent = doc.fullscreenElement === screen ? "Exit full screen" : "Full screen";
    };
    doc.addEventListener("keydown", onKey);
    doc.addEventListener("fullscreenchange", onFullscreenChange);
    function openScreen() {
      if (open) return;
      previousFocus = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
      open = true;
      screen.hidden = false;
      toggle.focus();
    }
    function close() {
      if (!open) return;
      open = false;
      screen.hidden = true;
      if (doc.fullscreenElement === screen) void doc.exitFullscreen?.().catch(() => void 0);
      previousFocus?.focus();
      previousFocus = null;
    }
    return {
      toggle() {
        if (open) close();
        else openScreen();
      },
      close,
      update(view) {
        phase.textContent = view.phaseLabel;
        clock.textContent = view.timeLabel;
        toggle.textContent = view.primaryLabel;
        toggle.setAttribute("aria-label", view.tooltip);
        const icon = view.primaryAction === "pause" ? ICONS.pause : ICONS.play;
        if (toggle.dataset.icon !== view.primaryAction) {
          toggle.dataset.icon = view.primaryAction;
          const mark = doc.createElement("span");
          mark.className = "study-mode-icon";
          mark.innerHTML = icon;
          toggle.replaceChildren(mark, doc.createTextNode(` ${view.primaryLabel}`));
        }
      },
      isOpen: () => open,
      destroy() {
        doc.removeEventListener("keydown", onKey);
        doc.removeEventListener("fullscreenchange", onFullscreenChange);
        close();
        screen.remove();
      }
    };
  }
  function actionButton(doc, onClick, label) {
    const element = doc.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.addEventListener("click", (event) => {
      event.preventDefault();
      onClick();
    });
    return element;
  }
  async function toggleDocumentFullscreen(screen) {
    try {
      if (document.fullscreenElement === screen) await document.exitFullscreen();
      else await screen.requestFullscreen();
    } catch (error) {
      console.error("[study-mode] fullscreen failed", error);
      Spicetify?.showNotification?.("This Spotify window blocked full screen. The focus timer stays as an overlay.");
    }
  }

  // src/ui/download.ts
  function downloadText(filename, contents, mime) {
    const blob = new Blob([contents], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  // src/ui/panel.ts
  function createPanel(deps) {
    let root = null;
    let weekSignature = "";
    const open = () => {
      if (!Spicetify?.PopupModal) {
        Spicetify?.showNotification?.("Study Mode is still loading.");
        return;
      }
      root = renderPanel(deps.getView(), {
        ...deps,
        onSaved() {
          if (root) fillSettings(root, deps.getView().settings);
        }
      });
      weekSignature = "";
      Spicetify.PopupModal.display({ title: "Study Mode", content: root, isLarge: true });
      void deps.loadPlaylists().then((playlists) => {
        if (!root?.isConnected) return;
        fillPlaylists(root, "focusPlaylistUri", playlists);
        fillPlaylists(root, "breakPlaylistUri", playlists);
      });
    };
    return {
      open,
      update(view) {
        if (!root?.isConnected) return;
        paintLive(root, view);
        const signature = view.week.map((day) => `${day.date}:${day.focusMs}`).join("|");
        if (signature !== weekSignature) {
          weekSignature = signature;
          const chart = root.querySelector("[data-chart]");
          if (chart instanceof HTMLElement) paintChart(chart, view.week);
        }
      }
    };
  }
  function renderPanel(view, deps) {
    const root = document.createElement("div");
    root.id = "study-mode-panel";
    const hero = document.createElement("section");
    hero.innerHTML = `
    <p class="study-mode-kicker" data-live="phase"></p>
    <p class="study-mode-clock" data-live="clock"></p>
    <div class="study-mode-actions">
      <button type="button" class="study-mode-primary" data-action="toggle"></button>
      <button type="button" data-action="skip">Skip</button>
      <button type="button" data-action="reset">Reset</button>
    </div>
  `;
    root.append(hero);
    const stats = document.createElement("section");
    stats.innerHTML = `
    <h2>This week</h2>
    <p><strong data-live="today"></strong> focused today \xB7 <strong data-live="streak"></strong> day streak \xB7 <span data-live="count"></span> saved</p>
    <div class="study-mode-chart" data-chart role="img" aria-label="Focus time over the last 7 days"></div>
    <div class="study-mode-exports">
      <button type="button" data-action="csv">Export CSV</button>
      <button type="button" data-action="json">Export JSON</button>
      <button type="button" data-action="clear">Clear history</button>
    </div>
    <p class="study-mode-note">Stats stay in local storage on this device. Nothing is uploaded.</p>
  `;
    root.append(stats);
    const form = document.createElement("form");
    form.innerHTML = `
    <h2>Settings</h2>
    <div class="study-mode-grid">
      ${numberField("focusMinutes", "Focus minutes", 1, 180)}
      ${numberField("shortBreakMinutes", "Break minutes", 1, 60)}
      ${numberField("longBreakMinutes", "Long break minutes", 1, 120)}
      ${numberField("cyclesBeforeLongBreak", "Focus blocks before a long break", 1, 12)}
    </div>
    ${playlistFields("focusPlaylistUri", "Focus playlist")}
    ${playlistFields("breakPlaylistUri", "Break playlist")}
    <label class="study-mode-check"><input data-field="autoStartNext" type="checkbox"> Auto-start the next block</label>
    <label class="study-mode-check"><input data-field="volumeDipEnabled" type="checkbox"> Dip the volume when playlists switch</label>
    <label>Dip level <span data-live="dip"></span>
      <input data-field="volumeDipRatio" type="range" min="0.1" max="0.8" step="0.05">
    </label>
    <label class="study-mode-check"><input data-field="desktopNotifications" type="checkbox"> Desktop notification at each block</label>
    <label class="study-mode-check"><input data-field="chime" type="checkbox"> Play a short chime</label>
    <label class="study-mode-check"><input data-field="adaptiveColors" type="checkbox"> Match colors to the current song</label>
    <label>Timer size
      <select data-field="timerSizeMode">
        <option value="compact">Compact</option>
        <option value="normal">Normal</option>
        <option value="large">Large</option>
        <option value="custom">Custom</option>
        <option value="fit">Fit to container</option>
      </select>
    </label>
    <label>Custom scale <span data-live="scale"></span>
      <input data-field="timerScale" type="range" min="0.7" max="2.4" step="0.05" aria-label="Timer scale">
    </label>
    <div class="study-mode-actions">
      <button type="button" data-action="focus-screen">Open focus screen</button>
    </div>
    <div class="study-mode-actions">
      <button type="submit" class="study-mode-primary">Save settings</button>
    </div>
    <p class="study-mode-error" data-live="error"></p>
  `;
    root.append(form);
    fillSettings(root, view.settings);
    paintLive(root, view);
    paintChart(root.querySelector("[data-chart]"), view.week);
    hero.querySelector("[data-action='toggle']")?.addEventListener("click", () => deps.toggle());
    hero.querySelector("[data-action='skip']")?.addEventListener("click", () => deps.skip());
    hero.querySelector("[data-action='reset']")?.addEventListener("click", () => deps.reset());
    stats.querySelector("[data-action='csv']")?.addEventListener("click", () => {
      downloadText("study-mode-sessions.csv", deps.exportCsv(), "text/csv");
    });
    stats.querySelector("[data-action='json']")?.addEventListener("click", () => {
      downloadText("study-mode-sessions.json", deps.exportJson(), "application/json");
    });
    stats.querySelector("[data-action='clear']")?.addEventListener("click", () => {
      if (window.confirm("Delete all saved focus sessions on this device?")) deps.clearSessions();
    });
    const ratio = form.querySelector("[data-field='volumeDipRatio']");
    ratio?.addEventListener("input", () => paintDip(root));
    form.querySelector("[data-field='timerSizeMode']")?.addEventListener("change", () => {
      const mode = parseTimerSizeMode(readValue(root, "timerSizeMode"));
      const scale = mode === "compact" || mode === "normal" || mode === "large" ? PRESET_SCALE[mode] : readNumber2(root, "timerScale");
      deps.setTimerSize(mode, scale);
    });
    form.querySelector("[data-field='timerScale']")?.addEventListener("input", () => {
      deps.setTimerSize("custom", clampTimerScale(readNumber2(root, "timerScale")));
    });
    form.querySelector("[data-action='focus-screen']")?.addEventListener("click", () => deps.openFocus());
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const error = root.querySelector("[data-live='error']");
      const collected = collectSettings(root);
      if (!collected.ok) {
        if (error) {
          error.textContent = collected.message;
          error.classList.remove("study-mode-saved");
        }
        return;
      }
      deps.save(collected.value);
      if (error) {
        error.textContent = "Saved.";
        error.classList.add("study-mode-saved");
      }
      deps.onSaved();
    });
    for (const name of ["focusPlaylistUri", "breakPlaylistUri"]) {
      const select = root.querySelector(`[data-field='${name}-select']`);
      select?.addEventListener("change", () => {
        const input = field(root, name);
        if (select instanceof HTMLSelectElement && input instanceof HTMLInputElement && select.value) {
          input.value = select.value;
        }
      });
    }
    return root;
  }
  function paintLive(root, view) {
    const scale = resolveTimerScale({
      mode: view.settings.timerSizeMode,
      customScale: view.settings.timerScale,
      containerWidth: root.clientWidth,
      containerHeight: Math.max(root.clientHeight, 180),
      naturalWidth: TIMER_NATURAL_SIZE.panel.width,
      naturalHeight: TIMER_NATURAL_SIZE.panel.height
    });
    root.style.setProperty("--study-timer-scale", String(scale));
    const sizeSelect = field(root, "timerSizeMode");
    if (sizeSelect instanceof HTMLSelectElement && document.activeElement !== sizeSelect) {
      sizeSelect.value = view.settings.timerSizeMode;
    }
    const sizeSlider = field(root, "timerScale");
    if (sizeSlider instanceof HTMLInputElement && document.activeElement !== sizeSlider) {
      sizeSlider.value = String(view.settings.timerScale);
    }
    setText(root, "scale", `${Math.round(view.settings.timerScale * 100)}%`);
    setText(root, "phase", view.timer.phaseLabel);
    setText(root, "clock", view.timer.timeLabel);
    setText(root, "today", view.todayLabel);
    setText(root, "streak", String(view.streak));
    setText(root, "count", `${view.sessionCount} session${view.sessionCount === 1 ? "" : "s"}`);
    const toggle = root.querySelector("[data-action='toggle']");
    if (toggle) toggle.textContent = view.timer.primaryLabel;
    paintDip(root);
  }
  function paintDip(root) {
    const input = field(root, "volumeDipRatio");
    const label = root.querySelector("[data-live='dip']");
    if (input instanceof HTMLInputElement && label) {
      label.textContent = `${Math.round(Number(input.value) * 100)}%`;
    }
  }
  function paintChart(host, week) {
    host.replaceChildren();
    const max = Math.max(...week.map((day) => day.focusMs), 1);
    for (const day of week) {
      const column = document.createElement("div");
      column.className = "study-mode-col";
      const track = document.createElement("div");
      track.className = "study-mode-bar-track";
      const bar = document.createElement("div");
      bar.className = "study-mode-bar";
      bar.style.height = day.focusMs === 0 ? "0%" : `${Math.max(8, Math.round(day.focusMs / max * 100))}%`;
      bar.title = `${day.date}: ${formatDuration(day.focusMs)}`;
      track.append(bar);
      const label = document.createElement("span");
      label.textContent = day.label;
      column.append(track, label);
      host.append(column);
    }
  }
  function fillSettings(root, settings) {
    setValue(root, "focusMinutes", String(settings.focusMinutes));
    setValue(root, "shortBreakMinutes", String(settings.shortBreakMinutes));
    setValue(root, "longBreakMinutes", String(settings.longBreakMinutes));
    setValue(root, "cyclesBeforeLongBreak", String(settings.cyclesBeforeLongBreak));
    setValue(root, "focusPlaylistUri", settings.focusPlaylistUri);
    setValue(root, "breakPlaylistUri", settings.breakPlaylistUri);
    setValue(root, "volumeDipRatio", String(settings.volumeDipRatio));
    setChecked(root, "autoStartNext", settings.autoStartNext);
    setChecked(root, "volumeDipEnabled", settings.volumeDipEnabled);
    setChecked(root, "desktopNotifications", settings.desktopNotifications);
    setChecked(root, "chime", settings.chime);
    setChecked(root, "adaptiveColors", settings.adaptiveColors);
    setValue(root, "timerSizeMode", settings.timerSizeMode);
    setValue(root, "timerScale", String(settings.timerScale));
    paintDip(root);
  }
  function fillPlaylists(root, name, playlists) {
    const select = root.querySelector(`[data-field='${name}-select']`);
    if (!(select instanceof HTMLSelectElement)) return;
    const current = field(root, name);
    const currentValue = current instanceof HTMLInputElement ? current.value.trim() : "";
    select.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = playlists.length ? "Choose a playlist" : "No playlists found \u2014 paste a URI";
    select.append(placeholder);
    for (const playlist of playlists) {
      const option = document.createElement("option");
      option.value = playlist.uri;
      option.textContent = playlist.name;
      select.append(option);
    }
    if (currentValue && !playlists.some((playlist) => playlist.uri === currentValue)) {
      const custom = document.createElement("option");
      custom.value = currentValue;
      custom.textContent = "Custom URI";
      select.append(custom);
    }
    select.value = currentValue && Array.from(select.options).some((option) => option.value === currentValue) ? currentValue : "";
  }
  function collectSettings(root) {
    const focusPlaylistUri = readPlaylist2(root, "focusPlaylistUri");
    const breakPlaylistUri = readPlaylist2(root, "breakPlaylistUri");
    if (focusPlaylistUri == null || breakPlaylistUri == null) {
      return {
        ok: false,
        message: "Use a Spotify playlist link or a spotify:playlist: URI. Track and album links are not playlists."
      };
    }
    return {
      ok: true,
      value: {
        focusMinutes: readNumber2(root, "focusMinutes"),
        shortBreakMinutes: readNumber2(root, "shortBreakMinutes"),
        longBreakMinutes: readNumber2(root, "longBreakMinutes"),
        cyclesBeforeLongBreak: readNumber2(root, "cyclesBeforeLongBreak"),
        focusPlaylistUri,
        breakPlaylistUri,
        autoStartNext: readChecked(root, "autoStartNext"),
        volumeDipEnabled: readChecked(root, "volumeDipEnabled"),
        volumeDipRatio: readNumber2(root, "volumeDipRatio"),
        desktopNotifications: readChecked(root, "desktopNotifications"),
        chime: readChecked(root, "chime"),
        adaptiveColors: readChecked(root, "adaptiveColors"),
        timerSizeMode: parseTimerSizeMode(readValue(root, "timerSizeMode")),
        timerScale: clampTimerScale(readNumber2(root, "timerScale"))
      }
    };
  }
  function readPlaylist2(root, name) {
    const input = field(root, name);
    if (!(input instanceof HTMLInputElement)) return "";
    return normalizePlaylistUri(input.value);
  }
  function readValue(root, name) {
    const input = field(root, name);
    if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) return input.value;
    return "";
  }
  function readNumber2(root, name) {
    const input = field(root, name);
    if (!(input instanceof HTMLInputElement)) return Number.NaN;
    return Number(input.value);
  }
  function readChecked(root, name) {
    const input = field(root, name);
    return input instanceof HTMLInputElement && input.checked;
  }
  function field(root, name) {
    return root.querySelector(`[data-field='${name}']`);
  }
  function setText(root, name, text) {
    const node = root.querySelector(`[data-live='${name}']`);
    if (node) node.textContent = text;
  }
  function setValue(root, name, value) {
    const input = field(root, name);
    if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) input.value = value;
  }
  function setChecked(root, name, checked) {
    const input = field(root, name);
    if (input instanceof HTMLInputElement) input.checked = checked;
  }
  function numberField(name, label, min, max) {
    return `<label>${label}<input data-field="${name}" type="number" min="${min}" max="${max}" step="1" required></label>`;
  }
  function playlistFields(name, label) {
    return `
    <label>${label}
      <select data-field="${name}-select"></select>
      <input data-field="${name}" type="text" placeholder="spotify:playlist:\u2026 or https://open.spotify.com/playlist/\u2026" spellcheck="false">
    </label>
  `;
  }

  // src/ui/styles.ts
  var CSS = `
#study-mode-cluster {
  display: inline-flex;
  align-items: center;
  gap: calc(2px * var(--study-timer-scale, 1));
  margin: 0 8px;
  height: auto;
  max-width: 100%;
  -webkit-app-region: no-drag;
  color: var(--study-muted, var(--spice-subtext, #b3b3b3));
  transition: background-color 0.5s ease, color 0.5s ease;
}
#study-mode-cluster.study-mode-floating {
  position: fixed;
  z-index: 9999;
  left: 16px;
  bottom: 96px;
  margin: 0;
  padding: 0 4px;
  border-radius: 999px;
  background: rgba(18, 18, 18, 0.92);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
}
#study-mode-cluster button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: calc(6px * var(--study-timer-scale, 1));
  height: calc(32px * var(--study-timer-scale, 1));
  min-width: calc(32px * var(--study-timer-scale, 1));
  padding: 0 calc(8px * var(--study-timer-scale, 1));
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
}
#study-mode-cluster button:hover {
  color: var(--study-text, var(--spice-text, #fff));
  background: rgba(255, 255, 255, 0.08);
}
#study-mode-cluster button:focus-visible {
  outline: 2px solid var(--study-accent, var(--spice-button, #1ed760));
  outline-offset: 1px;
}
html[data-study-theme] #study-mode-cluster {
  background: color-mix(in srgb, var(--study-bg) 82%, transparent);
  color: var(--study-text);
  border-radius: 999px;
}
#study-mode-cluster.is-running {
  color: var(--study-text, var(--spice-text, #fff));
}
#study-mode-cluster.is-running .study-mode-readout {
  color: var(--study-accent, var(--spice-button, #1ed760));
}
#study-mode-cluster .study-mode-readout,
#study-mode-cluster .study-mode-phase {
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
#study-mode-cluster .study-mode-readout {
  font-size: calc(13px * var(--study-timer-scale, 1));
  font-weight: 700;
  color: var(--study-text, var(--spice-text, #fff));
}
#study-mode-cluster .study-mode-phase {
  font-size: calc(10px * var(--study-timer-scale, 1));
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
#study-mode-cluster svg {
  display: block;
  flex: 0 0 auto;
  width: calc(16px * var(--study-timer-scale, 1));
  height: calc(16px * var(--study-timer-scale, 1));
}

#study-mode-panel {
  color: var(--study-text, var(--spice-text, #fff));
  font-size: 14px;
  line-height: 1.4;
  max-width: 560px;
}
#study-mode-panel h2 {
  margin: 22px 0 8px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--study-muted, var(--spice-subtext, #b3b3b3));
}
#study-mode-panel p {
  margin: 0 0 8px;
}
#study-mode-panel .study-mode-kicker {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--study-accent, var(--spice-subtext, #b3b3b3));
}
#study-mode-panel .study-mode-clock {
  margin: 2px 0 12px;
  font-size: calc(64px * var(--study-timer-scale, 1));
  font-weight: 700;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  line-height: 0.95;
  color: var(--study-text, inherit);
  transition: color 0.5s ease;
}
#study-mode-panel .study-mode-actions,
#study-mode-panel .study-mode-exports {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
#study-mode-panel button,
#study-mode-panel .study-mode-primary {
  border: 0;
  border-radius: 999px;
  padding: 8px 14px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--spice-text, #fff);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
#study-mode-panel button:hover {
  background: rgba(255, 255, 255, 0.14);
}
#study-mode-panel .study-mode-primary {
  background: var(--study-accent, var(--spice-button, #1ed760));
  color: var(--study-on-accent, var(--spice-button-text, #000));
  transition: background-color 0.5s ease, color 0.5s ease;
}
#study-mode-panel .study-mode-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
#study-mode-panel label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 0 12px;
  color: var(--spice-subtext, #b3b3b3);
  font-size: 12px;
  font-weight: 600;
}
#study-mode-panel label.study-mode-check {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  color: var(--spice-text, #fff);
  font-size: 14px;
}
#study-mode-panel input[type="text"],
#study-mode-panel input[type="number"],
#study-mode-panel select {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 8px;
  padding: 8px 10px;
  background: var(--spice-card, rgba(0, 0, 0, 0.35));
  color: var(--spice-text, #fff);
  font: inherit;
}
#study-mode-panel input[type="range"] {
  width: 100%;
  accent-color: var(--study-accent, var(--spice-button, #1ed760));
}
#study-mode-panel .study-mode-error {
  min-height: 1.2em;
  color: var(--spice-notification-error, #f3727f);
}
#study-mode-panel .study-mode-saved {
  color: var(--study-accent, var(--spice-button, #1ed760));
}
#study-mode-panel .study-mode-chart {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  margin: 8px 0 12px;
}
#study-mode-panel .study-mode-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  color: var(--spice-subtext, #b3b3b3);
  font-size: 11px;
}
#study-mode-panel .study-mode-bar-track {
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 72px;
  border-radius: 6px 6px 2px 2px;
  background: rgba(255, 255, 255, 0.06);
}
#study-mode-panel .study-mode-bar {
  width: 100%;
  border-radius: 6px 6px 0 0;
  background: var(--study-accent, var(--spice-button, #1ed760));
  transition: background-color 0.5s ease;
}
#study-mode-panel .study-mode-note {
  color: var(--spice-subtext, #b3b3b3);
  font-size: 12px;
}
@media (max-width: 520px) {
  #study-mode-panel .study-mode-grid {
    grid-template-columns: 1fr;
  }
  #study-mode-panel .study-mode-clock {
    font-size: calc(48px * var(--study-timer-scale, 1));
  }
}

#study-mode-lyrics {
  position: absolute;
  z-index: 40;
  display: inline-flex;
  align-items: center;
  gap: calc(2px * var(--study-timer-scale, 1));
  max-width: calc(100vw - 24px);
  padding: 4px 6px 4px 10px;
  border: 1px solid color-mix(in srgb, var(--study-accent, #1ed760) 65%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--study-bg, #121212) 78%, transparent);
  color: var(--study-text, #fff);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(16px);
  -webkit-app-region: no-drag;
  pointer-events: auto;
  transition: background-color 0.5s ease, color 0.5s ease, border-color 0.5s ease, top 0.2s ease, right 0.2s ease;
}
#study-mode-lyrics[hidden] {
  display: none;
}
#study-mode-lyrics button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: calc(6px * var(--study-timer-scale, 1));
  height: calc(32px * var(--study-timer-scale, 1));
  min-width: calc(32px * var(--study-timer-scale, 1));
  padding: 0 calc(8px * var(--study-timer-scale, 1));
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
}
#study-mode-lyrics button:hover {
  background: rgba(255, 255, 255, 0.12);
}
#study-mode-lyrics button:focus-visible {
  outline: 2px solid var(--study-accent, #1ed760);
  outline-offset: 1px;
}
#study-mode-lyrics .study-mode-phase {
  font-size: calc(10px * var(--study-timer-scale, 1));
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--study-muted, rgba(255, 255, 255, 0.72));
}
#study-mode-lyrics .study-mode-readout {
  font-size: calc(14px * var(--study-timer-scale, 1));
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--study-accent, #fff);
}
#study-mode-lyrics svg {
  display: block;
  width: calc(16px * var(--study-timer-scale, 1));
  height: calc(16px * var(--study-timer-scale, 1));
}
.study-mode-resize {
  width: calc(14px * var(--study-timer-scale, 1));
  height: calc(28px * var(--study-timer-scale, 1));
  margin-left: 2px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--study-text, #fff) 35%, transparent);
  cursor: ew-resize;
  touch-action: none;
}
.study-mode-resize:focus-visible {
  outline: 2px solid var(--study-accent, #1ed760);
  outline-offset: 2px;
}
#study-mode-focus {
  position: fixed;
  z-index: 80;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  padding: 32px;
  background: var(--study-bg, #0e0e0e);
  color: var(--study-text, #fff);
}
#study-mode-focus[hidden] {
  display: none;
}
#study-mode-focus .study-mode-phase {
  margin: 0;
  font-size: clamp(1rem, 3vw, 2rem);
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--study-accent, #1ed760);
}
#study-mode-focus .study-mode-clock {
  margin: 0;
  font-size: clamp(4.5rem, 18vw, 12rem);
  font-weight: 700;
  line-height: 0.9;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.04em;
}
#study-mode-focus .study-mode-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
#study-mode-focus button {
  min-width: 96px;
  min-height: 48px;
  padding: 12px 18px;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: var(--study-text, #fff);
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
}
#study-mode-focus button:hover {
  background: rgba(255, 255, 255, 0.2);
}
#study-mode-focus button:focus-visible {
  outline: 3px solid var(--study-accent, #1ed760);
  outline-offset: 3px;
}
#study-mode-focus button:first-child {
  background: var(--study-accent, #1ed760);
  color: var(--study-on-accent, #000);
}
`;
  function injectStyles(doc = document) {
    if (doc.getElementById("study-mode-styles")) return;
    const style = doc.createElement("style");
    style.id = "study-mode-styles";
    style.textContent = CSS;
    doc.head.appendChild(style);
  }

  // src/index.ts
  var READY_ATTEMPTS = 100;
  var READY_DELAY_MS = 100;
  var TICK_MS = 250;
  void boot();
  async function boot() {
    if (window.__studyModeStarted) return;
    window.__studyModeStarted = true;
    const ready2 = await waitForSpicetify();
    if (!ready2 || !Spicetify) {
      window.__studyModeStarted = false;
      return;
    }
    start2();
  }
  function start2() {
    injectStyles(document);
    const controller = createController({
      now: () => Date.now(),
      store: createSpicetifyStore(),
      playback: createSpotifyPlayback(),
      notifier: createNotifier(),
      delay: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms))
    });
    const applySize = (mode, scale) => {
      controller.updateSettings({ timerSizeMode: mode, timerScale: scale });
      render();
    };
    const focus = mountFocusScreen(document, {
      onToggle: () => {
        controller.toggle();
        render();
      },
      onSkip: () => {
        controller.skip();
        render();
      },
      onReset: () => {
        controller.reset();
        render();
      }
    });
    const panel = createPanel({
      getView: () => controller.view(),
      save: (input) => {
        controller.updateSettings(input);
        render();
      },
      toggle: () => {
        controller.toggle();
        render();
      },
      skip: () => {
        controller.skip();
        render();
      },
      reset: () => {
        controller.reset();
        render();
      },
      clearSessions: () => {
        controller.clearSessions();
        render();
      },
      exportCsv: () => controller.exportCsv(),
      exportJson: () => controller.exportJson(),
      loadPlaylists: fetchUserPlaylists,
      setTimerSize: applySize,
      openFocus: () => focus.toggle()
    });
    const theme = createThemeSync(document);
    const handlers = {
      onToggle: () => {
        controller.toggle();
        render();
      },
      onSkip: () => {
        controller.skip();
        render();
      },
      onReset: () => {
        controller.reset();
        render();
      },
      onOpen: () => {
        panel.open();
        render();
      },
      onFocus: () => focus.toggle(),
      onResize: (scale) => applySize("custom", scale)
    };
    const cluster = mountTimerCluster(document, handlers);
    const lyrics = mountLyricsOverlay(document, handlers);
    const render = () => {
      const view = controller.view();
      const sizing = { mode: view.settings.timerSizeMode, scale: view.settings.timerScale };
      cluster.update(view.timer, sizing);
      lyrics.update(view.timer, sizing);
      focus.update(view.timer);
      panel.update(view);
      theme.sync(controller.getSettings().adaptiveColors);
    };
    try {
      Spicetify?.Player?.addEventListener("songchange", () => {
        controller.captureBookmark();
        theme.sync(controller.getSettings().adaptiveColors);
      });
    } catch (error) {
      console.error("[study-mode] could not listen for track changes", error);
    }
    window.setInterval(() => {
      controller.tick();
      controller.captureBookmark();
      render();
    }, TICK_MS);
    render();
  }
  async function waitForSpicetify() {
    for (let attempt = 0; attempt < READY_ATTEMPTS; attempt += 1) {
      if (Spicetify?.Player?.playUri && Spicetify.Platform && Spicetify.LocalStorage && Spicetify.PopupModal && Spicetify.React && (Spicetify.Playbar || Spicetify.Topbar)) {
        return true;
      }
      await new Promise((resolve) => window.setTimeout(resolve, READY_DELAY_MS));
    }
    console.error("[study-mode] Spicetify did not finish loading. Study Mode stayed off.");
    return false;
  }
})();
