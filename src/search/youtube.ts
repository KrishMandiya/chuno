import { isReady, subject as about } from '../catalog/subjects';
import { SHORT_SECONDS } from '../feed/judge';
import type { Store } from '../store/db';
import type { Lang, ReadyId, SubjectId, Video } from '../types';
import type { Client } from '../youtube/client';
import { langOf, toVideo, type Details } from '../youtube/details';
import { pacificDate } from '../youtube/usage';
import { isTopic, mentions } from './words';

/** Added to a search, so it stays inside the subject. */
const SUBJECT_WORDS: Record<ReadyId, string> = { ai: 'AI', content: 'content creator', programming: 'Python', aiml: 'machine learning', business: 'business', communication: 'communication skills' };
/** These are not about Python. */
const OTHER_CODE = /^(?:java ?script|type ?script|java|c|c\+\+|c#|html|css|react|node(?: ?js)?|sql|git|git ?hub|linux|docker|dsa|php|go|rust|kotlin|swift)$/i;
const MAX = 50;

/** The words the app sends to YouTube. A single word such as "hooks" can mean many things. */
export function wordsFor(text: string, subject: SubjectId): string {
  const words = text.trim().replace(/\s+/g, ' ');
  if (!isReady(subject)) return mentions(words, about(subject).name) ? words : `${words} ${about(subject).name}`;
  const own = subject === 'programming' && OTHER_CODE.test(words) ? 'programming' : SUBJECT_WORDS[subject];
  if (words.toLowerCase() === own.toLowerCase()) return words;
  return words.includes(' ') && isTopic(subject, words) ? words : `${words} ${own}`;
}

/** Hindi letters and no English word: probably pure Hindi, not Hinglish. */
const pureHindi = (title: string) => /\p{Script=Devanagari}/u.test(title) && !/[A-Za-z]{2,}/.test(title);

export interface SearchOptions { store: Pick<Store, 'search' | 'saveSearch'>; client: Pick<Client, 'get'>; now: () => number }

/** Searches all of YouTube for what a person typed. */
export const searchYouTube = (o: SearchOptions, text: string, subject: SubjectId, langs: Lang[]): Promise<Video[]> => searchWords(o, wordsFor(text, subject), subject, langs);

const DAY = 86_400_000;
/** Uses 1 of the day's searches, or none when the same search was made today. `days` looks only at newer videos. */
export async function searchWords({ store, client, now }: SearchOptions, words: string, subject: SubjectId, langs: Lang[], days?: number): Promise<Video[]> {
  const date = pacificDate(now());
  const key = [date, subject, [...langs].sort().join('+'), words.toLowerCase(), ...(days ? [days] : [])].join('|');
  const before = await store.search(key);
  if (before?.videos) return before.videos;

  let ids = before?.ids;
  if (!ids) {
    const answer: { items?: { id?: { videoId?: string } }[] } = await client.get('search', {
      part: 'snippet', type: 'video', q: words, maxResults: String(MAX), videoEmbeddable: 'true', regionCode: 'IN',
      ...(days ? { publishedAfter: new Date(now() - days * DAY).toISOString() } : {}),
      ...(langs.length === 1 ? { relevanceLanguage: langs[0] === 'hinglish' ? 'hi' : 'en' } : {}),
    });
    ids = [...new Set((answer.items ?? []).flatMap((i) => i.id?.videoId ?? []))];
    await store.saveSearch({ key, date, ids, videos: null }); // paid for, so keep it before anything can fail
  }

  const details = new Map<string, Details>();
  if (ids.length) {
    const answer: { items?: Details[] } = await client.get('videos', { part: 'snippet,contentDetails,status', id: ids.join(), maxResults: String(MAX) });
    for (const d of answer.items ?? []) details.set(d.id, d);
  }
  const videos = ids.flatMap((id) => {
    const d = details.get(id);
    if (!d || pureHindi(d.snippet.title)) return [];
    const v = toVideo(d, now(), { subject, lang: langOf(d) });
    return v && v.seconds > SHORT_SECONDS ? [v] : [];
  });
  await store.saveSearch({ key, date, ids, videos });
  return videos;
}
