export type PlayerState = 'playing' | 'paused' | 'ended' | 'other';
/** Our own number for "the player did not load". Real YouTube errors are 2 and higher. */
export const NOT_LOADED = 0;

export interface PlayerOptions {
  id: string;
  start: number;
  /** Start at once. Only after a tap that asks for it. */
  play?: boolean;
  /** Made for kids: nothing about the person who watches may be used for adverts or suggestions. */
  kids?: boolean;
  onState: (s: PlayerState) => void;
  onError: (code: number) => void;
}
export type MountPlayer = (el: HTMLElement, o: PlayerOptions) => { time: () => number; /** Goes to a second and plays from there. */ jump: (seconds: number) => void; destroy: () => void };

interface YTPlayer { getCurrentTime?: () => number; seekTo?: (seconds: number, load: boolean) => void; playVideo?: () => void; destroy?: () => void }
interface YTApi { Player: new (el: HTMLElement, o: unknown) => YTPlayer }
declare global {
  interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void }
}

const WAIT = 20_000;
let loading: Promise<YTApi> | null = null;
function loadApi(): Promise<YTApi> {
  return (loading ??= new Promise((done, fail) => {
    const script = document.createElement('script');
    const giveUp = () => { clearTimeout(late); loading = null; script.remove(); fail(new Error('player did not load')); };
    const late = setTimeout(giveUp, WAIT); // otherwise a slow connection leaves a black square without a word
    window.onYouTubeIframeAPIReady = () => { clearTimeout(late); done(window.YT!); };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = giveUp;
    document.head.append(script);
  }));
}
const STATES: Record<number, PlayerState> = { 0: 'ended', 1: 'playing', 2: 'paused' };

/** YouTube's own player. It never starts without a tap. */
export const mountPlayer: MountPlayer = (el, { id, start, play, kids, onState, onError }) => {
  let player: YTPlayer | null = null;
  let closed = false;
  loadApi().then((YT) => {
    if (closed) return;
    const holder = document.createElement('div'); // YouTube replaces this element with its player
    el.replaceChildren(holder);
    player = new YT.Player(holder, {
      videoId: id, width: '100%', height: '100%', ...(kids ? { host: 'https://www.youtube-nocookie.com' } : {}),
      playerVars: { playsinline: 1, rel: 0, start, ...(play ? { autoplay: 1 } : {}) },
      events: {
        onStateChange: (e: { data: number }) => { if (!closed) onState(STATES[e.data] ?? 'other'); },
        onError: (e: { data: number }) => { if (!closed) onError(e.data); },
      },
    });
  }, () => { if (!closed) onError(NOT_LOADED); });
  return {
    time: () => player?.getCurrentTime?.() ?? 0,
    jump: (seconds) => { player?.seekTo?.(seconds, true); player?.playVideo?.(); },
    destroy: () => { closed = true; player?.destroy?.(); el.replaceChildren(); },
  };
};
