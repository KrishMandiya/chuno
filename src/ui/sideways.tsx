import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './parts';

/** Knows if a mouse is in use now. Some phones say they have one, so only a real movement or press counts. */
export function watchMouse(): () => void {
  let mouse = false, at: string | null = null;
  const look = (e: PointerEvent) => {
    const isMouse = e.pointerType === 'mouse', before = at;
    if (isMouse) at = `${e.screenX},${e.screenY}`;
    // The browser also tells of a mouse that lies still, when the page moves under it.
    if (isMouse && e.type === 'pointermove' && (before === null || before === at)) return;
    if (isMouse !== mouse) document.documentElement.classList.toggle('mouse', mouse = isMouse);
  };
  const kinds = ['pointermove', 'pointerdown'] as const;
  for (const kind of kinds) addEventListener(kind, look, { capture: true, passive: true });
  return () => { for (const kind of kinds) removeEventListener(kind, look, { capture: true }); };
}

/** A smaller movement is a click. */
const CLICK = 5;

/**
 * A row that can be wider than the screen. A finger swipes it. With a mouse there is nothing to swipe,
 * so it can be dragged, and arrows show that there is more. The keyboard reaches everything with Tab.
 */
export function Sideways({ children, row, class: name = '', label, steps }: { children: ComponentChildren; row: RefObject<HTMLElement | null>; class?: string; /** Makes it a menu with this name. */ label?: string; steps?: boolean }) {
  const [more, setMore] = useState({ back: false, on: false });
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const look = () => {
    const r = row.current;
    if (!r) return;
    const back = r.scrollLeft > 2, on = r.scrollLeft < r.scrollWidth - r.clientWidth - 2;
    setMore((m) => (m.back === back && m.on === on ? m : { back, on }));
  };
  useEffect(look); // the names or cards can have changed
  useEffect(() => { addEventListener('resize', look); void document.fonts?.ready.then(look); return () => removeEventListener('resize', look); }, []);
  const go = (way: -1 | 1) => { const r = row.current!; r.scrollBy({ left: way * r.clientWidth * 0.75, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  const move = (e: PointerEvent) => {
    const d = drag.current, r = row.current!;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.x) < CLICK) return;
    if (!d.moved) { d.moved = true; r.setPointerCapture(e.pointerId); r.classList.add('dragged'); }
    r.scrollLeft = d.from - (e.clientX - d.x);
  };
  const stop = () => {
    row.current?.classList.remove('dragged');
    if (drag.current?.moved) setTimeout(() => { drag.current = null; }); // after the click that ends a drag
    else drag.current = null;
  };
  const events = {
    onScroll: look,
    onPointerDown: (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button === 0) drag.current = { x: e.clientX, from: row.current!.scrollLeft, moved: false }; },
    onPointerMove: move, onPointerUp: stop, onPointerCancel: stop, onPointerLeave: () => { if (!drag.current?.moved) drag.current = null; },
    onClickCapture: (e: Event) => { if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); } },
    onDragStart: (e: Event) => e.preventDefault(),
  };
  const arrow = (way: 'back' | 'on') => more[way] && <button class={`arrow to-${way}`} tabIndex={-1} aria-hidden="true" onClick={() => go(way === 'on' ? 1 : -1)}><Icon name={way === 'on' ? 'on' : 'back'} /></button>;
  return (
    <div class="sideways">
      {label ? <nav aria-label={label} class={name} ref={row as RefObject<HTMLElement>} {...events}>{children}</nav> : <div class={name} data-steps={steps} ref={row as RefObject<HTMLDivElement>} {...events}>{children}</div>}
      {arrow('back')}
      {arrow('on')}
    </div>
  );
}
