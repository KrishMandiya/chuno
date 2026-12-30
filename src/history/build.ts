import type { Watched } from '../types';

const midnight = (at: number, back = 0) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime(); };
export const isSameDay = (a: number, b: number): boolean => midnight(a) === midnight(b);
const nameOf = (at: number, now: number): string => {
  const day = midnight(at);
  if (day === midnight(now)) return 'Today';
  if (day === midnight(now, 1)) return 'Yesterday';
  const d = new Date(at), year = d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })}, ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}${year}`;
};

export interface Day { name: string; list: Watched[] }
/** Watched videos by day, newest first. `done`: finished videos in their order, for those without a day. */
export function byDay(history: Iterable<Watched>, done: string[], now: number): Day[] {
  const order = new Map(done.map((id, i) => [id, i])), days: Day[] = [];
  const sorted = [...history].sort((a, b) => b.when - a.when || (order.get(b.id) ?? -1) - (order.get(a.id) ?? -1));
  for (const w of sorted) {
    const name = w.when ? nameOf(w.when, now) : 'Earlier';
    if (days.at(-1)?.name === name) days.at(-1)!.list.push(w); else days.push({ name, list: [w] });
  }
  return days;
}
