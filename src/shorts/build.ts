import { judgeWords, SHORT_SECONDS } from '../feed/judge';
import { stepIndex } from '../feed/path';
import { isUnwanted, placeVideo } from '../feed/place';
import { steady } from '../feed/steady';
import type { Lang, PathState, Video } from '../types';

const MIN_SECONDS = 10;
const DAY = 86_400_000;

export interface ShortsInput { videos: Iterable<Video>; paths: PathState[]; removed: Set<string>; langs: Lang[]; today: string }

/**
 * Shorts from our channels, for the followed subjects only. YouTube does not say which videos are
 * Shorts, so every video of 3 minutes or less counts.
 */
export function buildShorts({ videos, paths, removed, langs, today }: ShortsInput): Video[] {
  const queues = paths.map((p) => ({ p, seen: new Set(p.done), list: [] as { v: Video; order: number }[] }));
  for (const v of videos) {
    const q = queues.find((x) => x.p.subject === v.subject);
    if (!q || v.found || v.seconds > SHORT_SECONDS || v.seconds < MIN_SECONDS || removed.has(v.id) || q.seen.has(v.id) || !langs.includes(v.lang) || !judgeWords(v).ok || isUnwanted(v)) continue;
    const step = placeVideo(v), old = Date.parse(today) - Date.parse(v.published) > 365 * DAY;
    q.list.push({ v, order: steady(v.id + today) + (step === stepIndex(q.p) ? -1 : step < 0 ? 0.4 : 0) + (old ? 0.5 : 0) });
  }
  const sorted = queues.map((q) => q.list.sort((a, b) => a.order - b.order || (a.v.id < b.v.id ? -1 : 1)).map((x) => x.v));
  const out: Video[] = [];
  while (sorted.some((l) => l.length)) {
    for (const list of sorted) {
      if (!list.length) continue;
      const last = out.at(-1)?.channelId;
      out.push(list.splice(Math.max(0, list.findIndex((v) => v.channelId !== last)), 1)[0]!);
    }
  }
  return out;
}
