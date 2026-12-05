const svg = (body: string): string =>
  `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  study: svg(
    `<path d="M2.5 2.2h6.4c1.3 0 2.3 1 2.3 2.3V13.2H4.2c-.9 0-1.7.7-1.7 1.6V2.2z"/><path d="M11.2 4.2h1.6v7.8c0 .6-.4 1-1 1H6" fill="none" stroke="currentColor" stroke-width="1.3"/>`,
  ),
  play: svg(`<path d="M4.2 2.6v10.8L13 8 4.2 2.6z"/>`),
  pause: svg(`<path d="M3.5 2.5h3.2v11H3.5zm5.8 0H12.5v11H9.3z"/>`),
  skip: svg(`<path d="M2.5 3.2v9.6L10 8 2.5 3.2zM11.2 3.2h2.1v9.6h-2.1z"/>`),
  reset: svg(
    `<path d="M8 2.4a5.6 5.6 0 1 1-4.6 8.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.1 5.2V2.6H5.8"/>`,
  ),
  previous: svg(`<path d="M13.2 3.2v9.6L5.6 8l7.6-4.8zM3.4 3.2h2v9.6h-2z"/>`),
  next: svg(`<path d="M2.8 3.2v9.6L10.4 8 2.8 3.2zM10.8 3.2h2v9.6h-2z"/>`),
  shuffle: svg(
    `<path d="M2 4.2h2.2l6.2 7.6H13M2 11.8h2.2l1.6-2M10.2 4.2H13M11.4 2.8 13 4.2 11.4 5.6M11.4 10.4 13 11.8l-1.6 1.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  repeat: svg(
    `<path d="M3 8a5 5 0 0 1 8.2-3.8M13 8a5 5 0 0 1-8.2 3.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M10.2 2.6 11.6 4.2 9.6 4.8M5.8 13.4 4.4 11.8 6.4 11.2"/>`,
  ),
  repeatOne: svg(
    `<path d="M3 8a5 5 0 0 1 8.2-3.8M13 8a5 5 0 0 1-8.2 3.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M8 6.2v4.2M6.8 7.1 8 6.2"/>`,
  ),
  heart: svg(
    `<path d="M8 13.2S2.6 9.6 2.6 6.2A2.7 2.7 0 0 1 8 5.2a2.7 2.7 0 0 1 5.4 1c0 3.4-5.4 7-5.4 7z" fill="none" stroke="currentColor" stroke-width="1.3"/>`,
  ),
  heartFilled: svg(`<path d="M8 13.2S2.6 9.6 2.6 6.2A2.7 2.7 0 0 1 8 5.2a2.7 2.7 0 0 1 5.4 1c0 3.4-5.4 7-5.4 7z"/>`),
  volume: svg(
    `<path d="M3 6.2h2.2L8.2 3.6v8.8L5.2 9.8H3zM10 6.2a2.6 2.6 0 0 1 0 3.6M11.6 4.6a4.6 4.6 0 0 1 0 6.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`,
  ),
  volumeMuted: svg(
    `<path d="M3 6.2h2.2L8.2 3.6v8.8L5.2 9.8H3zM10.2 6.4l3.2 3.2M13.4 6.4l-3.2 3.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`,
  ),
  lyrics: svg(
    `<path d="M3 3.2h10v9.6H3z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5 6h6M5 8.2h6M5 10.4h3.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`,
  ),
  collapse: svg(
    `<path d="M6 2v4H2M10 2v4h4M14 10h-4v4M2 10h4v4" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
  ),
  expand: svg(
    `<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
  ),
  gear: svg(
    `<path d="M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z"/><path d="M6.7 1.6h2.6l.3 1.5c.3.1.6.2.9.4l1.4-.6 1.3 2.2-1.1 1.1c.1.3.1.6.1.9s0 .6-.1.9l1.1 1.1-1.3 2.2-1.4-.6c-.3.2-.6.3-.9.4l-.3 1.5H6.7l-.3-1.5c-.3-.1-.6-.2-.9-.4l-1.4.6-1.3-2.2 1.1-1.1A3.6 3.6 0 0 1 3.6 8c0-.3 0-.6.1-.9L2.6 6.1 3.9 3.9l1.4.6c.3-.2.6-.3.9-.4l.5-2.5z"/>`,
  ),
};
