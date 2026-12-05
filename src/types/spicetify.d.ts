interface SpicetifyPlayerState {
  context?: { uri?: string };
  item?: { uri?: string };
  positionAsOfTimestamp?: number;
}

interface SpicetifyButton {
  label: string;
  element: HTMLElement;
}

interface SpicetifyGlobal {
  Player: {
    data?: SpicetifyPlayerState | null;
    playUri: (uri: string, context?: Record<string, unknown>, options?: Record<string, unknown>) => Promise<void>;
    play: () => void;
    pause: () => void;
    seek: (position: number) => void;
    getProgress: () => number;
    getVolume: () => number;
    setVolume: (level: number) => void;
    addEventListener: (type: string, callback: (event?: Event) => void) => void;
    removeEventListener: (type: string, callback: (event?: Event) => void) => void;
  };
  Platform?: {
    RootlistAPI?: {
      getContents?: () => Promise<unknown>;
    };
  };
  LocalStorage?: {
    get: (key: string) => string | null;
    set: (key: string, value: string) => void;
    remove: (key: string) => void;
  };
  PopupModal?: {
    display: (content: { title: string; content: string | Element; isLarge?: boolean }) => void;
    hide: () => void;
  };
  Playbar?: {
    Widget: new (
      label: string,
      icon: string,
      onClick?: (self: SpicetifyButton) => void,
      disabled?: boolean,
      active?: boolean,
      registerOnCreate?: boolean,
    ) => SpicetifyButton;
    Button: new (
      label: string,
      icon: string,
      onClick?: (self: SpicetifyButton) => void,
      disabled?: boolean,
      active?: boolean,
      registerOnCreate?: boolean,
    ) => SpicetifyButton;
  };
  Topbar?: {
    Button: new (
      label: string,
      icon: string,
      onClick: (self: SpicetifyButton) => void,
      disabled?: boolean,
      isRight?: boolean,
    ) => SpicetifyButton;
  };
  React?: { isValidElement?: (value: unknown) => boolean };
  showNotification?: (message: string, isError?: boolean, msTimeout?: number) => void;
  SVGIcons?: Record<string, string>;
  Tippy?: (element: Element, props: { content: string }) => { setContent: (content: string) => void };
  TippyProps?: Record<string, unknown>;
}

declare const Spicetify: SpicetifyGlobal | undefined;

interface Window {
  __studyModeStarted?: boolean;
  webkitAudioContext?: typeof AudioContext;
}
