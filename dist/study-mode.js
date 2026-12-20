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

  // src/theme/background.ts
  function parseBackgroundMotion(value) {
    if (value === "off" || value === "calm" || value === "flow") return value;
    return "calm";
  }
  function parseBackgroundStyle(value) {
    return value === "blur" ? "blur" : "glass";
  }
  function clampBackgroundIntensity(value) {
    if (!Number.isFinite(value)) return 70;
    return Math.min(100, Math.max(20, Math.round(value)));
  }
  function hashString(value) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
  function backgroundBlobs(seed, colors) {
    return [0, 1, 2].map((index) => {
      const mixed = hashString(`${seed || "study"}:${index}:${colors[index]}`);
      return {
        color: colors[index],
        x: 8 + mixed % 72,
        y: 6 + (mixed >>> 8) % 72,
        size: 48 + (mixed >>> 16) % 28
      };
    });
  }
  function pickCoverUrl(candidates) {
    for (const candidate of candidates) {
      if (!candidate) continue;
      const trimmed = candidate.trim();
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("spotify:image:")) {
        return trimmed;
      }
    }
    return null;
  }
  function backgroundLook(input) {
    const intensity = clampBackgroundIntensity(input.intensity);
    const amount = intensity / 100;
    const style = input.style === "blur" ? "blur" : input.style === "glass" ? "glass" : "blur";
    const animate = input.enabled && input.visible && input.musicPlaying && !input.reducedMotion && input.motion !== "off";
    const base = input.motion === "flow" ? 16 : 34;
    const durationSec = animate ? Math.round(base - amount * 6) : 0;
    const glass = style === "glass";
    return {
      blobs: backgroundBlobs(input.trackKey, input.colors),
      animate,
      durationSec,
      scrim: glass ? Math.round((0.3 - amount * 0.12) * 100) / 100 : Math.round((0.8 - amount * 0.22) * 100) / 100,
      artOpacity: input.enabled ? Math.round((glass ? 0.9 + amount * 0.08 : 0.22 + amount * 0.48) * 100) / 100 : 0,
      blurPx: glass ? Math.round(8 - amount * 6) : Math.round(40 + amount * 28),
      crossfadeMs: input.reducedMotion ? 0 : 900,
      style,
      blobOpacity: glass ? 0.16 : Math.min(0.95, (input.enabled ? 0.22 + amount * 0.48 : 0) + 0.25)
    };
  }

  // src/ui/placement.ts
  function parseTimerPlacement(value) {
    return value === "player-bar" ? "player-bar" : "floating";
  }
  function parseFloatingScope(value) {
    return value === "window" ? "window" : "lyrics";
  }
  function shouldShowCluster(input) {
    if (input.focusOpen) return false;
    const placement = input.placement ?? "floating";
    const scope = input.scope ?? "lyrics";
    if (placement === "player-bar") return true;
    if (scope === "window") return false;
    return !input.lyricsVisible;
  }
  function shouldShowWidget(input) {
    if (input.focusOpen) return false;
    const placement = input.placement ?? "floating";
    const scope = input.scope ?? "lyrics";
    if (placement === "player-bar") return false;
    if (scope === "window") return true;
    return input.lyricsVisible;
  }
  function clusterPlacement(input) {
    if (!input.show || !input.hostFound) return "hide";
    if (input.alreadyInHost) return "stay";
    return "attach";
  }

  // src/ui/widget-geom.ts
  var WIDGET_MARGIN = 12;
  var SNAP_PX = 28;
  var NUDGE_PX = 12;
  var DRAG_THRESHOLD_PX = 4;
  var COLLAPSED_NATURAL = 68;
  var EXPANDED_NATURAL = { width: 300, height: 420 };
  var EXPANDED_LYRICS_NATURAL = { width: 320, height: 520 };
  function clampUnit(value) {
    if (!Number.isFinite(value)) return 0;
    return Math.min(1, Math.max(0, value));
  }
  function widgetSize(expanded, scale, lyricsOpen = false) {
    const safe = Number.isFinite(scale) ? scale : 1;
    if (!expanded) {
      const chip = Math.round(COLLAPSED_NATURAL * Math.min(1.25, Math.max(0.85, safe)));
      return { width: chip, height: chip };
    }
    const natural = lyricsOpen ? EXPANDED_LYRICS_NATURAL : EXPANDED_NATURAL;
    return {
      width: Math.round(natural.width * safe),
      height: Math.round(natural.height * safe)
    };
  }
  function blockProgress(remaining, duration) {
    if (!Number.isFinite(duration) || duration <= 0) return 0;
    const left = Number.isFinite(remaining) ? Math.max(0, remaining) : 0;
    return clampUnit(1 - left / duration);
  }
  function ringDashOffset(elapsed, circumference) {
    if (!Number.isFinite(circumference) || circumference <= 0) return 0;
    return circumference * clampUnit(elapsed);
  }
  function movedEnough(dx, dy, threshold = DRAG_THRESHOLD_PX) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    return dx * dx + dy * dy > threshold * threshold;
  }
  function axis(value, min, max) {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, value));
  }
  function pointFromAnchor(anchor, viewport, size, margin = WIDGET_MARGIN) {
    const minX = margin;
    const minY = margin;
    const maxX = Math.max(minX, viewport.width - size.width - margin);
    const maxY = Math.max(minY, viewport.height - size.height - margin);
    return {
      x: minX + clampUnit(anchor.x) * (maxX - minX),
      y: minY + clampUnit(anchor.y) * (maxY - minY)
    };
  }
  function anchorFromPoint(point, viewport, size, margin = WIDGET_MARGIN) {
    const minX = margin;
    const minY = margin;
    const spanX = Math.max(0, viewport.width - size.width - margin * 2);
    const spanY = Math.max(0, viewport.height - size.height - margin * 2);
    return {
      x: spanX <= 0 ? 0 : clampUnit((point.x - minX) / spanX),
      y: spanY <= 0 ? 0 : clampUnit((point.y - minY) / spanY)
    };
  }
  function snapPoint(point, viewport, size, threshold = SNAP_PX, margin = WIDGET_MARGIN) {
    const minX = margin;
    const minY = margin;
    const maxX = Math.max(minX, viewport.width - size.width - margin);
    const maxY = Math.max(minY, viewport.height - size.height - margin);
    const x0 = axis(point.x, minX, maxX);
    const y0 = axis(point.y, minY, maxY);
    const nearLeft = x0 - minX <= threshold;
    const nearRight = maxX - x0 <= threshold;
    const nearTop = y0 - minY <= threshold;
    const nearBottom = maxY - y0 <= threshold;
    const x = nearLeft ? minX : nearRight ? maxX : x0;
    const y = nearTop ? minY : nearBottom ? maxY : y0;
    let edge = null;
    if (nearLeft && nearTop) edge = "top-left";
    else if (nearRight && nearTop) edge = "top-right";
    else if (nearLeft && nearBottom) edge = "bottom-left";
    else if (nearRight && nearBottom) edge = "bottom-right";
    else if (nearLeft) edge = "left";
    else if (nearRight) edge = "right";
    else if (nearTop) edge = "top";
    else if (nearBottom) edge = "bottom";
    return { point: { x, y }, edge };
  }
  function dragPoint(input) {
    return snapPoint({ x: input.origin.x + input.dx, y: input.origin.y + input.dy }, input.viewport, input.size);
  }
  var NUDGE = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 }
  };
  function nudgePoint(point, key, viewport, size, shift = false) {
    const delta = NUDGE[key];
    if (!delta) return null;
    const step = (shift ? 3 : 1) * NUDGE_PX;
    return snapPoint({ x: point.x + delta.x * step, y: point.y + delta.y * step }, viewport, size).point;
  }
  function asNumber(value, fallback) {
    const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  function parseWidgetAnchor(x, y) {
    return { x: clampUnit(asNumber(x, 1)), y: clampUnit(asNumber(y, 0)) };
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
    timelapseEnabled: false,
    timelapseIntervalSec: 10,
    timelapseFps: 12,
    timelapseTargetSec: 0,
    timelapseOverlayTime: true,
    timelapseOverlayDate: true,
    timelapseOverlayBlocks: true,
    timerSizeMode: "normal",
    timerScale: 1,
    dynamicBackground: true,
    backgroundIntensity: 70,
    backgroundMotion: "calm",
    backgroundStyle: "glass",
    showLyrics: false,
    timerPlacement: "floating",
    floatingScope: "lyrics",
    widgetExpanded: false,
    widgetX: 1,
    widgetY: 0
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
      timelapseEnabled: readBoolean(source.timelapseEnabled, DEFAULT_SETTINGS.timelapseEnabled),
      timelapseIntervalSec: readNumber(source.timelapseIntervalSec, DEFAULT_SETTINGS.timelapseIntervalSec, 2, 120),
      timelapseFps: readNumber(source.timelapseFps, DEFAULT_SETTINGS.timelapseFps, 1, 30),
      timelapseTargetSec: readNumber(source.timelapseTargetSec, DEFAULT_SETTINGS.timelapseTargetSec, 0, 180),
      timelapseOverlayTime: readBoolean(source.timelapseOverlayTime, DEFAULT_SETTINGS.timelapseOverlayTime),
      timelapseOverlayDate: readBoolean(source.timelapseOverlayDate, DEFAULT_SETTINGS.timelapseOverlayDate),
      timelapseOverlayBlocks: readBoolean(source.timelapseOverlayBlocks, DEFAULT_SETTINGS.timelapseOverlayBlocks),
      timerSizeMode: parseTimerSizeMode(source.timerSizeMode),
      dynamicBackground: readBoolean(source.dynamicBackground, DEFAULT_SETTINGS.dynamicBackground),
      backgroundIntensity: clampBackgroundIntensity(
        typeof source.backgroundIntensity === "number" ? source.backgroundIntensity : typeof source.backgroundIntensity === "string" ? Number(source.backgroundIntensity) : DEFAULT_SETTINGS.backgroundIntensity
      ),
      backgroundMotion: parseBackgroundMotion(source.backgroundMotion),
      backgroundStyle: parseBackgroundStyle(source.backgroundStyle),
      showLyrics: readBoolean(source.showLyrics, DEFAULT_SETTINGS.showLyrics),
      timerPlacement: parseTimerPlacement(source.timerPlacement),
      floatingScope: parseFloatingScope(source.floatingScope),
      widgetExpanded: readBoolean(source.widgetExpanded, DEFAULT_SETTINGS.widgetExpanded),
      widgetX: parseWidgetAnchor(source.widgetX, source.widgetY).x,
      widgetY: parseWidgetAnchor(source.widgetX, source.widgetY).y,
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
      const record2 = value;
      if (typeof record2.trackUri !== "string" || !record2.trackUri) continue;
      if (typeof record2.positionMs !== "number" || !Number.isFinite(record2.positionMs)) continue;
      bookmarks[uri] = { trackUri: record2.trackUri, positionMs: Math.max(0, Math.round(record2.positionMs)) };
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
        const prevActiveUri = state.phase === "focus" ? settings.focusPlaylistUri : settings.breakPlaylistUri;
        settings = sanitizeSettings({ ...settings, ...input && typeof input === "object" ? input : {} });
        config = toTimerConfig(settings);
        state = withConfig(state, config);
        saveSettings(deps.store, settings);
        persistTimer();
        const nextActiveUri = state.phase === "focus" ? settings.focusPlaylistUri : settings.breakPlaylistUri;
        if (state.status === "running" && prevActiveUri !== nextActiveUri) {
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
      const record2 = node;
      if (isPlaylist(record2)) {
        const uri = canonicalUri(record2.uri);
        const name = playlistName(record2);
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          playlists.push({ uri, name });
        }
        return;
      }
      if (Array.isArray(record2.items)) {
        for (const child of record2.items) visit(child);
      }
    };
    visit(root);
    return playlists;
  }
  function isPlaylist(record2) {
    const type = typeof record2.type === "string" ? record2.type : "";
    if (type === "folder" || type === "playlist-folder") return false;
    if (type === "playlist" || type === "playlist-v2") return true;
    return typeof record2.uri === "string" && record2.uri.includes(":playlist:");
  }
  function canonicalUri(value) {
    if (typeof value !== "string") return null;
    const normalized = normalizePlaylistUri(value);
    if (!normalized) return null;
    return normalized;
  }
  function playlistName(record2) {
    if (typeof record2.name === "string" && record2.name.trim()) return record2.name.trim();
    if (typeof record2.title === "string" && record2.title.trim()) return record2.title.trim();
    const metadata = record2.metadata;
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

  // src/playback/transport.ts
  function formatTrackTime(ms) {
    const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1e3));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total % 3600 / 60);
    const seconds = total % 60;
    const ss = String(seconds).padStart(2, "0");
    if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${ss}`;
    return `${minutes}:${ss}`;
  }
  function clampUnit2(value) {
    if (!Number.isFinite(value)) return 0;
    return Math.min(1, Math.max(0, value));
  }
  function seekRatio(positionMs, durationMs) {
    if (!Number.isFinite(durationMs) || durationMs <= 0) return 0;
    const position = Number.isFinite(positionMs) ? positionMs : 0;
    return clampUnit2(position / durationMs);
  }
  function positionFromRatio(ratio, durationMs) {
    if (!Number.isFinite(durationMs) || durationMs <= 0) return 0;
    return Math.round(clampUnit2(ratio) * durationMs);
  }
  function pointerRatio(client, origin, span) {
    if (!Number.isFinite(client) || !Number.isFinite(origin) || !Number.isFinite(span) || span <= 0) return 0;
    return clampUnit2((client - origin) / span);
  }
  function nudgePosition(positionMs, durationMs, deltaMs) {
    const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
    const position = Number.isFinite(positionMs) ? positionMs : 0;
    const delta = Number.isFinite(deltaMs) ? deltaMs : 0;
    return Math.min(duration, Math.max(0, Math.round(position + delta)));
  }
  function nextRepeat(mode) {
    if (mode === "off") return "context";
    if (mode === "context") return "track";
    return "off";
  }
  function repeatFromCode(code) {
    if (code === 1) return "context";
    if (code === 2) return "track";
    return "off";
  }
  function repeatToCode(mode) {
    if (mode === "context") return 1;
    if (mode === "track") return 2;
    return 0;
  }
  function clampVolume(value) {
    if (!Number.isFinite(value)) return 0;
    return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
  }
  function trackTitle(item) {
    const title = item?.metadata?.title ?? item?.name ?? "";
    const trimmed = title.trim();
    return trimmed || "Nothing playing";
  }
  function trackArtist(item) {
    const named = item?.metadata?.artist_name || item?.metadata?.album_artist_name || "";
    if (named.trim()) return named.trim();
    return (item?.artists ?? []).map((artist) => artist.name?.trim()).filter((name) => Boolean(name)).join(", ");
  }
  function durationFromItem(item, fallbackMs = 0) {
    const fromItem = item?.duration?.milliseconds;
    if (typeof fromItem === "number" && Number.isFinite(fromItem) && fromItem > 0) return fromItem;
    const meta = Number(item?.metadata?.duration);
    if (Number.isFinite(meta) && meta > 0) return meta;
    return Number.isFinite(fallbackMs) && fallbackMs > 0 ? fallbackMs : 0;
  }

  // src/platform/music.ts
  var EMPTY = {
    title: "Nothing playing",
    artist: "",
    coverUrl: null,
    positionMs: 0,
    durationMs: 0,
    playing: false,
    shuffle: false,
    repeat: "off",
    liked: null,
    volume: 0,
    canSeek: false,
    canSkip: false,
    canShuffle: false,
    canRepeat: false,
    canLike: false,
    canVolume: false
  };
  function createMusicPort() {
    let liked = null;
    let likedFor = "";
    const refreshLiked = (uri) => {
      if (!uri || uri === likedFor) return;
      likedFor = uri;
      liked = null;
      const getHeart = Spicetify?.Platform?.PlayerAPI?.getHeart;
      if (!getHeart) return;
      void Promise.resolve().then(() => getHeart()).then((value) => {
        if (likedFor === uri && typeof value === "boolean") liked = value;
      }).catch(() => void 0);
    };
    return {
      read() {
        try {
          const player = Spicetify?.Player;
          const item = player?.data?.item;
          const uri = item?.uri ?? "";
          refreshLiked(uri);
          const durationMs = durationFromItem(item, numberOr(player?.getDuration?.(), 0));
          const positionMs = Math.min(durationMs || Number.MAX_SAFE_INTEGER, Math.max(0, numberOr(player?.getProgress?.(), 0)));
          return {
            title: trackTitle(item),
            artist: trackArtist(item),
            coverUrl: pickCoverUrl([
              item?.metadata?.image_xlarge_url,
              item?.metadata?.image_large_url,
              item?.metadata?.image_url,
              item?.images?.[0]?.url
            ]),
            positionMs: durationMs > 0 ? Math.min(durationMs, positionMs) : positionMs,
            durationMs,
            playing: player?.isPlaying?.() === true,
            shuffle: player?.getShuffle?.() === true,
            repeat: repeatFromCode(numberOr(player?.getRepeat?.(), 0)),
            liked,
            volume: clampVolume(numberOr(player?.getVolume?.(), 0)),
            canSeek: typeof player?.seek === "function",
            canSkip: typeof player?.next === "function" && typeof player?.back === "function",
            canShuffle: typeof player?.setShuffle === "function",
            canRepeat: typeof player?.setRepeat === "function",
            canLike: typeof Spicetify?.Platform?.PlayerAPI?.toggleHeart === "function",
            canVolume: typeof player?.setVolume === "function"
          };
        } catch (error) {
          console.error("[study-mode] could not read playback", error);
          return EMPTY;
        }
      },
      previous() {
        call(() => Spicetify?.Player?.back?.());
      },
      toggle() {
        call(() => {
          const player = Spicetify?.Player;
          if (!player) return;
          if (player.isPlaying?.()) player.pause();
          else player.play();
        });
      },
      next() {
        call(() => Spicetify?.Player?.next?.());
      },
      seek(positionMs) {
        call(() => Spicetify?.Player?.seek?.(Math.max(0, Math.round(positionMs))));
      },
      shuffle() {
        call(() => {
          const player = Spicetify?.Player;
          if (!player?.setShuffle) return;
          player.setShuffle(player.getShuffle?.() !== true);
        });
      },
      repeat() {
        call(() => {
          const player = Spicetify?.Player;
          if (!player?.setRepeat) return;
          const mode = repeatFromCode(numberOr(player.getRepeat?.(), 0));
          player.setRepeat(repeatToCode(nextRepeat(mode)));
        });
      },
      like() {
        const toggleHeart = Spicetify?.Platform?.PlayerAPI?.toggleHeart;
        if (!toggleHeart) return;
        void Promise.resolve().then(() => toggleHeart()).then((value) => {
          if (typeof value === "boolean") liked = value;
          else if (liked != null) liked = !liked;
        }).catch((error) => {
          console.error("[study-mode] like failed", error);
        });
      },
      setVolume(level) {
        call(() => Spicetify?.Player?.setVolume(clampVolume(level)));
      },
      watchProgress(listener) {
        const player = Spicetify?.Player;
        if (!player?.addEventListener || !player.removeEventListener) return () => void 0;
        const wrapped = () => listener();
        try {
          player.addEventListener("onprogress", wrapped);
        } catch {
          return () => void 0;
        }
        return () => {
          try {
            player.removeEventListener("onprogress", wrapped);
          } catch {
          }
        };
      }
    };
  }
  function numberOr(value, fallback) {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }
  function call(run) {
    try {
      run();
    } catch (error) {
      console.error("[study-mode] playback control failed", error);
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

  // src/lyrics/loader.ts
  var NONE = { sync: "none", lines: [], provider: "" };
  function createLyricLoader(load) {
    let uri = "";
    let page = NONE;
    let status = "idle";
    return {
      status: () => status,
      page: () => page,
      uri: () => uri,
      ensure(next) {
        const requested = next.trim();
        if (!requested) {
          uri = "";
          page = NONE;
          status = "missing";
          return;
        }
        if (requested === uri && (status === "loading" || status === "ready" || status === "missing")) return;
        uri = requested;
        page = NONE;
        status = "loading";
        void load(requested).then((loaded) => {
          if (uri !== requested) return;
          page = loaded;
          status = loaded.sync === "none" ? "missing" : "ready";
        }).catch(() => {
          if (uri !== requested) return;
          page = NONE;
          status = "error";
        });
      }
    };
  }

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

  // src/lyrics/page.ts
  var EMPTY2 = { sync: "none", lines: [], provider: "" };
  var NOTE = /^[\s♪♫♩♬🎵🎶•.·♪]+$/u;
  function spotifyTrackId(uri) {
    const match = /^spotify:track:([A-Za-z0-9]+)$/.exec(uri.trim());
    return match?.[1] ?? null;
  }
  function parseSpotifyLyrics(payload) {
    const root = record(payload);
    const lyrics = record(root?.lyrics) ?? root;
    if (!lyrics) return EMPTY2;
    const rawLines = Array.isArray(lyrics.lines) ? lyrics.lines : [];
    const provider = text(lyrics.providerDisplayName) || text(lyrics.provider);
    const parsed = rawLines.map((line, index) => parseLine(line, rawLines[index + 1])).filter((line) => line.text.length > 0);
    if (parsed.length === 0 || parsed.every((line) => NOTE.test(line.text))) {
      return parsed.length === 0 && !lyrics.syncType ? EMPTY2 : { sync: "instrumental", lines: [], provider };
    }
    const syncType = text(lyrics.syncType);
    const wordTimed = parsed.some((line) => line.words.length > 0);
    let sync = "line";
    if (syncType === "UNSYNCED") sync = "static";
    else if (wordTimed && (syncType === "SYLLABLE_SYNCED" || syncType === "LINE_SYNCED" || syncType === "")) sync = "word";
    else if (syncType !== "LINE_SYNCED" && syncType !== "SYLLABLE_SYNCED" && parsed.every((line) => line.startMs === 0)) sync = "static";
    if (sync === "static") {
      return { sync, lines: parsed.map((line) => ({ ...line, startMs: 0, endMs: 0, words: [] })), provider };
    }
    return { sync, lines: parsed, provider };
  }
  function lineSeekMs(line) {
    if (!Number.isFinite(line.startMs)) return 0;
    return Math.max(0, Math.round(line.startMs));
  }
  function parseLine(value, next) {
    const line = record(value);
    const following = record(next);
    const wordsText = text(line?.words);
    const startMs = millis(line?.startTimeMs);
    const statedEnd = millis(line?.endTimeMs);
    const nextStart = millis(following?.startTimeMs);
    const endMs = statedEnd > startMs ? statedEnd : nextStart > startMs ? nextStart : startMs;
    const syllables = Array.isArray(line?.syllables) ? line.syllables : [];
    return { text: wordsText.trim(), startMs, endMs, words: splitSyllables(wordsText, syllables, endMs) };
  }
  function splitSyllables(words, syllables, lineEndMs) {
    let cursor = 0;
    const pieces = [];
    for (const syllable of syllables) {
      const item = record(syllable);
      if (!item) continue;
      const count = Math.max(0, Math.round(millis(item.numChars ?? item.charsCount)));
      const startMs = millis(item.startTimeMs);
      const endMs = millis(item.endTimeMs);
      if (count === 0 || !Number.isFinite(startMs)) continue;
      const text2 = words.slice(cursor, cursor + count);
      cursor += count;
      if (!text2) continue;
      pieces.push({ text: text2, startMs, endMs: endMs > startMs ? endMs : lineEndMs });
    }
    return pieces;
  }
  function record(value) {
    return value && typeof value === "object" ? value : null;
  }
  function text(value) {
    return typeof value === "string" ? value : "";
  }
  function millis(value) {
    const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
    return Number.isFinite(parsed) ? parsed : 0;
  }

  // src/platform/lyrics.ts
  var MISSING = { sync: "none", lines: [], provider: "" };
  async function fetchSpotifyLyrics(uri) {
    const id = spotifyTrackId(uri);
    const cosmos = Spicetify?.CosmosAsync;
    if (!id || !cosmos?.get) return MISSING;
    const urls = [
      `https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}?format=json&vocalRemoval=false&market=from_token`,
      `wg://lyrics/v1/track/${id}`
    ];
    for (const url of urls) {
      try {
        const payload = await cosmos.get(url);
        const page = parseSpotifyLyrics(payload);
        if (page.sync !== "none") return page;
      } catch {
      }
    }
    return MISSING;
  }

  // src/ui/dynamic-bg.ts
  function readBackgroundFrame(doc, settings) {
    const style = doc.documentElement.style;
    const color = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
    const item = Spicetify?.Player?.data?.item;
    let musicPlaying = false;
    try {
      musicPlaying = Spicetify?.Player?.isPlaying?.() ?? false;
    } catch {
      musicPlaying = false;
    }
    return {
      enabled: settings.dynamicBackground,
      trackKey: item?.uri ?? "",
      colors: [color("--study-bg", "#121212"), color("--study-accent", "#1db954"), color("--study-muted", "#535353")],
      coverUrl: pickCoverUrl([
        item?.metadata?.image_xlarge_url,
        item?.metadata?.image_large_url,
        item?.metadata?.image_url,
        item?.images?.[0]?.url
      ]),
      musicPlaying,
      reducedMotion: doc.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches === true,
      motion: settings.backgroundMotion,
      intensity: settings.backgroundIntensity,
      style: settings.backgroundStyle
    };
  }
  function mountDynamicBackground(host) {
    const root = host.ownerDocument.createElement("div");
    root.className = "study-mode-bg";
    root.setAttribute("aria-hidden", "true");
    const art = [createArt(host), createArt(host)];
    const blobs = [0, 1, 2].map(() => {
      const blob = host.ownerDocument.createElement("span");
      blob.className = "study-mode-bg-blob";
      return blob;
    });
    const scrim = host.ownerDocument.createElement("span");
    scrim.className = "study-mode-bg-scrim";
    const sheen = host.ownerDocument.createElement("span");
    sheen.className = "study-mode-bg-sheen";
    root.append(...art, ...blobs, scrim, sheen);
    host.prepend(root);
    let shown = 0;
    let cover = "";
    let signature = "";
    return {
      update(input) {
        const look = backgroundLook(input);
        const nextSignature = `${input.enabled}|${input.visible}|${input.trackKey}|${input.colors.join(",")}|${input.coverUrl ?? ""}|${look.style}|${look.animate}|${look.durationSec}|${look.scrim}|${look.artOpacity}|${look.blurPx}|${look.blobOpacity}|${look.crossfadeMs}`;
        if (nextSignature === signature) return;
        signature = nextSignature;
        root.dataset.signature = nextSignature;
        root.hidden = !input.enabled;
        root.classList.toggle("is-moving", look.animate);
        root.classList.toggle("is-glass", look.style === "glass");
        root.classList.toggle("is-blur", look.style === "blur");
        root.style.setProperty("--study-bg-duration", `${look.durationSec || 34}s`);
        root.style.setProperty("--study-bg-scrim", String(look.scrim));
        root.style.setProperty("--study-bg-blur", `${look.blurPx}px`);
        root.style.setProperty("--study-bg-fade", `${look.crossfadeMs}ms`);
        paintBlobs(blobs, look);
        paintCover(art, input, look, () => shown, (next) => {
          shown = next;
        }, () => cover, (next) => {
          cover = next;
        });
      },
      destroy() {
        root.remove();
      }
    };
  }
  function createArt(host) {
    const image = host.ownerDocument.createElement("img");
    image.className = "study-mode-bg-art";
    image.alt = "";
    image.draggable = false;
    return image;
  }
  function paintBlobs(blobs, look) {
    blobs.forEach((blob, index) => {
      const spec = look.blobs[index];
      if (!spec) return;
      blob.style.setProperty("--blob-color", spec.color);
      blob.style.setProperty("--blob-x", `${spec.x}%`);
      blob.style.setProperty("--blob-y", `${spec.y}%`);
      blob.style.setProperty("--blob-size", `${spec.size}%`);
      blob.style.opacity = String(look.blobOpacity);
    });
  }
  function paintCover(art, input, look, getShown, setShown, getCover, setCover) {
    const nextUrl = input.enabled && input.coverUrl ? input.coverUrl : "";
    art.forEach((image) => {
      image.style.opacity = "0";
    });
    if (!nextUrl) {
      setCover("");
      return;
    }
    if (nextUrl !== getCover()) {
      const incoming = 1 - getShown();
      const image = art[incoming];
      if (image) {
        image.src = nextUrl;
        image.style.opacity = String(look.artOpacity);
      }
      setShown(incoming);
      setCover(nextUrl);
      return;
    }
    const current = art[getShown()];
    if (current) current.style.opacity = String(look.artOpacity);
  }

  // src/lyrics/perform.ts
  var INTERLUDE_GAP_MS = 3e3;
  function clamp01(value) {
    if (!Number.isFinite(value)) return 0;
    return Math.min(1, Math.max(0, value));
  }
  function progressAt(positionMs, startMs, endMs) {
    if (!Number.isFinite(positionMs)) return 0;
    const span = endMs - startMs;
    if (!Number.isFinite(span) || span <= 0) return positionMs >= endMs ? 1 : 0;
    return clamp01((positionMs - startMs) / span);
  }
  function wordFill(progress) {
    return -20 + 120 * clamp01(progress);
  }
  function lineFill(progress) {
    return clamp01(progress) * 100;
  }
  function distanceBlur(distance) {
    if (!Number.isFinite(distance) || distance <= 0) return 0;
    const multiplier = 1.25;
    const cap = multiplier * 5 + multiplier * 0.465;
    return Math.min(multiplier * distance, cap);
  }
  function scrollAnchor(lineTop, lineHeight, viewHeight) {
    if (!Number.isFinite(lineTop) || !Number.isFinite(viewHeight) || viewHeight <= 0) return 0;
    const height = Number.isFinite(lineHeight) ? lineHeight : 0;
    return lineTop - (viewHeight / 2 - height / 2) + 30;
  }
  var WORD_SCALE = [
    { t: 0, v: 0.95 },
    { t: 0.7, v: 1.0505 },
    { t: 1, v: 1 }
  ];
  var WORD_LIFT = [
    { t: 0, v: 0.01 },
    { t: 0.9, v: -1 / 60 },
    { t: 1, v: 0 }
  ];
  var WORD_GLOW = [
    { t: 0, v: 0 },
    { t: 0.15, v: 1 },
    { t: 0.6, v: 1 },
    { t: 1, v: 0 }
  ];
  var DOT_SCALE = [
    { t: 0, v: 0.75 },
    { t: 0.7, v: 1.05 },
    { t: 1, v: 1 }
  ];
  var DOT_OPACITY = [
    { t: 0, v: 0.35 },
    { t: 0.6, v: 1 },
    { t: 1, v: 1 }
  ];
  function sampleCurve(points, x) {
    if (points.length === 0) return 0;
    const at = Number.isFinite(x) ? x : 0;
    if (at <= points[0].t) return points[0].v;
    const last = points[points.length - 1];
    if (at >= last.t) return last.v;
    for (let index = 1; index < points.length; index += 1) {
      const next = points[index];
      if (at <= next.t) {
        const prev = points[index - 1];
        const span = next.t - prev.t;
        const mix2 = span === 0 ? 0 : (at - prev.t) / span;
        return prev.v + (next.v - prev.v) * mix2;
      }
    }
    return last.v;
  }
  function wordPose(progress) {
    const amount = clamp01(progress);
    return {
      fill: wordFill(amount),
      scale: sampleCurve(WORD_SCALE, amount),
      lift: sampleCurve(WORD_LIFT, amount),
      glow: sampleCurve(WORD_GLOW, amount)
    };
  }
  function dotPose(progress) {
    const amount = clamp01(progress);
    return { scale: sampleCurve(DOT_SCALE, amount), opacity: sampleCurve(DOT_OPACITY, amount) };
  }
  function createSpring(value, frequency = 0.88, damping = 0.64) {
    return { p: value, v: 0, g: value, f: frequency, d: damping };
  }
  function stepSpring(spring, dt) {
    if (!Number.isFinite(dt) || dt <= 0 || spring.f <= 0) return spring.p;
    const f = spring.f * 2 * Math.PI;
    const d = spring.d;
    const g = spring.g;
    const o = spring.p - g;
    let p = spring.p;
    let v = spring.v;
    if (Math.abs(d - 1) < 1e-6) {
      const q = Math.exp(-f * dt);
      const w = dt * q;
      p = o * (q + w * f) + v * w + g;
      v = v * (q - w * f) - o * (w * f * f);
    } else if (d < 1) {
      const q = Math.exp(-d * f * dt);
      const c = Math.sqrt(1 - d * d);
      const i = Math.cos(dt * f * c);
      const j = Math.sin(dt * f * c);
      const z = c > 1e-5 ? j / c : dt * f;
      const y = f * c > 1e-5 ? j / (f * c) : dt;
      p = (o * (i + z * d) + v * y) * q + g;
      v = (v * (i - z * d) - o * (z * f)) * q;
    } else {
      const c = Math.sqrt(d * d - 1);
      const r1 = -f * (d + c);
      const r2 = -f * (d - c);
      const co2 = (v - o * r1) / (2 * f * c);
      const co1 = Math.exp(r1 * dt) * (o - co2);
      p = co1 + co2 * Math.exp(r2 * dt) + g;
      v = co1 * r1 + co2 * Math.exp(r2 * dt) * r2;
    }
    spring.p = p;
    spring.v = v;
    return p;
  }
  function interludeDots(startMs, endMs) {
    const total = Math.max(0, endMs - startMs);
    const pad = -550;
    const base = total / 3;
    const origin = startMs;
    const first = Math.max(origin, origin + base + pad / 3);
    const second = Math.max(first, origin + base * 2 + pad * 2 / 3);
    const third = Math.max(second, origin + total + pad);
    return [
      { startMs: origin, endMs: first },
      { startMs: first, endMs: second },
      { startMs: second, endMs: third }
    ];
  }
  function stageLines(page) {
    if (page.sync !== "line" && page.sync !== "word") {
      return page.lines.map((line) => stageFrom(line, false));
    }
    const staged = [];
    const first = page.lines[0];
    if (first && first.startMs >= INTERLUDE_GAP_MS) staged.push(dotStage(0, first.startMs));
    for (let index = 0; index < page.lines.length; index += 1) {
      const line = page.lines[index];
      staged.push(stageFrom(line, false));
      if (line.backgroundWords && line.backgroundWords.length > 0) {
        staged.push({
          text: line.backgroundWords.map((word) => word.text).join(""),
          startMs: line.backgroundWords[0]?.startMs ?? line.startMs,
          endMs: line.backgroundWords[line.backgroundWords.length - 1]?.endMs ?? line.endMs,
          words: line.backgroundWords,
          dots: false,
          background: true,
          opposite: line.opposite === true
        });
      }
      const next = page.lines[index + 1];
      if (next && next.startMs - line.endMs >= INTERLUDE_GAP_MS) staged.push(dotStage(line.endMs, next.startMs));
    }
    return staged;
  }
  function stageFrom(line, dots) {
    return {
      text: line.text,
      startMs: line.startMs,
      endMs: line.endMs,
      words: line.words,
      dots,
      background: line.background === true,
      opposite: line.opposite === true
    };
  }
  function dotStage(startMs, endMs) {
    const dots = interludeDots(startMs, endMs);
    return {
      text: "",
      startMs,
      endMs,
      words: dots.map((dot) => ({ text: "\u2022", startMs: dot.startMs, endMs: dot.endMs })),
      dots: true,
      background: false,
      opposite: false
    };
  }

  // src/ui/lyric-panel.ts
  function mountLyricPanel(doc, onSeek) {
    const root = doc.createElement("section");
    root.className = "study-mode-lyrics-panel";
    root.hidden = true;
    root.setAttribute("aria-label", "Lyrics");
    const note = doc.createElement("p");
    note.className = "study-mode-lyrics-note";
    const scroller = doc.createElement("div");
    scroller.className = "study-mode-lyric-scroll";
    const credit = doc.createElement("p");
    credit.className = "study-mode-lyrics-credit";
    root.append(note, scroller, credit);
    let signature = "";
    let rows = [];
    let feed = null;
    let reported = Number.NaN;
    let clockPos = 0;
    let clockAt = 0;
    let running = false;
    let frame = 0;
    let lastFrame = 0;
    let scrollSpring = createSpring(0, 1.1, 1);
    let userScrollAt = 0;
    let writingScroll = false;
    let measuredFor = -2;
    let lineTops = [];
    let lineHeights = [];
    scroller.addEventListener("wheel", () => {
      userScrollAt = performance.now();
    }, { passive: true });
    scroller.addEventListener("pointerdown", () => {
      userScrollAt = performance.now();
    });
    scroller.addEventListener("scroll", () => {
      if (!writingScroll) scrollSpring.p = scroller.scrollTop;
    });
    const measure = () => {
      lineTops = rows.map((row) => row.element.offsetTop);
      lineHeights = rows.map((row) => row.element.offsetHeight);
      measuredFor = -2;
    };
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => {
      if (rows.length > 0) measure();
    }) : null;
    resizeObserver?.observe(scroller);
    const rebuild = (state) => {
      scroller.replaceChildren();
      const staged = stageLines(state.page);
      const seekable = state.page.sync === "line" || state.page.sync === "word";
      const lineMode = state.page.sync === "line";
      rows = staged.map((line) => {
        const row = doc.createElement(seekable && !line.dots ? "button" : "div");
        row.className = "study-mode-lyric-line";
        if (line.dots) row.classList.add("is-dots");
        if (line.background) row.classList.add("is-background");
        if (line.opposite) row.classList.add("is-opposite");
        if (lineMode && !line.dots) row.classList.add("is-line-fill");
        if (state.page.sync === "static") row.classList.add("is-static");
        if (row instanceof HTMLButtonElement) {
          row.type = "button";
          row.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            onSeek(lineSeekMs(line));
          });
        }
        const words = [];
        if (line.dots) {
          for (const word of line.words) {
            const dot = doc.createElement("span");
            dot.className = "study-mode-lyric-dot";
            dot.setAttribute("aria-hidden", "true");
            row.append(dot);
            words.push(wordView(dot, word.startMs, word.endMs, true));
          }
        } else if (lineMode || line.words.length === 0) {
          row.textContent = line.text;
        } else {
          for (const word of line.words) {
            const piece = doc.createElement("span");
            piece.className = "study-mode-lyric-word";
            piece.textContent = word.text;
            row.append(piece);
            words.push(wordView(piece, word.startMs, word.endMs, false));
          }
        }
        scroller.append(row);
        return { element: row, line, words, lineFill: lineMode && !line.dots };
      });
      measure();
    };
    const paint = (positionMs, dt, reduced) => {
      if (rows.length === 0) return;
      let active = -1;
      for (let index = 0; index < rows.length; index += 1) {
        if (rows[index].line.startMs <= positionMs) active = index;
        else break;
      }
      const animated = feed?.page.sync === "line" || feed?.page.sync === "word";
      if (animated && active !== measuredFor) {
        rows.forEach((row, index) => {
          const distance = active < 0 ? index + 1 : Math.abs(index - active);
          const blur = reduced ? 0 : distanceBlur(distance);
          row.element.style.setProperty("--line-blur", `${blur.toFixed(2)}px`);
          row.element.classList.toggle("is-active", index === active);
          row.element.classList.toggle("is-sung", active >= 0 && index < active);
          if (row.element instanceof HTMLButtonElement) {
            if (index === active) row.element.setAttribute("aria-current", "true");
            else row.element.removeAttribute("aria-current");
          }
          if (index !== active) poseRow(row, active >= 0 && index < active ? row.line.endMs : row.line.startMs - 1, 0, true, false);
        });
        measuredFor = active;
      }
      if (animated && active >= 0) {
        const row = rows[active];
        if (row) poseRow(row, positionMs, dt, reduced, true);
      }
      if (!animated || active < 0) return;
      const now = performance.now();
      if (now - userScrollAt < 750) return;
      const viewHeight = scroller.clientHeight;
      const target = Math.max(0, scrollAnchor(lineTops[active] ?? 0, lineHeights[active] ?? 0, viewHeight));
      const next = reduced ? target : chase(scrollSpring, target, dt);
      if (Math.abs(next - scroller.scrollTop) < 0.5) return;
      writingScroll = true;
      scroller.scrollTop = next;
      writingScroll = false;
    };
    const tick2 = (now) => {
      if (!running || !feed?.visible) {
        running = false;
        return;
      }
      const dt = lastFrame === 0 ? 0.016 : Math.min(0.05, (now - lastFrame) / 1e3);
      lastFrame = now;
      const stalled = !feed.playing || now - clockAt > 450;
      const position = stalled ? feed.positionMs : clockPos + (now - clockAt);
      paint(position, dt, false);
      frame = requestAnimationFrame(tick2);
    };
    const start3 = () => {
      if (running) return;
      running = true;
      lastFrame = 0;
      frame = requestAnimationFrame(tick2);
    };
    const stop = () => {
      running = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    return {
      element: root,
      update(state) {
        feed = state;
        root.hidden = !state.visible;
        if (!state.visible) {
          stop();
          return;
        }
        const nextSignature = `${state.trackUri}|${state.status}|${state.page.sync}|${state.page.lines.length}|${state.page.lines[0]?.startMs ?? ""}|${state.page.provider}`;
        note.textContent = statusCopy(state);
        note.hidden = note.textContent.length === 0;
        credit.textContent = state.page.provider;
        credit.hidden = state.page.provider.length === 0 || state.status !== "ready";
        if (nextSignature !== signature) {
          signature = nextSignature;
          rebuild(state);
          scrollSpring = createSpring(0, 1.1, 1);
        }
        if (state.positionMs !== reported) {
          reported = state.positionMs;
          clockPos = state.positionMs;
          clockAt = performance.now();
        }
        const animate = !state.reducedMotion && (state.page.sync === "line" || state.page.sync === "word");
        if (animate) start3();
        else {
          stop();
          paint(state.positionMs, 0, true);
        }
      },
      destroy() {
        stop();
        resizeObserver?.disconnect();
        root.remove();
      }
    };
  }
  function wordView(element, startMs, endMs, dot) {
    return {
      element,
      startMs,
      endMs,
      scale: createSpring(dot ? 0.75 : 0.95, dot ? 0.7 : 0.88, dot ? 0.6 : 0.64),
      lift: createSpring(0, 1.45, 0.4),
      glow: createSpring(0, 1.18, 0.56),
      dot
    };
  }
  function poseRow(row, positionMs, dt, reduced, live) {
    if (row.lineFill) writeFill(row.element, lineFill(progressAt(positionMs, row.line.startMs, row.line.endMs)));
    for (const word of row.words) {
      const amount = progressAt(positionMs, word.startMs, word.endMs);
      if (word.dot) {
        const pose = dotPose(amount);
        const scale = live && !reduced ? chase(word.scale, pose.scale, dt) : pose.scale;
        word.element.style.setProperty("--scale", scale.toFixed(3));
        word.element.style.setProperty("--dot-opacity", pose.opacity.toFixed(3));
      } else {
        const pose = wordPose(amount);
        const scale = live && !reduced ? chase(word.scale, pose.scale, dt) : pose.scale;
        const lift = live && !reduced ? chase(word.lift, pose.lift, dt) : pose.lift;
        const glow = live && !reduced ? chase(word.glow, pose.glow, dt) : pose.glow;
        writeFill(word.element, pose.fill);
        word.element.style.setProperty("--scale", scale.toFixed(3));
        word.element.style.setProperty("--lift", `${(lift * 18).toFixed(2)}px`);
        word.element.style.setProperty("--glow", `${(4 + 8 * glow).toFixed(1)}px`);
      }
    }
  }
  function chase(spring, goal, dt) {
    spring.g = goal;
    return dt <= 0 ? goal : stepSpring(spring, dt);
  }
  function writeFill(element, percent) {
    element.style.setProperty("--fill", `${percent.toFixed(2)}%`);
  }
  function statusCopy(state) {
    if (state.status === "loading") return "Loading lyrics\u2026";
    if (state.status === "error") return "Couldn't load lyrics for this song.";
    if (state.status === "missing" || state.page.sync === "none") return "No lyrics for this song.";
    if (state.page.sync === "instrumental") return "Instrumental";
    if (state.page.sync === "static") return "These lyrics aren't synced to the music.";
    return "";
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
    previous: svg(`<path d="M13.2 3.2v9.6L5.6 8l7.6-4.8zM3.4 3.2h2v9.6h-2z"/>`),
    next: svg(`<path d="M2.8 3.2v9.6L10.4 8 2.8 3.2zM10.8 3.2h2v9.6h-2z"/>`),
    shuffle: svg(
      `<path d="M2 4.2h2.2l6.2 7.6H13M2 11.8h2.2l1.6-2M10.2 4.2H13M11.4 2.8 13 4.2 11.4 5.6M11.4 10.4 13 11.8l-1.6 1.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    repeat: svg(
      `<path d="M3 8a5 5 0 0 1 8.2-3.8M13 8a5 5 0 0 1-8.2 3.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M10.2 2.6 11.6 4.2 9.6 4.8M5.8 13.4 4.4 11.8 6.4 11.2"/>`
    ),
    repeatOne: svg(
      `<path d="M3 8a5 5 0 0 1 8.2-3.8M13 8a5 5 0 0 1-8.2 3.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M8 6.2v4.2M6.8 7.1 8 6.2"/>`
    ),
    heart: svg(
      `<path d="M8 13.2S2.6 9.6 2.6 6.2A2.7 2.7 0 0 1 8 5.2a2.7 2.7 0 0 1 5.4 1c0 3.4-5.4 7-5.4 7z" fill="none" stroke="currentColor" stroke-width="1.3"/>`
    ),
    heartFilled: svg(`<path d="M8 13.2S2.6 9.6 2.6 6.2A2.7 2.7 0 0 1 8 5.2a2.7 2.7 0 0 1 5.4 1c0 3.4-5.4 7-5.4 7z"/>`),
    volume: svg(
      `<path d="M3 6.2h2.2L8.2 3.6v8.8L5.2 9.8H3zM10 6.2a2.6 2.6 0 0 1 0 3.6M11.6 4.6a4.6 4.6 0 0 1 0 6.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`
    ),
    volumeMuted: svg(
      `<path d="M3 6.2h2.2L8.2 3.6v8.8L5.2 9.8H3zM10.2 6.4l3.2 3.2M13.4 6.4l-3.2 3.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`
    ),
    lyrics: svg(
      `<path d="M3 3.2h10v9.6H3z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5 6h6M5 8.2h6M5 10.4h3.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`
    ),
    collapse: svg(
      `<path d="M6 2v4H2M10 2v4h4M14 10h-4v4M2 10h4v4" fill="none" stroke="currentColor" stroke-width="1.6"/>`
    ),
    expand: svg(
      `<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6"/>`
    ),
    gear: svg(
      `<path d="M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z"/><path d="M6.7 1.6h2.6l.3 1.5c.3.1.6.2.9.4l1.4-.6 1.3 2.2-1.1 1.1c.1.3.1.6.1.9s0 .6-.1.9l1.1 1.1-1.3 2.2-1.4-.6c-.3.2-.6.3-.9.4l-.3 1.5H6.7l-.3-1.5c-.3-.1-.6-.2-.9-.4l-1.4.6-1.3-2.2 1.1-1.1A3.6 3.6 0 0 1 3.6 8c0-.3 0-.6.1-.9L2.6 6.1 3.9 3.9l1.4.6c.3-.2.6-.3.9-.4l.5-2.5z"/>`
    )
  };

  // src/ui/now-playing.ts
  var SEEK_STEP_MS = 5e3;
  function mountNowPlaying(doc, port) {
    const root = doc.createElement("section");
    root.className = "study-mode-player";
    root.setAttribute("aria-label", "Playback");
    const meta = doc.createElement("div");
    meta.className = "study-mode-track";
    const cover = doc.createElement("img");
    cover.className = "study-mode-cover";
    cover.alt = "";
    cover.hidden = true;
    const names = doc.createElement("div");
    names.className = "study-mode-track-names";
    const title = doc.createElement("p");
    title.className = "study-mode-track-title";
    const artist = doc.createElement("p");
    artist.className = "study-mode-track-artist";
    names.append(title, artist);
    meta.append(cover, names);
    const controls = doc.createElement("div");
    controls.className = "study-mode-transport";
    const shuffle = iconButton(doc, "Shuffle", ICONS.shuffle, () => port.shuffle());
    const previous = iconButton(doc, "Previous track", ICONS.previous, () => port.previous());
    const play = iconButton(doc, "Play music", ICONS.play, () => port.toggle());
    play.classList.add("study-mode-play");
    const next = iconButton(doc, "Next track", ICONS.next, () => port.next());
    const repeat = iconButton(doc, "Repeat", ICONS.repeat, () => port.repeat());
    const like = iconButton(doc, "Save to Liked Songs", ICONS.heart, () => port.like());
    controls.append(shuffle, previous, play, next, repeat, like);
    setIcon(play, "play", ICONS.play);
    setIcon(repeat, "off", ICONS.repeat);
    setIcon(like, "unliked", ICONS.heart);
    const times = doc.createElement("div");
    times.className = "study-mode-times";
    const elapsed = doc.createElement("span");
    const total = doc.createElement("span");
    const seek = doc.createElement("div");
    seek.className = "study-mode-seek";
    seek.tabIndex = 0;
    seek.setAttribute("role", "slider");
    seek.setAttribute("aria-label", "Song position");
    seek.setAttribute("aria-valuemin", "0");
    const seekFill = doc.createElement("span");
    seekFill.className = "study-mode-seek-fill";
    const seekThumb = doc.createElement("span");
    seekThumb.className = "study-mode-seek-thumb";
    seekThumb.setAttribute("aria-hidden", "true");
    seekFill.style.transform = "scaleX(0)";
    seekThumb.style.left = "0%";
    seek.append(seekFill, seekThumb);
    times.append(elapsed, seek, total);
    const volumeRow = doc.createElement("label");
    volumeRow.className = "study-mode-volume";
    const volumeIcon = doc.createElement("span");
    volumeIcon.className = "study-mode-icon";
    setIcon(volumeIcon, "volume", ICONS.volume);
    volumeIcon.setAttribute("aria-hidden", "true");
    const volume = doc.createElement("input");
    volume.type = "range";
    volume.min = "0";
    volume.max = "1";
    volume.step = "0.01";
    volume.setAttribute("aria-label", "Volume");
    volumeRow.append(volumeIcon, volume);
    root.append(meta, controls, times, volumeRow);
    let seeking = false;
    let snapshot = port.read();
    let unwatch = null;
    const paintSeek = (ratio, positionMs, durationMs) => {
      const safe = Math.min(1, Math.max(0, ratio));
      seekFill.style.transform = `scaleX(${safe.toFixed(4)})`;
      seekThumb.style.left = `${(safe * 100).toFixed(2)}%`;
      seek.setAttribute("aria-valuemax", String(Math.round(durationMs)));
      seek.setAttribute("aria-valuenow", String(Math.round(positionMs)));
      seek.setAttribute("aria-valuetext", `${formatTrackTime(positionMs)} of ${formatTrackTime(durationMs)}`);
      elapsed.textContent = formatTrackTime(positionMs);
      total.textContent = formatTrackTime(durationMs);
    };
    const paint = (state) => {
      snapshot = state;
      title.textContent = state.title;
      artist.textContent = state.artist;
      artist.hidden = state.artist.length === 0;
      if (state.coverUrl) {
        if (cover.src !== state.coverUrl) cover.src = state.coverUrl;
        cover.hidden = false;
      } else {
        cover.removeAttribute("src");
        cover.hidden = true;
      }
      setIcon(play, state.playing ? "pause" : "play", state.playing ? ICONS.pause : ICONS.play);
      play.setAttribute("aria-label", state.playing ? "Pause music" : "Play music");
      play.title = state.playing ? "Pause music" : "Play music";
      setPressed(shuffle, state.shuffle, state.canShuffle);
      shuffle.setAttribute("aria-label", state.shuffle ? "Shuffle on" : "Shuffle off");
      setPressed(repeat, state.repeat !== "off", state.canRepeat);
      setIcon(repeat, state.repeat, state.repeat === "track" ? ICONS.repeatOne : ICONS.repeat);
      repeat.setAttribute(
        "aria-label",
        state.repeat === "track" ? "Repeat track" : state.repeat === "context" ? "Repeat context" : "Repeat off"
      );
      setPressed(like, state.liked === true, state.canLike);
      setIcon(like, state.liked ? "liked" : "unliked", state.liked ? ICONS.heartFilled : ICONS.heart);
      like.setAttribute("aria-label", state.liked ? "Remove from Liked Songs" : "Save to Liked Songs");
      setEnabled(previous, state.canSkip);
      setEnabled(play, true);
      setEnabled(next, state.canSkip);
      seek.tabIndex = state.canSeek ? 0 : -1;
      seek.setAttribute("aria-disabled", state.canSeek ? "false" : "true");
      if (!seeking) paintSeek(seekRatio(state.positionMs, state.durationMs), state.positionMs, state.durationMs);
      if (doc.activeElement !== volume) volume.value = String(state.volume);
      volume.disabled = !state.canVolume;
      const muted = state.volume <= 1e-3;
      setIcon(volumeIcon, muted ? "muted" : "volume", muted ? ICONS.volumeMuted : ICONS.volume);
    };
    const ratioFrom = (clientX) => {
      const rect = seek.getBoundingClientRect();
      return pointerRatio(clientX, rect.left, rect.width);
    };
    seek.addEventListener("pointerdown", (event) => {
      if (!snapshot.canSeek || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      seeking = true;
      seek.classList.toggle("is-seeking", seeking);
      seek.setPointerCapture(event.pointerId);
      const ratio = ratioFrom(event.clientX);
      paintSeek(ratio, positionFromRatio(ratio, snapshot.durationMs), snapshot.durationMs);
    });
    seek.addEventListener("pointermove", (event) => {
      if (!seeking) return;
      const ratio = ratioFrom(event.clientX);
      paintSeek(ratio, positionFromRatio(ratio, snapshot.durationMs), snapshot.durationMs);
    });
    const finishSeek = (event) => {
      if (!seeking || event.pointerId === void 0) return;
      seeking = false;
      seek.classList.toggle("is-seeking", seeking);
      port.seek(positionFromRatio(ratioFrom(event.clientX), snapshot.durationMs));
    };
    seek.addEventListener("pointerup", finishSeek);
    seek.addEventListener("pointercancel", finishSeek);
    seek.addEventListener("keydown", (event) => {
      if (!snapshot.canSeek) return;
      const step = event.shiftKey ? SEEK_STEP_MS * 3 : SEEK_STEP_MS;
      if (event.key === "Home") {
        event.preventDefault();
        port.seek(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        port.seek(snapshot.durationMs);
        return;
      }
      const delta = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
      if (delta === 0) return;
      event.preventDefault();
      port.seek(nudgePosition(snapshot.positionMs, snapshot.durationMs, delta));
    });
    volume.addEventListener("input", () => {
      port.setVolume(Number(volume.value));
    });
    const setActive = (active) => {
      if (active && !unwatch) {
        unwatch = port.watchProgress(() => {
          if (!seeking) paint(port.read());
        });
        return;
      }
      if (!active && unwatch) {
        unwatch();
        unwatch = null;
      }
    };
    return {
      element: root,
      update(active) {
        root.hidden = !active;
        setActive(active);
        if (!active || seeking) return;
        paint(port.read());
      },
      destroy() {
        setActive(false);
        root.remove();
      }
    };
  }
  function setIcon(target, key, svg2) {
    if (target.dataset.icon === key) return;
    target.dataset.icon = key;
    target.innerHTML = svg2;
  }
  function setPressed(button3, pressed, enabled) {
    button3.setAttribute("aria-pressed", pressed ? "true" : "false");
    setEnabled(button3, enabled);
  }
  function setEnabled(button3, enabled) {
    button3.disabled = !enabled;
    button3.setAttribute("aria-disabled", enabled ? "false" : "true");
  }
  function iconButton(doc, label, icon, onClick) {
    const element = doc.createElement("button");
    element.type = "button";
    element.innerHTML = icon;
    element.title = label;
    element.setAttribute("aria-label", label);
    element.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    return element;
  }

  // src/ui/widget.ts
  var RING_C = 2 * Math.PI * 15;
  var RESIZE_GRIP = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><path d="M11 1 1 11M11 5 5 11M11 9 9 11" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';
  function clampToViewport(size, vp) {
    return {
      width: Math.min(size.width, Math.max(COLLAPSED_NATURAL, vp.width - WIDGET_MARGIN * 2)),
      height: Math.min(size.height, Math.max(COLLAPSED_NATURAL, vp.height - WIDGET_MARGIN * 2))
    };
  }
  function scalePercent(scale) {
    return `${Math.round(scale * 100)}%`;
  }
  function capturePointer(element, pointerId) {
    try {
      element.setPointerCapture?.(pointerId);
    } catch {
    }
  }
  function releasePointer(element, pointerId) {
    try {
      if (element.hasPointerCapture?.(pointerId)) element.releasePointerCapture(pointerId);
    } catch {
    }
  }
  function afterTwoFrames(done) {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => requestAnimationFrame(done));
      return;
    }
    setTimeout(done, 0);
  }
  function mountStudyWidget(doc, handlers, music) {
    const widget = doc.createElement("div");
    widget.id = "study-mode-widget";
    widget.hidden = true;
    widget.dataset.expanded = "false";
    widget.setAttribute("role", "group");
    widget.setAttribute("aria-label", "Study Mode");
    const background = mountDynamicBackground(widget);
    const chip = doc.createElement("button");
    chip.type = "button";
    chip.className = "study-mode-chip";
    chip.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight");
    chip.setAttribute("aria-expanded", "false");
    const ring = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    ring.setAttribute("viewBox", "0 0 36 36");
    ring.setAttribute("class", "study-mode-ring");
    ring.setAttribute("aria-hidden", "true");
    const track = circle(doc, "study-mode-ring-track");
    const value = circle(doc, "study-mode-ring-value");
    ring.append(track, value);
    const chipTime = doc.createElement("span");
    chipTime.className = "study-mode-chip-time";
    const chipRec = doc.createElement("span");
    chipRec.className = "study-mode-rec";
    chipRec.hidden = true;
    chipRec.textContent = "REC";
    chip.append(ring, chipTime, chipRec);
    const card = doc.createElement("div");
    card.className = "study-mode-card";
    card.hidden = true;
    const handle = doc.createElement("div");
    handle.className = "study-mode-handle";
    handle.tabIndex = 0;
    handle.setAttribute("aria-label", "Move Study Mode. Arrow keys change its position.");
    handle.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight");
    const phase = doc.createElement("span");
    phase.className = "study-mode-phase";
    const collapse = iconButton2(doc, "Collapse to an icon", ICONS.collapse, () => handlers.onExpanded(false));
    collapse.setAttribute("aria-expanded", "false");
    handle.append(phase, collapse);
    const clock = doc.createElement("p");
    clock.className = "study-mode-clock";
    const meter = doc.createElement("div");
    meter.className = "study-mode-meter";
    meter.setAttribute("role", "progressbar");
    meter.setAttribute("aria-valuemin", "0");
    meter.setAttribute("aria-valuemax", "100");
    meter.setAttribute("aria-label", "Block progress");
    const meterFill = doc.createElement("span");
    meterFill.style.transform = "scaleX(0)";
    meter.append(meterFill);
    const actions = doc.createElement("div");
    actions.className = "study-mode-actions";
    const toggle = button(doc, handlers.onToggle);
    const toggleIcon = doc.createElement("span");
    toggleIcon.className = "study-mode-icon";
    toggleIcon.innerHTML = ICONS.play;
    const recording = doc.createElement("span");
    recording.className = "study-mode-rec";
    recording.hidden = true;
    recording.textContent = "REC";
    toggle.append(toggleIcon, recording);
    const skip2 = iconButton2(doc, "Skip to the next block", ICONS.skip, handlers.onSkip);
    const lyricsButton = iconButton2(doc, "Show lyrics", ICONS.lyrics, handlers.onLyrics);
    actions.append(
      toggle,
      skip2,
      iconButton2(doc, "Reset the timer", ICONS.reset, handlers.onReset),
      lyricsButton,
      iconButton2(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen),
      iconButton2(doc, "Open focus timer", ICONS.expand, handlers.onFocus)
    );
    const player = mountNowPlaying(doc, music);
    const lyrics = mountLyricPanel(doc, (positionMs) => music.seek(positionMs));
    const quick = doc.createElement("div");
    quick.className = "study-mode-quick";
    quick.setAttribute("role", "group");
    quick.setAttribute("aria-label", "Timer size");
    for (const mode of ["compact", "normal", "large"]) {
      const choice = doc.createElement("button");
      choice.type = "button";
      choice.dataset.size = mode;
      choice.textContent = mode === "compact" ? "Compact" : mode === "normal" ? "Normal" : "Large";
      choice.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        handlers.onSize(mode);
      });
      quick.append(choice);
    }
    const resize = doc.createElement("div");
    resize.className = "study-mode-resize";
    resize.tabIndex = 0;
    resize.setAttribute("role", "slider");
    resize.setAttribute("aria-label", "Resize timer");
    resize.setAttribute("aria-valuemin", String(TIMER_SCALE_MIN));
    resize.setAttribute("aria-valuemax", String(TIMER_SCALE_MAX));
    resize.setAttribute("aria-valuenow", "1");
    resize.setAttribute("aria-valuetext", scalePercent(1));
    resize.innerHTML = RESIZE_GRIP;
    card.append(handle, clock, meter, actions, player.element, lyrics.element, quick, resize);
    widget.append(chip, card);
    doc.body.append(widget);
    let expanded = false;
    let applied = 1;
    let dragging = false;
    let resizing = false;
    let lyricsActive = false;
    let nudgeToken = 0;
    let suppressClick = false;
    let currentPoint = { x: 12, y: 12 };
    let currentSize = widgetSize(false, 1);
    let currentAnchor = { x: 1, y: 0 };
    let dragState = null;
    const viewOf = () => {
      const win = doc.defaultView;
      return { width: win?.innerWidth ?? doc.documentElement.clientWidth, height: win?.innerHeight ?? doc.documentElement.clientHeight };
    };
    const lastBox = { x: Number.NaN, y: Number.NaN, width: Number.NaN, height: Number.NaN };
    const applyBox = (point, size) => {
      currentPoint = point;
      currentSize = size;
      const rx = Math.round(point.x);
      const ry = Math.round(point.y);
      if (rx === lastBox.x && ry === lastBox.y && size.width === lastBox.width && size.height === lastBox.height) return;
      lastBox.x = rx;
      lastBox.y = ry;
      lastBox.width = size.width;
      lastBox.height = size.height;
      widget.style.left = "0px";
      widget.style.top = "0px";
      widget.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      widget.style.width = `${size.width}px`;
      widget.style.height = `${size.height}px`;
    };
    let lastOrigin = "";
    const applyOrigin = () => {
      const origin = `${currentAnchor.y >= 0.5 ? "bottom" : "top"} ${currentAnchor.x >= 0.5 ? "right" : "left"}`;
      if (origin === lastOrigin) return;
      lastOrigin = origin;
      widget.style.setProperty("--widget-origin", origin);
    };
    applyOrigin();
    const applyScale = (scale) => {
      applied = scale;
      widget.style.setProperty("--study-timer-scale", String(scale));
      resize.setAttribute("aria-valuenow", String(scale));
      resize.setAttribute("aria-valuetext", scalePercent(scale));
    };
    const boxFor = (vp) => clampToViewport(widgetSize(expanded, applied, lyricsActive), vp);
    const beginDrag = (event, from) => {
      if (event.button !== 0) return;
      const target = event.target instanceof Element ? event.target : null;
      if (from !== chip && target?.closest("button, .study-mode-resize")) return;
      if (resizing || dragState) return;
      dragging = true;
      dragState = { pointer: event.pointerId, origin: { ...currentPoint }, startX: event.clientX, startY: event.clientY, moved: false };
      capturePointer(from, event.pointerId);
    };
    const moveDrag = (event) => {
      if (!dragState || event.pointerId !== dragState.pointer) return;
      const dx = event.clientX - dragState.startX;
      const dy = event.clientY - dragState.startY;
      if (movedEnough(dx, dy)) dragState.moved = true;
      const next = dragPoint({ origin: dragState.origin, dx, dy, viewport: viewOf(), size: currentSize });
      widget.classList.add("is-dragging");
      applyBox(next.point, currentSize);
    };
    const endDrag = (event) => {
      if (!dragState || event.pointerId !== dragState.pointer) return;
      const moved = dragState.moved;
      dragState = null;
      dragging = false;
      widget.classList.remove("is-dragging");
      if (!moved) return;
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 0);
      currentAnchor = anchorFromPoint(currentPoint, viewOf(), currentSize);
      applyOrigin();
      handlers.onMove(currentAnchor);
    };
    chip.addEventListener("pointerdown", (event) => beginDrag(event, chip));
    handle.addEventListener("pointerdown", (event) => beginDrag(event, handle));
    widget.addEventListener("pointermove", moveDrag);
    widget.addEventListener("pointerup", endDrag);
    widget.addEventListener("pointercancel", endDrag);
    chip.addEventListener("click", (event) => {
      if (!suppressClick) {
        handlers.onExpanded(true);
        return;
      }
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    });
    widget.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && expanded) {
        event.preventDefault();
        handlers.onExpanded(false);
        chip.focus();
        return;
      }
      if (event.target !== chip && event.target !== handle) return;
      const next = nudgePoint(currentPoint, event.key, viewOf(), currentSize, event.shiftKey);
      if (!next) return;
      event.preventDefault();
      widget.classList.add("is-nudging");
      nudgeToken += 1;
      const token = nudgeToken;
      applyBox(next, currentSize);
      currentAnchor = anchorFromPoint(next, viewOf(), currentSize);
      applyOrigin();
      handlers.onMove(currentAnchor);
      afterTwoFrames(() => {
        if (token === nudgeToken) widget.classList.remove("is-nudging");
      });
    });
    resize.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (resizing || dragging) return;
      event.preventDefault();
      event.stopPropagation();
      resizing = true;
      widget.classList.add("is-dragging");
      const pointerId = event.pointerId;
      capturePointer(resize, pointerId);
      const startX = event.clientX;
      const startScale = applied;
      const paint = (scale) => {
        applyScale(scale);
        const vp = viewOf();
        const nextSize = boxFor(vp);
        applyBox(pointFromAnchor(currentAnchor, vp, nextSize), nextSize);
      };
      const move = (pointer) => {
        if (pointer.pointerId !== pointerId) return;
        paint(scaleFromDrag({ startScale, deltaX: pointer.clientX - startX }));
      };
      const finish = (pointer, commit) => {
        if (pointer.pointerId !== pointerId) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        releasePointer(resize, pointerId);
        resizing = false;
        widget.classList.remove("is-dragging");
        paint(commit ? scaleFromDrag({ startScale, deltaX: pointer.clientX - startX }) : startScale);
        if (commit) handlers.onResize(applied);
      };
      const up = (pointer) => finish(pointer, true);
      const cancel = (pointer) => finish(pointer, false);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
    });
    resize.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 0.1 : 0.05;
      let next = null;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") next = clampTimerScale(applied + step);
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = clampTimerScale(applied - step);
      if (event.key === "Home") next = 1;
      if (event.key === "End") next = TIMER_SCALE_MAX;
      if (next == null) return;
      event.preventDefault();
      handlers.onResize(next);
    });
    const onResizeWindow = () => {
      if (dragging || resizing) return;
      const vp = viewOf();
      const size = boxFor(vp);
      applyBox(pointFromAnchor(currentAnchor, vp, size), size);
    };
    doc.defaultView?.addEventListener("resize", onResizeWindow);
    return {
      update(frame) {
        const show = shouldShowWidget(frame);
        expanded = frame.expanded;
        const glass = (frame.background?.style ?? "glass") === "glass";
        widget.classList.toggle("is-glass", glass && frame.expanded);
        player.update(show && frame.expanded);
        const lyricFeed = frame.lyrics;
        const lyricsOn = show && frame.expanded && lyricFeed?.show === true;
        lyricsActive = lyricsOn;
        widget.classList.toggle("is-lyrics", lyricsOn);
        lyricsButton.setAttribute("aria-pressed", lyricFeed?.show === true ? "true" : "false");
        lyricsButton.setAttribute("aria-label", lyricFeed?.show === true ? "Hide lyrics" : "Show lyrics");
        lyrics.update({
          show: lyricFeed?.show === true,
          visible: lyricsOn,
          status: lyricFeed?.status ?? "idle",
          page: lyricFeed?.page ?? { sync: "none", lines: [], provider: "" },
          positionMs: lyricFeed?.positionMs ?? 0,
          playing: lyricFeed?.playing === true,
          reducedMotion: lyricFeed?.reducedMotion === true,
          trackUri: lyricFeed?.trackUri ?? ""
        });
        widget.hidden = !show;
        widget.dataset.expanded = frame.expanded ? "true" : "false";
        chip.setAttribute("aria-expanded", frame.expanded ? "true" : "false");
        collapse.setAttribute("aria-expanded", frame.expanded ? "true" : "false");
        chip.hidden = frame.expanded;
        card.hidden = !frame.expanded;
        const vp = viewOf();
        if (!resizing) {
          applyScale(
            resolveTimerScale({
              mode: frame.mode,
              customScale: frame.scale,
              containerWidth: Math.max(320, vp.width * 0.42),
              containerHeight: Math.max(240, vp.height * 0.42),
              naturalWidth: EXPANDED_NATURAL.width,
              naturalHeight: EXPANDED_NATURAL.height
            })
          );
        }
        if (!dragging && !resizing) {
          const size = clampToViewport(widgetSize(frame.expanded, applied, lyricsOn), vp);
          currentAnchor = frame.anchor;
          applyOrigin();
          applyBox(pointFromAnchor(frame.anchor, vp, size), size);
        }
        const elapsed = Number.isFinite(frame.progress) ? Math.min(1, Math.max(0, frame.progress)) : 0;
        value.style.strokeDasharray = String(RING_C);
        value.style.strokeDashoffset = String(ringDashOffset(elapsed, RING_C));
        chipTime.textContent = frame.view.timeLabel;
        chipTime.classList.toggle("is-long", frame.view.timeLabel.length >= 7);
        chip.setAttribute("aria-label", `Expand Study Mode. ${frame.view.tooltip}. Arrow keys move this icon.`);
        clock.textContent = frame.view.timeLabel;
        phase.textContent = frame.view.phaseLabel;
        meter.setAttribute("aria-valuenow", String(Math.round(elapsed * 100)));
        meterFill.style.transform = `scaleX(${elapsed.toFixed(4)})`;
        const isRecording = frame.recording;
        chipRec.hidden = !isRecording;
        recording.hidden = !isRecording;
        widget.classList.toggle("is-recording", isRecording);
        if (toggleIcon.dataset.icon !== frame.view.primaryAction) {
          toggleIcon.dataset.icon = frame.view.primaryAction;
          toggleIcon.innerHTML = frame.view.primaryAction === "pause" ? ICONS.pause : ICONS.play;
        }
        toggle.setAttribute("aria-label", frame.view.tooltip);
        toggle.title = frame.view.tooltip;
        skip2.disabled = frame.view.status === "idle";
        for (const choice of Array.from(quick.querySelectorAll("button"))) {
          choice.setAttribute("aria-pressed", choice.dataset.size === frame.mode ? "true" : "false");
        }
        background.update({
          enabled: frame.background?.enabled === true,
          trackKey: frame.background?.trackKey ?? "",
          colors: frame.background?.colors ?? ["#121212", "#1db954", "#535353"],
          coverUrl: frame.background?.coverUrl ?? null,
          musicPlaying: frame.background?.musicPlaying === true,
          reducedMotion: frame.background?.reducedMotion === true,
          visible: show && frame.expanded && frame.background?.enabled === true,
          motion: frame.background?.motion ?? "calm",
          intensity: frame.background?.intensity ?? 70,
          style: frame.background?.style ?? "glass"
        });
      },
      destroy() {
        doc.defaultView?.removeEventListener("resize", onResizeWindow);
        player.destroy();
        lyrics.destroy();
        background.destroy();
        widget.remove();
      }
    };
  }
  function circle(doc, className) {
    const node = doc.createElementNS("http://www.w3.org/2000/svg", "circle");
    node.setAttribute("class", className);
    node.setAttribute("cx", "18");
    node.setAttribute("cy", "18");
    node.setAttribute("r", "15");
    return node;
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
  function iconButton2(doc, label, icon, onClick) {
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
    const text2 = bestText(background);
    const accent = tuneAccent(chosen.accent ?? text2, background, text2);
    return {
      background: toHex(background),
      accent: toHex(accent),
      text: toHex(text2),
      muted: toHex(mix(text2, background, 0.45)),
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
  function tuneAccent(accent, background, text2) {
    let current = accent;
    for (let step = 0; step < 6; step += 1) {
      if (contrastRatio(current, background) >= ACCENT_CONTRAST) return current;
      current = mix(current, text2, 0.4);
    }
    return contrastRatio(current, background) >= ACCENT_CONTRAST ? current : text2;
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
    const record2 = value;
    if (typeof record2.hex === "string" && parseColor(record2.hex)) return record2.hex;
    if (typeof record2.red === "number" && typeof record2.green === "number" && typeof record2.blue === "number") {
      return `rgb(${record2.red}, ${record2.green}, ${record2.blue})`;
    }
    return null;
  }

  // src/timelapse/budget.ts
  var MAX_TIMELAPSE_FRAMES = 720;
  var MAX_TIMELAPSE_BYTES = 48 * 1024 * 1024;
  function fitFrameSize(width, height, maxWidth = 640, maxHeight = 360) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return { width: maxWidth, height: maxHeight };
    }
    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    return {
      width: Math.max(2, Math.round(width * scale / 2) * 2),
      height: Math.max(2, Math.round(height * scale / 2) * 2)
    };
  }
  function canStoreFrame(input) {
    const maxFrames = input.maxFrames ?? MAX_TIMELAPSE_FRAMES;
    const maxBytes = input.maxBytes ?? MAX_TIMELAPSE_BYTES;
    if (input.nextBytes <= 0) return false;
    if (input.frameCount >= maxFrames) return false;
    return input.usedBytes + input.nextBytes <= maxBytes;
  }

  // src/timelapse/overlay.ts
  function overlayLines(input) {
    const lines = [];
    if (input.showTime) lines.push(formatElapsed(input.focusElapsedMs));
    if (input.showDate) lines.push(formatOverlayDate(input.capturedAt, input.timeZone ?? "UTC"));
    if (input.showBlocks) lines.push(`Block ${Math.max(1, Math.round(input.blockNumber))}`);
    return lines;
  }
  function formatElapsed(ms) {
    const total = Math.max(0, Math.floor(ms / 1e3));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total % 3600 / 60);
    const seconds = total % 60;
    const mm = String(minutes).padStart(2, "0");
    const ss = String(seconds).padStart(2, "0");
    if (hours > 0) return `Focus ${hours}:${mm}:${ss}`;
    return `Focus ${mm}:${ss}`;
  }
  function formatOverlayDate(epochMs, timeZone) {
    const date = new Date(epochMs);
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).format(date);
    return `${day} ${time}`;
  }

  // src/timelapse/plan.ts
  function planTimelapse(input) {
    const fps = clamp(Math.round(input.fps) || 1, 1, 60);
    if (input.frameCount <= 0) return { indices: [], fps, durationSec: 0 };
    const target = input.targetDurationSec > 0 ? input.targetDurationSec : 0;
    const count = target > 0 ? Math.max(1, Math.min(input.frameCount, Math.round(target * fps))) : input.frameCount;
    const indices = sampleIndices(input.frameCount, count);
    return { indices, fps, durationSec: indices.length / fps };
  }
  function preferredVideoMime(isSupported) {
    const options = [
      { mimeType: "video/webm;codecs=vp9", extension: "webm" },
      { mimeType: "video/webm;codecs=vp8", extension: "webm" },
      { mimeType: "video/webm", extension: "webm" },
      { mimeType: "video/mp4", extension: "mp4" }
    ];
    return options.find((option) => isSupported(option.mimeType)) ?? null;
  }
  function sampleIndices(total, count) {
    if (count >= total) return Array.from({ length: total }, (_, index) => index);
    if (count <= 1) return [0];
    const indices = [];
    for (let index = 0; index < count; index += 1) {
      indices.push(Math.round(index * (total - 1) / (count - 1)));
    }
    return indices;
  }
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  // src/timelapse/schedule.ts
  function shouldCaptureFrame(input) {
    if (!input.enabled) return false;
    if (input.phase !== "focus" || input.status !== "running") return false;
    if (input.blockStartedAt != null && input.blockStartedAt !== input.lastSeenBlockStart) return true;
    if (input.lastCaptureAt == null) return true;
    return input.now - input.lastCaptureAt >= Math.max(1, input.intervalMs);
  }
  function cameraWanted(input) {
    return input.enabled && input.phase === "focus" && input.status === "running";
  }
  function shouldAttemptCamera(lastFailureAt, now, cooldownMs = 2e4) {
    if (lastFailureAt == null) return true;
    return now - lastFailureAt >= cooldownMs;
  }

  // src/timelapse/errors.ts
  function detectCameraPlatform(userAgent) {
    if (/Mac OS X|Macintosh/i.test(userAgent)) return "mac";
    if (/Windows/i.test(userAgent)) return "windows";
    if (/Linux/i.test(userAgent)) return "linux";
    return "other";
  }
  function describeCameraError(input) {
    const platform = input.platform ?? "other";
    if (input.mediaDevicesMissing) {
      return {
        code: "Unavailable",
        title: "Camera API unavailable",
        body: "This Spotify window does not expose navigator.mediaDevices.getUserMedia, so a timelapse cannot start. The study timer is unaffected."
      };
    }
    const name = input.name ?? "";
    switch (name) {
      case "NotAllowedError":
      case "PermissionDeniedError":
        return { code: name, title: "Camera blocked", body: deniedMessage(platform) };
      case "NotFoundError":
      case "DevicesNotFoundError":
        return {
          code: name,
          title: "No camera found",
          body: "No camera is connected or enabled. Plug one in, or leave the timelapse off. The study timer is unaffected."
        };
      case "NotReadableError":
      case "TrackStartError":
        return {
          code: name,
          title: "Camera is busy",
          body: "Another app is using the camera, so Spotify could not open it. Close that app and try Test camera again. The study timer is unaffected."
        };
      case "OverconstrainedError":
        return {
          code: name,
          title: "Camera mode rejected",
          body: "The camera refused the requested resolution. Try Test camera again. The study timer is unaffected."
        };
      case "SecurityError":
        return {
          code: name,
          title: "Camera blocked by Spotify",
          body: "Spotify's embedded browser refused camera access before a device could open. The study timer is unaffected."
        };
      case "AbortError":
        return {
          code: name,
          title: "Camera request cancelled",
          body: "The camera request was cancelled before it finished. Try Test camera again. The study timer is unaffected."
        };
      default:
        return {
          code: name || "Unknown",
          title: "Camera failed",
          body: name ? `The camera failed (${name}). The study timer is unaffected.` : "The camera failed. The study timer is unaffected."
        };
    }
  }
  function timelapseStatusText(input) {
    if (!input.enabled) {
      return input.ready ? "Timelapse is off. A video is ready to save." : "Timelapse is off. The camera stays closed.";
    }
    if (input.errorTitle) return input.errorTitle;
    if (input.full) return `Frame buffer is full (${input.frames} frames). Save the timelapse to record more.`;
    if (input.recording) return `Recording \xB7 ${input.frames} frame${input.frames === 1 ? "" : "s"}`;
    if (input.frames > 0) return `Camera closed \xB7 ${input.frames} frame${input.frames === 1 ? "" : "s"} kept for this session`;
    if (input.ready) return "A timelapse video is ready to save.";
    return "Camera closed. It opens only while a focus block is running.";
  }
  function deniedMessage(platform) {
    if (platform === "mac") {
      return "macOS denied the camera (NotAllowedError). Open System Settings \u2192 Privacy & Security \u2192 Camera. If Spotify is listed, turn it on and click Test camera again. If Spotify is not listed, this Spotify build is not allowed to ask: macOS only shows that switch for apps signed with the camera entitlement (com.apple.security.device.camera), and a Spicetify extension cannot add it. Leave the timelapse off. Do not re-sign Spotify to force the entitlement; that breaks its signature and updates. The study timer keeps running.";
    }
    if (platform === "windows") {
      return "Windows denied the camera (NotAllowedError). Open Settings \u2192 Privacy & security \u2192 Camera, allow desktop apps, and allow Spotify. Then click Test camera again. The study timer keeps running.";
    }
    if (platform === "linux") {
      return "The camera permission was denied (NotAllowedError). If a portal prompt appears, allow Spotify. Otherwise check the desktop camera permission for the Spotify process. The study timer keeps running.";
    }
    return "The camera permission was denied (NotAllowedError). Allow Spotify in the system camera settings, then try Test camera again. The study timer keeps running.";
  }

  // src/platform/camera.ts
  async function openCameraStream() {
    const platform = detectCameraPlatform(typeof navigator === "undefined" ? "" : navigator.userAgent);
    const media = typeof navigator === "undefined" ? void 0 : navigator.mediaDevices;
    if (!media?.getUserMedia) {
      return { ok: false, error: describeCameraError({ mediaDevicesMissing: true, platform }) };
    }
    try {
      const stream = await media.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 360 } }
      });
      return { ok: true, stream };
    } catch (error) {
      if (errorName(error) === "OverconstrainedError") {
        try {
          const stream = await media.getUserMedia({ audio: false, video: true });
          return { ok: true, stream };
        } catch (retry) {
          return { ok: false, error: describeCameraError({ name: errorName(retry), platform }) };
        }
      }
      return { ok: false, error: describeCameraError({ name: errorName(error), platform }) };
    }
  }
  function stopStream(stream) {
    stream?.getTracks().forEach((track) => {
      track.stop();
    });
  }
  function errorName(error) {
    if (error && typeof error === "object" && "name" in error && typeof error.name === "string") return error.name;
    return "";
  }

  // src/ui/download.ts
  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
  function downloadText(filename, contents, mime) {
    downloadBlob(filename, new Blob([contents], { type: mime }));
  }

  // src/platform/timelapse.ts
  function createTimelapse(doc) {
    const recordVideo = doc.createElement("video");
    recordVideo.muted = true;
    recordVideo.playsInline = true;
    recordVideo.setAttribute("playsinline", "");
    recordVideo.autoplay = true;
    recordVideo.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;bottom:0;";
    doc.body.append(recordVideo);
    let stream = null;
    let mode = "idle";
    let preview = null;
    let frames = [];
    let usedBytes = 0;
    let lastCaptureAt = null;
    let lastSeenBlockStart = null;
    let blockNumber = 0;
    let lastFailureAt = null;
    let error = null;
    let ready2 = null;
    let full = false;
    let chain = Promise.resolve();
    function enqueue(task) {
      chain = chain.then(task).catch((failure) => {
        console.error("[study-mode] timelapse", failure);
      });
    }
    function release() {
      stopStream(stream);
      stream = null;
      recordVideo.srcObject = null;
      if (preview) preview.srcObject = null;
      mode = "idle";
    }
    async function ensureRecordStream(now) {
      if (stream && mode === "record") return true;
      if (!shouldAttemptCamera(lastFailureAt, now)) return false;
      if (mode === "preview") release();
      const opened = await openCameraStream();
      if (!opened.ok) {
        const changed = error?.code !== opened.error.code;
        error = opened.error;
        lastFailureAt = now;
        release();
        if (changed) {
          Spicetify?.showNotification?.(`${opened.error.title}. Open Study Mode settings for what to do next.`);
        }
        return false;
      }
      stream = opened.stream;
      mode = "record";
      recordVideo.srcObject = stream;
      error = null;
      lastFailureAt = null;
      await recordVideo.play().catch(() => void 0);
      return true;
    }
    async function capture(state, now) {
      if (recordVideo.videoWidth <= 0 || recordVideo.videoHeight <= 0) return;
      const size = fitFrameSize(recordVideo.videoWidth, recordVideo.videoHeight);
      const canvas = doc.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(recordVideo, 0, 0, size.width, size.height);
      const blob = await blobFromCanvas(canvas);
      if (!blob) return;
      if (!canStoreFrame({ frameCount: frames.length, usedBytes, nextBytes: blob.size })) {
        full = true;
        return;
      }
      if (state.blockStartedAt != null && state.blockStartedAt !== lastSeenBlockStart) blockNumber += 1;
      frames.push({
        blob,
        width: size.width,
        height: size.height,
        capturedAt: now,
        focusElapsedMs: Math.max(0, state.durationMs - remainingMs(state, now)),
        blockNumber: Math.max(1, blockNumber)
      });
      usedBytes += blob.size;
      lastCaptureAt = now;
      lastSeenBlockStart = state.blockStartedAt;
      full = false;
    }
    async function encode(settings) {
      if (frames.length < 2) {
        error = {
          code: "TooFewFrames",
          title: "Not enough frames",
          body: "A timelapse needs at least two captured frames. Let a focus block run a bit longer, then save."
        };
        return;
      }
      const chosen = preferredVideoMime((mime) => {
        try {
          return typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime);
        } catch {
          return false;
        }
      });
      if (!chosen || typeof MediaRecorder === "undefined") {
        error = {
          code: "NoRecorder",
          title: "Cannot encode video",
          body: "This Spotify build has no MediaRecorder support for webm or mp4. Frames are still in memory, but they cannot be saved as a video here."
        };
        return;
      }
      const plan = planTimelapse({
        frameCount: frames.length,
        fps: settings.timelapseFps,
        targetDurationSec: settings.timelapseTargetSec
      });
      const selected = plan.indices.map((index) => frames[index]).filter((frame) => frame != null);
      const first = selected[0];
      if (!first) return;
      const canvas = doc.createElement("canvas");
      canvas.width = first.width;
      canvas.height = first.height;
      const context = canvas.getContext("2d");
      if (!context) return;
      const canvasStream = canvas.captureStream(0);
      const recorder = new MediaRecorder(canvasStream, { mimeType: chosen.mimeType });
      const chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const stopped = new Promise((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = () => reject(new Error("MediaRecorder failed"));
      });
      recorder.start();
      const holdMs = Math.max(20, Math.round(1e3 / plan.fps));
      for (const frame of selected) {
        const bitmap = await createImageBitmap(frame.blob);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        drawOverlay(
          context,
          overlayLines({
            showTime: settings.timelapseOverlayTime,
            showDate: settings.timelapseOverlayDate,
            showBlocks: settings.timelapseOverlayBlocks,
            focusElapsedMs: frame.focusElapsedMs,
            capturedAt: frame.capturedAt,
            blockNumber: frame.blockNumber
          }),
          canvas.width,
          canvas.height
        );
        const track = canvasStream.getVideoTracks()[0];
        track?.requestFrame?.();
        await wait(holdMs);
      }
      recorder.stop();
      await stopped;
      stopStream(canvasStream);
      ready2 = { blob: new Blob(chunks, { type: chosen.mimeType }), extension: chosen.extension };
      frames = [];
      usedBytes = 0;
      full = false;
      lastCaptureAt = null;
      lastSeenBlockStart = null;
      blockNumber = 0;
      error = null;
    }
    return {
      sync(state, settings, now) {
        enqueue(async () => {
          if (!cameraWanted({ enabled: settings.timelapseEnabled, phase: state.phase, status: state.status })) {
            if (mode === "record") releaseRecordOnly();
            return;
          }
          if (!shouldCaptureFrame({
            enabled: true,
            phase: state.phase,
            status: state.status,
            now,
            lastCaptureAt,
            blockStartedAt: state.blockStartedAt,
            lastSeenBlockStart,
            intervalMs: settings.timelapseIntervalSec * 1e3
          })) {
            return;
          }
          if (full) return;
          const opened = await ensureRecordStream(now);
          if (!opened) return;
          await capture(state, now);
        });
      },
      finish(settings) {
        const run = chain.then(async () => {
          releaseRecordOnly();
          if (frames.length === 0) return;
          await encode(settings);
        });
        chain = run.catch((failure) => {
          console.error("[study-mode] timelapse encode failed", failure);
          error = {
            code: "EncodeFailed",
            title: "Could not build the video",
            body: "The frames are still in memory. Try Save timelapse again. The study timer is unaffected."
          };
        });
        return chain;
      },
      async testCamera(video) {
        stopStream(stream);
        stream = null;
        mode = "idle";
        recordVideo.srcObject = null;
        const opened = await openCameraStream();
        if (!opened.ok) {
          error = opened.error;
          lastFailureAt = Date.now();
          return opened;
        }
        stream = opened.stream;
        mode = "preview";
        preview = video;
        video.srcObject = stream;
        video.muted = true;
        await video.play().catch(() => void 0);
        error = null;
        lastFailureAt = null;
        return { ok: true };
      },
      stopPreview() {
        if (mode !== "preview") {
          if (preview) preview.srcObject = null;
          preview = null;
          return;
        }
        release();
        preview = null;
      },
      async save(settings) {
        await this.finish(settings);
        if (!ready2) {
          Spicetify?.showNotification?.(error?.body ?? "No timelapse video yet.");
          return;
        }
        const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
        downloadBlob(`study-mode-timelapse-${stamp}.${ready2.extension}`, ready2.blob);
      },
      status() {
        return {
          recording: mode === "record",
          frames: frames.length,
          full,
          ready: ready2 != null,
          error
        };
      },
      isRecording: () => mode === "record"
    };
    function releaseRecordOnly() {
      if (mode === "preview") return;
      stopStream(stream);
      stream = null;
      recordVideo.srcObject = null;
      mode = "idle";
    }
  }
  function blobFromCanvas(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.72);
    });
  }
  function drawOverlay(context, lines, width, height) {
    if (lines.length === 0) return;
    context.save();
    context.font = `${Math.max(14, Math.round(width / 28))}px sans-serif`;
    context.textBaseline = "bottom";
    context.fillStyle = "rgba(0, 0, 0, 0.45)";
    const lineHeight = Math.max(18, Math.round(width / 24));
    const boxHeight = lineHeight * lines.length + 16;
    context.fillRect(0, height - boxHeight, width, boxHeight);
    context.fillStyle = "#fff";
    lines.forEach((line, index) => {
      context.fillText(line, 12, height - 10 - (lines.length - 1 - index) * lineHeight);
    });
    context.restore();
  }
  function wait(ms) {
    return new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }

  // src/ui/cluster.ts
  var BAR_ROOTS = [
    ".main-nowPlayingBar-container",
    ".Root__now-playing-bar",
    "[data-testid='now-playing-bar']"
  ];
  var BAR_SLOTS = [".main-nowPlayingBar-right > div", ".main-nowPlayingBar-right", ".main-nowPlayingBar-extraControls"];
  var PLAY_CONTROLS = ["[data-testid='control-button-playpause']", ".main-playPauseButton-button"];
  var REJECTED = [
    ".Root__nav-bar",
    ".main-navBar-navBar",
    ".main-yourLibraryX-library",
    "[data-testid='root-nav-bar']",
    "#SpicyLyricsPage",
    "[data-testid='lyrics-container']",
    ".Root__cinema-view",
    "#lyrics-cinema",
    "#study-mode-focus",
    "#study-mode-panel",
    "#study-mode-widget"
  ].join(", ");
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
    const recording = doc.createElement("span");
    recording.className = "study-mode-rec";
    recording.hidden = true;
    recording.textContent = "REC";
    toggle.append(icon, phase, readout, recording);
    const skip2 = iconButton3(doc, "Skip to the next block", ICONS.skip, handlers.onSkip);
    const reset2 = iconButton3(doc, "Reset the timer", ICONS.reset, handlers.onReset);
    skip2.classList.add("study-mode-secondary");
    reset2.classList.add("study-mode-secondary");
    const settings = iconButton3(doc, "Study Mode settings and stats", ICONS.gear, handlers.onOpen);
    const focus = iconButton3(doc, "Open focus timer", ICONS.expand, handlers.onFocus);
    cluster.append(toggle, skip2, reset2, settings, focus);
    let observer = null;
    let observed = null;
    let currentHost = null;
    const place = (show) => {
      if (show && currentHost !== null && currentHost.isConnected && cluster.parentElement === currentHost) {
        cluster.hidden = false;
        return;
      }
      const found = findPlayerBarHost(doc);
      const action = clusterPlacement({
        show,
        hostFound: found !== null,
        alreadyInHost: found !== null && cluster.parentElement === found.element
      });
      if (action === "hide") {
        cluster.hidden = true;
        cluster.classList.remove("study-mode-floating");
        if (cluster.parentElement === doc.body) cluster.remove();
        currentHost = null;
        return;
      }
      if (!found) return;
      cluster.hidden = false;
      cluster.classList.remove("study-mode-floating");
      if (action === "attach") {
        if (found.prepend) found.element.prepend(cluster);
        else found.element.append(cluster);
      }
      currentHost = found.element;
      watch(found.element);
    };
    const watch = (host) => {
      const bar = host.closest(BAR_ROOTS.join(", ")) ?? host;
      if (observed === bar) return;
      observer?.disconnect();
      observed = bar;
      observer = new MutationObserver(() => {
        if (currentHost && !currentHost.isConnected) place(!cluster.hidden);
      });
      observer.observe(bar, { childList: true });
    };
    place(false);
    mountTopbar(handlers.onOpen);
    return {
      update(view, sizing) {
        place(
          shouldShowCluster({
            lyricsVisible: sizing?.lyricsVisible === true,
            focusOpen: sizing?.focusOpen === true,
            placement: sizing?.placement,
            scope: sizing?.scope
          })
        );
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
        const isRecording = sizing?.recording === true;
        recording.hidden = !isRecording;
        cluster.classList.toggle("is-recording", isRecording);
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
        skip2.disabled = view.status === "idle";
        reset2.disabled = view.status === "idle";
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
  function iconButton3(doc, label, icon, onClick) {
    const element = button2(doc, onClick);
    element.innerHTML = icon;
    element.title = label;
    element.setAttribute("aria-label", label);
    return element;
  }
  function findPlayerBarHost(doc) {
    for (const selector of BAR_SLOTS) {
      for (const node of Array.from(doc.querySelectorAll(selector))) {
        if (!(node instanceof HTMLElement) || rejected(node)) continue;
        const bar = node.closest(BAR_ROOTS.join(", "));
        if (bar instanceof HTMLElement && barSized(bar) && node.getBoundingClientRect().height >= 24) {
          return { element: node, prepend: true };
        }
      }
    }
    for (const selector of BAR_ROOTS) {
      for (const node of Array.from(doc.querySelectorAll(selector))) {
        if (node instanceof HTMLElement && !rejected(node) && barSized(node)) return { element: node, prepend: false };
      }
    }
    for (const selector of PLAY_CONTROLS) {
      const control = doc.querySelector(selector);
      if (!(control instanceof HTMLElement) || rejected(control)) continue;
      let node = control.parentElement;
      while (node) {
        if (!rejected(node) && barSized(node)) return { element: node, prepend: false };
        node = node.parentElement;
      }
    }
    return null;
  }
  function rejected(element) {
    return element.closest(REJECTED) !== null;
  }
  function barSized(element) {
    const rect = element.getBoundingClientRect();
    return rect.width >= 240 && rect.height >= 48 && rect.height <= 220;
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
  var FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function mountFocusScreen(doc, handlers, music) {
    const screen = doc.createElement("div");
    screen.id = "study-mode-focus";
    screen.hidden = true;
    screen.setAttribute("role", "dialog");
    screen.setAttribute("aria-modal", "true");
    screen.setAttribute("aria-label", "Focus timer");
    const recording = doc.createElement("p");
    recording.className = "study-mode-rec";
    recording.hidden = true;
    recording.textContent = "REC";
    const phase = doc.createElement("p");
    phase.className = "study-mode-phase";
    const clock = doc.createElement("p");
    clock.className = "study-mode-clock";
    const actions = doc.createElement("div");
    actions.className = "study-mode-actions";
    const toggle = iconButton4(doc, handlers.onToggle, ICONS.play, "Start");
    toggle.dataset.icon = "start";
    const skip2 = iconButton4(doc, handlers.onSkip, ICONS.skip, "Skip");
    const reset2 = iconButton4(doc, handlers.onReset, ICONS.reset, "Reset");
    const lyricsButton = iconButton4(doc, handlers.onLyrics, ICONS.lyrics, "Lyrics");
    lyricsButton.setAttribute("aria-pressed", "false");
    const fullscreen = iconButton4(doc, () => void toggleDocumentFullscreen(screen), ICONS.expand, "Full screen");
    fullscreen.dataset.icon = "expand";
    fullscreen.setAttribute("aria-label", "Toggle document full screen");
    const exit = actionButton(doc, () => close(), "Exit");
    exit.setAttribute("aria-label", "Exit focus timer");
    actions.append(toggle, skip2, reset2);
    const top = doc.createElement("div");
    top.className = "study-mode-focus-top";
    top.append(lyricsButton, fullscreen, exit);
    const card = doc.createElement("div");
    card.className = "study-mode-timer-card";
    card.append(recording, phase, clock, actions);
    const player = mountNowPlaying(doc, music);
    const lyrics = mountLyricPanel(doc, (positionMs) => music.seek(positionMs));
    const main = doc.createElement("div");
    main.className = "study-mode-focus-main";
    main.append(card, player.element);
    const stage = doc.createElement("div");
    stage.className = "study-mode-stage";
    stage.append(main, lyrics.element);
    screen.append(top, stage);
    doc.body.append(screen);
    const background = mountDynamicBackground(screen);
    let open = false;
    let previousFocus = null;
    const onKey = (event) => {
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(screen.querySelectorAll(FOCUSABLE)).filter(
        (element) => element.closest("[hidden]") === null
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      const active = doc.activeElement;
      const outside = !screen.contains(active);
      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFullscreenChange = () => {
      const isFullscreen = doc.fullscreenElement === screen;
      const icon = isFullscreen ? "collapse" : "expand";
      if (fullscreen.dataset.icon !== icon) {
        fullscreen.dataset.icon = icon;
        setIcon2(fullscreen, ICONS[icon]);
      }
      setLabel(fullscreen, isFullscreen ? "Exit full screen" : "Full screen");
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
      update(view, flags) {
        background.update({
          enabled: flags?.background?.enabled === true,
          trackKey: flags?.background?.trackKey ?? "",
          colors: flags?.background?.colors ?? ["#121212", "#1db954", "#535353"],
          coverUrl: flags?.background?.coverUrl ?? null,
          musicPlaying: flags?.background?.musicPlaying === true,
          reducedMotion: flags?.background?.reducedMotion === true,
          visible: open,
          motion: flags?.background?.motion ?? "calm",
          intensity: flags?.background?.intensity ?? 70,
          style: flags?.background?.style ?? "glass"
        });
        const glass = (flags?.background?.style ?? "glass") === "glass";
        screen.classList.toggle("is-glass", glass);
        player.update(open);
        const lyricFeed = flags?.lyrics;
        const lyricsOn = open && lyricFeed?.show === true;
        screen.classList.toggle("is-lyrics", lyricsOn);
        lyricsButton.setAttribute("aria-pressed", lyricFeed?.show === true ? "true" : "false");
        lyrics.update({
          show: lyricFeed?.show === true,
          visible: lyricsOn,
          status: lyricFeed?.status ?? "idle",
          page: lyricFeed?.page ?? { sync: "none", lines: [], provider: "" },
          positionMs: lyricFeed?.positionMs ?? 0,
          playing: lyricFeed?.playing === true,
          reducedMotion: lyricFeed?.reducedMotion === true,
          trackUri: lyricFeed?.trackUri ?? ""
        });
        const isRecording = flags?.recording === true;
        recording.hidden = !isRecording;
        screen.classList.toggle("is-recording", isRecording);
        screen.setAttribute("aria-label", isRecording ? "Focus timer, recording" : "Focus timer");
        phase.textContent = view.phaseLabel;
        clock.textContent = view.timeLabel;
        toggle.setAttribute("aria-label", view.tooltip);
        if (toggle.dataset.icon !== view.primaryAction) {
          toggle.dataset.icon = view.primaryAction;
          setIcon2(toggle, view.primaryAction === "pause" ? ICONS.pause : ICONS.play);
        }
        setLabel(toggle, view.primaryLabel);
        skip2.disabled = view.status === "idle";
      },
      isOpen: () => open,
      destroy() {
        player.destroy();
        lyrics.destroy();
        background.destroy();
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
  function iconButton4(doc, onClick, icon, label) {
    const element = actionButton(doc, onClick, "");
    const mark = doc.createElement("span");
    mark.className = "study-mode-icon";
    mark.innerHTML = icon;
    const text2 = doc.createElement("span");
    text2.className = "study-mode-label";
    text2.textContent = label;
    element.append(mark, text2);
    return element;
  }
  function setIcon2(button3, icon) {
    const mark = button3.querySelector(".study-mode-icon");
    if (mark) mark.innerHTML = icon;
  }
  function setLabel(button3, label) {
    const text2 = button3.querySelector(".study-mode-label");
    if (text2 && text2.textContent !== label) text2.textContent = label;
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

  // src/ui/panel.ts
  var CHECK_FIELDS = [
    "autoStartNext",
    "volumeDipEnabled",
    "desktopNotifications",
    "chime",
    "adaptiveColors",
    "dynamicBackground",
    "showLyrics",
    "timelapseEnabled",
    "timelapseOverlayTime",
    "timelapseOverlayDate",
    "timelapseOverlayBlocks"
  ];
  var SELECT_FIELDS = ["backgroundStyle", "backgroundMotion", "timerPlacement", "floatingScope"];
  var SELECT_PARSERS = {
    backgroundStyle: parseBackgroundStyle,
    backgroundMotion: parseBackgroundMotion,
    timerPlacement: parseTimerPlacement,
    floatingScope: parseFloatingScope
  };
  var RANGE_FIELDS = ["volumeDipRatio", "backgroundIntensity", "timerScale"];
  function createPanel(deps) {
    let root = null;
    let weekSignature = "";
    let background = null;
    let backgroundHost = null;
    let wasConnected = false;
    const open = () => {
      if (!Spicetify?.PopupModal) {
        Spicetify?.showNotification?.("Study Mode is still loading.");
        return;
      }
      if (wasConnected) deps.stopCameraPreview();
      root = renderPanel(deps.getView(), {
        ...deps,
        onSaved() {
          if (root) fillSettings(root, deps.getView().settings);
        }
      });
      weekSignature = "";
      syncBackground(root);
      Spicetify.PopupModal.display({ title: "Study Mode", content: root, isLarge: true });
      wasConnected = true;
      void deps.loadPlaylists().then((playlists) => {
        if (!root?.isConnected) return;
        fillPlaylists(root, "focusPlaylistUri", playlists);
        fillPlaylists(root, "breakPlaylistUri", playlists);
      });
    };
    const syncBackground = (host) => {
      if (backgroundHost !== host || !background) {
        background?.destroy();
        background = mountDynamicBackground(host);
        backgroundHost = host;
      }
      const frame = deps.backgroundFrame();
      background?.update({ ...frame, visible: host.isConnected });
    };
    return {
      open,
      update(view) {
        if (!root?.isConnected) {
          if (wasConnected) {
            wasConnected = false;
            deps.stopCameraPreview();
          }
          return;
        }
        wasConnected = true;
        paintLive(root, view, deps);
        syncBackground(root);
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
    <div class="study-mode-chart" data-chart role="list" aria-label="Focus time over the last 7 days"></div>
    <div class="study-mode-exports">
      <button type="button" data-action="csv">Export CSV</button>
      <button type="button" data-action="json">Export JSON</button>
      <button type="button" data-action="clear">Clear history</button>
      <span class="study-mode-confirm-row" data-confirm="clear" hidden><button type="button" class="study-mode-danger" data-action="confirm-clear">Confirm delete</button><button type="button" data-action="cancel-clear">Cancel</button></span>
    </div>
    <p class="study-mode-note">Stats stay in local storage on this device. Nothing is uploaded.</p>
  `;
    root.append(stats);
    const form = document.createElement("form");
    form.innerHTML = `
    <h2>Settings</h2>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Durations &amp; Playlists</legend>
      <div class="study-mode-grid">
        ${numberField("focusMinutes", "Focus minutes", 1, 180)}
        ${numberField("shortBreakMinutes", "Break minutes", 1, 60)}
        ${numberField("longBreakMinutes", "Long break minutes", 1, 120)}
        ${numberField("cyclesBeforeLongBreak", "Focus blocks before a long break", 1, 12)}
      </div>
      ${playlistFields("focusPlaylistUri", "Focus playlist")}
      ${playlistFields("breakPlaylistUri", "Break playlist")}
    </fieldset>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Playback &amp; Alerts</legend>
      <label class="study-mode-check"><input data-field="autoStartNext" type="checkbox"> Auto-start the next block</label>
      <label class="study-mode-check"><input data-field="volumeDipEnabled" type="checkbox"> Dip the volume when playlists switch</label>
      <label>Dip level <span data-live="dip"></span>
        <input data-field="volumeDipRatio" type="range" min="0.1" max="0.8" step="0.05">
      </label>
      <label class="study-mode-check"><input data-field="desktopNotifications" type="checkbox"> Desktop notification at each block</label>
      <label class="study-mode-check"><input data-field="chime" type="checkbox"> Play a short chime</label>
    </fieldset>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Appearance &amp; Placement</legend>
      <label class="study-mode-check"><input data-field="adaptiveColors" type="checkbox"> Match colors to the current song</label>
      <label class="study-mode-check"><input data-field="dynamicBackground" type="checkbox"> Song-reactive background</label>
      <label class="study-mode-check"><input data-field="showLyrics" type="checkbox"> Show lyrics on the focus screen and widget</label>
      <label>Background strength <span data-live="bg-strength"></span>
        <input data-field="backgroundIntensity" type="range" min="20" max="100" step="5" aria-label="Background strength">
      </label>
      <label>Background style
        <select data-field="backgroundStyle">
          <option value="glass">Glass (cover visible)</option>
          <option value="blur">Blur</option>
        </select>
      </label>
      <label>Background motion
        <select data-field="backgroundMotion">
          <option value="off">Still</option>
          <option value="calm">Calm</option>
          <option value="flow">Flow</option>
        </select>
      </label>
      <label>Timer placement
        <select data-field="timerPlacement">
          <option value="floating">Floating widget</option>
          <option value="player-bar">Player bar</option>
        </select>
      </label>
      <label>Show floating widget
        <select data-field="floatingScope">
          <option value="lyrics">On the lyrics view</option>
          <option value="window">Everywhere</option>
        </select>
      </label>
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
    </fieldset>
    <fieldset class="study-mode-group">
      <legend class="study-mode-group-title">Webcam Timelapse</legend>
      <p class="study-mode-note">Off unless you turn it on. Frames stay in memory on this computer and are never uploaded. The camera closes whenever a focus block is not running.</p>
      <label class="study-mode-check"><input data-field="timelapseEnabled" type="checkbox"> Record a webcam timelapse during focus</label>
      <div class="study-mode-grid">
        ${numberField("timelapseIntervalSec", "Seconds between frames", 2, 120)}
        ${numberField("timelapseFps", "Video frames per second", 1, 30)}
        ${numberField("timelapseTargetSec", "Target length in seconds (0 keeps every frame)", 0, 180)}
      </div>
      <label class="study-mode-check"><input data-field="timelapseOverlayTime" type="checkbox"> Stamp focus time on each frame</label>
      <label class="study-mode-check"><input data-field="timelapseOverlayDate" type="checkbox"> Stamp the date</label>
      <label class="study-mode-check"><input data-field="timelapseOverlayBlocks" type="checkbox"> Stamp the block number</label>
      <div class="study-mode-actions">
        <button type="button" data-action="test-camera">Test camera</button>
        <button type="button" data-action="stop-camera" hidden>Stop preview</button>
        <button type="button" data-action="save-timelapse">Save timelapse</button>
      </div>
      <video data-camera-preview playsinline muted autoplay hidden></video>
      <p class="study-mode-note" data-live="camera" role="status" aria-live="polite"></p>
    </fieldset>
    <div class="study-mode-actions">
      <button type="submit" class="study-mode-primary">Save settings</button>
    </div>
    <p class="study-mode-error" data-live="error" role="status" aria-live="polite"></p>
  `;
    root.append(form);
    fillSettings(root, view.settings);
    paintLive(root, view, deps);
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
    const clearButton = stats.querySelector("[data-action='clear']");
    const confirmRow = stats.querySelector("[data-confirm='clear']");
    const confirmButton = stats.querySelector("[data-action='confirm-clear']");
    const showClearConfirm = (confirming) => {
      if (!(clearButton instanceof HTMLElement) || !(confirmRow instanceof HTMLElement)) return;
      clearButton.hidden = confirming;
      confirmRow.hidden = !confirming;
      if (confirming) {
        if (confirmButton instanceof HTMLElement) confirmButton.focus();
      } else {
        clearButton.focus();
      }
    };
    clearButton?.addEventListener("click", () => showClearConfirm(true));
    stats.querySelector("[data-action='cancel-clear']")?.addEventListener("click", () => showClearConfirm(false));
    confirmButton?.addEventListener("click", () => {
      deps.clearSessions();
      showClearConfirm(false);
    });
    const syncDependencies = () => {
      syncControlDependencies(root, deps.getView().settings, deps.timelapseStatus(), previewShowing(root));
    };
    for (const name of CHECK_FIELDS) {
      field(form, name)?.addEventListener("change", () => {
        deps.save({ [name]: readChecked(root, name) });
        syncDependencies();
      });
    }
    for (const name of SELECT_FIELDS) {
      field(form, name)?.addEventListener("change", () => {
        deps.save({ [name]: SELECT_PARSERS[name](readValue(root, name)) });
        syncDependencies();
      });
    }
    const ratio = field(form, "volumeDipRatio");
    ratio?.addEventListener("input", () => paintDip(root));
    ratio?.addEventListener("change", () => deps.save({ volumeDipRatio: readNumber2(root, "volumeDipRatio") }));
    const strength = field(form, "backgroundIntensity");
    strength?.addEventListener("input", () => paintStrength(root));
    strength?.addEventListener("change", () => deps.save({ backgroundIntensity: readNumber2(root, "backgroundIntensity") }));
    form.addEventListener("input", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.type !== "number" && target.type !== "text") return;
      const status = root.querySelector("[data-live='error']");
      if (status?.classList.contains("study-mode-saved")) {
        status.textContent = "";
        status.classList.remove("study-mode-saved");
      }
    });
    form.querySelector("[data-action='test-camera']")?.addEventListener("click", () => {
      const video = root.querySelector("[data-camera-preview]");
      const message = root.querySelector("[data-live='camera']");
      if (!(video instanceof HTMLVideoElement)) return;
      if (message) message.textContent = "Opening the camera\u2026";
      void deps.testCamera(video).then((result) => {
        if (!root.isConnected) {
          deps.stopCameraPreview();
          return;
        }
        video.hidden = !result.ok;
        if (message) {
          message.textContent = result.ok ? "Live preview. Stop preview when you are done. This does not record." : `${result.error.title}. ${result.error.body}`;
        }
        syncDependencies();
      });
    });
    form.querySelector("[data-action='stop-camera']")?.addEventListener("click", () => {
      deps.stopCameraPreview();
      const video = root.querySelector("[data-camera-preview]");
      if (video instanceof HTMLVideoElement) video.hidden = true;
      const message = root.querySelector("[data-live='camera']");
      if (message) message.textContent = "Preview stopped. The camera is closed.";
      syncDependencies();
      const test = form.querySelector("[data-action='test-camera']");
      if (test instanceof HTMLElement) test.focus();
    });
    form.querySelector("[data-action='save-timelapse']")?.addEventListener("click", () => {
      const message = root.querySelector("[data-live='camera']");
      if (message) message.textContent = "Building the video\u2026";
      void deps.saveTimelapse();
    });
    form.querySelector("[data-field='timerSizeMode']")?.addEventListener("change", () => {
      const mode = parseTimerSizeMode(readValue(root, "timerSizeMode"));
      const scale = mode === "compact" || mode === "normal" || mode === "large" ? PRESET_SCALE[mode] : readNumber2(root, "timerScale");
      deps.setTimerSize(mode, scale);
    });
    form.querySelector("[data-field='timerScale']")?.addEventListener("input", () => {
      deps.setTimerSize("custom", clampTimerScale(readNumber2(root, "timerScale")));
    });
    form.querySelector("[data-action='focus-screen']")?.addEventListener("click", () => {
      Spicetify?.PopupModal?.hide?.();
      deps.openFocus();
    });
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
        if (!(select instanceof HTMLSelectElement) || !(input instanceof HTMLInputElement) || !select.value) return;
        input.value = select.value;
        const uri = normalizePlaylistUri(select.value);
        if (uri) deps.save({ [name]: uri });
      });
    }
    return root;
  }
  function paintLive(root, view, deps) {
    const scale = resolveTimerScale({
      mode: view.settings.timerSizeMode,
      customScale: view.settings.timerScale,
      containerWidth: root.clientWidth,
      containerHeight: Math.max(root.clientHeight, 180),
      naturalWidth: TIMER_NATURAL_SIZE.panel.width,
      naturalHeight: TIMER_NATURAL_SIZE.panel.height
    });
    root.style.setProperty("--study-timer-scale", String(scale));
    for (const name of CHECK_FIELDS) {
      const control = field(root, name);
      if (control instanceof HTMLInputElement && document.activeElement !== control) {
        control.checked = view.settings[name];
      }
    }
    for (const name of [...SELECT_FIELDS, "timerSizeMode"]) {
      const control = field(root, name);
      if (control instanceof HTMLSelectElement && document.activeElement !== control) {
        control.value = view.settings[name];
      }
    }
    for (const name of RANGE_FIELDS) {
      const control = field(root, name);
      if (control instanceof HTMLInputElement && document.activeElement !== control) {
        control.value = String(view.settings[name]);
      }
    }
    setText(root, "scale", `${Math.round(view.settings.timerScale * 100)}%`);
    setText(root, "phase", view.timer.phaseLabel);
    setText(root, "clock", view.timer.timeLabel);
    setText(root, "today", view.todayLabel);
    setText(root, "streak", String(view.streak));
    setText(root, "count", `${view.sessionCount} session${view.sessionCount === 1 ? "" : "s"}`);
    const toggle = root.querySelector("[data-action='toggle']");
    if (toggle && toggle.textContent !== view.timer.primaryLabel) toggle.textContent = view.timer.primaryLabel;
    const skip2 = root.querySelector("[data-action='skip']");
    if (skip2 instanceof HTMLButtonElement) skip2.disabled = view.timer.status === "idle";
    const status = deps.timelapseStatus();
    const showingPreview = previewShowing(root);
    if (!showingPreview) {
      setText(
        root,
        "camera",
        status.error ? `${status.error.title}. ${status.error.body}` : timelapseStatusText({
          enabled: view.settings.timelapseEnabled,
          recording: status.recording,
          frames: status.frames,
          full: status.full,
          ready: status.ready,
          errorTitle: null
        })
      );
    }
    syncControlDependencies(root, view.settings, status, showingPreview);
    paintDip(root);
    paintStrength(root);
  }
  function previewShowing(root) {
    const video = root.querySelector("[data-camera-preview]");
    return video instanceof HTMLVideoElement && video.srcObject != null;
  }
  function syncControlDependencies(root, settings, status, showingPreview) {
    setDisabled(root, "volumeDipRatio", !settings.volumeDipEnabled);
    for (const name of ["backgroundIntensity", "backgroundStyle", "backgroundMotion"]) {
      setDisabled(root, name, !settings.dynamicBackground);
    }
    setDisabled(root, "floatingScope", settings.timerPlacement === "player-bar");
    for (const name of [
      "timelapseIntervalSec",
      "timelapseFps",
      "timelapseTargetSec",
      "timelapseOverlayTime",
      "timelapseOverlayDate",
      "timelapseOverlayBlocks"
    ]) {
      setDisabled(root, name, !settings.timelapseEnabled);
    }
    const stop = root.querySelector("[data-action='stop-camera']");
    if (stop instanceof HTMLElement) stop.hidden = !showingPreview;
    const save = root.querySelector("[data-action='save-timelapse']");
    if (save instanceof HTMLButtonElement) save.disabled = !status.ready && status.frames < 2;
  }
  function setDisabled(root, name, disabled) {
    const control = field(root, name);
    if (!(control instanceof HTMLInputElement) && !(control instanceof HTMLSelectElement)) return;
    if (control.disabled !== disabled) control.disabled = disabled;
    const label = control.closest("label");
    if (!label) return;
    if (disabled) label.dataset.disabled = "true";
    else label.removeAttribute("data-disabled");
  }
  function paintDip(root) {
    const input = field(root, "volumeDipRatio");
    if (input instanceof HTMLInputElement) setText(root, "dip", `${Math.round(Number(input.value) * 100)}%`);
  }
  function paintStrength(root) {
    const input = field(root, "backgroundIntensity");
    if (input instanceof HTMLInputElement) setText(root, "bg-strength", `${input.value}%`);
  }
  function paintChart(host, week) {
    host.replaceChildren();
    const max = Math.max(...week.map((day) => day.focusMs), 1);
    for (const day of week) {
      const column = document.createElement("div");
      column.className = "study-mode-col";
      column.setAttribute("role", "listitem");
      column.setAttribute("aria-label", `${day.label} (${day.date}): ${formatDuration(day.focusMs)}`);
      const value = document.createElement("span");
      value.className = "study-mode-bar-value";
      value.textContent = day.focusMs > 0 ? formatDuration(day.focusMs) : "";
      const track = document.createElement("div");
      track.className = "study-mode-bar-track";
      const bar = document.createElement("div");
      bar.className = "study-mode-bar";
      bar.style.height = day.focusMs === 0 ? "0%" : `${Math.max(8, Math.round(day.focusMs / max * 100))}%`;
      bar.title = `${day.date}: ${formatDuration(day.focusMs)}`;
      track.append(bar);
      const label = document.createElement("span");
      label.textContent = day.label;
      column.append(value, track, label);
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
    setChecked(root, "dynamicBackground", settings.dynamicBackground);
    setChecked(root, "showLyrics", settings.showLyrics);
    setValue(root, "backgroundIntensity", String(settings.backgroundIntensity));
    setValue(root, "backgroundMotion", settings.backgroundMotion);
    setValue(root, "backgroundStyle", settings.backgroundStyle);
    setValue(root, "timelapseIntervalSec", String(settings.timelapseIntervalSec));
    setValue(root, "timelapseFps", String(settings.timelapseFps));
    setValue(root, "timelapseTargetSec", String(settings.timelapseTargetSec));
    setChecked(root, "timelapseEnabled", settings.timelapseEnabled);
    setChecked(root, "timelapseOverlayTime", settings.timelapseOverlayTime);
    setChecked(root, "timelapseOverlayDate", settings.timelapseOverlayDate);
    setChecked(root, "timelapseOverlayBlocks", settings.timelapseOverlayBlocks);
    setValue(root, "timerSizeMode", settings.timerSizeMode);
    setValue(root, "timerPlacement", settings.timerPlacement);
    setValue(root, "floatingScope", settings.floatingScope);
    setValue(root, "timerScale", String(settings.timerScale));
    paintDip(root);
    paintStrength(root);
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
        dynamicBackground: readChecked(root, "dynamicBackground"),
        showLyrics: readChecked(root, "showLyrics"),
        backgroundIntensity: readNumber2(root, "backgroundIntensity"),
        backgroundMotion: parseBackgroundMotion(readValue(root, "backgroundMotion")),
        backgroundStyle: parseBackgroundStyle(readValue(root, "backgroundStyle")),
        timelapseEnabled: readChecked(root, "timelapseEnabled"),
        timelapseIntervalSec: readNumber2(root, "timelapseIntervalSec"),
        timelapseFps: readNumber2(root, "timelapseFps"),
        timelapseTargetSec: readNumber2(root, "timelapseTargetSec"),
        timelapseOverlayTime: readChecked(root, "timelapseOverlayTime"),
        timelapseOverlayDate: readChecked(root, "timelapseOverlayDate"),
        timelapseOverlayBlocks: readChecked(root, "timelapseOverlayBlocks"),
        timerSizeMode: parseTimerSizeMode(readValue(root, "timerSizeMode")),
        timerPlacement: parseTimerPlacement(readValue(root, "timerPlacement")),
        floatingScope: parseFloatingScope(readValue(root, "floatingScope")),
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
  function setText(root, name, text2) {
    const node = root.querySelector(`[data-live='${name}']`);
    if (node && node.textContent !== text2) node.textContent = text2;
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
    <div class="study-mode-field-group">
      <label for="study-mode-${name}-select">${label}</label>
      <select id="study-mode-${name}-select" data-field="${name}-select"></select>
      <input data-field="${name}" type="text" aria-label="${label} URI or link" placeholder="spotify:playlist:\u2026 or https://open.spotify.com/playlist/\u2026" spellcheck="false">
    </div>
  `;
  }

  // src/ui/styles.ts
  var CSS = `
#study-mode-cluster,
#study-mode-panel,
#study-mode-widget,
#study-mode-focus {
  --study-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --study-ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}
#study-mode-cluster button,
#study-mode-panel button,
#study-mode-widget button,
#study-mode-focus button {
  transition: transform 140ms var(--study-ease-out), background-color 150ms ease, color 150ms ease, opacity 150ms ease;
}
#study-mode-cluster button:active:not(:disabled),
#study-mode-panel button:active:not(:disabled),
#study-mode-widget button:active:not(:disabled),
#study-mode-focus button:active:not(:disabled) {
  transform: scale(0.97);
}
#study-mode-cluster button svg,
#study-mode-panel button svg,
#study-mode-widget button svg,
#study-mode-focus button svg {
  pointer-events: none;
}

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
#study-mode-cluster[hidden] {
  display: none;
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
@media (hover: hover) and (pointer: fine) {
  #study-mode-cluster button:hover:where(:not(:disabled)) {
    color: var(--study-text, var(--spice-text, #fff));
    background: color-mix(in srgb, var(--study-text, var(--spice-text, #fff)) 8%, transparent);
  }
}
#study-mode-cluster button:focus-visible {
  outline: 2px solid var(--study-accent, var(--spice-button, #1ed760));
  outline-offset: 1px;
}
#study-mode-cluster button:disabled {
  opacity: 0.38;
  cursor: default;
}
#study-mode-cluster button.study-mode-secondary {
  max-width: calc(40px * var(--study-timer-scale, 1));
  transition: max-width 160ms var(--study-ease-out), min-width 160ms var(--study-ease-out), opacity 140ms ease, padding 160ms var(--study-ease-out), margin 160ms var(--study-ease-out), transform 140ms var(--study-ease-out), background-color 150ms ease;
}
#study-mode-cluster[data-status="idle"] button.study-mode-secondary {
  max-width: 0;
  min-width: 0;
  margin-left: calc(-2px * var(--study-timer-scale, 1));
  padding: 0;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
  visibility: hidden;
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
  position: relative;
  box-sizing: border-box;
  max-width: 100%;
  padding: 20px;
  border-radius: 16px;
  overflow: hidden;
  color: var(--study-text, var(--spice-text, #fff));
  font-size: 14px;
  line-height: 1.4;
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
#study-mode-panel fieldset.study-mode-group {
  min-width: 0;
  margin: 14px 0;
  padding: 14px 16px;
  border: 1px solid color-mix(in srgb, var(--study-text, var(--spice-text, #fff)) 12%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--study-bg, var(--spice-card, #121212)) 42%, transparent);
}
#study-mode-panel legend.study-mode-group-title {
  padding: 0 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--study-muted, var(--spice-subtext, #b3b3b3));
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
  background: color-mix(in srgb, var(--study-text, var(--spice-text, #fff)) 10%, transparent);
  color: var(--study-text, var(--spice-text, #fff));
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  #study-mode-panel button:hover:where(:not(:disabled)) {
    background: color-mix(in srgb, var(--study-text, var(--spice-text, #fff)) 18%, transparent);
  }
}
#study-mode-panel .study-mode-primary {
  background: var(--study-accent, var(--spice-button, #1ed760));
  color: var(--study-on-accent, var(--spice-button-text, #000));
  transition: transform 140ms var(--study-ease-out), background-color 0.5s ease, color 0.5s ease, opacity 150ms ease;
}
#study-mode-panel .study-mode-danger {
  background: #e91429;
  color: #fff;
}
@media (hover: hover) and (pointer: fine) {
  #study-mode-panel .study-mode-primary:hover:not(:disabled) {
    background: color-mix(in srgb, var(--study-accent, var(--spice-button, #1ed760)) 86%, var(--study-on-accent, var(--spice-button-text, #000)));
  }
  #study-mode-panel .study-mode-danger:hover:not(:disabled) {
    background: #c8101f;
  }
}
#study-mode-panel button:disabled {
  opacity: 0.4;
  cursor: default;
}
#study-mode-panel button[hidden],
#study-mode-panel [data-confirm][hidden] {
  display: none;
}
#study-mode-panel button:focus-visible,
#study-mode-panel input:focus-visible,
#study-mode-panel select:focus-visible {
  outline: 2px solid var(--study-accent, var(--spice-button, #1ed760));
  outline-offset: 2px;
}
#study-mode-panel .study-mode-confirm-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
#study-mode-panel .study-mode-confirm-row[hidden] {
  display: none;
}
#study-mode-panel [data-disabled="true"] {
  opacity: 0.45;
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
  color: var(--study-muted, var(--spice-subtext, #b3b3b3));
  font-size: 12px;
  font-weight: 600;
}
#study-mode-panel label.study-mode-check {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  color: var(--study-text, var(--spice-text, #fff));
  font-size: 14px;
}
#study-mode-panel .study-mode-field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin-bottom: 12px;
}
#study-mode-panel .study-mode-field-group label {
  margin: 0;
}
#study-mode-panel input[type="text"],
#study-mode-panel input[type="number"],
#study-mode-panel select {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--study-text, var(--spice-text, #fff)) 18%, transparent);
  border-radius: 8px;
  padding: 8px 10px;
  background: color-mix(in srgb, var(--study-bg, var(--spice-card, #121212)) 72%, transparent);
  color: var(--study-text, var(--spice-text, #fff));
  font: inherit;
}
#study-mode-panel select option {
  background: var(--study-bg, var(--spice-card, #121212));
  color: var(--study-text, var(--spice-text, #fff));
}
#study-mode-panel input:disabled,
#study-mode-panel select:disabled {
  opacity: 0.45;
  cursor: default;
}
#study-mode-panel input[type="range"] {
  width: 100%;
  accent-color: var(--study-accent, var(--spice-button, #1ed760));
}
#study-mode-panel input[type="checkbox"] {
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
  min-width: 0;
  color: var(--study-muted, var(--spice-subtext, #b3b3b3));
  font-size: 11px;
}
#study-mode-panel .study-mode-bar-value {
  min-height: 1.2em;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: var(--study-muted, var(--spice-subtext, #b3b3b3));
}
#study-mode-panel .study-mode-bar-track {
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 72px;
  border-radius: 6px 6px 2px 2px;
  background: color-mix(in srgb, var(--study-text, var(--spice-text, #fff)) 8%, transparent);
}
#study-mode-panel .study-mode-bar {
  width: 100%;
  border-radius: 6px 6px 0 0;
  background: var(--study-accent, var(--spice-button, #1ed760));
  transition: background-color 0.5s ease;
}
#study-mode-panel .study-mode-note {
  color: var(--study-muted, var(--spice-subtext, #b3b3b3));
  font-size: 12px;
}
@media (max-width: 520px) {
  #study-mode-panel {
    padding: 16px;
  }
  #study-mode-panel .study-mode-grid {
    grid-template-columns: 1fr;
  }
  #study-mode-panel .study-mode-clock {
    font-size: calc(48px * var(--study-timer-scale, 1));
  }
}

#study-mode-focus > :not(.study-mode-bg),
#study-mode-panel > :not(.study-mode-bg),
#study-mode-widget > :not(.study-mode-bg) {
  position: relative;
  z-index: 1;
}

#study-mode-widget {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 55;
  box-sizing: border-box;
  overflow: hidden;
  color: var(--study-text, #fff);
  border: 1px solid color-mix(in srgb, var(--study-accent, #1ed760) 55%, transparent);
  border-radius: 22px;
  background: color-mix(in srgb, var(--study-bg, #121212) 88%, transparent);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
  -webkit-app-region: no-drag;
  pointer-events: auto;
  will-change: transform;
  transition: background-color 0.5s ease, color 0.5s ease;
}
#study-mode-widget[data-expanded="false"] {
  border-radius: 999px;
}
#study-mode-widget.is-dragging,
#study-mode-widget.is-nudging {
  transition: none;
}
#study-mode-widget.is-dragging,
#study-mode-widget.is-dragging .study-mode-chip,
#study-mode-widget.is-dragging .study-mode-handle {
  cursor: grabbing;
}
#study-mode-widget.is-dragging .study-mode-chip:active {
  transform: none;
}
#study-mode-widget[hidden] {
  display: none;
}
#study-mode-widget .study-mode-chip,
#study-mode-widget .study-mode-card {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
#study-mode-widget .study-mode-chip[hidden],
#study-mode-widget .study-mode-card[hidden] {
  display: none;
}
#study-mode-widget button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: calc(32px * var(--study-timer-scale, 1));
  min-height: calc(32px * var(--study-timer-scale, 1));
  padding: 0 calc(8px * var(--study-timer-scale, 1));
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--study-text, #fff) 10%, transparent);
  color: inherit;
  font: inherit;
  font-size: calc(12px * var(--study-timer-scale, 1));
  font-weight: 700;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  #study-mode-widget button:hover:where(:not(:disabled)) {
    background: color-mix(in srgb, var(--study-text, #fff) 18%, transparent);
  }
}
#study-mode-widget button:focus-visible,
#study-mode-widget .study-mode-handle:focus-visible,
#study-mode-widget .study-mode-chip:focus-visible {
  outline: 2px solid var(--study-accent, #1ed760);
  outline-offset: 2px;
}
#study-mode-widget button[aria-pressed="true"] {
  background: var(--study-accent, #1ed760);
  color: var(--study-on-accent, #000);
}
#study-mode-widget button:disabled {
  opacity: 0.35;
  cursor: default;
}
#study-mode-widget svg {
  display: block;
  width: calc(16px * var(--study-timer-scale, 1));
  height: calc(16px * var(--study-timer-scale, 1));
}
#study-mode-widget .study-mode-chip {
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  cursor: grab;
  touch-action: none;
  transition: opacity 180ms var(--study-ease-out), transform 180ms var(--study-ease-drawer);
}
@starting-style {
  #study-mode-widget .study-mode-chip {
    opacity: 0;
    transform: scale(0.92);
  }
}
#study-mode-widget .study-mode-ring {
  position: absolute;
  inset: 5px;
  width: calc(100% - 10px);
  height: calc(100% - 10px);
  transform: rotate(-90deg);
}
#study-mode-widget .study-mode-ring-track,
#study-mode-widget .study-mode-ring-value {
  fill: none;
  stroke-width: 2.4;
}
#study-mode-widget .study-mode-ring-track {
  stroke: color-mix(in srgb, var(--study-text, #fff) 22%, transparent);
}
#study-mode-widget .study-mode-ring-value {
  stroke: var(--study-accent, #1ed760);
  stroke-linecap: round;
}
#study-mode-widget .study-mode-chip-time {
  position: relative;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.03em;
}
#study-mode-widget .study-mode-chip-time.is-long {
  font-size: 9.5px;
  letter-spacing: -0.05em;
}
#study-mode-widget .study-mode-card {
  display: flex;
  flex-direction: column;
  gap: calc(6px * var(--study-timer-scale, 1));
  padding: calc(11px * var(--study-timer-scale, 1));
  overflow: auto;
  transform-origin: var(--widget-origin, top right);
  transition: opacity 180ms var(--study-ease-out), transform 180ms var(--study-ease-drawer);
}
@starting-style {
  #study-mode-widget .study-mode-card {
    opacity: 0;
    transform: scale(0.95);
  }
}
#study-mode-widget.is-lyrics .study-mode-card {
  overflow: hidden;
}
#study-mode-widget .study-mode-handle {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: grab;
  touch-action: none;
}
#study-mode-widget .study-mode-phase {
  font-size: calc(11px * var(--study-timer-scale, 1));
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--study-accent, #1ed760);
}
#study-mode-widget .study-mode-clock {
  margin: 0;
  font-size: calc(42px * var(--study-timer-scale, 1));
  font-weight: 700;
  line-height: 0.95;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.04em;
}
#study-mode-widget .study-mode-meter {
  flex: 0 0 auto;
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--study-text, #fff) 16%, transparent);
  overflow: hidden;
}
#study-mode-widget .study-mode-meter span {
  display: block;
  height: 100%;
  width: 100%;
  border-radius: inherit;
  background: var(--study-accent, #1ed760);
  transform-origin: left center;
  transform: scaleX(0);
  will-change: transform;
}
#study-mode-widget .study-mode-actions,
#study-mode-widget .study-mode-quick {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 6px;
}
#study-mode-widget .study-mode-quick {
  padding-right: 28px;
}
#study-mode-widget .study-mode-resize {
  position: absolute;
  right: 8px;
  bottom: 8px;
  z-index: 3;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  min-width: 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  border-radius: 8px;
  background: color-mix(in srgb, var(--study-text, #fff) 16%, transparent);
  color: var(--study-text, #fff);
  cursor: nwse-resize;
  touch-action: none;
}
#study-mode-widget .study-mode-resize svg {
  width: 12px;
  height: 12px;
  opacity: 0.7;
  pointer-events: none;
}
@media (hover: hover) and (pointer: fine) {
  #study-mode-widget .study-mode-resize:hover {
    background: color-mix(in srgb, var(--study-text, #fff) 26%, transparent);
  }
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
  justify-content: flex-start;
  gap: 16px;
  padding: 32px;
  box-sizing: border-box;
  overflow-y: auto;
  background: var(--study-bg, #0e0e0e);
  color: var(--study-text, #fff);
  transition: opacity 200ms var(--study-ease-out), transform 200ms var(--study-ease-out);
}
@starting-style {
  #study-mode-focus {
    opacity: 0;
    transform: scale(0.985);
  }
}
#study-mode-focus[hidden] {
  display: none;
}
#study-mode-focus > .study-mode-bg {
  position: fixed;
}
#study-mode-focus svg {
  display: block;
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  pointer-events: none;
}
#study-mode-focus .study-mode-focus-top {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  width: min(1100px, 100%);
}
#study-mode-focus .study-mode-focus-top button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--study-text, #fff) 12%, transparent);
  color: var(--study-text, #fff);
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  #study-mode-focus .study-mode-focus-top button:hover:where(:not(:disabled)) {
    background: color-mix(in srgb, var(--study-text, #fff) 20%, transparent);
  }
}
#study-mode-focus .study-mode-focus-top button[aria-pressed="true"] {
  background: var(--study-accent, #1ed760);
  color: var(--study-on-accent, #000);
}
#study-mode-focus .study-mode-focus-top button:focus-visible {
  outline: 2px solid var(--study-accent, #1ed760);
  outline-offset: 2px;
}
#study-mode-focus .study-mode-focus-top button:disabled {
  opacity: 0.4;
  cursor: default;
}
#study-mode-focus .study-mode-focus-top svg {
  width: 15px;
  height: 15px;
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
  text-shadow: 0 2px 16px color-mix(in srgb, var(--study-bg, #0e0e0e) 45%, transparent);
}
#study-mode-focus .study-mode-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
#study-mode-focus .study-mode-actions button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 96px;
  min-height: 48px;
  padding: 12px 18px;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--study-text, #fff) 12%, transparent);
  color: var(--study-text, #fff);
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  #study-mode-focus .study-mode-actions button:hover:where(:not(:disabled)) {
    background: color-mix(in srgb, var(--study-text, #fff) 20%, transparent);
  }
}
#study-mode-focus .study-mode-actions button:focus-visible {
  outline: 3px solid var(--study-accent, #1ed760);
  outline-offset: 3px;
}
#study-mode-focus .study-mode-actions button:first-child {
  background: var(--study-accent, #1ed760);
  color: var(--study-on-accent, #000);
}
#study-mode-focus .study-mode-actions button:disabled {
  opacity: 0.4;
  cursor: default;
}
.study-mode-rec {
  display: inline-flex;
  align-items: center;
  margin-left: calc(4px * var(--study-timer-scale, 1));
  padding: calc(2px * var(--study-timer-scale, 1)) calc(5px * var(--study-timer-scale, 1));
  border-radius: 999px;
  background: #e91429;
  color: #fff;
  font-size: calc(9px * var(--study-timer-scale, 1));
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1;
}
#study-mode-focus .study-mode-rec {
  margin: 0;
  padding: 8px 14px;
  font-size: clamp(0.85rem, 2vw, 1.1rem);
}
#study-mode-widget .study-mode-chip .study-mode-rec {
  position: absolute;
  top: auto;
  right: auto;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  padding: 1px 4px;
  font-size: 7px;
  line-height: 1.1;
}
.study-mode-rec[hidden] {
  display: none;
}
#study-mode-panel video[data-camera-preview] {
  display: block;
  width: 100%;
  max-height: 220px;
  margin: 8px 0 4px;
  border-radius: 12px;
  background: #000;
  object-fit: cover;
}
#study-mode-panel video[data-camera-preview][hidden] {
  display: none;
}

.study-mode-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  border-radius: inherit;
}
.study-mode-bg[hidden] {
  display: none;
}
.study-mode-bg-art,
.study-mode-bg-blob,
.study-mode-bg-scrim {
  position: absolute;
  inset: 0;
}
.study-mode-bg-art {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.2);
  filter: blur(var(--study-bg-blur, 48px));
  opacity: 0;
  transition: opacity var(--study-bg-fade, 900ms) ease;
}
.study-mode-bg.is-glass .study-mode-bg-art {
  transform: scale(1.04);
  filter: blur(var(--study-bg-blur, 4px)) saturate(1.15);
}
.study-mode-bg-sheen {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: linear-gradient(
    115deg,
    color-mix(in srgb, #fff 14%, transparent),
    transparent 32%,
    transparent 58%,
    color-mix(in srgb, #fff 5%, transparent)
  );
}
.study-mode-bg.is-glass .study-mode-bg-sheen {
  opacity: 0.7;
}
.study-mode-bg-blob {
  inset: auto;
  left: var(--blob-x, 20%);
  top: var(--blob-y, 20%);
  width: var(--blob-size, 55%);
  height: var(--blob-size, 55%);
  border-radius: 50%;
  background: var(--blob-color, #1db954);
  filter: blur(var(--study-bg-blur, 48px));
  transform: translate3d(0, 0, 0);
  will-change: transform;
}
.study-mode-bg.is-moving .study-mode-bg-blob {
  animation: study-bg-drift var(--study-bg-duration, 34s) ease-in-out infinite;
}
.study-mode-bg.is-moving .study-mode-bg-blob:nth-child(3) {
  animation-duration: calc(var(--study-bg-duration, 34s) * 1.35);
  animation-direction: reverse;
}
.study-mode-bg-scrim {
  background: color-mix(in srgb, var(--study-bg, #0e0e0e) calc(var(--study-bg-scrim, 0.68) * 100%), transparent);
}
@keyframes study-bg-drift {
  0% { transform: translate3d(0, 0, 0) scale(1); }
  50% { transform: translate3d(8%, -6%, 0) scale(1.08); }
  100% { transform: translate3d(0, 0, 0) scale(1); }
}

#study-mode-focus .study-mode-stage {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  width: min(680px, calc(100% - 48px));
  margin: auto;
}
#study-mode-focus .study-mode-timer-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
#study-mode-focus.is-glass .study-mode-timer-card,
#study-mode-focus.is-glass .study-mode-player,
#study-mode-widget.is-glass .study-mode-card {
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--study-text, #fff) 18%, transparent), transparent 46%),
    color-mix(in srgb, var(--study-bg, #121212) 44%, transparent);
  backdrop-filter: blur(14px) saturate(1.5);
  -webkit-backdrop-filter: blur(14px) saturate(1.5);
  border: 1px solid color-mix(in srgb, var(--study-text, #fff) 24%, transparent);
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--study-text, #fff) 30%, transparent), inset 0 -1px 0 color-mix(in srgb, var(--study-text, #fff) 8%, transparent), 0 18px 44px rgba(0, 0, 0, 0.22);
}
#study-mode-focus.is-glass .study-mode-timer-card {
  border-radius: 32px;
  padding: 28px 36px 22px;
}
.study-mode-player {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(520px, 100%);
  box-sizing: border-box;
  padding: 12px 14px;
  border-radius: 22px;
  background: color-mix(in srgb, var(--study-bg, #121212) 46%, transparent);
  color: var(--study-text, #fff);
}
.study-mode-player[hidden] {
  display: none;
}
.study-mode-track {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.study-mode-cover {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  object-fit: cover;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.28);
}
.study-mode-track-names {
  min-width: 0;
}
.study-mode-track-title,
.study-mode-track-artist {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.study-mode-track-title {
  font-weight: 700;
}
.study-mode-track-artist {
  color: var(--study-muted, color-mix(in srgb, var(--study-text, #fff) 75%, transparent));
  font-size: 12px;
}
.study-mode-transport {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
.study-mode-player button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.study-mode-player button svg {
  width: 16px;
  height: 16px;
}
.study-mode-player button:focus-visible {
  outline: 2px solid var(--study-accent, #1ed760);
  outline-offset: 2px;
}
.study-mode-player button[aria-pressed="true"] {
  color: var(--study-accent, #1ed760);
}
.study-mode-player button:disabled {
  opacity: 0.35;
  cursor: default;
}
.study-mode-player .study-mode-play {
  width: 44px;
  height: 44px;
  background: var(--study-text, #fff);
  color: var(--study-bg, #111);
}
.study-mode-times {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 8px;
  align-items: center;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.study-mode-seek {
  position: relative;
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--study-text, #fff) 22%, transparent);
  cursor: pointer;
  touch-action: none;
}
.study-mode-seek::before {
  content: "";
  position: absolute;
  inset: -9px 0;
}
.study-mode-seek[aria-disabled="true"] {
  cursor: default;
}
.study-mode-seek-fill {
  position: absolute;
  inset: 0;
  width: 100%;
  border-radius: inherit;
  background: var(--study-text, #fff);
  transform-origin: left center;
  transform: scaleX(0);
  will-change: transform;
  pointer-events: none;
}
.study-mode-seek-thumb {
  position: absolute;
  top: 50%;
  left: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--study-text, #fff);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  transform: translate(-50%, -50%) scale(0);
  opacity: 0;
  pointer-events: none;
  transition: transform 140ms var(--study-ease-out), opacity 140ms ease;
}
.study-mode-seek:focus-visible .study-mode-seek-thumb,
.study-mode-seek.is-seeking .study-mode-seek-thumb {
  transform: translate(-50%, -50%) scale(1);
  opacity: 1;
}
.study-mode-seek:focus-visible {
  outline: 2px solid var(--study-accent, #1ed760);
  outline-offset: 3px;
}
.study-mode-volume {
  display: flex;
  align-items: center;
  gap: 8px;
}
.study-mode-volume input {
  flex: 1;
  min-width: 0;
  accent-color: var(--study-text, #fff);
}
#study-mode-widget .study-mode-player {
  flex: 0 0 auto;
  width: 100%;
  padding: 4px 2px;
  gap: 6px;
  background: transparent;
  border: 0;
  box-shadow: none;
}
#study-mode-widget .study-mode-player button {
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
  padding: 0;
  background: transparent;
}
#study-mode-widget .study-mode-player button[aria-pressed="true"] {
  background: transparent;
  color: var(--study-accent, #1ed760);
}
#study-mode-widget .study-mode-player .study-mode-play {
  width: 38px;
  height: 38px;
  min-width: 38px;
  min-height: 38px;
  background: var(--study-text, #fff);
  color: var(--study-bg, #111);
}
@media (hover: hover) and (pointer: fine) {
  .study-mode-seek:hover .study-mode-seek-thumb {
    transform: translate(-50%, -50%) scale(1);
    opacity: 1;
  }
  .study-mode-player button:hover:not(:disabled),
  #study-mode-widget .study-mode-player button:hover:not(:disabled) {
    background: color-mix(in srgb, var(--study-text, #fff) 12%, transparent);
  }
  .study-mode-player .study-mode-play:hover:not(:disabled),
  #study-mode-widget .study-mode-player .study-mode-play:hover:not(:disabled) {
    background: color-mix(in srgb, var(--study-text, #fff) 86%, var(--study-bg, #111));
  }
}
#study-mode-widget .study-mode-cover {
  width: 36px;
  height: 36px;
}
#study-mode-focus.is-lyrics .study-mode-stage {
  width: min(1100px, calc(100% - 28px));
  display: grid;
  grid-template-columns: minmax(260px, 400px) minmax(0, 1fr);
  align-items: center;
  gap: 22px;
}
#study-mode-focus.is-lyrics .study-mode-clock {
  font-size: clamp(2.4rem, 6vw, 4.2rem);
}
#study-mode-focus .study-mode-focus-main {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-width: 0;
}
.study-mode-lyrics-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-height: min(72vh, 760px);
}
.study-mode-lyrics-panel[hidden] {
  display: none;
}
#study-mode-focus.is-glass .study-mode-lyrics-panel {
  box-sizing: border-box;
  padding: 16px 20px;
  border-radius: 28px;
  background: color-mix(in srgb, var(--study-bg, #121212) 42%, transparent);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid color-mix(in srgb, var(--study-text, #fff) 16%, transparent);
}
.study-mode-lyric-scroll {
  box-sizing: border-box;
  padding: 4px;
  overflow: auto;
  max-height: min(68vh, 720px);
}
.study-mode-lyric-line {
  display: block;
  width: 100%;
  margin: 0.08em 0;
  padding: 0.08em 0.15em;
  border: 0;
  background: transparent;
  color: var(--study-text, #fff);
  font-family: ui-rounded, "SF Pro Rounded", "Avenir Next", "Segoe UI", sans-serif;
  font-size: clamp(1.7rem, 3.6vw, 3.15rem);
  font-weight: 800;
  line-height: 1.12;
  letter-spacing: -0.035em;
  text-align: left;
  opacity: 0.42;
  filter: blur(var(--line-blur, 0px));
  transform: translateZ(0);
}
button.study-mode-lyric-line {
  cursor: pointer;
}
#study-mode-widget button.study-mode-lyric-line,
#study-mode-focus button.study-mode-lyric-line {
  transition: opacity 150ms ease;
}
#study-mode-widget button.study-mode-lyric-line:active,
#study-mode-focus button.study-mode-lyric-line:active {
  transform: translateZ(0);
}
button.study-mode-lyric-line:focus-visible,
#study-mode-widget button.study-mode-lyric-line:focus-visible {
  outline: 2px solid var(--study-accent, #1ed760);
  outline-offset: 2px;
  border-radius: 8px;
}
@media (hover: hover) and (pointer: fine) {
  button.study-mode-lyric-line:hover {
    opacity: 0.85;
  }
}
.study-mode-lyric-line.is-sung {
  opacity: 0.58;
}
@media (hover: hover) and (pointer: fine) {
  button.study-mode-lyric-line.is-sung:hover {
    opacity: 0.85;
  }
}
.study-mode-lyric-line.is-active,
button.study-mode-lyric-line.is-active:hover {
  opacity: 1;
  filter: none;
  font-size: clamp(1.95rem, 4vw, 3.5rem);
}
.study-mode-lyric-line.is-static {
  filter: none;
  opacity: 0.92;
  font-size: clamp(1.35rem, 2.4vw, 2rem);
}
.study-mode-lyric-line.is-background {
  font-size: 0.62em;
  margin-left: 1.1em;
  opacity: 0.72;
}
.study-mode-lyric-line.is-opposite {
  text-align: right;
}
.study-mode-lyric-line.is-line-fill,
.study-mode-lyric-word {
  background-image: linear-gradient(
    90deg,
    color-mix(in srgb, var(--study-text, #fff) 94%, transparent) var(--fill, -20%),
    color-mix(in srgb, var(--study-text, #fff) 42%, transparent) calc(var(--fill, -20%) + 20%)
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.study-mode-lyric-line.is-static,
.study-mode-lyric-line.is-static.is-line-fill {
  background-image: none;
  -webkit-background-clip: border-box;
  background-clip: border-box;
  color: var(--study-text, #fff);
}
.study-mode-lyric-word {
  display: inline-block;
  white-space: pre;
  transform: translate3d(0, var(--lift, 0px), 0) scale(var(--scale, 0.95));
  filter: drop-shadow(0 0 var(--glow, 0px) color-mix(in srgb, var(--study-text, #fff) 75%, transparent));
  will-change: transform;
}
.study-mode-lyric-line.is-dots {
  filter: none;
  letter-spacing: 0.35em;
}
.study-mode-lyric-dot {
  display: inline-block;
  width: 0.42em;
  height: 0.42em;
  margin: 0 0.18em;
  border-radius: 50%;
  background: var(--study-text, #fff);
  opacity: var(--dot-opacity, 0.35);
  transform: scale(var(--scale, 0.75));
  vertical-align: middle;
}
.study-mode-lyrics-note,
.study-mode-lyrics-credit {
  margin: 8px 0 0;
  color: var(--study-muted, color-mix(in srgb, var(--study-text, #fff) 75%, transparent));
  font-size: 13px;
}
.study-mode-lyrics-note[hidden],
.study-mode-lyrics-credit[hidden] {
  display: none;
}
#study-mode-widget .study-mode-lyrics-panel {
  flex: 1 1 auto;
  min-height: 96px;
  max-height: none;
  overflow: hidden;
}
#study-mode-widget .study-mode-lyric-scroll {
  flex: 1 1 auto;
  min-height: 0;
  max-height: none;
  overflow-y: auto;
}
#study-mode-widget .study-mode-lyric-line,
#study-mode-widget .study-mode-lyric-line.is-active {
  display: block;
  min-width: 0;
  min-height: 0;
  height: auto;
  border-radius: 0;
  background-color: transparent;
  font-size: calc(20px * var(--study-timer-scale, 1));
  font-weight: 800;
}
#study-mode-widget .study-mode-lyric-line.is-active {
  font-size: calc(22px * var(--study-timer-scale, 1));
}
#study-mode-widget .study-mode-lyric-line:hover {
  background-color: transparent;
}
#study-mode-widget .study-mode-lyric-line.is-line-fill,
#study-mode-widget .study-mode-lyric-word {
  background-image: linear-gradient(
    90deg,
    color-mix(in srgb, var(--study-text, #fff) 94%, transparent) var(--fill, -20%),
    color-mix(in srgb, var(--study-text, #fff) 42%, transparent) calc(var(--fill, -20%) + 20%)
  );
  background-color: transparent;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
#study-mode-widget .study-mode-lyric-line.is-static {
  background-image: none;
  color: var(--study-text, #fff);
}
#study-mode-widget.is-lyrics .study-mode-clock {
  font-size: calc(28px * var(--study-timer-scale, 1));
}
@media (max-width: 760px) {
  #study-mode-focus {
    padding: 20px 16px;
  }
  #study-mode-focus .study-mode-stage {
    width: 100%;
  }
  #study-mode-focus.is-lyrics .study-mode-stage {
    width: 100%;
    grid-template-columns: minmax(0, 1fr);
  }
  #study-mode-focus.is-glass .study-mode-timer-card {
    padding: 22px 20px 18px;
  }
  .study-mode-lyric-scroll {
    max-height: 40vh;
  }
}
@media (prefers-reduced-motion: reduce) {
  .study-mode-bg.is-moving .study-mode-bg-blob,
  .study-mode-lyric-line,
  .study-mode-lyric-word,
  .study-mode-lyric-dot {
    animation: none;
  }
  .study-mode-bg-art {
    transition: none;
  }
  #study-mode-widget,
  #study-mode-widget .study-mode-chip,
  #study-mode-widget .study-mode-card,
  #study-mode-focus,
  .study-mode-seek-thumb {
    transition: opacity 150ms ease, background-color 200ms ease, color 200ms ease;
  }
  #study-mode-cluster button,
  #study-mode-cluster button.study-mode-secondary,
  #study-mode-panel button,
  #study-mode-panel .study-mode-primary,
  #study-mode-widget button,
  #study-mode-focus button {
    transition: background-color 150ms ease, color 150ms ease, opacity 150ms ease;
  }
  #study-mode-cluster button:active:not(:disabled),
  #study-mode-panel button:active:not(:disabled),
  #study-mode-widget button:active:not(:disabled),
  #study-mode-focus button:active:not(:disabled) {
    transform: none;
  }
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
    const timelapse = createTimelapse(document);
    const endTimelapse = () => {
      void timelapse.finish(controller.getSettings()).catch((error) => {
        console.error("[study-mode] timelapse", error);
      });
    };
    const applySize = (mode, scale) => {
      controller.updateSettings({ timerSizeMode: mode, timerScale: scale });
      render();
    };
    const music = createMusicPort();
    const lyricLoader = createLyricLoader(fetchSpotifyLyrics);
    const focus = mountFocusScreen(document, {
      onToggle: () => {
        controller.toggle();
        render();
      },
      onSkip: () => {
        controller.skip();
        endTimelapse();
        render();
      },
      onReset: () => {
        controller.reset();
        endTimelapse();
        render();
      },
      onLyrics: () => {
        controller.updateSettings({ showLyrics: !controller.getSettings().showLyrics });
        render();
      }
    }, music);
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
        endTimelapse();
        render();
      },
      reset: () => {
        controller.reset();
        endTimelapse();
        render();
      },
      clearSessions: () => {
        controller.clearSessions();
        render();
      },
      exportCsv: () => controller.exportCsv(),
      exportJson: () => controller.exportJson(),
      loadPlaylists: fetchUserPlaylists,
      timelapseStatus: () => timelapse.status(),
      testCamera: (video) => timelapse.testCamera(video),
      stopCameraPreview: () => timelapse.stopPreview(),
      saveTimelapse: () => {
        void timelapse.save(controller.getSettings());
      },
      setTimerSize: applySize,
      openFocus: () => focus.toggle(),
      backgroundFrame: () => readBackgroundFrame(document, controller.getSettings())
    });
    const theme = createThemeSync(document);
    const handlers = {
      onToggle: () => {
        controller.toggle();
        render();
      },
      onSkip: () => {
        controller.skip();
        endTimelapse();
        render();
      },
      onReset: () => {
        controller.reset();
        endTimelapse();
        render();
      },
      onOpen: () => {
        panel.open();
        render();
      },
      onFocus: () => focus.toggle(),
      onResize: (scale) => applySize("custom", scale),
      onExpanded: (expanded) => {
        controller.updateSettings({ widgetExpanded: expanded });
        render();
      },
      onMove: (anchor) => {
        controller.updateSettings({ widgetX: anchor.x, widgetY: anchor.y });
        render();
      },
      onSize: (mode) => applySize(mode, PRESET_SCALE[mode]),
      onLyrics: () => {
        controller.updateSettings({ showLyrics: !controller.getSettings().showLyrics });
        render();
      }
    };
    const cluster = mountTimerCluster(document, handlers);
    const widget = mountStudyWidget(document, handlers, music);
    const render = () => {
      const view = controller.view();
      const settings = controller.getSettings();
      try {
        timelapse.sync(controller.getState(), settings, Date.now());
      } catch (error) {
        console.error("[study-mode] timelapse", error);
      }
      const recording = timelapse.isRecording();
      const lyricsVisible = findLyricsHost(document) !== null;
      const focusOpen = focus.isOpen();
      const background = readBackgroundFrame(document, settings);
      const sizing = {
        mode: settings.timerSizeMode,
        scale: settings.timerScale,
        recording,
        lyricsVisible,
        focusOpen,
        placement: settings.timerPlacement,
        scope: settings.floatingScope,
        background
      };
      cluster.update(view.timer, sizing);
      const state = controller.getState();
      const trackUri = Spicetify?.Player?.data?.item?.uri ?? "";
      const widgetOpen = shouldShowWidget({
        lyricsVisible,
        focusOpen,
        placement: settings.timerPlacement,
        scope: settings.floatingScope
      }) && settings.widgetExpanded;
      if (settings.showLyrics && (focusOpen || widgetOpen)) lyricLoader.ensure(trackUri);
      let positionMs = 0;
      let playing = false;
      try {
        positionMs = Spicetify?.Player?.getProgress?.() ?? 0;
        playing = Spicetify?.Player?.isPlaying?.() === true;
      } catch {
        positionMs = 0;
        playing = false;
      }
      const lyricFeed = {
        show: settings.showLyrics,
        visible: settings.showLyrics,
        status: lyricLoader.status(),
        page: lyricLoader.page(),
        positionMs,
        playing,
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        trackUri: lyricLoader.uri()
      };
      focus.update(view.timer, { recording, background, lyrics: lyricFeed });
      widget.update({
        view: view.timer,
        lyricsVisible,
        focusOpen,
        placement: settings.timerPlacement,
        scope: settings.floatingScope,
        expanded: settings.widgetExpanded,
        anchor: { x: settings.widgetX, y: settings.widgetY },
        mode: settings.timerSizeMode,
        scale: settings.timerScale,
        progress: blockProgress(remainingMs(state, Date.now()), state.durationMs),
        recording,
        background,
        lyrics: lyricFeed
      });
      panel.update(view);
      theme.sync(settings.adaptiveColors);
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
