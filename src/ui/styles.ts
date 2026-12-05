const CSS = `
#study-mode-cluster {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin: 0 8px;
  height: 32px;
  max-width: 100%;
  -webkit-app-region: no-drag;
  color: var(--spice-subtext, #b3b3b3);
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
  gap: 6px;
  height: 32px;
  min-width: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
}
#study-mode-cluster button:hover {
  color: var(--spice-text, #fff);
  background: rgba(255, 255, 255, 0.08);
}
#study-mode-cluster button:focus-visible {
  outline: 2px solid var(--spice-button, #1ed760);
  outline-offset: 1px;
}
#study-mode-cluster.is-running {
  color: var(--spice-text, #fff);
}
#study-mode-cluster.is-running .study-mode-readout {
  color: var(--spice-button, #1ed760);
}
#study-mode-cluster .study-mode-readout,
#study-mode-cluster .study-mode-phase {
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
#study-mode-cluster .study-mode-readout {
  font-size: 13px;
  font-weight: 700;
  color: var(--spice-text, #fff);
}
#study-mode-cluster .study-mode-phase {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
#study-mode-cluster svg {
  display: block;
  flex: 0 0 auto;
}

#study-mode-panel {
  color: var(--spice-text, #fff);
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
  color: var(--spice-subtext, #b3b3b3);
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
  color: var(--spice-subtext, #b3b3b3);
}
#study-mode-panel .study-mode-clock {
  margin: 2px 0 12px;
  font-size: 64px;
  font-weight: 700;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  line-height: 0.95;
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
  background: var(--spice-button, #1ed760);
  color: var(--spice-button-text, #000);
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
  accent-color: var(--spice-button, #1ed760);
}
#study-mode-panel .study-mode-error {
  min-height: 1.2em;
  color: var(--spice-notification-error, #f3727f);
}
#study-mode-panel .study-mode-saved {
  color: var(--spice-button, #1ed760);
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
  background: var(--spice-button, #1ed760);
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
    font-size: 48px;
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
