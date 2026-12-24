import type { OwnCourse, SubjectId, Video } from '../types';
import type { Client } from '../youtube/client';
import { langOf, toVideo, type Details } from '../youtube/details';

const AT_ONCE = 50;
const MAX_PAGES = 4;
export const MAX_LESSONS = AT_ONCE * MAX_PAGES;

/** Own courses and playlists never share an ID. */
export const isOwnId = (id: string) => id.startsWith('own-');

/** The lessons in the person's order, and the IDs whose details are not on this phone. */
export function ownLessons(course: OwnCourse, videos: Map<string, Video>): { lessons: Video[]; missing: string[] } {
  return { lessons: course.ids.flatMap((id) => videos.get(id) ?? []), missing: course.ids.filter((id) => !videos.has(id)) };
}

/** Moves a lesson one place up (-1) or down (1). */
export function move(ids: string[], id: string, by: -1 | 1): string[] {
  const from = ids.indexOf(id), to = from + by;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

/** "loops" in a course called Python is searched as "Python loops". */
export function courseWords(name: string, typed: string): string {
  const words = typed.trim().replace(/\s+/g, ' ');
  const has = new Set(words.toLowerCase().split(' '));
  return name.toLowerCase().split(/\s+/).every((w) => has.has(w)) ? words : `${name} ${words}`;
}

const wordsOf = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []);
/** Titles with words from the name of the course come first: in "Learn Python", loops means Python loops. */
export function fitsFirst(videos: Video[], name: string): Video[] {
  const wanted = [...wordsOf(name)];
  const fit = new Map(videos.map((v) => { const title = wordsOf(v.title); return [v.id, wanted.filter((w) => title.has(w)).length]; }));
  return [...videos].sort((a, b) => fit.get(b.id)! - fit.get(a.id)!);
}

interface Reader { client: Pick<Client, 'get'>; now: () => number }
export interface Read { videos: Video[]; /** Private, deleted, live, or not allowed outside YouTube. */ skipped: number }

/** Details of these videos, in this order. 1 unit for every 50. */
export async function readVideos({ client, now }: Reader, ids: string[], subject: SubjectId): Promise<Read> {
  const found = new Map<string, Video>();
  for (let i = 0; i < ids.length; i += AT_ONCE) {
    const answer: { items?: Details[] } = await client.get('videos', { part: 'snippet,contentDetails,status', id: ids.slice(i, i + AT_ONCE).join(), maxResults: String(AT_ONCE) });
    for (const d of answer.items ?? []) {
      const v = toVideo(d, now(), { subject, lang: langOf(d) });
      if (v) found.set(v.id, v);
    }
  }
  const videos = ids.flatMap((id) => found.get(id) ?? []);
  return { videos, skipped: ids.length - videos.length };
}

/** The lessons of a playlist in the teacher's order. `more` when it is longer than the app reads. */
export async function readPlaylist(o: Reader, playlistId: string, subject: SubjectId): Promise<Read & { more: boolean }> {
  const ids = new Set<string>();
  let next: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const answer: { items?: { contentDetails: { videoId: string } }[]; nextPageToken?: string } = await o.client.get('playlistItems', { part: 'contentDetails', playlistId, maxResults: String(AT_ONCE), ...(next ? { pageToken: next } : {}) });
    for (const i of answer.items ?? []) ids.add(i.contentDetails.videoId);
    next = answer.nextPageToken;
    if (!next) break;
  }
  return { ...(await readVideos(o, [...ids], subject)), more: next !== undefined };
}
