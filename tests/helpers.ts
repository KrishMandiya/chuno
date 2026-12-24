import { LESSONS } from '../src/catalog/subjects';
import type { Video } from '../src/types';

let n = 0;
/** An invented video. 10 minutes, from a channel of its own. */
export function video(o: Partial<Video> = {}): Video {
  n++;
  return { id: `test${String(n).padStart(7, '0')}`, title: 'AI agents', tags: [], channelId: `UCtest${n}`, channelTitle: `Channel ${n}`, seconds: 600, published: '2026-06-01', subject: 'ai', lang: 'english', picked: false, fetchedAt: 0, ...o };
}

/** Every lesson of the catalog, with invented titles. */
export const catalogVideos = (now = 0): Video[] => [...LESSONS].map(([id, { subject, lang }], i) => video({ id, title: `Lesson ${i}`, subject, lang, picked: true, fetchedAt: now }));
