import { pickedIds, SUBJECTS, VIDEO_LANG } from '../src/catalog/subjects';
import type { Video } from '../src/types';

let n = 0;
/** An invented video. 10 minutes, from a channel of its own. */
export function video(o: Partial<Video> = {}): Video {
  n++;
  return { id: `test${String(n).padStart(7, '0')}`, title: 'AI agents', tags: [], channelId: `UCtest${n}`, channelTitle: `Channel ${n}`, seconds: 600, published: '2026-06-01', subject: 'ai', lang: 'english', picked: false, fetchedAt: 0, ...o };
}

/** Every lesson of the catalog, with invented titles. */
export function catalogVideos(now = 0): Video[] {
  const all = new Set(pickedIds());
  return SUBJECTS.flatMap((s) => s.steps.flatMap((x) => [...x.main, ...x.more])).filter((id) => all.has(id)).map((id, i) => video({ id, title: `Lesson ${i}`, subject: SUBJECTS.find((s) => s.steps.some((x) => [...x.main, ...x.more].includes(id)))!.id, lang: VIDEO_LANG[id]!, picked: true, fetchedAt: now }));
}
