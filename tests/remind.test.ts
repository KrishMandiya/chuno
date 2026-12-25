import { expect, test } from 'vitest';
import { createReminder } from '../src/feed/remind';

const SECOND = 1000, MINUTE = 60_000;
/** Scrolls every 10 seconds for so many minutes. Returns after how many minutes the reminder came. */
function scroller() {
  let t = 0;
  const r = createReminder(() => t);
  return { r, wait: (ms: number) => { t += ms; }, scroll(minutes: number) { const came: number[] = []; for (let i = 1; i <= minutes * 6; i++) { t += 10 * SECOND; if (r.scrolled()) came.push(i / 6); } return came; } };
}
test('it comes after 20 minutes of scrolling, and again 20 minutes later', () => {
  const s = scroller();
  s.r.scrolled(); // the first move only starts the time
  expect(s.scroll(19.5)).toEqual([]);
  expect(s.scroll(1)).toEqual([0.5]);
  expect(s.scroll(19)).toEqual([]);
  expect(s.scroll(0.5)).toEqual([0.5]);
});
test('opening a video starts the time again', () => {
  const s = scroller();
  s.scroll(19);
  s.r.reset();
  expect(s.scroll(19)).toEqual([]);
});
test('a phone that lies on the table is not scrolling, and a break of 5 minutes starts again', () => {
  const s = scroller();
  s.r.scrolled();
  s.scroll(10);
  s.wait(4 * MINUTE); // does not count, but what was before stays
  expect(s.scroll(9)).toEqual([]);
  expect(s.scroll(2)).toHaveLength(1);
  s.scroll(15);
  s.wait(5 * MINUTE);
  expect(s.scroll(19)).toEqual([]);
});
