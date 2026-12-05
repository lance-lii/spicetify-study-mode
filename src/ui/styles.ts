const CSS = `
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
  position: relative;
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
  overflow: hidden;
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
#study-mode-focus > :not(.study-mode-bg),
#study-mode-panel > :not(.study-mode-bg),
#study-mode-lyrics > :not(.study-mode-bg) {
  position: relative;
  z-index: 1;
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
@media (prefers-reduced-motion: reduce) {
  .study-mode-bg.is-moving .study-mode-bg-blob,
  .study-mode-bg-art {
    animation: none;
    transition: none;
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
