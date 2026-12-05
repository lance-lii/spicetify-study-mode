interface SpicetifyPlayerState {
  context?: { uri?: string };
  item?: {
    uri?: string;
    name?: string;
    album?: { uri?: string };
    artists?: { name?: string }[];
    duration?: { milliseconds?: number };
    images?: { url?: string }[];
    metadata?: {
      title?: string;
      artist_name?: string;
      album_artist_name?: string;
      duration?: string;
      image_url?: string;
      image_large_url?: string;
      image_xlarge_url?: string;
    };
  };
  positionAsOfTimestamp?: number;
}

interface SpicetifyColorSet {
  VIBRANT?: string;
  LIGHT_VIBRANT?: string;
  DARK_VIBRANT?: string;
  DESATURATED?: string;
  PROMINENT?: string;
  VIBRANT_NON_ALARMING?: string;
}

interface SpicetifyExtractedColor {
  hex?: string;
  red?: number;
  green?: number;
  blue?: number;
}

interface SpicetifyButton {
  label: string;
  element: HTMLElement;
}

interface SpicetifyGlobal {
  Player: {
    data?: SpicetifyPlayerState | null;
    playUri: (uri: string, context?: Record<string, unknown>, options?: Record<string, unknown>) => Promise<void>;
    isPlaying?: () => boolean;
    next?: () => void;
    back?: () => void;
    getDuration?: () => number;
    getShuffle?: () => boolean;
    setShuffle?: (state: boolean) => void;
    getRepeat?: () => number;
    setRepeat?: (mode: number) => void;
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
    PlayerAPI?: {
      toggleHeart?: () => Promise<boolean | void> | boolean | void;
      getHeart?: () => Promise<boolean | void> | boolean | void;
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
  colorExtractor?: (uri: string) => Promise<SpicetifyColorSet | null>;
  extractColorPreset?: (image: string | string[]) => Promise<
    { colorRaw?: SpicetifyExtractedColor | string; colorLight?: SpicetifyExtractedColor | string; colorDark?: SpicetifyExtractedColor | string; isFallback?: boolean }[]
  >;
  CosmosAsync?: {
    get: (url: string) => Promise<unknown>;
  };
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
