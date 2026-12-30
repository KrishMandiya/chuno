import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Place, Video } from '../types';
import { clock, uploaded } from './format';

const PATHS = {
  tick: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  back: <path d="M15 5l-7 7 7 7" />,
  swap: <path d="M4 8.500h14l-4-4M20 15.500H6l4 4" />,
  on: <path d="M9 5l7 7-7 7" />,
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />,
  shorts: <><rect x="6" y="3" width="12" height="18" rx="3.5" /><path d="M10.500 9.200v5.600l4.300-2.800z" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.500 4.500" /></>,
  save: <path d="M6 4h12v16l-6-4.5L6 20z" />,
  course: <path d="M4 6h16M4 12h9M4 18h7M17.500 13.500v7M14 17h7" />,
  inCourse: <path d="M4 6h16M4 12h11M4 18h7M14.500 17.500l2.500 2.500 4.500-5" />,
  hard: <path d="M5 20v-4M12 20v-9M19 20V5" />,
  no: <><circle cx="12" cy="12" r="8" /><path d="M6.500 6.500l11 11" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  grip: <path d="M5 8.500h14M5 15.500h14" />,
  dots: <path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="3.200" />,
  undo: <path d="M8 5L4 9l4 4M4 9h9.500a5.500 5.500 0 0 1 0 11H9" />,
  up: <path d="M6 14.500l6-6 6 6" />,
  down: <path d="M6 9.500l6 6 6-6" />,
  cross: <path d="M6.500 6.500l11 11M17.500 6.500l-11 11" />,
  note: <path d="M5 19l.8-3.700L16 5.100a1.900 1.900 0 0 1 2.700 0l.2.200a1.900 1.900 0 0 1 0 2.700L8.700 18.200zM14 7.200l2.800 2.800" />,
  bulb: <path d="M9.500 18h5M10.500 21h3M9.500 18c0-2-3-3-3-7a5.500 5.500 0 0 1 11 0c0 4-3 5-3 7" />,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 7.500V12l3 2" /></>,
  week: <path d="M5 20V13M12 20V5M19 20V9" />,
  history: <path d="M4.500 12a7.500 7.500 0 1 0 2.400-5.500L4.500 8.700M4.500 4.500v4.200h4.200M12 8.200V12l2.700 1.800" />,
  link: <path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1" />,
  settings: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0" />,
};
export const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;

/** YouTube's grey "no picture", which it sends for older videos without a large picture. */
const GREY_WIDTH = 120;
/** YouTube's picture of a video, its length, and how far it was watched. */
export function Picture({ video, place, large }: { video: Video; place?: Place; large?: boolean }) {
  const small = `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`;
  const trySmall = (i: HTMLImageElement) => { if (i.src === small) return false; i.src = small; return true; };
  return (
    <span class="picture">
      <img
        src={large ? `https://i.ytimg.com/vi/${video.id}/hq720.jpg` : small} alt="" loading="lazy"
        onLoad={(e) => { if (e.currentTarget.naturalWidth === GREY_WIDTH) trySmall(e.currentTarget); }}
        onError={(e) => { if (!trySmall(e.currentTarget)) e.currentTarget.style.visibility = 'hidden'; }}
      />
      <span class="length">{clock(video.seconds)}</span>
      {place && <span class="watched"><i style={{ width: `${Math.min(100, (place.at / video.seconds) * 100)}%` }} /></span>}
    </span>
  );
}

/** YouTube's rule: every page with its videos names it, where a person sees it. */
export const Source = () => <p class="source">Videos and pictures from YouTube</p>;

/** What stands under a title. With a video also its day of upload, which stays in one piece. */
export const Detail = ({ text, of }: { text: string; of?: Video }) => <span class="quiet">{text}{of && uploaded(of.published) && <><span>, </span><span class="when">{uploaded(of.published)}</span></>}</span>;

/** How many of a few are done. */
export function Bars({ done, all }: { done: number; all: number }) {
  return <span class="bars">{Array.from({ length: all }, (_, i) => <i key={i} class={i < done ? 'full' : ''} />)}</span>;
}

/** A small video row with a picture on the left. */
export function Row({ video, place, tag, detail, dated, onOpen, card }: { video: Video; place?: Place; tag?: string; detail: string; dated?: boolean; onOpen: (id: string) => void; card?: boolean }) {
  return (
    <button class="row" data-open={video.id} data-card={card ? video.id : undefined} onClick={() => onOpen(video.id)}>
      <Picture video={video} place={place} />
      <span>
        {tag && <span class="tag">{tag}</span>}
        <span class="title">{video.title}</span>
        <Detail text={detail} of={dated ? video : undefined} />
      </span>
    </button>
  );
}

/** A sheet from the bottom of the screen. Closes with Escape or the phone's Back gesture on dialogs. */
export function Sheet({ children, onClose }: { children: ComponentChildren; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    return () => d.close?.();
  }, []);
  return <dialog ref={ref} class="sheet" onCancel={(e) => { e.preventDefault(); onClose(); }}>{children}</dialog>;
}
