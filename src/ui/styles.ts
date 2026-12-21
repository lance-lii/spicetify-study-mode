const CSS = `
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

export function injectStyles(doc: Document = document): void {
  if (doc.getElementById("study-mode-styles")) return;
  const style = doc.createElement("style");
  style.id = "study-mode-styles";
  style.textContent = CSS;
  doc.head.appendChild(style);
}
