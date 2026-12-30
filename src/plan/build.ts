import type { Plan } from '../types';

/** The times a person can choose, in minutes. */
export const TIMES = [15, 30, 45, 60, 90, 120];
const MOST = 4;
/** Reading one line and answering. */
const REVISE_SECONDS = 60;
/** A lesson may be this much longer than the time. */
const STRETCH = 1.15;
/** Less than this is not worth starting a long lesson for. */
const PART = 10 * 60;

export interface Candidate { id: string; /** Seconds still to watch. */ left: number; /** Where it goes on. */ from: number }

/** What fits into the time. `candidates` are in the order of the feed, and the first one always comes, if needed in part. */
export function makePlan(minutes: number, candidates: Candidate[], due: string[]): Pick<Plan, 'minutes' | 'revise' | 'items'> {
  const revise = due.slice(0, Math.floor(minutes / 3));
  let time = minutes * 60 - revise.length * REVISE_SECONDS;
  const items: Plan['items'] = [], [first, ...rest] = candidates;
  if (!first) return { minutes, revise, items };
  if (first.left > time * STRETCH) return { minutes, revise, items: [{ id: first.id, from: first.from, part: time }] };
  for (const c of [first, ...rest]) {
    if (items.length === MOST || (c !== first && c.left > time)) continue;
    items.push({ id: c.id, from: c.from, part: c.left });
    time -= c.left;
  }
  const next = rest.find((c) => !items.some((i) => i.id === c.id));
  if (next && time >= PART && items.length < MOST) items.push({ id: next.id, from: next.from, part: time });
  return { minutes, revise, items };
}
