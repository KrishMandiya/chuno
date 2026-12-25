import { subject } from '../catalog/subjects';
import type { FeedItem, Lang, PathState, SubjectId, Video } from '../types';
import { judge } from './judge';
import { mainsFor, nextStep, remaining, stepIndex } from './path';
import { level, mayEnter, placeVideo } from './place';
import { inOrder } from './series';
import { steady } from './steady';

export interface FeedInput {
  videos: Video[];
  paths: PathState[];
  removed: Set<string>;
  langs: Lang[];
  gone: Set<string>;
  /** Changes the order of extras once a day. */
  day: string;
  /** Subjects that get more places. */
  focus?: SubjectId[];
  /** The lessons of each suggested course, first to last. */
  courses?: string[][];
}

/** Of every 5 places, 3 are for subjects in focus. */
const FOCUS_PLACES = [true, false, true, false, true];

const EVERY = 10;
const NEXT_PLACE = 5; // the 6th of every 10
const CHANNEL_GAP = 3;

/** The same input always gives the same order. */
export function buildFeed({ videos, paths, removed, langs, gone, day, focus = [], courses = [] }: FeedInput): FeedItem[] {
  const byId = new Map(videos.map((v) => [v.id, v]));
  const refused = new Map<string, number>();
  for (const id of removed) {
    const c = byId.get(id)?.channelId;
    if (c) refused.set(c, (refused.get(c) ?? 0) + 1);
  }

  const queues = paths.map((p) => {
    const { steps } = subject(p.subject), inFocus = focus.includes(p.subject);
    const k = stepIndex(p);
    const step = steps[k];
    if (!step) return { inFocus, now: [], next: [] };
    const out = new Set([...removed, ...p.done]);
    const asItems = (ids: string[], why: 'main' | 'next', stepName: string): FeedItem[] =>
      ids.flatMap((id) => { const video = byId.get(id); return video && !out.has(id) ? [{ video, why, stepName }] : []; });

    const mains = asItems(remaining(p, removed, langs, gone), 'main', step.name);
    const mainIds = new Set(mains.map((m) => m.video.id));
    // Early steps and "easier videos" care more about level.
    const levelWeight = k < 2 || p.easy ? 2 : 1;
    const extras = videos
      .filter((v) => v.subject === p.subject && mayEnter(v, step) && !out.has(v.id) && !mainIds.has(v.id) && langs.includes(v.lang) && judge(v).ok && placeVideo(v) === k && !(p.easy && level(v) === 2))
      .map((v) => ({
        v,
        // Lower comes first. Refused channels come later, never disappear.
        order: level(v) * levelWeight + steady(v.id + day) * 1.5 + Math.min(1, (refused.get(v.channelId) ?? 0) * 0.12) - (v.picked ? 0.6 : 0)
          // YouTube gives its best answers first.
          + (v.found ? Math.min(1.5, step.more.indexOf(v.id) * 0.05) : 0),
      }))
      .sort((a, b) => a.order - b.order || (a.v.id < b.v.id ? -1 : 1))
      .map(({ v }) => v);

    const after = nextStep(p);
    return { inFocus, now: [...mains, ...inOrder(extras, courses).map((video): FeedItem => ({ video, why: 'step', stepName: step.name }))], next: after ? asItems(mainsFor(after, langs, gone), 'next', after.name) : [] };
  });

  const feed: FeedItem[] = [];
  // Subjects take turns, those in focus among themselves and the others among themselves.
  const groups = [true, false].map((f) => ({ queues: queues.filter((q) => q.inFocus === f), turn: 0 }));
  const takeFrom = (group: (typeof groups)[number], kind: 'now' | 'next'): boolean => {
    for (let i = 0; i < group.queues.length; i++) {
      const at = (group.turn + i) % group.queues.length;
      const queue = group.queues[at]![kind];
      if (!queue.length) continue;
      const recent = feed.slice(-CHANNEL_GAP).map((x) => x.video.channelId);
      const free = queue[0]!.why === 'main' ? 0 : queue.findIndex((x) => !recent.includes(x.video.channelId));
      feed.push(queue.splice(Math.max(0, free), 1)[0]!);
      group.turn = (at + 1) % group.queues.length;
      return true;
    }
    return false;
  };
  for (let place = 0; queues.some((q) => q.now.length); place = (place + 1) % EVERY) {
    const [first, second] = FOCUS_PLACES[place % FOCUS_PLACES.length] ? [groups[0]!, groups[1]!] : [groups[1]!, groups[0]!];
    const take = (kind: 'now' | 'next') => takeFrom(first, kind) || takeFrom(second, kind);
    if (place === NEXT_PLACE && take('next')) continue;
    take('now');
  }
  return feed;
}
