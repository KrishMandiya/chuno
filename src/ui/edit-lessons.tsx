import { useEffect, useRef, useState } from 'preact/hooks';
import { dropPlace } from '../courses/own';
import { Icon } from './parts';

/** A smaller movement is a tap. */
const TAP = 5;
/** Near the top or bottom of the screen the list scrolls by itself, faster closer to the edge. */
const EDGE = 110;
const FASTEST = 16;

interface Drag { pointer: number; from: number; startY: number; y: number; startScroll: number; rows: { top: number; height: number }[]; moving: boolean; frame: number }

interface Item { id: string; title: string; detail?: string }
/**
 * The lessons of an own course while editing, or the steps of a subject. The handle is dragged; everywhere else a finger scrolls.
 * A tap on the handle shows arrows, for people who cannot drag.
 */
export function EditLessons({ lessons, fixed, onMove, onRemove, onOpen }: { lessons: Item[]; /** Nothing to move. */ fixed?: boolean; onMove: (id: string, to: number) => void; onRemove?: (id: string) => void; /** The whole row opens. */ onOpen?: (id: string) => void }) {
  const list = useRef<HTMLOListElement>(null);
  const drag = useRef<Drag | null>(null);
  const [shown, setShown] = useState<{ from: number; to: number; by: number; height: number } | null>(null);
  const [arrows, setArrows] = useState<string | null>(null);

  const scroller = () => list.current!.closest('.screen')!;
  const draw = () => {
    const d = drag.current!, by = d.y - d.startY + scroller().scrollTop - d.startScroll;
    const next = { from: d.from, to: dropPlace(d.rows, d.from, by), by, height: d.rows[d.from]!.height };
    setShown(next);
    return next;
  };
  const scroll = () => {
    const d = drag.current;
    if (!d) return;
    const up = EDGE - d.y, down = d.y - (innerHeight - EDGE);
    const speed = up > 0 ? -Math.min(1, up / EDGE) : down > 0 ? Math.min(1, down / EDGE) : 0;
    if (speed) { scroller().scrollTop += Math.round(speed * FASTEST) || Math.sign(speed); draw(); }
    d.frame = requestAnimationFrame(scroll);
  };
  const stop = () => { if (drag.current) cancelAnimationFrame(drag.current.frame); drag.current = null; setShown(null); };
  useEffect(() => stop, []);

  const down = (e: PointerEvent, from: number) => {
    if (drag.current || e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rows = [...list.current!.children].map((x) => { const r = x.getBoundingClientRect(); return { top: r.top, height: r.height }; });
    drag.current = { pointer: e.pointerId, from, startY: e.clientY, y: e.clientY, startScroll: scroller().scrollTop, rows, moving: false, frame: 0 };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    d.y = e.clientY;
    if (!d.moving) {
      if (Math.abs(d.y - d.startY) < TAP) return;
      d.moving = true;
      setArrows(null);
      d.frame = requestAnimationFrame(scroll);
    }
    draw();
  };
  const moved = useRef(false); // the click after a drag is not a tap
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    moved.current = d.moving;
    const to = d.moving ? draw().to : d.from;
    stop();
    if (to !== d.from) onMove(lessons[d.from]!.id, to);
  };
  const cancel = (e: PointerEvent) => { if (drag.current?.pointer === e.pointerId) stop(); };
  const key = (e: KeyboardEvent, id: string, i: number) => {
    const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!by || drag.current) return;
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    onMove(id, i + by);
    requestAnimationFrame(() => handle.focus()); // the row has a new place in the list
  };

  const offset = (i: number): number => {
    if (!shown) return 0;
    const { from, to, by, height } = shown;
    if (i === from) return by;
    return i > from && i <= to ? -height : i < from && i >= to ? height : 0;
  };
  return (
    <ol ref={list} class={`lessons edit${shown ? ' sorting' : ''}`}>
      {lessons.map(({ id, title, detail }, i) => (
        <li key={id} class={shown?.from === i ? 'dragging' : ''} style={{ transform: shown ? `translateY(${offset(i)}px)` : undefined }}>
          {!fixed && <button
            class="grip" aria-label={`Move: ${title}`} aria-expanded={arrows === id}
            onPointerDown={(e) => down(e, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => key(e, id, i)}
            onClick={() => { if (!moved.current) setArrows(arrows === id ? null : id); moved.current = false; }}
          ><Icon name="grip" /></button>}
          {onOpen ? <button class="open" onClick={() => onOpen(id)}><span><b>{title}</b>{detail && <span class="quiet">{detail}</span>}</span><Icon name="on" /></button> : <b>{title}</b>}
          {arrows === id && (
            <>
              <button aria-label={`Move up: ${title}`} disabled={i === 0} onClick={() => onMove(id, i - 1)}><Icon name="up" /></button>
              <button aria-label={`Move down: ${title}`} disabled={i === lessons.length - 1} onClick={() => onMove(id, i + 1)}><Icon name="down" /></button>
            </>
          )}
          {onRemove && <button aria-label={`Remove: ${title}`} onClick={() => onRemove(id)}><Icon name="cross" /></button>}
        </li>
      ))}
    </ol>
  );
}
