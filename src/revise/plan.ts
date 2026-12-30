import type { Revise } from '../types';

/** Days until the next question, by how often it was remembered in a row. */
const DAYS = [1, 7, 30];
export const KNOWN = DAYS.length;
const DAY = 86_400_000;

/** The start of a day, so that something is due for the whole day. */
const dayFrom = (now: number, days: number): number => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime(); };
/** The latest day that this app would ever choose. */
export const latest = (now: number): number => dayFrom(now, DAYS.at(-1)!);

/** The person wrote what they learned. */
export const firstTime = (id: string, line: string, now: number): Revise => ({ id, line, times: 0, due: dayFrom(now, DAYS[0]!), when: now });
/** Remembered: the next time is later, and after the third time it is known. Forgotten: it starts again. */
export function answer({ id, line, times }: Revise, remembered: boolean, now: number): Revise {
  const next = remembered ? times + 1 : 0;
  return { id, line, times: next, ...(next < KNOWN ? { due: dayFrom(now, DAYS[next]!) } : {}), when: now };
}
export const isDue = (r: Revise | undefined, now: number): boolean => r?.due !== undefined && r.due <= now;
/** What is due today, the longest waiting first. */
export const dueNow = (list: Iterable<Revise>, now: number): Revise[] => [...list].filter((r) => isDue(r, now)).sort((a, b) => a.due! - b.due! || a.when - b.when);

export function nextTime(r: Revise, now: number): string {
  if (r.due === undefined) return 'You know this one now. It does not come back.';
  const days = Math.round((r.due - dayFrom(now, 0)) / DAY);
  return days <= 1 ? 'It comes back tomorrow.' : `It comes back in ${days} days.`;
}
