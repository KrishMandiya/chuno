import type { Watched } from '../types';

export interface Week { from: number; to: number; name: string }
/** The week of this moment, or `back` weeks before. Monday is the first day. */
export function weekAt(now: number, back: number): Week {
  const d = new Date(now), monday = d.getDate() - ((d.getDay() + 6) % 7) - 7 * back;
  const at = (days: number) => new Date(d.getFullYear(), d.getMonth(), monday + days);
  const from = at(0), last = at(6), month = (x: Date) => x.toLocaleDateString('en-GB', { month: 'long' });
  return { from: from.getTime(), to: at(7).getTime(), name: `${from.getDate()}${month(from) === month(last) ? '' : ` ${month(from)}`} to ${last.getDate()} ${month(last)}` };
}
export const isIn = (at: number | undefined, w: Week): boolean => at !== undefined && at >= w.from && at < w.to;
/** What was finished in a week, in its order. */
export const inWeek = (history: Iterable<Watched>, w: Week): Watched[] => [...history].filter((x) => isIn(x.doneAt, w)).sort((a, b) => a.doneAt! - b.doneAt!);
